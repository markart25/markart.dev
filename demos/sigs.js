// demos/sigs.js — drag --sigs and watch each value re-round.
//
// sigDigits() is the function from the PR (src/middleware/format.rs) carried
// over line for line: round in scientific notation first, read the exponent
// after rounding, cap the decimals at 12. The starting values are the ones
// this page already quotes, so the results can be checked against the text.
// The number you point at, here or in the text, is rounded in the dust too.

(() => {
  const host = document.getElementById('sigs-demo');
  if (!host) return;
  const slider = host.querySelector('input[type="range"]');
  const out = host.querySelector('output');
  const tbody = host.querySelector('tbody');
  const add = host.querySelector('form');
  const cmd = host.querySelector('[data-cmd]');
  const values = ['0.000123456', '0.0456789', '9.996', '12345.678', '123456.7', '1e-300'];

  // fn sig_digits(value: f64, sigs: usize) -> usize
  function sigDigits(value, sigs) {
    const rounded = value.toExponential(sigs - 1);       // format!("{value:.*e}", sigs - 1)
    const exponent = Number(rounded.split('e')[1]) || 0; // power of ten of the leading digit, after rounding
    return Math.min(12, Math.max(0, sigs - 1 - exponent));
  }
  // Rust rounds an exact half to the even digit, JavaScript rounds it up
  function fixed(value, digits) {
    const up = value.toFixed(digits);
    if (Math.abs(value) >= 1e21) return `${BigInt(value)}${digits ? `.${'0'.repeat(digits)}` : ''}`; // toFixed gives up and writes 1e+21
    const long = value.toFixed(digits + 40), down = long.slice(0, -40).replace(/\.$/, '');
    return /^50*$/.test(long.slice(-40)) && /[02468]$/.test(down) ? down : up;
  }
  // thousands separators on the whole part, a fixed number of decimals after it (format_float)
  function format(value, digits) {
    const [whole, frac] = fixed(value, digits).split('.');
    const digitsOnly = whole.replace('-', ''), big = BigInt(digitsOnly) >= 2n ** 64n; // too long for a u64: left ungrouped
    const grouped = big ? digitsOnly : digitsOnly.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    const neg = value < 0 && /[1-9]/.test(whole + (frac || '')); // -0.0001 rounds to 0.000, without a sign
    return (neg ? '-' : '') + grouped + (frac ? `.${frac}` : '');
  }
  // what a column of this is to tennis: only floats are rounded, and long runs of digits are IDs, so text
  const fits = (n) => n === BigInt.asIntN(64, n); // an i64: a longer one with a sign is read as a float
  const kind = (text) => (text.endsWith('%') ? 'percent' : /^\d{13,}$/.test(text) ? 'text' : /[.eE]/.test(text) || !fits(BigInt(text.replace('+', ''))) ? 'float' : 'int');

  const whole = (text) => BigInt(text.replace('+', '')).toLocaleString('en-GB'); // any length, digit for digit
  const valid = (text) => /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?%?$/.test(text) && Number.isFinite(parseFloat(text));

  /* ---------- the same number in the dust (dust/precise.js), printed the way it says where you point ---------- */
  const { signal } = window.Desk?.page || {};
  let at = values[0], column = 2;
  function ways(text) { // in the CSV, with --digits 3, with --sigs 1 to 6
    const v = Number(text), is = kind(text);
    return is === 'float' ? [text, format(v, 3), ...[1, 2, 3, 4, 5, 6].map((n) => format(v, sigDigits(v, n)))] : [text, is === 'int' ? whole(text) : text];
  }
  const fitsDust = (text) => ways(text).every((s) => s.length < 23);
  function show() {
    const all = ways(at);
    if (fitsDust(at)) window.Dust?.round?.({ text: at, all, to: all[column < 2 ? column : 1 + Number(slider.value)] ?? all[1] });
  }
  // on a phone the dust may be far up the page. As if this line had been tapped: dust.js brings it here and takes it away again
  const phone = () => !document.documentElement.classList.contains('desk');
  const tap = (el) => setTimeout(() => {
    if (!window.Dust?.ok || !phone() || window.Dust.info().asked === 'sigs') return;
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); // else it takes this for one more tap on what the finger was on last
    el.click();
  }, 60);
  let on = null;
  for (const ev of ['pointermove', 'pointerdown']) document.addEventListener(ev, (e) => { // not pointerover: a new row also slides in under a mouse at rest
    if (e.target === on) return;
    on = e.target;
    const told = on.closest?.('.doc [data-round]'), cell = on.closest?.('#sigs-demo tbody :is(th, td)');
    if (cell) { at = values[cell.parentElement.sectionRowIndex]; column = Math.min(2, cell.cellIndex); }
    if (told) { const [text, to] = told.dataset.round.split(' '); window.Dust?.round?.({ text, all: [to], to }); } else if (on.closest?.('#sigs-demo [data-shape]')) show();
  }, { passive: true, signal });
  host.addEventListener('focusin', show);
  { // the two tables further up are the same numbers without the flag and with it
    const [before, after] = [...document.querySelectorAll('.tn-twin pre')].map((pre) => {
      pre.innerHTML = pre.innerHTML.replace(/\d+\.\d+/g, '<span data-shape="sigs">$&</span>');
      return [...pre.querySelectorAll('[data-shape]')];
    });
    if (after) before.forEach((el, i) => { for (const one of [el, after[i]]) one.dataset.round = `${after[i].textContent} ${one.textContent}`; });
  }

  function render() {
    const sigs = Number(slider.value);
    out.textContent = sigs;
    cmd.textContent = `--sigs ${sigs}`;
    tbody.textContent = '';
    values.forEach((text) => {
      const v = Number(text), is = kind(text), same = is === 'int' ? whole(text) : text;
      const tr = document.createElement('tr');
      if (!fitsDust(text)) tr.dataset.shape = ''; else if (phone()) tr.dataset.shape = 'sigs'; // a finger taps one row, but for a mouse the demo is one place: a row that comes in under it isn't somewhere else
      const cells = is === 'float'
        ? [text, format(v, 3), format(v, sigDigits(v, sigs)), `${sigDigits(v, sigs)}`]
        : [text, same, same, `${is} column: unchanged`];
      cells.forEach((c, i) => {
        const td = document.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) td.scope = 'row';
        td.textContent = c;
        if (i < 3 && c.length > 12) td.title = c; // the table may cut it short, as tennis does with what doesn't fit
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    });
  }

  slider.addEventListener('input', () => { render(); column = 2; show(); });
  slider.addEventListener('change', () => tap(slider.closest('.demo-row')));
  add.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = add.querySelector('input');
    const text = field.value.trim();
    const ok = valid(text);
    field.setAttribute('aria-invalid', String(!ok));
    if (!ok) return;
    if (values.includes(text)) values.splice(values.indexOf(text), 1); // seen before: back to the top
    values.unshift(text);
    if (values.length > 9) values.pop();
    field.value = '';
    if (matchMedia('(pointer: coarse)').matches) field.blur(); // the keyboard would be in the way
    render();
    [at, column] = [text, 2];
    show();
    tap(add);
  });
  add.addEventListener('input', (e) => {
    e.target.removeAttribute('aria-invalid');
    const text = e.target.value.trim();
    if (valid(text)) { [at, column] = [text, 2]; show(); }
  });
  render();
})();
