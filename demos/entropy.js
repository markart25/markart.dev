// demos/entropy.js — how many bits does this text really need?
//
// Three honest measurements of whatever is in the box, all computed here:
//   stored    8 bits for every UTF-8 byte
//   order 0   Shannon entropy of the byte frequencies (each byte on its own)
//   adaptive  a model that predicts each byte from the three before it
//             (falling back to two, one, none), learning as it reads.
//             -log2(p) is what an arithmetic coder would spend on that byte,
//             and a decoder running the same model could follow along, so
//             this one is a real code length.
// The write-up's model is a neural network; this is a counting table. Same
// idea, far weaker predictions.

(() => {
  const host = document.getElementById('entropy-demo');
  if (!host) return;
  const box = host.querySelector('textarea');
  const bars = host.querySelector('[data-bars]');
  const heat = host.querySelector('[data-heat]');
  const note = host.querySelector('[data-note]');
  const enc = new TextEncoder();
  const ORDER = 3, V = 256; // up to three bytes of context, 256 possible byte values

  function measure(text) {
    const bytes = enc.encode(text);
    const n = bytes.length;
    if (!n) return null;

    // order 0: frequencies of the whole text
    const freq = new Float64Array(256);
    for (const b of bytes) freq[b]++;
    let h0 = 0;
    for (const f of freq) if (f) h0 -= (f / n) * Math.log2(f / n);

    // adaptive: counts start empty and grow as the text is read. The guess
    // from the longest context is blended with the next shorter one, down to
    // "any byte is equally likely", so the probabilities always sum to 1.
    const tables = Array.from({ length: ORDER + 1 }, () => new Map());
    const cost = new Float64Array(n);
    let total = 0;
    for (let i = 0; i < n; i++) {
      const b = bytes[i];
      let p = 1 / V;
      let key = '';
      const ctxs = [];
      for (let k = 0; k <= ORDER; k++) {
        if (k > 0) { if (i - k < 0) break; key = bytes[i - k] + ',' + key; }
        let c = tables[k].get(key);
        if (!c) { c = { total: 0, by: new Map() }; tables[k].set(key, c); }
        ctxs.push(c);
        // Witten-Bell: trust this context more the more it has seen and the fewer different bytes followed it
        const distinct = Math.max(1, c.by.size);
        p = ((c.by.get(b) || 0) + distinct * p) / (c.total + distinct);
      }
      cost[i] = -Math.log2(p);
      total += cost[i];
      ctxs.forEach((c) => { c.by.set(b, (c.by.get(b) || 0) + 1); c.total++; });
    }
    return { bytes, n, h0, h2: total / n, cost };
  }

  const f2 = (v) => v.toFixed(2);
  function bar(label, bitsPer, n, dust) {
    const row = document.createElement('div');
    row.className = 'demo-bar';
    if (dust) row.dataset.dust = dust; // the end of the funnel it stands for
    const a = document.createElement('span'); a.textContent = label;
    const b = document.createElement('i'); b.style.setProperty('--w', `${Math.min(100, (bitsPer / 8) * 100)}%`);
    const c = document.createElement('span'); c.textContent = `${f2(bitsPer)} bits · ${Math.ceil((bitsPer * n) / 8).toLocaleString('en-GB')} B`;
    row.append(a, b, c);
    return row;
  }

  function render() {
    const text = box.value;
    const m = measure(text);
    bars.textContent = '';
    heat.textContent = '';
    if (!m) { note.textContent = 'type something above.'; return; }
    bars.append(bar('as stored', 8, m.n, 'stored'), bar('byte counts', m.h0, m.n), bar('adaptive model', m.h2, m.n, 'coded'));

    // tint each character by what the adaptive model paid for it
    const frag = document.createDocumentFragment();
    let i = 0;
    const MAX = 4000; // keep the DOM small on a pasted chapter
    for (const ch of text) {
      if (i >= MAX) break;
      const len = enc.encode(ch).length;
      let bits = 0;
      for (let k = 0; k < len; k++) bits += m.cost[i + k];
      i += len;
      const s = document.createElement('span');
      s.textContent = ch;
      s.style.setProperty('--a', Math.min(0.85, bits / (len * 11)).toFixed(3));
      s.title = `${f2(bits)} bits`;
      frag.appendChild(s);
    }
    heat.appendChild(frag);
    if (i < m.n) heat.appendChild(document.createTextNode(' …'));

    const saved = 100 * (1 - m.h2 / 8);
    note.textContent = m.h2 >= 8
      ? `${m.n.toLocaleString('en-GB')} bytes. The adaptive model needs more than 8 bits per byte here: it has not seen enough yet to predict anything, so short text grows. Paste a few paragraphs.`
      : `${m.n.toLocaleString('en-GB')} bytes. The adaptive model would spend ${f2(m.h2)} bits per byte, ${Math.round(saved)}% smaller than stored. “Byte counts” is the entropy of how often each byte appears; it looks good on short text only because it gets to know those counts for free, which is the question this write-up is about.`;
  }

  // the funnel beside the page takes the shape of what you typed
  function pour() {
    const m = measure(box.value);
    if (m) window.Dust?.remake?.('/research/shannon-entropy/', { bits: m.h2 });
  }
  window.Desk?.page?.signal.addEventListener('abort', () => window.Dust?.remake?.('/research/shannon-entropy/', { bits: null }));

  let t = 0, p = 0;
  box.addEventListener('input', () => { clearTimeout(t); t = setTimeout(render, 80); clearTimeout(p); p = setTimeout(pour, 350); });
  host.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => {
    box.value = b.dataset.sample === 'repeat' ? 'the cat sat on the mat. '.repeat(12).trim()
      : b.dataset.sample === 'random' ? Array.from(crypto.getRandomValues(new Uint8Array(240)), (v) => String.fromCharCode(33 + (v % 94))).join('')
      : box.defaultValue;
    render();
    pour();
  }));
  render();
})();
