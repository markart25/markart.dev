// demos/shannon-run.js — the "real model" figure on /research/shannon-entropy/.
// Loads the exported model on demand (demos/shannon-model.js), then walks the
// visitor's text one character at a time: the model predicts, the arithmetic
// coder spends the bits, and the character is tinted by what it cost.

(() => {
  const host = document.getElementById('model-demo');
  if (!host || !window.ShannonModel) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const text = host.querySelector('textarea'), btn = $('run'), status = $('status'), heat = $('heat');
  let model = null, run = 0, sent = null; // sent: what the last text became, for the way back
  const show = (ch) => ch === '\n' ? '\\n' : ch === '\t' ? '\\t' : ch === ' ' ? 'space' : ch;

  async function gzipSize(s) {
    if (!('CompressionStream' in window)) return null;
    const stream = new Blob([s]).stream().pipeThrough(new CompressionStream('gzip'));
    return (await new Response(stream).arrayBuffer()).byteLength;
  }

  window.Desk?.page?.signal?.addEventListener('abort', () => { run++; }); // the page was closed: stop working

  // The dust beside the page does it as well (dust/letters.js): every character goes down the funnel as it is compressed,
  // and when the bytes are turned back into text it comes up out of the block again
  const D = window.Dust;
  function follow(letters, by) {
    heat.letters = letters;
    if (!D) return;
    D.letters = letters;
    D.settle();
    const { top, bottom } = by.getBoundingClientRect();
    if (bottom > 0 && top < innerHeight) D.near?.(by); // on a phone it has scrolled away: a strip of it comes back
  }

  // one character for the box, tinted by what it cost
  function add(ch, p) {
    const span = document.createElement('span');
    span.textContent = ch;
    let cost = 0, top = 0;
    if (p) {
      cost = -Math.log2(Math.max(p[model.stoi.get(ch)], 1e-12));
      for (let j = 1; j < p.length; j++) if (p[j] > p[top]) top = j;
      span.style.setProperty('--a', Math.min(0.85, cost / 9).toFixed(2));
    }
    span.dataset.cost = p ? `${cost.toFixed(2)} bits · it expected “${show(model.meta.chars[top])}” (${(p[top] * 100).toFixed(0)}%)` : 'sent as it is: there is nothing to predict it from';
    heat.appendChild(span);
    return cost;
  }

  async function go() {
    if ([...text.value].length < 2) { status.textContent = 'type at least two characters'; return; } // and leave a run alone
    const mine = ++run;
    if (!model) {
      const had = document.activeElement === btn; // the keys, which a button loses while it is off
      const on = () => { btn.disabled = false; if (had && document.activeElement === document.body) btn.focus({ preventScroll: true }); };
      btn.disabled = true; status.textContent = 'downloading the weights (1.3 MB)…';
      try { model = await window.ShannonModel.load('/research/shannon-entropy/'); }
      catch { status.textContent = 'could not load the model'; on(); return; }
      on(); btn.textContent = 'compress';
    }
    let swapped = 0;
    const chars = [...text.value].map((c) => model.stoi.has(c) ? c : (swapped++, '?'));
    if (mine !== run) return;
    if (chars.length < 2) { status.textContent = 'type at least two characters'; return; }
    const ids = chars.map((c) => model.stoi.get(c));
    for (const k of ['heat', 'key', 'stats', 'hex']) $(k).hidden = false;
    for (const k of ['raw', 'out', 'saved', 'gzip']) $(k).textContent = '–'; // not the last text's numbers
    $('bpc').textContent = 'after the model and coder'; $('than').textContent = 'fewer bits';
    sent = null; $('back').hidden = true; heat.style.minHeight = '';
    heat.textContent = ''; $('hex').textContent = ''; $('note').textContent = '';
    add(chars[0]);

    status.setAttribute('aria-busy', 'true'); // the counting is for the eye: a screen reader gets the result
    const reader = model.reader(), enc = model.encoder();
    const dust = { box: heat, text: chars, cost: [8], mean: 8, upto: 1, pours: true };
    follow(dust, btn);
    let p = reader.push(ids[0]), ideal = 0, last = performance.now();
    for (let i = 1; i < ids.length; i++) {
      const cum = model.freqs(p); enc.encode(cum[ids[i]], cum[ids[i] + 1]);
      ideal += dust.cost[i] = add(chars[i], p);
      dust.upto = i + 1; dust.mean = (8 + ideal) / dust.upto;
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
    const packed = bits.join('').match(/.{1,8}/g).map((b) => parseInt(b.padEnd(8, '0'), 2).toString(16).padStart(2, '0'));
    $('raw').textContent = `${ids.length} B`;
    $('out').textContent = `${bytes} B`;
    // as print_conclusion() in the project's script: against 8 bits a character, and next to Shannon's estimate for English
    const each = bits.length / ids.length, saved = Math.round(100 * (1 - each / 8));
    $('bpc').textContent += `, ${each.toFixed(2)} bits a character`;
    $('saved').textContent = `${Math.abs(saved)}%`;
    $('than').textContent = `${saved < 0 ? 'more' : 'fewer'} bits. Shannon put English at about 1 a character, 88% fewer`;
    const gz = await gzipSize(chars.join(''));
    if (mine !== run) return;
    delete dust.pours;
    Object.assign(dust, { mean: each, gzip: gz * 8 / ids.length }); // the funnel ends where this model got to
    D?.settle();
    $('gzip').textContent = gz == null ? 'n/a' : `${gz} B`;
    $('hex').textContent = `the ${bytes} byte${bytes > 1 ? 's' : ''}: ${packed.join(' ')}`;
    status.removeAttribute('aria-busy');
    status.textContent = `${ids.length} characters · ${bits.length} bits out`;
    sent = { packed, first: ids[0], length: ids.length, was: chars.join(''), dust };
    $('match').textContent = ''; $('back').hidden = false;
    $('note').textContent = `The coder wrote ${bits.length} bits; the model’s own surprise added up to ${ideal.toFixed(1)}, ${bits.length < ideal ? 'which is more: the coder adds a 1 in 65,536 chance to every character, so very unlikely ones cost it less' : 'so the coder wastes almost nothing'}. `
      + 'The receiver needs the same model to turn the bytes back into text (plus the first character and the length, which the project’s script sends in a 12-byte header). '
      + (bits.length < ids.length * 8 ? `If its ${(model.bytes / 1e6).toFixed(2)} MB had to be sent too, it would take about ${(model.bytes / (1 - bits.length / ids.length / 8) / 1e6).toFixed(1)} million characters like these to come out ahead of plain text. ` : '')
      + 'The project’s corpus is Wikipedia-style English, so that is what the model squeezes best; try code or random letters and watch it struggle.'
      + (swapped ? ` ${swapped} character${swapped > 1 ? 's' : ''} outside the model’s alphabet became “?”, as in the script.` : '')
      + (ids.length > 128 ? ' Past 128 characters it slows down: the model’s window slides, so every character is a full pass.' : '');
  }
  btn.addEventListener('click', go);

  // the receiver's half: all it has is the bytes, the first character and the length
  $('decode').addEventListener('click', async () => {
    const { packed, first, length, was, dust } = sent, mine = ++run, said = $('match');
    const reader = model.reader(), dec = model.decoder(packed.flatMap((h) => [...parseInt(h, 16).toString(2).padStart(8, '0')].map(Number)));
    let id = first, out = model.meta.chars[id];
    heat.style.minHeight = `${heat.offsetHeight}px`; // the button stays under the pointer
    said.textContent = heat.textContent = ''; add(out);
    dust.back = 1; follow(dust, $('decode'));
    while (out.length < length) {
      const p = reader.push(id);
      id = dec.decode(model.freqs(p));
      out += model.meta.chars[id]; add(model.meta.chars[id], p); dust.back++;
      await new Promise((r) => setTimeout(r, 12)); // slow enough to watch
      if (mine !== run) return;
    }
    heat.style.minHeight = '';
    D?.settle();
    setTimeout(() => { if (mine === run) { delete dust.back; D?.settle(); } }, 4000); // time to read it, and the text goes down again
    said.textContent = out === was ? `${packed.length} byte${packed.length > 1 ? 's' : ''} in, the same ${length} characters out` : 'that is not the same text';
  });
  // a shared link carries the text (it is in the link itself, not stored anywhere)
  {
    const t = window.Share?.get('text');
    if (t) text.value = t.slice(0, 300);
    window.Share?.button(btn.parentElement, () => ({ text: text.value }), '#model-demo');
  }
})();
