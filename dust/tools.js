// dust/tools.js — what was made with one tool, going round the tool's logo: made-with-python,
// made-with-rust and so on. Open a tool in the about section and the dust is exactly what is in its
// list (stack.js). Loaded the first time one of them is asked for, like things.js and marks.js.
//
// What was made with a tool is read from #stack-map in index.html, and its logo from its button there.
// Each thing is a small copy of its own page's shape, named by its path.

window.Dust.more(({ build, dot, mini, part, rnd, fuzz, between, side, needs, sway, TURN, PART, at, send, ahead, lit }) => {
  const TAU = Math.PI * 2, STEPS = 180;
  const R = 0.3, SIGN = 0.18; // half as wide as a small one is, and as the logo where there is only one of them. The ring is made to fit round these, then all of it into the room
  const mix = (a, b, k) => a + (b - a) * k;
  const times = (m, [x, y, z]) => [0, 1, 2].map((r) => m[r] * x + m[r + 3] * y + m[r + 6] * z);
  const away = () => dot(between(-2, 2), side() * between(1.7, 2.6), between(-1, 0.6), rnd(), 0.3, 0.05, 9); // above and below the window, where what isn't needed waits

  // the about section, which another page has to fetch
  let about = null;
  const read = () => (about ||= (document.getElementById('stack-map') ? Promise.resolve(document) : fetch('/').then((r) => r.text()).then((html) => new DOMParser().parseFromString(html, 'text/html'))).then((doc) => ({
    map: JSON.parse(doc.getElementById('stack-map').textContent),
    logo: (tool) => doc.querySelector(`.tool[data-tech="${tool}"] img`).getAttribute('src').match(/([^/]+)\.svg/)[1],
  })).catch((e) => { about = null; throw e; }));

  // gives a dot of a shape as it stands on its own page, with its middle at 0 and its edge about 1 away
  function small(name) {
    const pick = mini(name), turn = TURN[name]?.(0), moved = PART[name]?.(0) || [];
    const raw = () => {
      const [x, y, z, colour, bright, size, group, own] = pick(), m = moved[[1, 2, 7].indexOf(group)];
      let p = [x, y, z];
      if (m) p = times(m, p);
      if (turn) p = times(turn, p);
      return group === 9 || Math.abs(p[1]) > 3 ? null : [...p, colour, bright, size, own]; // loose dust, and what is out of sight for now
    };
    let mid = null, far = 0;
    const measure = () => {
      mid = [0, 0, 0];
      const some = Array.from({ length: 600 }, raw).filter(Boolean), nth = (list, k) => list.sort((a, b) => a - b)[Math.floor((list.length - 1) * k)];
      if (!some.length) return;
      mid = mid.map((_, i) => (nth(some.map((p) => p[i]), 0.02) + nth(some.map((p) => p[i]), 0.98)) / 2);
      far = nth(some.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1])), 0.97);
    };
    return () => {
      if (!mid) try { measure(); } catch { /* what it is made from didn't load: its place stays empty */ } // not before it is needed, or eleven of them would hold up a frame
      if (!far) return [0, 0, 0, 0, 0, 0, -1];
      const p = raw();
      if (p) for (let i = 0; i < 3; i++) p[i] = (p[i] - mid[i]) / far;
      return p;
    };
  }

  // the way round is an oval, a little squarer than an ellipse: that uses more of the room
  const round = (a) => { const s = Math.sin(a), c = Math.cos(a), r = (Math.abs(s) ** 2.5 + Math.abs(c) ** 2.5) ** -0.4; return [s * r, c * r]; };
  const UNIT = Array.from({ length: STEPS + 1 }, (_, i) => round(i / STEPS * TAU));

  const made = (tool) => {
    let list = [], logo = '', wide = 1, tall = 1, core = R, zoom = 1, edge = 1, fitted = '', turned = 0, speed = 0;
    const way = new Float32Array(STEPS + 1), near = []; // way: how far round it is to each of UNIT, from 0 to 1. near: how far each of them has come forward
    function lay(a, b) {
      for (let i = 1; i <= STEPS; i++) way[i] = way[i - 1] + Math.hypot((UNIT[i][0] - UNIT[i - 1][0]) * a, (UNIT[i][1] - UNIT[i - 1][1]) * b);
      const all = way[STEPS];
      for (let i = 1; i <= STEPS; i++) way[i] /= all;
      wide = a; tall = b;
    }
    const spot = (k, less = 0) => { // k: how much of the way round, clockwise from the top. less: on a smaller oval inside
      k -= Math.floor(k);
      let i = Math.min(STEPS - 1, Math.floor(k * STEPS));
      while (way[i] > k) i--;
      while (way[i + 1] < k) i++;
      const f = (k - way[i]) / (way[i + 1] - way[i]), x = mix(UNIT[i][0], UNIT[i + 1][0], f) * (wide - less), y = mix(UNIT[i][1], UNIT[i + 1][1], f) * (tall - less);
      return [x, y, -y * 0.3];
    };
    const PACE = 0.024; // rounds a second
    return {
      needs: () => read().then(({ map, logo: of }) => {
        logo = of(tool);
        list = map[tool].map(([href]) => href).filter(window.Dust.has); // a link to another site has no shape
        return Promise.all([logo, ...list].map((p) => needs(p)));
      }),
      make() {
        const n = list.length, sign = small(logo), all = n === 1 ? 30 : Math.min(78, n * 10.5), mark = n === 1 ? 10 : n < 6 ? 8 : 13;
        return build([
          ...list.map((path, i) => {
            const pick = small(path);
            return [all / n, () => { const p = pick(); if (!p) return; part(path); dot(p[0] * R, p[1] * R, p[2] * R, p[3], p[4], p[5] * 0.5, 8 + 10 * i, p[6]); }];
          }),
          [mark, () => { const p = sign(), k = n === 1 ? SIGN : 1; if (p) dot(p[0] * k, p[1] * k, p[2] * k, p[3], p[4], p[5] * 0.6, n === 1 ? 18 : 2); }],
          [n === 1 ? 0 : 4, () => { const [x, y] = round(rnd() * TAU), k = 1 + fuzz() * 0.02; dot(x * k, y * k, 0, 0.3, 0.45, 0, 1); }], // the way they go
          [84 - all - mark, away],
        ], 0.12);
      },
      step(dt, still, t) {
        const now = lit(), n = list.length, start = n === 1 ? 0.4 : 0;
        speed += ((still || now ? 0 : PACE) - speed) * (1 - Math.exp(-dt * 5));
        turned += speed * dt;
        // only one: it and the logo go round each other
        const all = (s) => { const k = start + turned + (s - t) * speed; return n === 1 ? [...spot(k, R - SIGN), ...spot(k + 0.5)] : list.flatMap((_, i) => spot(k + i / n)); };
        const p = ahead(all, t, still), looks = (z) => 3.2 * zoom / (3.2 * zoom - z); // looks: how much bigger, for being nearer
        for (let i = 0; i < p.length / 3; i++) {
          near[i] = mix(near[i] || 0, now?.includes(list[i]) ? 1 : 0, still ? 1 : 1 - Math.exp(-dt * 9));
          // it comes towards you, but stays where it is in the window, or beside the words if it is at the edge
          const [x, y, back] = p.slice(i * 3, i * 3 + 3), z = back + near[i] * 0.45 * zoom, k = looks(back) / looks(z), most = edge / looks(z) - R;
          at(i, Math.max(-most, Math.min(most, x * k)), y * k, z);
        }
        send(p.length / 3);
      },
      part: () => [[wide, 0, 0, 0, tall, -tall * 0.3, 0, 0, 1], [core, 0, 0, 0, core, 0, 0, 0, core]],
      // as big as the room allows, with none of them touching the next one or the logo
      reach(room) {
        const n = list.length, W = room.w / 2 - 0.05, H = Math.min(0.86, room.h / 2.08), key = [n, W, H].join();
        if (key !== fitted) {
          if (n === 1) {
            const both = R + SIGN;
            zoom = (both + 0.01) / Math.min(W, H);
            lay(...[W, H].map((far) => (Math.min((both + 0.02) * 1.35, 2 * far * zoom - both) + R - SIGN) / 2));
          } else {
            const slim = [0, 0, 1.15, 1.35, 1.7][n] || 9, sides = (r) => { const [a, b] = [W - r * 1.05, H - r * 1.05]; return [Math.min(a, b * slim), Math.min(b, a * slim)]; }; // a few stay close together
            const fits = (r) => {
              if (Math.min(...sides(r)) < r * 2) return false;
              lay(...sides(r));
              for (let i = 0; i < 40; i++) { const [p, q] = [spot(i / 40), spot(i / 40 + 1 / n)]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < r * 2.12) return false; }
              return true;
            };
            let r = 0.02;
            for (let more = 0.16; more > 0.001; more /= 2) if (fits(r + more)) r += more;
            zoom = R / r;
            lay(...sides(r).map((s) => s * zoom));
            core = Math.min(1.4 * R, (Math.min(wide, tall) - R * 1.05) * 0.86);
          }
          edge = W * zoom;
          fitted = key;
        }
        return [W * zoom, H * zoom, H * zoom, 1 / zoom];
      },
      push: 0.05, // what you point at has to stay where it is
      turn: sway(0.02, 0, 0.12, 0.25),
    };
  };

  return Object.fromEntries(window.Dust.names.filter((n) => n.startsWith('made-with-')).map((n) => [n, made(n.slice(10))]));
});
