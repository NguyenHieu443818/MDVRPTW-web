/* Học theo ngày: xếp các bài học (DATA.baihoc) thành từng buổi theo số phút mỗi ngày, ngày rảnh và tốc độ tiếp thu.
   Lịch luôn được xếp lại từ hôm nay: nghỉ một hôm thì các buổi sau tự dời, không bị dồn.
   Bài đánh dấu "chưa chắc" được xếp ôn lại (10 phút) ở buổi học sau đó. */
(function () {
  'use strict';
  const D = window.DATA, U = window.UI, esc = U.esc;
  const $ = id => document.getElementById(id);
  const KEY = 'mdvrptw-web-lich';
  const REVIEW = 10;
  const KIND = { doc: 'Đọc', demo: 'Bấm thử', tay: 'Tự làm', ma: 'Đọc mã', kt: 'Tự kiểm tra', quiz: 'Trắc nghiệm' };
  const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const WDL = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  const PACES = [[0.75, 'Nhanh hơn ước lượng (0.75×)'], [1, 'Như ước lượng (1×)'], [1.25, 'Chậm hơn một chút (1.25×)'], [1.5, 'Cần thêm thời gian (1.5×)'], [2, 'Học thật kỹ (2×)']];
  const MPD = [20, 30, 45, 60, 90, 120, 180];

  /* ---------- ngày tháng (giờ địa phương) ---------- */
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); };
  const dshort = d => `${WD[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`;
  const dlong = d => `${WDL[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
  const hm = m => (m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ' ' + (m % 60) + ' phút' : ''}`);

  /* ---------- trạng thái ---------- */
  const defaults = () => ({ cfg: { mpd: 60, days: [1, 2, 3, 4, 5, 6], start: iso(today()), pace: 1, code: false }, st: {}, log: {} });
  function load() {
    try {
      const x = JSON.parse(localStorage.getItem(KEY));
      if (x && x.cfg) { const d = defaults(); return { cfg: Object.assign(d.cfg, x.cfg), st: x.st || {}, log: x.log || {} }; }
    } catch (e) { /* dữ liệu hỏng hoặc bị chặn: dùng mặc định */ }
    return defaults();
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* trình duyệt chặn lưu */ } };
  const logToday = (min, id) => {
    const k = iso(today()), L = S.log[k] || (S.log[k] = { min: 0, ids: [] });
    L.min += min; if (id && !L.ids.includes(id)) L.ids.push(id);
  };

  const lessons = () => D.baihoc.filter(b => !b.opt || S.cfg.code);
  const byId = id => D.baihoc.find(b => b.id === id);
  const studyDays = () => (S.cfg.days.length ? S.cfg.days : [0, 1, 2, 3, 4, 5, 6]);
  const nextStudy = d => { let x = d; for (let i = 0; i < 8 && !studyDays().includes(x.getDay()); i++) x = addDays(x, 1); return x; };
  const faqOf = pre => D.faq.find(f => f.q.startsWith(pre));
  const remaining = b => { const s = S.st[b.id] || {}; return Math.max(5, Math.round(b.m * S.cfg.pace * (1 - (s.prog || 0)))); };

  /* ---------- xếp lịch ---------- */
  function plan() {
    const cap = S.cfg.mpd, tol = Math.max(5, Math.round(cap * 0.15));
    const t0 = today(), start = parse(S.cfg.start);
    let nextDate = nextStudy(start > t0 ? start : t0);
    const todayLog = S.log[iso(t0)] || { min: 0, ids: [] };
    const reviews = D.baihoc.filter(b => S.st[b.id] && S.st[b.id].done && S.st[b.id].r === 'on').map(b => {
      const s = S.st[b.id], last = s.rv && s.rv.length ? s.rv[s.rv.length - 1] : s.done;
      return { b, review: true, min: REVIEW, due: nextStudy(addDays(parse(last), 1)) };
    }).sort((a, b) => a.due - b.due);
    const days = [];
    let cur;
    const newDay = () => {
      cur = { date: nextDate, items: [], used: 0 };
      if (iso(cur.date) === iso(t0)) cur.used = todayLog.min;
      days.push(cur);
      nextDate = nextStudy(addDays(nextDate, 1));
      while (reviews.length && reviews[0].due <= cur.date) { const r = reviews.shift(); cur.items.push(r); cur.used += r.min; }
    };
    newDay();
    const hasLesson = () => cur.items.some(i => !i.review) || cur.used >= cap;
    for (const b of lessons()) {
      if (S.st[b.id] && S.st[b.id].done) continue;
      const rm = remaining(b);
      if (rm <= cap - cur.used + tol) { cur.items.push({ b, min: rm, k: 1, n: 1 }); cur.used += rm; continue; }
      if (hasLesson() || cur.used + Math.min(rm, cap) > cap + tol) newDay();
      if (rm <= cap + tol) { cur.items.push({ b, min: rm, k: 1, n: 1 }); cur.used += rm; continue; }
      const n = Math.ceil(rm / cap), part = Math.round(rm / n);
      for (let k = 1; k <= n; k++) { if (k > 1) newDay(); cur.items.push({ b, min: part, k, n }); cur.used += part; }
    }
    while (reviews.length) { if (nextDate < reviews[0].due) nextDate = nextStudy(reviews[0].due); newDay(); }
    const out = days.filter(d => d.items.length);
    out.forEach(d => { d.plan = d.items.reduce((a, i) => a + i.min, 0); });
    return { days: out, cap, todayLog };
  }

  /* ---------- giao diện: thiết lập ---------- */
  function settings() {
    const el = $('lh-set');
    el.innerHTML = `<div class="dh"><h4>Thời gian học của bạn</h4><small class="mut">Lưu trên trình duyệt này; đổi bất cứ lúc nào, lịch tự xếp lại</small></div>
      <div class="lh-grid">
        <label>Mỗi buổi học<select id="lh-mpd">${MPD.map(m => `<option value="${m}">${hm(m)}</option>`).join('')}</select></label>
        <label>Bắt đầu từ ngày<input type="date" id="lh-start"></label>
        <label>Tốc độ tiếp thu<select id="lh-pace"></select></label>
      </div>
      <div class="ctl lh-wd" role="group" aria-label="Ngày học trong tuần"><span class="mut">Ngày học trong tuần:</span>${[1, 2, 3, 4, 5, 6, 0].map(w => `<button data-wd="${w}">${WD[w]}</button>`).join('')}</div>
      <label class="ck"><input type="checkbox" id="lh-code"> Thêm Phần E: đọc mã nguồn Python (4 bài, khoảng 4 giờ, nên học trước tuần 7)</label>
      <p class="mut lh-hint" id="lh-hint"></p>
      <div class="ctl"><button id="lh-ics">Tải lịch vào điện thoại (.ics)</button><button id="lh-reset">Xoá tiến độ học</button></div>`;
    el.addEventListener('change', e => {
      const t = e.target;
      if (t.id === 'lh-mpd') S.cfg.mpd = +t.value;
      else if (t.id === 'lh-pace') S.cfg.pace = +t.value;
      else if (t.id === 'lh-start') { if (t.value) S.cfg.start = t.value; }
      else if (t.id === 'lh-code') S.cfg.code = t.checked;
      else return;
      save(); render();
    });
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.wd !== undefined) {
        const w = +b.dataset.wd, i = S.cfg.days.indexOf(w);
        if (i >= 0) { if (S.cfg.days.length > 1) S.cfg.days.splice(i, 1); } else S.cfg.days.push(w);
        save(); render();
      } else if (b.dataset.pace) { S.cfg.pace = +b.dataset.pace; save(); render(); }
      else if (b.id === 'lh-ics') ics(plan().days);
      else if (b.id === 'lh-reset') {
        if (!confirm('Xoá toàn bộ tiến độ học (bài đã học, bài cần ôn, nhật ký)? Thiết lập thời gian được giữ nguyên.')) return;
        S.st = {}; S.log = {}; save(); render();
      }
    });
  }

  function syncSettings() {
    $('lh-mpd').value = S.cfg.mpd;
    if (![...$('lh-mpd').options].some(o => +o.value === S.cfg.mpd)) $('lh-mpd').insertAdjacentHTML('beforeend', `<option value="${S.cfg.mpd}" selected>${hm(S.cfg.mpd)}</option>`);
    $('lh-start').value = S.cfg.start;
    const paces = PACES.some(p => p[0] === S.cfg.pace) ? PACES : PACES.concat([[S.cfg.pace, `Theo thời gian thực tế (${S.cfg.pace}×)`]]).sort((a, b) => a[0] - b[0]);
    $('lh-pace').innerHTML = paces.map(p => `<option value="${p[0]}"${p[0] === S.cfg.pace ? ' selected' : ''}>${p[1]}</option>`).join('');
    $('lh-code').checked = !!S.cfg.code;
    document.querySelectorAll('#lh-set [data-wd]').forEach(b => b.setAttribute('aria-pressed', S.cfg.days.includes(+b.dataset.wd)));
    // gợi ý tốc độ từ thời gian thực tế
    const done = D.baihoc.filter(b => S.st[b.id] && S.st[b.id].act > 0 && (S.st[b.id].prog || 0) >= 1);
    let hint = 'Ước lượng dành cho người mới, gồm cả tự làm và tự kiểm tra. Ghi thời gian thực tế khi xong bài để trang gợi ý tốc độ phù hợp với bạn.';
    if (done.length >= 2) {
      const r = Math.round(20 * done.reduce((a, b) => a + S.st[b.id].act, 0) / done.reduce((a, b) => a + b.m, 0)) / 20;
      const ratio = Math.min(3, Math.max(0.5, r));
      hint = `Theo ${done.length} bài bạn đã ghi thời gian, bạn cần khoảng <strong>${ratio}×</strong> thời gian ước lượng.`
        + (Math.abs(ratio - S.cfg.pace) >= 0.1 ? ` <button data-pace="${ratio}">Dùng tốc độ ${ratio}×</button>` : ' Tốc độ đang dùng đã khớp.');
    }
    $('lh-hint').innerHTML = hint;
  }

  /* ---------- giao diện: tổng quan ---------- */
  function summary(P) {
    const all = lessons(), done = all.filter(b => S.st[b.id] && S.st[b.id].done);
    const left = P.days.reduce((a, d) => a + d.plan, 0), nOn = D.baihoc.filter(b => S.st[b.id] && S.st[b.id].done && S.st[b.id].r === 'on').length;
    const last = P.days.length ? P.days[P.days.length - 1].date : null;
    const parts = Object.keys(D.phan).filter(p => all.some(b => b.p === p)).map(p => {
      const L = all.filter(b => b.p === p), n = L.filter(b => S.st[b.id] && S.st[b.id].done).length;
      return `<div class="lh-pr"><span>${esc(D.phan[p])}</span><span class="lh-bar"><i style="width:${100 * n / L.length}%"></i></span><span class="mut">${n}/${L.length}</span></div>`;
    }).join('');
    const t = iso(today());
    $('lh-sum').innerHTML = `<div class="readout">
        <div><b>${done.length}/${all.length}</b><span>bài đã học</span></div>
        <div><b>${hm(left)}</b><span>còn lại (đã tính tốc độ)</span></div>
        <div><b>${P.days.length}</b><span>buổi còn lại</span></div>
        <div><b>${last ? dshort(last) : '–'}</b><span>dự kiến xong${last ? ' ' + last.getFullYear() : ''}</span></div>
        <div><b>${nOn}</b><span>bài cần ôn</span></div></div>
      <div class="lh-parts">${parts}</div>
      ${P.days.length ? `<div class="lh-strip" aria-label="Các buổi học sắp tới">${P.days.map((d, i) => `<a class="lh-dp${iso(d.date) === t ? ' today' : ''}" href="#lh-day-${i}"><small>${WD[d.date.getDay()]}</small><b>${d.date.getDate()}/${d.date.getMonth() + 1}</b><small>${d.plan}′</small><i style="--f:${Math.min(1, d.plan / P.cap)}"></i></a>`).join('')}</div>` : ''}`;
  }

  /* ---------- giao diện: thẻ bài học ---------- */
  function questions(b) {
    const qs = b.hoi.map(faqOf).filter(Boolean);
    if (!qs.length) return '';
    return `<div class="lh-q"><h4>Câu hỏi tự kiểm tra</h4>${qs.map(f => `<details><summary>${f.q}</summary><div class="faq-a"><p>${f.a}${f.l ? ` <a class="go" href="${f.l}">Xem mục →</a>` : ''}</p></div></details>`).join('')}</div>`;
  }
  function stepsHTML(b) {
    return `<ol class="lh-steps">${b.s.map(s => {
      const link = s.q ? ` <a href="#trac-nghiem" data-quiz="${s.q}">Làm trắc nghiệm →</a>` : s.l ? ` <a href="${s.l}">Mở →</a>` : '';
      return `<li><span class="kind k-${s.k}">${KIND[s.k]}</span><span>${s.t}${link}</span><small class="mut">${Math.round(s.m * S.cfg.pace)}′</small></li>`;
    }).join('')}</ol>`;
  }
  function card(it, first, num) {
    const b = it.b, s = S.st[b.id] || {};
    if (it.review) {
      const times = (s.rv || []).length;
      return `<article class="lh-card rv"><div class="lh-top"><span class="pill r">Ôn lại${times ? ' lần ' + (times + 1) : ''}</span><span class="mut">${esc(D.phan[b.p])}</span><b class="lh-min">${it.min} phút</b></div>
        <h3>${b.t}</h3><p class="mut">Bạn đánh dấu "chưa chắc" ngày ${dshort(parse(s.done))}. Mở lại các mục, xem lại phần tự làm, rồi trả lời lại câu hỏi bên dưới.</p>
        <p>${b.s.filter(x => x.l).map(x => `<a href="${x.l}">${esc(x.t.split(':')[0])}</a>`).join(' · ')}</p>${questions(b)}
        <div class="lh-do"><button class="pri" data-act="rv-ok" data-id="${b.id}">Ôn xong, giờ đã hiểu</button><button data-act="rv-on" data-id="${b.id}">Vẫn chưa chắc, ôn tiếp buổi sau</button></div></article>`;
    }
    const partTxt = it.n > 1 ? ` <small class="mut">(phần ${it.k}/${it.n})</small>` : '';
    const doing = (s.prog || 0) > 0 ? `<span class="pill b">đã học ${Math.round(100 * s.prog)}%</span>` : '';
    const act = first ? `<div class="lh-do">${it.n > 1
      ? `<button class="pri" data-act="part" data-id="${b.id}" data-n="${it.n}" data-min="${it.min}">Xong phần ${it.k}/${it.n}</button>`
      : `<button class="pri" data-act="ok" data-id="${b.id}" data-min="${it.min}">Xong, hiểu rõ</button><button data-act="on" data-id="${b.id}" data-min="${it.min}">Xong, còn chưa chắc</button>`}
      <label>Thời gian thực tế <input type="number" min="1" max="600" inputmode="numeric" placeholder="${it.min}" data-actmin="${b.id}" aria-label="Thời gian thực tế (phút)"> phút</label></div>` : '';
    return `<article class="lh-card"${first ? ` id="bh-${b.id}"` : ''}><div class="lh-top"><span class="pill">${esc(D.phan[b.p].split(' · ')[0])}</span><span class="mut">Bài ${num}/${lessons().length}</span>${doing}<b class="lh-min">${it.min} phút</b></div>
      <h3>${b.t}${partTxt}</h3>
      ${first ? `<p class="mut" style="margin:0">Sau bài này bạn:</p><ul class="lh-muc">${b.muc.map(m => `<li>${m}</li>`).join('')}</ul>${stepsHTML(b)}${questions(b)}` : '<p class="mut">Tiếp tục bài đã bắt đầu ở buổi trước: xem các bước ở thẻ phần 1.</p>'}
      ${act}</article>`;
  }

  /* ---------- giao diện: lịch ---------- */
  function main(P) {
    const el = $('lh-main'), t = today(), all = lessons();
    const num = id => all.findIndex(b => b.id === id) + 1;
    const seen = new Set();
    const cards = d => d.items.map(it => { const f = !it.review && !seen.has(it.b.id); if (!it.review) seen.add(it.b.id); return card(it, f, num(it.b.id)); }).join('');
    let h = '';
    const tl = P.todayLog;
    const todayDone = tl.min ? `<div class="note"><p>Hôm nay bạn đã học khoảng <strong>${hm(tl.min)}</strong>${tl.ids.length ? ': ' + tl.ids.map(id => esc(byId(id) ? byId(id).t : id)).join('; ') : ''}.</p></div>` : '';
    if (!P.days.length) {
      h += `<h2>Hoàn thành</h2>${todayDone}<div class="note key"><p>Bạn đã học hết các bài${S.cfg.code ? '' : ' (chưa bật Phần E đọc mã nguồn)'} và không còn bài cần ôn. Ôn tổng hợp bằng <a href="#hoi-dap">Hỏi đáp</a>, hoặc làm các thí nghiệm ở <a href="#phong-thi-nghiem">Phòng thí nghiệm</a>.</p></div>`;
    } else {
      const d0 = P.days[0], isToday = iso(d0.date) === iso(t);
      h += `<h2 id="lh-day-0">${isToday ? 'Buổi học hôm nay' : 'Buổi học tiếp theo'} <small class="mut">· ${dlong(d0.date)} · ${hm(d0.plan)}</small></h2>${todayDone}`;
      if (!isToday && tl.min) h += '<p class="mut">Hôm nay đã đủ thời gian đặt ra. Muốn học thêm thì cứ làm buổi tiếp theo; lịch sẽ tự dời.</p>';
      h += cards(d0);
      if (P.days.length > 1) {
        h += `<h2>Các buổi tiếp theo</h2><p class="mut">Bấm một buổi để xem trước. Học vượt cũng được: đánh dấu xong ở bất kỳ buổi nào, lịch tự xếp lại.</p>`;
        P.days.slice(1).forEach((d, j) => {
          const i = j + 1;
          h += `<details class="lh-day" id="lh-day-${i}"><summary>Buổi ${i + 1} · ${dshort(d.date)} · ${hm(d.plan)} <small class="mut">— ${d.items.map(it => (it.review ? 'Ôn: ' : '') + esc(it.b.t) + (it.n > 1 ? ` (${it.k}/${it.n})` : '')).join('; ')}</small></summary>${cards(d)}</details>`;
        });
      }
    }
    const done = D.baihoc.filter(b => S.st[b.id] && S.st[b.id].done).sort((a, b) => S.st[b.id].done.localeCompare(S.st[a.id].done) || num(b.id) - num(a.id));
    if (done.length) {
      h += `<details class="lh-donebox"><summary>Đã học ${done.length} bài</summary><table class="stack"><thead><tr><th>Ngày</th><th>Bài</th><th>Tự đánh giá</th><th class="n">Thực tế</th><th></th></tr></thead><tbody>${done.map(b => {
        const s = S.st[b.id], rv = (s.rv || []).length;
        return `<tr><td>${dshort(parse(s.done))}</td><td>${esc(b.t)}</td><td>${s.r === 'on' ? '<span class="pill r">chưa chắc</span>' : '<span class="pill d">hiểu rõ</span>'}${rv ? ` <small class="mut">ôn ${rv} lần</small>` : ''}</td><td class="n">${s.act ? s.act + ' / ' + b.m + '′' : '–'}</td>
          <td><button data-act="flip" data-id="${b.id}">${s.r === 'on' ? 'Đã hiểu' : 'Cần ôn'}</button> <button data-act="undo" data-id="${b.id}">Học lại</button></td></tr>`;
      }).join('')}</tbody></table></details>`;
    }
    el.innerHTML = h;
    if (window.APP) APP.math(el);
  }

  function render() {
    const P = plan();
    syncSettings(); summary(P); main(P);
  }

  /* ---------- thao tác ---------- */
  function act(e) {
    const a = e.target.closest('a[href^="#"]');
    if (a) {
      const c = a.closest('.lh-card[id], .lh-card');
      const id = c && c.id ? c.id : (c && c.querySelector('[data-id]') ? 'bh-' + c.querySelector('[data-id]').dataset.id : '');
      try { if (id && !a.getAttribute('href').startsWith('#lh-')) sessionStorage.setItem('lh-back', id); } catch (er) { /* bỏ qua */ }
      if (a.dataset.quiz && window.HOIDAP && HOIDAP.quizTab) HOIDAP.quizTab(a.dataset.quiz);
      if (a.getAttribute('href').startsWith('#lh-day-')) {
        e.preventDefault();
        const t = document.getElementById(a.getAttribute('href').slice(1));
        if (t) { if (t.tagName === 'DETAILS') t.open = true; t.scrollIntoView({ block: 'start' }); }
      }
      return;
    }
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.dataset.id, s = S.st[id] || (S.st[id] = {}), k = iso(today());
    const inp = document.querySelector(`[data-actmin="${id}"]`), actMin = inp && +inp.value > 0 ? Math.round(+inp.value) : 0;
    const est = +b.dataset.min || 0;
    switch (b.dataset.act) {
      case 'ok': case 'on':
        Object.assign(s, { done: k, r: b.dataset.act, prog: 1, rv: [] });
        if (actMin) s.act = (s.act || 0) + actMin;
        logToday(actMin || est, id);
        break;
      case 'part': {
        const n = +b.dataset.n;
        s.prog = Math.min(1, 1 - (1 - (s.prog || 0)) * (n - 1) / n);
        if (actMin) s.act = (s.act || 0) + actMin;
        logToday(actMin || est, id);
        break;
      }
      case 'rv-ok': s.rv = (s.rv || []).concat(k); s.r = 'ok'; logToday(REVIEW); break;
      case 'rv-on': s.rv = (s.rv || []).concat(k); logToday(REVIEW); break;
      case 'flip': s.r = s.r === 'on' ? 'ok' : 'on'; if (s.r === 'on') s.rv = []; break;
      case 'undo': delete S.st[id]; break;
      default: return;
    }
    save();
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }

  /* ---------- xuất lịch .ics ---------- */
  function ics(days) {
    if (!days.length) return;
    const e = s => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
    const enc = new TextEncoder();
    const fold = line => { // gấp dòng theo RFC 5545: tối đa 75 byte, không cắt giữa ký tự UTF-8
      const out = []; let cur = '', n = 0;
      for (const ch of line) { const w = enc.encode(ch).length; if (n + w > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += w; }
      out.push(cur); return out.join('\r\n');
    };
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const url = location.href.split('#')[0] + '#hoc-theo-ngay';
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//lo-trinh-da-kho//hoc-theo-ngay//VI', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Học khoá luận'];
    days.forEach((d, i) => {
      const a = iso(d.date).replace(/-/g, ''), b = iso(addDays(d.date, 1)).replace(/-/g, '');
      const desc = d.items.map(it => `- ${it.review ? 'Ôn lại: ' : ''}${it.b.t.replace(/\$/g, '')}${it.n > 1 ? ` (phần ${it.k}/${it.n})` : ''}, ${it.min} phút`).join('\n') + '\n' + url;
      L.push('BEGIN:VEVENT', `UID:${a}-${i}-${stamp}@lo-trinh-da-kho`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${a}`, `DTEND;VALUE=DATE:${b}`,
        fold('SUMMARY:' + e(`Học khoá luận: buổi ${i + 1} (${d.plan} phút)`)), fold('DESCRIPTION:' + e(desc)), 'END:VEVENT');
    });
    L.push('END:VCALENDAR');
    const href = URL.createObjectURL(new Blob([L.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a'); a.href = href; a.download = 'lich-hoc-khoa-luan.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 2000);
  }

  function init() {
    if (!$('lh-set')) return;
    settings();
    $('lh-main').addEventListener('click', act);
    $('lh-sum').addEventListener('click', act);
    render();
  }

  window.LICHHOC = { init, render, plan, _state: () => S };
})();
