// workspaces.js — the home desktop.
//
// On big screens (html.desk-mode) the seven <section class="ws"> are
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
  // The address names the workspace as ?ws=projects, because the server has to
  // see it to send that workspace's link preview, and a #hash never leaves the
  // browser. #projects still works: it is turned into ?ws= on arrival.
  const indexOf = (name) => ids.indexOf(ALIASES[name] || name);
  const hashIndex = () => {
    // a bad escape (#%, a truncated share link) would throw and kill the desktop
    let h = location.hash.slice(1);
    try { h = decodeURIComponent(h); } catch {}
    return indexOf(h);
  };
  const linkIndex = () => {
    const i = hashIndex();
    return i >= 0 ? i : indexOf((new URLSearchParams(location.search).get('ws') || '').toLowerCase());
  };
  const address = (id) => {
    const here = new URL(location.href);
    here.hash = '';
    if (id === ids[0]) here.searchParams.delete('ws');
    else here.searchParams.set('ws', id);
    if (here.href !== location.href) history.replaceState(history.state, '', here);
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
    address(ids[i]);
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
  // Is `el` in a box that scrolls? Scrolling there only ever moves the box: at
  // its end you stay on this workspace, so reading to the bottom of a list
  // can't throw you onto the next one.
  function inScrollBox(el) {
    for (let n = el; n && n !== document.body && !n.classList?.contains('ws'); n = n.parentElement) {
      if (n.scrollHeight <= n.clientHeight + 1) continue;
      const oy = getComputedStyle(n).overflowY;
      if (oy === 'auto' || oy === 'scroll') return true;
    }
    return false;
  }

  let acc = 0, lastWheel = 0, locked = false, lockedAt = 0;
  addEventListener('wheel', (e) => {
    if (!deskMode || e.defaultPrevented || e.ctrlKey || overlayOpen()) return;
    if (root.classList.contains('overview')) { e.preventDefault(); return; }
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * innerHeight : e.deltaY;
    if (Math.abs(e.deltaX) > Math.abs(dy)) return;
    if (inScrollBox(e.target)) { acc = 0; return; }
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
    if (Math.abs(dy) < 60 || inScrollBox(touchT)) return;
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
      && inScrollBox(document.activeElement);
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
      address(id);
      wss[i].scrollIntoView({ behavior: reduce.matches ? 'auto' : 'smooth', block: 'start' });
    }
  }));

  addEventListener('hashchange', () => {
    const i = hashIndex();
    if (i < 0) return;
    switchTo(i);
    address(ids[i]);
  });
  // back and forward between two workspaces
  addEventListener('popstate', () => {
    if (deskMode && !location.hash) switchTo(Math.max(0, linkIndex()));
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
  let rows = [...document.querySelectorAll('.prow')];
  const previews = new Map([...document.querySelectorAll('.pv')].map((p) => [p.dataset.slug, p]));
  const pvPath = document.getElementById('pv-path');
  const listWin = document.querySelector('.win-plist');
  const previewWin = document.querySelector('.win-preview');
  const pvBody = document.getElementById('pv-body');
  let selIdx = 0;
  // previews stack into one strip in list order; --sel slides it along
  const indexPreviews = () => rows.forEach((r, i) => previews.get(r.dataset.slug)?.style.setProperty('--i', i));
  indexPreviews();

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

  // rows.indexOf, not a captured index: the sort menu reorders the list
  rows.forEach((r) => {
    r.addEventListener('pointerenter', (e) => { if (deskMode && e.pointerType === 'mouse') select(rows.indexOf(r)); });
    r.addEventListener('focus', () => { if (deskMode) select(rows.indexOf(r)); });
    r.addEventListener('click', (e) => {
      if (!deskMode || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
      e.preventDefault();
      select(rows.indexOf(r));
      openProject(rows.indexOf(r));
    });
  });
  previewWin?.addEventListener('click', (e) => {
    if (!deskMode || e.target.closest('a')) return;
    openProject(selIdx);
  });
  if (rows.length) select(0);

  /* ------------------------------------------------------------------
     Projects: sort menu. The numbers are each project's GitHub repo in
     /stats.json (data-repo on the row). Projects with no public repo go
     last; the upstream/ rows are other people's repos and stay put.
     ------------------------------------------------------------------ */
  /* Projects: a sparkline on every row with a repo. One bar per week for the
     last 52 weeks, all rows on the same axis and the same scale, so a glance
     shows which projects are alive. From /stats.json. */
  (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)).then((d) => {
    if (!d) return;
    const WEEKS = 52, DAY = 86400000, now = Date.now();
    const per = {}; let peak = 1;
    for (const [day, list] of Object.entries(d.commits.byDay)) {
      const w = WEEKS - 1 - Math.floor((now - Date.parse(day + 'T12:00:00Z')) / (7 * DAY));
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
      span.innerHTML = `<svg viewBox="0 0 ${WEEKS * 1.5} 12" width="${WEEKS * 1.5}" height="12" aria-hidden="true"><line x1="0" y1="11.75" x2="${WEEKS * 1.5}" y2="11.75"/>${bars}</svg>`;
      a.querySelector('.pr-name').after(span);
    });
  }).catch(() => {});

  const sortSel = document.getElementById('plist-sort');
  if (sortSel) {
    const list = document.querySelector('.plist');
    const divider = list.querySelector('.plist-group');
    const built = [...list.children].filter((li) => li !== divider && !li.matches('.plist-group ~ li'));
    const row = (li) => li.querySelector('.prow');
    built.forEach((li) => { row(li).querySelector('.pr-tag').dataset.tag = row(li).querySelector('.pr-tag').textContent; });
    const ago = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    const kb = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
    const SHOW = {
      created: (r) => `started ${ago(r.created)}`,
      pushed: (r) => `pushed ${ago(r.pushed)}`,
      commits: (r) => `${r.commits} commit${r.commits === 1 ? '' : 's'}`,
      stars: (r) => `${r.stars} star${r.stars === 1 ? '' : 's'}`,
      bytes: (r) => `${kb(r.bytes)} of code`,
    };
    let statsP = null;
    sortSel.addEventListener('change', async () => {
      const key = sortSel.value;
      const stats = key && key !== 'name' ? await (statsP ||= (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null))) : null;
      const repos = new Map((stats?.repos || []).map((r) => [r.name, r]));
      const repo = (li) => repos.get(row(li).dataset.repo);
      const val = (li) => { const r = repo(li); return !r ? null : key === 'created' || key === 'pushed' ? Date.parse(r[key]) : r[key] ?? 0; };
      const current = rows[selIdx];
      let order = built;
      if (key === 'name') order = [...built].sort((a, b) => row(a).dataset.slug.localeCompare(row(b).dataset.slug));
      else if (key && stats) order = [...built].sort((a, b) => (val(a) === null) - (val(b) === null) || val(b) - val(a));
      order.forEach((li) => {
        list.insertBefore(li, divider);
        const tag = row(li).querySelector('.pr-tag'), r = repo(li);
        tag.textContent = SHOW[key] && stats ? (r ? SHOW[key](r) : 'no public repo') : tag.dataset.tag;
      });
      rows = [...document.querySelectorAll('.prow')];
      indexPreviews();
      select(Math.max(0, rows.indexOf(current)));
    });
  }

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
      } else if (!location.hash && linkIndex() < 0) {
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
      address(ids[cur]);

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
  const startIdx = linkIndex();
  cur = startIdx >= 0 ? startIdx : 0;
  const flag0 = Desk.readFlag();
  if (flag0 && flag0.type === 'close' && !location.hash && startIdx < 0 && ids.includes(flag0.ws)) cur = ids.indexOf(flag0.ws);
  wss.forEach((w) => w.setAttribute('tabindex', '-1'));
  applyMode();
  mq.addEventListener('change', () => {
    applyMode();
    if (!deskMode) wss[cur].scrollIntoView({ block: 'start' });
  });
  // stacked: the browser scrolls to a #hash by itself, but not to ?ws=
  const land = () => wss[startIdx].scrollIntoView({ block: 'start', behavior: 'instant' });
  const landing = !deskMode && startIdx > 0 && !location.hash && flag0?.type !== 'close'
    && performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  let landedAt = 0;
  if (landing) { land(); landedAt = scrollY; }
  // not before the page has loaded, or the jump to the #hash is lost
  addEventListener('load', () => setTimeout(() => {
    if (landing && Math.abs(scrollY - landedAt) < 2) land(); // what loaded above it may have moved it
    const i = hashIndex();
    if (i >= 0) address(ids[i]);
  }, 0), { once: true });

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
    wss, ids, switchTo, setActive, focusWin, windowsOf, enter, address,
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
  /* elsewhere: the solutions card counts the real files */
  fetch('/solutions/index.json').then((r) => r.json()).then((rows) => {
    const el = document.getElementById('e-solutions');
    if (el && rows.length) el.textContent = rows.length;
  }).catch(() => {});
  /* ------------------------------------------------------------------
     Since you were last here. The browser remembers when you last opened
     the site (localStorage, never sent anywhere). On the next visit, project
     rows with commits since then get a dot, tiles whose page changed get an
     "updated" tag, and one notification sums it up. The comparison time is
     fixed for the whole tab session, so the marks survive moving around.
     Times are UK time, like the commit times in /stats.json.
     ------------------------------------------------------------------ */
  (async () => {
    const since = window.Desk?.since || '';
    if (!since) { // first visit: nothing to compare with, but remember what was seen
      fetch('/updated.json').then((r) => r.json()).then((u) => window.Desk?.sawUpdated?.(u)).catch(() => {});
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
      fetch('/updated.json').then((r) => r.json()).catch(() => ({})),
    ]);
    const when = new Date(`${sinceDay}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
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
    document.querySelectorAll('.prow').forEach((a) => {
      const n = a.dataset.repo ? fresh[`markart25/${a.dataset.repo}`] || 0 : 0;
      const page = changed(a.getAttribute('href'));
      if (!n && !page) return;
      const dot = document.createElement('i');
      dot.className = 'pr-new';
      dot.title = [n ? `${n} new commit${n === 1 ? '' : 's'}` : '', page ? 'page updated' : ''].filter(Boolean).join(' · ') + ` since ${when}`;
      a.querySelector('.pr-name').appendChild(dot);
      if (n) lines.push([n, `${a.querySelector('.pr-name').textContent.trim()}: ${n} new commit${n === 1 ? '' : 's'}`]);
    });
    let pages = 0;
    document.querySelectorAll('a.win-r[href]').forEach((a) => {
      if (!changed(a.getAttribute('href'))) return;
      pages++;
      const tag = document.createElement('span');
      tag.className = 'wh-new';
      tag.textContent = 'updated';
      tag.title = `changed since ${when}`;
      a.querySelector('.win-head')?.appendChild(tag);
    });
    if (!announce || (!lines.length && !pages)) return;
    lines.sort((a, b) => b[0] - a[0]);
    const body = [...lines.slice(0, 3).map((l) => l[1]), lines.length > 3 ? `and ${lines.length - 3} more project${lines.length - 3 === 1 ? '' : 's'}` : '', pages ? `${pages} page${pages === 1 ? '' : 's'} updated` : ''].filter(Boolean).join('\n');
    setTimeout(() => window.Desk?.notify?.({ app: 'welcome back', title: `since ${when}`, body, timeout: 9000 }), 1400);
  })();
})();
