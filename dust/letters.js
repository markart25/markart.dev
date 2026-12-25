// dust/letters.js — the dust of the two write-ups about one small language model: text, letter by letter, the way
// that model has it. Loaded when one of them is asked for, like things.js.
//
//   /research/shannon-entropy/   text on a slide. At the top a letter is as wide as the 8 bits it is stored in, at the
//                                end only as wide as the bits it cost: the slide ends as narrow as the text got
//   /research/tiny-lm/           text in rows, and over the letter being read the model's three blocks. The dust of
//                                their heads comes from the letters they look at. Asked one of the questions on the
//                                page, every letter goes up by what the probe says of it
//
// Until a demo has something, both show what the model made of the demo's own text. A demo hands its text in as
// Dust.letters, and on that object the page and the dust talk to each other:
//   text, at             its characters, and which of them the page points at
//   box                  the element it is written in on the page, one child for each
//   cost, mean           for the slide: the bits each one cost, and how many that is on average
//   counted, gzip        how many it would be by how often each byte appears, or with gzip: a ring as wide as that
//   upto, pours, back    how many of them are in; whether they come after what is there, or in its place; how many
//                        have been turned back into text
//   next, looks, says    for the rows: what the model expects after each and how sure it is, what its twelve heads take
//                        from the ones before, and what the six probes say after each layer, from 0 to 1
// The other way round, Dust.letterAt(x, y) is the one at this point of the window.

