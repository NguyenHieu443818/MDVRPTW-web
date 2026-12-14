/* Minh hoạ cho người mới: chín khái niệm GA và GA từng bước trên ví dụ 6 khách, lai ghép một điểm,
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
     1. Thẻ phương án lộ trình: bản đồ nhỏ + danh sách thứ tự ghé khách + chi phí
        (dùng chung cho "Chín khái niệm cơ bản" và "GA chạy từng bước")
     ===================================================================== */
  const VCOL = ['#ff9f5a', '#8b9bff', '#d59cff', '#ff7aa8'];
  const ev6 = c => Object.assign(V.evaluate(E, K(c)), { c: c.slice() });
  const sigOf = s => s.routes.map(r => r.o + ':' + r.ids.join(',') + ':' + r.d).sort().join('|');
  const usd = v => fmt(v, 1) + ' USD';
  let mmId = 0;
  // Bản đồ nhỏ vẽ bằng chuỗi SVG có viewBox cố định: tự co giãn theo khung, không cần đo lại khi đổi cỡ màn hình
  const miniMap = (routes, opt) => {
    opt = opt || {};
    const S = 9, X = x => +((x + 1.9) * S).toFixed(1), Y = y => +((9.9 - y) * S).toFixed(1), W = 18.8 * S, H = 19.8 * S;
    const id = 'mm' + (++mmId);
    let s = `<svg class="mm" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opt.aria || 'Bản đồ các tuyến xe')}"><defs>` +
      VCOL.map((c, k) => `<marker id="${id}-${k}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto"><path d="M0,0L10,5L0,10z" fill="${c}"/></marker>`).join('') + '</defs>';
    (routes || []).forEach((r, k) => {
      const seq = [r.o].concat(r.ids, [r.d]), col = VCOL[k % VCOL.length];
      for (let i = 0; i + 1 < seq.length; i++) {
        const a = E.nodes[seq[i]], b = E.nodes[seq[i + 1]];
        const x1 = X(a.x), y1 = Y(a.y), x2 = X(b.x), y2 = Y(b.y), L = Math.hypot(x2 - x1, y2 - y1) || 1;
        const ux = (x2 - x1) / L, uy = (y2 - y1) / L, ox = -uy * 3, oy = ux * 3; // lệch sang trái 3px để đường đi và về không chồng nhau
        const ca = a.t ? 13 : 14, cb = b.t ? 16 : 16;
        s += `<line x1="${(x1 + ux * ca + ox).toFixed(1)}" y1="${(y1 + uy * ca + oy).toFixed(1)}" x2="${(x2 - ux * cb + ox).toFixed(1)}" y2="${(y2 - uy * cb + oy).toFixed(1)}" stroke="${col}" stroke-width="3" stroke-linecap="round" marker-end="url(#${id}-${k})"/>`;
      }
    });
    for (const c of E.customers) {
      const x = X(c.x), y = Y(c.y);
      if (opt.hi && opt.hi.has(num(c.id))) s += `<circle cx="${x}" cy="${y}" r="17" fill="none" stroke="#e8452c" stroke-width="3"/>`;
      s += `<circle cx="${x}" cy="${y}" r="12.5" fill="${c.q ? '#4fc1c6' : '#f7e463'}" stroke="#0b1433" stroke-width="1.5"/><text x="${x}" y="${y + 4.2}" text-anchor="middle" font-size="11.5" font-weight="800" fill="#0b1433">${c.sid}</text>`;
    }
    for (const d of E.depots) {
      const x = X(d.x), y = Y(d.y);
      s += d.t === 'D' ? `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="4" fill="#3b4fd8" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">D</text>`
        : `<path d="M${x},${y - 15}L${x + 15},${y + 11}L${x - 15},${y + 11}z" fill="#e8452c" stroke="#fff" stroke-width="1.5"/><text x="${x}" y="${y + 7}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">P</text>`;
    }
    return s + '</svg>';
  };
  const chips = (c, cls) => `<span class="kcs">${c.map((k, i) => `<span class="kc ${cls ? cls(k, i) : ''}">K${k}</span>`).join('')}</span>`;
  const tag = (t, cls) => `<span class="tag ${cls || ''}">${t}</span>`;
  const card = (s, o) => {
    o = o || {};
    return `<div class="pc ${o.cls || ''}"><div class="pc-h"><b>${esc(o.name || s.n)}</b>${o.tag || ''}<span class="pc-c">${o.hide ? '? USD' : usd(s.TOC)}</span></div>` +
      `<small class="mut pc-s">${o.hide ? 'chưa chấm điểm' : `${s.NV} xe · ${fmt(s.TD, 0)} km`}</small>` +
      miniMap(s.routes, { hi: o.hi, aria: 'Các tuyến xe của phương án ' + (o.name || s.n) }) +
      `<div class="pc-o"><small class="mut">Thứ tự ghé:</small> ${chips(s.c, o.chip)}</div>${o.foot ? `<small class="pc-f">${o.foot}</small>` : ''}</div>`;
  };
  const routeLines = s => s.routes.map((r, i) => `<div><b style="color:${VCOL[i % 4]}">Xe ${i + 1}:</b> ${routeTxt(r)}</div>`).join('');
  const mapLegend = `<div class="legend"><span><i style="background:#3b4fd8"></i>D: kho xuất hàng</span><span><i style="background:#e8452c"></i>P: kho nhận hàng</span><span><i style="background:#4fc1c6;border-radius:50%"></i>khách cần giao hàng</span><span><i style="background:#f7e463;border-radius:50%"></i>khách gửi hàng (xe đến gom)</span><span>mỗi màu đường là một xe</span></div>`;
  // Lai ghép kiểu "giữ một đoạn": con giữ nguyên ô x..y của A, các ô còn lại điền khách còn thiếu theo thứ tự trong B
  const oxCross = (A, B, x, y) => {
    const ch = Array(A.length).fill(0), src = Array(A.length).fill('fb');
    for (let i = x; i <= y; i++) { ch[i] = A[i]; src[i] = 'fa seg'; }
    const rest = B.filter(k => !ch.includes(k));
    let j = 0;
    for (let i = 0; i < ch.length; i++) if (!ch[i]) ch[i] = rest[j++];
    return { c: ch, src };
  };
  // Đọc danh sách thành tuyến (giải mã) từng bước, kể lại bằng lời
  const readSteps = c => {
    const out = []; let cur = [], v = 1;
    for (const k of c) {
      const id = idOf('K' + k), next = cur.concat(id);
      if (cur.length && !V.capOk(E, next)) {
        const peak = Math.max(...V.loadProfile(E, next));
        out.push({ k, v: v + 1, txt: `nếu thêm vào Xe ${v} thì xe phải chở ${peak} > 10: <b>quá tải</b>, gọi <b>Xe ${v + 1}</b>` });
        v++; cur = [id];
      } else { out.push({ k, v, txt: cur.length ? `vẫn chở được, lên <b>Xe ${v}</b>` : `lên <b>Xe ${v}</b>` }); cur = next; }
    }
    return out;
  };

  /* =====================================================================
     2. Chín khái niệm cơ bản của GA, minh hoạ bằng ví dụ 6 khách
     ===================================================================== */
  DEMOS.khainiem = el => {
    const A = Object.assign(ev6([6, 2, 1, 3, 4, 5]), { n: 'A' }), B = Object.assign(ev6([4, 5, 1, 2, 6, 3]), { n: 'B' });
    const C = Object.assign(ev6([1, 2, 3, 4, 5, 6]), { n: 'C' }), Dd = Object.assign(ev6([6, 5, 4, 3, 2, 1]), { n: 'D' });
    const X1 = oxCross(A.c, B.c, 3, 5), X2 = oxCross(B.c, A.c, 3, 5);
    const CON1 = Object.assign(ev6(X1.c), { n: 'Con 1' }), CON2 = Object.assign(ev6(X2.c), { n: 'Con 2' });
    const TRUOC = Object.assign(ev6([1, 2, 6, 3, 5, 4]), { n: 'Trước' }), SAU = Object.assign(ev6([1, 2, 6, 3, 4, 5]), { n: 'Sau' });
    const o = opt6();
    const bar = (s, max) => {
      const mc = s.MC, tc = s.TC, pc = s.PC, w = v => (v / max * 100).toFixed(1) + '%';
      return `<div class="cbar"><b>${s.n}</b><span class="cb"><i style="width:${w(mc)};background:#3b4fd8"></i><i style="width:${w(tc)};background:#4fc1c6"></i><i style="width:${w(pc)};background:#e8452c"></i></span><span class="n">${usd(s.TOC)}</span></div>`;
    };
    const cyc = ['Chấm điểm', 'Chọn lọc', 'Lai ghép', 'Đột biến', 'Giữ lại'];
    const P = [
      { t: 'Phương án lộ trình', ga: 'cá thể (còn gọi là một lời giải)',
        say: 'Một câu trả lời đầy đủ cho câu hỏi của người điều phối: <em>cần mấy xe, mỗi xe ghé những khách nào, theo thứ tự nào</em>. Thuật toán di truyền (GA) gọi mỗi phương án như vậy là một <strong>cá thể</strong>, giống một con vật trong đàn.',
        ex: `Phương án C dùng 3 xe:${routeLines(C)}Tổng chi phí một ngày: ${usd(C.TOC)}.`,
        fig: () => `<div class="pcs one">${card(C, { name: 'Phương án C' })}</div>` },
      { t: 'Ghi phương án thành một danh sách', ga: 'mã hoá; danh sách gọi là <strong>nhiễm sắc thể</strong>, mỗi ô trong danh sách là một <strong>gen</strong>; đọc danh sách ra tuyến xe gọi là <strong>giải mã</strong>',
        say: 'Vẽ cả bản đồ thì máy khó xáo trộn, ghép nối. Vì vậy mỗi phương án được ghi gọn thành <strong>danh sách thứ tự ghé khách</strong>, ví dụ K1 K2 K3 K4 K5 K6. Muốn biết danh sách nghĩa là các xe đi thế nào, đọc từ trái sang phải: cho khách lên xe đang chạy; nếu thêm khách mà xe phải chở quá 10 đơn vị hàng thì gọi xe mới. Kho xuất phát và kho về do quy tắc ở Mục 2.1 tự chọn.',
        ex: 'Danh sách K1 K2 K3 K4 K5 K6 đọc ra đúng 3 xe của phương án C ở trên.',
        fig: () => { const st = readSteps(C.c); return `<div class="kcs big">${C.c.map((k, i) => `<span class="kc v${st[i].v}">K${k}</span>`).join('')}</div><ol class="rd">${st.map(x => `<li><span class="kc v${x.v}">K${x.k}</span> ${x.txt}</li>`).join('')}</ol>`; } },
      { t: 'Quần thể', wide: true, ga: 'quần thể (population)',
        say: 'Một <strong>nhóm nhiều phương án lộ trình khác nhau</strong> được xét cùng lúc, như nhiều bản nháp lịch chạy xe đặt cạnh nhau để so sánh. Có nhiều phương án thì có nhiều "nguyên liệu" để phối với nhau. Đề tài dùng 100 phương án; ở đây chỉ vẽ 4.',
        ex: 'Quần thể 4 phương án A, B, C, D. Lúc đầu máy xếp ngẫu nhiên nên chưa biết phương án nào tốt.',
        fig: () => `<div class="pcs four">${[A, B, C, Dd].map(s => card(s, { hide: true })).join('')}</div>` },
      { t: 'Chấm điểm phương án', ga: 'độ thích nghi (fitness)',
        say: 'Mỗi phương án được tính <strong>tổng chi phí một ngày</strong> = tiền dùng xe (khoảng 110 USD mỗi xe) + tiền nhiên liệu (khoảng 0,49 USD mỗi km) + tiền phạt nếu đến sớm hoặc trễ giờ khách hẹn. <strong>Chi phí càng thấp thì phương án càng "khoẻ"</strong>, càng dễ sống sót. Đề tài còn xét cả số xe, nhưng ý tưởng giữ nguyên.',
        ex: `A rẻ nhất (2 xe). D đắt nhất vì cần tới 4 xe. Riêng tiền xe đã chiếm phần lớn chi phí, nên bớt được một xe là lợi nhất.`,
        fig: () => { const L = [A, B, C, Dd].sort((a, b) => a.TOC - b.TOC), mx = L[L.length - 1].TOC; return L.map(s => bar(s, mx)).join('') + `<div class="legend"><span><i style="background:#3b4fd8"></i>tiền dùng xe</span><span><i style="background:#4fc1c6"></i>tiền nhiên liệu</span><span><i style="background:#e8452c"></i>tiền phạt sai giờ</span></div>`; } },
      { t: 'Chọn lọc', wide: true, ga: 'chọn lọc (selection)',
        say: 'Chọn những phương án tốt để làm <strong>bố mẹ</strong> sinh ra phương án mới; <strong>phương án xấu (đắt) ít khi được chọn nên dần bị bỏ đi</strong>. Cách đề tài dùng giống một trận đấu: bốc thăm 2 phương án, phương án rẻ hơn thắng và được làm bố hoặc mẹ. Phương án trung bình vẫn có thể thắng nếu gặp đối thủ kém hơn, nhờ vậy quần thể không chỉ toàn một kiểu.',
        ex: 'Trận 1 bốc A và D: A rẻ hơn nên A làm <strong>Bố</strong>. Trận 2 bốc B và C: B rẻ hơn nên B làm <strong>Mẹ</strong>. C và D không được chọn lần này.',
        fig: () => `<div class="mt">${[[A, Dd, 'Bố'], [B, C, 'Mẹ']].map(([w, l, r], i) => `<div class="mt-r"><span class="mut">Trận ${i + 1}</span><span class="mt-w">${w.n} · ${usd(w.TOC)}</span><span class="mut">gặp</span><span class="mt-l">${l.n} · ${usd(l.TOC)}</span><span>→ <b>${w.n}</b> thắng, làm <b>${r}</b></span></div>`).join('')}</div>
          <div class="pcs four">${[A, B, C, Dd].map(s => card(s, { cls: s === A || s === B ? 'win' : 'out', tag: s === A ? tag('Bố', 'g') : s === B ? tag('Mẹ', 'g') : tag('không được chọn', 'x') })).join('')}</div>` },
      { t: 'Lai ghép', wide: true, ga: 'lai ghép (crossover)',
        say: 'Lấy hai phương án bố mẹ, <strong>ghép một đoạn đường của bên này với phần còn lại của bên kia</strong> để được phương án con. Cách ghép đơn giản: con giữ nguyên một đoạn trong danh sách của Bố (đúng vị trí cũ); các ô còn trống điền những khách còn thiếu theo đúng thứ tự họ xuất hiện trong danh sách của Mẹ. Nhờ vậy mỗi khách vẫn có mặt đúng một lần.',
        ex: `Bố A có tuyến tốt D → K3 → K4 → K5 → P. Mẹ B có tuyến tốt D → K1 → K2 → K6 → P. Con 1 giữ đoạn K3 K4 K5 của Bố, điền K1, K2, K6 theo thứ tự của Mẹ, thừa hưởng cả hai tuyến tốt: ${usd(CON1.TOC)}, rẻ hơn cả bố (${usd(A.TOC)}) lẫn mẹ (${usd(B.TOC)}). Đó cũng là phương án rẻ nhất có thể của ví dụ này. Con 2 làm ngược lại (giữ đoạn của Mẹ, điền theo thứ tự của Bố) được ${usd(CON2.TOC)}.`,
        fig: () => `<div class="xo">
            <div><b>Bố A</b>${chips(A.c, (k, i) => (i >= 3 ? 'fa seg' : 'dim'))}</div>
            <div><b>Mẹ B</b>${chips(B.c, k => (X1.c.slice(0, 3).includes(k) ? 'fb' : 'dim'))}</div>
            <div><b>Con 1</b>${chips(CON1.c, (k, i) => X1.src[i])}</div></div>
          <div class="legend"><span><i style="background:#8b9bff"></i>đoạn giữ nguyên của Bố</span><span><i style="background:#ff9f5a"></i>khách còn thiếu, xếp theo thứ tự của Mẹ</span></div>
          <div class="pcs">${card(A, { name: 'Bố A', chip: (k, i) => (i >= 3 ? 'fa seg' : '') })}${card(B, { name: 'Mẹ B', chip: k => (X1.c.slice(0, 3).includes(k) ? 'fb' : '') })}${card(CON1, { name: 'Con 1', cls: 'best', tag: tag('rẻ nhất', 'g'), chip: (k, i) => X1.src[i] })}</div>` },
      { t: 'Đột biến', wide: true, ga: 'đột biến (mutation)',
        say: 'Thỉnh thoảng, <strong>đổi chỗ ngẫu nhiên hai khách</strong> trong danh sách của một phương án con, giống người điều phối "thử đổi xem sao". Có lúc tốt hơn, có lúc tệ hơn; phương án tệ sẽ bị loại ở bước sau. Đột biến tạo ra điều mới mà cả bố lẫn mẹ đều không có, nhờ đó cả nhóm không bị kẹt.',
        ex: `Phương án "Trước" cho xe đi K3 → K5 → K4 nên tới K5 lúc 8:20, sớm 25 phút so với giờ hẹn 8:45, bị phạt. Đổi chỗ K5 và K4: xe đi K3 → K4 → K5, tới K5 lúc 8:40, chỉ sớm 5 phút. Đường dài hơn một chút nhưng tiền phạt giảm nhiều hơn, tổng chi phí giảm từ ${usd(TRUOC.TOC)} xuống ${usd(SAU.TOC)}.`,
        fig: () => `<div class="pcs two">${card(TRUOC, { name: 'Trước', hi: new Set([4, 5]), chip: (k) => (k === 4 || k === 5 ? 'hot' : '') })}${card(SAU, { name: 'Sau khi đổi K5 ↔ K4', cls: 'best', hi: new Set([4, 5]), chip: (k) => (k === 4 || k === 5 ? 'hot' : '') })}</div>` },
      { t: 'Giữ lại phương án tốt', ga: 'thay thế, giữ ưu tú (elitism)',
        say: 'Gộp các phương án cũ với các phương án con vừa sinh, xếp từ rẻ đến đắt, <strong>chỉ giữ lại đủ số lượng phương án rẻ nhất</strong> cho vòng sau; phần còn lại bị bỏ. Như vậy số phương án không tăng mãi, và phương án tốt nhất đã tìm được không bao giờ bị mất.',
        ex: 'Quần thể có 4 chỗ. Gộp 4 phương án cũ với 2 con thành 6, giữ 4 phương án rẻ nhất; C và D bị bỏ.',
        fig: () => { const L = [A, B, C, Dd, CON1, CON2].sort((a, b) => a.TOC - b.TOC); return `<div class="keep">${L.map((s, i) => `<div class="${i < 4 ? 'k' : 'x'}"><b>${s.n}</b><span>${usd(s.TOC)} · ${s.NV} xe</span><span>${s === CON1 || s === CON2 ? 'con mới' : 'cũ'}</span><span>${i < 4 ? '✓ giữ lại' : '✗ bỏ'}</span></div>`).join('')}</div>`; } },
      { t: 'Thế hệ', ga: 'thế hệ (generation)',
        say: 'Một vòng gồm năm việc: chấm điểm → chọn lọc → lai ghép → đột biến → giữ lại. Mỗi vòng gọi là một <strong>thế hệ</strong>. Lặp lại nhiều thế hệ (đề tài: 150), quần thể tốt dần lên, giống giống lúa được chọn lọc qua nhiều vụ. Hết số vòng thì lấy phương án tốt nhất làm kết quả.',
        ex: `Ở các ví dụ trên, chỉ một lần lai ghép đã ra phương án ${usd(o.TOC)}, rẻ nhất có thể. Đó là may mắn của ví dụ nhỏ; thường cần nhiều thế hệ, và với hàng trăm khách thì cần hàng trăm thế hệ. Phần ngay sau đây cho bạn tự bấm chạy từng thế hệ.`,
        fig: () => `<div class="cyc">${cyc.map((x, i) => `<span><b>${i + 1}</b>${x}</span>`).join('<i>→</i>')}<i>↺</i></div><p class="mut" style="font-size:14px;margin:.4em 0 0">Hết một vòng thì quay lại bước 1 với quần thể mới.</p>` },
    ];
    let k = 0;
    el.innerHTML = head('Chín khái niệm cơ bản của thuật toán di truyền', 'Mỗi khái niệm: nói đơn giản, tên gọi trong GA, ví dụ trên bài toán 6 khách') +
      `<div id="kn-ph"></div><div class="ctl"><button id="kn-prev">← Khái niệm trước</button><button class="pri" id="kn-next">Khái niệm tiếp →</button></div><div id="kn-body" aria-live="polite"></div>`;
    const draw = () => {
      const p = P[k];
      $(el, '#kn-ph').innerHTML = phaseBar(P.map((x, i) => (i + 1) + '. ' + x.t), k, 'data-k');
      $(el, '#kn-body').innerHTML = `<div class="kn${p.wide ? ' wide' : ''}"><div class="kn-t"><h4>${k + 1}. ${p.t}</h4><p class="kn-ga">Trong GA gọi là: ${p.ga}</p><p>${p.say}</p><div class="kn-ex"><b>Ví dụ.</b> ${p.ex}</div></div><div class="kn-f">${p.fig()}</div></div>` + (k === 0 || k === 2 ? mapLegend : '');
      $(el, '#kn-prev').disabled = k === 0;
      $(el, '#kn-next').disabled = k === P.length - 1;
      el.querySelectorAll('#kn-ph [data-k]').forEach(li => {
        const go = () => { k = +li.dataset.k; draw(); };
        li.addEventListener('click', go);
        li.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    };
    $(el, '#kn-prev').addEventListener('click', () => { if (k > 0) { k--; draw(); } });
    $(el, '#kn-next').addEventListener('click', () => { if (k < P.length - 1) { k++; draw(); } });
    draw();
  };

  /* =====================================================================
     3. GA chạy từng bước trên ví dụ 6 khách, mỗi phương án là một thẻ bản đồ
     ===================================================================== */
  DEMOS.gagiaohang = el => {
    const N = 6, PH = ['1. Quần thể', '2. Chấm điểm', '3. Chọn lọc', '4. Lai ghép', '5. Đột biến', '6. Giữ lại'];
    let rnd, pop, gen, ph, matches, pairs, kids, merged, cnt, hist, seed = 46;
    const mk = (c, n) => Object.assign(ev6(c), { n });
    const reset = () => {
      rnd = V.rng(seed); gen = 0; ph = 0; cnt = 0; matches = pairs = kids = merged = null;
      pop = Array.from({ length: N }, () => mk(rnd.shuffle([1, 2, 3, 4, 5, 6]), nameOf(cnt++)));
      hist = [[0, Math.min(...pop.map(s => s.TOC)), pop.reduce((t, s) => t + s.TOC, 0) / N]];
    };
    el.innerHTML = head('Thuật toán di truyền chạy từng bước trên ví dụ 6 khách', 'Quần thể 6 phương án lộ trình · mỗi thẻ là một phương án') +
      `<div id="ga-ph"></div>
       <div class="ctl"><button class="pri" id="ga-next">Bước tiếp</button><button id="ga-gen">Chạy hết 1 thế hệ</button><button id="ga-20">Chạy 20 thế hệ</button><button id="ga-reset">Làm lại từ đầu</button></div>
       <div class="ctl"><div class="field" style="flex:0 1 300px"><label for="ga-mp">Tỉ lệ đột biến: <b id="ga-mpv"></b> số phương án con</label><input type="range" id="ga-mp" min="0" max="1" step="0.1" value="0.5"></div></div>
       <div class="readout" id="ga-out"></div>
       <p class="out say" id="ga-msg" aria-live="polite"></p>
       <div id="ga-extra"></div>
       <div class="pcs" id="ga-cards"></div>
       ${mapLegend}
       <h4>Chi phí qua các thế hệ</h4><p class="mut" id="ga-hint" style="font-size:14px">Biểu đồ hiện ra từ thế hệ 1.</p><svg class="viz" id="ga-hist" role="img" aria-label="Chi phí rẻ nhất và trung bình của quần thể qua các thế hệ"></svg>
       <div class="legend"><span><i style="background:#f7e463"></i>phương án rẻ nhất trong quần thể</span><span><i style="background:#4fc1c6"></i>trung bình cả quần thể</span><span><i style="background:#e8452c"></i>rẻ nhất có thể (đáp án GA không biết trước)</span></div>`;
    const step = () => {
      if (ph === 0) { pop.sort((a, b) => a.TOC - b.TOC); ph = 1; }
      else if (ph === 1) {
        matches = []; pairs = [];
        const duel = () => { const [i, j] = rnd.sample2(N), a = pop[i], b = pop[j], w = a.TOC < b.TOC || (a.TOC === b.TOC && rnd() < 0.5) ? a : b; const m = { a, b, w }; matches.push(m); return w; };
        for (let p = 0; p < N / 2; p++) pairs.push([duel(), duel()]);
        ph = 2;
      } else if (ph === 2) {
        kids = [];
        pairs.forEach(([F, M], p) => {
          const L = 2 + rnd.int(2), x = rnd.int(6 - L + 1), y = x + L - 1;
          const k1 = oxCross(F.c, M.c, x, y), k2 = oxCross(M.c, F.c, x, y);
          kids.push(Object.assign(mk(k1.c, nameOf(cnt++)), { src: k1.src, bo: F, me: M, pair: p, seg: [x, y] }));
          kids.push(Object.assign(mk(k2.c, nameOf(cnt++)), { src: k2.src, bo: M, me: F, pair: p, seg: [x, y], second: true }));
        });
        ph = 3;
      } else if (ph === 3) {
        const mp = +$(el, '#ga-mp').value;
        kids = kids.map(k => {
          if (rnd() < mp) {
            const [i, j] = rnd.sample2(6), c = k.c.slice();
            [c[i], c[j]] = [c[j], c[i]];
            return Object.assign(mk(c, k.n), { before: k, sw: [k.c[i], k.c[j]] });
          }
          return Object.assign(k, { before: null, sw: null });
        });
        ph = 4;
      } else if (ph === 4) {
        merged = pop.concat(kids).sort((a, b) => a.TOC - b.TOC);
        const keep = [], dup = [];
        merged.forEach(s => { s.dup = keep.some(t => sigOf(t) === sigOf(s)); (s.dup ? dup : keep).push(s); });
        const kept = keep.concat(dup).slice(0, N);
        merged.forEach(s => { s.keep = kept.includes(s); });
        ph = 5;
      } else {
        pop = merged.filter(s => s.keep).map(s => mk(s.c, s.n));
        gen++; ph = 0; matches = pairs = kids = merged = null;
        hist.push([gen, Math.min(...pop.map(s => s.TOC)), pop.reduce((t, s) => t + s.TOC, 0) / N]);
      }
    };
    const oneGen = () => { do step(); while (ph !== 0); };
    const draw = () => {
      const o = opt6(), best = Math.min(...pop.map(s => s.TOC));
      $(el, '#ga-ph').innerHTML = phaseBar(PH, ph) + `<div class="mut" style="font-size:14px">Thế hệ <b style="color:#fff">${gen}</b> · bấm "Bước tiếp" để đi qua từng bước</div>`;
      $(el, '#ga-mpv').textContent = Math.round(+$(el, '#ga-mp').value * 100) + '%';
      const shown = gen > 0 || ph > 0;
      $(el, '#ga-out').innerHTML = `<div><b>${shown ? usd(best) : '?'}</b><span>rẻ nhất trong quần thể</span></div><div><b>${shown ? usd(pop.reduce((t, s) => t + s.TOC, 0) / N) : '?'}</b><span>trung bình quần thể</span></div><div><b>${usd(o.TOC)}</b><span>rẻ nhất có thể (thử hết 720 cách)</span></div>`;
      let msg = '', extra = '', cards = '';
      const isBest = s => s.TOC <= best + 1e-9;
      if (ph === 0) {
        if (gen === 0) {
          msg = `<strong>Bước 1. Quần thể ban đầu.</strong> Máy xếp ngẫu nhiên ${N} phương án lộ trình, mỗi thẻ là một phương án (một <em>cá thể</em>). Dưới bản đồ là danh sách thứ tự ghé khách: máy chỉ cần nhớ danh sách này, rồi đọc từ trái sang phải để xếp khách lên xe, xe quá tải thì gọi xe mới. Chưa biết phương án nào tốt: bước sau sẽ chấm điểm.`;
          cards = pop.map(s => card(s, { hide: true })).join('');
        } else {
          msg = `<strong>Bước 1. Quần thể thế hệ ${gen}:</strong> ${N} phương án được giữ lại từ vòng trước. Phương án rẻ nhất lúc đầu là ${usd(hist[0][1])}, giờ là ${usd(best)}.` +
            (best <= o.TOC + 1e-6 ? ` <strong style="color:#f7e463">Đã tìm ra phương án rẻ nhất có thể.</strong>` : ' Chưa tới mức rẻ nhất có thể: chạy tiếp vài thế hệ nữa.');
          cards = pop.slice().sort((a, b) => a.TOC - b.TOC).map(s => card(s, { cls: isBest(s) ? 'best' : '', tag: isBest(s) ? tag('rẻ nhất', 'g') : '' })).join('');
        }
      } else if (ph === 1) {
        const w = pop[pop.length - 1];
        msg = `<strong>Bước 2. Chấm điểm.</strong> Mỗi phương án được tính tổng chi phí một ngày: tiền dùng xe (≈ 110 USD mỗi xe) + tiền nhiên liệu theo km + tiền phạt đến sai giờ hẹn. Càng rẻ càng tốt (GA gọi con số này là <em>độ thích nghi</em>). Các thẻ đã được xếp từ rẻ đến đắt: rẻ nhất ${usd(best)}, đắt nhất ${usd(w.TOC)} với ${w.NV} xe.`;
        cards = pop.map((s, i) => card(s, { cls: i === 0 ? 'best' : '', tag: i === 0 ? tag('rẻ nhất', 'g') : i === N - 1 ? tag('đắt nhất', 'x') : '' })).join('');
      } else if (ph === 2) {
        const chosen = new Set(pairs.flat());
        const out = pop.filter(s => !chosen.has(s));
        msg = `<strong>Bước 3. Chọn lọc: bỏ bớt phương án xấu.</strong> Tổ chức ${matches.length} trận: mỗi trận bốc thăm 2 phương án, phương án rẻ hơn thắng và được làm bố hoặc mẹ. Phương án rẻ thường thắng nhiều trận nên có thể làm bố mẹ nhiều lần; ` +
          (out.length ? `lần này ${out.map(s => s.n).join(', ')} không thắng trận nào nên không được sinh con.` : 'lần này phương án nào cũng thắng ít nhất một trận.');
        extra = `<div class="mt">${matches.map((m, i) => { const l = m.w === m.a ? m.b : m.a; return `<div class="mt-r"><span class="mut">Trận ${i + 1}</span><span class="mt-w">${m.w.n} · ${usd(m.w.TOC)}</span><span class="mut">gặp</span><span class="mt-l">${l.n} · ${usd(l.TOC)}</span><span>→ <b>${m.w.n}</b> làm <b>${i % 2 ? 'Mẹ' : 'Bố'}</b> cặp ${(i >> 1) + 1}</span></div>`; }).join('')}</div>`;
        cards = pop.map(s => { const r = []; pairs.forEach(([F, M], p) => { if (F === s) r.push('Bố ' + (p + 1)); if (M === s) r.push('Mẹ ' + (p + 1)); }); return card(s, { cls: r.length ? 'win' : 'out', tag: r.length ? tag(r.join(', '), 'g') : tag('không được chọn', 'x') }); }).join('');
      } else if (ph === 3) {
        const k0 = kids[0], [x, y] = k0.seg;
        const better = kids.filter(k => k.TOC < Math.min(k.bo.TOC, k.me.TOC) - 1e-9).length;
        msg = `<strong>Bước 4. Lai ghép: hai phương án bố mẹ tạo ra phương án con.</strong> Mỗi cặp sinh 2 con. Con giữ nguyên một đoạn trong danh sách của một bên (ô tím, viền vàng), các ô còn lại điền những khách còn thiếu theo thứ tự của bên kia (ô cam). Mỗi khách vẫn có mặt đúng một lần.` +
          (better ? ` Có ${better} con rẻ hơn cả bố lẫn mẹ của nó.` : ' Lần này chưa con nào rẻ hơn cả bố lẫn mẹ; không sao, vòng sau sẽ khác.');
        extra = `<div class="xo"><p class="mut" style="margin:0 0 4px;font-size:14px">Cặp 1, con thứ nhất: giữ ô ${x + 1}–${y + 1} của ${k0.bo.n}, phần còn lại theo thứ tự của ${k0.me.n}</p>
          <div><b>${k0.bo.n}</b>${chips(k0.bo.c, (k, i) => (i >= x && i <= y ? 'fa seg' : 'dim'))}</div>
          <div><b>${k0.me.n}</b>${chips(k0.me.c, k => (k0.c.indexOf(k) < x || k0.c.indexOf(k) > y ? 'fb' : 'dim'))}</div>
          <div><b>${k0.n}</b>${chips(k0.c, (k, i) => k0.src[i])}</div></div>`;
        cards = kids.map(k => card(k, { chip: (kk, i) => k.src[i], foot: `con của ${k.bo.n} (đoạn tím) × ${k.me.n} (ô cam)`, cls: k.TOC < Math.min(k.bo.TOC, k.me.TOC) - 1e-9 ? 'best' : '', tag: k.TOC < Math.min(k.bo.TOC, k.me.TOC) - 1e-9 ? tag('rẻ hơn bố mẹ', 'g') : '' })).join('');
      } else if (ph === 4) {
        const m = kids.filter(k => k.sw);
        msg = `<strong>Bước 5. Đột biến.</strong> Mỗi phương án con có ${Math.round(+$(el, '#ga-mp').value * 100)}% khả năng bị đổi chỗ ngẫu nhiên hai khách (ô đỏ, vòng đỏ trên bản đồ). Lần này ${m.length}/${kids.length} con bị đột biến` +
          (m.length ? `: ${m.map(k => `${k.n} ${k.TOC < k.before.TOC - 1e-9 ? 'rẻ hơn' : k.TOC > k.before.TOC + 1e-9 ? 'đắt hơn' : 'giữ nguyên chi phí'}`).join(', ')}. Đột biến có thể tốt hoặc xấu; phương án xấu sẽ bị bỏ ở bước sau.` : '.') + ` (Đề tài dùng tỉ lệ nhỏ, 5%, vì quần thể có tới 100 phương án; ở đây quần thể chỉ có 6 nên cần đột biến nhiều hơn.)`;
        cards = kids.map(k => k.sw ? card(k, { hi: new Set(k.sw), chip: kk => (k.sw.includes(kk) ? 'hot' : ''), foot: `đổi chỗ K${k.sw[0]} ↔ K${k.sw[1]}: ${usd(k.before.TOC)} → ${usd(k.TOC)}` }) : card(k, { foot: 'không đột biến' })).join('');
      } else {
        const nd = merged.filter(s => s.dup && !s.keep).length;
        msg = `<strong>Bước 6. Giữ lại phương án tốt.</strong> Gộp ${N} phương án cũ với ${kids.length} con thành ${merged.length}, xếp từ rẻ đến đắt, giữ ${N} phương án rẻ nhất cho thế hệ sau, bỏ phần còn lại. Phương án tốt nhất không bao giờ bị mất.` +
          (nd ? ` ${nd} phương án có lộ trình trùng hệt một phương án rẻ hơn nên bị bỏ, để quần thể không toàn bản sao.` : '');
        cards = merged.map(s => card(s, { cls: s.keep ? (s.TOC <= merged[0].TOC + 1e-9 ? 'best' : '') : 'out', tag: s.keep ? tag('giữ lại', 'g') : tag(s.dup ? 'trùng, bỏ' : 'bỏ', 'x'), foot: kids.includes(s) ? 'con mới' : 'phương án cũ' })).join('');
      }
      $(el, '#ga-msg').innerHTML = msg;
      $(el, '#ga-extra').innerHTML = extra;
      $(el, '#ga-cards').innerHTML = cards;
      const hs = $(el, '#ga-hist');
      $(el, '#ga-hint').hidden = gen > 0; hs.style.display = gen > 0 ? '' : 'none';
      if (gen > 0) U.lines(hs, [{ data: [[0, o.TOC], [gen, o.TOC]], color: '#e8452c', dash: '5 4', w: 1.4 }, { data: hist.map(h => [h[0], h[2]]), color: '#4fc1c6' }, { data: hist.map(h => [h[0], h[1]]), color: '#f7e463' }], { ratio: 0.26, minH: 170, xlab: 'Thế hệ', ylab: 'Chi phí (USD)', yfmt: v => fmt(v, 0) });
    };
    $(el, '#ga-next').addEventListener('click', () => { step(); draw(); });
    $(el, '#ga-gen').addEventListener('click', () => { oneGen(); draw(); });
    $(el, '#ga-20').addEventListener('click', () => { for (let i = 0; i < 20; i++) oneGen(); draw(); });
    $(el, '#ga-reset').addEventListener('click', () => { seed++; reset(); draw(); });
    $(el, '#ga-mp').addEventListener('input', () => { $(el, '#ga-mpv').textContent = Math.round(+$(el, '#ga-mp').value * 100) + '%'; });
    reset(); draw();
    U.onResize($(el, '#ga-hist'), draw);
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
