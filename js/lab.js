/* Phòng thí nghiệm: chạy NSGA-II trong trình duyệt; và bản đồ chạy tự động ở trang chủ. */
(function () {
  'use strict';
  const V = window.VRP, U = window.UI, D = window.DATA;
  const { esc, fmt, hm } = U;
  const $ = (el, s) => el.querySelector(s);

  const PRESETS = {
    ga: { name: 'GA cơ bản (không phân cụm, khởi tạo ngẫu nhiên)', cluster: 'none', init: 'random', levels: 1 },
    '3d': { name: '3DAPANSGA-II (thuật toán gốc)', cluster: '3d', init: 'paper', levels: 1, py: '3d_ap_paper_L1' },
    std1: { name: 'STD-AP-ANSGA-II, 1 tầng', cluster: 'std', init: 'polar', levels: 1, py: 'std_ap_polar_L1' },
    std2: { name: 'STD-AP-ANSGA-II, 2 tầng (đề xuất)', cluster: 'std', init: 'polar', levels: 2, py: 'std_ap_polar_L2' },
  };
  const rawOf = v => (v === 'vd' ? D.viDuNho : D.instances[+v]);
  const distinct = pop => { const m = new Map(); pop.forEach(s => { const k = s.TOC.toFixed(2) + '|' + s.NV; if (!m.has(k)) m.set(k, s); }); return Array.from(m.values()); };

  function pareto(svg, pop, front, init) {
    const all = distinct(pop).concat(init || []);
    if (!all.length) return;
    const [x0, x1] = U.range(all.map(s => s.TOC)), ny = all.map(s => s.NV);
    const ax = U.axes(svg, { ratio: 0.6, minH: 220, xmin: Math.max(0, x0), xmax: x1, ymin: Math.min(...ny) - 0.6, ymax: Math.max(...ny) + 0.6, yInt: true, xlab: "TOC' (USD)", ylab: 'NV' });
    (init || []).forEach(s => U.svgEl('circle', { cx: ax.X(s.TOC), cy: ax.Y(s.NV), r: 3, fill: 'none', stroke: '#a9b3d6', opacity: 0.45 }, svg));
    const fs = new Set(front);
    distinct(pop).forEach(s => { if (!fs.has(s)) U.svgEl('circle', { cx: ax.X(s.TOC), cy: ax.Y(s.NV), r: 4, fill: '#8b9bff', opacity: 0.8 }, svg); });
    const f = distinct(front).sort((a, b) => a.TOC - b.TOC);
    if (f.length > 1) U.svgEl('polyline', { points: f.map(s => ax.X(s.TOC) + ',' + ax.Y(s.NV)).join(' '), fill: 'none', stroke: '#f7e463', 'stroke-width': 1.5, opacity: 0.6 }, svg);
    f.forEach(s => U.svgEl('circle', { cx: ax.X(s.TOC), cy: ax.Y(s.NV), r: 6, fill: '#f7e463', stroke: '#0b1433' }, svg));
  }

  function LAB(el) {
    el.innerHTML = `<div class="demo" style="margin-top:0">
      <div class="ctl">
        <div class="field"><label for="lb-inst">Bài toán</label><select id="lb-inst"><option value="vd">Ví dụ 6 khách (sức chứa 10)</option>${D.instances.map((x, i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>${esc(x.name)} · ${x.customers.length} khách · ${x.depots.filter(d => d.t === 'D').length} DD, ${x.depots.filter(d => d.t === 'P').length} PD</option>`).join('')}</select></div>
        <div class="field"><label for="lb-pre">Biến thể</label><select id="lb-pre">${Object.entries(PRESETS).map(([k, p]) => `<option value="${k}" ${k === 'std2' ? 'selected' : ''}>${p.name}</option>`).join('')}</select></div>
      </div>
      <div class="ctl">
        <div class="field"><label for="lb-n">Quần thể $N_{IND}$ = <b id="lb-nv"></b></label><input type="range" id="lb-n" min="10" max="200" step="10" value="100"></div>
        <div class="field"><label for="lb-g">Số thế hệ $M_{gen}$ = <b id="lb-gv"></b></label><input type="range" id="lb-g" min="10" max="500" step="10" value="150"></div>
        <div class="field"><label for="lb-cp">Lai ghép $cp$ = <b id="lb-cpv"></b></label><input type="range" id="lb-cp" min="0" max="1" step="0.05" value="0.9"></div>
        <div class="field"><label for="lb-mp">Đột biến $mp_0$ = <b id="lb-mpv"></b></label><input type="range" id="lb-mp" min="0" max="0.5" step="0.01" value="0.05"></div>
      </div>
      <div class="ctl">
        <label for="lb-seed">Seed</label><input id="lb-seed" type="number" value="43" min="1" max="99999" style="width:110px">
        <label><input type="checkbox" id="lb-ls" checked> Tìm kiếm cục bộ phá – sửa ($R_{Lg}$ = 15)</label>
        <label for="lb-sp">Tốc độ</label><select id="lb-sp"><option value="slow">Chậm, để quan sát</option><option value="mid" selected>Vừa</option><option value="fast">Nhanh nhất</option></select>
      </div>
      <div class="ctl"><button class="pri" id="lb-run">Chạy</button><button id="lb-step">Một thế hệ</button><button id="lb-reset">Đặt lại</button></div>
      <div class="readout" id="lb-out"></div>
      <div class="grid2">
        <div><h4 style="margin-top:0">Tuyến của lời giải TOC' nhỏ nhất</h4><svg class="viz" id="lb-map" role="img" aria-label="Bản đồ tuyến của lời giải tốt nhất"></svg>
          <div class="legend"><span><i style="background:#3b4fd8"></i>DD</span><span><i style="background:#e8452c"></i>PD</span><span><i style="background:#4fc1c6;border-radius:50%"></i>khách giao</span><span><i style="background:#f7e463;border-radius:50%"></i>khách gom</span></div></div>
        <div><h4 style="margin-top:0">Quần thể trên mặt phẳng (TOC', NV)</h4><svg class="viz" id="lb-par" role="img" aria-label="Quần thể và biên Pareto"></svg>
          <div class="legend"><span><i style="background:#f7e463;border-radius:50%"></i>tầng 1 (biên Pareto)</span><span><i style="background:#8b9bff;border-radius:50%"></i>các cá thể khác</span><span><i style="border:1px solid #a9b3d6;border-radius:50%"></i>quần thể ban đầu</span></div>
          <h4>Hội tụ</h4><svg class="viz" id="lb-conv" role="img" aria-label="Đường hội tụ TOC theo thế hệ"></svg>
          <div class="legend"><span><i style="background:#f7e463"></i>TOC' tốt nhất</span><span><i style="background:#4fc1c6"></i>TOC' trung bình quần thể</span><span><i style="background:#e8452c"></i>thế hệ có tìm kiếm cục bộ</span></div></div>
      </div>
      <details><summary>Lịch trình từng xe của lời giải tốt nhất</summary><div class="tbl"><table class="stack" id="lb-routes"></table></div></details>
    </div>
    <h2>Bảng so sánh các lần chạy</h2>
    <p class="mut">Mỗi lần chạy đủ số thế hệ được thêm vào đây. Cột "Python" là kết quả thực nghiệm của đề tài (seed 43, N = 100, M_gen = 150) cho cùng bài toán và biến thể, để đối chiếu.</p>
    <div class="tbl"><table class="stack" id="lb-cmp"><thead><tr><th>Bài toán</th><th>Biến thể</th><th class="n">N / M_gen</th><th class="n">Seed</th><th class="n">TOC' thế hệ 0</th><th class="n">TOC' cuối</th><th class="n">NV</th><th class="n">Python</th><th class="n">Giây</th></tr></thead><tbody><tr class="empty"><td colspan="9" class="mut">Chưa có lần chạy nào. Bấm "Chạy" và đợi đủ số thế hệ.</td></tr></tbody></table></div>`;

    let S = null, I = null, running = false, raf = 0, t0 = 0, ms = 0, lastDraw = 0, logged = false;
    const ids = ['n', 'g', 'cp', 'mp'];
    const val = id => +$(el, '#lb-' + id).value;
    const labels = () => {
      $(el, '#lb-nv').textContent = val('n'); $(el, '#lb-gv').textContent = val('g');
      $(el, '#lb-cpv').textContent = val('cp').toFixed(2); $(el, '#lb-mpv').textContent = val('mp').toFixed(2);
    };
    const reset = () => {
      stop();
      labels();
      const inst = $(el, '#lb-inst').value;
      I = V.build(rawOf(inst));
      const p = PRESETS[$(el, '#lb-pre').value];
      S = new V.GA.Solver(I, { N: val('n'), Mgen: val('g'), cp: val('cp'), mp0: val('mp'), seed: +$(el, '#lb-seed').value || 1, ls: $(el, '#lb-ls').checked,
        cluster: p.cluster, init: p.init, levels: p.levels });
      const a = performance.now();
      S.setup();
      ms = performance.now() - a;
      logged = false;
      draw(true);
    };
    const draw = force => {
      const now = performance.now();
      if (!force && now - lastDraw < 90) return;
      lastDraw = now;
      const front = S.front(), best = S.gbest;
      const pyKey = PRESETS[$(el, '#lb-pre').value].py, inst = $(el, '#lb-inst').value;
      const py = pyKey && inst !== 'vd' ? D.results[+inst].algos[pyKey] : null;
      $(el, '#lb-out').innerHTML = [[S.gen + ' / ' + S.o.Mgen, 'thế hệ'], [fmt(best.TOC, 0), "TOC' tốt nhất (USD)"], [best.NV, 'số xe'], [fmt(best.TD, 0), 'km'],
        [distinct(front).length, 'nghiệm Pareto khác nhau'], [S.lsCount, 'lần tìm kiếm cục bộ'], [fmt(S.evals), 'lần đánh giá'], [fmt(ms / 1000, 1) + ' s', 'thời gian']]
        .concat(py ? [[fmt(py.TOC, 0), "Python, seed 43"]] : []).map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
      U.map($(el, '#lb-map'), I, best.routes, { ratio: 0.8, labels: I.customers.length <= 10, arrows: I.customers.length <= 10 });
      pareto($(el, '#lb-par'), S.pop, front, S.initial);
      U.lines($(el, '#lb-conv'), [{ data: S.history.map(h => [h.gen, h.avg]), color: '#4fc1c6', w: 1.6 }, { data: S.history.map(h => [h.gen, h.best]), color: '#f7e463' }],
        { ratio: 0.5, minH: 200, xmax: S.o.Mgen, xlab: 'Thế hệ', ylab: "TOC'", marks: S.history.filter(h => h.ls).map(h => ({ x: h.gen })) });
      $(el, '#lb-routes').innerHTML = '<thead><tr><th>Xe</th><th>Kho đầu → cuối</th><th class="n">Khách</th><th class="n">km</th><th class="n">Rời kho</th><th class="n">Về kho</th><th class="n">Giao / gom</th><th class="n">Phạt (USD)</th></tr></thead><tbody>' +
        best.routes.map((r, i) => `<tr><td><span class="pill" style="background:${U.COLORS[i % 16]};color:#0b1433">${i + 1}</span></td><td>${I.nodes[r.o].t === 'D' ? 'DD' : 'PD'} ${esc(I.nodes[r.o].sid)} → ${I.nodes[r.d].t === 'D' ? 'DD' : 'PD'} ${esc(I.nodes[r.d].sid)}</td><td class="n">${r.ids.length}</td><td class="n">${fmt(r.dist, 1)}</td><td class="n">${hm(r.dep)}</td><td class="n">${hm(r.ret)}</td><td class="n">${r.q} / ${r.p}</td><td class="n">${fmt(r.pc, 1)}</td></tr>`).join('') + '</tbody>';
      $(el, '#lb-run').textContent = running ? 'Tạm dừng' : S.done ? 'Chạy lại' : S.gen ? 'Chạy tiếp' : 'Chạy';
      $(el, '#lb-step').disabled = S.done;
      if (S.done && !logged) { logged = true; log(py); }
    };
    const log = py => {
      const tb = $(el, '#lb-cmp tbody'), inst = $(el, '#lb-inst');
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${esc(inst.options[inst.selectedIndex].text.split(' · ')[0])}</td><td>${esc(PRESETS[$(el, '#lb-pre').value].name)}</td><td class="n">${S.o.N} / ${S.o.Mgen}</td><td class="n">${S.o.seed}</td><td class="n">${fmt(S.history[0].best, 0)}</td><td class="n"><strong>${fmt(S.gbest.TOC, 0)}</strong></td><td class="n">${S.gbest.NV}</td><td class="n">${py ? fmt(py.TOC, 0) + ' (' + py.NV + ')' : '–'}</td><td class="n">${fmt(ms / 1000, 1)}</td>`;
      tb.querySelectorAll('tr.empty').forEach(r => r.remove());
      tb.prepend(tr);
    };
    const loop = () => {
      if (!running) return;
      const sp = $(el, '#lb-sp').value, a = performance.now();
      if (sp === 'slow') { if (a - t0 > 220) { S.step(); t0 = a; } }
      else if (sp === 'mid') S.step();
      else while (!S.done && performance.now() - a < 14) S.step();
      ms += performance.now() - a;
      if (S.done) { running = false; draw(true); return; }
      draw();
      raf = requestAnimationFrame(loop);
    };
    function stop() { running = false; cancelAnimationFrame(raf); }
    $(el, '#lb-run').addEventListener('click', () => {
      if (running) { stop(); draw(true); return; }
      if (S.done) reset();
      running = true; t0 = 0; draw(true); raf = requestAnimationFrame(loop);
    });
    $(el, '#lb-step').addEventListener('click', () => { stop(); const a = performance.now(); S.step(); ms += performance.now() - a; draw(true); });
    $(el, '#lb-reset').addEventListener('click', reset);
    ['#lb-inst', '#lb-pre', '#lb-seed', '#lb-ls'].forEach(s => $(el, s).addEventListener('change', reset));
    ids.forEach(id => $(el, '#lb-' + id).addEventListener('input', labels));
    ids.forEach(id => $(el, '#lb-' + id).addEventListener('change', reset));
    reset();
    U.onResize($(el, '#lb-map'), () => draw(true));
    return { stop };
  }

  // Bản đồ trang chủ: GA cơ bản trên Bài toán 1, vẽ lại mỗi thế hệ, chạy lặp
  function HERO() {
    const svg = document.getElementById('hero-map'), meta = document.getElementById('hero-meta');
    const I = V.build(D.instances[0]);
    let S, t0 = 0, raf = 0, seed = 43, pauseUntil = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = () => { S = new V.GA.Solver(I, { N: 60, Mgen: 120, cluster: 'std', init: 'random', levels: 2, seed: seed++ }).setup(); };
    const draw = () => {
      U.map(svg, I, S.gbest.routes, { ratio: 0.75 });
      meta.innerHTML = `<div><b>${S.gen}</b>thế hệ</div><div><b>${fmt(S.gbest.TOC, 0)}</b>TOC' tốt nhất (USD)</div><div><b>${S.gbest.NV}</b>xe</div><div><b>${fmt(S.history[0].best, 0)}</b>TOC' lúc bắt đầu</div>`;
    };
    const tick = t => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !document.getElementById('trang-chu').classList.contains('on')) return;
      if (t < pauseUntil || t - t0 < 110) return;
      t0 = t;
      if (S.done) { start(); draw(); pauseUntil = t + 600; return; }
      S.step(); draw();
      if (S.done) pauseUntil = t + 3500;
    };
    start();
    if (reduce) { while (!S.done) S.step(); draw(); }
    else { draw(); raf = requestAnimationFrame(tick); }
    U.onResize(svg, draw);
  }

  window.LAB = LAB;
  window.HERO = HERO;
})();
