// dust/faces.js — the two shapes of /facial-sentiment/: a face the detector has found, and `cnn`, the network that
// says whether it is happy or sad. Loaded the first time one of them is asked for, like things.js.
//
// The face makes the face the page is talking about: a line with data-dust="surprised" lights it up and it is. The
// label only ever says one of the two words the network knows. The network is drawn from the table on the page.

window.Dust.more(({ build, dot, ball, circle, box, word, between, fuzz, side, upTo, part, rnd, mul, rx, ry, rz, sway, STILL, at, send, ahead, lit, pointer }) => {
  const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, limit = (v, k) => Math.max(-k, Math.min(k, v));
  // as big as fits: how far it goes to the sides, up and down. The room reaches a little way into a page's outline, for
  // shapes that get narrower towards the foot. These don't, so they end where it begins
  const fits = (across, up, down) => (r) => {
    const list = window.Desk?.reading && Desk.roomy() && document.querySelector('.doc-toc')?.getBoundingClientRect().top;
    const top = r.y + r.h / 2, foot = Math.max(top - r.h, list ? 1 - list / innerHeight * 2 : -9), size = Math.min((top - foot) / (up + down), (r.w - 0.16) / 2 / across);
    const low = ((top + foot) / 2 - r.y) / size + (down - up) / 2;
    return [across, -low, low, size];
  };
  const pause = () => new Promise((go) => setTimeout(go)); // what takes long is worked out a little at a time
  const smooth = (a, b, v) => { v = Math.max(0, Math.min(1, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

  /* ------------------------------------------------------------------
     A head, as a surface: how wide it is at a height, and how far it comes forward there
     ------------------------------------------------------------------ */
  const wide = (y) => (y > 0.08 ? 0.645 * Math.sqrt(Math.max(0, 1 - ((y - 0.08) / 0.84) ** 2.15)) : 0.645 * Math.max(0, 1 - ((0.08 - y) / 0.97) ** 3.1) ** 0.6 * (1 - 0.1 * smooth(0.15, 0.95, 0.08 - y)));
  const bump = (x, y, a, b, w, h) => Math.exp(-(((x - a) / w) ** 2) - ((y - b) / h) ** 2);
  function front(x, y) {
    const w = wide(y), k = Math.min(1, Math.abs(x) / (w || 1)), s = Math.abs(x), long = smooth(0.2, -0.17, y);
    return 0.64 * (1 - k ** 2.3) ** 0.55 * Math.min(1, w / 0.52) ** 0.75
      + (0.02 + 0.16 * long) * Math.exp(-((x / (0.05 + 0.03 * long)) ** 2)) * smooth(-0.25, -0.175, y) * smooth(0.34, 0.14, y) + 0.045 * bump(s, y, 0.075, -0.18, 0.036, 0.036) // the nose
      - 0.085 * bump(s, y, 0.24, 0.085, 0.14, 0.09) + 0.04 * bump(s, y, 0.2, 0.25, 0.22, 0.06) + 0.035 * bump(s, y, 0.36, -0.1, 0.15, 0.15) // sockets, brow, cheeks
      + 0.05 * bump(x, y, 0, -0.43, 0.18, 0.065) - 0.035 * bump(x, y, 0, -0.555, 0.17, 0.05) + 0.06 * bump(x, y, 0, -0.71, 0.16, 0.09); // lips and chin
  }
  // It is drawn as rings, cut a little aslant so that they bend over the nose and the brow. Each is worked out once:
  // x, y, z and how much light falls on it, all the way round
  const RINGS = 44, ROUND = 180, rings = [];
  function ring(n) {
    if (rings[n]) return rings[n];
    const r = (rings[n] = new Float32Array(ROUND * 4)), high = n / (RINGS - 1) * 1.86 - 0.945, slant = 0.24 * smooth(0.93, 0.72, high); // level on top of the head
    for (let c = 0; c < ROUND; c++) {
      const a = (c / ROUND - 0.5) * TAU, ahead = Math.cos(a) > 0;
      let x = 0, y = high, z = 0;
      for (let i = 0; i < 6; i++) { x = Math.sin(a) * wide(y); z = ahead ? front(x, y) : -0.62 * (-Math.cos(a)) ** 0.9 * Math.min(1, wide(y) / 0.5) ** 0.8; y = Math.max(-0.878, Math.min(0.916, mix(y, high - slant * (z - 0.1), 0.8))); }
      const e = 0.01, u = ahead ? front(x - e, y) - front(x + e, y) : 0, v = ahead ? front(x, y - e) - front(x, y + e) : 0;
      r.set([x, y, z - 0.08, Math.max(0, (u * -0.45 + v * 0.42 + 2 * e * 0.78) / Math.hypot(u, v, 2 * e))], c * 4);
    }
    return r;
  }
  // a point of it: ring n, at a (0 to 1) of the way round from the back, both of them may be in between
  function skin(n, a) {
    a = a % 1 * ROUND;
    const i = Math.min(RINGS - 2, Math.floor(n)), c = Math.floor(a), d = (c + 1) % ROUND, p = ring(i), q = ring(i + 1);
    return [0, 1, 2, 3].map((j) => mix(mix(p[c * 4 + j], p[d * 4 + j], a - c), mix(q[c * 4 + j], q[d * 4 + j], a - c), n - i));
  }

  /* ------------------------------------------------------------------
     What it can do with its face. curve: the corners of the mouth, open, across: how wide it is; the inner and the
     outer end of the brows; eyes: how far open; nod and tip: the head
     ------------------------------------------------------------------ */
  const MOODS = {
    happy: { curve: 0.1, open: 0, across: 0.25, inner: 0.012, outer: 0.012, eyes: 0.86, nod: -0.04, tip: 0 },
    sad: { curve: -0.095, open: 0, across: 0.19, inner: 0.062, outer: -0.035, eyes: 0.72, nod: 0.12, tip: 0 },
    neutral: { curve: 0, open: 0, across: 0.19, inner: 0, outer: 0, eyes: 1, nod: 0, tip: 0 },
    angry: { curve: -0.05, open: 0, across: 0.2, inner: -0.075, outer: 0.04, eyes: 0.62, nod: 0.1, tip: 0 },
    surprised: { curve: 0, open: 0.08, across: 0.08, inner: 0.085, outer: 0.075, eyes: 1.3, nod: -0.06, tip: 0 },
    tired: { curve: -0.022, open: 0, across: 0.17, inner: 0.005, outer: -0.03, eyes: 0.3, nod: 0.16, tip: 0.11 },
  };
  const LIP = 38, BROW = 14, LID = 10, SIDE = 18, EYE = [0.24, 0.085, 0.6], REST = MOODS.happy;
  // where clump i of the lines in its face is in a mood: two lips, two brows, two eyelids
  const LINES = (LIP + BROW + LID) * 2;
  function line(i, m) {
    if (i < LIP * 2) {
      const a = ((i % LIP) + 0.5) / LIP * Math.PI, u = -Math.cos(a), x = u * m.across, y = -0.43 + m.curve * (u * u * 1.5 - 0.55) + (i < LIP ? 1 : -1.25) * m.open * Math.sin(a);
      return [x, y, front(x, limit(y + 0.43, 0.07) - 0.43) - 0.055];
    }
    i -= LIP * 2;
    const brow = i < BROW * 2, n = brow ? BROW : LID, u = ((i % n) + 0.5) / n * 2 - 1, x = (i % (n * 2) < n ? -1 : 1) * (EYE[0] + u * (brow ? 0.125 : 0.076));
    const y = brow ? 0.275 - u * u * 0.03 + mix(m.inner, m.outer, (u + 1) / 2) : EYE[1] + 0.074 * m.eyes * Math.sqrt(1 - u * u * 0.85) + 0.008;
    return [x, y, front(x, y) - 0.055];
  }
  const RESTS = Array.from({ length: LINES }, (_, i) => line(i, REST));
  // and the box round it: its four sides, from its middle and half its width and height
  const edge = (i, [x, y, w, h]) => { const u = ((i % SIDE) + 0.5) / SIDE * 2 - 1, s = i % (SIDE * 2) < SIDE ? -1 : 1; return i < SIDE * 2 ? [x + u * w, y + s * h] : [x + s * w, y + u * h]; };
  const BOX = LINES, HAPPY = BOX + SIDE * 4, SAD = HAPPY + 1, AWAY = 30, FOUND = [0, -0.01, 0.77, 0.97];
  // the detector tries one window after another until there is a face in it
  const TRIES = [[-0.42, 0.45, 0.36, 0.45], [0.36, 0.5, 0.4, 0.5], [0.42, -0.4, 0.44, 0.55], [-0.3, -0.36, 0.52, 0.65], [0.1, 0.12, 0.62, 0.78]];
  const lids = (s) => [s > 0 && s < 0.3 ? 0.535 + 0.465 * Math.cos(s / 0.3 * TAU) : 1]; // a blink, s seconds after it began: how far they are open
  const look = { ...REST, at: [0, 0], box: [...FOUND], blink: 2, since: -1, M: STILL, E: STILL }; // as it is now. since: how long the detector has been looking
  const face = {
    needs: async () => { while (rings.length < RINGS) { ring(rings.length); if (rings.length % 8 === 0) await pause(); } },
    make() {
      const says = (s, w, i) => { const p = word(s, w, '800 200px "JetBrains Mono"', 0); return () => { const [x, y] = p(); part('label'); dot(-0.76 + w / 2 + x, 1.03 + p.h / 2 - p.foot + y + (i === SAD ? AWAY : 0), 0.3, 1, 1.35, 0.12, 5 + 10 * i); }; };
      const skinAt = (x) => part(x < -0.42 + fuzz() * 0.13 ? 'edge' : 'skin'); // the edge is what is left of it in bad light
      const shape = build([
        [50, () => { const [x, y, z, b] = skin(upTo(RINGS), rnd() < 0.8 ? between(0.25, 0.75) : between(0.75, 1.25)); skinAt(x); dot(x, y + fuzz() * 0.0035, z, 0.08 + y * 0.2 + b * 0.4, 0.16 + b * 1.3, 0.07, 1); }],
        [13, () => { const [x, y, z, b] = skin(rnd() * (RINGS - 1), between(0.24, 0.76)); skinAt(x); dot(x, y, z, 0.08 + y * 0.2 + b * 0.4, b * b * 0.95, 0, 1); }],
        [2.5, () => { const s = side(), a = between(-2.2, 1.3), k = rnd() < 0.6 ? 1 : 0.55; skinAt(s); dot(s * (0.655 + Math.cos(a) * 0.05 * k), 0.03 + Math.sin(a) * 0.15 * k, -0.06 - Math.cos(a) * 0.03, 0.4, 0.85, 0.06, 1); }], // ears
        [6, () => { const [x, y] = circle(Math.sqrt(rnd())); part('eyes'); dot(side() * EYE[0] + x * 0.052, EYE[1] + y * 0.07, EYE[2], 0.98, 1, 0.2, 2); }],
        [6.5, () => { const i = upTo(LIP * 2), [x, y, z] = RESTS[i], [u, v] = circle(Math.sqrt(rnd())); part('mouth'); dot(x + u * 0.011, y + v * 0.0125, z, 1, 0.85, 0.2, 8 + 10 * i); }],
        [5, () => { const i = LIP * 2 + upTo(BROW * 2), [x, y, z] = RESTS[i], [u, v] = circle(Math.sqrt(rnd())); part('brows'); dot(x + u * 0.012, y + v * 0.011, z, 0.85, 0.95, 0.18, 8 + 10 * i); }],
        [2, () => { const i = (LIP + BROW) * 2 + upTo(LID * 2), [x, y, z] = RESTS[i]; part('eyes'); dot(x + fuzz() * 0.011, y + fuzz() * 0.005, z, 0.7, 0.9, 0.1, 8 + 10 * i); }],
        [9, () => { const i = upTo(SIDE * 4), [x, y] = edge(i, FOUND), along = between(-1, 1) / SIDE, up = i < SIDE * 2; part('box'); dot(x + (up ? along * FOUND[2] : fuzz() * 0.005), y + (up ? fuzz() * 0.005 : along * FOUND[3]), 0.3, 0.7, 1.45, 0.2, 8 + 10 * (BOX + i)); }],
        [4.5, says('happy', 0.5, HAPPY)], [2.7, says('sad', 0.3, SAD)],
      ]);
      const { names } = shape, group = (name, ...parts) => { for (const p of parts) if (!names.has(p)) names.set(p, names.size + 1); names.set(name, parts.map((p) => names.get(p))); };
      for (const mood in MOODS) group(mood, 'skin', 'edge', 'eyes', 'brows', 'mouth', 'label');
      group('face', 'skin', 'edge', 'eyes', 'brows', 'mouth');
      group('dark', 'edge');
      return shape;
    },
    step(dt, still, t) {
      const names = lit() || [], mood = names.find((n) => MOODS[n]) || (Math.sin(t * 0.7 + 0.5) > 0 ? 'happy' : 'sad'), dark = names.includes('dark'), eased = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed));
      for (const k in REST) look[k] += (MOODS[mood][k] - look[k]) * eased(7);
      const p = pointer(), to = p ? [limit(p[0] * 0.3, 0.5), limit((p[1] - 0.1) * 0.3, 0.3)] : still ? [0, 0] : [Math.sin(t * 0.43) * 0.2, Math.sin(t * 0.31) * 0.08];
      for (let i = 0; i < 2; i++) look.at[i] += (to[i] - look.at[i]) * eased(4);
      if ((look.blink -= dt) < -0.35) look.blink = 1.8 + Math.random() * 3.5;
      const [yaw, up] = look.at, M = (look.M = mul(ry(yaw), mul(rx(look.nod - up), rz(-look.tip)))), put = ([x, y, z]) => [0, 1, 2].map((j) => M[j] * x + M[3 + j] * y + M[6 + j] * z);
      const [lid] = still ? [1] : ahead(lids, -look.blink), open = look.eyes * lid, ball = Math.min(1.08, look.eyes) * lid;
      look.E = mul(M, [1, 0, 0, 0, ball, 0, yaw * 0.05 / EYE[2], (EYE[1] * (1 - ball) + up * 0.05) / EYE[2], 1]);
      const now = { ...look, eyes: open };
      for (let i = 0; i < LINES; i++) { const a = RESTS[i], b = put(line(i, now)); at(i, b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
      // the detector: looks again when you point at it, and in the dark it finds nothing
      if (names.includes('box') || dark) look.since += dt; else look.since = -0.01;
      const seeks = !still && look.since >= 0 && (dark || look.since < TRIES.length * 0.17), rect = seeks ? TRIES[Math.floor(look.since / (dark ? 0.5 : 0.17)) % TRIES.length] : [yaw * 0.12, FOUND[1] + up * 0.1, FOUND[2], FOUND[3]];
      for (let i = 0; i < 4; i++) look.box[i] += (rect[i] - look.box[i]) * eased(seeks ? 22 : 9);
      for (let i = 0; i < SIDE * 4; i++) { const a = edge(i, FOUND), b = edge(i, look.box); at(BOX + i, b[0] - a[0], b[1] - a[1], 0); }
      // two classes, and whichever scores higher is shown: for the other faces it can't make up its mind
      const { curve } = MOODS[mood], score = look.curve * 9 + (Math.abs(curve) > 0.08 ? 0 : 0.45 * Math.sin(t * 2.4)), says = (i, on) => at(i, look.box[0], (on && !seeks && !dark ? look.box[1] - FOUND[1] : AWAY) - (i === SAD ? AWAY : 0), 0);
      says(HAPPY, score >= 0);
      says(SAD, score < 0);
      send(SAD + 1);
    },
    part: () => [look.M, look.E],
    solid: 1,
    push: 0.1,
    turn: sway(0, 0, 0.16, 0.3),
    reach: fits(0.86, 1.39, 1.16),
  };

  /* ------------------------------------------------------------------
     The network, from the table on the page: each layer as wide as its picture and as thick as its channels, to one scale.
     ------------------------------------------------------------------ */
  const LAYERS = [['input', 128, 3, 1.02], ['conv1', 64, 32, 0.6], ['conv2', 32, 64, 0.34], ['conv3', 16, 128, 0.09], ['conv4', 8, 256, -0.26]], PIXEL = 1.36 / 128, CHANNEL = 0.33 / 256, FLAT = -0.64, DENSE = -1.0, OUT = -1.28;
  // What the camera saw, 128 pixels square, and what is left of it after each layer: first its outlines, and then of
  // every four pixels the strongest
  let pictures = null, seeing = null;
  async function see() {
    const n = LAYERS[0][1], [, , W, H] = FOUND, seen = new Float32Array(n * n), deep = new Float32Array((n + 1) ** 2), h = (i, j) => deep[j * (n + 1) + i];
    const near = (x, y, i, end, far) => { for (; i < end; i++) if (Math.hypot(RESTS[i][0] - x, RESTS[i][1] - y) < far) return true; return false; };
    for (let j = 0; j <= n; j++) { for (let i = 0; i <= n; i++) deep[j * (n + 1) + i] = front((i / n * 2 - 1) * W, (1 - j / n * 2) * H); if (j % 12 === 11) await pause(); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n * 2 - 1) * W, y = (1 - (j + 0.5) / n * 2) * H;
      if (Math.abs(y) > 0.91 || Math.abs(x) >= wide(y)) continue;
      const u = (h(i, j) + h(i, j + 1) - h(i + 1, j) - h(i + 1, j + 1)) * n / 4 / W, v = (h(i, j + 1) + h(i + 1, j + 1) - h(i, j) - h(i + 1, j)) * n / 4 / H;
      const dark = Math.hypot((Math.abs(x) - EYE[0]) / 0.055, (y - EYE[1]) / 0.07) < 1 || (y < -0.25 && y > -0.6 && near(x, y, 0, LIP, 0.02)) || (y > 0.2 && y < 0.35 && near(x, y, LIP * 2, (LIP + BROW) * 2, 0.017)); // eyes, mouth and brows
      seen[j * n + i] = dark ? 1 : 0.1 + 0.55 * Math.max(0, (u * -0.45 + v * 0.42 + 0.78) / Math.hypot(u, v, 1)) ** 1.5;
    }
    const all = [seen];
    for (let m = n / 2; m >= 8; m /= 2) {
      const from = all[all.length - 1], w = m * 2, px = (x, y) => (x < 0 || y < 0 || x >= w || y >= w ? 0 : from[y * w + x]);
      const is = w < n ? px : (x, y) => Math.abs(px(x + 1, y) - px(x - 1, y)) + Math.abs(px(x, y + 1) - px(x, y - 1));
      all.push(Float32Array.from({ length: m * m }, (_, i) => { const x = i % m * 2, y = Math.floor(i / m) * 2; return Math.min(1, Math.max(is(x, y), is(x + 1, y), is(x, y + 1), is(x + 1, y + 1))); }));
    }
    pictures = all;
  }
  const BEADS = 80, ways = Array.from({ length: BEADS }, (_, i) => { const a = i * 2.4, r = Math.sqrt((i + 0.5) / BEADS) * 0.78; return [Math.cos(a) * r * 0.8, Math.sin(a) * r, Math.sin(i * 7.7), (i * 37 % BEADS) / BEADS * 0.5]; });
  let aside = 0; // how far from the middle of the window it stands
  const cnn = {
    needs: () => (seeing ||= see()),
    make() {
      if (!pictures) return build([], 1);
      const words = ['happy', 'sad'].map((w, i) => word(w, i ? 0.24 : 0.4, '800 200px "JetBrains Mono"', 0));
      return build([
        ...LAYERS.flatMap(([name, n, deep, y], l) => {
          const w = n * PIXEL, h = Math.max(0.012, deep * CHANNEL), pic = pictures[l], tone = 0.1 + l * 0.14;
          return [
            [[17, 9, 6, 4, 2.5][l], () => { let i, j, v, tries = 0; do { i = upTo(n); j = upTo(n); v = pic[j * n + i]; } while (rnd() > v && ++tries < 40); part(name); dot(((i + 0.08 + rnd() * 0.84) / n - 0.5) * w, y + h / 2, ((j + 0.08 + rnd() * 0.84) / n - 0.5) * w, tone + v * 0.35, 0.35 + v * 1.1, 0.06); }],
            [[3, 5, 5, 6, 6][l], () => { const p = box(w, h, w, 0.4); part(name); dot(p[0], y + p[1], p[2], tone, 0.55, 0.04); }],
          ];
        }),
        [3, () => { const l = upTo(4), a = LAYERS[l], b = LAYERS[l + 1], s = side(), q = side(), k = rnd(), w = mix(a[1], b[1], k) * PIXEL / 2; part(b[0]); dot(s * w + fuzz() * 0.002, mix(a[3] - a[2] * CHANNEL / 2, b[3] + b[2] * CHANNEL / 2, k), q * w, 0.3, 0.5); }],
        [4, () => { const k = rnd(), u = between(-1, 1); part('flat'); dot(mix(u * 0.03, u * 0.8, k * k), mix(-0.425, FLAT, k), fuzz() * 0.03 * (1 - k), 0.7, 0.4); }],
        [4, () => { part('flat'); dot(between(-0.8, 0.8), FLAT + fuzz() * 0.008, fuzz() * 0.008, 0.75, 1.3, 0.1); }],
        [26, () => { const k = rnd(), a = between(-0.8, 0.8), b = (upTo(32) / 31 * 2 - 1) * 0.34; part('dense'); dot(mix(a, b, k), mix(FLAT, DENSE, k), fuzz() * 0.003, 0.8, 0.5); }],
        [4, () => { part('dense'); dot(between(-0.34, 0.34), DENSE + fuzz() * 0.008, fuzz() * 0.008, 0.9, 1.3, 0.1); }],
        [3, () => { const k = rnd(), s = side(); part('out'); dot(mix(between(-0.34, 0.34), s * 0.2, k), mix(DENSE, OUT, k), 0, 0.95, 0.5); }],
        [3, () => { const s = side(), p = ball(s < 0 ? 0.045 : 0.03, 0.3); part('out'); dot(p[0] + s * 0.2, p[1] + OUT, p[2], 1, s < 0 ? 1.4 : 0.5, 0.12); }],
        [5, () => dot(...ball(0.013), 1, 1.5, 0.2, 5 + 10 * upTo(BEADS))],
        [4, () => { const i = rnd() < 0.7 ? 0 : 1, [x, y] = words[i](); part('out'); dot(x + (i ? 0.39 : -0.49), OUT + y, 0, 1, i ? 0.6 : 1.3, 0.1); }],
      ]);
    },
    // one frame after another goes through it: from a picture to a label
    step(dt, still, t) {
      const where = (b, s) => { // stop s of its way, 0 to 7
        const [u, v, k] = ways[b], [, n, deep, y] = LAYERS[s] || [];
        return s < 5 ? [u * n * PIXEL / 2, y + deep * CHANNEL / 2 + 0.01, v * n * PIXEL / 2] : s === 5 ? [(b / (BEADS - 1) * 2 - 1) * 0.8, FLAT, 0] : s === 6 ? [k * 0.34, DENSE, 0] : [-0.2, OUT, 0];
      };
      const spots = (s) => ways.flatMap((_, b) => { const k = Math.min(6.999, Math.max(0, (s % 5) / 0.36 - ways[b][3])), i = Math.floor(k), e = smooth(0, 1, k - i), p = where(b, i), q = where(b, i + 1); return p.map((v, j) => mix(v, q[j], e)); });
      const q = ahead(spots, still ? 1.6 : t, still);
      for (let b = 0; b < BEADS; b++) at(b, q[b * 3], q[b * 3 + 1], q[b * 3 + 2]);
      send(BEADS);
    },
    // that is where it is seen from, so its top, which is nearer, would lean out to the side it stands on
    turn: (t) => mul(rz(aside * 0.18), mul(rx(0.6), ry(Math.sin(t * 0.2) * 0.18 - aside * 0.24))),
    push: 0.06,
    reach: (r) => { aside = r.x; return fits(0.98, 1.37, 1.13)(r); },
  };
  return { '/facial-sentiment/': face, cnn };
});
