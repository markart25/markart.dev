// home.js — the home page: seven sections, one on screen at a time.
//
// Sections are made of steps. Projects and research have one that shows them
// all, on a wheel, and then a step for every row in their list; the others are
// one step each. Scrolling, the arrow keys and
// swipes go through all of them in order, and the dust forms the shape of the
// step you are on. On small screens the page simply scrolls, and the shape
// belongs to the section you have reached.
//
// Adding a project is adding its row and its .pv in index.html: everything here
// is read from the markup. The shape comes from dust/shapes.js by its path.

(() => {
  const { Desk, Dust } = window, root = document.documentElement;
  const main = document.querySelector('main.home');
  if (!main) return;
  const calm = Desk.reduceMotion, bar = document.getElementById('bar');
  const sections = [...main.querySelectorAll('.ws')], ids = sections.map((s) => s.id);
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';
  const num = (n) => n.toLocaleString('en-GB'), plural = (n, one) => `${num(n)} ${one}${n === 1 ? '' : 's'}`;
  const date = (day, how) => new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...how });
  const set = (id, text) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
  const plain = (e) => !(e.ctrlKey || e.metaKey || e.shiftKey); // a click that doesn't ask for a new tab or window

  let steps = [], cur = -1;
  let hover = 0, over = null, back = ''; // what is pointed at that the dust has turned into, and what it was before (see become)
  const forget = () => { clearTimeout(hover); over = null; back = ''; };
  // The first section's words can be up before this file (home.css): they stay, instead of fading out and in again.
  // Not asked of the browser: it says that it has painted some frames after it did
  let early = !Desk.arriveAt;
  const last = {}; // section → the step you were on there
  function listSteps() {
    const was = steps[cur];
    steps = sections.flatMap((section) => {
      const rows = [...section.querySelectorAll('.prow')].filter((row) => row.href || Dust.ok); // the first row is all of them, in the dust
      if (rows.length) return rows.map((row) => ({ section, row, shape: row.href ? new URL(row.href).pathname : section.id }));
      return { section, get shape() { return section.id === 'home' ? Desk.homeShape || 'hello' : section.id; } };
    });
    if (was) cur = steps.findIndex((s) => s.shape === was.shape);
  }
  listSteps();
  // the step to show in a section: the one asked for, the one you were on there, or its first
  function stepIn(id, shape) {
    const own = steps.filter((s) => s.section.id === id);
    return steps.indexOf(own.find((s) => s.shape === shape) || own.find((s) => s.shape === last[id]) || own[0]);
  }
  const side = (section, which) => { const e = section.querySelector(`:scope > .side-${which} > .in`); return e?.offsetWidth ? e : null; };

  /* ------------------------------------------------------------------
     Showing a step
     ------------------------------------------------------------------ */
  function rise(box) {
    if (calm.matches || !box) return;
    [...box.children].filter((c) => c.offsetHeight).forEach((c, i) => c.animate(
      [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }],
      { duration: 480, delay: 110 + Math.min(i, 9) * 45, easing: EASE, fill: 'backwards' }));
  }
  // which row of a list is chosen, and its details beside it
  function pick(step) {
    if (!step.row) return;
    const { section, row } = step, slug = row.dataset.slug;
    section.querySelectorAll('.prow').forEach((r) => {
      if (r === row) r.setAttribute('aria-current', 'true'); else r.removeAttribute('aria-current');
      r.classList.remove('is-on');
      r.tabIndex = r === row || !Desk.roomy() ? 0 : -1; // Tab goes from the chosen row on to its links; the arrows change the row
    });
    section.querySelectorAll('.pv').forEach((p) => p.classList.toggle('is-shown', p.dataset.slug === slug));
    const box = row.closest('.in');
    if (!Desk.roomy()) row.closest('ul').scrollTo({ left: row.offsetLeft - 20, behavior: calm.matches ? 'auto' : 'smooth' });
    else if (box.scrollHeight > box.clientHeight + 2) row.scrollIntoView({ block: 'nearest' });
  }
  function address(id, step, push) {
    const here = new URL(location.href);
    here.hash = '';
    if (push) here.pathname = '/'; // Forward may have put a page's address there that was still on its way
    if (id === ids[0]) here.searchParams.delete('ws'); else here.searchParams.set('ws', id);
    if (id !== 'about') here.searchParams.delete('tool'); // see stack.js
    const state = { ...history.state, item: step.row ? step.shape : undefined };
    try { // Safari throws after 100 of these in ten seconds: an arrow key held down can get there
      if (push && here.href !== location.href) history.pushState(state, '', here);
      else history.replaceState(state, '', here);
    } catch { /* the next step writes it */ }
  }

  function show(i, { push, focus, quiet } = {}) {
    i = Math.max(0, Math.min(steps.length - 1, i));
    forget();
    const step = steps[i], before = steps[cur], { section } = step, moved = before?.section !== section;
    const leaving = Desk.roomy() && moved && before?.section.contains(document.activeElement); // what has the keys is about to go
    if (i === cur && !quiet) { Dust.show(step.shape); return; }
    cur = i;
    last[section.id] = step.shape;
    point(null);
    pick(step);
    if (Desk.roomy()) {
      if (moved) {
        sections.forEach((s) => { s.classList.toggle('is-active', s === section); s.inert = s !== section; });
        ['l', 'r', 'b'].forEach((k) => { const b = side(section, k); if (b) { if (k !== 'l' || !step.row) b.scrollTop = 0; if (!early) rise(b); } });
        section.classList.remove('is-entering');
        void section.offsetWidth;
        section.classList.toggle('is-entering', !early);
        early = false;
        clearTimeout(show.e);
        show.e = setTimeout(() => section.classList.remove('is-entering'), 1800); // or it would play again when a page closes
        dispatchEvent(new CustomEvent('ws:switch', { detail: section.id })); // e.g. the graph's day popup closes
      } else section.querySelector('.side-r > .in').scrollTop = 0;
      main.dataset.at = section.id;
      if (!Desk.reading) address(section.id, step, push);
    }
    if (!moved) rise(section.querySelector('.pv.is-shown'));
    if (!Desk.reading) { Desk.markSection(section.id); document.body.dataset.ws = section.id; Dust.show(step.shape); }
    // the keys stay with what is shown: the row, so Tab goes on from there
    if (focus || leaving || (Desk.roomy() && document.activeElement?.matches('.prow'))) ((Desk.roomy() && step.row) || section).focus({ preventScroll: true });
    clearTimeout(show.t);
    show.t = setTimeout(() => { if (Desk.roomy() && !Desk.reading) [i + 1, i - 1].forEach((n) => steps[n] && Dust.warm(steps[n].shape)); Dust.settle(); }, 700);
  }

  // to a section, by name. `from` is the page you came from, `item` the project
  // or write-up you were on
  function showSection(id, how = {}) {
    toSection(id, how);
    const a = document.activeElement;
    if (!how.from || (a && a !== document.body && !a.closest('[inert]'))) return;
    // a page was closed: the keys go on from the link that opened it
    (document.querySelector(`#${id} a[href="${how.from}"]`) || document.getElementById(id)).focus({ preventScroll: true });
  }
  // Stacked, what stands above a section can still grow once you are there (the
  // activity numbers come late), and Safari doesn't make up for that by itself:
  // keep to the section until you move
  let held = null;
  for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) addEventListener(e, () => { held = null; }, { passive: true, capture: true });
  new ResizeObserver(() => {
    if (held && !Desk.roomy() && !Desk.reading && performance.now() < held.until) scrollTo({ top: held.y ?? held.el.offsetTop, behavior: 'instant' });
  }).observe(main);
  function toSection(id, { from, item, y, push, focus, now } = {}) {
    if (push) Desk.stay();
    const again = push && !from && !item && steps[cur]?.section.id === id; // asked for where you are already: its first step, with all of them
    const i = again ? steps.findIndex((s) => s.section.id === id) : stepIn(id, from || item), step = steps[i], { section, row } = step;
    if (Desk.roomy()) { show(i, { push, focus, quiet: true }); return; }
    pick(step);
    last[id] = step.shape;
    const back = typeof y === 'number'; // to where you were: that moves too if this page has only just come in
    held = (back ? cur >= 0 : id === ids[0]) ? null : { y, el: section, until: performance.now() + 6000 };
    scrollTo({ top: back ? y : id === ids[0] ? 0 : section.offsetTop, behavior: now || from || back || calm.matches ? 'instant' : 'smooth' });
    if (push) address(id, step, true);
    if (from || back || steps[cur]?.section === section) cur = -1; // a page had the dust and the bar, or another row of this list had: take them back
    spy();
    if (focus) section.focus({ preventScroll: true }); // or the next Tab scrolls back to where you were
    if (from && row) { row.classList.add('is-returned'); setTimeout(() => row.classList.remove('is-returned'), 1600); }
  }

  /* ------------------------------------------------------------------
     Where the dust goes
     ------------------------------------------------------------------ */
  const year = document.getElementById('year');
  Desk.homeRoom = () => {
    const section = (steps[cur] || steps[0]).section, top = bar.getBoundingClientRect().height;
    if (!Desk.roomy()) {
      // the gap above the words, measured: innerHeight grows when a phone's address bar slides away, the gap doesn't
      const y = section.getBoundingClientRect().top, tall = section.firstElementChild.getBoundingClientRect().top - y;
      // drawn a little longer than you see it, or the last piece of it stays behind
      return y + tall < -innerHeight * 0.6 || y > innerHeight ? null : { left: 14, top: y + top + 8, right: innerWidth - 14, bottom: y + tall };
    }
    const floor = (section.id === 'activity' ? side(section, 'b') : year.offsetHeight ? year : null)?.getBoundingClientRect().top ?? innerHeight;
    if (root.classList.contains('bare')) return { left: 40, top, right: innerWidth - 40, bottom: innerHeight - 20 };
    const l = side(section, 'l')?.getBoundingClientRect(), r = side(section, 'r')?.getBoundingClientRect();
    if (section.id === 'home' || section.id === 'contact') return { left: l?.left ?? 28, top: top + 6, right: (r?.left ?? innerWidth) - 26, bottom: (l?.top ?? floor) - 6 };
    return { left: (l ? l.right : Desk.wide()) + 22, top, right: r ? r.left - 22 : innerWidth - Desk.wide(), bottom: floor };
  };
  // the terminal takes more room once you use it, and the message box grows as you write: the dust keeps clear
  const growing = new ResizeObserver(() => Dust.settle());
  main.querySelectorAll('.ws-home .side-r, #mail-form').forEach((el) => growing.observe(el));
  Desk.homeQuiet = () => {
    if (root.classList.contains('bare')) return [];
    const { section } = steps[cur] || steps[0];
    return [side(section, 'l'), side(section, 'r'), section.id === 'activity' ? side(section, 'b') : year];
  };

  /* ------------------------------------------------------------------
     Scrolling, keys, swipes
     ------------------------------------------------------------------ */
  const busy = () => Desk.reading || Desk.overlayOpen();
  // on to the next one; stacked, only along the names in one section
  const step = (d) => { const to = steps[cur + d]; if (to && (Desk.roomy() || to.section === steps[cur].section)) show(cur + d); };
  // the box under the pointer that can still scroll this way
  function boxAt(el, dy) {
    for (let n = el; n && n !== main && n.nodeType === 1; n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 2 || !/auto|scroll/.test(getComputedStyle(n).overflowY)) continue;
      return dy > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 1;
    }
    return false;
  }
  // A trackpad goes on sending events for a second or two after the fingers have
  // left. That tail may run on down a list, but not into or past a section:
  // that takes a new push (after a pause, or growing again) or a wheel's notch.
  let sum = 0, lockUntil = 0, inBox = 0, lastWheel = 0, size = 0, tail = 0; // tail: 1 after a row, 2 after a section
  addEventListener('wheel', (e) => {
    if (!Desk.roomy() || busy() || e.defaultPrevented || e.ctrlKey) return;
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY, now = performance.now();
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    const pause = now - lastWheel, a = Math.abs(dy), notch = e.deltaMode === 1 || (a >= 100 && (pause > 40 || a === size));
    const push = notch || pause > 150 || a > size * 1.25 + 3;
    lastWheel = now;
    size = a;
    if (boxAt(e.target, dy)) { inBox = now; sum = 0; tail = 2; return; }
    if (now - inBox < 500 || now < lockUntil) return; // reading to the end of a box doesn't throw you onto the next step
    if (push && tail) { sum = 0; tail = 0; }
    const d = Math.sign(dy), was = steps[cur].section;
    if (tail === 2 || (tail && steps[cur + d]?.section !== was)) return;
    if (pause > 260 || d !== Math.sign(sum)) sum = 0;
    sum += dy;
    if (Math.abs(sum) < 36) return;
    step(d);
    sum = 0;
    const same = steps[cur].section === was;
    tail = same ? 1 : 2;
    lockUntil = now + (same ? 230 : notch ? 330 : 500);
  }, { passive: true });
  Dust.swipe((d) => { if (!busy()) step(d); });

  // the same swipe over the words, unless it is for a box that can still scroll that way
  let touch = null;
  main.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    touch = e.touches.length > 1 || e.target.closest('input, textarea, select, .snake-board, .cl-plot') ? null : { x: t.clientX, y: t.clientY, at: performance.now(), up: boxAt(e.target, -1), down: boxAt(e.target, 1), pv: e.target.closest('.pv') };
  }, { passive: true });
  main.addEventListener('touchend', (e) => {
    if (!touch || busy() || (!Desk.roomy() && (!touch.pv || root.classList.contains('zoomed')))) return;
    const dx = e.changedTouches[0].clientX - touch.x, dy = e.changedTouches[0].clientY - touch.y, across = Math.abs(dx) > Math.abs(dy);
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 60 && performance.now() - touch.at < 800 && (across || !(dy < 0 ? touch.down : touch.up))) {
      if (Desk.roomy()) step(-Math.sign(across ? dx : dy));
      else if (Math.abs(dx) > Math.abs(dy) * 2) { // stacked: sideways, to the next one in the same list
        const i = steps.findIndex((s) => s.row?.dataset.slug === touch.pv.dataset.slug), to = i - Math.sign(dx);
        if (steps[to]?.section === steps[i].section) choose(to);
      }
    }
    touch = null;
  }, { passive: true });

  let goal = 0, went = -1e3; // the section j or k is still scrolling to
  addEventListener('keydown', (e) => {
    if (busy() || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select, [contenteditable]')) return;
    const k = Desk.keyOf(e), go = (i) => { e.preventDefault(); show(i, { focus: true }); };
    if (/^[1-7]$/.test(k)) { e.preventDefault(); showSection(ids[k - 1], { push: true, focus: true }); return; }
    if (k === 'Enter' && steps[cur].row?.href && !e.target.closest('a, button')) { e.preventDefault(); Desk.visit(steps[cur].row.href); return; }
    if (!Desk.roomy()) { // the page itself scrolls: j and k go by section, the arrows along its row of names
      const d = { j: 1, ArrowRight: 1, k: -1, ArrowLeft: -1 }[k], to = steps[cur + d], here = performance.now() - went < 700 ? goal : ids.indexOf(steps[cur].section.id);
      if (k.length > 1) { if (to?.section === steps[cur].section) { e.preventDefault(); if (e.target.matches('.prow')) to.row.focus({ preventScroll: true }); to.row.click(); } }
      else if (ids[here + d]) { goal = here + d; went = performance.now(); showSection(ids[goal], { focus: true }); }
      return;
    }
    if (k === ' ' && e.target.closest('button, summary')) return;
    const box = document.activeElement?.closest?.('.in');
    const down = k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey), up = k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey);
    if ((down || up) && box === document.activeElement && boxAt(box, down ? 1 : -1)) return; // a box that has the focus scrolls first
    if (down || k === 'ArrowRight' || k === 'j') go(cur + 1);
    else if (up || k === 'ArrowLeft' || k === 'k') go(cur - 1);
    else if (k === 'Home') go(0);
    else if (k === 'End') go(steps.length - 1);
  });

  // small screens: a list you can see before its section counts as reached
  const choose = (i) => { const { section, shape } = steps[i]; if (section === steps[cur].section) { show(i); address(section.id, steps[i]); } else { pick(steps[i]); last[section.id] = shape; rise(section.querySelector('.pv.is-shown')); } };
  main.addEventListener('click', (e) => {
    const row = plain(e) && e.target.closest('.prow');
    if (!row || row.hasAttribute('aria-current')) return; // the chosen one opens its page (desk.js)
    if (!(mouse && Desk.roomy()) && !Desk.noPointer(e)) e.preventDefault(); // a finger's first tap only chooses. A mouse has seen what it is, and Enter or a screen reader wouldn't say what a first press shows
    choose(steps.findIndex((s) => s.row === row));
  });
  // Point at a name and it is chosen. The mouse itself has to move there: the wheel and the arrow keys take
  // the names along under one at rest. And it stays a moment, so that one on its way to the links on the right doesn't
  let mouse = null, still = [0, 0], aim = 0, aimed = null; // mouse: where it is, null after a finger. still: where it was at the last wheel or key
  main.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    mouse = [e.clientX, e.clientY];
    const row = Desk.roomy() && !e.buttons && Math.hypot(mouse[0] - still[0], mouse[1] - still[1]) > 6 ? e.target.closest('.prow') : null;
    if (row === aimed) return;
    aimed = row;
    clearTimeout(aim);
    if (row) aim = setTimeout(() => { if (!busy()) show(steps.findIndex((s) => s.row === row)); }, 70);
  }, { passive: true });
  main.addEventListener('pointerleave', () => { clearTimeout(aim); aimed = null; });
  addEventListener('pointerdown', (e) => { mouse = e.pointerType === 'mouse' ? [e.clientX, e.clientY] : null; }, { passive: true, capture: true });
  for (const by of ['wheel', 'keydown']) addEventListener(by, () => { still = mouse || still; clearTimeout(aim); aimed = null; }, { passive: true, capture: true });
  main.querySelectorAll('.prow').forEach((r) => r.addEventListener('focus', () => { if (Desk.roomy() && r.matches(':focus-visible')) show(steps.findIndex((s) => s.row === r)); }));
  // "play it": the command it names, typed into the terminal
  main.querySelectorAll('[data-type]').forEach((a) => a.addEventListener('click', (e) => { if (!plain(e)) return; e.preventDefault(); Desk.toType = a.dataset.type; Desk.typeIn?.(); }));
  // rest on a name in the timeline and it says what it is
  main.querySelectorAll('.tl-list a').forEach((a) => { a.title = main.querySelector(`.plist .prow[href="${a.getAttribute('href')}"] .pr-desc`)?.textContent || ''; });
  // the keys named under the buttons work with the mouse too
  main.querySelector('.hello-hint').addEventListener('click', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    ({ scroll: () => step(1), t: Desk.focusTerminal, '/': Desk.openLauncher, f: () => Desk.bare(true), '?': Desk.openKeys })[key]?.();
  });

  // small screens: the section you have scrolled to
  function spy() {
    if (Desk.roomy() || Desk.reading) return;
    let on = sections[0];
    const line = innerHeight * (root.classList.contains('no-dust') ? 0.45 : 0.72); // without the dust there is no gap above a section
    for (const s of sections) if (s.getBoundingClientRect().top < line) on = s;
    if (steps[cur]?.section === on) return;
    const i = stepIn(on.id);
    show(i);
    address(on.id, steps[i]);
    sections.forEach((s) => s.classList.toggle('is-active', s === on));
  }
  let waiting = 0;
  addEventListener('scroll', () => { waiting ||= requestAnimationFrame(() => { waiting = 0; spy(); }); }, { passive: true });

  /* ------------------------------------------------------------------
     Point at something and the dust becomes it: a page under Elsewhere, or
     what a line of the first section is about, until you point elsewhere
     ------------------------------------------------------------------ */
  // data-shape names what a line turns the dust into (dust/things.js, dust/marks.js). If there are several it goes
  // through them one after the other, and each word in the line can have its own
  const ew = main.querySelector('.ew'), POINTED = '.ew a, .ws-home [data-shape]', shapesOf = (el) => (el.dataset.shape || new URL(el.href).pathname).split(' ');
  function become(el, wait, tapped) { // null: what was there before
    if (el) back ||= Dust.info?.().asked || steps[cur].shape; // that may be something the terminal drew
    over = el;
    clearTimeout(hover);
    const list = el ? shapesOf(el) : [back || steps[cur].shape], { section } = steps[cur];
    let i = 0;
    const next = () => {
      if (Desk.reading || steps[cur].section !== section) return;
      Dust.show(list[i++ % list.length]);
      if (tapped) Dust.near(el); // on a phone the shape may be far up the page
      if (!el) back = '';
      else if (list.length > 1 && !calm.matches) { Dust.warm(list[i % list.length]); hover = setTimeout(next, 3600); }
    };
    if (wait) hover = setTimeout(next, wait); else next();
  }
  main.addEventListener('pointermove', (e) => { // not pointerover: that also comes when a list arrives under a pointer at rest
    if (e.pointerType !== 'mouse' || !Desk.roomy()) return;
    const el = e.target.closest(POINTED);
    if (el === over) return;
    if (el) become(el, 110);
    else if (!ew.contains(e.target)) become(null, 240); // in that list the gaps between the rows change nothing
  });
  for (const [on, wait] of [[main, 240], [ew, 500]]) on.addEventListener('pointerleave', (e) => { if (over && e.pointerType === 'mouse') become(null, wait); }); // a finger leaves after every tap
  main.addEventListener('keyup', (e) => { // the same with Tab; keyup, so the row you come back to from its page doesn't bring that page's shape along
    const el = e.key === 'Tab' && e.target.closest(POINTED);
    if (el && Desk.roomy()) become(el, 0);
  });
  main.addEventListener('focusout', (e) => { if (over?.contains(e.target)) become(null, 500); });
  // A finger taps the line. The same tap again, one anywhere else or a scroll lets go
  let tappedAt = 0;
  main.addEventListener('click', (e) => {
    if (Desk.roomy() && (e.pointerType ? e.pointerType !== 'touch' : !matchMedia('(hover: none)').matches)) return;
    const el = e.target.closest('.ws-home [data-shape]');
    if (!el || el === over || e.target.closest('a')) { if (over) become(null, 0); return; }
    tappedAt = scrollY;
    become(el, 0, true);
  });
  addEventListener('scroll', () => { if (over && !Desk.roomy() && Math.abs(scrollY - tappedAt) > 30) become(null, 0); }, { passive: true });
  main.querySelector('.ws-home .side-r')?.addEventListener('pointerover', () => ['rust', 'sine'].forEach(Dust.warm), { once: true }); // their files are loaded by the time you are on a line
  /* ------------------------------------------------------------------
     Pointing at the dust itself, and clicking it
     ------------------------------------------------------------------ */
  // Each thing in it stands for something on the page: elsewhere's nine small shapes for the rows of their pages, the
  // small ones on the wheel of projects and research for theirs, a big one there for the row that is chosen, a tower in
  // activity for that day's square. That answers when you point at it, and gets the click
  const rows = [...ew.children], all = () => steps[cur]?.row && !steps[cur].row.href; // all: the wheel is on
  const onDust = (e) => (Desk.roomy() || all()) && !Desk.reading && e.target.matches?.('#dust, html, body, main, .ws');
  function standsFor(e) {
    if (!onDust(e)) return null;
    const { section, row } = steps[cur];
    if (section.id === 'activity') return Desk.dayAt?.(e.clientX, e.clientY);
    const name = row || section.id === 'elsewhere' ? Dust.under(e.clientX, e.clientY) : null;
    if (all()) return name && section.querySelector(`a.prow[href="${name}"]`);
    return row ? name != null && row : rows.find((a, i) => name === `row-${i}`);
  }
  let there = null, press = [0, 0];
  const label = Object.assign(document.createElement('div'), { className: 'cl-tip cl-hover day-tip' }); // which day it is, or which project
  document.body.append(label);
  const what = main.querySelector('.pv-what'); // and in projects, under the numbers, what that one is
  function point(e) {
    const a = (e && standsFor(e)) || null, day = a?.dataset.date, one = a && all();
    main.classList.toggle('on-shape', !!a);
    if (a !== there) {
      there?.classList.remove('is-on');
      a?.classList.add('is-on');
      there = a;
      const open = main.querySelector('.is-picked')?.dataset.date; // the day whose popup is open
      Dust.hold(day || open ? [day || open] : one ? [a.getAttribute('href')] : a && !a.matches('.prow') ? [`row-${rows.indexOf(a)}`] : null);
      label.textContent = day ? a.title : one ? a.querySelector('.pr-name, .r-title').textContent : label.textContent;
      label.classList.toggle('on', !!(day || one));
      if (one) what.textContent = a.querySelector('.pr-desc')?.textContent || '';
      what.classList.toggle('on', !!one);
      if (a?.href) Desk.fetchPage(new URL(a.href).pathname).catch(() => {}); // usually there by the click, as with a link
    }
    if (!day && !one) return;
    const z = Desk.zoom(), wide = label.offsetWidth * z, right = e.clientX + 14 + wide > Desk.homeRoom().right; // no room there: to the left
    label.style.transform = `translate(${(right ? e.clientX - 14 - wide : e.clientX + 14) / z}px, ${(e.clientY - label.offsetHeight * z - 10) / z}px)`;
  }
  const moved = (e) => Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5;
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (!e.buttons || moved(e))) point(e.buttons ? null : e); });
  for (const [what, by] of [[window, 'ws:switch'], [document, 'page'], [root, 'pointerleave']]) what.addEventListener(by, () => point(null));
  addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY, e.pointerType]; });
  addEventListener('click', (e) => {
    if (!onDust(e) || moved(e)) return; // the end of a drag
    if (root.classList.contains('bare')) { Desk.bare(false); return; }
    const a = standsFor(e);
    point(null);
    a?.click?.();
    if (a?.dataset?.date && press[2] === 'mouse') point(e); // still over it, whether its popup came or went
  });

  /* ------------------------------------------------------------------
     A year of commits along the bottom, from /contributions.json
     ------------------------------------------------------------------ */
  Desk.file('/contributions.json').then(({ contributions: days, total }) => {
    if (!days?.length) throw new Error('no days');
    const top = Math.max(1, ...days.map((d) => d.count)), W = days.length;
    const bars = days.map((d, i) => { const h = d.count ? Math.max(1.5, Math.sqrt(d.count / top) * 36) : 1; return `<rect x="${i + 0.12}" y="${(36 - h).toFixed(1)}" width=".76" height="${h.toFixed(1)}"/>`; }).join('');
    const say = year.querySelector('.year-say'), sum = `${num(total?.lastYear ?? days.reduce((s, d) => s + d.count, 0))} GitHub contributions in the last 12 months`;
    year.querySelector('.year-bars').innerHTML = `<svg viewBox="0 0 ${W} 36" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`;
    say.textContent = sum;
    const svg = year.querySelector('svg');
    let on = null, day = null;
    svg.addEventListener('pointermove', (e) => {
      const b = svg.getBoundingClientRect(), i = Math.max(0, Math.min(W - 1, Math.floor((e.clientX - b.left) / b.width * W))), d = days[i];
      on?.classList.remove('hit');
      on = svg.children[i];
      day = d.date;
      on.classList.add('hit');
      say.style.setProperty('--at', `${((i + 0.5) / W * 100).toFixed(2)}%`);
      say.textContent = `${plural(d.count, 'contribution')}${i === W - 1 ? ' so far' : ''} on ${date(d.date, { year: 'numeric' })}`; // the last day has only begun
    });
    svg.addEventListener('pointerleave', () => { on?.classList.remove('hit'); day = null; say.textContent = sum; say.style.removeProperty('--at'); });
    year.addEventListener('click', () => {
      const picked = day;
      showSection('activity', { push: true });
      if (picked) setTimeout(() => { // and open the day you clicked
        const square = document.querySelector(`.contrib-cell[data-date="${picked}"]`);
        if (steps[cur].section.id !== 'activity' || Desk.reading) return;
        if (square?.offsetParent) square.click(); else Dust.hold?.([picked]); // the line graph has no squares
      }, 1100);
    });
    Dust.settle();
  }).catch(() => { year.hidden = true; Dust.settle(); });

  /* ------------------------------------------------------------------
     Counts come from the markup, so adding a project or a write-up is
     just adding its row: nothing else to keep in sync
     ------------------------------------------------------------------ */
  {
    const upstream = main.querySelectorAll('.plist-group ~ li .prow').length, built = main.querySelectorAll('.plist a.prow').length - upstream;
    const research = main.querySelectorAll('.ws-research a.prow').length;
    set('fetch-projects', `${built} built${upstream ? ` · ${plural(upstream, 'PR')} merged upstream` : ''}`);
    set('fetch-research', plural(research, 'write-up'));
    set('e-count', plural(main.querySelectorAll('.ew a').length, 'page'));
    if (window.__wall) set('e-wall-count', window.__wall.list.length);
    // Beside the wheel: how many there are, how many with a button to try them, how many made with a tool (its list is in the
    // about section). Pointing at one of these numbers lights them, and marks their rows
    const tools = JSON.parse(document.getElementById('stack-map').textContent);
    main.querySelectorAll('.pv-all [data-count]').forEach((li) => {
      const what = li.dataset.count, list = li.closest('.ws').querySelectorAll('a.prow');
      const has = { built: (a) => !a.closest('.plist-group ~ li'), upstream: (a) => a.closest('.plist-group ~ li'), demo: (a) => main.querySelector(`.pv .btn-ghost[href^="${a.getAttribute('href')}"]`) }[what] || ((a) => what.split(' ').some((tool) => tools[tool].some(([href]) => href === a.getAttribute('href'))));
      const own = [...list].filter(has);
      li.dataset.dust = own.map((a) => a.getAttribute('href')).join(' ');
      li.firstChild.textContent = own.length;
    });
    main.querySelectorAll('.pv-all [data-dust]').forEach((el) => {
      const mark = (e) => { point(null); if (e.pointerType === 'mouse') el.dataset.dust.split(' ').forEach((href) => el.closest('.ws').querySelector(`a.prow[href="${href}"]`)?.classList.toggle('is-on', e.type === 'pointerenter')); };
      for (const by of ['pointerenter', 'pointerleave']) el.addEventListener(by, mark);
    });
  }

  /* a side with more in it than fits fades out at the bottom until you are there */
  {
    const look = (b) => b.classList.toggle('is-cut', Desk.roomy() && b.scrollTop + b.clientHeight < b.scrollHeight - 6);
    let wait; // until things have finished sliding in, which counts as size
    const boxes = [...main.querySelectorAll('.side:not(.side-b) > .in')];
    const sizes = new ResizeObserver(() => { clearTimeout(wait); wait = setTimeout(() => boxes.forEach(look), 950); });
    boxes.forEach((b) => {
      b.addEventListener('scroll', () => look(b), { passive: true });
      sizes.observe(b);
      [...b.children].forEach((c) => sizes.observe(c));
    });
  }

  /* Projects: a sparkline on every row with a repo. One bar per week for the
     last 52 weeks, all rows on the same axis and the same scale, so a glance
     shows which projects are alive. From /stats.json. */
  Desk.stats().then((d) => {
    if (!d) return;
    const WEEKS = 52, DAY = 86400000, now = Date.now();
    const per = {}; let peak = 1;
    for (const [day, list] of Object.entries(d.commits.byDay)) {
      const w = WEEKS - 1 - Math.max(0, Math.floor((now - Date.parse(day + 'T12:00:00Z')) / (7 * DAY))); // today counts before noon too
      if (w < 0 || w >= WEEKS) continue;
      for (const [repo] of list) { const a = (per[repo] ||= new Array(WEEKS).fill(0)); a[w]++; if (a[w] > peak) peak = a[w]; }
    }
    document.querySelectorAll('.prow[data-repo]').forEach((a) => {
      const weeks = per[`markart25/${a.dataset.repo}`];
      if (!weeks) return;
      // square-root height: one commit is still visible next to a 40-commit week
      const bars = weeks.map((n, i) => { const h = Math.max(3, Math.sqrt(n / peak) * 12); return n ? `<rect x="${i * 1.5}" y="${(12 - h).toFixed(1)}" width="1.1" height="${h.toFixed(1)}"/>` : ''; }).join('');
      const span = document.createElement('span');
      span.className = 'pr-spark';
      span.title = `${plural(weeks.reduce((x, y) => x + y, 0), 'commit')} in the last 12 months, by week`;
      span.innerHTML = `<svg viewBox="0 0 ${WEEKS * 1.5} 12" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="11.75" x2="${WEEKS * 1.5}" y2="11.75"/>${bars}</svg>`;
      a.querySelector('.pr-name').after(span);
    });
  }).catch(() => {});

  /* Projects: the sort menu. The numbers are each project's GitHub repo in
     /stats.json (data-repo on the row). Projects with no public repo go
     last; the upstream/ rows are other people's repos and stay put. */
  {
    const sortSel = document.getElementById('plist-sort');
    const list = main.querySelector('.plist'), divider = list.querySelector('.plist-group');
    const mine = [...list.querySelectorAll('li:not(.for-dust, .plist-group, .plist-group ~ li)')];
    const row = (li) => li.querySelector('.prow');
    const tags = [...list.querySelectorAll('.pr-tag')];
    tags.forEach((t) => { t.dataset.tag = t.textContent; });
    const ago = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
    const kb = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
    const SHOW = {
      created: (r) => ago(r.created),
      pushed: (r) => ago(r.pushed),
      commits: (r) => plural(r.commits, 'commit'),
      stars: (r) => plural(r.stars, 'star'),
      bytes: (r) => `${kb(r.bytes)} of code`,
    };
    let byMouse = false;
    sortSel.addEventListener('pointerdown', () => { byMouse = true; });
    sortSel.addEventListener('keydown', () => { byMouse = false; });
    sortSel.addEventListener('change', async () => {
      const key = sortSel.value, stats = SHOW[key] && await Desk.stats();
      if (key !== sortSel.value) return; // chosen again while the numbers were on their way
      if (SHOW[key] && !stats) { sortSel.value = ''; Desk.notify({ app: 'projects', title: 'couldn’t sort them', body: 'the numbers didn’t load, try again in a moment' }); }
      const say = stats && SHOW[key]; // the number it is sorted by takes the graph's place
      const repos = new Map(stats?.repos.map((r) => [r.name, r])), repo = (li) => repos.get(row(li).dataset.repo);
      const val = (li) => { const r = repo(li); return !r ? null : key === 'created' || key === 'pushed' ? Date.parse(r[key]) : r[key] ?? 0; };
      let order = mine;
      if (key === 'name') order = [...mine].sort((a, b) => row(a).dataset.slug.localeCompare(row(b).dataset.slug));
      else if (say) order = [...mine].sort((a, b) => (val(a) === null) - (val(b) === null) || val(b) - val(a));
      list.classList.toggle('is-sorted', !!say);
      order.forEach((li) => list.insertBefore(li, divider));
      tags.forEach((t) => {
        const li = t.closest('li'), r = repo(li);
        if (!say) t.textContent = t.dataset.tag;
        else if (mine.includes(li)) t.textContent = r ? say(r) : row(li).dataset.repo ? 'not counted yet' : 'no public repo';
        else t.textContent = t.dataset.tag.split(' · ').pop().replace(' merged', ''); // PR #95: the chosen row has no room for more
      });
      listSteps(); // the scenes follow the list
      const on = !Desk.roomy() && steps.find((s) => s.row?.matches('.plist [aria-current]'));
      if (on) pick(on); // its name has moved along the row
      if (byMouse) sortSel.blur(); // so the arrow keys move through the list, not the menu
    });
    if (sortSel.value) sortSel.dispatchEvent(new Event('change', { bubbles: true })); // Firefox had put the last choice back already
  }

  // a line of tags breaks after a dot, never before one or inside a tag
  main.querySelectorAll('.pv-tags').forEach((p) => { const t = p.firstChild; if (t?.data) t.data = t.data.split(' · ').map((x) => x.replaceAll(' ', '\u00a0')).join('\u00a0· '); });
  // when each page last changed, after its tags
  Desk.file('/updated.json').then((updated) => {
    main.querySelectorAll('.pv-when[data-page]').forEach((el) => {
      const day = updated[el.dataset.page];
      if (!day) return;
      const old = !day.startsWith(new Date().getUTCFullYear());
      el.textContent = `\u00a0· ${`updated ${date(day, old && { year: 'numeric' })}`.replaceAll(' ', '\u00a0')}`; // the date stays in one piece
    });
  }).catch(() => {});

  // the solutions row counts the real files
  Desk.file('/solutions/index.json').then((rows) => { if (rows.length) set('e-solutions', rows.length); }).catch(() => {});

  const tickUp = () => {
    const up = Math.max(0, Date.now() - Date.UTC(2026, 10, 1));
    set('sys-uptime', `${Math.floor(up / 86_400_000)}d ${Math.floor(up % 86_400_000 / 3_600_000)}h ${Math.floor(up % 3_600_000 / 60_000)}m`);
  };
  tickUp();
  setInterval(tickUp, 1000); // so it changes together with the clock under it

  /* ------------------------------------------------------------------
     Starting, and changing between the two layouts
     ------------------------------------------------------------------ */
  sections.forEach((s) => { s.tabIndex = -1; });
  Desk.home = { show: showSection, get section() { return steps[cur]?.section.id; } };
  Desk.goWorkspace = (id) => showSection(id, { push: true, focus: true });

  // stacked, every list shows its details, also one you haven't been to
  const fillLists = () => steps.forEach((s) => { if (s.row && s.shape === (last[s.section.id] ??= s.shape)) pick(s); });
  const { section: at, from, y: left, push } = Desk.arriveAt || {}, again = performance.getEntriesByType('navigation')[0]?.type !== 'navigate';
  const start = at || Desk.sectionIn(new URL(location.href)) || ids[0];
  if (Desk.roomy()) showSection(start, { from, push, item: history.state?.item });
  else {
    const chosen = steps.find((s) => s.row && s.shape === history.state?.item);
    if (chosen) { last[chosen.section.id] = chosen.shape; pick(chosen); }
    fillLists();
    // reloaded: to where you were. The browser goes there too, but before the graph and the feed have made the page as long as it was
    const y = at ? left : again ? history.state?.y : null;
    if (at || typeof y === 'number' || (!again && start !== ids[0])) showSection(start, { from, y, push, now: !at });
    else spy();
  }
  document.addEventListener('layout-change', () => {
    const { section, shape } = steps[cur] || steps[0];
    sections.forEach((s) => { s.inert = Desk.roomy() && s !== section; });
    cur = -1;
    if (Desk.reading) return;
    if (Desk.roomy()) scrollTo(0, 0); else fillLists();
    showSection(section.id, { item: shape, now: true });
  });
  document.fonts.ready.then(() => Dust.settle());

  // a first visit gets one hello
  let seen = false;
  try { seen = localStorage.getItem('desk-welcomed') === '1'; localStorage.setItem('desk-welcomed', '1'); } catch {}
  let soon = 0, bye = null;
  const hello = () => (Desk.overlayOpen() ? soon = setTimeout(hello, 700) : bye = Desk.notify({ // not on top of an open search
    app: 'welcome to markart.dev',
    // one line on the first screen, or it lies over the words under it; the keys are named there already
    body: matchMedia('(pointer: coarse)').matches ? 'swipe to go on, tap a name to open it.' : `scroll to go on${Dust.ok ? ', drag a shape to turn it' : ''}${steps[cur]?.section.id === ids[0] ? '' : ', press ? for every shortcut'}.`,
    timeout: 9000,
  }));
  // once you have gone on it is old news, and it would lie over what you went to
  const done = () => { clearTimeout(soon); if (Desk.roomy()) bye?.(); };
  addEventListener('ws:switch', done);
  document.addEventListener('page', done);
  if (!seen && !Desk.arriveAt && Desk.roomy()) soon = setTimeout(hello, 2600);

  /* ------------------------------------------------------------------
     Since you were last here. The browser remembers when you last opened
     the site (localStorage, never sent anywhere). On the next visit, project
     rows with commits since then get a dot, other rows whose page
     changed an "updated" tag, and one notification sums it up. The comparison time is
     fixed for the whole tab session, so the marks survive moving around.
     Times are UK time, like the commit times in /stats.json.
     ------------------------------------------------------------------ */
  (async () => {
    const { since } = Desk;
    if (!since) { // first visit: nothing to compare with, but remember what was seen
      Desk.file('/updated.json').then(Desk.sawUpdated).catch(() => {});
      return;
    }
    let announce = false;
    try { announce = !sessionStorage.getItem('since-told'); sessionStorage.setItem('since-told', '1'); } catch {}
    const [sinceDay] = since.split(' ');
    const [stats, updated] = await Promise.all([Desk.stats(), Desk.file('/updated.json').catch(() => ({}))]);
    // commits count from the data the visitor last saw, not from the visit itself (see desk.js)
    const { sinceData: cut, seenUpdated: seen } = Desk, [cutDay] = cut.split(' ');
    const when = date(sinceDay, { weekday: 'short' });
    const fresh = {}; // repo → commits since the last visit
    if (stats) {
      for (const [day, list] of Object.entries(stats.commits.byDay)) {
        if (day < cutDay) continue;
        for (const [repo, , time] of list) if (`${day} ${time}` > cut) fresh[repo] = (fresh[repo] || 0) + 1;
      }
    }
    // a page is new if its date differs from the one this browser saw last time;
    // without that record, if it changed on a later day than the last visit
    const changed = (href) => updated[href] && (seen ? updated[href] !== seen[href] : updated[href] > sinceDay);
    Desk.sawUpdated(updated);
    const lines = [];
    let pages = 0;
    document.querySelectorAll('.plist a.prow').forEach((a) => {
      const n = a.dataset.repo ? fresh[`markart25/${a.dataset.repo}`] || 0 : 0;
      const page = changed(a.getAttribute('href'));
      if (!n && !page) return;
      if (page) pages++;
      const dot = document.createElement('i');
      dot.className = n ? 'pr-new' : 'pr-new is-page'; // a ring if only its page changed
      dot.title = [n ? plural(n, 'new commit') : '', page ? 'page updated' : ''].filter(Boolean).join(' · ') + ` since ${when}`;
      a.querySelector('.pr-name').appendChild(dot);
      if (n) main.querySelector(`.pv[data-slug="${a.dataset.slug}"] .pv-when`)?.after('\u00a0· ', Object.assign(document.createElement('span'), { className: 'pv-new', textContent: `${plural(n, 'new commit')} since ${when}`.replaceAll(' ', '\u00a0') }));
      if (n) lines.push([n, `${a.querySelector('.pr-name').textContent.trim()}: ${plural(n, 'new commit')}`]);
    });
    document.querySelectorAll('a.rrow[href]').forEach((a) => {
      if (!changed(a.getAttribute('href'))) return;
      pages++;
      const tag = document.createElement('span');
      tag.className = 'r-new';
      tag.textContent = 'updated';
      tag.title = `changed since ${when}`;
      a.querySelector('.r-title')?.after(tag);
    });
    if (!announce || (!lines.length && !pages)) return;
    lines.sort((a, b) => b[0] - a[0]);
    const body = [...lines.slice(0, 3).map((l) => l[1]), lines.length > 3 ? `and ${plural(lines.length - 3, 'more project')}` : '', pages ? `${plural(pages, 'page')} updated` : ''].filter(Boolean).join(' · ');
    setTimeout(() => { bye = Desk.notify({ app: `welcome back · since ${when}`, body, timeout: 9000 }); }, 1400);
  })();
})();
