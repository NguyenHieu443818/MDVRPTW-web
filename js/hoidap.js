/* Hỏi đáp có tìm kiếm không dấu, ô tìm nhanh, trắc nghiệm và kế hoạch có đánh dấu. */
(function () {
  'use strict';
  const D = window.DATA, U = window.UI;
  const $ = id => document.getElementById(id);
  const math = el => window.APP && APP.math(el);

  /* ---------- Chuẩn hoá tiếng Việt: bỏ dấu, chữ thường ---------- */
  const normChar = c => c.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  const norm = s => normChar(String(s));
  const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/\\[a-z]+/gi, ' ').replace(/[${}_^\\]/g, ' ');
  const STOP = new Set(['la', 'gi', 'the', 'nao', 'co', 'khong', 'va', 'cua', 'cho', 'de', 'o', 'trong', 'mot', 'nhung', 'cac', 'bao', 'nhieu', 'sao']);
  const tokens = q => norm(q).split(/[^a-z0-9.']+/).filter(t => t && !(STOP.has(t) && norm(q).split(/\s+/).length > 2));

  const IDX = D.faq.map(f => ({ q: norm(strip(f.q)), k: norm(f.k || ''), a: norm(strip(f.a)) }));

  function search(query, chap) {
    const qn = norm(query).trim(), ts = tokens(query);
    const pool = D.faq.map((f, i) => i).filter(i => !chap || D.faq[i].c === chap);
    if (!ts.length) return { list: pool, ts };
    const score = (i, need) => {
      const x = IDX[i]; let s = 0, hit = 0;
      for (const t of ts) {
        const h = (x.q.includes(t) ? 4 : 0) + (x.k.includes(t) ? 3 : 0) + (x.a.includes(t) ? 1 : 0);
        if (h) hit++;
        s += h;
      }
      if (need && hit < ts.length) return 0;
      if (qn.length > 3 && (x.q.includes(qn) || x.k.includes(qn))) s += 10;
      else if (qn.length > 3 && x.a.includes(qn)) s += 4;
      return s;
    };
    let r = pool.map(i => [i, score(i, true)]).filter(p => p[1] > 0);
    if (!r.length) r = pool.map(i => [i, score(i, false)]).filter(p => p[1] > 0);
    r.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    return { list: r.map(p => p[0]), ts };
  }

  /* Tô sáng các từ khoá trong nút văn bản, không đụng vào công thức đã dựng. */
  function highlight(root, ts) {
    if (!ts.length) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => (n.parentElement.closest('.katex, mark, script') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
    const nodes = []; let n;
    while ((n = w.nextNode())) nodes.push(n);
    const keys = ts.filter(t => t.length > 1 || /\d/.test(t)).sort((a, b) => b.length - a.length);
    for (const node of nodes) {
      const txt = node.nodeValue;
      let nt = ''; const map = [];
      for (let i = 0; i < txt.length; i++) { const c = normChar(txt[i]); for (const _ of c) map.push(i); nt += c; }
      const marks = [];
      for (const k of keys) {
        let p = nt.indexOf(k);
        while (p >= 0) {
          const s = map[p], e = map[p + k.length - 1] + 1;
          if (!marks.some(m => s < m[1] && e > m[0])) marks.push([s, e]);
          p = nt.indexOf(k, p + k.length);
        }
      }
      if (!marks.length) continue;
      marks.sort((a, b) => a[0] - b[0]);
      const frag = document.createDocumentFragment(); let last = 0;
      for (const [s, e] of marks) {
        frag.append(txt.slice(last, s));
        const m = document.createElement('mark'); m.textContent = txt.slice(s, e); frag.append(m);
        last = e;
      }
      frag.append(txt.slice(last));
      node.replaceWith(frag);
    }
  }

  /* ---------- Danh sách hỏi đáp ---------- */
  function faqItem(f, i) {
    const go = f.l ? ` <a class="go" href="${f.l}">Xem mục liên quan →</a>` : '';
    return `<div class="faq-item" id="hd-${i}"><details><summary>${f.q}</summary>
      <div class="faq-a"><p>${f.a}${go}</p><p class="mut" style="font-size:13px;margin:0">${U.esc(D.chapters[f.c])}</p></div></details></div>`;
  }

  function renderFaq(openIdx) {
    const box = $('faq'), q = $('faq-q').value, c = $('faq-c').value;
    const { list, ts } = search(q, c);
    $('faq-n').innerHTML = q.trim() || c
      ? (list.length ? `${list.length} câu phù hợp` : 'Không tìm thấy câu nào. Thử từ khoá ngắn hơn, ví dụ: pmx, cua so, pareto.')
      : `${D.faq.length} câu hỏi, chia theo chương. Bấm vào câu hỏi để xem trả lời. <a href="#trac-nghiem">Tới phần trắc nghiệm ↓</a>`;
    if (q.trim()) box.innerHTML = list.map(i => faqItem(D.faq[i], i)).join('');
    else box.innerHTML = Object.keys(D.chapters).map(ch => {
      const items = list.filter(i => D.faq[i].c === ch);
      return items.length ? `<h3 class="faq-h">${U.esc(D.chapters[ch])} <small class="mut">${items.length} câu</small></h3>` + items.map(i => faqItem(D.faq[i], i)).join('') : '';
    }).join('');
    math(box);
    if (q.trim()) {
      highlight(box, ts);
      box.querySelectorAll('details').forEach((d, j) => { if (j < 3) d.open = true; });
    }
    if (openIdx !== undefined) {
      const it = $('hd-' + openIdx);
      if (it) { it.querySelector('details').open = true; requestAnimationFrame(() => it.scrollIntoView({ block: 'start' })); }
    }
  }

  /* ---------- Ô tìm nhanh trên thanh đầu trang ---------- */
  function quick() {
    const inp = $('qs'), res = $('qs-res');
    let sel = -1;
    const close = () => { res.classList.remove('on'); sel = -1; };
    const open = idx => {
      $('faq-q').value = inp.value; $('faq-c').value = ''; inp.value = '';
      close(); inp.blur();
      if (location.hash !== '#hoi-dap') location.hash = '#hoi-dap';
      renderFaq(idx);
    };
    inp.addEventListener('input', () => {
      const q = inp.value.trim();
      if (!q) { close(); return; }
      const { list, ts } = search(q, '');
      res.innerHTML = list.length
        ? list.slice(0, 8).map(i => `<a href="#hoi-dap" data-i="${i}" role="option">${D.faq[i].q}<small class="mut">${U.esc(D.chapters[D.faq[i].c])}</small></a>`).join('')
        : '<p class="mut" style="padding:10px 14px;margin:0">Không tìm thấy. Thử từ khoá khác.</p>';
      math(res); highlight(res, ts);
      res.classList.add('on'); sel = -1;
    });
    res.addEventListener('click', e => {
      const a = e.target.closest('a[data-i]');
      if (a) { e.preventDefault(); open(+a.dataset.i); }
    });
    inp.addEventListener('keydown', e => {
      const items = [...res.querySelectorAll('a[data-i]')];
      if (e.key === 'Escape') { close(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!items.length) return;
        e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        items.forEach((a, j) => a.classList.toggle('sel', j === sel));
        items[sel].scrollIntoView({ block: 'nearest' });
      }
      if (e.key === 'Enter') { e.preventDefault(); open(sel >= 0 && items[sel] ? +items[sel].dataset.i : undefined); }
    });
    document.addEventListener('click', e => { if (!e.target.closest('.qs')) close(); });
  }

  /* ---------- Trắc nghiệm ---------- */
  let quizTab = () => {};
  function quiz() {
    const tabs = $('quiz-tabs'), box = $('quiz'), sc = $('quiz-score');
    const chaps = [...new Set(D.quiz.map(x => x.c))];
    let cur = chaps[0];
    const ans = {};
    const score = () => {
      const qs = D.quiz.map((x, i) => i).filter(i => D.quiz[i].c === cur);
      const done = qs.filter(i => i in ans), ok = done.filter(i => ans[i] === D.quiz[i].a);
      sc.innerHTML = `<div><b>${done.length}/${qs.length}</b><span>câu đã làm</span></div><div><b>${ok.length}</b><span>câu đúng</span></div>`
        + (done.length === qs.length ? `<div><b>${ok.length === qs.length ? 'Đúng hết' : 'Xem lại'}</b><span>${ok.length === qs.length ? 'xuất sắc' : 'đọc giải thích câu sai rồi bấm Làm lại'}</span></div>` : '');
    };
    const render = () => {
      tabs.innerHTML = chaps.map(c => `<button data-c="${c}"${c === cur ? ' class="pri" aria-pressed="true"' : ' aria-pressed="false"'}>${U.esc(D.chapters[c].split('. ')[0])}</button>`).join('')
        + '<button data-reset="1">Làm lại</button>';
      box.innerHTML = D.quiz.map((x, i) => x.c !== cur ? '' : `<div class="quiz-q" data-i="${i}"><p>${x.q}</p>${x.o.map((o, j) => {
        const done = i in ans;
        const cls = done ? (j === x.a ? ' class="ok"' : j === ans[i] ? ' class="no"' : '') : '';
        return `<button data-j="${j}"${cls}${done ? ' disabled' : ''}>${String.fromCharCode(65 + j)}. ${o}</button>`;
      }).join('')}${i in ans ? `<div class="why">${ans[i] === x.a ? 'Đúng. ' : 'Chưa đúng. '}${x.why}</div>` : ''}</div>`).join('');
      math(box); score();
    };
    tabs.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.reset) D.quiz.forEach((x, i) => { if (x.c === cur) delete ans[i]; });
      else cur = b.dataset.c;
      render();
    });
    box.addEventListener('click', e => {
      const b = e.target.closest('button[data-j]'); if (!b) return;
      const i = +b.closest('.quiz-q').dataset.i;
      if (i in ans) return;
      ans[i] = +b.dataset.j;
      const y = window.scrollY; render(); window.scrollTo(0, y);
    });
    quizTab = c => { if (chaps.includes(c)) { cur = c; render(); } };
    render();
  }

  /* ---------- Kế hoạch 13 tuần ---------- */
  const KEY = 'mdvrptw-web-plan';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* bỏ qua: trình duyệt chặn lưu */ } };

  function plan() {
    const box = $('plan');
    let st = load();
    const all = D.plan.flatMap(w => w.tasks);
    const update = () => {
      D.plan.forEach((w, k) => {
        const n = w.tasks.filter(t => st[t.id]).length;
        const el = box.querySelector(`[data-w="${k}"]`);
        el.querySelector('.prog i').style.width = (100 * n / w.tasks.length) + '%';
        el.querySelector('.cnt').textContent = `${n}/${w.tasks.length} việc`;
        w.tasks.forEach(t => el.querySelector(`[data-t="${t.id}"]`).classList.toggle('done', !!st[t.id]));
      });
      const n = all.filter(t => st[t.id]).length;
      $('plan-total').innerHTML = `<div><b>${n}/${all.length}</b><span>việc đã xong</span></div><div><b>${Math.round(100 * n / all.length)}%</b><span>kế hoạch</span></div>`;
    };
    box.innerHTML = D.plan.map((w, k) => `<div class="week" data-w="${k}">
      <div><div class="wk">${U.esc(w.wk)}</div><small class="mut cnt"></small><div class="prog"><i></i></div></div>
      <div><h3>${U.esc(w.title)}</h3><p class="mut" style="margin:0 0 6px">Kết quả cần đạt: <strong style="color:var(--ink)">${U.esc(w.out)}</strong></p>
      ${w.tasks.map(t => `<div class="task" data-t="${t.id}"><input type="checkbox" id="pl-${t.id}"${st[t.id] ? ' checked' : ''}>
        <div><label for="pl-${t.id}">${U.esc(t.t)}</label>${t.d || t.l ? `<small class="mut">${t.d ? U.esc(t.d) : ''}${t.l ? ` <a href="${t.l}">Xem mục →</a>` : ''}</small>` : ''}</div></div>`).join('')}
      </div></div>`).join('');
    box.addEventListener('change', e => {
      const c = e.target; if (!c.id || !c.id.startsWith('pl-')) return;
      const id = c.id.slice(3);
      if (c.checked) st[id] = 1; else delete st[id];
      save(st); update();
    });
    $('plan-reset').addEventListener('click', () => {
      if (!confirm('Xoá toàn bộ đánh dấu tiến độ?')) return;
      st = {}; save(st);
      box.querySelectorAll('input[type=checkbox]').forEach(c => { c.checked = false; });
      update();
    });
    update();
  }

  function init() {
    const sel = $('faq-c');
    Object.keys(D.chapters).forEach(c => { const o = document.createElement('option'); o.value = c; o.textContent = D.chapters[c]; sel.append(o); });
    let tm = 0;
    $('faq-q').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => renderFaq(), 120); });
    sel.addEventListener('change', () => renderFaq());
    renderFaq(); quick(); quiz(); plan();
  }

  window.HOIDAP = { init, search, norm, render: renderFaq, quizTab: c => quizTab(c) };
})();
