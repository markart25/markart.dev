// /start/ — a start page: the time, a search box and your own links.
//
// The links are a small text file you edit on the page, in the style of a
// config file. It is kept in this browser (localStorage: start-links) and
// never sent anywhere, so each browser has its own. Moving them to another
// one is copying the text across.
//
//   [group]
//   name = address
//
// Searches are remembered the same way (start-searches), to fill in with Tab.

(() => {
  const $ = (id) => document.getElementById(id);
  const make = (tag, what, ...inside) => { const el = Object.assign(document.createElement(tag), what); el.append(...inside); return el; };
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
  };

  /* ---------- the time, on the visitor's own clock ---------- */
  const time = $('st-time'), date = $('st-date');
  let shown = '';
  const tick = () => {
    const now = new Date(), t = now.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (t === shown) return;
    shown = t;
    time.textContent = t;
    date.textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  tick();
  setInterval(tick, 1000);

  /* ---------- addresses ---------- */
  // package.json and next.js look like addresses, but no site ends in these
  const FILE = /\.(js|jsx|ts|tsx|mjs|css|html?|json|ya?ml|toml|xml|php|rb|lua|cpp|hpp|java|txt|conf|cfg|ini|log|csv|exe|dll|pdf|png|jpe?g|svg)$/;
  // "github.com", "192.168.1.10:8080", "nas:5000", "https://…" → a URL; anything else → null.
  // Only http and https, so a link can never be a script.
  function toUrl(text) {
    const s = text.trim();
    if (!s || /\s/.test(s)) return null;
    let full = s;
    if (!/^https?:\/\//i.test(s)) {
      const m = s.match(/^([^/?#:]+)(:\d+)?([/?#].*)?$/);
      if (!m) return null;
      const host = m[1].toLowerCase();
      const ip = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
      const local = ip || /(^|\.)localhost$|\.(local|lan|home|home\.arpa|internal)$/.test(host)
        || (/^:\d{4,5}$/.test(m[2]) && /^[a-z][a-z\d-]*$/.test(host)); // nas:5000, but python:3 is a search
      if (!local && (FILE.test(host) || !/^([\p{L}\p{M}\d-]+\.)+([\p{L}\p{M}]{2,}|xn--[a-z0-9-]+)$/u.test(host))) return null;
      full = `${local ? 'http' : 'https'}://${s}`; // things at home rarely have a certificate
    }
    try {
      const url = new URL(full);
      if (/(^|\.)xn--/.test(url.host)) url.typed = full.split(/[/?#]/)[2].split('@').pop().toLowerCase(); // москва.рф, not xn--80adxhks.xn--p1ai
      return url;
    } catch { return null; }
  }
  const hostOf = (url) => (url.typed || url.host).replace(/^www\./, '');
  // the shape of a link in the dust: a page of this site is itself, and what has a logo is that, by its name or a part of its
  // address (wiki.archlinux.org). Anything else is this page's own shape, with its name in the greeting's place, see below
  const PLAIN = '/start/', CALLED = { archlinux: 'arch', archwiki: 'arch', cpp: 'cplusplus', cppreference: 'cplusplus', bash: 'gnubash', 'rust-lang': 'rust', crates: 'rust', kernel: 'linux', 'git-scm': 'git', hypr: 'hyprland', typescriptlang: 'typescript', fedoraproject: 'fedora', aoc: 'adventofcode' };
  const NEWS = new URL($('st-news').href), isNews = (url) => url.host === NEWS.host; // the page my AI writes: a sheet over the Mac on /local-ai/
  function shapeOf(url, name = '') {
    const { fileOf, has } = window.DustShapes || {}, at = (url.typed || url.hostname).split('.');
    if (!has) return PLAIN;
    if (isNews(url)) return '/local-ai/';
    if (url.origin === location.origin || /^(www\.)?(markart\.dev|artyukhov\.co\.uk)$/.test(url.hostname)) return url.pathname === '/' ? 'hello' : has(url.pathname) ? url.pathname : PLAIN;
    const parts = [name.toLowerCase().replace(/\+/g, 'plus').replace(/[\s.-]/g, ''), ...(at.length < 2 ? at : /\.github\.io$/.test(url.hostname) ? [] : at.slice(0, -1).reverse())];
    return parts.map((p) => (Object.hasOwn(CALLED, p) ? CALLED[p] : p)).find((p) => fileOf(p) === 'marks') || PLAIN;
  }

  /* ---------- links.conf ---------- */
  function parse(text) {
    const groups = [], errors = [];
    let group = null, at = -1; // at: the first line that is wrong
    text.split('\n').forEach((raw, i) => {
      const l = raw.trim();
      if (!l || l.startsWith('#')) return;
      const head = l.match(/^\[(.+)\]$/);
      if (head) { group = { name: head[1].trim(), links: [] }; groups.push(group); return; }
      // an address by itself (it may have an = in it), or name = address
      const alone = toUrl(l), named = alone ? null : l.match(/^([^=]*?)\s*=\s*(.+)$/);
      const url = alone || (named && toUrl(named[2]));
      if (!url) { if (at < 0) at = i; errors.push(`line ${i + 1}: ${named ? `“${named[2]}” is not a web address${/^[a-z][\w-]*(:\d+)?(\/|$)/i.test(named[2]) ? ' (for a machine at home, put http:// in front)' : ''}` : 'write it as  name = address'}`); return; }
      if (!group) { group = { name: '', links: [] }; groups.push(group); }
      group.links.push({ name: named?.[1] || hostOf(url), url });
    });
    return { groups: groups.filter((g) => g.links.length), errors, at };
  }

  const KEY = 'start-links';
  const view = $('st-view'), edit = $('st-edit'), box = $('st-conf'), errors = $('st-errors'), editBtn = $('st-edit-btn');
  let links = [];
  let before = ''; // what was saved when the editor opened
  let told = ''; // what the editor has already warned about: doing it again goes ahead

  function render() {
    const { groups } = parse(store.get(KEY) || '');
    links = groups.flatMap((g) => g.links);
    if (!links.length) {
      view.replaceChildren(make('div', { className: 'st-empty' },
        make('p', {}, 'No links here yet. Add the sites you open every day and they’ll be here each time, saved in this browser only.'),
        make('button', { type: 'button', className: 'demo-btn is-primary', onclick: () => setEditing(true) }, 'add links')));
      return;
    }
    const row = (l) => {
      const a = make('a', { className: 'st-link', href: l.url.href, rel: 'noreferrer' },
        make('span', { className: 'st-name' }, l.name), make('span', { className: 'st-host' }, hostOf(l.url)));
      const n = links.indexOf(l) + 1;
      if (n <= 9) {
        a.append(make('kbd', {}, n));
        a.lastChild.setAttribute('aria-hidden', 'true');
      }
      return make('li', {}, a);
    };
    view.replaceChildren(...groups.map((g) => make('section', { className: 'st-group' },
      ...(g.name ? [make('h2', {}, g.name)] : []), make('ul', {}, ...g.links.map(row)))));
  }

  // the whole editor on the screen, with its buttons and what went wrong
  const show = () => { box.focus({ preventScroll: true }); edit.scrollIntoView({ block: 'nearest' }); };
  const say = (text) => { errors.textContent = text; show(); };
  function goToLine(n) { // selected, a third of the way down the box
    const rows = box.value.split('\n'), from = rows.slice(0, n).reduce((sum, row) => sum + row.length + 1, 0);
    box.setSelectionRange(from, from + rows[n].length);
    box.scrollTo(0, n * parseFloat(getComputedStyle(box).lineHeight) - box.clientHeight / 3);
  }
  const warn = (about, text) => { if (told === about) return false; told = about; say(text); return true; };
  const changed = () => box.value.trim() !== before.trim();
  const leaving = (e) => { if (changed()) e.preventDefault(); }; // the browser asks before it closes the tab
  const CANT = 'this browser won’t let the page save anything (private mode, or site data is blocked)';
  function setEditing(on) {
    told = '';
    (on ? addEventListener : removeEventListener)('beforeunload', leaving); // only then: some browsers don't keep a page that has one for Back
    edit.hidden = !on;
    view.hidden = on;
    editBtn.hidden = on;
    errors.textContent = '';
    if (on) {
      box.value = before = store.get(KEY) || '';
      if (!store.set(KEY, before)) errors.textContent = CANT; // said before you type them all in
      show();
    } else editBtn.focus({ preventScroll: true });
  }
  function save() {
    const { errors: bad, at } = parse(box.value);
    if (bad.length) { goToLine(at); say(bad.slice(0, 4).join('\n') + (bad.length > 4 ? `\nand ${bad.length - 4} more` : '')); return; }
    const now = store.get(KEY) || '';
    if (now !== before && now !== box.value.trim()) { // another tab saved while this one was open
      before = now; // told once: saving again goes ahead
      told = 'cancel';
      say('your links were changed in another tab while this was open.\nsave again to replace them with these, or cancel to keep them');
      return;
    }
    if (now && !box.value.trim() && warn('empty', 'this removes all your links.\nsave again to go ahead, or cancel to keep them')) return;
    if (!store.set(KEY, box.value.trim())) { say(CANT); return; }
    render();
    setEditing(false);
  }
  editBtn.addEventListener('click', () => setEditing(true));
  edit.addEventListener('submit', (e) => { e.preventDefault(); save(); });
  $('st-cancel').addEventListener('click', () => {
    if (changed() && box.value.trim() && warn('cancel', 'your changes aren’t saved yet.\ncancel again to drop them')) return;
    render(); // another tab may have saved
    setEditing(false);
  });
  box.addEventListener('input', () => { told = ''; });
  box.addEventListener('keydown', (e) => {
    if (e.key === 's' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); }
  });
  // saved in another tab: show it here too, unless this one is mid-edit
  addEventListener('storage', (e) => { if (e.key === KEY && edit.hidden) render(); });
  render();

  /* ---------- search ---------- */
  const ENGINES = {
    duckduckgo: ['DuckDuckGo', 'https://duckduckgo.com/?q='],
    google: ['Google', 'https://www.google.com/search?q='],
    brave: ['Brave', 'https://search.brave.com/search?q='],
    startpage: ['Startpage', 'https://www.startpage.com/sp/search?query='],
  };
  const form = $('st-search'), q = $('st-q'), engine = $('st-engine'), hint = $('st-hint');
  for (const [id, [name]] of Object.entries(ENGINES)) engine.add(new Option(name, id));
  const saved = store.get('start-engine');
  if (ENGINES[saved]) engine.value = saved;

  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  // what Enter would do: one of your links by name, today's news, an address, or a search.
  // A question mark in front always searches.
  function target() {
    const s = q.value.trim();
    if (!s) return null;
    const [name, base] = ENGINES[engine.value];
    const search = (words) => ({ href: base + encodeURIComponent(words), says: `search ${name}` });
    if (s.startsWith('?')) return s.slice(1).trim() ? search(s.slice(1).trim()) : null;
    const mine = links.find((l) => same(l.name, s));
    if (mine) return { href: mine.url.href, link: mine, says: `open ${mine.name} (${hostOf(mine.url)})` };
    const nth = /^[1-9]$/.test(s) && links[s - 1]; // its number, typed in here instead of beside the box
    if (nth) return { href: nth.url.href, nth, link: nth, says: `open ${nth.name} · put ? in front to search instead` };
    if (/^(the |today['’]?s )?news( today)?$/i.test(s)) return { href: NEWS.href, link: { url: NEWS }, says: 'read today’s news · put ? in front to search instead' };
    const url = toUrl(s);
    return url ? { href: url.href, link: { url }, says: `go to ${hostOf(url)} · put ? in front to search instead` } : search(s);
  }
  const finger = matchMedia('(pointer: coarse)').matches;
  const idle = finger ? 'a search, an address, a sum or one of your links' : 'a search, an address, a sum, or one of your links by name or number';
  const showHint = () => { const t = target(); hint.textContent = t ? `⏎ ${t.says}` : idle; suggest(); answer(t); };

  /* ---------- in the dust ---------- */
  // What is in the box shows there as well once you stop typing: a sum and what it comes to, or where Enter goes: a logo, or
  // the name of the link in the greeting's place. Emptied, it is the greeting again. A click on it copies the answer, or goes
  // there. A link shows the same while you point at it. Nothing here holds up the next key
  const NONE = { shape: PLAIN, words: null };
  let typed = NONE, words = null, later = 0, link = null, over = false, pressed = [0, 0]; // typed: what the box makes of it. words: what stands there now, null for the greeting. link: the one pointed at, if it has to be written
  const neat = (s) => s.trim().replace(/\s*=$/, '').replace(/\*\*/g, '^').replace(/(\d|\))\s*x\s*(?=[\d(.])/gi, '$1 × ').replace(/\s*[*×·]\s*/g, ' × ').replace(/\s*[/÷]\s*/g, ' ÷ ')
    .replace(/([\d.)%²³π])\s*([-−–+])\s*/g, (_, before, sign) => `${before} ${sign === '+' ? '+' : '−'} `).replace(/-(?=[\d.(])/g, '−')
    .replace(/^(−?)(\d{5,})(?![\d,])/, (_, sign, n) => sign + n.replace(/\B(?=(\d{3})+$)/g, ',')); // 23*7 as you'd write it
  function write() {
    const to = link ? ['', link.firstChild.textContent] : typed.words;
    if (String(to) !== String(words)) window.Dust.remake(PLAIN, { said: (words = to) });
  }
  function answer(t) {
    const v = q.value.trim(), shape = t?.link ? shapeOf(t.link.url, t.link.name) : PLAIN;
    const to = sum ? { shape: PLAIN, words: [`${neat(v)} =`, neat(sum.text)], copies: sum.text } : shape !== PLAIN ? { shape, words: null, lights: isNews(t.link.url) ? ['tech-news'] : null } : t?.link?.name ? { shape, words: ['', t.link.name] } : NONE;
    clearTimeout(later);
    if (String([to.shape, to.words]) === String([typed.shape, typed.words]) || (to === NONE && v && v === typed.copies)) return; // Tab has put the answer in the box: it stays
    later = setTimeout(() => {
      if (!window.Dust?.ok) return;
      const back = to === NONE && typed.shape === PLAIN;
      typed = to;
      if (to !== NONE) link = null; // what you type comes before what the pointer lies on, but the greeting doesn't
      write();
      if (!back) Dust.show(to.shape);
      Dust.hold(to.lights || null);
      if (over) point();
    }, !v ? 160 : t?.nth ? 500 : to !== NONE ? 180 : 800); // a digit is a link's number, but more often the first of a sum
  }

  // a link says what its shape is the first time it is needed, and dust.js does the rest. Only the words are changed here
  const linkAt = (e) => {
    const a = e.target.closest?.('.st-link');
    if (a && !a.dataset.shape) {
      const { url } = links[[...view.querySelectorAll('.st-link')].indexOf(a)];
      a.dataset.shape = shapeOf(url, a.firstChild.textContent);
      if (isNews(url)) a.dataset.dust = 'tech-news';
    }
    return a;
  };
  let resting = 0, way = { x: 0, y: 0, t: 0, v: 0 }; // way: how fast the pointer goes. What it only crosses isn't meant, as in dust.js
  function rest(a) {
    const to = a?.dataset.shape === PLAIN ? a : null;
    if (to === link) return;
    link = to;
    clearTimeout(resting);
    const arrive = () => { if (link && way.v > 0.5 && performance.now() - way.t < 60) resting = setTimeout(arrive, 40); else if (window.Dust?.ok && window.Desk?.roomy()) write(); };
    resting = setTimeout(arrive, to ? 100 : 240);
  }
  view.addEventListener('pointerover', linkAt);
  view.addEventListener('pointermove', (e) => { // not pointerover: that also comes when the page opens under a pointer at rest
    if (e.pointerType === 'touch') return;
    const t = performance.now(), v = Math.hypot(e.clientX - way.x, e.clientY - way.y) / Math.max(4, t - way.t);
    way = { x: e.clientX, y: e.clientY, t, v: (way.v + v) / 2 };
    rest(linkAt(e));
  }, { passive: true });
  view.addEventListener('pointerleave', () => rest(null));
  view.addEventListener('focusin', (e) => { const a = linkAt(e); if (a?.matches(':focus-visible')) { rest(a); window.Dust?.visit(a.dataset.shape); } }); // with the arrows as well as with Tab
  view.addEventListener('focusout', () => { rest(null); window.Dust?.visit(); });

  // pointing at the dust, and clicking it
  const onIt = (e, says) => { // says: the label is there. With a mouse that counts for a click, though the word may have turned a little since
    if (typed === NONE || !e.target.matches?.('#dust, html, body, main') || Dust.info().scene !== typed.shape) return false;
    if (says) return true;
    const part = Dust.under(e.clientX, e.clientY);
    return typed.words ? part === 'word' : part != null;
  };
  function point(e) {
    const on = !!e && !e.buttons && onIt(e);
    if (on !== over) Dust.hold(on && typed.words ? ['word'] : typed.lights || null);
    over = on;
    document.getElementById('dust')?.classList.toggle('answers', over);
    window.Desk?.tip(over ? (typed.copies ? 'copy' : target()?.says.replace(/ [(·].*/, '')) : '', e);
  }
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && (typed !== NONE || over)) point(e); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { if (over) point(); });
  addEventListener('pointerdown', (e) => { pressed = [e.clientX, e.clientY]; });
  addEventListener('click', async (e) => {
    if (Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 5 || !onIt(e, over && e.pointerType !== 'touch')) return;
    const { copies } = typed;
    if (!copies) { go(); return; }
    if (!finger) q.focus({ preventScroll: true });
    window.Desk.notify({ app: 'clipboard', title: await window.Desk.copy(copies) ? `${copies} copied` : copies });
  });

  /* ---------- remembered searches ---------- */
  // [{ t: text, n: times used, at: last used }], most used first
  const PAST = 'start-searches', KEEP = 300;
  const field = q.closest('.st-field'), ghost = $('st-ghost'), tab = $('st-tab'), past = $('st-past');
  function readPast() { // none yet, or damaged: an empty list
    try { return JSON.parse(store.get(PAST)).filter((x) => typeof x?.t === 'string' && x.n > 0); } catch { return []; }
  }
  function writePast(list) {
    list.sort((a, b) => b.n - a.n || b.at - a.at);
    // when it is full, the one not used for longest goes
    if (list.length > KEEP) list.splice(list.indexOf(list.reduce((a, b) => (b.at < a.at ? b : a))), 1);
    store.set(PAST, JSON.stringify(list));
    showPast();
  }
  function remember(text) {
    const t = text.trim();
    if (t.length > 200 || links.some((l) => same(l.name, t))) return; // links are suggested anyway
    const list = readPast(), old = list.find((x) => same(x.t, t));
    if (old) { old.n++; old.at = Date.now(); old.t = t; } else list.push({ t, n: 1, at: Date.now() });
    writePast(list);
  }
  function showPast() {
    const n = readPast().length;
    past.hidden = !n;
    $('st-past-n').textContent = `${n} search${n === 1 ? '' : 'es'}`;
  }
  let offer = ''; // what Tab would fill in
  let sum = null, plot = null;
  function worked() { // 23*7 goes on with = 161, worked out by what reads the formulas for the dust
    if (!/\d/.test(q.value) || toUrl(q.value)) return null;
    if (window.Plot) return window.Plot.sum(q.value);
    plot ||= import('/demos/plot.js?v=3').then(showHint, () => {});
    return null;
  }
  function suggest() {
    sum = worked();
    const v = q.value, known = [...readPast().map((x) => x.t), ...links.map((l) => l.name)];
    offer = sum?.text || (v.trim() && known.find((t) => t.length > v.length && t.toLowerCase().startsWith(v.toLowerCase()))) || '';
    field.classList.toggle('has-tab', !!offer);
    tab.hidden = !offer;
    // text too long for the box scrolls, and the grey part would no longer line up
    const show = offer && q.scrollWidth <= q.clientWidth;
    ghost.children[0].textContent = show ? v : '';
    ghost.children[1].textContent = !show ? '' : sum ? `${/=\s*$/.test(v) ? '' : ' ='} ${sum.says}` : offer.slice(v.length);
  }
  function fill() {
    q.value = offer;
    showHint();
  }
  q.addEventListener('keydown', (e) => {
    if (!offer || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); fill(); }
    else if (e.key === 'Delete' && e.shiftKey && !sum) {
      const list = readPast(), left = list.filter((x) => x.t !== offer);
      if (left.length === list.length) return; // one of the links, not a search
      e.preventDefault(); writePast(left); showHint();
    }
  });
  tab.addEventListener('click', () => { fill(); q.focus(); });
  $('st-forget').addEventListener('click', () => { writePast([]); showHint(); q.focus(); });
  addEventListener('storage', (e) => { if (e.key === PAST) { showPast(); suggest(); } });
  showPast();
  q.addEventListener('input', showHint);
  let byMouse = false; // the arrow keys change it at every step: the box would take them away after the first
  engine.addEventListener('pointerdown', () => { byMouse = true; });
  engine.addEventListener('keydown', () => { byMouse = false; });
  engine.addEventListener('change', () => { store.set('start-engine', engine.value); showHint(); if (byMouse) q.focus(); });
  function go() { const t = target(); if (t) { if (!t.nth) remember(q.value); location.href = t.href; } }
  form.addEventListener('submit', (e) => { e.preventDefault(); go(); });
  showHint();
  // coming Back to this page: the old search is done with
  addEventListener('pageshow', (e) => { if (e.persisted) { q.value = ''; rest(null); window.Dust?.visit(); showHint(); ready(); } });

  /* ---------- keys ---------- */
  // Ahead of desk.js: here / is this page's own search box (Ctrl+K still opens
  // the site's), and 1–9 open the first nine links.
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // the sheet of keys (?): mine work while you read it, as desk.js's do
    const sheet = /^[1-9/]$/.test(e.key) && document.querySelector('.overlay.visible .keys-list')?.closest('.win').querySelector('.win-close');
    if (sheet) sheet.click();
    else if (document.querySelector('.overlay.visible, dialog[open]')) return;
    if (e.target === q && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); q.blur(); return; }
    if (e.target === q && e.key === 'ArrowDown') { const a = view.querySelector('.st-link'); if (a && !view.hidden) { e.preventDefault(); a.focus(); } return; }
    if (e.target.closest?.('input, textarea, select')) return;
    if (e.key === 'Escape') { e.stopPropagation(); return; } // pressed once too often: only q leaves for the rest of the site
    if ((window.Desk?.keyOf(e) ?? e.key) === '/') { e.preventDefault(); e.stopPropagation(); q.focus(); q.select(); return; }
    const a = e.target.closest?.('.st-link');
    if (a && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const all = [...view.querySelectorAll('.st-link')], next = all.indexOf(a) + (e.key === 'ArrowDown' ? 1 : -1);
      e.preventDefault();
      if (next < 0) q.focus(); else all[next]?.focus();
      return;
    }
    if (/^[1-9]$/.test(e.key) && !view.hidden && links[e.key - 1]) { e.preventDefault(); location.href = links[e.key - 1].url.href; }
  }, true);
  // Straight to the box, except on phones, where that would pop the keyboard up. Also when you come back to this tab, unless
  // you are writing somewhere, reading a sheet, or were going through the links with the keys. A browser that leaves the
  // cursor in its address bar can't be talked out of it from here: that is a setting (the page says which)
  const ready = () => {
    const on = document.activeElement;
    if (finger || document.hidden || on?.matches('input, textarea, select, :focus-visible') || document.querySelector('.overlay.visible, dialog[open]')) return;
    q.focus({ preventScroll: true });
  };
  ready();
  document.addEventListener('visibilitychange', ready);
})();
