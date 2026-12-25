// node tools/site/practice-pager.mjs [random sessions, 120] [seed, 1]
//
// demos/practice-pager.js next to the real less and more. Both get the same keys, first the sessions in
// practice-pager.txt and then random ones, and after every key the two screens have to look the same: the letters,
// what is bold, underlined or marked, and where the cursor is. The real ones run in a terminal that script from
// util-linux gives them, and Term below is that terminal's screen. Then every page of the practice shell's manual is
// laid out for three widths, and has to fit. And from wherever you can be in less, more or man you have to get out:
// with q, with Esc alone, and with nothing but the buttons a phone shows.
//
// It needs Linux with less (made after version 710), more and util-linux. Without a number it takes ten seconds, and a thousand random ones take another forty.
//
// Left out of the random ones, since the real less does it in its own way: a search after & hid everything, a wrong
// pattern, -s with a text whose last line has no end, -J together with -S or -W, -X, and F. And more loses count
// after a line that is just as long as the screen is wide. About one in a thousand is still different, most of them
// in what -w marks.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.TZ = 'Europe/London';
globalThis.window = globalThis;
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);
let core = null;
practiceShell.parts.push((c) => { core = c; });

const many = +(process.argv[2] ?? 120), seed = +(process.argv[3] ?? 1), sleep = (ms) => new Promise((go) => { setTimeout(go, ms); });
const random = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- the texts ---------- */
const files = {
  'short.txt': 'one\ntwo\nthree\n', 'empty.txt': '', 'nonl.txt': 'a\nb', 'bin.dat': '\x01\x02\x03\x04\x05\x06\x07\0\nA',
  'long.txt': Array.from({ length: 60 }, (_, i) => `line ${i + 1} of sixty${i % 7 ? '' : ', and this one is a good deal longer than the others, so that it wraps'}\n`).join(''),
  'wide.txt': `short\n${'abcdefghij'.repeat(18)}NEEDLE${'klmnopqrst'.repeat(9)}\nafter\n\n\n\nmore NEEDLE\ttab\there\nx\ty\n${Array.from({ length: 30 }, (_, i) => `l${i}\n`).join('')}`,
  'far.txt': `first\n${[[90, 140], [90, 200], [120, 140], [82, 84], [50, 140], [78, 140], [130, 300], [36, 60], [57, 60], [0, 90]].map(([at, n]) => `${'0123456789'.repeat(30).slice(0, at)}the${'abcdefghij'.repeat(30).slice(0, n - at - 3)}\n`).join('x\n')}end\n`,
  'odd.txt': 'esc \x1b[31mred\x1b[0m \x1b[1;34mblue\x1b[m end\nctrl \x01\x02 \x7f del\nB\bBO\bOL\bLD and _\bu_\bn_\bd\ncr\r\nmid\rcr\n\ttab\tb \x01\nПривет, мир é e\u0301 漢字 end\n',
};
{ // lines of every length, empty ones, and some tabs
  const r = random(7), W = 'the red fox ran past Two old dogs and a box of tea near Oxford station while seven bells rang on Monday (twice) {again} [so it goes] x=5 y=17 end'.split(' '), l = [];
  for (let i = 0; i < 90; i++) { const n = [0, 1, 3, 5, 9, 14, 30][Math.floor(r() * 7)]; l.push(Array.from({ length: n }, () => W[Math.floor(r() * W.length)]).join(r() < 0.1 ? '\t' : ' ')); if (r() < 0.12) l.push('', '', ''); }
  files['mix.txt'] = `${l.join('\n')}\n`;
}
const cwd = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'pager-'));
for (const [name, data] of Object.entries(files)) writeFileSync(join(cwd, name), data);

