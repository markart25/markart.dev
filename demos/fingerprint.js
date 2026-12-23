// demos/fingerprint.js — the surfaces from the write-up, read from the
// visitor's own browser. Everything is computed on the page and shown to the
// visitor; nothing is stored or sent anywhere.

(async () => {
  const host = document.getElementById('fp-demo');
  if (!host) return;
  const body = host.querySelector('tbody');
  const sum = host.querySelector('[data-sum]');
  const signal = window.Desk?.page?.signal; // asked before the first pause: after one, another page may be open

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

  const rows = [];
  for (const [name, read, what] of SURFACES) {
    rows.push([name, safe(read), what]);
    await new Promise((go) => setTimeout(go)); // each on its own, or the page stands still while it opens
  }
  if (signal?.aborted) return;
  body.textContent = '';
  for (const [name, value, what] of rows) {
    const tr = document.createElement('tr');
    tr.dataset.dust = `ridge-${body.rows.length}`;
    const th = document.createElement('th'); th.scope = 'row'; th.textContent = name;
    const td = document.createElement('td'); td.textContent = value;
    const td2 = document.createElement('td'); td2.textContent = what;
    tr.append(th, td, td2); body.append(tr);
  }
  const total = () => {
    sum.textContent = hash(rows.map((r) => r[1]).join('|'));
    const D = window.Dust, print = rows.map((r) => parseInt(hash(r[1]), 16));
    if (!D?.remake || String(D.print) === String(print)) return; // back again with the same answers: it is still drawn from them
    D.remake('/research/anti-fingerprinting/', { print: (D.print = print) }); // the print beside the page is drawn from these
  };
  total();
  // resizing or zooming the window changes one answer, and with it the hash and two ridges of the
  // print. Not on a phone's height alone: that is its address bar sliding away
  let wide = innerWidth, soon = 0;
  const at = rows.findIndex((r) => r[0] === 'screen');
  signal?.addEventListener('abort', () => clearTimeout(soon));
  addEventListener('resize', () => {
    clearTimeout(soon);
    soon = setTimeout(() => {
      const now = screenSize();
      if (now === rows[at][1] || (innerWidth === wide && !document.documentElement.classList.contains('desk'))) return;
      wide = innerWidth;
      rows[at][1] = body.rows[at].cells[1].textContent = now;
      total();
    }, 250);
  }, { signal });
})();
