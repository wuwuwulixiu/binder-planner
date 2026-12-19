/* Binder Planner — a cute, minimal binder planner for iPad + Apple Pencil.
   Everything is saved on the device (localStorage + IndexedDB). No account, no server. */
(() => {
  'use strict';

  // ---------------------------------------------------------------- helpers
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const ym = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const TAB_COLORS = ['#f3cfca', '#f9d9bf', '#f7e7a8', '#d3e3c8', '#cde3f1', '#ddd4f2'];
  const MILESTONES = [3, 7, 14, 21, 30, 50, 100, 200, 365];

  // ---------------------------------------------------------------- storage
  const store = {
    get(k, def) { try { const v = localStorage.getItem('bp:' + k); return v == null ? def : JSON.parse(v); } catch { return def; } },
    set(k, v) { localStorage.setItem('bp:' + k, JSON.stringify(v)); },
  };
  let tasks = store.get('tasks', {});        // { 'YYYY-MM-DD': [{id,text,done,time}] }
  let devotion = store.get('devotion', {});  // { 'YYYY-MM-DD': true }
  const settings = Object.assign({
    devotionName: 'Morning devotion',
    devotionTime: '06:30',
    weekStart: 0,          // 0 = Sunday, 1 = Monday
    alarmBefore: 10,       // minutes before a to-do
    notify: false,
    tool: 'pen', color: '#3d3540', size: 1,
    fingerDraw: false,
  }, store.get('settings', {}));
  let checks = store.get('checks', {});      // handwritten rows ticked: { 'YYYY-MM-DD': { slot: true } }
  const saveTasks = () => store.set('tasks', tasks);
  const saveChecks = () => store.set('checks', checks);
  const SLOTS = 10;
  function slotted(k) {
    const list = tasks[k] || [];
    const used = new Set(list.filter((x) => x.slot != null).map((x) => x.slot));
    let changed = false;
    for (const x of list) if (x.slot == null) { let i = 0; while (used.has(i)) i++; x.slot = i; used.add(i); changed = true; }
    if (changed) saveTasks();
    return list;
  }
  const saveDevotion = () => store.set('devotion', devotion);
  const saveSettings = () => store.set('settings', settings);

  const inkDB = (() => {
    let p;
    const db = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('binder-ink', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('pages');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    }));
    const tx = async (mode, fn) => {
      const d = await db();
      return new Promise((res, rej) => {
        const t = d.transaction('pages', mode);
        const out = fn(t.objectStore('pages'));
        t.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
        t.onerror = () => rej(t.error);
      });
    };
    return {
      get: (k) => tx('readonly', (s) => s.get(k)).then((v) => v || []),
      set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
      keys: () => tx('readonly', (s) => s.getAllKeys()),
      clear: () => tx('readwrite', (s) => s.clear()),
    };
  })();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // ---------------------------------------------------------------- devotion
  const devoDone = (k) => !!devotion[k];
  function streakEnding(d) {
    let n = 0;
    while (devoDone(ymd(d))) { n++; d = addDays(d, -1); }
    return n;
  }
  function currentStreak() {
    const t = today();
    return devoDone(ymd(t)) ? streakEnding(t) : streakEnding(addDays(t, -1));
  }
  function bestStreak() {
    const days = Object.keys(devotion).filter((k) => devotion[k]).sort();
    let best = 0, run = 0, prev = null;
    for (const k of days) {
      const d = parseYmd(k);
      run = prev && ymd(addDays(prev, 1)) === k ? run + 1 : 1;
      best = Math.max(best, run); prev = d;
    }
    return best;
  }
  function toggleDevotion(k) {
    if (devotion[k]) delete devotion[k]; else devotion[k] = true;
    saveDevotion();
    if (devotion[k]) {
      const s = streakEnding(parseYmd(k));
      if (MILESTONES.includes(s)) toast(`✿ ${s}-day devotion streak! So proud of you ✿`, true);
      else toast(['Good morning, sunshine ☀︎', 'Beautiful start ♡', 'Ticked! Have a lovely day ✿'][Math.floor(Math.random() * 3)]);
    }
    scheduleNotifications();
  }

  // ---------------------------------------------------------------- router
  let view = { type: 'day', key: ymd(today()) };
  function parseRoute() {
    const h = decodeURIComponent(location.hash.slice(1));
    let m;
    if ((m = h.match(/^y\/(\d{4})$/))) return { type: 'year', key: m[1] };
    if ((m = h.match(/^m\/(\d{4}-\d{2})$/))) return { type: 'month', key: m[1] };
    if ((m = h.match(/^d\/(\d{4}-\d{2}-\d{2})$/))) return { type: 'day', key: m[1] };
    return { type: 'day', key: ymd(today()) };
  }
  const inkKey = () => `p2-${view.type[0]}:${view.key}`; // p2 = full-screen page layout

  function render() {
    view = parseRoute();
    const c = $('#content');
    if (view.type === 'year') c.innerHTML = yearView(+view.key);
    else if (view.type === 'month') c.innerHTML = monthView(parseYmd(view.key + '-01'));
    else c.innerHTML = dayView(parseYmd(view.key));
    renderTabs();
    ink.load(inkKey());
    stickers.load(inkKey());
  }
  window.addEventListener('hashchange', render);

  // ---------------------------------------------------------------- tabs
  function renderTabs() {
    const y = view.type === 'year' ? +view.key : +view.key.slice(0, 4);
    const curM = view.type === 'year' ? -1 : +view.key.slice(5, 7) - 1;
    const isToday = view.type === 'day' && view.key === ymd(today());
    let h = `<a class="tab special ${view.type === 'year' ? 'active' : ''}" href="#y/${y}" style="background:#efe6dc">${y}</a>`;
    MONTHS.forEach((m, i) => {
      h += `<a class="tab ${curM === i ? 'active' : ''}" href="#m/${y}-${pad(i + 1)}" style="background:${TAB_COLORS[i % TAB_COLORS.length]}">${m.slice(0, 3)}</a>`;
    });
    h += `<a class="tab special ${isToday ? 'active' : ''}" href="#d/${ymd(today())}" style="background:#fff">today</a>`;
    $('#tabs').innerHTML = h;
  }

  // ---------------------------------------------------------------- views
  const dowHeaders = (short) => {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const name = WEEKDAYS[(i + settings.weekStart) % 7];
      out.push(short ? name[0] : name.slice(0, 3));
    }
    return out;
  };
  const firstCell = (y, m) => { const f = new Date(y, m, 1); return addDays(f, -((f.getDay() - settings.weekStart + 7) % 7)); };

  function yearView(y) {
    const t = ymd(today());
    let minis = '';
    for (let m = 0; m < 12; m++) {
      let days = dowHeaders(true).map((d) => `<span class="dw">${d}</span>`).join('');
      const start = firstCell(y, m);
      for (let i = 0; i < 42; i++) {
        const d = addDays(start, i);
        if (d.getMonth() !== m) { days += '<span></span>'; continue; }
        const k = ymd(d);
        const cls = [k === t && 'today', devoDone(k) && 'dev', (tasks[k] || []).length && 'has'].filter(Boolean).join(' ');
        days += `<a href="#d/${k}" class="${cls}"><span>${d.getDate()}</span></a>`;
      }
      minis += `<div class="mini"><a class="mini-title" href="#m/${y}-${pad(m + 1)}">${MONTHS[m]}</a><div class="mini-grid">${days}</div></div>`;
    }

    // devotion garden (heatmap for the year)
    const jan1 = new Date(y, 0, 1);
    let heat = '';
    const lead = (jan1.getDay() - settings.weekStart + 7) % 7;
    for (let i = 0; i < lead; i++) heat += '<span></span>';
    let count = 0;
    for (let d = jan1; d.getFullYear() === y; d = addDays(d, 1)) {
      const k = ymd(d);
      if (devoDone(k)) count++;
      const cls = [devoDone(k) && 'on', d > today() && 'future', k === t && 'today'].filter(Boolean).join(' ');
      heat += `<a href="#d/${k}" class="${cls}" aria-label="${k}"></a>`;
    }
    const best = bestStreak();
    const nextGoal = MILESTONES.find((n) => n > best);
    const badges = MILESTONES.filter((n) => best >= n).slice(-3).map((n) => `<span class="badge got">★ ${n} days</span>`).join('')
      + (nextGoal ? `<span class="badge">next: ${nextGoal} days</span>` : '');

    return `
      <header class="ph">
        <div><div class="kicker">my year at a glance</div><h1 class="title">${y}</h1></div>
        <div class="pager"><a href="#y/${y - 1}" aria-label="Previous year">‹</a><a href="#y/${y + 1}" aria-label="Next year">›</a></div>
        <span class="washi"></span>
      </header>
      <section class="year-grid">${minis}</section>
      <section class="year-bottom">
        <div class="card">
          <div class="garden-top">
            <h3>Devotion garden ✿</h3>
            <div class="stats"><span><b>${count}</b>mornings</span><span><b>${currentStreak()}</b>day streak</span><span><b>${best}</b>best</span></div>
            <div class="badges">${badges}</div>
          </div>
          <div class="heat">${heat}</div>
        </div>
        <div class="card"><h3>Goals for ${y} <span class="hint">write here ✎</span></h3><div class="lines"></div></div>
      </section>`;
  }

  function monthView(first) {
    const y = first.getFullYear(), m = first.getMonth();
    const t = ymd(today());
    const prev = new Date(y, m - 1, 1), next = new Date(y, m + 1, 1);
    let cells = dowHeaders(false).map((d) => `<div class="dw">${d}</div>`).join('');
    const start = firstCell(y, m);
    const weeks = Math.ceil(((first.getDay() - settings.weekStart + 7) % 7 + new Date(y, m + 1, 0).getDate()) / 7);
    for (let i = 0; i < weeks * 7; i++) {
      const d = addDays(start, i);
      const k = ymd(d);
      const list = tasks[k] || [];
      const shown = list.slice(0, 3).map((x) => `<span class="t ${x.done ? 'done' : ''}">${x.time ? esc(fmtTime(x.time)) + ' ' : ''}${esc(x.text)}</span>`).join('');
      const more = list.length > 3 ? `<span class="more">+${list.length - 3} more</span>` : '';
      cells += `<a href="#d/${k}" class="cell ${d.getMonth() !== m ? 'out' : ''} ${k === t ? 'today' : ''}">
        <span class="n"><span>${d.getDate()}</span>${devoDone(k) ? '<i class="flower" title="Devotion done">✿</i>' : ''}</span>${shown}${more}</a>`;
    }
    return `
      <header class="ph">
        <div><div class="kicker">monthly</div><h1 class="title">${MONTHS[m]} <a href="#y/${y}" style="color:var(--ink-soft);font-weight:500">${y}</a></h1></div>
        <div class="pager"><a href="#m/${ym(prev)}" aria-label="Previous month">‹</a><a href="#m/${ym(next)}" aria-label="Next month">›</a></div>
        <span class="washi" style="background:repeating-linear-gradient(90deg,var(--sage) 0 calc(1.3 * var(--u)),#e7f0e0 calc(1.3 * var(--u)) calc(2.6 * var(--u)))"></span>
      </header>
      <section class="month-wrap">
        <div class="month-grid">${cells}</div>
        <div class="month-side">
          <div class="card"><h3>This month's focus</h3><div class="lines"></div></div>
          <div class="card"><h3>Notes & doodles</h3><div class="dots"></div></div>
        </div>
      </section>`;
  }

  const fmtTime = (hhmm) => {
    if (!hhmm) return '';
    const [h, mi] = hhmm.split(':').map(Number);
    return `${((h + 11) % 12) + 1}:${pad(mi)}${h < 12 ? 'am' : 'pm'}`;
  };

  const ICON = {
    cal: '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
    del: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  };

  function dayView(d) {
    const k = ymd(d), t = ymd(today());
    const prev = addDays(d, -1), next = addDays(d, 1);
    const wkStart = addDays(d, -((d.getDay() - settings.weekStart + 7) % 7));
    let strip = '';
    for (let i = 0; i < 7; i++) {
      const x = addDays(wkStart, i), xk = ymd(x);
      strip += `<a href="#d/${xk}" class="${xk === k ? 'sel' : ''} ${xk === t ? 'today' : ''} ${devoDone(xk) ? 'dev' : ''}">${WEEKDAYS[x.getDay()].slice(0, 3)}<b>${x.getDate()}</b></a>`;
    }
    const list = tasks[k] || [];
    // Fixed checkbox rows: write on a row with the Pencil, or tap Aa to type (typed ones get reminders).
    const bySlot = {};
    for (const x of slotted(k)) bySlot[x.slot] = x;
    const nRows = Math.max(SLOTS, ...list.map((x) => x.slot + 1));
    const hand = checks[k] || {};
    let todos = '';
    for (let i = 0; i < nRows; i++) {
      const x = bySlot[i];
      todos += x ? `
      <li class="todo ${x.done ? 'done' : ''}" data-id="${x.id}">
        <input type="checkbox" ${x.done ? 'checked' : ''} aria-label="Done">
        <input class="txt" type="text" value="${esc(x.text)}" placeholder="type a to-do…" aria-label="To-do" enterkeyhint="done">
        <input class="time" type="time" value="${x.time || ''}" aria-label="Time">
        <button class="ic" data-act="cal" title="Add to Apple Calendar with a reminder">${ICON.cal}</button>
        <button class="ic" data-act="del" title="Delete">${ICON.del}</button>
      </li>` : `
      <li class="todo blank ${hand[i] ? 'done' : ''}" data-slot="${i}">
        <input type="checkbox" class="hand" ${hand[i] ? 'checked' : ''} aria-label="Done">
        <span class="line"></span>
        <button class="ic aa" data-act="type" title="Type a to-do on this line">Aa</button>
      </li>`;
    }

    let hours = '';
    for (let h = 6; h <= 22; h++) {
      const at = list.filter((x) => x.time && +x.time.slice(0, 2) === h)
        .map((x) => `<span class="${x.done ? 'done' : ''}">${esc(fmtTime(x.time))} ${esc(x.text)}</span>`).join('');
      hours += `<div class="hour"><span class="h">${fmtTime(pad(h) + ':00').replace(':00', '')}</span><div class="slot">${at}</div></div>`;
    }

    const done = devoDone(k);
    const streak = done ? streakEnding(d) : (k === t ? currentStreak() : 0);
    return `
      <header class="day-top">
        <div class="day-num">${d.getDate()}</div>
        <div class="day-title">
          <div class="kicker">${WEEKDAYS[d.getDay()].toLowerCase()}${k === t ? ' · today ♡' : ''}</div>
          <div class="crumbs"><a href="#m/${ym(d)}">${MONTHS[d.getMonth()]}</a><a href="#y/${d.getFullYear()}">${d.getFullYear()}</a></div>
        </div>
        <nav class="week-strip">${strip}</nav>
        <div class="pager"><a href="#d/${ymd(prev)}" aria-label="Previous day">‹</a><a href="#d/${ymd(next)}" aria-label="Next day">›</a></div>
        <span class="washi" style="background:repeating-linear-gradient(90deg,var(--lav) 0 calc(1.3 * var(--u)),#eee9f8 calc(1.3 * var(--u)) calc(2.6 * var(--u)))"></span>
      </header>
      <section class="day-grid">
        <div class="col">
          <div class="card devo ${done ? 'done' : ''}">
            <button class="devo-tick" id="devo-tick" aria-pressed="${done}" aria-label="Mark ${esc(settings.devotionName)} done">${ICON.check}</button>
            <div>
              <div class="lbl">${esc(settings.devotionName)}</div>
              <div class="sub">${done ? 'done today ✿ well done' : 'tap the circle when you’re done'}</div>
            </div>
            <div class="streak"><b>${streak}</b>day streak</div>
          </div>
          <div class="card todo-card">
            <h3>To do <span class="hint">write on a line, or tap Aa to type</span></h3>
            <ul class="todos" id="todos" style="--rows:${nRows}">${todos}</ul>
          </div>
          <div class="card notes-card"><h3>Notes <span class="hint">scribble away ✎</span></h3><div class="lines"></div></div>
        </div>
        <div class="col">
          <div class="card sched-card"><h3>Schedule</h3><div class="schedule">${hours}</div></div>
          <div class="card grat-card"><h3>Grateful for ♡</h3><div class="lines"></div></div>
        </div>
      </section>`;
  }

  // ---------------------------------------------------------------- day interactions
  const content = $('#content');
  const findTask = (li) => (tasks[view.key] || []).find((x) => x.id === li.dataset.id);
  function rerenderKeepScroll() {
    const st = ($('#todos') || {}).scrollTop || 0;
    $('#content').innerHTML = dayView(parseYmd(view.key));
    if ($('#todos')) $('#todos').scrollTop = st;
    ink.resize();
  }

  content.addEventListener('click', (e) => {
    if (e.target.closest('#devo-tick')) { toggleDevotion(view.key); rerenderKeepScroll(); return; }
    const btn = e.target.closest('.todo:not(.blank) .ic');
    if (btn) {
      const li = btn.closest('.todo'); const task = findTask(li);
      if (!task) return;
      if (btn.dataset.act === 'del') {
        tasks[view.key] = tasks[view.key].filter((x) => x !== task);
        if (!tasks[view.key].length) delete tasks[view.key];
        saveTasks(); rerenderKeepScroll(); scheduleNotifications();
      } else if (btn.dataset.act === 'cal') {
        addTaskToCalendar(view.key, task);
      }
    }
    const aa = e.target.closest('.todo.blank .aa');
    if (aa) {
      const slot = +aa.closest('.todo').dataset.slot;
      const task = { id: uid(), text: '', done: false, time: '', slot };
      (tasks[view.key] = tasks[view.key] || []).push(task);
      rerenderKeepScroll();
      const inp = $(`.todo[data-id="${task.id}"] .txt`); if (inp) inp.focus();
    }
  });
  content.addEventListener('change', (e) => {
    const li = e.target.closest('.todo');
    if (!li) return;
    if (li.classList.contains('blank') && e.target.type === 'checkbox') {
      const c = checks[view.key] = checks[view.key] || {};
      if (e.target.checked) c[li.dataset.slot] = true; else delete c[li.dataset.slot];
      if (!Object.keys(c).length) delete checks[view.key];
      saveChecks(); li.classList.toggle('done', e.target.checked); return;
    }
    const task = findTask(li); if (!task) return;
    if (e.target.type === 'checkbox') { task.done = e.target.checked; saveTasks(); rerenderKeepScroll(); }
    else if (e.target.classList.contains('time')) { task.time = e.target.value; sortDay(view.key); saveTasks(); rerenderKeepScroll(); scheduleNotifications(); }
    else if (e.target.classList.contains('txt')) {
      const v = e.target.value.trim();
      if (v) task.text = v; else tasks[view.key] = tasks[view.key].filter((x) => x !== task);
      saveTasks(); rerenderKeepScroll();
    }
  });
  content.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    if (e.target.id === 'new-todo') {
      const v = e.target.value.trim();
      if (!v) return;
      e.target.value = '';
      (tasks[view.key] = tasks[view.key] || []).push({ id: uid(), text: v, done: false, time: '' });
      saveTasks(); rerenderKeepScroll();
      const inp = $('#new-todo'); if (inp) inp.focus();
    } else if (e.target.classList.contains('txt')) e.target.blur();
  });
  // A typed row left empty goes back to being a handwriting line.
  content.addEventListener('focusout', (e) => {
    const li = e.target.classList && e.target.classList.contains('txt') && e.target.closest('.todo');
    if (li && !e.target.value.trim()) {
      const task = findTask(li);
      if (task) { tasks[view.key] = tasks[view.key].filter((x) => x !== task); if (!tasks[view.key].length) delete tasks[view.key]; saveTasks(); setTimeout(rerenderKeepScroll, 0); }
    }
    if (e.target.id === 'new-todo' && e.target.value.trim()) {
      (tasks[view.key] = tasks[view.key] || []).push({ id: uid(), text: e.target.value.trim(), done: false, time: '' });
      e.target.value = '';
      saveTasks(); setTimeout(rerenderKeepScroll, 0);
    }
  });
  function sortDay(k) {
    (tasks[k] || []).sort((a, b) => (a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0);
  }

  // ---------------------------------------------------------------- ink (Apple Pencil)
  const ink = (() => {
    const page = $('#page'), sheet = $('#sheet');
    const base = $('#ink-base'), live = $('#ink-live');
    const bctx = base.getContext('2d'), lctx = live.getContext('2d');
    let strokes = [], key = null, loadToken = 0;
    let undoStack = [], redoStack = [];
    let cur = null, W = 1, H = 1, M = 1, dpr = 1;
    let saveTimer = null;
    const SIZES = { pen: [0.0016, 0.0027, 0.0045], hl: [0.011, 0.018, 0.028] }; // relative to the page's shorter side
    const Q = 10000; // points are stored as integers: x relative to page width, y to page height

    function resize() {
      const w = sheet.clientWidth, h = sheet.clientHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      W = w; H = h; M = Math.min(w, h);
      for (const c of [base, live]) {
        c.style.width = w + 'px'; c.style.height = h + 'px';
        c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
      }
      redraw();
    }
    // Smooth, pressure-sensitive ink drawn as one filled outline (perfect-freehand).
    function outlinePath(pts) {
      const n = pts.length;
      if (n < 2) return null;
      const avg = (a, b) => (a + b) / 2;
      let d = `M${pts[0][0].toFixed(2)},${pts[0][1].toFixed(2)} Q`;
      for (let i = 0; i < n; i++) {
        const a = pts[i], b = pts[(i + 1) % n];
        d += `${a[0].toFixed(2)},${a[1].toFixed(2)} ${avg(a[0], b[0]).toFixed(2)},${avg(a[1], b[1]).toFixed(2)} `;
      }
      return new Path2D(d + 'Z');
    }
    function strokePath(s, done) {
      const tag = `${W}x${H}@${dpr}`;
      if (done && s._path && s._tag === tag) return s._path;
      const p = s.p, n = p.length / 3;
      const sx = W * dpr / Q, sy = H * dpr / Q;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push([p[i * 3] * sx, p[i * 3 + 1] * sy, p[i * 3 + 2] / 100]);
      if (n === 1) pts.push([pts[0][0] + 0.2, pts[0][1] + 0.2, pts[0][2]]);
      const size = s.w * M * dpr;
      // Fill gaps between far-apart samples with a Catmull-Rom curve, so fast strokes stay round and never crack.
      const step = Math.max(1.5, size * 0.35);
      const smooth = [pts[0]];
      for (let i = 1; i < pts.length; i++) {
        const p0 = pts[Math.max(0, i - 2)], p1 = pts[i - 1], p2 = pts[i], p3 = pts[Math.min(pts.length - 1, i + 1)];
        const k = Math.min(24, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step));
        for (let j = 1; j <= k; j++) {
          const t = j / k, t2 = t * t, t3 = t2 * t;
          const cr = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
          smooth.push(j === k ? p2 : [cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1]), p1[2] + (p2[2] - p1[2]) * t]);
        }
      }
      pts.length = 0; pts.push(...smooth);
      const opts = s.t === 'hl'
        ? { size: size, thinning: 0, smoothing: 0.6, streamline: 0.6, simulatePressure: false, last: done }
        : { size: size * 1.6, thinning: s.pr ? 0.42 : 0.35, smoothing: 0.5, streamline: 0.3, simulatePressure: !s.pr, last: done,
            easing: (t) => Math.sin((t * Math.PI) / 2),
            start: { taper: 0, cap: true }, end: { taper: 0, cap: true } };
      const path = outlinePath(window.PerfectFreehand.getStroke(pts, opts));
      if (done) Object.defineProperties(s, { _path: { value: path, writable: true, configurable: true }, _tag: { value: tag, writable: true, configurable: true } });
      return path;
    }
    function drawStroke(ctx, s, live) {
      if (!s.p.length) return;
      const path = strokePath(s, !live);
      if (!path) return;
      ctx.save();
      ctx.fillStyle = s.c; ctx.strokeStyle = s.c;
      if (s.t === 'hl') { ctx.globalAlpha = 0.32; ctx.globalCompositeOperation = 'multiply'; }
      ctx.fill(path, 'nonzero');
      if (s.t !== 'hl') { ctx.lineWidth = 0.6 * dpr; ctx.lineJoin = 'round'; ctx.stroke(path); } // soft anti-aliased edge
      ctx.restore();
    }
    function redraw() {
      bctx.clearRect(0, 0, base.width, base.height);
      for (const s of strokes) drawStroke(bctx, s);
    }
    function drawLive() {
      lctx.clearRect(0, 0, live.width, live.height);
      if (cur) drawStroke(lctx, cur, true);
    }
    async function load(k) {
      flush();
      const token = ++loadToken;
      key = k; strokes = []; undoStack = []; redoStack = []; cur = null;
      resize(); updateButtons();
      const data = await inkDB.get(k).catch(() => []);
      if (token !== loadToken) return;
      strokes = data; resize();
    }
    function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 400); }
    function flush() {
      if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; if (key) inkDB.set(key, strokes).catch(() => toast('Could not save ink')); }
    }
    function commit(next) {
      undoStack.push(strokes); if (undoStack.length > 80) undoStack.shift();
      redoStack = []; strokes = next; redraw(); persist(); updateButtons();
    }
    function undo() { if (!undoStack.length) return; redoStack.push(strokes); strokes = undoStack.pop(); redraw(); persist(); updateButtons(); }
    function redo() { if (!redoStack.length) return; undoStack.push(strokes); strokes = redoStack.pop(); redraw(); persist(); updateButtons(); }
    function updateButtons() { $('#undo').disabled = !undoStack.length; $('#redo').disabled = !redoStack.length; }

    // --- pointer handling: Pencil always writes, fingers tap links instantly and scroll.
    const NO_INK = 'input, textarea, select, dialog, [data-noink]';
    const wantsInk = (e) => e.pointerType === 'pen' || (settings.fingerDraw && e.isPrimary);
    const point = (e) => {
      const r = sheet.getBoundingClientRect();
      let pr = e.pointerType === 'pen' ? (e.pressure || 0.5) : 0.5;
      // gently smooth Pencil pressure so the line width never jumps
      pr = lastPr == null ? pr : lastPr * 0.65 + pr * 0.35; lastPr = pr;
      return [Math.round((e.clientX - r.left) / W * Q), Math.round((e.clientY - r.top) / H * Q), Math.round(pr * 100)];
    };
    let rafPending = false, holdTimer = null, lastPr = null, lastEv = null, downTarget = null, downTime = 0, moved = 0, startPt = null, suppressClickUntil = 0, erasing = null;

    sheet.addEventListener('pointerdown', (e) => {
      if (!wantsInk(e) || e.target.closest(NO_INK)) return;
      e.preventDefault();
      try { sheet.setPointerCapture(e.pointerId); } catch {}
      downTarget = e.target.closest('a, button, .stk');
      downTime = performance.now(); moved = 0; lastPr = null; lastEv = null;
      const pt = point(e); startPt = pt;
      // Press and hold the Pencil on a sticker to pick it up.
      clearTimeout(holdTimer);
      const stk = e.target.closest('.stk');
      if (stk) holdTimer = setTimeout(() => {
        if ((cur || erasing) && moved < 60) {
          cur = null; erasing = null; drawLive(); downTarget = null;
          stickers.beginDrag(stk, lastEv || e);
        }
      }, 420);
      if (settings.tool === 'eraser') { erasing = { before: strokes, removed: false }; eraseAt(pt); return; }
      const t = settings.tool === 'hl' ? 'hl' : 'pen';
      cur = { t, c: settings.color, w: SIZES[t][settings.size], pr: e.pointerType === 'pen', p: pt.slice() };
      drawLive();
    });
    sheet.addEventListener('pointermove', (e) => {
      if (!cur && !erasing) return;
      if (cur || erasing) e.preventDefault();
      lastEv = e;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of (evs.length ? evs : [e])) {
        const pt = point(ev);
        moved = Math.max(moved, Math.hypot(pt[0] - startPt[0], pt[1] - startPt[1]));
        if (erasing) { eraseAt(pt); continue; }
        const L = cur.p.length;
        if (Math.hypot(pt[0] - cur.p[L - 3], pt[1] - cur.p[L - 2]) < 2) continue;
        cur.p.push(...pt);
      }
      if (cur && !rafPending) { rafPending = true; requestAnimationFrame(() => { rafPending = false; drawLive(); }); }
    });
    const end = () => {
      clearTimeout(holdTimer);
      if (!cur && !erasing) return;
      const quickTap = moved < 70 && performance.now() - downTime < 380;
      if (quickTap && downTarget) {
        // A quick Pencil tap acts like a finger tap: follow the link, press the button, or pick the sticker.
        cur = null; drawLive();
        if (erasing) { strokes = erasing.before; erasing = null; redraw(); }
        const el = downTarget; downTarget = null;
        if (el.classList.contains('stk')) stickers.select(el.dataset.id);
        else el.click();
        return;
      }
      suppressClickUntil = performance.now() + 450;
      if (erasing) {
        if (erasing.removed) { const next = strokes; strokes = erasing.before; commit(next); }
        erasing = null;
      } else {
        const s = cur; cur = null; drawLive();
        commit([...strokes, s]);
      }
    };
    sheet.addEventListener('pointerup', end);
    sheet.addEventListener('pointercancel', end);
    // Stop the page from scrolling under the Pencil (iOS reports touchType 'stylus').
    sheet.addEventListener('touchstart', (e) => {
      if (e.target.closest(NO_INK)) return;
      const stylus = [...e.touches].some((t) => t.touchType === 'stylus');
      if (stylus || settings.fingerDraw) e.preventDefault();
    }, { passive: false });
    sheet.addEventListener('touchmove', (e) => {
      if (e.target.closest(NO_INK)) return;
      const stylus = [...e.touches].some((t) => t.touchType === 'stylus');
      if (cur || erasing || stylus) e.preventDefault();
    }, { passive: false });
    document.addEventListener('click', (e) => {
      if (e.isTrusted && performance.now() < suppressClickUntil && sheet.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
    }, true);

    function eraseAt(pt) {
      const r = 130; // ~1.3% of the page
      const keep = strokes.filter((s) => {
        const p = s.p;
        for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i] - pt[0]) < r && Math.abs(p[i + 1] - pt[1]) < r) return false;
        return true;
      });
      if (keep.length !== strokes.length) { strokes = keep; erasing.removed = true; redraw(); }
    }

    new ResizeObserver(() => resize()).observe(sheet);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    return { load, resize, undo, redo, flush };
  })();

  // ---------------------------------------------------------------- stickers
  // Finger drags a sticker; the corner knob resizes and rotates; Pencil writes on top.
  const stickers = (() => {
    const layer = $('#stickers'), sheet = $('#sheet'), tray = $('#tray');
    const A = window.StickerArt;
    let items = [], key = null, token = 0, selected = null, saveT = null, drag = null;
    const SK = (k) => 'st:' + k;
    const find = (id) => items.find((x) => x.id === id);
    const elOf = (id) => layer.querySelector(`.stk[data-id="${id}"]`);
    const KNOB = '<svg viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v4.5h-4.5"/></svg>';

    async function load(k) {
      flush();
      const t = ++token;
      key = k; items = []; selected = null; paint();
      const data = await inkDB.get(SK(k)).catch(() => []);
      if (t !== token) return;
      items = data; paint();
    }
    function persist() { clearTimeout(saveT); saveT = setTimeout(flush, 300); }
    function flush() {
      if (!saveT) return;
      clearTimeout(saveT); saveT = null;
      if (key) inkDB.set(SK(key), items).catch(() => toast('Could not save stickers'));
    }
    function place(el, x) {
      el.style.left = x.x * 100 + '%';
      el.style.top = x.y * 100 + '%';
      el.style.width = x.w + 'cqmin';
      if (x.kind === 'postit') el.style.fontSize = (x.w * 0.12).toFixed(2) + 'cqmin';
      el.style.transform = `translate(-50%, -50%) rotate(${x.r}deg)`;
    }
    function html(x) {
      const ctl = `<button class="stk-del" data-noink aria-label="Remove sticker">×</button><span class="stk-knob" data-noink aria-label="Resize or rotate">${KNOB}</span>`;
      const sel = x.id === selected ? ' sel' : '';
      if (x.kind === 'postit') {
        return `<div class="stk postit${sel}" data-id="${x.id}" style="background:${A.POSTITS[x.ref] || A.POSTITS[0]}"><span class="tape"></span><textarea data-noink placeholder="write…" aria-label="Sticky note">${esc(x.text || '')}</textarea>${ctl}</div>`;
      }
      return `<div class="stk ${x.kind}${sel}" data-id="${x.id}">${A.svg(x.kind, x.ref)}${ctl}</div>`;
    }
    function paint() {
      layer.innerHTML = items.map(html).join('');
      for (const x of items) place(elOf(x.id), x);
    }
    function select(id) {
      selected = id;
      $$('.stk', layer).forEach((el) => el.classList.toggle('sel', el.dataset.id === id));
    }
    function add(kind, ref) {
      const w = { postit: 20, washi: 30, label: 18, art: 11 }[kind];
      const x = { id: uid(), kind, ref, x: 0.5 + (Math.random() - 0.5) * 0.1, y: 0.45 + (Math.random() - 0.5) * 0.1, w, r: Math.round((Math.random() - 0.5) * (kind === 'postit' ? 8 : 14)), text: '' };
      items.push(x); selected = x.id; paint(); persist();
    }

    layer.addEventListener('pointerdown', (e) => {
      const el = e.target.closest('.stk'); if (!el) return;
      const knob = e.target.closest('.stk-knob');
      if (e.target.closest('.stk-del')) return;                  // handled by click
      if (e.target.closest('textarea')) { select(el.dataset.id); return; } // type / Scribble
      // Pencil writes over stickers, unless the sticker is picked (selected): then it moves it.
      if (e.pointerType === 'pen' && !knob && el.dataset.id !== selected) return;
      e.stopPropagation(); e.preventDefault();
      beginDrag(el, e, !!knob);
    });
    function beginDrag(el, e, knob = false) {
      const x = find(el.dataset.id); if (!x) return;
      // bring to front
      items = items.filter((i) => i !== x).concat(x); layer.appendChild(el);
      select(x.id);
      const r = sheet.getBoundingClientRect();
      const cx = r.left + x.x * r.width, cy = r.top + x.y * r.height;
      drag = { x, el, id: e.pointerId, knob, sx: e.clientX, sy: e.clientY, x0: x.x, y0: x.y, w0: x.w, r0: x.r, cx, cy,
        d0: Math.hypot(e.clientX - cx, e.clientY - cy) || 1, a0: Math.atan2(e.clientY - cy, e.clientX - cx), W: r.width, H: r.height };
      try { layer.setPointerCapture(e.pointerId); } catch {}
    }
    document.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const x = drag.x;
      if (drag.knob) {
        const d = Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy);
        const a = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
        x.w = Math.max(4, Math.min(95, drag.w0 * d / drag.d0));
        x.r = Math.round(drag.r0 + (a - drag.a0) * 180 / Math.PI);
      } else {
        x.x = Math.max(0, Math.min(1, drag.x0 + (e.clientX - drag.sx) / drag.W));
        x.y = Math.max(0, Math.min(1, drag.y0 + (e.clientY - drag.sy) / drag.H));
      }
      place(drag.el, x);
    });
    const endDrag = (e) => { if (drag && e.pointerId === drag.id) { drag = null; persist(); } };
    document.addEventListener('pointerup', endDrag);
    document.addEventListener('pointercancel', endDrag);
    layer.addEventListener('click', (e) => {
      const del = e.target.closest('.stk-del'); if (!del) return;
      const id = del.closest('.stk').dataset.id;
      items = items.filter((x) => x.id !== id); selected = null; paint(); persist();
    });
    layer.addEventListener('input', (e) => {
      const el = e.target.closest('.stk'); const x = el && find(el.dataset.id);
      if (x) { x.text = e.target.value; persist(); }
    });
    // Tap anywhere else to put the sticker down.
    sheet.addEventListener('pointerdown', (e) => { if (selected && !e.target.closest('.stk')) select(null); }, true);

    // --- the sticker drawer
    function buildTray() {
      const art = Object.keys(A.ART).map((k) => `<button data-kind="art" data-ref="${k}" aria-label="${k} sticker">${A.svg('art', k)}</button>`).join('');
      const labels = A.LABELS.map((l, i) => `<button data-kind="label" data-ref="${i}" aria-label="${esc(l[0])}">${A.svg('label', i)}</button>`).join('');
      const pis = A.POSTITS.map((c, i) => `<button data-kind="postit" data-ref="${i}" aria-label="Sticky note"><span class="pi" style="background:${c}"></span></button>`).join('');
      const washi = A.WASHI_SET.map((w, i) => `<button data-kind="washi" data-ref="${i}" aria-label="Washi tape">${A.svg('washi', i)}</button>`).join('');
      tray.innerHTML = `
        <h4>Stickers <span>tap one to stick it on ♡</span></h4><div class="tray-grid">${art}</div>
        <h4>Words</h4><div class="tray-grid wide">${labels}</div>
        <h4>Sticky notes <span>type or write on them</span></h4><div class="tray-grid">${pis}</div>
        <h4>Washi tape</h4><div class="tray-grid wide">${washi}</div>`;
    }
    function toggleTray(open) {
      if (open === undefined) open = tray.hidden;
      if (open && !tray.innerHTML) buildTray();
      tray.hidden = !open;
      $('#sticker-btn').setAttribute('aria-expanded', open);
      $('#sticker-btn').classList.toggle('on', open);
    }
    tray.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-kind]'); if (!b) return;
      const ref = b.dataset.kind === 'art' ? b.dataset.ref : +b.dataset.ref;
      add(b.dataset.kind, ref); toggleTray(false);
      toast('Drag it with your finger or Pencil · twist the corner knob to resize ✿');
    });
    document.addEventListener('pointerdown', (e) => {
      if (!tray.hidden && !e.target.closest('#tray, #sticker-btn')) toggleTray(false);
    }, true);
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    return { load, flush, toggleTray, select, beginDrag };
  })();

  // ---------------------------------------------------------------- toolbar
  const COLORS = ['#3d3540', '#c97b84', '#7f9e6f', '#6d8fb3', '#9b84c4', '#e0b44c'];
  function renderToolbar() {
    $$('.tool[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === settings.tool));
    $('#swatches').innerHTML = COLORS.map((c) => `<button class="sw ${settings.color === c ? 'on' : ''}" data-color="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('');
    $('#sizes').innerHTML = [0, 1, 2].map((i) => `<button class="sz ${settings.size === i ? 'on' : ''}" data-size="${i}" aria-label="Size ${i + 1}"><i style="width:${4 + i * 3}px;height:${4 + i * 3}px"></i></button>`).join('');
    $('#finger').setAttribute('aria-pressed', settings.fingerDraw);
  }
  $('#toolbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) settings.tool = b.dataset.tool;
    else if (b.dataset.color) { settings.color = b.dataset.color; if (settings.tool === 'eraser') settings.tool = 'pen'; }
    else if (b.dataset.size) settings.size = +b.dataset.size;
    else if (b.id === 'undo') return ink.undo();
    else if (b.id === 'redo') return ink.redo();
    else if (b.id === 'finger') { settings.fingerDraw = !settings.fingerDraw; toast(settings.fingerDraw ? 'Finger draws now ✎ (scroll is paused)' : 'Finger taps & scrolls · Pencil draws'); }
    else if (b.id === 'settings-btn') return openSettings();
    else if (b.id === 'sticker-btn') return stickers.toggleTray();
    saveSettings(); renderToolbar();
  });

  // ---------------------------------------------------------------- toast
  let toastTimer;
  function toast(msg, big) {
    const t = $('#toast');
    t.textContent = msg; t.classList.toggle('big', !!big); t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), big ? 3200 : 1900);
  }

  // ---------------------------------------------------------------- Apple Calendar (.ics)
  const icsEsc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  const icsLocal = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  const icsUTC = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  function makeICS(events) {
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Binder Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
    const stamp = icsUTC(new Date());
    for (const ev of events) {
      L.push('BEGIN:VEVENT', `UID:${ev.uid}@binder-planner`, `DTSTAMP:${stamp}`);
      if (ev.allDay) {
        const d = ev.start, n = addDays(d, 1);
        L.push(`DTSTART;VALUE=DATE:${ymd(d).replace(/-/g, '')}`, `DTEND;VALUE=DATE:${ymd(n).replace(/-/g, '')}`);
      } else {
        L.push(`DTSTART:${icsLocal(ev.start)}`, `DTEND:${icsLocal(new Date(ev.start.getTime() + (ev.minutes || 30) * 60000))}`);
      }
      L.push(`SUMMARY:${icsEsc(ev.title)}`);
      if (ev.notes) L.push(`DESCRIPTION:${icsEsc(ev.notes)}`);
      if (ev.rrule) L.push(`RRULE:${ev.rrule}`);
      if (ev.alarm != null) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsEsc(ev.title)}`, `TRIGGER:-PT${ev.alarm}M`, 'END:VALARM');
      L.push('END:VEVENT');
    }
    L.push('END:VCALENDAR');
    return L.join('\r\n') + '\r\n';
  }
  function openICS(filename, text) {
    // On iPad, Safari opens .ics files straight into the "Add to Calendar" sheet.
    const blob = new Blob([text], { type: 'text/calendar;charset=utf-8' });
    const file = typeof File === 'function' ? new File([blob], filename, { type: 'text/calendar' }) : null;
    const standalone = window.navigator.standalone || matchMedia('(display-mode: standalone)').matches;
    if (standalone && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: filename }).catch(() => {});
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }
  function taskEvent(k, task) {
    const d = parseYmd(k);
    if (task.time) { const [h, m] = task.time.split(':').map(Number); d.setHours(h, m); }
    return { uid: task.id, title: task.text, start: d, allDay: !task.time, alarm: task.time ? settings.alarmBefore : null, notes: 'From my binder planner ♡' };
  }
  function addTaskToCalendar(k, task) {
    openICS(`${task.text.slice(0, 30).replace(/[^\w\- ]+/g, '') || 'todo'}.ics`, makeICS([taskEvent(k, task)]));
    if (!task.time) toast('Tip: set a time to get a reminder alert');
  }
  function devotionEvent() {
    const [h, m] = settings.devotionTime.split(':').map(Number);
    const d = today(); d.setHours(h, m);
    return { uid: 'morning-devotion', title: settings.devotionName + ' ♡', start: d, minutes: 30, rrule: 'FREQ=DAILY', alarm: 0, notes: 'Open your planner and tick it off when you are done ✿' };
  }
  function exportUpcoming() {
    const t = ymd(today());
    const evs = [];
    for (const [k, list] of Object.entries(tasks)) if (k >= t) for (const x of list) if (!x.done) evs.push(taskEvent(k, x));
    if (!evs.length) return toast('No upcoming to-dos to send');
    openICS('planner-todos.ics', makeICS(evs));
  }

  // ---------------------------------------------------------------- notifications
  // Web apps on iPad can only show alerts while the app is open, so reliable
  // reminders go through Apple Calendar (above). These are a bonus while it's open.
  let timers = [];
  async function notify(title, body) {
    try {
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      if (reg) reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' });
      else new Notification(title, { body });
    } catch { toast(title); }
  }
  function scheduleNotifications() {
    timers.forEach(clearTimeout); timers = [];
    if (!settings.notify || !('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now(), k = ymd(today());
    const at = (hhmm, before) => { const [h, m] = hhmm.split(':').map(Number); const d = today(); d.setHours(h, m - before); return d.getTime(); };
    const later = (when, title, body) => { if (when > now && when - now < 864e5) timers.push(setTimeout(() => notify(title, body), when - now)); };
    if (!devoDone(k)) later(at(settings.devotionTime, 0), settings.devotionName + ' ♡', 'Good morning! Time for your devotion ✿');
    for (const x of tasks[k] || []) if (x.time && !x.done) later(at(x.time, settings.alarmBefore), x.text, `at ${fmtTime(x.time)}`);
  }

  // ---------------------------------------------------------------- settings dialog
  const dlg = $('#settings');
  function openSettings() {
    const notifSupported = 'Notification' in window;
    dlg.innerHTML = `
      <form method="dialog" class="dlg" data-noink>
        <button class="close" value="close" aria-label="Close">✕</button>
        <div class="kick">my little planner</div><h2>Settings</h2>
        <section>
          <h4>Morning devotion</h4>
          <label class="f">Name <input type="text" id="s-dname" value="${esc(settings.devotionName)}"></label>
          <label class="f">Reminder time <input type="time" id="s-dtime" value="${settings.devotionTime}"></label>
          <button type="button" class="btn" id="s-devo-cal">♡ Add daily reminder to Apple Calendar</button>
          <p class="note">Creates a repeating event every morning with an alert, so your iPad reminds you even when the planner is closed.</p>
        </section>
        <section>
          <h4>To-do reminders</h4>
          <label class="f">Alert me <select id="s-before">${[0, 5, 10, 15, 30, 60].map((m) => `<option value="${m}" ${settings.alarmBefore === m ? 'selected' : ''}>${m ? m + ' min before' : 'at the time'}</option>`).join('')}</select></label>
          <button type="button" class="btn" id="s-export">📅 Send upcoming to-dos to Apple Calendar</button>
          <p class="note">Each to-do also has its own calendar button. To-dos with a time get an alert; ones without a time become all-day events.</p>
          <label class="f">Pop-up alerts while the planner is open <input type="checkbox" id="s-notify" ${settings.notify ? 'checked' : ''} ${notifSupported ? '' : 'disabled'}></label>
          ${notifSupported ? '' : '<p class="note">Add the planner to your Home Screen to allow alerts.</p>'}
        </section>
        <section>
          <h4>Calendar</h4>
          <label class="f">Week starts on <select id="s-week"><option value="0" ${settings.weekStart === 0 ? 'selected' : ''}>Sunday</option><option value="1" ${settings.weekStart === 1 ? 'selected' : ''}>Monday</option></select></label>
        </section>
        <section>
          <h4>Backup</h4>
          <button type="button" class="btn ghost" id="s-backup">⇩ Save a backup</button>
          <label class="btn ghost" style="cursor:pointer">⇧ Restore backup<input type="file" id="s-restore" accept="application/json,.json" hidden></label>
          <p class="note">Your planner lives only on this iPad. Save a backup now and then (to Files or iCloud Drive) so you never lose a page.</p>
        </section>
      </form>`;
    dlg.showModal();
  }
  dlg.addEventListener('change', async (e) => {
    const id = e.target.id;
    if (id === 's-dname') settings.devotionName = e.target.value.trim() || 'Morning devotion';
    if (id === 's-dtime') settings.devotionTime = e.target.value || '06:30';
    if (id === 's-before') settings.alarmBefore = +e.target.value;
    if (id === 's-week') settings.weekStart = +e.target.value;
    if (id === 's-notify') {
      if (e.target.checked) {
        const p = await Notification.requestPermission();
        settings.notify = p === 'granted';
        e.target.checked = settings.notify;
        if (!settings.notify) toast('Alerts are blocked in Settings › Notifications');
      } else settings.notify = false;
    }
    if (id === 's-restore' && e.target.files[0]) return restore(e.target.files[0]);
    saveSettings(); scheduleNotifications();
    if (id === 's-week' || id === 's-dname') render();
  });
  dlg.addEventListener('click', (e) => {
    const id = e.target.closest('button') && e.target.closest('button').id;
    if (id === 's-devo-cal') openICS('morning-devotion.ics', makeICS([devotionEvent()]));
    if (id === 's-export') exportUpcoming();
    if (id === 's-backup') backup();
    if (e.target === dlg) dlg.close();
  });

  async function backup() {
    ink.flush();
    const keys = await inkDB.keys();
    const inkData = {};
    for (const k of keys) inkData[k] = await inkDB.get(k);
    stickers.flush();
    const data = { app: 'binder-planner', version: 1, savedAt: new Date().toISOString(), tasks, devotion, settings, checks, ink: inkData };
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
    const name = `planner-backup-${ymd(today())}.json`;
    const file = new File([blob], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] }).catch(() => {});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  }
  async function restore(file) {
    try {
      const data = JSON.parse(await file.text());
      if (data.app !== 'binder-planner') throw new Error('not a planner backup');
      tasks = data.tasks || {}; devotion = data.devotion || {}; checks = data.checks || {}; saveChecks(); Object.assign(settings, data.settings || {});
      saveTasks(); saveDevotion(); saveSettings();
      await inkDB.clear();
      for (const [k, v] of Object.entries(data.ink || {})) await inkDB.set(k, v);
      dlg.close(); renderToolbar(); render(); toast('Backup restored ✿');
    } catch (err) { toast('That file is not a planner backup'); }
  }

  // ---------------------------------------------------------------- boot
  renderToolbar();
  render();
  scheduleNotifications();
  // Roll over to the new day at midnight and refresh reminders.
  let lastDay = ymd(today());
  setInterval(() => { const k = ymd(today()); if (k !== lastDay) { lastDay = k; scheduleNotifications(); if (!location.hash) render(); else renderTabs(); } }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleNotifications(); });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  // small hook for automated tests
  window.__planner = { ink, stickers, makeICS, devotionEvent, streakEnding, get tasks() { return tasks; } };
})();
