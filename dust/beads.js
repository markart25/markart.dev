// dust/beads.js — the shape of /markart-dev/: an M, and round it a bead for every shape the dust knows, in as many
// strands as that takes. demos/beads.js answers for them on the page itself, and tells Dust.bead(name) which one gets
// a circle round it, or none.

window.Dust.more(({ N, build, dot, word, ball, circle, add, tilt, between, fuzz, upTo, part, rnd, mul, rx, ry, at, send, ahead, held, pointer }) => {
  const TAU = Math.PI * 2, R = 1.12, BEAD = 0.024, ROW = 75, SPEED = 0.22, GONE = 30; // ROW: with more on one strand they would touch. GONE: too far away to be seen
  let beads = [], ringed = '', turned = 0, swung = 0, pace = 1; // how far the ring has gone round and the M has swung, and how fast they go on

  // pages, what only the first page, its terminal and the formula box show, what was made with a tool, and what a line turns the dust into
  const KINDS = ['pages', 'places', 'tools', 'lines'], PLACES = /^(hello|about|projects|research|activity|elsewhere|contact|table|curve|surface)$/;
  const kindOf = (name) => (/^(\/|404$)/.test(name) ? 'pages' : PLACES.test(name) ? 'places' : /^made-with-/.test(name) ? 'tools' : 'lines');
  function thread() { // [name, how far round it is, how high, its kind]
    const all = [...new Set(window.DustShapes.names)], rows = Math.ceil(all.length / ROW), list = [];
    let round = 0;
    for (const kind of KINDS) {
      const some = all.filter((name) => kindOf(name) === kind);
      some.forEach((name, i) => { const row = i % rows; list.push([name, round + Math.floor(i / rows) + row / rows, (row - (rows - 1) / 2) * 0.09, kind]); });
      round += Math.ceil(some.length / rows) + 0.6;
    }
    return list.map(([name, a, y, kind]) => [name, a / round * TAU, y, kind]);
  }
  const spot = ([, a, y], by) => tilt([Math.cos(a + by) * R, y, Math.sin(a + by) * R], 0.3);
  window.Dust.bead = (name) => { ringed = name; return name && kindOf(name); };

  return {
    '/markart-dev/': {
      make() {
        const p = word('M', 1.35, '800 600px Onest', 0);
        let small = false;
        beads = thread();
        const share = 99 * Math.max(0.2, Math.min(0.42, beads.length * 330 / N)); // Dust.under looks at one dot in forty: each needs enough of them to be found
        const bead = () => {
          const i = upTo(beads.length), [name, a] = beads[i], p = ball(BEAD, 0.5);
          part(`bead:${name}`);
          dot(...(small ? add(spot(beads[i], 0), p) : p), a / TAU, 1.3, 0.12, small ? 0 : 8 + 10 * i);
        };
        const shape = build([
          [99 - share, () => {
            const [x, y] = p(), k = rnd(), z = k < 0.36 ? 0.24 : k < 0.6 ? -0.24 : between(-0.24, 0.24);
            dot(x, y, z, 0.5 + (x + y) * 0.45, k < 0.36 ? 1.4 : 0.6, 0.15);
          }],
          [share, bead],
          [1, () => { if (small) { bead(); return; } const [x, y] = circle(0.05 + fuzz() * 0.004); dot(x, y, fuzz() * 0.004, 0.9, 2.2, 0.1, 5 + 10 * beads.length); }],
        ]);
        small = !shape.place; // one of the small ones in the ring of projects: there nothing moves by itself
        // two names for each: Dust.under gives the first, a line on the page says the second (data-dust="shape:/mste/").
        // With one for both, dust.js would take a click on a bead for one that wants to go to its line
        beads.forEach(([name], i) => { shape.names.set(`bead:${name}`, i + 1); shape.names.set(`shape:${name}`, i + 1); });
        for (const kind of KINDS) shape.names.set(kind, beads.flatMap((b, i) => (b[3] === kind ? i + 1 : [])));
        shape.names.set('shapes', beads.map((_, i) => i + 1));
        return shape;
      },
      step(dt, still, t) {
        pace += ((still || held() ? 0 : 1) - pace) * (1 - Math.exp(-dt * 6));
        turned += SPEED * pace * dt;
        swung += pace * dt;
        const p = ahead((s) => beads.flatMap((b) => spot(b, turned + (s - t) * SPEED * pace)), t, still);
        for (let i = 0; i < beads.length; i++) at(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
        const on = beads.findIndex(([name]) => name === ringed) * 3;
        if (on < 0) at(beads.length, GONE, 0, 0); else at(beads.length, p[on], p[on + 1], p[on + 2]);
        send(beads.length + 1);
      },
      turn: () => mul(rx(0.12), ry(Math.sin(swung * 0.35) * 0.7)),
      reach: [1.19, 0.6, 0.6],
      // the pointer pushes the M about, but not the beads: those have to stay where you point
      push: { valueOf() { const p = pointer(); return held() ? 0.05 : p && Math.abs(Math.hypot(p[0] / 1.15, p[1] / 0.5) - 1) < 0.35 ? 0.2 : 1; } },
    },
  };
});
