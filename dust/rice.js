// dust/rice.js — /unixporn-dots/: the gallery, and in front of it the picture I submitted. What runs in the windows of
// that picture runs in the dust as well, while you point at it there: cmatrix, asciiquarium and pipes.sh. Written like
// things.js: every letter, piece of a pipe and column of a fish is a body, and one that isn't there just now is far away

window.Dust.more(({ N, build, small, dot, ink, tint, mono, rrect, between, fuzz, side, upTo, oneOf, part, group, rnd, mul, rx, ry, sway, at, send, lit, seen }) => {
  const TAU = Math.PI * 2, GONE = 30, LATE = 0.3; // LATE: how far the dots stay behind what moves evenly
  const fits = (wide, high) => (r) => [wide, high, high, Math.min((r.w - 0.14) / 2 / wide, (r.h - 0.05) / 2 / high)]; // as big as the room lets it be

  /* ---------- cmatrix: each stream prints one letter after the other on its way down and wipes the last one. The letters stay where they are ---------- */
  const SIGNS = 'ABCDEFGHJKLMNPQRSTUVWXYZabdefghkmnpqrstuyz0123456789&%$#@+=?<>[]', ACROSS = 8, ROWS = 26, ROW = 2 / ROWS, SIGN = [0.052, 0.07];
  const LAYERS = [[0.36, 21, 45, 0.78, 1], [-0.06, 23, 30, 0.45, 0.62], [-0.46, 25, 21, 0.2, 0.4]]; // how near, how many columns, how much of the dust, its colour, how bright
  let streams = [], printed = null; // printed: the row each letter was last seen in
  function cmatrix() {
    const all = SIGNS.length, down = Math.ceil(all / ACROSS), w = ACROSS * SIGN[0], h = down * SIGN[1];
    const sheet = ink(w, h, (g, W) => { const px = W / ACROSS; g.textAlign = 'center'; [...SIGNS].forEach((s, i) => mono(g, s, (i % ACROSS + 0.5) * px, (Math.floor(i / ACROSS) + 0.5) * px * SIGN[1] / SIGN[0], px * 1.42, 0, 1)); }, 640);
    let n = 0;
    streams = [];
    const by = LAYERS.map(([z, cols]) => {
      const has = Array.from({ length: all }, () => []);
      for (let c = 0; c < cols; c++) {
        const keep = 5 + upTo(13), again = keep + 3 + upTo(9), times = Math.ceil((ROWS + keep + 2) / again), pace = between(7, 13), from = rnd() * 99, x = ((c + 0.5) / cols - 0.5) * 1.62;
        for (let k = 0; k < times; k++) { streams.push({ keep, pace, x, z, first: n, start: from + k * again, round: times * again }); for (let i = 0; i < keep; i++) has[(n * 7) % all].push([n++, x]); }
      }
      return has;
    });
    printed = new Int16Array(n).fill(-99);
    const heads = Array.from({ length: all }, () => []);
    for (let i = 0; i < streams.length * 2; i++) heads[(i * 11) % all].push([n + i, streams[i >> 1]]);
    const put = (body, x, z, colour, bright, size, i) => { const [u, v] = i; dot(x + u, v, z + fuzz() * 0.008, colour, bright, size, 5 + 10 * body); };
    const pick = () => { const [u, v] = sheet(), a = Math.min(ACROSS - 1, Math.floor((u / w + 0.5) * ACROSS)), b = Math.min(down - 1, Math.floor((0.5 - v / h) * down)); return [u - ((a + 0.5) / ACROSS - 0.5) * w, v - (0.5 - (b + 0.5) / down) * h, (b * ACROSS + a) % all]; };
    return build([
      ...LAYERS.map(([z, , much, colour, bright], l) => [much, () => { const i = pick(), some = by[l][i[2]]; if (!some.length) { dot(0, 0, z, 0, 0, 0, 5 + 10 * (n + streams.length * 2)); return; } const [body, x] = oneOf(some); put(body, x, z, colour + fuzz() * 0.04, bright * (body % 4 ? 0.62 : 1.15), 0.06, i); }]),
      [13, () => { let i; do i = pick(); while (!heads[i[2]].length); const [body, { x, z }] = oneOf(heads[i[2]]); put(body, x, z, 1, 1.5 + z * 1.4, 0.1, i); }],
    ], 0.07);
  }
  function print(dt, still, t) {
    const n = printed.length, y = (row) => (ROWS / 2 - row - 0.5) * ROW;
    streams.forEach(({ keep, pace, first, start, round }, s) => {
      const head = Math.floor((start + t * pace) % round), last = head - 1;
      for (let i = 0; i < keep; i++) {
        const row = last - (((last - i) % keep) + keep) % keep, b = first + i, there = row >= 0 && row < ROWS && (still || printed[b] === row); // one that moves goes away first, or it would be seen on its way
        printed[b] = row;
        at(b, there ? 0 : GONE, there ? y(row) : 0, 0);
      }
      for (const k of [0, 1]) at(n + s * 2 + k, head % 2 === k && head < ROWS ? 0 : GONE, y(head), 0); // two take turns, so there is always one to be seen
    });
    at(n + streams.length * 2, GONE, 0, 0);
    send(n + streams.length * 2 + 1);
  }

  /* ---------- pipes.sh: a pipe grows a piece at a time, turns now and then, and what goes out on one side comes in on the other ---------- */
  const PIPES = 15, GRID = [34, 21], PIECE = [1.7 / GRID[0], 2 / GRID[1]], AROUND = 30, DRAW = 17; // AROUND: seconds until the same pipe comes again. DRAW: pieces in a second
  const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  let pieces = [];
  function pipes() {
    pieces = [];
    const deep = Array.from({ length: PIPES }, (_, i) => (i * 4 % PIPES) / (PIPES - 1) * 0.6 - 0.3);
    for (let p = 0; p < PIPES; p++) {
      let way = upTo(4), x = way % 2 ? 2 + upTo(GRID[0] - 4) : way ? GRID[0] - 1 : 0, y = way % 2 ? (way === 1 ? GRID[1] - 1 : 0) : 2 + upTo(GRID[1] - 4), since = 0;
      const long = 34 + upTo(26);
      for (let i = 0; i < long; i++) {
        const from = way, up = way % 2;
        if (++since > (up ? 1 : 3) && rnd() < (up ? 0.2 : 0.13)) { way = (way + side() + 4) % 4; since = 0; }
        pieces.push({ x: (x + 0.5) * PIECE[0] - 0.85, y: 1 - (y + 0.5) * PIECE[1], z: deep[p], from, way, colour: [0.12, 0.35, 0.6, 0.85, 1][p % 5], start: p / PIPES * AROUND + i / DRAW, end: p / PIPES * AROUND + AROUND - 1.6 + i / long * 0.7 });
        x = (x + WAYS[way][0] + GRID[0]) % GRID[0]; y = (y - WAYS[way][1] + GRID[1]) % GRID[1];
      }
    }
    return build([[1, () => {
      const i = upTo(pieces.length), { x, y, z, from, way, colour } = pieces[i], out = rnd() < 0.5, [a, b] = WAYS[out ? way : (from + 2) % 4], k = rnd() * 0.5, r = 0.011 * Math.sqrt(rnd()), c = rnd() * TAU;
      dot(x + a * k * PIECE[0] + (b ? Math.cos(c) * r : 0), y + b * k * PIECE[1] + (a ? Math.cos(c) * r : 0), z + Math.sin(c) * r, colour, colour === 1 ? 1.5 : 1, 0.12, 5 + 10 * i);
    }]], 0.07);
  }
  function grow(dt, still, t) {
    pieces.forEach(({ start, end }, i) => { const k = (((t - start) % AROUND) + AROUND) % AROUND; at(i, k < end - start ? 0 : GONE, 0, 0); });
    send(pieces.length);
  }

  /* ---------- asciiquarium: the fish swim through, each at its own depth, under a surface made of ~ and ^ ---------- */
  const CHAR = [0.05, 0.096], POND = [1.04, 0.86], TOP = 0.6, FLOOR = -0.8;
  const FISH = [['><>'], ['><))o>'], ['\\ /--\\ ', ' X  )o>', '/ \\--/ '], ["      _.---._", "|\\  .'  ) )  '.", "| \\/  ) ) )  o \\", "| /\\  ) ) )    /", "|/  '._ ) )__.'"]], OTHER = { '<': '>', '>': '<', '(': ')', ')': '(', '/': '\\', '\\': '/' };
  const flip = (rows) => { const long = Math.max(...rows.map((r) => r.length)); return rows.map((r) => [...r.padEnd(long)].reverse().map((c) => OTHER[c] || c).join('')); };
  const LANES = [[0.45, -0.1, 0.13, 1, 0, 1], [0.235, 0.24, 0.1, 2, 1, 0], [0.03, -0.26, 0.15, 0, 1, 0, 1], [-0.25, 0.04, 0.07, 3, 0, 1], [-0.63, 0.3, 0.11, 2, 0, 1]]; // how high, how near, how fast, and the sizes of its fish
  let school = [], weeds = [], waves = [], air = [];
  function asciiquarium() {
    const drawn = (rows) => { // gives a dot of it, and in which column
      const long = Math.max(...rows.map((r) => r.length)), w = long * CHAR[0], h = rows.length * CHAR[1];
      const p = ink(w, h, (g, W, H) => { const px = W / long; g.textAlign = 'center'; rows.forEach((r, j) => [...r].forEach((c, i) => c !== ' ' && mono(g, c, (i + 0.5) * px, (j + 0.5) * H / rows.length, px * 1.64, 0, 1))); }, long * 44);
      return { long, much: rows.join('').replace(/ /g, '').length, pick: () => { const [x, y] = p(), c = Math.max(0, Math.min(long - 1, Math.floor((x / w + 0.5) * long))); return [x + w / 2 - (c + 0.5) * CHAR[0], y, c]; } };
    };
    const kinds = FISH.flatMap((rows) => [drawn(rows), drawn(flip(rows))]), signs = Object.fromEntries([...'~^()oO'].map((c) => [c, drawn([c])]));
    let n = 0;
    const next = (many) => (n += many) - many;
    // five rows of them, and those in one swim the same way at the same pace, so none is ever drawn over another
    school = LANES.flatMap(([y, z, pace, ...sizes], j) => sizes.map((size, i) => {
      const dir = j % 2 ? -1 : 1, kind = kinds[size * 2 + (dir < 0 ? 1 : 0)];
      return { kind, dir, first: next(kind.long), y, z: z + fuzz() * 0.05, pace, start: (i + fuzz() * 0.1) / sizes.length + j * 0.37, colour: [0.9, 0.3, 0.65, 0.15, 1][(i * 2 + j) % 5] };
    }));
    waves = Array.from({ length: 5 }, (_, j) => Array.from({ length: 41 }, (_, i) => ({ c: j % 2 ? '^' : '~', x: (i - 20) * CHAR[0], y: TOP, z: 0.42 - j * 0.21, there: j % 2 === 0 || (i * 7 + j * 5) % 11 < 7 }))).flat().filter((w) => w.there);
    waves.forEach((w) => { w.body = next(1); });
    weeds = Array.from({ length: 8 }, (_, p) => { const x = ((p + 0.5) / 8 - 0.5) * 1.86 + fuzz() * 0.08, z = fuzz() * 0.4; return Array.from({ length: 2 + upTo(5) }, (_, j) => ({ c: (j + p) % 2 ? '(' : ')', x, z, y: FLOOR + (j + 0.5) * CHAR[1] * 0.92, j, p })); }).flat();
    weeds.forEach((w) => { w.body = next(1); });
    air = Array.from({ length: 12 }, (_, i) => ({ c: i % 3 ? 'o' : 'O', body: next(1), x: between(-0.95, 0.95), z: fuzz() * 0.4, pace: between(0.1, 0.18), start: rnd() * 9 }));
    const sum = school.reduce((a, f) => a + f.kind.much, 0), near = (z) => 0.75 + z * 0.8;
    const sign = (list, colour, bright) => () => { const w = oneOf(list), [x, y] = signs[w.c].pick(); dot(x, y, w.z + fuzz() * 0.006, colour(w), bright * near(w.z), 0.06, 8 + 10 * w.body); };
    const edge = (w, h, r) => { const p = ink(w * 2 + 0.02, h * 2 + 0.02, (g, W, H) => { g.lineWidth = 9; g.strokeStyle = tint(0, 1); rrect(g, 5, 5, W - 10, H - 10, r); g.stroke(); }, 900); return p; }, glass = edge(...POND, 40);
    return build([
      ...school.map((f) => [46 * f.kind.much / sum, () => { const [x, y, c] = f.kind.pick(); dot(x, f.y + y, f.z + fuzz() * 0.008, f.colour + fuzz() * 0.05, 0.62 * near(f.z), 0.1, 5 + 10 * (f.first + c)); }]),
      [20, sign(waves, (w) => (w.c === '~' ? 0.72 : 0.4), 0.7)],
      [9, sign(weeds, (w) => 0.1 + w.j * 0.05, 0.85)],
      [2, sign(air, () => 0.95, 1)],
      [11, () => { const [x, y] = glass(), front = rnd() < 0.68; dot(x, y, front ? 0.45 : -0.45, front ? 0.5 : 0.3, front ? 0.95 : 0.4, 0.06); }],
      [2, () => { const x = side() * (POND[0] - 0.012), y = side() * (POND[1] - 0.012); dot(x, y, between(-0.45, 0.45), 0.4, 0.5, 0.05); }],
    ], 0.07);
  }
  function swim(dt, still, t) {
    const round = POND[0] * 2 + 0.84, end = POND[0] - CHAR[0] / 2 - 0.02, ago = still ? 0 : LATE;
    for (const { kind, dir, first, pace, start } of school) {
      const mid = dir * ((((start + (t + ago) * pace / round) % 1) - 0.5) * round);
      for (let c = 0; c < kind.long; c++) { const x = mid + (c + 0.5 - kind.long / 2) * CHAR[0], back = dir > 0 ? 1 - c / kind.long : c / kind.long; at(first + c, Math.abs(x) < end ? x : GONE, 0, still ? 0 : Math.sin(t * 5 + back * 4 + start) * 0.035 * back * back); }
    }
    for (const { body, x, y, z } of waves) at(body, x, y + (still ? 0 : Math.sin(t * 1.3 + x * 5 + z * 7) * 0.014), 0);
    for (const { body, x, y, j, p } of weeds) at(body, x + (still ? 0 : Math.sin(t * 1.1 + p * 2 - j * 0.5) * 0.011 * (j + 1)), y, 0);
    for (const { body, x, pace, start } of air) { const up = ((start + t * pace / (TOP - FLOOR)) % 1) * (TOP - FLOOR); at(body, up < 0.05 ? GONE : x + Math.sin(t * 2 + start) * 0.012, FLOOR + up, 0); }
    send(air[air.length - 1].body + 1);
  }

  /* ---------- the gallery: a wall of other people's desktops, and the picture I submitted in front of its place there, with the title from its manifest ---------- */
  const PLACE = [0.58, 0.41], GAP = 0.04, SMALL = 0.483, WIDE = PLACE[0] / SMALL, HIGH = PLACE[1] / SMALL, FRONT = 0.35;
  const PICTURE = [WIDE / 2 - 0.03, HIGH / 2 - 0.03, HIGH / 2 - 0.03 - (WIDE - 0.06) * 0.625]; // in its frame: how far it goes to the sides, and its top and bottom edge
  const TILES = [152, 107], clip = (v, a, b) => Math.max(a, Math.min(b, v)), HALF = WIDE / TILES[0] / 2, tile = (x, y) => clip(Math.floor((0.5 - y / HIGH) * TILES[1]), 0, TILES[1] - 1) * TILES[0] + clip(Math.floor((x / WIDE + 0.5) * TILES[0]), 0, TILES[0] - 1); // both come apart into so many
  // what is where on it, in pixels of its small copy, 1400 by 875. The clock is in front of the others
  const WINDOWS = { clock: [542, 341, 865, 562], waybar: [0, 0, 1400, 43], cmatrix: [14, 49, 697, 270], fastfetch: [703, 49, 1386, 452], asciiquarium: [14, 276, 697, 861], pipes: [703, 459, 1386, 861] };
  const paper = () => document.documentElement.dataset.theme === 'light';
  let shot = null; // its small copy: the colours, four numbers a pixel, its size, and how bright each pixel is
  const develop = () => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), w = c.width = img.naturalWidth, h = c.height = img.naturalHeight;
      g.drawImage(img, 0, 0);
      const { data: d } = g.getImageData(0, 0, w, h), l = new Uint8Array(w * h);
      for (let i = 0, k = 0; i < l.length; i++, k += 4) l[i] = (d[k] * 77 + d[k + 1] * 151 + d[k + 2] * 28) >> 8;
      shot = { d, w, h, l };
      done();
    };
    img.onerror = fail;
    img.src = '/projects/thumbs/unixporn-dots.webp';
  });
  function desktops() {
    const [W, H] = PLACE, wide = 3 * W + 2 * GAP, tall = 5 * H + 4 * GAP, some = (n) => (n * 37 % 17) / 17;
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
    return ink(wide, tall, (g, px) => {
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
  }
  function gallery() {
    const wall = desktops(), light = paper(), names = Object.entries(WINDOWS), title = ink(WIDE, 0.1, (g, px) => mono(g, 'markdots', px * 0.025, px * 0.041, px * 0.061, 0.95, 1.3, 700), 700);
    const behind = (x, y) => Math.min(1, (0.51 - Math.abs(x + 0.15)) / 0.12, (0.48 - Math.abs(y + 0.045)) / 0.12); // how much the picture covers this place: there the wall is thinner
    const mine = (x, y, colour, bright, size, own, on = tile(x, y)) => dot(x, y, FRONT, colour, bright, size, 5 + 10 * on, own);
    const shape = build([
      [36, () => { let q; do q = wall(); while (rnd() < behind(q[0], q[1]) * 0.85); part('gallery'); dot(q[0], q[1], -0.2, q[2], q[3]); }],
      [5, () => { const s = side() / 2, k = rnd() - 0.5, flat = rnd() < 0.6; part('mine'); mine((flat ? k : s) * WIDE, (flat ? s : k) * HIGH, 0.95, 1.3, 0.15); }],
      [3, () => { const [x, y, c, b] = title(); part('title'); mine(x, y + 0.048 - HIGH / 2, c, b, 0.05); }],
      ...(shot ? [developed(light, names, mine)] : []),
    ]);
    group(shape, 'wall', ['gallery']); // for the words at the top: a click on the wall goes to the story further down
    group(shape, 'picture', ['mine', 'title', ...Object.keys(WINDOWS)]);
    group(shape, 'merged', light ? ['gallery', 'mine', 'title', ...Object.keys(WINDOWS)] : ['gallery']); // in its place the picture is so small that it is bright enough as it is
    group(shape, 'missing', ['mine', ...Object.keys(WINDOWS)]);
    return shape;
  }
  // The picture. In the dark most of its dots go to what is bright, or its letters would be lost. On paper there is one for
  // every few pixels, big enough to hide what is behind, so it stays the dark picture it is
  function developed(light, names, mine) {
    const { d, w, h, l } = shot, few = small(), many = Math.floor(Math.floor(N * 0.87) * 0.56), [side, top, foot] = PICTURE;
    const W = Math.floor(Math.sqrt(many * w / h)), H = Math.floor(many / W), cells = light && new Float32Array(W * H * 8), spots = light ? null : new Uint32Array(many);
    let all = light ? W * H : 0, next = 0;
    if (light) { // of each cell the middle between all of it and its brightest pixel
      const column = Uint16Array.from({ length: w }, (_, x) => x * W / w);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0, row = Math.floor(y * H / h) * W; x < w; x++, i++) {
        const c = (row + column[x]) * 8, k = i * 4;
        cells[c] += d[k]; cells[c + 1] += d[k + 1]; cells[c + 2] += d[k + 2]; cells[c + 3]++;
        if (l[i] >= cells[c + 7]) { cells[c + 4] = d[k]; cells[c + 5] = d[k + 1]; cells[c + 6] = d[k + 2]; cells[c + 7] = l[i]; }
      }
    } else { // as many as there are dots, evenly along each line
      const much = Float32Array.from({ length: 256 }, (_, v) => 0.05 + (v / 255) ** 1.2), count = new Uint32Array(256);
      for (let i = 0; i < l.length; i++) count[l[i]]++;
      const each = many / count.reduce((sum, n, v) => sum + n * much[v], 0);
      for (let v = 0; v < 256; v++) much[v] *= each;
      for (let y = 0, i = 0; y < h; y++) for (let x = 0, sum = Math.random(); x < w; x++, i++) { sum += much[l[i]]; while (sum >= 1 && all < many) { spots[all++] = i; sum--; } }
    }
    return [56, () => { // the small one in the ring of projects takes only a few: from anywhere, or they would all be of its first lines
      const i = few ? upTo(all) : next++ % all, px = light ? (i % W + rnd()) / W * w : spots[i] % w + rnd(), py = light ? (Math.floor(i / W) + rnd()) / H * h : Math.floor(spots[i] / w) + rnd();
      const [r, g, b] = light ? [0, 1, 2].map((j) => (cells[i * 8 + j] / cells[i * 8 + 3] + cells[i * 8 + 4 + j]) / 2) : d.subarray(spots[i] * 4, spots[i] * 4 + 3);
      const name = names.find(([, [a, b, c, e]]) => px >= a && px < c && py >= b && py < e), x = (px / w * 2 - 1) * side, y = top - py / w * side * 2;
      part(name ? name[0] : 'mine');
      mine(x, y, 0, 1.1, light ? 0.58 : 0.12, (r << 16) | (g << 8) | b, tile(clip(x, HALF - side, side - HALF), clip(y, foot + HALF, top - HALF)));
    }];
  }
  const FAR = fits(0.975, 1.11), CLOSE = fits(0.64, 0.46);
  let close = false, waits = 0, near = 0, hung = false, lost = 0, sent = ''; // close: the camera is at the picture, near: how much it is by now. lost: for how long it has been missing
  const chance = Float32Array.from({ length: TILES[0] * TILES[1] * 2 }, Math.random);
  function look(dt, still, t) {
    const names = lit(), want = !!names && !names.some((n) => ['gallery', 'wall', 'merged'].includes(n)), back = !seen(); // back: from another shape, which had places of its own for all of them
    waits = want === close ? 0 : waits + dt;
    if (waits > (want ? 0.12 : 0.3) || ((still || back) && waits)) { close = want; waits = 0; window.Dust.settle(); }
    near += ((close ? 1 : 0) - near) * (still ? 1 : 1 - Math.exp(-dt * 4.5));
    hung = !!names?.includes('merged');
    lost = names?.includes('missing') && !still ? lost + dt : 0;
    const now = `${hung} ${lost > 0 && lost < 5}`;
    if (now === sent && !(lost > 0 && lost < 5) && !still && !back) return; // they lie where they were
    sent = now;
    const [across, down] = TILES, [side, top, foot] = PICTURE;
    for (let i = 0; i < across * down; i++) {
      const x = ((i % across + 0.5) / across - 0.5) * WIDE, y = (0.5 - (Math.floor(i / across) + 0.5) / down) * HIGH, a = chance[i * 2], b = chance[i * 2 + 1];
      if (hung) { at(i, x * (SMALL - 1), y * (SMALL - 1), -0.525); continue; } // in its place in the gallery
      if (!lost || y < foot || y > top || Math.abs(x) > side) { at(i, 0, 0, 0); continue; }
      // it got deleted: it comes down like sand. And it was fixed: line after line it is there again
      const falls = lost - 0.3 - (y - foot) * 0.9 - a * 0.35, back = lost - 2.6 - (top - y) * 1.1 - b * 0.25, drop = 1.6 * falls * falls;
      if (back > 0) { const k = Math.max(0, 1 - back / 0.5) ** 2; at(i, (a - 0.5) * 0.16 * k, 0.2 * k, 0.25 * b * k); } else if (falls <= 0) at(i, 0, 0, 0); else if (y - 1.6 * Math.max(0, falls - LATE) ** 2 < foot) at(i, GONE, 0, 0); else at(i, (a - 0.5) * 0.1 * falls, -drop, 0.12 * b * falls);
    }
    send(across * down);
  }

  // a window says what runs in it, on the page's picture and on the one in the dust. A click there opens the page's picture, as anywhere on it
  const NAMES = { waybar: 'Waybar', pipes: 'pipes.sh' }, spotAt = (e) => e.target.closest?.('.ud-pic > span');
  let named = null;
  const say = (e) => {
    if (e.pointerType === 'touch') return;
    const onDust = () => !e.buttons && e.target.matches?.('#dust, html, body, main, .ws') && window.Dust.info().scene === '/unixporn-dots/' && document.querySelector('.ud-pic');
    const part = spotAt(e)?.dataset.dust || (onDust() && window.Dust.under(e.clientX, e.clientY)), name = part in WINDOWS ? NAMES[part] || part : null;
    if (name || named) window.Desk?.tip?.(name || '', e);
    named = name;
  };
  document.addEventListener('pointermove', say, { passive: true });
  document.addEventListener('click', (e) => {
    const img = spotAt(e)?.parentElement.querySelector('img');
    if (img) { e.stopPropagation(); img.click(); }
  });

  return {
    '/unixporn-dots/': {
      make: gallery, step: look,
      needs: () => shot || develop(),
      reach: (r) => (close ? CLOSE : FAR)(r),
      turn: (t) => mul(rx(0.08 * (1 - near)), ry((-0.25 + Math.sin(t * 0.2) * 0.3) * (1 - near) + Math.sin(t * 0.3) * 0.07 * near)),
      look: () => ({ haze: 1 - 0.5 * near, grain: 1 - 0.4 * near, lit: 1.9 - 0.3 * near, rest: 0.3, ink: 1 }),
      push: 0.05,
    },
    cmatrix: { make: cmatrix, step: print, reach: fits(0.86, 1), turn: sway(0.02, 0, 0.34, 0.24), push: 0.1 },
    asciiquarium: { make: asciiquarium, step: swim, reach: fits(1.09, 0.92), turn: sway(0.2, 0, 0.42, 0.2), push: 0.1 },
    pipes: { make: pipes, step: grow, reach: fits(0.9, 1.02), turn: sway(0.04, 0, 0.36, 0.22), solid: 1, push: 0.1 },
  };
});
