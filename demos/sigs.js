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
    if (Math.abs(value) >= 1e21) return up;
    const long = value.toFixed(digits + 40), down = long.slice(0, -40).replace(/\.$/, '');
    return /^50*$/.test(long.slice(-40)) && /[02468]$/.test(down) ? down : up;
  }
  // thousands separators on the whole part, a fixed number of decimals after it
  function format(value, digits) {
    const [whole, frac] = fixed(value, digits).split('.');
    const neg = whole.startsWith('-');
    const grouped = (neg ? whole.slice(1) : whole).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + grouped + (frac ? `.${frac}` : '');
  }
  // tennis only treats a cell as a float if it is written like one; whole numbers are ints and are left alone
  const isFloat = (text) => /[.eE]/.test(text);

  const whole = (text) => BigInt(text.replace('+', '')).toLocaleString('en-GB'); // any length, digit for digit

  function render() {
    const sigs = Number(slider.value);
    out.textContent = sigs;
    cmd.textContent = `--sigs ${sigs}`;
    tbody.textContent = '';
    values.forEach((text) => {
      const v = Number(text);
      const tr = document.createElement('tr');
      const cells = isFloat(text)
        ? [text, format(v, 3), format(v, sigDigits(v, sigs)), `${sigDigits(v, sigs)}`]
        : [text, whole(text), whole(text), 'int: unchanged'];
      cells.forEach((c, i) => {
        const td = document.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) td.scope = 'row';
        td.textContent = c;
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
    const ok = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(text) && Number.isFinite(Number(text));
    field.setAttribute('aria-invalid', String(!ok));
    if (!ok) return;
    if (!values.includes(text)) values.unshift(text);
    if (values.length > 9) values.pop();
    field.value = '';
    render();
  });
  render();
})();
