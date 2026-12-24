// dust/school.js — the rest of the subjects in the about section: geography, French and English. Maths, the
// sciences, CS and DT are in things.js, which says how these are written. Loaded when one of them is asked for.
//
// Everything here is worked out from numbers: the hills are made up, the tower has the measures of the real one.

window.Dust.more(({ build, dot, ball, circle, strand, box, add, between, fuzz, side, upTo, oneOf, part, rnd, mul, rx, ry, rz, sway, at, send }) => {
  const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  // how long it has been there: these begin at the beginning whenever they come up
  const since = () => { let last = -9, from = 0; return (t) => { if (t - last > 0.5 || t < last) from = t; last = t; return t - from; }; };
  // a random point of a line of many short pieces, each as likely as it is long: `out` is x, y, x, y of each
  function along(out) {
    const n = out.length / 4, sums = new Float32Array(n);
    for (let i = 0; i < n; i++) sums[i] = (sums[i - 1] || 0) + Math.hypot(out[i * 4 + 2] - out[i * 4], out[i * 4 + 3] - out[i * 4 + 1]);
    return () => {
      const want = rnd() * sums[n - 1], k = rnd();
      let lo = 0, hi = n - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
      return [mix(out[lo * 4], out[lo * 4 + 2], k), mix(out[lo * 4 + 1], out[lo * 4 + 3], k)];
    };
  }

  /* ------------------------------------------------------------------
     Geography: a map whose contour lines rise to the heights they stand for
     ------------------------------------------------------------------ */
  // the hills, on a square from -1 to 1. Every dot rides at one of STEPS heights, so the whole land can be pressed flat
  const HILLS = [[0.3, -0.22, 0.38, 0.33, 1], [-0.42, 0.3, 0.3, 0.36, 0.66], [0.52, 0.5, 0.28, 0.24, 0.42], [-0.55, -0.6, 0.3, 0.26, 0.3], [0.0, 0.05, 0.9, 0.9, 0.12]];
  const land = (x, z) => HILLS.reduce((h, [a, b, c, d, up]) => h + up * Math.exp(-(((x - a) / c) ** 2) - ((z - b) / d) ** 2), 0) + 0.02 * Math.sin(x * 7 + z * 3) + 0.018 * Math.sin(z * 9 - x * 4);
  const STEPS = 64, LINES = 9, DROPS = 10, WIDE = 0.86, HIGH = 0.74, FOOT = -0.26, TOP = 1.12, level = (h) => Math.max(0, Math.min(STEPS - 1, Math.round(h / TOP * (STEPS - 1))));
  let rivers = null;
  function water() { // it runs downhill, from two springs to the edge of the map
    return (rivers ||= [[0.02, 0.02], [0.34, 0.46]].map(([x, z]) => {
      const way = [];
      for (let i = 0, a = 0, b = 0; i < 400 && Math.max(Math.abs(x), Math.abs(z)) < 1; i++) {
        way.push([x, z]);
        const e = 0.01, dx = land(x + e, z) - land(x - e, z), dz = land(x, z + e) - land(x, z - e), l = Math.hypot(dx, dz) || 1;
        a = a * 0.7 - dx / l; b = b * 0.7 - dz / l;
        const m = Math.hypot(a, b) || 1;
        x += a / m * 0.012; z += b / m * 0.012;
      }
      return way;
    }));
  }
  const clock = since();
  const contours = {
    make() {
      const G = 96, at2 = (i) => i / G * 2 - 1, h = [], lines = [];
      for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) h.push(land(at2(i), at2(j)));
      for (let n = 1; n <= LINES; n++) { // where the land crosses that height, square by square
        const l = n / (LINES + 0.6) * TOP, out = [];
        for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
          const p = j * (G + 1) + i, [a, b, c, d] = [h[p], h[p + 1], h[p + G + 2], h[p + G + 1]].map((v) => v - l), cut = [];
          if (a * b < 0) cut.push(at2(i + a / (a - b)), at2(j));
          if (b * c < 0) cut.push(at2(i + 1), at2(j + b / (b - c)));
          if (d * c < 0) cut.push(at2(i + d / (d - c)), at2(j + 1));
          if (a * d < 0) cut.push(at2(i), at2(j + a / (a - d)));
          if (cut.length >= 4) out.push(...cut.slice(0, 4));
        }
        lines.push({ l, pick: along(out), long: out.length });
      }
      const all = lines.reduce((s, l) => s + l.long, 0), some = () => { let k = rnd() * all, i = 0; while ((k -= lines[i].long) > 0 && i < LINES - 1) i++; return i; };
      const ways = water(), put = (x, z, h, colour, bright, size, y = 0) => dot(x * WIDE, y, z * WIDE, colour, bright, size, 8 + 10 * level(h));
      return build([
        [40, () => { const i = some(), [x, z] = lines[i].pick(), k = i / (LINES - 1), thick = i % 4 === 3; put(x + fuzz() * 0.003, z + fuzz() * 0.003, lines[i].l, 0.3 + k * 0.7, thick ? 1.9 : 1.15, thick ? 0.22 : 0.08); }], // every fourth is a thicker one, as on a real map
        [24, () => { const x = between(-1, 1), z = between(-1, 1), v = land(x, z); put(x, z, v, 0.12 + v * 0.6, 0.3 + v * 0.35, 0); }],
        [8, () => { const way = oneOf(ways), i = upTo(way.length - 1), k = rnd(), [x, z] = [0, 1].map((c) => mix(way[i][c], way[i + 1][c], k) + fuzz() * 0.008); put(x, z, land(x, z), 0, 1.3, 0.1, 0.004); }],
        [2, () => { const n = upTo(DROPS); dot(...ball(0.017, 0.3), 0.12, 2, 0.25, 5 + 10 * (STEPS + n)); }],
        [10, () => { const n = upTo(5) / 2 - 1, k = between(-1, 1), [x, z] = rnd() < 0.5 ? [n, k] : [k, n]; dot(x * WIDE, FOOT - 0.012, z * WIDE, 0.3, Math.abs(n) === 1 ? 1 : 0.4, 0.04); }], // the squares of the map
        [3, () => { const [x, z] = HILLS[upTo(2)], y = rnd(), r = 0.03 * (1 - y); put(x + between(-r, r), z + between(-r, r), land(x, z), 1, 2, 0.3, y * 0.075); }], // the two tops
      ], 0.1);
    },
    step(dt, still, t) {
      const s = clock(t), k = still ? 1 : s < 14 ? ease((s - 0.7) / 1.7) : 1 - (ease((s - 14) % 13 / 1.6) - ease(((s - 14) % 13 - 3.2) / 1.8)); // flat at first, then up, and now and then flat again for a moment
      const y = (h) => FOOT + h / TOP * HIGH * k;
      for (let i = 0; i < STEPS; i++) at(i, 0, y(i / (STEPS - 1) * TOP), 0);
      const ways = water();
      for (let i = 0; i < DROPS; i++) { const way = ways[i % ways.length], [x, z] = way[Math.floor(((i / DROPS + (still ? 0 : t * 0.07)) % 1) * way.length)]; at(STEPS + i, x * WIDE, y(land(x, z)) + 0.012, z * WIDE); }
      send(STEPS + DROPS);
    },
    turn: sway(0.72, -0.5, 0.42, 0.22),
    reach: [1.12, 0.72, 0.8],
  };

  /* ------------------------------------------------------------------
     French: the Eiffel Tower, in its own metres, and its lifts
     ------------------------------------------------------------------ */
  const M = 1.94 / 330, FLOOR = [57.6, 115.7, 276.1], ends = 186; // a metre; the three platforms; where the four legs have become one
  const outer = (y) => 61.6 * Math.exp(-y / 101) + 0.9, inner = (y) => (y < ends ? 37.4 * Math.exp(-y / 90) * (1 - (y / ends) ** 5) : 0); // how far out a leg is at that height, on both of its sides
  const tower = {
    make() {
      const up = (x, y, z) => [x * M, y * M - 0.96, z * M], corner = (o, i, y) => [o ? outer(y) : inner(y), i ? outer(y) : inner(y)], CORNERS = [[1, 1], [1, 0], [0, 0], [0, 1]];
      const rows = []; // where the lattice has its bars across: closer together where it is narrower
      for (let y = 0; y < FLOOR[2]; y += Math.max(4.6, (outer(y) - inner(y)) * 0.62)) rows.push(y);
      const wider = () => { for (;;) { const n = upTo(rows.length - 1); if (rnd() < 0.16 + outer(rows[n]) / 62) return n; } }; // the long ones need more dots
      const around = ([x, z]) => { const q = upTo(4); return q === 0 ? [x, z] : q === 1 ? [-z, x] : q === 2 ? [-x, -z] : [z, -x]; }; // one of the four
      const put = (x, y, z, bright, size = 0.05) => { const [a, b] = around([x, z]); dot(...up(a, y, b), 0.22 + y / 330 * 0.7, bright, size); };
      const square = (r, y, thick) => { const k = between(-r, r); return rnd() < 0.5 ? [k, y + fuzz() * thick, r] : [r, y + fuzz() * thick, k]; };
      return build([
        [28, () => { const y = FLOOR[2] * Math.pow(rnd(), 1.5), [o, i] = y < ends ? oneOf(CORNERS) : [1, 1], [x, z] = corner(o, i, y); put(x + fuzz() * 0.35, y, z + fuzz() * 0.35, 1.3 - y / 500, 0.1); }],
        [30, () => { // the crosses between two of a leg's corners
          const n = wider(), y0 = rows[n], y1 = rows[n + 1], one = y0 >= ends, c = upTo(4), a = one ? [1, 1] : CORNERS[c], b = one ? [1, 1] : CORNERS[(c + 1) % 4], k = rnd(), y = mix(y0, y1, k);
          const p = corner(...a, y), q = corner(...b, y), u = rnd() < 0.5 ? 1 - k : k;
          if (one) put(mix(-p[0], p[0], u), y, p[1], 0.75, 0); else put(mix(p[0], q[0], u), y, mix(p[1], q[1], u), 0.7, 0);
        }],
        [8, () => { const y = rows[wider()], c = upTo(4), p = y < ends ? corner(...CORNERS[c], y) : [outer(y), outer(y)], q = y < ends ? corner(...CORNERS[(c + 1) % 4], y) : [-outer(y), outer(y)], k = rnd(); put(mix(p[0], q[0], k), y, mix(p[1], q[1], k), 0.7, 0); }],
        [11, () => { const n = rnd() < 0.62 ? 0 : 1, y = FLOOR[n], r = outer(y) + [2.4, 1.6][n]; put(...square(r, y + oneOf([-3, 0, 1.6]), 0.3), 1.5, 0.12); }],
        [5, () => { const n = rnd() < 0.6 ? 0 : 1, y = FLOOR[n], r = outer(y) + 1, p = square(r * Math.sqrt(rnd()), y, 0.4); put(...p, 0.45, 0); }],
        [9, () => { const a = rnd() * Math.PI, r = 37 + oneOf([0, 0, 4.5]); put(r * Math.cos(a), 2 + r * Math.sin(a), outer(2 + r * Math.sin(a)), 1.3, 0.08); }], // the arch under the first of them, 74 metres wide and 39 high
        [3, () => { const a = (upTo(40) + 0.5) / 40 * Math.PI, r = between(37, 41.5), y = 2 + r * Math.sin(a); put(r * Math.cos(a), y, outer(y), 0.7, 0); }],
        [4, () => { const y = FLOOR[2] + between(-2, 9), r = y < FLOOR[2] + 4 ? 8.4 : 5; put(...square(r, y, 0.2), 1.5, 0.12); }],
        [2, () => { const y = between(285, 330); put(fuzz() * 0.8, y, fuzz() * 0.8, 1.6, 0.12); }],
        [3, () => { const r = 25, p = [mix(inner(0) - 1, outer(0) + 1, rnd()), between(-5, 0), mix(inner(0) - 1, outer(0) + 1, rnd())]; put(...p, 0.6, 0.03, r); }], // the four feet
        [2.4, () => { const n = upTo(3); dot(...ball(0.021, 0.3), 1, 2, 0.35, 8 + 10 * n); }],
      ], 0.12);
    },
    step(dt, still, t) { // two lifts in the legs, as far as the second platform, and one from there to the top
      const go = (s) => { const k = ((s % 2) + 2) % 2, a = k > 1 ? 2 - k : k; return ease((a - 0.12) / 0.76); };
      const leg = (k, a, b) => { const y = FLOOR[1] * k, r = (outer(y) + inner(y)) / 2; return [r * a * M, y * M - 0.96, r * b * M]; };
      at(0, ...leg(still ? 0.3 : go(t / 7), 1, 1));
      at(1, ...leg(still ? 0.7 : go(t / 7 + 1.1), -1, 1));
      at(2, 0, mix(FLOOR[1], FLOOR[2], still ? 0.5 : go(t / 8 + 0.4)) * M - 0.96, 0);
      send(3);
    },
    turn: sway(0.1, 0.42, 0.5, 0.2),
    reach: [0.52, 1.06, 1.02],
  };

  /* ------------------------------------------------------------------
     English: a quill writes a line of Hamlet. The ink comes down out of the feather, and goes back up into it
     ------------------------------------------------------------------ */
  // joined-up letters, each in one stroke: points of a smooth line, the height of an x is 1. `next`: where the next letter begins
  const HAND = {
    t: { p: [[0, 0.1], [0.3, 0.8], [0.52, 1.62], [0.44, 0.9], [0.4, 0.25], [0.56, 0.0], [0.82, 0.14]], next: 0.92, bar: [[0.1, 1.12], [0.45, 1.2], [0.84, 1.18]] },
    o: { p: [[0.02, 0.3], [0.3, 0.86], [0.62, 1.0], [0.3, 0.86], [0.16, 0.42], [0.42, 0.0], [0.78, 0.36], [0.74, 0.86], [0.56, 1.0], [0.8, 0.84], [1.06, 0.88]], next: 1.12, high: 1 },
    b: { p: [[0, 0.1], [0.36, 0.9], [0.62, 1.75], [0.5, 2.05], [0.34, 1.6], [0.26, 0.6], [0.36, 0.06], [0.7, 0.14], [0.82, 0.6], [0.62, 0.92], [0.78, 0.74], [1.02, 0.78]], next: 1.08, high: 1 },
    e: { p: [[0, 0.16], [0.34, 0.44], [0.58, 0.78], [0.44, 1.0], [0.2, 0.72], [0.2, 0.24], [0.46, 0.0], [0.8, 0.2]], next: 0.88 },
    r: { p: [[0, 0.12], [0.2, 0.72], [0.34, 1.16], [0.42, 0.98], [0.6, 0.9], [0.72, 0.86], [0.64, 0.42], [0.72, 0.02], [0.98, 0.2]], next: 1.04 },
    n: { p: [[0, 0.14], [0.2, 0.84], [0.3, 0.96], [0.3, 0.5], [0.24, 0.02], [0.4, 0.66], [0.66, 1.0], [0.8, 0.78], [0.76, 0.24], [0.88, 0.0], [1.14, 0.18]], next: 1.22 },
  };
  const LINE = ['to be, or', 'not to be'], TALL = 0.215, SLANT = 0.22, PIECES = 720, SLICES = 40;
  let ink = null;
  function writing() { // the whole of it as PIECES short pieces: where each is, and when the pen is there
    if (ink) return ink;
    const strokes = [], line = (points) => { // a smooth line through them
      const out = [], n = points.length;
      for (let i = 0; i < n - 1; i++) {
        const [a, b, c, d] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(n - 1, i + 2)]];
        for (let k = 0; k < 14; k++) { const u = k / 14; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u ** 3))); }
      }
      return out.concat([points[n - 1]]);
    };
    LINE.forEach((words, row) => {
      let x = 0;
      const first = strokes.length;
      for (const word of words.split(' ')) {
        let run = [], bars = [], up = 0;
        for (const c of word) {
          if (c === ',') { bars.push([[x + 0.06, 0.1], [x + 0.12, 0.0], [x, -0.36]]); x += 0.2; continue; }
          const { p, next, bar, high } = HAND[c];
          run.push(...p.slice(run.length ? 1 : 0).map(([a, b], i) => [x + a, up && i < 1 ? Math.max(b, 0.62) : b]));
          if (bar) bars.push(bar.map(([a, b]) => [x + a, b]));
          x += next; up = high;
        }
        strokes.push(line(run), ...bars.map(line));
        x += 0.62;
      }
      const wide = x - 0.62;
      for (const s of strokes.slice(first)) for (const p of s) { p[0] = (p[0] - wide / 2 + p[1] * SLANT) * TALL; p[1] = p[1] * TALL + (row ? -0.62 : 0.02); }
    });
    // the pen goes at one speed on the paper, and a little faster over it
    const legs = [];
    let when = 0, long = 0, from = null;
    for (const s of strokes) {
      if (from) when += Math.max(0.12, Math.hypot(s[0][0] - from[0], s[0][1] - from[1]) / 2.6);
      for (let i = 1; i < s.length; i++) { const l = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); legs.push({ a: s[i - 1], b: s[i], at: long, l, when }); long += l; when += l / 1.55; }
      from = s.at(-1);
    }
    const pieces = [];
    for (let i = 0, n = 0; i < PIECES; i++) {
      const mid = (i + 0.5) / PIECES * long;
      while (n < legs.length - 1 && legs[n].at + legs[n].l < mid) n++;
      const g = legs[n], k = (mid - g.at) / g.l;
      const u = 0.25 + (i * 0.618034 % 1) * 0.7; // where in the feather it waits: spread out evenly, without a pattern
      pieces.push({ x: mix(g.a[0], g.b[0], k), y: mix(g.a[1], g.b[1], k), when: g.when + k * g.l / 1.55, u, barb: barb(u, i % 8 < 5 ? 1 : -1, Math.sqrt(i * 0.754878 % 1)) });
    }
    return (ink = { pieces, legs, long, all: when });
  }
  // where the nib is after s seconds of writing, and how high over the paper
  function nib(s) {
    const { legs, all } = writing();
    if (s <= 0) return [...legs[0].a, 0];
    if (s >= all) return [...legs.at(-1).b, 0];
    let lo = 0, hi = legs.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (legs[mid].when <= s) lo = mid; else hi = mid - 1; }
    const g = legs[lo], k = (s - g.when) / (g.l / 1.55), n = legs[lo + 1];
    if (k <= 1 || !n) return [mix(g.a[0], g.b[0], Math.min(1, k)), mix(g.a[1], g.b[1], Math.min(1, k)), 0];
    const u = (s - g.when - g.l / 1.55) / (n.when - g.when - g.l / 1.55);
    return [mix(g.b[0], n.a[0], ease(u)), mix(g.b[1], n.a[1], ease(u)), 0.07 * Math.sin(Math.PI * u)];
  }
  // the feather stands in slices, from the nib (0) to its tip (1), so that it can bend
  const LONG = 1.2, bow = (u) => [0.1 * u + 0.3 * u * u, 1.03 * u - 0.11 * u * u, 0.3 * u].map((v) => v * LONG);
  // from the shaft to a place on a barb: they leave it at a slant, on its right (1) and left (-1) side, k of the way out. Two have come apart
  function barb(u, s, k) {
    const a = bow(u - 0.01), b = bow(u + 0.01), l = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (b[0] - a[0]) / l, y = (b[1] - a[1]) / l, up = (u - 0.24) / 0.76;
    const wide = 0.2 * Math.pow(Math.sin(Math.PI * Math.min(1, up * 0.84 + 0.13)), 0.7) * (1 - 0.3 * up) * (s > 0 ? 1 : 0.6) * (1 - 0.55 * Math.exp(-(((u - (s > 0 ? 0.52 : 0.68)) / 0.014) ** 2))), o = wide * k;
    return [y * s * o + x * o, -x * s * o + y * o, -o * 0.35]; // as far along as it is out
  }
  const quillClock = since();
  let bend = [0, 0], was = null;
  const quill = {
    make() {
      const { pieces, long } = writing(), piece = long / PIECES;
      const slice = (u, dx, dy, dz, colour, bright, size) => { const n = Math.max(0, Math.min(SLICES - 1, Math.round(u * (SLICES - 1)))), p = bow(u), q = bow(n / (SLICES - 1)); dot(p[0] - q[0] + dx, p[1] - q[1] + dy, p[2] - q[2] + dz, colour, bright, size, 8 + 10 * (PIECES + n)); };
      return build([
        [26, () => { const i = upTo(PIECES), p = pieces[i], q = pieces[i + 1] || p, k = Math.hypot(q.x - p.x, q.y - p.y) < piece * 2 ? rnd() : 0; dot((q.x - p.x) * k + fuzz() * 0.006, (q.y - p.y) * k + fuzz() * 0.006, 0, 0.55 + p.x * 0.4, 1.8, 0.16, 8 + 10 * i); }],
        [17, () => { const s = side(), n = upTo(96), u = 0.24 + (n + 0.5) / 96 * 0.76, k = Math.sqrt(rnd()); slice(u, ...barb(u, s, k), 0.35 + u * 0.6, 0.4 + 0.45 * k, 0.02); }], // the barbs
        [5, () => { const u = rnd() * 0.97, r = 0.011 * (1 - u * 0.7); slice(u, fuzz() * r, fuzz() * r, fuzz() * r, 0.95, 1.3, 0.1); }], // the shaft
        [1.2, () => { const u = rnd() * 0.05, r = u * 0.24; slice(u, between(-r, r), between(-r, r) * 0.4, 0, 1, 1.8, 0.14); }], // the nib
        [6, () => { const n = upTo(2); dot(between(-0.98, 0.98), (n ? -0.62 : 0.02) + fuzz() * 0.002, -0.004, 0.2, 0.3, 0); }], // what it writes on
      ], 0.12);
    },
    step(dt, still, t) {
      const { pieces, all } = writing(), s = quillClock(t), loop = all + 9.5, now = still ? all + 1 : s < 0.9 ? -1 : (s - 0.9) % loop, back = now > all + 6.4; // it writes, waits, and takes the ink back up
      const [nx, ny, nz] = now < 0 ? nib(0) : back ? nib(all).map((v, i) => mix(v, nib(0)[i], ease((now - all - 7) / 1.6)) + (i === 2 ? 0.2 * Math.sin(Math.PI * ease((now - all - 7) / 1.6)) : 0)) : nib(now);
      const rest = now > all && !back ? ease((now - all) / 0.8) : 0, x = nx + rest * 0.05, y = ny - rest * 0.02, z = nz + rest * 0.05;
      // its tip comes after: it is light, and the air holds it
      if (!was || still) was = [x, y];
      const soft = still ? 1 : 1 - Math.exp(-dt * 5);
      bend = [bend[0] + ((x - was[0]) * 1.1 - bend[0]) * soft, bend[1] + ((y - was[1]) * 0.8 - bend[1]) * soft];
      was = [mix(was[0], x, 1 - Math.exp(-dt * 7)), mix(was[1], y, 1 - Math.exp(-dt * 7))];
      const shaft = (u) => { const [a, b, c] = bow(u), k = u * u; return [x + a - bend[0] * k, y + b - bend[1] * k, z + c]; };
      for (let i = 0; i < SLICES; i++) at(PIECES + i, ...shaft(i / (SLICES - 1)));
      for (let i = 0; i < PIECES; i++) {
        const p = pieces[i];
        if (now >= p.when && !back) { at(i, p.x, p.y, 0); continue; }
        const [a, b, c] = shaft(p.u);
        at(i, a + p.barb[0], b + p.barb[1], c + p.barb[2]);
      }
      send(PIECES + SLICES);
    },
    turn: sway(-0.12, 0.1, 0.22, 0.24),
    reach: [1.36, 1.3, 0.8],
  };

  return { contours, tower, quill };
});
