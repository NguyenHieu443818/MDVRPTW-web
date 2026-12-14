/* Định tuyến theo hash, khởi tạo minh hoạ khi trang được mở, dựng công thức KaTeX. */
(function () {
  'use strict';
  const pages = [...document.querySelectorAll('.page')];
  const navs = [...document.querySelectorAll('header nav a')];
  const started = new WeakSet();
  const SITE = 'Lộ trình giao – nhận đa kho';

  const rendered = new WeakSet();
  const APP = {
    math(root) {
      if (typeof window.renderMathInElement !== 'function') return;
      const targets = root ? [root] : pages.filter(p => p.classList.contains('on'));
      for (const el of targets) {
        if (!root && rendered.has(el)) continue;
        try {
          window.renderMathInElement(el, {
            delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }],
            ignoredTags: ['script', 'noscript', 'style', 'textarea', 'pre', 'code', 'input', 'select', 'option'],
            throwOnError: false,
          });
        } catch (e) { /* để nguyên dạng TeX */ }
        if (!root) rendered.add(el);
      }
    },
  };
  window.APP = APP;

  function startDemos(page) {
    page.querySelectorAll('[data-demo]').forEach(el => {
      if (started.has(el)) return;
      started.add(el);
      const name = el.dataset.demo;
      try {
        if (name === 'lab') window.LAB(el);
        else if (window.DEMOS[name]) window.DEMOS[name](el);
        APP.math(el);
      } catch (e) {
        console.error('Minh hoạ', name, e);
        el.insertAdjacentHTML('beforeend', '<p class="mut">Không chạy được minh hoạ này trên trình duyệt hiện tại.</p>');
      }
    });
  }

  function route() {
    const id = decodeURIComponent(location.hash.slice(1)) || 'trang-chu';
    let target = document.getElementById(id);
    let page = target && (target.classList.contains('page') ? target : target.closest('.page'));
    if (!page) { page = pages[0]; target = page; }
    const changed = !page.classList.contains('on');
    pages.forEach(p => p.classList.toggle('on', p === page));
    navs.forEach(a => { if (a.getAttribute('href') === '#' + page.id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const cur = navs.find(a => a.hasAttribute('aria-current'));
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    document.title = (page.dataset.title ? page.dataset.title + ' · ' : '') + SITE;
    if (changed && page.id === 'hoc-theo-ngay' && window.LICHHOC) { try { LICHHOC.render(); } catch (e) { console.error('Lịch học', e); } }
    if (target !== page && !document.contains(target)) target = document.getElementById(id) || page;
    backButton(page);
    startDemos(page);
    APP.math();
    if (target === page) { if (changed) window.scrollTo(0, 0); }
    else {
      for (let d = target.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
      requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
    }
  }

  /* Nút quay lại buổi học khi đang mở một mục từ thẻ bài học */
  function backButton(page) {
    let key = null;
    try { key = sessionStorage.getItem('lh-back'); if (page.id === 'hoc-theo-ngay') sessionStorage.removeItem('lh-back'); } catch (e) { /* bỏ qua */ }
    let btn = document.getElementById('lh-back');
    if (!key || page.id === 'hoc-theo-ngay') { if (btn) btn.remove(); return; }
    if (!btn) { btn = document.createElement('a'); btn.id = 'lh-back'; btn.className = 'btn pri'; document.body.append(btn); }
    btn.href = document.getElementById(key) ? '#' + key : '#hoc-theo-ngay';
    btn.textContent = '↩ Về buổi học';
  }

  window.addEventListener('hashchange', route);
  try { window.HOIDAP.init(); } catch (e) { console.error('Hỏi đáp', e); }
  try { if (window.LICHHOC) window.LICHHOC.init(); } catch (e) { console.error('Lịch học', e); }
  route();
  try { if (window.HERO) window.HERO(); } catch (e) { console.error('Hình chính', e); }
})();
