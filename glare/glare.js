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
  const canvas = host.querySelector('canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const status = host.querySelector('[data-status]');
  const hudEl = host.querySelector('[data-hud]');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const signal = window.Desk?.page?.signal; // stops when this page is closed

  let x;
  try {
    const res = fetch('/glare/glare.wasm?v=1');
    const mod = WebAssembly.instantiateStreaming
      ? await WebAssembly.instantiateStreaming(res, {}).catch(async () => WebAssembly.instantiate(await (await fetch('/glare/glare.wasm?v=1')).arrayBuffer(), {}))
      : await WebAssembly.instantiate(await (await res).arrayBuffer(), {});
    x = mod.instance.exports;
  } catch (e) {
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
  let cols = 0, rows = 0, W = 0, H = 0, image = null, px = null, glyphs = new Map();
  const stamp = document.createElement('canvas');
  const sctx = stamp.getContext('2d', { willReadFrequently: true });
  const sharp = () => Math.min(2, (window.devicePixelRatio || 1) * (window.Desk?.zoom?.() || 1));
  function layout() {
    const width = canvas.clientWidth;
    if (!width) return;
    const dpr = sharp();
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
  let t = 0, last = 0, hud = true, fps = 0, frames = 0, fpsClock = 0;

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
    if (!still) frames++;
    if (!still && performance.now() - fpsClock >= 500) { fps = (frames * 1000) / (performance.now() - fpsClock); frames = 0; fpsClock = performance.now(); }
    if (hud) {
      const sign = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
      hudEl.textContent = `GLARE :: ${palettes[x.glare_palette()]} | ${cols}x${rows} | ${fps.toFixed(1)} fps | yaw ${sign(x.glare_yaw())} pitch ${sign(x.glare_pitch())} | pupil ${x.glare_pupil_size().toFixed(2)} | ${['wandering', 'tracking', 'RAGE'][x.glare_mode(t)]}`;
    }
  }

  let lastCells = null;
  let raf = 0, onScreen = true, visible = true, running = !reduce.matches, until = 0; // until: a paused eye moves up to here
  const moving = () => visible && (running || t < until);
  function loop() {
    raf = 0;
    if (!moving()) return;
    draw();
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (moving() && !raf) { last = fpsClock = performance.now(); frames = 0; raf = requestAnimationFrame(loop); } };
  function setRunning(on) {
    running = on;
    const b = host.querySelector('[data-act="run"]');
    b.textContent = on ? 'pause' : 'run';
    kick();
  }

  /* ---------- input: the same controls as the terminal version ---------- */
  const toCell = (e) => {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * cols, ((e.clientY - r.top) / r.height) * rows];
  };
  canvas.addEventListener('pointermove', (e) => { const [c, r] = toCell(e); x.glare_mouse(c, r, t); });
  canvas.addEventListener('pointerdown', (e) => {
    const [c, r] = toCell(e);
    x.glare_mouse(c, r, t);
    if (e.button === 2) x.glare_blink(t);
    else if (e.button === 0 && e.pointerType === 'mouse') { x.glare_rage_held(1); canvas.setPointerCapture(e.pointerId); }
    else if (e.button === 0) { clearTimeout(hold); hold = setTimeout(() => x.glare_rage_held(1), 300); } // a finger that stays: a quick one is a look or a scroll
  });
  let hold = 0;
  const calm = () => { clearTimeout(hold); x.glare_rage_held(0); };
  canvas.addEventListener('pointerup', calm);
  canvas.addEventListener('pointercancel', calm);
  canvas.addEventListener('lostpointercapture', calm);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const ACTS = {
    palette: () => x.glare_next_palette(),
    blink: () => x.glare_blink(t),
    glitch: () => x.glare_glitch(),
    rage: () => { x.glare_rage_toggle(); raging = !raging; host.querySelector('[data-act="rage"]').setAttribute('aria-pressed', String(raging)); },
    wider: () => x.glare_pupil(0.08),
    narrower: () => x.glare_pupil(-0.08),
    hud: () => { hud = !hud; hudEl.hidden = !hud; },
    run: () => setRunning(!running),
  };
  let raging = false;
  // paused, a new colour or a glitch shows on the frame as it is, and what takes time gets just that time
  const TAKES = { blink: 0.3, rage: 0.8, wider: 0.5, narrower: 0.5 };
  const act = (name) => {
    ACTS[name]();
    if (running || name === 'run') return;
    if (TAKES[name]) { until = t + TAKES[name]; kick(); } else draw(true);
  };
  host.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => act(b.dataset.act)));
  if (matchMedia('(hover: none)').matches) host.querySelector('.demo-head > span:last-child').textContent = 'touch it · hold your finger on it';
  // Save the eye: the frame that is on screen, as plain text (the glyphs,
  // no colour) or as a PNG of the canvas.
  const frameText = () => {
    if (!lastCells) return '';
    const lines = [];
    for (let r = 0; r < rows; r++) {
      let line = '';
      for (let c = 0; c < cols; c++) line += String.fromCharCode(lastCells[r * cols + c] & 0xff);
      lines.push(line.replace(/\s+$/, ''));
    }
    while (lines.length && !lines[0]) lines.shift();
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    return lines.join('\n');
  };
  const flash = (btn, text) => { const old = btn.dataset.label || (btn.dataset.label = btn.textContent); btn.style.minWidth = `${btn.offsetWidth}px`; btn.textContent = text; setTimeout(() => { btn.textContent = old; }, 1600); }; // as wide as it was, so the others stay put
  host.querySelector('[data-save="text"]')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget; // gone from the event by the time the copy has finished
    let ok = false;
    try { await navigator.clipboard.writeText(frameText()); ok = true; } catch {}
    flash(btn, ok ? 'copied' : 'could not copy');
  });
  host.querySelector('[data-save="png"]')?.addEventListener('click', (e) => {
    const btn = e.currentTarget;
    canvas.toBlob((blob) => {
      if (!blob) return flash(btn, 'could not save');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `glare-${palettes[x.glare_palette()] || 'eye'}.png`.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');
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

  new IntersectionObserver((seen) => { onScreen = seen.at(-1).isIntersecting; visible = onScreen && !document.hidden; kick(); }, { threshold: 0.05 }).observe(canvas);
  document.addEventListener('visibilitychange', () => { visible = onScreen && !document.hidden; kick(); }, { signal });
  // zooming the browser can change how sharp it has to be and not its width. Drawn at once: a new size empties the canvas
  let lastW = 0, lastSharp = 0;
  const fit = () => { const w = canvas.clientWidth; if (w && (w !== lastW || sharp() !== lastSharp)) { lastW = w; lastSharp = sharp(); layout(); draw(true); } };
  new ResizeObserver(fit).observe(canvas);
  addEventListener('resize', fit, { signal });

  layout();
  lastW = canvas.clientWidth; lastSharp = sharp();
  await (document.fonts?.load?.('500 10px "JetBrains Mono"').catch(() => {}));
  glyphs = new Map(); // it may have been moving already, in whatever font there was
  status.hidden = true;
  host.classList.add('is-ready');
  setRunning(running);
  if (!running) draw(true);
})();
