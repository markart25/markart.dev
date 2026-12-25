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
  const note = host.querySelector('[data-note]'), key = host.querySelector('[data-key]');
  const enc = new TextEncoder(), D = window.Dust;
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

  // what a reader would call one character: a flag or a family is several code points
  const letters = window.Intl?.Segmenter ? (t) => Array.from(new Intl.Segmenter('en').segment(t), (s) => s.segment) : (t) => [...t];

  function render() {
    const text = box.value;
    const m = measure(text);
    heat.letters = null;
    bars.textContent = '';
    heat.textContent = '';
    heat.hidden = key.hidden = !m;
    if (!m) { note.textContent = 'type something above.'; return; }
    bars.append(bar('as stored', 8, m.n, 'stored'), bar('byte counts', m.h0, m.n, 'counted'), bar('adaptive model', m.h2, m.n, 'coded'));

    // tint each character by what the adaptive model paid for it
    const frag = document.createDocumentFragment();
    let i = 0;
    const MAX = 4000; // keep the DOM small on a pasted chapter
    const shown = letters(text.slice(0, MAX)), cost = [];
    if (text.length > MAX) shown.pop(); // the cut can go through an emoji
    for (const ch of shown) {
      if (i >= MAX) break;
      const len = enc.encode(ch).length;
      let bits = 0;
      for (let k = 0; k < len; k++) bits += m.cost[i + k];
      i += len;
      const s = document.createElement('span');
      s.textContent = ch;
      s.style.setProperty('--a', Math.min(0.85, bits / (len * 11)).toFixed(3));
      s.dataset.cost = `${f2(bits)} bits`;
      cost.push(bits / len);
      frag.appendChild(s);
    }
    heat.letters = { box: heat, text: shown.slice(0, cost.length), cost, mean: m.h2, counted: m.h0 }; // for the dust beside the page, see dust/letters.js
    heat.appendChild(frag);
    if (i < m.n) heat.appendChild(document.createTextNode(' …'));

    const saved = 100 * (1 - m.h2 / 8), size = `${m.n.toLocaleString('en-GB')} byte${m.n === 1 ? '' : 's'}`;
    note.textContent = m.h2 >= 8
      ? `${size}. The adaptive model needs ${f2(m.h2)} bits per byte here, no fewer than storing it takes: nothing it has read helps it guess the next one. English gets below 8 within a line; random characters barely do, however many there are.`
      : `${size}. The adaptive model would spend ${f2(m.h2)} bits per byte, ${Math.round(saved)}% smaller than stored. “Byte counts” is the entropy of how often each byte appears; ${m.h0 < m.h2 ? 'it looks good on short text only because it gets to know those counts for free, which is the question this write-up is about' : 'it gets to know those counts for free, but not the order they come in, and the order is what gives this text away'}.`;
  }

  // and down the funnel it goes. What is typed drops in at the top, a sample comes in place of what was there
  function pour(typed) {
    render();
    if (typed && heat.letters) heat.letters.upto = heat.letters.text.length;
    if (D) { D.letters = heat.letters; D.settle(); }
  }

  let t = 0;
  box.addEventListener('input', () => { clearTimeout(t); t = setTimeout(pour, 80, true); });
  window.Desk?.page?.signal.addEventListener('abort', () => clearTimeout(t));
  host.querySelectorAll('[data-sample]').forEach((b) => b.addEventListener('click', () => {
    box.value = b.dataset.sample === 'repeat' ? 'the cat sat on the mat. '.repeat(12).trim()
      : b.dataset.sample === 'random' ? Array.from(crypto.getRandomValues(new Uint8Array(240)), (v) => String.fromCharCode(33 + (v % 94))).join('')
      : box.defaultValue;
    clearTimeout(t);
    pour();
  }));
  render();
})();

