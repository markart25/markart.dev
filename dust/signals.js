// dust/signals.js: two of my boards and what reaches them through the air. The handheld GPS lies under the
// satellites it listens to, and shows what the demo on its page shows. The Pico takes one lookup after another.
// Written like things.js, and loaded when one of the two is asked for.

window.Dust.more(({ build, small, dot, ball, circle, globe, add, between, fuzz, side, upTo, oneOf, part, group, rnd, mul, rx, ry, sway, PART, at, send, lit, land, sun, sight }) => {
  const TAU = Math.PI * 2, DEG = Math.PI / 180;
  const mix = (a, b, k) => a + (b - a) * k;
  const away = (i) => at(i, 30, 0, 0); // out of the window. For groups 5 + 10n, which go there at once
  const gone = new Float32Array(16384); // how far something was along its way the last time

  /* ------------------------------------------------------------------
     The handheld GPS
     ------------------------------------------------------------------ */
  // Each of the four systems its receiver hears, with three satellites on one of its orbits. How high they fly (next to
  // each other: the earth is drawn too big), how far the orbit is tilted and how often a day they go round are the real
  // ones. The way each orbit is turned was picked so that four or more are always over the horizon of the pin
  const EARTH = 0.47, SKY = [['gps', 1.02, 55, 169, 9, 2, 1], ['glonass', 0.98, 64.8, 128, 47, 17 / 8, 0.35], ['beidou', 1.072, 55, 297, 9, 13 / 7, 0.7], ['galileo', 1.137, 56, 225, 41, 17 / 10, 0.02]]
    .map(([name, r, tilt, node, first, pace, tone]) => ({ name, r, tilt: tilt * DEG, node: node * DEG, first: first * DEG, pace, tone }));
  const SATS = SKY.flatMap((o) => [0, 1, 2].map((k) => ({ o, from: o.first + k * TAU / 3, on: 0 })));
  const PIN = [86.925 * DEG, 27.9881 * DEG], TALL = 0.13; // the summit of Mount Everest (EXAMPLE in demos/gps.js)
  let ground = null; // where the land is on the map, half a degree to a pixel, and which of it lies by the sea
  function world() {
    if (ground) return ground;
    const { d, w, h } = land(), all = [], coast = [], dry = (x, y) => d[(y * w + (x + w) % w) * 4];
    for (let y = 1; y < h - 1; y++) {
      const wide = Math.cos((y / h - 0.5) * Math.PI);
      for (let x = 0; x < w; x++) if (dry(x, y) && Math.random() < wide) { all.push([x, y]); if (!(dry(x - 1, y) && dry(x + 1, y) && dry(x, y - 1) && dry(x, y + 1))) coast.push([x, y]); }
    }
    const on = (list) => () => { const [x, y] = oneOf(list); return globe((x + rnd()) / w * TAU - Math.PI, (0.5 - (y + rnd()) / h) * Math.PI, EARTH); };
    return (ground = { land: on(all), coast: on(coast) });
  }
  function daylight() { // 1 where it is day now, 0 where it is night
    const s = sun();
    return (p) => { const k = Math.max(0, Math.min(1, ((p[0] * s[0] + p[1] * s[1] + p[2] * s[2]) / EARTH + 0.12) / 0.3)); return k * k * (3 - 2 * k); };
  }
  const CLOSE = [44, 208, 57, 341].map((a) => a * DEG); // where one of each is in the small copy: beside the earth, clear of each other
  const spin = ([x, y, z], n) => [x * Math.cos(n) + z * Math.sin(n), y, z * Math.cos(n) - x * Math.sin(n)];
  // at angle a of its orbit: out from the earth, across the orbit and along it
  const frame = ({ tilt, node }, a) => { const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt); return [spin([c, s * st, -s * ct], node), spin([0, ct, st], node), spin([-s, c * st, -c * ct], node)]; };
  // a satellite is a box between two wings of three solar panels: [out, across, along, how bright]
  const SKIN = 360, skin = Array.from({ length: SKIN }, (_, i) => {
    const r = () => Math.random() * 2 - 1, s = i % 2 ? 1 : -1, edge = () => (Math.random() < 0.5 ? -1 : 1);
    if (i < SKIN * 0.3) { const p = [r(), r(), r()], a = i % 3; p[a] = s; if (i % 9) p[(a + 1 + (i >> 1) % 2) % 3] = edge(); return [p[0] * 0.0225, p[1] * 0.026, p[2] * 0.0225, 1.4]; }
    const rim = i % 7 > 1, long = Math.random() < 0.6;
    return [0, s * (0.054 + (i >> 1) % 3 * 0.0423) + (rim && !long ? edge() : r()) * 0.0194, (rim && long ? edge() : r()) * 0.0324, rim ? 1.3 : 0.55];
  });
  const flown = ([out, across, along], r, [a, b, c], k = 1) => [0, 1, 2].map((q) => out[q] * (r + a * k) + across[q] * b * k + along[q] * c * k);
  // How far what is at p is behind the edge of the earth or of the device: less than 0 and you see it
  let eye = [0, 0, 9]; // where you look from
  function behind([x, y, z]) {
    const [ex, ey, ez] = eye, dx = x - ex, dy = y - ey, dz = z - ez, k = -(ex * dx + ey * dy + ez * dz) / (dx * dx + dy * dy + dz * dz);
    const f = ((place[1] - ey) * sl + (place[2] - ez) * cl) / (dy * sl + dz * cl), v = (ey + f * dy - place[1]) * cl - (ez + f * dz - place[2]) * sl;
    return Math.max(k < 1 ? EARTH - Math.hypot(ex + k * dx, ey + k * dy, ez + k * dz) : -1, Math.min(42 * MM - Math.abs(ex + f * dx - place[0]), 31 * MM - Math.abs(v)));
  }

  // letters as such a display writes them, 5 by 7: a character, then its rows in base 32
  const GLYPHS = Object.fromEntries('0ehjlphe14c4444e2eh1248v3v2421he426aiv225vgu11he668guhhe7v1248888ehhehhe9ehhf12c:0cc0cc0.00000cc-000v000/01248g0(2488842)8422248AehhhvhhCehgggheIe44444eLggggggvNhhpljhhRuhhukihSfgge11uTv444444UhhhhhheXhha4ahha00e1fhfc00egghed11djhhfe00ehvgef698s888g0fhhf1ehggmphhhi40c444ekggikokilc44444em00qllhhn00mphhho00ehhhep00uhuggs00ege1ut88s8896u00hhhjdv00hhha4w00hhllax00ha4ah'.match(/.{8}/g).map((g) => [g[0], [...g.slice(1)].map((row) => parseInt(row, 32))]));

  // the device, in millimetres from its middle. It leans back
  const MM = 0.0236, LEAN = 0.5, cl = Math.cos(LEAN), sl = Math.sin(LEAN);
  const lay = ([x, y, z]) => [x * MM, (y * cl + z * sl) * MM, (z * cl - y * sl) * MM];
  const CELL = 0.655, ROW = 0.86, TEXT = [-47.5 * CELL, 13 + 8.5 * ROW]; // a dot of the display, and where the first one is
  const LEFT = 1.4, RIGHT = 16.6, pin = (side, n) => [side, -26.1 + n * 2.54, 3]; // the XIAO's pins, from its USB socket up: 5V GND 3V3 D10 to D7, and D0 to D6
  // the wiring table on the page: its name there, from, past, to, how light
  const WIRES = [
    ['tx', [-10, -14.5, 6], [3, -11, 15], pin(RIGHT, 3), 1], ['sda', [10.3, -4, 3], [15, -8, 12], pin(RIGHT, 4), 0.85], ['scl', [12.8, -4, 3], [19, -6, 12], pin(RIGHT, 5), 0.7],
    ['3v3', [-10, -18.5, 6], [-4, -19, 11], pin(LEFT, 2), 0.5], ['5v', [5.2, -4, 3], [-6, -10, 13], pin(LEFT, 0), 0.35], ['d1', [25, -21.5, 3], [21, -23, 8], pin(RIGHT, 1), 0.9],
    ['gnd', [-10, -21.5, 6], [-4, -23.5, 11], pin(LEFT, 1), 0.08], ['gnd', [7.7, -4, 3], [-4, -9, 12], pin(LEFT, 1), 0.08], ['gnd', [26, -24.5, 3], [13, -36, 6], pin(LEFT, 1), 0.08],
  ];
  const ON = [[-40, 40, -4, 30], [-40.5, -6.5, -29, -8], [0.1, 17.9, -29, -8], [23.7, 36.3, -24.8, -12.2]], bare = (x, y) => !ON.some(([l, r, b, t]) => x > l && x < r && y > b && y < t); // what lies on the protoboard hides it
  const along = ([, a, b, c], k) => lay([0, 1, 2].map((i) => (1 - k) ** 2 * a[i] + 2 * k * (1 - k) * b[i] + k * k * c[i]));

  const KEYS = 1280, LIT = 2, SAT = LIT + KEYS, CALLS = 5, CALL = SAT + SATS.length * SKIN, STEM = 25, NEEDLE = CALL + SATS.length * CALLS, BYTES = 6, BYTE = NEEDLE + STEM, ALL = BYTE + BYTES;
  const START = 0.41; // it begins at a moment when no satellite is in front of another one
  let sky = START, pace = 1, turned = -1, tall = 0, was = -9, began = 0, looked = -1, painted = '', place = [0, -1.35, 0.34], rising = false; // rising: on a phone, where there is less height, the earth comes up behind the device
  const phone = () => !document.documentElement.classList.contains('desk');
  let shows = { text: '', hue: '', fix: true, down: false }, lcd = null, drawn = '';
  const dark = new Uint8Array(KEYS);
  // The display is lit evenly, or you couldn't read it. A slow computer draws only the first of the dots (dust.js), so they
  // are laid in the order they are drawn in: that way a half or a third of them is even as well
  function* lightUp({ place, look }, own) {
    const on = (v, by) => (v + by < 1 ? v + by : v + by - 1), A = 0.7548777, B = 0.5698403;
    let p = 0.5, q = 0.5, u = 0.5, v = 0.5, n = 0, x, y;
    for (let k = 0; k < place.length; k += 4) {
      if (!(k & 4095)) yield;
      if (look[k + 3] !== own) continue;
      if (place[k + 3] === 8) { // round the letters and between their rows
        let col, row;
        do {
          x = p * 68 - 34; y = 22.4 - q * 18.8; p = on(p, A); q = on(q, B);
          col = Math.floor((x - TEXT[0]) / CELL); row = Math.floor((TEXT[1] - y) / ROW);
        } while (col >= 0 && col < 95 && col % 6 < 5 && row >= 0 && row < 17 && row % 9 < 8);
      } else { // one of the dots a letter is made of, which is dark when there is one
        const i = n * 787 % KEYS, c = i % 40, letter = Math.floor(i / 40);
        x = TEXT[0] + (letter % 16 * 6 + c % 5 + u) * CELL;
        y = TEXT[1] - (Math.floor(letter / 16) * 9 + Math.floor(c / 5) + v) * ROW;
        place[k + 3] = 5 + 10 * (LIT + i);
        if (++n % KEYS === 0) { u = on(u, A); v = on(v, B); }
      }
      place[k] = x * MM; place[k + 1] = (y * cl + 8 * sl) * MM; place[k + 2] = (8 * cl - y * sl) * MM; // as lay() does it, but this is for thousands at once
    }
  }
  function look() { // the demo's screen, its colour, its button and its fix. Without the demo: the first screen, with one
    const host = document.getElementById('gps-demo');
    lcd = host?.querySelector('.gps-lcd');
    const lines = lcd ? [...lcd.children].map((s) => s.textContent) : ['Lat:27.98810', 'Lng:86.92500'];
    shows = { text: lines.map((l) => l.slice(0, 16).padEnd(16)).join(''), hue: lcd?.style.getPropertyValue('--bl') || '0, 160, 255', fix: !lcd || host.querySelector('[data-fix]').checked, down: !!host?.querySelector('.gps-btn.is-down') };
  }

  const gps = {
    make() {
      const one = small(); // one of many: only the sky, standing still
      look();
      if (!one) { painted = shows.hue; rising = phone(); }
      const own = shows.hue.split(',').reduce((n, v) => (n << 8) | Number(v), 0), earth = world(), day = daylight();
      const above = (f) => { let p; do p = f(); while (rising && !one && p[1] < -0.02); return p; }; // the rest is behind the device
      const put = (p, colour, bright, size, body = 0, group = 8, ink) => dot(...lay(p), colour, bright, size, group + 10 * body, ink);
      // a solid thing on the board, x and y its middle: its front, its lower side, and most of it at the edges
      const slab = (name, x, y, w, h, z, d, colour, bright = 1, seen = () => true) => () => {
        let low, edge, p;
        do { // steady dots begin with the same numbers again, so each has to end up somewhere
          low = rnd() < d / (d + h) * 0.7; edge = rnd() < 0.62; p = [rnd() - 0.5, low ? -0.5 : rnd() - 0.5, low ? rnd() : 1];
          if (edge && rnd() < w / (w + (low ? d : h))) { if (low) p[2] = upTo(2); else p[1] = side() / 2; } else if (edge) p[0] = side() / 2;
        } while (!seen(x + p[0] * w, y + p[1] * h));
        part(name);
        put([x + p[0] * w, y + p[1] * h, z + p[2] * d], colour, bright * (edge ? 1.3 : low ? 0.6 : 0.3), edge ? 0.1 : 0.03);
      };
      const cap = (from, bright) => () => { const [x, y] = circle(4.9 * Math.sqrt(between(from, 1))); part('button'); put([30 + x, -18.5 + y, 6], 1, bright, 0.08, 1); };
      const s = build([
        ...[[27, earth.land, 0], [9, earth.coast, 0.35]].map(([much, where, more]) => [much, () => { const p = above(where), d = day(p); part(d > 0.5 ? 'day' : 'night'); dot(...(one ? spin(p, -1) : p), 0.32 + d * 0.18, 0.5 + d * 0.6 + more, 0.05, one ? 0 : 1, d * 0.3 - 2); }]),
        [9, () => { part('night'); dot(...above(() => ball(EARTH - 0.005)), 0.1, 0.35, 0.05); }],
        [one ? 1.4 : 0, () => { const head = rnd() < 0.5, p = globe(PIN[0] - 1, PIN[1], head ? EARTH + TALL : between(EARTH, EARTH + TALL)); dot(...(head ? add(p, ball(0.025)) : p), 1, 0.8, 0.12); }],
        [one ? 0 : 1.2, () => { const n = rnd() < 0.55 ? 0 : upTo(STEM); part('summit'); dot(...ball(n ? 0.004 : 0.021), 1, n ? 0.8 : 1, 0.12, 5 + 10 * (NEEDLE + n)); }],
        [one ? 20 : 0, () => { const i = upTo(4), o = SKY[i], p = oneOf(skin); part(o.name); dot(...flown(frame(o, CLOSE[i]), o.r * 0.9, p, 2), o.tone, p[3], 0.05); }],
        [one ? 0 : 20, () => { const i = upTo(SATS.length), j = upTo(SKIN); part(SATS[i].o.name); dot(...ball(0.0045, 0.1), SATS[i].o.tone, skin[j][3], 0.05, 5 + 10 * (SAT + i * SKIN + j)); }],
        [one ? 0 : 1.6, () => { const i = upTo(SATS.length); part(SATS[i].o.name); dot(...ball(0.0075, 0.3), SATS[i].o.tone, 1.4, 0.2, 5 + 10 * (CALL + i * CALLS + upTo(CALLS))); }],
        ...(one ? [] : [
          [6, slab('protoboard', 0, 0, 84, 62, -1.6, 1.6, 0.25, 0.9, bare)],
          [3, () => { let x, y; do { x = -40.6 + upTo(33) * 2.54; y = -29 + upTo(10) * 2.54; } while (!bare(x, y)); const [p, q] = circle(between(0.35, 0.6)); part('protoboard'); put([x + p, y + q, 0], 0.3, 0.8, 0.02); }],
          // the display: its board, its frame and its light, in the grid of the letters and round it (see lightUp)
          [5, slab('lcd', 0, 13, 80, 34, 0, 1.6, 0.45, 0.9)],
          [7, slab('lcd', 0, 13, 72, 25, 1.6, 6.4, 0.6)],
          ...[[16, 5], [12.4, 8]].map(([much, group]) => [much, () => { part('lcd'); put([0, 0, 8], 0, 0.95, 0.05, 0, group, own); }]),
          // the XIAO: its pins, its socket and its chip
          [4, slab('xiao', 9, -18.5, 17.8, 21, 0, 3, 0.75)], [1.6, slab('xiao', 9, -27.4, 9, 6, 3, 3, 0.95)], [1.6, slab('xiao', 9, -17.2, 6, 6, 3, 1, 0.9, 1.1)],
          [2.4, () => { const n = upTo(14), [x, y, z] = pin(n < 7 ? LEFT : RIGHT, n % 7), [p, q] = circle(between(0.5, 0.95)); part('xiao'); put([x + p, y + q, z], 1, 1.4, 0.08); }],
          // the receiver on its board, with its plug
          [3.6, slab('air530', -23.5, -18.5, 34, 21, 0, 1.6, 0.55, 0.95)], [3.6, slab('air530', -27, -18.5, 13, 13, 1.6, 2.6, 0.95)], [1.8, slab('air530', -12.5, -18, 8, 11, 1.6, 4.5, 0.75)],
          [1.6, slab('button', 30, -18.5, 12.5, 12.5, 0, 3, 0.4)], [1.8, cap(0, 0.9)], [1.6, cap(0.86, 1.7)],
          ...WIRES.map((w) => [1.15, () => { part(w[0]); dot(...add(along(w, rnd()), ball(0.004)), w[4], 1.25, 0.06, 8); }]),
          [0.4, () => { part('tx'); dot(...ball(0.013, 0.5), 1, 2, 0.15, 5 + 10 * (BYTE + upTo(BYTES))); }],
        ]),
      ], 0.11, true), { more } = s, rest = lightUp(s, own);
      const light = (until = Infinity) => { let done; do ({ done } = rest.next()); while (!done && performance.now() < until); if (done) delete s.more; };
      if (!one) s.more = (until) => { more(until); if (!s.more) { s.more = light; if (!until) light(); } }; // first all the dots, then the display, a few milliseconds at a time (see grow in dust.js)
      return s;
    },
    step(dt, still, t) {
      if (!(t >= was && t - was < 0.06)) began = t; // it has just come up: a step is never longer than that
      was = t;
      if (still || !(Math.abs(t - looked) < 0.08)) { looked = t; look(); }
      if (painted !== shows.hue) { painted = shows.hue; window.Dust.remake('/handheld-gps/', {}); }
      const formed = still || t - began > 0.8, points = lit() || [], { fix } = shows;
      // the satellites wait while you point at one. With a fix the earth keeps the pin in front, without one it goes round
      pace += ((SKY.some((o) => points.includes(o.name)) ? 0 : 1) - pace) * (1 - Math.exp(-dt * 5));
      if (still) { sky = START; turned = -1; } else {
        sky += dt * 0.12 * pace;
        const off = -1 + Math.sin(t * 0.16) * 0.28 - turned;
        turned += fix ? Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * 2.5)) : dt * 0.12 * pace;
      }

      eye = sight(0, 0)?.[0] || eye;
      const to = spin(globe(...PIN), turned), top = new Map();
      SATS.forEach((s) => { s.at = frame(s.o, s.from + sky * s.o.pace); s.high = s.at[0].reduce((sum, v, q) => sum + v * to[q], 0); top.set(s.o, Math.max(top.get(s.o) ?? -1, s.high)); });
      let n = 0;
      SATS.forEach((s, i) => {
        const [out, across, along] = still ? s.at : frame(s.o, s.from + (sky + 0.036 * pace) * s.o.pace), far = behind(s.at[0].map((v) => v * s.o.r)); // the dots come 0.3 s behind
        for (let j = 0, m = SAT + i * SKIN; j < SKIN; j++, m++) {
          if (far > 0.17 || (far > -0.17 && behind(flown(s.at, s.o.r, skin[j])) > 0)) { away(m); continue; }
          const [a, b, c] = skin[j], r = s.o.r + a;
          at(m, out[0] * r + across[0] * b + along[0] * c, out[1] * r + across[1] * b + along[1] * c, out[2] * r + across[2] * b + along[2] * c);
        }
        const up = fix && (s.o.r * s.high > EARTH + 0.012 || s.high === top.get(s.o)); // over the horizon there, or the last of its kind until the next one is
        if (up) n++;
        s.on = still ? +up : up ? Math.min(1, Math.max(s.on, -0.25 * (i % 4)) + dt / 1.4) : -0.25 * (i % 4); // what it sends sets out one after another
        for (let j = 0; j < CALLS; j++) {
          const m = CALL + i * CALLS + j, k = still ? (j + 0.5) / CALLS : (j / CALLS + t * 0.3) % 1;
          const p = [0, 1, 2].map((q) => mix(s.at[0][q] * (s.o.r - 0.03), to[q] * (EARTH + TALL), k));
          if (!formed || k > s.on || k < gone[m] || behind(p) > 0) away(m); else at(m, ...p);
          gone[m] = k;
        }
      });
      if (fix && lcd && lcd.dataset.view !== `${n}`) lcd.dataset.view = n; // "In view" on the display
      tall += ((fix ? 1 : 0) - tall) * (still ? 1 : 1 - Math.exp(-dt * 4));
      for (let j = 0; j < STEM; j++) if (tall < 0.05 || !formed) away(NEEDLE + j); else { const r = EARTH + TALL * tall * (j ? j / STEM : 1); at(NEEDLE + j, to[0] * r, to[1] * r, to[2] * r); }

      at(0, ...place);
      at(1, ...add(place, lay([0, 0, shows.down ? -2.2 : 0])));
      if (shows.text !== drawn) { drawn = shows.text; for (let i = 0; i < KEYS; i++) dark[i] = (GLYPHS[drawn[Math.floor(i / 40)]]?.[Math.floor(i % 40 / 5)] >> (4 - i % 5)) & 1; }
      for (let i = 0; i < KEYS; i++) if (dark[i] && formed) away(LIT + i); else at(LIT + i, place[0], place[1], place[2]);
      for (let j = 0; j < BYTES; j++) { const m = BYTE + j, k = still ? (j + 0.5) / BYTES : (j / BYTES + t * 0.3) % 1; if (!formed || k < gone[m]) away(m); else at(m, ...add(place, along(WIRES[0], k))); gone[m] = k; } // the module talks all the time, fix or not
      send(ALL);
    },
    part: () => [ry(turned)],
    turn: (t) => mul(rx(rising ? 0 : 0.25), ry(Math.sin(t * 0.2) * 0.14)),
    reach({ w, h }) {
      if (rising !== phone()) window.Dust.remake('/handheld-gps/', {}); // the window got its other layout
      const [y, z, up, down] = rising ? [-0.67, 0.75, 1.02, 1.43] : h / w < 1.1 ? [-1.14, 0.85, 1.08, 2.3] : [-1.35, 0.34, 1.08, 2.62]; // down: with some room left for the outline of the page, on a phone for its buttons
      place = [0, y, z];
      return [1.14, up, down, Math.min((w - 0.16) / 2 / 1.14, h * 0.95 / (up + down))];
    },
    push: 0.15,
    solid: 1,
  };

  /* ------------------------------------------------------------------
     The Pico that answers
     ------------------------------------------------------------------ */
  // Lookups rain down on it. Those on the list are stopped at the board, the others go through. They are the list on its page
  // and the examples to try there, and every drop has its domain for a name: point at one and the rain waits (demos/adblock.js)
  const PICO = '/pico-adblocker/', LISTED = 60, OPEN = 54, RAIN = LISTED + OPEN, WAVE = 90, LAMP = RAIN + WAVE, FLOOR = 0.06, LED = [0.109, 0.16, 0.425];
  let names = null, rain = [], flow = 1, hit = null, roof = 1.1;
  const page = () => (document.querySelector('.ab-list') ? Promise.resolve(document) : fetch(PICO).then((r) => r.text()).then((html) => new DOMParser().parseFromString(html, 'text/html')));
  function gather() {
    const { listed = [], open = [] } = names || {};
    rain = Array.from({ length: RAIN }, (_, i) => {
      const n = i - LISTED, own = n < 0 ? listed[i] : open.length && `${open[n % open.length]}#${n}`; // several of each: the number tells them apart
      return { name: own || (n < 0 ? 'blocked' : 'passed'), stops: n < 0, x: between(-0.7, 0.7), z: between(-0.28, 0.28), y: between(n < 0 ? FLOOR : -1.1, 1.1), pace: between(0.22, 0.38), fell: -1 };
    });
  }
  document.addEventListener('lookup', (e) => { const d = rain.find((r) => r.name === e.detail && r.y > FLOOR); if (d) { d.fell = 0; d.from = d.y; } }); // this one, at once

  const pico = {
    needs: () => names || page().then((doc) => {
      const listed = [...doc.querySelectorAll('.ab-list li')].map((li) => li.textContent), on = (name) => listed.some((d) => name === d || name.endsWith(`.${d}`));
      names = { listed, open: [...doc.querySelectorAll('#ab-demo [data-try]')].map((b) => b.dataset.try).filter((name) => !on(name)) };
      gather();
    }),
    make() {
      if (!rain.length) gather();
      const one = small(), long = rain.map(() => between(0.05, 0.11));
      // a solid thing on the board: the sides you see, lit from above, and its edges
      const thing = (name, x, z, w, h, d, colour, bright, y = 0.035) => () => {
        const k = rnd(), edge = rnd() < 0.34, p = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], a = k < 0.64 ? 1 : k < 0.84 ? 2 : 0;
        if (edge) p[(a + (rnd() < 0.5 ? 1 : 2)) % 3] = rnd() < 0.5 ? -0.5 : 0.5;
        p[a] = k > 0.94 ? -0.5 : 0.5;
        part(name);
        dot(x + p[0] * w, y + (p[1] + 0.5) * h, z + p[2] * d, colour, bright * (edge ? 1.3 : [0.45, 0.8, 0.6][a]), edge ? 0.12 : 0.05);
      };
      const s = build([
        [31, thing('board', 0, 0, 1.5, 0.04, 0.62, 0.42, 0.8, -0.005)],
        [11, () => { // its 40 pins: a hole with a ring round it
          const [x, z] = circle(between(0.013, 0.025));
          part('board');
          dot(-0.69 + upTo(20) * 0.0726 + x, 0.04, side() * 0.27 + z, 1, 1.35, 0.12);
        }],
        [8, thing('chip', 0.02, 0, 0.25, 0.062, 0.25, 0.75, 0.9)], // the RP2350
        [9, thing('wifi', 0.5, 0, 0.3, 0.06, 0.36, 0.62, 0.9)],
        [5, thing('board', -0.7, 0, 0.17, 0.08, 0.23, 0.9, 0.95)], // USB, at the end with pin 1
        [1.5, thing('board', -0.4, -0.1, 0.09, 0.035, 0.12, 0.95, 1)], // BOOTSEL
        // the LED on GPIO 9, which is pin 12: its two legs, its dome, and its light
        [1.2, () => { const k = rnd(); dot(0.109 + side() * 0.018 + fuzz() * 0.003, 0.04 + k * 0.1, 0.265 + k * 0.155 + fuzz() * 0.003, 0.5, 1.1); }],
        [0.8, () => dot(...add(ball(0.042), [0.109, 0.16, 0.42]), 0.9, 0.45)],
        [1.5, () => { const [x, y] = circle(0.044 * Math.sqrt(rnd())); part('led'); dot(...(one ? add([x, y, 0], LED) : [x, y, 0]), 1, 1.6, 0.35, one ? 0 : 5 + 10 * LAMP); }],
        [one ? 0 : 15, () => { const i = upTo(RAIN), k = rnd(); part(rain[i].name); dot(fuzz() * 0.006, k * long[i], fuzz() * 0.006, rain[i].stops ? 0.12 : 0.95, 1.3 - k * 0.8, 0.15, 5 + 10 * i); }],
        [one ? 0 : 1.4, () => dot(...ball(0.005), 0.12, 1.5, 0.1, 5 + 10 * (RAIN + upTo(WAVE)))],
        // the domain typed on the page: one drop that is stopped, one that gets through (falling in dust.js)
        ...[[0.3, 1], [1, 2]].map(([colour, group]) => [one ? 0 : 1, () => { part('board'); dot(...circle(Math.sqrt(rnd())), 1, colour, 1.2, 0.2, group); }]),
      ]);
      // and one name for all that are stopped, one for the others
      if (names && !one) for (const all of ['blocked', 'passed', ...names.open]) group(s, all, rain.filter((d) => (all === 'blocked' ? d.stops : !d.stops && (all === 'passed' || d.name.startsWith(`${all}#`)))).map((d) => d.name));
      return s;
    },
    step(dt, still, t) {
      flow += ((lit()?.some((name) => name.includes('.')) ? 0 : 1) - flow) * (1 - Math.exp(-dt * 7)); // it waits for whoever points at a domain
      rain.forEach((d, i) => {
        const down = still ? 0 : d.pace * flow, end = d.stops ? FLOOR : -roof;
        let ahead = down * 0.3; // the dots come 0.3 s behind
        if (still) d.fell = -1;
        if (d.fell < 0) d.y -= down * dt;
        else { d.fell += dt; d.y = d.from - 1.2 * d.fell ** 2; ahead = 0.72 * d.fell + 0.07; }
        if (d.y < end || d.y > roof + 0.2) {
          if (d.fell >= 0 && d.stops) hit = { t, x: d.x, z: d.z };
          d.fell = -1;
          d.y = roof;
          away(i); // for a frame, or it would fly back up
        } else at(i, d.x, d.y - ahead, d.z);
      });
      // the one you clicked, where it landed. For the LED, dust.js knows what the domain you type and the line you point at make it do
      const late = hit && !still ? t - hit.t : 9, wide = 0.02 + 0.2 * (1 - Math.exp(-late * 6));
      for (let j = 0; j < WAVE; j++) {
        const a = j / WAVE * TAU, x = hit?.x + Math.cos(a) * wide, z = hit?.z + Math.sin(a) * wide;
        if (late < 0.55 && Math.abs(x) < 0.75 && Math.abs(z) < 0.31) at(RAIN + j, x, FLOOR - 0.01, z); else away(RAIN + j);
      }
      if (PART[PICO](t)[2][8] < 1 && late > 0.1) at(LAMP, ...LED); else away(LAMP);
      send(LAMP + 1);
    },
    turn: sway(0.62, -0.4, 0.3, 0.2),
    reach({ w, h }) { const size = Math.min((w - 0.12) / 2 / 0.86, h * 0.55); roof = Math.min(1.1, h * 0.5 / size); return [0.86, 1, 1, size]; },
    push: 0.15,
  };

  return { '/handheld-gps/': gps, [PICO]: pico };
});