/* ---------- a terminal: cells of [letter, how it looks], and where the cursor is ---------- */
const isWide = (c) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3);
class Term {
  constructor(w, h, y = 0) { Object.assign(this, { w, h, x: 0, y, full: false, pen: new Set(), rest: '', main: null }); this.cells = this.empty(); }
  row() { return Array.from({ length: this.w }, () => [' ', '']); }
  empty() { return Array.from({ length: this.h }, () => this.row()); }
  down() { if (this.y < this.h - 1) this.y++; else { this.cells.shift(); this.cells.push(this.row()); } }
  ink(codes) {
    const { pen } = this, drop = (like) => [...pen].forEach((k) => { if (like.test(k)) pen.delete(k); });
    for (const n of (codes || '0').split(';').map(Number)) if (!n) pen.clear(); else if (n < 10) pen.add(n); else if (n === 22) pen.delete(1); else if (n > 22 && n < 28) pen.delete(n - 20); else { drop((n >= 30 && n < 40) || n >= 90 ? /^(3|9)\d$/ : /^4\d$/); if (n !== 39 && n !== 49) pen.add(n); }
  }
  put(c) {
    if (/\p{M}/u.test(c)) { this.cells[this.y][this.full ? this.x : Math.max(0, this.x - 1)][0] += c; return; }
    const two = isWide(c.codePointAt(0)), look = [...this.pen].sort((a, b) => a - b).join(';');
    if (this.full || (two && this.x === this.w - 1)) { this.x = 0; this.full = false; this.down(); }
    this.cells[this.y][this.x] = [c, look];
    if (two) this.cells[this.y][++this.x] = ['', look];
    if (this.x === this.w - 1) this.full = true; else this.x++;
  }
  write(text) {
    const s = this.rest + text;
    this.rest = '';
    for (let i = 0; i < s.length;) {
      const c = String.fromCodePoint(s.codePointAt(i));
      if (c !== '\x1b') {
        i += c.length;
        if (c === '\r') this.x = 0; else if (c === '\n') this.down(); else if (c === '\b') this.x = Math.max(0, this.x - !this.full); else if (c === '\t') this.x = Math.min(this.w - 1, (this.x >> 3) * 8 + 8); else if (c >= ' ') { this.put(c); continue; }
        if (c !== '\x07') this.full = false;
        continue;
      }
      const m = /^\x1b(?:\[([?>=]?)([\d;:]*)([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\)|([=>78M]|[()]\w))/.exec(s.slice(i));
      if (!m) { this.rest = s.slice(i); return; }
      i += m[0].length;
      const [, own, codes = '', does, one] = m, [a, b] = codes.split(';').map(Number);
      if (one === 'M') { if (this.y) this.y--; else { this.cells.pop(); this.cells.unshift(this.row()); } }
      if (own === '?' && a === 1049) { if (does === 'h') { this.main = [this.cells, this.x, this.y]; this.cells = this.empty(); } else if (this.main) [this.cells, this.x, this.y] = this.main; }
      if (own || !does) continue;
      if (does === 'm') { this.ink(codes); continue; }
      if (does === 'H') [this.y, this.x] = [(a || 1) - 1, (b || 1) - 1]; else if (does === 'K') this.cells[this.y].forEach((_, x, r) => { if (a === 1 ? x <= this.x : x >= this.x) r[x] = [' ', '']; }); else if (does === 'J') { if (a) this.cells = this.empty(); else this.cells.forEach((r, y) => { r.forEach((_, x) => { if (y > this.y || (y === this.y && x >= this.x)) r[x] = [' ', '']; }); }); } else if (/[A-L]|[PX@]/.test(does)) throw new Error(`the terminal doesn't know ${JSON.stringify(m[0])}`);
      this.full = false;
    }
  }
  rows() { return this.cells.map(written); }
}
function written(row) { // as text, with {7} in front of what is marked, {1} bold and {4} underlined, and {} after it
  let out = '', pen = '', n = row.length;
  while (n && row[n - 1][0] === ' ' && !row[n - 1][1]) n--;
  for (const [c, look] of row.slice(0, n)) { if (look !== pen) out += `{${look}}`; pen = look; out += c; }
  return pen ? `${out}{}` : out;
}

/* ---------- the two sides ---------- */
const SEND = { enter: '\r', esc: '\x1b', space: ' ', backspace: '\x7f', up: '\x1bOA', down: '\x1bOB', right: '\x1bOC', left: '\x1bOD', home: '\x1bOH', end: '\x1bOF', pageup: '\x1b[5~', pagedown: '\x1b[6~', delete: '\x1b[3~' };
class Real {
  constructor(cmd, w, h, y) {
    Object.assign(this, { term: new Term(w, h, y), over: false, at: performance.now() });
    this.p = spawn('script', ['-qfec', `stty -echo cols ${w} rows ${h}; ${cmd}; :`, '/dev/null'], { cwd, env: { HOME: '/nonexistent', PATH: '/usr/bin:/bin', TERM: 'xterm-256color', LC_ALL: 'en_US.UTF-8', LESSHISTFILE: '-' } });
    this.p.stdout.setEncoding('utf8').on('data', (s) => { this.term.write(s); this.at = performance.now(); });
    this.p.stdin.on('error', () => {});
    this.p.on('close', () => { this.over = true; });
  }
  key(k) { this.p.stdin.write(SEND[k] ?? (/^\^./.test(k) ? String.fromCharCode(k.charCodeAt(1) & 31) : k)); }
  async still(ms, most) { const from = performance.now(); while (performance.now() - Math.max(this.at, from) < ms && performance.now() - from < most) await sleep(4); }
}
const HOUR = Date.UTC(2026, 9, 15, 12);
class Ours { // what the page does: less draws the whole screen, and more only the last line, under what it printed
  constructor(w, h) {
    Object.assign(this, { term: new Term(w, h), picture: '', keys: [], over: false, wake: null, has: {}, typing: false });
    const screen = (_, has) => {
      let on = false;
      return {
        size: () => [w, h], type: (yes = true) => { this.typing = yes; },
        draw: (s, _1, now) => { this.picture = s; this.has = now || has; on = true; this.term.write(`\r\x1b[K${s.split('\n').pop().replace(/\x1b\[5;7m \x1b\[m/, '')}`); },
        close: () => { if (on) this.term.write('\r\x1b[K'); on = false; },
        key: (ms) => new Promise((go) => { if (this.keys.length) { go(this.keys.shift()); return; } const t = ms && setTimeout(() => this.wake?.(null), ms); this.wake = (k) => { clearTimeout(t); this.wake = null; go(k); }; }),
      };
    };
    this.sh = practiceShell({ now: () => HOUR, tty: (s) => this.term.write(s.replace(/\n/g, '\r\n')), width: () => w, screen });
    const home = this.sh.disk.kids.get('home').kids.get('mark').kids;
    Object.entries(files).forEach(([name, data], i) => { home.set(name, { type: '-', mode: 0o644, uid: 1000, gid: 1000, at: HOUR - 864e5, ino: 9e5 + i, links: 1, data }); });
  }
  run(cmd) { this.sh.run(`unset LESS; ${cmd}`).catch((e) => { this.crash = e; }).then(() => { this.over = true; }); }
  async key(k) { if (this.wake) this.wake(k); else this.keys.push(k); await this.still(); }
  async still() { for (let i = 0; i < 4; i++) await new Promise((go) => { setImmediate(go); }); }
}
async function compare(cmd, keys, w, h) {
  const more = /(^|\| *)more\b/.test(cmd), real = new Real(cmd, w, h, more ? 0 : h - 1), ours = new Ours(w, h), did = [];
  let bad = null, torn = false;
  const tidy = (l) => l.replace(/^((?: *\{1\}\d+\{\} )?)\{7\} \{\}$/, '$1').trimEnd(); // an empty line that -w marks: the real one doesn't always show it
  const pictured = () => { // rows of less, and where the cursor is
    let at = null;
    const rows = ours.picture.split('\n').map((l, y) => { const t = new Term(w * 5, 1); t.write(l); const x = t.cells[0].findIndex(([, look]) => look === '5;7'); if (x >= 0) { at = `${x},${y}`; t.cells[0][x][1] = ''; } return tidy(written(t.cells[0])); });
    return [[...rows, ...Array(Math.max(0, h - rows.length)).fill('')], at];
  };
  async function same(key) {
    did.push(key);
    for (const from = performance.now(); ;) {
      const [b, at] = more ? [ours.term.rows().map((l) => l.trimEnd()), null] : pictured(), a = real.term.rows().map(more ? (l) => l.trimEnd() : tidy), last = b[h - 1].replace(/\{[\d;]*\}/g, ''), waits = /RETURN\)$/.test(b.join('').replace(/\{[\d;]*\}/g, ''));
      // a message that is too long moves the real one's rows up, and it puts them right at the next prompt
      if (waits && /^\{7\}/.test(b[h - 2]) && /^\{7\}/.test(b[h - 1])) torn = true; else if (!waits && /^(& )?(:$|\{7\})/.test(b[h - 1])) torn = false;
      if (ours.over && real.over && !more) return true;
      if (ours.over === real.over && (torn || /help or q to quit$/.test(last) || (a.join('\n') === b.join('\n') && (!at || at === `${real.term.x},${real.term.y}`)))) return true;
      if (performance.now() - from > 1500) { bad = [a, b, `${ours.crash?.stack || ''}${ours.over !== real.over ? `the ${ours.over ? 'real' : 'practice'} one is still running\n` : ''}`]; return false; }
      await sleep(4);
    }
  }
  await ours.sh.ready;
  ours.run(cmd);
  await ours.still();
  await real.still(40, 1500);
  if (await same('')) for (const k of keys) { if (real.over && ours.over) break; real.key(k); await ours.key(k); await real.still(8, 300); if (!await same(k)) break; }
  real.p.kill('SIGHUP');
  ours.sh.end();
  if (bad) console.log(`=== ${cmd} |${did.join(' ')}   ${w}x${h}\n${bad[2]}${bad[0].map((l, i) => (l === bad[1][i] ? `  ${l}` : `- ${l}\n+ ${bad[1][i]}`)).join('\n')}\n`); // - the real one, + ours
  return !bad;
}

/* ---------- random ones ---------- */
function made(n) {
  const r = random(n * 7919), pick = (l) => l[Math.floor(r() * l.length)], maybe = (p) => r() < p, more = n % 3 === 0, names = Object.keys(files).filter((f) => !(more ? /^(bin|odd|mix|wide|far)/ : /^(bin|odd)/).test(f));
  const w = pick(more ? [40, 50, 60, 72, 80] : [20, 33, 40, 60, 60, 80]), h = pick(more ? [5, 8, 10, 12, 17, 24] : [4, 5, 8, 10, 12, 17, 24]), some = maybe(more ? 0.7 : 0.75) ? [pick(['long.txt', more ? 'long.txt' : 'mix.txt', 'mix.txt', more ? 'long.txt' : 'far.txt', 'wide.txt', 'short.txt', 'nonl.txt', 'empty.txt'].filter((f) => names.includes(f)))] : [...new Set([pick(names), pick(names), 'long.txt'])], keys = [];
  const on = (more ? ['-s', '-3', '-n 6', '+7', '-u', '-l'] : ['-N', '-S', '-M', '-m', '-i', '-I', '-s', '-a', '-A', '-c', '-w', '-W', '-j3', '-j-2', '-j.5', '-x4', '-z5', '-z-2', '-h5', '-y3', '-e', '-E', '-g', '-J', '-#7', '-~', '+G', '+/a', '-q', '-R', '-u', '-U', '-K']).filter((o) => maybe(0.06) && !(o === '-s' && some.includes('nonl.txt')) && !(o[0] === '+' && !/^(long|mix)/.test(some[0]))).filter((o, _, l) => o !== '-J' || !l.some((x) => /^-[SW]$/.test(x)));
  const count = () => [...String(1 + Math.floor(r() * (more ? 9 : 99)))], word = () => [...pick(['the', 'a', 'x', 'Two', 'two', 'line 3', '^$', '[0-9]+', 'o[xn]', 'e$', '^', 'NEEDLE', 'station'])].map((c) => (c === ' ' ? 'space' : c));
  const LESS = [
    [42, () => [pick(['space', 'b', 'j', 'k', 'd', 'u', 'enter', 'down', 'up', 'pagedown', 'pageup', 'f', 'y', 'e'])]], [8, () => [pick(['g', 'G', 'home', 'end'])]], [8, () => [...count(), pick(['j', 'k', 'g', 'G', '%', 'p', 'P', 'space', 'b', 'd', 'u', 'z', 'w', 'n'])]],
    [8, () => [pick(['/', '?']), ...word(), 'enter']], [10, () => [pick(['n', 'N', 'n'])]], [on.includes('-J') ? 0 : 4, () => ['right', 'left', 'right'].slice(0, 1 + Math.floor(r() * 3))], [3, () => [pick(['m', "'", 'M']), pick(['a', 'b', "'", '^', '$', 'z'])]], [3, () => ['=', pick(['enter', 'space', 'j', 'b'])]],
    [6, () => ['-', pick(['N', 'n', 'M', 'm', 'i', 'I', 's', 'a', 'A', 'w', 'W', 'g', 'e', '~', 'u', 'U', 'R', 'q', 'Q', 'B', 'f', 'L'].filter((o) => !(o === 's' && some.includes('nonl.txt')) && !(o === 'W' && on.includes('-J')))), pick(['enter', 'enter', 'j', 'G', 'space'])]], [2, () => ['_', pick(['N', 'S', 'M', 'i', 'j', 'x', 'z', 'h', 'P', 'g', 's']), 'enter']],
    [2, () => [':', pick(['n', 'p', 'x', 'd', 'f', 'n'])]], [2, () => [pick(['J', 'K', 'r', 'R'])]], [2, () => ['esc', pick(['u', '}', '{', 'j', 'k', 'n', 'N', 'space', 'b', '<', '>', ')', '(', 'G'])]], [1, () => [pick(['{', '(', '[', '}', ')', ']'])]],
  ];
  const MORE = [[40, () => [pick(['space', 'enter', 'd', 'z', 'space', '^d'])]], [15, () => [...count(), pick(['space', 'enter', 'd', 'z', 's', 'f', 'b'])]], [15, () => [pick(['s', 'f', 'b', '^b', '^f'])]], [10, () => [pick(['=', "'", on.includes('+7') ? 'x' : '^l', 'x', '='])]], [5, () => (some.length > 1 ? [':', pick(['n', 'p', 'f'])] : ['space'])]];
  const list = more ? MORE : LESS, all = list.reduce((sum, [p]) => sum + p, 0);
  while (keys.length < (more ? 14 : 22)) { let k = r() * all; keys.push(...list.find(([p]) => (k -= p) < 0)[1]()); }
  if (on.some((o) => o[0] === '+') && SEND[keys[0]]?.length > 1) keys.unshift('j');
  const cat = some.length < 2 && maybe(0.2) ? `cat ${some[0]} | ` : '';
  return [`${cat}${more ? 'more' : 'less'} ${on.join(' ')}${cat ? '' : ` ${some.join(' ')}`}`.replace(/ +/g, ' ').trim(), keys, w, h];
}

/* ---------- all of it ---------- */
const jobs = readFileSync(new URL('practice-pager.txt', import.meta.url), 'utf8').split('\n').filter((l) => / \|( |$)/.test(l)).map((l) => { const i = l.lastIndexOf(' |'), [, w = 60, h = /\bmore\b/.test(l) ? 8 : 10, cmd] = /^(?:(\d+)x(\d+) )?(.*)/.exec(l.slice(0, i)); return [cmd, l.slice(i + 2).trim().split(' ').filter(Boolean), +w, +h]; });
for (let i = 0; i < many; i++) jobs.push(made(seed + i));
const all = jobs.length;
let bad = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (jobs.length) if (!await compare(...jobs.shift())) bad++; }));
rmSync(cwd, { recursive: true, force: true });
console.log(`${all} sessions, ${bad ? `${bad} different` : 'all the same'}`);

