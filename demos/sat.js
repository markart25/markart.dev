// demos/sat.js — the 3-SAT phase transition, measured while you watch.
//
// A small DPLL solver (unit propagation, then branch on a variable from the
// shortest open clause) written for this page. It makes random 3-SAT
// instances at each clause-to-variable ratio, solves every one, and plots
// how many branching decisions it needed, or how long it took, and how many
// were satisfiable.
// Nothing is recorded: every run is new random instances in the visitor's
// browser.

(() => {
  const host = document.getElementById('sat-demo');
  if (!host) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const canvas = host.querySelector('canvas'), ctx = canvas.getContext('2d');
  const selN = $('n'), btn = $('run'), sPeak = $('peak'), sHalf = $('half'), sCount = $('count'), sTook = $('took'), selBars = $('bars'), note = $('note');
  const timed = () => selBars.value === 'time', height = (r) => (timed() ? r.ms : r.mean); // what the bars show
  const ms = (v) => `${v < 0.01 ? '< 0.01' : v.toFixed(v < 1 ? 2 : v < 10 ? 1 : 0)} ms`;

  const RATIOS = []; for (let r = 2; r <= 7; r += 0.25) RATIOS.push(r);
  const PER = 30; // instances per ratio

  function instance(n, m, rnd = Math.random) {
    const cls = [];
    for (let i = 0; i < m; i++) {
      const a = 1 + Math.floor(rnd() * n);
      let b; do { b = 1 + Math.floor(rnd() * n); } while (b === a);
      let c; do { c = 1 + Math.floor(rnd() * n); } while (c === a || c === b);
      cls.push([rnd() < 0.5 ? a : -a, rnd() < 0.5 ? b : -b, rnd() < 0.5 ? c : -c]);
    }
    return cls;
  }

  // returns { sat, decisions, tree }: the tree is every branch it tried, for the dust beside the page
  function dpll(n, cls) {
    const up = [0], deep = [0], trying = [0]; // each branch's parent and depth; the branches it is inside right now
    const lits = [0], sets = [0], broke = []; // what was guessed on it, how many others that settled, and the clause that can't be true any more
    const val = new Int8Array(n + 1); // 0 unset, 1 true, -1 false
    const trail = [];
    let decisions = 0, broken = null;
    const set = (lit) => { val[Math.abs(lit)] = lit > 0 ? 1 : -1; trail.push(Math.abs(lit)); };
    const undo = (to) => { while (trail.length > to) val[trail.pop()] = 0; };
    // unit propagation: false on a conflict. Otherwise the variable to branch on (0 = all satisfied)
    function propagate() {
      for (;;) {
        let unit = 0, pick = 0, shortest = 4;
        for (let i = 0; i < cls.length; i++) {
          const c = cls[i];
          let open = 0, last = 0, sat = false;
          for (let k = 0; k < 3; k++) {
            const v = val[Math.abs(c[k])];
            if (v === 0) { open++; last = c[k]; } else if ((v > 0) === (c[k] > 0)) { sat = true; break; }
          }
          if (sat) continue;
          if (open === 0) { broken = c; return false; }
          if (open === 1) { unit = last; break; }
          if (open < shortest) { shortest = open; pick = last; }
        }
        if (unit) { set(unit); continue; }
        return pick;
      }
    }
    function solve() {
      const mark = trail.length, on = trying[trying.length - 1];
      const pick = propagate();
      sets[on] = trail.length - mark;
      if (pick === false) { broke[on] = broken; undo(mark); return false; }
      if (pick === 0) return true;
      decisions++;
      const here = trail.length;
      for (const lit of [pick, -pick]) {
        up.push(on); deep.push(trying.length); lits.push(lit); trying.push(up.length - 1);
        set(lit);
        if (solve()) return true;
        trying.pop();
        undo(here);
      }
      undo(mark);
      return false;
    }
    const sat = solve();
    return { sat, decisions, tree: { up, deep, lits, sets, broke, decisions, clauses: cls.length, variables: n, found: sat ? trying : [] } };
  }

  const signal = window.Desk?.page?.signal;
  let running = false, busy = false, token = 0; // busy: the dust shows the searches as they are made
  let results = []; // per ratio: { ratio, mean and ms: guesses and time for one of them, satFrac, tree of the hardest one }
  let at = null; // the ratio being pointed at
  const L = 38, R = 38;
  function draw() {
    const dpr = Math.min(2, (devicePixelRatio || 1) * (window.Desk?.zoom?.() || 1)); // big screens show the page larger
    const W = canvas.clientWidth, H = Math.round(Math.min(320, Math.max(200, W * 0.45)));
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const css = getComputedStyle(canvas), accent = css.getPropertyValue('--ac'), ground = css.backgroundColor;
    const ink = (a) => `rgba(${window.__theme.light() ? '20,22,29' : '255,255,255'},${a})`, muted = ink(0.6);
    const T = 28, B = 38;
    const pw = W - L - R, ph = H - T - B;
    const x = (i) => L + (i + 0.5) * (pw / RATIOS.length);
    const max = Math.max(timed() ? 0.01 : 1, ...results.map(height));
    ctx.font = '11px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = muted; ctx.strokeStyle = ink(0.1); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, T + ph + 0.5); ctx.lineTo(W - R, T + ph + 0.5); ctx.stroke();
    ctx.textAlign = 'center';
    RATIOS.forEach((r, i) => { if (Number.isInteger(r)) ctx.fillText(String(r), x(i), H - 22); });
    ctx.fillText('clauses ÷ variables', L + pw / 2, H - 6);
    // bars: mean decisions
    const bw = Math.max(3, (pw / RATIOS.length) * 0.62);
    ctx.fillStyle = accent;
    results.forEach((r, i) => { const h = (height(r) / max) * (ph - 14); ctx.globalAlpha = at === null || at === i ? 1 : 0.45; ctx.fillRect(x(i) - bw / 2, T + ph - h, bw, h); });
    ctx.globalAlpha = 1;
    // the known threshold
    const tx = L + ((4.26 - (RATIOS[0] - 0.125)) / (RATIOS[RATIOS.length - 1] - RATIOS[0] + 0.25)) * pw;
    ctx.beginPath(); ctx.moveTo(tx, T + 14); ctx.lineTo(tx, T + ph);
    ctx.strokeStyle = ground; ctx.lineWidth = 3; ctx.stroke(); // both lines have an edge, or they are lost on the bars
    ctx.setLineDash([3, 4]); ctx.strokeStyle = ink(0.8); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = muted; ctx.fillText('4.26', tx, T + 9);
    // line: fraction satisfiable
    if (results.length) {
      ctx.beginPath();
      results.forEach((r, i) => { const y = T + ph - r.satFrac * (ph - 14); i ? ctx.lineTo(x(i), y) : ctx.moveTo(x(i), y); });
      ctx.strokeStyle = ground; ctx.lineWidth = 4.5; ctx.stroke();
      ctx.strokeStyle = ink(1); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = ink(1);
      results.forEach((r, i) => { ctx.beginPath(); ctx.arc(x(i), T + ph - r.satFrac * (ph - 14), 2, 0, 7); ctx.fill(); });
    }
    ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.fillText(!results.length ? '' : timed() ? ms(max).slice(0, -3) : String(Math.round(max)), 4, T + 22);
    ctx.textAlign = 'right'; ctx.fillText('100%', W - 4, T + 22); ctx.fillText('0%', W - 4, T + ph);
    if (results.length && at === null) { // what each scale counts, in the colour of what it belongs to
      ctx.fillStyle = ink(1); ctx.fillText('solvable', W - 4, 15);
      ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.fillText(timed() ? 'ms each' : 'guesses', 4, 15);
    }
    if (results[at]) {
      const said = say(at), half = ctx.measureText(said).width / 2;
      ctx.fillStyle = ink(1); ctx.textAlign = 'center'; ctx.fillText(said, Math.max(half + 4, Math.min(W - half - 4, x(at))), 15);
    }
  }

  // point at a ratio, or step through them with the arrow keys: its numbers, and on a
  // big screen the hardest search it had
  const say = (i) => `${results[i].ratio.toFixed(2)}: ${Math.round(results[i].mean)} guesses, ${ms(results[i].ms)}, ${Math.round(results[i].satFrac * 100)}% solvable`;
  let resting = 0, most = null, solved = null; // most: the biggest search of the whole run; solved: the biggest that ended in an answer
  function point(i) {
    if (!results[i]) i = null;
    if (i === at) return;
    at = i; draw();
    canvas.setAttribute('aria-valuenow', i === null ? RATIOS[0] : RATIOS[i]);
    canvas.setAttribute('aria-valuetext', i === null ? 'none' : say(i));
    clearTimeout(resting);
    if (document.documentElement.classList.contains('desk')) resting = setTimeout(() => { const tree = i === null ? !running && most?.tree : results[i]?.tree; if (tree) grow(tree); }, 160);
  }
  const under = (e) => { const b = canvas.getBoundingClientRect(), W = canvas.clientWidth; point(Math.max(0, Math.min(RATIOS.length - 1, Math.floor(((e.clientX - b.left) / b.width * W - L) / (W - L - R) * RATIOS.length)))); };
  canvas.style.touchAction = 'pan-y'; // a finger can slide along it
  canvas.addEventListener('pointermove', under);
  canvas.addEventListener('click', under);
  canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') point(null); }); // a finger leaves when it lifts: what it chose stays
  canvas.addEventListener('pointercancel', () => point(null)); // it was scrolling the page
  canvas.addEventListener('blur', () => point(null));
  canvas.addEventListener('keydown', (e) => {
    const last = results.length - 1, by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    const to = by ? (at ?? (by > 0 ? -1 : last + 1)) + by : { Home: 0, End: last }[e.key];
    if (to === undefined || last < 0 || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); point(Math.max(0, Math.min(last, to)));
  });

  /* ------------------------------------------------------------------
     The tree in the dust (dust/search.js) is one of these searches, and a light goes through it the way the
     solver went. The row under the numbers stops it and steps it, pointing at a branch sends it there, and some
     words of the text have a way or a tree of their own for it (data-way)
     ------------------------------------------------------------------ */
  const HERE = '/research/p-vs-np/', dust = document.getElementById('dust'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const stop = $('stop'), step = $('step'), told = $('told');
  const seeded = (seed) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const known = {}, search = (seed) => (known[seed] ||= dpll(50, instance(50, 213, seeded(seed))).tree); // always the same one
  const FIRST = 426, HARD = 981, EASY = 3691; // the one that dust/search.js begins with, and the hardest and the easiest of seeds 1 to 6000
  let there = null, over = null, pin = null, way = '', before = null; // the tree that is there; the branch that is pointed at, and the one it was stopped at; the words that are pointed at, and the tree there was before those

  const lit = (l) => `${l < 0 ? 'not ' : ''}x${Math.abs(l)}`;
  function about({ deep, lits, sets, broke, found, clauses, variables }, i, brief) { // what was guessed there, and what it led to. brief: for the label beside the pointer, which is in the way of the tree
    if (!i) return `${brief ? '' : `${variables} variables, ${clauses} clauses, `}nothing guessed yet`;
    let below = 0;
    while (deep[i + below + 1] > deep[i]) below++;
    return [
      `x${Math.abs(lits[i])} = ${lits[i] > 0}`,
      !brief && sets[i] && `${sets[i]} other${sets[i] > 1 ? 's follow' : ' follows'}`,
      broke[i] ? (brief ? 'contradiction' : `“${broke[i].map(lit).join(' or ')}” can’t be true`) : below ? `${below} more branch${below > 1 ? 'es' : ''}, ${found.includes(i) ? 'and the answer' : 'no answer'}` : `${brief ? '' : 'every clause is true: '}the answer`,
    ].filter(Boolean).join(' → ');
  }
  const size = ({ decisions, found }) => `${decisions.toLocaleString('en-GB')} guess${decisions === 1 ? '' : 'es'}${found.length ? ' to the answer' : ', and no answer'}`;

  function mark(i) { step.value = i; step.nextElementSibling.textContent = `${i} of ${step.max}`; step.setAttribute('aria-valuetext', about(there, i)); }
  function guide() { // tells the light where to go, and the row what to say
    const to = over ?? pin;
    Object.assign(there, { goal: busy ? 0 : to ?? (way === 'check' ? way : null), steady: over !== null });
    window.Dust?.hold?.(to === null ? null : ['walk'], 0.45);
    mark(to ?? there.at);
    told.textContent = to === null ? `This tree: ${size(there)}` : about(there, to);
    told.classList.toggle('is-told', over !== null);
    stop.textContent = pin === null ? 'pause' : 'go on';
    stop.hidden = calm.matches; // then it doesn't go by itself
    stop.disabled = step.disabled = busy;
  }
  function grow(tree) {
    if (tree !== there) {
      if (there) there.passed = null;
      if (over !== null) aim(null);
      over = pin = null;
      there = tree;
      tree.at = calm.matches ? tree.found[tree.found.length - 1] || 0 : 0;
      tree.passed = (i) => { if (over === null && pin === null) mark(i); };
      step.max = tree.up.length - 1;
      step.nextElementSibling.style.minWidth = `${step.max.length * 2 + 3}ch`; // or the slider would move with every digit
      window.Dust?.remake?.(HERE, { tree })?.then(() => { if (there === tree && !signal?.aborted) guide(); }); // what is lit in it can only be lit once it is there
    }
    guide();
  }

  // point at a branch in the dust. A click stops the light there and goes to the row
  let mouse = null, press = {}, frame = 0, soon = 0, taking = 0, fast = 0; // fast: until when the pointer is only on its way to somewhere else
  function branchAt(e, px) {
    const { scene, asked, base } = window.Dust?.info?.() || {};
    return scene === HERE && asked === HERE && base === HERE && !busy && e.target.matches?.('#dust, html, body, main') ? there.pick?.(e.clientX, e.clientY, px) ?? null : null;
  }
  function aim(i, e) {
    if (i === over) return;
    over = i;
    window.Desk?.tip?.(i === null ? '' : about(there, i, true), e);
    dust?.classList.toggle('answers', i !== null);
    clearTimeout(soon);
    soon = setTimeout(guide, 50); // not to every branch the pointer runs over
  }
  const on = (what, fn, who = window) => who.addEventListener(what, fn, { passive: true, signal });
  on('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    if (mouse && Math.hypot(e.clientX - mouse.clientX, e.clientY - mouse.clientY) > (e.timeStamp - mouse.timeStamp) / 2) fast = performance.now() + 60;
    mouse = e;
    frame ||= requestAnimationFrame(() => { frame = 0; if (!signal?.aborted) aim(mouse.buttons ? null : branchAt(mouse, 16), mouse); });
  });
  on('pointerleave', (e) => { if (e.pointerType !== 'touch') { mouse = e; aim(null); } }, document.documentElement);
  on('pointerdown', (e) => { press = e; if (e.pointerType === 'touch' && way && !e.target.closest?.('[data-way]')) take(); });
  on('click', (e) => {
    if (Math.hypot(e.clientX - press.clientX, e.clientY - press.clientY) > 5 || !e.target.matches?.('#dust, html, body, main')) return; // the end of a drag
    const finger = press.pointerType === 'touch', i = finger ? branchAt(e, 28) : over ?? branchAt(e, 16); // with a mouse the one the label names, though the tree may have turned a little since
    if (i === null && pin === null) return;
    pin = i === pin ? null : i; // the same again lets go, and so does a click beside the tree
    if (pin === null) over = null;
    guide();
    if (pin === null) return;
    if (finger) window.Desk?.tip?.(about(there, pin, true), press);
    else if (!document.documentElement.classList.contains('bare')) step.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  });

  let waits = false; // the light waits while the slider has the keys, or a screen reader would read out every branch it comes past
  step.addEventListener('focus', () => { if (pin === null && step.matches(':focus-visible')) { waits = true; pin = there.at; guide(); } });
  step.addEventListener('blur', () => { if (waits) { waits = false; pin = null; guide(); } });
  step.addEventListener('input', () => { waits = false; pin = +step.value; guide(); window.Dust?.near?.(step); });
  stop.addEventListener('click', () => { pin = pin === null ? there.at : null; guide(); window.Dust?.near?.(step); });

  // checking an answer is one way down, finding it is all of the tree; and of two problems of the same size one can take a hundred times as long
  function take(el, e) {
    clearTimeout(taking);
    const next = busy ? '' : el?.dataset.way || '';
    if (next === way) return;
    way = next;
    if (!way) { const tree = before; before = null; if (over === null) window.Desk?.tip?.(); grow(tree || there); return; } // or it is a branch's by now
    before ||= there;
    if (way === 'check') grow(before.found.length ? before : solved?.tree || search(FIRST)); // two in three runs end on a search that found nothing
    else if (way === 'solve') { there.again = true; pin = null; guide(); }
    else { grow(search(way === 'hard' ? HARD : EASY)); window.Desk?.tip?.(`50 variables, 213 clauses: ${size(there)}`, e); }
    if (press.pointerType === 'touch') window.Dust?.near?.(el);
  }
  const arrive = (el, e) => { if (performance.now() < fast) taking = setTimeout(arrive, 40, el, e); else take(el, e); };
  for (const el of document.querySelectorAll('article [data-way]')) {
    el.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') { clearTimeout(taking); taking = setTimeout(arrive, 120, el, e); } });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { clearTimeout(taking); taking = setTimeout(take, 160); } });
    el.addEventListener('click', () => { if (press.pointerType !== 'touch') { take(el, press); if (way) before = there; } else take(way === el.dataset.way ? null : el, press); }); // a click keeps that tree
  }

  signal?.addEventListener('abort', () => { // the page was closed: stop working, and let the light go its own way
    token++; clearTimeout(resting); clearTimeout(soon); clearTimeout(taking);
    running = busy = false;
    Object.assign(there, { goal: null, steady: false, passed: null });
    dust?.classList.remove('answers');
    window.Dust?.hold?.(null);
    window.Dust?.remake?.(HERE, { tree: null });
  });
  document.addEventListener('colours', draw, { signal });
  async function run(kept, alone) { // kept: the light was sent to a branch, and that tree stays. alone: nobody asked for it, so a screen reader doesn't tell what came out
    const my = ++token;
    running = true; btn.textContent = 'stop'; results = []; most = solved = null; point(null); note.textContent = '';
    if ((busy = !kept)) { way = ''; before = pin = null; guide(); }
    const n = Number(selN.value);
    let done = 0;
    let last = performance.now(), shown = last - 500, work = 0; // work: time spent solving, without the pauses and the drawing
    sPeak.textContent = sTook.textContent = sHalf.textContent = '–';
    for (const t0 = performance.now(); performance.now() - t0 < 8;) dpll(n, instance(n, Math.round(4.25 * n))); // a browser gets faster at what it does often: that isn't the ratio's doing
    last = performance.now();
    for (const ratio of RATIOS) {
      const m = Math.round(ratio * n);
      let sum = 0, sat = 0, big = null; // big: the hardest one at this ratio
      const before = work;
      for (let k = 0; k < PER; k++) {
        const r = dpll(n, instance(n, m));
        if (!big || r.decisions > big.decisions) big = r;
        sum += r.decisions; if (r.sat) sat++; done++;
        if (r.sat && !(solved?.decisions >= r.decisions)) solved = r;
        if (performance.now() - last > 12) { work += performance.now() - last; await new Promise((res) => setTimeout(res)); if (my !== token) return; last = performance.now(); } // let the page breathe
      }
      work += performance.now() - last;
      results.push({ ratio, mean: sum / PER, satFrac: sat / PER, ms: (work - before) / PER, tree: big.tree });
      draw();
      sCount.textContent = done.toLocaleString('en-GB');
      if (!most || big.decisions > most.decisions) most = big;
      if (busy && document.documentElement.classList.contains('desk') && at === null && performance.now() - shown > 450 && !matchMedia('(prefers-reduced-motion: reduce)').matches) { grow(big.tree); shown = performance.now(); } // with less motion only the last one is drawn
      last = performance.now();
    }
    running = false;
    if (busy) { busy = false; if (at === null) grow(most.tree); else guide(); }
    const peak = results.reduce((a, b) => (b.mean > a.mean ? b : a));
    // where the satisfiable fraction crosses one half
    let half = null;
    for (let i = 1; i < results.length; i++) {
      const a = results[i - 1], b = results[i];
      if (a.satFrac >= 0.5 && b.satFrac < 0.5) { half = a.ratio + ((a.satFrac - 0.5) / (a.satFrac - b.satFrac)) * (b.ratio - a.ratio); break; }
    }
    sPeak.textContent = peak.ratio;
    sTook.textContent = ms(peak.ms);
    sHalf.textContent = half ? half.toFixed(1) : '–'; // from 30 instances a ratio it moves by about 0.1 from run to run
    if (!alone) note.setAttribute('aria-live', 'polite');
    const quick = Math.min(...results.map((r) => r.ms)); // 0 with a clock that is too coarse for it
    note.textContent = `${done} random instances with ${n} variables, solved in ${(work / 1000).toFixed(1)} s. The hardest ratio took ${(peak.mean / Math.max(1, Math.min(...results.map((r) => r.mean)))).toFixed(1)}× the guesses of the easiest one${quick ? `, and about ${Math.round(peak.ms / quick)}× the time of the quickest, because more follows from every guess there` : ''}.`;
    btn.textContent = 'run it again';
  }
  btn.addEventListener('click', () => { if (running) { token++; running = busy = false; btn.textContent = 'run it'; guide(); } else run(); });
  selN.addEventListener('change', () => run()); // a run in progress stops and starts again at the new size
  selBars.addEventListener('change', draw);
  // a shared link carries the instance size (the instances themselves are random every run)
  {
    const n = window.Share?.get('variables');
    if (n && [...selN.options].some((o) => o.value === n)) selN.value = n;
    if (window.Share?.get('bars') === 'time') selBars.value = 'time';
    window.Share?.button(btn.parentElement, () => ({ variables: selN.value, bars: timed() ? 'time' : '' }), '#sat-demo');
  }
  new ResizeObserver(draw).observe(canvas);
  draw();
  grow(search(FIRST));
  // start when it scrolls into view, once
  const io = new IntersectionObserver((seen) => { if (seen.some((e) => e.isIntersecting)) { io.disconnect(); run(pin !== null, true); } }, { threshold: 0.3 });
  io.observe(host);
})();
