// dust/shelf.js — /shelf/ and what stands on it: the two books side by side (the home page's line about
// reading), and each of them on its own, to leaf through. Written like things.js, and loaded the first
// time one of them is asked for.
//
// The covers and everything printed inside were made up here, out of numbers. The Rust is real: it
// compiles, but for the one example that shows why there are lifetimes, which rightly doesn't.

window.Dust.more(({ build, dot, shown, add, roll, turn, tint, ink, rrect, disc, mono, between, fuzz, side, upTo, oneOf, part, group, whole, onShelf, rnd, mul, rx, ry, sway, at, send, outline, outlines, lit: lights, pointer, sight }) => {
  const TAU = Math.PI * 2, desk = () => document.documentElement.classList.contains('desk'), lit = () => lights() || [];
  const mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };
  const near = (i, wide, colour, bright, size, leaps) => dot(fuzz() * wide, fuzz() * wide, fuzz() * wide, colour, bright, size, (leaps ? 5 : 8) + 10 * i);

  /* ------------------------------------------------------------------
     The shelf: what is on the page itself, each with its title on the spine. What you point at, on
     the page or here, comes forward
     ------------------------------------------------------------------ */
  const SIZES = { book: [0.44, 1.14, 0.66], manga: [0.3, 0.9, 0.5] }; // how thick, tall and deep, by kind
  const OUT = 0.24, STRIPS = 6; // how far one comes out, and in how many strips its side then shows
  let things = [];
  const shelf = {
    make() {
      const list = onShelf(), sizeOf = (it) => SIZES[it.kind] || [0.27, 0.96, 0.62];
      const wide = list.reduce((sum, it) => sum + sizeOf(it)[0] + 0.035, 0), k = Math.min(1.12, 1.66 / wide), lean = wide * k < 1.62 && list.length > 1 ? 0.17 : 0;
      let x = -wide * k / 2 - lean * 0.45;
      things = list.map((it, i) => {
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
        const after = list[i + 1] ? sizeOf(list[i + 1])[1] : 0; // how much of its right side the next one hides
        return { ...it, i, w, h, d, at, letters, after, colour: [0.55, 0.95, 0.25, 0.75][i % 4], tip: i === list.length - 1 ? lean : 0, out: things[i]?.title === it.title ? things[i].out : 0 };
      });
      const n = things.length, put = (t, p, colour, bright, size, on = t.i) => { const q = t.tip ? roll(p, t.tip) : p; part(t.title); dot(q[0] + t.at + t.tip * 0.62, q[1] - 0.52 + t.tip * 0.02, q[2], colour, bright, size, 8 + 10 * on); };
      const shape = build([
        ...things.map((t) => [40 / n * (t.w * t.h / 0.35) ** 0.5, () => { const [u, v] = t.letters(); put(t, [v, t.h / 2 - u, t.d / 2 + 0.012], t.colour, 1.7, 0.12); }]), // read from the top down
        ...things.map((t) => [38 / n, () => { const p = shown(t.w, t.h, t.d, 0.45), top = p[1] === t.h / 2; if (p[0] === t.w / 2 && !top && p[1] + t.h / 2 < t.after) { p[0] = between(-p[0], p[0]); p[2] = t.d / 2; } put(t, [top && t.kind !== 'game' ? (Math.round(p[0] / t.w * 14) / 14 + fuzz() * 0.012) * t.w : p[0], p[1] + t.h / 2, p[2]], t.colour, top ? 1.1 : p[2] === t.d / 2 ? 0.75 : 0.5, 0.05); }]), // the pages show on top of a book
        ...things.map((t) => [2.4 / n, () => { const j = upTo(STRIPS), low = rnd() < 0.3; put(t, [t.w / 2, low ? 0 : between(0, Math.min(t.h, t.after)), t.d / 2 - rnd() * OUT / STRIPS], t.colour, low ? 1.1 : 0.55, 0.05, n + t.i * STRIPS + j); }]),
        [15, () => { const p = shown(1.94, 0.07, 0.8, 0.7); if (p[2] < 0.3 && Math.abs(p[0]) < wide * k / 2) { p[1] = between(-0.035, 0.035); p[2] = 0.4; } dot(p[0], p[1] - 0.555, p[2], 0.3, 0.85, 0.05); }],
      ]);
      for (const { kind } of things) group(shape, kind, things.filter((t) => t.kind === kind).map((t) => t.title)); // and by kind (book, manga, game)
      return shape;
    },
    step(dt, still) {
      const names = lit(), n = things.length;
      for (const t of things) {
        t.out += ((names.includes(t.title) || names.includes(t.kind) ? OUT : 0) - t.out) * (still ? 1 : 1 - Math.exp(-dt * 12));
        at(t.i, 0, 0, t.out);
        for (let j = 0; j < STRIPS; j++) at(n + t.i * STRIPS + j, 0, 0, t.out - Math.min(t.out, j * OUT / STRIPS)); // its side unfolds from its front edge
      }
      send(n + n * STRIPS);
    },
    reach: [1.1, 1.05, 1.05],
    push: 0.05, // what you point at has to stay where it is
  };

  /* ------------------------------------------------------------------
     The two covers. A saw's chain runs round the second
     ------------------------------------------------------------------ */
  const fit = (g, text, x, y, wide, weight = 800) => { g.font = `${weight} 100px Onest`; const px = 100 * wide / g.measureText(text).width; g.font = `${weight} ${px}px Onest`; g.fillText(text, x, y); };
  const rustCover = (g, W, H) => {
    g.fillStyle = tint(1, 1); g.textBaseline = 'alphabetic';
    fit(g, 'The Rust', W * 0.09, H * 0.16, W * 0.6); fit(g, 'Programming', W * 0.09, H * 0.27, W * 0.82); fit(g, 'Language', W * 0.09, H * 0.375, W * 0.62);
    g.fillStyle = tint(0.6, 0.8); fit(g, 'Steve Klabnik & Carol Nichols', W * 0.09, H * 0.94, W * 0.62, 700);
    g.save(); g.translate(W * 0.36, H * 0.46); g.scale(W * 0.55 / 24, W * 0.55 / 24); g.fillStyle = tint(0.8, 1); g.fill(new Path2D(outlines.rust || '')); g.restore();
  };
  const sawCover = (g, W, H) => {
    g.fillStyle = tint(1, 1); g.textBaseline = 'alphabetic';
    fit(g, 'CHAIN', W * 0.17, H * 0.36, W * 0.66); fit(g, 'SAW', W * 0.17, H * 0.58, W * 0.66); fit(g, 'MAN', W * 0.17, H * 0.78, W * 0.66);
    g.fillStyle = tint(0.6, 0.8); fit(g, 'Tatsuki Fujimoto', W * 0.17, H * 0.87, W * 0.5, 700);
  };
  const LINKS = 40, LONGER = 62, BITS = 60; // round the small manga, and round the big one
  const saw = Array.from({ length: LONGER * BITS }, (_, i) => { // the chain: [which link, how far along it, how far off its middle]
    const link = Math.floor(i / BITS), k = (i % 20) / 20, a = k * TAU, kind = Math.floor(i % BITS / 20);
    if (kind === 0) return [link, 0.18 * Math.cos(a) * 0.55, 0.0095 * Math.sin(a)]; // a pin
    if (kind === 1 || link % 2) return [link, k < 0.5 ? k * 2 : 2 - k * 2, k < 0.5 ? 0.014 : -0.014]; // the plate between two pins
    return k < 0.55 ? [link, 0.08 + k * 1.3, 0.016 + k * 0.055] : [link, 0.795 - (k - 0.55) * 0.25, 0.046 - (k - 0.55) * 0.07]; // a tooth
  });
  // round a rectangle, w and h half its size: put(i, x, y) gets every bit of it. Its teeth point outwards
  const chain = (links, run, w, h, put) => {
    const all = 4 * (w + h), L = all / links;
    for (let i = 0; i < links * BITS; i++) {
      const [link, along, off] = saw[i];
      let s = (((link + along) * L + run) % all + all) % all;
      if (s < 2 * w) put(i, s - w, h + off); else if ((s -= 2 * w) < 2 * h) put(i, w + off, h - s); else if ((s -= 2 * h) < 2 * w) put(i, w - s, -h - off); else put(i, -w - off, s - 2 * w - h);
    }
  };

  // both, closed, side by side
  const BOOK = { w: 0.98, h: 1.36, d: 0.24, at: [-0.52, 0.02, -0.1], turned: 0.42 }, MANGA = { w: 0.76, h: 1.12, d: 0.1, at: [0.62, -0.1, 0.12], turned: -0.36 };
  const put = (b, p) => add(turn(p, b.turned), b.at);
  const books = {
    needs: () => outline('rust'),
    make() {
      const cover = (b, draw) => ink(b.w, b.h, draw, 900), rust = cover(BOOK, rustCover), manga = cover(MANGA, sawCover);
      // a book: its cover, back, spine and the edges of its pages
      const bound = (b, name, colour) => () => {
        part(name);
        const k = rnd(), W = b.w / 2, H = b.h / 2, D = b.d / 2, leaf = () => (Math.round(between(-1, 1) * 9) / 9) * D * 0.86;
        const p = k < 0.42 ? [between(-W, W), between(-H, H), D] : k < 0.62 ? [side() * W, between(-H, H), side() * D] : k < 0.78 ? [between(-W, W), side() * H, side() * D] : k < 0.88 ? [between(-W, W) * 0.97, side() * H * 0.975, leaf()] : [W * 0.97 * (b.turned < 0 ? -1 : 1), between(-H, H) * 0.97, leaf()];
        dot(...put(b, p), k < 0.42 ? colour : k < 0.78 ? colour + 0.25 : 0.9, k < 0.42 ? 0.4 : k < 0.78 ? 1.3 : 0.65, 0.07);
      };
      const print = (b, name, pick) => () => { part(name); const [x, y, c, v] = pick(); dot(...put(b, [x, y, b.d / 2 + 0.012]), c, v * 1.6, 0.14); };
      return build([
        [24, bound(BOOK, 'rust-book', 0.25)], [21, print(BOOK, 'rust-book', rust)],
        [16, bound(MANGA, 'chainsaw-man', 0.45)], [15, print(MANGA, 'chainsaw-man', manga)],
        [13, () => { part('chainsaw-man'); near(upTo(LINKS * BITS), 0.004, 1, 1.6, 0.12); }],
      ]);
    },
    step(dt, still, t) {
      chain(LINKS, still ? 0 : t * 0.16 + 0.048, MANGA.w / 2 - 0.05, MANGA.h / 2 - 0.05, (i, x, y) => at(i, ...put(MANGA, [x, y, MANGA.d / 2 + 0.03])));
      send(LINKS * BITS);
    },
    reach: [1.14, 0.76, 0.76],
    turn: sway(0.08, 0, 0.26, 0.4),
  };

  /* ------------------------------------------------------------------
     A book to leaf through. It is two halves of a block that fold open about the spine, and one sheet
     that turns. All of it is cut into strips from the spine outwards, and each strip is one clump of dots:
     so a page can bend. What is printed rides along with it, and shows where its side faces you and
     nothing lies on it. What doesn't show waits below the window. All of that goes by where the paper is
     seen, not by where it was sent: the dust follows on a spring (MOVE in dust.js)
     ------------------------------------------------------------------ */
  // goes gently to wherever `to` is, also when that changes on the way. at(h): where it is h seconds from now
  class Glide {
    constructor(x) { this.set(x); }
    set(x) { Object.assign(this, { to: x, via: x, x, v: 0 }); }
    step(dt, rate) {
      const w = 11, far = this.to - this.via;
      this.via += Math.max(-rate * dt, Math.min(rate * dt, far));
      const off = this.x - this.via, q = (this.v + w * off) * dt, k = Math.exp(-w * dt);
      this.x = this.via + (off + q) * k;
      this.v = (this.v - w * q) * k;
    }
    at(h) { return this.x + this.v * h + (121 * (this.via - this.x) - 22 * this.v) * h * h / 2; }
    get there() { return Math.abs(this.x - this.to) < 0.012; }
  }
  const COLS = 44, LEVELS = 5, BELOW = -6, LAG = 0.4, EDGE = 0.1;
  const SHEET = 0, FRONT = 1, BACK = 2, FRONT_BOARD = 3, BACK_BOARD = 4, EDGES = 5, CARRIERS = EDGES + 2 * LEVELS; // front: the half with the pages still to come. Its edges come first, then the other's
  const across = Array.from({ length: COLS }, (_, i) => (i + 0.5) / COLS), rises = across.map((s) => 1.15 * Math.exp(-s * 8) - 0.06 * s); // how steeply an open page goes up there

  // title: as on the page; w, h: of a page; way: 1 if you turn from right to left, -1 the other way round; pages: in
  // the order they are read, two to a spread; marks: names of what can be pointed at, and on which spread that is
  function leafed({ title, w, h, thick, way, colour, needs, cover, pages, marks = {}, every = 5.5, more }) {
    const n = pages.length, K = n / 2, base = (n + 1) * COLS, own = base + CARRIERS * COLS; // clumps: the pages, the cover, the paper, and what `more` brings
    const X = [0, 1, 2].map(() => new Float32Array(CARRIERS * COLS)), Z = X.map((a) => a.slice()), px = new Float32Array(COLS), pz = new Float32Array(COLS), was = new Uint8Array(base);
    const [tx, tz, sx, sz, ux, uz] = Array.from({ length: 6 }, () => new Float32Array(CARRIERS * COLS)); // of every strip: where it is sent, where it is seen, and how fast it goes there
    const open = new Glide(0), sheet = new Glide(0);
    // now: the spread being read; low and high: those under and on the sheet; end: at which end of its way the sheet lies for `now`
    let now = 0, low = 0, high = 1 % K, end = 0, moving = false, go = 0, jumpTo = -1, seen = -1, since = 0, byHand = 0, yaw = 0, over = 0, leaps = true; // leaps: the sheet lies on the other side all of a sudden
    const next = (i, by = 1) => (i + by + K) % K;

    // where every strip of the paper is when the book is `o` open and the sheet has turned by p
    function lay(o, p, X, Z) {
      const b = ease(o), a = Math.PI * (1 - b), c = Math.cos(a), s = Math.sin(a), shift = -(1 - b) * w / 2, ds = w / COLS;
      for (let i = 0, x = 0, z = 0; i < COLS; i++) { const t = rises[i] * b, dx = Math.cos(t) * ds, dz = Math.sin(t) * ds; px[i] = x + dx / 2; pz[i] = z + dz / 2; x += dx; z += dz; }
      const half = (k, deep, back, wide = 1) => { // `deep`: 0 the open page, 1 the cover
        for (let i = 0, j = k * COLS; i < COLS; i++, j++) {
          const x = mix(px[i], across[i] * w, deep) * wide, z = (1 - deep) * pz[i] - deep * thick / 2;
          X[j] = shift + (back ? z * s - x * c : x); Z[j] = back ? x * s + z * c : z;
        }
      };
      half(FRONT, 0, false); half(BACK, 0, true); half(FRONT_BOARD, 1, false, 1.045); half(BACK_BOARD, 1, true, 1.045);
      for (let l = 0; l < LEVELS; l++) { half(EDGES + l, (l + 0.6) / LEVELS, false); half(EDGES + LEVELS + l, (l + 0.6) / LEVELS, true); }
      for (let i = 0, x = 0, z = 0; i < COLS; i++) { // the sheet: its edge goes first, as if a finger had lifted it
        const t = rises[i] * b, turned = ease(p * (1 + LAG) - LAG * (1 - across[i])), a = t + (Math.PI - 2 * t) * turned, dx = Math.cos(a) * ds, dz = Math.sin(a) * ds;
        X[i] = shift + x + dx / 2; Z[i] = z + dz / 2; x += dx; z += dz;
      }
    }

    const face = () => { // which pages can be seen, as the strip of paper each strip of them rides on, or -1
      const on = new Int16Array(base).fill(-1), SIZE = 0.45, c = Math.cos(yaw), s = Math.sin(yaw), hides = open.x < 0.999;
      const row = (k, f) => {
        for (let i = 0, j = k * COLS; i < COLS; i++, j++) {
          const x = sx[j] * c + sz[j] * s, z = sz[j] * c - sx[j] * s, p = i ? j - 1 : j, q = i < COLS - 1 ? j + 1 : j;
          f(i, x * 3.2 / (3.2 - z * SIZE), Math.cos(Math.atan2(sz[q] - sz[p], sx[q] - sx[p]) - yaw - Math.atan2(x * SIZE, 3.2 - z * SIZE)), j); // how far to the side you see it, and how much its front faces you
        }
      };
      let right = -9, left = 9, veil = -9; // how far the sheet, and the half that is still opening, reach over what is under them
      row(SHEET, (i, x) => { right = Math.max(right, x); left = Math.min(left, x); });
      if (hides) row(BACK_BOARD, (i, x) => { veil = Math.max(veil, x); });
      const page = (q, k, ok) => row(k, (i, x, faces, j) => { if (ok(x, faces)) on[q * COLS + i] = j; });
      const lifted = sheet.x > 0.004;
      page(2 * low + 1, SHEET, (x, faces) => faces > EDGE && x > veil);
      page(2 * low, BACK, (x, faces) => faces < -EDGE && (!lifted || x < left - 0.004));
      if (lifted) {
        page(2 * high, SHEET, (x, faces) => faces < -EDGE);
        page(2 * high + 1, FRONT, (x) => x > right + 0.004);
      }
      if (hides) page(n, BACK_BOARD, (x, faces) => faces > 0.2);
      return on;
    };

    const think = (dt, still) => { // whether to turn over
      since += dt;
      byHand -= dt;
      const p = pointer(), high1 = h * 0.52;
      over = p && Math.abs(p[1]) < high1 && Math.abs(p[0]) < w * 1.05 ? Math.sign(p[0] * way) || 1 : 0;
      const mark = Object.keys(marks).find((m) => lit().includes(m));
      if (mark && marks[mark] !== now && !moving) { if (open.to < 1) { now = low = marks[mark]; high = next(now); end = 0; sheet.set(0); leaps = true; } else { go = 1; jumpTo = marks[mark]; } }
      if (open.to < 1) { if ((since > 2.4 && byHand <= 0) || mark) { open.to = 1; since = 0; window.Dust.settle(); } return; }
      if (open.x < 0.97) { since = 0; return; }
      if (over || mark || byHand > 0 || moving) { if (over || mark) since = Math.min(since, every - 2.5); } else if (since > every && !go && !still) go = 1;
      const edge = COLS - 1; // of the sheet: whether that has come down
      if (moving && sheet.there && (still || Math.hypot(sx[edge] - X[1][edge], sz[edge] - Z[1][edge]) < 0.05)) { moving = false; end = sheet.to; now = end ? high : low; since = 0; }
      if (moving) return;
      const rests = Math.abs(sheet.x - end) < 0.012, to = Math.sign(go) || (over && !mark ? over : 0);
      if (rests && to > 0 && end) { low = now; high = next(now); end = 0; sheet.set(0); leaps = true; } // the same picture, seen as the start of the next one
      if (rests && to < 0 && !end && (now || go)) { high = now; low = next(now, -1); end = 1; sheet.set(1); leaps = true; }
      if (go && to > 0 === !end) {
        if (go < 0 && now === 0) { go = 0; open.to = 0; since = 0; window.Dust.settle(); return; } // before the first page there is the cover
        if (go > 0) high = jumpTo < 0 ? next(now) : jumpTo;
        jumpTo = -1;
        sheet.to = 1 - end;
        moving = true;
        go -= to;
      } else sheet.to = !to || to > 0 === !!end || (to < 0 && now === 0) ? end : Math.abs(end - 0.2); // it lifts a little under the pointer
    };

    const shape = {
      needs,
      make() {
        // drawn when the first dot of one is placed, not all of them at once
        const later = (draw, wide) => { let pick; return () => (pick ||= ink(w, h, draw, wide))(); };
        const print = pages.map((p) => later(p.draw || p, 480)), front = later(cover, 900);
        // a dot printed at x, y: on a page left of the spine, or right of it. Which strip that is, and where on it
        const on = (first, x, y, onRight, ...look) => { const u = x / w + 0.5, s = Math.min(COLS - 1e-3, (onRight ? u : 1 - u) * COLS), i = Math.floor(s), dx = (s - i - 0.5) * w / COLS; dot(onRight ? dx : -dx, y, 0.004 + fuzz() * 0.003, ...look, 5 + 10 * (first * COLS + i)); };
        const strip = (k, i) => (k === SHEET ? 5 : 8) + 10 * (base + k * COLS + i); // the sheet goes back at once, to be the next one
        const paper = (k, i, y, z, ...look) => { part(title); dot((rnd() - 0.5) * w / COLS, y, z, ...look, strip(k, i)); };
        const rim = (k, high1, ...look) => { const up = rnd() < 0.45; if (up) { part(title); dot(fuzz() * 0.002, between(-high1, high1), fuzz() * 0.002, ...look, strip(k, COLS - 1)); } else paper(k, upTo(COLS), side() * high1, fuzz() * 0.002, ...look); };
        const names = Object.keys(marks);
        return whole(build([
          ...print.map((pick, q) => [54 / n, () => { const [x, y, c, b, m] = pick(); part(m ? names[m - 1] : title); on(q, x, y, (q % 2 ? 1 : -1) * way > 0, c, b * 2.6, 0.22); }]),
          [21, () => { const [x, y, c, b] = front(); part(title); on(n, x, y, way > 0, c, b * 2, 0.25); }],
          [5, () => rim(rnd() < 0.5 ? FRONT_BOARD : BACK_BOARD, h / 2 + 0.025, colour + 0.25, 2.1, 0.2)],
          [8, () => { const k = rnd() < 0.5 ? FRONT_BOARD : BACK_BOARD; paper(k, upTo(COLS), between(-0.5, 0.5) * h, 0, colour, 0.6, 0.08); }],
          [3.4, () => rim(oneOf([SHEET, SHEET, FRONT, BACK]), h / 2, 0.9, 1.6, 0.16)],
          [6, () => { const k = EDGES + upTo(2 * LEVELS); if (rnd() < 0.55) paper(k, upTo(COLS), -h / 2, 0, 0.9, 0.95, 0.1); else paper(k, COLS - 1, between(-h, h) / 2, 0, 0.9, 0.95, 0.1); }], // the edges of its pages
          [1.6, () => paper(EDGES + upTo(2 * LEVELS), 0, between(-h, h) / 2, 0, colour + 0.25, 1.3, 0.1)], // its spine
          ...(more ? more.parts(own) : []),
        ], 0.1), title);
      },
      step(dt, still, t) {
        if (seen < 0 || t - seen > 0.3) { // it comes up: closed, on its first pages
          now = low = 0; high = next(0); end = 0; go = 0; since = 0; byHand = 0; moving = false; jumpTo = -1;
          open.set(still ? 1 : 0); sheet.set(0); was.fill(0); leaps = true; more?.start?.();
          window.Dust.settle();
        }
        seen = t;
        think(dt, still);
        if (still) { if (moving) { sheet.set(sheet.to); think(0, still); } open.set(open.to); sheet.set(end); } else { open.step(dt, 0.62); sheet.step(dt, go ? 0.95 : 0.65); }
        const o = ease(open.x), H = 1 / 60;
        tip = mix(0.06, -0.44, o); yaw = mix(-0.4, 0, o) + (still ? 0 : Math.sin(t * 0.4) * mix(0.14, 0.17, o));
        lay(open.at(-H), sheet.at(-H), X[0], Z[0]); lay(open.at(H), sheet.at(H), X[2], Z[2]); lay(open.x, sheet.x, X[1], Z[1]);
        const [xa, xb, xc] = X, [za, zb, zc] = Z, lead = (a, b, c) => (c - a) / (2 * H) * 0.3 + (c - 2 * b + a) / (H * H * 34); // see ahead() in dust.js
        for (let j = 0; j < CARRIERS * COLS; j++) {
          let x = xb[j], z = zb[j];
          if (still || leaps) { sx[j] = x; sz[j] = z; ux[j] = uz[j] = 0; } else { // never more than 0.6 ahead of where it is seen: from 0.7 on a dot of group 5 leaps
            const dx = x + lead(xa[j], x, xc[j]) - sx[j], dz = z + lead(za[j], z, zc[j]) - sz[j], k = Math.min(1, 0.6 / (Math.hypot(dx, dz) + 1e-6));
            x = sx[j] + dx * k; z = sz[j] + dz * k;
            ux[j] += (dx * k * 34 - ux[j] * 10.2) * dt; uz[j] += (dz * k * 34 - uz[j] * 10.2) * dt; sx[j] += ux[j] * dt; sz[j] += uz[j] * dt;
          }
          tx[j] = x; tz[j] = z;
          at(base + j, way * x, 0, z);
        }
        leaps = false;
        const on = face();
        for (let i = 0; i < base; i++) { // one that comes into view starts on the paper, where that is by now
          const j = on[i];
          if (j < 0) at(i, 0, BELOW, 0); else if (was[i]) at(i, way * tx[j], 0, tz[j]); else at(i, way * (sx[j] + ux[j] * 0.06), 0, sz[j] + uz[j] * 0.06);
          was[i] = j < 0 ? 0 : 1;
        }
        const rest = more ? more.step({ dt, still, t, own, o, spread: !moving ? now : end ? low : high, moving, since, turn: () => { if (!still && !go && !moving && byHand <= 0) go = 1; }, paper: (back, i) => { const j = (moving || end !== back ? 1 + back : SHEET) * COLS + i; return [way * sx[j], sz[j]]; } }) : 0;
        send(own + rest);
      },
      turn: () => mul(rx(tip), ry(way * yaw)),
      reach(room) { // as big as there is room for, closed or open
        const shut = open.to < 1, wide = shut ? w * 0.6 : w * 1.07, tall = shut ? h * 0.54 : h * 0.5, big = Math.min((room.w - 0.16) / 2 / wide, room.h * (desk() ? 0.42 : 0.37) / tall), most = Math.min(0.86, room.w / 2.25, room.h / 2.05);
        return [wide, most / big, most / big];
      },
      push: 0.04,
      way,
      leaf(by) { // turns to the next page, or back
        byHand = 15;
        since = 0;
        if (open.to < 1) open.to = 1; else go = Math.max(-3, Math.min(3, go + by));
        window.Dust.settle();
      },
      where(x, y) { // at a point of the window: which way the page there turns, and whether it is off the book
        const [a, b] = sight(x, y), k = a[2] / (a[2] - b[2]), u = mix(a[0], b[0], k), v = mix(a[1], b[1], k);
        return { by: u * way < 0 ? -1 : 1, off: Math.abs(u) > w * (open.to < 1 ? 0.55 : 1.045) + 0.13 || Math.abs(v) > h / 2 + 0.13 };
      },
    };
    let tip = 0.06;
    return shape;
  }

  /* ---------- what is printed ---------- */
  const chance = (i) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
  const path = (g, points, shut) => { g.beginPath(); points.forEach(([x, y]) => g.lineTo(x, y)); if (shut) g.closePath(); };
  const stroke = (g, points, wide, colour, bright, shut) => { g.lineWidth = wide; g.strokeStyle = tint(colour, bright); path(g, points, shut); g.stroke(); };
  const lines = (g, x, y, wide, rows, seed) => { // text too small to read
    g.fillStyle = tint(0.35, 0.55);
    for (let r = 0, i = seed; r < rows; r++) for (let at = x, end = x + wide * (r === rows - 1 ? 0.55 : 1); at < end - 12; i++) { const long = Math.min(end - at, 16 + chance(i) * 50); g.fillRect(at, y + r * 19, long, 5); at += long + 9; }
  };
  const code = (g, list, x, y, px, step) => list.forEach((line, r) => {
    g.font = `800 ${px}px "JetBrains Mono"`;
    for (const m of line.matchAll(/"[^"]*"|'\w|\w+!?|[^\w\s]/g)) {
      const [s] = m, life = /^'\w$/.test(s);
      g.fillStyle = life ? tint(1, 1, 1) : tint(/^"/.test(s) ? 0.12 : /^(fn|let|match|if|else|str)$|!$/.test(s) ? 1 : /^\d/.test(s) ? 0.2 : /^[A-Z]/.test(s) ? 0.42 : 0.68, 1);
      g.fillText(s, x + m.index * px * 0.6, y + r * step);
    }
  });
  const chapter = (g, seed) => { g.fillStyle = tint(0.9, 0.9); g.fillRect(40, 52, 150 + chance(seed) * 120, 15); lines(g, 40, 92, 400, 4, seed * 40); lines(g, 40, 560, 400, 5, seed * 40 + 90); };
  const listing = (seed, list, px, step = px * 1.32) => (g) => {
    chapter(g, seed);
    const top = 355 - (list.length - 1) * step / 2;
    g.fillStyle = tint(0.55, 0.9); g.fillRect(40, top - step * 0.7, 5, (list.length + 0.4) * step);
    code(g, list, 60, top, px, step);
  };
  const says = (g, text, x, y, px, colour = 0.9) => { g.fillStyle = tint(colour, 1); g.font = `800 ${px}px "JetBrains Mono"`; g.textAlign = 'center'; g.fillText(text, x, y); g.textAlign = 'left'; };
  const RUST = [
    (g) => { // what comes out of the first program
      chapter(g, 1);
      g.lineWidth = 6; g.strokeStyle = tint(0.5, 1); rrect(g, 40, 215, 400, 270, 20); g.stroke(); g.fillStyle = tint(0.5, 0.7); g.fillRect(40, 262, 400, 4);
      for (let i = 0; i < 3; i++) disc(g, 66 + i * 25, 239, 8, 0.2 + i * 0.35, 1);
      mono(g, '$ rustc main.rs', 64, 310, 36, 0.62, 1); mono(g, '$ ./main', 64, 368, 36, 0.62, 1); mono(g, 'Hello, world!', 64, 426, 36, 1, 1);
    },
    listing(2, ['fn main() {', '  println!(', '    "Hello, world!"', '  );', '}'], 34),
    (g) => { // a String that has moved: only s2 has it now
      chapter(g, 3);
      [['s1', 262, 0.35], ['s2', 422, 1]].forEach(([name, y, c]) => { g.lineWidth = 6; g.strokeStyle = tint(c, c); rrect(g, 40, y - 38, 116, 76, 12); g.stroke(); says(g, name, 98, y + 2, 46, c); });
      stroke(g, [[26, 312], [170, 212]], 7, 0.35, 0.8);
      [...'hello'].forEach((c, i) => { g.lineWidth = 5; g.strokeStyle = tint(0.15, 1); g.strokeRect(236 + i * 41, 308, 41, 62); says(g, c, 257 + i * 41, 339, 38, 0.12); });
      g.lineWidth = 6; g.strokeStyle = g.fillStyle = tint(1, 1); g.beginPath(); g.moveTo(160, 422); g.bezierCurveTo(230, 422, 190, 340, 216, 340); g.stroke(); path(g, [[212, 327], [232, 340], [212, 353]], true); g.fill();
      g.setLineDash([12, 10]); g.lineWidth = 5; g.strokeStyle = tint(0.35, 0.7); g.beginPath(); g.moveTo(160, 262); g.bezierCurveTo(200, 262, 196, 330, 222, 330); g.stroke(); g.setLineDash([]);
    },
    listing(4, ['let s1 = String::from(', '  "hello"', ');', 'let s2 = s1;'], 29, 46),
    (g) => { // a penny, a nickel, a dime and a quarter, each as big as it is beside the others
      chapter(g, 5);
      [[19.05, 1, 135, 270], [21.21, 5, 330, 270], [17.91, 10, 135, 428], [24.26, 25, 330, 428]].forEach(([mm, cents, x, y], i) => { const r = mm * 3.05; g.lineWidth = 7; g.strokeStyle = tint(0.3 + i * 0.22, 1); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 3; g.strokeStyle = tint(0.3 + i * 0.22, 0.6); g.beginPath(); g.arc(x, y, r - 12, 0, 7); g.stroke(); says(g, `${cents}`, x, y + 3, 50, 0.3 + i * 0.22); });
    },
    listing(6, ['match coin {', '  Coin::Penny => 1,', '  Coin::Nickel => 5,', '  Coin::Dime => 10,', '  Coin::Quarter => 25,', '}'], 29, 42),
    (g) => { // why there are lifetimes: what r points at is gone before r is. This one doesn't compile
      chapter(g, 7);
      code(g, ['let r;', '{', '  let x = 5;', '  r = &x;', '}', 'println!("{r}");'], 40, 228, 30, 50);
      const life = (x, from, to, name) => { stroke(g, [[x - 16, from], [x, from], [x, to], [x - 16, to]], 6, 1, 1); g.fillStyle = tint(1, 1, 1); g.font = '800 40px "JetBrains Mono"'; g.fillText(name, x + 10, (from + to) / 2); };
      life(290, 326, 380, "'b"); life(396, 228, 480, "'a");
    },
    listing(8, ["fn longest<'a>(", "  x: &'a str,", "  y: &'a str,", ") -> &'a str {", '  if x.len() > y.len() {', '    x', '  } else {', '    y', '  }', '}'], 27, 32),
  ];

  /* ---------- a short comic of my own, about a saw and a bird, with nobody in it ---------- */
  const moon = (g, x, y, r) => { g.lineWidth = 5; g.strokeStyle = tint(1, 1); g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); disc(g, x - r * 0.3, y - r * 0.2, r * 0.18, 0.8, 0.7); disc(g, x + r * 0.3, y + r * 0.3, r * 0.13, 0.8, 0.7); };
  const city = (g, b, seed = 0, high = 0.86) => {
    const foot = b.y + b.h;
    for (let i = 0, x = b.x - 8; x < b.x + b.w; i++) {
      const wide = 34 + chance(seed + i) * 26, top = foot - b.h * high * (0.3 + 0.62 * chance(seed + i + 20));
      g.clearRect(x, top, wide, foot - top); // what is behind it
      g.lineWidth = 5; g.strokeStyle = tint(0.45, 1); g.strokeRect(x, top, wide, b.h * 2); g.fillStyle = tint(0.95, 1);
      for (let r = 0; top + 13 + r * 21 < foot; r++) for (let c = 0; c * 15 + 18 < wide; c++) if (chance(seed + i * 60 + r * 7 + c) < 0.42) g.fillRect(x + 9 + c * 15, top + 13 + r * 21, 7, 10);
      x += wide;
    }
  };
  const bird = (g, x, y, k) => {
    g.save(); g.translate(x, y); g.scale(k, k); g.lineWidth = 0.1; g.strokeStyle = tint(1, 1); g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-0.75, 0.12); g.quadraticCurveTo(-0.25, -0.08, -0.02, -0.38); g.quadraticCurveTo(0.2, -0.72, 0.48, -0.42); g.lineTo(0.76, -0.33); g.lineTo(0.5, -0.22); g.quadraticCurveTo(0.5, 0.26, 0.02, 0.28); g.quadraticCurveTo(-0.3, 0.3, -0.75, 0.12); g.stroke();
    g.beginPath(); g.moveTo(-0.22, 0.02); g.quadraticCurveTo(0.08, 0.2, 0.22, -0.08); g.stroke(); disc(g, 0.3, -0.38, 0.06, 1, 1);
    for (const l of [0.02, 0.18]) stroke(g, [[l, 0.28], [l + 0.03, 0.52]], 0.07, 1, 1);
    g.restore();
  };
  const wires = (g, b) => { // a pole, its wires, and a bird on one of them
    const x = b.x + b.w * 0.34, top = b.y + b.h * 0.12, arm = b.w * 0.2;
    stroke(g, [[x, top], [x, b.y + b.h]], 11, 0.5, 1);
    [[0.14, 1], [0.3, 0.7]].forEach(([down, long]) => {
      const y = top + b.h * down; stroke(g, [[x - arm * long, y], [x + arm * long, y]], 7, 0.5, 1);
      for (const s of [-1, 1]) { const from = x + s * arm * long, end = s < 0 ? b.x : b.x + b.w; g.fillStyle = tint(1, 1); g.fillRect(from - 5, y - 17, 10, 14); g.lineWidth = 3.5; g.strokeStyle = tint(0.7, 1); g.beginPath(); g.moveTo(from, y - 14); g.quadraticCurveTo((from + end) / 2, y + b.h * 0.12, end, y - 20); g.stroke(); }
    });
    bird(g, b.x + b.w * 0.74, top + b.h * 0.03, 40);
  };
  const grip = (g, x, y, k, a = 0) => { // the handle of a starter cord
    g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k);
    stroke(g, [[0, -0.2], [0, -5]], 0.06, 0.7, 1); g.fillStyle = tint(0.7, 1); g.fillRect(-0.09, -0.27, 0.18, 0.13);
    g.lineWidth = 0.08; g.strokeStyle = tint(1, 1); rrect(g, -0.6, -0.16, 1.2, 0.34, 0.16); g.stroke();
    for (let i = -2; i < 3; i++) stroke(g, [[i * 0.17, -0.05], [i * 0.17, 0.07]], 0.05, 0.6, 1);
    g.restore();
  };
  const burst = (g, b, x, y, hole, seed, n = 44) => { // lines that all run to one point
    g.fillStyle = tint(0.4, 0.9);
    for (let i = 0; i < n; i++) {
      const a = (i + chance(seed + i) * 0.8) / n * TAU, r = hole * (1 + chance(seed + i + 50) * 0.45), half = 0.008 + chance(seed + i + 99) * 0.02, far = b.w + b.h;
      path(g, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a - half) * far, y + Math.sin(a - half) * far], [x + Math.cos(a + half) * far, y + Math.sin(a + half) * far]], true); g.fill();
    }
  };
  const puff = (g, x, y, r) => { g.lineWidth = 5; g.strokeStyle = tint(0.65, 1); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, cx = x + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.5; g.beginPath(); g.arc(cx, cy, r * 0.42, a - 1.15, a + 1.15); g.stroke(); } };
  const bubble = (g, x, y, rx1, ry1, text, tail) => {
    g.save(); g.beginPath(); g.ellipse(x, y, rx1, ry1, 0, 0, 7); g.moveTo(x, y); g.lineTo(...tail); g.lineTo(x + rx1 * 0.5, y); g.globalCompositeOperation = 'destination-out'; g.fill(); g.restore();
    g.lineWidth = 6; g.strokeStyle = tint(1, 1); g.beginPath(); g.ellipse(x, y, rx1, ry1, 0, 0, 7); g.stroke();
    g.fillStyle = tint(1, 1); g.font = `800 ${ry1 * 1.15}px Onest`; g.textAlign = 'center'; g.fillText(text, x, y + ry1 * 0.06); g.textAlign = 'left';
  };
  const chainsaw = (g, x, y, k, a = 0) => { // from the end of its handle to the tip of its bar about 1.4 times k
    g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
    g.lineWidth = 0.026; g.strokeStyle = tint(0.55, 1); g.beginPath(); g.moveTo(0, -0.06); g.lineTo(0.64, -0.05); g.arc(0.64, 0, 0.05, -Math.PI / 2, Math.PI / 2); g.lineTo(0, 0.06); g.stroke();
    stroke(g, [[0.07, 0], [0.54, 0]], 0.014, 0.4, 0.9);
    g.fillStyle = tint(1, 1);
    for (let i = 0; i < 14; i++) { const t = 0.03 + i * 0.045; path(g, [[t, -0.07], [t + 0.034, -0.07], [t + 0.03, -0.118]], true); g.fill(); path(g, [[t, 0.07], [t + 0.034, 0.07], [t + 0.004, 0.118]], true); g.fill(); }
    for (const r of [-0.9, 0, 0.9]) { const [p, q] = [0.64 + Math.cos(r) * 0.07, Math.sin(r) * 0.07]; path(g, [[p, q - 0.016], [p + Math.cos(r) * 0.045, q + Math.sin(r) * 0.045], [p, q + 0.016]], true); g.fill(); }
    stroke(g, [[-0.46, -0.15], [-0.1, -0.17], [0, -0.1], [0, 0.12], [-0.46, 0.13]], 0.03, 0.95, 1, true);
    g.lineWidth = 0.022; g.strokeStyle = tint(0.7, 1); g.beginPath(); g.arc(-0.2, -0.01, 0.085, 0, 7); g.stroke(); for (let i = 0; i < 5; i++) stroke(g, [[-0.2, -0.01], [-0.2 + Math.cos(i * TAU / 5) * 0.08, -0.01 + Math.sin(i * TAU / 5) * 0.08]], 0.014, 0.7, 1);
    for (let i = 0; i < 3; i++) stroke(g, [[-0.42 + i * 0.04, -0.09], [-0.42 + i * 0.04, 0.08]], 0.018, 0.5, 1);
    g.lineWidth = 0.042; g.strokeStyle = tint(0.75, 1); g.beginPath(); g.moveTo(-0.46, -0.1); g.bezierCurveTo(-0.66, -0.17, -0.71, -0.06, -0.69, 0.05); g.bezierCurveTo(-0.66, 0.17, -0.56, 0.12, -0.46, 0.09); g.stroke();
    stroke(g, [[-0.35, -0.16], [-0.33, -0.31], [-0.1, -0.31], [-0.07, -0.18]], 0.036, 0.75, 1); stroke(g, [[0, -0.13], [0.07, -0.29]], 0.036, 0.75, 1);
    g.restore();
  };
  const linksOf = (g, x0, y0, x1, y1, size) => { // its chain, close up
    const long = Math.hypot(x1 - x0, y1 - y0); g.save(); g.translate(x0, y0); g.rotate(Math.atan2(y1 - y0, x1 - x0));
    for (let i = 0; i * size < long; i++) {
      const x = i * size; g.lineWidth = 6; g.strokeStyle = tint(i % 2 ? 0.95 : 0.5, 1); rrect(g, x + 3, -size * 0.24, size * 1.16, size * 0.48, size * 0.24); g.stroke();
      if (i % 2) stroke(g, [[x + size * 0.2, -size * 0.26], [x + size * 0.22, -size * 0.66], [x + size * 0.74, -size * 0.52], [x + size * 0.62, -size * 0.26]], 6, 1, 1, true);
      disc(g, x + size * 0.22, 0, size * 0.09, 1, 1);
    }
    g.restore();
  };
  const sparks = (g, x, y, from, to, far, seed) => { for (let i = 0; i < 16; i++) { const a = mix(from, to, chance(seed + i)), r = far * (0.18 + chance(seed + i + 30) * 0.6), l = far * (0.1 + chance(seed + i + 60) * 0.18); stroke(g, [[x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l)]], 5, 0.95, 1); } };
  const shake = (g, x, y, r, from, to) => { for (let i = 0; i < 3; i++) { g.lineWidth = 5; g.strokeStyle = tint(0.6, 0.9); g.beginPath(); g.arc(x, y, r + i * 17, from + i * 0.06, to - i * 0.06); g.stroke(); } };
  const cut = (g, x0, y0, x1, y1, wide) => { const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2], long = Math.hypot(x1 - x0, y1 - y0), [nx, ny] = [-(y1 - y0) / long * wide, (x1 - x0) / long * wide]; g.fillStyle = tint(1, 1); g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx + nx, my + ny, x1, y1); g.quadraticCurveTo(mx - nx, my - ny, x0, y0); g.fill(); };

  // a page of it: every panel is [its corners across and down from the top left one, what is in it], in the order they are read
  const sheetOf = (...panels) => ({
    panels: panels.map(([corners]) => corners),
    draw(g, W, H) {
      for (const [corners, draw] of panels) {
        const at = corners.map(([x, y]) => [x * W, y * H]), [xs, ys] = [0, 1].map((i) => at.map((p) => p[i])), x = Math.min(...xs), y = Math.min(...ys);
        g.save(); path(g, at, true); g.clip(); draw(g, { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }); g.restore();
        g.lineJoin = 'miter'; stroke(g, at, 6, 0.75, 1, true);
      }
    },
  });
  const box = (x0, y0, x1, y1, lower = 0, upper = 0) => [[x0, y0 - upper], [x1, y0 + upper], [x1, y1 + lower], [x0, y1 - lower]];
  const middle = (b) => [b.x + b.w / 2, b.y + b.h / 2];
  const night = [box(0.05, 0.04, 0.95, 0.31, 0.012), (g, b) => { moon(g, b.x + b.w * 0.76, b.y + b.h * 0.27, 25); city(g, b, 3); }];
  const COMIC = [
    sheetOf(night,
      [[[0.45, 0.348], [0.95, 0.36], [0.95, 0.645], [0.51, 0.645]], wires],
      [[[0.05, 0.336], [0.42, 0.347], [0.48, 0.645], [0.05, 0.645]], (g, b) => grip(g, b.x + b.w * 0.45, b.y + b.h * 0.62, 92)],
      [box(0.05, 0.68, 0.95, 0.96), (g, b) => { const x = b.x + b.w * 0.36, y = b.y + b.h * 0.6; grip(g, x, y, 118, 0.62); for (let i = 0; i < 6; i++) { const d = 24 + i * 25; stroke(g, [[x + 40 + d, y - 62 - d * 0.18], [x + 40 + d + 74, y - 62 - d * 0.18 - 100]], 5, 0.5, 0.9); } }]),
    sheetOf(
      [box(0.05, 0.04, 0.95, 0.36, 0.03), (g, b) => { const [x, y] = middle(b); burst(g, b, x, y, 86, 7); bubble(g, x, y, 84, 56, '!!', [x - 70, y + 92]); }],
      [box(0.05, 0.40, 0.95, 0.60, 0.012, 0.03), (g, b) => { linksOf(g, b.x - 30, b.y + b.h * 0.72, b.x + b.w + 20, b.y + b.h * 0.62, 78); }],
      [box(0.05, 0.635, 0.95, 0.96, 0, 0.012), (g, b) => { chainsaw(g, b.x + b.w * 0.52, b.y + b.h * 0.6, 272); shake(g, b.x + b.w * 0.36, b.y + b.h * 0.55, 116, 3.7, 4.5); puff(g, b.x + 44, b.y + 48, 33); puff(g, b.x + 104, b.y + 30, 20); }]),
    sheetOf([box(0.05, 0.04, 0.95, 0.96), (g, b) => { const [x, y] = middle(b); burst(g, b, x, y, 215, 40, 60); chainsaw(g, x - 28, y + 40, 330, -0.86); }]),
    sheetOf(
      [box(0.05, 0.04, 0.95, 0.34, -0.05), (g, b) => { linksOf(g, b.x - 20, b.y + b.h * 0.98, b.x + b.w * 0.66, b.y + b.h * 0.42, 70); sparks(g, b.x + b.w * 0.7, b.y + b.h * 0.34, -1.5, 0.9, 170, 11); }],
      [box(0.05, 0.43, 0.95, 0.62, -0.05, -0.05), (g, b) => { for (let i = 0; i < 17; i++) { const y = b.y + (i + 0.5) / 17 * b.h, x = b.x + chance(i) * b.w * 0.5; stroke(g, [[x, y], [x + b.w * (0.35 + chance(i + 9) * 0.5), y - 24]], 4, 0.4, 0.9); } chainsaw(g, b.x + b.w * 0.42, b.y + b.h * 0.56, 200, -0.1); }],
      [box(0.05, 0.65, 0.95, 0.96, 0, -0.05), (g, b) => { for (let i = -5; i < 6; i++) if (i) stroke(g, [[b.x + b.w * 0.1 + i * 26, b.y + b.h], [b.x + b.w * 0.8 + i * 26, b.y]], 4, 0.4, 0.85); cut(g, b.x, b.y + b.h, b.x + b.w * 0.94, b.y + 4, 34); }]),
    { // the page itself is cut in two
      panels: [box(0.05, 0.04, 0.95, 0.36), box(0.05, 0.395, 0.95, 0.96)],
      draw(g, W, H) {
        const whole = sheetOf([box(0.05, 0.04, 0.95, 0.36), night[1]], [box(0.05, 0.395, 0.95, 0.96), (g, b) => { wires(g, b); city(g, b, 30, 0.42); }]);
        for (const s of [-1, 1]) { g.save(); path(g, [[-60, H * 0.86], [W + 60, H * 0.2], [W + 60, s < 0 ? -60 : H + 60], [-60, s < 0 ? -60 : H + 60]], true); g.clip(); g.translate(s * -13, s * 15); whole.draw(g, W, H); g.restore(); }
        cut(g, -20, H * 0.85, W + 20, H * 0.21, 13);
      },
    },
    sheetOf(
      [box(0.05, 0.04, 0.95, 0.40), (g, b) => { moon(g, b.x + b.w * 0.3, b.y + b.h * 0.26, 34); city(g, b, 44, 0.5); }],
      [box(0.05, 0.435, 0.95, 0.96), (g, b) => { const y = b.y + b.h * 0.8; stroke(g, [[b.x, y + 40], [b.x + b.w, y + 40]], 5, 0.5, 1); chainsaw(g, b.x + b.w * 0.52, y, 270); bird(g, b.x + b.w * 0.36, y - 122, 74); bubble(g, b.x + b.w * 0.66, b.y + 74, 66, 40, '…', [b.x + b.w * 0.5, b.y + 128]); }]),
  ];

  const rustBook = leafed({ title: 'The Rust Programming Language', w: 0.96, h: 1.34, thick: 0.26, way: 1, colour: 0.25, needs: () => outline('rust'), cover: rustCover, pages: RUST, marks: { lifetimes: 3 } });

  // the manga: its chain goes on running, round the whole book once that is open. A frame goes from panel to
  // panel in the order they are read, from the right to the left, or to the one you point at. It starts as the outline of the book
  const FRAME = 4 * 44, outline4 = (o) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, y]) => [x * mix(0.5, 1, o), y * 0.5]), corner = outline4(0);
  let reading = 0;
  const manga = leafed({
    title: 'Chainsaw Man', w: 0.92, h: 1.34, thick: 0.15, way: -1, colour: 0.45, cover: sawCover, pages: COMIC, every: 1e9, // it is turned once the last panel has been read
    more: {
      parts: (own) => [[12, () => { part('Chainsaw Man'); near(own + upTo(LONGER * BITS), 0.004, 1, 2.1, 0.2); }], [3, () => { part('Chainsaw Man'); near(own + LONGER * BITS + upTo(FRAME), 0.007, 1, 2.6, 0.25); }]],
      start() { reading = 0; },
      step({ dt, still, t, own, o, spread, moving, since, turn: over, paper }) {
        const w = 0.92, h = 1.34, z = mix(0.075 + 0.03, -0.075, o);
        chain(LONGER, still ? 0 : t * 0.16 + 0.048, mix(w / 2 - 0.05, w * 1.045 + 0.035, o), mix(h / 2 - 0.05, h / 2 + 0.065, o), (i, x, y) => at(own + i, x, y, z));
        // the panels of both pages, the right one's first: x from -1 to 1 across the two, y from the middle
        const all = [0, 1].flatMap((s) => COMIC[spread * 2 + s].panels.map((c) => c.map(([x, y]) => [s ? x - 1 : x, 0.5 - y])));
        const p = pointer(), on = p && Math.abs(p[0]) < w && Math.abs(p[1]) < h / 2 ? all.findIndex((c) => { const q = [p[0] / w, p[1] / (h * 0.92)]; return c.every(([x, y], i) => { const [u, v] = c[(i + 1) % 4]; return (u - x) * (q[1] - y) - (v - y) * (q[0] - x) <= 0; }); }) : -1;
        if (on >= 0) reading = on + 0.01; else if (still || moving || since < 0.6) reading = 0; else reading += dt / 0.95;
        if (reading > all.length + 0.4) { over(); reading = all.length - 0.01; }
        const opens = o < 0.95, to = opens ? outline4(o) : all[Math.min(all.length - 1, Math.floor(reading))];
        corner.forEach((c, i) => c.forEach((v, j) => { c[j] = v + (to[i][j] - v) * (still || opens ? 1 : 1 - Math.exp(-dt * 7)); }));
        const spot = (x, y) => { const s = Math.min(COLS - 1.001, Math.max(0, Math.abs(x) * COLS - 0.5)), i = Math.floor(s), back = x > 0 ? 1 : 0, [x0, z0] = paper(back, i), [x1, z1] = paper(back, i + 1); return [mix(x * w, mix(x0, x1, s - i), o), y * h, mix(0.1, mix(z0, z1, s - i) + 0.02, o)]; };
        for (let i = 0; i < FRAME; i++) { const n = Math.floor(i / 44), k = (i % 44) / 44, a = corner[n], b = corner[(n + 1) % 4]; at(own + LONGER * BITS + i, ...spot(mix(a[0], b[0], k), mix(a[1], b[1], k))); }
        return LONGER * BITS + FRAME;
      },
    },
  });

  /* ------------------------------------------------------------------
     On /shelf/ a line shows its thing (data-shape) for as long as you point at it. Come over to the dust and
     it stays, to be looked at: a click on a book turns its page, one beside it puts it back. A click on a spine
     takes that one down. A phone does the same with taps, and a swipe turns the page as well
     ------------------------------------------------------------------ */
  const leaves = { 'rust-book': rustBook, 'chainsaw-man': manga }, BARE = '#dust, html, body, main', dust = window.Dust, root = document.documentElement;
  const rows = () => [...document.querySelectorAll('.win-doc .shelf > li[data-shape]')];
  const out = () => { const { base, asked } = dust.info(), row = base === '/shelf/' && rows().find((li) => li.dataset.shape.split(' ').includes(asked)); return row ? { name: asked, row } : null; }; // what is off the shelf, and its line
  let back = 0, from = null; // from: where the button or the finger went down, and on what. A strip of dust may have come under it by the click. told: with a mouse, the line that was marked for it: they may have turned a little since, and the runner runs
  document.addEventListener('pointermove', (e) => {
    const it = e.pointerType !== 'touch' && out();
    if (!it) return;
    const here = e.target.matches(BARE) || e.clientX < it.row.getBoundingClientRect().left; // or in the margin, on its way over
    if (here || e.target.closest('[data-shape]')) { clearTimeout(back); back = 0; if (here) dust.visit(it.name); } else back ||= setTimeout(() => { back = 0; if (out()) dust.visit(); }, 240);
  }, { passive: true });
  document.addEventListener('pointerdown', (e) => {
    from = { x: e.clientX, y: e.clientY, on: e.target, touch: e.pointerType === 'touch', told: e.pointerType !== 'touch' && rows().find((li) => li === dust.info().told) };
    const book = from.touch && from.on.matches(BARE) && leaves[out()?.name];
    if (book && dust.under(e.clientX, e.clientY) !== null) from.book = book;
    if (from.book) e.stopPropagation(); // a finger turns its pages, not the whole book
  });
  document.addEventListener('pointerup', (e) => {
    if (!from?.book) return;
    const dx = e.clientX - from.x;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 2 * Math.abs(e.clientY - from.y)) from.book.leaf(-Math.sign(dx) * from.book.way);
    else if (from.book.where(e.clientX, e.clientY).off) return;
    e.stopPropagation(); // further down the page it is in a strip, which any other tap sends away
  });
  document.addEventListener('click', (e) => {
    const { base, scene } = dust.info(), name = out()?.name;
    if (base !== '/shelf/' || !from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5 || root.classList.contains('bare')) return;
    if (!from.on.matches(BARE)) { if (from.touch && name && !from.on.closest('[data-shape]')) dust.visit(); return; }
    const on = dust.under(e.clientX, e.clientY);
    if (!name) {
      const row = scene === base && (from.told || rows().find((li) => li.querySelector('.sh-title')?.textContent.trim() === on));
      if (row) dust.visit(row.dataset.shape.split(' ')[0]);
      if (row && !desk()) e.stopPropagation(); // or the page would go to its line, and the dust out of sight
    } else if (on === null && !from.told) dust.visit();
    else if (leaves[name]) {
      const { by, off } = leaves[name].where(e.clientX, e.clientY);
      if (off && from.touch) dust.visit(); else leaves[name].leaf(by); // on a phone there is so little room beside a book that under() calls all of it the book
      e.stopPropagation(); // the page stays where it is
    }
  });

  // From the list: Tab to a title and its book is there (dust.js), Enter or a click opens it and turns its page, and an arrow turns
  // it that way. Not where there are only fingers: there a tap on the title shows the book, like one anywhere on its line
  function titles() {
    for (const li of rows()) {
      const t = li.querySelector('.sh-title'), name = li.dataset.shape.split(' ').find((s) => leaves[s]), book = leaves[name];
      if (!t || !book || t.tabIndex === 0) continue;
      t.tabIndex = 0;
      t.setAttribute('role', 'button');
      t.setAttribute('aria-description', 'turns its pages in the dust');
      const press = (by) => { if (out()?.name === name) book.leaf(by); else { dust.visit(name); dust.near(t); } };
      t.addEventListener('click', (e) => { e.stopPropagation(); press(1); });
      t.addEventListener('keydown', (e) => {
        const by = { Enter: 1, ' ': 1, ArrowRight: book.way, ArrowLeft: -book.way }[e.key];
        if (!by || e.ctrlKey || e.metaKey || e.altKey) return;
        e.preventDefault();
        press(by);
      });
      // what Enter brought goes back with the focus. dust.js does it only for what Tab brought
      li.addEventListener('focusout', (e) => { if (e.relatedTarget && !li.contains(e.relatedTarget)) setTimeout(() => { if (out()?.row === li && !li.matches(':hover, :focus-within')) dust.visit(); }, 500); });
    }
  }
  if (matchMedia('(any-hover: hover)').matches) { titles(); document.addEventListener('page', titles); }

  return { '/shelf/': shelf, books, 'rust-book': rustBook, 'chainsaw-man': manga };
});
