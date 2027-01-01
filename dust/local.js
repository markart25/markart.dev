// dust/local.js — the Mac Studio on /local-ai/, and what the models on it write. Loaded when it is asked for, like things.js.
//
// Over it are the three jobs of the night, each with the time it starts at, and what the family uses by day: the chat
// and the pictures. One after the other is written again, line by line, a picture in its eight steps. Point at one, or at
// a line about it, and that one is next. `inbox` works the same: a tray of papers, and the five things that happen to one,
// with the numbers they have on the page. `specs` is every point of the exam specifications in the vault, subject by
// subject, read one after the other.

window.Dust.more(({ build, dot, ball, circle, shown, between, fuzz, upTo, part, rnd, tint, ink, rrect, sway, at, send, outline, outlines, lit }) => {
  const TAU = Math.PI * 2, GONE = [0, 60, 0], ROWS = 8, BEADS = 11, TOKENS = 16;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const FIRST = 0.55, EACH = 0.3, REST = 1.6, PACE = 1.5; // when the first line is there, how long each takes, the wait after the last one, and how many of the ways a word makes in a second

  /* ---------- what is written: how wide and high the sheet is, its colour, when it starts, and its lines ---------- */
  const pill = (g, x, y, w, h = 34) => { rrect(g, x, y - h / 2, w, h, h / 2); g.fill(); };
  const say = (g, text, x, y, px, colour, bright, r = 0) => { g.fillStyle = tint(colour, bright, r * 30); g.font = `700 ${px}px "JetBrains Mono"`; g.fillText(text, x, y); }; // r: the line it is on
  const NIGHT = [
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
    { name: 'tech-news', w: 0.6, h: 0.66, colour: 0.75, when: '06:30', draw(g, row) { // an issue as it is: the date in high, narrow letters, the day in short, and a story with its tags. What a part is called is in a column of its own
      row(0, 0.8); pill(g, 80, 80, 260, 26);
      const date = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
      g.save(); g.fillStyle = tint(1, 1.8); g.font = '800 250px Onest'; const thin = Math.min(0.6, 840 / g.measureText(date).width); g.scale(thin, 1); g.fillText(date, 80 / thin, 225); g.restore();
      row(1, 1.3); g.fillRect(80, 365, 840, 15);
      row(2, 0.7); pill(g, 80, 455, 150, 28);
      [560, 480, 530].forEach((long, i) => { row(2 + i, 1.4); g.fillRect(310, 425 + i * 80, 14, 62); pill(g, 360, 456 + i * 80, long, 38); });
      row(5, 0.8); g.fillRect(80, 690, 840, 6); row(5, 0.7); pill(g, 80, 768, 90, 28); row(5, 1.6); pill(g, 310, 768, 540, 54);
      row(6, 0.9); pill(g, 310, 848, 610, 28); pill(g, 310, 906, 430, 28);
      row(7, 1.2); g.lineWidth = 9; [[310, 150], [480, 210], [710, 130]].forEach(([x, long]) => { rrect(g, x, 965, long, 62, 31); g.stroke(); });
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
  const strokes = (g, wide, ...lines) => { g.lineWidth = wide; g.lineCap = g.lineJoin = 'round'; for (const line of lines) { g.beginPath(); line.forEach((p) => g.lineTo(...p)); g.stroke(); } };
  const byHand = (x, y, long, r) => Array.from({ length: Math.floor(long / 7) }, (_, i) => [x + i * 7, y + Math.sin(i * 0.95 + r) * 17 + Math.sin(i * 0.37 + r * 2) * 11]); // a word in joined-up writing
  const PAPERS = [ // the ones on top first, as above. A worksheet, and what comes of it
    { name: 'study', w: 0.6, h: 0.66, colour: 0.1, when: '3', draw(g, row) { // a summary, and three questions with their marks
      row(0, 1.5); pill(g, 90, 125, 560, 78); row(1); pill(g, 90, 245, 810); row(2); pill(g, 90, 325, 690); row(3); pill(g, 90, 405, 430);
      [470, 380, 510].forEach((long, i) => { const r = 4 + i, y = 555 + i * 160; say(g, `${i + 1}`, 90, y, 118, 1, 1.7, r); say(g, `[${i + 2}]`, 745, y, 92, 0.75, 1.4, r); row(r, 1.1); pill(g, 200, y - 28, long, 32); row(r, 0.7); pill(g, 200, y + 32, long - 130, 26); });
    } },
    { name: 'linked', w: 0.6, h: 0.66, colour: 0.4, when: '4', draw(g, row) { // a note of one's own, and the box under it
      row(0, 1.5); pill(g, 90, 125, 430, 78);
      [800, 640, 760, 350].forEach((long, i) => { row(1 + i); pill(g, 90, 250 + i * 85, long); });
      row(5, 1.5); g.lineWidth = 16; rrect(g, 90, 620, 820, 400, 26); g.stroke(); say(g, '› Suggested', 130, 700, 98, 0.95, 1.7, 5);
      row(6, 1.4); pill(g, 150, 825, 660); row(7, 1.4); pill(g, 150, 920, 480);
    } },
    { name: 'counted', w: 0.6, h: 0.66, colour: 0.75, when: '5', draw(g, row) { // a point for each: in a note of one's own, only on a sheet, or nowhere yet
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < 7; c++) {
        const x = 128 + c * 124, y = 122 + r * 122, kind = [0, 1, 0, 2, 0, 1, 2, 0, 0, 2, 1][(r * 7 + c * 3 + (r * c) % 5) % 11];
        row(r, [1.7, 1, 0.6][kind]); g.lineWidth = kind === 1 ? 14 : 9;
        if (kind === 1) { rrect(g, x - 27, y - 35, 54, 70, 8); g.stroke(); } else { g.beginPath(); g.arc(x, y, kind ? 30 : 38, 0, 7); if (kind) g.stroke(); else g.fill(); }
      }
    } },
    { name: 'read', w: 0.72, h: 0.5, colour: 0.95, when: '1', draw(g, row) { // handwriting, a drawing, and what the teacher put under it
      [[90, 110, 210, 0], [345, 110, 160, 0], [90, 215, 130, 1], [265, 215, 250, 1], [90, 320, 290, 2], [90, 425, 180, 3], [315, 425, 120, 3]].forEach(([x, y, long, r]) => { row(r, 1.3); strokes(g, 13, byHand(x, y, long, r + x)); });
      row(4, 1.1); strokes(g, 14, [[610, 380], [900, 380], [900, 120], [610, 380]]); row(5, 1.1); strokes(g, 12, [[855, 380], [855, 335], [900, 335]]);
      row(6, 1.2); strokes(g, 13, byHand(90, 560, 330, 6));
      g.strokeStyle = tint(0.3, 1.9, 7 * 30); strokes(g, 34, [[620, 540], [700, 610], [880, 455]]);
    } },
    { name: 'kept', w: 0.72, h: 0.5, colour: 0.25, when: '2', bare: true, draw(g, row) { // a folder, with the original in it
      row(0, 1.2); strokes(g, 12, [[250, 250], [250, 60], [760, 60], [760, 250]]); row(1, 0.9); pill(g, 320, 130, 370, 28); row(2, 0.9); pill(g, 320, 195, 250, 28);
      row(3, 1.4); strokes(g, 18, [[90, 640], [90, 190], [120, 165], [205, 165]]); strokes(g, 18, [[90, 265], [910, 265], [910, 640], [90, 640]]);
      row(4, 0.45); g.globalAlpha = 1; for (let y = 300; y < 620; y += 26) g.fillRect(110, y, 780, 5);
      say(g, 'Raw/', 330, 455, 175, 1, 1.9, 5);
    } },
  ];

  // The room reaches a little way into the page's outline, for what gets narrower towards the foot. This is that room with
  // no more than `into` pixels of it: its width, its height, and how far its middle is under where the shape goes by itself
  function clear(r, into) {
    const list = window.Desk?.reading && Desk.roomy() && document.querySelector('.doc-toc')?.getBoundingClientRect().top;
    const top = r.y + r.h / 2, foot = Math.max(top - r.h, list ? 1 - (list + into) / innerHeight * 2 : -9);
    return { w: r.w, h: top - foot, lower: r.y - (top + foot) / 2 };
  }

  /* ---------- a thing below, and five sheets over it that are written from there ---------- */
  const W = 0.98, H = 0.47, R = 0.17; // the Mac: 19.7 cm wide and deep, 9.5 cm high. The tray with its papers is as big
  function written(SHEETS, turns, deep, stand) { // turns: the order they are written in. deep: how far down it goes in a wide room. stand: gives the parts of the thing below, for its body
    const n = SHEETS.length, STAND = n, LINE = n + 1, BEAD = LINE + n * ROWS, TOKEN = BEAD + n * BEADS, ALL = TOKEN + TOKENS; // whose body is whose

    // Where they are. In a wide room, as on a phone, the last two stand beside the thing below
    let spots = [], ways = [], laid = null;
    function lay(wide) {
      if (wide === laid) return;
      laid = wide;
      const top = wide ? 0.62 : 0.86, mid = wide ? -0.42 : 0.02, foot = wide ? -0.62 : -1;
      spots = [[-0.7, top, 0], [0, top, -0.1], [0.7, top, 0], [wide ? -1.06 : -0.5, mid, 0.12], [wide ? 1.06 : 0.5, mid, 0.12], [0, foot, 0]];
      ways = SHEETS.map(({ h, when }, i) => {
        const [x, y, z] = spots[i], beside = wide && i > 2, s = Math.sign(x);
        const from = beside ? [s * W / 2, foot + H * 0.6, 0.1] : [s * (i > 2 ? 0.3 : 0.13), foot + H, -0.1], to = beside ? [x - s * 0.36, y - 0.08, z] : [x, y - h / 2 - (when ? 0.17 : 0), z]; // under the time
        return (k) => { const p = mix(from, to, k); if (!beside) p[0] = from[0] + (to[0] - from[0]) * k ** (i > 2 ? 0.8 : 1.6); return p; };
      });
    }
    lay(false);
    const run = { i: turns[0], from: 0, key: '' }; // which one is being written, since when, and what was pointed at

    return {
      make(room) {
        if (room === undefined) return build(stand(0)); // a small copy of it (mini in shapes.js) is the thing below alone
        const sheets = SHEETS.map(({ w, h, colour, draw }) => {
          let pick;
          return () => (pick ||= ink(w, h, (g) => { draw(g, (r, bright = 1.1) => { g.fillStyle = g.strokeStyle = tint(colour, bright, r * 30); }); }, 1000))();
        });
        const times = SHEETS.map(({ when }) => { let pick; return when && (() => (pick ||= ink(0.34, 0.12, (g, w, h) => say(g, when, 173 - when.length * 33, h / 2, 110, 0.9, 1.6), 340))()); });
        return build([
          ...stand(5 + 10 * STAND).map(([many, put]) => [many * 1.05, put]),
          ...SHEETS.flatMap(({ name, w, h, colour, bare, when }, i) => [
            [bare ? 0 : 3.4, () => { // its edge
              const k = rnd() * (w + h), s = rnd() < 0.5 ? -1 : 1, [x, y] = k < w ? [k - w / 2, s * h / 2] : [s * w / 2, k - w - h / 2];
              part(name); dot(x + fuzz() * 0.003, y + fuzz() * 0.003, rnd() < 0.7 ? 0 : -0.02, colour, 1.05, 0.1, 5 + 10 * i);
            }],
            [bare ? 0 : 1.1, () => { part(name); dot(between(-w / 2, w / 2), between(-h / 2, h / 2), -0.012, colour, 0.28, 0.02, 5 + 10 * i); }], // the paper
            [8.6, () => { const [x, y, c, b, mark] = sheets[i](), r = name === 'images' ? upTo(ROWS) : Math.min(ROWS - 1, Math.round(mark / 30)); part(name); dot(x, y, 0.006 + fuzz() * 0.003, c, b * 1.15, 0.1, 5 + 10 * (LINE + i * ROWS + r)); }],
            [when ? when.length * 0.32 : 0, () => { const [x, y, c, b] = times[i](); part(name); dot(x, y - h / 2 - 0.085, 0, c, b, 0.12, 5 + 10 * i); }],
          ]),
          [3, () => { const i = upTo(n * BEADS); part(SHEETS[Math.floor(i / BEADS)].name); dot(...ball(0.0055), 0.45, 0.85, 0.05, 5 + 10 * (BEAD + i)); }],
          [2.2, () => dot(...ball(0.013, 0.3), 1, 2, 0.25, 5 + 10 * (TOKEN + upTo(TOKENS)))],
        ], 0.12);
      },
      turn: sway(0.2, -0.3, 0.2, 0.2),
      reach(room) {
        const { w, h, lower } = clear(room, 36), wide = w > h * 1.15, out = wide ? 1.5 : 1.12, above = wide ? 1.05 : 1.3, below = wide ? deep : 1.2;
        lay(wide);
        const big = Math.min((w - 0.12) / 2 / out, (h - 0.05) / (above + below), 0.86);
        return [out, above + lower / big, below - lower / big, big];
      },
      step(dt, still, t) {
        const names = lit() || [], wants = SHEETS.findIndex(({ name }) => names.length < 3 && names.includes(name)), key = wants < 0 ? '' : SHEETS[wants].name, end = FIRST + ROWS * EACH;
        let q = t - run.from;
        if (key && key !== run.key) { run.i = wants; run.from = t; q = 0; } else if (q < 0 || q > end + REST) { run.i = wants < 0 ? turns[(turns.indexOf(run.i) + 1) % n] : wants; run.from = t; q = 0; }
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
  }

  /* ---------- the Mac ---------- */
  // round it: [x, z], and which way it faces there
  const round = (r = R) => {
    const flat = W - 2 * r, k = rnd() * (4 * flat + TAU * r), side = upTo(4), q = side * TAU / 4;
    const [x, z, u, v] = k < 4 * flat ? [between(-flat / 2, flat / 2), W / 2, 0, 1] : (() => { const a = rnd() * TAU / 4; return [flat / 2 + Math.sin(a) * r, flat / 2 + Math.cos(a) * r, Math.sin(a), Math.cos(a)]; })();
    const c = Math.cos(q), s = Math.sin(q);
    return [x * c + z * s, z * c - x * s, u * c + v * s, v * c - u * s];
  };
  const facing = () => { let p; do p = round(); while (p[2] * 0.31 + p[3] * 0.95 < -0.05); return p; }; // you can't see through it
  function mac(on) {
    const sign = ink(0.3, 0.3, (g, w) => { g.fillStyle = tint(1, 1.9); g.scale(w / 24, w / 24); g.fill(new Path2D(outlines.apple || '')); }, 300);
    return [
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
  }

  /* ---------- the inbox: a tray, and what stands in it: slides, a page, a photo ---------- */
  const RIM = 0.27, DEEP = 0.62; // how high its front is, and how far back it goes
  const STANDING = [[-0.14, 0.62, 0.56, -0.19, 0.05], [0.13, 0.6, 0.5, 0, -0.04], [-0.05, 0.66, 0.42, 0.17, 0.025]]; // x, how wide and high, z, how much it leans
  function tray(on) {
    const name = ink(W, RIM, (g, w, h) => say(g, 'Inbox/', 270, h * 0.52, 150, 1, 1.9));
    const inside = [
      (g) => { strokes(g, 26, [[180, 300], [180, 90]], [[330, 300], [330, 150]], [[480, 300], [480, 40]]); pill(g, 600, 110, 270); pill(g, 600, 190, 180); },
      (g) => { pill(g, 100, 70, 480, 50); pill(g, 100, 160, 800); pill(g, 100, 235, 700); },
      (g) => { strokes(g, 15, byHand(110, 60, 300, 1), byHand(480, 60, 380, 2), byHand(110, 150, 520, 4)); },
    ].map((draw, i) => { let pick; const high = STANDING[i][2] - 0.2; return () => (pick ||= ink(STANDING[i][1], high, (g) => { g.fillStyle = g.strokeStyle = tint(0.2 + i * 0.3, 1.2); draw(g); }))(); });
    const paper = (i, x, y) => { const [mid, , , z, lean] = STANDING[i]; return [mid + x * Math.cos(lean) - y * Math.sin(lean), y + x * Math.sin(lean) + 0.02, z - y * 0.12]; };
    return [
      [9, () => { const [x, y, z] = shown(W, RIM, DEEP, 1); part('inbox'); dot(x, y + RIM / 2, z, 0.6, 1.25, 0.12, on); }],
      [6, () => { part('inbox'); dot(between(-W / 2, W / 2), between(0, RIM), DEEP / 2, 0.5, 0.4, 0.03, on); }],
      [4, () => { part('inbox'); dot(W / 2, between(0, RIM), between(-DEEP / 2, DEEP / 2), 0.5, 0.35, 0.03, on); }],
      [3, () => { const [x, y, c, b] = name(); part('inbox'); dot(x, y + RIM / 2, DEEP / 2 + 0.006, c, b, 0.12, on); }],
      [8, () => { // the edges of the papers, as far as they stick out
        const i = upTo(3), [, w, h] = STANDING[i], k = rnd() * (w + 0.5);
        part('inbox'); dot(...paper(i, ...(k < w ? [k - w / 2, h] : [(rnd() < 0.5 ? -1 : 1) * w / 2, between(RIM * 0.8, h)])), 0.2 + i * 0.3, 1.15, 0.1, on);
      }],
      [7, () => { const i = upTo(3), [x, y, c, b] = inside[i](), [, , h] = STANDING[i]; part('inbox'); dot(...paper(i, x, h - 0.02 - (h - 0.2) / 2 + y), c, b, 0.08, on); }],
    ];
  }

  /* ---------- every point of the specifications in the vault: the subject, and how many it has ---------- */
  const SPECS = [['maths', 'maths', 240], ['physics', 'physics', 195], ['chemistry', 'chemistry', 182], ['biology', 'biology', 176], ['french', 'French', 77], ['computer-science', 'computer science', 66], ['geography', 'geography', 60], ['literature', 'English literature', 38]];
  const FROM = SPECS.map((_, i) => SPECS.slice(0, i).reduce((sum, [, , many]) => sum + many, 0)), POINTS = 1034, CELL = 0.05, TITLE = 2.1, GAP = 1, OF = SPECS.flatMap(([, , many], i) => Array(many).fill(i));
  let grid = [], heads = [], ends = [], size = [2, 2], room = '';
  // so many to a line, in one column of subjects or in two: what makes them biggest in this room
  function set({ w, h }) {
    if (room === (room = `${w.toFixed(2)} ${h.toFixed(2)}`)) return;
    const high = (some, long) => some.reduce((sum, [, , many]) => sum + TITLE + Math.ceil(many / long) + GAP, -GAP);
    let best = null;
    for (const cut of [8, 2, 3]) for (let long = 18; long <= 60; long++) {
      const halves = [SPECS.slice(0, cut), SPECS.slice(cut)].filter((some) => some.length), wide = halves.length * (long + 2) - 2, tall = Math.max(...halves.map((some) => high(some, long))), big = Math.min(w / wide, h / tall);
      if (!best || big > best.big) best = { big, cut, long, wide, tall };
    }
    const { cut, long, wide, tall } = best;
    size = [wide * CELL / 2, tall * CELL / 2];
    grid = []; heads = []; ends = [];
    let y = 0;
    SPECS.forEach(([, , many], i) => {
      if (i === cut) y = 0;
      const left = (i >= cut ? long + 2 : 0) * CELL - size[0], up = size[1] - y * CELL;
      heads.push([left, up - 0.9 * CELL, 0]); ends.push([left + long * CELL, up - 0.9 * CELL, 0]);
      for (let k = 0; k < many; k++) grid.push([left + (k % long + 0.5) * CELL, up - (TITLE + Math.floor(k / long) + 0.5) * CELL, 0]);
      y += TITLE + Math.ceil(many / long) + GAP;
    });
  }
  set({ w: 2, h: 2.6 });
  const reading = { which: -1, from: 0 }, TRAIL = 34; // the subject it goes through, or -1 for all of them, and how many points are up at once
  const specs = {
    make() {
      let k = 0;
      const text = (w, words, right) => { let pick; return () => (pick ||= ink(w, 0.1, (g, W, H) => { if (right) g.textAlign = 'right'; say(g, words, right ? W : 0, H / 2, 68, right ? 0.5 : 0.85, right ? 1.1 : 1.6); }, w * 1000))(); };
      const names = SPECS.map(([, title]) => text(0.9, title)), many = SPECS.map(([, , n]) => text(0.2, `${n}`, true));
      return build([
        [100, () => { const i = k++ % POINTS, s = OF[i], [x, y, z] = ball(CELL * 0.32, 0.2); part(SPECS[s][0]); dot(x, y, z * 0.5, 0.04 + s * 0.13, 1.15, 0.1, 5 + 10 * i); }],
        ...SPECS.flatMap(([name, title], s) => [
          [title.length * 0.24, () => { const [x, y, c, b] = names[s](); part(name); dot(x + 0.45, y, 0, c, b, 0.1, 5 + 10 * (POINTS + s)); }],
          [0.55, () => { const [x, y, c, b] = many[s](); part(name); dot(x - 0.1, y, 0, c, b, 0.1, 5 + 10 * (POINTS + 8 + s)); }],
        ]),
      ], 0.12);
    },
    turn: sway(0.05, -0.1, 0.16, 0.2),
    reach(r) {
      const { w, h, lower } = clear(r, 0), room = { w: w - 0.14, h: h - 0.1 };
      set(room);
      const [across, up] = size, big = Math.min(room.w / 2 / across, room.h / 2 / up, 1.1);
      return [across, up + lower / big, up - lower / big, big];
    },
    step(dt, still, t) { // one point after the other comes up, as it is read
      const names = lit() || [], which = SPECS.findIndex(([name]) => names.length < 3 && names.includes(name)), from = FROM[which] || 0, many = SPECS[which]?.[2] || POINTS;
      if (which !== reading.which || t < reading.from) Object.assign(reading, { which, from: t });
      const now = from + ((t - reading.from) * (which < 0 ? 150 : 75)) % (many + TRAIL * 1.5);
      grid.forEach(([x, y], i) => { const k = (now - i) / TRAIL; at(i, x, y, still || i < from || i >= from + many || k < 0 || k > 1 ? 0 : Math.sin(k * Math.PI) * 0.17); });
      heads.forEach((p, i) => at(POINTS + i, ...p));
      ends.forEach((p, i) => at(POINTS + 8 + i, ...p));
      send(POINTS + 16);
    },
  };

  return {
    '/local-ai/': { ...written(NIGHT, [0, 1, 2, 3, 4], 0.78, mac), needs: () => outline('apple') },
    inbox: written(PAPERS, [3, 4, 0, 1, 2], 0.86, tray),
    specs,
  };
});
