// demos/nbody.js — the brute-force simulation from the write-up, running live.
//
// A straight port of stage 5 of the Python prototype: same constants, same
// leapfrog (kick-drift-kick) step, same N x N force loop with softening.
// Nothing here is recorded: the timings are measured in the visitor's
// browser while they watch.

(() => {
  const host = document.getElementById('nbody-demo');
  if (!host) return;

  // constants from prototype/stages/stage5_nbody.py, and LINES from viewer.py beside it
  const G = 1.0, LINES = 500, VIEW = 40; // world units across (800px / SCALE 20)
  let SOFT2 = 1e-2 * 1e-2, DT = 1e-2; // the two-body test sets its own
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const slider = host.querySelector('[data-n]');
  const outN = host.querySelector('[data-n-out]');
  const btnRun = host.querySelector('[data-run]');
  const btnReset = host.querySelector('[data-reset]');
  const btnLines = host.querySelector('[data-lines]');
  const btnBench = host.querySelector('[data-bench]');
  const sPairs = host.querySelector('[data-pairs]');
  const sMs = host.querySelector('[data-ms]');
  const sFps = host.querySelector('[data-fps]');
  const bars = host.querySelector('[data-bars]');
  const benchNote = host.querySelector('[data-bench-note]');
  const btnTest = host.querySelector('[data-test]');
  const checks = host.querySelector('[data-checks]');
  const testNote = host.querySelector('[data-test-note]');

  let n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age = 0, e0 = 0; // steps since the start, and the energy there was then
  const state = () => ({ n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age, e0, SOFT2, DT });
  const restore = (s) => { ({ n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age, e0, SOFT2, DT } = s); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function alloc(count) {
    n = count;
    const f = () => new Float64Array(n);
    px = f(); py = f(); pz = f(); vx = f(); vy = f(); vz = f(); ax = f(); ay = f(); az = f(); mass = f();
    for (let i = 0; i < n; i++) {
      px[i] = rnd(-20, 20); py[i] = rnd(-20, 20); pz[i] = rnd(-20, 20);
      vx[i] = rnd(-1, 1); vy[i] = rnd(-1, 1); vz[i] = rnd(-1, 1);
      mass[i] = rnd(0.5, 1.5);
    }
    accelerations();
  }

  // acceleration on every body from every other body: the O(n²) part
  function accelerations() {
    const soft = SOFT2;
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0, z = 0;
      const xi = px[i], yi = py[i], zi = pz[i];
      for (let j = 0; j < n; j++) {
        const dx = px[j] - xi, dy = py[j] - yi, dz = pz[j] - zi;
        const r2 = dx * dx + dy * dy + dz * dz + soft;
        const k = mass[j] / (r2 * Math.sqrt(r2)); // i === j adds nothing: dx, dy, dz are 0
        x += dx * k; y += dy * k; z += dz * k;
      }
      ax[i] = G * x; ay[i] = G * y; az[i] = G * z;
    }
  }

  // one kick-drift-kick step: one force evaluation per step
  function step() {
    const h = 0.5 * DT;
    for (let i = 0; i < n; i++) {
      vx[i] += h * ax[i]; vy[i] += h * ay[i]; vz[i] += h * az[i];
      px[i] += DT * vx[i]; py[i] += DT * vy[i]; pz[i] += DT * vz[i];
    }
    accelerations();
    for (let i = 0; i < n; i++) { vx[i] += h * ax[i]; vy[i] += h * ay[i]; vz[i] += h * az[i]; }
  }

  // total_energy() from prototype/reference/main.py: kinetic plus potential, each pair once
  function energy() {
    let e = 0;
    for (let i = 0; i < n; i++) {
      e += 0.5 * mass[i] * (vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2);
      for (let j = i + 1; j < n; j++) e -= G * mass[i] * mass[j] / Math.sqrt((px[j] - px[i]) ** 2 + (py[j] - py[i]) ** 2 + (pz[j] - pz[i]) ** 2 + SOFT2);
    }
    return e;
  }

  // prototype/reference/test_twobody.py with its own numbers and limits, on the accelerations() and
  // step() above. The orbit is shown at two seconds a period, and goes on once the test is over
  const R = 1, M = 1, m = 1e-6, ORBITS = 5, A_FRAME = 52;
  const LIMIT = { 'magnitude and sign': 1e-9, 'no self-force': 1e-12, 'radius drift': 1e-3, 'energy drift': 1e-4, 'orbit closure': 1e-2 };
  let test = null;
  function place(...bodies) { // each [x, vy, mass], and 0 for the rest
    alloc(bodies.length);
    for (const a of [px, py, pz, vx, vy, vz]) a.fill(0);
    bodies.forEach(([x, v, kg], i) => { px[i] = x; vy[i] = v; mass[i] = kg; });
    accelerations();
  }
  const furthest = (...off) => Math.max(...off.map(Math.abs));
  function startTest() {
    const was = state();
    SOFT2 = 1e-6 ** 2; DT = 1e-3;
    place([0, 0, 1], [1, 0, 1]);
    const pull = furthest(ax[0] - G, ax[1] + G, ...ay, ...az);
    place([0, 0, 1]);
    const alone = furthest(...ax, ...ay, ...az), v = Math.sqrt(G * (M + m) / R);
    place([0, -m * v / M, M], [R, v, m]);
    e0 = energy(); age = 0;
    test = { was, steps: Math.round(ORBITS * 2 * Math.PI * Math.sqrt(R ** 3 / (G * (M + m))) / DT), path: [[R, 0]], found: { 'magnitude and sign': pull, 'no self-force': alone, 'radius drift': 0, 'energy drift': 0 } };
  }
  function follow(steps) {
    const f = test.found;
    while (steps--) {
      step();
      if (age === test.steps) continue;
      const dx = px[1] - px[0], dy = py[1] - py[0], dz = pz[1] - pz[0];
      f['radius drift'] = Math.max(f['radius drift'], Math.abs(Math.hypot(dx, dy, dz) - R) / R);
      f['energy drift'] = Math.max(f['energy drift'], Math.abs(energy() - e0) / Math.abs(e0));
      if (++age % A_FRAME === 0) test.path.push([px[1], py[1]]);
      if (age === test.steps) { f['orbit closure'] = Math.hypot(dx - R, dy, dz) / R; tell(); }
    }
  }
  const passed = (name) => test.found[name] < LIMIT[name];
  function tell() {
    const over = age === test.steps, names = Object.keys(LIMIT), { was } = test;
    checks.replaceChildren(...names.slice(2).map((name) => {
      const li = document.createElement('li'), b = document.createElement('b'), span = document.createElement('span');
      b.textContent = (test.found[name]?.toExponential(1) ?? '–') + (over ? (passed(name) ? ' ✓' : ' FAIL') : '');
      span.textContent = `${name}, limit\u00a0${LIMIT[name].toExponential()}`;
      li.append(b, span);
      return li;
    }));
    const good = names.filter(passed).length, off = 100 * Math.abs(was.off / was.e0);
    testNote.classList.toggle('is-bad', over && good < names.length);
    const says = !over ? `The Python prototype’s reference test, run on this page’s own step: a small body on a circular orbit around a large one, for ${ORBITS} periods.`
      : `${good === names.length ? 'All good' : 'Something is wrong'}: ${good} of the test’s ${names.length} checks pass, but it only covers two bodies in steps of ${DT}. The other ${fmt(was.n)} take steps of ${was.DT}${was.age ? `, and after ${fmt(was.age)} of them their energy is ${off < 0.01 ? 'less than 0.01' : off.toFixed(off < 1 ? 2 : off < 10 ? 1 : 0)}% off` : ''}.`;
    if (testNote.textContent !== says) testNote.textContent = says; // or it is read out again and again
  }

  // On a big screen the dust beside the page is the same bodies, in all three
  // dimensions. The galaxy stays until this has been scrolled to and is running.
  const big = () => window.Dust?.ok && document.documentElement.classList.contains('desk');
  const ring = new Float64Array(680);
  let reached = false, dusted = null; // the masses the dust was last made from
  function dust() {
    if (!big() || !(dusted || (running && reached))) return;
    if (dusted !== mass) { dusted = mass; Dust.remake('/research/nbody/', { masses: test ? Array.from(ring, (_, i) => (i < 40 ? M : m)) : Array.from(mass) }); }
    if (!test) { Dust.bodies(px, py, pz, 0.039); return; }
    // the large body, then the path so far, and what is left of it still rides on the small one. The dust is always a little
    // late (its spring in dust.js), so that aims ahead by as much. Laid flat, or it would turn into a line now and then
    const [a, b] = running && !reduce.matches ? [0.71, 0.94] : [1, 0], small = [px[1] * a + vx[1] * b, py[1] * a + vy[1] * b];
    const at = Array.from(ring, (_, i) => (i < 40 ? [px[0], py[0]] : test.path[i - 40] || small));
    Dust.bodies(at.map((p) => p[0]), ring, at.map((p) => -p[1]), 0.8);
  }
  const signal = window.Desk?.page?.signal;
  signal?.addEventListener('abort', () => { if (dusted) window.Dust.remake('/research/nbody/', { masses: null }); });

  let W = 0, H = 0, dpr = 0;
  const sharp = () => Math.min(2, (window.devicePixelRatio || 1) * (window.Desk?.zoom?.() || 1)); // big screens show the page larger
  function size() {
    dpr = sharp();
    W = canvas.clientWidth; H = Math.round(W * 0.6);
    canvas.style.height = `${H}px`;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  // gravity_line_pairs() from viewer.py: the pairs that pull on each other the hardest, strongest first
  let weakest = 0; // of the pairs last drawn: the next step's are hardly different, so far weaker ones needn't be sorted
  function hardest(cut = weakest * 0.9) {
    const found = [];
    const keep = () => { found.sort((a, b) => b[0] - a[0]); if (found.length > LINES) { found.length = LINES; cut = found[LINES - 1][0]; } };
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const dx = px[j] - px[i], dy = py[j] - py[i], dz = pz[j] - pz[i];
      const m = mass[i] * mass[j], r2 = dx * dx + dy * dy + dz * dz + SOFT2; // pull is m / r2
      if (m > cut * r2 && found.push([m / r2, i, j]) > 4 * LINES) keep(); // sorting now and then beats keeping two million pairs
    }
    keep();
    if (found.length < LINES && cut) return hardest(0);
    weakest = found[LINES - 1]?.[0] || 0;
    return found;
  }
  function draw() {
    dust();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const s = W / (test ? 4 : VIEW), sx = (i) => W / 2 + px[i] * s, sy = (i) => H / 2 - py[i] * s; // y flips: world-up is screen-up
    if (lines) {
      const found = hardest();
      for (let k = found.length - 1; k >= 0; k--) { // the brightest on top
        const [pull, i, j] = found[k], shade = Math.round(40 + 180 * Math.sqrt(pull / found[0][0])); // the root, or one close pair leaves all the others nearly black
        ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
        ctx.beginPath(); ctx.moveTo(sx(i), sy(i)); ctx.lineTo(sx(j), sy(j)); ctx.stroke();
      }
    }
    ctx.fillStyle = '#fff';
    if (test) { // the path, a ring where it has to end, and the two bodies: not to scale, the small one has a millionth of the mass
      const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(W / 2 + x * s, H / 2 - y * s, r, 0, 7); };
      ctx.strokeStyle = '#777';
      ctx.beginPath();
      for (const [x, y] of test.path) ctx.lineTo(W / 2 + x * s, H / 2 - y * s);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      dot(R, 0, 7); ctx.stroke();
      dot(px[0], py[0], 6); ctx.fill();
      dot(px[1], py[1], 3); ctx.fill();
      return;
    }
    for (let i = 0; i < n; i++) {
      const x = sx(i), y = sy(i);
      if (x >= 0 && y >= 0 && x < W && y < H) ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }

  const fmt = (v) => v.toLocaleString('en-GB');
  const ms = (v) => (v < 0.1 ? v.toFixed(3) : v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v)) + ' ms';

  let lines = false, due = 0, was = 0; // due: steps the clock says it is time for
  let running = false, onScreen = true, visible = true, raf = 0, spent = 0, steps = 0, frames = 0, told = 0, benching = false;
  function frame(t) {
    raf = 0;
    if (!running || !visible || benching) return;
    // 60 steps a second at most, like clock.tick(60) in the prototype: on a 144 Hz screen some frames have nothing to do
    due = Math.min(2, due + (t - was) * 0.06); was = t;
    if (due < 0.95) { raf = requestAnimationFrame(frame); return; }
    const ticks = test ? Math.max(1, Math.floor(due)) : 1; // the test catches up on a slow screen: its answer is waited for
    due -= ticks;
    if (!age && !test) e0 = energy();
    const t0 = performance.now();
    if (test) follow(A_FRAME * ticks); else { step(); age++; }
    spent += performance.now() - t0; steps++; frames++;
    draw();
    // four times a second, so they can be read. A clock that only ticks every 1 ms
    // (Firefox) needs many steps for a true average, so older ones still count a little
    if (!told) { told = t; frames = 0; } else if (t - told > 250) {
      sMs.textContent = spent ? ms(spent / steps) : '–';
      sFps.textContent = Math.min(60, Math.round(frames * 1000 / (t - told))); // a late frame can push a quarter of a second to 61
      told = t; frames = 0; spent *= 0.8; steps *= 0.8;
      if (test && age < test.steps) tell();
    }
    raf = requestAnimationFrame(frame);
  }
  function setRunning(on) {
    running = on;
    btnRun.textContent = on ? 'pause' : 'run';
    told = 0;
    if (!on && test) dust();
    if (on && !raf) raf = requestAnimationFrame(frame);
  }
  function showLines(on) { lines = on; btnLines.setAttribute('aria-pressed', String(on)); }
  function showTest(on) {
    if (on) { const off = energy() - e0; startTest(); test.was.off = off; tell(); } else { restore(test.was); test = null; }
    btnTest.setAttribute('aria-pressed', String(on));
    checks.hidden = testNote.hidden = !on;
    benchNote.hidden = on && !bars.firstChild; // it says what the button beside this one will do
    sPairs.closest('ul').hidden = on;
    spent = steps = told = 0;
    // paused or out of sight: the answer at once
    if (on && !(running && visible)) follow(test.steps);
    draw();
  }
  function reset(count = Number(slider.value)) {
    if (test) showTest(false);
    alloc(count);
    age = 0;
    spent = steps = 0;
    outN.textContent = fmt(n);
    sPairs.textContent = fmt(n * n);
    if (!running) sMs.textContent = sFps.textContent = '–'; // while it runs the next numbers are a moment away, and dragging the slider would keep them blank
    draw();
  }

  slider.addEventListener('input', () => reset());
  // a shared link carries the number of bodies
  {
    const n = Number(window.Share?.get('bodies'));
    if (n >= Number(slider.min) && n <= Number(slider.max)) { slider.value = n; if (outN) outN.textContent = slider.value; }
    window.Share?.button(btnBench.parentElement, () => ({ bodies: slider.value, lines: lines ? 'on' : '', test: test ? 'on' : '' }), '#nbody-demo');
    showLines(window.Share?.get('lines') === 'on');
  }
  btnRun.addEventListener('click', () => setRunning(!running));
  btnReset.addEventListener('click', () => reset());
  btnTest.addEventListener('click', () => showTest(!test));
  btnLines.addEventListener('click', () => { showLines(!lines); draw(); });

  // time the force loop on its own at doubling n: if it is O(n²), each
  // doubling should cost about four times as much
  btnBench.addEventListener('click', async () => {
    if (benching) return;
    benching = true;
    const focused = document.activeElement; // switching a button off takes the focus from it
    // a new start in the middle would be overwritten when the bodies are put back
    btnBench.disabled = slider.disabled = btnReset.disabled = btnTest.disabled = true;
    const keep = state();
    const sizes = [100, 200, 400, 800, 1600];
    const results = [];
    bars.textContent = '';
    benchNote.hidden = false;
    benchNote.textContent = 'measuring…';
    for (const size of sizes) {
      alloc(size);
      // browser clocks only tick every 0.1 ms or so: repeat until a good
      // chunk of time has passed and divide, instead of timing one call
      accelerations(); // warm-up
      let reps = 0;
      const t0 = performance.now();
      let t1 = t0;
      while (t1 - t0 < 120) { accelerations(); reps++; t1 = performance.now(); }
      results.push({ size, t: (t1 - t0) / reps });
      renderBars(results);
      await new Promise((r) => setTimeout(r, 30));
      if (signal?.aborted) return; // the page was closed
    }
    restore(keep);
    draw(); // the window may have changed in the meantime
    const first = results[0], last = results[results.length - 1];
    const ratio = last.t / Math.max(first.t, 1e-6);
    benchNote.textContent = `${fmt(last.size / first.size)}× the bodies took ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× as long in this browser. n² predicts ${fmt((last.size / first.size) ** 2)}×. Each size was run for about a tenth of a second and averaged.`;
    benching = false;
    btnBench.disabled = slider.disabled = btnReset.disabled = btnTest.disabled = false;
    if (focused === btnBench && document.activeElement === document.body) btnBench.focus({ preventScroll: true });
    if (running && !raf) { told = 0; raf = requestAnimationFrame(frame); }
  });
  function renderBars(results) {
    const max = Math.max(...results.map((r) => r.t), 1e-6);
    bars.textContent = '';
    results.forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'demo-bar';
      const lbl = document.createElement('span');
      lbl.textContent = `n = ${fmt(r.size)}`;
      const bar = document.createElement('i');
      bar.style.setProperty('--w', `${(r.t / max) * 100}%`);
      const val = document.createElement('span');
      const prev = results[i - 1];
      val.textContent = ms(r.t) + (prev ? ` · ×${(r.t / prev.t).toFixed(1)}` : '');
      row.append(lbl, bar, val);
      bars.appendChild(row);
    });
  }

  // only burn CPU while the canvas is on screen and the tab is in front
  new IntersectionObserver((seen) => {
    const en = seen.at(-1); // the newest: a busy page can get two at once
    onScreen = en.isIntersecting;
    if (en.intersectionRatio > 0.4) reached = true;
    visible = onScreen && !document.hidden;
    if (!onScreen && running && !benching && test && age < test.steps) follow(test.steps - age); // scrolled on to read the answer
    if (visible && running && !raf) { told = 0; raf = requestAnimationFrame(frame); }
  }, { threshold: [0.05, 0.4] }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    visible = onScreen && !document.hidden;
    if (visible && running && !raf) { told = 0; raf = requestAnimationFrame(frame); }
  }, { signal });
  // zooming the browser can change how sharp it has to be and not its width
  const fit = () => { const w = canvas.clientWidth; if (w && (w !== W || sharp() !== dpr)) { size(); if (!benching) draw(); } };
  new ResizeObserver(fit).observe(canvas);
  addEventListener('resize', fit, { signal });

  size();
  reset();
  setRunning(!reduce.matches);
  if (window.Share?.get('test') === 'on') showTest(true);
})();
