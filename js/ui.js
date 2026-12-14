/* Hàm giao diện dùng chung: định dạng số, vẽ bản đồ tuyến, biểu đồ phân tán, đường hội tụ (SVG). */
(function () {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const COLORS = ['#4fc1c6', '#f7e463', '#e8452c', '#8b9bff', '#ff9f5a', '#d59cff', '#6fd3ff', '#ff7aa8',
    '#c4e17f', '#f2b84b', '#9be7ff', '#ffb3c7', '#7ee0c3', '#e6c3ff', '#ffd27a', '#a0b4ff'];

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n, d) => (n == null || !isFinite(n) ? '–' : Number(n).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }));
  const hm = h => {
    if (!isFinite(h)) return '–';
    let m = Math.round(h * 60);
    const neg = m < 0; m = Math.abs(m);
    return (neg ? '-' : '') + Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
  };
  const mins = h => Math.round(h * 60);

  function svgEl(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function clear(svg) { while (svg.firstChild) svg.removeChild(svg.firstChild); }

  // Kích thước theo chiều rộng thật; ratio = cao/rộng
  function size(svg, ratio, minH) {
    const W = Math.max(280, svg.clientWidth || svg.parentNode.clientWidth || 600);
    let H = Math.round(W * ratio);
    if (minH) H = Math.max(minH, H);
    if (!svg.style.aspectRatio) svg.style.height = H + 'px';
    else H = Math.max(200, svg.clientHeight || H);
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    return { W, H };
  }

  function onResize(el, fn) {
    let w = 0;
    const ro = new ResizeObserver(() => { const nw = el.clientWidth; if (nw && Math.abs(nw - w) > 2) { w = nw; fn(); } });
    ro.observe(el);
    return ro;
  }

  /* Bản đồ: I (bài toán đã build), routes [{o,d,ids}], opt: {ratio, labels, arrows, hi:Set, dim, extra(fn), title} */
  function map(svg, I, routes, opt) {
    opt = opt || {};
    clear(svg);
    const { W, H } = size(svg, opt.ratio || 0.75);
    const pts = I.nodes;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const p of pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const pad = opt.labels ? 34 : 18;
    const s = Math.min((W - 2 * pad) / (x1 - x0 || 1), (H - 2 * pad) / (y1 - y0 || 1));
    const ox = (W - s * (x1 - x0)) / 2, oy = (H - s * (y1 - y0)) / 2;
    const X = x => ox + (x - x0) * s, Y = y => H - (oy + (y - y0) * s);
    const sc = { X, Y, s, W, H };
    if (opt.arrows) {
      const defs = svgEl('defs', {}, svg);
      (routes || []).forEach((r, k) => {
        const m = svgEl('marker', { id: 'ar' + svg.id + k, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs);
        svgEl('path', { d: 'M0,0L10,5L0,10z', fill: r.color || COLORS[k % COLORS.length] }, m);
      });
    }
    const big = pts.length > 60;
    const rr = big ? 3.6 : opt.labels ? 9 : 5;
    (routes || []).forEach((r, k) => {
      const col = r.color || COLORS[k % COLORS.length];
      const seq = [r.o].concat(r.ids, [r.d]);
      if (opt.arrows) {
        for (let i = 0; i + 1 < seq.length; i++) {
          const a = pts[seq[i]], b = pts[seq[i + 1]];
          const dx = X(b.x) - X(a.x), dy = Y(b.y) - Y(a.y), L = Math.hypot(dx, dy) || 1, cut = (I.nodes[seq[i + 1]].t ? 13 : rr + 3) / L;
          svgEl('line', { x1: X(a.x), y1: Y(a.y), x2: X(b.x) - dx * cut, y2: Y(b.y) - dy * cut, stroke: col, 'stroke-width': r.w || 2.6,
            'marker-end': `url(#ar${svg.id}${k})`, opacity: r.dim ? 0.18 : 0.95 }, svg);
        }
      } else {
        svgEl('polyline', { points: seq.map(i => X(pts[i].x) + ',' + Y(pts[i].y)).join(' '), fill: 'none', stroke: col,
          'stroke-width': r.w || (big ? 1.7 : 2.4), 'stroke-linejoin': 'round', opacity: r.dim ? 0.15 : 0.9 }, svg);
      }
    });
    if (opt.extra) opt.extra(svg, sc);
    for (const c of I.customers) {
      const hi = opt.hi && opt.hi.has(c.id);
      const fill = c.q > 0 ? '#4fc1c6' : '#f7e463';
      const g = svgEl('g', { 'data-id': c.id }, svg);
      if (hi) svgEl('circle', { cx: X(c.x), cy: Y(c.y), r: rr + 6, fill: 'none', stroke: '#e8452c', 'stroke-width': 3 }, g);
      svgEl('circle', { cx: X(c.x), cy: Y(c.y), r: rr, fill: opt.dimSet && opt.dimSet.has(c.id) ? '#2a3566' : fill, stroke: '#0b1433', 'stroke-width': 1.2 }, g);
      if (opt.labels) {
        const t = svgEl('text', { x: X(c.x), y: Y(c.y) - rr - 5, 'text-anchor': 'middle', fill: '#eef1fb', 'font-size': 13, 'font-weight': 700 }, g);
        t.textContent = c.sid;
      }
      if (opt.title) { const tt = svgEl('title', {}, g); tt.textContent = opt.title(c); }
    }
    for (const d of I.depots) {
      const x = X(d.x), y = Y(d.y), z = big ? 8 : 10;
      if (d.t === 'D') svgEl('rect', { x: x - z, y: y - z, width: 2 * z, height: 2 * z, rx: 3, fill: '#3b4fd8', stroke: '#fff', 'stroke-width': 1.5 }, svg);
      else svgEl('path', { d: `M${x},${y - z - 2}L${x + z + 2},${y + z}L${x - z - 2},${y + z}z`, fill: '#e8452c', stroke: '#fff', 'stroke-width': 1.5 }, svg);
      if (opt.labels || opt.depotLabels !== false) {
        const t = svgEl('text', { x, y: y + z + 15, 'text-anchor': 'middle', fill: '#fff', 'font-size': 12, 'font-weight': 700 }, svg);
        t.textContent = opt.labels ? d.sid : (d.t === 'D' ? 'DD' : 'PD');
      }
    }
    return sc;
  }

  const tickFmt = v => fmt(v, Number.isInteger(v) ? 0 : Math.abs(v) < 0.1 ? 3 : Math.abs(v * 10 - Math.round(v * 10)) < 1e-9 ? 1 : 2);
  function niceTicks(a, b, n) {
    if (a === b) { a -= 1; b += 1; }
    const step0 = (b - a) / (n || 5), mag = Math.pow(10, Math.floor(Math.log10(step0)));
    const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= step0) || step0;
    const out = [];
    for (let v = Math.ceil(a / step) * step; v <= b + 1e-9; v += step) out.push(+v.toFixed(10));
    return out;
  }

  /* Khung trục chung. opt: {ratio, xlab, ylab, xmin..ymax, yInt, xfmt, yfmt, padL} */
  function axes(svg, opt) {
    clear(svg);
    const { W, H } = size(svg, opt.ratio || 0.6, opt.minH);
    const L = opt.padL || 62, R = 16, T = 16, B = 44;
    const X = v => L + (v - opt.xmin) / (opt.xmax - opt.xmin || 1) * (W - L - R);
    const Y = v => H - B - (v - opt.ymin) / (opt.ymax - opt.ymin || 1) * (H - T - B);
    const g = svgEl('g', { 'font-size': 12, fill: '#a9b3d6' }, svg);
    const xt = niceTicks(opt.xmin, opt.xmax, Math.max(3, Math.floor(W / 110)));
    const yt = opt.yInt ? niceTicks(opt.ymin, opt.ymax, Math.min(6, Math.ceil(opt.ymax - opt.ymin))).filter(v => Number.isInteger(v)) : niceTicks(opt.ymin, opt.ymax, 5);
    for (const v of yt) {
      svgEl('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), stroke: 'rgba(200,212,255,.1)' }, g);
      const t = svgEl('text', { x: L - 8, y: Y(v) + 4, 'text-anchor': 'end' }, g); t.textContent = (opt.yfmt || tickFmt)(v);
    }
    for (const v of xt) {
      const t = svgEl('text', { x: X(v), y: H - B + 18, 'text-anchor': 'middle' }, g); t.textContent = (opt.xfmt || tickFmt)(v);
    }
    svgEl('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, stroke: 'rgba(200,212,255,.35)' }, g);
    const xl = svgEl('text', { x: (L + W - R) / 2, y: H - 6, 'text-anchor': 'middle', fill: '#eef1fb' }, g); xl.textContent = opt.xlab || '';
    const yl = svgEl('text', { x: 14, y: T + (H - T - B) / 2, 'text-anchor': 'middle', fill: '#eef1fb', transform: `rotate(-90 14 ${T + (H - T - B) / 2})` }, g); yl.textContent = opt.ylab || '';
    return { X, Y, W, H, L, R, T, B, inv: (px, py) => ({ x: opt.xmin + (px - L) / (W - L - R) * (opt.xmax - opt.xmin), y: opt.ymin + (H - B - py) / (H - T - B) * (opt.ymax - opt.ymin) }) };
  }

  function range(vals, padFrac) {
    let a = Math.min(...vals), b = Math.max(...vals);
    if (a === b) { a -= 1; b += 1; }
    const p = (b - a) * (padFrac == null ? 0.08 : padFrac);
    return [a - p, b + p];
  }

  // Đường hội tụ: series [{data:[[x,y]], color, label, dash}], marks: [{x, color}]
  function lines(svg, series, opt) {
    const all = series.flatMap(s => s.data);
    if (!all.length) { clear(svg); size(svg, opt.ratio || 0.55); return; }
    const [ymin, ymax] = range(all.map(p => p[1]));
    const ax = axes(svg, Object.assign({ xmin: 0, xmax: Math.max(1, ...all.map(p => p[0])), ymin: Math.max(0, ymin), ymax }, opt));
    for (const m of opt.marks || []) svgEl('line', { x1: ax.X(m.x), x2: ax.X(m.x), y1: ax.T, y2: ax.H - ax.B, stroke: m.color || '#e8452c', 'stroke-width': 1, opacity: 0.6 }, svg);
    for (const s of series) {
      if (!s.data.length) continue;
      svgEl('polyline', { points: s.data.map(p => ax.X(p[0]) + ',' + ax.Y(p[1])).join(' '), fill: 'none', stroke: s.color, 'stroke-width': s.w || 2.2,
        'stroke-dasharray': s.dash || null }, svg);
    }
    return ax;
  }

  root().UI = { COLORS, esc, fmt, hm, mins, svgEl, clear, size, onResize, map, axes, range, lines, niceTicks };
  function root() { return window; }
})();
