// demos/practice-shell.js — a small Linux to practise on, for the exercises on
// /resources/learn-linux/: a shell, a filesystem of its own, and the commands the guide uses
// in chapters 01 to 06. The files are objects in this tab and nothing more, so nothing you
// type in it reaches a real computer.
//
// It answers the way bash and GNU's tools do: tools/site/practice-check.mjs runs the guide's
// examples, and a lot more, both here and in a real bash, and compares what they print.
//
//   const sh = practiceShell({ tty, read, width, now })
//     tty(text)      gets what is printed, with colours as \x1b[…m
//     read()         a promise of the next line you type, null for Ctrl+D
//     width()        how many letters fit on a line
//   await sh.run(text)   runs it, and gives back its exit code. A line that isn't
//                        finished, such as one with an open quote, throws sh.More
//   sh.log               every command that ran: { argv, out, err, code, cwd, line }

window.practiceShell = (host = {}) => {
  const clock = host.now || Date.now, born = clock(), DAY = 864e5;
  const ME = 1000, HOME = '/home/mark', HOST = 'practice', KERNEL = '6.12.0';

  /* ------------------------------------------------------------------
     The filesystem
     ------------------------------------------------------------------ */
  const SAY = {
    ENOENT: 'No such file or directory', ENOTDIR: 'Not a directory', EISDIR: 'Is a directory', EACCES: 'Permission denied',
    EPERM: 'Operation not permitted', EINVAL: 'Invalid argument', EBUSY: 'Device or resource busy', EEXIST: 'File exists', ENOTEMPTY: 'Directory not empty', ELOOP: 'Too many levels of symbolic links',
  };
  class Fail extends Error { constructor(code) { super(SAY[code]); this.code = code; } }
  const fail = (code) => { throw new Fail(code); };
  const bytes = (s) => { let n = s.length; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 127) n += c > 2047 && (c < 0xd800 || c > 0xdfff) ? 2 : 1; } return n; };

  let inodes = 262145;
  // a file (-), a directory (d), a symlink (l) or a device (c). days: how long ago it changed
  const node = (type, more, { mode = type === 'd' ? 0o755 : type === 'l' ? 0o777 : 0o644, uid = ME, gid = uid, days = 9, ...rest } = {}) => ({ type, mode, uid, gid, at: born - days * DAY, ino: inodes++, links: 1, ...more, ...rest });
  const file = (data, how) => node('-', { data }, how), link = (to, how) => node('l', { to }, how);
  const dir = (kids = {}, how) => node('d', { kids: new Map(Object.entries(kids)) }, how);
  const root = { uid: 0, days: 40 };
  const sizeOf = (n) => (n.type === 'd' ? 4096 : n.type === 'l' ? n.to.length : n.size ?? bytes(n.data || ''));
  const blocks = (n) => (n.type === 'd' ? 4 : n.type === '-' ? Math.ceil(sizeOf(n) / 4096) * 4 : 0); // in K, a disk gives them out by the four

  const PEOPLE = 'Alice,30,London,Engineer\nBob,25,Paris,Designer\nCarol,35,London,Manager\nDave,28,Berlin,Engineer\nEve,42,Paris,Director\n';
  const CHAPTERS = ['Getting Started', 'The Filesystem & Navigation', 'File Management', 'Users & Permissions', 'The Shell & Bash', 'Text Processing', 'Process Management', 'Package Management', 'Networking', 'Shell Scripting'];
  const chapterFile = (name, i) => `${String(i + 1).padStart(2, '0')}-${name.toLowerCase().replace(/&/g, 'and').replace(/^the (?=f)/, '').replace(/ /g, '-')}.md`;
  const guide = () => dir({
    'README.md': file('# learn-linux\n\nThe chapters themselves are at https://github.com/markart25/learn-linux\n'),
    ...Object.fromEntries(CHAPTERS.map((c, i) => [chapterFile(c, i), file(`# ${String(i + 1).padStart(2, '0')} — ${c}\n\nThe chapter itself is at https://github.com/markart25/learn-linux\n`)])),
  });
  // a web server's log, for the guide's "five most common IP addresses". The addresses are ones kept for examples
  const accessLog = () => {
    const who = ['192.0.2.14', '192.0.2.14', '192.0.2.14', '192.0.2.14', '198.51.100.7', '198.51.100.7', '198.51.100.7', '203.0.113.42', '203.0.113.42', '192.0.2.80', '198.51.100.23', '203.0.113.9'], what = ['/', '/style.css', '/about', '/', '/missing.png', '/projects', '/favicon.ico'];
    return Array.from({ length: 60 }, (_, i) => {
      const path = what[(i * 5) % 7], d = new Date(born - DAY - (60 - i) * 6e4);
      return `${who[(i * 7) % 12]} - - [${p2(d.getDate())}/${MONTHS[d.getMonth()]}/${d.getFullYear()}:${p2(d.getHours())}:${p2(d.getMinutes())}:${p2((i * 17) % 60)} +0000] "GET ${path} HTTP/1.1" ${path === '/missing.png' ? 404 : 200} ${200 + ((i * 977) % 5000)}\n`;
    }).join('');
  };
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const p2 = (n) => String(n).padStart(2, '0');

  const conf = (what) => file(`# ${what}\n`, root), binary = (magic, size, how) => file(magic, { size, ...how });
  const ELF = '\x7fELF\x02\x01\x01';
  const disk = dir({
    bin: link('usr/bin', root), lib: link('usr/lib', root), lib64: link('usr/lib', root), sbin: link('usr/sbin', root),
    boot: dir({}, root), media: dir({}, root), mnt: dir({}, root), opt: dir({}, root), run: dir({}, root), srv: dir({}, root), sys: dir({}, root),
    root: dir({}, { ...root, mode: 0o700 }),
    dev: dir({ null: node('c', { dev: '1, 3' }, { uid: 0, mode: 0o666 }), zero: node('c', { dev: '1, 5' }, { uid: 0, mode: 0o666 }), tty: node('c', { dev: '5, 0' }, { uid: 0, mode: 0o666 }) }, root),
    proc: dir({
      cpuinfo: file('processor\t: 0\nvendor_id\t: practice\nmodel name\t: a make-believe processor\ncpu cores\t: 1\n', { uid: 0, mode: 0o444, days: 0, size: 0 }),
      version: file(`Linux version ${KERNEL} (practice)\n`, { uid: 0, mode: 0o444, days: 0, size: 0 }),
    }, { ...root, mode: 0o555 }),
    tmp: dir({ 'service-x1': dir({}, { uid: 0, mode: 0o700, days: 0 }) }, { ...root, mode: 0o1777, days: 0 }),
    etc: dir({
      audit: dir({ 'auditd.conf': conf('the audit daemon') }, { ...root, mode: 0o750 }),
      fonts: dir({ 'fonts.conf': conf('where fonts are found') }, root),
      group: file('root:x:0:\nwww-data:x:33:\nwheel:x:998:mark\nmark:x:1000:\ndevelopers:x:1001:mark\n', root),
      'host.conf': file('multi on\n', root),
      hostname: file(`${HOST}\n`, root),
      hosts: file(`127.0.0.1  localhost\n127.0.1.1  ${HOST}\n`, root),
      'ld.so.conf': file('include /etc/ld.so.conf.d/*.conf\n', root),
      'nsswitch.conf': file('passwd: files\ngroup: files\nhosts: files dns\n', root),
      'os-release': file('NAME="Practice Linux"\nPRETTY_NAME="Practice Linux"\nID=practice\n', root),
      passwd: file('root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/bin/nologin\nnobody:x:65534:65534:nobody:/:/usr/bin/nologin\nmark:x:1000:1000:Mark:/home/mark:/bin/bash\n', root),
      'resolv.conf': file('nameserver 192.0.2.53\n', root),
      shadow: file('root:!::0:99999:7:::\nmark:!::0:99999:7:::\n', { ...root, mode: 0o600 }),
      ssh: dir({ ssh_config: conf('for every user of ssh'), 'sshd_config.d': dir({ '10-practice.conf': conf('nothing changed here yet') }, root) }, root),
      sudoers: file('root ALL=(ALL:ALL) ALL\n%wheel ALL=(ALL:ALL) NOPASSWD: ALL\n', { ...root, mode: 0o440 }),
      systemd: dir({ 'journald.conf': conf('the journal'), 'logind.conf': conf('logins'), 'system.conf': conf('systemd itself') }, root),
    }, root),
    home: dir({
      mark: dir({
        '.bashrc': file("# ~/.bashrc\nexport EDITOR=nano\n\nalias ls='ls --color=auto'\nalias grep='grep --color=auto'\n\n# the prompt\nPS1='\\u@\\h:\\w\\$ '\n", { days: 30 }),
        '.cache': dir({ 'thumbnails.db': binary('\x00\x01', 9100, { days: 2 }) }, { mode: 0o700, days: 2 }),
        '.config': dir({ 'user-dirs.dirs': file('XDG_DOWNLOAD_DIR="$HOME/Downloads"\nXDG_PICTURES_DIR="$HOME/Pictures"\n', { days: 60 }) }, { days: 30 }),
        '.profile': file('# read once, when you log in\n[ -f ~/.bashrc ] && . ~/.bashrc\n', { days: 60 }),
        '.viminfo': file('# This viminfo file was generated by Vim 9.1.\n', { size: 13876, mode: 0o600, days: 3 }),
        Documents: dir({ 'essay.pdf': binary('%PDF-1.7\n%\ufffd\ufffd\ufffd\n', 1153434, { days: 12 }), 'meeting notes.txt': file('ask about the printer\nbring the cable\n', { days: 5 }) }, { days: 5 }),
        Downloads: dir({ 'data': binary('\ufffd\ufffd\ufffd\ufffd\x00\x10JFIF\x00\x01\x01', 412876, { days: 1.3 }), 'practice.iso': binary('\x00\x00\x00\x00', 48234496, { days: 1.3 }) }, { days: 1.3 }),
        Pictures: dir({ 'cat.png': binary('\ufffdPNG\r\n\x1a\n', 655360, { days: 20 }), 'moon.jpg': binary('\ufffd\ufffd\ufffd\ufffd\x00\x10JFIF\x00\x01\x01', 2411724, { days: 16 }) }, { days: 16 }),
        'access.log': file(accessLog(), { days: 1.3 }),
        'learn-linux': guide(),
        'notes.txt': file('pwd      where am I?\nls -la   everything here, the hidden files too\ncd -     back to where I just was\nman ls   what else can ls do?\n', { days: 0.3 }),
        'people.txt': file(PEOPLE, { days: 0.2 }),
        projects: dir({
          hello: dir({ 'README.md': file('# hello\n\nTODO: say more than hello\n', { days: 8 }), 'hello.py': file('def main():\n    print("hello")  # TODO: ask for a name\n\n\nmain()\n', { days: 7 }), 'build.log': file('build started\nwarning: nothing to build\nbuild finished\n', { days: 7 }), 'old.tmp': file('', { days: 7 }) }, { days: 7 }),
        }, { days: 7 }),
      }, { days: 0.2 }),
    }, root),
    usr: dir({ bin: dir({}, root), lib: dir({}, root), sbin: dir({}, root), share: dir({ man: dir({}, root) }, root) }, root),
    var: dir({
      cache: dir({}, root), lib: dir({}, root), www: dir({ 'index.html': file('<h1>It works!</h1>\n', root) }, root),
      log: dir({
        'auth.log': file('sudo: mark : TTY=tty1 ; PWD=/home/mark ; USER=root ; COMMAND=/usr/bin/id\n', { uid: 0, mode: 0o640, days: 1.3 }),
        'boot.log': file('[  OK  ] Started the make-believe disk.\n[  OK  ] Mounted /home.\n[  OK  ] Reached the login prompt.\n', { uid: 0, days: 0.1 }),
        'kern.log': file(`Linux version ${KERNEL}\nmemory: enough\nusb 1-1: new keyboard found\n`, { uid: 0, days: 0.1 }),
      }, { uid: 0, days: 0.1 }),
    }, root),
  }, root);

  // Where a path leads. follow: a symlink at its end too. What isn't there comes back without a node,
  // as long as the directory it would be in exists: { dir, name }
  const can = (n, what, uid = sh.uid) => (uid === 0 ? what !== 1 || n.type === 'd' || (n.mode & 0o111) > 0 : ((n.uid === uid ? n.mode >> 6 : groupsOf(uid).includes(n.gid) ? n.mode >> 3 : n.mode) & what) === what);
  function walk(path, follow = true) {
    if (!path) fail('ENOENT');
    const way = path[0] === '/' ? [] : steps(sh.cwd).way, parts = path.split('/').filter((p) => p && p !== '.');
    const w = steps(parts, way, follow || /\/\.?$/.test(path));
    if (/\/\.?$/.test(path) && w.node && w.node.type !== 'd') fail('ENOTDIR');
    return w;
  }
  function steps(parts, way = [], follow = true) {
    if (typeof parts === 'string') parts = parts.split('/').filter(Boolean);
    parts = [...parts];
    let hops = 0;
    const here = () => (way.length ? way[way.length - 1][1] : disk);
    for (let i = 0; i < parts.length; i++) {
      const at = here(), name = parts[i];
      if (at.type !== 'd') fail('ENOTDIR');
      if (!can(at, 1)) fail('EACCES');
      if (name === '..') { way.pop(); continue; }
      const n = at.kids.get(name);
      if (!n) { if (i < parts.length - 1) fail('ENOENT'); return { dir: at, name, way }; }
      if (n.type === 'l' && (follow || i < parts.length - 1)) {
        if (++hops > 40) fail('ELOOP');
        if (n.to[0] === '/') way.length = 0;
        parts.splice(i--, 1, ...n.to.split('/').filter((p) => p && p !== '.'));
        continue;
      }
      way.push([name, n]);
    }
    const n = here();
    return { node: n, dir: way.length > 1 ? way[way.length - 2][1] : disk, name: way.length ? way[way.length - 1][0] : '/', way };
  }
  const get = (path, follow) => walk(path, follow).node || fail('ENOENT');
  const touchNode = (n) => { n.at = clock(); };
  function put(where, name, n) { // into a directory
    if (!can(where, 3)) fail('EACCES');
    where.kids.set(name, n);
    touchNode(where);
    return n;
  }
  function drop(where, name) { // out of one. In a sticky directory only your own
    const n = where.kids.get(name);
    if (!can(where, 3)) fail('EACCES');
    if (where.mode & 0o1000 && sh.uid && n.uid !== sh.uid && where.uid !== sh.uid) fail('EPERM');
    where.kids.delete(name);
    n.links--;
    touchNode(where);
  }
  const fresh = (type, more, mode) => node(type, more, { mode: mode & ~sh.umask, uid: sh.uid, gid: sh.uid, days: 0, at: clock(), mine: true });
  function read(path) {
    const n = get(path);
    if (!can(n, 4)) fail('EACCES');
    if (n.type === 'd') fail('EISDIR');
    return n.data || '';
  }
  function open(path, add) { // to write in. It is emptied, or not
    const { node: n, dir: where, name } = walk(path);
    if (!n && path.endsWith('/')) fail('EISDIR');
    if (!n) return put(where, name, fresh('-', { data: '' }, 0o666));
    if (n.type === 'd') fail('EISDIR');
    if (!can(n, 2)) fail('EACCES');
    if (!add && n.type === '-') { n.data = ''; delete n.size; delete n.gz; delete n.tar; delete n.prog; touchNode(n); }
    return n;
  }
  const inside = (n) => { if (!can(n, 4)) fail('EACCES'); return [...n.kids].sort((a, b) => byName(a[0], b[0])); };
  // the order ls and sort have, glibc's: first as if there were only letters and digits, then by the marks
  const abc = new Intl.Collator('en'), bare = (s) => s.replace(/[^\p{L}\p{N}$]/gu, ''), rank = (c) => ' !"#%&\'()*+,-./:;<=>?@[\\]^_`{|}~'.indexOf(c) + 1 || 99;
  const byName = (a, b) => { let d = abc.compare(bare(a), bare(b)); for (let i = 0; !d && i < a.length && i < b.length; i++) d = rank(a[i]) - rank(b[i]); return d || a.length - b.length || (a < b ? -1 : +(a > b)); };

  /* ------------------------------------------------------------------
     Reading a line. A word is a list of pieces { k, v, q }: k says what it
     is, t for text, $ for a variable, ( for a command whose output goes
     there and # for a sum, and q whether it stood in quotes
     ------------------------------------------------------------------ */
  class More extends Error {} // there has to be another line
  class Wrong extends Error {}
  const OPS = ['&>>', '<<<', '<<-', '&&', '||', '&>', '>>', '<<', '>&', '<&', '>|', '&', '|', ';', '(', ')', '<', '>', '\n'];
  const REDIRECT = new Set(['&>>', '<<<', '<<-', '&>', '>>', '<<', '>&', '<&', '>|', '<', '>']);
  const ESC = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', '\\': '\\', 0: '\0' };
  const escapes = (s) => s.replace(/\\(0[0-7]{0,3}|x[\da-f]{1,2}|[\s\S])/gi, (all, c) => (/^0\d/.test(c) ? String.fromCharCode(parseInt(c, 8)) : /^x./i.test(c) ? String.fromCharCode(parseInt(c.slice(1), 16)) : ESC[c] ?? all));
  function closing(src, i) { // where the ) is that belongs to a (
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '\\') i++;
      else if (c === "'") { i = src.indexOf("'", i + 1); if (i < 0) break; }
      else if (c === '"') { for (i++; i < src.length && src[i] !== '"'; i++) if (src[i] === '\\') i++; else if (src.startsWith('$(', i)) i = closing(src, i + 2); }
      else if (c === '(') i = closing(src, i + 1);
      else if (c === ')') return i;
    }
    throw new More();
  }
  function dollar(src, i, push, q) { // at a $ or a `: gives back where to go on
    if (src[i] === '`') { let e = i + 1; while (e < src.length && src[e] !== '`') e += src[e] === '\\' ? 2 : 1; if (e >= src.length) throw new More(); push('(', src.slice(i + 1, e).replace(/\\([`\\$])/g, '$1'), q); return e + 1; }
    if (src.startsWith('$(', i)) {
      const e = closing(src, i + 2);
      if (src[i + 2] === '(' && src[e - 1] === ')') push('#', src.slice(i + 3, e - 1), q); else push('(', src.slice(i + 2, e), q);
      return e + 1;
    }
    if (src[i + 1] === '{') { const e = src.indexOf('}', i); if (e < 0) throw new More(); push('$', src.slice(i + 2, e), q); return e + 1; }
    if (src[i + 1] === "'" && !q) { let e = i + 2; while (e < src.length && src[e] !== "'") e += src[e] === '\\' ? 2 : 1; if (e >= src.length) throw new More(); push('t', escapes(src.slice(i + 2, e)).replace(/\\'/g, "'"), true); return e + 1; }
    const name = src.slice(i + 1).match(/^([A-Za-z_]\w*|[?$!#@*\d-])/);
    if (name) push('$', name[0], q); else push('t', '$', q);
    return i + 1 + (name ? name[0].length : 0);
  }
  const maker = () => { const parts = []; return [parts, (k, v, q) => { const l = parts[parts.length - 1]; if (k === 't' && l && l.k === 't' && l.q === q) l.v += v; else parts.push({ k, v, q }); }]; };
  function word(src, i, all) { // all: to the end, blanks and all
    const [parts, push] = maker();
    while (i < src.length && (all || !/[\s;&|<>()]/.test(src[i]))) {
      const c = src[i];
      if (c === '\\') { if (i + 1 >= src.length) throw new More(); if (src[i + 1] !== '\n') push('t', src[i + 1], true); i += 2; }
      else if (c === "'") { const e = src.indexOf("'", i + 1); if (e < 0) throw new More(); push('t', src.slice(i + 1, e), true); i = e + 1; }
      else if (c === '"') {
        push('t', '', true);
        for (i++; src[i] !== '"';) {
          if (i >= src.length) throw new More();
          if (src[i] === '\\' && i + 1 >= src.length) throw new More();
          if (src[i] === '\\') { if (src[i + 1] !== '\n') push('t', /[$`"\\]/.test(src[i + 1]) ? src[i + 1] : src.slice(i, i + 2), true); i += 2; }
          else if (src[i] === '$' || src[i] === '`') i = dollar(src, i, push, true);
          else push('t', src[i++], true);
        }
        i++;
      } else if (c === '$' || c === '`') i = dollar(src, i, push, false);
      else { push('t', c, false); i++; }
    }
    return { parts, end: i };
  }
  function document(text) { // what stands between <<EOF and EOF: variables count, quotes don't
    const [parts, push] = maker();
    for (let i = 0; i < text.length;) {
      if (text[i] === '\\' && /[$`\\]/.test(text[i + 1] || '')) { push('t', text[i + 1], true); i += 2; }
      else if (text[i] === '$' || text[i] === '`') i = dollar(text, i, push, true);
      else push('t', text[i++], true);
    }
    return parts;
  }
  function braces(raw) { // a{b,c} is ab ac, and {1..3} is 1 2 3
    let deep = 0, from = 0, cuts = [];
    for (let i = 0; i < raw.length; i++) {
      const c = raw[i];
      if (c === '\\') i++;
      else if (c === "'") i = raw.indexOf("'", i + 1);
      else if (c === '"') { for (i++; i < raw.length && raw[i] !== '"'; i++) if (raw[i] === '\\') i++; }
      else if (raw.startsWith('$(', i)) i = closing(raw, i + 2);
      else if (raw.startsWith('${', i)) i = raw.indexOf('}', i);
      else if (c === '{') { if (!deep++) { from = i; cuts = [i]; } }
      else if (c === ',' && deep === 1) cuts.push(i);
      else if (c === '}' && deep && !--deep) {
        const run = raw.slice(from + 1, i).match(/^(?:(-?\d+)\.\.(-?\d+)|([a-zA-Z])\.\.([a-zA-Z]))(?:\.\.-?(\d+))?$/);
        let list = null;
        if (cuts.length > 1) list = [...cuts, i].slice(1).map((e, n) => raw.slice(cuts[n] + 1, e));
        else if (run) {
          const [a, b] = run[1] ? [+run[1], +run[2]] : [run[3].charCodeAt(0), run[4].charCodeAt(0)], by = Math.max(1, +run[5] || 1), pad = run[1] && /^-?0\d/.test(run[1]) || run[2] && /^-?0\d/.test(run[2]) ? Math.max(run[1].length, run[2].length) : 0;
          list = Array.from({ length: Math.min(2000, Math.floor(Math.abs(b - a) / by) + 1) }, (_, n) => a + n * by * Math.sign(b - a || 1)).map((n) => (run[1] ? (n < 0 ? '-' : '') + String(Math.abs(n)).padStart(n < 0 ? pad - 1 : pad, '0') : String.fromCharCode(n)));
        }
        if (list) { const rest = braces(raw.slice(i + 1)); return list.flatMap((m) => braces(m)).flatMap((m) => rest.map((r) => raw.slice(0, from) + m + r)); }
      }
    }
    return [raw];
  }
  function lex(src) {
    const out = [], docs = [];
    for (let i = 0; i < src.length;) {
      if (src[i] === '\\' && (src[i + 1] === '\n' || i + 1 === src.length)) { if (i + 1 === src.length) throw new More(); i += 2; continue; }
      if (/[ \t\r]/.test(src[i])) { i++; continue; }
      if (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      const op = OPS.find((o) => src.startsWith(o, i)), last = out[out.length - 1];
      if (op) {
        i += op.length;
        out.push({ op });
        if (op === '\n') for (const d of docs.splice(0)) {
          const lines = [];
          for (;;) {
            if (i >= src.length) throw new More();
            const e = src.indexOf('\n', i), line = (e < 0 ? src.slice(i) : src.slice(i, e)).replace(d.op === '<<-' ? /^\t+/ : /^(?!)/, '');
            i = e < 0 ? src.length : e + 1;
            if (line === d.until) break;
            lines.push(`${line}\n`);
          }
          d.body = d.plain ? [{ k: 't', v: lines.join(''), q: true }] : document(lines.join(''));
          out.push({ op: '\n' });
        }
        continue;
      }
      const { parts, end } = word(src, i), raw = src.slice(i, end);
      i = end;
      if (/^\d$/.test(raw) && /[<>]/.test(src[i] || '')) { out.push({ fd: +raw }); continue; }
      if (last && (last.op === '<<' || last.op === '<<-')) { last.until = parts.map((p) => p.v).join(''); last.plain = parts.some((p) => p.q); docs.push(last); }
      for (const r of (/^[A-Za-z_]\w*=/.test(raw) && (!last || last.op)) || last?.op === '<<<' ? [raw] : braces(raw)) out.push(r === raw ? { parts, raw } : { parts: word(r, 0).parts, raw: r });
    }
    if (docs.length) throw new More();
    return out;
  }
  const LATER = /^(if|then|else|elif|fi|for|while|until|do|done|case|esac|select|function|\[\[|\{|\})$/;
  function parse(src) { // [{ op, cmds, bg }]: pipelines, each with what stands before it
    const t = lex(src);
    let i = 0;
    const is = (...ops) => t[i] && t[i].op && ops.includes(t[i].op);
    const oops = () => { const k = t[i]; throw new Wrong(`syntax error near unexpected token \`${!k || k.op === '\n' ? 'newline' : k.op || k.raw}'`); };
    function list(end) {
      const out = [];
      let op = ';';
      for (;;) {
        while (is('\n')) i++;
        if (i >= t.length || is(end)) return out;
        const p = { op, cmds: [command()] };
        while (is('|')) { i++; while (is('\n')) i++; if (i >= t.length) throw new More(); p.cmds.push(command()); }
        out.push(p);
        if (is('&&', '||')) { op = t[i++].op; while (is('\n')) i++; if (i >= t.length) throw new More(); continue; }
        op = ';';
        if (is('&')) { p.bg = true; i++; } else if (is(';')) i++;
        else if (t[i] && !is('\n', end)) oops();
      }
    }
    function command() {
      const cmd = { env: [], words: [], io: [] }, done = new Set();
      if (is('(')) { i++; cmd.sub = list(')'); if (!is(')')) throw new More(); i++; }
      let again = true; // whether the next word may be an alias
      for (let k; (k = t[i]); i++) {
        if (k.fd != null || REDIRECT.has(k.op)) {
          const r = { fd: k.fd ?? null };
          if (k.fd != null) k = t[++i];
          r.op = k.op;
          if (!t[i + 1] || t[i + 1].op) { i++; oops(); }
          r.word = t[++i].parts;
          r.body = k.body;
          cmd.io.push(r);
        } else if (k.op) break;
        else if (cmd.sub) oops();
        else {
          const set = !cmd.words.length && k.raw.match(/^([A-Za-z_]\w*)(\+?)=/);
          if (set) { const rest = k.parts.map((p) => ({ ...p })); rest[0].v = rest[0].v.slice(set[0].length); cmd.env.push([set[1], rest, set[2]]); continue; }
          if (again && alias.has(k.raw) && !done.has(k.raw) && !(k.from || []).includes(k.raw)) {
            const text = alias.get(k.raw);
            done.add(k.raw);
            t.splice(i--, 1, ...lex(text).map((x) => ({ ...x, from: [...(k.from || []), k.raw] })));
            again = 2; // a second one only if this ends in a space
            if (/\s$/.test(text)) again = 3;
            continue;
          }
          if (!cmd.words.length && LATER.test(k.raw)) throw new Wrong(`\`${k.raw}' is for scripts. That is chapter 10, and this practice shell stops at 06`);
          cmd.words.push(k.parts);
          again = again === 3;
        }
      }
      if (!cmd.words.length && !cmd.env.length && !cmd.io.length && !cmd.sub) oops();
      return cmd;
    }
    const all = list();
    if (i < t.length) oops();
    return all;
  }

  /* ------------------------------------------------------------------
     What a word turns into: ~, variables, commands, sums, then wildcards.
     \0 before a letter: it was in quotes, so it is no wildcard
     ------------------------------------------------------------------ */
  const homeOf = (name) => (read('/etc/passwd').split('\n').find((l) => l.startsWith(`${name}:`)) || '').split(':')[5];
  const tilde = (s) => s.replace(/^~([\w-]*)(?=\/|$)/, (all, name) => (name ? homeOf(name) ?? all : sh.vars.get('HOME') ?? HOME));
  async function valueOf(p, s, io) {
    if (p.k === '(') return (await output(p.v, s, io)).replace(/\n+$/, '').replace(/\0/g, '');
    if (p.k === '#') return String(sum((await expand(document(p.v), s, io, true)).join(''), s));
    const [, count, name, op, other] = p.v.match(/^(#?)([A-Za-z_]\w*|[?$!#@*\d-]+)(?:(:?[-+=?]|##?|%%?|\/\/?)([\s\S]*))?$/) || [];
    if (!name) throw new Wrong(`\${${p.v}}: bad substitution`);
    let v = { '?': String(s.code), $: '4207', '!': '', '#': String(s.args.length - 1), '@': s.args.slice(1).join(' '), '*': s.args.slice(1).join(' '), '-': 'himBH' }[name] ?? (/^\d/.test(name) ? s.args[name] : s.vars.get(name));
    if (count) return String([...(v || '')].length);
    if (op) {
      const none = v == null || (op[0] === ':' && v === ''), marked = async (text) => (await expand(word(text, 0, true).parts, s, io, 'marked')).join('');
      if (/[-+=]$/.test(op)) { // ${name:-something else}: its words, if it comes to that
        if (op.endsWith('+') ? none : !none) return op.endsWith('+') ? '' : v;
        const { parts } = word(other, 0, true);
        if (!op.endsWith('=')) return parts;
        s.vars.set(name, v = (await expand(parts, s, io, true)).join(''));
        return v;
      }
      if (op.endsWith('?')) { if (none) throw new Wrong(`${name}: ${(await expand(word(other, 0, true).parts, s, io, true)).join('') || 'parameter null or not set'}`); return v; }
      v ??= '';
      if (/^[#%]/.test(op)) { // ${name%.txt}
        const re = globRe(await marked(other)), n = [...Array(v.length + 1).keys()], long = op.length > 1;
        const cut = op[0] === '#' ? (long ? n.reverse() : n).find((k) => re.test(v.slice(0, k))) : (long ? n : n.reverse()).find((k) => re.test(v.slice(k)));
        if (cut != null) v = op[0] === '#' ? v.slice(cut) : v.slice(0, cut);
      } else if (op[0] === '/') {
        const [, from, to = ''] = other.match(/^((?:[^\\/]|\\[\s\S])*)(?:\/([\s\S]*))?$/) || [null, other], re = from && globRe(await marked(from)).source.slice(1, -1), by = to && (await expand(word(to, 0, true).parts, s, io, true)).join('');
        if (re) v = v.replace(new RegExp(`(?!$)${re}`, op[1] ? 'g' : ''), () => by);
      }
    }
    return v ?? '';
  }
  // one: a value for a variable, which isn't split up and has no wildcards. 'marked': a pattern, so what was in quotes stays marked
  async function expand(parts, s, io, one) {
    const fields = [];
    let f = null;
    const add = (text, q) => { f ??= { t: '' }; f.t += q ? text.replace(/[*?[\]\\]/g, '\0$&') : text; };
    const apart = (text) => text.split(/([ \t\n]+)/).forEach((bit, i) => { if (i % 2) { if (f) fields.push(f); f = null; } else if (bit) add(bit, false); });
    parts = [...parts];
    for (let n = 0; n < parts.length; n++) {
      const p = parts[n];
      if (p.k === 't') { const text = n || p.q ? p.v : one ? p.v.split(':').map(tilde).join(':') : tilde(p.v); if (p.loose && !one) apart(text); else add(text, p.q); continue; }
      if (p.k === '$' && p.v === '@' && p.q && !one) { s.args.slice(1).forEach((a, i) => { if (i) { fields.push(f); f = null; } add(a, true); }); continue; }
      const v = await valueOf(p, s, io);
      if (Array.isArray(v)) { parts.splice(n + 1, 0, ...v.map((x) => ({ ...x, q: x.q || p.q, loose: !x.q && !p.q }))); if (p.q) add('', true); continue; }
      if (p.q || one) add(v, p.q || one === true); else apart(v);
    }
    if (f) fields.push(f);
    const plain = (x) => x.replace(/\0/g, '');
    if (one) return fields.map((x) => (one === 'marked' ? x.t : plain(x.t)));
    return fields.flatMap((x) => { const hits = /(^|[^\0])[*?[]/.test(x.t) ? glob(x.t) : []; return hits.length ? hits : [plain(x.t)]; });
  }
  function globRe(pattern) {
    const out = pattern.replace(/\0([\s\S])|\[([!^]?)(\]?(?:\[:\w+:\]|[^\]])*)\]|([*?])|([\s\S])/g, (_, lit, not, set, wild, c) => (wild ? (wild === '*' ? '[^]*' : '[^]') : set ? `[${not ? '^' : ''}${classes(set.replace(/\0/g, '')).replace(/[\\\]]/g, '\\$&')}]` : (lit ?? c).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')));
    return new RegExp(`^${out}$`);
  }
  const CLASS = { alpha: 'a-zA-Z', digit: '0-9', alnum: 'a-zA-Z0-9', upper: 'A-Z', lower: 'a-z', space: ' \t\n\r\f\v', blank: ' \t', punct: '!-/:-@[-`{-~', xdigit: '0-9A-Fa-f' };
  const classes = (set) => set.replace(/\[:(\w+):\]/g, (all, c) => CLASS[c] ?? all);
  function glob(pattern) { // the paths it fits, in order. A name that starts with a dot has to be asked for
    let found = [pattern[0] === '/' ? '/' : ''];
    const parts = pattern.split('/').filter(Boolean), end = pattern.endsWith('/') ? '/' : '';
    parts.forEach((p, i) => {
      const wild = /(^|[^\0])[*?[]/.test(p), re = wild && globRe(p), text = p.replace(/\0/g, ''), last = i === parts.length - 1;
      found = found.flatMap((base) => {
        try {
          const at = get(base || '.');
          if (at.type !== 'd') return [];
          const names = wild ? inside(at).map(([n]) => n).filter((n) => (n[0] !== '.' || text[0] === '.') && re.test(n)) : text === '..' || text === '.' || at.kids.has(text) ? [text] : [];
          return names.filter((n) => (last && !end) || get(base + n).type === 'd').map((n) => base + n + (last ? end : '/'));
        } catch { return []; }
      });
    });
    return found;
  }
  function sum(text, s, deep = 0) { // $(( … )): whole numbers, as bash has them
    text = text.trim();
    if (!text) return 0;
    const t = text.match(/\d+|[A-Za-z_]\w*|\*\*|<=|>=|==|!=|&&|\|\||\S/g), at = [], LEVEL = [['||'], ['&&'], ['==', '!='], ['<', '<=', '>', '>='], ['+', '-'], ['*', '/', '%'], ['**']];
    for (let k = 0, from = 0; k < t.length; k++) { from = text.indexOf(t[k], from); at.push(from); from += t[k].length; }
    const no = (what, k) => { throw new Wrong(`${text}: arithmetic syntax error${what} (error token is "${text.slice(at[Math.min(k, t.length - 1)])}")`); };
    let i = 0;
    const level = (n) => {
      if (n === LEVEL.length) {
        const k = t[i++];
        if (k === '-') return -level(n); if (k === '+') return level(n); if (k === '!') return +!level(n);
        if (k === '(') { const v = level(0); if (t[i++] !== ')') no(': missing `)\'', i - 1); return v; }
        if (/^\d/.test(k || '')) return parseInt(k, /^0x/i.test(k) ? 16 : /^0\d/.test(k) ? 8 : 10);
        if (!/^\w/.test(k || '')) no(': operand expected', i - 1);
        const v = s.vars.get(k) || '0';
        return /^-?\d+$/.test(v) ? +v : deep > 20 ? 0 : sum(v, s, deep + 1); // a name in it counts as well
      }
      let a = level(n + 1);
      while (LEVEL[n].includes(t[i])) {
        const op = t[i++], b = level(n + 1);
        if ((op === '/' || op === '%') && !b) throw new Wrong(`${text}: division by 0 (error token is "${t[i - 1]}")`);
        a = { '||': () => +!!(a || b), '&&': () => +!!(a && b), '==': () => +(a === b), '!=': () => +(a !== b), '<': () => +(a < b), '<=': () => +(a <= b), '>': () => +(a > b), '>=': () => +(a >= b), '+': () => a + b, '-': () => a - b, '*': () => a * b, '/': () => Math.trunc(a / b), '%': () => a % b, '**': () => a ** b }[op]();
      }
      return a;
    };
    const v = level(0);
    if (i < t.length) no(/^[=?:,&|^~]/.test(t[i]) || /^[\w(]/.test(t[i]) ? ' in expression' : ': invalid arithmetic operator', i);
    return v;
  }

  /* ------------------------------------------------------------------
     Running it
     ------------------------------------------------------------------ */
  class Stop extends Error {} // Ctrl+C
  class Leave extends Error { constructor(code) { super(); this.exit = code; } }
  const alias = new Map(), ran = new Map(), history = [], log = [];
  const FIRST = { HOME, USER: 'mark', LOGNAME: 'mark', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'en_GB.UTF-8', TERM: 'xterm-256color', PWD: HOME }, sh = {}, exported = new Set();
  // a new shell knows what ~/.bashrc says and nothing of the one before it
  async function begin() {
    Object.assign(sh, { cwd: HOME, old: null, uid: ME, umask: 0o022, code: 0, args: ['bash'], name: '', careful: false, stack: [], vars: new Map(Object.entries({ ...FIRST, PS1: '\\u@\\h:\\w\\$ ' })) });
    exported.clear();
    Object.keys(FIRST).forEach((k) => exported.add(k));
    alias.clear();
    ran.clear();
    const was = log.length;
    try { await lines(read(`${HOME}/.bashrc`), { in: { text: '' }, out: screen, err: wrong }); } catch { /* it was deleted */ }
    log.length = was;
    sh.code = 0;
  }
  // sh is the shell you are in. A pipe's ends, $(…) and scripts run in a copy of it
  async function inCopy(what) {
    const was = { ...sh, vars: sh.vars }, out = new Set(exported), had = [...ran];
    sh.vars = new Map(sh.vars);
    try { return await what(); } finally { Object.assign(sh, was, { code: sh.code }); exported.clear(); out.forEach((n) => exported.add(n)); ran.clear(); had.forEach(([k, v]) => ran.set(k, v)); }
  }
  const screen = { tty: !host.plain, write: (s) => host.tty?.(s) }, wrong = { ...screen }, keys = { tty: !host.plain, text: '' };
  const pipe = () => ({ text: '', write(s) { this.text += s; } });
  const left = (e) => { if (e instanceof Leave) return e.exit; throw e; };
  async function output(text, s, io) {
    const to = pipe();
    sh.sub = await inCopy(() => runList(parse(text), { in: io.in, out: to, err: io.err }).catch(left));
    return to.text;
  }
  async function runList(list, io) {
    for (const p of list) {
      if ((p.op === '&&' && sh.code) || (p.op === '||' && !sh.code)) continue;
      if (p.bg) io.err.write('[1] 4242\n');
      sh.code = await runPipe(p, p.bg ? { ...io, bg: true } : io);
    }
    return sh.code;
  }
  async function runPipe({ cmds }, io) {
    if (cmds.length === 1) return runOne(cmds[0], io);
    let input = io.in, code = 0;
    for (const [n, cmd] of cmds.entries()) {
      const last = n === cmds.length - 1, to = last ? io.out : pipe();
      code = await inCopy(() => runOne(cmd, { ...io, in: input, out: to, piped: true }).catch(left));
      if (!last) input = { text: to.text };
    }
    return code;
  }
  const me = () => (sh.name ? `${sh.name}: line ${sh.line}` : 'bash');
  function sink(n) { return n.type === 'c' ? (n.dev === '5, 0' ? screen : { write() {} }) : { node: n, write(s) { n.data += s; touchNode(n); } }; }
  async function runOne(cmd, io) {
    const fd = [io.in, io.out, io.err];
    let argv = [];
    sh.sub = 0;
    try {
      // export a=$b is like a=$b: the value stays in one piece
      for (const w of cmd.words) {
        const [set] = (/^(export|alias)$/.test(argv[0] || '') && !w[0].q && w[0].v.match(/^\w+=/)) || [];
        if (set) argv.push(set + (await expand([{ ...w[0], v: w[0].v.slice(set.length) }, ...w.slice(1)], sh, io, true)).join('')); else argv.push(...await expand(w, sh, io));
      }
      for (const r of cmd.io) {
        const n = r.fd ?? (r.op[0] === '<' ? 0 : 1);
        if (r.op.startsWith('<<') && r.op !== '<<<') { fd[0] = { text: (await expand(r.body, sh, io, true)).join('') }; continue; }
        const names = await expand(r.word, sh, io, r.op === '<<<');
        if (names.length !== 1 && r.op !== '<<<') throw new Wrong(`${r.word.map((p) => (p.k === '$' ? `$${p.v}` : p.v)).join('')}: ambiguous redirect`);
        const [name = ''] = names;
        if (r.op === '<<<') fd[0] = { text: `${name}\n` };
        else if ((r.op === '>&' || r.op === '<&') && /^\d$/.test(name)) fd[n] = fd[name];
        else {
          try {
            if (r.op === '<') { const from = get(name); fd[n] = from.dev === '5, 0' ? keys : { text: read(name), size: sizeOf(from) }; } else {
              if (sh.careful && r.op === '>') { const { node: n1 } = walk(name); if (n1?.type === '-') throw new Wrong(`${name}: cannot overwrite existing file`); }
              const to = sink(open(name, r.op.endsWith('>>')));
              if (/^(&>|>&)/.test(r.op)) fd[1] = fd[2] = to; else fd[n] = to;
            }
          } catch (e) { if (!(e instanceof Fail)) throw e; throw new Wrong(`${name}: ${e.message}`); }
        }
      }
      const env = [];
      for (const [name, parts, more] of cmd.env) env.push([name, (more ? sh.vars.get(name) || '' : '') + (await expand(parts, sh, io, true)).join('')]);
      const own = { ...io, in: fd[0], out: fd[1], err: fd[2] };
      if (cmd.sub) return await inCopy(() => runList(cmd.sub, own).catch(left));
      if (!argv.length) { env.forEach(([k, v]) => { sh.vars.set(k, v); }); return sh.sub; }
      const before = env.map(([k, v]) => { const was = [k, sh.vars.get(k), exported.has(k)]; sh.vars.set(k, v); exported.add(k); return was; });
      try { return await start(argv, own); } finally { before.forEach(([k, v, out]) => { if (v == null) sh.vars.delete(k); else sh.vars.set(k, v); if (!out) exported.delete(k); }); }
    } catch (e) {
      if (!(e instanceof Wrong)) throw e;
      fd[2].write(`${me()}: ${e.message}\n`);
      return 1;
    }
  }
  // where the program is that a name stands for: the first one in PATH
  function lookUp(name) {
    for (const d of (sh.vars.get('PATH') || '').split(':')) {
      try { const n = get(`${d || '.'}/${name}`); if (n.type === '-' && n.mode & 0o111) return { path: `${d || '.'}/${name}`, node: n }; } catch { /* the next one */ }
    }
    return null;
  }
  async function start(argv, io, noBuiltins) {
    const [name, ...args] = argv, entry = { argv, out: '', err: '', code: 0, cwd: sh.cwd, uid: sh.uid, line: sh.typed, piped: !!io.piped };
    const seen = (to, key) => ({ tty: to.tty, node: to.node, write(s) { if (entry[key].length < 4e4) entry[key] += s; to.write(s); } });
    log.push(entry);
    const own = { in: io.in, out: seen(io.out, 'out'), err: seen(io.err, 'err'), bg: io.bg };
    entry.code = await (async () => {
      if (!noBuiltins && BUILTINS[name]) return (await call(name, BUILTINS[name], args, own, `${me()}: `)) ?? 0;
      let path = name, n;
      if (name.includes('/')) {
        try { n = get(name); } catch (e) { own.err.write(`${me()}: ${name}: ${e.message}\n`); return e.code === 'EACCES' ? 126 : 127; }
      } else {
        const hit = lookUp(name);
        if (!hit) {
          own.err.write(LATE.has(name) ? `${name}: not in this practice shell, which stops at chapter 06\n` : `${me()}: ${name}: command not found\n`);
          return 127;
        }
        ({ path, node: n } = hit);
        ran.set(name, path);
      }
      if (n.type === 'd') { own.err.write(`${me()}: ${path}: Is a directory\n`); return 126; }
      if (!can(n, 1)) { own.err.write(`${me()}: ${path}: Permission denied\n`); return 126; }
      if (n.prog) return (await call(name.split('/').pop(), PROGRAMS[n.prog][0], args, own)) ?? 0;
      return script(read(path), [path, ...args], own);
    })();
    return entry.code;
  }
  async function script(text, args, io) {
    const [, by] = text.match(/^#!\s*(?:\/usr\/bin\/env\s+)?(\S+)/) || [];
    if (by && !/(^|\/)(ba|z|da)?sh$/.test(by)) { io.err.write(`${me()}: ${args[0]}: only shell scripts run in this practice shell\n`); return 126; }
    return inCopy(async () => {
      Object.assign(sh, { args, name: args[0], line: 0, code: 0 });
      for (const [i, name] of [...sh.vars.keys()].entries()) if (i >= 0 && !exported.has(name)) sh.vars.delete(name);
      const was = new Map(alias);
      alias.clear(); // they are for typing
      try { return await lines(text, io); } catch (e) { if (e instanceof Leave) return e.exit; throw e; } finally { was.forEach((v, k) => alias.set(k, v)); }
    });
  }
  async function lines(text, io) { // of a script or of ~/.bashrc, one after the other
    let have = '', from = 0;
    for (const [i, line] of text.replace(/\n$/, '').split('\n').entries()) {
      have = have ? `${have}\n${line}` : line;
      from ||= i + 1;
      let list;
      try { list = parse(have); } catch (e) { if (e instanceof More) continue; if (!(e instanceof Wrong)) throw e; io.err.write(`${sh.name || 'bash'}: line ${from}: ${e.message}\n`); return sh.code = 2; }
      sh.line = from;
      have = ''; from = 0;
      await runList(list, io);
    }
    if (have) { io.err.write(`${sh.name || 'bash'}: line ${from}: unexpected end of file\n`); sh.code = 2; }
    return sh.code;
  }

  /* ------------------------------------------------------------------
     What a command gets: its options sorted out, and a way to write, read
     and complain
     ------------------------------------------------------------------ */
  class Usage extends Error { constructor(text, code = 1) { super(text); this.exit = code; } }
  async function call(name, fn, args, fds, before = '') {
    const io = {
      name, args: [...args], fds, tty: !!fds.out.tty, bg: fds.bg,
      out: (s) => fds.out.write(s),
      line: (s = '') => fds.out.write(`${s}\n`),
      err: (s) => { fds.err.write(`${before}${name}: ${s}\n`); io.code = 1; },
      code: 0,
      async stdin() { // all of it
        if (!fds.in.tty) { const t = fds.in.text; fds.in.text = ''; return t; }
        let all = '';
        for (let l; (l = await host.read?.()) != null;) all += `${l}\n`;
        return all;
      },
      async ask(q) { // one line
        fds.err.write(q);
        if (fds.in.tty) return (await host.read?.()) ?? '';
        const [l, ...rest] = fds.in.text.split('\n');
        fds.in.text = rest.join('\n');
        return l;
      },
      yes: async (q) => /^y/i.test(await io.ask(`${name}: ${q} `)),
      // the text of the files, or what comes in through the pipe
      async *texts(files, say = (f, why) => io.err(`${ifOdd(f)}: ${why}`)) {
        for (const f of files.length ? files : ['-']) {
          if (f === '-') { yield ['-', await io.stdin()]; continue; }
          let text;
          try { text = read(f); } catch (e) { if (!(e instanceof Fail)) throw e; say(f, e.message); continue; }
          yield [f, text];
        }
      },
      // names: the letters it has, one with a : wants a value. long: what the --words stand for
      opts(names, long = {}) {
        const o = {}, rest = [], known = new Map(names.match(/[^:]:?/g).map((n) => [n[0], n[1] === ':'])), no = (what) => { throw new Usage(`${name}: ${what}, or not one this practice shell knows\nTry '${name} --help' for more information.\n`, /^(ls|sort|diff|[ef]?grep)$/.test(name) ? 2 : 1); };
        const set = (k, v) => { o[k] = v; (o.all ||= []).push([k, v]); };
        for (let i = 0; i < args.length; i++) {
          const a = args[i];
          if (a === '--') { rest.push(...args.slice(i + 1)); break; }
          if (a === '--help') throw new Usage(manual(name), 0);
          if (a.startsWith('--')) {
            const [, w, v] = a.match(/^--([^=]*)(?:=([\s\S]*))?$/), k = long[w] ?? long[Object.keys(long).find((l) => l.startsWith(w))];
            if (k == null) no(`unrecognized option '${a}'`);
            if (k) set(k, known.get(k) ? v ?? args[++i] : v ?? true);
          } else if (a[0] === '-' && a.length > 1) {
            for (let j = 1; j < a.length; j++) {
              if (!known.has(a[j])) no(`invalid option -- '${a[j]}'`);
              if (!known.get(a[j])) { set(a[j], true); continue; }
              const v = a.slice(j + 1) || args[++i];
              if (v == null) throw new Usage(`${name}: option requires an argument -- '${a[j]}'\n`);
              set(a[j], v);
              break;
            }
          } else rest.push(a);
        }
        return [o, rest];
      },
      need(rest, n = 1, what = 'missing operand') { if (rest.length < n) throw new Usage(`${name}: ${what}\nTry '${name} --help' for more information.\n`); },
      run: (argv, input) => start(argv, { ...fds, in: input == null ? fds.in : { text: input } }, true),
    };
    try { return (await fn(io, args)) ?? io.code; } catch (e) {
      if (!(e instanceof Usage)) throw e;
      (e.exit ? fds.err : fds.out).write(e.message);
      return e.exit;
    }
  }
  // does it, and if that fails says so the way the tool would
  const attempt = (io, say, what) => { try { return what(); } catch (e) { if (!(e instanceof Fail)) throw e; io.err(`${say}: ${e.message}`); return undefined; } };
  const q = (s) => (/^[\w@%+=:,./-]+$/.test(s) ? `'${s}'` : s.includes("'") ? `"${s}"` : `'${s}'`), curly = (s) => `‘${s}’`, ifOdd = (s) => (q(s) === `'${s}'` && /^[\w@%+=:,./-]+$/.test(s) ? s : q(s));

  /* ------------------------------------------------------------------
     The shell's own commands
     ------------------------------------------------------------------ */
  const tidy = (path) => `/${path.split('/').reduce((way, p) => { if (p === '..') way.pop(); else if (p && p !== '.') way.push(p); return way; }, []).join('/')}`;
  const single = (s) => `'${s.replace(/'/g, "'\\''")}'`;
  function setVar(name, v, out) { sh.vars.set(name, v); if (out) exported.add(name); }
  const BUILTINS = {
    cd(io, [to = sh.vars.get('HOME'), more]) {
      if (more != null) { io.err('too many arguments'); return 2; }
      if (to === '-' && sh.old == null) return io.err('OLDPWD not set');
      const next = to === '-' ? sh.old : tidy(to[0] === '/' ? to : `${sh.cwd}/${to}`);
      return attempt(io, to === '-' ? next : to, () => {
        const n = get(next);
        if (n.type !== 'd') fail('ENOTDIR');
        if (!can(n, 1)) fail('EACCES');
        [sh.old, sh.cwd] = [sh.cwd, next];
        setVar('OLDPWD', sh.old, true); setVar('PWD', next);
        if (to === '-') io.line(next);
      });
    },
    pwd(io, args) { io.line(args.includes('-P') ? `/${steps(sh.cwd).way.map((w) => w[0]).join('/')}` : sh.cwd); },
    echo(io, args) {
      args = [...args];
      let raw = true, end = '\n';
      for (; /^-[neE]+$/.test(args[0] || ''); args.shift()) { if (args[0].includes('n')) end = ''; if (/e[^E]*$/.test(args[0])) raw = false; }
      const text = args.join(' '), stop = raw ? -1 : text.search(/\\c/);
      io.out(raw ? text + end : stop < 0 ? escapes(text) + end : escapes(text.slice(0, stop)));
    },
    printf(io, [f, ...args]) { if (f == null) throw new Usage('printf: usage: printf [-v var] format [arguments]\n', 2); io.out(format(escapes(f), args, true)); },
    export(io, args) {
      const names = args.filter((a) => a !== '-p');
      if (!names.length) return io.out([...exported].filter((n) => sh.vars.has(n)).sort().map((n) => `declare -x ${n}="${sh.vars.get(n).replace(/["\\$`]/g, '\\$&')}"\n`).join(''));
      for (const a of names) { const [, name, , v] = a.match(/^([A-Za-z_]\w*)(=([\s\S]*))?$/) || []; if (!name) io.err(`\`${a}': not a valid identifier`); else { exported.add(name); if (v != null) sh.vars.set(name, v); } }
      return undefined;
    },
    unset(io, args) { args.filter((a) => a[0] !== '-').forEach((a) => { sh.vars.delete(a); exported.delete(a); }); },
    alias(io, args) {
      if (!args.length) return io.out([...alias].sort().map(([k, v]) => `alias ${k}=${single(v)}\n`).join(''));
      for (const a of args) { const at = a.indexOf('='); if (at > 0) alias.set(a.slice(0, at), a.slice(at + 1)); else if (alias.has(a)) io.line(`alias ${a}=${single(alias.get(a))}`); else io.err(`${a}: not found`); }
      return undefined;
    },
    unalias(io, args) { if (!args.length) throw new Usage('unalias: usage: unalias [-a] name [name ...]\n', 2); if (args[0] === '-a') alias.clear(); else args.forEach((a) => { if (!alias.delete(a)) io.err(`${a}: not found`); }); },
    async source(io, args) {
      if (!args.length) throw new Usage(`${me()}: source: filename argument required\nsource: usage: source [-p path] filename [arguments]\n`, 2);
      let text;
      try { text = read(args[0]); } catch (e) { io.fds.err.write(`${me()}: ${args[0]}: ${e.message}\n`); return 1; }
      return lines(text, io.fds);
    },
    history(io, [n]) {
      if (n === '-c') { history.length = 0; return; }
      io.out(history.map((l, i) => `${String(i + 1).padStart(5)}  ${l}\n`).slice(n ? -n : 0).join(''));
    },
    type(io, args) {
      for (const a of args.filter((x) => x[0] !== '-')) {
        const hit = lookUp(a);
        if (alias.has(a)) io.line(`${a} is aliased to \`${alias.get(a)}'`);
        else if (LATER.test(a)) io.line(`${a} is a shell keyword`);
        else if (BUILTINS[a]) io.line(`${a} is a shell builtin`);
        else if (hit) io.line(ran.get(a) === hit.path ? `${a} is hashed (${hit.path})` : `${a} is ${hit.path}`); else io.err(`${a}: not found`);
      }
    },
    umask(io, args) {
      const v = args.find((a) => a !== '-S');
      if (v == null) io.line(args[0] === '-S' ? 'ugo'.split('').map((w, i) => `${w}=${rwx({ type: '', mode: ~sh.umask & 0o777 }).slice(i * 3, i * 3 + 3).replace(/-/g, '')}`).join(',') : String(sh.umask.toString(8)).padStart(4, '0'));
      else if (/^[0-7]{1,4}$/.test(v)) sh.umask = parseInt(v, 8) & 0o777; else io.err(`${v}: octal number out of range`);
    },
    set(io, args) {
      if (!args.length) return io.out([...sh.vars].sort().map(([k, v]) => `${k}=${/^[\w@%+:,./-]*$/.test(v) ? v : single(v)}\n`).join(''));
      if (/^[-+]C$/.test(args[0]) || (/^[-+]o$/.test(args[0]) && args[1] === 'noclobber')) sh.careful = args[0][0] === '-';
      else io.err(`${args.join(' ')}: of these, this practice shell only knows -o noclobber`);
      return undefined;
    },
    async read(io, args) {
      args = [...args];
      let say = '';
      for (; /^-/.test(args[0] || ''); args.shift()) if (/p$/.test(args[0])) { say = args[1] || ''; args.splice(0, 1); }
      const words = (await io.ask(say)).trim().split(/\s+/);
      (args.length ? args : ['REPLY']).forEach((name, i, all) => sh.vars.set(name, i === all.length - 1 ? words.slice(i).join(' ') : words[i] || ''));
    },
    exit(io, [n]) { throw new Leave(n == null ? sh.code : +n & 255); },
    true() {}, false: () => 1, ':': () => {},
    help(io) {
      const names = [...Object.keys(BUILTINS).filter((n) => /^\w+$/.test(n)), ...Object.keys(PROGRAMS).filter((n) => !PROGRAMS[n][4])];
      io.line('This practice shell knows these. man and --help say more about each:\n');
      io.out(grid([...new Set(names)].sort(), io.tty ? width() : 80));
    },
    test(io, args) { return test(args) ? 0 : 1; },
    '['(io, args) { if (args[args.length - 1] !== ']') { io.err("missing `]'"); return 2; } return test(args.slice(0, -1), '[') ? 0 : 1; },
  };
  BUILTINS['.'] = BUILTINS.source;
  BUILTINS.logout = BUILTINS.exit;
  function test(a, name = 'test') {
    const or = a.indexOf('-o'), and = a.indexOf('-a');
    const no = (what) => { throw new Usage(`${me()}: ${name}: ${what}\n`, 2); };
    if (or > 0 && a.length > 3) return test(a.slice(0, or), name) || test(a.slice(or + 1), name);
    if (and > 0 && a.length > 3) return test(a.slice(0, and), name) && test(a.slice(and + 1), name);
    if (a[0] === '!' && a.length > 1) return !test(a.slice(1), name);
    if (a.length < 2) return !!a[0];
    const [x, op, y] = a;
    if (a.length > 3) no('too many arguments');
    if (a.length === 2) {
      if (!/^-[a-hkprstuwxzLnSGNO]$/.test(x)) no(`${x}: unary operator expected`);
      if (x === '-z') return !op; if (x === '-n') return !!op;
      let n; try { n = get(op, !/[Lh]/.test(x)); } catch { return false; }
      return { '-e': true, '-f': n.type === '-', '-d': n.type === 'd', '-L': n.type === 'l', '-h': n.type === 'l', '-s': sizeOf(n) > 0, '-r': can(n, 4), '-w': can(n, 2), '-x': can(n, 1) }[x] ?? false;
    }
    if (/^-(eq|ne|lt|le|gt|ge)$/.test(op)) { for (const v of [x, y]) if (!/^\s*[-+]?\d+\s*$/.test(v)) no(`${v}: integer expected`); } else if (!/^(=|==|!=|<|>)$/.test(op)) no(`${op}: binary operator expected`);
    return { '=': x === y, '==': x === y, '<': x < y, '>': x > y, '!=': x !== y, '-eq': +x === +y, '-ne': +x !== +y, '-lt': +x < +y, '-le': +x <= +y, '-gt': +x > +y, '-ge': +x >= +y }[op] ?? false;
  }
  function format(f, args, round) { // printf's, and awk's. round: as often as there is something left to fill in
    args = [...args];
    const once = () => f.replace(/%(%|([-+ 0#]*)(\*|\d+)?(?:\.(\*|\d+))?([diouxXeEfgGcsb]))/g, (all, c, flags, w, p, k) => {
      if (c === '%') return '%';
      if (w === '*') w = args.shift();
      if (p === '*') p = args.shift();
      const v = args.shift();
      let s;
      if (k === 's' || k === 'b' || k === 'c') { s = String(v ?? ''); if (k === 'b') s = escapes(s); if (k === 'c') s = typeof v === 'number' ? String.fromCharCode(v) : s.slice(0, 1); else if (p != null) s = s.slice(0, p); } else {
        const x = typeof v === 'number' ? v : /^\s*0x/i.test(v || '') ? parseInt(v, 16) : parseFloat(v) || 0, a = Math.abs(x);
        s = /[di]/.test(k) ? String(Math.trunc(a)) : k === 'u' ? String(Math.trunc(a)) : k === 'o' ? Math.trunc(a).toString(8) : /x/i.test(k) ? Math.trunc(a).toString(16) : /f/i.test(k) ? a.toFixed(p ?? 6) : /e/i.test(k) ? a.toExponential(p ?? 6).replace(/e([-+])(\d)$/, 'e$10$2') : general(a, p === '0' ? 1 : +(p ?? 6));
        if (/[XEG]/.test(k)) s = s.toUpperCase();
        if (/[di]/.test(k) && p != null) s = s.padStart(p, '0');
        const sign = x < 0 || Object.is(x, -0) ? '-' : flags.includes('+') ? '+' : flags.includes(' ') ? ' ' : '';
        s = flags.includes('0') && !flags.includes('-') && w ? sign + s.padStart(w - sign.length, '0') : sign + s;
      }
      return flags.includes('-') ? s.padEnd(w || 0) : s.padStart(w || 0);
    });
    let out = once();
    while (round && args.length && /%[^%]/.test(f)) out += once();
    return out;
  }
  const general = (a, p) => { if (!a) return '0'; const e = Math.floor(Math.log10(+a.toPrecision(p))); return e < -4 || e >= p ? a.toExponential(p - 1).replace(/\.?0+e/, 'e').replace(/e([-+])(\d)$/, 'e$10$2') : a.toFixed(Math.max(0, p - 1 - e)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, ''); };

  /* ------------------------------------------------------------------
     Looking at files
     ------------------------------------------------------------------ */
  const width = () => Math.max(20, host.width?.() || 80);
  const names = (file) => Object.fromEntries((disk.kids.get('etc')?.kids?.get(file)?.data || '').split('\n').filter(Boolean).map((l) => l.split(':')).map((l) => [l[2], l[0]]));
  const owner = (id) => names('passwd')[id] ?? String(id), group = (id) => names('group')[id] ?? String(id);
  const idOf = (file, name) => (/^\d+$/.test(name) ? +name : +(Object.entries(names(file)).find(([, n]) => n === name) || [NaN])[0]);
  const groupsOf = (uid) => { const name = owner(uid); return [uid, ...(disk.kids.get('etc')?.kids?.get('group')?.data || '').split('\n').map((l) => l.split(':')).filter((l) => (l[3] || '').split(',').includes(name)).map((l) => +l[2])]; };
  const rwx = (n) => n.type + [6, 3, 0].map((k, i) => { const b = n.mode >> k, s = n.mode & [0o4000, 0o2000, 0o1000][i]; return (b & 4 ? 'r' : '-') + (b & 2 ? 'w' : '-') + (s ? (b & 1 ? 'sst' : 'SST')[i] : b & 1 ? 'x' : '-'); }).join('');
  const human = (n) => { // 4.0K, 1.2M, 48M: always rounded up
    if (n < 1024) return String(n);
    let u = -1;
    while (n >= 1024) { n /= 1024; u++; }
    if (Math.ceil(n) === 1024) { n = 1; u++; }
    const r = Math.ceil(n * 10) / 10;
    return (r < 10 ? r.toFixed(1) : String(Math.ceil(n))) + 'KMGTP'[u];
  };
  const when = (t) => { const d = new Date(t), far = clock() - t > 15778476e3 || t - clock() > 36e5; return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${far ? ` ${d.getFullYear()}` : `${p2(d.getHours())}:${p2(d.getMinutes())}`}`; };
  const paint = (n, name) => { const c = n.type === 'd' ? (n.mode & 0o1002) === 0o1002 ? '30;42' : '1;34' : n.type === 'l' ? '1;36' : n.type === 'c' ? '1;33' : n.mode & 0o111 ? '1;32' : /\.(tar|gz|tgz|xz|bz2|zip)$/.test(name) ? '1;31' : /\.(jpg|png|gif|webp)$/.test(name) ? '1;35' : ''; return c ? (s) => `\x1b[${c}m${s}\x1b[0m` : (s) => s; };
  // names in columns, down and then across, in as few rows as fit. show: how each is written
  function grid(list, wide, show = (s) => s, len = (s) => s.length) {
    if (!list.length) return '';
    for (let cols = Math.min(list.length, Math.max(1, Math.floor(wide / 3))); ; cols--) {
      const rows = Math.ceil(list.length / cols), w = Array(cols).fill(3);
      list.forEach((s, i) => { const c = Math.floor(i / rows); w[c] = Math.max(w[c], len(s) + (c === cols - 1 ? 0 : 2)); });
      if (cols > 1 && w.reduce((a, b) => a + b) >= wide) continue;
      return Array.from({ length: rows }, (_, r) => { const row = list.filter((s, i) => i % rows === r); return `${row.map((s, c) => show(s) + (c === row.length - 1 ? '' : ' '.repeat(w[c] - len(s)))).join('')}\n`; }).join('');
    }
  }
  function ls(io) {
    const [o, rest] = io.opts('aAlhtrRdS1CFpi', { all: 'a', 'almost-all': 'A', 'human-readable': 'h', reverse: 'r', recursive: 'R', directory: 'd', inode: 'i', color: '', classify: 'F' });
    const order = (list) => { list.sort((a, b) => byName(a[0], b[0])); if (o.t) list.sort((a, b) => b[1].at - a[1].at); if (o.S) list.sort((a, b) => sizeOf(b[1]) - sizeOf(a[1])); return o.r ? list.reverse() : list; };
    const odd = (n) => io.tty && !/^[\w@%+=:,./^-]+$/.test(n);
    const show = (list, total) => {
      const pad = list.some(([n]) => odd(n)), tail = (n) => (o.F || o.p ? n.type === 'd' ? '/' : !o.F ? '' : n.type === 'l' ? '@' : n.type === '-' && n.mode & 0o111 ? '*' : '' : '');
      const plain = ([n, x]) => `${o.i ? `${x.ino} ` : ''}${odd(n) ? q(n) : pad ? ` ${n}` : n}`, ink = (e) => { const t = plain(e), at = t.lastIndexOf(e[0]) - (odd(e[0]) ? 1 : 0); return (io.tty ? t.slice(0, at) + paint(e[1], e[0])(t.slice(at)) : t) + (o.l && e[1].type === 'l' ? '' : tail(e[1])); };
      if (o.l) {
        if (total) io.line(`total ${o.h ? human(list.reduce((s, [, n]) => s + blocks(n), 0) * 1024) : list.reduce((s, [, n]) => s + blocks(n), 0)}`);
        const rows = list.map(([, n]) => [n.type === 'd' ? 2 + [...n.kids.values()].filter((k) => k.type === 'd').length : n.links, owner(n.uid), group(n.gid), n.dev || (o.h ? human(sizeOf(n)) : sizeOf(n))].map(String)), w = [0, 1, 2, 3].map((c) => Math.max(0, ...rows.map((r) => r[c].length)));
        const wide = Math.max(0, ...list.map(([, n]) => String(n.ino).length));
        list.forEach((e, i) => { const [k, who, gr, size] = rows[i], n = e[1]; io.line(`${o.i ? `${String(n.ino).padStart(wide)} ` : ''}${rwx(n)} ${k.padStart(w[0])} ${who.padEnd(w[1])} ${gr.padEnd(w[2])} ${size.padStart(w[3])} ${when(n.at)} ${o.i ? ink(e).replace(`${n.ino} `, '') : ink(e)}${n.type === 'l' ? ` -> ${n.to}` : ''}`); });
      } else if ((io.tty && !o['1']) || o.C) io.out(grid(list, io.tty ? width() : 80, ink, (e) => plain(e).length + tail(e[1]).length));
      else list.forEach((e) => io.line(ink(e)));
    };
    const files = [], dirs = [];
    for (const f of rest.length ? rest : ['.']) {
      const n = attempt(io, `cannot access ${q(f)}`, () => { try { return get(f, !(o.l || o.d || o.F) || f.endsWith('/')); } catch (e) { return get(f, false) && e.code === 'ENOENT' ? get(f, false) : fail(e.code); } });
      if (!n) { io.code = 2; continue; }
      (n.type === 'd' && !o.d ? dirs : files).push([f, n]);
    }
    if (files.length) show(order(files));
    let first = !files.length;
    const many = rest.length > 1 || o.R;
    const list = ([path, n]) => {
      if (!can(n, 4)) { io.err(`cannot open directory ${q(path)}: ${SAY.EACCES}`); io.code = 2; return; }
      if (!first) io.line();
      first = false;
      if (many) io.line(`${odd(path) ? q(path) : path}:`);
      const kids = order([...n.kids].filter(([k]) => o.a || o.A || k[0] !== '.')), up = o.a ? [['.', n], ['..', attempt(io, path, () => get(`${path}/..`)) || n]] : [];
      const all = o.a ? order([...up, ...kids]) : kids;
      show(all, true);
      if (o.R) kids.filter(([, k]) => k.type === 'd').forEach(([k, d]) => list([path === '/' ? `/${k}` : `${path}/${k}`, d]));
    };
    order(dirs).forEach(list);
  }
  function tree(io) {
    const [o, rest] = io.opts('L:daf', {});
    let dirs = 0, files = 0;
    const deep = (n, before, level, path) => {
      if (o.L && level > +o.L) return;
      if (!can(n, 4)) return;
      const kids = inside(n).filter(([k, x]) => (o.a || k[0] !== '.') && (!o.d || x.type === 'd'));
      kids.forEach(([k, x], i) => {
        const last = i === kids.length - 1, label = o.f ? `${path}/${k}` : k;
        io.line(`${before}${last ? '└── ' : '├── '}${io.tty ? paint(x, k)(label) : label}${x.type === 'l' ? ` -> ${x.to}` : ''}`);
        if (x.type === 'd') { dirs++; deep(x, `${before}${last ? '    ' : '│\u00a0\u00a0 '}`, level + 1, `${path}/${k}`); } else files++;
      });
    };
    for (const f of rest.length ? rest : ['.']) {
      let n; try { n = get(f); } catch { n = null; }
      if (!n || n.type !== 'd') { io.line(`${f}  [error opening dir]`); io.code = 2; continue; }
      io.line(io.tty ? paint(n, f)(f) : f);
      dirs++;
      deep(n, '', 1, f);
    }
    io.line(`\n${dirs} director${dirs === 1 ? 'y' : 'ies'}${o.d ? '' : `, ${files} file${files === 1 ? '' : 's'}`}`);
  }
  async function find(io, args) {
    args = [...args];
    const from = [], say = (path, e) => io.err(`${curly(path)}: ${e.message}`);
    while (args.length && !/^(-.|[(!])/.test(args[0])) from.push(args.shift());
    let act = false, late = false, min = 0, max = Infinity;
    const batch = [];
    const value = (k) => { if (!args.length) throw new Usage(`find: missing argument to \`${k}'\n`); return args.shift(); };
    const amount = (s, unit = 1) => { const [, sign, n, u = ''] = s.match(/^([-+]?)(\d+)([bckMG]?)$/) || []; if (n == null) throw new Usage(`find: Invalid argument \`${s}'\n`); const by = u ? { b: 512, c: 1, k: 1024, M: 1048576, G: 1073741824 }[u] : unit; return (x) => { x = by === 1 ? x : Math.ceil(x / by); return sign === '+' ? x > n : sign === '-' ? x < n : x === +n; }; };
    const like = (s, i) => { const re = globRe(s); return i ? new RegExp(re.source, 'i') : re; };
    const TEST = {
      '-name': (v) => { const re = like(v); return (p, n, name) => re.test(name); }, '-iname': (v) => { const re = like(v, true); return (p, n, name) => re.test(name); },
      '-path': (v) => { const re = like(v); return (p) => re.test(p); },
      '-type': (v) => { if (!/^[fdlc]$/.test(v)) throw new Usage(`find: Unknown argument to -type: ${v}\n`); return (p, n) => n.type === (v === 'f' ? '-' : v); },
      '-size': (v) => { const is = amount(v, 512); return (p, n) => is(sizeOf(n)); },
      '-mtime': (v) => { const is = amount(v); return (p, n) => is(Math.floor((clock() - n.at) / DAY)); }, '-mmin': (v) => { const is = amount(v); return (p, n) => is(Math.ceil((clock() - n.at) / 6e4)); },
      '-user': (v) => (p, n) => owner(n.uid) === v, '-newer': (v) => { const t = get(v).at; return (p, n) => n.at > t; },
    };
    const or = () => { let a = and(); while (args[0] === '-o' || args[0] === '-or') { args.shift(); const x = a, y = and(); a = async (...e) => (await x(...e)) || y(...e); } return a; };
    const and = () => { let a = not(); while (args.length && !/^(-o|-or|\))$/.test(args[0])) { if (/^-(a|and)$/.test(args[0])) args.shift(); const x = a, y = not(); a = async (...e) => (await x(...e)) && y(...e); } return a; };
    const not = () => {
      const k = args.shift();
      if (k === '!' || k === '-not') { const x = not(); return async (...e) => !(await x(...e)); }
      if (k === '(') { const x = or(); args.shift(); return x; }
      if (k === '-maxdepth') { max = +value(k); return () => true; } if (k === '-mindepth') { min = +value(k); return () => true; }
      if (k === '-empty') return (p, n) => (n.type === 'd' ? !n.kids.size : n.type === '-' && !sizeOf(n));
      if (k === '-print') { act = true; return (p) => { io.line(p); return true; }; }
      if (k === '-print0') { act = true; return (p) => { io.out(`${p}\0`); return true; }; }
      if (k === '-delete') { act = late = true; return (p) => { try { const w = walk(p, false); if (w.node.type === 'd' && w.node.kids.size) fail('ENOTEMPTY'); drop(w.dir, w.name); return true; } catch (e) { io.err(`cannot delete ${curly(p)}: ${e.message}`); return false; } }; }
      if (k === '-exec') {
        act = true;
        const end = args.findIndex((a) => a === ';' || a === '+');
        if (end < 0) throw new Usage("find: missing argument to `-exec'\n");
        const cmd = args.splice(0, end), all = args.shift() === '+', to = all ? [] : null;
        if (all) batch.push([cmd, to]);
        return async (p) => { if (all) { to.push(p); return true; } return !(await io.run(cmd.map((a) => a.replace(/\{\}/g, p)))); };
      }
      if (!TEST[k]) throw new Usage(`find: unknown predicate \`${k}', or not one this practice shell knows\n`);
      try { return TEST[k](value(k)); } catch (e) { if (e instanceof Fail) throw new Usage(`find: ${e.message}\n`); throw e; }
    };
    const fits = args.length ? or() : () => true;
    const visit = async (path, n, depth) => {
      const name = path.replace(/(.)\/+$/, '$1').split('/').pop() || '/', here = async () => { if (depth >= min && (await fits(path, n, name)) && !act) io.line(path); };
      if (!late) await here();
      if (n.type === 'd' && depth < max) {
        let kids = [];
        try { kids = inside(n); } catch (e) { say(path, e); }
        for (const [k, x] of kids) await visit(path.endsWith('/') ? path + k : `${path}/${k}`, x, depth + 1);
      }
      if (late) await here();
    };
    for (const p of from.length ? from : ['.']) { let n; try { n = get(p, false); if (p.endsWith('/')) n = get(p); } catch (e) { say(p, e); continue; } await visit(p, n, 0); }
    for (const [cmd, to] of batch) if (to.length) await io.run([...cmd.slice(0, -1), ...to]);
  }
  function du(io) {
    const [o, rest] = io.opts('shacd:k', { summarize: 's', 'human-readable': 'h', all: 'a', total: 'c', 'max-depth': 'd' }), max = o.s ? 0 : +(o.d ?? Infinity), seen = new Set();
    let sum = 0;
    const say = (k, path) => io.line(`${o.h ? k ? human(k * 1024) : '0' : k}\t${path}`);
    const count = (path, n, depth) => {
      if (seen.has(n)) return 0;
      if (n.links > 1) seen.add(n);
      let k = blocks(n);
      if (n.type === 'd') {
        if (!can(n, 4)) { io.err(`cannot read directory ${q(path)}: ${SAY.EACCES}`); } else for (const [name, x] of inside(n)) k += count(path.endsWith('/') ? path + name : `${path}/${name}`, x, depth + 1);
      }
      if (depth <= max && (n.type === 'd' || o.a || !depth)) say(k, path);
      return k;
    };
    for (const f of rest.length ? rest : ['.']) { const n = attempt(io, `cannot access ${q(f)}`, () => get(f, f.endsWith('/'))); if (n) sum += count(f, n, 0); }
    if (o.c) say(sum, 'total');
  }
  function df(io) {
    const [o] = io.opts('hT', { 'human-readable': 'h' });
    io.out(o.h ? 'Filesystem      Size  Used Avail Use% Mounted on\n/dev/practice   234G   61G  162G  28% /\ntmpfs           3.9G     0  3.9G   0% /tmp\n' : 'Filesystem    1K-blocks     Used Available Use% Mounted on\n/dev/practice 245107776 63963136 169867264  28% /\ntmpfs           4089446        0   4089446   0% /tmp\n');
  }
  function kindOf(n) {
    if (n.type === 'd') return n.mode & 0o1000 ? 'sticky, directory' : 'directory';
    if (n.type === 'l') return `symbolic link to ${n.to}`;
    if (n.type === 'c') return `character special (${n.dev.replace(', ', '/')})`;
    const d = n.data || '';
    if (!can(n, 4)) return 'regular file, no read permission';
    if (n.prog) return 'ELF 64-bit LSB pie executable, x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, for GNU/Linux 4.4.0, stripped';
    if (n.zip) return 'Zip archive data, made by v3.0 UNIX, extract using at least v1.0, compression method=store';
    if (n.gz) return `gzip compressed data, was "${n.gz.was}", last modified: ${new Date(n.gz.at).toUTCString().replace(/^(\w+), 0?(\d+) (\w+) (\d+) (\S+).*/, (all, w, d, m, y, t) => `${w} ${m} ${d.padStart(2)} ${t} ${y}`)}, from Unix, original size modulo 2^32 ${sizeOf(n.gz)}`;
    if (n.tar && n.xz) return 'XZ compressed data, checksum CRC64';
    if (n.tar && !n.plain) return `gzip compressed data, from Unix, original size modulo 2^32 ${tarSize(n)}`;
    if (n.tar) return 'POSIX tar archive (GNU)';
    if (!sizeOf(n)) return 'empty';
    if (d.startsWith('%PDF')) return `PDF document, version ${d.slice(5, 8)}`;
    if (d.includes('PNG\r')) return 'PNG image data, 1024 x 1024, 8-bit/color RGB, non-interlaced';
    if (d.includes('JFIF')) return 'JPEG image data, JFIF standard 1.01';
    if (n.size > 4e7) return "ISO 9660 CD-ROM filesystem data 'PRACTICE'";
    if (/[\0\x01]/.test(d)) return 'data';
    const text = /[^\0-\x7f]/.test(d) ? 'Unicode text, UTF-8 text' : 'ASCII text', lines = d.trimEnd().split('\n'), end = /\n/.test(d) ? '' : ', with no line terminators', by = d.match(/^#!.*?(\w+)\s*\n/);
    if (by) return `${{ bash: 'Bourne-Again shell', sh: 'POSIX shell' }[by[1]] || `a ${by[1]}`} script, ${text} executable${end}`;
    if (/^(def|import|from) .*$/m.test(d)) return `Python script, ${text} executable${end}`;
    if (lines.length > 1 && lines[0].includes(',') && lines.every((l) => l.split(',').length === lines[0].split(',').length)) return `CSV ${text}${end}`;
    return text + end;
  }
  function stat(io) {
    const [o, rest] = io.opts('Lc:', { format: 'c' }), at = (t) => { const d = new Date(t), z = -d.getTimezoneOffset(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}000000 ${z < 0 ? '-' : '+'}${p2(Math.floor(Math.abs(z) / 60))}${p2(Math.abs(z) % 60)}`; };
    io.need(rest);
    for (const f of rest) {
      const n = attempt(io, `cannot statx ${q(f)}`, () => get(f, !!o.L));
      if (!n) continue;
      const kind = { d: 'directory', l: 'symbolic link', c: 'character special file' }[n.type] || (sizeOf(n) ? 'regular file' : 'regular empty file'), k = n.type === 'd' ? 2 + [...n.kids.values()].filter((x) => x.type === 'd').length : n.links;
      if (o.c != null) { io.line(o.c.replace(/%([a-zA-Z%])/g, (all, c) => ({ a: (n.mode & 0o7777).toString(8), A: rwx(n), n: f, N: `${q(f)}${n.type === 'l' ? ` -> ${q(n.to)}` : ''}`, s: sizeOf(n), U: owner(n.uid), G: group(n.gid), u: n.uid, g: n.gid, h: k, i: n.ino, F: kind, y: at(n.at), Y: Math.floor(n.at / 1000), b: blocks(n) * 2, '%': '%' })[c] ?? all)); continue; }
      io.line(`  File: ${f}${n.type === 'l' ? ` -> ${n.to}` : ''}\n  Size: ${String(sizeOf(n)).padEnd(10)}\tBlocks: ${String(blocks(n) * 2).padEnd(10)} IO Block: 4096   ${kind}\nDevice: 254,3\tInode: ${String(n.ino).padEnd(11)} Links: ${k}\nAccess: (${(n.mode & 0o7777).toString(8).padStart(4, '0')}/${rwx(n)})  Uid: (${String(n.uid).padStart(5)}/${owner(n.uid).padStart(8)})   Gid: (${String(n.gid).padStart(5)}/${group(n.gid).padStart(8)})\nAccess: ${at(n.at)}\nModify: ${at(n.at)}\nChange: ${at(n.at)}\n Birth: ${at(n.at)}`);
    }
  }

  /* ------------------------------------------------------------------
     Changing files
     ------------------------------------------------------------------ */
  const base = (path) => path.replace(/\/+$/, '').split('/').pop() || '/', joined = (d, name) => (d.endsWith('/') ? d + name : `${d}/${name}`);
  function touch(io) {
    const [o, rest] = io.opts('camd:t:', { 'no-create': 'c' });
    io.need(rest, 1, 'missing file operand');
    for (const f of rest) attempt(io, f.endsWith('/') ? `setting times of ${q(f)}` : `cannot touch ${q(f)}`, () => {
      const w = walk(f);
      if (w.node) { if (w.node.uid !== sh.uid && !can(w.node, 2)) fail('EACCES'); touchNode(w.node); } else if (!o.c) { if (f.endsWith('/')) fail('ENOENT'); put(w.dir, w.name, fresh('-', { data: '' }, 0o666)); }
    });
  }
  function mkdir(io) {
    const [o, rest] = io.opts('pvm:', { parents: 'p', verbose: 'v', mode: 'm' });
    io.need(rest);
    for (const f of rest) { let at = f; attempt(io, { toString: () => `cannot create directory ${curly(at)}` }, () => {
      const one = (path, last) => {
        at = last ? f : path;
        const w = walk(path);
        if (w.node) { if (!o.p || (last && w.node.type !== 'd')) fail('EEXIST'); if (w.node.type !== 'd') fail('ENOTDIR'); return; }
        const n = put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o777));
        if (o.m && last) n.mode = parseInt(o.m, 8);
        if (o.v) io.line(`${io.name}: created directory ${q(path)}`);
      };
      if (o.p) { const parts = f.split('/'); parts.forEach((p, i) => { const path = parts.slice(0, i + 1).join('/'); if (p) one(path, i === parts.length - 1 || !parts.slice(i + 1).join('')); }); } else one(f, true);
    }); }
  }
  function rmdir(io) {
    const [o, rest] = io.opts('pv', { parents: 'p', verbose: 'v' });
    io.need(rest);
    for (const f of rest) attempt(io, `failed to remove ${q(f)}`, () => { if (/(^|\/)\.$/.test(f)) { get(f); fail('EINVAL'); } const w = walk(f, false); if (!w.node) fail('ENOENT'); if (w.node.type !== 'd') fail('ENOTDIR'); if (w.node.kids.size) fail('ENOTEMPTY'); if (o.v) io.line(`rmdir: removing directory, ${q(f)}`); drop(w.dir, w.name); });
  }
  const within = (a, b) => a === b || (a.type === 'd' && [...a.kids.values()].some((k) => within(k, b)));
  const CONTENT = ['data', 'size', 'prog', 'gz', 'tar', 'zip', 'plain'];
  const fill = (to, from) => { CONTENT.forEach((k) => { delete to[k]; if (from[k] !== undefined) to[k] = from[k]; }); touchNode(to); };
  // -b and --backup: what would be overwritten moves aside, to name~ or, numbered, to name.~1~
  function backups(io, o) {
    if (!o.b) return;
    const how = o.b === true ? 'existing' : { none: '', off: '', simple: 'simple', never: 'simple', existing: 'existing', nil: 'existing', numbered: 'numbered', t: 'numbered' }[o.b];
    if (how == null) throw new Usage(`${io.name}: invalid argument ${curly(o.b)} for ${curly('backup type')}\nValid arguments are:\n  - ${curly('none')}, ${curly('off')}\n  - ${curly('simple')}, ${curly('never')}\n  - ${curly('existing')}, ${curly('nil')}\n  - ${curly('numbered')}, ${curly('t')}\nTry '${io.name} --help' for more information.\n`);
    o.b = how;
  }
  function aside(w, how) {
    const had = [...w.dir.kids.keys()].map((k) => (k.startsWith(`${w.name}.~`) ? +(k.slice(w.name.length).match(/^\.~(\d+)~$/)?.[1] || 0) : 0)).reduce((a, b) => Math.max(a, b), 0), name = how === 'numbered' || (how === 'existing' && had) ? `${w.name}.~${had + 1}~` : `${w.name}~`;
    if (!can(w.dir, 3)) fail('EACCES');
    w.dir.kids.delete(w.name);
    w.dir.kids.set(name, w.node);
    return name;
  }
  const beside = (path, name) => path.replace(/[^/]*\/*$/, name);
  function copy(io, n, path, to, o) { // one thing, to a path
    if (n === o.top) return undefined;
    const w = walk(to, !o.d);
    if (w.node === n) { io.err(`${q(path)} and ${q(to)} are the same file`); return undefined; }
    if (n.type === 'd') {
      if (w.node && w.node.type !== 'd') { io.err(`cannot overwrite non-directory ${q(to)} with directory ${q(path)}`); return undefined; }
      const kids = attempt(io, `cannot access ${q(path)}`, () => inside(n));
      if (!kids) return undefined;
      const into = w.node || attempt(io, `cannot create directory ${q(to)}`, () => put(w.dir, w.name, fresh('d', { kids: new Map() }, n.mode)));
      if (!into) return undefined;
      if (o.top === true) o.top = into;
      if (o.v) io.line(`${q(path)} -> ${q(to)}`);
      return kids.reduce((p, [k, x]) => p.then(() => copy(io, x, joined(path, k), joined(to, k), o)), Promise.resolve()).then(() => { if (o.p) Object.assign(into, { at: n.at, mode: n.mode }); });
    }
    return (async () => {
      if (w.node && o.n) return;
      if (w.node && o.i && !(await io.yes(`overwrite ${q(to)}?`))) { io.code = 1; return; }
      let old = null;
      const made = attempt(io, n.type !== 'l' && !can(n, 4) ? `cannot open ${q(path)} for reading` : `cannot create regular file ${q(to)}`, () => {
        if (n.type !== 'l' && !can(n, 4)) fail('EACCES');
        if (to.endsWith('/') && !w.node) fail('ENOTDIR');
        if (w.node && o.b) { old = aside(w, o.b); w.node = null; }
        if (n.type === 'l') { if (w.node) drop(w.dir, w.name); return put(w.dir, w.name, fresh('l', { to: n.to }, 0o777)); }
        if (w.node) { if (!can(w.node, 2) && !o.f) fail('EACCES'); fill(w.node, n); return w.node; }
        const c = put(w.dir, w.name, fresh('-', {}, n.mode & 0o777));
        fill(c, n);
        return c;
      });
      if (made && o.p) Object.assign(made, { at: n.at, mode: n.mode, ...(sh.uid ? {} : { uid: n.uid, gid: n.gid }) });
      if (made && o.v) io.line(`${q(path)} -> ${q(to)}${old ? ` (backup: ${q(beside(to, old))})` : ''}`);
    })();
  }
  // where things go: the last of the names, as a path for each of the others
  function target(io, rest, verb) {
    io.need(rest, 1, 'missing file operand');
    io.need(rest, 2, `missing destination file operand after ${q(rest[0])}`);
    const from = rest.slice(0, -1), to = rest[rest.length - 1];
    let n = null;
    try { n = walk(to).node; } catch (e) { if (from.length > 1) throw new Usage(`${verb}: target ${q(to)}: ${e.message}\n`); }
    if (from.length > 1 && n?.type !== 'd') throw new Usage(`${verb}: target ${q(to)}: ${n ? SAY.ENOTDIR : SAY.ENOENT}\n`);
    return from.map((f) => [f, n?.type === 'd' ? joined(to, base(f)) : to]);
  }
  async function cp(io) {
    const [o, rest] = io.opts('rRapivnfdub', { recursive: 'r', archive: 'a', interactive: 'i', verbose: 'v', force: 'f', 'no-clobber': 'n', preserve: 'p', backup: 'b' }), deep = o.r || o.R || o.a;
    backups(io, o);
    if (o.a) o.p = o.d = true;
    if (deep) o.d = true;
    for (const [f, to] of target(io, rest, 'cp')) {
      const n = attempt(io, `cannot stat ${q(f)}`, () => get(f, !deep || f.endsWith('/')));
      if (!n) continue;
      if (n.type === 'd' && !deep) { io.err(`-r not specified; omitting directory ${q(f)}`); continue; }
      let where; try { where = walk(to); } catch (e) { io.err(`cannot create ${n.type === 'd' ? 'directory' : 'regular file'} ${q(to)}: ${e.message}`); continue; }
      if (where.node === n) { io.err(`${q(f)} and ${q(to)} are the same file`); continue; }
      // cp -r . backup copies what is there except the copy itself, and complains about that
      const itself = n.type === 'd' && (where.way.some((w) => w[1] === n) || within(n, where.dir));
      o.top = itself ? where.node || true : null;
      await copy(io, n, f, to, o);
      if (itself) io.err(`cannot copy a directory, ${q(f)}, into itself, ${q(to)}`);
    }
  }
  async function mv(io) {
    const [o, rest] = io.opts('ivnfb', { interactive: 'i', verbose: 'v', force: 'f', 'no-clobber': 'n', backup: 'b' });
    backups(io, o);
    for (const [f, to] of target(io, rest, 'mv')) {
      const w = attempt(io, `cannot stat ${q(f)}`, () => { const x = walk(f, false); return x.node ? x : fail('ENOENT'); });
      if (!w) continue;
      let t; try { t = walk(to, false); } catch (e) { io.err(`cannot move ${q(f)} to ${q(to)}: ${e.message}`); continue; }
      if (t.node === w.node) { io.err(`${q(f)} and ${q(to)} are the same file`); continue; }
      if (/(^|\/)\.\.?\/*$/.test(f)) { io.err(`cannot move ${q(f)} to ${q(to)}: ${SAY.EBUSY}`); continue; }
      if (w.node.type === 'd' && within(w.node, t.dir)) { io.err(`cannot move ${q(f)} to a subdirectory of itself, ${q(to)}`); continue; }
      if (t.node && t.node.type !== 'd' && w.node.type === 'd') { io.err(`cannot overwrite non-directory ${q(to)} with directory ${q(f)}`); continue; }
      if (t.node && t.node.type === 'd' && w.node.type !== 'd') { io.err(`cannot overwrite directory ${q(to)} with non-directory ${q(f)}`); continue; }
      if (t.node && o.n) continue;
      if (t.node && o.i && !(await io.yes(`overwrite ${q(to)}?`))) { io.code = 1; continue; }
      attempt(io, `cannot move ${q(f)} to ${q(to)}`, () => {
        if (to.endsWith('/') && !t.node && w.node.type !== 'd') fail('ENOTDIR');
        if (t.node?.type === 'd' && t.node.kids.size && !o.b) fail('ENOTEMPTY');
        const { at } = w.node;
        if (!can(t.dir, 3)) fail('EACCES');
        const old = t.node && o.b && aside(t, o.b);
        drop(w.dir, w.name);
        if (t.node && !old) drop(t.dir, t.name);
        put(t.dir, t.name, w.node);
        Object.assign(w.node, { at, links: w.node.links + 1, mine: true });
        if (o.v) io.line(`renamed ${q(f)} -> ${q(to)}${old ? ` (backup: ${q(beside(to, old))})` : ''}`);
      });
    }
  }
  async function rm(io) {
    const [o, rest] = io.opts('rRfivd', { recursive: 'r', force: 'f', verbose: 'v', dir: 'd' }), deep = o.r || o.R;
    if (o.all) for (const [k] of o.all) if (k === 'f') o.i = false; else if (k === 'i') { o.i = true; o.f = false; }
    if (!o.f) io.need(rest);
    const gone = async (path, w) => {
      const n = w.node, kind = n.type === 'd' ? 'directory' : n.type === 'l' ? 'symbolic link' : sizeOf(n) ? 'regular file' : 'regular empty file', guarded = !o.f && n.type !== 'l' && !can(n, 2) && io.fds.in.tty;
      if (n.type === 'd') {
        if (n.kids.size && (o.i || guarded) && !(await io.yes(`descend into ${guarded ? 'write-protected ' : ''}directory ${q(path)}?`))) return;
        const kids = n.kids.size && !can(n, 5) ? attempt(io, `cannot remove ${q(path)}`, () => fail('EACCES')) || [] : [...n.kids].sort((a, b) => byName(a[0], b[0]));
        for (const [k, x] of kids) await gone(joined(path, k), { node: x, dir: n, name: k });
        if (n.kids.size) { if (!io.code) io.code = 0; return; }
      }
      if ((o.i || guarded) && !(await io.yes(`remove ${guarded ? 'write-protected ' : ''}${kind} ${q(path)}?`))) return;
      attempt(io, `cannot remove ${q(path)}`, () => { drop(w.dir, w.name); if (o.v) io.line(`removed ${n.type === 'd' ? 'directory ' : ''}${q(path)}`); });
    };
    for (const f of rest) {
      if ((deep || o.d) && /(^|\/)\.\.?\/*$/.test(f)) { io.err(`refusing to remove '.' or '..' directory: skipping ${q(f)}`); continue; }
      const w = attempt(io, `cannot remove ${q(f)}`, () => { try { const x = walk(f, false); return x.node ? x : fail('ENOENT'); } catch (e) { if (o.f && e.code === 'ENOENT') return null; throw e; } });
      if (!w) continue;
      if (deep && w.node === disk) { io.err(`it is dangerous to operate recursively on '/'\nrm: use --no-preserve-root to override this failsafe`); continue; }
      if (w.node.type === 'd' && !deep && !(o.d && !w.node.kids.size)) { io.err(`cannot remove ${q(f)}: ${o.d ? SAY.ENOTEMPTY : SAY.EISDIR}`); continue; }
      await gone(f, w);
    }
  }
  function ln(io) {
    const [o, rest] = io.opts('sfvn', { symbolic: 's', force: 'f', verbose: 'v' });
    io.need(rest, 1, 'missing file operand');
    const to = rest.length > 1 ? rest.pop() : '.';
    let into = null; try { into = get(to); } catch { /* it is to be made */ }
    if (rest.length > 1 && into?.type !== 'd') throw new Usage(`ln: target ${q(to)}: ${into ? SAY.ENOTDIR : SAY.ENOENT}\n`);
    for (const f of rest) {
      const path = into?.type === 'd' ? joined(to, base(f)) : to, kind = o.s ? 'symbolic' : 'hard';
      const from = o.s ? null : attempt(io, `failed to access ${q(f)}`, () => get(f, false));
      if (!o.s && !from) continue;
      if (from?.type === 'd') { io.err(`${f}: hard link not allowed for directory`); continue; }
      let hit = false; try { hit = !!walk(path, false).node; } catch { /* no */ }
      attempt(io, o.s ? `failed to create symbolic link ${q(path)}` : `failed to create hard link ${q(path)}${hit ? '' : ` => ${q(f)}`}`, () => {
        const w = walk(path, false);
        if (w.node) { if (!o.f) fail('EEXIST'); drop(w.dir, w.name); } else if (path.endsWith('/')) fail('ENOENT');
        if (o.s) put(w.dir, w.name, fresh('l', { to: f }, 0o777)).mode = 0o777; else { put(w.dir, w.name, from); from.links++; }
        if (o.v) io.line(`${q(path)} ${kind === 'hard' ? '=>' : '->'} ${q(f)}`);
      });
    }
  }
  function modeFrom(text, n, io) { // 644, u+x, go=r, a-w,u=rwx …
    if (/^[0-7]{1,4}$/.test(text)) return parseInt(text, 8);
    let mode = n.mode;
    for (const part of text.split(',')) {
      const [, who, ops] = part.match(/^([ugoa]*)((?:[-+=][rwxXst]*)+)$/) || [];
      if (!ops) throw new Usage(`${io.name}: invalid mode: ${curly(text)}\nTry '${io.name} --help' for more information.\n`);
      for (const [, op, bits] of ops.matchAll(/([-+=])([rwxXst]*)/g)) {
        const mask = !who || who.includes('a') ? 0o777 : (who.includes('u') ? 0o700 : 0) | (who.includes('g') ? 0o070 : 0) | (who.includes('o') ? 0o007 : 0);
        let b = 0;
        for (const c of bits) b |= { r: 0o444, w: 0o222, x: 0o111, X: n.type === 'd' || mode & 0o111 ? 0o111 : 0 }[c] || 0;
        b &= who ? mask : mask & ~sh.umask;
        if (bits.includes('s')) b |= (mask & 0o700 ? 0o4000 : 0) | (mask & 0o070 ? 0o2000 : 0);
        if (bits.includes('t')) b |= 0o1000;
        mode = op === '+' ? mode | b : op === '-' ? mode & ~b : (mode & ~mask) | b;
      }
    }
    return mode;
  }
  const deeply = (n, path, what) => { what(n, path); if (n.type === 'd') [...n.kids].forEach(([k, x]) => { if (x.type !== 'l') deeply(x, joined(path, k), what); }); };
  function chmod(io, args) {
    args = [...args];
    const minus = args.findIndex((a) => /^-[rwxXst]+$/.test(a)), [o, rest] = minus >= 0 ? [{ R: args.includes('-R') }, args.filter((a) => a !== '-R')] : io.opts('Rvc', { recursive: 'R', verbose: 'v' });
    io.need(rest);
    if (rest.length < 2) throw new Usage(`chmod: missing operand after ${curly(rest[0])}\nTry 'chmod --help' for more information.\n`);
    for (const f of rest.slice(1)) {
      const n = attempt(io, `cannot access ${q(f)}`, () => get(f));
      if (n) (o.R ? deeply : (x, p, fn) => fn(x, p))(n, f, (x, p) => attempt(io, `changing permissions of ${q(p)}`, () => { const mode = modeFrom(rest[0], x, io); if (sh.uid && x.uid !== sh.uid) fail('EPERM'); const was = x.mode; x.mode = mode; if (o.v) io.line(`mode of ${q(p)} ${was === mode ? 'retained as' : 'changed from'} ${was === mode ? '' : `${was.toString(8).padStart(4, '0')} (${rwx({ type: '', mode: was })}) to `}${mode.toString(8).padStart(4, '0')} (${rwx({ type: '', mode })})`); }));
    }
  }
  function chown(io) {
    const [o, rest] = io.opts('Rv', { recursive: 'R', verbose: 'v' }), only = io.name === 'chgrp';
    io.need(rest);
    if (rest.length < 2) throw new Usage(`${io.name}: missing operand after ${curly(rest[0])}\nTry '${io.name} --help' for more information.\n`);
    const [who, gr] = only ? ['', rest[0]] : rest[0].split(':'), uid = who ? idOf('passwd', who) : null, gid = gr ? idOf('group', gr) : null;
    if (Number.isNaN(uid) || Number.isNaN(gid)) throw new Usage(`${io.name}: invalid ${Number.isNaN(uid) ? 'user' : 'group'}: ${curly(rest[0])}\n`);
    for (const f of rest.slice(1)) {
      const n = attempt(io, `cannot access ${q(f)}`, () => get(f));
      if (n) (o.R ? deeply : (x, p, fn) => fn(x, p))(n, f, (x, p) => attempt(io, `changing ${uid == null ? 'group' : 'ownership'} of ${q(p)}`, () => { if (sh.uid && ((uid != null && uid !== x.uid) || x.uid !== sh.uid || (gid != null && !groupsOf(sh.uid).includes(gid)))) fail('EPERM'); if (uid != null) x.uid = uid; if (gid != null) x.gid = gid; }));
    }
  }

  /* ------------------------------------------------------------------
     Archives
     ------------------------------------------------------------------ */
  const tarSize = (n) => Math.ceil((n.tar.reduce((s, [, x]) => s + 512 + (x.type === '-' ? Math.ceil(sizeOf(x) / 512) * 512 : 0), 0) + 1024) / 10240) * 10240;
  const packed = (list) => 90 + list.reduce((s, [p, x]) => s + 22 + Math.ceil(p.length / 3) + (x.type === '-' ? Math.ceil(sizeOf(x) * ((x.data || '').length < sizeOf(x) ? 0.98 : 0.42)) : 0), 0);
  function gather(io, path, n, out, skip) { // everything under it, as an archive holds it
    if (n === skip) { io.err(`${path}: archive cannot contain itself; not dumped`); io.code = 0; return; }
    if (n.type === 'd' ? !can(n, 5) : n.type === '-' && !can(n, 4)) { io.err(`${path}: Cannot open: ${SAY.EACCES}`); return; }
    out.push([n.type === 'd' ? joined(path, '') : path, { ...n, kids: undefined }]);
    if (n.type === 'd') inside(n).forEach(([k, x]) => gather(io, joined(path, k), x, out, skip));
  }
  function unpack(io, list, where, each) {
    for (const [path, n] of list) {
      const to = joined(where, path);
      each(path, n);
      attempt(io, `${path}: Cannot open`, () => {
        const parts = to.replace(/\/$/, '').split('/');
        parts.forEach((p, i) => { const some = parts.slice(0, i + 1).join('/'); if (i === parts.length - 1 && n.type !== 'd') return; if (some && !walk(some).node) { const w = walk(some); put(w.dir, w.name, fresh('d', { kids: new Map() }, 0o755)); } });
        const w = walk(to, false);
        if (n.type === 'd') { Object.assign(w.node, { mode: n.mode, at: n.at }); return; }
        if (w.node) drop(w.dir, w.name);
        put(w.dir, w.name, { ...n, ino: inodes++, links: 1, uid: sh.uid, gid: sh.uid, mine: true });
      });
    }
    list.filter(([, n]) => n.type === 'd').reverse().forEach(([path, n]) => { try { get(joined(where, path)).at = n.at; } catch { /* it couldn't be made */ } });
  }
  function tar(io, args) {
    args = [...args];
    const o = {}, rest = [], takes = (k) => { if (!args.length) throw new Usage(`tar: option requires an argument -- '${k}'\nTry 'tar --help' or 'tar --usage' for more information.\n`, 2); return args.shift(); };
    for (let first = true; args.length; first = false) {
      const a = args.shift();
      if (a === '--help') throw new Usage(manual('tar'), 0);
      if (a.startsWith('--')) { const [w, v] = a.slice(2).split('='), k = { create: 'c', extract: 'x', get: 'x', list: 't', file: 'f', verbose: 'v', gzip: 'z', bzip2: 'j', xz: 'J', directory: 'C' }[w]; if (!k) throw new Usage(`tar: unrecognized option '${a}', or not one this practice shell knows\n`, 2); o[k] = /[fC]/.test(k) ? v ?? takes(k) : true; continue; }
      if (a[0] !== '-' && !first) { rest.push(a); continue; }
      const old = a[0] !== '-', letters = old ? a : a.slice(1);
      for (let i = 0; i < letters.length; i++) {
        const k = letters[i];
        if (!/[cxtfvzjJCp]/.test(k)) throw new Usage(`tar: invalid option -- '${k}', or not one this practice shell knows\n`, 2);
        if (!/[fC]/.test(k)) o[k] = true; else if (!old && i < letters.length - 1) { o[k] = letters.slice(i + 1); break; } else { if (old && !args.length) throw new Usage(`tar: Old option '${k}' requires an argument.\nTry 'tar --help' or 'tar --usage' for more information.\n`, 2); o[k] = takes(k); }
      }
    }
    if (!o.c && !o.x && !o.t) throw new Usage("tar: You must specify one of the '-Acdtrux', '--delete' or '--test-label' options\nTry 'tar --help' or 'tar --usage' for more information.\n", 2);
    if (!o.f) throw new Usage('tar: this practice shell needs the f, with a file name after it\n', 2);
    const row = (path, n) => (o.t && o.v ? `${rwx(n)} ${owner(n.uid)}/${group(n.gid)} ${String(n.type === '-' ? sizeOf(n) : 0).padStart(Math.max(1, 19 - owner(n.uid).length - group(n.gid).length - 1))} ${((d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`)(new Date(n.at))} ${path}${n.type === 'l' ? ` -> ${n.to}` : ''}` : path);
    if (o.c) {
      if (!rest.length) throw new Usage("tar: Cowardly refusing to create an empty archive\nTry 'tar --help' or 'tar --usage' for more information.\n", 2);
      const n = attempt(io, `${o.f}: Cannot open`, () => open(o.f));
      if (!n) { io.fds.err.write('tar: Error is not recoverable: exiting now\n'); return 2; }
      const list = [], was = sh.cwd;
      if (o.C) { try { get(o.C); sh.cwd = tidy(o.C[0] === '/' ? o.C : `${sh.cwd}/${o.C}`); } catch (e) { throw new Usage(`tar: ${o.C}: Cannot open: ${e.message}\ntar: Error is not recoverable: exiting now\n`, 2); } }
      for (const f of rest) {
        if (f[0] === '/' && !list.some(([p]) => p[0] === '/')) io.fds.err.write("tar: Removing leading `/' from member names\n");
        const x = attempt(io, `${f}: Cannot stat`, () => get(f, false));
        if (x) gather(io, f.replace(/(.)\/+$/, '$1'), x, list, n);
      }
      sh.cwd = was;
      if (o.v) list.forEach(([p]) => io.line(p));
      n.tar = list.map(([p, x]) => [p.replace(/^\/+/, '') || './', x]);
      if (!o.z && !o.j && !o.J) n.plain = true;
      n.xz = !!o.J;
      n.size = n.plain ? tarSize(n) : Math.ceil(packed(n.tar) * (o.J ? 0.92 : 1));
      n.data = '\x1f\ufffd\b\0';
      if (io.code) { io.fds.err.write('tar: Exiting with failure status due to previous errors\n'); return 2; }
      return 0;
    }
    const over = (text = '') => { io.fds.err.write(`${text}tar: Error is not recoverable: exiting now\n`); return 2; };
    let n; try { read(o.f); n = get(o.f); } catch (e) { return over(o.z ? `tar (child): ${o.f}: Cannot open: ${e.message}\ntar (child): Error is not recoverable: exiting now\ntar: Child returned status 2\n` : `tar: ${o.f}: Cannot open: ${e.message}\n`); }
    if (o.z && (!n.tar || n.plain || n.xz)) return over('\ngzip: stdin: not in gzip format\ntar: Child returned status 1\n');
    if (o.J && !n.xz) return over('xz: (stdin): File format not recognized\ntar: Child returned status 1\n');
    if (!n.tar) { io.fds.err.write('tar: This does not look like a tar archive\ntar: Exiting with failure status due to previous errors\n'); return 2; }
    const list = rest.length ? n.tar.filter(([p]) => rest.some((r) => p === r || p === `${r}/` || p.startsWith(`${r.replace(/\/$/, '')}/`))) : n.tar;
    if (o.t) { list.forEach(([p, x]) => io.line(row(p, x))); return 0; }
    if (o.C && !attempt(io, `${o.C}: Cannot open`, () => get(o.C))) { io.fds.err.write('tar: Error is not recoverable: exiting now\n'); return 2; }
    unpack(io, list, o.C || '.', (p) => { if (o.v) io.line(p); });
    return io.code ? 2 : 0;
  }
  function gzip(io) {
    const [o, rest] = io.opts('dkcvf', { decompress: 'd', keep: 'k', stdout: 'c' }), back = o.d || io.name !== 'gzip', show = o.c || io.name === 'zcat', say = back ? io.name === 'gzip' ? 'gzip' : 'gzip' : 'gzip';
    const no = (text) => { io.fds.err.write(`${say}: ${text}\n`); io.code = 1; };
    if (!rest.length) throw new Usage(`${say}: this practice shell wants a file name after it\n`);
    for (let f of rest) {
      let w; try { w = walk(f); if (!w.node && back) { w = walk(`${f}.gz`); if (w.node) f = `${f}.gz`; } if (!w.node) fail('ENOENT'); if (w.node.type !== 'd' && !can(w.node, 4)) fail('EACCES'); } catch (e) { no(`${back && !f.endsWith('.gz') && e.code === 'ENOENT' ? `${f}.gz` : f}: ${e.message}`); continue; }
      const n = w.node;
      if (n.type === 'd') { io.fds.err.write(`${say}: ${f} is a directory -- ignored\n`); io.code = 2; continue; }
      if (back && !/\.(gz|tgz)$/.test(f) && !show) { no(`${f}: unknown suffix -- ignored`); io.code = 2; continue; }
      if (!back && f.endsWith('.gz')) { io.fds.err.write(`gzip: ${f} already has .gz suffix -- unchanged\n`); io.code = 2; continue; }
      if (back && !n.gz && !(n.tar && !n.plain && !n.xz)) { no(`${f}: not in gzip format`); continue; }
      if (show && back) { io.out((n.gz || n).data || ''); continue; }
      const name = back ? f.replace(/\.gz$/, '').replace(/\.tgz$/, '.tar') : `${f}.gz`;
      try {
        const made = put(w.dir, base(name), { ...(back ? n.gz || { ...n, plain: true, size: tarSize(n) } : { ...n, gz: { ...n, was: base(f) }, size: 30 + base(f).length + Math.ceil(sizeOf(n) * ((n.data || '').length < sizeOf(n) ? 0.98 : 0.42)), data: '\x1f\ufffd\b\0' }), ino: inodes++, links: 1, at: n.at, mode: n.mode, uid: sh.uid, gid: sh.uid, mine: true });
        if (!back) { delete made.prog; delete made.tar; }
        if (!o.k) drop(w.dir, w.name);
      } catch (e) { no(`${name}: ${e.message}`); }
    }
  }
  function zip(io) {
    const [o, [to, ...from]] = io.opts('rq', {});
    if (!to || !from.length) throw new Usage('zip: first the archive to make, then what goes into it: zip -r site.zip site/\n');
    const name = /\.\w+$/.test(base(to)) ? to : `${to}.zip`, list = [];
    for (const f of from) { let n; try { n = get(f); } catch { io.fds.err.write(`\tzip warning: name not matched: ${f}\n`); continue; } if (n.type === 'd' && !o.r) list.push([joined(f, ''), { ...n, kids: undefined }]); else gather(io, f.replace(/(.)\/+$/, '$1'), n, list); }
    if (!list.length) { io.fds.err.write('\nzip error: Nothing to do!\n'); return 12; }
    const n = attempt(io, name, () => open(name));
    if (!n) return 15;
    Object.assign(n, { zip: list, size: packed(list) + list.length * 60, data: 'PK\x03\x04\0' });
    if (!o.q) list.forEach(([p, x]) => io.line(`  adding: ${p} (${x.type === '-' && sizeOf(x) > 60 ? `deflated ${(x.data || '').length < sizeOf(x) ? 2 : 48}%` : 'stored 0%'})`));
    return 0;
  }
  function unzip(io) {
    const [o, [f]] = io.opts('lqd:o', {});
    if (!f) throw new Usage('unzip: which archive?\n', 10);
    let n; try { n = get(/\.zip$/.test(f) || walk(f).node ? f : `${f}.zip`); } catch { io.fds.err.write(`unzip:  cannot find or open ${f}, ${f}.zip or ${f}.ZIP.\n`); return 9; }
    if (!n.zip) { io.fds.err.write(`Archive:  ${f}\n  End-of-central-directory signature not found.  Either this file is not\n  a zipfile, or it constitutes one disk of a multi-part archive.\n`); return 9; }
    if (!o.q) io.line(`Archive:  ${f}`);
    if (o.l) {
      const at = (t) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }, size = (x) => (x.type === '-' ? sizeOf(x) : 0);
      io.line(`  Length      Date    Time    Name\n---------  ---------- -----   ----\n${n.zip.map(([p, x]) => `${String(size(x)).padStart(9)}  ${at(x.at)}   ${p}`).join('\n')}\n---------                     -------\n${String(n.zip.reduce((s, [, x]) => s + size(x), 0)).padStart(9)}                     ${n.zip.length} file${n.zip.length === 1 ? '' : 's'}`);
      return 0;
    }
    unpack(io, n.zip, o.d || '.', (p, x) => { if (!o.q) io.line(x.type === 'd' ? `   creating: ${p}` : `${sizeOf(x) > 60 ? '  inflating' : ' extracting'}: ${p.padEnd(23)}  `); });
    return 0;
  }

  /* ------------------------------------------------------------------
     Text
     ------------------------------------------------------------------ */
  // a text as lines, without the last \n; and whether it had one
  const split = (text) => { const l = text.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  async function cat(io) {
    const [o, rest] = io.opts('nbeEAsT', { number: 'n', 'number-nonblank': 'b', 'show-ends': 'E', 'show-all': 'A' });
    let n = 0, start = true;
    for await (const [f, text] of io.texts(rest)) {
      if (!Object.keys(o).length) { if (text || f !== '-') io.out(text); continue; }
      for (const l of text.match(/[^\n]*\n|[^\n]+$/g) || []) {
        const end = l.endsWith('\n'), body = end ? l.slice(0, -1) : l, count = start && (o.b ? body : o.n);
        io.out((count ? `${String(++n).padStart(6)}\t` : '') + (o.T || o.A ? body.replace(/\t/g, '^I') : body) + (end ? (o.E || o.e || o.A ? '$\n' : '\n') : ''));
        start = end;
      }
    }
  }
  async function headTail(io, args) {
    const tail = io.name === 'tail', list = args.map((a, i) => (/^-\d+$/.test(a) && !/^-[nc]$/.test(args[i - 1] || '') ? `-n${a.slice(1)}` : a));
    const args1 = args.splice(0, args.length, ...list);
    const [o, rest] = io.opts(tail ? 'n:c:fFq' : 'n:c:qv', { lines: 'n', bytes: 'c', follow: 'f' }), many = rest.length > 1;
    if (tail && many && list.join() !== args1.join()) throw new Usage(`tail: option used in invalid context -- ${o.n}\n`);
    const [, sign, k] = String(o.c ?? o.n ?? 10).match(/^([-+]?)(\d+)$/) || [];
    if (k == null) throw new Usage(`${io.name}: invalid number of ${o.c ? 'bytes' : 'lines'}: ${curly(o.c ?? o.n)}\n`);
    let first = true;
    for await (const [f, text] of io.texts(rest, (f, why) => io.err(why === SAY.EISDIR ? `error reading ${q(f)}: ${why}` : `cannot open ${q(f)} for reading: ${why}`))) {
      if (many && !o.q) io.line(`${first ? '' : '\n'}==> ${f === '-' ? 'standard input' : f} <==`);
      first = false;
      const all = o.c ? [...text] : text.match(/[^\n]*\n|[^\n]+$/g) || [];
      io.out((tail ? sign === '+' ? all.slice(Math.max(0, k - 1)) : +k ? all.slice(-k) : [] : sign === '-' ? all.slice(0, Math.max(0, all.length - k)) : all.slice(0, k)).join(''));
    }
    if (o.f || o.F) while (io.fds.in.tty && (await host.read?.()) != null); // until Ctrl+C
  }
  async function wc(io) {
    const [o, rest] = io.opts('lwcm', { lines: 'l', words: 'w', bytes: 'c', chars: 'm' }), all = !o.l && !o.w && !o.c && !o.m, rows = [];
    let ill = 0;
    for await (const [f, text] of io.texts(rest, (f, why) => { io.err(`${ifOdd(f)}: ${why}`); if (why === SAY.EISDIR) rows.push([[0, 0, 0, 0], f, false]); else ill++; })) { const n = f === '-' ? null : get(f), counts = [text.split('\n').length - 1, text.split(/\s+/).filter(Boolean).length, [...text].length, n ? sizeOf(n) || bytes(text) : io.fds.in.size ?? bytes(text)]; rows.push([counts, rest.length ? f : '', !!n || io.fds.in.size != null]); }
    if (rows.length + ill > 1) rows.push([rows.reduce((s, [c]) => c.map((x, i) => x + (s[i] || 0)), []), 'total', true]);
    const pick = (c) => c.filter((_, i) => (all ? i !== 2 : [o.l, o.w, o.m, o.c][i])), one = rows.length === 1 && pick([0, 0, 0, 0]).length === 1;
    const w = one ? 1 : rows.every((r) => r[2]) ? String(rows.reduce((s, r, i) => (i < rows.length - (rows.length > 1 ? 1 : 0) ? s + r[0][3] : s), 0)).length : 7;
    rows.forEach(([c, f]) => io.line(`${pick(c).map((x) => String(x).padStart(w)).join(' ')}${f ? ` ${f}` : ''}`));
  }
  // A POSIX pattern in JavaScript's words. more: the extended kind, where ( ) { } + ? | mean something without a \
  function pattern(src, more, flags = '') {
    let out = '', start = true;
    for (let i = 0; i < src.length; i++) {
      const c = src[i], was = start;
      start = false;
      if (c === '[') {
        let j = i + 1, set = '';
        const not = src[j] === '^' ? (j++, '^') : '';
        if (src[j] === ']') { set = '\\]'; j++; }
        for (; j < src.length && src[j] !== ']'; j++) {
          const named = src.slice(j).match(/^\[:(\w+):\]/);
          if (named) { set += (CLASS[named[1]] || '').replace(/[\\[\]^]/g, '\\$&'); j += named[0].length - 1; } else if (src[j] === '\\' && /[tn\\\]/]/.test(src[j + 1] || '') && more === 'awk') set += `\\${src[++j]}`; else set += /[\\[\]^]/.test(src[j]) ? `\\${src[j]}` : src[j];
        }
        if (j >= src.length) throw new Usage('Unmatched [, [^, [:, [., or [=\n', 2);
        out += `[${not}${set}]`;
        i = j;
      } else if (c === '\\') {
        const n = src[++i];
        if (n == null) throw new Usage('Trailing backslash\n', 2);
        if (!more && '(){}|+?'.includes(n)) { out += n; start = n === '(' || n === '|'; } else if (n === '<') out += '\\b(?=\\w)'; else if (n === '>') out += '\\b(?!\\w)'; else out += /[wWsSbB1-9nt]/.test(n) ? `\\${n}` : n.replace(/[^\w\s]/, '\\$&');
      } else if (!more && '(){}|+?'.includes(c)) out += `\\${c}`;
      else if (c === '*' && was) out += '\\*';
      else if (c === '^' && !more && !was) out += '\\^';
      else if (c === '$' && !more && i < src.length - 1 && !/^\\[)|]/.test(src.slice(i + 1))) out += '\\$';
      else { out += c === '/' ? '\\/' : c; start = c === '(' || c === '|' || c === '^'; }
    }
    try { return new RegExp(out, flags); } catch { throw new Usage('Invalid regular expression\n', 2); }
  }
  const says = (io, what) => { try { return what(); } catch (e) { if (e instanceof Usage && !e.message.startsWith(io.name)) e.message = `${io.name}: ${e.message}`; throw e; } };
  async function grep(io, args) {
    const [o, rest] = io.opts('ivcnworRlLEFGHhe:qsxA:B:C:', { 'ignore-case': 'i', 'invert-match': 'v', count: 'c', 'line-number': 'n', 'word-regexp': 'w', 'only-matching': 'o', recursive: 'r', 'files-with-matches': 'l', 'extended-regexp': 'E', 'fixed-strings': 'F', quiet: 'q', color: '', colour: '', 'no-filename': 'h', 'with-filename': 'H' });
    const what = o.e ?? rest.shift();
    if (what == null) throw new Usage("Usage: grep [OPTION]... PATTERNS [FILE]...\nTry 'grep --help' for more information.\n", 2);
    const more = o.E || io.name === 'egrep', fixed = o.F || io.name === 'fgrep', deep = o.r || o.R;
    if (io.name !== 'grep') io.fds.err.write(`${io.name}: warning: ${io.name} is obsolescent; using grep -${more ? 'E' : 'F'}\n`);
    const res = what.split('\n').map((w) => says(io, () => (fixed ? new RegExp(w.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&'), o.i ? 'gi' : 'g') : pattern(w, more, o.i ? 'gi' : 'g'))));
    const hits = (l) => { // where it fits, as [from, to]
      const found = [];
      for (const re of res) {
        re.lastIndex = 0;
        for (let m; (m = re.exec(l));) {
          const a = m.index, b = a + m[0].length, whole = o.x ? !a && b === l.length : !o.w || (!/\w/.test(l[a - 1] || '') && !/\w/.test(l[b] || ''));
          if (whole) found.push([a, b]);
          if (!m[0] || !whole) re.lastIndex = a + 1;
          if (re.lastIndex > l.length) break;
        }
      }
      return found.sort((a, b) => a[0] - b[0]);
    };
    const files = [], tone = (c, s) => (io.tty && s ? `\x1b[${c}m${s}\x1b[0m` : s);
    let ill = false, any = false;
    const complain = (f, e) => { ill = true; if (!o.s) io.err(`${f}: ${e.message}`); };
    const add = (f, n) => { if (n.type !== 'd') files.push([f, n]); else { let kids = []; try { kids = inside(n); } catch (e) { complain(f, e); } kids.forEach(([k, x]) => { if (x.type !== 'l' && x.type !== 'c') add(joined(f, k), x); }); } };
    for (const f of rest.length ? rest : [deep ? '.' : '-']) {
      if (f === '-') { files.push(['-', null]); continue; }
      let n; try { n = get(f); } catch (e) { complain(f, e); continue; }
      if (n.type === 'd' && !deep) { ill = true; if (!o.s) io.err(`${f}: ${SAY.EISDIR}`); continue; }
      if (f === '.' && !rest.length) inside(n).forEach(([k, x]) => add(k, x)); else add(f, n);
    }
    const label = !o.h && (o.H || deep || rest.length > 1);
    for (const [f, n] of files) {
      if (n && !can(n, 4)) { complain(f, new Fail('EACCES')); continue; }
      const text = n ? n.data || '' : await io.stdin(), lines = split(text), name = n ? f : '(standard input)', head = (i, sep) => (label ? tone('35', name) + tone('36', sep) : '') + (o.n ? tone('32', i + 1) + tone('36', sep) : '');
      let count = 0, printed = -1;
      const show = (i, sep, found = []) => { let l = lines[i]; if (io.tty && found.length) { let at = 0, s = ''; for (const [a, b] of found) if (a >= at) { s += l.slice(at, a) + tone('1;31', l.slice(a, b)); at = b; } l = s + l.slice(at); } io.line(head(i, sep) + l); printed = i; };
      const raw = /[\0\x01\ufffd]/.test(text);
      const before = +(o.B ?? o.C ?? 0), after = +(o.A ?? o.C ?? 0);
      let until = -1;
      for (const [i, l] of lines.entries()) {
        const found = hits(l), yes = !!found.length !== !!o.v;
        if (!yes) { if (i <= until) show(i, '-'); continue; }
        any = true;
        count++;
        if (o.q) return 0;
        if (o.c || o.l || o.L) continue;
        if (raw) { io.line(`${io.name}: ${f}: binary file matches`); break; }
        if (o.o) { if (!o.v) found.forEach(([a, b]) => b > a && io.line(head(i, ':') + tone('1;31', l.slice(a, b)))); continue; }
        if ((before || after) && printed >= 0 && i - before > printed + 1) io.line(tone('36', '--'));
        for (let k = Math.max(printed + 1, i - before); k < i; k++) show(k, '-');
        show(i, ':', o.v ? [] : found);
        until = i + after;
      }
      if (o.l) { if (count) io.line(tone('35', name)); } else if (o.L) { if (!count) io.line(tone('35', name)); } else if (o.c) io.line((label ? tone('35', name) + tone('36', ':') : '') + count);
    }
    return ill ? 2 : any ? 0 : 1;
  }
  async function cut(io) {
    const [o, rest] = io.opts('d:f:c:b:s', { delimiter: 'd', fields: 'f', characters: 'c', 'only-delimited': 's' }), list = o.f ?? o.c ?? o.b;
    if (list == null) throw new Usage("cut: you must specify a list of bytes, characters, or fields\nTry 'cut --help' for more information.\n");
    if (o.d != null && [...o.d].length !== 1) throw new Usage("cut: the delimiter must be a single character\nTry 'cut --help' for more information.\n");
    const spans = list.split(',').map((r) => { const m = r.match(/^(\d*)(-?)(\d*)$/); if (!m || r === '' || r === '-' || m[1] === '0') throw new Usage(`cut: invalid ${o.f ? 'field' : 'byte or character'} range\n`); return [+(m[1] || 1), m[2] ? +(m[3] || Infinity) : +m[1]]; });
    const keep = (l) => l.filter((_, i) => spans.some(([a, b]) => i + 1 >= a && i + 1 <= b)), d = o.d ?? '\t';
    for await (const [, text] of io.texts(rest)) for (const l of split(text)) { if (!o.f) io.line(keep([...l]).join('')); else if (l.includes(d)) io.line(keep(l.split(d)).join(d)); else if (!o.s) io.line(l); }
  }
  async function sort(io) {
    const [o, rest] = io.opts('rnuhfbk:t:o:s', { reverse: 'r', 'numeric-sort': 'n', unique: 'u', 'human-numeric-sort': 'h', key: 'k', 'field-separator': 't', 'ignore-case': 'f', output: 'o', stable: 's' }), sep = o.t === '\\t' ? '\t' : o.t;
    const keys = (o.all || []).filter(([k]) => k === 'k').map(([, v]) => { const m = v.match(/^(\d+)(?:\.(\d+))?([bfnrh]*)(?:,(\d+)(?:\.(\d+))?([bfnrh]*))?$/); if (!m || m[1] === '0') throw new Usage(`sort: invalid number at field start: invalid count at start of ${curly(v)}\n`, 2); return { f: +m[1], c: +(m[2] || 1), f2: +(m[4] || 0), c2: +(m[5] || 0), how: m[3] + (m[6] || '') }; });
    const spots = (l) => { const at = []; if (sep != null) { let i = 0; for (const p of l.split(sep)) { at.push([i, i + p.length]); i += p.length + 1; } } else for (const m of l.matchAll(/[ \t]*[^ \t]+|[ \t]+$/g)) at.push([m.index, m.index + m[0].length]); return at; };
    const part = (l, k) => { const at = spots(l), a = at[k.f - 1]; if (!a) return ''; const skip = /b/.test(k.how) || o.b ? l.slice(a[0]).match(/^[ \t]*/)[0].length : 0, z = k.f2 ? at[k.f2 - 1] : null; return l.slice(a[0] + skip + k.c - 1, k.f2 ? (z ? (k.c2 ? z[0] + k.c2 : z[1]) : l.length) : l.length); };
    const number = (s) => parseFloat((s.match(/^\s*(-?\d*\.?\d*)/) || [0, 0])[1]) || 0, large = (s) => { const [, n = 0, u = ''] = s.match(/^\s*(-?[\d.]+)([KMGTP]?)/i) || []; return n * 1024 ** ' KMGTP'.indexOf(u.toUpperCase() || ' '); };
    const by = (how) => (/n/.test(how) ? (a, b) => number(a) - number(b) : /h/.test(how) ? (a, b) => large(a) - large(b) : /f/.test(how) ? (a, b) => byName(a.toUpperCase(), b.toUpperCase()) : byName), own = (o.n ? 'n' : '') + (o.h ? 'h' : '') + (o.f ? 'f' : '');
    const main = (a, b) => { for (const k of keys) { const mode = k.how.replace(/b/g, ''), c = by(mode || own)(part(a, k), part(b, k)) * ((mode ? /r/.test(mode) : o.r) ? -1 : 1); if (c) return c; } return keys.length ? 0 : by(own)(a, b) * (o.r ? -1 : 1); };
    let lines = [];
    for await (const [, text] of io.texts(rest, (f, why) => { throw new Usage(`sort: cannot read: ${f}: ${why}\n`, 2); })) lines.push(...split(text));
    lines.sort((a, b) => main(a, b) || (o.u || o.s ? 0 : byName(a, b) * (o.r ? -1 : 1)));
    if (o.u) lines = lines.filter((l, i) => !i || main(lines[i - 1], l));
    const text = lines.map((l) => `${l}\n`).join('');
    if (o.o == null) io.out(text); else attempt(io, `open failed: ${o.o}`, () => { open(o.o).data = text; });
  }
  async function uniq(io) {
    const [o, [f, to]] = io.opts('cdui', { count: 'c', repeated: 'd', unique: 'u', 'ignore-case': 'i' }), same = (a, b) => (o.i ? a.toLowerCase() === b.toLowerCase() : a === b), runs = [];
    for await (const [, text] of io.texts(f ? [f] : [])) for (const l of split(text)) { const last = runs[runs.length - 1]; if (last && same(last[1], l)) last[0]++; else runs.push([1, l]); }
    const out = runs.filter(([n]) => (!o.d || n > 1) && (!o.u || n === 1)).map(([n, l]) => `${o.c ? `${String(n).padStart(7)} ` : ''}${l}\n`).join('');
    if (to) attempt(io, to, () => { open(to).data = out; }); else io.out(out);
  }
  async function tr(io) {
    const [o, [a, b]] = io.opts('dscC', { delete: 'd', 'squeeze-repeats': 's', complement: 'c' }), not = o.c || o.C;
    if (a == null) throw new Usage("tr: missing operand\nTry 'tr --help' for more information.\n");
    if (b == null && !o.d && !o.s) throw new Usage(`tr: missing operand after ${curly(a)}\nTwo strings must be given when translating.\nTry 'tr --help' for more information.\n`);
    const set = (s) => { const out = []; s = escapes(s.replace(/\[:(\w+):\]/g, (all, c) => (CLASS[c] || all).replace(/\\/g, '\\\\'))); const l = [...s]; for (let i = 0; i < l.length; i++) if (l[i + 1] === '-' && l[i + 2] != null) { for (let c = l[i].charCodeAt(0); c <= l[i + 2].charCodeAt(0); c++) out.push(String.fromCharCode(c)); i += 2; } else out.push(l[i]); return out; };
    const from = set(a), to = b == null ? [] : set(b), is = new Set(from), has = (c) => is.has(c) !== !!not, map = new Map(from.map((c, i) => [c, to[Math.min(i, to.length - 1)]]).reverse()), tight = new Set(o.d || !to.length ? (b == null ? from : to) : to);
    let last = null, out = '';
    for (const c of await io.stdin()) {
      let x = c;
      if (o.d) { if (has(c)) continue; } else if (to.length && has(c)) x = not ? to[to.length - 1] : map.get(c);
      if (o.s && x === last && (to.length || o.d ? tight.has(x) : has(x))) continue;
      out += last = x;
    }
    io.out(out);
  }
  function sedScript(src, more) {
    const out = [], stack = [];
    let i = 0;
    const no = (what) => { throw new Usage(`sed: -e expression #1, char ${Math.min(src.length, i)}: ${what}\n`); };
    const until = (d, what) => { let s = ''; for (; i < src.length && src[i] !== d; i++) if (src[i] === '\\' && i + 1 < src.length) { s += src[i + 1] === d && !/[&\d]/.test(d) ? d : src[i + 1] === '\n' ? '\n' : src.slice(i, i + 2); i++; } else if (src[i] === '[' && what === 'pattern' && src.indexOf(']', i + 2) > 0 && !src.slice(i, src.indexOf(']', i + 2)).includes('\n')) { const e = src.indexOf(']', i + 2); s += src.slice(i, e + 1); i = e; } else s += src[i]; if (i++ >= src.length) no(what === 'address' ? 'unterminated address regex' : `unterminated '${what === 'y' ? 'y' : 's'}' command`); return s; };
    const address = () => {
      const n = src.slice(i).match(/^(\d+)(?:~(\d+))?/);
      if (n) { i += n[0].length; return n[2] ? { from: +n[1], step: +n[2] } : { n: +n[1] }; }
      if (src[i] === '$') { i++; return { last: true }; }
      if (src[i] === '/' || (src[i] === '\\' && src[i + 1])) { const d = src[i] === '\\' ? src[++i] : '/'; i++; const re = until(d, 'address'), f = src[i] === 'I' ? (i++, 'i') : ''; return { re: pattern(re, more, f) }; }
      return null;
    };
    for (;;) {
      while (/[\s;]/.test(src[i] || '')) i++;
      if (i >= src.length) break;
      if (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      const c = { a: address(), b: null, not: false };
      while (src[i] === ' ') i++;
      if (c.a && src[i] === ',') { i++; while (src[i] === ' ') i++; if (src[i] === '+') { i++; c.b = { plus: +src.slice(i).match(/^\d*/)[0] }; i += String(c.b.plus).length; } else c.b = address(); if (!c.b) no("unexpected ','"); }
      while (src[i] === ' ' || src[i] === '!') if (src[i++] === '!') c.not = true;
      c.do = src[i++];
      if (c.do === 's') { const d = src[i++]; const from = until(d, 'pattern'); c.to = until(d); const f = src.slice(i).match(/^[gpiI\d]*/)[0]; i += f.length; c.g = f.includes('g'); c.p = f.includes('p'); c.nth = +(f.match(/\d+/) || 1); c.re = pattern(from, more, `g${/i/i.test(f) ? 'i' : ''}`); if (src[i] && !/[\s;}#]/.test(src[i])) { i++; no("unknown option to 's'"); } }
      else if (c.do === 'y') { const d = src[i++], a = [...until(d, 'y')], b = [...until(d, 'y')]; if (a.length !== b.length) no("strings for 'y' command are different lengths"); c.map = new Map(a.map((x, k) => [x, b[k]])); }
      else if (/[aic]/.test(c.do || '')) { const t = src.slice(i).match(/^[ \t]*(?:\\\n?)?([^\n]*(?:\\\n[^\n]*)*)/); if (!t[1]) no("expected \\ after 'a', 'c' or 'i'"); i += t[0].length; c.text = t[1].replace(/\\\n/g, '\n'); }
      else if (c.do === '{') { stack.push(out.length); out.push(c); continue; } else if (c.do === '}') { if (!stack.length) no("unexpected '}'"); out[stack.pop()].end = out.length; out.push(c); continue; } else if (c.do == null) no('missing command'); else if (!/[dpq=DPNnhHgGx]/.test(c.do)) no(`unknown command: '${c.do}'`);
      if (/[qQ]/.test(c.do)) { const n = src.slice(i).match(/^\s*(\d*)/); i += n[0].length; c.exit = +n[1]; }
      while (/[ \t]/.test(src[i] || '')) i++;
      if (src[i] && !/[;\n}#]/.test(src[i])) { i++; no('extra characters after command'); }
      out.push(c);
    }
    if (stack.length) { i = 0; no("unmatched '{'"); }
    return out;
  }
  function sedRun(list, text, quiet) { // [what it prints, its exit code]
    const lines = split(text);
    // full, kept: whether the line, and the one that is held, had a \n. short: the last thing written still wants one. rest: what D leaves for the next round
    let out = '', hold = '', code = 0, whole = !text || text.endsWith('\n'), full = true, kept = true, short = false, rest = null;
    const say = (s, end = '\n') => { out += (short ? '\n' : '') + s + end; short = !end; };
    list.forEach((c) => { delete c.on; });
    const put = (s) => say(s, full ? '\n' : ''), next = (i) => { full = i < lines.length - 1 || whole; return lines[i]; };
    for (let i = 0; i < lines.length; i++) {
      let l = rest ?? next(i), later = '', gone = false, stop = false;
      rest = null;
      const at = (a, first) => (a.n != null ? i + 1 === a.n : a.last ? i === lines.length - 1 : a.step != null ? i + 1 >= a.from && (a.step ? (i + 1 - a.from) % a.step === 0 : i + 1 === a.from) : a.re.test(l) && !first);
      for (let k = 0; k < list.length && !gone && !stop; k++) {
        const c = list[k];
        let yes = true;
        if (c.a && !c.b) yes = at(c.a); else if (c.b) {
          if (c.on != null) { yes = true; if (c.b.plus != null ? i >= c.on + c.b.plus : c.b.n != null ? i + 1 >= c.b.n : at(c.b)) { if (c.b.n != null && i + 1 > c.b.n) { yes = false; } c.on = null; } } else if (at(c.a)) { if (!(c.b.n != null && c.b.n <= i + 1) && c.b.plus !== 0 && !(c.b.last && i === lines.length - 1)) c.on = i; } else yes = false;
        }
        if (yes === c.not) { if (c.do === '{') k = c.end; continue; }
        if (c.do === 's') {
          let n = 0, hit = false;
          l = l.replace(c.re, (...m) => { const end = m.findIndex((x) => typeof x === 'number'), g = m.slice(0, end); if (++n < c.nth || (n > c.nth && !c.g)) return m[0]; hit = true; return c.to.replace(/\\([\s\S])|&/g, (all, x) => (x == null ? g[0] : /\d/.test(x) ? g[+x] ?? '' : { n: '\n', t: '\t' }[x] ?? x)); });
          if (hit && c.p) put(l);
        } else if (c.do === 'y') l = [...l].map((x) => c.map.get(x) ?? x).join('');
        else if (c.do === 'd') gone = true; else if (c.do === 'p') put(l); else if (c.do === '=') say(i + 1);
        else if (c.do === 'q') { stop = true; code = c.exit; } else if (c.do === 'a') later += `${c.text}\n`; else if (c.do === 'i') say(c.text); else if (c.do === 'c') { if (!c.b || c.on == null) say(c.text); gone = true; }
        else if (c.do === 'n' || c.do === 'N') { if (i + 1 >= lines.length) { if (c.do === 'n') stop = true; else { if (!quiet) put(l); return [out, code]; } } else if (c.do === 'n') { if (!quiet) put(l); l = next(++i); } else l += `\n${next(++i)}`; }
        else if (c.do === 'P') say(l.split('\n')[0]); else if (c.do === 'D') { gone = true; if (l.includes('\n')) rest = l.slice(l.indexOf('\n') + 1); } else if (/h/i.test(c.do)) { hold = c.do === 'h' ? l : `${hold}\n${l}`; kept = full; } else if (/g/i.test(c.do)) { l = c.do === 'g' ? hold : `${l}\n${hold}`; full = kept; } else if (c.do === 'x') { [l, hold] = [hold, l]; [full, kept] = [kept, full]; }
      }
      if (!gone && !quiet) put(l);
      if (later) say(later, '');
      if (later) short = false;
      if (stop) break;
      if (rest != null) i--;
    }
    return [out, code];
  }
  async function sed(io, args) {
    // -i takes its ending only without a space: -i.bak
    const i = args.findIndex((a) => /^-[nEr]*i/.test(a)), ending = i < 0 ? null : args[i].replace(/^-[nEr]*i/, '');
    if (i >= 0) args.splice(i, 1, ...(args[i].match(/^-([nEr]*)/)[1] ? [`-${args[i].match(/^-([nEr]*)/)[1]}`] : []));
    const [o, rest] = io.opts('nEre:s', { quiet: 'n', silent: 'n', 'regexp-extended': 'E', expression: 'e' });
    if (o.e == null && !rest.length) throw new Usage("Usage: sed [OPTION]... {script-only-if-no-other-script} [input-file]...\n");
    const script = o.e == null ? rest.shift() : o.all.filter(([k]) => k === 'e').map(([, v]) => v).join('\n'), list = says(io, () => sedScript(script, o.E || o.r));
    if (ending != null) {
      if (!rest.length) throw new Usage('sed: no input files\n');
      for (const f of rest) {
        let text; try { if (get(f).type === 'd') { io.err(`couldn't edit ${f}: not a regular file`); io.code = 4; continue; } text = read(f); } catch (e) { io.err(`can't read ${f}: ${e.message}`); io.code = 2; continue; }
        const w = walk(f), [out] = sedRun(list, text, o.n);
        if (!can(w.dir, 3)) { io.err(`couldn't open temporary file ${joined(f.includes('/') ? f.replace(/[^/]*$/, '') : './', 'sedpractice')}: ${SAY.EACCES}`); io.code = 4; continue; }
        if (ending) put(w.dir, ending.includes('*') ? ending.replace(/\*/g, w.name) : w.name + ending, { ...w.node, ino: inodes++, links: 1, mine: true });
        fill(w.node, { data: out });
      }
      return io.code;
    }
    let all = '';
    for await (const [, text] of io.texts(rest, (f, why) => { io.err(`can't read ${f}: ${why}`); io.code = 2; })) all += text;
    const [out, code] = sedRun(list, all, o.n);
    io.out(out);
    return code || io.code;
  }
  async function xargs(io) {
    const at = (() => { const a = []; return a; })();
    const args = io.args, o = {};
    let i = 0;
    for (; i < args.length && args[i][0] === '-'; i++) { const m = args[i].match(/^-([0rt]|[nI])(.*)$/); if (!m) throw new Usage(`xargs: invalid option -- '${args[i].replace(/^-+/, '')[0]}', or not one this practice shell knows\n`); if (/[nI]/.test(m[1])) o[m[1]] = m[2] || args[++i]; else o[m[1]] = true; }
    at.push(...args.slice(i));
    const text = await io.stdin(), list = o['0'] ? text.split('\0').filter(Boolean) : o.I ? split(text).map((l) => l.replace(/^[ \t]+/, '')).filter(Boolean) : [...text.matchAll(/(?:"([^"]*)"|'([^']*)'|\\([\s\S])|([^\s"'\\]+))+/g)].map((m) => m[0].replace(/"([^"]*)"|'([^']*)'|\\([\s\S])/g, (all, a, b, c) => a ?? b ?? c));
    const cmd = at.length ? at : ['echo'], runs = o.I ? list.map((x) => cmd.map((a) => a.split(o.I).join(x))) : o.n ? Array.from({ length: Math.ceil(list.length / o.n) }, (_, k) => [...cmd, ...list.slice(k * o.n, (k + 1) * o.n)]) : [[...cmd, ...list]];
    if (!list.length && !o.I) runs.splice(0, runs.length, ...(o.r ? [] : [cmd]));
    let code = 0;
    for (const argv of runs) { if (o.t) io.fds.err.write(`${argv.join(' ')}\n`); const c = await io.run(argv, ''); if (c) code = c === 127 || c === 126 ? c : 123; }
    return code;
  }
  async function diff(io) {
    const [o, rest] = io.opts('uqr', { unified: 'u', brief: 'q', recursive: 'r' });
    if (rest.length !== 2) throw new Usage(`diff: ${rest.length < 2 ? `missing operand after ${curly(rest[0] ?? 'diff')}` : `extra operand ${curly(rest[2])}`}\ndiff: Try 'diff --help' for more information.\n`, 2);
    const two = rest.map((f) => (f === '-' ? { type: '-' } : attempt(io, ifOdd(f), () => get(f))));
    if (!two[0] || !two[1]) return 2;
    const isDir = two.map((n) => n.type === 'd');
    if (isDir[0] && isDir[1]) { // what only one of them has, and what differs
      const [a, b] = two.map((n) => new Map(inside(n)));
      let code = 0;
      for (const k of [...new Set([...a.keys(), ...b.keys()])].sort(byName)) {
        const [x, y] = [a.get(k), b.get(k)], [p, r] = rest.map((f) => joined(f, k));
        if (!x || !y) { io.line(`Only in ${rest[x ? 0 : 1]}: ${k}`); code = 1; } else if (x.type === 'd' && y.type === 'd' && !o.r) io.line(`Common subdirectories: ${p} and ${r}`); else if ((x.type === 'd') !== (y.type === 'd')) { const kind = (n) => (n.type === 'd' ? 'directory' : sizeOf(n) ? 'regular file' : 'regular empty file'); io.line(`File ${p} is a ${kind(x)} while file ${r} is a ${kind(y)}`); code = 1; } else {
          const { out } = io.fds, to = pipe(), flags = ['u', 'q', 'r'].filter((f) => o[f]).map((f) => `-${f}`), c = await call('diff', diff, [...flags, p, r], { ...io.fds, out: Object.assign(to, { tty: out.tty }) });
          if (c && x.type !== 'd' && !o.q) io.line(`diff ${[...flags, p, r].join(' ')}`);
          io.out(to.text);
          code = Math.max(code, c);
        }
      }
      return code;
    }
    if (isDir[0]) rest[0] = joined(rest[0], base(rest[1])); if (isDir[1]) rest[1] = joined(rest[1], base(rest[0]));
    const both = [];
    for (const f of rest) { try { both.push(f === '-' ? await io.stdin() : read(f)); } catch (e) { io.err(`${ifOdd(f)}: ${e.message}`); } }
    if (both.length < 2) return 2;
    if (both[0] === both[1]) return 0;
    if (o.q) { io.line(`Files ${rest[0]} and ${rest[1]} differ`); return 1; }
    const [a, b] = both.map(split), L = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const hunks = [];
    for (let i = 0, j = 0; i < a.length || j < b.length;) {
      if (i < a.length && j < b.length && a[i] === b[j]) { i++; j++; continue; }
      const h = [i, i, j, j];
      while ((i < a.length || j < b.length) && !(i < a.length && j < b.length && a[i] === b[j])) if (j >= b.length || (i < a.length && L[i + 1][j] >= L[i][j + 1])) h[1] = ++i; else h[3] = ++j;
      hunks.push(h);
    }
    const span = (x, y) => (y - x > 1 ? `${x + 1},${y}` : String(y > x ? x + 1 : x)), tone = (c, s) => (io.tty ? `\x1b[${c}m${s}\x1b[0m` : s);
    if (!o.u) { for (const [i, i2, j, j2] of hunks) { io.line(`${span(i, i2)}${i === i2 ? 'a' : j === j2 ? 'd' : 'c'}${span(j, j2)}`); a.slice(i, i2).forEach((l) => io.line(`< ${l}`)); if (i !== i2 && j !== j2) io.line('---'); b.slice(j, j2).forEach((l) => io.line(`> ${l}`)); } return 1; }
    const stamp = (f) => { let n; try { n = get(f); } catch { return clock(); } return n.at; }, day = (t) => { const d = new Date(t), z = -d.getTimezoneOffset(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}.${String(d.getMilliseconds()).padStart(3, '0')}000000 ${z < 0 ? '-' : '+'}${p2(Math.floor(Math.abs(z) / 60))}${p2(Math.abs(z) % 60)}`; };
    io.line(`--- ${rest[0]}\t${day(stamp(rest[0]))}\n+++ ${rest[1]}\t${day(stamp(rest[1]))}`);
    const groups = [];
    for (const h of hunks) { const g = groups[groups.length - 1]; if (g && h[0] - g[g.length - 1][1] <= 6) g.push(h); else groups.push([h]); }
    for (const g of groups) {
      const i0 = Math.max(0, g[0][0] - 3), j0 = Math.max(0, g[0][2] - 3), l = g[g.length - 1], i9 = Math.min(a.length, l[1] + 3), j9 = Math.min(b.length, l[3] + 3), part = (x, y) => (y - x === 1 ? String(x + 1) : `${y > x ? x + 1 : x},${y - x}`);
      io.line(tone('36', `@@ -${part(i0, i9)} +${part(j0, j9)} @@`));
      let i = i0;
      for (const [x, x2, y, y2] of g) { for (; i < x; i++) io.line(` ${a[i]}`); a.slice(x, x2).forEach((s) => io.line(tone('31', `-${s}`))); b.slice(y, y2).forEach((s) => io.line(tone('32', `+${s}`))); i = x2; }
      for (; i < i9; i++) io.line(` ${a[i]}`);
    }
    return 1;
  }

  /* ------------------------------------------------------------------
     awk. The program becomes functions: each gives a value, and what can
     be given one has .set. A field that looks like a number counts as one
     ------------------------------------------------------------------ */
  class Seen { constructor(s) { this.s = s; } toString() { return this.s; } }
  function awkProgram(src) {
    const no = (at) => { throw new Usage(`awk: cmd. line:1: ${src}\nawk: cmd. line:1: ${' '.repeat(Math.max(0, at))}^ ${at >= src.length ? 'unexpected newline or end of string' : 'syntax error'}\n`); };
    const t = [], looks = (s) => /^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(s);
    for (let i = 0; i < src.length;) {
      const s = src.slice(i), last = t[t.length - 1], value = last && (/^(num|str|re|name)$/.test(last.k) || /^([)\]]|\+\+|--)$/.test(last.v));
      let m = s.match(/^(?:[ \t\r]+|\\\n|#[^\n]*)/);
      if (m) { i += m[0].length; continue; }
      if ((m = s.match(/^"((?:[^"\\\n]|\\[\s\S])*)"/))) t.push({ k: 'str', v: escapes(m[1].replace(/\\(["/])/g, '$1')), i });
      else if (!value && (m = s.match(/^\/((?:[^/\\\n[]|\\.|\[\^?\]?[^\]\n]*\])*)\//))) t.push({ k: 're', v: m[1], i });
      else if ((m = s.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/))) t.push({ k: 'num', v: +m[0], i });
      else if ((m = s.match(/^[A-Za-z_]\w*/))) t.push({ k: /^(if|else|while|for|do|in|print|printf|next|exit|delete|break|continue|BEGIN|END|getline|function|return)$/.test(m[0]) ? 'word' : 'name', v: m[0], call: s[m[0].length] === '(', i });
      else if ((m = s.match(/^(?:&&|\|\||\+\+|--|[-+*/%^<>=!]=|!~|>>|[-+*/%^<>=!~?:$,;(){}[\]|\n])/))) t.push({ k: 'op', v: m[0], i });
      else no(i);
      i += m[0].length;
    }
    const E = { vars: new Map(Object.entries({ FS: ' ', OFS: ' ', ORS: '\n', NR: 0, FNR: 0, NF: 0, SUBSEP: '\x1c', FILENAME: '' })), rec: '', f: [], out: '', files: new Map() }, V = E.vars;
    const str = (v) => (v == null ? '' : typeof v === 'number' ? (Number.isInteger(v) ? String(v) : general(Math.abs(v), 6).replace(/^/, v < 0 ? '-' : '')) : String(v)), num = (v) => (typeof v === 'number' ? v : parseFloat(v == null ? 0 : String(v)) || 0);
    const truth = (v) => (v == null ? false : typeof v === 'number' ? v !== 0 : v instanceof Seen && looks(v.s) ? num(v) !== 0 : String(v) !== ''), digits = (v) => v == null || typeof v === 'number' || (v instanceof Seen && looks(v.s));
    const compare = (a, b) => { if (digits(a) && digits(b)) return num(a) - num(b); const x = str(a), y = str(b); return x < y ? -1 : x > y ? 1 : 0; };
    const cutUp = (s, fs) => (fs === ' ' ? s.trim() ? s.trim().split(/\s+/) : [] : s === '' ? [] : s.split(typeof fs === 'string' ? (fs.length === 1 && fs !== ' ' ? (fs === '|' || fs !== '\\' ? fs : fs) : pattern(fs, 'awk')) : fs));
    E.take = (s) => { E.rec = s; E.f = cutUp(s, str(V.get('FS'))); V.set('NF', E.f.length); };
    const rebuild = () => { E.rec = E.f.map((x) => x ?? '').join(str(V.get('OFS'))); };
    let i = 0;
    const is = (v) => t[i] && (t[i].k === 'op' || t[i].k === 'word') && t[i].v === v, eat = (v) => is(v) && !!(++i), oops = () => no(t[i]?.i ?? src.length), want = (v) => { if (!eat(v)) oops(); }, lines = () => { while (is('\n')) i++; }, ends = () => { while (is('\n') || is(';')) i++; };
    const get1 = (name) => { const f = () => V.get(name); f.set = (v) => { V.set(name, v); if (name === 'NF') { E.f.length = num(v); rebuild(); } return v; }; f.name1 = name; return f; };
    const array = (name) => { let a = V.get(name); if (!(a instanceof Map)) V.set(name, a = new Map()); return a; };
    const re = (f) => (f.re ? () => f.re : () => pattern(str(f()), 'awk'));
    const list = (end, how) => { const out = []; if (is(end)) return out; do { lines(); out.push(expr(how)); lines(); } while (eat(',')); return out; };
    const FN = {
      length: (a) => (a[0]?.name1 && V.get(a[0].name1) instanceof Map ? V.get(a[0].name1).size : [...str(a[0] ? a[0]() : E.rec)].length), substr: (a) => { const s = str(a[0]()), from = Math.max(1, Math.trunc(num(a[1]()))) - 1, n = a[2] ? Math.trunc(num(a[2]())) : Infinity; return s.slice(from, Math.max(from, from + n)); }, index: (a) => str(a[0]()).indexOf(str(a[1]())) + 1,
      split: (a) => { const into = array(a[1].name1), parts = cutUp(str(a[0]()), a[2] ? (a[2].re ? a[2].re : str(a[2]())) : str(V.get('FS'))); into.clear(); parts.forEach((p, k) => into.set(String(k + 1), new Seen(p))); return parts.length; },
      sub: (a, g) => { const at = a[2] || field(() => 0), r = re(a[0])(); let n = 0; const s = str(at()).replace(new RegExp(r.source, g ? 'g' : ''), (m) => { n++; return str(a[1]()).replace(/\\\\&|\\&|&/g, (x) => (x === '&' ? m : '&')); }); if (n) at.set(s); return n; }, gsub: (a) => FN.sub(a, true),
      match: (a) => { const m = re(a[1])().exec(str(a[0]())); V.set('RSTART', m ? m.index + 1 : 0); V.set('RLENGTH', m ? m[0].length : -1); return m ? m.index + 1 : 0; }, toupper: (a) => str(a[0]()).toUpperCase(), tolower: (a) => str(a[0]()).toLowerCase(), int: (a) => Math.trunc(num(a[0]())), sprintf: (a) => format(str(a[0]()), a.slice(1).map((x) => { const v = x(); return typeof v === 'number' ? v : str(v); })),
      sqrt: (a) => Math.sqrt(num(a[0]())), exp: (a) => Math.exp(num(a[0]())), log: (a) => Math.log(num(a[0]())), sin: (a) => Math.sin(num(a[0]())), cos: (a) => Math.cos(num(a[0]())), rand: () => Math.random(), srand: () => 0,
    };
    const field = (at) => { const f = () => { const n = num(at()); return n ? (E.f[n - 1] == null ? undefined : new Seen(E.f[n - 1])) : new Seen(E.rec); }; f.set = (v) => { const n = num(at()); if (!n) E.take(str(v)); else { while (E.f.length < n) E.f.push(''); E.f[n - 1] = str(v); V.set('NF', E.f.length); rebuild(); } return v; }; return f; };
    function prim() {
      const k = t[i];
      if (!k) oops();
      i++;
      if (k.k === 'num' || k.k === 'str') return () => k.v;
      if (k.k === 're') { const r = pattern(k.v, 'awk'), f = () => +r.test(E.rec); f.re = r; return f; }
      if (k.v === '(') { const l = list(')', {}); want(')'); if (l.length === 1) return () => l[0](); if (is('in')) { i++; const a = t[i++].v; return () => +array(a).has(l.map((x) => str(x())).join('\x1c')); } const f = () => l[0](); f.group = l; return f; }
      if (k.v === '$') { const a = is('++') || is('--') ? unary() : prim(); return field(a); }
      if (k.v === '-') { const a = unary(); return () => -num(a()); } if (k.v === '+') { const a = unary(); return () => num(a()); } if (k.v === '!') { const a = unary(); return () => +!truth(a()); }
      if (k.v === '++' || k.v === '--') { const a = prim(), by = k.v === '++' ? 1 : -1; if (!a.set) oops(); return () => a.set(num(a()) + by); }
      if (k.k !== 'name') { i--; oops(); }
      if (Object.hasOwn(FN, k.v)) { let a = []; if (eat('(')) { a = list(')', {}); want(')'); } else if (k.v !== 'length') oops(); return () => FN[k.v](a); }
      if (is('[')) { i++; const l = list(']', {}); want(']'); const at = () => l.map((x) => str(x())).join('\x1c'), f = () => { const a = array(k.v), key = at(); if (!a.has(key)) a.set(key, undefined); return a.get(key); }; f.set = (v) => { array(k.v).set(at(), v); return v; }; f.drop = () => array(k.v).delete(at()); return f; }
      if (k.call) no(k.i);
      return get1(k.v);
    }
    const post = () => { const a = prim(); if (a.set && (is('++') || is('--'))) { const by = t[i++].v === '++' ? 1 : -1; return () => { const v = num(a()); a.set(v + by); return v; }; } return a; };
    const power = () => { const a = post(); if (eat('^')) { const b = unary(); return () => num(a()) ** num(b()); } return a; };
    const unary = () => { if (is('-') || is('+') || is('!')) { const op = t[i++].v, a = unary(); return op === '-' ? () => -num(a()) : op === '+' ? () => num(a()) : () => +!truth(a()); } return power(); };
    const chain = (next, ops) => () => { let a = next(); while (t[i] && t[i].k === 'op' && ops[t[i].v]) { const fn = ops[t[i++].v], x = a, y = next(); a = () => fn(num(x()), num(y())); } return a; };
    const times = chain(unary, { '*': (x, y) => x * y, '/': (x, y) => { if (!y) throw new Usage('awk: cmd. line:1: fatal: division by zero attempted\n', 2); return x / y; }, '%': (x, y) => x % y }), plus = chain(times, { '+': (x, y) => x + y, '-': (x, y) => x - y });
    const joins = () => { let a = plus(); while (t[i] && (/^(num|str|re|name)$/.test(t[i].k) || (t[i].k === 'op' && /^([$(!]|\+\+|--)$/.test(t[i].v)))) { const x = a, y = plus(); a = () => str(x()) + str(y()); } return a; };
    const order = (how) => { const a = joins(), op = t[i]?.k === 'op' && t[i].v; if (/^([<>]=?|[=!]=)$/.test(op || '') && !(op === '>' && how.print)) { i++; const b = joins(); return () => { const c = compare(a(), b()); return +{ '<': c < 0, '<=': c <= 0, '>': c > 0, '>=': c >= 0, '==': c === 0, '!=': c !== 0 }[op]; }; } return a; };
    const fits = (how) => { let a = order(how); while (is('~') || is('!~')) { const not = t[i++].v === '!~', x = a, r = re(order(how)); a = () => +(r().test(str(x())) !== not); } return a; };
    const isIn = (how) => { let a = fits(how); while (is('in') && !how.loop) { i++; const x = a, name = t[i++].v; a = () => +array(name).has(str(x())); } return a; };
    const and = (how) => { let a = isIn(how); while (eat('&&')) { lines(); const x = a, y = isIn(how); a = () => +(truth(x()) && truth(y())); } return a; }, or = (how) => { let a = and(how); while (eat('||')) { lines(); const x = a, y = and(how); a = () => +(truth(x()) || truth(y())); } return a; };
    function expr(how = {}) {
      const a = or(how), op = t[i]?.k === 'op' && t[i].v;
      if (eat('?')) { const x = expr(how); want(':'); const y = expr(how); return () => (truth(a()) ? x() : y()); }
      if (a.set && /^([-+*/%^]?=)$/.test(op || '')) { i++; const b = expr(how), fn = { '+': (x, y) => x + y, '-': (x, y) => x - y, '*': (x, y) => x * y, '/': (x, y) => x / y, '%': (x, y) => x % y, '^': (x, y) => x ** y }[op[0]]; return op === '=' ? () => a.set(b()) : () => { const y = num(b()); return a.set(fn(num(a()), y)); }; }
      return a;
    }
    // a statement gives back what stops the ones after it: next, exit, break or continue
    const block = () => { if (!eat('{')) { lines(); return statement(); } const l = []; for (ends(); !is('}'); ends()) { if (i >= t.length) oops(); l.push(statement()); } i++; return () => { for (const s of l) { const stop = s(); if (stop) return stop; } return undefined; }; };
    const loop = (test, body, step) => () => { let n = 0; while (!test || truth(test())) { const s = body(); if (s === 'break') break; if (s === 'next' || s === 'exit') return s; step?.(); if (++n > 1e6) throw new Usage('awk: that went round a million times, so this practice shell stopped it\n', 2); } return undefined; };
    function statement() {
      if (is('{')) return block();
      if (eat('if')) { want('('); const a = expr(); want(')'); const yes = block(), at = i; ends(); if (eat('else')) { const other = block(); return () => (truth(a()) ? yes() : other()); } i = at; return () => (truth(a()) ? yes() : undefined); }
      if (eat('while')) { want('('); const a = expr(); want(')'); return loop(a, block()); }
      if (eat('do')) { const b = block(); ends(); want('while'); want('('); const a = expr(); want(')'); const again = loop(a, b); return () => { const s = b(); return s === 'break' ? undefined : s && s !== 'continue' ? s : again(); }; }
      if (eat('for')) {
        want('(');
        if (t[i + 1]?.v === 'in' && t[i + 3]?.v === ')') { const v = get1(t[i].v), name = t[i + 2].v; i += 4; const b = block(); return () => { const keys = [...array(name).keys()]; keys.sort((x, y) => (looks(x) && looks(y) ? x - y : 0)); for (const k of keys) { v.set(new Seen(k)); const s = b(); if (s === 'break') break; if (s === 'next' || s === 'exit') return s; } return undefined; }; }
        const a = is(';') ? null : expr(); want(';'); const test1 = is(';') ? null : expr(); want(';'); const step = is(')') ? null : expr(); want(')');
        const run = loop(test1, block(), step); return () => { a?.(); return run(); };
      }
      const k = t[i];
      if (eat('print') || eat('printf')) {
        const l = is('\n') || is(';') || is('}') || is('>') || is('>>') || i >= t.length ? [] : list('\0', { print: true }), args = l.length === 1 && l[0].group ? l[0].group : l;
        let to = null, add = false;
        if (is('>') || is('>>')) { add = t[i++].v === '>>'; to = joins(); }
        return () => {
          const s = k.v === 'print' ? (args.length ? args.map((a) => str(a())).join(str(V.get('OFS'))) : E.rec) + str(V.get('ORS')) : format(str(args[0]()), args.slice(1).map((a) => { const v = a(); return typeof v === 'number' ? v : str(v); }));
          if (!to) { E.out += s; return; }
          const f = str(to());
          if (!E.files.has(f)) E.files.set(f, open(f, add));
          E.files.get(f).data += s;
        };
      }
      if (eat('next')) return () => 'next'; if (eat('break')) return () => 'break'; if (eat('continue')) return () => 'continue';
      if (eat('exit')) { const a = is('\n') || is(';') || is('}') || i >= t.length ? null : expr(); return () => { if (a) E.code = num(a()); return 'exit'; }; }
      if (eat('delete')) { const name = t[i].v, a = t[i + 1]?.v === '[' ? prim() : (i++, null); return () => { if (a) a.drop(); else array(name).clear(); }; }
      if (is('getline') || is('function') || is('return')) throw new Usage(`awk: ${t[i].v} is not in this practice shell\n`, 2);
      const a = expr();
      return () => { a(); };
    }
    const rules = [];
    for (ends(); i < t.length; ends()) {
      if (eat('BEGIN')) { rules.push({ at: 'BEGIN', run: block() }); continue; }
      if (eat('END')) { rules.push({ at: 'END', run: block() }); continue; }
      const a = is('{') ? null : expr(), b = a && eat(',') ? (lines(), expr()) : null;
      rules.push({ a, b, run: is('{') ? block() : () => { E.out += E.rec + str(V.get('ORS')); } });
    }
    E.each = (at) => { for (const r of rules) if (r.at === at) { const s = r.run(); if (s === 'exit') return s; } return undefined; };
    E.line = () => { for (const r of rules) { if (r.at) continue; let yes = !r.a || truth(r.a()); if (r.b) { yes = r.on || yes; if (yes) r.on = !truth(r.b()); } if (!yes) continue; const s = r.run(); if (s === 'next') break; if (s === 'exit') return s; } return undefined; };
    E.reads = rules.some((r) => r.at !== 'BEGIN');
    return E;
  }
  async function awk(io) {
    const args = io.args, sets = [];
    let fs = null, i = 0;
    for (; i < args.length && /^-./.test(args[i]); i++) {
      if (args[i] === '--') { i++; break; }
      const m = args[i].match(/^-([Fvf])([\s\S]*)$/);
      if (args[i] === '--help') throw new Usage(manual('awk'), 0);
      if (!m) throw new Usage(`awk: unknown option \`${args[i]}', or not one this practice shell knows\n`, 2);
      const v = m[2] || args[++i];
      if (m[1] === 'F') fs = escapes(v ?? ' '); else if (m[1] === 'v') sets.push(v ?? ''); else throw new Usage('awk: this practice shell takes the program itself, not -f and a file\n', 2);
    }
    if (args[i] == null) throw new Usage("Usage: awk [-F fs] [-v var=value] 'program' [file ...]\n");
    const E = says({ name: 'awk' }, () => awkProgram(args[i])), files = args.slice(i + 1);
    if (fs != null) E.vars.set('FS', fs === 't' ? '\t' : fs);
    for (const s of sets) { const at = s.indexOf('='); if (at > 0) E.vars.set(s.slice(0, at), new Seen(escapes(s.slice(at + 1)))); }
    const flush = () => { io.out(E.out); E.out = ''; };
    let stop = E.each('BEGIN');
    if (!stop && E.reads) {
      for await (const [f, text] of io.texts(files, (f, why) => { flush(); if (why !== SAY.EISDIR) throw new Usage(`awk: fatal: cannot open file \`${f}' for reading: ${why}\n`, 2); io.fds.err.write(`awk: warning: command line argument \`${f}' is a directory: skipped\n`); })) {
        E.vars.set('FILENAME', f === '-' ? '' : f); E.vars.set('FNR', 0);
        for (const l of split(text)) { E.vars.set('NR', +E.vars.get('NR') + 1); E.vars.set('FNR', +E.vars.get('FNR') + 1); E.take(l); if ((stop = E.line())) break; }
        if (stop) break;
      }
      E.each('END');
    }
    flush();
    return E.code ?? io.code;
  }

  /* ------------------------------------------------------------------
     The rest
     ------------------------------------------------------------------ */
  function date(io) {
    const f = io.args.find((a) => a[0] === '+'), odd = io.args.find((a) => a[0] !== '+');
    if (odd) throw new Usage(`date: ${odd}: this practice shell only knows date and date +FORMAT\n`);
    const d = new Date(clock()), z = -d.getTimezoneOffset(), day = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / DAY), LONG = (o) => d.toLocaleDateString('en-GB', o);
    const zone = () => (new Intl.DateTimeFormat('en-GB', { timeZoneName: 'short' }).formatToParts(d).find((p) => p.type === 'timeZoneName') || {}).value || 'UTC';
    const say = (text) => text.replace(/%(-?)([a-zA-Z%])/g, (all, bare, c) => { const v = { Y: () => String(d.getFullYear()), y: () => String(d.getFullYear()).slice(2), m: () => p2(d.getMonth() + 1), d: () => p2(d.getDate()), e: () => String(d.getDate()).padStart(2), H: () => p2(d.getHours()), I: () => p2(d.getHours() % 12 || 12), M: () => p2(d.getMinutes()), S: () => p2(d.getSeconds()), N: () => String(d.getMilliseconds()).padStart(3, '0') + '000000', p: () => (d.getHours() < 12 ? 'AM' : 'PM'), a: () => WEEK[d.getDay()], A: () => LONG({ weekday: 'long' }), b: () => MONTHS[d.getMonth()], h: () => MONTHS[d.getMonth()], B: () => LONG({ month: 'long' }), j: () => String(day).padStart(3, '0'), u: () => String(d.getDay() || 7), w: () => String(d.getDay()), s: () => String(Math.floor(d / 1000)), F: () => say('%Y-%m-%d'), T: () => say('%H:%M:%S'), R: () => say('%H:%M'), D: () => say('%m/%d/%y'), c: () => say('%a %b %e %T %Y'), x: () => say('%m/%d/%y'), X: () => say('%T'), Z: zone, z: () => `${z < 0 ? '-' : '+'}${p2(Math.floor(Math.abs(z) / 60))}${p2(Math.abs(z) % 60)}`, n: () => '\n', t: () => '\t', '%': () => '%' }[c]?.() ?? all; return bare ? v.replace(/^[0 ]+(?=.)/, '') : v; });
    io.line(say(f ? f.slice(1) : '%a %b %e %T %Z %Y'));
  }
  function uname(io) {
    const [o] = io.opts('asnrvmpio', { all: 'a', 'kernel-name': 's', nodename: 'n', 'kernel-release': 'r', 'kernel-version': 'v', machine: 'm', 'operating-system': 'o' }), all = [['s', 'Linux'], ['n', HOST], ['r', KERNEL], ['v', '#1 SMP PREEMPT_DYNAMIC'], ['m', 'x86_64'], ['o', 'GNU/Linux']];
    io.line(all.filter(([k]) => o.a || o[k] || (!Object.keys(o).length && k === 's')).map(([, v]) => v).join(' '));
  }
  function id(io) {
    const [o, [name]] = io.opts('ugnG', { user: 'u', group: 'g', name: 'n', groups: 'G' }), uid = name == null ? sh.uid : idOf('passwd', name);
    if (Number.isNaN(uid)) throw new Usage(`id: ${curly(name)}: no such user\n`);
    const all = groupsOf(uid), say = (n, f) => (o.n ? f(n) : n);
    io.line(o.u ? say(uid, owner) : o.g ? say(all[0], group) : o.G ? all.map((g) => say(g, group)).join(' ') : `uid=${uid}(${owner(uid)}) gid=${all[0]}(${group(all[0])}) groups=${all.map((g) => `${g}(${group(g)})`).join(',')}`);
  }
  async function sudo(io) {
    let args = [...io.args], as = 0, login = false;
    for (; /^-/.test(args[0] || ''); args.shift()) { if (args[0] === '-u') { as = idOf('passwd', args[1] || ''); if (Number.isNaN(as)) throw new Usage(`sudo: unknown user ${args[1]}\nsudo: error initializing audit plugin sudoers_audit\n`); args.shift(); } else if (/^-[is]$/.test(args[0])) login = true; else throw new Usage(`sudo: ${args[0]}: not one this practice shell knows\n`); }
    if (!login && !args.length) throw new Usage('usage: sudo [-u user] command [arg ...]\nusage: sudo -i\n');
    if (sh.uid && !groupsOf(sh.uid).includes(998)) throw new Usage(`${owner(sh.uid)} is not in the sudoers file.\n`);
    const was = sh.uid, { umask } = sh, home = homeOf(owner(as)) || '/', me1 = ['USER', 'LOGNAME', 'HOME'].map((k) => [k, sh.vars.get(k)]);
    if (login && !args.length) { sh.stack.push({ uid: was, cwd: sh.cwd, old: sh.old, vars: new Map(sh.vars) }); sh.uid = as; sh.vars.set('USER', owner(as)); sh.vars.set('LOGNAME', owner(as)); sh.vars.set('HOME', home); if (io.args.includes('-i')) { sh.cwd = home; setVar('PWD', home); } return 0; }
    sh.uid = as;
    sh.vars.set('USER', owner(as)); sh.vars.set('LOGNAME', owner(as)); sh.vars.set('HOME', home);
    sh.umask = 0o022;
    try {
      if (args[0].includes('/') || lookUp(args[0]) || LATE.has(args[0])) return await start(args, io.fds, true);
      io.err(`${args[0]}: command not found`);
      return 1;
    } finally { sh.uid = was; sh.umask = umask; me1.forEach(([k, v]) => sh.vars.set(k, v)); }
  }
  const env = () => [...sh.vars].filter(([k]) => exported.has(k)).map(([k, v]) => `${k}=${v}\n`).join('');
  let index = [];
  const updatedb = () => { index = []; const go = (n, path) => { if (n.type === 'd') n.kids.forEach((x, k) => { const p = `${path}/${k}`; if (!/^\/(tmp|proc|sys|dev|run)$/.test(p)) { index.push(p); go(x, p); } }); }; go(disk, ''); };
  function locate(io) {
    const [o, rest] = io.opts('ic', { 'ignore-case': 'i', count: 'c' });
    if (!rest.length) throw new Usage('locate: no pattern to search for specified\n');
    const hits = index.filter((p) => rest.some((r) => { const [a, b] = o.i ? [p.toLowerCase(), r.toLowerCase()] : [p, r]; return /[*?[]/.test(b) ? globRe(b).test(a) : a.includes(b); })).filter((p) => { try { walk(p.replace(/\/[^/]*$/, '') || '/'); return can(get(p.replace(/\/[^/]*$/, '') || '/'), 4); } catch { return false; } });
    if (o.c) io.line(hits.length); else hits.forEach((h) => io.line(h));
    return hits.length ? 0 : 1;
  }
  const wait = (ms) => new Promise((done, stop) => { const t = setTimeout(done, ms); sh.stop = () => { clearTimeout(t); stop(new Stop()); }; });
  const absolute = (path) => { const w = walk(path); return `/${[...w.way.map((x) => x[0]), ...(w.node ? [] : [w.name])].join('/')}`; };

  // name: [what it does, one line of the manual, how it is called, its options, left out of help]
  const PROGRAMS = {
    awk: [awk, 'pattern scanning and processing language', "[-F fs] [-v var=value] 'program' [file ...]", 'F:what separates the fields|v:give a variable a value before it starts'],
    basename: [(io) => { io.need(io.args); io.line(base(io.args[0]).replace(new RegExp(`(?!^)${(io.args[1] || '').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}$`), '')); }, 'strip directory and suffix from filenames', 'NAME [SUFFIX]'],
    cat: [cat, 'concatenate files and print on the standard output', '[OPTION]... [FILE]...', 'n:number all output lines|b:number nonempty output lines|E:display $ at end of each line'],
    chgrp: [chown, 'change group ownership', '[OPTION]... GROUP FILE...', 'R:operate on files and directories recursively'],
    chmod: [chmod, 'change file mode bits', '[OPTION]... MODE[,MODE]... FILE...', 'R:change files and directories recursively|v:output a diagnostic for every file processed'],
    chown: [chown, 'change file owner and group', '[OPTION]... [OWNER][:[GROUP]] FILE...', 'R:operate on files and directories recursively'],
    clear: [(io) => { host.clear?.(); if (!host.clear) io.out(''); }, 'clear the terminal screen', ''],
    cp: [cp, 'copy files and directories', '[OPTION]... SOURCE... DEST', 'r:copy directories recursively|i:prompt before overwrite|v:explain what is being done|p:preserve mode, ownership and timestamps|a:the same as -r and -p together, and it keeps symlinks|n:do not overwrite an existing file|b:move a file that would be overwritten aside, to its name and ~, or with --backup=numbered to its name and .~1~'],
    cut: [cut, 'remove sections from each line of files', 'OPTION... [FILE]...', 'd:use this instead of TAB for the field delimiter|f:select only these fields|c:select only these characters|s:do not print lines not containing delimiters'],
    date: [date, 'print or set the system date and time', '[+FORMAT]'],
    df: [df, 'report file system space usage', '[OPTION]...', 'h:print sizes in powers of 1024 (e.g., 1023M)'],
    diff: [diff, 'compare files line by line', '[OPTION]... FILES', 'u:output 3 lines of unified context|q:report only when files differ'],
    dirname: [(io) => { io.need(io.args); io.args.forEach((a) => { const p = a.replace(/(.)\/+$/, '$1'), i = p.lastIndexOf('/'); io.line(i < 0 ? '.' : p.slice(0, i).replace(/(.)\/+$/, '$1') || '/'); }); }, 'strip last component from file name', 'NAME...'],
    du: [du, 'estimate file space usage', '[OPTION]... [FILE]...', 'h:print sizes in human readable format (e.g., 1K 234M 2G)|s:display only a total for each argument|a:write counts for all files, not just directories|c:produce a grand total|d:print the total for a directory only if it is N or fewer levels below: --max-depth=N does the same'],
    echo: [(io, a) => BUILTINS.echo(io, a), 'display a line of text', '[-ne] [STRING]...', 'n:do not output the trailing newline|e:enable interpretation of backslash escapes'],
    egrep: [grep, 'grep -E, by its old name', 'PATTERNS [FILE]...', '', true],
    env: [async (io) => { const args = [...io.args], was = new Map(sh.vars); for (; /^\w+=/.test(args[0] || ''); args.shift()) setVar(args[0].split('=')[0], args[0].slice(args[0].indexOf('=') + 1), true); try { if (args.length) return await io.run(args); io.out(env()); } finally { sh.vars.clear(); was.forEach((v, k) => sh.vars.set(k, v)); } return 0; }, 'run a program in a modified environment', '[NAME=VALUE]... [COMMAND [ARG]...]'],
    false: [() => 1, 'do nothing, unsuccessfully', ''],
    fgrep: [grep, 'grep -F, by its old name', 'PATTERNS [FILE]...', '', true],
    file: [(io) => { const [o, rest] = io.opts('bL', { brief: 'b' }); io.need(rest, 1, 'which file?'); const w = Math.max(...rest.map((f) => f.length)); for (const f of rest) { let k; try { const n = get(f, !!o.L); k = kindOf(n); if (n.type === 'l') try { get(f); } catch { k = `broken ${k}`; } } catch (e) { k = `cannot open \`${f}' (${e.message})`; } io.line(o.b ? k : `${`${f}:`.padEnd(w + 1)} ${k}`); } }, 'determine file type', '[OPTION]... FILE...', 'b:do not prepend filenames to output lines|L:follow symlinks'],
    find: [find, 'search for files in a directory hierarchy', '[starting-point...] [expression]', 'name:the name fits this pattern, in quotes: -name "*.txt"|iname:the same, but capitals don\'t matter|type:f for files, d for directories, l for symlinks|size:+10M is larger than that, -1k smaller|mtime:-7 is changed in the last 7 days|empty:an empty file or directory|maxdepth:go down this far at most|exec:run a command on each: -exec grep -l main {} \\;|delete:delete what it finds. Look first'],
    grep: [grep, 'print lines that match patterns', '[OPTION]... PATTERNS [FILE]...', 'i:ignore case distinctions|v:select non-matching lines|c:print a count of matching lines|n:prefix each line with its line number|w:select only whole words|o:print only the matching part|r:read all files under each directory, recursively|l:print only the names of files that match|E:patterns are extended regular expressions|F:patterns are plain strings'],
    groups: [(io, [name]) => { io.line((name ? `${name} : ` : '') + groupsOf(name ? idOf('passwd', name) : sh.uid).map(group).join(' ')); }, 'print the groups a user is in', '[USERNAME]...'],
    gunzip: [gzip, 'expand files', '[OPTION]... FILE...', 'k:keep the compressed file'],
    gzip: [gzip, 'compress or expand files', '[OPTION]... FILE...', 'd:decompress|k:keep the original|c:write on standard output, keep original files unchanged'],
    head: [headTail, 'output the first part of files', '[OPTION]... [FILE]...', 'n:print the first N lines instead of the first 10|c:print the first N bytes of each file'],
    hostname: [(io) => io.line(HOST), "show or set the system's host name", ''],
    id: [id, 'print real and effective user and group IDs', '[OPTION]... [USER]', 'u:print only the user ID|g:print only the primary group ID|G:print all group IDs|n:print a name instead of a number'],
    less: [cat, 'display the contents of a file in a terminal', '[FILE]...'],
    ln: [ln, 'make links between files', '[OPTION]... TARGET LINK_NAME', 's:make symbolic links instead of hard links|f:remove existing destination files|v:print name of each linked file'],
    locate: [locate, 'find files by name, from an index', '[OPTION]... PATTERN...', 'i:ignore case distinctions|c:only print how many there are'],
    ls: [ls, 'list directory contents', '[OPTION]... [FILE]...', 'a:do not ignore entries starting with .|A:the same, without . and ..|l:use a long listing format|h:with -l, print sizes like 1K 234M 2G: human-readable|t:sort by time, newest first|S:sort by file size, largest first|r:reverse order while sorting|R:list subdirectories recursively|d:list directories themselves, not their contents|F:append indicator (one of */@) to entries|i:print the index number of each file|1:list one file per line'],
    man: [(io, args) => {
      if (args[0] === '-k') return PROGRAMS.apropos[0](io, args.slice(1));
      const name = args.filter((a) => !/^\d$/.test(a))[0];
      if (!name) { io.line('What manual page do you want?\nFor example, try \'man man\'.'); return 1; }
      if (!PROGRAMS[name] && !BUILTINS[name]) { io.fds.err.write(`No manual entry for ${name}\n`); return 16; }
      io.out(manual(name, true));
      return 0;
    }, 'an interface to the system reference manuals', '[-k] [section] page', 'k:search the short descriptions, as apropos does'],
    mkdir: [mkdir, 'make directories', '[OPTION]... DIRECTORY...', 'p:no error if existing, make parent directories as needed|v:print a message for each created directory|m:set file mode (as in chmod)'],
    more: [cat, 'display the contents of a file in a terminal', '[FILE]...', '', true],
    mv: [mv, 'move (rename) files', '[OPTION]... SOURCE... DEST', 'i:prompt before overwrite|n:do not overwrite an existing file|v:explain what is being done|b:move a file that would be overwritten aside, to its name and ~'],
    nl: [async (io) => { const [o, rest] = io.opts('b:', {}); let n = 0; for await (const [, text] of io.texts(rest)) for (const l of split(text)) io.line(l || o.b === 'a' ? `${String(++n).padStart(6)}\t${l}` : '       '); }, 'number lines of files', '[OPTION]... [FILE]...', 'b:a numbers the empty lines too'],
    printenv: [(io, list) => { if (!list.length) io.out(env()); for (const name of list) if (exported.has(name) && sh.vars.has(name)) io.line(sh.vars.get(name)); else io.code = 1; }, 'print all or part of environment', '[VARIABLE]...'],
    apropos: [(io, args) => { io.need(args, 1, 'apropos what?'); const words = args.join(' ').toLowerCase().split(/\s+/), hits = Object.entries(PROGRAMS).filter(([n, p]) => !p[4] && words.some((w) => n.includes(w) || p[1].toLowerCase().includes(w))); if (!hits.length) { io.fds.err.write(`${args.join(' ')}: nothing appropriate.\n`); return 16; } hits.sort((a, b) => words.filter((w) => b[1][1].includes(w)).length - words.filter((w) => a[1][1].includes(w)).length).forEach(([n, p]) => io.line(`${`${n} (1)`.padEnd(20)} - ${p[1]}`)); return 0; }, 'search the manual page names and descriptions', 'keyword...'],
    readlink: [(io) => { const [o, rest] = io.opts('f', {}); io.need(rest); for (const f of rest) { try { const n = o.f ? null : get(f, false); if (n && n.type !== 'l') { io.code = 1; continue; } io.line(o.f ? absolute(f) : n.to); } catch { io.code = 1; } } }, 'print resolved symbolic links or canonical file names', '[OPTION]... FILE...', 'f:follow every symlink in every component of the name'],
    realpath: [(io) => { io.need(io.args); for (const f of io.args) attempt(io, ifOdd(f), () => { walk(f.replace(/(.)\/+$/, '$1')); io.line(absolute(f)); }); }, 'print the resolved path', 'FILE...'],
    rm: [rm, 'remove files or directories', '[OPTION]... [FILE]...', 'r:remove directories and their contents recursively|f:ignore nonexistent files and arguments, never prompt|i:prompt before every removal|v:explain what is being done'],
    rmdir: [rmdir, 'remove empty directories', '[OPTION]... DIRECTORY...', 'v:output a diagnostic for every directory processed'],
    sed: [sed, 'stream editor for filtering and transforming text', "[OPTION]... 'script' [file]...", 'n:suppress automatic printing of pattern space|i:edit files in place: -i.bak keeps a copy|E:use extended regular expressions in the script|e:add the script to the commands to be executed'],
    seq: [(io) => { const n = io.args.map(Number), [a, by, b] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], 1, n[1]] : n; if (!n.length || n.some(Number.isNaN)) throw new Usage(n.length ? `seq: invalid floating point argument: ${curly(io.args[n.findIndex(Number.isNaN)])}\nTry 'seq --help' for more information.\n` : "seq: missing operand\nTry 'seq --help' for more information.\n"); for (let k = 0; k < 1e4 && (by > 0 ? a + k * by <= b : a + k * by >= b) && by; k++) io.line(String(+(a + k * by).toFixed(10))); }, 'print a sequence of numbers', '[FIRST [INCREMENT]] LAST'],
    sleep: [async (io) => { io.need(io.args); if (!io.bg) await wait((parseFloat(io.args[0]) || 0) * { m: 60, h: 3600, d: 86400 }[(io.args[0].match(/[mhd]$/) || [''])[0]] * 1000 || (parseFloat(io.args[0]) || 0) * 1000); }, 'delay for a specified amount of time', 'NUMBER[SUFFIX]'],
    sort: [sort, 'sort lines of text files', '[OPTION]... [FILE]...', 'r:reverse the result of comparisons|n:compare according to string numerical value|h:compare human readable numbers (e.g., 2K 1G)|u:output only the first of lines with equal keys|k:sort via a key: the number of the field|t:use this instead of blanks between the fields'],
    stat: [stat, 'display file or file system status', 'FILE...'],
    sudo: [sudo, 'execute a command as another user', '[-u user] command [arg ...]', 'u:run the command as this user instead of root|i:start a shell as root. exit leaves it'],
    tac: [async (io) => { for await (const [, text] of io.texts(io.args)) io.out((text.match(/[^\n]*\n|[^\n]+$/g) || []).reverse().join('')); }, 'concatenate and print files in reverse', '[FILE]...'],
    tail: [headTail, 'output the last part of files', '[OPTION]... [FILE]...', 'n:output the last N lines, instead of the last 10|f:output appended data as the file grows: Ctrl+C stops it|c:output the last N bytes'],
    tar: [tar, 'an archiving utility', '[OPTION]... -f ARCHIVE [FILE]...', 'c:create a new archive|x:extract files from an archive|t:list the contents of an archive|f:use this archive file|v:verbosely list files processed|z:filter the archive through gzip|C:change to this directory first'],
    tee: [async (io) => { const [o, rest] = io.opts('a', { append: 'a' }), text = await io.stdin(); io.out(text); for (const f of rest) attempt(io, f, () => { sink(open(f, o.a)).write(text); }); }, 'read from standard input and write to standard output and files', '[OPTION]... [FILE]...', 'a:append to the given files, do not overwrite'],
    touch: [touch, 'change file timestamps', '[OPTION]... FILE...', 'c:do not create any files'],
    tr: [tr, 'translate or delete characters', '[OPTION]... STRING1 [STRING2]', 'd:delete characters in STRING1, do not translate|s:replace each sequence of a repeated character with a single one'],
    tree: [tree, 'list contents of directories in a tree-like format', '[-adf] [-L level] [directory ...]', 'L:descend only level directories deep|d:list directories only|a:all files are listed, hidden ones too'],
    true: [() => 0, 'do nothing, successfully', ''],
    uname: [uname, 'print system information', '[OPTION]...', 'a:print all information|r:print the kernel release|m:print the machine hardware name|n:print the network node hostname'],
    uniq: [uniq, 'report or omit repeated lines', '[OPTION]... [INPUT [OUTPUT]]', 'c:prefix lines by the number of occurrences|d:only print duplicate lines, one for each group|u:only print unique lines'],
    unzip: [unzip, 'list or extract files in a ZIP archive', '[-l] [-d dir] file[.zip]', 'l:list the files, without extracting|d:where to extract them to'],
    updatedb: [(io) => { if (sh.uid) { io.err("can not open a temporary file for `/var/lib/plocate/plocate.db'"); return 1; } updatedb(); return 0; }, 'update the index locate looks in', ''],
    uptime: [(io) => { const m = Math.floor((clock() - born) / 6e4), d = new Date(clock()); io.line(` ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())} up ${m < 60 ? `${m} min` : `${Math.floor(m / 60)}:${p2(m % 60)}`},  1 user,  load average: 0.00, 0.01, 0.00`); }, 'tell how long the system has been running', ''],
    wc: [wc, 'print newline, word, and byte counts for each file', '[OPTION]... [FILE]...', 'l:print the newline counts|w:print the word counts|c:print the byte counts|m:print the character counts'],
    whatis: [(io, args) => { io.need(args, 1, 'whatis what?'); for (const a of args) if (PROGRAMS[a]) io.line(`${`${a} (1)`.padEnd(20)} - ${PROGRAMS[a][1]}`); else { io.fds.err.write(`${a}: nothing appropriate.\n`); io.code = 16; } }, 'display one-line manual page descriptions', 'name...'],
    whereis: [(io, args) => args.forEach((a) => { const hit = lookUp(a); io.line(`${a}:${hit ? ` /usr/bin/${a} /usr/share/man/man1/${a}.1.gz` : ''}`); }), 'locate the binary, source, and manual page files for a command', 'name...'],
    which: [(io, args) => { for (const a of args) { const hit = lookUp(a); if (hit) io.line(hit.path); else { io.fds.err.write(`which: no ${a} in (${sh.vars.get('PATH')})\n`); io.code = 1; } } }, 'shows the full path of commands', 'programname...'],
    who: [(io) => { const d = new Date(born); io.line(`mark     tty1         ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`); }, 'show who is logged on', ''],
    whoami: [(io) => io.line(owner(sh.uid)), 'print effective user name', ''],
    xargs: [xargs, 'build and execute command lines from standard input', '[OPTION]... COMMAND [INITIAL-ARGS]...', '0:items end with a null, not with a blank|n:use at most this many arguments per command line|I:replace this in the command with what is read'],
    zcat: [gzip, 'print compressed files', 'FILE...'],
    zip: [zip, 'package and compress files', '[-r] archive.zip FILE...', 'r:travel the directory structure recursively'],
  };
  for (const name of ['nano', 'vim', 'vi', 'emacs', 'micro']) PROGRAMS[name] = [(io) => { io.fds.err.write(`${name}: there is no editor in this practice shell. Write files with > and >>, or with cat > ${io.args.find((a) => a[0] !== '-') || 'file'} and Ctrl+D\n`); return 1; }, 'a text editor', '[FILE]', '', true];
  // from chapters 07 to 10
  const LATE = new Set('ps top htop kill pkill pgrep killall jobs fg bg nohup nice systemctl journalctl service apt apt-get dpkg dnf rpm pacman yay flatpak snap ip ping ss dig host nslookup curl wget ssh scp sftp rsync ssh-keygen ssh-copy-id ufw firewall-cmd traceroute git make python python3 perl node npm gcc firefox bash sh zsh crontab mount umount passwd su adduser useradd usermod visudo locale tldr info watch time reboot shutdown poweroff'.split(' '));
  function manual(name, page) {
    const p = PROGRAMS[name], how = p ? p[2] : '', opts = (p?.[3] || '').split('|').filter(Boolean).map((l) => { const at = l.indexOf(':'); return [`-${l.slice(0, at)}`, l.slice(at + 1)]; }), w = Math.max(6, ...opts.map(([k]) => k.length + 2));
    if (!p) return `${name} is a builtin of the shell${page ? '. In a real one, help says more about it' : ''}\n`;
    const list = opts.map(([k, v]) => `       ${k.padEnd(w)} ${v}\n`).join('');
    return page ? `${`${name.toUpperCase()}(1)`.padEnd(20)}User Commands\n\nNAME\n       ${name} - ${p[1]}\n\nSYNOPSIS\n       ${name} ${how}\n${list ? `\nOPTIONS (the ones this practice shell knows)\n${list}` : ''}` : `Usage: ${name} ${how}\n${p[1][0].toUpperCase()}${p[1].slice(1)}.\n${list ? `\n${list}` : ''}`;
  }
  // each is a file in /usr/bin, as in a real one: take away its x and it won't run
  const HOLD = disk.kids.get('usr').kids.get('bin').kids;
  Object.keys(PROGRAMS).sort().forEach((name) => { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 99991; HOLD.set(name, node('-', { data: ELF, prog: name, size: name === 'ls' ? 142312 : 30000 + h }, { ...root, mode: name === 'sudo' ? 0o4755 : 0o755 })); });
  updatedb();

  /* ------------------------------------------------------------------
     Typing a line
     ------------------------------------------------------------------ */
  // !! is the last line again, !12 the twelfth, !ssh the last that starts so, !$ the last word
  function recall(text) {
    let out = '', used = false, single1 = false;
    for (let i = 0; i < text.length; i++) {
      const m = !single1 && text[i] === '!' && !(text[i - 1] === '[' && text.includes(']', i)) && !/\$\{?$/.test(text.slice(0, i)) && text.slice(i).match(/^!(!|\$|-?\d+|[\w./-]+)/);
      if (text[i] === "'") single1 = !single1;
      if (text[i] === '\\') { out += text.slice(i, i + 2); i++; continue; }
      if (!m) { out += text[i]; continue; }
      const last = history[history.length - 1], k = m[1], hit = k === '!' ? last : k === '$' ? last?.split(/\s+/).pop() : /^-?\d+$/.test(k) ? history[k > 0 ? k - 1 : history.length + +k] : [...history].reverse().find((h) => h.startsWith(k));
      if (hit == null) throw new Wrong(`${m[0]}: event not found`);
      out += hit;
      used = true;
      i += m[0].length - 1;
    }
    return [out, used];
  }
  async function run(text, again) { // again: with more lines since it said More
    if (!again) { let used; try { [text, used] = recall(text); } catch (e) { wrong.write(`bash: ${e.message}\n`); return sh.code = 1; } if (used) wrong.write(`${text}\n`); }
    if (!text.trim()) return sh.code;
    let list;
    try { list = parse(text); } catch (e) {
      if (e instanceof More) throw e;
      if (!(e instanceof Wrong)) throw e;
      history.push(text);
      wrong.write(`bash: ${e.message}\n`);
      return sh.code = 2;
    }
    if (history[history.length - 1] !== text) history.push(text);
    sh.typed = text;
    try { await runList(list, { in: keys, out: screen, err: wrong }); } catch (e) {
      if (e instanceof Leave) {
        const was = sh.stack.pop();
        if (was) { Object.assign(sh, was); screen.write('logout\n'); sh.code = e.exit; } else { screen.write('exit\n'); host.exit?.(); await begin(); }
      } else if (e instanceof Stop) sh.code = 130; else throw e;
    }
    return sh.code;
  }
  const place = () => { const home = sh.vars.get('HOME'); return sh.cwd === home ? '~' : sh.cwd.startsWith(`${home}/`) ? `~${sh.cwd.slice(home.length)}` : sh.cwd; };
  const prompt = () => (sh.vars.get('PS1') || '').replace(/\\([uhHwW$nt\\]|\[|\]|e|033)/g, (all, c) => ({ u: owner(sh.uid), h: HOST, H: HOST, w: place(), W: place() === '~' ? '~' : base(sh.cwd), $: sh.uid ? '$' : '#', n: '\n', t: '', '\\': '\\', '[': '', ']': '', e: '\x1b', '033': '\x1b' })[c]);

  /* Tab: what the word at the end of the line could go on as: { from, list } */
  function complete(line) {
    const [, head, w] = line.match(/^([\s\S]*?)((?:[^\s\\'"|;&<>()=]|\\.)*)$/), cmd = !head.trim() || /(^|[|;&(]|\bsudo)\s*$/.test(head), plain = w.replace(/\\(.)/g, '$1');
    if (/^\$\w*$/.test(plain)) return { from: head.length, list: [...sh.vars.keys()].filter((k) => k.startsWith(plain.slice(1))).sort().map((k) => `$${k} `) };
    if (cmd && !plain.includes('/')) { const l = new Set([...alias.keys(), ...Object.keys(BUILTINS).filter((n) => /^\w/.test(n))]); (sh.vars.get('PATH') || '').split(':').forEach((d) => { try { get(d).kids.forEach((n, k) => { if (n.type === '-' && n.mode & 0o111) l.add(k); }); } catch { /* not there */ } }); return { from: head.length, list: [...l].filter((n) => n.startsWith(plain)).sort().map((n) => `${n} `) }; }
    const at = plain.lastIndexOf('/') + 1, where = plain.slice(0, at), start1 = plain.slice(at), only = /(^|[|;&(]\s*)(cd|rmdir)\s+$/.test(head);
    let kids = [];
    try { kids = inside(get(tilde(where) || '.')); } catch { /* nothing */ }
    const odd = (s) => s.replace(/[\s\\'"|;&<>()$*?[\]#~!]/g, '\\$&'), dirs = (n, k) => { try { return get(joined(tilde(where) || '.', k)).type === 'd'; } catch { return false; } };
    return { from: head.length, list: kids.filter(([k, n]) => k.startsWith(start1) && (start1[0] === '.' || k[0] !== '.') && (!only || dirs(n, k))).map(([k, n]) => (where[0] === '~' ? where : odd(where)) + odd(k) + (dirs(n, k) ? '/' : ' ')) };
  }

  return {
    run, log, history, complete, prompt, disk, More,
    get cwd() { return sh.cwd; }, get code() { return sh.code; }, get uid() { return sh.uid; },
    get vars() { return sh.vars; }, alias, HOME,
    streams: { out: screen, err: wrong }, become(uid) { sh.uid = uid; sh.vars.set('USER', owner(uid)); sh.vars.set('LOGNAME', owner(uid)); sh.vars.set('HOME', homeOf(owner(uid))); }, // for the check
    look(path) { const was = sh.uid; sh.uid = 0; try { return walk(path, false).node || null; } catch { return null; } finally { sh.uid = was; } }, // as root, for the exercises
    stop() { sh.stop?.(); }, Stop,
    ready: begin(),
  };
};
