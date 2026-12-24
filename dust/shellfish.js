// dust/shellfish.js — the shell on /shellfish/ and the animal that lives in it, a nautilus. The last turn of the
// shell is the line in the page's demo: its commands share it out from the opening in, and what runs inside one
// of them is the turn within that. The animal goes by the verdict (data-mood on #sf-demo, see demos/danger.js):
// it is out when a command is safe, half in when it is not quite, and behind its hood when it is dangerous.

window.Dust.more(({ build, dot, between, fuzz, upTo, part, rnd, mul, rx, ry, rz, at, send }) => {
  const TAU = Math.PI * 2, mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  // a tube wound into a spiral that widens as it goes: `a` is how far along it, `b` where on its skin
  const END = TAU * 3.05, B = 0.172, R = 0.86, TUBE = 0.49, START = Math.exp(-2 * B * END), LEAN = -1.86, MX = -0.03, MY = 0.27; // LEAN: so that it opens to the right
  const skin = (a, b, wide) => { const r = R * Math.exp(B * (a - END)), c = r * (1 + TUBE * wide * Math.cos(b)); return [Math.cos(a + LEAN) * c + MX, Math.sin(a + LEAN) * c + MY, r * TUBE * 1.12 * Math.sin(b)]; };

  // Where a point of the animal is: s is how far out of the opening, u up from the middle of it, v towards you.
  // Further in than the opening (s below 0) it follows the tube
  const W = Math.hypot(B, 1), DOOR = END + LEAN, OUT = [(B * Math.cos(DOOR) - Math.sin(DOOR)) / W, (B * Math.sin(DOOR) + Math.cos(DOOR)) / W], UP = [-OUT[1], OUT[0]], P = [0, 0, 0]; // P: the same one every time, there are a thousand of them in a frame
  function place([s, u, v]) {
    const k = s < 0 ? 1 + s * B / (R * W) : 1, a = Math.log(k) / B, c = Math.cos(a), i = Math.sin(a), on = Math.max(0, s);
    P[0] = MX + Math.cos(DOOR + a) * R * k + OUT[0] * on + (UP[0] * c - UP[1] * i) * u * k;
    P[1] = MY + Math.sin(DOOR + a) * R * k + OUT[1] * on + (UP[0] * i + UP[1] * c) * u * k;
    P[2] = v * k;
    return P;
  }

  // The animal, o of the way out, from 0 to 1. Its head comes first, the hood lifts for it, and the arms come last
  const head = (o) => -0.42 * (1 - ease(o * 1.1)), long = (o) => ease((o - 0.15) / 0.85), lifted = (o) => ease(o / 0.8);
  const face = (a, b, o) => [head(o) + 0.03 + 0.31 * Math.cos(a), 0.36 * Math.sin(a) * Math.sin(b), 0.39 * Math.sin(a) * Math.cos(b)], eye = (z, o) => [head(o) + 0.19, 0.07, z * 0.31];
  const ARMS = 38, LINKS = 14, arms = Array.from({ length: ARMS }, (_, i) => {
    const a = i * 2.39996, k = Math.sqrt((i + 0.5) / ARMS), u = 0.2 * k * Math.sin(a) - 0.12, v = 0.28 * k * Math.cos(a), far = Math.hypot(1, u * 1.35 + 0.03, v * 1.5);
    return { s: 0.01 + 0.31 * Math.sqrt(1 - (u / 0.36) ** 2 - (v / 0.39) ** 2), u, v, to: [1 / far, (u * 1.35 + 0.03) / far, v * 1.5 / far], long: i % 17 === 5 ? 0.82 : between(0.34, 0.6), f: rnd() * TAU };
  });
  const arm = (i, d, o) => { const { s, u, v, to, f } = arms[i], x = d * arms[i].long * long(o); return [head(o) + s + to[0] * x, u + to[1] * x - 0.12 * x * x + 0.05 * d * Math.sin(x * 9 + f), v + to[2] * x + 0.06 * d * Math.cos(x * 8 + f)]; }; // d of the way along it
  const ROWS = 40, COLS = 9;
  function hood(p, q, o) { // p goes from its hinge on the shell to its edge, q across. Shut, it is as wide as the opening
    const k = lifted(o), a = mix(-1.54, -0.3, k), l = mix(0.82, 0.58, k), wide = mix(0.46 * Math.sqrt(Math.max(0, 1 - ((0.41 - 0.82 * p) / 0.43) ** 2)), 0.37 * (1 - p ** 3) ** 0.6, k), high = mix(0.07, 0.17, k) * Math.sin(Math.PI * Math.min(1, p * mix(1, 0.9, k) + 0.1 * k)) * (1 - q * q);
    return [Math.cos(a) * p * l - Math.sin(a) * high, 0.41 + Math.sin(a) * p * l + Math.cos(a) * high, q * wide];
  }

  // It is made of small clumps of dots. Each says where its middle is; the dots are where it is when all of it is out
  const RINGS = 8, SPOKES = 14, HOOD = ARMS * LINKS, FACE = HOOD + ROWS * COLS, EYES = FACE + RINGS * SPOKES;
  const clumps = Array.from({ length: EYES + 2 }, (_, i) => {
    if (i < HOOD) return (o) => arm(Math.floor(i / LINKS), (i % LINKS + 0.5) / LINKS, o);
    if (i < FACE) return (o) => hood((Math.floor((i - HOOD) / COLS) + 0.5) / ROWS, ((i - HOOD) % COLS + 0.5) / COLS * 2 - 1, o);
    if (i < EYES) return (o) => face((Math.floor((i - FACE) / SPOKES) + 0.5) / RINGS * 1.75, ((i - FACE) % SPOKES + 0.5) / SPOKES * TAU, o);
    return (o) => eye(i === EYES ? 1 : -1, o);
  });
  const rest = clumps.flatMap((f) => [...place(f(1))]), from = new Float32Array(rest.length); // from: how far each is from there
  const GONE = 30, put = (i, suv, ...look) => { part('animal'); dot(...place(suv), ...look, (i < HOOD ? 5 : 8) + 10 * i); }; // 5: an arm that is all the way in is put out of sight at once
  let o = 1, was = 0;

  return {
    '/shellfish/': {
      make: () => build([
        [62, () => {
          const a = END + Math.log(between(START, 1)) / (2 * B); // more dust where it is wider
          const b = rnd() * TAU, rib = 0.5 + 0.5 * Math.sin(a * 15), back = (END - a) / TAU; // turns in from the opening
          part(back < 1 ? `rib-${Math.floor(back * 15)}` : back < 2 ? 'inside' : 'deep'); // the commands the checker finds in a line, and those within them
          dot(...skin(a, b, 0.98), 0.15 + 0.85 * (a / END) * (0.6 + 0.4 * Math.cos(b)), 0.35 + rib * 0.95, rib * 0.25);
        }],
        [4, () => { const [x, y, z] = skin(END, rnd() * TAU, 1); dot(x, y + fuzz() * 0.01, z, 1, 1.4, 0.3); }], // the opening
        [18, () => { const i = upTo(ARMS), j = upTo(LINKS), d = (j + rnd()) / LINKS, a = rnd() * TAU, r = 0.013 * (1 - 0.6 * d), [s, u, v] = arm(i, d, 1); put(i * LINKS + j, [s, u + Math.cos(a) * r, v + Math.sin(a) * r], 0.05 + 0.35 * d, d > 0.9 ? 1.7 : 1.05, 0.08); }],
        [11, () => { const n = upTo(ROWS * COLS), p = (Math.floor(n / COLS) + rnd()) / ROWS, q = (n % COLS + rnd()) / COLS * 2 - 1, [s, u, v] = hood(p, q, 1); put(HOOD + n, [s, u + fuzz() * 0.006, v], 0.7 + 0.25 * p, p > 0.95 ? 1.7 : 0.9 + 0.4 * Math.sin(p * 30 + q * q * 4), 0.1); }],
        [9, () => { const n = upTo(RINGS * SPOKES), a = (Math.floor(n / SPOKES) + rnd()) / RINGS * 1.75, b = (n % SPOKES + rnd()) / SPOKES * TAU; put(FACE + n, face(a, b, 1), 0.2, Math.sin(a * 11 + Math.sin(b * 5)) * Math.sin(b * 9) > 0.25 ? 1.1 : 0.55, 0.08); }],
        [3, () => { // its eyes. The one on the far side would shine through the head, so it gets less light
          const z = rnd() < 0.75 ? 1 : -1, a = rnd() * TAU, ring = rnd() < 0.55, k = Math.sqrt(rnd()), r = ring ? between(0.05, 0.068) : k * 0.08, [s, u, v] = eye(z, 1);
          put(z > 0 ? EYES : EYES + 1, [s + Math.cos(a) * r, u + Math.sin(a) * r, v + z * (ring ? 0.075 : 0.07 - 0.05 * k * k)], ring ? 1 : 0.35, (ring ? 1.9 : 0.4) * (z > 0 ? 1 : 0.4), ring ? 0.2 : 0.05);
        }],
      ]),
      step(dt, still, t) {
        const to = [1, 0.45, 0][document.getElementById('sf-demo')?.dataset.mood] ?? 1;
        o += (to - o) * (still ? 1 : 1 - Math.exp(-dt * (to < o ? 6 : 1.6))); // in at once, out again slowly
        if (Math.abs(to - o) < 0.002) o = to;
        if (o !== was) {
          clumps.forEach((f, i) => { const p = place(f(o)); for (let j = 0; j < 3; j++) from[i * 3 + j] = p[j] - rest[i * 3 + j]; });
          was = o;
        }
        for (let i = HOOD; i < clumps.length; i++) at(i, from[i * 3], from[i * 3 + 1], from[i * 3 + 2]); // every time: another shape may have used these since
        const wide = 0.05 * long(o), gone = wide < 0.006;
        for (let i = 0; i < HOOD; i++) { // the arms never keep quite still
          const d = (i % LINKS + 0.5) / LINKS, { f } = arms[Math.floor(i / LINKS)], far = wide * d * Math.sqrt(d), u = far * Math.sin(t * 1.5 - d * 3 + f);
          if (gone) at(i, 0, GONE, 0); else at(i, from[i * 3] + UP[0] * u, from[i * 3 + 1] + UP[1] * u, from[i * 3 + 2] + far * Math.cos(t * 1.2 - d * 2.6 + f * 1.7));
        }
        send(clumps.length);
      },
      turn: (t) => mul(rx(-0.1), mul(ry(Math.sin(t * 0.28) * 0.44 - 0.2), rz(0.045 * Math.sin(t * 1.6) * o))), // it rocks as it swims
      reach: [1.05, 1.02, 1.2],
      solid: 1,
      push: 0.15, // what you point at has to stay where it is
    },
  };
});
