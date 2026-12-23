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
    view.textContent = '';
    if (!links.length) {
      const d = document.createElement('div'); d.className = 'st-empty';
      const p = document.createElement('p'); p.textContent = 'No links here yet. Add the sites you open every day and they’ll be here each time, saved in this browser only.';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'demo-btn is-primary'; b.textContent = 'add links';
      b.addEventListener('click', () => setEditing(true));
      d.append(p, b); view.append(d);
      return;
    }
    let n = 0;
    for (const g of groups) {
      const sec = document.createElement('section'); sec.className = 'st-group';
      if (g.name) { const h = document.createElement('h2'); h.textContent = g.name; sec.append(h); }
      const ul = document.createElement('ul');
      for (const l of g.links) {
        const li = document.createElement('li'), a = document.createElement('a');
        a.className = 'st-link'; a.href = l.url.href; a.rel = 'noreferrer';
        const name = document.createElement('span'); name.className = 'st-name'; name.textContent = l.name;
        const host = document.createElement('span'); host.className = 'st-host'; host.textContent = hostOf(l.url);
        a.append(name, host);
        if (++n <= 9) { const k = document.createElement('kbd'); k.textContent = n; k.setAttribute('aria-hidden', 'true'); a.append(k); }
        li.append(a); ul.append(li);
      }
      sec.append(ul); view.append(sec);
    }
  }

  // the whole editor on the screen, with its buttons and what went wrong
  const show = () => { box.focus({ preventScroll: true }); edit.scrollIntoView({ block: 'nearest' }); };
  function goToLine(n) { // selected, a third of the way down the box
    const rows = box.value.split('\n'), from = rows.slice(0, n).join('\n').length + (n ? 1 : 0);
    box.setSelectionRange(from, from + rows[n].length);
    box.scrollTo(0, n * parseFloat(getComputedStyle(box).lineHeight) - box.clientHeight / 3);
  }
  const warn = (about, text) => { if (told === about) return false; told = about; errors.textContent = text; show(); return true; };
  const changed = () => box.value.trim() !== before.trim();
  const leaving = (e) => { if (changed()) e.preventDefault(); }; // the browser asks before it closes the tab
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
  const CANT = 'this browser won’t let the page save anything (private mode, or site data is blocked)';
  function save() {
    const { errors: bad, at } = parse(box.value);
    if (bad.length) { goToLine(at); errors.textContent = bad.slice(0, 4).join('\n') + (bad.length > 4 ? `\nand ${bad.length - 4} more` : ''); show(); return; }
    const now = store.get(KEY) || '';
    if (now !== before && now !== box.value.trim()) { // another tab saved while this one was open
      before = now; // told once: saving again goes ahead
      told = 'cancel';
      errors.textContent = 'your links were changed in another tab while this was open.\nsave again to replace them with these, or cancel to keep them';
      show();
      return;
    }
    if (now && !box.value.trim() && warn('empty', 'this removes all your links.\nsave again to go ahead, or cancel to keep them')) return;
    if (!store.set(KEY, box.value.trim())) { errors.textContent = CANT; show(); return; }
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
  engine.value = Object.hasOwn(ENGINES, saved || '') ? saved : 'duckduckgo';

  // what Enter would do: one of your links by name, an address, or a search.
  // A question mark in front always searches.
  function target() {
    const s = q.value.trim();
    if (!s) return null;
    const [name, base] = ENGINES[engine.value];
    const search = (words) => ({ href: base + encodeURIComponent(words), says: `search ${name}` });
    if (s.startsWith('?')) return s.slice(1).trim() ? search(s.slice(1).trim()) : null;
    const mine = links.find((l) => l.name.toLowerCase() === s.toLowerCase());
    if (mine) return { href: mine.url.href, says: `open ${mine.name} (${hostOf(mine.url)})` };
    const nth = /^[1-9]$/.test(s) && links[s - 1]; // its number, typed in here instead of beside the box
    if (nth) return { href: nth.url.href, nth, says: `open ${nth.name} · put ? in front to search instead` };
    const url = toUrl(s);
    return url ? { href: url.href, says: `go to ${hostOf(url)} · put ? in front to search instead` } : search(s);
  }
  const idle = matchMedia('(pointer: coarse)').matches ? 'a search, an address or one of your links' : 'a search, an address, or one of your links by name or number';
  const showHint = () => { const t = target(); hint.textContent = t ? `⏎ ${t.says}` : idle; suggest(); };

  /* ---------- remembered searches ---------- */
  // [{ t: text, n: times used, at: last used }], most used first
  const PAST = 'start-searches', KEEP = 300;
  const field = q.closest('.st-field'), ghost = $('st-ghost'), tab = $('st-tab'), past = $('st-past');
  function readPast() {
    try {
      const list = JSON.parse(store.get(PAST) || '[]');
      return Array.isArray(list) ? list.filter((x) => x && typeof x.t === 'string' && x.n > 0) : [];
    } catch { return []; }
  }
  function writePast(list) {
    list.sort((a, b) => b.n - a.n || b.at - a.at);
    // when it is full, the least recently used go
    if (list.length > KEEP) {
      const oldest = new Set([...list].sort((a, b) => a.at - b.at).slice(0, list.length - KEEP));
      list = list.filter((x) => !oldest.has(x));
    }
    store.set(PAST, JSON.stringify(list));
    showPast();
  }
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  function remember(text) {
    const t = text.trim();
    if (!t || t.length > 200 || links.some((l) => same(l.name, t))) return; // links are suggested anyway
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
  function suggest() {
    const v = q.value, low = v.toLowerCase();
    const fits = (t) => t.length > v.length && t.toLowerCase().startsWith(low);
    offer = v.trim() ? readPast().find((x) => fits(x.t))?.t || links.find((l) => fits(l.name))?.name || '' : '';
    field.classList.toggle('has-tab', !!offer);
    tab.hidden = !offer;
    // text too long for the box scrolls, and the grey part would no longer line up
    const show = offer && q.scrollWidth <= q.clientWidth;
    ghost.children[0].textContent = show ? v : '';
    ghost.children[1].textContent = show ? offer.slice(v.length) : '';
  }
  function fill() {
    q.value = offer;
    q.setSelectionRange(q.value.length, q.value.length);
    showHint();
  }
  q.addEventListener('keydown', (e) => {
    if (!offer || e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); fill(); }
    else if (e.key === 'Delete' && e.shiftKey) {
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
  form.addEventListener('submit', (e) => { e.preventDefault(); const t = target(); if (t) { if (!t.nth) remember(q.value); location.href = t.href; } });
  showHint();
  // coming Back to this page: the old search is done with
  addEventListener('pageshow', (e) => { if (e.persisted) { q.value = ''; showHint(); } });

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
    if (e.key === '/') { e.preventDefault(); e.stopPropagation(); q.focus(); q.select(); return; }
    const a = e.target.closest?.('.st-link');
    if (a && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const all = [...view.querySelectorAll('.st-link')], next = all.indexOf(a) + (e.key === 'ArrowDown' ? 1 : -1);
      e.preventDefault();
      if (next < 0) q.focus(); else all[next]?.focus();
      return;
    }
    if (/^[1-9]$/.test(e.key) && !view.hidden && links[e.key - 1]) { e.preventDefault(); location.href = links[e.key - 1].url.href; }
  }, true);
  // straight to the box, except on phones, where that would pop the keyboard up
  if (!matchMedia('(pointer: coarse)').matches) q.focus({ preventScroll: true });
})();
