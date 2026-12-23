// demos/weights.js — which model is smallest once its weights are sent too?
//
// Parameters and compressed bytes are read from the table on the page. What a
// width costs in total is parameters × bytes per weight, once, plus its
// measured bytes per character for every character. Only the table's own
// length was measured; the longer ones are this sum. It starts at 2 bytes a
// weight because that is how /research/shannon-entropy/model.bin is stored.

(() => {
  const host = document.getElementById('weights-demo');
  if (!host) return;
  const slider = host.querySelector('[data-chars]'), size = host.querySelector('[data-size]');
  const bars = host.querySelector('[data-bars]'), says = host.querySelector('[data-says]');
  const HELD = 99968; // characters it was measured on: held_out_chars in tools/research/results/scaling.json
  const num = (cell) => Number(cell.textContent.replace(/\D/g, ''));
  const ways = [...document.querySelectorAll('.sc-table tbody tr')].map((tr) => ({ width: tr.dataset.dust, params: num(tr.cells[1]), each: num(tr.cells[3]) / HELD }));
  ways.push({ params: 0, each: 1 }); // plain text: a byte a character and nothing to send first
  const big = (s) => s[0].toUpperCase() + s.slice(1);
  const name = (w) => (w.width ? `width\u00a0${w.width}` : 'plain text');

  const two = (n) => Number(n.toPrecision(2)); // the steps and the crossings are said to two figures
  const chars = (n) => (n < 1e6 ? n.toLocaleString('en-GB') : `${n / 1e6} million`);
  const bytes = (n) => (n < 999500 ? `${(n / 1e3).toPrecision(3)} KB` : `${(n / 1e6).toPrecision(3)} MB`);

  for (const w of ways) {
    w.row = document.createElement('div');
    w.row.className = 'demo-bar';
    if (w.width) w.row.dataset.dust = w.width; // its point on the plot of dust
    w.row.append(...['span', 'i', 'span'].map((t) => document.createElement(t)));
    w.row.firstChild.textContent = name(w);
    bars.append(w.row);
  }

  function render() {
    const per = Number(size.value), n = two(10 ** (5 + slider.value / 20)); // 20 steps for every ten times as long
    const total = (w, at = n) => w.params * per + w.each * at;
    const least = (at) => ways.reduce((a, b) => (total(b, at) < total(a, at) ? b : a));
    // the one that takes over from w, and at how many characters
    const after = (w) => ways.filter((v) => v.each < w.each).map((v) => [((v.params - w.params) * per) / (w.each - v.each), v]).sort((a, b) => a[0] - b[0])[0];
    const best = least(n), next = after(best), most = Math.max(...ways.map((w) => total(w)));
    for (const w of ways) {
      const t = total(w);
      w.row.classList.toggle('is-least', w === best);
      w.row.children[1].style.cssText = `--w: ${(100 * t) / most}%; --m: ${(100 * w.params * per) / t}%`;
      w.row.lastChild.textContent = bytes(t);
    }
    slider.nextElementSibling.textContent = chars(n);
    slider.setAttribute('aria-valuetext', `${chars(n)} characters`);
    const ever = new Set(); // everyone who is the smallest at some length
    for (let w = least(0); w; w = after(w)?.[1]) ever.add(w);
    const never = ways.filter((w) => w.width && !ever.has(w)).map(name).join(' and ');
    const line = next ? `is the smallest up to about ${chars(two(next[0]))} characters, then ${name(next[1])}.`
      : `is the smallest from here on.${never ? ` ${big(never)} never is.` : ''}`;
    const said = `${big(name(best))} ${line}`;
    if (says.textContent !== said) says.textContent = said; // read out when it changes, not at every step
    return best;
  }

  const show = () => { const { width } = render(); window.Dust?.hold?.(width ? [width] : null, 0.15); }; // on a light ground the usual 0.3 hardly shows on points this dense
  slider.addEventListener('input', show);
  size.addEventListener('change', show);
  render();
})();
