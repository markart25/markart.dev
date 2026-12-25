// demos/practice-text.js — chapter 06 for practice-shell.js: the tools for text, from head to awk.
//
// They are written after the GNU ones (and util-linux's rev and column): the same options, the same words when
// something is wrong, the same line at the same moment. tools/site/practice-tools.mjs types random calls of them
// here and into the real ones, and compares. Patterns are the shell's own (Pattern in practice-shell.js).
//
// practiceShell.parts: every part gets what is inside of a new shell. This one only adds programs

(window.practiceShell.parts ||= []).push((core) => {
  const { Pattern, escapes, UTF, utf, bytes, strftime, figure, outline, fraction, curly, quoted: q, ifOdd, byName, SAY, ESC, read, joined, base, listed, stirred, breathe, nap, sizeOf, can, get, walk, put, fresh, attempt, pipe, start, typed, Usage, Fail, PROGRAMS, clock, MONTHS, manual } = core, open = (path, how, io) => (path === '/dev/stdout' ? io.fds.out : path === '/dev/stderr' ? io.fds.err : core.sink(core.open(path, how === 'a'))); // to write in, from the start (w) or at the end (a)

  /* ------------------------------------------------------------------
     What they have in common
     ------------------------------------------------------------------ */
  const split = (text, end = '\n') => { const l = text.split(end); if (l[l.length - 1] === '') l.pop(); return l; }; // as lines, without the \n of the last one
  const lined = (text, end = '\n') => { const l = []; for (let i = 0; i < text.length;) { const j = text.indexOf(end, i), to = j < 0 ? text.length : j + 1; l.push(text.slice(i, to)); i = to; } return l; }; // each line with its \n
  const plain = (s) => /^[\x00-\x7f]*$/.test(s), piece = (s, a, b) => (plain(s) ? s.slice(a, b) : UTF.decode(utf(s).slice(a, b))); // from byte a to byte b
  const amount = (s) => { const m = /^(\d+)(?:(b)|(?:([kKMGTPEZY])(iB|B)?))?$/.exec(s); return m ? m[1] * (m[2] ? 512 : m[3] ? (m[4] === 'B' ? 1000 : 1024) ** (' KMGTPEZY'.indexOf(m[3].toUpperCase())) : 1) : NaN; }; // 10, 2K, 5MB
  const latest = (o, ...keys) => (o.all || []).filter(([k]) => keys.includes(k)).pop() || []; // the one of these options that came last: [its letter, its value]
  function apart(io, o, names, pairs) { // options that don't go together. The one that came first is named first
    (o.all || []).forEach(([k], i, all) => pairs.split(' ').filter((p) => p.includes(k)).forEach((p) => { const other = p.replace(k, ''); if (all.slice(0, i).some(([x]) => x === other)) stop(io, `options --${names[other]} and --${names[k]} cannot be combined`); }));
  }
  const help = (io) => `Try '${io.name} --help' for more information.\n`, no = (io, text, code = 1) => { throw new Usage(`${io.name}: ${text}\n${help(io)}`, code); }, stop = (io, text, code = 1) => { throw new Usage(`${io.name}: ${text}\n`, code); };
  const count = (io, v, what, least = 0) => { if (!/^\+?\d+$/.test(v) || +v < least) stop(io, `${what}: ${curly(v)}`); return +v; };
  const isWide = (c) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0x1f300 && c <= 0x1f64f) || (c >= 0x1f900 && c <= 0x1f9ff) || (c >= 0x20000 && c <= 0x3fffd);
  const cells = (s, from = 0) => { let w = from; for (const x of s) { const c = x.codePointAt(0); w += x === '\t' ? 8 - (w % 8) : c < 32 || c === 127 || (c > 0x2ff && /\p{Mn}/u.test(x)) ? 0 : isWide(c) ? 2 : 1; } return w - from; }; // how many columns it takes on the screen
  const lost = (f, why) => `${ifOdd(f)}: ${why}`;

  /* ------------------------------------------------------------------
     head, tail and wc
     ------------------------------------------------------------------ */
  const LINES = { lines: 'n', bytes: 'c', quiet: 'q', silent: 'q', verbose: 'v', 'zero-terminated': 'z' };
  function titles(io, o, rest) { // ==> name <==, with more than one file
    const on = { q: false, v: true }[latest(o, 'q', 'v')[0]] ?? rest.length > 1;
    let any = false;
    return (f) => { if (on) { io.line(`${any ? '\n' : ''}==> ${f === '-' ? "'standard input'" : ifOdd(f)} <==`); any = true; } };
  }
  const unread = (io, title) => (f, why) => { if (why === SAY.EISDIR) { title(f); io.err(`error reading ${q(f)}: ${why}`); } else io.err(`cannot open ${q(f)} for reading: ${why}`); };
  const howMany = (io, o) => { const [k = 'n', v = '10'] = latest(o, 'n', 'c'), [, sign, x] = v.match(/^([-+]?)([^]*)$/), n = amount(x); if (Number.isNaN(n)) stop(io, `invalid number of ${k === 'c' ? 'bytes' : 'lines'}: ${curly(v)}`); return [k, sign, n]; };
  async function head(io, args) {
    if (/^-\d+[qv]*$/.test(args[0] || '')) args.splice(0, 1, `-n${args[0].match(/\d+/)[0]}`, ...(args[0].match(/[qv]/g) || []).map((x) => `-${x}`)); // -5, as it was once written
    const [o, rest] = io.opts('n:c:qvz', LINES), [k, sign, n] = howMany(io, o), title = titles(io, o, rest);
    for await (const [f, text] of io.texts(rest, unread(io, title))) {
      title(f);
      if (k === 'c') io.out(piece(text, 0, sign === '-' ? Math.max(0, bytes(text) - n) : n)); else { const l = lined(text, o.z ? '\0' : '\n'); io.out(l.slice(0, sign === '-' ? Math.max(0, l.length - n) : n).join('')); }
    }
  }
  async function tail(io, args) {
    const old = /^-\d+f?$/.test(args[0] || '') && args[0];
    if (old) { if (args.length > 2) stop(io, `option used in invalid context -- ${old[1]}`); args.splice(0, 1, `-n${old.match(/\d+/)[0]}`, ...(/f/.test(old) ? ['-f'] : [])); }
    const [o, rest] = io.opts('n:c:fFqvzs:α:β:', { ...LINES, follow: 'f', retry: '', 'sleep-interval': 's', pid: 'α', 'max-unchanged-stats': 'β', debug: '' }), [k, sign, n] = howMany(io, o), title = titles(io, o, rest), follows = o.f || o.F;
    if (!n && sign !== '+' && !follows) return 0;
    for await (const [f, text] of io.texts(rest, unread(io, title))) {
      title(f);
      if (k === 'c') { const size = bytes(text); io.out(sign === '+' ? piece(text, Math.max(0, n - 1), size) : piece(text, Math.max(0, size - n), size)); } else { const l = lined(text, o.z ? '\0' : '\n'); io.out((sign === '+' ? l.slice(Math.max(0, n - 1)) : n ? l.slice(-n) : []).join('')); }
    }
    if (!follows) return io.code;
    // it goes on with what is added to them, until Ctrl+C. In a pipe it would never get to the other end
    const on = io.fds.out.text == null ? rest.filter((f) => f !== '-').flatMap((f) => { try { const x = get(f); return [{ f, x, had: (x.data || '').length }]; } catch { return []; } }) : [];
    for (let last = on[on.length - 1]; on.length;) {
      stirred();
      await nap(Math.max(50, Math.min(200, 1000 * (o.s ?? 1) || 200)));
      for (const w of on) {
        const { data = '' } = w.x;
        if (data.length < w.had) { io.fds.err.write(`tail: ${w.f}: file truncated\n`); w.had = 0; }
        if (data.length === w.had) continue;
        if (last !== w) title(w.f);
        io.out(data.slice(w.had));
        w.had = data.length;
        last = w;
      }
      if (o.α && !core.procs.has(+o.α)) break;
    }
    return io.code;
  }
  async function wc(io) {
    const [o, rest] = io.opts('lwcmLt:α:', { lines: 'l', words: 'w', bytes: 'c', chars: 'm', 'max-line-length': 'L', total: 't', 'files0-from': 'α', debug: '' }), want = [o.l, o.w, o.m, o.c, o.L], some = want.some(Boolean) ? want : [true, true, false, true, false];
    if (o.α != null) { if (rest.length) no(io, `extra operand ${curly(rest[0])}\nfile operands cannot be combined with --files0-from`); try { rest.push(...split(o.α === '-' ? await io.stdin() : read(o.α), '\0')); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `cannot open ${q(o.α)} for reading: ${e.message}`); } }
    // the columns are as wide as the size of all files together, or 7 when that can't be known
    const kinds = rest.map((f) => { try { const n = f === '-' ? null : get(f); return n?.type === '-' ? sizeOf(n) : f === '-' && io.fds.in.size != null ? io.fds.in.size : -1; } catch { return 0; } }), sum = kinds.reduce((a, b) => a + Math.max(0, b), 0);
    const w = o.t === 'only' || (rest.length < 2 && some.filter(Boolean).length === 1) ? 1 : Math.max(String(rest.length ? sum : io.fds.in.size ?? 0).length, kinds.includes(-1) || (!rest.length && io.fds.in.size == null) ? 7 : 1), all = [0, 0, 0, 0, 0];
    const show = (c, f) => io.line(`${c.filter((_, i) => some[i]).map((x) => String(x).padStart(w)).join(' ')}${f ? ` ${f}` : ''}`);
    let files = 0;
    const add = (c, f) => { files++; c.forEach((x, i) => { all[i] = i === 4 ? Math.max(all[i], x) : all[i] + x; }); if (o.t !== 'only') show(c, !rest.length ? '' : f.includes('\n') ? ifOdd(f) : f); };
    for await (const [f, text] of io.texts(rest, (f, why) => { if (why === SAY.EISDIR) add([0, 0, 0, 0, 0], f); else files++; io.err(lost(f, why)); })) {
      const n = f === '-' ? null : get(f);
      add([text.split('\n').length - 1, (text.match(/[^\s]+/g) || []).length, some[2] ? [...text].length : 0, n ? sizeOf(n) || bytes(text) : io.fds.in.size ?? bytes(text), some[4] ? split(text).reduce((m, l) => Math.max(m, cells(l)), 0) : 0], f);
    }
    if (o.t === 'always' || o.t === 'only' || (files > 1 && o.t !== 'never')) show(all, o.t === 'only' ? '' : 'total');
  }

  /* ------------------------------------------------------------------
     grep
     ------------------------------------------------------------------ */
  function perl(src, i) { // -P. JavaScript's patterns are Perl's, but for a few things
    let s = src, cut = false;
    if (/^\(\?i\)/.test(s)) { i = true; s = s.slice(4); }
    const at = s.search(/\\K/); // what is in front of \K has to be there and is left out
    if (at >= 0) { s = `(${s.slice(0, at)})(?:${s.slice(at + 2)})`; cut = true; }
    s = s.replace(/\\([hAzZ])/g, (all, c) => ({ h: '[ \\t]', A: '^', z: '$', Z: '$' })[c]).replace(/([*+?}])\+/g, '$1').replace(/\[:(\w+):\]/g, (all, c) => ({ alpha: 'a-zA-Z', digit: '0-9', alnum: 'a-zA-Z0-9', upper: 'A-Z', lower: 'a-z', space: '\\s', blank: ' \\t', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f' })[c] || all);
    const deep = s.replace(/\\[^1-9]|\[[^\]]*\]/g, '');
    if ((deep.match(/\\[1-9]/g) || []).some((x) => x[1] > (deep.match(/\((?!\?)|\(\?<(?![=!])/g) || []).length)) throw new Usage('reference to non-existent subpattern\n', 2);
    let re;
    try { re = new RegExp(s, `gu${i ? 'i' : ''}`); } catch { try { re = new RegExp(s, `g${i ? 'i' : ''}`); } catch { const deep = s.replace(/\\[^]|\[[^\]]*\]/g, ''); throw new Usage(`${/(^|[^\\])(\\\\)*\\$/.test(s) ? '\\ at end of pattern' : (deep.match(/\(/g) || []).length > (deep.match(/\)/g) || []).length ? 'missing closing parenthesis' : /\[[^\]]*$/.test(s) ? 'missing terminating ] for character class' : /(^|[|^]|\(\?:)[*+?]/.test(s) ? 'quantifier does not follow a repeatable item' : 'this pattern is not one this practice shell can read'}\n`, 2); } }
    return { exec(l, from) { re.lastIndex = from; const m = re.exec(l); if (m) { m.end = m.index + m[0].length; if (cut) m.index += m[1].length; } return m; } };
  }
  const glob = (g) => new RegExp(`^${g.replace(/[.+^${}()|\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.')}$`);
  async function grep(io, args) {
    const [o, rest] = io.opts('ivcnworRlLEFGPhHe:f:qsxabzZTIyUd:D:m:A:B:C:0123456789α:β:γ:δ:ε::ζ:η:θ:ικ', { 'ignore-case': 'i', 'invert-match': 'v', count: 'c', 'line-number': 'n', 'word-regexp': 'w', 'line-regexp': 'x', 'only-matching': 'o', recursive: 'r', 'dereference-recursive': 'R', 'files-with-matches': 'l', 'files-without-match': 'L', 'extended-regexp': 'E', 'fixed-strings': 'F', 'basic-regexp': 'G', 'perl-regexp': 'P', regexp: 'e', file: 'f', quiet: 'q', silent: 'q', 'no-messages': 's', 'max-count': 'm', 'byte-offset': 'b', 'null-data': 'z', null: 'Z', text: 'a', 'initial-tab': 'T', 'after-context': 'A', 'before-context': 'B', context: 'C', 'no-filename': 'h', 'with-filename': 'H', include: 'α', exclude: 'β', 'exclude-dir': 'γ', 'binary-files': 'δ', color: 'ε', colour: 'ε', 'line-buffered': '', label: 'ζ', 'exclude-from': 'η', 'group-separator': 'θ', 'no-group-separator': 'ι', 'no-ignore-case': 'κ', directories: 'd', devices: 'D', binary: 'U' });
    const given = [], digits = (o.all || []).reduce((s, [k], i, a) => (/\d/.test(k) ? (i && /\d/.test(a[i - 1][0]) ? s : '') + k : s), ''), ways = (v, what, list) => { const hit = list.filter((w) => w.startsWith(v)); if (hit.length !== 1) throw new Usage(`grep: ${hit.length ? 'ambiguous' : 'invalid'} argument ${curly(v)} for ${curly(what)}\nValid arguments are:\n${list.map((w) => `  - ${curly(w)}\n`).join('')}Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n`, 1); return hit[0]; };
    if (digits) o.C = digits; // grep -2
    for (const [k, v] of o.all || []) if (k === 'e') given.push(...v.split('\n')); else if (k === 'f') { try { given.push(...(v === '-' ? split(await io.stdin()) : split(read(v)))); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${v}: ${e.message}`, 2); } }
    if (o.e == null && o.f == null) { if (!rest.length) throw new Usage("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n", 2); given.push(...rest.shift().split('\n')); }
    if (new Set((o.all || []).map(([k]) => k).filter((k) => /[EFGP]/.test(k))).size > 1) stop(io, 'conflicting matchers specified', 2);
    const kind = io.name === 'egrep' ? 'E' : io.name === 'fgrep' ? 'F' : latest(o, 'E', 'F', 'G', 'P')[0] || 'G', warn = (text) => io.fds.err.write(`grep: warning: ${text}\n`), i = latest(o, 'i', 'y', 'κ')[0] !== 'κ' && (o.i || o.y), end = o.z ? '\0' : '\n';
    if (io.name !== 'grep') io.fds.err.write(`${io.name}: warning: ${io.name} is obsolescent; using grep -${kind}\n`);
    for (const k of ['A', 'B', 'C']) if (o[k] != null && !/^\d+$/.test(o[k])) stop(io, `${o[k]}: invalid context length argument`, 2);
    if (o.m != null && !/^-?\d+$/.test(o.m)) stop(io, 'invalid max count', 2);
    if (o.δ != null && !/^(binary|text|without-match)$/.test(o.δ)) stop(io, 'unknown binary-files type', 2);
    const how = latest(o, 'I', 'a', 'δ', 'U'), odd = how[0] === 'I' || how[1] === 'without-match' ? 'skip' : how[0] === 'a' || how[1] === 'text' ? 'text' : '', into = o.d == null ? '' : ways(o.d, '--directories', ['read', 'recurse', 'skip']);
    if (o.D != null && !/^(read|skip)$/.test(o.D)) stop(io, 'unknown devices method', 2);
    let res;
    try { res = given.map((w) => (kind === 'P' ? perl(o.x ? `^(?:${w})$` : o.w ? `\\b(?:${w})\\b` : w, i) : new Pattern(w, { more: kind === 'E', as: kind === 'F', i, whole: o.x ? 'line' : o.w ? 'word' : '', warn }))); } catch (e) { if (e instanceof Usage) e.message = `grep: ${e.message}`; throw e; }
    const find = (l, from) => { let best = null; for (const re of res) { const m = re.exec(l, from); if (m && (!best || m.index < best.index || (m.index === best.index && m.end > best.end))) best = m; } return best; };
    function* spots(l) { for (let at = 0; at <= l.length;) { const m = find(l, at); if (!m) return; if (m.end > m.index) yield [m.index, m.end]; at = Math.max(m.end, m.index + (m.end > m.index ? 0 : 1)); } }
    const deep = o.r || o.R || into === 'recurse', tone1 = (o.ε === true ? '' : o.ε), coloured = /^(always|yes|force)$/.test(tone1) || (io.tty && !/^(never|no|none)$/.test(tone1 || '')), ink = { ms: '01;31', mc: '01;31', sl: '', cx: '', fn: '35', ln: '32', bn: '32', se: '36' };
    if (coloured) { // the user's own, as in GREP_COLORS='mt=01;32'
      const old = core.sh.vars.get('GREP_COLOR');
      if (old) { warn(`GREP_COLOR='${old}' is deprecated; use GREP_COLORS='mt=${old}'`); ink.ms = ink.mc = old; }
      for (const p of (core.sh.vars.get('GREP_COLORS') || '').split(':')) { const [, name, v] = /^(\w*)(?:=([\d;]*))?$/.exec(p) || []; if (name == null) break; if (/^(rv|ne)$/.test(name)) ink[name] = v == null; else if (v != null && name === 'mt') ink.ms = ink.mc = v; else if (v != null && ink[name] != null) ink[name] = v; }
    }
    const pen = (c) => `\x1b[${c}m${ink.ne ? '' : '\x1b[K'}`, tone = (c, s) => (coloured && c && s !== '' ? pen(c) + s + pen('') : s);
    const [only, not, notIn] = ['α', 'β', 'γ'].map((k) => (o.all || []).filter(([x]) => x === k).map(([, v]) => glob(v.replace(/\/$/, ''))));
    for (const [k, v] of o.all || []) if (k === 'η') { try { not.push(...split(read(v)).filter((l) => l && l[0] !== '#').map(glob)); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${v}: ${e.message}`, 2); } }
    let ill = false, any = false;
    const complain = (f, why) => { ill = true; if (!o.s) io.err(`${f}: ${why}`); };
    const wanted = (name) => (!only.length || only.some((g) => g.test(name))) && !not.some((g) => g.test(name));
    function* under(f, n, top, ways1 = []) {
      if (n.type === 'l' && o.R) { try { n = get(f); } catch (e) { complain(f, e.message); return; } }
      if (n.type !== 'd') { if ((top || (n.type !== 'l' && n.type !== 'c')) && wanted(base(f))) yield [f, n]; return; }
      if (notIn.some((g) => g.test(base(f.replace(/(.)\/+$/, '$1'))))) return;
      if (ways1.includes(n)) { io.fds.err.write(`grep: ${f}: warning: recursive directory loop\n`); return; }
      let kids; try { kids = listed(n); } catch (e) { complain(f, e.message); return; }
      for (const [k, x] of kids) yield* under(f === '.' && !rest.length ? k : joined(f, k), x, false, [...ways1, n]);
    }
    function* files() {
      for (const f of rest.length ? rest : [deep ? '.' : '-']) {
        if (f === '-') { yield ['-', null]; continue; }
        let n; try { n = get(f); } catch (e) { if (!(e instanceof Fail)) throw e; complain(f, e.message); continue; }
        if (n.type === 'd' && !deep) { if (into !== 'skip') { complain(f, SAY.EISDIR); yield [f, n, true]; } continue; }
        if (n.type === 'c' && o.D === 'skip') continue;
        yield* under(f, n, true);
      }
    }
    const label = { h: false, H: true }[latest(o, 'h', 'H')[0]] ?? (rest.length > 1 || (deep && (!rest.length || core.at(rest[0])?.type === 'd'))), most = o.m == null || +o.m < 0 ? Infinity : +o.m, before = +(o.B ?? o.C ?? 0), after = +(o.A ?? o.C ?? 0), around = o.A != null || o.B != null || o.C != null, list = o.q ? '' : latest(o, 'l', 'L')[0];
    let shown = false; // whether there was a line already, for the -- between two places
    for (const [f, n, dir] of files()) { // dir: a directory, so nothing to look through. -c and -L still name it
      if (n && !dir && !can(n, 4)) { complain(f, SAY.EACCES); continue; }
      const text = dir ? '' : n ? read(f) : await io.stdin(), lines = split(text, end), name = n ? f : o.ζ ?? '(standard input)', seen1 = o.z ? text.replace(/\0/g, '') : text, nul = odd !== 'text' && /[\0\x01\ufffd]/.test(seen1), raw = nul || (odd !== 'text' && /[\udc80-\udcff]/u.test(seen1)); // raw: not a text, so no line of it is shown
      let hits = 0, printed = -1, until = -1, offset = 0, wide = o.T ? (n?.type === '-' ? String(sizeOf(n) + (o.n ? 1 : 0)).length : 19) : 0;
      const head = (k, sep, at) => (label ? tone(ink.fn, name) + (o.Z ? '\0' : tone(ink.se, sep)) : '') + [o.n && k + 1, o.b && at].map((v, i) => (Number.isInteger(v) ? tone(i ? ink.bn : ink.ln, String(v).padStart(wide)) + tone(ink.se, sep) : '')).join('') + (o.T && lines[k] && (label || o.n || o.b) ? '\t' : '');
      const offsets = o.b ? lines.map((l) => { const at = offset; offset += bytes(l) + 1; return at; }) : [];
      const show = (k, sep) => { let l = lines[k]; const chosen = sep === ':', line = chosen !== !!(o.v && ink.rv) ? ink.sl : ink.cx, hit = chosen ? ink.ms : ink.mc; if (coloured) { let at = 0, s = ''; if (chosen !== !!o.v && hit) for (const [a, b] of spots(l)) { s += (line && pen(line)) + l.slice(at, a) + tone(hit, l.slice(a, b)); at = b; } l = s + tone(line, l.slice(at)); } io.out(head(k, sep, offsets[k]) + l + end); printed = k; shown = true; };
      for (const [k, l] of most && !(nul && odd === 'skip') ? lines.entries() : []) {
        if (k % 2000 === 1999) await breathe();
        const yes = hits < most && !!find(l, 0) !== !!o.v;
        if (!yes) { if (k <= until && !o.o) show(k, '-'); else if (hits >= most) break; continue; }
        any = true;
        hits++;
        if (o.q) return 0;
        if (list) break;
        if (o.c) continue;
        if (raw) { if (odd !== 'skip') io.fds.err.write(`grep: ${name}: binary file matches\n`); break; }
        if (around && shown && (printed < 0 || k - before > printed + 1)) { if (!o.ι) io.line(tone(ink.se, o.θ ?? '--')); }
        if (o.o) { if (!o.v) for (const [a, b] of spots(l)) { io.out(head(k, ':', offsets[k] + bytes(l.slice(0, a))) + tone(ink.ms, l.slice(a, b)) + end); } printed = k; shown = true; until = k + after; continue; }
        for (let j = Math.max(printed + 1, k - before); j < k; j++) show(j, '-');
        show(k, ':');
        until = k + after;
      }
      if (list) { if (list === 'l' ? hits : !hits) io.out(tone(ink.fn, name) + (o.Z ? '\0' : '\n')); } else if (o.c && !o.q) io.line((label ? tone(ink.fn, name) + (o.Z ? '\0' : tone(ink.se, ':')) : '') + hits);
    }
    return ill ? 2 : any ? 0 : 1;
  }

  /* ------------------------------------------------------------------
     cut, paste, join, comm and column
     ------------------------------------------------------------------ */
  function places(io, text, field) { // 1,3-5,7- as [from, to], one after the other
    const zero = field ? 'fields are numbered from 1' : 'byte/character positions are numbered from 1', bad = text.search(/[^\d,\- \t]/), l = [];
    if (bad >= 0) no(io, `invalid ${field ? 'field value' : 'byte or character position'} ${curly(text.slice(bad))}`);
    for (const p of text.split(/[, \t]/)) {
      const [, a, dash, b] = /^(\d*)(-?)(\d*)/.exec(p);
      if (p !== a + dash + b) no(io, `invalid ${field ? 'field' : 'byte or character'} range`);
      if ((a && !+a) || (!dash && !a)) no(io, zero);
      if (dash && !a && !b) no(io, 'invalid range with no endpoint: -');
      if (b && +b < +(a || 1)) no(io, 'invalid decreasing range');
      l.push([+(a || 1), dash ? +(b || Infinity) : +a]);
    }
    return l.sort((x, y) => x[0] - y[0]).reduce((to, r) => { const last = to[to.length - 1]; if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]); else to.push(r); return to; }, []);
  }
  async function cut(io) {
    const [o, rest] = io.opts('b:c:f:F:d:O:nswzα', { bytes: 'b', characters: 'c', fields: 'f', delimiter: 'd', 'output-delimiter': 'O', 'only-delimited': 's', 'zero-terminated': 'z', complement: 'α', 'no-partial': 'n', 'whitespace-delimited': 'w' });
    if (o.F != null) { o.f = o.F; o.w = true; o.O ??= ' '; }
    const how = ['b', 'c', 'f'].filter((k) => o[k] != null), [by] = how;
    if (!by) no(io, 'you must specify a list of bytes, characters, or fields');
    if (how.length > 1 || o.all.filter(([k]) => k === by).length > 1) no(io, 'only one list may be specified');
    if (o.d != null && [...o.d].length > 1) no(io, 'the delimiter must be a single character');
    if (by !== 'f') { if (o.d != null || o.w) no(io, 'an input delimiter may be specified only when operating on fields'); if (o.s) no(io, 'suppressing non-delimited lines makes sense\n\tonly when operating on fields'); }
    let want = places(io, o[by], by === 'f');
    if (o.α) { let at = 1; const l = []; for (const [a, b] of want) { if (a > at) l.push([at, a - 1]); at = b + 1; } if (at < Infinity) l.push([at, Infinity]); want = l; }
    const end = o.z ? '\0' : '\n', d = o.d === '' ? '\0' : o.d ?? '\t', to = o.O ?? (by === 'f' ? (o.w ? '\t' : d) : ''), pick = (l) => want.flatMap(([a, b]) => l.slice(a - 1, b));
    for await (const [, text] of io.texts(rest)) {
      if (by === 'f' && d === '\n' && !o.w) { io.out(pick(split(text)).map((x) => x + end).join('')); continue; }
      let out = '';
      for (const l of split(text, end)) {
        if (by === 'f') { const f = o.w ? l.split(/[ \t]+/) : l.split(d); if (f.length > 1) out += pick(f).join(to) + end; else if (!o.s) out += l + end; } else if (by === 'c') { const c = [...l]; out += want.map(([a, b]) => c.slice(a - 1, b).join('')).filter((x) => x || !to).join(to) + end; } else out += want.map(([a, b]) => piece(l, a - 1, b)).filter((x) => x || !to).join(to) + end;
      }
      io.out(out);
    }
  }
  async function paste(io) {
    const [o, rest] = io.opts('d:sz', { delimiters: 'd', serial: 's', 'zero-terminated': 'z' }), end = o.z ? '\0' : '\n', d = [];
    for (const m of (o.d ?? '\t').matchAll(/\\([^]?)|[^]/gu)) { if (m[1] === '') stop(io, `delimiter list ends with an unescaped backslash: ${o.d}`); d.push(m[1] == null ? m[0] : m[1] === '0' ? '' : ESC[m[1]] && !/[aeE]/.test(m[1]) ? ESC[m[1]] : m[1]); }
    if (!d.length) d.push('');
    const texts = new Map(), list = [];
    for (const f of rest.length ? rest : ['-']) { // - more than once: they take turns with its lines
      if (f !== '-' || !texts.has('-')) { let t; try { t = f === '-' ? await io.stdin() : read(f); } catch (e) { if (!(e instanceof Fail)) throw e; if (!o.s) stop(io, lost(f, e.message)); io.err(lost(f, e.message)); continue; } texts.set(f, split(t, end)); if (f !== '-') { list.push({ l: texts.get(f), n: 0 }); continue; } list.push(texts.on = { l: texts.get('-'), n: 0 }); } else list.push(texts.on);
    }
    if (o.s) { for (const x of list) io.out(x.l.splice(0).map((l, i, a) => l + (i < a.length - 1 ? d[i % d.length] : '')).join('') + end); return; }
    for (;;) {
      const row = list.map((x) => (x.n < x.l.length ? x.l[x.n++] : null));
      if (row.every((x) => x == null)) return;
      io.out(row.map((x, i) => (x ?? '') + (i < row.length - 1 ? d[i % d.length] : '')).join('') + end);
    }
  }
  const twoOf = (io, rest) => { io.need(rest); if (rest.length < 2) no(io, `missing operand after ${curly(rest[0])}`); if (rest.length > 2) no(io, `extra operand ${curly(rest[2])}`); };
  const textOf = async (io, f) => { try { return f === '-' ? await io.stdin() : read(f); } catch (e) { if (!(e instanceof Fail)) throw e; return stop(io, e.message === SAY.EISDIR && io.name !== 'comm' ? `read error: ${e.message}` : lost(f, e.message)); } };
  async function comm(io) {
    const [o, rest] = io.opts('123zαβγ:δ', { 'zero-terminated': 'z', 'check-order': 'α', 'nocheck-order': 'β', 'output-delimiter': 'γ', total: 'δ' });
    const sure = latest(o, 'α', 'β')[0];
    twoOf(io, rest);
    const end = o.z ? '\0' : '\n', d = o.γ === '' ? '\0' : o.γ ?? '\t', [a, b] = [split(await textOf(io, rest[0]), end), split(await textOf(io, rest[1]), end)], cmp = order(), told = [false, false], n = [0, 0, 0], at = [0, 0];
    let odd = false;
    const step = (k) => { // on to the next line of one of them, which has to come after the one before
      const l = [a, b][k], i = ++at[k];
      if (sure !== 'β' && (sure === 'α' || odd) && i < l.length && !told[k] && cmp(l[i - 1], l[i]) > 0) { told[k] = true; io.err(`file ${k + 1} is not in sorted order`); if (sure === 'α') throw new Usage('', 1); }
    };
    const put1 = (k, l) => { n[k]++; if (o[k + 1]) return; io.out((k > 0 && !o[1] ? d : '') + (k > 1 && !o[2] ? d : '') + l + end); };
    while (at[0] < a.length || at[1] < b.length) {
      const x = a[at[0]], y = b[at[1]], c = x == null ? 1 : y == null ? -1 : cmp(x, y);
      if (c) odd = true;
      put1(c < 0 ? 0 : c > 0 ? 1 : 2, c > 0 ? y : x);
      if (c <= 0) step(0);
      if (c >= 0) step(1);
    }
    if (o.δ) io.out(`${n.join(d)}${d}total${end}`);
    if (told.some(Boolean)) { io.err('input is not in sorted order'); return 1; }
    return 0;
  }
  async function join(io) {
    const [o, rest] = io.opts('a:e:ij:o:t:v:1:2:zαβγ', { 'ignore-case': 'i', header: 'γ', 'check-order': 'α', 'nocheck-order': 'β', 'zero-terminated': 'z' }), end = o.z ? '\0' : '\n';
    twoOf(io, rest);
    const field = (v) => { if (v == null) return 0; if (!/^\d+$/.test(v) || !+v) stop(io, `invalid field number: ${curly(v)}`); return v - 1; };
    for (const [k, v] of o.all || []) if (/[av]/.test(k) && !/^[12]$/.test(v)) stop(io, `invalid file number: ${curly(v)}`);
    const key = [field(o[1] ?? o.j), field(o[2] ?? o.j)], alone = (n) => (o.all || []).some(([k, v]) => /[av]/.test(k) && +v === n), only = o.v != null, sure = latest(o, 'α', 'β')[0], sep = o.t === '\\0' ? '\0' : o.t;
    if (sep?.length > 1) stop(io, `multi-character tab ${curly(o.t)}`);
    const cutUp = (l) => (sep === '' ? [l] : sep != null ? l.split(sep) : l.replace(/^[ \t]+/, '').split(/[ \t]+/)), files = [];
    for (const f of rest) files.push(split(await textOf(io, f), end).map(cutUp));
    const cmp = order(), fold1 = (s) => (o.i ? s.toLowerCase() : s), id = (k, l) => fold1(l[key[k]] ?? ''), to = sep || ' ', at = [0, 0], told = [false, false], empty = o.e ?? '';
    const auto = o.o === 'auto', format = o.o != null && !auto ? o.o.split(/[, ]/).map((x) => { const m = /^(0|[12]\.(\d+))$/.exec(x); if (!m) stop(io, /^[12]/.test(x) ? `invalid field specifier: ${curly(x)}` : `invalid file number in field spec: ${curly(x)}`); return x === '0' ? null : [x[0] - 1, x.slice(2) - 1]; }) : null, wide = files.map((l) => l[0]?.length || 0);
    const show = (x, y) => {
      const k = x ? id0(0, x) : id0(1, y), others = (l, n) => { const all = l ? l.filter((_, i) => i !== key[n]) : []; if (auto) { const m = wide[n] - (key[n] < wide[n]); while (all.length < m) all.push(''); all.length = m; } return all; };
      io.out((format ? format.map((f) => (f ? [x, y][f[0]]?.[f[1]] : k) || empty) : [k, ...others(x, 0).map((v) => v || empty), ...(x && y || auto ? others(y, 1) : y ? others(y, 1) : []).map((v) => v || empty)]).join(to) + end);
    };
    const id0 = (n, l) => l[key[n]] || empty;
    const step = (n) => { const l = files[n], i = ++at[n]; if (sure !== 'β' && i < l.length && !told[n] && (sure === 'α' || odd) && i > (o.γ ? 1 : 0) && cmp(id(n, l[i - 1]), id(n, l[i])) > 0) { told[n] = true; io.err(`${rest[n]}:${i + 1}: is not sorted: ${lines[n](i)}`); if (sure === 'α') throw new Usage('', 1); } };
    const lines = files.map((l, n) => (i) => texts[n][i]), texts = [];
    for (const [n, f] of rest.entries()) texts[n] = f === '-' ? files[n].map((x) => x.join(to)) : split(read(f), end);
    let odd = false;
    if (o.γ && (files[0].length || files[1].length)) { show(files[0][0], files[1][0]); at[0] = at[1] = 1; }
    while (at[0] < files[0].length && at[1] < files[1].length) {
      const x = files[0][at[0]], y = files[1][at[1]], c = cmp(id(0, x), id(1, y));
      if (c < 0) { if (alone(1)) show(x, null); step(0); odd = true; continue; }
      if (c > 0) { if (alone(2)) show(null, y); step(1); odd = true; continue; }
      const from = [...at];
      do step(0); while (at[0] < files[0].length && !cmp(id(0, files[0][at[0]]), id(1, y)));
      do step(1); while (at[1] < files[1].length && !cmp(id(0, x), id(1, files[1][at[1]])));
      if (!only) for (let i = from[0]; i < at[0]; i++) for (let j = from[1]; j < at[1]; j++) show(files[0][i], files[1][j]);
    }
    for (const n of [0, 1]) for (; at[n] < files[n].length; step(n)) { odd = true; if (alone(n + 1)) show(n ? null : files[0][at[0]], n ? files[1][at[1]] : null); }
    if (told.some(Boolean)) { io.err('input is not in sorted order'); return 1; }
    return 0;
  }
  const INKS = { black: 30, blink: 5, blue: 34, bold: 1, brown: 33, cyan: 36, darkgray: '1;30', gray: 37, green: 32, halfbright: 2, lightblue: '1;34', lightcyan: '1;36', lightgray: 37, lightgreen: '1;32', lightmagenta: '1;35', lightred: '1;31', magenta: 35, red: 31, reset: 0, reverse: 7, yellow: '1;33' };
  async function column(io) {
    const [o, rest] = io.opts('tn:O:N:l:dH:R:T:LJc:o:s:xS:emC:E:W:Kr:i:p:hVα::β:γ:', { table: 't', 'table-name': 'n', 'table-order': 'O', 'table-columns': 'N', 'table-column': 'C', 'table-columns-limit': 'l', 'table-noheadings': 'd', 'table-noextreme': 'E', 'table-hide': 'H', 'table-right': 'R', 'table-truncate': 'T', 'table-wrap': 'W', 'wrap-separator': 'β', 'table-header-as-columns': 'K', 'table-header-repeat': 'e', 'table-maxout': 'm', 'table-colorscheme': 'γ', 'table-empty-lines': 'L', 'keep-empty-lines': 'L', tree: 'r', 'tree-id': 'i', 'tree-parent': 'p', json: 'J', columns: 'c', 'output-width': 'c', 'output-separator': 'o', 'input-separator': 's', separator: 's', fillrows: 'x', 'use-spaces': 'S', color: 'α', help: 'h', version: 'V' }), rows = [];
    if (o.h) throw new Usage(core.manual('column'), 0);
    if (o.V) return io.run(['column', '--version']);
    const count = (v, what) => (/^\+?\d+$/.test(v) ? +v : stop(io, `invalid ${what} argument: '${v}'${/^-\d+$/.test(v) ? ': Numerical result out of range' : ''}`));
    const wide = (o.c == null ? (io.tty ? core.width() : +core.sh.vars.get('COLUMNS') || 80) : o.c === 'unlimited' ? 0 : count(o.c, 'columns')) || Infinity, most = o.l == null ? Infinity : count(o.l, 'columns limit') || stop(io, 'columns limit must be greater than zero'), spaces = o.S == null ? null : count(o.S, 'spaces');
    apart(io, o, { J: 'json', x: 'fillrows', t: 'table', C: 'table-column', N: 'table-columns', K: 'table-header-as-columns' }, 'Jx tx CN KN KC');
    if (o.r != null && (o.i == null || o.p == null)) stop(io, 'options --tree-id and --tree-parent are required for tree formatting');
    const asTable = o.t || o.J || o.K || o.r != null;
    if (!asTable && [...'NOHRTnCEW'].some((k) => o[k] != null)) stop(io, 'option --table required for all --table-*');
    for await (const [, text] of io.texts(rest, (f, why) => { if (why === SAY.EISDIR) stop(io, `read failed: ${why}`); io.err(`${f}: ${why}`); })) for (const l of split(text.replace(/[\udc80-\udcff]/g, (c) => `\\x${(c.charCodeAt(0) & 255).toString(16)}`))) if (/\S/.test(l)) rows.push(l.split('\0')[0]); else if (o.L) rows.push('');
    if (!rows.length) return io.code;
    const long = (l) => cells(l.replace(/\t/g, '')); // a tab inside a line counts for nothing
    if (!asTable) { // a list, in as many columns as there's room for
      const top = Math.max(...rows.map(long)), w = spaces == null ? (Math.floor(top / 8) + 1) * 8 : top + spaces, n = Math.min(rows.length, Math.max(1, Math.floor((wide + (spaces || 0)) / w))), deep = Math.ceil(rows.length / n);
      if (top >= wide || wide === Infinity) { rows.forEach((l) => io.line(l)); return io.code; }
      for (let r = 0; r < deep; r++) { const row = o.x ? rows.slice(r * n, r * n + n) : rows.filter((_, i) => i % deep === r); io.line(row.map((l, i) => (i === row.length - 1 ? l : l + (spaces == null ? '\t'.repeat(Math.ceil((w - long(l)) / 8)) : ' '.repeat(w - long(l))))).join('')); }
      return io.code;
    }
    const sep = o.s != null ? new RegExp(`[${o.s.replace(/[\\\]^-]/g, '\\$&')}]`) : null;
    const cutUp = (l) => { if (!sep) { const t = l.replace(/^[ \t]+|[ \t]+$/g, ''); if (!t) return []; const f = t.split(/[ \t]+/); if (f.length > most) { const m = t.match(new RegExp(`^((?:\\S+[ \\t]+){${most - 1}})(.*)$`)); return [...m[1].trim().split(/[ \t]+/), m[2]].filter((x, i) => i || x); } return f; } const f = l.split(sep); return f.length > most ? [...f.slice(0, most - 1), l.split(sep).slice(most - 1).join(o.s[0])] : f; };
    const table = rows.map(cutUp), first = o.K ? table.shift() : [], given = (o.all || []).filter(([k]) => k === 'C').map(([, v]) => Object.fromEntries(v.split(',').map((p) => { const at = p.indexOf('='); return at < 0 ? [p, true] : [p.slice(0, at), p.slice(at + 1)]; })));
    const names = o.C != null ? given.map((c) => (typeof c.name === 'string' ? c.name : '')) : o.N?.split(',') || first, n = Math.max(names.length, 0, ...table.map((r) => r.length)), all = Array.from({ length: n }, (_, i) => i);
    if (!table.length) return io.code;
    const at = (list, order) => (list || '').split(',').filter(Boolean).flatMap((x) => {
      if (x === '-') return names.length ? all.slice(names.length) : [];
      const i = names.indexOf(x), span = !order && /^(\d+)-(\d+)$/.exec(x), last = all.filter((k) => !hidden.has(k)).pop();
      return i >= 0 ? [i] : x === '0' && !order ? all : x === '-1' ? [last ?? n - 1] : span ? all.slice(Math.max(0, span[1] - 1), +span[2]) : /^\d+$/.test(x) && +x && +x <= n ? [x - 1] : stop(io, `undefined column name '${x}'`);
    });
    const hidden = new Set(), has = (k) => given.flatMap((c, i) => (c[k] ? [i] : []));
    const right = new Set([...at(o.R), ...has('right')]), cuts = new Set([...at(o.T), ...has('trunc')]), strays = at(o.E), wraps = new Set([...at(o.W), ...has('wrap')].filter((i) => !cuts.has(i)));
    [...has('hidden'), ...at(o.H)].forEach((i) => hidden.add(i));
    const lead = at(o.O, true).filter((i, k, l) => l.indexOf(i) === k), show = [...lead, ...all.filter((i) => !lead.includes(i))].filter((i) => !hidden.has(i)), odd = new Set([...(o.E != null ? strays : show.slice(-1)), ...has('noextremes')]);
    let lines = table.map((r) => ({ r, kids: [], art: '' })); // art: what a tree has in front of the name
    const branch = o.r != null ? at(o.r)[0] : -1;
    if (o.r != null) {
      const [id, up] = [at(o.i)[0], at(o.p)[0]], roots = [], tree = [], MARKS = core.inC() ? ['|-', '`-', '| '] : ['├─', '└─', '│ '];
      for (const l of lines) { const p = lines.find((x) => x !== l && x.r[id] != null && x.r[id] === l.r[up]); (p ? p.kids : roots).push(l); }
      const grow = (list, before, deep) => list.forEach((l, k) => { const end = k === list.length - 1; l.art = deep ? before + MARKS[+end] : ''; tree.push(l); grow(l.kids, deep ? before + (end ? '  ' : MARKS[2]) : '', deep + 1); });
      grow(roots, '', 0);
      if (o.J) lines = roots; else lines = tree;
    }
    if (o.J) {
      if (!names.length) stop(io, 'option --table-columns or --table-column required for --json');
      table.forEach((r, i) => { if (r.length > names.length) stop(io, `line ${i + 2}: for JSON the name of the column ${names.length + 1} is required`); });
      const value = (s, how, pad) => (how === 'boolean' ? String(!!s && !/^(0|n|no|false)$/i.test(s)) : !s ? 'null' : /^(number|float)$/.test(how) ? s : /^array/.test(how) ? `[\n${s.split('\n').map((x) => `${pad}    ${how === 'array-number' && 0 ? x : JSON.stringify(x)}`).join(',\n')}\n${pad}]` : JSON.stringify(s));
      const say = (l, pad) => `{\n${[...show.map((i) => `${pad}   "${(names[i] || '').toLowerCase()}": ${value(l.r[i], given[i]?.json || '', `${pad}   `)}`), ...(l.kids.length ? [`${pad}   "children": [\n${pad}      ${l.kids.map((k) => say(k, `${pad}      `)).join(',')}\n${pad}   ]`] : [])].join(',\n')}\n${pad}}`;
      io.line(`{\n   "${o.n || 'table'}": [\n      ${lines.map((l) => say(l, '      ')).join(',')}\n   ]\n}`);
      return 0;
    }
    const gap = o.o ?? '  ', text = (l, i) => { const s = l.r[i] || ''; return i === branch ? l.art + s : s; }, headed = names.length && !o.d;
    const cols = show.map((i) => {
      const widths = lines.map((l) => long(text(l, i))), avg = widths.reduce((a, b) => a + b, 0) / widths.length, sway = Math.sqrt(widths.reduce((a, b) => a + (b - avg) ** 2, 0) / (widths.length - 1 || 1)), wish = parseFloat(given[i]?.width) || 0, top = Math.max(...widths);
      const title = headed ? names[i] || '' : '', least = Math.max(1, long(title)), art = i === branch ? Math.max(...lines.map((l) => cells(l.art))) : 0;
      return { i, avg, sway, least: top || title ? least : 0, art, w: Math.max(top || title ? least : 0, top, wish >= 1 && least < wish ? Math.floor(wish) : 0), soft: cuts.has(i) || wraps.has(i), odd: odd.has(i), wish };
    });
    fit(cols, wide, cells(gap), o.m);
    const inks = (k, i) => { const c = given[i]?.[k], v = c && (INKS[c] ?? (/^\d[\d;]*$/.test(c) ? c : null)); return v != null && (o.α === 'always' || (io.tty && o.α !== 'never')) ? v : null; }, ink = (s, c) => (c == null ? s : `\x1b[${c}m${s}\x1b[0m`);
    if (typeof o.α === 'string' && !/^(auto|always|never)$/.test(o.α)) stop(io, `unsupported color mode: ${o.α}`);
    const print = (r, head) => {
      let left = cols.map(({ i, w }) => { const s = head ? names[i] || '' : text(r, i); return !head && wraps.has(i) && long(s) > w ? pieces(s, w) : !head && cuts.has(i) && long(s) > w ? [pieces(s, w)[0]] : [s]; });
      for (let row = 0; !row || left.some((l) => l.length); row++, left = left.map((l) => l.slice(1))) {
        let out = '', blank = '';
        cols.forEach(({ i, w }, k) => {
          const s = left[k][0] ?? '', end = k === cols.length - 1, pad = ' '.repeat(Math.max(0, w - long(s))), c = head ? inks('headercolor', i) ?? inks('color', i) : inks('color', i);
          out += ink(end && !o.m && (!s || !right.has(i)) ? s : right.has(i) && !row ? pad + s : s + pad, c);
          blank += ' '.repeat(w) + (end ? '' : gap);
          if (long(s) > w && (!end || o.m)) out += `\n${blank}`; else if (!end) out += gap;
        });
        io.line(out);
      }
    };
    if (headed) print(null, true);
    lines.forEach((l) => print(l));
    return 0;
  }
  const pieces = (s, w) => { const list = []; let now = '', n = 0; for (const c of s) { const x = cells(c); if (now && n + x > w) { list.push(now); now = ''; n = 0; } now += c; n += x; } return [...list, now]; };
  function fit(cols, wide, gap, full) { // how wide the columns of a table get, narrowed in the order libsmartcols does it: those with the longest strays first
    let width = cols.reduce((n, c) => n + c.w, 0) + gap * Math.max(0, cols.length - 1);
    const order = cols.map((c, k) => [c.avg + 3 * c.sway, k, c]).sort((a, b) => b[0] - a[0] || b[1] - a[1]).map((x) => x[2]);
    const narrow = (c, stage, first) => {
      if (c.w <= c.least || (c.art && c.w <= c.art)) return;
      const over = width - wide, was = c.w, strays = c.sway >= c.avg * 0.45, usual = () => { if (c.sway >= 1) c.w = Math.max(c.w - over, Math.min(c.w, Math.max(c.least, Math.floor(c.avg + c.sway)))); };
      if (stage === 0) { if (first && (c.soft || c.odd)) usual(); } else if (stage < 3) { if (c.odd && (stage === 2 || strays)) usual(); } else if (stage < 5) { if (c.soft && c.wish > 0 && c.wish < 1 && c.w >= Math.floor(c.wish * wide) && (stage === 4 || strays)) c.w--; } else if ((c.soft || c.odd) && (stage === 6 || strays)) c.w -= Math.min(first ? 3 : 1, over, c.w - c.least);
      width -= was - c.w;
    };
    for (let stage = 0; width > wide && stage < 7;) { const was = width; order.forEach((c, k) => { if (width > wide) narrow(c, stage, !k); }); if (was === width) stage++; }
    for (let k = 0; full && wide < Infinity && width < wide; k = (k + 1) % cols.length) { order[k].w++; width++; }
  }

  /* ------------------------------------------------------------------
     sort, uniq, shuf and tr
     ------------------------------------------------------------------ */
  const order = () => (core.inC('LC_COLLATE') ? (a, b) => (a < b ? -1 : +(a > b)) : byName);
  const [HUMAN, BLANK] = [' KMGTPEZYRQ', /^[ \t\n]*/];
  const numeral = (s) => { const [, minus, a, f = ''] = /^[ \t\n]*(-?)([\d,]*)(?:\.(\d*))?/.exec(s), whole = a.replace(/,/g, '').replace(/^0+/, ''), part = f.replace(/0+$/, ''); return { sign: whole || part ? (minus ? -1 : 1) : 0, whole, part }; };
  const byNumber = (a, b) => { // as long as they like
    const x = numeral(a), y = numeral(b);
    if (x.sign !== y.sign || !x.sign) return x.sign - y.sign;
    return x.sign * (x.whole.length - y.whole.length || (x.whole < y.whole ? -1 : +(x.whole > y.whole)) || (x.part < y.part ? -1 : +(x.part > y.part)));
  };
  const byHuman = (a, b) => { const size = (s) => { const m = /^[ \t\n]*(-?)([\d,]*(?:\.\d*)?)([kKMGTPEZYRQ]?)/.exec(s), x = numeral(s); return x.sign * Math.max(0, HUMAN.indexOf(m[3].toUpperCase() || ' ')); }; return size(a) - size(b) || byNumber(a, b); };
  const byGeneral = (a, b) => { const v = (s) => { const m = /^\s*([-+]?(?:0x[\da-f]*(?:\.[\da-f]*)?(?:p[-+]?\d+)?|(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?|inf(?:inity)?|nan))/i.exec(s); if (!m) return null; const t = m[1].toLowerCase(); return /nan/.test(t) ? NaN : /inf/.test(t) ? (t[0] === '-' ? -Infinity : Infinity) : Number(t.replace(/^([-+]?)0x.*/, (h) => (h[0] === '-' ? -1 : 1) * parseInt(h.replace(/^[-+]/, ''), 16))); }, x = v(a), y = v(b); if (x == null || y == null) return (y == null) - (x == null); if (x !== x || y !== y) return (y !== y) - (x !== x); return x < y ? -1 : +(x > y); };
  const byMonth = (a, b) => { const m = (s) => MONTHS.findIndex((x) => s.replace(BLANK, '').slice(0, 3).toLowerCase() === x.toLowerCase()); return m(a) - m(b); };
  function byVersion(a, b) { // file9 before file10, and an ending such as .tar.gz last of all
    if (!a || !b) return a.length - b.length && (a ? 1 : -1);
    if (a[0] === '.' || b[0] === '.') { const dot = (s) => (s === '.' ? 0 : s === '..' ? 1 : s[0] === '.' ? 2 : 3); if (dot(a) !== dot(b)) return dot(a) - dot(b); if (dot(a) < 2) return 0; }
    const root = (s) => s.replace(/(\.[A-Za-z~][A-Za-z\d~]*)*$/, '') || s, weight = (s, i) => (i >= s.length ? -1 : /\d/.test(s[i]) ? 0 : /[A-Za-z]/.test(s[i]) ? s.charCodeAt(i) : s[i] === '~' ? -2 : s.charCodeAt(i) + 256);
    const cmp = (x, y) => {
      let i = 0, j = 0;
      while (i < x.length || j < y.length) {
        while ((i < x.length && !/\d/.test(x[i])) || (j < y.length && !/\d/.test(y[j]))) { const d = weight(x, i) - weight(y, j); if (d) return d; i++; j++; }
        const m = /^0*(\d*)/.exec(x.slice(i)), n = /^0*(\d*)/.exec(y.slice(j)), d = m[1].length - n[1].length || (m[1] < n[1] ? -1 : +(m[1] > n[1]));
        if (d) return d;
        i += m[0].length; j += n[0].length;
      }
      return 0;
    };
    return cmp(root(a), root(b)) || cmp(a, b);
  }
  function keyOf(io, spec) { // -k2.3n,4: from where to where, and how to compare what is there
    const wrong = (why) => stop(io, `${why}: invalid field specification ${curly(spec)}`, 2), letters = /^[bdfgiMhnRrV]*/;
    let s = spec, m = /^\d+/.exec(s);
    if (!m) stop(io, `invalid number at field start: invalid count at start of ${curly(s)}`, 2);
    if (!+m[0]) wrong('field number is zero');
    const k = { from: m[0] - 1, char: 0, to: Infinity, end: 0, how: '', b1: false, b2: false };
    s = s.slice(m[0].length);
    if (s[0] === '.') { m = /^\d+/.exec(s.slice(1)); if (!m) stop(io, `invalid number after ‘.’: invalid count at start of ${curly(s.slice(1))}`, 2); if (!+m[0]) wrong('character offset is zero'); k.char = m[0] - 1; s = s.slice(1 + m[0].length); }
    [m] = letters.exec(s); k.b1 = m.includes('b'); k.how = m; s = s.slice(m.length);
    if (s[0] === ',') {
      m = /^\d+/.exec(s.slice(1));
      if (!m) stop(io, `invalid number after ‘,’: invalid count at start of ${curly(s.slice(1))}`, 2);
      if (!+m[0]) wrong('field number is zero');
      k.to = m[0] - 1; s = s.slice(1 + m[0].length);
      if (s[0] === '.') { m = /^\d+/.exec(s.slice(1)); if (!m) stop(io, `invalid number after ‘.’: invalid count at start of ${curly(s.slice(1))}`, 2); k.end = +m[0]; s = s.slice(1 + m[0].length); }
      [m] = letters.exec(s); k.b2 = m.includes('b'); k.how += m; s = s.slice(m.length);
    }
    if (s) wrong('stray character in field spec');
    return k;
  }
  async function sort(io) {
    const [o, rest] = io.opts('bdfgiMhnRrVcCmo:sS:t:T:uzk:αβ:γ:', { 'ignore-leading-blanks': 'b', 'dictionary-order': 'd', 'ignore-case': 'f', 'general-numeric-sort': 'g', 'ignore-nonprinting': 'i', 'month-sort': 'M', 'human-numeric-sort': 'h', 'numeric-sort': 'n', 'random-sort': 'R', reverse: 'r', 'version-sort': 'V', check: 'α', merge: 'm', output: 'o', stable: 's', 'buffer-size': 'S', 'field-separator': 't', 'temporary-directory': 'T', unique: 'u', 'zero-terminated': 'z', key: 'k', parallel: 'β', sort: 'γ' });
    const words = { 'general-numeric': 'g', 'human-numeric': 'h', month: 'M', numeric: 'n', random: 'R', version: 'V' };
    if (o.γ != null) { if (!words[o.γ]) no(io, `invalid argument ${curly(o.γ)} for ${curly('--sort')}`, 2); o[words[o.γ]] = true; }
    let { t } = o;
    if (t === '') stop(io, 'empty tab', 2);
    if (t === '\\0') t = '\0'; else if (t && [...t].length > 1) stop(io, `multi-character tab ${curly(t)}`, 2);
    const all = [...'bdfgiMhnRrV'].filter((c) => o[c]).join(''), keys = (o.all || []).filter(([k]) => k === 'k').map(([, v]) => keyOf(io, v)), end = o.z ? '\0' : '\n', locale = order(), salt = Math.random();
    for (const k of keys) if (!k.how) { k.how = all; if (all.includes('b')) k.b1 = k.b2 = true; }
    if (!keys.length && all.replace(/r/g, '')) keys.push({ from: 0, char: 0, to: Infinity, end: 0, how: all, b1: all.includes('b'), b2: all.includes('b') });
    for (const k of keys) if ([...'ghMn'].filter((c) => k.how.includes(c)).length + /[VRdi]/.test(k.how) > 1) stop(io, `options '-${[...'dfghiMnRV'].filter((c) => k.how.includes(c) && !(c === 'i' && k.how.includes('d'))).join('')}' are incompatible`, 2);
    const check = o.c || (o.α && !/^(quiet|silent)$/.test(o.α)) ? 'c' : o.C || o.α ? 'C' : '';
    const part = (l, k) => { // what a key takes of a line
      const field = (i, n) => { for (; i < l.length && n > 0; n--) { if (t) { while (i < l.length && l[i] !== t) i++; if (i < l.length) i++; } else { while (/[ \t\n]/.test(l[i] || '')) i++; while (i < l.length && !/[ \t\n]/.test(l[i])) i++; } } return i; }, blanks = (i) => { while (/[ \t\n]/.test(l[i] || '')) i++; return i; };
      let a = field(0, k.from), b = l.length;
      if (k.b1) a = blanks(a);
      a = Math.min(l.length, a + k.char);
      if (k.to < Infinity) {
        if (k.end) { b = field(0, k.to); if (k.b2) b = blanks(b); b = Math.min(l.length, b + k.end); } else { b = field(0, k.to + 1); if (t && b > 0 && l[b - 1] === t && (b < l.length || l.split(t).length > k.to + 1)) b--; }
      }
      return l.slice(a, Math.max(a, b));
    };
    const hash = (s) => { let h = salt * 2 ** 32 >>> 0; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x5bd1e995) ^ (h >>> 13); return h >>> 0; };
    const parts = new Map(), of1 = (l) => { let p = parts.get(l); if (!p) parts.set(l, p = keys.map((k) => { let s = (k.char || k.end) && !plain(l) ? fromBytes(part(toBytes(l), k)) : part(l, k); if (/d/.test(k.how)) s = s.replace(/[^A-Za-z\d \t]+/g, ''); else if (/i/.test(k.how)) s = s.replace(/[^ -~]+/g, ''); return /f/.test(k.how) ? s.replace(/[a-z]+/g, (x) => x.toUpperCase()) : s; })); return p; };
    const RULES = { n: byNumber, h: byHuman, g: byGeneral, M: byMonth, V: byVersion, R: (a, b) => hash(a) - hash(b) }, rule = keys.map((k) => RULES[k.how.replace(/[bdfir]/g, '')[0]] || locale);
    const byKeys = (a, b) => { if (!keys.length) return 0; const x = of1(a), y = of1(b); for (let i = 0; i < keys.length; i++) { const d = rule[i](x[i], y[i]); if (d) return keys[i].how.includes('r') ? -d : d; } return 0; };
    const cmp = (a, b) => (keys.length ? byKeys(a, b) : 0) || (keys.length && (o.u || o.s) ? 0 : (o.r ? -1 : 1) * locale(a, b));
    if (check) {
      if (rest.length > 1) stop(io, `extra operand '${rest[1]}' not allowed with -${check}`, 2);
      const [f = '-'] = rest, l = split(f === '-' ? await io.stdin() : read1(io, f, 'open failed'), end), i = l.findIndex((x, j) => j && (o.u ? cmp(l[j - 1], x) >= 0 : cmp(l[j - 1], x) > 0));
      if (i > 0 && check === 'c') io.err(`${f}:${i + 1}: disorder: ${l[i]}`);
      return i > 0 ? 1 : 0;
    }
    const lists = [];
    for (const f of rest.length ? rest : ['-']) lists.push(split(f === '-' ? await io.stdin() : read1(io, f), end));
    let l = [];
    if (o.m) { const at = lists.map(() => 0); for (;;) { let k = -1; lists.forEach((x, i) => { if (at[i] < x.length && (k < 0 || cmp(x[at[i]], lists[k][at[k]]) < 0)) k = i; }); if (k < 0) break; l.push(lists[k][at[k]++]); } } else { l = lists.flat(); if (l.length > 5000) await breathe(); l.sort(cmp); }
    if (o.u) l = l.filter((x, i) => !i || cmp(l[i - 1], x));
    const text = l.map((x) => x + end).join('');
    if (o.o == null) { io.out(text); return 0; }
    try { const to = open(o.o, 'w', io); to.write(text); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `open failed: ${o.o}: ${e.message}`, 2); }
    return 0;
  }
  const read1 = (io, f, why = 'cannot read') => { try { return read(f); } catch (e) { if (!(e instanceof Fail)) throw e; if (e.message === SAY.EISDIR) stop(io, `read failed: ${lost(f, e.message)}`, 2); return stop(io, `${why}: ${lost(f, e.message)}`, 2); } };
  async function uniq(io, args) {
    args.forEach((a, i) => { if (/^-\d+$/.test(a) && !/^-\w*[fsw]$/.test(args[i - 1] || '')) args[i] = `-f${a.slice(1)}`; });
    const [o, rest] = io.opts('cdDuif:s:w:zα::β::', { count: 'c', repeated: 'd', 'all-repeated': 'α', group: 'β', 'skip-fields': 'f', 'ignore-case': 'i', 'skip-chars': 's', unique: 'u', 'zero-terminated': 'z', 'check-chars': 'w' }), num = (v, what) => { if (v == null) return null; if (!/^\d+$/.test(v)) stop(io, `${v}: invalid number of ${what}`); return +v; };
    const f = num(o.f, 'fields to skip') || 0, s = num(o.s, 'bytes to skip') || 0, w = num(o.w, 'bytes to compare') ?? Infinity, end = o.z ? '\0' : '\n', way = (v, known, first) => (v === true ? first : known.find((k) => k.startsWith(v)) || no(io, `invalid argument ${curly(v)} for ${curly(o.β ? '--group' : '--all-repeated')}\nValid arguments are:\n${known.map((k) => `  - ${curly(k)}`).join('\n')}`));
    if (rest.length > 2) no(io, `extra operand ${curly(rest[2])}`);
    const group = o.β && way(o.β, ['prepend', 'append', 'separate', 'both'], 'separate'), every = o.α ? way(o.α, ['none', 'prepend', 'separate'], 'none') : o.D && 'none';
    if (group && (o.c || o.d || every || o.u)) no(io, '--group is mutually exclusive with -c/-d/-D/-u');
    if (o.c && every) no(io, 'printing all duplicated lines and repeat counts is meaningless');
    const key = (l) => { let k = l; for (let i = 0; i < f; i++) k = k.replace(/^[ \t]*[^ \t]*/, ''); k = [...k].slice(s, w === Infinity ? undefined : s + w).join(''); return o.i ? k.toUpperCase() : k; };
    let text;
    try { text = !rest[0] || rest[0] === '-' ? await io.stdin() : read(rest[0]); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, e.message === SAY.EISDIR ? `error reading ${q(rest[0])}: ${e.message}` : lost(rest[0], e.message)); }
    const runs = [];
    let last = null;
    for (const l of split(text, end)) { const k = key(l); if (k === last) runs[runs.length - 1].push(l); else runs.push([l]); last = k; }
    let out = '', any = false;
    for (const r of runs) {
      if (group) { if (/prepend|both/.test(group) || (group === 'separate' && any)) if (!(group === 'both' && any)) out += end; out += r.map((l) => l + end).join(''); if (/append|both/.test(group)) out += end; any = true; continue; }
      if (every) { if (r.length < 2) continue; if (o.u) r.shift(); if (every === 'prepend' || (every === 'separate' && any)) out += end; out += r.map((l) => l + end).join(''); any = true; continue; }
      if ((o.d && r.length < 2) || (o.u && r.length > 1)) continue;
      out += `${o.c ? `${String(r.length).padStart(7)} ` : ''}${r[0]}${end}`;
    }
    if (rest[1] && rest[1] !== '-') { try { open(rest[1], 'w', io).write(out); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, lost(rest[1], e.message)); } } else io.out(out);
    return 0;
  }
  async function shuf(io) {
    const [o, rest] = io.opts('ei:n:o:rzα:', { echo: 'e', 'input-range': 'i', 'head-count': 'n', output: 'o', repeat: 'r', 'zero-terminated': 'z', 'random-source': 'α' }), end = o.z ? '\0' : '\n';
    let l;
    if (o.i != null) { const m = /^(\d+)-(\d+)$/.exec(o.i); if (!m || +m[2] < m[1] - 1) stop(io, `invalid input range: ${curly(o.i)}`); if (rest.length) no(io, `extra operand ${curly(rest[0])}`); if (m[2] - m[1] > 1e6) stop(io, 'memory exhausted'); l = Array.from({ length: m[2] - m[1] + 1 }, (_, i) => String(+m[1] + i)); } else if (o.e) l = rest; else { if (rest.length > 1) no(io, `extra operand ${curly(rest[1])}`); l = split(await textOf(io, rest[0] || '-'), end); }
    if (o.n != null && !/^\d+$/.test(o.n)) stop(io, `invalid line count: ${curly(o.n)}`);
    const most = o.n == null ? Infinity : +o.n, out = o.o == null ? { write: io.out } : open(o.o, 'w', io);
    if (o.r) { if (!l.length && most) stop(io, 'no lines to repeat'); for (let i = 0; i < most; i++) { out.write(l[Math.floor(Math.random() * l.length)] + end); if (i % 500 === 499) await breathe(); } return 0; }
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
    out.write(l.slice(0, most).map((x) => x + end).join(''));
    return 0;
  }
  // tr knows bytes and no letters, so é is two of them to it. Here a byte is a character below 256
  const toBytes = (s) => { if (plain(s)) return s; let r = ''; for (const b of utf(s)) r += String.fromCharCode(b); return r; }, fromBytes = (s) => (plain(s) ? s : UTF.decode(Uint8Array.from(s, (c) => c.charCodeAt(0))));
  const BYTES = Array.from({ length: 256 }, (_, i) => String.fromCharCode(i)), KIND = { alnum: /[A-Za-z\d]/, alpha: /[A-Za-z]/, blank: /[ \t]/, cntrl: /[\0-\x1f\x7f]/, digit: /\d/, graph: /[!-~]/, lower: /[a-z]/, print: /[ -~]/, punct: /[!-/:-@[-`{-~]/, space: /[\t-\r ]/, upper: /[A-Z]/, xdigit: /[\dA-Fa-f]/ };
  function trSet(io, src, second, does) { // a-z, [:upper:], \n, [x*3]. Gives the characters, and where the classes of capitals and small ones stand
    const s = [], from = toBytes(src);
    for (let i = 0; i < from.length; i++) { // first what is behind a \, which then is only itself
      if (from[i] !== '\\') { s.push([from[i]]); continue; }
      const c = from[i + 1];
      if (c == null) { io.fds.err.write('tr: warning: an unescaped backslash at end of string is not portable\n'); s.push(['\\', 1]); break; }
      let [oct] = /^[0-7]{0,3}/.exec(from.slice(i + 1));
      if (oct && parseInt(oct, 8) > 255) { io.fds.err.write(`tr: warning: the ambiguous octal escape \\${oct} is being\n\tinterpreted as the 2-byte sequence \\0${oct.slice(0, 2)}, ${oct[2]}\n`); oct = oct.slice(0, 2); }
      if (oct) { s.push([String.fromCharCode(parseInt(oct, 8)), 1]); i += oct.length; } else { s.push([ESC[c] && !/[eE]/.test(c) ? ESC[c] : c, 1]); i++; }
    }
    const out = [], cases = [], is = (i, c) => s[i]?.[0] === c && !s[i][1];
    let fill1 = -1;
    for (let i = 0; i < s.length;) {
      if (is(i, '[') && (is(i + 1, ':') || is(i + 1, '='))) {
        const c = s[i + 1][0];
        let j = i + 2;
        while (j < s.length && !(is(j, c) && is(j + 1, ']'))) j++;
        if (j < s.length && !(j === i + 2 && c === '=' && is(j + 1, ']') === false)) {
          const name = s.slice(i + 2, j).map((x) => x[0]).join('');
          if (!name) stop(io, c === ':' ? "missing character class name '[::]'" : "missing equivalence class character '[==]'");
          if (c === ':') {
            if (!KIND[name]) { stop(io, `invalid character class ${curly(name)}`); }
            if (name === 'upper' || name === 'lower') cases.push([out.length, name, 26]); else if (second && does.maps) cases.push([out.length, name, 0]);
            out.push(...BYTES.filter((b) => KIND[name].test(b)));
          } else { if (name.length > 1) stop(io, `${name}: equivalence class operand must be a single character`); if (second && does.maps) stop(io, '[=c=] expressions may not appear in string2 when translating'); out.push(name); }
          i = j + 2;
          continue;
        }
      }
      if (is(i, '[') && is(i + 2, '*') && s[i + 1]) { // [x*3], [x*]
        let j = i + 3;
        while (j < s.length && !is(j, ']')) j++;
        const n = s.slice(i + 3, j).map((x) => x[0]).join('');
        if (j < s.length && /^\d*$/.test(n)) {
          const k = n ? parseInt(n, n[0] === '0' ? 8 : 10) : 0;
          if (!second) stop(io, 'the [c*] repeat construct may not appear in string1');
          if (!k) { if (fill1 >= 0) stop(io, 'only one [c*] repeat construct may appear in string2'); fill1 = out.length; out.fill = s[i + 1][0]; } else for (let r = 0; r < Math.min(k, 1e5); r++) out.push(s[i + 1][0]);
          i = j + 1;
          continue;
        }
        if (j < s.length && s.slice(i + 3, j).every((x) => !x[1])) { stop(io, `invalid repeat count ${curly(n)} in [c*n] construct`); }
      }
      if (is(i + 1, '-') && s[i + 2]) {
        const a = s[i][0].charCodeAt(0), b = s[i + 2][0].charCodeAt(0), show = (c) => (c < 32 || c > 126 ? `\\${c.toString(8).padStart(3, '0')}` : String.fromCharCode(c));
        if (a > b) stop(io, `range-endpoints of '${show(a)}-${show(b)}' are in reverse collating sequence order`);
        for (let c = a; c <= b; c++) out.push(BYTES[c]);
        i += 3;
        continue;
      }
      out.push(s[i++][0]);
    }
    return { l: out, cases, fill1, c: out.fill === Array.prototype.fill ? null : out.fill };
  }
  async function tr(io) {
    const [o, rest] = io.opts('cCdst', { complement: 'c', delete: 'd', 'squeeze-repeats': 's', 'truncate-set1': 't' }), not = o.c || o.C, two = o.d ? !!o.s : !o.s, most = o.d && !o.s ? 1 : 2;
    if (!rest.length) no(io, 'missing operand');
    if (two && rest.length < 2) throw new Usage(`tr: missing operand after ${curly(rest[0])}\n${o.d ? 'Two strings must be given when both deleting and squeezing repeats.' : 'Two strings must be given when translating.'}\n${help(io)}`);
    if (rest.length > most) throw new Usage(`tr: extra operand ${curly(rest[most])}\n${rest.length === 2 ? 'Only one string may be given when deleting without squeezing repeats.\n' : ''}${help(io)}`);
    const maps = !o.d && rest.length === 2, one1 = trSet(io, rest[0], false, { maps });
    let a = one1.l, b = rest[1] == null ? null : trSet(io, rest[1], true, { maps });
    if (not) { const s = new Set(a); a = BYTES.filter((c) => !s.has(c)); }
    const map = new Map();
    if (maps) {
      if (b.fill1 >= 0) b.l.splice(b.fill1, 0, ...Array(Math.max(0, a.length - b.l.length)).fill(b.c));
      if (b.cases.some(([, n]) => n !== 'upper' && n !== 'lower')) stop(io, "when translating, the only character classes that may appear in\nstring2 are 'upper' and 'lower'");
      if (!o.t && !b.l.length) stop(io, 'when not truncating set1, string2 must be non-empty');
      if (not && one1.cases.length + (/\[:\w+:\]/.test(rest[0]) ? 1 : 0) && (b.l.length < a.length ? new Set(b.l).size > 1 : new Set(b.l.slice(0, a.length)).size > 1)) stop(io, 'when translating with complemented character classes,\nstring2 must map all characters in the domain to one');
      for (const [at] of b.cases) if (!one1.cases.some(([x]) => x === at) || not) stop(io, 'misaligned [:upper:] and/or [:lower:] construct');
      const last = b.l[b.l.length - 1];
      a.forEach((c, i) => { if (i < b.l.length) map.set(c, b.l[i]); else if (!o.t) map.set(c, last); });
    } else if (b?.fill1 >= 0) stop(io, 'the [c*] construct may appear in string2 only when translating');
    const gone = o.d ? new Set(a) : null, tight = o.s ? new Set(rest.length === 2 ? b.l : a) : null, text = toBytes(await io.stdin());
    let out = '', was = '';
    for (const c0 of text) { if (gone?.has(c0)) continue; const c = map.get(c0) ?? c0; if (tight?.has(c) && c === was) continue; out += c; was = c; }
    io.out(fromBytes(out));
    return 0;
  }

  /* ------------------------------------------------------------------
     sed
     ------------------------------------------------------------------ */
  function sedScript(src, where, more, warn) { // the commands one after the other. where: says where a place in the script is
    const list = [], blocks = [], labels = new Map();
    let i = 0;
    const bad = (why, at = i) => { throw new Usage(`sed: ${where(at)}${why}\n`, 1); }, next = () => (i < src.length ? src[i++] : null), back = (c) => { if (c != null) i--; }, solid = () => { let c; do c = next(); while (c === ' ' || c === '\t'); return c; };
    const number = (c) => { let s = c; while (/\d/.test(src[i] || '')) s += src[i++]; return +s; }, done = () => { const c = solid(); if (c === '}' || c === '#') back(c); else if (c != null && c !== '\n' && c !== ';') bad('extra characters after command'); };
    const until = (d, re) => { // up to the next d without a \ in front
      let s = '';
      for (let c; (c = next()) != null && c !== '\n';) {
        if (c === d) return s;
        if (c === '\\') { c = next(); if (c == null) break; if (c === 'n' && re) c = d === 'n' ? 'n' : '\n'; else if (c !== '\n' && (c !== d || (!re && c === '&'))) s += '\\'; else if (c === '\n' && !re) s += '\\'; }
        s += c;
      }
      if (src[i - 1] === '\n') i--;
      return null;
    };
    const made = (s, o) => { if (!s) return { last: true, o }; try { return new Pattern(s, { more: !!more, by: 'sed', warn, ...o }); } catch (e) { if (e instanceof Usage) bad(e.message.replace(/\n$/, '')); throw e; } };
    const address = (c) => {
      if (c === '/' || c === '\\') {
        const s = until(c === '/' ? c : next(), true), o = {};
        if (s == null) bad('unterminated address regex');
        for (;;) { c = solid(); if (c === 'I') o.i = true; else if (c === 'M') o.m = true; else { back(c); return { re: made(s, o) }; } }
      }
      if (/\d/.test(c || '')) { const n = number(c); c = solid(); if (c !== '~') { back(c); return { n }; } c = solid(); const step = /\d/.test(c || '') ? number(c) : (back(c), 0); return step ? { n, step } : { n }; }
      if (c === '+' || c === '~') { const d = solid(); if (!/\d/.test(d || '')) bad(`expected number after +/~`); return { [c === '+' ? 'plus' : 'mult']: number(d) }; }
      return c === '$' ? { end: true } : null;
    };
    const label = () => { let s = '', c = solid(); for (; c != null && !/[\s;}]/.test(c); c = next()) s += c; if (c != null && /[\n;}]/.test(c)) back(c); return s; }, file = () => { let s = '', c = solid(); for (; c != null && c !== '\n'; c = next()) s += c; if (!s) bad('missing filename in r/R/w/W commands'); return s; };
    const words = () => { // what a, i and c put in
      let c = solid(), s = '';
      if (c == null || (c === '\n' && where.ends(i - 1))) bad("expected \\ after 'a', 'c' or 'i'", c == null ? i : i - 1);
      if (c === '\\') { const at = i; c = solid(); if (c == null && at === i) return ''; if (c === '\n') c = next(); else { i = at; c = next(); } }
      for (; c != null && c !== '\n'; c = next()) {
        if (c !== '\\') { s += c; continue; }
        c = next();
        if (c == null) break;
        if (c === '\n') { s += c; continue; }
        const m = /^(?:[afnrtv]|x[\da-fA-F]{1,2}|o[0-7]{1,3}|d\d{1,3}|c[^])/.exec(src.slice(i - 1)); // \t and the like
        if (m) { s += { a: '\x07', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[c] ?? (c === 'c' ? String.fromCharCode(m[0].toUpperCase().charCodeAt(1) ^ 64) : String.fromCharCode(parseInt(m[0].slice(1), { x: 16, o: 8, d: 10 }[c]))); i += m[0].length - 1; } else s += c;
      }
      return `${s}\n`;
    };
    const swap = (s, groups) => { // the right side of s: words, \1, & and what changes capitals
      const to = [];
      let t = '';
      const put1 = (x) => { if (t) to.push(t); t = ''; if (x) to.push(x); };
      for (let k = 0; k < s.length; k++) {
        const c = s[k];
        if (c === '&') { put1({ g: 0 }); continue; }
        if (c !== '\\') { t += c; continue; }
        const d = s[++k];
        if (d == null) { t += '\\'; break; }
        if (/\d/.test(d)) { if (+d > groups) return { ref: d }; put1({ g: +d }); } else if (/[LUElu]/.test(d)) put1({ c: d }); else {
          const m = /^(?:x[\da-fA-F]{1,2}|o[0-7]{1,3}|d\d{1,3}|c[^])/.exec(s.slice(k));
          if (m) { t += d === 'c' ? String.fromCharCode(m[0].toUpperCase().charCodeAt(1) ^ 64) : String.fromCharCode(parseInt(m[0].slice(1), { x: 16, o: 8, d: 10 }[d])); k += m[0].length - 1; } else t += { a: '\x07', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[d] ?? d;
        }
      }
      put1();
      return to;
    };
    for (let c; (c = next()) != null;) {
      if (c === '#') { while (c != null && c !== '\n') c = next(); continue; }
      if (/\s/.test(c) || c === ';') continue;
      const x = { a1: address(c), a2: null, not: false, on: false };
      if (x.a1) {
        if (x.a1.plus != null || x.a1.mult != null) bad('invalid usage of +N or ~N as first address');
        c = solid();
        if (c === ',') { if (!(x.a2 = address(solid()))) bad("unexpected ','"); c = solid(); }
        if (x.a1.n === 0 && !x.a1.step && !x.a2?.re) bad('invalid usage of line address 0');
        x.on = x.a1.n === 0 && !!x.a2;
      }
      if (c === '!') { x.not = true; do c = next(); while (c === ' ' || c === '\t'); if (c === '!') bad("multiple '!'s"); }
      x.do = c;
      if (c == null) bad('missing command');
      if (c === '#') bad("comments don't accept any addresses");
      if (c === '{') { blocks.push(x); x.at = i; } else if (c === '}') { if (!blocks.length) bad("unexpected '}'"); if (x.a1) bad("} doesn't want any addresses"); done(); blocks.pop().to = list.length; } else if (c === ':') { if (x.a1) bad(': doesn\'t want any addresses'); const l = label(); if (!l) bad('":" lacks a label'); labels.set(l, list.length); } else if (/[btT]/.test(c)) x.label = label(); else if (c === 'v') { const [a = 0, b = 0] = label().split('.').map(Number); if (a > 4 || (a === 4 && b > 10)) bad('expected newer version of sed'); } else if (/[aic]/.test(c)) x.text = words(); else if (c === 'e') { let s = '', d = solid(); for (; d != null && d !== '\n'; d = next()) s += d; x.cmd = s; } else if (/[qQlL]/.test(c)) { if (/[qQ]/.test(c) && x.a2) bad('command only uses one address'); const d = solid(); if (/\d/.test(d || '')) x.n = number(d); else back(d); done(); } else if (/[=dDFgGhHnNpPxz]/.test(c)) done(); else if (/[rRwW]/.test(c)) x.file = file(); else if (c === 's') {
        const d = next(), from = d == null || d === '\n' || d === '\\' ? null : until(d, true), to = from == null ? null : until(d, false), o = {};
        if (to == null) bad("unterminated 's' command");
        flags: for (;;) {
          const f = next();
          switch (f) {
            case 'i': case 'I': o.i = true; break;
            case 'm': case 'M': o.m = true; break;
            case 'e': x.eval = true; break;
            case 'p': if (x.p) bad("multiple 'p' options to 's' command"); x.p = true; break;
            case 'g': if (x.g) bad("multiple 'g' options to 's' command"); x.g = true; break;
            case 'w': x.file = file(); break flags;
            case ' ': break;
            case '}': case '#': back(f); break flags;
            case null: case '\n': case ';': break flags;
            default: if (!/\d/.test(f)) bad("unknown option to 's'"); if (x.n) bad("multiple number options to 's' command"); x.n = number(f); if (!x.n) bad("number option to 's' command may not be zero");
          }
        }
        x.re = made(from, o);
        x.to = swap(to, x.re.last ? 9 : x.re.groups);
        if (x.to.ref) bad(`invalid reference \\${x.to.ref} on 's' command's RHS`);
      } else if (c === 'y') {
        const d = next(), a = d == null ? null : until(d, false), b = a == null ? null : until(d, false);
        if (b == null) bad("unterminated 'y' command");
        const l = (s) => { const r = []; for (const m of s.matchAll(/\\([^])|[^]/gu)) r.push(m[1] == null ? m[0] : m[1] === '\\' ? '\\' : m[1] === '\n' ? '\n' : { n: '\n', t: '\t', r: '\r', f: '\f', v: '\v', a: '\x07' }[m[1]] ?? (m[1] === '&' ? '&' : `\\${m[1]}`)); return r.flatMap((z) => (z.length === 2 && z[0] === '\\' ? [...z] : [z])); }, p = l(a), q1 = l(b);
        done();
        if (p.length !== q1.length) bad("'y' command strings have different lengths");
        x.map = new Map([...p].reverse().map((z, k) => [z, q1[p.length - 1 - k]]));
      } else bad(`unknown command: '${c}'`);
      list.push(x);
    }
    if (blocks.length) bad("unmatched '{'", -1 - blocks.pop().at);
    for (const x of list) if (x.label != null) { if (x.label && !labels.has(x.label)) throw new Usage(`sed: can't find label for jump to '${x.label}'\n`, 4); x.to = x.label ? labels.get(x.label) : list.length; }
    return list;
  }
  function sedWords(to, m) { // what s puts there
    let out = '', mode = '', once = '';
    for (const x of to) {
      if (x.c) { if (/[lu]/.test(x.c)) once = x.c; else { mode = x.c === 'E' ? '' : x.c; if (x.c === 'E') once = ''; } continue; }
      let s = typeof x === 'string' ? x : m[x.g] ?? '';
      if (!s) continue;
      if (mode) s = mode === 'U' ? s.toUpperCase() : s.toLowerCase();
      if (once) { const [f] = s; s = (once === 'u' ? f.toUpperCase() : f.toLowerCase()) + s.slice(f.length); once = ''; }
      out += s;
    }
    return out;
  }
  const shown = (s, wide) => { // l: with everything odd as an escape, in lines that end in a \
    const bits = [...toBytes(s)].map((c) => (c === '\\' ? '\\\\' : { '\x07': '\\a', '\b': '\\b', '\f': '\\f', '\n': '\\n', '\r': '\\r', '\t': '\\t', '\v': '\\v' }[c] || (c < ' ' || c > '~' ? `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}` : c)));
    let out = '', w = 0;
    for (const b of [...bits]) { if (wide > 1 && w + b.length > wide - 1) { out += '\\\n'; w = 0; } out += b; w += b.length; }
    return `${out}$\n`;
  };
  async function sed(io) {
    const [o, rest] = io.opts('nErsuzi::e:f:l:α', { quiet: 'n', silent: 'n', 'regexp-extended': 'E', 'in-place': 'i', expression: 'e', file: 'f', separate: 's', unbuffered: 'u', 'null-data': 'z', 'zero-terminated': 'z', 'line-length': 'l', posix: 'α' });
    const from = []; // where each part of the script came from, for what is said about a mistake in it
    let src = '';
    const add = (s, name) => { from.push({ at: src.length, name, n: from.filter((x) => !x.name).length + 1 }); src += `${name ? s : s.replace(/\n$/, '')}\n`; };
    for (const [k, v] of o.all || []) if (k === 'e') add(v); else if (k === 'f') { try { add(v === '-' ? await io.stdin() : read(v), v); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `couldn't open file ${v}: ${e.message}`); } }
    if (!from.length) { if (!rest.length) throw new Usage(manual('sed').replace(/\n.*/, ''), 1); add(rest.shift()); }
    const whole = src.replace(/\n$/, ''), where = (at) => { const open1 = at < 0, p = open1 ? -1 - at : at, x = [...from].reverse().find((f) => f.at < p || (!f.at && p >= 0)) || from[0]; return x.name ? `file ${x.name} line ${whole.slice(x.at, p).split('\n').length}: ` : `-e expression #${x.n}, char ${open1 ? 0 : p - x.at}: `; };
    where.ends = (at) => from.some((f, k) => !f.name && (from[k + 1]?.at ?? src.length) - 1 === at);
    const quiet = o.n || /^#n/.test(whole), list = sedScript(whole, where, o.E || o.r, () => {}), end = o.z ? '\0' : '\n', apart = o.s || o.i, wide = o.l != null ? +o.l : 70;
    if (o.i && !rest.length) stop(io, 'no input files');
    const files = rest.length ? [...rest] : ['-'], typed1 = files.includes('-') && !o.i ? await io.stdin() : '';
    let out = { write: io.out, missing: false }, lines = [], at = 0, name = '-', count1 = 0, turns = 0, last = null, hold = '', space = null, whole1 = true, whole2 = true, code = 0, later1 = [], shut = null, bodies = null;
    const reading = new Map(), writing = new Map();
    const say = (s, nl = end) => { if (out.missing) { out.write(end); out.missing = false; } out.write(s + nl); }, print = (s, to = out, all = whole1) => { if (to.missing) { to.write(end); to.missing = false; } to.write(all ? s + end : s); to.missing = !all; }, first = (to) => { const at1 = space.indexOf(end); if (at1 < 0) print(space, to); else print(space.slice(0, at1), to, true); };
    const twin = { write: io.out, missing: false }, target = (f) => { if (f === '/dev/stdout') return twin; if (f === '/dev/stderr') return { write: (s) => io.fds.err.write(s), missing: false }; return writing.get(f); };
    for (const x of list) if (/[wWs]/.test(x.do) && x.file && !/^\/dev\/std(out|err)$/.test(x.file) && !writing.has(x.file)) { try { const w = open(x.file, 'w', io); writing.set(x.file, { write: (s) => w.write(s), missing: false }); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `couldn't open file ${x.file}: ${e.message}`, 4); } }
    const load = (f) => { // the lines of the next file, or null
      if (f === '-' && !o.i) return lined(typed1, end);
      try { if (o.i) { const n = get(f); if (n.type !== '-') { io.err(`couldn't edit ${f}: not a regular file`); code = 4; return null; } } return lined(read(f), end); } catch (e) { if (!(e instanceof Fail)) throw e; if (e.message === SAY.EISDIR) stop(io, `read error on ${f}: ${e.message}`, 4); io.err(`can't read ${f}: ${e.message}`); code = 2; return null; }
    };
    const peek = () => { while (!bodies.length && files.length) { const f = files.shift(), l = load(f); if (l) bodies.push([f, l]); if (l && !l.length && !o.i && !apart) bodies.pop(); } }; // -i has to know of empty ones too
    bodies = [];
    const more = () => { if (at < lines.length) return true; if (apart) return false; peek(); return bodies.length > 0; }; // is there another line?
    const flush = () => { for (const x of later1) { if (x.s != null) say(x.s, ''); else { whole3(); out.write(x.raw); } } later1 = []; };
    const whole3 = () => { if (out.missing) { out.write(end); out.missing = false; } };
    const close = () => { if (shut) shut(); shut = null; };
    const advance = () => { // the next line, wherever it is
      flush();
      while (at >= lines.length) {
        close();
        peek();
        if (!bodies.length) return null;
        [[name, lines]] = [bodies.shift()];
        at = 0;
        if (apart) { count1 = 0; for (const x of list) { x.on = x.a1?.n === 0 && !!x.a2; x.over = false; } }
        if (o.i) {
          const f = name, was = read(f), bits = [], had = out;
          out = { write: (s) => bits.push(s), missing: false };
          shut = () => { if (typeof o.i === 'string') { const kept = o.i.includes('*') ? o.i.replace(/\*/g, base(f)) : base(f) + o.i, dir = f.includes('/') ? f.replace(/[^/]*$/, '') : ''; open(kept.includes('/') ? kept : dir + kept, 'w', io).write(was); } attempt(io, `couldn't open file ${f}`, () => { const w = open(f, 'w', io); w.write(bits.join('')); }); out = had; };
        }
      }
      const l = lines[at++];
      whole1 = l.endsWith(end);
      count1++;
      return whole1 ? l.slice(0, -1) : l;
    };
    const is = (re) => { const r = re.last ? last : re; if (!r) stop(io, 'no previous regular expression'); last = r; return r; };
    const hits = (a) => (a.re ? is(a.re).test(space) : a.end ? !more() : a.step ? count1 >= a.n && (count1 - a.n) % a.step === 0 : count1 === a.n);
    const fits = (x) => {
      const { a1, a2 } = x;
      if (!a1) return true;
      if (!a2) return hits(a1);
      if (!x.on) {
        const line = a1.n != null && !a1.step; // a line N went past inside another one starts the range too, once
        if (line ? x.over || count1 < a1.n : !hits(a1)) return false;
        if (a2.n != null && count1 >= a2.n) { x.over = line; return !line || count1 <= a2.n || count1 === a1.n; }
        if (a2.plus != null) x.to2 = count1 + a2.plus; else if (a2.mult != null) x.to2 = a2.mult ? Math.ceil(count1 / a2.mult) * a2.mult : count1; else x.to2 = a2.n ?? null;
        x.on = x.to2 == null ? !(a2.end && !more()) : x.to2 > count1;
        x.over = line && !x.on;
        return true;
      }
      if (a2.re ? is(a2.re).test(space) : a2.end ? !more() : count1 >= x.to2) { x.on = false; x.over = a1.n != null && !a1.step; }
      return a2.n == null || count1 <= a2.n;
    };
    const shell = async (cmd) => { const p = pipe(); await start(['bash', '-c', cmd], { ...io.fds, out: p }, true); return p.text; };
    const swapped = async (x) => {
      const re = is(x.re);
      let to = '', from1 = 0, n = 0, any = false;
      for (const m of re.all(space)) { n++; if (n % 500 === 0) await breathe(); if (x.n && n < x.n) continue; to += space.slice(from1, m.index) + sedWords(x.to, m); from1 = m.end; any = true; if (!x.g) break; }
      if (any) space = to + space.slice(from1);
      return any;
    };
    let again1 = false, over = null;
    cycle: while (over == null) {
      if (!again1) { space = advance(); if (space == null) break; }
      again1 = false;
      let did = false, gone = false;
      for (let k = 0; k < list.length; k++) {
        const x = list[k];
        if (++turns % 2000 === 0) await breathe();
        if (fits(x) === x.not) { if (x.do === '{') k = x.to - 1; continue; }
        switch (x.do) {
          case '=': say(String(count1), '\n'); break;
          case 'a': later1.push({ s: x.text }); break;
          case 'i': say(x.text, ''); break;
          case 'c': if (!x.a2 || !x.on || x.not) say(x.text, ''); gone = true; break;
          case 'b': k = x.to - 1; break;
          case 't': if (did) { did = false; k = x.to - 1; } break;
          case 'T': if (did) did = false; else k = x.to - 1; break;
          case 'd': gone = true; break;
          case 'D': { const nl = space.indexOf(end); if (nl < 0) gone = true; else { space = space.slice(nl + 1); flush(); again1 = true; continue cycle; } break; }
          case 'e': if (x.cmd) { const s = await shell(x.cmd); say(s, ''); } else { const s = await shell(space); space = s.endsWith(end) ? s.slice(0, -1) : s; } break;
          case 'F': say(name, '\n'); break;
          case 'g': space = hold; whole1 = whole2; break;
          case 'G': space += end + hold; whole1 = whole2; break;
          case 'h': hold = space; whole2 = whole1; break;
          case 'H': hold += end + space; whole2 = whole1; break;
          case 'x': [space, hold, whole1, whole2] = [hold, space, whole2, whole1]; break;
          case 'l': say(shown(space, x.n ?? wide), ''); break;
          case 'n': if (!more()) { if (!quiet) print(space); over = 0; gone = true; break; } if (!quiet) print(space); space = advance(); break;
          case 'N': if (!more()) { if (!quiet) print(space); over = 0; gone = true; break; } { const was = space; space = `${was}${end}${advance()}`; } break;
          case 'p': print(space); break;
          case 'P': first(); break;
          case 'q': if (!quiet) print(space); flush(); whole3(); over = x.n || 0; gone = true; break;
          case 'Q': over = x.n || 0; gone = true; later1 = []; break;
          case 'r': try { later1.push({ raw: x.file === '/dev/stdin' ? await io.stdin() : read(x.file) }); } catch (e) { if (!(e instanceof Fail)) throw e; later1.push({ raw: '' }); } break;
          case 'R': { if (!reading.has(x.file)) { let l = []; try { l = split(x.file === '/dev/stdin' ? await io.stdin() : read(x.file), end); } catch (e) { if (!(e instanceof Fail)) throw e; } reading.set(x.file, l); } const l = reading.get(x.file).shift(); if (l != null) later1.push({ s: l + end }); break; }
          case 's': if (await swapped(x)) { did = true; if (x.eval) { const s = await shell(space); space = s.endsWith(end) ? s.slice(0, -1) : s; } if (x.p) print(space); if (x.file) print(space, target(x.file)); } break;
          case 'w': print(space, target(x.file)); break;
          case 'W': first(target(x.file)); break;
          case 'y': space = [...space].map((c) => x.map.get(c) ?? c).join(''); break;
          case 'z': space = ''; break;
          default:
        }
        if (gone) break;
      }
      if (!gone && !quiet) print(space);
      if (over != null) flush();
    }
    flush();
    if (over != null && o.i) { while (at < lines.length) out.write(lines[at++]); }
    close();
    return over || code;
  }

  /* ------------------------------------------------------------------
     diff and cmp. The way through two files is the one GNU diff finds: from both ends to a point in the
     middle, over and over, and then every change is moved as far down as it goes
     ------------------------------------------------------------------ */
  function changes(a, b) { // of two lists of numbers: which lines of each have no partner in the other
    const did = [a, b].map((l) => new Uint8Array(l.length + 1)), l = [a, b], count1 = l.map((x) => { const n = new Map(); x.forEach((v) => n.set(v, (n.get(v) || 0) + 1)); return n; }), kept = [[], []];
    for (const f of [0, 1]) { // lines that are only here, and what many others are like in the middle of those, aren't looked at
      const n = l[f].length, d = new Uint8Array(n + 1);
      let many = 5;
      for (let t = Math.floor(n / 64); (t >>= 2) > 0;) many *= 2;
      l[f].forEach((v, i) => { const c = count1[1 - f].get(v) || 0; d[i] = !c ? 1 : c > many ? 2 : 0; });
      for (let i = 0; i < n; i++) {
        if (d[i] === 2) { d[i] = 0; continue; }
        if (!d[i]) continue;
        let j = i, maybe = 0;
        for (; j < n && d[j]; j++) if (d[j] === 2) maybe++;
        while (j > i && d[j - 1] === 2) { d[--j] = 0; maybe--; }
        const len = j - i;
        if (maybe * 4 > len) { while (j > i) if (d[--j] === 2) d[j] = 0; } else {
          let least = 1, run = 0;
          for (let t = len >> 2; (t >>= 2) > 0;) least *= 2;
          least++;
          for (j = 0; j < len; j++) if (d[i + j] !== 2) run = 0; else if (++run === least) j -= run; else if (run > least) d[i + j] = 0;
          const tidy = (at) => { run = 0; for (j = 0; j < len; j++) { const k = at(j); if (j >= 8 && d[k] === 1) break; if (d[k] === 2) { run = 0; d[k] = 0; } else if (!d[k]) run = 0; else run++; if (run === 3) break; } };
          tidy((x) => i + x);
          i += len - 1;
          tidy((x) => i - x);
        }
      }
      for (let i = 0; i < n; i++) if (d[i]) did[f][i] = 1; else kept[f].push(i);
    }
    const [x, y] = kept, same = (i, j) => a[x[i]] === b[y[j]], off = y.length + 1, fd = new Int32Array(x.length + y.length + 3), bd = new Int32Array(x.length + y.length + 3);
    const middle = (x0, x1, y0, y1) => {
      const least = x0 - y1, most = x1 - y0, fm = x0 - y0, bm = x1 - y1, odd = (fm - bm) & 1;
      let f0 = fm, f1 = fm, b0 = bm, b1 = bm;
      fd[fm + off] = x0; bd[bm + off] = x1;
      for (;;) {
        if (f0 > least) fd[--f0 - 1 + off] = -1; else ++f0;
        if (f1 < most) fd[++f1 + 1 + off] = -1; else --f1;
        for (let d = f1; d >= f0; d -= 2) { const lo = fd[d - 1 + off], hi = fd[d + 1 + off]; let i = lo < hi ? hi : lo + 1; while (i < x1 && i - d < y1 && same(i, i - d)) i++; fd[d + off] = i; if (odd && b0 <= d && d <= b1 && bd[d + off] <= i) return [i, i - d]; }
        if (b0 > least) bd[--b0 - 1 + off] = 2 ** 30; else ++b0;
        if (b1 < most) bd[++b1 + 1 + off] = 2 ** 30; else --b1;
        for (let d = b1; d >= b0; d -= 2) { const lo = bd[d - 1 + off], hi = bd[d + 1 + off]; let i = lo < hi ? lo : hi - 1; while (i > x0 && i - d > y0 && same(i - 1, i - d - 1)) i--; bd[d + off] = i; if (!odd && f0 <= d && d <= f1 && i <= fd[d + off]) return [i, i - d]; }
      }
    };
    for (const todo = [[0, x.length, 0, y.length]]; todo.length;) {
      let [x0, x1, y0, y1] = todo.pop();
      while (x0 < x1 && y0 < y1 && same(x0, y0)) { x0++; y0++; }
      while (x0 < x1 && y0 < y1 && same(x1 - 1, y1 - 1)) { x1--; y1--; }
      if (x0 === x1) while (y0 < y1) did[1][y[y0++]] = 1; else if (y0 === y1) while (x0 < x1) did[0][x[x0++]] = 1; else { const [i, j] = middle(x0, x1, y0, y1); todo.push([i, x1, j, y1], [x0, i, y0, j]); }
    }
    for (const f of [0, 1]) { // the same lines may be the last ones of the change instead of the first
      const c = did[f], other = did[1 - f], v = l[f], end = v.length;
      for (let i = 0, j = 0; ;) {
        while (i < end && !c[i]) { while (other[j++]); i++; }
        if (i === end) break;
        let from = i, with1, len;
        while (c[++i]);
        while (other[j]) j++;
        do {
          len = i - from;
          while (from && v[from - 1] === v[i - 1]) { c[--from] = 1; c[--i] = 0; while (c[from - 1]) from--; while (other[--j]); }
          with1 = other[j - 1] ? i : end;
          while (i !== end && v[from] === v[i]) { c[from++] = 0; c[i++] = 1; while (c[i]) i++; while (other[++j]) with1 = i; }
        } while (len !== i - from);
        while (with1 < i) { c[--from] = 1; c[--i] = 0; while (other[--j]); }
      }
    }
    const list = []; // [from, to] in the one and in the other
    for (let i = 0, j = 0; i < a.length || j < b.length;) { if (!did[0][i] && !did[1][j]) { i++; j++; continue; } const h = [i, i, j, j]; while (did[0][i]) i++; while (did[1][j]) j++; h[1] = i; h[3] = j; list.push(h); }
    return list;
  }
  const untab = (l, tab = 8) => { let s = ''; for (const c of l) s += c === '\t' ? ' '.repeat(tab - (cells(s) % tab)) : c; return s; };
  const FACES = { hd: '1', ln: '36', de: '31', ad: '32' }; // the colours of diff: the names, the numbers, what went and what came
  async function diff(io, args) {
    const [o, rest] = io.opts('uqrsiEZbwBcC:U:yW:NaptTdI:efnx:X:S:L:PF:D:Hv0123456789α::β::γ::δεζ:η:θικλ:μ:ν:ξ:ο:π:ρ:σ:υ:φ:χ:ψτ', {
      unified: 'β', context: 'γ', brief: 'q', recursive: 'r', 'report-identical-files': 's', 'ignore-case': 'i', 'ignore-tab-expansion': 'E', 'ignore-trailing-space': 'Z', 'ignore-space-change': 'b', 'ignore-all-space': 'w', 'ignore-blank-lines': 'B', 'ignore-matching-lines': 'I', 'side-by-side': 'y', width: 'W', 'new-file': 'N', text: 'a', 'expand-tabs': 't', 'initial-tab': 'T', minimal: 'd', color: 'α', normal: 'ψ', 'left-column': 'δ', 'suppress-common-lines': 'ε', label: 'L',
      ed: 'e', 'forward-ed': 'f', rcs: 'n', exclude: 'x', 'exclude-from': 'X', 'starting-file': 'S', 'unidirectional-new-file': 'P', 'show-c-function': 'p', 'show-function-line': 'F', ifdef: 'D', tabsize: 'ζ', palette: 'η', 'no-dereference': 'θ', 'strip-trailing-cr': 'ι', 'suppress-blank-empty': 'κ', 'from-file': 'λ', 'to-file': 'μ', 'line-format': 'ν', 'old-line-format': 'ξ', 'new-line-format': 'ο', 'unchanged-line-format': 'π', 'old-group-format': 'ρ', 'new-group-format': 'σ', 'unchanged-group-format': 'υ', 'changed-group-format': 'φ', 'ignore-file-name-case': 'τ', 'no-ignore-file-name-case': '', 'speed-large-files': 'H', 'horizon-lines': 'χ', binary: '', version: 'v',
    }), tryHelp = "diff: Try 'diff --help' for more information.\n", wrong = (text) => { throw new Usage(`diff: ${text}\n${tryHelp}`, 2); };
    if (o.v) return io.run(['diff', '--version']);
    if (o.λ != null && o.μ != null) stop(io, '--from-file and --to-file both specified', 2);
    if (o.λ == null && o.μ == null && rest.length !== 2) wrong(rest.length < 2 ? `missing operand after ${curly(rest[0] ?? 'diff')}` : `extra operand ${curly(rest[2])}`);
    const all1 = o.all || [], size = (v, what) => (/^\d+$/.test(v) ? +v : wrong(`invalid ${what} length ${curly(v)}`)), many = (k) => all1.filter(([x]) => x === k).map(([, v]) => v), forms = [...'ρσυφνξοπ'].some((k) => o[k] != null) || o.D != null;
    const styles = [o.y && 'y', (o.u || o.U != null || o.β) && 'u', (o.c || o.C != null || o.γ) && 'c', o.e && 'e', o.f && 'f', o.n && 'n', forms && 'if', o.ψ && ' '].filter(Boolean), how = (styles[0] || '').trim();
    if (styles.length > 1) wrong('conflicting output style options');
    if (o.α && o.α !== true && !/^(always|never|auto)$/.test(o.α)) wrong(`invalid color ${curly(o.α)}`);
    const digits = all1.reduce((n, [k], i) => (/\d/.test(k) ? (i && /\d/.test(all1[i - 1][0]) ? n : '') + k : n), ''), told = o.U ?? o.C ?? [o.β, o.γ].find((v) => typeof v === 'string');
    const near = how === 'u' || how === 'c' ? (told == null ? +(digits || 3) : Math.max(size(told, 'context'), +digits)) : 0, wide = o.W == null ? 130 : +o.W || stop(io, `invalid width ${curly(o.W)}\n${tryHelp.trim()}`, 2), tab = o.ζ == null ? 8 : +o.ζ || stop(io, `invalid tabsize ${curly(o.ζ)}\n${tryHelp.trim()}`, 2);
    const given = args.slice(); // the options as they were typed, for the line above each pair of files
    for (let i = given.length - 1, k = rest.length - 1; i >= 0 && k >= 0; i--) if (given[i] === rest[k]) { given.splice(i, 1); k--; }
    const faces = { ...FACES, ...Object.fromEntries((o.η || '').split(':').filter(Boolean).map((p) => p.split('='))) }, coloured = o.α === 'always' || (io.tty && o.α !== 'never'), tone = (c, s) => (coloured ? `\x1b[${faces[c]}m${s}\x1b[0m` : s), ignored = many('I').map((v) => new Pattern(v, { more: false })), headed = o.F != null ? new Pattern(o.F, { more: false }) : o.p ? new Pattern('^[[:alpha:]$_]', { more: false }) : null;
    let skips = many('x');
    for (const f of many('X')) { try { skips = skips.concat(split(f === '-' ? await io.stdin() : read(f)).filter(Boolean)); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${f}: ${e.message}`, 2); } }
    skips = skips.map((p) => { const re = core.globRe(p); return o.τ ? new RegExp(re.source, 'iu') : re; });
    const kind = (n) => (n.type === 'd' ? 'directory' : n.type === 'c' ? 'character special file' : n.type === 'l' ? 'symbolic link' : (n.size ?? (n.data || '').length) ? 'regular file' : 'regular empty file');
    const written = (f) => core.spelt('c-maybe', f, ' '); // as patch reads it
    const pair = async (p, r, top) => {
      const names = [p, r], [p1, r1] = names.map(ifOdd), none = { type: '-', data: '', at: 0, gone: true };
      let bad = false;
      const two = names.map((f, i) => { if (f === '-') return { type: '-' }; try { return get(f, !o.θ); } catch (e) { if (!(e instanceof Fail)) throw e; if ((o.N || (o.P && !i)) && e.code === 'ENOENT' && (top || !core.seen(f, false))) return none; if (!i || top || !bad) io.err(lost(f, e.message)); bad = true; return null; } });
      if (!two[0] || !two[1] || (top && two[0].gone && two[1].gone && !names.forEach((f) => io.err(lost(f, SAY.ENOENT))))) return 2;
      if (two[0] === two[1] && two[0].type === 'd') return 0;
      const isDir = two.map((n) => n.type === 'd');
      if (isDir[0] && isDir[1]) { // what only one of them has, and what differs
        if (how === 'if') { io.err('-D option not supported with directories'); return 2; }
        const [a, b] = two.map((n) => new Map([...listed(n)].filter(([k]) => !skips.some((re) => re.test(k)))));
        let code = 0;
        for (const k of [...new Set([...a.keys(), ...b.keys()])].sort(byName)) {
          if (top && o.S != null && byName(k, o.S) < 0) continue;
          const [x, y] = [a.get(k), b.get(k)], [f, g] = names.map((d) => joined(d, k));
          if ((!x || !y) && !o.N && !(o.P && !x)) { io.line(`Only in ${x ? p1 : r1}: ${ifOdd(k)}`); code = Math.max(code, 1); } else if (x?.type === 'd' && y?.type === 'd' && !o.r) io.line(`Common subdirectories: ${ifOdd(f)} and ${ifOdd(g)}`); else if (x && y && (x.type === 'd') !== (y.type === 'd')) { io.line(`File ${ifOdd(f)} is a ${kind(x)} while file ${ifOdd(g)} is a ${kind(y)}`); code = Math.max(code, 1); } else code = Math.max(code, await pair(f, g, false));
        }
        return code;
      }
      if (isDir[0]) return pair(joined(p, base(r)), r, top);
      if (isDir[1]) return pair(p, joined(r, base(p)), top);
      if (two.some((n) => n.type === 'l')) { const [x, y] = two; if (x.type === y.type) { if (x.to === y.to) return 0; io.line(`Symbolic links ${curly(p)} -> ${curly(x.to)} and ${curly(r)} -> ${curly(y.to)} differ`); } else io.line(`File ${p1} is a ${kind(x)} while file ${r1} is a ${kind(y)}`); return 1; }
      const both = [];
      for (const [k, f] of names.entries()) { try { both.push(two[k].gone ? '' : f === '-' ? await io.stdin() : read(f)); } catch (e) { io.err(lost(f, e.message)); } }
      if (both.length < 2) return 2;
      if (o.ι) both.forEach((t, i) => { both[i] = t.replace(/\r\n/g, '\n'); });
      const label = many('L'), both1 = `Files ${label[0] == null ? p1 : ifOdd(label[0])} and ${label[1] == null ? r1 : ifOdd(label[1])}`, same = () => { if (o.s) io.line(`${both1} are identical`); return 0; };
      const cut = both.map((t, i) => /[ef]/.test(how) && t && !t.endsWith('\n') && names[i]).filter(Boolean); // these can't say that the last line has no end
      if (both[0] === both[1] && (how !== 'y' || o.q)) return same();
      if (cut.length) both.forEach((t, i) => { both[i] = t && t.replace(/\n?$/, '\n'); });
      if (!o.a && both.some((t) => /\0/.test(t))) { io.line(both[0] === both[1] ? `Files ${p1} and ${r1} are identical` : o.q ? `${both1} differ` : `Binary files ${p1} and ${r1} differ`); return both[0] === both[1] ? 0 : 1; }
      const key = (l) => { let s = l; if (o.i) s = s.toLowerCase(); if (o.w) return s.replace(/\s+/g, ''); if (o.b) s = s.replace(/\s+$/, '').replace(/\s+/g, ' '); else if (o.Z) s = s.replace(/\s+$/, ''); else if (o.E) s = untab(s, tab); return s; };
      const ids = new Map(), [a, b] = both.map((t) => lined(t)), nums = [a, b].map((l) => l.map((x) => { const k = key(x); if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); })), all = changes(nums[0], nums[1]);
      const dull = (h) => (o.B || ignored.length) && [...a.slice(h[0], h[1]), ...b.slice(h[2], h[3])].every((l) => (o.B && !l.replace(o.w || o.b || o.Z ? /\s/g : /\n/g, '')) || ignored.some((re) => re.test(l.replace(/\n$/, ''))));
      if (!all.some((h) => !dull(h)) && (how !== 'y' || o.q) && !cut.length) return same();
      if (o.q) { io.line(`${both1} differ`); return 1; }
      const put1 = (sign, l, c, gap = ' ') => { const s = l.replace(/\n$/, ''), mark = o.κ && !s && !sign.trim() ? '' : (o.T && sign + gap === ' ' ? '' : sign) + (o.T ? '\t' : gap); io.out(`${tone1(c, mark + (o.t ? untab(s, tab) : s))}\n${l.endsWith('\n') ? '' : '\\ No newline at end of file\n'}`); }, tone1 = (c, s) => (c ? tone(c, s) : s);
      if (!top) io.line(tone('hd', `diff ${[...given.map(ifOdd), ...names.map((f, i) => label[i] ?? written(f))].join(' ')}`));
      if (how === 'y') return sideBySide(io, a, b, all, wide, o);
      if (how === 'if') return woven(io, a, b, all, o);
      if (/[efn]/.test(how)) { asScript(io, a, b, all.filter((h) => !dull(h)), how); cut.forEach((f) => io.err(`${f}: No newline at end of file\n`)); return cut.length ? 2 : 1; }
      if (!how) {
        const span = (x, y) => (y - x > 1 ? `${x + 1},${y}` : String(y > x ? y : x));
        for (const h of all) { if (dull(h)) continue; const [i, i2, j, j2] = h; io.line(tone('ln', `${span(i, i2)}${i === i2 ? 'a' : j === j2 ? 'd' : 'c'}${span(j, j2)}`)); a.slice(i, i2).forEach((l) => put1('<', l, 'de')); if (i !== i2 && j !== j2) io.line('---'); b.slice(j, j2).forEach((l) => put1('>', l, 'ad')); }
        return 1;
      }
      const head = (k) => label[k] ?? `${written(names[k])}\t${strftime('%Y-%m-%d %H:%M:%S.%N %z', names[k] === '-' ? clock() : two[k].at)}`, marks = how === 'u' ? ['---', '+++'] : ['***', '---'];
      io.line(tone('hd', `${marks[0]} ${head(0)}`));
      io.line(tone('hd', `${marks[1]} ${head(1)}`));
      const groups = [];
      for (const h of all) { const g = groups[groups.length - 1], l = g?.[g.length - 1]; if (g && h[0] - l[1] <= (dull(h) !== dull(l) || dull(h) ? near : 2 * near)) g.push(h); else groups.push([h]); }
      for (const g of groups.filter((x) => x.some((h) => !dull(h)))) {
        const l = g[g.length - 1], i0 = Math.max(0, g[0][0] - near), j0 = Math.max(0, g[0][2] - near), i9 = Math.min(a.length, l[1] + near), j9 = Math.min(b.length, l[3] + near);
        let up = headed ? i0 - 1 : -1; // -p: the function it is in
        while (up >= 0 && !headed.test(a[up].replace(/\n$/, ''))) up--;
        const where = up < 0 ? '' : ` ${a[up].replace(/\n$/, '').slice(0, 40).trimEnd()}`;
        if (how === 'u') {
          const part1 = (x, y) => (y - x === 1 ? String(x + 1) : `${y > x ? x + 1 : x},${y - x}`);
          io.line(tone('ln', `@@ -${part1(i0, i9)} +${part1(j0, j9)} @@`) + where);
          let i = i0;
          for (const [x, x2, y, y2] of g) { for (; i < x; i++) put1(' ', a[i], '', ''); a.slice(x, x2).forEach((s) => put1('-', s, 'de', '')); b.slice(y, y2).forEach((s) => put1('+', s, 'ad', '')); i = x2; }
          for (; i < i9; i++) put1(' ', a[i], '', '');
          continue;
        }
        const part1 = (x, y) => (y - x > 1 ? `${x + 1},${y}` : String(y > x ? y : x)), show = (lines, from, to, k, sign, c) => { let i = from; for (const h of g) { for (; i < h[k]; i++) put1(' ', lines[i], c); for (; i < h[k + 1]; i++) put1(h[2 - k] < h[3 - k] ? '!' : sign, lines[i], c); } for (; i < to; i++) put1(' ', lines[i], c); };
        io.line(`***************${where}`);
        io.line(tone('ln', `*** ${part1(i0, i9)} ****`));
        if (g.some((h) => h[0] < h[1])) show(a, i0, i9, 0, '-', 'de');
        io.line(tone('ln', `--- ${part1(j0, j9)} ----`));
        if (g.some((h) => h[2] < h[3])) show(b, j0, j9, 2, '+', 'ad');
      }
      return 1;
    };
    if (o.λ == null && o.μ == null) return pair(rest[0], rest[1], true);
    let code = 0;
    for (const f of rest) code = Math.max(code, await (o.λ != null ? pair(o.λ, f, true) : pair(f, o.μ, true)));
    return code;
  }
  function asScript(io, a, b, all, how) { // what an editor would have to do: -e from the end, -f from the start, -n for rcs
    const lines = (l) => { let at = 0; l.forEach((x) => { const s = x.replace(/\n$/, ''); if (how === 'e' && s === '.') { io.out(`..\n.\ns/.//\n${at < l.length - 1 ? 'a\n' : ''}`); at = -2; } else io.line(s); at++; }); return at >= 0; };
    for (const [i, i2, j, j2] of how === 'e' ? [...all].reverse() : all) {
      const both = (sep) => (i2 - i > 1 ? `${i + 1}${sep}${i2}` : String(i === i2 ? i : i2)), k = i === i2 ? 'a' : j === j2 ? 'd' : 'c';
      if (how === 'n') { if (i < i2) io.line(`d${i + 1} ${i2 - i}`); if (j < j2) { io.line(`a${i2} ${j2 - j}`); b.slice(j, j2).forEach((l) => io.out(l)); } continue; }
      io.line(how === 'e' ? both(',') + k : k + both(' '));
      if (j < j2 && lines(b.slice(j, j2))) io.line('.');
    }
  }
  function woven(io, a, b, all, o) { // both files as one: -D, and what the formats for lines and groups say
    const X = o.D, line = { old: o.ξ ?? o.ν ?? '%L', new: o.ο ?? o.ν ?? '%L', same: o.π ?? o.ν ?? '%L' }, num = (spec, v) => { const [, left, zero, w] = spec.match(/^(-)?(0)?(\d*)/), k = spec[spec.length - 1], s = k === 'd' ? String(v) : k === 'o' ? v.toString(8) : k === 'X' ? v.toString(16).toUpperCase() : v.toString(16); return left ? s.padEnd(+w) : s.padStart(+w, zero ? '0' : ' '); }, letter = (c) => (/^\\[0-7]+$/.test(c) ? String.fromCharCode(parseInt(c.slice(1), 8)) : c);
    const one = (how, l, n) => line[how].replace(/%(?:(%)|(L)|(l)|c'([^']+)'|(-?\d*[doxX])n)/g, (m, pc, L, bare, c, spec) => (pc ? '%' : L ? l : bare ? l.replace(/\n$/, '') : c ? letter(c) : num(spec, n)));
    const lines = (l, from, to, how) => l.slice(from, to).map((x, k) => one(how, x, from + k + 1)).join('');
    const changed = o.φ ?? (X == null ? (o.ρ ?? '%<') + (o.σ ?? '%>') : `#ifndef ${X}\n%<#else /* ${X} */\n%>#endif /* ${X} */\n`), GROUP = { old: o.ρ ?? o.φ ?? (X == null ? '%<' : `#ifndef ${X}\n%<#endif /* ! ${X} */\n`), new: o.σ ?? o.φ ?? (X == null ? '%>' : `#ifdef ${X}\n%>#endif /* ${X} */\n`), changed, same: o.υ ?? '%=' };
    const group = (how, [i, i2, j, j2]) => {
      const at = (k) => { const [x, y] = /[a-z]/.test(k) ? [i, i2] : [j, j2]; return { e: x, f: x + 1, l: y, m: y + 1, n: y - x }[k.toLowerCase()]; }, val = (v) => (/^\d+$/.test(v) ? +v : at(v));
      const say = (t) => t.replace(/%(?:(%)|(<)|(>)|(=)|c'([^']+)'|\(([^=]+)=([^?]+)\?([^:]*):([^)]*)\)|(-?\d*[doxX])([eflmnEFLMN]))/g, (m, pc, lt, gt, eq, c, x, y, yes, no1, spec, k) => (pc ? '%' : lt ? lines(a, i, i2, 'old') : gt ? lines(b, j, j2, 'new') : eq ? lines(a, i, i2, 'same') : c ? letter(c) : x ? say(val(x) === val(y) ? yes : no1) : num(spec, at(k))));
      io.out(say(GROUP[how]));
    };
    let i = 0, j = 0;
    for (const h of [...all, [a.length, a.length, b.length, b.length]]) { if (h[0] > i) group('same', [i, h[0], j, h[2]]); if (h[0] < h[1] || h[2] < h[3]) group(h[0] === h[1] ? 'new' : h[2] === h[3] ? 'old' : 'changed', h); i = h[1]; j = h[3]; }
    return all.length ? 1 : 0;
  }
  function sideBySide(io, a, b, all, wide, o) {
    const t = o.t ? 1 : 8, g = t + 3, raw = (wide >> 1) + (g >> 1) + (wide & g & 1), off = raw - (raw % t), half = off <= 3 || wide <= off ? 0 : Math.min(off - 3, wide - off), second = half ? off : wide;
    const gap = (from, to) => { let s = ''; if (!o.t) for (let tab = from + 8 - (from % 8); tab <= to; tab += 8) { s += '\t'; from = tab; } return s + ' '.repeat(Math.max(0, to - from)); };
    const part = (l) => { let s = '', at = 0, col = 0; for (const c of l.replace(/\n$/, '')) { if (c === '\t') { const n = 8 - (at % 8); if (at === col) { if (o.t) { const to = Math.min(half, col + n); s += ' '.repeat(to - col); col = to; } else if (col + n < half) { col += n; s += c; } } at += n; continue; } const w = cells(c); if (at + w <= half) { s += c; col = at + w; } at += w; } return [s, col]; };
    const row = (x, sign, y) => {
      let [s, col] = x == null ? ['', 0] : part(x), nl = x != null && x.endsWith('\n');
      if (sign !== ' ') { const at = Math.floor((half + second - 1) / 2); if (sign === '|' && nl !== y.endsWith('\n')) sign = nl ? '/' : '\\'; s += gap(col, at) + sign; col = Math.max(col, at) + 1; }
      if (y != null) { nl ||= y.endsWith('\n'); if (y[0] !== '\n') s += gap(col, second) + part(y)[0]; }
      io.out(s + (nl ? '\n' : ''));
    };
    let i = 0, j = 0;
    const common = (to) => { for (; i < to; i++, j++) if (!o.ε) row(a[i], o.δ ? '(' : ' ', o.δ ? null : b[j]); };
    for (const [x, x2, y, y2] of all) { common(x); while (i < x2 && j < y2) row(a[i++], '|', b[j++]); while (i < x2) row(a[i++], '<', null); while (j < y2) row(null, '>', b[j++]); }
    common(a.length);
    return all.length ? 1 : 0;
  }
  async function cmp(io) {
    const [o, rest] = io.opts('bi:ln:s', { 'print-bytes': 'b', 'ignore-initial': 'i', verbose: 'l', bytes: 'n', quiet: 's', silent: 's' }), wrong = (text) => { throw new Usage(`cmp: ${text}\ncmp: Try 'cmp --help' for more information.\n`, 2); };
    if (!rest.length) wrong(`missing operand after ${curly('cmp')}`);
    if (rest.length > 4) wrong(`extra operand ${curly(rest[4])}`);
    const [p, r = '-', s1, s2] = rest, size = (v, what) => { const n = amount(v); return n >= 0 ? n : wrong(`invalid --${what} value ${curly(v)}`); }, skip = o.i != null ? o.i.split(':').map((v) => size(v, 'ignore-initial')) : [s1, s2].map((v) => size(v || '0', 'ignore-initial')), most = o.n == null ? Infinity : size(o.n, 'bytes'), two = [];
    if (skip.length < 2) skip.push(skip[0]);
    for (const f of [p, r]) { try { if (f !== '-' && get(f).type === 'd') stop(io, lost(f, SAY.EISDIR), 2); two.push(toBytes(f === '-' ? await io.stdin() : read(f))); } catch (e) { if (!(e instanceof Fail)) throw e; if (!o.s || e.code !== 'ENOENT') io.err(lost(f, e.message)); return 2; } }
    const [a, b] = two.map((t, k) => t.slice(skip[k], skip[k] + most)), n = Math.min(a.length, b.length), show = (c) => { const d = c.charCodeAt(0), low = d & 127, s = low < 32 ? `^${String.fromCharCode(low + 64)}` : low === 127 ? '^?' : String.fromCharCode(low); return (d > 127 ? 'M-' : '') + s; }, oct = (c) => c.charCodeAt(0).toString(8).padStart(3);
    let any = false, nl = 1;
    const wide = String([p, r].includes('-') ? '9'.repeat(19) : Math.min(a.length, b.length)).length;
    for (let i = 0; i < n; i++) {
      if (a[i] === b[i]) { if (a[i] === '\n') nl++; continue; }
      if (o.s) return 1;
      if (!o.l) { io.line(`${p} ${r} differ: byte ${i + 1}, line ${nl}${o.b ? ` is ${oct(a[i])} ${show(a[i])} ${oct(b[i])} ${show(b[i])}` : ''}`); return 1; }
      any = true;
      io.line(o.b ? `${String(i + 1).padStart(wide)} ${oct(a[i])} ${show(a[i]).padEnd(4)} ${oct(b[i])} ${show(b[i])}` : `${String(i + 1).padStart(wide)} ${oct(a[i])} ${oct(b[i])}`);
    }
    if (a.length === b.length) return any ? 1 : 0;
    if (!o.s) { const short = a.length < b.length ? 0 : 1, had = [a, b][short]; io.fds.err.write(`cmp: EOF on ${curly([p, r][short])}${had.length ? ` after byte ${had.length}${o.l ? '' : `, ${had.endsWith('\n') ? 'line' : 'in line'} ${had.endsWith('\n') ? nl - 1 : nl}`}` : ' which is empty'}\n`); }
    return 1;
  }

  /* ------------------------------------------------------------------
     xargs
     ------------------------------------------------------------------ */
  async function xargs(io) {
    const o = {}, { args } = io, VALUE = { 'max-args': 'n', replace: 'I', delimiter: 'd', 'max-lines': 'L', 'max-procs': 'P', 'max-chars': 's', 'arg-file': 'a', eof: 'E', 'process-slot-var': 'S' }, FLAG = { null: '0', 'show-limits': 'l', 'no-run-if-empty': 'r', verbose: 't', interactive: 'p', exit: 'x', 'open-tty': 'o' };
    const WAS = { n: '--max-args', L: '--max-lines', I: '--replace' }, NOW = { n: '--max-args/-n', L: '--max-lines/-l', I: '--replace/-I/-i' };
    const wrong = (text) => { throw new Usage(`xargs: ${text}\n${help(io)}`, 1); }, say = (text) => io.fds.err.write(`xargs: ${text}\n`);
    const set = (k, v, short) => { for (const r of k in WAS ? 'ILn' : '') if (r !== k && o[r] != null && !(k === 'n' && r === 'I' && v === '1')) { say(`warning: options ${WAS[r]} and ${short === 'L' ? '-L' : NOW[k]} are mutually exclusive, ignoring previous ${WAS[r]} value`); delete o[r]; } o[k] = v; };
    let i = 0;
    for (; i < args.length && args[i][0] === '-' && args[i] !== '-'; i++) {
      if (args[i] === '--') { i++; break; }
      if (args[i] === '--help') throw new Usage(manual('xargs'), 0);
      const long = /^--([^=]+)(?:=([^]*))?$/.exec(args[i]);
      if (long) { const n = (l) => l[Object.keys(l).find((k) => k.startsWith(long[1]))], v = n(VALUE), f = n(FLAG); if (v) { const x = long[2] ?? (v === 'I' ? '{}' : v === 'L' ? '1' : v === 'E' ? null : args[++i]); if (x === undefined) wrong(`option '${args[i - 1]}' requires an argument`); set(v, x); } else if (f) o[f] = true; else wrong(`unrecognized option '${args[i]}'`); continue; }
      for (let j = 1; j < args[i].length; j++) {
        const c = args[i][j], left = args[i].slice(j + 1);
        if (/[0rtpxo]/.test(c)) { o[c] = true; continue; }
        if (/[iel]/.test(c)) { set({ i: 'I', e: 'E', l: 'L' }[c], left || { i: '{}', e: null, l: '1' }[c]); break; }
        if (!/[nIdLPsaE]/.test(c)) wrong(`invalid option -- '${c}'`);
        const v = left || args[++i];
        if (v == null) wrong(`option requires an argument -- '${c}'`);
        set(c, v, c);
        break;
      }
    }
    const taken = Object.entries(core.environ()).reduce((n, [k, v]) => n + bytes(`${k}=${v}`) + 1, 0), LIMIT = 2095104 - taken; // what a command line has room for here, beside the variables
    for (const [k, least, most] of [['n', 1], ['L', 1], ['P', 0], ['s', 1, LIMIT]]) {
      if (o[k] == null) continue;
      if (!/^[-+]?\d+$/.test(o[k])) wrong(`invalid number "${o[k]}" for -${k} option`);
      const no = +o[k] < least ? `value ${o[k]} for -${k} option should be >= ${least}` : +o[k] > most ? `value ${o[k]} for -${k} option should be <= ${most}` : '';
      if (no && k !== 's') wrong(no);
      if (no) { say(no); o.s = +o.s < 1 ? 1 : most; }
    }
    if (o.S != null) { if (o.S.includes('=')) stop(io, "option --process-slot-var may not be set to a value which includes `='"); if (!o.S) stop(io, 'failed to unset environment variable : Invalid argument'); }
    if (o.d != null && !o[0] && !(o.d.length === 1 && bytes(o.d) === 1)) {
      const [, how, digits, more] = /^\\(?:(x|(?=[0-7]))([\da-f]*)|[abfnrtv\\])([^]*)$/i.exec(o.d) || [], bad = how != null && (how ? digits : /^[0-7]*/.exec(digits)[0]), rest = how ? more : how != null ? digits.slice(bad.length) + more : more;
      if (o.d[0] !== '\\') stop(io, `Invalid input delimiter specification ${o.d}: the delimiter must be either a single character or an escape sequence starting with \\.`);
      if (more == null) stop(io, `Invalid escape sequence ${o.d} in input delimiter specification.`);
      if (rest) stop(io, `Invalid escape sequence ${o.d} in input delimiter specification; trailing characters ${rest} not recognised.`);
      if (how != null && parseInt(bad || '0', how ? 16 : 8) > 255) stop(io, `Invalid escape sequence ${o.d} in input delimiter specification; character values must not exceed ${how ? 'ff' : '377'}.`);
    }
    if (o.E != null && (o[0] || o.d != null)) say('warning: the -E option has no effect if -0 or -d is used.\n');
    const cmd = args.slice(i).length ? args.slice(i) : ['echo'];
    if (o.l) {
      io.fds.err.write(`Your environment variables take up ${taken} bytes\nPOSIX upper limit on argument length (this system): ${LIMIT}\nPOSIX smallest allowable upper limit on argument length (all systems): 4096\nMaximum length of command we could actually use: ${LIMIT - taken}\nSize of command buffer we are actually using: ${+o.s || 131072}\nMaximum parallelism (--max-procs must be no greater): 2147483647\n`);
      if (io.fds.in.tty && o.a == null) io.fds.err.write(`\nExecution of xargs will continue now, and it will try to read its input and run commands; if this is not what you wanted to happen, please type the end-of-file keystroke.\n${o.r ? '' : `Warning: ${cmd[0]} will be run at least once.  If you do not want that to happen, then press the interrupt keystroke.\n`}`);
    }
    let text = '';
    if (o.a != null && o.a !== '-') { try { if (get(o.a).type !== 'd') text = read(o.a); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `Cannot open input file ${curly(o.a)}: ${e.message}`); } } else text = await io.stdin();
    const items = [], ends = []; // ends: how many there were at the end of each line
    if (o.d != null || o[0]) { const d = o.d == null ? '\0' : escapes(o.d, 'printf')[0] ?? '\0'; items.push(...split(text, d)); items.forEach((_, k) => ends.push(k + 1)); } else {
      let word = null, k = 0;
      const lineAt = () => { if (items.length > (ends[ends.length - 1] || 0)) ends.push(items.length); };
      if (o.I != null) for (const l of split(text)) { const s = unquote(io, l.replace(/^[ \t]+/, '')); if (s) items.push(s); } else {
        for (; k < text.length; k++) {
          const c = text[k];
          if (c === '\n' || c === ' ' || c === '\t') { if (word != null) { items.push(word); word = null; if (c === '\n') lineAt(); } continue; } // a blank at its end makes a line go on
          word ??= '';
          if (c === '\\') { word += text[++k] ?? ''; continue; }
          if (c === '"' || c === "'") { const e = text.indexOf(c, k + 1), nl = text.indexOf('\n', k + 1); if (e < 0 || (nl >= 0 && nl < e)) { word = null; items.bad = c; break; } word += text.slice(k + 1, e); k = e; continue; }
          word += c;
        }
        if (word != null) items.push(word);
        lineAt();
      }
      if (text.includes('\0')) { io.fds.err.write('xargs: WARNING: a NUL character occurred in the input.  It cannot be passed through in the argument list.  Did you mean to use the --null option?\n'); items.forEach((x, n) => { [items[n]] = x.split('\0'); }); }
    }
    if (o.E != null && !o[0] && o.d == null) { const e = items.indexOf(o.E); if (e >= 0) { items.length = e; while (ends.length && ends[ends.length - 1] > e) ends.pop(); if (e && ends[ends.length - 1] !== e) ends.push(e); } }
    let runs = [];
    const room = (+o.s || 131072) - cmd.reduce((n, a) => n + bytes(a) + 1, 0), long = o.I != null ? -1 : items.findIndex((x) => bytes(x) >= room);
    if (room < 0) stop(io, 'cannot fit single argument within argument list size limit');
    if (long >= 0) { items.length = long; items.bad = 'long'; } // what is in front of it still runs
    if (o.I != null) { runs = items.map((x) => cmd.map((a) => a.split(o.I).join(x))); const k = runs.findIndex((r) => r.reduce((n, a) => n + bytes(a) + 1, 0) > (+o.s || 131072)); if (k >= 0) { runs.length = k; items.bad = 'list'; } } else {
      const groups = o.L != null ? ends.reduce((g, e, k) => { if (k % o.L === 0) g.push([]); g[g.length - 1].push(...items.slice(ends[k - 1] || 0, e)); return g; }, []) : o.n != null ? items.reduce((g, x, k) => { if (k % o.n === 0) g.push([]); g[g.length - 1].push(x); return g; }, []) : [items];
      for (const g of groups) { let now = [], size = 0; for (const x of g) { if (now.length && size + bytes(x) + 1 > room) { if (o.L != null || (o.x && o.n != null)) { items.bad = 'list'; break; } runs.push([...cmd, ...now]); now = []; size = 0; } now.push(x); size += bytes(x) + 1; } if (items.bad === 'list') break; if (now.length || !items.length) runs.push([...cmd, ...now]); }
      if (!items.length) runs = o.r || items.bad ? [] : [cmd];
    }
    const me = core.inner(core.task);
    let code = 0;
    me.mute = true;
    const complain = () => { cried = true; say(items.bad === 'long' ? 'argument line too long' : items.bad === 'list' ? 'argument list too long' : `unmatched ${items.bad === '"' ? 'double' : 'single'} quote; by default quotes are special to xargs unless you use the -0 option`); };
    let cried = false;
    for (const [k, argv] of runs.entries()) {
      if (items.bad && items.bad !== 'list' && k === runs.length - 1) complain(); // the last command has only just started then
      if (o.t || o.p) io.fds.err.write(argv.map((a) => (/^[\w@%+=:,./-]+$/.test(a) ? a : q(a))).join(' ') + (o.p ? '' : '\n'));
      if (o.p && !/^y/i.test(await io.ask('?...'))) continue;
      const no = core.refused(io, argv[0], 'failed to run command ');
      if (no) return no;
      const c = await io.run(o.S ? ['env', `${o.S}=${+o.P ? k % o.P : 0}`, ...argv] : argv, '');
      if (me.fallenBy) { io.fds.err.write(`xargs: ${argv[0]}: terminated by signal ${core.SIGNALS.indexOf(me.fallenBy) + 1}\n`); return 125; }
      if (c === 255) { io.fds.err.write(`xargs: ${argv[0]}: exited with status 255; aborting\n`); return 124; }
      if (c) code = 123;
    }
    if (items.bad && !cried) complain();
    return items.bad ? 1 : code;
  }
  function unquote(io, l) { // a line for -I: one argument, without its quotes
    let s = '';
    for (let k = 0; k < l.length; k++) { const c = l[k]; if (c === '\\') { s += l[++k] ?? ''; continue; } if (c === '"' || c === "'") { const e = l.indexOf(c, k + 1); if (e < 0) stop(io, `unmatched ${c === '"' ? 'double' : 'single'} quote; by default quotes are special to xargs unless you use the -0 option`); s += l.slice(k + 1, e); k = e; continue; } s += c; }
    return s;
  }

  /* ------------------------------------------------------------------
     nl, tac, seq, rev, fold, expand and split
     ------------------------------------------------------------------ */
  async function nl(io) {
    const [o, rest] = io.opts('b:d:f:h:i:l:n:ps:v:w:', { 'body-numbering': 'b', 'section-delimiter': 'd', 'footer-numbering': 'f', 'header-numbering': 'h', 'line-increment': 'i', 'join-blank-lines': 'l', 'number-format': 'n', 'no-renumber': 'p', 'number-separator': 's', 'starting-line-number': 'v', 'number-width': 'w' });
    let ill = false;
    const wrong = (text) => { ill = true; io.fds.err.write(`nl: ${text}\n`); }, style = (v, what) => { if (/^[atn]$/.test(v)) return v; if (v[0] === 'p') return new Pattern(v.slice(1), { more: false, by: 'nl' }); wrong(`invalid ${what} numbering style: ${curly(v)}`); return 'n'; }, num = (v, what, least) => { if (!/^[-+]?\d+$/.test(v)) stop(io, `invalid ${what}: ${curly(v)}`); if (+v < least) stop(io, `invalid ${what}: ${curly(v)}: Numerical result out of range`); return +v; };
    const how = { h: style(o.h ?? 'n', 'header'), b: style(o.b ?? 't', 'body'), f: style(o.f ?? 'n', 'footer') }, first = num(o.v ?? '1', 'starting line number', -Infinity), step = num(o.i ?? '1', 'line number increment', -Infinity), group = num(o.l ?? '1', 'line number of blank lines', 1), wide = num(o.w ?? '6', 'line number field width', 1), sep = o.s ?? '\t', form = o.n ?? 'rn';
    for (const [k, v] of o.all || []) if (k === 'n' && !/^(ln|rn|rz)$/.test(v)) wrong(`invalid line numbering format: ${curly(v)}`);
    if (ill) throw new Usage(help(io));
    const d = o.d == null ? '\\:' : o.d.length === 1 ? `${o.d}:` : o.d, none = ' '.repeat(wide + sep.length);
    let part = 'b', n = first, empty = 0;
    for await (const [, text] of io.texts(rest)) {
      let out = '';
      for (const l of split(text)) {
        const next = d && { [d.repeat(3)]: 'h', [d.repeat(2)]: 'b', [d]: 'f' }[l];
        if (next) { part = next; if (!o.p) n = first; out += '\n'; continue; }
        const s = how[part], yes = s === 'a' ? l || ++empty === group : s === 't' ? l : s === 'n' ? false : s.test(l);
        if (l || yes) empty = 0;
        if (yes) { out += `${form === 'ln' ? String(n).padEnd(wide) : form === 'rz' ? (n < 0 ? `-${String(-n).padStart(wide - 1, '0')}` : String(n).padStart(wide, '0')) : String(n).padStart(wide)}${sep}`; n += step; } else out += none;
        out += `${l}\n`;
      }
      io.out(out);
    }
  }
  async function tac(io) {
    const [o, rest] = io.opts('brs:', { before: 'b', regex: 'r', separator: 's' });
    let out = '';
    for await (const [, text] of io.texts(rest, (f, why) => io.err(why === SAY.EISDIR ? `${ifOdd(f)}: read error: Invalid argument` : `failed to open ${q(f)} for reading: ${why}`))) {
      if (o.s == null && !o.b) { out += lined(text).reverse().join(''); continue; }
      const spots = [], sep = o.s === '' ? '\0' : o.s ?? '\n';
      if (o.r) for (const m of new Pattern(sep, { more: false, by: 'tac' }).all(text)) { if (m[0]) spots.push([m.index, m.end]); } else for (let i = text.indexOf(sep); i >= 0; i = text.indexOf(sep, i + sep.length)) spots.push([i, i + sep.length]);
      const cuts = [0, ...spots.map(([a, b]) => (o.b ? a : b)), text.length];
      out += cuts.slice(1).map((c, i) => text.slice(cuts[i], c)).reverse().join('');
    }
    io.out(out);
  }
  const decimal = (s) => { const m = /^\s*([-+]?)(\d*)(\.?)(\d*)(?:[eE]([-+]?\d+))?$/.exec(s); if (!m || !(m[2] || m[4])) return null; const e = +(m[5] || 0), part = Math.max(0, m[4].length - e), long = e < 0 ? -e + (m[3] && m[4] ? 0 : 1) : Math.max(0, e - m[4].length) - (m[4] && !part ? 1 : 0); let n = BigInt(m[2] + m[4] || '0'); if (m[4].length - e < 0) n *= 10n ** BigInt(e - m[4].length); return { n: m[1] === '-' ? -n : n, part, wide: s.trim().replace(/^\+|[eE].*/g, '').length + (m[2] ? 0 : 1) - (m[3] && !m[4] ? 1 : 0) + (e ? long : 0), odd: !!m[5] }; };
  async function seq(io, args) {
    const at = args.findIndex((a, i) => /^-[\d.]/.test(a) && !/^-[fs]$|^--(format|separator)$/.test(args[i - 1] || ''));
    if (at >= 0) args.splice(at, 0, '--');
    const [o, rest] = io.opts('f:s:w', { format: 'f', separator: 's', 'equal-width': 'w' });
    io.need(rest);
    if (rest.length > 3) no(io, `extra operand ${curly(rest[3])}`);
    let f = null;
    if (o.f != null) {
      const list = [...o.f.matchAll(/%(%|[-+#0 ']*\d*(?:\.\d*)?L?([^]?))/g)], real = list.filter((m) => m[1] !== '%');
      if (!real.length) stop(io, `format ${curly(o.f)} has no % directive`);
      if (!real[0][2]) stop(io, `format ${curly(o.f)} ends in %`);
      if (!/[aefgAEFG]/.test(real[0][2])) stop(io, `format ${curly(o.f)} has unknown %${real[0][2]} directive`);
      if (real.length > 1) stop(io, `format ${curly(o.f)} has too many % directives`);
      if (o.w) no(io, 'format string may not be specified when printing equal width strings');
      f = (v) => o.f.replace(/%(%|([-+#0 ']*)(\d*)(?:\.(\d*))?L?([^]))/g, (all, m, flags, w, p, k) => (m === '%' ? '%' : figure(flags, k, +w || 0, p == null ? null : +p, { minus: v < 0, x: fraction(Math.abs(v)) })));
    }
    const v = rest.map((x) => { if (/^\s*[-+]?inf(inity)?$/i.test(x)) return { inf: x.includes('-') ? -1 : 1, part: 0, wide: 3 }; if (/^\s*[-+]?0x[\da-f]+$/i.test(x)) return { ...decimal(String(Number(x))), odd: true, wide: 0 }; const d = decimal(x); return d || no(io, `invalid ${/^\s*[-+]?nan$/i.test(x) ? "'not-a-number' argument" : 'floating point argument'}: ${curly(x)}`); }), one1 = { n: 1n, part: 0, wide: 1 };
    const [a, by, b] = v.length === 1 ? [one1, one1, v[0]] : v.length === 2 ? [v[0], one1, v[1]] : v;
    if (by.n === 0n) no(io, `invalid Zero increment value: ${curly(rest[1])}`);
    const part = Math.max(a.part, by.part), most = Math.max(part, b.part || 0), up = (x) => x.n * 10n ** BigInt(most - x.part), sep = o.s ?? '\n', wide = o.w ? Math.max(a.wide + part - a.part + (!a.part && part ? 1 : 0), b.wide + part - b.part + (b.part && !part ? -1 : 0) + (!b.part && part ? 1 : 0)) : 0;
    const show = (n) => { if (f) return f(Number(n) / 10 ** most); const s = String(n < 0n ? -n : n).padStart(most + 1, '0'), cut1 = s.slice(0, s.length - most) + (part ? `.${s.slice(s.length - most, s.length - most + part)}` : ''), sign = n < 0n ? '-' : ''; return sign + cut1.padStart(wide - sign.length, '0'); };
    if (a.inf || by.inf) stop(io, 'inf is only for the end here');
    const step = up(by), end = b.inf ? null : up(b);
    let n = up(a), out = [], any = false;
    for (let i = 0; end == null ? (b.inf > 0) === (step > 0n) : step > 0n ? n <= end : n >= end; n += step, i++) {
      out.push(show(n));
      if (out.length >= 2000) { io.out((any ? sep : '') + out.join(sep)); any = true; out = []; await breathe(); }
    }
    if (out.length || any) io.out(`${any && out.length ? sep : ''}${out.join(sep)}\n`);
  }
  async function rev(io) {
    const [o, rest] = io.opts('0', { zero: '0' }), end = o[0] ? '\0' : '\n';
    for await (const [, text] of io.texts(rest, (f, why) => { if (why === SAY.EISDIR) stop(io, `fgetwc() failed: ${why}`); io.err(`cannot open ${f}: ${why}`); })) io.out(lined(text, end).map((l) => (l.endsWith(end) ? [...l.slice(0, -1)].reverse().join('') + end : [...l].reverse().join(''))).join(''));
  }
  async function fold(io, args) {
    args.forEach((a, i) => { if (/^-\d+$/.test(a) && args[i - 1] !== '-w') args[i] = `-w${a.slice(1)}`; });
    const [o, rest] = io.opts('bcsw:', { bytes: 'b', characters: 'c', spaces: 's', width: 'w' }), wide = +(o.w ?? 80);
    if (!/^\d+$/.test(o.w ?? '80') || !wide) stop(io, `invalid number of columns: ${curly(o.w)}${wide === 0 ? ': Numerical result out of range' : ''}`);
    const col = (at, c) => (o.b ? at + bytes(c) : c === '\b' ? Math.max(0, at - 1) : c === '\r' ? 0 : c === '\t' ? at + 8 - (at % 8) : at + (o.c ? 1 : cells(c)));
    for await (const [, text] of io.texts(rest)) {
      let out = '', l = '', at = 0;
      for (const c of text) {
        if (c === '\n') { out += `${l}\n`; l = ''; at = 0; continue; }
        while (col(at, c) > wide && l) {
          const k = o.s ? Math.max(l.lastIndexOf(' '), l.lastIndexOf('\t')) + 1 : 0;
          out += `${l.slice(0, k || undefined)}\n`;
          l = k ? l.slice(k) : '';
          at = [...l].reduce((n, x) => col(n, x), 0);
        }
        at = col(at, c);
        l += c;
      }
      io.out(out + l);
    }
  }
  const stops = (io, v) => { // where the tabs are: every 4, or at 3,9,20
    const l = (v ?? '8').split(/[ ,]+/).filter(Boolean), last = /^[/+]\d+$/.test(l[l.length - 1] || '') ? l.pop() : null, n = l.map((x) => { if (!/^\d+$/.test(x)) stop(io, `tab size contains invalid character(s): ${curly(x)}`); if (!+x) stop(io, 'tab size cannot be 0'); return +x; });
    n.forEach((x, i) => { if (i && x <= n[i - 1]) stop(io, 'tab sizes must be ascending'); });
    return (at) => { if (n.length === 1 && !last) return at + n[0] - (at % n[0]); const t = n.find((x) => x > at); if (t != null) return t; if (last) { const k = +last.slice(1), from = last[0] === '+' ? n[n.length - 1] || 0 : 0; return at + k - ((at - from) % k); } return null; };
  };
  async function expand(io, args) {
    const back = io.name === 'unexpand';
    args.forEach((a, i) => { if (/^-\d/.test(a) && !/^-\w*t$/.test(args[i - 1] || '')) args[i] = `-t${a.slice(1)}`; });
    const [o, rest] = io.opts(back ? 'aft:' : 'it:', back ? { all: 'a', 'first-only': 'f', tabs: 't' } : { initial: 'i', tabs: 't' }), tab = stops(io, o.t), every = !o.f && (o.a || o.t != null);
    for await (const [, text] of io.texts(rest)) {
      io.out(lined(text).map((l) => {
        let out = '', at = 0, lead = true;
        if (!back) { for (const c of l) { if (c === '\t' && (lead || !o.i)) { const to = tab(at) ?? at + 1; out += ' '.repeat(to - at); at = to; continue; } if (c !== ' ' && c !== '\t') lead = false; out += c; at = c === '\b' ? Math.max(0, at - 1) : at + cells(c); } return out; }
        let held = [], single = false, was = true, on = true; // held: blanks that may become a tab. single: one of them, right before a stop
        for (let c of [...l, '']) {
          if (on) {
            const blank = c === ' ' || c === '\t', to = blank ? tab(at) : 0;
            if (to == null) on = false; else if (blank) {
              if (c === '\t') { at = to; if (held.length) held[0] = '\t'; } else {
                at++;
                if (!(was && at === to)) { if (at === to) single = true; held.push(c); was = true; continue; }
                held[0] = c = '\t';
              }
              held.length = +single;
            } else at = c === '\b' ? Math.max(0, at - 1) : at + cells(c);
            if (held.length > 1 && single) held[0] = '\t';
            out += held.join('');
            held = []; single = false; was = blank;
            on &&= every || blank;
          }
          out += c;
        }
        return out;
      }).join(''));
    }
  }
  async function splitUp(io, args) {
    args.forEach((a, i) => { if (/^-\d+$/.test(a) && !/^-\w*[abClnt]$/.test(args[i - 1] || '')) args[i] = `-l${a.slice(1)}`; });
    const [o, rest] = io.opts('a:b:C:l:n:dxeut:α:βγ::δ::ε:', { filter: 'ε', 'suffix-length': 'a', 'additional-suffix': 'α', bytes: 'b', 'line-bytes': 'C', lines: 'l', number: 'n', 'numeric-suffixes': 'γ', 'hex-suffixes': 'δ', 'elide-empty-files': 'e', separator: 't', verbose: 'β', unbuffered: 'u' }), how = ['l', 'b', 'C', 'n'].filter((k) => o[k] != null);
    if (how.length > 1) no(io, 'cannot split in more than one way');
    if (rest.length > 2) no(io, `extra operand ${curly(rest[2])}`);
    const [f = '-', name = 'x'] = rest, k = how[0] || 'l', end = o.t === '\\0' ? '\0' : o.t ?? '\n';
    let text;
    try { text = f === '-' ? await io.stdin() : read(f); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, e.message === SAY.EISDIR ? lost(f, e.message) : `cannot open ${q(f)} for reading: ${e.message}`); }
    const parts = [], what = { l: 'lines', b: 'bytes', C: 'bytes', n: 'chunks' }[k], value = o[k] ?? '1000', full = f === '-' || !text ? 0 : sizeOf(get(f)), big = full > bytes(text) ? [] : null; // big: how big a piece of a photo says it is
    if (k === 'n') {
      const m = /^(?:(l|r)\/)?(?:(\d+)\/)?(\d+)$/.exec(value);
      if (!m || !+m[3]) stop(io, `invalid number of chunks: ${curly(value)}`);
      const n = +m[3], all = lined(text, end);
      if (m[1] === 'r') { for (let i = 0; i < n; i++) parts.push(all.filter((_, j) => j % n === i).join('')); } else { const b = toBytes(text), size = Math.floor(b.length / n); let from = 0; for (let i = 0; i < n; i++) { let to = i === n - 1 ? b.length : (i + 1) * size + Math.min(i + 1, b.length % n); if (m[1] === 'l' && to < b.length) { to = Math.max(from, to); if (to > from) { const e = b.indexOf(end, to - 1); to = e < 0 ? b.length : e + 1; } } parts.push(fromBytes(b.slice(from, to))); from = Math.max(from, to); if (big && !m[1]) big.push(Math.floor(full / n) + (i < full % n ? 1 : 0)); } }
      if (m[2]) { io.out(parts[m[2] - 1] ?? ''); return 0; }
    } else {
      const n = amount(value);
      if (!(n > 0)) stop(io, `invalid number of ${what}: ${curly(value)}`);
      if (k === 'l') { const all = lined(text, end); for (let i = 0; i < all.length; i += n) parts.push(all.slice(i, i + n).join('')); } else if (k === 'b') { const b = toBytes(text), all = big && full / n < 5000 ? full : b.length; for (let i = 0; i < all; i += n) { parts.push(fromBytes(b.slice(i, i + n))); big?.push(Math.min(n, all - i)); } } else { let now = ''; for (const l of lined(text, end)) { let r = l; if (bytes(now) + bytes(r) > n && now) { parts.push(now); now = ''; } while (bytes(r) > n) { parts.push(piece(r, 0, n)); r = piece(r, n, bytes(r)); } now += r; } if (now) parts.push(now); }
    }
    const digits = o.d || o.γ ? '0123456789' : o.x || o.δ ? '0123456789abcdef' : 'abcdefghijklmnopqrstuvwxyz', from = typeof (o.γ ?? o.δ) === 'string' ? parseInt(o.γ ?? o.δ, o.δ ? 16 : 10) : 0, fixed = +(o.a || 0), of1 = (n, w) => { let s = ''; for (let i = 0; i < w; i++) { s = digits[n % digits.length] + s; n = Math.floor(n / digits.length); } return n ? null : s; };
    const suffix = (n) => { // aa … yz, zaaa … : the last letter says that longer ones follow
      if (fixed || from || k === 'n') { const s = of1(n + from, fixed || Math.max(2, k === 'n' ? String(parts.length - 1).length : 2)); return s ?? stop(io, 'output file suffixes exhausted'); }
      const d = digits.length;
      let w = 2, first = 0;
      for (;;) { const room = d ** (w - 1) * (d - 1); if (n - first < room) return digits[d - 1].repeat((w - 2)) + of1(n - first, w); first += room; w++; }
    };
    let n = 0;
    for (const p of parts) { if (o.e && !p) continue; const to = `${name}${suffix(n++)}${o.α || ''}`; if (o.β) io.line(o.ε ? `executing with FILE=${to}` : `creating file ${q(to)}`); if (o.ε) { const code = await io.run(['env', `FILE=${to}`, 'sh', '-c', o.ε], p); if (code) stop(io, `with FILE=${to}, exit ${code} from command: ${o.ε}`, code); continue; } try { open(to, 'w', io).write(p); if (big?.[n - 1] > bytes(p)) get(to).size = big[n - 1]; } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${to}: ${e.message}`); } }
    return 0;
  }

  /* ------------------------------------------------------------------
     awk. The program is read into a tree, and that becomes functions. Where one may have to wait, for a
     command, a key or because a loop goes on for long, it's a generator, marked with .w
     ------------------------------------------------------------------ */
  function randomFrom(seed) { // gawk's rand(), number for number: BSD's random(), shuffled through 512 places
    const s = new Int32Array(63), held = new Int32Array(512);
    s[0] = seed;
    for (let i = 1; i < 63; i++) { const x = s[i - 1] || 123459876, v = 16807 * (x % 127773) - 2836 * Math.trunc(x / 127773); s[i] = v < 0 ? v + 0x7fffffff : v; }
    let f = 1, r = 0, last = 0;
    const plain = () => { s[f] += s[r]; const v = s[f] >>> 1; if (++f > 62) { f = 0; ++r; } else if (++r > 62) r = 0; return v; };
    const next = () => { const v = plain(), k = last & 511; last = held[k]; held[k] = v; return last; };
    for (let i = 0; i < 512; i++) held[i] = plain();
    last = plain();
    for (let i = 0; i < 630; i++) next();
    return () => { const low = next(); return 0.5 + (low / 2 ** 31 + next()) / 2 ** 31 - 0.5; };
  }
  class Seen { // text from outside: it counts as a number if it looks like one
    constructor(s) { this.s = s; }
    get n() { return this.v ??= /^[ \t\n]*[-+]?(?:(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?|inf(?=\s*$)|nan(?=\s*$))[ \t\n]*$/.test(this.s) && !/^\s*(inf|nan)/.test(this.s) ? toNum(this.s) : null; }
  }
  const toNum = (s) => { const m = /^\s*([-+]?)(?:((?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)|(inf|nan)(?![A-Za-z]))/i.exec(s); return !m ? 0 : m[2] ? Number(m[1] + m[2]) : !m[1] ? 0 : /n$/i.test(m[3]) ? NaN : m[1] === '-' ? -Infinity : Infinity; };
  const RESERVED = new Set('BEGIN END BEGINFILE ENDFILE function func if else while for do break continue next nextfile exit return delete in getline print printf switch case default'.split(' '));
  const MADE = { length: [0, 1], substr: [2, 3], index: [2, 2], split: [2, 4], patsplit: [2, 4], sub: [2, 3], gsub: [2, 3], gensub: [3, 4], match: [2, 3], sprintf: [1, 99], sin: [1, 1], cos: [1, 1], atan2: [2, 2], exp: [1, 1], log: [1, 1], sqrt: [1, 1], int: [1, 1], rand: [0, 0], srand: [0, 1], tolower: [1, 1], toupper: [1, 1], system: [1, 1], close: [1, 2], fflush: [0, 1], strftime: [0, 3], systime: [0, 0], mktime: [1, 2], and: [2, 99], or: [2, 99], xor: [2, 99], compl: [1, 1], lshift: [2, 2], rshift: [2, 2], strtonum: [1, 1], asort: [1, 3], asorti: [1, 3], isarray: [1, 1], typeof: [1, 1], mkbool: [1, 1] };
  const TOKEN = /[ \t\r]+|\\\r?\n|#[^\n]*|(\n)|(0[xX][\da-fA-F]+|(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*)|("|\/)|(\*\*=|\*\*|\+\+|--|&&|\|\||\|&|[-+*/%^=!<>]=|!~|>>|[-+*/%^=!<>~?:,;(){}[\]$|])/y;

  function awkTree(src, name, warn) {
    const list = [], funcs = new Map(), rules = [], told = new Set(), lineOf = (at) => src.slice(0, at).split('\n').length;
    const bad = (at, what, how = '^ ') => { const l = lineOf(at), from = src.lastIndexOf('\n', at - 1) + 1, line = src.slice(from).split('\n')[0]; throw new Usage(`awk: ${name}${l}: ${line}\nawk: ${name}${l}: ${line.slice(0, at - from).replace(/[^\t]/g, ' ')}${how}${what}\n`, 1); };
    for (let at = 0; at < src.length;) { // the words
      TOKEN.lastIndex = at;
      const m = TOKEN.exec(src), from = at, last = list[list.length - 1];
      if (!m) bad(at, src[at] === '@' ? 'not in this practice shell' : 'syntax error');
      at += m[0].length;
      const put1 = (t, v) => list.push({ t, v, at: from, end: at });
      if (m[1]) put1('nl', '\n'); else if (m[2]) put1('num', /^0\d+$/.test(m[2]) && !/[89]/.test(m[2]) ? parseInt(m[2], 8) : Number(m[2])); else if (m[3]) put1(RESERVED.has(m[3]) ? 'key' : MADE[m[3]] ? 'made' : src[at] === '(' ? 'func' : 'name', m[3]); else if (m[4] === '"') {
        let s = '';
        for (;; at++) {
          const c = src[at];
          if (c == null || c === '\n') bad(from, 'unterminated string');
          if (c === '"') break;
          if (c !== '\\') { s += c; continue; }
          const rest = src.slice(at + 1), e = /^(?:[0-7]{1,3}|x[\da-fA-F]{1,2}|u[\da-fA-F]{1,8}|\r?\n|[^])/.exec(rest)?.[0];
          if (e == null) bad(from, 'unterminated string');
          at += e.length;
          if (/^[0-7]/.test(e)) s += String.fromCharCode(parseInt(e, 8) & 255); else if (/^x./.test(e)) s += String.fromCharCode(parseInt(e.slice(1), 16)); else if (/^u./.test(e)) s += String.fromCodePoint(Math.min(0x10ffff, parseInt(e.slice(1), 16))); else if (/\n$/.test(e)) continue; else if (/[abfnrtv\\"/]/.test(e)) s += ESC[e] ?? e; else { s += e; if (!told.has(e)) warn(`${name}${lineOf(at)}: warning: escape sequence \`\\${e}' treated as plain \`${e}'`); told.add(e); }
        }
        at++;
        put1('str', s);
      } else if (m[4] && !(last && (/^(num|str|re|name)$/.test(last.t) || (last.t === 'made' && last.v === 'length') || (last.t === 'op' && /^(\)|\]|\$|\+\+|--)$/.test(last.v))))) {
        let s = '', set = false;
        for (;; at++) { const c = src[at]; if (c == null || c === '\n') bad(from + 1, 'unterminated regexp'); if (c === '\\') { if (src[at + 1] === '\n') { at++; continue; } s += c + (src[++at] ?? ''); continue; } if (c === '[' && !set) { set = true; s += c; if (src[at + 1] === '^') s += src[++at]; if (src[at + 1] === ']') s += src[++at]; continue; } if (set && c === '[' && /[:.=]/.test(src[at + 1] || '')) { const e = src.indexOf(`${src[at + 1]}]`, at + 2); if (e > 0) { s += src.slice(at, e + 2); at = e + 1; continue; } } if (c === ']') set = false; if (c === '/' && !set) break; s += c; }
        at++;
        put1('re', s);
      } else if (m[4]) { const two = src[at] === '='; if (two) at++; put1('op', two ? '/=' : '/'); } else if (m[5]) put1('op', { '**': '^', '**=': '^=' }[m[5]] || m[5]);
    }
    list.push({ t: 'end', v: '', at: src.length, end: src.length });
    let i = 0, within = null, looping = 0, switching = 0, place1 = '';
    const now = () => list[i], is = (v) => (list[i].t === 'op' || list[i].t === 'key') && list[i].v === v, eat = (v) => is(v) && !!++i, odd = (k = list[i]) => (k.t === 'end' ? bad(k.at, 'unexpected newline or end of string') : k.t === 'nl' && list[i + 1]?.t === 'end' ? bad(k.at, 'unexpected newline or end of string') : bad(k.at, 'syntax error')), must = (v) => eat(v) || odd(), lines = () => { while (list[i].t === 'nl') i++; }, ends = () => { while (list[i].t === 'nl' || is(';')) i++; }, node = (t, x) => ({ t, line: lineOf(now().at), ...x });
    const flags = { gt: true, in: true }, open1 = (what, set) => { const was = { ...flags }; Object.assign(flags, set); try { return what(); } finally { Object.assign(flags, was); } };
    const isPlace = (x) => /^(var|idx|field)$/.test(x.t), ASSIGN = /^([-+*/%^]?=)$/;
    const expr = () => ternary();
    const ternary = () => { const c = or(); if (!is('?')) return c; i++; lines(); const a = ternary(); lines(); must(':'); lines(); return node('if3', { c, a, b: ternary() }); };
    const or = () => { let a = and(); while (eat('||')) { lines(); a = node('or', { a, b: and() }); } return a; };
    const and = () => { let a = member(); while (eat('&&')) { lines(); a = node('and', { a, b: member() }); } return a; };
    const member = () => { let a = match1(); while (flags.in && is('in')) { i++; const k = now(); if (k.t !== 'name') odd(); i++; a = node('in', { subs: a.t === 'list' ? a.l : [a], name: k.v }); } if (a.t === 'list') odd(); return a; };
    const match1 = () => { let a = compare(); while (is('~') || is('!~')) { const not = list[i++].v === '!~'; a = node('match', { a, b: compare(), not }); } return a; };
    const compare = () => { let a = cat(); for (;;) { if (is('|') && list[i + 1].t === 'key' && list[i + 1].v === 'getline') { i += 2; a = node('get', { cmd: a, to: getTo() }); continue; } if (/^(<|<=|==|!=|>=|>)$/.test(now().v) && now().t === 'op' && (now().v !== '>' || flags.gt)) { const op = list[i++].v; a = node('cmp', { op, a, b: cat() }); if (/^(<|<=|==|!=|>=|>)$/.test(now().v) && now().t === 'op' && (now().v !== '>' || flags.gt)) odd(); continue; } return a; } };
    const starts = () => { const k = now(); return /^(num|str|re|name|func|made)$/.test(k.t) || (k.t === 'op' && /^(\$|!|\(|\+\+|--)$/.test(k.v)); };
    const cat = () => { let a = sum(); while (starts() && !(is('in'))) { if (a.t === 'list') odd(); a = node('cat', { a, b: sum() }); } return a; };
    const sum = () => { let a = product(); while (is('+') || is('-')) { const op = list[i++].v; a = node('bin', { op, a, b: product() }); } return a; };
    const product = () => { let a = unary(); while (is('*') || is('/') || is('%')) { const op = list[i++].v; a = node('bin', { op, a, b: unary() }); } return a; };
    const unary = () => { if (is('!')) { i++; return node('not', { x: unary() }); } if (is('-') || is('+')) { const op = list[i++].v; return node('sign', { op, x: unary() }); } return power(); };
    const power = () => { const a = post(); if (!is('^')) return a; i++; const minus = is('-') || is('+') || is('!') ? list[i++].v : null, b = power(); return node('bin', { op: '^', a, b: minus ? node(minus === '!' ? 'not' : 'sign', { op: minus, x: b }) : b }); };
    const post = (bare) => {
      const a = primary();
      if (!isPlace(a) || bare) return a;
      if (now().t === 'op' && ASSIGN.test(now().v)) { const op = list[i++].v; lines(); return node('set', { op: op.slice(0, -1), to: a, x: open1(expr, {}) }); }
      if (is('++') || is('--')) return node('post', { op: list[i++].v[0], to: a });
      return a;
    };
    const args = (close1 = ')') => { const l = []; lines(); while (!is(close1)) { l.push(open1(expr, { gt: true, in: true })); lines(); if (!eat(',')) break; lines(); } must(close1); return l; };
    const getTo = () => (now().t === 'name' || is('$') ? post(true) : null);
    const primary = () => {
      const k = list[i++];
      if (k.t === 'num' || k.t === 'str' || k.t === 're') return node(k.t, { v: k.v });
      if (k.t === 'name') { if (!eat('[')) return node('var', { name: k.v }); const x = node('idx', { name: k.v, subs: args(']') }); if (is('[')) bad(now().at, 'arrays in arrays are not in this practice shell'); return x; }
      if (k.t === 'func') { i++; return node('user', { name: k.v, args: args() }); }
      if (k.t === 'made') {
        if (k.v === 'length' && !is('(')) return node('call', { name: k.v, args: [] });
        must('(');
        const l = args(), [least, most] = MADE[k.v];
        if (l.length < least || l.length > most) { const n = list[i - 1]; bad(n.at, `${l.length} is invalid as number of arguments for ${k.v}`); }
        return node('call', { name: k.v, args: l });
      }
      if (k.t === 'op') {
        if (k.v === '$') { if (is('++') || is('--')) { const op = list[i++].v; return node('field', { x: node('pre', { op: op[0], to: post(true) }) }); } if (is('-') || is('+') || is('!')) return node('field', { x: unary() }); return node('field', { x: post(true) }); }
        if (k.v === '++' || k.v === '--') { const to = post(true); if (!isPlace(to)) odd(); return node('pre', { op: k.v[0], to }); }
        if (k.v === '(') { const l = args(); if (!l.length) odd(list[i - 1]); if (l.length > 1) { if (!is('in')) odd(); return { t: 'list', l }; } return node('group', { x: l[0] }); }
        if (k.v === '-' || k.v === '+' || k.v === '!') { i--; return unary(); }
      }
      if (k.t === 'key' && k.v === 'getline') { const to = getTo(); return node('get', { to, file: eat('<') ? post(true) : null, main: list[i - 1] }); }
      i--;
      return odd(k);
    };
    const out1 = () => { for (const op of ['>>', '>', '|', '|&']) if (is(op)) { i++; if (op === '|&') bad(list[i - 1].at, 'not in this practice shell'); return { op, x: open1(cat, { gt: false }) }; } return null; };
    const simple = () => { // without what ends it
      const k = now(), at = k.at;
      if (k.t === 'key') {
        switch (k.v) {
          case 'print': case 'printf': {
            i++;
            let l = null;
            if (is('(')) { // print (a, b) or print (a)(b)?
              const was = i;
              try { i++; const x = args(); if (/^(nl|end)$/.test(now().t) || is(';') || is('}') || is('>') || is('>>') || is('|')) l = x; } catch (e) { if (!(e instanceof Usage)) throw e; }
              if (!l) i = was;
            }
            if (!l) { l = []; if (!(/^(nl|end)$/.test(now().t) || is(';') || is('}') || is('>') || is('>>') || is('|'))) open1(() => { do { lines(); l.push(expr()); } while (eat(',')); }, { gt: false }); }
            if (k.v === 'printf' && !l.length) bad(k.at, 'syntax error');
            return node(k.v, { l, to: out1() });
          }
          case 'delete': { i++; const n = now(); if (n.t !== 'name') odd(); i++; return node('delete', { name: n.v, subs: eat('[') ? args(']') : null }); }
          case 'break': case 'continue': if (!looping && !(k.v === 'break' && switching)) bad(at, `\`${k.v}' is not allowed outside a loop${k.v === 'break' ? ' or switch' : ''}`, '^ '); i++; return node(k.v);
          case 'next': case 'nextfile': if (place1 && !(k.v === 'nextfile' && place1 === 'BEGINFILE')) throw new Usage(`awk: ${name}${lineOf(at)}: error: \`${k.v}' used in ${place1} action\n`, 1); i++; return node(k.v);
          case 'exit': i++; return node('exit', { x: starts() || is('-') || is('+') ? expr() : null });
          case 'return': if (!within) bad(at, "`return' used outside function context"); i++; return node('return', { x: starts() || is('-') || is('+') || is('getline') ? expr() : null });
          case 'getline': break;
          default: odd();
        }
      }
      return node('do', { x: expr() });
    };
    const stop1 = () => { if (now().t === 'nl' || is(';')) { i++; ends(); return; } if (is('}') || now().t === 'end') return; odd(); };
    const body = () => { lines(); if (eat(';')) { lines(); return { t: 'block', l: [] }; } return statement(); }, loop = (what) => { looping++; try { return what(); } finally { looping--; } };
    const statement = () => {
      if (is('{')) { i++; const l = []; ends(); while (!is('}')) { if (now().t === 'end') odd(); l.push(statement()); ends(); } i++; ends(); return { t: 'block', l }; }
      if (eat('if')) { must('('); lines(); const c = expr(); lines(); must(')'); const a = body(), was = i; ends(); if (eat('else')) return node('if', { c, a, b: body() }); i = was; return node('if', { c, a, b: null }); }
      if (eat('while')) { must('('); lines(); const c = expr(); lines(); must(')'); if (is(';')) { i++; return node('while', { c, x: { t: 'block', l: [] } }); } return node('while', { c, x: loop(body) }); }
      if (eat('do')) { const x = loop(body); ends(); must('while'); must('('); const c = expr(); must(')'); stop1(); return node('until', { c, x }); }
      if (eat('for')) {
        must('(');
        if (now().t === 'name' && list[i + 1].v === 'in' && list[i + 2].t === 'name' && list[i + 3].v === ')') { const [k, , a] = list.slice(i, i + 3); i += 4; return node('each', { to: k.v, name: a.v, x: loop(body) }); }
        lines();
        const a = is(';') ? null : simple(); must(';'); lines(); const c = is(';') ? null : expr(); must(';'); lines(); const b = is(')') ? null : simple(); lines(); must(')');
        return node('for', { a, c, b, x: loop(body) });
      }
      if (eat('switch')) {
        must('('); const v = expr(); must(')'); lines(); must('{'); ends();
        const cases = [];
        switching++;
        while (!is('}')) {
          let x = null;
          if (eat('case')) { const minus = is('-') || is('+') ? list[i++].v : ''; x = primary(); if (minus) x = node('sign', { op: minus, x }); } else must('default');
          must(':'); ends();
          const l = [];
          while (!is('case') && !is('default') && !is('}')) { if (now().t === 'end') odd(); l.push(statement()); ends(); }
          cases.push({ x, l });
        }
        switching--; i++; ends();
        return node('switch', { v, cases });
      }
      const x = simple();
      stop1();
      return x;
    };
    for (ends(); now().t !== 'end'; ends()) {
      if (is('function') || is('func')) {
        i++;
        const k = list[i++];
        if (k.t !== 'func' && k.t !== 'name') { i--; odd(k); }
        if (funcs.has(k.v)) bad(k.at, `function name \`${k.v}' previously defined`);
        must('(');
        const params = [];
        lines();
        while (now().t === 'name') { params.push(list[i++].v); lines(); if (!eat(',')) break; lines(); }
        must(')'); lines();
        if (!is('{')) odd();
        const f = { params, body: null };
        funcs.set(k.v, f);
        within = f;
        f.body = statement();
        within = null;
        continue;
      }
      const r = { on: null, a: null, b: null, body: null };
      if (/^(BEGIN|END)(FILE)?$/.test(now().v) && now().t === 'key') { r.on = list[i++].v; place1 = r.on; lines(); if (!is('{')) { const { at } = now(); throw new Usage(`awk: ${name}${lineOf(at)}: ${r.on} blocks must have an action part\n`, 1); } } else if (!is('{')) { r.a = expr(); if (eat(',')) { lines(); r.b = expr(); } }
      if (is('{')) r.body = statement(); else if (now().t !== 'end' && now().t !== 'nl' && !is(';')) odd();
      place1 = '';
      rules.push(r);
    }
    (function calls(x) { if (!x || typeof x !== 'object') return; if (x.t === 'user' && !funcs.has(x.name)) throw new Usage(`awk: ${name}${x.line}: fatal: function \`${x.name}' not defined\n`, 2); for (const v of Object.values(x)) if (typeof v === 'object' && v !== list) calls(v); })([rules, [...funcs.values()]]);
    return { rules, funcs };
  }

  // In which order for (k in a) goes: awk has a table of 13 lists, or 127, …, and what a word's letters add up to says in which it is.
  // Whole numbers come one after the other
  const ROOMS = [13, 127, 1021, 8191, 131071, 1048573], sumUp = (s) => { let h = 0; for (const c of toBytes(s)) h = (Math.imul(h, 65599) + c.charCodeAt(0)) >>> 0; return h; }, mixed = (n) => { let k = n >>> 0; k = (k ^ (k << 3)) >>> 0; k = (k + (k >>> 5)) >>> 0; k = (k ^ (k << 4)) >>> 0; k = (k + (k >>> 17)) >>> 0; k = (k ^ (k << 25)) >>> 0; return (k + (k >>> 6)) >>> 0; };
  const inRooms = (keys, hash, most) => { let k = 0, n = 0, t = Array.from({ length: 13 }, () => []); for (const x of keys) { if (Math.floor(++n / ROOMS[k]) > most && k < 5) { const o = t; k++; t = Array.from({ length: ROOMS[k] }, () => []); for (const l of o) for (const c of l) t[hash(c) % ROOMS[k]].unshift(c); } t[hash(x) % ROOMS[k]].unshift(x); } return t.flat(); };
  const WHOLE = /^(0|-?[1-9]\d{0,14})$/;
  function walked(a) { // the keys of an array, in that order
    const keys = [...a.keys()];
    if (!keys.length || (a.first !== undefined && !WHOLE.test(a.first))) return inRooms(keys, sumUp, 10);
    const nums = keys.filter((k) => WHOLE.test(k)), rest = inRooms(keys.filter((k) => !WHOLE.test(k)), sumUp, 10), below = nums.filter((k) => k[0] === '-');
    return a.first[0] === '-' ? [...rest, ...inRooms(nums, (k) => mixed(+k), 2)] : [...rest, ...inRooms(below, (k) => mixed(+k), 2), ...nums.filter((k) => k[0] !== '-').sort((x, y) => x - y)];
  }

  function awkFilled(f, args, text, num, fatal) { // its printf: it counts characters, and a word is the number it starts with
    let out = '', i = 0;
    const next = (one) => { if (i >= args.length) fatal(`not enough arguments to satisfy format string\n\t\`${f}'\n\t${' '.repeat(one.at + one.text.length - 1)}^ ran out for this one`); return args[i++]; }, endless = (v, plus) => (Number.isNaN(v) ? '-nan' : v < 0 ? '-inf' : plus ? '+inf' : '+inf');
    for (const one of outline(f, (s) => s)) {
      if (typeof one === 'string') { out += one; continue; }
      const { k } = one;
      let { flags } = one, w = one.w === '*' ? Math.trunc(num(next(one))) : +(one.w || 0), p = one.p == null ? null : one.p === '*' ? Math.trunc(num(next(one))) : +one.p;
      if (w < 0) { flags += '-'; w = -w; }
      w = Math.min(w, 1e6);
      p = p < 0 ? null : p && Math.min(p, 1e5);
      const put1 = (s) => { const gap = ' '.repeat(Math.max(0, w - [...s].length)); out += flags.includes('-') ? s + gap : gap + s; };
      if (k === '%') out += '%'; else if (k === 's') { const s = text(next(one)); put1(p == null ? s : [...s].slice(0, p).join('')); } else if (k === 'c') { const v = next(one); if (typeof v === 'number' || (v instanceof Seen && v.n != null)) { const c = Math.trunc(num(v)); put1(String.fromCodePoint(c >= 0 && c <= 0x10ffff ? c : 0xfffd)); } else put1([...text(v)][0] || '\0'); } else if (/^[diouxXeEfFgG]$/.test(k)) {
        const v = num(next(one));
        if (!Number.isFinite(v)) put1(endless(v)); else if (/[ouxX]/.test(k) && v < 0 && v >= -(2 ** 63)) out += figure(flags, k, w, p, BigInt.asUintN(64, BigInt(Math.trunc(v)))); else if (/[ouxX]/.test(k) && v < 0) out += figure(flags, 'g', w, p, { minus: true, x: fraction(-v) }); else out += figure(flags, k, w, p, /[diouxX]/.test(k) ? BigInt(Math.trunc(v)) : { minus: v < 0 || Object.is(v, -0), x: fraction(Math.abs(v)) });
      } else out += one.text;
    }
    return out;
  }
  const wait = (g) => Object.assign(g, { w: true }), lift = (fn, ...kids) => { // a function that first gets the values of others
    if (kids.some((k) => k.w)) return wait(function* () { const v = []; for (const k of kids) v.push(k.w ? yield* k() : k()); return fn(...v); });
    const [a, b, c] = kids;
    return kids.length === 1 ? () => fn(a()) : kids.length === 2 ? () => { const x = a(); return fn(x, b()); } : kids.length === 3 ? () => { const x = a(), y = b(); return fn(x, y, c()); } : () => fn(...kids.map((k) => k()));
  };
  const [BREAK, GOON, NEXT, NEXTFILE, EXIT, RETURN] = [1, 2, 3, 4, 5, 6];

  async function awk(io) {
    const { args } = io, o = { v: [], f: [], e: [] };
    let i = 0;
    const usage = () => { throw new Usage(`Usage: awk [POSIX or GNU style options] -f progfile [--] file ...\nUsage: awk [POSIX or GNU style options] [--] 'program' file ...\n\n${manual('awk')}`, 1); };
    for (; i < args.length && args[i][0] === '-' && args[i] !== '-'; i++) {
      if (args[i] === '--') { i++; break; }
      if (args[i] === '--help' || args[i] === '-h') throw new Usage(manual('awk'), 0);
      const m = /^(?:-([Fvfe])([^]*)|--(field-separator|assign|file|source)(?:=([^]*))?|(-k|--csv)|(-[bcCgIlLMnNoOpPrsStuVdD]|--[a-z-]+))$/.exec(args[i]);
      if (!m) usage();
      if (m[5]) { o.csv = true; continue; }
      if (m[6]) { io.fds.err.write(`awk: ${args[i]} is not in this practice shell\n`); return 1; }
      const k = m[1] || { 'field-separator': 'F', assign: 'v', file: 'f', source: 'e' }[m[3]], v = m[2] || m[4] || args[++i];
      if (v == null) { io.fds.err.write(`awk: option requires an argument -- ${k}\n`); usage(); }
      if (k === 'F') o.F = v; else o[k].push(v);
    }
    const files = args.slice(i), warn = (text) => io.fds.err.write(`awk: ${text}\n`), later1 = [];
    let src, name = 'cmd. line:';
    if (o.f.length) { const l = []; for (const f of o.f) { try { l.push(f === '-' ? await io.stdin() : read(f)); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `fatal: cannot open source file \`${f}' for reading: ${e.message}`, 2); } } src = l.join('\n'); name = `${o.f[0]}:`; } else if (o.e.length) src = o.e.join('\n'); else { if (!files.length) usage(); src = files.shift(); }
    const tree = awkTree(src, name, (t) => later1.push(t));
    later1.forEach(warn);

    /* what a value is as text and as a number */
    const cells1 = new Map(), cell = (n) => { if (!cells1.has(n)) cells1.set(n, { v: undefined, a: null, name: n }); return cells1.get(n); }, special = (n, get, set) => cells1.set(n, { a: null, name: n, get v() { return get(); }, set v(x) { set(x); } });
    let line = 0, turns = 0, frame = null, back, code = 0, over = false, ends = false;
    const where = () => `${line ? `${name}${line}: ` : ''}${num(cell('FNR').v) > 0 ? `(FILENAME=${str(cell('FILENAME').v)} FNR=${str(cell('FNR').v)}) ` : ''}`, fatal = (text) => { flush(); throw new Usage(`awk: ${where()}fatal: ${text}\n`, 2); };
    const digits = (v, form) => { if (Number.isInteger(v)) return Math.abs(v) < 2 ** 53 ? String(v) : BigInt(v).toString(); if (!Number.isFinite(v)) return Number.isNaN(v) ? '-nan' : v < 0 ? '-inf' : '+inf'; return form === '%.6g' ? figure('', 'g', 0, null, { minus: v < 0, x: fraction(Math.abs(v)) }) : awkFilled(form, [v], str, num, fatal); };
    const str = (v) => (typeof v === 'string' ? v : v === undefined ? '' : typeof v === 'number' ? digits(v, convfmt.v === '%.6g' ? '%.6g' : str(convfmt.v)) : v.s), num = (v) => (typeof v === 'number' ? v : v === undefined ? 0 : typeof v === 'string' ? toNum(v) : v.n ?? toNum(v.s)), isNum = (v) => typeof v === 'number' || v === undefined || (v instanceof Seen && v.n != null), truth = (v) => (typeof v === 'number' ? v !== 0 : v === undefined ? false : typeof v === 'string' ? v !== '' : v.n != null ? v.n !== 0 : v.s !== '');
    const convfmt = cell('CONVFMT'), ofmt = cell('OFMT'), start1 = { CONVFMT: '%.6g', OFMT: '%.6g', OFS: ' ', ORS: '\n', RS: '\n', SUBSEP: '\x1c', NR: 0, FNR: 0, RSTART: 0, RLENGTH: -1, FILENAME: '', RT: '', IGNORECASE: 0, LINT: 0 };
    for (const [k, v] of Object.entries(start1)) cell(k).v = v;
    const compared = (a, b) => { if (isNum(a) && isNum(b)) { const x = num(a), y = num(b); return x < y ? -1 : x > y ? 1 : x === y ? 0 : NaN; } const x = str(a), y = str(b); return x < y ? -1 : +(x > y); };
    const res = new Map(), nocase = cell('IGNORECASE'), pattern = (s) => { const k = (truth(nocase.v) ? 'i' : 'c') + s; if (!res.has(k)) { try { res.set(k, new Pattern(s, { by: 'awk', i: k[0] === 'i', warn: (t) => warn(`${where()}warning: ${t}`) })); } catch (e) { if (e instanceof Usage) fatal(`invalid regexp: ${e.message.trim()}: /${s}/`); throw e; } } return res.get(k); };
    (function check(x) { // the patterns of the program itself, before anything runs
      if (!x || typeof x !== 'object') return;
      if (x.t === 're') { try { x.p = new Pattern(x.v, { by: 'awk', warn: (t) => warn(`${name}${x.line}: warning: ${t}`) }); } catch (e) { if (e instanceof Usage) throw new Usage(`awk: ${name}${x.line}: error: ${e.message.trim()}: /${x.v}/\n`, 1); throw e; } }
      for (const v of Object.values(x)) if (v && typeof v === 'object' && !(v instanceof Pattern)) check(v);
    })([tree.rules, [...tree.funcs.values()]]);

    /* the record and its fields */
    let rec = '', fields = null, stale = false, mode = o.csv ? 'csv' : 'FS';
    const FS = cell('FS');
    FS.v = o.F == null ? ' ' : escapes(o.F, 'awk').replace(/\uffff/g, '');
    for (const k of ['FS', 'FPAT', 'FIELDWIDTHS']) { let v = k === 'FS' ? FS.v : k === 'FPAT' ? '[^[:space:]]+' : ''; special(k, () => v, (x) => { cutUp(); v = x; mode = k; }); } // the record at hand is still cut the old way
    const fs = cell('FS');
    const cutBy = (s, sep, seps) => { // sep: a string or a Pattern
      if (s === '') return [];
      const keep = (l) => { if (seps) seps.push(...l); };
      if (sep === ' ') { const l = s.match(/[^ \t\n]+/g) || []; if (seps) { const g = s.match(/[ \t\n]+/g) || [], lead = /^[ \t\n]/.test(s); keep(lead ? g.slice(1, l.length) : g.slice(0, l.length - 1)); } return l; }
      if (sep === '') return [...s];
      if (typeof sep === 'string' && ([...sep].length === 1 && sep !== ' ')) { if (truth(nocase.v) && /[a-z]/i.test(sep)) return cutBy(s, pattern(sep), seps); const l = s.split(sep); keep(l.slice(1).map(() => sep)); return l; }
      const re = typeof sep === 'string' ? pattern(sep) : sep, l = [];
      let at = 0;
      for (const m of re.all(s)) { if (!m[0]) continue; l.push(s.slice(at, m.index)); keep([m[0]]); at = m.end; }
      l.push(s.slice(at));
      return l;
    };
    const byPattern = (s, re, seps) => { const l = []; let at = 0; for (const m of re.all(s)) { if (!m[0] && l.length && m.index === at && m.index === s.length) continue; if (seps) seps.push(s.slice(at, m.index)); l.push(m[0]); at = m.end; } return l; };
    const csv = (s) => { const l = []; let now = '', q1 = false, k = 0; for (; k < s.length; k++) { const c = s[k]; if (q1) { if (c === '"') { if (s[k + 1] === '"') { now += '"'; k++; } else q1 = false; } else now += c; } else if (c === '"' && !now) q1 = true; else if (c === ',') { l.push(now); now = ''; } else now += c; } if (s) l.push(now); return l; };
    const cutUp = () => {
      if (fields) return fields;
      const seen1 = (x) => new Seen(x), para = str(cell('RS').v) === '';
      if (mode === 'csv') fields = csv(rec).map(seen1); else if (mode === 'FPAT') fields = byPattern(rec, pattern(str(cell('FPAT').v))).map(seen1); else if (mode === 'FIELDWIDTHS') { const l = [...rec]; let at = 0; fields = []; for (const w of str(cell('FIELDWIDTHS').v).trim().split(/\s+/)) { const m = /^(?:(\d+):)?(\d+|\*)$/.exec(w); if (!m) fatal(`invalid FIELDWIDTHS value, for field ${fields.length + 1}, near \`${w}'`); at += +(m[1] || 0); if (at >= l.length) break; fields.push(seen1(l.slice(at, m[2] === '*' ? undefined : at + +m[2]).join(''))); at += m[2] === '*' ? l.length : +m[2]; } } else { const f = str(fs.v); fields = (para && f !== ' ' ? rec.split('\n').flatMap((l) => (l === '' ? [''] : cutBy(l, f))) : cutBy(rec, f)).map(seen1); }
      return fields;
    };
    const rebuilt = () => { if (stale) { rec = fields.map(str).join(str(cell('OFS').v)); stale = false; } return rec; }, record = (s) => { rec = s; fields = null; stale = false; };
    special('NF', () => cutUp().length, (v) => { const n = Math.trunc(num(v)); if (n < 0) fatal('NF set to negative value'); cutUp(); while (fields.length < n) fields.push(''); fields.length = n; stale = true; });
    const at1 = (k) => { const n = Math.trunc(num(k)); if (n < 0) fatal(`attempt to access field ${n}`); return n; }, getField = (n) => { if (!n) return new Seen(rebuilt()); const f = cutUp(); return n > f.length ? undefined : f[n - 1]; }, setField = (n, v) => { if (!n) { record(str(v)); return; } const f = cutUp(); while (f.length < n) f.push(''); f[n - 1] = v; stale = true; };

    /* arrays, and variables that have one */
    const arrayOf = (c) => { if (c.a) return c.a; if (c.v !== undefined || c.lone) fatal(`attempt to use scalar ${c.param ? 'parameter ' : ''}\`${c.name}' as an array`); c.a = c.up ? arrayOf(c.up) : new Map(); return c.a; }, putIn = (a, k, v) => { if (!a.size) a.first = k; a.set(k, v); }, valueOf = (c) => { if (c.a) fatal(`attempt to use array \`${c.name}${c.from ? ` (from ${c.from})` : ''}' in a scalar context`); return c.v; };
    const filled1 = (n, entries) => { const a = new Map(); for (const [k, v] of entries) putIn(a, String(k), v); cell(n).a = a; return a; };
    filled1('ENVIRON', Object.entries(core.environ()).map(([k, v]) => [k, new Seen(v)]));
    filled1('ARGV', ['awk', ...files].map((f, k) => [k, k ? new Seen(f) : f]));
    filled1('PROCINFO', [['version', '5.4.1'], ['FS', 'FS'], ['pid', core.inner(core.task).pid], ['ppid', core.inner(core.task).ppid], ['uid', core.sh.uid], ['gid', core.groupsOf(core.sh.uid)[0]], ['platform', 'posix']]);
    filled1('FUNCTAB', []); filled1('SYMTAB', []);
    cell('ARGC').v = files.length + 1;
    let kept = new Set(['FUNCTAB', 'SYMTAB']);
    if (!/FUNCTAB|SYMTAB/.test(src)) kept.forEach((k) => cells1.delete(k));
    kept = null;
    const assign = (text) => { const [, n, v] = /^([A-Za-z_]\w*)=([^]*)$/.exec(text); if (tree.funcs.has(n)) stop(io, `fatal: cannot use function \`${n}' as variable name`, 2); cell(n).v = new Seen(escapes(v, 'awk').replace(/\uffff/g, '')); };
    for (const v of o.v) { if (!/^[A-Za-z_]\w*=/.test(v)) throw new Usage(`awk: fatal: \`${v}' argument to \`-v' not in \`var=value' form\n\nUsage: awk [POSIX or GNU style options] -f progfile [--] file ...\nUsage: awk [POSIX or GNU style options] [--] 'program' file ...\n`, 2); assign(v); }

    /* reading and writing */
    const reader = (text) => ({ text, at: 0, next(set = true) { // the next record of a text, or null
      const { text: t } = this, rs = str(cell('RS').v);
      let from = this.at, to, rt;
      if (rs === '') while (t[from] === '\n') from++;
      if (from >= t.length) { this.at = t.length; return null; }
      if (rs === '\n' || rs === '' || [...rs].length === 1) { const end = rs === '' ? '\n\n' : rs; to = t.indexOf(end, from); if (to < 0) { to = t.length; rt = ''; if (rs === '' && t[to - 1] === '\n') { to--; rt = '\n'; } } else { rt = end; if (rs === '') while (t[to + rt.length] === '\n') rt += '\n'; } } else { let m = null; for (const x of pattern(rs).all(from ? t.slice(from) : t)) if (x[0]) { m = x; break; } to = m ? from + m.index : t.length; rt = m ? m[0] : ''; }
      this.at = to + rt.length;
      if (set) cell('RT').v = rt;
      return t.slice(from, to);
    } });
    let main = null, argi = 0, none = true, typing = false, around = null; // around: runs the BEGINFILE and ENDFILE there are
    const taken = (file) => { main = file; }, count1 = () => { cell('NR').v = num(cell('NR').v) + 1; cell('FNR').v = num(cell('FNR').v) + 1; };
    function* nextMain() { // the next record of the files, one after the other
      for (;;) {
        if (typing) { flush(); const l = yield typed(); if (l != null) { count1(); return l; } typing = false; main = null; yield* around('ENDFILE'); }
        if (main) { const r = main.next(); if (r != null) { count1(); return r; } main = null; yield* around('ENDFILE'); }
        const argc = num(cell('ARGC').v);
        let f = null;
        while (++argi < argc) { const a = cell('ARGV').a.get(String(argi)), s = a == null ? '' : str(a); if (!s) continue; if (/^[A-Za-z_]\w*=/.test(s)) { assign(s); continue; } f = s; break; }
        if (f == null) { if (!none) return null; none = false; f = '-'; if (argi > argc + 1) return null; cell('FILENAME').v = '-'; } else { none = false; cell('FILENAME').v = f; }
        cell('FNR').v = 0;
        if (f === '-' || f === '/dev/stdin') { if (io.fds.in.tty) typing = true; else taken(reader(yield io.stdin())); if (yield* around('BEGINFILE')) { main = null; typing = false; } continue; }
        let no = '';
          try { if (get(f).type === 'd') no = SAY.EISDIR; else taken(reader(read(f))); } catch (e) { if (!(e instanceof Fail)) throw e; no = e.message; }
          cell('ERRNO').v = no;
          if (yield* around('BEGINFILE')) { main = null; if (!no) yield* around('ENDFILE'); continue; }
          if (no === SAY.EISDIR) warn(`warning: command line argument \`${f}' is a directory: skipped`); else if (no) fatal(`cannot open file \`${f}' for reading: ${no}`);
      }
    }
    const self = core.inner(core.task);
    self.mute = true;
    let held = '';
    const flush = () => { if (held) { const s = held; held = ''; io.out(s); } }, say = (s) => { held += s; if (held.length > 8192) flush(); }, writing = new Map(), readers = new Map();
    const target = (op, to) => {
      if (op !== '|' && (to === '/dev/stdout' || to === '-')) return say;
      if (op !== '|' && to === '/dev/stderr') return (s) => { flush(); io.fds.err.write(s); };
      if (!to) fatal(`expression for \`${op}' redirection has null string value`);
      if (!writing.has(to)) {
        if (op === '|') { flush(); const bits = []; writing.set(to, { cmd: to, write: (s) => bits.push(s), end: (late) => shell(to, { in: { text: bits.join('') } }, late) }); } else { let w; try { w = open(to, op === '>>' ? 'a' : 'w', io); } catch (e) { if (!(e instanceof Fail)) throw e; fatal(`cannot redirect to \`${to}': ${e.message}`); } writing.set(to, { write: (s) => w.write(s), end: () => 0 }); }
      }
      return writing.get(to).write;
    };
    const shell = async (cmd, fds = {}, late) => { if (!late) flush(); const c = await start(['sh', '-c', cmd], { ...io.fds, ...fds }, true); return self.fallenBy ? 257 + core.SIGNALS.indexOf(self.fallenBy) : c; };
    const closed = function* (n) { const w = writing.get(n), r = readers.get(n); if (!w && !r) return -1; flush(); writing.delete(n); readers.delete(n); return w ? yield w.end() : r.code; };

    /* the tree as functions */
    const constant = (v) => () => v, never = constant(undefined), breath = function* () { if (++turns % 1500 === 0) { flush(); yield null; } };
    const cellAt = (n, f) => { const k = f ? f.params.indexOf(n) : -1; if (k >= 0) return () => frame[k]; if (tree.funcs.has(n)) throw new Usage(`awk: ${name}1: fatal: function \`${n}' called with space between name and \`('\nor used as a variable or an array\n`, 2); const c = cell(n); return () => c; };
    const keyed = (subs) => (subs.length === 1 ? lift((v) => (typeof v === 'number' && Number.isInteger(v) ? digits(v) : str(v)), subs[0]) : lift((...v) => v.map(str).join(str(cell('SUBSEP').v)), ...subs));
    const compile = (f) => { // f: the function it's in
      const place = (x) => { // what can be given a value: where it is, once, and then get and set
        if (x.t === 'var') { const c = cellAt(x.name, f); return { key: c, get: valueOf, set: (k, v) => { if (k.a) fatal(`attempt to use array \`${k.name}' in a scalar context`); k.v = v; } }; }
        if (x.t === 'idx') { const c = cellAt(x.name, f), k = keyed(x.subs.map(ex)); return { key: lift((s) => [arrayOf(c()), s], k), get: ([a, s]) => { if (!a.has(s)) putIn(a, s, undefined); return a.get(s); }, set: ([a, s], v) => putIn(a, s, v) }; }
        return { key: lift(at1, ex(x.x)), get: getField, set: setField };
      };
      const both = (x, does) => { const p = place(x); return lift((k) => does(p, k), p.key); }, match = (x) => (x.t === 're' ? () => (truth(nocase.v) ? pattern(x.v) : x.p) : x.t === 'group' && x.x.t === 're' ? match(x.x) : lift((v) => pattern(str(v)), ex(x)));
      const OPS = { '+': (a, b) => a + b, '-': (a, b) => a - b, '*': (a, b) => a * b, '/': (a, b) => { if (b === 0) fatal('division by zero attempted'); return a / b; }, '%': (a, b) => { if (b === 0) fatal('division by zero attempted in `%\''); return a % b; }, '^': (a, b) => a ** b };
      const CMP = { '<': (c) => c < 0, '<=': (c) => c <= 0, '>': (c) => c > 0, '>=': (c) => c >= 0, '==': (c) => c === 0, '!=': (c) => c !== 0 };
      const ex = (x) => {
        const r = made(x);
        return r;
      };
      const made = (x) => {
        switch (x.t) {
          case 'num': case 'str': return constant(x.v);
          case 're': { const p = match(x); return () => +p().test(rebuilt()); }
          case 'group': return ex(x.x);
          case 'var': { if (x.name === 'NF') return () => cutUp().length; const c = cellAt(x.name, f); return () => { const k = c(); return k.a ? valueOf(k) : k.v; }; }
          case 'idx': return both(x, (p, k) => p.get(k));
          case 'field': { if (x.x.t === 'num') { const n = at1(x.x.v); return () => getField(n); } return lift((v) => getField(at1(v)), ex(x.x)); }
          case 'set': {
            const p = place(x.to), v = ex(x.x), op = x.op && OPS[x.op], does = op ? (k, y) => { const z = op(num(p.get(k)), num(y)); p.set(k, z); return z; } : (k, y) => { p.set(k, y); return y; };
            if (p.key.w || v.w) return wait(function* () { const k = p.key.w ? yield* p.key() : p.key(), y = v.w ? yield* v() : v(); return does(k, y); });
            return x.to.t === 'var' ? () => { const y = v(); return does(p.key(), y); } : () => { const k = p.key(); return does(k, v()); };
          }
          case 'pre': return both(x.to, (p, k) => { const v = num(p.get(k)) + (x.op === '+' ? 1 : -1); p.set(k, v); return v; });
          case 'post': return both(x.to, (p, k) => { const v = num(p.get(k)); p.set(k, v + (x.op === '+' ? 1 : -1)); return v; });
          case 'not': return lift((v) => +!truth(v), ex(x.x));
          case 'sign': if (x.x.t === 'num') return constant(x.op === '-' && x.x.v ? -x.x.v : x.x.v); return lift((v) => (x.op === '-' ? -num(v) : num(v)), ex(x.x));
          case 'bin': { const op = OPS[x.op]; return lift((a, b) => op(num(a), num(b)), ex(x.a), ex(x.b)); }
          case 'cat': return lift((a, b) => str(a) + str(b), ex(x.a), ex(x.b));
          case 'cmp': { const op = CMP[x.op], ne = x.op === '!='; return lift((a, b) => { const c = compared(a, b); return +(c !== c ? ne : op(c)); }, ex(x.a), ex(x.b)); }
          case 'match': { const p = match(x.b); return lift((a, re) => +(re.test(str(a)) !== x.not), ex(x.a), p); }
          case 'in': { const c = cellAt(x.name, f); return lift((k) => +arrayOf(c()).has(k), keyed(x.subs.map(ex))); }
          case 'and': case 'or': { const a = ex(x.a), b = ex(x.b), or1 = x.t === 'or'; if (a.w || b.w) return wait(function* () { const v = truth(a.w ? yield* a() : a()); if (v === or1) return +v; return +truth(b.w ? yield* b() : b()); }); return () => { const v = truth(a()); return +(v === or1 ? v : truth(b())); }; }
          case 'if3': { const [c, a, b] = [ex(x.c), ex(x.a), ex(x.b)]; if (c.w || a.w || b.w) return wait(function* () { const y = truth(c.w ? yield* c() : c()) ? a : b; return y.w ? yield* y() : y(); }); return () => (truth(c()) ? a() : b()); }
          case 'user': return called(x);
          case 'get': return line1(x);
          case 'call': return builtin(x);
          default: throw new Error(x.t);
        }
      };
      const called = (x) => {
        const g = tree.funcs.get(x.name), given = x.args.map((a) => (a.t === 'var' ? { c: cellAt(a.name, f) } : { v: ex(a) }));
        if (given.length > g.params.length) throw new Usage(`awk: ${name}${x.line}: fatal: function \`${x.name}' called with more arguments than declared\n`, 2);
        return wait(function* () {
          const mine = [];
          for (const [k, p] of g.params.entries()) { const y = given[k]; if (!y) { mine.push({ v: undefined, a: null, name: p, param: true }); continue; } if (y.c) { const c = y.c(); mine.push(c.a ? { v: undefined, a: c.a, name: p, from: c.name } : { v: c.v, a: null, up: c.v === undefined && !c.lone ? c : null, name: p, param: true }); } else mine.push({ v: y.v.w ? yield* y.v() : y.v(), a: null, name: p, param: true }); }
          const was = frame, l = line;
          if ((frame?.deep || 0) > 1500) fatal('function call stack too deep for this practice shell');
          mine.deep = (was?.deep || 0) + 1;
          frame = mine;
          back = undefined;
          const r = g.run.w ? yield* g.run() : g.run(), v = back;
          back = undefined;
          frame = was; line = l;
          if (r === EXIT) throw new Over();
          return v;
        });
      };
      const line1 = (x) => { // the four kinds of getline
        const p = x.to && place(x.to), from = x.cmd ? ex(x.cmd) : x.file ? ex(x.file) : null;
        return wait(function* () {
          let r = null;
          if (!from) { r = yield* nextMain(); if (r == null) return 0; } else {
            const n = str(from.w ? yield* from() : from());
            if (!readers.has(n)) {
              if (x.cmd) { flush(); const to = pipe(), had = { code: 0 }; had.code = yield shell(n, { out: to }); readers.set(n, Object.assign(reader(to.text), had)); } else { try { if (n !== '-' && n !== '/dev/stdin' && get(n).type === 'd') { cell('ERRNO').v = SAY.EISDIR; return -1; } readers.set(n, reader(n === '-' || n === '/dev/stdin' ? yield io.stdin() : read(n))); } catch (e) { if (!(e instanceof Fail)) throw e; cell('ERRNO').v = e.message; return -1; } }
            }
            r = readers.get(n).next();
            if (r == null) return 0;
          }
          if (p) { const k = p.key.w ? yield* p.key() : p.key(); p.set(k, new Seen(r)); } else record(r);
          return 1;
        });
      };
      const swap = (x, all) => { // sub and gsub
        const p = match(x.args[0]), to = ex(x.args[1]), into = x.args[2], where = into && /^(var|idx|field)$/.test(into.t) ? place(into) : into ? null : place({ t: 'field', x: { t: 'num', v: 0 } }), value = into && !where ? ex(into) : null;
        const words = (s, m) => s.replace(/\\\\(?=\\*&)|\\&|&/g, (y) => (y === '&' ? m : y === '\\&' ? '&' : '\\'));
        return lift((re, t, k) => {
          const s = str(where ? where.get(k) : k), by = str(t);
          let out = '', from = 0, n = 0;
          for (const m of re.all(s)) { out += s.slice(from, m.index) + words(by, m[0]); from = m.end; n++; if (!all) break; }
          if (n && where) where.set(k, out + s.slice(from));
          return n;
        }, p, to, where ? where.key : value);
      };
      const builtin = (x) => {
        const n = x.name, a = x.args, one1 = (fn) => lift((v) => fn(v), a.length ? ex(a[0]) : () => getField(0)), array = (y) => { if (y?.t !== 'var') throw new Usage(`awk: ${name}${x.line}: fatal: ${n}: ${n === 'split' ? 'second' : 'first'} argument is not an array\n`, 2); return cellAt(y.name, f); };
        const separator = (y) => (!y ? () => str(fs.v) : y.t === 're' ? match(y) : lift((v) => str(v), ex(y))), whole1 = (v) => Math.trunc(num(v)), bits = (v) => { const y = num(v); if (y < 0) fatal(`${n}: argument 1 negative value ${digits(y)} is not allowed`); return BigInt(Math.trunc(y)); };
        switch (n) {
          case 'length': if (a[0]?.t === 'var') { const c = cellAt(a[0].name, f); return () => { const k = c(); let u = k; while (u && !u.a && u.up) u = u.up; if (u?.a) return u.a.size; k.lone = true; return [...str(k.v)].length; }; } return one1((v) => { const s = str(v); return plain(s) ? s.length : [...s].length; });
          case 'substr': return lift((s, m, l) => { const t = str(s), c = plain(t) ? t : [...t], at = Math.trunc(num(m)), from = at >= 1 ? at - 1 : 0, len = a.length < 3 ? Infinity : Math.trunc(num(l)); if (!(len > 0)) return ''; const r = c.slice(from, len === Infinity ? undefined : from + len); return typeof r === 'string' ? r : r.join(''); }, ex(a[0]), ex(a[1]), a[2] ? ex(a[2]) : never);
          case 'index': return lift((s, t) => { const u = str(s), k = u.indexOf(str(t)); return k < 0 ? 0 : [...u.slice(0, k)].length + 1; }, ex(a[0]), ex(a[1]));
          case 'split': case 'patsplit': { const c = array(a[1]), g = a[3] ? array(a[3]) : null, sep = n === 'split' ? separator(a[2]) : a[2] ? match(a[2]) : () => pattern(str(cell('FPAT').v)); return lift((s, by) => { const seps = g ? [] : null, l = n === 'split' ? cutBy(str(s), by, seps) : byPattern(str(s), by, seps), to = arrayOf(c()); to.clear(); l.forEach((v, k) => putIn(to, String(k + 1), new Seen(v))); if (g) { const q1 = arrayOf(g()); q1.clear(); seps.forEach((v, k) => putIn(q1, String(k + (n === 'split' ? 1 : 0)), v)); } return l.length; }, ex(a[0]), sep); }
          case 'sub': case 'gsub': return swap(x, n === 'gsub');
          case 'gensub': return lift((re, to, how, s0) => { const s = str(s0), by = str(to), h = str(how), all = /^[gG]/.test(h), k = all ? 0 : Math.max(1, whole1(how)); let out = '', from = 0, c = 0; for (const m of re.all(s)) { if (++c < k) continue; out += s.slice(from, m.index) + by.replace(/\\(\d|&|\\)|&/g, (y, d) => (y === '&' ? m[0] : d === '&' ? '&' : d === '\\' ? '\\' : m[+d] ?? '')); from = m.end; if (!all) break; } return out + s.slice(from); }, match(a[0]), ex(a[1]), ex(a[2]), a[3] ? ex(a[3]) : () => getField(0));
          case 'match': { const c = a[2] ? array(a[2]) : null; return lift((s, re) => { const t = str(s), m = re.exec(t), n1 = (k) => [...t.slice(0, k)].length; if (c) arrayOf(c()).clear(); cell('RSTART').v = m ? n1(m.index) + 1 : 0; cell('RLENGTH').v = m ? [...m[0]].length : -1; if (m && c) { const to = arrayOf(c()); [...m].forEach((g, k) => { if (g == null) return; putIn(to, String(k), new Seen(g)); const from = k ? t.indexOf(g, m.index) : m.index; putIn(to, `${k}${str(cell('SUBSEP').v)}start`, n1(from) + 1); putIn(to, `${k}${str(cell('SUBSEP').v)}length`, [...g].length); }); } return cell('RSTART').v; }, ex(a[0]), match(a[1])); }
          case 'sprintf': return lift((form, ...v) => awkFilled(str(form), v, str, num, fatal), ...a.map(ex));
          case 'sin': case 'cos': case 'exp': return one1((v) => Math[n](num(v)));
          case 'log': case 'sqrt': return one1((v) => { const y = num(v); if (y < 0) warn(`${where()}warning: ${n}: ${n === 'log' ? 'received' : 'called with'} negative argument ${digits(y, '%.6g')}`); return Math[n](y); });
          case 'int': return one1((v) => { const y = Math.trunc(num(v)); return y || 0; });
          case 'atan2': return lift((y, z) => Math.atan2(num(y), num(z)), ex(a[0]), ex(a[1]));
          case 'rand': return () => dice();
          case 'srand': return lift((v) => { const was = seed; seed = a.length ? num(v) : Math.floor(clock() / 1000); dice = randomFrom(Math.trunc(seed)); return was; }, a.length ? ex(a[0]) : never);
          case 'tolower': return one1((v) => str(v).toLowerCase());
          case 'toupper': return one1((v) => [...str(v)].map((c) => { const u = c.toUpperCase(); return [...u].length === 1 ? u : c; }).join(''));
          case 'system': { const c = ex(a[0]); return wait(function* () { return (yield shell(str(c.w ? yield* c() : c()))) || 0; }); }
          case 'close': { const c = ex(a[0]); return wait(function* () { return yield* closed(str(c.w ? yield* c() : c())); }); }
          case 'fflush': return () => { flush(); return 0; };
          case 'systime': return () => Math.floor(clock() / 1000);
          case 'strftime': return lift((form, t, u) => strftime(a.length ? str(form) : '%a %b %e %H:%M:%S %Z %Y', (a.length > 1 ? Math.trunc(num(t)) : Math.floor(clock() / 1000)) * 1000, truth(u)), a[0] ? ex(a[0]) : never, a[1] ? ex(a[1]) : never, a[2] ? ex(a[2]) : never);
          case 'mktime': return lift((s, u) => { const l = str(s).trim().split(/\s+/).map(Number); if (l.length < 6 || l.some((y) => y !== y)) return -1; const t = Date.UTC(l[0], l[1] - 1, l[2], l[3], l[4], l[5]); if (truth(u)) return t / 1000; const off = (z) => core.zoneAt(z)[0] * 6e4; return (t - off(t - off(t))) / 1000; }, ex(a[0]), a[1] ? ex(a[1]) : never);
          case 'and': case 'or': case 'xor': return lift((...v) => Number(v.map(bits).reduce((p, q1) => (n === 'and' ? p & q1 : n === 'or' ? p | q1 : p ^ q1))), ...a.map(ex));
          case 'compl': return one1((v) => Number(((1n << 53n) - 1n) ^ bits(v)));
          case 'lshift': case 'rshift': return lift((v, by) => Number(n === 'lshift' ? bits(v) << bits(by) : bits(v) >> bits(by)), ex(a[0]), ex(a[1]));
          case 'strtonum': return one1((v) => { if (typeof v === 'number') return v; const s = str(v), m = /^0(?:[xX]([\da-fA-F]*)|([0-7]+)(?![\d.eE]))/.exec(s); return !m ? toNum(s) : m[2] ? parseInt(m[2], 8) : parseInt(m[1] || '0', 16); });
          case 'asort': case 'asorti': { const c = array(a[0]), d = a[1] ? array(a[1]) : c, how = a[2] ? ex(a[2]) : null; return lift((h) => { const from = arrayOf(c()), l = sorted(from, h === undefined ? (n === 'asort' ? '@val_type_asc' : '@ind_str_asc') : str(h)).map((k) => (n === 'asort' ? from.get(k) : k)), to = arrayOf(d()); to.clear(); l.forEach((v, k) => putIn(to, String(k + 1), v)); return l.length; }, how || never); }
          case 'isarray': { const c = a[0].t === 'var' ? cellAt(a[0].name, f) : null; return () => +!!c?.().a; }
          case 'typeof': { const y = a[0]; if (y.t === 'var') { const c = cellAt(y.name, f); return () => { const k = c(); return k.a || k.up?.a ? 'array' : k.lone && k.v === undefined ? 'unassigned' : kind(k.v); }; } return lift((v) => (v === undefined && y.t === 'field' ? 'unassigned' : kind(v)), ex(y)); }
          case 'mkbool': return one1((v) => +truth(v));
          default: throw new Error(n);
        }
      };
      const kind = (v) => (v === undefined ? 'untyped' : typeof v === 'number' ? 'number' : typeof v === 'string' ? 'string' : v.n != null ? 'strnum' : 'string');
      const seq1 = (l) => { if (!l.length) return never; if (l.length === 1) return l[0]; if (l.some((s) => s.w)) return wait(function* () { for (const s of l) { const r = s.w ? yield* s() : s(); if (r) return r; } return 0; }); return () => { for (const s of l) { const r = s(); if (r) return r; } return 0; }; };
      const st = (x) => { const s = does(x), at = x.line; if (!at) return s; return s.w ? wait(function* () { line = at; return yield* s(); }) : () => { line = at; return s(); }; };
      const loop = (c, x, step, first, late) => { const run = st(x), test = c && ex(c), then = step && st(step), before = first && st(first), at = x.line; return wait(function* () { if (before) { if (before.w) yield* before(); else before(); } for (let k = 0; ; k++) { if (test && !(late && !k) && !truth(test.w ? yield* test() : test())) return 0; yield* breath(); const r = run.w ? yield* run() : run(); if (r === BREAK) return 0; if (r && r !== GOON) return r; if (then) { if (then.w) yield* then(); else then(); } } }); };
      const does = (x) => {
        switch (x.t) {
          case 'block': return seq1(x.l.map(st));
          case 'do': return lift(() => 0, ex(x.x));
          case 'print': case 'printf': {
            const p = x.t === 'printf', l = x.l.map(ex), to = x.to && ex(x.to.x), one1 = (v) => (typeof v === 'number' && !Number.isInteger(v) ? digits(v, str(ofmt.v)) : str(v)), text = (v) => (p ? awkFilled(str(v[0]), v.slice(1), str, num, fatal) : `${v.map(one1).join(str(cell('OFS').v))}${str(cell('ORS').v)}`);
            if (!to) return l.length ? lift((...v) => { say(text(v)); return 0; }, ...l) : () => { say(rebuilt() + str(cell('ORS').v)); return 0; };
            return lift((...v) => { const where = str(v.pop()), s = l.length ? text(v) : rebuilt() + str(cell('ORS').v); target(x.to.op, where)(s); return 0; }, ...l, to);
          }
          case 'if': { const [c, a, b] = [ex(x.c), st(x.a), x.b ? st(x.b) : never]; if (c.w || a.w || b.w) return wait(function* () { const y = truth(c.w ? yield* c() : c()) ? a : b; return y.w ? yield* y() : y(); }); return () => (truth(c()) ? a() : b()); }
          case 'while': return loop(x.c, x.x);
          case 'until': return loop(x.c, x.x, null, null, true);
          case 'for': return loop(x.c, x.x, x.b, x.a);
          case 'each': { const c = cellAt(x.name, f), to = place({ t: 'var', name: x.to }), run = st(x.x); return wait(function* () { const a = arrayOf(c()), way = cell('PROCINFO').a?.get('sorted_in'); for (const k of way ? sorted(a, str(way)) : walked(a)) { yield* breath(); to.set(to.key(), new Seen(k)); const r = run.w ? yield* run() : run(); if (r === BREAK) return 0; if (r && r !== GOON) return r; } return 0; }); }
          case 'switch': { const v = ex(x.v), cases = x.cases.map((c) => ({ test: !c.x ? null : c.x.t === 're' ? { p: match(c.x) } : { v: ex(c.x) }, run: seq1(c.l.map(st)) })); return wait(function* () { const y = v.w ? yield* v() : v(); let k = cases.findIndex(({ test }) => test && (test.p ? test.p().test(str(y)) : (() => { const z = test.v(); return typeof z === 'number' ? isNum(y) && y !== undefined && num(y) === z : !(typeof y === 'number') && str(y) === str(z); })())); if (k < 0) k = cases.findIndex(({ test }) => !test); for (; k >= 0 && k < cases.length; k++) { const { run } = cases[k], r = run.w ? yield* run() : run(); if (r === BREAK) return 0; if (r) return r; } return 0; }); }
          case 'break': return constant(BREAK);
          case 'continue': return constant(GOON);
          case 'next': return constant(NEXT);
          case 'nextfile': return constant(NEXTFILE);
          case 'exit': return lift((v) => { if (x.x) code = Math.trunc(num(v)) & 255; return EXIT; }, x.x ? ex(x.x) : never);
          case 'return': return lift((v) => { back = v; return RETURN; }, x.x ? ex(x.x) : never);
          case 'delete': { const c = cellAt(x.name, f); if (!x.subs) return () => { arrayOf(c()).clear(); return 0; }; return lift((k) => { arrayOf(c()).delete(k); return 0; }, keyed(x.subs.map(ex))); }
          default: throw new Error(x.t);
        }
      };
      return { ex, st };
    };
    class Over extends Error {} // exit, from inside of a function
    const KINDS = (v) => (isNum(v) ? 0 : 1), sorted = (a, how) => { // the keys, in the order that was asked for
      const m = /^@(ind|val)_(str|num|type)_(asc|desc)$/.exec(how), keys = walked(a);
      if (!m) return keys;
      const [, by, as, way] = m, of1 = (k) => (by === 'ind' ? new Seen(k) : a.get(k)), text = (v) => str(v), cmp1 = { str: (x, y) => (text(x) < text(y) ? -1 : +(text(x) > text(y))), num: (x, y) => num(x) - num(y) || (text(x) < text(y) ? -1 : +(text(x) > text(y))), type: (x, y) => KINDS(x) - KINDS(y) || (KINDS(x) ? (text(x) < text(y) ? -1 : +(text(x) > text(y))) : num(x) - num(y)) }[as];
      return keys.sort((p, r) => (way === 'desc' ? -1 : 1) * (cmp1(of1(p), of1(r)) || (by === 'val' ? cmp1Keys(p, r) : 0)));
    }, cmp1Keys = (p, r) => (WHOLE.test(p) && WHOLE.test(r) ? p - r : p < r ? -1 : +(p > r));
    let seed = 1, dice = () => (dice = randomFrom(seed))();
    for (const g of tree.funcs.values()) g.run = compile(g).st(g.body);
    const { ex, st } = compile(null), rules = tree.rules.map((r) => ({ on: r.on, a: r.a && ex(r.a), b: r.b && ex(r.b), run: r.body ? st(r.body) : () => { say(rebuilt() + str(cell('ORS').v)); return 0; }, inside: false, line: r.a?.line || 0 })), [begin, each, end] = [rules.filter((r) => r.on === 'BEGIN'), rules.filter((r) => !r.on), rules.filter((r) => r.on === 'END')];
    function* all() {
      const run = function* (r) { try { return r.run.w ? yield* r.run() : r.run(); } catch (e) { if (e instanceof Over) return EXIT; throw e; } }, files1 = rules.filter((r) => /FILE$/.test(r.on));
      around = function* (on) { for (const r of files1) if (r.on === on) { if (on === 'BEGINFILE') record(''); const c = yield* run(r); if (c === EXIT) throw new Over(); if (c === NEXTFILE) return true; } return false; };
      for (const r of begin) if ((yield* run(r)) === EXIT) { over = true; break; }
      if (!over && (each.length || end.length || files1.length)) {
        for (let n = 1; ; n++) {
          let s = null;
          try { s = yield* nextMain(); } catch (e) { if (!(e instanceof Over)) throw e; over = true; }
          if (s == null) break;
          if (n % 1000 === 0) yield null;
          record(s);
          let r = 0;
          for (const x of each) {
            if (x.line) line = x.line;
            if (x.b) { if (!x.inside) { if (!truth(x.a.w ? yield* x.a() : x.a())) continue; x.inside = true; } if (truth(x.b.w ? yield* x.b() : x.b())) x.inside = false; } else if (x.a && !truth(x.a.w ? yield* x.a() : x.a())) continue;
            r = yield* run(x);
            if (r) break;
          }
          if (r === EXIT) { over = true; break; }
          if (r === NEXTFILE) { main = null; typing = false; try { yield* around('ENDFILE'); } catch (e) { if (!(e instanceof Over)) throw e; over = true; break; } }
        }
      }
      ends = true;
      for (const r of end) if ((yield* run(r)) === EXIT) break;
      if (io.fds.out.tty) flush();
      for (const w of [...writing.values()]) if (w.cmd) yield w.end(true); // the commands first, then what was held back
      flush();
    }
    const drive = async (it) => { for (let r = it.next(); !r.done;) { let v; try { v = r.value === null ? await breathe() : await r.value; } catch (e) { r = it.throw(e); continue; } r = it.next(v); } };
    try { await drive(all()); } catch (e) { flush(); if (e instanceof RangeError && /stack/i.test(e.message)) throw new Usage(`awk: ${name}${line}: fatal: function call stack too deep for this practice shell\n`, 2); throw e; }
    return code;
  }

  /* ------------------------------------------------------------------
     Bytes as text and as numbers: base64, the sums, od, hexdump, xxd
     ------------------------------------------------------------------ */
  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567', oneFile = async (io, rest) => { if (rest.length > 1) no(io, `extra operand ${curly(rest[1])}`); const [f = '-'] = rest; try { return f === '-' ? await io.stdin() : read(f); } catch (e) { if (!(e instanceof Fail)) throw e; return stop(io, e.message === SAY.EISDIR ? `read error: ${e.message}` : lost(f, e.message)); } };
  async function base64(io) {
    const [o, rest] = io.opts('diw:', { decode: 'd', 'ignore-garbage': 'i', wrap: 'w' }), [set, per, group] = io.name === 'base32' ? [B32, 5, 8] : [B64, 6, 4];
    if (o.w != null && !/^\d+$/.test(o.w)) stop(io, `invalid wrap size: ${curly(o.w)}`);
    const text = await oneFile(io, rest);
    let bits = 0, n = 0, out = '';
    if (!o.d) {
      for (const c of toBytes(text)) { bits = (bits << 8) | c.charCodeAt(0); n += 8; while (n >= per) { n -= per; out += set[(bits >> n) & (set.length - 1)]; } bits &= (1 << n) - 1; }
      if (n) out += set[(bits << (per - n)) & (set.length - 1)];
      while (out.length % group) out += '=';
      const w = +(o.w ?? 76);
      io.out(w ? out.replace(new RegExp(`.{1,${w}}`, 'g'), '$&\n') : out);
      return 0;
    }
    const l = [...text].filter((c) => c !== '\n' && (!o.i || c === '=' || set.includes(c)));
    if (!l.slice(l.length - (l.length % group)).includes('=')) while (l.length % group) l.push('=');
    let ill = l.length % group !== 0;
    for (let i = 0; i < l.length && (!ill || i + group <= l.length || group === 4); i += group) { // four or eight at a time
      let k = 0;
      for (bits = n = 0; k < group && l[i + k] !== '='; k++) { const v = set.indexOf(l[i + k] ?? ' '); if (v < 0) { ill = true; break; } bits = (bits << per) | v; n += per; if (n >= 8) { n -= 8; out += String.fromCharCode((bits >> n) & 255); bits &= (1 << n) - 1; } }
      if (k < group && (!k || bits || n >= per || l.slice(i + k, i + group).some((c) => c !== '='))) ill = true;
      if (ill) break;
    }
    io.out(fromBytes(out));
    if (ill) stop(io, 'invalid input');
    return 0;
  }
  const primes = [];
  for (let n = 2; primes.length < 80; n++) if (primes.every((p) => n % p)) primes.push(n);
  const top32 = (x) => ((x % 1) * 2 ** 32) | 0, K256 = primes.slice(0, 64).map((p) => top32(Math.cbrt(p))), H256 = primes.slice(0, 8).map((p) => top32(Math.sqrt(p))), turn = (x, k) => (x << k) | (x >>> (32 - k)), hex = (l) => l.map((n) => n.toString(16).padStart(2, '0')).join('');
  const padded = (data, big, unit = 64) => { const n = data.length, m = new Uint8Array(Math.ceil((n + 1 + unit / 8) / unit) * unit), v = new DataView(m.buffer); m.set(data); m[n] = 128; if (big) { v.setUint32(m.length - 4, n * 8); v.setUint32(m.length - 8, Math.floor(n / 2 ** 29)); } else { v.setUint32(m.length - 8, n * 8, true); v.setUint32(m.length - 4, Math.floor(n / 2 ** 29), true); } return v; };
  const words32 = (h, small) => h.flatMap((x) => (small ? [0, 8, 16, 24] : [24, 16, 8, 0]).map((k) => (x >>> k) & 255));
  function sha256(data) { // bytes in, 32 of them out
    const v = padded(data, true), h = [...H256], w = new Int32Array(64), r = (x, k) => turn(x, 32 - k);
    for (let at = 0; at < v.byteLength; at += 64) {
      for (let i = 0; i < 64; i++) w[i] = i < 16 ? v.getInt32(at + i * 4) : w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10));
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 64; i++) { const t1 = (k + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0, t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0; [a, b, c, d, e, f, g, k] = [(t1 + t2) | 0, a, b, c, (d + t1) | 0, e, f, g]; }
      [a, b, c, d, e, f, g, k].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
    }
    return words32(h);
  }
  function sha1(data) {
    const v = padded(data, true), h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476, 0xc3d2e1f0 | 0], w = new Int32Array(80);
    for (let at = 0; at < v.byteLength; at += 64) {
      for (let i = 0; i < 80; i++) w[i] = i < 16 ? v.getInt32(at + i * 4) : turn(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
      let [a, b, c, d, e] = h;
      for (let i = 0; i < 80; i++) { const [f, k] = i < 20 ? [(b & c) | (~b & d), 0x5a827999] : i < 40 ? [b ^ c ^ d, 0x6ed9eba1] : i < 60 ? [(b & c) | (b & d) | (c & d), 0x8f1bbcdc] : [b ^ c ^ d, 0xca62c1d6]; [a, b, c, d, e] = [(turn(a, 5) + f + e + k + w[i]) | 0, a, turn(b, 30), c, d]; }
      [a, b, c, d, e].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
    }
    return words32(h);
  }
  function md5(data) {
    const v = padded(data, false), h = [0x67452301, 0xefcdab89 | 0, 0x98badcfe | 0, 0x10325476], S = [[7, 12, 17, 22], [5, 9, 14, 20], [4, 11, 16, 23], [6, 10, 15, 21]];
    for (let at = 0; at < v.byteLength; at += 64) {
      let [a, b, c, d] = h;
      for (let i = 0; i < 64; i++) { const q1 = i >> 4, [f, g] = [[(b & c) | (~b & d), i], [(d & b) | (~d & c), (5 * i + 1) % 16], [b ^ c ^ d, (3 * i + 5) % 16], [c ^ (b | ~d), (7 * i) % 16]][q1], t = (a + f + (Math.floor(2 ** 32 * Math.abs(Math.sin(i + 1))) | 0) + v.getInt32(at + g * 4, true)) | 0; [a, d, c, b] = [d, c, b, (b + turn(t, S[q1][i % 4])) | 0]; }
      [a, b, c, d].forEach((x, i) => { h[i] = (h[i] + x) | 0; });
    }
    return words32(h, true);
  }
  const root64 = (p, k) => { const n = BigInt(p) << BigInt(64 * k); let lo = 0n, hi = 1n << 70n; while (lo < hi) { const m = (lo + hi + 1n) >> 1n; if (m ** BigInt(k) <= n) lo = m; else hi = m - 1n; } return BigInt.asUintN(64, lo); }; // the digits behind the point of a root
  let K512 = null, H512 = null;
  function sha512(data) {
    K512 ||= primes.map((p) => root64(p, 3)); H512 ||= primes.slice(0, 8).map((p) => root64(p, 2));
    const v = padded(data, true, 128), h = [...H512], w = Array(80), M = (x) => BigInt.asUintN(64, x), r = (x, k) => M(x << (64n - k)) | (x >> k);
    for (let at = 0; at < v.byteLength; at += 128) {
      for (let i = 0; i < 80; i++) w[i] = i < 16 ? v.getBigUint64(at + i * 8) : M(w[i - 16] + (r(w[i - 15], 1n) ^ r(w[i - 15], 8n) ^ (w[i - 15] >> 7n)) + w[i - 7] + (r(w[i - 2], 19n) ^ r(w[i - 2], 61n) ^ (w[i - 2] >> 6n)));
      let [a, b, c, d, e, f, g, k] = h;
      for (let i = 0; i < 80; i++) { const t1 = k + (r(e, 14n) ^ r(e, 18n) ^ r(e, 41n)) + ((e & f) ^ (M(~e) & g)) + K512[i] + w[i], t2 = (r(a, 28n) ^ r(a, 34n) ^ r(a, 39n)) + ((a & b) ^ (a & c) ^ (b & c)); [a, b, c, d, e, f, g, k] = [M(t1 + t2), a, b, c, M(d + t1), e, f, g]; }
      [a, b, c, d, e, f, g, k].forEach((x, i) => { h[i] = M(h[i] + x); });
    }
    return h.flatMap((x) => [56n, 48n, 40n, 32n, 24n, 16n, 8n, 0n].map((k) => Number((x >> k) & 255n)));
  }
  Object.assign(core, { sha256, byVersion, cells, amount });
  const SUMS = { md5sum: [md5, 'MD5', 32], sha1sum: [sha1, 'SHA1', 40], sha256sum: [sha256, 'SHA256', 64], sha512sum: [sha512, 'SHA512', 128] };
  async function sums(io) {
    const [o, rest] = io.opts('bctwzαβγδε', { binary: 'b', check: 'c', text: 't', warn: 'w', zero: 'z', tag: 'α', quiet: 'β', status: 'γ', strict: 'δ', 'ignore-missing': 'ε' }), [of1, tag, size] = SUMS[io.name], sum = (text) => hex(of1(Uint8Array.from(toBytes(text), (c) => c.charCodeAt(0))));
    if (!o.c) for (const [k, n] of [['β', 'quiet'], ['γ', 'status'], ['δ', 'strict'], ['ε', 'ignore-missing'], ['w', 'warn']]) if (o[k]) no(io, `the --${n} option is meaningful only when verifying checksums`);
    let bad = false;
    for await (const [f, text] of io.texts(rest)) {
      if (!o.c) { const h = sum(text), odd = /[\\\n\r]/.test(f) && !o.z, name = odd ? f.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r') : f; io.out(`${odd ? '\\' : ''}${o.α ? `${tag} (${name}) = ${h}` : `${h} ${o.b ? '*' : ' '}${name}`}${o.z ? '\0' : '\n'}`); continue; }
      const from = f === '-' ? "'standard input'" : ifOdd(f);
      let ok = 0, wrong = 0, gone = 0, odd = 0;
      for (const [k, l] of split(text).entries()) {
        if (l[0] === '#') continue;
        const m = new RegExp(`^\\\\?([\\da-fA-F]{${size}}) [ *]([^]+)$`).exec(l) || (([, n, h] = []) => n && [0, h, n])(new RegExp(`^${tag} \\(([^]+)\\) = ([\\da-fA-F]{${size}})$`).exec(l) || undefined);
        if (!m) { odd++; if (o.w) io.fds.err.write(`${io.name}: ${from}: ${k + 1}: improperly formatted ${tag} checksum line\n`); continue; }
        let t;
        try { t = m[2] === '-' ? await io.stdin() : read(m[2]); } catch (e) { if (!(e instanceof Fail)) throw e; if (o.ε && e.code === 'ENOENT') continue; io.err(lost(m[2], e.message)); gone++; if (!o.γ) io.line(`${ifOdd(m[2])}: FAILED open or read`); continue; }
        const same = sum(t) === m[1].toLowerCase();
        if (same) ok++; else wrong++;
        if (!o.γ && !(same && o.β)) io.line(`${ifOdd(m[2])}: ${same ? 'OK' : 'FAILED'}`);
      }
      const say = (n, one1, many) => { if (n && !o.γ) io.fds.err.write(`${io.name}: WARNING: ${n} ${n === 1 ? one1 : many}\n`); };
      if (!ok && !wrong && !gone && !(o.ε && odd === 0 && split(text).length)) { io.err(`${from}: no properly formatted checksum lines found`); bad = true; continue; }
      say(odd, 'line is improperly formatted', 'lines are improperly formatted'); say(gone, 'listed file could not be read', 'listed files could not be read'); say(wrong, 'computed checksum did NOT match', 'computed checksums did NOT match');
      if (o.ε && !ok && !wrong) { io.err(`${from}: no file was verified`); bad = true; }
      if (wrong || gone || (odd && o.δ)) bad = true;
    }
    return bad ? 1 : io.code;
  }
  const NAMED7 = 'nul soh stx etx eot enq ack bel bs ht nl vt ff cr so si dle dc1 dc2 dc3 dc4 nak syn etb can em sub esc fs gs rs us sp'.split(' '), valued = (b, at, n) => { let v = 0n; for (let i = n - 1; i >= 0; i--) v = (v << 8n) | BigInt(b[at + i] || 0); return v; };
  const all = async (io, files) => { let s = ''; for await (const [, t] of io.texts(files)) s += toBytes(t); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
  const view8 = new DataView(new ArrayBuffer(8)), real8 = (v, n) => { if (n === 4) view8.setUint32(0, Number(v)); else view8.setBigUint64(0, v); return n === 4 ? view8.getFloat32(0) : view8.getFloat64(0); };
  const pointed = (v, n) => { // the fewest digits that still mean this number
    const x = real8(v, n), a = Math.abs(x), minus = (v >> BigInt(8 * n - 1)) & 1n ? '-' : '';
    if (!Number.isFinite(x)) return minus + (x !== x ? 'nan' : 'inf');
    for (let p = a < (n === 4 ? 2 ** -126 : 2 ** -1022) ? 1 : n === 4 ? 6 : 15; ; p++) { const t = figure('', 'g', 0, p, { minus: false, x: fraction(a) }); if (p >= (n === 4 ? 9 : 17) || (n === 4 ? Math.fround(+t) : +t) === a) return minus + t; }
  };
  /* hexdump -e: how often, of how many bytes, and in quotes what to write */
  const NAMED8 = 'nul soh stx etx eot enq ack bel bs ht lf vt ff cr so si dle dcl dc2 dc3 dc4 nak syn etb can em sub esc fs gs rs us'.split(' ');
  function shapes(io, src) {
    const bad = () => stop(io, `bad format {${src}}`), units = [];
    let left1 = src.trimStart();
    while (left1) {
      const u = { reps: 1, bytes: 0, list: [] };
      let m = /^(\d+)(.?)/s.exec(left1);
      if (m) { if (!/[\s/]/.test(m[2])) bad(); u.reps = +m[1]; u.set = true; left1 = left1.slice(m[0].length).trimStart(); }
      if (left1[0] === '/') left1 = left1.slice(1).trimStart();
      m = /^(\d+)(.?)/s.exec(left1);
      if (m) { if (!/\s/.test(m[2])) bad(); u.bytes = +m[1]; left1 = left1.slice(m[0].length).trimStart(); }
      m = /^"([^"]*)"/.exec(left1);
      if (!m) bad();
      left1 = left1.slice(m[0].length).trimStart();
      const text = m[1].replace(/\\([^])/g, (_, c) => ({ a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[c] ?? c)), re = /%([-+ 0#]*)(\d*)(?:\.(\d*))?(_[aA][dox]|_[cpu]|[^])?/g;
      let from1 = 0, any = 0;
      const words = (to) => { if (to > from1) u.list.push({ text: text.slice(from1, to), n: 0 }); };
      for (let c; (c = re.exec(text));) {
        words(c.index);
        from1 = c.index + c[0].length;
        const [, flags, w, prec, kind = ''] = c, k = kind[0] === '_' ? kind.slice(0, 2) : kind, wrong = () => stop(io, `bad byte count for conversion character ${kind}`);
        if (kind === '_' || !kind || !/^(?:_|[cdiouxXeEfgGs]$)/.test(kind)) stop(io, `bad conversion character %${kind === '_' ? text.slice(c.index + c[0].length - 1, c.index + c[0].length + 2) : kind}`);
        let n = 0;
        if (/^(c|_[cpu])$/.test(k)) { if (u.bytes > 1) wrong(); n = 1; } else if (/[diouxX]/.test(k) && k[0] !== '_') { if (u.bytes && ![1, 2, 4, 8].includes(u.bytes)) wrong(); n = u.bytes || 4; } else if (/^[eEfgG]$/.test(k)) { if (u.bytes && ![4, 8].includes(u.bytes)) wrong(); n = u.bytes || 8; } else if (k === 's') { n = u.bytes || +(prec || 0); if (!u.bytes && prec == null) stop(io, '%s requires a precision or a byte count'); }
        if (k === '_A') u.last = true;
        if (k !== '_a' && k !== '_A' && u.bytes && any++) stop(io, 'byte count with multiple conversion characters');
        u.list.push({ flags, w: +w || 0, prec: prec == null ? null : +prec, kind, k, n });
      }
      words(text.length);
      u.size = u.bytes || u.list.reduce((n, p) => n + p.n, 0);
      units.push(u);
    }
    units.size = units.reduce((n, u) => n + u.size * u.reps, 0);
    return units;
  }
  function shaped(p, b, at, where1, past) { // one conversion
    if (p.text != null) return p.text;
    const laid = (t) => (p.flags.includes('-') && !past ? t.padEnd(p.w) : t.padStart(p.w)), cut = (t) => laid(p.prec == null ? t : t.slice(0, p.prec)), { k } = p, c = b[at], prints = c > 31 && c < 127;
    if (past) return laid('');
    if (k === 'c') return laid(String.fromCharCode(c));
    if (k === '_p') return laid(prints ? String.fromCharCode(c) : '.');
    if (k === '_c') return prints ? laid(String.fromCharCode(c)) : cut({ 0: '\\0', 7: '\\a', 8: '\\b', 9: '\\t', 10: '\\n', 11: '\\v', 12: '\\f', 13: '\\r' }[c] || c.toString(8).padStart(3, '0'));
    if (k === '_u') return c < 32 ? cut(NAMED8[c]) : c === 127 ? cut('del') : laid(prints ? String.fromCharCode(c) : c.toString(16));
    if (k === 's') { const t = fromBytes(String.fromCharCode(...b.slice(at, at + p.n))).split('\0')[0]; return cut(t); }
    if (/[eEfgG]/.test(k)) { const x = real8(valued(b, at, p.n), p.n); return Number.isFinite(x) ? figure(p.flags, k, p.w, p.prec, { minus: x < 0 || Object.is(x, -0), x: fraction(Math.abs(x)) }) : laid(x !== x ? 'nan' : x < 0 ? '-inf' : 'inf'); }
    const kind = k[0] === '_' ? p.kind[2] : k, whole = k[0] === '_' ? BigInt(where1) : /[di]/.test(k) ? BigInt.asIntN(8 * p.n, valued(b, at, p.n)) : valued(b, at, p.n), minus = whole < 0n;
    let t = (minus ? -whole : whole).toString(kind === 'o' ? 8 : /x/i.test(kind) ? 16 : 10), sign = /[di]/.test(kind) ? (minus ? '-' : p.flags.includes('+') ? '+' : p.flags.includes(' ') ? ' ' : '') : '';
    if (p.prec != null) t = p.prec === 0 && !whole ? '' : t.padStart(p.prec, '0');
    if (p.flags.includes('#')) { if (kind === 'o' && t[0] !== '0') t = `0${t}`; else if (/x/i.test(kind) && whole) sign = '0x'; }
    if (p.flags.includes('0') && !p.flags.includes('-') && p.prec == null) t = t.padStart(p.w - sign.length, '0');
    return laid(kind === 'X' ? (sign + t).toUpperCase() : sign + t);
  }
  async function od(io) {
    const [o, rest] = io.opts('A:j:N:t:vw::S:abcdefilosxFα:β::', { 'address-radix': 'A', 'skip-bytes': 'j', 'read-bytes': 'N', format: 't', 'output-duplicates': 'v', width: 'w', strings: 'β', endian: 'α' }), QUICK = { a: 'a', b: 'o1', c: 'c', d: 'u2', e: 'f8', f: 'f4', F: 'f8', i: 'd4', l: 'd8', o: 'o2', s: 'd2', x: 'x2' }, kinds = [];
    for (const [k, v] of o.all || []) {
      if (QUICK[k]) kinds.push([QUICK[k][0], +(QUICK[k][1] || 1), false]); else if (k === 't') {
        let s = v;
        while (s) { const m = /^(?:([ac])|([doux])([CSIL]|\d+)?|(f)([BHFDL]|\d+)?)(z?)/.exec(s); if (!m) stop(io, `invalid character '${s[0]}' in type string ${curly(v)}`); const n = m[4] ? { B: 2, H: 2, F: 4, D: 8, L: 16 }[m[5]] || +(m[5] || 8) : { C: 1, S: 2, I: 4, L: 8 }[m[3]] || +(m[3] || (m[1] ? 1 : 4)); if (m[4] && (n === 2 || n === 16)) stop(io, `-t f${m[5]}: not in this practice shell`); if (!(m[4] ? [4, 8] : [1, 2, 4, 8]).includes(n)) stop(io, `invalid type string ${curly(v)};\nthis system doesn't provide a ${n}-byte ${m[4] ? 'floating point' : 'integral'} type`); kinds.push([m[1] || m[2] || 'f', n, !!m[6]]); s = s.slice(m[0].length); }
      }
    }
    if (!kinds.length) kinds.push(['o', 2, false]);
    const base1 = o.A ?? 'o';
    if (!/^[doxn]$/.test(base1)) stop(io, `invalid output address radix '${base1[0]}'; it must be one character from [doxn]`);
    const count1 = (v, what) => { const n = v == null ? null : /^0x/i.test(v) ? parseInt(v, 16) : amount(v); if (Number.isNaN(n)) stop(io, `invalid ${what} argument ${curly(v)}`); return n; }, skip = count1(o.j, '-j') || 0, most = count1(o.N, '-N'), least = Math.max(...kinds.map(([, n]) => n));
    let wide = o.w === true ? 32 : count1(o.w, '-w') ?? 16;
    if (!wide) stop(io, `invalid -w argument ${curly(o.w)}`);
    if (o.β != null) o.S = o.β;
    if (o.S != null && (o.all || []).some(([k]) => k === 't' || QUICK[k])) stop(io, 'no type may be specified when dumping strings');
    let b = await all(io, rest);
    if (io.code && !b.length) return io.code;
    if (skip > b.length) stop(io, 'cannot skip past end of combined input');
    if (wide % least) { io.err(`warning: invalid width ${wide}; using ${least} instead`); io.code = 0; wide = least; }
    b = b.slice(skip, most == null ? undefined : skip + most);
    if (o.S != null) { // words, with a 0 after them
      const least = o.S === true ? 3 : count1(o.S, '-S');
      for (let at = 0, from1 = 0; at < b.length + (b.length === most); at++) if (!b[at]) { if (at - from1 >= least) io.line(`${base1 === 'n' ? '' : `${(from1 + skip).toString({ o: 8, d: 10, x: 16 }[base1]).padStart(base1 === 'x' ? 6 : 7, '0')} `}${String.fromCharCode(...b.slice(from1, at))}`); from1 = at + 1; } else if (!(b[at] > 31 && b[at] < 127)) from1 = at + 1;
      return io.code;
    }
    const W = { a: () => 3, c: () => 3, f: (n) => (n === 8 ? 24 : 15), o: (n) => [0, 3, 6, 0, 11, 0, 0, 0, 22][n], x: (n) => 2 * n, d: (n) => [0, 4, 6, 0, 11, 0, 0, 0, 20][n], u: (n) => [0, 3, 5, 0, 10, 0, 0, 0, 20][n] }, room = Math.max(...kinds.map(([k, n]) => (W[k](n) + 1) * (wide / n)));
    const address = (n) => (base1 === 'n' ? '' : n.toString({ o: 8, d: 10, x: 16 }[base1]).padStart(base1 === 'x' ? 6 : 7, '0')), show = (k, n, at) => { if (k === 'a') { const c = b[at] & 127; return c < 33 ? NAMED7[c] : c === 127 ? 'del' : String.fromCharCode(c); } if (k === 'c') { const c = b[at]; return { 0: '\\0', 7: '\\a', 8: '\\b', 9: '\\t', 10: '\\n', 11: '\\v', 12: '\\f', 13: '\\r' }[c] || (c > 31 && c < 127 ? String.fromCharCode(c) : c.toString(8).padStart(3, '0')); } const v = valued(b, at, n); if (k === 'f') return pointed(v, n); return k === 'd' ? String(BigInt.asIntN(8 * n, v)) : k === 'u' ? String(v) : v.toString(k === 'x' ? 16 : 8).padStart(W[k](n), '0'); };
    let last = '', starred = false, out = '';
    for (let at = 0; at < b.length; at += wide) {
      const key = b.slice(at, at + wide).join();
      if (!o.v && at && key === last && at + wide <= b.length) { if (!starred) out += '*\n'; starred = true; continue; }
      starred = false; last = key;
      kinds.forEach(([k, n, z], i) => {
        const w = W[k](n), each = Math.ceil(wide / n), blank = room - (w + 1) * each;
        let l = '', left1 = blank;
        for (let j = 0; j < each; j++) { const next = Math.floor((blank * (each - 1 - j)) / each), gap = left1 - next; left1 = next; l += at + j * n < b.length ? show(k, n, at + j * n).padStart(w + 1 + gap) : ' '.repeat(z ? w + 1 + gap : 0); }
        out += `${i ? ' '.repeat(address(0).length) : address(at + skip)}${l}${z ? `  >${Array.from(b.slice(at, at + wide), (c) => (c > 31 && c < 127 ? String.fromCharCode(c) : '.')).join('')}<` : ''}\n`;
      });
    }
    if (base1 !== 'n') out += `${address(b.length + skip)}\n`;
    io.out(out);
    return io.code;
  }
  const forms8 = (n, one1) => ['"%07.7_Ax\n"', `"%07.7_ax " ${n} "${one1} " "\n"`], FORMS = { b: forms8('16/1', '%03o'), X: forms8('16/1', ' %02x'), c: forms8('16/1', '%3_c'), d: forms8('8/2', '  %05u'), o: forms8('8/2', ' %06o'), x: forms8('8/2', '   %04x'), C: ['"%08.8_Ax\n"', '"%08.8_ax  " 8/1 "%02x " "  " 8/1 "%02x " ', '"  |" 16/1 "%_p" "|\n"'] };
  async function hexdump(io) {
    const [o, rest] = io.opts('bXcCdoxn:s:vL::e:f:', { format: 'e', 'format-file': 'f', 'one-byte-octal': 'b', 'one-byte-hex': 'X', 'one-byte-char': 'c', canonical: 'C', 'two-bytes-decimal': 'd', 'two-bytes-octal': 'o', 'two-bytes-hex': 'x', length: 'n', skip: 's', 'no-squeezing': 'v', color: 'L' }), num = (v) => (/^0x/i.test(v) ? parseInt(v, 16) : amount(v));
    const asked = (o.all || []).filter(([k]) => FORMS[k] || /[ef]/.test(k));
    const forms = (asked.length > 1 || /[ef]/.test(asked[0]?.[0]) ? asked : []).flatMap(([k, v]) => { if (FORMS[k]) return FORMS[k]; if (k === 'e') return [v]; try { return split(read(v)).filter((l) => l.trim() && !/^\s*#/.test(l)); } catch (e) { if (!(e instanceof Fail)) throw e; return stop(io, `can't read ${v}: ${e.message}`); } }).map((f) => shapes(io, f));
    if (o.s && !rest.length && !io.fds.in.tty && io.fds.in.size == null) stop(io, 'stdin: Illegal seek');
    const skip1 = o.s ? num(o.s) : 0, how = latest(o, 'b', 'X', 'c', 'C', 'd', 'o', 'x')[0] || '';
    let b = await all(io, rest);
    if (io.code && !b.length && rest.length) { if (!rest.some((f) => core.at(f))) io.err('all input file arguments failed'); else io.code = 0; return io.code; }
    const skip = Math.min(skip1, b.length);
    b = b.slice(skip, o.n ? skip + num(o.n) : undefined);
    if (forms.length) {
      const size = Math.max(...forms.map((f) => f.size));
      if (!size || !b.length) return io.code;
      for (const f of forms) { const u = f[f.length - 1]; if (u && f.size < size && !u.set && u.size) u.reps += Math.floor((size - f.size) / u.size); }
      let last = '', starred = false, out = '';
      for (let at = 0; at < b.length; at += size) {
        const row = b.slice(at, at + size), key = row.join();
        if (!o.v && at && key === last && row.length === size) { if (!starred) out += '*\n'; starred = true; continue; }
        starred = false; last = key;
        for (const f of forms) {
          let to = 0;
          for (const u of f) { if (u.last) break; for (let i = u.reps; i; i--) u.list.forEach((p, k) => { const t = shaped(p, row, to, at + to + skip, to >= row.length); out += i === 1 && u.reps > 1 && k === u.list.length - 1 && p.text && /\s$/.test(t) ? t.slice(0, -1) : t; to += p.n; }); }
        }
      }
      for (const u of forms.flat().filter((x) => x.last).slice(-1)) for (const p of u.list) if (p.text != null || p.k === '_A' || p.k === '_a') out += shaped(p, b, 0, b.length + skip, false);
      io.out(out);
      return io.code;
    }
    const wide = how === 'C' ? 8 : 7, one1 = { b: (c) => ` ${c.toString(8).padStart(3, '0')}`, X: (c) => `  ${c.toString(16).padStart(2, '0')}`, c: (c) => ` ${({ 0: '\\0', 7: '\\a', 8: '\\b', 9: '\\t', 10: '\\n', 11: '\\v', 12: '\\f', 13: '\\r' }[c] || (c > 31 && c < 127 ? String.fromCharCode(c) : c.toString(8).padStart(3, '0'))).padStart(3)}` }[how], two = { d: (v) => `   ${String(v).padStart(5, '0')}`, o: (v) => `  ${v.toString(8).padStart(6, '0')}`, x: (v) => `    ${v.toString(16).padStart(4, '0')}`, '': (v) => ` ${v.toString(16).padStart(4, '0')}` }[how];
    let last = '', starred = false, out = '';
    for (let at = 0; at < b.length; at += 16) {
      const row = [...b.slice(at, at + 16)], key = row.join();
      if (!o.v && at && key === last && row.length === 16) { if (!starred) out += '*\n'; starred = true; continue; }
      starred = false; last = key;
      let l = '';
      if (how === 'C') l = `  ${Array.from({ length: 16 }, (_, i) => `${i < row.length ? row[i].toString(16).padStart(2, '0') : '  '}${i === 7 ? '  ' : ' '}`).join('')} |${row.map((c) => (c > 31 && c < 127 ? String.fromCharCode(c) : '.')).join('')}|`; else if (one1) l = Array.from({ length: 16 }, (_, i) => (i < row.length ? one1(row[i]) : '    ')).join(''); else for (let i = 0; i < 16; i += 2) l += i < row.length ? two(row[i] | ((row[i + 1] || 0) << 8)) : ' '.repeat(two(0).length);
      out += `${(at + skip).toString(16).padStart(wide, '0')}${l}\n`;
    }
    if (b.length || skip) out += `${(b.length + skip).toString(16).padStart(wide, '0')}\n`;
    io.out(out);
    return io.code;
  }
  async function xxd(io, args) {
    args.forEach((a, i) => { if (a === '-ps' || a === '-plain') args[i] = '-p'; });
    const [o, rest] = io.opts('abc:Cdeg:hil:n:o:prs:uvR:', {}), num = (v) => (/^0x/i.test(v) ? parseInt(v, 16) : amount(v));
    let text;
    try { text = rest[0] && rest[0] !== '-' ? read(rest[0]) : await io.stdin(); } catch (e) { if (!(e instanceof Fail)) throw e; io.fds.err.write(`xxd: ${e.message === SAY.EISDIR ? '' : `${rest[0]}: `}${e.message}\n`); return 2; }
    const out = rest[1] && rest[1] !== '-' ? open(rest[1], 'w', io).write : io.out;
    if (o.r && o.p) { // two digits make a byte; three that aren't any end the line
      let s = '', a = -1, b1 = -1;
      for (let i = 0; i < text.length; i++) {
        if (/\s/.test(text[i])) continue;
        const c = b1; b1 = a; a = '0123456789abcdef'.indexOf(text[i].toLowerCase());
        if (a >= 0 && b1 >= 0) { s += String.fromCharCode(b1 * 16 + a); a = -1; } else if (a < 0 && b1 < 0 && c < 0) { i = text.indexOf('\n', i); if (i < 0) break; }
      }
      out(fromBytes(s));
      return 0;
    }
    if (o.r) { let s = ''; for (const l of split(text)) { const h = (l.replace(/^[^:]*:/, '').match(/^\s*((?:[\da-fA-F]{2,} ?)*)(?: |$)/)?.[1] || '').replace(/\s/g, ''); for (let i = 0; i + 1 < h.length; i += 2) s += String.fromCharCode(parseInt(h.slice(i, i + 2), 16)); } out(fromBytes(s)); return 0; }
    const from = o.s ? num(o.s) : 0, b = Uint8Array.from(toBytes(text), (c) => c.charCodeAt(0)).slice(from, o.l ? from + num(o.l) : undefined), up = (s) => (o.u ? s.toUpperCase() : s), h2 = (c) => up(c.toString(16).padStart(2, '0'));
    if (o.p) { const w = o.c != null ? +o.c || Infinity : 30; let s = ''; for (let i = 0; i < b.length; i += w) s += `${[...b.slice(i, i + w)].map(h2).join('')}\n`; out(s); return 0; }
    if (o.i) { const name = (o.n || rest[0] || '').replace(/^(?=\d)/, '__').replace(/\W/g, '_'), w = +(o.c || (o.b ? 6 : 12)), l = []; for (let i = 0; i < b.length; i += w) l.push(`  ${[...b.slice(i, i + w)].map((c) => (o.b ? `0b${c.toString(2).padStart(8, '0')}` : `0${o.u ? 'X' : 'x'}${h2(c)}`)).join(', ')}`); out(`${name ? `unsigned char ${name}[] = {\n` : ''}${l.length ? `${l.join(',\n')}\n` : ''}${name ? `};\nunsigned int ${name}_len = ${b.length};\n` : ''}`); return 0; }
    const w = +(o.c || (o.b ? 6 : 16)), g = o.g != null ? +o.g || w : o.b ? 1 : o.e ? 4 : 2, unit = o.b ? 8 : 2;
    let s = '';
    for (let i = 0; i < b.length; i += w) {
      const row = [...b.slice(i, i + w)];
      let l = '';
      if (o.e) for (let k = 0; k < w; k += g) { const part = Array.from({ length: g }, (_, j) => (k + j < row.length ? h2(row[k + j]) : '  ')).reverse().join(''); l += `${part} `; } else for (let k = 0; k < w; k++) l += (k < row.length ? (o.b ? row[k].toString(2).padStart(8, '0') : h2(row[k])) : ' '.repeat(unit)) + ((k + 1) % g === 0 || k === w - 1 ? ' ' : '');
      s += `${(i + from + (o.o ? num(o.o) : 0)).toString(o.d ? 10 : 16).padStart(8, '0')}: ${l} ${row.map((c) => (c > 31 && c < 127 ? String.fromCharCode(c) : '.')).join('')}\n`;
    }
    out(s);
    return 0;
  }

  /* ------------------------------------------------------------------
     factor, expr and cal
     ------------------------------------------------------------------ */
  function factors(n) { // what it takes to make a number, from the smallest on
    const l = [], pow = (b, e, m) => { let r = 1n; for (b %= m; e; e >>= 1n) { if (e & 1n) r = (r * b) % m; b = (b * b) % m; } return r; };
    const prime = (m) => { if (m < 1369n) return true; let d = m - 1n, s = 0; while (!(d & 1n)) { d >>= 1n; s++; } return [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n].every((a) => { let x = pow(a, d, m); if (x === 1n || x === m - 1n) return true; for (let i = 1; i < s; i++) { x = (x * x) % m; if (x === m - 1n) return true; } return false; }); };
    const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; }, cut1 = (m) => { for (let c = 1n; ; c++) { let x = 2n, y = 2n, d = 1n; while (d === 1n) { x = (x * x + c) % m; y = (y * y + c) % m; y = (y * y + c) % m; d = gcd(x > y ? x - y : y - x, m); } if (d !== m) return d; } }; // Pollard's way
    for (const p of [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n]) while (n > 1n && n % p === 0n) { l.push(p); n /= p; }
    const go = (m) => { if (m === 1n) return; if (prime(m)) { l.push(m); return; } const d = cut1(m); go(d); go(m / d); };
    go(n);
    return l.sort((a, b) => (a < b ? -1 : +(a > b)));
  }
  async function factor(io) {
    const [o, rest] = io.opts('h', { exponents: 'h' }), list = rest.length ? rest : (await io.stdin()).split(/\s+/).filter(Boolean);
    for (const x of list) {
      if (!/^\+?\d+$/.test(x)) { io.err(`${curly(x)} is not a valid positive integer`); continue; }
      const n = BigInt(x);
      if (n > 2n ** 100n) { io.err(`${curly(x)} is too large for this practice shell`); continue; }
      const l = n ? factors(n) : [], by = new Map();
      l.forEach((p) => by.set(p, (by.get(p) || 0) + 1));
      io.line(`${n}:${(o.h ? [...by].map(([p, k]) => (k > 1 ? `${p}^${k}` : p)) : l).map((p) => ` ${p}`).join('')}`);
      await breathe();
    }
    return io.code;
  }
  function expr(io) {
    const { args } = io, whole1 = (s) => /^-?\d+$/.test(s);
    if (!args.length) no(io, 'missing operand', 2);
    if (args.length === 1 && args[0] === '--help') throw new Usage(manual('expr'), 0);
    let i = args[0] === '--' ? 1 : 0;
    const bad = (text) => { throw new Usage(`expr: ${text}\n`, 2); }, int = (s) => (whole1(s) ? BigInt(s) : bad('non-integer argument')), nil = (s) => /^-?0*$/.test(s), next = () => { if (i >= args.length) bad(`syntax error: missing argument after ${curly(args[i - 1])}`); return args[i++]; };
    const fit = (s, p) => { const re = new Pattern(p, { more: false, by: 'expr' }), m = re.tree && re.exec(s); const hit = m && m.index === 0 ? m : null; return re.groups ? (hit ? hit[1] ?? '' : '') : String(hit ? [...hit[0]].length : 0); };
    const primary = () => {
      const a = next();
      if (a === '(') { const v = or(); if (i >= args.length) bad(`syntax error: expecting ')' after ${curly(args[i - 1])}`); if (args[i] !== ')') bad(`syntax error: expecting ')' instead of ${curly(args[i])}`); i++; return v; }
      if (a === ')') bad("syntax error: unexpected ')'");
      if (a === '+') return next();
      if (a === 'length') return String([...primary()].length);
      if (a === 'match') { const s = primary(); return fit(s, primary()); }
      if (a === 'index') { const s = [...primary()], set = [...primary()]; return String(s.findIndex((c) => set.includes(c)) + 1); }
      if (a === 'substr') { const s = [...primary()], from = primary(), n = primary(); if (!whole1(from) || !whole1(n) || +from < 1 || +n < 1) return ''; return s.slice(from - 1, +from - 1 + +n).join(''); }
      return a;
    };
    const chain = (below, ops, does) => () => { let a = below(); while (i < args.length && ops.includes(args[i])) { const op = args[i++]; a = does(op, a, below()); } return a; };
    const match = chain(primary, [':'], (_, a, b) => fit(a, b)), product = chain(match, ['*', '/', '%'], (op, a, b) => { const x = int(a), y = int(b); if (op !== '*' && !y) bad('division by zero'); return String(op === '*' ? x * y : op === '/' ? x / y : x % y); }), sum = chain(product, ['+', '-'], (op, a, b) => String(op === '+' ? int(a) + int(b) : int(a) - int(b)));
    const compare = chain(sum, ['<', '<=', '=', '==', '!=', '>=', '>'], (op, a, b) => { const c = whole1(a) && whole1(b) ? (BigInt(a) < BigInt(b) ? -1 : +(BigInt(a) > BigInt(b))) : byName(a, b); return String(+({ '<': c < 0, '<=': c <= 0, '=': !c, '==': !c, '!=': !!c, '>=': c >= 0, '>': c > 0 }[op])); });
    const and = chain(compare, ['&'], (_, a, b) => (nil(a) || nil(b) ? '0' : a)), or = chain(and, ['|'], (_, a, b) => (!nil(a) ? a : !nil(b) ? b : '0')), v = or();
    if (i < args.length) bad(`syntax error: unexpected argument ${curly(args[i])}`);
    io.line(v);
    return nil(v) ? 1 : 0;
  }
  const NAMES12 = 'January February March April May June July August September October November December'.split(' ');
  function cal(io) {
    const [o, rest] = io.opts('13n:SsmjyYw::vc:αβ::h', { one: '1', three: '3', months: 'n', span: 'S', sunday: 's', monday: 'm', julian: 'j', year: 'y', twelve: 'Y', week: 'w', vertical: 'v', columns: 'c', color: 'β' }), now = new Date(clock());
    if (o.v) stop(io, '-v: not in this practice shell');
    const [k0, v0] = latest(o, '1', '3', 'n'), many = k0 === 'n' ? +v0 || 0 : +(k0 || 0);
    if (o.n != null && !/^\d+$/.test(o.n)) stop(io, `invalid month argument: '${o.n}'`);
    apart(io, o, { y: 'year', Y: 'twelve', n: 'months' }, 'yY yn Yn');
    let [y, m, d] = [now.getFullYear(), now.getMonth(), now.getDate()], day = d, whole1 = o.y;
    if (rest.length > 3) throw new Usage('cal: bad usage\nTry \'cal --help\' for more information.\n');
    if (rest.length) {
      const l = [...rest], year = l.pop(), name = (s) => { const k = NAMES12.findIndex((n) => n.toLowerCase().startsWith(s.toLowerCase())); return s.length > 2 && k >= 0 ? k : -1; };
      if (rest.length === 1 && !/^\d+$/.test(year)) { const at = name(year); if (at >= 0) { m = at; day = 0; } else { const t = core.dated(year); if (Number.isNaN(t)) stop(io, `failed to parse timestamp or unknown month name: ${year}`); const x = new Date(t); [y, m, day] = [x.getFullYear(), x.getMonth(), x.getDate()]; } } else {
        if (!/^\d+$/.test(year)) stop(io, `illegal year value: '${year}'`);
        y = +year;
        if (y < 1 || y > 2147483646) stop(io, 'illegal year value: use positive integer');
        if (l.length) { const x = l.pop(), at = /^\d+$/.test(x) ? x - 1 : name(x); if (at < 0 && !/^\d+$/.test(x)) stop(io, `unknown month name: ${x}`); if (at < 0 || at > 11) stop(io, 'illegal month value: use 1-12'); m = at; day = 0; } else { whole1 ||= !k0; day = 0; }
        if (l.length) { day = /^\d+$/.test(l[0]) ? +l[0] : stop(io, `illegal day value: '${l[0]}'`); const most = new Date(Date.UTC(2000 + (y % 400), m + 1, 0)).getUTCDate(); if (day < 1 || day > most) stop(io, `illegal day value: use 1-${most}`); }
        if (y === now.getFullYear() && !day && (whole1 || m === now.getMonth())) day = d;
      }
    }
    const leap = (x) => (x % 4 === 0 && (x < 1753 || x % 100 !== 0 || x % 400 === 0)), long = (x, k) => (k === 1 ? 28 + leap(x) : [31, 0, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][k]), before = (x, k) => { let n = 0; for (let i = 0; i < k; i++) n += long(x, i); return n; };
    const ofWeek = (x, k, dd) => { const old = x < 1752 || (x === 1752 && (k < 8 || (k === 8 && dd < 14))), a = Math.floor((14 - (k + 1)) / 12), yy = x + 4800 - a, mm = k + 1 + 12 * a - 3, jdn = dd + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) + (old ? -32083 : -Math.floor(yy / 100) + Math.floor(yy / 400) - 32045); return (jdn + 1) % 7; }; // the calendar changed in September 1752
    const first = o.s ? 0 : o.m || !core.inC('LC_TIME') ? 1 : 0, w = o.j ? 3 : 2, weeks = o.w != null, names = 'Sun Mon Tue Wed Thu Fri Sat'.split(' ').map((d1) => d1.slice(0, w)), middle = (t, n) => ' '.repeat(Math.max(0, Math.ceil((n - t.length) / 2))) + t + ' '.repeat(Math.max(0, Math.floor((n - t.length) / 2))), wide = 7 * (w + 1) - 1 + (weeks ? 3 : 0), today = (x, k, dd) => x === y && k === m && dd === day && (day !== d || !rest.length || y !== now.getFullYear() || k === now.getMonth()) && io.tty;
    const weekOf = (x, k, dd) => { const jan = ofWeek(x, 0, 1), at = before(x, k) + dd, add = (first ? jan + (jan > 4 ? -2 : 5) : jan + 6) - (x === 1752 && at > 246 ? 11 : 0), early = (t) => t > 0 && t < 4; return at + add < 7 ? weekOf(x - 1, 11, 31) : first && at > 362 && early(ofWeek(x, k, dd)) && early(ofWeek(x, 11, 31)) ? 1 : Math.floor((at + add) / 7); };
    const month = (x, k, titled) => { // eight lines
      const l = [middle(titled ? `${NAMES12[k]} ${String(x).padStart(4, '0')}` : NAMES12[k], wide), (weeks ? '   ' : '') + Array.from({ length: 7 }, (_, i) => names[(i + first) % 7]).join(' ')];
      let row = [], n = (ofWeek(x, k, 1) - first + 7) % 7;
      for (let i = 0; i < n; i++) row.push(' '.repeat(w));
      const push = (dd) => { while (row.length < 7) row.push(' '.repeat(w)); l.push((weeks ? `${String(weekOf(x, k, dd)).padStart(2)} ` : '') + row.join(' ')); row = []; };
      let last = 0;
      for (let dd = 1; dd <= long(x, k); dd++) { if (x === 1752 && k === 8 && dd > 2 && dd < 14) continue; const s = String(o.j ? before(x, k) + dd : dd).padStart(w); row.push(today(x, k, dd) ? `\x1b[7m${s}\x1b[0m` : s); last = dd; if (row.length === 7) push(dd); }
      if (row.length) push(last);
      while (l.length < 8) l.push(' '.repeat(wide));
      return l;
    };
    const gap = whole1 || o.Y ? '   ' : '  ', beside = (list) => list[0].map((_, i) => list.map((l) => l[i]).join(gap));
    const n = many || (whole1 || o.Y ? 12 : 1), from = [y, (whole1 ? 0 : m) - (o.S || o['3'] ? n >> 1 : 0)], per = n === 1 ? 1 : o.c && +o.c ? +o.c : Math.max(1, Math.min(3, Math.floor(((io.tty ? core.host.width?.() || 80 : 1e9) + gap.length) / (wide + gap.length))) || 1), lines = [];
    if (whole1) lines.push(middle(String(y).padStart(4, '0'), per * (wide + 3) - 3), '');
    for (let k = 0; k < n; k += per) lines.push(...beside(Array.from({ length: Math.min(per, n - k) }, (_, i) => { const t = from[1] + k + i; return month(from[0] + Math.floor(t / 12), ((t % 12) + 12) % 12, !whole1); })));
    lines.forEach((l) => io.line(l));
    return 0;
  }

  /* ------------------------------------------------------------------
     Small ones: mktemp, truncate, timeout, watch and what the machine knows
     ------------------------------------------------------------------ */
  function mktemp(io) {
    const [o, rest] = io.opts('duqp:tα:β::', { directory: 'd', 'dry-run': 'u', quiet: 'q', suffix: 'α', tmpdir: 'β' });
    if (rest.length > 1) no(io, 'too many templates');
    const env = core.environ(), t = (rest[0] ?? 'tmp.XXXXXXXXXX') + (o.α || ''), m = /^([^]*?)(X{3,})([^X/]*)$/.exec(t.replace(/(X{3,})(?=[^X]*$)/, '$1'));
    if (!m) stop(io, `too few X's in template ${curly(rest[0])}`);
    const dir = o.p ?? (typeof o.β === 'string' ? o.β : null) ?? (o.t || o.β || !rest.length ? env.TMPDIR || '/tmp' : null);
    if (dir != null && t[0] === '/') stop(io, `invalid template, ${curly(rest[0])}; with --tmpdir, it may not be absolute`);
    const at = t.lastIndexOf('X') + 1, run = /X+$/.exec(t.slice(0, at))[0].length, LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789', name = t.slice(0, at - run) + Array.from({ length: run }, () => LETTERS[Math.floor(Math.random() * 62)]).join('') + t.slice(at), path = dir != null ? joined(dir, name) : name;
    if (!o.u) { try { const w = walk(path); put(w.dir, w.name, fresh(o.d ? 'd' : '-', o.d ? { kids: new Map() } : { data: '' }, o.d ? 0o700 : 0o600)); const n = get(path); n.mode = o.d ? 0o700 : 0o600; } catch (e) { if (!(e instanceof Fail)) throw e; if (o.q) return 1; stop(io, `failed to create ${o.d ? 'directory' : 'file'} via template ${curly(dir != null ? joined(dir, t) : t)}: ${e.message}`); } }
    io.line(path);
    return 0;
  }
  function truncate(io) {
    const [o, rest] = io.opts('cs:r:o', { 'no-create': 'c', size: 's', reference: 'r', 'io-blocks': 'o' });
    if (o.s == null && o.r == null) no(io, `you must specify either ${curly('--size')} or ${curly('--reference')}`);
    const [, way, v] = /^\s*([-+<>/%]?)([^]*)$/.exec(o.s ?? '+0'), n = amount(v) * (o.o ? 4096 : 1);
    if (Number.isNaN(n)) stop(io, `Invalid number: ${curly(o.s)}`);
    if (/[/%]/.test(way) && !n) stop(io, 'division by zero');
    if (!rest.length) no(io, 'missing file operand');
    const like = o.r != null ? attempt(io, `cannot stat ${q(o.r)}`, () => sizeOf(get(o.r))) : null;
    if (o.r != null && like == null) return 1;
    for (const f of rest) {
      let x;
      try { if (o.c && !walk(f).node) continue; x = core.open(f, true); } catch (e) { if (!(e instanceof Fail)) throw e; io.err(`cannot open ${q(f)} for writing: ${e.message}`); continue; }
      const had = like ?? sizeOf(x), to = Math.max(0, { '+': had + n, '-': had - n, '<': Math.min(had, n), '>': Math.max(had, n), '/': Math.floor(had / (n || 1)) * n, '%': Math.ceil(had / (n || 1)) * n }[way] ?? n), now = x.data || '';
      if (to <= bytes(now)) { x.data = piece(now, 0, to); delete x.size; } else if (to < 1e5) { x.data = now + '\0'.repeat(to - bytes(now)); delete x.size; } else x.size = to;
      core.touchNode(x);
    }
    return io.code;
  }
  const seconds = (s) => { const m = /^(\d+(?:\.\d*)?|\.\d+)([smhd]?)$/.exec(s); return m ? m[1] * { s: 1, m: 60, h: 3600, d: 86400 }[m[2] || 's'] : NaN; };
  async function timeout(io) {
    const o = { s: 'TERM' }, { args } = io, wrong = (text) => { throw new Usage(`timeout: ${text}\n${help(io)}`, 125); };
    let i = 0;
    for (; i < args.length && /^-./.test(args[i]); i++) {
      const a = args[i], m = /^(?:-(k|s)([^]*)|--(kill-after|signal)(?:=([^]*))?)$/.exec(a);
      if (a === '--') { i++; break; }
      if (a === '--help') throw new Usage(manual('timeout'), 0);
      if (m) { const v = m[2] || m[4] || args[++i]; if (v == null) wrong(`option requires an argument -- '${m[1]}'`); o[m[1] || m[3][0]] = v; } else if (/^(-f|--foreground)$/.test(a)) o.f = true; else if (/^(-p|--preserve-status)$/.test(a)) o.p = true; else if (/^(-v|--verbose)$/.test(a)) o.v = true; else wrong(`invalid option -- '${a.replace(/^-+/, '')[0]}'`);
    }
    const [limit, ...cmd] = args.slice(i), after = limit == null ? null : seconds(limit), more = o.k != null ? seconds(o.k) : null, sig = core.signal(o.s);
    if (!cmd.length) throw new Usage(help(io), 125);
    if (Number.isNaN(after)) wrong(`invalid time interval ${curly(limit)}`);
    if (Number.isNaN(more)) wrong(`invalid time interval ${curly(o.k)}`);
    if (sig == null) wrong(`${curly(o.s)}: invalid signal`);
    const no = core.refused(io, cmd[0], 'failed to run command ');
    if (no) return no;
    const t = core.task, me = core.inner(t);
    let struck = '';
    const under = (p) => [p, ...[...core.procs.values()].filter((x) => x.ppid === p.pid).flatMap(under)];
    const strike = (s) => { const p = t.frames[t.frames.indexOf(me) + 1]; if (!p) return; if (o.v) io.fds.err.write(`timeout: sending signal ${s} to command ${curly(cmd[0])}\n`); struck = s; for (const x of o.f ? [p] : under(p).reverse()) { core.hit(x, s); if (s !== 'KILL') core.hit(x, 'CONT'); } if (s === 'KILL' && !o.f) core.hit(me, s); }, clocks = [];
    if (after) { clocks.push(setTimeout(() => strike(sig), Math.min(2 ** 31 - 1, after * 1000))); if (more != null) clocks.push(setTimeout(() => strike('KILL'), Math.min(2 ** 31 - 1, (after + more) * 1000))); }
    me.mute = true;
    try { const code = await io.run(cmd); if (me.fallenBy && !struck) throw new core.Killed(me, me.fallenBy); return struck && !o.p ? (struck === 'KILL' ? 137 : 124) : code; } finally { clocks.forEach(clearTimeout); me.mute = false; }
  }
  async function watch(io) {
    const o = { n: '2' }, { args } = io;
    let i = 0;
    for (; i < args.length && /^-./.test(args[i]); i++) { const a = args[i], m = /^(?:-n|--interval=?)([^]*)$/.exec(a); if (a === '--') { i++; break; } if (a === '--help') throw new Usage(manual('watch'), 0); if (m) o.n = m[1] || args[++i]; else if (/^-[bcCdeftgxw]+$/.test(a)) [...a.slice(1)].forEach((c) => { o[c] = true; }); else if (/^--(differences|no-title|chgexit|errexit|exec|color|beep|no-wrap)$/.test(a)) o[{ differences: 'd', 'no-title': 't', chgexit: 'g', errexit: 'e', exec: 'x' }[a.slice(2)] || 'c'] = true; else throw new Usage(`watch: invalid option -- '${a.replace(/^-+/, '')[0]}'\n\n${manual('watch')}`, 1); }
    const cmd = args.slice(i), every = Math.max(0.1, +o.n), text = cmd.join(' '), page = io.fds.out.tty && io.fds.in.tty ? core.host.screen?.(false, 'q', true) : null;
    if (!cmd.length) throw new Usage(manual('watch'), 1);
    if (!(+o.n >= 0)) stop(io, `failed to parse argument: '${o.n}'`);
    if (!page) stop(io, 'it needs the screen to itself');
    let was = null, code = 0;
    try {
      for (;;) {
        while (!core.isFront(core.task)) { core.stopJob(core.task.job); await core.away(); }
        const to = pipe();
        code = await start(o.x ? cmd : ['sh', '-c', text], { ...io.fds, in: { text: '' }, out: to, err: to }, true);
        const [w, h] = page.size(), l = lined(to.text).map((x) => x.replace(/\n$/, '')), old = was, first = `Every ${every.toFixed(1)}s: `, stamp = `${core.HOST}: ${strftime('%a %b %e %T %Y', clock())}`, room = w - first.length - stamp.length - 1;
        was = l;
        const row = (x, k) => { const c = [...x].slice(0, w), b = [...(old?.[k] || '')]; return o.d && old ? c.map((y, j) => (y !== b[j] ? `\x1b[7m${y}\x1b[27m` : y)).join('') : c.join(''); };
        page.draw([...(o.t ? [] : [room > 0 ? `${first}${text.length > room ? `${text.slice(0, Math.max(0, room - 3))}...` : text}`.padEnd(w - stamp.length) + stamp : stamp.slice(0, w), '']), ...l.slice(0, h - (o.t ? 0 : 2)).map(row)].join('\n'));
        if ((o.g && old && old.join('\n') !== l.join('\n')) || (o.e && code)) break;
        const end = clock() + every * 1000;
        let key;
        while ((key = await core.away(() => page.key(Math.max(50, end - clock())))) != null && !/^(q|Q| )$/.test(key));
        if (/^q$/i.test(key || '')) break;
      }
    } catch (e) { if (!(e instanceof core.Killed && e.sig === 'INT')) throw e; } finally { page.close(); }
    return o.e ? code : 0;
  }

  /* ------------------------------------------------------------------
     cat, and what each of them says of itself
     ------------------------------------------------------------------ */
  async function cat(io) {
    const [o, rest] = io.opts('AbeEnstTuv', { 'number-nonblank': 'b', number: 'n', 'squeeze-blank': 's', 'show-nonprinting': 'v', 'show-ends': 'E', 'show-tabs': 'T', 'show-all': 'A' }), odd = o.v || o.A || o.e || o.t, ends = o.E || o.A || o.e, tabs = o.T || o.A || o.t, some = odd || ends || tabs || o.b || o.n || o.s;
    const seen = (s) => (odd ? [...toBytes(s)].map((x) => { const c = x.charCodeAt(0), low = (b) => (b < 32 ? `^${String.fromCharCode(b + 64)}` : b === 127 ? '^?' : String.fromCharCode(b)); return c === 9 ? '\t' : c < 128 ? low(c) : `M-${low(c - 128)}`; }).join('') : ends ? s.replace(/\r$/, '^M') : s).split('\t').join(tabs ? '^I' : '\t');
    let n = 0, start = true, blank = false;
    for await (const [f, text] of io.texts(rest, undefined, true)) {
      if (f !== '-' && text && io.fds.out.node === get(f)) { io.err(`${ifOdd(f)}: input file is output file`); continue; }
      if (!some) {
        const to = io.fds.out.node, gone = f !== '-' && get(f).type === '-' ? sizeOf(get(f)) - bytes(text) : 0; // a photo says it's bigger than what is in it here
        if (text || f !== '-') io.out(text);
        if (gone > 0 && to?.type === '-') to.size = sizeOf(to) + gone;
        continue;
      }
      let out = '';
      for (const l of lined(text)) {
        const end = l.endsWith('\n'), body = end ? l.slice(0, -1) : l, none = start && !body;
        if (none && blank && o.s) continue;
        out += (start && (o.b ? body : o.n) ? `${String(++n).padStart(6)}\t` : '') + seen(body) + (end ? (ends ? '$\n' : '\n') : '');
        blank = none;
        start = end;
      }
      io.out(out);
    }
  }
  function nproc(io) {
    const [o, rest] = io.opts('αβ:', { all: 'α', ignore: 'β' }), all = (attempt(io, '/proc/cpuinfo', () => read('/proc/cpuinfo')) || '').match(/^processor/gm)?.length || 1;
    if (rest.length) no(io, `extra operand ${curly(rest[0])}`);
    if (o.β != null && !/^\d+$/.test(o.β)) stop(io, `invalid number: ${curly(o.β)}`);
    io.line(Math.max(1, all - (o.β || 0)));
  }

  const FILES = '[OPTION]... [FILE]...', z = 'z:lines end with NUL, not with a newline';
  Object.assign(PROGRAMS, {
    awk: [awk, 'pattern scanning and processing language', "[-F fs] [-v var=value] 'program' [file ...]", "F:what separates the fields|v:give a variable a value before it starts|f:read the program from a file| --csv:the fields are those of a CSV file| $0, $1, $2 …:the line and its fields. NF is how many there are, NR the number of the line| BEGIN { … }:is done before the first line, and END { … } after the last"],
    base32: [base64, 'base32 encode or decode data and print to standard output', '[OPTION]... [FILE]', "d:decode data|i:when decoding, ignore non-alphabet characters|w:wrap encoded lines after this many characters (default 76). Use 0 to disable line wrapping", true],
    base64: [base64, 'base64 encode or decode data and print to standard output', '[OPTION]... [FILE]', "d:decode data|i:when decoding, ignore non-alphabet characters|w:wrap encoded lines after this many characters (default 76). Use 0 to disable line wrapping"],
    cal: [cal, 'display a calendar', '[OPTION]... [[[day] month] year]', '1:show only a single month (default)|3:show three months spanning the date|n:show this many months starting with the date’s month|y:show the whole year|Y:show the next twelve months|m:Monday as first day of week|s:Sunday as first day of week|j:use day-of-year for all calendars|w:show week numbers'],
    cat: [cat, 'concatenate files and print on the standard output', FILES, 'A:the same as -vET|b:number nonempty output lines, overrides -n|e:the same as -vE|E:display $ or ^M$ at end of each line|n:number all output lines|s:suppress repeated empty output lines|t:the same as -vT|T:display TAB characters as ^I|v:use ^ and M- notation, except for LFD and TAB'],
    cmp: [cmp, 'compare two files byte by byte', '[OPTION]... FILE1 [FILE2 [SKIP1 [SKIP2]]]', 'b:print differing bytes|i:skip this many bytes at the start of both|l:output byte numbers and differing byte values|n:compare at most this many bytes|s:suppress all normal output'],
    column: [column, 'columnate lists', '[OPTION]... [FILE]...', 't:make a table of it|s:what separates the columns, instead of blanks|o:what to put between them, instead of two spaces|N:names for the columns, separated by commas|R:align text on the right in these columns|H:don’t show these columns|x:fill rows before columns|c:the width of the output in characters|J:print it as JSON (with -N)|n:the name of the table, for JSON|O:specify order of output columns|K:use the first row as table header|d:don’t print header|C:define a column: -C name=price,right|l:maximal number of input columns|T:truncate text in these columns when necessary|W:wrap text in these columns when necessary|E:don’t count long text in these columns to the column’s width|m:fill all available space|e:repeat header for each page|L:don’t ignore empty lines|r:draw this column as a tree. -i has the line’s ID, and -p its parent’s|S:at least this many spaces between columns, and no tabs'],
    comm: [comm, 'compare two sorted files line by line', '[OPTION]... FILE1 FILE2', `1:suppress lines unique to FILE1|2:suppress lines unique to FILE2|3:suppress lines that appear in both files|${z}| --total:output a summary| --output-delimiter=STR:separate columns with STR`],
    cut: [cut, 'remove sections from each line of files', 'OPTION... [FILE]...', `b:select only these bytes|c:select only these characters|d:use this instead of TAB between the fields|f:select only these fields: 1, 2-4, -3, 5-|s:do not print lines not containing delimiters| --complement:everything but the selected| --output-delimiter=STR:what to put between them|${z}`],
    diff: [diff, 'compare files line by line', '[OPTION]... FILES', 'u:output 3 lines of context, as in a patch. -U takes another number|c:the older kind of context|y:output in two columns|W:how wide those may be (130)|q:report only when files differ|s:report when two files are the same|r:recursively compare any subdirectories found|N:treat absent files as empty|x:exclude files that match this pattern|i:ignore case differences|w:ignore all white space|b:ignore changes in the amount of white space|B:ignore changes where lines are all blank|Z:ignore white space at line end|E:ignore changes due to tab expansion|I:ignore changes where all lines match this|a:treat all files as text|e:output an ed script|n:output an RCS format diff|p:show which C function each change is in|F:show the most recent line matching this|L:use this instead of file name and timestamp|t:expand tabs to spaces in output|D:output merged file with #ifdef and this name| --suppress-common-lines:with -y, do not output common lines| --left-column:with -y, output only the left column of common lines| --strip-trailing-cr:strip trailing carriage return on input| --no-dereference:don’t follow symbolic links| --color:in colour'],
    expand: [expand, 'convert tabs to spaces', FILES, 'i:do not convert tabs after non blanks|t:have tabs this many characters apart, not 8'],
    expr: [expr, 'evaluate expressions', 'EXPRESSION', ' ARG1 + ARG2:the sum. - * / and % are there too| ARG1 = ARG2:1 or 0. <, <=, !=, >= and > are there too| match STRING REGEXP:the same as STRING : REGEXP: how much of STRING fits, from its start, or what is in \\( … \\)| length STRING:length of STRING| substr STRING POS LENGTH:a part of it, POS counted from 1| index STRING CHARS:where one of CHARS is in it, or 0'],
    factor: [factor, 'factor numbers', '[OPTION] [NUMBER]...', 'h:print repeated factors in form p^e unless e is 1'],
    fold: [fold, 'wrap each input line to fit in specified width', FILES, 'b:count bytes rather than columns|c:count characters rather than columns|s:break at spaces|w:use this many columns instead of 80'],
    grep: [grep, 'print lines that match patterns', '[OPTION]... PATTERNS [FILE]...', 'E:PATTERNS are extended regular expressions|F:PATTERNS are strings|P:PATTERNS are Perl regular expressions|e:use this as a pattern. It can be there more than once|f:take PATTERNS from this file|i:ignore case distinctions|w:match only whole words|x:match only whole lines|v:select non-matching lines|c:print only a count of selected lines per FILE|l:print only names of FILEs with selected lines|L:print only names of FILEs with no selected lines|m:stop after this many selected lines|o:show only nonempty parts of lines that match|q:suppress all normal output|s:suppress error messages|n:print line number with output lines|b:print the byte offset with output lines|H:print file name with output lines|h:suppress the file name prefix on output|r:search directories too, and all that is in them|R:likewise, but follow all symlinks| --include=GLOB:search only files that match GLOB| --exclude=GLOB:skip files that match GLOB| --exclude-dir=GLOB:skip directories that match GLOB| --exclude-from=FILE:skip files that match any pattern from FILE|A:print this many lines after each|B:print this many lines before each|C:print this many lines around each| --group-separator=SEP:print SEP on line between matches with context|a:process a binary file as if it were text|I:skip binary files|d:what to do with directories: read, recurse or skip|z:a data line ends in 0 byte, not newline|Z:print 0 byte after FILE name|T:make tabs line up (if needed)| --label=LABEL:use LABEL as the standard input file name prefix| --color=always:the colours in a pipe too'],
    head: [head, 'output the first part of files', FILES, `c:print the first NUM bytes. With a - in front, all but the last NUM|n:print the first NUM lines instead of the first 10. With a - in front, all but the last NUM|q:never print headers giving file names|v:always print headers giving file names|${z}`],
    hexdump: [hexdump, 'display file contents in hexadecimal, decimal, octal, or ascii', FILES, 'C:canonical hex+ASCII display|b:one-byte octal display|c:one-byte character display|d:two-byte decimal display|o:two-byte octal display|x:two-byte hexadecimal display|n:interpret only this many bytes of input|s:skip this many bytes from the beginning|v:show all the data, equal lines too'],
    join: [join, 'join lines of two files on a common field', '[OPTION]... FILE1 FILE2', `1:join on this field of file 1|2:join on this field of file 2|j:the same as -1 and -2 with it|t:use this as input and output field separator|a:also print unpairable lines from file 1 or 2|v:like -a, but suppress joined output lines|e:put this where an input field is missing|o:the fields to print: 1.2,2.3 or auto|i:ignore differences in case| --header:treat the first line in each file as field headers|${z}`],
    md5sum: [sums, 'compute and check MD5 message digest', FILES, 'c:read checksums from the FILEs and check them|b:read in binary mode| --tag:create a BSD-style checksum| --quiet:don’t print OK for each successfully verified file| --status:don’t output anything, status code shows success|w:warn about improperly formatted checksum lines'],
    mktemp: [mktemp, 'create a temporary file or directory', '[OPTION]... [TEMPLATE]', 'd:create a directory, not a file|u:do not create anything; merely print a name|q:suppress messages about failures|p:interpret TEMPLATE relative to this directory|t:the same with $TMPDIR, or else /tmp| --suffix=SUFF:append SUFF to TEMPLATE'],
    nl: [nl, 'number lines of files', FILES, 'b:which lines to number: a for all, t for nonempty ones, n for none, pREGEX for those that match|h:the same for the header, and -f for the footer|i:line number increment at each line|l:count this many empty lines as one|n:the format: ln, rn or rz|s:what to add after the number, instead of a TAB|v:first line number for each section|w:use this many columns for line numbers|p:do not reset line numbers for each section'],
    nproc: [nproc, 'print the number of processing units available', '[OPTION]...', ' --all:print the number of installed processors| --ignore=N:if possible, exclude N processing units'],
    od: [od, 'dump files in octal and other formats', FILES, 'A:the radix of the addresses: d, o, x or n for none|j:skip this many bytes first|N:limit dump to this many bytes|t:the formats: a, c, d, o, u or x, with a size, as in x1|v:do not use * to mark line suppression|w:output this many bytes per line|c:the same as -t c|b:the same as -t o1|x:the same as -t x2'],
    paste: [paste, 'merge lines of files', FILES, `d:use these one after the other instead of TABs|s:paste one file at a time instead of in parallel|${z}`],
    rev: [rev, 'reverse lines characterwise', '[FILE]...', '0:lines end with NUL, not with a newline'],
    sed: [sed, 'stream editor for filtering and transforming text', '[OPTION]... {script-only-if-no-other-script} [input-file]...', 'n:suppress automatic printing of pattern space|e:add the script to the commands to be executed|f:add the contents of a file to the commands to be executed|E:use extended regular expressions in the script|i:edit files in place. -i.bak keeps the old one as well|s:consider files as separate rather than as a single continuous long stream|z:separate lines by NUL characters| s/OLD/NEW/:put NEW in place of OLD, the first in each line. With g at the end, all of them| 5d:delete line 5. 2,4d are three lines, /WORD/d those with WORD| 5p:print line 5, best with -n| y/abc/xyz/:turn each a into x, b into y and c into z| 3i TEXT:put a line with TEXT before line 3. 3a is after it, and 3c instead of it| 5q:stop after line 5'],
    seq: [seq, 'print a sequence of numbers', '[OPTION]... LAST\nor:  seq [OPTION]... FIRST LAST\nor:  seq [OPTION]... FIRST INCREMENT LAST', 'f:use printf style floating-point FORMAT|s:use this to separate numbers (default: \\n)|w:equalize width by padding with leading zeroes'],
    sha1sum: [sums, 'compute and check SHA1 message digest', FILES, 'c:read checksums from the FILEs and check them|b:read in binary mode| --tag:create a BSD-style checksum'],
    sha256sum: [sums, 'compute and check SHA256 message digest', FILES, 'c:read checksums from the FILEs and check them|b:read in binary mode| --tag:create a BSD-style checksum| --quiet:don’t print OK for each successfully verified file| --status:don’t output anything, status code shows success|w:warn about improperly formatted checksum lines'],
    sha512sum: [sums, 'compute and check SHA512 message digest', FILES, 'c:read checksums from the FILEs and check them|b:read in binary mode| --tag:create a BSD-style checksum'],
    shuf: [shuf, 'generate random permutations', '[OPTION]... [FILE]\nor:  shuf -e [OPTION]... [ARG]...\nor:  shuf -i LO-HI [OPTION]...', `e:treat each ARG as an input line|i:treat each number LO through HI as an input line|n:output at most this many lines|o:write result to this file instead of standard output|r:output lines can be repeated|${z}`],
    sort: [sort, 'sort lines of text files', FILES, `b:ignore leading blanks|d:consider only blanks and alphanumeric characters|f:fold lower case to upper case characters|g:compare according to general numerical value|h:compare human readable numbers (e.g., 2K 1G)|M:compare (unknown) < 'JAN' < ... < 'DEC'|n:compare according to string numerical value|R:shuffle, but group identical keys|r:reverse the result of comparisons|V:natural sort of (version) numbers within text|k:sort via a key: -k2 from field 2 on, -k2,2 only field 2, -k2,2n as numbers|t:use this instead of non-blank to blank transition between the fields|u:output only the first of lines with equal keys|s:stabilize sort by disabling last-resort comparison|c:check for sorted input; do not sort|m:merge already sorted files; do not sort|o:write result to this file instead of standard output|${z}`],
    split: [splitUp, 'split a file into pieces', '[OPTION]... [FILE [PREFIX]]', 'l:put this many lines per output file|b:put this many bytes per output file|C:put at most this many bytes of lines per output file|n:generate this many output files|d:use numeric suffixes starting at 0, not alphabetic|x:the same in hexadecimal|a:generate suffixes of this length (default 2)| --additional-suffix=SUFFIX:append SUFFIX to file names| --verbose:print a diagnostic just before each output file is opened'],
    sync: [(io, list) => { for (const f of list.filter((a) => !/^(-d|-f|--data|--file-system)$/.test(a))) { try { get(f); } catch (e) { if (!(e instanceof Fail)) throw e; io.err(`error opening ${q(f)}: ${e.message}`); } } }, 'synchronize cached writes to persistent storage', '[OPTION] [FILE]...', 'd:sync only file data, no unneeded metadata|f:sync the file systems that contain the files'],
    tac: [tac, 'concatenate and print files in reverse', FILES, 'b:attach the separator before instead of after|r:interpret the separator as a regular expression|s:use this as the separator instead of newline'],
    tail: [tail, 'output the last part of files', FILES, `c:output the last NUM bytes. +NUM starts with byte NUM|f:output appended data as the file grows: Ctrl+C stops it|n:output the last NUM lines, instead of the last 10. +NUM starts with line NUM|q:never output headers giving file names|s:with -f, sleep for this many seconds between looks|v:always output headers giving file names|${z}`],
    timeout: [timeout, 'run a command with a time limit', '[OPTION] DURATION COMMAND [ARG]...', 's:specify the signal to be sent on timeout, instead of TERM|k:also send a KILL signal if COMMAND is still running this long after|p:exit with the same status as COMMAND, even when it times out|v:diagnose to stderr any signal sent upon timeout'],
    tr: [tr, 'translate or delete characters', '[OPTION]... STRING1 [STRING2]', 'c:use the complement of STRING1|d:delete characters in STRING1, do not translate|s:replace each sequence of a repeated character with a single one|t:first truncate STRING1 to length of STRING2'],
    truncate: [truncate, 'shrink or extend the size of a file to the specified size', 'OPTION... FILE...', 'c:do not create any files|r:base size on this file|s:set the size: 100, 2K, or +10, -10, <10, >10, /10, %10'],
    unexpand: [expand, 'convert spaces to tabs', FILES, 'a:convert all blanks, instead of just initial blanks|t:have tabs this many characters apart instead of 8 (enables -a)| --first-only:convert only leading sequences of blanks'],
    uniq: [uniq, 'report or omit repeated lines', '[OPTION]... [INPUT [OUTPUT]]', `c:prefix lines by the number of occurrences|d:only print duplicate lines, one for each group|D:print all duplicate lines|f:avoid comparing the first N fields|i:ignore differences in case when comparing|s:avoid comparing the first N characters|u:only print unique lines|w:compare no more than N characters in lines|${z}`],
    watch: [watch, 'execute a program periodically, showing output fullscreen', '[OPTION]... COMMAND', 'n:seconds to wait between updates (2)|d:highlight changes between updates|t:turn off header|g:exit when output from command changes|e:exit if command has a non-zero exit|x:pass command to exec instead of "sh -c"'],
    wc: [wc, 'print newline, word, and byte counts for each file', FILES, 'c:print the byte counts|m:print the character counts|l:print the newline counts|L:print the maximum display width|w:print the word counts| --total=WHEN:when to print a line with total counts: auto, always, only, never'],
    xargs: [xargs, 'build and execute command lines from standard input', '[OPTION]... COMMAND [INITIAL-ARGS]...', '0:items are separated by a null, not whitespace|a:read arguments from this file, not standard input|d:items in input stream are separated by this character|I:put each line where this stands in the command, as with -I {}|L:use at most this many non-blank input lines per command line|n:use at most this many arguments per command line|p:prompt before running commands|P:run at most this many processes at a time|r:if there are no arguments, then do not run COMMAND|t:print commands before executing them|E:ignore the rest of the input after this line|s:limit length of command line to this many characters|x:exit if that is exceeded|o:give the command the terminal as its input| --process-slot-var=VAR:set environment variable VAR in child processes| --show-limits:show limits on command-line length'],
    xxd: [xxd, 'make a hexdump or do the reverse', '[OPTION]... [INFILE [OUTFILE]]', 'b:binary digit dump. Default hex|c:format this many octets per line. Default 16|e:little-endian dump|g:number of octets per group in normal output. Default 2|i:output in C include file style|l:stop after this many octets|p:output in plain hexdump style|r:reverse operation: convert (or patch) hexdump into binary|s:start at this many bytes|u:use upper case hex letters'],
  });
  // these know every option the real ones have
  for (const name of 'cat head tail wc cut paste comm join uniq shuf tr nl tac seq fold expand unexpand split md5sum sha1sum sha256sum sha512sum base64 base32 od factor mktemp truncate nproc tty watch cmp grep diff column'.split(' ')) PROGRAMS[name].whole = true;
  PROGRAMS.diff.lacks = 'l paginate';
  PROGRAMS.egrep = [grep, 'grep -E, by its old name', 'PATTERNS [FILE]...', '', true];
  PROGRAMS.fgrep = [grep, 'grep -F, by its old name', 'PATTERNS [FILE]...', '', true];
});
