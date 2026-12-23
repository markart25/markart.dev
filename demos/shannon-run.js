// demos/shannon-run.js — the "real model" figure on /research/shannon-entropy/.
// Loads the exported model on demand (demos/shannon-model.js), then walks the
// visitor's text one character at a time: the model predicts, the arithmetic
// coder spends the bits, and the character is tinted by what it cost.

(() => {
  const host = document.getElementById('model-demo');
  if (!host || !window.ShannonModel) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const text = host.querySelector('textarea'), btn = $('run'), status = $('status'), heat = $('heat');
  let model = null, run = 0;
  const show = (ch) => ch === '\n' ? '\\n' : ch === '\t' ? '\\t' : ch === ' ' ? 'space' : ch;

  async function gzipSize(s) {
    if (!('CompressionStream' in window)) return null;
    const stream = new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'));
    return (await new Response(stream).arrayBuffer()).byteLength;
  }

  window.Desk?.page?.signal?.addEventListener('abort', () => { run++; }); // the page was closed: stop working

  async function go() {
    if (text.value.length < 2) { status.textContent = 'type at least two characters'; return; } // and leave a run alone
    const mine = ++run;
    if (!model) {
      btn.disabled = true; status.textContent = 'downloading the weights (1.3 MB)…';
      try { model = await window.ShannonModel.load('/research/shannon-entropy/'); }
      catch { status.textContent = 'could not load the model'; btn.disabled = false; return; }
      btn.disabled = false; btn.textContent = 'compress';
    }
    let swapped = 0;
    const chars = [...text.value.slice(0, 300)].map((c) => model.stoi.has(c) ? c : (swapped++, '?'));
    if (mine !== run) return;
    if (chars.length < 2) { status.textContent = 'type at least two characters'; return; }
    const ids = chars.map((c) => model.stoi.get(c));
    for (const k of ['heat', 'key', 'stats', 'hex']) $(k).hidden = false;
    heat.textContent = ''; $('hex').textContent = ''; $('note').textContent = '';
    const first = document.createElement('span'); first.textContent = chars[0]; first.title = 'sent as it is: there is nothing to predict it from'; heat.appendChild(first);

    const reader = model.reader(), enc = model.encoder();
    let p = reader.push(ids[0]), ideal = 0, last = performance.now();
    for (let i = 1; i < ids.length; i++) {
      const cost = -Math.log2(Math.max(p[ids[i]], 1e-12)); ideal += cost;
      const cum = model.freqs(p); enc.encode(cum[ids[i]], cum[ids[i] + 1]);
      let top = 0; for (let j = 1; j < p.length; j++) if (p[j] > p[top]) top = j;
      const span = document.createElement('span');
      span.textContent = chars[i];
      span.style.setProperty('--a', Math.min(0.85, cost / 9).toFixed(2));
      span.title = `${cost.toFixed(2)} bits · it expected “${show(model.meta.chars[top])}” (${(p[top] * 100).toFixed(0)}%)`;
      heat.appendChild(span);
      if (i < ids.length - 1) p = reader.push(ids[i]);
      // let the page breathe: past 128 characters each step is a full pass
      if (performance.now() - last > 30) {
        status.textContent = `${i + 1} of ${ids.length} characters…`;
        await new Promise((r) => setTimeout(r));
        if (mine !== run) return;
        last = performance.now();
      }
    }
    const bits = enc.finish(), bytes = Math.ceil(bits.length / 8);
    const packed = [];
    for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | (bits[i + j] || 0); packed.push(b.toString(16).padStart(2, '0')); }
    $('raw').textContent = `${ids.length} B`;
    $('out').textContent = `${bytes} B`;
    $('bpc').textContent = (bits.length / ids.length).toFixed(2);
    window.Dust?.remake?.('/research/shannon-entropy/', { bits: bits.length / ids.length }); // the funnel now ends where this model got to
    const gz = await gzipSize(chars.join(''));
    if (mine !== run) return;
    $('gzip').textContent = gz == null ? 'n/a' : `${gz} B`;
    $('hex').textContent = `the ${bytes} bytes: ${packed.join(' ')}`;
    status.textContent = `${ids.length} characters · ${bits.length} bits out`;
    $('note').textContent = `The coder wrote ${bits.length} bits; the model’s own surprise added up to ${ideal.toFixed(1)}, so the coder wastes almost nothing. `
      + 'The receiver needs the same model to turn the bytes back into text (plus the first character and the length, which the project’s script sends in a 12-byte header). '
      + 'The project’s corpus is Wikipedia-style English, so that is what the model squeezes best; try code or random letters and watch it struggle.'
      + (swapped ? ` ${swapped} character${swapped > 1 ? 's' : ''} outside the model’s alphabet became “?”, as in the script.` : '')
      + (ids.length > 128 ? ' Past 128 characters it slows down: the model’s window slides, so every character is a full pass.' : '');
  }
  btn.addEventListener('click', go);
  // a shared link carries the text (it is in the link itself, not stored anywhere)
  {
    const t = window.Share?.get('text');
    if (t) text.value = t.slice(0, 300);
    window.Share?.button(btn.parentElement, () => ({ text: text.value.slice(0, 300) }), '#model-demo');
  }
})();
