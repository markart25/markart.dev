// demos/sigs.js — drag --sigs and watch each value re-round.
//
// sigDigits() is the function from the PR (src/middleware/format.rs) carried
// over line for line: round in scientific notation first, read the exponent
// after rounding, cap the decimals at 12. The starting values are the ones
// this page already quotes, so the results can be checked against the text.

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

  function render() {
    const sigs = Number(slider.value);
    out.textContent = sigs;
    cmd.textContent = `--sigs ${sigs}`;
    tbody.textContent = '';
    values.forEach((text) => {
      const v = Number(text), is = kind(text), same = is === 'int' ? whole(text) : text;
      const tr = document.createElement('tr');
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

  slider.addEventListener('input', render);
  add.addEventListener('submit', (e) => {
    e.preventDefault();
    const field = add.querySelector('input');
    const text = field.value.trim();
    const ok = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?%?$/.test(text) && Number.isFinite(parseFloat(text));
    field.setAttribute('aria-invalid', String(!ok));
    if (!ok) return;
    if (values.includes(text)) values.splice(values.indexOf(text), 1); // seen before: back to the top
    values.unshift(text);
    if (values.length > 9) values.pop();
    field.value = '';
    render();
  });
  add.addEventListener('input', (e) => e.target.removeAttribute('aria-invalid'));
  render();
})();
