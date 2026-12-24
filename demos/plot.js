// demos/plot.js — reads a formula, so the dust can draw it: the curve of y = sin(x),
// or a surface once there is a y in it. For `plot` in the terminal and for the box on
// /markart-dev/. What is typed is read here, never run as code.
//
//   Plot.read('sin(x) * cos(y)')   what curve and surface in dust/shapes.js are drawn from,
//                                  or an Error that says what is wrong with the formula
//   Plot.draw(graph)               the dust turns into it
//   Plot.sum('23*7')               what a sum comes to, for the start page and the search
window.Plot = (() => {
  const { PI } = Math;
  const NAMES = { pi: PI, π: PI, tau: 2 * PI, τ: 2 * PI, e: Math.E };
  const VARIABLES = { x: (x) => x, y: (x, y) => y, r: Math.hypot }; // r: how far it is from the middle
  const FUNCTIONS = { ln: Math.log, log: Math.log10, '√': Math.sqrt };
  for (const f of ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt', 'cbrt', 'abs', 'exp', 'log2', 'floor', 'ceil', 'round', 'sign', 'min', 'max']) FUNCTIONS[f] = Math[f];
  const TURN = PI / 180, DEGREES = { sin: (a) => Math.sin(a * TURN), cos: (a) => Math.cos(a * TURN), tan: (a) => Math.tan(a * TURN), asin: (a) => Math.asin(a) / TURN, acos: (a) => Math.acos(a) / TURN, atan: (a) => Math.atan(a) / TURN };
  const has = (list, name) => Object.hasOwn(list, name);

  // "2 sin(x)^2" as ['2', 'sin', '(', 'x', ')', '^', '2']. A word it doesn't know as a
  // whole is taken apart: xy is x times y
  function split(text) {
    const known = [...Object.keys(NAMES), ...Object.keys(VARIABLES), ...Object.keys(FUNCTIONS)].sort((a, b) => b.length - a.length), out = [];
    const tidy = text.toLowerCase().replace(/\*\*/g, '^').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3');
    for (const [part] of tidy.matchAll(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|log2(?=\()|\p{L}+|\S/gu)) {
      if (!/\p{L}/u.test(part[0])) { out.push(part); continue; }
      for (let rest = part; rest;) {
        const word = known.find((k) => rest.startsWith(k));
        if (!word) throw new Error(`I don’t know “${part}”`);
        out.push(word);
        rest = rest.slice(word.length);
      }
    }
    return out;
  }

  // a function of x and y made from the formula. Each of these reads one kind of thing
  // and leaves `at` behind it
  function read(text, degrees) {
    const t = split(text), uses = new Set();
    let at = 0, bars = 0; // bars: inside |…| the next bar ends it
    const next = (...what) => what.includes(t[at]) && t[at++];
    const starts = () => at < t.length && /[\p{L}\d.(|√]/u.test(t[at][0]) && !(t[at] === '|' && bars); // so 2x is 2 times x

    function sum() {
      let a = product();
      for (let sign; (sign = next('+', '-'));) { const l = a, r = product(); a = sign === '+' ? (x, y) => l(x, y) + r(x, y) : (x, y) => l(x, y) - r(x, y); }
      return a;
    }
    function product() {
      let a = signed();
      for (;;) {
        const sign = next('*', '/', '%') || (starts() && '*');
        if (!sign) return a;
        const l = a, r = signed();
        a = sign === '*' ? (x, y) => l(x, y) * r(x, y) : sign === '/' ? (x, y) => l(x, y) / r(x, y) : (x, y) => l(x, y) % r(x, y);
      }
    }
    function signed() {
      if (next('+')) return signed();
      if (!next('-')) return power();
      const a = signed();
      return (x, y) => -a(x, y);
    }
    function power(base = one()) {
      if (!next('^')) return base;
      const up = signed();
      return (x, y) => base(x, y) ** up(x, y);
    }
    function inside(end) {
      const a = sum();
      if (!next(end)) throw new Error(at < t.length ? `I can’t read “${t[at]}” there` : `a ${end} is missing`);
      return a;
    }
    function one() {
      const part = t[at++];
      if (part === undefined) throw new Error('something is missing at the end');
      if (/[\d.]/.test(part[0])) { const n = Number(part); return () => n; }
      if (part === '(') { const was = bars; bars = 0; const a = inside(')'); bars = was; return a; }
      if (part === '|') { bars++; const a = inside('|'); bars--; return (x, y) => Math.abs(a(x, y)); }
      if (has(VARIABLES, part)) { uses.add(part); return VARIABLES[part]; }
      if (has(NAMES, part)) return () => NAMES[part];
      if (degrees && has(DEGREES, part)) { uses.add('°'); return applied(DEGREES[part], part); }
      if (has(FUNCTIONS, part)) return applied(FUNCTIONS[part], part);
      throw new Error(`I can’t read “${part}” there`);
    }
    function applied(f, name) {
      const up = next('^') && one(); // sin^2(x)
      let list;
      if (next('(')) {
        const was = bars;
        bars = 0;
        list = [sum()];
        while (next(',')) list.push(sum());
        if (!next(')')) throw new Error(`a ) is missing after ${name}`);
        bars = was;
      } else { // sin 2x cos y is sin(2x) times cos(y)
        let a = signed();
        while (starts() && !has(FUNCTIONS, t[at])) { const l = a, r = power(); a = (x, y) => l(x, y) * r(x, y); }
        list = [a];
      }
      const [a, b] = list, put = b ? (x, y) => f(...list.map((g) => g(x, y))) : (x, y) => f(a(x, y));
      return up ? (x, y) => put(x, y) ** up(x, y) : put;
    }

    const f = sum();
    if (at < t.length) throw new Error(t[at] === ')' ? 'a ( is missing' : `I can’t read “${t[at]}” there`);
    return { f, uses, surface: uses.has('y') || uses.has('r') };
  }

  // the commas between formulas, not the ones in max(x, y)
  function apart(text) {
    const parts = [''];
    let deep = 0;
    for (const c of text) {
      deep += c === '(' ? 1 : c === ')' ? -1 : 0;
      if (c === ',' && deep <= 0) parts.push(''); else parts[parts.length - 1] += c;
    }
    return parts.map((p) => p.trim());
  }

  // the heights worth showing: all of them, unless a few shoot off as tan(x) and 1/x do
  function heights(values) {
    const v = values.filter(Number.isFinite).sort((a, b) => a - b), part = (k) => v[Math.round((v.length - 1) * k)];
    if (!v.length) throw new Error('there is nothing to draw: it has no value here');
    let lo = v[0], hi = v.at(-1);
    const a = part(0.06), b = part(0.94);
    if (hi - lo > 7 * (b - a) && b > a) { lo = Math.max(lo, a - (b - a) * 0.4); hi = Math.min(hi, b + (b - a) * 0.4); }
    if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
    return [lo, hi];
  }

  const LONG = 200, MOST = 4;
  const Plot = {
    read(input) {
      let text = input.trim().slice(0, LONG), range = null;
      text = text.replace(/^\[([^\]:]+):([^\]]+)\]\s*/, (all, a, b) => { range = [a, b].map((n) => read(n).f(0, 0)); return ''; }); // [-pi:pi], as gnuplot has it
      if (range && !(range[1] > range[0])) throw new Error('the range has to go up, like [-3:3]');
      const texts = apart(text.replace(/^["'“”]|["'“”]$/g, '')).map((p) => p.replace(/^([yz]|f\s*\(\s*x\s*(,\s*y\s*)?\))\s*=\s*/i, '')).filter(Boolean).slice(0, MOST);
      if (!texts.length) throw new Error('a formula is missing');
      let formulas = texts.map((p) => ({ text: p, ...read(p) }));
      const surface = formulas.find((g) => g.surface);
      if (surface) formulas = [surface];
      const x = range || (surface ? [-5, 5] : [-10, 10]), at = (k) => x[0] + (x[1] - x[0]) * k, values = [];
      if (surface) { for (let i = 0; i <= 80; i++) for (let j = 0; j <= 80; j++) values.push(formulas[0].f(at(i / 80), at(j / 80))); }
      else for (const { f } of formulas) for (let i = 0; i <= 2000; i++) values.push(f(at(i / 2000)));
      const [lo, hi] = heights(values);
      return { formulas, surface: !!surface, x, lo, hi };
    },
    async draw(graph) {
      const name = graph.surface ? 'surface' : 'curve', made = Dust.remake(name, { graph });
      await Dust.show(name);
      await made; // a new one of the same kind
    },
    // { text: '161', says: '161' }, or null when it isn't a sum. The angles are in degrees, as on a school calculator
    sum(input) {
      let text = input.trim().toLowerCase().replace(/\s*=$/, '').replace(/[£$€]/g, '').replace(/(\d|\))\s*x\s*(?=[\d(.])/g, '$1*').replace(/(\d)\s*%\s*of\b/g, '$1/100*');
      if (!/[a-z]/.test(text)) text = text.replace(/(\d),(?=\d{3}(?!\d))/g, '$1'); // 1,000,000
      if (text.length > LONG || !/[-+*/^×·÷√(%²³]|\b(a?(sin|cos|tan)h?|sqrt|cbrt|ln|log|exp|abs)\s*\d/.test(text) || /^[-+\s(]*[\d.]+[)\s]*$/.test(text)) return null; // words, or only a number
      if (/(^|[^\d.])0\d|\d\.\d+\.|^(\d{4}([-/.])\d\d?\3\d\d?|\d\d?([-/.])\d\d?\4\d{4})$/.test(text)) return null; // a phone number, a version, a date
      let value, turned;
      try { const { f, uses } = read(text, true); turned = uses.delete('°'); if (uses.size) return null; value = f(0, 0); } catch { return null; }
      if (turned && Math.abs(value) < 1e-14) value = 0; // sin(180)
      if (!Number.isFinite(value) || (turned && Math.abs(value) > 1e15)) return null; // 1/0, tan(90)
      const out = Number.isSafeInteger(value) ? String(value) : (Math.abs(value) < 2 ** 53 ? String(+value.toPrecision(12)) : value.toExponential(11).replace(/\.?0+e/, 'e')).replace('e+', 'e');
      return { text: out, says: `${out}${turned ? ' in degrees' : ''}` };
    },
    // "x and y from −5 to 5, z from −1 to 1"
    says({ surface, x, lo, hi }) {
      const n = (v) => (Math.abs(v) < 1e5 ? String(+v.toFixed(2)) : v.toExponential(1)).replace(/-/g, '−');
      return `${surface ? 'x and y' : 'x'} from ${n(x[0])} to ${n(x[1])}, ${surface ? 'z' : 'y'} from ${n(lo)} to ${n(hi)}`;
    },
  };

  // the box on /markart-dev/
  const host = document.getElementById('formula');
  if (host) {
    const input = host.querySelector('input'), says = document.getElementById('formula-says'), back = host.querySelector('[data-back]');
    const draw = (from) => {
      let graph = null;
      try { graph = Plot.read(input.value); } catch (e) { says.textContent = e.message; }
      input.setAttribute('aria-invalid', String(!graph));
      says.classList.toggle('is-bad', !graph);
      if (!graph) return;
      says.textContent = Dust.ok ? Plot.says(graph) : 'this browser shows the wallpaper instead of the dust, so there is nothing to draw it with';
      back.hidden = !Dust.ok;
      Plot.draw(graph);
      if (from) Dust.near(from);
    };
    host.addEventListener('submit', (e) => { e.preventDefault(); if (matchMedia('(pointer: coarse)').matches) input.blur(); draw(input); }); // the keyboard would be in the way
    host.querySelectorAll('[data-formula]').forEach((b) => b.addEventListener('click', () => { input.value = b.textContent; draw(b); }));
    back.addEventListener('click', () => { Dust.show('/markart-dev/'); back.hidden = true; says.textContent = ''; input.focus({ preventScroll: true }); });
    window.Share?.button(host.querySelector('.demo-row'), () => ({ formula: input.value }), '#formula');
    const shared = window.Share?.get('formula');
    if (shared) { input.value = shared; draw(); }
  }
  return Plot;
})();
