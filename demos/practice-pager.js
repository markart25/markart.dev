// demos/practice-pager.js — less, more and man for practice-shell.js: what you read a long text in, a screen at a time.
//
// less is made after the real one, version 710: where a search starts, what a number in front of a key does, what
// the line at the bottom says. Its patterns are Perl's, so JavaScript's are close enough. more is util-linux's.
// tools/site/practice-pager.mjs types random keys into these and into the real ones, and compares the screens.
//
// practiceShell.parts: every part gets what is inside of a new shell. This one only adds programs

(window.practiceShell.parts ||= []).push((core) => {
  const { PROGRAMS, BUILTINS, Usage, Fail, Killed, Pattern, SAY, bytes, base, read, get, can, open, sink, seen, away, isFront, stopJob, inner, manual, quoted: q } = core;
  const NONE = -1, END = Symbol('end'), ESC = '\x1b', RETURN = '  (press RETURN)', T = (code, s) => (code && s ? `\x1b[${code}m${s}\x1b[m` : s), digits = (k) => /^\d$/.test(k);
  const isWide = (c) => (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) || (c >= 0xff00 && c <= 0xff60) || (c >= 0x1f300 && c <= 0x1f64f) || (c >= 0x1f900 && c <= 0x1f9ff) || (c >= 0x20000 && c <= 0x3fffd);

  /* ------------------------------------------------------------------
     A text, and the letters of its lines
     ------------------------------------------------------------------ */
  // A place in it is how many letters are in front of it, and NONE isn't in it. lines: where each one starts.
  // known: whether anybody has been at its end yet. Of a pipe nobody knows how long it is before that
  class Text {
    constructor(name, data, more) { Object.assign(this, { name, known: true, at: null }, more); this.fill(data); }
    fill(data) {
      Object.assign(this, { data, lines: data ? [0] : [], plain: /^[\x00-\x7f]*$/.test(data), cells: new Map(), folds: new Map() });
      for (let i = data.indexOf('\n'); i >= 0 && i + 1 < data.length; i = data.indexOf('\n', i + 1)) this.lines.push(i + 1);
    }
    get size() { return this.data.length; }
    line(pos) { let a = 0, b = this.lines.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.lines[m] <= pos) a = m; else b = m - 1; } return a; }
    end(k) { return this.lines[k + 1] ?? this.size; } // where the next line starts
    until(k) { const e = this.end(k); return this.data[e - 1] === '\n' ? e - 1 : e; }
    number(pos) { return pos >= this.size ? this.lines.length + 1 : this.line(pos) + 1; }
    byte(pos) { return this.plain ? pos : bytes(this.data.slice(0, pos)); }
    place(byte) { if (this.plain) return byte; let a = 0, b = this.size; while (a < b) { const m = (a + b) >> 1; if (this.byte(m) < byte) a = m + 1; else b = m; } return a; }
  }

  // The letters of a line: i its place, s what is drawn, w how wide, c what a search sees, a how it looks (as the numbers of \x1b[…m).
  // how: r, whether colours are shown as such, and u, what becomes of a \b
  function lettersOf(text, k, { r, u }) {
    const had = text.cells.get(k);
    if (had) return had;
    const out = [], { data } = text, to = text.until(k), pen = { b: '', u: '', r: '', c: '' };
    let look = '';
    const ink = (codes) => { // what \x1b[…m says holds until it says something else
      for (const n of (codes || '0').split(/[;:]/).map(Number)) {
        if (!n) Object.assign(pen, { b: '', u: '', r: '', c: '' }); else if (n === 1) pen.b = '1'; else if (n === 4) pen.u = '4'; else if (n === 7) pen.r = '7'; else if (n === 22) pen.b = ''; else if (n === 24) pen.u = ''; else if (n === 27) pen.r = ''; else if (n === 39 || n === 49) pen.c = ''; else if (n >= 30 && n < 108) pen.c = pen.c && n >= 40 && n < 48 ? `${pen.c};${n}` : String(n);
      }
      look = [pen.b, pen.u, pen.r, pen.c].filter(Boolean).join(';');
    };
    for (let i = text.lines[k]; i < to;) {
      const code = data.codePointAt(i), c = String.fromCodePoint(code), at = i, sign = (s) => { out.push({ i: at, s, w: s.length, c, a: '7' }); };
      i += c.length;
      if (code > 31 && code < 127) out.push({ i: at, s: c, w: 1, c, a: look });
      else if (c === ESC && r) {
        const m = /^\x1b(?:\[([\d;:?]*)([@-~])|\][^\x07\x1b]*(?:\x07|\x1b\\))/.exec(data.slice(at, Math.min(to, at + 400)));
        if (m) { i = at + m[0].length; if (m[2] === 'm') ink(m[1]); } else sign('ESC');
      } else if (c === '\t' && u !== 2) out.push({ i: at, s: '\t', w: 0, c, a: look });
      else if (c === '\r' && !u && i === to && to < text.size) { /* a \r in front of the \n is Windows' way */ }
      else if (c === '\b' && u !== 2 && out.length) { // as a typewriter does it: a letter over itself is bold, and one over a _ underlined
        const last = out.pop(), over = i < to ? String.fromCodePoint(data.codePointAt(i)) : '';
        if (!over) continue;
        i += over.length;
        const same = over === last.c, line = last.c === '_' || over === '_', a = u ? '' : same ? '1' : line ? '4' : '';
        out.push({ ...last, s: over === '_' ? last.s : over, c: over === '_' ? last.c : over, w: isWide((over === '_' ? last.c : over).codePointAt(0)) ? 2 : 1, a: [...new Set([...last.a.split(';'), a])].filter(Boolean).sort().join(';') });
      } else if (code < 32 || code === 127) sign(c === ESC ? 'ESC' : `^${String.fromCharCode(code ^ 64)}`);
      else if (code < 160 || (code >= 0xe000 && code < 0xf900)) sign(`<U+${code.toString(16).toUpperCase().padStart(4, '0')}>`);
      else if (/\p{M}|[\u200b-\u200f\ufeff]/u.test(c) && out.length) { const last = out[out.length - 1]; last.s += c; last.c += c; }
      else out.push({ i: at, s: c, w: isWide(code) ? 2 : 1, c, a: look });
    }
    text.cells.set(k, out);
    return out;
  }

  /* ------------------------------------------------------------------
     The keys. kind: all, the whole terminal is the program's, or line, only the last line of it is.
     has: the keys a phone gets a button for, and what they do. draw(page) may give the page others as it goes on
     ------------------------------------------------------------------ */
  const RET = { enter: 'go on' }, TYPING = { enter: 'done', esc: 'never mind', up: 'what you typed before' };
  function keysOn(kind, has, draw) {
    const me = {
      page: null, wake: null,
      open: () => (me.page ||= core.host.screen(kind, has)),
      async key(ms = 0) { // the next one, or null when that takes longer
        for (;;) {
          while (!isFront(core.task)) { stopJob(core.task.job); await away(); }
          draw(me.open());
          const k = await away(() => Promise.race([me.page.key(ms), new Promise((go) => { me.wake = go; })]));
          me.wake = null;
          if (k == null && !isFront(core.task)) { me.page = null; continue; } // Ctrl+Z. After fg it has the screen again
          if (k !== 'resize' && (k != null || ms)) return k;
        }
      },
      shut(keep) { me.page?.close(keep); me.page = null; },
    };
    return me;
  }
  async function once(text, has) { // one key, asked for on the last line
    const me = inner(core.task), was = me.on, keys = keysOn('line', has, (page) => page.draw(text));
    me.on = { INT: () => { keys.wake?.('^c'); } };
    try { return await keys.key(); } finally { me.on = was; keys.shut(); }
  }
  const measured = (kind) => { const page = core.host.screen(kind, {}), size = page.size(); page.close(); return size; };
  const editor = () => (core.sh.vars.get('VISUAL') || core.sh.vars.get('EDITOR') || 'vi').split(' ');

  /* ------------------------------------------------------------------
     less
     ------------------------------------------------------------------ */
  // The options: the letter, whether it's yes or no (y), no, yes or more (t: the small letter and the capital one), a number (n) or some words (s),
  // and how it starts. Then its long name, or both, and what less says when it's changed from the inside. An x at the front: that can't be done
  const OPTIONS = `a|t2|search-skip-screen/SEARCH-SKIP-SCREEN|Search includes displayed screen|Search skips displayed screen|Search includes all of displayed screen
b|n64|buffers|Max buffer space per file (K): |Max buffer space per file: %K
B|y0|auto-buffers|Automatically allocate buffers when needed|Don't automatically allocate buffers
c|t0|clear-screen/CLEAR-SCREEN|Repaint by scrolling from bottom of screen|Repaint by painting from top of screen|Repaint by painting from top of screen
d|xy0|dumb|Assume intelligent terminal|Assume dumb terminal
D|s|color|color desc: |
e|t0|quit-at-eof/QUIT-AT-EOF|Don't quit at end-of-file|Quit at end-of-file|Quit immediately at end-of-file
f|y0|force|Open only regular files|Open even non-regular files
F|y0|quit-if-one-screen|Don't quit if end-of-file on first screen|Quit if end-of-file on first screen
g|t2|hilite-search/HILITE-SEARCH|Don't highlight search matches|Highlight matches for previous search only|Highlight all matches for previous search pattern
h|n-1|max-back-scroll|Backwards scroll limit: |Backwards scroll limit is % lines
i|t0|ignore-case/IGNORE-CASE|Case is significant in searches|Ignore case in searches|Ignore case in searches and in patterns
j|n0|jump-target|Target line: |Position target at screen line %
J|y0|status-column|Don't display a status column|Display a status column
k|xs|lesskey-file||
K|y0|quit-on-intr|Interrupt (ctrl-C) returns to prompt|Interrupt (ctrl-C) exits less
L|y0|no-lessopen|Use the LESSOPEN filter|Don't use the LESSOPEN filter
m|t0|long-prompt/LONG-PROMPT|Short prompt|Medium prompt|Long prompt
n|t1|line-numbers/LINE-NUMBERS|Don't use line numbers|Use line numbers|Constantly display line numbers
o|s|log-file|Log file: |No log file
O|s|LOG-FILE|Log file: |No log file
p|xs|pattern||
P|s|prompt|prompt: |
q|t0|quiet/QUIET/silent/SILENT|Ring the bell for errors AND at eof/bof|Ring the bell for errors but not at eof/bof|Never ring the bell
r|t0|raw-control-chars/RAW-CONTROL-CHARS|Display control characters as ^X|Display control characters directly (not recommended)|Display ANSI sequences directly, other control characters as ^X
s|y0|squeeze-blank-lines|Display all blank lines|Squeeze multiple blank lines
S|y0|chop-long-lines|Fold long lines|Chop long lines
t|s|tag|tag: |
T|s|tag-file|tags file: |Tags file "tags"
u|t0|underline-special/UNDERLINE-SPECIAL|Display underlined text in underline mode|Backspaces cause overstrike|Print backspace as ^H
w|t0|hilite-unread/HILITE-UNREAD|Don't highlight first unread line|Highlight first unread line after forward-screen|Highlight first unread line after any forward movement
x|n8|tabs|Tab stops: |Tab stops every % spaces
X|xy0|no-init|Send init/deinit strings to terminal|Don't use init/deinit strings
y|n-1|max-forw-scroll|Forward scroll limit: |Forward scroll limit is % lines
z|n-1|window|Scroll window size: |Scroll window size is % lines
~|y0|tilde|Show tildes after end of file|Don't show tildes after end of file
#|n0|shift|Horizontal shift: |Horizontal shift % columns
wrap|y0|wordwrap|Wrap lines at any character|Wrap lines at spaces
inc|y0|incsearch|Incremental search is off|Incremental search is on
cut|s>|rscroll|rscroll character: |rscroll character is %
wide|n7|line-num-width|Line number width: |Line number width is % chars
on|y0|past-eof|Stop scrolling at end of file|Don't stop scrolling at end of file`.split('\n').map((l) => { const [id, kind, names, ...says] = l.split('|'), [, no, k, first] = kind.match(/^(x?)([ytns])(.*)$/); return { id, no: !!no, k, first: k === 's' ? first : +first, names: names.split('/'), says }; });
  const named = (name) => { const all = OPTIONS.flatMap((o) => o.names.map((n, i) => [n, o, i % 2 === 1])).filter(([n]) => n.startsWith(name)), hit = all.find(([n]) => n === name); return hit ? [hit] : all; }; // a name may be cut short
  const LETTER = new Map(OPTIONS.flatMap((o) => (o.id.length > 1 ? [] : o.k === 't' ? [[o.id, o], [o.id.toUpperCase(), o]] : [[o.id, o]])));
  // These have a name and a place on the command line, and nothing to do here
  const IDLE = /^(mouse|MOUSE|use-color|save-marks|status-line|status-col-width|follow-name|file-size|form-feed|no-histdups|no-keypad|no-paste|no-edit-warn|no-vbell|redraw-on-quit|show-preproc-errors|hilite-target|exit-follow-on-close|(no-)?(number|search)-header\w*(-lines|-columns)?|(proc|PROC)-(backspace|return|tab|BACKSPACE|RETURN|TAB)|use-backslash|(match-shift|wheel-lines|intr|modelines|header|end-prompt|autosave|emouse|search-options|lesskey-(src|context))(=.*)?)$/;

  // What the last line says is written in a small language: %f is the name of the file, ?e…: what comes only at the end of it, and so on
  const NEXT = '?x- Next\\: %x.', SHORT = `?n?f%f .?m(%T %i of %m) ..?e(END) ${NEXT}.%t`, FAR = '?pB%pB\\%:byte %bB?s/%s...%t';
  const MEDIUM = `?n?f%f .?m(%T %i of %m) ..?e(END) ${NEXT}:${FAR}`, LONG = `?f%f .?n?m(%T %i of %m) ..?ltlines %lt-%lb?L/%L. :byte %bB?s/%s. .?e(END) ${NEXT}:?pB%pB\\%..?c (column %c).%t`;
  const ABOUT = '?f%f .?m(%T %i of %m) .?ltlines %lt-%lb?L/%L. .byte %bB?s/%s. ?e(END) :?pB%pB\\%..?c (column %c).%t', HELPING = 'HELP -- ?eEND -- Press g to see it again:Press RETURN for more., or q when done';

  // The keys, and what each is for. ^F is Ctrl+F, and esc-v is Esc and then v, or Alt+V
  const KEYS = new Map(Object.entries({
    down1: 'enter ^j ^m j e ^e ^n down', up1: 'y k ^y ^k ^p up', downon: 'J', upon: 'K Y', down: 'f ^f ^v space pagedown', up: 'b ^b esc-v pageup', window: 'z', windowback: 'w', pastend: 'esc-space', paststart: 'esc-b',
    half: 'd ^d', halfback: 'u ^u', right: 'esc-) right', left: 'esc-( left', allright: 'esc-}', allleft: 'esc-{', follow: 'F', repaint: 'r ^r ^l R', top: 'g < home esc-<', bottom: 'G > end esc->', buffered: 'esc-G', percent: 'p %', byte: 'P', downline: 'esc-j', upline: 'esc-k', rightend: 'esc-]', findall: 'esc-/', findbackall: 'esc-?', find: '/', findback: '?', again: 'n', other: 'N', againall: 'esc-n', otherall: 'esc-N',
    lights: 'esc-u', lightsout: 'esc-U', filter: '&', mark: 'm', markend: 'M', goto: "' ^x^x", unmark: 'esc-m', about: '= ^g :f', edit: ':e ^x^v E', next: ':n', previous: ':p', first: ':x', drop: ':d', option: '-', ask: '_', always: '+', shell: '! #', pipe: '|', save: 's', editor: 'v', version: 'V', help: 'h H', quit: 'q Q :q :Q ZZ', tag: 't T',
    '{': '{', '}': '}', '(': '(', ')': ')', '[': '[', ']': ']',
  }).flatMap(([does, keys]) => keys.split(' ').map((k) => [k, does])));

  const HELP = `
\x1b[1mWHAT YOU CAN PRESS IN LESS\x1b[m

  A number first does most of these so many times: 10j is ten lines on.
  ^F is Ctrl+F, and ESC-v is Esc and then v.

  h                 this help
  q                 quit. ESC twice does it too, but only here

\x1b[1mMOVING\x1b[m

  SPACE  f  ^F      on by a screen
  b  ^B             back by a screen
  ENTER  j  Down    on by a line
  k  y  Up          back by a line
  d  ^D             on by half a screen
  u  ^U             back by half a screen
  Right  Left       to the side, for long lines
  g                 the first line, and 20g is line 20
  G                 the last line
  50%               halfway into the file
  F                 follow it as it grows, until ^C

\x1b[1mSEARCHING\x1b[m

  /\x1b[4mpattern\x1b[m          look for it further down
  ?\x1b[4mpattern\x1b[m          look for it further up
  n                 the next one
  N                 the one before
  /!\x1b[4mpattern\x1b[m         a line without it
  &\x1b[4mpattern\x1b[m          show only the lines that have it. & and ENTER shows all again
  ESC-u             the marked ones are plain, or marked again

\x1b[1mPLACES\x1b[m

  m\x1b[4ma\x1b[m                remember this place as a, or as any other letter
  '\x1b[4ma\x1b[m                go back to it
  ''                where you were before the last jump
  {  (  [           the bracket that closes the one in the top line
  }  )  ]           the bracket that opens the one in the bottom line

\x1b[1mFILES\x1b[m

  :e \x1b[4mfile\x1b[m           open another one
  :n  :p            the next one of those you named, and the one before
  =                 which file this is, and where you are in it
  v                 open it in the editor
  s \x1b[4mfile\x1b[m            save what came through a pipe
  !\x1b[4mcommand\x1b[m          run a command and come back
  |\x1b[4ma command\x1b[m        give a command the text from here to place a

\x1b[1mOPTIONS\x1b[m

  Type them here, or put them behind less. _ and the letter says how one is.

  -N                a number in front of every line
  -S                long lines are cut off, not folded
  -i                capitals don't matter in a search
  -M                the last line says more: where you are, and how far
  -R                colours are shown as colours
  -s                several empty lines become one
  -x\x1b[4mn\x1b[m               a tab every n columns
  -F                less quits by itself when it all fits on the screen
  -X                the text stays there when you quit
  +G  +/\x1b[4mpattern\x1b[m     behind less: a key to start with
`.slice(1);

  // files: [name, …], or { name, data }. Gives back the exit code
  async function pager(io, files, { env = core.sh.vars.get('LESS') || '', args = [], data = null } = {}) {
    const on = Object.fromEntries(OPTIONS.map((o) => [o.id, o.first])), prompts = { s: SHORT, m: MEDIUM, M: LONG, '=': ABOUT, h: HELPING }, me = inner(core.task);
    let w = 80, h = 24, text = null, list = [], ahead = [], plus = false, every = '', deaf = 0, code = 0;
    // at: the place each row starts at, the last one being the row below the screen. squished: a short text stands at the bottom until something moves
    let at = [], shift = 0, side = 0, step = 0, half = 0, first = true, squished = false, stale = false, fresh = true, whole1 = false;
    let look = null, lights = true, hitLine = NONE, looked = [0, 0], attn = null, still = null, filters = [], soft = NONE, foot = '', cursor = null, lastSearch = { back: false, none: true }, before = null;
    const marks = new Map(), past = { find: [], file: [], shell: [], option: [] };

    /* ---------- options, from $LESS and from behind the name ---------- */
    const said = [];
    let waits = null; // the one whose value comes next
    const warn = (what) => said.push(what), number1 = (o, v) => { const m = /^\s*(-?\.?\d+)/.exec(v); if (!m) { if (o.id !== 'x') warn(`Number is required after ${o.asked}`); return v; } on[o.id] = o.id === 'j' && m[1].startsWith('.') ? m[1] : +m[1]; return v.slice(m[0].length).replace(o.id === 'x' || o.id === '#' || o.id === 'j' ? /^[,.\d]*/ : /^/, ''); };
    const words1 = (o, v) => { const e = v.indexOf('$'), s = e < 0 ? v : v.slice(0, e); if (o.id === 'P') promptIs(s); else if (o.id === 'p') { plus = true; ahead.push('/', ...s, END); } else if (o.id === 'k') warn(`Cannot use lesskey file "${s}"`); else if (o.id === 't' || o.id === 'T') { /* there are no tags here */ } else on[o.id] = s; return e < 0 ? '' : v.slice(e + 1); };
    const promptIs = (s) => { const k = /^[smMh=w]/.test(s) ? s[0] : 's'; prompts[k] = /^[smMh=w]/.test(s) ? s.slice(1) : s; };
    const flip = (o, big) => (o.k === 'y' ? +!on[o.id] : big ? (on[o.id] === 2 ? 0 : 2) : on[o.id] === 1 ? 0 : 1);
    function take(s) {
      if (waits) { const o = waits; waits = null; if (o.k === 'n') number1(o, s); else words1(o, s); return; }
      for (let back = false; s;) {
        const c = s[0];
        s = s.slice(1);
        if (c === ' ' || c === '\t' || c === '$') continue;
        if (c === '-' && s[0] !== '-') { back = s[0] === '+'; if (back) s = s.slice(1); continue; }
        if (c === '+') { plus = true; const e = s.indexOf('$'), v = e < 0 ? s : s.slice(0, e); if (v[0] === '+') every = v.slice(1); else ahead.push(...keysOf(v), END); s = e < 0 ? '' : s.slice(e + 1); continue; }
        let o, big = false, asked = `-${c}`;
        if (c === '-') {
          const [all, name, , v] = /^-([\w-]*)(=([^]*))?/.exec(s) || ['', ''], fits = named(name), hit = fits.length === 1 && fits[0];
          asked = `--${name}`;
          if (!hit) { if (name && IDLE.test(all.slice(1))) return; warn(fits.length > 1 && name ? `--${name} is an ambiguous abbreviation ("less --help" for help)` : `There is no --${name} option ("less --help" for help)`); return; }
          [, o, big] = hit;
          if (v != null && (o.k === 'y' || o.k === 't')) { warn(`The -${all} option should not be followed by =`); return; }
          s = v ?? '';
          if (v === '' && o.k !== 'y' && o.k !== 't') { on[o.id] = ''; return; }
        } else if (/\d/.test(c)) { o = LETTER.get('z'); s = c + s; } else { o = LETTER.get(c); big = c !== o?.id; }
        if (!o) { warn(`There is no -${c} option ("less --help" for help)`); return; }
        o = Object.assign(Object.create(o), { asked });
        if (back) { on[o.id] = o.first; if (o.k === 'n' || o.k === 's') s = s.replace(/^[-\d.,]*/, ''); } else if (o.k === 'y' || o.k === 't') { on[o.id] = o.first; on[o.id] = flip(o, big); } else if (!s) { waits = o; o.asked = `-${o.id} (--${o.names[0]})`.replace(/^(-[j#]) .*/, '$1'); return; } else s = o.k === 'n' ? number1(o, s) : words1(o, s);
      }
    }
    const keysOf = (s) => { const l = [...s].map((c) => (c === ' ' ? 'space' : c === '\r' || c === '\n' ? 'enter' : c === ESC ? 'esc' : c < ' ' ? `^${String.fromCharCode(c.charCodeAt(0) + 96)}` : c)); return l; };

    /* ---------- what the terminal does ---------- */
    function fit() { // how big it is. It may have changed since the last time
      const [a, b] = term.page.size();
      if (a === w && b === h && at.length === h) return;
      const top = at.length ? start(0) : null;
      [w, h] = [Math.max(8, a), Math.max(3, b)];
      at = Array(h).fill(NONE);
      if (text) text.folds.clear();
      half = 0;
      if (top?.pos >= 0) { at[0] = top.pos; repaint(); }
    }
    // a key. What stood there already comes first: what + said, and what somebody pressed when RETURN was asked for
    async function key() {
      if (ahead[0] === END) { ahead.shift(); if (ahead.length) return ''; }
      return ahead.length ? ahead.shift() : pressed();
    }
    const TAPS = { q: 'quit', space: 'on by a screen', b: 'back by a screen', '/': 'search', n: 'the next one', N: 'the one before', g: 'the start', G: 'the end', enter: 'on by a line', d: 'on by half a screen', u: 'back by half a screen', '&': 'only the lines with this', '-': 'an option', left: 'to the left, in long lines', right: 'to the right', h: 'help' };
    const PICKS = { N: 'numbers in front of the lines', S: 'long lines are cut off', i: 'capitals don’t matter', s: 'several empty lines are one', M: 'the last line says more', esc: 'never mind' }, STOP = { '^c': 'stop waiting' };
    let taps = TAPS;
    const term = keysOn('all', TAPS, (page) => { fit(); page.draw(picture(), [!!text && at[0] > 0, !!text && !atEnd()], taps); });
    const pressed = async () => { const k = await term.key(); return k === ' ' && !cursor ? 'space' : k; };
    const shut = (keep) => { if (keep) term.page?.draw(kept1.join('\n')); term.shut(keep); };
    const bell = () => { deaf++; }; // nobody hears it. After three of them the last line says how to get out

    /* ---------- lines and rows ---------- */
    const front = () => (on.n === 2 ? on.wide + 1 : 0) + (on.J ? 2 : 0), cut = () => on.S || shift > 0;
    const cells = (k) => lettersOf(text, k, { r: on.r || text.help, u: on.u });
    const bare = (k, from = text.lines[k]) => { const s = text.data.slice(text.lines[k], text.until(k)); if (!/[\b\r]|\x1b/.test(s)) return [s.slice(from - text.lines[k]), (i) => from + i]; const l = cells(k).filter((x) => x.i >= from), map = []; let out = ''; l.forEach((x) => { for (let j = 0; j < x.c.length; j++) map.push(x.i); out += x.c; }); return [out, (i) => map[i] ?? text.until(k)]; };
    const hidden = (k) => filters.some(({ re, not }) => { re.lastIndex = 0; return re.test(bare(k)[0]) === not; }), empty = (k) => /^\r?$/.test(text.data.slice(text.lines[k], text.until(k)));
    const tab = (x) => { const stop = Math.max(1, +on.x || 8); return stop - (x % stop); };
    function fold(k, n) { // the letter a row that starts at letter n ends in front of
      const l = cells(k), room = w - front();
      let x = 0, m = n;
      for (; m < l.length; m++) { const wide = l[m].s === '\t' ? tab(x) : l[m].w; if (x + wide > room) break; x += wide; } // a tab that is too wide begins the next row again
      if (on.wrap && m < l.length && m > n) { let s = m; if (!/\s/.test(l[m].c)) { while (s > n && !/\s/.test(l[s - 1].c)) s--; if (s > n) m = s; } while (m < l.length && /\s/.test(l[m].c)) m++; }
      return Math.max(m, n + 1);
    }
    function starts(k) { // of the rows of a line, as letters
      let l = text.folds.get(k);
      if (l) return l;
      l = [0];
      const all = cells(k).length;
      if (!cut()) for (let n = fold(k, 0); n < all; n = fold(k, n)) l.push(n);
      text.folds.set(k, l);
      return l;
    }
    const placeOf = (k, n) => cells(k)[n]?.i ?? text.end(k);
    // the row at a place: { pos, k, from, to, next }, or null past the end
    function row(pos) {
      if (pos === NONE) return null;
      let k = pos < text.size ? text.line(pos) : text.lines.length;
      if (filters.length) while (k < text.lines.length && hidden(k)) pos = text.end(k++);
      if (k >= text.lines.length) { text.known = true; return null; }
      const l = cells(k), s = starts(k), n = pos <= text.lines[k] ? 0 : (l.findIndex((x) => x.i >= pos) + l.length + 1) % (l.length + 1);
      const to = cut() ? l.length : s.includes(n) ? s[s.indexOf(n) + 1] ?? l.length : Math.min(l.length, fold(k, n)), last = to >= l.length;
      let next = last ? text.end(k) : placeOf(k, to);
      if (last && text.data[next - 1] !== '\n') text.known = true;
      if (last && on.s && !l.length && empty(k)) { let j = k; while (j + 1 < text.lines.length && empty(j + 1)) j++; next = text.end(j); }
      return { pos: n ? pos : text.lines[k], k, from: n, to, next };
    }
    const forwLine = (pos) => row(pos)?.next ?? NONE; // where the row after it starts
    // past what & hides
    function onward(pos) { if (filters.length && pos >= 0 && pos < text.size) for (let k = text.line(pos); pos < text.size && hidden(k); k++) pos = text.end(k); return pos; }
    function backLine(pos) {
      if (pos === NONE || pos <= 0 || !text.lines.length) return NONE;
      let k = text.line(pos - 1);
      if (on.s && pos < text.size && pos === text.lines[text.line(pos)] && empty(text.line(pos))) { while (k >= 0 && empty(k)) k--; if (k < 0) return NONE; pos = text.end(k); }
      if (filters.length) { while (k >= 0 && hidden(k)) k--; if (k < 0) return NONE; pos = Math.min(pos, text.end(k)); }
      const s = starts(k);
      for (let j = s.length; j--;) { const p = j ? placeOf(k, s[j]) : text.lines[k]; if (p < pos) return p; }
      return text.lines[k];
    }

    /* ---------- the rows on the screen ---------- */
    const add = (pos) => { at.shift(); at.push(pos); }, addTop = (pos) => { at.pop(); at.unshift(pos); }, clear = () => { at.fill(NONE); };
    const noLines = (a, b) => at.slice(a, b + 1).every((p) => p === NONE || p === 0), noScreen = () => noLines(0, h - 1);
    const start = (i, d = 1, end = h - 2) => { for (; ; i += d) { if (at[i] !== NONE) return { pos: at[i], ln: i + 1 }; if (i === end) return { pos: NONE, ln: 0 }; } };
    const toEven = (x) => { const n = Math.round(x); return n - x === 0.5 && n % 2 ? n - 1 : n; };
    const shown = (pos) => { if (pos < at[0]) return -1; for (let i = 1; i < h; i++) if (pos < at[i]) return i - 1; return -1; };
    const atEnd = () => text.known && (at[h - 1] === NONE || at[h - 1] === text.size || at[h - 1] === soft), target = (n) => { const j = n ?? on.j; let l = typeof j === 'string' ? toEven(+j * h) : j; if (l < 0) l += h; return Math.max(1, Math.min(n == null ? h - 1 : h, l)) - 1; }; // -j, when nothing else is said
    const allShown = () => atEnd() && (at[0] === NONE || at[0] === 0);
    const squish = () => { if (squished) { squished = false; still = null; repaint(); } };
    const attend = (pos, side2) => { if (on.w) { const k = pos === NONE || pos >= text.size && text.data.endsWith('\n') ? NONE : text.line(pos); attn = k === NONE ? null : [text.lines[k], text.until(k), side2]; } }; // -w: the first line you haven't read
    // lines: n counts whole lines of the file, not rows
    function forw(n, pos, force, last, blank = 0, lines = false) {
      squish();
      const whole = (last && n > h - 1) || (on.y >= 0 && n > on.y && n !== h - 1);
      let did = 0;
      if (!whole) {
        if (on.c && n >= h - 1 && !(text.known && pos === text.size)) { clear(); force = true; }
        if (pos !== at[h - 1] || noScreen()) { clear(); pos = onward(pos); add(pos); force = true; }
      }
      while (--n >= 0) {
        if (blank > 0) { if (!--blank) pos = onward(0); } else {
          const r = row(pos);
          if (r && lines && r.to < cells(r.k).length) n++;
          if (!r) soft = pos; else if (at[h - 1] === pos) at[h - 1] = r.pos; // after what is hidden
          pos = r?.next ?? NONE;
          if (pos === NONE && !force) break;
          if (pos === NONE && !noLines(0, 0) && !noLines(1, 1) && noLines(2, h - 1)) break;
        }
        add(pos);
        did++;
        if (!whole && first && pos === NONE && !on.c && !plus) squished = true;
      }
      if (!did) { attn = null; bell(); } else if (whole) repaint();
      first = false;
    }
    function back(n, pos, force, last, lines = false) {
      let did = 0;
      squish();
      const whole = n > backMost() || (last && n > h - 1);
      while (--n >= 0) { pos = backLine(pos); if (pos === NONE && (!force || at[h - 2] === 0)) break; if (lines && pos > 0 && pos !== text.lines[text.line(pos)]) n++; addTop(pos); did++; }
      if (!did) bell(); else if (whole) repaint();
    }
    const backMost = () => (on.h >= 0 ? on.h : on.c ? h - 2 : 1e4);
    async function forward(n, force, last, lines) {
      if (on.e && atEnd() && !text.help) { if (!await go(1)) return true; return false; }
      const pos = at[h - 1];
      if (pos === NONE && (!force || noLines(2, h - 1))) { attn = null; bell(); return false; }
      forw(n, pos === NONE && on.c && n > h - 2 ? text.lines[text.lines.length - 1] ?? 0 : pos, force, last, 0, lines);
      return false;
    }
    function backward(n, force, last, lines) { const pos = at[0]; if (pos === NONE && (!force || at[h - 2] === 0)) bell(); else back(n, pos, force, last, lines); }
    // when lines are cut off, the top one is seen from its beginning
    const rehead = () => { text.folds.clear(); stale = true; at = at.map((p) => (p === NONE || p >= text.size ? p : text.lines[text.line(p)])); };
    function repaint() {
      if (attn) attn[2] = null; const { pos, ln } = start(0); clear(); if (pos === NONE) jump(0, 1); else jump(pos, ln); }
    const remember = () => { if (text.help || !text.size) return; const s = start(0); if (s.pos !== NONE) marks.set("'", { text, ...s }); };
    function jump(pos, line) { // puts what is there on that line of the screen
      const to = target(line), n = shown(pos);
      if (n >= 0) { if (n > to) forw(n - to, at[h - 1], true, false); else back(to - n, at[0], true, false); return; }
      const [top, below] = [at[0], at[h - 1]];
      let i;
      if (top === NONE || pos >= top) {
        for (i = 0; i < to; i++) {
          if (below !== NONE && pos <= below) { forw(h - to + i - 1, below, true, false); return; }
          pos = backLine(pos);
          if (pos === NONE) break;
        }
        remember();
        squished = false;
        forw(h - 1, pos, true, false, to - i);
      } else {
        for (i = to; i < h - 1; i++) {
          pos = forwLine(pos);
          if (pos === NONE) break;
          if (pos >= top && i < h - 2) { back(i + 1, top, true, false); return; }
        }
        remember();
        addTop(pos);
        back(h - 1, pos, true, false);
      }
    }
    function bottom() {
      text.known = true;
      const end = text.size;
      if (at[h - 1] === end) { bell(); return; }
      remember();
      clear();
      const pos = backLine(end);
      if (pos === NONE) jump(0, h - 1); else { jump(pos, h - 1); if (at[h - 1] !== end) repaint(); }
      if (filters.length) soft = at[h - 1];
    }
    const toLine = async (n, line) => { if (n > text.lines.length + 1) { text.known = true; await message(`Cannot seek to line number ${n}`); return; } attend(text.lines[n - 1] ?? text.size); jump(n > text.lines.length ? text.size : text.lines[n - 1] ?? 0, line); };
    async function toPercent(n) { text.known = true; if (!text.size) { await message('Cannot seek to that file position'); return; } const pos = Math.min(text.place(Math.round((text.byte(text.size) * n) / 100)), text.size - 1); if (pos >= 0) { attend(pos); jump(text.lines[text.line(pos)]); } }

    /* ---------- searching ---------- */
    function pattern(src, { word }) {
      let s = src, i = on.i === 2 || (on.i === 1 && src === src.toLowerCase());
      if (word) s = s.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&');
      if (/^\(\?i\)/.test(s)) { i = true; s = s.slice(4); }
      s = s.replace(/\\([hAzZ])/g, (all, c) => ({ h: '[ \\t]', A: '^', z: '$', Z: '$' })[c]).replace(/([*+?}])\+/g, '$1').replace(/\[:(\w+):\]/g, (all, c) => ({ alpha: 'a-zA-Z', digit: '0-9', alnum: 'a-zA-Z0-9', upper: 'A-Z', lower: 'a-z', space: '\\s', blank: ' \\t', punct: '!-\\/:-@\\[-`{-~', xdigit: '0-9A-Fa-f' })[c] || all);
      for (const f of ['gu', 'g']) try { return new RegExp(s, f + (i ? 'i' : '')); } catch { /* without the u it takes more */ }
      const deep = s.replace(/\\[^]|\[[^\]]*\]/g, ''), n = (c) => deep.split(c).length;
      return n('(') > n(')') ? 'missing closing parenthesis' : n('(') < n(')') ? 'unmatched closing parenthesis' : /\[[^\]]*$/.test(s) ? 'missing terminating ] for character class' : /\\$/.test(s) ? '\\ at end of pattern' : 'quantifier does not follow a repeatable item';
    }
    const fits = (s, from = 0) => { look.re.lastIndex = from; return look.re.exec(s); };
    const inside = (parts, c) => parts.some(([a, b]) => c.i >= a && c.i < b);
    function hits(k, all) { // the parts of a line that are marked, as places from and to. all: for the column beside it
      if (!look || text.help !== look.help || (on.g === 1 && k !== hitLine) || (!all && (!lights || !on.g))) return [];
      const [all1, where] = on.g === 1 ? bare(k, looked[0]) : bare(k), s = on.g === 1 ? all1.slice(0, looked[1]) : all1, out = [];
      for (let from = 0, m; from <= s.length && (m = fits(s, from));) { const end = m.index + m[0].length; if (m[0]) out.push([where(m.index), where(end)]); from = m[0] ? end : from + 1; if (look.not) break; }
      return out;
    }
    function from(backw, repeat) { // where a search starts
      let i, pos;
      if (noScreen()) return backw ? text.size : 0;
      if (on.a === 1) i = backw ? 0 : h - 1; else if (on.a === 2 && !repeat) i = backw ? h - 1 : 0; else i = target();
      pos = at[i];
      if (!backw && !(on.a === 1) && !(on.a === 2 && !repeat) && pos !== NONE) pos = pos < text.size ? text.end(text.line(pos)) : NONE;
      while (pos === NONE) { i += backw ? -1 : 1; if (i < 0 || i >= h) return !filters.length ? NONE : backw ? 0 : text.size; pos = at[i]; }
      return pos;
    }
    function reach(pos, place) { // further down a long line than the screen shows: its row goes to the bottom. Not at the end of the line, less forgets it there
      let n = 0;
      for (let r; (r = row(pos)) && r.next !== NONE && r.next <= place; n++) pos = r.next;
      if (n < h - target()) return false;
      jump(pos, h - 1);
      return true;
    }
    // the n-th line that has it, or hasn't. Gives back how many were missing
    function seek(n, { back: backw, wrap, stay, files: all }, repeat) {
      let pos = from(backw, repeat), round = false;
      if (pos === NONE) return all ? n : -1;
      const begun = pos;
      for (;;) {
        let k, s, where;
        if (backw) { if (pos <= 0) { if (!wrap || round) return n; round = true; pos = text.size; continue; } k = text.line(pos - 1); [s, where] = bare(k); if (pos <= text.until(k)) s = s.slice(0, pos - 1 - text.lines[k]); pos = text.lines[k]; if (round && pos < begun) return n; } else { if (pos >= text.size) { text.known = true; if (!wrap || round) return n; round = true; pos = 0; continue; } k = text.line(pos); [s, where] = bare(k, pos); if (round && pos >= begun) return n; }
        const hit = pos, found = fits(s), m = !hidden(k) && !!found !== !!look.not;
        if (!backw) pos = text.end(k);
        if (m && !--n) { hitLine = k; looked = [hit, s.length]; if (on.S && on.g !== 1 && found) sight(k, where(found.index), where(found.index + found[0].length)); const end = found && found.index + found[0].length; if (!stay && !(end && end < s.length && on.g !== 1 && !cut() && reach(hit, where(end)))) jump(hit); return 0; }
      }
    }
    async function find(src, n, how) { // src: what was typed. Nothing is the last one again
      const { back: backw, files: all } = how;
      if (src || !look || look.gone) {
        const what = src || past.find[past.find.length - 1], re = what ? pattern(what, how) : 'No previous regular expression';
        if (typeof re === 'string') { if (look) look.gone = true; await message(re); return; } // what is marked stays so, but n doesn't look for it any more
        look = { re, src: what, not: how.not, word: how.word, help: text.help };
      }
      look.help = text.help;
      lights = true;
      lastSearch = { ...how, stay: false, none: false };
      const was = text, moved = shift;
      if (how.start) { await show(list[backw ? list.length - 1 : 0]); }
      for (let left = n; ;) {
        left = seek(left, how, !src);
        if (!left) return;
        if (left < 0) { await message('Nothing to search'); return; }
        const next = all && list[list.indexOf(text) + (backw ? -1 : 1)];
        if (!next || !await show(next)) break;
        n = left;
      }
      if (text !== was) { await show(was); shift = moved; placed(); }
      await message(`Pattern not found: ${look.src}`);
    }

    /* ---------- the picture ---------- */
    const wideOf = (c, x) => (c.s === '\t' ? tab(x) : c.w), column = (k, place) => { let x = 0; for (const c of cells(k)) { if (c.i >= place) break; x += wideOf(c, x); } return x; };
    function drawn(r, until) { // a row, with its colours. until: the one below starts there already
      const l = cells(r.k), attend1 = attn && !on.J && r.pos <= attn[1] && r.next > attn[0] && (!attn[2] || attn[2](r.pos)), marked = attend1 ? [[0, Infinity]] : hits(r.k), known1 = on.J ? hits(r.k, true) : marked, end = shift + w - front(), out = [], side1 = [false, false, false];
      const put = (s, a) => { const last = out[out.length - 1]; if (last && last[1] === a) last[0] += s; else out.push([s, a]); }, with7 = (a) => [...new Set([...a.split(';'), '7'])].filter(Boolean).sort().join(';');
      const long = cut() ? column(r.k, Infinity) : 0, over = long > end;
      let x = 0;
      for (let m = r.from, full = false; m < r.to; m++) {
        const c = l[m], wide = wideOf(c, x), a = inside(marked, c) ? with7(c.a) : c.a;
        if (until && c.i >= until) break;
        if (inside(known1, c)) side1[x < shift ? 0 : x + wide > end - over ? 2 : 1] = true;
        if (x + wide > shift && !full) {
          let s = c.s === '\t' ? ' '.repeat(wide) : c.s;
          const sign = c.w > 1 && c.s.length === c.w; // ^I and the like can be cut in two
          if (x < shift) s = c.s === '\t' || sign ? s.slice(shift - x) : ' '.repeat(x + wide - shift);
          if (x + wide > end - over) { full = true; if (over) { const room = Math.max(0, end - 1 - Math.max(x, shift)); if (sign && x + wide <= end) put(s.slice(0, room), a); else put(' '.repeat(room), c.s === '\t' ? a : ''); } else if (c.s === '\t') put(' '.repeat(end - x), a); } else put(s, a);
        }
        x += wide;
        if (full && !on.J) break;
      }
      if (!cut() && !until && !attend1 && l[r.to]?.s === '\t' && inside(marked, l[r.to])) put(' '.repeat(end - x), '7');
      if (over) put(on.cut || ' ', '7'); else if (!l.length && attend1 && !shift) put(' ', '7');
      if (on.n === 2) { const n = String(r.k + 1); out.unshift([' '.repeat(Math.max(0, on.wide - n.length)), ''], [n, '1'], [' ', '']); }
      if (on.J) {
        const [left, here, right] = side1, m = on.S && long > shift && (left || right) ? (left && right ? '=' : left ? '<' : '>') : here ? '*' : '', named = [...marks].find(([n, x1]) => n !== "'" && x1.text === text && x1.pos === r.pos)?.[0];
        out.unshift([m || named || ' ', m || named || (attn && r.pos >= attn[0] && r.pos <= attn[1]) ? '7' : ''], [' ', '']);
      }
      return out.map(([s, a]) => T(a, s)).join('');
    }
    // a hit in a line that is cut off has to be seen: the text goes to the side for it
    function sight(k, a, b) {
      const room = w - front(), [from1, to] = [column(k, a), column(k, b)], was = shift, half1 = toEven(w / 2);
      const seen = (x) => (from1 > x || !x) && to < x + room - 1, rest = column(k, Infinity) - room + 1; // at best with the rest of the line
      if (seen(0)) shift = 0; else if (!seen(shift)) shift = Math.max(0, rest <= from1 ? rest : from1 - half1);
      if (shift !== was) { text.folds.clear(); stale = true; }
    }
    let kept1 = [];
    function picture() {
      let rows = [];
      if (still) rows = [...still]; else for (let i = 0; i < h - 1; i++) { const r = text && row(at[i]); rows.push(r ? drawn(r, whole1 || at[i + 1] <= r.pos || at[i + 1] >= r.next ? 0 : at[i + 1]) : on['~'] || !text || noScreen() && at[0] !== 0 ? '' : T(1, '~')); }
      kept1 = rows;
      if (squished) { const n = rows.findIndex((_, i) => !row(at[i])); rows = [...Array(h - 1 - n).fill(''), ...rows.slice(0, n)]; }
      let last = foot;
      if (cursor) { const [lead, s, i] = cursor, all = [...lead, ...s, ' '], c = [...lead].length + i, cut1 = Math.max(0, c - w + 1, 0); last = `${all.slice(cut1, c).join('')}${T('5;7', all[c])}${all.slice(c + 1, cut1 + w).join('')}`; } else if (foot) { const l = [...foot], more = Math.floor((l.length - 1) / w); last = T(7, foot); if (more) { rows = rows.slice(more); for (let i = 0; i < more; i++) rows.push(T(7, l.slice(i * w, (i + 1) * w).join(''))); last = T(7, l.slice(more * w).join('')); } } else last = bottomLine();
      return [...rows, last].join('\n');
    }
    // what the last line says when nothing else is going on
    let asked = '';
    const bottomLine = () => asked;
    function ask() {
      const s = [...(deaf > 2 && !text.help ? `${atEnd() ? '(END) ' : ''}press h for help or q to quit` : said1(text.help ? prompts.h : prompts[' mM'[on.m].trim() || 's']))], room = w - 1 - (filters.length ? 2 : 0);
      fresh = false;
      asked = `${filters.length ? '& ' : ''}${s.length ? T(7, s.slice(-Math.max(1, room)).join('')) : ':'}${s.length ? '' : T('5;7', ' ')}`;
    }
    function said1(p) {
      let out = '', i = 0;
      const spot = () => { const c = p[i]; if (/[bdlpP]/.test(c) && /[tmbBj]/.test(p[i + 1] || '')) { i++; return [c, { t: 0, m: (h - 1) >> 1, b: h - 2, B: h - 1, j: target() }[p[i]]]; } return [c, 0]; };
      const placeAt = (n) => { while (at[n] === NONE && n < h - 1) n++; return at[n] === NONE ? (text.known ? text.size : NONE) : at[n]; }, lineAt = (n) => { const pos = placeAt(n); return pos === NONE ? 0 : text.number(pos) - (text.known && pos === text.size ? 1 : 0); };
      const skip = () => { for (let deep = 1; i + 1 < p.length;) { const c = p[++i]; if (c === '?') deep++; else if (c === ':' && deep === 1) return; else if (c === '.' && !--deep) return; else if (c === '\\') i++; } }, size = () => text.byte(text.size), n1 = list.indexOf(text);
      for (; i < p.length; i++) {
        if (p[i] === '\\') { if (i + 1 < p.length) out += p[++i]; } else if (p[i] === ':') skip(); else if (p[i] === '?') {
          i++;
          const [c, n] = spot();
          if (!({ a: () => out, b: () => placeAt(n) !== NONE, c: () => shift, e: atEnd, f: () => text.name !== '-', l: () => on.n && lineAt(n), L: () => on.n && text.known, m: () => list.length > 1, n: () => fresh, p: () => placeAt(n) !== NONE && text.known && size() > 0, s: () => text.known, x: () => list[n1 + 1] }[{ g: 'f', F: 'f', d: 'l', D: 'L', B: 's', P: 'p' }[c] || c]?.())) skip();
        } else if (p[i] === '%') {
          i++;
          const [c, n] = spot(), pos = placeAt(n), or = (v) => (v == null ? '?' : v);
          out = c === 't' ? out.replace(/ +$/, '') : out + ({ b: () => or(pos === NONE ? null : text.byte(pos)), c: () => shift + 1, d: () => Math.floor((lineAt(n) - 1) / (h - 1)) + 1, D: () => (text.known ? Math.floor((text.lines.length - 1) / (h - 1)) + 1 : '?'), E: () => core.sh.vars.get('EDITOR') || 'vi', f: () => text.name, F: () => base(text.name), g: () => q(text.name), i: () => n1 + 1, l: () => or(lineAt(n) || null), L: () => (text.known && text.size ? text.lines.length : '?'), m: () => list.length, p: () => (text.known && size() ? Math.round((100 * text.byte(pos)) / size()) : '?'), P: () => (text.known ? Math.round((100 * lineAt(n)) / text.lines.length) : '?'), s: () => (text.known ? size() : '?'), T: () => 'file', x: () => or(list[n1 + 1]?.name) }[{ B: 's' }[c] || c]?.() ?? '');
        } else if (p[i] !== '.') out += p[i];
      }
      return out;
    }
    async function message(s) { // one that waits for RETURN. Any other key counts already
      squish();
      [foot, stale, taps] = [s + RETURN, true, RET];
      const k = await pressed();
      [foot, taps] = ['', TAPS];
      if (!/^(enter|space|\^[cjm])$/.test(k)) { ahead.unshift(k); asked = ''; }
    }

    /* ---------- typing on the last line ---------- */
    // each(key) may take a key while nothing is there yet, and give back another beginning for the line. whole(what is there) gives back the rest
    async function typed(lead, was = [], each, whole) {
      let s = [], i = 0, n = was.length, kept = [], full = false;
      const list1 = was.map((x) => [...x]);
      taps = TYPING;
      term.page?.type?.(true);
      try {
        for (;;) {
          cursor = [lead, s, i];
          const k = ahead[0] === END ? 'enter' : await key();
          if (ahead[0] === END && k === 'enter') ahead.shift();
          if (k === 'enter') calm();
          const other = !s.length && each?.(k);
          if (other) { lead = other; continue; }
          if (k === 'enter' || k === '^j' || k === '^m') return s.join('');
          if (k === '^c' || k === 'esc' || k === '^g') return null;
          if (full && k === '=') return s.join('');
          if (k === 'backspace' || k === '^h') { if (!s.length || full) return null; if (i) s.splice(--i, 1); } else if (k === 'delete') s.splice(i, 1); else if (k === 'left') i = Math.max(0, i - 1); else if (k === 'right') i = Math.min(s.length, i + 1); else if (k === 'home') i = 0; else if (k === 'end') i = s.length; else if (k === '^u') { s = []; i = 0; } else if (k === 'up' || k === 'down') { if (n === list1.length) kept = s; const to = n + (k === 'up' ? -1 : 1); if (to >= 0 && to <= list1.length) { n = to; s = [...(list1[n] || kept)]; i = s.length; } } else if (!full && ([...k].length === 1 || k === 'space')) {
            s.splice(i++, 0, k === 'space' ? ' ' : k);
            const all = whole?.(s.join(''));
            if (all) { full = true; s = [...all]; i = s.length; }
          }
        }
      } finally { cursor = null; taps = TAPS; term.page?.type?.(false); }
    }
    const named2 = (s) => s.replace(/\\([%#])|([%#])/g, (_, plain, c) => plain || (c === '%' ? text.name : before?.name || '#')); // % is this file, and # the one before
    const keep = (l, s) => { if (s && l[l.length - 1] !== s) l.push(s); };
    async function searching(n, how) {
      const lead = () => `${how.not ? 'Non-match ' : ''}${how.start ? 'First-file ' : ''}${how.files ? 'EOF-ignore ' : ''}${how.stay ? 'Keep-pos ' : ''}${how.word ? 'Regex-off ' : ''}${how.wrap ? 'Wrap ' : ''}${how.only ? '&/' : how.back ? '?' : '/'}`, FLAG = { '!': 'not', '^n': 'not', '*': 'files', '^e': 'files', '@': 'start', '^f': 'start', '^k': 'stay', '^r': 'word', '^w': 'wrap' };
      const src = await typed(lead(), past.find, (k) => { const f = FLAG[k]; if (!f || (how.only && /files|start|stay|wrap/.test(f))) return null; how[f] = !how[f]; return lead(); });
      if (src == null) return;
      keep(past.find, src);
      if (!how.only) { await find(src, n, how); return; }
      soft = NONE;
      if (!src) filters = []; else { const re = pattern(src, how); if (typeof re === 'string') { await message(re); return; } filters.push({ re, not: !!how.not }); }
      stale = true;
    }

    /* ---------- the options, from the inside ---------- */
    async function options(ask1) {
      const dash = ask1 ? '_' : '-';
      let how = '', c, o, big = false;
      const next = async (s) => { cursor = [s, [], 0]; taps = PICKS; try { return await key(); } finally { cursor = null; taps = TAPS; } };
      for (c = await next(dash); c === '+' || c === '!'; c = await next(dash + how)) how = how === c ? '' : c;
      if (/^(\^c|esc|backspace|enter)$/.test(c)) return;
      if (c === dash) {
        const name = await typed(dash + dash, past.option, null, (s) => named(s).length === 1 && named(s)[0][0]), hit = name && named(name);
        if (!name) return;
        if (hit.length !== 1) { await message(IDLE.test(name) ? `The --${name} option does nothing here` : `There is no --${name} option`); return; }
        [[, o, big]] = hit;
        c = o.id.length > 1 ? `-${name}` : big ? o.id.toUpperCase() : o.id;
      } else if (c === 'V') { await message(`less ${version()}`); return; } else if (c === '?') { await message('Use "h" for help'); return; } else { o = LETTER.get(c); big = !!o && c !== o.id; }
      if (!o) { await message(`There is no -${c} option`); return; }
      const says = () => (o.k === 'y' || o.k === 't' ? o.says[on[o.id]] : o.id === 'j' && on.j < 1 && on.j > 0 ? `Position target at screen position ${on.j}` : o.id === 'P' ? `Prompt (${['short', 'medium', 'long'][on.m]}): ${prompts[' mM'[on.m].trim() || 's']}` : (o.says[1] || `Cannot query the -${c} (--${o.names[0]}) option`).replace('%', on[o.id]));
      if (ask1) { await message(says()); return; }
      if (o.no) { await message(`Cannot change the -${c} (--${o.names[0]}) option`); return; }
      if (c === 'o' && !text.piped) { await message('Input is not a pipe'); return; }
      if (o.k === 'y' || o.k === 't') {
        if (how) on[o.id] = o.first;
        if (how !== '+') on[o.id] = flip(o, big);
      } else {
        if (how !== '+') {
          const v = await typed(o.says[0]);
          if (v == null) return;
          if (/^[oO]$/.test(o.id)) { if (v) await save(v); return; }
          if (o.id === 't') { await message('No tags file'); return; }
          if (o.id === 'P') { if (v) promptIs(v); } else if (o.k === 's') on[o.id] = v; else if (/^-?\.?\d/.test(v)) number1(o, v); else if (v && o.id !== 'x') { await message(`Number is required after -${c}${/[j#]/.test(o.id) ? '' : ` (--${o.names[0]})`}`); if (!/[j#]/.test(o.id)) return; }
        } else on[o.id] = o.first;
      }
      still = /^[giu]$/.test(o.id) ? null : kept1; // most of them are only seen after the message
      if (!still && attn) attn[2] = null;
      if (o.id === 'i' && look) look = { ...look, re: pattern(look.src, look) };
      if (!still) { hitLine = NONE; whole1 = true; }
      text.cells.clear();
      text.folds.clear();
      if (o.k !== 's' || /P|cut/.test(o.id)) await message(says());
      still = null;
      whole1 = false;
      if (o.id === 'S') rehead(); else if (/^([Jnrsux~#]|wrap|cut|wide)$/.test(o.id)) stale = true;
    }

    /* ---------- files ---------- */
    const version = () => core.versions.map((v) => v('less', '--version')).find(Boolean)?.match(/less (\S+)/)?.[1] || '710';
    const odd = (n) => { const s = (n.data || '').slice(0, 256), bad = (s.match(on.r ? /[\x00-\x07\x0b\x0e-\x1a\x1c-\x1f\x7f\ufffd]/g : /[\x00-\x07\x0b\x0e-\x1f\x7f\ufffd]/g) || []).length; return bad > 5 || (bad > 0 && n.size > s.length); };
    async function load(t) { // whether it can be read. t.no: why not
      if (t.data1 != null || t.help) return true;
      let n;
      try { n = get(t.name); if (n.type === 'd') throw new Usage(`${t.name} is a directory`); if (!can(n, 4)) throw new Usage(`${t.name}: ${SAY.EACCES}`); if (n.type !== '-' && !on.f) throw new Usage(`${t.name} is not a regular file (use -f to see it)`); } catch (e) { if (!(e instanceof Fail || e instanceof Usage)) throw e; t.no = e instanceof Fail ? `${t.name}: ${e.message}` : e.message; return false; }
      if (!on.f && !t.sure && odd(n)) { if (!await yes(`"${t.name}" may be a binary file.  See it anyway? `)) { t.no = ''; return false; } t.sure = true; }
      const now = n.data || '';
      t.node = n;
      if (now !== t.data) { t.fill(now); t.at = null; }
      return true;
    }
    async function show(t) { // goes to that text. false: it couldn't be read, and is off the list
      if (!await load(t)) { const no = t.no; list = list.filter((x) => x !== t); if (no) { if (term.page || any) await message(no); else { io.fds.err.write(`${no}\n`); trouble1++; } } return false; }
      if (text && text !== t) { remember(); text.at = start(0); before = text; }
      [text, fresh, first, squished, shift] = [t, true, first && !any, false, 0];
      if (!w1) begin();
      text.folds.clear();
      text.cells.clear();
      clear();
      any = true;
      if (every && !t.help) ahead.unshift(...keysOf(every), END);
      return true;
    }
    let any = false, trouble1 = 0, w1 = false;
    const begin = () => { w1 = true; if (at.length !== h) at = Array(h).fill(NONE); };
    async function go(n, tell) { // to the n-th next one
      const i = list.indexOf(text) + n, dir = Math.sign(n);
      for (let t = list[i]; t; t = list[list.indexOf(text) + dir]) if (await show(t)) return true;
      if (tell) await message(`No ${Math.abs(n) > 1 ? '(N-th) ' : ''}${n > 0 ? 'next' : 'previous'} file`);
      return false;
    }
    const placed = () => { const { pos, ln } = text.at || { pos: NONE }; if (noScreen()) { if (pos === NONE) jump(0, 1); else jump(pos, ln); } }; // what a text shows first: its start, or where you were in it
    const yes = async (s) => { shut(); const k = await once(s, { y: 'yes', n: 'no' }); io.fds.err.write(`${s}\n`); return /^y$/i.test(k); };
    async function save(name) {
      if (!text.piped) { await message('Input is not a pipe'); return; }
      try { sink(open(name)).write(text.data); } catch (e) { if (!(e instanceof Fail)) throw e; await message(`${name}: ${e.message}`); return; }
    }
    async function outside(argv, input, tail) { // a command, with the terminal as it was
      shut();
      const got = await io.run(argv, input);
      if (tail) await once(T('7', tail + RETURN), RET);
      stale = true;
      return got;
    }
    async function follow() { // F, until Ctrl+C or any key
      DO.buffered();
      [foot, taps] = ['Waiting for data... (^X or interrupt to abort)', STOP];
      for (;;) {
        const k = await term.key(250);
        if (k != null) { [foot, taps] = ['', TAPS]; if (!/^\^[cx]$/.test(k)) ahead.unshift(k); return; }
        const now = text.node?.data ?? text.data;
        if (now !== text.data) { text.fill(now); clear(); DO.buffered(); }
      }
    }

    /* ---------- a bracket, and the one that goes with it ---------- */
    async function bracket(n, open1, shut1, down1) { // down1: the first of the two is in the top line. Otherwise it's in the bottom line, and is the one that closes
      const s = text.data, [a, b] = down1 ? [open1, shut1] : [shut1, open1], name = down1 ? 'top' : 'bottom', step1 = down1 ? 1 : -1;
      let pos = at[down1 ? 0 : h - 2], deep = 0;
      if (pos === NONE || !text.size) { await message(`Nothing in ${name} line`); return; }
      for (;; pos++) { if (pos >= s.length || s[pos] === '\n') { await message(`No bracket in ${name} line`); return; } if (s[pos] === a && !--n) break; }
      for (pos += step1; pos >= 0 && pos < s.length; pos += step1) if (s[pos] === a) deep++; else if (s[pos] === b && --deep < 0) { attend(pos); jump(text.lines[text.line(pos)], down1 ? -1 : 1); return; }
      await message('No matching bracket');
    }

    /* ---------- one command after the other ---------- */
    const ahead1 = (least = 2) => { const pos = at[h - 1]; if (on.w >= least) attend(pos, (p) => p >= pos); }, behind = (least) => { const [pos] = at; if (on.w >= least && pos > 0) attend(pos - 1, (p) => p < pos); }; // only the rows that are new
    const calm = () => { if (attn) { attn = null; squish(); } }, LATER = /^(find\w*|filter|option|ask|always|shell|pipe|save|edit|mark|markend|goto|unmark)$/;
    const widest = () => { // how far to the side the longest line that is on the screen goes
      let { pos, ln } = start(0), most = 0;
      for (; ln && ln < h && pos !== NONE && pos < text.size; ln++) { const k = text.line(pos); most = Math.max(most, column(k, Infinity)); pos = onward(text.end(k)); }
      return Math.max(0, most + front() - w);
    };
    const DO = {
      downline: (n) => { if (n > 1) ahead1(); return forward(n || 1, false, false, true); }, upline: (n) => { if (n > 1) behind(2); return backward(n || 1, false, false, true); },
      byte: async (n) => { if (n > text.byte(text.size)) { text.known = true; await message('Cannot seek to that file position'); return; } const pos = text.place(n || 0); attend(pos); jump(pos < text.size ? text.lines[text.line(pos)] : text.data.endsWith('\n') ? pos : text.lines[text.lines.length - 1] ?? 0); },
      down1: (n) => { if (n > 1) ahead1(); return forward(n || 1, false, false); }, up1: (n) => { if (n > 1) behind(2); return backward(n || 1, false, false); }, downon: (n) => { if (n > 1) ahead1(); return forward(n || 1, true, false); }, upon: (n) => { if (n > 1) behind(2); return backward(n || 1, true, false); },
      down: (n) => { ahead1(1); return forward(n || screenful(), false, true); }, up: (n) => { behind(1); return backward(n || screenful(), false, true); }, pastend: (n) => { ahead1(); return forward(n || screenful(), true, false); }, paststart: (n) => { behind(2); return backward(n || screenful(), true, false); },
      window: (n) => { if (n) on.z = n; return DO.down(); }, windowback: (n) => { if (n) on.z = n; return DO.up(); },
      half: (n) => { if (n) half = n; ahead1(); return forward(half || (h + 1) >> 1, false, false); }, halfback: (n) => { if (n) half = n; behind(2); return backward(half || (h + 1) >> 1, false, false); },
      right: (n) => { if (n) side = n; sideways(shift + (n || side || on['#'] || w >> 1)); }, left: (n) => { if (n) side = n; sideways(Math.max(0, shift - (n || side || on['#'] || w >> 1))); }, allleft: () => sideways(0), allright: () => sideways(widest()), rightend: (n) => { if (n) side = n; sideways(Math.min(widest(), shift + (n || side || on['#'] || w >> 1))); },
      repaint: (n, k) => { if (k === 'R') hitLine = NONE; repaint(); }, top: (n) => toLine(n || 1, n ? null : 0), bottom: (n) => (n ? toLine(n) : bottom()), buffered: (n) => { if (n) return toLine(n); if (!text.piped) text.known = true; if (text.size) { attend(text.size - 1); jump(text.lines[text.lines.length - 1], h - 1); } }, percent: (n) => toPercent(Math.min(100, n || 0)),
      find: (n) => searching(n || 1, { back: false }), findall: (n) => searching(n || 1, { back: false, files: true }), findbackall: (n) => searching(n || 1, { back: true, files: true }), findback: (n) => searching(n || 1, { back: true }), filter: (n) => searching(n || 1, { back: false, only: true }),
      again: (n) => find('', n || 1, lastSearch), other: async (n) => { const was = lastSearch; await find('', n || 1, { ...was, back: !was.back && !was.none }); lastSearch = was; }, againall: (n) => find('', n || 1, { ...lastSearch, files: true }), otherall: async (n) => { const was = lastSearch; await find('', n || 1, { ...was, back: !was.back && !was.none, files: true }); lastSearch = was; },
      lights: async () => { if (!look) await message('No previous regular expression'); else lights = !lights; }, lightsout: async () => { if (!look) await message('No previous regular expression'); look = null; },
      async mark(n, k1, end) {
        if (text.help) return;
        const k = await letter('set mark: ');
        if (k == null) return;
        if (!/^[a-zA-Z#]$/.test(k)) { await message(`Invalid mark letter ${shape(k)}`); return; }
        if (n > text.lines.length) { await message(`Cannot find line number ${n}`); return; }
        const m = n ? { pos: text.lines[n - 1], ln: 1 } : end ? start(h - 2, -1, 0) : start(0);
        if (m.pos !== NONE && text.size) marks.set(k, { text, ...m });
        repaint();
      },
      markend: (n) => DO.mark(n, 'M', true),
      async unmark() { const k = await letter('clear mark: '); if (k == null) return; if (!/^[a-zA-Z#]$/.test(k)) await message(`Invalid mark letter ${shape(k)}`); else if (!marks.delete(k)) bell(); },
      async goto(n) {
        const k = await letter('goto mark: ');
        if (k == null) return;
        const m = k === '^' ? { text, pos: 0, ln: 0 } : k === '$' ? { text, pos: text.size, ln: h } : k === '.' ? { text, ...start(0) } : marks.get(k) || (k === "'" || k === '^x' ? { text, pos: 0 } : null);
        if (!m) { await message(/^[a-zA-Z#]$/.test(k) ? 'Mark not set' : `Invalid mark letter ${shape(k)}`); return; }
        const { pos, ln } = m;
        if (m.text !== text) { if (!await show(m.text)) return; }
        if (k === '$') text.known = true;
        jump(pos, n || ln);
      },
      about: async () => { if (!text.help) await message(said1(prompts['='])); }, version: () => message(`less ${version()}`), tag: (n, k) => message(`No ${k === 't' ? 'next' : 'previous'} tag`),
      async help() { if (!text.help) await show(new Text('-', HELP, { help: true, was: [shift, text] })); },
      async quit() { if (!text.help) return true; const [s, t] = text.was; await show(t); shift = s; return false; },
      next: async (n) => { if (text.help) await message('No next file'); else if (on.e && atEnd() && !list[list.indexOf(text) + (n || 1)]) return true; else await go(n || 1, true); return false; }, previous: (n) => (text.help ? message('No previous file') : go(-(n || 1), true).then(() => false)), async first(n) { const t = list[(n || 1) - 1]; if (!t) await message('No such file'); else if (t !== text) await show(t); },
      async drop() { if (text.help || list.length < 2) { bell(); return; } const i = list.indexOf(text), t = text; const to = list[i - 1] || list[i + 1]; list = list.filter((x) => x !== t); await show(to); for (const [k, m] of marks) if (m.text === t) marks.delete(k); },
      async edit() { const said1 = await typed('Examine: ', past.file);
        if (!said1?.trim()) return;
        keep(past.file, said1);
        const l = said1.trim().split(/ +/).map((n) => { const name = named2(n); return list.find((t) => t.name === name) || new Text(name, ''); }), to = l.filter((t) => !list.includes(t));
        list.splice(list.indexOf(text) + 1, 0, ...to);
        if (l[0] === text) { await load(text); stale = true; } else if (!await show(l[0])) fresh = true;
      },
      option: () => options(false), ask: () => options(true), async always() { const s = await typed('+'); if (s != null) every = s; },
      async shell() { const s = await typed('!', past.shell); if (s == null) return; keep(past.shell, s === '!' ? '' : s); const line = named2(s === '!' ? past.shell[past.shell.length - 1] || '' : s); await outside(['sh', '-c', line], null, '!done'); },
      async pipe() {
        const k = await letter('|mark: ');
        if (k == null) return;
        const m = /^(\.|enter)$/.test(k) ? { pos: at[h - 1] === NONE ? text.size : at[h - 1] } : k === '^' ? { pos: 0 } : k === '$' ? { pos: text.size } : marks.get(k);
        if (!m) { await message(/^[a-zA-Z#]$/.test(k) ? 'Mark not set' : `Invalid mark letter ${shape(k)}`); return; }
        const s = await typed('!', past.shell);
        if (!s) return;
        keep(past.shell, s);
        const top = start(0).pos, [a, b] = m.pos < top ? [m.pos, at[h - 1] === NONE ? text.size : at[h - 1]] : [top, m.pos <= at[h - 1] ? at[h - 1] : m.pos];
        await outside(['sh', '-c', s], text.data.slice(a, b), '|done');
      },
      async save() { if (!text.piped) { await message('Input is not a pipe'); return; } const name = (await typed('log file: '))?.trim(); if (name) await save(name); },
      async editor() { if (text.help) return; if (text.piped) { await message('Cannot edit standard input'); return; } const { pos, ln } = start(0); await outside([...editor(), text.name]); fresh = true; if (await load(text)) { clear(); jump(Math.min(pos === NONE ? 0 : text.lines[text.line(pos)] ?? 0, text.size), ln || 1); } },
      follow: () => follow(),
      '{': (n) => bracket(n || 1, '{', '}', true), '(': (n) => bracket(n || 1, '(', ')', true), '[': (n) => bracket(n || 1, '[', ']', true), '}': (n) => bracket(n || 1, '{', '}', false), ')': (n) => bracket(n || 1, '(', ')', false), ']': (n) => bracket(n || 1, '[', ']', false),
    };
    const shape = (k) => (k[0] === '^' && k[1] ? k.toUpperCase() : k === 'space' ? ' ' : k.length > 2 ? 'ESC' : k), screenful = () => (on.z >= 0 ? on.z : h + on.z), sideways = (n) => { shift = n; rehead(); };
    const letter = async (lead) => { cursor = [lead, [], 0]; let k; try { k = await key(); } finally { cursor = null; } if (/^(enter|backspace|\^h|\^c)$/.test(k)) return null; calm(); return k; };

    // the next command: a number first, if there is one, and the keys of its name
    async function command() {
      let k = await key(), n = '';
      if (digits(k)) {
        for (n = k; ; n += k) {
          cursor = [':', [...n], n.length];
          k = ahead[0] === END ? (ahead.shift(), 'g') : await key();
          if (k === 'backspace' || k === '^h') { n = n.slice(0, -1); k = ''; if (!n) { cursor = null; return ['', null]; } } else if (!digits(k) && k !== '.') break;
        }
        cursor = null;
      }
      const lead = { esc: 'esc-', ':': ':', Z: 'Z', '^x': '^x' }[k];
      if (lead) {
        if (k !== 'esc') cursor = [' ', k === '^x' ? ['^', 'X'] : [k], k === '^x' ? 2 : 1]; else { const was = fresh; deaf = 3; ask(); fresh = was; } // whoever wants to get out tries this first: the last line says how, and a second Esc does it. The real one would wait for more
        const k2 = await key();
        cursor = null;
        if (k === 'esc' && k2 === k) return ['q', null];
        k = lead + k2;
        if (!KEYS.has(k)) { if (!/^(backspace|\^c|)$/.test(k2)) ahead.unshift(k2); return ['', null]; } // then the second one counts by itself
      }
      return [k, n ? parseFloat(n) : null];
    }

    /* ---------- and off it goes ---------- */
    take(env);
    waits = null;
    const names = [];
    for (let i = 0, only = false; i < args.length; i++) if (only) names.push(args[i]); else if (args[i] === '--' && !waits) only = true; else if (waits || /^[-+]./.test(args[i])) take(args[i]); else names.push(args[i]);
    const tty = io.fds.out.tty;
    if (files) list = files.map((f) => new Text(f.name, f.data, { piped: true, known: false, data1: 1 }));
    else {
      list = names.map((n) => (n === '-' ? new Text('-', data ?? '', { piped: true, known: false, data1: 1 }) : new Text(n, '')));
      if (!names.length && data != null) list.push(new Text('-', data, { piped: true, known: false, data1: 1 }));
    }
    if (waits && !names.length && data == null) { io.fds.err.write(`Value is required after -${waits.id} (--${waits.names[0]})\n`); return 1; }
    said.forEach((s) => io.fds.err.write(`${s}\n`));
    if (!list.length) { io.fds.err.write('Missing filename ("less --help" for help)\n'); return 1; }
    const over = !tty || !core.host.screen;
    if (over) { // nobody is there to press a key, so it's cat
      for (const t of list) { try { io.out(t.data1 ? t.data : read(t.name)); } catch (e) { if (!(e instanceof Fail)) throw e; io.fds.err.write(e.message === SAY.EISDIR ? `${t.name} is a directory\n` : `${t.name}: ${e.message}\n`); code = 1; } }
      return code;
    }
    const halt = async () => { const s = 'Press RETURN to continue '; await once(s, RET); io.fds.err.write(`${s}\n`); };
    if (said.length) await halt();
    me.on = { INT: () => { term.wake?.('^c'); } };
    try {
      [w, h] = measured('all').map((n, i) => Math.max(i ? 3 : 8, n));
      at = Array(h).fill(NONE);
      while (list.length && !await show(list[0]));
      if (!text) return 1;
      if (trouble1) await halt();
      for (;;) {
        if (!ahead.length || ahead[0] === END) { placed(); if (stale) { stale = false; repaint(); }
          if (!text.help && list.indexOf(text) === list.length - 1) { if (on.e === 2 && atEnd()) return 0; if (on.F && allShown()) { shut(); io.out(at.map((p) => row(p)).map((r) => (r ? `${drawn(r)}${!cut() && r.to < cells(r.k).length ? '' : '\n'}` : '')).join('')); return 0; } }
          on.F = 0; // it only gets the one chance
          ask();
          plus = false;
        }
        const [k, n] = await command();
        if (!k) continue;
        if (k === '^c') { if (on.K) { code = 2; return code; } bell(); continue; }
        const does = KEYS.get(k), was = deaf;
        if (!does) { bell(); continue; }
        if (!LATER.test(does)) calm();
        if (await DO[does](n, k) === true) return code;
        if (deaf === was) deaf = 0;
      }
    } catch (e) { if (!(e instanceof Killed && e.sig === 'INT')) throw e; return 130; } finally { me.on = null; shut(on.X); }
  }
  async function less(io) {
    if (io.args[0] === '--help' || io.args[0] === '-?') return pager(io, [{ name: '-', data: HELP }]);
    return pager(io, null, { args: io.args, data: io.fds.in.tty ? null : await io.stdin() });
  }

  /* ------------------------------------------------------------------
     more
     ------------------------------------------------------------------ */
  // What it shows is printed like anything else and stays there. Only the line with --More-- goes again
  const RULE = '::::::::::::::\n', DASHES = '------------------------\n', TAPS = { q: 'quit', space: 'on by a screen', enter: 'on by a line', b: 'back by a screen', '/': 'search', n: 'the next one', '=': 'the line you are at', h: 'help' };
  const MOREHELP = `
  SPACE  z          on by a screen. A number first: by so many lines
  ENTER             on by a line
  d                 on by half a screen
  s  f              skip a line, or a screen
  b                 back by a screen
  /${T('4', 'pattern')}  n       look for it further down, and for the next one
  '                 back to where the last search began
  =  :f             the line you are at, and the file
  :n  :p            the next file, and the one before
  !${T('4', 'command')}          run a command and come back
  v                 open the file in the editor
  .                 the last command once more
  q                 quit. ESC twice does it too, but only here

`.slice(1);
  async function more(io, args) {
    const own = [...(core.sh.vars.get('MORE') || '').split(' ').filter(Boolean), ...args];
    let first = own.filter((a) => /^\+./.test(a)).pop()?.slice(1) || '';
    args.splice(0, args.length, ...own.filter((a) => !/^\+./.test(a)).map((a) => a.replace(/^-(?=\d+$)/, '-n')));
    const [o, names] = io.opts('dflcpesuhn:', { silent: 'd', logical: 'f', 'no-pause': 'l', 'print-over': 'c', 'clean-print': 'p', 'exit-on-eof': 'e', squeeze: 's', plain: 'u', lines: 'n' }), many = names.length > 1;
    if (o.h) throw new Usage(manual('more'), 0);
    if (!names.length && io.fds.in.tty) throw new Usage("more: bad usage\nTry 'more --help' for more information.\n", 1);
    const list = names.length ? names : ['-'];
    async function text(name) { // null when there is nothing to show, and it has said why
      if (name === '-') return io.stdin();
      try {
        if (get(name).type === 'd') { io.out(`\n*** ${name}: directory ***\n\n`); return null; }
        const s = read(name);
        if (!/[\x00-\x06\x0e-\x1a]/.test(s)) return s;
        io.out(`\n******** ${name}: Not a text file ********\n\n`);
      } catch (e) { if (!(e instanceof Fail)) throw e; io.fds.err.write(`more: cannot open ${name}: ${e.message}\n`); }
      return null;
    }
    if (!io.fds.out.tty || !core.host.screen) {
      for (const name of list) { const s = await text(name); if (s != null) io.out(`${many ? `${RULE}${name}\n${RULE}` : ''}${s}`); }
      return 0;
    }
    let file = 0, piped = false, size = 0, ends = 0, rows = [], at = 0, top = 0, begun = 0, headed = true, said = '', find = null, last = null, w = 80, h = 24, half = 0, asks = false, lost = false;
    const keys = keysOn('line', TAPS, (page) => page.draw(said || prompt(), null, asks ? TYPING : TAPS)), me = inner(core.task);
    const prompt = () => T('7', `--More--${headed ? (piped ? '' : `(${Math.floor((100 * (rows[at - 1]?.end || 0)) / (size || 1))}%)`) : `(Next file: ${list[file]})`}${o.d || lost ? "[Press space to continue, 'q' to quit.]" : ''}`);
    const line = () => rows[at - 1]?.gone ?? 0, from = (k) => { const i = rows.findIndex((x) => x.k > k); at = i < 0 ? rows.length : i; }; // so many lines of the file are gone by
    async function load() {
      const s = await text(list[file]), t = new Text('', s || ''), none = (k) => t.until(k) === t.lines[k];
      [piped, size, ends, rows, at, top, begun, headed] = [list[file] === '-', t.byte(t.size), t.lines.length - !t.data.endsWith('\n'), [], 0, 0, 0, !many];
      t.lines.forEach((_, k) => {
        if (o.s && k && none(k) && none(k - 1)) return;
        let x = 0, row = '', pen = '';
        for (const c of lettersOf(t, k, { r: 1, u: 0 })) {
          const wide = c.s === '\t' ? Math.min(8 - (x % 8), w - x) : c.w;
          if (x + wide > w && x) { rows.push({ s: row, k: k + 1, gone: k, end: t.byte(c.i) }); [row, x] = ['', 0]; }
          if (c.a !== pen) { row += `\x1b[${c.a}m`; pen = c.a; }
          row += c.s === '\t' ? ' '.repeat(wide) : c.s;
          x += wide;
        }
        rows.push({ s: pen ? `${row}\x1b[m` : row, k: k + 1, gone: k + 1, end: t.byte(t.end(k)) });
      });
      if (s != null) { if (/^\d+$/.test(first)) from(first - 1); else if (first[0] === '/') { find = first.slice(1); search(1); } first = ''; }
      return s != null;
    }
    const page = () => +o.n || h - 1;
    function put(n) { // so many rows, and the name of the file first if it's one of several
      top = headed ? at : 0;
      if (!headed) { headed = true; io.out(`${RULE}${list[file]}\n${RULE}`); n = Math.min(n, h - 4); }
      io.out(rows.slice(at, at + n).map((x) => `${x.s}\n`).join(''));
      at = Math.min(rows.length, at + n);
    }
    function search(n, typed1 = '') { // how many rows to show then, or 0 when it isn't there. Of a file you see two lines in front of it as well
      let re;
      if (!find) { said = T('7', 'No previous regular expression'); return 0; }
      try { re = new Pattern(find, { more: false, by: 'more' }); } catch (e) { if (!(e instanceof Usage)) throw e; said = T('7', e.message.replace(/^more: /, '')); return 0; }
      const lines = [];
      rows.slice(at).forEach((x) => { const s = x.s.replace(/\x1b\[[\d;]*m/g, ''), l = lines[lines.length - 1]; if (l?.k === x.k) l.s += s; else lines.push({ k: x.k, s }); });
      const hit = lines.filter((l) => re.test(l.s))[n - 1];
      begun = at;
      if (!hit) { said = T('7', 'Pattern not found'); return 0; }
      if (lines.indexOf(hit) > (piped ? 0 : 2)) io.out(`${typed1}\n...skipping\n`);
      from(hit.k - (piped ? 1 : 3));
      at = Math.max(begun, at);
      return page() - 1 + (piped ? rows.filter((x) => x.k === hit.k).length : 0);
    }
    async function typed(lead) { // on the last line. null: not after all
      let s = [];
      const as = () => { said = `${lead}${s.join('')}${T('5;7', ' ')}`; };
      as();
      asks = true;
      keys.open().type?.(true);
      try {
        for (;; as()) {
          const k = await keys.key();
          if (k === 'enter') return s.join('');
          if (/^(esc|\^c)$/.test(k) || (k === 'backspace' && !s.length)) return null;
          if (k === 'backspace') s.pop(); else if (k === '^u') s = []; else if (k === 'space' || [...k].length === 1) s.push(k === 'space' ? ' ' : k);
        }
      } finally { said = ''; asks = false; keys.page?.type?.(false); keys.shut(); }
    }
    async function to(n) { // the n-th next file. false: there is none
      io.out(`\n...Skipping \n...Skipping ${n < 0 ? 'back ' : ''}to file ${list[Math.max(0, file + n)] ?? ''}\n\n`);
      file = Math.max(0, file + n);
      return file < list.length && load();
    }
    function skip(k) { io.out(`\n...skipping ${k} line${k > 1 ? 's' : ''}\n`); if (line() + k > ends) { at = rows.length; headed = true; } else { from(line() + k); put(page()); } }
    async function outside(said1, argv) { io.out(`${said1}\n`); await io.run(argv); io.out(DASHES); }
    const DO = {
      space: (n) => put(n || page()), z: (n) => { if (n) o.n = n; put(page()); }, enter: (n) => { if (n) o.n = n; put(n || 1); }, d: (n) => { if (n) half = n; put(half || Math.max(1, (h >> 1) - 1)); },
      s: (n) => { skip(n || 1); }, f: (n) => { skip((n || 1) * page()); },
      b: (n) => { if (piped) return; const k = n || 1; io.out(`...back ${k} page${k > 1 ? 's' : ''}\n`); from(Math.max(0, line() - page() * (k + 1) - 1)); put(page()); },
      "'": () => { io.out('\n***Back***\n\n'); at = begun; put(page()); }, '=': () => { said = String(line()); }, ':f': () => { said = piped ? `[Not a file] line ${line()}` : `"${list[file]}" line ${line()}`; },
      '/': async (n) => { const s = await typed('/'); if (s == null) return; if (s) find = s; const k = search(n || 1, `/${find}`); if (k) put(k); }, n: (n) => { const k = search(n || 1); if (k) put(k); },
      ':n': (n) => (file + 1 >= list.length ? 'over' : to(Math.min(n || 1, list.length - 1 - file))), ':p': (n) => to(-(n || 1)),
      '!': async () => { const s = await typed('!'); if (s) await outside(`!${s}`, ['sh', '-c', s]); }, v: () => outside([...editor(), list[file]].join(' '), [...editor(), list[file]]),
      h: () => { io.out(MOREHELP); }, '.': (n) => last?.[0](n || last[1]), '^l': () => { io.out('\x1b[H\x1b[2J'); at = top; put(page()); }, q: () => 'over',
    };
    Object.assign(DO, { '^d': DO.d, '^b': DO.b, '^f': DO.f, '?': DO.h, Q: DO.q, '^c': DO.q, ':!': DO['!'], '^j': DO.enter, '^m': DO.enter });
    me.on = { INT: () => { keys.wake?.('^c'); } };
    try {
      [w, h] = measured('line');
      if (await load()) put(page()); else headed = true;
      for (;;) {
        while (headed && at >= rows.length) { if (++file >= list.length) return 0; if (!await load()) headed = true; }
        let k = await keys.key(), n = '';
        for (; digits(k); k = await keys.key()) n += k;
        if (k === ':') k += await keys.key();
        if (k === 'esc') { if (lost) return 0; [lost, said] = [true, '']; continue; } // as in less
        lost = false;
        const does = DO[k === ' ' ? 'space' : k];
        if (!does || (piped && /^('|\^l|:p|v)$/.test(k))) continue;
        keys.shut();
        said = '';
        [w, h] = measured('line');
        if (await does(+n || 0) === 'over') return 0;
        if (k !== '.') last = [does, +n || 0];
      }
    } finally { me.on = null; keys.shut(); }
  }

  /* ------------------------------------------------------------------
     man
     ------------------------------------------------------------------ */
  // The files in /usr/share/man hold a page as manual() writes it: the names of the sections at the left, the text 7 columns in, and options and
  // small tables as "-a     what it does". This lays one out for a screen of w columns, as man does. made: which package it's from, for the last line
  const plainly = (s) => s.replace(/\x1b\[[\d;]*m/g, ''), wide = (s) => [...plainly(s)].length;
  function laidOut(page, w, made) {
    const [first, ...rest] = page.trimEnd().split('\n'), [, title = '', part = '', about = ''] = /^(\S+?)(\(\w+\)) *(.*)$/.exec(first) || [], room = w - 1, IN = ' '.repeat(5), DEEP = ' '.repeat(12), out = [];
    const PAIR = /^ +(\S.*?) {3,}(\S.*)$/, pairs = rest.map((l) => PAIR.exec(l)), flags = new Set(page.match(/^ {7}--?[\w-]+/gm)?.map((s) => s.trim()));
    const stands = new Set(rest.filter((l, i) => /^ {7}/.test(l) && (pairs[i] || /^SYNOPSIS/.test(rest[i - 1]))).flatMap((l) => (PAIR.exec(l)?.[1] || l).match(/\b[A-Z][A-Z\d]+\b/g) || [])); // words that stand for something, as FILE does
    const ends = (a, b, c) => { // the first line and the last: something at both ends, and in the middle when there is room
      const left = Math.ceil((room - wide(b)) / 2) - wide(a), right = room - wide(a) - left - wide(b) - wide(c);
      return b && left > 0 && right > 0 ? a + ' '.repeat(left) + b + ' '.repeat(right) + c : a + ' '.repeat(Math.max(1, room - wide(a) - wide(c))) + c;
    };
    function poured(s, lead, below = lead) { // as many words to a row as fit. lead is in front of the first row, and below in front of the others
      const rows = [lead];
      s.split(/ +/).forEach((word, i) => { const n = rows.length - 1; if (!i) rows[n] += word; else if (wide(rows[n]) + 1 + wide(word) <= room) rows[n] += ` ${word}`; else rows.push(below + word); });
      return rows;
    }
    const usage = (s, bold) => s.split(/([\s=[\](){}|,.]+)/).map((x, i) => (i % 2 ? x : T(bold(x, i) ? '1' : '4', x))).join('');
    const text = (s) => s.replace(/(^|[\s("'])(--?\w[\w-]*)|\b([\w.-]+)(?=\(\d\))|\b[A-Z][A-Z\d]+\b/g, (all, before, flag, other) => (flag ? (flags.has(flag) ? before + T('1', flag) : all) : other ? T('1', other) : stands.has(all) ? T('4', all) : all));
    let section = '';
    for (let i = 0; i < rest.length; i++) {
      const l = rest[i], s = l.trim();
      if (!s) { if (out.length && out[out.length - 1]) out.push(''); } else if (/^[A-Z]/.test(l)) { // a section
        section = /^[A-Z ]*[A-Z](?=$| )/.exec(l)?.[0] || l;
        out.push(...poured(l.slice(section.length + 1), l.length > section.length ? `${T('1', section)} ` : T('1', section), IN));
      } else if (section === 'SYNOPSIS') {
        const how = s.replace(/^or: +/, '');
        out.push(...poured(usage(how, (x, n) => !n || /^-/.test(x)), IN, IN + ' '.repeat(how.indexOf(' ') + 1)));
      } else if (pairs[i] && section === 'OPTIONS') {
        const [, name, what] = pairs[i], [tag, ...below] = poured(usage(name, (x) => !/^[A-Z][A-Z\d_-]*$/.test(x)), IN);
        if (!/^\S/.test(plainly(out[out.length - 1]))) out.push('');
        if (wide(tag) < DEEP.length && !below.length) out.push(...poured(text(what), tag + ' '.repeat(DEEP.length - wide(tag)), DEEP)); else out.push(tag, ...below, ...poured(text(what), DEEP));
      } else if (pairs[i]) { // a small table
        const all = [];
        while (pairs[i]) all.push(pairs[i++]);
        i--;
        const col = IN.length + 3 + Math.max(...all.map((m) => m[1].length));
        all.forEach(([, name, what]) => out.push(...poured(what, (IN + name).padEnd(col), ' '.repeat(col))));
      } else {
        const all = [s];
        while (/^ +\S/.test(rest[i + 1] || '') && !pairs[i + 1]) all.push(rest[++i].trim());
        out.push(...poured(text(all.join(' ')), IN));
      }
    }
    const name = T('4', title) + part;
    return `${ends(name, about, name)}\n\n${out.join('\n')}\n\n${ends(made, '', name)}\n`;
  }
  // which package a program is from, and its version, out of what it says to --version
  const madeBy = (name) => (core.versions.map((v) => v(name, '--version')).find(Boolean) || '').trim().split('\n')[0].replace(/^\S+ \((.*?)\)/, '$1').replace(/^\S+ (from|utility,) /, '').replace(/,? version /, ' ').replace(/(,| \(| ©).*/, '');
  async function man(io) {
    const [o, rest] = io.opts('kfwas:P:', { apropos: 'k', whatis: 'f', where: 'w', path: 'w', location: 'w', all: 'a', sections: 's', pager: 'P' }), says = (s) => io.fds.err.write(`${s}\n`), env = (name) => core.sh.vars.get(name);
    if (o.k || o.f) return io.run([o.k ? 'apropos' : 'whatis', ...rest]);
    if (!rest.length && o.w) { io.line('/usr/share/man'); return 0; }
    if (!rest.length) { says("What manual page do you want?\nFor example, try 'man man'."); return 1; }
    if (rest.length === 1 && digits(rest[0])) { says(`No manual entry for ${rest[0]}\n(Alternatively, what manual page do you want from section ${rest[0]}?)\nFor example, try 'man man'.`); return 1; }
    const tty = io.fds.out.tty && core.host.screen, [by, ...how] = (o.P || env('MANPAGER') || env('PAGER') || 'less').trim().split(/\s+/), cols = Math.max(20, +env('MANWIDTH') || (tty ? measured('all')[0] : 80));
    let code = 0, part = o.s, read1 = false;
    for (const a of rest) {
      if (digits(a)) { part = a; continue; }
      const [, name, own] = /^(.+?)(?:\.(?=\d$)|\((?=\d\)$))(\d)\)?$/.exec(a) || [, a], only = own || part;
      const all = (only ? [only] : [1, 5]).map((n) => { const path = `/usr/share/man/man${n}/${name}.${n}.gz`; return [n, path, seen(path)?.gz?.data]; }).filter((x) => x[2]);
      if (!all.length && BUILTINS[name] && !(only > 1)) { io.out(manual(name, true)); continue; }
      if (!all.length) { says(`No manual entry for ${a}${part && !o.s ? ` in section ${part}` : ''}`); code = 16; }
      for (const [n, path, page] of o.a ? all : all.slice(0, 1)) {
        if (o.w) { io.line(path); continue; }
        if (read1 && tty) { // between two pages it asks
          const s = `--Man-- next: ${name}(${n}) [ view (return) | skip (Ctrl-D) | quit (Ctrl-C) ]`, k = await once(s, { enter: 'view', '^d': 'skip', '^c': 'quit' });
          says(s);
          if (/^(\^c|q|esc)$/.test(k)) return code;
          if (k === '^d') continue;
        }
        read1 = true;
        const data = laidOut(page, cols, n > 1 ? '' : madeBy(name)), where = ` Manual page ${name.replace(/[.:?%\\]/g, '\\$&')}(${n}) ?ltline %lt?L/%L.:byte %bB?s/%s..?e (END):?pB %pB\\%..${cols < 72 ? '' : ' (press h for help or q to quit)'}`;
        if (!tty) io.out(plainly(data)); else if (by === 'less') await pager(io, [{ name: '-', data }], { env: `-ix8RmPm${where}$PM${where}$${env('LESS') || ''}`, args: how }); else await io.run([by, ...how], data);
      }
    }
    return code;
  }

  Object.assign(PROGRAMS, {
    less: [less, 'display the contents of a file in a terminal', '[OPTION]... [FILE]...', 'N:a number in front of every line|S:cut long lines off, do not fold them|i:capitals do not matter in a search|M:say more in the last line|R:show colours as colours|F:quit by itself when it all fits on the screen|X:leave the text there at the end|s:show several empty lines as one'],
    more: [more, 'display the contents of a file in a terminal', '[OPTION]... [FILE]...', 'd:say which keys there are|s:show several empty lines as one|n:the number of lines of a screen. -5 is the same| +N:start at line N| +/PATTERN:start where this is'],
    man: [man, 'an interface to the system reference manuals', '[OPTION]... [SECTION] PAGE...', 'k:search the short descriptions, as apropos does|f:only the short description, as whatis does|a:every page of that name, one after the other|w:print where the page is|s:only look in this section|P:read it in this program, not in less'],
  });
  PROGRAMS.less.whole = PROGRAMS.more.whole = true;
  return { pager };
});
