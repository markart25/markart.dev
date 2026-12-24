// dust/scaling.js — the plot of /research/scaling-laws/: the four models, parameters across on a log scale and
// bits per character up, from 3 to 4. Loaded when it is asked for, like things.js.
//
// The demo on the page asks what a model costs once its weights are sent too. Then every ball rises by its weights,
// spread over a text as long as the slider says (Dust.paid), the scale makes room for it, and a ring goes round the
// ball that is lowest. Over the pane, at 8 bits, a model is bigger than the text itself. Point at the floor, or at
// what the page says of it, and the scale begins at 0: the drop as it really is.

window.Dust.more(({ build, dot, ball, box, strand, word, add, between, fuzz, oneOf, upTo, part, rnd, sway, at, send, lit }) => {
  const TAU = Math.PI * 2, GONE = 30, FLOOR = -0.78, TALL = 1.6;
  const ENDLESS = 9.5; // the text is this long, as a power of ten, when nobody asks for the weights: then they come to nothing
  // what is on the page's table, from tools/research/results/scaling.json: as much ball as there are parameters, in the colours of the demo's bars
  const MODELS = [[16, 15024, 3.8109], [32, 48480, 3.6346], [64, 170688, 3.5644], [128, 636288, 3.1454]]
    .map(([width, params, bits], i) => ({ name: `${width}`, params, bits, x: Math.log10(params) - 4.99, r: 0.0021 * Math.cbrt(params), colour: (i + 1) / 4 }));
  const [first, , , last] = MODELS, slope = Math.log(last.bits / first.bits) / Math.log(last.params / first.params);
  const cost = (m, long) => m.bits + m.params * 8 / 10 ** long;

  // everything that can move rides on bodies: how many of what, and where theirs begin
  let all = 0;
  const some = (n) => (all += n) - n, LINE = 60, STEM = 112, RUNG = 72, DASH = 104, RING = 150;
  const balls = some(4), marks = some(4), lines = some(3 * LINE), ghosts = some(3 * LINE), stems = some(4 * STEM), rungs = some(4 * RUNG), trend = some(DASH), ring = some(RING), pane = some(1), ticks = some(9);
  // the scale: how many bits the floor is at, and how many go up from there
  function scale(long, on) {
    const most = Math.min(8, Math.max(...MODELS.map((m) => cost(m, long)))) - 3, range = Math.max(1, most * (1.14 + 0.036 * most));
    return on?.includes('plain') ? [0, Math.max(9.2, range * 1.6)] : on?.includes('floor') ? [0, (range + 3) * 1.075] : [3, range];
  }
  // puts all of them where they are for a text of 10 ** long characters, at a byte a weight
  function pose(long, [from0, range], put) {
    const now = MODELS.map((m) => cost(m, long)), asked = long < 9;
    const y = (bits) => FLOOR + (Math.min(8, bits) - from0) / range * TALL + (bits > 8 ? 0.26 * (1 - Math.exp((8 - bits) / 9)) : 0); // over the pane there is no scale any more
    const up = now.map(y), low = MODELS.map((m) => y(m.bits)), best = now.indexOf(Math.min(...now));
    MODELS.forEach((m, i) => {
      put(balls + i, m.x, up[i], 0);
      put(marks + i, asked ? m.x : GONE, low[i], 0);
      for (let j = 0; j < STEM; j++) { const h = FLOOR + j * 0.014; put(stems + i * STEM + j, h < low[i] ? m.x : GONE, h, 0); }
      for (let j = 0; j < RUNG; j++) { const h = low[i] + 0.01 + j * 0.02; put(rungs + i * RUNG + j, h < up[i] ? m.x : GONE, h, 0); }
      const next = MODELS[i + 1];
      if (!next) return;
      const far = Math.hypot(next.x - m.x, up[i + 1] - up[i]), from = m.r / far, to = 1 - next.r / far; // from ball to ball, not into them
      for (let j = 0; j < LINE; j++) {
        const k = (j + 0.5) / LINE, f = from + (to - from) * k;
        put(lines + i * LINE + j, m.x + (next.x - m.x) * f, up[i] + (up[i + 1] - up[i]) * f, 0);
        put(ghosts + i * LINE + j, asked ? m.x + (next.x - m.x) * k : GONE, low[i] + (low[i + 1] - low[i]) * k, 0);
      }
    });
    for (let j = 0; j < DASH; j++) { // four to a dash
      const x = first.x + (last.x - first.x) * ((j >> 2) + 0.2 + j % 4 * 0.2) * 4 / DASH, h = y(first.bits * 10 ** ((x - first.x) * slope));
      put(trend + j, asked || Math.hypot(last.x - x, up[3] - h) < last.r ? GONE : x, h, 0);
    }
    put(pane, y(8) < 1 ? 0 : GONE, y(8), 0);
    for (let j = 0; j < 9; j++) { const h = y(j); put(ticks + j, h > FLOOR - 0.01 && h < 0.9 ? -1 : GONE, h, 0); }
    return [MODELS[best].x, up[best], asked && now[best] < 8 ? MODELS[best].r + 0.045 : 0]; // where the ring goes, and how wide it is there
  }

  const wide = (text) => { // a word of Onest, for 1 high
    const g = document.createElement('canvas').getContext('2d');
    g.font = '800 300px Onest';
    const b = g.measureText(text);
    return (b.actualBoundingBoxRight + b.actualBoundingBoxLeft) / (b.actualBoundingBoxAscent + b.actualBoundingBoxDescent);
  };
  let long = ENDLESS, axis = scale(ENDLESS), halo = [0, 0, 0], round = 0, off = halo, since = 0; // round: which ball the ring is on, off: how far it still has to go, since: how long the scale has been asked for all of it
  const plot = {
    make() {
      const spots = [];
      pose(ENDLESS, scale(ENDLESS), (i, ...p) => { spots[i] = p; });
      const specks = MODELS.map((m) => { const n = Math.round(m.params / 1000); return Array.from({ length: n }, (_, i) => { const y = 1 - (i + 0.5) / n * 2, q = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * q, y, Math.sin(a) * q]; }); });
      const print = (n, high) => word(`${n}`, high * wide(`${n}`)), names = MODELS.map((m) => print(m.name, 0.135)), digits = Array.from({ length: 9 }, (_, n) => print(n, 0.12)), plain = word('plain text', 0.46);
      const area = MODELS.reduce((sum, m) => sum + m.r ** 2, 0);
      let rides = true;
      // a dot on body i. In the ring of small shapes on the home page nothing moves it, so there it stands where it would be
      const on = (i, [x, y, z], colour, bright, size, leaps, own) => {
        if (rides) dot(x, y, z, colour, bright, size, (leaps ? 5 : 8) + 10 * i, own);
        else if (!spots[i] || spots[i][0] === GONE) aBall();
        else dot(x + spots[i][0], y + spots[i][1], z, colour, bright, size, 0, own);
      };
      function aBall() { // a speck for every thousand parameters, lit from above
        let k = rnd() * area, i = 0;
        while ((k -= MODELS[i].r ** 2) > 0 && i < 3) i++;
        const m = MODELS[i], speck = rnd() < 0.72, u = speck ? specks[i][upTo(specks[i].length)] : ball(1), shine = Math.max(0, u[0] * -0.35 + u[1] * 0.6 + u[2] * 0.7);
        part(m.name);
        on(balls + i, add(u.map((v) => v * m.r), speck ? ball(0.007 + 0.09 * m.r / Math.sqrt(specks[i].length) * 2, 0.2) : [0, 0, 0]), m.colour, (speck ? 0.35 : 0.12) + shine * (speck ? 1.1 : 0.4), 0.1);
      }
      const parts = [
        [15, aBall],
        [6, () => { const i = upTo(4), m = MODELS[i], [x, y] = names[i](); part(m.name); on(balls + i, [x, y + m.r + 0.125, fuzz() * 0.008], m.colour, 1.25, 0.1); }],
        [12, () => { const i = upTo(3); part(`step-${i + 1}`); on(lines + i * LINE + upTo(LINE), [fuzz() * 0.011, fuzz() * 0.009, fuzz() * 0.009], (i + 1.5) / 4, 1.35, 0.14); }],
        [6, () => { const i = upTo(4); part(MODELS[i].name); on(stems + i * STEM + upTo(STEM), [fuzz() * 0.004, between(-0.007, 0.007), fuzz() * 0.004], MODELS[i].colour, 0.8, 0, true); }],
        [9, () => { const i = upTo(4), [x, , z] = box(0.062, 0, 0.062, 1); part(`weights-${MODELS[i].name}`); on(rungs + i * RUNG + upTo(RUNG), [x, fuzz() * 0.003, z], 0, 0.85, 0.05, true, 0x858c9e); }],
        [3, () => { const i = upTo(3 * LINE); part('measured'); on(ghosts + i, [fuzz() * 0.011, fuzz() * 0.008, fuzz() * 0.004], (Math.floor(i / LINE) + 1.5) / 4, 0.6, 0, true); }],
        [2, () => { const i = upTo(4); part('measured'); on(marks + i, ball(0.018, 0.2), MODELS[i].colour, 1.1, 0.1, true); }],
        [3, () => { part('trend'); on(trend + upTo(DASH), [fuzz() * 0.011, fuzz() * 0.007, fuzz() * 0.004], 0.1, 1, 0.05, true); }],
        [5, () => on(ring + upTo(RING), [fuzz() * 0.007, fuzz() * 0.007, fuzz() * 0.007], 1, 1.5, 0.15, true)],
        [6, () => { const [x, , z] = box(2.05, 0, 1.2, 1), line = rnd() < 0.45; part('plain'); on(pane, [line ? between(-1, 1.05) : x + 0.025, fuzz() * 0.003, line ? fuzz() * 0.004 : z], 0, line ? 1.4 : 0.8, 0.1, true); }],
        [3, () => { const [x, y] = plain(); part('plain'); on(pane, [x - 0.73, y - 0.068, fuzz() * 0.004], 0, 1.1, 0.05, true); }],
        [5, () => { const i = oneOf([0, 1, 2, 3, 3, 3, 4, 4, 4, 5, 6, 7, 8]), [x, y] = digits[i](), line = rnd() < 0.25; part('up'); on(ticks + i, line ? [between(-0.02, 0.02), fuzz() * 0.003, 0] : [x - 0.08, y, fuzz() * 0.006], 0.6, 1.1, 0.08, true); }],
        [8, () => { const up = rnd() < 0.45; part(up ? 'up' : 'across'); dot(...strand([-1, FLOOR, 0], up ? [-1, FLOOR + TALL + 0.04, 0] : [1.05, FLOOR, 0], 0.005), 0.6, 1.1, 0.08); }],
        [16, () => { const v = rnd() < 0.5, a = upTo(13) / 6 - 1, b = between(-1, 1); part('floor'); dot((v ? a : b) * 1.025 + 0.025, FLOOR - 0.01, (v ? b : a) * 0.6, 0.2, 0.5); }],
      ];
      const shape = build(parts, 0.15);
      rides = !!shape.more;
      const { names: known } = shape;
      if (rides) { // one name for the four stacks of weights: the parts get their numbers here
        const stacks = MODELS.map((m) => `weights-${m.name}`);
        stacks.forEach((n) => known.set(n, known.size + 1));
        known.set('weights', stacks.map((n) => known.get(n)));
      }
      return shape;
    },
    step(dt, still) {
      const to = window.Dust.paid ?? ENDLESS, k = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed));
      long += (to - long) * k(4);
      const on = lit();
      since = on?.some((n) => n === 'floor' || n === 'plain') ? since + dt : 0;
      const now = scale(long, since < 0.25 && !still ? null : on); // not for a pointer on its way across
      axis = axis.map((v, i) => v + (now[i] - v) * k(6));
      let [x, y, r] = pose(long, axis, at);
      if (!r) [x, y] = halo; // nobody asks, or plain text is the smallest: it closes where it is
      if (round !== (r && x)) { round = r && x; off = halo[2] > 0.03 ? [halo[0] - x, halo[1] - y, halo[2] - r] : [0, 0, -r]; }
      off = off.map((v) => v * (1 - k(9)));
      halo = [x, y, r].map((v, i) => v + off[i]);
      for (let j = 0; j < RING; j++) { const a = j / RING * TAU; at(ring + j, halo[2] > 0.03 ? halo[0] + Math.cos(a) * halo[2] : GONE, halo[1] + Math.sin(a) * halo[2], 0); }
      send(all);
    },
    reach: ({ y, h }) => (h > 1 ? [1.17, 1, 1.05] : y > 0 ? [1.17, 1.22, 0.95] : [1.17, 1, 1.25]), // on a phone it is far from the middle of the window, and perspective takes what is near further out
    turn: sway(0.2, -0.26, 0.24, 0.22),
    push: 0.05, // what you point at has to stay where it is
  };

  return { '/research/scaling-laws/': plot };
});
