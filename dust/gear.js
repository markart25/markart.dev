// dust/gear.js — a drone and a board, for the hobby and the hardware in the about section, and labscreen for its
// page. Loaded the first time one of them is asked for, like things.js. The names have to be in MORE in shapes.js too.
//
// The first two were made up here, in millimetres: no maker's model, only what every one of them has.

window.Dust.more(({ N, build, asOne, dot, group, add, between, fuzz, side, upTo, oneOf, rnd, part, ink, mono, rrect, disc, tint, small: copying, screen, measure, stir, circle, mul, rx, ry, rz, sway, X, Y, Z, at, send, seen, sight, lit, pointer }) => {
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

  const made = {}; // for each: from where it was seen when it was made (`view`: how it was turned, `eye`: where the eye was, in its own mm), and whether it is being made again
  const leaning = (p) => ry(p ? clamp(p[0] * 0.4, 1) * 0.22 : 0); // about how far dust.js turns a shape towards the pointer
  const before = (view, far) => ({ view, eye: off(view, [0, 0, far]) }); // right in front of the eye, until it is known where it stands
  const seenNow = (mm) => { const view = seen(); return view && { view, eye: sight(0, 0)[0].map((v) => v * mm) }; };
  const facing = (name, guess) => (made[name]?.busy ? made[name] : (made[name] = { from: guess, busy: false })).from;
  function follow(name, now, far) { // seen so much from another side that you'd see where nothing was drawn? Then once more, from this one
    const one = made[name], [a, b] = [now.eye, one.from.eye];
    if (one.busy || a[0] * b[0] + a[1] * b[1] + a[2] * b[2] > Math.cos(far) * Math.hypot(...a) * Math.hypot(...b)) return;
    again(name, now);
  }
  function again(name, from) {
    const one = Object.assign(made[name], { from, busy: true });
    window.Dust.remake(name, {}).finally(() => { one.busy = false; });
  }

  function studio(seenFrom, blocks) {
    const { view, eye } = seenFrom, found = (seenFrom.found ||= []); // found: see all
    let turns = 0;
    const line = Math.hypot(...eye) / 128; // how much dust a mm of an edge gets, to a mm² of a side
    const light = off(view, LIGHT), lit = (n) => 0.34 + 0.86 * Math.max(0, n[0] * light[0] + n[1] * light[1] + n[2] * light[2]);
    const from = (s) => off(s.m, eye.map((e, i) => e - s.at[i])); // where the eye is, for this one
    const spot = (p) => { const q = on(view, [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]); return [-q[0] / q[2], -q[1] / q[2]]; }; // where in the window it is
    const things = blocks.map((s) => { // each with the frame round it, as it is seen: a quick way to tell that it isn't in the way
      const [a, b, c] = s.half, u = [], v = [];
      for (const x of [-a, a]) for (const y of [-b, b]) for (const z of [-c, c]) { const q = spot(put(s, [x, y, z])); u.push(q[0]); v.push(q[1]); }
      return { ...s, left: Math.min(...u), right: Math.max(...u), low: Math.min(...v), high: Math.max(...v), eye: from(s) };
    });
    // the picture in 40 by 40 fields, each with those of them that reach into it: a dot asks only these
    const FIELDS = 40, end = (side, most) => most(...things.map((s) => s[side])), left = end('left', Math.min), low = end('low', Math.min), wide = (end('right', Math.max) - left) * 1.0001, tall = (end('high', Math.max) - low) * 1.0001;
    const col = (u) => Math.floor((u - left) / wide * FIELDS), row = (v) => Math.floor((v - low) / tall * FIELDS), fields = Array.from({ length: FIELDS * FIELDS }, () => []);
    for (const s of things) for (let j = row(s.low); j <= row(s.high); j++) for (let i = col(s.left); i <= col(s.right); i++) fields[j * FIELDS + i].push(s);
    function hidden(p, u, v) { // is one of them between this point, seen at u, v, and the eye?
      const i = col(u), j = row(v), near = i >= 0 && i < FIELDS && j >= 0 && j < FIELDS ? fields[j * FIELDS + i] : [];
      for (let t = 0; t < near.length; t++) {
        const s = near[t], { half, eye } = s;
        if (u < s.left || u > s.right || v < s.low || v > s.high) continue;
        const o = off(s.m, [p[0] - s.at[0], p[1] - s.at[1], p[2] - s.at[2]]), x = eye[0] - o[0], z = eye[2] - o[2];
        let from = 0.0016, to = 1;
        for (let i = s.round ? 1 : 0; i < 3 && from < to; i += s.round ? 9 : 1) {
          const k = 1 / (eye[i] - o[i] || 1e-9), a = (-half[i] - o[i]) * k, b = (half[i] - o[i]) * k;
          from = Math.max(from, Math.min(a, b)); to = Math.min(to, Math.max(a, b));
        }
        if (s.round && from < to) {
          const a = x * x + z * z, b = o[0] * x + o[2] * z, q = b * b - a * (o[0] * o[0] + o[2] * o[2] - half[0] * half[0]);
          if (q < 0) continue;
          from = Math.max(from, (-b - Math.sqrt(q)) / a); to = Math.min(to, (-b + Math.sqrt(q)) / a);
        }
        if (from < to && (!s.solid || s.solid(o[0] + x * (from + to) / 2, o[1] + (eye[1] - o[1]) * (from + to) / 2))) return true;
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
    // all of it: a dot goes to one of them, or if that is hidden there, to another. A third entry is the part's name. `fits` says whether there is
    // room. `stays`: nothing in it changes until it is seen from another side, so its dots are only worked out once. Nothing at all to be seen gives null
    const all = (parts, mm, group = 0, fits, stays) => {
      const seen = ([put]) => { // a dot of it, if there is one to be seen
        const one = put(), at = one && spot(one[0]);
        return at && (!fits || fits(...at)) && !hidden(one[0], ...at) ? one : null;
      };
      // most of what is behind something needn't be tried for every dot. Found out once, or the dots would be dealt out differently the next time
      const kept = (found[turns++] ||= { some: parts.map(([, put]) => { for (let i = 0; i < 60; i++) if (seen([put])) return true; return false; }), many: 0, names: [''], dots: stays && new Float32Array(N * 9) });
      let sum = 0, next = 0;
      parts = parts.filter((_, i) => kept.some[i]);
      if (!parts.length) return null;
      const upTo = parts.map(([much]) => (sum += much));
      return () => {
        const k = next++ * 9, { dots: d, names } = kept;
        if (k < kept.many) { if (d[k + 8]) part(names[d[k + 8]]); return dot(d[k], d[k + 1], d[k + 2], d[k + 3], d[k + 4], d[k + 5], group, d[k + 7]); }
        for (;;) {
          const at = rnd() * sum;
          let i = 0, j = parts.length - 1;
          while (i < j) { const half = (i + j) >> 1; if (upTo[half] < at) i = half + 1; else j = half; }
          const one = seen([parts[i][1]]);
          if (!one) continue;
          const p = one[0], name = one[5] || parts[i][2] || '';
          if (stays) {
            if (!names.includes(name)) names.push(name);
            d[k] = p[0] / mm; d[k + 1] = p[1] / mm; d[k + 2] = p[2] / mm; d[k + 3] = one[1]; d[k + 4] = one[2]; d[k + 5] = one[3]; d[k + 7] = one[4] ?? -1; d[k + 8] = names.indexOf(name);
            kept.many = k + 9;
          }
          if (name) part(name);
          return dot(p[0] / mm, p[1] / mm, p[2] / mm, one[1], one[2], one[3], group, one[4]);
        }
      };
    };
    return { sides, edges, skin, rings, all, line, lit };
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
      const p = pointed(), from = facing('drone', before(mul(leaning(p), mul(HIGH, ry(NOSE))), 640));
      const arms = MOTORS.map(([x, z]) => block([x * 0.56, -2.5, z * 0.56], 18, 5, 98, ry(Math.atan2(x, z)))), pads = MOTORS.map(([x, z]) => can([x, -2.5, z], 34, 5));
      const motors = MOTORS.map(([x, z]) => can([x, 10, z], 29, 20)), hubs = MOTORS.map(([x, z]) => can([x, 25, z], 12, 10));
      const floor = block([0, -6.5, 0], 40, 3, 150), roof = block([0, 28.5, -4], 40, 3, 142), battery = block([0, 49, -2], 40, 38, 80), strap = block([0, 39.5, -2], 42, 59.5, 18), boards = [9, 18].map((y) => block([0, y, -4], 37, 2, 37));
      const camera = block([0, 13, 66], 25, 24, 20, rx(-28 * DEG)), lens = can(put(camera, [0, 0, 16]), 20, 13, mul(camera.m, rx(Math.PI / 2))), cheeks = [-1, 1].map((s) => block([s * 15.5, 11, 62], 2.5, 34, 26));
      const mast = can([0, 50, -83], 4.5, 50, rx(-30 * DEG)), cap = can(put(mast, [0, 31, 0]), 19, 16, mast.m), posts = [-66, -34, 34].flatMap((z) => [-1, 1].map((s) => can([s * 16, 11, z], 5.5, 32)));
      const { sides, edges, skin, rings, all } = studio(from, [battery, strap, roof, camera, lens, ...cheeks, ...motors, ...arms, ...pads, ...boards, floor, cap, mast, ...hubs, ...posts]);
      const weave = ([x, y, z], a) => (a === 1 ? ((((Math.floor(x / 3.4) + Math.floor(z / 3.4)) % 4) + 4) % 4 < 2 ? 1.25 : 0.55) : 1);
      const ribs = ([x, y, z], a, top) => (top ? 0.9 : Math.cos(a * 14) > 0.1 && Math.abs(y) < 7 ? 0.35 : 1.15);
      const cable = (wide, ...p) => [300 * wide, () => { // a wire along a curve through the middle one of its three points, nearly
        const k = rnd(), l = 1 - k, a = rnd() * TAU;
        return [[0, 1, 2].map((i) => p[0][i] * l * l + p[1][i] * 2 * l * k + p[2][i] * k * k + (i === 1 ? Math.sin(a) : Math.cos(a) * 0.7) * wide), 0.95, 0.8 + 0.7 * Math.max(0, Math.sin(a)), 0.08];
      }];
      const wires = (s, colour) => [900, () => [put(s, [(upTo(3) - 1) * 3.6 + fuzz() * 0.35, 3.2, between(-46, 34)]), colour, 1.1, 0.05]];
      const disc = (much, bright, size, r) => [much, () => { const [x, z] = oneOf(MOTORS), a = rnd() * TAU, q = r(); return [[x + Math.cos(a) * q, 27, z + Math.sin(a) * q], 0.85, bright, size]; }];
      return asOne('drone', [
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
      const here = off(held(), fly.at), [m, o] = still ? [ry(0), here] : late(now || made.drone.from.view, here, dt, !!now), flying = t - fly.since > 0.8; // they are there by then
      if (still) is.sure = false;
      if (now) follow('drone', seenNow(MM), Math.max(...is.rate.map(Math.abs)) < 0.4 ? 0.15 : 0.5); // not in the middle of a quick turn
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
      const p = pointed(), from = facing('esp32', before(mul(leaning(p), STAND(0)), 160)), both = (f) => [-1, 1].map(f);
      const board = block([2.5, 0, 0], 52, 1.6, 28), module = block([-16.8, 1.25, 0], 25.5, 0.9, 18), lid = block([-13.2, 3, 0], 17.6, 2.6, 15.8), usb = block([26.2, 2.4, 0], 7.2, 3.2, 8.6), led = block([18.4, 1.2, 5.6], 1.7, 0.8, 1);
      const chips = [block([12.5, 1.5, 0], 5.4, 1.4, 5.4), block([3.5, 1.7, -4.8], 3.6, 1.8, 6.6)], buttons = both((s) => block([24, 1.7, s * 8], 4.6, 1.8, 3.8)), caps = both((s) => can([24, 3.1, s * 8], 2.6, 1)), strips = both((s) => block([2.46, -2.1, s * 12.7], 48.3, 2.6, 2.5));
      const small = [[1, 3, 1.6, 0.8], [1, 5, 1.6, 0.8], [6.4, 3.5, 0.8, 1.6], [8.4, 3.5, 0.8, 1.6], [12.5, 5.6, 1.6, 0.8], [15.6, 5.6, 1.6, 0.8], [9, -6, 1.6, 0.8], [18, -4, 0.8, 1.6]].map(([x, z, w, d]) => block([x, 1.05, z], w, 0.5, d));
      const { sides, edges, skin, rings, all } = studio(from, [board, module, lid, usb, led, ...chips, ...buttons, ...caps, ...strips, ...small]);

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
      const now = seenNow(MIL), { view } = now || made.esp32.from, away = off(view, [30, 0, 0]); // away: far to the right of the window, however the board is turned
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

  /* ------------------------------------------------------------------
     labscreen: the printed panel with the display in its window and the Raspberry Pi behind it. The two prints are
     measured from the project's case/ folder, the rest stands where its README puts it. x to the right, y up from
     the middle of the window, and how deep something is: from the front of the panel to the back
     ------------------------------------------------------------------ */
  const LAB = '/labscreen/', CM = 50, GAP = 62; // CM: mm in one. GAP: between its layers when it is apart
  const inside = (x, y, w, h, r) => { x = Math.abs(x); y = Math.abs(y); const a = Math.max(0, x - w + r), b = Math.max(0, y - h + r); return x <= w && y <= h && a * a + b * b <= r * r; }; // a rectangle with round corners, w and h half its size
  const box4 = (x, y, w, h, r) => [[x - w, y + h, r], [x + w, y + h, r], [x + w, y - h, r], [x - w, y - h, r]];
  const HOLES = [[0, 0, 38.5, 26, 1.5], ...[-119.06, 119.06].flatMap((x) => [-28.6, 3.15].map((y) => [x, y, 6.5, 3.25, 3.25]))]; // the window, and the slots in the ears
  const VENTS = Array.from({ length: 11 }, (_, i) => [i * 8 - 40, 0, 2, i === 0 ? 19.9 : i === 7 ? 22.23 : 25.5, 2]);
  const vent = (x, y) => { const v = VENTS[Math.round(x / 8) + 5]; return !!v && inside(x - v[0], y, v[2], v[3], v[4]); };
  const PANEL = { lines: [[[-58, 37, 5], [58, 37, 5], [58, 9.5, 0], [127, 9.5, 5], [127, -35, 5], [-127, -35, 5], [-127, 9.5, 5], [-58, 9.5, 0]], ...HOLES.map((h) => box4(...h).reverse())], solid: (x, y) => (inside(x, y + 12.75, 127, 22.25, 5) || (y > 0 && inside(x, y - 1, 58, 36, 5))) && !inside(x, y, 38.5, 26, 1.5) && (Math.abs(x) < 112 || !HOLES.some(([a, b, ...size], i) => i && inside(x - a, y - b, ...size))) };
  const CARRIER = { lines: [box4(0, 0, 53.5, 35.5, 3), ...VENTS.map((h) => box4(...h).reverse())], solid: (x, y) => inside(x, y, 53.5, 35.5, 3) && !vent(x, y) };
  // round those corners: a point of the line, and which way is out there
  function round(corners) {
    const p = corners.flatMap(([x, y, r], i) => {
      if (!r) return [[x, y]];
      const [u, v] = [corners[(i || corners.length) - 1], corners[(i + 1) % corners.length]].map(([a, b]) => { const d = Math.hypot(a - x, b - y); return [(a - x) / d, (b - y) / d]; });
      return [0, 1, 2, 3, 4].map((k) => { const c = 1 - Math.cos(k * TAU / 16), s = 1 - Math.sin(k * TAU / 16); return [x + r * (u[0] * s + v[0] * c), y + r * (u[1] * s + v[1] * c)]; });
    }), sums = [];
    let sum = 0;
    p.forEach(([x, y], i) => { const [a, b] = p[(i + 1) % p.length]; sums.push((sum += Math.hypot(a - x, b - y))); });
    return { long: sum, at() {
      const k = rnd() * sum;
      let i = 0;
      while (sums[i] < k) i++;
      const [x, y] = p[i], [a, b] = p[(i + 1) % p.length], d = sums[i] - (sums[i - 1] || 0), q = 1 - (sums[i] - k) / d;
      return [x + (a - x) * q, y + (b - y) * q, (y - b) / d, (a - x) / d];
    } };
  }
  const OUTLINE = new Map([PANEL, CARRIER].map((k) => [k, k.lines.map(round)]));

  // What the display shows, drawn like render() and test_pattern() in labscreen.py do. The rows are its demo data. With
  // { well: 1 } and { well: 2 } one and then both of the stacks with a problem run again, `yours` is one more stack:
  // [how it is, running, all], { error } can't reach Portainer, and { test } has the colours of its four rows
  const OK = 0, WARN = 1, DOWN = 2, OFF = 3, SAY = ['list-ok', 'list-warn', 'list-down', 'list-off'], GREEN = 1, AMBER = 2, RED = 3, STATE = [GREEN, AMBER, RED, 0];
  const STACKS = [['password-manager', DOWN, 0, 1], ['mail', WARN, 5, 6], ['reverse-proxy', OK, 1, 1], ['dns-updater', OK, 1, 1], ['media-server', OK, 1, 1], ['website', OK, 1, 1], ['game-server', OFF, 0, 2], ['cloud-storage', OK, 1, 1], ['monitoring', OK, 1, 1], ['other', OK, 8, 12]];
  let drawn = {};
  function display(what, now) {
    const key = JSON.stringify([what, now]);
    if (drawn.key === key) return drawn.pick;
    const { well = 0, yours, error, test } = what || {}, own = [-1, 0x2bdc6c, 0xffb300, 0xff4a4a, ...(test || []).flat().map(([r, g, b]) => r << 16 | g << 8 | b)], names = [];
    const pick = ink(73.44, 48.96, (g, W) => {
      const c = (colour, bright, mark = 0) => { g.fillStyle = tint(colour, bright, mark * 10); }, say = (t, x, y, px, align = 'left', weight = px < 21 ? 600 : 700) => { g.font = `${weight} ${px}px Onest`; g.textAlign = align; g.fillText(t, x, y); };
      const [clock, seconds] = [now.toTimeString().slice(0, 5), now.toTimeString().slice(0, 8)], cut = (words) => { g.globalCompositeOperation = 'destination-out'; words(); g.globalCompositeOperation = 'source-over'; }; // black on a colour: no dust there
      g.scale(W / 480, W / 480);
      if (test) {
        test.forEach((row, i) => {
          c(0.6, 1); say('ABCD'[i], 28, i * 80 + 40, 36, 'center');
          row.forEach((_, j) => { c(0.5, 1, 4 + i * 4 + j); g.fillRect(63 + j * 105, i * 80 + 6, 99, 68); });
        });
        cut(() => test.forEach((_, i) => ['RED', 'GREEN', 'BLUE', 'WHITE'].forEach((t, j) => say(t, 112.5 + j * 105, i * 80 + 40, 23, 'center', 800))));
        names.push([320, (x, y) => `test-${'ABCD'[Math.min(3, Math.floor(y / 80))]}`]);
        return;
      }
      const rows = STACKS.map(([name, sev, up, all], i) => (i < well ? [name, OK, all, all] : [name, sev, up, all]));
      if (yours) rows.push(['your-stack', ...yours]);
      const count = (sev) => rows.filter((r) => r[1] === sev).length, down = count(DOWN), warn = count(WARN), live = rows.filter((r) => r[0] !== 'other' && r[1] !== OFF), fine = live.filter((r) => r[1] === OK).length;
      const [badge, colour] = error ? ['OFFLINE', RED] : down ? [`${down} DOWN`, RED] : warn ? [`${warn} WARN`, AMBER] : ['ALL GOOD', GREEN];
      c(0.6, 0.85); say('homelab', 13, 23.5, 27); say(clock, 467, 23.5, 25.5, 'right');
      g.font = '800 21px Onest';
      const wide = g.measureText(badge).width + 26;
      c(0, 0.85, colour); rrect(g, 383 - wide, 7, wide, 33, 16.5); g.fill();
      cut(() => say(badge, 383 - wide / 2, 24, 21, 'center', 800));
      c(0.3, 0.45); g.fillRect(0, 45, 480, 2.4);
      names.push([44, (x) => (x > 392 ? 'time' : x > 380 - wide ? 'badge' : 'title')]);
      if (error) {
        c(0, 1, RED); say("Can't reach Portainer", 240, 147, 27, 'center');
        c(0.45, 0.8); say(error, 240, 184, 16.5, 'center'); say('retrying every 10s', 240, 210, 16.5, 'center');
        names.push([296, () => 'error']);
      } else {
        c(0, 1, fine === live.length ? GREEN : down ? RED : AMBER); say(`${fine}/${live.length}`, 13, 77.5, 38);
        const after = 13 + g.measureText(`${fine}/${live.length}`).width + 8;
        c(0.6, 1); say(`${18 + well + (yours ? yours[1] : 0)}/${23 + (yours ? yours[2] : 0)}`, 187, 77.5, 38);
        c(0.75, 1); say('6d 3h', 467, 64, 22.5, 'right');
        c(0.4, 0.65); say('stacks', after, 82.5, 17.5); say('running', 299, 82.5, 17.5); say('uptime', 467, 84, 17.5, 'right'); // small and too bright, and the holes in the letters fill up
        [['CPU', 12, GREEN], ['RAM', 58, GREEN], ['DISK', 71, AMBER]].forEach(([n, v, own], i) => {
          const x = 13 + i * 158;
          c(0.4, 0.7); say(n, x, 110.5, 18.5); g.fillRect(x + 138 * v / 100, 124, 138 * (1 - v / 100), 7);
          c(0, 1, own); g.fillRect(x, 123, 138 * v / 100, 9); c(0, 0.75, own); say(`${v}%`, x + 138, 110.5, 18.5, 'right');
        });
        c(0.3, 0.45); g.fillRect(13, 139.5, 454, 2.4);
        rows.sort((a, b) => (b[1] % 3) - (a[1] % 3) || (a[1] - b[1]) || (a[0] === 'other') - (b[0] === 'other') || (a[0] < b[0] ? -1 : 1)); // problems first
        const shown = rows.slice(0, 10);
        shown.forEach(([name, sev, up, all], i) => {
          const x = i < 5 ? 13 : 250, y = 160 + (i % 5) * 26, count = sev === OFF ? 'off' : `${up}/${all}`;
          disc(g, x + 7, y, 7.2, 0.4, sev === OFF ? 0.45 : 1, STATE[sev] * 10);
          c(0.4, 0.65, sev === OK ? 0 : STATE[sev]); say(count, x + 217, y, 19, 'right');
          const room = 217 - 22 - g.measureText(count).width - 8;
          c(0.55, sev === OFF ? 0.45 : 0.7); g.font = '600 19.8px Onest';
          let t = name;
          if (g.measureText(t).width > room) { while (g.measureText(`${t}…`).width > room) t = t.slice(0, -1); t += '…'; }
          say(t, x + 22, y, 19.8);
        });
        if (rows.length > 10) { c(0.4, 0.65); say(`+${rows.length - 10} more`, 467, 287, 14.5, 'right'); }
        names.push([91, (x) => (x < 178 ? 'stacks' : x < 372 ? 'running' : 'meters')], [137, (x) => (x > 322 ? 'disk' : 'meters')], [146, () => ''], [277, (x, y) => { const r = shown[(x > 240 ? 5 : 0) + Math.floor((y - 147) / 26)]; return !r ? '' : r[0] === 'your-stack' ? r[0] : SAY[r[1]]; }], [297, () => 'list-off']);
      }
      c(0.3, 0.55); say('192.0.2.2', 13, 305, 16); say(`updated ${seconds}`, 467, 305, 16, 'right');
      names.push([320, (x) => (x < 240 ? 'address' : 'updated')]);
    });
    drawn = { key, pick: () => {
      const [x, y, colour, bright, mark] = pick(), px = (x / 73.44 + 0.5) * 480, py = (0.5 - y / 48.96) * 320;
      return [x, y, colour, bright, own[Math.round(mark / 10)] ?? -1, names.find(([to]) => py <= to)?.[1](px, py)];
    } };
    return drawn.pick;
  }

  // Which of those is on. On its own page a click on the display goes on to the next one, and a line there can ask for one
  // by the name of a part. What the demos there have picked comes from demos/labtest.js: `tests`, the pattern as each kind of
  // panel shows it, which one it is (`pick`), and `yours`
  const NEXT = { down: 'warn', warn: 'good', good: 'error', error: 'test', test: 'down' }, SPECIAL = /^(error|test|test-[A-D]|yours)$/;
  function about(on) {
    const { tests, pick = 0, yours } = screen() || {};
    if (on === 'yours' && yours) return { well: 2, yours };
    if (on.startsWith('test') && tests) return { test: tests[on[5] ? 'ABCD'.indexOf(on[5]) : pick] };
    return on === 'error' ? { error: '<urlopen error [Errno 101] Network is unreachable>' } : { well: { warn: 1, good: 2 }[on] || 0 };
  }

  // For a ring it is about 100 px wide, and then there is only room for the most important things, in thick lines
  function tiny() {
    const show = ink(1.5, 1, (g, W) => {
      const c = (colour, bright, mark = 0) => { g.fillStyle = tint(colour, bright, mark * 10); }, bar = (x, y, w, h) => { rrect(g, x, y, w, h, h / 2); g.fill(); };
      g.scale(W / 150, W / 150);
      c(0.55, 1); bar(9, 11, 44, 8);
      c(0, 1.2, RED); bar(92, 6, 49, 18);
      g.font = '800 34px Onest'; g.fillText('6/8', 8, 43);
      [[12, GREEN], [58, GREEN], [71, AMBER]].forEach(([v, own], i) => { c(0.4, 0.55); bar(76, 32 + i * 9, 65, 5); c(0, 1.2, own); bar(76, 32 + i * 9, 65 * v / 100, 5); });
      [[RED, 38], [AMBER, 18], [GREEN, 30], [GREEN, 26], [GREEN, 34], [GREEN, 22]].forEach(([own, w], i) => {
        const x = 9 + 72 * (i > 2), y = 68 + i % 3 * 12;
        disc(g, x + 4.5, y, 4.7, 0, 1.2, own * 10);
        c(0.5, 0.9); bar(x + 14, y - 2.5, w, 5);
      });
    }, 450), own = [-1, 0x2bdc6c, 0xffb300, 0xff4a4a];
    const outline = round([[-0.87, 0.62, 0.07], [0.87, 0.62, 0.07], [0.87, 0.06, 0], [1.08, 0.06, 0.07], [1.08, -0.62, 0.07], [-1.08, -0.62, 0.07], [-1.08, 0.06, 0.07], [-0.87, 0.06, 0]]), glass = round(box4(0, 0, 0.77, 0.52, 0.03));
    const line = (way, colour, bright, wide) => () => { const [x, y, a, b] = way.at(), k = between(-wide, wide); dot(x + a * k, y + b * k, 0, colour, bright, 0.08); };
    return [
      [62, () => { const [x, y, colour, bright, mark] = show(); dot(x, y, -0.03, colour, bright * 1.3, 0.05, 0, own[Math.round(mark / 10)]); }],
      [22, line(outline, 0.8, 1.4, 0.014)], [9, line(glass, 0.7, 1.1, 0.008)], [3, () => { const [x, y] = circle(0.035); dot(side() * 0.975 + x, oneOf([-0.08, -0.48]) + y, 0, 0.95, 1.4, 0.08); }],
    ];
  }

  // The ways it can stand: how big a mm is there in a room of that size, how it is tipped and turned, and how far it sways.
  // At rest the display is in front, as big as it has to be to be read. Point at a line about the panel and all of that is
  // in view, at one about what is behind it and it comes apart: panel, display, Pi and the plate that holds them
  const desk = () => document.documentElement.classList.contains('desk');
  const POSES = {
    front: (r) => [Math.min(r.w / (desk() ? 124 : 104), Math.max(9.8 / innerHeight, r.w / 262), r.h / 78), 0.27, -0.06, 0.13],
    whole: (r) => [r.w / 266, 0.2, -0.08, 0.1],
    apart: (r) => (r.h > r.w * 0.9 ? [Math.min(r.w / 140, r.h / 224), 0.74, 0.26, 0.08] : [Math.min(r.w / 225, r.h / 225), 0.62, 0.6, 0.08]),
  };
  const PI = ['pi', 'usb', 'network', 'power', 'card'], INNER = new Set([...PI, 'board', 'bezel', 'carrier', 'posts', 'screws']);
  const ON = ['title', 'badge', 'time', 'stacks', 'running', 'meters', 'disk', 'list-ok', 'list-warn', 'list-down', 'list-off', 'your-stack', 'address', 'updated', 'error'], TESTS = ['test-A', 'test-B', 'test-C', 'test-D'];
  // pose, on: as it is now, or on its way to. shows, wide: what was drawn last and how much of it there was room for, and clock: when. clicked: it is on because of a click.
  // told: how dust.js was told to turn it, view: how it really stands, hand: what is added to it there. at: tipped and turned so far
  const lab = { pose: 'front', on: 'down', shows: '', wide: 1, clock: 0, clicked: false, room: null, told: null, view: null, hand: null, at: null, speed: [0, 0], since: 0, left: -9, due: false };
  const roomOf = () => (lab.room = measure(LAB) || lab.room || { x: 0, y: 0, w: 2, h: 1.6 }), big = () => POSES[lab.pose](lab.room || roomOf())[0];
  const goal = (t) => { const [, tip, mid, by] = POSES[lab.pose](lab.room || roomOf()); return [tip, mid + Math.sin(t * 0.24) * by]; };
  const stands = ([tip, mid], hand = ry(0)) => before(mul(hand, mul(rx(tip), ry(mid))), 3.2 / big()); // from where it is seen like that
  const inverse = ([a, b, c, d, e, f, g, h, j]) => { const A = e * j - f * h, B = f * g - d * j, C = d * h - e * g, det = a * A + b * B + c * C; return [A, c * h - b * j, b * f - c * e, B, a * j - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map((v) => v / det); };
  const labscreen = {
    make() {
      if (copying()) return build(tiny());
      const apart = lab.pose === 'apart', r = roomOf(), what = about(lab.on), from = facing(LAB, lab.view && !lab.since ? before(lab.view, 3.2 / big()) : stands(goal(0), leaning(pointed())));
      lab.shows = JSON.stringify(what);
      lab.wide = r.w / big();
      if (!(Date.now() - lab.clock < 1e4)) lab.clock = new Date();
      const z = (deep, layer) => 14.6 - deep + (apart ? (1.2 - layer) * GAP : 0);
      const slab = (layer, x, y, from, to, w, h) => block([x, y, (z(from, layer) + z(to, layer)) / 2], w, h, to - from), rod = (layer, x, y, from, to, wide) => can([x, y, (z(from, layer) + z(to, layer)) / 2], wide, to - from, rx(Math.PI / 2));
      const corners = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a * 48.5, b * 30.5])), feet = [-39, 19].flatMap((x) => [-24.5, 24.5].map((y) => [x, y]));
      // the panel, and the four posts on its back
      const panel = { ...slab(0, 0, 0, 0, 2.5, 254, 74), solid: PANEL.solid }, ribs = [slab(0, 0, -34, 2.5, 10.5, 212, 2), slab(0, 0, 36, 2.5, 10.5, 106, 2)], posts = corners.map(([x, y]) => rod(0, x, y, 2.5, 26.8, 8));
      // the display, and the socket on its back
      const lcd = slab(1, 0, 0, 2.8, 6.2, 84.5, 55), back = slab(1, 0, 0, 6.2, 7.8, 85, 56), socket = slab(1, -10, 24.5, 7.8, apart ? 16 : 12.6, 50.8, 5);
      // the Raspberry Pi 3B: its board is 85 by 56 mm
      const on3b = (x, y, from, to, w, h) => slab(2, x - 42.5, y - 28, from, to, w, h);
      const board = on3b(42.5, 28, 20.4, 21.8, 85, 56), pins = on3b(32.5, 52.5, apart ? 17.9 : 12.6, 20.4, 50.8, 5), usb = [29, 47].map((y) => on3b(78.5, y, 8, 20.4, 17, 13.4)), net = on3b(76.3, 10.25, 8, 20.4, 21.3, 16), plug = on3b(94, 10.25, 9.5, 18.5, 15, 11.5);
      const supply = on3b(10.6, 1.7, 17.5, 20.4, 8, 5.6), angle = on3b(10.6, -7, 15.6, 22.4, 11, 10), small = [on3b(32, 4.7, 14, 20.4, 15, 11.5), on3b(53.5, 5, 14.4, 20.4, 7, 14.5)], flex = [on3b(45, 11.5, 15, 20.4, 3, 22), on3b(3.6, 28, 15, 20.4, 3, 22)], chips = [on3b(25.5, 31.5, 19.2, 20.4, 14, 14), on3b(58, 35, 19.4, 20.4, 9, 9)];
      const card = on3b(4, 28, 21.8, 23.2, 14, 12), memory = on3b(27, 31, 21.8, 22.8, 14, 14);
      // the plate it is screwed to
      const carrier = { ...slab(3, 0, 0, 26.8, 29.3, 107, 71), solid: CARRIER.solid }, legs = feet.map(([x, y]) => rod(3, x, y, 21.8, 26.8, 6)), screws = corners.map(([x, y]) => rod(3, x, y, ...(apart ? [40, 42.5] : [29.3, 31.6]), 5.8));
      const { sides, edges, skin, rings, all, line, lit } = studio(from, [panel, ...ribs, ...posts, lcd, back, socket, board, pins, ...usb, net, plug, supply, angle, ...small, ...flex, ...chips, card, memory, carrier, ...legs, ...screws]);
      const { eye } = from, glass = z(2.7, 1), pitch = Math.max(1.5, 13 / innerHeight / big()); // pitch: from one line of the print to the next, as fine as it can be seen

      // a plate with holes: the side of it you see, and the lines round it and its holes, with the wall between front and back
      const plate = (s, cut, colour, much, name) => {
        const [w, h, d] = s.half, top = eye[2] > s.at[2] ? 1 : -1, bright = lit([0, 0, top]);
        return [
          [w * h * 4 * much, () => { const x = between(-w, w), k = Math.round((x + between(-h, h)) / pitch) * pitch, y = k - x; return Math.abs(y) < h && s.solid(x, y) ? [[x + fuzz() * 0.12, y + fuzz() * 0.12, s.at[2] + top * d], colour, bright * 0.8, 0] : null; }, name], // it is printed in lines
          ...OUTLINE.get(cut).flatMap((way) => [
            [way.long * d * 2 * 1.2, () => { const [x, y, a, b] = way.at(); return [[x, y, s.at[2] + between(-d, d)], colour, lit([a, b, 0]) * 0.9, 0.02]; }, name],
            [way.long * line * 4, () => { const [x, y] = way.at(); return [[x, y, s.at[2] + side() * d], colour + 0.08, 1.45, 0.06]; }, name],
          ]),
        ];
      };
      const named = (name, list) => list.map(([much, put]) => [much, put, name]), solid = (list, colour, much = 1.2, grain) => list.flatMap((s) => [sides(s, colour, much, grain), edges(s, Math.min(1, colour + 0.1), 0.8)]);
      const layers = (p, a) => (a === 2 ? 1 : 0.85 + 0.35 * Math.cos(p[2] * TAU / 1.6)), printed = (s, colour) => [skin(s, colour, 1.4, (q) => 0.85 + 0.35 * Math.cos(q[1] * TAU / 1.6)), rings(s, colour + 0.12, 1)];
      const cable = (colour, wide, ...p) => [1100 * wide, () => { // out of a plug and away to the back, along a curve
        const k = rnd(), l = 1 - k, a = rnd() * TAU, [x, y, deep] = [0, 1, 2].map((i) => p[0][i] * l * l + p[1][i] * 2 * l * k + p[2][i] * k * k);
        return [[x - 42.5 + Math.cos(a) * wide, y - 28 + Math.sin(a) * wide, z(deep, 2)], colour, (0.45 + 0.75 * Math.max(0, Math.sin(a))) * (1 - k * k), 0.05];
      }];
      const hole = ([x, y]) => { const a = rnd() * TAU, r = oneOf([1.4, 3]); return [[x + Math.cos(a) * r, y + Math.sin(a) * r, z(eye[2] > 0 ? 20.3 : 21.9, 2)], 0.9, 1.3, 0.05]; };
      const parts = [
        ...plate(panel, PANEL, 0.72, apart ? 0.7 : 1, 'panel'), ...named('panel', solid(ribs, 0.72, 1.2, layers)), ...named('posts', posts.flatMap((s) => printed(s, 0.72))),
        sides(lcd, 0.4, apart ? 0.35 : 0.15), ...named('bezel', [edges(lcd, 0.5, 0.8), sides(back, 0.15, 1), edges(back, 0.3, 0.8), ...solid([socket], 0.05, 1.5)]),
        ...named('pi', [...solid([board], 0.25, 1.1), ...solid([pins], 0.05, 1.5), ...solid(small, 0.85, 1.6), ...solid(flex, 0.5, 1.4), ...solid([...chips, memory], 0.45, 1.6), [440 * line, () => hole(oneOf(feet))], [apart ? 1500 : 0, () => [[between(-0.32, 0.32) - 34.1 + upTo(20) * 2.54, 24.5 + side() * 1.27 + between(-0.32, 0.32), z(between(12, 17.9), 2)], 1, 1.3, 0.05]]]),
        ...named('usb', solid(usb, 0.9, 1.4)), ...named('network', [...solid([net], 0.95, 1.4), ...solid([plug], 0.6, 1.4), cable(0.6, 2.7, [101, 10.25, 14], [122, 10.25, 15], [118, 0, 72])]), ...named('power', [...solid([supply], 0.95, 1.6), ...solid([angle], 0.35, 1.4), cable(0.35, 1.9, [10.6, -8, 22], [10.6, -9, 48], [14, -22, 84])]), ...named('card', solid([card], 0.95, 1.6)),
        ...plate(carrier, CARRIER, 0.55, 1, 'carrier'), ...named('carrier', legs.flatMap((s) => printed(s, 0.55))), ...named('screws', screws.flatMap((s) => [skin(s, 1, 2.5), rings(s, 1, 1.5)])),
        [apart ? 900 * line : 0, () => { const [x, y] = oneOf(corners), k = rnd(); return k * 32 % 1 < 0.5 ? [[x, y, z(26.8, 0) + (z(40, 3) - z(26.8, 0)) * k], 0.9, 0.9, 0.05] : null; }], // where the screws go
      ].filter(([much]) => much);
      const edge = r.w / 2, fits = (u) => { const x = Math.abs(u * 3.2) - edge + 0.1; return x < 0 || (x < 0.14 && rnd() * 0.14 > x); };
      const show = display(what, lab.clock), straight = (eye[2] - glass) / Math.hypot(eye[0], eye[1], eye[2] - glass);
      const face = straight > 0 && all([[1, () => { const [x, y, colour, bright, own, name] = show(); return [[x, y, glass], colour, bright * 1.25, 0.02, own, name]; }]], CM, 0, fits), much = face ? { front: 52, whole: 28, apart: 34 }[lab.pose] * Math.min(1, straight * 1.15) : 0;
      const s = build([[much, face], [98 - much, all(parts, CM, 0, fits, true)]], 0.12, true);
      // some lines are about several parts. With a name for those, a part still leads to the line that is about nothing else
      for (const [name, parts] of [['test', TESTS], ['display', [...ON, ...TESTS, 'bezel']], ['yours', ['your-stack', 'badge']], ['board', PI], ['mount', ['panel', 'posts', 'carrier']]]) group(s, name, parts);
      return s;
    },
    step(dt, still, t) {
      if (!seen()) Object.assign(lab, { view: null, at: null, since: 0, left: -9, clicked: false }); // it has just come up
      const names = lit() || [], p = pointer(), r = lab.room, k = big() * CM, over = p && Math.abs(p[0]) * k < r.w / 2 && Math.abs(p[1]) * k < r.h / 2, late = Date.now() - lab.clock > 1e4;
      let { pose, on } = lab;
      if (over || names.length) lab.left = t; // and it stays for a moment, or you couldn't go over to it with the pointer
      if (over) { /* pointing at the thing itself changes nothing about it */ } else if (names.length) {
        pose = names.some((n) => INNER.has(n)) ? 'apart' : names.some((n) => /^(panel|mount)$/.test(n)) ? 'whole' : 'front';
        on = names.find((n) => SPECIAL.test(n)) || 'down';
        lab.clicked = false;
      } else if (still || t - lab.left > 1) {
        pose = 'front';
        if (!lab.clicked || late) on = 'down';
      }
      lab.on = on;
      if (pose !== lab.pose || Math.abs(lab.room.w / big() / lab.wide - 1) > 0.03) { // or it has another room now, and ends somewhere else
        Object.assign(lab, { pose, since: t });
        window.Dust.settle();
        again(LAB, stands(goal(t), lab.hand || ry(0)));
      } else if (JSON.stringify(about(on)) !== lab.shows || (late && !made[LAB].busy)) again(LAB, made[LAB].from); // the real one draws its page again every ten seconds, and so does this
      const to = goal(t);
      lab.at = still || !lab.at ? to : lab.at.map((v, i) => { lab.speed[i] += (20 * (to[i] - v) - 9 * lab.speed[i]) * dt; return v + lab.speed[i] * dt; });
      if (lab.since && (still || t - lab.since > 1.2)) lab.since = 0; // it is there
      if (lab.view && !lab.since) follow(LAB, before(lab.view, 3.2 / big()), 0.16);
      lab.due = true;
    },
    // The dust stands beside a page, so things there are seen a little from the side. On a flat screen with words on it that looks
    // wrong, so this one is slanted back by as much: it looks as if it stood right in front of you. (On a phone dust.js does that)
    turn() {
      if (!lab.due) return mul(rx(0.12), ry(-0.2)); // a small copy
      lab.due = false;
      const now = seen(), { x, y } = lab.room, slant = [1, 0, 0, 0, 1, 0, -x / 3.2, desk() ? -y / 3.2 : 0, 1];
      lab.hand = now && lab.told ? mul(now, inverse(lab.told)) : ry(0); // what dust.js adds, for the pointer and for being dragged
      lab.view = mul(lab.hand, mul(rx(lab.at[0]), ry(lab.at[1])));
      return (lab.told = mul(inverse(lab.hand), mul(slant, lab.view)));
    },
    reach(r) {
      lab.room = r;
      const size = big() * CM;
      return [r.w / 2 / size, r.h / 2 / size, r.h / 2 / size, size];
    },
  };

  // On its own page a click on the display goes on to the next thing it can show
  const NOTES = { panel: 'printed panel', posts: 'screw posts', bezel: '3.5-inch display', pi: 'Raspberry Pi 3B', usb: 'USB', network: 'Ethernet', power: 'micro-USB power', card: 'microSD card', carrier: 'carrier', screws: 'M3 screws' };
  const mine = (e) => { const { scene, asked, base } = window.Dust.info(); return scene === LAB && asked === LAB && base === LAB && e.target.matches?.('#dust, html, body, main') && document.getElementById('ls-test') && window.Dust.under(e.clientX, e.clientY); }; // the part under the pointer
  const onIt = (name) => !!name && (ON.includes(name) || TESTS.includes(name));
  let press = null, noted = '';
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || (e.buttons && !noted)) return;
    const note = (!e.buttons && NOTES[mine(e)]) || '';
    if (note !== noted) window.Desk?.tip?.((noted = note), e);
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => { press = onIt(mine(e)) ? [e.clientX, e.clientY] : null; });
  document.addEventListener('click', (e) => {
    if (!press || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) return;
    e.stopPropagation(); // the page stays where it is
    Object.assign(lab, { on: NEXT[lab.on] || 'down', clicked: true, clock: new Date() });
    stir();
  });

  return { drone, esp32, [LAB]: labscreen };
});
