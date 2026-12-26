// dust/local.js — the Mac Studio on /local-ai/, and what the models on it write. Loaded when it is asked for, like things.js.
//
// Over it are the three jobs of the night, each with the time it starts at, and what the family uses by day: the chat
// and the pictures. One after the other is written again, line by line, a picture in its eight steps. Point at one, or at
// a line about it, and that one is next.

window.Dust.more(({ build, dot, ball, circle, between, fuzz, upTo, part, rnd, tint, ink, rrect, sway, at, send, outline, outlines, lit }) => {
  const TAU = Math.PI * 2, GONE = [0, 60, 0], ROWS = 8, BEADS = 11, TOKENS = 16;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const FIRST = 0.55, EACH = 0.3, REST = 1.6, PACE = 1.5; // when the first line is there, how long each takes, the wait after the last one, and how many of the ways a word makes in a second

  /* ---------- what is written: how wide and high the sheet is, its colour, when it starts, and its lines ---------- */
  const pill = (g, x, y, w, h = 34) => { rrect(g, x, y - h / 2, w, h, h / 2); g.fill(); };
  const say = (g, text, x, y, px, colour, bright, r = 0) => { g.fillStyle = tint(colour, bright, r * 30); g.font = `700 ${px}px "JetBrains Mono"`; g.fillText(text, x, y); }; // r: the line it is on
  const SHEETS = [
    { name: 'vault-ai', w: 0.6, h: 0.66, colour: 0.1, when: '03:00', draw(g, row) { // a note: headings, a link to another one, and the folded box with what was changed
      row(0, 1.5); pill(g, 90, 130, 520, 78);
      row(1); pill(g, 90, 270, 800); row(2); pill(g, 90, 370, 640);
      row(3); pill(g, 90, 470, 250); say(g, '[[', 375, 468, 110, 1, 1.7, 3); pill(g, 520, 470, 200); say(g, ']]', 745, 468, 110, 1, 1.7, 3);
      row(4, 1.5); pill(g, 90, 620, 380, 60); row(5); pill(g, 90, 740, 760); row(6); pill(g, 90, 840, 560);
      row(7, 1.5); g.lineWidth = 16; rrect(g, 90, 910, 820, 130, 26); g.stroke(); say(g, '› AI edits', 130, 977, 92, 0.95, 1.7, 7);
    } },
    { name: 'code-review', w: 0.6, h: 0.66, colour: 0.4, when: '04:00', draw(g, row) { // a diff
      [[0, '@@', 300], [1, ' ', 560], [2, '-', 640], [3, '-', 430], [4, '+', 700], [5, '+', 520], [6, '+', 610], [7, ' ', 360]].forEach(([r, sign, long]) => {
        const y = 125 + r * 120, plus = sign === '+';
        if (sign !== ' ') say(g, sign, 80, y - 4, 118, plus ? 1 : 0.4, plus ? 1.8 : 1, r);
        row(r, plus ? 1.6 : sign === '-' ? 0.75 : 0.95); pill(g, 250 + (r % 3) * 30, y, long, 40);
      });
    } },
    { name: 'tech-news', w: 0.6, h: 0.66, colour: 0.75, when: '06:30', draw(g, row) { // the page as it is: its name, the three lines on top in their box, then the stories
      say(g, 'tech.brief', 80, 120, 142, 1, 1.8); row(1); pill(g, 80, 225, 840, 12);
      [560, 640, 470].forEach((long, i) => { row(2 + i, 1.4); if (!i) g.fillRect(80, 300, 24, 250); pill(g, 145, 330 + i * 95, 40, 40); pill(g, 215, 330 + i * 95, long); });
      [[5, 660, 520], [6, 700, 690], [7, 860, 400]].forEach(([r, y, long], i) => { row(r, 1.5); pill(g, 80, 660 + i * 145, [600, 720, 500][i], 50); row(r, 0.8); pill(g, 80, 727 + i * 145, long + 240, 26); });
    } },
    { name: 'chat', w: 0.72, h: 0.5, colour: 0.95, draw(g, row) {
      row(0, 1.5); rrect(g, 470, 70, 450, 150, 60); g.fill(); g.globalCompositeOperation = 'destination-out'; pill(g, 540, 145, 310, 40); g.globalCompositeOperation = 'source-over';
      [560, 600, 480, 590, 540, 380, 200].forEach((long, i) => { row(i + 1, 1.1); pill(g, 90, 290 + i * 57, long, 28); });
    } },
    { name: 'images', w: 0.72, h: 0.5, colour: 0.25, draw(g, row) {
      row(0, 1.7); g.beginPath(); g.arc(730, 200, 78, 0, 7); g.fill();
      row(0, 0.8); g.beginPath(); [[40, 654], [40, 520], [330, 230], [500, 430], [640, 330], [960, 600], [960, 654]].forEach((p) => g.lineTo(...p)); g.fill();
      row(0, 1.8); g.lineWidth = 18; g.lineJoin = 'round'; g.beginPath(); [[40, 520], [330, 230], [500, 430], [640, 330], [960, 600]].forEach((p) => g.lineTo(...p)); g.stroke();
    } },
  ];
  const n = SHEETS.length, MAC = n, LINE = n + 1, BEAD = LINE + n * ROWS, TOKEN = BEAD + n * BEADS, ALL = TOKEN + TOKENS; // whose body is whose

  /* ---------- where they are. In a wide room, as on a phone, the chat and the pictures stand beside the Mac ---------- */
  const W = 0.98, H = 0.47, R = 0.17; // the Mac: 19.7 cm wide and deep, 9.5 cm high
  let spots = [], ways = [], laid = null;
  function lay(wide) {
    if (wide === laid) return;
    laid = wide;
    const top = wide ? 0.62 : 0.86, mid = wide ? -0.42 : 0.02, mac = [0, wide ? -0.62 : -1, 0];
    spots = [[-0.7, top, 0], [0, top, -0.1], [0.7, top, 0], [wide ? -1.06 : -0.5, mid, 0.12], [wide ? 1.06 : 0.5, mid, 0.12], mac];
    ways = SHEETS.map(({ h }, i) => {
      const [x, y, z] = spots[i], beside = wide && i > 2, s = Math.sign(x);
      const from = beside ? [s * W / 2, mac[1] + H * 0.6, 0.1] : [s * (i > 2 ? 0.3 : 0.13), mac[1] + H, -0.1], to = beside ? [x - s * 0.36, y - 0.08, z] : [x, y - h / 2 - (i > 2 ? 0 : 0.17), z]; // under the time
      return (k) => { const p = mix(from, to, k); if (!beside) p[0] = from[0] + (to[0] - from[0]) * k ** (i > 2 ? 0.8 : 1.6); return p; };
    });
  }
  lay(false);
  const run = { i: 0, from: 0, key: '' }; // which one is being written, since when, and what was pointed at

  // round the Mac: [x, z], and which way it faces there
  const round = (r = R) => {
    const flat = W - 2 * r, k = rnd() * (4 * flat + TAU * r), side = upTo(4), q = side * TAU / 4;
    const [x, z, u, v] = k < 4 * flat ? [between(-flat / 2, flat / 2), W / 2, 0, 1] : (() => { const a = rnd() * TAU / 4; return [flat / 2 + Math.sin(a) * r, flat / 2 + Math.cos(a) * r, Math.sin(a), Math.cos(a)]; })();
    const c = Math.cos(q), s = Math.sin(q);
    return [x * c + z * s, z * c - x * s, u * c + v * s, v * c - u * s];
  };
  const facing = () => { let p; do p = round(); while (p[2] * 0.31 + p[3] * 0.95 < -0.05); return p; }; // you can't see through it

  const local = {
    needs: () => outline('apple'),
    make(room) {
      const alone = room === undefined, on = alone ? 0 : 5 + 10 * MAC; // a small copy of it (mini in shapes.js) is the Mac alone
      const sign = ink(0.3, 0.3, (g, w) => { g.fillStyle = tint(1, 1.9); g.scale(w / 24, w / 24); g.fill(new Path2D(outlines.apple || '')); }, 300);
      const mac = [
        [9, () => { const [x, z] = round(); part('mac'); dot(x, H + fuzz() * 0.004, z, 0.65, 1.4, 0.14, on); }],
        [5, () => { const [x, z] = facing(); part('mac'); dot(x, fuzz() * 0.004, z, 0.6, 1.1, 0.1, on); }],
        [10, () => { const [x, z] = facing(); part('mac'); dot(x, between(0, H), z, 0.5, 0.5, 0.03, on); }],
        [9, () => { let x, z; do [x, z] = [between(-W / 2, W / 2), between(-W / 2, W / 2)]; while (Math.hypot(Math.max(0, Math.abs(x) - W / 2 + R), Math.max(0, Math.abs(z) - W / 2 + R)) > R); part('mac'); dot(x, H, z, 0.6, 0.45, 0.03, on); }],
        [4, () => { const [x, y, c, b] = sign(); part('mac'); dot(x, H + 0.008, -y, c, b, 0.12, on); }], // on its lid
        [2.6, () => { // two USB-C ports and the slot for a card in front, and the light that says it is on
          part('mac');
          const k = rnd(), [a, b] = circle(0.011);
          if (k < 0.18) { dot(0.36 + a, 0.075 + b, W / 2 + 0.006, 1, 2.2, 0.25, on); return; }
          const i = k < 0.68 ? upTo(2) : 2, wide = i < 2 ? 0.032 : 0.085, thin = i < 2 ? 0.012 : 0.006, u = rnd() * 2 - 1, up = rnd() < 0.5 ? -1 : 1;
          dot([-0.33, -0.21, -0.03][i] + u * wide, 0.19 + up * thin * Math.sqrt(1 - Math.min(1, Math.max(0, Math.abs(u) - 0.6) / 0.4) ** 2), W / 2 + 0.006, 0.95, 1.5, 0.08, on);
        }],
      ];
      if (alone) return build(mac);
      const sheets = SHEETS.map(({ w, h, colour, draw }) => {
        let pick;
        return () => (pick ||= ink(w, h, (g) => { draw(g, (r, bright = 1.1) => { g.fillStyle = g.strokeStyle = tint(colour, bright, r * 30); }); }, 1000))();
      });
      const times = SHEETS.map(({ when }) => { let pick; return when && (() => (pick ||= ink(0.34, 0.12, (g, w, h) => say(g, when, 8, h / 2, 110, 0.9, 1.6), 340))()); });
      return build([
        ...mac.map(([many, put]) => [many * 1.05, put]),
        ...SHEETS.flatMap(({ name, w, h, colour }, i) => [
          [3.4, () => { // its edge
            const k = rnd() * (w + h), s = rnd() < 0.5 ? -1 : 1, [x, y] = k < w ? [k - w / 2, s * h / 2] : [s * w / 2, k - w - h / 2];
            part(name); dot(x + fuzz() * 0.003, y + fuzz() * 0.003, rnd() < 0.7 ? 0 : -0.02, colour, 1.05, 0.1, 5 + 10 * i);
          }],
          [1.1, () => { part(name); dot(between(-w / 2, w / 2), between(-h / 2, h / 2), -0.012, colour, 0.28, 0.02, 5 + 10 * i); }], // the paper
          [8.6, () => { const [x, y, c, b, mark] = sheets[i](), r = name === 'images' ? upTo(ROWS) : Math.min(ROWS - 1, Math.round(mark / 30)); part(name); dot(x, y, 0.006 + fuzz() * 0.003, c, b * 1.15, 0.1, 5 + 10 * (LINE + i * ROWS + r)); }],
          [times[i] ? 1.6 : 0, () => { const [x, y, c, b] = times[i](); part(name); dot(x, y - h / 2 - 0.085, 0, c, b, 0.12, 5 + 10 * i); }],
        ]),
        [3, () => { const i = upTo(n * BEADS); part(SHEETS[Math.floor(i / BEADS)].name); dot(...ball(0.0055), 0.45, 0.85, 0.05, 5 + 10 * (BEAD + i)); }],
        [2.2, () => dot(...ball(0.013, 0.3), 1, 2, 0.25, 5 + 10 * (TOKEN + upTo(TOKENS)))],
      ], 0.12);
    },
    turn: sway(0.2, -0.3, 0.2, 0.2),
    reach(room) {
      const wide = room.w > room.h * 1.15, out = wide ? 1.5 : 1.12, above = wide ? 1.05 : 1.3, below = wide ? 0.78 : 1.2;
      lay(wide);
      return [out, above, below, Math.min((room.w - 0.12) / 2 / out, (room.h - 0.05) / (above + below), 0.86)];
    },
    step(dt, still, t) {
      const names = lit() || [], wants = SHEETS.findIndex(({ name }) => names.length < 3 && names.includes(name)), key = wants < 0 ? '' : SHEETS[wants].name, end = FIRST + ROWS * EACH;
      let q = t - run.from;
      if (key && key !== run.key) { run.i = wants; run.from = t; q = 0; } else if (q < 0 || q > end + REST) { run.i = wants < 0 ? (run.i + 1) % n : wants; run.from = t; q = 0; }
      run.key = key;
      spots.forEach((p, i) => at(i, ...p));
      for (let i = 0; i < n; i++) for (let r = 0; r < ROWS; r++) at(LINE + i * ROWS + r, ...(still || i !== run.i || q > FIRST + r * EACH ? spots[i] : GONE));
      for (let i = 0; i < n; i++) for (let b = 0; b < BEADS; b++) at(BEAD + i * BEADS + b, ...ways[i]((b + 0.5) / BEADS));
      for (let j = 0; j < TOKENS; j++) { // word after word goes up to it, until the last line is there
        const k = q * PACE - j / TOKENS, round = Math.floor(k), sets = (round + j / TOKENS) / PACE;
        at(TOKEN + j, ...(still || k < 0 || sets > end - 1 / PACE ? GONE : ways[run.i](k - round)));
      }
      send(ALL);
    },
  };

  return { '/local-ai/': local };
});
