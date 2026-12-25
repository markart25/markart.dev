// dust/gravity.js — the galaxy of /research/nbody/ and what it turns into there: the demo's own bodies
// (demos/nbody.js). Then the five stages the project was built in, with the numbers of its own files, and the
// pairs there are between n bodies. Loaded the first time one of them is asked for, like things.js.
//
// The page hands its simulation in with Dust.remake, as { masses }, and moves it with Dust.bodies:
//   of, mass      which bodies these are, and the mass of each
//   path, lines   how many beads come after them for the path of the one that is followed, and how many for the
//                 gravity lines; a big ball stands between them and the bodies if there is a path
//   sight, letGo  are put on it here, for the page to know what is pointed at and to take over a drag
// While the demo is at one of the first two stages, Dust.lone says where its dot is and where it set out

window.Dust.more(({ build, asOne, dot, ball, box, strand, fuzz, rnd, upTo, mul, rx, ry, at, send, ahead, sight, letGo, masses }) => {
  const TAU = Math.PI * 2, K = 0.039, GONE = 30; // K: from the simulation's units to the dust's. GONE: too far away to be seen
  const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  const galaxy = () => build([
    [78, () => {
      const r = 0.12 + Math.pow(rnd(), 0.8) * 1.12,
        a = upTo(2) * Math.PI - Math.log(r * 6) * 2.3 + (rnd() < 0.25 ? rnd() * TAU : fuzz() * (0.8 - 0.2 * r));
      dot(Math.cos(a) * r, fuzz() * 0.05 * (1.3 - r), Math.sin(a) * r, 1 - r * 0.75, 1.25 - r * 0.55, rnd() * 0.4, 3);
    }],
    [18, () => {
      const p = ball(0.2, 0);
      dot(p[0], p[1] * 0.7, p[2], 1, 1.3, 0.2);
    }],
  ]);

  let was = null;
  const body = (i, kg) => dot(...ball(0.011 + kg * 0.011, 0), 0.15 + (kg - 0.5) * 0.85, 1.1, 0.1, 8 + 10 * i);
  function crowd(sim) {
    const { mass, path = 0, lines = 0 } = sim, n = mass.length;
    Object.assign(sim, { sight, letGo });
    const s = build([
      [100, () => { const i = upTo(n); body(i, mass[i]); }],
      [path && 8, () => dot(...(rnd() < 0.8 ? ball(0.055, 0.8) : ball(0.085, 0.4)), 1, rnd() < 0.8 ? 1.3 : 0.5, 0.25, 5 + 10 * n)],
      [path && 9, () => dot(...ball(0.006, 0), 1, 1.5, 0.1, 5 + 10 * (n + 1 + upTo(path)))],
      [lines && 34, () => dot(...ball(0.004, 0), 0.55, 0.9, 0, 5 + 10 * (n + 1 + path + upTo(lines)))],
    ], 0.08, true);
    s.steady = was?.of === sim.of; // the first time the galaxy flies apart into them, after that only what changes moves
    was = sim;
    return s;
  }

  /* ---------- the stages of the project: how many bodies, whether they move, whether they pull ---------- */
  const MANY = 10000, FEW = 300, apart = (n, k) => Float64Array.from({ length: n * 3 }, () => (Math.random() * 2 - 1) * k);
  let from = null, speed = null;
  const start = () => { from ||= apart(MANY, 20); speed ||= apart(MANY, 1); };
  const clock = () => { let now = 0, last = -9; return (dt, t) => { now = t - last > 0.5 || t < last ? 0 : now + dt; last = t; return now; }; }; // seconds since this shape came up
  const moving = clock(), falling = clock(), pairing = clock();
  const put = (n, p) => { for (let i = 0; i < n; i++) at(i, p[i * 3] * K, p[i * 3 + 1] * K, p[i * 3 + 2] * K); send(n); };
  // the window of the first two: 800 by 600 px, 20 px to a unit, with the origin in its middle
  const screen = [34, () => { const [x, y] = box(40 * K, 30 * K, 0, 1); dot(x, y, fuzz() * 0.004, 0.3 + x * 0.2, 0.8, 0.05); }];
  const one = [30, () => dot(...ball(0.05, 0.5), 0.95, 1.3, 0.2, 8)];

  const swarm = (name, step, since = clock()) => ({
    make() {
      start();
      return asOne(name, [[1, () => { const i = upTo(MANY); dot(...ball(0.0055, 0), 0.55 + from[i * 3 + 1] * 0.022, 1.15, 0.05, 8 + 10 * i); }]], 0.05, true);
    },
    step(dt, still, t) { const s = since(dt, t); step(still ? 5 : s); },
    turn: (t) => mul(rx(0.28), ry(0.5 + Math.sin(t * 0.2) * 0.4)),
    reach: [1.02, 0.95, 0.95],
    solid: 1,
  });

  let pos, vel, acc, kg; // stage 5: 300 bodies, dt 0.01, softening 0.01, masses from 0.5 to 1.5
  function pull() {
    acc.fill(0);
    for (let i = 0; i < FEW; i++) for (let j = i + 1, a = i * 3; j < FEW; j++) {
      const b = j * 3, x = pos[b] - pos[a], y = pos[b + 1] - pos[a + 1], z = pos[b + 2] - pos[a + 2], r2 = x * x + y * y + z * z + 1e-4, k = 1 / (r2 * Math.sqrt(r2)), p = k * kg[j], q = k * kg[i];
      acc[a] += x * p; acc[a + 1] += y * p; acc[a + 2] += z * p;
      acc[b] -= x * q; acc[b + 1] -= y * q; acc[b + 2] -= z * q;
    }
  }

  /* ---------- n bodies are n × (n - 1) / 2 pairs: each one that comes gets a line to all that are there ---------- */
  const MOST = 14, BEADS = 20, seat = Array.from({ length: MOST }, (_, i) => { const a = (i * 5 % MOST) / MOST * TAU; return [Math.sin(a), Math.cos(a), 0]; });
  const pair = (i, j) => MOST + (j * (j - 1) / 2 + i) * BEADS; // where the beads of the line between these two begin, i < j

  return {
    '/research/nbody/': {
      make() {
        const s = masses() && crowd(masses());
        return s?.place ? s : galaxy(); // small ones, in the ring on the first page, are always the galaxy
      },
      turn: (t) => (masses() ? mul(rx(0.28), ry(t * 0.14)) : rx(0.72)),
      push: { valueOf: () => (masses() ? 0.05 : 1) }, // a body has to stay where you point
    },
    'one-static': {
      make: () => build([screen, one], 0.45, true),
      step() { const [x, y] = window.Dust.lone?.('one-static') || [2, 3]; at(0, x * K, y * K, 0); send(1); },
      reach: [0.9, 0.7, 0.7],
    },
    'one-moving': {
      make: () => build([screen, one, [6, () => dot(...ball(0.006, 0), 0.8, 1.2, 0.05, 5 + 10 * (1 + upTo(40)))]], 0.4, true),
      step(dt, still, t) {
        const its = window.Dust.lone?.('one-moving'), [a, b] = its?.slice(2) || [2, 3]; // where it set out
        const s = moving(dt, t) * 3 % 20 * !still + 9 * still, [x, y] = its || [a + s, b + s * 0.5];
        at(0, x > 20 ? GONE : x * K, y * K, 0);
        for (let i = 0; i < 40; i++) at(1 + i, i * 0.45 < x - a - 1 ? (a + i * 0.45) * K : GONE, (b + i * 0.225) * K, 0);
        send(41);
      },
      reach: [0.9, 0.7, 0.7],
    },
    'n-static': swarm('n-static', () => put(MANY, from)),
    'n-moving': swarm('n-moving', (s) => { for (let i = 0; i < MANY * 3; i += 3) at(i / 3, (from[i] + speed[i] * s) * K, (from[i + 1] + speed[i + 1] * s) * K, (from[i + 2] + speed[i + 2] * s) * K); send(MANY); }),
    nbody: {
      make() {
        kg ||= Float64Array.from({ length: FEW }, () => 0.5 + Math.random());
        return asOne('nbody', [[1, () => { const i = upTo(FEW); body(i, kg[i]); }]], 0.08, true);
      },
      step(dt, still, t) {
        if (!falling(dt, t)) { start(); pos = from.slice(0, FEW * 3); vel = speed.slice(0, FEW * 3); acc = new Float64Array(FEW * 3); pull(); }
        const h = Math.min(0.02, dt * 0.6);
        if (!still) {
          for (let i = 0; i < pos.length; i++) { vel[i] += h / 2 * acc[i]; pos[i] += h * vel[i]; }
          pull();
          for (let i = 0; i < pos.length; i++) vel[i] += h / 2 * acc[i];
        }
        put(FEW, pos);
      },
      turn: (t) => mul(rx(0.28), ry(t * 0.14)),
      reach: [1.05, 1.02, 1.02],
    },
    pairs: {
      make: () => asOne('pairs', [
        [24, () => { const i = upTo(MOST); dot(...ball(0.04, 0.4), 0.95, 1.3, 0.2, 5 + 10 * i); }],
        [76, () => {
          const j = 1 + upTo(MOST - 1), i = upTo(j), b = upTo(BEADS), k = (rnd() - 0.5) / (BEADS - 1);
          dot(...[0, 1, 2].map((c) => (seat[i][c] - seat[j][c]) * k + fuzz() * 0.003), 0.15 + j / MOST * 0.7, 1.05, 0.05, 5 + 10 * (pair(i, j) + b));
        }],
      ], 0.2, true),
      step(dt, still, t) {
        const s = pairing(dt, t) % (MOST * 0.6 + 5), there = seat.map((_, i) => (still ? 1 : ease((s - i * 0.6 + 0.9) / 0.6) - ease((s - MOST * 0.6 - 4) / 0.6)));
        const spot = seat.map((p, i) => (there[i] > 0.01 ? p.map((v) => v * (0.92 + (1 - there[i]) * 0.5)) : [GONE, 0, 0]));
        spot.forEach((p, i) => at(i, ...p));
        for (let j = 1; j < MOST; j++) for (let i = 0; i < j; i++) for (let b = 0; b < BEADS; b++) { const k = b / (BEADS - 1) * there[j]; at(pair(i, j) + b, ...[0, 1, 2].map((c) => (there[j] > 0.01 ? spot[j][c] + (spot[i][c] - spot[j][c]) * k : GONE))); }
        send(MOST + MOST * (MOST - 1) / 2 * BEADS);
      },
      turn: (t) => mul(rx(0.1), ry(Math.sin(t * 0.4) * 0.35)),
      reach: [1, 1, 1],
    },
  };
});
