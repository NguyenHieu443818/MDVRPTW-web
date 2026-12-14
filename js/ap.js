/* Phân cụm lan truyền ái lực (AP) và các độ đo tương đồng.
   Chuyển từ ap_ansga2_baseline.py (_run_ap_clustering, Eq. 49) và std_ap_ansga2.py (STD-AP, quét góc cực). */
(function (root) {
  'use strict';

  function median(vals) {
    const a = Float64Array.from(vals).sort();
    const m = a.length >> 1;
    return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
  }

  /* Chạy AP trên ma trận tương đồng S (n×n, mảng các hàng; đường chéo = preference đã đặt sẵn).
     nd: số điểm đầu tiên luôn là tâm cụm (kho, Table 6). keep: lưu lịch sử từng vòng để minh hoạ. */
  function run(S, opt) {
    opt = opt || {};
    const n = S.length, nd = opt.nd || 0, lam = opt.damping == null ? 0.75 : opt.damping;
    const maxIter = opt.maxIter || 200, conv = opt.conv || 15;
    const R = S.map(r => new Float64Array(n)), A = S.map(r => new Float64Array(n));
    const hist = [];
    let lastKey = null, stable = 0, m = 0, centers = [], assign = [];
    for (m = 1; m <= maxIter; m++) {
      // (L2) R(i,k) = s(i,k) - max_{k'≠k} {A(i,k') + s(i,k')}
      for (let i = 0; i < n; i++) {
        let f = -Infinity, s = -Infinity, fi = -1;
        for (let k = 0; k < n; k++) {
          const v = A[i][k] + S[i][k];
          if (v > f) { s = f; f = v; fi = k; } else if (v > s) s = v;
        }
        for (let k = 0; k < n; k++) {
          const nv = S[i][k] - (k === fi ? s : f);
          R[i][k] = lam * R[i][k] + (1 - lam) * nv;   // (L5)
        }
      }
      // (L3), (L4)
      for (let k = 0; k < n; k++) {
        let col = 0;
        for (let i = 0; i < n; i++) col += i === k ? R[k][k] : Math.max(0, R[i][k]);
        for (let i = 0; i < n; i++) {
          const rp = i === k ? R[k][k] : Math.max(0, R[i][k]);
          const nv = i === k ? col - rp : Math.min(0, col - rp);
          A[i][k] = lam * A[i][k] + (1 - lam) * nv;   // (L6)
        }
      }
      // tâm cụm: A(k,k)+R(k,k) > 0, cộng các kho; gán theo (A2)/(L7)
      const cs = new Set();
      for (let k = 0; k < nd; k++) cs.add(k);
      for (let k = 0; k < n; k++) if (A[k][k] + R[k][k] > 0) cs.add(k);
      centers = Array.from(cs).sort((a, b) => a - b);
      assign = new Array(n).fill(-1);
      if (centers.length) {
        for (let i = 0; i < n; i++) {
          let best = -Infinity, bk = -1;
          for (const k of centers) { const v = A[i][k] + R[i][k]; if (v > best) { best = v; bk = k; } }
          assign[i] = bk;
        }
        for (const k of centers) assign[k] = k;
      }
      if (opt.keep) hist.push({
        m, centers: centers.slice(), assign: assign.slice(),
        diag: Array.from({ length: n }, (_, k) => A[k][k] + R[k][k]),
        R: opt.keepMatrices ? R.map(r => Array.from(r)) : null,
        A: opt.keepMatrices ? A.map(r => Array.from(r)) : null,
      });
      const key = centers.join(',') + '|' + assign.slice(nd).join(',');
      stable = key === lastKey ? stable + 1 : 0;
      lastKey = key;
      if (stable >= conv) break;
    }
    return { R, A, centers, assign, iters: Math.min(m, maxIter), hist };
  }

  // Eq. (49): STD_ij = s·d_ij + t·min{|l_i-l_j|, |l_i-r_j|, |r_i-l_j|, |r_i-r_j|}·α_v
  function sim3D(I, s, t) {
    s = s == null ? 0.5 : s; t = t == null ? 0.5 : t;
    const n = I.n, S = [];
    for (let i = 0; i < n; i++) {
      S.push(new Float64Array(n));
      const a = I.nodes[i];
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const b = I.nodes[j];
        const diffs = [[a.l, b.l], [a.l, b.r], [a.r, b.l], [a.r, b.r]]
          .filter(([x, y]) => isFinite(x) && isFinite(y)).map(([x, y]) => Math.abs(x - y));
        S[i][j] = -(s * I.dist(i, j) + t * (diffs.length ? Math.min.apply(null, diffs) : 0) * I.speed);
      }
    }
    return S;
  }

  // STD-AP (P1)-(P6): khoảng cách có hướng tính độ linh hoạt lịch trình và tải trọng
  function simSTD(I) {
    const n = I.n;
    const ls = I.customers.map(c => c.l), rs = I.customers.map(c => c.r);
    const TH = Math.max(Math.max.apply(null, rs) - Math.min.apply(null, ls), 1);
    const cap = Math.max(I.cap, 1);
    const Sd = [];
    for (let i = 0; i < n; i++) {
      Sd.push(new Float64Array(n));
      const a = I.nodes[i];
      const ri = isFinite(a.r) ? a.r : 24, dem = (a.q || 0) + (a.p || 0);
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const b = I.nodes[j];
        const rj = isFinite(b.r) ? b.r : 24, tij = I.time(i, j);
        const f = rj - (a.l + tij);
        const h = Math.max(0, b.l - (ri + tij));
        const capR = (dem + (b.q || 0) + (b.p || 0)) / cap;
        Sd[i][j] = I.dist(i, j) * Math.max(0.1, 2 - (f - h) / TH + capR);
      }
    }
    return Sd.map((row, i) => row.map((v, j) => (i === j ? 0 : -Math.min(v, Sd[j][i]))));
  }

  /* Table 6 + gán kho (A2)-(A3) + gộp nhóm (tầng 1) + giữ danh sách cụm nhỏ (tầng 2). */
  function clusterInstance(I, method, opt) {
    opt = opt || {};
    const S = method === 'std' ? simSTD(I) : sim3D(I);
    const n = I.n, nd = I.nd;
    const off = [];
    let mx = -Infinity;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) { off.push(S[i][j]); if (S[i][j] > mx) mx = S[i][j]; }
    const med = median(off);
    for (let i = 0; i < n; i++) S[i][i] = i < nd ? Math.max(0, mx) : med;
    const res = run(S, { nd, damping: opt.damping || 0.75, maxIter: opt.maxIter || 200, conv: opt.conv || 15 });
    const { A, R, assign } = res;
    const ddIdx = I.depots.filter(d => d.t === 'D').map(d => d.id);
    const pdIdx = I.depots.filter(d => d.t === 'P').map(d => d.id);
    const groups = new Map();
    for (let i = nd; i < n; i++) {
      if (!groups.has(assign[i])) groups.set(assign[i], []);
      groups.get(assign[i]).push(i);
    }
    const custCluster = {}, clusters = new Map(), sub = new Map(), small = [];
    for (const [center, members] of groups) {
      const score = k => members.reduce((s, i) => s + A[i][k] + R[i][k], 0);
      const argmax = arr => arr.reduce((b, k) => (score(k) > score(b) ? k : b));
      const dd = center < nd && ddIdx.includes(center) ? center : argmax(ddIdx.length ? ddIdx : [0]);
      const pd = center < nd && pdIdx.includes(center) ? center : argmax(pdIdx.length ? pdIdx : [0]);
      const key = dd + ',' + pd;
      for (const i of members) custCluster[i] = [dd, pd];
      if (!clusters.has(key)) { clusters.set(key, []); sub.set(key, []); }
      clusters.get(key).push(...members);
      sub.get(key).push(members.slice());
      small.push({ center, members: members.slice(), dd, pd });
    }
    return { custCluster, clusters, sub, small, iters: res.iters };
  }

  const angle = (x, y, cx, cy) => Math.atan2(y - cy, x - cx);

  root.VRP = Object.assign(root.VRP || {}, { AP: { run, sim3D, simSTD, clusterInstance, median, angle } });
  if (typeof module !== 'undefined' && module.exports) module.exports = { run, sim3D, simSTD, clusterInstance, median, angle };
})(typeof window !== 'undefined' ? window : globalThis);
