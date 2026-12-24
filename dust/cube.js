// dust/cube.js — the puzzle cube on /solutions/, made of the solutions: each is a piece of it, in the colour of the
// place it comes from, with its own code on every side, a dash for each line. Loaded when it is asked for, like things.js.
//
// The lines come from /solutions/index.json (`code`, see tools/site/build.mjs). With more solutions than there are places
// the cube gets a layer more. Point at a row of the page and its piece slides out, and it stays out while the row is open.

window.Dust.more(({ build, dot, between, side, upTo, rnd, part, mul, rx, ry, at, send, lit, pointer, sight }) => {
  const TAU = Math.PI * 2, HALF = 0.63, GONE = 8, REST = 0.7, NONE = []; // GONE: how far up the sides wait that can't be seen
  const eased = (dt, speed) => 1 - Math.exp(-dt * speed), shortest = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  const quarter = (t) => { const k = (t / 2.6) % 1, e = k < 0.5 ? 0 : Math.min(1, (k - 0.5) / 0.38); return (Math.floor(t / 2.6) + e * e * (3 - 2 * e)) * TAU / 4; };
  // the six sides of a piece: which way each looks (0 to 2 for x, y and z, and to which end), and which way is right and up on it
  const SIDES = [[0, 1, [0, 0, -1], [0, 1, 0]], [0, -1, [0, 0, 1], [0, 1, 0]], [2, 1, [1, 0, 0], [0, 1, 0]], [2, -1, [-1, 0, 0], [0, 1, 0]], [1, 1, [1, 0, 0], [0, 0, -1]], [1, -1, [1, 0, 0], [0, 0, 1]]];
  const FRONT = [1, 2, 4]; // the three you see before it turns, and all that a small one in a ring has
  let rows = [], pieces = [], K = 3, cell = 2 * HALF / K, turned = REST, now = REST, speed = 0, was = -9, since = 0, had = NONE, open = NONE;

  // the places in a cube of K layers: round the top one, round those under it, then the middle of the top. The lowest layer
  // is the one that turns, so there are none in that
  function places() {
    const mid = (K - 1) / 2, angle = ([x, , z]) => (Math.atan2(x - mid, z - mid) + TAU + 0.001) % TAU, outside = (v) => v === 0 || v === K - 1, all = [], inner = [];
    for (let y = K - 1; y > 0; y--) {
      const round = [];
      for (let x = 0; x < K; x++) for (let z = 0; z < K; z++) if (outside(x) || outside(z)) round.push([x, y, z]); else if (y === K - 1) inner.push([x, y, z]);
      all.push(...round.sort((a, b) => angle(a) - angle(b)));
    }
    return [...all, ...inner];
  }
  const outer = (place, [axis, end]) => place[axis] === (end > 0 ? K - 1 : 0);

  const cube = {
    needs: () => (window.Desk?.file?.('/solutions/index.json') ?? fetch('/solutions/index.json').then((r) => r.json())).then((list) => { rows = list; }),
    make() {
      for (K = 3; places().length < rows.length;) K++;
      cell = 2 * HALF / K;
      const sets = [...new Set(rows.map((r) => r.group))], most = Math.max(...rows.map((r) => r.lines)), middle = (v) => (v - (K - 1) / 2) * cell;
      pieces = places().map((place, i) => {
        const c = place.map(middle), up = place[1] === K - 1 ? 0.9 * HALF : 0, far = Math.hypot(c[0], up, c[2]);
        return { place, c, out: [c[0] / far, up / far, c[2] / far], by: [0, 0, 0], row: rows[i], set: sets.indexOf(rows[i]?.group) };
      });
      // where they go when the page speaks of all of them: each as far out as its code is long, or every place they come from by itself
      const ways = sets.map((_, n) => { const way = pieces.reduce((sum, q) => (q.set === n ? sum.map((v, j) => v + q.out[j]) : sum), [0, 0, 0]), far = Math.hypot(...way) || 1; return way.map((v) => v / far); });
      for (const q of pieces) if (q.row) Object.assign(q, { lines: q.out.map((v) => v * q.row.lines / most * 0.33), sets: ways[q.set].map((v) => v * 0.36) });

      const all = pieces.flatMap((q, i) => SIDES.map((s, n) => ({ q, i, s, n, out: outer(q.place, s) }))), code = all.filter((f) => f.out && f.q.row), empty = all.filter((f) => f.out && !f.q.row), inner = all.filter((f) => !f.out && f.q.row);
      const spot = (c, [axis, end, right, up], u, v) => c.map((w, j) => w + (j === axis ? end * cell / 2 : 0) + (right[j] * u + up[j] * v) * cell * 0.44);
      const rim = () => (rnd() < 0.5 ? [side(), between(-1, 1)] : [between(-1, 1), side()]), any = () => [between(-1, 1), between(-1, 1)];
      function put({ q, i, s, n, out }, [u, v], bright, size, tone = 0) {
        const p = spot(q.c, s, u, v);
        if (!out || !FRONT.includes(n)) p[1] += GONE;
        if (q.row) part(`piece-${i}`);
        dot(...p, q.row ? (q.set + 1) % 5 / 4 + tone : 0.08, bright, size, 15 + 10 * (i * 6 + n));
      }
      const low = [];
      for (let x = 0; x < K; x++) for (let z = 0; z < K; z++) for (const s of SIDES) if (s !== SIDES[4] && outer([x, 0, z], s)) low.push([[x, 0, z].map(middle), s]);
      const shape = build([
        [code.length * 0.62, () => put(code[upTo(code.length)], any(), 0.55, 0.12)],
        [code.length * 0.22, () => put(code[upTo(code.length)], rim(), 1.45, 0.16)],
        [code.length * 0.75, () => { // as many of its lines as fit
          const f = code[upTo(code.length)], { code: ends = NONE } = f.q.row, n = Math.min(20, ends.length / 2), wide = Math.max(34, ...ends), high = 1.7 / Math.max(12, n);
          let k, x, tries = 0;
          do { k = upTo(n); x = rnd() * wide; } while ((x < ends[k * 2] || x > ends[k * 2 + 1]) && ++tries < 60);
          put(f, [x / wide * 1.7 - 0.85, 0.85 - (k + 0.28 + rnd() * 0.5) * high], 1.9, 0.14, 0.08);
        }],
        [empty.length * 0.34, () => put(empty[upTo(empty.length)], rnd() < 0.6 ? rim() : any(), 0.75, 0.06)],
        [low.length * 0.34, () => { const [c, s] = low[upTo(low.length)]; dot(...spot(c, s, ...(rnd() < 0.6 ? rim() : any())), 0.08, 0.75, 0.06, 1); }],
        [inner.length * 0.16, () => put(inner[upTo(inner.length)], rnd() < 0.5 ? rim() : any(), 0.6, 0.05)],
      ]);
      const { names } = shape, number = (i) => names.get(`piece-${i}`) || names.set(`piece-${i}`, names.size + 1).get(`piece-${i}`);
      for (const name of ['lines', 'sets']) names.set(name, rows.map((_, i) => number(i))); // two names for all of them
      return shape;
    },
    step(dt, still, t) {
      since = t - was > 0.1 ? 0 : since + dt;
      was = t;
      const names = lit() || NONE, p = pointer(), over = p && Math.hypot(...p) < 1.25;
      if (names !== had) { had = names; open = [...document.querySelectorAll('.sol[open] > summary')].map((el) => el.dataset.dust); }
      const on = names.filter((n) => n.startsWith('piece-')), one = on.length === 1 && pieces[on[0].slice(6)];
      // the one the page is about comes to the front. Nothing turns away from a pointer that is on it
      if (one && !over) turned += shortest(turned, 0.32 - Math.atan2(one.c[0], one.c[2])) * (still ? 1 : eased(dt, 3));
      speed += ((still || over || one ? 0 : 0.14) - speed) * eased(dt, 5);
      now = turned += speed * dt;
      const eye = sight(0, 0)?.[0], whole = !eye || (since < 0.9 && !still); // until it has come together all sides are there, or half of the dust would fly away
      pieces.forEach((q, i) => {
        const name = `piece-${i}`, far = open.includes(name) || (one === q && !over) ? 0.5 : on.includes(name) ? (one ? 0.14 : 0.18) : 0, to = q[names[0]] || q.out;
        q.by = q.by.map((v, j) => v + (to[j] * (to === q.out ? far : 1) - v) * (still ? 1 : eased(dt, 8)));
        const [x, y, z] = q.by, moved = Math.hypot(x, y, z) > 0.02;
        SIDES.forEach((s, n) => {
          const [axis, end] = s, out = outer(q.place, s), seen = whole || ((out || moved) && end * (eye[axis] - q.c[axis] - q.by[axis]) > cell / 2);
          at(i * 6 + n + 1, x, y + (seen ? 0 : GONE) - (out && FRONT.includes(n) ? 0 : GONE), z);
        });
      });
      send(pieces.length * 6 + 1);
    },
    part: (t) => [ry(quarter(t))],
    solid: 3,
    push: 0.04,
    turn: () => { const a = now; now = REST; return mul(rx(0.52), ry(a)); }, // step says how it is turned, frame by frame. Asked without that, it is for a small one
    reach: [1.02, 1.04, 0.94],
  };
  return { '/solutions/': cube };
});
