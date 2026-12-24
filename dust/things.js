// dust/things.js — what the lines of the first section turn the dust into: point at "studying Rust"
// and it is Rust's logo (that one is in marks.js), at the flag and it is the flag. dust.js says when,
// this file says how.
//
// It is loaded the first time one of them is asked for. They are written like those in shapes.js, and
// each can also say how it turns (turn), what its moving parts do (part) and what happens in every
// frame (step). The names have to be in MORE in shapes.js too.
//
// The two figures, the cat, the books' covers and everything else were made up here, out of numbers.

window.Dust.more(({ build, dot, mini, ball, circle, strand, box, shown, add, tilt, roll, turn, tint, ink, rrect, disc, mono, word, between, fuzz, side, upTo, oneOf, part, rnd, mul, rx, ry, rz, sway, STILL, TURN, needs, X, Y, Z, at, send, ahead, outline, outlines, held, pointer }) => {
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const mix = (a, b, k) => a + (b - a) * k;
  const GONE = 30; // too far away to be seen
  // a dot near clump i; `leaps` if that may be put somewhere else at once
  const near = (i, wide, colour, bright, size, leaps) => dot(fuzz() * wide, fuzz() * wide, fuzz() * wide, colour, bright, size, (leaps ? 5 : 8) + 10 * i);

  /* ------------------------------------------------------------------
     School: one thing for each subject
     ------------------------------------------------------------------ */
  // maths: a circle that turns, and the sine that comes out of it
  const WAVE = 220, SPOKE = 34, REST = 40, R = 0.4, LEFT = -0.78, FROM = -0.2, LONG = 1.4;
  const sine = {
    make: () => build([
      [17, () => { const a = rnd() * TAU, [p, q] = circle(0.012); dot(LEFT + Math.cos(a) * (R + p), Math.sin(a) * (R + p), q, 0.45, 1.1, 0.08); }],
      [5, () => { const [x, y] = circle(R * Math.sqrt(rnd())); dot(LEFT + x, y, -0.02, 0.15, 0.35); }],
      [9, () => near(WAVE + upTo(SPOKE), 0.011, 0.95, 1.4, 0.2)],
      [7, () => dot(...ball(0.034, 0.4), 1, 1.8, 0.3, 8 + 10 * (WAVE + SPOKE - 1))],
      [4, () => near(WAVE + SPOKE + upTo(REST), 0.005, 0.7, 0.9, 0.05)],
      [38, () => { const i = upTo(WAVE); dot(rnd() * LONG / WAVE, fuzz() * 0.012, between(-0.13, 0.13), 0.35 + i / WAVE * 0.6, 1.15, 0.1, 8 + 10 * i); }],
      [9, () => { const i = upTo(WAVE); dot(rnd() * LONG / WAVE, fuzz() * 0.008, side() * 0.13, 0.4 + i / WAVE * 0.6, 1.7, 0.2, 8 + 10 * i); }],
      [6, () => dot(...strand([LEFT - R - 0.12, 0, 0], [FROM + LONG + 0.06, 0, 0], 0.002), 0.3, 0.6)],
      [4, () => { const x = rnd() < 0.5 ? LEFT : FROM; dot(...strand([x, -R - 0.12, 0], [x, R + 0.12, 0], 0.002), 0.3, 0.6); }],
      [3, () => { const i = 1 + upTo(4); dot(FROM + i * LONG / 4.4 + fuzz() * 0.003, between(-0.03, 0.03), fuzz() * 0.004, 0.5, 1); }], // a quarter turn each
    ]),
    step(dt, still, t) {
      const w = 1.15, a = still ? 0.9 : t * w, lead = still ? 0 : w * 0.3, high = R * (still ? 1 : 0.985 + w * w / 68), y = (b) => Math.sin(b) * high;
      for (let i = 0; i < WAVE; i++) at(i, FROM + i / WAVE * LONG, y(a + lead - i / WAVE * 4.4 * TAU / 4), 0);
      for (let i = 0; i < SPOKE; i++) { const k = i / (SPOKE - 1); at(WAVE + i, LEFT + Math.cos(a + lead) * high * k, y(a + lead) * k, 0); }
      for (let i = 0; i < REST; i++) at(WAVE + SPOKE + i, mix(LEFT + Math.cos(a + lead) * high, FROM, i / (REST - 1)), y(a + lead), 0);
      send(WAVE + SPOKE + REST);
    },
    reach: [1.27, 0.55, 0.55],
    turn: sway(0.1, -0.24, 0.3, 0.3),
  };

  // computer science: two gates that add two bits. It counts through what can go in: 0+0, 0+1, 1+0, 1+1
  const A = [[-0.8, 0.42], [0.07, 0.42]], B = [[-0.8, 0.14], [0.07, 0.14]], A2 = [[-0.8, 0.42], [-0.44, 0.42], [-0.44, -0.22], [0.02, -0.22]], B2 = [[-0.8, 0.14], [-0.22, 0.14], [-0.22, -0.46], [0.02, -0.46]];
  const SUM = [[0.52, 0.28], [0.84, 0.28]], CARRY = [[0.46, -0.34], [0.84, -0.34]], WIRES = [A, B, A2, B2, SUM, CARRY], BEADS = 14;
  const along = (path, k) => { // a point of a line with corners, k from 0 to 1
    const long = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]));
    k *= long.reduce((a, b) => a + b, 0);
    let i = 0;
    while (k > long[i] && i < long.length - 1) k -= long[i++];
    return [0, 1].map((j) => mix(path[i][j], path[i + 1][j], k / long[i]));
  };
  const adder = {
    make() {
      const digits = ['0', '1'].map((d) => word(d, 0.13, '800 300px "JetBrains Mono"', 0));
      const gates = ink(2, 1.2, (g, W) => {
        const k = W / 2, line = (...p) => { g.beginPath(); p.forEach(([x, y]) => g.lineTo((x + 1) * k, (0.6 - y) * k)); g.stroke(); }, curve = (from, by, to) => g.quadraticCurveTo((by[0] + 1) * k, (0.6 - by[1]) * k, (to[0] + 1) * k, (0.6 - to[1]) * k);
        g.lineWidth = 0.016 * k; g.strokeStyle = tint(0.95, 1); g.fillStyle = tint(0.3, 0.3);
        const go = (x, y) => g.moveTo((x + 1) * k, (0.6 - y) * k);
        g.beginPath(); go(0.08, 0.54); curve(0, [0.41, 0.54], [0.52, 0.28]); curve(0, [0.41, 0.02], [0.08, 0.02]); curve(0, [0.19, 0.28], [0.08, 0.54]); g.fill(); g.stroke(); // either, but not both
        g.beginPath(); go(0.02, 0.54); curve(0, [0.13, 0.28], [0.02, 0.02]); g.stroke();
        g.beginPath(); go(0.02, -0.1); g.lineTo(1.2 * k, 0.7 * k); g.arc(1.22 * k, 0.94 * k, 0.24 * k, -Math.PI / 2, Math.PI / 2); g.lineTo(1.02 * k, 1.18 * k); g.closePath(); g.fill(); g.stroke(); // both
        g.lineWidth = 0.009 * k; g.strokeStyle = tint(0.35, 0.8, 1);
        WIRES.forEach((path) => line(...path));
        disc(g, 0.56 * k, 0.18 * k, 0.014 * k, 0.9, 1); disc(g, 0.78 * k, 0.46 * k, 0.014 * k, 0.9, 1); // where a wire is joined, not just crossed
      }, 1200);
      const n = WIRES.length * BEADS, spots = [[-0.92, 0.42], [-0.92, 0.14], [0.95, 0.28], [0.95, -0.34]];
      return build([
        [38, () => { const [x, y, c, b, wire] = gates(); dot(x, y, wire ? fuzz() * 0.004 : b < 0.5 ? between(-0.05, 0.05) : side() * 0.05, c, b * 1.3, 0.1); }],
        [16, () => { const i = upTo(n); near(i, 0.016, 0.95, 1.7, 0.25, true); }],
        [30, () => { const i = upTo(8), [x, y] = digits[i % 2](), [a, b] = spots[i >> 1]; dot(a + x, b + y, between(-0.03, 0.03), 0.55 + (i >> 2) * 0.45, 1.5, 0.12, 5 + 10 * (n + i)); }],
      ]);
    },
    step(dt, still, t) {
      const s = still ? 3.5 : t / 2.4, now = Math.floor(s) % 4, was = (now + 3) % 4, late = s % 1 > 0.22 ? now : was, a = now >> 1, b = now & 1, x = late >> 1, y = late & 1;
      const on = [a, b, a, b, x ^ y, x & y];
      WIRES.forEach((path, w) => { for (let i = 0; i < BEADS; i++) { const [p, q] = along(path, (i / BEADS + t * 0.16) % 1); at(w * BEADS + i, on[w] ? p : GONE, q, 0.05); } });
      const n = WIRES.length * BEADS;
      [a, b, x ^ y, x & y].forEach((bit, i) => { at(n + i * 2, bit ? GONE : 0, 0, 0); at(n + i * 2 + 1, bit ? 0 : GONE, 0, 0); });
      send(n + 8);
    },
    reach: [1.1, 0.62, 0.66],
    turn: sway(0.06, -0.2, 0.3, 0.3),
  };

  // biology: two strands and a pair of bases for every rung, A with T and G with C
  const dna = {
    make() {
      const PAIRS = 24, gene = Array.from({ length: PAIRS }, () => upTo(4)), TONE = [0.05, 0.95, 0.35, 0.68]; // A T G C, so that a pair is 0 with 1, 2 with 3
      const spot = (k, s) => { const a = k * TAU * 2.3 + s * 2.35; return [Math.cos(a) * 0.36, (k - 0.5) * 2.05, Math.sin(a) * 0.36]; };
      return build([
        [40, () => { const s = upTo(2), k = rnd(), p = spot(k, s); dot(...add(p, ball(0.03, 0.2)), 0.5 + s * 0.3, 1.05, 0.12); }],
        [12, () => { const s = upTo(2), p = spot((upTo(PAIRS) + 0.5) / PAIRS, s); dot(...add(p, ball(0.05, 0.6)), 0.6 + s * 0.4, 1.4, 0.2); }],
        [34, () => {
          const i = upTo(PAIRS), k = (i + 0.5) / PAIRS, a = spot(k, 0), b = spot(k, 1), left = rnd() < 0.5, h = left ? between(0, 0.47) : between(0.53, 1), base = left ? gene[i] : gene[i] ^ 1;
          dot(...add([0, 1, 2].map((j) => mix(a[j], b[j], h)), ball(0.019, 0.2)), TONE[base], 1.15, 0.12);
        }],
      ]);
    },
    turn: (t) => mul(rx(0.12), mul(rz(-0.3), ry(t * 0.5))),
    size: 0.88,
    solid: 1,
  };

  // chemistry: a conical flask, with bubbles that rise and leave
  const BUBBLES = 46, neck = (y) => (y < -0.84 ? 0.52 - (-0.84 - y) * 2.2 : y < 0.12 ? mix(0.55, 0.15, (y + 0.84) / 0.96) : y < 0.66 ? 0.15 : 0.15 + (y - 0.66) * 0.9);
  const bubble = Array.from({ length: BUBBLES }, (_, i) => ({ r: 0.012 + (i * 7 % 11) / 11 * 0.026, a: i * 2.4, far: Math.sqrt((i * 13 % 17) / 17), pace: 0.13 + (i * 5 % 7) / 7 * 0.16, from: (i * 11 % 23) / 23 }));
  const flask = {
    make: () => build([
      [17, () => { const y = between(-0.9, 0.72), [x, z] = circle(neck(y)); dot(x, y, z, 0.75, 0.55, 0.05); }],
      [9, () => { const [y, r] = oneOf([[0.72, 0.205], [0.72, 0.2], [0.12, 0.15], [-0.86, 0.545], [-0.9, 0.4]]), [x, z] = circle(r); dot(x, y + fuzz() * 0.006, z, 0.9, 1.35, 0.15); }],
      [36, () => { const y = -0.89 + 0.62 * Math.pow(rnd(), 1.35), [x, z] = circle((neck(y) - 0.02) * Math.sqrt(rnd())); dot(x, y, z, 0.15 + (y + 0.9) * 0.6, 0.75, 0.1); }],
      [11, () => { const [x, z] = circle((neck(-0.27) - 0.015) * Math.sqrt(rnd())); dot(x, -0.27 + fuzz() * 0.004, z, 0.7, 1.15, 0.12); }],
      [4, () => { const [x, z] = circle(neck(-0.27) - 0.012); dot(x, -0.268, z, 0.95, 1.7, 0.2); }],
      [16, () => { const i = upTo(BUBBLES); dot(...ball(bubble[i].r), 0.95, 1.5, 0.1, 5 + 10 * i); }],
      [4, () => { const i = upTo(5), y = -0.68 + i * 0.1, a = between(-0.12, i % 2 ? 0.02 : 0.14); dot(Math.sin(a + 0.5) * neck(y), y + fuzz() * 0.004, Math.cos(a + 0.5) * neck(y) + 0.004, 1, 1.5, 0.1); }], // how much is in it
    ]),
    step(dt, still, t) {
      bubble.forEach(({ a, far, pace, from }, i) => {
        const k = (from + t * pace) % 1, y = -0.86 + k * 1.75 + (still ? 0 : pace * 1.75 * 0.3), wide = Math.min(neck(Math.min(0.66, y)) - 0.05, 0.42) * far * (y > -0.27 ? 0.8 : 1); // over the liquid they are steam
        at(i, Math.cos(a + k * 3) * wide, y, Math.sin(a + k * 3) * wide);
      });
      send(BUBBLES);
    },
    reach: [0.6, 0.9, 0.92],
    turn: sway(0.16, 0, 0.5, 0.35),
  };

  // physics: a carbon atom, six of each
  const atom = {
    make() {
      const core = Array.from({ length: 12 }, (_, i) => { const y = 1 - (i + 0.5) / 6, a = i * 2.4, q = Math.sqrt(1 - y * y) * 0.125; return [Math.cos(a) * q, y * 0.125, Math.sin(a) * q]; });
      return build([
        [32, () => { const i = upTo(12); dot(...add(core[i], ball(0.075, 0.75)), i % 2 ? 0.25 : 1, 1.15, 0.15); }],
        ...[1, 2, 7].flatMap((g, i) => [
          [13, () => { const a = rnd() * TAU; dot(Math.cos(a) * 0.96, fuzz() * 0.006, Math.sin(a) * 0.96, 0.4 + i * 0.2, 0.75, 0.05, g); }],
          [8, () => dot(...add(ball(0.055, 0.5), [side() * 0.96, 0, 0]), 0.95, 1.7, 0.3, g)],
        ]),
      ]);
    },
    part: (t) => [0, 1, 2].map((i) => mul(rz(i * TAU / 6 + 0.35), mul(rx(0.32), ry(t * (1.1 + i * 0.13) + i)))),
    turn: sway(0.1, 0, 0.45, 0.25),
    reach: [1.02, 1, 1],
    solid: 1,
  };

  // DT: a dovetail joint that slides together and apart again
  const TAILS = [-0.33, 0, 0.33], THICK = 0.26, tail = (x) => 0.075 + 0.055 * x / THICK; // half as wide as it is there
  const inTail = (x, z) => TAILS.some((c) => Math.abs(z - c) < tail(x));
  const dovetail = {
    make() {
      const grain = (u, v) => 0.62 + 0.38 * Math.sin(v * 46 + Math.sin(u * 3.1 + v * 5) * 2.2);
      const flat = (x0, x1, ok) => { let x, z; do { x = between(x0, x1); z = between(-0.5, 0.5); } while (!ok(x, z)); return [x, z]; };
      const lying = (x, z) => x < 0 || inTail(x, z), slots = (x, z) => !inTail(x, z); // what is wood in each board, seen from above
      const line = (a, b) => () => strand(a, b, 0.003), rims = (y) => TAILS.flatMap((c) => [-1, 1].map((s) => line([0, y, c + s * tail(0)], [THICK, y, c + s * tail(THICK)])));
      const TOP = 0.13, UP = 1.0, L = -1.05, lie = [ // the edges of the board that lies down
        ...[-TOP, TOP].flatMap((y) => [line([L, y, -0.5], [0, y, -0.5]), line([L, y, 0.5], [0, y, 0.5]), line([L, y, -0.5], [L, y, 0.5]), ...rims(y), ...TAILS.map((c) => line([THICK, y, c - tail(THICK)], [THICK, y, c + tail(THICK)]))]),
        ...TAILS.flatMap((c) => [-1, 1].flatMap((s) => [line([0, -TOP, c + s * tail(0)], [0, TOP, c + s * tail(0)]), line([THICK, -TOP, c + s * tail(THICK)], [THICK, TOP, c + s * tail(THICK)])])),
        line([L, -TOP, -0.5], [L, TOP, -0.5]), line([L, -TOP, 0.5], [L, TOP, 0.5]),
      ], stand = [ // and of the one that stands on it
        ...rims(-TOP), ...rims(TOP), ...[0, THICK].flatMap((x) => [line([x, TOP, -0.5], [x, UP, -0.5]), line([x, TOP, 0.5], [x, UP, 0.5]), line([x, UP, -0.5], [x, UP, 0.5]), line([x, -TOP, -0.5], [x, TOP, -0.5]), line([x, -TOP, 0.5], [x, TOP, 0.5])]),
        ...TAILS.flatMap((c) => [-1, 1].flatMap((s) => [0, THICK].map((x) => line([x, -TOP, c + s * tail(x)], [x, TOP, c + s * tail(x)])))),
        ...[-0.5, 0.5].flatMap((z) => [-TOP, UP].map((y) => line([0, y, z], [THICK, y, z]))),
      ];
      return build([
        [24, () => { const [x, z] = flat(L, THICK, lying), y = rnd() < 0.75 ? TOP : -TOP; dot(x, y, z, 0.3 + grain(x, z) * 0.12, grain(x, z) * 0.8, 0.06, 8); }],
        [5, () => { const y = between(-TOP, TOP), x = between(L, 0); dot(x, y, 0.5, 0.3, grain(x, y) * 0.7, 0.05, 8); }],
        [18, () => { const p = oneOf(lie)(); dot(...p, 0.6, 1.45, 0.14, 8); }],
        [22, () => { const y = between(-TOP, UP), z = between(-0.5, 0.5), x = rnd() < 0.7 ? THICK : 0; if (y < TOP && inTail(x, z)) return; dot(x, y, z, 0.72 + grain(y, z) * 0.12, grain(y, z) * 0.8, 0.06, 18); }],
        [5, () => { const y = between(-TOP, UP), x = between(0, THICK); dot(x, y, 0.5, 0.75, grain(y, x) * 0.7, 0.05, 18); }],
        [4, () => { const [x, z] = flat(0, THICK, slots); dot(x, -TOP, z, 0.85, 0.7, 0.05, 18); }],
        [18, () => { const p = oneOf(stand)(); dot(...p, 1, 1.45, 0.14, 18); }],
      ]);
    },
    step(dt, still, t) {
      const k = still ? 1 : 0.5 - 0.5 * Math.cos(t % 6 / 6 * TAU), open = ease((k - 0.18) / 0.7) * 0.5;
      at(0, 0.36, -0.42, 0); at(1, 0.36, -0.42 + open, 0);
      send(2);
    },
    reach: [1.05, 1.14, 0.78],
    turn: sway(0.42, -0.62, 0.3, 0.3),
    size: 1.02,
  };

  /* ------------------------------------------------------------------
     Reading: the two books, in covers of my own. A saw's chain runs round the second
     ------------------------------------------------------------------ */
  const LINKS = 40, BITS = 60, BOOK = { w: 0.98, h: 1.36, d: 0.24, at: [-0.52, 0.02, -0.1], turned: 0.42 }, MANGA = { w: 0.76, h: 1.12, d: 0.1, at: [0.62, -0.1, 0.12], turned: -0.36 };
  const put = (b, p) => add(turn(p, b.turned), b.at);
  const saw = Array.from({ length: LINKS * BITS }, (_, i) => { // the chain: [which link, how far along it, how far off its middle]
    const link = Math.floor(i / BITS), k = (i % 20) / 20, a = k * TAU, kind = Math.floor(i % BITS / 20);
    if (kind === 0) return [link, 0.18 * Math.cos(a) * 0.55, 0.0095 * Math.sin(a)]; // a pin
    if (kind === 1 || link % 2) return [link, k < 0.5 ? k * 2 : 2 - k * 2, k < 0.5 ? 0.014 : -0.014]; // the plate between two pins
    return k < 0.55 ? [link, 0.08 + k * 1.3, 0.016 + k * 0.055] : [link, 0.795 - (k - 0.55) * 0.25, 0.046 - (k - 0.55) * 0.07]; // a tooth
  });
  const books = {
    needs: () => outline('rust'),
    make() {
      const cover = (b, draw) => ink(b.w, b.h, (g, W, H) => draw(g, W, H), 900);
      const fit = (g, text, x, y, wide, weight = 800) => { g.font = `${weight} 100px Onest`; const px = 100 * wide / g.measureText(text).width; g.font = `${weight} ${px}px Onest`; g.fillText(text, x, y); return px; };
      const rust = cover(BOOK, (g, W, H) => {
        g.fillStyle = tint(1, 1); g.textBaseline = 'alphabetic';
        fit(g, 'The Rust', W * 0.09, H * 0.16, W * 0.6); fit(g, 'Programming', W * 0.09, H * 0.27, W * 0.82); fit(g, 'Language', W * 0.09, H * 0.375, W * 0.62);
        g.fillStyle = tint(0.6, 0.8); fit(g, 'Steve Klabnik & Carol Nichols', W * 0.09, H * 0.94, W * 0.62, 700);
        g.save(); g.translate(W * 0.36, H * 0.46); g.scale(W * 0.55 / 24, W * 0.55 / 24); g.fillStyle = tint(0.8, 1); g.fill(new Path2D(outlines.rust || '')); g.restore();
      });
      const chain = cover(MANGA, (g, W, H) => {
        g.fillStyle = tint(1, 1); g.textBaseline = 'alphabetic';
        fit(g, 'CHAIN', W * 0.17, H * 0.36, W * 0.66); fit(g, 'SAW', W * 0.17, H * 0.58, W * 0.66); fit(g, 'MAN', W * 0.17, H * 0.78, W * 0.66);
        g.fillStyle = tint(0.6, 0.8); fit(g, 'Tatsuki Fujimoto', W * 0.17, H * 0.87, W * 0.5, 700);
      });
      // a book: its cover, back, spine and the edges of its pages
      const bound = (b, name, colour) => () => {
        part(name);
        const k = rnd(), W = b.w / 2, H = b.h / 2, D = b.d / 2, leaf = () => (Math.round(between(-1, 1) * 9) / 9) * D * 0.86;
        const p = k < 0.42 ? [between(-W, W), between(-H, H), D] : k < 0.62 ? [side() * W, between(-H, H), side() * D] : k < 0.78 ? [between(-W, W), side() * H, side() * D] : k < 0.88 ? [between(-W, W) * 0.97, side() * H * 0.975, leaf()] : [W * 0.97 * (b.turned < 0 ? -1 : 1), between(-H, H) * 0.97, leaf()];
        dot(...put(b, p), k < 0.42 ? colour : k < 0.78 ? colour + 0.25 : 0.9, k < 0.42 ? 0.4 : k < 0.78 ? 1.3 : 0.65, 0.07);
      };
      const print = (b, name, pick) => () => { part(name); const [x, y, c, v] = pick(); dot(...put(b, [x, y, b.d / 2 + 0.012]), c, v * 1.6, 0.14); };
      return build([
        [24, bound(BOOK, 'rust-book', 0.25)], [21, print(BOOK, 'rust-book', rust)],
        [16, bound(MANGA, 'chainsaw-man', 0.45)], [15, print(MANGA, 'chainsaw-man', chain)],
        [13, () => { part('chainsaw-man'); near(upTo(LINKS * BITS), 0.004, 1, 1.6, 0.12); }],
      ]);
    },
    step(dt, still, t) {
      const w = MANGA.w / 2 - 0.05, h = MANGA.h / 2 - 0.05, all = 4 * (w + h), L = all / LINKS, run = still ? 0 : t * 0.16 + 0.048;
      saw.forEach(([link, along, off], i) => { // round the edge, and `off` it to the outside
        let s = ((link + along) * L + run) % all;
        const p = s < 2 * w ? [s - w, h + off] : (s -= 2 * w) < 2 * h ? [w + off, h - s] : (s -= 2 * h) < 2 * w ? [w - s, -h - off] : [-w - off, s - 2 * w - h];
        at(i, ...put(MANGA, [...p, MANGA.d / 2 + 0.03]));
      });
      send(LINKS * BITS);
    },
    reach: [1.14, 0.76, 0.76],
    turn: sway(0.08, 0, 0.26, 0.4),
  };

  /* ------------------------------------------------------------------
     Playing: two figures of my own. A figure is a set of bones. Each has a direction and what is in
     front of it, and the clumps on it say where they are along it (l), in front (f) and beside (s)
     ------------------------------------------------------------------ */
  // a bone of an arm or a leg: `a` is its angle from hanging down, forwards; `up` one of the body, by how far it leans forwards
  const hangs = (a, x, y, z = 0, out = 0, twist = 0) => [Math.cos(a), Math.sin(a), Math.sin(a), -Math.cos(a), x, y, z, out, twist];
  const rises = (a, x, y, z = 0, out = 0, twist = 0) => [Math.cos(a), -Math.sin(a), Math.sin(a), Math.cos(a), x, y, z, out, twist];
  const end = (b, l) => [b[4] + b[2] * l, b[5] + b[3] * l, b[6] + b[7] * l];
  class Figure { // the clumps from `first` on
    constructor(first) { Object.assign(this, { first, many: 0, bone: [], f: [], l: [], s: [], look: [] }); }
    // `n` of them on this bone: spot() gives [f, l, s], and perhaps how bright it is there
    skin(bone, n, spot, colour, bright = 1) {
      for (let i = 0; i < n; i++) { const [f, l, s, k = 1] = spot(); this.bone.push(bone * 9); this.f.push(f); this.l.push(l); this.s.push(s); this.look.push([colour, bright * k]); }
      this.many += n;
      return this;
    }
    dust(wide = 0.011, size = 0.08) { const { many, look, first } = this; return () => { const i = upTo(many), [c, b] = look[i]; near(first + i, wide, c, b, size); }; }
    pose(bones) { // where all of them are, for the bones as one long list
      const { many, first, bone, f, l, s } = this;
      for (let i = 0; i < many; i++) {
        const b = bone[i], p = f[i], q = l[i], r = s[i], j = first + i;
        X[j] = bones[b + 4] + bones[b] * p + bones[b + 2] * q + bones[b + 8] * r;
        Y[j] = bones[b + 5] + bones[b + 1] * p + bones[b + 3] * q;
        Z[j] = bones[b + 6] + bones[b + 7] * q + r;
      }
    }
  }
  const tube = (long, thick) => () => { const l = rnd() * long, a = rnd() * TAU, r = thick(l / long); return [Math.cos(a) * r, l, Math.sin(a) * r * 0.92, 0.75 + 0.45 * Math.cos(a - 0.6)]; };
  const swell = (a, b, more, where = 0.35) => (k) => mix(a, b, k) + more * Math.exp(-(((k - where) / 0.22) ** 2));
  // round and round a list of [when, …numbers], smoothly
  const cycle = (keys) => {
    const n = keys.length;
    return (t) => {
      t = ((t % 1) + 1) % 1;
      let i = n - 1;
      while (keys[i][0] > t) i--;
      const p = (j) => keys[(j + n) % n], a = p(i), b = p(i + 1), long = (i === n - 1 ? 1 : 0) + b[0] - a[0], k = (t - a[0]) / long;
      return a.slice(1).map((_, m) => { const [u, v, w, x] = [p(i - 1), a, b, p(i + 2)].map((q) => q[m + 1]); return v + 0.5 * k * (w - u + k * (2 * u - 5 * v + 4 * w - x + k * (3 * (v - w) + x - u))); });
    };
  };

  // Haste: someone running over hills that fall apart behind them, and off the top of each one
  const STRIDE = cycle([[0, 34, 22, 0], [0.1, 14, 36, 0], [0.2, -8, 28, 10], [0.3, -30, 14, 42], [0.42, -20, 78, 40], [0.54, 18, 118, 20], [0.67, 60, 104, 5], [0.8, 74, 66, 0], [0.91, 54, 26, -4]]); // of one leg: thigh, knee and foot, in degrees
  const PACE = 1.6, ROUND = 8.1, TURN_ROUND = ROUND / PACE, WINDOW = 2.7, TICKS = 1200, LAND = 7600, KICK = 420, RUSH = 300;
  const hill = Float32Array.from({ length: 2048 }, (_, i) => { const s = i / 2048 * TAU; return 0.155 * Math.sin(3 * s) + 0.05 * Math.sin(5 * s + 1.2) + 0.035 * Math.sin(2 * s + 0.6); });
  const height = (s) => { const k = ((s / ROUND) % 1 + 1) % 1 * 2048, i = Math.floor(k); return mix(hill[i], hill[(i + 1) % 2048], k - i); };
  // the run, worked out once: how high the feet are, how much of a jump it is, how far the legs have got
  const run = (() => {
    const dt = TURN_ROUND / TICKS, up = new Float32Array(TICKS), jump = new Float32Array(TICKS), legs = new Float32Array(TICKS + 1), G = 1.35;
    let y = height(0), v = 0, air = 0, phase = 0;
    for (let i = 0; i < TICKS * 2; i++) { // the first time round to get going
      const s = (i % TICKS) * dt * PACE, ground = height(s), slope = (height(s + 0.01) - ground) * 100 * PACE;
      v -= G * dt; y += v * dt;
      const lands = y <= ground;
      if (lands) { y = ground; v = Math.max(v, slope); }
      air += ((y - ground > 0.012 ? 1 : 0) - air) * dt * 9;
      phase += dt * 1.72 * (1 - 0.75 * air);
      if (i >= TICKS) { up[i - TICKS] = y; jump[i - TICKS] = air; legs[i - TICKS + 1] = phase; } else if (i === TICKS - 1) phase = 0;
    }
    const all = legs[TICKS], whole = Math.max(1, Math.round(all));
    for (let i = 0; i <= TICKS; i++) legs[i] *= whole / all;
    return (t) => { const k = ((t / TURN_ROUND) % 1 + 1) % 1 * TICKS, i = Math.floor(k), j = (i + 1) % TICKS, f = k - i; return { y: mix(up[i], up[j], f), air: mix(jump[i], jump[j], f), legs: mix(legs[i], legs[i + 1], f) + Math.floor(t / TURN_ROUND) * whole }; };
  })();
  const THIGH = 0.262, SHIN = 0.272, HERE = -0.12;
  const runs = (t) => {
    const { y, air, legs } = run(t), s = PACE * t, slope = (height(s + 0.12) - height(s - 0.12)) / 0.24, lean = 0.24 - slope * 0.28 + air * 0.1;
    const leg = (phase, sideways, front) => {
      const [a, b, c] = STRIDE(phase), thigh = mix(a, front ? 78 : -34, air) * DEG, knee = mix(b, front ? 74 : 52, air) * DEG, foot = mix(c, 34, air) * DEG;
      const one = hangs(thigh, 0, 0, sideways), two = hangs(thigh - knee, ...end(one, THIGH)), three = hangs(thigh - knee + Math.PI / 2 - foot, ...end(two, SHIN));
      return [one, two, three];
    };
    const right = leg(legs, 0.05, true), left = leg(legs + 0.5, -0.05, false), low = Math.min(...[right, left].flatMap(([, , f]) => [end(f, 0), end(f, 0.1)].map(([p, q]) => q + height(s) - height(s + p)))); // how far the lower foot is over the ground under it
    const swing = Math.sin(legs * TAU + 0.5), torso = rises(lean, 0, 0, 0, 0, -0.32 * swing * (1 - air * 0.6)), [nx, ny] = end(torso, 0.3);
    const arm = (d, z) => {
      const a = mix(d * 48 - 8, d > 0 ? 95 : -70, air) * DEG, b = mix(96 + 16 * d, 38, air) * DEG, one = hangs(a, nx - torso[2] * 0.03 + z * torso[8], ny - 0.03, z, Math.sign(z) * (0.16 + air * 0.5)), two = hangs(a + b, ...end(one, 0.165), Math.sign(z) * -0.12);
      return [one, two];
    };
    const near1 = arm(-swing || -0.01, 0.105), far1 = arm(swing || 0.01, -0.105), head = rises(lean * 0.45, nx + 0.012, ny + 0.015);
    return [torso, head, ...near1, ...far1, ...right, ...left].flatMap((b) => [...b.slice(0, 4), b[4] + HERE, b[5] - low + y - 0.5, ...b.slice(6)]);
  };
  const runner = new Figure(0)
    .skin(0, 1595, () => { const l = rnd() * 0.3, k = l / 0.3, a = rnd() * TAU, wide = mix(0.062, 0.108, ease(k * 1.15)) * (k > 0.88 ? 1 - (k - 0.88) * 3.4 : 1), deep = mix(0.052, 0.062, k) * (k > 0.88 ? 1 - (k - 0.88) * 3 : 1); return [Math.cos(a) * deep, l, Math.sin(a) * wide, 0.75 + 0.4 * Math.cos(a - 0.5)]; }, 0.8)
    .skin(1, 174, tube(0.05, () => 0.03), 0.9)
    .skin(1, 754, () => { const [x, y, z] = ball(1); return [x * 0.066 + 0.008, 0.112 + y * 0.08, z * 0.058, 0.95 + x * 0.3]; }, 1, 1.15);
  [[2, 0.95], [4, 0.45]].forEach(([b, c]) => runner.skin(b, 435, tube(0.165, swell(0.036, 0.026, 0.004)), c).skin(b + 1, 406, tube(0.15, swell(0.028, 0.018, 0.005, 0.25)), c).skin(b + 1, 130, () => { const [x, y, z] = ball(0.026); return [x, 0.165 + y * 1.3, z]; }, c));
  [[6, 0.95], [9, 0.45]].forEach(([b, c]) => runner.skin(b, 667, tube(THIGH, swell(0.062, 0.038, 0.008)), c).skin(b + 1, 609, tube(SHIN, swell(0.038, 0.02, 0.014, 0.28)), c).skin(b + 2, 246, () => { const l = between(-0.03, 0.115), a = rnd() * TAU; return [Math.cos(a) * mix(0.03, 0.014, (l + 0.03) / 0.145) + 0.004, l, Math.sin(a) * 0.028]; }, c, 1.2));
  const BODY = runner.many, land = Array.from({ length: LAND }, () => {
    const front = Math.random() < 0.3, z = front ? 0.4 : 0.4 - Math.random() * 0.85;
    return { u: Math.random() * WINDOW, z, left: -1.42 + Math.random() ** 2 * 0.34, down: front ? Math.random() ** 1.6 * 0.42 : 0, a: 1.3 + Math.random() * 3, b: (Math.random() - 0.5) * 0.7, dip: 0.028 * Math.sin(z * 7 + 1), round: NaN, y: 0 };
  });
  const rush = Array.from({ length: 12 }, (_, i) => ({ y: -0.15 + (i * 5 % 12) / 12 * 0.95, z: (i * 7 % 12) / 12 * 1.3 - 0.8, u: i * 1.13, pace: 2.4 + (i * 3 % 5) * 0.35, long: 0.2 + (i % 4) * 0.09 }));
  const chances = Float32Array.from({ length: 3 * KICK }, () => Math.random());
  const haste = {
    make() {
      const ribs = land.map(({ u }) => { const k = u / 0.15 % 1; return k < 0.16 || k > 0.94; }); // across the ground, so that you see it go by
      return build([
        [42, runner.dust()],
        [47, () => { const i = upTo(LAND), g = land[i], rib = ribs[i]; dot(fuzz() * (rib ? 0.004 : 0.017), fuzz() * 0.005, fuzz() * 0.03, g.down ? 0.42 - g.down * 0.8 : rib ? 0.75 : 0.4, (rib ? 1.5 : 0.85) * (g.down ? 0.75 - g.down * 1.2 : 1) * (1 - Math.max(0, -g.z) * 0.9), 0.08, 5 + 10 * (BODY + i)); }],
        [4, () => near(BODY + LAND + upTo(KICK), 0.012, 0.6, 0.9, 0.2, true)],
        [4, () => dot(fuzz() * 0.012, fuzz() * 0.002, 0, 0.8, 0.7, 0.05, 5 + 10 * (BODY + LAND + KICK + upTo(RUSH)))],
      ], 0.07);
    },
    step(dt, still, t) {
      if (still) t = 1.02; // off the top of a hill
      runner.pose(ahead(runs, t, still));
      const run1 = PACE * t, lag = still ? 0 : PACE * 0.3;
      for (let i = 0; i < LAND; i++) { // a bit of ground that has gone by comes back at the front, as another bit
        const g = land[i], round = Math.floor((g.u - run1) / WINDOW), x = g.u - run1 - round * WINDOW + g.left, off = -0.66 - x, j = BODY + i;
        if (round !== g.round) { g.round = round; g.y = height(x - HERE + run1) + g.dip * Math.sin(1.3 * (x + run1)) - 0.5 - g.down; }
        X[j] = x - lag;
        Y[j] = off > 0 ? g.y - off * off * g.a : g.y;
        Z[j] = off > 0 ? g.z + off * g.b : g.z;
      }
      for (let i = 0; i < KICK; i++) { // what the feet throw up
        const life = 0.75, r = chances[i * 3], q = chances[i * 3 + 1], k = (t / life + chances[i * 3 + 2]) % 1, age = k * life, born = t - age;
        const from = run(born); // none while in the air
        at(BODY + LAND + i, from.air > 0.35 ? GONE : HERE - 0.04 - PACE * age * (0.45 + 0.4 * r) - lag * 0.6, from.y - 0.5 + age * (0.1 + 0.35 * q) - age * age * 0.2, (r - 0.5) * (0.12 + age * 0.4));
      }
      for (let i = 0; i < RUSH; i++) { const g = rush[i % rush.length], k = Math.floor(i / rush.length) / (RUSH / rush.length); at(BODY + LAND + KICK + i, ((g.u - t * g.pace) % 3 + 3) % 3 - 1.5 + k * g.long - (still ? 0 : g.pace * 0.3), g.y, g.z); }
      send(BODY + LAND + KICK + RUSH);
    },
    reach: [1.2, 0.72, 0.86],
    turn: sway(0.13, -0.34, 0.2, 0.25),
  };

  // Ultrakill: a machine that throws three coins and hits them all with one shot
  const LOOP = 3.8, SHOT = 1.55, COINS = 3, EDGE = 130, BEAM = 900, SPARKS = 240, WIRE = 5, KNOTS = 60, PAST = 260, HAND = [-0.14, 0.1];
  const mid = [[0.28, 0.5], [0.6, -0.02], [0.86, 0.62]], out = [1.5, 0.02], thrown = [0.22, 0.44, 0.66], FALL = 2.1;
  const coin = (i, t) => { const s = t - thrown[i], all = SHOT - thrown[i]; return [0, 1].map((j) => { const g = j ? FALL : 0; return HAND[j] + (mid[i][j] - HAND[j] + g * all * all / 2) / all * s - g * s * s / 2; }); };
  const kick = (t) => (t < SHOT ? 0 : Math.exp(-(t - SHOT) * 5) * Math.min(1, (t - SHOT) / 0.05)); // of the shot
  const acts = (time) => {
    const t = ((time % LOOP) + LOOP) % LOOP, back = kick(t), bob = Math.sin(time * TAU / LOOP), throws = thrown.reduce((sum, at) => sum + Math.exp(-(((t - at) / 0.085) ** 2)), 0), aim = ease((t - 0.75) / 0.5) * (1 - ease((t - 2.5) / 0.7));
    const x = -0.48 - back * 0.05, y = -0.1 + bob * 0.02, lean = -0.08 - back * 0.14 + 0.03 * bob;
    const torso = rises(lean, x, y, 0, 0, 0.18 - 0.3 * aim), top = end(torso, 0.27), head = rises(0.02 - 0.12 * aim + lean * 0.3, top[0] + 0.015, top[1] + 0.02);
    const shoulder = (z) => [top[0] + z * torso[8], top[1] - 0.035, z], raise = mix(40, 118, aim) * DEG + back * 0.55;
    const gunArm = hangs(raise, ...shoulder(0.14), 0.05), gunFore = hangs(raise + mix(50, 3, aim) * DEG + back * 0.35, ...end(gunArm, 0.17), -0.25), gun = hangs(raise + mix(48, 1, aim) * DEG + back * 0.75, ...end(gunFore, 0.19));
    const offArm = hangs((32 + throws * 16) * DEG, ...shoulder(-0.14), -0.25), offFore = hangs((92 + throws * 44) * DEG, ...end(offArm, 0.17), 0.3);
    const leg = (a, b, c, z) => { const one = hangs(a * DEG, x, y - 0.01, z, z * 0.6), two = hangs((a - b) * DEG, ...end(one, 0.25)), three = hangs((a - b + 90 - c) * DEG, ...end(two, 0.29)); return [one, two, three]; };
    return [torso, head, gunArm, gunFore, gun, offArm, offFore, ...leg(84 + 5 * bob - back * 8, 104 - 6 * bob, 26, 0.075), ...leg(-16 - 5 * bob - back * 10, 46 + 8 * bob, 58, -0.075)].flat();
  };
  // a plate: a flat-sided piece from l0 to l1, w0 by d0 at its foot and w1 by d1 at its head, most of it at the edges. o: [f, s] of its middle, tip: how far its head leans forwards
  const plate = (l0, l1, w0, d0, w1, d1, o = [0, 0], tip = 0) => () => {
    const k = rnd() < 0.24 ? (rnd() < 0.5 ? 0 : 1) : rnd(), p = [between(-1, 1), between(-1, 1)], flat = upTo(2);
    p[flat] = side();
    const corner = rnd() < 0.42;
    if (corner) p[1 - flat] = side();
    return [o[0] + p[0] * mix(d0, d1, k) + tip * k, mix(l0, l1, k), o[1] + p[1] * mix(w0, w1, k), corner || k === 0 || k === 1 ? 1.55 : 0.62];
  };
  const fighter = new Figure(0)
    .skin(0, 429, plate(0, 0.1, 0.052, 0.04, 0.045, 0.036), 0.35) // waist
    .skin(0, 1495, plate(0.09, 0.27, 0.062, 0.05, 0.135, 0.078, [0, 0], 0.012), 0.72)
    .skin(0, 169, () => { const i = upTo(3); return [0.07 + i * 0.009, 0.145 + i * 0.036 + fuzz() * 0.0025, between(-1, 1) * (0.026 + i * 0.014), 2]; }, 1, 1.2) // light through the slits in its chest
    .skin(0, 338, plate(-0.045, 0.02, 0.05, 0.036, 0.085, 0.05), 0.5) // hips
    .skin(1, 117, tube(0.035, () => 0.022), 0.4)
    .skin(1, 728, plate(0.03, 0.14, 0.036, 0.05, 0.05, 0.062, [0.012, 0], -0.02), 0.85)
    .skin(1, 260, () => [between(0.03, 0.078), 0.092 + fuzz() * 0.007, side() * (rnd() < 0.6 ? 0.047 : between(0, 0.047)), 2.2], 1, 1.15) // what it sees with
    .skin(1, 286, () => { const k = rnd(), s = side(); return [-0.03 - k * 0.15 + fuzz() * 0.012 * (1 - k), 0.12 + k * 0.1 + between(-0.02, 0.02) * (1 - k), s * (0.05 + k * 0.03), 1.4]; }, 0.95); // two fins, swept back
  for (const [b, c] of [[2, 0.9], [5, 0.5]]) {
    const s = b === 2 ? 1 : -1;
    fighter.skin(b, 312, plate(-0.045, 0.06, 0.03, 0.05, 0.05, 0.052, [0, s * 0.026]), c) // the shoulder
      .skin(b, 273, tube(0.17, () => 0.024), c - 0.2, 0.8)
      .skin(b + 1, 429, plate(0.01, 0.17, 0.028, 0.03, 0.04, 0.044), c)
      .skin(b + 1, 117, () => { const [x, y, z] = ball(0.026); return [x, 0.195 + y, z]; }, c);
  }
  fighter.skin(4, 338, plate(0.03, 0.25, 0.012, 0.014, 0.01, 0.011, [0.034, 0]), 1, 1.15) // the barrel
    .skin(4, 221, () => { const a = rnd() * TAU; return [0.026 + Math.cos(a) * 0.027, between(0.03, 0.085), Math.sin(a) * 0.027, Math.cos(a * 6) > 0.4 ? 1.7 : 0.6]; }, 0.8) // the drum
    .skin(4, 143, plate(0, 0.03, 0.01, 0.045, 0.012, 0.03, [-0.018, 0]), 0.7);
  for (const [b, c] of [[7, 0.92], [10, 0.5]]) {
    fighter.skin(b, 546, plate(0, 0.235, 0.042, 0.05, 0.03, 0.036), c).skin(b + 1, 156, () => { const [x, y, z] = ball(0.034); return [x, y, z, 1.3]; }, c)
      .skin(b + 1, 611, plate(0.02, 0.28, 0.034, 0.05, 0.02, 0.024, [-0.012, 0], 0.016), c).skin(b + 1, 117, () => { const k = rnd(); return [-0.05 - Math.sin(k * Math.PI) * 0.045, mix(0.03, 0.2, k), fuzz() * 0.004, 1.5]; }, c + 0.05)
      .skin(b + 2, 247, plate(-0.03, 0.13, 0.026, 0.026, 0.012, 0.01), c, 1.1);
  }
  const FRAME = fighter.many, COIN = FRAME, RAY = COIN + COINS * EDGE, SPARK = RAY + BEAM, CABLE = SPARK + SPARKS, STREAK = CABLE + WIRE * KNOTS, ALL = STREAK + PAST;
  const ultrakill = {
    make: () => build([
      [62, fighter.dust(0.0085)],
      [7, () => near(COIN + upTo(COINS * EDGE), 0.007, 1, 1.9, 0.2, true)],
      [12, () => near(RAY + upTo(BEAM), 0.008, 1, 1.9, 0.25, true)],
      [3, () => near(SPARK + upTo(SPARKS), 0.006, 0.9, 1.7, 0.2, true)],
      [6, () => { const i = upTo(WIRE * KNOTS), k = i % KNOTS / KNOTS; near(CABLE + i, 0.008 * (1.3 - k), 0.7 - k * 0.5, 1.2 - k * 0.7, 0.12); }],
      [4, () => dot(fuzz() * 0.013, fuzz() * 0.002, 0, 0.7, 0.65, 0.05, 5 + 10 * (STREAK + upTo(PAST)))],
    ], 0.09),
    step(dt, still, time) {
      if (still) time = SHOT + 0.1; // just as it hits
      const t = time % LOOP, bones = ahead(acts, time, still), b = acts(time), muzzle = end(b.slice(36, 45), 0.26).map((v, i) => v + (i === 0 ? b[36] * 0.034 : i === 1 ? b[37] * 0.034 : 0));
      fighter.pose(bones);
      for (let i = 0; i < COINS; i++) { // each spins as it flies, and bursts when it is hit
        const flies = t > thrown[i] && t < SHOT, after = t - SHOT - i * 0.03, [x, y] = flies ? ahead((s) => coin(i, s), t, still) : mid[i], spin = (t - thrown[i]) * 15 + i;
        for (let j = 0; j < EDGE; j++) {
          const a = j * 2.4, r = 0.047 * (j % 3 ? 1 : Math.sqrt((j * 7 % 13) / 13)), u = Math.cos(a) * r, v = Math.sin(a) * r, far = after * 7 * (1 + (j * 5 % 9) / 6);
          if (flies) at(COIN + i * EDGE + j, x + u * 0.94, y + v * Math.cos(spin), v * Math.sin(spin));
          else if (after > 0 && after < 0.5) at(COIN + i * EDGE + j, x + u * far * 1.6, y + v * far * 1.6 - after * after * 0.8, Math.sin(a * 3) * far * 0.05);
          else at(COIN + i * EDGE + j, GONE, 0, 0);
        }
      }
      const path = [[muzzle[0], muzzle[1]], ...mid, out], head = still ? 1 : (t - SHOT) / 0.11, tail = still ? 0 : (t - SHOT - 0.2) / 0.3;
      for (let i = 0; i < BEAM; i++) { const k = i / BEAM, [x, y] = head > 0 && k <= head && k >= tail ? along(path, k) : [GONE, 0]; at(RAY + i, x, y, mix(0.1, 0, Math.min(1, k * 4))); }
      for (let i = 0; i < SPARKS; i++) { const from = i % 4, s = t - SHOT - from * 0.02, a = i * 2.4, v = 0.3 + (i * 7 % 19) / 19 * 1.1, [x, y] = path[from]; at(SPARK + i, s > 0 && s < 0.45 + v * 0.25 ? x + Math.cos(a) * v * s : GONE, y + Math.sin(a) * v * s - s * s * 1.2, Math.sin(i) * v * s * 0.6); }
      for (let w = 0; w < WIRE; w++) for (let j = 0; j < KNOTS; j++) { // cables stream from its back
        const k = j / KNOTS, wave = Math.sin(time * 5.2 - k * 7 + w * 1.7) * 0.075 * k, [x, y] = [b[4] + b[2] * (0.1 + w * 0.035) - b[0] * 0.07, b[5] + b[3] * (0.1 + w * 0.035) - b[1] * 0.07];
        at(CABLE + w * KNOTS + j, x - k * (0.42 + w * 0.05), y + wave - k * k * 0.1 + k * (w - 2) * 0.055, (w - 2) * 0.03 + Math.cos(time * 3.7 - k * 5 + w) * 0.06 * k);
      }
      for (let i = 0; i < PAST; i++) { const g = rush[i % rush.length], k = Math.floor(i / rush.length) / (PAST / rush.length); at(STREAK + i, ((g.u - time * g.pace * 0.8) % 3 + 3) % 3 - 1.5 + k * g.long, g.y * 1.1 - 0.35, g.z); }
      send(ALL);
    },
    reach: [1.16, 0.76, 0.76],
    turn: sway(0.06, -0.3, 0.22, 0.28),
  };

  /* ------------------------------------------------------------------
     The rows of fastfetch
     ------------------------------------------------------------------ */
  // vxwm: one big window and a stack. Every now and then the next one of the stack gets the big place
  const PANES = 4, DOTS = 1500, GAP = 0.035;
  const place = (i) => (i ? [0.12, 0.4 - (i - 1) * 0.42, 0.98, 0.4 - i * 0.42 + GAP] : [-1.02, 0.4, 0.12 - GAP, -0.86 + GAP]); // left, top, right, bottom
  const text = Array.from({ length: PANES * DOTS }, (_, i) => { // on a window: a dot of its frame, or of a line of text
    if (i % 5 < 2) return { rim: (i * 0.6180339) % 1 };
    const row = i % 23, wide = 0.2 + ((row * 7 + (i / DOTS | 0) * 5) % 11) / 11 * 0.62, by = 0.05 * ((row * 3 + (i / DOTS | 0)) % 3);
    return { x: 0.05 + by + ((i * 0.7548776) % 1) * wide, row };
  });
  const tiles = {
    make() {
      const bar = ink(2, 0.1, (g, W, H) => { g.fillStyle = tint(0.95, 1); g.fillRect(0, 0, W * 0.042, H); g.globalCompositeOperation = 'destination-out'; mono(g, '1', W * 0.012, H * 0.54, H * 0.62, 0, 1); g.globalCompositeOperation = 'source-over'; for (let i = 2; i < 10; i++) mono(g, `${i}`, W * (0.012 + (i - 1) * 0.042), H * 0.54, H * 0.62, 0.55, 0.8); mono(g, '[]=', W * 0.41, H * 0.54, H * 0.62, 0.7, 0.9); [...'vxwm'].forEach((c, i) => mono(g, c, W * (0.895 + i * 0.0235), H * 0.54, H * 0.66, 0.9, 1)); }, 1400);
      return build([
        [12, () => { const [x, y, c, b] = bar(); dot(x, y + 0.53, 0, c, b * 1.4, 0.08); }],
        [5, () => dot(between(-1.02, 0.98), 0.53 + side() * 0.05, 0, 0.3, 0.6)],
        [78, () => { const i = upTo(PANES * DOTS), p = text[i], w = Math.floor(i / DOTS), rim = 'rim' in p; dot(fuzz() * 0.005, rim ? fuzz() * 0.004 : between(-0.007, 0.007), fuzz() * 0.005, 0.2 + w * 0.26, rim ? 1.4 : 0.95, 0.08, 8 + 10 * i); }],
      ]);
    },
    step(dt, still, t) {
      const s = t / 2.7, turnNo = Math.floor(s), k = still ? 1 : ease((s % 1) / 0.2);
      for (let w = 0; w < PANES; w++) {
        const spot = (n) => (((w - n) % PANES) + PANES) % PANES, a = place(spot(turnNo - 1)), b = place(spot(turnNo)), [l, u, r, d] = a.map((v, i) => mix(v, b[i], k)), W = r - l, H = u - d, lift = 0.06 + 0.22 * Math.sin(Math.PI * k) * (spot(turnNo) ? 0 : 1);
        for (let i = 0; i < DOTS; i++) {
          const p = text[w * DOTS + i];
          let x, y;
          if (p.rim === undefined) { x = Math.min(r, l + p.x); y = Math.max(d, u - 0.07 - p.row * 0.052); } else { const q = p.rim * 2 * (W + H); [x, y] = q < W ? [l + q, u] : q < W + H ? [r, u - (q - W)] : q < 2 * W + H ? [r - (q - W - H), d] : [l, d + (q - 2 * W - H)]; }
          at(w * DOTS + i, x, y, lift);
        }
      }
      send(PANES * DOTS);
    },
    reach: [1.12, 0.62, 0.88],
    turn: sway(0.12, -0.3, 0.3, 0.3),
  };

  const whorl = (a, v, wide, ...look) => { const g = Math.exp(a / 10.214), r = g * (0.5 + 0.43 * wide * Math.cos(v)); dot(Math.cos(a) * r, 0.82 - g * (1.32 - 0.43 * wide * Math.sin(v)), Math.sin(a) * r, ...look, 0.08); };
  // zsh: a shell. Every turn of it is 1.85 times the size of the one before
  const seashell = {
    make: () => build([
      [84, () => {
        const a = Math.max(-44, Math.log(rnd()) * 5.107), v = fuzz() * 2.15, ribs = Math.cos(a * 13); // 5.107: a turn over twice the logarithm of 1.85, so that they lie equally close everywhere
        whorl(a, v, 1 + 0.035 * ribs, 0.3 + 0.35 * Math.cos(v * 5) + 0.25 * Math.sin(v), 0.62 + 0.4 * ribs + 0.25 * Math.cos(v * 5));
      }],
      [9, () => whorl(-rnd() * 0.05, rnd() * TAU, 1.03, 1, 1.5)], // its mouth
      [5, () => whorl(rnd() ** 2 * -1.3, between(2, 4.3), 0.96, 0.9, 0.5)], // and a little way in
    ], 0.1),
    turn: (t) => mul(rx(0.24), mul(rz(0.36), ry(t * 0.4 + 0.6))),
    reach: [0.92, 0.98, 0.98],
    solid: 1,
  };

  // fish: swimming on the spot, with a wave that goes through it from the head to the tail
  const SLICES = 240, AIR = 26, NOSE = 0.86, TAIL = -0.94;
  const fish = {
    make() {
      const tall = (x) => { const k = (NOSE - x) / (NOSE + 0.56); return k > 1 ? 0.045 : 0.045 * k + 0.3 * Math.sin(Math.PI * Math.min(1, k) ** 0.72) ** 0.85; };
      const slice = (x) => Math.max(0, Math.min(SLICES - 1, Math.floor((x - TAIL) / (NOSE - TAIL) * SLICES)));
      const sit = (x, y, z, ...look) => dot((rnd() - 0.5) * (NOSE - TAIL) / SLICES, y, z, look[0], look[1], look[2], 8 + 10 * slice(x));
      return build([
        [52, () => { // scales, row over row
          const x = between(-0.58, NOSE), h = tall(x), a = rnd() * TAU, y = Math.sin(a) * h, z = Math.cos(a) * h * 0.42, head = x > 0.5, r = Math.round(y / 0.055), dx = ((x / 0.075 + (r & 1) * 0.5) % 1 + 1) % 1 - 0.5, dy = y / 0.055 - r, rim = Math.abs(Math.hypot(dx - 0.35, dy * 0.95) - 0.72) < 0.13;
          sit(x, y * (1 + 0), z, head ? 0.85 : 0.35 + (y / 0.3) * 0.25 + (rim ? 0.25 : 0), head ? 0.85 : rim ? 1.5 : 0.55, 0.08);
        }],
        [12, () => { // the tail
          const k = rnd() ** 0.7, s = side(), v = rnd(), x = -0.54 - k * (0.2 + 0.2 * v); sit(x, s * v * (0.05 + k * 0.33), fuzz() * 0.006, 0.7 + v * 0.3, 0.7 + 0.6 * (Math.sin(v * 60) > 0 ? 1 : 0), 0.08);
        }],
        [10, () => { const x = between(-0.3, 0.42), k = (x + 0.3) / 0.72, up = rnd() < 0.72, h = (up ? 0.17 : 0.1) * Math.sin(Math.PI * k ** 0.6) ** 0.8, y = tall(x) + rnd() * h; if (!up && k > 0.5) return; sit(x - (y - tall(x)) * 0.5, up ? y : -y, fuzz() * 0.005, 0.8, 0.6 + (Math.sin(k * 55) > 0 ? 0.7 : 0), 0.08); }],
        [6, () => { const k = Math.sqrt(rnd()), v = between(-1, 1), s = side(); sit(0.33 - k * 0.27 * (1 - v * v * 0.25), -0.06 - k * 0.1 + v * k * 0.085, s * (0.12 + k * 0.1), 0.9, Math.sin(v * 22) > 0 ? 1.3 : 0.5, 0.08); }],
        [4, () => { const [x, y] = circle(rnd() < 0.7 ? 0.034 : 0.012); sit(0.64 + x, 0.055 + y, rnd() < 0.85 ? 0.105 : -0.105, 1, 1.9, 0.15); }],
        [2, () => { const y = between(-0.17, 0.17), x = 0.47 - 0.07 * Math.cos(y * 9); sit(x, y, side() * tall(x) * 0.42 * Math.sqrt(Math.max(0, 1 - (y / tall(x)) ** 2)), 1, 1.3, 0.08); }],
        [7, () => { const i = upTo(AIR); dot(...ball(0.012 + (i * 5 % 7) / 7 * 0.022), 0.9, 1.3, 0.1, 5 + 10 * (SLICES + i)); }],
      ]);
    },
    step(dt, still, t) {
      const w = 5.2, lead = still ? 0 : w * 0.3;
      for (let i = 0; i < SLICES; i++) { const x = mix(TAIL, NOSE, i / SLICES), k = (NOSE - x) / (NOSE - TAIL), wide = (0.015 + 0.21 * k * k) * (still ? 1 : 1.25), a = k * 5.2 - t * w - lead; at(i, x + 0.04, 0.02 * Math.sin(t * 1.3), Math.sin(a) * wide); }
      for (let i = 0; i < AIR; i++) { const k = (i * 0.618034 + t * 0.19) % 1; at(SLICES + i, NOSE + 0.1 + 0.05 * Math.sin(k * 9 + i) + (i * 3 % 7) * 0.012, 0.02 + k * 0.85, Math.cos(k * 7 + i) * 0.05); }
      send(SLICES + AIR);
    },
    reach: [1.06, 0.66, 0.5],
    turn: sway(0.12, 0.35, 0.4, 0.3),
    solid: 1,
  };

  // kitty: a cat on a terminal. Its head follows the pointer, and it blinks. The neck is at 0, 0, 0
  const TAILS_END = 80, look = { at: [0, 0], blink: 1.5 };
  const WAY = cycle([[0.08, -0.77, -0.3], [0.34, -0.8, -0.35], [0.55, -0.81, -0.2], [0.615, -0.83, 0.03], [0.6, -0.97, 0.14], [0.575, -1.15, 0.155], [0.6, -1.33, 0.14], [0.66, -1.5, 0.12]].map((p, i) => [i / 9, ...p]).concat([[8 / 9, 0.08, -0.77, -0.3]]));
  const kitty = {
    make() {
      const PROMPT = ink(1.7, 0.56, (g, W, H) => {
        g.lineWidth = 6; g.strokeStyle = tint(0.55, 1); rrect(g, 5, 5, W - 10, H - 10, 26); g.stroke();
        g.fillStyle = tint(0.55, 0.7); g.fillRect(5, H * 0.17, W - 10, 3);
        for (let i = 0; i < 3; i++) disc(g, W * (0.035 + i * 0.03), H * 0.095, W * 0.008, 0.3 + i * 0.3, 1);
        mono(g, '❯', W * 0.05, H * 0.36, H * 0.15, 0.95, 1); mono(g, 'kitty', W * 0.1, H * 0.36, H * 0.15, 0.6, 0.9);
        mono(g, '❯', W * 0.05, H * 0.58, H * 0.15, 0.95, 1); g.fillStyle = tint(1, 1); g.fillRect(W * 0.1, H * 0.5, W * 0.022, H * 0.15);
      }, 1200);
      const stripes = (x, y, z) => (Math.sin(y * 38 + Math.abs(x) * 9 + z * 5) > 0.35 ? 1.5 : 0.62);
      const body = () => { // wider the further down, and further back
        const k = rnd() ** 0.8, a = rnd() * TAU, foot = k > 0.93 ? 1 - (k - 0.93) * 2.5 : 1, wide = mix(0.15, 0.285, ease(k * 1.25)) * foot, deep = mix(0.14, 0.285, ease(k * 1.15)) * foot;
        return [Math.cos(a) * wide, 0.03 - k * 0.85, Math.sin(a) * deep - k * 0.15 + 0.05 * Math.sin(k * 3) * Math.max(0, Math.sin(a))];
      };
      const lump = (r, o) => { const [x, y, z] = ball(1); return add([x * r[0], y * r[1], z * r[2]], o); };
      const face = (x, y, r = 1) => { const q = Math.max(0, 1 - (x / 0.27) ** 2 - ((y - 0.17) / 0.215) ** 2); return 0.05 + 0.225 * Math.sqrt(q) * r; }; // how far out its face is there
      return build([
        [30, () => { const p = body(), front = p[2] > 0 ? Math.exp(-((p[0] / 0.1) ** 2)) : 0; dot(...p, 0.4 + front * 0.45, mix(stripes(...p), 1.05, front), 0.08); }],
        [10, () => { const s = side(), p = lump([0.13, 0.17, 0.2], [s * 0.205, -0.65, -0.03]); dot(...p, 0.45, stripes(...p), 0.08); }], // haunches
        [7, () => { const s = side(), y = between(-0.8, -0.38), [x, z] = circle(0.05); dot(s * 0.088 + x, y, 0.13 + z, 0.65, 1.05, 0.08); }],
        [6, () => { const s = side(), p = rnd() < 0.55 ? lump([0.068, 0.042, 0.09], [s * 0.095, -0.8, 0.2]) : lump([0.07, 0.042, 0.1], [s * 0.27, -0.8, 0.14]); dot(...p, 0.85, 1.05, 0.1); }],
        [22, () => { let p; do p = ball(1); while (rnd() < 0.3 && p[2] < 0); p = [p[0] * (0.262 - p[1] * 0.018), p[1] * 0.212 + 0.17, p[2] * 0.225 + 0.05]; dot(...p, 0.5, (p[1] > 0.22 ? stripes(p[0] * 2.4, p[1] * 0.3, p[0] * 4) : 0.85) * (p[2] > 0.05 ? 1.05 : 0.7), 0.08, 1); }],
        [9, () => { // ears
          const s = side(), k = rnd(), w = (1 - k) * 0.092, x = between(-1, 1), rim = rnd() < 0.55, q = rim ? side() : x; dot(s * (0.165 + k * 0.045) + q * w, 0.3 + k * 0.21, 0.03 + (rim ? 0 : 0.02) * (1 - q * q) - k * 0.03, rim ? 0.75 : 0.95, rim ? 1.4 : 0.7, 0.09, 1);
        }],
        [4, () => { const s = side(), x = s * 0.04 + fuzz() * 0.045, y = 0.085 + fuzz() * 0.032; dot(x, y, face(x, y) + 0.022, 0.9, 1, 0.08, 1); }], // muzzle
        [2, () => { const k = rnd(), x = fuzz() * 0.024 * k, y = 0.115 + k * 0.022; dot(x, y, face(x, y) + 0.034, 1, 2, 0.15, 1); }],
        [3, () => { const s = side(), n = upTo(3), k = rnd(), x = s * (0.085 + k * 0.27); dot(x, 0.09 + (n - 1) * (0.018 + k * 0.05) - k * k * 0.03, 0.235 - k * 0.1, 1, 0.85, 0.04, 1); }], // whiskers
        [6, () => { // eyes, with a slit in the middle
          const s = side(), rim = rnd() < 0.5; let [u, v] = circle(rim ? 1 : Math.sqrt(rnd())); if (!rim && Math.abs(u) < 0.26) u = side() * between(0.26, 0.6); const x = s * 0.112 + u * 0.05, y = 0.2 + v * 0.04 + u * s * 0.012; dot(x, y, face(x, y) + 0.012, rim ? 0.2 : 1, rim ? 0.9 : 1.9, 0.14, 2);
        }],
        [6, () => { const i = upTo(TAILS_END), k = i / TAILS_END; dot(...ball(0.035 - k * 0.009, 0.7), k > 0.86 ? 0.95 : 0.45, k > 0.86 || i % 10 < 5 ? 1.4 : 0.7, 0.08, 8 + 10 * i); }],
        [16, () => { const [x, y, c, b] = PROMPT(); dot(x, y - 1.14, 0.06 + (rnd() < 0.3 ? between(-0.1, 0) : 0), c, b * 1.35, 0.08); }],
        [4, () => dot(between(-0.84, 0.84), -0.855, between(-0.28, 0.06), 0.4, 0.6, 0.05)], // the top of the window, which it sits on
      ]);
    },
    step(dt, still, t) {
      const p = still ? null : pointer(), to = p ? [Math.max(-0.75, Math.min(0.75, p[0] * 0.55)), Math.max(-0.35, Math.min(0.3, (p[1] - 0.2) * 0.35))] : [0, 0];
      for (let i = 0; i < 2; i++) look.at[i] += (to[i] - look.at[i]) * Math.min(1, dt * 4);
      if ((look.blink -= dt) < -0.16) look.blink = 1.8 + Math.random() * 3.5;
      const wag = (s) => Array.from({ length: TAILS_END }, (_, i) => { const k = i / (TAILS_END - 1), a = Math.sin(s * 1.7 - k * 2.6) * k ** 3, [x, y, z] = WAY(k * 6 / 9); return [x + a * 0.13, y + a * a * 0.02, z + 0.02 * k]; }).flat();
      const q = ahead(wag, t, still);
      for (let i = 0; i < TAILS_END; i++) at(i, q[i * 3], q[i * 3 + 1], q[i * 3 + 2]);
      send(TAILS_END);
    },
    part: () => { const m = mul(ry(look.at[0]), rx(-look.at[1])), shut = look.blink < 0 ? Math.abs(look.blink + 0.08) / 0.08 : 1; return [m, mul(m, [1, 0, 0, 0, shut, 0, 0, 0.2 * (1 - shut) / 0.26, 1])]; },
    reach: [0.95, 0.53, 1.42],
    solid: 1,
    turn: sway(0.02, -0.18, 0.28, 0.35),
  };

  // Uptime: how far the earth has come round the sun in that time, a bead for each day
  const orbit = {
    make() {
      const said = document.getElementById('sys-uptime')?.textContent.match(/(\d+)d (\d+)h/) || [0, 0, 0], days = Number(said[1]) + said[2] / 24, YEAR = 365.25;
      const spot = (d, r = 1) => { const a = 0.9 + d / YEAR * TAU; return [Math.cos(a) * r, 0, -Math.sin(a) * r]; }, earth = spot(days), past = Math.floor(days);
      const month = (Date.now() / 864e5 - 10962.76) / 29.530589 * TAU, sunward = Math.atan2(-earth[2], -earth[0]), moon = [Math.cos(sunward - month) * 0.17, 0, Math.sin(sunward - month) * 0.17]; // where the moon really is, seen from above
      return build([
        [26, () => { const p = ball(0.2, 0.8), k = Math.sin(p[0] * 31 + Math.sin(p[1] * 23) * 2) * Math.sin(p[2] * 29); dot(...p, 0.85 + k * 0.15, 1.25 + k * 0.5, 0.18); }],
        [8, () => { const p = ball(1), r = 0.21 + rnd() ** 3 * 0.17; dot(p[0] * r, p[1] * r, p[2] * r, 0.8, 0.6, 0.1); }],
        [14, () => { const d = upTo(365), p = spot(d, 1 + fuzz() * (d % 30 ? 0.006 : 0.02)); dot(p[0], fuzz() * 0.003, p[2], 0.3, 0.75, 0.05); }], // a year
        [days > 1 ? 9 : 0, () => { const p = spot(upTo(past + 1)); dot(...add(p, ball(0.0068, 0.2)), 1, 1.35, 0.1); }],
        [13, () => { const p = ball(0.078, 0.9), k = Math.sin(p[0] * 52 + 1) * Math.sin(p[1] * 47) * Math.cos(p[2] * 43); dot(...add(p, earth), k > 0.12 ? 0.95 : 0.35, k > 0.12 ? 1.5 : 0.95, 0.12); }],
        [3, () => dot(...add(add(ball(0.021, 0.7), moon), earth), 1, 1.3, 0.1)],
        [2, () => { const a = rnd() * TAU; dot(earth[0] + Math.cos(a) * 0.17, 0, earth[2] + Math.sin(a) * 0.17, 0.6, 0.6); }],
      ], 0.16);
    },
    turn: sway(0.55, 0.1, 0.35, 0.22),
    reach: [1.09, 0.72, 0.72],
    solid: 1,
  };

  // Local: what the time is in the UK
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  const clock = {
    make() {
      const face = ink(1.7, 1.7, (g, W) => { g.textAlign = 'center'; for (let h = 1; h < 13; h++) { const a = h / 12 * TAU; mono(g, `${h}`, W / 2 + Math.sin(a) * W * 0.355, W / 2 - Math.cos(a) * W * 0.355, W * (h % 3 ? 0.062 : 0.094), h % 3 ? 0.6 : 1, 1); } }, 1200);
      const hand = (long, wide, colour, g) => () => { const y = between(-0.12, long); dot(between(-1, 1) * wide * (y < 0 ? 1.2 : 1 - y / long * 0.55), y, 0.07 + fuzz() * 0.015, colour, 1.6, 0.22, g); };
      return build([
        [30, () => { const a = rnd() * TAU, b = rnd() * TAU, r = 0.92 + Math.cos(b) * 0.045; dot(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.09, 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(a)), 0.95, 0.1); }],
        [9, () => { const k = upTo(60), a = k / 60 * TAU, main = k % 5 === 0, r = between(main ? 0.78 : 0.81, 0.85); dot(Math.sin(a) * r + fuzz() * (main ? 0.008 : 0.003), Math.cos(a) * r + fuzz() * (main ? 0.008 : 0.003), 0.01, main ? 1 : 0.55, 1.2, 0.08); }],
        [20, () => { const [x, y, c, b] = face(); dot(x, y, 0.02 + fuzz() * 0.012, c, b * 1.35, 0.1); }],
        [9, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.9); dot(x, y, -0.07, 0.15, 0.3); }],
        [9, hand(0.44, 0.032, 0.9, 7)], [10, hand(0.68, 0.022, 0.95, 1)], [4, hand(0.76, 0.006, 0.5, 2)],
        [2, () => dot(...add(ball(0.035, 0.3), [0, 0, 0.08]), 1, 1.8, 0.2)],
      ]);
    },
    part() {
      const now = Date.now(), [h, m] = UK.formatToParts(now).filter((p) => p.type !== 'literal').map((p) => +p.value), s = now % 60000 / 1000;
      return [rz(-(m + s / 60) / 60 * TAU), rz(-s / 60 * TAU), rz(-(h % 12 + (m + s / 60) / 60) / 12 * TAU)];
    },
    turn: sway(0.05, 0, 0.42, 0.3),
    reach: [1.0, 0.99, 0.99],
  };

  // Projects, research, and what was made with one tool: small ones of their own shapes, on a wheel that always
  // shows them from the front. It takes the form of the room it has, and waits while you point at one of them
  let front = document; // where the rows are: the first page. When another page was opened directly it isn't there, so it is fetched
  const rows = (where) => [...front.querySelectorAll(`${where} a.prow`)].map((a) => new URL(a.href).pathname).filter((p) => window.DustShapes.has(p));
  const girth = (a, b) => Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b))); // the way round an ellipse
  const wheel = (list, { small, deep, pace, says }) => { // says: the word in the middle
    let n = 1, angle = 0, speed = pace, wide = 1, tall = 0.5, low = 0, long = 1;
    const spot = (i, a) => { // the same way from one to the next all round: by the angle alone they would crowd at the ends
      const k = ((wide * wide - tall * tall) / (wide * wide + tall * tall) || 0) / 4;
      a += i / n * TAU;
      a += 1.25 * k * k * Math.sin(4 * a) - k * Math.sin(2 * a);
      return [Math.sin(a) * wide, -Math.cos(a) * tall, Math.cos(a) * deep];
    };
    // a dot of one of them as it stands on its own page, moved and sized so that each fills the same circle
    const one = (path, k, i) => {
      const pick = mini(path), m = TURN[path]?.(0);
      const get = () => {
        const [x, y, z, colour, bright, size, group, own] = pick();
        if (group === 9 || (path === '/pico-adblocker/' && group) || group === 7 && path === '/facial-sentiment/') return null; // loose dust, and what is only sometimes there
        return [m ? [0, 1, 2].map((r) => m[r] * x + m[3 + r] * y + m[6 + r] * z) : [x, y, z], colour, bright, size, own];
      };
      let mid = null, by = 0;
      const measure = () => {
        mid = [0, 0];
        const some = Array.from({ length: 800 }, get).filter((d) => d?.[2] > 0.3).map(([p]) => p), at = (l, q) => l.sort((a, b) => a - b)[Math.floor(l.length * q)]; // without the faint ones round it
        if (!some.length) return;
        mid = [0, 1].map((j) => (at(some.map((p) => p[j]), 0.02) + at(some.map((p) => p[j]), 0.98)) / 2);
        by = k / at(some.map(([x, y]) => Math.hypot(x - mid[0], y - mid[1])), 0.99);
      };
      return () => {
        if (!mid) try { measure(); } catch { /* what it is made from didn't load: its place stays empty, the others don't wait */ }
        const d = by ? get() : [[0, 0, 0], 0, 0, 0, -1];
        if (!d) return;
        const [[x, y, z], colour, bright, size, own] = d;
        part(path);
        dot((x - mid[0]) * by, (y - mid[1]) * by, z * by, colour, bright, size * 0.5, 8 + 10 * i, own);
      };
    };
    return {
      async needs() {
        front = document.querySelector('.ws-projects') ? document : new DOMParser().parseFromString(await Desk.fetchPage('/'), 'text/html');
        await Promise.all(list().map((p) => needs(p)));
      },
      make() {
        const all = list(), sign = word(says, 1, '700 300px "JetBrains Mono"', -8);
        n = all.length || 1;
        return build([
          ...all.map((p, i) => [84 / n, one(p, small, i)]),
          [9, () => { const [x, y] = sign(); dot(x, y, 1, 0.55 + x * 0.7, 1.5, 0.14, 1); }],
        ], 0.1);
      },
      step(dt, still, t) {
        speed += ((still || held() ? 0 : pace) - speed) * (1 - Math.exp(-dt * 5));
        angle += speed * dt;
        const p = ahead((s) => Array.from({ length: n }, (_, i) => spot(i, angle + (s - t) * speed)).flat(), t, still);
        for (let i = 0; i < n; i++) at(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
        send(n);
      },
      part: () => [[long, 0, 0, 0, long, 0, 0, low, 0]], // the word: as long as there is room for
      // as big as they can be without touching each other or the sides: how much it is enlarged is found by halving
      reach(room) {
        const W = room.w / 2 - 0.05, H = Math.min(0.86, room.h / 2.1), out = small * 1.15, most = Math.min(W, H) / (out + (n < 2 ? 0 : small * 2.9));
        let s = 0;
        for (let i = 1; i < 14; i++) { const more = s + most / 2 ** i; if (n < 2 || girth(W / more - out, H / more - out) > n * small * 2.14) s = more; }
        wide = n < 2 ? 0 : W / s - out; tall = n < 2 ? 0 : H / s - out;
        const near = deep * s / 3.2; // the lower ones are nearer, so they look bigger and further down
        low = -tall * near;
        long = Math.min(1.5, (wide - out) * 1.6);
        return [W / s, H / s / (1 + near), H / s / (1 - near), s];
      },
      push: 0.05, // what you point at has to stay where it is
      turn: sway(0.02, 0, 0.12, 0.25),
    };
  };
  const projects = wheel(() => rows('.ws-projects'), { small: 0.22, deep: 0.5, pace: 0.16, says: '~/projects' });
  const research = wheel(() => rows('.ws-research'), { small: 0.3, deep: 0.45, pace: 0.2, says: '~/research' });

  /* ------------------------------------------------------------------
     The two flags, in the wind and in their own colours
     ------------------------------------------------------------------ */
  const COLS = 200, ROWS = 14, POLE = -0.98;
  const flag = (wide, tall, ratio, draw) => ({
    make() {
      const cloth = ink(wide, tall, draw, 1300);
      return build([
        [88, () => {
          const [x, y, , , c] = cloth(), u = (x / wide + 0.5) * COLS, v = (0.5 - y / tall) * ROWS, i = Math.min(COLS - 1, Math.floor(u)), j = Math.min(ROWS - 1, Math.floor(v));
          dot((u - i - 0.5) * wide / COLS, -(v - j - 0.5) * tall / ROWS, fuzz() * 0.004, 0, c === 1 ? 0.8 : 1, 0.24, 8 + 10 * (j * COLS + i), [0, 0xf4f4fa, 0x2f62ff, 0xf02848][c]);
        }],
        [7, () => { const [x, z] = circle(0.017); dot(POLE - 0.02 + x, between(-0.8, tall / 2 + 0.2), z, 0.6, 1, 0.08); }],
        [2, () => dot(...add(ball(0.038, 0.5), [POLE - 0.02, tall / 2 + 0.23, 0]), 1, 1.6, 0.15)],
      ], 0.1);
    },
    step(dt, still, t) {
      const w = 3.4, lead = still ? 0 : w * 0.3;
      for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
        const k = i / COLS, a = k * 8.6 - t * w - lead + j / ROWS * 0.9, far = Math.sqrt(k) * 0.14 * (still ? 1 : 1.08);
        at(j * COLS + i, POLE + (k + 0.5 / COLS) * wide * 0.97, tall / 2 - (j + 0.5) / ROWS * tall + 0.1 - k * k * 0.07 + Math.sin(a * 0.5 + 1) * 0.022 * k, Math.sin(a) * far);
      }
      send(COLS * ROWS);
    },
    solid: 1,
    reach: [1.08, tall / 2 + 0.28, 0.8],
    turn: sway(0.05, 0.12, 0.26, 0.35),
  });
  const colour = (c) => tint(0, 1, c); // 1 white, 2 blue, 3 red
  const unionJack = flag(1.96, 0.98, 0.5, (g, W) => { // the same drawing as the small one on the page
    g.scale(W / 60, W / 60);
    const across = (style, w) => { g.strokeStyle = style; g.lineWidth = w; g.beginPath(); g.moveTo(0, 0); g.lineTo(60, 30); g.moveTo(60, 0); g.lineTo(0, 30); g.stroke(); }, cross = (style, w) => { g.fillStyle = style; g.fillRect(30 - w / 2, 0, w, 30); g.fillRect(0, 15 - w / 2, 60, w); };
    g.fillStyle = colour(2); g.fillRect(0, 0, 60, 30);
    across(colour(1), 6);
    g.save(); g.clip(new Path2D('M30 15h30v15zv15H0zH0V0zV0h30z')); across(colour(3), 4); g.restore();
    cross(colour(1), 10); cross(colour(3), 6);
  });
  const tricolour = flag(1.8, 1.2, 2 / 3, (g, W, H) => [1, 2, 3].forEach((c, i) => { g.fillStyle = colour(c); g.fillRect(0, H * i / 3, W, H / 3 + 1); }));

  return {
    sine, adder, dna, flask, atom, dovetail, books, runner: haste, gunslinger: ultrakill,
    tiles, seashell, fish, kitty, orbit, clock, projects, research, 'union-jack': unionJack, tricolour,
  };
});
