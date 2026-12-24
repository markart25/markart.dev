// demos/fingerprint.js — the surfaces from the write-up, read from the
// visitor's own browser. Everything is computed on the page and shown to the
// visitor; nothing is stored or sent anywhere.
//
// The print of dust beside the page is drawn from the eight answers (dust/print.js). The
// switch swaps in what Firefox says with privacy.resistFingerprinting on, and the ridges
// that then say the same for everyone close.

(async () => {
  const host = document.getElementById('fp-demo');
  if (!host) return;
  const body = host.querySelector('tbody');
  const sum = host.querySelector('[data-sum]'), own = host.querySelector('[data-own]'), guard = host.querySelector('[data-guard]');
  const { el, signal } = window.Desk?.page || {}, D = window.Dust; // asked before the first pause: after one, another page may be open

  // FNV-1a, 32 bit: enough to show "same or different", not for security
  const hash = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
  const safe = (f) => { try { return f() || 'not available'; } catch { return 'not available'; } };

  // each surface: its name, how it is read, and what it is
  const screenSize = () => `${screen.width}×${screen.height}, window ${innerWidth}×${innerHeight}, ${devicePixelRatio}× pixels, ${screen.colorDepth}-bit`;
  const SURFACES = [
    ['canvas', () => {
      const c = document.createElement('canvas'); c.width = 220; c.height = 40;
      const x = c.getContext('2d');
      x.textBaseline = 'top'; x.font = '15px Arial'; x.fillStyle = '#f60'; x.fillRect(100, 2, 60, 20);
      x.fillStyle = '#069'; x.fillText('markart.dev, 123 ✓', 2, 12);
      x.fillStyle = 'rgba(102,204,0,0.7)'; x.fillText('markart.dev, 123 ✓', 4, 14);
      return `drawing hashes to ${hash(c.toDataURL())}`;
    }, 'the same text and shapes come out as slightly different pixels on different graphics stacks'],
    ['WebGL', () => {
      const gl = document.createElement('canvas').getContext('webgl');
      // Firefox names it straight away and warns about the extension, the others answer "WebKit WebGL"
      const plain = gl.getParameter(gl.RENDERER), ext = /^WebKit/.test(plain) && gl.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : plain;
    }, 'the name of your graphics card and driver'],
    ['fonts', () => {
      const test = ['Arial', 'Helvetica', 'Times New Roman', 'Courier New', 'Verdana', 'Georgia', 'Comic Sans MS', 'Impact', 'Segoe UI', 'Roboto', 'Ubuntu', 'Noto Sans', 'DejaVu Sans', 'Liberation Sans', 'SF Pro Text', 'Menlo', 'Consolas', 'Cantarell'];
      const x = document.createElement('canvas').getContext('2d');
      const w = (f) => { x.font = `72px ${f}`; return x.measureText('mmmmmmmmmmlli').width; };
      const base = { monospace: w('monospace'), serif: w('serif') };
      const have = test.filter((f) => w(`"${f}", monospace`) !== base.monospace || w(`"${f}", serif`) !== base.serif);
      return `${have.length} of ${test.length} tested: ${have.join(', ') || 'none'}`;
    }, 'which fonts are installed or have a stand-in, found by measuring text'], // Linux has Liberation Sans answer for Arial
    ['screen', screenSize, 'screen and window size'],
    ['timezone', () => {
      const off = -new Date().getTimezoneOffset(), m = Math.abs(off);
      return `${Intl.DateTimeFormat().resolvedOptions().timeZone} (UTC${off < 0 ? '−' : '+'}${Math.floor(m / 60)}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''})`;
    }, 'where your clock says you are'],
    ['language', () => navigator.languages.join(', '), 'your preferred languages, in order'],
    ['media', () => {
      const v = document.createElement('video');
      const kinds = { 'H.264': 'video/mp4; codecs="avc1.42E01E"', 'H.265': 'video/mp4; codecs="hvc1.1.6.L93.B0"', VP9: 'video/webm; codecs="vp9"', AV1: 'video/mp4; codecs="av01.0.05M.08"', Opus: 'audio/ogg; codecs="opus"', AAC: 'audio/mp4; codecs="mp4a.40.2"' };
      return Object.entries(kinds).map(([k, t]) => `${k} ${v.canPlayType(t) ? 'yes' : 'no'}`).join(', ');
    }, 'which video and audio formats you can play'],
    ['timers', () => {
      let min = Infinity; let last = performance.now();
      const end = last + 60;
      while (last < end) { const t = performance.now(); if (t > last) { min = Math.min(min, t - last); last = t; } }
      return min === Infinity ? 'not measurable' : `smallest step seen: ${min < 0.01 ? (min * 1000).toFixed(0) + ' µs' : min.toFixed(2) + ' ms'}`;
    }, 'how finely the page can measure time'],
  ];

  // What Firefox answers with it on, as version 159 did on Arch Linux. Fonts, language and media came out as they are without it
  const step = (n, wide) => n - n % (n <= 500 ? 50 : n <= 1600 && !wide ? 100 : 200); // how its RFPHelper.sys.mjs rounds a window
  const GUARDED = {
    canvas: () => `drawing hashes to ${hash(String(Math.random()))}`, // the pixels it hands out are made up, every time anew
    WebGL: () => 'Mozilla',
    screen: () => { const all = `${step(innerWidth, true)}×${step(innerHeight)}`; return `${all}, window ${all}, 2× pixels, 24-bit`; },
    timezone: () => 'Atlantic/Reykjavik (UTC+0)',
    timers: () => 'smallest step seen: 16.67 ms',
  };

  const rows = [];
  for (const [name, read, what] of SURFACES) {
    rows.push({ name, what, read, value: safe(read) });
    await new Promise((go) => setTimeout(go)); // each on its own, or the page stands still while it opens
  }
  if (signal?.aborted) return;
  body.textContent = '';
  for (const r of rows) {
    const tr = document.createElement('tr'), th = document.createElement('th');
    tr.dataset.dust = `ridge-${body.rows.length}`;
    th.scope = 'row';
    th.textContent = r.name;
    r.cell = document.createElement('td');
    const what = document.createElement('td');
    what.textContent = r.what;
    tr.append(th, r.cell, what);
    body.append(tr);
  }
  const canvas = rows[0], already = safe(canvas.read) !== canvas.value; // this browser makes its pixels up by itself
  const yours = (r) => (r === canvas ? !already : r.value !== GUARDED[r.name]?.());

  let theirs = false; // another browser's print is there for now
  const put = (where, text) => { if (where.textContent !== text) where.textContent = text; }; // what stays the same isn't read out again
  function show() {
    const on = guard.checked;
    for (const r of rows) {
      const swapped = on && GUARDED[r.name];
      r.now = swapped ? swapped() : r.value;
      put(r.cell, r.now);
      r.cell.classList.toggle('yes', !!swapped);
    }
    put(sum, hash(rows.map((r) => r.now).join('|')));
    put(own, `${rows.filter((r) => yours(r) && !(on && GUARDED[r.name])).length} of ${rows.length}`);
    if (!D?.ok || theirs) return;
    // a number for each: 0 if everyone gives that answer, below 0 if it is made up
    D.print = rows.map((r) => { const n = parseInt(hash(r.now), 16); return !on || !GUARDED[r.name] ? n : r === canvas ? -n : 0; });
    D.hold(on ? rows.flatMap((r, i) => (GUARDED[r.name] ? [] : [`ridge-${i}`])) : null, 0.45); // what still tells you apart
    D.settle();
  }
  show();

  let again = 0, wide = innerWidth, soon = 0, rests = 0;
  guard.addEventListener('change', () => {
    show();
    clearInterval(again);
    if (guard.checked && !window.Desk?.reduceMotion?.matches) again = setInterval(() => { if (!D?.info?.().idle) show(); }, 3000); // the canvas is another one every time
    D?.near?.(guard); // on a phone
  });
  // resizing or zooming the window changes one answer, and with it the hash and two ridges of the
  // print. Not on a phone's height alone: that is its address bar sliding away
  const size = rows.find((r) => r.name === 'screen');
  addEventListener('resize', () => {
    clearTimeout(soon);
    soon = setTimeout(() => {
      const now = screenSize();
      if (now === size.value || (innerWidth === wide && !document.documentElement.classList.contains('desk'))) return;
      wide = innerWidth;
      size.value = now;
      show();
    }, 250);
  }, { signal });
  signal?.addEventListener('abort', () => {
    clearTimeout(soon);
    clearTimeout(rests);
    clearInterval(again);
    guard.checked = theirs = false;
    show(); // the small print in the ring of research is yours again
  });

  if (!D?.ok || !signal) return;
  // "another browser gets another print": point at that and here is one, made up
  const other = el.querySelector('[data-other]');
  const another = () => { theirs = true; D.print = rows.map(() => Math.floor(Math.random() * 2 ** 32)); D.settle(); };
  other.addEventListener('pointermove', () => { clearTimeout(rests); if (!theirs) rests = setTimeout(another, 100); }); // not for one on its way across
  other.addEventListener('pointerleave', () => { clearTimeout(rests); if (theirs) { theirs = false; show(); } });
  // point at a ridge and it says which answer it is, without the list of fonts
  const brief = ({ name, now }) => `${name}: ${name === 'timers' ? now.split(': ').pop() : now.split(': ')[0]}`;
  let told = false;
  document.addEventListener('pointermove', (e) => {
    const r = e.pointerType !== 'touch' && !e.buttons && e.target.matches?.('#dust, html, body, main') && rows[D.under(e.clientX, e.clientY)?.match(/^ridge-(\d)/)?.[1]];
    if (r || told) Desk.tip(r ? brief(r) : '', e);
    told = !!r;
  }, { signal });
})();
