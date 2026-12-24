// dust/picture.js — the wallpaper itself, on /wallpapers/. Its small copy is 480 by 300 pixels, and there is a dot for
// every one of them, in its colour (on a phone one for two or three). Loaded when it's asked for, like things.js.
//
// The canvas makes dust glow and very bright dust white, so what each dot has to give is worked out backwards, from what
// should be seen in the end (FINISH in dust.js). The dots grow with the picture, so it looks the same in any window.

window.Dust.more(({ N, build, dot, part, rnd, wall, mul, rx, ry }) => {
  const WIDE = 2.1, HIGH = WIDE / 1.6, SIDE = WIDE / 2 + 0.03, UP = HIGH / 2 + 0.03, DEEP = 0.35, AIR = 0.1, HAZE = 0.45;
  const COUNT = Math.floor(N * (1 - AIR)); // the dots of the picture. The rest is loose
  const BIG = { dark: 2.2, light: 2.9 }; // how wide a dot is, in steps from one to the next. On paper they have to cover it
  const paper = () => document.documentElement.dataset.theme === 'light';
  const grit = Float32Array.from({ length: 8191 }, Math.random); // no dot stands exactly in the middle of its place, or there would be stripes
  let size = 0.45, aside = 0, tall = 2, tilt = 0; // from the room it gets, see below

  // the wallpaper with no more pixels than there are dots: every one of its own is in one of them
  function cells({ d, w, h }) {
    const W = Math.min(w, Math.floor(Math.sqrt(COUNT * w / h))), H = Math.min(h, Math.floor(COUNT / W));
    if (W === w && H === h) return { d, W, H };
    const sum = new Uint32Array(W * H * 4), out = new Uint8Array(W * H * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const to = (Math.floor(y * H / h) * W + Math.floor(x * W / w)) * 4, from = (y * w + x) * 4;
      sum[to] += d[from]; sum[to + 1] += d[from + 1]; sum[to + 2] += d[from + 2]; sum[to + 3]++;
    }
    for (let i = 0; i < out.length; i++) out[i] = sum[i] / sum[i | 3];
    return { d: out, W, H };
  }
  // value(i) of every cell, out of focus. Gives a function that writes a line of it into a list
  const STEP = 6;
  function blurred(value, W, H, far) {
    const w = Math.ceil(W / STEP), h = Math.ceil(H / STEP), n = new Float32Array(w * h);
    let a = new Float32Array(w * h);
    for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) { const c = Math.floor(y / STEP) * w + Math.floor(x / STEP); a[c] += value(y * W + x); n[c]++; }
    a = a.map((v, i) => v / n[i]);
    for (let round = 0; round < 3; round++) for (const [step, long] of [[1, w], [w, h]]) a = a.map((_, i) => {
      const at = Math.floor(i / step) % long;
      let sum = 0;
      for (let k = -far; k <= far; k++) sum += a[i + (Math.max(0, Math.min(long - 1, at + k)) - at) * step];
      return sum / (far * 2 + 1);
    });
    const spot = (v, long) => Math.max(0, Math.min(long - 1.001, (v + 0.5) / STEP - 0.5));
    return (y, out) => {
      const v = spot(y, h), q = v % 1, j = Math.floor(v) * w;
      for (let x = 0; x < W; x++) { const u = spot(x, w), p = u % 1, i = j + Math.floor(u); out[x] = (a[i] * (1 - p) + a[i + 1] * p) * (1 - q) + (a[i + w] * (1 - p) + a[i + w + 1] * p) * q; }
    };
  }

  // Which of the wallpaper's colours a pixel gave, 1 to 6, or 0: a function that says so for the one at d[k]. It is the
  // rule of Extract.scheme in wallpapers/extract.js, but where hardly any are left of a colour in the small copy, those that
  // come closest count too. The grey ones have no palette of their own: there it is which of Extract.dust's piles it was in
  let known = {}, asked = null;
  function giver({ from = [], piles }, d, all) {
    if (piles) return (k) => {
      let best = 0, near = Infinity;
      for (let i = 0; i < piles.length; i++) { const p = piles[i], e = (p[0] - d[k]) ** 2 + (p[1] - d[k + 1]) ** 2 + (p[2] - d[k + 2]) ** 2; if (e < near) { near = e; best = i; } }
      return best < 5 ? best + 1 : 0;
    };
    const of = new Uint8Array(24), often = Array.from({ length: 7 }, () => new Uint32Array(33));
    from.forEach((h, i) => { of[h] = i + 1; });
    let clear = 0; // below 1 it is too dark, too light or too grey
    const hue = (k) => {
      const r = d[k], g = d[k + 1], b = d[k + 2], max = Math.max(r, g, b), min = Math.min(r, g, b), far = max - min, l = (max + min) / 510;
      if (!far) return 0;
      clear = Math.min(l / 0.18, (1 - l) / 0.15, far / 255 / (1 - Math.abs(2 * l - 1)) / 0.22);
      return of[Math.floor((max === r ? (g - b) / far + (g < b ? 6 : 0) : max === g ? (b - r) / far + 2 : (r - g) / far + 4) * 4)];
    };
    for (let i = 0; i < all; i += 5) { const c = hue(i * 4); if (c) often[c][Math.min(32, Math.floor(clear * 32))]++; }
    const least = often.map((n) => { let k = 32, sum = n[32]; while (k > 10 && sum < all / 2500) sum += n[--k]; return k / 32; });
    return (k) => { const c = hue(k); return clear >= least[c] ? c : 0; };
  }

  // Sorted: the dots that gave a colour lie in a heap below the picture, as big as there are many, the brighter ones on top.
  // `put` gives the next one of a colour its place, and how much of its light it needs there; `fit` is for all of it
  function heaps(gave, top, all) {
    const often = Array.from({ length: 7 }, () => new Uint32Array(257)), gap = 0.06;
    for (let i = 0; i < all; i += 3) often[gave(i * 4)][top(i) + 1]++;
    for (const o of often) for (let v = 1; v < 257; v++) o[v] += o[v - 1];
    const wide = often.map((o, i) => (i ? Math.cbrt(o[256] * 3 / all) : 0)), there = wide.filter(Boolean).length, sum = wide.reduce((a, b) => a + b) * 2;
    const k = Math.min(0.5, (WIDE - gap * (there - 1)) / sum), high = Math.max(...wide) * k * 0.65, low = HIGH / 2 + 0.1 + high;
    const fit = Math.min(1, tall / (HIGH + 0.2 + high)), lift = Math.max(0, (low + 0.05) * fit - tall / 2);
    let x = -(sum * k + gap * (there - 1)) / 2;
    const at = wide.map((w) => { const mid = x + w * k; if (w) x += w * k * 2 + gap; return mid; });
    return {
      put(c, v) {
        const o = often[c], many = o[256] || 1, r = wide[c] * k, t = 1 - Math.cbrt(1 - (o[v] + rnd() * (o[v + 1] - o[v])) / many), a = rnd() * 6.283, far = r * (1 - t) * (rnd() < 0.6 ? 1 : Math.sqrt(rnd()));
        return [at[c] + Math.cos(a) * far, t * r * 0.65 - low, 0.1 + Math.sin(a) * far, Math.min(1, 0.27 * r * r * all / (WIDE * HIGH) / many)];
      },
      fit: (x, y, z) => [x * fit, y * fit + lift, z * fit],
    };
  }

  function make() {
    const it = wall(), { d, W, H } = cells(it), all = W * H, whole = COUNT - COUNT % all, light = paper(), often = new Uint32Array(256);
    const slug = window.__wall.slug(it.url), names = [slug, ...[1, 2, 3, 4, 5, 6].map((i) => `${slug}-${i}`)], gave = giver(known[slug] || {}, d, all);
    const top = (i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    for (let i = 0; i < all; i += 3) often[top(i)]++;
    const darker = (k) => { let v = 0, n = 0; while (v < 255 && (n += often[v]) < all / 3 * k) v++; return v; }, lo = darker(0.02), range = Math.max(38, darker(0.97) - lo);
    // how bright each should look, 0 to 1: a dark picture is lifted half of the way to a full range
    const TONE = Float32Array.from(often, (_, v) => Math.max(0, Math.min(0.955, (v / 255 + (v - lo) / range * 0.93) / 2)));
    // the light that has to come from there, for the curve in FINISH, in dots, and how much of it the glow of all the others brings
    const WANT = TONE.map((v) => -Math.log(1 - Math.max(0, v - 0.035)) / 1.35 / (0.212 * BIG.dark ** 2)), glow = 0.219 * HAZE / (0.9 + 0.219 * HAZE);
    const around = blurred((i) => WANT[top(i)], W, H, 2), bright = blurred(top, W, H, 1), halo = new Float32Array(W), near = new Float32Array(W);
    const heap = it.sorted && heaps(gave, top, all), eye = size / 3.2, own = new Uint8ClampedArray(3);
    let next = 0, line = -1;
    return build([[1, () => {
      const i = (next < whole ? next : next * 7919) % all, x = i % W, y = (i - x) / W, k = i * 4, r = d[k], g = d[k + 1], b = d[k + 2], most = Math.max(r, g, b, 1), grey = (r + g + b) / 3, c = gave(k);
      next++;
      if (y !== line) { line = y; around(y, halo); bright(y, near); }
      const lift = light ? TONE[most] * 255 / most : 255 / (grey + (most - grey) * 1.12);
      own[0] = (grey + (r - grey) * 1.12) * lift; own[1] = (grey + (g - grey) * 1.12) * lift; own[2] = (grey + (b - grey) * 1.12) * lift;
      const colour = (own[0] << 16) | (own[1] << 8) | own[2];
      part(names[c]);
      if (heap && c) { const [a, b, z, dim] = heap.put(c, most); dot(...heap.fit(a, b, z), 0, light ? 1 : Math.max(0.2, WANT[most]) * dim, 0, 0, colour); return; }
      const rim = Math.min(x + 1, W - x, y + 1, H - y) / W, shine = light ? 1 : Math.max(0, WANT[most] - halo[x] * glow);
      let across = ((x + 0.1 + grit[next % 8191] * 0.8) / W - 0.5) * WIDE, up = (0.5 - (y + 0.1 + grit[next * 3 % 8191] * 0.8) / H) * HIGH;
      if (rim < 0.06 && rnd() < Math.exp(-rim / 0.012) * 0.3) { const a = rnd() * 6.283, far = -Math.log(1 - rnd()) * 0.03; across += Math.cos(a) * far; up += Math.sin(a) * far; } // it crumbles at the edges
      // bright parts are nearer, and so is what is lower down
      const edge = Math.min(1, rim * 10), z = (((near[x] - lo) / range + y / H) / 2 - 0.5) * DEEP * edge * edge * (3 - 2 * edge), flat = 1 - z * eye; // flat: on the line from the eye to its place, so from the front the relief bends nothing
      if (heap) dot(...heap.fit(across, up, z), 0, shine, 0, 0, colour); else dot(across * flat, up * flat, z, 0, shine, 0, 0, colour);
    }]], AIR, true);
  }

  return {
    '/wallpapers/': {
      needs: () => (asked ||= (window.Desk?.file?.('/wallpapers/palettes.json') ?? fetch('/wallpapers/palettes.json').then((r) => r.json())).then((all) => { known = all; }, () => { asked = null; })),
      make,
      // It stands beside the middle of the window, where you would look at it from the side: `aside` turns it to you
      reach(room) {
        size = Math.min((room.w - 0.14) / 2 / SIDE, (room.h - 0.1) / 2 / UP);
        aside = -room.x / 3.2;
        tall = (room.h - 0.12) / size; // the heaps keep clear of what is below
        return [SIDE, UP, UP, size];
      },
      step(dt, still) { tilt += ((wall().sorted ? 0.2 : 0.02) - tilt) * (still ? 1 : 1 - Math.exp(-dt * 4)); }, // a heap is seen from above
      turn: (t) => mul([1, 0, 0, 0, 1, 0, aside, 0, 1], mul(rx(tilt), ry(Math.sin(t * 0.25) * 0.26))),
      push: 0.1,
      look: (size) => ({
        grain: size * 450 * WIDE / Math.sqrt(COUNT * 1.6) * (paper() ? BIG.light : BIG.dark) / 0.95 / (innerWidth < 900 ? 1.25 : 1.45),
        haze: HAZE, lit: 0.75, rest: 0.15, least: paper() ? 0 : 0.35, ink: 1,
      }),
    },
  };
});
