// home.js — the home page: seven sections, one on screen at a time.
//
// Sections are made of steps. Projects and research have a step for every row
// in their list; the others are one step each. Scrolling, the arrow keys and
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
  const SHAPE = { home: 'hello', about: 'about', activity: 'activity', elsewhere: 'elsewhere', contact: 'contact' };
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';

  let steps = [], cur = -1;
  // On a slow line the first section's words were up before this file: they stay, instead of fading out and in again
  let early = !Desk.arriveAt && performance.getEntriesByName('first-contentful-paint').length > 0;
  const last = {}; // section → the step you were on there
  function listSteps() {
    const was = steps[cur];
    steps = sections.flatMap((section) => {
      const rows = [...section.querySelectorAll('.prow')];
      return rows.length ? rows.map((row) => ({ section, row, shape: new URL(row.href).pathname })) : [{ section, get shape() { return (section.id === 'home' && Desk.homeShape) || SHAPE[section.id]; } }];
    });
    if (was) cur = steps.findIndex((s) => s.shape === was.shape);
  }
  listSteps();
  const firstOf = (id) => steps.findIndex((s) => s.section.id === id);
  const side = (section, which) => { const e = section.querySelector(`:scope > .side-${which} > .in`); return e && e.offsetWidth ? e : null; };

  /* ------------------------------------------------------------------
     Showing a step
     ------------------------------------------------------------------ */
  function rise(box) {
    if (calm.matches || !box?.animate) return;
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
      r.tabIndex = r === row || !Desk.roomy() ? 0 : -1; // Tab goes from the chosen row on to its links; the arrows change the row
    });
    section.querySelectorAll('.pv').forEach((p) => p.classList.toggle('is-shown', p.dataset.slug === slug));
    const list = row.closest('.in');
    if (!Desk.roomy()) row.parentNode.parentNode.scrollTo?.({ left: row.offsetLeft - 20, behavior: calm.matches ? 'auto' : 'smooth' });
    else if (list && list.scrollHeight > list.clientHeight + 2) row.scrollIntoView({ block: 'nearest' });
  }
  function address(id, step, push) {
    const here = new URL(location.href);
    here.hash = '';
    if (push) here.pathname = '/'; // Forward may have put a page's address there that was still on its way
    if (id === ids[0]) here.searchParams.delete('ws'); else here.searchParams.set('ws', id);
    const state = { ...history.state, item: step.row ? step.shape : undefined };
    try { // Safari throws after 100 of these in ten seconds: an arrow key held down can get there
      if (push && here.href !== location.href) history.pushState(state, '', here);
      else history.replaceState(state, '', here);
    } catch { /* the next step writes it */ }
  }

  function show(i, { push, focus, quiet } = {}) {
    i = Math.max(0, Math.min(steps.length - 1, i));
    const step = steps[i], before = steps[cur], { section } = step, moved = before?.section !== section;
    const leaving = Desk.roomy() && moved && before?.section.contains(document.activeElement); // what has the keys is about to go
    if (i === cur && !quiet) { Dust.show(step.shape); return; }
    cur = i;
    last[section.id] = step.shape;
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
      } else { const r = section.querySelector('.side-r > .in'); if (r) { r.scrollTop = 0; rise(r.querySelector('.pv.is-shown')); } }
      main.dataset.at = section.id;
      if (!Desk.reading) address(section.id, step, push);
    } else if (step.row && !moved) rise(section.querySelector('.pv.is-shown'));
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
  if (window.ResizeObserver) new ResizeObserver(() => {
    if (held && !Desk.roomy() && !Desk.reading && performance.now() < held.until) scrollTo({ top: held.y ?? held.el.offsetTop, behavior: 'instant' });
  }).observe(main);
  function toSection(id, { from, item, y, push, focus, now } = {}) {
    if (push) Desk.stay();
    let i = steps.findIndex((s) => s.shape === (from || item) && s.section.id === id);
    if (i < 0) i = steps.findIndex((s) => s.section.id === id && s.shape === last[id]);
    if (i < 0) i = Math.max(0, firstOf(id));
    if (Desk.roomy()) { show(i, { push, focus, quiet: true }); return; }
    pick(steps[i]);
    last[id] = steps[i].shape;
    const top = typeof y === 'number' ? y : id === ids[0] ? 0 : steps[i].section.offsetTop;
    const back = typeof y === 'number'; // to where you were: that moves too if this page has only just come in
    held = (back ? cur >= 0 : id === ids[0]) ? null : { y, el: steps[i].section, until: performance.now() + 6000 };
    scrollTo({ top, behavior: now || from || typeof y === 'number' || calm.matches ? 'instant' : 'smooth' });
    if (push) address(id, steps[i], true);
    if (from || typeof y === 'number') cur = -1; // a page had the dust and the bar: take them back
    spy(true);
    if (focus) steps[i].section.focus({ preventScroll: true }); // or the next Tab scrolls back to where you were
    const { row } = steps[i];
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
    const floor = (section.id === 'activity' ? side(section, 'b') : year?.offsetHeight ? year : null)?.getBoundingClientRect().top ?? innerHeight;
    if (root.classList.contains('bare')) return { left: 40, top, right: innerWidth - 40, bottom: innerHeight - 20 };
    const l = side(section, 'l')?.getBoundingClientRect(), r = side(section, 'r')?.getBoundingClientRect();
    if (section.id === 'home' || section.id === 'contact') return { left: l?.left ?? 28, top: top + 6, right: (r?.left ?? innerWidth) - 26, bottom: (l?.top ?? floor) - 6 };
    return { left: l ? l.right + 22 : Desk.wide(), top, right: r ? r.left - 22 : innerWidth - Desk.wide(), bottom: floor };
  };
  // the terminal takes more room once you use it, so the name moves over
  const termSide = main.querySelector('.ws-home .side-r');
  if (termSide && window.ResizeObserver) new ResizeObserver(() => Dust.settle()).observe(termSide);
  Desk.homeQuiet = () => {
    if (root.classList.contains('bare')) return [];
    const { section } = steps[cur] || steps[0];
    return [side(section, 'l'), side(section, 'r'), section.id === 'activity' ? side(section, 'b') : year];
  };

  /* ------------------------------------------------------------------
     Scrolling, keys, swipes
     ------------------------------------------------------------------ */
  const busy = () => Desk.reading || Desk.overlayOpen();
  const step = (d, o) => { const to = cur + d; if (to >= 0 && to < steps.length) show(to, o); };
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
  Dust.swipe((d) => { if (!busy() && (Desk.roomy() || steps[cur]?.row)) { const to = steps[cur + d]; if (Desk.roomy() || to?.section === steps[cur].section) show(cur + d); } });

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
    const k = e.key, go = (i) => { e.preventDefault(); show(i, { focus: true }); };
    if (/^[1-7]$/.test(k)) { e.preventDefault(); showSection(ids[k - 1], { push: true, focus: true }); return; }
    if (k === 'Enter' && steps[cur].row && !e.target.closest('a, button')) { e.preventDefault(); Desk.visit(steps[cur].row.href); return; }
    if (!Desk.roomy()) { // the page itself scrolls: j and k go by section, the arrows along its row of names
      const d = { j: 1, ArrowRight: 1, k: -1, ArrowLeft: -1 }[k], to = steps[cur + d], here = performance.now() - went < 700 ? goal : ids.indexOf(steps[cur].section.id);
      if (k.length > 1) { if (to?.row && to.section === steps[cur].section) { e.preventDefault(); if (e.target.matches('.prow')) to.row.focus({ preventScroll: true }); to.row.click(); } }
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
  const choose = (i) => { const { section, shape } = steps[i]; if (section === steps[cur].section) show(i); else { pick(steps[i]); last[section.id] = shape; rise(section.querySelector('.pv.is-shown')); } };
  main.addEventListener('click', (e) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    const row = e.target.closest('.prow');
    if (!row) return;
    if (row.hasAttribute('aria-current')) return; // the chosen one opens its page (desk.js)
    e.preventDefault();
    choose(steps.findIndex((s) => s.row === row));
  });
  main.querySelectorAll('.prow').forEach((r) => r.addEventListener('focus', () => { if (Desk.roomy() && r.matches(':focus-visible')) show(steps.findIndex((s) => s.row === r)); }));
  document.querySelector('.bar-nav')?.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-ws]');
    if (!a || Desk.reading || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    showSection(a.dataset.ws, { push: true, focus: a.matches(':focus-visible') }); // by keyboard, the keys go along
  });
  main.querySelectorAll('[data-goto]').forEach((a) => a.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey) return; e.preventDefault(); showSection(a.dataset.goto, { push: true, focus: a.matches(':focus-visible') }); }));
  // "play it": the command it names, typed into the terminal
  main.querySelectorAll('[data-type]').forEach((a) => a.addEventListener('click', (e) => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); Desk.toType = a.dataset.type; Desk.typeIn?.(); }));
  // rest on a project's name and it says what it is
  main.querySelectorAll('.plist .prow, .tl-list a').forEach((a) => { a.title = main.querySelector(`.plist .prow[href="${a.getAttribute('href')}"] .pr-desc`)?.textContent || ''; });
  // the keys named under the buttons work with the mouse too
  main.querySelector('.hello-hint')?.addEventListener('click', (e) => {
    const key = e.target.closest('[data-key]')?.dataset.key;
    ({ scroll: () => step(1), t: Desk.focusTerminal, '/': Desk.openLauncher, '?': Desk.openKeys })[key]?.();
  });

  // small screens: the section you have scrolled to
  let waiting = 0;
  function spy(now) {
    if (Desk.roomy() || Desk.reading) return;
    const run = () => {
      waiting = 0;
      if (Desk.roomy() || Desk.reading) return; // the layout may have changed since the scroll that asked
      let on = sections[0];
      const line = innerHeight * (root.classList.contains('no-dust') ? 0.45 : 0.72); // without the dust there is no gap above a section
      for (const s of sections) if (s.getBoundingClientRect().top < line) on = s;
      if (steps[cur]?.section !== on) {
        const i = steps.findIndex((s) => s.section === on && (!last[on.id] || s.shape === last[on.id]));
        show(i);
        address(on.id, steps[i]);
        sections.forEach((s) => s.classList.toggle('is-active', s === on));
      }
    };
    if (now) run(); else if (!waiting) waiting = requestAnimationFrame(run);
  }
  addEventListener('scroll', () => spy(), { passive: true });
  addEventListener('hashchange', () => { const id = Desk.sectionIn(new URL(location.hash, location.origin)); if (id && !Desk.reading) showSection(id); });

  /* ------------------------------------------------------------------
     Elsewhere: point at a page and the dust becomes it
     ------------------------------------------------------------------ */
  let hover = 0, over = null;
  const ew = main.querySelector('.ew');
  ew?.addEventListener('pointermove', (e) => { // not pointerover: that also comes when the list arrives under a pointer at rest
    const a = e.target.closest('a');
    if (!a || a === over || e.pointerType !== 'mouse' || !Desk.roomy()) return;
    over = a;
    clearTimeout(hover);
    hover = setTimeout(() => { if (!Desk.reading) Dust.show(new URL(a.href).pathname); }, 110);
  });
  ew?.addEventListener('keyup', (e) => { // the same with Tab; keyup, so the row you come back to from its page doesn't bring that page's shape along
    const a = e.key === 'Tab' && e.target.closest('a');
    if (!a || Desk.reading || !Desk.roomy()) return;
    over = null;
    clearTimeout(hover);
    Dust.show(new URL(a.href).pathname);
  });
  for (const gone of ['pointerleave', 'focusout']) ew?.addEventListener(gone, () => {
    over = null;
    clearTimeout(hover);
    hover = setTimeout(() => { if (!Desk.reading && steps[cur].section.id === 'elsewhere') Dust.show('elsewhere'); }, 500);
  });

  // Contact: the message box grows as you write, and the dust keeps clear of it
  const form = document.getElementById('mail-form');
  if (form && window.ResizeObserver) new ResizeObserver(() => Dust.settle()).observe(form);

  /* ------------------------------------------------------------------
     A year of commits along the bottom, from /contributions.json
     ------------------------------------------------------------------ */
  if (year) Desk.file('/contributions.json').then(({ contributions: days, total }) => {
    if (!days?.length) throw new Error('no days');
    const top = Math.max(1, ...days.map((d) => d.count)), W = days.length;
    const bars = days.map((d, i) => { const h = d.count ? Math.max(1.5, Math.sqrt(d.count / top) * 36) : 1; return `<rect x="${i + 0.12}" y="${(36 - h).toFixed(1)}" width=".76" height="${h.toFixed(1)}"/>`; }).join('');
    const say = year.querySelector('.year-say'), sum = `${total?.lastYear ?? days.reduce((s, d) => s + d.count, 0)} GitHub contributions in the last 12 months`;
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
      say.textContent = `${d.count} contribution${d.count === 1 ? '' : 's'} on ${new Date(`${d.date}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })}`;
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
    const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    const upstream = main.querySelectorAll('.plist-group ~ li .prow').length, built = main.querySelectorAll('.plist .prow').length - upstream;
    const research = main.querySelectorAll('.ws-research .prow').length;
    set('fetch-projects', `${built} built${upstream ? ` · ${plural(upstream, 'PR')} merged upstream` : ''}`);
    set('fetch-research', plural(research, 'write-up'));
    set('e-count', plural(main.querySelectorAll('.ew a').length, 'page'));
    if (window.__wall) set('e-wall-count', window.__wall.list.length);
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
  (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)).then((d) => {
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
      const total = weeks.reduce((x, y) => x + y, 0);
      // square-root height: one commit is still visible next to a 40-commit week
      const bars = weeks.map((n, i) => (n ? `<rect x="${i * 1.5}" y="${(12 - Math.max(3, Math.sqrt(n / peak) * 12)).toFixed(1)}" width="1.1" height="${Math.max(3, Math.sqrt(n / peak) * 12).toFixed(1)}"/>` : '')).join('');
      const span = document.createElement('span');
      span.className = 'pr-spark';
      span.title = `${total} commit${total === 1 ? '' : 's'} in the last 12 months, by week`;
      span.innerHTML = `<svg viewBox="0 0 ${WEEKS * 1.5} 12" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="11.75" x2="${WEEKS * 1.5}" y2="11.75"/>${bars}</svg>`;
      a.querySelector('.pr-name').after(span);
    });
  }).catch(() => {});

  /* Projects: the sort menu. The numbers are each project's GitHub repo in
     /stats.json (data-repo on the row). Projects with no public repo go
     last; the upstream/ rows are other people's repos and stay put. */
  const sortSel = document.getElementById('plist-sort');
  if (sortSel) {
    const list = main.querySelector('.plist');
    const divider = list.querySelector('.plist-group');
    const built = [...list.children].filter((li) => li !== divider && !li.matches('.plist-group ~ li'));
    const row = (li) => li.querySelector('.prow');
    const tags = [...list.querySelectorAll('.pr-tag')];
    tags.forEach((t) => { t.dataset.tag = t.textContent; });
    const ago = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
    const kb = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
    const SHOW = {
      created: (r) => ago(r.created),
      pushed: (r) => ago(r.pushed),
      commits: (r) => `${r.commits} commit${r.commits === 1 ? '' : 's'}`,
      stars: (r) => `${r.stars} star${r.stars === 1 ? '' : 's'}`,
      bytes: (r) => `${kb(r.bytes)} of code`,
    };
    let byMouse = false;
    sortSel.addEventListener('pointerdown', () => { byMouse = true; });
    sortSel.addEventListener('keydown', () => { byMouse = false; });
    sortSel.addEventListener('change', async () => {
      let key = sortSel.value;
      const byNumber = key && key !== 'name', stats = byNumber ? await (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)) : null;
      if (key !== sortSel.value) return; // chosen again while the numbers were on their way
      if (byNumber && !stats) { sortSel.value = key = ''; Desk.notify({ app: 'projects', title: 'couldn’t sort them', body: 'the numbers didn’t load, try again in a moment' }); }
      const repos = new Map((stats?.repos || []).map((r) => [r.name, r]));
      const repo = (li) => repos.get(row(li).dataset.repo);
      const val = (li) => { const r = repo(li); return !r ? null : key === 'created' || key === 'pushed' ? Date.parse(r[key]) : r[key] ?? 0; };
      let order = built;
      if (key === 'name') order = [...built].sort((a, b) => row(a).dataset.slug.localeCompare(row(b).dataset.slug));
      else if (key && stats) order = [...built].sort((a, b) => (val(a) === null) - (val(b) === null) || val(b) - val(a));
      list.classList.toggle('is-sorted', !!(SHOW[key] && stats)); // the number it is sorted by takes the graph's place
      order.forEach((li) => {
        list.insertBefore(li, divider);
        const tag = row(li).querySelector('.pr-tag'), r = repo(li);
        tag.textContent = SHOW[key] && stats ? (r ? SHOW[key](r) : row(li).dataset.repo ? 'not counted yet' : 'no public repo') : tag.dataset.tag;
      });
      tags.filter((t) => t.closest('.plist-group ~ li')).forEach((t) => { t.textContent = SHOW[key] && stats ? t.dataset.tag.split(' · ').pop().replace(' merged', '') : t.dataset.tag; }); // PR #95: the chosen row has no room for more
      listSteps(); // the scenes follow the list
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
      const at = new Date(`${day}T12:00:00Z`), old = at.getUTCFullYear() !== new Date().getUTCFullYear();
      el.textContent = `\u00a0· ${`updated ${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(old && { year: 'numeric' }), timeZone: 'UTC' })}`.replaceAll(' ', '\u00a0')}`; // the date stays in one piece
    });
  }).catch(() => {});

  // the solutions row counts the real files
  fetch('/solutions/index.json').then((r) => r.json()).then((rows) => {
    const el = document.getElementById('e-solutions');
    if (el && rows.length) el.textContent = rows.length;
  }).catch(() => {});

  const upEl = document.getElementById('sys-uptime');
  if (upEl) {
    const START = Date.UTC(2026, 10, 1);
    const tickUp = () => {
      const diff = Math.max(0, Date.now() - START);
      const up = `${Math.floor(diff / 86_400_000)}d ${Math.floor(diff % 86_400_000 / 3_600_000)}h ${Math.floor(diff % 3_600_000 / 60_000)}m`;
      if (upEl.textContent !== up) upEl.textContent = up;
    };
    tickUp();
    setInterval(tickUp, 1000); // so it changes together with the clock under it
  }

  /* ------------------------------------------------------------------
     Starting, and changing between the two layouts
     ------------------------------------------------------------------ */
  sections.forEach((s) => { s.tabIndex = -1; });
  Desk.home = { show: showSection, get section() { return steps[cur]?.section.id; } };
  Desk.goWorkspace = (id) => showSection(id, { push: true, focus: true });

  // stacked, every list shows its details, also one you haven't been to
  const fillLists = () => steps.forEach((s) => { if (s.row && !last[s.section.id]) { last[s.section.id] = s.shape; pick(s); } });
  const { section: at, from, y: at0 } = Desk.arriveAt || {}, again = performance.getEntriesByType('navigation')[0]?.type !== 'navigate';
  const start = at || Desk.sectionIn(new URL(location.href)) || ids[0];
  if (Desk.roomy()) showSection(start, { from, item: history.state?.item });
  else {
    sections.forEach((s) => s.classList.add('is-active'));
    fillLists();
    if (Desk.arriveAt) showSection(start, { from, y: at0 });
    else if (again && history.scrollRestoration === 'manual' && typeof history.state?.y === 'number') {
      const { y } = history.state, back = () => scrollTo({ top: y, behavior: 'instant' });
      back();
      addEventListener('load', () => setTimeout(back, 0), { once: true });
    }
    else if (start !== ids[0] && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      const jump = () => document.getElementById(start).scrollIntoView({ block: 'start', behavior: 'instant' });
      jump();
      held = { el: document.getElementById(start), until: performance.now() + 6000 };
      addEventListener('load', () => setTimeout(jump, 0), { once: true }); // what loaded above it may have moved it
    }
    spy(true);
  }
  document.addEventListener('layout-change', () => {
    const { section, shape } = steps[cur] || steps[0];
    sections.forEach((s) => { s.inert = Desk.roomy() && s !== section; });
    cur = -1;
    if (Desk.reading) return;
    if (Desk.roomy()) scrollTo(0, 0); else fillLists();
    const stay = () => showSection(section.id, { item: shape, now: true });
    stay();
    if (Desk.roomy()) return;
    // what stands above it is still changing height: hold on to the place until
    // that is over, or until you move
    const hold = new AbortController(), letGo = () => hold.abort();
    for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'layout-change']) addEventListener(e, letGo, { signal: hold.signal, passive: true, capture: true });
    for (const t of [50, 250, 600]) setTimeout(() => { if (!hold.signal.aborted && !Desk.reading) stay(); if (t === 600) letGo(); }, t);
  });
  document.fonts?.ready.then(() => Dust.settle());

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
  if (!seen && !Desk.arriveAt && Desk.roomy()) {
    soon = setTimeout(hello, 2600);
    // once you have gone on it is old news, and it would lie over what you went to
    const done = () => { clearTimeout(soon); bye?.(); };
    addEventListener('ws:switch', done, { once: true });
    document.addEventListener('page', done, { once: true });
  }

  /* ------------------------------------------------------------------
     Since you were last here. The browser remembers when you last opened
     the site (localStorage, never sent anywhere). On the next visit, project
     rows with commits since then get a dot, other rows whose page
     changed an "updated" tag, and one notification sums it up. The comparison time is
     fixed for the whole tab session, so the marks survive moving around.
     Times are UK time, like the commit times in /stats.json.
     ------------------------------------------------------------------ */
  (async () => {
    const since = window.Desk?.since || '';
    if (!since) { // first visit: nothing to compare with, but remember what was seen
      Desk.file('/updated.json').then((u) => window.Desk?.sawUpdated?.(u)).catch(() => {});
      return;
    }
    let announce = false;
    try { announce = !sessionStorage.getItem('since-told'); sessionStorage.setItem('since-told', '1'); } catch {}
    const [sinceDay] = since.split(' ');
    // commits count from the data the visitor last saw, not from the visit itself (see desk.js)
    const cut = window.Desk?.sinceData || since, [cutDay] = cut.split(' ');
    const seen = window.Desk?.seenUpdated;
    const [stats, updated] = await Promise.all([
      (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)),
      Desk.file('/updated.json').catch(() => ({})),
    ]);
    const when = new Date(`${sinceDay}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
    const fresh = {}; // repo → commits since the last visit
    if (stats) {
      for (const [day, list] of Object.entries(stats.commits.byDay)) {
        if (day < cutDay) continue;
        for (const [repo, , time] of list) if (`${day} ${time}` > cut) fresh[repo] = (fresh[repo] || 0) + 1;
      }
    }
    // a page is new if its date differs from the one this browser saw last time;
    // without that record, if it changed on a later day than the last visit
    const changed = (href) => (updated[href] ? (seen ? updated[href] !== seen[href] : updated[href] > sinceDay) : false);
    window.Desk?.sawUpdated?.(updated);
    const lines = [];
    let pages = 0;
    document.querySelectorAll('.plist .prow').forEach((a) => {
      const n = a.dataset.repo ? fresh[`markart25/${a.dataset.repo}`] || 0 : 0;
      const page = changed(a.getAttribute('href'));
      if (!n && !page) return;
      if (page) pages++;
      const dot = document.createElement('i');
      dot.className = n ? 'pr-new' : 'pr-new is-page'; // a ring if only its page changed
      dot.title = [n ? `${n} new commit${n === 1 ? '' : 's'}` : '', page ? 'page updated' : ''].filter(Boolean).join(' · ') + ` since ${when}`;
      a.querySelector('.pr-name').appendChild(dot);
      if (n) main.querySelector(`.pv[data-slug="${a.dataset.slug}"] .pv-when`)?.after('\u00a0· ', Object.assign(document.createElement('span'), { className: 'pv-new', textContent: `${n} new commit${n === 1 ? '' : 's'} since ${when}`.replaceAll(' ', '\u00a0') }));
      if (n) lines.push([n, `${a.querySelector('.pr-name').textContent.trim()}: ${n} new commit${n === 1 ? '' : 's'}`]);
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
    const body = [...lines.slice(0, 3).map((l) => l[1]), lines.length > 3 ? `and ${lines.length - 3} more project${lines.length - 3 === 1 ? '' : 's'}` : '', pages ? `${pages} page${pages === 1 ? '' : 's'} updated` : ''].filter(Boolean).join('\n');
    setTimeout(() => window.Desk?.notify?.({ app: 'welcome back', title: `since ${when}`, body, timeout: 9000 }), 1400);
  })();
})();
