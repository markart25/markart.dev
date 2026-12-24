// dust/print.js — the fingerprint of /research/anti-fingerprinting/, and a crowd of them. Loaded when one is asked
// for, like things.js.
//
// Sixteen ridges, two for each of the eight answers the page's demo got from the visitor's browser (Dust.print, a
// number each). The breaks in a ridge come from its number, so another browser has another print. 0 is an answer
// that everyone gives: nothing to tell you by, and the ridge closes. A number below 0 is one that is made up
// anew every time: its breaks wander. The dust of a ridge only ever runs along it, never across.

window.Dust.more(({ build, dot, circle, fuzz, upTo, oneOf, part, rnd, sway, X, Y, Z, send }) => {
  const RIDGES = 16, WIDE = 0.617, HIGH = 0.833, MIDDLE = 0.051, THICK = 0.0119, GRAIN = 0.0085, FINE = 0.0035;
  const NOBODY = [0x9b1f6a35, 0x4e8d02c7, 0xd2745be1, 0x17c3a94f, 0xa85e301d, 0x63f1d786, 0x3c0a9e52, 0xf5b64c29]; // the print until a browser has been asked
  // each ridge from the foot of its left leg up, over the top and down the right one, as far as it is inside the outline: points FINE apart
  const ridges = Array.from({ length: RIDGES }, (_, i) => {
    const r = 0.028 + 0.049 * i, w = 0.78 * r, path = [], x = [], y = [];
    for (let k = 0; k <= 60; k++) { const u = k / 60, v = 1 - u, by = (a, b, c, d) => v ** 3 * a + 3 * v * v * u * b + 3 * v * u * u * c + u ** 3 * d; path.push([by(-0.7 * r - 0.031, -0.76 * r - 0.011, -0.79 * r, -w), by(-0.935, -0.612, -0.306, MIDDLE)]); }
    for (let k = 1; k <= 120; k++) { const a = (1 - k / 120) * Math.PI; path.push([Math.cos(a) * w, MIDDLE + Math.sin(a) * r]); }
    for (let k = 1; k <= 40; k++) path.push([w + 0.0042 * i * k / 40, MIDDLE - 1.07 * k / 40]);
    let over = 0;
    for (let k = 1; k < path.length; k++) {
      const [a, b] = [path[k - 1], path[k]], far = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (; over < far; over += FINE) { const p = a[0] + (b[0] - a[0]) * over / far, q = a[1] + (b[1] - a[1]) * over / far; if ((p / WIDE) ** 2 + (q / HIGH) ** 2 < 1) { x.push(p); y.push(q); } }
      over -= far;
    }
    return { x: new Float32Array(x), y: new Float32Array(y), long: (x.length - 1) * FINE };
  });
  let all = 0;
  ridges.forEach((r) => { r.first = all; all += r.many = Math.round(r.long / GRAIN); });
  const from = new Uint8Array(all), now = new Float32Array(all), to = new Float32Array(all); // of every grain: its ridge, how far along that it is, and where it goes
  ridges.forEach((r, i) => from.fill(i, r.first, r.first + r.many));
  const deep = (x, y) => 0.34 - x * x * 0.6 - y * y * 0.28; // the ball of a thumb is round

  // lay the grains of ridge i out evenly on what the breaks of n leave of it
  function lay(i, n, moved = 0) {
    const { first, many, long } = ridges[i], h = Math.abs(n), bits = (k) => ((h >>> (k + (i % 2) * 9)) & 7) / 7;
    const marks = n ? [0.084 + bits(0) * 0.31 + i * 0.0126, 0.04, 0.05 + bits(3) * 0.21, 0.04 + bits(6) * 0.028] : [long + 1, 0]; // a line, a break, a line, a break
    const round = marks.reduce((a, b) => a + b), start = n ? ((h >>> 18) % 300 * 0.0014 + moved) % round : 0, inked = [];
    let sum = 0;
    for (let s = -(start < 0 ? start + round : start), k = 0; s < long; s += marks[k++ % marks.length]) {
      const a = Math.max(0, s), b = Math.min(long, s + marks[k % marks.length]);
      if (k % 2 === 0 && b > a) { inked.push([a, b]); sum += b - a; }
    }
    for (let j = 0, k = 0, before = 0; j < many; j++) {
      const s = (j + 0.5) / many * sum;
      while (k < inked.length - 1 && s > before + inked[k][1] - inked[k][0]) { before += inked[k][1] - inked[k][0]; k++; }
      to[first + j] = inked[k][0] + s - before;
    }
  }
  let print = null, last = 0; // last: when it was drawn last
  function read() { // another print? Then the grains have somewhere to go
    const asked = window.Dust.print || NOBODY;
    if (asked === print) return;
    print = asked;
    ridges.forEach((r, i) => { lay(i, print[i >> 1]); r.rests = false; });
  }

  const thumb = {
    make() {
      read();
      now.set(to);
      let rides = true;
      const shape = build([[1, () => {
        const j = upTo(all), i = from[j], [u, v] = circle(THICK * Math.sqrt(rnd()));
        part(`ridge-${i >> 1}`);
        if (rides) { dot(u, v, fuzz() * 0.012, i / 17, 1.1, 0.15, 8 + 10 * j); return; }
        const { x, y } = ridges[i], k = Math.round(now[j] / FINE); // small, in the ring on the home page, nothing moves it
        dot(x[k] + u, y[k] + v, deep(x[k], y[k]), i / 17, 1.1, 0.15);
      }]], 0.16);
      rides = !!shape.more;
      return shape;
    },
    step(dt, still, t) {
      read();
      const mine = !still && t - last < dt * 1.5, k = still ? 1 : 1 - Math.exp(-dt * 5); // mine: no other shape has had these bodies since
      let moved = false;
      last = t;
      ridges.forEach((r, i) => {
        const { x, y, first, many } = r, n = print[i >> 1];
        if (n < 0 && !still) { lay(i, n, t * (i % 2 ? -0.05 : 0.035)); r.rests = false; }
        if (r.rests && mine) return;
        let far = 0;
        for (let j = first; j < first + many; j++) {
          const go = to[j] - now[j], f = (now[j] += go * k) / FINE, p = Math.min(x.length - 2, f | 0), q = f - p;
          if (Math.abs(go) > far) far = Math.abs(go);
          X[j] = x[p] + (x[p + 1] - x[p]) * q; Y[j] = y[p] + (y[p + 1] - y[p]) * q; Z[j] = deep(X[j], Y[j]);
        }
        r.rests = far < 1e-4;
        moved = true;
      });
      if (moved) send(all);
    },
    reach: (r) => (r.h < 1 ? [0.7, 0.94, 0.9] : [0.7, 0.86, 0.86]), // on a phone it keeps off the bar and the buttons
    push: 0.08, // what you point at has to stay where it is
  };

  // a crowd in which everyone gives the same answers: four rows of whole prints, the back ones further up
  const ROWS = [[5, 0.3], [6, 0.255], [7, 0.215], [8, 0.18]].map(([many, size], i, rows) => ({ many, size, y: -0.6 + rows.slice(0, i).reduce((up, [, s]) => up + s * 1.75, 0) + (size - 0.3) * 0.835, z: 0.45 - i * 0.35 })), people = ROWS.flatMap((r) => Array(Math.round(r.many * r.size ** 2 * 300)).fill(r));
  const crowd = {
    make: () => build([[1, () => {
      const { many, size, y, z } = oneOf(people), [u, v] = circle(0.022 * Math.sqrt(rnd()));
      let i;
      do i = from[upTo(all)]; while (i % 2 === 0); // half the ridges, twice as thick: they are small
      const ridge = ridges[i], k = upTo(ridge.x.length), p = ridge.x[k] + u, q = ridge.y[k] + v;
      dot((upTo(many) - (many - 1) / 2) * size * 1.46 + p * size, y + q * size, z + deep(p, q) * size, i / 17, 1.05 + z * 0.4, 0.1);
    }]], 0.14),
    turn: sway(0.05, 0, 0.4, 0.26),
  };

  return { '/research/anti-fingerprinting/': thumb, crowd };
});
