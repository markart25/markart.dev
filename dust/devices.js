// dust/devices.js — the machines on /devices/. The main laptop is on the desk, open, and the others are on their
// shelves. Point at one and it comes to the desk, while the main laptop shuts and makes room; leave it and it goes back.
// What a line names besides a machine (data-dust="main-laptop arch") shows on its screen, or over the two that have none.
//
// All of it is clumps of dots that ride on bodies (see things.js). A clump belongs to a part, and a part says for every
// frame where it is and how it is turned. Nothing can be seen through a machine: the clumps behind one wait below the window.

window.Dust.more(({ N: DOTS, build, dot, rrect, disc, mono, upTo, part, rnd, mul, rx, ry, rz, sway, STILL, X, Y, Z, send, ahead, outline, outlines, lit, seen }) => {
  const TAU = Math.PI * 2, AWAY = 14; // so far down nobody sees it
  const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), list = (length, f) => Array.from({ length }, (_, i) => f(i));
  const chance = (n) => { let t = Math.imul(n + 1, 0x9e3779b1); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; // always the same for the same n
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], along = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

  /* ------------------------------------------------------------------
     What they look like
     ------------------------------------------------------------------ */
  const [ENVY, LID, AIR, AIRLID, TOWER, FAN1, FAN2, OMEN, DISK, PLATTER, ARM, SIGN, PRO, PROLID, STUDIO, NOTE, BOARD, WALL, DESK, AIRSPOT, TOWERSPOT, OMENSPOT, PROSPOT, STUDIOSPOT] = Array(24).keys();
  const OF = [0, 0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 5, 5], TURNS = [FAN1, FAN2, PLATTER, ARM]; // which machine a part is of, and the parts that never stand still
  const P = [], L = [], H = [], sets = [], faces = []; // of every clump: its part, where it is on it, and half the way to its neighbour
  // spots: [x, y, z, and that half way]; per: how many dots each gets; soft: how far they lie round it; ink: how strong it is on paper, if that isn't the usual
  function put(name, p, spots, per, colour, bright, size = 0.05, soft = [0.0025, 0.0025, 0.0025], ink = 0) {
    const from = P.length, mid = [0, 1, 2].map((k) => { const all = spots.map((s) => s[k]); return (Math.min(...all) + Math.max(...all)) / 2; });
    sets.push({ name, p, from, many: spots.length, per, colour, bright, size, soft, ink, mid, far: Math.max(...spots.map((s) => Math.hypot(s[0] - mid[0], s[1] - mid[1], s[2] - mid[2]))) });
    for (const [x, y, z, a = 0, b = 0, c = 0] of spots) { P.push(p); L.push(x, y, z); H.push(a, b, c); }
    return from;
  }
  // a face that hides what is behind it: its middle, and from there to two of its sides. A box has six, and shows three
  const face = (p, c, u, v, box = false) => faces.push({ p, c, box, ...Object.fromEntries([['u', u], ['v', v]].map(([k, q]) => [k, q.map((x) => x * (1 - 0.007 / Math.hypot(...q)))])) });
  const crate = (p, w, h, d) => { for (const s of [1, -1]) { face(p, [0, h / 2, s * d / 2], [s * w / 2, 0, 0], [0, h / 2, 0], true); face(p, [s * w / 2, h / 2, 0], [0, 0, -s * d / 2], [0, h / 2, 0], true); face(p, [0, (h + s * h) / 2, 0], [s * w / 2, 0, 0], [0, 0, -d / 2], true); } };

  const line = (a, b, step = 0.02) => { const v = b.map((q, i) => q - a[i]), n = Math.max(1, Math.round(Math.hypot(...v) / step)); return list(n, (i) => [...a.map((q, j) => q + v[j] * (i + 0.5) / n), ...v.map((q) => q / n / 2)]); };
  const ring = (r, step, f) => { const n = Math.round(r * TAU / step), k = r * TAU / n / 2; return list(n, (i) => { const a = i / n * TAU; return f(Math.cos(a) * r, Math.sin(a) * r, -Math.sin(a) * k, Math.cos(a) * k); }); };
  // round a plate, w wide and d deep, with round corners: [x, y] and the half way
  const round = (w, d, r, step = 0.02) => {
    const p = w / 2 - r, q = d / 2 - r, out = [];
    [[-p, d / 2, 1, 0, 2 * p, p, q], [w / 2, q, 0, -1, 2 * q, p, -q], [p, -d / 2, -1, 0, 2 * p, -p, -q], [-w / 2, -q, 0, 1, 2 * q, -p, q]].forEach(([x, y, u, v, long, cx, cy], k) => {
      for (const s of line([x, y, 0], [x + u * long, y + v * long, 0], step)) out.push([s[0], s[1], s[3], s[4]]);
      const n = Math.max(2, Math.round(r * TAU / 4 / step));
      for (let i = 0; i < n; i++) { const a = (1 - k) * TAU / 4 - (i + 0.5) / n * TAU / 4, h = r * TAU / 8 / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, Math.sin(a) * h, -Math.cos(a) * h]); }
    });
    return out;
  };
  // a surface, in patches that touch
  const field = (w, d, step) => { const a = Math.max(1, Math.round(w / step)), b = Math.max(1, Math.round(d / step)); return list(a * b, (i) => [((i % a) + 0.5) / a * w - w / 2, (Math.floor(i / a) + 0.5) / b * d - d / 2]); };
  const flat = (y) => ([x, z, a = 0, c = 0]) => [x, y, z, a, 0, c], upright = (z, up = 0) => ([x, y, a = 0, b = 0]) => [x, y + up, z, a, b, 0];

  const AJAR = 0.92, LEAN = (p) => rx((1 - p) * TAU / 4 - 0.24 * p); // how far the MacBook's lid is open on its shelf, and what an open lid is turned by

  // a laptop. Its base lies on 0, 0, 0 and goes down; the hinge is at the back. The lid is a part of its own, from the hinge up
  const ROWS = [Array(15).fill(1), [...Array(13).fill(1), 2], [1.5, ...Array(12).fill(1), 1.5], [1.75, ...Array(11).fill(1), 2.25], [2.25, ...Array(10).fill(1), 2.75], [1, 1, 1, 1.25, 5.5, 1.25, 1, 1, 1, 1]];
  function laptop(name, base, lid, { deep, tall, front, back, r, colour, keys, rich = 1 }) {
    const rim = round(1.1, deep, r, 0.03), unit = keys / 15, high = 0.05, caps = [];
    put(name, base, rim.map(flat(0)), 24 * rich, colour, 1.25, 0.1);
    put(name, base, rim.map(([x, z, a, c]) => [x, -mix(back, front, z / deep + 0.5), z, a, 0, c]), 13 * rich, colour - 0.1, 0.8);
    put(name, base, field(1.07, deep - 0.03, 0.05).map(flat(0)), 9 * rich, colour - 0.15, 0.4, 0, [0.025, 0.001, 0.025], 0.4);
    ROWS.forEach((row, j) => {
      let x = -keys / 2;
      const z = -deep / 2 + 0.075 + (j ? j * high : 0.012);
      for (const w of row) { const n = Math.max(1, Math.round(w)) * 2, cap = w * unit - 0.012; for (let i = 0; i < n; i++) caps.push([x + 0.006 + (i + 0.5) / n * cap, 0.004, z, cap / n / 2, 0, 0]); x += w * unit; }
    });
    put(name, base, caps, 15 * rich, colour + 0.2, 0.9, 0.03, [0, 0.001, 0.0185], 0.75);
    put(name, base, round(0.36, 0.22, 0.015).map(([x, z, a, c]) => [x, 0.002, z + deep / 2 - 0.145, a, 0, c]), 9 * rich, colour, 0.8);
    put(name, lid, round(1.1, tall, r, 0.03).map(upright(0, tall / 2)), 27 * rich, colour, 1.35, 0.12);
    put(name, lid, round(1.1, tall, r, 0.03).map(upright(-0.022, tall / 2)), 10 * rich, colour - 0.1, 0.7);
    put(name, lid, field(1.08, tall - 0.02, 0.09).map(upright(-0.004, tall / 2)), 7 * rich, colour - 0.2, 0.3, 0, [0.045, 0.045, 0.002], 0.3); // the glass
    face(base, [0, 0, 0], [0.55, 0, 0], [0, 0, -deep / 2]);
    face(lid, [0, tall / 2, 0], [0.55, 0, 0], [0, tall / 2, 0]);
  }
  laptop('main-laptop', ENVY, LID, { deep: 0.74, tall: 0.75, front: 0.03, back: 0.045, r: 0.035, colour: 0.75, keys: 0.96, rich: 1.25 });
  laptop('macbook-air', AIR, AIRLID, { deep: 0.7, tall: 0.69, front: 0.01, back: 0.055, r: 0.055, colour: 0.35, keys: 0.94 });
  laptop('macbook-pro', PRO, PROLID, { deep: 0.78, tall: 0.77, front: 0.045, back: 0.045, r: 0.06, colour: 0.6, keys: 0.98 });

  // What is on a screen: clumps that go somewhere else for every picture. Which one goes where says `on`: a screen, w wide
  // and h high, with its middle y up on its part
  const pool = (name, on, many, per, colour, bright, soft = 0.0032) => {
    const from = put(name, on.p, list(many, () => [0, on.y, 0]), per, colour, bright, 0.05, [soft, soft, 0.001]);
    sets[sets.length - 1].far = Math.hypot(on.w, on.h) / 2;
    return { from, many, on, shows: '' };
  };
  const SCREEN = { p: LID, w: 1.04, h: 0.65, y: 0.385 }, GLASS = { p: AIRLID, w: 0.95, h: 0.535, y: 0.365 }, OVER = { p: SIGN, w: 0.6, h: 0.6, y: 0 };
  const RETINA = { p: PROLID, w: 1.02, h: 0.66, y: 0.39 }, ABOVE = { p: NOTE, w: 0.5, h: 0.5, y: 0 }, BACK = { p: PROLID, w: 0.26, h: 0.26, y: 0.385, z: -0.027 };
  const HUES = 8, PIPES = 4, CELLS = [40, 23]; // the wallpaper's colours, as pywal16 has them; pipes.sh; and lavat's cells, across and down
  const inks = pool('main-laptop', SCREEN, 1550, 13, 0.95, 1.25);
  const hues = list(HUES, (i) => pool('main-laptop', SCREEN, 90, 11, 0.03 + i / (HUES - 1) * 0.94, 1.25, 0.004));
  const pipes = list(PIPES, (i) => pool('main-laptop', SCREEN, 170, 12, [0.35, 0.98, 0.6, 0.85][i], 1.3));
  const lava = pool('main-laptop', SCREEN, CELLS[0] * CELLS[1], 8, 0.85, 1.1, 0.0055);
  const ALLOF = [inks, lava, ...pipes, ...hues]; // all there is on the main laptop's screen
  const glass = pool('macbook-air', GLASS, 1500, 9, 0.95, 1.1), crest = pool('macbook-pro', BACK, 200, 9, 1, 1.5);
  // The MacBook Pro's screen, and what shows over the two that have none. Only one of them is ever in front, so they share
  // these: there can be no more than 16,384 clumps in all (dust.js). Each has dots of its own on them, by its own name
  const shared = pool('macbook-pro', RETINA, 1400, 9, 0.95, 1.15), SHARED = sets[sets.length - 1];
  SHARED.names = ['macbook-pro', 'home-server', 'mac-studio'];
  face(SIGN, [0, 0, 0], [0.3, 0, 0], [0, 0.3, 0]); face(NOTE, [0, 0, 0], [0.25, 0, 0], [0, 0.25, 0]); // they hide nothing, but need room

  // the tower, standing on 0, 0, 0
  {
    const w = 0.44, h = 1.04, d = 0.66, name = 'gaming-pc', x = w / 2, z = d / 2;
    const edges = [-1, 1].flatMap((s) => [[[-x, 0, s * z], [x, 0, s * z]], [[-x, h, s * z], [x, h, s * z]], [[-x, 0, s * z], [-x, h, s * z]], [[x, 0, s * z], [x, h, s * z]], [[s * x, 0, z], [s * x, 0, -z]], [[s * x, h, z], [s * x, h, -z]]]);
    put(name, TOWER, edges.flatMap(([a, b]) => line(a, b, 0.03)), 27, 0.5, 1.3, 0.1);
    put(name, TOWER, field(w, h, 0.045).map(upright(z, h / 2)), 11, 0.45, 0.5, 0.03, [0.022, 0.022, 0.001], 0.45);
    for (const s of [1, -1]) put(name, TOWER, field(d, h, 0.055).map(([a, b]) => [s * x, b + h / 2, a]), 11, 0.4, 0.4, 0.02, [0.001, 0.027, 0.027], 0.4);
    put(name, TOWER, field(w, d, 0.045).map(flat(h)), 11, 0.55, 0.65, 0.04, [0.023, 0.001, 0.023], 0.5);
    for (const f of [FAN1, FAN2]) {
      put(name, f, ring(0.165, 0.016, (a, b, c, e) => [a, b, 0, c, e, 0]), 20, 1, 1.4, 0.1, [0.004, 0.004, 0.002]);
      put(name, f, [[0, 0, 0]], 160, 1, 1.4, 0.1, [0.03, 0.03, 0.003]);
      put(name, f, list(7 * 34, (i) => { const r = mix(0.05, 0.15, chance(i)), a = (i % 7 + chance(i + 5e3) * 0.45) / 7 * TAU + r * 6; return [Math.cos(a) * r, Math.sin(a) * r, 0]; }), 13, 1, 1, 0.06, [0.0065, 0.0065, 0.002]);
    }
    crate(TOWER, w, h, d);
  }
  // the server: a laptop with its lid shut, and beside it the disk in its box. Both lie on 0, 0, 0
  const LAMP = put('home-server', OMEN, [[0.42, 0.024, 0.394]], 90, 1, 1.8, 0.25, [0.012, 0.007, 0.004]); // it is on
  {
    const rim = round(1.1, 0.78, 0.04, 0.03);
    for (const [y, per, bright] of [[0, 12, 0.8], [0.046, 13, 0.9], [0.056, 13, 0.9], [0.08, 22, 1.3]]) put('home-server', OMEN, rim.map(flat(y)), per, 0.65, bright, 0.08);
    put('home-server', OMEN, field(1.07, 0.75, 0.05).map(flat(0.08)), 12, 0.62, 0.55, 0.03, [0.025, 0.001, 0.025], 0.45);
    crate(OMEN, 1.1, 0.08, 0.78);
    const w = 0.3, h = 0.1, d = 0.48, box = round(w, d, 0.03);
    put('disk', DISK, [...box.map(flat(h)), ...box.map(flat(0)), ...[-1, 1].flatMap((s) => [-1, 1].flatMap((e) => line([s * w / 2, 0, e * 0.21], [s * w / 2, h, e * 0.21])))], 15, 0.5, 1.15, 0.08);
    put('disk', DISK, field(0.28, 0.46, 0.05).map(flat(h)), 12, 0.45, 0.45, 0.02, [0.024, 0.001, 0.024], 0.4);
    const loop = (r) => ring(r, 0.016, (a, b, c, e) => [a, 0.004, b, c, 0, e]);
    put('disk', PLATTER, [...loop(0.026), ...loop(0.118)], 15, 0.95, 1.15, 0.05);
    put('disk', PLATTER, [0.05, 0.072, 0.094].flatMap((r) => loop(r).filter(([x, , z]) => (Math.atan2(z, x) + TAU) % (TAU / 2) < 1)), 12, 0.8, 0.8, 0.02); // a shine on it, or you wouldn't see it turn
    put('disk', ARM, [...line([-0.014, 0.012, 0], [-0.003, 0.012, -0.19]), ...line([0.014, 0.012, 0], [0.003, 0.012, -0.19]), ...ring(0.02, 0.016, (a, b, c, e) => [a, 0.012, b, c, 0, e])], 15, 0.6, 1.3, 0.05);
    crate(DISK, w, h, d);
  }
  // the Mac Studio: 19.7 cm wide and deep and 9.5 cm high, next to laptops of 31 cm. It has round corners, so three boxes hide what is behind it
  {
    const w = 0.7, h = 0.34, name = 'mac-studio', rim = round(w, w, 0.125, 0.03);
    for (const [y, per, bright] of [[0, 15, 0.95], [0.012, 9, 0.6], [h - 0.008, 13, 0.9], [h, 25, 1.35]]) put(name, STUDIO, rim.map(flat(y)), per, 0.7, bright, 0.09);
    put(name, STUDIO, round(w, w, 0.125, 0.045).flatMap(([x, z, a, c]) => list(5, (i) => [x, (i + 0.5) / 5 * h, z, a, 0, c])), 11, 0.6, 0.5, 0.02, [0.004, 0.031, 0.004], 0.4);
    put(name, STUDIO, field(w - 0.03, w - 0.03, 0.045).filter(([x, z]) => Math.hypot(Math.max(0, Math.abs(x) - 0.225), Math.max(0, Math.abs(z) - 0.225)) < 0.105).map(flat(h)), 9, 0.65, 0.45, 0.02, [0.022, 0.001, 0.022], 0.4);
    const slot = (x, half, thick) => ring(1, 0.5, (a, b) => [x + Math.sign(a) * Math.min(1, Math.abs(a) * 1.25) * half, 0.13 + b * thick, w / 2 + 0.004]);
    put(name, STUDIO, [...slot(-0.235, 0.024, 0.009), ...slot(-0.15, 0.024, 0.009), ...slot(-0.02, 0.062, 0.005)], 26, 1, 1.6, 0.05, [0.0045, 0.0015, 0.001]); // two USB-C ports and the slot for a card
    put(name, STUDIO, [[0.255, 0.055, w / 2 + 0.004]], 70, 1, 2, 0.22, [0.007, 0.007, 0.002]); // it is on
    crate(STUDIO, w, h, 0.45); crate(STUDIO, 0.45, h, w); crate(STUDIO, 0.626, h, 0.626);
  }
  // where they stand
  const board = (p, w, d) => { put('', p, [...round(w, d, 0.02, 0.05).map(flat(0)), ...round(w, d, 0.02, 0.05).map(flat(-0.03))], 18, 0.3, 0.85); put('', p, field(w, d, 0.1).map(flat(0)), 16, 0.25, 0.35, 0, [0.05, 0.001, 0.05], 0.3); face(p, [0, 0, 0], [w / 2, 0, 0], [0, 0, -d / 2]); };
  board(BOARD, 2.42, 0.66); board(WALL, 2.42, 0.64);
  put('', WALL, [-0.95, 0.95].flatMap((x) => [...line([x, -0.03, 0.2], [x, -0.24, -0.3]), ...line([x, -0.03, -0.3], [x, -0.24, -0.3])]), 12, 0.3, 0.9); // what holds it up
  put('', DESK, list(420, (i) => { const a = i * 2.39996, r = Math.sqrt((i + 0.5) / 420); return [Math.cos(a) * r * 1.2, 0, Math.sin(a) * r * 0.78]; }), 9, 0.1, 0.32, 0, [0.04, 0.001, 0.04], 0.3);
  // Where one stands on its shelf it leaves its outline in the dust. And dots nobody sees, with its name, a little way round
  // where it stood: what you point at there is still the machine that left, or it would come and go under your hand.
  // under() in dust.js looks at every 40th dot, so each clump of a `ghost` gets 41 in a row. A phone needs none: a tap doesn't tremble
  const spot = (name, p, w, d, x, high, shell) => {
    put(name, p, round(w, d, 0.04, 0.03).map(([a, z, b, c]) => [a + x, 0.002, z, b, 0, c]), 10, 0.45, 0.13, 0.05, undefined, 0.3);
    put(name, p, [...shell, ...round(w + 0.14, d + 0.14, 0.04, 0.2).map(([a, z]) => [a + x, high, z])], 0, 0.1, 0.012, 0, [0.02, 0.02, 0.01], 0.05);
    sets[sets.length - 1].ghost = true;
  };
  const lean = LEAN(AJAR), grid = (xs, ys, f) => xs.flatMap((x) => ys.map((y) => f(x, y))), UP = [0.1, 0.3, 0.5, 0.7, 0.9];
  spot('macbook-air', AIRSPOT, 1.1, 0.7, 0, 0, [...grid([-0.62, -0.31, 0, 0.31, 0.62], [0.12, 0.33, 0.55, 0.76], (x, y) => [x, y])].map(([x, y]) => [x, lean[4] * y + 0.004, lean[5] * y - 0.345]));
  spot('gaming-pc', TOWERSPOT, 0.44, 0.66, 0, 1.09, [...grid([-0.29, 0, 0.24], UP, (x, y) => [x, y * 1.1, 0.35]), ...grid([0, -0.4], UP, (z, y) => [0.28, y * 1.1, z]), [0, 1.04, 0]]);
  spot('home-server', OMENSPOT, 1.1, 0.78, 0, 0.09, grid([-0.44, -0.22, 0, 0.22, 0.44], [-0.2, 0.05, 0.25], (x, z) => [x, 0.08, z])); spot('disk', OMENSPOT, 0.3, 0.48, -0.76, 0.11, [[-0.76, 0.1, -0.1], [-0.76, 0.1, 0.1]]);

  spot('macbook-pro', PROSPOT, 1.1, 0.78, 0, 0.06, grid([-0.44, -0.22, 0, 0.22, 0.44], [-0.2, 0.05, 0.25], (x, z) => [x, 0.05, z]));
  spot('mac-studio', STUDIOSPOT, 0.7, 0.7, 0, 0.36, [...grid([-0.25, 0, 0.25], [0.1, 0.25], (x, y) => [x, y, 0.36]), ...grid([-0.25, 0, 0.25], [-0.2, 0.1], (x, z) => [x, 0.35, z])]);

  const N = P.length, [lx, ly, lz] = [0, 1, 2].map((k) => Float32Array.from(P, (_, i) => L[i * 3 + k])), gone = new Uint8Array(N);

  /* ------------------------------------------------------------------
     Pictures for the screens
     ------------------------------------------------------------------ */
  const show = ({ from, on }, j, x, y) => { const i = from + j; lx[i] = (x - 0.5) * on.w; ly[i] = (0.5 - y) * on.h + on.y; lz[i] = on.z || 0.004; gone[i] = 0; }; // x and y from 0 to 1, from the top left
  const off = ({ from, many }) => gone.fill(1, from, from + many);
  // all pixels of a square in the order of a Hilbert curve. Clumps spread evenly along it lie evenly in the picture as
  // well, and in the next picture each is somewhere near: it changes without everything flying about
  const PIX = 256;
  let curve = null;
  const order = () => {
    if (curve) return curve;
    curve = new Uint16Array(PIX * PIX);
    for (let i = 0; i < curve.length; i++) {
      let x = 0, y = 0;
      for (let s = 1, t = i; s < PIX; s *= 2, t >>= 2) {
        const a = 1 & (t >> 1), b = 1 & (t ^ a);
        if (!b) { if (a) { x = s - 1 - x; y = s - 1 - y; } const was = x; x = y; y = was; }
        x += s * a; y += s * b;
      }
      curve[i] = y * PIX + x;
    }
    return curve;
  };
  // puts `many` clumps, from the one with this number on, where draw() paints
  function paint(to, draw, from = 0, many = to.many - from) {
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), w = (c.width = PIX), h = (c.height = Math.round(PIX * to.on.h / to.on.w));
    g.fillStyle = g.strokeStyle = '#fff'; g.lineJoin = g.lineCap = 'round'; g.lineWidth = 1.6; g.textBaseline = 'middle';
    draw(g, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    let all = 0, sum = 0, i = 0;
    for (let k = 3; k < d.length; k += 4) all += d[k];
    for (const n of order()) {
      const x = n % PIX, y = Math.floor(n / PIX);
      if (y >= h) continue;
      sum += d[(y * w + x) * 4 + 3];
      for (; i < many && (i + 0.5) / many * all < sum; i++) show(to, from + i, (x + chance(i)) / w, (y + chance(i + 1e4)) / h);
    }
  }
  const frame = (g, x, y, w, h, r = 4) => { rrect(g, x, y, w, h, r); g.stroke(); }, pill = (g, x, y, w, h, r = 2) => { rrect(g, x, y, w, h, r); g.fill(); }, say = (g, text, x, y, px) => mono(g, text, x, y, px, 1, 1);
  const logo = (file, share = 0.86) => Object.assign((g, w, h, x = w / 2, y = h / 2, k = h * share / 24) => { g.save(); g.translate(x - 12 * k, y - 12 * k); g.scale(k, k); g.fill(new Path2D(outlines[file] || '')); g.restore(); }, { file });
  const text = (g, x, y, wide, rows, step, n = 0, thick = 2.4) => { for (let i = 0; i < rows; i++) pill(g, x, y + i * step, wide * (0.35 + 0.65 * chance(i + n)), thick, thick / 2); };
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  // the main laptop's desktop, as in projects/markdots.webp: waybar, tty-clock, lavat and pipes.sh
  const TILES = [[0.012, 0.07, 0.48, 0.455], [0.012, 0.535, 0.48, 0.45], [0.505, 0.07, 0.483, 0.915]], FRAMES = 1000;
  const desktop = (g, w, h) => { for (const [x, y, a, b] of TILES) frame(g, x * w, y * h, a * w, b * h); pill(g, 0.205 * w, 0.455 * h, 0.095 * w, 2, 1); }; // and the date
  const BAR = [[0.015, 0.02], [0.045, 0.095], [0.15, 0.15], [0.483, 0.037], [0.765, 0.07], [0.845, 0.09], [0.945, 0.03]], LONG = BAR.reduce((sum, [, l]) => sum + l, 0);
  const waybar = () => hues.forEach((to, n) => { // every colour gets as much of its pills as the next
    for (let j = 0; j < to.many; j++) { let s = (n + chance(j + n * 99)) / HUES * LONG, i = 0; while (s > BAR[i][1]) s -= BAR[i++][1]; show(to, j, BAR[i][0] + s, 0.016 + chance(j + 5e3) * 0.028); }
  });
  const DIGIT = ['111101101101111', '001001001001001', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111']; // tty-clock's, five rows of three
  const clock = (time) => (g, w, h) => {
    const cell = 0.0262 * w, tall = 0.0497 * h, block = (x, y) => g.fillRect(0.029 * w + x * cell, 0.16 * h + y * tall, cell + 0.2, tall + 0.2);
    [...time.replace(':', '')].forEach((n, i) => [...DIGIT[n]].forEach((on, j) => { if (on === '1') block([0, 4, 10, 14][i] + j % 3, Math.floor(j / 3)); }));
    block(8, 1); block(8, 3);
  };
  const swatches = (x, y, wide, high, step, rows = 1, down = 0) => hues.forEach((to, n) => { for (let j = 0; j < to.many; j++) show(to, j, x + n * step + chance(j + n * 99) * wide, y + (j % rows) * down + chance(j + 5e3) * high); });
  const vxwm = (g, w, h) => { // dwm's bar with the tags, the layout and the title, one big window and a stack
    for (let i = 0; i < 9; i++) if (i) frame(g, 5 + i * 12, 5, 5, 5, 1); else pill(g, 2, 2, 11, 11, 1);
    say(g, '[]=', 116, 8.5, 13); say(g, 'vxwm', w - 40, 8.5, 14);
    const y = 20, tall = h - y - 2, x = w * 0.56 + 3, step = (tall + 4) / 3;
    frame(g, 2, y, x - 6, tall, 0); text(g, 12, y + 13, x - 34, Math.floor((tall - 20) / 17), 17, 7, 3.4);
    for (let i = 0; i < 3; i++) { frame(g, x, y + i * step, w - x - 2, step - 4, 0); text(g, x + 9, y + i * step + 11, w - x - 26, 2, 14, 40 + i * 9, 3.4); }
  };
  // what the words in the page's lists stand for: how it is drawn, and what the coloured clumps do meanwhile
  const DRAW = {
    arch: logo('archlinux'), hyprland: logo('hyprland'), vxwm,
    bspwm(g, w, h) { // every new window takes half of the last one
      let x = 3, y = 16, a = w - 6, b = h - 19;
      pill(g, 3, 4, w - 6, 5, 2.5);
      for (let i = 0; i < 6; i++) {
        const across = i % 2 === 0, last = i === 5, u = across && !last ? a / 2 : a, v = across || last ? b : b / 2;
        frame(g, x, y, u - 6, v - 6, 1);
        if (i < 3) text(g, x + 10, y + 12, u - 30, Math.floor((v - 14) / 17), 17, i * 11, 3.4);
        if (across) { x += a / 2; a /= 2; } else { y += b / 2; b /= 2; }
      }
    },
    kitty: Object.assign((g, w, h) => { // fastfetch in it, as in projects/markdots-kitty.webp
      frame(g, 3, 11, w - 6, h - 14);
      DRAW.arch(g, w, h, 52, 60, 3.3);
      for (const [y, rows, n] of [[22, 5, 3], [68, 4, 21]]) { g.fillRect(104, y - 4, 1.4, rows * 8 + 6); text(g, 110, y, 26, rows, 8, n); for (let i = 0; i < rows; i++) pill(g, 142, y + i * 8, 30 + chance(i + n + 60) * 62, 2.4, 1.2); }
      DRAW.arch(g, w, h, 21, 130, 0.85); say(g, '~ >', 37, 131, 19); g.fillRect(78, 121, 9, 18);
    }, { file: 'archlinux', hues: () => swatches(0.43, 0.68, 0.022, 0.036, 0.032) }),
    zsh(g, w, h) { // a shell: with every turn it is three times as big, and has its chambers in between
      const R = h * 0.64, spot = (a, q = 1) => { const r = R * 3 ** (a / TAU) * mix(1 / 3, 1, q); return [w / 2 - R * 0.2 + Math.cos(a - 0.35) * r, h / 2 - R * 0.13 - Math.sin(a - 0.35) * r]; };
      const curve = (points) => { g.beginPath(); points.forEach((q) => g.lineTo(...q)); g.stroke(); };
      g.lineWidth = 3;
      curve(list(100, (i) => spot(-i / 99 * 2.6 * TAU)));
      for (let i = 0; i < 17; i++) curve(list(9, (n) => spot(-TAU * (i ? 0.33 + i * 0.062 : 0) - (i ? 0.34 : 0.2) * Math.sin(n / 8 * TAU / 2), n / 8)));
    },
    fish(g, w, h) { // the one of the first screen (things.js), from the side
      const k = w * 0.4, at = (x, y) => [w * 0.52 + x * k, h * 0.54 - y * k], tall = (x) => { const q = Math.min(1, (0.86 - x) / 1.42); return 0.045 * q + 0.3 * Math.sin(Math.PI * q ** 0.72) ** 0.85; };
      const curve = (points) => { g.beginPath(); points.forEach((q) => g.lineTo(...at(...q))); g.stroke(); };
      g.lineWidth = 3.2;
      for (const s of [1, -1]) { curve(list(41, (i) => { const x = mix(-0.56, 0.86, i / 40); return [x, s * tall(x)]; })); curve([[-0.56, s * 0.045], [-0.94, s * 0.36], [-0.8, 0]]); }
      curve(list(21, (i) => { const q = i / 20, x = mix(-0.3, 0.42, q); return [x - 0.08 * Math.sin(Math.PI * q), tall(x) + 0.17 * Math.sin(Math.PI * q ** 0.6) ** 0.8]; })); // on its back
      curve(list(11, (i) => { const y = mix(-0.17, 0.17, i / 10); return [0.47 - 0.07 * Math.cos(y * 9), y]; })); curve([[0.3, -0.05], [0.06, -0.17], [0.1, 0.02], [0.3, -0.05]]);
      g.beginPath(); g.arc(...at(0.64, 0.055), 4, 0, 7); g.fill();
    },
    waybar: Object.assign((g, w, h) => {
      const y = h * 0.36, tall = h * 0.28, mid = y + tall / 2, r = tall / 2;
      frame(g, 4, y, 78, tall, r); frame(g, 90, y, 76, tall, r); frame(g, 174, y, 78, tall, r);
      DRAW.arch(g, w, h, 23, mid, 0.95); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(43 + i * 12, mid, i ? 2.4 : 4, 0, 7); g.fill(); }
      say(g, UK.format(Date.now()), 98, mid + 1, 20);
      g.fillRect(187, mid - 3.5, 4, 7); g.beginPath(); g.moveTo(191, mid - 3.5); g.lineTo(197, mid - 8); g.lineTo(197, mid + 8); g.lineTo(191, mid + 3.5); g.fill(); g.beginPath(); g.arc(197, mid, 7, -0.8, 0.8); g.stroke(); // sound
      frame(g, 213, mid - 6, 22, 12, 3); g.fillRect(216, mid - 3, 13, 6); g.fillRect(236.5, mid - 2.5, 2, 5); // battery
    }, { file: 'archlinux', hues: null }),
    wofi(g, w, h) { // as in projects/markdots-wofi.webp
      const x = w * 0.2, a = w * 0.6;
      frame(g, x, h * 0.1, a, h * 0.86, 5); frame(g, x + 7, h * 0.1 + 7, a - 14, 17, 3);
      g.beginPath(); g.arc(x + 17, h * 0.1 + 14.5, 3.6, 0, 7); g.moveTo(x + 19.8, h * 0.1 + 17.3); g.lineTo(x + 22.5, h * 0.1 + 20); g.stroke();
      [62, 24, 28, 36, 36, 76].forEach((long, i) => { const y = h * 0.1 + 40 + i * 16.5; g.beginPath(); g.arc(x + 17, y, 4.6, 0, 7); if (i % 2) g.stroke(); else g.fill(); pill(g, x + 30, y - 2, long, 4, 2); if (!i) frame(g, x + 7, y - 8, a - 14, 16, 2); });
    },
    mako: Object.assign((g, w, h) => { // a notification
      const x = w * 0.42, y = h * 0.12, a = w * 0.55, b = h * 0.34;
      frame(g, x, y, a, b, 6);
      g.beginPath(); g.arc(x + 21, y + b / 2, 11, 0, 7); g.stroke(); g.fillRect(x + 19.6, y + b / 2 - 1.5, 3, 7.5); g.fillRect(x + 19.6, y + b / 2 - 6, 3, 3);
      pill(g, x + 42, y + b / 2 - 11, 46, 5, 2.5); pill(g, x + 42, y + b / 2, 84, 2.6, 1.3); pill(g, x + 42, y + b / 2 + 8, 62, 2.6, 1.3);
    }, { many: 900 }),
    pywal16: Object.assign((g, w, h) => { for (let i = 0; i < 16; i++) frame(g, w * (0.05 + (i % 8) * 0.1145), h * (0.29 + (i >> 3) * 0.22), w * 0.0985, h * 0.17, 3); }, { hues: () => swatches(0.062, 0.31, 0.074, 0.13, 0.1145, 2, 0.22) }),
  };
  const AIRDRAW = {
    plasma(g, w, h) { // its panel, and a window
      frame(g, 0.03 * w, 0.875 * h, 0.94 * w, 0.095 * h, 5);
      disc(g, 0.062 * w, 0.922 * h, 3.2, 0, 1); for (let i = 0; i < 4; i++) pill(g, (0.105 + i * 0.045) * w, 0.9 * h, 7, 6.4, 1.6); pill(g, 0.86 * w, 0.905 * h, 0.09 * w, 5, 1.6);
      frame(g, 0.17 * w, 0.08 * h, 0.66 * w, 0.68 * h); g.fillRect(0.17 * w, 0.17 * h, 0.66 * w, 1.2);
      for (let i = 0; i < 3; i++) disc(g, (0.8 - i * 0.032) * w, 0.125 * h, 2.1, 0, 1);
      text(g, 0.2 * w, 0.225 * h, 0.54 * w, 8, 0.062 * h, 70);
    },
    gentoo: logo('gentoo'), openbsd: logo('openbsd', 0.94), kde: logo('kde'), vxwm,
    doas(g, w, h) { say(g, 'sudo', w * 0.3, h * 0.3, 38); g.fillRect(w * 0.27, h * 0.3 - 1.5, w * 0.42, 3.4); say(g, 'doas', w * 0.18, h * 0.68, 62); },
    hours(g, w, h) { // three of twelve
      const x = w / 2, y = h / 2, r = h * 0.42;
      g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
      g.globalAlpha = 0.45; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r * 0.8, -TAU / 4, 0); g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.moveTo(x, y - r * 0.8); g.lineTo(x, y); g.lineTo(x + r * 0.62, y); g.stroke();
      for (let i = 0; i < 12; i++) if (i > 3) { const a = i / 12 * TAU; g.beginPath(); g.arc(x + Math.sin(a) * r * 0.84, y - Math.cos(a) * r * 0.84, 1.8, 0, 7); g.fill(); }
    },
  };
  const PRODRAW = {
    macos(g, w, h) { // its menu bar, two windows and the dock
      PRODRAW.apple(g, w, h, 12, 9, 0.5); for (const [x, a] of [[24, 20], [49, 13], [67, 15], [87, 13]]) pill(g, x, 7.5, a, 3, 1.5); pill(g, w - 52, 7.5, 13, 3, 1.5); say(g, UK.format(Date.now()), w - 32, 9.5, 10);
      g.fillRect(3, 18, w - 6, 1.1);
      frame(g, 16, 30, 134, 92, 6); for (let i = 0; i < 3; i++) disc(g, 25 + i * 8, 38, 2.2, 0, 1);
      say(g, '~ >', 25, 53, 13); pill(g, 53, 51.5, 34, 3.2, 1.6); text(g, 25, 64, 108, 6, 9, 210);
      frame(g, 162, 40, 80, 72, 6); for (let i = 0; i < 3; i++) disc(g, 171 + i * 8, 48, 2.2, 0, 1); text(g, 171, 60, 58, 5, 9.5, 230);
      frame(g, 55, 136, 146, 22, 7); for (let i = 0; i < 8; i++) { rrect(g, 61 + i * 17, 140.5, 13, 13, 4); if (i % 3 === 1) g.stroke(); else g.fill(); }
    },
    apple: logo('apple'),
    spaces(g, w, h) { // Ctrl and a number: one desktop after the other
      [1, 2, 3].forEach((n, i) => { const x = 8 + i * 83, on = n === 2; g.lineWidth = on ? 3.4 : 1.4; frame(g, x, 30, 74, 48, 5); if (on) g.fillRect(x + 7, 37, 60, 34); g.lineWidth = 1.6; frame(g, x + 24, 96, 26, 26, 5); g.save(); if (on) { g.globalCompositeOperation = 'source-over'; rrect(g, x + 24, 96, 26, 26, 5); g.fill(); g.globalCompositeOperation = 'destination-out'; } say(g, String(n), x + 31.5, 110, 20); g.restore(); });
      frame(g, 91, 132, 74, 24, 5); say(g, 'ctrl', 106, 145, 18);
    },
    kitty: Object.assign((g, w, h) => { // the same terminal as on the main laptop, with fish in it
      frame(g, 3, 8, w - 6, h - 12);
      PRODRAW.apple(g, w, h, 54, 58, 3); for (let i = 0; i < 8; i++) { pill(g, 106, 28 + i * 9, 26, 2.6, 1.3); pill(g, 140, 28 + i * 9, 34 + chance(i + 320) * 58, 2.6, 1.3); }
      say(g, '~ >', 22, 129, 21); g.fillRect(66, 118, 10, 20);
    }, { file: 'apple' }),
    fish: DRAW.fish,
    brew(g, w, h) { frame(g, 3, 8, w - 6, h - 12); say(g, '~ > brew', 20, 38, 33); say(g, 'install', 95, 74, 33); text(g, 20, 104, 190, 5, 11, 260, 3); },
    forklift(g, w, h) { // two folders side by side, and something on its way from one to the other
      frame(g, 3, 8, w - 6, h - 12, 6); g.fillRect(4, 28, w - 8, 1.2); g.fillRect(w / 2 - 0.7, 28, 1.4, h - 34); for (let i = 0; i < 3; i++) disc(g, 13 + i * 9, 18, 2.4, 0, 1);
      for (const [x, n, rows] of [[14, 340, 7], [w / 2 + 12, 360, 5]]) for (let i = 0; i < rows; i++) { const y = 43 + i * 16; if (i < 3) { pill(g, x, y - 5, 6, 3, 1); pill(g, x, y - 3.4, 13, 8.4, 1.6); } else frame(g, x + 1.5, y - 5, 9, 10, 1); pill(g, x + 21, y - 1.4, 32 + chance(i + n) * 48, 2.8, 1.4); }
      g.lineWidth = 3.2; g.beginPath(); g.moveTo(w / 2 - 22, 139); g.lineTo(w / 2 + 30, 139); g.moveTo(w / 2 + 19, 130); g.lineTo(w / 2 + 30, 139); g.lineTo(w / 2 + 19, 148); g.stroke();
    },
    theme(g, w, h) { say(g, 'kitty.conf', w * 0.05, h * 0.16, 24); for (let i = 0; i < 16; i++) { const x = w * (0.05 + (i % 8) * 0.1145), y = h * (0.33 + (i >> 3) * 0.24); rrect(g, x, y, w * 0.0985, h * 0.19, 3); if (chance(i + 400) < 0.55) g.fill(); else g.stroke(); } },
  };
  const NOTES = { ...Object.fromEntries(['apple', 'ollama', 'python'].map((n) => [n, logo(n, 0.98)])) }; // over the Mac Studio
  const SIGNS = {
    ...Object.fromEntries(['debian', 'docker', 'portainer', 'nextcloud', 'vaultwarden', 'nginxproxymanager', 'cloudflare', 'ntfy'].map((n) => [n, logo(n, 0.98)])),
    mail(g, w, h) { g.lineWidth = 7; frame(g, w * 0.08, h * 0.22, w * 0.84, h * 0.56, 12); g.beginPath(); g.moveTo(w * 0.1, h * 0.26); g.lineTo(w * 0.5, h * 0.56); g.lineTo(w * 0.9, h * 0.26); g.stroke(); },
  };
  const FILES = [...new Set([DRAW, AIRDRAW, PRODRAW, NOTES, SIGNS].flatMap((all) => Object.values(all).map((d) => d.file)).filter(Boolean))];
  let fetched = false;
  const pick = (all, names, usual) => names.find((n) => all[n] && (!all[n].file || outlines[all[n].file])) || usual;

  const walks = list(PIPES, (n) => { // where the pipes go: from cell to cell, now and then round a corner
    let x = 3 + n * 4, y = 11, d = n;
    return list(4000, (i) => {
      const turns = chance(i * 7 + n * 1e5), fits = (d) => { const u = x + [1, 0, -1, 0][d % 4], v = y + [0, 1, 0, -1][d % 4]; return u >= 0 && u < 20 && v >= 0 && v < 24; };
      if (turns < 0.2) d += turns < 0.1 ? 1 : 3;
      while (!fits(d)) d += turns < 0.5 ? 1 : 3;
      x += [1, 0, -1, 0][d % 4]; y += [0, 1, 0, -1][d % 4];
      return [x, y];
    });
  });
  let minute = '', later = 0;
  function live(t, still) { // what goes on in the three windows
    const time = UK.format(Date.now());
    if (time !== minute) { minute = time; paint(inks, clock(time), FRAMES); anew(inks); }
    if (tick % 3 === 0 || still) { // as often as a terminal draws it
      const blobs = list(6, (b) => [[0.13, 0.3, 0.5, 0.68, 0.86, 0.6][b] + 0.05 * Math.sin(t * 0.21 + b * 2), 0.5 + 0.42 * Math.sin(t * [0.23, 0.31, 0.19, 0.27, 0.36, 0.15][b] + b * 1.7), [0.2, 0.15, 0.23, 0.14, 0.2, 0.17][b] ** 2]);
      for (let j = 0; j < lava.many; j++) {
        const x = (j % CELLS[0] + 0.5) / CELLS[0], y = (Math.floor(j / CELLS[0]) + 0.5) / CELLS[1];
        let f = 0;
        for (let b = 0; b < 6; b++) { const q = blobs[b], u = (x - q[0]) * 1.7, v = y - q[1]; f += q[2] / (u * u + v * v + 1e-4); }
        if (f > 1.1) show(lava, j, 0.02 + x * 0.464, 0.55 + y * 0.42); else gone[lava.from + j] = 1;
      }
      anew(lava);
    }
    pipes.forEach((to, n) => {
      for (let j = 0; j < to.many; j++) {
        const s = ((still ? 80 : t * 5 + 1.5) + 300 - j / to.many * 90) % 3999, i = Math.floor(s), a = walks[n][i], b = walks[n][i + 1];
        show(to, j, 0.521 + mix(a[0], b[0], s - i) * 0.0236, 0.095 + mix(a[1], b[1], s - i) * 0.0376);
      }
    });
    anew(...pipes);
  }

  /* ------------------------------------------------------------------
     Where they stand, and who is in front
     ------------------------------------------------------------------ */
  const WHOSE = { 'main-laptop': 0, 'macbook-air': 1, 'gaming-pc': 2, 'home-server': 3, disk: 3, 'macbook-pro': 4, 'mac-studio': 5 };
  let home = [], best = [], lasts = [1, 1, 1, 1, 1, 1], boards = [], eye = [0, 0, 9], aside = 0, fitted = null; // home, best: on its shelf and on the desk. Each is x, y, z, how big, turned round, tipped forwards, how far the lid is open
  const TIP = 0.24, MID = -0.3, BY = 0.2;
  // over: the shelves are over the desk, with `more` room than they need, or else behind it. hang: how far the upper one leans forward
  function stand(over, more, hang) {
    const either = (a, b) => (over ? a : b), low = either(0.04 + 0.12 * more, -0.5), high = either(1.12 + 0.24 * more, 0.62), y = either(-1.24, -0.6), back = either(-0.35, -0.78), s = either(1.68, 1.32);
    home = [[0, y, -0.86, 1.25, 0.06, 0, 0], [either(-0.74, -0.94), low + 0.07, back + 0.03, either(0.76, 0.66), 0.3, 0, AJAR], [either(0.88, 0.98), low + 0.03, back - 0.01, 0.9, -0.06, 0, 0], [either(-0.44, -0.52), high + 0.03, -0.36, either(0.74, 0.6), 0, hang, 0],
      [either(0.62, 0.22), high + 0.04, -0.36, either(0.8, 0.62), 0, hang, 0], [either(0.2, 0.88), either(low, high) + 0.02, either(back + 0.02, -0.36), either(0.74, 0.6), either(-0.05, 0), either(0, hang), 0]];
    best = [[0, y, 0.34, s, 0, 0, 1], [0, y, 0.34, s, 0.05, 0, 1], [0.04, y - 0.05, 0.2, either(1.4, 1.12), 0.1, 0, 0], [0.22, y + 0.12, 0.3, either(1.3, 1.08), 0.06, 0.5, 0], [0, y, 0.34, either(1.64, 1.28), 0.05, 0, 1], [0.02, y - 0.05, 0.3, either(1.5, 1.2), 0.3, 0, 0]];
    boards = [low, high, y - 0.08, 0, hang, back];
  }
  const M = ([x, y, z, s, a, tip]) => [...mul(rx(tip), ry(a)).map((v) => v * s), x + aside, y, z]; // a part: its three axes, and where its 0, 0, 0 is
  const on = (a, m, [x, y, z]) => [...mul(a.slice(0, 9), m), ...[0, 1, 2].map((i) => a[i] * x + a[3 + i] * y + a[6 + i] * z + a[9 + i])]; // one on another
  // way: how far each is on its way to the desk. c, s and d, e: how far the fans and the disk have turned; seek: the disk's arm
  const parts = (way, [c, s, d, e, seek] = [1, 0, 1, 0, 0.4]) => {
    const poses = home.map((a, i) => a.map((v, j) => mix(v, best[i][j], way[i]))), fan = [c, s, 0, -s, c, 0, 0, 0, 1];
    const [envy, air, tower, omen, pro, studio] = poses.map(M), open = (p) => LEAN(p[6]), box = on(omen, STILL, [-0.76, 0, 0]), [low, high, desk, x, hang, back] = boards;
    return [
      envy, on(envy, open(poses[0]), [0, 0.004, -0.365]), air, on(air, open(poses[1]), [0, 0.004, -0.345]),
      tower, on(tower, fan, [0, 0.74, 0.335]), on(tower, mul(fan, rz(0.3)), [0, 0.3, 0.335]),
      omen, box, on(box, [d, 0, -e, 0, 1, 0, e, 0, d], [0, 0.1, -0.055]), on(box, ry(seek), [0.105, 0.1, 0.175]), on(omen, rx(-poses[3][5]), [0, 0.6, -0.3]),
      pro, on(pro, open(poses[4]), [0, 0.004, -0.385]), studio, on(studio, ry(-poses[5][4]), [0, 0.68, -0.1]),
      M([0, low, back, 1, 0, 0]), M([x, high, -0.36, 1, 0, hang]), M([0, desk, 0, 1, 0, 0]), M(home[1]), M(home[2]), M(home[3]), M(home[4]), M(home[5]),
    ].flat();
  };

  // for each face, the five planes round what it hides from the eye, as four numbers each: outside of one is outside of all
  const planes = new Float64Array(faces.length * 20), fronts = [];
  const NONE = [0, 0, 0, 0, 0, 0], ALL = [1, 1, 1, 1, 1, 1];
  const placed = (m, { p, c, u, v }) => [[c, 1], [u, 0], [v, 0]].map(([[x, y, z], o]) => [0, 1, 2].map((k) => m[p * 12 + k] * x + m[p * 12 + 3 + k] * y + m[p * 12 + 6 + k] * z + o * m[p * 12 + 9 + k]));
  const corners = (m, only = faces) => only.map((f) => { const [c, u, v] = placed(m, f); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => c.map((x, k) => x + u[k] * p + v[k] * q)); });
  function look(m, from) {
    fronts.length = 0;
    faces.forEach((f, i) => {
      const [c, u, v] = placed(m, f), e = c.map((x, k) => x - from[k]), n = cross(u, v), faces = along(n, e) < 0;
      if (f.p === SIGN || f.p === NOTE || (f.box && !faces)) return; // on the far side of its box
      const a = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, q]) => e.map((x, k) => x + u[k] * p + v[k] * q)), sides = a.map((p, k) => cross(p, a[(k + 1) % 4])), s = Math.sign(along(sides[0], e));
      sides.forEach((q, k) => { const l = s / Math.hypot(...q); planes.set([q[0] * l, q[1] * l, q[2] * l, along(q, from) * l], i * 20 + k * 4); });
      const l = (faces ? -1 : 1) / Math.hypot(...n);
      planes.set([n[0] * l, n[1] * l, n[2] * l, along(n, c) * l + 0.008], i * 20 + 16);
      fronts.push({ k: i * 20, of: OF[f.p] });
    });
  }
  const past = (k, x, y, z) => planes[k] * x + planes[k + 1] * y + planes[k + 2] * z > planes[k + 3];
  const hidden = (list, x, y, z) => { for (let i = 0; i < list.length; i++) { const k = list[i]; if (past(k + 16, x, y, z) && past(k, x, y, z) && past(k + 4, x, y, z) && past(k + 8, x, y, z) && past(k + 12, x, y, z)) return true; } return false; };

  // The dots hang on springs and come after. One that is further behind than 0.7 is put where it belongs (group 5), so
  // nothing may go faster than 2.3 a second: that says how long each of them takes to the desk
  const time = () => {
    let was = null;
    lasts = NONE;
    for (let k = 0; k <= 8; k++) { const now = corners(parts(ALL.map(() => k / 8))); if (was) lasts = lasts.map((v, i) => Math.max(v, ...faces.flatMap((f, j) => (OF[f.p] === i ? now[j].map((c, n) => Math.hypot(...c.map((x, m) => x - was[j][n][m]))) : [])).map((far) => far * 8 / 2.15))); was = now; }
  };

  let front = 0, since = 0, last = -9, spin = 0, spun = 0, whirl = 0, whirled = 0, tick = 0, flew = [];
  const fresh = new Set(), anew = (...pools) => { for (const { from } of pools) fresh.add(from); }; // the pictures with something new in them
  const go = [1, 0, 0, 0, 0, 0], at = [1, 0, 0, 0, 0, 0], pace = [0, 0, 0, 0, 0, 0]; // how far each is on its way to the desk: where its dots are told to go, where they are, and how fast they go

  return {
    '/devices/': {
      make() {
        if (!best.length) stand(true, 0, 0);
        const stage = parts(ALL); // the dots of a clump lie as they have to when it is in front
        const air = 0.1, count = (f) => sets.reduce((sum, set) => sum + f(set), 0), ghosts = DOTS > 1e5 ? 41 : 0, share = count((q) => q.many * q.per * (q.names?.length || 1)) / (DOTS * (1 - air) - count((q) => (q.ghost ? q.many * ghosts : 0)));
        return build(sets.flatMap(({ name, names = [name], from, many, per, colour, bright, size, soft, ink, ghost, n = 0 }) => names.map((name) => [many * (ghost ? ghosts * share : per), () => {
          const i = from + (ghost ? Math.floor(n++ / 41) % many : upTo(many)), j = i * 3, m = P[i] * 12, r = () => rnd() * 2 - 1, u = r(), a = H[j] * u + r() * soft[0], b = H[j + 1] * u + r() * soft[1], c = H[j + 2] * u + r() * soft[2];
          part(name);
          dot(stage[m] * a + stage[m + 3] * b + stage[m + 6] * c, stage[m + 1] * a + stage[m + 4] * b + stage[m + 7] * c, stage[m + 2] * a + stage[m + 5] * b + stage[m + 8] * c, colour, bright, size, 5 + 10 * i, -1 - ink);
        }])), air);
      },
      step(dt, still, t) {
        const names = lit() || [], who = names.map((n) => WHOSE[n]).find((n) => n !== undefined), first = still || t - last > 0.3;
        last = t;
        if (!fetched) { fetched = true; FILES.forEach((f) => Promise.resolve(outline(f)).then(() => window.Dust.settle(), () => {})); } // the logos, once there is something to look at
        if (who !== undefined) { front = who; since = 0; } else if ((since += dt) > 0.35 || first) front = 0;
        go.forEach((_, i) => {
          const to = i === front ? 1 : 0;
          if (first) { go[i] = at[i] = to; pace[i] = 0; return; }
          go[i] += clamp(to - go[i], -dt / lasts[i], dt / lasts[i]);
          pace[i] += ((go[i] - at[i]) * 34 - pace[i] * 10.2) * dt; // the springs of dust.js
          at[i] += pace[i] * dt;
        });
        const flies = at.map((v, i) => Math.abs(go[i] - v) > 0.006 || Math.abs(pace[i]) > 0.06 || (go[i] !== 1 && go[i] !== 0)), quick = front === 2 && at[2] > 0.95;
        spin += ((quick ? 6 : 1.4) - spin) * (first ? 1 : 1 - Math.exp(-dt * (quick ? 2 : 9)));
        whirl += ((flies[3] ? 1 : names.length === 1 && names[0] === 'disk' ? 8 : 3) - whirl) * (first ? 1 : 1 - Math.exp(-dt * 9));
        if (!still) { spun += spin * dt; whirled += whirl * dt; }
        const arm = still ? 0.4 : 0.25 + 0.42 * chance(Math.floor(t * (whirl > 5 ? 5 : 1.7))); // from one place on it to another
        const turned = (when) => { const a = -(spun + spin * (when - t)), b = whirled + whirl * (when - t); return [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b), arm]; };
        const m = parts(go, ahead(turned, t, still || first)), now = parts(at, turned(t));

        // the screens
        const want = front === 0 && at[0] > 0.93 ? pick(DRAW, names, 'desk') : 'off', sees = pick(AIRDRAW, front === 1 ? names : [], 'plasma'), [board, all, usual] = front === 4 && at[4] > 0.9 ? [RETINA, PRODRAW, 'macos'] : front === 3 && at[3] > 0.8 ? [OVER, SIGNS, 'off'] : front === 5 && at[5] > 0.8 ? [ABOVE, NOTES, 'off'] : [shared.on, {}, 'off'], shows = pick(all, names, usual);
        if (want !== inks.shows) {
          inks.shows = want; anew(...ALLOF);
          for (const p of ALLOF) off(p);
          if (want === 'desk') { paint(inks, desktop, 0, FRAMES); minute = ''; waybar(); } else if (want !== 'off') { paint(inks, DRAW[want], 0, DRAW[want].many); if (DRAW[want].hues) DRAW[want].hues(); else if (DRAW[want].hues === undefined && /wofi|mako/.test(want)) waybar(); }
        }
        if (want === 'desk') live(t, still);
        if (still) { clearTimeout(later); later = setTimeout(() => window.Dust.settle(), 60200 - Date.now() % 6e4); } // nothing moves, but the clock is right
        if (sees !== glass.shows) { glass.shows = sees; anew(glass); paint(glass, AIRDRAW[sees]); }
        if (shows !== shared.shows || board !== shared.on) {
          Object.assign(shared, { shows, on: board }); Object.assign(SHARED, { p: board.p, mid: [0, board.y, 0] }); anew(shared);
          if (shows === 'off') off(shared); else paint(shared, all[shows]);
        }
        if (!crest.shows && outlines.apple) { crest.shows = 'apple'; anew(crest); paint(crest, (g, w, h) => { g.translate(w, 0); g.scale(-1, 1); PRODRAW.apple(g, w, h, w / 2, h / 2, h / 25); }); } // on the back of the lid, so you see it while it is shut

        // and every clump to its place, or out of sight. What sets out is hidden by itself alone, and stays as it is until it
        // is there: a piece that came back on the way would be ahead of the others. Only the main laptop, which doesn't go
        // far, shows its keys as it opens, and goes behind the one that comes. What stands still gets its turn in one frame of three
        const v = seen() || STILL, from = [0, 1, 2].map((k) => v[k * 3] * eye[0] + v[k * 3 + 1] * eye[1] + v[k * 3 + 2] * eye[2]);
        gone[LAMP] = !still && !flies[3] && chance(Math.floor(t * 11)) < 0.2 ? 1 : 0;
        look(now, from);
        tick++;
        sets.forEach(({ p, from: a, many, mid, far }, n) => {
          const flying = flies[OF[p]];
          const moves = flying || TURNS.includes(p), keeps = flying && flew[OF[p]] && OF[p] && !fresh.has(a);
          if (!first && !moves && !fresh.has(a) && (n + tick) % 3) return;
          const q = p * 12, [c0, c1, c2] = [0, 1, 2].map((k) => now[q + k] * mid[0] + now[q + 3 + k] * mid[1] + now[q + 6 + k] * mid[2] + now[q + 9 + k]), r = far * Math.hypot(now[q], now[q + 1], now[q + 2]);
          const near = keeps ? [] : fronts.filter(({ k: s, of }) => { if (flying && of !== OF[p] && (OF[p] || !front)) return false; for (let k = s; k < s + 20; k += 4) if (planes[k] * c0 + planes[k + 1] * c1 + planes[k + 2] * c2 < planes[k + 3] - r) return false; return true; }).map((s) => s.k);
          const [m0, m1, m2, m3, m4, m5, m6, m7, m8, m9, m10, m11] = m.slice(q, q + 12), [n0, n1, n2, n3, n4, n5, n6, n7, n8, n9, n10, n11] = now.slice(q, q + 12);
          for (let i = a; i < a + many; i++) {
            const x = lx[i], y = ly[i], z = lz[i], a = n0 * x + n3 * y + n6 * z + n9, b = n1 * x + n4 * y + n7 * z + n10, c = n2 * x + n5 * y + n8 * z + n11;
            if (gone[i] || (keeps ? Y[i] === -AWAY : near.length && hidden(near, a, b, c))) { X[i] = Z[i] = 0; Y[i] = -AWAY; } else if (moves) { X[i] = m0 * x + m3 * y + m6 * z + m9; Y[i] = m1 * x + m4 * y + m7 * z + m10; Z[i] = m2 * x + m5 * y + m8 * z + m11; } else { X[i] = a; Y[i] = b; Z[i] = c; }
          }
        });
        fresh.clear();
        flew = flies;
        send(N);
      },
      // As big as fits, seen from where the eye is: what is near the edges is nearer or farther than the middle
      reach(r) {
        const strip = document.documentElement.classList.contains('brought'), phone = !document.documentElement.classList.contains('desk'), who = strip ? WHOSE[lit()?.[0]] : undefined, key = [r.w, r.h, strip, who].join(); // there is room for one in the strip a phone gets
        if (fitted?.key !== key) { // on a phone the shape scrolls with the page, and shouldn't grow or shrink meanwhile
          const tall = (r.h - 0.1) / (r.w - 0.16) * 2.4, over = tall > 2.1, more = clamp((tall - 2.9) / 1.1), high = over ? 0.95 : 0.62;
          let s = 0.4, up = 0;
          aside = 0;
          for (let n = 0; n < 7; n++) {
            const y = r.y + up, low = phone ? Math.atan(y / 3.2) : 0;
            // over eye level a shelf is seen from below, and what lies on it is a line: it leans forward so far that you look down on it
            stand(over, more, clamp(0.27 - Math.atan2((Math.sin(TIP) * 3.2 - Math.cos(TIP) * y) / s - high, (Math.cos(TIP) * 3.2 + Math.sin(TIP) * y) / s), 0, 0.4));
            const ends = who !== undefined ? corners(parts(ALL), faces.filter((f) => OF[f.p] === who)).flat() : [ALL, NONE].flatMap((way) => corners(parts(way))).flat();
            let [x0, x1, y0, y1] = [9, -9, 9, -9];
            for (const a of [MID - BY, MID, MID + BY]) {
              const v = mul(rx(low + TIP), ry(a));
              for (const p of ends) { const f = 3.2 / (3.2 - along([v[2], v[5], v[8]], p) * s), x = (along([v[0], v[3], v[6]], p) * s + r.x) * f, q = (along([v[1], v[4], v[7]], p) * s + y) * f; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, q); y1 = Math.max(y1, q); }
            }
            s *= Math.min((r.w - 0.08) / (x1 - x0), (r.h - 0.06) / (y1 - y0));
            up += r.y + (phone ? 0 : clamp((r.h - 0.06 - y1 + y0) / 2, 0, 0.17)) - (y0 + y1) / 2; // where it can, it stands clear of the outline
            aside += (r.x - (x0 + x1) / 2) / s;
          }
          fitted = { key, s, up };
          time();
        }
        const { s, up } = fitted;
        eye = [-r.x / s, -(r.y + up) / s, 3.2 / s];
        return [1, 1 - up / s, 1 + up / s, s];
      },
      turn: sway(TIP, MID, BY, 0.2),
      push: 0.4,
    },
  };
});
