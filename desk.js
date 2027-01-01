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
  const Dust = window.Dust ||= (() => { root.classList.add('no-dust'); const nothing = () => {}; return { ok: false, has: nothing, show: nothing, visit: nothing, room: nothing, dim: nothing, settle: nothing, warm: nothing, swipe: nothing }; })();
  const Desk = (window.Desk = window.Desk || {});
  const roomy = () => root.classList.contains('desk'); // the big-screen layout, see theme.js

  /* ------------------------------------------------------------------
     Site map (for search and the terminal)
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
    ['/local-ai/', 'local ai', 'a Mac Studio for AI at home'],
    ['/labscreen/', 'labscreen', 'home lab status screen on a Raspberry Pi'],
    ['/blackjack-rust/', 'blackjack-rust', 'terminal blackjack in Rust, very little AI'],
    ['/glare/', 'glare', 'ASCII eye that watches your cursor, in Rust'],
    ['/facial-sentiment/', 'facial sentiment', 'webcam emotion CNN'],
    ['/handheld-gps/', 'handheld GPS', 'ESP32 pocket GPS'],
    ['/pico-adblocker/', 'pico-adblocker', 'DNS ad blocker on a Pico 2 W'],
    ['/markart-dev/', 'markart.dev', 'this site'],
    ['/markfolio/', 'markfolio', 'earlier portfolio'],
    ['/tennis/', 'tennis', 'stylish CSV tables in Rust, PR #95'],
    ['/unixporn-dots/', 'unixporn-dots', 'r/unixporn gallery, PR #62'],
  ];
  const RESEARCH = [
    ['/research/shannon-entropy/', 'How compressible is English?', 'information theory'],
    ['/research/nbody/', 'n-body simulation', 'physics · Python'],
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

  // a slider or a box to tick takes no letters: the shortcuts go on working there
  const typing = (el) => el && el.closest && el.closest('input:not([type="range"], [type="checkbox"], [type="radio"]), textarea, select, [contenteditable="true"]');

  /* ------------------------------------------------------------------
     Clock + awake / asleep. The big clock and fastfetch are on the home page,
     which may arrive later, so they are looked up each time.
     ------------------------------------------------------------------ */
  const put = (id, text) => { const el = document.getElementById(id); if (el && el.textContent !== text) el.textContent = text; };
  const tick = () => {
    if (!minute && !roomy()) return; // the first date written takes a slow phone a moment, and there the clocks are further down: the dust goes first, this a second later
    const now = new Date();
    const t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
    const hour = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/London' }));
    const asleep = hour >= 1 && hour < 9;
    put('profile-time', asleep ? `${t} · asleep` : `${t} UK`);
    put('fetch-time', asleep ? `${t} (asleep)` : t);
    document.querySelector('.bar .status-dot').classList.toggle('sleeping', asleep);
    // how far the visitor's clock is from mine, from the two wall-clock times
    // (both read as UTC: read as local times they are an hour out around a clock change)
    const wall = (tz) => Date.parse(`${now.toLocaleString('sv-SE', { timeZone: tz }).replace(' ', 'T')}Z`);
    const h = Math.round((wall() - wall('Europe/London')) / 36e5 * 4) / 4;
    const n = Math.abs(h), hrs = `${Math.floor(n)}${['', '¼', '½', '¾'][n % 1 * 4]} hour${n === 1 ? '' : 's'}`;
    // Firefox hiding who you are gives everyone Iceland's clock (UTC before that), so there the difference isn't known
    const gap = /^UTC$|Reykjavik$/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? '' : h === 0 ? 'The same time as yours.' : `You’re ${hrs} ${h > 0 ? 'ahead of' : 'behind'} me.`;
    document.querySelector('.bar-clock').title = `${gap} I’m probably ${asleep ? 'asleep' : 'awake'}.`.trim();
    put('ck-time', t);
    put('ck-date', `${now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Europe/London' })} · UK time`);
    put('ck-diff', `${gap} ${asleep ? 'I’m probably asleep, so I’ll see a message in the morning.' : 'I’m probably awake.'}`.trim());
    document.querySelectorAll('#footer-year').forEach((el) => { el.textContent = now.getFullYear(); });
  };
  // on the minute, and at once after the computer has slept
  let minute = 0;
  setInterval(() => { const m = Math.floor(Date.now() / 6e4); if (m !== minute) { minute = m; tick(); } }, 1000);

  const markSection = (id) => document.querySelectorAll('.bar-nav a').forEach((a) => {
    if (a.dataset.ws === id) {
      a.setAttribute('aria-current', 'true');
      const nav = a.parentNode, at = (el) => el.offsetLeft - nav.offsetLeft; // the one before it stays in view: on a project's page that is "about"
      if (!roomy()) nav.scrollTo({ left: Math.max(at(a.previousElementSibling || a) - 14, at(a) + a.offsetWidth + 24 - nav.clientWidth), behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    } else a.removeAttribute('aria-current');
  });

  /* ------------------------------------------------------------------
     Moving about
     ------------------------------------------------------------------ */
  // Two things can be on screen: the home page, and one page beside or over it.
  // The home page stays in the document while you read, so going back is instant.
  // what speaks of clicking or pointing says it for a finger: data-tap="tap one"
  const forFinger = (el) => { if (matchMedia('(pointer: coarse)').matches) el?.querySelectorAll('[data-tap]').forEach((n) => { n.textContent = n.dataset.tap; }); };
  const clean = (path) => path.replace(/index\.html$/, '');
  // pressed with the keys or by a screen reader: to Firefox that is no pointer, to Chromium a mouse with its button still down
  const noPointer = (e) => e.isTrusted && (e.pointerType ? e.buttons > 0 : e.pointerType === '' || !e.detail);
  let home = body.classList.contains('home') ? document.querySelector('main') : null;
  forFinger(home);
  const named = document.querySelector('link[rel="canonical"]'); // what this page is: the address may have moved on already (see the end)
  let page = home ? null : { path: named ? new URL(named.href).pathname : clean(location.pathname), el: document.querySelector('main') };
  if (page) page.el.prepend(...document.head.querySelectorAll('style')); // its own styles, so they leave with it
  const alone = 'alone' in body.dataset; // /start/: a page for a browser's home button, nothing swaps in or out
  const shapeOf = (p) => p.el.dataset.shape || p.path;

  // the room the dust has: next to an open page, or what home.js says
  const barEl = document.getElementById('bar');
  // Big screens show everything larger (--z in style.css), and on very wide ones the
  // sides are left empty: both are needed to measure in the window's own pixels
  const zoom = () => (roomy() && +getComputedStyle(root).getPropertyValue('--z')) || 1;
  const wide = () => (matchMedia('(min-width: 112.5em)').matches ? Math.max(0, (innerWidth - 2.2 * innerHeight) / 2) : 0);
  function room(name) {
    const top = barEl.getBoundingClientRect().height;
    if (!page) return Desk.homeRoom ? Desk.homeRoom(name) : { left: 0, top, right: innerWidth, bottom: innerHeight * (roomy() ? 1 : 0.44) }; // while home.js is on its way; 0.44: the gap above a section (home.css)
    if (roomy()) { // above a long outline, not behind it
      const list = page.el.querySelector('.doc-toc')?.getBoundingClientRect().top || innerHeight;
      const edge = parseFloat(getComputedStyle(barEl).paddingLeft) * zoom(); // clear of the window's edge, like everything else
      return { left: Math.max(wide(), edge * 0.7), top, right: innerWidth - page.el.getBoundingClientRect().width, bottom: Math.max(innerHeight * 0.68, Math.min(innerHeight - 20, list + 90)) };
    }
    const sheet = page.el.querySelector('.win-scroll, .err-body, .st-now')?.getBoundingClientRect().top ?? 0;
    const row = page.el.querySelector(':scope > .win-head')?.offsetHeight || 0; // the path and the buttons, over the end of the gap
    const tall = row ? sheet - row - page.el.getBoundingClientRect().top : alone ? innerHeight * 0.34 - top * 0.5 : innerHeight * 0.38; // the gap itself: innerHeight grows when a phone's address bar slides away
    return sheet < top + 20 ? null : { left: 0, top: sheet - tall + (row ? top - row : top * 0.6), right: innerWidth, bottom: sheet - row * 0.6 };
  }
  Dust.room((name) => (lent ? lent.room(room(name)) : room(name)));
  Dust.dim(() => (roomy() ? [barEl, ...(root.classList.contains('choosing') ? [] : page ? [page.el.querySelector('.doc-toc, .err-body') || (alone ? page.el : null)] : Desk.homeQuiet?.() || [])] : [])); // on phones the words have solid ground

  const texts = new Map(); // path → its HTML, fetched once
  const fetchPage = (path) => {
    if (!texts.has(path)) {
      const at = location.origin + path; // without a connection: the copy this browser has kept
      texts.set(path, fetch(at).catch(() => fetch(at, { cache: 'force-cache' })).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${path}: ${r.status}`)))));
      texts.get(path).catch(() => texts.delete(path));
    }
    return texts.get(path);
  };

  // a link this file can follow by itself: a page of this site, not a file. A path
  // that starts with // would be read as another site's address, so never those.
  const mine = (url) => url.origin === location.origin && !alone && /\/$|\/index\.html$/.test(url.pathname) && url.pathname !== '/start/' && !url.pathname.startsWith('//');
  // the page such a link goes to, unless it is the one you are on
  const pageOf = (a) => {
    if (!a || a.target === '_blank') return '';
    const url = new URL(a.href), path = clean(url.pathname);
    return mine(url) && path !== clean(location.pathname) ? path : '';
  };

  const EVERYWHERE = /^\/(theme|desk|effects)\.js|^\/dust\//; // already running
  // Scripts that came in as text don't run, so they are made again, in order
  function runScripts(from, into) {
    for (const old of from) {
      const src = old.getAttribute('src');
      if (old.type || EVERYWHERE.test(src)) continue; // with a type it is data
      const s = document.createElement('script');
      if (src) { s.src = src; s.async = false; } else s.textContent = old.textContent;
      into.append(s);
    }
  }
  const sheetsOf = (doc) => [...doc.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
  const styled = new Map(sheetsOf(document).map((href) => [href])); // style sheet → when it is there: a second click has to wait for it as well
  function addSheet(href) {
    if (!styled.has(href)) styled.set(href, new Promise((done, fail) => {
      const l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = done;
      l.onerror = () => { l.remove(); styled.delete(href); fail(new Error(`${href} didn’t load`)); }; // no page without its styles: the one you have stays
      document.head.append(l);
    }));
    return styled.get(href);
  }
  // A tab can stay open while the site is updated. A page that comes with newer versions of these
  // than the ones running here gets a fresh start, instead of old scripts and styles under new words
  const shared = (doc) => [...[...doc.scripts].map((s) => s.getAttribute('src')), ...sheetsOf(doc)].filter((u) => /^\/(theme\.js|desk\.js|style\.css|dust\/)/.test(u)).join(' ');
  const running = shared(document);
  // a page's document, once it can be shown
  async function load(path) {
    const doc = new DOMParser().parseFromString(await fetchPage(path), 'text/html');
    if (shared(doc) !== running) throw new Error('the site has been updated');
    await Promise.all(sheetsOf(doc).map(addSheet));
    return doc;
  }

  // the title, and what a share button reads: these change with the page
  const HEAD = [['link[rel="canonical"]', 'href'], ['meta[name="description"]', 'content'], ...['url', 'title', 'description', 'image'].map((p) => [`meta[property="og:${p}"]`, 'content'])];
  const headOf = (d) => [d.title, ...HEAD.map(([q, a]) => d.querySelector(q)?.getAttribute(a))];
  const setHead = ([title, ...v]) => { document.title = title; HEAD.forEach(([q, a], i) => { if (v[i]) document.querySelector(q)?.setAttribute(a, v[i]); }); };
  let homeHead = home && headOf(document);

  let going = 0; // counts visits, so a slow one can't land on top of a newer one
  // Where you were goes into the history entry you are leaving, so Back can put you there again
  let saving = 0, moving = false; // moving: the address is the next page's already, the screen still the last one's
  const saveScroll = () => {
    clearTimeout(saving);
    const y = !roomy() ? scrollY : page?.el.querySelector('.win-scroll')?.scrollTop;
    if (y !== undefined && !moving) try { history.replaceState({ ...history.state, y: Math.round(y) }, ''); } catch { /* Safari allows 100 of these in ten seconds */ }
  };
  document.addEventListener('scroll', () => { clearTimeout(saving); saving = setTimeout(saveScroll, 250); }, { passive: true, capture: true });
  // only Safari's reload keeps what the history is told on pagehide: for the others it goes this way, and is put in again
  addEventListener('pagehide', (e) => { saveScroll(); if (!e.persisted) try { sessionStorage.setItem('left-at', history.state?.y ?? ''); } catch {} });
  try {
    const y = sessionStorage.getItem('left-at');
    sessionStorage.removeItem('left-at');
    if (y && performance.getEntriesByType('navigation')[0]?.type === 'reload') history.replaceState({ ...history.state, y: +y }, '');
  } catch { /* no storage */ }
  const push = (state, to) => { saveScroll(); history.pushState(state, '', to); window.__wall?.keep(); };
  // held there for a moment, since a page is still growing while its pictures and demos start
  let held = 0;
  function scrollBack(y, to) { // or to something on the page
    const id = ++held, on = page, box = (roomy() && on.el.querySelector('.win-scroll')) || window, until = performance.now() + 2500;
    const hold = () => {
      if (id !== held || page !== on) return;
      if (to) to.scrollIntoView({ behavior: 'instant' }); else box.scrollTo({ top: y || 0, behavior: 'instant' });
      if ((to || y !== undefined) && performance.now() < until) requestAnimationFrame(hold); // at the very top as well: a #part in the address would pull it down
    };
    hold();
  }
  for (const ev of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(ev, () => { held++; }, { passive: true, capture: true });
  // you went somewhere else on the home page: a page still on its way shouldn't open over it
  const stay = () => { going++; moving = false; root.classList.remove('loading'); };

  async function visit(href, { pop = false, part = '' } = {}) {
    const url = new URL(href, location.href), path = clean(url.pathname), id = ++going;
    if (!mine(url)) { location.href = url.href; return; }
    const words = url.hash.startsWith('#:~:') && url.hash.split(/&?text=/).slice(1).map((t) => plain(t.replace(/.*-,/, ''))); // a search hit: go to these words
    if (path === page?.path) { // somewhere else on the same page
      stay();
      if (words) { held++; root.classList.remove('bare'); showWords(words, part); return; }
      if (url.hash !== location.hash) push({ from: 'page', at: history.state?.at }, path + url.search + url.hash);
      if (url.hash) page.land(url.hash.slice(1)); else scrollBack();
      return;
    }
    try { history.scrollRestoration = 'manual'; } catch {}
    const slow = setTimeout(() => { if (id === going) root.classList.add('loading'); }, 250);
    try {
      const toHome = path === '/', doc = toHome && home ? null : await load(path);
      if (id !== going) return;
      if (!pop) push(toHome ? null : { from: page?.path || 'home', at: page ? undefined : Desk.home?.section }, path + url.search + (toHome || words ? '' : url.hash));
      moving = false;
      if (toHome) goHome(sectionIn(url) || 'home', doc); else openPage(path, doc, { pop, words, part });
    } catch (e) {
      // no connection, a wifi without internet, the server starting again: the ordinary way would only swap this page for an error
      const up = navigator.onLine && await fetch('/robots.txt', { method: 'HEAD', cache: 'no-store' }).then((r) => r.ok, () => false);
      if (id !== going) return;
      if (moving && !up) { push({ from: 'page' }, page?.path || `/?ws=${Desk.home?.section}`); moving = false; } // Back had changed the address already
      if (!up) { notify({ title: navigator.onLine ? 'can’t reach the site' : 'you’re offline', body: 'that page needs the internet; this one still works' }); return; }
      console.warn('opening it the ordinary way:', e);
      if (url.href === location.href) location.reload(); else location.href = url.href; // the same address with a # in it would do nothing
    } finally {
      clearTimeout(slow);
      if (id === going) root.classList.remove('loading');
    }
  }

  function openPage(path, doc, { pop, words, part }) {
    const el = doc.querySelector('main'), scripts = [...doc.scripts], was = page?.path, y = history.state?.y;
    leave();
    root.classList.remove('bare'); // a page you can't see is no use
    el.prepend(...doc.head.querySelectorAll('style'));
    setHead(headOf(doc));
    for (const k of Object.keys(body.dataset)) delete body.dataset[k];
    Object.assign(body.dataset, doc.body.dataset);
    hideHome(true);
    (home || barEl).after(el);
    page = { path, el, came: performance.now() };
    scrollBack(); // from the top, whatever becomes of the #part or the words
    start(page, { words, part });
    runScripts(scripts, el);
    enter(el, was);
    if (typeof y === 'number') scrollBack(y);
    if (pop && was) { // the keys go on from the link you left by, as on the home page. Previous and next come with their script
      const seen = (a) => { const b = a.getBoundingClientRect(); return b.bottom > 0 && b.top < innerHeight; };
      const resume = () => requestAnimationFrame(() => { if (document.activeElement?.matches('[tabindex="-1"]')) [...el.querySelectorAll(`a[href="${was}"]`)].find(seen)?.focus({ preventScroll: true }); });
      resume();
      el.addEventListener('load', resume, { capture: true, signal: page.stop.signal });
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
    if (el.contains(document.activeElement)) document.activeElement.blur(); // a field you have changed tells its demo now, and not once the page has gone
    stop.abort();
    el.querySelectorAll('script').forEach((s) => nowhere.adoptNode(s)); // one still on its way must not run on the next page
    page = null;
    if (!slide || reduceMotion.matches || !roomy()) { el.remove(); return; }
    el.inert = true;
    el.removeAttribute('id');
    el.querySelector('.doc-toc')?.remove(); // the names of the section come back in its place
    el.animate([{ transform: getComputedStyle(el).transform }, { transform: 'translateX(103%)' }], { duration: 300, easing: 'cubic-bezier(.55, 0, 1, .45)', fill: 'forwards' }).finished.finally(() => el.remove());
  }
  function enter(el, beside) {
    if (reduceMotion.matches) return;
    if (!beside && roomy()) { slide = el.animate([{ transform: 'translateX(103%)' }, { transform: 'none' }], SLIDE); steady(el); }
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

  // home.js shows a section, or will when it is here
  const toSection = (section, how) => { if (Desk.home) Desk.home.show(section, how); else Desk.arriveAt = { ...Desk.arriveAt, section, ...how }; };
  // the home page: under the page that goes, or brought in now (doc) if this tab started on another page
  function goHome(section, doc) {
    const from = page?.path, y = history.state?.y;
    leave(true);
    Dust.hold?.(null); // its row in the list has the same shape: what the page kept lit there goes with it
    if (doc) {
      home = doc.querySelector('main');
      homeHead = headOf(doc);
      forFinger(home);
      body.classList.add('home');
      root.classList.add('to-section'); // home.js says which one shows
      barEl.after(home);
    }
    hideHome(false);
    setHead(homeHead);
    toSection(section, { from, y });
    dispatchEvent(new Event('home'));
    if (doc) {
      if (!roomy()) scrollTo({ top: y ?? (section === 'home' ? 0 : document.getElementById(section).offsetTop), behavior: 'instant' }); // or the first section shows until home.js is here
      document.dispatchEvent(new CustomEvent('page', { detail: { el: home } }));
      runScripts(doc.scripts, home);
      home.querySelector('script[src^="/home.js"]').addEventListener('error', () => location.reload()); // no section shows without it. Loaded in full, they all do (theme.js)
      tick();
    } else Dust.settle(); // the same shape has another place there: it goes as the page goes
    body.dataset.ws = section;
    delete body.dataset.back;
  }

  // Close the open page. Back is really "back" if that is where you came from
  function closePage() {
    if (!page || moving) return; // the second click of a double click would go back twice
    if (alone) { location.href = `/?ws=${body.dataset.ws}`; return; }
    const from = history.state?.from;
    if (from && (from === 'home' || from === body.dataset.back)) { saveScroll(); moving = true; history.back(); return; }
    visit(history.state?.at ? `/?ws=${history.state.at}` : body.dataset.back || `/?ws=${body.dataset.ws}`);
  }

  // the second click of a double click isn't meant for the picture or the link of the page the first one brought
  document.addEventListener('click', (e) => { if (e.detail > 1 && performance.now() - page?.came < 500 && page.el.contains(e.target)) { e.preventDefault(); e.stopPropagation(); } }, true);
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.hasAttribute('data-close')) { e.preventDefault(); closePage(); return; }
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href);
    if (!mine(url)) return;
    e.preventDefault();
    const section = url.pathname === '/' && sectionIn(url);
    if (url.pathname === '/' && !page) toSection(section || 'home', { push: true, focus: noPointer(e) }); // the keys, or a screen reader's place, go along
    else {
      if (section && noPointer(e)) a.blur(); // the keys go along here too (showSection in home.js)
      if (section) { url.searchParams.set('ws', section); url.hash = ''; }
      visit(url.href);
    }
  });
  // a demo's form, sent before its script is here: the browser would load the page again, and what was typed is gone
  document.addEventListener('submit', (e) => { if (!e.target.hasAttribute('action') && e.target.method !== 'dialog') e.preventDefault(); });
  // fetched when the pointer reaches the link, so it is usually there by the click
  document.addEventListener('pointerover', (e) => {
    const path = pageOf(e.target.closest?.('a[href]'));
    if (!path || path === '/') return;
    fetchPage(path).catch(() => {});
    if (page) Dust.warm(path);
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
    window.__wall?.keep(); // it may have changed since this address was left
    overlays.forEach(closeOverlay); // search or a picture belongs to the page you are leaving
    document.querySelector('.lightbox.visible .lb-close')?.click();
    const path = clean(location.pathname), { y, item } = history.state || {};
    if (path === '/' && !page) {
      stay();
      toSection(sectionIn(new URL(location.href)) || 'home', { item, y });
    } else if (path === page?.path) {
      stay();
      if (location.hash) page.land(location.hash.slice(1), y);
      else if (roomy() || history.scrollRestoration === 'manual') scrollBack(y);
    } else {
      moving = true;
      visit(location.href, { pop: true });
    }
  });
  // /#projects, /?ws=projects and a few old names for them
  const OLD_NAMES = { intro: 'home', stack: 'about', contributions: 'activity', resources: 'elsewhere', badges: 'contact' };
  const plain = (text) => { try { return decodeURIComponent(text); } catch { return ''; } }; // a bad escape throws, and that would stop the page
  const sectionNamed = (text) => {
    const name = plain(text).toLowerCase(), id = OLD_NAMES[name] || name;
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
    markSection(body.dataset.ws);
    Dust.show(shapeOf(p));
    // so Space and Page Down scroll it right away
    if (scroller) { scroller.setAttribute('role', 'region'); scroller.setAttribute('aria-label', el.querySelector('h1')?.textContent.trim() || document.title); }
    if (scroller && (!first || (roomy() && !location.hash))) keysTo(scroller);
    // the wheel works on the dust beside the page as well. A notch of a mouse glides there, a trackpad does so by itself
    let goal = 0, turned = 0;
    if (scroller) addEventListener('wheel', (e) => {
      if (!roomy() || e.defaultPrevented || e.ctrlKey || e.shiftKey || root.classList.contains('bare') || !e.target.matches?.('#dust, html, body, main, .ws, .doc-toc, .doc-toc *')) return;
      const dy = e.deltaMode === 1 ? e.deltaY * 32 : e.deltaMode === 2 ? e.deltaY * scroller.clientHeight : e.deltaY, now = performance.now();
      if (now - turned > 400) goal = scroller.scrollTop;
      turned = now;
      goal = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, goal + dy));
      scroller.scrollTo({ top: goal, behavior: Math.abs(dy) < 60 || reduceMotion.matches ? 'instant' : 'smooth' });
    }, { passive: true, signal });
    // the demos put in their first results now: a screen reader would read those out over the page, on shellfish “DANGER, rm -rf”
    const says = [...el.querySelectorAll('[aria-live="polite"], [role="status"]')], live = (how) => says.forEach((s) => s.setAttribute('aria-live', how));
    live('off');
    setTimeout(live, 2500, 'polite');
    el.querySelectorAll('output').forEach((o) => o.setAttribute('aria-live', 'off')); // the slider beside it says its value already
    // What they say to your typing, or to a slider you move, comes once the hand rests, not at every step. A shell's lines (a log) come as they are
    const answers = says.filter((s) => s.getAttribute('role') !== 'log');
    let were = null, resting = 0;
    const rested = () => {
      const news = answers.filter((s, i) => s.innerText !== were[i]);
      were = null;
      if (signal.aborted) return;
      answers.forEach((s) => news.includes(s) || s.setAttribute('aria-live', 'polite'));
      setTimeout(() => were || news.forEach((s) => s.setAttribute('aria-live', 'polite')), 400); // a browser passes a change on a little later: it would be read twice
      if (news.length) aloud(news.map((s) => s.innerText).join(' '));
    };
    const pause = (ms) => { clearTimeout(resting); resting = setTimeout(rested, ms); };
    el.addEventListener('input', (e) => {
      if (!e.target.matches('textarea, input:not([type="checkbox"], [type="radio"])')) return;
      if (!were) { were = answers.map((s) => s.innerText); answers.forEach((s) => s.setAttribute('aria-live', 'off')); }
      pause(1000);
    }, { capture: true, signal });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && were) pause(50); }, { capture: true, signal });

    const prog = el.querySelector('.win-progress');
    const fill = prog && onScroll(() => {
      const s = scrollEl(), max = Math.max(1, s.scrollHeight - s.clientHeight);
      prog.style.setProperty('--progress', Math.min(1, s.scrollTop / max).toFixed(4));
    });
    if (fill) new ResizeObserver(fill).observe(el.querySelector('.doc') || el); // reloaded halfway down, or the page grew: nothing scrolls then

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
    // browser's own jump to a #section, so the page goes there itself.
    heads.forEach((h, i) => {
      // a heading that opens an id'd section takes that id (moved, so the
      // page never has two elements with one id and /page/#id still lands here)
      const sec = h.closest('section[id]');
      if (!h.id && sec && sec.querySelector('h2') === h) { h.id = sec.id; sec.removeAttribute('id'); }
      if (!h.id) {
        const base = (h.matches('span:first-child + h2') ? h.previousElementSibling : h).textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `s${i}`;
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
    const find = (id) => { const t = id ? el.querySelector(`#${CSS.escape(id)}`) : null; return (t?.matches('section') && t.querySelector('h2')) || t; };
    p.land = (hash, y) => { // y: where you had read on to from there, when you come back
      held++;
      const t = find(plain(hash));
      unfold(t?.firstChild); // from inside it: a solution is folded itself
      if (typeof y === 'number') scrollBack(y); else t?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
      if (t) keysInto(t);
      p.went = t?.id;
      p.mark?.();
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
    const here = plain(location.hash.slice(1)), to = here && (!first || performance.getEntriesByType('navigation')[0]?.type === 'navigate') && find(here);
    if (to) {
      unfold(to);
      scrollBack(0, to); // held there while fonts, pictures and charts come, unless the reader moves on
      keysInto(to);
      const then = held;
      if (document.readyState !== 'complete') addEventListener('load', () => { if (then === held && document.activeElement === document.body) keysInto(to); }, { once: true, signal });
      p.went = to.id;
      light(to.id);
    }
    if (words) showWords(words, part);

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
      a.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        history.replaceState(history.state, '', `#${h.id}`);
        light(h.id);
        copyAddress();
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
        if (h.dataset.shape) a.dataset.shape = h.dataset.shape; // the dust answers it like the heading
        li.append(a);
        ol.append(li);
      });
      toc.append(ol);
      el.prepend(toc);
      steady(el);

      const links = [...toc.querySelectorAll('a')];
      // point at a name and the dust lights what that section is about: what its heading says, or else all its lines together
      for (const by of ['pointerover', 'focusin']) toc.addEventListener(by, (e) => {
        const i = links.indexOf(e.target.closest('.doc-toc a')), h = heads[i], next = heads[i + 1], own = h?.closest('article [data-dust]');
        if (!h || (h.dataset.shape && !own)) return; // it shows a shape of its own
        const lines = own ? [own] : [...article.querySelectorAll('[data-dust]')].filter((l) => h.compareDocumentPosition(l) & 4 && (!next || next.compareDocumentPosition(l) === 2)); // 2: before it, and not around it
        if (lines.length) links[i].dataset.dust = [...new Set(lines.flatMap((l) => l.dataset.dust.split(' ')))].join(' ');
      });
      // the one you went to stays marked until you move, even if it can't reach the top
      toc.addEventListener('click', (e) => { p.went = e.target.closest('a')?.hash.slice(1); mark(); });
      for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown', 'popstate']) addEventListener(ev, (e) => { if (!e.target.closest?.('.doc-toc')) p.went = ''; }, { passive: true, capture: true, signal });
      const mark = p.mark = () => {
        // the line a heading has to pass: 40% down as you read, on its way there from the top at the start and to the bottom at the end, so short sections get their turn too
        const s = scrollEl(), tall = s.clientHeight, y = s.scrollTop, all = s.scrollHeight - tall;
        const line = under() + (all < tall ? tall * y / (all || 1) : Math.max(Math.min(tall * 0.4, y), tall - all + y)) * zoom();
        let on = heads[0];
        for (const h of heads) if (h.getBoundingClientRect().top < line) on = h;
        if (p.went) on = heads.find((h) => h.id === p.went) || on;
        links.forEach((l) => l.classList.toggle('is-active', l.getAttribute('href') === `#${on.id}`));
      };
      onScroll(mark);
      mark();
    };
    outline();

    // "updated <date>" in the footer, from /updated.json: the day the page's own
    // content last changed in git (tools/site/build.mjs)
    const foot = el.querySelector('.doc-foot');
    if (foot) file('/updated.json').then((d) => {
      const day = d[p.path];
      if (!day) return;
      const span = document.createElement('span'), t = document.createElement('time');
      t.dateTime = day;
      t.textContent = new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
      span.append('updated ', t);
      foot.insertBefore(span, foot.children[1] || null);
    }).catch(() => {});
    tick();
    if (!first) document.dispatchEvent(new CustomEvent('page', { detail: { el, signal } }));
    Dust.settle(); // until the new shape is ready, the old one goes to its place
  }

  // the next Tab goes on from here, or will once the search you are typing in closes
  const keysTo = (t) => { if (t.tabIndex < 0) t.tabIndex = -1; if (openOverlayEl()) lastFocus = t; else t.focus({ preventScroll: true }); };
  const keysInto = (t) => keysTo((matchMedia('(pointer: fine)').matches && t.querySelector('[data-keys]')) || t); // the practice shell has its cursor ready. On a phone that would bring up the keyboard
  const unfold = (t) => { for (let d = t?.parentElement.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; }; // the transcript of agent-debate, say

  // Search found these words in a page that was swapped in, where the browser's
  // own #:~:text= doesn't work: scroll to them and light them up
  let foundFor = 0;
  function showWords(words, part, again) {
    const el = page.el.querySelector('article') || page.el;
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
    // under the heading the result named, if it is there
    const h2 = [...el.querySelectorAll('h2')], h = part && h2.find((x) => x.textContent.trim() === part), after = h && h2[h2.indexOf(h) + 1];
    const top = h && h.matches('span:first-child + h2') ? h.previousElementSibling : h; // its label counts as part of it
    const low = all.toLowerCase(), look = words.map((w) => w.toLowerCase()), place = (x) => (x ? Math.max(0, nodes.findIndex(([n]) => x.contains(n))) : 0);
    let from = place(top), spots = together(low.slice(from, place(after) || undefined), look);
    if (!spots.length) { from = 0; spots = together(low, look); }
    if (!spots.length) { if (h) for (const ms of [0, 300]) setTimeout(() => h.scrollIntoView(), ms); return; }
    const marks = spots.map(({ at, to }) => [document.createRange(), nodes[from + at], nodes[from + to - 1]]), range = marks[0][0];
    marks.forEach(([, a]) => unfold(a[0]));
    const aim = () => { for (const [r, a, b] of marks) { r.setStart(...a); r.setEnd(b[0], b[1] + 1); } };
    aim();
    if (window.CSS?.highlights && window.Highlight) {
      CSS.highlights.set('found', new Highlight(...marks.map(([r]) => r)));
      clearTimeout(foundFor); // or the last search's six seconds would end this one's
      foundFor = setTimeout(() => CSS.highlights.delete('found'), 6000);
    }
    const go = () => {
      aim(); // copy.js puts a box round every listing, and a range loses what is moved
      if (marks.some(([, a]) => !a[0].isConnected)) { if (!again) showWords(words, part, true); return; } // a demo wrote its text anew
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
      page.went = h2.filter((x) => x.compareDocumentPosition(p) & 4).at(-1)?.id; // the outline marks that section
      page.mark?.();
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
  notifyStack.addEventListener('mousedown', (e) => { if (!e.target.matches('.nt-link')) e.preventDefault(); }); // clicked away, a message leaves the keys where they are: in the terminal, the search
  body.appendChild(notifyStack);
  function aloud(text) { // heard, not seen
    const p = Object.assign(document.createElement('p'), { className: 'visually-hidden', textContent: text });
    notifyStack.append(p);
    setTimeout(() => p.remove(), 4000);
  }
  // one comes or goes: the others move over to their new places instead of jumping there
  function shuffle(change) {
    const was = [...notifyStack.children].map((n) => [n, n.getBoundingClientRect().top]);
    change();
    if (!reduceMotion.matches) for (const [n, y] of was) {
      const by = n.isConnected && (y - n.getBoundingClientRect().top) / zoom();
      if (by) n.animate?.({ translate: [`0 ${by}px`, '0 0'] }, { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)', composite: 'add' });
    }
  }
  // Text onto the clipboard. The button that asks for it says how that went, for a moment
  async function copy(text, btn) {
    const ok = await navigator.clipboard?.writeText(text).then(() => true, () => false) || false;
    if (!btn) return ok;
    btn.label ??= btn.textContent;
    btn.textContent = ok ? 'copied' : 'couldn’t copy';
    btn.classList.toggle('copied', ok);
    clearTimeout(btn.back); // pressed twice
    btn.back = setTimeout(() => { btn.textContent = btn.label; btn.classList.remove('copied'); }, 2000);
    return ok;
  }
  async function copyAddress() { // as it stands in the bar
    const ok = await copy(location.href);
    notify({ app: 'link', title: ok ? 'link copied' : 'couldn’t copy', body: ok ? location.href.replace(/^https?:\/\//, '') : 'the link is in the address bar', timeout: 2600 });
  }
  function notify({ app = 'markart.dev', title = '', body = '', timeout = 4200 } = {}) {
    const n = document.createElement('div');
    n.className = 'notify';
    n.style.setProperty('--life', `${timeout}ms`);
    n.innerHTML = '<p class="nt-app"></p><p class="nt-title"></p><p class="nt-body"></p><span class="nt-life" aria-hidden="true"></span>';
    for (const [part, text] of Object.entries({ app, title, body })) {
      const p = n.querySelector(`.nt-${part}`);
      if (text) p.textContent = text; else p.remove();
    }
    const link = /^https?:/.test(body); // it couldn't be copied: a click selects it
    if (link) n.querySelector('.nt-body').classList.add('nt-link');
    shuffle(() => {
      [...notifyStack.children].find((x) => x.textContent === n.textContent)?.remove(); // said again, not twice
      while (notifyStack.children.length >= 3) notifyStack.firstElementChild.remove(); // never more than three on screen
      notifyStack.appendChild(n);
      // on a phone it comes in at the bottom, or over the dust while that is in view: there it covers no words and no buttons
      const gap = !roomy() && (page ? room() : Desk.homeRoom?.()), under = barEl.offsetHeight + 8;
      notifyStack.classList.toggle('on-dust', !!gap && gap.top < under + 30 && gap.bottom - 20 > under + notifyStack.offsetHeight);
      // where words on the home page reach that high, it stands beside them, over the dust
      notifyStack.style.right = notifyStack.style.maxWidth = '';
      const words = roomy() && !page && !openOverlayEl() && home?.querySelector('.ws.is-active .side-r > .in'), free = words && Desk.homeRoom?.();
      if (!free || notifyStack.getBoundingClientRect().bottom + 6 < words.getBoundingClientRect().top) return;
      notifyStack.style.right = `${(innerWidth - free.right) / zoom()}px`;
      notifyStack.style.maxWidth = `${(free.right - free.left) / zoom()}px`;
    });
    const dismiss = () => {
      if (n.classList.contains('is-leaving')) return;
      n.classList.add('is-leaving');
      setTimeout(() => shuffle(() => n.remove()), reduceMotion.matches ? 0 : 260);
    };
    n.addEventListener('click', (e) => { if (!e.target.matches('.nt-link')) dismiss(); });
    let t = setTimeout(dismiss, timeout);
    n.addEventListener('pointerenter', () => { clearTimeout(t); n.classList.add('is-held'); });
    n.addEventListener('pointerleave', () => { n.classList.remove('is-held'); t = setTimeout(dismiss, link ? 9000 : 1600); });
    return dismiss;
  }

  /* ------------------------------------------------------------------
     A small label beside the pointer: which day, which part. Desk.tip(text, event) puts it there and it goes
     along until Desk.tip(). It is only for the eye: what matters has to be on the page as well
     ------------------------------------------------------------------ */
  let label = null, labelled = false;
  function tip(text = '', e) {
    if (!text && !labelled) return;
    if (!label) { label = Object.assign(document.createElement('div'), { className: 'tip-label' }); label.setAttribute('aria-hidden', 'true'); body.append(label); }
    if (text && text !== label.textContent) label.textContent = text;
    labelled = !!text;
    label.classList.toggle('on', labelled);
    if (labelled && e) beside(e);
  }
  function beside({ clientX: x, clientY: y, pointerType }) {
    const z = zoom(), wide = label.offsetWidth * z, high = label.offsetHeight * z, free = room(), finger = pointerType === 'touch';
    const edge = free && x < free.right ? free.right : innerWidth - 8, start = free && x > free.left ? Math.max(8, free.left) : 8; // over the dust it keeps off the words beside it
    const left = finger ? x - wide / 2 : x + 14 + wide > edge ? x - 14 - wide : x + 14, top = y - high - (finger ? 36 : 10); // a finger covers what is right above it
    label.style.transform = `translate(${Math.round(Math.max(start, Math.min(innerWidth - wide - 8, left))) / z}px, ${Math.round(top < barEl.offsetHeight * z ? y + 24 : top) / z}px)`;
  }
  addEventListener('pointermove', (e) => { if (labelled && e.pointerType !== 'touch') beside(e); }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') tip(); }, { passive: true, capture: true });
  addEventListener('scroll', () => { if (!roomy()) tip(); }, { passive: true });
  // the upper row of a phone's bar goes while you scroll down and is back as soon as you turn round (style.css)
  let wasAt = scrollY;
  if (CSS.supports('selector(:has(a))')) addEventListener('scroll', () => { // in an older browser both rows stay
    const y = Math.max(0, Math.min(scrollY, document.documentElement.scrollHeight - innerHeight)), by = y - wasAt; // an iPhone bounces at both ends
    if (Math.abs(by) < 8) return;
    wasAt = y;
    const on = by > 0 && y > barEl.offsetHeight;
    if (on === root.classList.contains('scrolls-on')) return;
    root.classList.toggle('scrolls-on', on);
    Dust.settle(); // a little more room for the shape, or less
  }, { passive: true });
  root.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') tip(); }); // a finger leaves after every tap
  for (const [on, by] of [[document, 'page'], [window, 'home'], [window, 'ws:switch']]) on.addEventListener(by, () => tip()); // what it was about has gone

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
  const CROSS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  function makeOverlay(label, inner) { // inner has a .win-close
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="win" role="dialog" aria-modal="true" aria-label="${label}">${inner}</div>`;
    ov.querySelector('.win-close').addEventListener('click', () => closeOverlay(ov));
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) { e.preventDefault(); closeOverlay(ov); } }); // or the click takes the focus it gives back
    body.appendChild(ov);
    overlays.push(ov);
    return ov;
  }
  let lastFocus = null, watcher = null;
  function openOverlay(ov, first) { // first: what gets the focus
    overlays.forEach(closeOverlay);
    giveBack();
    lastFocus = document.activeElement;
    void ov.offsetWidth; // the first time it was made just now, and has to be somewhere to come from
    ov.classList.add('visible');
    // Back on an Android phone closes it, like Esc, instead of leaving the page
    if (window.CloseWatcher) { watcher = new CloseWatcher(); watcher.onclose = () => closeOverlay(ov); }
    notifyStack.querySelectorAll('.notify').forEach((n) => n.click()); // a message would lie on top of it
    first.focus();
  }
  function closeOverlay(ov) {
    if (!ov.classList.contains('visible')) return;
    ov.classList.remove('visible');
    if (leaving) clearTimeout(turning); else giveBack();
    watcher?.destroy();
    lastFocus?.focus({ preventScroll: true });
    if (ov.contains(document.activeElement)) document.activeElement.blur(); // or the next key goes into a box you can't see
  }
  const openOverlayEl = () => overlays.find((o) => o.classList.contains('visible'));

  /* ------------------------------------------------------------------
     What you point at up here shows in the dust as well: a section's name in the bar (dust.js does
     that, from data-shape), a result in the search, a wallpaper in the menu. Those two lend the dust a
     place of its own for that, beside the box or above the menu, and closing them puts everything back
     ------------------------------------------------------------------ */
  const PICTURE = '/wallpapers/';
  let lent = null, turning = 0, leaving = false; // lent: { where, room }. leaving: for what the dust shows already
  // These words are drawn to fit the room they get, here the one they were drawn for last. For another they are drawn again
  const drawn = { hello: 'home', contact: 'contact', '/start/': '/start/' };
  function refit(name) {
    const where = lent?.where || page?.path || Desk.home?.section;
    if (!where || !(name in drawn) || drawn[name] === where) return false;
    drawn[name] = where;
    Dust.remake(name, {});
    return true;
  }
  function become(name) { // without one, or one nobody has made: what belongs here
    const { asked, base } = Dust.info(), to = Dust.has(name) ? name : base, again = refit(to), there = Dust.visit(name);
    if (!again || to !== asked) Dust.settle(); // what is there goes to its new place while the next one is made
    return there;
  }
  function giveBack() {
    clearTimeout(turning);
    if (!lent) return;
    lent = looking = picked = null;
    root.classList.remove('choosing');
    Dust.visit();
    const { base } = Dust.info();
    refit(base);
    if (base === PICTURE) Dust.peek();
    Dust.settle();
  }
  // close it and go to what the dust shows already: it stays that on the way
  function leaveFor(ov, go) {
    const mine = lent, back = () => { if (lent === mine) giveBack(); }; // or one of them is open again by then
    leaving = !!mine;
    closeOverlay(ov);
    leaving = false;
    const there = go();
    if (!mine) return;
    setTimeout(back, 900);
    if (!alone) Promise.resolve(there).then(back, back);
  }
  const peekAt = (url) => Dust.peek(url === window.__wall.current() ? null : url); // that one is there without it
  const word = (section) => (section === 'home' ? 'hello' : section);
  // what a click on a section's name brings, also in a tab that began on another page: the row of this page, or all of them
  function shapesIn(section) {
    if (Desk.home) return Desk.home.shapeIn(section, page?.path);
    return { projects: PROJECTS, research: RESEARCH }[section]?.some(([href]) => href === page?.path) ? page.path : word(section);
  }
  if (Dust.ok) {
    for (const [of, shape] of [['.bar-clock', 'clock'], ['#wallpaper-credit', PICTURE]]) barEl.querySelector(of)?.setAttribute('data-shape', shape);
    for (const ev of ['pointerover', 'focusin']) barEl.addEventListener(ev, (e) => { // before dust.js reads it
      const a = e.target.closest('#bar [data-ws]'); // <body> has one as well: between two names it would get the shape, and with it everything that has none
      if (!a) return;
      a.dataset.shape = shapesIn(a.dataset.ws);
      if (roomy()) refit(a.dataset.shape);
    });
    addEventListener('home', () => refit(word(Desk.home?.section)));
    addEventListener('ws:switch', (e) => {
      refit(word(e.detail));
      queueMicrotask(() => { const { scene, asked } = Dust.info(); if (scene === asked) Dust.settle(); }); // you pointed at its name and it is there already: it goes to its own place at once
    });
  }

  // --- Search ---
  const items = [
    ...SECTIONS.map((s, i) => ({ kind: `section ${i + 1}`, name: s.name === '~' ? '~ home' : s.name, desc: s.desc, section: s.id })),
    ...PROJECTS.map(([href, name, desc]) => ({ kind: 'project', name, desc, href })),
    ...RESEARCH.map(([href, name, desc]) => ({ kind: 'research', name, desc, href })),
    ...PAGES.map(([href, name, desc]) => ({ kind: 'page', name, desc, href })),
    { kind: 'action', name: 'wallpapers', desc: 'pick a wallpaper (every colour comes from it)', shape: PICTURE, action: () => openWallpapers() },
    { kind: 'action', name: 'new wallpaper', desc: 'roll a random wallpaper + accent', action: () => window.__wall?.reroll() },
    { kind: 'action', name: 'light / dark', desc: 'switch the theme', action: () => window.__theme.toggle() },
    { kind: 'action', name: 'keybinds', desc: 'show keyboard shortcuts', action: () => openKeys() },
    { kind: 'action', name: 'terminal', desc: 'open the prompt on ~', action: () => toTerminal() },
    { kind: 'link', name: 'github', desc: 'github.com/markart25', href: 'https://github.com/markart25', shape: 'github', external: true },
    // only when one is typed, and after everything else that has the word
    ...(window.__wall?.list || []).map((u) => ({ kind: 'wallpaper', name: window.__wall.name(u), desc: 'use this one', wall: u, action: () => window.__wall.set(u), late: 0.17 })),
  ];
  // What people type that isn't in the name or the line beside it
  const ALSO = {
    '~ home': 'neovim vim uk russia',
    elsewhere: 'start page new tab',
    about: 'who are you who is mark old age live lives cv resume school gcse exams a-levels maths physics cs computer science geography french russia russian fpv drones learning timeline skills experience education subjects hobbies interests tech stack who made this',
    projects: 'code work apps',
    activity: 'heatmap commits contributions streak calendar',
    contact: 'email mail message discord time clock hire 88x31 badges buttons',
    mste: 'python curses aur text',
    vibe: 'python curses sleep caffeinate code',
    shellfish: 'rust ai ollama llm',
    markdots: 'dots hyprland linux arch rice waybar kitty wofi pywal config',
    'dice-bot': 'python',
    'home server': 'homelab self-hosting docker portainer nginx nextcloud vaultwarden cloudflare tunnel open webui ntfy notifications linux',
    'local ai': 'llm chatgpt qwen gemma inkling mistral ministral meta muse glimmer quantisation quantization ollama llama.cpp comfyui open webui image generation python launchd macos obsidian vault exam spec specification syllabus revision past papers handouts inbox ocr scans handwriting markitdown pymupdf pdfplumber uv homelab self-hosting tech-news tech news brief rss feed ntfy notifications web search duckduckgo',
    labscreen: 'homelab python portainer 3d printer raspberry pi rpi',
    'blackjack-rust': 'card game casino',
    glare: 'webassembly wasm',
    'facial sentiment': 'python pytorch opencv face detection recognition neural network machine learning ml ai',
    'handheld GPS': 'c++ cpp arduino satellites electronics',
    'pico-adblocker': 'python micropython raspberry pi pihole pi-hole blocklist electronics',
    'markart.dev': 'website site source code dust javascript webgl',
    markfolio: 'astro react old first website site',
    tennis: 'csv table rust open source pull request',
    'unixporn-dots': 'hyprland rice open source pull request',
    'How compressible is English?': 'compression shannon entropy neural network python',
    'n-body simulation': 'nbody gravity stars galaxy python numpy pygame',
    'Anti-fingerprinting browser': 'firefox tracking',
    'What do tiny language models actually learn?': 'lm lms llm transformer neural network ai machine learning ml',
    'Scaling laws on a laptop': 'language model neural network',
    'P vs NP through SAT solvers': '3-sat dpll',
    now: 'school studying currently latest', shelf: 'reading books book games manga chainsaw man ultrakill haste',
    uses: 'linux arch os operating system', devices: 'laptop macbook mac studio apple macos pc hardware os operating system', stats: 'programming languages commits hours',
    solutions: 'aoc codeforces cses bio british informatics olympiad puzzles python', 'learn-linux': 'terminal shell bash commands',
    wallpapers: 'colours colors color scheme palette background themes picker change', 'new wallpaper': 'change', terminal: 'snake blackjack games', 'light / dark': 'light mode dark mode theme', keybinds: 'keys easter egg konami secret',
  };
  const RUSSIAN = { '~ home': 'привет', about: 'обо мне школа', projects: 'проекты', research: 'исследования', activity: 'активность', contact: 'контакты почта', mste: 'редактор', 'dice-bot': 'бот', 'home server': 'домашний сервер', shelf: 'игры книги', wallpapers: 'обои', terminal: 'терминал' };
  for (const it of items) it.also = `${ALSO[it.name] || ''} ${RUSSIAN[it.name] || ''}`;
  let launcher = null, input, list, nothing, sel = 0, shown = [];

  // small letters, and the keys people have for ’ “ × ² –. Same length, so places in the text still match
  const simple = (t) => t.toLowerCase().replace(/[’‘“”×²³–—−]/g, (c) => `''""x23---`['’‘“”×²³–—−'.indexOf(c)]);
  const letters = (t) => t.replace(/[^\p{L}\p{N}]/gu, '');
  // does the q at this place start a word? "rust" is not looking for "trust". whole: and end it too, give or take an s
  const inWord = /^[\p{L}\p{N}]/u;
  const isWord = (text, q, at, whole) => {
    const before = text[at - 1] || '', after = text.slice(at + q.length).replace(q.length > 2 ? /^s/ : '', '');
    return !inWord.test(before) && !(whole && inWord.test(after));
  };
  // the first place where q does that
  const placeOf = (text, q, whole) => {
    let at = text.indexOf(q);
    while (at >= 0 && !isWord(text, q, at, whole)) at = text.indexOf(q, at + 1);
    return at;
  };
  // the best places for q: the word itself, or else the start of one, or anywhere
  const places = (text, q) => {
    const all = [];
    for (let at = q ? text.indexOf(q) : -1; at >= 0; at = text.indexOf(q, at + 1)) all.push(at);
    return [true, false].map((whole) => all.filter((at) => isWord(text, q, at, whole))).find((some) => some.length) || all;
  };
  const anywhere = (text, q) => places(text, q)[0] ?? -1;
  // where these words stand closest together: { at, to } of each, none if one is missing
  const together = (text, words) => {
    const last = [];
    let best = [], least = Infinity;
    for (const spot of words.flatMap((w, i) => places(text, w).map((at) => ({ i, at, to: at + w.length }))).sort((a, b) => a.at - b.at)) {
      last[spot.i] = spot;
      const now = Object.values(last), far = spot.to - Math.min(...now.map((x) => x.at));
      if (now.length === words.length && far < least) { least = far; best = now; }
    }
    return best.sort((a, b) => a.at - b.at);
  };

  // how well a thing fits what was typed: 0 is not at all, and up to 10 counts only when nothing else is found
  const fit = (item, q) => {
    const name = simple(item.name), at = placeOf(name, q), hay = simple(`${item.name} ${item.kind} ${item.desc} ${item.href || ''}`);
    const short = q.length < 3; // "pi" is not looking for "picker"
    if (name.startsWith(q)) return 100 - name.length;
    if (at >= 0) return 80 - at;
    if (placeOf(item.also, q, true) >= 0) return 65; // "laptop" is looking for the devices before "Scaling laws on a laptop"
    if (!short && placeOf(item.also, q) >= 0) return 60;
    if (name.includes(q)) return short ? 10 : 55; // "arch" is not looking for "research"
    if (placeOf(hay, q, short) >= 0) return 50;
    if (hay.includes(q)) return 10;
    return letters(q).length > 2 && letters(name).includes(letters(q)) ? 20 : 0;
  };
  const score = (item, q) => fit(item, q) * (item.late || 1);
  // Several words can stand anywhere, in any order: "rust projects", "how to install mste"
  const SMALL = /^(an?|all|and|any|are|at|can|did|do|does|for|from|go|have|he|his|how|i|in|is|it|know|made?|many|mark('?s)?|me|much|my|of|on|other|she|her|tell|the|their|there|they|this|to|use|vs|was|what('?s)?|when|where|which|who|why|with|you|your(self)?)$/;
  const wordsOf = (q) => { const all = q.split(/\s+/), big = all.filter((w) => !SMALL.test(w)); return big.length ? big : all; };
  const one = (w) => (w.length > 3 ? w.replace(/s$/, '') : w); // "projects" is looking for "project" too
  const scoreAll = (item, words) => { const s = words.map((w) => fit(item, one(w))); return s.every((x) => x > 10) ? s.reduce((a, b) => a + b) / s.length / 2 * (item.late || 1) : 0; };

  // Search inside pages: /search.json is every page's text, split at its
  // headings (tools/site/build.mjs). Fetched the first time the launcher
  // opens. A hit links to the page with a text fragment, so browsers that
  // support them scroll to the words and highlight them.
  let pageText = null, textFailed = false;
  function loadPageText() {
    if (pageText) return;
    textFailed = false;
    Promise.all([file('/search.json'), file('/solutions/index.json').catch(() => [])]) // and each of the solutions, for "day3p2.py"
      .then(([d, solved]) => {
        if (!pageText) items.push(...solved.map((r) => ({ kind: 'solution', name: `${r.title} · ${r.group}`, desc: r.file, href: `/solutions/#${r.file.replace(/\.\w+$/, '').replace('/', '-')}`, also: '', late: 0.17 })));
        pageText = d.map((p) => ({ ...p, s: p.s.map(([h, body]) => [h, body, simple(body)]) }));
      }, () => { textFailed = true; })
      .then(() => { if (launcher.classList.contains('visible') && input.value.trim()) renderLauncher(); });
  }
  function inPages(q, words) {
    let hits = hitsIn([q], placeOf);
    if (!hits.length && q.length > 2) hits = hitsIn([q], anywhere); // "ml" is not looking for "html"
    return hits.length ? hits : hitsIn(words.map(one), placeOf);
  }
  // how much a text is about w: a long one says everything once, and "example" is hardly "exam"
  const weight = (text, w) => {
    let n = 0;
    for (let at = -1; (at = text.indexOf(w, at + 1)) >= 0;) n += isWord(text, w, at, true) ? 4 : 1;
    return n / (1 + text.length / 2000);
  };
  // the words in their sentence: from its start if that is near, and in pieces where they are far apart
  function cutOut(body, spots) {
    const parts = spots.length ? [] : [[0, 0]];
    for (const { at, to } of spots) if (at - parts.at(-1)?.[1] < 80) parts.at(-1)[1] = to; else parts.push([at, to]);
    const long = (innerWidth < 560 ? 100 : 150) / parts.length; // what .li-desc has lines for
    let b = 0;
    return parts.map(([at, to], i) => {
      const before = body.slice(Math.max(b, at - Math.max(25, long / 2 - to + at)), at), start = before.search(/[.?!] (?!.*[.?!] )/);
      let a = at - before.length;
      if (start >= 0) a += start + 2; else if (a > b) a = Math.min(at, body.indexOf(' ', a) + 1);
      b = Math.max(to + 25, a + long);
      if (b < body.length) b = Math.max(to, body.lastIndexOf(' ', b));
      return `${a && start < 0 && !i ? '…' : ''}${body.slice(a, b).trim()}${b < body.length ? '…' : ''}`;
    }).join(' ');
  }
  function hitsIn(words, find, least = words.length) { // least: how many of the words a place has to have
    const out = [], best = (a, b) => b.s - a.s, many = words.length > 1;
    for (const page of pageText || []) {
      const hits = [], title = simple(page.t);
      for (const [h, body, low] of page.s) {
        const has = (text) => words.filter((w) => find(text, w) >= 0), inHead = has(simple(h)), inText = has(low), named = [...inHead, ...(many ? has(title) : [])];
        const n = new Set([...inText, ...named]).size;
        if (n < least || !(inHead.length + inText.length)) continue;
        // the words the heading and the page's name leave for the text. None: it is the heading itself
        const rest = inText.filter((w) => !named.includes(w)), look = rest.length || inHead.length ? rest : inText;
        const spots = together(low, look), far = look.length > 1 ? spots.at(-1).to - spots[0].at - look.join('').length : 0;
        // the fragment: the matched words in full, each with the word before it, so the browser finds this place in a new tab
        const code = (t) => encodeURIComponent(t).replace(/-/g, '%2D'), texts = look.length ? spots.map(({ at, to }) => {
          const a = body.lastIndexOf(' ', at) + 1, before = body.slice(body.lastIndexOf(' ', a - 2) + 1, a - 1);
          return (a > 1 && inWord.test(before) ? `${code(before)}-,` : '') + code(`${body} `.slice(a, `${body} `.indexOf(' ', to)).replace(/[.,;:!?)”’"]+$/, ''));
        }) : [code(h)];
        hits.push({
          kind: 'in page', part: h, name: h ? `${page.t} › ${h}` : page.t, n,
          s: 1e4 * n + (look.length ? (many ? 100 : 1000) * inHead.length / words.length : 2000) + 4000 / Math.max(40, far) + look.reduce((sum, w) => sum + weight(low, w) / look.length, 0),
          desc: cutOut(body, spots),
          href: `${page.u}#:~:${texts.map((t) => `text=${t}`).join('&')}`,
        });
      }
      out.push(...hits.sort(best).slice(0, 2)); // two places from a page at most
    }
    return out.sort(best).slice(0, 12); // headings first, then where the words are close together and said most
  }

  function found(q, words) {
    if (!q) return items.filter((it) => !it.late);
    const named = items.map((it) => ({ it, s: score(it, q) || scoreAll(it, words) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s);
    const out = named.filter((x) => x.s > 10).map((x) => x.it);
    if (q.length > 2 || (q.length > 1 && !out.length)) out.push(...inPages(q, words));
    return out.length ? out : named.map((x) => x.it); // "lake" finds "bluelake", but only if no page has it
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
  // Only when nothing matches: the same search with the nearest words the site does have, or else what has most of them.
  // A name can be one slip away (two in a long word), and so can a longer word in the pages: "shanon", "leapfrgo"
  const split = (t) => simple(t).split(/[^\p{L}\p{N}]+/u);
  const stem = (w) => w.replace(/^(.{3,}?)(ings?|ions?|ies|e[drs]|ers|e|y)$/, '$1'); // "coding" is looking for "coder" too
  const CYRILLIC = 'йцукенгшщзхъфывапролджэячсмитьбю', LATIN = "qwertyuiop[]asdfghjkl;'zxcvbnm,."; // "рнзкдфтв" is hyprland with the Russian layout on
  let said = null; // every word in the pages
  function nearly(words) { // → what to show, and the words in it
    const names = split(items.map((it) => `${it.name} ${letters(it.name)} ${it.kind} ${it.desc} ${it.also}`).join(' '));
    said ||= pageText && [...new Set(split(pageText.flatMap((p) => p.s.map(([h, , low]) => `${h} ${low}`)).join(' ')))];
    const close = (w, list, long, most) => list.filter((k) => k.length > long && Math.abs(k.length - w.length) <= most).map((k) => [slips(w, k), k]).filter(([n]) => n <= most).sort((a, b) => a[0] - b[0])[0]?.[1];
    const nearest = (w, a = one(w), b = stem(w)) => ([names, said || []].some((list) => list.some((k) => k.startsWith(a) || (b[3] && k.startsWith(b)))) ? w
      : (w.length > 3 && close(w, names, 3, w.length > 7 ? 2 : 1)) || (w.length > 5 && close(w, (said || []).filter((k) => k[0] === w[0]), 4, 1)));
    const near = words.flatMap((w) => split(w.replace(/^\d{4,}$/, (n) => n.replace(/\B(?=(\d{3})+$)/g, ',')))) // 636288 is 636,288 there
      .map((w) => nearest(w) || (/[а-я]/.test(w) && nearest([...w].map((c) => LATIN[CYRILLIC.indexOf(c)] ?? c).join('')))).filter((w) => w && !SMALL.test(w)), some = near.map(stem);
    if (!near.length) return [[], words];
    for (const look of [near, some]) {
      const rows = found(look.join(' '), look);
      if (rows.length) return [rows.slice(0, 8), look];
    }
    const worth = (it) => some.reduce((n, w) => n + (score(it, w) > 10 ? 1000 + score(it, w) : 0), 0);
    const rows = [...items, ...hitsIn(some, placeOf, 1)].map((it) => [it.n * 1000 || worth(it), it]).sort((a, b) => b[0] - a[0]);
    return [rows.filter(([n]) => n && n >= rows[0][0] - rows[0][0] % 1000).slice(0, 8).map((x) => x[1]), some];
  }

  // text, with the part that was searched for marked
  function marked(el, text, q, words) {
    const low = simple(text);
    let from = 0;
    for (const [at, w] of (low.includes(q) ? [q] : words.map(one)).filter(Boolean).map((w) => [anywhere(low, w), w]).sort((a, b) => a[0] - b[0])) {
      if (at < from) continue;
      const hit = document.createElement('b');
      hit.className = 'li-hit';
      hit.textContent = text.slice(at, at + w.length);
      el.append(text.slice(from, at), hit);
      from = at + w.length;
    }
    el.append(text.slice(from));
  }

  // a sum gets its answer, as in the launcher of a desktop
  let plot = null;
  function worked(text) {
    if (!/\d/.test(text) || !/[^\p{L}\d\s.,'"?!]|\d\s*x\s*\d|[a-z]\s*\d/u.test(text)) return [];
    if (!window.Plot) { plot ||= import('/demos/plot.js?v=3').then(() => { if (launcher.classList.contains('visible')) renderLauncher(); }, () => {}); return []; }
    const sum = window.Plot.sum(text), action = async () => { notify({ app: 'clipboard', title: await copy(sum.text) ? `${sum.text} copied` : sum.text }); };
    return sum ? [{ kind: 'sum', name: `= ${sum.says}`, desc: 'copy', action }] : [];
  }

  function renderLauncher(wait) {
    // of an address only its page, and no quotes round a phrase
    const typed = simple(input.value), path = typed.match(/^\s*(?:https?:\/\/)?(?:www\.)?(?:(?:markart\.dev|artyukhov\.co\.uk)\/|github\.com\/markart25\/(?=\w))(?:\?.*=|#)?([\w./-]*)/)?.[1];
    const q = (path ?? typed).replace(/["«»]|\^(?=\d)/g, '').replace(/^[\s']+|[\s'?!.,/]+$/g, '');
    let words = wordsOf(q);
    shown = [...worked(input.value), ...found(q, words)];
    list.textContent = '';
    let none = '';
    if (!shown.length) {
      const waiting = !pageText && !textFailed; // search.json is still on its way
      if (!waiting) [shown, words] = nearly(words);
      const li = document.createElement('li');
      li.className = 'launch-empty';
      li.textContent = waiting ? `looking for “${input.value}” inside the pages…` : `nothing matches “${input.value}”${textFailed ? ' in the names (the text of the pages didn’t load)' : ''}${shown.length ? '. close to it:' : ''}`;
      list.appendChild(li);
      none = li.textContent.replace(`“${input.value}”`, 'it'); // with what you typed in it, it would be read out again at every letter
    }
    if (nothing.textContent !== none) nothing.textContent = none;
    shown.forEach((it, i) => {
      const row = document.createElement('li');
      row.className = it.kind === 'in page' ? 'launch-item launch-text' : 'launch-item';
      row.id = `launch-${i}`;
      row.setAttribute('role', 'option');
      row.innerHTML = '<span class="li-kind"></span><span class="li-name"></span><span class="li-desc"></span>';
      row.children[0].textContent = it.kind;
      marked(row.children[1], it.name, q, words);
      marked(row.children[2], it.desc, q, words);
      row.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(160); } });
      for (const ev of ['click', 'auxclick']) row.addEventListener(ev, (e) => { if (e.button < 2) { sel = i; run(it, e); } });
      list.appendChild(row);
    });
    mark(wait);
  }
  function mark(wait) {
    const rows = list.querySelectorAll('.launch-item');
    rows.forEach((r, i) => r.setAttribute('aria-selected', i === sel));
    input.setAttribute('aria-activedescendant', rows[sel]?.id || '');
    rows[sel]?.scrollIntoView({ block: 'nearest' });
    clearTimeout(turning);
    if (wait || lent) turning = setTimeout(preview, wait || 160);
  }
  // what is chosen shows in the dust, left of the box, if there is room. The words step back for it (style.css)
  const leftOfBox = () => ({ left: Math.max(wide(), parseFloat(getComputedStyle(barEl).paddingLeft) * zoom() * 0.7), top: barEl.getBoundingClientRect().height, right: launcher.firstElementChild.getBoundingClientRect().left - 20, bottom: (window.visualViewport?.height || innerHeight) - 20 }); // that: what a tablet's keyboard leaves
  function preview() {
    const it = shown[sel] || {}, path = it.href && !it.external ? clean(it.href.split(/[?#]/)[0]) : '', { left, right } = leftOfBox();
    const name = it.section ? shapesIn(it.section) : it.wall ? PICTURE : it.shape || path;
    if (!Dust.ok || !roomy() || right - left < 220) { giveBack(); return; }
    if (!lent && !Dust.has(name)) return;
    lent ||= { where: 'beside the box', room: leftOfBox };
    root.classList.add('choosing');
    if (path && !alone) fetchPage(path).catch(() => {}); // so it is there by the time you open it
    become(name)?.then(() => peekAt(shown[sel]?.wall));
  }
  let last = null; // what was typed when something was opened, and its row: the next search begins there
  function run(it, e) {
    if (it.href && (e.ctrlKey || e.metaKey || e.button === 1)) { window.open(it.href, '_blank', 'noopener'); return; } // like a link
    last = input.value && [input.value, sel];
    const go = it.section ? () => goSection(it.section) : it.href && !it.external ? () => visit(it.href, { part: it.part }) : it.shape === PICTURE && it.action;
    if (go) { leaveFor(launcher, go); return; }
    closeOverlay(launcher);
    if (it.action) it.action(); else window.open(it.href, '_blank', 'noopener');
  }
  // to a section of the home page, from anywhere
  function goSection(id) {
    if (!page && Desk.home) return Desk.home.show(id, { push: true, focus: true });
    return visit(`/?ws=${id}`);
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
      nothing = launcher.querySelector('[role="status"]'); // says it when nothing matches: the results speak for themselves
      launcher.addEventListener('mousedown', (e) => { if (e.target !== input && (e.target !== list || e.offsetX < list.clientWidth)) e.preventDefault(); }); // a click that opens nothing: you can type on. Not for the scrollbar
      input.addEventListener('input', () => { sel = 0; renderLauncher(380); });
      for (const ev of ['mousedown', 'mouseup']) launcher.addEventListener(ev, (e) => { if (e.target !== input) e.preventDefault(); }); // the box keeps the keys, and a middle click pastes nothing into it
      input.addEventListener('keydown', (e) => {
        const key = keyOf(e), down = key === 'ArrowDown' || (key === 'Tab' && !e.shiftKey) || (e.ctrlKey && /^[nj]$/.test(key)), up = /^(ArrowUp|Tab)$/.test(key) || (e.ctrlKey && (key === 'p' || (key === 'k' && sel)));
        if (down || up) { e.preventDefault(); sel = (sel + (down ? 1 : -1) + shown.length) % (shown.length || 1); mark(160); }
        else if (e.key === 'Enter') { e.preventDefault(); if (shown[sel]) run(shown[sel], e); }
      });
    }
    [input.value, sel] = last || ['', 0]; last = null;
    input.placeholder = innerWidth < 560 ? 'search every page and word…' : 'search projects, research, pages and every word in them…';
    renderLauncher();
    loadPageText();
    openOverlay(launcher, input);
    input.select();
  }

  // --- Shortcuts ---
  let keys = null;
  function openKeys() {
    if (!keys) {
      keys = makeOverlay('Keyboard shortcuts', `
        <div class="win-head"><span class="wh-path">keybinds</span>
          <span class="wh-right"><button class="win-btn win-close" type="button" aria-label="Close">${CROSS}</button></span></div>
        <ul class="keys-list" tabindex="0">${document.getElementById('own-keys')?.innerHTML || `
          <li><kbd>1</kbd>–<kbd>7</kbd><span>go to a section</span></li>
          <li><kbd>scroll</kbd> <kbd>j</kbd> <kbd>k</kbd><span>next / previous, or down / up on a page</span></li>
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
        <p class="keys-hint"><span class="k-dust">drag a shape to turn it, click a part of it to read about that. </span>also try <span class="keys-code">↑↑↓↓←→←→BA</span></p>`);
    }
    openOverlay(keys, keys.querySelector('.win-close'));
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
          <span class="wh-right"><a class="wp-count" href="/wallpapers/" data-shape="" title="Every wallpaper and its colours">${W.list.length} wallpapers →</a><button class="win-btn win-close" type="button" aria-label="Close">${CROSS}</button></span></div>
        <ul class="wp-grid" role="list"></ul>
        <div class="wp-foot">
          <button class="win-btn wp-random" type="button"><svg class="wb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>random <kbd>w</kbd></button>
          <button class="win-btn wp-share" type="button" title="Copy a link that opens the site with this wallpaper"><svg class="wb-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/></svg>copy link <kbd>c</kbd></button>
          <span class="wp-hint">arrows move · <kbd>⏎</kbd> apply · <kbd>esc</kbd> close</span>
        </div>`);
      walls.classList.add('wp-overlay');
      const grid = walls.querySelector('.wp-grid');
      const tiles = W.list.map((url) => {
        const li = document.createElement('li'), b = document.createElement('button');
        b.type = 'button';
        b.className = 'wp-item';
        b.innerHTML = '<img alt="" width="480" height="300" loading="lazy" decoding="async"><span class="wp-name"></span>';
        b.querySelector('img').src = W.thumb(url);
        b.querySelector('.wp-name').textContent = W.name(url);
        b.setAttribute('aria-label', `Wallpaper: ${W.name(url)}`);
        b.addEventListener('click', () => {
          showWall(null, 0, url);
          tiles.forEach((x) => x.classList.toggle('is-loading', x === b));
          W.set(url, { announce: false, done: () => b.classList.remove('is-loading') });
        });
        li.append(b);
        grid.append(li);
        return b;
      });
      grid.style.setProperty('--half', Math.ceil(W.list.length / 2)); // two even rows on a big screen
      const mark = () => {
        const now = tiles[W.list.indexOf(W.current())];
        if (document.activeElement?.matches('.wp-item.is-current')) now?.focus(); // w: the keys go on from the new one
        tiles.forEach((b) => { b.classList.toggle('is-current', b === now); b.setAttribute('aria-pressed', b === now); });
        if (walls.classList.contains('visible')) now?.scrollIntoView({ block: 'nearest' });
        if (looking) showWall(null, 0, looking); // w, or the button: what belongs here shows in its colours
      };
      mark();
      document.addEventListener('wallpaper-change', mark);
      walls.querySelector('.wp-random').addEventListener('click', () => W.reroll());
      walls.querySelector('.wp-share').addEventListener('click', copyWallLink);
      const every = walls.querySelector('.wp-count');
      every.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { closeOverlay(walls); return; } // a tab of its own
        e.preventDefault();
        leaveFor(walls, () => visit(PICTURE));
      });
      // arrow keys move through the grid by its real column count
      grid.addEventListener('keydown', (e) => {
        const i = tiles.indexOf(document.activeElement), row = (b) => b.offsetTop;
        const cols = tiles.filter((b) => row(b) === row(tiles[0])).length;
        const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, l: 1, h: -1, j: cols, k: -cols }[keyOf(e)];
        if (i < 0 || !step || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        const to = tiles[Math.min(tiles.length - 1, Math.max(0, i + step))];
        if (Math.abs(step) === 1 || row(to) !== row(tiles[i])) to.focus(); // up from the top row stays there
      });
      // point at one and the dust is that picture, until you leave them. Picking it brings back what was there, in its colours
      const on = ({ target: t }) => (t === every ? W.current() : W.list[tiles.indexOf(t.closest('.wp-item'))]);
      for (const el of [grid, every]) {
        el.addEventListener('pointerenter', () => { picked = null; });
        el.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && on(e)) showWall(on(e), 140); });
        el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') showWall(null, 300); });
      }
      walls.addEventListener('focusin', (e) => { if (walls.contains(e.relatedTarget) && e.target.matches(':focus-visible')) showWall(on(e), 140); });
    }
    const there = Dust.ok && Dust.info().asked === PICTURE; // you came from its name in the bar, or from the search: it only moves up here
    openOverlay(walls, walls.querySelector('.wp-item.is-current') || walls.querySelector('.wp-item'));
    if (!Dust.ok || !roomy()) return;
    lent = { where: 'above the menu', room: (r) => ({ ...r, bottom: Math.min(r.bottom, innerHeight - walls.firstElementChild.offsetHeight * zoom() - 12) }) }; // not where it is now: it is still on its way up
    if (there) looking = W.current();
    become(looking && PICTURE);
    Dust.warm(PICTURE);
  }
  let looking = null, picked = null; // the wallpaper that shows, and the one just picked: the pointer has to leave that first
  function showWall(url = null, wait, pick = null) {
    if (!lent || (url && url === picked)) return;
    picked = pick;
    if (url === looking) return;
    looking = url;
    clearTimeout(turning);
    turning = setTimeout(() => { Dust.visit(url && PICTURE)?.then(() => peekAt(looking)); }, wait);
  }

  // Copy a link to this page with the current wallpaper baked in (?wall=…)
  async function copyWallLink() {
    const W = window.__wall, url = W.link(), ok = await copy(url);
    notify({
      app: 'clipboard',
      title: ok ? 'wallpaper link copied' : 'couldn’t copy the link',
      body: ok ? `anyone opening it gets ${W.name(W.current())} · ?wall=${W.slug(W.current())}` : url,
      timeout: ok ? 3200 : 8000,
    });
  }

  document.addEventListener('click', (e) => { if (e.target.closest('[data-launch]')) openLauncher(); });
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
  // the key as the shortcuts mean it: where another alphabet is switched on, the one in the same place (й is q, . is /)
  function keyOf({ key, code = '', shiftKey }) {
    if (key?.length !== 1 || (key < '\x7f' && !(code === 'Slash' && /[.,]/.test(key)))) return key;
    const there = { Slash: '/?', BracketLeft: '[{', BracketRight: ']}' }[code] || (/^Key[A-Z]$/.test(code) && code[3].toLowerCase() + code[3]);
    return there ? there[+shiftKey] : key;
  }
  let lastG = -1e3; // when g was pressed: it waits a second for the next key
  document.addEventListener('keydown', (e) => {
    const key = keyOf(e);
    // an open pop-up dialog (the colour export on /wallpapers) owns the keyboard:
    // its Esc closes just the dialog, and no shortcut reaches the page behind it
    if (document.querySelector('dialog[open]')) return;
    const lb = document.querySelector('.lightbox.visible');
    if (lb) {
      // the lightbox handles Esc itself; q closes it too, nothing else gets through
      if (key === 'q' && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); lb.querySelector('.lb-close')?.click(); }
      return;
    }
    let ov = openOverlayEl();
    const plainKey = !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target);
    if (ov === launcher && plainKey && e.target === body && !/^(Escape|Tab)$/.test(key)) { input.focus(); return; } // the search is open but its box lost the keys (Firefox, when a result's own tab closes)
    // Ctrl+K works from inside a text box too; / there is just a slash
    if ((key === 'k' && (e.ctrlKey || e.metaKey) && !e.altKey) || (key === '/' && plainKey)) {
      e.preventDefault();
      if (ov !== launcher) openLauncher(); else input.select(); // to type something else
      return;
    }
    // the keys on the sheet work while you read it: it closes and they do what it says
    if (ov === keys && plainKey && /^[1-7jktwWdfgGpn{}]$/.test(key)) {
      if (typing(lastFocus)) lastFocus = null; // or the letter lands in there
      closeOverlay(ov);
      ov = null;
    }
    if (ov) {
      if (key === 'Escape' || (plainKey && (key === 'q' || (ov === keys && key === '?')))) { e.preventDefault(); closeOverlay(ov); }
      else if (ov === walls && plainKey && key === 'w') { e.preventDefault(); window.__wall.reroll(); }
      else if (ov === walls && plainKey && key === 'c') { e.preventDefault(); copyWallLink(); }
      else if (key === 'Tab' && !e.defaultPrevented) { // stays among its own buttons
        e.preventDefault();
        const all = [...ov.querySelectorAll('a[href], button, input, [tabindex="0"]')].filter((b) => b.offsetWidth);
        all[(all.indexOf(document.activeElement) + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
      }
      return;
    }

    if (key === 'Escape' && !alone && typing(e.target) && !e.defaultPrevented && !e.isComposing) { e.target.blur(); return; } // out of the box: the keys are the page's again
    if (!plainKey || e.defaultPrevented) return;
    // nothing has the keys (you clicked the dust, or f hid what had them): they are for the page
    if (page && roomy() && e.target === body && /^( |Arrow|Page|Home|End)/.test(key)) page.el.querySelector('.win-scroll')?.focus({ preventScroll: true });
    if (key === '?') { e.preventDefault(); openKeys(); return; }
    if (key === 'W') { e.preventDefault(); openWallpapers(); return; }
    if (key === 'w') { window.__wall?.reroll(); return; }
    if (root.classList.contains('bare') && (key === 'Escape' || key === 'q')) { bare(false); return; }
    if (page && (key === 'q' || key === 'Escape')) { e.preventDefault(); closePage(); return; }

    if (performance.now() - lastG < 1000) {
      lastG = -1e3;
      const id = { h: 'home', p: 'projects', c: 'contact', r: 'research', a: 'about' }[key];
      if (id) { e.stopImmediatePropagation(); goSection(id); }
      else if (key === 'g') toEnd(-1);
      return;
    }
    if (key === 'g') { lastG = performance.now(); return; }
    if (key === 'd') { window.__theme.toggle(); return; }
    if (alone) return;
    if (key === 'f' && Dust.ok && roomy()) bare(!root.classList.contains('bare'));
    else if (key === 't') { e.preventDefault(); toTerminal(); }
    else if (page && /^[1-7]$/.test(key)) { e.preventDefault(); goSection(SECTIONS[key - 1].id); } // or home.js, open again by then, goes there as well
    else if (key === 'G') toEnd(1);
    else if (page && /^[jk]$/.test(key)) scrollPage(key === 'j' ? 70 : -70);
    else if (page && /^[{}]$/.test(key)) page.hop(key === '}' ? 1 : -1);
    else if (page && /^[pn]$/.test(key) && !e.repeat) page.el.querySelector(key === 'n' ? '.pn-next' : '.pn-prev')?.click();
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
    if (on) notifyStack.querySelectorAll('.notify').forEach((n) => n.click());
    unsay = on ? notify({ app: 'just the dust', body: 'f brings the words back', timeout: 2600 }) : null; // the bar is gone too
  }

  /* ------------------------------------------------------------------
     What this browser has seen before
     ------------------------------------------------------------------ */
  // What localStorage held when this tab was opened. The pages go on writing to
  // it, so the tab keeps a copy in sessionStorage until it closes.
  const atFirst = (key, copy) => {
    let was = null;
    try {
      was = sessionStorage.getItem(copy);
      if (was === null) { was = localStorage.getItem(key) || ''; sessionStorage.setItem(copy, was); }
    } catch {}
    return was || '';
  };
  const ukTime = (date) => date.toLocaleString('sv-SE', { timeZone: 'Europe/London' }).slice(0, 16);
  const isTime = (t) => /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t);

  /* When this browser last opened the site, as 'YYYY-MM-DD HH:MM' in UK time
     (the same clock as the commit times in /stats.json), or '' on a first
     visit. Never sent anywhere. */
  let since = atFirst('last-visit', 'since');
  if (!isTime(since)) since = '';
  // the start page opens all day long: it doesn't count as visiting the site
  if (!('noVisit' in body.dataset)) setTimeout(() => { try { localStorage.setItem('last-visit', ukTime(new Date())); } catch {} }, 1000); // after the dust, like the clocks

  /* The site only changes when the home server pulls a new image, so a
     commit made before the last visit can still be new to the visitor if it
     went live afterwards. So the browser also remembers which build of the
     data it last saw: when /stats.json was generated (seen-build) and the
     page dates in /updated.json (seen-updated). sinceData is the earlier of
     the last visit and that build's time: commits after it are new to this
     visitor. */
  const seenBuild = atFirst('seen-build', 'since-build');
  let seenUpdated = null;
  try { seenUpdated = JSON.parse(atFirst('seen-updated', 'since-updated') || 'null'); } catch {}
  const sawUpdated = (map) => { try { if (map && Object.keys(map).length) localStorage.setItem('seen-updated', JSON.stringify(map)); } catch {} };

  // A file of data, fetched once however many scripts want it. One that failed is asked for again
  const files = {};
  const file = (path) => (files[path] ||= fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${path}: ${r.status}`))))
    .catch((e) => { delete files[path]; throw e; }));
  const stats = () => file('/stats.json').then((s) => { try { localStorage.setItem('seen-build', s.generated); } catch {} return s?.commits?.byDay ? s : null; }, () => null);

  Object.defineProperties(Desk, Object.getOwnPropertyDescriptors({
    since, seenUpdated, sawUpdated, stats, file,
    get sinceData() { const built = ukTime(new Date(seenBuild)); return isTime(built) && built < since ? built : since; },
    reduceMotion, roomy, zoom, wide, keyOf, notify, bare, openLauncher, openKeys, openWallpapers, copyWallLink,
    SECTIONS, SITE: { PROJECTS, RESEARCH, PAGES }, fetchPage,
    visit, markSection, sectionIn, stay, slips, copy, copyAddress, noPointer, tip,
    overlayOpen: () => !!(openOverlayEl() || document.querySelector('dialog[open], .lightbox.visible')),
    get reading() { return !!page; },
  }));

  tick();
  root.classList.toggle('reading', !!page);
  if (page) {
    if (!roomy() && location.hash) try { history.scrollRestoration = 'auto'; } catch {}
    start(page, { first: true });
    // reloaded: to where you were. The browser goes there too, but before the scripts have made the page as long as it was
    if (typeof history.state?.y === 'number' && performance.getEntriesByType('navigation')[0]?.type !== 'navigate') scrollBack(history.state.y);
    // so that closing this page is as quick as closing any other
    if (!alone) setTimeout(() => (window.requestIdleCallback || setTimeout)(() => fetchPage('/').catch(() => {})), 2500);
  }
  // Back before a reloaded page was there: the browser changed the address and showed this page under it
  if (!alone && (page?.path || '/') !== clean(location.pathname)) { moving = true; visit(location.href, { pop: true }); }
  window.visualViewport?.addEventListener('resize', () => {
    root.classList.toggle('zoomed', visualViewport.scale > 1.05);
    // a phone's keyboard covers the page without making it smaller: this is what is left (the search box, style.css)
    if (visualViewport.scale < 1.01) root.style.setProperty('--seen', `${Math.round(visualViewport.height)}px`);
  });
  document.addEventListener('layout-change', () => { if (!roomy()) { root.classList.remove('bare'); giveBack(); } setTimeout(() => Dust.settle(), 0); }); // f only works on big screens
})();
