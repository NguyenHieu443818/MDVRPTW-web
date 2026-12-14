/* Các minh hoạ tương tác. Mỗi minh hoạ: DEMOS[tên](phần tử chứa). Khởi tạo khi trang chứa nó được mở. */
(function () {
  'use strict';
  const V = window.VRP, U = window.UI, D = window.DATA;
  const { esc, fmt, hm } = U;
  const head = (t, s) => `<div class="dh"><h4>${t}</h4>${s ? `<small class="mut">${s}</small>` : ''}</div>`;
  const $ = (el, sel) => el.querySelector(sel);
  const E = V.build(D.viDuNho);
  const sidOf = id => E.nodes[id].sid;
  const idOf = s => E.customers.find(c => c.sid === s).id;
  const num = id => +sidOf(id).slice(1);
  const DEMOS = {};

  /* ---------- Bùng nổ tổ hợp ---------- */
  DEMOS.bungno = el => {
    el.innerHTML = head('Số cách sắp thứ tự khách cho một xe', 'n! = 1 × 2 × … × n') +
      `<div class="ctl"><div class="field"><label for="bn-n">Số khách n = <b id="bn-v"></b></label><input type="range" id="bn-n" min="1" max="30" value="10"></div></div>
       <div class="readout"><div><b id="bn-f"></b><span>số cách n!</span></div><div><b id="bn-t"></b><span>để thử hết, với 1 tỉ cách mỗi giây</span></div></div>
       <p class="mut" id="bn-c"></p>`;
    const sci = b => { const s = b.toString(); return s.length <= 15 ? Number(b).toLocaleString('en-US') : s[0] + '.' + s.slice(1, 3) + ' × 10^' + (s.length - 1); };
    const dur = sec => {
      const u = [[3.15576e7 * 1.38e10, 'lần tuổi vũ trụ'], [3.15576e7, 'năm'], [86400, 'ngày'], [3600, 'giờ'], [60, 'phút'], [1, 'giây']];
      if (sec < 1) return 'chưa tới 1 giây';
      for (const [v, n] of u) if (sec >= v) { const x = sec / v; return (x >= 1e6 ? x.toExponential(1).replace('e+', ' × 10^') : fmt(x, x < 10 ? 1 : 0)) + ' ' + n; }
    };
    const upd = () => {
      const n = +$(el, '#bn-n').value;
      let f = 1n; for (let i = 2n; i <= BigInt(n); i++) f *= i;
      $(el, '#bn-v').textContent = n;
      $(el, '#bn-f').textContent = sci(f);
      $(el, '#bn-t').textContent = dur(Number(f) / 1e9);
      $(el, '#bn-c').textContent = n >= 20 ? 'Đây mới là một xe. Bài toán 1 của đề tài có 43 khách và 5 xe: không máy tính nào thử hết được.' : 'Kéo lên 20 để thấy thời gian vượt quá đời người.';
    };
    $(el, '#bn-n').addEventListener('input', upd);
    upd();
  };

  /* ---------- Ví dụ 6 khách ---------- */
  DEMOS.vidu = el => {
    const base = [{ name: 'Tuyến 1 (hỗn hợp)', o: 0, d: 1, ids: ['K1', 'K2', 'K6'] }, { name: 'Tuyến 2 (chỉ giao)', o: 0, d: 0, ids: ['K3'] },
      { name: 'Tuyến 3 (chỉ gom)', o: 1, d: 1, ids: ['K4', 'K5'] }];
    const st = { k: 0, dep: null, addK3: false };
    el.innerHTML = head('Ví dụ 6 khách: giờ đến, phạt và tải dọc tuyến', 'Sức chứa 10 · 30 km/h · phạt sớm 20 USD/giờ, muộn 30 USD/giờ') +
      `<div class="ctl" role="group" aria-label="Chọn tuyến">${base.map((r, k) => `<button data-k="${k}">${r.name}</button>`).join('')}</div>
       <div class="grid2"><div><svg class="viz" id="vd-map" role="img" aria-label="Bản đồ ví dụ 6 khách"></svg>
         <div class="legend"><span><i style="background:#3b4fd8"></i>Kho giao D</span><span><i style="background:#e8452c"></i>Kho thu gom P</span><span><i style="background:#4fc1c6;border-radius:50%"></i>Khách giao</span><span><i style="background:#f7e463;border-radius:50%"></i>Khách gom</span></div></div>
       <div><div class="ctl"><div class="field"><label for="vd-dep">Giờ rời kho $B_v$ = <b id="vd-depv"></b></label><input type="range" id="vd-dep" min="450" max="540" step="1"></div>
         <button id="vd-best">Chọn giờ tốt nhất</button></div>
         <label id="vd-k3w" style="display:flex;gap:10px;align-items:center;margin:6px 0"><input type="checkbox" id="vd-k3"> Thêm K3 (giao 6) vào tuyến 1</label>
         <div class="readout"><div><b id="vd-dist"></b><span>quãng đường tuyến</span></div><div><b id="vd-pc"></b><span>phạt tuyến (USD)</span></div><div><b id="vd-toc"></b><span>TOC' cả lời giải (USD)</span></div></div>
         <div id="vd-warn"></div></div></div>
       <div class="tbl"><table class="stack" id="vd-tab"></table></div>
       <h4 style="margin-top:6px">Tải trên xe dọc tuyến</h4><div class="bars" id="vd-load"></div>`;
    const svg = $(el, '#vd-map');
    const routeIds = k => (k === 0 && st.addK3 ? base[0].ids.concat(['K3']) : base[k].ids).map(idOf);
    const draw = () => {
      const k = st.k, ids = routeIds(k);
      el.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.k === k));
      $(el, '#vd-k3w').style.display = k === 0 ? 'flex' : 'none';
      const best = V.evalRoute(E, base[k].o, base[k].d, ids);
      if (st.dep == null) st.dep = Math.round(best.dep * 60);
      const r = V.evalRoute(E, base[k].o, base[k].d, ids, st.dep / 60);
      $(el, '#vd-dep').value = st.dep;
      $(el, '#vd-depv').textContent = hm(st.dep / 60);
      $(el, '#vd-dist').textContent = fmt(r.dist, 0) + ' km';
      $(el, '#vd-pc').textContent = fmt(r.pc, 2);
      // tuyến đang chọn dùng giờ rời kho của thanh trượt; các tuyến khác dùng giờ tốt nhất; thêm K3 thì tuyến 2 biến mất
      const sol = base.map((b, j) => (st.addK3 && j === 1 ? null : j === k ? r : V.evalRoute(E, b.o, b.d, routeIds(j)))).filter(Boolean);
      const t = V.totals(sol);
      $(el, '#vd-toc').textContent = fmt(t.TOC, 2);
      const lp = V.loadProfile(E, ids), over = lp.some(x => x > E.cap);
      $(el, '#vd-warn').innerHTML = over ? `<div class="note warn"><p><strong>Quá tải:</strong> xe phải rời kho với ${lp[0]} đơn vị hàng giao &gt; sức chứa ${E.cap}. Lời giải không hợp lệ, K3 phải đi xe khác.</p></div>`
        : r.pc > 0.004 && Math.abs(st.dep / 60 - best.dep) < 1e-6 ? `<div class="note"><p>Đây đã là giờ rời kho tốt nhất; phạt ${fmt(r.pc, 2)} USD không tránh được.</p></div>` : '';
      let rows = `<thead><tr><th>Điểm</th><th>Việc</th><th>Giờ đến</th><th>Cửa sổ</th><th>Đánh giá</th><th class="n">Phạt (USD)</th><th class="n">Tải sau đó</th></tr></thead><tbody>`;
      rows += `<tr><td>${sidOf(base[k].o)}</td><td>rời kho</td><td>${hm(r.dep)}</td><td>–</td><td>–</td><td class="n">–</td><td class="n">${lp[0]}</td></tr>`;
      ids.forEach((id, i) => {
        const c = E.nodes[id], a = r.arr[i], e = Math.max(0, c.l - a), l = Math.max(0, a - c.r);
        const p = 20 * e + 30 * l;
        rows += `<tr class="${p > 0.004 ? 'hl' : ''}"><td>${c.sid}</td><td>${c.q ? 'giao ' + c.q : 'gom ' + c.p}</td><td>${hm(a)}</td><td>${hm(c.l)} – ${hm(c.r)}</td>
          <td>${e > 1e-6 ? 'sớm ' + Math.round(e * 60) + ' phút' : l > 1e-6 ? 'muộn ' + Math.round(l * 60) + ' phút' : 'đúng giờ'}</td><td class="n">${fmt(p, 2)}</td><td class="n">${lp[i + 1]}</td></tr>`;
      });
      rows += `<tr><td>${sidOf(base[k].d)}</td><td>về kho</td><td>${hm(r.ret)}</td><td>–</td><td>–</td><td class="n">–</td><td class="n">0</td></tr></tbody>`;
      $(el, '#vd-tab').innerHTML = rows;
      const labels = [sidOf(base[k].o)].concat(ids.map(sidOf));
      $(el, '#vd-load').innerHTML = lp.map((x, i) => `<div class="brow ${x > E.cap ? 'me' : ''}"><span>${i ? 'sau ' + labels[i] : 'rời ' + labels[0]}</span><div class="bt"><div class="bf" style="width:${Math.min(100, x / E.cap * 100)}%;${x > E.cap ? 'background:#e8452c' : ''}"></div></div><span class="bv">${x} / ${E.cap}</span></div>`).join('');
      const routes = base.map((b, j) => ({ o: b.o, d: b.d, ids: routeIds(j), dim: j !== k, color: U.COLORS[j] }));
      if (st.addK3) routes[1].ids = [];
      U.map(svg, E, routes.filter(x => x.ids.length), { labels: true, arrows: true, ratio: 0.72 });
    };
    el.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { st.k = +b.dataset.k; st.dep = null; st.addK3 = false; $(el, '#vd-k3').checked = false; draw(); }));
    $(el, '#vd-dep').addEventListener('input', e => { st.dep = +e.target.value; draw(); });
    $(el, '#vd-best').addEventListener('click', () => { st.dep = null; draw(); });
    $(el, '#vd-k3').addEventListener('change', e => { st.addK3 = e.target.checked; st.dep = null; draw(); });
    st.dep = 480; // mặc định rời 8:00 để thấy phạt 3.33
    draw();
    U.onResize(svg, draw);
  };

  /* ---------- Biên Pareto ---------- */
  const TABLE2 = [['A', 3200, 8], ['B', 3500, 7], ['C', 3250, 10], ['D', 3350, 9], ['E', 3550, 8], ['F', 3600, 7], ['G', 3400, 10], ['H', 3700, 8], ['I', 3800, 7], ['J', 3900, 9]];
  const FRONT_COL = ['#f7e463', '#4fc1c6', '#8b9bff', '#ff9f5a', '#d59cff', '#ff7aa8'];
  DEMOS.pareto = el => {
    let pts = TABLE2.map(([n, TOC, NV]) => ({ n, TOC, NV }));
    let sel = null, ranked = false;
    el.innerHTML = head('Quan hệ trội và các tầng biên Pareto', 'Trục ngang: TOC (USD) · trục đứng: NV (xe) · càng về góc dưới trái càng tốt') +
      `<div class="ctl"><button id="pa-rank" class="pri">Xếp tầng</button><button id="pa-reset">Khôi phục 10 lời giải</button><button id="pa-clear">Xoá hết</button></div>
       <svg class="viz" id="pa-svg" role="img" aria-label="Biểu đồ các lời giải theo TOC và NV"></svg><p class="out" id="pa-info"></p>`;
    const svg = $(el, '#pa-svg');
    let ax;
    const draw = () => {
      const fr = ranked ? V.GA.ndSort(pts.slice()) : null;
      ax = U.axes(svg, { ratio: 0.5, minH: 260, xmin: 3000, xmax: 4100, ymin: 5.5, ymax: 11.5, yInt: true, xlab: 'TOC (USD)', ylab: 'NV (xe)' });
      if (fr) fr.forEach((f, k) => {
        const s = f.slice().sort((a, b) => a.TOC - b.TOC);
        let d = '';
        s.forEach((p, i) => { d += (i ? `L${ax.X(p.TOC)},${ax.Y(s[i - 1].NV)}L` : 'M') + `${ax.X(p.TOC)},${ax.Y(p.NV)}`; });
        U.svgEl('path', { d, fill: 'none', stroke: FRONT_COL[k % 6], 'stroke-width': 2, opacity: 0.7 }, svg);
      });
      for (const p of pts) {
        let fill = '#a9b3d6', ring = null;
        if (fr) fill = FRONT_COL[(p.rank - 1) % 6];
        if (sel) {
          if (p === sel) ring = '#fff';
          else if (V.GA.dominates(sel, p)) fill = '#e8452c';
          else if (V.GA.dominates(p, sel)) ring = '#4fc1c6';
        }
        const g = U.svgEl('g', { style: 'cursor:pointer' }, svg);
        if (ring) U.svgEl('circle', { cx: ax.X(p.TOC), cy: ax.Y(p.NV), r: 14, fill: 'none', stroke: ring, 'stroke-width': 3 }, g);
        U.svgEl('circle', { cx: ax.X(p.TOC), cy: ax.Y(p.NV), r: 9, fill }, g);
        const t = U.svgEl('text', { x: ax.X(p.TOC), y: ax.Y(p.NV) - 15, 'text-anchor': 'middle', fill: '#fff', 'font-size': 13, 'font-weight': 700 }, g);
        t.textContent = p.n + (fr ? ' · tầng ' + p.rank : '');
        g.addEventListener('click', ev => { ev.stopPropagation(); sel = sel === p ? null : p; draw(); });
      }
      const info = $(el, '#pa-info');
      if (sel) {
        const dom = pts.filter(p => V.GA.dominates(sel, p)).map(p => p.n), by = pts.filter(p => V.GA.dominates(p, sel)).map(p => p.n);
        info.innerHTML = `<strong>${esc(sel.n)}</strong> (TOC ${fmt(sel.TOC)}, NV ${sel.NV}) trội <span style="color:#e8452c">${dom.join(', ') || 'không ai'}</span> và bị trội bởi <span style="color:#4fc1c6">${by.join(', ') || 'không ai'}</span>. ${by.length ? '' : 'Vì không bị ai trội, ' + esc(sel.n) + ' nằm trên biên Pareto.'}`;
      } else info.textContent = ranked ? 'Mỗi màu là một tầng; đường bậc thang nối các lời giải cùng tầng. Bấm một điểm để xem chi tiết.' : 'Bấm một điểm để xem nó trội ai (đỏ) và bị ai trội (viền xanh). Bấm vào chỗ trống để thêm lời giải.';
    };
    svg.addEventListener('click', ev => {
      const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal;
      const p = ax.inv((ev.clientX - r.left) * vb.width / r.width, (ev.clientY - r.top) * vb.height / r.height);
      if (p.x < 3000 || p.x > 4100 || p.y < 5.5 || p.y > 11.5) return;
      const n = String.fromCharCode(65 + (pts.length % 26)) + (pts.length >= 26 ? Math.floor(pts.length / 26) : '');
      pts.push({ n, TOC: Math.round(p.x / 10) * 10, NV: Math.round(p.y) });
      sel = null; draw();
    });
    $(el, '#pa-rank').addEventListener('click', () => { ranked = !ranked; $(el, '#pa-rank').textContent = ranked ? 'Bỏ tô tầng' : 'Xếp tầng'; draw(); });
    $(el, '#pa-reset').addEventListener('click', () => { pts = TABLE2.map(([n, TOC, NV]) => ({ n, TOC, NV })); sel = null; draw(); });
    $(el, '#pa-clear').addEventListener('click', () => { pts = []; sel = null; draw(); });
    draw();
    U.onResize(svg, draw);
  };

  /* ---------- Bảng chromosome ---------- */
  const geneHTML = (id, cls, attrs) => { const c = E.nodes[id]; return `<button class="gene ${c.q ? 'd' : 'p'} ${cls || ''}" ${attrs || ''} aria-label="${c.sid}">${num(id)}</button>`; };

  /* ---------- Tính chi phí ---------- */
  DEMOS.chiphi = el => {
    const presets = { 'Lời giải ở ví dụ': [4, 5, 1, 2, 6, 3], 'Thứ tự 1 → 6': [1, 2, 3, 4, 5, 6], 'Thứ tự 6 → 1': [6, 5, 4, 3, 2, 1] };
    let chrom = presets['Lời giải ở ví dụ'];
    el.innerHTML = head('Tính TOC và NV cho một nhiễm sắc thể', 'Số trên gen là khách K1…K6; xanh = khách giao, vàng = khách gom') +
      `<div class="ctl">${Object.keys(presets).map(k => `<button data-p="${k}">${k}</button>`).join('')}<button id="cp-rnd">Ngẫu nhiên</button></div>
       <div class="chrom" id="cp-ch"></div>
       <div class="grid2"><div><svg class="viz" id="cp-map" role="img" aria-label="Các tuyến sau khi giải mã"></svg><div id="cp-routes" class="mut" style="margin-top:8px"></div></div>
       <div class="tbl"><table id="cp-tab"></table></div></div>`;
    const draw = () => {
      $(el, '#cp-ch').innerHTML = chrom.map(k => geneHTML(idOf('K' + k))).join('');
      const s = V.evaluate(E, chrom.map(k => idOf('K' + k)));
      U.map($(el, '#cp-map'), E, s.routes, { labels: true, arrows: true, ratio: 0.7 });
      $(el, '#cp-routes').innerHTML = s.routes.map((r, i) => `<div><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Xe ${i + 1}</span> ${sidOf(r.o)} → ${r.ids.map(sidOf).join(' → ')} → ${sidOf(r.d)} · ${fmt(r.dist, 1)} km · rời ${hm(r.dep)} · phạt ${fmt(r.pc, 2)} USD</div>`).join('');
      const fc = 13 + 12;
      $(el, '#cp-tab').innerHTML = `<thead><tr><th>Khoản</th><th>Thay số</th><th class="n">USD</th></tr></thead><tbody>
        <tr><td>TC (M3)</td><td>0.49 × ${fmt(s.TD, 2)} km</td><td class="n">${fmt(s.TC, 2)}</td></tr>
        <tr><td>PC (M4)</td><td>20 × ${fmt(s.early * 60, 1)} phút sớm/60 + 30 × ${fmt(s.late * 60, 1)} phút muộn/60</td><td class="n">${fmt(s.PC, 2)}</td></tr>
        <tr><td>MC (M5)</td><td>40 000 / 364 × ${s.NV} xe</td><td class="n">${fmt(s.MC, 2)}</td></tr>
        <tr class="hl"><td><strong>TOC'</strong></td><td>TC + PC + MC</td><td class="n"><strong>${fmt(s.TOC, 2)}</strong></td></tr>
        <tr><td>FC (M6)</td><td>δ·ΣQ + χ·ΣP = 13 + 12 (hằng số, kho không có $\\beta_f$)</td><td class="n">${fmt(fc, 2)}</td></tr>
        <tr class="hl"><td><strong>NV (M2)</strong></td><td>số tuyến</td><td class="n"><strong>${s.NV}</strong></td></tr></tbody>`;
      if (window.APP) APP.math($(el, '#cp-tab'));
    };
    el.querySelectorAll('[data-p]').forEach(b => b.addEventListener('click', () => { chrom = presets[b.dataset.p].slice(); draw(); }));
    $(el, '#cp-rnd').addEventListener('click', () => { chrom = V.rng(Date.now() & 0xffff).shuffle([1, 2, 3, 4, 5, 6]); draw(); });
    draw();
    U.onResize($(el, '#cp-map'), draw);
  };

  /* ---------- Giải mã từng bước ---------- */
  DEMOS.giaima = el => {
    let chrom = [4, 5, 1, 2, 6, 3].map(k => idOf('K' + k)), pick = null, step = 0;
    el.innerHTML = head('Giải mã nhiễm sắc thể từng bước', 'Bấm hai gen để đổi chỗ chúng · sức chứa 10') +
      `<div class="chrom" id="gm-ch"></div>
       <div class="ctl"><button class="pri" id="gm-next">Bước tiếp</button><button id="gm-all">Giải mã hết</button><button id="gm-reset">Làm lại</button><button id="gm-rnd">Hoán vị ngẫu nhiên</button><button id="gm-ex">Ví dụ [4, 5, 1, 2, 6, 3]</button></div>
       <div class="grid2"><div class="tbl"><table class="stack" id="gm-tab"></table></div><div><svg class="viz" id="gm-map" role="img" aria-label="Các tuyến đã đóng"></svg><div class="readout" id="gm-out"></div></div></div>`;
    const trace = () => {
      const out = [], routes = [];
      let cur = [];
      for (const id of chrom) {
        const test = cur.concat([id]);
        const lp = V.loadProfile(E, test), ok = V.capOk(E, test);
        if (ok) { cur = test; out.push({ id, test, lp, ok, msg: 'nhận' }); }
        else { if (cur.length) routes.push(cur); out.push({ id, test, lp, ok, msg: `quá tải: đóng tuyến [${cur.map(sidOf).join(', ')}], mở tuyến mới [${sidOf(id)}]`, closed: cur }); cur = [id]; }
        out[out.length - 1].routes = routes.slice();
        out[out.length - 1].cur = cur.slice();
      }
      return out;
    };
    const draw = () => {
      $(el, '#gm-ch').innerHTML = chrom.map((id, i) => geneHTML(id, (pick === i ? 'sel ' : '') + (i < step ? '' : 'empty'), `data-i="${i}"`)).join('');
      el.querySelectorAll('#gm-ch .gene').forEach(b => b.addEventListener('click', () => {
        const i = +b.dataset.i;
        if (pick == null) pick = i; else { [chrom[pick], chrom[i]] = [chrom[i], chrom[pick]]; pick = null; step = 0; }
        draw();
      }));
      const tr = trace();
      let rows = '<thead><tr><th>Bước</th><th>Thử thêm</th><th>Tuyến thử</th><th>Tải dọc tuyến</th><th>Kết quả</th></tr></thead><tbody>';
      tr.slice(0, step).forEach((t, i) => {
        const c = E.nodes[t.id];
        rows += `<tr class="${t.ok ? '' : 'hl'}"><td>${i + 1}</td><td>${c.sid} (${c.q ? 'giao ' + c.q : 'gom ' + c.p})</td><td>[${t.test.map(sidOf).join(', ')}]</td><td>${t.lp.map(x => x > 10 ? `<b style="color:#e8452c">${x}</b>` : x).join(' → ')}</td><td>${t.ok ? 'nhận' : '<strong>' + esc(t.msg) + '</strong>'}</td></tr>`;
      });
      if (!step) rows += '<tr><td colspan="5" class="mut">Bấm "Bước tiếp" để xét gen đầu tiên, hoặc "Giải mã hết" để xem toàn bộ.</td></tr>';
      $(el, '#gm-tab').innerHTML = rows + '</tbody>';
      let closed = step ? tr[step - 1].routes.slice() : [];
      if (step === chrom.length) closed = closed.concat([tr[step - 1].cur]);
      const evs = closed.map(ids => { const [o, d] = V.pickDepots(E, ids, null); return V.evalRoute(E, o, d, ids); });
      const open = step && step < chrom.length ? [{ o: 0, d: 0, ids: [], dim: true }] : [];
      U.map($(el, '#gm-map'), E, evs.concat(open.filter(x => x.ids.length)), { labels: true, arrows: true, ratio: 0.7 });
      if (step === chrom.length) {
        const t = V.totals(evs);
        $(el, '#gm-out').innerHTML = `<div><b>${t.NV}</b><span>xe</span></div><div><b>${fmt(t.TOC, 2)}</b><span>TOC' (USD)</span></div><div><b>${fmt(t.TD, 1)}</b><span>km</span></div>`;
      } else $(el, '#gm-out').innerHTML = `<div><b>${step}/${chrom.length}</b><span>gen đã xét</span></div>`;
      $(el, '#gm-next').disabled = step >= chrom.length;
    };
    $(el, '#gm-next').addEventListener('click', () => { step++; draw(); });
    $(el, '#gm-all').addEventListener('click', () => { step = chrom.length; draw(); });
    $(el, '#gm-reset').addEventListener('click', () => { step = 0; draw(); });
    $(el, '#gm-rnd').addEventListener('click', () => { V.rng(Date.now() & 0xffff).shuffle(chrom); step = 0; pick = null; draw(); });
    $(el, '#gm-ex').addEventListener('click', () => { chrom = [4, 5, 1, 2, 6, 3].map(k => idOf('K' + k)); step = 0; pick = null; draw(); });
    draw();
    U.onResize($(el, '#gm-map'), draw);
  };

  /* ---------- Chọn lọc ---------- */
  DEMOS.chonloc = el => {
    const T5 = [['I1', 355, 3], ['I2', 340, 4], ['I3', 420, 3], ['I4', 400, 4]];
    let pop = T5.map(([n, TOC, NV]) => ({ n, TOC, NV })), mode = 'rl', rot = 0, last = null, pair = null;
    const rnd = V.rng(7);
    el.innerHTML = head('Chọn lọc cha mẹ', 'Bảng 5 của tài liệu lý thuyết · TOC_max và NV_max lấy trong quần thể') +
      `<div class="ctl" role="group" aria-label="Cách chọn"><button data-m="rl">Bánh xe roulette</button><button data-m="tn">Giải đấu nhị phân</button><button data-m="rk">Theo thứ hạng</button></div>
       <div class="grid2"><div><svg class="viz" id="cl-svg" role="img" aria-label="Bánh xe chọn lọc"></svg>
       <div class="ctl"><button class="pri" id="cl-1">Chọn 1 lần</button><button id="cl-100">Chọn 100 lần</button><button id="cl-pop">Quần thể ngẫu nhiên</button><button id="cl-t5">Bảng 5</button></div><p class="out" id="cl-msg"></p></div>
       <div class="tbl"><table class="stack" id="cl-tab"></table></div></div>`;
    const svg = $(el, '#cl-svg');
    const probs = () => {
      const fit = V.GA.fitness(pop), sum = fit.reduce((a, b) => a + b, 0);
      const order = pop.map((_, i) => i).sort((a, b) => fit[b] - fit[a]), N = pop.length;
      const rk = new Array(N); order.forEach((i, r) => { rk[i] = (N - r) / (N * (N + 1) / 2); });
      return { fit, rl: fit.map(f => f / sum), rk };
    };
    const draw = () => {
      el.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
      const P = probs(), p = mode === 'rk' ? P.rk : P.rl;
      U.clear(svg);
      const { W, H } = U.size(svg, 0.62, 240), cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 18;
      if (mode === 'tn') {
        pop.forEach((s, i) => {
          const x = (i + 0.5) * W / pop.length, y = H / 2, on = pair && pair.includes(i), win = last === i;
          U.svgEl('circle', { cx: x, cy: y, r: Math.min(34, W / pop.length / 2.6), fill: win ? '#f7e463' : on ? '#4fc1c6' : '#18255c', stroke: '#fff', 'stroke-width': on ? 3 : 1 }, svg);
          const t = U.svgEl('text', { x, y: y + 5, 'text-anchor': 'middle', fill: win || on ? '#0b1433' : '#fff', 'font-weight': 800, 'font-size': 15 }, svg); t.textContent = s.n;
          const f = U.svgEl('text', { x, y: y + 56, 'text-anchor': 'middle', fill: '#a9b3d6', 'font-size': 12 }, svg); f.textContent = 'fit ' + P.fit[i].toFixed(4);
        });
      } else {
        const g = U.svgEl('g', { transform: `rotate(${rot} ${cx} ${cy})`, style: 'transition:transform 1s cubic-bezier(.2,.8,.2,1)' }, svg);
        let a0 = -Math.PI / 2;
        pop.forEach((s, i) => {
          const a1 = a0 + p[i] * 2 * Math.PI, large = a1 - a0 > Math.PI ? 1 : 0;
          const path = pop.length === 1 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0`
            : `M${cx},${cy}L${cx + R * Math.cos(a0)},${cy + R * Math.sin(a0)}A${R},${R} 0 ${large} 1 ${cx + R * Math.cos(a1)},${cy + R * Math.sin(a1)}z`;
          U.svgEl('path', { d: path, fill: U.COLORS[i % 16], stroke: '#0b1433', 'stroke-width': 2, opacity: last === i ? 1 : 0.82 }, g);
          const am = (a0 + a1) / 2;
          const t = U.svgEl('text', { x: cx + R * 0.62 * Math.cos(am), y: cy + R * 0.62 * Math.sin(am) + 5, 'text-anchor': 'middle', fill: '#0b1433', 'font-weight': 800, 'font-size': 14 }, g);
          t.textContent = s.n;
          a0 = a1;
        });
        U.svgEl('path', { d: `M${cx},${cy - R + 14}l-10,-22h20z`, fill: '#fff' }, svg);
      }
      const N = pop.length, tot = pop.reduce((s, x) => s + (x.cnt || 0), 0);
      const tm = Math.max(...pop.map(s => s.TOC)), nm = Math.max(...pop.map(s => s.NV));
      $(el, '#cl-tab').innerHTML = `<thead><tr><th>Cá thể</th><th class="n">TOC</th><th class="n">NV</th><th class="n">fit (G1)</th><th class="n">p roulette</th><th class="n">p thứ hạng</th><th class="n">Được chọn</th></tr></thead><tbody>` +
        pop.map((s, i) => `<tr class="${last === i ? 'hl' : ''}"><td>${s.n}</td><td class="n">${fmt(s.TOC)}</td><td class="n">${s.NV}</td><td class="n" title="1/(${s.TOC}/${tm} + ${s.NV}/${nm})">${P.fit[i].toFixed(4)}</td><td class="n">${(P.rl[i] * 100).toFixed(1)}%</td><td class="n">${(P.rk[i] * 100).toFixed(1)}%</td><td class="n">${s.cnt || 0}${tot ? ' (' + Math.round((s.cnt || 0) / tot * 100) + '%)' : ''}</td></tr>`).join('') + '</tbody>';
      void N;
    };
    const once = () => {
      const P = probs();
      if (mode === 'tn') {
        const [i, j] = rnd.sample2(pop.length);
        pair = [i, j];
        last = P.fit[i] > P.fit[j] ? i : P.fit[j] > P.fit[i] ? j : (rnd() < 0.5 ? i : j);
        pop[last].cnt = (pop[last].cnt || 0) + 1;
        return `Bốc ${pop[i].n} và ${pop[j].n}: ${pop[last].n} thắng vì fit lớn hơn.`;
      }
      const p = mode === 'rk' ? P.rk : P.rl, u = rnd();
      let acc = 0, k = 0;
      for (; k < p.length - 1; k++) { acc += p[k]; if (u < acc) break; }
      last = k;
      pop[k].cnt = (pop[k].cnt || 0) + 1;
      let start = 0; for (let i = 0; i < k; i++) start += p[i];
      const mid = (start + p[k] / 2) * 360;
      rot = rot - (rot % 360) + 720 + (360 - mid);
      return `Số ngẫu nhiên ${(u * 100).toFixed(1)} rơi vào phần của ${pop[k].n}.`;
    };
    el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.m; pop.forEach(s => { s.cnt = 0; }); last = null; pair = null; $(el, '#cl-msg').textContent = ''; draw(); }));
    $(el, '#cl-1').addEventListener('click', () => { $(el, '#cl-msg').textContent = once(); draw(); });
    $(el, '#cl-100').addEventListener('click', () => { for (let i = 0; i < 100; i++) once(); $(el, '#cl-msg').textContent = 'Đã chọn thêm 100 lần. So cột "Được chọn" với xác suất lý thuyết.'; draw(); });
    $(el, '#cl-pop').addEventListener('click', () => { pop = Array.from({ length: 6 }, (_, i) => ({ n: 'I' + (i + 1), TOC: 300 + Math.round(rnd() * 200), NV: 3 + rnd.int(3) })); last = null; pair = null; draw(); });
    $(el, '#cl-t5').addEventListener('click', () => { pop = T5.map(([n, TOC, NV]) => ({ n, TOC, NV })); last = null; pair = null; draw(); });
    draw();
    U.onResize(svg, draw);
  };

  /* ---------- PMX ---------- */
  DEMOS.pmx = el => {
    let P1 = [5, 4, 6, 9, 7, 3, 1, 2, 8], P2 = [6, 3, 7, 2, 1, 9, 4, 8, 5], a = 3, b = 6, k = 0;
    el.innerHTML = head('Lai ghép ánh xạ từng phần (PMX)', 'Viền vàng: đoạn giữa · ô vàng: gen vừa điền') +
      `<div class="ctl"><div class="field"><label for="px-a">Điểm cắt đầu: vị trí <b id="px-av"></b></label><input type="range" id="px-a" min="1" max="9"></div>
       <div class="field"><label for="px-b">Điểm cắt cuối: vị trí <b id="px-bv"></b></label><input type="range" id="px-b" min="1" max="9"></div></div>
       <div id="px-rows"></div>
       <div class="ctl"><button class="pri" id="px-next">Bước tiếp</button><button id="px-all">Điền hết</button><button id="px-reset">Làm lại</button><button id="px-rnd">Cha mẹ ngẫu nhiên</button><button id="px-ex">Ví dụ bài báo</button></div>
       <div class="log" id="px-log" aria-live="polite"></div>`;
    const row = (lab, arr, hot) => `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b style="width:56px">${lab}</b><div class="chrom">${arr.map((g, i) =>
      `<span class="gene ${i >= a && i <= b ? 'seg' : ''} ${g == null ? 'empty' : ''} ${hot === i ? 'hot' : ''}">${g == null ? '·' : g}</span>`).join('')}</div></div>`;
    const draw = () => {
      $(el, '#px-a').value = a + 1; $(el, '#px-b').value = b + 1; $(el, '#px-av').textContent = a + 1; $(el, '#px-bv').textContent = b + 1;
      const r1 = V.GA.pmx(P1, P2, a, b), r2 = V.GA.pmx(P2, P1, a, b);
      const n1 = r1.steps.length, all = r1.steps.map(s => [1, s]).concat(r2.steps.map(s => [2, s]));
      const c1 = P1.map((_, i) => (i >= a && i <= b ? P2[i] : null)), c2 = P1.map((_, i) => (i >= a && i <= b ? P1[i] : null));
      const log = [`Đoạn giữa: vị trí ${a + 1}–${b + 1}. Con 1 nhận ${P2.slice(a, b + 1).join(' ')} của Cha 2; Con 2 nhận ${P1.slice(a, b + 1).join(' ')} của Cha 1.`,
        `Bảng ánh xạ cho Con 1: ${Array.from(r1.map).map(([x, y]) => x + '→' + y).join(', ')}`];
      let hot1 = null, hot2 = null;
      all.slice(0, k).forEach(([w, s], j) => {
        (w === 1 ? c1 : c2)[s.i] = s.gene;
        if (j === k - 1) { if (w === 1) hot1 = s.i; else hot2 = s.i; }
        if (j === n1) log.push(`Bảng ánh xạ cho Con 2: ${Array.from(r2.map).map(([x, y]) => x + '→' + y).join(', ')}`);
        log.push(`Con ${w}, vị trí ${s.i + 1}: gen ${s.from} của Cha ${w} ` + (s.chain.length > 1 ? `đã có trong đoạn giữa → ${s.chain.slice(1).join(' → ')} → điền ${s.gene}` : `chưa có → giữ nguyên ${s.gene}`));
      });
      if (k >= all.length) log.push(`Xong. Con 1 = ${c1.join(' ')}; Con 2 = ${c2.join(' ')}. Mỗi số xuất hiện đúng một lần: hoán vị hợp lệ.`);
      $(el, '#px-rows').innerHTML = row('Cha 1', P1) + row('Cha 2', P2) + '<hr style="margin:10px 0">' + row('Con 1', c1, hot1) + row('Con 2', c2, hot2);
      const lg = $(el, '#px-log'); lg.textContent = log.join('\n'); lg.scrollTop = lg.scrollHeight;
      $(el, '#px-next').disabled = k >= all.length;
      return all.length;
    };
    $(el, '#px-a').addEventListener('input', e => { a = Math.min(+e.target.value - 1, b); k = 0; draw(); });
    $(el, '#px-b').addEventListener('input', e => { b = Math.max(+e.target.value - 1, a); k = 0; draw(); });
    $(el, '#px-next').addEventListener('click', () => { k++; draw(); });
    $(el, '#px-all').addEventListener('click', () => { k = 99; draw(); });
    $(el, '#px-reset').addEventListener('click', () => { k = 0; draw(); });
    $(el, '#px-rnd').addEventListener('click', () => {
      const r = V.rng(Date.now() & 0xffff);
      P1 = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]); P2 = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      a = r.int(5); b = a + 2 + r.int(3); k = 0; draw();
    });
    $(el, '#px-ex').addEventListener('click', () => { P1 = [5, 4, 6, 9, 7, 3, 1, 2, 8]; P2 = [6, 3, 7, 2, 1, 9, 4, 8, 5]; a = 3; b = 6; k = 0; draw(); });
    draw();
  };

  /* ---------- Đột biến ---------- */
  DEMOS.dotbien = el => {
    const base = [4, 5, 1, 2, 6, 3];
    let cur = base.slice(), hi = [], msg = '';
    const rnd = V.rng(11);
    el.innerHTML = head('Ba kiểu đột biến hoán vị và xác suất giảm dần', 'Bài báo dùng hoán đổi với mp theo (G4)') +
      `<div class="ctl"><button data-t="swap" class="pri">Hoán đổi</button><button data-t="inv">Đảo đoạn</button><button data-t="ins">Chèn</button><button id="db-reset">Về [4, 5, 1, 2, 6, 3]</button></div>
       <div class="chrom" id="db-ch"></div><p class="out" id="db-msg"></p>
       <div class="grid2"><div><div class="ctl"><div class="field"><label for="db-mp">$mp_0$ = <b id="db-mpv"></b></label><input type="range" id="db-mp" min="0" max="0.3" step="0.01" value="0.05"></div>
       <div class="field"><label for="db-g">$M_{gen}$ = <b id="db-gv"></b></label><input type="range" id="db-g" min="10" max="300" step="10" value="150"></div></div>
       <p class="mut" id="db-exp"></p></div><svg class="viz" id="db-svg" role="img" aria-label="Xác suất đột biến theo thế hệ"></svg></div>`;
    const draw = () => {
      $(el, '#db-ch').innerHTML = cur.map((g, i) => `<span class="gene ${hi.includes(i) ? 'hot' : ''}">${g}</span>`).join('');
      $(el, '#db-msg').textContent = msg;
      const mp0 = +$(el, '#db-mp').value, M = +$(el, '#db-g').value;
      $(el, '#db-mpv').textContent = mp0.toFixed(2); $(el, '#db-gv').textContent = M;
      $(el, '#db-exp').textContent = `Với N = 100: thế hệ 1 khoảng ${fmt(100 * mp0 * (1 - 1 / M), 1)} cá thể con bị đột biến; thế hệ ${Math.round(M / 2)} còn ${fmt(100 * mp0 / 2, 1)}; thế hệ cuối gần 0. Đầu: khám phá rộng; cuối: tinh chỉnh.`;
      const data = []; for (let g = 0; g <= M; g += Math.max(1, M / 60)) data.push([g, mp0 * (1 - g / M)]);
      U.lines($(el, '#db-svg'), [{ data, color: '#f7e463' }], { ratio: 0.55, xlab: 'Thế hệ', ylab: 'mp', yfmt: v => v.toFixed(2), minH: 200 });
    };
    el.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => {
      const n = cur.length, before = cur.join(', ');
      let [i, j] = rnd.sample2(n); if (i > j) [i, j] = [j, i];
      if (b.dataset.t === 'swap') { [cur[i], cur[j]] = [cur[j], cur[i]]; hi = [i, j]; msg = `Hoán đổi vị trí ${i + 1} và ${j + 1}: [${before}] → [${cur.join(', ')}]`; }
      else if (b.dataset.t === 'inv') { cur = cur.slice(0, i).concat(cur.slice(i, j + 1).reverse(), cur.slice(j + 1)); hi = Array.from({ length: j - i + 1 }, (_, k) => i + k); msg = `Đảo đoạn vị trí ${i + 1}–${j + 1}: [${before}] → [${cur.join(', ')}]`; }
      else { const g = cur.splice(j, 1)[0]; cur.splice(i, 0, g); hi = [i]; msg = `Lấy gen ${g} ở vị trí ${j + 1} chèn vào vị trí ${i + 1}: [${before}] → [${cur.join(', ')}]`; }
      draw();
    }));
    $(el, '#db-reset').addEventListener('click', () => { cur = base.slice(); hi = []; msg = ''; draw(); });
    $(el, '#db-mp').addEventListener('input', draw); $(el, '#db-g').addEventListener('input', draw);
    draw();
    U.onResize($(el, '#db-svg'), draw);
  };

  /* ---------- NSGA-II: chọn lọc ưu tú ---------- */
  DEMOS.nsga = el => {
    let pts, N = 5, stage = 0;
    const reset = rand => {
      if (rand) {
        const r = V.rng(Date.now() & 0xffff);
        pts = Array.from({ length: 12 }, (_, i) => ({ n: String.fromCharCode(65 + i), TOC: 3100 + Math.round(r() * 80) * 10, NV: 6 + r.int(5) }));
        N = 6;
      } else { pts = TABLE2.map(([n, TOC, NV]) => ({ n, TOC, NV })); N = 5; }
      stage = 0;
    };
    reset(false);
    el.innerHTML = head('Một bước chọn lọc ưu tú của NSGA-II', 'Q = P ∪ F, giữ lại N cá thể') +
      `<div class="ctl"><div class="field" style="flex:0 1 220px"><label for="ns-n">Giữ lại N = <b id="ns-nv"></b></label><input type="range" id="ns-n" min="1" max="10"></div>
       <button class="pri" id="ns-next">Bước tiếp</button><button id="ns-reset">Làm lại</button><button id="ns-rnd">Quần thể ngẫu nhiên</button><button id="ns-ex">Bảng 2</button></div>
       <p class="out" id="ns-msg" aria-live="polite"></p>
       <div class="grid2"><svg class="viz" id="ns-svg" role="img" aria-label="Các cá thể và tầng"></svg><div class="tbl"><table class="stack" id="ns-tab"></table></div></div>`;
    const svg = $(el, '#ns-svg');
    const draw = () => {
      $(el, '#ns-n').max = pts.length; $(el, '#ns-n').value = N; $(el, '#ns-nv').textContent = N;
      const work = pts.map(p => Object.assign(p, { rank: 0, cd: undefined, keep: undefined }));
      const fr = V.GA.ndSort(work.slice());
      let left = N, overflow = -1;
      fr.forEach((f, k) => {
        if (f.length <= left) { f.forEach(p => { p.keep = true; }); left -= f.length; }
        else if (overflow < 0) { overflow = k; V.GA.crowding(f); f.slice().sort((x, y) => y.cd - x.cd).forEach((p, i) => { p.keep = i < left; }); left = 0; }
        else f.forEach(p => { p.keep = false; });
      });
      const msgs = ['Đây là quần thể gộp Q = P ∪ F. Bấm "Bước tiếp" để xếp tầng.',
        `Sắp xếp không trội: ${fr.map((f, k) => `tầng ${k + 1} = {${f.map(p => p.n).join(', ')}}`).join('; ')}.`,
        overflow < 0 ? `Mọi tầng đều vừa: giữ ${N} cá thể, không cần khoảng cách đám đông.` : `Lấy trọn ${fr.slice(0, overflow).map((f, k) => 'tầng ' + (k + 1)).join(', ') || 'không tầng nào'}; tầng ${overflow + 1} có ${fr[overflow].length} cá thể nhưng chỉ còn ${N - fr.slice(0, overflow).reduce((s, f) => s + f.length, 0)} chỗ: đây là tầng tràn.`,
        overflow < 0 ? 'Xong.' : `Tính CD trong tầng tràn: hai đầu mút nhận ∞; cá thể giữa cộng khoảng cách chuẩn hoá giữa hai láng giềng theo TOC và NV. Chọn CD lớn nhất.`,
        `Quần thể mới: {${pts.filter(p => p.keep).map(p => p.n).join(', ')}}.`];
      $(el, '#ns-msg').textContent = msgs[stage];
      const [x0, x1] = U.range(pts.map(p => p.TOC)), [y0, y1] = U.range(pts.map(p => p.NV), 0.15);
      const ax = U.axes(svg, { ratio: 0.62, minH: 240, xmin: x0, xmax: x1, ymin: y0, ymax: y1, yInt: true, xlab: 'TOC (USD)', ylab: 'NV' });
      for (const p of pts) {
        const fill = stage >= 1 ? FRONT_COL[(p.rank - 1) % 6] : '#a9b3d6';
        const out = stage >= 4 && !p.keep;
        U.svgEl('circle', { cx: ax.X(p.TOC), cy: ax.Y(p.NV), r: 9, fill: out ? 'none' : fill, stroke: fill, 'stroke-width': 2.5 }, svg);
        const t = U.svgEl('text', { x: ax.X(p.TOC), y: ax.Y(p.NV) - 14, 'text-anchor': 'middle', fill: '#fff', 'font-size': 12, 'font-weight': 700 }, svg);
        t.textContent = p.n + (stage >= 3 && p.cd !== undefined ? ' · ' + (p.cd === Infinity ? '∞' : p.cd.toFixed(2)) : '');
      }
      const cdTxt = p => (stage >= 3 && p.cd !== undefined ? (p.cd === Infinity ? '∞' : p.cd.toFixed(2)) : '');
      $(el, '#ns-tab').innerHTML = '<thead><tr><th>Cá thể</th><th class="n">TOC</th><th class="n">NV</th><th class="n">Tầng</th><th class="n">CD</th><th>Giữ lại</th></tr></thead><tbody>' +
        pts.slice().sort((x, y) => x.rank - y.rank || x.TOC - y.TOC).map(p => `<tr class="${stage >= 4 && p.keep ? 'hl' : ''}"><td>${p.n}</td><td class="n">${fmt(p.TOC)}</td><td class="n">${p.NV}</td><td class="n">${stage >= 1 ? p.rank : ''}</td><td class="n">${cdTxt(p)}</td><td>${stage >= 4 ? (p.keep ? 'có' : 'không') : ''}</td></tr>`).join('') + '</tbody>';
      $(el, '#ns-next').disabled = stage >= 4;
    };
    $(el, '#ns-next').addEventListener('click', () => { stage++; draw(); });
    $(el, '#ns-reset').addEventListener('click', () => { stage = 0; draw(); });
    $(el, '#ns-rnd').addEventListener('click', () => { reset(true); draw(); });
    $(el, '#ns-ex').addEventListener('click', () => { reset(false); draw(); });
    $(el, '#ns-n').addEventListener('input', e => { N = +e.target.value; stage = Math.min(stage, 0); draw(); });
    draw();
    U.onResize(svg, draw);
  };

  /* ---------- Tìm kiếm cục bộ phá – sửa (Bài toán 1) ---------- */
  DEMOS.tkcb = el => {
    const I = V.build(D.instances[0]);
    let solver = null, sol = null, plan = null, k = 0, seed = 5;
    el.innerHTML = head('Phá – sửa trên Bài toán 1 (43 khách)', 'Lời giải ban đầu: chạy GA 40 thế hệ không có tìm kiếm cục bộ') +
      `<div class="ctl"><button class="pri" id="lb-next">Bước tiếp</button><button id="lb-new">Chọn khách khác để phá</button></div>
       <div class="readout" id="lb-out"></div><p class="out" id="lb-msg" aria-live="polite"></p>
       <svg class="viz wide" id="lb-map" role="img" aria-label="Bản đồ Bài toán 1 với các khách bị gỡ"></svg>
       <div class="legend"><span><i style="border:2px solid #e8452c;background:none;border-radius:50%"></i>khách bị gỡ ra</span><span>đường mờ: tuyến không đổi</span></div>`;
    const prep = () => {
      if (!solver) {
        solver = new V.GA.Solver(I, { cluster: '3d', init: 'paper', levels: 1, N: 60, Mgen: 40, ls: false, seed: 43 }).setup();
        while (!solver.done) solver.step();
        sol = solver.gbest;
      }
      const rnd = V.rng(seed++), chrom = sol.chrom;
      const pivot = chrom[rnd.int(chrom.length)], routeOf = {};
      sol.routes.forEach((r, ri) => r.ids.forEach(id => { routeOf[id] = ri; }));
      const sims = chrom.filter(c => c !== pivot).map(c => [c, 1 / Math.max((routeOf[c] === routeOf[pivot] ? 1 : 0) + I.dist(pivot, c) / solver.maxD, 1e-6)]).sort((a, b) => b[1] - a[1]);
      const removed = [pivot].concat(sims.slice(0, 4).map(s => s[0]));
      const rs = new Set(removed);
      let best = chrom.filter(c => !rs.has(c));
      const keyOf = id => solver.cc[id].join(',');
      const ins = [];
      for (const rem of removed) {
        const positions = best.map((c, i) => (keyOf(c) === keyOf(rem) ? i : -1)).filter(i => i >= 0).concat([best.length]);
        let bp = positions[positions.length - 1], bt = Infinity;
        for (const pos of positions) { const t = V.evaluate(I, best.slice(0, pos).concat([rem], best.slice(pos)), solver.cc).TOC; if (t < bt - 1e-12) { bt = t; bp = pos; } }
        best.splice(bp, 0, rem);
        ins.push({ rem, toc: bt, tried: positions.length });
      }
      plan = { pivot, sims: sims.slice(0, 4), removed, ins, after: V.evaluate(I, best, solver.cc), partial: V.evaluate(I, chrom.filter(c => !rs.has(c)), solver.cc) };
      k = 0;
    };
    const draw = () => {
      const sid = id => 'khách ' + I.nodes[id].sid;
      let msg, routes = sol.routes, hiSet = new Set(), toc = sol.TOC;
      if (k === 0) msg = `Lời giải hiện tại có TOC' ${fmt(sol.TOC, 0)} USD với ${sol.NV} xe. Giả sử g_best đã kẹt 15 thế hệ: bắt đầu phá – sửa.`;
      else if (k === 1) { hiSet = new Set([plan.pivot]); msg = `Bước 1: chọn ngẫu nhiên ${sid(plan.pivot)} để gỡ.`; }
      else if (k === 2) { hiSet = new Set(plan.removed); routes = plan.partial.routes; toc = plan.partial.TOC; msg = `Bước 2–3: theo (Eq. 56), các khách giống nhất là ${plan.sims.map(([c, s]) => sid(c) + ' (s = ' + s.toFixed(2) + ')').join(', ')}. Gỡ tổng cộng ${plan.removed.length} khách; tuyến còn lại vẽ ở trên.`; }
      else if (k < 3 + plan.ins.length) { const j = k - 3, it = plan.ins[j]; hiSet = new Set(plan.removed.slice(j + 1)); msg = `Bước 4: chèn lại ${sid(it.rem)}: thử ${it.tried} vị trí trong cùng nhóm kho, chọn vị trí cho TOC' nhỏ nhất = ${fmt(it.toc, 0)} USD.`; toc = it.toc; routes = null; }
      else { toc = plan.after.TOC; routes = plan.after.routes; const better = plan.after.TOC < sol.TOC - 1e-9; msg = better ? `Lời giải mới tốt hơn (${fmt(sol.TOC, 0)} → ${fmt(plan.after.TOC, 0)} USD): thay g_best.` : `Lời giải mới không tốt hơn (${fmt(plan.after.TOC, 0)} USD): giữ g_best cũ. Phá – sửa không phải lúc nào cũng thành công; bấm "Chọn khách khác".`; }
      if (!routes) {
        const j = k - 3, rs = new Set(plan.removed.slice(j + 1));
        let ch = sol.chrom.filter(c => !new Set(plan.removed).has(c));
        // dựng lại nhiễm sắc thể sau j+1 lần chèn
        const tmp = ch.slice();
        for (let q = 0; q <= j; q++) {
          const rem = plan.removed[q], keyOf = id => solver.cc[id].join(',');
          const positions = tmp.map((c, i) => (keyOf(c) === keyOf(rem) ? i : -1)).filter(i => i >= 0).concat([tmp.length]);
          let bp = positions[positions.length - 1], bt = Infinity;
          for (const pos of positions) { const t = V.evaluate(I, tmp.slice(0, pos).concat([rem], tmp.slice(pos)), solver.cc).TOC; if (t < bt - 1e-12) { bt = t; bp = pos; } }
          tmp.splice(bp, 0, rem);
        }
        routes = V.evaluate(I, tmp, solver.cc).routes; hiSet = rs;
        void ch;
      }
      $(el, '#lb-msg').textContent = msg;
      $(el, '#lb-out').innerHTML = `<div><b>${fmt(sol.TOC, 0)}</b><span>TOC' trước (USD)</span></div><div><b>${fmt(toc, 0)}</b><span>TOC' hiện tại (USD)</span></div><div><b>${k}/${3 + plan.ins.length}</b><span>bước</span></div>`;
      U.map($(el, '#lb-map'), I, routes, { hi: hiSet, ratio: 0.62, dimSet: k === 2 ? hiSet : null });
      $(el, '#lb-next').disabled = k >= 3 + plan.ins.length;
    };
    $(el, '#lb-next').addEventListener('click', () => { k++; draw(); });
    $(el, '#lb-new').addEventListener('click', () => { prep(); draw(); });
    prep(); draw();
    U.onResize($(el, '#lb-map'), draw);
  };

  /* ---------- AP trên 6 điểm ---------- */
  DEMOS.ap = el => {
    const BASE = [[0, 0], [1, 0], [0, 2], [6, 5], [7, 5], [6, 7]];
    let pts = BASE.map(p => p.slice()), m = 0, lam = 0.5, prefMode = 'median', pref = -50;
    el.innerHTML = head('Lan truyền ái lực trên 6 điểm', 'Tương đồng s(i,k) = −khoảng cách² · bấm vào mặt phẳng để thêm điểm') +
      `<div class="ctl"><button class="pri" id="ap-next">Vòng tiếp</button><button id="ap-run">Chạy 30 vòng</button><button id="ap-reset">Về vòng 0</button><button id="ap-base">6 điểm ban đầu</button></div>
       <div class="ctl"><div class="field"><label for="ap-l">Làm mịn λ' = <b id="ap-lv"></b></label><input type="range" id="ap-l" min="0" max="0.9" step="0.1" value="0.5"></div>
       <div class="field"><label for="ap-p">Preference s(k,k) = <b id="ap-pv"></b></label><input type="range" id="ap-p" min="-150" max="-1" step="1"></div><button id="ap-med">Dùng trung vị</button></div>
       <div class="grid2"><div><svg class="viz" id="ap-svg" role="img" aria-label="Các điểm và tâm cụm"></svg><p class="out" id="ap-msg" aria-live="polite"></p></div>
       <div><h4 style="margin-top:0">A(k,k) + R(k,k) của từng điểm</h4><div class="bars" id="ap-bars"></div><div id="ap-mat"></div></div></div>`;
    const svg = $(el, '#ap-svg');
    const simM = () => {
      const S = pts.map(a => pts.map(b => -((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2)));
      const off = []; S.forEach((r, i) => r.forEach((v, j) => { if (i !== j) off.push(v); }));
      const med = V.AP.median(off);
      if (prefMode === 'median') pref = med;
      S.forEach((r, i) => { r[i] = pref; });
      return S.map(r => Float64Array.from(r));
    };
    let ax;
    const draw = () => {
      const S = simM();
      const res = m ? V.AP.run(S, { damping: lam, maxIter: m, conv: 1e9, keep: true, keepMatrices: pts.length <= 8 }) : null;
      const h = res ? res.hist[res.hist.length - 1] : null;
      $(el, '#ap-lv').textContent = lam.toFixed(1); $(el, '#ap-p').value = pref; $(el, '#ap-pv').textContent = fmt(pref, 1);
      ax = U.axes(svg, { ratio: 0.8, minH: 260, xmin: -1, xmax: 9, ymin: -1, ymax: 9, xlab: 'x', ylab: 'y', padL: 40 });
      const cen = h ? h.centers : [];
      if (h && cen.length) pts.forEach((p, i) => { const c = h.assign[i]; if (c !== i && c >= 0) U.svgEl('line', { x1: ax.X(p[0]), y1: ax.Y(p[1]), x2: ax.X(pts[c][0]), y2: ax.Y(pts[c][1]), stroke: U.COLORS[cen.indexOf(c) % 16], 'stroke-width': 2.5 }, svg); });
      pts.forEach((p, i) => {
        const isC = cen.includes(i), col = h && cen.length ? U.COLORS[cen.indexOf(h.assign[i]) % 16] : '#a9b3d6';
        if (isC) U.svgEl('circle', { cx: ax.X(p[0]), cy: ax.Y(p[1]), r: 17, fill: 'none', stroke: '#fff', 'stroke-width': 3 }, svg);
        U.svgEl('circle', { cx: ax.X(p[0]), cy: ax.Y(p[1]), r: 11, fill: col }, svg);
        const t = U.svgEl('text', { x: ax.X(p[0]), y: ax.Y(p[1]) + 5, 'text-anchor': 'middle', fill: '#0b1433', 'font-weight': 800, 'font-size': 13 }, svg); t.textContent = i + 1;
      });
      const diag = h ? h.diag : pts.map(() => 0);
      const mx = Math.max(1, ...diag.map(Math.abs));
      $(el, '#ap-bars').innerHTML = diag.map((v, i) => `<div class="brow ${v > 0 ? 'me' : ''}"><span>Điểm ${i + 1}${cen.includes(i) ? ' · tâm' : ''}</span><div class="bt" style="position:relative"><div class="bf" style="position:absolute;left:${v < 0 ? 50 - Math.abs(v) / mx * 50 : 50}%;width:${Math.abs(v) / mx * 50}%;${v < 0 ? 'background:#e8452c' : ''}"></div><div style="position:absolute;left:50%;top:0;bottom:0;border-left:1px solid #a9b3d6"></div></div><span class="bv">${v.toFixed(2)}</span></div>`).join('');
      const mat = (name, M) => `<h4>${name} sau vòng ${m}</h4><div class="tbl"><table><thead><tr><th></th>${pts.map((_, k) => `<th class="n">k=${k + 1}</th>`).join('')}</tr></thead><tbody>${M.map((r, i) => `<tr><td>i=${i + 1}</td>${r.map(v => `<td class="n">${(Math.round(v * 100) / 100).toString()}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
      $(el, '#ap-mat').innerHTML = h && h.R ? mat('Độ phù hợp R', h.R) + mat('Độ sẵn sàng A', h.A) : '';
      $(el, '#ap-msg').textContent = !m ? 'Vòng 0: R = A = 0. Bấm "Vòng tiếp" để các điểm trao đổi thông điệp.'
        : cen.length ? `Vòng ${m}: ${cen.length} tâm cụm (điểm ${cen.map(c => c + 1).join(', ')}); viền trắng là tâm, đường nối là phép gán.` + (cen.length === pts.length ? ' Mọi điểm đều tự làm tâm: dấu hiệu dao động khi λ\' quá nhỏ.' : '')
          : `Vòng ${m}: chưa có tâm cụm nào (mọi A(k,k) + R(k,k) ≤ 0).`;
    };
    svg.addEventListener('click', ev => {
      const r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, p = ax.inv((ev.clientX - r.left) * vb.width / r.width, (ev.clientY - r.top) * vb.height / r.height);
      if (p.x < -1 || p.x > 9 || p.y < -1 || p.y > 9 || pts.length >= 14) return;
      pts.push([Math.round(p.x * 2) / 2, Math.round(p.y * 2) / 2]); m = 0; draw();
    });
    $(el, '#ap-next').addEventListener('click', () => { m++; draw(); });
    $(el, '#ap-run').addEventListener('click', () => { m += 30; draw(); });
    $(el, '#ap-reset').addEventListener('click', () => { m = 0; draw(); });
    $(el, '#ap-base').addEventListener('click', () => { pts = BASE.map(p => p.slice()); m = 0; lam = 0.5; prefMode = 'median'; $(el, '#ap-l').value = 0.5; draw(); });
    $(el, '#ap-l').addEventListener('input', e => { lam = +e.target.value; m = 0; draw(); });
    $(el, '#ap-p').addEventListener('input', e => { prefMode = 'manual'; pref = +e.target.value; m = 0; draw(); });
    $(el, '#ap-med').addEventListener('click', () => { prefMode = 'median'; m = 0; draw(); });
    draw();
    U.onResize(svg, draw);
  };

  /* ---------- Quét góc cực, 1 tầng và 2 tầng ---------- */
  DEMOS.polar = el => {
    const I = V.build(D.instances[0]);
    const cl3 = V.AP.clusterInstance(I, '3d'), clS = V.AP.clusterInstance(I, 'std');
    let mode = 'polar2', anim = null;
    const MODES = { rand1: 'Thuật toán gốc: Table 7, 1 tầng', paper2: 'Table 7 + 2 tầng', polar2: 'Đề xuất: góc cực + 2 tầng' };
    el.innerHTML = head('Nhiễm sắc thể ban đầu trên Bài toán 1', 'Mỗi màu là một cụm khách nhỏ do AP tìm ra') +
      `<div class="ctl" role="group" aria-label="Cách khởi tạo">${Object.entries(MODES).map(([k, v]) => `<button data-m="${k}">${v}</button>`).join('')}<button id="po-new">Tạo cá thể khác</button></div>
       <div class="chrom" id="po-ch" style="gap:3px"></div>
       <div class="readout" id="po-out"></div>
       <svg class="viz wide" id="po-map" role="img" aria-label="Bản đồ Bài toán 1 với các cụm và tuyến của cá thể ban đầu"></svg><p class="mut" id="po-msg"></p>`;
    let seed = 1, chrom, cl;
    const make = () => {
      cl = mode === 'rand1' ? cl3 : clS;
      const s = new V.GA.Solver(I, { N: 10, seed: seed, cluster: mode === 'rand1' ? '3d' : 'std', init: mode === 'polar2' ? 'polar' : 'paper', levels: mode === 'rand1' ? 1 : 2 });
      s.cl = cl; s.cc = cl.custCluster;
      const pop = s.initPop();
      chrom = pop[mode === 'polar2' ? (seed % 2 ? 0 : 1 + (seed % 4)) : 0];
    };
    const colorOf = {};
    clS.small.forEach((g, k) => g.members.forEach(id => { colorOf['std' + id] = k; }));
    cl3.small.forEach((g, k) => g.members.forEach(id => { colorOf['3d' + id] = k; }));
    const draw = (upto) => {
      el.querySelectorAll('[data-m]').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === mode));
      const tag = mode === 'rand1' ? '3d' : 'std';
      const n = upto == null ? chrom.length : upto;
      $(el, '#po-ch').innerHTML = chrom.map((id, i) => `<span class="gene" style="min-width:18px;height:26px;font-size:11px;padding:0 3px;background:${i < n ? U.COLORS[colorOf[tag + id] % 16] : '#18255c'};color:#0b1433">${i < n ? colorOf[tag + id] + 1 : ''}</span>`).join('');
      const s = V.evaluate(I, chrom, cl.custCluster);
      $(el, '#po-out').innerHTML = `<div><b>${cl.small.length}</b><span>cụm nhỏ</span></div><div><b>${cl.clusters.size}</b><span>nhóm kho (tầng 1)</span></div><div><b>${fmt(s.TOC, 0)}</b><span>TOC' của cá thể này (USD)</span></div><div><b>${s.NV}</b><span>xe</span></div>`;
      const cx = I.depots.reduce((a, d) => a + d.x, 0) / I.nd, cy = I.depots.reduce((a, d) => a + d.y, 0) / I.nd;
      U.map($(el, '#po-map'), I, upto == null ? s.routes : [], {
        ratio: 0.62, extra: (svg, sc) => {
          U.svgEl('circle', { cx: sc.X(cx), cy: sc.Y(cy), r: 5, fill: '#fff' }, svg);
          if (upto != null && upto > 0) {
            const p = I.nodes[chrom[Math.min(upto, chrom.length) - 1]];
            U.svgEl('line', { x1: sc.X(cx), y1: sc.Y(cy), x2: sc.X(cx) + (sc.X(p.x) - sc.X(cx)) * 3, y2: sc.Y(cy) + (sc.Y(p.y) - sc.Y(cy)) * 3, stroke: '#fff', 'stroke-width': 1.5, opacity: 0.6 }, svg);
            chrom.slice(0, upto).forEach((id, i) => { const c = I.nodes[id]; const t = U.svgEl('text', { x: sc.X(c.x) + 6, y: sc.Y(c.y) - 6, fill: '#fff', 'font-size': 10 }, svg); t.textContent = i + 1; });
          }
          for (const c of I.customers) U.svgEl('circle', { cx: sc.X(c.x), cy: sc.Y(c.y), r: 7, fill: 'none', stroke: U.COLORS[colorOf[tag + c.id] % 16], 'stroke-width': 2.5 }, svg);
        },
      });
      $(el, '#po-msg').textContent = mode === 'rand1' ? 'Mạng có 1 DD và 1 PD nên mọi cụm cùng cặp kho: tầng 1 chỉ có một nhóm, khách các cụm bị xáo lẫn vào nhau. Tuyến "nhảy cóc" khắp bản đồ.'
        : mode === 'paper2' ? 'Giữ danh sách cụm nhỏ: mỗi cụm là một khối liền trên nhiễm sắc thể, nhưng thứ tự khối và khách trong khối vẫn ngẫu nhiên.'
          : 'Sắp cụm và khách theo góc cực quanh trọng tâm kho (chấm trắng): khách liền nhau trên nhiễm sắc thể nằm cạnh nhau trên bản đồ. Bấm "Tạo cá thể khác" để xem các chiến lược quét vòng, cửa sổ thời gian, xáo trộn.';
    };
    const run = () => {
      if (anim) cancelAnimationFrame(anim);
      make();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { draw(); return; }
      let i = 0, t0 = 0;
      const tick = t => { if (!t0) t0 = t; i = Math.floor((t - t0) / 40); if (i >= chrom.length) { anim = null; draw(); return; } draw(i); anim = requestAnimationFrame(tick); };
      anim = requestAnimationFrame(tick);
    };
    el.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => { mode = b.dataset.m; seed = 1; run(); }));
    $(el, '#po-new').addEventListener('click', () => { seed++; run(); });
    make(); draw();
    U.onResize($(el, '#po-map'), () => { if (!anim) draw(); });
  };

  /* ---------- Dữ liệu 30 bài toán ---------- */
  DEMOS.dulieu = el => {
    el.innerHTML = head('Duyệt 30 bài toán', 'Thanh ngang ở biểu đồ dưới là cửa sổ thời gian của từng khách, sắp theo giờ mở') +
      `<div class="ctl"><label for="dl-s">Bài toán</label><select id="dl-s">${D.instances.map((x, i) => `<option value="${i}">${esc(x.name)} · ${x.customers.length} khách · ${x.depots.length} kho</option>`).join('')}</select></div>
       <div class="readout" id="dl-out"></div>
       <div class="grid2"><svg class="viz" id="dl-map" role="img" aria-label="Bản đồ bài toán"></svg><svg class="viz" id="dl-tw" role="img" aria-label="Cửa sổ thời gian của các khách"></svg></div>`;
    const draw = () => {
      const raw = D.instances[+$(el, '#dl-s').value], I = V.build(raw);
      const dl = I.customers.filter(c => c.q > 0), pk = I.customers.filter(c => c.p > 0);
      const w = I.customers.reduce((s, c) => s + c.r - c.l, 0) / I.customers.length;
      $(el, '#dl-out').innerHTML = [[I.customers.length, 'khách'], [dl.length + ' / ' + pk.length, 'giao / gom'], [I.depots.filter(d => d.t === 'D').length + ' / ' + I.depots.filter(d => d.t === 'P').length, 'DD / PD'],
        [fmt(dl.reduce((s, c) => s + c.q, 0)), 'tổng hàng giao'], [fmt(pk.reduce((s, c) => s + c.p, 0)), 'tổng hàng gom'], [fmt(w, 1) + ' giờ', 'độ rộng cửa sổ TB'],
        [Math.ceil(dl.reduce((s, c) => s + c.q, 0) / 100) + '+', 'xe tối thiểu theo tải giao']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
      U.map($(el, '#dl-map'), I, [], { ratio: 0.8, title: c => `${c.sid}: ${c.q ? 'giao ' + c.q : 'gom ' + c.p}, ${hm(c.l)}–${hm(c.r)}` });
      const cs = I.customers.slice().sort((a, b) => a.l - b.l);
      const tmax = Math.max(...cs.map(c => c.r));
      const ax = U.axes($(el, '#dl-tw'), { ratio: 0.8, xmin: 0, xmax: Math.ceil(tmax), ymin: 0, ymax: cs.length + 1, xlab: 'Giờ (tính từ lúc kho mở cửa)', ylab: 'Khách', yfmt: () => '', padL: 30 });
      const svg = $(el, '#dl-tw');
      cs.forEach((c, i) => U.svgEl('line', { x1: ax.X(c.l), x2: ax.X(c.r), y1: ax.Y(i + 1), y2: ax.Y(i + 1), stroke: c.q ? '#4fc1c6' : '#f7e463', 'stroke-width': Math.max(1.5, Math.min(5, (ax.H - 60) / cs.length - 1)) }, svg));
    };
    $(el, '#dl-s').addEventListener('change', draw);
    draw();
    U.onResize($(el, '#dl-map'), draw);
  };

  /* ---------- Kết quả thực nghiệm ---------- */
  DEMOS.ketqua = el => {
    const VAR = D.resultsMeta.variants, R = D.results;
    const MET = { TOC: ["TOC' (USD)", 0], NV: ['Số xe NV', 1], TD: ['Quãng đường (km)', 0], PC: ['Phạt cửa sổ PC (USD)', 0], CT: ['Thời gian chạy (giây)', 1] };
    el.innerHTML = head('Kết quả 8 thuật toán trên 30 bài toán', 'Seed 43 · mỗi cặp chạy một lần · vàng: phương pháp đề xuất') +
      `<div class="ctl"><label for="kq-m">Chỉ số</label><select id="kq-m">${Object.entries(MET).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select>
       <label for="kq-i">Phạm vi</label><select id="kq-i"><option value="avg">Trung bình 30 bài toán</option>${R.map((r, i) => `<option value="${i}">Bài toán ${i + 1} (${r.n} khách, ${r.nd} kho)</option>`).join('')}</select></div>
       <div class="bars" id="kq-bars"></div><p class="mut" id="kq-wins"></p>
       <div id="kq-mapw" hidden><div class="ctl"><label for="kq-a">Xem tuyến của</label><select id="kq-a">${VAR.map(v => `<option value="${v.key}">${esc(v.name)}</option>`).join('')}</select></div>
       <svg class="viz wide" id="kq-map" role="img" aria-label="Tuyến xe của lời giải được chọn"></svg><p class="mut" id="kq-sum"></p></div>`;
    const wins = {}; VAR.forEach(v => { wins[v.key] = 0; });
    R.forEach(r => { const b = VAR.reduce((x, v) => (r.algos[v.key].TOC < r.algos[x.key].TOC ? v : x)); wins[b.key]++; });
    const draw = () => {
      const m = $(el, '#kq-m').value, sc = $(el, '#kq-i').value, [lab, dec] = MET[m];
      const val = v => (sc === 'avg' ? R.reduce((s, r) => s + r.algos[v.key][m], 0) / R.length : R[+sc].algos[v.key][m]);
      const vals = VAR.map(v => ({ v, x: val(v) }));
      const mx = Math.max(...vals.map(o => o.x)), mn = Math.min(...vals.map(o => o.x));
      $(el, '#kq-bars').innerHTML = vals.map(({ v, x }, i) => `<div class="brow ${i === 0 ? 'me' : ''}"><span>${esc(v.name)}${x === mn ? ' ★' : ''}</span><div class="bt"><div class="bf" style="width:${x / mx * 100}%"></div></div><span class="bv">${fmt(x, dec)}</span></div>`).join('');
      $(el, '#kq-wins').textContent = sc === 'avg' ? `${lab} trung bình; ★ là nhỏ nhất. Số bài toán đạt TOC' nhỏ nhất: ` + VAR.filter(v => wins[v.key]).map(v => `${v.name} ${wins[v.key]}/30`).join(', ') + '.'
        : `${lab} trên Bài toán ${+sc + 1}; ★ là nhỏ nhất.`;
      $(el, '#kq-mapw').hidden = sc === 'avg';
      if (sc !== 'avg') {
        const I = V.build(D.instances[+sc]), a = R[+sc].algos[$(el, '#kq-a').value];
        const routes = a.routes.map(([o, d, ids]) => V.evalRoute(I, o, d, ids)), t = V.totals(routes);
        U.map($(el, '#kq-map'), I, routes, { ratio: 0.62 });
        const open = routes.filter(r => r.o !== r.d).length;
        $(el, '#kq-sum').textContent = `${t.NV} xe, ${fmt(t.TD, 0)} km, TOC' tính lại ${fmt(t.TOC, 2)} USD (file kết quả: ${fmt(a.TOC, 2)}). ${open}/${routes.length} tuyến là tuyến mở DD → PD. Lỗi kiểm tra: ${V.verify(I, routes).length}.`;
      }
    };
    ['#kq-m', '#kq-i', '#kq-a'].forEach(s => $(el, s).addEventListener('change', draw));
    draw();
    U.onResize(el, draw);
  };

  window.DEMOS = DEMOS;
})();
