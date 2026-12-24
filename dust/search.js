// dust/search.js — the tree on the P vs NP page: a search the solver in demos/sat.js really made, and a light
// that goes through it the way the solver went. Loaded the first time it is asked for, like things.js.
//
// Every fork is a guess, every end a contradiction, and the last end may be the answer. The light goes down
// with each guess, and from a dead end back up to the last fork that has another way left. The page hands its
// own searches in with Dust.remake, as { tree }, and on that object the two talk to each other:
//   up, deep, found   each branch's parent, how many guesses down it is, and the way to the answer if there is one
//   goal              a branch the light has to go to and wait at, or 'check': straight down to the answer
//   at                the branch it got to last
//   again             true: begin the search again
//   passed(i)         is called when it gets to one
//   steady            true while the tree mustn't turn, because someone points at it
//   pick(x, y, px)    the branch at this point of the window, if one is within so many pixels

window.Dust.more(({ build, dot, ball, strand, add, upTo, oneOf, part, group, mul, rx, ry, at, send, ahead, sight, tree: given }) => {
  const TAU = Math.PI * 2, BEADS = 140, GONE = 30; // GONE: too far away to be seen
  const mix = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k);

  // Until the page has made one: 50 variables, 213 clauses, seed 426 (FIRST in sat.js). One bit for each
  // branch in the order they were tried, 1 where another guess came after it
  const first = { up: [0], deep: [0] };
  for (let i = 1, open = [0, 0]; i < 121; i++) {
    const p = open.pop();
    first.up.push(p); first.deep.push(first.deep[p] + 1);
    if (parseInt('ffcc9c1f05c3d8c9c707362c7ca4670'[i >> 2], 16) >> (3 - i % 4) & 1) open.push(i, i);
  }
  const way = ({ up }, i) => { const w = [i]; while (i) w.unshift((i = up[i])); return w; }; // the branches from the top down to this one
  first.found = way(first, 120);

  // Round a cone, in the order they were tried: once round is the whole search. A branch that led all the way
  // round stands in the middle, like a trunk
  let tree = first;
  function lay() {
    const { up, deep } = tree, n = up.length, kids = up.map(() => 0), D = Math.max(8, ...deep), many = up.map(() => 1), x = up.map(() => 0), z = up.map(() => 0);
    for (let i = 1; i < n; i++) kids[up[i]]++;
    const all = up.map((_, i) => i), ends = all.filter((i) => !kids[i]), forks = all.filter((i) => kids[i]), leaves = up.map(() => 1);
    ends.forEach((i, k) => { const a = (k + 0.5) / ends.length * TAU; x[i] = Math.cos(a); z[i] = Math.sin(a); });
    for (let i = n - 1; i > 0; i--) { if (kids[i]) leaves[i]--; x[up[i]] += x[i]; z[up[i]] += z[i]; leaves[up[i]] += leaves[i]; many[up[i]] += many[i]; }
    tree.angle = all.map((i) => Math.atan2(z[i], x[i]));
    tree.pick = pick;
    tree.spots = deep.map((d, i) => { const r = (d ? 0.16 + 0.9 * Math.pow(d / D, 1.05) : 0) / (kids[i] && !i ? Math.max(1, leaves[i] - 1) : leaves[i]); return [x[i] * r, 0.86 - d * 1.64 / D, z[i] * r]; });
    tree.long = up.map((p, i) => Math.hypot(...tree.spots[i].map((v, j) => v - tree.spots[p][j])));
    const down = []; // to each from the top, along the branches
    tree.gap = Math.max(...up.map((p, i) => (down[i] = i ? down[p] + tree.long[i] : 0))) / (BEADS - 1);
    return { n, D, forks, ends, many };
  }
  const along = (w, d) => { const k = Math.min(w.length - 1, Math.floor(d)), a = tree.spots[w[k]], b = tree.spots[w[k + 1] ?? w[k]]; return a.map((v, j) => mix(v, b[j], d - k)); }; // d guesses down that way
  // The way there as beads, each of them always as far from the top: they come and go, but none of them moves, or they
  // would be flung out of every corner. Only the light at its end flies
  function thread(w, d) {
    const beads = [];
    for (let k = 0, left = 0; k < d; left -= tree.long[w[++k]]) {
      const long = tree.long[w[k + 1]], to = Math.min(1, d - k) * long;
      for (; left <= to && beads.length < BEADS; left += tree.gap) beads.push(along(w, k + left / long));
    }
    return beads;
  }

  function pick(x, y, px) { // near on the screen, that is, not in space
    const line = sight(x, y);
    if (!line) return null;
    const [eye, to] = line, w = to.map((v, j) => v - eye[j]), long = Math.hypot(...w), a = Math.hypot(w[0], w[2]) || 1, r = [-w[2] / a, 0, w[0] / a], u = [r[1] * w[2] - r[2] * w[1], r[2] * w[0] - r[0] * w[2], r[0] * w[1] - r[1] * w[0]].map((v) => v / long);
    const scale = Math.hypot(3.2, (2 * x - innerWidth) / innerHeight, 1 - 2 * y / innerHeight) / long * innerHeight / 2;
    const flat = tree.spots.map((p) => { const v = p.map((c, j) => c - eye[j]), of = (b) => v[0] * b[0] + v[1] * b[1] + v[2] * b[2], far = of(w) / long / long; return [of(r) / far * scale, of(u) / far * scale, far]; });
    let best = null, least = px;
    flat.forEach(([bx, by, far], i) => { // the start of a branch belongs to the fork it comes from, and what is in front comes first
      const [ax, ay] = flat[tree.up[i]], dx = bx - ax, dy = by - ay, k = Math.max(0.35, Math.min(1, -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(ax + dx * k, ay + dy * k) + (far - 0.8) * 12;
      if (d < least) { least = d; best = i; }
    });
    return best;
  }

  let go = null, paused = 0, facing = 0, swung = 0; // go: the trip the light is on, { a: way, from: how far down it, b: way, turn: down to where they are the same, began, lasts, to }
  function where(t) {
    const { a, from, b, turn, began, lasts } = go, up = from - turn, x = (t < began ? 0 : t < began + lasts ? ease((t - began) / lasts) : 1) * (up + b.length - 1 - turn);
    return x < up ? [a, from - x] : [b, turn + x - up];
  }
  function head(to, t, lasts) {
    const [a, from] = go ? where(t) : [[0], 0], b = way(tree, to);
    let same = 0;
    while (same < Math.min(a.length, b.length) - 1 && a[same + 1] === b[same + 1]) same++;
    const turn = Math.min(same, from);
    go = { a, from, b, turn, to, began: t, lasts: lasts ?? 0.16 + Math.min(0.5, (from - turn) * 0.05) + (b.length - 1 - turn) * 0.1 };
  }

  // How far it goes to the sides, up and down. On a phone it stands far above the middle of the window (or below it), where
  // what is near the eye looks bigger and further out: there it is as big, and as high, as it takes for the top and the
  // lowest end in front to be seen at the edges of the room
  const TILT = 0.3;
  function reach(r) {
    if (document.documentElement.classList.contains('desk')) return [1.1, 0.87, 1.09];
    let size = 0.3, y = r.y;
    for (let n = 0; n < 8; n++) {
      const a = TILT + Math.atan(y / 3.2), c = Math.cos(a), s = Math.sin(a), seen = (up, out) => (y + (up * c - out * s) * size) * 3.2 / (3.2 - (up * s + out * c) * size);
      const top = seen(0.88, 0), end = seen(-0.8, 1.06);
      size = Math.min((r.w - 0.16) / 2.2, size * r.h * 0.95 / (top - end));
      y += r.y - (top + end) / 2;
    }
    return [1.1, 1, 1 + 2 * (y - r.y) / size, size];
  }

  return {
    '/research/p-vs-np/': {
      make() {
        const now = given() || first;
        if (now !== tree || !tree.spots) go = null;
        tree = now;
        const { n, D, forks, ends, many } = lay(), { spots, up, deep, found } = tree, good = found.filter((i) => i), answer = good[good.length - 1];
        const size = Math.min(1, 0.2 + n / 130), fine = Math.min(1, Math.sqrt(150 / n)), last = way(tree, answer || n - 1); // a small tree gets less dust, not brighter dust
        const dead = ends.filter((i) => i !== answer);
        const lies = thread(last, last.length - 1);
        let small = true; // in a ring of small ones nobody moves the light: there it lies on the way to the answer
        const bead = (i, r, rides) => { part('walk'); dot(...(small ? add(i === BEADS ? spots[last.at(-1)] : oneOf(lies), r) : r), 1, 2.1, 0.2, rides + 10 * i); };
        const s = build([
          [n > 1 ? 60 : 0, () => { const i = 1 + upTo(n - 1), k = Math.sqrt(many[i] / n); part('search'); dot(...strand(spots[up[i]], spots[i], 0.003 + k * 0.009), (deep[i] - 0.4) / D, 0.8 + k * 0.5, k * 0.2); }],
          [16, () => { const i = oneOf(forks); part('fork'); dot(...add(spots[i], ball(0.012 + 0.012 * fine, 0.3)), deep[i] / D, 1.35, 0.1); }],
          [dead.length ? 9 : 0, () => { const i = oneOf(dead); part('ends'); dot(...add(spots[i], ball(0.008 + 0.011 * fine)), deep[i] / D, 1.1, 0.05); }],
          [answer ? 9 : 0, () => { const i = oneOf(good); part('good'); dot(...strand(spots[up[i]], spots[i], 0.007), 1, 1.25, 0.25); }],
          [answer ? 3 : 0, () => { part('good'); dot(...add(spots[answer], ball(0.05, 0.3)), 1, 1.4, 0.3); }],
          [n > 1 ? 9 : 0, () => bead(upTo(BEADS), ball(0.008, 0.2), 5)],
          [3, () => bead(BEADS, ball(0.034, 0.3), 8)],
        ], 1 - 0.87 * size, true);
        small = !s.place;
        // as lists of parts: then dust.js lights them for the text, and leaves what the pointer is on to the page (see pick)
        if (!small) { group(s, 'forks', ['fork']); group(s, 'tree', ['search', 'fork', 'ends', 'good', 'walk']); if (answer) group(s, 'answer', ['good']); }
        return s;
      },
      step(dt, still, t) {
        const { goal, found, up } = tree, last = up.length - 1, answer = found[found.length - 1], stay = typeof goal === 'number' ? goal : null;
        if (!go) { go = { a: [0], from: 0, b: [0], turn: 0, to: 0, began: t, lasts: 0 }; paused = 0.6; facing = tree.angle[Math.min(1, last)]; tree.at = 0; }
        const there = t >= go.began + go.lasts;
        if (still) { if (go.to !== (stay ?? answer ?? 0) || !there) head(stay ?? answer ?? 0, t, 0); tree.at = go.to; go.began = t - 1; }
        else if (stay !== null) { if (go.to !== stay) head(stay, t, 0.3); else if (there && tree.at !== stay) { tree.at = stay; tree.passed?.(stay); } paused = 0.9; }
        else if (goal === 'check' && answer) { if (there && (paused -= dt) <= 0) { const down = go.to === answer; head(down ? 0 : answer, t, down ? 0.4 : 0.9); paused = down ? 0.25 : 1.4; } }
        else if (tree.again) { tree.again = false; head(0, t, 0.4); paused = 0.3; }
        else if (there) {
          if (tree.at !== go.to) { tree.at = go.to; tree.passed?.(go.to); if (go.to === last) paused = answer ? 5 : 0.8; }
          if ((paused -= dt) <= 0) { if (go.to === last) { head(0, t, 0.7); tree.at = 0; paused = 0.8; } else head(go.to + 1, t); }
        }
        const beads = thread(...where(t));
        for (let i = 0; i < BEADS; i++) at(i, ...(beads[i] || [GONE, 0, 0]));
        at(BEADS, ...(stay !== null ? tree.spots[stay] : ahead((s) => along(...where(s)), t, still))); // to where you point it takes the short way
        send(BEADS + 1);
        if (!tree.steady) { const a = tree.angle[go.to]; facing += Math.atan2(Math.sin(a - facing), Math.cos(a - facing)) * (1 - Math.exp(-dt * 0.9)); swung += dt; }
      },
      turn: () => mul(rx(TILT), ry(facing - 0.95 + Math.sin(swung * 0.3) * 0.16)), // where the light is stays in front, a little to the right
      reach,
      push: 0.15, // it is there to be pointed at
    },
  };
});
