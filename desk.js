// desk.js — what every page shares, loaded on all of them.
//
//  - the bar: clock, awake/asleep dot, which section you are in
//  - moving about without reloading: a link to another page fetches it and
//    puts it beside the dust, so the dust can turn into the next shape. Every
//    page is still a real file that works by itself, and anything that goes
//    wrong here falls back to a normal page load
//  - the page panel: outline, reading progress, links to headings, q / Esc
//  - search (/ or Ctrl+K), the shortcuts sheet (?), the wallpaper picker,
//    notifications
//
// The home page's own scenes live in home.js. Everything talks through
// window.Desk.

(() => {
  const root = document.documentElement, body = document.body;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  // the page has to work without the dust too, should its file not arrive
  const Dust = window.Dust ||= (() => { root.classList.add('no-dust'); const nothing = () => {}; return { ok: false, has: nothing, show: nothing, room: nothing, dim: nothing, settle: nothing, warm: nothing, swipe: nothing }; })();
  const Desk = (window.Desk = window.Desk || {});
  const roomy = () => root.classList.contains('desk'); // the big-screen layout, see theme.js

  /* ------------------------------------------------------------------
     Site map (for search, the terminal and closing a page)
     ------------------------------------------------------------------ */
  const SECTIONS = [
    { id: 'home', name: '~', desc: 'hello · fastfetch · now' },
    { id: 'about', name: 'about', desc: 'about me · learning · tools' },
    { id: 'projects', name: 'projects', desc: 'things I’ve built' },
    { id: 'research', name: 'research', desc: 'experiments and write-ups' },
    { id: 'activity', name: 'activity', desc: 'GitHub graph and log' },
    { id: 'elsewhere', name: 'elsewhere', desc: 'now · uses · devices · shelf · solutions · wallpapers · stats · resources' },
    { id: 'contact', name: 'contact', desc: 'say hi · my time' },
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
    ['/research/tiny-lm/', 'What do tiny language models actually learn?', 'interpretability'],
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

  // which section a page belongs to: closing it goes back there
  const sectionFor = (path) => {
    if (path.startsWith('/research/')) return 'research';
    if (path === '/stats/') return 'activity';
    if (PROJECTS.some(([href]) => href === path)) return 'projects';
    return 'elsewhere';
  };

  // a slider or a box to tick takes no letters: the shortcuts go on working there
  const typing = (el) => el && el.closest && el.closest('input:not([type="range"], [type="checkbox"], [type="radio"]), textarea, select, [contenteditable="true"]');

  /* ------------------------------------------------------------------
     Clock + awake / asleep. The big clock and fastfetch are on the home page,
     which may arrive later, so they are looked up each time.
     ------------------------------------------------------------------ */
  const put = (id, text) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
  const tick = () => {
    const now = new Date();
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
    const hour = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/London' }));
    const asleep = hour >= 1 && hour < 9;
    put('profile-time', asleep ? `${t} · asleep` : `${t} UK`);
    put('fetch-time', asleep ? `${t} (asleep)` : t);
    document.querySelector('.bar .status-dot')?.classList.toggle('sleeping', asleep);
    // how far the visitor's clock is from mine, from the two wall-clock times
    // (both read as UTC: read as local times they are an hour out around a clock change)
    const wall = (tz) => Date.parse(`${now.toLocaleString('sv-SE', { timeZone: tz }).replace(' ', 'T')}Z`);
    const h = Math.round((wall() - wall('Europe/London')) / 36e5 * 4) / 4;
    const n = Math.abs(h), hrs = `${Math.floor(n)}${['', '¼', '½', '¾'][n % 1 * 4]} hour${n === 1 ? '' : 's'}`;
    // Firefox hiding who you are gives everyone Iceland's clock (UTC before that), so there the difference isn't known
    const gap = /^UTC$|Reykjavik$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? '' : h === 0 ? 'The same time as yours.' : `You’re ${hrs} ${h > 0 ? 'ahead of' : 'behind'} me.`;
    const barClock = document.querySelector('.bar-clock');
    if (barClock) barClock.title = `${gap} I’m probably ${asleep ? 'asleep' : 'awake'}.`.trim();
    put('ck-time', t);
    put('ck-date', `${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' })} · UK time`);
    put('ck-diff', `${gap} ${asleep ? 'I’m probably asleep, so I’ll see a message in the morning.' : 'I’m probably awake.'}`.trim());
    document.querySelectorAll('#footer-year').forEach((el) => { el.textContent = now.getFullYear(); });
  };
  // on the minute, and at once after the computer has slept
  let minute = 0;
  setInterval(() => { const m = Math.floor(Date.now() / 6e4); if (m !== minute) { minute = m; tick(); } }, 1000);
  addEventListener('pageshow', (e) => { if (e.persisted) tick(); }); // back on a page the browser had kept

  const markSection = (id) => document.querySelectorAll('.bar-nav a').forEach((a) => {
    if (a.dataset.ws === id) {
      a.setAttribute('aria-current', 'true');
      const nav = a.parentNode, at = (el) => el.offsetLeft - nav.offsetLeft; // the one before it stays in view: on a project's page that is "about"
      if (!roomy()) nav.scrollTo?.({ left: Math.max(at(a.previousElementSibling || a) - 14, at(a) + a.offsetWidth + 24 - nav.clientWidth), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    } else a.removeAttribute('aria-current');
  });

  /* ------------------------------------------------------------------
     Moving about
     ------------------------------------------------------------------ */
  // Two things can be on screen: the home page, and one page beside or over it.
  // The home page stays in the document while you read, so going back is instant.
  // what speaks of clicking or pointing says it for a finger: data-tap="tap one"
  const forFinger = (el) => { if (matchMedia('(pointer: coarse)').matches) el?.querySelectorAll('[data-tap]').forEach((n) => { n.textContent = n.dataset.tap; }); };
  let home = body.classList.contains('home') ? document.querySelector('main') : null;
  forFinger(home);
  let page = home ? null : { path: location.pathname, el: document.querySelector('main') };
  if (page) page.el.prepend(...document.head.querySelectorAll('style')); // its own styles, so they leave with it
  const alone = 'alone' in body.dataset; // /start/: a page for a browser's home button, nothing swaps in or out
  const clean = (path) => path.replace(/index\.html$/, '');
  const shapeFor = (el, path) => el?.dataset.shape || clean(path);

  // the room the dust has: next to an open page, or what home.js says
  const barEl = document.getElementById('bar');
  // Big screens show everything larger (--z in style.css), and on very wide ones the
  // sides are left empty: both are needed to measure in the window's own pixels
  const zoom = () => (roomy() && +getComputedStyle(root).getPropertyValue('--z')) || 1;
  const wide = () => (matchMedia('(min-width: 112.5em)').matches ? Math.max(0, (innerWidth - 2.2 * innerHeight) / 2) : 0);
  function room(name) {
    const top = barEl?.getBoundingClientRect().height || 0;
    if (!page) return Desk.homeRoom?.(name) ?? { left: 0, top, right: innerWidth, bottom: innerHeight * (roomy() ? 1 : 0.44) }; // while home.js is on its way; 0.44: the gap above a section (home.css)
    if (roomy()) { // above a long outline, not behind it
      const list = page.el.querySelector('.doc-toc')?.getBoundingClientRect().top || innerHeight;
      const edge = parseFloat(getComputedStyle(barEl || body).paddingLeft) * zoom() || 0; // clear of the window's edge, like everything else
      return { left: Math.max(wide(), edge * 0.7), top, right: innerWidth - page.el.getBoundingClientRect().width, bottom: Math.max(innerHeight * 0.68, Math.min(innerHeight - 20, list + 90)) };
    }
    const sheet = page.el.querySelector('.win-scroll, .err-body, .st-now')?.getBoundingClientRect().top ?? 0;
    const row = page.el.querySelector(':scope > .win-head')?.offsetHeight || 0; // the path and the buttons, over the end of the gap
    const tall = row ? sheet - row - page.el.getBoundingClientRect().top : alone ? innerHeight * 0.34 - top * 0.5 : innerHeight * 0.38; // the gap itself: innerHeight grows when a phone's address bar slides away
    return sheet < top + 20 ? null : { left: 0, top: sheet - tall + (row ? top - row : top * 0.6), right: innerWidth, bottom: sheet - row * 0.6 };
  }
  Dust.room(room);
  Dust.dim(() => (roomy() ? [barEl, ...(page ? [page.el.querySelector('.doc-toc, .err-body') || (alone ? page.el : null)] : Desk.homeQuiet?.() || [])] : [])); // on phones the words have solid ground

  const texts = new Map(); // path → its HTML, fetched once
  const fetchPage = (path) => {
    if (!texts.has(path)) {
      texts.set(path, fetch(location.origin + path).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${path}: ${r.status}`)))));
      texts.get(path).catch(() => texts.delete(path));
    }
    return texts.get(path);
  };

  // a link this file can follow by itself: a page of this site, not a file. A path
  // that starts with // would be read as another site's address, so never those.
  const mine = (url) => url.origin === location.origin && !alone && /\/$|\/index\.html$/.test(url.pathname) && url.pathname !== '/start/' && !url.pathname.startsWith('//');

  const EVERYWHERE = /^\/(theme|desk|effects)\.js$|^\/dust\//; // already running
  // Scripts that came in as text don't run, so they are made again, in order
  function runScripts(from, into) {
    for (const old of from) {
      const s = document.createElement('script');
      if (old.src || old.getAttribute('src')) {
        const url = new URL(old.getAttribute('src'), location.origin);
        if (EVERYWHERE.test(url.pathname)) continue;
        s.src = url.href;
        s.async = false;
      } else if (!old.type || old.type === 'text/javascript') s.textContent = old.textContent;
      else continue;
      into.append(s);
    }
  }
  const styled = new Map(); // style sheet → when it is there: a second click has to wait for it as well
  const sheets = (doc) => Promise.all([...doc.querySelectorAll('link[rel="stylesheet"]')].map((l) => {
    const href = l.getAttribute('href');
    if (!styled.has(href)) styled.set(href, document.querySelector(`link[rel="stylesheet"][href="${CSS.escape(href)}"]`) ? null
      : new Promise((done, fail) => { const n = document.createElement('link'); n.rel = 'stylesheet'; n.href = href; n.onload = done; n.onerror = () => { n.remove(); styled.delete(href); fail(new Error(`${href} didn’t load`)); }; document.head.append(n); })); // no page without its styles: the one you have stays
    return styled.get(href);
  }));
  // A tab can stay open while the site is updated. A page that comes with newer versions of these
  // than the ones running here gets a fresh start, instead of old scripts and styles under new words
  const shared = (doc) => [...doc.querySelectorAll('script[src], link[rel="stylesheet"]')].map((n) => n.getAttribute('src') || n.getAttribute('href')).filter((u) => /^\/(theme\.js|desk\.js|style\.css|dust\/)/.test(u)).join(' ');
  const running = shared(document);
  const check = (doc) => { if (shared(doc) !== running) throw new Error('the site has been updated'); };

  // what a share button reads: these change with the page
  const HEAD = [['link[rel="canonical"]', 'href'], ['meta[name="description"]', 'content'], ['meta[property="og:url"]', 'content']];
  const headOf = (d) => HEAD.map(([q, a]) => d.querySelector(q)?.getAttribute(a));
  const setHead = (v) => HEAD.forEach(([q, a], i) => { if (v?.[i]) document.querySelector(q)?.setAttribute(a, v[i]); });
  let homeHead = home ? headOf(document) : null;

  let going = 0; // counts visits, so a slow one can't land on top of a newer one
  // Where you were goes into the history entry you are leaving, so Back can put you there again
  let saving = 0, moving = false; // moving: the address is the next page's already, the screen still the last one's
  const saveScroll = () => {
    clearTimeout(saving);
    const y = !roomy() ? scrollY : page?.el.querySelector('.win-scroll')?.scrollTop;
    if (y !== undefined && !moving) try { history.replaceState({ ...history.state, y: Math.round(y) }, ''); } catch { /* Safari allows 100 of these in ten seconds */ }
  };
  document.addEventListener('scroll', () => { clearTimeout(saving); saving = setTimeout(saveScroll, 250); }, { passive: true, capture: true });
  addEventListener('pagehide', saveScroll);
  // held there for a moment, since a page is still growing while its pictures and demos start
  let held = 0;
  function scrollBack(y) {
    const id = ++held, on = page, box = (roomy() && on.el.querySelector('.win-scroll')) || window, until = performance.now() + 2500;
    const hold = () => {
      if (id !== held || page !== on) return;
      box.scrollTo({ top: y || 0, behavior: 'instant' });
      if (y !== undefined && performance.now() < until) requestAnimationFrame(hold); // at the very top as well: a #part in the address would pull it down
    };
    hold();
  }
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => { held++; }, { passive: true, capture: true });
  // you went somewhere else on the home page: a page still on its way shouldn't open over it
  const stay = () => { going++; moving = false; root.classList.remove('loading'); };

  async function visit(href, { pop = false, back = false, part = '' } = {}) {
    const url = new URL(href, location.href), path = clean(url.pathname), id = ++going;
    if (!mine(url)) { location.href = url.href; return; }
    const words = url.hash.startsWith('#:~:') && plain(url.hash.split('text=')[1] || ''); // a search hit: go to these words
    if (page && path === clean(page.path)) { // somewhere else on the same page
      stay();
      if (words) { held++; root.classList.remove('bare'); showWords(page.el.querySelector('article') || page.el, words, part); return; }
      if (!pop && url.hash !== location.hash) { saveScroll(); history.pushState({ from: 'page', at: history.state?.at }, '', path + url.search + url.hash); window.__wall?.keep(); }
      if (url.hash) page.land?.(url.hash.slice(1)); else scrollBack();
      return;
    }
    try { history.scrollRestoration = 'manual'; } catch {}
    const slow = setTimeout(() => { if (id === going) root.classList.add('loading'); }, 250);
    try {
      if (path === '/') { await goHome(url, { pop, back, id }); return; }
      const doc = new DOMParser().parseFromString(await fetchPage(path), 'text/html'), el = doc.querySelector('main');
      if (!el) throw new Error('no <main>');
      check(doc);
      await sheets(doc);
      if (id !== going) return;
      if (!pop) {
        saveScroll();
        history.pushState({ from: page ? clean(page.path) : 'home', at: page ? undefined : Desk.home?.section }, '', path + url.search + (words ? '' : url.hash));
        window.__wall?.keep();
      }
      const beside = !!page, was = page && clean(page.path);
      leave();
      root.classList.remove('bare'); // a page you can't see is no use
      const styles = [...doc.querySelectorAll('style')].filter((s) => !el.contains(s));
      const scripts = [...doc.querySelectorAll('script')].filter((s) => doc.body.contains(s) && !el.contains(s));
      const inside = [...el.querySelectorAll('script')];
      el.prepend(...styles);
      document.title = doc.title;
      setHead(headOf(doc));
      for (const k of Object.keys(body.dataset)) delete body.dataset[k];
      Object.assign(body.dataset, doc.body.dataset);
      hideHome(true);
      (home || barEl).after(el);
      page = { path, el, came: performance.now() };
      moving = false;
      runScripts(inside.filter((s) => !s.type || s.type === 'text/javascript'), el);
      scrollBack(); // from the top, whatever becomes of the #part or the words
      start(page, { words, part });
      runScripts(scripts, el);
      enter(el, beside);
      if (pop && typeof history.state?.y === 'number') scrollBack(history.state.y);
      if (pop && was) { // the keys go on from the link you left by, as on the home page. Previous and next come with their script
        const seen = (a) => { const b = a.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; };
        const resume = () => requestAnimationFrame(() => { if (document.activeElement?.matches('[tabindex="-1"]')) [...el.querySelectorAll(`a[href="${was}"]`)].find(seen)?.focus({ preventScroll: true }); });
        resume();
        el.addEventListener('load', resume, { capture: true, signal: page.stop.signal });
      }
    } catch (e) {
      // no connection, a wifi without internet, the server starting again: the ordinary way would only swap this page for an error
      const up = pop || (navigator.onLine && await fetch('/robots.txt', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok, () => false));
      if (id !== going) return;
      if (!up) { notify({ title: navigator.onLine ? 'can’t reach the site' : 'you’re offline', body: 'that page needs the internet; this one still works' }); return; }
      console.warn('opening it the ordinary way:', e);
      if (url.href === location.href) location.reload(); else location.href = url.href; // the same address with a # in it would do nothing
    } finally {
      clearTimeout(slow);
      if (id === going) root.classList.remove('loading');
    }
  }

  function hideHome(yes) {
    if (!home) return;
    root.classList.toggle('reading', yes);
    home.inert = yes;
    if (yes) home.removeAttribute('id'); else home.id = 'main'; // the skip link goes to whichever is open
  }
  // take the open page away: its listeners and timers stop with its signal
  const nowhere = document.implementation.createHTMLDocument('');
  function leave(slide) {
    if (!page) return;
    const { el, stop } = page;
    document.querySelector('.lightbox.visible .lb-close')?.click(); // its picture goes with it
    restingOn = '';
    stop?.abort();
    el.querySelectorAll('script').forEach((s) => nowhere.adoptNode(s)); // one still on its way must not run on the next page
    page = null;
    if (!slide || reduceMotion.matches || !roomy() || !el.animate) { el.remove(); return; }
    el.inert = true;
    el.removeAttribute('id');
    el.querySelector('.doc-toc')?.remove(); // the names of the section come back in its place
    el.animate([{ transform: getComputedStyle(el).transform }, { transform: 'translateX(103%)' }], { duration: 300, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'forwards' }).finished.finally(() => el.remove());
  }
  function enter(el, beside) {
    if (reduceMotion.matches || !el.animate) return;
    if (!beside && roomy()) { slide = el.animate([{ transform: 'translateX(103%)' }, { transform: 'none' }], SLIDE); slide.finished.then(() => Dust.settle(), () => {}); steady(el); }
    else el.querySelector('.doc, .err-body')?.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
  }

  // Inside something that moves, what is fixed to the window moves along. The outline goes the
  // other way by as much, and so comes in where it stays: not over the words, to jump at the end
  const SLIDE = { duration: 560, easing: 'cubic-bezier(.22, .9, .2, 1)' };
  let slide = null;
  function steady(el) {
    const toc = el.querySelector('.doc-toc');
    if (!toc || slide?.playState !== 'running' || slide.effect.target !== el) return;
    const { width } = el.getBoundingClientRect(), by = (x) => `translateX(${-(innerWidth - width + x) / zoom()}px)`;
    const a = toc.animate([{ opacity: 0, transform: by(width * 1.03) }, { opacity: 1, transform: by(0) }], SLIDE);
    slide.ready.then((s) => { if (a.startTime !== s.startTime) a.startTime = s.startTime; }, () => {}); // one that came later joins in half-way
  }

  // the home page, brought in now if this tab started on another page
  async function goHome(url, { pop, id }) {
    const section = Desk.sectionIn(url) || 'home', from = page?.path;
    if (!home) {
      const doc = new DOMParser().parseFromString(await fetchPage('/'), 'text/html'), el = doc.querySelector('main');
      check(doc);
      await sheets(doc);
      if (id !== going) return;
      const scripts = [...doc.querySelectorAll('body > script')];
      if (!pop) { saveScroll(); history.pushState(null, '', url.pathname + url.search); }
      home = el;
      forFinger(home);
      leave(true);
      body.classList.add('home');
      barEl.after(home);
      hideHome(false);
      root.classList.add('to-section'); // home.js says which one shows
      Desk.arriveAt = { section, from, y: pop ? history.state?.y : null };
      if (!roomy()) scrollTo({ top: Desk.arriveAt.y ?? (section === 'home' ? 0 : document.getElementById(section).offsetTop), behavior: 'instant' }); // or the first section shows until home.js is here
      moving = false;
      document.title = homeTitle = doc.title;
      setHead(homeHead = headOf(doc));
      document.dispatchEvent(new CustomEvent('page', { detail: { el: home } }));
      runScripts(scripts, home);
      home.querySelector('script[src*="/home.js"]')?.addEventListener('error', () => location.reload()); // no section shows without it. Loaded in full, they all do (theme.js)
      tick();
    } else {
      if (!pop) { saveScroll(); history.pushState(null, '', url.pathname + url.search); }
      leave(true);
      hideHome(false);
      document.title = homeTitle;
      setHead(homeHead);
      const y = pop ? history.state?.y : null;
      moving = false;
      Desk.home?.show(section, { from, y });
      Dust.settle(); // the same shape has another place there: it goes as the page goes
    }
    body.dataset.ws = section;
    delete body.dataset.back;
    window.__wall?.keep();
  }
  let homeTitle = home ? document.title : 'Mark · markart.dev';

  // Close the open page. Back is really "back" if that is where you came from
  function closePage() {
    if (!page || moving) return; // the second click of a double click would go back twice
    if (alone) { location.href = `/?ws=${body.dataset.ws || 'home'}`; return; }
    const from = history.state?.from;
    if (from && (from === 'home' || from === body.dataset.back)) { saveScroll(); moving = true; history.back(); return; }
    visit(history.state?.at ? `/?ws=${history.state.at}` : body.dataset.back || `/?ws=${body.dataset.ws || sectionFor(clean(page.path))}`);
  }

  // the second click of a double click isn't meant for the picture or the link of the page the first one brought
  document.addEventListener('click', (e) => { if (e.detail > 1 && performance.now() - page?.came < 500 && page.el.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.hasAttribute('data-close')) { e.preventDefault(); closePage(); return; }
    if (a.target === '_blank' || a.hasAttribute('download') || a.getAttribute('href').startsWith('#')) return;
    const url = new URL(a.href);
    if (!mine(url)) return;
    e.preventDefault();
    const section = url.pathname === '/' && Desk.sectionIn(url);
    if (url.pathname === '/' && !page) {
      if (Desk.home) Desk.home.show(section || 'home', { push: true });
      else Desk.arriveAt = { ...Desk.arriveAt, section: section || 'home' }; // home.js is still on its way
    }
    else {
      if (section && a.matches(':focus-visible')) a.blur(); // by keyboard: the keys go along (showSection in home.js)
      visit(section ? `/?ws=${section}` : url.href);
    }
  });
  // fetched when the pointer reaches the link, so it is usually there by the click
  document.addEventListener('pointerover', (e) => {
    const a = e.target.closest?.('a[href]');
    if (!a || a.target === '_blank') return;
    const url = new URL(a.href, location.href), path = clean(url.pathname);
    if (path === '/' || !mine(url) || path === location.pathname) return;
    fetchPage(path).catch(() => {});
    if (page) Dust.warm(path);
  }, { passive: true });
  // rest on a link to another page and the dust becomes that page, as in the list under Elsewhere.
  // It takes a move to begin: pointerover also comes when a page opens or scrolls under a pointer at rest
  let resting = 0, restingOn = '';
  for (const ev of ['pointerover', 'pointermove']) document.addEventListener(ev, (e) => {
    if (!page || !roomy() || e.pointerType !== 'mouse') return;
    const a = e.target.closest?.('article a[href], .prev-next a[href]'), url = a && a.target !== '_blank' && new URL(a.href, location.href), path = url && mine(url) ? clean(url.pathname) : '', at = page;
    const to = ev === 'pointermove' && path && path !== clean(page.path) && Dust.has(path) ? path : '';
    if (to === restingOn) return;
    restingOn = to;
    clearTimeout(resting);
    resting = setTimeout(() => { if (page === at) Dust.show(to || shapeFor(at.el, at.path)); }, to ? 260 : 420);
  }, { passive: true });
  // Going back to a page, Chrome refills its sliders and boxes after the demos have
  // read them. Tell the demos, so what they show matches what the controls say.
  {
    const now = (c) => (c.type === 'checkbox' ? c.checked : c.value);
    let before = [];
    document.addEventListener('DOMContentLoaded', () => { before = [...document.querySelectorAll('main :is(input, select, textarea)')].map((c) => [c, now(c)]); });
    addEventListener('pageshow', () => {
      for (const [c, was] of before) if (now(c) !== was) for (const kind of ['input', 'change']) c.dispatchEvent(new Event(kind, { bubbles: true }));
      before = [];
    });
  }
  addEventListener('popstate', () => {
    if (alone) return;
    moving = false;
    window.__wall?.keep(); // it may have changed since this address was left
    overlays.forEach(closeOverlay); // search or a picture belongs to the page you are leaving
    document.querySelector('.lightbox.visible .lb-close')?.click();
    const path = clean(location.pathname);
    if (path === '/' && !page) {
      stay();
      if (location.hash && !sectionNamed(location.hash.slice(1))) return; // the skip link, say: the browser has gone there itself
      Desk.home?.show(Desk.sectionIn(new URL(location.href)) || 'home', { item: history.state?.item, y: history.state?.y });
      return;
    }
    if (page && path === clean(page.path)) {
      stay();
      if (location.hash) page.land?.(location.hash.slice(1), history.state?.y);
      else if (roomy() || history.scrollRestoration === 'manual') scrollBack(history.state?.y);
      return;
    }
    moving = true;
    clearTimeout(saving);
    visit(location.href, { pop: true });
  });
  // /#projects, /?ws=projects and a few old names for them
  const OLD_NAMES = { intro: 'home', stack: 'about', contributions: 'activity', resources: 'elsewhere', badges: 'contact' };
  const plain = (text) => { try { return decodeURIComponent(text); } catch { return ''; } }; // a bad escape throws, and that would stop the page
  const sectionNamed = (text) => {
    const name = plain(text).toLowerCase(), id = Object.hasOwn(OLD_NAMES, name) ? OLD_NAMES[name] : name;
    return SECTIONS.some((s) => s.id === id) ? id : '';
  };
  const sectionIn = (url) => sectionNamed(url.hash.slice(1)) || sectionNamed(url.searchParams.get('ws') || '');

  /* ------------------------------------------------------------------
     A page in its panel: run once for every page that opens
     ------------------------------------------------------------------ */
  function start(p, { words, part, first } = {}) {
    const { el } = p, stop = (p.stop = new AbortController()), { signal } = stop;
    const scroller = el.querySelector('.win-scroll'), article = el.querySelector('article');
    const scrollEl = () => (roomy() && scroller ? scroller : document.scrollingElement);
    const onScroll = (fn) => {
      let waiting = 0;
      const run = () => { waiting = 0; fn(); };
      const ask = () => { if (!waiting) waiting = requestAnimationFrame(run); };
      scroller?.addEventListener('scroll', ask, { passive: true, signal });
      addEventListener('scroll', ask, { passive: true, signal });
      return ask;
    };
    Desk.page = { el, signal };
    forFinger(el);
    markSection(body.dataset.ws || sectionFor(clean(p.path)));
    Dust.show(shapeFor(el, p.path));
    // so Space and Page Down scroll it right away
    if (scroller) { scroller.setAttribute('role', 'region'); scroller.setAttribute('aria-label', el.querySelector('h1')?.textContent.trim() || document.title); }
    if (scroller && (roomy() ? !first || !location.hash : !first)) keysTo(scroller);

    const prog = el.querySelector('.win-progress');
    const fill = prog && onScroll(() => {
      const s = scrollEl(), max = Math.max(1, s.scrollHeight - s.clientHeight);
      prog.style.setProperty('--progress', Math.min(1, s.scrollTop / max).toFixed(4));
    });
    if (fill && window.ResizeObserver) new ResizeObserver(fill).observe(el.querySelector('.doc') || el); // reloaded halfway down, or the page grew: nothing scrolls then

    // Turning a tablet or tiling the window swaps what scrolls (the panel or the
    // whole document): what stood at the top goes back there
    let at = null, off = 0, rest = 0;
    const under = () => barEl.getBoundingClientRect().height + (roomy() ? 46 * zoom() : 0);
    const note = () => {
      const line = under();
      at = scrollEl().scrollTop > 60 ? [...article.querySelectorAll('h1, h2, h3, p, li, pre, tr, figure')].find((e) => e.getBoundingClientRect().bottom > line + 4) : null;
      off = at ? at.getBoundingClientRect().top - line : 0;
    };
    if (article) onScroll(() => { clearTimeout(rest); rest = setTimeout(note, 120); }); // once it rests: it goes through the whole page
    document.addEventListener('layout-change', () => { if (at) scrollEl().scrollTop += (at.getBoundingClientRect().top - under() - off) / zoom(); }, { signal });

    // The button back names where it goes: about, activity and the first screen open pages too
    const up = el.querySelector('.win-head a.win-btn[data-close]'), at0 = history.state?.at;
    if (up && at0 && (at0 !== body.dataset.ws || body.dataset.back)) { up.lastChild.data = at0; up.href = `/#${at0}`; }
    // ↗ opens a new tab everywhere, as on the home page
    article?.querySelectorAll('a[href^="http"]:not([target], [href*="//markart.dev"])').forEach((a) => { a.target = '_blank'; a.rel = 'noopener'; });

    let heads = article ? [...article.querySelectorAll('h2')] : [];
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
        while (el.querySelector(`#${CSS.escape(id)}`)) id = `${base}-${n++}`;
        h.id = id;
      }
    });

    // the heading a link landed on lights up for a moment
    let lit = 0;
    const light = (id) => {
      const h = heads.find((x) => x.id === id);
      if (!h) return;
      heads.forEach((x) => x.classList.remove('is-landed'));
      h.classList.add('is-landed');
      clearTimeout(lit);
      lit = setTimeout(() => h.classList.remove('is-landed'), 1400);
    };
    const find = (hash) => { const id = plain(hash); return id ? el.querySelector(`#${CSS.escape(id)}`) : null; };
    p.land = (hash, y) => { // y: where you had read on to from there, when you come back
      held++;
      const t = find(hash);
      unfold(t);
      if (typeof y === 'number') scrollBack(y); else t?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      if (t) keysTo(t);
      light(t?.id);
    };
    // { and }: the heading before or after the one at the top, or the one you just went to
    let hopped = -1e3;
    p.hop = (d) => {
      const list = heads.filter((h) => h.offsetParent), top = (h) => h.getBoundingClientRect().top - under(), s = scrollEl(), now = performance.now(), a = list.indexOf(document.activeElement);
      const there = a >= 0 && (now - hopped < 700 || (s.scrollTop + s.clientHeight >= s.scrollHeight - 4 && top(list[a]) > -9)); // the last few can't reach the top
      const to = list[there ? a + d : d > 0 ? list.filter((h) => top(h) < 40 * zoom()).length : list.filter((h) => top(h) < -9).length - 1];
      hopped = now;
      if (to) p.land(to.id); else if (d < 0) { scroller?.focus({ preventScroll: true }); scrollPage(-Infinity); }
    };
    const here = plain(location.hash.slice(1));
    if (here && (!first || performance.getEntriesByType('navigation')[0]?.type === 'navigate')) {
      const late = (!first || !idsBefore.has(here)) && el.querySelector(`#${CSS.escape(here)}`);
      if (late) {
        unfold(late);
        late.scrollIntoView();
        keysTo(late);
        // again once fonts and pictures have settled, unless the reader has moved on
        const then = held, again = () => document.fonts.ready.then(() => { if (then === held && !signal.aborted) late.scrollIntoView(); });
        if (document.readyState === 'complete') setTimeout(again, 250); else addEventListener('load', again, { once: true, signal });
      }
      light(here);
    }
    if (words) showWords(article || el, words, part);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('a[href^="#"]:not(.h-link)');
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
      const id = a.getAttribute('href').slice(1);
      if (!find(id)) return;
      e.preventDefault();
      if (location.hash !== `#${id}`) { saveScroll(); history.pushState({ ...history.state, from: 'page', y: undefined }, '', `#${id}`); }
      p.land(id);
    }, { signal });

    // the # in front of a heading copies a link to it. Only for pointers: the
    // outline has the same links for the keyboard and screen readers.
    heads.forEach((h) => {
      if (h.closest('.no-link')) return;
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
        light(h.id);
        let ok = false;
        try { await navigator.clipboard.writeText(location.href); ok = true; } catch {}
        notify({ app: 'link', title: ok ? 'link copied' : 'couldn’t copy', body: ok ? location.href.replace(/^https?:\/\//, '') : 'the link is in the address bar', timeout: 2600 });
      });
      h.prepend(a);
    });

    // Outline from the article's h2s. A page whose headings come later asks for it then
    const outline = Desk.page.outline = () => {
      if (article) heads = [...article.querySelectorAll('h2')];
      if (heads.length < 3 || el.querySelector('.doc-toc')) return;
      const toc = document.createElement('nav');
      toc.className = 'doc-toc';
      toc.setAttribute('aria-label', 'On this page');
      const ol = document.createElement('ol');
      heads.forEach((h) => {
        const li = document.createElement('li'), a = document.createElement('a');
        a.href = `#${h.id}`;
        a.textContent = h.textContent;
        li.append(a);
        ol.append(li);
      });
      toc.append(ol);
      el.prepend(toc);
      steady(el);

      const links = [...toc.querySelectorAll('a')];
      // the one you clicked stays marked until you move, even if it can't reach the top
      let went = '';
      toc.addEventListener('click', (e) => { went = e.target.closest('a')?.hash.slice(1) || ''; mark(); });
      for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'popstate']) addEventListener(ev, (e) => { if (!e.target.closest?.('.doc-toc')) went = ''; }, { passive: true, signal });
      const mark = () => {
        const s = scrollEl(), line = Math.min(s.clientHeight * 0.3, 200) * zoom();
        // a short last section can never reach the line, so at the very bottom it counts
        const end = s.scrollHeight > s.clientHeight + 4 && s.scrollTop + s.clientHeight >= s.scrollHeight - 4;
        let on = heads[0];
        for (const h of heads) if (h.getBoundingClientRect().top < line) on = h;
        if (end) on = heads.at(-1);
        if (went) on = heads.find((h) => h.id === went) || on;
        links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === `#${on.id}`));
      };
      onScroll(mark);
      mark();
    };
    outline();
    el.querySelectorAll('button[data-close]').forEach((b) => b.addEventListener('click', closePage));
    el.querySelectorAll('[data-launch]').forEach((b) => b.addEventListener('click', openLauncher));

    // "updated <date>" in the footer, from /updated.json: the day the page's own
    // content last changed in git (tools/site/build.mjs)
    const foot = el.querySelector('.doc-foot');
    if (foot) file('/updated.json').then((d) => {
      const day = d[clean(p.path).replace(/\/?$/, '/')];
      if (!day) return;
      const span = document.createElement('span'), t = document.createElement('time');
      t.dateTime = day;
      t.textContent = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
      span.append('updated ', t);
      foot.insertBefore(span, foot.children[1] || null);
    }).catch(() => {});
    tick();
    if (!first) document.dispatchEvent(new CustomEvent('page', { detail: { el, signal } }));
    setTimeout(() => Dust.settle(), 60);
  }

  // the next Tab goes on from here, or will once the search you are typing in closes
  const keysTo = (t) => { if (t.tabIndex < 0) t.tabIndex = -1; if (openOverlayEl()) lastFocus = t; else t.focus({ preventScroll: true }); };
  const unfold = (t) => { for (let d = t?.parentElement.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }; // the transcript of agent-debate, say

  // Search found these words in a page that was swapped in, where the browser's
  // own #:~:text= doesn't work: scroll to them and light them up
  let foundFor = 0;
  function showWords(el, words, part) {
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('script, style, noscript, [hidden]') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    const nodes = [];
    let all = '', was;
    while (walk.nextNode()) {
      const n = walk.currentNode, box = n.parentElement.closest(':not(:is(a, abbr, b, cite, code, em, i, kbd, small, strong, sub, sup, time, var):not([class]), .nw)');
      if (box !== was && all && !all.endsWith(' ')) { all += ' '; nodes.push([n, 0]); } // the next cell of a table is another word, as in tools/site/text.mjs
      was = box;
      for (let i = 0; i < n.data.length; i++) { // every run of white space counts as one space
        const space = /\s/.test(n.data[i]);
        if (space && (all.endsWith(' ') || !all)) continue;
        all += space ? ' ' : n.data[i];
        nodes.push([n, i]);
      }
    }
    // from the heading the result named, if it is there
    const h = part && [...el.querySelectorAll('h2')].find((x) => x.textContent.replace(/^#/, '').trim() === part);
    const top = h && h.matches('span:first-child + h2') ? h.previousElementSibling : h; // its label counts as part of it
    const from = h ? nodes.findIndex(([n]) => top.contains(n)) : 0, low = all.toLowerCase(), w = words.toLowerCase();
    const place = (t) => { const at = placeOf(t, w, true); return at < 0 ? anywhere(t, w) : at; }; // "LED", not "ledger" or the end of "scheduled"
    let at = place(low.slice(Math.max(0, from)));
    at = at < 0 ? place(low) : at + Math.max(0, from);
    if (at < 0) { if (h) for (const ms of [0, 300]) setTimeout(() => h.scrollIntoView(), ms); return; }
    unfold(nodes[at][0]);
    const range = document.createRange(), last = nodes[at + words.length - 1];
    const aim = () => { range.setStart(...nodes[at]); range.setEnd(last[0], last[1] + 1); };
    aim();
    if (window.CSS?.highlights && window.Highlight) {
      CSS.highlights.set('found', new Highlight(range));
      clearTimeout(foundFor); // or the last search's six seconds would end this one's
      foundFor = setTimeout(() => CSS.highlights.delete('found'), 6000);
    }
    const go = () => {
      aim(); // copy.js puts a box round every listing, and a range loses what is moved
      const p = range.startContainer.parentElement, pre = p.closest('pre'), box = (roomy() && p.closest('.win-scroll')) || document.scrollingElement, z = zoom();
      if (!range.getClientRects().length) return; // a part that phones don't show
      p.scrollIntoView({ block: 'center', behavior: 'instant' });
      // the middle of a long listing isn't where the words are, and a line of code can go on past the edge
      let b = range.getBoundingClientRect();
      if (pre) {
        const edge = pre.getBoundingClientRect();
        if (b.top < edge.top || b.bottom > edge.bottom) pre.scrollTop += (b.top - edge.top - edge.height / 2) / z;
        if (b.right > edge.right - 10) pre.scrollLeft += (b.left - edge.left - 40) / z;
        b = range.getBoundingClientRect();
      }
      if (b.top < 100 || b.bottom > innerHeight - 40) box.scrollTop += (b.top - innerHeight / 2) / z;
    };
    go();
    keysTo(range.startContainer.parentElement);
    const then = held;
    setTimeout(() => { if (then === held) go(); }, 300);
    setTimeout(aim, 1500); // on a slow line copy.js comes later
  }

  /* ------------------------------------------------------------------
     Notifications, top right under the bar
     ------------------------------------------------------------------ */
  // there from the start, or a screen reader misses the first message; and only the new one is read
  const notifyStack = document.createElement('div');
  notifyStack.className = 'notify-stack';
  notifyStack.setAttribute('role', 'status');
  notifyStack.setAttribute('aria-live', 'polite');
  notifyStack.setAttribute('aria-atomic', 'false');
  body.appendChild(notifyStack);
  // one comes or goes: the others move over to their new places instead of jumping there
  function shuffle(change) {
    const was = [...notifyStack.children].map((n) => [n, n.getBoundingClientRect().top]);
    change();
    if (!reduceMotion.matches) for (const [n, y] of was) {
      const by = n.isConnected && (y - n.getBoundingClientRect().top) / zoom();
      if (by) n.animate?.({ translate: [`0 ${by}px`, '0 0'] }, { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)', composite: 'add' });
    }
  }
  function notify({ app = 'markart.dev', title = '', body = '', timeout = 4200 } = {}) {
    const n = document.createElement('div');
    n.className = 'notify';
    n.style.setProperty('--life', `${timeout}ms`);
    n.innerHTML = '<p class="nt-app"></p><p class="nt-title"></p><p class="nt-body"></p><span class="nt-life" aria-hidden="true"></span>';
    n.querySelector('.nt-app').textContent = app;
    n.querySelector('.nt-title').textContent = title;
    const b = n.querySelector('.nt-body');
    if (body) b.textContent = body; else b.remove();
    if (!title) n.querySelector('.nt-title').remove();
    shuffle(() => {
      [...notifyStack.children].find((x) => x.textContent === n.textContent)?.remove(); // said again, not twice
      while (notifyStack.children.length >= 3) notifyStack.firstElementChild.remove(); // never more than three on screen
      notifyStack.appendChild(n);
    });
    let gone = false;
    const dismiss = () => {
      if (gone) return;
      gone = true;
      n.classList.add('is-leaving');
      setTimeout(() => shuffle(() => n.remove()), reduceMotion.matches ? 0 : 260);
    };
    n.addEventListener('click', dismiss);
    let t = setTimeout(dismiss, timeout);
    n.addEventListener('pointerenter', () => { clearTimeout(t); n.classList.add('is-held'); });
    n.addEventListener('pointerleave', () => { n.classList.remove('is-held'); t = setTimeout(dismiss, 1600); });
    return dismiss;
  }

  // a page's own script that never arrives leaves a list empty or buttons that do nothing: say so, once a page
  let missing = null;
  document.addEventListener('error', (e) => {
    const on = page?.el || home;
    if (e.target.tagName !== 'SCRIPT' || missing === on) return;
    missing = on;
    const bye = notify({ title: 'part of this page didn’t load', body: navigator.onLine ? 'reload it to try again. An ad blocker can be the reason too' : 'you’re offline, and the rest of it needs the internet', timeout: 9000 });
    page?.stop?.signal.addEventListener('abort', bye);
  }, true);

  /* ------------------------------------------------------------------
     Search, shortcuts and the wallpaper picker
     ------------------------------------------------------------------ */
  const overlays = [];
  function makeOverlay(label, inner) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" aria-label="${label}">${inner}</div>`;
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) { e.preventDefault(); closeOverlay(ov); } }); // or the click takes the focus it gives back
    body.appendChild(ov);
    overlays.push(ov);
    return ov;
  }
  let lastFocus = null, watcher = null;
  function openOverlay(ov) {
    overlays.forEach((o) => o !== ov && closeOverlay(o));
    lastFocus = document.activeElement;
    void ov.offsetWidth; // the first time it was made just now, and has to be somewhere to come from
    ov.classList.add('visible');
    // Back on an Android phone closes it, like Esc, instead of leaving the page
    if (window.CloseWatcher) { watcher = new CloseWatcher(); watcher.onclose = () => closeOverlay(ov); }
    notifyStack.querySelectorAll('.notify').forEach((n) => n.click()); // a message would lie on top of it
  }
  function closeOverlay(ov) {
    if (!ov.classList.contains('visible')) return;
    ov.classList.remove('visible');
    watcher?.destroy();
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    if (ov.contains(document.activeElement)) document.activeElement.blur(); // or the next key goes into a box you can't see
  }
  const openOverlayEl = () => overlays.find((o) => o.classList.contains('visible'));

  // --- Search ---
  const items = [
    ...SECTIONS.map((s, i) => ({ kind: `section ${i + 1}`, name: s.name === '~' ? '~ home' : s.name, desc: s.desc, section: s.id })),
    ...PROJECTS.map(([href, name, desc]) => ({ kind: 'project', name, desc, href })),
    ...RESEARCH.map(([href, name, desc]) => ({ kind: 'research', name, desc, href })),
    ...PAGES.map(([href, name, desc]) => ({ kind: 'page', name, desc, href })),
    { kind: 'action', name: 'wallpapers', desc: 'pick a wallpaper (every colour comes from it)', action: () => openWallpapers() },
    { kind: 'action', name: 'new wallpaper', desc: 'roll a random wallpaper + accent', action: () => window.__wall?.reroll() },
    { kind: 'action', name: 'light / dark', desc: 'switch the theme', action: () => window.__theme.toggle() },
    { kind: 'action', name: 'keybinds', desc: 'show keyboard shortcuts', action: () => openKeys() },
    { kind: 'action', name: 'terminal', desc: 'open the prompt on ~', action: () => toTerminal() },
    { kind: 'link', name: 'github', desc: 'github.com/markart25', href: 'https://github.com/markart25', external: true },
    // only when one is typed, and after everything else that has the word
    ...(window.__wall?.list || []).map((u) => ({ kind: 'wallpaper', name: window.__wall.name(u), desc: 'use this one', action: () => window.__wall.set(u), late: 45 })),
  ];
  // What people type that isn't in the name or the line beside it
  const ALSO = {
    '~ home': 'neovim vim uk russia',
    elsewhere: 'start page new tab',
    about: 'who are you who is mark old age live lives cv resume school gcse exams a-levels maths physics cs computer science geography french russia russian fpv drones learning timeline tools',
    projects: 'code work apps',
    activity: 'heatmap commits contributions streak calendar github',
    contact: 'email mail message discord time clock hire 88x31 badges buttons',
    mste: 'python curses nano aur text editor',
    vibe: 'python curses sleep caffeinate claude code',
    shellfish: 'rust ai ollama llm shell',
    markdots: 'dots hyprland linux arch rice waybar kitty wofi pywal config',
    'dice-bot': 'python discord',
    'home server': 'homelab self-hosting docker portainer nginx nextcloud vaultwarden cloudflare linux',
    labscreen: 'homelab python portainer 3d printer raspberry pi rpi',
    'blackjack-rust': 'card game casino',
    glare: 'webassembly wasm eye',
    'facial sentiment': 'python pytorch opencv face detection recognition neural network machine learning ml ai',
    'handheld GPS': 'c++ cpp arduino satellites electronics',
    'pico-adblocker': 'python micropython raspberry pi pihole pi-hole blocklist electronics',
    'markart.dev': 'website site source code dust javascript webgl',
    markfolio: 'astro react old first website site',
    tennis: 'csv table rust open source pull request',
    'unixporn-dots': 'hyprland rice open source pull request',
    'How compressible is English?': 'compression shannon entropy neural network python',
    'n-body simulation': 'nbody gravity stars galaxy',
    'Anti-fingerprinting browser': 'fingerprinting firefox tracking',
    'What do tiny language models actually learn?': 'lm lms llm transformer neural network ai machine learning ml',
    'Scaling laws on a laptop': 'language model neural network',
    'P vs NP through SAT solvers': '3-sat dpll',
    now: 'school studying currently latest', shelf: 'reading books book games manga chainsaw man ultrakill haste',
    uses: 'software linux arch os operating system', devices: 'laptop macbook pc hardware os operating system', stats: 'programming languages commits hours',
    solutions: 'aoc codeforces cses bio british informatics olympiad puzzles python', 'learn-linux': 'terminal shell bash commands',
    wallpapers: 'colours colors color scheme palette background themes picker change', 'new wallpaper': 'change', terminal: 'snake blackjack games', 'light / dark': 'light mode dark mode theme', keybinds: 'shortcuts keys easter egg konami secret',
  };
  for (const it of items) it.also = ALSO[it.name] || '';
  let launcher = null, input, list, nothing, sel = 0, shown = [];

  const simple = (t) => t.toLowerCase().replace(/[’‘]/g, "'"); // same length, so places in the text still match
  const score = (item, q) => {
    if (!q) return item.late ? 0 : 100;
    if (item.late) return Math.max(0, score({ ...item, late: 0 }, q) - item.late);
    const name = simple(item.name), hay = simple(`${item.name} ${item.kind} ${item.desc} ${item.href || ''}`);
    if (name.startsWith(q)) return 100 - name.length;
    if (placeOf(name, q) >= 0) return 80 - placeOf(name, q);
    if (placeOf(item.also, q, true) >= 0) return 65; // "laptop" is looking for the devices before "Scaling laws on a laptop"
    const start = q.length > 2; // "pi" is not looking for "picker"
    if (start && placeOf(item.also, q) >= 0) return 60;
    if (name.includes(q)) return 55; // "arch" is not looking for "research"
    if (placeOf(hay, q, !start) >= 0) return 50;
    if (hay.includes(q)) return 10;
    const letters = (t) => t.replace(/[^\p{L}\p{N}]/gu, ''), short = letters(q);
    return short.length > 2 && letters(name).includes(short) ? 20 : 0;
  };
  // Several words can stand anywhere, in any order: "rust projects", "how to install mste"
  const SMALL = /^(an?|all|and|any|are|at|can|did|do|does|for|from|go|have|he|his|how|i|in|is|it|made?|mark('?s)?|my|of|on|other|she|her|the|their|there|they|this|to|use|vs|was|what('?s)?|when|where|which|who|why|with|you|your)$/;
  const wordsOf = (q) => { const all = [...new Set(q.split(/\s+/).filter(Boolean))], big = all.filter((w) => !SMALL.test(w)); return big.length ? big : all; };
  const one = (w) => (w.length > 3 ? w.replace(/s$/, '') : w); // "projects" is looking for "project" too
  const scoreAll = (item, words) => { const s = words.map((w) => score(item, one(w))); return s.length && s.every((x) => x > 10) ? s.reduce((a, b) => a + b) / s.length / 2 : 0; };

  // Search inside pages: /search.json is every page's text, split at its
  // headings (tools/site/build.mjs). Fetched the first time the launcher
  // opens. A hit links to the page with a text fragment, so browsers that
  // support them scroll to the words and highlight them.
  let pageText = null, textFailed = false;
  function loadPageText() {
    if (pageText) return;
    pageText = [];
    textFailed = false;
    fetch('/search.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).then((d) => {
      pageText = d.map((p) => ({ ...p, s: p.s.map(([h, body]) => [h, body, simple(body)]) }));
    }).catch(() => { pageText = null; textFailed = true; }) // try again the next time it opens
      .then(() => { if (launcher?.classList.contains('visible') && input.value.trim()) renderLauncher(); });
  }
  // where q starts a word, or else anywhere: "rust" is not looking for "trust". whole: and ends it, give or take an s
  const inWord = /^[\p{L}\p{N}]/u;
  const placeOf = (text, q, whole) => {
    let at = text.indexOf(q);
    while (at >= 0 && (inWord.test(text[at - 1] || '') || (whole && inWord.test(text.slice(at + q.length).replace(q.length > 2 ? /^s/ : '', ''))))) at = text.indexOf(q, at + 1);
    return at;
  };
  const anywhere = (text, q) => { const at = placeOf(text, q); return at < 0 ? text.indexOf(q) : at; };
  function inPages(q, words) {
    if (!pageText) return [];
    for (const [w, find] of [[[q], placeOf], [[q], anywhere], [words.map(one), placeOf]]) {
      const hits = find === anywhere && q.length < 3 ? [] : hitsIn(w, find); // "ml" is not looking for "html"
      if (hits.length) return hits;
    }
    return [];
  }
  // how much a text is about w: a long one says everything once, and "example" is hardly "exam"
  const weight = (text, w) => {
    let n = 0;
    for (let at = -1; (at = text.indexOf(w, at + 1)) >= 0;) n += placeOf(text.slice(Math.max(0, at - 1), at + w.length + 2), w, true) >= 0 ? 4 : 1;
    return n / (1 + text.length / 2000);
  };
  function hitsIn(words, find) {
    const out = [], many = words.length > 1;
    for (const page of pageText) for (const [h, body, low] of page.s) {
      const head = simple(h), inHead = words.some((w) => find(head, w) >= 0);
      // the words the heading and the page's name leave for the text
      const rest = words.filter((w) => find(head, w) < 0 && !(many && find(simple(page.t), w) >= 0));
      const w = rest[0] || (inHead ? '' : words.find((x) => find(low, x) >= 0));
      if (w === undefined || rest.some((x) => find(low, x) < 0)) continue;
      if (!w) { // the heading itself
        out.push({
          kind: 'in page', part: h, name: `${page.t} › ${h}`, page, s: 99,
          desc: body.length > 110 ? `${body.slice(0, body.lastIndexOf(' ', 110))}…` : body,
          href: `${page.u}#:~:text=${encodeURIComponent(h).replace(/-/g, '%2D')}`,
        });
        continue;
      }
      // the snippet: whole words around the match
      const whole = placeOf(low, w, true), at = whole < 0 ? find(low, w) : whole;
      let a = Math.max(0, at - 40), b = Math.min(body.length, at + w.length + 70);
      if (a > 0) a = body.indexOf(' ', a) + 1;
      if (b < body.length) b = body.lastIndexOf(' ', b);
      // the fragment: the matched words in full, so the browser can find them
      let fa = body.lastIndexOf(' ', at) + 1, fb = body.indexOf(' ', at + w.length);
      if (fb < 0) fb = body.length;
      const frag = body.slice(fa, fb).replace(/[.,;:!?)”’"]+$/, '');
      out.push({
        kind: 'in page', part: h, name: h ? `${page.t} › ${h}` : page.t, page, s: inHead ? 98 : Math.min(97, weight(low, w)),
        desc: `${a > 0 ? '…' : ''}${body.slice(a, b)}${b < body.length ? '…' : ''}`,
        href: `${page.u}#:~:text=${encodeURIComponent(frag).replace(/-/g, '%2D')}`,
      });
    }
    // headings first, then where it is said most; two places from a page at most
    const from = new Map(), more = (p) => from.set(p, (from.get(p) || 0) + 1).get(p);
    return out.sort((x, y) => y.s - x.s).filter((x) => more(x.page) <= 2).slice(0, 12);
  }

  function found(q, words) {
    const named = items.map((it) => ({ it, s: score(it, q) || scoreAll(it, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    const good = named.filter((x) => x.s > 10), out = good.map((x) => x.it);
    if (q.length > 2 || (q.length > 1 && !good.length)) out.push(...inPages(q, words));
    return out.length ? out : named.map((x) => x.it);
  }

  // how many letters are wrong, missing, extra or swapped
  function slips(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  // only when nothing matches: the names one slip away from what was typed (two in a long word),
  // or with most of its words: "aoc 2025"
  function nearly(words) {
    const off = (it, q) => {
      if (score(it, one(q)) > 10) return 0;
      if (q.length < 4) return 3;
      const s = Math.min(...simple(`${it.name} ${it.name.replace(/\W/g, '')} ${it.kind} ${it.desc} ${it.also}`).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3).map((w) => slips(q, w)));
      return s <= (q.length > 7 ? 2 : 1) ? s : 3;
    };
    return items.map((it) => ({ it, s: words.reduce((n, w) => n + off(it, w), 0) }))
      .filter((x) => x.s < words.length * 3).sort((a, b) => a.s - b.s).slice(0, 6).map((x) => x.it);
  }

  // text, with the part that was searched for marked
  function marked(el, text, q, words) {
    const low = simple(text);
    let from = 0;
    for (const [at, w] of (low.includes(q) ? [q] : words.map(one)).map((w) => [w ? anywhere(low, w) : -1, w]).sort((a, b) => a[0] - b[0])) {
      if (at < from) continue;
      const hit = document.createElement('b');
      hit.className = 'li-hit';
      hit.textContent = text.slice(at, at + w.length);
      el.append(text.slice(from, at), hit);
      from = at + w.length;
    }
    el.append(text.slice(from));
  }

  function renderLauncher() {
    const q = simple(input.value.trim()).replace(/[?!.,]+$/, ''), words = wordsOf(q);
    shown = found(q, words);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    list.textContent = nothing.textContent = '';
    if (!shown.length) {
      const waiting = pageText && !pageText.length; // search.json is still on its way
      if (!waiting) shown = nearly(words);
      sel = 0;
      const li = document.createElement('li');
      li.className = 'launch-empty';
      li.textContent = waiting ? `looking for “${input.value}” inside the pages…` : `nothing matches “${input.value}”${textFailed ? ' in the names (the text of the pages didn’t load)' : ''}${shown.length ? '. close to it:' : ''}`;
      list.appendChild(li);
      nothing.textContent = li.textContent;
      input.setAttribute('aria-activedescendant', '');
      if (!shown.length) return;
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
      marked(row.children[1], it.name, q, words);
      marked(row.children[2], it.desc || '', q, words);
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
    if (it.action) it.action();
    else if (it.external) window.open(it.href, '_blank', 'noopener');
    else if (it.section) goSection(it.section);
    else visit(it.href, { part: it.part });
  }
  // to a section of the home page, from anywhere
  function goSection(id) {
    if (!page && Desk.home) Desk.home.show(id, { push: true, focus: true });
    else visit(`/?ws=${id}`);
  }
  async function toTerminal() {
    if (page) await visit('/?ws=home');
    for (let i = 0; i < 40 && !Desk.focusTerminal; i++) await new Promise((r) => setTimeout(r, 50));
    Desk.focusTerminal?.();
  }
  function openLauncher() {
    if (!launcher) {
      launcher = makeOverlay('Search', `
        <input class="launch-input" type="text"
               role="combobox" aria-expanded="true" aria-controls="launch-list" aria-autocomplete="list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go">
        <button class="win-btn win-close launch-close" type="button" aria-label="Close">${CROSS}</button>
        <ul class="launch-list" id="launch-list" role="listbox" aria-label="Results"></ul>
        <p class="visually-hidden" role="status"></p>
        <div class="launch-foot"><span>↑↓ move</span><span>⏎ open</span><span>esc close</span></div>`);
      input = launcher.querySelector('input');
      list = launcher.querySelector('ul');
      launcher.querySelector('.launch-close').addEventListener('click', () => closeOverlay(launcher));
      nothing = launcher.querySelector('[role="status"]'); // says it when nothing matches: the results speak for themselves
      input.addEventListener('input', () => { sel = 0; renderLauncher(); });
      input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || (/^[nj]$/.test(e.key) && e.ctrlKey)) { e.preventDefault(); sel = (sel + 1) % Math.max(1, shown.length); mark(); }
        else if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey) || (e.key === 'k' && e.ctrlKey && sel)) { e.preventDefault(); sel = (sel - 1 + shown.length) % Math.max(1, shown.length); mark(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (shown[sel]) run(shown[sel]); }
        else if (e.key === 'Escape') { e.preventDefault(); closeOverlay(launcher); }
        else if (e.key === 'Tab') { e.preventDefault(); }
      });
    }
    input.value = '';
    input.placeholder = innerWidth < 560 ? 'search every page and word…' : 'search projects, research, pages and every word in them…';
    sel = 0;
    renderLauncher();
    loadPageText();
    openOverlay(launcher);
    input.focus();
  }

  // --- Shortcuts ---
  let keys = null;
  const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function openKeys() {
    if (!keys) {
      keys = makeOverlay('Keyboard shortcuts', `
        <div class="win-head"><span class="wh-path">keybinds</span>
          <span class="wh-right"><button class="win-btn win-close" type="button" aria-label="Close">${CROSS}</button></span></div>
        <ul class="keys-list" tabindex="0">${document.getElementById('own-keys')?.innerHTML || `
          <li><kbd>1</kbd>–<kbd>7</kbd><span>go to a section</span></li>
          <li><kbd>scroll</kbd> <kbd>j</kbd> <kbd>k</kbd><span>next / previous, or down / up a page</span></li>
          <li><kbd>g</kbd> <kbd>g</kbd> / <kbd>G</kbd><span>first / last, or top / bottom of a page</span></li>
          <li><kbd>⏎</kbd><span>open the project or write-up on screen</span></li>
          <li><kbd>p</kbd> <kbd>n</kbd><span>previous / next one, from its page</span></li>
          <li><kbd>{</kbd> <kbd>}</kbd><span>previous / next heading on a page</span></li>
          <li><kbd>/</kbd> <kbd>Ctrl</kbd>+<kbd>K</kbd><span>search everything</span></li>
          <li><kbd>t</kbd><span>jump into the terminal</span></li>
          <li><kbd>q</kbd> <kbd>Esc</kbd><span>close the open page</span></li>
          <li><kbd>w</kbd><span>random wallpaper</span></li>
          <li><kbd>Shift</kbd>+<kbd>W</kbd><span>pick a wallpaper</span></li>
          <li><kbd>d</kbd><span>light / dark</span></li>
          <li class="k-dust"><kbd>f</kbd><span>just the dust, no words</span></li>
          <li><kbd>g</kbd> <kbd>h</kbd> / <kbd>p</kbd> / <kbd>c</kbd><span>go home / projects / contact</span></li>
          <li><kbd>?</kbd><span>this sheet</span></li>`}
        </ul>
        <p class="keys-hint">drag a shape to turn it. also try <span class="keys-code">↑↑↓↓←→←→BA</span></p>`);
      keys.querySelector('.win-close').addEventListener('click', () => closeOverlay(keys));
    }
    openOverlay(keys);
    requestAnimationFrame(() => keys.querySelector('.win-close').focus());
  }

  // --- Wallpaper picker ---
  // Thumbnails live in /wallpapers/thumbs/. Picking one changes the colours
  // right away behind the picker, so you can try a few.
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
        b.querySelector('img').src = W.thumb(url);
        b.querySelector('.wp-name').textContent = W.name(url);
        b.setAttribute('aria-label', `Wallpaper: ${W.name(url)}`);
        li.appendChild(b);
        grid.appendChild(li);
      });
      grid.style.setProperty('--half', Math.ceil(W.list.length / 2)); // two even rows on a big screen
      const mark = () => {
        const cur = W.current();
        if (document.activeElement?.matches('.wp-item.is-current')) grid.querySelector(`[data-url="${cur}"]`)?.focus(); // w: the keys go on from the new one
        grid.querySelectorAll('.wp-item').forEach((b) => {
          const on = b.dataset.url === cur;
          b.classList.toggle('is-current', on);
          b.setAttribute('aria-pressed', on);
        });
      };
      walls.markCurrent = mark;
      grid.addEventListener('click', (e) => {
        const b = e.target.closest('.wp-item');
        if (!b) return;
        grid.querySelectorAll('.wp-item').forEach((x) => x.classList.toggle('is-loading', x === b));
        W.set(b.dataset.url, { announce: false, done: () => { b.classList.remove('is-loading'); mark(); } });
      });
      walls.querySelector('.wp-random').addEventListener('click', () => W.reroll());
      walls.querySelector('.wp-share').addEventListener('click', () => copyWallLink());
      walls.querySelector('.win-close').addEventListener('click', () => closeOverlay(walls));
      document.addEventListener('wallpaper-change', () => { mark(); if (walls.classList.contains('visible')) grid.querySelector('.is-current')?.scrollIntoView({ block: 'nearest' }); });
      // arrow keys move through the grid by its real column count
      grid.addEventListener('keydown', (e) => {
        const items = [...grid.querySelectorAll('.wp-item')];
        const i = items.indexOf(document.activeElement);
        if (i < 0) return;
        const top = items[0].offsetTop;
        const cols = Math.max(1, items.filter((b) => b.offsetTop === top).length);
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, l: 1, h: -1, j: cols, k: -cols }[e.key];
        if (!step || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        const to = Math.min(items.length - 1, Math.max(0, i + step));
        if (Math.abs(step) === 1 || items[to].offsetTop !== items[i].offsetTop) items[to].focus(); // up from the top row stays there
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

  document.addEventListener('click', (e) => { if (e.target.closest('.bar [data-launch]')) openLauncher(); });
  // to what is open or showing, without a #main in the address
  document.querySelector('.skip-link')?.addEventListener('click', (e) => {
    const to = page ? page.el.querySelector('.win-scroll') || page.el : (roomy() && home?.querySelector('.ws.is-active')) || home;
    if (!to) return;
    e.preventDefault();
    if (!to.hasAttribute('tabindex')) to.tabIndex = -1;
    to.focus({ preventScroll: roomy() });
  });

  /* ------------------------------------------------------------------
     Keys that work everywhere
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
    let ov = openOverlayEl();
    const plainKey = !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target);
    // the keys on the sheet work while you read it: it closes and they do what it says
    if (ov && ov === keys && plainKey && /^[1-7jktwWdfgGpn{}/]$/.test(e.key)) {
      if (typing(lastFocus)) lastFocus = null; // or the letter lands in there
      closeOverlay(ov);
      ov = null;
    }
    if (ov) {
      if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && plainKey)) { e.preventDefault(); if (ov !== launcher) { closeOverlay(ov); openLauncher(); } return; }
      if (e.key === 'Escape' || (plainKey && (e.key === 'q' || (ov === keys && e.key === '?')))) { e.preventDefault(); closeOverlay(ov); }
      if (ov === walls && e.key === 'w' && !typing(e.target)) { e.preventDefault(); window.__wall?.reroll(); }
      if (ov === walls && e.key === 'c' && !e.ctrlKey && !e.metaKey && !typing(e.target)) { e.preventDefault(); copyWallLink(); }
      if (e.key === 'Tab' && ov !== launcher) { // stays among its own buttons
        const all = [...ov.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter((b) => b.offsetWidth), at = all.indexOf(document.activeElement), to = (at + (e.shiftKey ? -1 : 1) + all.length) % all.length;
        if (at < 0 || Math.abs(to - at) !== 1) { e.preventDefault(); all[at < 0 ? 0 : to]?.focus(); }
      }
      return;
    }
    if (e.altKey) return;

    // Ctrl+K works from inside a text box too; / there is just a slash
    if ((e.key === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !e.ctrlKey && !e.metaKey && !typing(e.target))) {
      e.preventDefault();
      openLauncher();
      return;
    }
    if (e.key === 'Escape' && !alone && typing(e.target) && !e.defaultPrevented && !e.isComposing) { e.target.blur(); return; } // out of the box: the keys are the page's again
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
    // nothing has the keys (you clicked the dust, or f hid what had them): they are for the page
    if (page && roomy() && e.target === body && /^( |Arrow|Page|Home|End)/.test(e.key)) page.el.querySelector('.win-scroll')?.focus({ preventScroll: true });
    if (e.key === '?') { e.preventDefault(); openKeys(); return; }
    if (e.key === 'W') { e.preventDefault(); openWallpapers(); return; }
    if (e.key === 'w') { window.__wall?.reroll(); return; }
    if (root.classList.contains('bare') && (e.key === 'Escape' || e.key === 'q')) { bare(false); return; }
    if (page && (e.key === 'q' || e.key === 'Escape')) { e.preventDefault(); closePage(); return; }

    if (e.key === 'g' && !gMode) {
      gMode = true;
      clearTimeout(gTimer);
      gTimer = setTimeout(() => (gMode = false), 1000);
      return;
    }
    if (gMode) {
      gMode = false;
      const id = { h: 'home', p: 'projects', c: 'contact', r: 'research', a: 'about' }[e.key];
      if (id) { e.stopImmediatePropagation(); goSection(id); }
      else if (e.key === 'g') toEnd(-1);
      return;
    }
    if (e.key === 'd') { window.__theme.toggle(); return; }
    if (alone) return;
    if (e.key === 'f' && Dust.ok && roomy()) bare(!root.classList.contains('bare'));
    else if (e.key === 't') { e.preventDefault(); toTerminal(); }
    else if (page && /^[1-7]$/.test(e.key)) { e.preventDefault(); goSection(SECTIONS[e.key - 1].id); } // or home.js, open again by then, goes there as well
    else if (e.key === 'G') toEnd(1);
    else if (page && /^[jk]$/.test(e.key)) scrollPage(e.key === 'j' ? 70 : -70);
    else if (page && /^[{}]$/.test(e.key)) page.hop(e.key === '}' ? 1 : -1);
    else if (page && /^[pn]$/.test(e.key) && !e.repeat) page.el.querySelector(e.key === 'n' ? '.pn-next' : '.pn-prev')?.click();
  });
  const toEnd = (d) => (page ? scrollPage(d * Infinity) : goSection(d < 0 ? 'home' : 'contact'));
  // The browser's own smooth scroll starts over at every repeat of a held key and hardly
  // moves, so this one runs to the goal by itself; each press moves the goal on
  let goal = 0, went = -1e3;
  function scrollPage(by) {
    const box = (roomy() && page.el.querySelector('.win-scroll')) || document.scrollingElement, now = performance.now(), id = held, on = page;
    goal = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, (now - went < 300 ? goal : box.scrollTop) + by));
    went = now;
    let y = box.scrollTop, last = now;
    const run = (t) => {
      if (id !== held || page !== on) return; // another key, the wheel, another page
      y += (goal - y) * (reduceMotion.matches ? 1 : 1 - Math.min(1, Math.exp((last - t) / 60)));
      if (Math.abs(goal - y) < 1) y = goal;
      last = t;
      box.scrollTo({ top: y, behavior: 'instant' });
      if (y !== goal) requestAnimationFrame(run);
    };
    requestAnimationFrame(run);
  }
  let unsay = null;
  function bare(on) {
    root.classList.toggle('bare', on);
    Dust.settle();
    unsay?.();
    unsay = on ? notify({ app: 'just the dust', body: 'f brings the words back', timeout: 2600 }) : null; // the bar is gone too
  }

  /* ------------------------------------------------------------------
     What this browser has seen before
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

  // /stats.json, fetched once per page however many scripts want it. One that failed is asked for again
  let statsP = null;
  const stats = () => (statsP ||= fetch('/stats.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((s) => { if (!s) statsP = null; try { if (s?.generated) localStorage.setItem('seen-build', s.generated); } catch {} return s; }));

  // the same for /contributions.json and /updated.json
  const files = {};
  const file = (path) => (files[path] ||= fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${path}: ${r.status}`))))
    .catch((e) => { delete files[path]; throw e; }));

  Object.defineProperties(Desk, Object.getOwnPropertyDescriptors({
    since, sinceData, seenUpdated, sawUpdated, stats, file,
    reduceMotion, roomy, zoom, wide, notify, openLauncher, openKeys, openWallpapers, copyWallLink,
    SITE: { PROJECTS, RESEARCH, PAGES },
    visit, markSection, sectionIn, stay, slips,
    overlayOpen: () => !!openOverlayEl() || !!document.querySelector('dialog[open], .lightbox.visible'),
    get reading() { return !!page; },
  }));

  tick();
  root.classList.toggle('reading', !!page);
  if (page) {
    if (!roomy() && location.hash) try { history.scrollRestoration = 'auto'; } catch {}
    start(page, { first: true });
    if (typeof history.state?.y === 'number' && performance.getEntriesByType('navigation')[0]?.type !== 'navigate' && (roomy() || history.scrollRestoration === 'manual')) scrollBack(history.state.y);
    // so that closing this page is as quick as closing any other
    if (!alone) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => fetchPage('/').catch(() => {})), 2500);
  }
  window.visualViewport?.addEventListener('resize', () => {
    root.classList.toggle('zoomed', visualViewport.scale > 1.05);
    // a phone's keyboard covers the page without making it smaller: this is what is left (the search box, style.css)
    if (visualViewport.scale < 1.01) root.style.setProperty('--seen', `${Math.round(visualViewport.height)}px`);
  });
  document.addEventListener('layout-change', () => { if (!roomy()) root.classList.remove('bare'); setTimeout(() => Dust.settle(), 0); }); // f only works on big screens
})();
