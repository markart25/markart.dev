// dust/cards.js — a blackjack table. The game in the home page's terminal (term.js) and the ones on
// /blackjack-rust/ are played on it. It is loaded when it is asked for, like things.js.
//
// What lies on it is handed in with Dust.remake('table', { hand }):
//
//   dealer: [10, null]   the dealer's cards in the order they came: 11 is an ace, null lies face down
//   hands: [[5, 7]]      yours. After a split there are two
//   chips: 100           what you own, and bets: [10] how much of it stands in front of each hand
//   left: 307            the cards in the shoe. The rest of the six decks is in the tray
//   says, pays           once it is over, for each hand: what the program prints, and what it pays
//   turn, pair           which of two hands is being played; whether a pair can be split
//   still                put it all down at once, instead of dealing
//   lit                  the parts that stand out, until somebody has won
//   can(part)            what a click on a part does: { says: 'hit', go, line }, line being the one on the page that
//                        does the same. Without `go` it is only to look at, and marks that line
//
// A card that is new slides out of the shoe and turns over, one that was face down turns where it lies, and
// those of the last hand go to the tray. For that a card is made of 140 clumps of dots (group 8). Everything
// else just gets another place, and its dots go there by themselves: every dot belongs to the same card,
// chip or number as long as there is one (`drawn`).
//
// Each part has a name: shoe, tray, dealer, you-1, you-2, split (the second card of a pair), bet-1, bet-2,
// chip-1 to chip-500, three-two and soft-17 (what is printed on the cloth), says.

