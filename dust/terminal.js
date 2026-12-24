// dust/terminal.js — what `snake`, `figlet` and `rm -rf` in the terminal turn the dust into. Loaded when one of
// them is asked for, like things.js. The names have to be in MORE in shapes.js too.
//
// The game itself is in term.js. While one is on, Desk.snake says what there is to see:
// { cols, rows, body: [[x, y], …] from the head on, food, steps, round, pace, state, won }.
// Without one (`dust snake`) the snake finds its food by itself.

window.Dust.more(({ build, dot, ball, ink, tint, between, fuzz, side, upTo, rnd, mul, rx, ry, sway, X, Y, Z, send, level }) => {
  const TAU = Math.PI * 2, { Desk = {} } = window;
  const mix = (a, b, k) => a + (b - a) * k, clip = (k) => Math.max(0, Math.min(1, k)), ease = (k) => { k = clip(k); return k * k * (3 - 2 * k); };

  /* ------------------------------------------------------------------
     Snake
     ------------------------------------------------------------------ */
  // The snake is made of blocks of dust, each as long as a cell of the board. The food is the next one: it falls
  // together where the food lies, and once it is eaten it goes down the snake and becomes its end
  const BLOCKS = 48, RINGS = 10, ACROSS = 8, EACH = RINGS * ACROSS, BODY = BLOCKS * EACH, HEAD = 190, SKIN = 150, EYE = 14, HALO = 44, MANY = BODY + HEAD + HALO;
  const AWAY = 0, SNAKE = 1, FOOD = 2, REMAINS = 3; // what a block is just now
  const chance = Float32Array.from({ length: MANY * 3 }, () => Math.random());
  const role = new Uint8Array(BLOCKS + 1), at0 = new Float32Array(BLOCKS + 1).fill(-9), anew = new Uint8Array(BLOCKS + 1), eaten = new Float32Array(BLOCKS + 1).fill(-9); // since when, whether that is new, and when it was eaten. The last one is the head
  const place = [0, 1, 2].map(() => new Float64Array(MANY)), speed = [0, 1, 2].map(() => new Float64Array(MANY)), off = [0, 1, 2].map(() => new Float32Array(MANY)), rest = [0, 1, 2].map(() => new Float32Array(MANY));
  const TIME = [0.9, 0.55, 0.5, 0.9]; // how long it takes to get to its new place

  // the head: a skin, two eyes and a tongue, seen from above and looking to the right, in cells
  const skull = Array.from({ length: HEAD }, (_, i) => {
    if (i < SKIN) { const r = Math.sqrt((i + 0.5) / SKIN), a = i * 2.39996, x = r * Math.cos(a), y = r * Math.sin(a); return [x * 0.68 + 0.06, y * 0.5 * (1 - x * 0.24), Math.sqrt(1 - r * r) * 0.42 + 0.06]; }
    if (i < SKIN + 2 * EYE) { const k = i - SKIN, j = k % EYE, z = 1 - (j + 0.5) / EYE, a = j * 2.4, r = Math.sqrt(1 - z * z) * 0.115; return [0.2 + r * Math.cos(a), (k < EYE ? 1 : -1) * 0.29 + r * Math.sin(a), 0.42 + z * 0.1]; }
    const k = (i - SKIN - 2 * EYE) / (HEAD - SKIN - 2 * EYE - 1), fork = Math.max(0, k - 0.55); // along the tongue
    return [k, (i % 2 ? 1 : -1) * fork * 0.34, 0.12];
  });

  /* ---------- playing by itself ---------- */
  const self = { cols: 24, rows: 14, body: [], food: [0, 0], steps: 0, round: 0, pace: 125, state: 'run' };
  const same = (a, b) => a[0] === b[0] && a[1] === b[1], SIDES = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function feed() { do self.food = [Math.floor(Math.random() * self.cols), Math.floor(Math.random() * self.rows)]; while (self.body.some((b) => same(b, self.food))); }
  function restart() {
    [self.cols, self.rows] = innerWidth < 900 ? [16, 14] : [24, 14];
    self.body = Array.from({ length: 5 }, (_, i) => [8 - i, 7]);
    self.round--; // the terminal's count up
    self.steps = 0;
    self.state = 'run';
    feed();
  }
  function think() { // the shortest way to the food, or if there is none to wherever there is most room
    const { cols, rows, body, food } = self, taken = new Set(body.slice(0, -1).map(([x, y]) => y * cols + x)), from = new Map(), queue = [body[0]];
    const free = ([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows && !taken.has(y * cols + x), near = ([x, y]) => SIDES.map(([a, b]) => [x + a, y + b]).filter(free);
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      if (same(at, food)) { let c = at; while (!same(from.get(`${c}`), body[0])) c = from.get(`${c}`); return c; }
      for (const n of near(at)) if (!from.has(`${n}`)) { from.set(`${n}`, at); queue.push(n); }
    }
    const room = (start) => { const seen = new Set([`${start}`]), todo = [start]; while (todo.length && seen.size < 90) for (const n of near(todo.pop())) if (!seen.has(`${n}`)) { seen.add(`${n}`); todo.push(n); } return seen.size; };
    return near(body[0]).map((n) => [room(n), n]).sort((a, b) => b[0] - a[0])[0]?.[1];
  }
  function move() {
    const to = think();
    if (!to) { self.state = 'over'; return; }
    self.steps++;
    self.body = [to, ...self.body];
    if (same(to, self.food)) feed(); else self.body.pop();
  }
  let clock = 0;
  function roam(dt) {
    clock += dt * 1000;
    if (self.state === 'over') { if (clock > 2600) { clock = 0; restart(); } return; }
    if (clock > self.pace) { clock %= self.pace; move(); }
  }

  /* ---------- where every clump of it goes ---------- */
  let trail = [], along = 1, slip = [0, 0], facing = 0, cell = 0.1, wide = 1, tall = 0.9, loose = 0.1, seen = {}, lastT = -9; // trail: the cells the head was in, the latest first. along: how far it is into the last one. loose: how much the board sways
  // The point of its way k cells back from the last cell, and which way it went there. It passes through the middle of every
  // side between two cells, so it goes round the corners
  const spot = [0, 0, 1, 0];
  function way(k) {
    const i = Math.max(0, Math.min(trail.length - 2, Math.floor(k + 0.5))), [cx, cy] = trail[i], [bx, by] = trail[i + 1];
    if (!i) { spot[0] = mix(cx, bx, k); spot[1] = mix(cy, by, k); spot[2] = cx - bx; spot[3] = cy - by; return; }
    const [ax, ay] = trail[i - 1], s = i + 0.5 - k, r = 1 - s, mx = (cx + bx) / 2, my = (cy + by) / 2, nx = (cx + ax) / 2, ny = (cy + ay) / 2;
    spot[0] = r * r * mx + 2 * s * r * cx + s * s * nx; spot[1] = r * r * my + 2 * s * r * cy + s * s * ny;
    const tx = r * (cx - mx) + s * (nx - cx), ty = r * (cy - my) + s * (ny - cy), long = Math.hypot(tx, ty) || 1;
    spot[2] = tx / long; spot[3] = ty / long;
  }
  // The dots hang on springs (34 and 10.2 in dust.js) and would come late, which no game can have. So it works out where
  // clump i has to be pulled to be at that place in this very frame
  let dt1 = 0.016, atOnce = true;
  function put(i, j, to) {
    const out = j === 0 ? X : j === 1 ? Y : Z, p = place[j], v = speed[j];
    if (atOnce) { out[i] = p[i] = to; v[i] = 0; return; }
    const now = (to - p[i]) / dt1;
    out[i] = p[i] + ((now - v[i]) / dt1 + 10.2 * v[i]) / 34;
    p[i] = to; v[i] = now;
  }
  // the same, but coming from where it was when its block became something else
  function send1(i, b, t, x, y, z) {
    if (anew[b]) { off[0][i] = place[0][i] - x; off[1][i] = place[1][i] - y; off[2][i] = place[2][i] - z; }
    const k = (t - at0[b]) / TIME[role[b]];
    if (k < 1.3) { const left = 1 - (role[b] === REMAINS ? 1 - (1 - clip(k)) ** 3 : ease(k * 1.3 - chance[i] * 0.3)); x += off[0][i] * left; y += off[1][i] * left; z += off[2][i] * left; }
    put(i, 0, x); put(i, 1, y); put(i, 2, z);
  }
  const become = (b, what, t) => { if (role[b] !== what) { role[b] = what; at0[b] = t; anew[b] = 1; } };

  function follow(g, t) { // what the game did since the last frame
    const { body, food, steps, round } = g, used = Math.min(body.length - 1, BLOCKS - 1);
    if (g !== self && (round !== seen.round || (g.state === 'run' && seen.state !== 'run'))) level(); // it isn't played on a board that stands askew
    if (round !== seen.round) {
      const [end, before] = [body[body.length - 1], body[body.length - 2]], out = [1, 2, 3].map((k) => [end[0] + (end[0] - before[0]) * k, end[1] + (end[1] - before[1]) * k]);
      trail = [...body, ...out];
      along = 1; slip = [0, 0];
      facing = Math.atan2(body[0][1] - body[1][1], body[0][0] - body[1][0]);
      eaten.fill(-9);
      role.fill(9); // none of them is where it was
      for (let b = 0; b < BLOCKS; b++) become(b, b < used ? SNAKE : b === used ? FOOD : AWAY, t);
      become(BLOCKS, SNAKE, t);
    } else if (steps !== seen.steps) {
      way(1 - along);
      const was = [spot[0] + slip[0], spot[1] + slip[1]], since = steps - seen.steps;
      trail = body.concat(trail.slice(body.length - since, body.length - since + 3));
      along = 0;
      way(1);
      slip = [was[0] - spot[0], was[1] - spot[1]]; // it can't know of a corner before you turn: it slides over to the round way
      if (body.length > seen.long) { const b = Math.min(seen.long - 1, BLOCKS - 1); eaten[b] = t; become(b, SNAKE, t); eaten[BLOCKS] = t; }
      become(used, FOOD, t);
    }
    if (`${food}` !== `${seen.food}` && role[used] === FOOD) { at0[used] = t; anew[used] = 1; } // in a very long one it is always the same block
    if (g.state === 'over' && !g.won && seen.state !== 'over') { for (let b = 0; b <= BLOCKS; b++) if (role[b] === SNAKE) become(b, REMAINS, t); }
    seen = { round, steps, food: [...food], long: body.length, state: g.state };
  }

  const snake = {
    make() {
      if (!Desk.snake && self.state !== 'run' || !self.body.length) restart();
      if (!Desk.snake) while (self.body.length < 11) { move(); if (self.state === 'over') restart(); } // not a beginner
      const { cols, rows } = Desk.snake || self;
      cell = 1.8 / rows; wide = cols * cell / 2; tall = 0.9;
      const c = cell, colour = (b) => 0.5 + 0.47 * Math.sin(b * 0.42 + 0.9), w = wide + c * 0.42, h = tall + c * 0.42, bend = c * 0.8;
      // round the board: a low wall with round corners
      const edge = () => {
        const sides = [w - bend, h - bend, w - bend, h - bend], long = 4 * (w - bend + h - bend), corner = TAU * bend;
        if (rnd() < corner / (corner + long)) { const a = rnd() * TAU; return [Math.sign(Math.cos(a)) * (w - bend) + Math.cos(a) * bend, Math.sign(Math.sin(a)) * (h - bend) + Math.sin(a) * bend]; }
        return rnd() < sides[0] / (sides[0] + sides[1]) ? [between(-1, 1) * sides[0], side() * h] : [side() * w, between(-1, 1) * sides[1]];
      };
      return build([
        [60, () => { // seen from above its back is bright and its sides are not, and there is a diamond on every block
          const i = upTo(BODY), b = Math.floor(i / EACH), r = Math.floor(i % EACH / ACROSS), a = i % ACROSS, s = Math.abs((a + 0.5) / ACROSS * 2 - 1), mark = s < 0.8 * (1 - Math.abs(r - 4.5) / 5);
          dot(...ball(0.066 * c, 0), clip(colour(b + r / RINGS) + (mark ? 0.26 : 0)), mark ? 1.35 : 0.5 + 0.55 * Math.sqrt(1 - s * s), mark ? 0.16 : 0.08, 8 + 10 * i);
        }],
        [6, () => { const i = upTo(SKIN), r = Math.sqrt((i + 0.5) / SKIN); dot(...ball(0.06 * c, 0), colour(-1.4), 0.6 + 0.75 * Math.sqrt(1 - r * r), 0.12, 8 + 10 * (BODY + i)); }],
        [1.6, () => dot(...ball(0.04 * c, 0), 1, 2.4, 0.3, 8 + 10 * (BODY + SKIN + upTo(2 * EYE)), -3)],
        [0.5, () => dot(...ball(0.03 * c, 0), 1, 1.4, 0.2, 8 + 10 * (BODY + SKIN + 2 * EYE + upTo(HEAD - SKIN - 2 * EYE)))],
        [1.6, () => dot(...ball(0.035 * c, 0), 1, 1.5, 0.2, 8 + 10 * (BODY + HEAD + upTo(HALO)))],
        [13, () => { const x = (1 + upTo(cols - 1)) * c - wide, y = (1 + upTo(rows - 1)) * c - tall; dot(x + fuzz() * 0.035 * c, y + fuzz() * 0.035 * c, 0, 0.3 + x / wide * 0.25, 0.75, 0.06); }],
        [6, () => { const x = between(-w, w), y = between(-h, h); dot(x, y, 0, 0.3 + x / w * 0.25, 0.22); }],
        [14, () => { const [x, y] = edge(), k = rnd(), top = k < 0.45; dot(x, y, (top ? 0.34 : k < 0.7 ? 0 : between(0, 0.34)) * c + fuzz() * 0.002, 0.5 + x / w * 0.42, top ? 1.35 : 0.7, 0.1); }],
      ], 0.06);
    },
    step(dt, still, t) {
      const g = Desk.snake || self;
      if (g === self && !still) roam(dt);
      atOnce = still || t - lastT > 0.25 || t < lastT; // or it has been something else in between
      lastT = t;
      dt1 = Math.max(dt, 0.004);
      follow(g, t);
      if (g.state === 'run') along = Math.min(1, along + dt * 1000 / g.pace);
      loose += ((g === self ? 0.1 : 0.015) - loose) * (1 - Math.exp(-dt * 3)); // hardly, while somebody plays on it
      for (const j of [0, 1]) slip[j] *= Math.exp(-dt * 22);

      const c = cell, L = g.body.length, long = L - 1 + 0.25, used = Math.min(L - 1, BLOCKS - 1), stretch = (L - 1) / used, back = 1 - along;
      const sx = (x) => (x + 0.5) * c - wide, sy = (y) => tall - (y + 0.5) * c;
      let gulp = -9; // where in it the last thing it ate is
      for (let b = 0; b < used; b++) { const k = (t - eaten[b]) / (0.35 + L * 0.012); if (k < 1) gulp = mix(0.2, long, k); }
      for (let b = 0; b < BLOCKS; b++) {
        const what = role[b], k = (t - at0[b]) / TIME[what];
        if ((what === AWAY || what === REMAINS) && k > 1.6 && !atOnce) continue; // it lies there
        for (let r = 0; r < RINGS; r++) {
          let w = 0;
          if (what === SNAKE) {
            const down = clip((t - eaten[b]) / (0.35 + L * 0.012));
            let u = 0.25 + (b + (r + 0.5) / RINGS) * stretch;
            if (down < 1) u = mix(0.2, u, down);
            way(u + back);
            const near = Math.max(0, 1 - u / 1.5), end = clip((long - u) / 2.4);
            spot[0] += slip[0] * near; spot[1] += slip[1] * near;
            w = 0.36 * (0.86 + 0.14 * clip(u / 1.6)) * (0.16 + 0.84 * Math.sqrt(end)) + 0.13 * Math.exp(-((u - gulp) ** 2) * 3);
          }
          for (let a = 0; a < ACROSS; a++) {
            const n = b * EACH + r * ACROSS + a, m = n * 3;
            if (what === SNAKE) {
              const s = (a + (r % 2 ? 0.75 : 0.25)) / ACROSS * 2 - 1;
              send1(n, b, t, sx(spot[0] - spot[3] * s * w), sy(spot[1] + spot[2] * s * w), (Math.sqrt(1 - s * s) * w * 0.95 + 0.04) * c);
            } else if (what === FOOD) { // a ball that turns
              const y = 1 - (r * ACROSS + a + 0.5) / EACH * 2, h = (r * ACROSS + a) * 2.39996 + t * 1.6, q = Math.sqrt(1 - y * y) * 0.34;
              send1(n, b, t, sx(g.food[0]) + q * Math.cos(h) * c, sy(g.food[1]) + y * 0.34 * c, (q * Math.sin(h) + 0.36) * c);
            } else if (what === REMAINS) {
              if (anew[b]) { rest[0][n] = place[0][n] + (chance[m] - 0.5) * 2.6 * c * chance[m + 2]; rest[1][n] = place[1][n] + (chance[m + 1] - 0.5) * 2.6 * c * chance[m + 2]; rest[2][n] = chance[m + 2] * 0.1 * c; }
              send1(n, b, t, rest[0][n], rest[1][n], rest[2][n]);
            } else send1(n, b, t, (chance[m] * 2 - 1) * wide, 1.75 + chance[m + 1] * 0.5, 0);
          }
        }
        anew[b] = 0;
      }

      // the head, turned the way it goes
      way(back);
      const hx = spot[0] + slip[0], hy = spot[1] + slip[1], to = Math.atan2(spot[3], spot[2]);
      facing += Math.atan2(Math.sin(to - facing), Math.cos(to - facing)) * (still ? 1 : 1 - Math.exp(-dt * 24));
      const cos = Math.cos(facing), sin = Math.sin(facing), swell = 1 + 0.16 * Math.exp(-(t - eaten[BLOCKS]) * 7), lick = Math.max(0, Math.sin(t * 2.4)) ** 14 * (0.75 + 0.25 * Math.sin(t * 60));
      for (let i = 0; i < HEAD; i++) {
        const n = BODY + i, m = n * 3, [a, b, z] = skull[i], tongue = i >= SKIN + 2 * EYE, x = tongue ? 0.45 + a * (0.12 + 0.62 * lick) : a * swell, y = b * swell;
        if (role[BLOCKS] === REMAINS) {
          if (anew[BLOCKS]) { rest[0][n] = place[0][n] + (chance[m] - 0.5) * 1.8 * c; rest[1][n] = place[1][n] + (chance[m + 1] - 0.5) * 1.8 * c; rest[2][n] = chance[m + 2] * 0.1 * c; }
          send1(n, BLOCKS, t, rest[0][n], rest[1][n], rest[2][n]);
        } else send1(n, BLOCKS, t, sx(hx + x * cos - y * sin), sy(hy + x * sin + y * cos), z * swell * c);
      }
      anew[BLOCKS] = 0;
      for (let i = 0; i < HALO; i++) { // four pieces of a ring round the food
        const n = BODY + HEAD + i, a = (Math.floor(i / 11) + (i % 11) / 10 * 0.5) * TAU / 4 + t * 0.7, r = (0.66 + 0.05 * Math.sin(t * 4)) * c;
        put(n, 0, sx(g.food[0]) + Math.cos(a) * r); put(n, 1, sy(g.food[1]) + Math.sin(a) * r); put(n, 2, 0.1 * c);
      }
      send(MANY);
    },
    reach: () => [(wide + cell * 0.45) * 1.075, (tall + cell * 0.45) * 0.9, (tall + cell * 0.45) * 1.03],
    turn: (t) => mul(rx(-0.3), ry(Math.sin(t * 0.22) * loose)),
    push: 0,
  };

  /* ------------------------------------------------------------------
     figlet: your words, as big as they fit. On a phone that is the strip which comes to the prompt (bring in dust.js)
     ------------------------------------------------------------------ */
  let half = [1, 0.4];
  const figlet = {
    make() {
      const said = (Desk.figlet || 'dust').split('\n').map((l) => l.trim().split(/\s+/)), r = (Desk.roomy?.() && Desk.homeRoom?.()) || { left: 0, right: innerWidth, top: 0, bottom: Math.max(150, innerHeight * 0.3) - 16 }, W = 1400, H = W * (r.bottom - r.top) / (r.right - r.left);
      const FONT = (px) => `800 ${px}px Onest`, g = document.createElement('canvas').getContext('2d');
      g.font = FONT(100);
      let best = null;
      for (let most = 1; most < 60; most++) { // on as many lines as let the letters be biggest
        const lines = said.flatMap((words) => words.reduce((all, w) => { const last = all.length - 1; if (last >= 0 && `${all[last]} ${w}`.length <= most) all[last] += ` ${w}`; else all.push(w); return all; }, []));
        const px = Math.min(W / Math.max(...lines.map((l) => g.measureText(l).width * 0.97)), H / (lines.length * 96 + 14)) * 100;
        if (!best || px > best.px) best = { px, lines };
      }
      const { px, lines } = best, tallest = (lines.length * 0.96 + 0.14) * px, w = 2, h = w * tallest / W;
      const pick = ink(w, h, (c) => {
        c.font = FONT(px); c.letterSpacing = `${-0.03 * px}px`; c.fillStyle = tint(0, 1);
        lines.forEach((l, i) => c.fillText(l, W * 0.01, (i + 0.5) * px * 0.96 + px * 0.05));
      }, W);
      half = [w / 2, h / 2];
      return build([[88, () => { const [x, y] = pick(), front = rnd() < 0.62; dot(x, y, front ? 0.1 + fuzz() * 0.008 : between(-0.12, 0.1), 0.5 + x * 0.47, front ? 1.5 : 0.5, front ? 0.3 : 0.08); }]], 0.1);
    },
    reach: () => [half[0], half[1], half[1]],
    turn: sway(0.02, -0.04, 0.24, 0.3),
  };

  // what `rm -rf` leaves behind: everything has fallen down
  const heap = {
    make: () => build([
      [72, () => { const x = fuzz() * 1.05, z = fuzz() * 0.6, high = 0.5 * Math.exp(-(x * x * 2.6 + z * z * 7)), k = Math.sqrt(rnd()); dot(x, -0.86 + k * high, z, 0.5 + x * 0.5, k > 0.9 ? 0.75 : 0.22, k > 0.9 ? 0.12 : 0.06); }], // you see its skin
      [22, () => { const x = fuzz() * 1.3, z = fuzz() * 0.7; dot(x, -0.86 + rnd() * 0.02, z, 0.5 + x * 0.35, 0.45, 0.08); }],
    ], 0.08),
    reach: [1.3, 0.95, 0.95],
    turn: sway(0.16, 0, 0.12, 0.2),
  };

  return { snake, figlet, heap };
});
