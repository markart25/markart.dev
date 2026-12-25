// demos/practice-files.js — chapters 02 and 03 for practice-shell.js: the tools for files, from ls to tar.
//
// They are written after coreutils 9.12, findutils 4.11, tar 1.35, gzip 1.15, tree 2.3, file 5.48 and Info-ZIP's zip
// and unzip: the same options, the same words when something is wrong, and the same exit code.
//
// An archive is a real one: the bytes tar, gzip and zip would write, so it can go through a pipe, be cut in pieces and put
// together again, or be copied to the other machine. Some files here only say that they are big, such as the photos and the
// programs. Those have a note with them in the archive, in a place where the real ones leave zeros.
//
// practiceShell.parts: every part gets what is inside of a new shell. This one only adds programs

(window.practiceShell.parts ||= []).push((core) => {
  const { clock, born, DAY, MACHINE, disk, root, node, program, seen, SAY, Fail, Usage, UTF, utf, bytes, strftime, dated, inC, byName, byVersion, cells, amount, get, walk, put, drop, fresh, can, sizeOf, sink, open, read, joined, base, listed, owner, group, groupsOf, idOf, rwx, grid, globRe, looked, turned, touchNode, spelt, unseen, lookUp, attempt, HINTS, breathe, Pattern, PROGRAMS, p2, MONTHS, manual } = core;
  const q = core.quoted, { curly, ifOdd } = core, fail = (code) => { throw new Fail(code); };

  /* ------------------------------------------------------------------
     What they have in common
     ------------------------------------------------------------------ */
  const help = (io) => `Try '${io.name} --help' for more information.\n`, no = (io, text, code = 1) => { throw new Usage(`${io.name}: ${text}\n${help(io)}`, code); }, stop = (io, text, code = 1) => { throw new Usage(`${io.name}: ${text}\n`, code); };
  const notHere = (io, what) => stop(io, `${what} is not in this practice shell`);
  const wide = (io) => +core.sh.vars.get('COLUMNS') || (io.tty ? core.width() : 80);
  const linksOf = (n) => (n.type === 'd' ? 2 + [...n.kids.values()].filter((k) => k.type === 'd').length : n.links), blocks = (n) => (n.type === 'd' ? 4 : n.type === '-' ? Math.ceil(sizeOf(n) / 4096) * 4 : 0); // in K, a disk gives them out by the four
  const tryTo = (what) => { try { return what(); } catch (e) { if (!(e instanceof Fail)) throw e; return e; } }; // what it gives, or what went wrong
  const timesOf = { m: (n) => n.at, a: (n) => n.read ?? n.at, c: turned, b: (n) => n.made ?? n.at };
  // one of the words an option takes, or the start of one. list: 'long verbose' are two words for the same
  function oneOf(io, v, what, list, code = 1) {
    const all = list.flatMap((l) => l.split(' ').map((w) => [w, l.split(' ')[0]])), hit = all.find(([w]) => w === v), near = hit ? [hit] : all.filter(([w]) => w.startsWith(v));
    if (near.length && near.every(([, x]) => x === near[0][1])) return near[0][1];
    return no(io, `${near.length ? 'ambiguous' : 'invalid'} argument ${curly(v)} for ${curly(what)}\nValid arguments are:\n${list.map((l) => `  - ${l.split(' ').map(curly).join(', ')}`).join('\n')}`, code);
  }
  const human = (n, by = 1024) => { // 4.0K, 1.2M, 48M: always rounded up
    let i = 0, u = 1;
    while (n / u >= by) { u *= by; i++; }
    if (!i) return String(n);
    let t = Math.ceil((n * 10) / u);
    if (t < 100) return (t / 10).toFixed(1) + (by === 1000 ? 'kMGTPEZYRQ' : 'KMGTPEZYRQ')[i - 1];
    t = Math.ceil(n / u);
    return t < by ? t + (by === 1000 ? 'kMGTPEZYRQ' : 'KMGTPEZYRQ')[i - 1] : `1.0${(by === 1000 ? 'kMGTPEZYRQ' : 'KMGTPEZYRQ')[i]}`;
  };
  const grouped = (n) => (inC('LC_NUMERIC') ? String(n) : String(n).replace(/\B(?=(\d{3})+$)/g, ','));
  // how sizes are written. spec: what -h ('human-readable'), --si or --block-size=… say. 1K divides, and K puts the letter behind it too
  function sizer(io, spec, what = '--block-size', code = 1) {
    const quote = spec[0] === "'", v = quote ? spec.slice(1) : spec, word = v && ['human-readable', 'si'].filter((w) => w.startsWith(v)), end = quote ? grouped : String;
    if (word.length === 1) return Object.assign((n) => human(n, word[0] === 'si' ? 1000 : 1024), { unit: 1, auto: true });
    const [, n, letter, b] = v.match(/^(\d*)([kKmMGTPEZYRQ]?)(iB|B|D)?$/) || [], i = letter ? ' KMGTPEZYRQ'.indexOf(letter.toUpperCase()) : 0, unit = (n || 1) * (/^[BD]$/.test(b) ? 1000 : 1024) ** i;
    if (n == null || (b && !letter) || (!n && !letter) || !unit) stop(io, /^\d+/.test(v) && !/^0*$/.test(v) ? `invalid suffix in ${what} argument ${curly(spec)}` : `invalid ${what} argument ${curly(spec)}`, code);
    const tail = n ? '' : `${letter === 'k' || (/^[BD]$/.test(b) && i === 1) ? (/^[BD]$/.test(b) ? 'k' : 'K') : letter.toUpperCase()}${b || ''}`;
    return Object.assign((x) => end(Math.ceil(x / unit)) + tail, { unit, tail });
  }
  const STAMPS = { 'full-iso': '%Y-%m-%d %H:%M:%S.%N %z', 'long-iso': '%Y-%m-%d %H:%M' };
  const fits = (patterns, name) => patterns.some((p) => p.test(name));

  /* ------------------------------------------------------------------
     Colours, by LS_COLORS or as it is on most systems
     ------------------------------------------------------------------ */
  const KINDS = { di: '01;34', ln: '01;36', or: '40;31;01', cd: '40;33;01', ex: '01;32', su: '37;41', sg: '30;43', tw: '30;42', ow: '34;42', st: '37;44' };
  const ENDS = [['01;31', '7z ace alz apk arc arj bz bz2 cab cpio crate deb dz ear egg gem gz jar lha lrz lz lz4 lzh lzma lzo pyz rar rpm rz sar t7z tar taz tbz tbz2 tgz tlz txz tz tzo tzst udeb war whl wim xz z zip zoo zst'], ['01;35', 'avif jpg jpeg mjpg mjpeg gif bmp pbm pgm ppm tga xbm xpm tif tiff png svg svgz mng pcx mov mpg mpeg m2v mkv webm webp ogm mp4 m4v mp4v vob qt nuv wmv asf rm rmvb flc avi fli flv gl dl xcf xwd yuv cgm emf ogv ogx'], ['00;36', 'aac au flac m4a mid midi mka mp3 mpc ogg ra wav oga opus spx xspf']].map(([c, l]) => [c, new Set(l.split(' '))]);
  const TREEENDS = [['01;31', 'arj bz2 deb gz lzh rpm tar taz tb2 tbz2 tbz tgz tz2 z zip zoo'], ['01;35', 'asf avi bmp flac gif jpg jpeg m2a m2v mov mp3 mpeg mpg ogg ppm rm tga tif wav wmv xbm xpm'], ['01;32', 'bat btm cmd com dll exe']].map(([c, l]) => [c, new Set(l.split(' '))]); // tree has a list of its own
  function palette(io, tree) { // gives a function: the colour of a file. to: what a link leads to, null if that isn't there
    const env = core.environ(), own = (tree && env.TREE_COLORS) || env.LS_COLORS, kinds = !tree ? { ...KINDS } : own ? {} : { di: KINDS.di, ln: KINDS.ln, or: KINDS.or, cd: KINDS.cd, ex: KINDS.ex, fi: '00', no: '00' }, ends = [];
    if (!tree && own && own.split(':').some((p) => p && !/^(\*[^=]*|[a-z]{2})=/.test(p))) { io.fds.err.write(`${io.name}: unparsable value for LS_COLORS environment variable\n`); return () => ''; }
    if (own) delete kinds.or;
    for (const p of (own || '').split(':')) { const [k, v] = p.split('='); if (v == null) continue; if (k[0] === '*') ends.unshift([k.slice(1).toLowerCase(), v]); else kinds[k] = v; }
    const by = (k, or) => (kinds[k] && !/^0*$/.test(kinds[k]) ? kinds[k] : or ? by(or) : '');
    const of = (n, name, to) => {
      if (!n) return by('mi', 'or');
      if (n.type === 'd') return n.mode & 0o002 ? by(n.mode & 0o1000 ? 'tw' : 'ow', 'di') : by(n.mode & 0o1000 ? 'st' : 'di', 'di');
      if (n.type === 'l') return !to && by('or') ? by('or') : kinds.ln === 'target' ? to ? of(to, name) : '' : by('ln');
      if (n.type === 'c') return by('cd');
      if (n.mode & 0o4000 && by('su')) return by('su');
      if (n.mode & 0o2000 && by('sg')) return by('sg');
      if (n.mode & 0o111) return by('ex', tree && 'fi');
      const low = name.toLowerCase(), hit = ends.find(([e]) => low.endsWith(e));
      return hit ? hit[1] : own ? by('fi') : (tree ? TREEENDS : ENDS).find(([, l]) => low.includes('.') && l.has(low.split('.').pop()))?.[0] || kinds.fi || '';
    };
    of.none = kinds.no; // what isn't there
    return of;
  }

  /* ------------------------------------------------------------------
     ls
     ------------------------------------------------------------------ */
  const WHEN = ['always yes force', 'never no none', 'auto tty if-tty'], SPELLS = ['literal', 'shell', 'shell-always', 'shell-escape', 'shell-escape-always', 'c', 'c-maybe', 'escape', 'locale', 'clocale'];
  const FORMS = { verbose: 'long', commas: 'commas', horizontal: 'across', vertical: 'down', 'single-column': 'one' }, KEYS = { t: 'time', S: 'size', X: 'extension', v: 'version', U: 'none', f: 'none' }, STAMP = { atime: 'a', ctime: 'c', mtime: 'm', birth: 'b' };
  const LS = { all: 'a', 'almost-all': 'A', author: 'α', 'block-size': 'β', classify: 'γ', color: 'δ', context: 'Z', dereference: 'L', 'dereference-command-line': 'H', 'dereference-command-line-symlink-to-dir': 'ε', directory: 'd', dired: 'D', escape: 'b', 'file-type': 'ζ', format: 'η', 'full-time': 'θ', 'group-directories-first': 'ι', hide: 'κ', 'hide-control-chars': 'q', 'human-readable': 'h', hyperlink: 'λ', ignore: 'I', 'ignore-backups': 'B', 'indicator-style': 'μ', inode: 'i', kibibytes: 'k', literal: 'N', 'no-group': 'G', 'numeric-uid-gid': 'n', 'quote-name': 'Q', 'quoting-style': 'ν', recursive: 'R', reverse: 'r', 'show-control-chars': 'ξ', si: 'ο', size: 's', sort: 'π', tabsize: 'T', time: 'ρ', 'time-style': 'σ', width: 'w', zero: 'τ' };
  function ls(io) {
    const [o, rest] = io.opts('aAbBcCdDfFgGhHI:iklLmnNopqQrRsStT:uUvw:xXZ1αβ:γ::δ::εζη:θικ:λ::μ:ν:ξοπ:ρ:σ:τ', LS), env = core.environ();
    const on = (v, what) => { const w = v === true ? 'always' : oneOf(io, v, what, WHEN); return w === 'always' || (w === 'auto' && io.tty); }, num = (v, what) => (/^\d+$/.test(v) ? +v : stop(io, `invalid ${what}: ${curly(v)}`, 2));
    let form = '', key = '', by = '', mark = '', dots = '', spell = env.QUOTING_STYLE || '', style = env.TIME_STYLE || '', colour = false, big = null, across = wide(io), tab = 8, sly = null, end = '\n';
    const skip = [], hide = [];
    for (const [k, v] of o.all || []) {
      if (/[lgno]/.test(k)) form = 'long'; else if (KEYS[k]) { key = KEYS[k]; if (k === 'f') dots = 'a'; }
      else if (k === '1') form = form === 'long' ? form : 'one'; else if (k === 'C') form = 'down'; else if (k === 'x') form = 'across'; else if (k === 'm') form = 'commas';
      else if (k === 'η') form = FORMS[oneOf(io, v, '--format', ['verbose long', 'commas', 'horizontal across', 'vertical', 'single-column'])];
      else if (k === 'θ') { form = 'long'; style = 'full-iso'; } else if (/[aA]/.test(k)) dots = k; else if (k === 'B') skip.push(/^[^]*~$/); else if (k === 'I') skip.push(globRe(v)); else if (k === 'κ') hide.push(globRe(v));
      else if (k === 'c') by = 'c'; else if (k === 'u') by = 'a'; else if (k === 'ρ') by = STAMP[oneOf(io, v, '--time', ['atime access use', 'ctime status', 'mtime modification', 'birth creation'])];
      else if (k === 'π') key = oneOf(io, v, '--sort', ['none', 'size', 'time', 'version', 'extension', 'name', 'width']);
      else if (k === 'F') mark = 'classify'; else if (k === 'γ') { if (on(v, '--classify')) mark = 'classify'; } else if (k === 'p') mark = 'slash'; else if (k === 'ζ') mark = 'file-type'; else if (k === 'μ') mark = oneOf(io, v, '--indicator-style', ['none', 'slash', 'file-type', 'classify']);
      else if (k === 'N') spell = 'literal'; else if (k === 'Q') spell = 'c'; else if (k === 'b') spell = 'escape'; else if (k === 'ν') spell = oneOf(io, v, '--quoting-style', SPELLS);
      else if (k === 'δ') colour = on(v, '--color'); else if (k === 'λ') on(v, '--hyperlink'); else if (k === 'σ') style = v; else if (k === 'w') across = num(v, 'line width'); else if (k === 'T') tab = num(v, 'tab size');
      else if (k === 'h') big = sizer(io, 'human-readable'); else if (k === 'ο') big = sizer(io, 'si'); else if (k === 'β') big = sizer(io, v, '--block-size', 2);
      else if (k === 'q') sly = true; else if (k === 'ξ') sly = false;
      else if (k === 'τ') { end = '\0'; if (form !== 'long') form = 'one'; spell = 'literal'; colour = false; sly = false; }
    }
    form ||= io.tty ? 'down' : 'one';
    key ||= by && form !== 'long' ? 'time' : 'name';
    by ||= 'm';
    if (!SPELLS.includes(spell)) spell = io.tty ? 'shell-escape' : 'literal';
    if (io.tty) sly ??= true;
    const long = form === 'long', now = clock(), ink = colour ? palette(io) : null, collate = inC('LC_COLLATE') ? (a, b) => (a < b ? -1 : +(a > b)) : byName, big1 = big || String, big2 = big || ((n) => String(Math.ceil(n / 1024)));
    const aligned = spell === 'shell-escape' || spell === 'shell' || spell === 'c-maybe', written = (s, more = '') => { const t = spelt(spell, s, spell === 'escape' ? more || ' ' : more); return sly !== false && /^(literal|shell|shell-always)$/.test(spell) ? [...t].map((c) => ((sly ? unseen(c) : c === '\n') ? '?' : c)).join('') : t; }; // sly: true for ? instead of what can't be seen, null for only a newline
    let stamp = null;
    if (long && o.D) notHere(io, '-D');
    if (long) { // -l shows a time
      const s = style.startsWith('posix-') && inC('LC_TIME') ? 'locale' : style.replace(/^posix-/, ''), old = (t) => now - t > 15778476e3 || t > now;
      if (s[0] === '+') { const f = s.slice(1).split('\n'); if (f.length > 2) stop(io, `invalid time style format ${curly(s.slice(1))}`, 2); stamp = (t) => strftime(old(t) ? f[0] : f[1] ?? f[0], t); }
      else if (!s || s === 'locale') stamp = (t) => { const d = new Date(t); return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${old(t) ? ` ${d.getFullYear()}` : `${p2(d.getHours())}:${p2(d.getMinutes())}`}`; };
      else if (s === 'iso') stamp = (t) => strftime(old(t) ? '%Y-%m-%d ' : '%m-%d %H:%M', t);
      else if (STAMPS[s]) stamp = (t) => strftime(STAMPS[s], t);
      else no(io, `${['full-iso', 'long-iso', 'iso', 'locale'].filter((w) => w.startsWith(s)).length > 1 ? 'ambiguous' : 'invalid'} argument ${curly(style)} for ${curly('time style')}\nValid arguments are:\n  - [posix-]full-iso\n  - [posix-]long-iso\n  - [posix-]iso\n  - [posix-]locale\n  - +FORMAT (e.g., +%H:%M) for a 'date'-style format`, 2);
    }
    const needs = long || o.s || o.i || /^(time|size)$/.test(key) || o.R || colour || mark || o.ι;
    // what is shown of a file. path: where it is, top: it was asked for by its name
    const entry = (name, n, path, top) => {
      const e = { name, n, was: n };
      if (n.type === 'l' && (o.L || (top && o.H))) {
        const to = tryTo(() => get(path));
        if (!(to instanceof Error)) e.n = to; else if (needs || top) { io.err(`cannot access ${q(path)}: ${to.message}`); io.code = top || worst > 1 ? 2 : 1; worst = io.code; if (top) return null; e.lost = true; }
      }
      if (e.n.type === 'l' && (long || colour)) { const to = tryTo(() => get(path)); e.to = to instanceof Error ? null : to; }
      e.dir = (e.n.type === 'd' || (o.ι && e.n.type === 'l' && tryTo(() => get(path))?.type === 'd'));
      return e;
    };
    let worst = 0;
    const SORT = { name: (a, b) => collate(a.name, b.name), size: (a, b) => sizeOf(b.n) - sizeOf(a.n), time: (a, b) => timesOf[by](b.n) - timesOf[by](a.n), version: (a, b) => byVersion(a.name, b.name) || (a.name < b.name ? -1 : +(a.name > b.name)), extension: (a, b) => { const x = (s) => (s.includes('.') ? s.slice(s.lastIndexOf('.')) : ''); return collate(x(a.name), x(b.name)); }, width: (a, b) => cells(written(a.name)) - cells(written(b.name)) };
    const order = (list) => { if (key !== 'none') list.sort((a, b) => ((SORT[key](a, b) || SORT.name(a, b)) * (o.r ? -1 : 1))); if (o.ι) list.sort((a, b) => b.dir - a.dir); return list; };
    const tail = (n) => (!mark || mark === 'none' ? '' : n.type === 'd' ? '/' : mark === 'slash' ? '' : n.type === 'l' ? '@' : mark === 'classify' && n.type === '-' && n.mode & 0o111 ? '*' : '');
    let first = true; // the first colour of all comes after a reset
    const inked = (code, text) => { if (!code) return text; const s = `${first ? '\x1b[0m' : ''}\x1b[${code}m${text}\x1b[0m`; first = false; return s; };
    const show = (list, total, also = []) => { // also: what is as wide as these, but not shown
      if (total && (long || o.s)) io.out(`total ${big2(list.reduce((s, e) => s + (e.lost ? 0 : blocks(e.n)), 0) * 1024)}${end}`);
      const pad = aligned && (long || ((form === 'down' || form === 'across') && across)) && [...list, ...also].some((e) => written(e.name) !== e.name && /^['"$]/.test(written(e.name)));
      const both = [...list, ...also], inos = both.map((e) => (e.lost ? '?' : String(e.n.ino))), room = both.map((e) => (e.lost ? '?' : big2(blocks(e.n) * 1024))), most = (l) => Math.max(0, ...l.map((s) => s.length)), wi = form === 'commas' ? 0 : most(inos), ws = form === 'commas' ? 0 : most(room);
      const front = (i) => (o.i ? `${inos[i].padStart(wi)} ` : '') + (o.s ? `${room[i].padStart(ws)} ` : ''), named = (e) => { const t = written(e.name); return (pad && t === e.name ? ' ' : '') + t; };
      const drawn = (e) => { const t = written(e.name); return (pad && t === e.name ? ' ' : '') + (colour && !e.lost ? inked(ink(e.n, e.name, e.to), t) : t); };
      if (long) {
        const some = (what) => both.map((e) => (e.lost ? '?' : what(e.n))), dev = both.map((e) => (e.n.type === 'c' && !e.lost ? e.n.dev.split(', ') : null)), w1 = most(dev.map((d) => d?.[0] || '')), w2 = most(dev.map((d) => d?.[1] || ''));
        const links = some((n) => String(linksOf(n))), who = some((n) => (o.n ? String(n.uid) : owner(n.uid))), gr = some((n) => (o.n ? String(n.gid) : group(n.gid))), size = both.map((e, i) => (e.lost ? '?' : dev[i] ? `${dev[i][0].padStart(w1)}, ${dev[i][1].padStart(w2)}` : big1(sizeOf(e.n)))), at = some((n) => stamp(timesOf[by](n)));
        const [wl, wo, wg, wz] = [links, who, gr, size].map(most), wt = Math.max(most(at), stamp(0).length);
        list.forEach((e, i) => io.out(`${front(i)}${e.lost ? `${e.was.type}?????????` : rwx(e.n)} ${links[i].padStart(wl)} ${o.g ? '' : `${who[i].padEnd(wo)} `}${o.o || o.G ? '' : `${gr[i].padEnd(wg)} `}${o.α ? `${who[i].padEnd(wo)} ` : ''}${o.Z ? '? ' : ''}${size[i].padStart(wz)} ${e.lost ? '?'.padStart(wt) : at[i]} ${drawn(e)}${e.lost ? '' : e.n.type === 'l' ? ` -> ${((t) => (colour ? inked(ink(e.to, e.n.to), t) : t))(written(e.n.to))}${e.to ? tail(e.to) : ''}` : tail(e.n)}${end}`));
        return;
      }
      list.forEach((e, i) => { e.i = i; });
      const text = (e) => front(e.i) + (o.Z ? '? ' : '') + drawn(e) + (e.lost ? '' : tail(e.n)), len = (e) => front(e.i).length + (o.Z ? 2 : 0) + (/\p{Cc}/u.test(named(e)) ? 0 : cells(named(e))) + (e.lost ? 0 : tail(e.n).length);
      if (form === 'one') { list.forEach((e) => io.out(text(e) + end)); return; }
      if (form !== 'commas' && across) { io.out(grid(list, across, text, len, form === 'across', io.tty ? 0 : tab)); return; }
      let at = 0;
      list.forEach((e, i) => { const n = across ? len(e) : 0; if (i) { const on1 = !across || at + n + 2 < across; io.out((form === 'commas' ? ',' : ' ') + (on1 ? ' ' : end)); at = on1 ? at + 2 : 0; } io.out(text(e)); at += n; });
      if (list.length) io.out(end);
    };
    const files = [], dirs = [];
    for (const f of rest.length ? rest : ['.']) {
      const lone = o.L || o.H || f.endsWith('/'), soft = !(long || o.d || mark === 'classify') || o.ε, n = tryTo(() => { const x = get(f, lone); if (lone || x.type !== 'l' || !soft) return x; const to = tryTo(() => get(f)); return to instanceof Error || to.type !== 'd' ? x : to; });
      if (n instanceof Error) { io.err(`cannot access ${q(f)}: ${n.message}`); io.code = worst = 2; continue; }
      const e = entry(f, n, f, true);
      if (e) (e.n.type === 'd' && !o.d ? dirs : files).push(e);
    }
    if (files.length) show(order(files), false, dirs);
    let none = !files.length;
    const many = rest.length > 1 || o.R;
    const list = ({ name: path, n }, top) => {
      if (!can(n, 4)) { io.err(`cannot open directory ${q(path)}: ${SAY.EACCES}`); io.code = worst = top ? 2 : worst || 1; return; }
      looked(n);
      if (many) { if (!none) io.out(end); io.out(`${written(path, ':')}:${end}`); }
      none = false;
      const seen1 = (k) => (dots === 'a' || (dots === 'A' ? true : k[0] !== '.' && !fits(hide, k))) && !fits(skip, k), shut = !can(n, 1), all = [];
      if (dots === 'a') for (const k of ['.', '..']) if (!fits(skip, k)) { const x = tryTo(() => get(joined(path, k))); all.push({ name: k, n: x instanceof Error ? n : x, was: n, dir: true }); }
      const kids = [...n.kids].filter(([k]) => seen1(k)).map(([k, x]) => { if (shut && needs) { io.err(`cannot access ${q(path === '.' ? k : joined(path, k))}: ${SAY.EACCES}`); io.code = worst ||= 1; return { name: k, n: x, was: x, lost: true, dir: x.type === 'd' }; } return entry(k, x, path === '.' ? k : joined(path, k)); });
      show(order([...all, ...kids]), true);
      if (o.R) order(kids.filter((e) => e.n.type === 'd' && (e.was.type === 'd' || o.L))).forEach((e) => list({ name: joined(path, e.name), n: e.n }));
    };
    order(dirs).forEach((e) => list(e, true));
    return worst;
  }

  /* ------------------------------------------------------------------
     touch, mkdir and rmdir
     ------------------------------------------------------------------ */
  function touch(io) {
    const [o, rest] = io.opts('acd:fhmr:t:τ:', { 'no-create': 'c', date: 'd', 'no-dereference': 'h', reference: 'r', time: 'τ' }), sh = core.sh, invalid = (s) => stop(io, `invalid date format ${curly(s)}`);
    let a = o.a, m = o.m, set = null; // set: the times it is given, without that it's now
    for (const [k, v] of o.all || []) if (k === 'τ') { if (oneOf(io, v, '--time', ['atime access use', 'mtime modify']) === 'atime') a = true; else m = true; }
    if (!a && !m) a = m = true;
    if (o.t != null) { // [[CC]YY]MMDDhhmm[.ss]
      const [, cc, yy, mo, d, h, mi, s = 0] = o.t.match(/^(?:(\d\d)?(\d\d))?(\d\d)(\d\d)(\d\d)(\d\d)(?:\.(\d\d))?$/) || invalid(o.t), y = !yy ? new Date(clock()).getFullYear() : cc ? +(cc + yy) : (yy > 68 ? 1900 : 2000) + +yy;
      const t = dated(`${String(y).padStart(4, '0')}-${mo}-${d} ${h}:${mi}:${s > 59 ? 59 : p2(s)}`);
      if (Number.isNaN(t) || s > 60) invalid(o.t);
      set = { a: t + (s > 59 ? 1000 : 0), m: t + (s > 59 ? 1000 : 0) };
      if (o.d != null || o.r != null) no(io, 'cannot specify times from more than one source');
    }
    if (o.r != null) { const n = tryTo(() => get(o.r, !o.h)); if (n instanceof Error) stop(io, `failed to get attributes of ${q(o.r)}: ${n.message}`); set = { a: timesOf.a(n), m: n.at }; }
    if (o.d != null) { const at = (from) => { const t = dated(o.d, false, from); return Number.isNaN(t) ? invalid(o.d) : Math.min(Math.max(t, -2147483648e3), 15032385535e3); }; set = { a: at(set?.a), m: at(set?.m) }; } // what the disk can keep: 1901 to 2446
    io.need(rest, 1, 'missing file operand');
    for (const f of rest.filter((x) => x !== '-')) {
      const w = tryTo(() => walk(f, !o.h));
      if (w instanceof Error || (!w.node && f.endsWith('/'))) { if (!o.c || w.code !== 'ENOENT') io.err(f.endsWith('/') || o.c || o.h ? `setting times of ${q(f)}: ${w.message || SAY.ENOENT}` : `cannot touch ${q(f)}: ${w.message}`); continue; }
      if (!w.node && (o.c || o.h)) { if (o.h && !o.c) io.err(`setting times of ${q(f)}: ${SAY.ENOENT}`); continue; }
      const made = w.node || attempt(io, `cannot touch ${q(f)}`, () => put(w.dir, w.name, fresh('-', { data: '' }, 0o666)));
      if (!made) continue;
      const mine = !sh.uid || made.uid === sh.uid;
      if (!mine && (set || !can(made, 2))) { io.err(`${can(made, 2) || o.c || o.h ? 'setting times of' : 'cannot touch'} ${q(f)}: ${set && (can(made, 2) || o.c || o.h) ? SAY.EPERM : SAY.EACCES}`); continue; }
      made.made ??= made.at;
      made.read ??= made.at;
      if (a) made.read = set ? set.a : clock();
      if (m) made.at = set ? set.m : clock();
      made.set = set && m ? made.at : made.set;
      made.turned = clock();
    }
  }
  function mkdir(io) {
    const [o, rest] = io.opts('m:pvZα::', { mode: 'm', parents: 'p', verbose: 'v', context: 'α' }), sh = core.sh;
    io.need(rest);
    const mode = o.m == null ? null : modes(o.m);
    if (o.m != null && !mode) stop(io, `invalid mode ${curly(o.m)}`);
    for (const f of rest) {
      let at = f; // which one it is about, when it goes wrong
      const one = (path, last) => {
        at = last ? f : path;
        const w = walk(path, o.p || /\/$/.test(path));
        if (!w.node && seen(bare(path), false)) fail('EEXIST');
        if (w.node) { if (!o.p || (last && w.node.type !== 'd')) fail('EEXIST'); if (w.node.type !== 'd') fail('ENOTDIR'); return; }
        const n = put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777));
        if (mode && last) n.mode = turn(0o777, true, sh.umask, mode) | (n.mode & 0o2000);
        if (o.v) io.line(`${io.name}: created directory ${q(path)}`);
      };
      const e = tryTo(() => { if (!o.p || !f) { one(f, true); return; } const parts = f.replace(/\/+$/, '').split('/'); parts.forEach((p, i) => { if (p) one(parts.slice(0, i + 1).join('/'), i === parts.length - 1); }); });
      if (e instanceof Error) io.err(`cannot create directory ${curly(at)}: ${e.message}`);
    }
  }
  function rmdir(io) {
    const [o, rest] = io.opts('pvα', { parents: 'p', verbose: 'v', path: 'p', 'ignore-fail-on-non-empty': 'α' });
    io.need(rest);
    const gone = (path) => { // null if it's gone
      if (o.v) io.line(`rmdir: removing directory, ${q(path)}`);
      const e = tryTo(() => {
        if (/(^|\/)\.\/*$/.test(path)) { get(path); fail('EINVAL'); }
        if (path.endsWith('/') && walk(path.replace(/\/+$/, '') || '/', false).node?.type === 'l' && seen(path)?.type === 'd') throw Object.assign(new Fail('ENOTDIR'), { message: 'Symbolic link not followed' });
        const w = walk(path.replace(/(.)\/+$/, '$1'), false);
        if (!w.node) fail('ENOENT');
        if (w.node === disk) fail('EBUSY');
        if (w.node.type !== 'd') fail('ENOTDIR');
        if (!can(w.dir, 3)) fail('EACCES');
        if (w.node.kids.size || /(^|\/)\.\.\/*$/.test(path)) fail('ENOTEMPTY');
        drop(w.dir, w.name);
      });
      return e instanceof Error ? e : null;
    };
    const fine = (e) => o.α && e.code === 'ENOTEMPTY';
    for (const f of rest) {
      const e = gone(f);
      if (e) { if (!fine(e)) io.err(`failed to remove ${q(f)}: ${e.message}`); continue; }
      for (let up = f.replace(/\/+$/, ''); o.p && up.includes('/');) {
        up = up.slice(0, up.lastIndexOf('/')).replace(/(.)\/+$/, '$1') || '/';
        const e2 = gone(up);
        if (e2) { if (!fine(e2)) io.err(`failed to remove ${e2.code === 'ENOTDIR' ? '' : 'directory '}${q(up)}: ${e2.message}`); break; }
      }
    }
  }

  /* ------------------------------------------------------------------
     date
     ------------------------------------------------------------------ */
  async function date(io) {
    const [o, rest] = io.opts('d:r:uRs:f:I::αβγ:', { date: 'd', debug: 'α', file: 'f', 'iso-8601': 'I', reference: 'r', resolution: 'β', 'rfc-822': 'R', 'rfc-2822': 'R', 'rfc-email': 'R', 'rfc-3339': 'γ', set: 's', uct: 'u', utc: 'u', universal: 'u' }), given = o.all || [], tell = o.α ? (l) => io.fds.err.write(`date: ${l}\n`) : undefined;
    const all = given.map(([k, v]) => (k === 'R' ? '%a, %d %b %Y %H:%M:%S %z' : k === 'I' ? { date: '%Y-%m-%d', hours: '%Y-%m-%dT%H%:z', minutes: '%Y-%m-%dT%H:%M%:z', seconds: '%Y-%m-%dT%H:%M:%S%:z', ns: '%Y-%m-%dT%H:%M:%S,%N%:z' }[v === true ? 'date' : oneOf(io, v, '--iso-8601', ['hours', 'minutes', 'date', 'seconds', 'ns'])] : k === 'γ' ? { date: '%Y-%m-%d', seconds: '%Y-%m-%d %H:%M:%S%:z', ns: '%Y-%m-%d %H:%M:%S.%N%:z' }[oneOf(io, v, '--rfc-3339', ['date', 'seconds', 'ns'])] : null)).filter(Boolean), many = 'multiple output formats specified';
    const from = ['d', 'f', 'r', 'β'].filter((k) => o[k] != null).length;
    if (from > 1) no(io, 'the options to specify dates for printing are mutually exclusive');
    if (from && o.s != null) no(io, 'the options to print and set the time may not be used together');
    if (tell && given.filter(([k]) => k === 'd').length > 1) tell('only using last of multiple -d options');
    if (rest.length > 1) no(io, `extra operand ${curly(rest[1])}`);
    let f = all.pop(), set = o.s;
    if (rest[0]?.[0] === '+') { if (f != null) stop(io, many); f = rest[0].slice(1); } else if (rest.length) {
      if (from || o.s != null) no(io, `the argument ${curly(rest[0])} lacks a leading '+';\nwhen using an option to specify date(s), any non-option\nargument must be a format string beginning with '+'`);
      [set] = rest;
    }
    const how = f ?? (o.β ? '%s.%N' : inC('LC_TIME') ? '%a %b %e %H:%M:%S %Z %Y' : '%a %e %b %H:%M:%S %Z %Y'), invalid = (t) => `invalid date ${curly(t)}`, say = (t) => { if (tell) tell(`output format: ${curly(how)}`); io.line(strftime(how, t, o.u)); };
    if (o.f != null) {
      let text;
      try { text = o.f === '-' ? await io.stdin() : read(o.f); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${ifOdd(o.f)}: ${e.message}`); }
      for (const l of text.replace(/\n$/, '').split('\n')) { const t = text ? dated(l, o.u, undefined, tell) : null; if (Number.isNaN(t)) io.err(invalid(l)); else if (t != null) say(t); }
      return io.code;
    }
    if (o.β) { if (f == null) io.line('0.000000001'); else say(0); return 0; }
    if (o.r != null) { let n; try { n = get(o.r); } catch (e) { if (!(e instanceof Fail)) throw e; stop(io, `${ifOdd(o.r)}: ${e.message}`); } say(n.at); return 0; }
    if (set == null && o.d == null) { say(clock()); return 0; }
    const [, mo, d, h, mi, y, sec = '00'] = (o.s == null && set != null && /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d|\d{4})?(?:\.(\d\d))?$/.exec(set)) || [], t = o.s ?? o.d ?? (mo && `${y ? (y.length < 3 ? (y < 69 ? '20' : '19') : '') + y : strftime('%Y', clock(), o.u)}-${mo}-${d} ${h}:${mi}:${sec}`), real = t == null ? NaN : dated(t, o.u, undefined, tell);
    if (Number.isNaN(real)) stop(io, invalid(o.s ?? o.d ?? set));
    if (set != null) io.err(`cannot set date: ${SAY.EPERM}`); // the clock here is yours, and stays as it is
    say(real);
    return io.code;
  }

  /* ------------------------------------------------------------------
     chmod, chown and chgrp
     ------------------------------------------------------------------ */
  // a mode in steps: 644, u+x, go=r, a-w,u=rwx, g=u. null if it isn't one. said: which bits it names. For a directory the
  // setuid and setgid bits only change when they are named, so chmod 755 leaves the 2 of 2775 alone
  function modes(text) {
    if (/^[0-7]+$/.test(text)) { const value = parseInt(text, 8); return value > 0o7777 ? null : [{ op: '=', who: 0o7777, value, said: text.length < 5 ? (value & 0o7000) | 0o777 : 0o7777 }]; }
    const list = [];
    for (const part of text.split(',')) {
      const m = part.match(/^(?:([ugoa]*)((?:[-+=](?:[ugo]|[rwxXst]*))+)|([-+=])([0-7]+))$/);
      if (!m || (m[4] && parseInt(m[4], 8) > 0o7777)) return null;
      if (m[4]) { list.push({ op: m[3], who: 0o7777, value: parseInt(m[4], 8), said: 0o7777 }); continue; }
      const who = [...m[1]].reduce((b, c) => b | { u: 0o4700, g: 0o2070, o: 0o1007, a: 0o7777 }[c], 0);
      for (const [, op, bits] of m[2].matchAll(/([-+=])([ugorwxXst]*)/g)) {
        const copy = /^[ugo]$/.test(bits), value = copy ? { u: 0o700, g: 0o070, o: 0o007 }[bits] : [...bits].reduce((b, c) => b | { r: 0o444, w: 0o222, x: 0o111, X: 0, s: 0o6000, t: 0o1000 }[c], 0);
        list.push({ op, who, value, copy, some: bits.includes('X'), said: who ? who & value : value });
      }
    }
    return list;
  }
  function turn(mode, dir, umask, list) {
    for (const { op, who, value, copy, some, said } of list) {
      const keep = (dir ? 0o6000 : 0) & ~said, had = value & mode;
      let v = copy ? (had & 0o444 && 0o444) | (had & 0o222 && 0o222) | (had & 0o111 && 0o111) : some && (dir || mode & 0o111) ? value | 0o111 : value;
      v &= (who || ~umask) & ~keep;
      mode = op === '+' ? mode | v : op === '-' ? mode & ~v : (mode & ((who && ~who) | keep)) | v;
    }
    return mode & 0o7777;
  }
  const bits = (mode, dir) => `${mode.toString(8).padStart(4, '0')} (${rwx({ type: '', mode })})`;
  // every file that chmod and chown come past, with -R what is in it too. follow: 'H' goes into a link that was named, 'L' into all. late: a directory comes after what is in it
  function past(io, f, { deep, follow, late, quiet, root: safe }, call) {
    const bad = (text) => { if (quiet) io.code = 1; else io.err(text); };
    const go = (path, link1, ways, top) => {
      let n = link1, lost = false;
      if (n.type === 'l' && (follow === 'L' || (top && follow === 'H'))) { const to = tryTo(() => get(path)); if (to instanceof Error) lost = true; else n = to; }
      if (deep && safe && n === disk) { io.err(`it is dangerous to operate recursively on ${q(path)}${path === '/' ? '' : " (same as '/')"}`); io.err('use --no-preserve-root to override this failsafe'); return; }
      if (!late || !deep || n.type !== 'd') call(path, n, { lost, was: link1 });
      if (!deep || n.type !== 'd' || ways.includes(n)) return;
      if (!can(n, 4)) { bad(`cannot read directory ${q(path)}: ${SAY.EACCES}`); if (late) call(path, n, { shut: true }); return; }
      for (const [k, x] of [...n.kids]) if (can(n, 1)) go(joined(path, k), x, [...ways, n]); else { bad(`cannot access ${q(joined(path, k))}: ${SAY.EACCES}`); call(joined(path, k), x, { shut: true }); }
      if (late) call(path, n, { was: link1 });
    };
    const n = tryTo(() => get(f, f.endsWith('/')));
    if (n instanceof Error) { bad(`cannot access ${q(f)}: ${n.message}`); call(f, null, { shut: true }); return; }
    go(f, n, [], true);
  }
  function chmod(io, args) {
    const sly = [], sh = core.sh; // sly: chmod -w f, a mode that looks like an option
    for (let i = 0; i < args.length && args[i] !== '--'; i++) if (args[i] === '--reference') i++; else if (/^-[rwxXstugoa,+=0-7]/.test(args[i])) sly.push(...args.splice(i--, 1));
    const [o, rest] = io.opts('RcfvhHLPα:βγδ', { changes: 'c', silent: 'f', quiet: 'f', verbose: 'v', dereference: 'δ', 'no-dereference': 'h', recursive: 'R', reference: 'α', 'preserve-root': 'β', 'no-preserve-root': 'γ' }), last = (keys) => (o.all || []).filter(([k]) => keys.includes(k)).pop()?.[0], loud = last('cv');
    if (sly.length && o.α != null) no(io, 'cannot combine mode and --reference options');
    const text = sly.length ? sly.join(',') : o.α == null ? rest.shift() : null;
    if (!rest.length) no(io, sly.length || text == null ? 'missing operand' : `missing operand after ${curly(text)}`);
    let list;
    if (o.α != null) { const n = tryTo(() => get(o.α)); if (n instanceof Error) stop(io, `failed to get attributes of ${q(o.α)}: ${n.message}`); list = [{ op: '=', who: 0o7777, value: n.mode, said: 0o7777 }]; } else list = modes(text) || no(io, `invalid mode: ${curly(text)}`);
    const flat = last('hδ') === 'h';
    for (const f of rest) past(io, f, { deep: o.R, follow: o.R ? last('HLP') || 'H' : flat ? '' : 'L', quiet: o.f, root: last('βγ') === 'β' }, (path, n, { lost, shut }) => {
      if (lost) { if (o.f) io.code = 1; else io.err(`cannot operate on dangling symlink ${q(path)}`); }
      if (lost || shut) { if (loud === 'v') io.line(`${q(path)} could not be accessed`); return; }
      if (n.type === 'l') { if (loud === 'v') io.line(`neither symbolic link ${q(path)} nor referent has been changed`); return; }
      const was = n.mode, mode = turn(was, n.type === 'd', sh.umask, list), fine = !sh.uid || n.uid === sh.uid;
      if (fine) { n.mode = mode; n.turned = clock(); } else if (o.f) io.code = 1; else io.err(`changing permissions of ${q(path)}: ${SAY.EPERM}`);
      if (!fine) { if (loud === 'v') io.line(`failed to change mode of ${q(path)} from ${bits(was)} to ${bits(mode)}`); } else if (was !== mode ? loud : loud === 'v') io.line(`mode of ${q(path)} ${was === mode ? 'retained as' : `changed from ${bits(was)} to`} ${bits(mode)}`);
      if (fine && sly.length) { const naive = turn(was, n.type === 'd', 0, list); if (mode & ~naive) io.err(`${ifOdd(path)}: new permissions are ${rwx({ type: '', mode })}, not ${rwx({ type: '', mode: naive })}`); }
    });
  }
  const account = (name) => (seen('/etc/passwd')?.data || '').split('\n').map((l) => l.split(':')).find((l) => l[0] === name); // [name, x, uid, gid, …]
  // mark, mark:developers, :1001, and mark: with the group that goes with that name. Or what is wrong with it
  function whose(text) {
    const at = text.indexOf(':'), num = (s) => (/^\+?\d+$/.test(s) && +s < 2 ** 32 - 1 ? +s : null), u = at < 0 ? text : text.slice(0, at), g = at < 0 ? '' : text.slice(at + 1), out = { who: '', gr: '' };
    if (u) {
      const a = account(u);
      if (!a && at >= 0 && !g) return 'invalid spec';
      out.uid = a ? +a[2] : num(u);
      if (out.uid == null) return 'invalid user';
      out.who = a ? u : String(out.uid);
      if (a && at >= 0 && !g) { out.gid = +a[3]; out.gr = group(out.gid); }
    }
    if (g) { const id = /^\+/.test(g) ? num(g) : idOf('group', g); if (id == null || Number.isNaN(id)) return 'invalid group'; out.gid = id; out.gr = /^\+?\d+$/.test(g) ? String(id) : g; }
    if (!out.who && out.gr && !/^\d+$/.test(out.gr)) out.any = true;
    return out;
  }
  function chown(io) {
    const only = io.name === 'chgrp', [o, rest] = io.opts('RcfvhHLPα:βγδε:', { changes: 'c', silent: 'f', quiet: 'f', verbose: 'v', dereference: 'δ', 'no-dereference': 'h', from: 'ε', recursive: 'R', reference: 'α', 'preserve-root': 'β', 'no-preserve-root': 'γ' }), last = (keys) => (o.all || []).filter(([k]) => keys.includes(k)).pop()?.[0], loud = last('cv'), sh = core.sh;
    const text = o.α == null ? rest.shift() : null, links = last('HLP') || 'P', deref = last('hδ');
    if (!rest.length) no(io, text == null ? 'missing operand' : `missing operand after ${curly(text)}`);
    if (o.R && links === 'P' && deref === 'δ') stop(io, '-R --dereference requires either -H or -L');
    const spec = (s) => { // an old way to write it is mark.mark
      let to = only && s === text ? (s ? whose(`:${s}`) : {}) : whose(s);
      if (typeof to === 'string' && !s.includes(':') && s.includes('.')) { const dot = whose(s.replace('.', ':')); if (typeof dot !== 'string') { io.fds.err.write(`${io.name}: warning: '.' should be ':': ${curly(s)}\n`); to = dot; } }
      return typeof to === 'string' ? stop(io, `${to}: ${curly(s)}`) : to;
    };
    let to;
    if (o.α != null) { const n = tryTo(() => get(o.α)); if (n instanceof Error) stop(io, `failed to get attributes of ${q(o.α)}: ${n.message}`); to = { uid: only ? undefined : n.uid, gid: n.gid, who: only ? '' : owner(n.uid), gr: group(n.gid) }; } else to = spec(text);
    if (only) to.any = false;
    const from = o.ε == null ? {} : spec(o.ε), { uid, gid } = to, named = uid != null || to.any, pair = (u, g) => [named ? u : null, gid != null ? g : null].filter((x) => x != null).join(':'), kind = named ? 'ownership' : gid != null ? 'group' : 'ownership';
    for (const f of rest) past(io, f, { deep: o.R, follow: o.R ? (links === 'P' ? '' : links) : deref === 'h' ? '' : 'L', late: true, quiet: o.f, root: last('βγ') === 'β' }, (path, link1, { lost, shut }) => {
      let n = link1;
      if (n?.type === 'l' && !lost && o.R && links !== 'P' && deref !== 'h') { const x = tryTo(() => get(path)); if (x instanceof Error) lost = true; else n = x; }
      if (lost) { if (o.f) io.code = 1; else io.err(`cannot dereference ${q(path)}: ${SAY.ENOENT}`); }
      if (lost || shut) { if (loud === 'v') io.line(`failed to change ${kind} of ${q(path)}${pair(to.who, to.gr) ? ` ${lost ? `from ${pair(owner(n.uid), group(n.gid))} ` : ''}to ${pair(to.who, to.gr)}` : ''}`); return; }
      const old = pair(owner(n.uid), group(n.gid)), mine = (from.uid == null || from.uid === n.uid) && (from.gid == null || from.gid === n.gid), new1 = mine && ((uid != null && uid !== n.uid) || (gid != null && gid !== n.gid)), fine = !mine || !sh.uid || (n.uid === sh.uid && (uid == null || uid === n.uid) && (gid == null || gid === n.gid || groupsOf(sh.uid).includes(gid)));
      if (!fine) { if (o.f) io.code = 1; else io.err(`changing ${uid != null ? 'ownership' : 'group'} of ${q(path)}: ${SAY.EPERM}`); if (loud === 'v') io.line(`failed to change ${kind} of ${q(path)}${old ? ` from ${old} to ${pair(to.who, to.gr)}` : ''}`); return; }
      if (mine) { if (uid != null) n.uid = uid; if (gid != null) n.gid = gid; if (n.type === '-') n.mode &= n.mode & 0o10 ? ~0o6000 : ~0o4000; n.turned = clock(); } // with another owner it no longer runs as the old one
      if (new1 ? loud : loud === 'v') io.line(new1 ? `changed ${kind} of ${q(path)} from ${old} to ${pair(to.who, to.gr)}` : `${kind} of ${q(path)} retained${old ? ` as ${old}` : ''}`);
    });
  }

  /* ------------------------------------------------------------------
     Paths, and the disks there are
     ------------------------------------------------------------------ */
  // the path without symlinks, . and .. in it. how: 'e' when all of it has to be there, 'f' when the last part may be missing, 'm' when
  // anything may. plain: symlinks stay as they are
  function canonical(path, how = 'f', plain = false) {
    if (!path) fail('ENOENT');
    const cwd = core.sh.cwd.split('/').filter(Boolean), end = /\/\.?$/.test(path), way = [];
    let left = [...(path[0] === '/' ? [] : cwd), ...path.split('/').filter((p) => p && p !== '.')], at = disk, hops = 0;
    while (left.length) {
      const p = left.shift();
      if (p === '..') { way.pop(); at = way.reduce((n, k) => n?.kids?.get(k), disk); continue; }
      if (at && at.type !== 'd') { if (how !== 'm') fail('ENOTDIR'); at = null; }
      if (at && !can(at, 1)) { if (how !== 'm') fail('EACCES'); at = null; }
      const n = at?.kids.get(p);
      if (!n && (how === 'e' || (how === 'f' && left.length))) fail('ENOENT');
      if (n?.type === 'l' && !plain) {
        if (++hops > 40) fail('ELOOP');
        if (n.to[0] === '/') { way.length = 0; at = disk; }
        left = [...n.to.split('/').filter((x) => x && x !== '.'), ...left];
        continue;
      }
      way.push(p);
      at = n || null;
    }
    if (end && at && at.type !== 'd' && how !== 'm') fail('ENOTDIR');
    return `/${way.join('/')}`;
  }
  const relate = (to, from) => { // from a directory to a path, both canonical: ../sub/x
    const a = from.split('/').filter(Boolean), b = to.split('/').filter(Boolean);
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return [...a.slice(i).map(() => '..'), ...b.slice(i)].join('/') || '.';
  };
  // /tmp is in the memory, as on most systems now, and so are these. What goes from one to another is copied, and a hard link can't be made
  const DISKS = { dev: ['devtmpfs', 'devtmpfs'], proc: ['proc', 'proc'], run: ['tmpfs', 'run'], sys: ['sysfs', 'sysfs'], tmp: ['tmpfs', 'tmpfs'] };
  const diskOf = (w) => (DISKS[w.way[0]?.[0]] ? w.way[0][0] : '');
  Object.assign(SAY, { EXDEV: 'Invalid cross-device link', EROFS: 'Read-only file system', ENOTSUP: 'Operation not supported' });
  const bare = (path) => path.replace(/(.)\/+$/, '$1'), lastOf = (path) => bare(path).split('/').pop() || bare(path), beside = (path, name) => path.replace(/[^/]*\/*$/, name);
  const dot = (path) => /(^|\/)\.\.?\/*$/.test(path);

  /* ------------------------------------------------------------------
     cp and mv, in the order in which coreutils' copy.c looks at things, so
     what goes wrong is called by the same name
     ------------------------------------------------------------------ */
  const CONTENT = ['data', 'size', 'prog', 'pack', 'daemon', 'gz'], fill = (to, from) => { CONTENT.forEach((k) => { delete to[k]; if (from[k] !== undefined) to[k] = from[k]; }); touchNode(to); };
  const BACKUPS = ['none off', 'simple never', 'existing nil', 'numbered t'];
  // -b, --backup=numbered, -S .old: what would be overwritten moves aside, to name~ or, numbered, to name.~1~. null if it doesn't
  function backupOf(io, all = []) {
    const said = all.filter(([k]) => /[bβ]/.test(k)), word = said.map(([, v]) => v).filter((v) => typeof v === 'string').pop(), end = all.filter(([k]) => k === 'S').pop()?.[1], env = core.environ();
    if (!said.length && end == null) return null;
    const how = word != null ? oneOf(io, word, 'backup type', BACKUPS) : env.VERSION_CONTROL ? oneOf(io, env.VERSION_CONTROL, '$VERSION_CONTROL', BACKUPS) : 'existing';
    return how === 'none' ? null : { how, end: end || env.SIMPLE_BACKUP_SUFFIX || '~' };
  }
  function spare(w, { how, end }) { // the name it gets there
    const n = [...w.dir.kids.keys()].reduce((most, k) => Math.max(most, k.startsWith(`${w.name}.~`) ? +(k.slice(w.name.length).match(/^\.~(\d+)~$/)?.[1] || 0) : 0), 0);
    return how === 'numbered' || (how === 'existing' && n) ? `${w.name}.~${n + 1}~` : w.name + end;
  }
  function aside(w, name) {
    if (!can(w.dir, 3)) fail('EACCES');
    w.dir.kids.delete(w.name);
    w.dir.kids.set(name, w.node);
    w.node.turned = clock();
    touchNode(w.dir);
  }
  function rename(from, to, swap) { // rename(2): the one becomes the other, or with swap they change places
    const a = walk(bare(from), false), b = walk(bare(to), false), sticky = (w, n) => w.dir.mode & 0o1000 && core.sh.uid && n.uid !== core.sh.uid && w.dir.uid !== core.sh.uid;
    if (!a.node || (swap && !b.node)) fail('ENOENT');
    if (dot(from) || dot(to) || a.node === disk || (a.way.length === 1 && DISKS[a.name])) fail('EBUSY');
    if (a.node.type !== 'd' && (from.endsWith('/') || to.endsWith('/'))) fail('ENOTDIR');
    if (diskOf(a) !== diskOf(b)) fail('EXDEV');
    if (a.node === b.node) return;
    if (a.node.type === 'd' && b.way.some(([, n]) => n === a.node)) fail('EINVAL');
    if (!can(a.dir, 3) || !can(b.dir, 3) || (a.node.type === 'd' && a.dir !== b.dir && !can(a.node, 2))) fail('EACCES');
    if (sticky(a, a.node) || (b.node && sticky(b, b.node))) fail('EPERM');
    if (b.node && !swap) { if (b.node.type === 'd') { if (a.node.type !== 'd') fail('EISDIR'); if (b.node.kids.size) fail('ENOTEMPTY'); } else if (a.node.type === 'd') fail('ENOTDIR'); }
    a.dir.kids.delete(a.name);
    if (b.node && !swap) { b.dir.kids.delete(b.name); b.node.links--; }
    b.dir.kids.set(b.name, a.node);
    if (swap) a.dir.kids.set(a.name, b.node);
    [a.dir, b.dir].forEach(touchNode);
    a.node.turned = clock();
    a.node.mine = true;
  }
  const spot = (path) => { const w = tryTo(() => walk(path, false)); return w instanceof Error ? null : w; }, sameSpot = (a, b) => !!a && !!b && a.dir === b.dir && a.name === b.name;
  // whether n may go to where d is, though they could be the same: [fine, done]. done: and there is nothing to do
  function maySame(x, from, n, to, d) {
    const a = spot(from), b = spot(to), there = sameSpot(a, b), same = n === d;
    let sl = n, dl = d; // as they are, not where they lead
    if (same && x.hard) return [true, true];
    if (x.follow === 'never') { if (n.type === 'l' && d.type === 'l') return there ? [false] : x.backup || !same ? [true] : [!x.move, true]; } else {
      if (!same) return [true];
      sl = a?.node || n;
      dl = b?.node || d;
      if (sl.type === 'l' && dl.type === 'l' && x.first) return [true];
    }
    if (x.backup) return sl === dl ? [!there] : [x.move || x.follow === 'never' || sl.type !== 'l' || dl.type === 'l'];
    if (x.move || x.first) { if (dl.type === 'l') return [true]; if (sl === dl && dl.links > 1 && !there) return [!x.move]; }
    if (sl.type !== 'l' && dl.type !== 'l') { if (sl !== dl) return [true]; if (x.hard) return [true, true]; }
    if (x.move && n.type === 'l' && dl.links > 1) { const w = tryTo(() => walk(from)); return [w instanceof Error || !sameSpot(w, b)]; }
    if (x.sym && dl.type === 'l') return [true];
    if (x.follow === 'never') { const s2 = sl.type === 'l' ? core.at(from) : sl, d2 = dl.type === 'l' ? core.at(to) : dl; if (!s2 || !d2 || s2 !== d2) return [true]; if (x.hard) return [true, dl.type !== 'l']; }
    return [false];
  }
  // one thing to a path, with what is in it. x: what the options say. c: { top: it was named, ways: the directories it is in, fresh: nothing is there yet }
  async function copy(io, x, from, to, c) {
    const bad = (text) => { io.err(text); return false; }, warn = (text) => io.fds.err.write(`${io.name}: warning: ${text}\n`), sh = core.sh;
    const n = tryTo(() => get(from, x.follow === 'always' || (x.follow === 'args' && c.top)));
    if (n instanceof Error) return bad(`cannot stat ${q(from)}: ${n.message}`);
    const isDir = n.type === 'd', plain = n.type === '-' || (n.type === 'c' && !x.deep); // cp /dev/null file empties it
    if (isDir && !x.deep) return bad(`-r not specified; omitting directory ${q(from)}`);
    if (c.top && x.many) { if (!isDir && !x.backup && x.named.get(from) === n) { warn(`source file ${q(from)} specified more than once`); return true; } x.named.set(from, n); }
    let d = null, fresh1 = c.fresh, old = null, w = null;
    const undo = () => { if (old) { const b = walk(old, false); b.dir.kids.delete(b.name); b.dir.kids.set(w.name, b.node); } return false; };
    const kept = `${q(from)} -> ${q(to)}`, arrow = () => `${kept}${old ? ` (backup: ${q(old)})` : ''}`;
    if (!fresh1) {
      w = tryTo(() => walk(to, plain && !x.move && !x.sym && !x.hard && !x.backup && !x.first));
      if (w instanceof Error && w.code !== 'ENOENT') return bad(`cannot stat ${q(to)}: ${w.message}`);
      d = w.node || null;
      fresh1 = !d;
    }
    if (d) {
      if (!/^(skip|no)$/.test(x.ask)) { const [fine, done] = maySame(x, from, n, to, d); if (!fine) return bad(`${q(from)} and ${q(to)} are the same file`); if (done) return true; }
      if (x.older && !isDir && d.at >= n.at) { if (x.debug) io.line(`skipped ${q(to)}`); c.done = true; return true; }
      if (x.move || !isDir) {
        const shut = d.type !== 'l' && !can(d, 2), mode = `${(d.mode & 0o7777).toString(8).padStart(4, '0')}`, perms = rwx(d).slice(1);
        if (/^(skip|no)$/.test(x.ask) || ((x.ask || (x.move && shut && io.fds.in.tty)) && !/^y/i.test(await io.ask(`${io.name}: ${!shut ? `overwrite ${q(to)}` : x.move || x.force || x.first ? `replace ${q(to)}, overriding mode ${mode} (${perms})` : `unwritable ${q(to)} (mode ${mode}, ${perms}); try anyway`}? `)))) {
          if (x.ask === 'no') io.err(`not replacing ${q(to)}`); else if (x.debug) io.line(`skipped ${q(to)}`);
          c.done = true;
          return x.ask === 'skip';
        }
      }
      if ((d.type === 'd') !== isDir && !x.backup && !x.swap) return bad(isDir ? `cannot overwrite non-directory ${q(to)} with directory ${q(from)}` : `cannot overwrite directory ${q(to)} with non-directory ${q(from)}`);
      if (d.type !== 'd' && c.top && x.backup?.how !== 'numbered' && x.made.has(d)) return bad(`will not overwrite just-created ${q(to)} with ${q(from)}`);
      if (x.backup && !dot(from) && (x.move || d.type !== 'd')) {
        if (x.backup.how !== 'numbered' && lastOf(from) === w.name + x.backup.end && w.dir.kids.get(w.name + x.backup.end) === n) return bad(`backing up ${q(to)} might destroy source;  ${q(from)} not ${x.move ? 'moved' : 'copied'}`);
        const name = spare(w, x.backup), e = tryTo(() => aside(w, name));
        if (e instanceof Error) return bad(`cannot backup ${q(to)}: ${e.message}`);
        old = beside(to, name);
        fresh1 = true;
        d = null;
      } else if (d.type !== 'd' && !x.move && (x.first || (!x.empty && ((x.keep.links && d.links > 1) || (x.follow === 'never' && n.type !== '-'))))) {
        const e = tryTo(() => { w = walk(to, false); drop(w.dir, w.name); });
        if (e instanceof Error) return bad(`cannot remove ${q(to)}: ${e.message}`);
        if (x.verbose) io.line(`removed ${q(to)}`);
        fresh1 = true;
        d = null;
      }
    }
    if (c.top && !x.move && !x.backup && x.made.size) { const l = seen(to, false); if (l?.type === 'l' && x.made.has(l)) return bad(`will not copy ${q(from)} through just-created symlink ${q(to)}`); }
    if (x.verbose && !x.move && !isDir) io.line(arrow());
    // a file with more than one name keeps them, with cp -a. And a directory that came by before is one that is copied into itself
    let before = null;
    if (x.deep && isDir) { before = x.went.get(n) ?? null; if (c.top && before == null) x.went.set(n, to); } else if (x.keep.links && !x.hard && !x.move && (n.links > 1 || x.follow === 'always' || (c.top && x.follow === 'args'))) { before = x.went.get(n) ?? null; if (before == null) x.went.set(n, to); }
    const link1 = (what) => { const t = walk(to, false); if (what.type === 'd') fail('EPERM'); if (t.way[0] && diskOf(t) !== diskOf(walk(from, false))) fail('EXDEV'); if (t.node) drop(t.dir, t.name); if (to.endsWith('/')) fail('ENOENT'); put(t.dir, t.name, what); what.links++; what.turned = clock(); };
    if (before != null && isDir) {
      if (sameSpot(spot(from), spot(before))) { io.err(`cannot copy a directory, ${q(x.from)}, into itself, ${q(x.to)}`); x.into = true; return undo(); }
      if (sameSpot(spot(to), spot(before))) { warn(`source directory ${q(x.from)} specified more than once`); c.done = true; return true; }
      if (x.follow !== 'always' && !(c.top && x.follow === 'args')) { bad(`will not create hard link ${q(to)} to directory ${q(before)}`); return undo(); }
    } else if (before != null) { const e = tryTo(() => link1(get(before, false))); if (!(e instanceof Error)) return true; bad(`cannot create hard link ${q(to)} to ${q(before)}: ${e.message}`); return undo(); }
    if (x.move) {
      const e = tryTo(() => rename(from, to, x.swap));
      if (!(e instanceof Error)) { if (x.verbose) io.line(x.swap ? `exchanged ${q(from)} <-> ${q(to)}` : `renamed ${arrow()}`); if (c.top) x.made.add(n); c.done = true; return true; }
      if (e.code === 'EINVAL') { io.err(`cannot move ${q(x.from)} to a subdirectory of itself, ${q(x.to)}`); return undo(); }
      if (e.code !== 'EXDEV' || x.stay || x.swap) { io.err(x.swap ? `cannot exchange ${q(from)} and ${q(to)}: ${e.message}` : /^(EEXIST|EISDIR|ENOTEMPTY)$/.test(e.code) ? `cannot overwrite ${q(to)}: ${e.message}` : `cannot move ${q(from)} to ${q(to)}: ${e.message}`); return undo(); }
      if (d) { const e2 = tryTo(() => { if (d.type === 'd' && d.kids.size) fail('ENOTEMPTY'); drop(w.dir, w.name); }); if (e2 instanceof Error) return bad(`inter-device move failed: ${q(from)} to ${q(to)}; unable to remove target: ${e2.message}`); }
      if (x.verbose && !isDir) io.line(`copied ${arrow()}`);
      fresh1 = true;
      d = null;
    }
    const make = (type, more, mode) => { const t = walk(to, false); if (t.node) { if (t.node.type === 'l' && type === '-') return null; fail('EEXIST'); } if (type !== 'd' && to.endsWith('/')) fail('ENOTDIR'); const f = put(t.dir, t.name, fresh(type, more, mode)); if (type === 'l') f.mode = 0o777; return f; };
    let made = d, ok = true;
    if (isDir) {
      if (c.ways.includes(n)) { bad(`cannot copy cyclic symbolic link ${q(from)}`); return undo(); }
      if (fresh1 || d.type !== 'd') {
        made = tryTo(() => make('d', { kids: new Map() }, 0o777));
        if (made instanceof Error) { bad(`cannot create directory ${q(to)}: ${made.message}`); return undo(); }
        if (!c.one.dir) { c.one.dir = true; x.went.set(made, to); }
        if (x.verbose) io.line(x.move ? `created directory ${q(to)}` : arrow());
        made.mode |= 0o700;
      }
      const place = x.here && diskOf(walk(from));
      if (x.here && c.disk != null && c.disk !== place) { /* -x: it is on another disk */ } else if (!can(n, 4)) ok = bad(`cannot access ${q(from)}: ${SAY.EACCES}`);
      else for (const [k] of [...n.kids].sort((a, b) => a[1].ino - b[1].ino)) { ok = (await copy(io, x, joined(from, k), joined(to, k), { top: false, ways: [...c.ways, n], fresh: fresh1, one: c.one, disk: place })) && ok; if (x.into) break; await breathe(); } // into: it has come to the copy itself, and going on would never end
      if (fresh1 && !x.keep.mode) made.mode = (made.mode & 0o6000) | ((x.modeless ? 0o777 : n.mode & 0o1777) & ~sh.umask);
    } else if (x.sym) {
      const t = tryTo(() => walk(to, false));
      if (from[0] !== '/' && !(t instanceof Error) && t.dir !== get('.')) { bad(`${ifOdd(to)}: can make relative symbolic links only in current directory`); return undo(); }
      made = tryTo(() => { if (d) { if (!x.force && x.ask !== 'ask') fail('EEXIST'); const b = walk(to, false); drop(b.dir, b.name); } return make('l', { to: from }, 0o777); });
      if (made instanceof Error) { bad(`cannot create symbolic link ${q(to)} to ${q(from)}: ${made.message}`); return undo(); }
      if (c.top) x.made.add(made);
      return true;
    } else if (x.hard) {
      const e = tryTo(() => { if (d && !x.force && x.ask !== 'ask') fail('EEXIST'); link1(n); });
      if (e instanceof Error) { bad(`cannot create hard link ${q(to)} to ${q(from)}: ${e.message}`); return undo(); }
      if (c.top) x.made.add(n);
      return true;
    } else if (n.type === 'l') {
      made = tryTo(() => { const t = walk(to, false); if (t.node) { if (t.node.type === 'd') fail('EEXIST'); drop(t.dir, t.name); } return make('l', { to: n.to }, 0o777); });
      if (made instanceof Error) { bad(`cannot create symbolic link ${q(to)}: ${made.message}`); return undo(); }
    } else if (!plain) {
      made = tryTo(() => (sh.uid ? fail('EPERM') : make('c', { dev: n.dev }, n.mode)));
      if (made instanceof Error) { bad(`cannot create special file ${q(to)}: ${made.message}`); return undo(); }
    } else {
      if (!can(n, 4)) { bad(`cannot open ${q(from)} for reading: ${SAY.EACCES}`); return undo(); }
      if (d && !can(d, 2)) {
        const e = x.force ? tryTo(() => { const t = walk(to, false); drop(t.dir, t.name); }) : null;
        if (!x.force || e instanceof Error) { bad(x.force ? `cannot remove ${q(to)}: ${e.message}` : `cannot create regular file ${q(to)}: ${SAY.EACCES}`); return undo(); }
        if (x.verbose) io.line(`removed ${q(to)}`);
        d = made = null;
      }
      if (!d) {
        made = tryTo(() => make('-', { data: '' }, x.modeless ? 0o666 : n.mode & 0o777));
        if (!made) { bad(`not writing through dangling symlink ${q(to)}`); return undo(); }
        if (made instanceof Error) { bad(`cannot create regular file ${q(to)}: ${made.message}`); return undo(); }
      }
      if (x.clone) { io.err(`failed to clone ${q(to)} from ${q(from)}: ${SAY.ENOTSUP}`); if (!d) { const t = walk(to); drop(t.dir, t.name); } return false; }
      if (made.type === '-' && !x.empty) { fill(made, looked(n)); if (made.data == null) made.data = ''; }
      if (x.debug) io.line(`copy offload: ${sizeOf(n) ? 'yes' : 'unknown'}, reflink: ${SAY.ENOTSUP}, sparse detection: no`);
    }
    if (c.top) x.made.add(made);
    // what goes along with it: with -p the times, the owner and the mode
    if (x.keep.owner) { if (!sh.uid) { made.uid = n.uid; made.gid = n.gid; } else if (made.uid === sh.uid && groupsOf(sh.uid).includes(n.gid)) made.gid = n.gid; }
    if (x.keep.mode && made.type !== 'l') made.mode = made.uid === n.uid && made.gid === n.gid ? n.mode : n.mode & 0o1777;
    if (x.keep.times && made.type !== 'c') { made.read = n.read ?? n.at; made.at = made.set = n.at; }
    made.turned = clock();
    return ok;
  }
  const KEEP = ['mode', 'timestamps', 'ownership', 'links', 'context', 'xattr', 'all'], UPDATE = ['all', 'none', 'none-fail', 'older'];
  // from where to where. The last name can be a directory that all the others go into
  function pairs(io, o, rest, { strip, before } = {}) {
    const into = o.t, name = (f) => { const b = lastOf(f); return b === '..' && io.name === 'cp' ? '.' : b; }, dirAt = (f) => { const n = tryTo(() => get(f)); return n instanceof Error ? n : n.type === 'd' ? null : new Fail('ENOTDIR'); };
    if (!rest.length) no(io, 'missing file operand');
    if (rest.length < 2 && (into == null || o.T) && !(o.T && into != null)) no(io, `missing destination file operand after ${q(rest[0])}`);
    if (o.T) { if (into != null) stop(io, 'cannot combine --target-directory (-t) and --no-target-directory (-T)'); if (rest.length > 2) no(io, `extra operand ${q(rest[2])}`); return [[rest[0], rest[1]]]; }
    const to = into ?? rest[rest.length - 1], e = dirAt(to);
    if (into != null && e) stop(io, `target directory ${q(into)}: ${e.message}`);
    if (into == null) rest = rest.slice(0, -1);
    if (e) { if (rest.length > 1) stop(io, `target ${q(to)}: ${e.message}`); before?.(); return [[strip === 'always' ? bare(rest[0]) : rest[0], to]]; }
    return rest.map((f) => (strip ? bare(f) : f)).map((f) => [f, joined(to, name(f)), true]);
  }
  async function cp(io) {
    const [o, rest] = io.opts('abdfHilLnprst:uvxPRS:TZβ::γδ::ε:ζη::θι:κλ::μνξ::π', { archive: 'a', 'attributes-only': 'γ', backup: 'β', context: 'λ', 'copy-contents': 'μ', debug: 'ζ', dereference: 'L', force: 'f', interactive: 'i', 'keep-directory-symlink': 'π', link: 'l', 'no-clobber': 'n', 'no-dereference': 'P', 'no-preserve': 'ε', 'no-target-directory': 'T', 'one-file-system': 'x', parents: 'ν', path: 'ν', preserve: 'δ', recursive: 'R', 'remove-destination': 'θ', sparse: 'ι', reflink: 'η', 'strip-trailing-slashes': 'κ', suffix: 'S', 'symbolic-link': 's', 'target-directory': 't', update: 'ξ', verbose: 'v' }), all = o.all || [];
    const x = { from: '', to: '', follow: '', deep: !!(o.a || o.r || o.R), keep: {}, hard: o.l, sym: o.s, first: o.θ, force: o.f, ask: '', here: o.x, verbose: o.v || o.ζ, debug: o.ζ, empty: o.γ, made: new Set(), named: new Map(), went: new Map() };
    const keep = (list, on, what) => list.split(',').forEach((v) => { const w = oneOf(io, v, what, KEEP); for (const [k, is] of [['mode', 'mode'], ['times', 'timestamps'], ['owner', 'ownership'], ['links', 'links']]) if (w === 'all' || w === is) x.keep[k] = on; if (w === 'mode' || w === 'all') x.modeless = !on; });
    for (const [k, v] of all) {
      if (k === 'a') { x.follow = 'never'; keep('all', true); } else if (k === 'd') { x.follow = 'never'; x.keep.links = true; } else if (k === 'H') x.follow = 'args'; else if (k === 'L') x.follow = 'always'; else if (k === 'P') x.follow = 'never';
      else if (k === 'p' || (k === 'δ' && v === true)) keep('mode,ownership,timestamps', true); else if (k === 'δ') keep(v, true, '--preserve'); else if (k === 'ε') keep(v, false, '--no-preserve');
      else if (k === 'i') { if (o.n || !x.ask) x.ask = 'ask'; } else if (k === 'n') x.ask = 'skip'; else if (k === 'u') x.older = true;
      else if (k === 'ξ') { const w = v === true ? 'older' : oneOf(io, v, '--update', UPDATE); x.older = w === 'older'; if (w !== 'older') x.ask = { none: 'skip', 'none-fail': 'no' }[w] || (x.ask === 'ask' ? x.ask : ''); }
      else if (k === 'η') x.clone = v === true || oneOf(io, v, '--reflink', ['auto', 'always', 'never']) === 'always'; else if (k === 'ι') oneOf(io, v, '--sparse', ['never', 'auto', 'always']);
      else if (k === 'λ') io.fds.err.write('cp: warning: ignoring --context; it requires an SELinux-enabled kernel\n');
    }
    if (x.hard && x.sym) no(io, 'cannot make both hard and symbolic links');
    const saved = backupOf(io, all);
    if (saved && /^(skip|no)$/.test(x.ask)) no(io, '--backup is mutually exclusive with -n or --update=none-fail');
    if (x.clone && o.ι && !'auto'.startsWith(o.ι)) no(io, '--reflink can be used only with --sparse=auto');
    x.backup = saved;
    x.follow ||= x.deep && !x.hard ? 'never' : 'always';
    if (x.force && (x.hard || x.sym)) x.first = true;
    let ok = true;
    for (let [from, to, inDir] of pairs(io, o, rest, { strip: o.κ })) {
      x.many = rest.length > 2 || (o.t != null && rest.length > 1);
      if (o.ν) {
        if (!inDir) no(io, 'with --parents, the destination must be a directory');
        const where = o.t ?? rest[rest.length - 1], parts = bare(from).split('/');
        to = joined(where, bare(from).replace(/^\/+/, ''));
        const e = parts.slice(0, -1).map((p, i) => parts.slice(0, i + 1).join('/')).filter((p) => p && p !== '.').find((p) => {
          const s = tryTo(() => get(p)), t = joined(where, p.replace(/^\/+/, ''));
          if (s instanceof Error) { io.err(`failed to get attributes of ${q(p)}: ${s.message}`); return true; }
          const m = tryTo(() => { const at = walk(t); if (at.node) { if (at.node.type !== 'd') throw Object.assign(new Fail('ENOTDIR'), { there: true }); return null; } const d = put(at.dir, at.name, fresh('d', { kids: new Map() }, x.keep.mode ? 0o777 : s.mode & 0o777)); if (x.verbose) io.line(`${p} -> ${t}`); if (x.keep.mode) d.mode = s.mode; if (x.keep.times) d.at = d.set = s.at; return null; });
          if (m instanceof Error) io.err(m.there ? `${q(t)} exists but is not a directory` : `cannot make directory ${q(t)}: ${m.message}`);
          return m instanceof Error;
        });
        if (e != null) { ok = false; continue; }
      } else if (!inDir && x.force && saved && from === to && seen(from)?.type === '-') { const w = walk(to); to = beside(to, spare(w, saved)); x.backup = null; } // cp -bf x x makes only the backup
      Object.assign(x, { from, to, into: false });
      const c = { top: true, ways: [], one: {}, fresh: false };
      ok = (await copy(io, x, from, to, c)) && ok;
      x.backup = saved;
    }
    return ok ? 0 : 1;
  }
  async function mv(io) {
    const [o, rest] = io.opts('bfint:uvS:TZβ::γδεζξ::', { backup: 'β', context: 'Z', debug: 'γ', exchange: 'δ', force: 'f', interactive: 'i', 'no-clobber': 'n', 'no-copy': 'ε', 'no-target-directory': 'T', 'strip-trailing-slashes': 'ζ', suffix: 'S', 'target-directory': 't', update: 'ξ', verbose: 'v' }), all = o.all || [];
    const x = { move: true, deep: true, follow: 'never', keep: { mode: true, times: true, owner: true, links: true }, ask: '', swap: o.δ, stay: o.ε, verbose: o.v || o.γ, debug: o.γ, made: new Set(), named: new Map(), went: new Map() };
    for (const [k, v] of all) {
      if (k === 'f') { x.ask = ''; x.calm = true; } else if (k === 'i') { x.ask = 'ask'; x.calm = false; } else if (k === 'n') x.ask = 'skip'; else if (k === 'u') x.older = true;
      else if (k === 'ξ') { const w = v === true ? 'older' : oneOf(io, v, '--update', UPDATE); x.older = w === 'older'; if (w !== 'older') x.ask = { none: 'skip', 'none-fail': 'no' }[w] || ''; }
    }
    x.backup = backupOf(io, all);
    if (x.backup && (x.swap || /^(skip|no)$/.test(x.ask))) no(io, 'cannot combine --backup with --exchange, -n, or --update=none-fail');
    let ok = true;
    const list = pairs(io, o, rest, { strip: o.ζ && 'always' }), was = io.fds;
    for (const [from, to] of list) {
      x.many = list.length > 1;
      Object.assign(x, { from, to });
      const c = { top: true, ways: [], one: {}, fresh: false }, quiet = x.calm ? { ...io, fds: { ...was, in: { ...was.in, tty: false } } } : io; // -f never asks
      if (o.ζ && list[0].length < 3 && rest[0].endsWith('/') && (spot(from)?.node?.type || 'd') !== 'd') { io.err(`cannot move ${q(from)} to ${q(to)}: ${SAY.ENOTDIR}`); ok = false; continue; }
      if (!(await copy(quiet, x, from, to, c))) { ok = false; continue; }
      if (!c.done && !(await gone(io, from, walk(from, false), { deep: true, force: true, verbose: x.verbose }))) ok = false;
    }
    return ok ? 0 : 1;
  }

  /* ------------------------------------------------------------------
     rm
     ------------------------------------------------------------------ */
  const kindOf = (n) => ({ d: 'directory', l: 'symbolic link', c: 'character special file' })[n.type] || (sizeOf(n) ? 'regular file' : 'regular empty file');
  async function gone(io, path, w, o) { // o: { deep, empty, force, always, verbose, here, only }. only: rm -r link/ takes what is in the directory, and then can't take the link for one. Gives back whether all of it is gone
    const n = w.node, dir = n.type === 'd', guarded = !o.force && n.type !== 'l' && (o.always || io.fds.in.tty) && !can(n, 2), bad = (e) => { io.err(`cannot remove ${q(path)}: ${e}`); return false; };
    const ask = async (what) => /^y/i.test(await io.ask(`${io.name}: ${what} ${q(path)}? `)), asks = o.always || guarded, shield = guarded ? 'write-protected ' : '';
    if (dir) {
      if (!o.deep && (!o.empty || n.kids.size)) return bad(o.empty ? SAY.ENOTEMPTY : SAY.EISDIR);
      if (o.here && o.disk != null && diskOf(w) !== o.disk) { io.err(`skipping ${q(path)}, since it's on a different device`); return false; }
      if (n.kids.size) {
        if (!can(n, 4)) return bad(SAY.EACCES);
        if (asks && !(await ask(`descend into ${shield}directory`))) return false;
        let all = true;
        for (const [k, x] of listed(n)) { if (!can(n, 1)) { io.err(`cannot remove ${q(joined(path, k))}: ${SAY.EACCES}`); all = false; } else if (!(await gone(io, joined(path, k), { node: x, dir: n, name: k, way: [...w.way, [k, x]] }, o))) all = false; await breathe(); }
        if (!all) return false;
      }
    }
    if (asks && !(await ask(`remove ${shield}${kindOf(n)}`))) return false;
    const e = tryTo(() => { if (n === o.only) fail('ENOTDIR'); if (n === disk || (w.way.length === 1 && DISKS[w.name])) fail('EBUSY'); drop(w.dir, w.name); });
    if (e instanceof Error) return (o.force && e.code === 'ENOTDIR') || bad(e.message);
    if (o.verbose) io.line(`removed ${dir ? 'directory ' : ''}${q(path)}`);
    return true;
  }
  async function rm(io, args) {
    let o, rest;
    try { [o, rest] = io.opts('dfirvIRα::βγδ::', { dir: 'd', force: 'f', interactive: 'α', 'no-preserve-root': 'γ', 'one-file-system': 'β', 'preserve-root': 'δ', recursive: 'r', verbose: 'v' }); } catch (e) {
      const f = e instanceof Usage && e.exit ? args.find((a) => /^-./.test(a) && seen(a, false)) : null;
      if (f) e.message = e.message.replace('\n', `\nTry 'rm ./${ifOdd(f)}' to remove the file ${q(f)}.\n`);
      throw e;
    }
    let ask = '', force = false, safe = true;
    for (const [k, v] of o.all || []) {
      if (k === 'f') { ask = ''; force = true; } else if (k === 'i') { ask = 'always'; force = false; } else if (k === 'I') { ask = 'once'; force = false; }
      else if (k === 'α') { ask = { never: '', once: 'once', always: 'always' }[v === true ? 'always' : oneOf(io, v, '--interactive', ['never no none', 'once', 'always yes'])]; force = !ask; } else if (k === 'γ') { if (!args.includes('--no-preserve-root')) stop(io, 'you may not abbreviate the --no-preserve-root option'); safe = false; } else if (k === 'δ') { if (v !== true && v !== 'all') stop(io, `unrecognized --preserve-root argument: ${q(v)}`); safe = true; }
    }
    const deep = !!(o.r || o.R);
    if (!rest.length) { if (!force) no(io, 'missing operand'); return 0; }
    if (ask === 'once' && (deep || rest.length > 3) && !/^y/i.test(await io.ask(`rm: remove ${rest.length} argument${rest.length > 1 ? 's' : ''}${deep ? ' recursively' : ''}? `))) return 0;
    let ok = true;
    for (const f of rest) {
      const under1 = deep && f.endsWith('/') && spot(bare(f))?.node?.type === 'l' && seen(f)?.type === 'd';
      if (deep && dot(f)) { io.err(`refusing to remove '.' or '..' directory: skipping ${q(f)}`); ok = false; continue; }
      const w = tryTo(() => { const x = walk(f, false); if (f.endsWith('/') && x.node && !deep && spot(bare(f))?.node?.type === 'l') fail('EISDIR'); return x.node ? x : fail('ENOENT'); });
      if (w instanceof Error) { if (!force || !/^(ENOENT|ENOTDIR)$/.test(w.code) || f.endsWith('/')) { io.err(`cannot remove ${q(f)}: ${w.message}`); ok = false; } continue; }
      if (deep && safe && w.node === disk) { io.err(`it is dangerous to operate recursively on ${q(f)}${f === '/' ? '' : " (same as '/')"}`); io.err('use --no-preserve-root to override this failsafe'); ok = false; continue; }
      await gone(io, f, w, { deep, empty: o.d, force: force && ask !== 'always', always: ask === 'always', verbose: o.v, here: o.β, disk: diskOf(w), only: under1 ? w.node : null });
    }
    return ok ? io.code : 1; // that you said no is no mistake
  }

  /* ------------------------------------------------------------------
     ln
     ------------------------------------------------------------------ */
  async function ln(io) {
    const [o, rest] = io.opts('bdfinrst:vFLPS:Tβ::', { backup: 'β', directory: 'F', force: 'f', interactive: 'i', logical: 'L', 'no-dereference': 'n', 'no-target-directory': 'T', physical: 'P', relative: 'r', suffix: 'S', symbolic: 's', 'target-directory': 't', verbose: 'v' }), all = o.all || [], backup = backupOf(io, all), logical = all.filter(([k]) => /[LP]/.test(k)).pop()?.[0] === 'L', ask = all.filter(([k]) => /[fi]/.test(k)).pop()?.[0] === 'i';
    if (!rest.length) no(io, 'missing file operand');
    if (o.r && !o.s) stop(io, 'cannot do --relative without --symbolic');
    let list = null;
    const inDir = (d) => { const n = tryTo(() => get(d, !o.n || d.endsWith('/'))); return n instanceof Error ? n : n.type === 'd' ? null : new Fail('ENOTDIR'); };
    if (o.T) {
      if (o.t != null) stop(io, 'cannot combine --target-directory and --no-target-directory');
      if (rest.length < 2) no(io, `missing destination file operand after ${q(rest[0])}`);
      if (rest.length > 2) no(io, `extra operand ${q(rest[2])}`);
      list = [[rest[0], rest[1]]];
    } else if (o.t == null && rest.length === 1) list = [[rest[0], joined('.', lastOf(rest[0]))]];
    else {
      const d = o.t ?? rest[rest.length - 1], e = inDir(d), from = o.t == null ? rest.slice(0, -1) : rest;
      if (e && (o.t != null || from.length > 1)) stop(io, o.t != null && e.code === 'ENOENT' ? `failed to access ${q(d)}: ${e.message}` : `target ${q(d)}: ${e.message}`);
      list = from.map((f) => [f, e ? d : joined(d, lastOf(f))]);
    }
    const made = new Set();
    let ok = true;
    for (const [from, to] of list) {
      const bad = (text) => { io.err(text); ok = false; }, n = o.s ? null : tryTo(() => get(from, logical));
      if (n instanceof Error) { bad(`failed to access ${q(from)}: ${n.message}`); continue; }
      if (n?.type === 'd') { bad(o.F || o.d ? `failed to create hard link ${q(to)} => ${q(from)}: ${SAY.EPERM}` : `${ifOdd(from)}: hard link not allowed for directory`); continue; }
      const w = tryTo(() => walk(to, false)), had = w instanceof Error ? null : w.node;
      let source = from, old = null;
      if (o.r) { const e = tryTo(() => relate(canonical(from, 'm'), canonical(to.includes('/') ? to.replace(/\/*[^/]*\/*$/, '') || '/' : '.', 'm'))); if (!(e instanceof Error)) source = e; }
      if (had && (o.f || o.i || backup)) {
        if (had.type === 'd') { bad(`${ifOdd(to)}: cannot overwrite directory`); continue; }
        if (made.has(had) && !o.s) { bad(`will not overwrite just-created ${q(to)} with ${q(from)}`); continue; }
        if (ask && !/^y/i.test(await io.ask(`ln: replace ${q(to)}? `))) { ok = false; continue; }
        if (o.s ? sameSpot(spot(from), w) : n === had && (n.links === 1 || sameSpot(spot(from), w))) { bad(`${q(from)} and ${q(to)} are the same file`); continue; }
        if (backup) { const name = spare(w, backup), e = tryTo(() => aside(w, name)); if (e instanceof Error) { bad(`cannot backup ${q(to)}: ${e.message}`); continue; } old = beside(to, name); }
      }
      const e = tryTo(() => {
        if (w instanceof Error) throw w;
        if (o.s && !source) fail('ENOENT');
        if (had && !old && !(o.f || o.i)) fail('EEXIST');
        if (to.endsWith('/') && !had) fail('ENOENT');
        if (n && diskOf(w) !== diskOf(walk(from, logical))) fail('EXDEV');
        if (had && !old) { if (n === had) return; drop(w.dir, w.name); }
        if (o.s) { const l = put(w.dir, w.name, fresh('l', { to: source }, 0o777)); l.mode = 0o777; made.add(l); return; }
        put(w.dir, w.name, n);
        n.links++;
        n.turned = clock();
        made.add(n);
      });
      if (e instanceof Error) {
        bad(o.s ? `failed to create symbolic link ${q(to)}${source ? '' : ` -> ${q(source)}`}: ${e.message}` : `failed to create hard link ${q(to)}${e.code === 'EEXIST' ? '' : ` => ${q(from)}`}: ${e.message}`);
        if (old) { const b = walk(old, false); b.dir.kids.delete(b.name); b.dir.kids.set(w.name, b.node); }
      } else if (o.v) io.line(`${old ? `${q(old)} ~ ` : ''}${q(to)} ${o.s ? '-' : '='}> ${q(source)}`);
    }
    return ok ? 0 : 1;
  }

  /* ------------------------------------------------------------------
     readlink, realpath, basename, dirname, which and tee
     ------------------------------------------------------------------ */
  function readlink(io) {
    const [o, rest] = io.opts('efmnqsvz', { canonicalize: 'f', 'canonicalize-existing': 'e', 'canonicalize-missing': 'm', 'no-newline': 'n', quiet: 'q', silent: 's', verbose: 'v', zero: 'z' }), last = (keys) => (o.all || []).filter(([k]) => keys.includes(k)).pop()?.[0], how = last('efm');
    io.need(rest);
    if (o.n && rest.length > 1) { io.fds.err.write('readlink: ignoring --no-newline with multiple arguments\n'); o.n = false; }
    for (const f of rest) {
      const to = tryTo(() => { if (how) return canonical(f, how); const n = get(f, f.endsWith('/')); return n.type === 'l' ? n.to : fail('EINVAL'); });
      if (to instanceof Error) { if (last('vqs') === 'v') io.err(`${ifOdd(f)}: ${to.message}`); io.code = 1; } else io.out(to + (o.z ? '\0' : o.n ? '' : '\n'));
    }
  }
  function realpath(io) {
    const [o, rest] = io.opts('eEmLPqszα:β:', { canonicalize: 'E', 'canonicalize-existing': 'e', 'canonicalize-missing': 'm', logical: 'L', physical: 'P', quiet: 'q', strip: 's', 'no-symlinks': 's', zero: 'z', 'relative-to': 'α', 'relative-base': 'β' }), last = (keys) => (o.all || []).filter(([k]) => keys.includes(k)).pop()?.[0], how = { e: 'e', m: 'm' }[last('eEm')] || 'f', way = last('sLP');
    io.need(rest);
    const find1 = (f, h = how) => (way === 's' || way === 'L' ? ((p) => (way === 's' ? p : canonical(p, h)))(canonical(f, h, true)) : canonical(f, h)), needed = (f) => { const p = tryTo(() => find1(f)); return p instanceof Error ? stop(io, `${ifOdd(f)}: ${p.message}`) : p; };
    let to = o.α != null ? needed(o.α) : null;
    const from = o.β != null ? needed(o.β) : null, under = (p, d) => d === '/' || p === d || p.startsWith(`${d}/`);
    if (from != null && to == null) to = from; else if (from != null && !under(to, from)) to = null;
    for (const f of rest) {
      const p = tryTo(() => find1(f));
      if (p instanceof Error) { if (!o.q) io.err(`${ifOdd(f)}: ${p.message}`); io.code = 1; } else io.out((to != null && (from == null || under(p, from)) ? relate(p, to) : p) + (o.z ? '\0' : '\n'));
    }
  }
  function basename(io) {
    const [o, rest] = io.opts('as:z', { multiple: 'a', suffix: 's', zero: 'z' }), many = o.a || o.s != null;
    io.need(rest);
    if (!many && rest.length > 2) no(io, `extra operand ${curly(rest[2])}`);
    const end = many ? o.s : rest[1];
    for (const f of many ? rest : [rest[0]]) { const b = f && lastOf(f); io.out((end && b !== end && b.endsWith(end) ? b.slice(0, -end.length) : b) + (o.z ? '\0' : '\n')); }
  }
  function dirname(io) {
    const [o, rest] = io.opts('z', { zero: 'z' });
    io.need(rest);
    for (const f of rest) { const p = bare(f), i = p.lastIndexOf('/'); io.out((i < 0 ? '.' : bare(p.slice(0, i)) || '/') + (o.z ? '\0' : '\n')); }
  }
  async function which(io, args) {
    const o = {}, names = [], sh = core.sh;
    if (args.includes('--help')) throw new Usage(manual('which'), 0);
    args.forEach((a, i) => { if (args.indexOf('--') < i && args.includes('--')) names.push(a); else if (a === '--') return; else if (a === '--all' || a === '-a') o.a = true; else if (a === '--read-alias' || a === '-i') o.i = true; else if (a === '--skip-alias') o.off = true; else if (a === '--skip-dot' || a === '--show-dot') o[a[3] === 'k' ? 'skip' : 'dot'] = true; else if (/^--((skip|show)-tilde|tty-only|(skip|read)-functions)$/.test(a)) o.dull = true; else if (/^-[vV]$/.test(a)) o.v = true; else if (/^-./.test(a)) io.fds.err.write(a[1] === '-' ? `which: unrecognized option '${a}'\n` : `which: invalid option -- '${a[1]}'\n`); else names.push(a); });
    if (o.v) { io.out(core.versions.map((v) => v('which')).find(Boolean) || ''); return 0; }
    if (!names.length) { io.fds.err.write(manual('which')); return 255; }
    const path = sh.vars.get('PATH') || '', runs = (f) => { const n = seen(f); return n?.type === '-' && n.mode & 0o111; }, known = new Map((o.i && !o.off ? await io.stdin() : '').split('\n').map((l) => [l.match(/^(?:alias )?([^=\s]+)=/)?.[1], l]).filter(([k]) => k));
    let missing = 0;
    const from = (f) => (f[0] === '/' ? f : core.absolute(f)); // a place that is written as seen from here is told in full
    const find1 = (a) => { const all = path.split(':').filter((d) => !(o.skip && /^(\.|$)/.test(d))).map((d) => `${d || '.'}/${a}`).filter(runs).map((f) => (o.dot && f[0] === '.' ? f : from(f))); return o.a ? all : all.slice(0, 1); };
    for (const a of names) {
      if (a.includes('/')) { if (runs(a)) io.line(from(a)); else { missing++; io.fds.err.write(`which: no ${base(a)} in (${a.slice(0, a.lastIndexOf('/')) || '/'})\n`); } continue; }
      const line = known.get(a), hits = a ? find1(a) : [];
      if (line) { io.line(line); for (const w of line.slice(line.indexOf('=') + 1).split(/[;|&]+/)) { const c = w.replace(/^['"\s]+/, '').match(/^[^\s'"]+/)?.[0]; if (c) find1(c).slice(0, 1).forEach((f) => io.line(`\t${f}`)); } }
      if (!line || o.a) hits.forEach((f) => io.line(f));
      if (!line && !hits.length) { missing++; io.fds.err.write(`which: no ${a} in (${path})\n`); }
    }
    return missing;
  }
  async function tee(io) {
    const [o, rest] = io.opts('aipα::', { append: 'a', 'ignore-interrupts': 'i', 'output-error': 'α' }), last = (o.all || []).filter(([k]) => /[pα]/.test(k)).pop(), how = !last ? '' : last[1] === true || last[0] === 'p' ? (last[0] === 'p' ? 'warn-nopipe' : 'warn') : oneOf(io, last[1], '--output-error', ['warn', 'warn-nopipe', 'exit', 'exit-nopipe']);
    const to = rest.map((f) => { const n = tryTo(() => open(f, o.a)); if (n instanceof Error) { io.err(`${ifOdd(f)}: ${n.message}`); if (/^exit/.test(how)) throw new Usage('', 1); } return n; }).filter((n) => !(n instanceof Error)).map(sink);
    let shut = false;
    for await (const [, text] of io.texts([], undefined, true)) {
      if (!shut) try { io.out(text); } catch (e) { // the program behind it has seen enough. -p goes on with the files
        if (e.exit !== 141 || !how) throw e;
        shut = true;
        if (!/nopipe/.test(how)) { io.err("'standard output': Broken pipe"); if (how === 'exit') return 1; }
      }
      for (const s of to) s.write(text);
    }
    return undefined;
  }

  /* ------------------------------------------------------------------
     stat
     ------------------------------------------------------------------ */
  // printf's %…s and %…d. keep: which of the flags count
  function shaped(spec, v, keep) {
    const [, f, w, p] = spec.match(/^([-+ #0'I]*)(\d*)(?:\.(\d*))?/), on = (c) => keep.includes(c) && f.includes(c), number = typeof v === 'number', sign = !number ? '' : v < 0 ? '-' : on('+') ? '+' : on(' ') ? ' ' : '';
    let s = number ? String(Math.abs(v)) : v;
    if (p != null) s = number ? s.padStart(+p, '0') : s.slice(0, +p);
    if (on("'")) s = grouped(s);
    return on('-') ? (sign + s).padEnd(+w) : on('0') && (p == null || !number) ? sign + s.padStart(w - sign.length, '0') : (sign + s).padStart(+w);
  }
  const DEVICE = { '': [254, 3], dev: [0, 6], proc: [0, 22], run: [0, 25], sys: [0, 23], tmp: [0, 36] }, MAGIC = { '': ['ef53', 'ext2/ext3'], proc: ['9fa0', 'proc'], sys: ['62656572', 'sysfs'] }, RAWS = { d: 0o40000, '-': 0o100000, l: 0o120000, c: 0o20000 };
  const LONG = '  File: %N\n  Size: %-10s\tBlocks: %-10b IO Block: %-6o %F\nDevice: %Hd,%Ld\tInode: %-10i  Links: ', LONG2 = '\nAccess: (%04a/%10.10A)  Uid: (%5u/%8U)   Gid: (%5g/%8G)\nAccess: %x\nModify: %y\nChange: %z\n Birth: %w\n';
  const FULL = '%Y-%m-%d %H:%M:%S.%N %z';
  function stat(io) {
    const [o, rest] = io.opts('Lfc:tα:β:', { dereference: 'L', 'file-system': 'f', format: 'c', terse: 't', printf: 'α', cached: 'β' }), [, form] = (o.all || []).filter(([k]) => /[cα]/.test(k)).pop() || [], raw = (o.all || []).filter(([k]) => /[cα]/.test(k)).pop()?.[0] === 'α';
    if (o.β != null) oneOf(io, o.β, '--cached', ['default', 'never', 'always']);
    io.need(rest);
    const spell = core.environ().QUOTING_STYLE || 'shell-escape', named = (s) => (SPELLS.includes(spell) ? spelt(spell, s) : ifOdd(s)), hex = (n) => n.toString(16);
    const epoch = (spec, t) => { // seconds, with as many digits behind the dot as it asks for
      const [, f, w, d, p] = spec.match(/^([-+ #0'I]*)(\d*)(?:(\.)(\d*))?/), many = d ? (p === '' ? 9 : +p) : 0, sec = Math.floor(t / 1000), ms = String(((t % 1000) + 1000) % 1000).padStart(3, '0'), less = sec < 0 && many && +ms ? `-${-sec - 1 || ''}`.replace(/^-$/, '-0') : String(sec), part = sec < 0 && +ms ? String(1000 - ms).padStart(3, '0') : ms;
      const text = (less.startsWith('-') ? less : (f.includes('+') ? '+' : f.includes(' ') ? ' ' : '') + less) + (many ? `.${part.padEnd(9, '0').slice(0, many).padEnd(many, '0')}` : '');
      return f.includes('-') ? text.padEnd(+w) : f.includes('0') ? text.padStart(+w, '0') : text.padStart(+w);
    };
    let warned = false;
    const write = (text, code) => { // code(letter, how, H or L): what goes there
      let out = '';
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '%') {
          const spec = text.slice(i + 1).match(/^[-+ #0'I]*\d*(\.\d*)?/)[0];
          i += spec.length + 1;
          const k = text[i] || '';
          if (!k || k === '%') { if (spec) { io.out(out); stop(io, `${curly(`%${spec}${k}`)}: invalid directive`); } out += '%'; continue; }
          if (/[HL]/.test(k) && /[dr]/.test(text[i + 1] || '') && !o.f) { i++; out += code(text[i], spec, k); continue; }
          const t = code(k, spec, '');
          if (warned) { io.out(out); out = ''; io.err(warned); warned = false; }
          out += t;
        } else if (c === '\\' && raw) {
          const [all, x, y] = text.slice(i).match(/^\\(?:x([0-9a-fA-F]{1,2})|([0-7]{1,3})|[^])?/), k = all[1];
          i += all.length - 1;
          if (!k) { io.out(out); out = ''; io.fds.err.write('stat: warning: backslash at end of format\n'); out = '\\'; } else if (x || y) out += UTF.decode(Uint8Array.of(x ? parseInt(x, 16) : parseInt(y, 8) & 255)); else if ('abefnrtv"\\'.includes(k)) out += { a: '\x07', b: '\b', e: '\x1b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[k] || k; else { io.out(out); out = k; io.fds.err.write(`stat: warning: unrecognized escape '${all}'\n`); }
        } else out += c;
      }
      io.out(out + (raw || form == null ? '' : '\n'));
    };
    for (const f of rest) {
      if (f === '-' && o.f) { io.err("using '-' to denote standard input does not work in file system mode"); continue; }
      const n = tryTo(() => (f === '-' ? io.fds.in.node || seen(io.fds.in.tty ? '/dev/tty' : '/dev/null') || fail('ENOENT') : get(f, !!o.L || o.f || f.endsWith('/'))));
      if (n instanceof Error) { io.err(`cannot ${o.f ? 'read file system information for' : 'statx'} ${q(f)}: ${n.message}`); continue; }
      const place = f === '-' ? '' : tryTo(() => { const w = walk(f, !!o.L || o.f); return diskOf(w); }), on1 = typeof place === 'string' ? place : '';
      if (o.f) {
        const r = room(on1), [magic, type] = MAGIC[on1] || ['1021994', 'tmpfs'], num = (v) => (spec) => shaped(spec, v, "'-0");
        const CODE = { n: (s) => shaped(s, f, '-'), i: (s) => shaped(s, on1 ? hex(0x5a17e * (DEVICE[on1][1] + 3)) : '8c2f51d07ab394e6', '-'), l: num(255), t: (s) => shaped(s, magic, '-#0'), T: (s) => shaped(s, type, '-'), b: num(r.total / 4), f: num((r.total - r.used) / 4), a: num(r.free / 4), s: num(4096), S: num(4096), c: num(r.inodes), d: num(r.inodes - r.nodes) };
        write(form ?? (o.t ? '%n %i %l %t %s %S %b %f %a %c %d\n' : '  File: %n\n    ID: %-8i Namelen: %-7l Type: %T\nBlock size: %-10s Fundamental block size: %S\nBlocks: Total: %-10b Free: %-10f Available: %a\nInodes: Total: %-10c Free: %d\n'), (k, spec) => CODE[k]?.(spec) ?? '?');
        continue;
      }
      const dev = DEVICE[on1], of = n.type === 'c' ? n.dev.split(', ').map(Number) : [0, 0], text = (v) => (s) => shaped(s, v, '-'), num = (v) => (s) => shaped(s, v, "'-0"), x16 = (v) => (s) => shaped(s, (s.match(/^[^\d.]*#/) && v ? '0x' : '') + hex(v), '-0'), time = (v) => text(strftime(FULL, v)), stamp = (v) => (s) => epoch(s, v), both = ([a, b], x) => (s, m) => (m ? num(m === 'H' ? a : b) : x ? x16(a * 256 + b) : num(a * 256 + b))(s);
      const who1 = (list, id) => core.linesOf(list).find((l) => l[2] === String(id))?.[0] ?? 'UNKNOWN';
      const CODE = {
        a: (s) => shaped(s, (/^[^\d.]*#/.test(s) && n.mode ? '0' : '') + (n.mode & 0o7777).toString(8), '-0'), A: text(rwx(n)), b: num(blocks(n) * 2), B: num(512), C: (s) => { warned = `failed to get security context of ${q(f)}: ${SAY.ENOTSUP}`; return shaped(s, '?', '-'); }, d: both(dev), D: both(dev, true), f: x16(RAWS[n.type] | n.mode), F: text(kindOf(n)), g: num(n.gid), G: text(who1('group', n.gid)), h: num(linksOf(n)), i: num(n.ino), m: text(on1 ? `/${on1}` : '/'), n: text(f), N: text(`${named(f)}${n.type === 'l' ? ` -> ${named(n.to)}` : ''}`), o: num(4096), r: both(of), R: both(of, true), s: num(sizeOf(n)), t: x16(of[0]), T: x16(of[1]), u: num(n.uid), U: text(who1('passwd', n.uid)),
        w: time(timesOf.b(n)), W: stamp(timesOf.b(n)), x: time(timesOf.a(n)), X: stamp(timesOf.a(n)), y: time(n.at), Y: stamp(n.at), z: time(timesOf.c(n)), Z: stamp(timesOf.c(n)),
      };
      write(form ?? (o.t ? '%n %s %b %f %u %g %D %i %h %t %T %X %Y %Z %W %o\n' : `${LONG}${n.type === 'c' ? '%-5h Device type: %Hr,%Lr' : '%h'}${LONG2}`), (k, spec, m) => CODE[k]?.(spec, m) ?? '?');
    }
  }

  /* ------------------------------------------------------------------
     df and du
     ------------------------------------------------------------------ */
  // in K. What you make or delete is in it
  let before = null;
  const inRam = (part) => Math.floor(core.RAM / part / 4) * 4;
  function room(name) {
    if (name === 'proc' || name === 'sys') return { total: 0, used: 0, free: 0, inodes: 0, nodes: 0 };
    const met = new Set(), sums = [0, 0], old = [0, 0];
    const go = (n, top) => { if (met.has(n)) return; met.add(n); const k = name && n.type === 'd' ? 0 : blocks(n); sums[0] += k; sums[1]++; if (!(n.made > born + 500)) { old[0] += k; old[1]++; } if (n.type === 'd') for (const [name1, x] of n.kids) if (!top || !DISKS[name1]) go(x); };
    if (name === 'dev') return { total: 4096, used: 0, free: 4096, inodes: 1019386, nodes: 547 };
    if (name && disk.kids.has(name)) for (const x of disk.kids.get(name).kids.values()) go(x); else go(disk, true);
    if (name === 'run') return { total: inRam(5), used: 1236 + sums[0], free: inRam(5) - 1236 - sums[0], inodes: 819200, nodes: 871 + sums[1] };
    if (name === 'tmp') return { total: inRam(2), used: sums[0], free: inRam(2) - sums[0], inodes: 1048576, nodes: 1 + sums[1] };
    before ||= old;
    const [k, n] = sums.map((v, i) => v - before[i]);
    return { total: 245107776, used: 63963136 + k, free: 169867264 - k, inodes: 15572992, nodes: 681264 + n };
  }
  // the last of -h, -k, -B and so on, or what a variable says, or 1K
  function unitOf(io, all, words, name) {
    const env = core.environ(), long = io.args.some((a) => a.startsWith('--b')), [k, v] = all.filter(([x]) => x === 'B' || words[x]).pop() || [];
    if (k) return sizer(io, words[k] || v, k === 'B' && !long ? '-B' : '--block-size');
    try { return sizer(io, env[name] || env.BLOCK_SIZE || env.BLOCKSIZE || ''); } catch { return sizer(io, env.POSIXLY_CORRECT != null ? '512' : '1K'); }
  }
  const FIELDS = { source: ['Filesystem', 14, true], fstype: ['Type', 4, true], itotal: ['Inodes', 5], iused: ['IUsed', 5], iavail: ['IFree', 5], ipcent: ['IUse%', 4], size: ['', 5], used: ['Used', 5], avail: ['Avail', 5], pcent: ['Use%', 4], file: ['File', 0, true], target: ['Mounted on', 0, true] };
  function df(io) {
    const [o, rest] = io.opts('aB:hHiklmPt:Tvx:α::βγδ', { all: 'a', 'block-size': 'B', 'human-readable': 'h', si: 'H', inodes: 'i', local: 'l', output: 'α', portability: 'P', 'print-type': 'T', sync: 'β', 'no-sync': 'γ', total: 'δ', type: 't', 'exclude-type': 'x' }), all = o.all || [], out = all.filter(([k]) => k === 'α').map(([, v]) => v), wanted = (key) => all.filter(([k]) => k === key).map(([, v]) => v);
    const size = unitOf(io, all, { h: 'human-readable', H: 'si', k: '1K', m: '1M' }, 'DF_BLOCK_SIZE');
    if (out.length) for (const [k, l] of [['i', '-i'], ['P', '-P'], ['T', '-T']]) if (o[k]) no(io, `options ${l} and --output are mutually exclusive`);
    const some = out.filter((v) => typeof v === 'string').flatMap((v) => v.split(',')), used = new Set();
    for (const f of some) { if (!FIELDS[f]) no(io, `option --output: field ${curly(f)} unknown`); if (used.has(f)) no(io, `option --output: field ${curly(f)} used more than once`); used.add(f); }
    const both = wanted('t').find((t) => wanted('x').includes(t));
    if (both) stop(io, `file system type ${curly(both)} both selected and excluded`);
    const cols = out.length ? (some.length ? some : Object.keys(FIELDS)) : ['source', ...(o.T ? ['fstype'] : []), ...(o.i ? ['itotal', 'iused', 'iavail', 'ipcent'] : ['size', 'used', 'avail', 'pcent']), 'target'];
    const type = (d) => (d ? { dev: 'devtmpfs', proc: 'proc', sys: 'sysfs' }[d] || 'tmpfs' : 'ext4'), wanted1 = (d) => (!wanted('t').length || wanted('t').includes(type(d))) && !wanted('x').includes(type(d));
    let list = [];
    if (rest.length) for (const f of rest) { const w = f === '/dev/practice' ? { way: [] } : tryTo(() => { const x = walk(f); return x.node ? x : fail('ENOENT'); }); if (w instanceof Error) io.err(`${ifOdd(f)}: ${w.message}`); else list.push([diskOf(w), f]); } else list = [...(o.a ? ['proc', 'sys'] : []), 'dev', 'run', '', 'tmp'].map((d) => [d, '-']);
    if (!rest.length && !o.a) list = [['', '-'], ['dev', '-'], ['run', '-'], ['tmp', '-']];
    const failed = rest.length && !list.length;
    list = list.filter(([d]) => wanted1(d));
    if (!list.length) { if (!failed) io.err('no file systems processed'); return 1; }
    const part = (a, b) => (a + b > 0 ? `${Math.ceil((a * 100) / (a + b))}%` : '-'), kb = (k) => size(k * 1024), many = (n) => (size.auto ? size(n) : String(n));
    const row = ([d, f], r = room(d), last) => ({ source: last ? 'total' : d ? { dev: 'devtmpfs', proc: 'proc', sys: 'sysfs' }[d] || 'tmpfs' : '/dev/practice', fstype: last ? '-' : type(d), itotal: many(r.inodes), iused: many(r.nodes), iavail: many(r.inodes - r.nodes), ipcent: part(r.nodes, r.inodes - r.nodes), size: kb(r.total), used: kb(r.used), avail: kb(r.free), pcent: part(r.used, r.free), file: f, target: last ? (cols.includes('source') ? '-' : 'total') : d ? `/${d}` : '/' });
    const rows = list.map((e) => row(e));
    if (o.δ) rows.push(row(['', '-'], list.map(([d]) => room(d)).reduce((a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]))), true));
    const thousand = (u) => { for (;;) { const a = u % 1000, b = u % 1024; if (a || b || !u) return !!b; u /= 1000; } }, unit = () => (o.P ? size.unit : human(size.unit, thousand(size.unit) ? 1000 : 1024).replace('.0', '') + (thousand(size.unit) ? 'B' : ''));
    const name = (c) => (c === 'size' ? (size.auto ? 'Size' : `${unit()}-blocks`) : c === 'avail' && !out.length && !size.auto ? 'Available' : c === 'pcent' && o.P && !size.auto ? 'Capacity' : FIELDS[c][0]);
    const table = [Object.fromEntries(cols.map((c) => [c, name(c)])), ...rows], wide1 = cols.map((c) => Math.max(FIELDS[c][1], ...table.map((r) => cells(r[c]))));
    table.forEach((r) => io.line(cols.map((c, i) => (!FIELDS[c][2] ? r[c].padStart(wide1[i]) : i === cols.length - 1 ? r[c] : r[c] + ' '.repeat(wide1[i] - cells(r[c])))).join(' ')));
    return failed ? 1 : undefined;
  }
  // patterns of what is left out: --exclude, as du and tar have it. A pattern fits a name, or the end of a path from a slash on
  const leaves = (patterns, more = '') => { const all = patterns.map((p) => new RegExp(`^(?:[^]*/)?${globRe(p).source.replace(/^\^/, '').replace(/\$$/, '')}${more}$`)); return (path) => all.some((re) => re.test(path)); };
  async function du(io) {
    const [o, rest] = io.opts('0aAbcd:DhHklLmPsSt:B:X:xβ:γ:δ::εζη:', { null: '0', all: 'a', 'apparent-size': 'A', bytes: 'b', 'count-links': 'l', total: 'c', 'max-depth': 'd', dereference: 'L', 'dereference-args': 'D', 'no-dereference': 'P', 'block-size': 'B', 'human-readable': 'h', summarize: 's', 'separate-dirs': 'S', threshold: 't', 'one-file-system': 'x', exclude: 'β', 'exclude-from': 'X', 'files0-from': 'γ', time: 'δ', inodes: 'ε', si: 'ζ', 'time-style': 'η' }), all = o.all || [], env = core.environ(), end = o[0] ? '\0' : '\n';
    const size = unitOf(io, all, { h: 'human-readable', ζ: 'si', k: '1K', m: '1M', b: '1' }, 'DU_BLOCK_SIZE'), many = all.filter(([k]) => k === 'd').map(([, v]) => v), wrong = many.find((v) => !/^\d+$/.test(v));
    let max = many.length ? +many[many.length - 1] : Infinity;
    if (wrong != null) no(io, `invalid maximum depth ${curly(wrong)}`);
    if (o.a && o.s) no(io, 'cannot both summarize and show all entries');
    if (o.s && o.d != null) { if (max) no(io, `warning: summarizing conflicts with --max-depth=${max}`); io.fds.err.write('du: warning: summarizing is the same as using --max-depth=0\n'); }
    if (o.s) max = 0;
    const real = o.A || o.b, only = o.t == null ? null : (o.t[0] === '-' ? -1 : 1) * (amount(o.t.replace(/^[-+]/, '')) + 1 ? amount(o.t.replace(/^[-+]/, '')) : stop(io, `invalid ${/^[-+]?\d/.test(o.t) ? 'suffix in ' : ''}${io.args.some((a) => a.startsWith('--th')) ? '--threshold' : '-t'} argument ${curly(o.t)}`));
    if (Object.is(only, -0)) stop(io, "invalid --threshold argument '-0'");
    const by = o.δ == null ? '' : o.δ === true ? 'm' : { atime: 'a', ctime: 'c', mtime: 'm' }[oneOf(io, o.δ, '--time', ['atime access use', 'ctime status'])];
    const how = (o.η ?? env.TIME_STYLE ?? '').replace(/^posix-/, ''), style = !how || how === 'locale' ? 'long-iso' : ['full-iso', 'long-iso', 'iso'].filter((w) => w.startsWith(how));
    if (by && how[0] !== '+' && style.length !== 1 && style !== 'long-iso') no(io, `${style.length ? 'ambiguous' : 'invalid'} argument ${curly(how)} for ${curly('time style')}\nValid arguments are:\n  - full-iso\n  - long-iso\n  - iso\n  - +FORMAT (e.g., +%H:%M) for a 'date'-style format`);
    const form = how[0] === '+' ? how.slice(1) : STAMPS[style] || '%Y-%m-%d';
    const out = leaves(all.flatMap(([k, v]) => { if (k === 'β') return [v]; if (k !== 'X') return []; const t = tryTo(() => read(v)); return t instanceof Error ? no(io, `${ifOdd(v)}: ${t.message}`) : t.split('\n').filter(Boolean); }));
    let names = rest;
    if (o.γ != null) { if (rest.length) throw new Usage(`du: extra operand ${curly(rest[0])}\nfile operands cannot be combined with --files0-from\n${help(io)}`, 1); const t = o.γ === '-' ? await io.stdin() : tryTo(() => read(o.γ)); if (t instanceof Error) stop(io, `cannot open ${q(o.γ)} for reading: ${t.message}`); names = t.replace(/\0$/, '').split('\0'); if (!t) names = []; }
    if (!names.length && o.γ == null) names = ['.'];
    const met = new Set(), last = (keys) => all.filter(([k]) => keys.includes(k)).pop()?.[0], follow = last('LPDH') || 'P', twice = names.length > 1 || follow !== 'P';
    const add = (a, b) => { a.size += b.size; a.nodes += b.nodes; a.at = Math.max(a.at, b.at); }, say = (e, path) => { const v = o.ε ? e.nodes : e.size; if (only == null || (only < 0 ? v <= -only : v >= only)) io.out(`${o.ε && !size.auto ? v : size(v)}\t${by ? `${strftime(form, e.at)}\t` : ''}${path}${end}`); };
    const visit = async (path, n, depth, ways) => { // what it takes, with all that is in it. null: it doesn't count
      if (n.type === 'l' && (follow === 'L' || (!depth && follow !== 'P'))) { const to = tryTo(() => get(path)); if (to instanceof Error) { io.err(`cannot access ${q(path)}`); return null; } n = to; }
      if (out(path)) return null;
      if (!o.l && (twice || (n.type !== 'd' && n.links > 1))) { if (met.has(n)) return null; met.add(n); }
      const own = { size: real ? (n.type === '-' || n.type === 'l' ? sizeOf(n) : 0) : blocks(n) * 1024, nodes: 1, at: by ? timesOf[by](n) : 0 };
      if (n.type !== 'd') { if (depth <= max && (o.a || !depth)) say(own, path); return { whole: own }; }
      const below = { size: 0, nodes: 0, at: 0 };
      if (!can(n, 4)) io.err(`cannot read directory ${q(path)}: ${SAY.EACCES}`);
      else for (const [k, x] of listed(n).sort((a, b) => (follow === 'L' ? (a[1].type === 'l') - (b[1].type === 'l') : 0))) {
        if (!can(n, 1)) { io.err(`cannot access ${q(joined(path, k))}: ${SAY.EACCES}`); continue; }
        if (o.x && n === disk && DISKS[k]) continue;
        if (ways.includes(x)) continue;
        const e = await visit(joined(path, k), x, depth + 1, [...ways, n]);
        if (!e) continue;
        add(x.type === 'd' && o.S ? below : own, e.whole);
      }
      await breathe();
      if (depth <= max) say(own, path);
      const whole = { ...own };
      add(whole, below);
      return { whole };
    };
    const sum = { size: 0, nodes: 0, at: 0 };
    for (const [i, f] of names.entries()) {
      if (!f) { io.err(`${o.γ != null ? `${o.γ}:${i + 1}: ` : ''}invalid zero-length file name`); continue; }
      const n = tryTo(() => get(f, f.endsWith('/')));
      if (n instanceof Error) { io.err(`cannot access ${q(f)}: ${n.message}`); continue; }
      const e = await visit(f, n, 0, []);
      if (e) add(sum, e.whole);
    }
    if (o.c) say(sum, 'total');
  }

  /* ------------------------------------------------------------------
     tree
     ------------------------------------------------------------------ */
  const TREE = { a: 'a', d: 'd', f: 'f', g: 'g', h: 'h', i: 'i', l: 'l', n: 'n', p: 'p', q: 'q', r: 'r', s: 's', u: 'u', x: 'x', A: '', C: 'C', D: 'D', F: 'F', J: 'J', N: 'N', Q: 'Q', S: 'cp437', X: 'X' }, TREES = { 'dirsfirst': 1, 'filesfirst': 1, 'matchdirs': 1, 'metafirst': 1, 'ignore-case': 1, 'inodes': 1, 'device': 1, 'si': 1, 'du': 1, 'prune': 1, 'noreport': 1, 'gitignore': 1, 'opt-toggle': 1, 'fflinks': 1 }, BY = ['name', 'version', 'size', 'mtime', 'ctime', 'none'];
  const TREEHELP = `usage: tree [-acdfghilnpqrstuvxACDFJQNSUX] [-L level [-R]] [-H [-]baseHREF]
\t[-T title] [-o filename] [-P pattern] [-I pattern] [--gitignore]
\t[--gitfile[=]file] [--matchdirs] [--metafirst] [--ignore-case]
\t[--nolinks] [--hintro[=]file] [--houtro[=]file] [--inodes] [--device]
\t[--sort[=]name] [--dirsfirst] [--filesfirst] [--filelimit[=]#] [--si]
\t[--du] [--prune] [--charset[=]X] [--timefmt[=]format] [--fromfile]
\t[--fromtabfile] [--fflinks] [--info] [--infofile[=]file] [--noreport]
\t[--hyperlink] [--scheme[=]schema] [--authority[=]host] [--opt-toggle]
\t[--compress[=]#] [--condense] [--version] [--help] [--acl] [--selinux]
\t[--] [directory ...]
`;
  const versed = (a, b) => { // strverscmp: digits count as numbers, and capitals come before small letters
    const x = a.match(/\d+|\D/g) || [], y = b.match(/\d+|\D/g) || [];
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
      const s = x[i] ?? '', t = y[i] ?? '';
      if (s === t) continue;
      if (/^\d/.test(s) && /^\d/.test(t)) { if (s[0] === '0' || t[0] === '0') return s < t ? -1 : 1; return s - t || (s < t ? -1 : 1); }
      return s < t ? -1 : 1;
    }
    return 0;
  };
  // patterns, more than one between | too. * stops at a slash, ** doesn't, a/ is only for directories, and one with a slash in it is about the path
  function treePatterns(list, flags) {
    const all = list.flatMap((p) => p.split('|')).map((p) => { const only = p.length > 1 && p.endsWith('/'), t = p.replace(/(.)\/$/, '$1'), src = globRe(t.replace(/\*\*/g, '\x02')).source.replace(/\[\^\]\*|\[\\s\\S\]\*|\.\*/g, '[^/]*').replace(/\x02/g, '[^]*'); return { only, deep: t.includes('/'), re: new RegExp(src, flags) }; });
    return (name, path, dir) => all.some((p) => (dir || !p.only) && p.re.test(p.deep ? path : name));
  }
  function tree(io, args) {
    const o = {}, rest = [], sayNo = (text) => { throw new Usage(`tree: ${text}\n`, 1); }, only = [], not = [];
    let by = 'name', level = Infinity, limit = 0, stamp = '', charset = '', to = null;
    const wants = { L: 'L', P: 'P', I: 'I', o: 'o', H: 'H', T: 'T', R: 'R', '--filelimit': 'limit', '--timefmt': 'stamp', '--charset': 'charset', '--sort': 'sort', '--gitfile': 'x', '--infofile': 'x', '--compress': 'dull' };
    const set = (k) => { o[k] = !(o['opt-toggle'] && o[k]); };
    const take = (k, v) => {
      if (k === 'L') { level = /^\d+$/.test(v) ? +v : 0; if (!level) sayNo('Invalid level, must be greater than 0.'); } else if (k === 'P') only.push(v); else if (k === 'I') not.push(v); else if (k === 'o') to = v; else if (k === 'limit') limit = +v || 0;
      else if (k === 'stamp') { stamp = v; o.D = true; } else if (k === 'charset') charset = v; else if (k === 'sort') { by = BY.find((w) => w.startsWith(v.toLowerCase())) || sayNo(`Sort type '${v}' not valid, should be one of: ${BY.join(',')}`); } else if (k !== 'dull') sayNo(`${k === 'x' ? 'that' : `-${k}`} is not in this practice shell`);
    };
    for (let i = 0, plain = false; i < args.length; i++) {
      const a = args[i];
      if (plain || a[0] !== '-' || a === '-') { rest.push(a); continue; }
      if (a === '--') { plain = true; continue; }
      if (a === '--help') { io.out(manual('tree')); return 0; }
      if (a.startsWith('--')) {
        const [k, v] = [a.replace(/=[^]*/, ''), a.includes('=') ? a.slice(a.indexOf('=') + 1) : null];
        if (wants[k]) { if (v == null && i + 1 >= args.length) sayNo(`Missing argument to ${k}${k === '--sort' ? '' : '='} option.`); take(wants[k], v ?? args[++i]); } else if (TREES[k.slice(2)] && v == null) set(k.slice(2)); else if (/^--(from(tab)?file|info|hyperlink|hintro|houtro|scheme|authority|condense|nolinks|acl|selinux)$/.test(k)) sayNo(`${k} is not in this practice shell`); else throw new Usage(`tree: Invalid argument \`${a}'.\n${TREEHELP}`, 1);
        continue;
      }
      for (let j = 1; j < a.length; j++) {
        const c = a[j];
        if (wants[c]) { const v = a.slice(j + 1) && c === 'L' && /^\d+$/.test(a.slice(j + 1)) ? a.slice(j + 1) : args[++i]; if (v == null) sayNo(`Missing argument to -${c} option.`); take(wants[c], v); if (c === 'L' && a.slice(j + 1) === v) break; continue; }
        if ('tcvU'.includes(c)) { by = { t: 'mtime', c: 'ctime', v: 'version', U: 'none' }[c]; o.c ||= c === 'c'; } else if (TREE[c] != null) set(TREE[c]); else throw new Usage(`tree: Invalid argument -\`${c}'.\n${TREEHELP}`, 1);
      }
    }
    let out = io.out;
    if (to != null) { const n = tryTo(() => open(to)); if (n instanceof Error) sayNo(`invalid filename '${to}'`); const s = sink(n); out = (t) => s.write(t); }
    const colours = o.C || (io.tty && to == null && !o.n), ink = colours ? palette(io, true) : null, cased = o['ignore-case'] ? 'i' : '', wanted = treePatterns(only, cased), unwanted = treePatterns(not, cased), now = clock();
    const LINES = o.cp437 ? ['\udcc3\udcc4\udcc4 ', '\udcc0\udcc4\udcc4 ', '\udcb3   ', '    '] : (charset && !/^utf-?8$/i.test(charset)) ? ['|-- ', '`-- ', '|   ', '    '] : ['├── ', '└── ', '│\u00a0\u00a0 ', '    '];
    const spell = (s) => { const t = o.N ? s : [...s].map((c) => (!unseen(c) ? c : o.q ? '?' : [...utf(c)].length > 1 && !/[\udc80-\udcff]/.test(c) ? c : `\\${(c.charCodeAt(0) & 255).toString(8).padStart(3, '0')}`)).join(''); return o.Q ? `"${t}"` : t; };
    const size = (n, long) => { if (!o.h && !o.si) return ` ${String(n).padStart(11)}`; const u = o.si ? 1000 : 1024; if (n < u) return ` ${String(n).padStart(4)}`; let i = 1; for (; n >= u * u; i++) n = Math.floor(n / u); const v = n / u; return ` ${(v >= 10 ? v.toFixed(0) : v.toFixed(1)).padStart(3)}${(o.si ? 'dkMGTPEZY' : 'BKMGTPEZY')[i]}${long || ''}`; };
    const when = (t) => (stamp ? strftime(stamp, t) : strftime(t > now || t + 6 * 31 * DAY < now ? '%b %e  %Y' : '%b %e %R', t));
    const meta = (e) => { const { n } = e, s = (o.inodes ? ` ${String(n.ino).padStart(7)}` : '') + (o.device ? ` ${String(65027).padStart(3)}` : '') + (o.p ? ` ${rwx(n)}` : '') + (o.u ? ` ${owner(n.uid).slice(0, 32).padEnd(8)}` : '') + (o.g ? ` ${group(n.gid).slice(0, 32).padEnd(8)}` : '') + (o.s || o.h || o.si || o.du ? size(e.size) : '') + (o.D ? ` ${when(o.c ? timesOf.c(n) : n.at)}` : ''); return s && `[${s.slice(1)}]  `; };
    const SORT = { name: (a, b) => byName(a.name, b.name), version: (a, b) => versed(a.name, b.name), size: (a, b) => b.size - a.size || byName(a.name, b.name), mtime: (a, b) => Math.floor(a.n.at / 1000) - Math.floor(b.n.at / 1000) || byName(a.name, b.name), ctime: (a, b) => Math.floor(timesOf.c(a.n) / 1000) - Math.floor(timesOf.c(b.n) / 1000) || byName(a.name, b.name) };
    // what is in a directory. up: the directories it is in. hits: --matchdirs, and one of those fits already. rules: from .gitignore
    const inside = (n, path, depth, up, hits, rules) => {
      if (o.gitignore && n.kids.get('.gitignore')) { const own = read(joined(path, '.gitignore')).split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l && l[0] !== '#').map((l) => { const no1 = l[0] === '!', p = l.replace(/^!/, ''), deep = p.replace(/\/$/, '').includes('/'); return { no1, base: path, fits: treePatterns([p.replace(/^\//, '')], ''), deep }; }); rules = [...rules, ...own]; }
      let list = [...n.kids].map(([name, x]) => { const at = joined(path, name), t = x.type === 'l' ? tryTo(() => get(at)) : null, goal = t && !(t instanceof Error) ? t : null; return { name, n: x, goal, at, dir: (goal || x).type === 'd', size: sizeOf(x), hit: hits }; });
      list = list.filter((e) => {
        if (!o.a && e.name[0] === '.') return false;
        if (o.d && !e.dir) return false;
        const rel = e.at.replace(/^\.\//, ''), walks = e.n.type === 'd' || (o.l && e.dir);
        if (only.length && !hits) { const fit = wanted(e.name, rel, e.dir); if (walks) { if (o.matchdirs && fit) e.hit = true; } else if (!fit) return false; }
        if (not.length && unwanted(e.name, rel, e.dir)) return false;
        const rule = rules.filter((r) => r.fits(e.name, e.at.slice(r.base.length).replace(/^\//, ''), e.n.type === 'd')).pop();
        return !rule || rule.no1;
      });
      if (limit && list.length > limit) return { many: list.length };
      for (const e of list) {
        const walks = e.n.type === 'd' || (o.l && e.dir), goal = e.goal || e.n;
        if (!walks || (o.x && diskOf(tryTo(() => walk(e.at))) !== diskOf(walk(path)))) continue;
        if (depth + 1 > level) continue;
        if (up.includes(goal)) { e.err = 'recursive, not followed'; continue; }
        if (!can(goal, 4)) { e.err = 'error opening dir'; io.code = 2; continue; }
        const more = inside(goal, e.at, depth + 1, [...up, goal], e.hit, rules);
        if (more.many) e.err = `${more.many} entries exceeds filelimit, not opening dir`; else e.kids = more;
        if (o.du && e.kids) e.size += e.kids.reduce((s, k) => s + k.size, 0);
      }
      if (o.prune && !o.d) list = list.filter((e) => !e.dir || e.kids?.length);
      if (by !== 'none') list.sort((a, b) => SORT[by](a, b) * (o.r ? -1 : 1));
      if (o.dirsfirst || o.filesfirst) list.sort((a, b) => (o.dirsfirst ? b.dir - a.dir : a.dir - b.dir));
      return can(n, 1) ? list : [];
    };
    let dirs = 0, files = 0, total = 0;
    const tail = (n) => (!o.F ? '' : n.type === 'd' ? '/' : n.type === 'l' ? '@' : n.type === '-' && n.mode & 0o111 ? '*' : ''), painted = (e, text) => { const c = ink?.(e.n, base(e.name), e.goal); return c ? `\x1b[${c}m${text}\x1b[0m` : text; }, goalOf = (e) => { const c = e.goal ? ink?.(e.goal, e.n.to) : ink?.none, t = spell(e.n.to); return ` -> ${c ? `\x1b[${c}m${t}\x1b[0m` : t}${e.goal ? tail(e.goal) : ''}`; };
    const roots = (rest.length ? rest : ['.']).map((f) => {
      const n = tryTo(() => get(f)), was = tryTo(() => get(f, f.endsWith('/')));
      if (n instanceof Error) { io.code = 2; return { name: f, n: null, err: 'error opening dir' }; }
      const e = { name: f, n: n.type === 'd' ? n : was instanceof Error ? n : was, goal: was.type === 'l' ? n : null, size: sizeOf(n) };
      if (n.type !== 'd' || !can(n, 4)) { e.err = 'error opening dir'; if (n.type !== 'd' || !can(n, 4)) files++; return e; }
      const kids = inside(n, f, 1, [n], false, []);
      if (kids.many) { e.err = `${kids.many} entries exceeds filelimit, not opening dir`; dirs++; } else e.kids = kids;
      if (o.du && e.kids) e.size += e.kids.reduce((s, k) => s + k.size, 0);
      if (e.kids?.length) dirs++;
      return e;
    });
    total = roots.reduce((s, e) => s + (e.size || 0), 0);
    const count = (e) => { if (e.dir) dirs++; else files++; };
    if (o.J || o.X) {
      const typed = (n) => (!n ? 'unknown' : { d: 'directory', l: 'link', c: 'char' }[n.type] || 'file'), esc = o.J ? (s) => JSON.stringify(s) : (s) => `"${s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])}"`;
      const about = (e) => { const { n } = e, list = [['name', esc(e.name)]]; if (!n) return list; if (n.type === 'l') list.push(['target', esc(n.to)]); if (o.inodes) list.push(['inode', o.J ? n.ino : `"${n.ino}"`]); if (o.device) list.push(['dev', o.J ? 65027 : '"65027"']); if (o.p) list.push(['mode', `"${(n.mode & 0o7777).toString(8).padStart(4, '0')}"`], ['prot', `"${rwx(n)}"`]); if (o.u) list.push(['user', `"${owner(n.uid)}"`]); if (o.g) list.push(['group', `"${group(n.gid)}"`]); if (o.s || o.h || o.si || o.du) list.push(['size', o.J ? e.size : `"${e.size}"`]); if (o.D) list.push(['time', `"${when(n.at)}"`]); return list; };
      const json = (e, pad, last, top) => {
        if (!top) count(e);
        const kids = e.kids, head1 = `${pad}{"type":"${typed(e.n)}",${about(e).map(([k, v]) => `"${k}":${v}`).join(',')}`;
        if (!kids?.length && !e.err) { out(`${head1}}${last ? '' : ','}\n`); return; }
        if (e.err) { out(`${head1},"contents":[{"error": ${JSON.stringify(e.err)}}\n${pad}]}${last ? '' : ','}\n`); return; }
        out(`${head1},"contents":[\n`);
        kids.forEach((k, i) => json(k, `${pad}    `, i === kids.length - 1));
        out(`${pad}]}${last ? '' : ','}\n`);
      };
      const xml = (e, pad, top) => {
        if (!top) count(e);
        const t = typed(e.n), head1 = `${pad}<${t} ${about(e).map(([k, v]) => `${k}=${v}`).join(' ')}>`;
        if (e.err) out(`${head1}<error>${e.err}</error>\n${pad}</${t}>\n`); else if (!e.kids?.length && !(top && e.kids)) out(`${head1}</${t}>\n`); else { out(`${head1}\n`); e.kids.forEach((k) => xml(k, `${pad}    `)); out(`${pad}</${t}>\n`); }
      };
      if (o.J) { out('[\n'); roots.forEach((e, i) => json(e, '    ', i === roots.length - 1, true)); if (!o.noreport) out(`,    {"type":"report"${o.du ? `,"size":${total}` : ''},"directories":${dirs}${o.d ? '' : `,"files":${files}`}}\n`); out(']\n'); } else { out('<?xml version="1.0" encoding="UTF-8"?>\n<tree>\n'); roots.forEach((e) => xml(e, '    ', true)); if (!o.noreport) out(`    <report>\n${o.du ? `        <size>${total}</size>\n` : ''}        <directories>${dirs}</directories>\n${o.d ? '' : `        <files>${files}</files>\n`}    </report>\n`); out('</tree>\n'); }
      return io.code;
    }
    const row = (e, before) => {
      const label = o.f && e.at ? e.at : e.name, info = e.n ? meta(e) : '';
      out(`${o.metafirst ? info + before : before + info}${e.n ? painted(e, spell(label)) : spell(label)}${e.n?.type === 'l' && e.at ? goalOf(e) : e.n ? tail(e.n) : ''}${e.err ? `  [${e.err}]` : ''}\n`);
    };
    const show = (kids, before) => kids.forEach((e, i) => {
      const last = i === kids.length - 1;
      count(e);
      row(e, o.i ? '' : before + LINES[last ? 1 : 0]);
      if (e.kids) show(e.kids, before + LINES[last ? 3 : 2]);
    });
    for (const e of roots) { row(e, ''); if (e.kids) show(e.kids, ''); }
    if (!o.noreport) out(`\n${o.du ? `${size(total)}${o.h || o.si ? '' : ' bytes'} used in ` : ''}${dirs} director${dirs === 1 ? 'y' : 'ies'}${o.d ? '' : `, ${files} file${files === 1 ? '' : 's'}`}\n`);
    return io.code;
  }

  /* ------------------------------------------------------------------
     find
     ------------------------------------------------------------------ */
  const SYNTAXES = ['findutils-default', 'awk', 'ed', 'egrep', 'emacs', 'gnu-awk', 'grep', 'posix-awk', 'posix-basic', 'posix-egrep', 'posix-extended', 'posix-minimal-basic', 'sed'];
  async function find(io, given) {
    const sh = core.sh, args = [...given], from = [], bad = (text) => { throw new Usage(`find: ${text}\n`, 1); }, say = (path, why) => io.err(`${curly(path)}: ${why}`), warn = (text) => { if (warns) io.fds.err.write(`find: warning: ${text}\n`); };
    let follow = 'P', act = false, late = false, asked = false, min = 0, max = Infinity, here = false, warns = !!io.fds.in.tty, day0 = 0, syntax = 'findutils-default', list = null, done = false, before = '', first = null;
    const ends = [], outs = new Map(), now = clock();
    while (args.length && /^-([HLP]|D.*|O.*)$/.test(args[0])) { const a = args.shift(); if (/^-[HLP]$/.test(a)) follow = a[1]; else if (a === '-D') args.shift(); }
    if (args[0] === '--') args.shift();
    while (args.length && !/^(-.[^]*|[(!])$/.test(args[0])) from.push(args.shift());
    const value = (k) => { if (!args.length) bad(`missing argument to \`${k}'`); return args.shift(); };
    const number = (v, k) => { const m = v.match(/^([-+]?)(\d+(?:\.\d+)?)$/) || bad(k === '-uid' || k === '-gid' ? `non-numeric argument to ${k}: ${curly(v)}` : `invalid argument \`${v}' to \`${k}'`), n = +m[2]; return (x) => (m[1] === '+' ? x > n : m[1] === '-' ? x < n : x === n); };
    const like = (s, i) => { const re = globRe(s); return i ? new RegExp(re.source, 'iu') : re; }, whole = (n) => (n.type === 'd' && !n.kids.size) || (n.type === '-' && !sizeOf(n));
    const goal = (e) => { if (e.n.type !== 'l') return e.n; const t = tryTo(() => get(e.path)); return t instanceof Error ? null : t; };
    const letters = (v, k) => { if (!v) bad(`Arguments to ${k} should contain at least one letter`); return v.split(',').map((c) => { if (c.length > 1) bad(/^[bcdflpsD]/.test(c) ? `Must separate multiple arguments to ${k} using: ','` : `Unknown argument to ${k}: ${c[0]}`); return /^[bcdflpsD]$/.test(c) ? c.replace('f', '-') : bad(c ? `Unknown argument to ${k}: ${c}` : `Last file type in list argument to ${k} is missing, i.e., list is ending on: ','`); }); };
    const window1 = (key, unit) => (v, k) => { // -mtime 2: from 2 to 3 days ago. -mmin 2: in the minute before the last one
      const [, sign, n] = v.match(/^([-+]?)(\d+(?:\.\d+)?)$/) || bad(`invalid argument \`${v}' to \`${k}'`), start = day0 || now;
      return (e) => { const old = (start - timesOf[key](e.n)) / unit; return sign === '-' ? old < +n : unit === DAY ? (sign ? old >= +n + 1 : old >= +n && old < +n + 1) : sign ? old > +n : old > n - 1 && old <= +n; };
    };
    const than = (key, at) => (e) => timesOf[key](e.n) > at, fileOf = (v) => { const n = tryTo(() => get(v, follow !== 'P')); return n instanceof Error ? bad(`${curly(v)}: ${n.message}`) : n; };
    const rights = (v) => { const kind = /^[-/]/.test(v) ? v[0] : '', m = /^\+[0-7]/.test(v) ? null : modes(kind ? v.slice(1) : v); if (!m) bad(`invalid file mode ${curly(v)}`); const want = turn(0, false, 0, m), dirs = turn(0, true, 0, m); return (e) => { const w = e.n.type === 'd' ? dirs : want, has = e.n.mode & 0o7777; return kind === '-' ? (has & w) === w : kind ? !w || !!(has & w) : has === w; }; };
    const user = (file, k) => (v) => { const id = idOf(file, v); return Number.isNaN(id) ? bad(`invalid ${file === 'passwd' ? 'user name or UID' : 'group name or GID'} argument to ${k}: ${curly(v)}`) : (e) => e.n[file === 'passwd' ? 'uid' : 'gid'] === id; };
    const regex = (i) => (v) => { const p = (() => { try { return new Pattern(v, { more: /awk|egrep|extended/.test(syntax), by: 'grep', whole: 'line', i }); } catch (e) { if (e instanceof Usage) bad(`failed to compile regular expression '${v}': ${/^Unmatched \[/.test(e.message) ? 'Invalid regular expression' : e.message.trim()}`); throw e; } })(); return (e) => p.test(e.path); };
    const TEST = {
      name: (v) => { if (v.includes('/') && v !== '/') warn(`${curly('-name')} matches against basenames only, but the given pattern contains a directory separator (${curly('/')}), thus the expression will evaluate to false all the time.  Did you mean ${curly('-wholename')}?`); const re = like(v); return (e) => re.test(e.name); }, iname: (v) => { const re = like(v, true); return (e) => re.test(e.name); },
      path: (v) => { const re = like(v); return (e) => re.test(e.path); }, ipath: (v) => { const re = like(v, true); return (e) => re.test(e.path); }, lname: (v) => { const re = like(v); return (e) => e.n.type === 'l' && re.test(e.n.to); }, ilname: (v) => { const re = like(v, true); return (e) => e.n.type === 'l' && re.test(e.n.to); },
      regex: regex(false), iregex: regex(true),
      type: (v, k) => { const l = letters(v, k); return (e) => l.includes(e.n.type); }, xtype: (v, k) => { const l = letters(v, k); return (e) => { const t = follow === 'L' ? seen(e.path, false) : goal(e); return l.includes(t ? t.type : 'l'); }; },
      size: (v) => { const [, sign, n, u] = v.match(/^([-+]?)(\d+)([bcwkMG]?)$/) || bad(/[\dbcwkMG]$/.test(v) ? `Invalid argument \`${v}' to -size` : `invalid -size type \`${v.slice(-1)}'`), by = { b: 512, c: 1, w: 2, k: 1024, M: 1048576, G: 1073741824 }[u || 'b']; return (e) => { const x = Math.ceil(sizeOf(e.n) / by); return sign === '+' ? x > n : sign ? x < n : x === +n; }; },
      mtime: window1('m', DAY), atime: window1('a', DAY), ctime: window1('c', DAY), mmin: window1('m', 6e4), amin: window1('a', 6e4), cmin: window1('c', 6e4), used: (v, k) => { const is = number(v, k); return (e) => { const x = (timesOf.a(e.n) - timesOf.c(e.n)) / DAY; return x > 0 && is(Math.ceil(x)); }; },
      newer: (v) => than('m', fileOf(v).at), anewer: (v) => than('a', fileOf(v).at), cnewer: (v) => than('c', fileOf(v).at),
      user: user('passwd', '-user'), group: user('group', '-group'), uid: (v, k) => { const is = number(v, k); return (e) => is(e.n.uid); }, gid: (v, k) => { const is = number(v, k); return (e) => is(e.n.gid); },
      perm: rights, links: (v, k) => { const is = number(v, k); return (e) => is(linksOf(e.n)); }, inum: (v, k) => { const is = number(v, k); return (e) => is(e.n.ino); }, samefile: (v) => { const n = fileOf(v); return (e) => e.n === n; },
      fstype: (v) => (e) => fsOf(e.path) === v,
    };
    Object.assign(TEST, { wholename: TEST.path, iwholename: TEST.ipath });
    const PLAIN = {
      true: () => true, false: () => false, empty: (e) => whole(e.n), readable: (e) => { const n = goal(e); return !!n && can(n, 4); }, writable: (e) => { const n = goal(e); return !!n && can(n, 2); }, executable: (e) => { const n = goal(e); return !!n && can(n, 1); }, nouser: (e) => owner(e.n.uid) === String(e.n.uid), nogroup: (e) => group(e.n.gid) === String(e.n.gid),
      prune: (e) => { e.pruned = !late; return true; }, quit: () => { done = true; return true; },
    };
    const fsOf = (path) => { const d = tryTo(() => diskOf(walk(path, false))); return !d ? 'ext4' : { dev: 'devtmpfs', proc: 'proc', sys: 'sysfs' }[d] || 'tmpfs'; };
    const shown = (s) => (io.tty ? [...s].map((c) => (unseen(c) ? '?' : c)).join('') : s), toFile = (f) => { if (!outs.has(f)) { const n = tryTo(() => open(f)); if (n instanceof Error) bad(`${curly(f)}: ${n.message}`); const s = sink(n); outs.set(f, (t) => s.write(t)); } return outs.get(f); };
    const listing = (out) => (e) => { const { n } = e, far = now - n.at > 15778476e3 || n.at > now, esc = (s) => [...s].map((c) => ({ ' ': '\\ ', '\n': '\\n', '\t': '\\t', '\\': '\\\\', '"': '\\"' })[c] || (unseen(c) ? `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}` : c)).join(''); out(`${String(n.ino).padStart(9)} ${String(blocks(n)).padStart(6)} ${rwx(n)} ${String(linksOf(n)).padStart(3)} ${owner(n.uid).padEnd(8)} ${group(n.gid).padEnd(8)} ${(n.type === 'c' ? n.dev.split(', ').map((d) => d.padStart(3)).join(', ') : String(sizeOf(n))).padStart(8)} ${strftime(far ? '%b %e  %Y' : '%b %e %H:%M', n.at)} ${esc(e.path)}${n.type === 'l' ? ` -> ${esc(n.to)}` : ''}\n`); return true; };
    // -printf: made of pieces, each a text or a function of the file
    const printf = (text, out) => {
      const parts = [], tail = (t) => `.${String(((t % 1000) + 1000) % 1000).padStart(3, '0')}0000000`;
      const moment = (c, t) => (c === '@' ? Math.floor(t / 1000) + tail(t) : c === '+' ? strftime('%Y-%m-%d+%H:%M:%S', t) + tail(t) : c === 'S' || c === 'T' ? strftime(`%${c}`, t) + tail(t) : c === 'X' ? strftime('%X', t).replace(/(\d\d:\d\d:\d\d)/, `$1${tail(t)}`) : /[aAbBcdDFhHIjklmMnprstuUVwWxyYZG]/.test(c) ? strftime(`%${c}`, t) : `%${c}`);
      const whole1 = (t) => strftime('%a %b %e %H:%M:%S', t) + tail(t) + strftime(' %Y', t);
      const FIELD = {
        a: (e) => whole1(timesOf.a(e.n)), c: (e) => whole1(timesOf.c(e.n)), t: (e) => whole1(e.n.at), b: (e) => blocks(e.n) * 2, d: (e) => e.depth, D: (e) => { const [x, y] = DEVICE[tryTo(() => diskOf(walk(e.path, false)))] || DEVICE['']; return x * 256 + y; }, f: (e) => e.path.replace(/(.)\/\/+$/, '$1/').match(/[^/]*\/?$/)[0], F: (e) => fsOf(e.path), g: (e) => group(e.n.gid), G: (e) => e.n.gid, h: (e) => (e.path.includes('/') ? e.path.slice(0, e.path.lastIndexOf('/')) : '.'), H: (e) => e.top, i: (e) => e.n.ino, k: (e) => blocks(e.n), l: (e) => e.n.to || '', m: (e) => (e.n.mode & 0o7777).toString(8), M: (e) => rwx(e.n), n: (e) => linksOf(e.n), p: (e) => e.path, P: (e) => e.path.slice(e.top.length).replace(/^\//, ''), s: (e) => sizeOf(e.n), S: (e) => (sizeOf(e.n) ? String(+((blocks(e.n) * 1024) / sizeOf(e.n)).toPrecision(6)) : '1'), u: (e) => owner(e.n.uid), U: (e) => e.n.uid, y: (e) => e.n.type.replace('-', 'f'), Y: (e) => { if (e.n.type !== 'l') return e.n.type.replace('-', 'f'); const t = tryTo(() => get(e.path)); return t instanceof Error ? { ENOENT: 'N', ENOTDIR: 'N', ELOOP: 'L' }[t.code] || '?' : t.type.replace('-', 'f'); }, Z: (e) => { io.err(`getfilecon failed: ${curly(e.path)}: ${SAY.ENOTSUP}`); return ''; },
      };
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '\\') {
          const [all, , oct] = text.slice(i).match(/^\\(([0-7]{1,3})|[^])?/), k = all[1];
          i += all.length - 1;
          if (k === 'c') { parts.push(null); break; }
          if (oct) parts.push(UTF.decode(Uint8Array.of(parseInt(oct, 8) & 255))); else if (k && 'abfnrtv\\'.includes(k)) parts.push({ a: '\x07', b: '\b', f: '\f', n: '\n', r: '\r', t: '\t', v: '\v' }[k] || k); else { io.fds.err.write(k ? `find: warning: unrecognized escape \`${all}'\n` : 'find: warning: escape `\\\' followed by nothing at all\n'); parts.push(all); }
        } else if (c === '%') {
          const spec = text.slice(i + 1).match(/^[-+ #0]*\d*(\.\d*)?/)[0];
          i += spec.length + 1;
          const k = text[i];
          if (k == null) bad('error: % at end of format string');
          if (k === '%') { parts.push('%'); continue; }
          if (/[ABCT]/.test(k)) { const w = text[++i]; if (w == null) bad(`error: % at end of format string`); const key = { A: 'a', B: 'b', C: 'c', T: 'm' }[k]; parts.push((e) => shaped(spec, moment(w, timesOf[key](e.n)), '-')); continue; }
          if (!FIELD[k]) { io.fds.err.write(`find: warning: unrecognized format directive \`%${k}'\n`); parts.push(`%${spec}${k}`); continue; }
          parts.push((e) => shaped(spec, k === 'd' ? e.depth : String(FIELD[k](e)), k === 'd' ? '-+ 0' : k === 'm' ? '-0' : '-'));
        } else parts.push(c);
      }
      return (e) => { for (const p of parts) { if (p == null) break; out(typeof p === 'string' ? p : p(e)); } return true; };
    };
    // -exec and its brothers. inDir: it runs where the file is
    const exec = (k) => {
      const inDir = k.endsWith('dir'), asks = k.startsWith('-ok');
      let end = args.findIndex((a, i) => a === ';' || (a === '+' && !asks && args[i - 1] === '{}'));
      if (end < 1) bad(`missing argument to \`${k}'`);
      const cmd = args.splice(0, end), many = args.shift() === '+', run = async (argv) => { if (!argv[0].includes('/') && !lookUp(argv[0]) && !HINTS.some((h) => h(argv[0], []))) { say(argv[0], SAY.ENOENT); io.code = 0; return 127; } return io.run(argv); };
      act = true;
      const within = async (dir, what) => { const was = sh.cwd; try { if (dir) sh.cwd = canonical(dir); return await what(); } finally { sh.cwd = was; } }, nameIn = (e) => (e.path === '/' ? '/' : `./${e.name}`), up = (e) => (e.path.replace(/(.)\/+$/, '$1').includes('/') ? e.path.replace(/(.)\/+$/, '$1').replace(/\/[^/]*$/, '') || '/' : '.');
      if (many) {
        if (cmd.slice(0, -1).some((a) => a.includes('{}'))) bad(`Only one instance of {} is supported with ${k} ... +`);
        const heaps = new Map(), flush = async () => { for (const [dir, files] of heaps) if (await within(dir || null, () => run([...cmd.slice(0, -1), ...files]))) io.code = 1; heaps.clear(); };
        ends.push(flush);
        return (e) => { const dir = inDir ? up(e) : ''; if (!heaps.has(dir)) heaps.set(dir, []); heaps.get(dir).push(inDir ? nameIn(e) : e.path); return true; };
      }
      return async (e) => {
        if (asks && !/^y/i.test(await io.ask(`< ${cmd[0]} ... ${e.path} > ? `))) return false;
        const code = io.code, fine = !(await within(inDir ? up(e) : null, () => run(cmd.map((a) => a.split('{}').join(inDir ? nameIn(e) : e.path)))));
        io.code = code;
        return fine;
      };
    };
    const ACTION = {
      print: () => (e) => { io.line(shown(e.path)); return true; }, print0: () => (e) => { io.out(`${e.path}\0`); return true; }, ls: () => listing(io.out), printf: (k) => printf(value(k), io.out),
      fprint: (k) => { const out = toFile(value(k)); return (e) => { out(`${e.path}\n`); return true; }; }, fprint0: (k) => { const out = toFile(value(k)); return (e) => { out(`${e.path}\0`); return true; }; }, fls: (k) => listing(toFile(value(k))), fprintf: (k) => { const f = value(k), t = value(k), out = toFile(f); return printf(t, out); },
      delete: () => { late = true; return (e) => { if (e.path === '.') return true; const x = tryTo(() => { const w = walk(e.path, false); if (w.node?.type === 'd' && w.node.kids.size) fail('ENOTEMPTY'); if (!w.node) fail('ENOENT'); drop(w.dir, w.name); }); if (x instanceof Error) io.err(`cannot delete ${curly(e.path)}: ${x.message}`); return !(x instanceof Error); }; },
      exec, execdir: exec, ok: exec, okdir: exec,
    };
    const ops = /^(-o|-or|-a|-and|,|\))$/;
    const comma = (deep) => { let a = or(deep); while (args[0] === ',') { const k = args.shift(); if (!args.length) bad(`expected an expression after '${k}'`); const x = a, y = or(deep); a = async (e) => { await x(e); return y(e); }; } return a; };
    const or = (deep) => { let a = and(deep); while (/^-(o|or)$/.test(args[0] ?? '')) { const k = args.shift(); if (!args.length) bad(`expected an expression after '${k}'`); const x = a, y = and(deep); a = async (e) => (await x(e)) || y(e); } return a; };
    const and = (deep) => { let a = not(deep); while (args.length && !/^(-o|-or|,)$/.test(args[0]) && !(args[0] === ')' && (deep || bad("you have too many ')'")))) { if (/^-(a|and)$/.test(args[0])) { const k = args.shift(); if (!args.length) bad(`expected an expression after '${k}'`); } const x = a, y = not(deep); a = async (e) => (await x(e)) && y(e); } return a; };
    const global = (k) => { if (first && warns) warn(`you have specified the global option ${k} after the argument ${first}, but global options are not positional, i.e., ${k} affects tests specified before it as well as those specified after it.  Please specify global options before other arguments.`); return () => true; };
    const not = (deep) => {
      const k = args.shift();
      if (ops.test(k)) bad(k === ')' ? (deep && before === '(' ? 'invalid expression; empty parentheses are not allowed.' : "invalid expression; you have too many ')'") : `invalid expression; you have used a binary operator '${k}' with nothing before it.`);
      before = k;
      if (k === '!' || k === '-not') { if (!args.length) bad(`expected an expression after '${k}'`); const x = not(deep); return async (e) => !(await x(e)); }
      if (k === '(') { if (args[0] === ')') bad('invalid expression; empty parentheses are not allowed.'); if (!args.length) bad("invalid expression; I was expecting to find a ')' somewhere but did not see one."); const x = comma(true); if (args.shift() !== ')') bad("invalid expression; I was expecting to find a ')' somewhere but did not see one."); return x; }
      if (k[0] !== '-' || k === '-') { io.err(`paths must precede expression: \`${k}'`); if (/^-(i?(name|path|wholename|lname|regex))$/.test(first1) && seen(k, false)) io.err(`possible unquoted pattern after predicate \`${first1}'?`); throw new Usage('', 1); }
      const w = k.replace(/^--?/, '');
      if (w === 'maxdepth' || w === 'mindepth') { global(k); const v = value(k); if (!/^\d+$/.test(v)) bad(`Expected a positive decimal integer argument to ${k}, but got ${curly(v)}`); if (w === 'maxdepth') max = +v; else min = +v; return () => true; }
      if (w === 'depth' || w === 'd') { global(k); late = asked = true; return () => true; } if (w === 'xdev' || w === 'mount') { global(k); here = true; return () => true; }
      if (w === 'follow') { follow = 'L'; return () => true; } if (/^(noleaf|ignore_readdir_race|noignore_readdir_race)$/.test(w)) return global(k); if (w === 'warn' || w === 'nowarn') { warns = w === 'warn'; return () => true; }
      if (w === 'daystart') { const d = new Date(now); day0 = dated(strftime('%Y-%m-%d', d.getTime())) + DAY; return () => true; }
      if (w === 'regextype') { const v = value(k); if (!SYNTAXES.includes(v)) bad(`Unknown regular expression type ${curly(v)}; valid types are ${SYNTAXES.map(curly).join(', ')}.`); syntax = v; return () => true; }
      if (w === 'files0-from') { list = value(k); return () => true; }
      if (w === 'help' || w === 'version') throw new Usage(w === 'help' ? manual('find') : core.versions.map((v) => v('find')).find(Boolean) || '', 0);
      first ||= k;
      first1 = k;
      const xy = w.match(/^newer([aBcm])([aBcmt])$/);
      if (xy) { const v = value(k), key = xy[1].toLowerCase(), at = xy[2] === 't' ? dated(v) : timesOf[xy[2].toLowerCase()](fileOf(v)); if (Number.isNaN(at)) bad(`I cannot figure out how to interpret ${curly(v)} as a date or time`); return than(key, at); }
      if (/^newer../.test(w)) bad(`invalid predicate \`${k}'`);
      if (PLAIN[w]) { if (w === 'prune') pruned = true; if (w === 'quit') act = true; return PLAIN[w]; }
      if (ACTION[w]) { act = true; if (w === 'delete') removes = true; return ACTION[w](k); }
      if (!TEST[w]) bad(`unknown predicate \`${k}'`);
      return TEST[w](value(k), k);
    };
    let first1 = '', pruned = false, removes = false;
    const fits = args.length ? comma(false) : () => true;
    if (args.length) bad("you have too many ')'");
    if (removes && pruned && !asked) bad('The -delete action automatically turns on -depth, but -prune does nothing when -depth is in effect.  If you want to carry on anyway, just explicitly use the -depth option.');
    if (list != null) { if (from.length) { io.err(`extra operand ${curly(from[0])}`); io.err('file operands cannot be combined with -files0-from'); throw new Usage('', 1); } const t = list === '-' ? await io.stdin() : tryTo(() => read(list)); if (t instanceof Error) bad(`cannot open ${curly(list)} for reading: ${t.message}`); t.replace(/\0$/, '').split('\0').forEach((f, i) => { if (f) from.push(f); else if (t) io.err(`${curly(list === '-' ? '(standard input)' : list)}:${i + 1}: invalid zero-length file name`); }); if (!from.length) return io.code; }
    const visit = async (path, was, depth, top, ways, place) => {
      if (done) return;
      let n = was;
      if (n.type === 'l' && (follow === 'L' || (!depth && follow === 'H'))) { const to = tryTo(() => get(path)); if (to instanceof Error) { if (to.code === 'ELOOP') { say(path, to.message); return; } } else n = to; }
      if (ways.includes(n)) { io.err(`File system loop detected; the following directory is part of the cycle: ${curly(path)}`); return; }
      const e = { path, n, depth, top, name: path.replace(/(.)\/+$/, '$1').split('/').pop() || '/' }, meet = async () => { if (depth >= min && !done && (await fits(e)) && !act) io.line(shown(path)); };
      if (!late) await meet();
      if (n.type === 'd' && depth < max && !e.pruned && !done && !(here && depth && place !== diskOf(walk(path)))) {
        if (!can(n, 4)) say(path, SAY.EACCES); else for (const [k, x] of listed(n)) { if (!can(n, 1) && follow === 'L') { say(joined(path, k), SAY.EACCES); continue; } await visit(joined(path, k), x, depth + 1, top, [...ways, n], place); }
        await breathe();
      }
      if (late) await meet();
    };
    for (const p of from.length ? from : ['.']) { const n = tryTo(() => get(p, p.endsWith('/'))); if (n instanceof Error) { say(p, n.message); continue; } await visit(p, n, 0, p, [], here ? diskOf(walk(p)) : ''); if (done) break; }
    for (const f of ends) await f();
    return io.code;
  }

  /* ------------------------------------------------------------------
     Deflate, step by step as gzip does it, so what comes out has the size it has on a real computer
     ------------------------------------------------------------------ */
  const CRC = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1; return n; });
  const crc32 = (b, c = 0) => { c = ~c; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const LEXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DEXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13], BEXTRA = [...Array(16).fill(0), 2, 3, 7], BORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  const LBASE = [], DBASE = [], LCODE = new Uint8Array(256), dcode = (d) => { let c = 0; for (let k = 29; k >= 0; k--) if (d >= DBASE[k]) { c = k; break; } return c; };
  LEXTRA.reduce((n, e, i) => { LBASE.push(i === 28 ? 255 : n); for (let k = 0; k < 1 << e && n + k < 256; k++) LCODE[n + k] = i; return n + (1 << e); }, 0);
  LCODE[255] = 28;
  DEXTRA.reduce((n, e) => { DBASE.push(n); return n + (1 << e); }, 0);
  const DCODE = Uint8Array.from({ length: 512 }, (_, i) => dcode(i < 256 ? i : (i - 256) << 7)), distance = (d) => (d < 256 ? DCODE[d] : DCODE[256 + (d >> 7)]);
  const flip = (c, n) => { let r = 0; while (n--) { r = (r << 1) | (c & 1); c >>= 1; } return r; };
  function codes(len, max) { // lengths to codes, the bits the other way round as they are written
    const count = Array(17).fill(0), next = [], out = new Uint16Array(max + 1);
    for (let i = 0; i <= max; i++) if (len[i]) count[len[i]]++;
    for (let b = 1, c = 0; b <= 16; b++) next[b] = c = (c + (count[b - 1] || 0)) << 1;
    for (let i = 0; i <= max; i++) if (len[i]) out[i] = flip(next[len[i]]++, len[i]);
    return out;
  }
  const FIXED = Uint8Array.from({ length: 288 }, (_, i) => (i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8)), FIXEDD = new Uint8Array(30).fill(5);
  // how long each code gets. extra: bits behind a code, from the code base on. longest: more bits than that aren't allowed
  function huffman(freq, elems, extra, base, longest, fixed) {
    const f = new Uint32Array(2 * elems + 1), dad = new Uint16Array(2 * elems + 1), len = new Uint8Array(2 * elems + 1), depth = new Uint8Array(2 * elems + 1), heap = [0], sorted = [];
    let max = -1, node = elems, best = 0, plain = 0;
    f.set(freq.subarray(0, elems));
    const down = (k) => { const v = heap[k]; for (let j = k << 1; j < heap.length; j <<= 1) { const less = (a, b) => f[a] < f[b] || (f[a] === f[b] && depth[a] <= depth[b]); if (j < heap.length - 1 && less(heap[j + 1], heap[j])) j++; if (less(v, heap[j])) break; heap[k] = heap[j]; k = j; } heap[k] = v; };
    for (let i = 0; i < elems; i++) if (f[i]) { heap.push(i); max = i; }
    while (heap.length < 3) { const i = max < 2 ? ++max : 0; heap.push(i); f[i] = 1; best--; if (fixed) plain -= fixed[i]; }
    for (let k = (heap.length - 1) >> 1; k >= 1; k--) down(k);
    do {
      const a = heap[1], last = heap.pop();
      heap[1] = last;
      down(1);
      const b = heap[1];
      sorted.unshift(a);
      sorted.unshift(b);
      f[node] = f[a] + f[b];
      depth[node] = Math.max(depth[a], depth[b]) + 1;
      dad[a] = dad[b] = node;
      heap[1] = node++;
      down(1);
    } while (heap.length > 2);
    sorted.unshift(heap[1]);
    const count = Array(longest + 2).fill(0);
    let over = 0;
    for (let h = 1; h < sorted.length; h++) {
      const n = sorted[h];
      let b = len[dad[n]] + 1;
      if (b > longest) { b = longest; over++; }
      len[n] = b;
      if (n > max || n >= elems) continue;
      count[b]++;
      const x = n >= base ? extra[n - base] : 0;
      best += f[n] * (b + x);
      if (fixed) plain += f[n] * (fixed[n] + x);
    }
    if (over) {
      for (; over > 0; over -= 2) { let b = longest - 1; while (!count[b]) b--; count[b]--; count[b + 1] += 2; count[longest]--; }
      for (let b = longest, h = sorted.length; b; b--) for (let n = count[b]; n;) { const m = sorted[--h]; if (m > max || m >= elems) continue; if (len[m] !== b) { best += (b - len[m]) * f[m]; len[m] = b; } n--; }
    }
    return { len, max, code: codes(len, max), best, plain };
  }
  const LEVELS = [null, [4, 4, 8, 4], [4, 5, 16, 8], [4, 6, 32, 32], [4, 4, 16, 16], [8, 16, 32, 32], [8, 16, 128, 128], [8, 32, 128, 256], [32, 128, 258, 1024], [32, 258, 258, 4096]];
  function deflate(data, level = 6) {
    const [good, lazy, nice, chain] = LEVELS[level], size = data.length, WIDE = 32768, FAR1 = WIDE - 262;
    const w = new Uint8Array(size + 600); // what the real one finds behind the end in its memory: two zeros, and then old bytes
    w.set(data);
    if (size > 2 * WIDE) for (let i = size + 2; i < size + 600; i++) w[i] = w[i - WIDE];
    let out = new Uint8Array(1024 + (size >> 1)), op = 0, hold = 0, held = 0;
    const byte = (b) => { if (op === out.length) { const more = new Uint8Array(out.length * 2); more.set(out); out = more; } out[op++] = b; }, put1 = (v, n) => { hold |= v << held; held += n; while (held >= 8) { byte(hold & 255); hold >>>= 8; held -= 8; } }, end = () => { if (held) byte(hold & 255); hold = held = 0; };
    const send = (v, n) => { if (n > 8) { put1(v & 255, 8); put1(v >> 8, n - 8); } else put1(v, n); };
    let lits = new Uint32Array(286), dists = new Uint32Array(30), items = [], pairs = 0;
    const tally = (dist, lc) => {
      items.push(dist ? (dist << 8) | lc : lc);
      if (!dist) lits[lc]++; else { lits[LCODE[lc] + 257]++; dists[distance(dist - 1)]++; pairs++; }
      if (level > 2 && !(items.length & 0xfff)) { let est = items.length * 8; for (let d = 0; d < 30; d++) est += dists[d] * (5 + DEXTRA[d]); est = Math.floor(est / 8); if (pairs < items.length >> 1 && est < Math.floor((at - from) / 2)) return true; }
      return items.length === 0x7fff || pairs === 0x8000;
    };
    const write = (l, d) => { for (const x of items) { const dist = x >>> 8, lc = x & 255; if (!dist) send(l.code[lc], l.len[lc]); else { const c = LCODE[lc], k = distance(dist - 1); send(l.code[c + 257], l.len[c + 257]); if (LEXTRA[c]) send(lc - LBASE[c], LEXTRA[c]); send(d.code[k], d.len[k]); if (DEXTRA[k]) send(dist - 1 - DBASE[k], DEXTRA[k]); } } send(l.code[256], l.len[256]); };
    const flush = (last) => {
      lits[256] = 1;
      const l = huffman(lits, 286, LEXTRA, 257, 15, FIXED), d = huffman(dists, 30, DEXTRA, 0, 15, FIXEDD), bits = new Uint32Array(19), runs = [];
      for (const t of [l, d]) for (let i = 0, prev = -1, next = t.len[0], n = 0, most = next ? 7 : 138, least = next ? 4 : 3; i <= t.max; i++) { // lengths that repeat are written once
        const c = next;
        next = i < t.max ? t.len[i + 1] : -1;
        if (++n < most && c === next) continue;
        if (n < least) for (; n; n--) runs.push([c]); else if (c) { if (c !== prev) { runs.push([c]); n--; } runs.push([16, n - 3, 2]); } else runs.push(n <= 10 ? [17, n - 3, 3] : [18, n - 11, 7]);
        n = 0;
        prev = c;
        if (!next) { most = 138; least = 3; } else if (c === next) { most = 6; least = 3; } else { most = 7; least = 4; }
      }
      for (const [c] of runs) bits[c]++;
      const b = huffman(bits, 19, BEXTRA, 0, 7, null);
      let top = 18;
      while (top >= 3 && !b.len[BORDER[top]]) top--;
      const best = l.best + d.best + b.best + 3 * (top + 1) + 14, plain = l.plain + d.plain, bestB = Math.min((best + 10) >> 3, (plain + 10) >> 3), n = at - from;
      if (n + 4 <= bestB && from >= base1) { send(last, 3); end(); for (const v of [n & 255, n >> 8, ~n & 255, (~n >> 8) & 255]) byte(v); for (let i = from; i < at; i++) byte(w[i]); }
      else if ((plain + 10) >> 3 === bestB) { send(2 + last, 3); write({ len: FIXED, code: codes(FIXED, 287) }, { len: FIXEDD, code: codes(FIXEDD, 29) }); }
      else { send(4 + last, 3); send(l.max - 256, 5); send(d.max, 5); send(top - 3, 4); for (let i = 0; i <= top; i++) send(b.len[BORDER[i]], 3); for (const [c, x, k] of runs) { send(b.code[c], b.len[c]); if (k) send(x, k); } write(l, d); }
      if (last) end();
      lits = new Uint32Array(286);
      dists = new Uint32Array(30);
      items = [];
      pairs = 0;
      from = at;
    };
    const head = new Int32Array(WIDE).fill(-1), prev = new Int32Array(WIDE).fill(-1);
    let at = 0, from = 0, hash = ((w[0] << 5) ^ w[1]) & 32767, base1 = 0, loaded = Math.min(size, 2 * WIDE), all = size === 0, start = 0, before = 2;
    const insert = (i) => { hash = ((hash << 5) ^ w[i + 2]) & 32767; const h = head[hash]; prev[i & 32767] = h; head[hash] = i; return h; };
    const longest = (match) => {
      let left = before >= good ? chain >> 2 : chain, best = before;
      const limit = Math.max(at - FAR1, base1);
      do {
        if (w[match + best] === w[at + best] && w[match + best - 1] === w[at + best - 1] && w[match] === w[at] && w[match + 1] === w[at + 1]) {
          let n = 3;
          while (n < 258 && w[match + n] === w[at + n]) n++;
          if (n > best) { start = match; best = n; if (n >= nice) break; }
        }
        match = prev[match & 32767];
      } while (match > limit && --left);
      return best;
    };
    // the real one has 64K in its memory, and moves on by 32K when it comes to the end of them
    const fill = () => { while (loaded - at < 262 && !all) { if (at - base1 >= WIDE + FAR1) base1 += WIDE; const n = Math.min(base1 + 2 * WIDE - loaded, size - loaded); if (n) loaded += n; else all = true; } };
    fill();
    if (level <= 3) {
      for (let n = 0; at < size; fill()) {
        const h = insert(at);
        let full;
        n = 0;
        if (h > base1 && at - h <= FAR1) n = Math.min(longest(h), size - at);
        if (n >= 3) {
          full = tally(at - start, n - 3);
          if (n <= lazy) { while (--n) insert(++at); at++; } else { at += n; hash = ((w[at] << 5) ^ w[at + 1]) & 32767; }
        } else { full = tally(0, w[at]); at++; }
        if (full) flush(0);
      }
    } else {
      let n = 2, waits = false;
      for (; at < size; fill()) {
        const h = insert(at), was = start;
        before = n;
        n = 2;
        if (h > base1 && before < lazy && at - h <= FAR1) { n = Math.min(longest(h), size - at); if (n === 3 && at - start > 4096) n--; }
        if (before >= 3 && n <= before) {
          const full = tally(at - 1 - was, before - 3);
          for (let k = before - 2; k; k--) insert(++at);
          waits = false;
          n = 2;
          at++;
          if (full) flush(0);
        } else if (waits) { const full = tally(0, w[at - 1]); if (full) flush(0); at++; } else { waits = true; at++; }
      }
      if (waits) tally(0, w[at - 1]);
    }
    flush(1);
    return out.subarray(0, op);
  }
  function inflate(b, at = 0) { // gives { data, at: where it ended }, or null if it's broken
    let out = new Uint8Array(Math.max(1024, b.length * 4)), n = 0, hold = 0, held = 0, last = 0;
    const need = (k) => { while (held < k) { if (at >= b.length) throw new RangeError('end'); hold |= b[at++] << held; held += 8; } const v = hold & ((1 << k) - 1); hold >>>= k; held -= k; return v; };
    const room1 = (k) => { while (n + k > out.length) { const more = new Uint8Array(out.length * 2); more.set(out); out = more; } };
    const book = (len) => { const count = new Uint16Array(16), from = new Uint16Array(16), of = []; for (const l of len) if (l) count[l]++; for (let i = 1; i < 16; i++) from[i] = from[i - 1] + (i > 1 ? count[i - 1] : 0); const next = from.slice(); len.forEach((l, i) => { if (l) of[next[l]++] = i; }); return { count, of }; };
    const word = ({ count, of }) => { let c = 0, first = 0, i = 0; for (let l = 1; l < 16; l++) { c |= need(1); if (c - first < count[l]) return of[i + c - first]; i += count[l]; first = (first + count[l]) << 1; c <<= 1; } throw new RangeError('code'); };
    try {
      while (!last) {
        last = need(1);
        const kind = need(2);
        if (kind === 3) return null;
        if (!kind) { hold = held = 0; const k = b[at] | (b[at + 1] << 8); if ((k ^ 0xffff) !== (b[at + 2] | (b[at + 3] << 8)) || at + 4 + k > b.length) return null; room1(k); out.set(b.subarray(at + 4, at + 4 + k), n); at += 4 + k; n += k; continue; }
        let l = FIXED, d = FIXEDD;
        if (kind === 2) {
          const nl = need(5) + 257, nd = need(5) + 1, nb = need(4) + 4, bl = Array(19).fill(0), all = [];
          for (let i = 0; i < nb; i++) bl[BORDER[i]] = need(3);
          const t = book(bl);
          while (all.length < nl + nd) { const c = word(t); if (c < 16) all.push(c); else { const k = c === 16 ? 3 + need(2) : c === 17 ? 3 + need(3) : 11 + need(7), v = c === 16 ? all[all.length - 1] : 0; for (let i = 0; i < k; i++) all.push(v); } }
          l = all.slice(0, nl);
          d = all.slice(nl);
        }
        const L = book([...l]), D = book([...d]);
        for (;;) {
          const c = word(L);
          if (c < 256) { room1(1); out[n++] = c; continue; }
          if (c === 256) break;
          const k = c - 257, len = (k === 28 ? 258 : LBASE[k] + 3) + need(LEXTRA[k]), e = word(D), far = DBASE[e] + 1 + need(DEXTRA[e]);
          if (far > n) return null;
          room1(len);
          for (let i = 0; i < len; i++, n++) out[n] = out[n - far];
        }
      }
    } catch (e) { if (e instanceof RangeError) return { data: out.subarray(0, n), at, cut: true }; throw e; }
    return { data: out.subarray(0, n), at };
  }

  // A photo or a program here has only its first bytes, and says how big it is. The archive says so too, as a note next to them
  const NOTES = ['size', 'prog', 'pack', 'daemon'];
  const inFile = (n) => { const b = utf(n.data || ''), size = sizeOf(n), note = Object.fromEntries(NOTES.filter((k) => (k === 'size' ? size !== b.length : n[k])).map((k) => [k, k === 'size' ? size : n[k]])); return { b, size, note: Object.keys(note).length ? JSON.stringify(note) : '' }; };
  const noted = (text) => { try { const all = JSON.parse(text), out = {}; for (const k of NOTES) if (all[k] != null) out[k] = all[k]; return out; } catch { return {}; } };
  const asFile = (b, note) => ({ data: UTF.decode(b), ...(note ? noted(note) : {}) });
  const under = (dir, name) => (!dir || name[0] === '/' ? name : joined(dir, name));
  const joinBytes = (list) => { const out = new Uint8Array(list.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of list) { out.set(b, at); at += b.length; } return out; };
  const int = (b, at, n) => { let v = 0; for (let i = n - 1; i >= 0; i--) v = v * 256 + (b[at + i] || 0); return v; }, ints = (v, n) => Uint8Array.from({ length: n }, (_, i) => Math.floor(v / 256 ** i) & 255);
  // what isn't there of these bytes, and how much of that would be left when it's packed: a photo hardly gets smaller, a program does
  const shy = (b, size) => {
    if (!isTar(b)) { const all = Math.max(0, (size ?? b.length) - b.length); return { all, left: Math.ceil(all * thin(b)) }; }
    const x = tarred(b), record = b.length % 10240 ? 512 : 10240;
    let more = 0, left = 0;
    for (const e of x.list) if (e.note) { more += upTo512(e.size) - e.held; left += (e.size - e.b.length) * thin(e.b); }
    return { all: more && !x.wrong ? Math.ceil((x.at + more + 1024) / record) * record - b.length : more, left: Math.ceil(left) };
  };
  const thin = (b) => (b[0] === 0x7f && b[1] === 0x45 ? 0.45 : 0.98);
  // writes them to a file or into a pipe. more: how much bigger it says it is
  const give = (io, b, more = 0) => { const n = io.fds.out.node, had = n?.type === '-' ? sizeOf(n) - bytes(n.data) : 0; io.out(UTF.decode(b)); if (n?.type === '-' && (had || more)) n.size = bytes(n.data) + had + more; };

  /* ------------------------------------------------------------------
     gzip, and its relatives: bzip2, xz and zstd. Theirs are gzip's bytes with their own first ones, and as big as the real ones would be, more or less
     ------------------------------------------------------------------ */
  function gzipped(b, { name = '', at = 0, level = 6, note = '', gone = 0 } = {}) { // gone: how much isn't there
    const title = name ? [...utf(name), 0] : [], more = note ? [77, 75, ...ints(note.length, 2), ...utf(note)] : [];
    return joinBytes([Uint8Array.of(0x1f, 0x8b, 8, (note ? 4 : 0) | (name ? 8 : 0), ...ints(Math.max(0, Math.floor(at / 1000)), 4), level === 9 ? 2 : level === 1 ? 4 : 0, 3), Uint8Array.from(note ? [...ints(more.length, 2), ...more] : []), Uint8Array.from(title), deflate(b, level), ints(crc32(b), 4), ints((b.length + gone) % 2 ** 32, 4)]);
  }
  function gunzipped(b) { // all of it: { parts: [{ b, name, at, note, crc, head, from, to }], wrong }. wrong: 'not', 'end', 'format', 'crc', 'length' or 'rest'
    const parts = [];
    for (let at = 0; at < b.length || !parts.length;) {
      if (!b.length) return { parts, wrong: 'end' };
      if (b[at] !== 0x1f || b[at + 1] !== 0x8b) return { parts, wrong: !parts.length ? 'not' : b.subarray(at).some(Boolean) ? 'rest' : '' };
      const from = at, flags = b[at + 3], p = { at: int(b, at + 4, 4) * 1000, name: '', note: '', from };
      if (at + 10 > b.length) return { parts, wrong: 'end' };
      at += 10;
      if (flags & 4) { const n = int(b, at, 2); if (b[at + 2] === 77 && b[at + 3] === 75) p.note = UTF.decode(b.subarray(at + 6, at + 2 + n)); at += 2 + n; }
      for (const bit of [8, 16]) if (flags & bit) { let end = at; while (b[end] && end < b.length) end++; if (bit === 8) p.name = UTF.decode(b.subarray(at, end)); at = end + 1; }
      p.head = at - from + 8;
      const x = inflate(b, at);
      if (!x) return { parts, wrong: 'format' };
      p.b = x.data;
      parts.push(p);
      if (x.cut || x.at + 8 > b.length) return { parts, wrong: 'end' };
      at = x.at;
      p.crc = int(b, at, 4);
      if (p.crc !== crc32(p.b)) return { parts, wrong: 'crc' };
      if (!p.note && int(b, at + 4, 4) !== p.b.length % 2 ** 32 && !isTar(p.b)) return { parts, wrong: 'length' };
      p.to = at += 8;
    }
    return { parts, wrong: '' };
  }
  const MAGICS = { gzip: [0x1f, 0x8b], bzip2: [66, 90, 104], xz: [0xfd, 55, 122, 88, 90, 0], zstd: [0x28, 0xb5, 0x2f, 0xfd] }, magicOf = (b) => Object.keys(MAGICS).find((k) => MAGICS[k].every((c, i) => b[i] === c)) || '';
  const LEAST = { bzip2: 14, xz: 32, zstd: 13 }, ABOUT = { bzip2: (d, raw) => 37 + Math.min(raw - 1, d * (1.2 - 0.068 * Math.log10(d))), xz: (d) => 60 + Math.ceil((d * (1.4 - 0.11 * Math.log10(d))) / 4) * 4, zstd: (d, raw) => 13 + Math.min(raw, d * 1.04) }; // the size theirs would have, more or less
  const FIRST = { bzip2: (level) => [66, 90, 104, 48 + level, 49, 65, 89, 38, 83, 89], xz: () => [0xfd, 55, 122, 88, 90, 0, 0, 4, 0xe6, 0xd6, 0xb4, 0x46], zstd: () => [0x28, 0xb5, 0x2f, 0xfd, 4, 88] };
  function squashed(kind, b, { level = 9, note = '', gone = 0 } = {}) { // first theirs, then the length of it all, of what is in it, of the note and a sum: 4 bytes each
    const d = deflate(b, 9), size = b.length || gone ? Math.round(ABOUT[kind](d.length, b.length)) : LEAST[kind], first = FIRST[kind](level), words = utf(note), all = Math.max(size, first.length + 16 + words.length + d.length);
    const out = new Uint8Array(all);
    out.set(joinBytes([Uint8Array.from(first), ints(all, 4), ints(b.length + gone, 4), ints(words.length, 4), ints(crc32(b), 4), words, d]).subarray(0, all));
    return { b: out, size };
  }
  function unsquashed(kind, b) {
    const parts = [], head = FIRST[kind](9).length;
    for (let at = 0; at < b.length || !parts.length;) {
      if (!MAGICS[kind].every((c, i) => b[at + i] === c)) return { parts, wrong: parts.length ? 'rest' : b.length ? 'not' : 'end' };
      const w = at + head, all = int(b, w, 4), more = int(b, w + 8, 4), x = w + 16 + more <= b.length ? inflate(b.subarray(0, at + all), w + 16 + more) : { cut: true, data: new Uint8Array() };
      if (!x) return { parts, wrong: 'format' };
      parts.push({ b: x.data, note: UTF.decode(b.subarray(w + 16, w + 16 + more)), from: at, to: at + all });
      if (x.cut || at + all > b.length) return { parts, wrong: at + all > b.length ? 'end' : 'format' };
      if (crc32(x.data) !== int(b, w + 12, 4) || !all) return { parts, wrong: 'crc' };
      at += all;
    }
    return { parts, wrong: '' };
  }
  const late = (n, make) => { const is = (value) => Object.defineProperty(n, 'data', { value, writable: true, enumerable: true, configurable: true }).data; return Object.defineProperty(n, 'data', { get: () => is(make()), set: is, enumerable: true, configurable: true }); }; // what is in it is only made when somebody looks
  core.pressed = (text, name) => { const n = node('-', { gz: { data: text } }, root); return late(n, () => UTF.decode(gzipped(utf(text), { name, at: n.at }))); }; // a man page
  const packedBy = (kind, b, how = {}) => { // any of the four. how.size: how big b says it is
    const { all, left } = shy(b, how.size), note = how.note || (all && !isTar(b) ? JSON.stringify({ size: b.length + all }) : ''), out = kind === 'gzip' ? { b: gzipped(b, { ...how, note, gone: all }) } : squashed(kind, b, { ...how, note, gone: all });
    return { b: out.b, size: (out.size ?? out.b.length) + left };
  }, openedBy = (kind, b) => (kind === 'gzip' ? gunzipped(b) : unsquashed(kind, b));
  // what comes out of an archive, in a file or a pipe. from: whose date and rights it gets
  function comes(io, w, name, made, from) {
    const n = put(w.dir, name, fresh('-', made, from.mode & 0o777));
    Object.assign(n, { mode: from.mode & 0o777, at: from.at, set: from.at, turned: clock() });
    return n;
  }

  const GZ = /(\.gz|\.z|\.taz|\.tgz|-gz|-z|_z)$/i;
  async function gzip(io, args) {
    if (io.name === 'gunzip') args.unshift('-d'); else if (io.name === 'zcat') args.unshift('-cd');
    let o, rest;
    try { [o, rest] = io.opts('ab:cdfhHklLmMnNqrS:tvVZ123456789α', { ascii: 'a', 'to-stdout': 'c', stdout: 'c', decompress: 'd', uncompress: 'd', force: 'f', help: 'h', keep: 'k', list: 'l', license: 'L', 'no-name': 'n', name: 'N', quiet: 'q', silent: 'q', recursive: 'r', suffix: 'S', test: 't', verbose: 'v', version: 'V', fast: '1', best: '9', lzw: 'Z', bits: 'b', synchronous: 'α', rsyncable: 'α', 'presume-input-tty': 'α' }); } catch (e) {
      if (e instanceof Usage && e.exit) e.message = e.message.replace(/^\w+:/, 'gzip:').replace(/Try '\w+/, 'Try `gzip');
      throw e;
    }
    const say = (text, code = 1) => { io.fds.err.write(`${code === 1 && /format|end of file|data--/.test(text) ? '\n' : ''}gzip: ${text}\n`); if (code === 1 || !io.code) io.code = code; };
    const all = o.all || [], back = o.d || o.l || o.t, level = +(all.filter(([k]) => /\d/.test(k)).pop() || [6])[0], end = o.S ?? '.gz', named = all.filter(([k]) => /^n$/i.test(k)).pop()?.[0] ?? (back ? 'n' : 'N'), ratio = (a, b) => (b ? `${((100 * a) / b).toFixed(1)}%` : a < 0 ? '-Inf%' : '0.0%').padStart(6);
    if (o.h || o.H) throw new Usage(core.manual('gzip'), 0);
    if (o.V || o.L) return io.run(['gzip', '--version']);
    if (o.b && !/^\d+$/.test(o.b)) throw new Usage('gzip: -b operand is not an integer\nTry `gzip --help\' for more information.\n');
    if (end.length > 30 || !end) { say(`'${end}': invalid suffix`); return 1; }
    const ends = (f) => { const low = f.toLowerCase(), hit = low.endsWith(end.toLowerCase()) && f.length > end.length ? end : (GZ.exec(f) || [''])[0]; return hit && f.length > hit.length && f[f.length - hit.length - 1] !== '/' ? f.slice(-hit.length) : ''; };
    let titled = false, totalIn = 0, totalOut = 0, head = 0;
    const list = (name, size, x, at) => {
      const big = x.parts.reduce((s, p) => s + (noted(p.note || '{}').size ?? p.b.length + shy(p.b).all), 0), n = (v) => String(v).padStart(19), last = x.parts[x.parts.length - 1];
      if (!titled && !o.q) io.line(`${o.v ? 'method  crc     date  time  ' : ''}${'compressed'.padStart(19)} ${'uncompressed'.padStart(19)}  ratio uncompressed_name`);
      titled = true;
      head = x.parts.length === 1 ? last.head : 0;
      totalIn += size;
      totalOut += big;
      io.line(`${o.v ? `defla ${(last.crc ?? 0).toString(16).padStart(8, '0')} ${strftime('%b %e %H:%M', new Date(named === 'N' && last.at ? last.at : at))} ` : ''}${n(size)} ${n(big)} ${ratio(big - (size - head), big)} ${named === 'N' && x.parts[0].name ? beside(name, base(x.parts[0].name)) : name}`);
    };
    const WRONG = { not: 'not in gzip format', end: 'unexpected end of file', format: 'invalid compressed data--format violated', crc: 'invalid compressed data--crc error', length: 'invalid compressed data--length error' };
    // takes it apart. f: its name, for what there is to say. Gives nothing if that didn't work out
    const undo = (f, b) => {
      const x = gunzipped(b);
      if (x.wrong === 'not' && o.f && o.c && !o.l) return { parts: [{ b, note: '', head: 0 }] };
      if ((x.wrong === 'not' || x.wrong === 'end') && !x.parts.length) { say(`${f}: ${WRONG[x.wrong]}`); return null; }
      if (o.v && !o.l) io.fds.err.write(`${f}:\t`);
      if (x.wrong === 'rest') { if (!o.q) { io.fds.err.write('\n'); say(`${f}: decompression OK, trailing garbage ignored`, 2); } else io.code ||= 2; } else if (x.wrong) { if (o.c && !o.t && !o.l) x.parts.forEach((p) => io.out(UTF.decode(p.b))); say(`${f}: ${WRONG[x.wrong]}`); return null; }
      return x;
    };
    const flow = async () => { // from standard input to standard output
      if (!o.f && !o.l && (back ? io.fds.in.tty : io.tty)) { say(`compressed data not ${back ? 'read from' : 'written to'} a terminal. Use -f to force ${back ? 'de' : ''}compression.\nFor help, type: gzip -h`); return; }
      const from = io.fds.in.node, text = await io.stdin(), b = utf(text), size = from?.type === '-' && text === from.data ? sizeOf(from) : b.length;
      if (!back) { const z = packedBy('gzip', b, { at: from?.type === '-' && named === 'N' ? from.at : 0, level, size }); give(io, z.b, z.size - z.b.length); if (o.v) io.fds.err.write(`${ratio(b.length - (z.b.length - 18), b.length)}\n`); return; }
      const v = o.v, x = (o.v = false, undo('stdin', b));
      o.v = v;
      if (!x) return;
      if (o.l) list('stdout', size, x, clock()); else if (!o.t) for (const p of x.parts) give(io, p.b, (noted(p.note || '{}').size ?? p.b.length) - p.b.length); else if (o.v) io.fds.err.write(' OK\n');
    };
    const deal = async (path) => {
      await breathe();
      if (path === '-') { const c = o.c; o.c = true; await flow(); o.c = c; return; }
      let f = path, w = tryTo(() => { const at = walk(f, !!(o.f || o.c || o.l || o.t)); return at.node ? at : fail('ENOENT'); });
      if (back && w.code === 'ENOENT' && !ends(f)) { for (const e of [end, '.gz', '.z', '-z', '.Z']) { const at = tryTo(() => { const x = walk(f + e); return x.node ? x : null; }); if (at && !(at instanceof Error)) { w = at; f += e; break; } } if (w instanceof Error) f += end; }
      if (w instanceof Error) { say(`${f}: ${w.message}`); return; }
      const n = w.node;
      if (n.type === 'l') { say(`${f}: ${SAY.ELOOP}`); return; }
      if (!can(n, 4)) { say(`${f}: ${SAY.EACCES}`); return; }
      if (n.type === 'd') { if (o.r) { for (const [k] of [...listed(n)]) await deal(joined(f, k)); } else if (!o.q) say(`${f} is a directory -- ignored`, 2); else io.code ||= 2; return; }
      const no1 = !o.c && (n.type !== '-' ? 'is not a directory or a regular file - ignored' : o.f ? '' : n.mode & 0o4000 ? 'is set-user-ID on execution - ignored' : n.mode & 0o2000 ? 'is set-group-ID on execution - ignored' : n.mode & 0o1000 ? 'has the sticky bit set - file ignored' : n.links > 1 ? `has ${n.links - 1} other link${n.links > 2 ? 's' : ''} -- file ignored` : '');
      if (no1 && !(o.t || o.l)) { if (!o.q) say(`${f} ${no1}`, 2); else io.code ||= 2; return; }
      const had = ends(f), loud = o.v || (!o.r && !o.q);
      if (back && !had && !(o.c && !o.l && !o.t) && !(!o.r && (o.l || o.t))) { if (loud) say(`${f}: unknown suffix -- ignored`, 2); return; }
      if (!back && !o.c && had && !o.f) { if (loud) io.fds.err.write(`gzip: ${f} already has ${had} suffix -- unchanged\n`); return; }
      const { b, size, note } = inFile(looked(n));
      let to = back ? had ? f.slice(0, -had.length) + (/^\.t[ga]z$/i.test(had) ? '.tar' : '') : f : f + end, x, z;
      if (back) {
        if (!o.l && !o.t && !o.c && gunzipped(b).wrong !== 'not' && named === 'N') { const name = gunzipped(b).parts[0]?.name; if (name) to = beside(to, base(name)); }
        if (o.l) { x = undo(f, b); if (x) list(to, size, x, n.at); return; }
      }
      const into = !o.c && !o.t && tryTo(() => walk(to, false)), there = into && into.node;
      const blocked = async () => { // something with that name is there
        if (!there || o.f) return false;
        io.fds.err.write(`gzip: ${to} already exists;`);
        if (io.fds.in.tty && /^y/i.test(await io.ask(' do you wish to overwrite (y or n)? '))) return false;
        io.fds.err.write('\tnot overwritten\n');
        io.code ||= 2;
        return true;
      };
      if (back && !o.t && !o.c) { const first = gunzipped(b); if (!(first.wrong && !first.parts.length) && (await blocked())) return; } else if (!back && !o.c && (await blocked())) return;
      if (into && !can(into.dir, 3)) { io.fds.err.write('\n'); say(`${to}: ${SAY.EACCES}`); return; }
      if (back) x = undo(f, b); else z = packedBy('gzip', b, { name: named === 'N' ? base(f) : '', at: named === 'N' ? n.at : 0, level, size, note });
      if (back && !x) return;
      if (o.v && !back) io.fds.err.write(`${f}:\t`);
      const inside = back ? x.parts.reduce((s, p) => s + (noted(p.note || '{}').size ?? p.b.length), 0) : size;
      if (o.t) { if (o.v) io.fds.err.write(' OK\n'); return; }
      if (o.c) { if (back) for (const p of x.parts) give(io, p.b, (noted(p.note || '{}').size ?? p.b.length) - p.b.length); else give(io, z.b, z.size - z.b.length); } else {
        if (there) drop(into.dir, into.name);
        const made = back ? (x.parts.length === 1 ? asFile(x.parts[0].b, x.parts[0].note) : { data: UTF.decode(joinBytes(x.parts.map((p) => p.b))) }) : { data: UTF.decode(z.b), ...(z.size === z.b.length ? {} : { size: z.size }) };
        if (back && x.parts.length === 1 && !x.parts[0].note && shy(x.parts[0].b).all) made.size = x.parts[0].b.length + shy(x.parts[0].b).all; // a tar with photos in it
        comes(io, into, into.name, made, { mode: n.mode, at: back && named === 'N' && x.parts[0].at ? x.parts[0].at : n.at });
        if (!o.k) { const own = walk(f, false); drop(own.dir, own.name); }
      }
      if (!o.v) return;
      const over = back ? (x.parts.length === 1 ? x.parts[0].head : 0) : 18 + (named === 'N' ? bytes(base(f)) + 1 : 0), small = back ? size : z.size;
      io.fds.err.write(`${ratio(inside - (small - over), inside)}${o.c ? '' : ` -- ${o.k ? 'created' : 'replaced with'} ${to}`}\n`);
    };
    if (rest.length) for (const f of rest) await deal(f); else { o.c = true; await flow(); }
    if (o.l && !o.q && rest.length > 1 && totalIn) io.line(`${o.v ? ' '.repeat(28) : ''}${String(totalIn).padStart(19)} ${String(totalOut).padStart(19)} ${ratio(totalOut - (totalIn - head), totalOut)} (totals)`);
    return io.code;
  }
  async function zgrep(io, args) { // grep, but it reads what is packed too
    const own = io.name === 'zegrep' ? ['-E'] : io.name === 'zfgrep' ? ['-F'] : [], files = [];
    let pattern = null;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '--') { files.push(...args.slice(i + 1)); break; }
      if (a[0] === '-' && a.length > 1) { own.push(a); if (/^-[a-zA-Z]*[ABCDdefm]$/.test(a) && i + 1 < args.length) { if (/[ef]$/.test(a)) pattern = ''; own.push(args[++i]); } else if (/^(--(regexp|file)=|-[ef])/.test(a)) pattern = ''; } else if (pattern == null) pattern = a; else files.push(a);
    }
    if (pattern == null) throw new Usage('Usage: zgrep [OPTION]... [-e] PATTERN [FILE]...\nLook for instances of PATTERN in the input FILEs, using their\nuncompressed contents if they are compressed.\n\nOPTIONs are the same as for \'grep\'.\n', 2);
    const words = pattern ? [pattern] : [], many = files.length > 1 && !own.some((a) => /^-[a-zA-Z]*h|^--no-filename$/.test(a));
    let code = 1;
    for (const f of files.length ? files : ['-']) {
      const text = f === '-' ? await io.stdin() : tryTo(() => read(!seen(f) && seen(`${f}.gz`) ? `${f}.gz` : f));
      if (text instanceof Error) { io.fds.err.write(`gzip: ${f}: ${text.message}\n`); code = 2; continue; }
      const x = gunzipped(utf(text)), got = await io.run(['grep', ...own, ...(many ? ['-H'] : []), `--label=${f === '-' ? '(standard input)' : f}`, '--', ...words, '-'].filter((a, i, all) => !(a === '--' && !words.length)), x.wrong === 'not' ? text : UTF.decode(joinBytes(x.parts.map((p) => p.b))));
      if (got > 1) code = got; else if (!got && code === 1) code = 0;
    }
    return code;
  }
  async function zdiff(io, args) { // and zcmp: the second one goes into a file first, if it is packed
    const files = args.filter((a) => a[0] !== '-' || a === '-'), own = args.filter((a) => a[0] === '-' && a !== '-');
    if (!files.length || files.length > 2) throw new Usage(`Usage: ${io.name} [OPTION]... FILE1 [FILE2]\nCompare FILE1 to FILE2, using their uncompressed contents if they are\ncompressed.  If FILE2 is omitted, then the files compared are FILE1 and\nFILE1 stripped of its last extension.\n`, 2);
    const [a, b = a.replace(GZ, '')] = files, open1 = async (f) => { const t = f === '-' ? await io.stdin() : tryTo(() => read(f)); if (t instanceof Error) { io.fds.err.write(`gzip: ${f}: ${t.message}\n`); return null; } const x = gunzipped(utf(t)); return x.wrong === 'not' ? { text: t, f } : { text: UTF.decode(joinBytes(x.parts.map((p) => p.b))) }; };
    const x = await open1(a), y = await open1(b);
    if (!x || !y) return 2;
    if (y.f) return io.run([io.name.slice(1), ...own, '-', b], x.text);
    const at = `/tmp/${base(b).replace(GZ, '')}.${Math.random().toString(36).slice(2, 8)}`, w = walk(at);
    put(w.dir, w.name, fresh('-', { data: y.text }, 0o600));
    try { return await io.run([io.name.slice(1), ...own, '-', at], x.text); } finally { w.dir.kids.delete(w.name); }
  }
  const zless = async (io, args) => { // and zmore
    const files = args.filter((a) => a[0] !== '-' || a === '-'), texts = [];
    for (const f of files.length ? files : ['-']) { const t = f === '-' ? await io.stdin() : tryTo(() => read(!seen(f) && seen(`${f}.gz`) ? `${f}.gz` : f)); if (t instanceof Error) { io.fds.err.write(`gzip: ${f}: ${t.message}\n`); io.code = 1; continue; } const x = gunzipped(utf(t)); texts.push(x.wrong === 'not' ? t : UTF.decode(joinBytes(x.parts.map((p) => p.b)))); }
    return texts.length ? io.run([io.name.slice(1), ...args.filter((a) => a[0] === '-' && a !== '-')], texts.join('')) : io.code;
  };
  // bzip2, xz and zstd: what they share, each with its own words
  const near = (n, unit = 'B') => { const u = ['B', 'KiB', 'MiB', 'GiB']; let i = 0; while (n >= 10000 && i < 3) { n /= 1024; i++; } return i ? `${n.toFixed(1)} ${u[i]}` : `${grouped(n)} ${unit}`; }; // as xz writes it
  async function squash(io, args) {
    const me = io.name, kind = /^bz|^bun/.test(me) ? 'bzip2' : /xz/.test(me) ? 'xz' : 'zstd', cat = /cat$/.test(me), err = (t) => io.fds.err.write(t);
    if (/^un|^bun/.test(me) || cat) args.unshift(cat ? '-dc' : '-d');
    let o, rest;
    const LONG = { decompress: 'd', uncompress: 'd', keep: 'k', force: 'f', test: 't', quiet: 'q', verbose: 'v', help: 'h', version: 'V', stdout: 'c', 'to-stdout': 'c' }, sizes = '0123456789';
    if (kind === 'bzip2') { // it reads its options itself
      const known = { ...LONG, compress: 'z', license: 'L', fast: '1', best: '9', small: 's', 'repetitive-fast': 'z', 'repetitive-best': 'z' }, bad = args.find((a) => a[0] === '-' && a.length > 1 && (a.startsWith('--') ? a !== '--' && !known[a.slice(2)] : /[^cdzfthkvVqsL1-9]/.test(a.slice(1))));
      if (bad) { err(`${me}: Bad flag \`${bad}'\n`); io.fds.err.write(core.manual('bzip2')); return 1; }
      [o, rest] = io.opts('cdzfthkvVqsL123456789', known);
    } else if (kind === 'xz') {
      try { [o, rest] = io.opts(`cdzfthHklvVqQeS:T:${sizes}α:β`, { ...LONG, compress: 'z', list: 'l', extreme: 'e', suffix: 'S', threads: 'T', best: '9', fast: '0', 'no-warn': 'Q', 'long-help': 'H', check: 'α', 'no-sparse': 'β' }); } catch (e) { if (e instanceof Usage && e.exit) e.message = e.message.replace(/\nTry '(\S+)/, `\n${me}: Try '$1`); throw e; }
    } else {
      const left = args.find((a) => /^(-[cdzfthHklvVqr\d]*[bBDeiMS]|--(train|patch-|format|output-dir|filelist|trace|jobsize|max|auto-threads|stream-size|size-hint|target-|(no-)?dictID|split|priority|memory))/.test(a));
      if (left) notHere(io, left.replace(/=.*/, ''));
      const bad = args.map((a) => /^-[cdzfthHklvVqr\d]*([^cdzfthHklvVqr\doT-])/.exec(a)).filter(Boolean).map((m) => `-${m[1]}`)[0] || args.find((a) => a.startsWith('--') && a !== '--' && !/^--(ultra|rm|recursive|keep|force|stdout|decompress|uncompress|compress|test|list|quiet|verbose|help|version|threads=\d+|fast(=\d+)?|long(=\d+)?|(no-)?progress|(no-)?check|single-thread|rsyncable|adapt|no-sparse|sparse|no-asyncio|exclude-compressed)$/.test(a));
      if (bad) { err(`Incorrect parameter: ${bad} \n`); err(core.manual('zstd')); return 1; }
      [o, rest] = io.opts(`cdzfthHklvVqro:T:${sizes}αβ::`, { ...LONG, compress: 'z', list: 'l', rm: 'α', recursive: 'r', threads: 'T', ultra: 'γ', fast: 'β', long: 'β', progress: 'γ', 'no-progress': 'γ', check: 'γ', 'no-check': 'γ', 'single-thread': 'γ', rsyncable: 'γ', adapt: 'γ', sparse: 'γ', 'no-sparse': 'γ', 'no-asyncio': 'γ', 'exclude-compressed': 'γ' });
    }
    if (o.h || o.H) throw new Usage(core.manual(kind), 0);
    if (o.V || o.L) return io.run([kind, '--version']);
    const END = { bzip2: /\.(bz2?|tbz2?)$/, xz: /\.(xz|txz)$/, zstd: /\.(t?zst)$/ }[kind], end = o.S || { bzip2: '.bz2', xz: '.xz', zstd: '.zst' }[kind], level = +((o.all || []).filter(([k]) => /[1-9]/.test(k)).pop() || [9])[0], back = o.d || o.t || o.l, keep = kind === 'zstd' ? !o.α : o.k, code = (n) => { io.code = kind === 'xz' ? (io.code === 1 ? 1 : n) : Math.max(io.code, n); };
    const say = (text, n = 1) => { if (!(o.q && (n === 2 && kind === 'xz'))) err(`${me === 'unzstd' || me === 'zstdcat' ? 'zstd' : me}: ${text}\n`); code(n); };
    const cant = (f, why) => say(kind === 'bzip2' ? `Can't open input file ${f}: ${why}.` : kind === 'xz' ? `${f}: ${why}` : `can't stat ${f} : ${why} -- ignored `);
    const small = (n, wide = 0) => { const u = [' B', ' KiB', ' MiB', ' GiB']; let i = 0, v = n; while (v >= 1024 && i < 3) { v /= 1024; i++; } return `${v.toFixed(!i || v >= 100 ? 0 : v >= 10 ? 1 : v > 1 ? 2 : 3).padStart(Math.max(6, wide - 4))}${u[i].padStart(wide ? 4 : 0)}`; };
    const part = (a, b) => (!a || b / a > 9.999 ? '> 9.999' : `= ${(b / a).toFixed(3)}`);
    if (kind === 'zstd' && o.r) { const all = []; const go = (p, n) => (n.type === 'd' && can(n, 5) ? [...listed(n)].forEach(([k, x]) => go(under(p, k), x)) : n.type === '-' && all.push(p)); rest.forEach((p) => { const n = seen(p); if (n) go(p, n); else all.push(p); }); rest = all; }
    const many = rest.length, alone = kind !== 'zstd' || many < 2, sums = [0, 0, 0];
    if (kind === 'zstd' && o.v && !o.q) err(`*** Zstandard CLI (64-bit) v1.6.0, by Yann Collet ***\n`);
    let turn = 0;
    const tell = (f, a, b, to) => { // a: how big it is without, and b with. What -v prints
      if (kind === 'bzip2' && o.v) err(`  ${f}: ${' '.repeat(Math.max(0, Math.max(7, ...rest.map((x) => x.length)) - f.length))}${o.t ? '  ok' : back ? '  done' : a ? `${(a / b).toFixed(3).padStart(6)}:1, ${((8 * b) / a).toFixed(3).padStart(6)} bits/byte, ${(100 * (1 - b / a)).toFixed(2).padStart(5)}% saved, ${a} in, ${b} out.` : ' no data compressed.'}\n`.replace(/: ( *) {2}(ok|done)/, ': $1$2'));
      else if (kind === 'xz' && o.v) { const text = `${near(b)} / ${near(a)} ${part(a, b)}`; err(io.fds.err.tty ? `${turn > 1 ? '\n' : ''}${f} (${turn}/${many || 1})\n  100 %   ${near(b).padStart(17)} / ${near(a)} ${part(a, b)}\n` : `${f}: ${text}\n`); }
      else if (kind === 'zstd' && !alone) [1, a, b].forEach((x, i) => { sums[i] += x; }); else if (kind === 'zstd' && !o.q && (!o.c || o.v)) err(back ? `${f.slice(-20).padEnd(20)}: ${a} bytes \n` : `${f.slice(-20).padEnd(20)} :${((100 * b) / a || 0).toFixed(2).padStart(6)}%   (${small(a)} => ${small(b)}, ${to}) \n`);
    };
    const WRONG = (f, why, to) => {
      if (kind === 'bzip2') {
        if (o.t) { say(`${f}: ${why === 'not' ? 'bad magic number (file not created by bzip2)' : why === 'end' ? 'file ends unexpectedly' : 'data integrity (CRC) error in data'}`, 2); return; }
        if (why === 'not') { say(`${f} is not a bzip2 file.`, 2); return; }
        err(`\n${me}: ${why === 'end' ? 'Compressed file ends unexpectedly;\n\tperhaps it is corrupted?  *Possible* reason follows.\n' + `${me}: Inappropriate ioctl for device\n` : 'Data integrity error when decompressing.\n'}\tInput file = ${f}, output file = ${to}\n\nIt is possible that the compressed file(s) have become corrupted.\nYou can use the -tvv option to test integrity of such files.\n\nYou can use the \`bzip2recover' program to attempt to recover\ndata from undamaged sections of corrupted files.\n\n`);
        if (!o.c) err(`${me}: Deleting output file ${to}, if it exists.\n`);
        code(2);
      } else if (kind === 'xz') say(`${f}: ${why === 'not' ? 'File format not recognized' : why === 'end' ? 'Unexpected end of input' : 'Compressed data is corrupt'}`); else say(why === 'not' ? `${f}: unsupported format ` : why === 'end' ? `${f} : Read error (39) : premature end ` : `${f} : Decoding error (36) : Data corruption detected `);
    };
    const rows = [];
    const flow = async (f = '-') => {
      if (back ? io.fds.in.tty : io.tty && !o.f) {
        if (kind === 'bzip2') err(`${me}: I won't ${back ? 'read compressed data from' : 'write compressed data to'} a terminal.\n${me}: For help, type: \`${me} --help'.\n`); else if (kind === 'xz') err(`${me}: Compressed data cannot be ${back ? 'read from' : 'written to'} a terminal\n${back ? '' : `${me}: Try '${me} --help' for more information.\n`}`); else err(`stdin is a console, aborting\n`);
        code(1);
        return;
      }
      const b = utf(await io.stdin());
      if (!back) { const z = packedBy(kind, b, { level }); give(io, z.b, z.size - z.b.length); return; }
      const x = b.length || kind !== 'zstd' ? openedBy(kind, b) : { parts: [], wrong: '' };
      if (x.wrong && x.wrong !== 'rest') { if (!o.t) x.parts.forEach((p) => io.out(UTF.decode(p.b))); WRONG(kind === 'zstd' ? '/*stdin*\\' : '(stdin)', x.wrong, '(stdout)'); return; }
      if (!o.t) for (const p of x.parts) give(io, p.b, (noted(p.note || '{}').size ?? p.b.length) - p.b.length);
    };
    for (const f of rest) {
      turn++;
      await breathe();
      if (f === '-') { await flow(); continue; }
      const w = tryTo(() => { const at = walk(f, true); return at.node ? at : fail('ENOENT'); });
      if (w instanceof Error) { cant(f, w.message); continue; }
      const own = tryTo(() => walk(f, false)), n = w.node, had = (END.exec(f) || [''])[0] || (o.S && f.endsWith(end) ? end : '');
      if (!can(n, 4)) { if (kind === 'zstd') say(`${f}: ${SAY.EACCES} `); else cant(f, SAY.EACCES); continue; }
      if (n.type === 'd') { say(kind === 'bzip2' ? `Input file ${f} is a directory.` : kind === 'xz' ? `${f}: Is a directory, skipping` : `${f} is a directory -- ignored `, kind === 'xz' ? 2 : 1); continue; }
      if (!back && had && kind !== 'zstd') { say(kind === 'bzip2' ? `Input file ${f} already has ${had} suffix.` : `${f}: File already has '${had}' suffix, skipping`, kind === 'xz' ? 2 : 1); continue; }
      if (!o.c && !o.t && !o.l && !o.f && own.node.type === 'l') { say(kind === 'bzip2' ? `Input file ${f} is not a normal file.` : kind === 'xz' ? `${f}: Is a symbolic link, skipping` : `Warning : ${f} is a symbolic link, ignoring `, kind === 'xz' ? 2 : 1); continue; }
      if (!o.c && !o.t && !o.l && !o.f && !keep && n.links > 1) { say(kind === 'bzip2' ? `Input file ${f} has ${n.links - 1} other link${n.links > 2 ? 's' : ''}.` : `${f}: Input file has more than one hard link, skipping`, kind === 'xz' ? 2 : 1); continue; }
      const { b, size, note } = inFile(looked(n)), x = back && (o.f && o.c && !magicOf(b) ? { parts: [{ b, note: '' }], wrong: '' } : openedBy(kind, b));
      let to = o.o || (back ? had ? f.slice(0, -had.length) + (/^\.t/.test(had) ? '.tar' : '') : `${f}.out` : f + end);
      if (back && !o.t && !o.l && !o.c && !o.o && !had) {
        if (kind === 'bzip2') err(`${me}: Can't guess original name for ${f} -- using ${to}\n`);
        else if (kind === 'zstd') { say(`${f}: unknown suffix (.zst/.tzst/.gz/.tgz/.lzma/.xz/.txz/.lz4/.tlz4 expected). Can't derive the output file name. Specify it with -o dstFileName. Ignoring.`); continue; } else if (x.wrong !== 'not') { say(`${f}: Filename has an unknown suffix, skipping`, 2); continue; }
      }
      if (o.l) {
        if (x.wrong) { if (kind === 'xz') say(`${f}: ${b.length < 32 ? 'Too small to be a valid .xz file' : 'File format not recognized'}`); else { rows.push([f, 0, 0, x.wrong]); code(1); } continue; }
        rows.push([f, size, x.parts.reduce((s, p) => s + (noted(p.note || '{}').size ?? p.b.length + shy(p.b).all), 0), '', x.parts.length, x.parts]);
        continue;
      }
      if (kind === 'bzip2' && back && !o.t && !o.c && !o.f && seen(to, false)) { say(`Output file ${to} already exists.`); continue; }
      if (back && x.wrong && x.wrong !== 'rest') { WRONG(f, x.wrong, o.c ? '(stdout)' : to); if (o.c && !o.t) x.parts.forEach((p) => io.out(UTF.decode(p.b))); continue; }
      const z = back ? null : packedBy(kind, b, { size, note, level }), full = back ? x.parts.reduce((s, p) => s + (noted(p.note || '{}').size ?? p.b.length + shy(p.b).all), 0) : size;
      if (o.c && !back && io.tty && !o.f) { await flow(f); continue; }
      if (!o.c && !o.t) {
        const into = tryTo(() => walk(to, false));
        if (!(into instanceof Error) && into.node && !o.f) {
          if (kind === 'zstd') { err(`zstd: ${to} already exists; `); if (o.q || !/^y/i.test(await io.ask('overwrite (y/n) ? '))) { err(o.q ? 'not overwritten  \n' : 'Not overwritten  \n \n'); code(1); continue; } } else { say(kind === 'bzip2' ? `Output file ${to} already exists.` : `${to}: File exists`); continue; }
        }
        const e = into instanceof Error ? into : tryTo(() => {
          if (into.node) drop(into.dir, into.name);
          const made = back ? (x.parts.length === 1 ? asFile(x.parts[0].b, x.parts[0].note) : { data: UTF.decode(joinBytes(x.parts.map((p) => p.b))) }) : { data: UTF.decode(z.b), ...(z.size === z.b.length ? {} : { size: z.size }) };
          if (back && x.parts.length === 1 && !x.parts[0].note && full !== x.parts[0].b.length) made.size = full;
          comes(io, into, into.name, made, n);
          if (!keep) drop(own.dir, own.name);
        });
        if (e instanceof Error) { say(kind === 'bzip2' ? `Can't create output file ${to}: ${e.message}.` : `${to}: ${e.message}`); continue; }
      } else if (o.c && !o.t) { if (back) for (const p of x.parts) give(io, p.b, (noted(p.note || '{}').size ?? p.b.length) - p.b.length); else give(io, z.b, z.size - z.b.length); }
      tell(f, full, back ? size : z.size, to);
    }
    if (!many) await flow();
    if (sums[0] && !o.q && (!o.c || o.v)) err(back ? `${sums[0]} files decompressed : ${String(sums[1]).padStart(6)} bytes total \n` : `${String(sums[0]).padStart(3)} files compressed : ${((100 * sums[2]) / sums[1] || 0).toFixed(2)}% (${small(sums[1], 10)} => ${small(sums[2], 10)})\n`);
    if (o.t && kind === 'bzip2' && io.code) err("\nYou can use the `bzip2recover' program to attempt to recover\ndata from undamaged sections of corrupted files.\n\n");
    if (rows.length && kind === 'xz') {
      const row = (s, bl, c, u, name) => `${String(s).padStart(5)} ${String(bl).padStart(7)} ${near(c).padStart(12)} ${near(u).padStart(12)}  ${u && c / u <= 9.999 ? (c / u).toFixed(3) : '  ---'}  CRC64   ${name}`, sum = (i) => rows.reduce((t, r) => t + r[i], 0);
      const share = (c, u) => (u && c / u <= 9.999 ? (c / u).toFixed(3) : '---').padStart(5), long = (n, w) => grouped(n).padStart(w), about = (r, title) => `${title}  Streams:           ${r[4]}\n  Blocks:            ${r[2] ? r[4] : 0}\n  Compressed size:   ${near(r[1])}\n  Uncompressed size: ${near(r[2])}\n  Ratio:             ${share(r[1], r[2]).trim()}\n  Check:             CRC64\n  Stream Padding:    0 B\n`;
      if (o.v) {
        rows.forEach((r, k) => {
          let at = 0, un = 0;
          const parts = r[5].map((p) => { const u = noted(p.note || '{}').size ?? p.b.length, c = r[4] === 1 ? r[1] : p.to - p.from, is = [c, u, at, un]; at += c; un += u; return is; }), wide = (n) => (n < 128 ? 1 : n < 16384 ? 2 : n < 2097152 ? 3 : 4), body = ([c, u]) => c - 28 - Math.ceil((2 + wide(c - 36) + wide(u)) / 4) * 4;
          io.line(`${k ? '\n' : ''}${about(r, `${r[0]} (${k + 1}/${many})\n`)}  Streams:\n    Stream    Blocks      CompOffset    UncompOffset        CompSize      UncompSize  Ratio  Check      Padding\n${parts.map(([c, u, a1, b1], i) => `${String(i + 1).padStart(10)}${String(u ? 1 : 0).padStart(10)} ${long(a1, 15)} ${long(b1, 15)} ${long(c, 15)} ${long(u, 15)}  ${share(c, u)}  CRC64            0`).join('\n')}${r[2] ? `\n  Blocks:\n    Stream     Block      CompOffset    UncompOffset       TotalSize      UncompSize  Ratio  Check\n${parts.map((p, i) => `${String(i + 1).padStart(10)}${'1'.padStart(10)} ${long(p[2] + 12, 15)} ${long(p[3], 15)} ${long(body(p), 15)} ${long(p[1], 15)}  ${share(body(p), p[1])}  CRC64`).join('\n')}` : ''}`);
        });
        if (rows.length > 1) io.out(about(['', sum(1), sum(2), '', sum(4)], `\nTotals:\n  Number of files:   ${rows.length}\n`));
      } else {
        io.line('Strms  Blocks   Compressed Uncompressed  Ratio  Check   Filename');
        rows.forEach(([f, c, u, , n]) => io.line(row(n, u ? n : 0, c, u, f)));
        if (rows.length > 1) io.line(`${'-'.repeat(79)}\n${row(sum(4), rows.filter((r) => r[2]).length, sum(1), sum(2), `${rows.length} files`)}`);
      }
    } else if (rows.length) {
      io.line('Frames  Skips  Compressed  Uncompressed  Ratio  Check  Filename');
      rows.forEach(([f, c, u, wrong, n]) => (wrong ? io.line(`File "${f}" not compressed by zstd `) : io.line(`${String(n).padStart(6)}  ${'0'.padStart(5)}  ${small(c, 10)}  ${small(u, 12)}  ${(u / c).toFixed(3).padStart(5)}  XXH64  ${f}`)));
      if (rows.length > 1) { const [c, u, , n] = [1, 2, 3, 4].map((i) => rows.reduce((t, r) => t + (+r[i] || 0), 0)); io.line(`${'-'.repeat(65)} \n${String(n).padStart(6)}  ${'0'.padStart(5)}  ${small(c, 10)}  ${small(u, 12)}  ${(u / c || 0).toFixed(3).padStart(5)}  XXH64  ${rows.length} files`); }
    }
    return io.code;
  }
  /* ------------------------------------------------------------------
     tar: blocks of 512 bytes. One with a file's name, rights and so on, and then what is in it
     ------------------------------------------------------------------ */
  const isTar = (b) => b.length >= 512 && UTF.decode(b.subarray(257, 262)) === 'ustar', upTo512 = (n) => Math.ceil(n / 512) * 512;
  const checksum = (b, at) => { let s = 256; for (let i = 0; i < 512; i++) if (i < 148 || i > 155) s += b[at + i]; return s; };
  // e: { path, kind, mode, uid, gid, user, group, at, to, b, size, note }. kind: 0 a file, 1 another name for one, 2 a symlink, 3 a device, 5 a directory. format: gnu, ustar or v7
  function blocksOf(e, format = 'gnu') {
    const out = [], path = utf(e.path), to = utf(e.to || '');
    let prefix = '', name = path;
    if (format === 'gnu') for (const [kind, text] of [['K', to], ['L', path]]) if (text.length > 100) out.push(...blocksOf({ path: '././@LongLink', kind, mode: 0o644, uid: 0, gid: 0, user: 'root', group: 'root', at: 0, b: joinBytes([text, new Uint8Array(1)]) }));
    if (format === 'ustar' && path.length > 100) { const cut = [...path.keys()].find((i) => path[i] === 47 && i <= 155 && path.length - i - 1 <= 100); prefix = path.subarray(0, cut); name = path.subarray(cut + 1); }
    const h = new Uint8Array(512), text = (at, s, max) => h.set((typeof s === 'string' ? utf(s) : s).subarray(0, max), at), data = e.note ? joinBytes([utf(`${e.note}\n`), e.b]) : e.b || new Uint8Array();
    const number = (at, v, n) => { if (v < 8 ** (n - 1)) text(at, `${v.toString(8).padStart(n - 1, '0')}\0`, n); else { for (let i = n - 1; i > 0; i--) { h[at + i] = v % 256; v = Math.floor(v / 256); } h[at] = 0x80; } };
    text(0, name, 100);
    number(100, e.mode & 0o7777, 8);
    number(108, e.uid, 8);
    number(116, e.gid, 8);
    number(124, e.size ?? data.length, 12);
    number(136, Math.max(0, Math.floor(e.at / 1000)), 12);
    text(156, format === 'v7' && e.kind === '0' ? '\0' : e.kind, 1);
    text(157, to, 100);
    if (format !== 'v7') { text(257, format === 'gnu' ? 'ustar  \0' : 'ustar\x0000', 8); text(265, e.user || '', 31); text(297, e.group || '', 31); if (prefix) text(345, prefix, 155); if (e.dev) e.dev.split(', ').forEach((v, i) => number(329 + i * 8, +v, 8)); }
    if (e.note) text(500, `~${data.length}`, 12); // what stands here is as long as this, not as size says
    text(148, `${checksum(h, 0).toString(8).padStart(6, '0')}\0 `, 8);
    out.push(h, data, new Uint8Array(upTo512(data.length) - data.length));
    return out;
  }
  function tarred(b, zeros) { // what is in one: { list, wrong, at }. wrong: 'not', 'cut' or 'odd'. zeros: go on after the empty blocks
    const list = [], text = (at, n) => { let end = at; while (end < at + n && b[end]) end++; return UTF.decode(b.subarray(at, end)); }, num = (at, n) => { if (b[at] & 0x80) { let v = 0; for (let i = 1; i < n; i++) v = v * 256 + b[at + i]; return v; } return parseInt(text(at, n).trim() || '0', 8) || 0; };
    let long = {}, at = 0, odd = false, first = true;
    for (; at < b.length; ) {
      if (at + 512 > b.length) return { list, wrong: list.length ? 'cut' : 'not', at };
      if (!b[at] && !b.subarray(at, at + 512).some(Boolean)) { const second = !b.subarray(at + 512, at + 1024).some(Boolean) && at + 1024 <= b.length; if (zeros) { at += 512; continue; } return { list, wrong: odd ? 'odd' : '', at, lone: !second && at + 512 < b.length }; }
      if (num(148, 0) || parseInt(text(at + 148, 8).trim(), 8) !== checksum(b, at)) { if (first) return { list, wrong: 'not', at }; odd = true; at += 512; continue; }
      first = false;
      const magic = text(at + 257, 5) === 'ustar', gnu = magic && b[at + 262] === 32, kind = b[at + 156] ? String.fromCharCode(b[at + 156]) : '0', size = num(at + 124, 12), mark = b[at + 500] === 126 && text(at + 501, 11), stored = mark ? +mark : /[1-6]/.test(kind) ? 0 : size, from = at + 512, block = at / 512;
      const e = { path: long.L ?? long.path ?? (magic && !gnu && b[at + 345] ? `${text(at + 345, 155)}/` : '') + text(at, 100), kind: kind === '7' ? '0' : kind, mode: num(at + 100, 8) & 0o7777, uid: num(at + 108, 8), gid: num(at + 116, 8), user: magic ? text(at + 265, 32) : '', group: magic ? text(at + 297, 32) : '', at: long.mtime != null ? long.mtime * 1000 : num(at + 136, 12) * 1000, to: long.K ?? long.linkpath ?? text(at + 157, 100), size: /[1-6]/.test(kind) ? 0 : size, note: '', block, from: at, gnu };
      if (e.kind === '0' && e.path.endsWith('/')) e.kind = '5';
      if (/[34]/.test(kind)) e.dev = `${num(at + 329, 8)}, ${num(at + 337, 8)}`;
      const data = b.subarray(from, Math.min(b.length, from + stored));
      at = from + upTo512(stored);
      e.end = at;
      e.held = upTo512(stored);
      if (kind === 'L' || kind === 'K') { long[kind] = UTF.decode(data).replace(/\0+$/, ''); long.from ??= e.from; continue; }
      if (kind === 'x' || kind === 'g') { for (let i = 0; i < data.length;) { const n = parseInt(UTF.decode(data.subarray(i, i + 20)), 10); if (!n) break; const [, k, v] = UTF.decode(data.subarray(i, i + n)).match(/^\d+ ([^=]*)=([^]*)\n$/) || []; if (/^(path|linkpath|mtime)$/.test(k)) long[k] = v; i += n; } long.from ??= e.from; continue; }
      if (mark) { const cut = data.indexOf(10); e.note = UTF.decode(data.subarray(0, cut)); e.b = data.subarray(cut + 1); } else e.b = data;
      e.from = long.from ?? e.from;
      long = {};
      e.cut = data.length < stored;
      if (e.cut && !mark) e.b = data.subarray(0, Math.floor((b.length - from) / 512) * 512); // only whole blocks
      list.push(e);
      if (e.cut || (at > b.length && b.length % 512)) return { list, wrong: 'cut', at };
    }
    return { list, wrong: list.length ? odd ? 'odd' : '' : 'not', at };
  }
  const tarOf = (list, format, factor = 20) => { // the whole archive, and how much of it isn't there
    const b = joinBytes(list.flatMap((e) => (e.raw ? [e.raw] : blocksOf(e, format)))), n = Math.ceil((b.length + 1024) / (512 * factor)) * 512 * factor, out = new Uint8Array(n);
    out.set(b);
    return out;
  };

  // the backups in the home directory: what was in there then, packed when somebody looks into one
  for (const n of seen('/home/mark/backups')?.kids.values() || []) if (n.holds) {
    const list = [];
    (function add(path, x) { const dir = x.type === 'd'; list.push({ path: dir ? `${path}/` : path, kind: dir ? '5' : '0', mode: x.mode, uid: x.uid, gid: x.gid, user: owner(x.uid), group: group(x.gid), at: Math.min(x.at, n.at - DAY), ...(dir ? { size: 0, b: new Uint8Array() } : inFile(x)) }); if (dir) [...x.kids].sort((a, b) => byName(a[0], b[0])).forEach(([k, y]) => add(`${path}/${k}`, y)); })(...n.holds);
    delete n.holds;
    late(n, () => { const b = tarOf(list); return UTF.decode(gzipped(b, { at: n.at, gone: shy(b).all })); });
  }

  // s/this/that/, for --transform. More than one with a ; between them
  function changed(io, text) {
    const bad = () => { throw new Usage("tar: Invalid transform expression\nTry 'tar --help' or 'tar --usage' for more information.\n", 2); }, all = [];
    for (let s = text; s;) {
      const d = s[1];
      if (s[0] !== 's' || !d) bad();
      const parts = [''];
      let i = 2;
      for (; i < s.length && parts.length < 3; i++) if (s[i] === '\\' && s[i + 1] === d) parts[parts.length - 1] += s[++i]; else if (s[i] === '\\' && i + 1 < s.length) parts[parts.length - 1] += s[i] + s[++i]; else if (s[i] === d) parts.push(''); else parts[parts.length - 1] += s[i];
      if (parts.length < 3) bad();
      const [, flags, rest] = s.slice(i).match(/^([gixrRsShH\d]*)(?:;|$)([^]*)$/) || bad();
      all.push({ re: new Pattern(parts[0], { more: /x/.test(flags), i: /i/.test(flags) }), by: parts[1], all: /g/.test(flags), nth: +(flags.match(/\d+/) || [1])[0], not: ['R', 'S', 'H'].filter((f) => flags.includes(f)) });
      s = rest;
    }
    const filled = (m, by) => { let out = '', to = '', one = ''; const add = (s) => { for (const c of s) { out += (one || to) === 'u' ? c.toUpperCase() : (one || to) === 'l' ? c.toLowerCase() : c; one = ''; } }; for (let i = 0; i < by.length; i++) { const c = by[i]; if (c === '&') add(m[0]); else if (c === '\\' && /\d/.test(by[i + 1])) add(m[+by[++i]] || ''); else if (c === '\\' && /[ULEul]/.test(by[i + 1])) { const k = by[++i]; if (k === 'E') to = ''; else if (/[UL]/.test(k)) to = k.toLowerCase(); else one = k; } else if (c === '\\' && i + 1 < by.length) add(by[++i]); else add(c); } return out; };
    return (path, kind = 'R') => all.reduce((s, x) => {
      if (x.not.includes(kind)) return s;
      let out = '', at = 0, k = 0;
      while (at <= s.length) {
        const m = x.re.exec(s, at);
        if (!m) break;
        k++;
        out += s.slice(at, m.index) + (k >= x.nth && (x.all || k === x.nth) ? filled(m, x.by) : m[0]);
        at = m.index + m[0].length;
        if (!m[0]) { out += s[at] ?? ''; at++; }
        if (!x.all && k >= x.nth) break;
      }
      return out + s.slice(at);
    }, path);
  }
  // options as words: name=letter, with : if a word follows it and ? if one may. What has no letter gets a sign that nobody types
  const tableOf = (text) => { const long = {}, kinds = {}; let next = 0xe000; for (const w of text.trim().split(/\s+/)) { const [, name, letter, kind] = w.match(/^([^=:?]+)(?:=(.))?([:?]?)$/), k = letter || String.fromCharCode(next++); long[name] = k; kinds[k] ||= kind; } return { long, names: Object.entries(kinds).map(([k, kind]) => k + (kind === ':' ? ':' : kind ? '::' : '')).join('') }; };
  const TAR = tableOf(`create=c extract=x get=x list=t append=r update=u catenate=A concatenate=A diff=d compare=d delete file=f: verbose=v gzip=z gunzip=z ungzip=z bzip2=j xz=J zstd use-compress-program=I: auto-compress=a no-auto-compress
    directory=C: files-from=T: null no-null verbatim-files-from no-verbatim-files-from add-file: exclude-from=X: exclude: exclude-vcs exclude-backups exclude-caches exclude-caches-under exclude-caches-all exclude-tag: exclude-tag-under: exclude-tag-all: wildcards no-wildcards anchored no-anchored ignore-case no-ignore-case wildcards-match-slash no-wildcards-match-slash
    keep-old-files=k skip-old-files keep-newer-files overwrite unlink-first=U recursive-unlink overwrite-dir no-overwrite-dir keep-directory-symlink one-top-level? to-stdout=O remove-files verify=W preserve-permissions=p same-permissions=p no-same-permissions same-owner no-same-owner=o numeric-owner owner: group: mode: mtime: clamp-mtime touch=m sort:
    dereference=h hard-dereference no-recursion recursion one-file-system absolute-names=P newer=N: after-date=N: newer-mtime: starting-file=K: occurrence? strip-components: transform: xform: show-transformed-names show-stored-names format=H: old-archive portability posix label=V: blocking-factor=b: record-size: read-full-records=B ignore-zeros=i sparse=S
    totals? full-time utc block-number=R quoting-style: interactive=w confirmation=w warning: ignore-failed-read check-links=l acls no-acls xattrs no-xattrs selinux no-selinux atime-preserve? force-local seek=n no-seek preserve-order=s same-order=s usage`);
  const VCS = 'CVS RCS SCCS .git .gitignore .gitattributes .gitmodules .cvsignore .svn .arch-ids {arch} =RELEASE-ID =meta-update =update .bzr .bzrignore .bzrtags .hg .hgignore .hgtags _darcs'.split(' '), BY_END = [[/\.(tar\.gz|gz|tgz|taz)$/, 'gzip'], [/\.(bz2|tz2|tbz2?)$/, 'bzip2'], [/\.(xz|txz)$/, 'xz'], [/\.(zst|tzst)$/, 'zstd']];
  const UNPACK = { gzip: (w) => [w === 'end' ? '\ngzip: stdin: unexpected end of file\n' : w === 'not' ? '\ngzip: stdin: not in gzip format\n' : `\ngzip: stdin: invalid compressed data--${w === 'crc' ? 'crc error' : 'format violated'}\n`, 1], bzip2: (w) => [w === 'not' ? 'bzip2: (stdin) is not a bzip2 file.\n' : '\nbzip2: Compressed file ends unexpectedly;\n\tperhaps it is corrupted?  *Possible* reason follows.\nbzip2: Inappropriate ioctl for device\n\tInput file = (stdin), output file = (stdout)\n\nIt is possible that the compressed file(s) have become corrupted.\nYou can use the -tvv option to test integrity of such files.\n\nYou can use the `bzip2recover\' program to attempt to recover\ndata from undamaged sections of corrupted files.\n\n', 2], xz: (w) => [`xz: (stdin): ${w === 'not' ? 'File format not recognized' : w === 'end' ? 'Unexpected end of input' : 'Compressed data is corrupt'}\n`, 1], zstd: (w) => [`zstd: /*stdin*\\${w === 'not' ? ': unsupported format' : ' : Read error (39) : premature end'} \n`, 1] };
  async function tar(io, args) {
    const { sh } = core, TIP = "Try 'tar --help' or 'tar --usage' for more information.\n", off = (text, code = 2) => { throw new Usage(`tar: ${text}\n${TIP}`, code); }, fatal = (text) => { throw new Usage(`${text ? `tar: ${text}\n` : ''}tar: Error is not recoverable: exiting now\n`, 2); };
    if (args[0] && args[0][0] !== '-') { // tar cf x: first all the letters, and then the words they want
      const first = [...args.shift()].flatMap((k) => { const at = TAR.names.indexOf(k); if (at < 0 || TAR.names[at + 1] !== ':') return [`-${k}`]; if (!args.length) off(`Old option '${k}' requires an argument.`); return [`-${k}`, args.shift()]; });
      args.unshift(...first);
    }
    let o, rest;
    try { [o, rest] = io.opts(TAR.names, TAR.long); } catch (e) { if (e instanceof Usage && e.exit) { e.message = e.message.replace("Try 'tar --help' for", "Try 'tar --help' or 'tar --usage' for"); e.exit = 64; } throw e; }
    const all = o.all || [], set = (name) => o[TAR.long[name]], last = (...names) => { const ks = names.map((n) => TAR.long[n]), hit = all.filter(([k]) => ks.includes(k)).pop(); return hit ? names[ks.indexOf(hit[0])] : ''; };
    if (set('usage')) throw new Usage(core.manual('tar'), 0);
    const acts = [...new Set(all.map(([k]) => k).filter((k) => 'cxtruAd'.includes(k) || k === TAR.long.delete))], act = acts[0] === TAR.long.delete ? 'D' : acts[0];
    if (acts.length > 1) off("You may not specify more than one '-Acdtrux', '--delete' or  '--test-label' option");
    if (!act) off("You must specify one of the '-Acdtrux', '--delete' or '--test-label' options");
    if (all.filter(([k]) => k === 'f').length > 1) off("Multiple archive files require '-M' option");
    const makes = /[cruA]/.test(act), v = all.filter(([k]) => k === 'v').length, f = o.f ?? core.environ().TAPE ?? '-', style = set('quoting-style') || 'escape', named = (s) => spelt(style, s), said = (s) => spelt(style, s, ':'), warn = (text) => io.fds.err.write(`tar: ${text}\n`);
    let failed = 0;
    const bad = (text) => { warn(text); failed = 2; }, end = () => { if (failed === 2) warn('Exiting with failure status due to previous errors'); return failed; };
    // which program packs it
    const asked = [...new Set([o.z && 'gzip', o.j && 'bzip2', o.J && 'xz', set('zstd') && 'zstd', o.I != null && `-${o.I}`].filter(Boolean))];
    if (asked.length > 1) off('Conflicting compression options');
    let kind = asked[0] || '', level;
    if (act === 'c' && !kind && o.a) kind = (BY_END.find(([re]) => re.test(f)) || [])[1] || '';
    if (/[ruAD]/.test(act) && asked.length) off('Cannot update compressed archives');
    const host = f.match(/^([^/]*?):/);
    if (host && !set('force-local') && f !== '-') fatal(`Cannot connect to ${host[1]}: resolve failed`);
    const factor = set('record-size') ? Math.floor(amount(set('record-size')) / 512) : o.b == null ? 20 : /^\d+$/.test(o.b) && +o.b ? +o.b : off('Invalid blocking factor'), form = set('old-archive') || set('portability') ? 'v7' : set('posix') ? 'ustar' : { gnu: 'gnu', oldgnu: 'gnu', ustar: 'ustar', posix: 'ustar', pax: 'ustar', v7: 'v7' }[o.H ?? 'gnu'] || off(`${o.H}: Invalid archive format`);
    const alters = [TAR.long.transform, TAR.long.xform], rename = changed(io, all.filter(([k]) => alters.includes(k)).map(([, s]) => s.replace(/;$/, '')).join(';')), strip = set('strip-components') == null ? 0 : /^\d+$/.test(set('strip-components')) ? +set('strip-components') : off(`${set('strip-components')}: Invalid number of elements`);

    const people = (text, kinds, own, title) => { if (text == null) return null; const [, name, id] = text.match(/^\+?([^:]*)(?::(\d+))?$/) || [], n = idOf(kinds, name); return id != null ? { name, id: +id } : /^\d+$/.test(name) ? { name: title(+name) === name ? '' : title(+name), id: +name } : { name, id: Number.isNaN(n) ? null : n }; };
    const boss = people(set('owner'), 'passwd', 0, owner), team = people(set('group'), 'group', 0, group), rights = set('mode') == null ? null : modes(set('mode')) || off('Invalid mode given on option');
    const time = (text, what) => { const t = /^[/.]/.test(text) ? get(text).at : dated(text); if (Number.isNaN(t)) { warn(`Substituting ${'-9223372036854775808'} for unknown date format ${curly(text)}`); fatal(); } return t; };
    const stampAll = set('mtime') == null ? null : time(set('mtime')), since = o.N ?? set('newer-mtime'), from = since == null ? -Infinity : time(since), stale = (n) => n.at < from && (o.N == null || turned(n) < from);
    let self = null; // the archive that is written. It is there, and empty, before the first name is looked at
    if (act === 'c') {
      if (!rest.length && o.T == null && set('add-file') == null && o.V == null) off('Cowardly refusing to create an empty archive');
      if (f === '-' && io.tty) fatal('Refusing to write archive contents to terminal (missing -f option?)');
      if (f !== '-') self = tryTo(() => open(f));
      if (self instanceof Error) { if (kind) { io.fds.err.write(`tar (child): ${said(f)}: Cannot open: ${self.message}\ntar (child): Error is not recoverable: exiting now\n`); warn('Child returned status 2'); fatal(); } fatal(`${said(f)}: Cannot open: ${self.message}`); }
    }
    if (kind[0] === '-') { const [name, ...how] = kind.slice(1).trim().split(/\s+/), by = ['gzip', 'bzip2', 'xz', 'zstd'].find((w) => w === base(name)); if (!by) { io.fds.err.write(`/bin/sh: line 1: ${name}: command not found\n`); warn('Child returned status 127'); fatal(); } kind = by; level = +(how.join(' ').match(/-(\d)/) || [])[1] || undefined; }

    /* The names. -C goes to another directory for the ones that follow it, and --exclude is only for those too */
    const names = [], lines = (from, zero, does = 'Cannot stat: ') => { const text = tryTo(() => (from === '-' ? null : read(from))); if (text instanceof Error) fatal(`${from}: ${does}${text.message}`); return (text ?? typedIn).split(zero ? '\0' : '\n').filter((l, i, a) => l || i < a.length - 1); };
    let where = '', typedIn = '', zero = false, plain = false, deep = true;
    if (rest.each.some(([k, w]) => /[TX]/.test(k) && w === '-')) typedIn = await io.stdin();
    const patterns = [], late = [];
    const glob1 = { wild: true, tied: false, i: false, slash: true };
    for (const [k, w] of rest.each) {
      const is = (name) => k === TAR.long[name];
      if (k === '' || is('add-file')) { names.push({ name: w, where, deep }); late.length = 0; } else if (k === 'C') { if (makes || act === 'd') { const d = tryTo(() => get(under(where, w))); if (d instanceof Error || d.type !== 'd') fatal(`${w}: Cannot open: ${d instanceof Error ? d.message : SAY.ENOTDIR}`); } where = under(where, w); late.push(`-C ${curly(w)}`); }
      else if (is('null')) { zero = true; plain = true; } else if (is('no-null')) zero = false; else if (is('verbatim-files-from')) plain = true; else if (is('no-verbatim-files-from')) plain = false; else if (is('no-recursion')) deep = false; else if (is('recursion')) deep = true;
      else if (is('wildcards') || is('no-wildcards')) glob1.wild = glob1.asked = is('wildcards'); else if (is('anchored') || is('no-anchored')) glob1.tied = is('anchored'); else if (is('ignore-case') || is('no-ignore-case')) glob1.i = is('ignore-case'); else if (is('wildcards-match-slash') || is('no-wildcards-match-slash')) glob1.slash = is('wildcards-match-slash');
      else if (is('exclude')) { patterns.push([w, { ...glob1 }]); late.push(`--exclude ${curly(w)}`); } else if (k === 'X') { lines(w, false, '').filter(Boolean).forEach((l) => patterns.push([l, { ...glob1 }])); late.push(`--exclude-from ${curly(w)}`); } else if (is('exclude-vcs')) VCS.forEach((p) => patterns.push([p, { wild: false }])); else if (is('exclude-backups')) ['.#*', '*~', '#*#'].forEach((p) => patterns.push([p, { ...glob1 }]));
      else if (k === 'T') { late.length = 0; const l = tryTo(() => lines(w, zero)); if (l instanceof Error) throw l; for (let i = 0; i < l.length; i++) { const t = l[i]; if (!plain && t.startsWith('-C')) { const d = t.slice(2).trim() || l[++i]; where = under(where, d); } else if (!plain && t[0] === '-' && t.length > 1) off(`unrecognized option '${t}'`, 64); else if (t) names.push({ name: t, where, deep }); } }
    }
    const lost = makes && names.length ? late.slice() : [];
    if (lost.length) { warn('The following options were used after non-option arguments.  These options are positional and affect only arguments that follow them.  Please, rearrange them properly.'); lost.forEach((t) => bad(`${t} has no effect`)); }
    const shape = (p, w) => { const src = (w.wild ? globRe(p).source.replace(/^\^|\$$/g, '') : p.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')); return new RegExp(`^${w.tied ? '' : '(?:[^]*/)?'}${w.slash === false ? src.replace(/\[\^\]/g, '[^/]') : src}(?:/[^]*)?$`, w.i ? 'iu' : 'u'); };
    const outs = patterns.filter(([p]) => !lost.some((t) => t === `--exclude ${curly(p)}`)).map(([p, w]) => shape(p.replace(/(.)\/+$/, '$1'), w)), outside = (path) => outs.some((re) => re.test(path.replace(/(.)\/+$/, '$1')));
    const cut = new Set(), safe = (path, hard) => { // without what leads out of here
      if (o.P) return path;
      const parts = path.split('/'), up = parts.lastIndexOf('..'), prefix = up >= 0 ? path.slice(0, parts.slice(0, up + 1).join('/').length) + (path.slice(parts.slice(0, up + 1).join('/').length).match(/^\/*/)[0]) : path.match(/^\/*/)[0];
      if (prefix && !cut.has(prefix + !!hard)) { cut.add(prefix + !!hard); warn(`Removing leading \`${prefix}' from ${hard ? 'hard link targets' : 'member names'}`); }
      return path.slice(prefix.length) || '.';
    };
    const alter = (path, k) => { let s = k === 'S' ? rename(path, k) : safe(rename(path, k), k === 'H'); if (strip && k !== 'S') { const p = s.replace(/^\/+/, '').split(/\/+/); s = p.length > strip ? p.slice(strip).join('/') : ''; } return s; };

    /* What -v and -tv print */
    let wide = 19;
    const place = f === '-' && makes ? io.fds.err : o.O && act === 'x' ? io.fds.err : io.fds.out;
    const row = (e, path, long) => {
      const at = o.R ? `block ${e.block ?? 0}: ` : '';
      if (!long) { place.write(`${at}${named(path)}\n`); return; }
      const user = set('numeric-owner') || !e.user ? String(e.uid) : e.user, team = set('numeric-owner') || !e.group ? String(e.gid) : e.group, size = e.dev ? e.dev.replace(' ', '') : String(e.size ?? 0);
      wide = Math.max(wide, user.length + team.length + size.length + 2);
      const type = { 1: 'h', 2: 'l', 3: 'c', 4: 'b', 5: 'd', 6: 'p', V: 'V' }[e.kind] || '-';
      place.write(`${at}${type}${rwx({ type: '', mode: e.mode }).slice(-9)} ${user}/${team} ${size.padStart(wide - user.length - team.length - 2)} ${strftime(set('full-time') ? (e.at % 1000 ? '%Y-%m-%d %H:%M:%S.%N' : '%Y-%m-%d %H:%M:%S') : '%Y-%m-%d %H:%M', new Date(e.at), set('utc') ? 'UTC' : undefined)} ${named(path)}${e.kind === '2' ? ` -> ${named(e.to)}` : e.kind === '1' ? ` link to ${named(e.to)}` : e.kind === 'V' ? '--Volume Header--' : ''}\n`);
    };

    /* The archive itself */
    const load = async (must) => { // its bytes, unpacked. must: it has to be there
      let b;
      if (f === '-') { if (io.fds.in.tty) fatal('Refusing to read archive contents from terminal (missing -f option?)'); b = utf(await io.stdin()); } else {
        const text = tryTo(() => read(f));
        if (text instanceof Error) { if (!must && text.code === 'ENOENT') return null; if (kind) { io.fds.err.write(`tar (child): ${said(f)}: Cannot open: ${text.message}\ntar (child): Error is not recoverable: exiting now\n`); warn('Child returned status 2'); fatal(); } fatal(`${said(f)}: ${text.code === 'EISDIR' && must ? 'Cannot read' : 'Cannot open'}: ${text.message}`); }
        b = utf(text);
      }
      const is = magicOf(b);
      if (!kind && is) { if (!must || /[ruAD]/.test(act)) fatal('Cannot update compressed archives'); if (f === '-') fatal(`Archive is compressed. Use ${{ gzip: '-z', bzip2: '-j', xz: '-J', zstd: '--zstd' }[is]} option`); kind = is; }
      if (!kind) return { b };
      const x = openedBy(kind, b), out = joinBytes(x.parts.map((p) => p.b)), why = x.wrong && x.wrong !== 'rest' ? UNPACK[kind](x.wrong) : null;
      return { b: out, why };
    };
    const store = (n, b) => { // writes it, packed or not
      const { all: gone } = shy(b), z = kind ? packedBy(kind, b, { level }) : { b, size: b.length + gone };
      if (!n) give(io, z.b, z.size - z.b.length); else if (n.type === '-') { n.data = UTF.decode(z.b); if (z.size === z.b.length) delete n.size; else n.size = z.size; touchNode(n); }
      if (all.some(([k]) => k === TAR.long.totals)) io.fds.err.write(`Total bytes ${act === 'D' ? 'deleted' : 'written'}: ${b.length} (${human(b.length).replace(/^(\d+(?:\.\d)?)([KMG]?).*/, (x, m, u) => `${m.replace('.0', '')}${u}${u ? 'iB' : 'B'}`)}, ${human(b.length * 350).replace(/\.\d/, '').replace(/([KMG])$/, '$1iB')}/s)\n`);
    };

    /* What goes into it */
    async function collect(self, had) { // had: what an update finds in it already
      const out = [], met = new Map(), gone = [], one = names.length <= 1 && !o.h;
      const dump = async (path, real, x, top) => {
        await breathe();
        if (outside(path)) return;
        const n = tryTo(() => get(real, !!o.h));
        if (n instanceof Error) { (set('ignore-failed-read') ? warn : bad)(`${said(path)}: Cannot stat: ${n.message}`); return; }
        if (self && n === self) { warn(`${said(path)}: archive cannot contain itself; not dumped`); return; }
        const dir = n.type === 'd', shown = dir ? `${path.replace(/(.)\/+$/, '$1').replace(/^\/$/, '')}/` : path;
        if (stale(n) && !dir) { if (top) warn(`${said(path)}: file is unchanged; not dumped`); return; }
        const older = had && had.get(alter(shown, 'R')), skip = older != null && Math.floor(n.at / 1000) <= Math.floor(older / 1000);
        if (skip && !dir) return;
        if (n.type !== 'l' && !can(n, 4)) { (set('ignore-failed-read') ? warn : bad)(`${said(path)}: Cannot open: ${SAY.EACCES}`); return; }
        if (o.w && !/^y/i.test(await io.ask(`add ${curly(shown)}?`))) return;
        const e = { path: alter(shown, 'R'), kind: dir ? '5' : n.type === 'l' ? '2' : n.type === 'c' ? '3' : '0', mode: rights ? turn(n.mode, dir, 0, rights) : n.mode, uid: boss?.id ?? n.uid, gid: team?.id ?? n.gid, user: set('numeric-owner') ? '' : boss ? boss.name : owner(n.uid), group: set('numeric-owner') ? '' : team ? team.name : group(n.gid), at: stampAll != null && !(set('clamp-mtime') && n.at < stampAll) ? stampAll : n.at, size: 0, b: new Uint8Array() };
        if (e.user === String(e.uid)) e.user = '';
        if (e.group === String(e.gid)) e.group = '';
        if (!e.path) return;
        if (n.type === 'l') e.to = rename(n.to, 'S'); else if (n.type === 'c') e.dev = n.dev;
        else if (!dir) {
          if (!set('hard-dereference') && n.links > (one ? 1 : 0) && met.has(n)) Object.assign(e, { kind: '1', to: met.get(n) }); else { const { b, size, note } = inFile(looked(n)); Object.assign(e, { b, size, note }); if (n.links > (one ? 1 : 0)) met.set(n, alter(shown, 'H')); }
        }
        const long = utf(e.path).length;
        if (form !== 'gnu' && long > (form === 'v7' ? 99 : 100) && !(form === 'ustar' && [...utf(e.path).keys()].some((i) => utf(e.path)[i] === 47 && i <= 155 && long - i - 1 <= 100))) { bad(`${said(path)}: file name is too long (${form === 'v7' ? 'max 99' : 'cannot be split'}); not dumped`); return; }
        if (!skip) { out.push(e); if (v) row(e, set('show-transformed-names') ? e.path : shown, v > 1); }
        if (dir && x.deep) {
          const tags = all.filter(([k]) => k === TAR.long['exclude-tag'] || k === TAR.long['exclude-tag-all'] || k === TAR.long['exclude-tag-under']).map(([, t]) => t).concat(set('exclude-caches') ? ['CACHEDIR.TAG'] : []).filter((t) => n.kids.has(t));
          if (!tags.length && !(set('one-file-system') && x.disk !== diskOf(walk(real)))) for (const [k] of [...listed(n)]) await dump(joined(path, k), joined(real, k), x); else if (tags.length) for (const t of tags) await dump(joined(path, t), joined(real, t), x);
        }
        if (set('remove-files')) gone.push([path, real, dir]);
      };
      for (const x of names) { const path = x.name.replace(/(.)\/+$/, '$1'), real = under(x.where, path); await dump(path, real, { ...x, disk: set('one-file-system') ? diskOf(tryTo(() => walk(real)).way ? walk(real) : { way: [] }) : '' }, true); }
      out.after = () => gone.forEach(([path, real, dir]) => { const e = tryTo(() => { const w = walk(real, false); if (dir && w.node.kids.size) fail('ENOTEMPTY'); if (w.node !== get('.')) drop(w.dir, w.name); }); if (e instanceof Error) bad(`${said(path)}: Cannot ${dir ? 'rmdir' : 'unlink'}: ${e.message}`); });
      return out;
    }
    const labelled = o.V == null ? [] : [{ raw: joinBytes(blocksOf({ path: o.V, kind: 'V', mode: 0, uid: 0, gid: 0, at: clock(), b: new Uint8Array() }, 'v7')) }];
    if (act === 'c') {
      const list = await collect(self);
      store(self, tarOf([...labelled, ...list], form, factor));
      list.after();
      return end();
    }
    if (/[ruA]/.test(act)) {
      if (act !== 'A' && !names.length && !o.T) off('Cowardly refusing to create an empty archive');
      const was = await load(false), x = was ? tarred(was.b) : { list: [], wrong: '' };
      if (was && x.wrong === 'not' && was.b.length) { warn('This does not look like a tar archive'); warn('Skipping to next header'); failed = 2; return end(); }
      const n = f === '-' ? null : tryTo(() => (was ? get(f) : open(f)));
      if (n instanceof Error) fatal(`${said(f)}: Cannot open: ${n.message}`);
      if (n && !can(n, 2)) fatal(`${said(f)}: Cannot open: ${SAY.EACCES}`);
      let list;
      if (act === 'A') { list = []; for (const { name } of names) { const t = tryTo(() => read(name)); if (t instanceof Error) { bad(`${said(name)}: Cannot open: ${t.message}`); continue; } list.push({ raw: utf(t) }); } } else { const had = new Map(); x.list.forEach((e) => had.set(e.path, Math.max(had.get(e.path) ?? -Infinity, e.at))); list = await collect(n, act === 'u' ? had : null); }
      store(n, tarOf([...(x.list.length ? [{ raw: was.b.subarray(0, x.list[x.list.length - 1].end) }] : []), ...list], form, factor));
      list.after?.();
      return end();
    }

    /* What comes out of it */
    const got = await load(true), x = tarred(got.b, o.i), wants = names.map(({ name, where: w }) => ({ name: name.replace(/(.)\/+$/, '$1'), where: w, times: 0 })), nth = set('occurrence') == null ? 0 : set('occurrence') === true ? 1 : +set('occurrence');
    if (got.why) io.fds.err.write(got.why[0]);
    if (got.why && !got.b.length) { warn(`Child returned status ${got.why[1]}`); fatal(); }
    if (x.wrong === 'not' && !x.list.length) { if (got.why) fatal('Unexpected EOF in archive'); if (got.b.length || act !== 'A') { warn('This does not look like a tar archive'); if (got.b.length > 512) warn('Skipping to next header'); failed = 2; return end(); } }
    wants.forEach((w) => { w.re = glob1.asked ? shape(w.name, { ...glob1, tied: last('anchored', 'no-anchored') !== 'no-anchored' }) : null; });
    const wanted = (e) => { if (!wants.length) return {}; const p = e.path.replace(/(.)\/+$/, '$1'), hit = wants.find((w) => (w.re ? w.re.test(p) : p === w.name || p.startsWith(`${w.name}/`)) && (deepOf(w) || p === w.name)); if (!hit) return null; hit.times++; return nth && hit.times !== nth ? null : hit; }, deepOf = () => last('recursion', 'no-recursion') !== 'no-recursion';
    const missed = () => wants.filter((w) => !w.times).forEach((w, i, l) => { if (!i && !glob1.asked && last('wildcards', 'no-wildcards') !== 'no-wildcards' && l.some((m) => /[*?[]/.test(m.name))) { warn('Pattern matching characters used in file names'); warn('Use --wildcards to enable pattern matching, or --no-wildcards to suppress this warning'); } bad(`${said(w.name)}: Not found in archive`); });
    const picked = []; // [entry, the name that asked for it]
    if (o.K != null) wants.splice(0, Infinity, { name: o.K.replace(/(.)\/+$/, '$1'), times: 0 });
    for (const e of x.list) { const w = wanted(e); if (w && !outside(e.path) && e.at >= from) picked.push([e, w]); }
    const over = () => { if (x.lone) warn(`A lone zero block at ${x.at / 512 + 1}`); missed(); if (x.wrong === 'odd') { warn('Skipping to next header'); failed = 2; } if (x.wrong === 'cut' || got.why) { warn('Unexpected EOF in archive'); fatal(); } return end(); };
    if (act === 'D') {
      const n = f === '-' ? null : get(f), gone = new Set(picked.map(([e]) => e));
      if (!names.length) off('Cowardly refusing to create an empty archive');
      store(n, tarOf(x.list.filter((e) => !gone.has(e)).map((e) => ({ raw: got.b.subarray(e.from, e.end) })), form, factor));
      return over();
    }
    if (act === 't') { for (const [e] of picked) { await breathe(); const to = alter(e.path, 'R'); row(e, last('show-transformed-names', 'show-stored-names') === 'show-transformed-names' ? to : e.path, v); } if (o.R && !x.wrong) io.line(`block ${x.at / 512}: ** Block of NULs **`); return over(); }
    const dirs = [];
    if (act === 'd') {
      for (const [e, w] of picked) {
        const path = alter(e.path, 'R').replace(/(.)\/+$/, '$1'), n = tryTo(() => get(under(w.where ?? where, path), !!o.h)), says = (text) => { io.line(`${named(path)}: ${text}`); failed ||= 1; };
        if (v) row(e, e.path, v > 1);
        if (n instanceof Error) { warn(`${said(path)}: Warning: Cannot stat: ${n.message}`); failed ||= 1; continue; }
        if (e.kind === '1') { const to = tryTo(() => get(under(w.where ?? where, e.to))); if (to !== n) says(`Not linked to ${named(e.to)}`); continue; }
        if ({ 0: '-', 2: 'l', 3: 'c', 5: 'd' }[e.kind] !== n.type) { says('File type differs'); continue; }
        if (e.kind === '2') { if (n.to !== e.to) says('Symlink differs'); continue; }
        if ((n.mode & 0o7777) !== e.mode) says('Mode differs');
        if (e.kind === '5') continue;
        if (n.uid !== e.uid) says('Uid differs');
        if (n.gid !== e.gid) says('Gid differs');
        if (Math.floor(n.at / 1000) !== Math.floor(e.at / 1000)) says('Mod time differs');
        if (sizeOf(n) !== e.size) says('Size differs'); else if ((n.data || '') !== UTF.decode(e.b)) says('Contents differ');
      }
      return over();
    }
    if (where && !tryTo(() => get(where)).kids) { const e = tryTo(() => { get(where); fail('ENOTDIR'); }); fatal(`${said(rest.each.filter(([k]) => k === 'C').pop()[1])}: Cannot open: ${e.message}`); }
    const inDir = set('one-top-level') == null ? '' : set('one-top-level') === true ? base(f).replace(/(\.tar)?(\.(gz|Z|bz2|xz|zst))?$/, '').replace(/\.(tar|tgz|taz|tbz2?|txz|tzst)$/, '') : set('one-top-level');
    const keepsAll = o.p || (last('no-same-permissions', 'same-permissions') !== 'no-same-permissions' && !sh.uid), old = last('keep-old-files', 'skip-old-files', 'keep-newer-files', 'overwrite', 'unlink-first') || (o.k ? 'keep-old-files' : ''), own = set('same-owner') || (!sh.uid && !o.o);
    const dress = (n, e) => { n.mode = keepsAll ? e.mode : e.mode & 0o777 & ~sh.umask; if (own && !sh.uid) { const u = idOf('passwd', e.user), g = idOf('group', e.group); n.uid = set('numeric-owner') || !e.user || Number.isNaN(u) ? e.uid : u; n.gid = set('numeric-owner') || !e.group || Number.isNaN(g) ? e.gid : g; } if (!o.m) Object.assign(n, { at: e.at, set: e.at, turned: clock() }); };
    const mkdirs = (path, loud = true) => { // the directory it goes into, and those above it
      const up = path.replace(/\/+$/, '').split('/').slice(0, -1).join('/'), shown = where ? path.slice(joined(where, '').length) : path;
      if (!path || path === '/' || tryTo(() => get(path)).kids) return true;
      let e = tryTo(() => { const w = walk(path); if (!w.node) put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777)); else if (w.node.type !== 'd') fail('EEXIST'); });
      if (e?.code === 'ENOENT' && up && mkdirs(up, false)) e = tryTo(() => { const w = walk(path); put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777)); });
      if (e instanceof Error && loud) bad(`${said(shown)}: Cannot mkdir: ${e.message}`);
      return !(e instanceof Error);
    };
    for (const [e, w] of picked) {
      await breathe();
      if (e.kind === 'V') { if (v) row(e, e.path, v > 1); continue; }
      if (o.w && !/^y/i.test(await io.ask(`extract ${curly(e.path)}?`))) continue;
      let path = alter(e.path, 'R');
      if (!path || path === '/') continue;
      if (!o.P && e.path.split('/').includes('..')) { bad(`${said(e.path)}: Member name contains '..'`); continue; }
      if (v) row(e, last('show-transformed-names', 'show-stored-names') === 'show-transformed-names' ? path : e.path, v > 1);
      if (o.O) { if (e.kind === '0') give(io, e.b, e.size - e.b.length); continue; }
      if (inDir && path !== inDir && !path.startsWith(`${inDir}/`)) path = joined(inDir, path);
      const shown = path.replace(/(.)\/+$/, '$1'), to = under(w.where ?? where, shown), up = to.replace(/\/+$/, '').split('/').slice(0, -1).join('/');
      const at = () => walk(to, false), now = tryTo(at), had = now instanceof Error ? null : now.node;
      if (e.kind === '5') {
        let n = had && (had.type === 'd' ? had : had.type === 'l' && set('keep-directory-symlink') && tryTo(() => get(to)).kids ? get(to) : null);
        if (n && old === 'keep-newer-files') { bad(`${said(shown)}: Unexpected inconsistency when making directory`); continue; }
        if (n && old === 'skip-old-files') { if (v) warn(`${said(shown)}: skipping existing file`); continue; }
        if (!n) {
          if (up && !tryTo(() => get(up)).kids) mkdirs(up);
          const made = tryTo(() => { const s = at(); if (s.node) drop(s.dir, s.name); return put(s.dir, s.name, fresh('d', { kids: new Map() }, 0o777)); });
          if (made instanceof Error) { bad(`${said(shown)}: Cannot mkdir: ${made.message}`); continue; }
          n = made;
        } else if (last('no-overwrite-dir', 'overwrite-dir') === 'no-overwrite-dir' || old === 'keep-old-files') continue;
        dirs.push([n, e]);
        continue;
      }
      const link1 = e.kind === '1' || e.kind === '2', task = e.kind === '2' ? `Cannot create symlink to ${curly(e.to)}` : e.kind === '1' ? `Cannot hard link to ${curly(e.to)}` : e.kind === '3' ? 'Cannot mknod' : 'Cannot open';
      if (had) {
        if (old === 'skip-old-files') { if (v) warn(`${said(shown)}: skipping existing file`); continue; }
        if (old === 'keep-newer-files' && Math.floor(had.at / 1000) >= Math.floor(e.at / 1000)) { if (v) warn(`Current ${curly(shown)} is newer or same age`); continue; }
        if (old === 'keep-old-files') { bad(`${said(shown)}: ${task}: ${SAY.EEXIST}`); continue; }
        if (had.type === 'd' && had.kids.size && !set('recursive-unlink')) { bad(`${said(shown)}: ${task}: ${link1 ? SAY.EEXIST : 'Is a directory'}`); continue; }
      } else if (up && !tryTo(() => get(up)).kids) mkdirs(up);
      const er = tryTo(() => {
        const s = at();
        if (e.kind === '3') fail('EPERM');
        if (e.kind === '1') { const n = get(under(w.where ?? where, alter(e.to, 'H')), false); if (n === s.node) return; if (s.node) drop(s.dir, s.name); put(s.dir, s.name, n); n.links++; return; }
        if (s.node && old === 'overwrite' && s.node.type === '-' && e.kind === '0') { if (!can(s.node, 2)) fail('EACCES'); NOTES.forEach((k) => delete s.node[k]); Object.assign(s.node, asFile(e.b, e.note)); touchNode(s.node); dress(s.node, e); return; }
        if (s.node) drop(s.dir, s.name);
        const n = put(s.dir, s.name, e.kind === '2' ? fresh('l', { to: e.to }, 0o777) : fresh('-', asFile(e.b, e.note), 0o600));
        if (e.kind === '2') { if (!o.m) Object.assign(n, { at: e.at, set: e.at, turned: clock() }); n.mode = 0o777; } else { const now = n.at; dress(n, e); if (e.cut) Object.assign(n, { at: now, set: now }); }
      });
      if (er instanceof Error) bad(`${said(shown)}: ${task}: ${er.message}`);
    }
    for (const [n, e] of dirs.reverse()) dress(n, e); // their dates, now that everything is in them
    if (x.wrong === 'cut' && picked.length && x.list[x.list.length - 1].cut) warn('Unexpected EOF in archive');
    return over();
  }

  /* ------------------------------------------------------------------
     zip and unzip: every file with a head of its own, and at the end a list of them all
     ------------------------------------------------------------------ */
  const dosTime = (at) => { const d = new Date(Math.ceil(at / 2000) * 2000); return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), (Math.max(0, d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()]; };
  function zipped(list) { // e: { path, mode, uid, gid, at, read, b, size, note, level, text }, or raw: as it stood in the archive before
    const out = [], heads = [];
    let at = 0;
    for (const e of list) {
      if (e.raw) { heads.push([e.head, at]); out.push(e.raw); at += e.raw.length; continue; }
      const d = e.size && e.level ? deflate(e.b, e.level) : null, { all: gone, left } = shy(e.b, e.size), packs = d && (gone || d.length < e.b.length), body = packs ? d : e.b, name = utf(e.path), [time, date] = dosTime(e.at), secs = (t) => ints(Math.max(0, Math.floor(t / 1000)), 4);
      e.small = body.length + (packs ? left : gone);
      const note = e.note ? utf(JSON.stringify({ ...JSON.parse(e.note), small: e.small })) : [], more = e.note ? [77, 75, ...ints(note.length, 2), ...note] : [], who = [0x75, 0x78, 11, 0, 1, 4, ...ints(e.uid, 4), 4, ...ints(e.gid, 4)];
      const same = [packs ? 20 : 10, 0, packs ? (e.level > 7 ? 2 : e.level < 2 ? 6 : e.level === 2 ? 4 : 0) : 0, 0, packs ? 8 : 0, 0, ...ints(time, 2), ...ints(date, 2), ...ints(crc32(e.b), 4), ...ints(body.length, 4), ...ints(e.size, 4), ...ints(name.length, 2)];
      const x1 = [0x55, 0x54, 9, 0, 3, ...secs(e.at), ...secs(e.read ?? e.at), ...who, ...more], x2 = [0x55, 0x54, 5, 0, 3, ...secs(e.at), ...who, ...more];
      const raw = joinBytes([Uint8Array.from([80, 75, 3, 4, ...same, ...ints(x1.length, 2)]), name, Uint8Array.from(x1), body]);
      heads.push([joinBytes([Uint8Array.from([80, 75, 1, 2, 30, 3, ...same, ...ints(x2.length, 2), 0, 0, 0, 0, e.text ? 1 : 0, 0, e.path.endsWith('/') ? 16 : 0, 0, ...ints(e.mode, 2), 0, 0, 0, 0]), name, Uint8Array.from(x2)]), at]);
      out.push(raw);
      at += raw.length;
    }
    const end = heads.map(([h, from]) => { const c = h.slice(); c.set(ints(from, 4), 42); return c; }), size = end.reduce((n, b) => n + b.length, 0);
    return joinBytes([...out, ...end, Uint8Array.from([80, 75, 5, 6, 0, 0, 0, 0, ...ints(heads.length, 2), ...ints(heads.length, 2), ...ints(size, 4), ...ints(at, 4), 0, 0])]);
  }
  function unzipped(b) { // the list, or null if it isn't an archive
    let end = b.length - 22;
    while (end >= 0 && !(b[end] === 80 && b[end + 1] === 75 && b[end + 2] === 5 && b[end + 3] === 6)) end--;
    if (end < 0) return null;
    const list = [], count = int(b, end + 10, 2), off = end - int(b, end + 12, 4) - int(b, end + 16, 4); // off: how much stands before the archive
    for (let at = int(b, end + 16, 4) + off, i = 0; i < count; i++) {
      if (int(b, at, 4) !== 0x02014b50) return null;
      const [n, x, c] = [28, 30, 32].map((k) => int(b, at + k, 2)), from = int(b, at + 42, 4) + off, t = int(b, at + 12, 2), d = int(b, at + 14, 2), data = from + 30 + int(b, from + 26, 2) + int(b, from + 28, 2), attr = int(b, at + 38, 4), size = int(b, at + 24, 4), small = int(b, at + 20, 4);
      const e = { path: UTF.decode(b.subarray(at + 46, at + 46 + n)), made: b[at + 4], unix: b[at + 5] === 3, needs: b[at + 6], flags: int(b, at + 8, 2), method: int(b, at + 10, 2), crc: int(b, at + 16, 4), small, size, text: b[at + 36] & 1, mode: Math.floor(attr / 65536), at: new Date((d >> 9) + 1980, ((d >> 5) & 15) - 1, d & 31, t >> 11, (t >> 5) & 63, (t & 31) * 2).getTime(), note: '', extra: x > 0, body: b.subarray(data, data + small), raw: b.subarray(from, data + small), head: b.subarray(at, at + 46 + n + x + c) };
      for (let k = at + 46 + n; k < at + 46 + n + x; k += 4 + int(b, k + 2, 2)) { const id = int(b, k, 2); if (id === 0x5455 && b[k + 4] & 1) e.at = int(b, k + 5, 4) * 1000; else if (id === 0x4b4d) { e.note = UTF.decode(b.subarray(k + 4, k + 4 + int(b, k + 2, 2))); try { e.small = JSON.parse(e.note).small ?? small; } catch { e.note = ''; } } }
      e.kind = e.path.endsWith('/') ? 'd' : e.unix && (e.mode & 0o170000) === 0o120000 ? 'l' : '-';
      e.data = () => { const x1 = e.method === 8 ? inflate(e.body) : { data: e.body }; return x1 && !x1.cut ? x1.data : null; };
      list.push(e);
      at += 46 + n + x + c;
    }
    return Object.assign(list, { off, note: UTF.decode(b.subarray(end + 22, end + 22 + int(b, end + 20, 2))) });
  }
  const packs = (n, m) => (n > 0 && n > m ? Math.trunc((Math.trunc((200 * (n - m)) / n) + 1) / 2) : 0);
  async function zip(io, args) {
    const o = {}, names = [], outs = [], ins = [], err = (t) => io.fds.err.write(t), dead = (code, why, more) => { err(`\nzip error: ${why}${more ? ` (${more})` : ''}\n`); return code; };
    let list = null, level = 6;
    const LONG = { 'recurse-paths': 'r', quiet: 'q', verbose: 'v', 'junk-paths': 'j', update: 'u', freshen: 'f', delete: 'd', move: 'm', exclude: 'x', include: 'i', symlinks: 'y', test: 'T', 'no-dir-entries': 'D', 'names-stdin': '@', 'latest-time': 'o', 'strip-extra': 'X', 'no-extra': 'X', 'recurse-patterns': 'R', help: 'h', version: 'V', 'file-sync': 'S', compress: '6' };
    const take = (k) => { if (/\d/.test(k)) level = +k; else if (k === 'x' || k === 'i') list = k === 'x' ? outs : ins; else o[k] = true; };
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '@' && list) { list = null; continue; }
      if (a === '--') { list = null; names.push(...args.slice(i + 1)); break; }
      if (a.startsWith('--')) { const [w, v] = a.slice(2).split(/=(.*)/s), k = LONG[w]; if (!k) return dead(16, 'Invalid command arguments', `long option '${w}' not supported`); list = null; take(k); if (v != null && list) list.push(v); continue; }
      if (a[0] === '-' && a.length > 1) {
        list = null;
        for (let j = 1; j < a.length; j++) { const k = a[j]; if (!/[rqvjufdmxiyT@DoXRhLSA0-9l]/.test(k)) return dead(16, 'Invalid command arguments', `short option '${k}' not supported`); take(k); if (list && j + 1 < a.length) { list.push(a.slice(j + 1)); break; } }
        continue;
      }
      if (list && names.length) list.push(a); else { list = null; names.push(a); }
    }
    if (o.h || (!names.length && !o['@'])) throw new Usage(core.manual('zip'), 0);
    if (o.V || o.L) return io.run(['zip', '--version']);
    const [first, ...from] = names, to = first === '-' || /\.[^/.]+$/.test(base(first)) ? first : `${first}.zip`, say = (t) => { if (!o.q) (to === '-' ? io.fds.err : io.fds.out).write(t); };
    if (o['@']) from.push(...(await io.stdin()).split('\n').filter(Boolean));
    const there = to === '-' ? null : tryTo(() => read(to)), was = there == null || there instanceof Error ? null : unzipped(utf(there));
    if (there instanceof Error && there.code !== 'ENOENT') return dead(15, `Could not create output file`, to);
    if (typeof there === 'string' && there && !was) { err(`\tzip warning: missing end signature--probably not a zip file (did you\n\tzip warning: remember to use binary mode when you transferred it?)\n\tzip warning: (if you are trying to read a damaged archive try -F)\n`); return dead(3, 'Zip file structure invalid', to); }
    const had = new Map((was || []).map((e) => [e.path, { e, raw: e.raw, head: e.head }])), like = (globs) => { const res = globs.map((g) => globRe(g.replace(/^\.\//, ''))); return (p) => res.some((re) => re.test(p)); }, out1 = like(outs), in1 = like(ins);
    if ((o.d || o.f) && !was) return dead(o.d ? 13 : 12, o.d ? 'Missing or empty zip file' : 'Nothing to do!', to);
    if (o.d) {
      const hits = [...had.keys()].filter(like(from));
      from.filter((g) => ![...had.keys()].some(like([g]))).forEach((g) => err(`\tzip warning: name not matched: ${g}\n`));
      if (!hits.length) return dead(12, 'Nothing to do!', to);
      hits.forEach((p) => { say(`deleting: ${p}\n`); had.delete(p); });
      if (!had.size) { err('\tzip warning: zip file empty\n'); const w = walk(to); drop(w.dir, w.name); return 0; }
    }
    const found = [], met = new Set(), lost = [], self = seen(to);
    const add = async (path, n) => { // path: where it is
      await breathe();
      const dir = n.type === 'd', inside = o.j ? base(path) : path.replace(/^(\.?\/+)+/, '').replace(/^(\.\.\/)+/, ''), name = dir ? `${inside.replace(/\/+$/, '')}/` : inside;
      if (n === self) return;
      if (n.type === 'c') return;
      if (!(dir && (o.j || o.D || name === '/' || name === './')) && !(outs.length && out1(name)) && !(ins.length && !in1(name)) && !met.has(name)) { met.add(name); found.push([name, path, n]); }
      if (dir && o.r) { if (!can(n, 5)) { err(`\tzip warning: could not open directory for reading: ${path}\n`); return; } for (const [k, x] of [...listed(n)]) { const y = x.type === 'l' && !o.y ? tryTo(() => get(joined(path, k))) : x; if (y instanceof Error) err(`\tzip warning: name not matched: ${joined(path, k)}\n`); else await add(joined(path, k), y); } }
    };
    if (!o.d) for (const f of o.f && !from.length ? [...had.keys()] : from) { const n = tryTo(() => get(f, !o.y)); if (n instanceof Error) { if (!(o.f && !from.length)) { lost.push(f); err(`\tzip warning: name not matched: ${f}\n`); } continue; } await add(f === '.' ? '.' : f.replace(/(.)\/+$/, '$1'), n); }
    let done = 0, code = 0;
    const gone = [];
    for (const [name, path, n] of found) {
      const now = had.get(name);
      if ((o.f && !now) || ((o.f || o.u) && now && Math.floor(n.at / 1000) <= Math.floor(now.e?.at / 1000 || 0))) continue;
      if (n.type === '-' && !can(n, 4)) { err(`\tzip warning: could not open for reading: ${name}\n`); code = 18; continue; }
      const f = n.type === '-' ? inFile(looked(n)) : { b: n.type === 'l' ? utf(n.to) : new Uint8Array(), size: n.type === 'l' ? bytes(n.to) : 0, note: '' };
      const e = { path: name, mode: { d: 0o40000, l: 0o120000, '-': 0o100000 }[n.type] | n.mode, uid: n.uid, gid: n.gid, at: n.at, read: n.read, ...f, level, text: n.type === '-' && f.b.length > 0 && !f.b.some((c) => c < 7 || (c > 13 && c < 32 && c !== 27)) };
      const raw = zipped([e]), one = unzipped(raw)[0];
      had.set(name, { raw: one.raw, head: one.head, e: one });
      const pc = packs(e.size, e.small), word = one.method ? 'deflated' : 'stored';
      say(`${now ? (o.f ? 'freshening' : 'updating') : '  adding'}: ${name}${o.v ? `\t(in=${e.size}) (out=${e.small})` : ''} (${word} ${pc}%)\n`);
      done++;
      if (o.m) gone.push(path);
    }
    if (!done && !o.d) { if ((o.u || o.f) && !lost.length && found.length) return 12; return dead(12, 'Nothing to do!', lost.length && !was ? `try: zip ${args.filter((a) => a[0] === '-' && a.length > 1 && !/^-[xi]/.test(a)).concat(o.r ? [] : ['-r']).join(' ')} ${first} . -i ${lost.join(' ')}` : to); }
    const all = [...had.values()], b = zipped(all), more = all.reduce((s, x) => s + x.e.small - x.e.body.length, 0);
    if (o.v && !o.q && !o.d) { const [a, c] = all.reduce(([p, q1], x) => [p + x.e.size, q1 + x.e.small], [0, 0]); say(`total bytes=${a}, compressed=${c} -> ${packs(a, c)}% savings\n`); }
    if (to === '-') { if (io.tty) return dead(16, 'Invalid command arguments', 'cannot write zip file to terminal'); give(io, b, more); return code; }
    const n = tryTo(() => open(to));
    if (n instanceof Error) return dead(15, 'Could not create output file', to);
    n.data = UTF.decode(b);
    if (more) n.size = b.length + more;
    if (o.T) say(`test of ${to} OK\n`);
    gone.reverse().forEach((p) => tryTo(() => { const w = walk(p, false); if (w.node && !(w.node.type === 'd' && w.node.kids.size)) drop(w.dir, w.name); }));
    return code;
  }
  async function unzip(io, args) {
    const o = {}, words = [], out = (t) => io.out(t), err = (t) => io.fds.err.write(t), info = io.name === 'zipinfo', wide = (p) => p + ' '.repeat(Math.max(0, 22 - bytes(p))), usage = (code) => { throw new Usage(core.manual('unzip'), code); };
    let q1 = 0, dir = null, skips = null, f = null;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      let not = false; // unzip --o: without -o
      if (a === '--help') usage(0);
      if (f != null && a !== '-x' && !a.startsWith('-d')) { (skips || words).push(a); continue; }
      if (a[0] !== '-') { f = a; continue; }
      if (a.replace(/^-+/, '') === '') usage(10);
      for (const [j, k] of [...a].entries()) {
        if (!j) continue;
        if (k === '-') { not = true; continue; }
        if (k === 'd') { dir = a.slice(j + 1) || args[++i]; if (dir == null) { err('error:  must specify directory to which to extract with -d option\n'); return 10; } break; }
        if (/[POI]/.test(k)) { if (!a.slice(j + 1)) i++; break; }
        if (k === 'x') { if (f != null) skips = []; } else if (!/[lvtpcfunoqjCLzTZaUXKVMhs12m]/.test(k)) usage(10); else if (k === 'q') q1 = Math.max(0, q1 + (not ? -1 : 1)); else if (not) delete o[k]; else o[k] = (o[k] || 0) + 1;
        not = false;
      }
    }
    if (f == null) { if (o.v) return io.run(['unzip', '--version']); usage(o.h || !args.length ? 0 : 10); }
    const file1 = (p) => { const n = seen(p); return n && n.type !== 'd'; }, wild = /[*?[]/.test(base(f)), up = f.slice(0, f.length - base(f).length), same = wild ? globRe(base(f)) : null;
    let path = ['', '.zip', '.ZIP'].map((end) => f + end).find(file1), lone = path != null;
    if (path == null && same) { // unzip '*.zip': one after the other
      const paths = [...(tryTo(() => get(up || '.')).kids || new Map()).keys()].filter((name) => name[0] !== '.' && same.test(name) && file1(up + name)).sort(byName), had = { ok: 0, odd: 0, bad: 0, none: 0 };
      let code = 0, last = 9;
      if (paths.length > 1) {
        for (const name of paths) { if (!q1 && last !== 9) out('\n'); const c = last = await each(up + name); had[c === 9 ? 'none' : c > 1 ? 'bad' : c ? 'odd' : 'ok']++; code = Math.max(code, c); }
        const many = (n, text) => (n ? `${n} ${text(n === 1 ? '' : 's')}\n` : ''), rest = had.odd + had.bad + had.none;
        if (q1 < 3) err((rest || had.ok !== 1 ? '\n' : '') + (had.ok > 1 || (had.ok && rest) ? `${had.ok} archive${had.ok === 1 ? ' was' : 's were'} successfully processed.\n` : '') + many(had.odd, (x) => `archive${x} had warnings but no fatal errors.`) + many(had.bad, (x) => `archive${x} had fatal errors.`) + many(had.none, (x) => `file${x} had no zipfile directory.`) + (paths.length === had.none ? 'No zipfiles found.\n' : ''));
        return code;
      }
      if (paths.length) { path = up + paths[0]; lone = true; }
    }
    if (path != null && !can(seen(path), 4)) { err(`error:  cannot open zipfile [ ${path} ]\n        ${SAY.EACCES}\n`); path = null; }
    if (path == null) { err(`${io.name}:  cannot find or open ${f}, ${f}.zip or ${f}.ZIP.\n${same ? '\nNo zipfiles found.\n' : ''}`); return 9; }
    return each(path);
    async function each(path) {
      const n = seen(path), b = utf(looked(n).data || ''), zipOnly = info || o.Z, some = words.length || skips, long = o.l || o.m || o.s || o.v, names = zipOnly && (o[1] || o[2]), only = zipOnly && !names && !long && !some && (o.h || o.t); // only: zipinfo -h, nothing but the first two lines
      const top = zipOnly ? !o[1] && (o.h || (!o[2] && !some && !only)) : !o.p && !o.T && !q1, total = zipOnly && !o[1] && (o.t || (!o[2] && !some && !only)), list = unzipped(b);
      if (dir && (o.l || o.v || o.t || o.p || o.c || o.T || zipOnly)) err('caution:  not extracting; -d ignored\n');
      if (top) out(`Archive:  ${path}\n`);
      if (!list) { err(`${q1 ? `[${path}]\n` : ''}  End-of-central-directory signature not found.  Either this file is not\n  a zipfile, or it constitutes one disk of a multi-part archive.  In the\n  latter case the central directory and zipfile comment will be found on\n  the last disk(s) of this archive.\n`); if (path !== f && wild && !lone) return 9; err(`${io.name}:  cannot find zipfile directory in one of ${f} or\n        ${f}.zip, and cannot find ${path}.ZIP, period.\n${wild ? '\nNo zipfiles found.\n' : ''}`); return 9; }
      if (top && zipOnly) out(`Zip file size: ${sizeOf(n)} bytes, number of entries: ${list.length}\n`);
      if (list.off > 0) err(`warning [${path}]:  ${list.off} extra byte${list.off === 1 ? '' : 's'} at beginning or within zipfile\n  (attempting to process anyway)\n`);
      if (o.z && list.note) out(`${list.note}\n`);
      if (o.z && !zipOnly) return 0;
      if (o.T && !zipOnly) { n.at = n.set = Math.max(...list.map((e) => e.at)); if (!q1) out(`Updated time stamp for ${path}.\n`); return 0; }
      const res = (globs) => globs.map((g) => { const re = globRe(g); return { g, re: o.C ? new RegExp(re.source, 'iu') : re, hit: false }; }), wants = res(words), nots = res(skips || []), fitsOne = (rs, p) => { const r = rs.find((x) => x.re.test(p)); if (r) r.hit = true; return !!r; };
      const picked = list.filter((e) => (!wants.length || fitsOne(wants, e.path)) && !(nots.length && fitsOne(nots, e.path)));
      const unmet = () => { for (const r of wants) if (!r.hit) err(`caution: filename not matched:  ${r.g}\n`); for (const r of nots) if (!r.hit) err(`caution: excluded filename not matched:  ${r.g}\n`); return (list.length && !picked.length) || wants.some((r) => !r.hit) ? 11 : list.off > 0 ? 1 : 0; };
      const day = (t, how) => strftime(how, new Date(t)), tenths = (u, c) => (u ? (u >= c ? Math.trunc((1000 * (u - c) + u / 2) / u) : -Math.trunc((1000 * (c - u) + u / 2) / u)) : 0), whole1 = (r) => `${r < 0 ? '-' : ''}${Math.trunc((Math.abs(r) + 5) / 10)}%`, sum = (k) => picked.reduce((s, e) => s + e[k], 0), files = (k) => `${k} file${k === 1 ? '' : 's'}`, way = (e) => 'NXFS'[(e.flags >> 1) & 3];
      if (zipOnly) {
        if (!only) picked.forEach((e) => out(names ? `${e.path}\n` : `${rwx({ type: e.kind, mode: e.mode }).slice(0, 10)}  ${(e.made / 10).toFixed(1)} ${e.unix ? 'unx' : 'fat'} ${String(e.size).padStart(8)} ${e.text ? 't' : 'b'}${e.extra ? 'x' : '-'}${o.l ? ` ${String(e.small).padStart(8)}` : o.m ? `${String(Math.trunc((tenths(e.size, e.small) + 5) / 10)).padStart(3)}%` : ''} ${e.method ? `def${way(e)}` : 'stor'} ${day(e.at, o.T ? '%Y%m%d.%H%M%S' : '%y-%b-%d %H:%M')} ${e.path}\n`));
        const r = tenths(sum('size'), sum('small'));
        if (total) out(`${files(picked.length)}, ${sum('size')} bytes uncompressed, ${sum('small')} bytes compressed:  ${r < 0 ? '-' : ''}${Math.trunc(Math.abs(r) / 10)}.${Math.abs(r) % 10}%\n`);
        return unmet();
      }
      if (o.v) {
        if (q1 < 2) out(' Length   Method    Size  Cmpr    Date    Time   CRC-32   Name\n--------  ------  ------- ---- ---------- ----- --------  ----\n');
        picked.forEach((e) => out(`${String(e.size).padStart(8)}  ${(e.method ? `Defl:${way(e)}` : 'Stored').padEnd(7)}${String(e.small).padStart(8)} ${whole1(tenths(e.size, e.small)).padStart(4)} ${day(e.at, '%Y-%m-%d %H:%M')} ${e.crc.toString(16).padStart(8, '0')}  ${e.path}\n`));
        if (q1 < 2) out(`--------          -------  ---                            -------\n${String(sum('size')).padStart(8)}         ${String(sum('small')).padStart(8)} ${whole1(tenths(sum('size'), sum('small'))).padStart(4)}                            ${files(picked.length)}\n`);
        return picked.length ? +(list.off > 0) : 11;
      }
      if (o.l) {
        if (q1 < 2) out('  Length      Date    Time    Name\n---------  ---------- -----   ----\n');
        picked.forEach((e) => out(`${String(e.size).padStart(9)}  ${day(e.at, '%Y-%m-%d %H:%M')}   ${e.path}\n`));
        if (q1 < 2) out(`---------                     -------\n${String(sum('size')).padStart(9)}                     ${files(picked.length)}\n`);
        return picked.length ? +(list.off > 0) : 11;
      }
      let code = 0, all = o.o ? 'y' : o.n ? 'n' : '';
      const newDir = (at) => { const w = walk(at); if (w.node) fail('EEXIST'); put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777)); };
      const made1 = [], links = [], inTo = (p) => (dir ? joined(dir, p) : p), stuck = (e, why) => { err(`checkdir error:  ${why}\n                 unable to process ${e.path}.\n`); code = 2; };
      const mkdirs = (path1, e) => { let at = path1[0] === '/' ? '/' : ''; for (const p of path1.split('/').filter(Boolean)) { at = under(at, p); if (seen(at)?.type === 'd') continue; const er = seen(at) || tryTo(() => newDir(at)); if (er) { stuck(e, er instanceof Error ? `cannot create ${at}\n                 ${er.message}` : `${at} exists but is not directory`); return false; } } return true; };
      if (dir && !o.t && !o.p && !o.c && seen(dir)?.type !== 'd') { const er = tryTo(() => newDir(dir)); if (er) { err(`checkdir:  cannot create extraction directory: ${dir}\n           ${er.message}\n`); return 2; } }
      for (const e of picked) {
        await breathe();
        let name = o.j ? base(e.path) : e.path;
        if (o.L) name = name.toLowerCase();
        if (/(^|\/)\.\.(\/|$)|^\//.test(name) && !o.t) { const safe1 = name.replace(/^\/+/, '').split('/').filter((p) => p !== '..').join('/'); err(name[0] === '/' ? `warning:  stripped absolute path spec from ${e.path}\n` : `warning:  skipped "../" path component(s) in ${e.path}\n`); name = safe1; code = Math.max(code, 1); }
        if (o.t) { const d = e.kind === 'd' ? new Uint8Array() : e.data(), ok = d && crc32(d) === e.crc; if (!q1) out(`    testing: ${wide(e.path)}  ${ok ? ' OK\n' : ''}`); if (!ok) { err(d ? ` bad CRC ${crc32(d).toString(16).padStart(8, '0')}  (should be ${e.crc.toString(16).padStart(8, '0')})\n` : '\n  error:  invalid compressed data to inflate\n'); code = 2; } continue; }
        if (e.kind === 'd') {
          if (o.p || o.c || o.j || o.f) continue;
          const at = inTo(name).replace(/(.)\/+$/, '$1');
          if (seen(at)?.type !== 'd') { if (!mkdirs(at, e)) continue; if (!q1) out(`   creating: ${inTo(name)}\n`); made1.push([at, e]); }
          continue;
        }
        const d = e.data();
        if (!d || crc32(d) !== e.crc) { err(d ? `  inflating: ${wide(e.path)}   bad CRC ${crc32(d).toString(16).padStart(8, '0')}  (should be ${e.crc.toString(16).padStart(8, '0')})\n` : `  inflating: ${wide(e.path)}  \n  error:  invalid compressed data to inflate\n`); code = 2; if (!d) continue; }
        const verb = e.method ? '  inflating' : ' extracting';
        if (o.p || o.c) { if (o.c && !q1) out(`${verb}: ${wide(e.path)}  \n`); give(io, d, e.size - d.length); if (o.c) out(q1 ? '' : '\n'); continue; }
        const upTo = inTo(name).split('/').slice(0, -1).join('/');
        let to = inTo(name), say = all;
        const there = () => seen(to, false), now = there();
        if (o.f && !now) continue;
        if (now && now.type === 'd') { err(`error:  cannot delete old ${to}\n        Is a directory\n`); code = 50; continue; }
        if ((o.u || o.f) && now && Math.floor(now.at / 1000) >= Math.floor(e.at / 1000)) continue;
        while (there() && !say) { // a file is there already: replace it?
          const a = await io.ask(`replace ${to}? [y]es, [n]o, [A]ll, [N]one, [r]ename: `, null);
          if (a == null) { err(' NULL\n(EOF or read error, treating as "[N]one" ...)\n'); say = all = 'n'; code = 1; } else if (a[0] === 'A') say = all = 'y'; else if (a[0] === 'N') say = all = 'n'; else if (/^[ynY]/.test(a)) say = a[0].toLowerCase(); else if (/^[rR]/.test(a)) to = inTo((await io.ask('new name: ')) || name); else err(`error:  invalid response [${a || '{ENTER}'}]\n`);
        }
        if (there() && say === 'n') continue;
        if (upTo && !mkdirs(upTo, e)) continue;
        const er = tryTo(() => { const w = walk(to, false); if (w.node) drop(w.dir, w.name); const m = put(w.dir, w.name, e.kind === 'l' ? fresh('l', { to: UTF.decode(d) }, 0o777) : fresh('-', asFile(d, e.note), 0o600)); m.mode = e.kind === 'l' ? 0o777 : e.unix ? e.mode & (o.K ? 0o7777 : 0o777) : 0o666 & ~core.sh.umask; Object.assign(m, { at: e.at, set: e.at, turned: clock() }); });
        if (er instanceof Error) { err(`error:  cannot create ${to}\n        ${er.message}\n`); code = 50; continue; }
        if (e.kind === 'l') links.push([to, UTF.decode(d)]);
        if (!q1) out(e.kind === 'l' ? `    linking: ${wide(to)}  -> ${UTF.decode(d)} \n` : `${verb}: ${wide(to)}  ${o.a ? `[${e.text ? 'text' : 'binary'}] ` : ''}\n`.replace(/ \n$/, (s) => (o.a ? '\n' : s)));
      }
      if (links.length && !q1) out(`finishing deferred symbolic links:\n${links.map(([p, t]) => `  ${wide(p)} -> ${t}\n`).join('')}`);
      made1.reverse().forEach(([p, e]) => { const m = seen(p); if (m && e.unix) Object.assign(m, { mode: e.mode & 0o777, at: e.at, set: e.at, turned: clock() }); });
      code = Math.max(unmet(), code);
      if (o.t && q1 < 2) out(!picked.length && !wants.some((r) => !r.hit) ? `Caution:  zero files tested in ${path}.\n` : code > 1 ? `At least one error was detected in ${path}.\n` : some ? `No errors detected in ${path} for the ${files(picked.length)} tested.\n` : `No errors detected in compressed data of ${path}.\n`);
      return code;
    }
  }

  /* ------------------------------------------------------------------
     file: how it starts, and for a text what is written in it
     ------------------------------------------------------------------ */
  // the program on the first line of a script. Where it knows it: b /bin, u /usr/bin, l /usr/local/bin, e with env in front
  const RUNS = { bash: ['bule', 'Bourne-Again shell'], sh: ['b', 'POSIX shell'], ksh: ['b', 'Korn shell'], csh: ['b', 'C shell'], tcsh: ['bu', 'Tenex C shell'], dash: ['bu', 'Dash shell'], zsh: ['bue', "Paul Falstad's zsh"], fish: ['ue', 'fish shell'], python: ['ule', 'Python', 'text/x-script.python'], ruby: ['ule', 'Ruby', 'text/x-ruby'], perl: ['bule', 'Perl', 'text/x-perl'], awk: ['bu', 'awk', 'text/x-awk'], gawk: ['bu', 'GNU awk', 'text/x-gawk'], php: ['bu', 'PHP', 'text/x-php'], lua: ['ule', 'Lua', 'text/x-lua'], tclsh: ['bue', 'Tcl/Tk', 'text/x-tcl'], node: ['bue', 'Node.js', 'text/javascript'], nodejs: ['bue', 'Node.js', 'text/javascript'] };
  // [how it starts, how file calls it, its kind for -i, --extension]. % is the kind of text, %x the same for a script
  const STARTS = [
    [/^BZh(\d)/, 'bzip2 compressed data, block size = $100k', 'application/x-bzip2', 'bz2'], [/^\xfd7zXZ\0/, 'XZ compressed data, checksum CRC64', 'application/x-xz', 'xz'], [/^\(\xb5\/\xfd/, 'Zstandard compressed data (v0.8+), Dictionary ID: None', 'application/zstd', 'zst'],
    [/^%PDF-(\d\.\d)/, 'PDF document, version $1', 'application/pdf', 'pdf'], [/^RIFF[^]{4}WEBP/, 'RIFF (little-endian) data, WebP image', 'image/webp', 'webp'], [/^RIFF[^]{4}WAVE/, 'RIFF (little-endian) data, WAVE audio', 'audio/x-wav', 'wav/wave'], [/^OggS/, 'Ogg data', 'application/ogg', ''], [/^fLaC/, 'FLAC audio bitstream data', 'audio/flac', ''],
    [/^!<arch>\ndebian-binary/, 'Debian binary package (format 2.0), with control.tar.xz ', 'application/vnd.debian.binary-package', 'deb/udeb/ipk'], [/^!<arch>\n/, 'current ar archive', 'application/x-archive', 'a/lib/ar'], [/^7z\xbc\xaf'\x1c\0\x04/, '7-zip archive data, version 0.4', 'application/x-7z-compressed', '7z/cb7'], [/^Rar!\x1a\x07/, 'RAR archive data', 'application/vnd.rar', 'rar'], [/^SQLite format 3\0/, 'SQLite 3.x database', 'application/vnd.sqlite3', 'sqlite/sqlite3/db/db3'],
  ], SOURCES = [
    [/^<\?xml[^]*?<svg|^\s*<svg/i, 'SVG Scalable Vector Graphics image', 'image/svg+xml', 'svg'], [/^<\?xml version=["']([\d.]+)/, 'XML $1 document, %', 'text/xml'], [/<(!doctype html|html|head|title|script|style|table)\b|<a href=/i, 'HTML document, %', 'text/html'], [/^<\?php/, 'PHP script, %', 'text/x-php'],
    [/^-----BEGIN CERTIFICATE( REQUEST)?-----/, (m) => `PEM certificate${(m[1] || '').toLowerCase()}`, 'application/x-pem-file'], [/^-----BEGIN RSA PRIVATE KEY-----/, 'PEM RSA private key', 'text/x-ssl-private-key', 'key/priv'], [/^-----BEGIN OPENSSH PRIVATE KEY-----/, 'OpenSSH private key', 'application/x-pem-file'], [/^-----BEGIN PRIVATE KEY-----/, 'OpenSSH private key (no password)', 'text/x-ssh-private-key', 'key'], [/^-----BEGIN PUBLIC KEY-----/, 'OpenSSH public key', 'text/x-ssh-public-key', 'pub'],
    [/^(?:ssh-(ed25519|rsa|dss)|(ecdsa)-sha2-\S+) /, (m) => `OpenSSH ${(m[2] || m[1]).toUpperCase().replace('DSS', 'DSA')} public key`, 'text/x-ssh-public-key', 'pub'],
    [/^-----BEGIN PGP PUBLIC KEY BLOCK-----/, 'PGP public key block', 'application/pgp-keys', 'asc'], [/^-----BEGIN PGP MESSAGE-----/, 'PGP message', 'application/pgp-encrypted', 'asc'], [/^-----BEGIN PGP SIGNATURE-----/, 'PGP signature', 'application/pgp-signature', 'asc'],
    [/^(diff --git .*)\n(.*)\n(.*)\n/, 'unified diff output text, 1st line "$1", 2nd line "$2", 3rd line "$3", %', 'text/x-diff', 'diff/patch/dif/pch/rej'], [/^--- .*\n\+\+\+ .*\n@@/, 'unified diff output, %', 'text/x-diff', 'diff/patch/dif/pch/rej'], [/^\*\*\* .*\n--- .*\n\*\*\*/, 'context diff output, %', 'text/x-diff', 'diff/patch/dif/pch/rej'], [/^diff /, 'diff output, %', 'text/x-diff', 'diff/patch'],
    [/^(From|Subject|Date): /, 'news or mail, %', 'message/rfc822'], [/^(From .*)/, 'Mailbox text, 1st line "$1"', 'application/mbox'], [/^#EXTM3U/, 'M3U playlist, %', 'audio/x-mpegurl'], [/^@echo off/i, 'DOS batch file, %', 'text/x-msdos-batch', 'bat'], [/^\.(\\"|TH )/, 'troff or preprocessor input, %', 'text/troff'], [/^\\documentclass/m, 'LaTeX 2e document, %', 'text/x-tex'], [/^\\(begin|section|chapter)\{/m, 'LaTeX document, %', 'text/x-tex'], [/^<!--/, 'exported SGML document, %', 'text/plain'],
    [/^(CFLAGS|VPATH|LDFLAGS|all:|\.PRECIOUS)/m, 'makefile script, %', 'text/x-makefile'], [/^\s*(public|private|protected):|^\s*namespace\s+\w+\s*\{|^\s*template\s*<.*>\s*$|^\s*using\s+(namespace\s+)?std\b|^\s*virtual\s+\w+/m, 'C++ source, %', 'text/x-c++'],
    [/^import .*from ['"]|^export (default|const|let|function|class|async)\b|^['"]use strict['"]|^\(function ?\(|^module\.exports|^const .*= require\(/m, 'JavaScript source, %', 'text/javascript', 'js'], [/^#include|^#\s*ifn?def[^]*?^#\s*(define|endif)|^#define|^#\s*pragma/m, 'C source, %', 'text/x-c'], [/^class\s+\w+\s*\{/m, 'C++ source, %', 'text/x-c++'], [/main\(String|^import .*;$/m, 'Java source, %', 'text/x-java'], [/^\s*extern\s|^\s*char( \*|\*).+;\s*$|^(struct|union)\s+\w+|main\([^)]*\)\s*\{/m, 'C source, %', 'text/x-c'],
    [/^from\s+[\w.]+\s+import\s|^[ \t]*def\s+\w+\s*\([\w\s*,]*\)\s*:(?![^\n])|^class\s+\w+(\(.*\))?\s*:(\s+pass)?(?![^\n])|^if __name__ == ["']__main__["']:|^try:[^]*?^\s*(except.*|finally):$/m, 'Python script, %x', 'text/x-script.python'], [/^"""/, 'Python script, %x', 'text/plain'], [/^\s*require\s+['"][^]*?^\s*end\b|^(module|class)\s+[A-Z]\w*(\s*<\s*\w+)?\n[^]*?^end\b/m, 'Ruby script, %', 'text/x-ruby'], [/^\s*BEGIN\s*\{/m, 'awk or perl script, %', 'text/plain'],
  ];
  // a text? Then what its letters are and how its lines end. exe: a script, which is something to run
  function written(b) {
    let n = b.length;
    while (n > 1 && !b[n - 1]) n--;
    if (n < b.length && n % 2) n++;
    const cut = b.subarray(0, n), plain = (c) => (c > 31 && c < 127) || (c > 6 && c < 14) || c === 26 || c === 27, wide = cut[0] === 0xff && cut[1] === 0xfe ? 'le' : cut[0] === 0xfe && cut[1] === 0xff ? 'be' : '';
    let s = wide ? '' : UTF.decode(cut), code = '', set = '';
    if (wide) { for (let i = 2; i + 1 < n; i += 2) s += String.fromCharCode(wide === 'le' ? cut[i] | (cut[i + 1] << 8) : (cut[i] << 8) | cut[i + 1]); [code, set] = [`Unicode text, UTF-16, ${wide === 'le' ? 'little' : 'big'}-endian`, `utf-16${wide}`]; } else if (cut.every(plain)) [code, set] = ['ASCII', 'us-ascii']; else if (!cut.every((c) => c > 127 || plain(c))) return null; else if (!/[\udc80-\udcff]/u.test(s)) [code, set] = [`Unicode text, UTF-8${s[0] === '\ufeff' ? ' (with BOM)' : ''}`, 'utf-8']; else { [code, set] = cut.every((c) => c > 159 || plain(c)) ? ['ISO-8859', 'iso-8859-1'] : ['Non-ISO extended-ASCII', 'unknown-8bit']; s = Array.from(cut, (c) => String.fromCharCode(c)).join(''); }
    const count = { CRLF: 0, CR: 0, LF: 0 }, kinds = () => Object.keys(count).filter((k) => count[k]);
    let long = 0, last = -1, i = 0, was = '';
    for (const c of s) {
      if (c === '\n') { count[was === '\r' ? 'CRLF' : 'LF']++; last = i; } else if (was === '\r') count.CR++;
      if (c === '\r') last = i;
      if (i > last + 300) long = Math.max(long, i - last);
      was = c;
      i++;
    }
    const ends = kinds(), after = `${long ? `, with very long lines (${long})` : ''}${!ends.length ? ', with no line terminators' : ends.join() === 'LF' ? '' : `, with ${ends.join(', ')} line terminators`}${s.includes('\x1b') ? ', with escape sequences' : ''}${s.includes('\b') ? ', with overstriking' : ''}`;
    return { s, code, set: n < b.length ? 'binary' : set, say: (exe) => `${code} text${exe ? ' executable' : ''}${after}` };
  }
  const isCsv = (s) => { // ten lines at most, and as many commas in each
    let most = 0, lines = 0, at = 0;
    for (let n = 0; at < s.length; at++) {
      if (s[at] === '"') { at = s.indexOf('"', at + 1); if (at < 0) return false; } else if (s[at] === ',') n++; else if (s[at] === '\n') { if (!n || (most && n !== most)) return false; most = n; n = 0; if (++lines === 10) return true; }
    }
    return lines > 1;
  };
  const isJson = (s) => { const ok = (l) => { try { return typeof JSON.parse(l) === 'object'; } catch { return false; } }; if (!/^\s*[[{]/.test(s)) return ''; if (ok(s)) return 'JSON text data'; const lines = s.trimEnd().split('\n'); return lines.length > 1 && lines.every((l) => /^\s*[[{]/.test(l) && ok(l)) ? 'New Line Delimited JSON text data' : ''; };
  // what is in it: [the words, the kind for -i, --extension, the letters]. off: the tests to leave out
  function within(n, off) {
    const b = utf(looked(n).data || ''), size = sizeOf(n), first = String.fromCharCode(...b.subarray(0, 600)), be = (at, k) => { let v = 0; for (let i = 0; i < k; i++) v = v * 256 + b[at + i]; return v; };
    if (!size) return ['empty', 'inode/x-empty', '', 'binary'];
    const text = b.length < size && !n.gz ? null : written(b), set = text ? text.set : 'binary', stamp = (t) => strftime('%a %b %e %H:%M:%S %Y', new Date(t));
    if (!off.has('elf') && /^\x7fELF\x02\x01\x01/.test(first)) {
      const [who, ld, for1] = /^(aarch64|arm)/.test(MACHINE) ? ['ARM aarch64', '/lib/ld-linux-aarch64.so.1', '3.7.0'] : ['x86-64', '/lib64/ld-linux-x86-64.so.2', '4.4.0'];
      if (n.prog || n.daemon) return [`ELF 64-bit LSB pie executable, ${who}, version 1 (SYSV), dynamically linked, interpreter ${ld}, for GNU/Linux ${for1}, stripped`, 'application/x-pie-executable', '', 'binary'];
      return size > 64 ? [`ELF 64-bit LSB shared object, ${who}, version 1 (SYSV), dynamically linked, stripped`, 'application/x-sharedlib', '', 'binary'] : ['ELF 64-bit LSB (SYSV)', 'application/octet-stream', '', 'binary'];
    }
    if (!off.has('elf') && /^\x7fELF/.test(first)) return ['ELF', 'application/octet-stream', '', 'binary'];
    if (n.pack && !off.has('soft')) return n.pack.kind === 'deb' ? ['Debian binary package (format 2.0), with control.tar.xz , data compression xz', 'application/vnd.debian.binary-package', 'deb/udeb/ipk', 'binary'] : ['Zstandard compressed data (v0.8+), Dictionary ID: None', 'application/zstd', 'zst', 'binary'];
    if (!off.has('tar') && b.length >= 512 && b[0] && parseInt(first.slice(148, 156), 8) === checksum(b, 0)) return first.slice(257, 263) === 'ustar ' ? ['POSIX tar archive (GNU)', 'application/x-tar', 'tar/gtar', 'binary'] : first.slice(257, 262) === 'ustar' ? ['POSIX tar archive', 'application/x-tar', 'tar/ustar', 'binary'] : ['tar archive', 'application/x-tar', 'tar', 'binary'];
    if (text) {
      const json = off.has('json') ? '' : isJson(text.s);
      if (json) return [json, json[0] === 'N' ? 'application/x-ndjson' : 'application/json', '', set];
      if (!off.has('csv') && isCsv(text.s)) return [`CSV ${text.code} text`, 'text/csv', '', set];
    }
    if (b.length === 1 && size === 1) return ['very short file (no magic)', 'application/octet-stream', '', 'binary'];
    if (!off.has('soft')) {
      if (/^\x1f\x8b\x08/.test(first)) {
        const p = gunzipped(b).parts[0], name = b[3] & 8, at = int(b, 4, 4);
        return [`gzip compressed data${p && p.name ? `, was "${p.name}"` : ''}${at ? `, last modified: ${stamp(at * 1000)}` : ''}${b[8] === 2 ? ', max compression' : b[8] === 4 ? ', max speed' : ''}, from Unix, original size modulo 2^32 ${size > b.length && p && p.note ? noted(p.note).size ?? int(b, b.length - 4, 4) : int(b, b.length - 4, 4)}`, 'application/gzip', name ? 'gz/tgz/tpz/zabw/svgz/adz/kmy/xcfgz' : 'gz/tgz/tpz/ipk/vbox-extpack/svgz/blend/dia/gnucash/rdata/xoj', 'binary'];
      }
      if (/^PK(\x03\x04|\x05\x06)/.test(first)) { const e = (unzipped(b) || [])[0]; if (first[2] === '\x05') return ['Zip archive data (empty)', 'application/zip', 'zip/cbz', 'binary']; if (e) return [`Zip archive data, made by v${(e.made / 10).toFixed(1)} UNIX, extract using at least v${(e.needs / 10).toFixed(1)}, last modified ${strftime('%b %d %Y %H:%M:%S', new Date(e.at))}, uncompressed size ${e.size}, method=${e.method ? 'deflate' : 'store'}`, 'application/zip', '', 'binary']; }
      if (/^\x89PNG\r\n\x1a\n[^]{4}IHDR/.test(first)) return [`PNG image data, ${be(16, 4)} x ${be(20, 4)}, ${b[24]}-bit${{ 0: ' grayscale', 2: '/color RGB', 3: ' colormap', 4: ' gray+alpha', 6: '/color RGBA' }[b[25]] || ''}, ${b[28] ? '' : 'non-'}interlaced`, 'image/png', 'png', 'binary'];
      if (/^GIF8[79]a/.test(first)) return [`GIF image data, version ${first.slice(3, 6)}, ${int(b, 6, 2)} x ${int(b, 8, 2)}`, 'image/gif', 'gif', 'binary'];
      if (/^\xff\xd8\xff/.test(first)) {
        let more = first.slice(6, 10) === 'JFIF' ? `, JFIF standard ${b[11]}.${p2(b[12])}, ${['aspect ratio', 'resolution (DPI)', 'resolution (DPCM)'][b[13]]}, density ${be(14, 2)}x${be(16, 2)}, segment length ${be(4, 2)}` : '';
        for (let at = 2; at + 9 < b.length && b[at] === 0xff; at += 2 + be(at + 2, 2)) if (b[at + 1] === 0xc0 || b[at + 1] === 0xc2) { more += `, ${b[at + 1] === 0xc0 ? 'baseline' : 'progressive'}, precision ${b[at + 4]}, ${be(at + 7, 2)}x${be(at + 5, 2)}, components ${b[at + 9]}`; break; }
        return [`JPEG image data${more}`, 'image/jpeg', 'jpeg/jpg/jpe/jfif', 'binary'];
      }
      if (/^\xca\xfe\xba\xbe/.test(first) && be(6, 2) > 44) return [`compiled Java class data, version ${be(6, 2)}.${be(4, 2)} (Java ${be(6, 2) > 52 ? `SE ${be(6, 2) - 44}` : `1.${be(6, 2) - 44}`})`, 'application/x-java-applet', 'class', 'binary'];
      if (String.fromCharCode(...b.subarray(32769, 32774)) === 'CD001') return [`ISO 9660 CD-ROM filesystem data '${UTF.decode(b.subarray(32808, 32840)).trimEnd()}'`, 'application/x-iso9660-image', 'iso/iso9660', 'binary'];
      const run = first.match(/^#!\s*(\S*)(?:[ \t]+(.*))?(\n?)/);
      if (run) {
        const env = base(run[1]) === 'env', name = env ? (run[2] || '').split(/\s/)[0] : base(run[1]), from = env ? 'e' : { '/bin/': 'b', '/usr/bin/': 'u', '/usr/local/bin/': 'l' }[run[1].slice(0, -name.length)], [where, words, mime = 'text/x-shellscript'] = RUNS[name] || (/^(python|lua)[\d.]+$/.test(name) && RUNS[name.replace(/[\d.]+$/, '')]) || [''];
        const [who, kind] = run[3] && from && where.includes(from) ? [`${words} script`, mime] : [`a ${env ? (run[2] || '').replace(/^(-S\s+)?/, '') : `${run[1]}${run[2] ? ` ${run[2].trimEnd()}` : ''}`} script`, 'text/plain'];
        return [!text ? `${who} executable (binary data)` : words === 'Perl' && kind === mime ? `${who} text executable` : words === 'Node.js' && kind === mime ? `${who} executable, ${text.say()}` : `${who}, ${text.say(true)}`, text ? kind : 'application/octet-stream', '', set];
      }
      const start = text ? text.s.slice(0, 8192) : '';
      for (const [re, words, mime, ext = ''] of text ? [...STARTS, ...SOURCES] : STARTS) { const m = (STARTS.some(([x]) => x === re) ? first : start).match(re); if (m) return [(typeof words === 'string' ? words.replace(/\$(\d)/g, (x, k) => m[k]) : words(m)).replace(/%(x?)$/, (x, exe) => text.say(exe)), mime, ext, set]; }
    }
    return text && !off.has('text') && !off.has('ascii') ? [text.say(), 'text/plain', '', set] : ['data', 'application/octet-stream', '', 'binary'];
  }
  async function fileKind(io, args) {
    let o, rest;
    const usage = (text = '') => { throw new Usage(text + core.manual('file'), 1); };
    try { [o, rest] = io.opts('bcCdEhikLlNnprsSvzZ0e:F:f:m:P:αβγδε:', { brief: 'b', 'checking-printout': 'c', compile: 'C', debug: 'd', 'no-dereference': 'h', mime: 'i', 'keep-going': 'k', list: 'l', dereference: 'L', 'no-pad': 'N', 'no-buffer': 'n', 'preserve-date': 'p', raw: 'r', 'special-files': 's', 'no-sandbox': 'S', uncompress: 'z', 'uncompress-noreport': 'Z', print0: '0', exclude: 'e', 'exclude-quiet': 'ε', separator: 'F', 'files-from': 'f', 'magic-file': 'm', parameter: 'P', apple: 'α', extension: 'β', 'mime-type': 'γ', 'mime-encoding': 'δ', version: 'v' }); } catch (e) { if (e instanceof Usage && /\nTry/.test(e.message)) usage(e.message.replace(/Try[^]*/, '')); throw e; }
    const all = o.all || [], given = (k) => all.filter(([x]) => x === k).map(([, v]) => v), TESTS = ['apptype', 'ascii', 'cdf', 'compress', 'csv', 'elf', 'encoding', 'soft', 'tar', 'json', 'simh', 'text', 'tokens'], off = new Set([...given('e'), ...given('ε')]);
    if (o.v) return io.run(['file', '--version']);
    if (given('e').some((t) => !TESTS.includes(t))) usage();
    if (o.m != null && !seen(o.m)) stop(io, 'could not find any valid magic files! (No such file or directory)');
    if (o.C) stop(io, 'could not find any valid magic files!');
    if (o.c || o.l) return 0;
    if (!rest.length && o.f == null) usage();
    const zero = all.filter(([k]) => k === '0').length, sep = o.F ?? ':', most = given('P').map((p) => p.match(/^bytes=(\d+)$/)).filter(Boolean).pop();
    const clean = (f) => f.replace(/[\0-\x1f\x7f]/g, (c) => `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}`);
    const print = (f, w, text) => { io.out(`${o.b || !f ? '' : `${f === '-' ? '/dev/stdin' : clean(f)}${zero ? '\0' : ''}${zero > 1 ? '' : `${sep}${' '.repeat(o.N ? 1 : w - cells(clean(f)) + 1)}`}`}${text}${zero > 1 ? '\0' : '\n'}`); };
    const one = async (f) => {
      const cannot = (why) => { if (o.E) io.code = 1; return `${o.E ? 'ERROR: cannot stat' : 'cannot open'} \`${f}' (${why})`; };
      let n = f === '-' ? { type: '-', mode: 0o600, data: await io.stdin(), uid: core.sh.uid, size: undefined } : tryTo(() => get(f, !!o.L));
      if (n instanceof Error) return cannot(n.message);
      if (most) n = { type: n.type, mode: n.mode, uid: n.uid, gid: n.gid, data: UTF.decode(utf(n.data || '').subarray(0, +most[1])) };
      const marks = (x) => ['setuid', 'setgid', 'sticky'].filter((t, i) => n.mode & (0o4000 >> i)).map((t) => t + x).join('');
      const is = n.type === 'l' ? (seen(f) ? [`symbolic link to ${n.to}`, 'inode/symlink', '', 'binary'] : [`broken symbolic link to ${n.to}`, 'inode/symlink', null])
        : n.type === 'd' ? [`${marks(', ')}directory`, 'inode/directory', null, 'binary'] : n.type !== '-' && !o.s ? [`${n.type === 'b' ? 'block' : 'character'} special (${n.dev.replace(', ', '/')})`, `inode/${n.type === 'b' ? 'block' : 'char'}device`, '', 'binary']
          : f !== '-' && !can(n, 4) ? [`${can(n, 2) ? 'writable, ' : ''}${can(n, 1) ? 'executable, ' : ''}regular file, no read permission`] : within(n, off);
      if (is.length === 1) return is[0];
      if (o.α) return 'UNKNUNKN';
      if (o.β) { if (is[2] === null && n.type === 'd') io.code = 1; return is[2] === null ? (n.type === 'l' ? is[0] : `ERROR: cannot read \`${f}' (Is a directory)`) : is[2] || '???'; }
      const packer = /^(gzip|bzip2|XZ|Zstandard) compressed/.exec(is[0]), wont = (o.z || o.Z) && packer ? `ERROR:[${{ gzip: 'zlib', bzip2: 'bzlib', XZ: 'xzlib', Zstandard: 'zstd' }[packer[1]]}: Fork is required to uncompress, but disabled]` : '';
      if (o.i || o.γ || o.δ) return !o.i && !o.δ ? is[1] : !o.i && !o.γ ? is[3] || is[1] : `${is[1]}${is[3] ? `; charset=${is[3]}` : ''}`;
      return wont ? (o.Z ? wont : `${wont} (${is[0]})`) : `${n.type === '-' ? marks(' ') : ''}${is[0]}`;
    };
    const group = async (list) => { const w = Math.max(0, ...list.map((f) => cells(clean(f)))); for (const f of list) { await breathe(); print(f, w, await one(f)); } };
    for (const from of given('f')) { const text = from === '-' ? await io.stdin() : tryTo(() => read(from)); if (text instanceof Error) stop(io, `Cannot open \`${from}' (${text.message})`); await group(text.split('\n').filter(Boolean)); }
    await group(rest);
    return io.code;
  }

  const O = '[OPTION]... ', RECURSE = 'R:change files and directories recursively|c:like verbose but report only when a change is made|f:suppress most error messages|v:output a diagnostic for every file processed|h:affect symbolic links instead of any referenced file|H:with -R, traverse a link to a directory that is given|L:with -R, traverse every symbolic link to a directory|P:with -R, do not traverse any symbolic links (default)| --reference=RFILE:use that file\'s instead of naming one';
  const TWICE = 'b:make a backup of each existing destination file, its name with ~| --backup=CONTROL:the same: numbered makes .~1~, .~2~ and so on|S:override the usual backup suffix', NEWER = 'u:only when it is newer than the destination, or that is missing| --update=UPDATE:control which existing files are updated: all, none, none-fail, older', INTO = 't:put all of them into this directory|T:treat the last one as a normal file, never as a directory';
  const PRESS = 'c:write on standard output, keep original files unchanged|d:decompress|f:force overwrite of output file|k:keep (don\'t delete) input files|l:list compressed file contents|q:suppress all warnings|t:test compressed file integrity|v:verbose mode', SQUASH = PRESS.replace(/\|l:[^|]*/, '') + '|1 to -9:compress faster, or better', LOOKS = 'search possibly compressed files for a regular expression';
  Object.assign(PROGRAMS, {
    ls: [ls, 'list directory contents', `${O}[FILE]...`, 'a:do not ignore entries starting with .|A:do not list implied . and ..|l:use a long listing format|h:with -l and -s, print sizes like 1K 234M 2G: human-readable|t:sort by time, newest first|S:sort by file size, largest first|X:sort alphabetically by entry extension|v:natural sort of (version) numbers within text|U:do not sort directory entries|r:reverse order while sorting|R:list subdirectories recursively|d:list directories themselves, not their contents|F:append indicator (one of */=>@) to entries|p:append / indicator to directories|i:print the index number of each file|s:print the allocated size of each file, in blocks|n:like -l, but list numeric user and group IDs|g:like -l, but do not list owner|o:like -l, but do not list group information|L:show information for the file a symbolic link points to|c:with -lt: sort by, and show, ctime|u:with -lt: sort by, and show, access time|1:list one file per line|C:list entries by columns|x:list entries by lines instead of by columns|m:fill width with a comma separated list of entries|w:set output width to this many columns|Q:enclose entry names in double quotes|b:print C-style escapes for nongraphic characters|N:print entry names without quoting|B:do not list implied entries ending with ~|I:do not list implied entries matching this pattern| --color=WHEN:color the output always, auto or never| --group-directories-first:group directories before files| --sort=WORD:sort by none, size, time, version, extension or width| --time-style=STYLE:full-iso, long-iso, iso or +FORMAT| --full-time:like -l --time-style=full-iso| --block-size=SIZE:scale sizes by SIZE: M, 1000, KiB'],
    date: [date, 'print or set the system date and time', `${O}[+FORMAT]`, "d:display this time, not now: -d '2 days ago', -d 2026-12-24|f:like -d; once for each line of this file|r:display when this file was last changed|u:in Coordinated Universal Time (UTC)|I:in ISO 8601 format. -Iseconds has the time too|R:in RFC 5322 format, as in an email| --rfc-3339=FMT:as 2026-12-24 15:30:00+00:00. FMT is date, seconds or ns| --debug:annotate the parsed date|s:set time described by this, which isn't possible here"],
    touch: [touch, 'change file timestamps', `${O}FILE...`, "a:change only the access time|m:change only the modification time|c:do not create any files|d:use this time instead of now: -d '10 days ago'|r:use this file's times instead of now|t:the same as -d, written [[CC]YY]MMDDhhmm[.ss]|h:affect each symbolic link instead of any referenced file"],
    mkdir: [mkdir, 'make directories', `${O}DIRECTORY...`, 'p:no error if existing, make parent directories as needed|v:print a message for each created directory|m:set file mode (as in chmod)'],
    rmdir: [rmdir, 'remove empty directories', `${O}DIRECTORY...`, 'p:remove DIRECTORY and its ancestors|v:output a diagnostic for every directory processed| --ignore-fail-on-non-empty:ignore each failure to remove a non-empty directory'],
    chmod: [chmod, 'change file mode bits', `${O}MODE[,MODE]... FILE...`, RECURSE],
    chown: [chown, 'change file owner and group', `${O}[OWNER][:[GROUP]] FILE...`, `${RECURSE}| --from=OWNER:change only what belongs to this user now`],
    chgrp: [chown, 'change group ownership', `${O}GROUP FILE...`, RECURSE],
    cp: [cp, 'copy files and directories', `${O}SOURCE... DEST`, `r:copy directories recursively|a:the same as -dR --preserve=all: keeps links, rights and dates|i:prompt before overwrite|n:silently skip existing files|f:if an existing file cannot be opened, remove it and try again|${NEWER}|p:preserve mode, ownership and timestamps|v:explain what is being done|${TWICE}|${INTO}|d:keep symbolic links, and preserve hard links|L:always follow symbolic links in SOURCE|P:never follow symbolic links in SOURCE|H:follow symbolic links that are named|l:hard link files instead of copying|s:make symbolic links instead of copying|x:stay on this file system| --parents:use full source file name under DIRECTORY| --preserve=LIST:mode, ownership, timestamps, links or all| --remove-destination:remove each existing destination file before opening it| --attributes-only:don't copy the file data, just the attributes`],
    mv: [mv, 'move (rename) files', `${O}SOURCE... DEST`, `i:prompt before overwrite|n:silently skip existing files|f:do not prompt before overwriting|${NEWER}|v:explain what is being done|${TWICE}|${INTO}| --exchange:exchange source and destination| --no-copy:do not copy if renaming fails`],
    rm: [rm, 'remove files or directories', `${O}[FILE]...`, "r:remove directories and their contents recursively|f:ignore nonexistent files and arguments, never prompt|i:prompt before every removal|I:prompt once before removing more than three files, or recursively|d:remove empty directories|v:explain what is being done| --one-file-system:skip what is on another disk| --no-preserve-root:do not treat '/' specially"],
    ln: [ln, 'make links between files', `${O}TARGET LINK_NAME`, `s:make symbolic links instead of hard links|f:remove existing destination files|i:prompt whether to remove destinations|n:treat LINK_NAME as a normal file if it is a link to a directory|r:with -s, create links relative to link location|v:print name of each linked file|${TWICE}|${INTO}|L:follow TARGETs that are symbolic links|P:make hard links directly to symbolic links`],
    readlink: [readlink, 'print resolved symbolic links or canonical file names', `${O}FILE...`, 'f:follow every symlink in every component of the name; all but the last must exist|e:the same, and all components must exist|m:the same, and none of them has to exist|n:do not output the trailing delimiter|v:report error messages|z:end each output line with NUL, not newline'],
    realpath: [realpath, 'print the resolved path', `${O}FILE...`, "e:all components of the path must exist|m:no path components need exist or be a directory|L:resolve '..' components before symlinks|s:don't expand symlinks|q:suppress most error messages|z:end each output line with NUL, not newline| --relative-to=DIR:print the resolved path relative to DIR| --relative-base=DIR:print absolute paths unless paths below DIR"],
    basename: [basename, 'strip directory and suffix from filenames', 'NAME [SUFFIX]', 'a:support multiple arguments and treat each as a NAME|s:remove this suffix; implies -a|z:end each output line with NUL, not newline'],
    dirname: [dirname, 'strip last component from file name', `${O}NAME...`, 'z:end each output line with NUL, not newline'],
    which: [which, 'shows the full path of commands', '[options] programname...', 'a:print all matches, not only the first'],
    tee: [tee, 'read from standard input and write to standard output and files', `${O}[FILE]...`, 'a:append to the given files, do not overwrite|i:ignore interrupt signals|p:diagnose errors writing to non pipes'],
    stat: [stat, 'display file or file system status', `${O}FILE...`, 'L:follow links|f:display file system status instead of file status|c:use this format: %n name, %s size, %a rights, %A rwx, %U owner, %G group, %y changed, %i inode, %h links, %F type| --printf=FORMAT:like -c, but interpret backslash escapes, and no newline|t:print the information in terse form'],
    df: [df, 'report file system space usage', `${O}[FILE]...`, 'h:print sizes in powers of 1024 (e.g., 1023M)|H:print sizes in powers of 1000 (e.g., 1.1G)|T:print file system type|i:list inode information instead of block usage|a:include pseudo, duplicate, inaccessible file systems|l:limit listing to local file systems|t:limit listing to file systems of this type|x:limit listing to file systems not of this type|B:scale sizes by this before printing them: -BM|k:like --block-size=1K|P:use the POSIX output format| --total:produce a grand total| --output=LIST:the columns: source, fstype, size, used, avail, pcent, target, file'],
    du: [du, 'estimate file space usage', `${O}[FILE]...`, "h:print sizes in human readable format (e.g., 1K 234M 2G)|s:display only a total for each argument|a:write counts for all files, not just directories|c:produce a grand total|d:print the total for a directory only if it is this many levels below, or fewer|A:print apparent sizes rather than disk usage|b:the same, in bytes|k:like --block-size=1K|m:like --block-size=1M|B:scale sizes by this before printing them|S:for directories do not include size of subdirectories|t:exclude entries smaller than this, or with a - greater|x:skip directories on different file systems|l:count sizes many times if hard linked|L:follow all symbolic links|0:end each output line with NUL, not newline| --exclude=PATTERN:exclude files that match PATTERN| --time:show when anything in it was last changed| --inodes:list inode usage information instead of block usage"],
    tree: [tree, 'list contents of directories in a tree-like format', '[options] [directory ...]', "L:descend only this many levels deep|d:list directories only|a:all files are listed, hidden ones too|f:print the full path prefix for each file|l:follow symbolic links like directories|P:list only those files that match this pattern|I:do not list files that match this pattern|p:print the protections for each file|u:displays file owner|g:displays file group owner|s:print the size in bytes of each file|h:print the size in a more human readable way|D:print the date of last modification|F:appends '/', '=', '*' or '@' as per ls -F|t:sort files by last modification time|v:sort files alphanumerically by version|r:reverse the order of the sort|i:don't print indentation lines|C:turn colorization on always|n:turn colorization off always|J:prints out a JSON representation of the tree|X:prints out an XML representation of the tree|o:output to this file instead of stdout| --dirsfirst:list directories before files| --du:compute size of directories by their contents| --prune:prune empty directories from the output| --noreport:turn off file/directory count at end of tree listing"],
    find: [find, 'search for files in a directory hierarchy', '[starting-point...] [expression]', 'name:the name fits this pattern, in quotes: -name "*.txt"|iname:the same, but capitals don\'t matter|path:the whole path fits this pattern. -regex takes a regular expression|type:f for files, d for directories, l for symlinks|size:+10M is larger than that, -1k smaller|mtime:-7 is changed in the last 7 days. -mmin counts in minutes|newer:changed later than this file. -newermt takes a date|empty:an empty file or directory|perm:-perm 644 is exactly that, -perm -u+w has at least that, -perm /111 any of it|user:owned by this user. -group is the same for a group|links:has this many hard links. -samefile finds the other names of one|maxdepth:go down this far at most|mindepth:and this far at least|prune:don\'t go into this directory|not:what comes after it isn\'t so. -o is or, and \\( \\) go around a part|print0:print it with a null after it, for xargs -0|printf:print it in this form: -printf "%s %p\\n"|ls:print it as ls -dils does|exec:run a command on each: -exec grep -l main {} \\;. With + at the end it gets all at once|ok:the same, but it asks first|delete:delete what it finds. Look first|quit:stop'],
    gzip: [gzip, 'compress or expand files', `${O}[FILE]...`, `${PRESS}|r:operate recursively on directories|n:do not save or restore the original name and timestamp|N:save or restore the original name and timestamp|S:use this suffix on compressed files|1 to -9:compress faster, or better`],
    gunzip: [gzip, 'expand files', `${O}[FILE]...`, PRESS.replace('d:decompress|', '')],
    zcat: [gzip, 'print compressed files', `${O}[FILE]...`],
    zgrep: [zgrep, LOOKS, '[grep_options] [-e] PATTERN FILE...'],
    zegrep: [zgrep, LOOKS, '[grep_options] [-e] PATTERN FILE...'],
    zfgrep: [zgrep, LOOKS, '[grep_options] [-e] PATTERN FILE...'],
    zdiff: [zdiff, 'compare compressed files', '[diff_options] FILE1 [FILE2]'],
    zcmp: [zdiff, 'compare compressed files', '[cmp_options] FILE1 [FILE2]'],
    zless: [zless, 'file perusal filter for viewing of compressed text', '[FILE]...'],
    zmore: [zless, 'file perusal filter for viewing of compressed text', '[FILE]...'],
    bzip2: [squash, 'a block-sorting file compressor', '[flags and input files in any order]', `${SQUASH}|z:force compression`],
    bunzip2: [squash, 'a block-sorting file compressor', '[flags and input files in any order]', SQUASH],
    bzcat: [squash, 'decompresses files to stdout', '[-s] [FILE...]'],
    xz: [squash, 'compress or decompress .xz files', `${O}[FILE]...`, `${SQUASH}|l:list information about .xz files|e:try to improve compression ratio by using more CPU time|T:use at most this many threads|S:use this suffix on compressed files|z:force compression`],
    unxz: [squash, 'compress or decompress .xz files', `${O}[FILE]...`, SQUASH],
    xzcat: [squash, 'compress or decompress .xz files', `${O}[FILE]...`],
    zstd: [squash, 'compress or decompress .zst files', '[OPTIONS] [-|INPUT-FILE] [-o OUTPUT-FILE]', `o:write output to this file|${SQUASH.replace(/k:[^|]*/, "k:preserve input files, as it does without options| --rm:remove input files after successful (de)compression")}|r:operate recursively on directories|l:print information about Zstandard-compressed files|T:spawn this many compression threads`],
    unzstd: [squash, 'compress or decompress .zst files', '[OPTIONS] [-|INPUT-FILE]', SQUASH],
    zstdcat: [squash, 'compress or decompress .zst files', '[OPTIONS] [-|INPUT-FILE]'],
    tar: [tar, 'an archiving utility', `${O}-f ARCHIVE [FILE]...`, `c:create a new archive|x:extract files from an archive|t:list the contents of an archive|r:append files to the end of an archive|u:only append files newer than copy in archive|d:find differences between archive and file system|f:use this archive file. - is standard input or output|v:verbosely list files processed|z:filter the archive through gzip|j:filter the archive through bzip2|J:filter the archive through xz|a:use archive suffix to determine the compression program|C:change to this directory first|p:extract information about file permissions|k:don't replace existing files when extracting|O:extract files to standard output|T:get names to extract or create from this file|h:follow symlinks; archive and dump the files they point to|m:don't extract file modified time|W:attempt to verify the archive after writing it| --exclude=PATTERN:exclude files, given as a PATTERN| --strip-components=N:strip N leading components from file names on extraction| --transform=s/a/b/:change file names with a sed expression| --wildcards:use wildcards when extracting| --zstd:filter the archive through zstd| --delete:delete from the archive| --one-top-level:create a subdirectory to avoid having loose files extracted| --remove-files:remove files after adding them to the archive`],
    zip: [zip, 'package and compress files', '[options] archive.zip FILE...', 'r:travel the directory structure recursively|j:junk (don\'t record) directory names|q:quiet operation|v:verbose operation|u:update: only changed or new files|f:freshen: only changed files|m:move into zipfile (delete OS files)|d:delete entries in zipfile|x:exclude the following names|i:include only the following names|y:store symbolic links as the link instead of the referenced file|T:test zipfile integrity|0:store only|1 to -9:compress faster, or better|@:read names from stdin'],
    unzip: [unzip, 'list or extract files in a ZIP archive', '[-opts] file[.zip] [list] [-x xlist] [-d exdir]', 'l:list files (short format)|v:list verbosely|t:test compressed archive data|p:extract files to pipe, no messages|d:extract files into this directory|x:exclude files that follow|o:overwrite files WITHOUT prompting|n:never overwrite existing files|u:update files, create if necessary|f:freshen existing files, create none|j:junk paths (do not make directories)|q:quiet mode (-qq is quieter)|C:match filenames case-insensitively|L:make (some) names lowercase|z:display archive comment only|T:timestamp archive to latest|Z:list as zipinfo does'],
    zipinfo: [unzip, 'list detailed information about a ZIP archive', '[-12smlvChtTz] file[.zip] [list...] [-x xlist...]', '1:filenames ONLY, one per line|s:short Unix "ls -l" format (def.)|m:medium Unix "ls -l" format|l:long Unix "ls -l" format|h:print header line|t:print totals for listed files or for all|z:print zipfile comment|x:exclude filenames that follow from listing'],
    file: [fileKind, 'determine file type', '[OPTION...] [FILE...]', "b:do not prepend filenames to output lines|i:output MIME type strings| --mime-type:output the MIME type| --mime-encoding:output the MIME encoding| --extension:output a slash-separated list of extensions|L:follow symlinks|z:try to look inside compressed files|s:treat special files as ordinary ones|k:don't stop at the first match|f:read the filenames to be examined from this file|F:use this instead of a : as separator|N:do not pad output|0:terminate filenames with ASCII NUL|r:don't translate unprintable chars to \\ooo"],
  });
  // what every real system has, and this one doesn't
  const GONE = new Set('b2sum basenc blkid chroot chrt cksum colrm csplit diff3 dir dircolors dmesg eject fallocate fdisk findmnt flock fmt fsck fstrim fuser gawk getopt hardlink hostid hwclock install ionice last link logger look losetup lsblk lscpu lsns mesg mkfifo mkfs mknod mkswap mountpoint namei numfmt partx pathchk pinky pmap pr prlimit ptx pwdx rename script sdiff setterm sha224sum sha384sum shred slabtop stdbuf stty sum swapoff swapon sysctl taskset tsort unlink unshare uuidgen vdir vigr vipw wall write'.split(' '));
  HINTS.push((name) => GONE.has(name) && `${name}: not in this practice shell\n`);
  // these know every option the real ones have, or say that it isn't in here. Those that every system has are in /usr/bin from the start
  for (const name of 'ls date touch mkdir rmdir chmod chown chgrp cp mv rm ln readlink realpath basename dirname which tee stat df du tree find gzip gunzip zcat zgrep zegrep zfgrep zdiff zcmp zless zmore bzip2 bunzip2 bzcat xz unxz xzcat zstd unzstd zstdcat tar zip unzip zipinfo file'.split(' ')) PROGRAMS[name].whole = true;
  PROGRAMS.tar.lacks = 'g G M L F Z backup check-device checkpoint checkpoint-action compress delay-directory-restore exclude-ignore exclude-ignore-recursive exclude-vcs-ignores group-map hole-detection ignore-command-error incremental index-file info-script level listed-incremental lzip lzma lzop multi-volume new-volume-script no-check-device no-delay-directory-restore no-ignore-command-error no-quote-chars no-unquote owner-map pax-option quote-chars restrict rmt-command rsh-command show-defaults show-omitted-dirs show-snapshot-field-ranges sparse-version suffix tape-length test-label to-command uncompress unquote volno-file xattrs-exclude xattrs-include';
  PROGRAMS.xz.lacks = PROGRAMS.unxz.lacks = PROGRAMS.xzcat.lacks = 'C F M arm arm64 armthumb block-list block-size delta files files0 filters filters1 filters-help flush-timeout format ia64 ignore-check info-memory lzma1 lzma2 memlimit memlimit-compress memlimit-decompress memlimit-mt-decompress no-adjust no-sync powerpc riscv robot single-stream sparc x86';
  for (const name of 'ls date touch mkdir rmdir chmod chown chgrp cp mv rm ln readlink realpath basename dirname which tee stat df du tree find gzip gunzip zcat tar zip unzip file'.split(' ')) disk.kids.get('usr').kids.get('bin').kids.set(name, program(name));
});
