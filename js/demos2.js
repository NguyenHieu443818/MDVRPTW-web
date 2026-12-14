/* Minh hoạ cho người mới: GA đồ chơi, giải phẫu GA, một thế hệ trên ví dụ 6 khách, lai ghép một điểm,
   tự lập tuyến, ba nhóm phương pháp, tìm lỗi ràng buộc, kiểm định Wilcoxon từng bước, mô phỏng hệ thống. */
(function () {
  'use strict';
  const V = window.VRP, U = window.UI, D = window.DATA, DEMOS = window.DEMOS;
  const { esc, fmt, hm } = U;
  const head = (t, s) => `<div class="dh"><h4>${t}</h4>${s ? `<small class="mut">${s}</small>` : ''}</div>`;
  const $ = (el, sel) => el.querySelector(sel);
  const E = V.build(D.viDuNho);
  const sidOf = id => E.nodes[id].sid;
  const idOf = s => E.customers.find(c => c.sid === s).id;
  const K = arr => arr.map(k => idOf('K' + k));
  const num = id => +sidOf(id).slice(1);
  const phaseBar = (names, k, attr) => `<ol class="phase">${names.map((n, i) => `<li class="${i === k ? 'on' : i < k ? 'ok' : ''}"${attr ? ` ${attr}="${i}" tabindex="0" role="button"` : ''}>${n}</li>`).join('')}</ol>`;
  const nameOf = k => String.fromCharCode(65 + (k % 26)) + (k >= 26 ? Math.floor(k / 26) : '');
  const routeTxt = r => `${sidOf(r.o)} → ${r.ids.map(sidOf).join(' → ')} → ${sidOf(r.d)}`;
  const geneSm = (k, cls) => { const c = E.nodes[idOf('K' + k)]; return `<span class="gene sm ${c.q ? 'd' : 'p'} ${cls || ''}">${k}</span>`; };

  /* =====================================================================
     1. GA trên bài toán đồ chơi: tìm chỗ thấp nhất của một đường gập ghềnh
     ===================================================================== */
  DEMOS.gadochoi = el => {
    const g = (u, m, s) => Math.exp(-(((u - m) / s) ** 2));
    const F = Array.from({ length: 256 }, (_, x) => { const u = x / 255 * 10; return 5 - 1.3 * g(u, 2.3, 0.8) - 1.0 * g(u, 5.1, 0.45) - 2.6 * g(u, 7.6, 0.9) + 0.18 * Math.sin(3.1 * u); });
    const FMIN = Math.min(...F), GX = F.indexOf(FMIN);
    const N = 8, NB = 8, PH = ['1. Quần thể', '2. Chọn lọc', '3. Lai ghép', '4. Đột biến', '5. Thay thế'];
    const toBits = x => Array.from({ length: NB }, (_, i) => (x >> (NB - 1 - i)) & 1);
    const toX = b => b.reduce((s, v) => s * 2 + v, 0);
    const best = p => Math.min(...p.map(s => s.f)), avg = p => p.reduce((s, x) => s + x.f, 0) / p.length;
    let rnd, pop, gen, ph, pairs, kids, merged, hist, timer = null, seed = 3, cnt;
    const mk = (bits, extra) => Object.assign({ bits, x: toX(bits), f: F[toX(bits)] }, extra || {});
    const reset = () => {
      stop();
      rnd = V.rng(seed); gen = 0; ph = 0; pairs = kids = merged = null; cnt = 0;
      pop = Array.from({ length: N }, () => mk(toBits(rnd.int(110)), { n: nameOf(cnt++) })).sort((a, b) => a.f - b.f);
      hist = [[0, best(pop), avg(pop)]];
    };
    el.innerHTML = head('Thuật toán di truyền trên một bài toán đồ chơi', 'Tìm chỗ thấp nhất trên đường cong · 8 cá thể · mỗi cá thể là 8 bit') +
      `<div id="gd-ph"></div>
       <div class="ctl"><button class="pri" id="gd-next">Bước tiếp</button><button id="gd-gen">Chạy 1 thế hệ</button><button id="gd-auto">Tự chạy</button><button id="gd-reset">Quần thể mới</button></div>
       <div class="ctl"><div class="field" style="flex:0 1 260px"><label for="gd-mp">Xác suất đột biến mỗi bit mp = <b id="gd-mpv"></b></label><input type="range" id="gd-mp" min="0" max="0.3" step="0.01" value="0.05"></div>
       <label><input type="checkbox" id="gd-el" checked> Giữ ưu tú (gộp cha mẹ và con, giữ 8 cá thể tốt nhất)</label></div>
       <p class="out say" id="gd-msg" aria-live="polite"></p>
       <div class="grid2"><div><svg class="viz" id="gd-svg" role="img" aria-label="Đường cong và vị trí các cá thể"></svg>
         <div class="legend"><span><i style="background:#4fc1c6;border-radius:50%"></i>cá thể hiện tại</span><span><i style="border:2px solid #f7e463;border-radius:50%;background:none"></i>con mới sinh</span><span><i style="background:#e8452c"></i>đáy sâu nhất (đáp án mà GA không biết trước)</span></div>
         <h4>Qua các thế hệ</h4><svg class="viz" id="gd-hist" role="img" aria-label="Độ cao tốt nhất và trung bình qua các thế hệ"></svg>
         <div class="legend"><span><i style="background:#f7e463"></i>cá thể tốt nhất</span><span><i style="background:#4fc1c6"></i>trung bình quần thể</span><span><i style="background:#e8452c"></i>đáy sâu nhất</span></div></div>
       <div class="tbl"><table class="ind" id="gd-tab"></table></div></div>`;
    const svg = $(el, '#gd-svg');
    const bitsHTML = (s, opt) => `<span class="bits">${s.bits.map((b, i) => `<i class="${s.org ? s.org[i] : ''}${s.flips && s.flips.includes(i) && opt.flip ? ' flip' : ''}${s.cut === i ? ' cut' : ''}">${b}</i>`).join('')}</span>`;
    const tour = () => {
      const [i, j] = rnd.sample2(N), w = pop[i].f <= pop[j].f ? i : j;
      return { w, l: w === i ? j : i };
    };
    const step = () => {
      const mp = +$(el, '#gd-mp').value;
      if (ph === 0) { pairs = Array.from({ length: N / 2 }, () => [tour(), tour()]); ph = 1; }
      else if (ph === 1) {
        kids = [];
        for (const [a, b] of pairs) {
          const A = pop[a.w], B = pop[b.w];
          if (rnd() < 0.9) {
            const c = 1 + rnd.int(NB - 1);
            kids.push(mk(A.bits.slice(0, c).concat(B.bits.slice(c)), { org: Array(NB).fill('a').fill('b', c), cut: c, from: [A.n, B.n] }));
            kids.push(mk(B.bits.slice(0, c).concat(A.bits.slice(c)), { org: Array(NB).fill('b').fill('a', c), cut: c, from: [B.n, A.n] }));
          } else {
            kids.push(mk(A.bits.slice(), { org: Array(NB).fill('a'), from: [A.n], copy: true }));
            kids.push(mk(B.bits.slice(), { org: Array(NB).fill('b'), from: [B.n], copy: true }));
          }
        }
        kids.forEach(k => { k.n = nameOf(cnt++); });
        ph = 2;
      } else if (ph === 2) {
        kids = kids.map(k => {
          const flips = [], bits = k.bits.slice();
          for (let i = 0; i < NB; i++) if (rnd() < mp) { bits[i] ^= 1; flips.push(i); }
          return Object.assign(mk(bits), { n: k.n, org: k.org, cut: k.cut, from: k.from, copy: k.copy, flips, before: k.x });
        });
        ph = 3;
      } else if (ph === 3) {
        merged = $(el, '#gd-el').checked ? pop.concat(kids) : kids.slice();
        // giữ N cá thể tốt nhất, ưu tiên các vị trí khác nhau để quần thể không thành 8 bản sao
        const srt = merged.slice().sort((a, b) => a.f - b.f), uniq = [], dup = [];
        srt.forEach(x => (uniq.some(y => y.x === x.x) ? dup : uniq).push(x));
        const keep = uniq.concat(dup).slice(0, N);
        merged.forEach(s => { s.keep = keep.includes(s); });
        if (!$(el, '#gd-el').checked) pop.forEach(s => { s.keep = false; });
        ph = 4;
      } else {
        pop = (merged || kids).filter(s => s.keep).sort((a, b) => a.f - b.f).map(s => ({ n: s.n, bits: s.bits, x: s.x, f: s.f }));
        gen++; ph = 0; pairs = kids = merged = null;
        hist.push([gen, best(pop), avg(pop)]);
      }
    };
    const oneGen = () => { do step(); while (ph !== 0); };
    function stop() { if (timer) { clearInterval(timer); timer = null; const b = $(el, '#gd-auto'); if (b) b.textContent = 'Tự chạy'; } }
    const draw = () => {
      $(el, '#gd-ph').innerHTML = phaseBar(PH, ph) + `<div class="mut" style="font-size:14px">Thế hệ <b style="color:#fff">${gen}</b> · bấm "Bước tiếp" để đi qua từng bước của một thế hệ</div>`;
      $(el, '#gd-mpv').textContent = (+$(el, '#gd-mp').value).toFixed(2);
      const ax = U.axes(svg, { ratio: 0.5, minH: 230, xmin: 0, xmax: 255, ymin: 1.8, ymax: 5.5, xlab: 'Vị trí x (giải mã từ 8 bit)', ylab: 'Độ cao' });
      let d = `M${ax.X(0)},${ax.Y(1.8)}`;
      F.forEach((v, x) => { d += `L${ax.X(x)},${ax.Y(v)}`; });
      U.svgEl('path', { d: d + `L${ax.X(255)},${ax.Y(1.8)}z`, fill: 'rgba(79,193,198,.08)', stroke: '#a9b3d6', 'stroke-width': 1.6 }, svg);
      U.svgEl('path', { d: `M${ax.X(GX)},${ax.Y(FMIN) + 4}l-6,12h12z`, fill: '#e8452c' }, svg);
      const dot = (s, style) => {
        const cx = ax.X(s.x), cy = ax.Y(s.f);
        U.svgEl('circle', { cx, cy, r: 7, fill: style.fill || 'none', stroke: style.stroke || 'none', 'stroke-width': 2.5, opacity: style.op || 1 }, svg);
        if (style.lab) { const t = U.svgEl('text', { x: cx, y: cy - 11, 'text-anchor': 'middle', fill: '#fff', 'font-size': 11, 'font-weight': 700, opacity: style.op || 1 }, svg); t.textContent = s.n; }
      };
      const chosen = new Set(pairs ? pairs.flat().map(t => t.w) : []);
      pop.forEach((s, i) => dot(s, { fill: '#4fc1c6', op: ph >= 2 && ph < 4 ? 0.3 : ph === 4 && !s.keep ? 0.25 : ph === 1 && !chosen.has(i) ? 0.35 : 1, lab: ph <= 1, stroke: ph === 1 && chosen.has(i) ? '#fff' : null }));
      if (kids) kids.forEach(s => dot(s, { stroke: '#f7e463', fill: ph === 4 && s.keep ? '#f7e463' : 'none', op: ph === 4 && !s.keep ? 0.3 : 1, lab: true }));
      const m = $(el, '#gd-msg'), tab = $(el, '#gd-tab');
      const row = (s, note, opt) => `<tr class="${opt && opt.hl ? 'hl' : ''}"><td><b>${s.n}</b></td><td>${bitsHTML(s, opt || {})}${note ? `<small class="note-l">${note}</small>` : ''}</td><td class="n">${s.x}</td><td class="n">${s.f.toFixed(2)}</td></tr>`;
      const th = `<thead><tr><th>Cá thể</th><th>Nhiễm sắc thể (8 bit)</th><th class="n">x</th><th class="n">Độ cao</th></tr></thead>`;
      if (ph === 0) {
        m.innerHTML = `<strong>Quần thể thế hệ ${gen}.</strong> Mỗi cá thể là một chuỗi 8 bit (<em>nhiễm sắc thể</em>). Đổi chuỗi bit sang số được vị trí $x$ từ 0 đến 255 (<em>giải mã</em>). Độ cao tại $x$ cho biết cá thể tốt hay kém (<em>độ thích nghi</em>): càng thấp càng tốt.` +
          (gen === 0 ? ` Quần thể ban đầu được đặt ở phía trái (x &lt; 110) để bạn thấy nó di chuyển dần sang đáy sâu nhất ở x = ${GX}.` : '') +
          (best(pop) <= FMIN + 0.05 ? ` <strong style="color:#f7e463">Đã có cá thể xuống tới đáy sâu nhất (x ≈ ${GX}) sau ${gen} thế hệ.</strong>` : '');
        tab.innerHTML = th + '<tbody>' + pop.map(s => row(s, s.f <= best(pop) + 1e-9 ? 'tốt nhất' : '', { hl: s.f <= best(pop) + 1e-9 })).join('') + '</tbody>';
      } else if (ph === 1) {
        m.innerHTML = `<strong>Chọn lọc bằng giải đấu.</strong> Mỗi trận bốc ngẫu nhiên 2 cá thể; ai thấp hơn thắng và được làm cha mẹ. Cá thể tốt thắng nhiều trận nên được chọn nhiều lần; cá thể kém vẫn có cơ hội nếu gặp đối thủ kém hơn. Viền trắng: cá thể được chọn.`;
        tab.innerHTML = `<thead><tr><th>Cặp</th><th>Cha (thắng – thua)</th><th>Mẹ (thắng – thua)</th></tr></thead><tbody>` +
          pairs.map(([a, b], k) => `<tr><td>${k + 1}</td><td><b>${pop[a.w].n}</b> (${pop[a.w].f.toFixed(2)}) – ${pop[a.l].n} (${pop[a.l].f.toFixed(2)})</td><td><b>${pop[b.w].n}</b> (${pop[b.w].f.toFixed(2)}) – ${pop[b.l].n} (${pop[b.l].f.toFixed(2)})</td></tr>`).join('') + '</tbody>';
      } else if (ph === 2) {
        const nc = kids.filter(k => k.copy).length / 2;
        m.innerHTML = `<strong>Lai ghép một điểm.</strong> Mỗi cặp cắt ở cùng một chỗ (vạch vàng). Con thứ nhất lấy phần đầu của cha (xanh) và phần sau của mẹ (vàng); con thứ hai ngược lại. Con thừa hưởng một phần của cả hai nên thường nằm "giữa" cha mẹ hoặc ở chỗ mới.` + (nc ? ` ${nc} cặp không lai ghép (xác suất 10%), con là bản sao của cha mẹ.` : '');
        tab.innerHTML = th + '<tbody>' + kids.map(s => row(s, 'con của ' + s.from.join(' × '))).join('') + '</tbody>';
      } else if (ph === 3) {
        const nf = kids.reduce((s, k) => s + k.flips.length, 0);
        m.innerHTML = `<strong>Đột biến.</strong> Mỗi bit có xác suất mp = ${(+$(el, '#gd-mp').value).toFixed(2)} bị lật 0 ↔ 1 (ô đỏ). Lần này có ${nf} bit bị lật. Đột biến đưa con tới những chỗ mà cha mẹ chưa từng đến, nhờ vậy quần thể không bị kẹt ở một thung lũng.`;
        tab.innerHTML = th + '<tbody>' + kids.map(s => row(s, s.flips.length ? `x: ${s.before} → ${s.x}` : 'không đổi', { flip: true })).join('') + '</tbody>';
      } else {
        const el2 = $(el, '#gd-el').checked;
        m.innerHTML = el2 ? `<strong>Thay thế, giữ ưu tú.</strong> Gộp 8 cha mẹ và 8 con, giữ 8 cá thể thấp nhất (tô vàng). Cá thể tốt nhất không bao giờ bị mất, nên đường "tốt nhất" ở biểu đồ dưới chỉ đi xuống hoặc đứng yên.`
          : `<strong>Thay thế toàn bộ.</strong> 8 con thay hết 8 cha mẹ, kể cả khi con kém hơn. Cá thể tốt nhất có thể bị mất: đường "tốt nhất" ở biểu đồ dưới có lúc đi lên.`;
        tab.innerHTML = th + '<tbody>' + merged.slice().sort((a, b) => a.f - b.f).map(s => row(s, s.keep ? 'giữ lại' : 'bị loại', { hl: s.keep })).join('') + '</tbody>';
      }
      if (window.APP) APP.math(m);
      U.lines($(el, '#gd-hist'), [{ data: hist.map(h => [h[0], h[2]]), color: '#4fc1c6' }, { data: hist.map(h => [h[0], h[1]]), color: '#f7e463' },
        { data: [[0, FMIN], [Math.max(1, gen), FMIN]], color: '#e8452c', dash: '5 4', w: 1.4 }], { ratio: 0.4, minH: 170, xlab: 'Thế hệ', ylab: 'Độ cao', yfmt: v => v.toFixed(1) });
    };
    $(el, '#gd-next').addEventListener('click', () => { stop(); step(); draw(); });
    $(el, '#gd-gen').addEventListener('click', () => { stop(); oneGen(); draw(); });
    $(el, '#gd-auto').addEventListener('click', () => {
      if (timer) { stop(); return; }
      $(el, '#gd-auto').textContent = 'Dừng';
      timer = setInterval(() => { if (!el.isConnected || gen >= 60 || !el.offsetParent) { stop(); return; } oneGen(); draw(); }, 350);
    });
    $(el, '#gd-reset').addEventListener('click', () => { seed++; reset(); draw(); });
    $(el, '#gd-mp').addEventListener('input', () => { $(el, '#gd-mpv').textContent = (+$(el, '#gd-mp').value).toFixed(2); });
    reset(); draw();
    U.onResize(svg, draw);
  };

  /* =====================================================================
     2. Giải phẫu: gen, nhiễm sắc thể, giải mã, cá thể, độ thích nghi, quần thể
     ===================================================================== */
  DEMOS.giaiphau = el => {
    const r = V.rng(21);
    const chroms = [[4, 5, 1, 2, 6, 3]].concat(Array.from({ length: 4 }, () => r.shuffle([1, 2, 3, 4, 5, 6])));
    const pop = chroms.map((c, i) => Object.assign(V.evaluate(E, K(c)), { c, n: 'Cá thể ' + (i + 1) }));
    let sel = 0, term = 'ca', gpos = 0;
    const TERMS = {
      gen: ['Gen', 'Một ô trên nhiễm sắc thể. Ở bài toán này mỗi gen là một khách hàng: số 1–6 là K1–K6 (xanh: khách giao, vàng: khách gom).'],
      nst: ['Nhiễm sắc thể', 'Dãy gen xếp theo một thứ tự, ở đây là một hoán vị của 6 khách. Nó chỉ nói "xét khách theo thứ tự nào", chưa nói xe nào đi đâu.'],
      giaima: ['Giải mã', 'Quy tắc biến nhiễm sắc thể thành lời giải thật: duyệt từ trái sang phải, xếp khách vào xe đang mở, xe sắp quá tải thì mở xe mới, chọn kho theo dạng tuyến.'],
      ca: ['Cá thể', 'Một lời giải đầy đủ: nhiễm sắc thể cùng các tuyến xe giải mã ra từ nó.'],
      thichnghi: ['Độ thích nghi', 'Con số cho biết cá thể tốt đến đâu. Ở đây dùng hai mục tiêu: TOC\' (USD) và số xe NV, càng nhỏ càng tốt.'],
      qt: ['Quần thể', 'Nhiều cá thể cùng tồn tại. GA cải thiện cả quần thể qua các thế hệ, không chỉ sửa một lời giải. Bấm một cá thể để xem bên phải.'],
    };
    el.innerHTML = head('Các thành phần của thuật toán di truyền', 'Bấm vào một thuật ngữ để thấy nó nằm ở đâu') +
      `<div class="ctl" role="group" aria-label="Thuật ngữ">${Object.entries(TERMS).map(([k, v]) => `<button data-term="${k}">${v[0]}</button>`).join('')}</div>
       <p class="out say" id="gp-def" aria-live="polite"></p>
       <div class="anat">
         <div class="an-box" data-t="qt"><h5>Quần thể (5 cá thể)</h5><div id="gp-pop"></div></div>
         <div class="an-box" data-t="ca"><h5 id="gp-name"></h5>
           <div class="an-part" data-t="nst"><small class="mut">Nhiễm sắc thể · bấm một gen</small><div class="chrom" id="gp-ch"></div></div>
           <div class="an-part" data-t="giaima"><small class="mut">Giải mã ra các tuyến</small><div id="gp-rt"></div></div>
           <svg class="viz" id="gp-map" role="img" aria-label="Các tuyến của cá thể đang chọn"></svg>
           <div class="an-part" data-t="thichnghi"><small class="mut">Độ thích nghi</small><div class="readout" id="gp-fit" style="margin:4px 0 0"></div></div>
         </div>
       </div>`;
    const draw = () => {
      const s = pop[sel];
      el.querySelectorAll('[data-term]').forEach(b => b.setAttribute('aria-pressed', b.dataset.term === term));
      $(el, '#gp-pop').innerHTML = pop.map((p, i) => `<button class="an-row ${i === sel ? 'on' : ''}" data-i="${i}"><span>${p.n}</span><span class="chrom" style="margin:0">${p.c.map(k => geneSm(k)).join('')}</span><span class="mut">${fmt(p.TOC, 0)} USD · ${p.NV} xe</span></button>`).join('');
      $(el, '#gp-name').textContent = s.n + ' (đang chọn)';
      $(el, '#gp-ch').innerHTML = s.c.map((k, i) => `<button class="gene ${E.nodes[idOf('K' + k)].q ? 'd' : 'p'} ${term === 'gen' && i === gpos ? 'glow-g' : ''}" data-g="${i}" aria-label="Gen ${i + 1}: K${k}">${k}</button>`).join('');
      $(el, '#gp-rt').innerHTML = s.routes.map((rt, i) => `<div><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Xe ${i + 1}</span> ${routeTxt(rt)}</div>`).join('');
      $(el, '#gp-fit').innerHTML = `<div><b>${fmt(s.TOC, 2)}</b><span>TOC' (USD)</span></div><div><b>${s.NV}</b><span>số xe NV</span></div>`;
      U.map($(el, '#gp-map'), E, s.routes, { labels: true, arrows: true, ratio: 0.6 });
      el.querySelectorAll('[data-t]').forEach(x => x.classList.toggle('glow', x.dataset.t === term || (term === 'gen' && x.dataset.t === 'nst')));
      let def = `<strong>${TERMS[term][0]}:</strong> ${TERMS[term][1]}`;
      if (term === 'gen') { const c = E.nodes[idOf('K' + s.c[gpos])]; def += ` Gen ở vị trí ${gpos + 1} là <strong>${c.sid}</strong>: ${c.q ? 'giao ' + c.q : 'gom ' + c.p} đơn vị, muốn được phục vụ từ ${hm(c.l)} đến ${hm(c.r)}.`; }
      $(el, '#gp-def').innerHTML = def;
      el.querySelectorAll('#gp-pop [data-i]').forEach(b => b.addEventListener('click', () => { sel = +b.dataset.i; term = 'qt'; draw(); }));
      el.querySelectorAll('#gp-ch [data-g]').forEach(b => b.addEventListener('click', () => { gpos = +b.dataset.g; term = 'gen'; draw(); }));
    };
    el.querySelectorAll('[data-term]').forEach(b => b.addEventListener('click', () => { term = b.dataset.term; draw(); }));
    draw();
    U.onResize($(el, '#gp-map'), draw);
  };

  /* =====================================================================
     3. Lai ghép một điểm làm hỏng hoán vị
     ===================================================================== */
  DEMOS.motdiem = el => {
    let P1 = [1, 2, 3, 4, 5, 6], P2 = [4, 5, 1, 2, 6, 3], c = 3;
    el.innerHTML = head('Thử lai ghép một điểm trên hoán vị', 'Con = phần đầu của Cha 1 + phần sau của Cha 2') +
      `<div class="ctl"><div class="field" style="flex:0 1 260px"><label for="md-c">Điểm cắt sau vị trí <b id="md-cv"></b></label><input type="range" id="md-c" min="1" max="5"></div>
       <button id="md-rnd">Cha mẹ ngẫu nhiên</button><button id="md-ex">Ví dụ</button></div>
       <div id="md-rows"></div><div id="md-msg" aria-live="polite"></div>`;
    const draw = () => {
      $(el, '#md-c').value = c; $(el, '#md-cv').textContent = c;
      const child = P1.slice(0, c).concat(P2.slice(c));
      const cnt = {}; child.forEach(k => { cnt[k] = (cnt[k] || 0) + 1; });
      const dup = Object.keys(cnt).filter(k => cnt[k] > 1).map(Number), miss = [1, 2, 3, 4, 5, 6].filter(k => !cnt[k]);
      const row = (lab, arr, cls) => `<div class="mrow"><b>${lab}</b><div class="chrom" style="margin:4px 0">${arr.map((k, i) => `<span class="gene ${cls(k, i)}">${k}</span>`).join('')}</div></div>`;
      $(el, '#md-rows').innerHTML = row('Cha 1', P1, (k, i) => (i < c ? 'fa' : 'dim')) + row('Cha 2', P2, (k, i) => (i >= c ? 'fb' : 'dim')) +
        row('Con', child, (k, i) => (dup.includes(k) ? 'bad' : i < c ? 'fa' : 'fb'));
      $(el, '#md-msg').innerHTML = dup.length
        ? `<div class="note warn"><p><strong>Con không hợp lệ.</strong> Khách ${dup.map(k => 'K' + k).join(', ')} xuất hiện hai lần (ô đỏ), còn ${miss.map(k => 'K' + k).join(', ')} bị mất. Giải mã ra thì ${dup.map(k => 'K' + k).join(', ')} được phục vụ hai lần và ${miss.map(k => 'K' + k).join(', ')} không ai phục vụ: vi phạm ràng buộc (C1) "mỗi khách đúng một lần". Đây là lý do cần một kiểu lai ghép riêng cho hoán vị như PMX.</p></div>`
        : `<div class="note"><p>Lần này con vẫn là một hoán vị hợp lệ, nhưng đó chỉ là may mắn. Kéo điểm cắt hoặc bấm "Cha mẹ ngẫu nhiên" để thấy lỗi thường xảy ra.</p></div>`;
    };
    $(el, '#md-c').addEventListener('input', e => { c = +e.target.value; draw(); });
    $(el, '#md-rnd').addEventListener('click', () => { const r = V.rng(Date.now() & 0xffff); P1 = r.shuffle([1, 2, 3, 4, 5, 6]); P2 = r.shuffle([1, 2, 3, 4, 5, 6]); draw(); });
    $(el, '#md-ex').addEventListener('click', () => { P1 = [1, 2, 3, 4, 5, 6]; P2 = [4, 5, 1, 2, 6, 3]; c = 3; draw(); });
    draw();
  };

  /* =====================================================================
     4. Một thế hệ GA hoàn chỉnh trên ví dụ 6 khách
     ===================================================================== */
  let OPT6 = null;
  const opt6 = () => {
    if (OPT6) return OPT6;
    let best = null;
    const perm = (a, k) => {
      if (k === a.length) { const s = V.evaluate(E, K(a)); if (!best || s.TOC < best.TOC - 1e-9) best = s; return; }
      for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(a, k + 1); [a[k], a[i]] = [a[i], a[k]]; }
    };
    perm([1, 2, 3, 4, 5, 6], 0);
    OPT6 = best;
    return best;
  };
  DEMOS.vongdoi = el => {
    const N = 6, MP = 0.3, PH = ['1. Đánh giá', '2. Chọn lọc', '3. Lai ghép PMX', '4. Đột biến', '5. Đánh giá con', '6. Thay thế'];
    let rnd, pop, gen, ph, pairs, kids, merged, cnt, sel, seed = 8, hist;
    const ev = c => Object.assign(V.evaluate(E, K(c)), { c });
    const reset = () => {
      rnd = V.rng(seed); gen = 0; ph = 0; cnt = 0; pairs = kids = merged = null; sel = null;
      pop = Array.from({ length: N }, () => Object.assign(ev(rnd.shuffle([1, 2, 3, 4, 5, 6])), { n: nameOf(cnt++) }));
      hist = [Math.min(...pop.map(s => s.TOC))];
    };
    el.innerHTML = head('Một thế hệ của GA trên ví dụ 6 khách', 'N = 6 cá thể · ở đây đặt xác suất đột biến 0.3 cho dễ thấy (bài báo dùng 0.05)') +
      `<div id="vd2-ph"></div>
       <div class="ctl"><button class="pri" id="vd2-next">Bước tiếp</button><button id="vd2-gen">Chạy 1 thế hệ</button><button id="vd2-10">Chạy 10 thế hệ</button><button id="vd2-reset">Quần thể mới</button></div>
       <p class="out say" id="vd2-msg" aria-live="polite"></p>
       <div class="readout" id="vd2-out"></div>
       <div class="grid2"><div class="tbl"><table class="ind" id="vd2-tab"></table></div>
       <div><svg class="viz" id="vd2-map" role="img" aria-label="Tuyến xe của cá thể đang chọn"></svg><div id="vd2-rt" class="mut" style="font-size:14px;margin-top:6px"></div></div></div>`;
    const step = () => {
      if (ph === 0) {
        const fit = V.GA.fitness(pop);
        pop.forEach((s, i) => { s.fit = fit[i]; });
        const tour = () => { const [i, j] = rnd.sample2(N); const w = fit[i] > fit[j] || (fit[i] === fit[j] && rnd() < 0.5) ? i : j; return { w, l: w === i ? j : i }; };
        pairs = Array.from({ length: N / 2 }, () => [tour(), tour()]);
        ph = 1;
      } else if (ph === 1) {
        kids = [];
        for (const [a, b] of pairs) {
          const A = pop[a.w], B = pop[b.w];
          let [x, y] = rnd.sample2(6); if (x > y) [x, y] = [y, x];
          kids.push({ c: V.GA.pmx(B.c, A.c, x, y).child, seg: [x, y], from: [A.n, B.n], n: nameOf(cnt++) });
          kids.push({ c: V.GA.pmx(A.c, B.c, x, y).child, seg: [x, y], from: [B.n, A.n], n: nameOf(cnt++) });
        }
        ph = 2;
      } else if (ph === 2) {
        kids.forEach(k => { k.sw = null; if (rnd() < MP) { const [i, j] = rnd.sample2(6); k.before = k.c.slice(); k.c = V.GA.swapMutate(k.c, i, j); k.sw = [i, j]; } });
        ph = 3;
      } else if (ph === 3) {
        kids = kids.map(k => Object.assign(ev(k.c), { n: k.n, from: k.from, sw: k.sw, seg: k.seg, kid: true }));
        ph = 4;
      } else if (ph === 4) {
        merged = pop.concat(kids).map(s => Object.assign(s, { keep: false }));
        V.GA.envSelect(merged.slice(), N).forEach(s => { s.keep = true; });
        ph = 5;
      } else {
        pop = merged.filter(s => s.keep).map(s => ({ c: s.c, n: s.n, routes: s.routes, TOC: s.TOC, NV: s.NV, chrom: s.chrom }));
        gen++; ph = 0; pairs = kids = merged = null;
        hist.push(Math.min(...pop.map(s => s.TOC)));
      }
    };
    const oneGen = () => { do step(); while (ph !== 0); };
    const draw = () => {
      $(el, '#vd2-ph').innerHTML = phaseBar(PH, ph) + `<div class="mut" style="font-size:14px">Thế hệ <b style="color:#fff">${gen}</b> · bấm một dòng để xem tuyến của cá thể đó</div>`;
      const best = Math.min(...pop.map(s => s.TOC)), o = opt6();
      $(el, '#vd2-out').innerHTML = `<div><b>${fmt(best, 2)}</b><span>TOC' tốt nhất trong quần thể</span></div><div><b>${fmt(pop.reduce((s, x) => s + x.TOC, 0) / N, 2)}</b><span>TOC' trung bình</span></div><div><b>${fmt(o.TOC, 2)}</b><span>tốt nhất có thể (thử hết 720 hoán vị)</span></div>`;
      const th = '<thead><tr><th>Cá thể</th><th>Nhiễm sắc thể · ghi chú</th><th class="n">Xe</th><th class="n">TOC\'</th></tr></thead>';
      const genes = (s, mode) => `<span class="chrom" style="margin:0;flex-wrap:nowrap">${s.c.map((k, i) => geneSm(k, (mode === 'seg' && i >= s.seg[0] && i <= s.seg[1] ? 'seg' : '') + (mode === 'sw' && s.sw && s.sw.includes(i) ? ' hot' : ''))).join('')}</span>`;
      const row = (s, note, opt) => `<tr class="${opt && opt.hl ? 'hl' : ''} ${sel === s ? 'pick' : ''}" data-n="${s.n}" tabindex="0"><td><b>${s.n}</b></td><td>${genes(s, opt && opt.mode)}${note ? `<small class="note-l">${note}</small>` : ''}</td><td class="n">${s.NV != null ? s.NV : '?'}</td><td class="n">${s.TOC != null ? fmt(s.TOC, 0) : '?'}</td></tr>`;
      let list = pop, msg;
      const tab = $(el, '#vd2-tab');
      if (ph === 0) {
        msg = `<strong>Đánh giá.</strong> Mỗi nhiễm sắc thể được giải mã thành các tuyến, rồi tính TOC' và số xe. Đây là "điểm" của từng cá thể; các bước sau dùng điểm này để quyết định ai được sinh con.`;
        tab.innerHTML = th + '<tbody>' + pop.map(s => row(s, s.TOC <= best + 1e-9 ? 'tốt nhất' : '', { hl: s.TOC <= best + 1e-9 })).join('') + '</tbody>';
      } else if (ph === 1) {
        msg = `<strong>Chọn lọc.</strong> Tính độ thích nghi gộp $fit = 1/(TOC/TOC_{max} + NV/NV_{max})$ rồi tổ chức giải đấu: bốc 2 cá thể, ai có $fit$ lớn hơn (tốt hơn) được làm cha mẹ. Có ${N / 2} cặp cha mẹ.`;
        tab.innerHTML = '<thead><tr><th>Cặp</th><th>Cha (thắng – thua)</th><th>Mẹ (thắng – thua)</th></tr></thead><tbody>' +
          pairs.map(([a, b], k) => `<tr><td>${k + 1}</td><td><b>${pop[a.w].n}</b> – ${pop[a.l].n}</td><td><b>${pop[b.w].n}</b> – ${pop[b.l].n}</td></tr>`).join('') + '</tbody>';
        list = null;
      } else if (ph === 2) {
        msg = `<strong>Lai ghép PMX.</strong> Mỗi cặp sinh hai con. Con nhận nguyên đoạn giữa (viền vàng) của một bên, các vị trí còn lại lấy từ bên kia; gen nào trùng thì đổi theo bảng ánh xạ. Mọi con đều là hoán vị hợp lệ. Chưa đánh giá nên TOC' còn để "?".`;
        tab.innerHTML = th + '<tbody>' + kids.map(s => row(s, 'con của ' + s.from.join(' × '), { mode: 'seg' })).join('') + '</tbody>';
        list = kids;
      } else if (ph === 3) {
        const m = kids.filter(k => k.sw).length;
        msg = `<strong>Đột biến hoán đổi.</strong> Mỗi con có xác suất 0.3 bị đổi chỗ hai gen ngẫu nhiên (ô vàng). Lần này ${m}/${kids.length} con bị đột biến.`;
        tab.innerHTML = th + '<tbody>' + kids.map(s => row(s, s.sw ? `đổi vị trí ${s.sw[0] + 1} và ${s.sw[1] + 1}` : 'không đổi', { mode: 'sw' })).join('') + '</tbody>';
        list = kids;
      } else if (ph === 4) {
        const bk = Math.min(...kids.map(k => k.TOC));
        msg = `<strong>Đánh giá con.</strong> Giải mã và tính chi phí cho ${kids.length} con. Con tốt nhất có TOC' ${fmt(bk, 2)} USD, ${bk < best - 1e-9 ? 'tốt hơn' : 'chưa tốt hơn'} cá thể tốt nhất của cha mẹ (${fmt(best, 2)} USD).`;
        tab.innerHTML = th + '<tbody>' + kids.map(s => row(s, 'con của ' + s.from.join(' × '), { hl: s.TOC < best - 1e-9 })).join('') + '</tbody>';
        list = kids;
      } else {
        msg = `<strong>Thay thế (chọn lọc ưu tú của NSGA-II).</strong> Gộp ${N} cha mẹ và ${N} con thành ${2 * N} cá thể, xếp tầng Pareto theo TOC' và số xe, giữ lại ${N} cá thể tốt nhất (tô vàng). Cá thể tốt không bao giờ bị mất.`;
        tab.innerHTML = th + '<tbody>' + merged.slice().sort((a, b) => a.rank - b.rank || a.TOC - b.TOC).map(s => row(s, `tầng ${s.rank} · ${s.keep ? 'giữ' : 'loại'}${s.kid ? ' (con)' : ''}`, { hl: s.keep })).join('') + '</tbody>';
        list = merged;
      }
      if (gen > 0 && ph === 0) msg += ` Sau ${gen} thế hệ, TOC' tốt nhất đi từ ${fmt(hist[0], 2)} xuống ${fmt(best, 2)} USD${best <= o.TOC + 1e-6 ? ', <strong style="color:#f7e463">bằng đúng lời giải tốt nhất có thể</strong>' : ''}.`;
      $(el, '#vd2-msg').innerHTML = msg;
      if (window.APP) APP.math($(el, '#vd2-msg'));
      const pool = list && list.some(s => s.TOC != null) ? list : pop;
      if (!sel || !pool.includes(sel)) sel = pool.filter(s => s.TOC != null).sort((a, b) => a.TOC - b.TOC)[0] || null;
      tab.querySelectorAll('tr[data-n]').forEach(tr => {
        const pick = () => { const s = pool.find(x => x.n === tr.dataset.n); if (s && s.routes) { sel = s; draw(); } };
        tr.addEventListener('click', pick);
        tr.addEventListener('keydown', e => { if (e.key === 'Enter') pick(); });
      });
      const routes = sel && sel.routes ? sel.routes : [];
      U.map($(el, '#vd2-map'), E, routes, { labels: true, arrows: true, ratio: 0.62 });
      $(el, '#vd2-rt').innerHTML = sel && sel.routes ? `<b style="color:#fff">${sel.n}</b>: ` + sel.routes.map((r, i) => `<span style="color:${U.COLORS[i]}">Xe ${i + 1}</span> ${routeTxt(r)}`).join(' · ') : 'Con chưa được đánh giá.';
    };
    $(el, '#vd2-next').addEventListener('click', () => { step(); draw(); });
    $(el, '#vd2-gen').addEventListener('click', () => { oneGen(); draw(); });
    $(el, '#vd2-10').addEventListener('click', () => { for (let i = 0; i < 10; i++) oneGen(); draw(); });
    $(el, '#vd2-reset').addEventListener('click', () => { seed++; reset(); draw(); });
    reset(); draw();
    U.onResize($(el, '#vd2-map'), draw);
  };

  /* =====================================================================
     5. Tự lập tuyến: một kho, 8 khách, xe chở 10
     ===================================================================== */
  const MINI = V.build({
    name: 'Mạng 8 khách', cap: 10, speed: 30,
    depots: [{ id: 0, sid: 'Kho', t: 'D', x: 0, y: 0, l: 0, r: null }],
    customers: [[3, 5, 3], [6, 3, 4], [7, -2, 2], [4, -6, 3], [-2, -6, 4], [-6, -2, 2], [-5, 4, 3], [-1, 7, 4]]
      .map(([x, y, q], i) => ({ id: i + 1, sid: 'K' + (i + 1), x, y, q, p: 0, l: 0, r: 24 })),
  });
  const routeLen = (I, o, ids) => { if (!ids.length) return 0; let d = I.dist(o, ids[0]); for (let k = 0; k + 1 < ids.length; k++) d += I.dist(ids[k], ids[k + 1]); return d + I.dist(ids[ids.length - 1], o); };
  // Cắt tối ưu một thứ tự thành các tuyến theo sức chứa (quy hoạch động), trả về {cost, routes}
  const split = (I, perm) => {
    const n = perm.length, c = new Array(n + 1).fill(Infinity), from = new Array(n + 1).fill(-1);
    c[0] = 0;
    for (let i = 0; i < n; i++) {
      let load = 0, d = 0;
      for (let j = i; j < n; j++) {
        load += I.nodes[perm[j]].q;
        if (load > I.cap) break;
        d = j === i ? I.dist(0, perm[j]) : d + I.dist(perm[j - 1], perm[j]);
        const tot = c[i] + d + I.dist(perm[j], 0);
        if (tot < c[j + 1] - 1e-12) { c[j + 1] = tot; from[j + 1] = i; }
      }
    }
    const routes = []; let j = n;
    while (j > 0) { const i = from[j]; routes.unshift(perm.slice(i, j)); j = i; }
    return { cost: c[n], routes };
  };
  let MINI_OPT = null;
  const miniOpt = () => {
    if (MINI_OPT) return MINI_OPT;
    const a = MINI.ids.slice(); let best = null;
    const perm = k => {
      if (k === a.length) { const s = split(MINI, a); if (!best || s.cost < best.cost - 1e-9 || (Math.abs(s.cost - best.cost) < 1e-9 && s.routes.length < best.routes.length)) best = { cost: s.cost, routes: s.routes.map(r => r.slice()) }; return; }
      for (let i = k; i < a.length; i++) { [a[k], a[i]] = [a[i], a[k]]; perm(k + 1); [a[k], a[i]] = [a[i], a[k]]; }
    };
    perm(0);
    MINI_OPT = best;
    return best;
  };
  DEMOS.tulaptuyen = el => {
    let routes = [[]], showOpt = false, note = '';
    el.innerHTML = head('Tự lập tuyến cho đội xe', 'Một kho · 8 khách · mỗi xe chở tối đa 10 · số dưới mỗi khách là lượng hàng cần giao') +
      `<div class="ctl"><button id="tl-new">Xe mới</button><button id="tl-undo">Bỏ khách vừa chọn</button><button id="tl-reset">Làm lại</button><button id="tl-opt">Xem lời giải tốt nhất</button></div>
       <div class="readout" id="tl-out"></div><div id="tl-msg" aria-live="polite"></div>
       <div class="grid2"><div><svg class="viz" id="tl-map" role="img" aria-label="Bản đồ: bấm khách theo thứ tự xe sẽ đi"></svg></div>
       <div id="tl-rt" style="font-size:15px"></div></div>`;
    const svg = $(el, '#tl-map');
    const served = () => new Set(routes.flat());
    const load = r => r.reduce((s, id) => s + MINI.nodes[id].q, 0);
    const draw = () => {
      const o = showOpt ? miniOpt() : null;
      const rs = (o ? o.routes : routes).filter(r => r.length).map(ids => ({ o: 0, d: 0, ids }));
      U.map(svg, MINI, rs, {
        labels: true, arrows: true, ratio: 0.85, dimSet: o ? null : new Set(MINI.ids.filter(id => !served().has(id))),
        extra: (s, sc) => MINI.customers.forEach(c => { const t = U.svgEl('text', { x: sc.X(c.x), y: sc.Y(c.y) + 25, 'text-anchor': 'middle', fill: '#f7e463', 'font-size': 12, 'font-weight': 700 }, s); t.textContent = c.q; }),
      });
      // vùng chạm lớn quanh mỗi khách (dễ bấm trên điện thoại)
      svg.querySelectorAll('g[data-id]').forEach(g => { const c = g.querySelector('circle'); const hit = U.svgEl('circle', { cx: c.getAttribute('cx'), cy: c.getAttribute('cy'), r: 22, fill: 'transparent' }); g.insertBefore(hit, g.firstChild); g.style.cursor = 'pointer'; });
      const tot = routes.reduce((s, r) => s + routeLen(MINI, 0, r), 0), done = served().size === MINI.ids.length;
      const nv = routes.filter(r => r.length).length, cur = routes[routes.length - 1];
      $(el, '#tl-out').innerHTML = `<div><b>${served().size}/8</b><span>khách đã có xe</span></div><div><b>${nv}</b><span>số xe</span></div><div><b>${fmt(tot, 1)} km</b><span>tổng quãng đường</span></div><div><b>${load(cur)}/10</b><span>hàng trên xe đang lập</span></div>`;
      $(el, '#tl-rt').innerHTML = (o ? o.routes : routes).map((r, i) => r.length || !o ? `<div><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Xe ${i + 1}</span> Kho → ${r.map(id => MINI.nodes[id].sid).join(' → ') || '…'}${r.length ? ' → Kho' : ''} · ${load(r)}/10 · ${fmt(routeLen(MINI, 0, r), 1)} km</div>` : '').join('');
      let m = note;
      if (o) m = `<div class="note key"><p><strong>Lời giải tốt nhất: ${fmt(o.cost, 1)} km, ${o.routes.length} xe.</strong> Tìm bằng cách thử hết 8! = 40 320 thứ tự khách, mỗi thứ tự cắt thành các xe sao cho tổng quãng đường nhỏ nhất. Với 8 khách máy làm trong nháy mắt; với 43 khách như Bài toán 1 thì không bao giờ xong.</p></div>`;
      else if (done) { const best = miniOpt(), gap = (tot / best.cost - 1) * 100; m = `<div class="note ${gap < 0.05 ? 'key' : ''}"><p><strong>Xong! ${nv} xe, ${fmt(tot, 1)} km.</strong> ${gap < 0.05 ? 'Bạn đã tìm đúng lời giải tốt nhất.' : `Lời giải tốt nhất là ${fmt(best.cost, 1)} km: bạn dài hơn ${fmt(gap, 1)}%. Bấm "Xem lời giải tốt nhất" để so sánh.`}</p></div>`; }
      else if (!m) m = `<p class="out say">Bấm vào khách theo thứ tự xe sẽ ghé. Xe xuất phát từ kho (ô vuông) và quay về kho. Xe đầy thì bấm "Xe mới". Mục tiêu: phục vụ cả 8 khách với tổng quãng đường ngắn nhất.</p>`;
      $(el, '#tl-msg').innerHTML = m;
      $(el, '#tl-opt').textContent = showOpt ? 'Quay lại lời giải của tôi' : 'Xem lời giải tốt nhất';
    };
    svg.addEventListener('click', ev => {
      const g = ev.target.closest('g[data-id]');
      if (!g || showOpt) return;
      const id = +g.dataset.id, cur = routes[routes.length - 1];
      if (served().has(id)) note = `<p class="out say">${MINI.nodes[id].sid} đã có xe phục vụ. Mỗi khách chỉ được phục vụ một lần.</p>`;
      else if (load(cur) + MINI.nodes[id].q > MINI.cap) note = `<div class="note warn"><p>Xe ${routes.length} đang chở ${load(cur)}, thêm ${MINI.nodes[id].sid} (${MINI.nodes[id].q}) sẽ thành ${load(cur) + MINI.nodes[id].q} &gt; 10: <strong>quá tải</strong>. Bấm "Xe mới" hoặc chọn khách nhỏ hơn.</p></div>`;
      else { cur.push(id); note = ''; }
      draw();
    });
    $(el, '#tl-new').addEventListener('click', () => { if (routes[routes.length - 1].length) routes.push([]); note = ''; showOpt = false; draw(); });
    $(el, '#tl-undo').addEventListener('click', () => { let cur = routes[routes.length - 1]; if (!cur.length && routes.length > 1) { routes.pop(); cur = routes[routes.length - 1]; } cur.pop(); note = ''; showOpt = false; draw(); });
    $(el, '#tl-reset').addEventListener('click', () => { routes = [[]]; note = ''; showOpt = false; draw(); });
    $(el, '#tl-opt').addEventListener('click', () => { showOpt = !showOpt; draw(); });
    draw();
    U.onResize(svg, draw);
  };

  /* =====================================================================
     6. Ba nhóm phương pháp trên bài toán một xe
     ===================================================================== */
  DEMOS.baphuongphap = el => {
    let n = 8, seed = 4, res = null;
    el.innerHTML = head('Ba nhóm phương pháp trên cùng một bài toán', 'Một xe rời kho, ghé n khách rồi về kho · cần quãng đường ngắn nhất') +
      `<div class="ctl"><div class="field" style="flex:0 1 240px"><label for="bp-n">Số khách n = <b id="bp-nv"></b></label><input type="range" id="bp-n" min="5" max="12" value="8"></div>
       <button class="pri" id="bp-run">Chạy cả ba</button><button id="bp-new">Bộ điểm khác</button></div>
       <div class="grid3" id="bp-cards"></div><p class="mut" id="bp-msg"></p>`;
    const inst = () => {
      const r = V.rng(seed * 101 + n);
      return V.build({ cap: 1e9, depots: [{ id: 0, sid: 'Kho', t: 'D', x: 50, y: 50, l: 0, r: null }],
        customers: Array.from({ length: n }, (_, i) => ({ id: i + 1, sid: 'K' + (i + 1), x: Math.round(r() * 100), y: Math.round(r() * 100), q: 1, p: 0, l: 0, r: 99 })) });
    };
    const run = () => {
      const I = inst(), ids = I.ids, L = p => routeLen(I, 0, p);
      const out = {};
      // chính xác: thử hết n! thứ tự
      if (n <= 10) {
        const t0 = performance.now(), a = ids.slice(), used = new Array(n + 1).fill(false), cur = [];
        let best = Infinity, bp = null, leaves = 0;
        const dfs = (last, d) => {
          if (cur.length === n) { leaves++; const t = d + I.dist(last, 0); if (t < best) { best = t; bp = cur.slice(); } return; }
          for (const id of a) if (!used[id]) { used[id] = true; cur.push(id); dfs(id, d + I.dist(last, id)); cur.pop(); used[id] = false; }
        };
        dfs(0, 0);
        out.ex = { p: bp, L: best, ms: performance.now() - t0, cnt: leaves };
      }
      // heuristic: láng giềng gần nhất
      { const t0 = performance.now(), left = new Set(ids), p = []; let last = 0;
        while (left.size) { let b = null; for (const id of left) if (b == null || I.dist(last, id) < I.dist(last, b)) b = id; p.push(b); left.delete(b); last = b; }
        out.nn = { p, L: L(p), ms: performance.now() - t0, cnt: 1 }; }
      // metaheuristic: GA nhỏ (PMX + đổi chỗ + giữ ưu tú)
      { const t0 = performance.now(), r = V.rng(seed), NP = 40, G = 80;
        let P = Array.from({ length: NP }, () => { const p = r.shuffle(ids.slice()); return { p, L: L(p) }; }), cnt = NP;
        for (let g = 0; g < G; g++) {
          const pick = () => { const [i, j] = r.sample2(NP); return P[i].L < P[j].L ? P[i] : P[j]; }, K2 = [];
          for (let k = 0; k < NP; k += 2) {
            const A = pick(), B = pick(); let [x, y] = r.sample2(n); if (x > y) [x, y] = [y, x];
            for (let c of [V.GA.pmx(A.p, B.p, x, y).child, V.GA.pmx(B.p, A.p, x, y).child]) { if (r() < 0.3) { const [i, j] = r.sample2(n); c = V.GA.swapMutate(c, i, j); } K2.push({ p: c, L: L(c) }); cnt++; }
          }
          P = P.concat(K2).sort((a, b) => a.L - b.L).slice(0, NP);
        }
        out.ga = { p: P[0].p, L: P[0].L, ms: performance.now() - t0, cnt }; }
      res = { I, out };
      draw();
    };
    const fact = k => { let f = 1; for (let i = 2; i <= k; i++) f *= i; return f; };
    const draw = () => {
      $(el, '#bp-nv').textContent = n;
      if (!res) return;
      const { I, out } = res, opt = out.ex ? out.ex.L : null;
      const card = (key, title, sub, o) => {
        if (!o) {
          const rate = 3e6; // ước lượng: vài triệu thứ tự mỗi giây trên trình duyệt
          const s = fact(n) / rate;
          return `<div class="card"><h3>${title}</h3><p class="mut">${sub}</p><div class="note warn"><p>Không chạy: phải thử ${fmt(fact(n))} thứ tự, ước khoảng ${s < 60 ? fmt(s, 0) + ' giây' : fmt(s / 60, 0) + ' phút'} và tăng gấp ${n + 1} lần khi thêm một khách. Với 43 khách thì vượt tuổi vũ trụ.</p></div></div>`;
        }
        const gap = opt ? (o.L / opt - 1) * 100 : null;
        return `<div class="card"><h3>${title}</h3><p class="mut">${sub}</p><svg class="viz" id="bp-${key}" role="img" aria-label="Tuyến tìm được bởi ${title}"></svg>
          <div class="readout"><div><b>${fmt(o.L, 1)}</b><span>quãng đường</span></div><div><b>${o.ms < 1 ? '&lt; 1' : fmt(o.ms, 0)} ms</b><span>thời gian</span></div><div><b>${fmt(o.cnt)}</b><span>lời giải đã xét</span></div></div>
          <p style="margin:0">${gap == null ? '<span class="mut">Không có tối ưu để so sánh.</span>' : gap < 0.01 ? '<strong style="color:#f7e463">Đúng tối ưu</strong>' : `Dài hơn tối ưu <strong>${fmt(gap, 1)}%</strong>`}</p></div>`;
      };
      $(el, '#bp-cards').innerHTML = card('ex', 'Chính xác', 'Thử hết mọi thứ tự, chắc chắn tối ưu', out.ex) + card('nn', 'Heuristic', 'Láng giềng gần nhất: luôn đi tới khách gần nhất chưa ghé', out.nn) + card('ga', 'Metaheuristic', 'Thuật toán di truyền: 40 cá thể × 80 thế hệ', out.ga);
      ['ex', 'nn', 'ga'].forEach(k => { const s = $(el, '#bp-' + k); if (s && out[k]) U.map(s, I, [{ o: 0, d: 0, ids: out[k].p }], { ratio: 0.85, arrows: false, depotLabels: false }); });
      $(el, '#bp-msg').textContent = out.ex ? `Phương pháp chính xác xét ${fmt(out.ex.cnt)} lời giải, GA chỉ xét ${fmt(out.ga.cnt)} nhưng thường cho kết quả bằng hoặc rất gần tối ưu. Láng giềng gần nhất nhanh nhất nhưng hay đi vòng ở cuối tuyến. Kéo n lên 11, 12 để thấy phương pháp chính xác không còn dùng được.`
        : `Với n = ${n}, chỉ heuristic và metaheuristic còn chạy được. Đây chính là lý do đề tài dùng thuật toán di truyền.`;
    };
    $(el, '#bp-n').addEventListener('input', e => { n = +e.target.value; $(el, '#bp-nv').textContent = n; });
    $(el, '#bp-n').addEventListener('change', run);
    $(el, '#bp-run').addEventListener('click', run);
    $(el, '#bp-new').addEventListener('click', () => { seed++; run(); });
    run();
    U.onResize($(el, '#bp-cards'), draw);
  };

  /* =====================================================================
     7. Lời giải này sai ở đâu? (ràng buộc)
     ===================================================================== */
  DEMOS.timloi = el => {
    const R = (o, d, ks, dep) => ({ o: o === 'D' ? 0 : 1, d: d === 'D' ? 0 : 1, ids: ks.map(k => idOf('K' + k)), dep });
    const SC = [
      { routes: [R('D', 'P', [1, 2, 6]), R('D', 'D', [2]), R('P', 'P', [4, 5])], ans: 'pv', why: 'K2 được phục vụ hai lần (xe 1 và xe 2), còn K3 không có xe nào. Vi phạm (C1): mỗi khách được phục vụ đúng một lần.' },
      { routes: [R('D', 'P', [1, 2, 3, 6]), R('P', 'P', [4, 5])], ans: 'tt', why: 'Xe 1 phải chở toàn bộ hàng giao ngay từ lúc rời D: 4 + 3 + 6 = 13 đơn vị, vượt sức chứa 10. Vi phạm (C3), (C7).' },
      { routes: [R('D', 'D', [1, 2, 6]), R('D', 'D', [3]), R('P', 'P', [4, 5])], ans: 'dt', why: 'Xe 1 gom hàng ở K6 nhưng lại về kho giao D. Hàng gom phải mang về kho thu gom P. Vi phạm (C9).' },
      { routes: [R('D', 'P', [1, 2, 6]), R('P', 'P', [3, 4, 5])], ans: 'dt', why: 'Xe 2 có K3 là khách giao nhưng lại xuất phát từ P, nơi không có hàng để giao. Tuyến có khách giao phải xuất phát từ DD. Vi phạm (C8).' },
      { routes: [R('D', 'P', [1, 2, 4, 5, 6]), R('D', 'D', [3])], ans: 'tt', why: 'Lúc rời D xe 1 chỉ chở 7 (hợp lệ). Nhưng sau khi giao K1, K2 rồi gom K4, K5, K6, tải tăng 0 → 5 → 9 → 12 > 10. Quá tải giữa đường, vi phạm (C6), (C7). Vì vậy phải kiểm tra tải tại mọi điểm, không chỉ lúc xuất phát.' },
      { routes: [R('D', 'P', [1, 2, 6], 8), R('D', 'D', [3]), R('P', 'P', [4, 5])], ans: 'ok', why: 'Hợp lệ. Xe 1 rời D lúc 8:00 nên đến K1 và K6 sớm 5 phút và bị phạt 3.33 USD. Khi giải bằng thuật toán, cửa sổ thời gian là ràng buộc mềm: vi phạm thì cộng phạt vào TOC (M4), lời giải không bị loại.' },
      { routes: [R('D', 'P', [1, 2, 6]), R('D', 'D', [3]), R('P', 'P', [4, 5])], ans: 'ok', why: 'Hợp lệ: mỗi khách đúng một lần, tải không vượt 10 ở điểm nào, mỗi tuyến đúng dạng (hỗn hợp D → P, chỉ giao D → D, chỉ gom P → P).' },
    ];
    const ANS = { pv: 'Phục vụ (C1–C2)', tt: 'Tải trọng (C3–C7)', dt: 'Dạng tuyến (C8–C9)', ok: 'Hợp lệ' };
    let k = 0;
    const got = SC.map(() => null), fb = SC.map(() => '');
    el.innerHTML = head('Lời giải này sai ở đâu?', '7 lời giải cho ví dụ 6 khách · chọn nhóm ràng buộc bị vi phạm') +
      `<div class="ctl tf-pick" role="group" aria-label="Chọn lời giải">${SC.map((_, i) => `<button data-k="${i}">${String.fromCharCode(65 + i)}</button>`).join('')}<span class="mut" id="tf-score"></span></div>
       <div class="grid2"><div><svg class="viz" id="tf-map" role="img" aria-label="Bản đồ lời giải"></svg></div>
       <div><div class="tbl"><table class="stack" id="tf-tab"></table></div>
       <p style="margin:6px 0"><strong>Lời giải này vi phạm nhóm nào?</strong></p>
       <div class="ctl" role="group" aria-label="Trả lời">${Object.entries(ANS).map(([a, t]) => `<button data-a="${a}">${t}</button>`).join('')}</div>
       <div id="tf-fb" aria-live="polite"></div></div></div>`;
    const draw = () => {
      const s = SC[k];
      el.querySelectorAll('[data-k]').forEach(b => { b.setAttribute('aria-pressed', +b.dataset.k === k); b.classList.toggle('ok', got[+b.dataset.k] === true); b.classList.toggle('no', got[+b.dataset.k] === false); });
      const evs = s.routes.map(r => V.evalRoute(E, r.o, r.d, r.ids, r.dep));
      U.map($(el, '#tf-map'), E, evs, { labels: true, arrows: true, ratio: 0.72 });
      $(el, '#tf-tab').innerHTML = '<thead><tr><th>Xe</th><th>Tuyến</th><th>Tải dọc tuyến</th><th class="n">Phạt</th></tr></thead><tbody>' + evs.map((r, i) => {
        const lp = V.loadProfile(E, r.ids);
        return `<tr><td><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Xe ${i + 1}</span></td><td>${routeTxt(r)}${s.routes[i].dep ? ' · rời ' + hm(r.dep) : ''}</td><td>${lp.map(x => (x > 10 ? `<b style="color:#e8452c">${x}</b>` : x)).join(' → ')}</td><td class="n">${fmt(r.pc, 2)}</td></tr>`;
      }).join('') + '</tbody>';
      const done = got[k];
      el.querySelectorAll('[data-a]').forEach(b => { b.disabled = done != null; b.classList.toggle('ok', done != null && b.dataset.a === s.ans); });
      $(el, '#tf-fb').innerHTML = done == null ? '<p class="mut">Gợi ý: đếm số lần mỗi khách xuất hiện, xem cột tải (đỏ là quá 10), và kiểm tra kho đầu – kho cuối của từng xe.</p>' : fb[k];
      const nx = $(el, '#tf-nx'); if (nx) nx.addEventListener('click', () => { k++; draw(); });
      const nOk = got.filter(x => x === true).length, nDone = got.filter(x => x != null).length;
      $(el, '#tf-score').textContent = nDone ? `Đúng ${nOk}/${nDone}` : '';
    };
    const answer = a => {
      const s = SC[k], ok = a === s.ans;
      got[k] = ok;
      const errs = V.verify(E, s.routes.map(r => V.evalRoute(E, r.o, r.d, r.ids, r.dep))).map(m => m.replace(/khách (\d+)/, (_, id) => sidOf(+id)));
      fb[k] = `<div class="note ${ok ? 'key' : 'warn'}"><p><strong>${ok ? 'Đúng.' : 'Chưa đúng: đáp án là "' + ANS[s.ans] + '".'}</strong> ${s.why}</p><p class="mut">Bộ kiểm tra lời giải của đề tài báo: ${errs.length ? errs.join('; ') : 'không có lỗi'}.</p></div>` +
        (k < SC.length - 1 ? `<button class="pri" id="tf-nx">Lời giải tiếp theo</button>` : '');
      draw();
    };
    el.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => { k = +b.dataset.k; draw(); }));
    el.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => answer(b.dataset.a)));
    draw();
    U.onResize($(el, '#tf-map'), draw);
  };

  /* =====================================================================
     8. Kiểm định Wilcoxon từng bước (như tao_bang_bao_cao.py)
     ===================================================================== */
  const erfc = x => { // Abramowitz–Stegun 7.1.26
    const t = 1 / (1 + 0.3275911 * Math.abs(x));
    const y = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429)))) * Math.exp(-x * x);
    return x >= 0 ? y : 2 - y;
  };
  function wilcoxon(x, y) {
    const all = x.map((v, i) => ({ i, d: v - y[i] }));
    const d = all.filter(o => Math.abs(o.d) > 1e-9), n = d.length;
    const ord = d.slice().sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
    let ties = false;
    for (let i = 0; i < n;) {
      let j = i; while (j + 1 < n && Math.abs(Math.abs(ord[j + 1].d) - Math.abs(ord[i].d)) < 1e-9) j++;
      if (j > i) ties = true;
      for (let k = i; k <= j; k++) ord[k].rank = (i + j) / 2 + 1;
      i = j + 1;
    }
    const wp = d.filter(o => o.d > 0).reduce((s, o) => s + o.rank, 0), wm = d.filter(o => o.d < 0).reduce((s, o) => s + o.rank, 0);
    const T = Math.min(wp, wm), M = n * (n + 1) / 2;
    const cnt = new Float64Array(M + 1); cnt[0] = 1;
    for (let k = 1; k <= n; k++) for (let s = M; s >= k; s--) cnt[s] += cnt[s - k];
    let p, exact = n <= 50 && !ties && n === x.length;
    if (exact) { let c = 0; for (let s = 0; s <= Math.floor(T); s++) c += cnt[s]; p = Math.min(1, 2 * c / Math.pow(2, n)); }
    else {
      const tc = {}; ord.forEach(o => { tc[o.rank] = (tc[o.rank] || 0) + 1; });
      const v = n * (n + 1) * (2 * n + 1) / 24 - Object.values(tc).reduce((s, c) => s + c ** 3 - c, 0) / 48;
      p = Math.min(1, erfc(Math.abs((T - M / 2) / Math.sqrt(v)) / Math.SQRT2));
    }
    return { all, n, wp, wm, T, M, cnt, p, exact, ties };
  }
  DEMOS.wilcoxon = el => {
    const VAR = D.resultsMeta.variants, R = D.results, A = VAR[0];
    const MET = { TOC: "TOC' (USD)", TD: 'Quãng đường (km)', PC: 'Phạt cửa sổ (USD)', NV: 'Số xe' };
    let step = 0;
    el.innerHTML = head('Kiểm định Wilcoxon ghép cặp, từng bước', `So ${esc(A.name)} (gọi là A) với một thuật toán B trên 30 bài toán`) +
      `<div class="ctl"><label for="wx-b">B =</label><select id="wx-b">${VAR.slice(1).map(v => `<option value="${v.key}"${v.key === '3d_ap_paper_L1' ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select>
       <label for="wx-m">Chỉ số</label><select id="wx-m">${Object.entries(MET).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
       <div id="wx-ph"></div>
       <div class="ctl"><button class="pri" id="wx-next">Bước tiếp</button><button id="wx-all">Hiện hết</button><button id="wx-reset">Làm lại</button></div>
       <p class="out say" id="wx-msg" aria-live="polite"></p><div class="readout" id="wx-out"></div>
       <div class="grid2"><div class="bars wx" id="wx-bars"></div><div><svg class="viz" id="wx-dist" role="img" aria-label="Phân phối của W khi hai thuật toán ngang nhau"></svg><p class="mut" id="wx-cap" style="font-size:14px"></p></div></div>`;
    const PH = ['1. Hiệu từng bài toán', '2. Xếp hạng |hiệu|', '3. Tổng hạng hai phía', '4. Giá trị p'];
    const draw = () => {
      const B = VAR.find(v => v.key === $(el, '#wx-b').value), m = $(el, '#wx-m').value;
      const xa = R.map(r => r.algos[A.key][m]), xb = R.map(r => r.algos[B.key][m]);
      const w = wilcoxon(xa, xb);
      $(el, '#wx-ph').innerHTML = phaseBar(PH, step);
      const mx = Math.max(...w.all.map(o => Math.abs(o.d))) || 1;
      const rows = step >= 1 ? w.all.slice().sort((a, b) => Math.abs(a.d) - Math.abs(b.d)) : w.all;
      $(el, '#wx-bars').innerHTML = `<div class="brow head"><span>Bài toán</span><span class="mut">← A tốt hơn · B tốt hơn →</span><span class="bv">${step >= 1 ? 'hạng' : 'A − B'}</span></div>` + rows.map(o => {
        const v = o.d, wd = Math.abs(v) / mx * 50, rk = o.rank;
        return `<div class="brow"><span>BT ${o.i + 1}</span><div class="bt" style="position:relative"><div class="bf" style="position:absolute;left:${v < 0 ? 50 - wd : 50}%;width:${wd}%;background:${v < 0 ? '#4fc1c6' : '#e8452c'}"></div><div style="position:absolute;left:50%;top:0;bottom:0;border-left:1px solid #a9b3d6"></div></div><span class="bv">${step >= 1 ? (rk == null ? '–' : (v < 0 ? '−' : '+') + fmt(rk, rk % 1 ? 1 : 0)) : fmt(v, m === 'NV' ? 0 : 0)}</span></div>`;
      }).join('');
      const better = w.all.filter(o => o.d < -1e-9).length, worse = w.all.filter(o => o.d > 1e-9).length;
      const msgs = [
        `<strong>Bước 1.</strong> Với mỗi bài toán, lấy hiệu A − B. Thanh xanh (bên trái): A tốt hơn (chi phí thấp hơn); thanh đỏ: B tốt hơn. A tốt hơn ở ${better}/30 bài toán, B tốt hơn ở ${worse}/30${30 - better - worse ? `, hoà ${30 - better - worse}` : ''}. Chỉ đếm thắng thua thì bỏ mất thông tin "thắng nhiều hay ít", nên Wilcoxon dùng thêm độ lớn của hiệu.`,
        `<strong>Bước 2.</strong> Bỏ dấu, xếp các |hiệu| từ nhỏ đến lớn và đánh hạng 1, 2, …, ${w.n}${w.ties ? ' (bằng nhau thì lấy hạng trung bình)' : ''}. Hạng giữ lại dấu của hiệu: "−" là A tốt hơn. Dùng hạng thay cho giá trị thật nên một bài toán có chi phí cực lớn (như Bài toán 15) không lấn át cả bảng.`,
        `<strong>Bước 3.</strong> Cộng hạng của hai phía: W− (A tốt hơn) = ${fmt(w.wm, 1)}, W+ (B tốt hơn) = ${fmt(w.wp, 1)}; tổng luôn bằng ${w.n}·${w.n + 1}/2 = ${w.M}. Nếu hai thuật toán thật sự ngang nhau, hai tổng sẽ xấp xỉ nhau, quanh ${fmt(w.M / 2, 1)}. Thống kê kiểm định là số nhỏ hơn: T = ${fmt(w.T, 1)}.`,
        `<strong>Bước 4.</strong> Giả sử hai thuật toán ngang nhau: mỗi hạng có 50% khả năng mang dấu "+" hay "−", tạo ra 2^${w.n} cách chia đều nhau. Biểu đồ bên phải đếm có bao nhiêu cách cho mỗi giá trị W. Giá trị p là tỉ lệ số cách cho kết quả lệch ít nhất như T = ${fmt(w.T, 1)} (hai phía, vùng đỏ): <strong>p = ${w.p < 1e-3 ? w.p.toExponential(1).replace('e', '·10^') : w.p.toFixed(3)}</strong>. ${w.p < 0.05 ? `p &lt; 0.05 nên kết luận: khác biệt <strong>có ý nghĩa thống kê</strong>; ${w.wm > w.wp ? 'A tốt hơn B' : 'B tốt hơn A'}.` : 'p ≥ 0.05 nên <strong>chưa đủ bằng chứng</strong> để nói hai thuật toán khác nhau, dù một bên thắng nhiều bài hơn.'}${w.exact ? '' : ' (Có hạng bằng nhau nên p tính theo xấp xỉ chuẩn, như scipy.)'}`,
      ];
      $(el, '#wx-msg').innerHTML = msgs[step];
      $(el, '#wx-out').innerHTML = step >= 2 ? `<div><b>${fmt(w.wm, 1)}</b><span>W− (A tốt hơn)</span></div><div><b>${fmt(w.wp, 1)}</b><span>W+ (B tốt hơn)</span></div><div><b>${fmt(w.T, 1)}</b><span>T = min</span></div>` +
        (step >= 3 ? `<div><b>${w.p < 1e-3 ? w.p.toExponential(1) : w.p.toFixed(3)}</b><span>giá trị p</span></div>` : '') : '';
      const svg = $(el, '#wx-dist');
      if (step >= 3) {
        const tot = Math.pow(2, w.n), ymax = Math.max(...w.cnt) / tot;
        const ax = U.axes(svg, { ratio: 0.62, minH: 220, xmin: 0, xmax: w.M, ymin: 0, ymax: ymax * 1.08, xlab: 'Tổng hạng W', ylab: 'Xác suất', yfmt: v => (v * 100).toFixed(1) + '%', padL: 54 });
        const bw = Math.max(1, (ax.W - ax.L - ax.R) / (w.M + 1));
        for (let s = 0; s <= w.M; s++) {
          const pr = w.cnt[s] / tot, tail = s <= w.T || s >= w.M - w.T;
          U.svgEl('rect', { x: ax.X(s) - bw / 2, y: ax.Y(pr), width: bw, height: ax.H - ax.B - ax.Y(pr), fill: tail ? '#e8452c' : '#3b4fd8' }, svg);
        }
        for (const v of [w.wm, w.wp]) U.svgEl('line', { x1: ax.X(v), x2: ax.X(v), y1: ax.T, y2: ax.H - ax.B, stroke: '#f7e463', 'stroke-width': 2, 'stroke-dasharray': '4 3' }, svg);
        $(el, '#wx-cap').textContent = `Vạch vàng: W− = ${fmt(w.wm, 1)} và W+ = ${fmt(w.wp, 1)} quan sát được. Vùng đỏ ở hai đuôi là các kết quả lệch ít nhất như vậy; nó ${w.p < 0.001 ? 'nhỏ đến mức gần như không nhìn thấy' : w.p < 0.05 ? 'rất nhỏ' : 'khá lớn'}.`;
      } else { U.clear(svg); U.size(svg, 0.62, 220); $(el, '#wx-cap').textContent = 'Biểu đồ phân phối hiện ở bước 4.'; }
      $(el, '#wx-next').disabled = step >= 3;
    };
    $(el, '#wx-next').addEventListener('click', () => { step = Math.min(3, step + 1); draw(); });
    $(el, '#wx-all').addEventListener('click', () => { step = 3; draw(); });
    $(el, '#wx-reset').addEventListener('click', () => { step = 0; draw(); });
    ['#wx-b', '#wx-m'].forEach(s => $(el, s).addEventListener('change', draw));
    draw();
    U.onResize($(el, '#wx-dist'), draw);
  };

  /* =====================================================================
     9. Hệ thống 6 khối chạy trên ví dụ 6 khách
     ===================================================================== */
  DEMOS.hethong = el => {
    const BL = ['1. Nhập dữ liệu', '2. Tiền xử lý', '3. Phân cụm AP', '4. Giải bằng GA', '5. Kiểm tra', '6. Hiển thị, xuất'];
    let k = 0, cl = null, solver = null, front = null, pick = 0;
    el.innerHTML = head('Hệ thống hỗ trợ lập lộ trình, chạy thử trên ví dụ 6 khách', 'Bấm từng khối theo thứ tự để xem dữ liệu đi qua hệ thống') +
      `<div id="ht-ph"></div><div class="ctl"><button class="pri" id="ht-next">Khối tiếp theo</button></div><div id="ht-body"></div>`;
    const ensure = () => {
      if (k >= 2 && !cl) cl = V.AP.clusterInstance(E, 'std');
      if (k >= 3 && !solver) {
        solver = new V.GA.Solver(E, { N: 30, Mgen: 40, seed: 43, cluster: 'std', init: 'polar', levels: 2 }).setup();
        while (!solver.done) solver.step();
        const seen = new Set();
        front = solver.front().slice().sort((a, b) => a.NV - b.NV || a.TOC - b.TOC).filter(s => { const key = s.NV + ':' + s.TOC.toFixed(4); if (seen.has(key)) return false; seen.add(key); return true; });
        pick = front.reduce((b, s, i) => (s.TOC < front[b].TOC ? i : b), 0);
      }
    };
    const draw = () => {
      ensure();
      $(el, '#ht-ph').innerHTML = phaseBar(BL, k, 'data-b');
      el.querySelectorAll('[data-b]').forEach(b => { const go = () => { k = +b.dataset.b; draw(); }; b.addEventListener('click', go); b.addEventListener('keydown', e => { if (e.key === 'Enter') go(); }); });
      $(el, '#ht-next').disabled = k >= 5;
      const body = $(el, '#ht-body');
      const nodes = E.depots.concat(E.customers);
      if (k === 0) {
        body.innerHTML = `<p class="out say">Người lập kế hoạch tải lên danh sách kho và khách (thường là file CSV hoặc Excel) và nhập thông số đội xe: sức chứa ${E.cap}, vận tốc ${E.speed} km/h.</p>
          <div class="tbl"><table class="stack"><thead><tr><th>Điểm</th><th>Loại</th><th class="n">x (km)</th><th class="n">y (km)</th><th class="n">Giao</th><th class="n">Gom</th><th>Cửa sổ</th></tr></thead><tbody>` +
          nodes.map(p => `<tr><td>${p.sid}</td><td>${p.t === 'D' ? 'kho giao (DD)' : p.t === 'P' ? 'kho thu gom (PD)' : p.q ? 'khách giao' : 'khách gom'}</td><td class="n">${p.x}</td><td class="n">${p.y}</td><td class="n">${p.q || ''}</td><td class="n">${p.p || ''}</td><td>${p.t ? 'cả ngày' : hm(p.l) + ' – ' + hm(p.r)}</td></tr>`).join('') + '</tbody></table></div>';
      } else if (k === 1) {
        const tq = E.customers.reduce((s, c) => s + c.q, 0), tp = E.customers.reduce((s, c) => s + c.p, 0);
        body.innerHTML = `<p class="out say">Hệ thống phân loại điểm, tính ma trận khoảng cách và thời gian chạy, rồi kiểm tra dữ liệu trước khi giải. Lỗi dữ liệu được báo ngay ở đây thay vì làm thuật toán chạy sai.</p>
          <div class="grid2"><div class="tbl"><table><thead><tr><th>km</th>${nodes.map(p => `<th class="n">${p.sid}</th>`).join('')}</tr></thead><tbody>${nodes.map(a => `<tr><td><b>${a.sid}</b></td>${nodes.map(b => `<td class="n">${a === b ? '·' : fmt(E.dist(a.id, b.id), 1)}</td>`).join('')}</tr>`).join('')}</tbody></table>
          <p class="mut" style="font-size:14px">Thời gian chạy = khoảng cách / ${E.speed} km/h, ví dụ D → K1: ${fmt(E.dist(0, idOf('K1')), 1)} km mất ${Math.round(E.time(0, idOf('K1')) * 60)} phút.</p></div>
          <ul class="checks"><li>${E.depots.length} kho: ${E.dd.length} kho giao, ${E.pd.length} kho thu gom</li><li>${E.customers.length} khách: ${E.customers.filter(c => c.q).length} giao, ${E.customers.filter(c => c.p).length} gom; mỗi khách đúng một loại nhu cầu</li><li>Tổng hàng giao ${tq}, tổng hàng gom ${tp}; không khách nào vượt sức chứa ${E.cap}</li><li>Mọi cửa sổ thời gian có giờ mở trước giờ đóng</li></ul></div>`;
      } else if (k === 2) {
        const colorOf = {}; cl.small.forEach((g, i) => g.members.forEach(id => { colorOf[id] = i; }));
        body.innerHTML = `<p class="out say">Chạy phân cụm AP với độ đo STD-AP một lần. Khách gần nhau về vị trí và lịch hẹn được gom vào cùng cụm, mỗi cụm được gán một cặp kho.</p>
          <div class="grid2"><svg class="viz" id="ht-map" role="img" aria-label="Các cụm khách"></svg><div>${cl.small.map((g, i) => `<p><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Cụm ${i + 1}</span> ${g.members.map(sidOf).join(', ')} · kho ${sidOf(g.dd)} → ${sidOf(g.pd)}</p>`).join('')}<p class="mut">AP hội tụ sau ${cl.iters} vòng.</p></div></div>`;
        U.map($(el, '#ht-map'), E, [], { labels: true, ratio: 0.72, extra: (s, sc) => E.customers.forEach(c => U.svgEl('circle', { cx: sc.X(c.x), cy: sc.Y(c.y), r: 16, fill: 'none', stroke: U.COLORS[colorOf[c.id] % 16], 'stroke-width': 3 }, s)) });
      } else if (k === 3) {
        body.innerHTML = `<p class="out say">Chạy STD-AP-ANSGA-II: 30 cá thể × 40 thế hệ (đã chạy xong trong trình duyệt). Hệ thống thật hiện thanh tiến độ và đường hội tụ như dưới đây trong khi chạy.</p>
          <div class="grid2"><div><svg class="viz" id="ht-cv" role="img" aria-label="Đường hội tụ"></svg><div class="legend"><span><i style="background:#f7e463"></i>TOC' tốt nhất</span><span><i style="background:#4fc1c6"></i>trung bình quần thể</span></div></div>
          <div><h4 style="margin-top:0">Biên Pareto cuối cùng</h4><div class="tbl"><table><thead><tr><th class="n">Số xe</th><th class="n">TOC' (USD)</th></tr></thead><tbody>${front.map(s => `<tr><td class="n">${s.NV}</td><td class="n">${fmt(s.TOC, 2)}</td></tr>`).join('')}</tbody></table></div>
          <p class="mut">${front.length > 1 ? 'Mỗi dòng là một phương án: ít xe hơn thì tốn tiền hơn. Người lập kế hoạch chọn ở khối 6.' : 'Ở ví dụ nhỏ này biên Pareto chỉ còn một phương án: nó tốt nhất ở cả hai mục tiêu.'}</p></div></div>`;
        U.lines($(el, '#ht-cv'), [{ data: solver.history.map(h => [h.gen, h.avg]), color: '#4fc1c6' }, { data: solver.history.map(h => [h.gen, h.best]), color: '#f7e463' }], { ratio: 0.55, xlab: 'Thế hệ', ylab: "TOC' (USD)", minH: 200 });
      } else if (k === 4) {
        const s = front[pick], errs = V.verify(E, s.routes), t = V.totals(s.routes.map(r => V.evalRoute(E, r.o, r.d, r.ids)));
        const ids = s.routes.flatMap(r => r.ids);
        body.innerHTML = `<p class="out say">Trước khi đưa cho tài xế, lời giải được kiểm tra độc lập với thuật toán: tính lại từ dữ liệu gốc, không tin vào con số thuật toán báo.</p>
          <ul class="checks"><li>Mỗi khách được phục vụ đúng một lần: ${ids.length} lượt cho ${E.customers.length} khách, không trùng</li>
          <li>Tải tại mọi điểm không vượt ${E.cap}: ${s.routes.map((r, i) => `xe ${i + 1} tối đa ${Math.max(...V.loadProfile(E, r.ids))}`).join(', ')}</li>
          <li>Tuyến đúng dạng: ${s.routes.map((r, i) => `xe ${i + 1} ${sidOf(r.o)} → ${sidOf(r.d)}`).join(', ')}</li>
          <li>TOC' tính lại ${fmt(t.TOC, 2)} USD, khớp con số thuật toán báo ${fmt(s.TOC, 2)} USD</li></ul>
          <div class="note ${errs.length ? 'warn' : 'key'}"><p>${errs.length ? 'Phát hiện lỗi: ' + errs.join('; ') : '<strong>0 lỗi.</strong> Lời giải hợp lệ, có thể xuất cho tài xế.'}</p></div>`;
      } else {
        const s = front[pick];
        body.innerHTML = `${front.length > 1 ? `<div class="ctl"><label for="ht-pick">Phương án</label><select id="ht-pick">${front.map((f, i) => `<option value="${i}"${i === pick ? ' selected' : ''}>${f.NV} xe · ${fmt(f.TOC, 2)} USD</option>`).join('')}</select></div>` : ''}
          <div class="grid2"><svg class="viz" id="ht-map" role="img" aria-label="Lộ trình được chọn"></svg>
          <div><div class="tbl"><table class="sched"><thead><tr><th>Điểm</th><th>Giờ</th><th>Việc</th><th class="n">Tải sau</th></tr></thead><tbody>${s.routes.map((r, i) => {
            const lp = V.loadProfile(E, r.ids);
            return `<tr class="grp"><td colspan="4"><span class="pill" style="background:${U.COLORS[i]};color:#0b1433">Xe ${i + 1}</span> ${routeTxt(r)}</td></tr><tr><td>${sidOf(r.o)}</td><td>${hm(r.dep)}</td><td>rời kho</td><td class="n">${lp[0]}</td></tr>` +
              r.ids.map((id, j) => { const c = E.nodes[id], a = r.arr[j], late = a > c.r + 1e-9, early = a < c.l - 1e-9; return `<tr><td>${c.sid}</td><td>${hm(a)}${early ? ' <small style="color:#f7e463">sớm</small>' : late ? ' <small style="color:#e8452c">muộn</small>' : ''}</td><td>${c.q ? 'giao ' + c.q : 'gom ' + c.p}</td><td class="n">${lp[j + 1]}</td></tr>`; }).join('') +
              `<tr><td>${sidOf(r.d)}</td><td>${hm(r.ret)}</td><td>về kho</td><td class="n">0</td></tr>`;
          }).join('')}</tbody></table></div>
          <button id="ht-csv">Tải lộ trình (CSV)</button></div></div>`;
        U.map($(el, '#ht-map'), E, s.routes, { labels: true, arrows: true, ratio: 0.72 });
        const ps = $(el, '#ht-pick'); if (ps) ps.addEventListener('change', e => { pick = +e.target.value; draw(); });
        $(el, '#ht-csv').addEventListener('click', () => {
          const lines = [['Xe', 'Thu tu', 'Diem', 'Gio', 'Viec', 'Tai sau']];
          s.routes.forEach((r, i) => {
            const lp = V.loadProfile(E, r.ids);
            lines.push([i + 1, 0, sidOf(r.o), hm(r.dep), 'roi kho', lp[0]]);
            r.ids.forEach((id, j) => { const c = E.nodes[id]; lines.push([i + 1, j + 1, c.sid, hm(r.arr[j]), c.q ? 'giao ' + c.q : 'gom ' + c.p, lp[j + 1]]); });
            lines.push([i + 1, r.ids.length + 1, sidOf(r.d), hm(r.ret), 've kho', 0]);
          });
          const blob = new Blob(['﻿' + lines.map(l => l.join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'lo_trinh_vi_du_6_khach.csv';
          document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        });
      }
    };
    $(el, '#ht-next').addEventListener('click', () => { k = Math.min(5, k + 1); draw(); });
    draw();
    U.onResize(el, () => { if (k === 2 || k === 3 || k === 5) draw(); });
  };
})();
