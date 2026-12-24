// dust/shapes.js — what the dust turns into.
//
// Every shape is a list of [how much of the dust it gets, a function that
// places one dot]. The functions pick a random spot on the thing they draw, so
// the same code works for any number of dots.
//
//   dot(x, y, z, colour, brightness, size, group)
//     x, y, z      about -1 to 1, y up, z towards you
//     colour       0 to 1 along the wallpaper's five colours, dark to light
//     group        0 stands still; 1, 2 and 7 move with the scene's own animation
//                  (PART in dust.js); 3 orbits, 4 falls, 6 falls and is
//                  stopped, 9 drifts about as loose dust.
//                  8 + 10 × n rides on body n of a simulation (Dust.bodies), and
//                  5 + 10 × n too, but doesn't fly there when that is put somewhere else
//
// On paper (the light theme) bright dots are dark ink. What has to be dark, or light, in both
// themes says how much ink it gets, below -1 where a colour of its own would be: -1 is none,
// -2 the full colour, -3 nearly black.
//
// Parts can have a name: set `piece = named('gaming-pc')` before a dot. Pointing
// at anything on the page with data-dust="gaming-pc" then lights that part up.
//
// To add one for a new page: SHAPES['/its/path/'] = () => build([...]). A page
// without a shape gets loose dust. Try it on the page itself, and give it a way
// to turn in TURN (dust.js) if the slow sway doesn't suit it.

