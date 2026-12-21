// desk.js — the shared "Hyprland session" layer, loaded on every page.
//
//  - waybar: clock + awake/asleep dot, workspace highlight, window title
//  - wofi-style launcher (/ or Ctrl+K) and a keybinds sheet (?)
//  - window transitions: a clicked window morphs into the page it opens
//    (cross-document View Transitions where supported, a JS ghost-window
//    fallback elsewhere), and closing a page shrinks it back into its tile
//  - document windows: outline, reading progress, close button, q / Esc
//
// Home-page workspace logic lives in workspaces.js and talks to this file
// through window.Desk.

(() => {
  const root = document.documentElement;
  const body = document.body;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const crossDocVT = 'onpagereveal' in window && CSS.supports('view-transition-name: x');
  const isHome = body.classList.contains('home');
  const VT_KEY = 'desk-vt';

  /* ------------------------------------------------------------------
     Site map (single source for the launcher + transitions)
     ------------------------------------------------------------------ */
  const WORKSPACES = [
    { id: 'home',     name: '~',        desc: 'hello · fastfetch · now' },
    { id: 'about',    name: 'about',    desc: 'about me · learning · tools' },
    { id: 'projects', name: 'projects', desc: 'things I’ve built' },
    { id: 'research', name: 'research', desc: 'experiments and write-ups' },
    { id: 'activity', name: 'activity', desc: 'GitHub graph and log' },
    { id: 'elsewhere', name: 'elsewhere', desc: 'now · uses · devices · shelf · solutions · wallpapers · stats · resources' },
    { id: 'contact',  name: 'contact',  desc: 'say hi · my time' },
  ];
  const PROJECTS = [
    ['/mste/', 'mste', 'nano-style terminal editor'],
    ['/vibe/', 'vibe', 'keeps the machine awake for Claude Code'],
    ['/shellfish/', 'shellfish', 'local AI suggests commands beside a real shell'],
    ['/markdots/', 'markdots', 'Hyprland dotfiles'],
    ['/dice-bot/', 'dice-bot', 'Discord dice bot'],
    ['/homeserver/', 'home server', 'self-hosted home lab'],
    ['/labscreen/', 'labscreen', 'home lab status screen on a Raspberry Pi'],
    ['/blackjack-rust/', 'blackjack-rust', 'terminal blackjack in Rust, very little AI'],
    ['/glare/', 'glare', 'ASCII eye that watches your cursor, in Rust'],
    ['/facial-sentiment/', 'facial sentiment', 'webcam emotion CNN'],
    ['/handheld-gps/', 'handheld GPS', 'ESP32 pocket GPS'],
    ['/pico-adblocker/', 'pico-adblocker', 'DNS ad blocker on a Pico 2 W'],
    ['/markart-dev/', 'markart.dev', 'this site'],
    ['/markfolio/', 'markfolio', 'earlier portfolio'],
    ['/tennis/', 'tennis', 'upstream PR #95'],
    ['/unixporn-dots/', 'unixporn-dots', 'upstream PR #62'],
  ];
  const RESEARCH = [
    ['/research/shannon-entropy/', 'How compressible is English?', 'information theory'],
    ['/research/nbody/', 'n-body simulation', 'physics · Rust'],
    ['/research/anti-fingerprinting/', 'Anti-fingerprinting browser', 'browser privacy'],
    ['/research/tiny-lm/', 'What do tiny LMs learn?', 'interpretability'],
    ['/research/scaling-laws/', 'Scaling laws on a laptop', 'AI · compression'],
    ['/research/p-vs-np/', 'P vs NP through SAT solvers', 'complexity'],
  ];
  const PAGES = [
    ['/now/', 'now', 'what I’m working on right now'],
    ['/uses/', 'uses', 'software I use'],
    ['/devices/', 'devices', 'machines I use'],
    ['/resources/', 'resources', 'things I’ve made for other people'],
    ['/resources/prompt-expander/', 'prompt-expander', 'Claude skill: one line into a full prompt'],
    ['/resources/agent-debate/', 'agent-debate', 'Claude skill: two agents argue it out'],
    ['/resources/learn-linux/', 'learn-linux', 'hands-on Linux guide, 10 chapters'],
    ['/stats/', 'stats', 'my GitHub in numbers'],
    ['/shelf/', 'shelf', 'what I’m reading and playing'],
    ['/solutions/', 'solutions', 'Advent of Code and contest problems'],
    ['/wallpapers/', 'wallpapers', 'every wallpaper and its colours'],
  ];

  // Which workspace a document "belongs" to, so closing it goes home to the right place
  const wsForPath = (path) => {
    if (path.startsWith('/research/')) return 'research';
    if (path === '/stats/') return 'activity';
    if (PROJECTS.some(([href]) => href === path)) return 'projects';
    return 'elsewhere';
  };

  /* ------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------ */
  const typing = (el) => el && el.closest && el.closest('input, textarea, select, [contenteditable="true"]');
  const readFlag = () => {
    try { return JSON.parse(sessionStorage.getItem(VT_KEY) || 'null'); } catch { return null; }
  };
  const writeFlag = (v) => { try { sessionStorage.setItem(VT_KEY, JSON.stringify(v)); } catch {} };
  const clearFlag = () => { try { sessionStorage.removeItem(VT_KEY); } catch {} };
  const sameOrigin = (href) => {
    try { return new URL(href, location.href).origin === location.origin; } catch { return false; }
  };
  const animate = (el, frames, opts) =>
    el.animate ? el.animate(frames, { fill: 'both', ...opts }) : { finished: Promise.resolve() };

  // The rectangle a maximised document window occupies (mirrors style.css)
  const docRect = () => {
    const cs = getComputedStyle(root);
    const px = (v) => parseFloat(v) || 0;
    const out = px(cs.getPropertyValue('--gap-out')) || 14;
    const top = out + (px(cs.getPropertyValue('--bar-h')) || 42) + (px(cs.getPropertyValue('--gap-in')) || 10);
    return { left: out, top, width: innerWidth - out * 2, height: innerHeight - top - out };
  };
  const deskSized = () => matchMedia('(min-width: 821px) and (min-height: 560px)').matches;

  /* ------------------------------------------------------------------
     Clock + awake / asleep
     ------------------------------------------------------------------ */
  const clock = document.getElementById('profile-time');
  const fetchTime = document.getElementById('fetch-time');
  const ckTime = document.getElementById('ck-time'), ckDate = document.getElementById('ck-date'), ckDiff = document.getElementById('ck-diff');
  const dot = document.querySelector('.bar .status-dot'), barClock = clock?.closest('.bar-clock');
  const tick = () => {
    const now = new Date();
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
    const hour = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/London' }));
    const asleep = hour >= 1 && hour < 9;
    if (clock) clock.textContent = asleep ? `${t} · asleep` : `${t} UK`;
    if (fetchTime) fetchTime.textContent = asleep ? `${t} (asleep)` : t;
    dot?.classList.toggle('sleeping', asleep);
    // how far the visitor's clock is from mine, from the two wall-clock times
    const wall = (tz) => { const d = new Date(now.toLocaleString('en-US', tz ? { timeZone: tz } : {})); return d.getTime(); };
    const h = Math.round((wall() - wall('Europe/London')) / 36e5 * 2) / 2;
    const n = Math.abs(h), hrs = `${n} hour${n === 1 ? '' : 's'}`;
    const gap = h === 0 ? 'The same time as yours.' : `You’re ${hrs} ${h > 0 ? 'ahead of' : 'behind'} me.`;
    if (barClock) barClock.title = `${gap} I’m probably ${asleep ? 'asleep' : 'awake'}.`;
    if (ckTime) {
      ckTime.textContent = t;
      ckDate.textContent = `${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' })} · UK time`;
      ckDiff.textContent = `${gap} ${asleep ? 'I’m probably asleep, so I’ll see a message in the morning.' : 'I’m probably awake.'}`;
    }
  };
  tick();
  setInterval(tick, 30_000);

  const year = document.getElementById('footer-year');
  if (year) year.textContent = new Date().getFullYear();

  /* ------------------------------------------------------------------
     Bar: workspace highlight + window title on documents
     ------------------------------------------------------------------ */
  // only the first page of a tab can boot (boot.js clears this itself)
  if (!root.classList.contains('booting')) { try { sessionStorage.setItem('booted', '1'); } catch {} }

  const barTitle = document.getElementById('bar-title');
  // the bar shows the focused window's title (a path, mostly), nothing else
  const setTitle = (title) => {
    if (barTitle) barTitle.textContent = title || 'markart.dev';
  };
  const markWorkspace = (id) => {
    document.querySelectorAll('.bar-ws a').forEach((a) => {
      if (a.dataset.ws === id) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  };
  if (!isHome) {
    markWorkspace(body.dataset.ws || wsForPath(location.pathname));
    const doc = document.querySelector('.win-doc, .doc-tiles');
    if (doc) setTitle(doc.dataset.title || document.title.split(' · ')[0]);
  }

  /* ------------------------------------------------------------------
     Navigation with a window transition
     ------------------------------------------------------------------ */
  let navigating = false;
  let navGuard = null;

  // Undo everything a leave animation left behind: view-transition names, the
  // ghost window, and the fill:'both' fades (only our own WAAPI animations;
  // CSS animations like the focus border are left alone).
  function resetNav() {
    navigating = false;
    if (navGuard) { navGuard(); navGuard = null; }
    document.querySelectorAll('[style*="view-transition"]').forEach((el) => {
      el.style.viewTransitionName = '';
      el.style.viewTransitionClass = '';
    });
    document.querySelectorAll('.desk-ghost').forEach((g) => g.remove());
    document.getAnimations?.().forEach((a) => {
      if (!(window.CSSAnimation && a instanceof CSSAnimation) && !(window.CSSTransition && a instanceof CSSTransition)) a.cancel();
    });
    root.style.opacity = '';
  }

  // Coming back via bfcache: the page is exactly as we left it, mid-fade
  addEventListener('pageshow', (e) => {
    if (e.persisted) resetNav();
    else navigating = false;
  });

  // A navigation that never completes (Stop, Esc, a dead link) fires no
  // pageshow. If the visitor is still interacting with this page a moment
  // after leaving it, or 8s pass, put the page back and unlock navigation.
  function guardNav() {
    if (navGuard) navGuard();
    const t0 = performance.now();
    const onInput = () => { if (performance.now() - t0 > 1200) resetNav(); };
    const timer = setTimeout(resetNav, 8000);
    addEventListener('pointerdown', onInput, true);
    addEventListener('keydown', onInput, true);
    navGuard = () => {
      clearTimeout(timer);
      removeEventListener('pointerdown', onInput, true);
      removeEventListener('keydown', onInput, true);
    };
  }

  function go(href) {
    guardNav();
    location.href = href;
  }

  // Open `href` out of the window element `win` (a tile on the home desktop).
  // `others` are the windows that should close around it.
  function openFrom(win, href, others = []) {
    if (navigating) return;
    navigating = true;
    const r = win.getBoundingClientRect();
    const fromWs = win.closest('.ws')?.id || wsForPath(new URL(href, location.href).pathname);
    writeFlag({ type: 'open', to: new URL(href, location.href).pathname, ws: fromWs,
                rect: { left: r.left, top: r.top, width: r.width, height: r.height } });

    if (reduceMotion.matches || !deskSized()) { go(href); return; }

    if (crossDocVT) {
      win.style.viewTransitionName = 'win-main';
      const content = win.querySelector('.win-body');
      if (content) content.style.viewTransitionName = 'win-main-content';
      others.forEach((o, i) => {
        o.style.viewTransitionName = `wclose-${i}`;
        o.style.viewTransitionClass = 'wclose';
      });
      go(href);
      return;
    }

    // Fallback: a ghost window grows from the tile to full size, the rest close.
    const ghost = document.createElement('div');
    ghost.className = 'win desk-ghost is-focused';
    Object.assign(ghost.style, {
      position: 'fixed', zIndex: 200, margin: 0,
      left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`,
    });
    body.appendChild(ghost);
    const t = docRect();
    others.forEach((o, i) => animate(o, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.92)' }],
      { duration: 220, delay: i * 25, easing: 'cubic-bezier(.55,0,1,.45)' }));
    animate(win.querySelector('.win-body') || win, [{ opacity: 1 }, { opacity: 0 }], { duration: 140 });
    animate(ghost, [
      { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` },
      { left: `${t.left}px`, top: `${t.top}px`, width: `${t.width}px`, height: `${t.height}px` },
    ], { duration: 460, easing: 'cubic-bezier(.05,.9,.1,1.05)' });
    setTimeout(() => go(href), 400);
  }

  // Close the current document window and go back to the desktop
  function closeDoc() {
    if (navigating) return;
    const flag = readFlag();
    const path = location.pathname;
    const ws = (flag && flag.type === 'open' && flag.to === path && flag.ws) || body.dataset.ws || wsForPath(path);
    const back = body.dataset.back || `/#${ws}`; // e.g. a resource closes to /resources/
    const rect = flag && flag.type === 'open' && flag.to === path ? flag.rect : null;
    writeFlag({ type: 'close', from: path, ws });
    navigating = true;

    const win = document.querySelector('.win-doc');
    if (!win || reduceMotion.matches || crossDocVT || !deskSized()) { go(back); return; }

    // Fallback: shrink the window back toward its tile, then leave
    const r = win.getBoundingClientRect();
    const t = rect || { left: r.left + r.width * 0.2, top: r.top + r.height * 0.2, width: r.width * 0.6, height: r.height * 0.6 };
    animate(win.querySelector('.win-scroll') || win, [{ opacity: 1 }, { opacity: 0 }], { duration: 140 });
    animate(win, [
      { left: `${r.left}px`, top: `${r.top}px`, right: 'auto', bottom: 'auto', width: `${r.width}px`, height: `${r.height}px` },
      { left: `${t.left}px`, top: `${t.top}px`, right: 'auto', bottom: 'auto', width: `${t.width}px`, height: `${t.height}px`, opacity: 0.6 },
    ], { duration: 380, easing: 'cubic-bezier(.05,.9,.1,1.05)' });
    setTimeout(() => go(back), 300);
  }

  // Generic internal link fallback (no cross-document VT): fade the page
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || crossDocVT || reduceMotion.matches) return;
    const a = e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const href = a.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:')) return;
    if (!sameOrigin(a.href)) return;
    const url = new URL(a.href);
    if (url.pathname === location.pathname) return;
    e.preventDefault();
    const target = document.querySelector('.win-doc') || document.querySelector('.ws.is-active') || body;
    animate(target, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.97)' }], { duration: 180, easing: 'ease-in' });
    setTimeout(() => go(a.href), 170);
  });

  /* ------------------------------------------------------------------
     Arriving on a page
     ------------------------------------------------------------------ */
  function onReveal(e) {
    const flag = readFlag();
    const vt = e && e.viewTransition;
    // workspaces.js owns the home arrival (it has to pick the tile first)
    if (isHome) return;
    if (flag && (flag.type === 'next' || flag.type === 'prev')) {
      if (vt) {
        root.dataset.vt = flag.type;
        vt.finished.finally(() => delete root.dataset.vt);
      }
      clearFlag();
      return;
    }
    if (flag && flag.type === 'open' && flag.to === location.pathname) {
      // keep the flag (closeDoc reads it), but play the fallback entrance
      if (!vt && !reduceMotion.matches) root.classList.add('no-vt-enter');
      return;
    }
    if (!vt && !reduceMotion.matches) root.classList.add('no-vt-enter');
  }
  if (crossDocVT) addEventListener('pagereveal', onReveal, { once: true });
  else onReveal(null);

  /* ------------------------------------------------------------------
     Document windows (every subpage)
     ------------------------------------------------------------------ */
  // .doc-tiles: a subpage made of several windows (resources)
  const docWin = document.querySelector('.win-doc, .doc-tiles');
  if (docWin) {
    if (docWin.classList.contains('win')) docWin.classList.add('is-focused');
    else docWin.addEventListener('pointerdown', (e) => {
      // tiles: the window you touch takes the focus border
      const w = e.target.closest('.doc-tiles > .win');
      if (!w) return;
      docWin.querySelectorAll(':scope > .win').forEach((o) => o.classList.toggle('is-focused', o === w));
    });
    const scroller = docWin.querySelector('.win-scroll');
    const scrollEl = () => (deskSized() ? scroller : document.scrollingElement);

    // Let Space / PageDown scroll the window right away
    if (scroller && deskSized() && !location.hash) scroller.focus({ preventScroll: true });

    // Reading progress
    const prog = docWin.querySelector('.win-progress');
    if (prog) {
      let raf = 0;
      const upd = () => {
        raf = 0;
        const s = scrollEl();
        const max = Math.max(1, s.scrollHeight - s.clientHeight);
        prog.style.setProperty('--progress', Math.min(1, s.scrollTop / max).toFixed(4));
      };
      const onScroll = () => { if (!raf) raf = requestAnimationFrame(upd); };
      scroller?.addEventListener('scroll', onScroll, { passive: true });
      addEventListener('scroll', onScroll, { passive: true });
      upd();
    }

    const article = docWin.querySelector('article');
    const heads = article ? [...article.querySelectorAll('h2')] : [];

    // Every section can be linked to. Ids made here come too late for the
    // browser's own jump to a #section, so the page finishes that itself.
    const idsBefore = new Set(heads.filter((h) => h.id).map((h) => h.id));
    heads.forEach((h, i) => {
      // a heading that opens an id'd section takes that id (moved, so the
      // page never has two elements with one id and /page/#id still lands here)
      const sec = h.closest('section[id]');
      if (!h.id && sec && sec.querySelector('h2') === h) { h.id = sec.id; sec.removeAttribute('id'); idsBefore.add(h.id); }
      if (!h.id) {
        const base = (h.textContent || `s${i}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `s${i}`;
        let id = base, n = 2;
        while (document.getElementById(id)) id = `${base}-${n++}`;
        h.id = id;
      }
    });

    // the heading a link landed on lights up for a moment
    const land = (id) => {
      const h = heads.find((x) => x.id === id);
      if (!h) return;
      heads.forEach((x) => x.classList.remove('is-landed'));
      h.classList.add('is-landed');
      clearTimeout(land.t);
      land.t = setTimeout(() => h.classList.remove('is-landed'), 1400);
    };
    const hashId = () => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return ''; } };
    if (hashId() && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
      const late = !idsBefore.has(hashId()) && heads.find((h) => h.id === hashId());
      if (late) {
        late.scrollIntoView();
        // again once fonts and pictures have settled, unless the reader has moved on
        let moved = false;
        for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { moved = true; }, { once: true, passive: true });
        addEventListener('load', () => document.fonts.ready.then(() => { if (!moved) late.scrollIntoView(); }), { once: true });
      }
      land(hashId());
    }
    addEventListener('hashchange', () => land(hashId()));
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]:not(.h-link)');
      if (a && a.getAttribute('href') === location.hash) land(hashId()); // the same link again
    });

    // the ## in front of a heading copies a link to it. Only for pointers: the
    // outline has the same links for the keyboard and screen readers.
    heads.forEach((h) => {
      if (!getComputedStyle(h, '::before').content.includes('##')) return;
      const a = document.createElement('a');
      a.className = 'h-link';
      a.href = `#${h.id}`;
      a.title = 'Copy a link to this section';
      a.tabIndex = -1;
      a.setAttribute('aria-hidden', 'true');
      a.addEventListener('click', async (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        history.replaceState(history.state, '', `#${h.id}`);
        land(h.id);
        let ok = false;
        try { await navigator.clipboard.writeText(location.href); ok = true; } catch {}
        notify({ app: 'link', title: ok ? 'link copied' : 'couldn’t copy', body: ok ? location.href.replace(/^https?:\/\//, '') : 'the link is in the address bar', timeout: 2600 });
      });
      h.prepend(a);
    });

    // Outline from the article's h2s
    if (heads.length >= 3) {
      const toc = document.createElement('nav');
      toc.className = 'doc-toc';
      toc.setAttribute('aria-label', 'On this page');
      const p = document.createElement('p');
      p.textContent = 'outline';
      const ol = document.createElement('ol');
      heads.forEach((h) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = h.textContent.replace(/^#+\s*/, '');
        li.appendChild(a);
        ol.appendChild(li);
      });
      toc.append(p, ol);
      docWin.querySelector('.doc')?.prepend(toc);

      const links = [...toc.querySelectorAll('a')];
      const mark = (id) => links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === `#${id}`));
      // A short last section can never scroll its heading up into the top band,
      // so at the very bottom the last entry lights up instead.
      const atEnd = () => {
        const el = deskSized() ? scroller : document.scrollingElement;
        return !!el && el.scrollHeight > el.clientHeight + 4 && el.scrollTop + el.clientHeight >= el.scrollHeight - 4;
      };
      const io = new IntersectionObserver((entries) => {
        if (atEnd()) return;
        entries.forEach((en) => { if (en.isIntersecting) mark(en.target.id); });
      }, { root: deskSized() ? scroller : null, rootMargin: '0px 0px -70% 0px' });
      heads.forEach((h) => io.observe(h));
      let wasEnd = false;
      const onEnd = () => {
        const end = atEnd();
        if (end && !wasEnd) mark(heads[heads.length - 1].id);
        wasEnd = end;
      };
      scroller?.addEventListener('scroll', onEnd, { passive: true });
      addEventListener('scroll', onEnd, { passive: true });
    }

    // Close button
    docWin.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      closeDoc();
    }));

    // Prev / next: slide like a workspace switch
    document.addEventListener('click', (e) => {
      const a = e.target.closest('.pn-link');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      writeFlag({ type: a.classList.contains('pn-prev') ? 'prev' : 'next' });
    }, true);
  }

  /* ------------------------------------------------------------------
     Notifications (mako-style, top right under the bar)
     ------------------------------------------------------------------ */
  let notifyStack = null;
  function notify({ app = 'markart.dev', title = '', body = '', timeout = 4200 } = {}) {
    if (!notifyStack) {
      notifyStack = document.createElement('div');
      notifyStack.className = 'notify-stack';
      notifyStack.setAttribute('role', 'status');
      notifyStack.setAttribute('aria-live', 'polite');
      document.body.appendChild(notifyStack);
    }
    // never more than three on screen
    while (notifyStack.children.length >= 3) notifyStack.firstElementChild.remove();
    const n = document.createElement('div');
    n.className = 'notify';
    n.style.setProperty('--life', `${timeout}ms`);
    n.innerHTML = '<p class="nt-app"></p><p class="nt-title"></p><p class="nt-body"></p><span class="nt-life" aria-hidden="true"></span>';
    n.querySelector('.nt-app').textContent = app;
    n.querySelector('.nt-title').textContent = title;
    const b = n.querySelector('.nt-body');
    if (body) b.textContent = body; else b.remove();
    if (!title) n.querySelector('.nt-title').remove();
    notifyStack.appendChild(n);
    let gone = false;
    const dismiss = () => {
      if (gone) return;
      gone = true;
      n.classList.add('is-leaving');
      setTimeout(() => n.remove(), reduceMotion.matches ? 0 : 260);
    };
    n.addEventListener('click', dismiss);
    let t = setTimeout(dismiss, timeout);
    n.addEventListener('pointerenter', () => { clearTimeout(t); n.classList.add('is-held'); });
    n.addEventListener('pointerleave', () => { n.classList.remove('is-held'); t = setTimeout(dismiss, 1600); });
    return dismiss;
  }

  /* ------------------------------------------------------------------
     Overlays: launcher + keybinds
     ------------------------------------------------------------------ */
  const overlays = [];
  function makeOverlay(label, inner) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="win is-focused" role="dialog" aria-modal="true" aria-label="${label}">${inner}</div>`;
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) closeOverlay(ov); });
    body.appendChild(ov);
    overlays.push(ov);
    return ov;
  }
  let lastFocus = null;
  function openOverlay(ov) {
    overlays.forEach((o) => o !== ov && closeOverlay(o));
    lastFocus = document.activeElement;
    ov.classList.add('visible');
  }
  function closeOverlay(ov) {
    if (!ov.classList.contains('visible')) return;
    ov.classList.remove('visible');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const openOverlayEl = () => overlays.find((o) => o.classList.contains('visible'));

  // --- Launcher ---
  const items = [
    ...WORKSPACES.map((w, i) => ({ kind: `workspace ${i + 1}`, name: w.name === '~' ? '~ home' : w.name, desc: w.desc, href: `/#${w.id}`, ws: w.id })),
    ...PROJECTS.map(([href, name, desc]) => ({ kind: 'project', name, desc, href })),
    ...RESEARCH.map(([href, name, desc]) => ({ kind: 'research', name, desc, href })),
    ...PAGES.map(([href, name, desc]) => ({ kind: 'page', name, desc, href })),
    { kind: 'action', name: 'wallpapers', desc: 'pick a wallpaper (re-themes everything)', action: () => openWallpapers() },
    { kind: 'action', name: 'new wallpaper', desc: 'roll a random wallpaper + accent', action: () => window.__reroll?.() },
    { kind: 'action', name: 'keybinds', desc: 'show keyboard shortcuts', action: () => openKeys() },
    ...(isHome ? [
      { kind: 'action', name: 'overview', desc: 'see every workspace at once', action: () => window.Desk.overview?.(true) },
      { kind: 'action', name: 'terminal', desc: 'open the kitty prompt on ~', action: () => window.Desk.focusTerminal?.() },
    ] : []),
    { kind: 'link', name: 'github', desc: 'github.com/markart25', href: 'https://github.com/markart25', external: true },
  ];
  let launcher = null, input, list, sel = 0, shown = [];

  const score = (item, q) => {
    if (!q) return 1;
    const hay = `${item.name} ${item.kind} ${item.desc}`.toLowerCase();
    const name = item.name.toLowerCase();
    if (name.startsWith(q)) return 100 - name.length;
    if (name.includes(q)) return 80 - name.indexOf(q);
    if (hay.includes(q)) return 50;
    let i = 0;
    for (const ch of hay) if (ch === q[i]) i++;
    return i === q.length ? 20 : 0;
  };

  // Search inside pages: /search.json is every page's text, split at its
  // headings (tools/site/build.mjs). Fetched the first time the launcher
  // opens. A hit links to the page with a text fragment, so browsers that
  // support them scroll to the words and highlight them.
  let pageText = null;
  function loadPageText() {
    if (pageText) return;
    pageText = [];
    fetch('/search.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((d) => {
      pageText = d.map((p) => ({ ...p, s: p.s.map(([h, body]) => [h, body, body.toLowerCase()]) }));
      if (launcher?.classList.contains('visible') && input.value.trim().length >= 3) renderLauncher();
    }).catch(() => { pageText = null; }); // try again the next time it opens
  }
  function inPages(q) {
    if (q.length < 3 || !pageText) return [];
    const out = [];
    for (const page of pageText) {
      let perPage = 0;
      for (const [h, body, low] of page.s) {
        const at = low.indexOf(q);
        if (at < 0) continue;
        // the snippet: whole words around the match
        let a = Math.max(0, at - 40), b = Math.min(body.length, at + q.length + 70);
        if (a > 0) a = body.indexOf(' ', a) + 1;
        if (b < body.length) b = body.lastIndexOf(' ', b);
        // the fragment: the matched words in full, so the browser can find them
        let fa = body.lastIndexOf(' ', at) + 1, fb = body.indexOf(' ', at + q.length);
        if (fb < 0) fb = body.length;
        const frag = body.slice(fa, fb).replace(/[.,;:!?)”’"]+$/, '');
        out.push({
          kind: 'in page', name: h ? `${page.t} › ${h}` : page.t,
          desc: `${a > 0 ? '…' : ''}${body.slice(a, b)}${b < body.length ? '…' : ''}`,
          href: `${page.u}#:~:text=${encodeURIComponent(frag).replace(/-/g, '%2D')}`,
        });
        if (++perPage === 2) break;
      }
      if (out.length >= 12) break;
    }
    return out;
  }

  function renderLauncher() {
    const q = input.value.trim().toLowerCase();
    shown = items.map((it) => ({ it, s: score(it, q) })).filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s).map((x) => x.it);
    shown.push(...inPages(q));
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.textContent = '';
    if (!shown.length) {
      const li = document.createElement('li');
      li.className = 'launch-empty';
      li.textContent = `nothing matches “${input.value}”`;
      list.appendChild(li);
      input.setAttribute('aria-activedescendant', '');
      return;
    }
    shown.forEach((it, i) => {
      const li = document.createElement('li');
      li.setAttribute('role', 'presentation');
      const row = document.createElement('div');
      row.className = it.kind === 'in page' ? 'launch-item launch-text' : 'launch-item';
      row.id = `launch-${i}`;
      row.setAttribute('role', 'option');
      row.setAttribute('aria-selected', String(i === sel));
      row.innerHTML = '<span class="li-kind"></span><span class="li-name"></span><span class="li-desc"></span>';
      row.children[0].textContent = it.kind;
      row.children[1].textContent = it.name;
      row.children[2].textContent = it.desc || '';
      row.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(); } });
      row.addEventListener('click', () => run(it));
      li.appendChild(row);
      list.appendChild(li);
    });
    mark();
  }
  function mark() {
    [...list.querySelectorAll('.launch-item')].forEach((r, i) => r.setAttribute('aria-selected', String(i === sel)));
    const cur = list.querySelector(`#launch-${sel}`);
    input.setAttribute('aria-activedescendant', cur ? cur.id : '');
    cur?.scrollIntoView({ block: 'nearest' });
  }
  function run(it) {
    closeOverlay(launcher);
    if (it.action) { it.action(); return; }
    if (it.external) { window.open(it.href, '_blank', 'noopener'); return; }
    if (it.ws && isHome && window.Desk.goWorkspace) { window.Desk.goWorkspace(it.ws); return; }
    go(it.href);
  }
  function openLauncher() {
    if (!launcher) {
      launcher = makeOverlay('Search', `
        <input class="launch-input" type="text" placeholder="search workspaces, projects, research, pages…"
               role="combobox" aria-expanded="true" aria-controls="launch-list" aria-autocomplete="list" autocomplete="off" spellcheck="false">
        <ul class="launch-list" id="launch-list" role="listbox" aria-label="Results"></ul>
        <div class="launch-foot"><span>↑↓ move</span><span>⏎ open</span><span>esc close</span></div>`);
      input = launcher.querySelector('input');
      list = launcher.querySelector('ul');
      input.addEventListener('input', () => { sel = 0; renderLauncher(); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) { e.preventDefault(); sel = (sel + 1) % Math.max(1, shown.length); mark(); }
        else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(1, shown.length); mark(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (shown[sel]) run(shown[sel]); }
        else if (e.key === 'Escape') { e.preventDefault(); closeOverlay(launcher); }
        else if (e.key === 'Tab') { e.preventDefault(); }
      });
    }
    input.value = '';
    sel = 0;
    renderLauncher();
    loadPageText();
    openOverlay(launcher);
    requestAnimationFrame(() => input.focus());
  }

  // --- Keybinds ---
  let keys = null;
  function openKeys() {
    if (!keys) {
      keys = makeOverlay('Keyboard shortcuts', `
        <div class="win-head"><span class="wh-path">keybinds</span>
          <span class="wh-right"><button class="win-btn win-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span></div>
        <ul class="keys-list">
          <li><kbd>1</kbd>–<kbd>7</kbd><span>switch workspace</span></li>
          <li><kbd>scroll</kbd> <kbd>j</kbd> <kbd>k</kbd><span>next / previous workspace</span></li>
          <li><kbd>o</kbd><span>overview of every workspace</span></li>
          <li><kbd>f</kbd> / double-click a title<span>fullscreen a window</span></li>
          <li><kbd>/</kbd> <kbd>Ctrl</kbd>+<kbd>K</kbd><span>search everything</span></li>
          <li><kbd>t</kbd><span>jump into the terminal</span></li>
          <li><kbd>q</kbd> <kbd>Esc</kbd><span>close the open window</span></li>
          <li><kbd>w</kbd><span>random wallpaper</span></li>
          <li><kbd>Shift</kbd>+<kbd>W</kbd><span>pick a wallpaper</span></li>
          <li><kbd>g</kbd> <kbd>h</kbd> / <kbd>p</kbd> / <kbd>c</kbd><span>go home / projects / contact</span></li>
          <li><kbd>?</kbd><span>this sheet</span></li>
        </ul>
        <p class="keys-hint">also try ↑↑↓↓←→←→BA</p>`);
      keys.querySelector('.win-close').addEventListener('click', () => closeOverlay(keys));
    }
    openOverlay(keys);
    requestAnimationFrame(() => keys.querySelector('.win-close').focus());
  }

  // --- Wallpaper picker ---
  // Thumbnails live in /wallpapers/thumbs/. Picking one re-themes the whole
  // desktop live behind the (see-through) picker, so you can try a few.
  let walls = null;
  function openWallpapers() {
    const W = window.__wall;
    if (!W) return;
    if (!walls) {
      walls = makeOverlay('Pick a wallpaper', `
        <div class="win-head"><span class="wh-path">~/wallpapers</span>
          <span class="wh-right"><span class="wp-count">${W.list.length} wallpapers</span><button class="win-btn win-close" type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></span></div>
        <ul class="wp-grid" role="list"></ul>
        <div class="wp-foot">
          <button class="win-btn wp-random" type="button"><svg class="wb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>random <kbd>w</kbd></button>
          <button class="win-btn wp-share" type="button" title="Copy a link that opens the site with this wallpaper"><svg class="wb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/></svg>copy link <kbd>c</kbd></button>
          <span class="wp-hint">arrows move · <kbd>⏎</kbd> apply · <kbd>esc</kbd> close</span>
        </div>`);
      walls.classList.add('wp-overlay');
      const grid = walls.querySelector('.wp-grid');
      W.list.forEach((url) => {
        const li = document.createElement('li');
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'wp-item';
        b.dataset.url = url;
        b.innerHTML = '<img alt="" width="480" height="300" loading="lazy" decoding="async"><span class="wp-name"></span>';
        const img = b.querySelector('img');
        // fade in like every other image (effects.js only sees images present at load)
        img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
        img.addEventListener('error', () => img.classList.add('loaded'), { once: true });
        img.src = W.thumb(url);
        b.querySelector('.wp-name').textContent = W.name(url);
        b.setAttribute('aria-label', `Wallpaper: ${W.name(url)}`);
        li.appendChild(b);
        grid.appendChild(li);
      });
      const mark = () => {
        const cur = W.current();
        grid.querySelectorAll('.wp-item').forEach((b) => {
          const on = b.dataset.url === cur;
          b.classList.toggle('is-current', on);
          b.setAttribute('aria-pressed', on);
        });
      };
      walls.markCurrent = mark;
      grid.addEventListener('click', (e) => {
        const b = e.target.closest('.wp-item');
        if (!b || W.busy()) return;
        grid.querySelectorAll('.wp-item').forEach((x) => x.classList.toggle('is-loading', x === b));
        W.set(b.dataset.url, { announce: false, done: () => { b.classList.remove('is-loading'); mark(); } });
      });
      walls.querySelector('.wp-random').addEventListener('click', () => W.reroll());
      walls.querySelector('.wp-share').addEventListener('click', () => copyWallLink());
      walls.querySelector('.win-close').addEventListener('click', () => closeOverlay(walls));
      document.addEventListener('wallpaper-change', mark);
      // arrow keys move through the grid by its real column count
      grid.addEventListener('keydown', (e) => {
        const items = [...grid.querySelectorAll('.wp-item')];
        const i = items.indexOf(document.activeElement);
        if (i < 0) return;
        const top = items[0].offsetTop;
        const cols = Math.max(1, items.filter((b) => b.offsetTop === top).length);
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
        if (!step) return;
        e.preventDefault();
        items[Math.min(items.length - 1, Math.max(0, i + step))].focus();
      });
    }
    walls.markCurrent();
    openOverlay(walls);
    requestAnimationFrame(() => (walls.querySelector('.wp-item.is-current') || walls.querySelector('.wp-item'))?.focus({ preventScroll: false }));
  }

  // Copy a link to this page with the current wallpaper baked in (?wall=…)
  async function copyWallLink() {
    const W = window.__wall;
    if (!W?.link) return null;
    const url = W.link();
    let ok = false;
    try { await navigator.clipboard.writeText(url); ok = true; } catch {
      // older browsers / non-secure origins
      const t = document.createElement('textarea');
      t.value = url;
      t.setAttribute('readonly', '');
      t.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.appendChild(t);
      t.select();
      try { ok = document.execCommand('copy'); } catch {}
      t.remove();
    }
    notify({
      app: 'clipboard',
      title: ok ? 'wallpaper link copied' : 'couldn’t copy the link',
      body: ok ? `anyone opening it gets ${W.name(W.current())} · ?wall=${W.slug(W.current())}` : url,
      timeout: ok ? 3200 : 8000,
    });
    return ok ? url : null;
  }

  document.querySelectorAll('[data-launch]').forEach((b) => b.addEventListener('click', openLauncher));

  /* ------------------------------------------------------------------
     Global keys
     ------------------------------------------------------------------ */
  let gMode = false, gTimer = 0;
  document.addEventListener('keydown', (e) => {
    // an open pop-up dialog (the colour export on /wallpapers) owns the keyboard:
    // its Esc closes just the dialog, and no shortcut reaches the page behind it
    if (document.querySelector('dialog[open]')) return;
    const lb = document.querySelector('.lightbox.visible');
    if (lb) {
      // the lightbox handles Esc itself; q closes it too, nothing else gets through
      if (e.key === 'q' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); lb.querySelector('.lb-close')?.click(); }
      return;
    }
    const ov = openOverlayEl();
    if (ov) {
      if (e.key === 'Escape') { e.preventDefault(); closeOverlay(ov); }
      if (ov === walls && e.key === 'w' && !typing(e.target)) { e.preventDefault(); window.__wall?.reroll(); }
      if (ov === walls && e.key === 'c' && !e.ctrlKey && !e.metaKey && !typing(e.target)) { e.preventDefault(); copyWallLink(); }
      if (e.key === 'Tab' && ov === keys) e.preventDefault();
      return;
    }
    if (e.altKey) return;

    // Ctrl+K works from inside a text box too; / there is just a slash
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !e.ctrlKey && !e.metaKey && !typing(e.target))) {
      e.preventDefault();
      openLauncher();
      return;
    }
    if (typing(e.target) || e.ctrlKey || e.metaKey) return;
    if (e.key === '?') { e.preventDefault(); openKeys(); return; }
    if (e.key === 'W') { e.preventDefault(); openWallpapers(); return; }
    if (e.key === 'w') { window.__reroll?.(); return; }
    if (docWin && (e.key === 'q' || e.key === 'Escape')) { e.preventDefault(); closeDoc(); return; }

    if (e.key === 'g' && !gMode) {
      gMode = true;
      clearTimeout(gTimer);
      gTimer = setTimeout(() => (gMode = false), 1000);
      return;
    }
    if (gMode) {
      gMode = false;
      const map = { h: 'home', p: 'projects', c: 'contact', r: 'research', a: 'about' };
      const ws = map[e.key];
      if (!ws) return;
      if (isHome && window.Desk.goWorkspace) window.Desk.goWorkspace(ws);
      else go(`/#${ws}`);
    }
  });

  /* ------------------------------------------------------------------
     Public API for workspaces.js
     ------------------------------------------------------------------ */
  /* When this browser last opened the site, as 'YYYY-MM-DD HH:MM' in UK time
     (the same clock as the commit times in /stats.json), or '' on a first
     visit. Kept in localStorage and never sent anywhere. It is read once per
     tab session, so "since you were last here" means the same thing on
     every page until the tab closes. */
  let since = '';
  try {
    const s = sessionStorage.getItem('since');
    if (s === null) { since = localStorage.getItem('last-visit') || ''; sessionStorage.setItem('since', since); } else since = s;
    // the start page opens all day long: it doesn't count as visiting the site
    if (!('noVisit' in body.dataset)) localStorage.setItem('last-visit', new Date().toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16));
  } catch {}
  if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(since)) since = '';

  /* The site only changes when the home server pulls a new image, so a
     commit made before the last visit can still be new to the visitor if it
     went live afterwards. So the browser also remembers which build of the
     data it last saw: when /stats.json was generated (seen-build) and the
     page dates in /updated.json (seen-updated). Both are fixed for the tab
     session, like `since`. sinceData is the earlier of the last visit and
     that build's time: commits after it are new to this visitor. */
  let sinceData = since, seenUpdated = null;
  try {
    let b = sessionStorage.getItem('since-build');
    if (b === null) { b = localStorage.getItem('seen-build') || ''; sessionStorage.setItem('since-build', b); }
    let u = sessionStorage.getItem('since-updated');
    if (u === null) { u = localStorage.getItem('seen-updated') || ''; sessionStorage.setItem('since-updated', u); }
    const built = b ? new Date(b).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16) : '';
    if (since && /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(built) && built < since) sinceData = built;
    if (u) seenUpdated = JSON.parse(u);
  } catch {}
  const sawUpdated = (map) => { try { if (map && Object.keys(map).length) localStorage.setItem('seen-updated', JSON.stringify(map)); } catch {} };

  // /stats.json, fetched once per page however many scripts want it
  let statsP = null;
  const stats = () => (statsP ||= fetch('/stats.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((s) => { try { if (s?.generated) localStorage.setItem('seen-build', s.generated); } catch {} return s; }));

  window.Desk = Object.assign(window.Desk || {}, {
    since,
    sinceData,
    seenUpdated,
    sawUpdated,
    stats,
    crossDocVT, reduceMotion, readFlag, clearFlag, writeFlag, notify, openLauncher, openKeys, openWallpapers, copyWallLink,
    SITE: { PROJECTS, RESEARCH, PAGES },
    openFrom, closeDoc, setTitle, markWorkspace, deskSized, animate, WORKSPACES,
  });
})();

/* "updated <date>" in every page's footer, from /updated.json: the day the
   page's own content last changed in git (tools/site/build.mjs). */
(() => {
  const foot = document.querySelector('.doc-foot');
  if (!foot) return;
  const path = location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  fetch('/updated.json').then((r) => (r.ok ? r.json() : {})).then((d) => {
    const day = d[path];
    if (!day) return;
    const span = document.createElement('span');
    const t = document.createElement('time');
    t.dateTime = day;
    t.textContent = new Date(day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    span.append('updated ', t);
    foot.insertBefore(span, foot.children[1] || null);
  }).catch(() => {});
})();
