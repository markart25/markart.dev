// dust/gear.js — a drone and a board, for the hobby and the hardware in the about section. Loaded the first
// time one of them is asked for, like things.js. The names have to be in MORE in shapes.js too.
//
// Both were made up here, in millimetres: no maker's model, only what every one of them has.

window.Dust.more(({ build, dot, add, between, fuzz, side, upTo, oneOf, rnd, ink, mono, tint, mul, rx, ry, rz, sway, X, Y, Z, at, send, seen, pointer }) => {
  const TAU = Math.PI * 2, DEG = Math.PI / 180, clamp = (v, k) => Math.max(-k, Math.min(k, v));
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), pointed = () => (calm.matches ? null : pointer());
  const on = (m, p) => [m[0] * p[0] + m[3] * p[1] + m[6] * p[2], m[1] * p[0] + m[4] * p[1] + m[7] * p[2], m[2] * p[0] + m[5] * p[1] + m[8] * p[2]]; // turned by m
  const off = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[3] * p[0] + m[4] * p[1] + m[5] * p[2], m[6] * p[0] + m[7] * p[1] + m[8] * p[2]]; // and back

  /* ------------------------------------------------------------------
     Solid things, measured in mm. Dust is see-through, so what stands in the way of something else is
     worked out here, for the side it is seen from. Turn it far enough and it is made again (follow)
     ------------------------------------------------------------------ */
  // w by h by d with its middle at `at`, turned by m. A round one is a can that stands upright
  const block = (at, w, h, d, m = ry(0), round = false) => ({ at, m, half: [w / 2, h / 2, d / 2], round });
  const can = (at, wide, h, m) => block(at, wide, h, wide, m, true);
  const put = (s, p) => { const q = on(s.m, p), { at } = s; q[0] += at[0]; q[1] += at[1]; q[2] += at[2]; return q; };
  const LIGHT = [-0.45, 0.76, 0.47]; // where the light comes from

  const made = {}; // for each: the side it was made for, and whether it is being made again
  const leaning = (p) => ry(p ? clamp(p[0] * 0.4, 1) * 0.22 : 0); // about how far dust.js turns a shape towards the pointer
  const facing = (name, guess) => (made[name]?.busy ? made[name] : (made[name] = { from: guess, busy: false })).from;
  function follow(name, now, far) { // turned so far that you'd see where nothing was drawn? Then once more, from this side
    const one = made[name];
    if (one.busy || now.reduce((sum, v, i) => sum + v * one.from[i], -1) / 2 > Math.cos(far)) return;
    Object.assign(one, { from: now, busy: true });
    window.Dust.remake(name, {}).finally(() => { one.busy = false; });
  }

  function studio(view, far, blocks) { // seen from `far` mm away, turned by `view`
    const line = far / 128; // how much dust a mm of an edge gets, to a mm² of a side
    const eye = off(view, [0, 0, far]), light = off(view, LIGHT), lit = (n) => 0.34 + 0.86 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const from = (s) => off(s.m, eye.map((e, i) => e - s.at[i])); // where the eye is, for this one
    const things = blocks.map((s) => { // each with the frame round it, as it is seen: a quick way to tell that it isn't in the way
      const [a, b, c] = s.half, u = [], v = [];
      for (const x of [-a, a]) for (const y of [-b, b]) for (const z of [-c, c]) { const q = on(view, put(s, [x, y, z])); u.push(q[0] / (far - q[2])); v.push(q[1] / (far - q[2])); }
      return { ...s, left: Math.min(...u), right: Math.max(...u), low: Math.min(...v), high: Math.max(...v), eye: from(s) };
    });
    function hidden(p) { // is one of them between this point and the eye?
      const q = on(view, p), u = q[0] / (far - q[2]), v = q[1] / (far - q[2]);
      for (let t = 0; t < things.length; t++) {
        const s = things[t], { half, eye } = s;
        if (u < s.left || u > s.right || v < s.low || v > s.high) continue;
        const o = off(s.m, [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]]), x = eye[0] - o[0], z = eye[2] - o[2];
        let from = 0.0016, to = 1;
        for (let i = s.round ? 1 : 0; i < 3; i += s.round ? 9 : 1) {
          const k = 1 / (eye[i] - o[i] || 1e-9), a = (-half[i] - o[i]) * k, b = (half[i] - o[i]) * k;
          from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
        }
        if (s.round && from < to) {
          const a = x * x + z * z, b = o[0] * x + o[2] * z, q = b * b - a * (o[0] * o[0] + o[2] * o[2] - half[0] * half[0]);
          if (q < 0) continue;
          from = Math.max(from, (-b - Math.sqrt(q)) / a); to = Math.min(to, (-b + Math.sqrt(q)) / a);
        }
        if (from < to) return true;
      }
      return false;
    }
    // Each of these gives [how much dust, a function for one dot: where, colour, brightness, size], or nothing for a side
    // you don't see. `grain` says how bright it is where: what is printed on it, or how it was made. First the sides of a block
    const sides = (s, colour, much = 1, grain) => {
      const { half } = s, e = from(s), way = half.map((h, i) => (e[i] > h ? 1 : e[i] < -h ? -1 : 0)), area = [0, 1, 2].map((i) => half[(i + 1) % 3] * half[(i + 2) % 3] * 4), sum = area[0] + area[1] + area[2];
      const shade = way.map((k, i) => lit(on(s.m, [0, 1, 2].map((j) => (i === j ? k : 0)))));
      return [sum * much, () => {
        const k = rnd() * sum, a = k < area[0] ? 0 : k < area[0] + area[1] ? 1 : 2, p = [between(-half[0], half[0]), between(-half[1], half[1]), between(-half[2], half[2])];
        p[a] = way[a] * half[a];
        const own = grain ? grain(p, a) : 1;
        return way[a] && own ? [put(s, p), colour, shade[a] * own, 0.06] : null;
      }];
    };
    const edges = (s, colour, much = 1) => {
      const [w, h, d] = s.half, sum = w + h + d;
      return [sum * 8 * line * much, () => {
        const q = rnd() * sum, a = q < w ? 0 : q < w + h ? 1 : 2, p = [side() * w, side() * h, side() * d];
        p[a] *= rnd();
        return [put(s, p), colour, 1.5, 0.12];
      }];
    };
    // a can: the half of its wall that faces you and its lid, and rings round it, each [how wide, how high up]
    const skin = (s, colour, much = 1, grain) => {
      const [r, h] = s.half, e = from(s), to = Math.atan2(e[2], e[0]), wall = 3.2 * r * h * 2, lid = Math.PI * r * r, end = e[1] > h ? 1 : e[1] < -h ? -1 : 0, up = lit(on(s.m, [0, end, 0]));
      return [(wall + lid) * much, () => {
        const top = rnd() * (wall + lid) > wall, a = top ? rnd() * TAU : to + between(-1.6, 1.6), c = Math.cos(a), z = Math.sin(a), q = top ? Math.sqrt(rnd()) * r : r, p = [c * q, top ? end * h : between(-h, h), z * q];
        return top && !end ? null : [put(s, p), colour, (top ? up : lit(on(s.m, [c, 0, z]))) * (grain ? grain(p, a, top) : 1), 0.06];
      }];
    };
    const rings = (s, colour, much = 1, list = [[1, 1], [1, -1]]) => [s.half[0] * TAU * list.length * line * much, () => { const a = rnd() * TAU, [r, h] = oneOf(list); return [put(s, [Math.cos(a) * r * s.half[0], h * s.half[1], Math.sin(a) * r * s.half[0]]), colour, 1.5, 0.12]; }];
    // all of it: a dot goes to one of them, or if that is hidden there, to another
    const all = (parts, mm, group = 0) => {
      let sum = 0;
      const upTo = parts.map(([much]) => (sum += much));
      return () => {
        for (;;) {
          const k = rnd() * sum;
          let i = 0, j = parts.length - 1;
          while (i < j) { const half = (i + j) >> 1; if (upTo[half] < k) i = half + 1; else j = half; }
          const one = parts[i][1]();
          if (!one || hidden(one[0])) continue;
          const p = one[0];
          return dot(p[0] / mm, p[1] / mm, p[2] / mm, one[1], one[2], one[3], group);
        }
      };
    };
    return { sides, edges, skin, rings, all };
  }

  /* ------------------------------------------------------------------
     A freestyle quadcopter
     ------------------------------------------------------------------ */
  const MM = 145, ARM = 80, PROP = 63.5, BLADES = 3, BITS = 1600, RIDE = 8; // ARM: half the way between two motors. PROP: how long a blade is
  const HIGH = rx(0.52), NOSE = -0.36; // seen from a little above, its nose to the left
  const MOTORS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * ARM, z * ARM]);
  // the blades of one: their front edges, and what the eye still sees of them behind those. Where each clump is (x, z), and
  // where before it starts (u, v): spread out over the disc
  const [BX, BZ, BU, BV, BRIGHT] = Array.from({ length: 5 }, () => new Float32Array(BITS));
  for (let i = 0; i < BITS; i++) {
    const edge = i % 5 === 0, late = edge ? 0 : Math.random() ** 1.5 * 1.8, r = (0.12 + 0.88 * Math.sqrt((i * 0.5698403) % 1)) * PROP / MM, a = (Math.floor(i / 5) % BLADES) / BLADES * TAU - late;
    BX[i] = Math.cos(a) * r; BZ[i] = Math.sin(a) * r; BU[i] = Math.cos(i * 2.4) * r; BV[i] = Math.sin(i * 2.4) * r;
    BRIGHT[i] = edge ? 1.5 : 0.95 * (1 - late / 1.9);
  }
  // how it hangs there. It is a real one in that it can't just slide: to go somewhere it has to lean that way, and
  // lean back to stop. So a little wind is enough to keep it busy, and your pointer is its stick: what counts is how fast you move it
  const G = 4, fly = { at: [0, 0, 0], speed: [0, 0, 0], lean: [0, 0, 0], tips: [0, 0, 0], nose: 0, was: null, stick: [0, 0], spin: 0, turns: 0, blades: 0, frame: 0, t: -9, since: 0 };
  const held = () => mul(rz(-fly.lean[0]), mul(rx(fly.lean[2]), ry(NOSE + fly.nose)));
  const aim = (p) => (p ? [Math.tanh(p[0] / 2) * 0.07, Math.tanh(p[1] / 2) * 0.05, Math.tanh(p[1] / 2) * -0.07] : [0, 0, 0]); // where it hangs: it follows your pointer a little, however far off that is
  function hover(dt, t) {
    const p = pointed(), to = aim(p), [a, b] = fly.stick.map((v, i) => (fly.stick[i] += ((p && fly.was ? clamp((p[i] - fly.was[i]) / dt * 0.16, 1.2) : 0) - v) * Math.min(1, dt * 7))), push = [a, b * 0.6, -b];
    fly.was = p;
    const wind = [Math.sin(t * 0.83) + Math.sin(t * 1.9 + 1), Math.sin(t * 1.1 + 2) + Math.sin(t * 2.3), Math.sin(t * 0.71 + 4) + Math.sin(t * 1.7 + 3)];
    for (let i = 0; i < 3; i++) {
      const want = (to[i] - fly.at[i]) * 14 - fly.speed[i] * 6 + push[i];
      if (i !== 1) {
        fly.tips[i] += ((clamp(want / G, 0.3) - fly.lean[i]) * 90 - fly.tips[i] * 16) * dt;
        fly.lean[i] += fly.tips[i] * dt;
      }
      fly.speed[i] += ((i === 1 ? want : G * Math.sin(fly.lean[i])) + wind[i] * 0.16) * dt;
      fly.at[i] += fly.speed[i] * dt;
    }
    fly.nose = Math.sin((t - fly.since) * 0.23) * 0.09;
  }
  // The dots hang on springs (dust.js) and are a third of a second late, all of them the same. Blades can't be: they would cut
  // every corner. So their dots jump from one propeller to the one across in every frame, which takes them off their springs.
  // But then they are ahead of the motors when it leans, so this works out where those really are: `is` follows what it is
  // told in the way the dots do. It gives a matrix and an offset that put the blades there
  const is = { sure: false, at: [], speed: [], was: null, rate: [0], dt: 1 / 60, here: [0, 0, 0] };
  function late(now, here, dt, sure) {
    if (!is.sure) Object.assign(is, { at: [...now, ...on(now, here)], speed: Array(12).fill(0), was: now, dt, here });
    is.sure = sure;
    const rate = now.map((v, i) => (v - is.was[i]) / is.dt), told = (s) => now.map((v, i) => v + rate[i] * s), to = told(0.2); // dust.js tells them where to be 0.2 s from now
    [...to, ...on(to, is.here)].forEach((v, i) => { is.speed[i] += ((v - is.at[i]) * 34 - is.speed[i] * 10.2) * is.dt; is.at[i] += is.speed[i] * is.dt; });
    Object.assign(is, { was: now, rate, dt, here });
    const next = is.at.map((v, i) => v + is.speed[i] * dt), [a, b, c, d, e, f, g, h, j] = told(0.2 + dt), A = e * j - f * h, B = f * g - d * j, C = d * h - e * g, det = a * A + b * B + c * C;
    const back = [A, c * h - b * j, b * f - c * e, B, a * j - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det);
    return [mul(back, next.slice(0, 9)), on(back, next.slice(9))];
  }
  const drone = {
    make() {
      const p = pointed(), from = facing('drone', mul(leaning(p), mul(HIGH, ry(NOSE))));
      const arms = MOTORS.map(([x, z]) => block([x * 0.56, -2.5, z * 0.56], 18, 5, 98, ry(Math.atan2(x, z)))), pads = MOTORS.map(([x, z]) => can([x, -2.5, z], 34, 5));
      const motors = MOTORS.map(([x, z]) => can([x, 10, z], 29, 20)), hubs = MOTORS.map(([x, z]) => can([x, 25, z], 12, 10));
      const floor = block([0, -6.5, 0], 40, 3, 150), roof = block([0, 28.5, -4], 40, 3, 142), battery = block([0, 49, -2], 40, 38, 80), strap = block([0, 39.5, -2], 42, 59.5, 18), boards = [9, 18].map((y) => block([0, y, -4], 37, 2, 37));
      const camera = block([0, 13, 66], 25, 24, 20, rx(-28 * DEG)), lens = can(put(camera, [0, 0, 16]), 20, 13, mul(camera.m, rx(Math.PI / 2))), cheeks = [-1, 1].map((s) => block([s * 15.5, 11, 62], 2.5, 34, 26));
      const mast = can([0, 50, -83], 4.5, 50, rx(-30 * DEG)), cap = can(put(mast, [0, 31, 0]), 19, 16, mast.m), posts = [-66, -34, 34].flatMap((z) => [-1, 1].map((s) => can([s * 16, 11, z], 5.5, 32)));
      const { sides, edges, skin, rings, all } = studio(from, 640, [battery, strap, roof, camera, lens, ...cheeks, ...motors, ...arms, ...pads, ...boards, floor, cap, mast, ...hubs, ...posts]);
      const weave = ([x, y, z], a) => (a === 1 ? ((((Math.floor(x / 3.4) + Math.floor(z / 3.4)) % 4) + 4) % 4 < 2 ? 1.25 : 0.55) : 1);
      const ribs = ([x, y, z], a, top) => (top ? 0.9 : Math.cos(a * 14) > 0.1 && Math.abs(y) < 7 ? 0.35 : 1.15);
      const cable = (wide, ...p) => [300 * wide, () => { // a wire along a curve through the middle one of its three points, nearly
        const k = rnd(), l = 1 - k, a = rnd() * TAU;
        return [[0, 1, 2].map((i) => p[0][i] * l * l + p[1][i] * 2 * l * k + p[2][i] * k * k + (i === 1 ? Math.sin(a) : Math.cos(a) * 0.7) * wide), 0.95, 0.8 + 0.7 * Math.max(0, Math.sin(a)), 0.08];
      }];
      const wires = (s, colour) => [900, () => [put(s, [(upTo(3) - 1) * 3.6 + fuzz() * 0.35, 3.2, between(-46, 34)]), colour, 1.1, 0.05]];
      const disc = (much, bright, size, r) => [much, () => { const [x, z] = oneOf(MOTORS), a = rnd() * TAU, q = r(); return [[x + Math.cos(a) * q, 27, z + Math.sin(a) * q], 0.85, bright, size]; }];
      return build([
        [86, all([
          ...arms.flatMap((s) => [sides(s, 0.5, 1.3, weave), edges(s, 0.5), wires(s, 1)]), ...pads.flatMap((s) => [skin(s, 0.5, 1), rings(s, 0.5)]),
          ...motors.flatMap((s) => [skin(s, 0.85, 1.5, ribs), rings(s, 0.9, 1, [[1, 1], [1, 0.62], [1, -0.7], [0.62, 1]])]), ...hubs.flatMap((s) => [skin(s, 1, 1), rings(s, 1)]),
          sides(floor, 0.45, 0.8, weave), edges(floor, 0.45), sides(roof, 0.5, 1, weave), edges(roof, 0.5), ...boards.flatMap((s) => [sides(s, 0.3, 1), edges(s, 0.3)]), ...posts.map((s) => skin(s, 0.9, 1)),
          sides(battery, 0.05, 1.3), edges(battery, 0.1), cable(2.4, [9, 54, -41], [12, 74, -66], [8, 31, -66]), cable(2.4, [3, 54, -41], [6, 74, -66], [2, 31, -66]), sides(strap, 0.95, 1.2), edges(strap, 1, 0.8),
          sides(camera, 0.6, 1), edges(camera, 0.6), ...cheeks.flatMap((s) => [sides(s, 0.5, 1, weave), edges(s, 0.5)]),
          skin(lens, 0.8, 1), rings(lens, 1, 2.5, [[1, 1], [0.7, 1], [1, -1]]),
          skin(mast, 0.6, 1), skin(cap, 0.95, 1.4), rings(cap, 1),
          // the ring that the tips of the propellers draw, and a thin disc
          disc(4 * PROP * TAU * 5, 1.2, 0.1, () => PROP + fuzz() * 0.4),
          disc(4 * PROP * PROP * 1.1, 0.45, 0.05, () => (rnd() < 0.35 ? oneOf([0.42, 0.66, 0.84]) * PROP + fuzz() * 0.4 : Math.sqrt(rnd()) * PROP)),
        ], MM, RIDE)],
        [14, () => { const i = upTo(4 * BITS), bright = BRIGHT[i % BITS]; dot(fuzz() * 0.007, fuzz() * 0.004, fuzz() * 0.007, 0.75 + bright * 0.15, bright, 0.06, 5 + 10 * (1 + i)); }],
      ], 0.1, true);
    },
    step(dt, still, t) {
      const now = seen(), p = pointed(); // no `now`: this is its first frame
      if (!now && t - fly.t > dt * 1.5) Object.assign(fly, { since: t, turns: 0, blades: 0, at: aim(p), speed: [0, 0, 0], lean: [0, 0, 0], tips: [0, 0, 0], was: null, stick: [0, 0], nose: 0 });
      fly.t = t;
      if (!still) hover(dt, t);
      const here = off(held(), fly.at), [m, o] = still ? [ry(0), here] : late(now || made.drone.from, here, dt, !!now), flying = t - fly.since > 0.8; // they are there by then
      if (still) is.sure = false;
      if (now) follow('drone', now, Math.max(...is.rate.map(Math.abs)) < 0.4 ? 0.15 : 0.5); // not in the middle of a quick turn
      at(0, ...here);
      if (flying) { fly.frame ^= 1; fly.turns += (17 - fly.turns) * Math.min(1, dt * 3); fly.blades = Math.min(1, fly.blades + dt * 1.6); }
      const k = still ? 1 : fly.blades * fly.blades * (3 - 2 * fly.blades);
      fly.spin += dt * fly.turns;
      for (let n = 0; n < 4; n++) { // the ones across from each other turn the same way, as they have to
        const [x, z] = MOTORS[n], way = n % 2 ? -1 : 1, a = way * (still ? 0.4 : fly.spin) + n, c = Math.cos(a), s = Math.sin(a), first = 1 + ((n + fly.frame * 2) % 4) * BITS;
        const [x0, y0, z0] = add(on(m, [x / MM, 27 / MM, z / MM]), o), [ax, ay, az] = on(m, [c, 0, s]), [bx, by, bz] = on(m, [-s * way, 0, c * way]);
        for (let i = 0; i < BITS; i++) {
          const u = BU[i] + (BX[i] - BU[i]) * k, v = BV[i] + (BZ[i] - BV[i]) * k, j = first + i;
          X[j] = x0 + u * ax + v * bx; Y[j] = y0 + u * ay + v * by; Z[j] = z0 + u * az + v * bz;
        }
      }
      send(1 + 4 * BITS);
    },
    turn: () => mul(HIGH, held()),
    reach: [1.15, 0.98, 0.64],
  };

  /* ------------------------------------------------------------------
     A development board with an ESP32 on it
     ------------------------------------------------------------------ */
  const MIL = 30, STAND = sway(0.74, -0.48, 0.14, 0.24); // MIL: mm in one
  const PIN = (i) => -20.4 + i * 2.54, PAD = (i) => -21 + i * 1.27; // how far along the board they are: 19 pins and 14 pads of the module on each side
  const WAVES = 3, BEADS = 80; // what leaves the antenna: so many arcs, each of so many clumps
  let since = 0; // when it came up
  const esp32 = {
    make() {
      const p = pointed(), from = facing('esp32', mul(leaning(p), STAND(0))), both = (f) => [-1, 1].map(f);
      const board = block([2.5, 0, 0], 52, 1.6, 28), module = block([-16.8, 1.25, 0], 25.5, 0.9, 18), lid = block([-13.2, 3, 0], 17.6, 2.6, 15.8), usb = block([26.2, 2.4, 0], 7.2, 3.2, 8.6), led = block([18.4, 1.2, 5.6], 1.7, 0.8, 1);
      const chips = [block([12.5, 1.5, 0], 5.4, 1.4, 5.4), block([3.5, 1.7, -4.8], 3.6, 1.8, 6.6)], buttons = both((s) => block([24, 1.7, s * 8], 4.6, 1.8, 3.8)), caps = both((s) => can([24, 3.1, s * 8], 2.6, 1)), strips = both((s) => block([2.46, -2.1, s * 12.7], 48.3, 2.6, 2.5));
      const small = [[1, 3, 1.6, 0.8], [1, 5, 1.6, 0.8], [6.4, 3.5, 0.8, 1.6], [8.4, 3.5, 0.8, 1.6], [12.5, 5.6, 1.6, 0.8], [15.6, 5.6, 1.6, 0.8], [9, -6, 1.6, 0.8], [18, -4, 0.8, 1.6]].map(([x, z, w, d]) => block([x, 1.05, z], w, 0.5, d));
      const { sides, edges, skin, rings, all } = studio(from, 160, [board, module, lid, usb, led, ...chips, ...buttons, ...caps, ...strips, ...small]);

      const print = ink(16, 14, (g, W) => { // on the can: what it is, and the small print and the little square that all of them have
        g.scale(W / 16, W / 16);
        mono(g, 'ESP32', 0.6, 4.4, 4.9, 1, 1.7);
        g.fillStyle = tint(1, 1.3);
        [7.4, 6.2, 8.1, 4.4].forEach((w, i) => g.fillRect(0.8, 8.4 + i * 1.3, w, 0.42));
        for (let i = 0; i < 64; i++) if (i < 8 || i % 8 === 0 || (i * i * 7 + i * 3) % 11 < 5) g.fillRect(10.9 + (i % 8) * 0.55, 8.4 + Math.floor(i / 8) * 0.55, 0.5, 0.5);
      }, 640);
      const mouth = ([x, y, z], a) => (a || x < 0 || Math.hypot(Math.max(0, Math.abs(z) - 2.5), y) > 1.1 ? 1 : Math.abs(y) < 0.3 && Math.abs(z) < 2.4 ? 2.6 : 0); // of the socket, with its tongue
      const ring = (x, z, r) => { const a = rnd() * TAU; return [[x + Math.cos(a) * r, 0.82, z + Math.sin(a) * r], 1, 1.3, 0.1]; };
      const line = (path, y = 0.82, wide = 0.26, colour = 0.55, bright = 1.1) => { // copper, from one [x, z] to the next
        const long = path.slice(1).map(([x, z], i) => Math.hypot(x - path[i][0], z - path[i][1])), sum = long.reduce((a, b) => a + b);
        return [sum * wide * 5, () => {
          let k = rnd() * sum, i = 0;
          while (k > long[i] && i < long.length - 1) k -= long[i++];
          const [a, b] = [path[i], path[i + 1]], q = k / long[i];
          return [[a[0] + (b[0] - a[0]) * q + between(-0.5, 0.5) * wide, y, a[1] + (b[1] - a[1]) * q + between(-0.5, 0.5) * wide], colour, bright, 0.06];
        }];
      };
      const ends = [[8, 1], [9, 1], [10, 1], [11, 1], [9, -1], [10, -1], [12, -1], [13, -1]].map(([i, s], n) => [PIN(i), s, PIN(i) + 1.7, s * (6.6 - (n % 4) * 0.55)]);
      const copper = [
        line(Array.from({ length: 18 }, (_, i) => [(i + 1) % 4 < 2 ? -24 : -28.6, 7.2 - (i >> 1) * 1.8]), 1.72, 0.6, 1, 1.5), // the antenna, to and fro
        ...both((s) => [0, 1, 2, 3, 4, 5].map((i) => line([[PAD(i * 2 + 1), s * 9.4], [PAD(i * 2 + 1), s * 10], [PIN(i), s * 11.7]]))).flat(),
        ...[-1.6, -0.5, 0.6, 1.7].map((z, i) => line([[-3.9, z - 1.2], [4.6 - i, z - 1.2], [5.8 - i, z], [9.8, z]])), ...[-0.45, 0.45].map((z) => line([[15.2, z], [22.6, z]])),
        ...ends.map(([x, s, to, z]) => line([[x, s * 11.7], [x, z + s * 3], [to, z + s * 1.3], [to, z]])), [8 * 9, () => { const [, , x, z] = oneOf(ends); return ring(x, z, 0.42); }],
      ];
      const solid = (list, colour, much = 1.4) => list.flatMap((s) => [sides(s, colour, much), edges(s, colour + 0.1)]);
      return build([
        [92, all([
          ...solid([board], 0.3, 0.6), ...solid([module], 0.2, 1), sides(lid, 0.75, 1.2), edges(lid, 0.85, 1.3), [360, () => { const [x, y, colour, bright] = print(); return [put(lid, [x, 1.32, -y]), colour, bright, 0.07]; }],
          ...copper, ...both((s) => Array.from({ length: 14 }, (_, i) => sides(block([PAD(i), 1.25, s * 9], 0.75, 1, 0.8), 1, 2.5))).flat(),
          sides(usb, 0.9, 1.4, mouth), edges(usb, 1, 1.2), ...solid(chips, 0.1), ...solid(small, 0.6, 2), ...solid(buttons, 0.7), ...caps.flatMap((s) => [skin(s, 1, 2), rings(s, 1)]), ...solid([led], 0.9, 2),
          ...solid(strips, 0.1, 1), [190, () => ring(PIN(upTo(19)), side() * 12.7, between(0.6, 1))],
          [300, () => { const front = rnd() < 0.5, k = between(-0.32, 0.32); return [[PIN(upTo(19)) + (front ? k : 0.32), between(-9.4, -3.4), side() * 12.7 + (front ? 0.32 : k)], 1, front ? 1.2 : 0.8, 0.06]; }],
        ], MIL)],
        [3, () => { const r = 5 * rnd() ** 2, a = rnd() * TAU; dot((18.4 + Math.cos(a) * r) / MIL, (r < 1 ? 1.75 : 0.85) / MIL, (5.6 + Math.sin(a) * r) / MIL, 0.95, 2.4 / (1 + r), 0.2, 15); }], // its light, also on the board
        [5, () => dot(fuzz() * 0.012, fuzz() * 0.012, fuzz() * 0.012, 0.85, 1, 0.08, 25 + 10 * upTo(WAVES * BEADS))],
      ], 0.1, true);
    },
    step(dt, still, t) {
      const now = seen(), view = now || made.esp32.from, away = off(view, [30, 0, 0]); // away: far to the right of the window, however the board is turned
      if (now) follow('esp32', now, 0.2); else since = t;
      const s = still ? 6.9 : t - since;
      at(1, ...(s % 2 < 1 ? [0, 0, 0] : away)); // a second on, a second off, like the first program anyone puts on one
      for (let i = 0; i < WAVES * BEADS; i++) { // each time it lights up an arc leaves the antenna. They always face you
        const k = (s / 2 + Math.floor(i / BEADS)) / WAVES % 1, a = Math.PI * (0.27 + 0.46 * (i % BEADS + 0.5) / BEADS), r = 0.15 + k * 0.38;
        at(2 + i, ...(k * WAVES > s / 2 || k > 0.72 + 0.28 * ((i * 0.618) % 1) ? away : add([-26.3 / MIL, 0.06, 0], off(view, [Math.cos(a) * r, Math.sin(a) * r, 0])))); // it thins out towards its end
      }
      send(2 + WAVES * BEADS);
    },
    turn: STAND,
    reach: [1.06, 0.92, 0.84],
  };

  return { drone, esp32 };
});