window.Dust.more(({ build, dot, ink, tint, rrect, strand, circle, between, fuzz, side, upTo, oneOf, part, rnd, sway, mul, ry, at, send, ahead, held, pointer, hand }) => {
  const TAU = Math.PI * 2, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mix = (a, b, k) => a + (b - a) * k, to1 = (k) => Math.max(0, Math.min(1, k)), sum = (list) => list.reduce((a, b) => a + b, 0);
  const ease = (k) => { k = to1(k); return k * k * k * (k * (k * 6 - 15) + 10); };
  const COLS = 10, ROWS = 14, CELLS = COLS * ROWS, MOST = 60, SIX = 312;

  /* ---------- the table: x to the right, y away from you, h above it ---------- */
  const on = (x, y, h = 0) => [x, h, -y];
  // where things are on it: in a wide room, in the narrow one beside a page, and in a small one, where less has to be bigger
  const WIDE = { card: [0.33, 0.47], w: 1.18, top: 0.87, mid: 0.2, foot: -1, shoe: [0.95, 0.54], out: 0.21, turned: 0.2, tray: [-0.96, 0.5], dealer: [0.03, 0.58], print: [-0.04, 0.205], lines: [[0.05, 0.053], [-0.055, 0.044]], you: -0.155, bet: -0.515, own: -0.83, across: [0.88, 1.3], half: 0.8, apart: 0.47, chip: 0.088, count: 0.15, says: 0.13, reach: [1.22, 0.72, 0.93] };
  const TALL = { card: [0.36, 0.51], w: 0.94, top: 1.27, mid: 0.3, foot: -1.2, shoe: [0.6, 0.95], out: 0.27, turned: 0.42, tray: [-0.62, 0.97], dealer: [0, 0.47], print: [0, 0.065], lines: [[0.05, 0.06], [-0.06, 0.048]], you: -0.34, bet: -0.73, own: -1, across: [1.1, 1.2], half: 0.76, apart: 0.42, chip: 0.088, count: 0.15, says: 0.13, reach: [0.98, 1.04, 1.12] };
  const SMALL = { big: true, card: [0.42, 0.58], w: 1.2, top: 0.86, mid: 0.15, foot: -1, shoe: [0.97, 0.5], out: 0.16, turned: 0.2, tray: [-1.25, 0.6], dealer: [-0.12, 0.485], print: [0, 0.1], you: -0.285, own: -0.82, across: [1.2, 1.36], half: 0.92, apart: 0.54, chip: 0.11, count: 0.21, says: 0.15, reach: [1.25, 0.72, 0.93] };
  const fits = (l, room) => Math.min(room.w / l.reach[0] / 2, room.h / (l.reach[1] + l.reach[2])) * innerHeight / 2; // how many pixels one of its units gets in a room
  let f = WIDE;
  const bow = (y) => (y > f.mid ? [7, f.top - f.mid] : [2.9, f.mid - f.foot]); // straight where the dealer stands, round on your side
  const inside = (x, y) => { const [n, b] = bow(y); return Math.abs(x / f.w) ** n + Math.abs((y - f.mid) / b) ** n < 1; };
  function rim() { // spots all along its edge, the same way apart
    const way = Array.from({ length: 2400 }, (_, i) => {
      const a = i / 2400 * TAU, c = Math.cos(a), s = Math.sin(a), [n, b] = bow(f.mid + s);
      return [Math.sign(c) * Math.abs(c) ** (2 / n) * f.w, f.mid + Math.sign(s) * Math.abs(s) ** (2 / n) * b];
    }), spots = [];
    way.forEach((p, i) => { const q = way[(i + 1) % way.length], long = Math.hypot(q[0] - p[0], q[1] - p[1]); for (let k = 0; k < long; k += 0.004) spots.push([mix(p[0], q[0], k / long), mix(p[1], q[1], k / long)]); });
    return spots;
  }

  /* ---------- what is printed ---------- */
  // a card as the program draws it: the value in two corners and no suit, or hatched (0). In a small room the value is big
  // and in the middle of what can be seen of the card, `seen` wide
  const faces = {}, face = (v, seen) => (faces[`${f.card} ${v} ${f.big && v ? seen : ''}`] ||= ink(...f.card, (g, W, H) => {
    g.lineWidth = W * (f.big ? 0.045 : 0.036); g.strokeStyle = tint(0, v ? 1.2 : 0.8);
    rrect(g, W * 0.025, W * 0.025, W * 0.95, H - W * 0.05, W * 0.11); g.stroke();
    if (!v) {
      g.beginPath(); g.rect(W * 0.1, W * 0.11, W * 0.8, H - W * 0.22); g.clip();
      g.lineWidth = W * 0.026; g.beginPath();
      for (let i = -6; i < 9; i++) { g.moveTo(i * W / 6 + W * 0.05, H); g.lineTo(i * W / 6 + W * 0.05 + H * 0.4, 0); }
      g.stroke();
      return;
    }
    const s = v === 11 ? 'A' : `${v}`, wide = W * seen / f.card[0];
    g.fillStyle = tint(0, 1.4);
    if (f.big) {
      g.font = `800 ${Math.min(W * 0.78, wide * (s[1] ? 0.68 : 1))}px Onest`; g.textAlign = 'center';
      g.fillText(s, wide * 0.52, H * 0.52);
      return;
    }
    g.font = `800 ${W * 0.44}px Onest`;
    g.fillText(s, W * 0.1, W * 0.31);
    g.translate(W * 0.9, H - W * 0.31); g.rotate(Math.PI); g.fillText(s, 0, 0);
  }, 300));
  // a line of text `tall` high, or smaller if it would be wider than `wide`; its middle is at 0, 0
  const texts = {}, say = (text, tall, wide = 9) => (texts[`${text} ${tall} ${wide}`] ||= (() => {
    const m = document.createElement('canvas').getContext('2d');
    m.font = '800 100px Onest';
    const em = m.measureText(text).width / 100, px = Math.min(tall / 0.7, wide / em), w = em * px * 1.04;
    return ink(w, px * 0.86, (g, W, H) => { g.font = `800 ${px / w * W}px Onest`; g.textAlign = 'center'; g.fillStyle = tint(0, 1); g.fillText(text, W / 2, H * 0.52); }, Math.round(Math.max(120, Math.min(900, w * 700))));
  })());
  // the lines on the cloth, bent like the table's edge. Real tables say how they pay and what the dealer does: these are this game's rules
  const RULES = [['three-two', 'BLACKJACK PAYS 3 TO 2'], ['soft-17', 'DEALER HITS SOFT 17']], prints = new Map();
  const print = () => prints.get(f) || prints.set(f, ink(1.7, 0.4, (g, W, H) => {
    const u = W / 1.7, R = 3.1;
    g.textAlign = 'center';
    RULES.forEach(([, text], n) => {
      const [y, tall] = f.lines[n];
      g.font = `800 ${tall / 0.7 * u}px Onest`; g.fillStyle = tint(0, 1, n);
      const wide = [...text].map((c) => g.measureText(c).width / u + tall * 0.16);
      let x = -sum(wide) / 2;
      [...text].forEach((c, i) => {
        const a = (x + wide[i] / 2) / R;
        x += wide[i];
        g.save(); g.translate(W / 2 + Math.sin(a) * R * u, H / 2 - (y + R - Math.cos(a) * R) * u); g.rotate(-a); g.fillText(c, 0, 0); g.restore();
      });
    });
  }, 1500)).get(f);

  /* ---------- the cards, and how they get to where they are ---------- */
  const place = (i, n) => (n > 1 ? (i ? 1 : -1) * f.apart : 0); // the middle of a hand
  const count = (list) => { let all = sum(list), aces = list.filter((v) => v === 11).length; while (all > 21 && aces--) all -= 10; return all; }; // as the program does it: an ace is 11 until that is too much
  const gap = (many, n, dealer) => Math.min(f.card[0] + 0.045, ((dealer ? f.across[0] : n > 1 ? f.half : f.across[1]) - f.card[0]) / Math.max(1, many - 1)); // from one card to the next
  const end = (list, n, dealer) => (gap(list.length, n, dealer) * Math.max(1, list.length - 1) + f.card[0]) / 2; // half as wide as a hand is
  // a spot: x, y, h, how it lies on the table (a) and how far it is turned over (flip: Math.PI is face up)
  const inShoe = (i) => { const u = (i * 0.035 - f.out) * f.card[0] / 0.36, c = Math.cos(f.turned), s = Math.sin(f.turned); return [f.shoe[0] + u * c, f.shoe[1] + u * s, 0.03 + i * 0.022, f.turned, 0.42]; };
  const inTray = (n, i) => [f.tray[0], f.tray[1], 0.03 + (SIX - n) / SIX * 0.3 + i * 0.004, -f.turned * 0.6];
  let cards = [], coming = null, clock = 0, last = -9, owed = false, said = null, anew = false; // cards: what lies there; coming: what is being made; said: the numbers on show, and owed: new ones that wait until the cards are there
  // the cards of `now`: the ones that lie there already keep their slot, and with it their dots
  function lay(now) {
    const old = new Map(cards.filter((c) => !c.gone).map((c) => [c.key, c])), n = now.hands.length, [CW] = f.card;
    if (n > 1 && old.has('0-1') && !old.has('1-0')) { old.set('1-0', old.get('0-1')); old.delete('0-1'); } // a split: the second card begins a hand of its own
    const want = [now.dealer, ...now.hands].flatMap((list, w) => list.map((v, i) => {
      const who = w - 1, dealer = who < 0, step = gap(list.length, n, dealer), [x, y] = dealer ? f.dealer : [place(who, n), f.you];
      return {
        key: `${dealer ? 'd' : who}-${i}`, v, colour: dealer ? 0.5 : 0.95, dim: now.turn == null || dealer || who === now.turn ? 1 : 0.4,
        name: dealer ? 'dealer' : now.pair && i === 1 ? 'split' : `you-${who + 1}`, seen: i < list.length - 1 ? Math.min(CW, step) : CW, // the next card lies over the rest
        to: [x + (i - (list.length - 1) / 2) * step, y, 0.004 + i * 0.006, ((i * 7 + w * 3) % 5 - 2) * 0.011, v ? Math.PI : 0],
      };
    }));
    const known = new Map(want.map((c) => [c.key, c]));
    if ([...old].some(([key, c]) => !known.has(key) || (c.v && c.v !== known.get(key).v))) return cards.map((c, i) => ({ ...c, seen: CW, dim: 0.5, gone: true, to: [...inTray(now.left ?? SIX, i), c.to[4]] })); // another hand: first these go to the tray
    let next = old.size;
    want.forEach((c) => { const was = old.get(c.key); c.slot = was ? was.slot : next++; c.fresh = !was; c.turns = !!was && !was.v && !!c.v; });
    return want.sort((a, b) => a.slot - b.slot).slice(0, MOST - 4);
  }
  const where = (c, t) => { // the spot it is at
    const k = (t - c.t0) / c.takes, e = ease(k), p = c.from.map((v, i) => mix(v, c.to[i], e));
    if (c.fresh || c.turns) p[4] = mix(c.from[4], c.to[4], ease((k - 0.12) / 0.88));
    p[2] += c.lift * Math.sin(Math.PI * to1(k));
    return p;
  };
  const frame = ([x, y, h, a, flip]) => { const c = Math.cos(a), s = Math.sin(a), k = Math.cos(flip), up = Math.sin(flip); return [x, h + Math.abs(up) * f.card[0] / 2, -y, k * c, up, -k * s, -s, 0, -c]; }; // its middle, high enough that no edge goes through the table, and which way its short and its long side go
  function set(slot, m) { // the clumps of a card
    for (let i = 0, j = slot * CELLS; i < CELLS; i++, j++) {
      const u = ((i % COLS + 0.5) / COLS - 0.5) * f.card[0], v = ((Math.floor(i / COLS) + 0.5) / ROWS - 0.5) * f.card[1];
      at(j, m[0] + u * m[3] + v * m[6], m[1] + u * m[4] + v * m[7], m[2] + u * m[5] + v * m[8]);
    }
  }
  // a dot of a card. Its place on it, x and y as you read it; the clump it is in; and where it is in that one
  function onCard({ slot, v, to: [, , , a], seen, colour, dim, name }) {
    const [CW, CH] = f.card, paper = rnd() < 0.16, pick = face(v || 0, seen);
    let x, y, b = 0.3;
    do if (paper) { x = between(-0.48, 0.48) * CW; y = between(-0.485, 0.485) * CH; } else [x, y, , b] = pick(); while (x > seen - CW / 2);
    const way = v ? -1 : 1, i = Math.max(0, Math.min(COLS - 1, Math.floor((way * x / CW + 0.5) * COLS))), j = Math.max(0, Math.min(ROWS - 1, Math.floor((y / CH + 0.5) * ROWS)));
    const p = x - way * ((i + 0.5) / COLS - 0.5) * CW, q = y - ((j + 0.5) / ROWS - 0.5) * CH, c = Math.cos(a), s = Math.sin(a);
    part(name);
    dot(p * c - q * s, fuzz() * 0.003, -(p * s + q * c), colour, b * 1.15 * dim, paper ? 0 : 0.1, 8 + 10 * (slot * CELLS + j * COLS + i), paper ? -1.02 : -1);
  }

  /* ---------- chips: any amount in 1s, 5s, 25s, 100s and 500s ---------- */
  const KINDS = [1, 5, 25, 100, 500];
  // with enough small ones among them that every bet can be made up
  function change(n) {
    return KINDS.map((k, i) => {
      const next = KINDS[i + 1] / k, all = Math.floor(n / k), many = next ? all % next + (all >= next ? next : 0) : all;
      n -= many * k;
      return many;
    });
  }
  const take = (from, n) => KINDS.map((_, i) => { const j = KINDS.length - 1 - i, many = Math.min(from[j], Math.floor(n / KINDS[j])); n -= many * KINDS[j]; from[j] -= many; return many; }).reverse(); // the big ones first
  // where each chip is: { id, kind, x, y, up: how many are under it, name, top: what is written on it if none is over it }
  function coins({ chips = 0, bets = [], pays = [], hands }, over) {
    const own = change(chips), kinds = [0, 1, 2, 3, 4].filter((k) => own[k]), list = [], n = bets.length, apart = f.chip * 2.45;
    const pile = (x, y, name, counts, id, total) => {
      const stack = counts.flatMap((many, k) => Array.from({ length: Math.min(many, 12) }, (_, i) => ({ id: id(k, i), kind: k }))).reverse(); // the big ones at the bottom
      stack.forEach((c, i) => list.push({ ...c, x, y, up: i, name, top: i === stack.length - 1 ? total : 0 }));
    };
    bets.forEach((bet, i) => {
      if (!bet) return;
      const [x, y] = n > 1 ? [place(i, n) - f.chip * 1.4, f.bet ?? f.own] : f.big ? [end(hands[0] || [], 1) + f.chip * 1.5, f.you] : [0, f.bet], from = take(own, bet), left = own.slice();
      if (!over || !(pays[i] < 0)) pile(x, y, `bet-${i + 1}`, from, (k, j) => k * 100 + left[k] + j, bet); // the last ones of their kind, so it is the top of a stack that goes. What is lost turns to dust
      if (over && pays[i] > 0) pile(...(f.big && n < 2 ? [x, y - apart] : [x - apart, y]), `bet-${i + 1}`, take(KINDS.map(() => 12), pays[i]), (k, j) => (6 + i) * 1000 + k * 100 + j, pays[i]);
    });
    if (!f.big || n < 2) kinds.forEach((k, i) => pile((i - (kinds.length - 1) / 2) * apart, f.own, `chip-${KINDS[k]}`, own.map((many, j) => (j === k ? many : 0)), (_, j) => k * 100 + j, KINDS[k]));
    return list;
  }

  // which of n things a dot is part of. Every thing draws a number for it, always the same one, and the highest
  // gets it: a new thing takes a few dots from each of the others, one that goes leaves them its own, and the rest stay
  function drawn(ids) {
    const s = (rnd() * 4294967296) | 0;
    let best = -1, k = 0;
    for (let i = 0; i < ids.length; i++) {
      let h = Math.imul(s ^ Math.imul(ids[i] + 1, 0x9e3779b1), 0x85ebca6b);
      h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
      h = (h ^ (h >>> 16)) >>> 0;
      if (h > best) { best = h; k = i; }
    }
    return k;
  }

  /* ---------- playing on it (see `can`, at the top) ---------- */
  const canvas = document.getElementById('dust'), able = (e, says) => { // says: what the label is about. With a mouse that counts, though the table may have turned a little since
    const { can } = hand() || {};
    if (!can || !e?.target.matches?.('#dust, html, body, main, .ws') || window.Dust.info().scene !== 'table') return null;
    const name = (says && can(says) && says) || window.Dust.under(e.clientX, e.clientY, (n) => !!can(n));
    return name ? { name, ...can(name) } : null;
  };
  let mouse = null, aim = null, press = [0, 0], across = 0, leant = 0; // across: where the pointer is in the window, from -1 to 1. leant: how far the table has turned towards it
  function shine() { // what you point at, or else whoever won
    if (window.Dust.info().asked !== 'table') return; // another shape is on its way
    if (aim) window.Dust.hold([aim.name], 0.6); else window.Dust.hold(said?.won.length ? [...said.won, 'says'] : hand()?.lit || null, 0.45);
  }
  function point(e) {
    const a = able((mouse = e)), was = aim;
    if (a?.name === was?.name && a?.says === was?.says && a?.line === was?.line) return;
    aim = a;
    was?.line?.classList.remove('is-told');
    a?.line?.classList.add('is-told');
    canvas.classList.toggle('answers', !!a?.go);
    window.Desk?.tip?.(a?.says, e);
    shine();
  }
  const moved = (e) => Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 8; // the end of a drag
  document.addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY]; }, { passive: true, capture: true });
  document.addEventListener('pointermove', (e) => { across = e.clientX / innerWidth * 2 - 1; if (e.pointerType !== 'touch' && (aim || hand()?.can)) point(e.buttons ? null : e); }, { passive: true });
  for (const [on, by] of [[document.documentElement, 'pointerleave'], [window, 'ws:switch'], [document, 'page']]) on.addEventListener(by, () => point(null));
  document.addEventListener('mousedown', (e) => { if (able(e, aim?.name)?.go) e.preventDefault(); }, true); // the prompt keeps the focus
  document.addEventListener('pointerup', (e) => { // on a phone the strip of dust goes away with the next tap (dust.js), but not with one on the table while you play
    if (e.pointerType !== 'touch' || moved(e) || !(able(e)?.go || (hand()?.can && e.target === canvas && window.Dust.info().scene === 'table'))) return;
    e.stopPropagation();
    dispatchEvent(new PointerEvent('pointercancel', { pointerType: 'touch' })); // it has let go all the same
  }, true);
  document.addEventListener('click', (e) => {
    const a = !moved(e) && able(e, e.pointerType !== 'touch' && aim?.name);
    if (!a?.go) return;
    e.stopPropagation(); // it doesn't leave "just the dust" as well, or go to what the page says about that part
    a.go();
  }, true);

  const SHOWN = { dealer: [10, null], hands: [[11, 10]], chips: 100, bets: [10], left: 308 }; // asked for without a game
  const lies = sway(1.02, 0, 0.05, 0.22);
  const table = {
    make() {
      const now = { dealer: [], hands: [], left: SIX, ...(hand() || SHOWN) }, shown = window.Dust.info().scene === 'table', quick = calm.matches || !shown || anew || !!now.still, desk = document.documentElement.classList.contains('desk');
      if (quick) cards = []; // nothing slides that nobody sees
      if (!shown) f = !desk ? SMALL : document.querySelector('.win-doc') ? TALL : WIDE; // reach knows better, once it is on screen
      anew = false;
      const list = lay(now), gone = !!list[0]?.gone, busy = !quick && (list.some((c) => c.fresh || c.turns || c.gone) || cards.some((c) => clock < c.t0 + c.takes));
      if (!busy || !said || gone) { // the numbers, once the cards are there
        const n = now.hands.length;
        said = { counts: [], words: (!busy && now.says) || null, won: [] };
        if (said.words) (now.pays || []).forEach((pays, i) => { if (pays) said.won.push(...(pays > 0 ? [`you-${i + 1}`, `bet-${i + 1}`] : ['dealer'])); });
        if (!gone) [now.dealer, ...now.hands].forEach((all, i) => {
          const open = all.filter(Boolean), beside = f.count * 1.15 + 0.03;
          if (open.length) said.counts.push({ id: i, text: `${count(open)}`, x: i && n > 1 ? place(i - 1, n) + f.count * 0.95 : (i ? 0 : f.dealer[0]) - end(all, 1, !i) - beside, y: !i ? f.dealer[1] : n > 1 ? f.bet ?? f.own : f.you, colour: i ? 0.95 : 0.5, name: i ? `you-${i}` : 'dealer' });
        });
      }
      const waits = Array.from({ length: gone ? 0 : Math.max(1, 4 - list.length) }, (_, i) => ({ slot: list.length + i, v: null, to: inShoe(i), seen: f.card[0], colour: 0.4, dim: 0.45, name: 'shoe' })), slots = Array.from({ length: Math.max(9, list.length + waits.length) }, (_, i) => i), all = [...list, ...waits];
      const chips = coins(now, !!said.words), tops = chips.filter((c) => c.top), things = [...chips.map((c) => c.id), ...[0, 1, 2].flatMap((n) => tops.map((c) => 20000 + n * 10000 + c.id))], ids = [...things, ...Array.from({ length: Math.max(0, 40 - things.length) }, (_, i) => 90000 + i)], R = f.chip, THICK = R * 0.2;
      const edge = rim(), lines = f.lines && print(), { counts } = said, words = said.words?.map((s, i, { length }) => [say(s, f.says, length > 1 ? f.half : f.across[1] * 1.15), place(i, length)]);
      const k = f.card[0] / 0.36, cs = Math.cos(f.turned), sn = Math.sin(f.turned), broad = f.card[1] / 2 + 0.02, shoe = (u, v, h) => on(f.shoe[0] + u * k * cs - v * sn, f.shoe[1] + u * k * sn + v * cs, h * k);
      const ct = Math.cos(f.turned * 0.6), st = Math.sin(-f.turned * 0.6), tray = (u, v, h) => on(f.tray[0] + u * ct - v * st, f.tray[1] + u * st + v * ct, h);
      const cloth = () => { let x, y; do { x = between(-1, 1) * f.w; y = between(f.foot, f.top); } while (!inside(x, y)); dot(...on(x, y, -0.004), 0.25, 0.13, 0, 0, -1.1); };
      const SIDE = [[-0.22, 0], [-0.2, 0.07], [0.15, 0.33], [0.2, 0.33], [0.2, 0]], pack = Math.max(1, Math.ceil(now.left / 24)), used = Math.ceil((SIX - now.left) / 24);
      const s = build([
        [44, () => { const c = all[drawn(slots)]; if (c) onCard(c); else cloth(); }],
        [16, () => {
          const i = drawn(ids), c = i < chips.length ? chips[i] : tops[(i - chips.length) % (tops.length || 1)];
          if (i >= things.length) { cloth(); return; }
          part(c.name);
          const h = c.up * THICK, colour = 1 - c.kind * 0.22, a = rnd() * TAU, q = rnd();
          if (i < chips.length) { // its side, with six light marks
            const mark = Math.floor(a / TAU * 12) % 2; dot(c.x + Math.cos(a) * R, h + (q < 0.6 ? THICK : q * THICK), -(c.y + Math.sin(a) * R), colour, q < 0.6 ? 1 : mark ? 1.1 : 0.4, 0.06);
          } else if (q < 0.42) { // the face of the top one: a ring, and what it is worth
            const [x, y] = circle(R * (q < 0.28 || f.big ? 1 : 0.74) + fuzz() * 0.002); dot(c.x + x, h + THICK, -(c.y + y), colour, q < 0.28 ? 1.4 : 0.8, 0.1);
          } else { const [x, y] = say(`${c.top}`, R * (f.big ? 1 : 0.78), R * (f.big ? 1.6 : 1.3))(); dot(c.x + x, h + THICK, -(c.y + y), colour, 1.7, 0.12); }
        }],
        [9, () => {
          if (words) { const [pick, x0] = words[drawn(words.map((_, i) => i))], [x, y] = pick(); part('says'); dot(...on(f.print[0] + x0 + x, f.print[1] + y, 0.01), 1, 1.6, 0.16); return; }
          if (!lines) { cloth(); return; }
          const [x, y, , , n] = lines(); part(RULES[n][0]); dot(...on(f.print[0] + x, f.print[1] + y), n ? 0.35 : 0.6, n ? 0.6 : 0.75, 0.05);
        }],
        [4, () => { const c = counts[drawn([0, 1, 2])]; if (!c) { cloth(); return; } const [x, y] = say(c.text, f.count)(); part(c.name); dot(...on(c.x + x, c.y + y, 0.01), c.colour, 1.5, 0.14); }],
        [6, () => { // the shoe: a box that is lower at its mouth
          part('shoe');
          const i = upTo(SIDE.length), a = SIDE[i], b = SIDE[(i + 1) % SIDE.length], v = side() * broad;
          dot(...(rnd() < 0.66 ? strand(shoe(a[0], v, a[1]), shoe(b[0], v, b[1]), 0.003) : strand(shoe(a[0], -broad, a[1]), shoe(a[0], broad, a[1]), 0.003)), 0.3, 0.9, 0.06);
        }],
        [6, () => { // and the cards in it, a line for every 24
          part('shoe');
          const u = -0.15 + (upTo(pack) + 0.5) / 13 * 0.25, q = rnd(), v = side() * (broad - 0.025);
          dot(...(q < 0.7 ? shoe(u + 0.1, between(-1, 1) * (broad - 0.025), 0.3) : strand(shoe(u, v, 0.02), shoe(u + 0.1, v, 0.3), 0.002)), 0.45, q < 0.7 ? 1.05 : 0.5, 0.04);
        }],
        [3.5, () => { // the tray, and what has been played, a line for every 24 as well
          if (f.big) { cloth(); return; }
          part('tray');
          const q = rnd(), high = used && q < 0.6 ? upTo(used) + 1 : 0, w = f.card[0] / 2 + (high ? 0 : 0.02), d = f.card[1] / 2 + (high ? 0 : 0.02), a = rnd() < d / (w + d);
          dot(...tray(a ? side() * w : between(-w, w), a ? between(-d, d) : side() * d, high ? high * 0.023 : 0), high ? 0.45 : 0.3, high ? 0.7 : 0.75, 0.05);
        }],
        [8, () => { const [x, y] = oneOf(edge), q = rnd(), out = q < 0.32 ? 0 : q < 0.5 ? 1 : rnd(), c = 1 + out * 0.055; dot(x * c, Math.sin(out * Math.PI) * 0.03, -(f.mid + (y - f.mid) * c), 0.28, q < 0.32 ? 0.95 : q < 0.5 ? 0.6 : 0.35, 0.05); }], // the edge: two lines and the padding between them
        [3.5, cloth],
      ], 0.1, true);
      coming = { shape: s, list, waits, quick, owed: busy };
      return s;
    },
    step(dt, still, t) {
      leant += ((pointer() && !still ? across : 0) - leant) * (still ? 1 : 1 - Math.exp(-dt * 6));
      if (coming && !coming.shape.more) { // it is on the screen now: what is new sets off
        const { list, waits, quick } = coming, was = new Map(cards.map((c) => [c.slot, c])), at0 = clock = quick || still || t - last > 0.5 ? -99 : t;
        let late = list.some((c) => c.turns) ? 0.42 : 0;
        for (const c of list) {
          const o = was.get(c.slot);
          c.from = o && !c.fresh ? where(o, t) : inShoe(0);
          c.lift = c.fresh ? 0.12 : c.gone ? 0.1 : 0;
          c.takes = c.fresh ? 0.5 : c.turns ? 0.55 : 0.36;
          c.t0 = at0 + (c.fresh ? late : c.gone ? c.slot * 0.03 : 0);
          if (c.fresh) late += 0.19;
        }
        cards = list;
        cards.waits = waits;
        owed = coming.owed;
        coming = null;
        shine();
        if (mouse) point(mouse); // something else may lie under it now
      }
      clock = last = t;
      if (!aim && said?.won.length && !held()) shine(); // something else was pointed at meanwhile
      for (const c of cards) set(c.slot, t > c.t0 + c.takes + 0.1 ? frame(c.to) : ahead((s) => frame(where(c, s)), t, still));
      for (const c of cards.waits || []) set(c.slot, frame(c.to));
      send((cards.length + (cards.waits?.length || 0)) * CELLS || 1);
      if (owed && cards.every((c) => t >= c.t0 + c.takes)) { // they are there: now the numbers, and room for the next hand
        owed = false;
        if (cards[0]?.gone) cards = [];
        window.Dust.remake('table', {});
      }
    },
    reach(room) {
      const best = fits(TALL, room) > fits(WIDE, room) ? TALL : WIDE, want = fits(best, room) < 200 ? SMALL : best;
      if (want !== f) { f = want; said = null; anew = true; setTimeout(() => window.Dust.remake('table', {})); } // the room is another shape than it was made for
      return f.reach;
    },
    push: 0.04, // what you point at has to stay where it is
    turn: (t) => mul(ry(-leant * 0.18), lies(t)), // dust.js turns every shape 0.22 towards the pointer: here the next chip would come under it
  };

  return { table };
});
