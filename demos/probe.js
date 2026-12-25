// demos/probe.js — the "how many letters into the word?" probes on /research/tiny-lm/.
//
// The Shannon project's model (demos/shannon-model.js) reads the text. After the
// embedding and after each block, one straight line through its 128 numbers says how
// far into its word a letter is. The lines are the ones tools/research/probe.py fitted
// for the table on the page, saved by it as probe.json. It never fitted them on the
// first 32 characters of a window and counted no further than 12, so neither does this.
// The dust beside the page (dust/letters.js) gets the answers to the other questions as
// well, and what the model looked at and expected at every character.

(() => {
  const host = document.getElementById('probe-demo');
  if (!host || !window.ShannonModel) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const text = host.querySelector('textarea'), btn = $('run'), status = $('status'), heat = $('heat');
  const layers = [...$('layers').children], names = layers.map((b) => b.textContent);
  let model = null, probe = null, at = 3, run = 0, soon = 0, read = []; // read: { s: its span, t: the right answer, p: the probe's after each layer }
  const signal = window.Desk?.page?.signal, D = window.Dust;
  signal?.addEventListener('abort', () => { run++; clearTimeout(soon); }); // the page was closed: stop working

  function show(layer) {
    at = layer;
    layers.forEach((b, i) => b.setAttribute('aria-pressed', i === at));
    heat.dataset.dust = layers[at].dataset.dust;
    for (const { s, t, p, then } of read) {
      s.style.setProperty('--p', p[at].toFixed(2));
      s.dataset.cost = `letter ${t}${t === probe.most ? ' or later' : ''} of its word, the probe says ${p[at].toFixed(1)}${then}`;
    }
    const mean = (f) => read.reduce((sum, r) => sum + f(r), 0) / read.length, usual = mean(({ t }) => t);
    status.textContent = read.length ? `after ${at ? names[at] : 'the embedding'} the probe is ${mean(({ t, p }) => Math.abs(p[at] - t)).toFixed(1)} letters out on average; always guessing ${usual.toFixed(1)} would be ${mean(({ t }) => Math.abs(usual - t)).toFixed(1)}` : `type more than ${probe.skip} characters, with a word after them`;
  }

  async function go() {
    const mine = ++run, chars = [...text.value].slice(0, model.B).map((c) => (model.stoi.has(c) ? c : '?'));
    const reader = model.reader(), got = [], spans = [], next = [], looks = [], says = Array.from({ length: 6 }, () => names.map(() => []));
    let t = 0, last = performance.now();
    for (const [i, c] of chars.entries()) {
      const s = document.createElement('span'), p = [], heads = [];
      t = /[a-z]/i.test(c) ? t + 1 : 0;
      const odds = reader.push(model.stoi.get(c), (x, l, took) => {
        const line = (w) => x.reduce((sum, v, j) => sum + v * w[j], w[x.length]);
        p.push(Math.min(probe.most, Math.max(0, line(probe.layers[l]))));
        probe.others?.forEach((w, q) => { says[q][l].push(!w ? p[l] / probe.most : q < 4 ? 1 / (1 + Math.exp(-line(w[l]))) : line(w[l]) / 200); }); // yes or no, or how many out of 200
        for (let h = 0; h < took?.length; h += i + 1) heads.push(took.subarray(h, h + i + 1));
      });
      const top = odds.indexOf(Math.max(...odds)), to = model.meta.chars[top], then = ` · the model expects ${to === ' ' ? 'a space' : `“${to}”`} next (${(odds[top] * 100).toFixed(0)}%)`;
      next.push([to, odds[top]]); looks.push(heads);
      s.textContent = c; s.dataset.cost = `not probed${then}`; spans.push(s);
      if (t && i >= probe.skip) { got.push({ s, t: Math.min(probe.most, t), p, then }); s.style.setProperty('--t', Math.min(probe.most, t)); }
      if (performance.now() - last > 30) { await new Promise((r) => setTimeout(r)); if (mine !== run) return; last = performance.now(); } // let the page breathe
    }
    read = got; heat.replaceChildren(...spans); heat.hidden = !spans.length;
    heat.letters = probe.others && text.value.trim() ? { box: heat, text: chars, next, looks, says } : null;
    if (D) { D.letters = heat.letters; D.settle(); }
    show(at);
  }

  btn.addEventListener('click', async () => {
    const had = document.activeElement === btn;
    btn.disabled = true; status.textContent = 'downloading the weights (1.3 MB)…';
    try { [model, probe] = await Promise.all([window.ShannonModel.load('/research/shannon-entropy/'), fetch('/research/tiny-lm/probe.json').then((r) => r.json())]); } catch { model = null; status.textContent = 'could not load the model'; }
    btn.disabled = false;
    if (!model || signal?.aborted) return;
    btn.hidden = true;
    for (const k of ['layers', 'heat', 'key']) $(k).hidden = false;
    await go();
    if (had && document.activeElement === document.body) layers[at].focus({ preventScroll: true });
  });
  const letGo = () => D?.hold(null);
  layers.forEach((b, i) => b.addEventListener('click', () => {
    show(i);
    if (!D?.ok) return;
    D.hold([b.dataset.dust]); // until you go on to something else
    D.near(b); // on a phone the dust has scrolled away: a strip of it comes back
    document.addEventListener('pointerdown', letGo, { once: true, capture: true, signal });
  }));
  $('layers').addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') letGo(); });
  $('layers').addEventListener('focusout', letGo);
  text.addEventListener('input', () => { clearTimeout(soon); if (model) soon = setTimeout(go, 200); });
})();
