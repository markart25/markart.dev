// dust/now.js — the hourglass on /now/. What is above is what is left of today, UK time, in layers: one for each
// thing on the page, in the same order and colours. Loaded when it is asked for, like things.js.
//
// The sand is a few thousand grains on a grid. In every step each of them goes down if there is room, or else
// slides off to a side, and where down is depends on how the glass is turned. So it heaps up, runs through the
// neck, and pours to the other end when you turn the glass over: drag it up or down, or click it. It turns back
// by itself, and the sand runs until it shows the time again. At midnight it is turned over for the new day.

window.Dust.more(({ N, build, dot, ball, circle, between, fuzz, upTo, side, oneOf, part, rnd, mul, rx, ry, rz, X, Y, Z, at, send, doing, turned, felt, pointer }) => {
  const TAU = Math.PI * 2, GONE = 30, mix = (a, b, k) => a + (b - a) * k, ease = (k) => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };

  /* ---------- the glass ---------- */
  const H = 0.8, NECK = 0.036, WIDE = 0.53, CAP = 0.6;
  const glass = (y) => { // how wide it is inside, y from its middle
    y = Math.abs(y);
    const cone = NECK + 0.93 * (Math.hypot(y, 0.08) - 0.08), dome = WIDE * Math.sqrt(Math.max(0, 1 - (Math.max(0, y - 0.4) / 0.48) ** 2.4));
    return -0.06 * Math.log(Math.exp(-cone / 0.06) + Math.exp(-dome / 0.06));
  };
  const heights = Array.from({ length: 3000 }, () => { let y; do y = Math.random() * H; while (Math.random() * 0.6 > glass(y) + 0.05); return y; }); // as many dots everywhere on it

  /* ---------- the sand ---------- */
  const C = N < 1e5 ? 0.03 : 0.0245, A = Math.ceil(WIDE / C), B = Math.ceil(H / C), ROW = 2 * A + 3, LEVEL = ROW * ROW; // a cell; how many there are from the middle to the sides and to the ends; and from one cell to the next one back, and up
  const who = new Int16Array(LEVEL * (2 * B + 3)).fill(-2), half = new Int8Array(who.length); // who is in a cell: a grain, nobody (-1), or the glass (-2). half: which end it is in, 1 or -1
  const inOrder = (list, of) => Array.from(Float64Array.from(list, (a, i) => Math.round((of(a) + 99) * 1e4) * 1e5 + i).sort(), (v) => list[v % 1e5]); // ten times as fast as sort() with a function
  let up = [], low = []; // the cells of each end, in the order they fill up: a heap, and a hollow over the neck
  for (let y = -B; y <= B; y++) {
    const wide = Math.abs(y) * C > H - C / 2 ? 0 : Math.max(glass(y * C) / C - 0.5, Math.abs(y) < 2 ? 1.5 : 0), R = Math.floor(wide);
    for (let z = -R; z <= R; z++) for (let e = Math.floor(Math.sqrt(wide * wide - z * z)), x = -e; x <= e; x++) {
      const c = (y + B + 1) * LEVEL + (z + A + 1) * ROW + x + A + 1;
      who[c] = -1;
      half[c] = y < 0 ? -1 : 1;
      (y < 0 ? low : up).push([c, x, y, z]);
    }
  }
  [up, low] = [up, low].map((list, i) => inOrder(list, ([, x, y, z]) => y + (i - 0.5) * Math.sqrt(x * x + z * z)));
  const THREAD = 110, FLOW = THREAD + 520, SAND = Math.min(16384 - FLOW, Math.floor(up.length * 0.68));
  const cell = new Int32Array(SAND), kind = new Uint8Array(SAND), stuck = new Uint8Array(SAND), px = new Float32Array(SAND), py = new Float32Array(SAND), pz = new Float32Array(SAND); // where each grain is
  let top = 1, above = 0, due = 0; // the end that is up; how many grains are in it, and how many there should be
  // how much of the day is left, from 1 to 0
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  let read = 0, left = 0;
  const today = () => {
    const now = Date.now();
    if (Math.abs(now - read) > 900) { const [h, m, s] = UK.formatToParts(now).filter((p) => p.type !== 'literal').map((p) => +p.value); read = now; left = 1 - (h * 3600 + m * 60 + s) / 86400; }
    return left;
  };
  function settle() { // as it lies at this time of day
    who.forEach((v, c) => { if (v >= 0) who[c] = -1; });
    top = 1;
    above = due = Math.round(SAND * today());
    const off = () => (Math.random() + Math.random() - 1) * C * 0.55; // or you would see the grid
    inOrder([...up.slice(0, above), ...low.slice(0, SAND - above)], (a) => -a[2]).forEach(([c, x, y, z], i) => { who[c] = i; cell[i] = c; px[i] = x * C + off(); py[i] = y * C + off(); pz[i] = z * C + off(); });
  }

  // the ways a grain can go: to one of the 26 cells round it, the ones furthest down first. There are eight slightly
  // different opinions about which those are, so that they don't all go to the same side
  const AROUND = [];
  for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (let x = -1; x < 2; x++) if (x || y || z) AROUND.push([x, y, z]);
  const jump = AROUND.map(([x, y, z]) => y * LEVEL + z * ROW + x), unit = AROUND.map((d) => d.map((v) => v / Math.hypot(...d))), along = ([x, y, z], g) => x * g[0] + y * g[1] + z * g[2];
  let down = [0, 0, 0], ways = [], level = [], next = 0, turns = 0, awake = 0;
  function aim(g) {
    if (Math.abs(g[1]) > 0.97) g = [0, Math.sign(g[1]), 0]; // sand doesn't mind leaning a little
    if (Math.hypot(...g.map((v, i) => v - down[i])) < 0.03) return false;
    down = g;
    const steep = unit.map((d) => along(d, g)), all = [...unit.keys()];
    ways = Array.from({ length: 8 }, (_, k) => {
      const a = (k + 0.4) / 8 * TAU, by = unit.map((d) => along(d, [g[0] + Math.cos(a) * 0.2, g[1] + Math.sin(a * 3) * 0.05, g[2] + Math.sin(a) * 0.2]));
      return all.filter((d) => steep[d] > 0.5).sort((p, q) => by[q] - by[p]);
    });
    level = all.filter((d) => Math.abs(steep[d]) < 0.3);
    return true;
  }
  const go = (i, d) => { const [x, y, z] = AROUND[d]; who[cell[i] += jump[d]] = i; px[i] += x * C; py[i] += y * C; pz[i] += z * C; stuck[i] = 0; };
  function sift(many) { // so many grains get a turn
    let moved = 0;
    for (let q = 0; q < many; q++) {
      next = (next + 7919) % SAND;
      if ((turns = (turns + 1) & 0xffffff) / SAND + next & stuck[next]) continue; // one that lies fast is asked less often
      const i = next, from = cell[i], list = ways[i & 7], here = half[from], open = here !== top || above > due; // the neck lets through what the time says, and anything the other way
      let k = 0, to = 0, d = 0;
      for (; k < list.length; k++) { to = from + jump[d = list[k]]; if (who[to] === -1 && (half[to] === here || open)) break; }
      if (k === list.length) {
        d = ways[q & 7][(q >> 3) % 4]; // the layers sort themselves: the later ones sink
        const j = who[to = from + jump[d]];
        if (j >= 0 && kind[j] < kind[i] && half[to] === here) { go(i, d); go(j, 25 - d); moved += 0.2; continue; }
        stuck[i] = Math.min(7, stuck[i] * 2 + 1);
        if ((q + i) & 1) continue;
        d = level[(q >> 2) % level.length]; // off to the side, if it goes down from there
        if (who[from + jump[d]] !== -1 || who[from + 2 * jump[d] + jump[list[0]]] !== -1 || half[to = from + jump[d]] !== here) continue;
      }
      if (half[to] !== here) above += here === top ? -1 : 1;
      who[from] = -1;
      go(i, d);
      moved++;
    }
    return moved;
  }
  // how high the sand lies over a point, in the end that is up at the moment (1) or the other one (-1)
  const surface = (x, z, end, high) => {
    let c = (B + 1 + high * (end > 0 ? B - 1 : -1)) * LEVEL + (Math.round(z / C) + A + 1) * ROW + Math.round(x / C) + A + 1;
    for (let n = 1, on = 0; n < B; n++, c -= high * LEVEL) if (who[c] < 0) on = 0; else if (++on > 2) return ((end > 0 ? B : 0) - n + 2.7) * C; // three in a row: one alone is falling
    return end > 0 ? 0 : 0.5 * C - H;
  };
  const heap = (high) => Math.min(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => surface(x * 3 * C, z * 3 * C, -1, high))) + C; // its top, looked for beside what is falling onto it

  /* ---------- the fine sand that runs: a thread of it falls, some slides down the hollow to the neck, some rolls off the top of the heap ---------- */
  const PULL = 2.4, run = Array.from({ length: FLOW }, () => ({ on: false }));
  function start(g, i, t, high) { // heights are counted from the neck, up being where the sand comes from
    const a = Math.random() * TAU, x = Math.cos(a), z = Math.sin(a);
    if (i < THREAD) Object.assign(g, { x: x * 0.004, z: z * 0.004, long: Math.sqrt(2 * (0.07 - heap(high)) / PULL) });
    else {
      const slides = i % 2, r = slides ? 0.05 + 0.24 * Math.random() ** 1.3 : 0.05 + 0.3 * Math.random() ** 1.8, tip = slides ? 0.01 : heap(high), end = surface(x * r, z * r, slides ? 1 : -1, high);
      Object.assign(g, { slides, x, z, r, tip, end: slides ? end : Math.min(end, tip), long: slides && end < 0.02 ? 0 : slides ? 0.7 + r * 3.4 : 0.5 + r * 2.4, hop: slides ? 0 : Math.random() * 0.035 }); // 0: nothing lies there
    }
    g.from = t;
  }
  let ran = 0;
  function flow(t, still) {
    const high = down[1] < 0 ? 1 : -1, runs = Math.abs(down[1]) > 0.93 && (high === top ? above : SAND - above) > 0 ? high : 0; // which end it comes from, 0 if it doesn't
    for (let i = 0; i < FLOW; i++) {
      const g = run[i];
      if (g.on && (t - g.from > g.long || ran !== runs)) g.on = false;
      if (!g.on && runs) { start(g, i, t + 0.02, high); g.on = true; if (!ran || still) g.from -= Math.random() * g.long * (still ? 1 : -1); }
      const s = t - g.from;
      if (s < 0 || !g.on || !g.long) at(i, GONE, 0, 0);
      else if (i < THREAD) at(i, g.x, -high * (still ? PULL * s * s / 2 : PULL * (s * s / 2 + s * 0.3)), g.z); // told ahead of time, as in ahead() in dust.js. That lets it start too low, so it falls from a little higher
      else {
        const k = Math.min(1, s / g.long * 1.2), e = g.slides ? 1 - k * k : 1 - (1 - k) ** 2, r = g.r * e;
        at(i, g.x * r, high * (mix(g.tip, g.end, e) + g.hop * 4 * k * (1 - k)), g.z * r);
      }
    }
    ran = runs;
  }

  /* ---------- turning it over ---------- */
  let over = 0, tipped = 0, roll = 0, rollFrom = 0, rollTo = 0, rolling = 1, way = 1, stay = 0, last = -9; // over: how much further it leans than you have dragged it; roll: how far it has gone round, seen from the front
  const goRound = () => { rollFrom = roll; rollTo += way * Math.PI; rolling = 0; };
  const stands = (t) => { const [yaw, pitch] = turned(); return mul(rz(roll), mul(rx(pitch + over), ry(yaw + t * 0.2))); }; // it always spins about its own axis
  function turnOver(to) { // and a while later it turns back
    if (rolling < 1) return;
    way = to;
    goRound();
    stay = stay ? 0 : last + 3.4;
  }

  /* ---------- point at the glass, beside the sand, and it says how much of today is left. Click it and it turns over ---------- */
  const canvas = document.getElementById('dust'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const inWords = () => { const n = Math.ceil(today() * 1440 - 0.01), h = Math.floor(n / 60); return `${[h && `${h} h`, n % 60 && `${n % 60} min`].filter(Boolean).join(' ')} of today left, UK time`; };
  const onGlass = (e) => { const { scene, asked, base } = window.Dust.info(); return scene === '/now/' && asked === scene && base === scene && e.target.matches?.('#dust, html, body, main') && window.Dust.under(e.clientX, e.clientY) === ''; };
  let there = false, says = false, waits = 0, goes = 0, from = [0, 0]; // there: the pointer is on the glass
  function say(e, words = rolling === 1 && !stay) { // on its head it doesn't measure anything
    clearTimeout(goes);
    if (!e && !there) return;
    there = !!e;
    words &&= there;
    if (words || says) window.Desk?.tip?.(words ? inWords() : '', e || undefined);
    says = words;
    canvas.style.cursor = there && !calm.matches ? 'pointer' : '';
  }
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' && !e.buttons) waits ||= requestAnimationFrame(() => { waits = 0; say(onGlass(e) && e); }); }, { passive: true });
  addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; });
  addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5 || !onGlass(e)) return; // the end of a drag
    const finger = e.pointerType ? e.pointerType === 'touch' : matchMedia('(hover: none)').matches; // Safari doesn't say it
    if (!calm.matches) turnOver((pointer()?.[0] ?? e.clientX - innerWidth / 2) > 0 ? -1 : 1); // the side you press goes down
    say(e, finger || calm.matches); // a finger can't point, so it is told now
    if (finger) goes = setTimeout(say, 3000);
  });
  for (const [on, by] of [[document, 'page'], [window, 'home'], [window, 'ws:switch']]) on.addEventListener(by, () => say());

  const hourglass = {
    make() {
      const names = doing(), n = names.length || 1;
      for (let i = 0; i < SAND; i++) kind[i] = Math.floor(i / SAND * n); // they are counted from the top
      if (!above && !due) settle();
      const runs = kind[Math.max(0, Math.round(SAND * today()) - 1)], colour = (i) => (i + 1) % 5 / 4; // the layer the next grain is from
      const lid = () => { // from the glass outwards
        const k = rnd(), e = side();
        if (k < 0.34) { const [x, z] = circle(CAP + fuzz() * 0.004); return [x, e * (rnd() < 0.5 ? H + 0.012 : H + 0.09), z, 1.35]; }
        if (k < 0.6) { const [x, z] = circle(CAP); return [x, e * between(H + 0.012, H + 0.09), z, 0.7]; }
        const r = k < 0.7 ? 0.47 + fuzz() * 0.004 : Math.sqrt(rnd()) * CAP, [x, z] = circle(r);
        return [x, e * (rnd() < 0.6 ? H + 0.09 : H + 0.012), z, k < 0.7 ? 1.1 : 0.5];
      };
      const post = (y) => 0.011 + 0.017 * Math.exp(-((y / 0.045) ** 2)) + 0.013 * Math.exp(-(((Math.abs(y) - 0.7) / 0.05) ** 2));
      return build([
        [22, () => { const y = side() * oneOf(heights), [x, z] = circle(glass(y) + 0.008); dot(x, y + fuzz() * 0.004, z, 0.35 + y * 0.2, 0.6, 0.05); }],
        [2, () => { const [x, z] = circle(glass(H) + 0.01); dot(x, side() * H + fuzz() * 0.005, z, 0.5, 1.1, 0.08); }],
        [12, () => { const [x, y, z, b] = lid(); dot(x, y, z, 0.6, b, 0.09); }],
        [6, () => { const a = upTo(3) / 3 * TAU, y = between(-H, H), [x, z] = circle(post(y)); dot(Math.cos(a) * 0.54 + x, y, Math.sin(a) * 0.54 + z, 0.5, 1, 0.08); }],
        [53, () => { const i = upTo(SAND), l = kind[i], shine = rnd() < 0.06; if (names[l]) part(names[l]); dot(...ball(C * 0.55, 0.2), colour(l), shine ? 1.7 : between(0.6, 0.95) * (l % 2 ? 0.78 : 1.05), shine ? 0.25 : 0.05, 8 + 10 * (FLOW + i)); }],
        [2.6, () => { if (names[runs]) part(names[runs]); dot(fuzz() * 0.004, fuzz() * 0.035, fuzz() * 0.004, colour(runs), 1.5, 0.1, 5 + 10 * upTo(THREAD)); }],
        [1.4, () => { if (names[runs]) part(names[runs]); dot(fuzz() * 0.004, fuzz() * 0.004, fuzz() * 0.004, colour(runs), 1.6, 0.12, 5 + 10 * (THREAD + upTo(FLOW - THREAD))); }],
      ], 0.1, true);
    },
    step(dt, still, t) {
      const [, pitch] = turned(), back = t - last > dt * 1.5 || t < last; // back: it was another shape in the meantime
      due = Math.round(SAND * today());
      if (still || (back && (rolling < 1 || stay))) { roll = rollFrom = rollTo = still || top > 0 ? 0 : Math.PI; rolling = 1; stay = over = tipped = 0; }
      if (still) { if (Math.abs(above - due) > SAND / 400 || top < 0) settle(); }
      else {
        if (above < due - SAND / 200 && rolling === 1 && !stay && !tipped) { top = -top; above = SAND - above; goRound(); } // a new day
        tipped = tipped ? (pitch * tipped < 0.55 ? 0 : tipped) : Math.abs(pitch) > 0.9 ? Math.sign(pitch) : 0;
        over += (tipped * (Math.PI - 1.1) - over) * (1 - Math.exp(-dt * 6));
        if (rolling < 1) { rolling = Math.min(1, rolling + dt / 1.1); roll = mix(rollFrom, rollTo, ease(rolling)); }
        else if (stay && t > stay) { stay = 0; goRound(); }
      }
      // which way is down, in the glass's own axes. A phone knows better than the screen
      const f = felt?.(), hold = f ? ease((Math.hypot(f[0], f[1]) - 3) / 3) : 0, l = f ? Math.hypot(f[0], f[1]) || 1 : 1, g = hold ? [-f[0] / l * hold, mix(-1, -f[1] / l, hold)] : [0, -1], m = stands(t);
      const aimed = aim([0, 1, 2].map((k) => m[k * 3] * g[0] + m[k * 3 + 1] * g[1]));
      let moved = 0;
      if (!still) {
        if (aimed || above > due + 2) awake = 0.7;
        const many = Math.ceil(SAND * Math.min(3, dt * (awake > 0 ? 110 : 8)));
        moved = sift(many);
        awake = moved > many * 0.0008 ? 0.7 : awake - dt;
      }
      if (back) ran = 0; // or all of the thread would start again at once
      flow(t, still);
      if (moved || back || still) { X.set(px, FLOW); Y.set(py, FLOW); Z.set(pz, FLOW); send(FLOW + SAND); } else send(FLOW);
      last = t;
    },
    solid: 1,
    push: 0.1, // glass is hard
    turn: (t) => { const [yaw, pitch] = turned(); return mul(ry(-yaw), mul(rx(0.16 - pitch), stands(t))); },
    reach: (room) => [0.62, 0.98, 0.98, Math.min(0.62, room.w * 0.7, room.h * (room.h > 1 ? 0.35 : 0.46))], // on a big screen it stands clear of the outline
  };

  return { '/now/': hourglass };
});
