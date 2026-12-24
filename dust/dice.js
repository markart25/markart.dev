// dust/dice.js — what dice-bot throws besides the plain die, which is in shapes.js: a coin, two dice, and a
// die with as many sides as you ask for. Loaded the first time one of them comes up, like things.js. Their
// names have to be in MORE in shapes.js too.
//
// demos/dice.js puts what came up in Dust.thrown, and the thing it names lands on that. A die with up to 120
// sides is the real solid: that many flat sides, as equal as they go, each with its number, and two opposite
// ones add up to the same, as on one you can buy. With more sides than that it is all but a ball.

window.Dust.more(({ N, build, dot, ink, tint, circle, part, rnd, between, fuzz, upTo, mul, rx, ry, sway, STILL, X, Y, Z, at, send, lit, sight, spot }) => {
  const { Dust } = window, TAU = Math.PI * 2, GOLD = (1 + Math.sqrt(5)) / 2;
  const inner = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = ([a, b, c], [x, y, z]) => [b * z - c * y, c * x - a * z, a * y - b * x];
  const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const sum = (list) => list.reduce((s, x) => s + x, 0);
  // 3×3 matrices, column by column as in dust.js: applied, turned back, and a turn by `a` round any axis
  const put = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[3 + i] * y + m[6 + i] * z);
  const undo = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
  const about = ([x, y, z], a) => {
    const c = Math.cos(a), s = Math.sin(a), k = 1 - c;
    return [x * x * k + c, x * y * k + z * s, x * z * k - y * s, x * y * k - z * s, y * y * k + c, y * z * k + x * s, x * z * k + y * s, y * z * k - x * s, z * z * k + c];
  };

  /* ------------------------------------------------------------------
     How they move
     ------------------------------------------------------------------ */
  const ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  // how far a throw has come after t seconds: quick at first, and a small wobble once it lies there
  const come = (t, far, long) => {
    const end = Math.min(1.6, 0.6 * far / long), start = 2 * far / long - end;
    return t < long ? start * t - (start - end) * t * t / (2 * long) : far + end / 13 * Math.exp((long - t) * 7) * Math.sin((t - long) * 13);
  };
  // The dots hang on springs (34 and 10.2, see MOVE in dust.js), so they come late and cut every corner. This says where to
  // send them to have them in place in this very frame, however fast it goes: it knows where they were, and how fast. `age` is how
  // long the shape has been up. In its first second the springs are weak, so until then it only looks a little ahead
  function aimer(n) {
    const was = new Float32Array(n), speed = new Float32Array(n);
    return (list, dt, age, many = n) => {
      const per = 1 / dt, k = per / 34, sure = age > 0.95;
      for (let i = 0; i < many; i++) {
        const here = list[i], before = was[i], v = (here - before) * per, last = speed[i];
        was[i] = here;
        if (sure) { list[i] = before + last * 0.3 + (v - last) * k; speed[i] = v; }
        else if (age && v < 20 && v > -20) { list[i] = here + v * 0.2; speed[i] = v; } else speed[i] = 0; // faster than that it has gone over to another side
      }
    };
  }
  // the one turn that takes `from` to `goal`: [round which axis, how far]
  function turnTo(from, goal) {
    const d = mul(goal, undo(from)), c = Math.max(-1, Math.min(1, (d[0] + d[4] + d[8] - 1) / 2));
    if (c > 0.9999) return [[1, 0, 0], 0];
    const i = [0, 1, 2].reduce((a, b) => (d[b * 4] > d[a * 4] ? b : a)), axis = unit([0, 1, 2].map((j) => (i === j ? d[i * 4] - c : (d[i * 3 + j] + d[j * 3 + i]) / 2)));
    return [inner(axis, [d[5] - d[7], d[6] - d[2], d[1] - d[3]]) < 0 ? axis.map((v) => -v) : axis, Math.acos(c)];
  }
  // how a die lies (now), and the way from there to another side: gently, or thrown. Then it goes round at least once, towards you.
  // One that has only just come up is `fresh`: its dots are still finding their places, so it only turns the last part of the way
  function body(now) {
    const it = { now, way: null, thrown: false };
    it.go = (goal, long, thrown, fresh) => {
      if (fresh) it.now = mul(about(LAST, -1.5), goal);
      let [axis, far] = turnTo(it.now, goal);
      if (thrown && !fresh) { if (axis[0] < 0) { axis = axis.map((v) => -v); far = TAU - far; } far += TAU; }
      it.thrown = thrown;
      it.way = { from: it.now, goal, axis, far, long, t: 0 };
    };
    it.step = (dt, still) => { // true once you can see how it will lie
      const w = it.way;
      if (!w) return false;
      const before = w.t / w.long, k = (w.t += dt) / w.long, there = still || w.t > w.long + (it.thrown ? 0.8 : 0);
      it.now = there ? w.goal : mul(about(w.axis, it.thrown ? come(w.t, w.far, w.long) : w.far * ease(k)), w.from);
      if (there) it.way = null;
      return before < 0.82 && (there || k >= 0.82);
    };
    return it;
  }
  const LAST = unit([1, 0.4, 0]), DRIFT = unit([0.42, 0.55, 0.2]), REST = 6; // the plain die turns on like this last one, and lies still for as long

  // A shape that lands on what was thrown. model() makes one: { dots, roll(now, fresh), step, parts }. If what is up has other sides
  // than what was thrown, it is made again, and the old one stays until then
  const thrown = (name) => (Dust.thrown?.shape === name ? Dust.thrown : null);
  const hold = (names) => { const { scene, base } = Dust.info(); if (scene === base) Dust.hold(names); }; // one you only point at leaves alone what belongs here
  // beside a page a shape stands to the left of the eye. This is how far something at x has to turn to look at it
  const toEye = (x = 0) => { const { offset, size } = spot(); return Math.atan2(-offset[0] - x * size, 3.2); };
  function shape(name, model, how, keyOf = () => '') {
    let next = null, up = null, had = null, asked = null, last = -9, age = 0;
    const wrong = () => { const now = thrown(name); return !!up && !!now && up.key !== keyOf(now); };
    return {
      make() {
        const now = thrown(name);
        next = Object.assign(model(now), { key: keyOf(now) });
        return next.dots;
      },
      needs: () => { if (wrong()) Dust.remake(name, {}); },
      step(dt, still, t) {
        age = t - last > 0.3 ? 0 : age + dt; // 0 when it has only just come up
        last = t;
        if (next && !next.dots.more) { // it is finished, and up from this frame on
          next.follow?.(up);
          up = next;
          next = null;
          age = Math.min(age, 0.5);
        }
        const now = thrown(name);
        if (now && now !== had) {
          if (!wrong()) { had = now; up.roll(now, age < 0.6); } else if (asked !== now) { asked = now; Dust.remake(name, {}); }
        }
        up.step(dt, still, still ? 0 : age, had === now ? now : null);
      },
      part: () => up?.parts?.() || [],
      ...how,
    };
  }

  /* ------------------------------------------------------------------
     The coin. Its two sides are drawn at z = 1 and -1 and pressed together by part 2, its edge by part 3. Part 1
     moves nothing: from that dust.js knows which way they face
     ------------------------------------------------------------------ */
  const SIDES = ['head', 'tail'], WIDE = 0.92, THICK = 0.06, EDGE = 0.6; // EDGE: less than its sides, or it would count as one of them
  function coin() {
    const words = SIDES.map((s) => ink(1.24, 0.62, (g, W, H) => {
      g.fillStyle = tint(0, 1); g.textBaseline = 'alphabetic'; g.letterSpacing = '-4px'; g.font = '800 100px Onest';
      const m = g.measureText(s), up = m.actualBoundingBoxAscent, down = m.actualBoundingBoxDescent, k = Math.min(0.94 * W / m.width, 0.86 * H / (up + down));
      g.translate(W / 2, H / 2); g.scale(k, k); g.fillText(s, 2 - m.width / 2, (up - down) / 2);
    }, 900));
    const legend = ink(2, 2, (g, W) => {
      const r = W / 2, along = (text, step, y, by) => [...text].forEach((c, i) => { g.save(); g.rotate((i - (text.length - 1) / 2) * step); g.fillText(c, 0, y * r + by); g.restore(); });
      g.translate(r, r); g.fillStyle = tint(0, 1); g.textAlign = 'center'; g.font = `800 ${r * 0.125}px Onest`;
      along('DICE-BOT', 0.172, -0.69, 0); along('2026', -0.15, 0.69, 0);
    }, 900);
    // on one of its sides. The second is upside down, so that it is the right way up once the coin has turned over
    const on = (x, y, z, bright, size, more = 0, s = upTo(2)) => { const k = s ? -1 : 1; part(SIDES[s]); dot(x, y * k, z * k, 0.52 + (x * 0.5 + y) * 0.42 + more, bright, size, 2); };
    const dots = build([
      [30, () => { const s = upTo(2), [x, y] = words[s](); on(x, y, 1.3, 1.65, 0.3, 0.1, s); }],
      [11, () => { const [x, y] = legend(); on(x, y, 1.2, 1.35, 0.15, 0.1); }],
      [7, () => { const a = upTo(72) / 72 * TAU, [x, y] = circle(0.013 * Math.sqrt(rnd())); on(Math.cos(a) * 0.815 + x, Math.sin(a) * 0.815 + y, 1.2, 1.3, 0.1); }],
      [15, () => { const [x, y] = circle((rnd() < 0.6 ? WIDE : 0.868) + fuzz() * 0.005); on(x, y, 1.3, 1.45, 0.2, 0.1); }],
      [6, () => { const [x, y] = circle(between(0.868, WIDE)); on(x, y, 1.3, 0.45, 0.1); }],
      [20, () => { const a = rnd() * TAU, r = 0.86 * Math.sqrt(rnd()); on(Math.cos(a) * r, Math.sin(a) * r, 1, 0.12 + 0.6 * Math.cos(a - 0.9) ** 6, 0.2, -0.1); }], // the light runs across it
      [12, () => { const line = rnd() < 0.35, a = line ? rnd() * TAU : (upTo(110) + 0.5 + fuzz() * 0.3) / 110 * TAU; dot(Math.cos(a) * WIDE, Math.sin(a) * WIDE, line ? (rnd() < 0.5 ? -EDGE : EDGE) : between(-EDGE, EDGE), 0.52 + (Math.cos(a) * 0.5 + Math.sin(a)) * 0.35, line ? 1.1 : 0.7, 0.05, 7); }],
    ]);
    const aim = aimer(9);
    let a = 0, from = 0, far = 0, long = 1, t = 9, high = 0, rest = 1, parts = []; // a: how far it has turned: an even number of half turns is heads. high: how much nearer it comes on the way
    const flip = (side, least, seconds, up) => {
      let goal = Math.ceil(a / Math.PI + least - 0.01);
      if ((goal & 1) !== side) goal++;
      from = a; far = goal * Math.PI - a; long = seconds; high = up; t = 0; rest = 2.6;
    };
    return {
      dots,
      roll: (now) => flip(SIDES.indexOf(now.came), 4, 1.5, 0.16),
      step(dt, still, age, now) {
        const side = SIDES.indexOf(SIDES.find((s) => lit()?.includes(s)) || now?.came), lies = Math.round((from + far) / Math.PI) & 1; // what the page is about, or what came up
        if (t > long) { // not while it is in the air
          if (side >= 0 && side !== lies) flip(side, 1, 0.9, 0.05);
          else if (side < 0 && !still && (rest -= dt) < 0) flip(1 - lies, 1, 1.4, 0.03); // nobody has thrown it
        }
        t = still ? 99 : t + dt;
        a = from + (high > 0.1 ? come(t, far, long) : far * ease(t / long));
        const k = Math.min(1, t / long), size = 1 + high * 4 * k * (1 - k), faces = rx(a), m = faces.map((v) => v * size);
        aim(m, dt, age);
        const pressed = (z) => m.map((v, i) => (i > 5 ? v * z : v));
        parts = [faces, pressed(THICK), pressed(THICK / EDGE)];
      },
      parts: () => parts,
    };
  }

  /* ------------------------------------------------------------------
     A solid with n sides
     ------------------------------------------------------------------ */
  const cyc = (a, b, c) => [[a, b, c], [b, c, a], [c, a, b]];
  const KNOWN = { // which way half of the sides face on the dice you can buy. The other half are opposite
    6: cyc(0, 0, 1), 8: [[1, 1, 1], ...cyc(-1, 1, 1)], 10: [0, 1, 2, 3, 4].map((i) => [Math.sin(i * TAU / 5), 0.9, Math.cos(i * TAU / 5)]),
    12: [...cyc(0, 1, GOLD), ...cyc(0, -1, GOLD)], 20: [[1, 1, 1], ...cyc(-1, 1, 1), ...cyc(0, 1 / GOLD, GOLD), ...cyc(0, -1 / GOLD, GOLD)],
    30: [...cyc(0, 0, 1), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].flatMap(([a, b]) => cyc(a / 2, b * GOLD / 2, GOLD * GOLD / 2))],
  };
  // side k of n, as seeds sit in a sunflower: round the ball in a spiral, none much nearer to its neighbours than another
  const seed = (k, n) => { const z = 1 - (2 * k + 1) / n, a = k * TAU / GOLD, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  // n directions, from there on pushing each other away until they are even. An even number of them are pairs of opposites, one after the other
  function spread(n) {
    const twins = n % 2 === 0 && n > 4, m = twins ? n / 2 : n, p = new Float64Array(m * 3), f = new Float64Array(m * 3), room = Math.sqrt(2 * TAU / n);
    const both = (list) => (twins ? list.flatMap((v) => [v, v.map((x) => -x)]) : list);
    if (KNOWN[n]) return both(KNOWN[n].map(unit));
    for (let i = 0; i < m; i++) p.set(seed(i, n), i * 3); // for pairs that is the front half
    for (let rounds = Math.max(18, Math.min(60, 1800 / n)); rounds > 0; rounds--) {
      f.fill(0);
      for (let i = 0; i < m * 3; i += 3) for (let j = 0; j < i; j += 3) for (let s = twins ? -1 : 1; s < 2; s += 2) {
        const x = p[i] - s * p[j], y = p[i + 1] - s * p[j + 1], z = p[i + 2] - s * p[j + 2], q = x * x + y * y + z * z, g = 1 / (q * Math.sqrt(q));
        f[i] += x * g; f[i + 1] += y * g; f[i + 2] += z * g;
        f[j] -= s * x * g; f[j + 1] -= s * y * g; f[j + 2] -= s * z * g;
      }
      for (let i = 0; i < m * 3; i += 3) {
        const v = [p[i], p[i + 1], p[i + 2]], push = [f[i], f[i + 1], f[i + 2]], out = inner(v, push), go = push.map((x, c) => (x - out * v[c]) * 0.1 * room ** 3), less = Math.min(1, 0.25 * room / (Math.hypot(...go) || 1));
        p.set(unit(v.map((x, c) => x + go[c] * less)), i);
      }
    }
    return both(Array.from({ length: m }, (_, i) => [...p.subarray(i * 3, i * 3 + 3)]));
  }
  // its sides as [which way, how far out]. The first n get the numbers: with two it is a thick coin, with three a log, and those need an edge or ends as well
  const ring = (count, out) => Array.from({ length: count }, (_, i) => [[Math.sin(i / count * TAU), 0, Math.cos(i / count * TAU)], out]);
  const sidesOf = (n) => (n === 2 ? [[[0, 1, 0], 0.13], [[0, -1, 0], 0.13], ...ring(36, 1)] : n === 3 ? [...ring(3, 0.52), [[0, 1, 0], 0.66], [[0, -1, 0], 0.66]] : spread(n).map((v) => [v, 1]));

  const clip = (list, a, b, c) => list.flatMap((p, i) => { // what is left of a flat shape where a x + b y <= c
    const q = list[(i + 1) % list.length], P = c - a * p[0] - b * p[1], Q = c - a * q[0] - b * q[1], k = P / (P - Q);
    return [...(P > -1e-9 ? [p] : []), ...((P > 1e-9 && Q < -1e-9) || (P < -1e-9 && Q > 1e-9) ? [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]] : [])];
  });
  // Each side of the solid: { n: which way it faces, d: how far out, u and v: right and up on it, edge: its corners, long: how long its edges
  // are, area, mid: its middle, box: what it fits in }. A number `wide` times as wide as it is high can be `high` high there, and u and v are turned to where that is most
  function cut(sides, wide) {
    return sides.map(([n, d], k) => {
      let u = unit(cross(Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [0, 0, -1], n)), v = cross(n, u), edge = [[-9, -9], [9, -9], [9, 9], [-9, 9]], far = 13;
      for (const close of [true, false]) sides.forEach(([m, e], j) => { // the ones next to it first: most of the others can't reach what is left then
        const turned = inner(m, n), a = inner(m, u), b = inner(m, v), c = e - d * turned;
        if (j === k || turned > 0.7 !== close || far * Math.hypot(a, b) <= c) return;
        edge = clip(edge, a, b, c);
        far = Math.max(...edge.map((p) => Math.hypot(...p)));
      });
      const after = (i) => edge[(i + 1) % edge.length], twice = edge.map((p, i) => p[0] * after(i)[1] - p[1] * after(i)[0]), area = sum(twice) / 2;
      const middle = [0, 1].map((c) => sum(edge.map((p, i) => (p[c] + after(i)[c]) * twice[i])) / (6 * area));
      const walls = edge.map((p, i) => { const [x, y] = unit([after(i)[1] - p[1], p[0] - after(i)[0]]); return [x, y, x * (p[0] - middle[0]) + y * (p[1] - middle[1])]; }); // which way each edge faces, and how far it is from the middle
      const round = edge.map((p) => [p[0] - middle[0], p[1] - middle[1]]);
      let best = { good: 0 };
      for (const way of [...round, ...walls.map((w) => w.slice(0, 2))]) { // with a corner on top, or an edge. Rather along the line that cuts it into two equal halves, and with the longer end on top
        const [x, y] = unit(way), high = Math.min(...walls.map(([p, q, off]) => off / (Math.abs(p * y - q * x) * wide / 2 + Math.abs(p * x + q * y) / 2)));
        const halves = round.every(([a, b]) => { const k = 2 * (a * x + b * y); return round.some(([c, d]) => Math.hypot(k * x - a - c, k * y - b - d) < 0.01); });
        const good = high * (halves ? 1.6 : 1) + (round.includes(way) ? 0.02 * Math.hypot(...way) : 0);
        if (good > best.good + 1e-6) best = { good, high, x, y };
      }
      const { high, x, y } = best, on = ([p, q]) => [p * y - q * x, p * x + q * y], long = edge.map((p, i) => Math.hypot(p[0] - after(i)[0], p[1] - after(i)[1]));
      [u, v] = [u.map((c, i) => c * y - v[i] * x), u.map((c, i) => c * x + v[i] * y)];
      const corners = edge.map(on), [left, low, right, top] = [Math.min, Math.max].flatMap((f) => [0, 1].map((c) => f(...corners.map((p) => p[c]))));
      return { n, d, u, v, high, area, mid: on(middle), edge: corners, box: [left, low, right - left, top - low], long: Object.assign(long, { all: sum(long) }) };
    });
  }

  /* ------------------------------------------------------------------
     What stands on the sides: how wide it is, 1 high, and points of it for each side, `grain` apart. One that has more ink gets more of them
     ------------------------------------------------------------------ */
  // upside down 6 is 9, and 68 is 89. If both are on the die they have a line under them
  const over = (s) => [...s].reverse().map((c) => ({ 0: '0', 1: '1', 6: '9', 8: '8', 9: '6' })[c] || ' ').join('');
  function numbers(list, most) {
    const across = Math.ceil(Math.sqrt(list.length / 2)), down = Math.ceil(list.length / across), size = [], wide = [], points = list.map(() => []); // all of them on one sheet, each in a cell of 1 by 0.5
    const pick = ink(across, down / 2, (g, W) => {
      const c = W / across;
      g.fillStyle = tint(0, 1); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = '800 100px Onest';
      list.forEach((s, i) => {
        const m = g.measureText(s), tall = m.actualBoundingBoxAscent, k = Math.min(0.92 * c / m.width, 0.33 * c / tall);
        size[i] = tall * k / c; wide[i] = m.width / tall;
        g.save(); g.translate((i % across + 0.5) * c, (Math.floor(i / across) + 0.5) * c / 2); g.scale(k, k); g.fillText(s, 0, tall / 2);
        if (over(s) !== s && list.includes(over(s))) g.fillRect(-m.width * 0.42, tall * 0.62, m.width * 0.84, tall * 0.11);
        g.restore();
      });
    }, 1300);
    const grain = Math.sqrt(0.55 * Math.max(...list.map((s) => s.length)) / most), taken = new Set(); // no two in one square of that size, or there would be knots and holes
    for (let i = most * list.length * 4; i > 0; i--) {
      const [x, y] = pick(), p = x + across / 2, q = down / 2 - y * 2, n = Math.floor(q) * across + Math.floor(p);
      if (!points[n] || points[n].length >= most) continue;
      const a = (p % 1 - 0.5) / size[n], b = (0.5 - q % 1) / 2 / size[n], square = (n * 4096 + Math.floor(a / grain + 2048)) * 4096 + Math.floor(b / grain + 2048);
      if (!taken.has(square)) { taken.add(square); points[n].push([a, b]); }
    }
    return { wide: Math.max(...wide), points, grain };
  }
  const C = [[-1, -1], [1, 1]], O = [[-1, 1], [1, -1]], M = [[0, 0]], S = [[-1, 0], [1, 0]], PIPS = [M, C, [...C, ...M], [...C, ...O], [...C, ...O, ...M], [...C, ...O, ...S]];
  const pips = (list, most) => ({ wide: 1, grain: 0.17 / Math.sqrt(most / 6), points: list.map((s) => Array.from({ length: Math.floor(most / 6) * s }, (_, i) => { const [x, y] = PIPS[s - 1][i % s], k = Math.floor(i / s), r = 0.094 * Math.sqrt((k + 0.5) / Math.floor(most / 6)); return [x * 0.259 + Math.cos(k * TAU / GOLD) * r, y * 0.259 + Math.sin(k * TAU / GOLD) * r]; })) });

  /* ------------------------------------------------------------------
     Dice. They are made of some thousand clumps of dots, and where each clump is gets worked out for every frame: that is
     how the sides that face away are hidden, on any solid. A clump has a place on two sides, as good as opposite,
     and is always on the one you see
     ------------------------------------------------------------------ */
  const MOST = N < 1e5 ? 8192 : 16384;
  // `list`: what stands on its sides, `first`: what comes before that in their names. It gets `many` clumps, from number `start` on
  function solid({ list, first = 'side', dotted, size = 0.94 }, start, many) {
    const n = list.length, sides = sidesOf(n), pairs = [], left = new Set(sides.keys());
    for (const i of left) {
      left.delete(i);
      let to = i, least = 2;
      for (const j of left) { const k = inner(sides[i][0], sides[j][0]); if (k < least && i < n === j < n) { least = k; to = j; } }
      left.delete(to);
      pairs.push([i, to]); // an odd one out is its own opposite
    }
    const marks = Math.floor(many * 0.42), lines = Math.floor(many * 0.3), numbered = Math.ceil(n / 2), each = Math.floor(marks / numbered);
    const { wide, points, grain } = (dotted ? pips : numbers)(list, each), faces = cut(sides, wide), full = dotted ? 1 : 0.86;
    const corner = Math.max(...faces.flatMap(({ d, edge }) => edge.map((p) => Math.hypot(d, ...p)))), round = 1 + (corner - 1) * 0.85, scale = size / round;
    const border = ({ edge, long }, _, nth) => { // GOLD and the two in inside(): steps that never fall on the same spot twice, and always into the widest gap
      let k = nth * GOLD % 1 * long.all, i = 0;
      while (k > long[i] && i < long.length - 1) k -= long[i++];
      const p = edge[i], q = edge[(i + 1) % edge.length];
      k /= long[i];
      return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
    };
    const inside = (f, _, nth) => {
      const { edge, box: [left, low, w, h] } = f;
      let x, y;
      if (!nth) f.tried = 0;
      do { f.tried++; x = left + (f.tried * 0.7549 % 1) * w + fuzz() * 0.05; y = low + (f.tried * 0.5698 % 1) * h + fuzz() * 0.05; } while (edge.some((p, i) => { const q = edge[(i + 1) % edge.length]; return (q[0] - p[0]) * (y - p[1]) < (q[1] - p[1]) * (x - p[0]); }));
      return [x, y];
    };
    const places = new Float32Array(many * 6), of = new Uint8Array(many), runs = pairs.map(() => []);
    let i = 0;
    const deal = (until, share, place) => { // clumps for each pair, by how much of this it has
      const all = sum(pairs.map(share)), from = i, total = until - i;
      let before = 0;
      pairs.forEach((pair, p) => {
        before += share(pair, p);
        runs[p].push([i, from + Math.round(total * before / all)]);
        for (let nth = 0, to = from + Math.round(total * before / all); i < to; i++, nth++) {
          of[i] = p;
          for (let s = 0; s < 2; s++) {
            const f = faces[pair[s]], [x, y] = place(f, pair[s], nth), { n: out, u, v } = f, a = out[0] * f.d + u[0] * x + v[0] * y, b = out[1] * f.d + u[1] * x + v[1] * y, c = out[2] * f.d + u[2] * x + v[2] * y;
            const k = scale * (1 + (Math.sqrt(a * a + b * b + c * c) / round) ** 24) ** (-1 / 24), o = i * 6 + s * 3; // the corners are a little round
            places[o] = a * k; places[o + 1] = b * k; places[o + 2] = c * k;
          }
        }
      });
      i = until;
    };
    const both = (what) => ([p, q]) => what(faces[p]) + what(faces[q]);
    deal(marks, (_, p) => (p < numbered ? 1 : 0), (f, k, nth) => { // a 1 needs fewer than a 20. The rest go to its edge
      const p = points[k][nth], tall = f.high * full;
      return p ? [f.mid[0] + p[0] * tall, f.mid[1] + p[1] * tall] : border(f, k, nth);
    });
    deal(marks + lines, both((f) => f.long.all), border);
    deal(many, both((f) => f.area), inside);
    return {
      pairs, places, of, runs, start, many, marks, lines,
      names: list.map((s) => `${first}-${s}`), grain: grain * faces[0].high * full * scale,
      walls: Float32Array.from(faces.flatMap((f) => [...f.n, f.d * scale])), over: new Float32Array(pairs.length), when: Float32Array.from(of, (_, c) => c * GOLD % 1), // over: how many of a pair's clumps are on its second side, 0 to 1. when: from how many on this one is
      front: (k) => { const { u, v, n: out } = faces[k]; return [0, 1, 2].flatMap((c) => [u[c], v[c], out[c]]); }, // turned so that this side is in front and its number upright
    };
  }

  // list: what solid() is told about each. tip: how far they are turned away from you once they lie there. place(i): where each stands
  function dice(list, tip, place = () => [0, 0, 0]) {
    const many = Math.floor(MOST / list.length) - 1, made = list.map((d, i) => solid(d, 1 + i * many, many));
    const bodies = list.map((_, i) => Object.assign(body(about(unit([0.5 - i, 0.8, 0.3]), 0.9 + i * 2)), { side: -1, rest: 0 })), aims = [X, Y, Z].map(() => aimer(MOST));
    const clump = (from, to, wide, tone, bright, small) => () => {
      const d = made[upTo(made.length)], i = from(d) + upTo(to(d) - from(d)), pair = d.of[i], [side] = d.pairs[pair], w = wide || d.grain * 0.8;
      part(d.names[side] || 'edge');
      dot(fuzz() * w, fuzz() * w, fuzz() * w, tone(pair / d.pairs.length), bright, small, 8 + 10 * (d.start + i));
    };
    const dots = build([
      [34, clump(() => 0, (d) => d.marks, 0, () => 1, 1.05, 0.2)],
      [24, clump((d) => d.marks, (d) => d.marks + d.lines, 0.007, (k) => 0.45 + 0.45 * k, 0.6, 0.08)],
      [28, clump((d) => d.marks + d.lines, (d) => d.many, 0.045, (k) => 0.1 + 0.75 * k, 0.15, 0.4)],
    ]);
    let piece = 0;
    for (const { pairs, names } of made) for (const pair of pairs) { piece++; pair.forEach((k) => { if (names[k]) dots.names.set(names[k], piece); }); } // two sides that share their dots light up together
    let lying = [];
    return {
      dots, bodies,
      follow(old) { if (old?.bodies?.length === bodies.length) bodies.forEach((b, i) => { b.now = old.bodies[i].now; }); },
      roll(now, fresh) {
        lying = [];
        hold(); // until it has landed
        bodies.forEach((b, i) => { b.side = list[i].list.indexOf(String([now.came].flat()[i])); b.rest = REST; b.go(this.lies(i), 1.45 + i * 0.3, true, fresh); });
      },
      lies: (i) => mul(mul(ry(toEye(place(i)[0])), mul(rx(tip), ry(-tip))), made[i].front(bodies[i].side)),
      step(dt, still, age) {
        const lights = lit();
        bodies.forEach((b, i) => {
          if (b.step(dt, still) && b.thrown) { lying.push(made[i].names[b.side]); hold(lying); }
          if (b.way) return;
          const k = lights ? made[i].names.findIndex((s) => lights.includes(s)) : -1;
          if (k >= 0 && k !== b.side) { b.side = k; b.go(this.lies(i), 1.1); } // what the page is about comes to the front
          else if (!still && (b.rest -= dt) < 0) {
            if (lying.length) { lying = []; hold(); }
            if (k < 0) { b.side = -1; b.now = mul(about(DRIFT, dt * 0.7 * Math.min(1, -b.rest / 2)), b.now); }
          }
        });
        const eye = (sight(0, 0) || [[0, 0, 3.4]])[0]; // a side shows if the eye is in front of it
        at(0, 0, 0, 0);
        made.forEach(({ pairs, names, walls, over, when, of, runs, places, start }, i) => {
          const m = bodies[i].now, [ax, ay, az] = place(i), from = put(undo(m), [eye[0] - ax, eye[1] - ay, eye[2] - az]), sees = (k) => walls[k * 4] * from[0] + walls[k * 4 + 1] * from[1] + walls[k * 4 + 2] * from[2] - walls[k * 4 + 3], shown = [], gone = [];
          pairs.forEach(([p, q], j) => { // each gets as many as it shows of itself
            const a = sees(p), b = p === q ? -9 : sees(q);
            over[j] = a > 0 && b > 0 ? b / (a + b) : b > a ? 1 : 0;
            if (names[p]) (a > 0 || b > 0 ? shown : gone).push(j);
          });
          for (let c = 0, to = start; c < many; c++, to++) {
            const o = c * 6 + (when[c] < over[of[c]] ? 3 : 0), x = places[o], y = places[o + 1], z = places[o + 2];
            X[to] = m[0] * x + m[3] * y + m[6] * z + ax; Y[to] = m[1] * x + m[4] * y + m[7] * z + ay; Z[to] = m[2] * x + m[5] * y + m[8] * z + az;
          }
          if (shown.length) for (const j of gone) runs[j].forEach(([from, until], what) => { // neither of the two shows: its clumps go to the ones that do
            for (let c = from; c < until; c++) {
              const [first, last] = runs[shown[c % shown.length]][what], as = start + first + Math.floor(c / shown.length) % (last - first), to = start + c;
              X[to] = X[as]; Y[to] = Y[as]; Z[to] = Z[as];
            }
          });
        });
        const used = 1 + made.length * many;
        [X, Y, Z].forEach((coord, i) => aims[i](coord, dt, age, used));
        send(used);
      },
    };
  }

  // More sides than you can tell apart: each is a small disc, and the one that came up is in front, much larger, with its number on it
  function ball({ sides, came }) {
    const R = 0.94, { wide, points: [ink1] } = numbers([came], 9000), tall = Math.min(0.34, 1.05 / wide), clear = Math.min(0.62, Math.hypot(wide, 1.3) * tall / 2 + 0.07), disc = 0.42 * Math.sqrt(2 * TAU / sides), side = `side-${came}`;
    const out = (x, y, lift = 1) => { const z = Math.sqrt(Math.max(0, R * R - x * x - y * y)); return [x * lift, y * lift, z * lift]; };
    const dots = build([
      [52, () => {
        let k, p;
        do { k = upTo(sides); p = seed(k, sides); } while (p[2] > 0 && Math.hypot(p[0], p[1]) * R < clear + disc * 0.8);
        const u = unit(cross(Math.abs(p[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], p)), v = cross(p, u), [x, y] = circle(disc * Math.sqrt(rnd()));
        dot(...unit(p.map((c, i) => c + u[i] * x + v[i] * y)).map((c) => c * R), 0.5 + p[1] * 0.35, 0.55, 0.12, 2);
      }],
      [14, () => { const p = ink1[upTo(ink1.length)]; part(side); dot(...out(p[0] * tall + fuzz() * 0.003, p[1] * tall + fuzz() * 0.003, 1.01), 1, 1, 0.3, 2); }],
      [6, () => { part(side); dot(...out(...circle(clear + fuzz() * 0.004)), 0.85, 1, 0.2, 2); }],
      [6, () => { part(side); dot(...out(...circle(clear * Math.sqrt(rnd()))), 0.3, 0.2, 0.5, 2); }],
    ]);
    const it = body(ry(Math.PI)), aim = aimer(9), lies = () => mul(ry(toEye() - 0.1), rx(0.12));
    let rest = REST, parts = [];
    return {
      dots,
      roll() { // its number is on the back until it comes round
        rest = REST;
        hold();
        it.now = mul(rx(-2.6), lies());
        it.go(lies(), 1.6, true);
      },
      step(dt, still, age) {
        if (it.step(dt, still) && it.thrown) hold([side]);
        if (!it.way && rest < 0 && lit()?.includes(side)) { rest = REST; it.go(lies(), 1.1); } // the page is about it
        else if (!it.way && !still && (rest -= dt) < 0) { if (rest > -dt * 1.5) hold(); it.now = mul(about(DRIFT, dt * 0.5 * Math.min(1, -rest / 2)), it.now); }
        const m = [...it.now];
        aim(m, dt, age);
        parts = [it.now, m];
      },
      parts: () => parts,
    };
  }

  const count = (from, many) => Array.from({ length: many }, (_, i) => String(BigInt(from) + BigInt(i)));
  // opposite sides add up to the same: spread() gives them one after the other, so 1 stands next to 20 in the list, 2 next to 19
  const twins = (list) => list.map((_, i) => list[i % 2 ? list.length - 1 - (i - 1) / 2 : i / 2]);
  const upright = sway(0, 0, 0.1, 0.4), FEW = 120;
  let wide = false; // is there more room beside than above? Then the two dice lie next to each other
  return {
    coin: shape('coin', coin, { solid: 3, reach: [WIDE * 1.05, WIDE * 1.18, WIDE * 1.05], turn: (t) => mul(rx(0.08), ry(toEye() * 0.7 + Math.sin(t * 0.42) * 0.22)) }),
    'two-dice': shape('two-dice', () => dice(['first', 'second'].map((first) => ({ list: twins(count(1, 6)), first, dotted: true, size: 0.55 })), 0.3, (i) => (wide ? [0.6, -0.1, 0] : [0.42, -0.47, 0]).map((v) => (i ? v : -v))),
      { reach: (r) => { wide = r.w > r.h * 1.1; return wide ? [1.16, 0.66, 0.66] : [0.98, 1.03, 1.03]; }, turn: upright }),
    d20: shape('d20', () => dice([{ list: twins(count(1, 20)) }], 0.14), { reach: [0.98, 1.08, 0.98], turn: upright }),
    '5-to-10': shape('5-to-10', () => dice([{ list: twins(count(5, 6)), size: 0.86 }], 0.3), { reach: [0.98, 1.08, 0.98], turn: upright }),
    'many-sided': shape('many-sided', (now) => {
      const { from = 1, sides = 100 } = now || {};
      return sides > FEW ? ball(now) : dice([{ list: twins(count(from, sides)), size: sides === 6 ? 0.86 : 0.94 }], sides > 6 ? 0.14 : sides > 3 ? 0.3 : 0.42); // a cube is large for how far its corners reach. A coin or a log is flat unless you see its edge
    }, { solid: 2, reach: [0.98, 1.08, 0.98], turn: upright }, (now) => (!now ? '' : now.sides > FEW ? `${now.sides} ${now.came}` : `${now.from} ${now.sides}`)),
  };
});
