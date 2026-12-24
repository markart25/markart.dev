// dust/skills.js — the two skills under /resources/, each told from the real run on its page. Loaded when one of them is
// asked for, like things.js.
//
// agent-debate: two heads full of what they are going to say, a bead for every word. What one of them says goes over to
// the other, A's over the top and B's underneath, with a gap between two paragraphs. It has the colour of the one who
// says it, the other's where it speaks for the other side (a steelman or a concession), and both where they agree. With
// every concession a head comes nearer. In the last round both say the same, and their words close into a ring.
//
// prompt-expander: the idea, and what came out of it, a dash for every word, in the order it is written.
//
// Both are complete when they come up, and are told once a little later. Point at a round, a paragraph or a part on the
// page and it is told from there; let go and it goes on to the end. demos/skills.js says what is written where you point.

window.Dust.more(({ build, dot, ball, circle, fuzz, oneOf, upTo, part, group, rnd, mul, rx, ry, at, send, lit, pointer, debate, prompt }) => {
  const TAU = Math.PI * 2, GONE = 30, mix = (a, b, k) => a + (b - a) * k, held = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (k) => { k = held(k, 0, 1); return k * k * (3 - 2 * k); };

  // Something that is told: `now` is how far it has got, in seconds, `end` how long it takes, and `when` has the parts
  // that are told by themselves, as [from, to]. `start`: the names of what is there before anything is said
  function story(...start) {
    const s = { now: 0, end: 1, when: new Map(), high: 1, swung: 0 }; // high: from its middle to the edge of its room
    let was = -9, wait = 0, to = 0, seek = -1, pace = 1, on, next = null, since = 0; // on: the names it goes by
    s.go = (dt, still, t) => {
      if (t < was || t - was > 0.3) { s.now = s.end; wait = 4; on = undefined; } // it has only just come up
      was = t;
      const names = lit(), p = pointer(), rests = names && p && Math.abs(p[0]) < 1.1 && Math.abs(p[1]) < s.high; // you point at a part of it: that stays where it is
      pace += ((still || rests ? 0 : 1) - pace) * (1 - Math.exp(-dt * 6));
      s.swung += dt * pace;
      if (rests) return;
      if (names !== next) { next = names; since = 0; }
      if (names !== on && ((since += dt) > 0.15 || !names || still)) { // a line that the pointer only crosses tells nothing
        on = names;
        const told = !on ? [] : on.every((n) => start.includes(n)) ? [[0, 0]] : on.map((n) => s.when.get(n)).filter(Boolean);
        seek = told.length ? Math.min(...told.map(([from]) => from)) : on ? s.end : -1; // other names are about all of it
        to = told.length ? Math.max(...told.map(([, end]) => end)) : s.end;
        if (told.length) wait = 0;
      }
      if (still) { s.now = to; return; }
      if (!on && wait > 0 && (wait -= dt) <= 0) seek = 0;
      if (seek >= 0) { // quickly there, forwards or back
        const far = seek - s.now, step = s.end / 0.9 * dt;
        if (Math.abs(far) > step) s.now += Math.sign(far) * step; else { s.now = seek; seek = -1; }
      } else if (s.now < to) s.now = Math.min(to, s.now + dt);
    };
    return s;
  }
  // as wide as the room lets it be, and then as high, from `low` to `high`
  function fit(room, wide, low, high) {
    const size = Math.min(0.86, (room.w - 0.14) / 2 / wide), up = held(room.h * 0.46 / size, low, high);
    return [wide, up, up, Math.min(size, room.h * 0.46 / up)];
  }

  /* ---------- agent-debate ---------- */
  const PACE = 95, PAUSE = 0.5, GAP = 3; // words a second, the seconds between two statements, and how many words the gap between two paragraphs is long
  const R = 0.25, HALO = 0.293, FAR = 0.76, NEAR = 0.14, FLOOR = 0.335, RING = 0.56, BEAD = 0.0165;
  // what a paragraph is, by how it begins, or by what it says
  const KINDS = {
    steelman: /^Steelman/, conceded: /\bConceded\b/, reason: /\bReason:/, crux: /^(Remaining crux|Crux):/, position: /^(Scope|Revised position|Narrowed position)/, values: /^Facts vs values|\bvalues point\b/,
    disputed: /^(Rebuttal|Strongest|A second, smaller objection|What remains disputed)/, joint: /proposed joint conclusion/i, conclusion: /^(I accept the revised conclusion|Rust is a better)/, shared: /^(Revised position and proposed|Proposed|Conclusion I accept|I accept the revised conclusion|Rust is a better)/,
  };
  const talk = story('a', 'b');
  let said = [], moves = [], words = 0, inside = [], tall = 0.8, mid = 0;
  const where = (who, now) => moves.reduce((x, m) => (m.who === who ? x + m.by * ease((now - m.from) / (m.to - m.from)) : x), who ? FAR : -FAR); // of a head
  function listen() {
    const all = debate(), rounds = all.length / 2;
    let clock = 0.6;
    words = 0;
    moves = [];
    talk.when.clear();
    said = all.map(({ name, said: paras }, i) => {
      const who = i % 2, begin = clock, first = words, beads = [];
      let long = -GAP;
      const cuts = paras.map((text, n) => {
        const kinds = Object.keys(KINDS).filter((k) => KINDS[k].test(text)), cut = { name: `${name}-${n + 1}`, kinds }, from = begin + (long += GAP) / PACE;
        for (const _ of text.split(/\s+/)) beads.push({ slot: long++, cut });
        const to = begin + long / PACE, gave = text.match(/\bConceded\b/g)?.length;
        if (gave) moves.push({ who, from, to, by: gave * (who ? -1 : 1) });
        talk.when.set(cut.name, [from, to]);
        return cut;
      });
      words += beads.length;
      clock = begin + long / PACE + PAUSE;
      talk.when.set(name, [begin, clock - PAUSE]);
      const round = i >> 1, ring = round === rounds - 1;
      return { name, who, begin, first, beads, long, cuts, ring, wide: ring ? RING : mix(0.92, 0.66, round / Math.max(1, rounds - 2)), z: ring ? 0.22 : mix(-0.22, 0.22, i / (all.length - 1)) };
    });
    talk.end = clock;
    const step = 2 * (FAR - NEAR) / moves.reduce((sum, m) => sum + Math.abs(m.by), 0);
    for (const m of moves) m.by *= step;
    mid = (where(0, clock) + where(1, clock)) / 2; // where they meet: nearer to the one who gave way less
    inside = Array.from({ length: words }, () => ball(R * 0.8, 0.05));
  }
  const heads = {
    make() {
      listen();
      const long = said.reduce((sum, s) => sum + s.wide, 0), head = (who, [x, y, z]) => dot(x, y, z, (who ? 0.88 : 0.12) + y * 0.45, 0.9, 0.12, 8 + 10 * (words + who));
      const shape = build([
        ...said.map((s) => [64 * s.wide / long, () => {
          const k = upTo(s.beads.length), { cut: { name, kinds } } = s.beads[k], own = s.who ? 0.96 : 0.06, both = kinds.includes('shared'), turned = both ? rnd() < 0.5 : kinds.includes('steelman') || kinds.includes('conceded');
          part(name);
          dot(...ball(BEAD, 0.1), (turned ? 1 - own : own) + fuzz() * 0.03, both ? 1.7 : 1.4, 0.12, 8 + 10 * (s.first + k));
        }]),
        ...[0, 1].flatMap((who) => [
          [13, () => { part('ab'[who]); head(who, ball(R, rnd() < 0.72 ? 1 : 0.2)); }],
          [2, () => { let q; do q = ball(R, rnd() < 0.72 ? 1 : 0.2); while ((who ? -q[0] : q[0]) < NEAR); part('agreed'); head(who, q); }], // what the two share in the end
          [4, () => { const [x, y] = circle(HALO + fuzz() * 0.006); part('ab'[who]); dot(x, y, fuzz() * 0.006, who ? 1 : 0.2, 1.4, 0.12, 8 + 10 * (words + who)); }],
        ]),
      ], 0.12);
      const cuts = said.flatMap((s) => s.cuts), like = (kind, list = cuts) => list.filter((c) => c.kinds.includes(kind)).map((c) => c.name);
      for (const s of said) group(shape, s.name, s.cuts.map((c) => c.name));
      for (const kind of Object.keys(KINDS)) group(shape, kind, like(kind));
      for (const who of 'ab') group(shape, `${who}-conceded`, like('conceded', cuts.filter((c) => c.name[0] === who)));
      return shape;
    },
    step(dt, still, t) {
      talk.go(dt, still, t);
      const { now } = talk, x = [where(0, now), where(1, now)], z = mix(-0.22, 0.22, now / talk.end), low = Math.min(RING, FLOOR + 0.66 * tall - 0.16);
      for (const s of said) {
        const head = (now - s.begin) * PACE, up = s.who ? -1 : 1;
        s.beads.forEach(({ slot }, k) => {
          const i = s.first + k, far = Math.min(head, s.long) - slot - 0.5;
          if (far <= 0) { const q = inside[i]; at(i, x[s.who] + q[0], q[1], z + q[2]); return; }
          const a = far / s.long * Math.PI, over = Math.sin(a);
          at(i, (s.ring ? mid : 0) - up * s.wide * Math.cos(a), up * (s.ring ? low * over : FLOOR + s.wide * tall * over), s.z);
        });
      }
      x.forEach((v, who) => at(words + who, v, 0, z));
      send(words + 2);
    },
    reach(room) {
      const [wide, up, down, size] = fit(room, 1.05, 0.66, 1.34);
      tall = (up - FLOOR - 0.03) / 0.92;
      talk.high = up * 1.08;
      return [wide, up, down, size];
    },
    turn: () => mul(rx(0.1), ry(Math.sin(talk.swung * 0.24) * 0.36)),
    push: 0.1,
  };

  /* ---------- prompt-expander ---------- */
  const TIP = -0.66, MOUTH = -0.1, IDEA = -1.04, WIDE = 1.14, CHARS = 84, RATE = 70, FLY = 0.8; // RATE: words a second. FLY: how long one of them is on its way
  const ROOM = 0.045, ROUND = 16; // what you point at stands clear of the lines round it: by how much, and how many of them make room
  // what the page says about the prompt, and how to find the lines of it that do
  const TOPICS = { 'dry-run': /dry run/i, undo: /\bundo\b/i, 'same-time': /same timestamp/, tests: /\btests\b|unittest/, code: /Python 3|Pillow|unittest|stderr/ };
  const horn = (k) => 0.02 + k ** 2.2 * 0.98, pen = story('idea'), about = new Map(); // about: the lines of a part or a topic
  let rows = [], dashes = [], half = 1, was;
  function read() {
    const starts = [];
    let p = 1, line = 0;
    rows = [];
    about.clear();
    for (const source of prompt().text.split('\n')) {
      const head = source.startsWith('## '), name = () => `part-${p}-${line}`;
      if (head) { p++; line = 0; }
      for (const text of source.replace('## ', '').match(/\S.{0,83}(?!\S)/g) || ['']) rows.push({ name: name(), p, head, text, up: 0, to: 0 });
      if (!source.trim()) continue;
      for (const topic of [`part-${p}`, ...Object.keys(TOPICS).filter((k) => TOPICS[k].test(source))]) about.set(topic, [...about.get(topic) || [], name()]);
      line++;
    }
    dashes = rows.flatMap((row, r) => {
      const char = WIDE / CHARS * (row.head ? 1.5 : 1);
      return [...row.text.matchAll(/\S+/g)].map((m) => ({ row, x: MOUTH + m.index * char, y: 1 - (r + 0.5) / rows.length * 2, long: m[0].length * char - 0.004, thick: row.head ? 0.0068 : 0.0046 }));
    });
    pen.when.clear();
    dashes.forEach((d, i) => { // a part has arrived before the next one sets off
      const { p } = d.row;
      d.from = i / RATE + (p - 1) * FLY;
      pen.when.set(`part-${p}`, [starts[p] ??= d.from, pen.end = d.from + FLY]);
    });
  }
  function makeRoom(names) {
    const on = new Set(names?.flatMap((n) => about.get(n) || n)), blocks = [];
    rows.forEach((row, r) => {
      const above = rows[r - 1]?.lit;
      row.lit = row.text ? on.has(row.name) : above;
      if (row.lit && above) blocks[blocks.length - 1][1] = r; else if (row.lit) blocks.push([r, r]);
    });
    rows.forEach((row, r) => {
      row.to = blocks.reduce((sum, [a, b]) => { const far = r < a ? a - r : r > b ? b - r : 0; return sum + Math.sign(far) * ROOM * Math.max(0, 1 - (Math.abs(far) - 1) / ROUND) ** 2; }, 0);
    });
  }
  const page = {
    make() {
      read();
      const { idea } = prompt(), ideas = [...idea.matchAll(/\S+/g)], long = (n) => IDEA + n / idea.length * (TIP - IDEA);
      const ink = dashes.map((d) => d.long * d.thick * (d.row.head ? 1.6 : 1)), all = ink.reduce((a, b) => a + b), pick = dashes.flatMap((_, i) => Array(Math.ceil(ink[i] / all * 6000)).fill(i));
      const shape = build([
        [62, () => { const i = oneOf(pick), { row, long, thick } = dashes[i]; part(row.name); dot(rnd() * long, fuzz() * thick, fuzz() * 0.008, row.head ? 1 : 0.12 + (row.p % 4) * 0.2, row.head ? 1.75 : 1.2, 0.06, 5 + 10 * i); }],
        [4, () => { const m = oneOf(ideas); part('idea'); dot(long(m.index + rnd() * m[0].length), fuzz() * 0.013, fuzz() * 0.013, 1, 1.3, 0.16); }],
        [17, () => { const k = rnd() ** 0.75, a = rnd() * TAU, r = horn(k); dot(mix(TIP + 0.02, MOUTH - 0.03, k), Math.sin(a) * r, Math.cos(a) * r * 0.4, 0.95 - k * 0.6, 0.75 - k * 0.45, 0.08, 1); }],
      ]);
      about.forEach((lines, name) => group(shape, name, lines));
      group(shape, 'prompt', [...new Set(dashes.map((d) => d.row.name))]);
      return shape;
    },
    step(dt, still, t) {
      pen.go(dt, still, t);
      const names = lit(), soon = still ? 1 : 1 - Math.exp(-dt * 9);
      if (names !== was) makeRoom(was = names);
      for (const row of rows) row.up += (row.to - row.up) * soon;
      dashes.forEach(({ row, x, y, from }, i) => { // through the horn, then along its line
        const k = (pen.now - from) / FLY;
        if (k <= 0) { at(i, GONE, 0, 0); return; }
        const far = (1 - (1 - Math.min(1, k)) ** 2) * (x - TIP), out = Math.min(1, far / (MOUTH - TIP));
        at(i, TIP + far, y * half * horn(out) + row.up * out, 0);
      });
      send(dashes.length);
    },
    part: () => [[1, 0, 0, 0, half, 0, 0, 0, 1]], // the horn opens as wide as the page is high
    reach(room) {
      const [wide, up, down, size] = fit(room, 1.06, 0.7, 1.12);
      half = up - 0.02;
      pen.high = up * 1.08;
      return [wide, up, down, size];
    },
    turn: () => mul(rx(0.06), ry(-0.12 + Math.sin(pen.swung * 0.24) * 0.3)),
    push: 0.1,
  };

  return { '/resources/agent-debate/': heads, '/resources/prompt-expander/': page };
});
