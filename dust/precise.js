// dust/precise.js — shapes that have to be exactly on time: glare's eye, which blinks in a quarter of a
// second, and what bounces on the page about tennis. Loaded the first time one of them is asked for, like
// things.js, and written the same way. The names have to be in MORE in shapes.js too.

window.Dust.more(({ build, dot, ball, circle, between, fuzz, upTo, oneOf, part, rnd, ink, mono, mul, rx, ry, STILL, X, Y, Z, at, send, pointer, sight, seen, spot, lit, stir }) => {
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

  const bare = (e) => e.target.matches?.('#dust, html, body, main, .ws'); // the pointer is on the dust, not on something of the page

  // Every dot hangs on a spring (MOVE in dust.js), so what moves fast would come late and miss half of a
  // blink. This works out for each clump the pull that takes it, in this one frame, to exactly where it has
  // to be. `to` has x, y and z of each, as far from where it rests. The 34 and 10.2 are the spring's
  function onTime(rest) {
    const n = rest.length / 3, to = new Float64Array(n * 3), was = new Float64Array(n * 3), speed = new Float64Array(n * 3);
    let last = 0, age = 0;
    return {
      to,
      go(dt, still) {
        const now = performance.now(), fresh = now - last > 250;
        age = fresh ? 0 : age + dt;
        last = now;
        const sure = !still && age > 0.95, per = 1 / dt, a = per / 34, b = 10.2 / 34; // until then it is still coming together, and the springs are weak
        for (let k = 0; k < 3; k++) for (let i = k, j = 0, axis = [X, Y, Z][k]; j < n; i += 3, j++) {
          const next = to[i] - rest[i], v = fresh ? 0 : speed[i], p = fresh ? next : was[i], fast = (next - p) * per;
          axis[j] = sure ? p + (fast - v) * a + v * b : next;
          speed[i] = fast;
          was[i] = next;
        }
        send(n);
        if (sure) queueMicrotask(() => { // and once the frame is drawn, where they are: under() in dust.js goes by that
          for (let k = 0; k < 3; k++) for (let i = k, j = 0, axis = [X, Y, Z][k]; j < n; i += 3, j++) axis[j] = was[i];
          send(n);
        });
      },
    };
  }

  // A clump of this brightness (0 to 1) at x, y, z. The dimmer it has to be the further back it goes, straight away
  // from you: SOLID in dust.js dims what is further back
  const DEEP = Float32Array.from({ length: 65 }, (_, i) => 0.6 * (0.5 - Math.sin(Math.asin(1 - i / 32) / 3)) - 0.3), AFAR = [0, 0, 1e6];
  let you = AFAR; // where you are, as the shape sees it
  function set(out, i, x, y, z, bright) {
    if (bright < 0.999) { const d = DEEP[clamp(bright, 0, 1) * 64 | 0], k = (you[2] - d) / (you[2] - z); x = you[0] + (x - you[0]) * k; y = you[1] + (y - you[1]) * k; z = d; }
    i *= 3; out[i] = x; out[i + 1] = y; out[i + 2] = z;
  }

  /* ------------------------------------------------------------------
     glare: the eye of the terminal once more, by the rules of eye.rs and of the Brain in main.rs. The noise is
     the same to the bit, so its 22 spikes are as long as they are there. Only the iris is smaller (0.74 there),
     so that the lids leave all of it to be seen
     ------------------------------------------------------------------ */
  const hash = (x, y, z) => {
    let h = Math.imul(x, 0x8da6b343) ^ Math.imul(y, 0xd8163841) ^ Math.imul(z, 0xcb1ab31f);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
    return ((h ^ (h >>> 15)) & 0xffffff) / 0xffffff;
  };
  const noise = (x, y, seed) => {
    const i = Math.floor(x), j = Math.floor(y), u = smooth(0, 1, x - i), v = smooth(0, 1, y - j);
    return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), u), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), u), v);
  };
  // One of its units is E here: the corners of the eye are 1.58 from the middle there and 1.1 here. Places on the
  // ball are angles: `a` round the iris, `al` away from where it looks
  const E = 1.1 / 1.58, BALL = 1.32 * E, IRIS = 0.51, PUPIL = IRIS * 0.36 / 0.74, HALF = 0.6;
  const SPOKES = 112, RINGS = 13, COLS = 64, UP = 17, DOWN = 8, CELL = 0.044, VEIN = 32, STRAY = 24, SPAN = 256, ROWS = 40;
  const column = (x) => clamp((x / 1.1 + 1) / 2 * SPAN, 0, SPAN - 1) | 0, colX = (i) => 1.1 * Math.sin((i / (COLS - 1) - 0.5) * Math.PI), colOf = (x) => (Math.asin(clamp(x / 1.1, -1, 1)) / Math.PI + 0.5) * (COLS - 1);
  const span = Array.from({ length: SPAN }, (_, i) => 1 - ((i + 0.5) / SPAN * 2 - 1) ** 2), steep = span.map((k) => k ** 0.72), flat = span.map((k) => k ** 0.9), band = span.map((k) => 0.24 * (0.1 + 0.9 * Math.sqrt(k)));
  const [top, bottom, over, under] = Array.from({ length: 4 }, () => new Float64Array(SPAN)), torn = new Float64Array(ROWS); // the edges of both lids, how far their dust goes, and what a glitch does to each row
  const [UPPER, LOWER] = [UP, DOWN].map((n) => Array.from({ length: n }, (_, j) => (j / (n - 1)) ** 1.6)); // the rows of a lid, from its edge (0) to where its dust ends (1)
  let white = [], veins = [], spikes = [], signs = [], rest = null, open = null, mover = null, from = {};

  function setup() {
    if (rest) return;
    // the spikes: where the renderer's 22 waves round the iris are highest, and how long each of them is
    const wave = (a) => 22 * a + noise(Math.cos(a) * 3, Math.sin(a) * 3, 4) * 2.4;
    for (let i = 0; i < 4000; i++) {
      const a = i / 4000 * TAU, n = Math.floor(wave(a) / TAU);
      if (Math.floor(wave(a + TAU / 4000) / TAU) > n) spikes.push([a, 0.3 + 0.6 * noise(Math.cos(a) * 4 + 11, Math.sin(a) * 4, 3)]);
    }
    lids({ pitch: 0.5, lid: 1, rage: 0 }); // as wide as they go
    const high = [...top];
    lids({ pitch: -0.5, lid: 1, rage: 0 });
    for (let i = 0; i < 50 * 31; i++) { // a patch in each cell of a grid, not quite in its middle, or you would see the grid
      const x = (i % 50 - 24.5 + 0.5 * (hash(i, 1, 1) - 0.5)) * CELL, y = ((i / 50 | 0) - 12.5 + 0.5 * (hash(i, 2, 1) - 0.5)) * CELL;
      if (y < high[column(x)] && y > bottom[column(x)]) white.push([x / BALL, y / BALL, Math.sqrt(Math.max(0, 1 - (x * x + y * y) / BALL ** 2))]);
    }
    // veins, from the corners inwards: a path over the ball for each, [place, place, …]. Every third one is a fork of the one before
    for (let v = 0; v < 26; v++) {
      const s = v % 2 ? 1 : -1, near = v > 1 && v % 6 > 3 ? veins[v - 2].path : null, path = near ? near.slice(0, 5 + (hash(v, 1, 5) * 6 | 0)) : [[s * mix(1.25, 1.7, hash(v, 2, 5)), mix(-0.55, 0.55, hash(v, 3, 5))]], stop = IRIS + mix(0.08, 0.2, hash(v, 4, 5));
      let [x, y] = path[path.length - 1], turn = near ? 0.8 * (hash(v, 6, 5) - 0.5) : 0;
      for (let n = 0; n < 60 && Math.hypot(x, y) > stop; n++) {
        turn = turn * 0.55 + (hash(v, n, 9) - 0.5) * 1.5;
        const a = Math.atan2(-y * 0.8, -x) + turn;
        x += Math.cos(a) * 0.05; y += Math.sin(a) * 0.05;
        path.push([x, y]);
      }
      const calm = mix(0.78, 1, hash(v, 7, 5)), n = path.findIndex((p) => Math.hypot(...p) < calm); // how near to the iris it comes while the eye is calm
      veins.push({ path, calm: (n < 0 ? path.length : n) / path.length, on: path.map(([u, w]) => { const al = Math.hypot(u, w), k = Math.sin(al) / al; return [u * k, w * k, Math.cos(al)]; }) });
    }
    from = { hole: SPOKES * RINGS, white: SPOKES * RINGS + HOLE.length };
    from.veins = from.white + white.length;
    from.lids = from.veins + veins.length * VEIN;
    from.signs = from.lids + COLS * (UP + DOWN);
    from.glint = from.signs + STRAY;
    // the characters a glitch leaves: / \ | < > ! 1 0 #, as strokes
    signs = ['-1-2 1 2', '-1 2 1-2', '0-2 0 2', '1 1.5-1 0,-1 0 1-1.5', '-1 1.5 1 0,1 0-1-1.5', '0 2 0-.7,0-1.6 0-2', '-.8 1.2 0 2,0 2 0-2', '-.9 1.3-.9-1.3,.9 1.3 .9-1.3,-.9 1.3 0 2,0 2 .9 1.3,-.9-1.3 0-2,0-2 .9-1.3', '-.5-2-.3 2,.4-2 .6 2,-1 .7 1 .7,-1-.6 1-.6'].map((s) => s.split(',').map((l) => l.match(/-?[\d.]+/g).map(Number)));
    rest = new Float64Array((from.glint + 1) * 3);
    pose({ yaw: 0, pitch: 0, lid: 1, pupil: HALF, rage: 0, glitch: 0 }, 0, rest);
    open = [top, bottom, over, under].map((l) => l.slice());
    mover = onTime(rest);
  }

  function lids({ pitch, lid, rage }) {
    const lift = pitch * 0.35, high = (0.92 + lift) * (1 - 0.18 * rage) * E, low = (0.68 - lift * 0.35) * (1 - 0.08 * rage) * E, half = lid ** 0.3;
    for (let i = 0; i < SPAN; i++) {
      const shut = -0.22 * low * flat[i];
      top[i] = mix(shut, high * steep[i], lid);
      bottom[i] = mix(shut, -low * flat[i], half);
      over[i] = high * steep[i] + band[i];
      under[i] = -low * flat[i] - band[i];
    }
  }
  // along a vein: 0 where it starts, 1 where it ends
  const trail = ({ on }, k) => { const f = clamp(k, 0, 1) * (on.length - 1), i = Math.min(on.length - 2, f | 0), a = on[i], b = on[i + 1], m = f - i; return [mix(a[0], b[0], m), mix(a[1], b[1], m), mix(a[2], b[2], m)]; };

  // where every clump is for one state of the eye: lid 1 is open and 0 shut, pupil 1 is as wide as usual
  function pose(s, slot, out) {
    lids(s);
    const live = out !== rest;
    you = (live && sight(0, 0)?.[0]) || AFAR;
    for (let r = 0; r < ROWS; r++) torn[r] = s.glitch > 0.01 && hash(r, slot, 7) < s.glitch * 0.3 ? (hash(r, slot, 8) - 0.5) * 0.7 * s.glitch * E : 0; // whole rows, sideways
    const put = (i, x, y, z, bright) => { set(out, i, x, y, z, bright); out[i * 3] += torn[clamp((1.4 - out[i * 3 + 1]) / (0.1 * E), 0, ROWS - 1) | 0]; };
    // or beside the window, however the shape is turned. No further: it has to be back in one frame
    const away = live && sight(innerWidth * (spot().offset[0] < 0 ? -0.12 : 1.12), innerHeight / 2)?.[1], gone = (i) => { for (let k = 0; k < 3; k++) out[i * 3 + k] = (away || rest.subarray(i * 3))[k]; };
    const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch);
    const shade = (k, y) => smooth(0, 0.3 * E, top[k] - y) * smooth(0, 0.1 * E, y - bottom[k]); // the lids cast a soft shadow on the ball

    // the iris and the pupil turn with the ball. A piece that is under a lid lies on the other side of its ring for as long, dim, where nobody can tell
    const hole = Math.min(PUPIL * s.pupil, IRIS * 0.93);
    const onBall = (i, a, b, c, bright) => {
      const q = c * cp - b * sp, x = (a * cy + q * sy) * BALL, y = (b * cp + c * sp) * BALL, k = column(x);
      if (live && (y > top[k] - 0.006 || y < bottom[k] + 0.006)) return false;
      put(i, x, y, 0.3 + 0.17 * (q * cy - a * sy), bright && shade(k, y));
      return true;
    };
    const ring = (i, cos, sin, u, c) => { if (!onBall(i, cos * u, sin * u, c, 1) && !onBall(i, cos * u, -sin * u, c, 0) && !onBall(i, -cos * u, sin * u, c, 0)) gone(i); };
    for (let j = 0; j < RINGS; j++) { const al = mix(hole, IRIS, (j + 0.5) / RINGS), u = Math.sin(al), c = Math.cos(al); for (let i = 0; i < SPOKES; i++) ring(i * RINGS + j, COS[i], SIN[i], u, c); }
    for (let i = 0; i < HOLE.length; i++) { const al = hole * HOLE[i][2]; ring(from.hole + i, HOLE[i][0], HOLE[i][1], Math.sin(al), Math.cos(al)); }

    // the white stands still, but the lids push it along and so does the iris: what it covers is spread out round it, with a dark ring in between
    const gx = sy * cp, gz = cy * cp, near = IRIS + 0.04, rim = IRIS + 0.3, d0 = Math.cos(rim), room = rim * rim - near * near;
    const within = (i, x, y, z, bright) => {
      const k = column(x), hi = top[k] - 0.012, lo = bottom[k] + 0.012;
      y = hi > lo ? clamp(y, lo, hi) : (hi + lo) / 2;
      put(i, x, y, 0.3 + 0.17 * z, bright * shade(k, y));
    };
    for (let i = 0; i < white.length; i++) {
      let [nx, ny, nz] = white[i], bright = 1;
      const d = nx * gx + ny * sp + nz * gz;
      if (d > d0) {
        const al = Math.acos(Math.min(1, d)) / rim, to = Math.sqrt(near * near + al * al * room), k = Math.sin(to) / Math.sqrt(1.000001 - d * d), j = Math.cos(to) - d * k;
        nx = nx * k + gx * j; ny = ny * k + sp * j; nz = nz * k + gz * j;
        bright = 0.42 * smooth(0, 0.3, al); // there are more of them there, so each is fainter
      }
      within(from.white + i, nx * BALL, ny * BALL, nz, bright);
    }
    for (let v = 0, i = from.veins; v < veins.length; v++) for (let n = 0; n < VEIN; n++, i++) {
      const [a, b, c] = trail(veins[v], (n + 0.5) / VEIN * mix(veins[v].calm, 1, s.rage)), q = c * cp - b * sp, x = (a * cy + q * sy) * BALL, z = q * cy - a * sy;
      if (z > 0.15 || !live) within(i, x, (b * cp + c * sp) * BALL, z, (0.7 + 0.3 * s.rage) * smooth(0.1, 0.5, z));
      else { const e = Math.sign(x) * (1.07 - 0.25 * (i * 0.618 % 1)); put(i, e, bottom[column(e)], 0.3, 0); } // turned away: it waits in the corner of the eye
    }

    for (let c = 0, i = from.lids; c < COLS; c++) {
      const x = colX(c), k = column(x);
      for (let j = 0; j < UP; j++) put(i++, x, mix(top[k], over[k], UPPER[j]), 0.35, 1);
      for (let j = 0; j < DOWN; j++) put(i++, x, mix(bottom[k], under[k], LOWER[j]), 0.35, 1);
    }
    for (let i = 0; i < STRAY; i++) {
      if (s.glitch > 0.05 && hash(i, slot, 11) < s.glitch) put(from.signs + i, hash(i, slot, 12) * 2.5 - 1.25, hash(i, slot, 13) * 1.7 - 0.82, 0.42, 1);
      else if (live) gone(from.signs + i); else put(from.signs + i, 0, top[SPAN / 2] + 0.02, 0.3, 0);
    }
    if (top[column(-0.211)] > 0.29 || !live) put(from.glint, -0.211, 0.281, 0.49, 1); else gone(from.glint); // the light stands still, so its glint doesn't turn with the ball
  }
  const COS = [], SIN = [], HOLE = [[1, 0, 0]]; // the pupil: rings of patches
  for (let i = 0; i < SPOKES; i++) { COS.push(Math.cos((i + 0.5) / SPOKES * TAU)); SIN.push(Math.sin((i + 0.5) / SPOKES * TAU)); }
  for (const [n, r] of [[6, 0.27], [12, 0.52], [18, 0.76]]) for (let i = 0; i < n; i++) HOLE.push([Math.cos((i + 0.5) / n * TAU), Math.sin((i + 0.5) / n * TAU), r]);

  // What it does by itself. `link` is how it and the eye in the demo on its page (glare/glare.js) know of each
  // other: while that one runs they blink together, get angry together and look around the same way
  const link = (window.Dust.eye ||= {});
  const me = { yaw: 0, pitch: 0, lid: 1, pupil: 1, rage: 0, glitch: 0, x: 0, y: 0, moved: -9, there: false, to: [0, 0], next: 0, blink: 3, since: -1, again: 0, tear: 0 };
  let line = ''; // what a line of the page that is pointed at asks of it: data-eye="blink"
  document.addEventListener('pointerover', (e) => { line = e.target.closest?.('.doc [data-eye]')?.dataset.eye || ''; });
  // it turns to the pointer, so a moment later there is something else under that, and the page is told once more
  let turning = null;
  addEventListener('pointermove', (e) => { if (e.isTrusted) turning = e.pointerType !== 'touch' && !e.buttons && bare(e) ? e : null; }, { passive: true });
  for (const ev of ['pointercancel', 'page']) document.addEventListener(ev, () => { line = ''; turning = null; });
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { line = ''; turning = null; } });
  // press it, and it gets angry, as the one in the terminal does
  let hold = 0, since = 0;
  addEventListener('pointerdown', (e) => {
    since = 0;
    turning = null;
    if (e.button || !e.isPrimary || !bare(e) || window.Dust.info().scene !== '/glare/' || window.Dust.under(e.clientX, e.clientY) === null) return;
    clearTimeout(hold);
    since = performance.now();
    hold = setTimeout(() => { link.pressed = true; }, e.pointerType === 'mouse' ? 0 : 300); // a finger that stays: a quick one is a tap or a scroll
  });
  for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, () => { clearTimeout(hold); link.pressed = false; });
  addEventListener('click', (e) => { if (e.detail && since && performance.now() - since > 450) e.stopPropagation(); since = 0; }, true); // letting go after that isn't a click on what is under it

  function think(dt, still, t) {
    const lead = !still && performance.now() - link.at < 150 ? link : null, at = pointer(), eased = (speed) => (still ? 1 : 1 - Math.exp(-dt * speed)), chance = (a, b) => a + Math.random() * (b - a);
    if (at && (at[0] !== me.x || at[1] !== me.y)) { [me.x, me.y] = at; me.moved = t; }
    me.rage += ((link.pressed || line === 'rage' ? 1 : 0) - me.rage) * eased(5);
    const rage = Math.max(me.rage, lead ? lead.rage : 0), shake = still ? 0 : 0.004 + 0.02 * rage;
    let there = false;
    // where it looks: at the pointer, or around when that has been still for three seconds
    if (at && line !== 'wander' && (still || t - me.moved < 3)) {
      const m = seen() || STILL, [x, y, z] = [0, 3, 6].map((i) => (m[i] * at[0] + m[i + 1] * at[1]) / E + m[i + 2] * 2); // all of it leans that way already
      const yaw = clamp(Math.atan2(x, z), -0.72, 0.72), pitch = clamp(Math.atan2(y, z), -0.5, 0.5);
      me.yaw += (yaw - me.yaw) * eased(16);
      me.pitch += (pitch - me.pitch) * eased(16);
      there = Math.hypot(yaw - me.yaw, pitch - me.pitch) < 0.01;
    } else if (lead && line !== 'wander') { me.yaw += (lead.yaw - me.yaw) * eased(24); me.pitch += (lead.pitch - me.pitch) * eased(24); } else {
      if (!still && t >= me.next) { me.to = Math.random() < 0.3 ? [0, 0] : [chance(-0.55, 0.55), chance(-0.3, 0.3)]; me.next = t + chance(0.5, 2.4); }
      me.yaw += (me.to[0] - me.yaw) * eased(16);
      me.pitch += (me.to[1] - me.pitch) * eased(16);
    }
    const breath = line === 'pupil' ? 0.45 * Math.sin(t * 2.4) : 0.05 * Math.sin(t * 0.8);
    me.pupil += (clamp(1 + (still ? 0 : breath) - 0.5 * rage, 0.35, 1.6) - me.pupil) * eased(6);
    const pupil = lead && line !== 'pupil' ? clamp(lead.pupil - 0.5 * (rage - lead.rage), 0.35, 1.6) : me.pupil;
    // it blinks: quickly shut, more slowly open, and now and then twice
    if (line !== 'blink') me.again = t;
    if (lead) me.blink = Math.max(me.blink, t + 1);
    if (me.since < 0 && !still && (t >= me.blink || (line === 'blink' && t >= me.again))) { me.since = t; me.again = t + 1.4; }
    let open = 1;
    if (me.since >= 0) {
      const k = (t - me.since) / 0.24;
      if (k >= 1 || still) { me.since = -1; me.blink = t + (Math.random() < 0.15 ? 0.12 : chance(2.5, 6.5)); } else open = k < 0.35 ? 1 - k / 0.35 : smooth(0, 1, (k - 0.35) / 0.65);
    }
    // whole rows tear, and stray characters flicker in
    if (line !== 'glitch') me.tear = t;
    if (!still && ((line === 'glitch' && t >= me.tear) || Math.random() < dt * 0.6 * me.rage)) { me.glitch = chance(0.5, 0.9); me.tear = t + 0.9; }
    me.glitch *= Math.exp(-dt * 3.5);
    const lid = Math.min(open, lead ? lead.lid : 1);
    me.there = there && lid > 0.9 && t - me.moved > 0.08;
    return {
      yaw: me.yaw + chance(-shake, shake), pitch: me.pitch + chance(-shake, shake), pupil, rage, lid, glitch: still ? 0 : Math.max(me.glitch, lead ? lead.glitch : 0),
    };
  }

  const eye = {
    make() {
      setup();
      const [top, bottom, over, under] = open; // as they are at rest, not as a frame in between leaves them
      // a dot of clump i, x and y from its middle. One between two clumps goes with either of them (`some`), so that no gap opens when they move apart
      const by = (i, x, y, ...look) => dot(rest[i * 3] + x, rest[i * 3 + 1] + y, rest[i * 3 + 2], look[0], look[1], look[2], 8 + 10 * i, look[3]);
      const some = (k, most) => clamp(Math.floor(k + rnd()), 0, most), small = PUPIL * HALF;
      const ofIris = (a, al, ...look) => {
        const i = (Math.floor(a / TAU * SPOKES - 0.5 + rnd()) + SPOKES) % SPOKES, j = some(clamp((al - small) / (IRIS - small), 0, 1) * RINGS - 0.5, RINGS - 1), far = Math.sin(mix(small, IRIS, (j + 0.5) / RINGS)), u = Math.sin(al);
        by(i * RINGS + j, (u * Math.cos(a) - far * COS[i]) * BALL, (u * Math.sin(a) - far * SIN[i]) * BALL, ...look);
      };
      return build([
        [18, () => { // the spikes: wide at the pupil, thin at the tip
          const n = upTo(spikes.length), t = 1 - Math.sqrt(rnd());
          part('iris');
          ofIris(((spikes[n][0] + (between(-0.36, 0.36) * (1 - t) + Math.sin(n + t * 4) * 0.12) / 22 * TAU) + TAU) % TAU, mix(PUPIL * HALF, IRIS, t * spikes[n][1]), 1, 1.2, 0.2);
        }],
        [30, () => {
          const a = rnd() * TAU, al = Math.sqrt(mix((PUPIL * HALF) ** 2, IRIS ** 2, rnd())), f = 0.5 + 0.5 * Math.sin(a * 66 + Math.sin(al * 27) * 2);
          part('iris');
          ofIris(a, al, 0.3 + al * 0.95, 0.4 + f * 0.9, f * 0.2);
        }],
        [5, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.062); part('pupil'); by(from.hole + upTo(HOLE.length), x, y, 0.8, 0.009, 0.9, -2.8); }],
        [1, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.02); part('glint'); by(from.glint, x, y, 1, 2.4, 0.4, -1.04); }],
        [20, () => {
          const i = upTo(white.length), dx = between(-0.65, 0.65) * CELL, dy = between(-0.65, 0.65) * CELL, nx = white[i][0] + dx / BALL, ny = white[i][1] + dy / BALL;
          part('white');
          by(from.white + i, dx, dy, 0.1, 0.12 + 0.34 * Math.max(0, -0.42 * nx + 0.57 * ny + 0.71 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))), 0);
        }],
        [5, () => {
          const v = upTo(veins.length), k = rnd() * VEIN, n = some(k - 0.5, VEIN - 1), w = 0.0035 + 0.003 * (1 - k / VEIN);
          const [x, y] = trail(veins[v], k / VEIN * veins[v].calm), [mx, my] = trail(veins[v], (n + 0.5) / VEIN * veins[v].calm);
          part('veins');
          by(from.veins + v * VEIN + n, (x - mx) * BALL + fuzz() * w, (y - my) * BALL + fuzz() * w, 0.9, 0.4 + 0.45 * (1 - k / VEIN), 0.05);
        }],
        [24, () => {
          const x = between(-1.1, 1.1), low = rnd() < 0.44, n = low ? DOWN : UP, f = rnd() < 0.16 ? 0 : rnd() * rnd(), k = f * 0.24, at = column(x), c = some(colOf(x), COLS - 1), j = some(f ** (1 / 1.6) * (n - 1), n - 1), X0 = colX(c), C = column(X0);
          const edge = low ? bottom : top, end = low ? under : over;
          part('lids');
          by(from.lids + c * (UP + DOWN) + (low ? UP : 0) + j, x - X0, mix(edge[at], end[at], f) - mix(edge[C], end[C], (low ? LOWER : UPPER)[j]) + (f ? fuzz() * 0.05 * Math.sqrt(f) : (low ? -1 : 1) * rnd() * 0.012), 0.6 + k, 1.35 - k * 4, 0.15);
        }],
        [0.8, () => {
          const i = upTo(STRAY), [x0, y0, x1, y1] = oneOf(signs[i % signs.length]), k = rnd();
          part('lids');
          by(from.signs + i, mix(x0, x1, k) * 0.016 + fuzz() * 0.002, mix(y0, y1, k) * 0.016 + fuzz() * 0.002, 1, 1.6, 0.1);
        }],
      ], 0.13, true);
    },
    step(dt, still, t) {
      const { to } = mover;
      pose(think(dt, still, t), Math.floor(t * 24), to);
      mover.go(dt, still);
      if (!turning || !me.there) return;
      const e = turning;
      turning = null;
      queueMicrotask(() => e.target.dispatchEvent(new PointerEvent('pointermove', e))); // after the one in go()
    },
    reach: [1.12, 0.92, 0.72],
    turn: () => STILL,
    solid: 1,
    push: 0, // what you point at has to stay where it is
  };

  /* ------------------------------------------------------------------
     tennis: the ball, with a patch on it as big as the pull request's share of the tool. Click it and it bounces
     ------------------------------------------------------------------ */
  const PATCH = [Math.PI / 4, Math.PI / 2], tumbled = [...PATCH], BOUNCE = 0.74; // how it is turned when that patch is in front; and what is left of its speed after a bounce: dropped from 100 inches, a ball has to come back up to between 53 and 58
  const shortest = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  let high = 0, speed = 0, spin = 0, rides = null, down = null;
  addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  addEventListener('click', (e) => {
    if (window.Dust.info().scene !== '/tennis/' || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || !bare(e) || window.Dust.under(e.clientX, e.clientY) === null || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const { offset, size } = spot();
    speed = Math.max(speed, Math.sqrt(24 * clamp((0.86 - offset[1]) / size - 0.85, 0.3, 1.3))); // as high as there is room for
    spin = 2; // any faster and the springs would pull it out of round
    stir();
  });
  const tennis = {
    make() {
      return build([
        [66, () => {
          const p = ball(0.8);
          const flag = (p[1] - p[0]) * Math.SQRT1_2 > 0.8 - 1.6 * 99 / 10224; // a round patch, as much of the ball as the pull request is of tennis: 99 lines of 10,224, without test data and Cargo.lock
          part(flag ? 'flag' : 'tool');
          dot(...p.map((x) => x * (1 + rnd() * rnd() * 0.05)), flag ? 1 : 0.3 + p[1] * 0.3, flag ? 0.9 : 0.35, 0.4, 8);
        }],
        [30, () => {
          const t = rnd() * TAU, a = 0.6, b = 0.2, p = [a * Math.cos(t) + b * Math.cos(3 * t), a * Math.sin(t) - b * Math.sin(3 * t), 2 * Math.sqrt(a * b) * Math.sin(2 * t)], l = Math.hypot(...p) / 0.825;
          dot(...p.map((x) => x / l + fuzz() * 0.021), 1, 1.7, 0.3, 8);
        }],
      ]);
    },
    turn: () => mul(rx(tumbled[0]), ry(tumbled[1])),
    step(dt, still) {
      spin *= Math.exp(-dt * 1.1);
      if (!still) for (let i = 0; i < 2; i++) tumbled[i] += lit()?.includes('flag') ? shortest(tumbled[i], PATCH[i]) * (1 - Math.exp(-dt * 2.5)) : dt * ([0.35, 0.5][i] - [spin, 0][i]);
      if (speed || high) {
        for (let n = 0; n < 8; n++) {
          speed -= 12 * dt / 8;
          high += speed * dt / 8;
          if (high < 0) { high *= -BOUNCE; speed *= -BOUNCE; spin *= 0.8; if (speed < 0.35) high = speed = 0; }
        }
      }
      if (still) high = speed = 0;
      rides ||= onTime(new Float64Array(3));
      rides.to[1] = high;
      rides.go(dt, still);
      const v = seen() || STILL, up = Y[0]; // up in the window, however the ball is turned
      at(0, v[1] * up, v[4] * up, v[7] * up);
      send(1);
    },
    reach: [0.87, 1, 1],
    solid: 2,
  };

  /* ------------------------------------------------------------------
     And a number as the table prints it. What is rounded away drops off, a digit that is rounded up turns into
     the next one, and the decimal point is a ball as well. Dust.round (demos/sigs.js, data-round) says which:
     { text: all of it, all: every way it may be printed, to: the one it is now }
     ------------------------------------------------------------------ */
  const LINE = 0.26, FLOOR = -0.56, FALL = 6.5, POINT = 0.135; // the middle of the number, where things land, how fast, and how big the ball is, in ems
  const WIDE = { '.': POINT * 3, ',': 0.2 };
  // Where its characters stand, in ems from the middle. A digit goes by its place (0 is the ones, -1 the tenths), so
  // one way to print it can be compared with another: the 2 in 2.34e-8 is the 2 in 0.0000000234
  function read(s) {
    const [, plain, power] = s.match(/^([^e]*)(.*)$/i), at = new Map();
    let place = plain.split('.')[0].replace(/\D/g, '').length - 1 + (parseInt(power.slice(1), 10) || 0), x = 0, begun = false;
    [...s].forEach((ch, i) => {
      const wide = WIDE[ch] || 0.6, digit = i < plain.length && /\d/.test(ch);
      begun ||= digit && ch !== '0';
      at.set(digit ? place-- : i >= plain.length ? `e${i}` : ch === ',' ? `,${place}` : ch, { ch, x: x + wide / 2, light: digit && !begun ? 0.42 : 1 }); // zeros in front only say where the point is
      x += wide;
    });
    for (const c of at.values()) c.x -= x / 2;
    return { at, wide: x };
  }

  // a character an em high, in patches small enough for it to be turned and to become another one
  const glyphs = {};
  function glyph(ch, cell) {
    const id = ch + cell;
    if (glyphs[id]) return glyphs[id];
    const cells = new Map(), key = (x, y) => Math.floor(x / cell + 40) * 100 + Math.floor(y / cell + 40);
    const pick = ink(0.6, 1, (g, W, H) => mono(g, ch, 0, H / 2, H, 1, 1), 180);
    for (let i = 0; i < 6000; i++) { const [x, y] = pick(), k = key(x, y), c = cells.get(k); if (c) { c[0] += x; c[1] += y; c[2]++; } else cells.set(k, [x, y, 1]); }
    const spots = [], at = new Map();
    for (const [k, [x, y, n]] of cells) { at.set(k, spots.length); spots.push([x / n, y / n]); }
    const of = (x, y) => at.get(key(x, y)) ?? spots.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - y) < Math.hypot(spots[best][0] - x, spots[best][1] - y) ? i : best), 0);
    return (glyphs[id] = { spots, some: () => { const [x, y] = pick(), i = of(x, y); return [i, x - spots[i][0], y - spots[i][1], 0]; } });
  }
  // and the ball: its patches lie all round it
  const round = { spots: Array.from({ length: 300 }, (_, i) => { const y = 1 - (i + 0.5) / 150, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [r * Math.cos(a) * POINT, y * POINT, r * Math.sin(a) * POINT]; }) };
  const onSeam = ([a, b, z]) => { // the same curve as on the big one, turned so that you see it on both sides
    const x = (a - b) * Math.SQRT1_2, y = (a + b) * Math.SQRT1_2;
    let far = 9;
    for (let k = 0; k < 72; k++) { const t = k / 72 * TAU, p = [0.6 * Math.cos(t) + 0.2 * Math.cos(3 * t), 0.6 * Math.sin(t) - 0.2 * Math.sin(3 * t), 0.692 * Math.sin(2 * t)], l = Math.hypot(...p) / POINT; far = Math.min(far, Math.hypot(p[0] / l - x, p[1] / l - y, p[2] / l - z)); }
    return far < POINT * 0.16;
  };
  round.some = () => { const i = rnd() * 300 | 0; round.seam ||= round.spots.map(onSeam); return [i, fuzz() * POINT * 0.09, fuzz() * POINT * 0.09, round.seam[i] ? 1 : 0]; };

  // where the dust of one character waits inside another: spread over all of it
  function within(from, to) {
    const most = Math.ceil(from.length / to.length), taken = new Uint16Array(to.length);
    return from.map(([x, y]) => { let best = 0, far = 1e9; to.forEach(([a, b], i) => { const d = taken[i] < most ? (a - x) ** 2 + (b - y) ** 2 : 1e8; if (d < far) { far = d; best = i; } }); taken[best]++; return to[best]; });
  }
  const LIES = [1.5, -1.62, 1.66, -1.48, 1.58];
  function laid({ text, all }) {
    const full = read(text), ways = new Map(all.map((s) => [s, read(s)])), em = Math.min(0.62, 2.1 / Math.max(full.wide, ...[...ways.values()].map((r) => r.wide)));
    const cell = clamp(Math.round(1.35 / em) / 100, 0.03, 0.08), items = [], own = new Map(), more = new Set(); // about 3 px
    const add = (key, { ch, x }, it) => { items.push(Object.assign(it, { key, ch, glyph: ch === '.' ? round : glyph(ch, cell), ball: ch === '.', full: x * em, x: x * em, y: 0, a: 0, since: -9, turned: -9, guests: 0 })); return it; };
    for (const [key, c] of full.at) own.set(key, add(key, c, { own: true, k: own.size - full.at.size }));
    // what else can be there: the next digit up, zeros at the end, a 1 in front, commas. Until then its dust is in the character there, or beside it
    for (const r of ways.values()) for (const [key, c] of r.at) {
      if (full.at.get(key)?.ch === c.ch || more.has(key + c.ch)) continue;
      more.add(key + c.ch);
      const host = own.get(key) || [...own.values()].filter((o) => !o.ball).reduce((a, b) => { const by = (o) => Math.abs(o.full / em - c.x) + o.guests * 0.9; return by(b) < by(a) ? b : a; });
      host.guests++;
      add(key, c, { host });
    }
    // where they lie once they have dropped: side by side, the last one furthest to the right, and the ball rolls away from them
    let edge = Math.min(1.1, (full.wide / 2 + 0.2) * em);
    for (const it of [...own.values()].reverse()) {
      if (it.ball) { it.rests = Math.min(it.full - 0.3, edge - 0.18); continue; }
      it.lies = /[-+]/.test(it.ch) ? 0 : LIES[-it.k % 5];
      const across = it.glyph.spots.map(([x, y]) => (x * Math.cos(it.lies) - y * Math.sin(it.lies)) * em), right = Math.max(...across);
      it.rests = edge - right;
      edge -= right - Math.min(...across) + 0.09 * em;
    }
    let n = 0;
    for (const it of items) {
      it.first = n;
      n += it.glyph.spots.length;
      const into = it.host || items.find((o) => o.host === it && o.key === it.key); // and where its own goes when another digit takes the place
      it.tuck = into ? within(it.glyph.spots, into.glyph.spots) : it.glyph.spots;
    }
    const one = { text, full, ways, em, items, rest: new Float64Array(n * 3), t: 0 };
    aim(one, full, true);
    stand(one, 0, true, one.rest);
    one.mover = onTime(one.rest);
    return one;
  }

  // sends every character to where it is when the number is printed like this
  function aim(one, r, now) {
    const { items, em } = one, goes = (it) => !!it.own && !r.at.has(it.key), falls = items.filter((it) => goes(it) && !it.down), wait = falls.length * 0.07;
    one.goal = r;
    one.slides = one.t + (wait && wait + 0.2); // the others close up once those are out of the way
    for (const it of items) {
      const c = r.at.get(it.key), here = c?.ch === it.ch, on = +(here || goes(it));
      if (c) it.home = c.x * em;
      it.light = goes(it) ? 0.5 : c?.light ?? 1;
      if (now) { Object.assign(it, { x: it.home ?? it.full, on, was: on, goes: on, shade: it.light }); continue; }
      if (goes(it) !== !!it.down) { it.from = { x: it.x, y: it.y, a: it.a }; it.down = goes(it); it.since = one.t + (it.down ? (falls.length - 1 - falls.indexOf(it)) * 0.07 : 0); } // the last one first
      if (on !== it.goes) { it.was = it.on; it.goes = on; it.turned = one.t + (on && wait ? wait + 0.25 : 0.05); }
    }
    // a digit and the one that takes its place change together
    for (const it of items) if (it.host?.key === it.key && it.turned > one.t) it.host.turned = it.turned;
  }
  const above = (h, keeps, t) => { // how high something is, t seconds after it was let go at h. This much of its speed is left after each bounce
    let fall = Math.sqrt(2 * h / FALL), v = FALL * fall;
    if (t < fall) return h - FALL * t * t / 2;
    for (t -= fall, v *= keeps; v > 0.1; v *= keeps) { fall = 2 * v / FALL; if (t < fall) return v * t - FALL * t * t / 2; t -= fall; }
    return 0;
  };
  function stand(one, dt, still, out) {
    const { em, items } = one, soon = still ? 1 : 1 - Math.exp(-dt * 7), t = still ? 1e4 : one.t;
    const low = (it, a) => { // how far it reaches below its middle, turned like this
      if (it.ball) return POINT * em;
      const c = Math.cos(a), s = Math.sin(a);
      let least = 0;
      for (const [x, y] of it.glyph.spots) least = Math.min(least, x * s + y * c);
      return -least * em;
    };
    you = (out !== one.rest && sight(0, 0)?.[0]) || AFAR;
    for (const it of items) {
      const stands = LINE + (it.ball ? (POINT - 0.365) * em : 0), age = t - it.since;
      if (it.down && age > 0) {
        // it tumbles and stays lying there, in its order. The ball goes on bouncing, and rolls a little
        const h = Math.max(0, it.from.y - FLOOR - low(it, it.from.a));
        const k = it.ball ? 1 - Math.exp(-age * 1.1) : smooth(0, 1.5 * Math.sqrt(2 * h / FALL) + 0.05, age);
        it.a = mix(it.from.a, it.ball ? (it.from.x - it.rests) / (POINT * em) : it.lies, k); // a ball that rolls so far has turned so far
        it.x = mix(it.from.x, it.rests, k);
        it.y = FLOOR + low(it, it.a) + above(h, it.ball ? BOUNCE : 0.3, age);
      } else if (it.from && !it.down) {
        const k = still ? 1 : smooth(0, 0.5, age);
        it.x = mix(it.from.x, it.home, k); it.y = mix(it.from.y, stands, k); it.a = mix(it.from.a, 0, k);
        if (k >= 1) it.from = null;
      } else if (!it.down) { if (t >= one.slides) it.x += ((it.home ?? it.x) - it.x) * soon; it.y = stands; }
    }
    for (const it of items) {
      it.on = mix(it.was, it.goes, still ? 1 : smooth(0, 0.4, t - it.turned));
      it.shade += (it.light - it.shade) * soon;
      const c = Math.cos(it.a), s = Math.sin(it.a), o = it.host || it, oc = Math.cos(o.a), os = Math.sin(o.a), { spots } = it.glyph;
      for (let i = 0; i < spots.length; i++) {
        const [x, y, z] = spots[i];
        if (it.ball) { // it rolls over towards the left, and you see through none of it
          const u = x * c - y * s, w = x * s + y * c;
          set(out, it.first + i, it.x + u * em * it.on, it.y + w * em * it.on, 0.36 + z * em, it.on * smooth(-0.3, 0.3, z / POINT));
          continue;
        }
        const [a, b] = it.tuck[i], ax = it.x + (x * c - y * s) * em, ay = it.y + (x * s + y * c) * em;
        set(out, it.first + i, mix(o.x + (a * oc - b * os) * em, ax, it.on), mix(o.y + (a * os + b * oc) * em, ay, it.on), 0.36, it.shade * it.on);
      }
    }
  }

  const FIRST = { text: '0.0456789', all: ['0.0457'], to: '0.0457' };
  let shown = null, coming = null, left = -1e9, soon = 0;
  const number = {
    make() {
      const one = laid(window.Dust.number || FIRST), { rest, em, items } = one, many = items.reduce((n, it) => n + (it.ball ? 0 : it.glyph.spots.length), 0);
      const s = build([
        ...items.map((it) => [it.ball ? 5 : 92 * it.glyph.spots.length / many, () => {
          const [i, x, y, seam] = it.glyph.some(), at = (it.first + i) * 3, front = it.ball || rnd() < 0.62;
          dot(rest[at] + x * em, rest[at + 1] + y * em, rest[at + 2] - (front ? 0 : rnd() * 0.2), it.ball ? seam : clamp(0.62 + it.full * 0.42, 0.1, 1), it.ball ? 0.5 + seam * 1.2 : front ? 0.95 : 0.3, front ? 0.25 : 0, 8 + 10 * (it.first + i));
        }]),
        [3, () => { const x = fuzz() * 1.15; dot(x, FLOOR - 0.012 + fuzz() * 0.004, between(-0.1, 0.3), 0.3, 0.55 * (1 - Math.abs(x) / 1.2), 0); }],
      ], 0.12, true);
      if (s.place) coming = Object.assign(s, { one }); // else it is only a small one, for a ring
      return s;
    },
    step(dt, still) {
      const now = performance.now(), here = now - left < 600, { text, to } = window.Dust.number || FIRST;
      left = now;
      if (coming && !coming.more) { shown = coming.one; shown.read = here ? 0.9 : 1.9; coming = null; } // the dust has turned into it. First you can read all of it
      if (!shown) return;
      const one = shown;
      if (!here && one.t > 0) { one.t = 0; one.read = 1.9; for (const it of one.items) Object.assign(it, { y: 0, a: 0, down: false, from: null, since: -9, turned: -9 }); aim(one, one.full, true); } // back again: from the beginning
      one.t += dt;
      const want = one.text === text && one.ways.get(to);
      if (want && one.goal !== want && (still || one.t > one.read)) aim(one, want);
      stand(one, dt, still, one.mover.to);
      one.mover.go(dt, still);
    },
    turn: () => STILL,
    reach: [1.12, 0.66, 0.72],
    solid: 1,
    push: 0.3,
  };
  // The page is about this number now, or this way to print it. Not every one the pointer runs over
  window.Dust.round = (n) => {
    const was = window.Dust.number;
    clearTimeout(soon);
    if (was?.text === n.text && was.to === n.to && was.all.length === n.all.length) return;
    const go = () => { window.Dust.number = n; if (shown?.text === n.text && shown.ways.has(n.to) && !coming) window.Dust.settle(); else window.Dust.remake('sigs', {}); };
    if (window.Dust.info().scene !== 'sigs' || was?.text === n.text) go(); else soon = setTimeout(go, 110);
  };

  return { '/glare/': eye, '/tennis/': tennis, sigs: number };
});