/* ---------- and out again ---------- */
// q leaves, and Esc first when it's a line that you type. Esc alone does too, and on a phone the button that says so
const PLACES = [ // what you typed, and between the commas the keys after it
  ['less long.txt', ", 5, :, Z, ^x, /, / a b, ? x, & 7 enter, / z z z enter, esc / x, -, _, - -, - - q u, - x, - x 4, - N, - z z, m, m 5, ', esc m, : e, : e n o enter, !, ! e c h o space h i enter, |, | ^, | ^ c a t enter, F, h, h G /, h - N, =, V, +, G space space, s, : n, : d"],
  ['cat long.txt | less', ', s, s o u t enter, =, v, F'], ['less long.txt short.txt', ': n, : n : n, : d, : p'], ['less bin.dat', ''], ['less nosuch long.txt', ', enter'], ['less -K -E -M +F long.txt', ''], ['less empty.txt', ', / x enter'],
  ['more long.txt', ', 5, :, /, / a, / z z z enter, ! x, h, =, x, z z'], ['cat long.txt | more', ', / a, b'], ['more -d short.txt long.txt', ', space, : n'],
  ['man ls', ', / a, h, -, G'], ['man -a passwd', ', q, q enter'],
].flatMap(([cmd, all]) => all.split(',').map((keys) => [cmd, keys.split(' ').filter(Boolean)]));
const WAYS = { q: (o) => (o.typing ? 'esc' : 'q'), Esc: () => 'esc', buttons: ({ has }) => ['q', 'esc', '^c', 'n', 'enter'].find((k) => has[k]) };
let stuck = 0;
await Promise.all(PLACES.flatMap(([cmd, keys]) => Object.entries(WAYS).map(async ([way, next]) => {
  const ours = new Ours(60, 8), did = [];
  await ours.sh.ready;
  ours.run(cmd);
  await ours.still();
  for (const k of keys) await ours.key(k);
  while (!ours.over && did.length < 6) { did.push(next(ours)); await ours.key(did[did.length - 1]); }
  if (!ours.over || ours.crash) { stuck++; console.log(`=== ${cmd} | ${keys.join(' ')}: no way out with ${way}, not with ${did.join(' ')}\n${ours.crash?.stack || ours.picture}\n`); }
  ours.sh.end();
})));
console.log(`${PLACES.length} places to be in, ${stuck ? `and ${stuck} times no way out` : 'and out of each with q, with Esc and with the buttons'}`);

let said = '', pages = 0, wrong = 0;
const sh = practiceShell({ now: () => HOUR, tty: (s) => { said += s; } });
await sh.ready;
for (const name of Object.keys(core.PROGRAMS)) for (const w of [40, 80, 130]) {
  if (!core.seen(`/usr/share/man/man1/${name}.1.gz`)) continue;
  said = '';
  pages++;
  await sh.run(`MANWIDTH=${w} man ${name} | cat`);
  const rows = said.trimEnd().split('\n'), title = `${name.toUpperCase()}(1)`, off = rows.filter((l) => l.length >= w && / \S+ /.test(l));
  if (off.length || !rows[0].startsWith(title) || !rows[rows.length - 1].endsWith(title) || !/\nNAME\n +\S+ - /.test(said)) { wrong++; console.log(`=== man ${name}, ${w} wide\n${off.join('\n') || said}`); }
}
console.log(`${pages} pages of the manual, ${wrong ? `${wrong} not as they should be` : 'all of them fit'}`);
process.exit(bad || wrong || stuck ? 1 : 0);
