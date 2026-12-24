// dust/uses.js — the desktop on /uses/: the one in the pictures on /markdots/, with a workspace for every section of
// the page. It is on the one you are reading or pointing at, and the bar at its top answers like a real one: point at a
// workspace and the page goes there. Loaded when this shape is asked for, like things.js.
//
// Six workspaces would get little dust each, so there is only ever one. Its dots ride on grains (the bodies in dust.js),
// and on the way to another workspace every grain gets a new place. A grain keeps its colour, so what is drawn is drawn
// in one of four, and gets the grains of that colour.
//
// The other shapes in here are for the lines of that page about something without a logo: the bars, the launcher, picom...

window.Dust.more(({ N, build, dot, ball, box, shown, circle, ink, tint, rrect, mono, fuzz, between, part, rnd, upTo, mul, ry, sway, at, X, Y, Z, send, outline, outlines, pointer }) => {
  const { Dust, Desk, __wall: walls } = window, root = document.documentElement;
  const W = 1000, H = 625, GONE = 30; // the screen in pixels, 16:10 like the laptop's. 500 of them are one unit of dust
  const right = (x) => (x - W / 2) / 500, up = (y) => (H / 2 - y) / 500;
  const frac = (v) => v - Math.floor(v), evenly = (i) => [frac(i * 0.7548776662), frac(i * 0.569840291)]; // spots that lie evenly, not at random: small letters would get holes
  const KINDS = [[0.06, 1.1, 2300], [0.38, 1.2, 3200], [0.64, 1, 2900], [0.97, 1.15, 4600]]; // of grains: colour, brightness, how many
  const FIRST = KINDS.map((_, k) => KINDS.slice(0, k).reduce((sum, [, , n]) => sum + n, 0)), GRAINS = FIRST[3] + KINDS[3][2], KIND = Uint8Array.from({ length: GRAINS }, (_, i) => FIRST.filter((a) => a <= i).length - 1);
  const CLOCK = GRAINS, TITLE = CLOCK + 330, MARKS = TITLE + 420, BODIES = MARKS + 7; // and those of the bar: the time, the name of the window, the workspaces and the one that is open
  // the parts that can be pointed at, by number
  const PARTS = 'ws-1 ws-2 ws-3 ws-4 ws-5 ws-6 bar wallpaper glass arch windows kitty zsh doas fish editor launcher notification obsidian code commits aur portainer npm cloudflare vaultwarden nextcloud'.split(' ');
  const is = (name) => PARTS.indexOf(name) + 1, LAUNCHER = is('launcher'), NOTICE = is('notification');

  /* ------------------------------------------------------------------
     Drawing on the screen: a kind of grain and the part it belongs to are the ink
     ------------------------------------------------------------------ */
  const sheet = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
  const g = sheet(W, H), strip = sheet(W, 64);
  g.textBaseline = strip.textBaseline = 'middle';
  const pen = (kind, name) => { g.fillStyle = g.strokeStyle = `rgb(${kind * 60 + 30},0,${is(name) * 8})`; };
  const font = (px) => `700 ${px}px "JetBrains Mono"`;
  const say = (words, x, y, px, kind, name) => { pen(kind, name); g.font = font(px); g.fillText(words, x, y); };
  const frame = (x, y, w, h, name, kind = 1, r = 14) => { pen(kind, name); g.lineWidth = 3; rrect(g, x, y, w, h, r); g.stroke(); };
  const slab = (x, y, w, h, kind, name, r = 6) => { pen(kind, name); rrect(g, x, y, w, h, r); g.fill(); };
  const cut = (draw) => { g.globalCompositeOperation = 'destination-out'; draw(); g.globalCompositeOperation = 'source-over'; };
  const on = (words, x, y, px, name) => { cut(() => { g.font = font(px); g.lineWidth = 9; g.lineJoin = 'round'; g.strokeText(words, x, y); }); say(words, x, y, px, 3, name); }; // words on something that is filled
  const within = (x, y, w, h, draw) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); draw(); g.restore(); };
  const stamp = (file, x, y, size, kind, name) => { pen(kind, name); g.save(); g.translate(x, y); g.scale(size / 24, size / 24); g.fill(new Path2D(outlines[file] || '')); g.restore(); };

  // the page as the file its title bar says it is, uses.md
  const page = () => document.querySelector('.win-doc .uses');
  const sections = () => [...(page()?.querySelectorAll('h2') || [])].map((h) => {
    let list = h.nextElementSibling;
    while (list && !list.matches('ul, h2')) list = list.nextElementSibling;
    return { title: h.textContent.replace(/\s*#$/, ''), lines: list?.matches('ul') ? [...list.children].map((li) => li.textContent.trim().replace(/\s+/g, ' ')) : [] };
  });
  const wrap = (text, n) => text.match(new RegExp(`\\S.{0,${n - 1}}(?!\\S)`, 'g')) || [''];

  /* ------------------------------------------------------------------
     What doesn't stand still: { kind, name, n: how many grains, go(t, still, put) }
     ------------------------------------------------------------------ */
  function lava() { // lavat: balls that melt into each other, in blocks
    const n = 2300, C = 14, COLS = 33, ROWS = 18, full = new Uint8Array(COLS * ROWS), last = new Int16Array(n);
    const homes = Array.from({ length: n }, () => ({ x: rnd() * C + 21, y: rnd() * C + 352, blocks: Array.from({ length: 6 }, () => upTo(COLS * ROWS)) })); // a grain is in the first of its blocks that is full
    const balls = [[5.6, 0.21, 0.3], [4.8, 0.17, 2.4], [4.4, 0.26, 4], [3.6, 0.31, 5.2], [3, 0.23, 1.1]];
    return { kind: 2, name: 'windows', n, go(t, still, put) {
      const at = balls.map(([r, w, p], i) => [(0.5 + 0.46 * Math.sin(t * w * 0.8 + p * 2)) * COLS, (0.5 + 0.5 * Math.sin(t * w + p + i)) * ROWS, r * r]);
      for (let c = 0; c < full.length; c++) { let sum = 0; for (const [x, y, r] of at) sum += r / ((c % COLS + 0.5 - x) ** 2 + (Math.floor(c / COLS) + 0.5 - y) ** 2 + 0.1); full[c] = sum > 1; }
      homes.forEach(({ x, y, blocks }, i) => {
        const c = blocks.find((b) => full[b]) ?? -1;
        if (c < 0 || (c !== last[i] && !still)) put(i, null, 0); else put(i, x + c % COLS * C, y + Math.floor(c / COLS) * C); // out of sight for one frame, so that it doesn't fly across
        last[i] = c;
      });
    } };
  }
  function pipe(kind, long) { // pipes.sh: on it goes, and now and then round a corner
    const PER = 4, C = 15.2, COLS = 31, ROWS = 35, way = [];
    let x = upTo(COLS), y = upTo(ROWS), d = upTo(4), left = 0, head = 0;
    const grow = () => {
      if (--left < 0) { d = (d + 1 + 2 * upTo(2)) % 4; left = 2 + upTo(10); }
      let p = x + [1, 0, -1, 0][d], q = y + [0, 1, 0, -1][d];
      if (p < 0 || q < 0 || p >= COLS || q >= ROWS) { x = (p + COLS) % COLS; y = (q + ROWS) % ROWS; [p, q] = [x, y]; } // out on one side and in on the other
      way[head++ % long] = [x, y, p, q];
      x = p; y = q;
    };
    while (head < long) grow();
    const from = head;
    return { kind, name: 'windows', n: long * PER, go(t, still, put) {
      const to = from + Math.floor(t * 11);
      if (to - head > 40) head = to - 1; // it was away for a while
      while (!still && head < to) grow();
      for (let i = 0; i < long; i++) {
        const [a, b, p, q] = way[i], off = (i - head % long + long) % long < 3; // its end goes first, so that nothing flies from there to its head
        for (let j = 0; j < PER; j++) { const k = (j + 0.5) / PER; put(i * PER + j, off ? null : 521 + (a + (p - a) * k) * C, 76 + (b + (q - b) * k) * C); }
      }
    } };
  }
  // n spots on a line of text (or on the logo, where that is a file), left to right from 0 and up and down round 0
  function scatter(words, px, n) {
    strip.clearRect(0, 0, W, 64);
    strip.font = font(px);
    if (outlines[words]) { strip.save(); strip.translate(4, 32 - px / 2); strip.scale(px / 24, px / 24); strip.fill(new Path2D(outlines[words])); strip.restore(); } else strip.fillText(words, 4, 32);
    const { data } = strip.getImageData(0, 0, W, 64), wide = outlines[words] ? px + 8 : Math.min(W, strip.measureText(words).width + 8), spots = [];
    for (let i = 1; spots.length < n && i < 6e4; i++) { const [a, b] = evenly(i), x = a * wide, y = b * 64; if (data[(Math.floor(y) * W + Math.floor(x)) * 4 + 3] > 130) spots.push([x - 4, y - 32]); }
    return spots;
  }
  const LOOP = 14, when = (t, still) => (still ? 12.4 : t % LOOP); // of the terminal: it is typed, runs, and is done
  const letters = (kind, name, words, x, y, px, n, there) => { const spots = scatter(words, px, n); return { kind, name, n, go(t, still, put) { const s = when(t, still); spots.forEach(([a, b], i) => put(i, there(s, a) ? x + a : null, y + b)); } }; };
  const loading = (y, from, to) => ({ kind: 2, name: 'zsh', n: 360, go(t, still, put) {
    const k = (when(t, still) - from) / (to - from);
    for (let i = 0; i < 360; i++) { const [a, b] = evenly(i + 1), c = Math.floor(a * 20); put(i, c / 20 < k ? 158 + (c + frac(a * 20) * 0.72) * 16.4 : null, y + (b - 0.5) * 22); }
  } });
  const TYPED = [1, 2.6], typed = (from) => (s, x) => from + x < 288 * (s - TYPED[0]) / (TYPED[1] - TYPED[0]);
  const caret = { kind: 3, name: 'zsh', n: 110, go(t, still, put) {
    const s = when(t, still), done = s > 7.2, x = done ? 138 : 138 + 18 * Math.round(16 * Math.max(0, Math.min(1, (s - TYPED[0]) / (TYPED[1] - TYPED[0])))), on = (still || (t * 0.9) % 1 < 0.55) && (done || s < 3);
    for (let i = 0; i < 110; i++) { const [a, b] = evenly(i + 1); put(i, on ? x + a * 15 : null, (done ? 292 : 100) - 15 + b * 30); }
  } };

  // the launcher: what is on this page and can be opened, and the bar that goes to the row you point at
  const ROWS = [['kitty', '', 'kitty'], ['Neovim', 'neovim', 'editor'], ['mste', '', 'editor'], ['Obsidian', 'obsidian', 'obsidian'], ['Portainer', 'portainer', 'portainer']], TOP = 214, TALL = 67;
  const rowAt = (y) => Math.floor((y - TOP) / TALL), LAUNCH = [306, 130, 388, 432], NOTE = [702, 70, 288, 98], over = ([x, y, w, h], px, py) => px > x && px < x + w && py > y && py < y + h;
  let row = 0;
  function chosen() {
    const spots = Array.from({ length: 640 }, () => { const w = 356, h = TALL - 6, k = rnd() * 2 * (w + h); return rnd() < 0.2 ? [rnd() * w, rnd() * h] : k < w ? [k, 0] : k < 2 * w ? [k - w, h] : k < 2 * w + h ? [0, k - 2 * w] : [w, k - 2 * w - h]; });
    return { kind: 2, name: 'launcher', n: 640, z: 0.17, go(t, still, put) {
      const p = pointer(), x = p && p[0] * 500 + W / 2, y = p && H / 2 - p[1] * 500;
      if (p && over(LAUNCH, x, y) && ROWS[rowAt(y)]) row = rowAt(y);
      spots.forEach(([a, b], i) => put(i, 322 + a, TOP + 3 + row * TALL + b));
    } };
  }

  /* ------------------------------------------------------------------
     The workspaces
     ------------------------------------------------------------------ */
  const prompt = (x, y) => { stamp('archlinux', x, y - 14, 25, 0, 'zsh'); say('~ >', x + 38, y, 30, 2, 'zsh'); };
  const SCREENS = [
    { title: 'zsh', moves: () => [lava(), pipe(0, 250), pipe(1, 130), pipe(3, 130)], draw() { // fastfetch, lavat, pipes.sh
      frame(10, 60, 485, 272, 'windows'); frame(10, 342, 485, 273, 'windows'); frame(505, 60, 485, 555, 'windows');
      stamp('archlinux', 30, 88, 216, 3, 'arch');
      cut(() => { for (let y = 99; y < 310; y += 13) g.fillRect(28, y, 222, 3); });
      ['Arch Linux', 'Hyprland', 'kitty', 'zsh'].forEach((s, i) => say(s, 272, 108 + i * 42, 30, i ? 1 : 3, i ? 'windows' : 'arch'));
      for (let i = 0; i < 8; i++) { pen(i % 4, 'windows'); g.beginPath(); g.arc(282 + i * 26, 286, 9, 0, 7); g.fill(); }
    } },
    { title: 'mste', moves: () => [
      caret, letters(3, 'doas', 'doas', 138, 100, 30, 330, typed(0)), letters(3, 'zsh', 'pacman -Syu', 228, 100, 30, 800, typed(90)), loading(148, 3.2, 4), loading(192, 4, 6.4),
      letters(1, 'zsh', 'there is nothing to do', 48, 240, 30, 900, (s) => s > 6.8), letters(0, 'zsh', 'archlinux', 28, 292, 25, 130, (s) => s > 7.2), letters(2, 'zsh', '~ >', 66, 292, 30, 150, (s) => s > 7.2),
    ], draw() {
      frame(10, 60, 500, 292, 'kitty'); frame(10, 362, 500, 253, 'kitty'); frame(520, 60, 470, 555, 'kitty');
      prompt(28, 100);
      say('core', 48, 148, 30, 1, 'zsh'); say('extra', 48, 192, 30, 1, 'zsh');
      say('Welcome to fish, the', 28, 406, 28, 1, 'fish'); say('friendly interactive shell', 28, 448, 28, 1, 'fish');
      say('~', 28, 516, 30, 2, 'fish'); say('>', 46, 516, 30, 2, 'fish'); say('git st', 82, 516, 30, 3, 'fish'); say('atus', 190, 516, 30, 0, 'fish'); // it finishes what you type
      slab(528, 68, 454, 42, 0, 'editor'); on('mste 0.4.0', 540, 90, 30, 'editor'); on('uses.md', 846, 90, 30, 'editor');
      say('Ln 1, Col 1', 536, 548, 26, 2, 'editor');
      say('^S Save  ^X Quit  ^G Help', 536, 588, 26, 1, 'editor');
      const { title, lines } = sections()[1] || { lines: [] };
      within(528, 110, 454, 416, () => ['# uses', '', `## ${title}`, ...lines.map((l) => `- ${l}`), ''].slice(0, 10).forEach((l, i) => { say(`${i + 1}`.padStart(2), 536, 134 + i * 41, 27, 1, 'editor'); say(l, 588, 134 + i * 41, 27, l[0] === '#' ? 2 : 3, 'editor'); }));
    } },
    { title: '', moves: () => [chosen()], draw() {
      frame(...LAUNCH, 'launcher', 2, 16);
      frame(322, 147, 356, 54, 'launcher', 1, 8);
      g.beginPath(); g.lineWidth = 4; g.arc(346, 172, 9, 0, 7); g.moveTo(353, 179); g.lineTo(361, 187); g.stroke();
      ROWS.forEach(([name, file], i) => {
        const y = TOP + (i + 0.5) * TALL;
        if (file) stamp(file, 338, y - 21, 42, 0, 'launcher');
        else { frame(340, y - 19, 38, 38, 'launcher', 0, 9); say(name === 'mste' ? 'm' : '>', 350, y + 1, 30, 0, 'launcher'); }
        say(name, 398, y + 1, 34, 3, 'launcher');
      });
      frame(...NOTE, 'notification', 2, 14);
      const name = walls.name(walls.current()), short = name.length > 11 ? `${name.slice(0, 10)}…` : name;
      frame(718, 88, 60, 60, 'notification', 0, 10); g.beginPath(); for (const p of [[719, 141], [738, 114], [751, 129], [760, 121], [777, 141], [777, 146], [719, 146]]) g.lineTo(...p); g.fill(); g.beginPath(); g.arc(760, 105, 6, 0, 7); g.fill();
      say('wallpaper', 794, 102, 26, 1, 'notification'); say(short, 794, 136, 28, 3, 'notification');
    } },
    { title: 'Obsidian', draw() { // this page as a note, and as a graph
      const all = sections(), apps = all[3] || { title: '', lines: [''] };
      frame(10, 60, 980, 555, 'obsidian'); g.lineWidth = 2; g.beginPath(); g.moveTo(474, 62); g.lineTo(474, 613); g.stroke();
      say('# uses', 36, 112, 42, 3, 'obsidian');
      wrap('Software I reach for every day', 21).forEach((l, i) => say(l, 36, 172 + i * 42, 32, 1, 'obsidian'));
      say(`## ${apps.title}`, 36, 292, 38, 3, 'obsidian');
      wrap(`- ${apps.lines[0]}`, 21).forEach((l, i) => say(l, i ? 74 : 36, 350 + i * 44, 32, i ? 1 : 2, 'obsidian'));
      const leaves = all.map(({ lines }) => lines.flatMap((l) => l.split(':')[0].split(/ \+ | \/ |, /))), many = leaves.flat().length + leaves.length * 1.2;
      let a = -1.2;
      const spots = leaves.map((list) => { const from = a; a += (list.length + 1.2) / many * Math.PI * 2; return list.map((_, i) => { const b = from + (i + 0.6) / many * Math.PI * 2, r = 212 + (i % 2 ? 22 : -26); return [732 + Math.cos(b) * r, 338 + Math.sin(b) * r]; }); });
      const mids = spots.map((list) => { const [x, y] = list.reduce(([p, q], [x, y]) => [p + x, q + y], [0, 0]), b = Math.atan2(y / list.length - 338, x / list.length - 732); return [732 + Math.cos(b) * 104, 338 + Math.sin(b) * 104]; });
      pen(1, 'obsidian'); g.lineWidth = 2;
      const line = (p, q) => { g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.stroke(); }, node = ([x, y], r, kind) => { pen(kind, 'obsidian'); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
      spots.forEach((list, i) => { line([732, 338], mids[i]); list.forEach((p) => line(mids[i], p)); });
      spots.forEach((list, i) => { list.forEach((p) => node(p, 8, i === 3 ? 3 : i % 2 ? 2 : 0)); node(mids[i], 13, 2); });
      node([732, 338], 20, 3);
    } },
    { title: 'nvim', draw() { // lines from glare, the GPS and mste
      [['rust', ['struct Brain {', '    rng: Rng,', '    mouse: Option<(f32']], ['cplusplus', ['TinyGPSPlus gps;', '', 'const int BTN = D1;']], ['python', ['import curses', 'VERSION = "0.4.0"', 'TAB_SIZE = 4']]].forEach(([file, lines], i) => {
        const y = 60 + i * 188.5;
        frame(10, y, 485, 178, 'code');
        stamp(file, 396, y + 49, 80, 0, 'code');
        within(12, y, 372, 178, () => lines.forEach((l, j) => { const [, first, rest] = l.match(/^(\s*\S*)(.*)$/); say(first, 28, y + 42 + j * 48, 31, 2, 'code'); g.font = font(31); say(rest, 28 + g.measureText(first).width, y + 42 + j * 48, 31, 3, 'code'); }));
      });
      frame(505, 60, 485, 178, 'commits');
      const last = days.length - 1 - (new Date(days[days.length - 1]?.date).getUTCDay() || 0); // the Sunday this week began with
      for (let i = 0; i < 26 * 7; i++) { const day = days[last - 25 * 7 + i], [r, kind] = [[2.6, 1], [5, 0], [5.6, 1], [6, 2], [6.6, 3]][day?.level || 0]; if (day) { pen(kind, 'commits'); g.fillRect(531 + Math.floor(i / 7) * 17.3 - r, 97 + i % 7 * 17.6 - r, r * 2, r * 2); } }
      frame(505, 248.5, 485, 366.5, 'aur');
      stamp('archlinux', 526, 278, 25, 0, 'aur'); say('~ >', 564, 292, 30, 2, 'aur'); say('yay -S mste', 632, 292, 30, 3, 'aur');
      [[1, ':: Resolving dependencies...'], [1, '==> Making package: mste'], [3, '==> Installed: mste 0.4.0-1']].forEach(([kind, l], i) => say(l, 526, 344 + i * 44, 26, kind, 'aur'));
      stamp('archlinux', 526, 478, 25, 0, 'aur'); say('~ >', 564, 492, 30, 2, 'aur'); slab(632, 477, 16, 30, 3, 'aur', 1);
    } },
    { title: 'Portainer', draw() {
      frame(10, 60, 980, 555, 'portainer');
      stamp('portainer', 34, 76, 58, 0, 'portainer'); say('Containers', 112, 106, 40, 3, 'portainer');
      g.lineWidth = 2; pen(1, 'portainer'); g.beginPath(); g.moveTo(34, 148); g.lineTo(966, 148); g.stroke();
      [['nginx-proxy-manager', 'nginxproxymanager', 'npm'], ['cloudflare-ddns', 'cloudflare', 'cloudflare'], ['vaultwarden', 'vaultwarden', 'vaultwarden'], ['nextcloud', 'nextcloud', 'nextcloud'], ['markart.dev', '', 'portainer'], ['dice-bot', '', 'portainer']].forEach(([name, file, mark], i) => {
        const y = 192 + i * 75;
        if (file) stamp(file, 38, y - 25, 50, 0, mark); else frame(42, y - 20, 42, 40, mark, 0, 8);
        say(name, 112, y + 1, 36, 3, mark);
        frame(802, y - 23, 160, 46, mark, 2, 23); say('running', 823, y + 1, 28, 2, mark);
      });
    } },
  ];

  /* ------------------------------------------------------------------
     A workspace is a place for every grain, and whose part it is there
     ------------------------------------------------------------------ */
  const made = [], FLAT = 0.05;
  function workspace(n) {
    if (made[n]) return made[n];
    const { draw, moves } = SCREENS[n], w = { x: new Float32Array(GRAINS).fill(GONE), y: new Float32Array(GRAINS), z: new Float32Array(GRAINS).fill(FLAT), part: new Uint8Array(GRAINS) }, next = [...FIRST];
    w.moves = (moves?.() || []).map((m) => {
      const a = next[m.kind];
      next[m.kind] += m.n;
      w.part.fill(is(m.name), a, a + m.n); w.z.fill(m.z || FLAT, a, a + m.n);
      return (t, still) => m.go(t, still, (i, x, y) => { w.x[a + i] = x === null ? GONE : right(x); w.y[a + i] = up(y); });
    });
    const put = (kind, x, y, name, z) => { const i = next[kind]; if (i >= FIRST[kind] + KINDS[kind][2]) return; next[kind]++; w.x[i] = right(x); w.y[i] = up(y); w.part[i] = name; w.z[i] = z; };
    g.clearRect(0, 0, W, H);
    draw();
    const { data } = g.getImageData(0, 0, W, H), front = [LAUNCHER, NOTICE];
    for (let i = 1; i < 3e5; i++) { // evenly(), written out: this is most of the work
      const x = i * 0.7548776662 % 1 * W, y = i * 0.569840291 % 1 * H, j = (Math.floor(y) * W + Math.floor(x)) * 4;
      if (data[j + 3] > 130) { const name = Math.round(data[j + 2] / 8); put(Math.round((data[j] - 30) / 60), x, y, name, front.includes(name) ? 0.2 : FLAT); }
    }
    // no windows on that one: the rest of its grains go to the wallpaper, the brightest to its brightest places
    if (n === 2 && pic) for (let i = 1; i < 4e4; i++) {
      const x = rnd() * W, y = rnd() * H, k = strong(spot(x, y));
      if (y > 56 && !over(LAUNCH, x, y) && !over(NOTE, x, y) && rnd() < k) put(Math.min(3, Math.floor(k * 4)), x, y, is('wallpaper'), -0.05);
    }
    return (made[n] = w);
  }

  // the site's own wallpaper is on it
  let pic = null, picOf = '', paper = false, days = [];
  const light = (i) => pic.d[i] * 0.3 + pic.d[i + 1] * 0.59 + pic.d[i + 2] * 0.11;
  const spot = (x, y) => (Math.floor(y / H * pic.h) * pic.w + Math.floor(x / W * pic.w)) * 4;
  const clear = (i) => Math.max(0, Math.min(1, (light(i) - pic.lo) / (pic.hi - pic.lo)));
  function strong(i) { // how much dust goes there. On a light page what is dark or colourful is the ink
    const { d } = pic;
    return paper ? Math.min(1, Math.max(1 - clear(i), (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2])) / 110)) : clear(i);
  }
  async function picture() {
    const url = walls.current();
    if (url === picOf) return;
    const img = new Image();
    img.src = walls.thumb(url);
    await img.decode();
    if (url !== walls.current()) { await picture(); return; }
    const { width: w, height: h } = img, c = sheet(w, h);
    c.drawImage(img, 0, 0);
    pic = { w, h, d: c.getImageData(0, 0, w, h).data };
    const tones = Array.from({ length: w * h / 97 | 0 }, (_, i) => light(i * 388)).sort((a, b) => a - b);
    pic.lo = tones[Math.floor(tones.length * 0.03)]; pic.hi = Math.max(pic.lo + 38, tones[Math.floor(tones.length * 0.96)]);
    picOf = url;
    made[2] = null; // the notification says its name
  }

  // a dot of it on a screen that goes `far` to both sides, with its middle at height `mid`. `not`: where there is none
  function wallpaper(far, mid, z, dim, not = () => false) {
    let x, y, i;
    do { x = rnd() * W; y = rnd() * H; i = spot(x, y); } while (rnd() > 0.16 + strong(i) || not(x, y));
    const l = clear(i), rgb = [...pic.d.subarray(i, i + 3)], grey = (rgb[0] + rgb[1] + rgb[2]) / 3, lift = paper ? 1 + 22 / Math.max(22, grey) : Math.min(3.2, (0.22 + l * 0.7) * 255 / Math.max(12, grey)); // as relief() in shapes.js
    dot(right(x) * far, mid + up(y) * far, z + (l - 0.5) * 0.1, 0, (paper ? 0.42 : 0.2 + l * 0.28) * dim, 0.3, 0, rgb.reduce((sum, v) => (sum << 8) | Math.max(0, Math.min(255, Math.floor((grey + (v - grey) * 1.45) * lift))), 0));
  }

  /* ------------------------------------------------------------------
     Which one it is on: the workspace of the line you pointed at, on the page or in the dust, or of the section you
     read. What happened last decides
     ------------------------------------------------------------------ */
  let now = -1, want = 0, patient = false, line = null, rests = false, last = null, read = 0, chose = 0, moved = 0, scrolled = false, article = null; // rests: the pointer is still on that line. chose, moved: when you last pointed at one, and scrolled
  const pointAt = (e) => { line = e.target.closest?.('.uses li, .uses h2') || null; if (line && Desk?.reduceMotion.matches) Dust.settle(); };
  document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') { pointAt(e); rests = !!line; } });
  document.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') { pointAt(e); rests = false; } }); // one that scrolls ends in pointercancel
  document.addEventListener('focusin', (e) => { if (e.target.matches?.(':focus-visible')) { pointAt(e); rests = false; } });
  // Only what you do yourself counts as scrolling: the page also goes to a line by itself, when you point at its part
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, (e) => { if (ev !== 'pointerdown' || !onDust(e)) moved = performance.now(); }, { passive: true, capture: true });
  function wanted() {
    const here = page(), time = performance.now();
    if (here !== article) { article = here; line = last = null; want = read = chose = 0; }
    if (!here) return 0;
    const el = here.querySelector('.is-told') || (line?.isConnected ? line : null), reading = Math.max(0, [...document.querySelectorAll('.doc-toc a')].findIndex((a) => a.classList.contains('is-active')));
    if (el && el !== last) { want = Math.max(0, [...here.querySelectorAll('h2')].filter((h) => h === el || h.compareDocumentPosition(el) & 4).length - 1); chose = time; scrolled = false; }
    else if (reading !== read && moved >= chose && !(line && rests)) { want = reading; scrolled = true; }
    last = el; read = reading;
    patient = !!el && el === line && !el.matches('.is-told'); // pointed at, it shows something of its own (data-shape): no other workspace on the way there
    return Math.min(want, SCREENS.length - 1);
  }

  const slot = new Uint16Array(GRAINS), SLIDE = 0.44; // slot: which place each grain has. SLIDE: how far they come from the side
  let open = null, way = 0, left = 0, shapes = []; // open: the workspace it is on; left: when it left the last one, and which way
  function go(n, leap, t, still) {
    const to = workspace(n);
    to.moves.forEach((move) => move(t, still));
    way = leap ? 0 : Math.sign(n - now);
    // Every grain takes the place that is as far along from the left as its own, or SLIDE further back or on: so all of
    // them move to the side. Those there is no room for come in on the other side
    KINDS.forEach(([, , n], kind) => {
      const a = FIRST[kind];
      if (leap) { for (let i = a; i < a + n; i++) slot[i] = i; return; }
      const side = way < 0 ? 0 : 31, key = (x, y, i) => ((x > 2 ? side : 1 + Math.max(0, Math.min(29, Math.floor((x + 1.05) * 14)))) << 23) | (Math.max(0, Math.min(1023, Math.floor((0.65 - y) * 780))) << 13) | i;
      const from = new Uint32Array(n), then = new Uint32Array(n), shift = Math.round(n * SLIDE / 2) * way;
      for (let i = 0; i < n; i++) { from[i] = key(X[a + i], Y[a + i], i); then[i] = key(to.x[a + i], to.y[a + i], i); }
      from.sort(); then.sort();
      for (let i = 0; i < n; i++) slot[a + (from[i] & 8191)] = a + (then[(i - shift + n) % n] & 8191);
    });
    open = to; now = n; left = performance.now();
    shapes.forEach((s) => name(s));
    if (article) relight();
  }
  // what is pointed at is here now. Or you have scrolled away from it, with the pointer at rest, and nothing is lit
  const relight = () => { if (scrolled) Dust.light(null); else Dust.hold(null); };
  // whose part each dot is now. `rows`: those of the launcher stand for what they open
  function name(s, rows) {
    if (s.more) return;
    const { place, look, pieces } = s;
    for (let i = 0; i < N; i++) {
      const code = place[i * 4 + 3], n = (code - 5) / 10;
      if (code % 10 === 5) {
        if (n < GRAINS) { const p = slot[n], r = rows && open.part[p] === LAUNCHER ? ROWS[rowAt(H / 2 - open.y[p] * 500)] : null; pieces[i] = r ? is(r[2]) : open.part[p]; } else if (n === MARKS + 6) pieces[i] = now + 1;
      } else if (look[i * 4 + 3] >= 0) pieces[i] = now !== 2 ? 0 : is(over(LAUNCH, place[i * 4] * 500 + W / 2, H / 2 - place[i * 4 + 1] * 500) ? 'glass' : 'wallpaper');
    }
    s.named = now;
  }

  // Press a row of the launcher and it stands for what it opens: the click that comes then goes to that line of the page
  // (dust.js), and this to its workspace
  const onDust = (e) => page() && Dust.info().scene === '/uses/' && e.target.matches?.('#dust, html, body, main');
  let pressed = false;
  addEventListener('pointerdown', (e) => { if (now === 2 && onDust(e)) { pressed = true; shapes.forEach((s) => name(s, true)); } }, true);
  for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, () => { if (pressed) setTimeout(() => { pressed = false; if (now === 2) shapes.forEach((s) => name(s)); }, 90); });
  // On a phone the page would scroll away from under a tap in the bar: there it only goes to that workspace
  addEventListener('click', (e) => {
    const n = !root.classList.contains('desk') && onDust(e) && Dust.under(e.clientX, e.clientY)?.match(/^ws-(\d)/)?.[1];
    if (n) { want = n - 1; line = null; chose = performance.now(); Dust.settle(); e.stopImmediatePropagation(); }
  }, true);
  // with reduced motion the dust is asleep while you scroll
  let later = 0;
  addEventListener('scroll', () => { if (article && Desk?.reduceMotion.matches) { clearTimeout(later); later = setTimeout(() => { if (wanted() !== now) Dust.settle(); }, 60); } }, { passive: true, capture: true });
  // another wallpaper, or light instead of dark: drawn again
  let changed = 0;
  for (const ev of ['wallpaper-change', 'theme-change']) document.addEventListener(ev, () => {
    clearTimeout(changed);
    changed = setTimeout(async () => { if (['/uses/', ...Object.keys(CLOSE)].includes(Dust.info().scene)) await picture().catch(() => {}); made[2] = null; for (const name of ['/uses/', ...Object.keys(CLOSE)]) Dust.remake(name, {}); }, 80);
  });

  /* ------------------------------------------------------------------
     The bar at the top
     ------------------------------------------------------------------ */
  const PILLS = [[10, 412], [438, 124], [700, 206], [920, 70]], MARK = (i) => 36 + i * 40; // from, how wide; and where each workspace is
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const said = {};
  function type(words, from, n, x) {
    if (said[from] === words) return;
    said[from] = words;
    const spots = scatter(words, 27, Math.min(n, words.length * 62));
    for (let i = 0; i < n; i++) { const [a, b] = spots[i] || [0, 0]; at(from + i, spots[i] ? right(x + a) : GONE, up(30 + b), FLAT); }
  }
  const drawBar = (c) => {
    c.translate(0, -5);
    c.lineWidth = 2; c.strokeStyle = tint(0.4, 0.55);
    for (const [x, w] of PILLS) { rrect(c, x, 12, w, 36, 18); c.stroke(); }
    mono(c, '127.0.0.1', 718, 31, 26, 0.9, 1, 700);
    c.fillStyle = c.strokeStyle = tint(0.9, 1); c.lineWidth = 3;
    c.beginPath(); for (const p of [[868, 25], [874, 25], [883, 17], [883, 43], [874, 35], [868, 35]]) c.lineTo(...p); c.fill();
    c.beginPath(); c.arc(884, 30, 9, -0.8, 0.8); c.stroke();
    c.beginPath(); c.arc(955, 31, 9.5, -0.95, Math.PI + 0.95); c.moveTo(955, 17); c.lineTo(955, 30); c.stroke();
  };

  // The dust leans towards the pointer (dust.js). This shape only a little: a workspace in the bar would move out from under it
  let aimed = 0, lean = 0;
  addEventListener('pointermove', (e) => { aimed = e.clientX / innerWidth * 2 - 1; }, { passive: true });
  const swing = sway(0.04, -0.05, 0.09, 0.24); // hardly: it is there to be read

  let seen = 0, looked = 0, since = 0, next = 0, idle = 0;
  const desktop = {
    needs: () => Promise.all([ // what doesn't come is left out
      ...['archlinux', 'rust', 'cplusplus', 'python', 'neovim', 'obsidian', 'portainer', 'nginxproxymanager', 'cloudflare', 'vaultwarden', 'nextcloud'].map(outline), picture(),
      (window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json').then((r) => r.json())).then((d) => { days = d.contributions; }),
    ].map((p) => Promise.resolve(p).catch(() => {}))),
    make() {
      const bar = ink(2, 0.1, drawBar, W), arch = ink(0.066, 0.066, (c, w) => { c.scale(w / 24, w / 24); c.fillStyle = tint(0, 1); c.fill(new Path2D(outlines.archlinux || '')); }, 160);
      paper = root.dataset.theme === 'light';
      let n = 0, m = 0;
      const s = build([
        [58, () => { const i = n++ % GRAINS, [c, b] = KINDS[KIND[i]]; dot(fuzz() * 0.0026, fuzz() * 0.0026, fuzz() * 0.003, c, b, 0.1, 5 + 10 * i); }],
        [4, () => { part('bar'); dot(fuzz() * 0.0024, fuzz() * 0.0024, 0, 0.95, 1.35, 0.1, 5 + 10 * (CLOCK + m++ % (MARKS - CLOCK))); }],
        [3, () => { const i = rnd() < 0.36 ? 6 : upTo(6), [x, y] = i === 6 ? arch() : circle(i === 2 ? 0.0155 : 0.0165 * Math.sqrt(rnd())); part(`ws-${i % 6 + 1}`); dot(x, y, 0.004, i === 6 ? 1 : 0.6, i === 6 ? 1.6 : 1.1, 0.12, 5 + 10 * (MARKS + i)); }], // the third is empty: a ring
        [6, () => { const [x, y, c, b] = bar(), px = x * 500 + W / 2; part(px < MARK(5.5) ? `ws-${Math.max(0, Math.round((px - MARK(0)) / 40)) + 1}` : 'bar'); dot(x, y + up(30), FLAT, c, b * 1.2, 0.08); }],
        [5, () => { const p = box(2.05, 1.3, 0.06, 0.88); dot(...p, 0.36, 0.75, 0.1); }],
        [pic ? 24 : 0, () => wallpaper(1, 0, -0.1, 1, (x, y) => y > 11 && y < 49 && PILLS.some(([a, w]) => x > a && x < a + w))],
      ], 0.1);
      PARTS.forEach((p, i) => s.names.set(p, i + 1));
      // The last three go to several parts at once. The glass is lit up with picom's line, but a point on the launcher is the launcher
      s.names.set('glass', [is('glass')]); s.names.set('-', is('glass'));
      s.names.set('workspaces', PARTS.slice(0, 6).map(is)); s.names.set('open', PARTS.slice(9).map(is));
      shapes = [...shapes.slice(-1), s]; // while it is made again the last one is still there
      return s;
    },
    step(dt, still, t) {
      const time = performance.now(), back = time - seen > 300;
      seen = time;
      lean += ((still || !pointer() ? 0 : aimed) - lean) * (still ? 1 : 1 - Math.exp(-dt * 6));
      if (back || still || time - looked > 80) { looked = time; const n = wanted(); if (n !== next) { next = n; since = time; } }
      if (back) { said[CLOCK] = said[TITLE] = null; if (now >= 0) go(next, true, t, still); }
      if (now < 0) go(next, true, t, still); else if (next !== now && (time - since > (patient ? 500 : 110) || (still && !patient))) go(next, still, t, still);
      if (open !== made[now]) go(now, true, t, still); // another wallpaper
      for (const s of shapes) if (!s.more && s.named !== now) { name(s); if (article) relight(); }
      open.moves.forEach((move) => move(t, still));
      const k = still ? 1 : Math.min(1, (time - left) / 340), off = way * SLIDE * (1 - k) ** 2;
      for (let i = 0; i < GRAINS; i++) { const p = slot[i], x = open.x[p] + off; X[i] = x > 1 || x < -1 ? GONE : x; Y[i] = open.y[p]; Z[i] = open.z[p]; }
      const age = (time - left) / 1000;
      if (now === 2 && way && age < 1.6 && !still) for (let i = 0; i < GRAINS; i++) { // there the launcher opens, and then the notification comes
        const p = slot[i], what = open.part[p];
        if (what === LAUNCHER) { const s = age < 0.34 ? 0 : Math.min(1, 0.72 + (age - 0.34) * 1.6), y0 = up(LAUNCH[1] + LAUNCH[3] / 2); X[i] = s ? open.x[p] * s : GONE; Y[i] = y0 + (open.y[p] - y0) * s; }
        else if (what === NOTICE) { const x = open.x[p] + 0.6 * Math.max(0, Math.min(1, 1 - (age - 0.75) / 0.3)) ** 2; X[i] = x > 1 ? GONE : x; }
      }
      type(UK.format(Date.now()), CLOCK, TITLE - CLOCK, 460);
      type(SCREENS[now].title, TITLE, MARKS - TITLE, 266);
      for (let i = 0; i < 6; i++) at(MARKS + i, i === now ? GONE : right(MARK(i)), up(30), FLAT);
      at(MARKS + 6, right(MARK(now)), up(30), FLAT);
      send(BODIES);
      if (!idle && k === 1) { const n = [0, 1, 2, 3, 4, 5].find((n) => !made[n]); if (n !== undefined && article) idle = (window.requestIdleCallback || ((f) => setTimeout(f, 60)))(() => { idle = 0; if (page()) workspace(n); }); } // so that it is there when you go
    },
    reach: [1.05, 0.68, 0.68],
    push: 0.03, // you point at small things here
    turn: (t) => mul(ry(lean * -0.17), swing(t)),
  };
  /* ------------------------------------------------------------------
     What has no logo to show: the desktop, dim, and in front of it that very thing, large. For the lines of /uses/
     ------------------------------------------------------------------ */
  const clamp = (k) => Math.max(0, Math.min(1, k)), ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a + (b - a) * k;
  const WIDE = 1.03, HIGH = WIDE / 1.6, FAR = -0.3; // the screen: half of how wide and high it is, and how far behind
  const LOW = Float32Array.from({ length: 8192 }, (_, i) => evenly(i + 1)[0]), ACROSS = Float32Array.from({ length: 8192 }, (_, i) => evenly(i + 1)[1]);
  const need = (...files) => () => Promise.all([...files.map(outline), picture()].map((p) => Promise.resolve(p).catch(() => {})));
  const logo = (c, file, x, y, size, ...look) => { c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.fillStyle = tint(...look); c.fill(new Path2D(outlines[file] || '')); c.restore(); };
  const edge = (c, x, y, w, h, r, wide, ...look) => { c.lineWidth = wide; c.strokeStyle = tint(...look); rrect(c, x + wide / 2, y + wide / 2, w - wide, h - wide, r); c.stroke(); };
  function behind(share, y = 0, dim = 0.62) {
    const rim = ink(WIDE * 2, HIGH * 2, (c, w, h) => edge(c, 0, 0, w, h, 24, 4, 0.3, 0.6));
    paper = root.dataset.theme === 'light';
    return [[pic ? share * 0.75 : 0, () => wallpaper(WIDE, y, FAR, dim)], [share * 0.25, () => { const [a, b, c, l] = rim(); dot(a, b + y, FAR, c, l, 0.1); }]];
  }
  // spots that lie evenly on a drawing w by h units: [x, y, colour, brightness, mark]. They are bodies, and dots() puts dust on them
  function grains(w, h, n, draw) {
    const c = sheet(w * 500, h * 500), list = [], { width, height } = c.canvas;
    c.textBaseline = 'middle';
    draw(c, width, height);
    const { data } = c.getImageData(0, 0, width, height);
    for (let i = 1; list.length < n && i < 4e5; i++) { const [a, b] = evenly(i), k = (Math.floor(b * height) * width + Math.floor(a * width)) * 4; if (data[k + 3] > 130) list.push([(a - 0.5) * w, (0.5 - b) * h, data[k] / 255, data[k + 1] / 255, data[k + 2]]); }
    return list;
  }
  const dots = (weight, first, n, look, thick = 0.004) => { let i = 0; return [weight, () => { const j = i++ % n; dot(fuzz() * thick, fuzz() * thick, fuzz() * thick, ...look(j), 0.1, 5 + 10 * (first + j)); }]; };
  const words = (weight, first, list, much = 1.2) => dots(weight, first, list.length, (i) => [list[i][2], list[i][3] * much]);
  // a window: dot i of the w-th one, on its rim or in a line of its text. Nothing where the text doesn't fit
  function pane(w, i, [l, u, r, d], long = 0.5) {
    const a = LOW[i], b = ACROSS[i];
    if (i % 5 < 3) return a < 0.6 ? [mix(l, r, frac(a / 0.3)), a < 0.3 ? u : d] : [a < 0.8 ? l : r, mix(d, u, frac(a / 0.2))]; // each stays on its side, or the corners would be cut while it grows
    const row = Math.floor(b * 16), s = row * 7 + w * 5, x = l + 0.055 + 0.05 * (s % 3) + a * (0.14 + (s % 11) / 11 * long), y = u - 0.07 - row * 0.072;
    return x < r - 0.04 && y > d + 0.035 ? [x, y] : null;
  }
  const DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: 'short' });

  // The bar. waybar has a pill for everything and a dot for each workspace, polybar is in one piece and has their numbers.
  // It goes from one workspace to the next, and what is open there slides in below
  function bar(poly) {
    const PANES = 3, EACH = 900, M = PANES * EACH, SAYS = poly ? 1300 : 800, MARK = M + SAYS, many = poly ? 5 : 6, Y = 0.44, NEAR = 0.24, T = 0.26, S = 2.16;
    const [l, u, r, d] = [-WIDE + 0.04, 0.27, WIDE - 0.04, -HIGH + 0.04], g = 0.02;
    const TWO = [[l, u, -g, d], [g, u, r, d]], THREE = [[l, u, -g, d], [g, u, r, -0.17 + g], [g, -0.17 - g, r, d]], ONE = [[l, u, r, d]];
    const OPEN = [THREE, TWO, [], ONE, TWO, THREE]; // the third is empty
    const where = (k, i) => { const list = OPEN[k], w = i % (list.length || 1); return list.length ? pane(w + k, i / list.length | 0, list[w]) : null; };
    const px = (x) => x / 500 - S / 2, step = poly ? 74 : 71, first = poly ? 58 : 66;
    let text = '', spots = [], half = 0;
    return {
      needs: need('archlinux'),
      make() {
        const back = behind(24), icons = (c, x) => { // how loud, and off
          c.fillStyle = c.strokeStyle = tint(0.9, 1); c.lineWidth = 6; c.lineCap = 'round';
          c.beginPath(); for (const p of [[x - 26, 53], [x - 13, 53], [x + 4, 36], [x + 4, 94], [x - 13, 77], [x - 26, 77]]) c.lineTo(...p); c.fill();
          c.beginPath(); c.arc(x + 8, 65, 20, -0.8, 0.8); c.stroke();
          c.beginPath(); c.arc(x + 92, 67, 22, -0.95, Math.PI + 0.95); c.moveTo(x + 92, 35); c.lineTo(x + 92, 62); c.stroke();
        };
        const front = ink(S, T, (c, w, h) => {
          if (poly) { edge(c, 0, 0, w, h, 40, 6, 0.4, 1); for (let i = 0; i < many; i++) mono(c, `${i + 1}`, first + i * step - 18, 68, 60, 0.35, 0.6, 700); } else for (const [x, wide] of [[0, 494], [512, 306], [836, w - 836]]) edge(c, x, 0, wide, h, 62, 6, 0.4, 1);
          icons(c, poly ? 936 : 912);
        }, S * 500), arch = ink(0.13, 0.13, (c, w) => logo(c, 'archlinux', 0, 0, w, 0, 1), 130);
        const digits = Array.from({ length: many }, (_, i) => ink(0.1, 0.14, (c) => mono(c, `${i + 1}`, 7, 38, 60, 1, 1, 800), 50));
        let n = 0;
        text = '';
        return build([
          ...back,
          dots(20, 0, M, (i) => [0.2 + (i % PANES) * 0.2, 0.62]),
          dots(12, M, SAYS, () => [0.95, 1.45]),
          [24, () => { const [x, y, c, b] = front(); dot(x, Y + y, NEAR + fuzz() * 0.01, c, b * 1.3, 0.1); }],
          [10, () => { // a dot for each, open where nothing is, and Arch on the one it is on. Or that number again, brighter
            const i = n++ % (poly ? many : many + 3), [x, y] = poly ? digits[i]() : i >= many ? arch() : circle(i === 2 ? 0.032 : 0.034 * Math.sqrt(rnd()));
            dot(x, y, fuzz() * 0.01, i >= many ? 0 : 1, i >= many ? 1.7 : 1.4, 0.1, 5 + 10 * (MARK + Math.min(i, many)));
          }],
        ], 0.1);
      },
      step(dt, still, t) {
        const s = still ? 0.9 : t / 2.6, turn = Math.floor(s), e = still ? 1 : ease((s - turn) / 0.16), on = turn % many, was = (turn + many - 1) % many;
        for (let i = 0; i < M; i++) { // half of them bring in what is open there, the others take away what was
          const out = e < 1 && i % 2, p = where(out ? was : on, i), x = p && p[0] + (out ? -e : 1 - e) * 2 * WIDE;
          at(i, p && Math.abs(x) < WIDE ? x : GONE, p ? p[1] : 0, FAR + 0.06);
        }
        const now = UK.format(Date.now()), says = poly ? `${DAY.format(Date.now())} ${now}` : now;
        if (says !== text) { text = says; spots = scatter(says, 54, SAYS); half = Math.max(...spots.map(([a]) => a)) / 2; }
        for (let i = 0; i < SAYS; i++) { const p = spots[i]; at(M + i, p ? px(poly ? 640 : 665) + (p[0] - half) * (poly ? 0.00225 : 0.0029) : GONE, p ? Y - p[1] * (poly ? 0.00225 : 0.0029) : 0, NEAR); }
        for (let i = 0; i < many; i++) at(MARK + i, (i === on) === poly ? px(first + i * step) : GONE, Y, NEAR);
        at(MARK + many, poly ? GONE : px(first + on * step), Y, NEAR + 0.02);
        send(MARK + many + 1);
      },
      reach: [1.12, 0.66, 0.66],
      turn: sway(0.1, 0.05, 0.2, 0.3),
    };
  }

  // bspwm splits the window you are in, and sxhkd listens for the keys: super + q is a terminal, super + c closes one
  const SPLIT = 5, PER = 1500;
  function split(k) { // the corners of the windows when there are k. The next one always gets half of the last
    let [l, u, r, d] = [-WIDE, 0.92, WIDE, -0.36];
    const list = [], g = 0.022;
    for (let i = 0; i < SPLIT; i++) {
      if (i < k - 1) { if (i % 2) { const m = (u + d) / 2; list.push([l, u, r, m + g]); u = m - g; } else { const m = (l + r) / 2; list.push([l, u, m - g, d]); l = m + g; } } else if (i === k - 1) list.push([l, u, r, d]); else list.push(i % 2 ? [r, u, r, d] : [l, d, r, d]); // not open: a line at the edge it comes from
    }
    return list;
  }
  const Q = [0.9, 2, 3.1, 4.2], C = [6.2, 7, 7.8, 8.6], ROUND = 9.4, tiled = (s) => 1 + Q.filter((a) => a <= s).length - C.filter((a) => a <= s).length; // when which key is pressed, and how many windows there are then
  const bspwm = {
    needs: need(),
    make() {
      const KEYS = [['super', -0.42, 0.6], ['q', 0.13, 0.26], ['c', 0.51, 0.26]], caps = KEYS.map(([name, , w]) => ink(w, 0.26, (c, wide, h) => { edge(c, 0, 0, wide, h, 34, 7, 0.35, 1); mono(c, name, wide / 2 - name.length * 21, h / 2, 70, 0.95, 1, 700); }, w * 500)), full = KEYS.map(([, , w]) => ink(w - 0.05, 0.21, (c, wide, h) => { c.fillStyle = tint(0.6, 1); rrect(c, 0, 0, wide, h, 24); c.fill(); }, 200));
      let n = 0, m = 0;
      return build([
        behind(8, 0.28, 0.5)[0],
        dots(62, 0, SPLIT * PER, (i) => [0.12 + Math.floor(i / PER) * 0.2, i % PER % 5 < 3 ? 1.35 : 1], 0.005),
        [20, () => { const i = [0, 0, 1, 2][n++ % 4], [x, y, c, b] = caps[i](), deep = rnd() < 0.3; dot(x, y - (deep ? 0.03 : 0), deep ? -0.05 : 0.02, c, deep ? 0.4 : b * 1.3, 0.1, 8 + 10 * (SPLIT * PER + i)); }],
        [6, () => { const i = [0, 0, 1, 2][m++ % 4], [x, y] = full[i](); dot(x, y, 0.02, 0.6, 0.55, 0.1, 5 + 10 * (SPLIT * PER + 3 + i)); }], // lit while it is down
      ], 0.1);
    },
    step(dt, still, t) {
      const s = still ? 5 : t % ROUND, k = tiled(s), last = Math.max(0, ...Q.concat(C).filter((a) => a <= s)), was = tiled(last - 0.01), e = still ? 1 : ease((s - last) / 0.32), a = split(was), b = split(k);
      for (let w = 0; w < SPLIT; w++) {
        const there = w < k || (w < was && e < 1), now = a[w].map((v, i) => mix(v, b[w][i], e));
        for (let i = 0; i < PER; i++) { const p = there && pane(w, i, now); at(w * PER + i, p ? p[0] : GONE, p ? p[1] : 0, 0.02 + w * 0.03); }
      }
      const down = still || !last ? 0 : clamp(1 - Math.abs(s - last - 0.06) / 0.2), on = [true, last < C[0], last >= C[0]];
      [-0.42, 0.13, 0.51].forEach((x, i) => { const p = on[i] ? down : 0; at(SPLIT * PER + i, x, -0.74 - p * 0.03, 0.2 - p * 0.05); at(SPLIT * PER + 3 + i, p > 0.1 ? x : GONE, -0.74 - p * 0.03, 0.2 - p * 0.05); });
      send(SPLIT * PER + 6);
    },
    reach: [1.06, 0.98, 0.94],
    turn: sway(0.1, -0.1, 0.24, 0.3),
  };

  // the launcher, and the bar in it goes from row to row
  const launcher = {
    needs: need(...ROWS.map(([, file]) => file).filter(Boolean)),
    make() {
      const front = ink(1.3, 1.52, (c, w, h) => {
        edge(c, 0, 0, w, h, 34, 7, 0.55, 1); edge(c, 34, 34, w - 68, 96, 20, 5, 0.4, 0.8);
        c.strokeStyle = c.fillStyle = tint(0.9, 1); c.lineWidth = 8; c.beginPath(); c.arc(84, 78, 17, 0, 7); c.moveTo(97, 91); c.lineTo(111, 105); c.stroke(); c.fillRect(136, 56, 5, 52);
      }, 650), rows = ROWS.map(([name, file]) => ink(1.16, 0.2, (c, w, h) => {
        if (file) logo(c, file, 26, 14, 72, 0.05, 1); else { edge(c, 28, 16, 68, 68, 16, 6, 0.05, 1); mono(c, name === 'mste' ? 'm' : '>', 46, h / 2 + 1, 52, 0.05, 1); }
        mono(c, name, 134, h / 2 + 2, 62, 0.97, 1, 700);
      }, 580)), light = ink(1.18, 0.22, (c, w, h) => { edge(c, 0, 0, w, h, 24, 7, 0.65, 1); }, 590);
      let n = 0;
      return build([
        ...behind(26),
        [20, () => { const [x, y, c, b] = front(); dot(x, y, 0.2 + fuzz() * 0.012, c, b * 1.3, 0.1); }],
        [42, () => { const i = n++ % 5, [x, y, c, b] = rows[i](); dot(x, y, fuzz() * 0.01, c, b * 1.35, 0.1, 8 + 10 * i); }],
        [11, () => { const [x, y, c, b] = rnd() < 0.7 ? light() : [(rnd() - 0.5) * 1.15, (rnd() - 0.5) * 0.2, 0.65, 0.45]; dot(x, y, fuzz() * 0.008, c, b * 1.3, 0.1, 58); }],
      ], 0.1);
    },
    step(dt, still, t) {
      const on = still ? 1 : Math.floor(t / 1.2) % 5, y = (i) => 0.34 - i * 0.232;
      for (let i = 0; i < 5; i++) at(i, 0, y(i), i === on ? 0.33 : 0.21);
      at(5, 0, y(on), 0.27);
      send(6);
    },
    reach: [1.06, 0.8, 0.8],
    turn: sway(0.06, -0.08, 0.3, 0.32),
  };

  // Notifications come in at the top right, and push the one before down. They say what the scripts in the dotfiles say
  const CARD = [1.56, 0.46], ON = 2600, STAY = 3.6;
  const notification = {
    needs: need(),
    make() {
      const name = walls.name(walls.current()), shot = `${new Date().toLocaleString('sv', { timeZone: 'Europe/London' }).replace(' ', '-').replace(/:/g, '')}_screenshot.png`, short = (s) => (s.length > 17 ? `${s.slice(0, 16)}…` : s);
      const card = (title, text, icon) => grains(...CARD, ON, (c, w, h) => { edge(c, 0, 0, w, h, 36, 7, 0.62, 1); edge(c, 34, 47, 136, 136, 22, 7, 0.05, 1); c.fillStyle = c.strokeStyle = tint(0.05, 1); c.lineWidth = 9; icon(c); mono(c, title, 204, 80, 56, 0.97, 1, 800); mono(c, short(text), 204, 154, 50, 0.5, 0.85, 700); });
      const list = [
        ...card('wallpaper set', name, (c) => { c.beginPath(); for (const p of [[40, 166], [80, 104], [108, 138], [126, 120], [164, 166], [164, 177], [40, 177]]) c.lineTo(...p); c.fill(); c.beginPath(); c.arc(132, 82, 13, 0, 7); c.fill(); }),
        ...card('screenshot', shot, (c) => { c.beginPath(); for (const [x, y, a, b] of [[62, 75, 1, 1], [142, 75, -1, 1], [62, 155, 1, -1], [142, 155, -1, -1]]) { c.moveTo(x + a * 24, y); c.lineTo(x, y); c.lineTo(x, y + b * 24); } c.stroke(); }),
      ];
      notification.list = list;
      return build([...behind(24), words(76, 0, list, 1.3)], 0.1);
    },
    step(dt, still, t) {
      const { list } = notification, s = still ? 0.6 : t / STAY, turn = Math.floor(s), k = still ? 0.5 : s - turn, half = list.length / 2;
      for (let j = 0; j < 2; j++) { // the one that comes, and the one before, which leaves in the end
        const comes = turn % 2 === j, x0 = WIDE - 0.05 - CARD[0] / 2 + (comes ? 0.24 * (1 - ease((k - 0.06) / 0.14)) : 0), y0 = 0.33 - (comes ? 0 : 0.54 * ease(k / 0.09)), there = comes ? (k - 0.06) / 0.1 : (0.98 - k) / 0.16; // it gathers, and crumbles
        for (let i = 0; i < half; i++) { const p = list[j * half + i], x = x0 + p[0]; at(j * half + i, x < WIDE && frac(i * 0.618) < there ? x : GONE, y0 + p[1], comes ? 0.26 : 0.18); }
      }
      send(list.length);
    },
    reach: [1.06, 0.66, 0.66],
    turn: sway(0.06, -0.1, 0.26, 0.3),
  };

  // picom: windows you can see through. What is behind the one in front is out of focus, and its corners are round
  const GLASS = [1.06, 0.74], TEXT = 5200;
  const picom = {
    needs: need(),
    make() {
      const front = ink(...GLASS, (c, w, h) => { edge(c, 0, 0, w, h, 46, 8, 0.75, 1); logo(c, 'archlinux', 38, 40, 46, 0, 1); mono(c, '~ > picom', 104, 64, 56, 0.97, 1, 700); }, 530);
      picom.blur = Array.from({ length: TEXT }, () => [fuzz() * 0.075, fuzz() * 0.075]);
      return build([
        ...behind(18),
        dots(50, 0, TEXT, (i) => [i % 5 < 3 ? 0.1 : 0.4, 1.1]),
        [32, () => { const [x, y, c, b] = front(); dot(x, y, fuzz() * 0.01, c, b * 1.45, 0.1, 8 + 10 * TEXT); }],
      ], 0.1);
    },
    step(dt, still, t) {
      const s = still ? 2.2 : t, cx = 0.3 + Math.sin(s * 0.42) * 0.24, cy = -0.24 + Math.sin(s * 0.31 + 1) * 0.2, w = GLASS[0] / 2, h = GLASS[1] / 2;
      for (let i = 0; i < TEXT; i++) {
        const p = pane(3, i, [-0.92, 0.55, 0.5, -0.5], 1.2);
        if (!p) { at(i, GONE, 0, 0); continue; }
        const under = Math.abs(p[0] - cx) < w && Math.abs(p[1] - cy) < h, [a, b] = picom.blur[i];
        at(i, under && i & 1 ? GONE : p[0] + (under ? a : 0), p[1] + (under ? b : 0), 0);
      }
      at(TEXT, cx, cy, 0.24);
      send(TEXT + 1);
    },
    reach: [1.06, 0.68, 0.68],
    turn: sway(0.08, -0.05, 0.3, 0.3),
  };

  // pywal16: the wallpaper, the colours taken from it, and the desktop in them
  let palettes = null;
  const DROPS = 480, PIC = 0.64;
  const pywal16 = {
    needs: () => Promise.all([need()(), palettes || (window.Desk?.file?.('/wallpapers/palettes.json') ?? fetch('/wallpapers/palettes.json').then((r) => r.json())).then((all) => { palettes = all; }, () => {})]),
    make() {
      paper = root.dataset.theme === 'light';
      const { palette, piles } = palettes?.[walls.slug(walls.current())] || {}, bright = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11;
      const list = palette || [...(piles || [[90, 90, 90], [140, 140, 140], [200, 200, 200]])].sort((a, b) => bright(a) - bright(b)).slice(-8), many = list.length;
      const own = (rgb) => { const l = Math.max(1, bright(rgb)), k = paper ? Math.min(1, 120 / l) : Math.max(1, 95 / l), deep = paper ? 1.9 : 1; return rgb.reduce((sum, v) => (sum << 8) | Math.max(0, Math.min(255, Math.floor((l + (v - l) * deep) * k))), 0); }, colours = list.map(own), shine = paper ? 1.05 : 1.15; // on a light page they have to be deeper to be seen as colours
      const x = (i) => (i - (many - 1) / 2) * 0.236, UP = 0.58, DOWN = -0.58;
      // each part of the desktop in a colour of its own: which one is the mark
      const desk = ink(PIC * 2, PIC * 1.25, (c, w, h) => {
        const say = (n, a, b, long) => { c.fillStyle = tint(0, 1, n * 20); c.fillRect(a, b, long, 11); }, box = (n, ...p) => edge(c, ...p, 14, 6, 0, 1, n * 20);
        box(6, 14, 12, 200, 34); box(6, 270, 12, 100, 34); box(6, 426, 12, w - 440, 34);
        box(4, 14, 60, 300, h - 74); box(3, 328, 60, w - 342, 160); box(5, 328, 234, w - 342, h - 248);
        [[2, 120], [7, 200], [1, 150], [3, 230], [7, 90], [5, 180], [6, 130], [4, 210]].forEach(([n, long], i) => say(n, 38, 92 + i * 33, long));
        [[7, 170], [2, 220], [6, 130]].forEach(([n, long], i) => say(n, 352, 92 + i * 36, long)); [[1, 200], [7, 140], [4, 90]].forEach(([n, long], i) => say(n, 352, 266 + i * 34, long));
      }, PIC * 1000), mark = (n) => Math.min(many - 1, Math.round(n / 20));
      // where a drop of each colour comes from, and the part of the desktop it goes to
      const near = (c) => { let best = null, least = Infinity; for (let i = 0; pic && i < 90; i++) { const a = rnd() * W, b = rnd() * H, k = spot(a, b), e = Math.hypot(pic.d[k] - list[c][0], pic.d[k + 1] - list[c][1], pic.d[k + 2] - list[c][2]); if (e < least) { least = e; best = [right(a) * PIC, UP + up(b) * PIC]; } } return best || [0, UP]; };
      const goal = (c) => { let p; for (let i = 0; i < 400; i++) { p = desk(); if (mark(p[4]) === c) break; } return [p[0], DOWN + p[1]]; };
      pywal16.drops = Array.from({ length: DROPS }, (_, i) => { const c = i % many; return { from: near(c), by: [x(c) + fuzz() * 0.05, fuzz() * 0.05], to: goal(c), at: rnd() }; });
      const rim = ink(PIC * 2, PIC * 1.25, (c, w, h) => edge(c, 0, 0, w, h, 16, 5, 0.3, 0.7));
      let n = 0;
      return build([
        [pic ? 38 : 0, () => wallpaper(PIC, UP, 0, 1.7)],
        [pic ? 7 : 0, () => wallpaper(PIC, DOWN, -0.12, 0.6)],
        [5, () => { const [a, b, c, l] = rim(), low = rnd() < 0.5; dot(a, b + (low ? DOWN : UP), low ? -0.12 : 0, c, l, 0.1); }],
        [14, () => { const i = upTo(many), [a, b] = circle(0.092 * Math.sqrt(rnd())); dot(x(i) + a, b, 0.1 + fuzz() * 0.01, 0, shine, 0.1, 0, colours[i]); }],
        [24, () => { const [a, b, , , m] = desk(); dot(a, DOWN + b, fuzz() * 0.008, 0, shine * 1.1, 0.1, 0, colours[mark(m)]); }],
        [8, () => { const i = n++ % DROPS; dot(fuzz() * 0.007, fuzz() * 0.007, fuzz() * 0.007, 0, shine * 1.2, 0.2, 5 + 10 * i, colours[i % many]); }],
      ], 0.1);
    },
    step(dt, still, t) {
      pywal16.drops.forEach(({ from, by, to, at: off }, i) => {
        const k = still ? off : frac(t * 0.13 + off), low = k > 0.5, e = ease(k * 2 - (low ? 1 : 0)), a = low ? by : from, b = low ? to : by;
        at(i, mix(a[0], b[0], e), mix(a[1], b[1], e), 0.12 * Math.sin(Math.PI * k) + 0.02);
      });
      send(DROPS);
    },
    reach: [0.98, 1, 1],
    turn: sway(0.05, 0, 0.28, 0.3),
  };

  // a package for Arch, as they lie in the AUR: a box with its logo on the front and the name on the side
  const pack = {
    needs: () => Promise.resolve(outline('archlinux')).catch(() => {}),
    make() {
      const BW = 1.24, BH = 0.92, BD = 0.96, arch = ink(0.62, 0.62, (c, w) => logo(c, 'archlinux', 0, 0, w, 0, 1), 400), says = ink(0.76, 0.26, (c, w, h) => mono(c, 'mste', w / 2 - 168, h / 2, 140, 0.97, 1), 420);
      return build([
        [30, () => dot(...shown(BW, BH, BD, 1), 0.4, 1.15, 0.1)],
        [24, () => dot(...shown(BW, BH, BD, 0), 0.25, 0.34, 0.1)],
        [30, () => { const [x, y] = arch(); dot(x, y - 0.03, BD / 2 + 0.008, 0, 1.35, 0.1); }],
        [12, () => { const [x, y] = says(); dot(BW / 2 + 0.008, y - 0.03, -x, 0.97, 1.4, 0.1); }],
        [9, () => { const x = between(-0.09, 0.09), z = rnd() * (BD + 0.17), seam = rnd() < 0.4; dot(seam ? Math.sign(x) * 0.09 : x, z < BD ? BH / 2 + 0.006 : BH / 2 - (z - BD), z < BD ? z - BD / 2 : BD / 2 + 0.006, 0.7, seam ? 1.1 : 0.55, 0.1); }], // the tape
      ], 0.12);
    },
    reach: [0.98, 0.78, 0.78],
    turn: sway(0.42, -0.62, 0.34, 0.32),
  };

  // files on their way up into a cloud, and down again
  const PUFFS = [[-0.56, -0.02, 0, 0.36], [-0.1, 0.22, 0, 0.5], [0.42, 0.1, 0, 0.4], [0.1, -0.02, 0.1, 0.34], [0.74, -0.1, 0, 0.26]], FLOOR = -0.3, FILES = 5;
  const cloud = {
    make() {
      const file = ink(0.3, 0.38, (c, w, h) => { c.lineWidth = 12; c.strokeStyle = c.fillStyle = tint(0.95, 1); c.beginPath(); for (const p of [[8, 8], [w - 72, 8], [w - 8, 72], [w - 8, h - 8], [8, h - 8]]) c.lineTo(...p); c.closePath(); c.stroke(); c.beginPath(); for (const p of [[w - 72, 8], [w - 72, 72], [w - 8, 72]]) c.lineTo(...p); c.stroke(); for (const [y, long] of [[120, 130], [165, 170], [210, 100]]) c.fillRect(40, y, long, 12); }, 260);
      let n = 0;
      return build([
        [70, () => {
          let p, k;
          do { const [x, y, z, r] = PUFFS[(k = upTo(PUFFS.length))], b = ball(r); p = [x + b[0], Math.max(FLOOR, y + b[1]), z + b[2]]; } while (PUFFS.some(([x, y, z, r], i) => i !== k && Math.hypot(p[0] - x, p[1] - y, p[2] - z) < r));
          const top = (p[1] - FLOOR) / 1.02;
          dot(...p, 0.15 + top * 0.6, 0.45 + top * 0.75, 0.1);
        }],
        [30, () => { const i = n++ % FILES, [x, y, c, b] = file(); dot(x, y, fuzz() * 0.012, i % 2 ? 0.95 : 0.6, b * 1.3, 0.1, 5 + 10 * i); }],
      ], 0.12);
    },
    step(dt, still, t) {
      for (let i = 0; i < FILES; i++) { const k = frac((still ? 0 : t * 0.1) + i / FILES), high = i % 2 ? 1 - k : k; at(i, -0.62 + i * 0.31, -0.98 + ease(high) * 0.98, 0.16 * (i % 2 ? 1 : -1)); }
      send(FILES);
    },
    reach: [1.02, 0.76, 1.2],
    turn: sway(0.08, 0, 0.36, 0.32),
  };
  const CLOSE = { bspwm, waybar: bar(false), polybar: bar(true), launcher, notification, picom, pywal16, package: pack, cloud };

  return { '/uses/': desktop, ...CLOSE };
});
