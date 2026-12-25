// dust/globe.js — the globe of the about section: the world as it is at this moment, half of it in daylight,
// with the UK and Russia raised. Loaded when it is asked for, like things.js.
//
// It can be turned by hand: the place you took hold of stays under the pointer, and it runs on when you let go.
// Point at it and it holds still and says what time it is there.

window.Dust.more(({ build, dot, ball, between, rnd, upTo, part, mul, rx, ry, land, sun, sight, lit, stir, letGo }) => {
  const TAU = Math.PI * 2, RAD = Math.PI / 180, W = 720, H = 360; // the map: half a degree to a pixel
  const R = 0.92, HIGH = 1.02 * R; // the ground, and the top of the two countries
  const clamp = (v, most) => Math.max(-most, Math.min(most, v)), shortest = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

  /* ------------------------------------------------------------------
     The map. Places are [longitude, latitude]
     ------------------------------------------------------------------ */
  // The UK is only twenty pixels high on it, so it has an outline of its own: twentieths of a degree, from 9° W and 49° N
  const UK = '66 21 76 19 80 23 85 25 96 26 103 25 107 24 110 28 112 32 121 34 131 30 139 32 141 34 149 34 154 37 164 35 177 36 185 35 199 38 208 43 209 47 195 49 189 50 199 52 206 57 212 62 215 70 213 75 206 79 190 79 187 76 181 78 187 82 183 90 175 94 182 92 177 98 178 102 171 107 157 113 152 120 147 132 140 136 130 140 117 140 106 141 128 146 119 149 131 154 139 163 145 170 140 174 114 174 95 170 104 177 100 178 118 189 120 193 100 192 80 193 73 185 77 178 64 177 64 168 70 165 63 160 55 155 65 150 78 156 70 148 69 142 65 133 64 126 69 127 73 135 80 137 88 139 83 136 87 129 77 120 82 113 84 117 92 114 99 115 119 120 107 110 116 101 123 104 119 98 121 95 118 91 120 88 118 85 114 87 103 87 94 88 87 86 93 82 85 76 97 78 98 68 86 63 74 58 78 56 81 52 92 55 94 51 103 52 109 48 117 48 127 52 130 54 125 50 120 44 98 44 95 41 89 40 88 35 79 31 70 24|41 124 57 125 64 117 62 112 69 113 70 107 62 104 60 101 55 102 48 101 43 106 39 108 35 104 28 103 23 106 17 109 24 111 22 114 31 117 32 120|149 33 154 35 159 34 154 32|54 174 58 168 66 165 60 161 52 164 45 169|55 190 56 184 47 178 39 176 40 184|37 173 36 162 32 162 30 172|58 152 66 149 53 146|65 142 60 133 54 132 50 134 54 138|74 134 78 130 73 129|113 202 126 199 120 196 113 199|150 230 160 234 155 218 149 226'
    .split('|').map((s) => { const n = s.split(' ').map(Number), out = []; for (let i = 0; i < n.length; i += 2) out.push([(n[i] / 20 - 9) * RAD, (n[i + 1] / 20 + 49) * RAD]); return out; });
  const inUK = (a, b) => UK.some((p) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > b) !== (p[j][1] > b) && a < (p[j][0] - p[i][0]) * (b - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) on = !on; return on; });
  const nearUK = (a, b, d) => Math.abs(a) < 0.3 && b > 0.75 && b < 1.15 && (inUK(a, b) || [0.5, 1].some((k) => [0, 1, 2, 3, 4, 5, 6, 7].some((i) => inUK(a + Math.cos(i * TAU / 8) * d * k * 1.6, b + Math.sin(i * TAU / 8) * d * k)))); // it is small, and a finger isn't: a little beside it counts as well

  const lonOf = (x) => ((x + 0.9) / W) * TAU - Math.PI, latOf = (y) => (0.5 - (y + 0.7) / H) * Math.PI; // the map stands 0.4 of a pixel too far left, and 0.2 too high
  const pixel = (a, b) => Math.max(0, Math.min(H - 1, Math.round((0.5 - b / Math.PI) * H - 0.7))) * W + (Math.round((a / TAU + 0.5) * W - 0.9) + W) % W;
  // how much of what is round a pixel belongs to it, so that its edge is a line and not steps. What is a pixel small stays
  function soft(own) {
    const across = new Uint8Array(W * H), f = new Float32Array(W * H);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) { // round the back the map goes on
      across[i] = own[x > 1 ? i - 2 : i - 2 + W] + own[x < W - 2 ? i + 2 : i + 2 - W] + 4 * (own[x ? i - 1 : i - 1 + W] + own[x < W - 1 ? i + 1 : i + 1 - W]) + 6 * own[i];
    }
    for (let i = 0; i < W * H; i++) {
      const at = (d) => across[Math.max(i % W, Math.min(W * (H - 1) + i % W, i + d * W))], s = (at(-2) + at(2) + 4 * (at(-1) + at(1)) + 6 * across[i]) / 256;
      f[i] = own[i] ? Math.max(0.55, s) : Math.min(0.45, s);
    }
    return f;
  }
  function value(f, a, b) { // the same anywhere between the pixels
    const x = (a / TAU + 0.5) * W - 0.9 + W, y = Math.max(0, Math.min(H - 1.001, (0.5 - b / Math.PI) * H - 0.7)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, p = j * W + i % W, q = j * W + (i + 1) % W;
    return (f[p] * (1 - u) + f[q] * u) * (1 - v) + (f[p + W] * (1 - u) + f[q + W] * u) * v;
  }
  function edge(f, skip) { // the line where that is a half, in short pieces
    const out = [];
    for (let y = 0, i = 0; y < H - 1; y++) for (let x = 0; x < W; x++, i++) {
      const j = x < W - 1 ? i + 1 : i + 1 - W, a = f[i] - 0.5, b = f[j] - 0.5, c = f[j + W] - 0.5, d = f[i + W] - 0.5;
      if ((a > 0) === (b > 0) && (b > 0) === (c > 0) && (c > 0) === (d > 0) || skip?.[i] || skip?.[j] || skip?.[i + W] || skip?.[j + W]) continue;
      const cut = [];
      if (a * b < 0) cut.push(lonOf(x + a / (a - b)), latOf(y));
      if (b * c < 0) cut.push(lonOf(x + 1), latOf(y + b / (b - c)));
      if (d * c < 0) cut.push(lonOf(x + d / (d - c)), latOf(y + 1));
      if (a * d < 0) cut.push(lonOf(x), latOf(y + a / (a - d)));
      out.push(...cut);
    }
    return out;
  }
  function along(line) { // a random point of such a line
    const n = line.length / 4, sums = new Float32Array(n);
    for (let i = 0, k = 0; i < n; i++, k += 4) sums[i] = (sums[i - 1] || 0) + Math.hypot((line[k + 2] - line[k]) * Math.cos(line[k + 1]), line[k + 3] - line[k + 1]);
    return () => {
      const want = rnd() * sums[n - 1], k = rnd();
      let lo = 0, hi = n - 1;
      while (lo < hi) { const mid = (lo + hi) >> 1; if (sums[mid] < want) lo = mid + 1; else hi = mid; }
      lo *= 4;
      return [line[lo] + (line[lo + 2] - line[lo]) * k, line[lo + 1] + (line[lo + 3] - line[lo + 1]) * k];
    };
  }
  let map = null;
  function survey() {
    if (map) return map;
    const { d } = land(), any = new Uint8Array(W * H), russia = new Uint8Array(W * H), both = new Uint8Array(W * H), far = [], east = [];
    for (let y = 0, i = 0; y < H; y++) for (let x = 0, wide = Math.cos(latOf(y)); x < W; x++, i++) {
      const v = d[i * 4];
      if (!v) continue;
      any[i] = 1;
      russia[i] = v === 255 && !(x > 424 && x < 433 && y > 87 && y < 92) ? 1 : 0; // land.png has Crimea with Russia; here it is land like the rest
      both[i] = russia[i] || v === 200 ? 1 : 0;
      if (v !== 200 && Math.random() < wide) (russia[i] ? east : far).push(i);
    }
    const once = (get) => { let it; return () => (it ||= get()); }, first = (get) => { const pick = once(get); return () => pick()(); }; // got ready for its first dot: all of them at once would hold up a frame or two
    const whole = once(() => soft(any)), part = once(() => soft(russia));
    const on = (list, f) => () => { // somewhere on its pixels, on this side of its edge
      let i, a, b;
      do { i = list[upTo(list.length)]; a = lonOf(i % W + rnd() - 0.5); b = latOf(Math.floor(i / W) + rnd() - 0.5); } while (f[i] < 0.99 && value(f, a, b) < 0.5);
      return [a, b];
    };
    return (map = {
      is: russia, far: first(() => on(far, whole())), coast: first(() => along(edge(whole(), both))), russia: first(() => on(east, part())), border: first(() => along(edge(part()))),
      uk: () => { let a, b; do { a = between(-8.2, 1.8) * RAD; b = between(49.9, 60.8) * RAD; } while (rnd() > Math.cos(b) * 1.55 || !inUK(a, b)); return [a, b]; },
      shore: first(() => along(UK.flatMap((p) => p.flatMap(([a, b], i) => [...p.at(i - 1), a, b])))),
    });
  }

  /* ------------------------------------------------------------------
     How it is turned. The first number brings a longitude to the front, the second a latitude
     ------------------------------------------------------------------ */
  const now = [-0.85, 0.62], speed = [0, 0], FRONT = { uk: [0.05, 0.94], russia: [-1.68, 0.98] };
  let shown = null, grab = null, flung = false, wish = null, free = 0; // shown: how it was turned in the last frame. wish: where a click sends it. free: until then it is left as it is
  let spot = null, there = '', said = '', made = 0; // spot: where the pointer is. there, said: the country that is marked, and the label
  const times = (m, [x, y, z]) => [0, 1, 2].map((i) => m[i] * x + m[i + 3] * y + m[i + 6] * z), back = (m, v) => [0, 3, 6].map((i) => m[i] * v[0] + m[i + 1] * v[1] + m[i + 2] * v[2]);

  // Which way from its middle the point of a ball of radius r is that you see at x, y of the window, or null.
  // To turn it (`round`) a pointer beyond the edge counts as well: there it goes on round the back
  function under(x, y, r, round) {
    const line = sight(x, y);
    if (!line) return null;
    const [eye, to] = line, far = Math.hypot(...eye), e = eye.map((v) => v / far), way = to.map((v, i) => v - eye[i]), long = Math.hypot(...way), c = -way.reduce((sum, v, i) => sum + v * e[i], 0) / long;
    const off = way.map((v, i) => v / long + e[i] * c), s = Math.hypot(...off) || 1e-9, a = Math.atan2(s, c), last = Math.atan2(r * Math.sin(1), far - r * Math.cos(1)), k = far / r * s;
    if (!round && k >= 1) return null;
    const t = !round || a < last ? Math.asin(k) - a : 1 + (a - last) * (far / r * Math.cos(last) / Math.sqrt(1 - (far / r * Math.sin(last)) ** 2) - 1);
    return e.map((v, i) => v * Math.cos(t) + off[i] / s * Math.sin(t));
  }
  const placeOf = (p) => [Math.atan2(p[0], p[2]), Math.asin(clamp(p[1], 1))];
  function drag(dt) { // so that what was under the pointer still is
    const p = under(grab.x, grab.y, R, true), w = p && times(shown, p), by = [0, 0];
    if (w && grab.w) {
      const q = grab.p, c = Math.max(0.05, Math.hypot(q[0], q[2])), from = Math.atan2(q[0], q[2]) + now[0], up = Math.asin(clamp(w[0] / c, 1)), over = Math.PI - up;
      by[0] = Math.abs(shortest(from, up)) < Math.abs(shortest(from, over)) ? shortest(from, up) : shortest(from, over);
      by[1] = shortest(Math.atan2(c * Math.cos(from + by[0]), q[1]) + now[1], Math.atan2(w[2], w[1]));
      const far = Math.hypot(...w.map((v, i) => v - grab.w[i])); // near a pole a little would be half a turn
      by[0] = clamp(by[0], far * 2.5);
      by[1] = clamp(now[1] + clamp(by[1], far * 1.5), 1.35) - now[1];
    }
    for (let i = 0; i < 2; i++) { now[i] += by[i]; speed[i] += (by[i] / (dt || 1) - speed[i]) * (1 - Math.exp(-dt * 16)); }
    if (w) { grab.w = w; grab.p = back(mul(rx(now[1]), ry(now[0])), w); }
  }
  const to = (goal, k, dt) => { for (let i = 0; i < 2; i++) { const far = i ? goal[1] - now[1] : shortest(now[0], goal[0]); speed[i] += (k * k * far - 2 * k * speed[i]) * dt; now[i] += speed[i] * dt; } }; // a spring that doesn't bounce

  /* ------------------------------------------------------------------
     What the pointer is on, and what time it is there
     ------------------------------------------------------------------ */
  const clocks = {}, clock = (zone) => (clocks[zone] ||= new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit' })).format();
  const degrees = ([a, b]) => `${Math.round(Math.abs(b) / RAD)}° ${b < 0 ? 'S' : 'N'} ${Math.round(Math.abs(a) / RAD)}° ${a < 0 ? 'W' : 'E'}`;
  function bySun(a) { // it is twelve where the sun is highest
    const s = sun(), m = Math.round((shortest(Math.atan2(s[0], s[2]), a) / TAU + 0.5) * 1440) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} by the sun`;
  }
  function look() { // { who, say }
    const high = under(spot.x, spot.y, HIGH), low = under(spot.x, spot.y, R), top = high && placeOf(high), at = low && placeOf(low);
    const others = [top, at].some((p) => { const v = p && land().d[pixel(...p) * 4]; return v && v !== 200; }); // on the map 0 is the sea and 200 the UK
    if (top && nearUK(...top, others ? 0 : (spot.e.pointerType === 'touch' ? 2.5 : 0.3) * RAD)) return { who: 'uk', say: `UK · ${clock('Europe/London')}` };
    if (top && map?.is[pixel(...top)]) return { who: 'russia', say: `Russia · ${clock('Europe/Kaliningrad')} in the west, ${clock('Asia/Kamchatka')} in the east` };
    return at && { say: `${degrees(at)} · ${bySun(at[0])}` };
  }
  function tell(seen) {
    const { who = '', say = '' } = seen || {};
    if (say !== said) { said = say; window.Desk?.tip?.(say, spot?.e); }
    if (who === there) return;
    there = who;
    document.querySelectorAll('.ws-about .facts [data-dust]').forEach((el) => el.parentElement.classList.toggle('is-told', el.dataset.dust === who)); // the whole row
    window.Dust.hold(who ? [who] : null, 0.75);
  }
  const mine = (e) => { const { scene, asked } = window.Dust.info(); return scene === 'about' && asked === scene && e.target.matches?.('#dust, html, body, main, .ws'); };
  const off = () => { if (spot) { spot = null; tell(); stir(); } }; // at once: the next frame may be another shape's
  addEventListener('pointermove', (e) => {
    if (grab && e.pointerId === grab.id) {
      if (!e.buttons) { drop(); return; } // let go where the page couldn't see it
      grab.far ||= Math.hypot(e.clientX - grab.from[0], e.clientY - grab.from[1]) > 5;
      grab.x = e.clientX; grab.y = e.clientY;
    }
    if (e.pointerType === 'touch') return;
    if ((grab || !e.buttons) && mine(e)) { spot = { e, x: e.clientX, y: e.clientY, t: performance.now() }; stir(); } else off();
  }, { passive: true });
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') off();
    if (e.button || !e.isPrimary || !mine(e) || !under(e.clientX, e.clientY, HIGH)) return;
    letGo(); // it isn't turned like the other shapes
    grab = { id: e.pointerId, x: e.clientX, y: e.clientY, from: [e.clientX, e.clientY], ran: Math.hypot(...speed) > 0.5 };
    flung = false; wish = null; speed.fill(0);
    stir();
  });
  function drop(e) {
    const { far, ran } = grab;
    grab = null; flung = !!far;
    free = performance.now() + 4500;
    if (e?.type !== 'pointerup' || far || ran || document.documentElement.classList.contains('bare')) return; // `ran`: that press only stopped it
    if (e.pointerType === 'touch') spot = { e, x: e.clientX, y: e.clientY, t: performance.now() }; // a tap points
    else { const p = under(e.clientX, e.clientY, R); if (p) { const [a, b] = placeOf(p); wish = [-a, clamp(b, 1.1)]; } } // a click brings the place to the middle
    stir();
  }
  for (const by of ['pointerup', 'pointercancel']) addEventListener(by, (e) => { if (grab && e.pointerId === grab.id) drop(e); });
  addEventListener('pointerout', (e) => { if (!e.relatedTarget && !grab && e.pointerType !== 'touch') off(); });
  addEventListener('scroll', () => { if (spot?.e.pointerType === 'touch') off(); }, { passive: true });
  for (const [on, by] of [[window, 'ws:switch'], [document, 'page']]) on.addEventListener(by, () => { grab = wish = null; off(); });

  const about = {
    make() {
      const m = survey(), s = sun();
      made = Date.now();
      const light = (x, y, z) => { const h = x * s[0] + y * s[1] + z * s[2], k = Math.max(0, Math.min(1, (h + 0.12) / 0.3)); return k * k * (3 - 2 * k) * (0.76 + 0.36 * Math.max(0, h)); }; // the dusk, and from there on more and more, up to where the sun stands overhead
      const on = ([a, b], r) => { const c = Math.cos(b), x = c * Math.sin(a), y = Math.sin(b), z = c * Math.cos(a); return [x * r, y * r, z * r, light(x, y, z)]; }; // a place as a point, and how much daylight there is
      const top = (name, place, bright = 1) => () => { const [x, y, z, d] = on(place(), HIGH); part(name); dot(x, y, z, 0.92, (0.6 + d * 0.35) * bright, 0.12); };
      const rim = (name, place, bright = 1) => () => { const high = rnd() < 0.7, [x, y, z, d] = on(place(), high ? HIGH : between(R, HIGH)); part(name); dot(x, y, z, 1, (high ? 1.2 + d * 0.4 : 0.6) * bright, high ? 0.15 : 0.05); };
      const shape = build([
        [47, () => { const [x, y, z, d] = on(m.far(), R); dot(x, y, z, 0.16 + y * 0.2 + d * 0.22, 0.24 + d * 0.72, 0.05 + d * 0.1, 0, d * 0.36 - 2); }], // on paper too the night is the dark side
        [13, () => { const [x, y, z, d] = on(m.coast(), R); dot(x, y, z, 0.32 + y * 0.2 + d * 0.23, 0.62 + d, 0.1, 0, d * 0.2 - 2); }],
        [15, () => { const [x, y, z] = ball(1), d = light(x, y, z), r = R * 0.995; dot(x * r, y * r, z * r, 0.05 + d * 0.1, 0.17 + d * 0.33, 0, 0, d * 0.16 - 1.68); }],
        [9, top('russia-land', m.russia)], [6, rim('russia-land', m.border)],
        [0.45, top('uk-land', m.uk)], [0.55, rim('uk-land', m.shore, 0.85)],
      ], 0.12, true);
      ['uk', 'russia'].forEach((who, i) => shape.names.set(`${who}-land`, i + 1).set(who, [i + 1])); // as the page's lines call them, so that they light up. What the pointer is on is found out here (look), not by dust.js
      return shape;
    },
    step(dt, still, t) {
      if (grab) drag(dt);
      const at = performance.now(), resting = spot && at - spot.t > (spot.e.pointerType === 'touch' ? 5000 : 9000), spinning = !grab && (flung || wish) && Math.hypot(...speed) > 0.25, seen = spot && shown && !resting && !spinning ? look() : null; // while it spins it says nothing
      if (seen) free = Math.max(free, at + (spot.e.pointerType === 'touch' ? 2500 : 900)); // what you point at stays where it is
      tell(seen);
      const goal = !seen && FRONT[lit()?.[0]];
      if (still) { if (goal || wish) now.splice(0, 2, ...(goal || wish)); wish = null; speed.fill(0); } else if (!grab) {
        if (goal) { wish = null; to(goal, 3.6, dt); } else if (wish && at < free + 1500) to(wish, 3.2, dt);
        else if (at < free) for (let i = 0; i < 2; i++) { // it runs out by itself
          speed[i] = clamp(speed[i] - Math.sign(speed[i]) * Math.min(Math.abs(speed[i]), (Math.abs(speed[i]) * (!flung ? 7 : i ? 2.5 : 0.7) + 0.12) * dt), i ? 2 : 7);
          now[i] = i ? clamp(now[1] + speed[1] * dt, 1.35) : now[0] + speed[0] * dt;
        }
        else { wish = null; flung = false; to([-0.85 + Math.sin(t * 0.16) * 0.5, 0.62], 0.9, dt); }
      }
      if (Date.now() - made > 3e5 && !still && !grab) { made = Date.now(); window.Dust.remake('about', {}); } // the sun has moved on
    },
    turn: () => (shown = mul(rx(now[1] + speed[1] * 0.08), ry(now[0] + speed[0] * 0.08))),
    solid: 2,
    push: 0.06,
    reach: [0.95, 0.95, 0.95],
  };
  return { about };
});