window.DustShapes = (() => {
  const TAU = Math.PI * 2;
  let rnd = Math.random, seed = 0;
  // For a shape that is made again whenever you press a key, or a word that gets less room (build's
  // `steady`): every dot has the same row of random numbers each time, so only the dots that have to
  // move do. mulberry32
  const again = () => {
    let t = (seed = (seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (a, b) => a + rnd() * (b - a);
  const fuzz = () => (rnd() + rnd() + rnd() - 1.5) / 1.5; // about -1 to 1, mostly near 0
  const side = () => (rnd() < 0.5 ? -1 : 1);
  const upTo = (n) => Math.floor(rnd() * n); // a whole number from 0, below n
  const oneOf = (list) => list[upTo(list.length)];
  const aspect = () => innerWidth / (document.getElementById('dust')?.clientHeight || innerHeight);

  // How many dots. ?dots=5000 tries another number.
  const asked = Number(new URLSearchParams(location.search).get('dots'));
  const N = asked > 0 ? Math.min(400000, asked) : innerWidth < 900 ? 70000 : 160000;

  // The dots are filled in a shuffled order, so drawing only the first half of
  // them still shows every shape whole, just thinner (dust.js does that when a
  // graphics card can't keep up).
  const order = new Uint32Array(N).map((_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1)), v = order[i];
    order[i] = order[j];
    order[j] = v;
  }

  let place, look, next = 0, pieces, names, piece = 0, wide = 1;
  let caught = null, only = false; // see mini
  const named = (name) => { if (caught || only) return 0; let n = names.get(name); if (!n) names.set(name, (n = names.size + 1)); return n; };
  function dot(x, y, z, colour = 0.5, bright = 1, size = 0, group = 0, own = -1) {
    if (caught) { caught = [x, y, z, colour, bright, size, group, own]; return; }
    const k = order[next++] * 4;
    place[k] = x; place[k + 1] = y; place[k + 2] = z; place[k + 3] = group;
    pieces[k / 4] = piece;
    look[k] = colour; look[k + 1] = bright; look[k + 2] = size; look[k + 3] = own; // own: a colour of its own, 0xrrggbb
  }
  function loose() {
    const s = rnd();
    dot(between(-1.5, 1.5) * wide, between(-1.35, 1.35), between(-1.8, 1.1), rnd(), between(0.12, 0.5), s > 0.985 ? between(2, 4.5) : s * 0.5, 9);
  }
  // the parts share the dots out by weight (none for a weight of 0); `air` is how much stays loose
  function* fill(parts, air) {
    const used = Math.floor(N * (1 - air)), total = parts.reduce((s, p) => s + p[0], 0);
    let n = 0;
    for (const [weight, put] of parts) {
      const until = Math.min(used, Math.floor(next + used * weight / total));
      while (next < until) { piece = 0; seed = Math.imul(next, 0x9e3779b1); put(); if (!(++n & 255)) yield; }
    }
    piece = 0;
    while (next < N) { seed = Math.imul(next, 0x9e3779b1); loose(); if (!(++n & 255)) yield; }
  }
  // more(until) puts dots in place until that time, so a big shape can be made between two
  // frames instead of holding one up. It is gone once the shape is finished
  function build(parts, air = 0.13, steady = false) {
    if (only) return { parts, names: new Map() };
    const s = { place: new Float32Array(N * 4), look: new Float32Array(N * 4), pieces: new Uint16Array(N), names: new Map(), steady }, work = fill(parts, air), across = aspect(); // asked once, not for each of twenty thousand loose dots
    let at = 0;
    s.more = (until = Infinity) => {
      ({ place, look, pieces, names } = s);
      rnd = steady ? again : Math.random;
      next = at;
      wide = across;
      let done;
      do done = work.next().done; while (!done && performance.now() < until);
      at = next;
      rnd = Math.random;
      if (done) delete s.more;
    };
    return s;
  }

  // Another shape, to be shown small inside this one: gives a function that picks a dot of it and
  // hands back what dot() was called with
  function mini(name) {
    let parts, all = 0;
    return () => {
      if (!parts) { // not before it is needed, or many of them would hold up a frame
        only = true;
        try { ({ parts } = SHAPES[name]()); } finally { only = false; }
        all = parts.reduce((sum, [weight]) => sum + weight, 0);
      }
      let k = rnd() * all, i = 0;
      while ((k -= parts[i][0]) > 0 && i < parts.length - 1) i++;
      caught = [];
      while (!caught.length) parts[i][1]();
      const one = caught;
      caught = null;
      return one;
    };
  }

  /* ---------- building blocks: each gives back one random point ---------- */
  // on a ball of radius r, or inside it from `from` (0 to 1) outwards
  const ball = (r, from = 1) => {
    const z = between(-1, 1), a = rnd() * TAU, q = Math.sqrt(1 - z * z);
    r *= from === 1 ? 1 : Math.cbrt(between(from, 1));
    return [q * Math.cos(a) * r, z * r, q * Math.sin(a) * r];
  };
  // on a flat circle of radius r, as [x, y]. With r = Math.sqrt(rnd()) it is anywhere inside one
  const circle = (r) => { const a = rnd() * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; };
  // where longitude a and latitude b are on a globe of radius r
  const globe = (a, b, r = 1) => [Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r, Math.cos(b) * Math.cos(a) * r];
  // on the line from a to b
  const strand = (a, b, thick = 0.006) => {
    const k = rnd();
    return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * k + fuzz() * thick);
  };
  // on the outside of a box; `edges` is how much goes to its edges
  const box = (w, h, d, edges = 0.5) => {
    const p = [between(-1, 1), between(-1, 1), between(-1, 1)], a = upTo(3);
    p[a] = side();
    if (rnd() < edges) p[(a + 1 + upTo(2)) % 3] = side();
    return [p[0] * w / 2, p[1] * h / 2, p[2] * d / 2];
  };
  const add = ([x, y, z], [a, b, c]) => [x + a, y + b, z + c];
  const tilt = ([x, y, z], a) => [x, y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
  const roll = ([x, y, z], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a), z];
  const turn = ([x, y, z], a) => [x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a)];

  // Draw something flat on a canvas, with tint(colour, brightness, mark) as the ink, and
  // get back a function that picks a point of it: [x, y, colour, brightness, mark]. The
  // mark is any number up to 255, to know again which thing on the canvas it belongs to
  const tint = (colour, bright = 1, mark = 0) => `rgb(${Math.floor(colour * 255)},${Math.min(255, Math.floor(bright * 255))},${mark})`;
  function ink(w, h, draw, W = 1000) {
    const c = document.createElement('canvas'), H = (c.height = Math.floor(W * h / w));
    c.width = W;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.textBaseline = 'middle';
    draw(g, W, H);
    const d = g.getImageData(0, 0, W, H).data, inked = [];
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 130) inked.push(i);
    if (!inked.length) inked.push(0);
    return () => {
      let i;
      if (rnd === again) do i = upTo(H) * W + upTo(W); while (d[i * 4 + 3] <= 130 && inked.length > 1); // each dot tries the same places in the same order
      else i = oneOf(inked);
      const k = i * 4;
      return [((i % W) + rnd() - W / 2) / W * w, -(Math.floor(i / W) + rnd() - H / 2) / H * h, d[k] / 255, d[k + 1] / 255, d[k + 2]];
    };
  }
  const rrect = (g, x, y, w, h, r = 18) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); }; // Safari before 16 has no roundRect
  // and a filled disc, and a line of code from x on with its middle at height y
  const disc = (g, x, y, r, ...ink) => { g.fillStyle = tint(...ink); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const mono = (g, text, x, y, px, colour, bright, weight = 800) => { g.fillStyle = tint(colour, bright); g.font = `${weight} ${px}px "JetBrains Mono"`; g.fillText(text, x, y); };
  // a word, w wide. .h is its height and .xh the height of its x
  function word(s, w, font = '800 300px Onest', spacing = -14) {
    const m = document.createElement('canvas').getContext('2d');
    m.font = font;
    m.letterSpacing = `${spacing}px`;
    const b = m.measureText(s), left = b.actualBoundingBoxLeft;
    const W = b.actualBoundingBoxRight + left + 20, H = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent + 20;
    const pick = ink(w, w * H / W, (g, wide) => {
      g.scale(wide / W, wide / W);
      g.font = font;
      g.letterSpacing = `${spacing}px`;
      g.textBaseline = 'alphabetic';
      g.fillStyle = tint(0, 1);
      g.fillText(s, 10 + left, 10 + b.actualBoundingBoxAscent);
    }, Math.round(Math.min(1400, Math.max(320, w * 1100)))); // small words don't need more
    pick.h = w * H / W;
    pick.xh = w * (m.measureText('x').actualBoundingBoxAscent + 10) / W;
    pick.foot = w * (b.actualBoundingBoxDescent + 10) / W; // from its lower edge to the line it stands on
    return pick;
  }
  // a dot of such a word, now with some depth and its middle at x0, y0. The colour runs across its room `f`, w wide
  const letters = (pick, f, w, x0, y0) => () => {
    const [x, y] = pick(), front = rnd() < 0.62;
    dot(x0 + x, y0 + y, front ? 0.12 + fuzz() * 0.01 : between(-0.16, 0.12), 0.5 + (x0 + x - f.x) / w * 0.95, front ? 2.1 : 0.55, front ? 0.4 : 0.1);
  };
  // falling drops (group 4 or 6 in dust.js): each stands on a grid of 1/40, so that its dots know they are one
  function drops(n, at, bottom, top, colour, group) {
    const list = Array.from({ length: n }, () => { const [x, z] = at(); return [(Math.floor(x * 40) + 0.5) / 40, between(bottom, top), (Math.floor(z * 40) + 0.5) / 40, between(0.05, 0.11), colour()]; });
    return () => { const [x, y, z, long, c] = oneOf(list), k = rnd(); dot(x + fuzz() * 0.006, y + k * long, z + fuzz() * 0.006, c, 1.3 - k * 0.8, 0.15, group); };
  }
  // the edge of a window, w by h and d deep
  const pane = (w, h, d, colour) => () => dot(...add(box(w, h, d, 0.8), [0, 0, -d / 2]), colour, 0.75, 0.1);

  /* ---------- the wallpaper itself, bright parts nearer than dark ones ---------- */
  let wall = null, land = null, days = [], shelf = [], doing = [], print = null, tree = null, masses = null, bits = null, hand = null, debate = [], prompt = { idea: '', text: '' }, shot = null, mste = null, typed = null, graph = null, folders = null;
  const light = (d, i) => d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; // of the pixel at i, 0 to 255
  // `size` is [w, h] for a framed picture; without it the wallpaper fills the
  // window, and thins out round `clear` ({x, y, w, h}) so a word can stand there.
  // On a light page a framed one is printed: what is dark or colourful is the ink
  function relief(dim = 1, z = -0.55, clear, size) {
    const { d, w, h } = wall, tones = [], print = size && document.documentElement.dataset.theme === 'light';
    for (let i = 0; i < w * h * 4; i += 388) tones.push(light(d, i));
    tones.sort((a, b) => a - b);
    const lo = tones[Math.floor(tones.length * 0.03)] / 255, hi = Math.max(lo + 0.15, tones[Math.floor(tones.length * 0.96)] / 255);
    const wide = size ? size[0] / 2 : Math.max(aspect(), w / h) * 1.34, high = size ? size[1] / 2 : wide * h / w;
    const over = Math.max(0, Math.round((1 - 1.5 / high) / 2 * h)) * w; // a very wide window shows only the middle of the picture: no dots for the rest
    return () => {
      let i, l, k;
      do {
        i = (over + Math.floor(rnd() * (w * h - 2 * over))) * 4;
        l = Math.max(0, Math.min(1, (light(d, i) / 255 - lo) / (hi - lo)));
        k = print ? Math.min(1, Math.max(1 - l, (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 110)) : l;
      } while (rnd() > (print ? 0.12 : size ? 0.5 : 0.16) + k);
      const px = (i / 4) % w, py = Math.floor(i / 4 / w);
      const x = (px + rnd() - w / 2) / w * 2 * wide, y = -(py + rnd() - h / 2) / h * 2 * high;
      const away = clear ? Math.max(0, Math.min(1, Math.max((Math.abs(x / 1.17 - clear.x) - clear.w / 2) / 0.25, (Math.abs(y / 1.17 - clear.y) - clear.h / 2) / 0.2))) : 1;
      // its own colour, a little stronger than in the picture
      const rgb = [d[i], d[i + 1], d[i + 2]], grey = (rgb[0] + rgb[1] + rgb[2]) / 3, lift = print ? 1 + 22 / Math.max(22, grey) : Math.min(3.2, (0.22 + l * 0.7) * 255 / Math.max(12, grey));
      const own = rgb.reduce((sum, v) => (sum << 8) | Math.max(0, Math.min(255, Math.floor((grey + (v - grey) * 1.45) * lift))), 0);
      dot(x, y, z + (l - 0.5) * (size ? 0.42 : 0.7) - 0.25 * (1 - away), 0, print ? 1 : dim * (0.7 + l * 0.9) * (0.2 + 0.8 * away), 0.7 + k * 0.7, 0, own); // away: bit by bit further back behind the word. In one step it left a gap you could see
    };
  }

  // where the sun is overhead right now, as a direction from the middle of the
  // earth (the short formula from the Astronomical Almanac, good to 0.01°)
  function sun() {
    const rad = Math.PI / 180, n = Date.now() / 864e5 - 10957.5, g = (357.529 + 0.98560028 * n) * rad;
    const l = (280.459 + 0.98564736 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
    const b = Math.asin(Math.sin(e) * Math.sin(l)), a = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) - (18.697375 + 24.06570983 * n) * 15 * rad;
    return globe(a, b);
  }
  // 1 in daylight, 0 at night, for a point on a globe
  function daylight() {
    const s = sun();
    return (p) => { const k = Math.max(0, Math.min(1, ((p[0] * s[0] + p[1] * s[1] + p[2] * s[2]) / Math.hypot(...p) + 0.12) / 0.3)); return k * k * (3 - 2 * k); };
  }

  // the world, a dot of land at a time. Russia and the UK are marked in land.png,
  // which was drawn from Natural Earth's public domain map
  function world(radius) {
    const { d, w, h } = land, far = [], home = [];
    for (let y = 0; y < h; y++) {
      const wide = Math.cos((y / h - 0.5) * Math.PI);
      for (let x = 0; x < w; x++) {
        const v = d[(y * w + x) * 4];
        if (v && rnd() < wide) (v > 150 ? home : far).push([x, y]);
      }
    }
    const at = ([x, y], r) => {
      const a = (x + rnd()) / w * TAU - Math.PI, b = (0.5 - (y + rnd()) / h) * Math.PI;
      return globe(a, b, r);
    };
    return {
      far: () => at(oneOf(far), radius),
      home: () => at(oneOf(home), radius * (1.01 + rnd() * rnd() * 0.1)),
      any: () => { const n = Math.floor(rnd() * (far.length + home.length)); return at(n < far.length ? far[n] : home[n - far.length], radius); },
    };
  }

  // a search tree the solver on the P vs NP page really went through: { up: each
  // fork's parent, deep: how far down it is, found: the forks that led to an answer }
  function searched({ up, deep, found }) {
    const n = up.length, kids = Array.from({ length: n }, () => []), from = new Float32Array(n), D = Math.max(8, ...deep);
    for (let i = 1; i < n; i++) kids[up[i]].push(i);
    let leaves = 0;
    for (let i = 0; i < n; i++) if (!kids[i].length) from[i] = leaves++; // they were written down in the order it went, so leaves come round in turn
    for (let i = n - 1; i >= 0; i--) if (kids[i].length) from[i] = kids[i].reduce((sum, k) => sum + from[k], 0) / kids[i].length;
    const at = (i) => { const a = (from[i] + 0.5) / leaves * TAU, d = deep[i], r = d ? 0.16 + 0.9 * Math.pow(d / D, 1.15) : 0; return [Math.cos(a) * r, 0.86 - d * 1.64 / D, Math.sin(a) * r]; };
    const spots = up.map((_, i) => at(i)), size = Math.min(1, 0.16 + n / 160); // a small tree gets less dust, not brighter dust
    const line = (i) => strand(spots[up[i]], spots[i], 0.004);
    const good = found.filter((i) => i > 0), answer = good[good.length - 1];
    return build([
      [n > 1 ? 64 : 0, () => { const i = 1 + Math.floor(rnd() * (n - 1)); piece = named('search'); dot(...line(i), deep[i] / D, 0.8); }],
      [20, () => { const i = upTo(n); piece = named('forks'); dot(...add(spots[i], ball(0.019)), 0.35 + deep[i] / D * 0.5, 1.2, 0.05); }],
      [answer ? 9 : 0, () => { piece = named('answer'); dot(...line(oneOf(good)), 1, 1.5, 0.3); }],
      [answer ? 3 : 0, () => { piece = named('answer'); dot(...add(spots[answer], ball(0.05, 0.3)), 1, 1.5, 0.3); }],
    ], 1 - 0.87 * size);
  }

  // the directories of the practice shell as a tree: a list of { name, text, up, files }, with holes where one
  // was deleted. `up` is the place in it of the one it is in, and / comes first. Each gets its place and size
  const SLOTS = 16;
  function hung(list) {
    const kids = list.map(() => []), deep = [], room = [], out = list.map((d) => d && { ...d });
    list.forEach((d, i) => { if (d && d.up != null) kids[d.up].push(i); });
    const measure = (i, d) => { deep[i] = d; return (room[i] = Math.max([...list[i].text].length + 1.8, kids[i].reduce((sum, k) => sum + measure(k, d + 1), 0))); }; // in letters
    // the / is taller than a word, so in a deep tree there is more room under it than between the others
    const across = measure(0, 0), down = deep.reduce((a, b) => Math.max(a, b), 1), first = down > 3 && list[0].text === '/' ? 1.36 : 1, step = Math.min(0.62, 1.78 / (down - 1 + first)), size = Math.min(0.083, 2.1 / across, step * 0.2), high = step * (down - 1 + first), top = 0.1 - (high - 1.24) / 4 + high / 2, pace = size * Math.min(1.35, 2.1 / (across * size)); // pace: a letter's room across, more of it when there is enough
    const flat = Math.max(0.15, Math.min(1, (pace / size - 1) / 0.35)); // names that stand close get little depth, or they'd cover each other when it sways
    (function place(i, x, z) {
      Object.assign(out[i], { x, y: deep[i] ? top - (deep[i] - 1 + first) * step : top, z: z * flat, size, far: Math.min(size * 2.05, step * 0.29), w: size * (list[i].text === '/' ? 3.28 : ([...list[i].text].length - 0.2) * (i ? 1 : 1.2)) });
      let left = x - kids[i].reduce((sum, k) => sum + room[k], 0) * pace / 2;
      kids[i].forEach((k) => { place(k, left + room[k] * pace / 2, [0, 0.2, -0.25, 0.25, -0.15, 0.42, -0.1][k] ?? z * 0.7 + (k % 2 ? 0.14 : -0.14)); left += room[k] * pace; });
    })(0, 0, 0);
    return out;
  }

  // “mark” as wide as its room, a few small words on it, `wide` of that width, and the wallpaper behind
  function greeting(f, say, wide) {
    const w = f.w * 0.93, mark = word('mark', w), hi = word(say, w * wide), top = f.y - 0.05 - mark.h / 2 + mark.xh;
    return build([
      [50, relief(0.85, -0.6, { ...f, h: mark.h * 1.15 })],
      [41, letters(mark, f, w, f.x, f.y - 0.05)],
      [7, letters(hi, f, w, f.x + w * (wide - 1) / 2 + 0.017, top + w * 0.012 + hi.h / 2)],
    ], 0.06, true);
  }

  const SHAPES = {
    // these three are words: `f` is the room they have, { x, y, w } in dust units
    hello: (f) => greeting(f, 'hi, i’m', 0.36),
    '/start/': (f) => greeting(f, 'hi', 0.14),
    contact(f) {
      const w = f.w * 0.93, hi = word('say hi.', w);
      return build([
        [44, letters(hi, f, w, f.x, f.y)],
        [52, relief(0.85, -0.6, { ...f, h: hi.h })],
      ], 0.06, true);
    },
    // the globe, with the UK and Russia raised, and day and night where they are now
    about() {
      const earth = world(0.86), day = daylight();
      return build([
        [48, () => { const p = earth.far(), d = day(p); dot(...p, 0.16 + p[1] * 0.2 + d * 0.22, 0.34 + d * 0.76, 0.08 + d * 0.12, 0, d * 0.36 - 2); }], // on paper too the night is the dark side
        [15, () => { const p = earth.home(); piece = named(Math.abs(Math.atan2(p[0], p[2]) + 0.07) < 0.16 ? 'uk' : 'russia'); dot(...p, 1, 1.05 + day(p) * 0.25, 0.25); }], // told apart by longitude
        [16, () => { const p = ball(0.85), d = day(p); dot(...p, 0.05 + d * 0.1, 0.13 + d * 0.29, 0, 0, d * 0.16 - 1.68); }],
        [9, () => { const [x, z] = circle(between(1.04, 1.2)); dot(...tilt([x, fuzz() * 0.012, z], 0.32), 0.6 + rnd() * 0.3, 0.55, 0.1, 3); }],
      ]);
    },
    '/mste/'() {
      // the real screen: title, numbered lines, status, help bar (draw() in mste.py),
      // with the piece of blackjack-rust that is open in projects/mste.png, or what is typed on its page
      const src = [
        'fn get_user_first_choice(first: i32, second: i32) -> i32 {',
        '    if first == second{',
        '        println!("Hit: 1\\nStand: 2\\nDouble Down: 3\\nSplit: 4");',
        '    }',
        '    else {',
        '        println!("Hit: 1\\nStand: 2\\nDouble Down: 3");',
        '    }',
        '    let mut input = String::new();',
        '    io::stdin()',
        '        .read_line(&mut input)',
        '        .expect("Failed to read line");',
        '',
        '    let choice: i32 = input.trim().parse()',
        '    choice',
        '}',
      ];
      const KEYS = '^S Save  ^X Quit  ^Z Undo  ^Y Redo  ^A SelAll  ^K Cut  ^U Paste  ^W Search  ^G Help';
      const { name, first, lines, at, col, says, sel = [] } = typed || { name: 'src/main.rs', first: 129, lines: src, at: 13, col: 10, says: 'Ln 142, Col 11' }; // at and col: where the cursor is
      const { title = 0.95, status = 0.95, gutter = 0.2, current = 1 } = mste || {}; // from the config on its page. null: no colour of its own
      const W = 1000, H = 660, row = H / 18, cell = W / 63, small = W / (KEYS.length + 1);
      const p = ink(1.76, 1.76 * H / W, (g) => {
        const say = (t, x, r, c, b, step = cell, weight = 700) => mono(g, t, x, (r + 0.54) * row, step / 0.6, c, b, weight);
        const bar = (r, words, c) => {
          g.fillStyle = tint(c, 0.17); if (c !== null) for (let x = 0; x < W; x += 3) g.fillRect(x, r * row + 2, 1, row - 4); // faint, with the words bright on it: as holes they fill up with glow
          words.forEach(([t, x]) => say(t, x * cell, r, (c ?? 0.45) + 0.05, 1.4, cell, 800));
        };
        bar(0, [['mste 0.4.0', 1], [`File: ${name}`, 27]], title);
        lines.forEach((t, i) => {
          if (sel[i]) { g.fillStyle = tint(0.7, 0.45); for (let x = Math.ceil((4 + sel[i][0]) * cell); x < (4 + sel[i][1]) * cell; x += 3) g.fillRect(x, (i + 1) * row + 2, 1, row - 4); }
          say(first + i, (3 - `${first + i}`.length) * cell, i + 1, (i === at ? current : gutter) ?? 0.2, i === at ? 1.2 : 0.45);
          say(t, 4 * cell, i + 1, 0.5, 0.95);
        });
        g.fillStyle = tint(1, 1.2); g.fillRect((4 + col) * cell, (at + 1) * row + 3, cell, row - 6);
        bar(16, [[says, 0.5]], status);
        KEYS.split('  ').forEach((k) => { const x = KEYS.indexOf(k) * small; say(k.slice(0, 2), x, 17, 1, 1.4, small, 800); say(k.slice(3), x + 3 * small, 17, 0.5, 0.95, small); });
      }, W);
      const part = (x, r) => (r === 0 ? 'title' : r === 16 ? 'status' : r < 16 ? (x < 3.5 * cell ? (r === at + 1 ? 'current' : 'gutter') : 'text') : `key-${KEYS[KEYS.lastIndexOf('^', x / small) + 1].toLowerCase()}`);
      return build([
        [80, () => {
          const [x, y, t, b] = p();
          piece = named(part((x / 1.76 + 0.5) * W, Math.min(17, Math.floor((0.5 - y / (1.76 * H / W)) * 18))));
          dot(x, y, 0.06 + fuzz() * 0.01, t, b * 1.25, 0.1);
        }],
        [13, pane(1.88, 1.28, 0.12, 0.6)],
        [5, () => dot(between(-0.94, 0.94), between(-0.64, 0.64), -0.12, 0.1, 0.2)],
      ], undefined, true);
    },
    '/vibe/'() {
      const hand = (l, w, g, t) => () => {
          const y = between(-0.1, l);
          dot(fuzz() * w * (1 - (y / l) * 0.6), y, 0.06 + fuzz() * 0.02, t, 1.5, 0.3, g);
        };
      return build([
        [30, () => {
          const a = rnd() * TAU,
            b = rnd() * TAU,
            r = 0.055;
          dot(
            Math.cos(a) * (0.86 + Math.cos(b) * r),
            Math.sin(a) * (0.86 + Math.cos(b) * r),
            Math.sin(b) * r,
            0.2 + 0.6 * (Math.sin(a) * 0.5 + 0.5),
            0.9,
            0.1,
          );
        }],
        [13, () => {
          const k = (rnd() * 60) | 0,
            a = (k / 60) * TAU,
            m = k % 5 === 0,
            r = between(m ? 0.64 : 0.72, 0.77);
          dot(Math.sin(a) * r + fuzz() * (m ? 0.014 : 0.004), Math.cos(a) * r + fuzz() * (m ? 0.014 : 0.004), fuzz() * 0.02, m ? 1 : 0.5, 1.2, m ? 0.3 : 0.05);
        }],
        [12, () => { const r = Math.sqrt(rnd()) * 0.8; dot(...circle(r), -0.08, 0.1 + r * 0.3, 0.28); }],
        [9, hand(0.42, 0.03, 7, 0.75)],
        [10, hand(0.64, 0.024, 1, 0.9)],
        [5, hand(0.74, 0.008, 2, 1)],
        [9, () => {
          const k = (rnd() * 144) | 0, a = (k + between(0.06, 0.94)) / 144 * TAU, r = between(0.95, 1.0);
          piece = named(`rim-${k}`);
          dot(Math.sin(a) * r, Math.cos(a) * r, fuzz() * 0.03, 1, 0.42, 0.12);
        }],
        [6, () => dot(...circle(between(1.04, 1.3)), fuzz() * 0.12, rnd(), 0.45, 0.1)],
      ]);
    },
    '/shellfish/'() {
      // a tube wound into a spiral that widens as it goes: `a` is how far along it, `b` where on its skin
      const END = TAU * 3.05, B = 0.172, start = Math.exp(-2 * B * END);
      const skin = (a, b, wide) => { const r = 0.86 * Math.exp(B * (a - END)), c = r + r * 0.49 * wide * Math.cos(b); return [Math.cos(a) * c - 0.2, Math.sin(a) * c + 0.02, r * 0.49 * 1.12 * Math.sin(b)]; };
      return build([
        [86, () => {
          const a = END + Math.log(between(start, 1)) / (2 * B); // more dust where it is wider
          const b = rnd() * TAU, rib = 0.5 + 0.5 * Math.sin(a * 15), back = (END - a) / TAU; // turns in from the opening
          piece = named(back < 1 ? `rib-${Math.floor(back * 15)}` : back < 2 ? 'inside' : 'deep'); // the commands the checker finds in a line, and those within them
          dot(...skin(a, b, 0.98), 0.15 + 0.85 * (a / END) * (0.6 + 0.4 * Math.cos(b)), 0.35 + rib * 0.95, rib * 0.25);
        }],
        [6, () => { const [x, y, z] = skin(END, rnd() * TAU, 1); dot(x, y + fuzz() * 0.01, z, 1, 1.7, 0.4); }], // the opening
      ]);
    },
    '/markdots/'() {
      const tile = (name, x, y, w, h, z, t, draw) => {
          const p = ink(
            w,
            h,
            (g, W, H) => {
              g.lineWidth = (W * 0.012) / w;
              g.strokeStyle = tint(t, 1.2);
              rrect(g, g.lineWidth, g.lineWidth, W - g.lineWidth * 2, H - g.lineWidth * 2, (W * 0.035) / w);
              g.stroke();
              draw(g, W, H);
            },
            700,
          );
          return [
            w * h,
            () => {
              const q = p();
              piece = named(name === 'bar' && Math.abs(q[0] + 0.64) < 0.32 && Math.abs(q[1]) < 0.04 ? 'workspaces' : name);
              dot(x + q[0], y + q[1], z + fuzz() * 0.012, q[2], q[3] * 1.15, 0.1);
            },
          ];
        },
        // fastfetch, as in projects/markdots-kitty.webp: its Arch logo, and how long the name and value on each line beside it are
        ARCH = [[18, '-`'], [17, '.o+`'], [16, '`ooo/'], [15, '`+oooo:'], [14, '`+oooooo:'], [14, '-+oooooo+:'], [12, '`/:-:++oooo+:'], [11, '`/++++/+++++++:'], [10, '`/++++++++++++++:'], [9, '`/+++ooooooooooooo/`'], [8, './ooosssso++osssssso+`'], [7, '.oossssso-````/ossssss+`'], [6, '-osssssso.      :ssssssso.'], [5, ':osssssss/        osssso+++.'], [4, '/ossssssss/        +ssssooo/-'], [2, '`/ossssso+/:-        -:/+osssso+-'], [1, '`+sso+:-`                 `.-/+oso:'], [0, '`++:.                           `-/+/'], [0, '.`                                 `/']],
        INFO = [0, 0, [2, 10], [6, 14], [8, 13], [7, 28], [8, 12], [2, 8], 0, 0, [4, 4], 0, [3, 30], [3, 20], [6, 27], [6, 8], [6, 16]],
        APPS = ['Mozilla Firefox', 'Steam', 'Thonny', 'VSCodium', 'Chromium', 'Spotify (Launcher)', 'Volume Control']; // and wofi, as in projects/markdots-wofi.webp
      return build([
        tile('kitty', -0.47, 0.23, 1.02, 0.6, 0.1, 0.9, (g, W, H) => {
          const cell = W / 86, row = H / 21.6;
          ARCH.forEach(([x, t], i) => mono(g, t, (x + 3) * cell, (i + 1.5) * row, cell / 0.6, 0.75, 1.3));
          INFO.forEach((l, i) => l && l.reduce((x, n, k) => { g.fillStyle = tint(k ? 0.5 : 0.1, k ? 0.7 : 1.1); g.fillRect(x * cell, (i + 1.2) * row, n * cell, row * 0.6); return x + n + 2; }, 46));
          for (let i = 0; i < 8; i++) disc(g, (47 + i * 2.4) * cell, 19.5 * row, row * 0.36, i / 7, 1.3);
        }),
        tile('wofi', -0.47, -0.37, 1.02, 0.56, 0.06, 0.4, (g, W, H) => {
          const row = H / 9.2;
          g.lineWidth = 5; g.strokeStyle = tint(0.4, 0.8); rrect(g, 24, 24, W - 48, row, 8); g.stroke();
          APPS.forEach((t, i) => {
            const y = (i + 2.2) * row;
            disc(g, 50, y, row * 0.34, i / 6, 1.2);
            mono(g, t, 84, y, row * 0.66, 0.9, i ? 0.8 : 1.4, 700);
          });
        }),
        tile('pywal', 0.57, 0.24, 0.9, 0.58, -0.06, 0.4, (g, W, H) => {
          g.textAlign = 'center';
          mono(g, 'pywal', W / 2, H * 0.52, H * 0.42, 1, 1.3);
        }),
        tile('palette', 0.57, -0.36, 0.9, 0.58, 0.16, 0.6, (g, W, H) => {
          for (let i = 0; i < 16; i++) {
            g.fillStyle = tint((i % 8) / 7, i > 7 ? 1.2 : 0.7);
            rrect(g, W * (0.1 + 0.102 * (i % 8)), H * (i > 7 ? 0.52 : 0.2), W * 0.085, H * 0.24, 8);
            g.fill();
          }
        }),
        tile('bar', 0.03, 0.66, 2.0, 0.13, 0.02, 0.2, (g, W, H) => {
          for (let i = 0; i < 9; i++) disc(g, W * (0.045 + i * 0.034), H / 2, H * 0.2, i === 1 ? 1 : 0.4, i === 1 ? 1.3 : 0.6); // SUPER+1 to 9
          g.fillRect(W * 0.42, H * 0.36, W * 0.16, H * 0.28);
          g.fillRect(W * 0.86, H * 0.36, W * 0.1, H * 0.28);
        }),
      ]);
    },
    '/dice-bot/'() {
      const s = 0.56, middle = [[0, 0]], corners = [[-1, -1], [1, 1]], others = [[-1, 1], [1, -1]], sides = [[-1, 0], [1, 0]];
      const pips = [middle, corners, [...corners, ...middle], [...corners, ...others], [...corners, ...others, ...middle], [...corners, ...others, ...sides]].flatMap((list, i) => list.map((at) => [i + 1, at]));
      const face = (n, u, v) => (n === 1 ? [u, v, s] : n === 6 ? [u, v, -s] : n === 2 ? [u, s, v] : n === 5 ? [u, -s, v] : n === 3 ? [s, u, v] : [-s, u, v]);
      const soft = (p) => { const k = Math.min(1, s * 1.52 / Math.hypot(...p)); return p.map((x) => x * k); }; // no sharp corners
      return build([
        [40, () => {
          const n = 1 + ((rnd() * 6) | 0);
          piece = named(`face-${n}`);
          dot(...soft(face(n, between(-s, s), between(-s, s))), n / 7, 0.2, 0.5);
        }],
        [22, () => {
          const p = box(s * 2, s * 2, s * 2, 1);
          dot(...soft(p.map((x) => x + fuzz() * 0.008)), 0.8, 1.1, 0.15);
        }],
        [32, () => {
          const [n, [a, b]] = oneOf(pips), [x, y] = circle(Math.sqrt(rnd()) * 0.105);
          piece = named(`face-${n}`);
          dot(...face(n, a * 0.29 + x, b * 0.29 + y).map((v) => v * 1.01), 1, 1.6, 0.35);
        }],
      ]);
    },
    '/homeserver/'() {
      // what the page says runs on it
      const LIST = ['nginx proxy manager', 'markart.dev', 'nextcloud', 'dice-bot', 'password manager', 'artyukhov.co.uk', 'cloudflare-ddns', 'mail'];
      const scr = ink(1.42, 0.86, (g) => {
          mono(g, '~ docker ps', 40, 50, 52, 1, 1.3, 700);
          LIST.forEach((s, i) => {
            const y = 124 + i * 62;
            mono(g, s, 96, y, 52, 0.5, 0.95, 700);
            disc(g, 57, y, 15, 0.85, 1.4);
          });
        }),
        up = ([x, y, z]) => add(tilt([x, y + 0.46, z], -0.2), [0, -0.36, -0.42]),
        key = () => {
          const r = (rnd() * 5) | 0,
            c = (rnd() * 14) | 0;
          return [-0.62 + c * 0.0955 + between(-0.034, 0.034), -0.335, -0.27 + r * 0.1 + between(-0.034, 0.034)];
        };
      return build([
        [34, () => {
          const q = scr(), y = (0.43 - q[1]) / 0.86 * 605;
          if (y > 93) piece = named(LIST[Math.min(7, Math.floor((y - 93) / 62))].replace(/ /g, '-'));
          dot(...up([q[0], q[1], 0.012]), q[2], q[3] * 1.25, 0.12);
        }],
        [12, () => { piece = named('laptop'); dot(...up(box(1.56, 1, 0.03, 0.85)), 0.6, 0.9, 0.1); }],
        [14, () => { piece = named('laptop'); dot(...add(box(1.56, 0.06, 0.96, 0.7), [0, -0.375, 0.05]), 0.35, 0.75); }],
        [15, () => { piece = named('laptop'); dot(...key(), 0.7, 0.9, 0.08); }],
        [9, drops(150, () => { const [x, z] = circle(between(0.8, 1)); return [x, z * 0.6 - 0.1]; }, -1.1, 1.1, rnd, 4)],
      ]);
    },
    '/labscreen/'() {
      // the program's own demo screen, as in projects/labscreen.png
      const OK = 100, WARN = 150, DOWN = 200, OFF = 250, OWN = { [OK]: 0x2bdc6c, [WARN]: 0xffb300, [DOWN]: 0xff4a4a };
      const LIST = [['password-manager', '0/1', DOWN], ['mail', '5/6', WARN], ['cloud-storage', '1/1', OK], ['dns-updater', '1/1', OK], ['media-server', '1/1', OK], ['monitoring', '1/1', OK], ['reverse-proxy', '1/1', OK], ['website', '1/1', OK], ['other', '8/12', OK], ['game-server', 'off', OFF]];
      const NAME = { [OK]: 'list-ok', [WARN]: 'list-warn', [DOWN]: 'list-down', [OFF]: 'list-off' };
      const p = ink(1.62, 1.06, (g) => {
        const c = (...ink) => { g.fillStyle = tint(...ink); };
        const say = (t, x, y, px, align = 'left', weight = 700) => { g.font = `${weight} ${px}px Onest`; g.textAlign = align; g.fillText(t, x, y); };
        c(0.6, 1); say('homelab', 28, 50, 56); say('17:48', 972, 50, 52, 'right');
        c(0, 0.35, DOWN); rrect(g, 580, 18, 216, 64, 32); g.fill();
        c(1, 1); say('1 DOWN', 688, 51, 42, 'center', 800);
        c(0.3, 0.45); g.fillRect(0, 94, 1000, 5); g.fillRect(28, 290, 944, 5);
        c(0, 1, DOWN); say('6/8', 28, 162, 78);
        c(0.6, 1); say('18/23', 390, 162, 78); c(0.75, 1); say('6d 3h', 972, 134, 46, 'right');
        c(0.4, 0.65); say('stacks', 168, 174, 32); say('running', 622, 174, 32); say('uptime', 972, 176, 32, 'right');
        [['CPU', 12, OK], ['RAM', 58, OK], ['DISK', 71, WARN]].forEach(([n, v, own], i) => {
          const x = 28 + i * 328;
          c(0.4, 0.7); say(n, x, 232, 34); g.fillRect(x + 288 * v / 100, 258, 288 * (1 - v / 100), 15);
          c(0, 1, own); say(`${v}%`, x + 288, 232, 34, 'right'); g.fillRect(x, 256, 288 * v / 100, 19);
        });
        LIST.forEach(([n, count, own], i) => {
          const x = i < 5 ? 28 : 520, y = 334 + (i % 5) * 54;
          disc(g, x + 15, y, 15, 0.4, own === OFF ? 0.45 : 1, own);
          c(0.55, own === OFF ? 0.45 : 0.95); say(n.length > 14 ? `${n.slice(0, 13)}…` : n, x + 46, y, 36);
          c(0.4, 0.65, own === OK || own === OFF ? 0 : own); say(count, x + 452, y, 32, 'right');
        });
        c(0.3, 0.5); say('192.0.2.2', 28, 626, 28); say('updated 17:48:21', 972, 626, 28, 'right');
      });
      const part = (x, y) => (y < 92 ? (x < 500 ? 'title' : x < 810 ? 'badge' : 'time') : y < 205 ? (x < 370 ? 'stacks' : x < 780 ? 'running' : 'meters') : y < 286 ? (x > 670 ? 'disk' : 'meters') : y > 598 ? (x > 500 ? 'updated' : 'address') : y < 300 ? '' : NAME[LIST[Math.min(4, Math.floor((y - 307) / 54)) + (x > 505 ? 5 : 0)][2]]);
      const frame = pane(1.78, 1.22, 0.3, 0.7);
      return build([
        [70, () => {
          const [x, y, t, b, own] = p(), name = part((x / 1.62 + 0.5) * 1000, (0.5 - y / 1.06) * 654);
          if (name) piece = named(name);
          dot(x, y, 0.05 + fuzz() * 0.01, t, b * 1.25, 0.12, 0, OWN[own] ?? -1);
        }],
        [18, () => { piece = named('panel'); frame(); }],
        [7, () => { piece = named('panel'); dot(side() * between(0.95, 1.08), between(-0.61, 0.61), -0.02, 0.3, 0.6); }],
        [4, () => { const [x, y] = circle(0.03); piece = named('panel'); dot(side() * 1.015 + x, side() * 0.45 + y, 0, 1, 1.4, 0.2); }],
      ]);
    },
    '/blackjack-rust/'() {
      // a natural as the game prints it, values and no suits (a king is a 10 there), and the six decks
      // of its shoe behind it, face down in its hatching. Each card is cut out of the ones it lies on
      const CW = 0.8, CH = 1.12, decks = Array.from({ length: 6 }, (_, k) => { const a = 0.5 - k * 0.2; return [-1.1 * Math.sin(a), 1.1 * Math.cos(a) - 0.88, a, k / 6]; });
      const dealt = [[-0.35, -0.23, 0.12, 0.95, 'A'], [0.33, -0.23, -0.1, 0.55, '10']];
      const draw = (cards, over = []) => ink(2.4, 1.8, (g, W, H) => {
        const u = W / 2.4, put = (x, y, a, f) => { g.save(); g.translate(W / 2 + x * u, H / 2 - y * u); g.rotate(-a); f(); g.restore(); };
        const outline = (m, r) => rrect(g, (m - CW / 2) * u, (m - CH / 2) * u, (CW - m * 2) * u, (CH - m * 2) * u, r * u);
        const cut = (gap = 0.016) => { g.globalCompositeOperation = 'destination-out'; outline(-gap, 0.09); g.fill(); g.globalCompositeOperation = 'source-over'; };
        cards.forEach(([x, y, a, t, v], i) => put(x, y, a, () => {
          cut(v ? 0.016 : 0.028); // or a corner of the one below looks over it
          g.strokeStyle = g.fillStyle = tint(t, v ? 1.25 : 0.75, i * 30); // marked with which card it is
          g.lineWidth = (v ? 0.02 : 0.013) * u; outline(0.012, 0.07); g.stroke();
          if (v) {
            const say = (size, x, y) => { g.font = `800 ${size * u}px Onest`; g.fillText(v, x * u, y * u); };
            g.textAlign = 'center'; say(v === 'A' ? 0.62 : 0.5, 0, 0.03);
            g.textAlign = 'left'; say(0.17, 0.07 - CW / 2, 0.14 - CH / 2); g.rotate(Math.PI); say(0.17, 0.07 - CW / 2, 0.14 - CH / 2);
          } else {
            outline(0.06, 0.03); g.clip(); g.beginPath();
            for (let n = -8; n < 9; n++) { g.moveTo((n * 0.085 - 0.35) * u, CH / 2 * u); g.lineTo((n * 0.085 + 0.35) * u, -CH / 2 * u); }
            g.stroke();
          }
        }));
        over.forEach(([x, y, a]) => put(x, y, a, () => cut()));
      }, 900);
      const front = draw(dealt), back = draw(decks, dealt);
      return build([
        [44, () => { const [x, y, t, b, n] = front(), i = Math.round(n / 30); piece = named(i ? 'king' : 'ace'); dot(x, y, 0.1 + i * 0.09 + fuzz() * 0.01, t, b * 1.2, 0.15); }],
        [8, () => { const i = rnd() < 0.5 ? 0 : 1, [x, y, a, t] = dealt[i], p = roll([between(-0.38, 0.38), between(-0.54, 0.54), 0], a); piece = named(i ? 'king' : 'ace'); dot(p[0] + x, p[1] + y, 0.09 + i * 0.09, t, 0.3); }], // the paper
        [36, () => { const [x, y, t, b, n] = back(); piece = named('shoe'); dot(x, y, n / 30 * 0.06 - 0.38 + fuzz() * 0.006, t, b, 0.06); }],
      ]);
    },
    // a hand being played in the terminal: { dealer: [10, null], hands: [[5, 7, 9]] }, null for the
    // card face down. Values only and no suits, as the program prints them
    table() {
      const CW = 0.5, CH = 0.72, faces = {};
      const face = (v, t) => (faces[`${v}/${t}`] ||= ink(CW, CH, (g, W, H) => {
        g.lineWidth = 13; g.strokeStyle = tint(t, v ? 1.2 : 0.7);
        rrect(g, 8, 8, W - 16, H - 16, 40); g.stroke();
        if (!v) {
          g.beginPath(); g.rect(34, 40, W - 68, H - 80); g.clip();
          g.lineWidth = 9; g.beginPath();
          for (let i = -6; i < 9; i++) { g.moveTo(i * 60 + 20, H - 40); g.lineTo(i * 60 + 160, 40); }
          g.stroke();
          return;
        }
        g.font = '800 150px Onest'; g.fillStyle = tint(t, 1.35);
        const s = v === 11 ? 'A' : String(v);
        g.fillText(s, 36, 104);
        g.translate(W - 36, H - 104); g.rotate(Math.PI); g.fillText(s, 0, 0);
      }, 360));
      const lay = (list, who, t, x, y, wide) => list.map((v, i) => {
        const step = Math.min(CW + 0.06, (wide - CW) / Math.max(1, list.length - 1)), pick = face(v, t), last = i === list.length - 1;
        return [1, () => {
          let q = pick();
          while (!last && q[0] > step - CW / 2) q = pick(); // the next card lies over this part
          piece = named(who);
          dot(x + (i - (list.length - 1) / 2) * step + q[0], y + q[1], i * 0.035 + fuzz() * 0.008, q[2], q[3] * 1.1, 0.12);
        }];
      });
      const { dealer, hands } = hand || { dealer: [10, null], hands: [[11, 10]] }, n = hands.length;
      return build([...lay(dealer, 'dealer', 0.5, 0, n ? 0.42 : 0, 1.9), ...hands.flatMap((h, i) => lay(h, `you-${i + 1}`, 0.95, (i - (n - 1) / 2) * 1.2, -0.42, n > 1 ? 1.08 : 1.9))]);
    },
    // y = f(x), or a few of them, from demos/plot.js: `plot` in the terminal, the formula on /markart-dev/
    curve() {
      const { formulas, x: [a, b], lo, hi } = graph, W = 1.04, H = 0.7;
      const across = (x) => ((x - a) / (b - a) * 2 - 1) * W, up = (y) => ((y - lo) / (hi - lo) * 2 - 1) * H;
      // spots the same way apart, so steep parts get their share. A line ends where it leaves the picture or jumps
      const lines = formulas.map(({ f }) => {
        const spots = [];
        for (let i = 0, was = null; i <= 6000; i++) {
          const x = a + (b - a) * i / 6000, y = f(x), at = y >= lo && y <= hi ? [across(x), up(y)] : null, long = at && was ? Math.hypot(at[0] - was[0], at[1] - was[1]) : 1;
          if (long < 0.06) for (let k = 0; k < long; k += 0.002) spots.push([was[0] + (at[0] - was[0]) * k / long, was[1] + (at[1] - was[1]) * k / long]);
          was = at;
        }
        return spots;
      });
      // round numbers between two others, and where the axes cross
      const ticks = (from, to, most) => {
        const p = 10 ** Math.floor(Math.log10((to - from) / most)), step = [1, 2, 5, 10].map((k) => k * p).find((k) => (to - from) / k <= most), first = Math.ceil(from / step - 1e-9);
        return Array.from({ length: Math.floor(to / step + 1e-9) - first + 1 }, (_, i) => +((first + i) * step).toPrecision(9)).filter(Boolean); // 0 is where the axes are
      };
      const xs = ticks(a, b, 8), ys = ticks(lo, hi, 5), x0 = across(Math.min(b, Math.max(a, 0))), y0 = up(Math.min(hi, Math.max(lo, 0)));
      let digits = 0;
      const px = innerWidth < 900 ? 78 : 46; // of 1500 for the whole width
      const numbers = ink(2.6, 1.8, (g, w, h) => {
        const say = (n, x, y) => { const t = String(n).replace('-', '\u2212'); digits += t.length; g.fillText(t, w / 2 + x * w / 2.6, h / 2 - y * w / 2.6); };
        g.fillStyle = tint(0.8, 0.8);
        g.font = `600 ${px}px "JetBrains Mono"`;
        g.textAlign = 'center';
        for (const n of xs) say(n, across(n), y0 - px / 660);
        g.textAlign = 'right';
        for (const n of ys) say(n, x0 - 0.035, up(n));
      }, 1500);
      return build([
        ...lines.map((spots, i) => [spots.length && 56 / lines.length, () => {
          const [x, y] = oneOf(spots), front = rnd() < (lines.length > 1 ? 0.8 : 0.6); // a band, its edge towards you
          piece = named(`f${i + 1}`);
          dot(x + fuzz() * 0.007, y + fuzz() * 0.007, front ? 0.09 + fuzz() * 0.01 : between(-0.13, 0.09), lines.length > 1 ? [0.95, 0.3, 0.65, 0.05][i] : 0.45 + (y / H) * 0.45, front ? 1.7 : 0.5, front ? 0.25 : 0.05);
        }]),
        [lines.length === 1 && lines[0].length && 9, () => { const [x, y] = oneOf(lines[0]); dot(x, y0 + (y - y0) * Math.sqrt(rnd()), fuzz() * 0.01, 0.35, 0.3); }], // as if it cast light down to the axis
        [9, () => dot(...(rnd() < 0.6 ? strand([-W - 0.05, y0, 0], [W + 0.05, y0, 0], 0.003) : strand([x0, -H - 0.05, 0], [x0, H + 0.05, 0], 0.003)), 0.6, 1.1, 0.1)],
        [10, () => { const v = rnd() < 0.6; dot(v ? across(oneOf(xs)) : between(-W, W), v ? between(-H, H) : up(oneOf(ys)), -0.13, 0.2, 0.35); }],
        [digits / 4, () => { const [x, y, t, k] = numbers(); dot(x, y, 0.02, t, k * 1.25); }],
      ]);
    },
    // z = f(x, y), as a net over a floor
    surface() {
      const { formulas: [{ f }], x: [a, b], lo, hi } = graph, H = 0.56, LINES = 28;
      const put = (u, v, bright, size) => { // u and v from 0 to 1, y going away from you
        const k = (f(a + (b - a) * u, a + (b - a) * v) - lo) / (hi - lo);
        if (!(k > -1e-3 && k < 1.001)) return loose(); // no value there, or one that is far out
        if (k > 0.94 || k < 0.06) piece = named(k > 0.5 ? 'top' : 'bottom');
        dot(u * 2 - 1, (k * 2 - 1) * H, 1 - v * 2, 0.05 + k * 0.9, bright * (0.45 + k * 0.95), size);
      };
      const zero = -a / (b - a), axes = zero > 0 && zero < 1;
      return build([
        [56, () => { const line = upTo(LINES + 1) / LINES, k = rnd(); if (rnd() < 0.5) put(line, k, 1.35, 0.12); else put(k, line, 1.35, 0.12); }],
        [30, () => put(rnd(), rnd(), 0.5, 0.03)],
        [8, () => { const v = rnd() < 0.5, line = upTo(11) / 5 - 1, k = between(-1, 1); dot(v ? line : k, -H - 0.16, v ? k : line, 0.2, 0.4); }],
        [axes && 6, () => { const v = rnd() < 0.5, line = zero * 2 - 1, k = between(-1.12, 1.12); dot(v ? line : k, -H - 0.16, v ? k : -line, 0.7, 1.2, 0.1); }],
      ]);
    },
    '/glare/'() {
      // by the rules of eye.rs in glare: two curves for the lids, 22 spikes out of the pupil, each
      // with its own length, veins creeping in from the edges, and one glint
      const lid = (x, s) => { const k = Math.max(0, 1 - (x * x) / 1.21); return s > 0 ? 0.62 * Math.pow(k, 0.72) : -0.5 * Math.pow(k, 0.9); };
      const iris = (a, r, colour, bright, size, own) => dot(Math.cos(a) * r, Math.sin(a) * r, Math.sqrt(0.5184 - r * r) - 0.2, colour, bright, size, 1, own);
      const white = (x, y, ...rest) => dot(x, y, Math.sqrt(1.3 - x * x - y * y) * 0.55 - 0.33, ...rest, 2);
      const spikes = Array.from({ length: 22 }, (_, i) => [i + between(-0.15, 0.15), between(0.45, 1)]);
      const veins = [];
      for (let i = 0; i < 20; i++) {
        let x = (i % 2 ? 1 : -1) * between(0.7, 1.04), y = lid(x, i % 4 < 2 ? 1 : -1) * between(0.05, 0.9);
        for (let n = 0, long = between(7, 15); n < long && Math.hypot(x, y) > 0.5; n++) {
          const from = [x, y], a = Math.atan2(-y, -x) + fuzz() * 1.3;
          x += Math.cos(a) * 0.035; y += Math.sin(a) * 0.035;
          veins.push([...from, x, y, 1 - n / long]);
        }
      }
      return build([
        [18, () => {
          const [n, long] = oneOf(spikes), t = 1 - Math.sqrt(rnd()); // wide at the pupil, thin at the tip
          piece = named('iris');
          iris((n + between(-0.36, 0.36) * (1 - t) + Math.sin(n + t * 4) * 0.12) / 22 * TAU, 0.15 + t * long * 0.25, 1, 1.2, 0.2);
        }],
        [30, () => {
          const a = rnd() * TAU, r = Math.sqrt(between(0.0225, 0.176)), f = 0.5 + 0.5 * Math.sin(a * 66 + Math.sin(r * 30) * 2);
          piece = named('iris');
          iris(a, r, 0.3 + r * 1.1, 0.4 + f * 0.9, f * 0.2);
        }],
        [4, () => { piece = named('pupil'); iris(rnd() * TAU, Math.sqrt(rnd()) * 0.135, 0.8, 0.018, 0.9, -2.8); }],
        [1, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.02); piece = named('glint'); dot(x - 0.06, y + 0.1, 0.54, 1, 2.4, 0.4, 2, -1.04); }],
        [20, () => {
          let x, y;
          do {
            x = between(-1.08, 1.08);
            y = between(-0.5, 0.62);
          } while (Math.abs(y) > Math.abs(lid(x, y)) * 0.97);
          piece = named('white');
          white(x, y, 0.1, 0.3, 0);
        }],
        [5, () => {
          const [x0, y0, x1, y1, k] = oneOf(veins), t = rnd();
          piece = named('veins');
          white(x0 + (x1 - x0) * t + fuzz() * 0.005, y0 + (y1 - y0) * t + fuzz() * 0.005, 0.9, 0.3 + k * 0.45, 0.05);
        }],
        [24, () => {
          const x = between(-1.1, 1.1), s = side(), k = rnd() * rnd() * 0.24;
          piece = named('lids');
          dot(x, lid(x, s) + s * k * (1 - x * x * 0.6), 0.2 + k * 0.3, 0.6 + k, 1.35 - k * 4, 0.15, 2);
        }],
      ]);
    },
    '/facial-sentiment/'() {
      const label = (s, w, group) => { const p = word(s, w, '800 200px "JetBrains Mono"', 0); return () => { const [x, y] = p(); piece = named('label'); dot(x, 0.94 + y, 0.35, 1, 1.3, 0.1, group); }; };
      return build([
        [4.5, label('happy', 0.5, 2)], // one of them is out of sight (PART in dust.js)
        [2.7, label('sad', 0.3, 7)],
        [54, () => {
          const p = ball(0.8), y = p[1] * 1.06, n = Math.round((y + 1) * 13) % 2;
          piece = named('face');
          dot(p[0] * 0.86, y, p[2] * (p[2] < 0 && rnd() < 0.6 ? -0.8 : 0.8), 0.35 + y * 0.4, n ? 0.95 : 0.4, n ? 0.12 : 0); // more of it in front
        }],
        [7, () => {
          const [x, y] = circle(Math.sqrt(rnd()));
          piece = named('eyes');
          dot(side() * 0.25 + x * 0.058, 0.2 + y * 0.092, 0.6, 0.95, 0.9, 0.2);
        }],
        [6, () => {
          const x = between(-1, 1);
          piece = named('mouth');
          dot(x * 0.34, x * x * 0.2 - 0.32 + fuzz() * 0.026, 0.58 - x * x * 0.1, 1, 1.3, 0.3, 1);
        }],
        [16, () => {
          const k = rnd() * 0.34, h = rnd() < 0.5;
          piece = named('box');
          dot(side() * (0.86 - (h ? k : 0)) + fuzz() * 0.006, side() * (0.98 - (h ? 0 : k)) + fuzz() * 0.006, 0.35, 0.7, 1.5, 0.2);
        }],
      ]);
    },
    '/handheld-gps/'() {
      const sat = (g, t, ph) => () => { // a box between two wings of three solar panels
        const k = rnd(), c = Math.cos(ph), s = Math.sin(ph), put = (out, up, along, bright) => dot(c * (1.08 + out) - s * along, up, s * (1.08 + out) + c * along, t, bright, 0.05, g);
        piece = named('satellites');
        if (k < 0.34) { const p = box(0.085, 0.1, 0.085, 0.8); put(p[0], p[1], p[2], 1); }
        else {
          const p = box(0.066, 0.12, 0, 0.3), edge = Math.abs(p[0]) > 0.032 || Math.abs(p[1]) > 0.059;
          put(0, side() * (0.105 + ((rnd() * 3) | 0) * 0.076 + p[0]), p[1], edge ? 1.2 : 0.5);
        }
      };
      const earth = world(0.58), day = daylight();
      return build([
        [38, () => { const p = earth.any(), d = day(p); dot(...p, 0.32 + d * 0.18, 0.55 + d * 0.6, 0.05, 0, d * 0.3 - 2); }],
        [14, () => dot(...ball(0.575), 0.1, 0.35, 0.05)],
        ...[0, 1.6, 3.1, 4.5].map((p, i) => [5, sat(1 + (i % 2), 0.6 + i * 0.13, p)]),
        [0.8, () => { // a pin where the demo's example fix is, the summit of Mount Everest (EXAMPLE in demos/gps.js)
          const head = rnd() < 0.5, p = globe(86.925 / 360 * TAU, 27.9881 / 360 * TAU, head ? 0.7 : between(0.58, 0.7));
          piece = named('summit');
          dot(...(head ? add(p, ball(0.022)) : p), 1, 0.7, 0.1);
        }],
      ]);
    },
    '/pico-adblocker/'() {
      const rain = (name, put) => () => { piece = named(name); put(); }, over = () => [between(-0.7, 0.7), between(-0.28, 0.28)];
      // a solid thing on the board: the sides you see, lit from above, and its edges
      const part = (name, x, z, w, h, d, colour, bright, y = 0.035) => () => {
        const k = rnd(), edge = rnd() < 0.34, p = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], a = k < 0.64 ? 1 : k < 0.84 ? 2 : 0;
        if (edge) p[(a + (rnd() < 0.5 ? 1 : 2)) % 3] = rnd() < 0.5 ? -0.5 : 0.5;
        p[a] = k > 0.94 ? -0.5 : 0.5;
        piece = named(name);
        dot(x + p[0] * w, y + (p[1] + 0.5) * h, z + p[2] * d, colour, bright * (edge ? 1.3 : [0.45, 0.8, 0.6][a]), edge ? 0.12 : 0.05);
      };
      return build([
        [31, part('board', 0, 0, 1.5, 0.04, 0.62, 0.42, 0.8, -0.005)],
        [11, () => { // its 40 pins: a hole with a ring round it
          const [x, z] = circle(between(0.013, 0.025));
          piece = named('board');
          dot(-0.69 + ((rnd() * 20) | 0) * 0.0726 + x, 0.04, side() * 0.27 + z, 1, 1.35, 0.12);
        }],
        [8, part('board', 0.02, 0, 0.25, 0.062, 0.25, 0.75, 0.9)], // the RP2350
        [9, part('wifi', 0.5, 0, 0.3, 0.06, 0.36, 0.62, 0.9)],
        [5, part('board', -0.7, 0, 0.17, 0.08, 0.23, 0.9, 0.95)], // USB, at the end with pin 1
        [1.5, part('board', -0.4, -0.1, 0.09, 0.035, 0.12, 0.95, 1)], // BOOTSEL
        // the LED on GPIO 9, which is pin 12: its two legs, its dome, and its light (LED in dust.js)
        [1.2, () => { const k = rnd(); dot(0.109 + side() * 0.018 + fuzz() * 0.003, 0.04 + k * 0.1, 0.265 + k * 0.155 + fuzz() * 0.003, 0.5, 1.1); }],
        [0.8, () => dot(...add(ball(0.042), [0.109, 0.16, 0.42]), 0.9, 0.45)],
        [1.5, () => { piece = named('led'); dot(...circle(Math.sqrt(rnd())), 1, 1, 1.6, 0.35, 7); }],
        [8, rain('passed', drops(70, over, -1.1, 1.1, () => 0.95, 4))],
        [9, rain('blocked', drops(80, over, 0.08, 1.1, () => 0.12, 6))],
        // the domain typed on the page: one drop that is stopped, one that gets through (PART in dust.js)
        ...[[0.3, 1], [1, 2]].map(([colour, group]) => [1, () => { piece = named('board'); dot(...circle(Math.sqrt(rnd())), 1, colour, 1.2, 0.2, group); }]),
      ]);
    },
    '/markart-dev/'() {
      const p = word('M', 1.35, '800 600px Onest', 0), all = new Set([...Object.keys(SHAPES), ...fileOf.keys()]).size;
      return build([
        [88, () => {
          const [x, y] = p(),
            k = rnd(),
            z = k < 0.36 ? 0.24 : k < 0.6 ? -0.24 : between(-0.24, 0.24);
          dot(x, y, z, 0.5 + (x + y) * 0.45, k < 0.36 ? 1.4 : 0.6, 0.15);
        }],
        [10, () => { // a bead for every shape
          const n = upTo(all), a = n / all * TAU;
          piece = named('shapes');
          dot(...add([Math.cos(a) * 1.12, 0, Math.sin(a) * 1.12], ball(0.023)), n / all, 1.3, 0.12, 1);
        }],
      ]);
    },
    '/markfolio/'() {
      // the site as projects/markfolio-2025.png shows it, only its column, and older builds behind it: it was built
      // again every day, in the colours of the wallpaper it had. What would be too small to read is a line
      const W = 767, H = 596, u = 2 / W, UP = 0.1;
      const frame = (g, x, y, w, h, r, c, b, wide = 3) => { g.lineWidth = wide; g.strokeStyle = tint(c, b); rrect(g, x, y, w, h, r); g.stroke(); };
      const bar = (g, x, y, w, c, b, h = 5) => { g.fillStyle = tint(c, b); g.fillRect(x, y - h / 2, w, h); };
      const draw = (px, h, put) => ink(W * u, h * u, (g, wide) => { g.scale(wide / W, wide / W); put(g); }, px);
      const top = (g, c) => { // the window, and the bar at the top of the page
        frame(g, 2, 2, W - 4, H - 4, 16, c ?? 0.8, 0.9, 3.5); frame(g, 13, 11, 741, 27, 13.5, c ?? 0.45, 0.7, 2.5);
        bar(g, 28, 24.5, 24, c ?? 0.95, 1); bar(g, 56, 24.5, 88, c ?? 0.45, 0.8); bar(g, 632, 24.5, 48, c ?? 0.7, 1); bar(g, 694, 24.5, 40, c ?? 0.7, 1);
      };
      const page = draw(900, H, (g) => {
        mono(g, 'mark@arch:~$ whoami', 30, 70, 27, 0.45, 1, 600);
        mono(g, 'student · arch user · builds terminal', 30, 110, 31, 1, 1.3, 600); bar(g, 721, 110, 4, 0.95, 1.2, 36); // it was still being typed
        bar(g, 30, 186, 76, 0.45, 0.7);
        for (let i = 0; i < 13; i++) { g.fillStyle = tint((i * 5 % 13) / 12, 0.7); rrect(g, 118 + (i % 7) * 41, i < 7 ? 147 : 188, 35, 35, 8); g.fill(); }
        frame(g, 13, 240, 741, 500, 16, 0.6, 0.85);
        mono(g, '~/projects', 44, 274, 30, 0.9, 1.2, 600); bar(g, 678, 278, 44, 0.45, 0.8); bar(g, 44, 301, 606, 0.45, 0.5, 4);
        bar(g, 44, 328, 45, 0.45, 0.8); frame(g, 97, 315, 112, 27, 13.5, 0.6, 0.7, 2.5); bar(g, 104, 328.5, 52, 0.95, 0.85, 19); bar(g, 169, 328, 28, 0.45, 0.8);
        // the pictures of its first two, markdots and mste. An O for each 0, because the small dot in a 0 fills up
        g.save(); rrect(g, 45, 352, 332, 400, 14); g.clip();
        for (const at of [[52, 373, 158, 88], [216, 373, 200, 114], [52, 467, 158, 300], [216, 493, 200, 300]]) frame(g, ...at, 6, 0.25, 0.7, 2.5);
        for (let i = 0; i < 5; i++) bar(g, 62, 388 + i * 14, 40 + (i * 37 % 95), 0.25, 0.65);
        g.fillStyle = tint(0.35, 0.8); g.beginPath(); for (const at of [[294, 381], [336, 480], [294, 455], [252, 480]]) g.lineTo(...at); g.fill();
        g.clearRect(130, 489, 165, 98); frame(g, 132, 491, 161, 94, 6, 0.6, 0.9); mono(g, '11:O2', 140, 539, 48, 1, 1.3, 700);
        g.restore(); frame(g, 45, 352, 332, 400, 14, 0.25, 1);
        frame(g, 391, 352, 332, 400, 14, 0.75, 1); bar(g, 392, 365, 330, 0.7, 0.9, 3);
        for (let x = 392; x < 722; x += 3) bar(g, x, 410, 1, 0.7, 0.26, 44);
        mono(g, 'mste O.4.O', 408, 410, 36, 0.8, 1.4, 700);
        [150, 240, 110, 190, 90].forEach((l, i) => { bar(g, 408, 460 + i * 28, 14, 0.45, 0.6); bar(g, 434 + [0, 22, 22, 0, 22][i], 460 + i * 28, l, 0.7, 0.85, 7); });
        g.clearRect(0, H - 3, W, 9); top(g);
      });
      const seen = UP / u + 3, olds = [0.1, 0.55, 0.95].map((c) => draw(700, seen, (g) => top(g, c)));
      return build([
        [72, () => { const [x, y, c, b] = page(); piece = named(y < (H / 2 - 238) * u ? 'repos' : 'page'); dot(x, y - UP * 1.2, 0.15, c, b); }],
        ...olds.map((old, i) => [8, () => {
          const [x, y, c, b] = old(), k = i + 1, s = 1 - 0.05 * k;
          piece = named('page');
          dot(x * s, H * u / 2 + (k - 1.2) * UP - (seen * u / 2 - y) * s, 0.15 - 0.06 * k, c, b * (1.1 - k * 0.16));
        }]),
      ]);
    },
    '/tennis/'() {
      return build([
        [66, () => {
          const p = ball(0.8);
          const flag = (p[1] - p[0]) * Math.SQRT1_2 > 0.8 - 1.6 * 99 / 10224; // a round patch, as much of the ball as the pull request is of tennis: 99 lines of 10,224, without test data and Cargo.lock
          piece = named(flag ? 'flag' : 'tool');
          dot(...p.map((x) => x * (1 + rnd() * rnd() * 0.05)), flag ? 1 : 0.3 + p[1] * 0.3, flag ? 0.9 : 0.35, 0.4);
        }],
        [30, () => {
          const t = rnd() * TAU,
            a = 0.6,
            b = 0.2,
            c = 2 * Math.sqrt(a * b),
            p = [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), c * Math.sin(2 * t)],
            l = Math.hypot(...p) / 0.825;
          dot(...p.map((x) => x / l + fuzz() * 0.021), 1, 1.7, 0.3);
        }],
      ]);
    },
    '/unixporn-dots/'() {
      // the gallery, a wall of other people's desktops, and the picture I submitted in front of its place there, with the title from its manifest
      const W = 0.58, H = 0.41, GAP = 0.04, wide = 3 * W + 2 * GAP, tall = 5 * H + 4 * GAP, some = (n) => (n * 37 % 17) / 17;
      // what a window shows: lines, stepping in if they are code; fastfetch and its logo; the bars of cava
      const lines = (step) => (g, x, y, w, h, n) => { for (let r = 0; r * 9 < h - 11; r++) { const by = step * [0, 1, 2, 2, 1, 1][(r + n) % 6]; g.fillRect(x + 7 + by, y + 6 + r * 9, (w - 14 - by) * (0.25 + 0.7 * some(r * 3 + n)), 3); } };
      const info = (g, x, y, w, h, n) => {
        const r = h * 0.27, a = x + w * 0.27, b = y + h / 2;
        g.beginPath(); if (n % 2) g.arc(a, b, r, 0, 7); else for (const [p, q] of [[0, -1], [1, 1], [0, 0.5], [-1, 1]]) g.lineTo(a + p * r, b + q * r); g.fill();
        for (let k = -r; k <= r; k += 9) g.fillRect(x + w * 0.55, b + k - 1, w * (0.15 + 0.22 * some(k * 2 + n + 40)), 3);
      };
      const bars = (g, x, y, w, h, n) => { for (let i = 7; i < w - 8; i += 7) { const up = (h - 12) * (0.2 + 0.8 * Math.abs(Math.sin(i * 0.11 + n))); g.fillRect(x + i, y + h - 6 - up, 4, up); } };
      const code = lines(8), term = lines(0), LAYOUTS = [ // a desktop is 160 wide
        [[8, 17, 72, 76, term], [84, 17, 68, 36, info], [84, 57, 68, 36, bars]],
        [[8, 17, 86, 76, code], [98, 17, 54, 76, term]],
        [[30, 28, 100, 54, info]],
        [[8, 17, 144, 40, code], [8, 61, 70, 32, bars], [82, 61, 70, 32, term]],
      ];
      const wall = ink(wide, tall, (g, px) => {
        g.scale(px / wide * W / 160, px / wide * W / 160);
        for (let i = 0; i < 15; i++) {
          if (i === 7) continue; // the place of mine
          const c = (i * 7 % 11) / 14, end = H / W * 160;
          g.save(); g.translate((i % 3) * (W + GAP) / W * 160, Math.floor(i / 3) * (H + GAP) / W * 160);
          g.lineWidth = 2.4; g.strokeStyle = tint(c, 0.65); rrect(g, 1.2, 1.2, 157.6, end - 2.4, 6); g.stroke();
          g.fillStyle = tint(c, 0.85); for (const [x, y, w] of [[9, 7.5, 4], [16, 7.5, 4], [23, 7.5, 4], [71, 7.5, 18], [130, 7.5, 21], [9, end - 11.5, 34 + some(i) * 44]]) g.fillRect(x, y, w, 4); // its bar, and its title
          g.lineWidth = 2;
          for (const [x, y, w, h, put] of LAYOUTS['012320103201032'[i]]) {
            const left = i % 2 ? 160 - x - w : x;
            g.strokeStyle = tint(c, 0.46); rrect(g, left, y, w, h, 4); g.stroke();
            g.fillStyle = tint(c, 0.5); put(g, left, y, w, h, i + x);
          }
          g.restore();
        }
      }, 900);
      const w = 1.2, h = w * H / W, across = 1.14, title = ink(w, 0.1, (g, px) => mono(g, 'markdots', px * 0.025, px * 0.041, px * 0.061, 0.95, 1.3, 700), 700);
      const paper = document.documentElement.dataset.theme === 'light', often = []; // in the dark its dots go to what is bright. On paper they go everywhere, so it stays the dark picture it is
      let pic = shot;
      if (shot && paper) { // a quarter of the size, or single bright dots would look like holes
        pic = { w: shot.w >> 2, h: shot.h >> 2 }; pic.d = new Float32Array(pic.w * pic.h * 4);
        for (let y = 0; y < pic.h * 4; y++) for (let x = 0; x < pic.w * 4; x++) for (let j = 0; j < 3; j++) pic.d[((y >> 2) * pic.w + (x >> 2)) * 4 + j] += shot.d[(y * shot.w + x) * 4 + j] / 16;
      }
      if (pic) for (let y = 0; y < pic.h; y += paper ? 1 : 2) for (let x = 0; x < pic.w; x += paper ? 1 : 2) { const p = y * pic.w + x, l = light(pic.d, p * 4) / 255; for (let n = paper ? 1 + 6 * l * l : l ** 1.5 + 0.02; n > 0; n--) if (n > rnd()) often.push(p); }
      const behind = (x, y) => Math.min(1, (0.51 - Math.abs(x + 0.15)) / 0.12, (0.48 - Math.abs(y + 0.045)) / 0.12); // how much the picture covers this place: there the wall is thinner
      return build([
        [38, () => { let q; do q = wall(); while (rnd() < behind(q[0], q[1]) * 0.85); piece = named('gallery'); dot(q[0], q[1], -0.2, q[2], q[3]); }],
        [6, () => { const s = side() / 2, k = rnd() - 0.5, flat = rnd() < 0.6; piece = named('mine'); dot((flat ? k : s) * w, (flat ? s : k) * h, 0.35, 0.95, 1.3, 0.15, 1); }],
        [3, () => { const [x, y, c, b] = title(); piece = named('mine'); dot(x, y + 0.048 - h / 2, 0.35, c, b, 0.05, 1); }],
        [often.length && 53, () => {
          const p = oneOf(often), l = light(pic.d, p * 4) / 255, one = paper ? 1 : 2;
          piece = named('mine');
          dot(((p % pic.w + rnd() * one) / pic.w - 0.5) * across, h / 2 - (w - across) / 2 - (Math.floor(p / pic.w) + rnd() * one) / pic.w * across, 0.35, 0, 1.2, paper ? 1.3 - l : 0.1, 1, [0, 1, 2].reduce((sum, j) => (sum << 8) | Math.min(255, pic.d[p * 4 + j] * (paper ? 1.35 : 1)), 0));
        }],
      ]);
    },
    '/research/shannon-entropy/'() {
      // wide at the top for the text as it is stored, 8 bits a character. Once you have typed in
      // the demo, the end is as much narrower as your text got, and the block grows with it
      const end = bits === null ? 0.1 : 0.96 * Math.min(1, Math.max(0.04, bits / 8)), cube = bits === null ? 0.16 : Math.max(0.1, end * 1.15);
      return build([
        [88, () => {
          const y = rnd(),
            r = end + (0.96 - end) * Math.pow(y, 2.4),
            a = upTo(7) / 7 * TAU + y * 7 + fuzz() * 0.16;
          if (y > 0.86) piece = named('stored'); else if (y < 0.3) piece = named('coded');
          dot(Math.cos(a) * r, y * 1.7 - 0.85, Math.sin(a) * r, y, 0.6 + (1 - y) * 0.9, 0.15, 3);
        }],
        [9, () => {
          const p = box(cube, 0.16, cube, 0.6);
          piece = named('coded');
          dot(p[0], p[1] - 0.93, p[2], 1, 1.6, 0.2);
        }],
      ]);
    },
    '/research/nbody/'() {
      if (masses) return build([[1, () => { const i = upTo(masses.length); dot(...ball(0.011 + masses[i] * 0.011, 0), 0.15 + (masses[i] - 0.5) * 0.85, 1.1, 0.1, 8 + 10 * i); }]], 0.08); // the demo's own bodies
      return build([
        [78, () => {
          const r = 0.12 + Math.pow(rnd(), 0.8) * 1.12,
            a = upTo(2) * Math.PI - Math.log(r * 6) * 2.3 + (rnd() < 0.25 ? rnd() * TAU : fuzz() * (0.8 - 0.2 * r));
          dot(Math.cos(a) * r, fuzz() * 0.05 * (1.3 - r), Math.sin(a) * r, 1 - r * 0.75, 1.25 - r * 0.55, rnd() * 0.4, 3);
        }],
        [18, () => {
          const p = ball(0.2, 0);
          dot(p[0], p[1] * 0.7, p[2], 1, 1.3, 0.2);
        }],
      ]);
    },
    '/research/anti-fingerprinting/'() {
      const p = ink(
        1.26,
        1.7,
        (g, W, H) => {
          g.lineWidth = 17;
          g.lineCap = 'round';
          g.beginPath();
          g.ellipse(W / 2, H / 2, W * 0.49, H * 0.49, 0, 0, 7);
          g.clip();
          for (let i = 0; i < 17; i++) {
            g.strokeStyle = tint(i / 17, 1.1);
            const r = 20 + i * 36;
            // on the page itself its breaks come from what this browser reports, two ridges to a row
            const h = print?.[i >> 1], bits = (n) => ((h >>> (n + (i % 2) * 9)) & 7) / 7;
            g.setLineDash(h !== undefined ? [60 + bits(0) * 220 + i * 9, 24, 34 + bits(3) * 150, 24 + bits(6) * 20] : i % 3 ? [210 + i * 22, 26] : [120 + i * 16, 30, 60, 24]);
            g.lineDashOffset = h !== undefined ? (h >>> 18) % 300 : 0;
            g.beginPath();
            g.ellipse(W / 2, H * 0.47, r * 0.78, r, 0, Math.PI, TAU);
            g.lineTo(W / 2 + r * 0.78 + i * 3, H * 1.1);
            g.stroke();
            g.beginPath();
            g.moveTo(W / 2 - r * 0.78, H * 0.47);
            g.bezierCurveTo(W / 2 - r * 0.79, H * 0.68, W / 2 - r * 0.76 - 8, H * 0.86, W / 2 - r * 0.7 - 22, H * 1.05);
            g.stroke();
          }
        },
        900,
      );
      return build([
        [96, () => {
          const [x, y, t, b] = p();
          piece = named(`ridge-${Math.round(t * 17) >> 1}`);
          dot(x, y, 0.34 - x * x * 0.6 - y * y * 0.28 + fuzz() * 0.015, t, b, 0.15);
        }],
      ]);
    },
    '/research/tiny-lm/'() {
      // the table on the page: a column for each layer and a ball for each question, bigger the
      // further its probe got from always guessing (0) to always right (1)
      const LAYERS = ['embedding', 'block-1', 'block-2', 'block-3'], READ = [[1, 1, 1, 1], [1, 1, 1, 1], [0.04, 0.22, 0.39, 0.49], [0.38, 0.51, 0.53, 0.56], [0.12, 0.43, 0.73, 0.74], [0.01, 0.02, 0.09, 0.1]],
        Q = READ.length, at = (l, q) => [(l - 1.5) * 0.62, (2.5 - q) * 0.27, Math.sin(l * 2 + q * 1.3) * 0.24];
      const shape = build([
        [46, () => {
          const l = upTo(4);
          let q, r;
          do { q = upTo(Q); r = 0.03 + 0.06 * READ[q][l]; } while (rnd() > (r / 0.09) ** 2); // a small ball gets less dust, not brighter dust
          piece = named(`${LAYERS[l]}-${q + 1}`);
          dot(...add(ball(r, 0.3), at(l, q)), l / 3, 1.35, 0.15);
        }],
        [50, () => {
          const l = upTo(3), a = upTo(Q), b = upTo(Q);
          piece = named(`${LAYERS[l + 1]}-${b + 1}`); // what goes into a ball lights up with it
          dot(...strand(at(l, a), at(l + 1, b), 0.002), (l + 0.5) / 3, a === b ? 1.4 : 0.42);
        }],
      ]);
      // and by the column or the row
      LAYERS.forEach((l) => group(shape, l, READ.map((_, q) => `${l}-${q + 1}`)));
      READ.forEach((_, q) => group(shape, `question-${q + 1}`, LAYERS.map((l) => `${l}-${q + 1}`)));
      return shape;
    },
    '/research/scaling-laws/'() {
      const WIDTHS = ['16', '32', '64', '128'], D = [
        [15024, 3.81],
        [48480, 3.63],
        [170688, 3.56],
        [636288, 3.15],
      ].map(([n, b]) => [Math.log10(n) - 4.99, (b - 3.48) / 0.55, 0]);
      return build([
        [30, () => {
          const i = upTo(4);
          piece = named(WIDTHS[i]);
          dot(...add(ball(0.075, 0.4), D[i]), 1, 1.5, 0.2);
        }],
        [20, () => {
          const i = upTo(3);
          piece = named(`step-${i + 1}`);
          dot(...strand(D[i], D[i + 1], 0.01), 0.75, 1.4, 0.15);
        }],
        [14, () => {
          const i = upTo(4), c = D[i];
          piece = named(WIDTHS[i]);
          dot(c[0] + fuzz() * 0.004, between(-0.78, c[1]), fuzz() * 0.004, 0.5, 0.8);
        }],
        [14, () => dot(...strand([-1, -0.78, 0], rnd() < 0.5 ? [1.05, -0.78, 0] : [-1, 0.82, 0], 0.005), 0.6, 1.2, 0.1)],
        [18, () => {
          const v = rnd() < 0.5,
            a = upTo(13) / 6 - 1,
            b = between(-1, 1);
          dot(v ? a : b, -0.79, (v ? b : a) * 0.6, 0.2, 0.5);
        }],
      ]);
    },
    '/research/p-vs-np/'() {
      if (tree) return searched(tree);
      const D = 8,
        at = (d, i) => {
          const a = (i + 0.5) / 2 ** d * TAU,
            r = d ? 0.16 + 0.9 * Math.pow(d / D, 1.15) : 0;
          return [Math.cos(a) * r, 0.86 - d * 0.205, Math.sin(a) * r];
        },
        path = [0, 1, 2, 5, 11, 22, 45, 91, 182];
      return build([
        [64, () => {
          const d = Math.floor(Math.sqrt(rnd()) * D), i = upTo(2 ** d);
          piece = named('search');
          dot(...strand(at(d, i), at(d + 1, i * 2 + upTo(2)), 0.003), d / D, 0.75);
        }],
        [20, () => {
          const d = 1 + Math.floor(Math.sqrt(rnd()) * D);
          piece = named('forks');
          dot(...add(ball(0.017), at(d, upTo(2 ** d))), 0.35 + (d / D) * 0.5, 1.2, 0.05);
        }],
        [9, () => {
          const d = upTo(D);
          piece = named('answer');
          dot(...strand(at(d, path[d]), at(d + 1, path[d + 1]), 0.008), 1, 1.5, 0.3);
        }],
        [3, () => {
          piece = named('answer');
          dot(...add(ball(0.05, 0.3), at(D, path[D])), 1, 1.5, 0.3);
        }],
      ]);
    },
    // the last year of commits as a landscape: a week across, a day deep
    activity() {
      if (!days.some((d) => d.count)) return build([], 1);
      const from = new Date(days[0].date).getUTCDay(), most = Math.max(...days.map((d) => d.count)); // weeks from Sunday, like the squares
      const all = days.map((d, i) => ({ ...d, x: Math.floor((i + from) / 7) / 52 * 2.3 - 1.15, z: ((i + from) % 7 - 3) * 0.0845, h: Math.sqrt(d.count / most) }));
      const often = all.flatMap((d) => (d.h ? Array(Math.round((d.h + 0.12) * 300)).fill(d) : [])); // the higher, the more dust
      return build([
        [76, () => {
          const d = oneOf(often), p = box(0.034, d.h * 1.05, 0.066, 0.55);
          piece = named(d.date);
          dot(d.x + p[0], p[1] + d.h * 0.525 - 0.42, d.z + p[2], 0.1 + d.level * 0.225, 0.6 + d.h * 0.9, 0.05);
        }],
        [20, () => {
          const d = oneOf(all);
          piece = named(d.date);
          dot(d.x + between(-0.016, 0.016), -0.43, d.z + between(-0.034, 0.034), 0.25, 0.5);
        }],
      ]);
    },
    // ~ and the nine pages in it, in the order they are listed: each is a small copy of its own shape
    elsewhere() {
      const at = (p, x, y, z = 0) => [p[0] + x, p[1] + y, p[2] + z], hill = (x) => Math.max(0.35 - Math.abs(x + 0.3) * 0.9, 0.05 - Math.abs(x - 0.45) * 0.8) - 0.1;
      const row = (tall, w, d, step, floor) => { const i = upTo(tall.length); return at(shown(w, tall[i], d, 0.6), (i - (tall.length - 1) / 2) * step, tall[i] / 2 - floor); };
      const mark = word('mark', 2.1);
      const SMALL = [ // now, uses, devices, shelf, start, stats, resources, solutions, wallpapers
        () => { const y = between(-1, 1), a = rnd() * TAU, k = rnd(), r = k < 0.3 ? 0.7 : k < 0.6 ? 0.06 + 0.56 * Math.abs(y) ** 0.8 : Math.sqrt(rnd()) * 0.5; return [Math.cos(a) * r, k < 0.3 ? Math.sign(y) * between(0.86, 1) : k < 0.6 ? y * 0.86 : -0.86 + rnd() * 0.6 * (1 - r / 0.52), Math.sin(a) * r, k < 0.6 ? 0.7 : 1.5]; },
        () => { if (rnd() > 0.62) return at(box(0.9, 0.2, 0.24, 0.3), 0.5, -0.6); const p = strand([-0.9, side() * 0.62, 0], [-0.15, 0, 0], 0.09); p[2] = between(-0.12, 0.12); return p; },
        () => { const k = rnd(); return k < 0.6 ? at(tilt(box(1.7, 1.1, 0.04, k < 0.3 ? 1 : 0), -0.24), 0, 0.2, -0.45) : at(box(1.7, 0.08, 0.95, 0.6), 0, -0.42, 0.1); },
        () => (rnd() < 0.25 ? at(shown(2, 0.1, 0.8, 0.7), 0, -0.85) : row([1.5, 1.1, 1.3], 0.46, 0.6, 0.54, 0.78)),
        () => { const [x, y] = mark(); return [x, y, between(-0.1, 0.1), 1.3]; }, // as on its page
        () => row([0.5, 1, 0.75, 1.7, 1.25], 0.3, 0.3, 0.42, 0.85),
        () => { const k = rnd(), u = k < 0.45 ? between(0.15, 0.85) : rnd(), v = k < 0.45 ? upTo(5) * 0.24 - 0.48 : k < 0.6 ? side() * 0.7 : between(-0.7, 0.7); return tilt([side() * u, Math.sin(u * 2.6) * 0.3 - 0.1, v], 0.85); },
        () => { const p = [between(-0.66, 0.66), between(-0.66, 0.66), between(-0.66, 0.66)], i = upTo(3); p[i] = 0.66; if (rnd() < 0.6) p[(i + 1 + upTo(2)) % 3] = upTo(4) * 0.44 - 0.66; return tilt(turn(p, -0.7), 0.4); },
        () => { const k = rnd(), x = between(-0.92, 0.92), p = ball(0.13, 0); return k < 0.4 ? box(2, 1.34, 0.1, 1) : k < 0.5 ? [p[0] + 0.45, p[1] + 0.32, 0, 1.5] : [x, between(-0.6, hill(x)), 0]; },
      ];
      const n = SMALL.length, spot = (i, out, deep) => { const a = i / n * TAU; return [Math.sin(a) * out, Math.cos(a) * out, Math.sin(a * 2) * deep]; };
      const colour = (i) => (i + 1) % 5 / 4; // as its line in the list
      return build([
        ...SMALL.map((small, i) => { const c = spot(i, 0.82, 0.2); return [9, () => { const p = small(); piece = named(`row-${i}`); dot(c[0] + p[0] * 0.2, c[1] + p[1] * 0.2, c[2] + p[2] * 0.2, colour(i), p[3] || 1, 0.1); }]; }),
        [6, () => { const i = upTo(n); dot(...strand(spot(i, 0.3, 0), spot(i, 0.56, 0.14), 0.003), colour(i), 0.7); }],
        [6, () => { const k = between(-1, 1), a = rnd() * TAU, r = 0.025; dot(k * 0.16 + Math.cos(a) * r, Math.sin(k * 3.6) * -0.055 + Math.sin(a) * r, between(-0.05, 0.05), 0.5 + k * 0.5, 1.2, 0.15); }],
      ]);
    },
    /* ---------- the pages under elsewhere/ ---------- */
    // an hourglass: the sand on top runs through the neck onto the heap. It lies in layers, one for each
    // thing on the page, in the same order and colours
    '/now/'() {
      // today: how much of the UK's day has run through
      const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' }).split(':').map(Number), gone = (h * 60 + m) / 1440;
      const above = 0.05 + 0.6 * (1 - gone), below = 0.07 + 0.52 * gone;
      const radius = (y) => 0.05 + 0.5 * Math.pow(Math.min(1, Math.abs(y) / 0.78), 0.72);
      const round = (y, r) => { const a = rnd() * TAU; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
      const n = doing.length || 1, sand = (up, at) => () => { // k: how far from its tip, 1 where it is widest
        const t = Math.sqrt(rnd()) * n, i = Math.floor(t), k = (i + 0.12 + (t - i) * 0.76) / n, one = up ? n - 1 - i : i, [y, r] = at(k);
        if (doing[one]) piece = named(doing[one]);
        dot(...round(y, r * (rnd() < 0.6 ? 1 : Math.sqrt(rnd()))), (one + 1) % 5 / 4, 0.9, 0.1);
      };
      return build([
        [30, () => { const y = between(-0.8, 0.8); dot(...round(y, radius(y)), 0.35 + y * 0.2, 0.62, 0.05); }],
        [16, () => dot(...round(side() * between(0.8, 0.9), Math.sqrt(between(0.55, 1)) * 0.64), 0.6, 1.1, 0.1)],
        [10, () => { const k = upTo(3) / 3 * TAU; dot(Math.cos(k) * 0.6 + fuzz() * 0.02, between(-0.8, 0.8), Math.sin(k) * 0.6 + fuzz() * 0.02, 0.5, 1, 0.1); }],
        [6 + 26 * (1 - gone), sand(true, (k) => [above * k, radius(above * k) * 0.92])],
        [6 + 26 * gone, sand(false, (k) => [below * (1 - k) - 0.78, k * 0.5])],
        [3, () => dot(fuzz() * 0.016, between(below - 0.8, 0.05), fuzz() * 0.016, 1, 1.7, 0.2)],
        [5, () => dot(...round(fuzz() * 0.02, between(1, 1.25)), rnd(), 0.6, 0.1, 3)],
      ]);
    },
    // the desktop that list adds up to: a bar, a terminal with the wallpaper showing through it, and in front a notification and a launcher
    '/uses/'() {
      const NAMES = ['prompt', 'bar', 'notification', 'launcher'], hill = (x) => 0.07 * Math.cos(x * 4) + 0.025 * Math.sin(x * 9) - 0.46;
      const p = ink(1.9, 1.26, (g, w, h) => {
        g.translate(w / 2, h / 2); g.scale(w / 1.9, w / 1.9); // dust units from here on, y down
        const block = (x, y, w, h, ...c) => { g.fillStyle = tint(...c); g.fillRect(x, y, w, h); }; // the third of c: its place in NAMES, times 40
        const frame = (x, y, w, h, r, ...c) => { g.lineWidth = r / 2; g.strokeStyle = tint(...c); rrect(g, x, y, w, h, r); g.stroke(); };
        g.lineCap = g.lineJoin = 'round';
        g.lineWidth = 0.105; g.strokeStyle = tint(0.55);
        g.beginPath(); g.moveTo(-0.72, -0.19); g.lineTo(-0.36, 0.06); g.lineTo(-0.72, 0.31); g.stroke();
        block(-0.24, 0.23, 0.35, 0.12, 1);
        for (let i = 0; i < 5; i++) disc(g, i * 0.062 - 0.88, -0.58, i === 1 ? 0.021 : 0.014, i === 1 ? 1 : 0.5, 1, 40); // the workspaces, and after them the clock and the rest
        for (const [x, w] of [[-0.07, 0.14], [0.62, 0.066], [0.72, 0.066], [0.82, 0.066]]) block(x, -0.592, w, 0.024, 0.8, 1, 40);
        frame(0.4, -0.4, 0.48, 0.18, 0.028, 0.95, 1, 80); disc(g, 0.488, -0.31, 0.043, 0.95, 1, 80);
        block(0.565, -0.358, 0.19, 0.03, 0.95, 1, 80); block(0.565, -0.295, 0.26, 0.022, 0.95, 0.8, 80);
        frame(0.36, -0.1, 0.52, 0.6, 0.028, 0.25, 1, 120); frame(0.405, -0.055, 0.43, 0.095, 0.02, 0.25, 0.9, 120);
        [0.29, 0.16, 0.23, 0.19].forEach((w, i) => { disc(g, 0.442, 0.11 + i * 0.102, 0.03, i / 4, 1, 120); block(0.505, 0.093 + i * 0.102, w, 0.034, 0.25, i ? 0.75 : 1, 120); });
      }, 900);
      const shape = build([
        [50, () => {
          const [x, y, c, b, mark] = p(), n = Math.round(mark / 40), k = rnd();
          piece = named(NAMES[n]);
          if (n) dot(x, y, (n === 1 ? 0.06 : 0.2) + fuzz() * 0.008, c, b, 0.1);
          else dot(x, y, k < 0.4 ? 0.1 : k < 0.6 ? -0.1 : between(-0.1, 0.1), c * 0.75 + x * 0.3 + 0.1, k < 0.4 ? 1.5 : 0.65, 0.15);
        }],
        [16, () => { const q = box(1.9, 1.13, 0.12, 0.85); piece = named('border'); dot(q[0], q[1] - 0.065, q[2], 0.4, 0.8, 0.1); }],
        [6, () => { const q = box(1.9, 0.1, 0.05, 0.9); piece = named('bar'); dot(q[0], q[1] + 0.58, q[2] + 0.04, 0.7, 0.9, 0.1); }],
        [9, () => {
          const x = between(-0.94, 0.94), top = hill(x), ridge = rnd() < 0.14, y = ridge ? top : between(-0.63, top);
          piece = named('wallpaper');
          dot(x, y, -0.09, 0.1 + (y + 0.63) * 0.8, ridge ? 0.6 : 0.4, 0.05);
        }],
      ]);
      group(shape, 'window', ['border', 'prompt']);
      return shape;
    },
    // two laptops, the tower, and a third laptop on the shelf above
    '/devices/'() {
      // what is open on a screen, as [left, top, wide, high]: a bar over tiles, and a window over a panel
      const TILES = [[-0.5, 0.66, 1, 0.025], [-0.5, 0.6, 0.49, 0.53], [0.02, 0.6, 0.48, 0.25], [0.02, 0.32, 0.48, 0.25]], PLASMA = [[-0.5, 0.1, 1, 0.05], [-0.34, 0.59, 0.68, 0.4]];
      const laptop = (name, s, x, z, a, colour, open) => {
        const co = Math.cos(a) * s, si = Math.sin(a) * s, put = ([px, py, pz]) => [px * co + pz * si + x, (py + 0.54) * s - 0.54, pz * co - px * si + z];
        const up = Math.cos(0.24), back = Math.sin(0.24), screen = (px, py, pz) => put([px, py * up + pz * back - 0.5, pz * up - py * back - 0.34]); // it leans back
        return () => {
          const k = rnd();
          piece = named(name);
          if (k < 0.25) { const p = box(1.1, 0.7, 0.02, 0.85); dot(...screen(p[0], p[1] + 0.35, p[2]), colour, 1.05, 0.1); }
          else if (k < 0.62) {
            const [l, t, w, h] = oneOf(open), row = upTo(h / 0.05), edge = h < 0.06 || rnd() < 0.4, p = edge ? box(w, h, 0, 1) : [(rnd() * (0.3 + (row * 7 + open.length) % 5 * 0.13) - 0.46) * w, h / 2 - 0.05 - row * 0.05 + fuzz() * 0.009, 0];
            dot(...screen(p[0] + l + w / 2, p[1] + t - h / 2, 0.02), edge ? colour + 0.15 : 0.95, edge ? 0.9 : 1.2, 0.05);
          }
          else if (k < 0.85) { const p = shown(1.1, 0.045, 0.72, 0.6); dot(...put([p[0], p[1] - 0.52, p[2]]), colour - 0.1, 0.8, 0.05); }
          else dot(...put([(upTo(12) - 5.5) * 0.085 + fuzz() * 0.03, -0.49, -0.22 + upTo(4) * 0.095 + fuzz() * 0.03]), 0.9, 1, 0.1);
        };
      };
      const TOWER = [0.82, -0.02, -0.32];
      return build([
        [38, laptop('main-laptop', 0.92, -0.05, 0.1, 0.2, 0.75, TILES)],
        [18, laptop('macbook-air', 0.58, -0.79, 0.38, 0.42, 0.35, PLASMA)],
        [21, () => { piece = named('gaming-pc'); const p = shown(0.44, 1.04, 0.64, 0.4); dot(...add(p, TOWER), 0.5, p[0] < 0.22 ? 0.95 : 0.6, 0.1); }],
        // its fans: a ring, a hub and seven blades with room between them, or they look like a loudspeaker's
        [8, () => {
          piece = named('gaming-pc');
          const k = rnd(), r = k < 0.34 ? 0.165 + fuzz() * 0.006 : k < 0.4 ? Math.sqrt(rnd()) * 0.035 : Math.sqrt(between(0.003, 0.021));
          const a = k < 0.4 ? rnd() * TAU : (upTo(7) + rnd() * 0.45) / 7 * TAU + r * 6;
          dot(...add([Math.cos(a) * r, side() * 0.22 + Math.sin(a) * r, 0.33], TOWER), 1, k < 0.4 ? 1.5 : 1.1, 0.1);
        }],
        // the home server: lid shut, on its shelf, and beside it the big disk in a box of its own
        [9, () => { piece = named('home-server'); const lid = rnd() < 0.5; dot(...add(shown(0.86, lid ? 0.022 : 0.045, 0.56, 0.6), [-0.4, lid ? 0.662 : 0.612, -0.35]), 0.65, 1, 0.1); }],
        [5, () => { piece = named('home-server'); dot(...add(shown(1.3, 0.03, 0.64, 0.6), [-0.5, 0.565, -0.35]), 0.3, 0.75, 0.05); }],
        [2.6, () => { piece = named('home-server'); const lamp = rnd() < 0.05; dot(...(lamp ? add(ball(0.009, 0.2), [-1.08, 0.62, -0.12]) : add(shown(0.2, 0.08, 0.32, 0.7), [-1.02, 0.62, -0.29])), lamp ? 1 : 0.5, lamp ? 1.8 : 1, 0.1); }],
        [3, () => { piece = named('home-server'); const x = rnd() < 0.5 ? -0.98 : 0.02; dot(...strand([x, 0.32, -0.66], [x, 0.55, rnd() < 0.4 ? -0.66 : -0.14], 0.005), 0.3, 1, 0.05); }], // what holds the shelf up
        [1, () => { piece = named('home-server'); dot(...add(ball(0.014, 0.2), [-0.05, 0.612, -0.06]), 1, 2, 0.3); }],
        [6, () => { const a = rnd() * TAU, r = Math.sqrt(rnd()); dot(Math.cos(a) * r * 1.15, -0.56, Math.sin(a) * r * 0.75 - 0.1, 0.1, 0.3); }],
      ]);
    },
    // a shelf of books, one of them leaning
    '/shelf/'() {
      // what is on the page itself, each with its title on the spine: [thick, tall, deep] by kind
      const SIZES = { book: [0.44, 1.14, 0.66], manga: [0.3, 0.9, 0.5] }, sizeOf = (it) => SIZES[it.kind] || [0.27, 0.96, 0.62];
      const wide = shelf.reduce((sum, it) => sum + sizeOf(it)[0] + 0.035, 0), k = Math.min(1.12, 1.66 / wide), lean = wide * k < 1.62 && shelf.length > 1 ? 0.17 : 0;
      let x = -wide * k / 2 - lean * 0.45;
      const things = shelf.map((it, i) => {
        const [thick, h, d] = sizeOf(it), w = thick * k, words = it.title.split(' '), at = x + w / 2;
        const letters = ink(h * 0.86, w, (g, W, H) => {
          g.textAlign = 'center';
          g.font = '700 100px Onest';
          // on as many lines as let the letters be biggest
          let px = 0, lines;
          for (let most = 1; most <= it.title.length; most++) {
            const ls = words.reduce((all, w) => { const last = all.length - 1; if (last >= 0 && `${all[last]} ${w}`.length <= most) all[last] += ` ${w}`; else all.push(w); return all; }, []);
            const fits = Math.min(...ls.map((l) => W / g.measureText(l).width), (H * 0.86) / ls.length / 95) * 100;
            if (fits > px) { px = fits; lines = ls; }
          }
          g.font = `700 ${px}px Onest`;
          lines.forEach((l, n) => { g.fillStyle = tint(0, 1); g.fillText(l, W / 2, H / 2 + (n - (lines.length - 1) / 2) * px * 1.02); });
        }, 1100);
        x += w + 0.035 * k;
        const after = shelf[i + 1] ? sizeOf(shelf[i + 1])[1] : 0; // how much of its right side the next one hides
        return { ...it, w, h, d, at, letters, after, colour: [0.55, 0.95, 0.25, 0.75][i % 4], tip: i === shelf.length - 1 ? lean : 0 };
      });
      const put = (t, p, ...rest) => { const q = t.tip ? roll(p, t.tip) : p; piece = named(t.title); dot(q[0] + t.at + t.tip * 0.62, q[1] - 0.52 + t.tip * 0.02, q[2], ...rest); };
      const shape = build([
        ...things.map((t) => [40 / things.length * (t.w * t.h / 0.35) ** 0.5, () => { const [u, v] = t.letters(); put(t, [v, t.h / 2 - u, t.d / 2 + 0.012], t.colour, 1.7, 0.12); }]), // read from the top down
        ...things.map((t) => [40 / things.length, () => { const p = shown(t.w, t.h, t.d, 0.45), top = p[1] === t.h / 2; if (p[0] === t.w / 2 && !top && p[1] + t.h / 2 < t.after) { p[0] = between(-p[0], p[0]); p[2] = t.d / 2; } put(t, [top && t.kind !== 'game' ? (Math.round(p[0] / t.w * 14) / 14 + fuzz() * 0.012) * t.w : p[0], p[1] + t.h / 2, p[2]], t.colour, top ? 1.1 : p[2] === t.d / 2 ? 0.75 : 0.5, 0.05); }]), // the pages show on top of a book
        [15, () => { const p = shown(1.94, 0.07, 0.8, 0.7); if (p[2] < 0.3 && Math.abs(p[0]) < wide * k / 2) { p[1] = between(-0.035, 0.035); p[2] = 0.4; } dot(p[0], p[1] - 0.555, p[2], 0.3, 0.85, 0.05); }],
      ]);
      for (const { kind } of things) group(shape, kind, things.filter((t) => t.kind === kind).map((t) => t.title)); // and by kind (book, manga, game)
      return shape;
    },
    // a puzzle cube, its top layer turning. A piece of it for each solution on the page: eight round
    // the middle layer, then the bottom one, then the top
    '/solutions/'() {
      const s = 0.42, colours = [0.05, 0.3, 0.52, 0.76, 1, 0.42];
      return build([
        [92, () => {
          const f = upTo(6), axis = f % 3, u = upTo(3) - 1, v = upTo(3) - 1;
          const edge = rnd() < 0.2, half = s * 0.44;
          let a = between(-half, half), b = between(-half, half);
          if (edge) { if (rnd() < 0.5) a = side() * half; else b = side() * half; }
          const p = [0, 0, 0];
          p[axis] = (f < 3 ? 1 : -1) * s * 1.5; p[(axis + 1) % 3] = u * s + a; p[(axis + 2) % 3] = v * s + b;
          const c = (u * 2 + v * 5 + f * 3 + 20) % 7 < 2 ? colours[(f + 2) % 6] : colours[f];
          const [x, y, z] = p.map((q) => Math.sign(Math.round(q / s)));
          if (x || z) piece = named(`piece-${(3 - y) % 3 * 8 + Math.round(Math.atan2(x, z) / TAU * 8 + 8) % 8}`);
          dot(...p, c, edge ? 1.4 : 0.7, edge ? 0.2 : 0.45, p[1] > s * 0.5 ? 1 : 0);
        }],
      ]);
    },
    // whichever wallpaper this is, framed
    '/wallpapers/'() {
      return build([[86, relief(0.72, 0, null, [2.1, 1.31])], [10, pane(2.2, 1.41, 0.08, 0.8)]], 0.1);
    },
    // an open book, and over it the three things on the page: each a small copy of the shape on its own page, in the colour it has in the list
    '/resources/'() {
      const small = (name, left, up, wide, colour) => (x, y, z, bright, shift = 0) => { piece = named(name); dot(left + x * wide, up + y * wide, z * wide, colour + shift, bright, 0.1); };
      const expander = small('prompt-expander', -0.5, 0.1, 0.92, 0.25), argue = small('agent-debate', 0, 0.7, 0.94, 0.5), linux = small('learn-linux', 0.5, 0.1, 0.92, 0.75);
      const dirs = ink(1, 0.84, (g, W, H) => {
        g.textAlign = 'center';
        for (const [t, x, y, px] of [['/', 0.5, 0.13, 0.3], ['bin', 0.14, 0.45, 0.115], ['home', 0.5, 0.45, 0.115], ['var', 0.86, 0.45, 0.115], ['mark', 0.5, 0.75, 0.115], ['log', 0.86, 0.75, 0.115]]) mono(g, t, x * W, y * W, px * W, 0, 1);
      }, 400);
      const LINKS = [[-0.05, 0.14, -0.36, 0.04], [-0.05, 0.14, 0, 0.04], [-0.05, 0.14, 0.36, 0.04], [0, -0.11, 0, -0.25], [0.36, -0.11, 0.36, -0.25]], LONG = [0.39, 0.33, 0.37, 0.2], BOW = [0.24, 0.15, 0.06];
      // a point of the left or right page of the book, u from the spine to the edge
      const page = (u, v, lift = 0.04) => [side() * u * 0.82, Math.sin(u * Math.PI * 0.82) * 0.18 + u * lift - 0.69, v * 0.44 + 0.16], down = () => between(-1, 1);
      return build([
        [1.5, () => expander(-0.5 + (upTo(3) + rnd() * 0.72) * 0.073, fuzz() * 0.011, fuzz() * 0.011, 1.4)],
        [8, () => { const k = rnd() ** 0.7, a = rnd() * TAU, r = 0.014 + k * k * 0.34; expander(-0.28 + k * 0.36, Math.sin(a) * r, Math.cos(a) * r * 0.5, 0.85 - k * 0.4); }],
        [12, () => { const row = upTo(9); expander(0.1 + rnd() * LONG[row % 4], 0.34 - row * 0.085 + fuzz() * 0.012, fuzz() * 0.005, 1.35); }],
        [12, () => { const p = ball(0.14, rnd() < 0.7 ? 1 : 0.2), s = side(); argue(p[0] + s * 0.36, p[1], p[2], 0.95, s * 0.2); }],
        [8, () => { const i = upTo(3), k = (upTo(3 + i) + 0.07 + rnd() * 0.86) / (3 + i); argue((k - 0.5) * 0.41, side() * (Math.sin(k * Math.PI) * BOW[i] + 0.012) + fuzz() * 0.006, fuzz() * 0.006, 1.4, k * 0.4 - 0.2); }],
        [13, () => { const [x, y] = dirs(); linux(x, y, fuzz() * 0.006, 1.3); }],
        [6, () => { const [x0, y0, x1, y1] = oneOf(LINKS), k = rnd(); linux(x0 + (x1 - x0) * k + fuzz() * 0.005, y0 + (y1 - y0) * k + fuzz() * 0.005, 0, 0.95); }],
        [14, () => { const p = page(rnd(), down()); dot(p[0], p[1], p[2], 0, 0.4, 0.05); }],
        [11, () => { const row = upTo(5), p = page(between(0.14, row === 3 ? 0.55 : 0.86), row * 0.35 - 0.6 + fuzz() * 0.026); dot(p[0], p[1] + 0.012, p[2], 0, 1.1, 0.1); }],
        [6, () => { const end = rnd() < 0.25, p = page(end ? 1 : rnd(), end ? down() : side()); dot(p[0], p[1], p[2], 0, 0.9, 0.08); }],
        [3, () => { const p = page(rnd(), down(), 0); dot(p[0] * 1.03, p[1] * 0.4 - 0.43, p[2] * 1.03, 0, 0.7, 0.05); }],
      ]);
    },
    // / and what hangs off it. A chapter on the page lights the directories the guide uses in it. With the
    // practice shell there it grows: `folders` has its directories, each with the number of files you made in it. Or its processes
    '/resources/learn-linux/'() {
      const dirs = (folders ? hung(folders) : [['/', 0, 0.72, 0, 0.272], ['bin', -0.88, 0.12, 0.2, 0.24, 0], ['etc', -0.3, 0.12, -0.25, 0.24, 0], ['home', 0.32, 0.12, 0.25, 0.352, 0], ['var', 0.92, 0.12, -0.15, 0.24, 0], ['mark', 0.06, -0.52, 0.42, 0.336, 3], ['log', 0.94, -0.52, -0.1, 0.224, 4]] // word, x, y, z, width, and which of these it is in
        .map(([text, x, y, z, w, up]) => ({ name: text, text, x, y, z, w, up, size: 0.083, far: 0.17, files: 0 }))).map((d) => d && { ...d, letters: word(d.text, d.w, '600 300px "JetBrains Mono"', 24) });
      // a dot tries one place after another until there is a directory in it: so when a new one comes, only its own dots leave the others
      const any = (much) => { let i; do i = upTo(SLOTS); while (!dirs[i] || rnd() > much(dirs[i], i)); return i; };
      const beads = dirs.flatMap((d) => (d ? Array.from({ length: Math.min(9, d.files) }, (_, k, n = Math.min(9, d.files)) => [d.x + (k - (n - 1) / 2) * d.size * 0.62, d.y - d.size * 1.55, d.z, d.name]) : [])).slice(0, 60);
      const letter = () => {
        const i = any((d, k) => (k ? Math.min(1, [...d.text].length / 8) : 0.42)), d = dirs[i], [x, y] = d.letters();
        piece = named(d.name);
        dot(d.x + x, d.y + y + (folders && d.text !== '/' ? d.letters.h / 2 - d.letters.foot - d.size * 0.5 : 0), d.z, i ? 0.35 + (i % 7) * 0.1 : 1, 1.15, 0.05); // the grown ones stand on a line, an a next to a b
      };
      return build([
        [48, letter],
        [22, () => {
          const d = dirs[any((x, k) => (k ? 1 : 0))], a = dirs[d.up], k = a.size / 0.083;
          piece = named(d.name);
          dot(...strand(a.text === '/' ? [a.x - 0.09 * k, a.y - 0.25 * k, a.z] : [a.x, a.y - d.far - (a.files ? d.size * 0.6 : 0), a.z], [d.x, d.y + d.far, d.z], 0.004), 0.5, 0.95, 0.05);
        }],
        [7, () => { const b = beads[upTo(60)]; if (!b) { letter(); return; } piece = named(b[3]); dot(...add(b, ball(0.011)), 0.95, 1.3, 0.2); }],
      ], 0.13, true);
    },
    // two sides, and what passes between them
    '/resources/agent-debate/'() {
      // the debate on the page: each statement is a strand from the agent who made it, with a
      // dash for every paragraph, as long as the paragraph is. A's go over the top and B's
      // underneath, far apart in round 1 and nearly straight in the last, where they agreed
      const last = Math.max(...debate.map((d) => d.round)), words = debate.reduce((sum, d) => sum + d.words, 0);
      const strands = debate.map((d) => {
        let at = 0;
        const dashes = d.paras.map((n) => [at, (at += n / d.words) - 0.022]);
        const way = d.who === 'a' ? 1 : -1, bow = 0.07 + 0.62 * Math.pow((last - d.round) / (last - 1), 0.85), turn = 0.5 * (d.round % 2 ? 1 : -1) * (1 - d.round / last);
        return [58 * d.words / words, () => {
          const [a, b] = oneOf(dashes), k = between(a, b), up = Math.sin(k * Math.PI) * bow * way, c = rnd() * TAU, r = 0.013 * Math.sqrt(rnd());
          piece = named(`${d.who}-${d.round}`);
          dot((k - 0.5) * 0.92 * way, up * Math.cos(turn) + Math.cos(c) * r + 0.028 * way, up * Math.sin(turn) + Math.sin(c) * r, way > 0 ? 0.15 + k * 0.15 : 0.95 - k * 0.15, 1.45, 0.1);
        }];
      });
      return build([
        ...[-1, 1].map((s) => [27, () => { const p = ball(0.32, rnd() < 0.7 ? 1 : 0.2); piece = named(s < 0 ? 'a' : 'b'); dot(p[0] + s * 0.84, p[1], p[2], s < 0 ? 0.15 + p[1] * 0.3 : 0.9 + p[1] * 0.3, 0.95, 0.15); }]),
        ...strands,
        [8, () => { const a = rnd() * TAU, r = between(0.37, 0.4), s = side(); piece = named(s < 0 ? 'a' : 'b'); dot(s * 0.84 + Math.cos(a) * r, Math.sin(a) * r, fuzz() * 0.01, s < 0 ? 0.2 : 1, 1, 0.1); }],
      ]);
    },
    // the run on the page: the idea on the left, the prompt it became on the right, a dash for every word
    '/resources/prompt-expander/'() {
      const rows = []; // [which part it belongs to, a heading?, up to 84 characters of it]
      let part = 0;
      for (const line of prompt.text.split('\n')) {
        const head = line.startsWith('## ');
        if (head) part++;
        for (const row of line.replace('## ', '').match(/\S.{0,83}(?!\S)/g) || ['']) rows.push([part, head, row]);
      }
      const wordsOf = (s) => [...s.matchAll(/\S+/g)]; // each with its .index
      const w = 0.92, h = 1.56, page = ink(w, h, (g, W, H) => {
        const tall = H / rows.length;
        rows.forEach(([part, head, row], i) => {
          const char = W / 84 * (head ? 1.5 : 1);
          g.fillStyle = tint(head ? 1 : 0.12 + (part % 4) * 0.2, head ? 1.3 : 0.9);
          for (const m of wordsOf(row)) g.fillRect(m.index * char, tall * (i + 0.2), m[0].length * char, tall * (head ? 0.72 : 0.5));
        });
      });
      const idea = wordsOf(prompt.idea);
      return build([
        [52, () => { const [x, y, c, b] = page(), [part] = rows[Math.floor((0.5 - y / h) * rows.length)]; piece = named(`part-${part + 1}`); dot(x + 0.6, y, fuzz() * 0.012, c, b * 1.35, 0.08); }],
        [4, () => { const m = oneOf(idea); piece = named('idea'); dot(-1.13 + (m.index + rnd() * m[0].length) / prompt.idea.length * 0.45, fuzz() * 0.011, fuzz() * 0.011, 1, 1.15, 0.15); }],
        [26, () => { const k = Math.pow(rnd(), 0.7), a = rnd() * TAU, wide = 0.03 + k * k * 0.72; dot(-0.68 + k * 0.8, Math.sin(a) * wide, Math.cos(a) * wide * 0.5, 0.95 - k * 0.6, 0.8 - k * 0.45, 0.1); }],
      ]);
    },
    404() {
      const p = word('404', 1.9, '800 500px Onest', -20);
      return build([
        [72, () => { const [x, y] = p(), k = rnd(); dot(x, y, k < 0.4 ? 0.13 : between(-0.13, 0.13), 0.5 + x * 0.5, k < 0.4 ? 1.5 : 0.55, 0.15); }],
        [18, () => { const y = Math.pow(rnd(), 2), [px, py] = p(); if (rnd() * 0.72 < 0.36 - py) return; dot(px + y * 0.55 + fuzz() * y * 0.2, py + y * 0.75, fuzz() * 0.3 * y, 0.5 + px * 0.5, 0.9 * (1 - y), 0.1); }], // blowing off the top of the numbers
      ], 0.2);
    },
  };
  SHAPES['/stats/'] = SHAPES.activity;
  // Others are in files of their own in /dust/, loaded when one of theirs is asked for: the file, and the shapes in it
  const MORE = {
    logo: ['logo'],
    marks: ['rust', 'arch', 'gentoo', 'hyprland', 'neovim', 'python', 'cplusplus', 'gnubash', 'git', 'linux', 'espressif', 'raspberrypi', 'github', 'discord', 'apple', 'debian', 'vim', 'firefox', 'fedora', 'ubuntu', 'docker', 'nextcloud', 'vaultwarden', 'kde', 'obsidian', 'portainer', 'nginx', 'nginxproxymanager', 'cloudflare', 'githubactions', 'openbsd', 'pytorch', 'micropython', 'javascript', 'opencv', 'ollama', 'ratatui', 'webassembly', 'typescript', 'css', 'html5', 'arduino', 'astro', 'react', 'claude', 'claudecode', 'adventofcode', 'codeforces'],
    things: ['sine', 'adder', 'dna', 'flask', 'atom', 'dovetail', 'books', 'gunslinger', 'runner', 'tiles', 'seashell', 'fish', 'kitty', 'orbit', 'clock', 'projects', 'research', 'union-jack', 'tricolour'],
    tools: ['python', 'rust', 'cpp', 'bash', 'git', 'linux', 'esp32', 'pico', 'rpi'].map((tool) => `made-with-${tool}`), // as in #stack-map in index.html
  };
  const fileOf = new Map(Object.entries(MORE).flatMap(([file, names]) => names.map((name) => [name, file])));

  // a box you can't see through: what would be on its back, underside or left goes to the front, top and right
  function shown(w, h, d, edges) {
    const p = box(w, h, d, edges);
    if (p[2] === -d / 2 && p[1] !== h / 2 && p[0] !== w / 2) p[2] = d / 2;
    if (p[1] === -h / 2 && p[2] !== d / 2 && p[0] !== w / 2) p[1] = h / 2;
    if (p[0] === -w / 2 && p[2] !== d / 2 && p[1] !== h / 2) p[0] = w / 2;
    return p;
  }
  // one name for several parts. The dots are drawn later, so the parts get their numbers here
  function group({ names }, name, parts) {
    for (const part of parts) if (!names.has(part)) names.set(part, names.size + 1);
    names.set(name, parts.map((part) => names.get(part)));
  }

  return {
    N,
    make: (name, room, slowly) => { const s = SHAPES[name]?.(room) || build([], 1); if (!slowly) s.more(); return s; }, // slowly: more() is left to you
    has: (name) => name in SHAPES || fileOf.has(name),
    names: [...Object.keys(SHAPES), ...fileOf.keys()],
    fileOf: (name) => fileOf.get(name),
    more: (things) => Object.assign(SHAPES, things),
    kit: { N, build, dot, mini, ball, circle, globe, strand, box, shown, add, tilt, roll, turn, tint, ink, rrect, disc, mono, word, between, fuzz, side, upTo, oneOf, part: (name) => { piece = named(name); }, rnd: () => rnd() }, // for those files
    // what some of the shapes are made from: pixels as { d, w, h }, the days of /contributions.json,
    // what stands on a page or came out of its demo. What isn't given stays as it was
    use: (what) => { ({ wall = wall, land = land, days = days, shelf = shelf, doing = doing, print = print, tree = tree, masses = masses, bits = bits, hand = hand, debate = debate, prompt = prompt, shot = shot, mste = mste, typed = typed, graph = graph, folders = folders } = what); },
    ready: (name) => {
      const from = { about: land, '/handheld-gps/': land, hello: wall, contact: wall, '/start/': wall, '/wallpapers/': wall, '/shelf/': shelf.length, '/resources/agent-debate/': debate.length, '/resources/prompt-expander/': prompt.text, curve: graph, surface: graph };
      return !(name in from) || !!from[name];
    },
  };
})();
