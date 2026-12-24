// dust/markdots.js — markdots, as in its screenshots: a wallpaper, and in front of it the bar, fastfetch in kitty,
// wofi and the sixteen colours pywal makes, which everything takes its own from. That is this site's wallpaper in
// this site's colours, until you point at something with data-wal="torii" on its page: then it is that one, in the
// colours it has there. Written like things.js

window.Dust.more(({ build, dot, ink, tint, rrect, between, rnd, upTo, oneOf, part, sway }) => {
  const NAME = '/markdots/', W = 2.06, H = W / 1.6;
  // colours 1 to 8 as each wallpaper has them (9 to 15 are 1 to 7 once more), read from the row of dots under fastfetch
  const SHOTS = {
    dusk: ['7aaccd 9ad0a3 acebb4 b9acc2 dcb6f2 e2b2e8 c3c3c5 5b5b70', '/projects/thumbs/markdots-kitty.webp'],
    swirl: ['2e6f6f 347f80 3a8e8f 3fa2a2 419b9b 429fa0 c1c4c5 596b6d', '/projects/thumbs/markdots-swirl.webp'],
    torii: ['990f37 ce2d53 86817f 88847e c3807d 8b8782 c1c1c4 58586c', '/projects/thumbs/markdots-torii.webp'],
    suburb: ['837b6e 7e817f 988b76 c49a52 92918c ada698 c3c5c1 646d59', '/projects/thumbs/markdots-suburb.webp'],
    sunflowers: ['5f938e 84a697 adb091 bcbd95 dfd0ab eadab2 c7c6c6 776262', '/wallpapers/thumbs/my-neighbor-totoro-sunflowers.webp'],
    cabin: ['3b422e 494433 674625 3b4948 4e4e4c 62625e c5c5c1 6d6d59', '/projects/thumbs/markdots-cabin.webp'],
  };
  const HERE = [0, 0, 0.17, 0.34, 0.5, 0.66, 0.83, 0.55, 0.3]; // and where they are along this site's colours
  let on = '', menu = false, only = -1; // the wallpaper pointed at; wofi asks for one; the colour pointed at
  const time = () => document.getElementById('profile-time')?.textContent.slice(0, 5) || '15:04'; // the bar's clock is right, like the one of this site
  let told = '';

  /* ---------- what is on the screen: left, top, right and bottom, from 0 to 1 ---------- */
  const PANES = { kitty: [0.014, 0.118, 0.49, 0.555], wofi: [0.014, 0.583, 0.49, 0.974], palette: [0.53, 0.71, 0.974, 0.95], spaces: [0.014, 0.022, 0.27, 0.088], clock: [0.45, 0.022, 0.55, 0.088], tray: [0.76, 0.022, 0.986, 0.088] };
  const c = (n, bright = 1) => tint(HERE[n > 8 ? n - 8 : n], bright, n);
  const say = (g, text, x, y, px, colour, weight = 700) => { g.fillStyle = colour; g.font = `${weight} ${px}px "JetBrains Mono"`; g.fillText(text, x, y); };
  const round = (g, x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const frame = (g, inset, w, h, r, thick, colour) => { g.lineWidth = thick; g.strokeStyle = colour; rrect(g, inset, inset, w - inset * 2, h - inset * 2, r); g.stroke(); };
  // fastfetch, as in projects/markdots-kitty.webp: its Arch logo, and how long the name and value on each line beside it are, with the colour of the name
  const ARCH = [[18, '-`'], [17, '.o+`'], [16, '`ooo/'], [15, '`+oooo:'], [14, '`+oooooo:'], [14, '-+oooooo+:'], [12, '`/:-:++oooo+:'], [11, '`/++++/+++++++:'], [10, '`/++++++++++++++:'], [9, '`/+++ooooooooooooo/`'], [8, './ooosssso++osssssso+`'], [7, '.oossssso-````/ossssss+`'], [6, '-osssssso.      :ssssssso.'], [5, ':osssssss/        osssso+++.'], [4, '/ossssssss/        +ssssooo/-'], [2, '`/ossssso+/:-        -:/+osssso+-'], [1, '`+sso+:-`                 `.-/+oso:'], [0, '`++:.                           `-/+/'], [0, '.`                                 `/']];
  const INFO = { 2: [2, 10, 9], 3: [6, 14, 9], 4: [8, 13, 10], 5: [7, 28, 10], 6: [8, 12, 11], 7: [2, 8, 11], 10: [4, 4, 14], 12: [3, 30, 12], 13: [3, 20, 12], 14: [6, 27, 9], 15: [6, 8, 9], 16: [6, 16, 9] };
  const APPS = ['Mozilla Firefox', 'Steam', 'Thonny', 'VSCodium', 'Chromium', 'Spotify (Launcher)', 'Volume Control']; // as in projects/markdots-wofi.webp
  const WALLS = ['lady.png', 'various-os-1-4k.png', 'debian.png', 'fingers.jpg', 'cat_anime-girl.png', 'deer-forest.jpg', 'china-mountains.jpg']; // and in markdots-wallpaper-selector.webp
  const launcher = (list, title) => (g, w, h) => {
    const row = h / 9.1;
    frame(g, 5, w, h, 26, 9, c(15, 1));
    g.lineWidth = 5; rrect(g, 30, 30, w - 60, row * 1.05, 10); g.stroke();
    g.beginPath(); g.arc(62, 28 + row * 0.5, row * 0.17, 0, 7); g.moveTo(62 + row * 0.13, 28 + row * 0.63); g.lineTo(62 + row * 0.27, 28 + row * 0.77); g.stroke();
    if (title) say(g, title, 100, 31 + row * 0.53, row * 0.6, c(8, 0.9));
    g.fillStyle = c(8, 0.85);
    for (let i = 0; i < 1300; i++) g.fillRect(30 + (i * 0.7549 % 1) * (w - 64), row * (1.72 + (i * 0.5698 % 1)), 4, 4); // the chosen row
    list.forEach((t, i) => {
      const y = (i + 2.24) * row;
      if (!title) round(g, 62, y, row * 0.33, c(15, 0.75));
      g.clearRect(title ? 44 : 100, y - row * 0.36, t.length * row * 0.402 + 14, row * 0.72);
      say(g, t, title ? 50 : 106, y + row * 0.03, row * 0.67, c(15, i ? 0.95 : 1.35), 800);
    });
  };
  const DRAW = {
    kitty(g, w, h) {
      const cell = w / 86, row = h / 23;
      frame(g, 4, w, h, 20, 7, c(8, 1.15));
      ARCH.forEach(([x, t], i) => say(g, t, (x + 3) * cell, (i + 1.6) * row, cell / 0.6, c(14, 1.3), 800));
      for (const [i, [name, value, n]] of Object.entries(INFO)) { g.fillStyle = c(n, 1.25); g.fillRect(46 * cell, (+i + 1.3) * row, name * cell, row * 0.6); g.fillStyle = c(n === 14 ? 14 : 15, 0.72); g.fillRect((48 + name) * cell, (+i + 1.3) * row, value * cell, row * 0.6); }
      g.lineWidth = 3; g.strokeStyle = c(15, 0.6); g.beginPath();
      for (const [y, tip] of [[2.6, 0.5], [9.6, -0.5], [12.6, 0.5], [18.6, -0.5]]) { g.moveTo(44.5 * cell, (y + tip) * row); g.lineTo(44.5 * cell, y * row); g.lineTo(83 * cell, y * row); g.lineTo(83 * cell, (y + tip) * row); }
      g.stroke();
      for (let i = 0; i < 8; i++) round(g, (47 + i * 2.6) * cell, 19.9 * row, row * 0.4, c([8, 15, 14, 13, 12, 11, 10, 9][i], 1.3));
      say(g, '~ >', 4 * cell, 21.5 * row, cell / 0.6, c(12, 1.3), 800);
    },
    wofi: launcher(APPS),
    walls: launcher(WALLS, 'Select wallpaper'),
    palette(g, w, h) {
      frame(g, 4, w, h, 20, 7, c(8, 1.15));
      for (let i = 0; i < 16; i++) {
        const x = w * (0.09 + 0.1172 * (i % 8)), y = h * (i > 7 ? 0.7 : 0.3), r = h * 0.145;
        if (i) round(g, x, y, r, c(i, i > 7 ? 1.25 : 0.95)); else { g.lineWidth = 6; g.strokeStyle = c(8, 0.7); g.beginPath(); g.arc(x, y, r - 3, 0, 7); g.stroke(); } // 0 is the ground they are all on
      }
    },
    spaces(g, w, h) { frame(g, 4, w, h, h / 2, 6, c(8, 1)); for (let i = 0; i < 9; i++) round(g, w * (0.1 + i * 0.1), h / 2, h * (i === 1 ? 0.2 : 0.13), c(15, i === 1 ? 1.5 : 0.8)); }, // SUPER+1 to 9
    clock(g, w, h) { frame(g, 4, w, h, h / 2, 6, c(8, 1)); g.textAlign = 'center'; say(g, told, w / 2, h * 0.53, h * 0.62, c(15, 1.3), 800); },
    tray(g, w, h) { frame(g, 4, w, h, h / 2, 6, c(8, 1)); g.fillStyle = c(15, 0.9); for (const [x, l] of [[0.08, 0.27], [0.4, 0.13], [0.6, 0.18], [0.83, 0.09]]) g.fillRect(w * x, h * 0.36, w * l, h * 0.28); },
  };
  const drawn = {}; // each is drawn once
  let colours = []; // the eight, if it is one of those pictures
  const paper = () => document.documentElement.dataset.theme === 'light';
  // a colour of its own, not so dark that it is lost in the night, or so light that it is on paper
  function own(hex) {
    const v = [16, 8, 0].map((s) => (parseInt(hex, 16) >> s) & 255), top = Math.max(...v), k = paper() ? Math.min(1, 145 / top) : Math.max(1, 120 / top);
    return v.reduce((sum, x) => (sum << 8) | Math.min(255, Math.round(x * k)), 0);
  }
  function pane(key, z, weight, name = key, draw = key) {
    const [l, t, r, b] = PANES[key], w = (r - l) * W, h = (b - t) * H, x = ((l + r) / 2 - 0.5) * W, y = (0.5 - (t + b) / 2) * H;
    const p = (drawn[draw] ||= ink(w, h, DRAW[draw], Math.round(Math.max(420, w * 1000)))), k = on && !paper() ? 0.6 : 1, faint = paper() ? 0.3 : 0.1;
    return [weight, () => {
      const [u, v, colour, bright, mark] = p(), n = mark > 8 ? mark - 8 : mark, same = n === only;
      part(name);
      dot(x + u, y + v, z + between(-0.005, 0.005), colour, only < 0 ? bright * k : same ? bright * k * 1.6 : faint, same ? 0.35 : 0.06, 0, on ? colours[n - 1] : -1);
    }];
  }

  /* ---------- the picture ---------- */
  const loaded = {}, pictures = {}, P = [480, 300];
  const source = () => SHOTS[on]?.[1] || window.__wall.thumb(window.__wall.current());
  const load = (src) => (loaded[src] ||= new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const g = Object.assign(document.createElement('canvas'), { width: P[0], height: P[1] }).getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, ...P);
      done(pictures[src] = g.getImageData(0, 0, ...P).data);
    };
    img.onerror = () => { loaded[src] = null; fail(new Error(src)); };
    img.src = src;
  }));
  let shown = null, free = null; // the last one there was, for as long as the next is on its way. free: see around
  // the places of the picture with nothing in front of them, and those behind the terminal, which lets a little through.
  // A window has round corners, and a pill is nothing else
  function around() {
    const [w, h] = P, taken = new Uint8Array(w * h), px = W / w;
    for (const [key, [l, t, r, b]] of Object.entries(PANES)) {
      const high = (b - t) * H / 2, c = high < 0.05 ? high : 0.025, x = (l + r) / 2 * w, y = (t + b) / 2 * h, a = (r - l) * W / 2 - c, u = high - c;
      for (let j = Math.floor(t * h) - 1; j <= b * h + 1; j++) for (let i = Math.floor(l * w) - 1; i <= r * w + 1; i++) if (Math.hypot(Math.max(0, Math.abs(i + 0.5 - x) * px - a), Math.max(0, Math.abs(j + 0.5 - y) * px - u)) < c + 0.004) taken[j * w + i] = key === 'kitty' ? 2 : 1;
    }
    const some = [], rest = [];
    taken.forEach((v, i) => { if (!v) rest.push(i); else if (v > 1) some.push(i); });
    return { all: rest.concat(some), before: rest.length };
  }
  const light = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
  // the wallpaper as on /wallpapers/, with room for what is in front of it. The terminal lets a little through
  function wallpaper() {
    const d = (shown = pictures[source()] || shown), ground = paper(), tones = [];
    if (!d) return [0, () => {}];
    for (let i = 0; i < d.length; i += 388) tones.push(light(d, i));
    tones.sort((a, b) => a - b);
    const lo = tones[Math.floor(tones.length * 0.03)] / 255, hi = Math.max(lo + 0.15, tones[Math.floor(tones.length * 0.97)] / 255);
    const { all, before } = (free ||= around()), dim = only < 0 ? 1 : ground ? 0.25 : 0.06, behind = ground ? 0.05 : 0.14;
    return [40, () => {
      let i, n, l, k;
      do {
        n = upTo(all.length); i = all[n] * 4;
        l = Math.max(0, Math.min(1, (light(d, i) / 255 - lo) / (hi - lo)));
        k = ground ? Math.min(1, Math.max(1 - l, (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 110)) : l;
      } while (rnd() > ((ground ? 0.12 : 0.3) + k) * (n < before ? 1 : behind));
      const rgb = [d[i], d[i + 1], d[i + 2]], grey = (rgb[0] + rgb[1] + rgb[2]) / 3, lift = ground ? 1 + 22 / Math.max(22, grey) : Math.min(3.2, (0.22 + l * 0.7) * 255 / Math.max(12, grey));
      part('pywal');
      dot(((all[n] % P[0] + rnd()) / P[0] - 0.5) * W, (0.5 - (Math.floor(all[n] / P[0]) + rnd()) / P[1]) * H, -0.03 + (l - 0.5) * 0.03, 0, (ground ? 1 : 0.45 + l * 0.6) * dim * (n < before ? 1 : 0.5), 0.25 + k * 0.4, 0, rgb.reduce((sum, x) => (sum << 8) | Math.max(0, Math.min(255, Math.floor((grey + (x - grey) * 1.35) * lift))), 0));
    }];
  }

  function markdots() {
    if (told !== time()) { told = time(); drawn.clock = null; }
    colours = on ? SHOTS[on][0].split(' ').map(own) : [];
    return build([
      wallpaper(),
      pane('kitty', 0.012, 23),
      pane('wofi', 0.012, 17, 'wofi', menu ? 'walls' : 'wofi'),
      pane('palette', 0.018, 8),
      pane('spaces', 0.012, 3.2, 'workspaces'),
      pane('clock', 0.012, 1.8, 'bar'),
      pane('tray', 0.012, 2.4, 'bar'),
      [4, () => { const flat = rnd() < 0.62, k = rnd() - 0.5, s = upTo(2) - 0.5; part('screen'); dot((flat ? k : s) * W, (flat ? s : k) * H, -0.03 + between(-0.006, 0.006), 0.6, only < 0 ? 0.8 : paper() ? 0.3 : 0.1, 0.1, 0, on ? colours[7] : -1); }],
    ], 0.1, true);
  }

  /* ---------- point at a wallpaper, and every program takes its colours ---------- */
  const again = () => window.Dust.remake(NAME, {});
  function change() { // the picture and the colours together. A slow picture comes after
    const src = source();
    if (pictures[src]) { again(); return; }
    const late = setTimeout(again, 200);
    load(src).then(() => { clearTimeout(late); if (src === source()) again(); }, () => {});
  }
  let waiting = 0, arrive = null, way = [0, 0], at = null, taps = 0; // at: the line that is pointed at, arrive: what happens there once the pointer slows down
  function wear(el, colour) {
    if (el !== at) {
      const [name = '', asks] = el?.dataset.wal.split(' ') || [], others = Object.keys(SHOTS).filter((k) => k !== on);
      on = name === 'any' ? oneOf(others) : name;
      menu = asks === 'menu';
    }
    at = el;
    only = colour;
  }
  const gone = () => at && !at.getClientRects().length; // with its page, or its project
  // a page marks what is about a wallpaper with data-wal: which one, or `any`, and `menu` for the one that asks.
  // In the palette there each button is one of its colours
  function look(target, wait) {
    const el = target?.closest?.('.doc [data-wal], .pv [data-wal]') || null, b = el && target.closest('.md-palette button'), n = b ? [...b.parentElement.children].indexOf(b) : -1, colour = n > 8 ? n - 8 : n || -1; // 0 is the ground, there is nothing to light
    clearTimeout(waiting);
    arrive = null;
    if (el === at && colour === only) return;
    const go = () => { arrive = null; if (el?.isConnected) wear(el, colour); else wear(null, -1); change(); };
    if (el && wait) arrive = go;
    waiting = setTimeout(go, wait);
  }
  document.addEventListener('pointermove', (e) => { // what it only crosses on its way isn't meant, as in dust.js
    const far = Math.hypot(e.clientX - way[0], e.clientY - way[1]);
    way = [e.clientX, e.clientY];
    if (arrive && far > 8) { clearTimeout(waiting); waiting = setTimeout(arrive, 60); }
  }, { passive: true });
  const finger = (e) => (e.pointerType ? e.pointerType === 'touch' : matchMedia('(hover: none)').matches);
  document.addEventListener('pointerover', (e) => { if (!finger(e)) look(e.target, !e.target.closest('.doc [data-wal], .pv [data-wal]') ? 240 : at ? 60 : 110); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', (e) => { if (!finger(e)) look(null, 240); });
  document.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) look(e.target, 110); });
  document.addEventListener('focusout', () => { if (at && !at.matches(':hover')) look(null, 240); });
  // a finger taps a line, and the desktop comes to it (dust.js). The next tap or a scroll lets go. A tap on the picture only makes it big
  addEventListener('click', (e) => { if (!finger(e)) return; taps = scrollY; look(e.target.closest('img') ? null : e.target, 0); });
  addEventListener('scroll', () => { if (at && !document.documentElement.classList.contains('desk') && Math.abs(scrollY - taps) > 30) look(null, 0); }, { passive: true });
  document.addEventListener('colours', change); // another wallpaper on the site, or paper instead of night

  return { [NAME]: { make: markdots, needs: () => { if (gone()) { wear(null, -1); again(); } return load(source()).catch(() => {}); }, turn: sway(-0.03, 0.1, 0.3, 0.3), reach: [1.04, 0.68, 0.68], push: 0.15, step: () => { if (at && !at.isConnected) { wear(null, -1); change(); } else if (told !== time()) again(); } } };
});
