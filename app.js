(function () {
  // ---------- theme ----------
  const root = document.documentElement;
  document.getElementById('themeBtn').addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    try { localStorage.setItem('theme', next); } catch (e) {}
  });

  // ---------- tabs via hash ----------
  const views = [...document.querySelectorAll('.view')];
  const tabs = [...document.querySelectorAll('.tabs a')];
  function viewFor(hash) {
    const id = (hash || '').replace('#', '');
    if (['summary', 'full', 'highlights', 'quiz'].includes(id)) return { view: id };
    if (/^t[1-8]$/.test(id)) return { view: 'full', anchor: id };
    return { view: 'summary' };
  }
  let current = null;
  function route() {
    const { view, anchor } = viewFor(location.hash);
    if (view !== current) {
      views.forEach(v => (v.hidden = v.dataset.view !== view));
      tabs.forEach(t => { if (t.dataset.tab === view) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
      current = view;
      if (!anchor) window.scrollTo(0, 0);
    }
    if (anchor) requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView());
  }
  window.addEventListener('hashchange', route);
  route();

  // ---------- table of contents highlight ----------
  const tocLinks = [...document.querySelectorAll('.toc a')];
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) tocLinks.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
    });
  }, { rootMargin: '-30% 0px -60% 0px' });
  document.querySelectorAll('.topic').forEach(s => io.observe(s));

  // ---------- quiz ----------
  const list = document.getElementById('quizList');
  const bar = document.getElementById('scoreBar');
  const filter = document.getElementById('topicFilter');
  const topicName = { 1: 'Classification', 2: 'Data Viz', 3: 'Intro AI', 4: 'Search', 5: 'AI (WTTC)', 6: 'ML', 7: 'Neural Net', 8: 'Ethics' };
  const all = window.QUIZ.map((q, i) => ({ ...q, id: i }));
  let order = all.slice();
  let answers = {};
  try { answers = JSON.parse(localStorage.getItem('quiz-answers') || '{}'); } catch (e) {}

  function save() { try { localStorage.setItem('quiz-answers', JSON.stringify(answers)); } catch (e) {} }
  function visible() {
    const t = +filter.value;
    return order.filter(q => !t || q.t === t);
  }
  function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }

  function render() {
    list.innerHTML = '';
    visible().forEach(q => {
      const li = el('li', 'q');
      const top = el('div', 'q-top');
      top.append(el('p', 'q-text', q.q), el('span', 'q-tag', topicName[q.t]));
      const opts = el('div', 'opts');
      // show options in a shuffled order so the right answer is not always in the same slot
      if (!q.perm) { q.perm = q.o.map((_, i) => i); for (let i = q.perm.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q.perm[i], q.perm[j]] = [q.perm[j], q.perm[i]]; } }
      q.perm.forEach((i, slot) => { const text = q.o[i];
        const b = el('button', 'opt');
        b.type = 'button';
        b.dataset.i = i;
        b.append(el('span', 'k', 'abcd'[slot]), el('span', null, text));
        b.addEventListener('click', () => { answers[q.id] = i; save(); paint(li, q); score(); });
        opts.append(b);
      });
      li.append(top, opts);
      list.append(li);
      paint(li, q);
    });
    score();
  }
  function paint(li, q) {
    const picked = answers[q.id];
    const buttons = li.querySelectorAll('.opt');
    li.querySelector('.explain')?.remove();
    if (picked == null) { buttons.forEach(b => { b.disabled = false; b.classList.remove('right', 'wrong'); }); return; }
    buttons.forEach(b => {
      const i = +b.dataset.i;
      b.disabled = true;
      b.classList.toggle('right', i === q.a);
      b.classList.toggle('wrong', i === picked && picked !== q.a);
    });
    const ex = el('p', 'explain');
    const verdict = el('b', null, picked === q.a ? 'ถูกต้อง ' : 'ยังไม่ใช่ ');
    ex.append(verdict, document.createTextNode(q.e));
    li.append(ex);
  }
  function score() {
    const qs = visible();
    const done = qs.filter(q => answers[q.id] != null);
    const right = done.filter(q => answers[q.id] === q.a).length;
    bar.innerHTML = '';
    const s = el('strong', null, `${right}/${qs.length}`);
    const label = el('span', null, `ทำไปแล้ว ${done.length} ข้อ`);
    const prog = el('div', 'progress'); const fill = el('i'); fill.style.width = (qs.length ? done.length / qs.length * 100 : 0) + '%'; prog.append(fill);
    bar.append(s, label, prog);
    const old = document.getElementById('quizResult'); if (old) old.remove();
    if (qs.length && done.length === qs.length) {
      const pct = Math.round(right / qs.length * 100);
      const r = el('div', 'result'); r.id = 'quizResult';
      r.append(el('strong', null, pct + '%'), el('p', 'muted', pct >= 80 ? `ได้ ${right} จาก ${qs.length} ข้อ พร้อมสอบแล้ว` : `ได้ ${right} จาก ${qs.length} ข้อ ลองกลับไปอ่านบทที่ผิดในหน้า "อ่านเต็ม" แล้วกดเริ่มใหม่`));
      list.after(r);
    }
  }
  filter.addEventListener('change', render);
  document.getElementById('shuffleBtn').addEventListener('click', () => {
    order = order.slice();
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    render();
  });
  document.getElementById('resetBtn').addEventListener('click', () => {
    visible().forEach(q => delete answers[q.id]); save(); render();
  });
  render();
})();
