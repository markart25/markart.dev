// dust/drift.js — the number on the 404 page, made of sand. The wind takes a little off it all the time.
// Sweep over it, with the mouse or a finger, or click it, and what you blow off drifts away; leave it alone and
// the wind brings it back.
// Loaded when it is asked for, like things.js.

window.Dust.more(({ build, dot, word, between, fuzz, upTo, part, rnd, sway, pointer, sight, letGo, X, Y, Z, send }) => {
  const MOST = 12600, LOOSE = 3600, CELL = 0.0138, GONE = 30, LAYERS = [0.13, 0.065, -0.065];
  const lists = (n, size) => Array.from({ length: n }, () => new Float32Array(size));
  // a grain is what lies in one small cell of the number: where it belongs, where it is, how fast it goes, since when and how long it is away
  const [hx, hy, hz, x, y, z, vx, vy, vz, since, away] = lists(11, MOST), state = new Uint8Array(MOST), HOME = 0, BLOWN = 1, BACK = 2;
  // and what the wind carries off the top of it all the time: from where, how far, and when
  const [sx, sy, far, phase, was] = lists(5, LOOSE);
  let n = 0, flow = 0, time = 0, stirred = -9, from = null, turning = false, puff = null, finger = null; // from: where the pointer was a frame ago. finger: where one is, while it is on the screen

  // thousands of sines a frame: read from a table, a full turn in 4096 steps
  const table = Float32Array.from({ length: 4096 }, (_, i) => Math.sin(i / 2048 * Math.PI)), sin = (a) => table[(a * 651.8986) & 4095];

  // blows away what lies within `wide` of the line from a to b: along it by (dx, dy), and out from it
  function blow([ax, ay], [bx, by], wide, dx = 0, dy = 0) {
    const lx = bx - ax, ly = by - ay, long = lx * lx + ly * ly || 1e-9, puffed = !dx && !dy;
    for (let i = 0; i < n; i++) {
      const px = x[i] - ax, py = y[i] - ay, k = Math.max(0, Math.min(1, (px * lx + py * ly) / long)), ox = px - k * lx, oy = py - k * ly, far = ox * ox + oy * oy;
      if (far > wide * wide) continue;
      const d = Math.sqrt(far) + 1e-4, near = 1 - d / wide;
      if (near < 0.3 - 0.3 * sin(i * 7.3)) continue; // a ragged edge
      const out = puffed ? (0.4 + 2.1 * near) * (0.6 + 0.4 * rnd()) : 0.3, along = 0.3 + 0.5 * near * rnd();
      vx[i] = ox / d * out + dx * along + fuzz() * 0.35;
      vy[i] = oy / d * out + dy * along + fuzz() * 0.35 + 0.17;
      vz[i] = between(-0.3, 0.8);
      if (state[i] !== BLOWN) { state[i] = BLOWN; away[i] = 1.6 + rnd() * 1.8; }
      since[i] = stirred = time;
    }
  }

  const calm = matchMedia('(prefers-reduced-motion: reduce)'), onIt = (e) => window.Dust.info().scene === '404' && e.target.matches?.('#dust, html, body, main');
  // the place in the number that is at this point of the window
  function spot(e) {
    const [eye, p] = sight(e.clientX, e.clientY) || [], k = eye && (eye[2] - LAYERS[0]) / (eye[2] - p[2]);
    return eye ? [0, 1].map((i) => eye[i] + (p[i] - eye[i]) * k) : null;
  }
  addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') turning = [e.clientX, e.clientY]; // a drag with the mouse turns it, that is no sweep
    else if (e.isPrimary && onIt(e) && !calm.matches) { letGo(); finger = spot(e); } // a finger's drag is one: it has no other way to
  });
  addEventListener('pointermove', (e) => {
    if (finger && e.isPrimary) finger = spot(e);
    if (!e.buttons) turning = false; // let go where the page couldn't see it
  }, { passive: true });
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => {
    if (e.isPrimary) finger = null;
    if (turning) turning = Math.hypot(e.clientX - turning[0], e.clientY - turning[1]) > 5 ? 'was' : false;
  });
  addEventListener('click', (e) => {
    if (turning === 'was') turning = false; else if (onIt(e) && window.Dust.under(e.clientX, e.clientY) === '404') puff = spot(e);
  });

  const number = {
    make() {
      const pick = word('404', 1.9, '800 500px Onest', -20), cells = new Map();
      n = 0;
      state.fill(HOME);
      const grain = (px, py, layer) => {
        const i = Math.floor(px / CELL), j = Math.floor(py / CELL), key = ((i + 200) * 400 + j + 200) * 3 + layer;
        let g = cells.get(key);
        if (g === undefined) {
          if (n === MOST) return upTo(n);
          cells.set(key, (g = n++));
          x[g] = hx[g] = (i + 0.5) * CELL; y[g] = hy[g] = (j + 0.5) * CELL; z[g] = hz[g] = LAYERS[layer];
        }
        return g;
      };
      for (let i = 0; i < LOOSE; i++) {
        let p;
        do p = pick(); while (rnd() * 0.72 < 0.36 - p[1]); // most of it comes off the top
        [sx[i], sy[i]] = p;
        far[i] = between(0.25, 1);
        was[i] = phase[i] = rnd();
      }
      return build([
        [72, () => {
          const [px, py] = pick(), k = rnd(), layer = k < 0.4 ? 0 : k < 0.7 ? 1 : 2, g = grain(px, py, layer);
          part('404');
          dot(px - hx[g], py - hy[g], layer ? between(-0.065, 0.065) : 0, 0.5 + px * 0.5, layer ? 0.55 : 1.5, 0.15, 5 + 10 * g);
        }],
        [18, () => { const i = upTo(LOOSE), b = 0.006 + far[i] * 0.008; dot(fuzz() * b, fuzz() * b, fuzz() * b, 0.5 + sx[i] * 0.5, 0.95 - far[i] * 0.45, 0.1, 5 + 10 * (MOST + i)); }],
      ], 0.2);
    },
    step(dt, still, t) {
      time = t;
      const gust = 1 + 0.5 * Math.sin(t * 0.61) * Math.sin(t * 0.23 + 1), p = finger || pointer();
      if (!still) {
        flow += dt * gust * 0.27;
        const dx = p && from ? (p[0] - from[0]) / dt : 0, dy = p && from ? (p[1] - from[1]) / dt : 0, fast = Math.hypot(dx, dy), k = Math.min(1, 3.2 / fast);
        if (fast > 0.9 && !turning) blow(from, p, (finger ? 0.15 : 0.1) + Math.min(0.07, fast * 0.012), dx * k, dy * k);
        if (puff) blow(puff, puff, 0.42);
      }
      from = p;
      puff = null;
      const quiet = t - stirred > 0.9, wx = 0.55 * gust, wy = 0.42 * gust, takes = dt * 1.7;
      for (let i = 0; i < n; i++) {
        const now = state[i];
        if (now === HOME) continue;
        const s = t - since[i];
        if (still) { state[i] = HOME; x[i] = hx[i]; y[i] = hy[i]; z[i] = hz[i]; } else if (now === BLOWN) { // the wind takes it along, and it isn't the same everywhere
          vx[i] += (wx + 0.4 * sin(y[i] * 3.1 + t * 0.9 + z[i] * 3) - vx[i]) * takes;
          vy[i] += (wy + 0.4 * sin(x[i] * 2.7 - t * 0.7) - vy[i]) * takes;
          vz[i] -= vz[i] * dt * 1.2;
          x[i] += vx[i] * dt; y[i] += vy[i] * dt; z[i] += vz[i] * dt;
          if (quiet && s > away[i]) { // back it comes, from where the wind does
            state[i] = BACK; since[i] = t;
            x[i] = vx[i] = between(-2.7, -1.75); y[i] = vy[i] = hy[i] - between(0.1, 0.8); z[i] = vz[i] = between(-0.4, 0.5); // from here on: where it started
            away[i] = (hx[i] - vx[i]) / between(1.1, 1.5);
          }
        } else {
          const k = Math.min(1, s / away[i]), left = (1 - k) * (1 - k), wave = k * left * 0.5;
          x[i] = hx[i] + (vx[i] - hx[i]) * left;
          y[i] = hy[i] + (vy[i] - hy[i]) * left + wave * sin(k * 7 + vy[i] * 4);
          z[i] = hz[i] + (vz[i] - hz[i]) * left;
          if (k === 1) state[i] = HOME;
        }
      }
      X.set(x); Y.set(y); Z.set(z);
      for (let i = 0; i < LOOSE; i++) {
        const k = (phase[i] + flow) % 1, u = k * k * far[i], j = MOST + i;
        X[j] = k < was[i] ? GONE : sx[i] + u * 0.55 + sin(sy[i] * 5 + t * 1.1 + u * 4) * 0.12 * u; // out of sight for one frame, or it would fly back to where it starts
        Y[j] = sy[i] + u * 0.75 + sin(sx[i] * 4 - t * 0.9 + u * 5) * 0.1 * u;
        Z[j] = 0.08 + sin(i * 2.4) * 0.3 * u;
        was[i] = k;
      }
      send(MOST + LOOSE);
    },
    reach: [1.13, 0.42, 0.42],
    push: 0.3,
    turn: sway(0, 0, 0.22, 0.3),
  };

  return { 404: number };
});
