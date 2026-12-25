// dust/folio.js — /markfolio/: my first portfolio as projects/markfolio-2025.webp shows it, only its column, and behind
// it the builds before. A workflow built it again every day, with nobody touching it: point at that and the days go
// by, the page steps back and the new one comes in from the top. Point at its theming and each new one has the
// colours of another wallpaper, as after `npm run build` with another picture. Loaded when this shape is asked for

window.Dust.more(({ build, small, dot, ink, tint, mono, rrect, side, upTo, oneOf, part, group, rnd, mul, rx, ry, at, send, lit, seen }) => {
  const NAME = '/markfolio/', W = 767, H = 596, u = 2 / W, GONE = 30, LATE = 0.3; // in the pixels of that picture. LATE: how far the dots stay behind what moves evenly
  const TOP = H * u / 2 - 0.26, FRONT = 0.15, FOLD = 238; // where the page begins, with room for the others above it, and its list of repos
  const COLS = 24, ROWS = 32; // it comes in small tiles, each a body
  const WORDS = 'student · arch user · builds terminal', SIGN = 18.6, LINE = 110; // the rest of this was cut off by the column
  const CARET = COLS * ROWS + WORDS.length, FIRST = CARET + 1, OLD = 11, EACH = 6, BODIES = FIRST + OLD * EACH;
  const clip = (v, a, b) => Math.max(a, Math.min(b, v)), paper = () => document.documentElement.dataset.theme === 'light';

  /* ---------- the page. What would be too small to read is a line ---------- */
  const frame = (g, x, y, w, h, r, c, b, wide = 3) => { g.lineWidth = wide; g.strokeStyle = tint(c, b); rrect(g, x, y, w, h, r); g.stroke(); };
  const bar = (g, x, y, w, c, b, h = 5) => { g.fillStyle = tint(c, b); g.fillRect(x, y - h / 2, w, h); };
  const draw = (px, h, put) => ink(W * u, h * u, (g, wide) => { g.scale(wide / W, wide / W); put(g); }, px);
  const top = (g) => { // the window, and the bar at the top of the page
    frame(g, 2, 2, W - 4, H - 4, 16, 0.8, 0.9, 3.5); frame(g, 13, 11, 741, 27, 13.5, 0.45, 0.7, 2.5);
    bar(g, 28, 24.5, 24, 0.95, 1); bar(g, 56, 24.5, 88, 0.45, 0.8); bar(g, 632, 24.5, 48, 0.7, 1); bar(g, 694, 24.5, 40, 0.7, 1);
  };
  const HEAD = 41; // as much of an older one as can be seen
  let drawn = null; // once: with other colours it is still the same drawing
  const drawings = () => (drawn ||= {
    page: draw(900, H, (g) => {
      mono(g, 'mark@arch:~$ whoami', 30, 70, 27, 0.45, 1, 600);
      bar(g, 30, 186, 76, 0.45, 0.7);
      for (let i = 0; i < 13; i++) { g.fillStyle = tint((i * 5 % 13) / 12, 0.7); rrect(g, 118 + (i % 7) * 41, i < 7 ? 147 : 188, 35, 35, 8); g.fill(); }
      frame(g, 13, 240, 741, 500, 16, 0.6, 0.85);
      mono(g, '~/projects', 44, 274, 30, 0.9, 1.2, 600); bar(g, 678, 278, 44, 0.45, 0.8); bar(g, 44, 301, 606, 0.45, 0.5, 4);
      bar(g, 44, 328, 45, 0.45, 0.8); frame(g, 97, 315, 112, 27, 13.5, 0.6, 0.7, 2.5); bar(g, 104, 328.5, 52, 0.95, 0.85, 19); bar(g, 169, 328, 28, 0.45, 0.8);
      // the pictures of its first two, markdots and mste. An O for each 0, because the small dot in a 0 fills up
      g.save(); rrect(g, 45, 352, 332, 400, 14); g.clip();
      for (const at of [[52, 373, 158, 88], [216, 373, 200, 114], [52, 467, 158, 300], [216, 493, 200, 300]]) frame(g, ...at, 6, 0.25, 0.7, 2.5);
      for (let i = 0; i < 5; i++) bar(g, 62, 388 + i * 14, 40 + (i * 37 % 95), 0.25, 0.65);
      g.fillStyle = tint(0.35, 0.8); g.beginPath(); for (const at of [[294, 381], [336, 480], [294, 455], [252, 480]]) g.lineTo(...at); g.fill();
      g.clearRect(130, 489, 165, 98); frame(g, 132, 491, 161, 94, 6, 0.6, 0.9); mono(g, '11:O2', 140, 539, 48, 1, 1.3, 700);
      g.restore(); frame(g, 45, 352, 332, 400, 14, 0.25, 1);
      frame(g, 391, 352, 332, 400, 14, 0.75, 1); bar(g, 392, 365, 330, 0.7, 0.9, 3);
      for (let x = 392; x < 722; x += 3) bar(g, x, 410, 1, 0.7, 0.26, 44);
      mono(g, 'mste O.4.O', 408, 410, 36, 0.8, 1.4, 700);
      [150, 240, 110, 190, 90].forEach((l, i) => { bar(g, 408, 460 + i * 28, 14, 0.45, 0.6); bar(g, 434 + [0, 22, 22, 0, 22][i], 460 + i * 28, l, 0.7, 0.85, 7); });
      g.clearRect(0, H - 3, W, 9); top(g);
    }),
    words: draw(900, 50, (g) => mono(g, WORDS, 30, 25, 31, 1, 1.3, 600)),
    head: draw(700, HEAD, top),
  });

  /* ---------- the ones before: where the one of p builds ago stands. The bar at the top can be seen in the first three ---------- */
  const row = (p) => { const near = Math.min(p, 3), far = (1 - 0.86 ** Math.max(0, p - 3)) / 0.14; return [0.045 * near + 0.028 * far, 0.1 * near + 0.052 * far, -0.06 * p]; }; // how much narrower, higher and further back
  const REACH = [10.5, 5.5, 3.2]; // two halves of the dots of its edge, and its bar: how far back they are still there
  let count = 0; // builds since you came
  const slot = (s) => (s + count) % OLD; // the one in slot 0 waits behind the page to be the next to step back

  /* ---------- colours: those of the site, or of another wallpaper ---------- */
  let skins = Array(OLD + 1).fill(null); // of the page, and of each of those behind it
  const bare = () => skins.every((s) => !s);
  const dye = (skin, colour) => { if (!skin) return -1; const c = clip(colour, 0, 0.9999) * 4, i = Math.floor(c); return skin[i].reduce((sum, v, j) => (sum << 8) | Math.round(v + (skin[i + 1][j] - v) * (c - i)), 0); };
  let last = '';
  function another() {
    const walls = window.__wall, { pal } = walls.pal(last = oneOf(walls.list.filter((w) => w !== walls.current() && w !== last)));
    return paper() ? pal.map((v) => { const hi = Math.max(...v), lo = Math.min(...v) * 0.7; return v.map((x) => (x - lo) * 150 / (hi - lo)); }) : pal; // those are for the dark: on paper deeper, or they would be lost
  }
  const again = () => window.Dust.remake(NAME, {});

  function make() {
    const { page, words, head } = drawings(), tile = (x, y) => clip(Math.floor(y / H * ROWS), 0, ROWS - 1) * COLS + clip(Math.floor(x / W * COLS), 0, COLS - 1);
    const shape = build([
      [62, () => { const [a, b, c, l] = page(), x = a / u + W / 2, y = H / 2 - b / u; part(y > FOLD ? 'repos' : 'page'); dot(a, TOP - y * u, FRONT, c, l, 0, 5 + 10 * tile(x, y), dye(skins[0], c)); }],
      [9, () => { const [a, b, c, l] = words(), n = clip(Math.floor((a / u + W / 2 - 30) / SIGN), 0, WORDS.length - 1); part('page'); dot(a, TOP - LINE * u + b, FRONT, c, l, 0, 5 + 10 * (COLS * ROWS + n), dye(skins[0], c)); }],
      [0.5, () => { part('page'); dot((30 + SIGN * WORDS.length + 3 + rnd() * 4 - W / 2) * u, TOP - (LINE - 18 + rnd() * 36) * u, FRONT, 0.95, 1.2, 0, 5 + 10 * CARET, dye(skins[0], 0.95)); }],
      [30, () => {
        const s = upTo(OLD), [a, b, c, l] = head(), x = a / u + W / 2, y = HEAD / 2 - b / u, low = y > 19 || (y > 8 && x > 10 && x < W - 10), [narrow, high, back] = row(s), right = a > 0 ? 1 : 0;
        if (small() && (!s || (low && s > 3))) return;
        part('builds');
        dot(a + (right ? -narrow : narrow), TOP - y * u + high, FRONT + back, c, l * 0.85, 0, 5 + 10 * (FIRST + s * EACH + right + (low ? 4 : 2 * upTo(2))), dye(skins[s + 1], c));
      }],
    ], 0.13, true);
    group(shape, 'site', ['page', 'repos']);
    group(shape, 'daily', ['page', 'repos', 'builds']);
    group(shape, 'theme', ['page', 'repos', 'builds']);
    return shape;
  }

  /* ---------- a build: the page goes from the top to the bottom, and right behind that comes the new one ---------- */
  const SWEEP = 0.5, GAP = 0.2, LAND = 0.4, TAKES = SWEEP + GAP + 0.14 + LAND, chance = Float32Array.from({ length: COLS * ROWS * 2 }, Math.random);
  let began = 0, over = 0, typed = 0, sent = '', asked = false, shown = false; // began: when the present build did, 0 for none. over: when the last was. typed: when the line under whoami starts to be
  function step(dt, still, t) {
    const names = lit(), theme = !!names?.includes('theme'), daily = theme || !!names?.includes('daily'), page = !!names?.includes('site');
    if (!seen()) { began = 0; over = t + 0.4; typed = t + 1; sent = ''; } // it comes from another shape
    if (theme !== asked) { // another wallpaper comes with the next build. Nothing moves with reduced motion, so there it comes at once
      asked = theme;
      if (theme ? still : !bare()) { skins = skins.map((_, i) => (theme && !i ? another() : null)); again(); }
    }
    if (page && !shown && t - typed > 3) typed = t + 0.35; // you point at the page: it is opened again
    shown = page;
    if (began && t - began > TAKES) { began = 0; over = t; count = (count + 1) % OLD; if (!daily) typed = t + 0.35; }
    if (!began && !still && t > over + (daily ? 0.4 : 20)) {
      began = t;
      if (theme) { skins[1 + (OLD - count) % OLD] = skins[0]; skins[0] = another(); again(); }
    }
    const b = began && !still ? t - began : -1, n = still ? 99 : Math.floor((t - typed) / 1.7 * 38), caret = still || (t - typed + 99) % 1 < 0.5; // 38 steps in 1.7 s, and a caret that is there for half of each second: from its global.css
    const now = `${n < 45 ? n : ''} ${caret} ${count}`;
    if (b < 0 && now === sent) return;
    sent = b < 0 ? now : '';
    const come = (i, y, a) => { // how a body of the page at this height is on its way
      const out = y / H * SWEEP, back = out + GAP + a * 0.14, k = b < 0 || b < out ? 0 : b < back ? -1 : Math.max(0, 1 - (b - back) / LAND) ** 2;
      if (k < 0) at(i, GONE, 0, 0); else at(i, 0, 0.09 * k, 0.4 * k);
    };
    for (let i = 0; i < COLS * ROWS; i++) come(i, Math.floor(i / COLS) / ROWS * H, chance[i]);
    for (let i = COLS * ROWS, c = 0; i < CARET; i++, c++) if (c < n || (b >= 0 && b < SWEEP * LINE / H)) come(i, LINE, chance[i]); else at(i, GONE, 0, 0);
    if (caret && (b < 0 || b > SWEEP)) at(CARET, still ? 0 : (clip((t + LATE - typed) / 1.7 * 38, 0, WORDS.length) - WORDS.length) * SIGN * u, 0, 0); else at(CARET, GONE, 0, 0);
    const e = b < 0 ? 0 : 1 - (1 - clip(b / 0.8, 0, 1)) ** 3;
    for (let s = 0; s < OLD; s++) {
      const q = slot(s), p = q + e, [narrow, high, back] = row(p), rest = row(s);
      for (let j = 0; j < EACH; j++) {
        const i = FIRST + s * EACH + j;
        if (p > REACH[j >> 1] || (!q && b < 0)) at(i, GONE, 0, 0); else at(i, (j % 2 ? -1 : 1) * (narrow - rest[0]), high - rest[1], back - rest[2]);
      }
    }
    send(BODIES);
  }

  return {
    [NAME]: {
      make, step,
      reach: (r) => [1.03, 1.07, 1.07, Math.min((r.w - 0.14) / 2 / 1.03, (r.h - 0.05) / 2 / 1.07)],
      turn: (t) => mul(rx(0.1), ry(-0.3 + Math.sin(t * 0.25) * 0.14)),
      push: 0.1,
    },
  };
});
