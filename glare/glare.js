// /glare/glare.js — draws glare in the page.
//
// /glare/glare.wasm is glare's own Rust (eye.rs, noise.rs and the Brain from
// main.rs), compiled to WebAssembly by tools/glare/build.sh. Every glyph and
// colour, and the way the eye moves, comes out of that. This file only does
// what the terminal did: it gives the eye a grid of cells, passes on the
// pointer and keys, and paints the cells it gets back onto a canvas.

(async () => {
  const host = document.getElementById('glare-demo');
  if (!host) return;
  const $ = (sel) => host.querySelector(sel);
  const canvas = $('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const status = $('[data-status]'), hudEl = $('[data-hud]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const signal = window.Desk?.page?.signal; // stops when this page is closed

  let x;
  try {
    const res = await fetch('/glare/glare.wasm?v=2');
    x = (await WebAssembly.instantiate(await res.arrayBuffer())).instance.exports;
  } catch {
    status.textContent = 'This needs WebAssembly, and it did not load here. The repo has the real thing.';
    host.querySelectorAll('.demo-btn').forEach((b) => { b.disabled = true; });
    return;
  }
  if (signal?.aborted) return; // closed while the eye was still on its way

  const seed = crypto.getRandomValues(new Uint32Array(2));
  x.glare_init(seed[0], seed[1], 0);
  const dec = new TextDecoder();
  const palettes = Array.from({ length: x.glare_palette_count() }, (_, i) =>
    dec.decode(new Uint8Array(x.memory.buffer, x.glare_palette_name(i), x.glare_palette_name_len(i))));

  /* ---------- the "terminal": a grid of cells twice as tall as wide ---------- */
  // Cells are a whole number of device pixels, and each glyph is drawn once into
  // a small mask. A frame is then plain pixel copying, which stays quick even
  // where canvas text is slow.
  let cols = 0, rows = 0, W = 0, H = 0, image = null, px = null, glyphs = new Map(), lastW = 0, lastSharp = 0;
  const stamp = document.createElement('canvas');
  const sctx = stamp.getContext('2d', { willReadFrequently: true });
  const sharp = () => Math.min(2, (window.devicePixelRatio || 1) * (window.Desk?.zoom?.() || 1));
  function layout() {
    const width = lastW = canvas.clientWidth, dpr = lastSharp = sharp();
    // small cells = more detail, the same as zooming a terminal out
    W = Math.max(4, Math.round((width < 480 ? 4.2 : 5) * dpr));
    H = W * 2;
    cols = Math.max(40, Math.floor((width * dpr) / W));
    rows = Math.max(14, Math.round(cols * 0.3)); // wide enough that the whole eye fits
    canvas.width = cols * W;
    canvas.height = rows * H;
    canvas.style.aspectRatio = `${canvas.width} / ${canvas.height}`;
    image = ctx.createImageData(canvas.width, canvas.height);
    px = new Uint32Array(image.data.buffer);
    stamp.width = W;
    stamp.height = H;
    glyphs = new Map();
  }
  // the lit pixels of one character: [offset, alpha, offset, alpha, ...]
  function mask(code) {
    let m = glyphs.get(code);
    if (m) return m;
    sctx.fillStyle = '#000';
    sctx.fillRect(0, 0, W, H);
    sctx.fillStyle = '#fff';
    sctx.font = `500 ${W / 0.6}px "JetBrains Mono", ui-monospace, monospace`; // JetBrains Mono is 0.6em wide
    sctx.textBaseline = 'middle';
    sctx.textAlign = 'center';
    sctx.fillText(String.fromCharCode(code), W / 2, H / 2);
    const d = sctx.getImageData(0, 0, W, H).data;
    const out = [];
    for (let y = 0; y < H; y++) for (let x2 = 0; x2 < W; x2++) {
      const a2 = d[(y * W + x2) * 4];
      if (a2 > 8) out.push(y * canvas.width + x2, a2);
    }
    m = Int32Array.from(out);
    glyphs.set(code, m);
    return m;
  }

  // the eye's own clock: it stands still while the eye does, so a paused eye keeps its pose
  let t = 0, last = 0, fps = 0, frames = 0, fpsClock = 0;

  function draw(still) {
    const dt = still ? 0 : Math.min(0.1, (performance.now() - last) / 1000);
    last = performance.now();
    t += dt;
    const ptr = x.glare_frame(t, dt, cols, rows);
    const cells = new Uint32Array(x.memory.buffer, ptr, cols * rows);
    lastCells = cells.slice(); // kept so the frame on screen can be copied as text
    px.fill(0xff000000);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = cells[r * cols + c];
        const glyph = v & 0xff;
        if (glyph === 32) continue;
        const R = (v >>> 8) & 0xff, G = (v >>> 16) & 0xff, B = v >>> 24;
        const m = mask(glyph), base = r * H * canvas.width + c * W;
        for (let i = 0; i < m.length; i += 2) {
          const al = m[i + 1];
          px[base + m[i]] = 0xff000000 | (((B * al) >> 8) << 16) | (((G * al) >> 8) << 8) | ((R * al) >> 8);
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    if (!still) {
      frames++;
      if (last - fpsClock >= 500) { fps = (frames * 1000) / (last - fpsClock); frames = 0; fpsClock = last; }
    }
    if (!hudEl.hidden) {
      const sign = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
      hudEl.textContent = [`GLARE :: ${palettes[x.glare_palette()]}`, `${cols}x${rows}`, `${fps.toFixed(1)} fps`, `yaw ${sign(x.glare_yaw())} pitch ${sign(x.glare_pitch())}`, `pupil ${x.glare_pupil_size().toFixed(2)}`, ['wandering', 'tracking', 'RAGE'][x.glare_mode(t)]]
        .map((part) => part.replaceAll(' ', '\xa0')).join('\xa0| '); // on a phone it takes two lines, and breaks only after a |
    }
  }

  /* ---------- the eye in the dust (dust/precise.js) is the same one: while this one runs they blink, look round and get angry together ---------- */
  // How far the lids are, the rage and the glitch aren't exported. They are in EyeState (eye.rs), next to what is, so that is looked up in the memory
  let spot = -1, tries = 0, pressed = false;
  function tellDust() {
    const dust = window.Dust?.eye;
    if (!dust || (spot < 0 && (t < 0.05 || ++tries > 60))) return;
    if (!!dust.pressed !== pressed) { pressed = !pressed; held(pressed ? 1 : 0); } // that one is held down
    const f = new Float32Array(x.memory.buffer), eye = [Math.fround(t), x.glare_yaw(), x.glare_pitch(), x.glare_pupil_size()], is = (i) => eye.every((v, k) => f[i + k] === v);
    if (spot < 0) {
      const found = [];
      for (let i = f.indexOf(eye[0]); i >= 0; i = f.indexOf(eye[0], i + 1)) if (is(i)) found.push(i);
      if (found.length !== 1) return;
      [spot] = found;
    }
    if (is(spot)) Object.assign(dust, { at: last, yaw: eye[1], pitch: eye[2], pupil: eye[3], lid: f[spot + 4], rage: f[spot + 5], glitch: f[spot + 6] });
  }

  let lastCells = null;
  let raf = 0, onScreen = true, running = !reduce.matches, until = 0; // until: a paused eye moves up to here
  let answers = !running; // still because its visitor asked for less motion, not because it was paused: it moves when they do
  const moving = () => onScreen && !document.hidden && (running || t < until);
  let drawn = 0;
  function loop(now) {
    raf = 0;
    if (until && t >= until && !running) { until = 0; t += 0.24; return draw(true); } // a blink takes 0.24 s: it doesn't stop with its lids half shut
    if (!moving()) return;
    raf = requestAnimationFrame(loop);
    if (now - drawn < (window.Dust?.info?.().idle ? 24 : 9.5)) return; // about 60 a second on any screen, as in a terminal, and 30 once nobody has touched anything for a while, like the dust
    drawn = now;
    draw();
    tellDust();
  }
  const kick = () => { if (moving() && !raf) { last = fpsClock = performance.now(); frames = 0; raf = requestAnimationFrame(loop); } };
  function setRunning(on) {
    running = on; until = 0;
    $('[data-act="run"]').textContent = on ? 'pause' : 'run';
    kick();
  }

  /* ---------- input: the same controls as the terminal version ---------- */
  const answer = (s) => { if (answers) { until = Math.max(until, t + s); kick(); } };
  const look = (e) => {
    const r = canvas.getBoundingClientRect();
    x.glare_mouse(((e.clientX - r.left) / r.width) * cols, ((e.clientY - r.top) / r.height) * rows, t);
    answer(0.35);
  };
  canvas.addEventListener('pointermove', look);
  document.addEventListener('pointermove', (e) => { if (running && onScreen && e.isTrusted && e.target !== canvas && e.pointerType !== 'touch') look(e); }, { signal, passive: true }); // the rest of the page counts too, so both eyes look at the same thing
  canvas.addEventListener('pointerdown', (e) => {
    look(e);
    if (e.button === 2) { x.glare_blink(t); answer(TAKES.blink); }
    else if (e.button === 0 && e.pointerType === 'mouse') { held(1); canvas.setPointerCapture(e.pointerId); }
    else if (e.button === 0) { clearTimeout(hold); hold = setTimeout(held, 300, 1); } // a finger that stays: a quick one is a look or a scroll
  });
  let hold = 0;
  const held = (on) => { x.glare_rage_held(on); answer(TAKES.rage); };
  const calm = () => { clearTimeout(hold); held(0); };
  canvas.addEventListener('pointerup', calm);
  canvas.addEventListener('pointercancel', calm);
  canvas.addEventListener('lostpointercapture', calm);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const ACTS = {
    palette: () => x.glare_next_palette(),
    blink: () => x.glare_blink(t),
    glitch: () => x.glare_glitch(),
    rage: () => { x.glare_rage_toggle(); const b = $('[data-act="rage"]'); b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') === 'false')); },
    wider: () => x.glare_pupil(0.08),
    narrower: () => x.glare_pupil(-0.08),
    hud: () => { hudEl.hidden = !hudEl.hidden; },
    run: () => { answers = false; setRunning(!running); },
  };
  // paused, a new colour or a glitch shows on the frame as it is, and what takes time gets just that time
  const TAKES = { blink: 0.3, rage: 0.8, wider: 0.5, narrower: 0.5 };
  const act = (name) => {
    ACTS[name]();
    if (running || name === 'run') return;
    if (TAKES[name]) { until = t + TAKES[name]; kick(); } else draw(true);
  };
  host.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  if (matchMedia('(hover: none)').matches) $('.demo-head > span:last-child').textContent = 'touch it · hold your finger on it';
  // Save the eye: the frame that is on screen, as plain text (the glyphs,
  // no colour) or as a PNG of the canvas.
  const frameText = () => {
    const lines = [];
    for (let r = 0; r < rows; r++) lines.push(String.fromCharCode(...lastCells.subarray(r * cols, (r + 1) * cols).map((v) => v & 0xff)).trimEnd());
    return lines.join('\n').replace(/^\n+|\n+$/g, '');
  };
  const flash = (btn, text) => { const old = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.style.minWidth = `${btn.offsetWidth}px`; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1600); }; // as wide as it was, so the others stay put
  $('[data-save="text"]').addEventListener('click', async (e) => {
    const btn = e.currentTarget; // gone from the event by the time the copy has finished
    flash(btn, await Desk.copy(frameText()) ? 'copied' : 'couldn’t copy');
  });
  $('[data-save="png"]').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    canvas.toBlob((blob) => {
      if (!blob) return flash(btn, 'could not save');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `glare-${palettes[x.glare_palette()]}.png`.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 40000);
      flash(btn, 'saved');
    }, 'image/png');
  });

  // keys work while the eye has focus, so they never fight the site's own shortcuts
  const KEYS = { c: 'palette', p: 'palette', b: 'blink', ' ': 'blink', g: 'glitch', r: 'rage', h: 'hud', '+': 'wider', '=': 'wider', '-': 'narrower' };
  canvas.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape' || e.key === 'q') { e.preventDefault(); e.stopPropagation(); canvas.blur(); return; }
    const name = KEYS[e.key];
    if (!name) return;
    e.preventDefault();
    e.stopPropagation();
    act(name);
  });

  new IntersectionObserver((seen) => { onScreen = seen.at(-1).isIntersecting; kick(); }, { threshold: 0.05 }).observe(canvas);
  document.addEventListener('visibilitychange', kick, { signal });
  // zooming the browser can change how sharp it has to be and not its width. Drawn at once: a new size empties the canvas
  const fit = () => { const w = canvas.clientWidth; if (w && (w !== lastW || sharp() !== lastSharp)) { layout(); draw(true); } };
  new ResizeObserver(fit).observe(canvas);
  addEventListener('resize', fit, { signal });

  layout();
  await document.fonts.load('500 10px "JetBrains Mono"').catch(() => {});
  glyphs = new Map(); // it may have been moving already, in whatever font there was
  status.hidden = true;
  setRunning(running);
  if (!running) draw(true);
})();
