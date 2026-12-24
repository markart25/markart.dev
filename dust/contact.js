// dust/contact.js — the contact section: the letter you are writing there, and the front of an envelope.
// Loaded the first time one of them is asked for, like things.js. The names have to be in MORE in shapes.js too.
//
// The letter says what stands in the form. It is made again as you type and comes further out of its envelope
// with every line. Send it and it goes in, the envelope shuts and is off, as your words go to your mail app:
// then the form hears "gone" (home.js).

window.Dust.more(({ N, build, dot, mini, between, fuzz, side, upTo, ink, tint, part, rnd, mul, ry, rz, sway, needs, at, send }) => {
  const clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
  const GONE = 30; // too far away to be seen
  const form = () => document.getElementById('mail-form');

  /* ------------------------------------------------------------------
     Writing. Every letter has dots of its own, so one more moves only the few it needs
     ------------------------------------------------------------------ */
  const PX = 80, pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const kept = (most, get) => { const all = new Map(); return (text, weight) => { const key = weight + text; if (all.size > most) all.clear(); if (!all.has(key)) all.set(key, get(text, `${weight} ${PX}px Onest`)); return all.get(key); }; };
  const wide = kept(6000, (text, font) => { pen.font = font; return pen.measureText(text).width / PX; }); // in ems, like everything here
  const spots = kept(400, (text, font) => { // where its ink is: x, y and how bright, from where it starts. Evenly strewn, or the strokes of small letters would have holes
    pen.font = font;
    const W = (pen.canvas.width = Math.ceil(pen.measureText(text).width + PX)), H = (pen.canvas.height = PX * 2), at = [];
    pen.font = font;
    pen.fillText(text, PX / 2, PX * 1.4);
    const { data: d } = pen.getImageData(0, 0, W, H);
    let l = W, r = 0, t = H, b = 0, inked = 0;
    for (let i = 0; i < W * H; i++) if (d[i * 4 + 3] > 130) { const x = i % W, y = Math.floor(i / W); l = Math.min(l, x); r = Math.max(r, x + 1); t = Math.min(t, y); b = Math.max(b, y + 1); inked++; }
    for (let i = 0; at.length < 6000 && inked && i < 60000; i++) {
      const x = l + (i * 0.7548776662 % 1) * (r - l), y = t + (i * 0.5698402909 % 1) * (b - t), k = (Math.floor(y) * W + Math.floor(x)) * 4;
      if (d[k + 3] > 130) at.push(x / PX - 0.5, 1.4 - y / PX, d[k] + d[k + 1] + d[k + 2] ? 0.1 + (d[k] + d[k + 1] + d[k + 2]) / 600 : 1); // an emoji has colours: its eyes stay dark
    }
    return { area: inked / PX ** 2, at };
  });
  const JOINED = /[\u0590-\u08ff\u0900-\u0e7f\ufb1d-\ufdff\ufe70-\ufeff]/; // scripts whose letters change with the ones beside them: those lines are drawn whole
  const signs = (text) => (JOINED.test(text) ? [text] : window.Intl?.Segmenter ? Array.from(new Intl.Segmenter().segment(text), (s) => s.segment) : [...text]);
  // the letters of one line, from x on, with its foot at height y
  const line = (text, weight, em, x, y) => {
    let n = 0;
    return signs(text).map((sign) => { const from = wide(text.slice(0, n), weight); n += sign.length; return { x: x + from * em, y, em, ink: sign.trim() ? spots(sign, weight) : { area: 0 } }; });
  };
  // a text in lines of at most `room` ems, and where in the text each of them starts
  function broken(text, weight, room) {
    const all = [];
    let from = 0;
    for (const para of text.split('\n')) {
      let now = '', x = 0;
      const next = () => { all.push({ from, text: now }); from += now.length; now = ''; x = 0; };
      const add = (piece) => { if (x && x + wide(piece.trimEnd(), weight) > room) next(); now += piece; x += wide(piece, weight); };
      for (const word of para.match(/\S+\s*|\s+/g) || []) if (wide(word.trimEnd(), weight) > room) signs(word).forEach(add); else add(word);
      next();
      from++;
    }
    return all;
  }
  // puts letters down one after the other, `most` dots in all. What they don't need is for rest()
  function pour(letters, most, put, rest) {
    const area = letters.reduce((sum, l) => sum + l.ink.area * l.em ** 2, 0);
    let thin = N * 1.1, i = -1, n = 0, left = 0;
    while (area * thin > most) thin *= 0.85; // in steps, or every new letter would move all the others
    return () => {
      while (left < 1 && ++i < letters.length) { left = Math.round(letters[i].ink.area * letters[i].em ** 2 * thin); n = 0; }
      if (i >= letters.length) { rest(); return; }
      left--;
      const { x, y, em, ink: { at } } = letters[i], k = n++ * 3 % at.length;
      put(x + at[k] * em, y + at[k + 1] * em, at[k + 2]);
    };
  }

  /* ------------------------------------------------------------------
     The letter. It stands in an envelope that lies back, open. Everything is made of rows from side to side, and
     each row is put in its place anew for every frame. Those of the sheet are cut into pieces as well: the ones
     behind the front of the envelope aren't there
     ------------------------------------------------------------------ */
  const WIDE = 1.02, TALL = 1.06, NOTCH = 0.46, FLAP = 0.6, LEAN = 0.98; // half its width; how deep the front is cut out; how long the flap is; how far it lies back
  const SHEET = { wide: 0.93, tall: 1.4, across: 60, down: 126 }, MOST = 0.86, BEND = 0.14, STEP = SHEET.tall / SHEET.down;
  const SEAL = { size: 0.27, side: 32, at: 0.28 }; // my logo, on the flap, in little squares
  let many = 0;
  const rows = (long, n) => { const first = many; many += n; return { first, n, long }; };
  const FRONT = rows(TALL, 212), VEE = rows(NOTCH, 92), LID = rows(FLAP, 120), LOGO = many, PAPER = LOGO + SEAL.side ** 2, CARET = PAPER + SHEET.across * SHEET.down;
  const notch = (x) => NOTCH * (1 - Math.abs(x) / WIDE), fold = (x) => TALL - (TALL - NOTCH + 0.03) * (1 - Math.abs(x) / WIDE); // where the front begins, and where its lower part does
  const cos = Math.cos(LEAN), sin = Math.sin(LEAN), nth = (k, n) => Math.max(0, Math.min(n - 1, Math.floor(k * n)));
  // a dot of the envelope, h down from its edge
  const sit = ({ first, n, long }, x, h, colour, bright, size, own) => {
    const i = nth(h / long, n), d = h - (i + 0.5) * long / n;
    dot(x, -d * cos, d * sin, colour, bright, size, 8 + 10 * (first + i), own);
  };
  // of the sheet, y down from its upper edge
  const lie = (x, y, colour, bright, size, own) => {
    const i = nth((x / SHEET.wide + 1) / 2, SHEET.across), j = nth(y / SHEET.tall, SHEET.down);
    dot(x - ((i + 0.5) / SHEET.across * 2 - 1) * SHEET.wide, (j + 0.5) * STEP - y, 0.004 + fuzz() * 0.002, colour, bright, size, 5 + 10 * (PAPER + j * SHEET.across + i), own);
  };
  // and of the logo. Its squares are part of the envelope's edges until the flap comes down
  const inLogo = (i) => ((i + 0.5) / SEAL.side - 0.5) * SEAL.size;
  const seal = ([x, y, colour, bright]) => { const i = nth(x / SEAL.size + 0.5, SEAL.side), j = nth(0.5 - y / SEAL.size, SEAL.side); dot(x - inLogo(i), y + inLogo(j), 0, colour, bright * 1.5, 0.22, 8 + 10 * (LOGO + j * SEAL.side + i)); };
  const SPOTS = Array.from({ length: SEAL.side ** 2 }, (_, i) => {
    const k = i * 0.618034 % 1 * 2 * (TALL + WIDE), edge = k < TALL ? [-WIDE, k] : k < TALL + 2 * WIDE ? [k - TALL - WIDE, TALL] : [WIDE, k - TALL - 2 * WIDE];
    return [...edge, inLogo(i % SEAL.side), SEAL.at + inLogo(Math.floor(i / SEAL.side))];
  });

  // what is on the sheet: the subject and, as big as they fit, the lines of the message
  const SIZES = [0.135, 0.112, 0.093, 0.077, 0.064, 0.053, 0.044, 0.037], LEAD = 1.36, MARGIN = 0.09, LEFT = MARGIN - SHEET.wide, ROOM = -2 * LEFT;
  let sheet = { out: 0.5, fields: {} };
  const lineAt = (lines, at) => Math.max(0, lines.findIndex((l, i) => !(lines[i + 1]?.from <= at)));
  function lay() {
    const { subject, body } = form()?.elements || {}, given = subject?.value.trim(), say = body?.value || '', [first, more] = broken(given || 'hi mark', 800, ROOM / 0.045);
    const title = more ? `${first.text.slice(0, -2)}…` : first.text, big = Math.min(0.125, ROOM / wide(title, 800)), top = MARGIN + big * 1.35;
    let em, all;
    for (em of SIZES) { all = broken(say, 700, ROOM / em); if (top + all.length * em * LEAD + 0.04 <= MOST) break; }
    const fit = Math.max(1, Math.floor((MOST - top - 0.04) / (em * LEAD))), skip = Math.max(0, Math.min(lineAt(all, body?.selectionEnd ?? 0) - fit + 1, all.length - fit)); // too much for one sheet: the lines before the cursor
    const lines = all.slice(skip, skip + fit), foot = (i) => top + (i + 0.8) * em * LEAD;
    sheet = {
      given, out: Math.max(0.5, top + lines.length * em * LEAD + 0.04),
      title: line(title, 800, big, LEFT, -MARGIN - big * 0.8), say: lines.flatMap((l, i) => line(l.text, 700, em, LEFT, -foot(i))),
      fields: { subject: { em: big, lines: [{ from: 0, text: subject?.value || '' }], foot: () => MARGIN + big * 0.8, weight: 800 }, body: { em, lines, foot, weight: 700 } },
    };
  }
  // where the text cursor stands on it
  function cursor() {
    const field = document.activeElement, on = field?.form && field.form === form() && sheet.fields[field.name];
    if (!on) return null;
    const i = lineAt(on.lines, field.selectionEnd), l = on.lines[i];
    return JOINED.test(l.text) ? null : { name: field.name, x: Math.min(LEFT + wide(l.text.slice(0, Math.max(0, field.selectionEnd - l.from)), on.weight) * on.em + 0.008, 0.02 - LEFT), y: on.foot(i) - on.em * 0.33 };
  }

  let risen = 0.5, due = false, sent = 0, off = false, came = 0, last = -9; // how far the sheet is out; it is to go; when it went; it has gone; since when it is here; when it was last seen
  const swing = sway(0.02, -0.05, 0.17, 0.3), SPEED = 1.5; // how fast the sheet goes in. Faster, and its pieces would leap ahead (group 5)
  const outAt = (s) => (s < 0 ? risen : Math.max(-NOTCH - 0.06, risen - SPEED * (s - (1 - Math.exp(-10 * s)) / 10)));
  const times = () => { const shuts = (risen + 0.06) / SPEED + 0.1; return { shuts, flies: shuts + 0.8, gone: shuts + 1.45 }; };
  const turned = (s) => { const k = clamp((s - times().flies) / 0.65); return { k, small: mix(1, 0.2, k ** 1.5), m: mul(mul(rz(0.3 * k), ry(-0.6 * k)), swing(sent + s)) }; };
  // where everything is, `s` seconds after it was sent. First how far all of it has gone to the side, then how high and how near the rows
  // are: those of the sheet from the lowest to its upper edge, those of the envelope. And then the squares of the logo
  function pose(s) {
    const { shuts, flies } = times(), p = new Float32Array(1 + 2 * (SHEET.down + 1 + LOGO) + 3 * SPOTS.length), out = outAt(s);
    const lifts = ease((s - shuts) / 0.6), a = ease((s - shuts) / 0.5) * Math.PI, over = ease(a / Math.PI * 2 - 1), lean = LEAN * (1 - lifts), c = Math.cos(lean), q = Math.sin(lean);
    let n = 1, y0 = mix((TALL * cos - risen) / 2, TALL / 2, lifts) - 0.05 * Math.sin(Math.PI * clamp((s - flies + 0.2) / 0.4)), z0 = mix(-0.38, 0, lifts);
    if (s > flies) { // away, up to the right, where the note says that your mail app is opening
      const { k, small, m } = turned(s), x = 2.6 * k ** 2.4 / small, y = 1.5 * k ** 1.5 / small;
      p[0] = m[0] * x + m[1] * y; y0 += m[3] * x + m[4] * y; z0 += m[6] * x + m[7] * y;
    }
    const put = (y, z) => { p[n++] = y0 + y; p[n++] = z0 + z; }, on = (h, e) => put(e * q - h * c, h * q + e * c); // on: h down the envelope, e in front of it
    const each = ({ n: all, long }, to) => { for (let i = 0; i < all; i++) to((i + 0.5) * long / all, i); };
    let y = -BEND * c, z = BEND * q;
    for (let j = SHEET.down - 0.5, was = -BEND; j > -1; j--) { // along the envelope, round a bend and up
      const d = out - Math.max(0, j) * STEP;
      if (d <= -BEND) { put(d * c, -d * q); continue; }
      const tip = mix(lean, 0.06, ease((d + BEND) / (2 * BEND)));
      y += Math.cos(tip) * (d - was); z -= Math.sin(tip) * (d - was); was = d;
      put(y, z);
    }
    const up = p[n - 2] - y0, near = p[n - 1] - z0;
    each(FRONT, (h) => on(h, 0.012));
    each(VEE, (h) => on(h * mix(1, FLAP / NOTCH, over), 0.014 + 0.02 * over)); // under the flap it becomes its edge
    each(LID, (h, i) => { // the flap is behind the sheet: its rows are on the sheet's upper edge until that has gone by. The lowest are wider than the sheet
      const free = i && h < 0.055 ? 1 : mix(ease((h * c - up) / 0.33 + 0.5), 1, ease(a * 2));
      put(mix(up, h * (Math.cos(a) * c + Math.sin(a) * q) + 0.03 * over * q, free), mix(near, h * (Math.sin(a) * c - Math.cos(a) * q) + 0.03 * over * c, free));
    });
    SPOTS.forEach(([x, h, tx, th], i) => { const k = ease((s - shuts - 0.06 - i * 0.7549 % 1 * 0.1) / 0.3); p[n++] = p[0] + mix(x, tx, k); on(mix(h, th, k), mix(0.012, 0.055, k)); });
    return p;
  }
  // The dots hang on springs. This is where a place has to be for them to be right on it in this frame, from where it was in
  // the last two and how long those took. `ahead` in dust.js is for even frames: on a slow computer the flap had waves with it
  let trail = null;
  function led(p, dt) {
    const [a, b, h] = trail || [p, p, dt];
    trail = [b, p, dt];
    return p.map((v, i) => { const was = (b[i] - a[i]) / h, now = (v - b[i]) / dt, by = ((now - was) / dt + was * 10.2) / 34; return b[i] + (i > 2 * SHEET.down + 2 ? by : Math.max(-0.48, Math.min(0.48, by))); }); // the sheet's pieces not so far that they would leap (group 5)
  }
  const tell = () => form()?.dispatchEvent(new Event('gone'));

  const letter = {
    needs: () => document.fonts.load('700 80px Onest', `mark ${[...(form()?.elements || [])].map((e) => e.value).join(' ')}`).catch(() => {}),
    make() {
      lay();
      const { out, title, say, given } = sheet, all = N * 0.9;
      const paper = () => { part('letter-text'); const x = between(-1, 1) * SHEET.wide; lie(x, rnd() * (out + notch(x)), 0.75, 0.13, 0.02, -1.1); };
      const write = (name, bright) => (x, y, k) => { part(name); lie(x, -y, 0.88 + x * 0.12, bright * k, 0.1); };
      const edge = (x, h, bright = 1.35) => sit(FRONT, x, h, 0.7, bright, 0.12);
      const logo = ink(SEAL.size, SEAL.size, (g, W) => { g.scale(W / 27, W / 27); g.translate(-2.5, -3); document.querySelectorAll('.bar-logo path').forEach((p, i) => { g.fillStyle = tint(0.7 + i * 0.15, 0.5 + i * 0.25); g.fill(new Path2D(p.getAttribute('d'))); }); }, 270); // its three tones
      return build([
        [30, pour(say, all * 0.3, write('letter-text', 1.5), paper)],
        [6, pour(title, all * 0.06, write('letter-subject', given ? 1.6 : 0.5), paper)],
        [11, paper],
        [3.5, () => { part('letter-text'); lie(side() * SHEET.wide, rnd() * (out + 0.04), 0.95, 1.15, 0.08); }], // its upper edge is the flap, see pose
        [15, () => { part('letter-envelope'); const x = between(-1, 1) * WIDE, h = between(notch(x), TALL), low = h > fold(x); sit(FRONT, x, h, low ? 0.45 : 0.25, low ? 0.3 : 0.26, 0.04, low ? -1.3 : -1.28); }],
        [13, () => { // its edges, and the seam of the lower part
          part('letter-envelope');
          const k = rnd(), x = between(-1, 1) * WIDE;
          if (k < 0.02) edge(side() * between(SHEET.wide, WIDE), 0); else if (k < 0.34) edge(x, TALL - Math.abs(fuzz()) * 0.004); else if (k < 0.6) edge(side() * (WIDE - Math.abs(fuzz()) * 0.004), rnd() * TALL); else edge(x, fold(x) + fuzz() * 0.004, 1);
        }],
        [5, () => { part('letter-envelope'); const x = between(-1, 1) * WIDE; sit(VEE, x, notch(x) + fuzz() * 0.003, 0.95, 1.5, 0.14); }],
        [9, () => { part('letter-envelope'); const k = rnd(), x = between(-1, 1), h = FLAP * (1 - Math.abs(x)); if (k < 0.4) sit(LID, x * WIDE, Math.max(0.006, h), 0.85, 1.1, 0.1); else if (k < 0.65) sit(LID, x * SHEET.wide, 0, 0.85, 1.1, 0.1); else sit(LID, x * WIDE, Math.max(0.006, rnd() * h), 0.5, 0.35, 0.05, -1.35); }],
        [4.5, () => { part('letter-envelope'); seal(logo()); }],
        ...['subject', 'body'].map((name, i) => [0.6, () => dot(fuzz() * 0.004, between(-0.55, 0.45) * sheet.fields[name].em, 0.01, 1, 1.9, 0.12, 5 + 10 * (CARET + i))]),
      ], 0.1, true);
    },
    step(dt, still, t) {
      if (t - last > 0.3) { came = t; sent = 0; off = false; } // it wasn't on screen
      if (!sent || t - last > dt * 1.5) trail = null;
      last = t;
      if (due && (still || t - came > 1.1)) { due = off = false; sent = t || 1e-6; if (still) setTimeout(() => { if (sent) { sent = 0; tell(); } }, 1800); } // not before it has formed
      const ready = form()?.querySelector('[type="submit"]')?.matches(':hover, :focus-visible, .is-on'); // it is about to go, and dips a little
      if (!sent) risen += (sheet.out - (ready ? 0.07 : 0) - risen) * (still ? 1 : 1 - Math.exp(-dt * 8));
      const { shuts, gone } = times(), s = !sent ? -1 : still ? shuts + 0.58 : t - sent, p = s < 0 || still ? pose(s) : led(pose(s), dt), out = outAt(s), row = (j) => 1 + 2 * (SHEET.down - 1 - j);
      for (let j = 0, i = PAPER; j < SHEET.down; j++) {
        const h = (j + 0.5) * STEP - out, n = row(j); // h: how deep in the envelope
        for (let c = 0; c < SHEET.across; c++, i++) { const x = ((c + 0.5) / SHEET.across * 2 - 1) * SHEET.wide; at(i, h < 0 || h < notch(x) ? x : GONE, p[n], p[n + 1]); }
      }
      let n = 1 + 2 * (SHEET.down + 1);
      for (let i = 0; i < LOGO; i++) at(i, p[0], p[n++], p[n++]);
      for (let i = LOGO; i < PAPER; i++) at(i, p[n++], p[n++], p[n++]);
      const c = !sent && cursor(), k = c && c.y / STEP - 0.5, j = Math.floor(k), high = (e) => mix(p[row(j) + e], p[row(j + 1) + e], k - j);
      ['subject', 'body'].forEach((name, i) => (c?.name === name ? at(CARET + i, c.x, high(0), high(1) + 0.01) : at(CARET + i, GONE, 0, 0)));
      send(CARET + 2);
      if (s > gone && !off) { off = true; tell(); }
    },
    turn() { if (!sent) return swing(last); const { m, small } = turned(last - sent); return m.map((v) => v * small); },
    reach: [1.1, 0.74, 0.74],
    push: 0.12,
  };
  // Made again as you type, one after the other: the first has to be there before the next, or fast typing would keep it away
  let busy = false, changed = false;
  async function rewrite() {
    changed = true;
    if (busy) return;
    busy = true;
    while (changed) {
      await letter.needs();
      for (let now; (now = window.Dust.info()).asked === 'letter' && now.scene !== 'letter';) await new Promise((go) => setTimeout(go, 50));
      changed = false;
      await window.Dust.remake('letter', {});
    }
    busy = false;
  }
  for (const ev of ['focusin', 'input', 'change']) document.addEventListener(ev, ({ target: el }) => {
    if (!el.name || !el.form || el.form !== form()) return;
    due = false; sent = 0;
    if (ev === (document.documentElement.classList.contains('desk') ? 'input' : 'change')) rewrite(); // on a phone the keys cover it: once you are done with a line
  });
  document.addEventListener('submit', (e) => { if (e.target === form()) { due = true; window.Dust.settle(); } });

  /* ------------------------------------------------------------------
     The front of an envelope: my address, and a stamp with the wallpaper on it
     ------------------------------------------------------------------ */
  const envelope = {
    needs: () => needs('/wallpapers/'),
    make() {
      const to = (form()?.getAttribute('action') || 'mailto:mark@artyukhov.co.uk').slice(7), picture = window.DustShapes.ready('/wallpapers/') && mini('/wallpapers/');
      const bulge = (x, y) => 0.05 * (1 - (x / WIDE) ** 2) * (1 - (y / TALL * 2) ** 2), W = WIDE, H = TALL / 2, BAND = 0.05, S = { x: 0.74, y: 0.29, w: 0.2, h: 0.125 };
      const left = -0.74, em = Math.min(0.13, 1.45 / wide(to, 700));
      const write = (x, y) => dot(x, y, bulge(x, y) + 0.012 + fuzz() * 0.003, 0.75 + x * 0.25, 1.5, 0.14);
      const face = () => { const x = between(-1, 1) * W, y = between(-1, 1) * H; if (Math.abs(x - S.x) > S.w + 0.03 || Math.abs(y - S.y) > S.h + 0.03) dot(x, y, bulge(x, y), 0.3, 0.2, 0.03, 0, -1.2); };
      const rim = (z, d = 0) => { const k = rnd() * (W + H), s = side(); return k < W ? [between(-1, 1) * W, s * (H - d), z] : [s * (W - d), between(-1, 1) * H, z]; };
      return build([
        [30, pour([...line('mark', 800, 0.2, left, -0.02), ...line(to, 700, em, left, -0.02 - em * 1.75)], N * 0.27, write, face)],
        [18, face],
        [12, () => { const p = rim(side() * 0.014); dot(...p, 0.8, 1.35, 0.12); }],
        [4, () => dot(...rim(between(-1, 1) * 0.014), 0.5, 0.8, 0.05)],
        [15, () => { // stripes round the edge, as on air mail
          const across = rnd() * (W + H) < W, d = rnd() * BAND, s = side(), k = between(-1, 1), x = across ? k * (W - d) : s * (W - 0.012 - d), y = across ? s * (H - 0.012 - d) : k * (H - d), i = Math.floor(((across ? x - d * 0.9 * s : y + d * 0.9 * s) + 4) / 0.085);
          if (i % 2) face(); else dot(x, y, bulge(x, y) + 0.004, i % 4 ? 1 : 0.12, 1.15, 0.1);
        }],
        [picture ? 17 : 0, () => { let p; do p = picture(); while (!(p[7] >= 0)); dot(S.x + p[0] / 1.05 * S.w, S.y + p[1] / 0.655 * S.h, bulge(S.x, S.y) + 0.02 + p[2] * 0.04, 0, p[4] * 0.9, 0.02, 0, p[7]); }],
        [4, () => { // its teeth
          const w = S.w + 0.022, h = S.h + 0.022, k = rnd() * (w + h), s = side(), [x, y] = k < w ? [between(-1, 1) * w, s * h] : [s * w, between(-1, 1) * h], a = (k < w ? x : y) * Math.PI / 0.0215;
          const d = Math.abs(Math.sin(a)) * 0.012; dot(S.x + x - (k < w ? 0 : s * d), S.y + y - (k < w ? s * d : 0), bulge(S.x, S.y) + 0.014, 0.95, 1.1, 0.06);
        }],
      ], 0.1);
    },
    turn: sway(0.05, -0.16, 0.32, 0.32),
    reach: [1.08, 0.64, 0.64],
  };
  document.addEventListener('wallpaper-change', () => needs('/wallpapers/').then(() => window.Dust.remake('envelope', {}), () => {}));

  return { letter, envelope };
});
