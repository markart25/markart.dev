// dust/elsewhere.js — ~ and round it the pages under Elsewhere, in the order they are listed: each a small
// thing that stands for its page. What they show is true: the time, how much of today has run through the
// glass, the contributions of the last months, how many things are on the shelf. They wait while you point at one,
// and that one comes forward. Loaded when it is asked for, like things.js.

window.Dust.more(({ build, dot, ball, box, shown, strand, tilt, turn, word, rrect, tint, ink, between, side, upTo, rnd, part, mul, rx, ry, needs, held, wall, X, Y, Z, at, send }) => {
  const TAU = Math.PI * 2, SIZE = 0.2, FAR = 0.82, CURSOR = 9, SAND = 10, GRAINS = 12, GONE = 30, n = 9;
  const spot = (i, out, deep) => { const a = i / n * TAU; return [Math.sin(a) * out, Math.cos(a) * out, Math.sin(a * 2) * deep]; };
  const HERE = Array.from({ length: n }, (_, i) => spot(i, FAR, 0.2)), colour = (i) => (i + 1) % 5 / 4; // as its line in the list
  const move = (p, x, y, z = 0) => [p[0] + x, p[1] + y, p[2] + z];
  const row = (tall, w, d, step, floor) => { const i = upTo(tall.length); return move(shown(w, tall[i], d, 0.6), (i - (tall.length - 1) / 2) * step, tall[i] / 2 - floor); };
  let months = [0.5, 1, 0.75, 1.7, 1.25], heap = 0, minute = 0, swing = 0, speed = 1, hung = ''; // hung: the wallpaper in the frame
  const up = new Float32Array(n); // how far each has come forward
  const now = () => Math.floor(Date.now() / 6e4);
  // a small one of the wallpaper: the bright parts of it, or in light, where dust is ink, the dark and the coloured ones
  function print({ d, w, h }) {
    const paper = document.documentElement.dataset.theme === 'light', light = (i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11, far = (i) => Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]);
    const tones = Array.from({ length: 1500 }, (_, i) => light(Math.floor(i / 1500 * w * h) * 4)).sort((a, b) => a - b), lo = tones[45], range = Math.max(38, tones[1440] - lo);
    return () => {
      let i, l;
      do { i = Math.floor(rnd() * w * h) * 4; l = Math.max(0, Math.min(1, (light(i) - lo) / range)); } while (rnd() > (paper ? 0.12 + Math.max(1 - l, far(i) / 110) : 0.5 + l));
      const grey = (d[i] + d[i + 1] + d[i + 2]) / 3, lift = paper ? Math.min(1 + 22 / Math.max(22, grey), 135 / Math.max(1, grey)) : Math.min(3.2, (0.22 + l * 0.7) * 255 / Math.max(12, grey));
      const own = [0, 1, 2].reduce((sum, j) => (sum << 8) | Math.max(0, Math.min(255, (grey + (d[i + j] - grey) * (paper ? 2 : 1.45)) * lift)), 0); // its own colour, a little stronger, and never too pale for paper
      return [((i / 4 % w + rnd()) / w - 0.5) * 1.98, (0.5 - (Math.floor(i / 4 / w) + rnd()) / h) * 1.24, (l - 0.5) * 0.2, paper ? 1 : 0.7 + l * 0.9, own];
    };
  }

  const elsewhere = {
    needs: () => Promise.all([
      needs('hello').then(() => { if (hung && hung !== window.__wall.current()) window.Dust.remake('elsewhere', {}); }), // the wallpaper's pixels. If it was made while you looked at another one, on /wallpapers/, it is made again
      (window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json').then((r) => r.json())).then(({ contributions }) => {
        const by = {};
        for (const { date, count } of contributions) by[date.slice(0, 7)] = (by[date.slice(0, 7)] || 0) + count;
        const last = Object.values(by).slice(-6), most = Math.max(1, ...last);
        months = last.map((c) => 0.08 + Math.sqrt(c / most) * 1.62);
      }).catch(() => {}), // then they are just bars
    ]),
    make() {
      minute = now();
      const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).split(':').map(Number), gone = (h * 60 + m) / 1440; // as on its page
      const glass = (y) => 0.06 + 0.56 * Math.abs(y) ** 0.8, above = 0.08 + 0.62 * (1 - gone), round = (y, r) => { const a = rnd() * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
      heap = -0.84 + 0.08 + 0.6 * gone;
      const time = word(new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }), 2.1, '800 300px Onest', -8), field = ink(2.1, 0.5, (g, w, h) => { g.strokeStyle = tint(0, 1); g.lineWidth = 9; rrect(g, 6, 6, w - 12, h - 12, 26); g.stroke(); g.fillStyle = tint(0, 1); g.fillRect(w * 0.08, h * 0.28, 9, h * 0.44); }, 340);
      const things = Math.min(6, document.querySelectorAll('.ew [href="/shelf/"] .e-peek > span').length || 4), spines = [1.5, 1.1, 1.3, 1.42, 1.2, 1.36].slice(0, things);
      const it = wall(), picture = it && print(it);
      hung = it?.url || '';
      const DRAW = [ // now, uses, devices, shelf, start, stats, resources, solutions, wallpapers
        () => {
          const k = rnd();
          if (k < 0.24) return [...round(side() * between(0.88, 1), 0.7), 0.8];
          if (k < 0.52) { const y = between(-0.88, 0.88); return [...round(y, glass(y)), 0.6]; }
          if (k < 0.54 + 0.42 * (1 - gone)) { const y = above * rnd() ** 0.45; return [...round(y, (glass(y) - 0.04) * Math.sqrt(rnd())), 1.4]; }
          const r = Math.sqrt(rnd()) * 0.52; return [...round(-0.86 + rnd() * (heap + 0.86) * (1 - r / 0.56), r), 1.4];
        },
        () => { const p = strand([-0.9, side() * 0.62, 0], [-0.15, 0, 0], 0.09); p[2] = between(-0.12, 0.12); return p; },
        () => { const k = rnd(); return k < 0.6 ? move(tilt(box(1.7, 1.1, 0.04, k < 0.3 ? 1 : 0), -0.24), 0, 0.2, -0.45) : move(box(1.7, 0.08, 0.95, 0.6), 0, -0.42, 0.1); },
        () => (rnd() < 0.22 ? move(shown(2, 0.1, 0.8, 0.7), 0, -0.85) : row(spines, 1.6 / things, 0.6, 1.72 / things, 0.78)),
        () => { if (rnd() < 0.62) { const [x, y] = time(); return [x, y + 0.34, between(-0.08, 0.08), 1.3]; } const [x, y] = field(); return [x, y - 0.42, between(-0.05, 0.05), 1.1]; },
        () => row(months, 0.26, 0.3, 0.37, 0.85),
        () => { const k = rnd(), u = k < 0.45 ? between(0.15, 0.85) : rnd(), v = k < 0.45 ? upTo(5) * 0.24 - 0.48 : k < 0.6 ? side() * 0.7 : between(-0.7, 0.7); return tilt([side() * u, Math.sin(u * 2.6) * 0.3 - 0.1, v], 0.85); },
        () => { const p = [between(-0.66, 0.66), between(-0.66, 0.66), between(-0.66, 0.66)], i = upTo(3); p[i] = 0.66; if (rnd() < 0.6) p[(i + 1 + upTo(2)) % 3] = upTo(4) * 0.44 - 0.66; return tilt(turn(p, -0.7), 0.4); },
        () => { // a pile of them, the one you have on top
          const k = rnd(), i = upTo(2), u = rnd() * 3.72;
          if (k < 0.16) return [...move(u < 0.17 ? [-1.03, 0.49 + u, 0] : u < 2.23 ? [u - 1.2, 0.66, 0] : u < 3.55 ? [1.03, 2.89 - u, 0] : [4.58 - u, -0.66, 0], i * 0.17, i * 0.17, -0.16 - i * 0.16), 0.9 - i * 0.25]; // only what shows of the ones under it
          if (!picture || k < 0.42) return move(box(2.06, 1.32, 0.1, 1), -0.17, -0.17);
          const [x, y, z, bright, own] = picture(); return [x - 0.17, y - 0.17, z, bright, own];
        },
      ];
      return build([
        ...DRAW.map((draw, i) => [9, () => { const [x, y, z, bright = 1, own = -1] = draw(); part(`row-${i}`); dot(x * SIZE, y * SIZE, z * SIZE, colour(i), bright, 0.1, 8 + 10 * i, own); }]),
        [1, () => { const p = box(0.9, 0.2, 0.24, 0.3); part('row-1'); dot(p[0] * SIZE, p[1] * SIZE, p[2] * SIZE, colour(1), 1.2, 0.1, 5 + 10 * CURSOR); }],
        [0.8, () => { part('row-0'); dot(...ball(0.006, 0), colour(0), 1.6, 0.15, 5 + 10 * (SAND + upTo(GRAINS))); }],
        [6, () => { const i = upTo(n); part(`row-${i}`); dot(...strand(spot(i, 0.3, 0), spot(i, 0.56, 0.14), 0.003), colour(i), 0.7); }],
        [6, () => { const k = between(-1, 1), a = rnd() * TAU, r = 0.025; dot(k * 0.16 + Math.cos(a) * r, Math.sin(k * 3.6) * -0.055 + Math.sin(a) * r, between(-0.05, 0.05), 0.5 + k * 0.5, 1.2, 0.15); }],
      ], 0.13, true);
    },
    step(dt, still, t) {
      const on = document.querySelector('.ew .is-on'), lit = on ? [...on.parentNode.children].indexOf(on) : -1, soon = (k) => (still ? 1 : 1 - Math.exp(-dt * k));
      speed += ((held() ? 0 : 1) - speed) * soon(5);
      if (!still) swing += dt * speed;
      for (let i = 0; i < n; i++) { up[i] += ((i === lit ? 1 : 0) - up[i]) * soon(9); at(i, HERE[i][0], HERE[i][1], HERE[i][2] + up[i] * 0.3); }
      at(CURSOR, still || t % 1.1 < 0.55 ? X[1] + 0.5 * SIZE : GONE, Y[1] - 0.6 * SIZE, Z[1]);
      for (let i = 0; i < GRAINS; i++) { const k = (t * 0.9 + i / GRAINS) % 1; at(SAND + i, X[0], Y[0] + (0.03 + (heap - 0.03) * k * k) * SIZE, Z[0]); }
      send(SAND + GRAINS);
    },
    turn: () => mul(rx(0.2), ry(Math.sin(swing * 0.18) * 0.42)),
  };
  // the time in it goes on
  setInterval(() => { if (!document.hidden && minute && minute !== now()) { minute = now(); window.Dust.remake('elsewhere', {}); } }, 1000);
  document.addEventListener('wallpaper-change', () => needs('hello').then(() => window.Dust.remake('elsewhere', {}), () => {}));
  document.addEventListener('theme-change', () => window.Dust.remake('elsewhere', {})); // a picture is printed on paper: its dark parts are the ink

  return { elsewhere };
});
