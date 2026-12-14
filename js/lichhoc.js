/* Học theo buổi: các bài học (DATA.baihoc) đã chia sẵn thành các buổi (DATA.buoi).
   Mỗi bài đánh dấu "hiểu rõ" hoặc "chưa chắc"; bài chưa chắc được gom vào khung "Cần ôn lại". Tiến độ lưu trên trình duyệt. */
(function () {
  'use strict';
  const D = window.DATA, U = window.UI, esc = U.esc;
  const $ = id => document.getElementById(id);
  const KEY = 'mdvrptw-web-lich';
  const KIND = { doc: 'Đọc', demo: 'Bấm thử', tay: 'Tự làm', ma: 'Đọc mã', kt: 'Tự kiểm tra', quiz: 'Trắc nghiệm' };
  const hm = m => (m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ' ' + (m % 60) + ' phút' : ''}`);

  /* ---------- trạng thái: { st: { id: { r: 'ok' | 'on' } } } ---------- */
  function load() {
    try { const x = JSON.parse(localStorage.getItem(KEY)); if (x && x.st) return { st: x.st }; } catch (e) { /* dùng mặc định */ }
    return { st: {} };
  }
  let S = load();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* trình duyệt chặn lưu */ } };

  const byId = id => D.baihoc.find(b => b.id === id);
  const faqOf = pre => D.faq.find(f => f.q.startsWith(pre));
  const done = id => !!(S.st[id] && S.st[id].r);
  const core = D.baihoc.filter(b => !b.opt);
  const sessions = D.buoi.map((s, i) => ({ ...s, n: i + 1, L: s.ids.map(byId), m: s.ids.reduce((a, id) => a + byId(id).m, 0) }));
  const num = id => { const i = core.findIndex(b => b.id === id); return i >= 0 ? `Bài ${i + 1}/${core.length}` : 'Tuỳ chọn'; };

  /* ---------- thẻ bài học ---------- */
  function questions(b) {
    const qs = b.hoi.map(faqOf).filter(Boolean);
    if (!qs.length) return '';
    return `<div class="lh-q"><h4>Câu hỏi tự kiểm tra</h4>${qs.map(f => `<details><summary>${f.q}</summary><div class="faq-a"><p>${f.a}${f.l ? ` <a class="go" href="${f.l}">Xem mục →</a>` : ''}</p></div></details>`).join('')}</div>`;
  }
  function stepsHTML(b) {
    return `<ol class="lh-steps">${b.s.map(s => {
      const link = s.q ? ` <a href="#trac-nghiem" data-quiz="${s.q}">Làm trắc nghiệm →</a>` : s.l ? ` <a href="${s.l}">Mở →</a>` : '';
      return `<li><span class="kind k-${s.k}">${KIND[s.k]}</span><span>${s.t}${link}</span><small class="mut">${s.m}′</small></li>`;
    }).join('')}</ol>`;
  }
  function card(b) {
    const s = S.st[b.id] || {};
    const status = s.r === 'ok' ? '<span class="pill d">đã hiểu</span>' : s.r === 'on' ? '<span class="pill r">chưa chắc</span>' : '';
    const act = s.r
      ? `<button data-act="${s.r === 'on' ? 'ok' : 'on'}" data-id="${b.id}">${s.r === 'on' ? 'Giờ đã hiểu' : 'Đánh dấu cần ôn lại'}</button><button data-act="undo" data-id="${b.id}">Bỏ đánh dấu</button>`
      : `<button class="pri" data-act="ok" data-id="${b.id}">Xong, hiểu rõ</button><button data-act="on" data-id="${b.id}">Xong, còn chưa chắc</button>`;
    return `<article class="lh-card${s.r ? ' done' : ''}" id="bh-${b.id}"><div class="lh-top"><span class="pill">${esc(D.phan[b.p].split(' · ')[0])}</span><span class="mut">${num(b.id)}</span>${status}<b class="lh-min">${b.m} phút</b></div>
      <h3>${b.t}</h3>
      <p class="mut" style="margin:0">Sau bài này bạn:</p><ul class="lh-muc">${b.muc.map(m => `<li>${m}</li>`).join('')}</ul>
      ${stepsHTML(b)}${questions(b)}
      <div class="lh-do">${act}</div></article>`;
  }

  /* ---------- trang ---------- */
  function render() {
    const nDone = core.filter(b => done(b.id)).length;
    const coreS = sessions.filter(s => !s.opt), optS = sessions.filter(s => s.opt);
    const sDone = coreS.filter(s => s.ids.every(done)).length;
    const next = coreS.find(s => !s.ids.every(done)) || optS.find(s => !s.ids.every(done));
    const review = D.baihoc.filter(b => S.st[b.id] && S.st[b.id].r === 'on');
    const parts = Object.keys(D.phan).filter(p => core.some(b => b.p === p)).map(p => {
      const L = core.filter(b => b.p === p), n = L.filter(b => done(b.id)).length;
      return `<div class="lh-pr"><span>${esc(D.phan[p])}</span><span class="lh-bar"><i style="width:${100 * n / L.length}%"></i></span><span class="mut">${n}/${L.length}</span></div>`;
    }).join('');
    const pill = s => `<a class="lh-dp${s === next ? ' today' : ''}${s.ids.every(done) ? ' ok' : ''}" href="#buoi-${s.n}"><small>Buổi</small><b>${s.n}${s.ids.every(done) ? ' ✓' : ''}</b><small>${s.m}′</small></a>`;
    $('lh-sum').innerHTML = `<div class="readout">
        <div><b>${sDone}/${coreS.length}</b><span>buổi đã xong</span></div>
        <div><b>${nDone}/${core.length}</b><span>bài đã học</span></div>
        <div><b>${hm(coreS.reduce((a, s) => a + s.m, 0))}</b><span>tổng thời gian ước lượng</span></div>
        <div><b>${review.length}</b><span>bài cần ôn</span></div></div>
      <div class="lh-parts">${parts}</div>
      <div class="lh-strip" aria-label="Các buổi học">${coreS.map(pill).join('')}<span class="lh-sep" aria-hidden="true"></span>${optS.map(pill).join('')}</div>`;

    let h = '';
    if (review.length) {
      h += `<div class="lh-card rv"><div class="lh-top"><span class="pill r">Cần ôn lại</span><span class="mut">${review.length} bài đánh dấu "chưa chắc"</span></div>
        <p>Đầu buổi sau, dành khoảng 10 phút mỗi bài: mở lại các mục, trả lời lại câu hỏi tự kiểm tra, rồi bấm "Giờ đã hiểu".</p>
        <ul>${review.map(b => `<li><a href="#bh-${b.id}">${b.t}</a></li>`).join('')}</ul></div>`;
    }
    if (!next) h += '<div class="note key"><p>Bạn đã học hết các buổi. Ôn tổng hợp bằng <a href="#hoi-dap">Hỏi đáp</a>, hoặc làm các thí nghiệm ở <a href="#phong-thi-nghiem">Phòng thí nghiệm</a>.</p></div>';
    const block = s => `<details class="lh-day${s.ids.every(done) ? ' ok' : ''}" id="buoi-${s.n}"${s === next ? ' open' : ''}><summary>Buổi ${s.n}${s.opt ? ' (tuỳ chọn)' : ''} · ${esc(s.t)} <small class="mut">· ${hm(s.m)} · ${s.ids.filter(done).length}/${s.ids.length} bài${s === next ? ' · học tiếp ở đây' : ''}</small></summary>${s.L.map(card).join('')}</details>`;
    h += `<h2>${coreS.length} buổi học</h2><p class="mut">Mỗi buổi khoảng 1 giờ, gồm 1–2 bài liền nhau. Buổi đang học được mở sẵn; bấm tiêu đề để mở buổi khác.</p>` + coreS.map(block).join('');
    h += `<h2>Đọc mã nguồn Python <small class="mut">(tuỳ chọn, nên học trước tuần 7)</small></h2>` + optS.map(block).join('');
    const el = $('lh-main'), open = new Set([...el.querySelectorAll('details.lh-day[open]')].map(d => d.id));
    el.innerHTML = h;
    open.forEach(id => { const d = document.getElementById(id); if (d) d.open = true; });
    if (window.APP) APP.math(el);
  }

  /* ---------- thao tác ---------- */
  function act(e) {
    const a = e.target.closest('a[href^="#"]');
    if (a) {
      const href = a.getAttribute('href');
      if (href.startsWith('#buoi-') || href.startsWith('#bh-')) {
        e.preventDefault();
        const t = document.getElementById(href.slice(1));
        if (t) { for (let d = t.closest('details.lh-day') || (t.tagName === 'DETAILS' ? t : null); d; d = null) d.open = true; t.scrollIntoView({ block: 'start' }); }
        return;
      }
      const c = a.closest('.lh-card[id]');
      try { if (c) sessionStorage.setItem('lh-back', c.id); } catch (er) { /* bỏ qua */ }
      if (a.dataset.quiz && window.HOIDAP && HOIDAP.quizTab) HOIDAP.quizTab(a.dataset.quiz);
      return;
    }
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const id = b.dataset.id;
    if (b.dataset.act === 'undo') delete S.st[id];
    else S.st[id] = { r: b.dataset.act };
    save();
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }

  function init() {
    if (!$('lh-main')) return;
    $('lh-main').addEventListener('click', act);
    $('lh-sum').addEventListener('click', act);
    render();
  }

  window.LICHHOC = { init, render };
})();
