// demos/labtest.js — the two live things on /labscreen/. What is picked in them is
// on the display in the dust as well (dust/gear.js).
//
// First `labscreen.py --test` as four kinds of panel would show it.
//
// The pattern is test_pattern() from labscreen.py: the same blocks in the same
// places, each row packed to 16 bits by to_pixels() with different flags. The
// panel then reads those bits in its own order, and that is what is drawn.

(() => {
  const host = document.getElementById('ls-test'), judged = document.getElementById('ls-judge');
  if (!host || !judged) return;
  const c = host.querySelector('canvas').getContext('2d'), buttons = [...host.querySelectorAll('button')];
  const W = 480, H = 320, rh = H / 4, sw = (W - 60) / 4;
  const ROWS = [['A', false, false], ['B', true, false], ['C', false, true], ['D', true, true]]; // letter, FB_SWAP_BYTES, FB_BGR
  const SWATCHES = [['RED', [255, 0, 0]], ['GREEN', [0, 255, 0]], ['BLUE', [0, 0, 255]], ['WHITE', [255, 255, 255]]];
  const swapBytes = (px) => ((px & 255) << 8) | (px >> 8);
  // to_pixels(), for one pixel
  function pack([r, g, b], swap, bgr) {
    if (bgr) [r, b] = [b, r];
    const px = ((r >> 3) << 11) | ((g >> 2) << 5) | (b >> 3);
    return swap ? swapBytes(px) : px;
  }
  // the colour a panel makes of those 16 bits
  function seen(px, swap, bgr) {
    if (swap) px = swapBytes(px);
    const rgb = [(px >> 11) / 31, ((px >> 5) & 63) / 63, (px & 31) / 31].map((v) => Math.round(v * 255));
    return bgr ? rgb.reverse() : rgb;
  }
  const pattern = ([, swap, bgr]) => ROWS.map(([, s, b]) => SWATCHES.map(([, colour]) => seen(pack(colour, s, b), swap, bgr))); // all of it, on one of the panels
  function draw(row) {
    const shown = pattern(ROWS.find((r) => r[0] === row));
    const font = getComputedStyle(host).fontFamily;
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.fillStyle = '#000';
    c.fillRect(0, 0, W, H);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    ROWS.forEach(([letter], i) => {
      c.fillStyle = '#fff';
      c.font = `700 34px ${font}`;
      c.fillText(letter, 28, i * rh + rh / 2);
      c.font = `700 14px ${font}`;
      SWATCHES.forEach(([label], j) => {
        c.fillStyle = `rgb(${shown[i][j].join(' ')})`;
        c.fillRect(60 + j * sw + 3, i * rh + 6, sw - 6, rh - 12);
        c.fillStyle = '#000';
        c.fillText(label, 60 + j * sw + sw / 2, i * rh + rh / 2);
      });
    });
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.value === row)));
    host.nextElementSibling.querySelectorAll('tbody tr').forEach((tr) => tr.lastElementChild.classList.toggle('ct-highlight', tr.cells[0].textContent === row)); // what to set for it, in the table below
    host.querySelector('[data-says]').textContent = `Row ${row} is the one where every block matches its label.`;
  }
  // Onto the display in the dust. `by`: the demo it was picked in just now. There it stays until you go on to something else
  const { signal } = window.Desk?.page || {}, picked = { tests: ROWS.map(pattern) };
  let over = null;
  const release = () => { if (over) { over.abort(); over = null; window.Dust.hold(null); } };
  function display(what, by) {
    const { Dust, DustShapes } = window;
    Object.assign(picked, what);
    DustShapes?.use({ screen: picked });
    if (!by || !Dust?.ok) return;
    over?.abort();
    over = new AbortController();
    const from = scrollY, leave = (e) => { if (e.type === 'scroll' ? Math.abs(scrollY - from) >= 30 : !by.contains(e.target)) release(); };
    for (const ev of ['pointermove', 'pointerdown', 'focusin', 'scroll']) addEventListener(ev, leave, { passive: true, signal: over.signal });
    Dust.hold([by.dataset.dust]);
    DustShapes.kit.stir(); // with reduced motion nothing is drawn until something changes
    Dust.near(by);
  }
  signal?.addEventListener('abort', () => { release(); window.Dust?.remake?.('/labscreen/', { screen: null }); }); // its row in Projects has the same shape

  buttons.forEach((b, i) => b.addEventListener('click', () => { draw(b.value); display({ pick: i }, host); }));
  draw('A');
  document.fonts?.ready.then(() => draw(buttons.find((b) => b.getAttribute('aria-pressed') === 'true').value)); // once the site's font is here

  // Then group_severity() and exit_code() from labscreen.py, line for line, on three
  // containers. Each is what Portainer passes on from Docker: a State and a Status.
  const OK = 0, WARN = 1, BAD = 2, STOPPED = -1;
  const exitCode = (c) => +(/exited \((-?\d+)\)/.exec(c.Status.toLowerCase())?.[1] ?? 0);
  function groupSeverity(cs) {
    if (!cs.length) return BAD;
    if (!cs.some((c) => c.State === 'running')) return cs.some((c) => ['restarting', 'dead'].includes(c.State)) ? BAD : STOPPED;
    let sev = OK;
    for (const c of cs) {
      const status = c.Status.toLowerCase();
      if (['restarting', 'dead'].includes(c.State) || status.includes('unhealthy')) return BAD;
      if (c.State === 'exited' && exitCode(c) !== 0) sev = WARN;
      else if (['paused', 'created'].includes(c.State) || status.includes('health: starting')) sev = WARN;
    }
    return sev;
  }
  // what to pick from: its name here, State, Status, and how to say it
  const STATES = [
    ['running', 'running', 'Up 3 hours'],
    ['health: starting', 'running', 'Up 5 seconds (health: starting)', 'is still starting its healthcheck'],
    ['unhealthy', 'running', 'Up 3 hours (unhealthy)', 'is unhealthy'],
    ['paused', 'paused', 'Up 3 hours (Paused)', 'is paused'],
    ['created', 'created', 'Created', 'was created but isn’t running'],
    ['restarting', 'restarting', 'Restarting (1) 5 seconds ago', 'keeps restarting'],
    ['exited (0)', 'exited', 'Exited (0) 3 hours ago'],
    ['exited (1)', 'exited', 'Exited (1) 3 hours ago', 'exited with an error code'],
    ['dead', 'dead', 'Dead', 'is dead'],
  ];
  const LOOK = { [OK]: ['ok', 'green'], [WARN]: ['warn', 'amber'], [BAD]: ['bad', 'red'], [STOPPED]: ['off', 'grey'] };
  const picks = [...judged.querySelectorAll('select')], row = judged.querySelector('[data-row]');
  function judge(e) {
    const cs = picks.map((p) => { const [, State, Status, why] = STATES[p.value]; return { State, Status, why }; });
    const sev = groupSeverity(cs), up = cs.filter((c) => c.State === 'running').length, [look, colour] = LOOK[sev];
    row.className = `ls-row ls-${look}`;
    row.querySelector('[data-count]').textContent = sev === STOPPED ? 'off' : `${up}/${cs.length}`;
    // with one running container beside it, would this one alone make the stack that colour?
    const worst = cs.findIndex((c) => groupSeverity([c, { State: 'running', Status: 'Up' }]) === sev);
    judged.querySelector('[data-why]').textContent = sev === STOPPED ? 'Grey: nothing in it is running, so it counts as stopped, not as a problem.'
      : sev === OK ? (up === cs.length ? 'Green: every container is running.' : 'Green: what isn’t running finished with code 0.')
        : `${colour[0].toUpperCase()}${colour.slice(1)}: container ${worst + 1} ${cs[worst].why}.`;
    display({ yours: [sev === STOPPED ? 3 : sev, up, cs.length] }, e && judged);
  }
  picks.forEach((p, i) => { STATES.forEach(([name], n) => p.add(new Option(name, n))); p.value = [0, 0, 7][i]; p.addEventListener('change', judge); });
  judge();
})();
