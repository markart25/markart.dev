// demos/sat.js — the 3-SAT phase transition, measured while you watch.
//
// A small DPLL solver (unit propagation, then branch on a variable from the
// shortest open clause) written for this page. It makes random 3-SAT
// instances at each clause-to-variable ratio, solves every one, and plots
// how many branching decisions it needed and how many were satisfiable.
// Nothing is recorded: every run is new random instances in the visitor's
// browser.

(() => {
  const host = document.getElementById('sat-demo');
  if (!host) return;
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const selN = host.querySelector('[data-n]');
  const btn = host.querySelector('[data-run]');
  const sPeak = host.querySelector('[data-peak]');
  const sHalf = host.querySelector('[data-half]');
  const sCount = host.querySelector('[data-count]');
  const note = host.querySelector('[data-note]');

  const RATIOS = []; for (let r = 2; r <= 7.001; r += 0.25) RATIOS.push(Math.round(r * 100) / 100);
  const PER = 30; // instances per ratio

  function instance(n, m) {
    const cls = [];
    for (let i = 0; i < m; i++) {
      const a = 1 + Math.floor(Math.random() * n);
      let b; do { b = 1 + Math.floor(Math.random() * n); } while (b === a);
      let c; do { c = 1 + Math.floor(Math.random() * n); } while (c === a || c === b);
      cls.push([Math.random() < 0.5 ? a : -a, Math.random() < 0.5 ? b : -b, Math.random() < 0.5 ? c : -c]);
    }
    return cls;
  }

  // returns { sat, decisions, tree }: the tree is every branch it tried, for the dust beside the page
  function dpll(n, cls) {
    const up = [0], deep = [0], trying = [0]; // each branch's parent and depth; the branches it is inside right now
    const val = new Int8Array(n + 1); // 0 unset, 1 true, -1 false
    const trail = [];
    let decisions = 0;
    const set = (lit) => { val[Math.abs(lit)] = lit > 0 ? 1 : -1; trail.push(Math.abs(lit)); };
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
          if (open === 0) return false;
          if (open === 1) { unit = last; break; }
          if (open < shortest) { shortest = open; pick = last; }
        }
        if (unit) { set(unit); continue; }
        return pick;
      }
    }
    function solve() {
      const mark = trail.length;
      const pick = propagate();
      if (pick === false) { while (trail.length > mark) val[trail.pop()] = 0; return false; }
      if (pick === 0) return true;
      decisions++;
      for (const lit of [pick, -pick]) {
        const m2 = trail.length;
        up.push(trying[trying.length - 1]); deep.push(trying.length); trying.push(up.length - 1);
        set(lit);
        if (solve()) return true;
        trying.pop();
        while (trail.length > m2) val[trail.pop()] = 0;
      }
      while (trail.length > mark) val[trail.pop()] = 0;
      return false;
    }
    const sat = solve();
    return { sat, decisions, tree: { up, deep, found: sat ? trying : [] } };
  }

  let results = []; // per ratio: { ratio, mean, satFrac }
  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    const W = canvas.clientWidth, H = Math.round(Math.min(320, Math.max(200, W * 0.45)));
    canvas.width = W * dpr; canvas.height = H * dpr; canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const cs = getComputedStyle(host);
    const accent = cs.getPropertyValue('--ac-dark').trim() || '#8fb4ff';
    const muted = 'rgba(255,255,255,0.45)';
    const L = 38, R = 38, T = 12, B = 38;
    const pw = W - L - R, ph = H - T - B;
    const x = (i) => L + (i + 0.5) * (pw / RATIOS.length);
    const max = Math.max(1, ...results.map((r) => r.mean));
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.fillStyle = muted; ctx.strokeStyle = 'rgba(255,255,255,0.1)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(L, T + ph + 0.5); ctx.lineTo(W - R, T + ph + 0.5); ctx.stroke();
    ctx.textAlign = 'center';
    RATIOS.forEach((r, i) => { if (Number.isInteger(r)) ctx.fillText(String(r), x(i), H - 22); });
    ctx.fillText('clauses ÷ variables', L + pw / 2, H - 6);
    // bars: mean decisions
    const bw = Math.max(3, (pw / RATIOS.length) * 0.62);
    ctx.fillStyle = accent;
    results.forEach((r, i) => { const h = (r.mean / max) * (ph - 14); ctx.fillRect(x(i) - bw / 2, T + ph - h, bw, h); });
    // the known threshold
    const tx = L + ((4.26 - (RATIOS[0] - 0.125)) / (RATIOS[RATIOS.length - 1] - RATIOS[0] + 0.25)) * pw;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.moveTo(tx, T + 14); ctx.lineTo(tx, T + ph); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = muted; ctx.fillText('4.26', tx, T + 9);
    // line: fraction satisfiable
    if (results.length) {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath();
      results.forEach((r, i) => { const y = T + ph - r.satFrac * (ph - 14); i ? ctx.lineTo(x(i), y) : ctx.moveTo(x(i), y); });
      ctx.stroke();
      ctx.fillStyle = '#fff';
      results.forEach((r, i) => { ctx.beginPath(); ctx.arc(x(i), T + ph - r.satFrac * (ph - 14), 2, 0, 7); ctx.fill(); });
    }
    ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.fillText(results.length ? String(Math.round(max)) : '', 4, T + 22);
    ctx.textAlign = 'right'; ctx.fillText('100%', W - 4, T + 22); ctx.fillText('0%', W - 4, T + ph);
  }

  let running = false, token = 0;
  const signal = window.Desk?.page?.signal;
  signal?.addEventListener('abort', () => { token++; }); // the page was closed: stop working
  document.addEventListener('colours', () => draw(), { signal });
  async function run() {
    const my = ++token;
    running = true; btn.textContent = 'stop'; results = [];
    const n = Number(selN.value);
    let solved = 0;
    const t0 = performance.now();
    let last = t0, shown = t0 - 500, drawing = 0, most = null; // most: the biggest search of the whole run
    const grow = (tree) => { const a = performance.now(); window.Dust?.remake?.('/research/p-vs-np/', { tree }); shown = performance.now(); drawing += shown - a; };
    sPeak.textContent = sHalf.textContent = '–';
    for (const ratio of RATIOS) {
      const m = Math.round(ratio * n);
      let sum = 0, sat = 0, big = null; // big: the hardest one at this ratio
      for (let k = 0; k < PER; k++) {
        const r = dpll(n, instance(n, m));
        if (!big || r.decisions > big.decisions) big = r;
        sum += r.decisions; sat += r.sat ? 1 : 0; solved++;
        if (performance.now() - last > 12) { await new Promise((res) => setTimeout(res)); if (my !== token) return; last = performance.now(); } // let the page breathe
      }
      results.push({ ratio, mean: sum / PER, satFrac: sat / PER });
      draw();
      sCount.textContent = solved.toLocaleString('en-GB');
      if (!most || big.decisions > most.decisions) most = big;
      if (document.documentElement.classList.contains('desk') && performance.now() - shown > 450) grow(big.tree);
    }
    grow(most.tree);
    const peak = results.reduce((a, b) => (b.mean > a.mean ? b : a));
    // where the satisfiable fraction crosses one half
    let half = null;
    for (let i = 1; i < results.length; i++) {
      const a = results[i - 1], b = results[i];
      if (a.satFrac >= 0.5 && b.satFrac < 0.5) { half = a.ratio + ((a.satFrac - 0.5) / (a.satFrac - b.satFrac)) * (b.ratio - a.ratio); break; }
    }
    sPeak.textContent = peak.ratio.toFixed(2);
    sHalf.textContent = half ? half.toFixed(2) : '–';
    note.textContent = `${solved} random instances with ${n} variables, solved in ${((performance.now() - t0 - drawing) / 1000).toFixed(1)} s. The hardest ratio took ${(peak.mean / Math.max(1, Math.min(...results.map((r) => r.mean)))).toFixed(1)}× the guesses of the easiest one. With so few variables the peak sits a little off 4.26 and moves from run to run; it sharpens as the instances get bigger.`;
    running = false; btn.textContent = 'run it again';
  }
  btn.addEventListener('click', () => { if (running) { token++; running = false; btn.textContent = 'run it'; } else run(); });
  selN.addEventListener('change', run); // a run in progress stops and starts again at the new size
  // a shared link carries the instance size (the instances themselves are random every run)
  {
    const n = window.Share?.get('variables');
    if (n && [...selN.options].some((o) => o.value === n)) selN.value = n;
    window.Share?.button(btn.parentElement, () => ({ variables: selN.value }), '#sat-demo');
  }
  new ResizeObserver(draw).observe(canvas);
  draw();
  // start when it scrolls into view, once
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.3 });
  io.observe(host);
})();
