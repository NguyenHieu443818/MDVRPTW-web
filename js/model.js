/* Mô hình bài toán: khoảng cách, giải mã, giờ rời kho B_v, chi phí TOC/NV.
   Chuyển từ std_ap_solver/models.py, base_solver.py, ap_ansga2_baseline.py (cấu hình static_only, include_fc=False). */
(function (root) {
  'use strict';

  const CFG = {
    cap: 100, speed: 30,          // ∂_v, α_v (km/h)
    fuel: 0.07, price: 7,         // f_v, p_v -> 0.49 USD/km
    eps: 20, omega: 30,           // phạt sớm, phạt muộn (USD/giờ)
    Mv: 40000, T: 364,            // bảo dưỡng: 109.89 USD/xe/ngày
  };

  // Dựng bài toán từ dữ liệu thô {depots:[{id,t,x,y,l,r}], customers:[{id,x,y,q,p,l,r}]}
  function build(raw, opt) {
    opt = opt || {};
    const cap = opt.cap || raw.cap || CFG.cap;
    const speed = opt.speed || raw.speed || CFG.speed;
    const depots = raw.depots.map(d => Object.assign({}, d, { r: d.r == null ? Infinity : d.r }));
    const customers = raw.customers.map(c => Object.assign({}, c));
    const nodes = [];
    depots.forEach(d => { nodes[d.id] = d; });
    customers.forEach(c => { nodes[c.id] = c; });
    const n = nodes.length;
    const D = new Float64Array(n * n);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (i !== j) D[i * n + j] = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
    }
    const dd = depots.filter(d => d.t === 'D');
    const pd = depots.filter(d => d.t === 'P');
    return {
      name: raw.name || '', key: raw.key || '', cap, speed, depots, customers, nodes, n, D,
      dd: dd.length ? dd : depots, pd: pd.length ? pd : depots,
      nd: depots.length, ids: customers.map(c => c.id),
      dist(i, j) { return D[i * n + j]; },
      time(i, j) { return D[i * n + j] / speed; },
    };
  }

  // Ràng buộc tải tức thời (C3)-(C7): rời kho với toàn bộ hàng giao, giao thì giảm, gom thì tăng
  function capOk(I, ids) {
    let cur = 0;
    for (const id of ids) cur += I.nodes[id].q;
    if (cur > I.cap + 1e-6) return false;
    for (const id of ids) {
      const c = I.nodes[id];
      cur = cur - c.q + c.p;
      if (cur > I.cap + 1e-6) return false;
    }
    return true;
  }

  // Tải trên xe khi rời kho và sau từng khách
  function loadProfile(I, ids) {
    let cur = 0;
    for (const id of ids) cur += I.nodes[id].q;
    const out = [cur];
    for (const id of ids) { const c = I.nodes[id]; cur = cur - c.q + c.p; out.push(cur); }
    return out;
  }

  function penaltyAt(I, ids, offs, bv) {
    let p = 0;
    for (let k = 0; k < ids.length; k++) {
      const c = I.nodes[ids[k]], a = bv + offs[k];
      p += CFG.eps * Math.max(0, c.l - a) + CFG.omega * Math.max(0, a - c.r);
    }
    return p;
  }

  // models.compute_route_timing (allow_waiting=False): xe không chờ, chọn B_v có phạt nhỏ nhất (hòa lấy sớm nhất)
  function timing(I, o, d, ids, fixedDep) {
    const n = ids.length;
    const offs = new Array(n);
    let el = I.time(o, ids[0]);
    for (let k = 0; k < n; k++) {
      offs[k] = el;
      el += I.time(ids[k], k + 1 < n ? ids[k + 1] : d);
    }
    const total = el;
    const lo = Math.max(0, I.nodes[o].l || 0);
    const due = I.nodes[d].r;
    const hi = due - total;
    let best;
    if (fixedDep != null) best = fixedDep;
    else {
      const set = new Set([lo]);
      if (hi >= lo && isFinite(hi)) set.add(hi);
      for (let k = 0; k < n; k++) {
        const c = I.nodes[ids[k]];
        for (const x of [c.l - offs[k], c.r - offs[k]]) if (x >= lo && (hi < lo || x <= hi)) set.add(x);
      }
      const cands = Array.from(set).sort((a, b) => a - b);
      let bp = Infinity;
      for (const x of cands) { const p = penaltyAt(I, ids, offs, x); if (p < bp) { bp = p; best = x; } }
    }
    let early = 0, late = 0;
    const arr = new Array(n);
    for (let k = 0; k < n; k++) {
      const c = I.nodes[ids[k]], a = best + offs[k];
      arr[k] = a;
      early += Math.max(0, c.l - a);
      late += Math.max(0, a - c.r);
    }
    const ret = best + total;
    if (ret > due + 1e-9) late += ret - due;
    return { dep: best, early, late, ret, arr, offs, total };
  }

  // Đánh giá một tuyến khi đã biết kho đầu o, kho cuối d
  function evalRoute(I, o, d, ids, fixedDep) {
    let dist = I.dist(o, ids[0]);
    for (let k = 0; k + 1 < ids.length; k++) dist += I.dist(ids[k], ids[k + 1]);
    dist += I.dist(ids[ids.length - 1], d);
    const t = timing(I, o, d, ids, fixedDep);
    let q = 0, p = 0;
    for (const id of ids) { q += I.nodes[id].q; p += I.nodes[id].p; }
    const kind = q > 0 && p > 0 ? 'mix' : q > 0 ? 'del' : 'pick';
    return { o, d, ids: ids.slice(), dist, early: t.early, late: t.late, dep: t.dep, arr: t.arr, ret: t.ret, q, p, kind,
      pc: CFG.eps * t.early + CFG.omega * t.late };
  }

  // Chọn kho theo dạng tuyến. cluster = [dd, pd] (kết quả phân cụm) hoặc null -> kho gần nhất (base_solver)
  function pickDepots(I, ids, cluster) {
    let hasD = false, hasP = false;
    for (const id of ids) { if (I.nodes[id].q > 0) hasD = true; if (I.nodes[id].p > 0) hasP = true; }
    const f = ids[0], l = ids[ids.length - 1];
    if (cluster) {
      const [dd, pd] = cluster;
      if (hasD && hasP) return [dd, pd];
      if (hasD) return [dd, dd];
      return [pd, pd];
    }
    const argmin = (arr, key) => arr.reduce((b, x) => (key(x) < key(b) ? x : b)).id;
    if (hasD && hasP) return [argmin(I.dd, x => I.dist(x.id, f)), argmin(I.pd, x => I.dist(l, x.id))];
    const pool = hasD ? I.dd : I.pd;
    const o = argmin(pool, x => I.dist(x.id, f) + I.dist(l, x.id));
    return [o, o];
  }

  // Giải mã: (nếu có phân cụm) nhóm gen theo cặp kho, giữ thứ tự; cắt tuyến theo sức chứa
  function decode(I, chrom, custCluster) {
    const groups = new Map();
    for (const id of chrom) {
      const key = custCluster ? custCluster[id] || null : null;
      const k = key ? key.join(',') : '';
      if (!groups.has(k)) groups.set(k, { key, ids: [] });
      groups.get(k).ids.push(id);
    }
    const routes = [];
    for (const { key, ids } of groups.values()) {
      let cur = [];
      for (const id of ids) {
        cur.push(id);
        if (!capOk(I, cur)) {
          cur.pop();
          if (cur.length) routes.push(mk(cur, key));
          cur = [id];
        }
      }
      if (cur.length) routes.push(mk(cur, key));
    }
    function mk(ids, key) { const [o, d] = pickDepots(I, ids, key); return evalRoute(I, o, d, ids); }
    return routes;
  }

  // Solution.compute_totals: TOC = TC + PC + MC (FC là hằng số, bỏ khi so sánh)
  function totals(routes) {
    let TD = 0, early = 0, late = 0;
    for (const r of routes) { TD += r.dist; early += r.early; late += r.late; }
    const NV = routes.length;
    const TC = CFG.fuel * CFG.price * TD;
    const PC = CFG.eps * early + CFG.omega * late;
    const MC = CFG.Mv / CFG.T * NV;
    return { TOC: TC + PC + MC, NV, TD, TC, PC, MC, early, late };
  }

  function evaluate(I, chrom, custCluster) {
    const routes = decode(I, chrom, custCluster);
    return Object.assign({ chrom: chrom.slice(), routes }, totals(routes));
  }

  // Kiểm tra lời giải độc lập (như solution_verifier.py)
  function verify(I, routes) {
    const seen = new Map();
    const errs = [];
    for (const r of routes) {
      for (const id of r.ids) seen.set(id, (seen.get(id) || 0) + 1);
      if (!capOk(I, r.ids)) errs.push('quá tải');
      if (r.q > 0 && I.nodes[r.o].t !== 'D') errs.push('tuyến có khách giao không xuất phát từ DD');
      if (r.p > 0 && I.nodes[r.d].t !== 'P') errs.push('tuyến có khách gom không kết thúc ở PD');
    }
    for (const id of I.ids) if (seen.get(id) !== 1) errs.push('khách ' + id + ' được phục vụ ' + (seen.get(id) || 0) + ' lần');
    return errs;
  }

  // Bộ sinh số ngẫu nhiên có hạt giống (để demo lặp lại được)
  function rng(seed) {
    let a = seed >>> 0;
    const f = function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = n => Math.floor(f() * n);
    f.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = f.int(i + 1); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    f.sample2 = n => { const i = f.int(n); let j = f.int(n - 1); if (j >= i) j++; return [i, j]; };
    return f;
  }

  const api = { CFG, build, capOk, loadProfile, timing, evalRoute, pickDepots, decode, totals, evaluate, verify, rng };
  root.VRP = Object.assign(root.VRP || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
