// demos/nbody.js — the five stages of the write-up, running live.
//
// A straight port of the Python project. Stage 5 has the same constants, the same
// leapfrog (kick-drift-kick) step and the same N x N force loop with softening,
// and what the project's viewer adds to it. Stages 1 to 4, which have no physics
// yet, are at the end. Nothing here is recorded: the timings are measured in the
// visitor's browser while they watch.

(() => {
  const host = document.getElementById('nbody-demo');
  if (!host) return;

  // constants from prototype/stages/stage5_nbody.py, and LINES from viewer.py beside it
  const G = 1.0, LINES = 500, VIEW = 40; // world units across (800px / SCALE 20)
  let SOFT2 = 1e-2 * 1e-2, DT = 1e-2; // the two-body test sets its own
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const $ = (k) => host.querySelector(`[data-${k}]`);
  const canvas = host.querySelector('canvas'), ctx = canvas.getContext('2d');
  const slider = $('n'), outN = $('n-out'), btnRun = $('run'), btnReset = $('reset'), btnLines = $('lines');
  const sPairs = $('pairs'), sMs = $('ms'), sFps = $('fps'), sOff = $('off');
  const btnBall = $('ball'), btnTest = $('test'), checks = $('checks'), testNote = $('test-note');
  const btnBench = $('bench'), bars = $('bars'), benchNote = $('bench-note');
  let early = null; // the stage that is on, if it is one of the first four: see drift

  let n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age = 0, e0 = 0, base = 1; // steps since the start, the energy there was then, and what its error is measured against
  let ball = null, who = -1, trail = [], gone = 0, cam = [0, 0, 0]; // see throwIn
  const state = () => ({ n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age, e0, base, SOFT2, DT, ball, who, trail, gone, cam });
  const restore = (s) => { ({ n, px, py, pz, vx, vy, vz, ax, ay, az, mass, age, e0, base, SOFT2, DT, ball, who, trail, gone, cam } = s); };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function alloc(count) {
    n = count;
    ball = null; who = -1; trail = []; gone = 0; cam = [0, 0, 0];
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
    if (ball) pullBall();
  }

  // one kick-drift-kick step: one force evaluation per step
  function step() {
    const h = 0.5 * DT;
    for (let i = 0; i < n; i++) {
      vx[i] += h * ax[i]; vy[i] += h * ay[i]; vz[i] += h * az[i];
      px[i] += DT * vx[i]; py[i] += DT * vy[i]; pz[i] += DT * vz[i];
    }
    const { p, v, a } = (!aim?.held && ball) || {};
    if (p) for (let c = 0; c < 3; c++) p[c] += DT * (v[c] += h * a[c]);
    accelerations();
    for (let i = 0; i < n; i++) { vx[i] += h * ax[i]; vy[i] += h * ay[i]; vz[i] += h * az[i]; }
    if (p) for (let c = 0; c < 3; c++) v[c] += h * a[c];
  }

  // total_energy() from prototype/reference/main.py: kinetic plus potential, each pair once
  function energy() {
    let e = 0;
    for (let i = 0; i < n; i++) {
      e += 0.5 * mass[i] * (vx[i] ** 2 + vy[i] ** 2 + vz[i] ** 2);
      for (let j = i + 1; j < n; j++) e -= G * mass[i] * mass[j] / Math.sqrt((px[j] - px[i]) ** 2 + (py[j] - py[i]) ** 2 + (pz[j] - pz[i]) ** 2 + SOFT2);
    }
    if (ball) {
      const { p, v, kg } = ball;
      e += 0.5 * kg * (v[0] ** 2 + v[1] ** 2 + v[2] ** 2);
      for (let i = 0; i < n; i++) e -= G * kg * mass[i] / Math.sqrt((p[0] - px[i]) ** 2 + (p[1] - py[i]) ** 2 + (p[2] - pz[i]) ** 2 + WIDE2);
    }
    return e;
  }
  const error = () => 100 * Math.abs((energy() - e0) / base);

  /* ------------------------------------------------------------------
     A ball as heavy as all the others together. It waits above them until it is thrown in, and then its path is
     drawn (or that of any other body: point at one in the dust and click). It is as wide as it looks: were it a
     point, whatever comes close would be shot away, because the steps are too big for that
     ------------------------------------------------------------------ */
  const REST = [0, 25, 0], WIDE2 = 1.5 ** 2, TRAIL = 240;
  let aim = null; // while it is being thrown: { from, to } in the simulation, id of the pointer, held: it was in already
  function pullBall() {
    const { p, a, kg } = ball;
    a.fill(0);
    for (let i = 0; i < n; i++) {
      const dx = p[0] - px[i], dy = p[1] - py[i], dz = p[2] - pz[i], r2 = dx * dx + dy * dy + dz * dz + WIDE2, k = G / (r2 * Math.sqrt(r2)), m = mass[i];
      ax[i] += dx * k * kg; ay[i] += dy * k * kg; az[i] += dz * k * kg;
      a[0] -= dx * k * m; a[1] -= dy * k * m; a[2] -= dz * k * m;
    }
  }
  function swap(to) { // puts it in, moves it or takes it out: what that does to the energy is no error of the steps
    const was = energy();
    ball = to;
    accelerations();
    e0 += energy() - was;
    base = Math.max(base, Math.abs(e0));
  }
  function throwIn(p, v) {
    if (test) showTest(false);
    if (!age) { e0 = energy(); base = Math.abs(e0); age = 1; }
    swap({ p: [...p], v: [...v], a: [0, 0, 0], kg: mass.reduce((a, b) => a + b, 0) });
    follow(n);
    if (!running) setRunning(true);
  }
  function follow(i) { who = i; trail = []; gone = 0; }
  const spot = (i) => (i === n ? [...(ball?.p || REST)] : [px[i], py[i], pz[i]]), flight = (i) => (i === n ? ball?.v || [0, 0, 0] : [vx[i], vy[i], vz[i]]);
  function goAlong() { // after a step: the path grows, and once the ball has pulled them away the picture goes with the crowd
    if (who >= 0 && age % 4 === 0) { trail.push(spot(who)); if (trail.length > TRAIL) { trail.shift(); gone++; } }
    if (!ball && !cam.some(Boolean)) return;
    let w = 0;
    const mid = [0, 0, 0];
    for (let i = 0; i < n; i++) { // those that were flung out don't count for much
      const x = px[i] - cam[0], y = py[i] - cam[1], z = pz[i] - cam[2], k = mass[i] / (1 + (x * x + y * y + z * z) / 400);
      w += k; mid[0] += x * k; mid[1] += y * k; mid[2] += z * k;
    }
    for (let c = 0; c < 3; c++) cam[c] += mid[c] / w * 0.03;
    if (ball && !aim && Math.hypot(...ball.p.map((v, c) => v - cam[c])) > 60) { swap(null); if (who === n) follow(-1); } // it is far away: another go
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
  function orbit(steps) {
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
    const good = names.filter(passed).length, off = was.off;
    testNote.classList.toggle('is-bad', over && good < names.length);
    const says = !over ? `The Python prototype’s reference test, run on this page’s own step: a small body on a circular orbit around a large one, for ${ORBITS} periods.`
      : `${good === names.length ? 'All good' : 'Something is wrong'}: ${good} of the test’s ${names.length} checks pass, but it only covers two bodies in steps of ${DT}. The other ${fmt(was.n)} take steps of ${was.DT}${was.age ? `, and after ${fmt(was.age)} of them their energy is ${off < 0.01 ? 'less than 0.01' : tidy(off)}% off` : ''}.`;
    if (testNote.textContent !== says) testNote.textContent = says; // or it is read out again and again
  }

  // On a big screen the dust beside the page is the same bodies, in all three dimensions (dust/gravity.js), with the
  // ball, the path and the gravity lines. The galaxy stays until this has been scrolled to and is running.
  const HERE = '/research/nbody/', SCALE = 0.039, AWAY = 900, EACH = 24; // EACH: beads to a gravity line
  const big = () => window.Dust?.ok && document.documentElement.classList.contains('desk');
  const toDust = () => { if (big() && reached) Dust.show(early?.shape || HERE); }; // the dust shows the stage that is on
  const ring = new Float64Array(680);
  let reached = false, dusted = null; // what the dust was last made from: { of: the masses, mass, path, lines, X, Y, Z }
  function dust(found) {
    if (!big() || !(dusted || (running && reached))) return;
    const many = lines && !test ? (LINES + 60) * EACH : 0;
    if (dusted?.of !== mass || dusted.lines !== many) {
      const size = n + 1 + TRAIL + many, f = () => new Float32Array(size).fill(AWAY);
      dusted = { of: mass, mass: test ? Array.from(ring, (_, i) => (i < 40 ? M : m)) : Array.from(mass), path: test ? 0 : TRAIL, lines: many, X: f(), Y: f(), Z: f(), slots: new Map(), free: Array.from({ length: LINES + 60 }, (_, i) => i) };
      Dust.remake(HERE, { masses: dusted });
    }
    const soon = running && !reduce.matches ? 0.18 : 0; // the dust is always a little late (its spring in dust.js), so it is told where they will be by then
    if (test) {
      // the large body, then the path so far, and what is left of it still rides on the small one. Laid flat, or it would turn into a line now and then
      const [a, b] = soon ? [0.71, 0.94] : [1, 0], small = [px[1] * a + vx[1] * b, py[1] * a + vy[1] * b];
      const at = Array.from(ring, (_, i) => (i < 40 ? [px[0], py[0]] : test.path[i - 40] || small));
      Dust.bodies(at.map((p) => p[0]), ring, at.map((p) => -p[1]), 0.8);
      return;
    }
    const { X, Y, Z } = dusted, set = (i, [x, y, z]) => { X[i] = x - cam[0]; Y[i] = y - cam[1]; Z[i] = z - cam[2]; }, away = (i) => { X[i] = AWAY; };
    for (let i = 0; i < n; i++) { X[i] = px[i] + vx[i] * soon - cam[0]; Y[i] = py[i] + vy[i] * soon - cam[1]; Z[i] = pz[i] + vz[i] * soon - cam[2]; }
    const v = ball && !aim?.held ? ball.v : [0, 0, 0], p = aim ? aim.from : ball ? ball.p : REST.map((c, i) => c + cam[i]);
    set(n, p.map((c, i) => c + v[i] * soon));
    for (let i = 0; i < TRAIL; i++) {
      const k = n + 1 + i, on = trail[(i - gone % TRAIL + TRAIL) % TRAIL];
      if (aim && i < 60) set(k, aim.from.map((c, j) => c + (aim.to[j] - c) * (i + 1) / 60)); else if (on && !aim) set(k, on); else away(k);
    }
    if (many) string(found);
    Dust.bodies(X, Y, Z, SCALE);
  }
  // Each line keeps its beads for as long as its pair is among the hardest. Those of a line that is gone wait
  // out of sight for a while before they are another one's, or they would fly there right across the picture
  function string(found) {
    const { X, Y, Z, slots, free } = dusted, now = new Set(), begin = n + 1 + TRAIL;
    for (const [, i, j] of found) { const key = i * 4096 + j; now.add(key); if (!slots.has(key) && free.length) slots.set(key, free.shift()); }
    for (const [key, slot] of slots) {
      const on = now.has(key), i = key >> 12, j = key & 4095;
      for (let b = 0; b < EACH; b++) {
        const k = begin + slot * EACH + b, f = (b + 0.5) / EACH;
        X[k] = on ? X[i] + (X[j] - X[i]) * f : AWAY; Y[k] = Y[i] + (Y[j] - Y[i]) * f; Z[k] = Z[i] + (Z[j] - Z[i]) * f;
      }
      if (!on) { slots.delete(key); free.push(slot); }
    }
  }
  const signal = window.Desk?.page?.signal;
  signal?.addEventListener('abort', () => { tellOver(-1); if (dustEl) dustEl.style.cursor = ''; if (window.Dust) delete Dust.lone; if (dusted) window.Dust.remake(HERE, { masses: null }); });

  /* ------------------------------------------------------------------
     Pointing in the dust: at a body for its mass and speed, and a click draws its path. The ball can be taken and
     thrown, here or from any place in the picture: the way you drag it, and the further the faster
     ------------------------------------------------------------------ */
  const dustEl = document.getElementById('dust'), bare = (e) => e.target.matches?.('#dust, html, body, main');
  let mouse = null, over = -1, said = 0, pressed = [0, 0];
  const line = (x, y) => { // of sight, if the dust is these bodies now
    const { scene, asked, base: own } = window.Dust?.info?.() || {};
    return !test && !benching && scene === HERE && asked === HERE && own === HERE && dusted?.sight?.(x, y) || null;
  };
  function bodyAt(x, y) { // n for the ball, -1 for none. The one that was there is let go of later than another is taken
    const at = line(x, y);
    if (!at) return -1;
    const [eye, to] = at, side = line(x + 10, y)[1], [dx, dy, dz] = to.map((v, c) => v - eye[c]), long = dx * dx + dy * dy + dz * dz, px1 = Math.hypot(...side.map((v, c) => v - to[c])) / 10; // px1: a pixel, at the distance of `to`
    let best = -1, least = 1;
    for (let i = 0; i <= n; i++) {
      const x = dusted.X[i] * SCALE - eye[0], y = dusted.Y[i] * SCALE - eye[1], z = dusted.Z[i] * SCALE - eye[2], k = (x * dx + y * dy + z * dz) / long;
      const near = Math.hypot(x - dx * k, y - dy * k, z - dz * k) / k / px1 / (i === n ? 28 : i === over ? 26 : 10);
      if (near < least) { least = near; best = i; }
    }
    return best;
  }
  function onDust(x, y, b) { // the point under the pointer that is as far away as b: on an upright plane that faces you
    const at = line(x, y);
    if (!at) return null;
    const [eye, to] = at, d = to.map((v, c) => v - eye[c]), s = [0, 2].reduce((sum, c) => sum + ((b[c] - cam[c]) * SCALE - eye[c]) * d[c], 0) / (d[0] ** 2 + d[2] ** 2);
    return d.map((v, c) => (eye[c] + v * s) / SCALE + cam[c]);
  }
  function tellOver(i) {
    const now = performance.now();
    if (i === over && now - said < 200) return;
    if (i < 0 && over < 0) return;
    over = i; said = now;
    const v = i >= 0 ? Math.hypot(...flight(i)) : 0;
    window.Desk?.tip?.(i < 0 ? '' : i === n && !ball ? 'as heavy as all the others together: throw it in' : `mass ${i === n ? Math.round(ball.kg) : mass[i].toFixed(2)}, speed ${v.toFixed(1)}`, mouse);
    if (dustEl) dustEl.style.cursor = i === n ? 'grab' : i >= 0 ? 'pointer' : '';
  }
  function look(moved) { // a body that drifts under a pointer at rest isn't pointed at
    if (!mouse || aim) return;
    const i = bare(mouse) && !mouse.buttons ? bodyAt(mouse.clientX, mouse.clientY) : -1;
    tellOver(moved || i === over ? i : -1);
  }
  const inPicture = (e) => { const b = canvas.getBoundingClientRect(), s = W / VIEW * b.width / W; return [(e.clientX - b.left - b.width / 2) / s + cam[0], (b.top + b.height / 2 - e.clientY) / s + cam[1], cam[2]]; };
  function take(e, from, held) {
    aim = { id: e.pointerId, from, to: from, held, on: e.target, e };
    tellOver(-1);
    if (dustEl) dustEl.style.cursor = 'grabbing';
    try { e.target.setPointerCapture(e.pointerId); } catch { /* it has let go already */ }
  }
  function letFly() {
    const { from, to, held, far, on } = aim, v = to.map((c, i) => (c - from[i]) * 0.3), k = Math.min(1, 12 / (Math.hypot(...v) || 1));
    aim = null;
    if (dustEl) dustEl.style.cursor = '';
    if (far) throwIn(from, v.map((c) => c * k));
    else if (on === canvas) throwIn(from, [0, 0, 0]);
    else if (held) follow(n); else drop();
  }
  const drop = () => throwIn([cam[0], cam[1] + (dusted ? REST[1] : 14), cam[2]], [rnd(-1, 1), -8, rnd(-1, 1)]); // without the dust from just above the picture
  const hear = (what, fn, who = window) => who.addEventListener(what, fn, { signal });
  hear('pointermove', (e) => {
    if (aim?.id === e.pointerId) {
      aim.e = e;
      aim.far ||= Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 5;
    } else if (e.pointerType !== 'touch') {
      const was = over;
      mouse = e;
      if (big()) look(true);
      if (was === over) return;
    }
    if (!going() && !benching) draw();
  });
  hear('pointerdown', (e) => {
    pressed = [e.clientX, e.clientY];
    if (e.button || !e.isPrimary || benching) return;
    if (e.target === canvas && !test && !early) take(e, inPicture(e));
    else if (bare(e) && big() && bodyAt(e.clientX, e.clientY) === n) { dusted.letGo(); take(e, spot(n).map((c, i) => c + (ball ? 0 : cam[i])), !!ball); } // it isn't the dust that is dragged
  });
  hear('pointerup', (e) => { if (aim?.id === e.pointerId) letFly(); });
  hear('pointercancel', (e) => { if (aim?.id === e.pointerId) { aim = null; draw(); } }); // it was scrolling the page
  hear('pointerleave', (e) => { if (e.pointerType !== 'touch') { mouse = null; tellOver(-1); } }, document.documentElement);
  hear('click', (e) => {
    if (!bare(e) || !big() || Math.hypot(e.clientX - pressed[0], e.clientY - pressed[1]) > 5) return; // the end of a drag
    const i = bodyAt(e.clientX, e.clientY);
    if (i === n || !line(e.clientX, e.clientY)) return;
    follow(i === who ? -1 : i);
    if (!going() && !benching) draw();
  });
  hear('click', (e) => { if (early?.many === 1) { const [x, y] = inPicture(e); putDot(x, y); } }, canvas);
  hear('mousedown', (e) => e.preventDefault(), canvas); // or it would select the text it is dragged over
  canvas.style.touchAction = 'pan-y'; // a finger can throw as well, up and down it scrolls
  canvas.style.cursor = 'crosshair';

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
    if (ball) for (let i = 0; i < n; i++) found.push([ball.kg * mass[i] / ((ball.p[0] - px[i]) ** 2 + (ball.p[1] - py[i]) ** 2 + (ball.p[2] - pz[i]) ** 2 + WIDE2), i, n]);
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
    if (early) { drawEarly(); return; }
    if (aim) aim.to = !aim.far ? aim.from : (aim.on === canvas ? inPicture(aim.e) : onDust(aim.e.clientX, aim.e.clientY, aim.from)) || aim.to;
    const found = lines && !test ? hardest() : [];
    dust(found);
    if (over >= 0) look();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    const s = W / (test ? 4 : VIEW), X = (x) => W / 2 + (x - cam[0]) * s, Y = (y) => H / 2 - (y - cam[1]) * s; // y flips: world-up is screen-up
    const sx = (i) => X(i === n ? ball.p[0] : px[i]), sy = (i) => Y(i === n ? ball.p[1] : py[i]);
    for (let k = found.length - 1; k >= 0; k--) { // the brightest on top
      const [pull, i, j] = found[k], shade = Math.round(40 + 180 * Math.sqrt(pull / found[0][0])); // the root, or one close pair leaves all the others nearly black
      ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
      ctx.beginPath(); ctx.moveTo(sx(i), sy(i)); ctx.lineTo(sx(j), sy(j)); ctx.stroke();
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
    // the path of the one that is followed, the ball, the way it is being thrown, and a ring round the body that is pointed at in the dust
    const way = (points) => { ctx.beginPath(); for (const [x, y] of points) ctx.lineTo(X(x), Y(y)); ctx.stroke(); }, disc = ([x, y], r) => { ctx.beginPath(); ctx.arc(X(x), Y(y), r, 0, 7); };
    ctx.strokeStyle = '#999';
    if (who >= 0 && !aim) way([...trail, spot(who)]);
    if (aim?.far) { ctx.strokeStyle = '#fff'; way([aim.from, aim.to]); }
    if (aim?.far || ball) { disc(aim?.far ? aim.from : ball.p, 5); ctx.fill(); }
    ctx.strokeStyle = '#fff';
    for (const i of [over, who]) if (i >= 0 && i < n) { disc(spot(i), 6); ctx.stroke(); }
  }

  const fmt = (v) => v.toLocaleString('en-GB'), tidy = (v) => v.toFixed(v < 1 ? 2 : v < 10 ? 1 : 0);
  const ms = (v) => (v < 0.1 ? v.toFixed(3) : v < 10 ? v.toFixed(2) : v < 100 ? v.toFixed(1) : Math.round(v)) + ' ms';

  let lines = false, due = 0, was = 0; // due: steps the clock says it is time for
  let running = false, onScreen = true, raf = 0, spent = 0, steps = 0, frames = 0, told = 0, benching = false;
  // only burn CPU while the canvas is on screen and the tab is in front
  const going = () => running && onScreen && !document.hidden && !benching && (!early || early.goes);
  const wake = () => { if (going() && !raf) { told = 0; raf = requestAnimationFrame(frame); } };
  function frame(t) {
    raf = 0;
    if (!going()) return;
    // 60 steps a second at most, like clock.tick(60) in the prototype: on a 144 Hz screen some frames have nothing to do
    due = Math.min(2, due + (t - was) * 0.06); was = t;
    if (due < 0.95) { raf = requestAnimationFrame(frame); return; }
    const ticks = test ? Math.max(1, Math.floor(due)) : 1; // the test catches up on a slow screen: its answer is waited for
    due -= ticks;
    if (early) { drift(); draw(); frames++; pace(t); raf = requestAnimationFrame(frame); return; }
    if (!age && !test) { e0 = energy(); base = Math.abs(e0); }
    const t0 = performance.now();
    if (test) orbit(A_FRAME * ticks); else { step(); age++; goAlong(); }
    spent += performance.now() - t0; steps++; frames++;
    if (!test && age % 30 === 0) sOff.textContent = `${tidy(error())}%`; // costs less than a step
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
    if (!on && (test || ball)) dust(lines && !test ? hardest() : []);
    wake();
  }
  function showLines(on) { lines = on; btnLines.setAttribute('aria-pressed', String(on)); }
  function showTest(on) {
    if (on) { const off = error(); startTest(); test.was.off = off; tell(); } else { restore(test.was); test = null; }
    btnTest.setAttribute('aria-pressed', String(on));
    checks.hidden = testNote.hidden = !on;
    benchNote.hidden = on && !bars.firstChild; // it says what the button beside this one will do
    sPairs.closest('ul').hidden = on;
    spent = steps = told = 0;
    // paused or out of sight: the answer at once
    if (on && !(running && onScreen)) orbit(test.steps);
    draw();
  }
  function reset(count = Number(slider.value)) {
    if (test) showTest(false);
    alloc(count);
    age = 0;
    spent = steps = 0;
    outN.textContent = fmt(n);
    sPairs.textContent = fmt(n * n);
    sOff.textContent = '0.00%';
    if (!running) { // while it runs the next numbers are a moment away. Paused, a step is timed where it stands
      let took = 0, k = 0;
      for (const t0 = performance.now(); took < 8 && k < 2000; k++) { accelerations(); took = performance.now() - t0; }
      sMs.textContent = took ? ms(took / k) : '–';
      sFps.textContent = '–';
    }
    draw();
  }

  slider.addEventListener('input', () => reset());
  // a shared link carries the number of bodies
  {
    const n = Number(window.Share?.get('bodies'));
    if (n >= Number(slider.min) && n <= Number(slider.max)) slider.value = n;
    window.Share?.button(btnBench.parentElement, () => (early ? { stage: early.stage } : { bodies: slider.value, lines: lines ? 'on' : '', test: test ? 'on' : '' }), '#nbody-demo');
    showLines(window.Share?.get('lines') === 'on');
  }
  btnRun.addEventListener('click', () => setRunning(!running));
  btnReset.addEventListener('click', () => { if (early) setStage(early.stage); else reset(); });
  btnTest.addEventListener('click', () => showTest(!test));
  btnBall.addEventListener('click', drop);
  btnLines.addEventListener('click', () => { showLines(!lines); draw(); });

  // time the force loop on its own at doubling n: if it is O(n²), each
  // doubling should cost about four times as much
  btnBench.addEventListener('click', async () => {
    benching = true;
    const focused = document.activeElement; // switching a button off takes the focus from it
    // a new start in the middle would be overwritten when the bodies are put back
    const off = (on) => { for (const b of [btnBench, slider, btnReset, btnTest, btnBall, ...stages]) b.disabled = on; };
    off(true);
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
    const ratio = last.t / first.t;
    benchNote.textContent = `${fmt(last.size / first.size)}× the bodies took ${ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}× as long in this browser. n² predicts ${fmt((last.size / first.size) ** 2)}×. Each size was run for about a tenth of a second and averaged.`;
    benching = false;
    off(false);
    if (focused === btnBench && document.activeElement === document.body) btnBench.focus({ preventScroll: true });
    wake();
  });
  function renderBars(results) {
    const max = Math.max(...results.map((r) => r.t));
    bars.replaceChildren(...results.map(({ size, t }, i) => {
      const row = document.createElement('div');
      row.className = 'demo-bar';
      row.append(...['span', 'i', 'span'].map((tag) => document.createElement(tag)));
      row.firstChild.textContent = `n = ${fmt(size)}`;
      row.children[1].style.setProperty('--w', `${(t / max) * 100}%`);
      row.lastChild.textContent = ms(t) + (i ? ` · ×${(t / results[i - 1].t).toFixed(1)}` : '');
      return row;
    }));
  }

  new IntersectionObserver((seen) => {
    const en = seen.at(-1); // the newest: a busy page can get two at once
    onScreen = en.isIntersecting;
    if (en.intersectionRatio > 0.4 && !reached) { reached = true; toDust(); }
    if (!onScreen && running && !benching && test && age < test.steps) orbit(test.steps - age); // scrolled on to read the answer
    wake();
  }, { threshold: [0.05, 0.4] }).observe(canvas);
  document.addEventListener('visibilitychange', wake, { signal });
  // zooming the browser can change how sharp it has to be and not its width
  const fit = () => { const w = canvas.clientWidth; if (w && (w !== W || sharp() !== dpr)) { size(); if (!benching) draw(); } };
  new ResizeObserver(fit).observe(canvas);
  addEventListener('resize', fit, { signal });

  /* ------------------------------------------------------------------
     Stages 1 to 4: dots that know nothing of each other. The numbers are those of the project's own files, one for
     each stage. Where the first two put their dot is said twice, in the world and in their window's pixels: to get
     from the one to the other is what the first stage is about
     ------------------------------------------------------------------ */
  const DOT = [2, 3], MANY = 10000, WINDOW = [800, 600], PER_UNIT = WINDOW[0] / VIEW; // DOT: not in the middle, where a wrong mapping wouldn't show
  const EARLY = [
    { many: 1, shape: 'one-static', is: 'one dot that stays where it is', note: 'The middle of the picture is (0, 0), and up is positive. Click to put the dot somewhere else.' },
    { many: 1, shape: 'one-moving', goes: true, is: 'one moving dot', note: 'Its velocity is (1, 0.5): every second it goes one unit to the right and half a unit up. Click to put it somewhere else.' },
    { many: MANY, shape: 'n-static', is: '10,000 dots that stay where they are', note: 'Drawn one dot at a time, as in the project.' },
    { many: MANY, shape: 'n-moving', goes: true, is: '10,000 moving dots', note: 'One line moves all of them, and it takes next to no time. Drawing them one at a time is most of the work.' },
  ];
  const stages = [...host.querySelectorAll('[data-stage]')], figures = $('early'), stageNote = $('stage-note'), gravity = host.querySelectorAll('[data-gravity]');
  function drift() { // pos += vel * dt, with dt = 1/60 and no forces
    const { p, v, many } = early;
    for (let i = 0; i < p.length; i++) p[i] += v[i] / 60;
    if (many === 1 && (Math.abs(p[0]) > VIEW / 2 + 1 || Math.abs(p[1]) > VIEW * 0.3 + 1)) putDot(...early.from); // out of the picture: again
  }
  function putDot(x, y) {
    early.p.set([x, y]);
    early.from = [x, y];
    figure();
    draw();
  }
  function drawEarly() {
    const { p, many } = early, s = W / VIEW, X = W / 2, Y = H / 2;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (many === 1) { ctx.fillStyle = '#3a3a3a'; ctx.fillRect(0, Math.round(Y), W, 1); ctx.fillRect(Math.round(X), 0, 1, H); }
    ctx.fillStyle = '#fff';
    if (many === 1) { ctx.beginPath(); ctx.arc(X + p[0] * s, Y - p[1] * s, 4, 0, 7); ctx.fill(); return; }
    for (let i = 0; i < p.length; i += 2) {
      const x = X + p[i] * s, y = Y - p[i + 1] * s;
      if (x >= 0 && y >= 0 && x < W && y < H) ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
  function took(what) { // in ms, on average: a browser's clock is too coarse to time it once
    for (let i = 0; i < 9; i++) what(); // the first ones are slower
    let k = 0, t = 0;
    for (const t0 = performance.now(); t < 12 && k < 2000; k++) { what(); t = performance.now() - t0; }
    return t / k;
  }
  function figure(rate) { // what there is to say in numbers about the stage that is on
    const { p, many, goes, cost } = early, num = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(goes || v % 1 ? 1 : 0).replace('-', '−');
    const list = many === 1
      ? [[`${num(p[0])}, ${num(p[1])}`, 'where it is'], [`${Math.trunc(WINDOW[0] / 2 + p[0] * PER_UNIT)}, ${Math.trunc(WINDOW[1] / 2 - p[1] * PER_UNIT)}`, `that in pixels, in the project’s ${WINDOW.join(' × ')} window`]]
      : [[fmt(many), 'dots in one array'], ...(goes ? [[ms(cost[0]), 'to move them']] : []), [ms(cost[1]), 'to draw them'], ...(goes ? [[rate || '–', 'steps per second, 60 at most']] : [])];
    if (figures.children.length !== list.length) figures.replaceChildren(...list.map(() => { const li = document.createElement('li'); li.append(document.createElement('b'), document.createElement('span')); return li; }));
    list.forEach((texts, i) => texts.forEach((text, k) => { const el = figures.children[i].children[k]; if (el.textContent !== String(text)) el.textContent = text; }));
  }
  function pace(t) { // four times a second, or for one dot whenever it has moved on by a tenth
    if (early.many === 1) figure();
    if (!told) { told = t; frames = 0; } else if (t - told > 250) {
      if (early.many > 1) figure(Math.min(60, Math.round(frames * 1000 / (t - told))));
      told = t; frames = 0;
    }
  }
  function setStage(k) { // 5, or anything that is none of them, is gravity
    if (test) showTest(false);
    aim = null;
    tellOver(-1);
    const { many, ...of } = EARLY[k - 1] || {}, some = (r) => Float64Array.from({ length: many * 2 }, () => rnd(-r, r)); // x and y: the third one isn't drawn
    early = many ? { stage: k, many, ...of, from: DOT, p: many === 1 ? Float64Array.from(DOT) : some(20), v: many === 1 ? [1, 0.5] : some(1) } : null;
    if (early?.many > 1) { const { p } = early; early.p = p.slice(); early.cost = [took(drift), took(drawEarly)]; early.p = p; } // timed on a copy: that moved them
    for (const b of stages) b.setAttribute('aria-pressed', String(Number(b.dataset.stage) === (early ? k : 5)));
    for (const el of gravity) el.hidden = !!early;
    btnRun.parentElement.hidden = !!early && !early.goes; // nothing to stop, or to start again
    figures.hidden = stageNote.hidden = !early;
    canvas.style.cursor = many > 1 ? '' : 'crosshair';
    canvas.setAttribute('aria-label', early ? `Stage ${k}: ${early.is}` : HEARD);
    if (early) { stageNote.textContent = early.note; figures.replaceChildren(); figure(); }
    due = told = 0;
    draw();
    toDust();
    wake();
  }
  const HEARD = canvas.getAttribute('aria-label');
  if (window.Dust) Dust.lone = (shape) => (early?.many === 1 && early.shape === shape ? [...early.p, ...early.from] : null); // for dust/gravity.js
  hear('click', (e) => { const to = e.target.closest?.('[data-stage]'); if (to && !benching) setStage(Number(to.dataset.stage)); }, host.closest('article')); // the buttons, and the stages' names in the text

  size();
  setRunning(!reduce.matches);
  reset();
  if (window.Share?.get('test') === 'on') showTest(true);
  if (EARLY[window.Share?.get('stage') - 1]) setStage(Number(Share.get('stage')));
})();