window.Dust.more(({ small, build, dot, ball, mono, fuzz, upTo, part, rnd, rx, X, Y, Z, send, lit, seen, spot, pointer, turned }) => {
  const TAU = Math.PI * 2, GONE = 30, mix = (a, b, k) => a + (b - a) * k, limit = (v, a, b) => Math.max(a, Math.min(b, v)), off = (n) => [fuzz() * n, fuzz() * n, fuzz() * n];
  const eased = (dt, speed, still) => (still ? 1 : 1 - Math.exp(-dt * speed)), PHASE = Float32Array.from({ length: 2048 }, (_, i) => (i * 0.618034) % 1);

  // The strokes of a character as points x, y, x, y … 0, 0 is the middle of the line it stands on, 1 the size of the font.
  // As many as you use lie evenly over its ink: they come in the order of R2, the golden ratio's sequence for a plane.
  // With few of them that still looks spotty: `few` are on the thinnest line of it, each as far as can be from the rest
  const drawn = new Map();
  function strokes(c, few = 0) {
    let xy = drawn.get(c + few);
    if (xy) return xy;
    const canvas = document.createElement('canvas'), W = (canvas.width = 60), H = (canvas.height = 130), g = canvas.getContext('2d', { willReadFrequently: true });
    g.textAlign = 'center';
    mono(g, c, W / 2, H * 0.74, W / 0.6, 0, 1, few ? 100 : 600);
    const { data } = g.getImageData(0, 0, W, H);
    xy = [];
    for (let i = 0; i < 9000 && xy.length < 1400; i++) {
      const u = (0.5 + i * 0.7548776662) % 1, v = (0.5 + i * 0.569840291) % 1;
      if (data[(Math.floor(v * H) * W + Math.floor(u * W)) * 4 + 3] > (few ? 90 : 130)) xy.push((u - 0.5) * 0.6, (0.74 - v) * 1.3);
    }
    if (few && xy.length) {
      const all = xy, far = all.map(() => 9);
      xy = [];
      for (let p = 0; xy.length < few * 2;) {
        const [x, y] = [all[p], all[p + 1]];
        xy.push(x, y);
        p = 0;
        for (let i = 0; i < all.length; i += 2) if ((far[i] = Math.min(far[i], (all[i] - x) ** 2 + (all[i + 1] - y) ** 2)) > far[p]) p = i;
      }
    }
    drawn.set(c + few, (xy = new Float32Array(xy)));
    return xy;
  }

  // Seen from the middle of the window, what stands at its side leans out: the nearer it is, the further it goes to
  // that side. lean() takes that back, as if you stood in front of the shape
  let slip = 0, forth = 1, up = 0;
  const lean = (y, z) => slip * (y * up + z * forth), stand = (x, angle) => { slip = -x / 3.2; forth = Math.cos(angle); up = Math.sin(angle); };

  // Which of these places ([x, y, z], null for one that can't be pointed at) is nearest to a point as pointer() has it,
  // if one is no further away than that
  function nearest(places, x, y, wide, high) {
    const m = seen(), { offset, size } = spot();
    let best = null, least = 1;
    if (m) places.forEach((p, i) => {
      if (!p) return;
      const q = (k) => (m[k] * p[0] + m[k + 3] * p[1] + m[k + 6] * p[2]) * size + offset[k], close = 3.2 / (3.2 - q(2));
      const far = (((q(0) * close - offset[0]) / size - x) / wide) ** 2 + (((q(1) * close - offset[1]) / size - y) / high) ** 2;
      if (far < least) { least = far; best = i; }
    });
    return best;
  }
  // the one the pointer has come to rest on, but not while the shape is being turned under it
  let rest = { on: null, long: 0, yaw: 0, p: null };
  function rests(pick, dt, still) {
    const p = pointer(), [yaw] = turned(), same = p && rest.p && p[0] === rest.p[0] && p[1] === rest.p[1]; // the shape leans towards the pointer a little longer than that moves
    const on = same && rest.on !== null ? rest.on : p && Math.abs(yaw - rest.yaw) < 0.002 ? pick(...p) : null;
    rest = { on, long: on === rest.on ? rest.long + dt : 0, yaw, p };
    return rest.long > 0.07 || still ? on : null;
  }
  // Every dot belongs to a body and stands a little off it. In the ring of small ones on the home page nothing moves:
  // pose() puts the bodies in place once, and the dots get their places from that
  function riders(many, pose) {
    let places = null;
    if (small()) {
      const was = [slip, ...[X, Y, Z].map((a) => a.slice(0, many))]; // they may be in use
      slip = 0;
      pose();
      places = Array.from({ length: many }, (_, b) => [X[b], Y[b], Z[b]]);
      slip = was.shift();
      [X, Y, Z].forEach((a, i) => a.set(was[i]));
    }
    return (b, [x, y, z], colour, bright, size, group = 8) => {
      if (!places) dot(x, y, z, colour, bright, size, group + 10 * b);
      else if (places[b][0] < GONE / 2) dot(places[b][0] + x, places[b][1] + y, places[b][2] + z, colour, bright, size);
    };
  }
  let marked = null; // the letter the page asked for last
  window.Dust.letterAt = (x, y) => {
    const shape = both[window.Dust.info().scene], high = document.getElementById('dust').clientHeight || innerHeight, { offset, size } = spot();
    marked = shape && seen() ? shape.pick(((x / innerWidth * 2 - 1) * innerWidth / high - offset[0]) / size, (1 - y / high * 2 - offset[1]) / size) : null;
    return marked === null ? null : { i: marked, says: shape.says(marked) };
  };
  const NAMED = { ' ': 'space', '\n': 'new line', '\t': 'tab' }, called = (c) => NAMED[c] || `“${c}”`;
  // names whose parts are worked out when something with that name is pointed at
  function names(shape, list, partsOf) {
    const { names: known } = shape, get = known.get.bind(known);
    for (const n of list) known.set(n, []);
    known.get = (n) => { const parts = shape.more ? null : partsOf(n); return parts ? parts.map(get).filter((p) => typeof p === 'number') : get(n); };
  }

  /* ------------------------------------------------------------------
     The slide. On the way down a letter loses the bits that nobody needs to be told
     ------------------------------------------------------------------ */
  const RIM = 0.96, STEEP = 2.4, SLOTS = 180, INK = 80, GAP = 3, TIP = 0.3; // GAP: between the end of a text and its beginning
  const RAIL = SLOTS * INK, RIMS = RAIL + 960, BLOCK = RIMS + 3 * 240, SLIDE = BLOCK + 260; // where the bodies of each kind begin
  const cube = Array.from({ length: SLIDE - BLOCK }, (_, i) => { // the edges of one: eight long ones and four short ones
    const long = i < 224, e = long ? i % 8 : i % 4, k = long ? ((i >> 3) + 0.5) / 14 - 1 : (((i - 224) >> 2) + 0.5) / 4.5 - 1, a = e & 1 ? 1 : -1, b = e & 2 ? 1 : -1;
    return !long ? [a, k, b] : e < 4 ? [k, a, b] : [a, b, k];
  });
  // the second demo's text, and what the model paid for each letter of it
  const FIRST = {
    text: [...'Information is the resolution of uncertainty. The more predictable a message is, the fewer bits it takes to send.'], mean: 2.5,
    cost: '8 3.08 8.76 2.72 .23 2.08 2.42 2.89 .74 .29 .02 .98 4.12 2.72 .09 2.6 .54 .21 .14 4.68 .4 3.1 5.18 3.96 3.79 4.1 1.76 .65 .04 1.08 3 .38 .04 7.51 1.03 4.61 .77 2.28 4.34 3.01 4.28 .32 4.52 6.47 3.37 .47 1.58 .06 .08 .16 4.45 2.18 2.03 2.1 .48 4.39 1.49 1.73 3.6 1.78 2.66 3.06 4.35 5.09 .34 .61 1.1 3.59 2.36 3.86 3.21 4.6 1.6 4.22 4.24 .34 1.27 3.55 2.41 7.37 .02 2.81 .3 .18 .1 4.63 3.57 4.19 2.31 .89 2.3 4.33 4.82 3.36 3.93 .22 4.03 3.44 .45 2.11 6.9 2.24 .52 2.83 .77 2.82 2.08 .09 4.04 2.84 3.08 3.09 5.96'.split(' ').map(Number),
  };
  let tale = FIRST, begun = 0, before = null, flow = 150, risen = 0, busy = 0; // begun: the number of its first letter, counting all that ever came down; before: what was poured before it; flow: how many have come down by now
  let end = RIM * tale.mean / 8, swing = 0, tall = 1, turns = 3.6, round = 30;
  const rings = ['stored', 'counted', 'gzip'].map((name) => ({ name, bits: 8 }));
  const on = Array.from({ length: SLOTS }, () => null), held = new Int32Array(SLOTS).fill(-1); // of each letter on it: where it is, if it faces you, and which one of the text it is
  const loop = (t) => t.text.length + GAP, FOR_US = ['here', 'cheap', 'dear']; // here: the letter pointed at, there or on the page
  function which(n) { // of the text, as [text, index]. An index past its end is the gap
    const t = n >= begun || !before ? tale : before, i = (n - (t === tale ? begun : before.begun)) % loop(t);
    return [t, i < 0 ? i + loop(t) : i];
  }
  function pour(now) {
    const was = tale, n = Math.ceil(flow);
    tale = now;
    if (now.pours) { before = { ...was, begun }; begun = n; return; }
    before = null;
    busy = 2.5;
    // a few typed or taken out come and go at the top. Anything else changes in place
    if (!now.upto) begun = n - (n - begun) % loop(now);
    else if (now.box !== was.box || !(Math.abs(now.upto - flow + begun) < 12)) begun = n - now.upto;
  }
  const rad = (k) => end + (RIM - end) * (1 - k) ** STEEP, high = (k) => (0.82 - 1.64 * k) * tall;
  // puts every letter in its place, from the newest one on
  function lay() {
    const total = turns * TAU, back = tale.back !== undefined, way = back ? -1 : 1, head = back ? risen : flow, wide = TAU / round;
    let n = Math.ceil(head) - 1, a = back ? total + (n + 1 - head) * wide * 0.4 : (head - n - 1) * wide, s = 0;
    for (; s < SLOTS; s++, n--) {
      const slot = ((n % SLOTS) + SLOTS) % SLOTS, first = slot * INK;
      const [t, i] = back ? [tale, n] : which(n), c = t.text[i], xy = c === undefined ? null : strokes(c, INK);
      if (back ? n < 0 || a <= 0 : a >= total) break;
      const k0 = limit(a / total, 0, 1), fall = (1 - k0) ** STEEP, long = wide * RIM * mix(limit(t.cost[i] ?? 3, 0.1, 9), 8, fall) / 8, w = long / rad(k0) / 2;
      a += way * w;
      const k = limit(a / total, 0, 1), r = rad(k) * 1.01, q = way * (a - swing), sin = Math.sin(q), cos = Math.cos(q), y = high(k) + (a < 0 ? (a / wide) ** 2 * 0.5 : 0), climb = way * 1.64 * tall / total / r, em = long / 0.6;
      a += way * w;
      held[slot] = c === undefined || t !== tale ? -1 : i;
      on[slot] = c === undefined ? null : [-sin * r + lean(y, cos * r), y + 0.26 * em, cos * r, cos];
      const gap = !xy?.length;
      if (gap && (t !== tale || i !== (tale.at ?? marked))) { X.fill(GONE, first, first + INK); continue; }
      for (let j = 0; j < INK; j++) { // a space is only seen when it is pointed at: a line as wide as it is
        const u = (gap ? j / INK * 0.6 - 0.3 : xy[j * 2]) * em, yy = y + (gap ? 0.02 : xy[j * 2 + 1]) * em + climb * u, z = cos * r + sin * u;
        X[first + j] = -sin * r + cos * u + slip * (yy * up + z * forth); Y[first + j] = yy; Z[first + j] = z;
      }
    }
    for (; s < SLOTS; s++, n--) { const slot = ((n % SLOTS) + SLOTS) % SLOTS; on[slot] = null; held[slot] = -1; X.fill(GONE, slot * INK, slot * INK + INK); }
    for (let b = RAIL; b < RIMS; b++) { const u = (b - RAIL) / (RIMS - RAIL), k = u * (1 + u) / 2, q = way * (k * total - swing), r = rad(k), y = high(k) - 0.025; Z[b] = Math.cos(q) * r; Y[b] = y; X[b] = -Math.sin(q) * r + lean(y, Z[b]); }
    rings.forEach(({ name, bits }, i) => { // each where the slide is as wide as that. The first is its upper edge
      const r = RIM * bits / 8 * 1.02, k = 1 - limit((r - end) / (RIM - end || 1), 0, 1) ** (1 / STEEP), y = i ? high(k) : high(0) + 0.31, there = !i || tale[name];
      for (let j = 0, b = RIMS + i * 240; j < 240; j++, b++) { const q = j / 240 * TAU; Z[b] = Math.cos(q) * r; Y[b] = y; X[b] = there ? Math.sin(q) * r + lean(y, Z[b]) : GONE; }
    });
    cube.forEach(([x, y, z], i) => { const b = BLOCK + i; Z[b] = z * end * 0.72; Y[b] = high(1) - 0.19 + y * 0.075; X[b] = x * end * 0.72 + lean(Y[b], Z[b]); });
  }
  const slotOf = (i) => { for (let n = Math.ceil(flow) - 1, s = 0; s < SLOTS; s++, n--) { const slot = ((n % SLOTS) + SLOTS) % SLOTS; if (held[slot] === i) return slot; } return -1; }; // the highest up, if there are several
  const letterOn = (x, y) => { const i = nearest(on.map((p) => (p?.[3] > 0.1 ? p : null)), x, y, 0.1, 0.13); return i === null || held[i] < 0 ? null : held[i]; };
  const slide = {
    make() {
      const put = riders(SLIDE, () => { const was = [tall, turns, round, swing]; [tall, turns, round, swing] = [1, 2.6, 17, 0]; lay(); [tall, turns, round, swing] = was; }), tiny = small();
      const s = build([
        [62, () => { const b = upTo(RAIL), slot = Math.floor(b / INK); part(`slot-${slot}`); put(b, off(0.0085), 0.62 + 0.38 * Math.sin(slot / SLOTS * TAU * 2), 1.15, 0.1, 5); }],
        [11, () => { const k = rnd(); put(RAIL + Math.floor(k * (RIMS - RAIL)), off(0.008), 1 - k * 0.9, 0.8, 0.05); }],
        [6, () => { part('stored'); put(RIMS + upTo(240), off(0.013), 1, 1.05, 0.1); }],
        [tiny ? 0 : 5, () => { const i = 1 + upTo(2); part(rings[i].name); put(RIMS + i * 240 + upTo(240), off(0.012), 0.1, 1.2, 0.1, 5); }],
        [8, () => { part('coded'); put(BLOCK + upTo(SLIDE - BLOCK), off(0.011), 1, 1.3, 0.15); }],
      ]);
      if (!tiny) names(s, FOR_US, (n) => (n === 'here' ? [`slot-${slotOf(tale.at ?? marked)}`] : n === 'cheap' || n === 'dear' ? on.flatMap((p, i) => (p && held[i] >= 0 && (n === 'dear' ? tale.cost[held[i]] > 5 : tale.cost[held[i]] < 0.5) ? [`slot-${i}`] : [])) : null));
      return s;
    },
    step(dt, still) {
      const now = window.Dust.letters?.cost ? window.Dust.letters : FIRST, asked = lit() || [];
      if (now !== tale) pour(now);
      const { upto = 0, at = null, back, mean } = tale, k = (speed) => eased(dt, speed, still), n = Math.floor(flow) - begun;
      end += (RIM * limit(mean / 8, 0.04, 1) - end) * k(4);
      for (const r of rings) r.bits += (limit(tale[r.name] || 8, 0.1, 8) - r.bits) * k(5);
      let to = 0;
      if (at !== null) { // the page points at one: it is brought to the front
        const slot = slotOf(at);
        if (slot >= 0) { const p = on[slot]; to = swing + Math.atan2(-(p[0] - lean(p[1] - 0.05, p[2])), p[2]) * (back === undefined ? 1 : -1); }
        else if (back === undefined) { if (!still && Math.abs(at + 6 - n) < 60) flow += limit(at + 6 - n, -dt * 120, dt * 120); else begun = Math.floor(flow) - at - 6; } // it has gone down already, or isn't in yet
        swing += Math.atan2(Math.sin(to - swing), Math.cos(to - swing)) * k(7);
      } else {
        swing = Math.atan2(Math.sin(swing), Math.cos(swing)) * (1 - k(1.2));
        if (back !== undefined) risen = still || back < risen ? back : risen + limit((back - risen) * 6, 0, 60) * dt;
        else if (still) { risen = 0; if (upto) flow = begun + upto; }
        else {
          const behind = upto ? begun + upto - flow : 0;
          risen = 0;
          if (tale.pours) { flow += Math.min(behind, dt * limit(behind * 4, 6, 75)); busy = 2.5; } // as fast as they are compressed, or nearly
          else if ((busy -= dt) > 0) flow += limit(behind * k(9), -dt * 50, dt * 50);
          else if (!asked.some((name) => FOR_US.includes(name))) flow += dt * 1.5; // or they would run away from the pointer
        }
      }
      lay();
      send(SLIDE);
    },
    pick: letterOn,
    says: (i) => (tale.box ? null : `${called(tale.text[i])} · ${tale.cost[i].toFixed(2)} bits`), // a demo has said more about it
    reach(r) {
      const wide = Math.min(0.6, (r.w - 0.16) / 2.08);
      stand(r.x, TIP);
      tall = limit((r.h * 0.94 / wide - 0.93) / 1.57, 1, 1.65); // where there is room to go down further, it does
      turns = 3.6 * tall;
      return [1.04, 0.785 * tall + 0.6, 0.785 * tall + 0.33, Math.min(wide, r.h * 0.94 / (1.57 * tall + 0.93))];
    },
    turn: () => rx(TIP),
    solid: 1,
    push: 0.06, // what you point at has to stay where it is
  };

  /* ------------------------------------------------------------------
     The rows
     ------------------------------------------------------------------ */
  const LAYERS = ['embedding', 'block-1', 'block-2', 'block-3'], SKIP = 32, MOST = 128, HEADS = 12; // SKIP: the letters no probe was fitted on, as in probe.py
  const STEP = 0.112, ROW = 0.34, EM = STEP / 0.6 * 1.12, TILT = 0.7, FORTH = Math.cos(TILT), UP = Math.sin(TILT);
  const TOP = 1.42, HIGH = [0, 0.34, 0.64, 0.94, 1.1], LIFT = [0.15, 0.15, 0.15, 0.15, 0.42, 0.42]; // where the blocks stand over a letter, and the one it expects next; how far up an answer of 1 is
  const RUNGS = 10, DUST = 1040, RUNG = MOST, HEAD = RUNG + MOST * RUNGS, BALL = HEAD + HEADS * DUST, HOOP = BALL + 3, TRUNK = HOOP + 90, SIGN = TRUNK + 60, ROWS = SIGN + 260; // where the bodies of each kind begin

  const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', value = (c) => SIGNS.indexOf(c);
  const unpack = ({ text, next, sure, says, looks }) => ({ // see tools/research/read.mjs
    text: [...text], next: [...next].map((c, i) => [c, sure[i] / 100]),
    says: says.map((q) => q.map((s) => Float32Array.from(s, (c) => value(c) / 63))),
    looks: looks.map((s, i) => s.split(' ').map((pairs) => {
      const took = new Float32Array(i + 1);
      let left = 1, others = i + 1;
      for (let j = 0; j < pairs.length; j += 2) { const v = value(pairs[j]) * 64 + value(pairs[j + 1]); left -= took[v >> 5] = (v & 31) / 31; others--; }
      return took.map((w) => w || Math.max(0, left / others));
    })),
  });

  // the right answers to the six questions, from 0 to 1 as well, or null where one can't be asked
  const letter = (c) => /[a-z]/i.test(c || ''), vowel = (c) => /[aeiou]/i.test(c || '');
  function answers(text) {
    let word = 0, sentence = 0;
    const all = text.map((c, i) => {
      const next = text[i + 1], far = sentence;
      word = letter(c) ? word + 1 : 0;
      sentence = /[.!?\n]/.test(c) ? 0 : sentence + 1;
      return [+(c === ' '), letter(c) ? +vowel(c) : null, letter(c) && next ? +(next === ' ') : null, letter(c) && letter(next) ? +vowel(next) : null, letter(c) ? Math.min(1, word / 12) : null, Math.min(1, far / 200)];
    });
    return LIFT.map((_, q) => all.map((a, i) => (i < SKIP ? null : a[q])));
  }

  let own = null, given = null, truth = [], spelt = null; // own: what read.mjs has worked out for the demo's text; spelt: the text its letters are made for
  const respell = () => { if (spelt !== null && spelt !== current().text.join('')) window.Dust.remake('/research/tiny-lm/', {}); };
  function current() {
    const now = window.Dust.letters?.looks ? window.Dust.letters : own;
    if (now && now !== given) { given = now; truth = answers(now.text); stage.w = 0; respell(); }
    return now;
  }
  // where the letters stand, in rows as long as make them biggest in this room. No word is cut unless it has to be.
  // from: the row where the model's reading begins. In those above it the blocks stand lower, see `high`
  function rowsIn({ w, h }, text) {
    let best = { size: 0 };
    for (let across = 10; across < 36; across++) {
      const spots = [];
      let x = 0, y = 0, size = 0.4, top, foot;
      text.forEach((c, i) => {
        if (c !== ' ' && (!i || text[i - 1] === ' ')) { let long = 1; while (text[i + long] && text[i + long] !== ' ') long++; if (x && x + long > across) { x = 0; y++; } }
        if (x >= across && c !== ' ') { x = 0; y++; }
        spots.push([x++, y]);
      });
      const wide = Math.max(8, ...spots.map(([x]) => x + 1)), half = y / 2 * ROW, from = (spots[SKIP]?.[1] || 0) * ROW - half, bigger = (y, z) => 3.2 / (3.2 - (y * UP + z * FORTH) * size), highAt = (y, z) => (y * FORTH - z * UP) * bigger(y, z);
      for (let n = 0; n < 8; n++) { top = highAt(TOP, from); foot = highAt(-0.06, half); size = Math.min(0.62, (w - 0.16) / 2 / (wide / 2 * STEP * bigger(0, half)), h * 0.95 / (top - foot)); }
      if (size > best.size) best = { w, h, size, from, up: top, down: -foot, px: spots.map(([x]) => (x - (wide - 1) / 2) * STEP), pz: spots.map(([, y]) => y * ROW - half) };
    }
    return best;
  }

  let cur = SKIP, since = 0, asked = null, askedAt = 0, layer = 0; // cur: the letter being read, since: for how long; asked: the question put to all of them, askedAt: how long ago; layer: after which one
  const LEAN = 0.17, question = (name) => { const [, of, q] = name.match(/^(question|embedding|block-\d)-(\d)$/) || []; return q ? { name, q: q - 1, layer: of === 'question' ? null : LAYERS.indexOf(of) } : null; };
  // rise: how far up each letter is; reads: which letter the ring, the three blocks and the sign on top are over, or on the way to; stops: how far they have got; hoop: middle and size of the ring; faces: 1 for one that stands
  const staged = (i) => ({ w: 0, rise: new Float32Array(MOST), reads: Array(5).fill(i), stops: null, hoop: null, faces: 0 }), stage = staged(SKIP);
  const tallOver = (st, z) => 1 - Math.max(0, st.from - z) * UP / FORTH / TOP;
  const letterOf = Array.from({ length: MOST }, () => null); // the middle of each, to point at
  // puts everything in its place
  function stack(st, { text, next, looks }, t) {
    const { px, pz, rise, reads, stops, hoop: [hx, hy, hz, hr], faces } = st, n = text.length, ink = text.map((c) => strokes(c)), mid = 0.3 * EM, my = mid * FORTH, mz = -mid * UP;
    for (let i = 0; i < MOST; i++) {
      const there = i < n, y = rise[i], z = there ? pz[i] : 0, x = there ? px[i] + lean(y, z) : GONE;
      X[i] = x; Y[i] = y; Z[i] = z;
      for (let j = 0, b = RUNG + i * RUNGS; j < RUNGS; j++, b++) { const h = Math.min(y, (j + 0.5) * 0.04) - 0.012; X[b] = there ? px[i] + lean(h, z) : GONE; Y[b] = h; Z[b] = z; }
    }
    // what is over a letter stands up straight, and what is higher is nearer to the eye and would be seen further out
    const over = stops.map(([x, y, z], i) => { const h = HIGH[i] * tallOver(st, z); return [x * (1 - h * LEAN) + lean(y + h, z), y + h, z]; }), went = t * 0.16 % 1;
    for (let h = 0; h < HEADS; h++) {
      const l = (h >> 2) + 1, took = looks[Math.min(reads[l], n - 1)][h], last = took.length - 1, [bx, by, bz] = over[l];
      let k = 0, upto = took[0], x = X[0], y = Y[0], z = Z[0], xy = ink[0], many = xy.length / 2;
      for (let j = 0, b = HEAD + h * DUST; j < DUST; j++, b++) {
        const w = (j + 0.5) / DUST;
        if (w > upto && k < last) { do upto += took[++k]; while (w > upto && k < last); x = X[k]; y = Y[k]; z = Z[k]; xy = ink[k]; many = xy.length / 2; }
        let s = PHASE[j] + went;
        if (s >= 1) s -= 1;
        if (s < 0.006 && t) { X[b] = GONE; continue; } // up there it begins again from below: nobody has to see it go back
        if (s < 0.16 && many) { const c = j % many * 2, v = xy[c + 1] * EM; X[b] = x + xy[c] * EM; Y[b] = y + v * FORTH; Z[b] = z - v * UP; continue; } // what it looks at lights up
        const g = s < 0.16 ? 0 : (s - 0.16) / 0.84, e = 1 - g, a = e * e, m = 2 * g * e, u = g * g;
        X[b] = a * x + m * (x + (bx - x) * 0.12) + u * bx; Y[b] = a * (y + my) + (m + u) * by; Z[b] = a * (z + mz) + m * (z + (bz - z) * 0.12) + u * bz;
      }
    }
    for (let l = 0; l < 3; l++) [X[BALL + l], Y[BALL + l], Z[BALL + l]] = over[l + 1];
    for (let b = TRUNK; b < SIGN; b++) {
      const h = (b - TRUNK + 0.5) / (SIGN - TRUNK) * 4, i = Math.floor(h), k = h - i, p = over[i], q = over[i + 1];
      X[b] = mix(p[0], q[0], k); Y[b] = mix(p[1], q[1], k); Z[b] = mix(p[2], q[2], k);
    }
    // the ring lies round the letter being read, or it stands round the block that is asked
    for (let b = HOOP; b < TRUNK; b++) { const a = (b - HOOP) / (TRUNK - HOOP) * TAU, u = Math.cos(a) * hr, v = Math.sin(a) * hr; X[b] = hx + u; Y[b] = hy + v * FORTH * faces; Z[b] = hz - v * mix(1, UP, faces); }
    const [c, sure] = next[Math.min(reads[4], n - 1)], xy = strokes(c), many = xy.length / 2, big = 0.18 + 0.2 * sure, [sx, sy, sz] = over[4];
    for (let b = SIGN; b < ROWS; b++) { // a space is a line
      const c = many ? (b - SIGN) % many * 2 : 0, u = many ? xy[c] * big : PHASE[b - SIGN] * 0.1 - 0.05, v = many ? xy[c + 1] * big : 0.01;
      X[b] = sx + u; Y[b] = sy + v * FORTH; Z[b] = sz - v * UP;
    }
  }
  // brings the ring, the blocks and the sign over the letters they read, `k` of the way. probed: the block the ring stands round
  function follow(st, k, probed = 0) {
    const aims = st.reads.map((i) => [st.px[i], st.rise[i], st.pz[i]]);
    if (!st.stops) st.stops = aims.map((p) => [...p]); else aims.forEach((p, l) => p.forEach((v, j) => { st.stops[l][j] += (v - st.stops[l][j]) * k; }));
    const [x, y, z] = st.stops[probed], h = probed ? HIGH[probed] * tallOver(st, z) : -0.01, to = [x * (1 - (probed ? h * LEAN : 0)) + lean(y + h, z), y + h, z, probed ? 0.085 : 0.072];
    st.hoop = st.hoop ? st.hoop.map((v, j) => v + (to[j] - v) * k) : to;
    st.faces += ((probed ? 1 : 0) - st.faces) * k;
  }
  const letterBy = (x, y) => nearest(letterOf, x, y, 0.075, 0.11), letters = (list) => list.map((i) => `letter-${i}`);
  const rows = {
    needs: async () => { own ||= unpack(await (await fetch('/research/tiny-lm/read.json')).json()); respell(); },
    make() {
      const tiny = small();
      if (!tiny) spelt = null;
      const now = tiny ? own : current();
      if (!now) return build([], 1); // it didn't load
      if (!tiny) spelt = now.text.join('');
      const { text } = now, inked = text.flatMap((c, i) => (strokes(c).length ? [i] : [])), of = (i) => (i < SKIP ? 0.5 : 1);
      const put = riders(ROWS, () => { const st = Object.assign(staged(91), rowsIn({ w: 1.1, h: 1.3 }, text)); follow(st, 1); stack(st, now, 0); });
      const s = build([
        [40, () => {
          let i = upTo(MOST);
          const j = upTo(700);
          if (!strokes(text[i] || ' ').length) i = inked[j % inked.length]; // a space has none, and every dot has to go somewhere
          const xy = strokes(text[i]), k = j % (xy.length / 2) * 2, y = xy[k + 1] * EM + fuzz() * 0.0022;
          part(`letter-${i}`);
          put(i, [xy[k] * EM + fuzz() * 0.0022, y * FORTH, -y * UP], 0.12, 0.95 * of(i), 0.06);
        }],
        [5, () => { const i = upTo(MOST) % text.length; part(`letter-${i}`); put(RUNG + i * RUNGS + upTo(RUNGS), [(rnd() - 0.5) * STEP * 0.8, fuzz() * 0.002, fuzz() * 0.004], 0.05, 0.7 * of(i), 0); }],
        [37, () => { const b = upTo(HEADS * DUST), l = Math.floor(b / DUST / 4) + 1; part(`heads-${l}`); put(HEAD + b, off(0.005), l / 3, 1.05, 0.05, 5); }],
        [8, () => { const l = upTo(3) + 1, p = ball(0.05, rnd() < 0.8 ? 1 : 0.2); part(`block-${l}`); put(BALL + l - 1, p, l / 3, 0.45 + Math.max(0, p[1] * 9 + p[2] * 9), 0.1); }],
        [3, () => { part('hoop'); put(HOOP + upTo(TRUNK - HOOP), off(0.006), 1, 1.35, 0.12); }],
        [2, () => { const k = rnd(); put(TRUNK + Math.floor(k * (SIGN - TRUNK)), [fuzz() * 0.004, fuzz() * 0.012, fuzz() * 0.004], k, 0.8, 0.04); }],
        [5, () => { part('next'); put(SIGN + upTo(ROWS - SIGN), off(0.009), 1, 1.2, 0.12); }],
      ], 0.12, true);
      if (tiny) return s;
      const all = LAYERS.flatMap((l) => LIFT.map((_, q) => `${l}-${q + 1}`));
      names(s, ['embedding', ...LIFT.map((_, q) => `question-${q + 1}`), ...all], (n) => {
        if (n === 'embedding') return letters(text.map((_, i) => i));
        if (/^block-\d$/.test(n)) return [n, n.replace('block', 'heads')];
        const it = question(n);
        if (!it) return null;
        const answer = it.layer === null ? truth[it.q] : given.says[it.q][it.layer]; // those that are, or those the probe says are. How many has every one an answer to
        return [...letters(text.flatMap((_, i) => (truth[it.q][i] !== null && (it.q > 3 || answer[i] > 0.5) ? [i] : []))), 'hoop', ...(it.layer ? [`block-${it.layer}`, `heads-${it.layer}`] : [])];
      });
      return s;
    },
    step(dt, still, t) {
      const now = current();
      if (!now) return;
      if (!stage.w) Object.assign(stage, rowsIn(stage.room, now.text));
      const { text, says, at = null } = now, { rise, reads, px, pz } = stage, n = text.length, k = (speed) => eased(dt, speed, still), it = (lit() || []).map(question).find(Boolean) || null;
      if (it?.name !== asked?.name) askedAt = 0;
      asked = it;
      askedAt += dt;
      if (it) layer = it.layer ?? (still ? 3 : Math.min(3, Math.floor(askedAt / 0.95))); // a question goes through all the layers
      // the letter pointed at, on the page or here, or else one after the other
      const to = at ?? rests(letterBy, dt, still);
      since += dt;
      if (to !== null || it) { const i = to ?? 30; if (i !== cur) { cur = i; since = 0; } }
      else if (still) cur = 91;
      else if (since > 1.25) { cur = cur + 1 < n ? cur + 1 : SKIP; since = 0; }
      cur = Math.min(cur, n - 1);
      for (let i = 0; i < MOST; i++) {
        const up = it && i >= SKIP && i < n ? (askedAt > (i - SKIP) * 0.004 || still ? limit(says[it.q][layer][i], 0, 1) * LIFT[it.q] : rise[i]) : 0;
        rise[i] += (up - rise[i]) * k(7);
      }
      for (let l = 0; l < 5; l++) { if (since >= l * 0.09 || still) reads[l] = cur; reads[l] = Math.min(reads[l], n - 1); } // one after the other, from below
      follow(stage, k(11), it ? layer : 0);
      stack(stage, now, still ? 0 : t);
      for (let i = 0; i < MOST; i++) letterOf[i] = i < n ? [X[i], Y[i] + 0.3 * EM * FORTH, Z[i] - 0.3 * EM * UP] : null;
      send(ROWS);
    },
    pick: letterBy,
    says(i) { const [c, sure] = given.next[i]; return `${called(given.text[i])} · the model expects ${c === ' ' ? 'a space' : called(c)} next (${Math.round(sure * 100)}%)`; },
    reach(r) {
      if (!current()) return [1, 1, 1];
      // the room reaches a little way into the page's outline, for what gets narrower towards the foot. This doesn't
      const list = window.Desk?.reading && Desk.roomy() && document.querySelector('.doc-toc')?.getBoundingClientRect().top;
      const top = r.y + r.h / 2, foot = Math.max(top - r.h, list ? 1 - list / innerHeight * 2 : -9), h = top - foot;
      stand(r.x, TILT);
      if (stage.w !== r.w || stage.h !== h) Object.assign(stage, rowsIn({ w: r.w, h }, given.text), { room: { w: r.w, h } });
      const { up, down, size } = stage, lower = (r.y - (top + foot) / 2) / size;
      return [1, up + lower, down - lower, size];
    },
    turn: () => rx(TILT),
    push: 0.06,
  };

  const both = { '/research/shannon-entropy/': slide, '/research/tiny-lm/': rows };
  return both;
});
