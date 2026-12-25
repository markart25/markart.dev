// theme.js — which wallpaper this tab has and the colours taken from it, light
// or dark, and which of the two layouts fits the window.
// Loaded in <head> on every page, before anything is drawn.
//
// The wallpaper is not shown as a picture behind the page: its colours are what
// the dust (dust/dust.js) and everything else on the page is painted with, and
// the dust round "hi, i'm mark" and "say hi" is laid out like the picture.

(() => {
  const root = document.documentElement;
  const tell = (what) => document.dispatchEvent(new CustomEvent(what));
  root.classList.add('js');
  // Pictures fade in once they are there (style.css). Here, so none stays invisible if a later script doesn't arrive
  for (const ev of ['load', 'error']) document.addEventListener(ev, (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('loaded'); }, true);

  // An iPhone makes a phone link of any number that could be one, like the 0.0000000234 on /tennis/. None here is
  document.head.append(Object.assign(document.createElement('meta'), { name: 'format-detection', content: 'telephone=no' }));

  // Two layouts. On a screen with room for it (`desk`), the home page is a set
  // of scenes that fill the window and a page opens beside the dust; otherwise
  // everything is one scrolling column with the dust above it.
  const ROOMY = matchMedia('(min-width: 56.25em) and (min-height: 33.75em) and (min-aspect-ratio: 1/1)');
  const layout = () => root.classList.toggle('desk', ROOMY.matches);
  layout();
  // The first section shows before the scripts are in, or the one the link asks for (home.css)
  if (/[?&]ws=./.test(location.search) || location.hash.length > 1) {
    root.classList.add('to-section');
    root.dataset.to = location.hash.slice(1) || new URLSearchParams(location.search).get('ws');
  }
  // If one of them never arrives, home is simply all of its sections, one after another
  let whole = true;
  addEventListener('DOMContentLoaded', () => { if (document.querySelector('main.home') && !window.Desk?.home) { whole = false; root.classList.remove('js', 'desk'); } });
  ROOMY.addEventListener('change', () => { if (!whole) return; layout(); tell('layout-change'); });
  const WALLPAPERS = [
    '/wallpaper.jpg',
    '/wallpapers/a_building_with_a_flag_on_the_roof.jpg',
    '/wallpapers/beach_landscape.png',
    '/wallpapers/blue-tree.jpg',
    '/wallpapers/bluelake.jpg',
    '/wallpapers/clouds.jpg',
    '/wallpapers/cloudy-day.jpg',
    '/wallpapers/dark-bright-mountains.jpg',
    '/wallpapers/foggy-green.png',
    '/wallpapers/gir-house.png',
    '/wallpapers/japan-car.jpg',
    '/wallpapers/my-neighbor-totoro-sunflowers.png',
    '/wallpapers/sakura.jpg',
    '/wallpapers/snowy-house.jpg',
    '/wallpapers/trees.png',
  ];

  // The colours of every wallpaper, as [ground, five dust colours, which of them
  // is the accent], for the dark and the light theme. Written by
  // tools/wallpapers/build.mjs: don't edit by hand.
  /* colours:start */
  const COLOURS = {
    'wallpaper': { dark: ['#0b0c0c', '#54bed4', '#6adabe', '#81a7df', '#91ebaf', '#fa9eaf',4], light: ['#f1f1f1', '#1e6776', '#1a6855', '#265497', '#136a30', '#910821',4] },
    'a-building-with-a-flag-on-the-roof': { dark: ['#070c10', '#3795f1', '#4eeaf6', '#6f9ef1', '#87f5cf', '#faaa9e',4], light: ['#edf1f5', '#0c62b5', '#06666d', '#1049ac', '#0a734f', '#911a08',4] },
    'beach-landscape': { dark: ['#0a0c0d', '#5497d4', '#6ad4da', '#81cadf', '#87f4cc', '#faa89e',4], light: ['#f0f1f2', '#27649b', '#1d7074', '#20697e', '#0a734c', '#911708',4] },
    'blue-tree': { dark: ['#070a10', '#608bf6', '#4ec5f6', '#699ef7', '#83f8ea', '#fabe9e',4], light: ['#edeff5', '#0c46d4', '#07648a', '#0949b3', '#05685c', '#913808',4] },
    'bluelake': { dark: ['#060c11', '#34a2f4', '#9388f9', '#699af7', '#b983f8', '#ec9efa',4], light: ['#edf2f5', '#0965aa', '#1c0ac4', '#0944b3', '#4f09a2', '#7d0891',4] },
    'clouds': { dark: ['#090a0e', '#788edd', '#9883e0', '#b981df', '#e597e3', '#ebadca',0], light: ['#eff0f3', '#2d4ab4', '#4629a5', '#692697', '#892286', '#7a1f49',0] },
    'cloudy-day': { dark: ['#0d0e09', '#bbd454', '#dac16a', '#81dfd2', '#f8ad83', '#9eadfa',4], light: ['#f2f3ef', '#5b6a1b', '#74611d', '#1d7266', '#a23f09', '#081e91',4] },
    'dark-bright-mountains': { dark: ['#070a10', '#5f94f7', '#69c0db', '#819edf', '#83f8e3', '#fab99e',4], light: ['#edf0f5', '#0b51d5', '#1f6b82', '#264997', '#056856', '#913008',4] },
    'foggy-green': { dark: ['#0e090b', '#da6c93', '#daa26a', '#89d7aa', '#b8dd9f', '#e4ebad',4], light: ['#f3eff0', '#b42d5c', '#8d5823', '#236c45', '#596419', '#406f2a',4] },
    'gir-house': { dark: ['#0c0c0b', '#d49e54', '#da8e6a', '#9ed18f', '#f8838f', '#9ed7fa',4], light: ['#f1f1f1', '#835921', '#994b26', '#3d702e', '#a20918', '#085d91',4] },
    'japan-car': { dark: ['#0b0f08', '#83c563', '#c9da6a', '#dfce81', '#f8cb83', '#b19efa',4], light: ['#f1f4ee', '#3f6c28', '#5d681a', '#72631d', '#855507', '#250891',4] },
    'my-neighbor-totoro-sunflowers': { dark: ['#0c0c0b', '#9ccc5c', '#4edbf6', '#f7cf69', '#9eddb8', '#f7f4a1',2], light: ['#f1f2f0', '#47651f', '#07697c', '#964c08', '#287346', '#70590a',2] },
    'sakura': { dark: ['#0c0b0b', '#d47e54', '#da6a94', '#df8781', '#f883e0', '#a0f8dc',4], light: ['#f1f1f1', '#9b4d27', '#a52958', '#972d26', '#a20983', '#087251',4] },
    'snowy-house': { dark: ['#0a0d0b', '#57d1a7', '#7bc98b', '#81dfd9', '#caf389', '#fa9eed',4], light: ['#f0f2f1', '#207457', '#2f723c', '#1d726c', '#4a710c', '#91087e',4] },
    'trees': { dark: ['#0d0d0a', '#d4d454', '#daab6a', '#c4dd82', '#f89683', '#9ebffa',4], light: ['#f2f2f0', '#6a6a1b', '#815820', '#50641b', '#a22109', '#083a91',4] },
  };
  /* colours:end */

  // The M from favicon-32.png as three layers of pixels: edge, shade, face.
  const ICON = [
    'M3 3h7v24h-7zM20 3h7v12h-7zM27 4h1v26h-1zM10 5h2v14h-2zM28 5h1v25h-1zM12 8h1v15h-1zM19 8h1v11h-1zM18 9h1v10h-1zM13 10h1v17h-1zM17 10h1v17h-1zM14 14h3v10h-3zM20 15h1v7h-1zM22 15h5v12h-5zM21 16h1v6h-1zM11 19h1v3h-1zM18 20h2v7h-2zM14 24h2v3h-2zM16 25h1v2h-1zM3 27h3v2h-3zM8 27h2v3h-2zM23 27h3v3h-3zM6 28h2v2h-2zM26 28h1v2h-1zM4 29h2v1h-2z',
    'M4 3h5v11h-5zM21 3h6v11h-6zM3 4h1v22h-1zM20 4h1v10h-1zM9 5h1v9h-1zM10 6h1v1h-1zM27 6h1v1h-1zM10 8h1v11h-1zM11 9h1v10h-1zM19 9h1v10h-1zM12 10h1v3h-1zM13 11h1v1h-1zM17 11h2v8h-2zM4 14h4v13h-4zM12 14h2v5h-2zM23 14h4v13h-4zM14 15h3v9h-3zM9 16h1v1h-1zM20 16h1v2h-1zM22 16h1v2h-1zM13 19h1v5h-1zM17 19h1v5h-1zM21 19h1v2h-1zM12 20h1v2h-1zM19 21h1v1h-1zM18 24h1v3h-1zM14 25h2v2h-2zM16 26h1v1h-1zM4 27h1v2h-1zM5 28h2v1h-2zM8 28h1v1h-1zM24 28h3v1h-3zM28 28h1v1h-1z',
    'M4 4h5v10h-5zM21 4h6v10h-6zM9 9h3v5h-3zM19 9h2v5h-2zM18 11h1v7h-1zM4 14h3v12h-3zM11 14h1v4h-1zM19 14h1v4h-1zM23 14h4v12h-4zM12 15h6v3h-6zM10 16h1v1h-1zM13 18h5v1h-5zM14 19h3v4h-3zM13 20h1v3h-1zM14 23h1v1h-1zM4 26h1v1h-1zM24 26h1v1h-1z',
  ];

  // A wallpaper's file name without its extension, and from it the short name in
  // share links (/?wall=bluelake), the one to read, and its small picture:
  // 480×300, about 20 KB, enough for the dust to draw with
  const fileOf = (u) => u.split('/').pop().replace(/\.[a-z]+$/i, '');
  const slugOf = (u) => fileOf(u).toLowerCase().replace(/[\s_]+/g, '-');
  const nameOf = (u) => (u === '/wallpaper.jpg' ? 'snowy mountain' : fileOf(u).replace(/[-_]/g, ' ')); // the first one's file has no name of its own
  const thumbOf = (u) => `/wallpapers/thumbs/${fileOf(u)}.webp`;
  function findWall(q) {
    const n = slugOf((q || '').trim());
    if (!n) return null;
    const by = (fits) => WALLPAPERS.find((u) => fits(slugOf(u))) || WALLPAPERS.find((u) => fits(slugOf(nameOf(u))));
    return by((s) => s === n) || by((s) => s.includes(n));
  }

  /* ---------- dark or light ---------- */
  const DARK = matchMedia('(prefers-color-scheme: dark)');
  function savedTheme() { // null if they never chose
    let to = null;
    try { to = localStorage.getItem('theme'); } catch {}
    return to === 'light' || to === 'dark' ? to : null;
  }
  let chosen = savedTheme();
  const isLight = () => root.dataset.theme === 'light';
  root.dataset.theme = chosen || (DARK.matches ? 'dark' : 'light');
  DARK.addEventListener('change', () => { if (!chosen) setTheme(DARK.matches ? 'dark' : 'light', false); });
  function setTheme(to, remember = true) {
    root.classList.add('at-once'); // or for a moment there are light words on a light page
    root.dataset.theme = to;
    if (remember) { chosen = to; try { localStorage.setItem('theme', to); } catch {} }
    colour();
    void document.body?.offsetHeight; // the new colours are taken up here, while nothing may fade
    root.classList.remove('at-once');
    label();
    tell('theme-change');
  }
  const toggleTheme = () => setTheme(isLight() ? 'dark' : 'light');
  // switched in another tab, or on the page you are coming back from
  function follow() {
    const to = savedTheme();
    if (!to) return;
    chosen = to;
    if (to !== root.dataset.theme) setTheme(to, false);
  }
  addEventListener('storage', (e) => { if (e.key === 'theme') follow(); });

  // The hello text on the home page is there in two languages (home.css shows one): the one picked with the button in it
  // (home.js), else Russian for a browser that speaks it
  let bio = null;
  try { bio = localStorage.getItem('bio'); } catch {}
  root.dataset.bio = bio === 'ru' || (bio !== 'en' && /^ru\b/i.test(navigator.language)) ? 'ru' : 'en';

  /* ---------- which wallpaper ----------
     The one in the link (?wall=<name>), else this tab's, else the one the
     server put in this page's link preview today (data-wall, see
     docker/walls.conf), else any. The link only counts on arrival: going back
     to a page must not bring back the wallpaper it had before a change. */
  let current;
  // A browser that blocks site data throws on any use of sessionStorage: then it lasts as long as the page
  const kept = () => { try { return sessionStorage.getItem('wallpaper'); } catch { return null; } };
  function keep(u) {
    current = u;
    try { sessionStorage.setItem('wallpaper', u); } catch {}
  }
  const stored = WALLPAPERS.find((u) => u === kept());
  const asked = findWall(new URLSearchParams(location.search).get('wall'));
  const arrived = performance.getEntriesByType('navigation')[0]?.type === 'navigate';
  // not on /start/: it is opened all day long, so each new tab gets its own
  const dealt = location.pathname.startsWith('/start') ? null : WALLPAPERS.find((u) => slugOf(u) === root.dataset.wall);
  keep((arrived && asked) || stored || asked || dealt || WALLPAPERS[Math.floor(Math.random() * WALLPAPERS.length)]);
  // The dust can't write "hi, i'm mark" without it: ask for it now, not after every script
  if (location.pathname === '/' && !root.classList.contains('to-section')) Object.assign(new Image(), { fetchPriority: 'high', src: thumbOf(current) });

  /* ---------- its colours, onto the page ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  // Its rows of the table, with colours as [r, g, b], 0 to 255. A new wallpaper has
  // the first one's until tools/wallpapers/build.mjs has run
  const coloursOf = (u, theme) => {
    const row = (COLOURS[slugOf(u)] || COLOURS.wallpaper)[theme];
    return { bg: hex(row[0]), pal: row.slice(1, 6).map(hex), ac: row[6] };
  };
  let now; // what is on the page, as coloursOf() gives it
  let shown; // and the wallpaper it is from
  function colour() {
    const dark = coloursOf(current, 'dark');
    now = isLight() ? coloursOf(current, 'light') : dark;
    shown = current;
    const { bg, pal, ac } = now, { style } = root, css = (v) => `rgb(${v.join(', ')})`;
    style.setProperty('--bg', css(bg));
    pal.forEach((v, i) => style.setProperty(`--c${i}`, css(v)));
    style.setProperty('--ac', css(pal[ac]));
    // terminals stay dark in the light theme, so they need the dark five too
    dark.pal.forEach((v, i) => style.setProperty(`--d${i}`, css(v)));
    style.setProperty('--ac-dark', css(dark.pal[dark.ac]));
    style.setProperty('--ac2-dark', css(dark.pal[(dark.ac + 2) % 5]));
    ['r', 'g', 'b'].forEach((k, i) => {
      style.setProperty(`--accent-${k}`, pal[ac][i]);
      style.setProperty(`--accent-2-${k}`, pal[(ac + 2) % 5][i]);
    });
    tintBrowser(pal[ac], css(bg));
    tell('colours');
  }
  colour();

  // The parts of the page the browser draws: the tab icon, and the bar around
  // the page on phones. Browsers without SVG icons go back to /favicon.ico.
  function tintBrowser(accent, ground) {
    const fills = [0.35, 0.7, 1].map((k) => `rgb(${[12, 12, 17].map((v, i) => Math.round(v + (accent[i] - v) * k)).join(',')})`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">${ICON.map((d, i) => `<path fill="${fills[i]}" d="${d}"/>`).join('')}</svg>`;
    document.querySelectorAll('link[rel="icon"], meta[name="theme-color"]').forEach((el) => el.remove());
    document.head.append(
      Object.assign(document.createElement('link'), { rel: 'icon', type: 'image/svg+xml', href: `data:image/svg+xml,${encodeURIComponent(svg)}` }),
      Object.assign(document.createElement('meta'), { name: 'theme-color', content: ground }),
    );
  }

  /* ---------- changing it ---------- */
  let swapping = null; // the one on its way. Picking another before it is here is fine: the last one counts
  function setWallpaper(next, { announce = true, done } = {}) {
    if (next === current) { done?.(); return; }
    swapping = next;
    keep(next);
    keepInAddress();
    // the picture first, so the dust and the page change together
    const pre = new Image();
    pre.onload = pre.onerror = () => {
      if (swapping === next) {
        swapping = null;
        recolour();
        if (announce) window.Desk?.notify?.({ app: 'wallpaper', title: 'new wallpaper', body: `${nameOf(next)} · every colour now comes from it`, timeout: 2800 });
      }
      done?.();
    };
    pre.src = thumbOf(next);
  }
  function recolour() { // the page takes on the wallpaper that is now current
    colour();
    label();
    tell('wallpaper-change');
  }
  function reroll() {
    const pool = WALLPAPERS.filter((w) => w !== current);
    setWallpaper(pool[Math.floor(Math.random() * pool.length)]);
  }

  // The address bar always names the wallpaper, so a link copied from it opens
  // with the same one and its preview shows it. Not before the page has loaded:
  // Firefox drops a #:~:text= jump if the address changes on the way there.
  // Never on /start/: "use current page" in a browser's settings would keep
  // that one wallpaper for every new tab.
  function keepInAddress() {
    try {
      const here = new URL(location.href);
      if (location.pathname.startsWith('/start')) here.searchParams.delete('wall'); else here.searchParams.set('wall', slugOf(current));
      if (here.href !== location.href) history.replaceState(history.state, '', here);
    } catch {}
  }
  addEventListener('load', () => setTimeout(keepInAddress), { once: true });
  // A page the browser had kept (Back to /start/, say) still has the colours it was left with
  addEventListener('pageshow', (e) => {
    if (!e.persisted) return;
    const before = shown;
    current = kept() || current;
    follow();
    if (current === before) return;
    keepInAddress();
    recolour();
  });

  /* ---------- the buttons in the bar ---------- */
  function label() {
    const el = document.getElementById('wallpaper-credit'), name = nameOf(current);
    document.querySelectorAll('[data-theme-toggle]').forEach((b) => { b.setAttribute('aria-label', 'Light theme'); b.setAttribute('aria-pressed', isLight()); }); // a change of state is read out
    if (!el) return;
    el.querySelector('.wc-name').textContent = name;
    el.title = `Wallpaper: ${name}. Click to pick another`;
    el.setAttribute('aria-label', `Wallpaper: ${name}`);
  }
  document.addEventListener('DOMContentLoaded', () => {
    label();
    // the picker lives in desk.js; without it, just roll a random one
    document.getElementById('wallpaper-credit')?.addEventListener('click', () => (window.Desk?.openWallpapers ? window.Desk.openWallpapers() : reroll()));
    document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.addEventListener('click', toggleTheme));
  });

  // used by the dust, the wallpaper picker, /wallpapers/ and `wal` in the terminal
  window.__wall = {
    list: WALLPAPERS,
    current: () => current,
    set: setWallpaper,
    reroll,
    name: nameOf,
    thumb: thumbOf,
    colours: () => now,
    pal: (u) => coloursOf(u, 'dark'), // what it gives, without applying it
    find: findWall,
    keep: keepInAddress, // after an address change
    slug: slugOf,
    // a link to this page that opens with this wallpaper
    // (and, on the home page, on this section)
    link: () => {
      const ws = new URLSearchParams(location.search).get('ws');
      return `${location.origin}${location.pathname}?wall=${slugOf(current)}${ws ? `&ws=${encodeURIComponent(ws)}` : ''}${location.hash}`;
    },
  };
  window.__theme = { light: isLight, set: setTheme, toggle: toggleTheme };
})();
