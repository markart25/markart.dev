// dust/curses.js — the two programs that draw with curses: mste's screen and vibe's clock. Loaded the first time
// one of them is asked for, like things.js.
//
// On its own page each shows what goes on there. Desk.mste is the editor you type in (demos/mste.js), Desk.vibe is
// what vibe does with the command you put together (demos/vibe-builder.js). Anywhere else mste has a piece of
// blackjack-rust open, as in projects/thumbs/mste.webp, and vibe has just been told 2h.

window.Dust.more(({ N, build, dot, box, add, tint, circle, between, fuzz, upTo, rnd, part, group, rz, sway, at, send, seen, spot, sight, letGo }) => {
  const TAU = Math.PI * 2, { Desk = {} } = window;
  // how far down it is out of the window: clumps of dots that aren't needed wait there, and further off while the shape is tipped over
  const gone = () => { const { offset, size } = spot(); return (seen()?.[4] ?? 1) < 0.94 ? -30 : -(1.15 + offset[1]) / size - 0.35; };
  // what a shape shows is something else now: it is made again, one time after the other however fast that goes
  const redraws = (name) => {
    let busy = false;
    return () => {
      if (busy || window.Dust.info().asked !== name) return;
      busy = true;
      window.Dust.remake(name, {}).finally(() => { busy = false; window.Dust.settle(); });
    };
  };

  // A sheet that is written on again and again, w wide and h high. A dot whose place is still inked stays there and the others
  // go to the nearest new ones, where ink() in shapes.js would send them anywhere. Gives a function that takes what draws on
  // it and how many dots there are for it (0: any number, for a small copy), and gives back what places the next one: null
  // if it isn't needed, as there is so little ink
  function sheet(w, h) {
    const W = 1000, H = Math.round(W * h / w), g = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d', { willReadFrequently: true });
    const NONE = W * H, SIDE = 25, block = (i) => Math.floor(i / W / SIDE) * W / SIDE + Math.floor(i % W / SIDE), lists = () => Array.from({ length: Math.ceil(H / SIDE) * W / SIDE }, () => []);
    let on = new Uint8Array(NONE + 1), spots = [], turn = 0; // on: the pixels that are inked. spots: which of them each dot is at
    return (draw, many) => {
      g.clearRect(0, 0, W, H);
      g.textBaseline = 'middle';
      draw(g, W, H);
      const { data } = g.getImageData(0, 0, W, H), was = on, inked = [], fresh = [];
      on = new Uint8Array(NONE + 1);
      for (let i = 0; i < NONE; i++) if (data[i * 4 + 3] > 130) { on[i] = 1; inked.push(i); if (!was[i]) fresh.push(i); }
      const any = () => inked[Math.floor(Math.random() * inked.length)], strong = Math.max(1, Math.min(1.7, inked.length / many / 0.6)); // a full sheet is as bright as any other
      if (!many) return () => place(inked[upTo(inked.length)], 1);
      const now = (spots = spots.length === many ? spots.slice() : new Uint32Array(many).fill(NONE)), stays = now.map((i) => on[i]);
      const all = Math.min(many, inked.length * 3), need = Math.round(all * fresh.length / inked.length), want = lists(), have = lists(), left = [], idle = [];
      let kept = stays.reduce((sum, k) => sum + k, 0);
      for (let n = 0; n < many && kept > all - need; n++) { turn = (turn + 7919) % many; if (stays[turn]) { stays[turn] = 0; kept--; } } // a few from everywhere, other ones each time, so that no letter is fainter than the rest
      for (let k = 0; k < need; k++) { const i = fresh[Math.floor((k + Math.random()) * fresh.length / need)]; want[block(i)].push(i); }
      now.forEach((i, j) => { if (!stays[j]) (i === NONE ? idle : have[block(i)]).push(j); });
      have.forEach((list, b) => { for (const j of list) if (want[b].length) now[j] = want[b].pop(); else left.push(j); });
      const open = want.flat();
      for (let k = all - need - kept; k > 0; k--) open.push(any());
      const n = Math.min(left.length, open.length), a = left.length / n, b = open.length / n;
      for (let k = 0; k < n; k++) { const l = Math.floor(k * a), o = Math.floor(k * b); now[left[l]] = open[o]; left[l] = open[o] = -1; } // both are in the order of the lines
      const still = idle.concat(left.filter((j) => j >= 0)), rest = open.filter((i) => i >= 0);
      still.forEach((j, k) => { now[j] = rest[k] ?? NONE; });
      let next = 0;
      return () => { const i = now[next++ % many]; return i === NONE ? null : place(i, strong); };
      function place(i, k) { return [((i % W) + rnd()) / W * w - w / 2, h / 2 - (Math.floor(i / W) + rnd()) / H * h, data[i * 4] / 255, data[i * 4 + 1] / 255 * k]; }
    };
  }

  /* ------------------------------------------------------------------
     mste: title, numbered lines, status, help bar (draw() in mste.py)
     ------------------------------------------------------------------ */
  const KEYS = '^S Save  ^X Quit  ^Z Undo  ^Y Redo  ^A SelAll  ^K Cut  ^U Paste  ^W Search  ^G Help';
  const WIDE = 1.74, TALL = 1.15, FRONT = 0.06;
  const MAIN = [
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
  const elsewhere = { cols: 63, title: ` mste 0.4.0 ${' '.repeat(16)}File: src/main.rs`, rows: MAIN.map((text, i) => ({ n: `${i + 129} `, text, now: i === 13 })), status: 'Ln 142, Col 11', cursor: [14, 14] };
  const screen = () => Desk.mste?.screen || elsewhere;
  // which part of it is at a line and a column. x: how far across, 0 to 1, as the help bar has smaller letters
  const partAt = ({ rows, hit, lines }, y, col, x) => {
    if (lines) return 'page';
    if (y <= 0) return 'title';
    if (y > rows.length + 1) return `key-${KEYS[Math.max(0, KEYS.lastIndexOf('^', x * (KEYS.length + 1))) + 1].toLowerCase()}`;
    if (y > rows.length) return 'status';
    if (hit && hit[0] === y && col >= hit[1] && col < hit[2]) return 'hit';
    const row = rows[y - 1] || rows[0];
    return col < row.n.length ? (rows[y - 1]?.now ? 'current' : 'gutter') : 'text';
  };
  const redraw = redraws('/mste/'), glass = sheet(WIDE, TALL);
  let drawn = {}, since = 0, stood = ''; // since: how long the cursor has stood where it is
  const mste = {
    make(room) {
      const s = screen(), { title = 0.95, status = 0.95, gutter = 0.2, current = 1, select = 0.7 } = Desk.mste?.tones || {}; // from the config on its page. null: no colour of its own
      const { cols, rows, lines } = s, high = rows.length + 3, mini = room === undefined;
      if (!mini) drawn = { screen: s, tones: Desk.mste?.tones };
      const p = (mini ? sheet(WIDE, TALL) : glass)((g, W, H) => {
        const row = H / high, cell = W / cols, small = W / (KEYS.length + 1);
        const say = (text, x, y, colour, bright, weight = 700, step = cell) => { // letter by letter: each stands in its cell, whatever font it had to come from
          g.fillStyle = tint(colour, bright);
          g.font = `${weight} ${step / 0.6}px "JetBrains Mono"`;
          [...text].forEach((c, i) => { if (c !== ' ') g.fillText(c, x + i * step, (y + 0.54) * row); });
        };
        const shade = (x, y, w, colour, bright) => { g.fillStyle = tint(colour, bright); for (let i = Math.ceil(x); i < x + w; i += 3) g.fillRect(i, y * row + 2, 1, row - 4); }; // faint, with the words bright on it: as holes they fill up with glow
        const bar = (text, y, colour) => { if (colour !== null) shade(0, y, W, colour, 0.14); say(text, 0, y, (colour ?? 0.45) + 0.05, 1, 800); };
        if (lines) { lines.forEach((text, y) => say(text, 0, y, 0.5, 0.95)); return; }
        bar(s.title, 0, title);
        rows.forEach((r, i) => {
          if (!r) return;
          const x = r.n.length * cell, chars = [...r.text];
          say(r.n, 0, i + 1, (r.now ? current : gutter) ?? 0.2, r.now ? 1 : 0.45);
          if (r.sel) shade(x + r.sel[0] * cell, i + 1, (r.sel[1] - r.sel[0]) * cell, select ?? 0.4, 0.3);
          say(chars.map((c, k) => (r.sel && k >= r.sel[0] && k < r.sel[1] ? ' ' : c)).join(''), x, i + 1, 0.5, 0.95);
          if (r.sel) say(chars.map((c, k) => (k >= r.sel[0] && k < r.sel[1] ? c : ' ')).join(''), x, i + 1, (select ?? 0.4) + 0.1, 1, 800);
        });
        bar(s.status, high - 2, status);
        KEYS.split('  ').forEach((k) => { const x = KEYS.indexOf(k) * small; say(k.slice(0, 2), x, high - 1, 1, 1, 800, small); say(k.slice(3), x + 3 * small, high - 1, 0.5, 0.95, 700, small); });
      }, mini ? 0 : Math.round(N * 0.87 * 79 / 99));
      const [y0, x0] = s.cursor || [99, 0], put = mini ? [((x0 + 0.5) / cols - 0.5) * WIDE, (0.5 - (y0 + 0.5) / high) * TALL, 0] : [0, 0, 0];
      const back = () => dot(between(-0.94, 0.94), between(-0.64, 0.64), -0.12, 0.1, 0.2);
      const shape = build([
        [79, () => {
          const it = p();
          if (!it) { back(); return; }
          const [x, y, colour, bright] = it, u = x / WIDE + 0.5;
          part(partAt(s, Math.floor((0.5 - y / TALL) * high), Math.floor(u * cols), u));
          dot(x, y, FRONT + fuzz() * 0.01, colour, bright * 1.25, 0.1);
        }],
        [2, () => { part('cursor'); dot(...add([between(-0.48, 0.48) * WIDE / cols, between(-0.43, 0.43) * TALL / high, FRONT + 0.015], put), 1, 1.3, 0.12, mini ? 0 : 5); }],
        [13, () => dot(...add(box(1.9, 1.29, 0.12, 0.8), [0, 0, -0.06]), 0.6, 0.75, 0.1)],
        [5, back],
      ], undefined, true);
      group(shape, 'found', ['hit']); // for the lines about the search. A click on it is for the editor, and not for them
      return shape;
    },
    step(dt, still) {
      const s = screen(), { cursor, cols, rows } = s;
      if (s !== drawn.screen || Desk.mste?.tones !== drawn.tones) redraw();
      if (`${cursor}` !== stood) { stood = `${cursor}`; since = 0; }
      since += dt;
      if (cursor && (still || since % 1.05 < 0.59)) at(0, ((cursor[1] + 0.5) / cols - 0.5) * WIDE, (0.5 - (cursor[0] + 0.5) / (rows.length + 3)) * TALL, 0); else at(0, 0, gone(), 0);
      send(1);
    },
    turn: sway(0.02, 0, 0.26, 0.28),
    reach: [0.97, 0.8, 0.8],
    push: 0.05, // what you point at has to stay where it is
    look: () => ({ rest: 0.42, lit: 1.1 }), // it stays readable while a key is lit
  };

  /* ------------------------------------------------------------------
     vibe: its status, countdown and progress bar inside a clock. The rim is lit for as long as it stays awake
     ------------------------------------------------------------------ */
  const FONT = { // vibe's own (FONT in vibe.py): a pixel is two columns wide
    0: '### #.# #.# #.# ###', 1: '.#. ##. .#. .#. ###', 2: '### ..# ### #.. ###', 3: '### ..# .## ..# ###', 4: '#.# #.# ### ..# ..#', 5: '### #.. ### ..# ###',
    6: '### #.. ### #.# ###', 7: '### ..# ..# ..# ..#', 8: '### #.# ### #.# ###', 9: '### #.# ### ..# ###', ':': '. # . # .', '∞': '.##...##. #..#.#..# #...#...# #..#.#..# .##...##.',
  };
  const SPINNER = [[0, 1, 3], [0, 3, 4], [0, 3, 4, 5], [3, 4, 5], [2, 3, 4, 5], [2, 4, 5], [1, 2, 5], [0, 1, 2, 5], [0, 1, 2], [0, 1, 2, 3]]; // ⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏, as which of the six dots are there
  const CELL = 0.0236, COLS = 47, PIXELS = 82, PIECES = 144, STEP = 0.12; // a column; how many the countdown and the bar have; as many pixels as 88:88:88; five minutes each; seconds a frame
  const BAR = PIXELS * 4, ARC = BAR + COLS, SPIN = ARC + PIECES, KNOB = SPIN + 6;
  const DIGITS = 0.06, BADGE = 0.3, LINE = -0.15, UNDER = -0.235; // how high each of them is
  let own = null;
  const start = (secs) => ({ from: Date.now(), to: Date.now() + secs * 1000 });
  const session = () => Desk.vibe?.session || (own?.to > Date.now() ? own : (own = start(7200)));
  const two = (n) => String(Math.floor(n)).padStart(2, '0'), hms = (s) => [s / 3600, s / 60 % 60, s % 60].map(two).join(':');
  const over = (s) => !!s.to && s.to <= Date.now();
  function endsAt(to) { // ends_at in vibe.py
    const end = new Date(to), day = new Date(), time = `${two(end.getHours())}:${two(end.getMinutes())}`;
    if (end.toDateString() === day.toDateString()) return time;
    day.setDate(day.getDate() + 1);
    return `${end.toDateString() === day.toDateString() ? 'tomorrow' : end.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  }
  const words = (s) => s.print || (over(s) ? ['○ OFF', 'your PC can sleep normally'] : ['● AWAKE', s.line || `ends at ${endsAt(s.to)}`]);
  const count = (s) => (s.to === Infinity ? '∞' : hms(Math.max(0, s.to ? Math.ceil((s.to - Date.now()) / 1000) : (Date.now() - s.from) / 1000)));

  // the pixels: those that stay lit stay, the others go to the nearest place that needs one
  const lamps = Array(PIXELS).fill(null);
  let told = '';
  function tell(text) {
    if (text === told) return;
    told = text;
    const want = new Map(), wide = [...text].reduce((sum, c) => sum + FONT[c].indexOf(' ') * 2 + 1, -1);
    let x = -wide / 2;
    for (const c of text) {
      FONT[c].split(' ').forEach((row, j) => [...row].forEach((on, i) => { if (on === '#') want.set(`${x + i * 2} ${j}`, [(x + i * 2 + 1) * CELL, DIGITS + (2 - j) * 2 * CELL]); }));
      x += FONT[c].indexOf(' ') * 2 + 1;
    }
    const free = [];
    lamps.forEach((l, i) => { if (l && want.has(l.key)) want.delete(l.key); else free.push(i); });
    for (const [key, to] of want) {
      let best = 0, least = Infinity;
      free.forEach((i, k) => { const l = lamps[i], far = l ? Math.hypot(l.to[0] - to[0], l.to[1] - to[1]) : 9; if (far < least) { least = far; best = k; } });
      lamps[free.splice(best, 1)[0]] = { key, to };
    }
    for (const i of free) lamps[i] = null;
  }

  const BOX = [1.3, 0.8], rewrite = redraws('/vibe/'), paper = sheet(...BOX);
  let said = '', lit = 0; // said: what stands there now. lit: how many pieces of the rim are
  const hour = (at = Date.now()) => { const d = new Date(at); return (d.getHours() % 12 + d.getMinutes() / 60) / 12; };
  const vibe = {
    make(room) {
      const small = room === undefined, s = session(), text = words(s), off = !s.print && over(s);
      if (!small) said = text.join('\n');
      const ring = () => { const a = rnd() * TAU, b = rnd() * TAU, r = 0.055; dot(Math.cos(a) * (0.86 + Math.cos(b) * r), Math.sin(a) * (0.86 + Math.cos(b) * r), Math.sin(b) * r, 0.2 + 0.6 * (Math.sin(a) * 0.5 + 0.5), 0.9, 0.1); };
      const tick = (inner) => () => { const k = upTo(60), a = k / 60 * TAU, big = k % 5 === 0, r = between(big ? inner : 0.735, 0.775), w = fuzz() * (big ? 0.014 : 0.004); dot(Math.sin(a) * r + Math.cos(a) * w, Math.cos(a) * r - Math.sin(a) * w, fuzz() * 0.02, big ? 1 : 0.5, 1.2, big ? 0.3 : 0.05); };
      const hand = (a, b, w, g, colour, bright = 1.5, lean = 0) => () => { const y = between(a, b), x = fuzz() * w * (1 - (y - a) / (b - a) * 0.6); dot(x * Math.cos(lean) + y * Math.sin(lean), y * Math.cos(lean) - x * Math.sin(lean), 0.06 + fuzz() * 0.02, colour, bright, 0.3, g); };
      const rim = (bright) => () => { const a = (upTo(PIECES) + between(0.06, 0.94)) / PIECES * TAU, r = between(0.95, 1); dot(Math.sin(a) * r, Math.cos(a) * r, fuzz() * 0.03, 1, bright, 0.12); };
      const loose = () => dot(...circle(between(1.04, 1.2)), fuzz() * 0.12, rnd(), 0.4, 0.1);
      const face = () => { const r = 0.45 + Math.sqrt(rnd()) * 0.35; dot(...circle(r), -0.08, 0.1 + r * 0.3, 0.24); };
      if (small) return build([[34, ring], [14, tick(0.64)], [8, face], [10, hand(-0.1, 0.42, 0.03, 0, 0.75, 1.5, -TAU / 6.2)], [11, hand(-0.1, 0.64, 0.024, 0, 0.9, 1.5, TAU / 6)], [10, rim(0.42)]]); // at ten past ten
      const p = paper((g, W) => {
        const px = W / BOX[0];
        const say = (t, x, y, step, colour, bright, weight = 700) => { g.fillStyle = tint(colour, bright); g.font = `${weight} ${step * px / 0.6}px "JetBrains Mono"`; [...t].forEach((c, i) => { if (c !== ' ') g.fillText(c, W / 2 + (x + i * step) * px, (BOX[1] / 2 - y) * px); }); };
        if (s.print) {
          const long = Math.max(...text.map((t) => [...t].length)), step = Math.min(0.044, 1.16 / long);
          text.forEach((t, i) => say(t, -long * step / 2, ((text.length - 1) / 2 - i) * step * 2.3, step, t[0] === '$' ? 1 : 0.55, 1, t[0] === '$' ? 800 : 700));
          return;
        }
        const [badge, line] = text, step = Math.min(0.037, 1.12 / [...line].length), wide = badge.length * 0.046;
        g.fillStyle = tint(off ? 0.4 : 0.95, off ? 0.1 : 0.17);
        for (let x = W / 2 - (wide / 2 + 0.04) * px; x < W / 2 + (wide / 2 + 0.04) * px; x += 3) g.fillRect(x, (BOX[1] / 2 - BADGE - 0.045) * px, 1, 0.09 * px);
        say(badge, -wide / 2, BADGE, 0.046, off ? 0.4 : 1, off ? 0.9 : 1, 800);
        say(line, -[...line].length * step / 2, LINE, step, 0.5, 0.95);
      }, Math.round(N * 0.87 * (s.print ? 30 : 9) / 98));
      const write = () => { const it = p(); if (!it) { face(); return; } const [x, y, colour, bright] = it; part(y > 0.2 && !s.print ? 'awake' : 'line'); dot(x, y, 0.05 + fuzz() * 0.008, colour, bright * 1.25, 0.1); };
      const tui = (put) => (s.print ? write : put); // without one its dots are in what is printed
      const shape = build([
        [27, ring],
        [9, tick(0.7)],
        [5, face],
        [3.5, hand(0.585, 0.72, 0.034, 7, 0.75)],
        [3, hand(0.585, 0.8, 0.02, 1, 0.9)],
        [1.5, hand(0.8, 0.92, 0.012, 2, 1)],
        [9, write],
        [17, tui(() => { part('count'); dot(between(-0.47, 0.47) * CELL, between(-0.47, 0.47) * CELL, 0.06 + fuzz() * 0.01, off ? 0.4 : 0.95, off ? 0.4 : 1.25, 0.12, 5 + 10 * upTo(BAR)); })],
        [1.6, tui(() => { part('bar'); dot(between(-0.5, 0.5) * CELL * COLS, UNDER + between(-0.5, 0.5) * 0.012, 0.05, 0.5, 0.35, 0.05); })],
        [2.4, tui(() => { part('bar'); dot(between(-0.5, 0.5) * CELL, UNDER + between(-0.5, 0.5) * 0.014, 0.055, 0.6, 1.3, 0.1, 5 + 10 * (BAR + upTo(COLS))); })],
        [0.5, () => { part('awake'); const k = upTo(6); dot((k > 2 ? 0.0075 : -0.0075) - 0.24 + fuzz() * 0.005, BADGE + (1 - k % 3) * 0.015 + fuzz() * 0.005, 0.06, 1, 1.3, 0.1, 5 + 10 * (SPIN + k)); }],
        [6, rim(0.3)],
        [9, () => { const k = upTo(PIECES), a = (k + between(0.05, 0.95)) / PIECES * TAU, r = between(0.94, 1.01); part('arc'); dot(Math.sin(a) * r, Math.cos(a) * r, fuzz() * 0.035, 1, 1.25, 0.16, 5 + 10 * (ARC + k)); }],
        [1, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.036); part('arc'); dot(x, y, 0.05 + fuzz() * 0.02, 1, 1.6, 0.3, 5 + 10 * KNOB); }],
        [2.5, loose],
      ], undefined, true);
      group(shape, 'shown', ['awake', 'count', 'line', 'bar', 'arc']); // all that vibe says, but not the clock round it
      return shape;
    },
    step(dt, still, t) {
      const s = session(), now = Date.now(), done = !s.print && over(s), phase = Math.floor(t / STEP), away = gone();
      if (words(s).join('\n') !== said) rewrite();
      if (!s.print) tell(count(s)); // else the digits stay until their dots go to the words
      lamps.forEach((l, i) => { for (let q = 0; q < 4; q++) at(i * 4 + q, l ? l.to[0] + (q % 2 ? 0.47 : -0.47) * CELL : 0, l ? l.to[1] + (q > 1 ? 0.47 : -0.47) * CELL : away, 0); });
      // what is left of the time, or a piece that runs along while nobody knows how long it will be
      const known = s.to && s.to !== Infinity, full = known ? Math.round(Math.max(0, s.to - now) / (s.to - s.from) * COLS) : 8, first = known ? 0 : (still ? 27 : phase) % (COLS + 8) - 8;
      for (let i = 0; i < COLS; i++) { const c = first + i; at(BAR + i, (c + 0.5 - COLS / 2) * CELL, i < full && c >= 0 && c < COLS ? 0 : away, 0); }
      for (let i = 0; i < 6; i++) at(SPIN + i, 0, !s.print && !done && SPINNER[phase % 10].includes(i) ? 0 : away - 1, 0);
      // the rim: from the hour hand to where that will be in the end, or if nobody knows, from where it was in the beginning
      const long = Math.min(1, (s.to ? s.to - now : now - s.from) / 432e5), [from, many] = s.arc || [Math.floor(hour(s.to ? now : s.from) * PIECES), over(s) ? 0 : Math.max(1, Math.round(long * PIECES))];
      lit = still ? many : lit + (many - lit) * (1 - Math.exp(-dt * 9));
      for (let i = 0; i < PIECES; i++) at(ARC + i, 0, (i - from + PIECES) % PIECES < Math.round(lit) ? 0 : away - 1, 0); // they are up to 1 from the middle
      const end = (from + lit) / PIECES * TAU, ends = known && !over(s) && long < 1;
      at(KNOB, Math.sin(end) * 0.975, ends ? Math.cos(end) * 0.975 : away, 0);
      send(KNOB + 1);
    },
    part: () => { const d = new Date(), s = d.getSeconds() + d.getMilliseconds() / 1000; return [rz(-(d.getMinutes() + s / 60) / 60 * TAU), rz(-s / 60 * TAU), rz(-hour() * TAU)]; }, // the hands
    turn: sway(0, 0, 0.3, 0.3),
    reach: [1.04, 1.04, 1.04],
    push: 0.1,
    look: () => ({ rest: 0.4, lit: 1.3 }),
  };

  /* ------------------------------------------------------------------
     On its own page each can be used by hand: a click in the text puts you there in the editor, one in the help bar
     is that key, and the rim turns to the time vibe should stay awake until
     ------------------------------------------------------------------ */
  const canvas = document.getElementById('dust'), root = document.documentElement;
  const here = (name, e) => { const { scene, asked, base } = window.Dust.info(); return scene === name && asked === name && base === name && e.target.matches?.('#dust, html, body, main') && !root.classList.contains('bare'); };
  function on(e, z) { // where on the plane at depth z the pointer is, in the shape's own measure
    const [a, b] = sight(e.clientX, e.clientY) || [[9, 9, 1], [9, 9, 0]], k = (z - a[2]) / (b[2] - a[2]); // nowhere before the first frame
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  }
  function timeAt(e) { // the next time the hour hand is there, to five minutes
    const [x, y] = on(e, 0), at = Math.round((Math.atan2(x, y) / TAU + 1) * PIECES) % PIECES * 5, d = new Date(), now = d.getHours() * 60 + d.getMinutes(), then = now + ((at - now % 720 + 720) % 720 || 720);
    return `${two(then / 60 % 24)}:${two(then % 60)}`;
  }
  function what(e) { // under the pointer: { cursor, tip, go }
    if (Desk.mste?.to && here('/mste/', e)) {
      const s = screen(), high = s.rows.length + 3, [x, y] = on(e, FRONT), u = x / WIDE + 0.5, row = Math.floor((0.5 - y / TALL) * high), col = Math.floor(u * s.cols);
      if (u < 0 || u >= 1 || row < 0 || row >= high) return null;
      const name = partAt(s, row, col, u);
      if (name.startsWith('key-')) return { cursor: 'pointer', go: () => Desk.mste.press(`ctrl-${name[4]}`) };
      return /^(title|status|gutter|current)$/.test(name) ? null : { cursor: s.lines ? 'pointer' : 'text', go: () => Desk.mste.to(row, col) }; // a click on those goes to the lines about them
    }
    if (!Desk.vibe?.until || !here('/vibe/', e)) return null;
    const far = Math.hypot(...on(e, 0)), time = far > 0.8 && far < 1.12 && timeAt(e);
    return time ? { cursor: 'pointer', tip: `until ${time}`, time } : null;
  }
  let shown = null, turning = null, from = [0, 0], waits = 0, goes = 0; // turning: the pointer that has hold of the rim, and the time it is at
  function point(it, e) {
    clearTimeout(goes);
    if (!it && !shown) return;
    if (it?.tip || shown?.tip) Desk.tip?.(it?.tip || '', e);
    canvas.style.cursor = it?.cursor || '';
    shown = it;
  }
  function turnTo(e) {
    const time = timeAt(e);
    if (time !== turning.time) Desk.vibe.until(turning.time = time);
    point({ cursor: 'grabbing', tip: `until ${time}` }, e);
  }
  const letLoose = () => { if (turning) { turning = null; point(); Desk.vibe?.until?.(); } };
  addEventListener('pointermove', (e) => {
    if (turning) { if (e.pointerId === turning.id) { if (e.buttons && Desk.vibe?.until) turnTo(e); else letLoose(); } return; }
    if (e.pointerType !== 'touch' && !e.buttons) waits ||= requestAnimationFrame(() => { waits = 0; if (!turning) point(what(e), e); });
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    from = [e.clientX, e.clientY];
    if (e.button || !e.isPrimary || (e.pointerType === 'touch' && !root.classList.contains('desk')) || !what(e)?.time) return; // on a phone a finger that sets out may want to scroll
    letGo(); // it doesn't turn the clock as well
    turning = { id: e.pointerId };
    turnTo(e);
  });
  for (const up of ['pointerup', 'pointercancel']) addEventListener(up, (e) => { if (e.pointerId === turning?.id) { letLoose(); from = [-99, -99]; } });
  addEventListener('click', (e) => {
    const it = Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5 ? null : what(e); // else it is the end of a drag
    if (it?.go) it.go();
    if (!it?.time) return;
    Desk.vibe.until(it.time);
    point(it, e);
    goes = setTimeout(point, 2500);
  });
  for (const [el, by] of [[document, 'page'], [window, 'home'], [window, 'ws:switch']]) el.addEventListener(by, () => { turning = null; point(); });

  return { '/mste/': mste, '/vibe/': vibe };
});
