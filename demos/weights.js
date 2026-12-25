// demos/weights.js — which model is smallest once its weights are sent too?
//
// Parameters and compressed bytes are read from the table on the page. What a
// width costs in total is parameters × bytes per weight, once, plus its
// measured bytes per character for every character. Only the table's own
// length was measured; the longer ones are this sum. It starts at 2 bytes a
// weight because that is how /research/shannon-entropy/model.bin is stored.
//
// The plot of dust beside the page (dust/scaling.js) goes along with it: stop on the demo
// and every ball rises by its weights. It stays like that on the way over to the dust,
// where a click on a ball moves the slider to where that model wins, and is the measured
// curve again once you are somewhere else.

(() => {
  const host = document.getElementById('weights-demo');
  if (!host) return;
  const { signal } = window.Desk?.page || {}, D = window.Dust;
  const slider = host.querySelector('[data-chars]'), size = host.querySelector('[data-size]');
  const bars = host.querySelector('[data-bars]'), says = host.querySelector('[data-says]');
  const HELD = 99968; // characters it was measured on: held_out_chars in tools/research/results/scaling.json
  const num = (cell) => Number(cell.textContent.replace(/\D/g, ''));
  const ways = [...document.querySelectorAll('.sc-table tbody tr')].map((tr) => ({ part: tr.dataset.dust, params: num(tr.cells[1]), bits: tr.cells[2].textContent, each: num(tr.cells[3]) / HELD }));
  const plain = { part: 'plain', params: 0, each: 1 }; // plain text: a byte a character and nothing to send first
  ways.push(plain);
  const big = (s) => s[0].toUpperCase() + s.slice(1);
  const name = (w) => (w === plain ? 'plain text' : `width\u00a0${w.part}`);

  const two = (n) => Number(n.toPrecision(2)); // the steps and the crossings are said to two figures
  const chars = (n) => (n < 1e6 ? n.toLocaleString('en-GB') : `${n / 1e6} million`);
  const bytes = (n) => (n < 999500 ? `${(n / 1e3).toPrecision(3)} KB` : `${(n / 1e6).toPrecision(3)} MB`);

  for (const w of ways) {
    w.row = document.createElement('div');
    w.row.className = 'demo-bar';
    w.row.dataset.dust = w.part; // its ball on the plot of dust, or the pane at 8 bits
    w.row.append(...['span', 'i', 'span'].map((t) => document.createElement(t)));
    w.row.firstChild.textContent = name(w);
    bars.append(w.row);
  }

  const per = () => Number(size.value), long = () => two(10 ** (5 + slider.value / 20)); // 20 steps for every ten times as long
  const total = (w, at = long()) => w.params * per() + w.each * at;
  const least = (at) => ways.reduce((a, b) => (total(b, at) < total(a, at) ? b : a));
  // everyone who is the smallest at some length: from how many characters, and up to how many
  function winners() {
    const list = [];
    for (let w = least(0), from = 0; w;) {
      const [to, next] = ways.filter((v) => v.each < w.each).map((v) => [((v.params - w.params) * per()) / (w.each - v.each), v]).sort((a, b) => a[0] - b[0])[0] || [Infinity];
      list.push({ w, from, to });
      w = next;
      from = to;
    }
    return list;
  }

  function render() {
    const n = long(), all = winners(), best = least(n), i = all.findIndex(({ w }) => w === best), next = all[i + 1], most = Math.max(...ways.map((w) => total(w)));
    for (const w of ways) {
      const t = total(w);
      w.row.classList.toggle('is-least', w === best);
      w.row.children[1].style.cssText = `--w: ${(100 * t) / most}%; --m: ${(100 * w.params * per()) / t}%`;
      w.row.lastChild.textContent = bytes(t);
    }
    slider.nextElementSibling.textContent = chars(n);
    slider.setAttribute('aria-valuetext', `${chars(n)} characters`);
    const never = ways.filter((v) => !all.some(({ w }) => w === v)).map(name).join(' and ');
    const line = next ? `is the smallest up to about ${chars(two(next.from))} characters, then ${name(next.w)}.`
      : `is the smallest from here on.${never ? ` ${big(never)} never is.` : ''}`;
    const said = `${big(name(best))} ${line}`;
    if (says.textContent !== said) says.textContent = said; // read out when it changes, not at every step
    if (live) { D.paid = Math.log10(n / per()); D.hold([best.part], 0.55); D.settle(); }
  }

  /* ---------- the plot of dust ---------- */
  let live = false, soon = 0, going = 0; // live: it shows the weights as well
  function join(on) {
    if (on === live || !D?.ok) return;
    live = on;
    if (on) { render(); return; }
    D.paid = null;
    D.hold(null);
  }
  const touched = (e) => { cancelAnimationFrame(going); join(true); render(); if (e.isTrusted) D?.near?.(slider); }; // on a phone the dust comes to the slider
  slider.addEventListener('input', touched);
  for (const by of [slider, size]) by.addEventListener('change', touched); // the slider's too: a tap moves it before the finger is up, and then the strip would go again
  render();
  if (!D?.ok || !signal) return;

  const on = (what, fn, who = document) => who.addEventListener(what, fn, { signal });
  const onDust = (e) => e.target.matches?.('#dust, html, body, main');
  const later = (ms, on) => { clearTimeout(soon); soon = setTimeout(join, ms, on); };
  const leave = () => { clearTimeout(soon); if (live && !host.querySelector(':focus-visible')) later(500, false); }; // the slider keeps the focus after a drag as well
  const look = (e) => {
    clearTimeout(soon);
    if (host.contains(e.target)) { if (e.type === 'pointerover') later(100, true); else join(true); }
    else if (e.target.closest?.('article [data-dust]')) join(false); // about the curve as it was measured
    else if (!onDust(e)) leave();
  };
  on('pointerover', (e) => { if (e.pointerType !== 'touch') look(e); });
  on('pointermove', (e) => { if (!live && e.pointerType !== 'touch') later(100, true); }, host); // not while it is only crossing on its way
  on('pointerleave', (e) => { if (e.pointerType !== 'touch') leave(); }, document.documentElement);
  on('focusin', look);
  const inView = new IntersectionObserver(([{ isIntersecting }]) => { if (!isIntersecting) join(false); });
  inView.observe(host);
  signal.addEventListener('abort', () => { inView.disconnect(); clearTimeout(soon); cancelAnimationFrame(going); join(false); });

  // what is under the pointer there, with its numbers
  const [first, last] = [ways[0], ways[ways.length - 2]], doubling = 1 - (last.each / first.each) ** (1 / Math.log2(last.params / first.params));
  const SAYS = {
    plain: () => (live ? `plain text: ${bytes(total(plain))}` : 'plain text: 8 bits per character'),
    trend: () => `about ${two(100 * doubling)}% smaller for each doubling`,
    measured: () => 'as measured, without the weights',
    up: () => 'bits per character',
    across: () => 'parameters, on a log scale',
  };
  ways.forEach((w, i) => {
    if (w === plain) return;
    SAYS[w.part] = () => {
      if (!live) return `${name(w)}: ${w.params.toLocaleString('en-GB')} parameters, ${w.bits} bits per character`;
      const won = winners().find((v) => v.w === w);
      if (!won) return `${name(w)}: never the smallest`;
      const [from, to] = [won.from, won.to].map((n) => chars(two(n)));
      return `${name(w)}: the smallest ${won.from < 1e5 ? `up to ${to}` : won.to === Infinity ? `from ${from}` : `from ${from} to ${to}`} characters`;
    };
    SAYS[`weights-${w.part}`] = () => `${name(w)}: ${bytes(w.params * per())} of weights`;
    if (i) SAYS[`step-${i}`] = () => {
      const was = ways[i - 1], more = total(w) / total(was) - 1;
      return live ? `${name(w)}: ${two(100 * Math.abs(more))}% ${more > 0 ? 'more' : 'less'} than ${name(was)}` : `${two(w.params / was.params)} times the parameters, ${two(100 * (1 - w.each / was.each))}% smaller`;
    };
  });
  const partAt = (e) => (onDust(e) && D.under(e.clientX, e.clientY, (n) => n in SAYS)) || '';
  let told = '', press = [0, 0]; // told: the one the label is about
  on('pointermove', (e) => {
    const part = e.pointerType !== 'touch' && !e.buttons && partAt(e);
    if (part || told) Desk.tip(part ? SAYS[part]() : '', e);
    told = part || '';
  });
  // a click on a ball: the slider goes to the middle of the lengths where that model is the smallest
  on('pointerdown', (e) => { press = [e.clientX, e.clientY]; });
  on('click', (e) => {
    look(e); // a finger's tap
    if (!live || Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5) return; // the end of a drag
    const part = ((e.pointerType !== 'touch' && onDust(e) && told) || partAt(e)).replace('weights-', ''), won = winners().find(({ w }) => w.part === part);
    if (!won) return;
    const [a, b] = [won.from, won.to].map((n) => Math.max(0, Math.min(60, 20 * Math.log10(n / 1e5)))), from = Number(slider.value), to = Math.round((a + b) / 2), start = performance.now();
    if (b <= a) return;
    e.stopPropagation(); // not on to its line in the table
    Desk.tip(told = ''); // it won't be under the pointer for long
    cancelAnimationFrame(going);
    const move = (now) => {
      const k = Desk.reduceMotion.matches ? 1 : Math.min(1, (now - start) / 700);
      slider.value = Math.round(from + (to - from) * k * k * (3 - 2 * k));
      render();
      if (k < 1) going = requestAnimationFrame(move);
    };
    move(start);
  });
})();