(() => {
  // The boxes of coloured text here and on /research/tiny-lm/: point at a character, tap it, or step along with the
  // arrow keys, and the line that explains the colours says what that one cost. The same text stands beside the page in
  // dust (dust/letters.js): there that character comes to the front, and one you point at there is marked here
  const { signal } = window.Desk?.page || {}, D = window.Dust?.ok && signal ? window.Dust : null, boxes = [...document.querySelectorAll('.ent-heat')];
  const NAMES = { ' ': 'space', '\n': 'new line', '\t': 'tab' }, words = (s) => `${NAMES[s.textContent] || `“${s.textContent}”`} · ${s.dataset.cost}`;
  const give = (box) => { const { letters = null } = box; if (D.letters !== letters) { D.letters = letters; D.settle(); } }; // the dust has the text of the demo you were in last
  for (const box of boxes) {
    const line = box.parentNode.querySelector('[data-key]'), idle = line.textContent;
    let at = null, soon = 0;
    const say = box.say = (s, there) => { // there: it was pointed at in the dust
      if (s === at) return;
      at?.classList.remove('on');
      at = s;
      const i = s ? [...box.children].indexOf(s) : -1;
      line.style.minHeight = s ? `${line.offsetHeight}px` : ''; // or a shorter line would move the box
      line.textContent = s ? words(s) : idle;
      box.setAttribute('aria-valuenow', i + 1);
      box.setAttribute('aria-valuetext', line.textContent);
      s?.classList.add('on');
      clearTimeout(soon);
      if (there) { if (box.letters) box.letters.at = null; }
      else if (D) soon = setTimeout(() => { // not every one the pointer runs over
        if (s) give(box);
        if (!box.letters || D.letters !== box.letters) return;
        box.letters.at = s ? i : null;
        D.hold(s && ['here'], 0.4);
        D.settle();
      }, 60);
    };
    for (const [k, v] of Object.entries({ tabindex: 0, role: 'slider', 'aria-label': box.getAttribute('aria-label') || 'What each character cost', 'aria-valuemin': 0, 'aria-valuemax': box.childElementCount })) box.setAttribute(k, v);
    box.setAttribute('aria-valuenow', 0);
    box.setAttribute('aria-valuetext', idle);
    box.addEventListener('pointerover', (e) => { if (e.target !== box) say(e.target); });
    box.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') say(null); });
    box.addEventListener('blur', () => say(null));
    box.addEventListener('keydown', (e) => {
      const to = { ArrowRight: at ? at.nextElementSibling : box.firstElementChild, ArrowLeft: at?.previousElementSibling, Home: box.firstElementChild, End: box.lastElementChild };
      if (!(e.key in to) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (to[e.key]) { say(to[e.key]); at.scrollIntoView({ block: 'nearest' }); }
    });
    new MutationObserver(() => { box.setAttribute('aria-valuemax', box.childElementCount); if (at && !at.isConnected) say(null); }).observe(box, { childList: true }); // measured again
    if (!D) continue;
    const demo = box.closest('.demo');
    let stops = 0;
    demo.addEventListener('pointerover', (e) => { clearTimeout(stops); if (e.pointerType !== 'touch') stops = setTimeout(give, 100, box); });
    demo.addEventListener('pointerleave', () => clearTimeout(stops));
    demo.addEventListener('focusin', () => give(box));
    signal.addEventListener('abort', () => { clearTimeout(soon); clearTimeout(stops); });
  }
  if (!D) return;

  let told = null, aimed = null, telling = 0, press = [0, 0];
  const on = (what, fn, who = document) => who.addEventListener(what, fn, { signal });
  const onDust = (e) => document.documentElement.classList.contains('desk') && e.pointerType !== 'touch' && !e.buttons && e.target.matches?.('#dust, html, body, main');
  const letterAt = (e) => (onDust(e) && D.letterAt?.(e.clientX, e.clientY)) || null;
  function tell(it, e) {
    const box = (it && D.letters?.box) || null, span = box?.children[it.i];
    if (told?.box !== box) told?.box?.say(null, true);
    told = it && { ...it, box };
    if (span) box.say(span, true);
    Desk.tip(it?.says || (span ? words(span) : ''), e);
    D.hold(it && ['here'], 0.4);
  }
  on('pointermove', (e) => {
    const it = aimed = letterAt(e);
    clearTimeout(telling);
    if (it?.i !== told?.i) telling = setTimeout(tell, 60, it, e);
  });
  on('pointerleave', () => { clearTimeout(telling); aimed = null; if (told) tell(null); }, document.documentElement);
  // a click on one goes to it in its box, or to the demo the dust has its text from
  on('pointerdown', (e) => { press = [e.clientX, e.clientY]; });
  on('click', (e) => {
    const it = Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5 || document.documentElement.classList.contains('bare') || !onDust(e) ? null : aimed || letterAt(e); // the one the label says, though it may have gone on a little since
    if (!it) return;
    e.stopPropagation();
    (D.letters?.box.children[it.i] || boxes[boxes.length - 1].closest('.demo')).scrollIntoView({ block: 'center', behavior: Desk.reduceMotion.matches ? 'instant' : 'smooth' });
  });
  signal.addEventListener('abort', () => { clearTimeout(telling); D.letters = null; D.hold(null); });
})();
