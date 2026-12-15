// workspaces.js — the home desktop.
//
// On big screens (html.desk-mode) the six <section class="ws"> are
// workspaces: one is visible at a time, tiled to the viewport, and
// scrolling / keys / the waybar switch between them — the current
// windows close and the next set pops open. On phones and small
// windows everything stacks and scrolls like a normal page.

(() => {
  const Desk = window.Desk;
  if (!Desk) return;

  const root = document.documentElement;
  const wss = [...document.querySelectorAll('.ws')];
  if (!wss.length) return;
  const ids = wss.map((w) => w.id);
  const ALIASES = { intro: 'home', stack: 'about', contributions: 'activity', resources: 'elsewhere', badges: 'contact' };
  // tall screens (portrait tablets, vertical monitors) stack instead: tiles get too thin
  const mq = matchMedia('(min-width: 821px) and (min-height: 560px) and (min-aspect-ratio: 4/5)');
  const reduce = Desk.reduceMotion;
  const HYPR = 'cubic-bezier(.05,.9,.1,1.05)';
  const EXIT = 'cubic-bezier(.55,0,1,.45)';

  let deskMode = false;
  let cur = 0;
  let busy = false;

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const windowsOf = (ws) => [...ws.querySelectorAll(':scope > .win')];
  const hashIndex = () => {
    // a bad escape (#%, a truncated share link) would throw and kill the desktop
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch {}
    h = ALIASES[h] || h;
    return ids.indexOf(h);
  };
  const overlayOpen = () => !!document.querySelector('.overlay.visible');
  const typing = (el) => el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]');

  /* ------------------------------------------------------------------
     Focus follows mouse (the focused window wears the animated border
     and its title shows in the bar)
     ------------------------------------------------------------------ */
  function focusWin(win) {
    if (!win) return;
    const ws = win.closest('.ws');
    ws?.querySelectorAll(':scope > .win.is-focused').forEach((w) => w !== win && w.classList.remove('is-focused'));
    win.classList.add('is-focused');
    Desk.setTitle(win.dataset.title || '');
  }
  document.querySelectorAll('.ws > .win').forEach((w) => {
    w.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && deskMode && !busy) focusWin(w); });
    w.addEventListener('focusin', () => focusWin(w));
  });

  /* ------------------------------------------------------------------
     Workspace switching
     ------------------------------------------------------------------ */
  function setActive(i) {
    cur = i;
    wss.forEach((w, j) => {
      const on = j === i;
      w.classList.toggle('is-active', on);
      w.inert = deskMode && !on;
    });
    Desk.markWorkspace(ids[i]);
    const focused = wss[i].querySelector(':scope > .win.is-focused') || windowsOf(wss[i])[0];
    focusWin(focused);
  }

  function enter(ws, animateIt, dir = 1) {
    ws.classList.remove('is-entering');
    void ws.offsetWidth;
    ws.classList.add('is-entering');
    clearTimeout(ws._enterT);
    ws._enterT = setTimeout(() => ws.classList.remove('is-entering'), 1800);

    if (ws.id === 'activity') {
      ws.querySelectorAll('[data-count-to]').forEach((el) => {
        if (typeof window.countUp === 'function' && !reduce.matches) window.countUp(el, Number(el.dataset.countTo));
      });
    }
    if (!animateIt) return;
    windowsOf(ws).forEach((w, k) => Desk.animate(w, [
      { opacity: 0, transform: `translateY(${dir * 42}px) scale(.92)` },
      { opacity: 1, transform: 'none' },
    ], { duration: 560, delay: 40 + k * 55, easing: HYPR, fill: 'backwards' }));
  }

  function nudge(dir) {
    if (reduce.matches) return;
    Desk.animate(wss[cur], [
      { transform: 'none' },
      { transform: `translateY(${-dir * 14}px)` },
      { transform: 'none' },
    ], { duration: 420, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'none' });
  }

  async function switchTo(i, { viaKey = false } = {}) {
    if (i < 0 || i >= wss.length) return;
    if (!deskMode) {
      wss[i].scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
      return;
    }
    // in the overview (o) the workspaces are laid out as tiles: leave it the
    // same way a click on a tile does, instead of animating windows underneath
    if (root.classList.contains('overview')) { Desk.overviewPick?.(i); return; }
    if (i === cur || busy) return;
    busy = true;
    const from = wss[cur];
    const to = wss[i];
    const dir = i > cur ? 1 : -1;
    Desk.markWorkspace(ids[i]);
    history.replaceState(null, '', `#${ids[i]}`);
    dispatchEvent(new CustomEvent('ws:switch', { detail: ids[i] })); // e.g. the graph's day popup closes

    if (reduce.matches) {
      setActive(i);
      enter(to, false);
      if (viaKey) to.focus({ preventScroll: true });
      busy = false;
      return;
    }

    // close the current windows (last one first, like Hyprland unmapping)
    from.classList.add('is-switching');
    const outs = windowsOf(from);
    const closing = outs.map((w, k) => Desk.animate(w, [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: `translateY(${-dir * 26}px) scale(.95)` },
    ], { duration: 210, delay: (outs.length - 1 - k) * 22, easing: EXIT }));

    await wait(150);
    // open the next workspace's windows
    to.classList.add('is-active');
    to.inert = false;
    cur = i;
    focusWin(to.querySelector(':scope > .win.is-focused') || windowsOf(to)[0]);
    enter(to, true, dir);

    await Promise.all(closing.map((a) => a.finished.catch(() => {})));
    from.classList.remove('is-active', 'is-switching');
    from.inert = true;
    closing.forEach((a) => a.cancel && a.cancel());
    if (viaKey) to.focus({ preventScroll: true });
    await wait(140);
    busy = false;
  }
  const next = (o) => switchTo(Math.min(wss.length - 1, cur + 1), o);
  const prev = (o) => switchTo(Math.max(0, cur - 1), o);

  /* ------------------------------------------------------------------
     Input: wheel / trackpad, keys, touch, bar, hash
     ------------------------------------------------------------------ */
  // Can `el` (or an ancestor inside the workspace) still scroll in direction dy?
  function canScroll(el, dy) {
    for (let n = el; n && n !== document.body && !n.classList?.contains('ws'); n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1) continue;
      const oy = getComputedStyle(n).overflowY;
      if (oy !== 'auto' && oy !== 'scroll') continue;
      if (dy > 0 && n.scrollTop + n.clientHeight < n.scrollHeight - 1) return true;
      if (dy < 0 && n.scrollTop > 0) return true;
    }
    return false;
  }

  let acc = 0, lastWheel = 0, locked = false, lockedAt = 0;
  addEventListener('wheel', (e) => {
    if (!deskMode || e.defaultPrevented || e.ctrlKey || overlayOpen()) return;
    if (root.classList.contains('overview')) { e.preventDefault(); return; }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    if (canScroll(e.target, dy)) return;
    e.preventDefault();

    const now = performance.now();
    if (locked) {
      // swallow the inertial tail of the gesture that just switched
      const quiet = now - lastWheel > 170;
      lastWheel = now;
      if (!(quiet && now - lockedAt > 420)) return;
      locked = false;
    }
    if (now - lastWheel > 260) acc = 0;
    lastWheel = now;
    acc += dy;
    if (Math.abs(acc) < 46) return;
    const dir = Math.sign(acc);
    acc = 0;
    locked = true;
    lockedAt = now;
    const target = cur + dir;
    if (target < 0 || target >= wss.length) nudge(dir);
    else switchTo(target);
  }, { passive: false });

  let touchY = null, touchT = null;
  addEventListener('touchstart', (e) => {
    if (!deskMode || e.touches.length !== 1) return;
    touchY = e.touches[0].clientY;
    touchT = e.target;
  }, { passive: true });
  addEventListener('touchend', (e) => {
    if (!deskMode || touchY === null) return;
    const dy = touchY - e.changedTouches[0].clientY;
    touchY = null;
    if (Math.abs(dy) < 60 || canScroll(touchT, dy)) return;
    dy > 0 ? next() : prev();
  }, { passive: true });

  addEventListener('keydown', (e) => {
    if (!deskMode || overlayOpen() || typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.defaultPrevented || root.classList.contains('overview')) return;
    const k = e.key;
    if (/^[1-9]$/.test(k)) {
      const i = Number(k) - 1;
      if (i < wss.length) { e.preventDefault(); switchTo(i, { viaKey: true }); }
      return;
    }
    const onProjects = ids[cur] === 'projects';
    if (onProjects && (k === 'ArrowDown' || k === 'ArrowUp')) {
      e.preventDefault();
      select(selIdx + (k === 'ArrowDown' ? 1 : -1), true);
      return;
    }
    if (onProjects && k === 'Enter' && !e.target.closest('a, button')) {
      e.preventDefault();
      openProject(selIdx);
      return;
    }
    const scrollable = document.activeElement && document.activeElement !== document.body
      && canScroll(document.activeElement, k === 'ArrowUp' || k === 'PageUp' ? -1 : 1);
    if (scrollable && (k === 'ArrowDown' || k === 'ArrowUp' || k === 'PageDown' || k === 'PageUp' || k === ' ')) return;
    if (k === 'j' || k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey)) {
      if (e.target.closest('a, button') && k === ' ') return;
      e.preventDefault(); next({ viaKey: true });
    } else if (k === 'k' || k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey)) {
      e.preventDefault(); prev({ viaKey: true });
    } else if (k === 'Home') { e.preventDefault(); switchTo(0, { viaKey: true }); }
    else if (k === 'End') { e.preventDefault(); switchTo(wss.length - 1, { viaKey: true }); }
  });

  document.querySelectorAll('.bar-ws a, [data-goto]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.dataset.ws || a.dataset.goto;
    const i = ids.indexOf(id);
    if (i < 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    if (deskMode) switchTo(i);
    else {
      history.replaceState(null, '', `#${id}`);
      wss[i].scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    }
  }));

  addEventListener('hashchange', () => {
    const i = hashIndex();
    if (i >= 0) switchTo(i);
  });

  /* ------------------------------------------------------------------
     Counts come from the markup, so adding a project or a write-up is
     just adding its row / window: nothing else to keep in sync
     ------------------------------------------------------------------ */
  (() => {
    const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
    const all = [...document.querySelectorAll('.plist > li')];
    const g = all.findIndex((li) => li.classList.contains('plist-group'));
    const rowsIn = (lis) => lis.filter((li) => li.querySelector('.prow')).length;
    const built = rowsIn(g < 0 ? all : all.slice(0, g));
    const upstream = g < 0 ? 0 : rowsIn(all.slice(g));
    const research = document.querySelectorAll('.ws-research .win-r').length;
    const set = (id, text) => { const el = document.getElementById(id); if (el) el.textContent = text; };
    set('plist-count', plural(built + upstream, 'item'));
    set('fetch-projects', `${built} built` + (upstream ? ` · ${plural(upstream, 'PR')} merged upstream` : ''));
    set('fetch-research', plural(research, 'write-up'));
    set('r-count', plural(research, 'write-up'));
    // research tiles: two rows up to eight, then three
    const rws = document.querySelector('.ws-research');
    if (rws && research) {
      const rr = research <= 3 ? 1 : research <= 8 ? 2 : 3;
      rws.style.setProperty('--rrows', rr);
      rws.style.setProperty('--rcols', Math.ceil(research / rr));
    }
  })();

  /* ------------------------------------------------------------------
     Projects: the list drives the preview window
     ------------------------------------------------------------------ */
  const rows = [...document.querySelectorAll('.prow')];
  const previews = new Map([...document.querySelectorAll('.pv')].map((p) => [p.dataset.slug, p]));
  const pvPath = document.getElementById('pv-path');
  const listWin = document.querySelector('.win-plist');
  const previewWin = document.querySelector('.win-preview');
  const pvBody = document.getElementById('pv-body');
  let selIdx = 0;
  // previews stack into one strip in list order; --sel slides it along
  rows.forEach((r, i) => previews.get(r.dataset.slug)?.style.setProperty('--i', i));

  function select(i, scroll = false) {
    if (!rows.length) return;
    selIdx = (i + rows.length) % rows.length;
    const row = rows[selIdx];
    const slug = row.dataset.slug;
    rows.forEach((r) => r.classList.toggle('is-selected', r === row));
    previews.forEach((p, s) => { const on = s === slug; p.classList.toggle('is-shown', on); p.inert = !on; });
    pvBody?.style.setProperty('--sel', selIdx);
    // rows after the upstream/ divider are PRs into other people's repos
    if (pvPath) pvPath.textContent = row.closest('li')?.matches('.plist-group ~ li') ? `~/projects/upstream/${slug}` : `~/projects/${slug}`;
    if (scroll) row.scrollIntoView({ block: 'nearest' });
  }
  const selectBySlugPath = (path) => {
    const i = rows.findIndex((r) => new URL(r.href).pathname === path);
    if (i >= 0) select(i, true);
    return i >= 0;
  };
  function openProject(i) {
    const row = rows[i];
    if (!row) return;
    Desk.openFrom(previewWin, row.href, [listWin]);
  }

  rows.forEach((r, i) => {
    r.addEventListener('pointerenter', (e) => { if (deskMode && e.pointerType === 'mouse') select(i); });
    r.addEventListener('focus', () => { if (deskMode) select(i); });
    r.addEventListener('click', (e) => {
      if (!deskMode || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      select(i);
      openProject(i);
    });
  });
  previewWin?.addEventListener('click', (e) => {
    if (!deskMode || e.target.closest('a')) return;
    openProject(selIdx);
  });
  if (rows.length) select(0);

  /* ------------------------------------------------------------------
     Other windows that open into a page (research, the upstream PR)
     ------------------------------------------------------------------ */
  document.querySelectorAll('a.win[data-open]').forEach((w) => w.addEventListener('click', (e) => {
    if (!deskMode || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    const others = windowsOf(w.closest('.ws')).filter((o) => o !== w);
    Desk.openFrom(w, w.href, others);
  }));

  /* ------------------------------------------------------------------
     Arrival: first load intro, or a window shrinking back into its tile
     ------------------------------------------------------------------ */
  let arrived = false;
  function clearNames(els) {
    els.forEach((el) => {
      el.style.viewTransitionName = '';
      el.style.viewTransitionClass = '';
      el.querySelector('.win-body')?.style.removeProperty('view-transition-name');
    });
  }
  function arrive(vt) {
    if (arrived) return;
    arrived = true;
    const flag = Desk.readFlag();
    const closing = flag && flag.type === 'close';
    if (closing) Desk.clearFlag();

    if (!deskMode) {
      if (!closing) return;
      // stacked (phones): land on the row / tile you opened, not the top of the section
      const back = document.querySelector(`.ws a[href="${CSS.escape(flag.from)}"]`);
      if (back) {
        back.scrollIntoView({ block: 'center' });
        back.classList.add('is-returned');
        setTimeout(() => back.classList.remove('is-returned'), 1600);
      } else if (!location.hash) {
        const i = ids.indexOf(flag.ws);
        if (i >= 0) wss[i].scrollIntoView({ block: 'start' });
      }
      return;
    }

    if (closing) {
      const i = ids.indexOf(flag.ws);
      if (i >= 0 && i !== cur) setActive(i);
      let target = null;
      if (flag.ws === 'projects' && selectBySlugPath(flag.from)) target = previewWin;
      else target = wss[cur].querySelector(`:scope > a.win[href="${flag.from}"]`);
      history.replaceState(null, '', `#${ids[cur]}`);

      if (vt && target) {
        focusWin(target);
        const others = windowsOf(wss[cur]).filter((o) => o !== target);
        target.style.viewTransitionName = 'win-main';
        const body = target.querySelector('.win-body');
        if (body) body.style.viewTransitionName = 'win-main-content';
        others.forEach((o, k) => {
          o.style.viewTransitionName = `wopen-${k}`;
          o.style.viewTransitionClass = 'wopen';
        });
        enter(wss[cur], false);
        vt.finished.finally(() => clearNames([target, ...others]));
        return;
      }
      enter(wss[cur], !reduce.matches && !vt, -1);
      if (vt) popInWithVT(vt);
      return;
    }

    if (vt) { enter(wss[cur], false); popInWithVT(vt); }
    else if (root.classList.contains('booting')) {
      // first visit: boot.js plays a short boot log, then the windows pop in
      document.addEventListener('boot-done', () => enter(wss[cur], !reduce.matches, 1), { once: true });
    }
    else enter(wss[cur], !reduce.matches, 1);
  }
  // Coming from another page with a view transition: every window pops in
  function popInWithVT(vt) {
    const wins = windowsOf(wss[cur]);
    wins.forEach((o, k) => {
      o.style.viewTransitionName = `wopen-${k}`;
      o.style.viewTransitionClass = 'wopen';
    });
    vt.finished.finally(() => clearNames(wins));
  }

  /* ------------------------------------------------------------------
     Mode switching (desk <-> stacked)
     ------------------------------------------------------------------ */
  let stackIO = null;
  function applyMode() {
    const want = mq.matches;
    deskMode = want;
    root.classList.toggle('desk-mode', want);
    if (want) {
      stackIO?.disconnect();
      stackIO = null;
      setActive(cur);
    } else {
      wss.forEach((w) => { w.inert = false; w.classList.add('is-active'); });
      stackIO = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { cur = ids.indexOf(en.target.id); Desk.markWorkspace(en.target.id); } });
      }, { rootMargin: '-45% 0px -50% 0px' });
      wss.forEach((w) => stackIO.observe(w));
    }
  }

  // initial state, before the first paint
  const startIdx = hashIndex();
  cur = startIdx >= 0 ? startIdx : 0;
  const flag0 = Desk.readFlag();
  if (flag0 && flag0.type === 'close' && !location.hash && ids.includes(flag0.ws)) cur = ids.indexOf(flag0.ws);
  wss.forEach((w) => w.setAttribute('tabindex', '-1'));
  applyMode();
  mq.addEventListener('change', () => {
    applyMode();
    if (!deskMode) wss[cur].scrollIntoView({ block: 'start' });
  });

  if (Desk.crossDocVT) {
    addEventListener('pagereveal', (e) => arrive(e.viewTransition), { once: true });
    // if pagereveal already fired before this script ran, fall back
    setTimeout(() => arrive(null), 400);
  } else {
    arrive(null);
  }

  /* ------------------------------------------------------------------
     Little live bits: uptime, the draggable name
     ------------------------------------------------------------------ */
  const upEl = document.getElementById('sys-uptime');
  if (upEl) {
    const START = Date.UTC(2026, 10, 1);
    const tickUp = () => {
      const diff = Math.max(0, Date.now() - START);
      const d = Math.floor(diff / 86_400_000);
      const h = Math.floor((diff % 86_400_000) / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      upEl.textContent = `${d}d ${h}h ${m}m`;
    };
    tickUp();
    setInterval(tickUp, 60_000);
  }

  const name = document.getElementById('hero-name');
  if (name) {
    let dragging = false, sx = 0, sy = 0, pid = null;
    const resist = (v) => Math.sign(v) * (Math.abs(v) > 220 ? 220 + (Math.abs(v) - 220) * 0.3 : Math.abs(v));
    name.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      dragging = true;
      sx = e.clientX; sy = e.clientY; pid = e.pointerId;
      name.setPointerCapture(pid);
      name.classList.remove('releasing');
      name.classList.add('dragging');
    });
    name.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      name.style.setProperty('--dx', `${resist(e.clientX - sx)}px`);
      name.style.setProperty('--dy', `${resist(e.clientY - sy)}px`);
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      try { name.releasePointerCapture(pid); } catch {}
      name.classList.remove('dragging');
      name.classList.add('releasing');
      name.style.removeProperty('--dx');
      name.style.removeProperty('--dy');
      setTimeout(() => name.classList.remove('releasing'), 820);
    };
    name.addEventListener('pointerup', release);
    name.addEventListener('pointercancel', release);
    name.addEventListener('lostpointercapture', release);
    name.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      e.stopPropagation();
      name.classList.add('dragging');
      name.style.setProperty('--dy', '-18px');
      setTimeout(() => {
        name.classList.remove('dragging');
        name.classList.add('releasing');
        name.style.removeProperty('--dy');
        setTimeout(() => name.classList.remove('releasing'), 820);
      }, 160);
    });
  }

  Desk.goWorkspace = (id) => switchTo(ids.indexOf(id), { viaKey: true });

  // tiling.js, term.js and stack.js build on these
  Desk.ws = {
    get cur() { return cur; },
    get deskMode() { return deskMode; },
    get busy() { return busy; },
    wss, ids, switchTo, setActive, focusWin, windowsOf, enter,
  };

  // first visit on a desktop-sized screen: a one-off hello from "mako"
  if (deskMode) {
    let seen = false;
    try { seen = localStorage.getItem('desk-welcomed') === '1'; localStorage.setItem('desk-welcomed', '1'); } catch {}
    const touch = matchMedia('(pointer: coarse)').matches;
    if (!seen) setTimeout(() => Desk.notify?.({
      app: 'markart.dev',
      title: 'welcome to markart.dev',
      body: touch
        ? 'swipe up or down to switch workspaces, tap a window to open it.'
        : 'scroll to switch workspaces, click a window to open it, press ? for every shortcut.',
      timeout: 9000,
    }), 1400);
  }
})();
