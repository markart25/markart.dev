// demos/solutions.js — /solutions/.
// /solutions/index.json lists every file under solutions/files/ (written by
// tools/site/build.mjs from the file names). A row loads its source the
// first time it is opened. /solutions/#aoc-2026-day3p2 opens that one, and so
// does a click on its piece of the cube in the dust (dust/cube.js).

(async () => {
  const host = document.getElementById('sol-list'), page = window.Desk?.page;
  if (!host) return;
  const signal = page?.signal; // stops when this page is closed
  host.innerHTML = '<p class="demo-note">loading the list…</p>';
  let rows;
  try { rows = await Desk.file('/solutions/index.json'); }
  catch { host.textContent = 'could not load the list'; host.style.minHeight = 0; document.getElementById('sol-stats')?.remove(); return; }
  if (signal?.aborted) return;
  host.textContent = '';
  const make = (tag, cls, ...inside) => {
    const el = document.createElement(tag);
    el.className = cls;
    el.append(...inside);
    return el;
  };
  const groups = new Map();
  for (const r of rows) (groups.get(r.group) || groups.set(r.group, []).get(r.group)).push(r);

  const stats = document.getElementById('sol-stats');
  stats.querySelector('[data-n]').textContent = rows.length;
  stats.querySelector('[data-lines]').textContent = rows.reduce((a, r) => a + r.lines, 0);
  stats.querySelector('[data-sets]').textContent = groups.size;
  stats.hidden = false;

  // the one the address names is opened, and scrolled to once its code is there
  let wanted = null, clicked = null; // clicked: the one that a click in the dust has opened
  const openLinked = () => {
    const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    if (d && d.matches('.sol') && !d.open) { wanted = d; d.open = true; }
  };
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { wanted = null; }, { passive: true, signal }); // you have moved on

  // each is a piece of the cube in the dust, and has a line under it as long as its code
  const piece = (r) => `piece-${rows.indexOf(r)}`, longest = Math.max(...rows.map((r) => r.lines)), items = [];
  [rows.map(piece).join(' '), 'lines', 'sets'].forEach((parts, i) => { stats.children[i].dataset.dust = parts; });
  let turn = 0;
  for (const [name, list] of groups) {
    const h = document.createElement('h2'); h.textContent = name;
    h.id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    h.dataset.dust = list.map(piece).join(' ');
    h.style.setProperty('--c', `var(--c${++turn % 5})`);
    if (location.hash === `#${h.id}`) requestAnimationFrame(() => h.scrollIntoView());
    const box = make('div', 'sol-group');
    box.style.setProperty('--c', `var(--c${turn % 5})`);
    host.append(h, box);
    for (const r of list) {
      const s = document.createElement('summary');
      s.append(make('span', 'sol-title', r.title), make('span', 'sol-meta', `${r.lang} · ${r.lines} line${r.lines === 1 ? '' : 's'}`));
      const pre = make('pre', 'sol-code src', 'loading…');
      const share = make('a', 'sol-link', 'copy link'), body = make('div', 'sol-body', share, pre);
      if (r.link) { const a = make('a', 'sol-link', 'the problem'); a.href = r.link; a.target = '_blank'; a.rel = 'noopener'; body.prepend(a); }
      const d = make('details', 'sol', s, body);
      d.id = r.file.replace(/\.\w+$/, '').replace('/', '-');
      s.dataset.dust = piece(r);
      s.style.setProperty('--long', `${r.lines / longest * 100}%`);
      share.href = `#${d.id}`;
      share.addEventListener('click', (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        e.stopPropagation(); // desk.js would scroll to it
        history.replaceState(history.state, '', share.hash);
        Desk.copyAddress();
      });
      d.addEventListener('toggle', async () => {
        if (signal?.aborted) return;
        window.Dust?.hold([...host.querySelectorAll('.sol[open] > summary')].map((el) => el.dataset.dust)); // its piece stays in front while you read it
        if (!d.open) return;
        if (!d.dataset.loaded) {
          d.dataset.loaded = '1';
          try {
            const got = await fetch(`/solutions/files/${r.file}`);
            if (!got.ok) throw new Error(got.status);
            pre.textContent = (await got.text()).replace(/\s+$/, '');
            Desk.listing(pre);
          } catch { pre.textContent = 'could not load this file'; delete d.dataset.loaded; } // opening it again tries again
        }
        if (wanted === d) { wanted = null; d.scrollIntoView(clicked === d && !Desk.reduceMotion.matches ? { behavior: 'smooth' } : undefined); }
      });
      box.appendChild(d);
      items.push(d); // in the order of rows
    }
  }
  // the other way round: a piece says which one it is, and a click on it opens the code, and closes the last one
  const onDust = (e) => Dust.info?.().asked === '/solutions/' && !document.documentElement.classList.contains('bare') && e.target.matches?.('#dust, html, body, main');
  const at = (e) => (onDust(e) && Dust.under(e.clientX, e.clientY, (name) => name.startsWith('piece-'))?.slice(6)) || '';
  let named = '', next = '', waiting = 0, mouse, press; // named: the piece that the label is about
  const say = () => {
    if (signal?.aborted) return;
    const r = rows[(named = next) || -1];
    Desk.tip?.(r ? `${r.title} · ${r.group}` : '', mouse);
  };
  const point = (e, n) => {
    mouse = e;
    if (n === next) return;
    next = n;
    clearTimeout(waiting);
    waiting = setTimeout(say, 60); // when dust.js lights it up: not every piece that the pointer runs over
  };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') point(e, e.buttons ? '' : at(e)); }, { passive: true, signal });
  document.documentElement.addEventListener('pointerleave', (e) => point(e, ''), { signal });
  addEventListener('pointerdown', (e) => { press = { x: e.clientX, y: e.clientY, on: e.pointerType === 'touch' ? '' : named }; }, { passive: true, signal });
  addEventListener('click', (e) => {
    const d = onDust(e) && press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 6 && items[press.on || at(e) || -1]; // the one the label says, and not at the end of a drag
    if (!d) return;
    if (clicked && clicked !== d) clicked.open = false;
    wanted = clicked = d.open ? null : d;
    d.open = !d.open;
  }, { signal });

  page?.outline?.(); // the groups are the headings of this page
  window.Dust?.settle?.(); // which stands above that list
  openLinked();
  addEventListener('hashchange', openLinked, { signal });
})();
