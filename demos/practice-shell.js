// demos/practice-shell.js — a small Linux to practise on, for the exercises on
// /resources/learn-linux/: a shell that runs scripts too, a filesystem of its own, and the
// commands the guide uses in its ten chapters. The files are objects in this tab and
// nothing more, so nothing you type in it reaches a real computer. The same goes for its processes: jobs
// really run side by side, and the rest is a machine that was made up, with its services and their journal.
//
// It answers the way bash and GNU's tools do: tools/site/practice-check.mjs runs the guide's
// examples, and a lot more, both here and in a real bash, and compares what they print.
//
//   const sh = practiceShell({ tty, read, edit, screen, width, changed, exit, now })
//     tty(text)          gets what is printed, with colours as \x1b[…m
//     read({ hidden })   a promise of the next line you type, null for Ctrl+D. hidden: it isn't shown
//     edit(name, files)  opens mste on that file, and is done when it's closed. files: { read(path), write(path, text) }.
//                        Without anything it gives mste's version
//     screen(more)       for top: { size() → [across, down], draw(text), key(ms) → the next one, or null, close() }.
//                        more: for htop, which reads F keys too, and clicks as @column,row. And then its other keys, for a phone
//     width()            how many letters fit on a line
//     changed()          a process came or went
//     exit()             the shell was closed, and there will be a new one
//   await sh.run(text)   runs it, and gives back its exit code. A line that isn't
//                        finished, such as one with an open quote, throws sh.More
//   sh.log               the commands that ran, at most 400 for a line: { argv, out, err, code, cwd, line }.
//                        script: the script it was in, node: the script it was, and did: what happened to packages
//   sh.stop(), pause()   Ctrl+C and Ctrl+Z. sh.rest(true) while the page is away, sh.end() for good
//   sh.procs, jobs, made the processes by their number, the jobs there are, and the last ones there were
//   practiceShell.parts  what is in files of their own: practice-network.js, for chapter 09, and practice-packages.js, for
//                        chapter 08. The first makes a second machine, which is this function too, with a { name, net } of its own:
//                        login(…) opens a shell in that one, and serve(…) runs one command

window.practiceShell = (host = {}) => {
  const clock = host.now || Date.now, born = clock(), DAY = 864e5;
  const ME = 1000, HOME = '/home/mark', HOST = host.name || 'practice', FAR = !!host.net, KERNEL = '6.12.0', MACHINE = FAR ? 'aarch64' : 'x86_64'; // FAR: this is the other machine, which nobody sits at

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
  const ELF = '\x7fELF\x02\x01\x01', daemon = (name, size) => node('-', { data: ELF, daemon: name, size }, { uid: 0, days: 40, mode: 0o755 });
  // the guide's backup script, and what it made on other days
  const BACKUP = `#!/usr/bin/env bash
#
# backup.sh — archive a directory into a timestamped .tar.gz
# Usage: ./backup.sh <source-directory> [destination-directory]

set -euo pipefail

log() {
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"
}

# --- validate arguments ---
if [[ $# -lt 1 ]]; then
    echo "Usage: $0 <source-directory> [destination-directory]" >&2
    exit 1
fi

source_dir="$1"
dest_dir="\${2:-$HOME/backups}"     # default if $2 is unset/empty

if [[ ! -d "$source_dir" ]]; then
    echo "Error: '$source_dir' is not a directory" >&2
    exit 1
fi

# --- prepare ---
mkdir -p "$dest_dir"
timestamp="$(date '+%Y%m%d-%H%M%S')"
base="$(basename "$source_dir")"
archive="$dest_dir/\${base}-\${timestamp}.tar.gz"

# --- do the work ---
log "Backing up '$source_dir' -> '$archive'"
tar czf "$archive" -C "$(dirname "$source_dir")" "$base"

size="$(du -h "$archive" | cut -f1)"
log "Done. Archive size: $size"

# --- show recent backups ---
log "Recent backups in $dest_dir:"
ls -lht "$dest_dir" | head -n 6
`;
  const documents = dir({ 'essay.pdf': binary('%PDF-1.7\n%\ufffd\ufffd\ufffd\n', 1153434, { days: 12 }), 'meeting notes.txt': file('ask about the printer\nbring the cable\n', { days: 5 }) }, { days: 5 });
  const archives = () => dir(Object.fromEntries([31, 17, 9, 6, 2].map((days) => {
    const d = new Date(born - days * DAY);
    return [`Documents-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.tar.gz`, file('\x1f\ufffd\b\0', { days, size: 1130510, tar: [['Documents/', documents], ...[...documents.kids].map(([name, n]) => [`Documents/${name}`, n])] })];
  })), { days: 2 });
  const disk = dir({
    bin: link('usr/bin', root), lib: link('usr/lib', root), lib64: link('usr/lib', root), sbin: link('usr/sbin', root),
    boot: dir({}, root), media: dir({}, root), mnt: dir({}, root), opt: dir({}, root), run: dir({}, root), srv: dir({}, root), sys: dir({}, root),
    root: dir({}, { ...root, mode: 0o700 }),
    dev: dir({ null: node('c', { dev: '1, 3' }, { uid: 0, mode: 0o666 }), zero: node('c', { dev: '1, 5' }, { uid: 0, mode: 0o666 }), tty: node('c', { dev: '5, 0' }, { uid: 0, mode: 0o666 }), fd: dir({}, root) }, root),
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
      hosts: file(`127.0.0.1  localhost\n127.0.1.1  ${HOST}\n\n${FAR ? '192.168.1.42  practice' : '192.168.1.50  pi'}\n`, root),
      'ld.so.conf': file('include /etc/ld.so.conf.d/*.conf\n', root),
      'nsswitch.conf': file('passwd: files\ngroup: files\nhosts: files dns\n', root),
      'os-release': file('NAME="Practice Linux"\nPRETTY_NAME="Practice Linux"\nID=practice\nID_LIKE="debian arch"\n', root),
      passwd: file('root:x:0:0:root:/root:/bin/bash\nwww-data:x:33:33:www-data:/var/www:/usr/bin/nologin\nnobody:x:65534:65534:nobody:/:/usr/bin/nologin\nmark:x:1000:1000:Mark:/home/mark:/bin/bash\n', root),
      'resolv.conf': file('# the router looks names up for this machine\nnameserver 192.168.1.1\n', root),
      shadow: file('root:!::0:99999:7:::\nmark:!::0:99999:7:::\n', { ...root, mode: 0o600 }),
      ssh: dir({
        ssh_config: conf('for every user of ssh. Your own is ~/.ssh/config'),
        sshd_config: file('# what sshd goes by. It reads this again after: sudo systemctl reload sshd\nInclude /etc/ssh/sshd_config.d/*.conf\n\n#Port 22\n#PermitRootLogin prohibit-password\n#PasswordAuthentication yes\n', root),
        'sshd_config.d': dir({ [`10-${HOST}.conf`]: file(FAR ? '# two doors, the usual one and another\nPort 22\nPort 2222\n' : '# only with a key\nPasswordAuthentication no\n', root) }, root),
      }, root),
      sudoers: file('root ALL=(ALL:ALL) ALL\n%wheel ALL=(ALL:ALL) NOPASSWD: ALL\n', { ...root, mode: 0o440 }),
      systemd: dir({
        'journald.conf': conf('the journal'), 'logind.conf': conf('logins'), 'system.conf': conf('systemd itself'),
        system: dir({
          // the script is one directory up from where this looks for it
          'backup.service': file("[Unit]\nDescription=Back up mark's documents\n\n[Service]\nType=oneshot\nUser=mark\nExecStart=/home/mark/bin/backup.sh /home/mark/Documents\n\n[Install]\nWantedBy=multi-user.target\n", root),
          'multi-user.target.wants': dir({ 'backup.service': link('/etc/systemd/system/backup.service', root), 'crond.service': link('/usr/lib/systemd/system/crond.service', root), 'sshd.service': link('/usr/lib/systemd/system/sshd.service', root), 'systemd-networkd.service': link('/usr/lib/systemd/system/systemd-networkd.service', root) }, root),
          'ssh.service': link('/usr/lib/systemd/system/sshd.service', root),
        }, root),
      }, root),
    }, root),
    home: dir({
      mark: dir({
        '.bashrc': file("# ~/.bashrc\nexport EDITOR=nano\n\nalias ls='ls --color=auto'\nalias grep='grep --color=auto'\n\n# the prompt\nPS1='\\u@\\h:\\w\\$ '\n", { days: 30 }),
        '.cache': dir({ 'thumbnails.db': binary('\x00\x01', 9100, { days: 2 }) }, { mode: 0o700, days: 2 }),
        '.config': dir({ 'user-dirs.dirs': file('XDG_DOWNLOAD_DIR="$HOME/Downloads"\nXDG_PICTURES_DIR="$HOME/Pictures"\n', { days: 60 }) }, { days: 30 }),
        '.profile': file('# read once, when you log in\n[ -f ~/.bashrc ] && . ~/.bashrc\n', { days: 60 }),
        '.viminfo': file('# This viminfo file was generated by Vim 9.1.\n', { size: 13876, mode: 0o600, days: 3 }),
        Documents: documents,
        Downloads: dir({ 'data': binary('\ufffd\ufffd\ufffd\ufffd\x00\x10JFIF\x00\x01\x01', 412876, { days: 1.3 }), 'practice.iso': binary('\x00\x00\x00\x00', 48234496, { days: 1.3 }) }, { days: 1.3 }),
        Pictures: dir({ 'cat.png': binary('\ufffdPNG\r\n\x1a\n', 655360, { days: 20 }), 'moon.jpg': binary('\ufffd\ufffd\ufffd\ufffd\x00\x10JFIF\x00\x01\x01', 2411724, { days: 16 }) }, { days: 16 }),
        'access.log': file(accessLog(), { days: 1.3 }),
        'backup.sh': file(BACKUP, { mode: 0o755, days: 31 }), backups: archives(),
        'learn-linux': guide(),
        'notes.txt': file('pwd      where am I?\nls -la   everything here, the hidden files too\ncd -     back to where I just was\nman ls   what else can ls do?\n', { days: 0.3 }),
        'people.txt': file(PEOPLE, { days: 0.2 }),
        projects: dir({
          hello: dir({ 'README.md': file('# hello\n\nTODO: say more than hello\n', { days: 8 }), 'hello.py': file('def main():\n    print("hello")  # TODO: ask for a name\n\n\nmain()\n', { days: 7 }), 'build.log': file('build started\nwarning: nothing to build\nbuild finished\n', { days: 7 }), 'old.tmp': file('', { days: 7 }) }, { days: 7 }),
        }, { days: 7 }),
      }, { days: 0.2 }),
    }, root),
    usr: dir({
      bin: dir({}, root),
      lib: dir({
        systemd: dir({
          systemd: daemon('systemd', 100648), 'systemd-journald': daemon('systemd-journald', 178456), 'systemd-udevd': daemon('systemd-udevd', 1202360), 'systemd-networkd': daemon('systemd-networkd', 3104880),
          system: dir({
            'crond.service': file('[Unit]\nDescription=Command Scheduler\n\n[Service]\nExecStart=/usr/sbin/crond -n\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\n', root),
            'cups.service': file('[Unit]\nDescription=CUPS Scheduler\n\n[Service]\nExecStart=/usr/sbin/cupsd -l\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\n', root),
            'sshd.service': file('[Unit]\nDescription=OpenSSH Daemon\nAfter=network.target\n\n[Service]\nType=notify\nExecStart=/usr/sbin/sshd -D\nExecReload=/bin/kill -HUP $MAINPID\nRestart=always\n\n[Install]\nWantedBy=multi-user.target\n', root),
            'systemd-journald.service': file('[Unit]\nDescription=Journal Service\n\n[Service]\nExecStart=/usr/lib/systemd/systemd-journald\nRestart=always\n', root),
            'systemd-networkd.service': file('[Unit]\nDescription=Network Management\n\n[Service]\nExecStart=/usr/lib/systemd/systemd-networkd\nRestart=on-failure\n\n[Install]\nWantedBy=multi-user.target\n', root),
            'systemd-udevd.service': file('[Unit]\nDescription=Rule-based Manager for Device Events and Files\n\n[Service]\nExecStart=/usr/lib/systemd/systemd-udevd\nRestart=always\n', root),
          }, root),
        }, root),
      }, root),
      sbin: dir({ crond: daemon('crond', 80264), cupsd: daemon('cupsd', 512984), sshd: daemon('sshd', 997400) }, root),
      share: dir({ man: dir({}, root) }, root),
    }, root),
    var: dir({
      cache: dir({}, root), lib: dir({}, root), www: dir({ 'index.html': file('<h1>It works!</h1>\n', root) }, root),
      log: dir({
        'auth.log': file('', { uid: 0, mode: 0o640, days: 1.3 }),
        'boot.log': file('[  OK  ] Started the make-believe disk.\n[  OK  ] Mounted /home.\n[  OK  ] Reached the login prompt.\n', { uid: 0, days: 0.1 }),
        'kern.log': file(`Linux version ${KERNEL}\nmemory: enough\nusb 1-1: new keyboard found\n`, { uid: 0, days: 0.1 }),
        syslog: file('', { uid: 0, mode: 0o640, days: 0.1 }),
      }, { uid: 0, days: 0.1 }),
    }, root),
  }, root);
  const under = (path) => path.split('/').reduce((n, k) => n.kids.get(k), disk).kids;
  if (FAR) { // there is little on it, and nothing to back up
    const home = under('home/mark'), system = under('etc/systemd/system');
    [...home.keys()].filter((k) => !/^\.(bashrc|profile)$/.test(k)).forEach((k) => home.delete(k));
    home.set('hello.txt', file(`You made it: this is ${HOST}, the other machine. exit takes you back.\n`, { days: 3 }));
    system.delete('backup.service');
    system.get('multi-user.target.wants').kids.delete('backup.service');
    Object.assign(disk.kids.get('srv'), { uid: ME, gid: ME });
  }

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
    if (!add && n.type === '-') { n.data = ''; delete n.size; delete n.gz; delete n.tar; delete n.prog; delete n.pack; touchNode(n); }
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
  class More extends Error { constructor(what, line) { super(); this.what = what; this.line = line; } } // there has to be another line. what: the thing that is still open
  class Wrong extends Error {}
  class Bad extends Wrong { constructor(text, fatal) { super(text); this.fatal = fatal; } } // in the middle of working out a word: the rest of the line is off, and a script ends if it's fatal
  class Syntax extends Wrong { constructor(line, ...says) { super(says[0]); this.line = line; this.says = says; } }
  const OPS = ['&>>', '<<<', '<<-', ';;&', '&&', '||', '&>', '>>', '<<', '>&', '<&', '>|', ';;', ';&', '|&', '&', '|', ';', '(', ')', '<', '>', '\n'];
  const REDIRECT = new Set(['&>>', '<<<', '<<-', '&>', '>>', '<<', '>&', '<&', '>|', '<', '>']);
  const DECLARES = /^(declare|typeset|local|export|readonly)$/; // these take name=( … ) as a word
  const ESC = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', E: '\x1b', '\\': '\\' };
  const UTF = new TextDecoder(), utf = (s) => new TextEncoder().encode(s), whole8 = (s) => (/[\udc80-\udcff]/.test(s) ? s.replace(/[\udc80-\udcff]+/gu, (m) => UTF.decode(Uint8Array.from(m, (c) => c.charCodeAt(0) & 255))) : s); // \xc3\xa9 is one é: bytes above 127 are half characters until here
  const END = '\uffff', upTo = (s) => { const i = s.indexOf(END); return i < 0 ? [s, false] : [s.slice(0, i), true]; }; // \c: nothing after it is printed
  // The codes with a backslash. Which ones there are depends on who reads them. how: echo -e, the b of printf (%b), its format, quote ($'…'), tr or awk. odd: hears of one that isn't any
  const escapes = (s, how = 'echo', odd) => whole8(s.replace(/\\([0-7]{1,4}|x[\da-fA-F]{1,2}|u[\da-fA-F]{1,4}|U[\da-fA-F]{1,8}|c[^\\]|[\s\S])/g, (all, c) => {
    const byte = (n) => String.fromCharCode((n &= 255) < 128 ? n : 0xdc00 + n), k = c[0], bare = how === 'tr' || how === 'awk';
    if (/[0-7]/.test(k)) { if (how === 'echo' && k !== '0') return all; const n = k === '0' && (how === 'echo' || how === 'b') ? 4 : 3; return byte(parseInt(c.slice(0, n), 8)) + c.slice(n); }
    if (k === 'c' && !bare) return how === 'echo' || how === 'b' ? END : how === 'quote' && c[1] ? String.fromCharCode(c.charCodeAt(1) & 31) : all;
    if (c.length > 1) return how === 'tr' || (how === 'awk' && k === 'U') ? c : k === 'x' ? byte(parseInt(c.slice(1), 16)) : String.fromCodePoint(Math.min(0x10ffff, parseInt(c.slice(1), 16)));
    if (ESC[k] && !(bare && /e/i.test(k))) return ESC[k];
    if (/["'?]/.test(k) && (how === 'format' || how === 'quote' || (how === 'awk' && k === '"'))) return k;
    odd?.(k);
    return bare ? c : all;
  }));
  function closing(src, i) { // where the ) is that belongs to a (
    const comment = (k) => src[k] === '#' && /[\s;(]/.test(src[k - 1] || ' '), begun = i;
    let cases = 0; // the ) of a case in it is not the one
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === '\\') i++;
      else if (c === "'") { i = src.indexOf("'", i + 1); if (i < 0) break; }
      else if (c === '"') { for (i++; i < src.length && src[i] !== '"'; i++) if (src[i] === '\\') i++; else if (src.startsWith('$(', i)) i = closing(src, i + 2); }
      else if (comment(i) && src.indexOf('\n', i) > 0) i = src.indexOf('\n', i);
      else if (c === '(') i = closing(src, i + 1);
      else if (c === ')') { if (!cases) return i; } else if (c === 'c' && /^case\s/.test(src.slice(i, i + 5)) && /(^|[;&|(\n{]|\b(do|then|else|elif|if|while|until)|!)\s*$/.test(src.slice(begun, i))) cases++; else if (c === 'e' && cases && /^esac\b/.test(src.slice(i, i + 5)) && /[\s;]$/.test(src.slice(begun, i))) cases--;
    }
    throw new More(')');
  }
  let where1 = null; // { src, line }: the text being read, to know what line something in it is on
  const inner1 = (src, i, text) => { const was = where1, line = was?.src === src ? was.line(i) : sh.line || 1; try { return parse(text, line, true); } catch (e) { if (e instanceof More) throw new Syntax(line, /^["'`)}]$/.test(e.what || '') ? `unexpected EOF while looking for matching \`${e.what}'` : "syntax error near unexpected token `)'", 'syntax error'); if (e instanceof Syntax) throw new Syntax(e.line, `${e.says[0]}${/^syntax error near unexpected token `[^`]*'$/.test(e.says[0]) ? " while looking for matching `)'" : ''}`, ...e.says.slice(1), ...(e.says.includes('syntax error') ? [] : ['syntax error'])); throw e; } finally { where1 = was; } };
  function dollar(src, i, push, q) { // at a $ or a `: gives back where to go on
    if (src[i] === '`') { let e = i + 1; while (e < src.length && src[e] !== '`') e += src[e] === '\\' ? 2 : 1; if (e >= src.length) throw new More('`'); const text = src.slice(i + 1, e).replace(/\\([`\\$])/g, '$1'); push('(', text, q, inner1(src, i, text)); return e + 1; }
    if (src.startsWith('$(', i)) {
      const e = closing(src, i + 2);
      if (src[i + 2] === '(' && src[e - 1] === ')' && closing(src, i + 3) === e - 1) push('#', src.slice(i + 3, e - 1), q); else push('(', src.slice(i + 2, e), q, inner1(src, i, src.slice(i + 2, e)));
      return e + 1;
    }
    if (src[i + 1] === '{') { // up to its own }: there can be another ${…} in it
      let e = i + 2;
      for (let deep = 1; ; e++) {
        if (e >= src.length) throw new More('}');
        if (src[e] === '\\') e++; else if (src.startsWith('${', e)) { deep++; e++; } else if (src[e] === '}' && !--deep) break;
      }
      push('$', src.slice(i + 2, e), q);
      return e + 1;
    }
    if (src[i + 1] === "'" && !q) { let e = i + 2; while (e < src.length && src[e] !== "'") e += src[e] === '\\' ? 2 : 1; if (e >= src.length) throw new More("'"); push('t', escapes(src.slice(i + 2, e), 'quote'), true); return e + 1; }
    if (src[i + 1] === '"' && !q) return i + 1; // $"…" is for translations
    const name = src.slice(i + 1).match(/^([A-Za-z_]\w*|[?$!#@*\d-])/);
    if (name) push('$', name[0], q); else push('t', '$', q);
    return i + 1 + (name ? name[0].length : 0);
  }
  const maker = () => { const parts = []; return [parts, (k, v, q, list) => { const l = parts[parts.length - 1]; if (k === 't' && l && l.k === 't' && l.q === q) l.v += v; else parts.push(list ? { k, v, q, list } : { k, v, q }); }]; };
  function word(src, i, all) { // all: to the end, blanks and all
    const [parts, push] = maker();
    while (i < src.length && (all || !/[\s;&|<>()]/.test(src[i]) || src.startsWith('<(', i))) {
      const c = src[i];
      if (c === '\\') { if (i + 1 >= src.length) throw new More(); if (src[i + 1] !== '\n') push('t', src[i + 1], true); i += 2; }
      else if (c === "'") { const e = src.indexOf("'", i + 1); if (e < 0) throw new More("'"); push('t', src.slice(i + 1, e), true); i = e + 1; }
      else if (c === '"') {
        push('t', '', true);
        for (i++; src[i] !== '"';) {
          if (i >= src.length) throw new More('"');
          if (src[i] === '\\' && i + 1 >= src.length) throw new More('"');
          if (src[i] === '\\') { if (src[i + 1] !== '\n') push('t', /[$`"\\]/.test(src[i + 1]) ? src[i + 1] : src.slice(i, i + 2), true); i += 2; }
          else if (src[i] === '$' || src[i] === '`') i = dollar(src, i, push, true);
          else push('t', src[i++], true);
        }
        i++;
      } else if (c === '$' || c === '`') i = dollar(src, i, push, false);
      else if (c === '<' && !all) { const e = closing(src, i + 2); push('<', src.slice(i + 2, e), false, inner1(src, i, src.slice(i + 2, e))); i = e + 1; } // <(a command): its output, as if it were a file
      else { push('t', c, false); i++; }
    }
    return { parts, end: i };
  }
  const again1 = (src, line) => { where1 = { src, line: (i) => line + src.slice(0, i).split('\n').length - 1 }; return word(src, 0).parts; }; // a part of a line that was read before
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
      else if (raw.startsWith("$'", i)) { for (i += 2; i < raw.length && raw[i] !== "'"; i++) if (raw[i] === '\\') i++; }
      else if (c === "'") { i = raw.indexOf("'", i + 1); if (i < 0) break; }
      else if (c === '"') { for (i++; i < raw.length && raw[i] !== '"'; i++) if (raw[i] === '\\') i++; }
      else if (raw.startsWith('$(', i)) i = closing(raw, i + 2);
      else if (raw.startsWith('${', i)) { i = raw.indexOf('}', i); if (i < 0) break; }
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
  const KEYWORD = /^(if|then|else|elif|fi|for|while|until|do|done|case|esac|select|function|time|coproc|in|\[\[|\]\]|\{|\}|!)$/;
  const OPENS = /^(if|then|else|elif|while|until|do|\{|!|time)$/, CLOSES = /^(then|else|elif|fi|do|done|esac|\})$/;
  // The words and signs of a text, with the line each is on. end: there won't be more of it
  function lex(src, start = 1, end = false) {
    const out = [], docs = [];
    let ln = start, upto = 0, first = true, from = 0, now = start; // first: a command can begin here
    const line = (i) => { if (i < upto) { upto = 0; ln = start; } for (; upto < i; upto++) if (src[upto] === '\n') ln++; return ln; };
    where1 = { src, line };
    const add = (tok, to) => { const p = out[out.length - 1]; tok.line = now; tok.at = from; tok.to = to; first = tok.op ? !REDIRECT.has(tok.op) : tok.raw === '{' ? first || out[out.length - 2]?.raw === 'function' : first && OPENS.test(tok.raw || '') && !(p && REDIRECT.has(p.op)); out.push(tok); };
    for (let i = 0; i < src.length;) {
      if (src[i] === '\\' && (src[i + 1] === '\n' || i + 1 === src.length)) { if (i + 1 === src.length && !end) throw new More(null, line(i)); i += 2; continue; }
      if (/[ \t]/.test(src[i])) { i++; continue; }
      if (src[i] === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      const last = out[out.length - 1], op = !src.startsWith('<(', i) && OPS.find((o) => src.startsWith(o, i));
      from = i;
      now = line(i);
      try {
        if (src.startsWith('((', i) && (first || last?.raw === 'for')) { // (( a sum ))
          const e = closing(src, i + 2);
          if (src[e + 1] === ')') { i = e + 2; add({ raw: '((', sum: src.slice(from + 2, e) }, i); first = true; continue; }
        }
        if (first && /^\[\[(\s|$)/.test(src.slice(i, i + 3))) { const c = condition(src, i + 2, line); i = c.end; add({ raw: '[[', cond: c.tree, text: src.slice(from, i) }, i); first = true; continue; }
        if (op) {
          i += op.length;
          add({ op }, i);
          if (op === '\n') for (const d of docs.splice(0)) {
            const lines = [];
            for (;;) {
              if (i >= src.length) { if (!end) throw new More(); d.open = true; break; }
              const e = src.indexOf('\n', i), l = (e < 0 ? src.slice(i) : src.slice(i, e)).replace(d.op === '<<-' ? /^\t+/ : /^(?!)/, '');
              i = e < 0 ? src.length : e + 1;
              if (l === d.until) break;
              lines.push(`${l}\n`);
            }
            d.body = d.plain ? [{ k: 't', v: lines.join(''), q: true }] : document(lines.join(''));
            d.body.raw = `${lines.join('')}${d.until}\n`;
            from = i;
            now = line(i);
            add({ op: '\n' }, i);
          }
          continue;
        }
        const { parts, end: stop } = word(src, i), raw = src.slice(i, stop);
        i = stop;
        if (/^\d$/.test(raw) && /[<>]/.test(src[i] || '')) { add({ fd: +raw }, i); continue; }
        if (last && (last.op === '<<' || last.op === '<<-')) { last.until = parts.map((p) => p.v).join(''); last.plain = parts.some((p) => p.q); docs.push(last); }
        const all = (/^[A-Za-z_]\w*(\[[^\]]*\])?\+?=/.test(raw) && (!last || last.op || first)) || last?.op === '<<<' || last?.raw === 'case' ? [raw] : braces(raw);
        all.forEach((r, n) => { const p = r === raw ? parts : again1(r, now); p.raw = n ? '' : raw; add({ parts: p, raw: r }, i); });
        where1 = { src, line };
      } catch (e) { if (e instanceof More) e.line ??= now; throw e; }
    }
    if (docs.length) { if (!end) throw new More(); docs.forEach((d) => { d.body = []; d.body.raw = `${d.until}\n`; d.open = true; }); }
    return out;
  }
  // [[ … ]]: { and: [a, b] }, { or: [a, b] }, { not: a }, { one: '-f', x } or { two: '==', x, y }, where x and y are words
  const ONE = /^-[a-hknoprstuvwxzGLNORS]$/, TWO = /^(==?|!=|=~|<|>|-(eq|ne|lt|le|gt|ge|nt|ot|ef))$/;
  function condition(src, i, line) {
    let k, before = i;
    const no = (near, ...first) => { throw new Syntax(line(near.at), ...first, `syntax error near \`${near.raw.replace(/^(&&|\|\|)$/, (m) => m[0])}'`); };
    const next = () => { // a word, or one of the signs
      before = k?.to ?? i;
      while (/\s/.test(src[i] || '')) i++;
      if (i >= src.length) throw new More('[[');
      const at = i, op = ['&&', '||', '(', ')', '<', '>', ';', '&', '|'].find((o) => src.startsWith(o, i) && !src.startsWith('<(', i));
      if (op) { i += op.length; k = { op, raw: op, at, to: i }; } else { const w = word(src, i); i = w.end; w.parts.raw = src.slice(at, i); k = { parts: w.parts, raw: w.parts.raw, at, to: i }; }
      return k;
    };
    const isWord = () => k.parts && k.raw !== ']]';
    function pattern() { // what =~ is given: brackets and | belong to it
      const [parts] = [[]], at0 = i;
      while (/\s/.test(src[i] || '')) i++;
      const at = i;
      for (let deep = 0; i < src.length && (deep || !/\s/.test(src[i]));) {
        const c = src[i];
        if (/[()|<>&;\s]/.test(c)) { deep += c === '(' ? 1 : c === ')' ? -1 : 0; parts.push({ k: 't', v: c, q: false }); i++; } else { const w = word(src, i); parts.push(...w.parts); i = w.end; }
      }
      if (i >= src.length) throw new More('[[');
      parts.raw = src.slice(at, i);
      k = { parts, raw: parts.raw, at: at0, to: i };
    }
    function or() { const a = and(); if (k.op !== '||') return a; next(); return { or: [a, or()] }; }
    function and() { const a = term(); if (k.op !== '&&') return a; next(); return { and: [a, and()] }; }
    function term() {
      if (k.raw === '!') { next(); return { not: term() }; }
      if (k.op === '(') { next(); const t = or(); if (k.op !== ')') no(k, `unexpected token \`${k.raw}', expected \`)'`); next(); return { group: t }; }
      if (k.op) no(k, `unexpected token \`${k.raw}' in conditional command`);
      if (!isWord()) no(k);
      const x = k;
      next();
      if (ONE.test(x.raw)) { if (!isWord()) no(k, `unexpected argument \`${k.raw}' to conditional unary operator`); const y = k; next(); return { one: x.raw, x: y.parts }; }
      if (TWO.test(k.raw)) {
        const op = k.raw;
        if (op === '=~') pattern(); else next();
        if (!isWord()) no(k, `unexpected argument \`${k.raw}' to conditional binary operator`);
        const y = k;
        next();
        return { two: op, x: x.parts, y: y.parts };
      }
      if (k.raw !== ']]' && k.op !== '&&' && k.op !== '||' && k.op !== ')') no(k, `unexpected token \`${k.raw}', conditional binary operator expected`);
      return { one: '-n', x: x.parts, bare: true };
    }
    next();
    const tree = or();
    if (k.raw !== ']]') { const at = { ...k }; line(before); no(at, `syntax error in conditional expression: unexpected token \`${k.raw}'`); }
    return { tree, end: k.to };
  }

  // What to do: a list of { op, cmds, not, bg }, pipelines with what stands before each (; && ||). A command is
  // { words, env, io }, or has a kind: sub ( … ), group { … }, if, for, count (for with ((…))), while, case, sum, cond and def
  function parse(src, start, end) {
    const t = lex(src, start, end), open = [], warn = t.filter((k) => k.open);
    let i = 0;
    const is = (...ops) => t[i] && t[i].op && ops.includes(t[i].op), at = (...w) => t[i] && w.includes(t[i].raw);
    const more = () => { const [what, line] = open[open.length - 1] || []; return new More(what, line); };
    const oops = () => { const k = t[i]; throw new Syntax(k?.line ?? (t[t.length - 1]?.line || start), `syntax error near unexpected token \`${!k || k.op === '\n' ? 'newline' : k.op || k.raw}'`); };
    const expect = (w) => { if (!t[i]) throw more(); if (t[i].raw !== w && t[i].op !== w) oops(); return t[i++]; };
    const begin = (n = 1) => { open.push([t[i].op || t[i].raw, t[i].line]); i += n; }, finish = (w) => { expect(w); open.pop(); };
    const blank = () => { while (is('\n')) i++; };
    function list(none) { // up to one of the words that close something, or a ) or ;;. none: there may be nothing in it
      const out = [], inner = open.length;
      let op = ';';
      for (;;) {
        blank();
        if (!t[i]) { if (inner || op !== ';') throw more(); return out; }
        if (is(')', ';;', ';&', ';;&') || CLOSES.test(t[i].raw || '')) { if (!inner || op !== ';' || (!none && !out.length)) oops(); return out; }
        const p = { op, not: false, cmds: [], line: t[i].line };
        while (at('!')) { p.not = !p.not; i++; }
        if (!(p.not && (!t[i] || is('\n', ';')))) p.cmds.push(command());
        while (is('|', '|&')) { if (is('|&')) p.cmds[p.cmds.length - 1].both = true; i++; blank(); if (!t[i]) throw more(); p.cmds.push(command()); }
        out.push(p);
        if (is('&&', '||')) { op = t[i++].op; blank(); if (!t[i]) throw more(); continue; }
        op = ';';
        if (is('&')) { p.bg = true; i++; } else if (is(';')) i++;
        else if (t[i] && !is('\n', ')', ';;', ';&', ';;&') && !CLOSES.test(t[i].raw || '')) oops();
      }
    }
    function redirects(io) {
      while (t[i] && (t[i].fd != null || REDIRECT.has(t[i].op))) {
        let k = t[i];
        const r = { fd: k.fd ?? null };
        if (k.fd != null) k = t[++i];
        r.op = k.op;
        if (!t[i + 1] || t[i + 1].op) { i++; oops(); }
        r.word = t[++i].parts;
        r.body = k.body;
        io.push(r);
        i++;
      }
    }
    function command() {
      if (!t[i]) throw more();
      const { line } = t[i], big = compound();
      if (!big) return simple(line);
      const c = { ...big, line, io: [] };
      redirects(c.io);
      return c;
    }
    const body = () => { blank(); expect('do'); const l = list(); finish('done'); return l; };
    function define(name) {
      blank();
      if (!t[i]) throw more();
      const { line } = t[i], from = i, c = compound(), io = [];
      if (!c || c.kind === 'def') { i = from; oops(); }
      redirects(io);
      return { kind: 'def', name, body: { ...c, line, io } };
    }
    function compound() {
      const k = t[i], w = k.raw;
      if (k.sum != null) { i++; return { kind: 'sum', text: k.sum }; }
      if (k.cond) { i++; return { kind: 'cond', test: k.cond }; }
      if (is('(')) { begin(); const l = list(); finish(')'); return { kind: 'sub', list: l }; }
      if (w === '{') { begin(); const l = list(); finish('}'); return { kind: 'group', list: l }; }
      if (w === 'if') {
        const arms = [];
        begin(0);
        let other = null;
        do { i++; const test = list(); expect('then'); arms.push([test, list()]); } while (at('elif'));
        if (at('else')) { i++; other = list(); }
        finish('fi');
        return { kind: 'if', arms, other };
      }
      if (w === 'while' || w === 'until') { begin(); const test = list(); expect('do'); const l = list(); finish('done'); return { kind: 'while', test, body: l, until: w === 'until' }; }
      if (w === 'for') {
        begin();
        if (!t[i]) throw more();
        const n = t[i];
        if (n.sum != null) {
          const three = n.sum.split(';');
          if (three.length !== 3) throw new Syntax(n.line, `syntax error: ${three.length < 3 ? 'arithmetic expression required' : "`;' unexpected"}`, `syntax error: \`((${n.sum}))'`);
          i++;
          if (is(';')) i++;
          return { kind: 'count', three, body: body() };
        }
        if (n.op) oops();
        i++;
        let words = null;
        blank();
        if (at('in')) { i++; words = []; while (t[i] && !t[i].op) words.push(t[i++].parts); if (is(';')) i++; else if (t[i] && !is('\n')) oops(); } else if (is(';')) i++;
        return { kind: 'for', name: n.raw, words, body: body() };
      }
      if (w === 'case') {
        begin();
        if (!t[i]) throw more();
        if (t[i].op) oops();
        const what = t[i++].parts, arms = [];
        blank();
        expect('in');
        for (;;) {
          blank();
          if (!t[i]) throw more();
          if (at('esac')) break;
          if (is('(')) i++;
          const fits = [];
          do { if (fits.length) i++; if (!t[i]) throw more(); if (t[i].op) oops(); fits.push(t[i++].parts); } while (is('|'));
          expect(')');
          const l = list(true), stop = is(';;', ';&', ';;&') ? t[i++].op : null;
          arms.push({ fits, list: l, stop });
          if (!stop) break;
        }
        finish('esac');
        return { kind: 'case', what, arms };
      }
      if (w === 'select' || w === 'coproc' || w === 'time') throw new Wrong(`\`${w}' is not in this practice shell`);
      if (w === 'function') { i++; if (!t[i]) throw more(); const name = t[i++].raw; if (is('(')) { i++; expect(')'); } return define(name); }
      if (w && t[i + 1]?.op === '(' && t[i + 2]?.op === ')' && !/^[A-Za-z_]\w*\+?=$/.test(w)) { i += 3; return define(w); }
      return null;
    }
    function inside1(k) { const l = []; i++; for (;;) { blank(); if (!t[i]) throw new More(')', k.line); if (is(')')) break; if (t[i].op) oops(); const { parts, line } = t[i++], { raw } = parts; if (/^\[[^\]]+\]=.*\{/.test(raw)) { while (t[i]?.parts?.raw === '') i++; l.push(Object.assign(again1(raw, line), { raw })); } else l.push(parts); } i++; return l; } // the words of name=( … ). No braces after [3]=
    function simple(line) {
      const cmd = { env: [], words: [], io: [], line }, done = new Set();
      let again = true; // whether the next word may be an alias
      for (let k; (k = t[i]);) {
        if (k.fd != null || REDIRECT.has(k.op)) { redirects(cmd.io); continue; }
        if (k.op) break;
        const set = !cmd.words.length && k.raw.match(/^([A-Za-z_]\w*)(\[[^\]]*\])?(\+?)=/);
        i++;
        if (set) {
          const v = { name: set[1], index: set[2]?.slice(1, -1), more: !!set[3], parts: again1(k.raw.slice(set[0].length), k.line), raw: k.raw };
          if (is('(') && t[i].at === k.to && k.raw === set[0]) v.list = inside1(k);
          cmd.env.push(v);
          continue;
        }
        if (again && alias.has(k.raw) && !done.has(k.raw) && !(k.from || []).includes(k.raw)) {
          const text = alias.get(k.raw);
          done.add(k.raw);
          t.splice(--i, 1, ...lex(text).map((x) => ({ ...x, line: k.line, from: [...(k.from || []), k.raw] })));
          again = /\s$/.test(text) ? 3 : 2; // a second one only if this ends in a space
          continue;
        }
        // declare -a l=(1 2), and the same after local, export and readonly
        if (DECLARES.test(cmd.words[0]?.raw) && /^[A-Za-z_]\w*\+?=$/.test(k.raw) && is('(') && t[i].at === k.to) { const l = inside1(k); cmd.words.push(Object.assign([...k.parts], { list: l, raw: `${k.raw}(${l.map((w) => w.raw).join(' ')})` })); continue; }
        cmd.words.push(k.parts);
        again = again === 3;
      }
      if (!cmd.words.length && !cmd.env.length && !cmd.io.length) oops();
      return cmd;
    }
    const all = list();
    if (t[i]) oops();
    all.warn = warn;
    return all;
  }
  // several lines as the one the history keeps: a ; where a line ended, unless that would be wrong there
  function flat(text) {
    if (!text.includes('\n')) return text;
    let t;
    try { t = lex(text); } catch { return text; }
    if (t.some((k) => k.body)) return text;
    let out = '', deep = 0, last = null, gap = false;
    for (const k of t) {
      if (k.op === '\n') { gap = !!last; continue; }
      const open = last && (/^(\||\|&|&&|\|\||;;|;&|;;&|\(|;|&)$/.test(last.op || '') || /^(do|then|else|elif|if|while|until|in|\{|!)$/.test(last.raw || '') || last.pattern);
      if (gap) out += (open ? ' ' : '; ') + text.slice(text.lastIndexOf('\n', k.at - 1) + 1, k.at); else if (last && k.at > last.to) out += ' ';
      gap = false;
      if (k.op === '(') deep++;
      if (k.op === ')') { k.pattern = !deep || last?.op === '('; if (deep) deep--; } // of case, or of name()
      out += k.cond ? text.slice(k.at, k.to).replace(/\n/g, ' ') : text.slice(k.at, k.to);
      last = k;
    }
    return out;
  }

  /* ------------------------------------------------------------------
     What a word turns into: ~, variables, commands, sums, then wildcards.
     \0 before a letter: it was in quotes, so it is no wildcard
     ------------------------------------------------------------------ */
  const homeOf = (name) => (read('/etc/passwd').split('\n').find((l) => l.startsWith(`${name}:`)) || '').split(':')[5];
  const tilde = (s) => s.replace(/^~([\w-]*)(?=\/|$)/, (all, name) => (name ? homeOf(name) ?? all : sh.vars.get('HOME') ?? HOME));
  // what a name stands for. Lists are kept apart from the rest, and a list without a number is its first one
  const SPECIAL = new Map(Object.entries({
    '?': () => String(sh.code), $: () => String(sh.pid), '!': () => (sh.last ? String(sh.last) : undefined), BASHPID: () => String(sh.me.pid), PPID: () => String(procs.has(sh.me.ppid) ? sh.me.ppid : 1), '#': () => String(sh.args.length - 1), '-': () => 'abefhikmnprtuvxBCEHPTsc'.replace(/./g, (c) => (sh.on[c] && c !== 'P' ? c : /[hB]/.test(c) || (sh.typing && /[imHs]/.test(c)) ? c : '')),
    _: () => sh.final, LINENO: () => String(sh.line - sh.from), RANDOM: () => String(Math.floor(Math.random() * 32768)), SECONDS: () => String(Math.floor((clock() - born) / 1000)), UID: () => String(sh.uid), EUID: () => String(sh.uid), HOSTNAME: () => HOST, BASH_VERSION: () => BASH, FUNCNAME: () => sh.calls[sh.calls.length - 1],
  }));
  const valued = (name) => (SPECIAL.has(name) ? SPECIAL.get(name)() : /^\d/.test(name) ? sh.args[name] : sh.lists.has(name) ? sh.lists.get(name)[0] : sh.vars.get(name));
  function assign(name, v, at) { // at: a place in a list
    if (sh.fixed.has(name)) throw new Bad(`${name}: readonly variable`);
    if (Array.isArray(v)) { sh.lists.set(name, v); sh.vars.delete(name); return; }
    if (at == null && !sh.lists.has(name)) { sh.vars.set(name, v); return; }
    if (!sh.lists.has(name)) { sh.lists.set(name, sh.vars.has(name) ? [sh.vars.get(name)] : []); sh.vars.delete(name); }
    const l = sh.lists.get(name), n = at == null ? 0 : at < 0 ? l.length + at : at;
    if (n < 0) throw new Wrong(`${name}[${at}]: bad array subscript`);
    l[n] = v;
  }
  const full = (l) => l.filter(() => true), hollow = new WeakSet(); // without the holes. hollow: lists that were only declared
  const unset = (name, fatal = true) => { if (sh.on.u) throw new Bad(`${/^\d/.test(name) ? `$${name}` : name}: unbound variable`, fatal); };
  async function valueOf(p, s, io) {
    if (p.k === '(') return (await output(p.list, s, io)).replace(/\n+$/, '').replace(/\0/g, '');
    if (p.k === '<') { const kids = disk.kids.get('dev').kids.get('fd').kids, n = String(63 - (sh.pipes++ % 50)); kids.set(n, node('-', { data: await output(p.list, s, io) }, { uid: sh.uid, days: 0 })); return `/dev/fd/${n}`; }
    if (p.k === '#') return String(sum((await expand(document(p.v.replace(/"/g, '')), s, io, true)).join('')));
    const [, count, name, , index, rest = ''] = p.v.match(/^([#!]?)([A-Za-z_]\w*|\d+|[?$!#@*-])(\[([^\]]*)\])?((?::?[-+=?]|##?|%%?|\/|:|\^\^?|,,?|@)[\s\S]*)?$/) || p.v.match(/^()([#!?$-])()()()$/) || [];
    if (!name) throw new Bad(`\${${p.v}}: bad substitution`);
    if (name === '@' || name === '*' || index === '@' || index === '*') { // all the arguments, or a whole list: one after the other, or in one piece
      let l = name === '@' || name === '*' ? sh.args.slice(1) : sh.lists.get(name) || (sh.vars.has(name) ? [sh.vars.get(name)] : []);
      if (count === '#') { if (index && (sh.lists.has(name) ? !l.length && hollow.has(l) : !sh.vars.has(name))) unset(name, false); return String(full(l).length); }
      if (count === '!' && index) return p.q && index === '*' ? Object.keys(l).join(' ') : { all: Object.keys(l) };
      const [, from, , many] = rest.match(/^:([^:]*)(:([\s\S]*))?$/) || [];
      if (from != null) { const a = Number(sum(from)), whole = /[@*]/.test(name) ? [sh.args[0], ...l] : l, b = a < 0 ? whole.length + a : a; l = Object.entries(whole).filter(([i]) => +i >= b).map(([, v]) => v).slice(0, many == null ? undefined : Number(sum(many))); } else if (rest) l = await Promise.all(full(l).map((v) => changed(v, rest, s, io)));
      l = full(l);
      if ((name === '@' || index === '@') && p.q) return { all: l };
      const by = sh.vars.get('IFS') ?? ' ';
      return p.q ? l.join(by[0] ?? '') : { all: l };
    }
    let v = index != null ? (sh.lists.get(name) || [sh.vars.get(name)]).at(Number(sum((await expand(document(index), s, io, true)).join('')))) : valued(name);
    if (count === '!') v = /^\w+$/.test(v || '') ? valued(v) : undefined;
    if (count === '#') { if (v == null && (index == null || !(sh.lists.has(name) || sh.vars.has(name)))) unset(index == null ? name : `${name}[${index}]`); return String([...(v || '')].length); }
    const op = rest.match(/^:?[-+=?]/)?.[0], other = rest.slice(op?.length);
    if (op) {
      const none = v == null || (op[0] === ':' && v === '');
      if (/[-+=]$/.test(op)) { // ${name:-something else}: its words, if it comes to that
        if (op.endsWith('+') ? none : !none) return op.endsWith('+') ? '' : v;
        const { parts } = word(other, 0, true);
        if (!op.endsWith('=')) return parts;
        if (!/^[A-Za-z_]/.test(name)) throw new Bad(`$${name}: cannot assign in this way`);
        assign(name, v = (await expand(parts, s, io, true)).join(''));
        return v;
      }
      if (none) throw new Bad(`${name}: ${(await expand(word(other, 0, true).parts, s, io, true)).join('') || `parameter ${op[0] === ':' ? 'null or ' : ''}not set`}`, true);
      return v;
    }
    if (v == null) unset(index == null ? name : `${name}[${index}]`);
    return rest ? changed(v ?? '', rest, s, io) : v ?? '';
  }
  async function changed(v, how, s, io) { // ${name%.txt} and its like
    const [, op, other] = how.match(/^(##?|%%?|\/|:|\^\^?|,,?|@)([\s\S]*)$/), marked = async (text) => (await expand(word(text, 0, true).parts, s, io, 'marked')).join('');
    if (op === ':') {
      const [, a, , b] = other.match(/^([^:]*)(:([\s\S]*))?$/), n = async (x) => Number(sum((await expand(document(x), s, io, true)).join(''))), l = [...v], from = await n(a), many = b == null ? null : await n(b);
      if (from < -l.length) return '';
      return l.slice(from, many == null ? undefined : many < 0 ? l.length + many : (from < 0 ? l.length + from : from) + many).join('');
    }
    if (/^[\^,]/.test(op)) { const to = (x) => (op[0] === '^' ? x.toUpperCase() : x.toLowerCase()); return op.length > 1 ? to(v) : to(v.slice(0, 1)) + v.slice(1); }
    if (op === '@') return other === 'Q' ? single(v) : other === 'U' ? v.toUpperCase() : other === 'L' ? v.toLowerCase() : v;
    if (op[0] === '/') {
      const [, kind, from, , to = ''] = other.match(/^([/#%]?)((?:[^\\/]|\\[\s\S])*)(\/([\s\S]*))?$/) || [null, '', other], re = from && globRe(await marked(from)).source.slice(1, -1), by = to && (await expand(word(to, 0, true).parts, s, io, true)).join('');
      return re ? v.replace(new RegExp(kind === '#' ? `^(?:${re})` : kind === '%' ? `(?:${re})$` : `(?!$)(?:${re})`, kind === '/' ? 'g' : ''), () => by) : v;
    }
    const re = globRe(await marked(other)), n = [...Array(v.length + 1).keys()], long = op.length > 1;
    const cut = op[0] === '#' ? (long ? n.reverse() : n).find((k) => re.test(v.slice(0, k))) : (long ? n : n.reverse()).find((k) => re.test(v.slice(k)));
    return cut == null ? v : op[0] === '#' ? v.slice(cut) : v.slice(0, cut);
  }
  // where a text comes apart: at IFS, which is blanks unless a script says otherwise. A comma in it keeps empty places, blanks don't
  function apart(text, most = Infinity) {
    const ifs = sh.vars.get('IFS') ?? ' \t\n', safe = (c) => c.replace(/[\\\]^-]/g, '\\$&'), soft = safe(ifs.replace(/[^ \t\n]/g, '')), hard = safe(ifs.replace(/[ \t\n]/g, ''));
    if (!ifs) return [[text], null];
    const one = [soft && hard && `[${soft}]*[${hard}][${soft}]*`, !soft && hard && `[${hard}]`, soft && `[${soft}]+`].filter(Boolean).join('|');
    if (most === Infinity) return [text.split(new RegExp(`(${one})`)), hard && new RegExp(`[${hard}]`)];
    // for read: so many pieces, and the last one takes all that's left
    let rest = soft ? text.replace(new RegExp(`^[${soft}]+`), '') : text;
    const list = [], re = new RegExp(one);
    for (let m; list.length < most - 1 && rest && (m = rest.match(re));) { list.push(rest.slice(0, m.index)); rest = rest.slice(m.index + m[0].length); }
    if (soft) rest = rest.replace(new RegExp(`[${soft}]+$`), '');
    if (hard && !soft) { const m = rest.match(new RegExp(`^([^${hard}]*)[${hard}]$`)); if (m) [, rest] = m; }
    list.push(rest);
    return [list];
  }
  // one: a value for a variable, which isn't split up and has no wildcards. 'marked': a pattern, so what was in quotes stays marked
  async function expand(parts, s, io, one) {
    const fields = [];
    let f = null;
    const add = (text, q) => { f ??= { t: '' }; f.t += q ? text.replace(/[*?[\]\\!^-]/g, '\0$&') : text; };
    const loose = (text) => { const [bits, hard] = apart(text); bits.forEach((bit, i) => { if (i % 2) { if (f || (hard && hard.test(bit))) fields.push(f || { t: '' }); f = null; } else if (bit) add(bit, false); }); };
    parts = [...parts];
    for (let n = 0; n < parts.length; n++) {
      const p = parts[n];
      if (p.k === 't') { const text = n || p.q ? p.v : one ? p.v.split(':').map(tilde).join(':') : tilde(p.v); if (p.loose && !one) loose(text); else add(text, p.q); continue; }
      const v = await valueOf(p, s, io);
      if (v.all) { // "$@": each stays in one piece, and none at all is nothing
        if (one) add(v.all.join(' '), p.q || one === true);
        else if (!v.all.length && p.q && f?.t === '' && !parts[n + 1] && parts.slice(0, n).every((x) => x.k === 't' && !x.v)) f = null;
        else v.all.forEach((a, i) => { if (i && f) { fields.push(f); f = null; } if (p.q) add(a, true); else loose(a); });
        continue;
      }
      if (Array.isArray(v)) { parts.splice(n + 1, 0, ...v.map((x) => ({ ...x, q: x.q || p.q, loose: !x.q && !p.q }))); if (p.q) add('', true); continue; }
      if (p.q || one) add(v, p.q || one === true); else loose(v);
    }
    if (f) fields.push(f);
    const plain = (x) => x.replace(/\0/g, '');
    if (one) return fields.map((x) => (one === 'marked' ? x.t : plain(x.t)));
    return fields.flatMap((x) => { const hits = !sh.on.f && WILD.test(x.t) ? glob(x.t) : []; return hits.length ? hits : [plain(x.t)]; });
  }
  // A \0 stands before what was quoted. A \ that is still there came out of a variable, and quotes too
  const WILD = /^(?:[\0\\][^]|[^\0\\*?[])*[*?[]/;
  const SET1 = /\[:\w+:\]|[\0\\][\s\S]|(?!\[:\w+:\])[^\]\0\\]/.source, GLOB = new RegExp(`[\\0\\\\]([\\s\\S])|\\[([!^]|(?![!^]))(\\](?:${SET1})*|(?:${SET1})+)\\]|([*?])|([\\s\\S])`, 'g');
  function globRe(pattern) {
    const out = pattern.replace(GLOB, (_, lit, not, set, wild, c) => (wild ? (wild === '*' ? '[^]*' : '[^]') : set ? `[${not ? '^' : ''}${among(set)}]` : (lit ?? c).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')));
    return new RegExp(`^${out}$`, 'u');
  }
  function among(set) { // what stands between [ and ]: letters, a-z, [:digit:]
    const all = set.match(/\[:\w+:\]|[\0\\]?[\s\S]/g), bare = (c) => c.replace(/^[\0\\](?=[^])/, ''), out = (c) => c.replace(/[\\\]^[-]/, '\\$&');
    let re = '';
    for (let i = 0; i < all.length; i++) {
      const a = bare(all[i]), to = all[i + 1] === '-' && all[i + 2];
      if (a.length > 1) re += LETTERS[a.slice(2, -2)] || '';
      else if (to) { if (a <= bare(to)) re += `${out(a)}-${out(bare(to))}`; i += 2; } else re += out(a);
    }
    return re;
  }
  const CLASS = { alpha: 'a-zA-Z', digit: '0-9', alnum: 'a-zA-Z0-9', upper: 'A-Z', lower: 'a-z', space: ' \t\n\r\f\v', blank: ' \t', punct: '!-/:-@[-`{-~', xdigit: '0-9A-Fa-f' };
  const LETTERS = { ...CLASS, lower: 'a-zß-öø-ÿα-ωа-яё', upper: 'A-ZÀ-ÖØ-ÞΑ-ΩА-ЯЁ' }; // in patterns é and я are letters too, only not for tr
  LETTERS.alnum = `${LETTERS.alpha = `${LETTERS.lower}${LETTERS.upper}Ā-ʯ`}0-9`;
  const classes = (set) => set.replace(/\[:(\w+):\]/g, (all, c) => LETTERS[c] ?? all);
  function glob(pattern) { // the paths it fits, in order. A name that starts with a dot has to be asked for
    let found = [pattern.match(/^\/*/)[0]];
    for (const part of pattern.match(/[^/]+\/*/g) || []) {
      const p = part.replace(/\/+$/, ''), wild = WILD.test(p), end = wild && part !== p ? '/' : part.slice(p.length), re = wild && globRe(p), text = p.replace(/[\0\\]([^])/g, '$1');
      found = found.flatMap((base) => {
        try {
          const at = get(base || '.');
          if (at.type !== 'd') return [];
          const names = wild ? inside(at).map(([n]) => n).filter((n) => (n[0] !== '.' || text[0] === '.') && re.test(n)) : text === '..' || text === '.' || at.kids.has(text) ? [text] : [];
          return names.filter((n) => !end || get(base + n).type === 'd').map((n) => base + n + end);
        } catch { return []; }
      });
    }
    return found;
  }
  // $(( … )) and (( … )): whole numbers of 64 bits, as bash has them, with everything C can do to them
  function sum(text, path = []) { // path: the sums this one is in, when a variable has one in it
    text = text.trimStart();
    if (!text) return 0n;
    const fit = (n) => BigInt.asIntN(64, n), OPER = /^(<<=|>>=|\*\*|\+\+|--|<=|>=|==|!=|&&|\|\||<<|>>|[-+*/%&|^]=|[-+*/%<>=!~&|^?:,()])/;
    let i = 0, from = 0, tok = null, was = null, name, num, read1 = 0, first = null, off = 0; // off: this side doesn't count, as after 0 &&
    const no = (what, at = from, all = text) => { throw new Bad(`${all}: ${what} (error token is "${all.slice(at)}")`); }, odd = (what) => no(`arithmetic syntax error${what}`);
    function number(s, all) {
      const [, base, digits] = s.match(/^(\d+)#(.*)$/) || [null, /^0x/i.test(s) ? 16 : /^0\d/.test(s) ? 8 : 10, s.replace(/^0x/i, '')], by = BigInt(base);
      if (by < 2n || by > 64n) no('invalid arithmetic base', from, all);
      let n = 0n;
      for (const c of digits) {
        const d = /\d/.test(c) ? +c : /[a-z]/.test(c) ? c.charCodeAt(0) - 87 : /[A-Z]/.test(c) ? c.charCodeAt(0) - (by > 36n ? 29 : 55) : c === '@' ? 62 : c === '_' ? 63 : 64;
        if (BigInt(d) >= by) no('value too great for base', from, all);
        n = n * by + BigInt(d);
      }
      return fit(n);
    }
    function next() {
      was = tok;
      read1++;
      while (/\s/.test(text[i] || '')) i++;
      if (i >= text.length) { tok = null; return; }
      from = i;
      const rest = text.slice(i);
      let m;
      if ((m = rest.match(/^[A-Za-z_]\w*(\[[^\]]*\])?/))) {
        tok = 'name'; [name] = m; i += m[0].length;
        const ahead = i + text.slice(i).match(/^(\s*[A-Za-z_]\w*(\[[^\]]*\])?)*\s*/)[0].length; // bash looks at the next one already, and past a name at the one after it
        const digits = text.slice(ahead).match(/^\d[\w#@]*/)?.[0], here = from;
        from = ahead;
        if (digits) number(digits, text.slice(0, ahead + digits.length)); else if (ahead < text.length && !OPER.test(text.slice(ahead))) odd(': invalid arithmetic operator');
        from = here;
        return;
      }
      if ((m = rest.match(/^\d[\w#@]*/))) { tok = 'number'; i += m[0].length; num = number(m[0], text.slice(0, i)); return; }
      if (!(m = rest.match(OPER))) odd(!tok || !/^(name|number|\)|post.*)$/.test(tok) ? ': operand expected' : ': invalid arithmetic operator');
      [tok] = m;
      if (tok === '++' || tok === '--') { if (was === 'name') tok = `post${tok}`; else if (!/^..\s*[A-Za-z_]/.test(rest)) [tok] = tok; }
      i += tok.length > 3 ? 2 : tok.length;
    }
    const at = (n) => { const [, key, index] = n.match(/^(\w+)(?:\[([^\]]*)\])?$/); return [key, index == null ? undefined : Number(sum(index.replace(/^\$\{?(\w+)\}?$/, '$1'), [...path, { text, from }]))]; };
    function look(n, start = from) { // what the variable has in it counts as a sum too
      if (off) return 0n;
      const [key, index] = at(n), v = index == null ? valued(key) : sh.lists.get(key)?.at(index);
      if (v == null) { unset(key); return 0n; }
      if (v) first ??= start;
      if (/^\s*-?[1-9]\d{0,17}\s*$/.test(v)) return BigInt(v.trim());
      const way = [...path, { text, from: start, first }];
      if (way.length > 60) { // round and round: bash gives up in the 1024th, at the first variable there
        let p = 1, k = 1023;
        while (p < 30 && !way.slice(30).every((w, j) => w.text === way[30 + j - p].text && w.from === way[30 + j - p].from)) p++;
        while (k > 60) k -= p;
        no('expression recursion level exceeded', way[k].first, way[k].text);
      }
      return sum(v, way);
    }
    const save = (n, v) => { if (!off) { const [key, index] = at(n); assign(key, String(v), index); } return v; };
    const DO = {
      '*': (a, b) => a * b, '+': (a, b) => a + b, '-': (a, b) => a - b, '<<': (a, b) => a << (b & 63n), '>>': (a, b) => a >> (b & 63n), '&': (a, b) => a & b, '^': (a, b) => a ^ b, '|': (a, b) => a | b,
      '<': (a, b) => BigInt(a < b), '<=': (a, b) => BigInt(a <= b), '>': (a, b) => BigInt(a > b), '>=': (a, b) => BigInt(a >= b), '==': (a, b) => BigInt(a === b), '!=': (a, b) => BigInt(a !== b), '/': (a, b) => a / b, '%': (a, b) => a % b,
    };
    const divide = (op, a, b, after) => { if ((op === '/' || op === '%') && !b) { if (off) return 0n; while (/\s/.test(text[after] || '')) after++; no('division by 0', after); } return fit(DO[op](a, b)); };
    const LEVEL = [['|'], ['^'], ['&'], ['==', '!='], ['<', '<=', '>', '>='], ['<<', '>>'], ['+', '-'], ['*', '/', '%']];
    const quiet = (skip, what) => { if (skip) off++; try { return what(); } finally { if (skip) off--; } };
    function comma() { let v = set(); while (tok === ',') { next(); v = set(); } return v; }
    function set() {
      const alone = tok === 'name' && read1, v = choose();
      if (tok !== '=' && !/^(<<|>>|[-+*/%&|^])=$/.test(tok || '')) return v;
      if (!alone || read1 !== alone + 1) no('attempted assignment to non-variable');
      const n = name, op = tok.slice(0, -1);
      next();
      if (!tok) odd(': operand expected');
      const w = set();
      return save(n, op ? divide(op, v, w, from) : w);
    }
    function choose() {
      const v = or();
      if (tok !== '?') return v;
      next();
      if (!tok) no('expression expected');
      const a = quiet(!v, comma);
      if (tok !== ':') no("`:' expected for conditional expression");
      next();
      if (!tok) no('expression expected');
      const b = quiet(!!v, choose);
      return v ? a : b;
    }
    function or() { let v = and(); while (tok === '||') { next(); const w = quiet(!!v, and); v = BigInt(!!(v || w)); } return v; }
    function and() { let v = level(0); while (tok === '&&') { next(); const w = quiet(!v, () => level(0)); v = BigInt(!!(v && w)); } return v; }
    function level(n) {
      if (n === LEVEL.length) return power();
      let a = level(n + 1);
      while (LEVEL[n].includes(tok)) { const op = tok, after = i; next(); a = divide(op, a, level(n + 1), after); }
      return a;
    }
    function power() {
      let a = one();
      if (tok === 'name' && !/^\s*=(?!=)/.test(text.slice(i))) look(name); // it can't stand here, but bash looks what is in it before it says so
      while (tok === '**') { next(); let b = power(); if (b < 0n) { if (!off) no('exponent less than 0'); b = 0n; } let v = 1n; for (let x = a; b; b >>= 1n, x = fit(x * x)) if (b & 1n) v = fit(v * x); a = v; }
      return a;
    }
    function one() {
      const t = tok;
      if (t === '!') { next(); return BigInt(!one()); }
      if (t === '~') { next(); return ~one(); }
      if (t === '-') { next(); return fit(-one()); }
      if (t === '+') { next(); return one(); }
      if (t === '++' || t === '--') { next(); const v = save(name, fit(look(name) + (t === '++' ? 1n : -1n))); tok = 'number'; next(); return v; }
      if (t === '(') { next(); const v = comma(); if (tok !== ')') no("missing `)'"); next(); return v; }
      if (t === 'number') { const v = num; next(); return v; }
      if (t !== 'name') odd(': operand expected');
      const n = name, start = from;
      next();
      if (tok === '=') return 0n; // it is about to get another
      const v = look(n, start);
      if (tok === 'post++' || tok === 'post--') { save(n, fit(v + (tok === 'post++' ? 1n : -1n))); tok = 'number'; next(); }
      return v;
    }
    next();
    if (!tok) return 0n;
    const v = comma();
    if (tok) odd(' in expression');
    return v;
  }

  /* ------------------------------------------------------------------
     Running it
     ------------------------------------------------------------------ */
  class Leave extends Error { constructor(code, says) { super(); this.exit = code; this.says = says; } } // exit, or -e
  class Return extends Error { constructor(code) { super(); this.exit = code; } } // out of a function
  class Jump extends Error { constructor(n, again, code = 0) { super(); this.n = n; this.again = again; this.code = code; } } // break and continue
  class Drop extends Error { constructor(fatal) { super(); this.fatal = fatal; } } // after a Bad word: the rest of what was read with it is off
  const history = [], log = [], BASH = '5.3.0(1)-release';
  const FIRST = { HOME, USER: 'mark', LOGNAME: 'mark', SHELL: '/bin/bash', PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'en_GB.UTF-8', TERM: 'xterm-256color', PWD: HOME }, main = {}; // main: the shell you type in
  let sh = main, exported = new Set(), alias = new Map(), ran = new Map(); // of the shell whose turn it is, see Jobs
  // What every shell and every script starts with. on: what set -euo pipefail turned on, by letter (P for pipefail)
  const fresh1 = () => ({ code: 0, on: {}, name: '', line: 0, funcs: new Map(), lists: new Map(), fixed: new Set(), calls: [], locals: [], loops: 0, deep: 0, traps: new Map(), pipes: 0, last: 0, jobs: [], plus: null, minus: null, kids: new Map(), read: 0, from: 0, lined: false });
  function blank(env = FIRST, uid = ME) {
    Object.assign(sh, fresh1(), { cwd: env.HOME, old: null, uid, umask: 0o022, args: ['bash'], typing: true, stack: [], vars: new Map(Object.entries({ ...env, PS1: '\\u@\\h:\\w\\$ ' })) });
    exported.clear();
    Object.keys(env).forEach((k) => exported.add(k));
  }
  // a new shell knows what ~/.bashrc says and nothing of the one before it
  async function begin() {
    task = top;
    dress(OURS);
    top.frames.splice(0).forEach(gone);
    blank(guest?.env, guest?.uid);
    if (FAR && !guest) return;
    const by = guest?.p || terminal();
    ourShell([guest ? '-bash' : 'bash']);
    Object.assign(sh.me, { ppid: by.pid, lead: true, at: clock() - (guest ? 0 : 3000) });
    await settle(guest);
  }
  async function settle(first) { // read ~/.bashrc. first: this shell is the one you log in with, and those read ~/.profile
    alias.clear();
    ran.clear();
    const was = log.length, home = sh.vars.get('HOME'), name = first ? ['.bash_profile', '.profile'].find((n) => seen(`${home}/${n}`)) : '.bashrc';
    try { await lines(read(`${home}/${name}`), { in: { text: '' }, out: screen, err: wrong }); } catch { /* it was deleted */ }
    log.length = Math.min(log.length, was);
    Object.assign(sh, { code: 0, name: '', line: 0 });
  }
  // sh is the shell you are in. A pipe's ends, $(…), jobs and scripts run in a copy of it
  const twin = () => [{ ...sh, copy: true, lent: true, vars: new Map(sh.vars), funcs: new Map(sh.funcs), lists: new Map([...sh.lists].map(([k, l]) => [k, l.slice()])), fixed: new Set(sh.fixed), locals: sh.locals.map((m) => new Map(m)), on: { ...sh.on }, traps: new Map([...sh.traps].filter(([, does]) => !does)) }, new Set(exported), new Map(alias), new Map(ran)];
  async function inCopy(what) {
    const mine = dressed();
    dress(twin());
    try { return await what(); } finally {
      const { code } = sh;
      dress(mine);
      sh.code = code;
    }
  }
  const screen = { tty: !host.plain, write: (s) => host.tty?.(s) }, wrong = { ...screen }, keys = { tty: !host.plain, text: '' };
  const pipe = (most = Infinity) => { // most: the lines that will be read. A moment after those the other end is gone, and who still writes then is stopped, as in a real pipe
    const bits = [];
    let size = 0, count = 0, full = 0;
    return {
      get text() { return bits.join(''); },
      write(s) {
        if (size > 1e6 || (full && (size > 65536 || performance.now() - full > 30))) throw new Leave(141);
        bits.push(s);
        size += s.length;
        if (most < Infinity && !full && (count += s.split('\n').length - 1) >= most) full = performance.now();
      },
    };
  };
  const wanted = (cmd) => { // by head -n 5
    const [name, ...w] = (cmd.words || []).map((p) => p.raw), l = w.join(' ');
    return name !== 'head' || !/^((-n ?|-)?\d+|)$/.test(l) ? Infinity : +(l.match(/\d+/) || [10])[0] || 1;
  };
  const left = (e) => { if (e instanceof Leave || e instanceof Return) return e.exit; if (e instanceof Jump) return 0; if (e instanceof Drop) return 1; throw e; }; // what ends a shell inside this one, and with which code

  /* ------------------------------------------------------------------
     Jobs. What you type runs in the shell itself, and every job beside it. Only one of them can have its
     turn: while it waits for something, a clock or a key, the others go on. sh, exported, alias and ran
     always belong to the one whose turn it is. Whoever wakes another does it with later(), so that it has
     a turn of its own
     ------------------------------------------------------------------ */
  const SIGNALS = 'HUP INT QUIT ILL TRAP ABRT BUS FPE KILL USR1 SEGV USR2 PIPE ALRM TERM STKFLT CHLD CONT STOP TSTP TTIN TTOU URG XCPU XFSZ VTALRM PROF WINCH IO PWR SYS'.split(' '), SIG = Object.fromEntries(SIGNALS.map((n, i) => [n, i + 1]));
  const FELL = { HUP: 'Hangup', INT: 'Interrupt', QUIT: 'Quit', ILL: 'Illegal instruction', TRAP: 'Trace/breakpoint trap', ABRT: 'Aborted', BUS: 'Bus error', FPE: 'Floating point exception', KILL: 'Killed', USR1: 'User defined signal 1', SEGV: 'Segmentation fault', USR2: 'User defined signal 2', PIPE: 'Broken pipe', ALRM: 'Alarm clock', TERM: 'Terminated', STKFLT: 'Stack fault', XCPU: 'CPU time limit exceeded', XFSZ: 'File size limit exceeded', VTALRM: 'Virtual timer expired', PROF: 'Profiling timer expired', IO: 'I/O possible', PWR: 'Power failure', SYS: 'Bad system call' };
  const core = (sig) => (/^(QUIT|ILL|TRAP|ABRT|BUS|FPE|SEGV)$/.test(sig) ? '(core dumped) ' : ''); // these leave a picture of the memory behind
  class Killed extends Error { constructor(who, sig) { super(); this.who = who; this.sig = sig; this.exit = 128 + SIG[sig]; } } // a signal ended this process
  class Into extends Error { constructor(open) { super(); this.open = open; } } // a program that is another shell to type in
  const procs = new Map(), tasks = new Set(), later = (what) => { setTimeout(what); }; // procs: what ps lists, by number
  const made = []; // the last jobs of the shell you type in, for the exercises
  let pids = 4206, task = null, since = 0, resting = null;
  // task: something that runs. frames: its processes, each started by the one before it. gate: a promise while it's stopped.
  // hit: the signal that ends it when it has its turn. idle: it waits, and needs no processor
  const newTask = (job = null) => { const t = { job, frames: [], gate: null, open: null, hit: null, no: null, idle: true }; tasks.add(t); return t; };
  const top = newTask(), OURS = [main, exported, alias, ran], dress = (c) => { [sh, exported, alias, ran] = c; }, dressed = () => [sh, exported, alias, ran];
  const asTop = (what) => (...a) => { const was = task, c = dressed(); task = top; dress(OURS); try { return what(...a); } finally { task = was; dress(c); } }; // from the page, whoever had a turn last
  const inner = (t) => t.frames[t.frames.length - 1];

  function begun(args, more) { // a new process
    const by = inner(task), p = { pid: ++pids, ppid: by?.pid || 1, uid: sh.uid, args, at: clock(), nice: by?.nice || 0, tty: by ? by.tty : 'pts/0', used: 0, task, sh: null, hits: [], deaf: new Set(by && [...by.deaf, ...[...by.sh?.traps || []].filter(([, does]) => !does).map(([n]) => n)]), ...more };
    procs.set(p.pid, p);
    host.changed?.();
    return p;
  }
  const reaper = (p) => { for (let q = procs.get(p.ppid); q; q = procs.get(q.ppid)) if (q.reaps) return q.pid; return 1; };
  function gone(p) { // and whoever it started belongs to systemd from now on, the one of the same user
    if (!procs.delete(p.pid)) return;
    const to = reaper(p);
    procs.forEach((q) => { if (q.ppid === p.pid) q.ppid = to; });
    host.changed?.();
  }
  const ourShell = (args) => { const p = begun(args, { sh, typed: true }); task.frames.push(p); Object.assign(sh, { me: p, pid: p.pid }); };
  // a copy of the shell with a process of its own: an end of a pipe, ( … ), or what an & is after. Gives back the exit code
  async function as(p, what) {
    if (p.fell) return 128 + SIG[p.fell]; // before it could start
    task.frames.push(p);
    Object.assign(sh, { me: p });
    if (!p.lone) p.sh = sh;
    let code;
    try { code = await what(p); } catch (e) {
      if (!(e instanceof Killed) || e.who !== p) throw e;
      p.fell = e.sig;
      code = e.exit;
    } finally { left1(p); }
    fallen();
    return code;
  }
  function left1(p) {
    const { frames } = task;
    frames.length = frames.indexOf(p);
    if (task.hit?.who === p) task.hit = null;
    gone(p);
  }
  function fallen() { const by = inner(task); if (by?.fell) throw new Killed(by, by.fell); } // what waited for the last one was ended meanwhile, and does no more
  // a program is a process too. When there is nothing else to a job or to the end of a pipe, it takes the place of that
  async function forked(args, what, err, last) {
    const by = inner(task);
    if (by.lone || last) { Object.assign(by, { args, lone: false }); return what(by); }
    const p = begun(args);
    let code, on = null;
    task.frames.push(p);
    try { code = await what(p); } catch (e) {
      if (!(e instanceof Killed) || e.who !== p) throw e;
      if (by.passes) on = e.sig; // sudo ends by the same signal
      else if (err && !sh.hush && !/^(INT|PIPE)$/.test(e.sig)) err.write(`${e.sig === 'TERM' ? '' : `${me()}: ${p.pid} `}${FELL[e.sig].padEnd(27)}${core(e.sig)}${sh.now ? written([{ cmds: [sh.now] }]) : args.join(' ')}\n`);
      code = e.exit;
    } finally { left1(p); }
    fallen();
    if (on) throw new Killed(by, on);
    return code;
  }

  // Waits for something, and the others have a turn meanwhile. A signal can end that, and what is stopped stays here until it may go on
  async function away(what, idle = true) {
    const t = task, mine = dressed(), struck = () => { const { hit: h } = t; t.hit = null; if (h) throw h; };
    let out, bad;
    if (!t.gate) struck();
    tick();
    t.idle = idle;
    try { out = await Promise.race([typeof what === 'function' ? what() : what, new Promise((_, no) => { t.no = no; })]); } catch (e) { bad = e; }
    while (t.gate) await t.gate;
    tick();
    Object.assign(t, { idle: false, no: null });
    task = t;
    dress(mine);
    since = performance.now();
    struck();
    if (bad) throw bad;
    return out;
  }
  const isFront = (t) => t === top || !!t.job?.front, share = (p) => 1.25 ** -(p?.nice || 0);
  async function breathe() { // now and then the page has its turn, and the other jobs. One in the background does little at a time, for the page to stay smooth
    const front = isFront(task);
    if (resting) await away(resting);
    if (task.hit || task.gate || performance.now() - since > (front ? 24 : 8 * Math.min(1, share(task.frames[0])))) await away(new Promise((go) => { setTimeout(go, front ? 0 : 24); }), false);
  }
  const nap = (ms) => { let t; return away(new Promise((go) => { t = setTimeout(go, Math.min(ms, 2 ** 31 - 1)); })).finally(() => clearTimeout(t)); };
  async function typed(how) { // the next line from the keyboard. Only what is in front can have it: a job in the background is stopped until fg
    for (;;) {
      if (!host.read || task.job?.done) return null;
      while (!isFront(task)) { stopJob(task.job); await away(); }
      const l = await away(() => host.read(how));
      if (l !== undefined) return l; // or else it was stopped meanwhile
    }
  }
  // The processor's time goes to those who want it, less to one that is nicer. The three numbers of uptime are how many that were
  let ticked = performance.now();
  const load = [0, 0, 0];
  function tick() {
    const now = performance.now(), ms = now - ticked, want = [...tasks].filter((t) => !t.idle && !t.gate && t.frames.length).map(inner), all = want.reduce((n, p) => n + share(p), 0);
    ticked = now;
    want.forEach((p) => { p.used += (ms * share(p)) / all; });
    [60, 300, 900].forEach((s, i) => { const keep = Math.exp(-ms / 1000 / s); load[i] = load[i] * keep + want.length * (1 - keep); });
  }

  /* signals */
  const tasksOf = (job) => [job.task, ...job.more.flatMap(tasksOf)];
  function goOn(t) { const { open: go } = t; t.gate = t.open = null; if (go) later(() => { go(); orphans(t); }); }
  function die(p, sig) {
    const { task: t } = p, at = t ? t.frames.indexOf(p) : -1;
    if (!t) { gone(p); p.fallen?.(sig); return; } // one of those that are only there to be seen
    if (at < 0) { p.fell = sig; gone(p); return; } // it hasn't started
    if (!p.fell || (t.gate && sig === 'KILL')) p.fell = sig;
    if (p.typed || (t.gate && sig === 'KILL')) t.frames.slice(at).forEach((q) => { q.fell ||= 'HUP'; }); // the terminal closes with a shell, and what is stopped doesn't outlive the one that started it
    const from = t.frames.findLastIndex((q) => !q.fell) + 1;
    if (from < t.frames.length) t.hit = new Killed(t.frames[from], t.frames[from].fell);
    if (sig === 'KILL') goOn(t);
    later(() => { if (t.hit) t.no?.(t.hit); orphans(t); });
  }
  function orphans(t) { // kill -9 of a script ends the script. What it was waiting for goes on, and belongs to systemd now
    const { job, frames, gate } = t;
    if (gate) return;
    frames.slice(0, Math.max(0, frames.findLastIndex((q) => !q.fell))).filter((q) => q.fell).forEach(gone);
    if (job && !job.procs.some((q) => procs.has(q.pid))) { const { fell } = job.procs[job.procs.length - 1]; if (fell) ended(job, 128 + SIG[fell], fell); }
  }
  function hit(p, sig) { // sends one to a process
    const job = p.task?.job, does = p.sh?.traps.get(sig);
    if (p.pid === 1 || p.kernel || !procs.has(p.pid)) return;
    if (sig === 'CONT') { if (p.halt) { p.lost = (p.lost || 0) + clock() - p.halt; p.halt = 0; } if (job) continueJob(job); }
    if (sig !== 'KILL' && sig !== 'STOP') {
      if (p.deaf.has(sig) || does === '') return;
      const { frames = [] } = p.task || {}, i = frames.indexOf(p);
      if (i >= 0 && frames.slice(i + 1).some((q) => q.on?.[sig])) return; // what it waits for looks after that itself, and it goes on
      if (p.on?.[sig]) { p.on[sig](); return; }
      if (p.reload && sig === 'HUP') { p.reload(); return; }
      if (does) { p.hits.push(sig); if (p.wake) later(p.wake); return; }
      if (p.typed && /^(INT|QUIT|TERM|TSTP|TTIN|TTOU)$/.test(sig)) return; // a shell that someone types in takes no notice
    }
    if (/^(STOP|TSTP|TTIN|TTOU)$/.test(sig)) { if (job) stopJob(job); else if (!p.typed) p.halt ||= clock(); host.changed?.(); return; }
    if (!/^(CHLD|CONT|URG|WINCH)$/.test(sig)) die(p, sig);
  }
  function hitAll(job, sig) { // to all of a job, as Ctrl+C does and kill %1
    const was = job.state;
    [...job.procs, ...tasksOf(job).flatMap((t) => t.frames)].filter((p, i, all) => all.indexOf(p) === i).forEach((p) => hit(p, sig));
    if (was === 'Stopped' && /^(TERM|HUP)$/.test(sig)) tasksOf(job).forEach(goOn); // it has to run to notice
  }
  function stopJob(job) {
    if (job.state !== 'Running' && !job.done) return;
    tasksOf(job).forEach((t) => { t.gate ||= new Promise((go) => { t.open = go; }); });
    if (job.done) return;
    Object.assign(job, { state: 'Stopped', told: false });
    if (job.of.jobs.includes(job)) choose(job.of, job);
    later(() => job.tell?.());
    host.changed?.();
  }
  function continueJob(job) {
    if (job.state !== 'Stopped' && !job.done) return;
    if (!job.done) Object.assign(job, { state: 'Running', told: true });
    tasksOf(job).forEach(goOn);
    host.changed?.();
  }

  /* the jobs a shell has. plus is the one fg takes, minus the one after that */
  const isStopped = (j) => j?.state === 'Stopped', isRunning = (j) => j?.state === 'Running', newest = (s, is, below) => s.jobs.filter((j) => is(j) && !j.front && (!below || j.n < below.n)).pop() || null;
  function choose(s, job) { // as set_current_job in bash
    if (s.plus !== job) [s.plus, s.minus] = [job, s.plus];
    if (s.minus !== job && s.jobs.includes(s.minus) && isStopped(s.minus)) return;
    s.minus = (isStopped(job) && newest(s, isStopped, job)) || newest(s, isRunning, isRunning(job) ? job : null) || job;
  }
  function chooseAgain(s) { // and as its reset_current
    const job = [s.plus, s.minus].find((j) => s.jobs.includes(j) && isStopped(j)) || newest(s, isStopped) || newest(s, isRunning);
    if (job) choose(s, job); else s.plus = s.minus = null;
  }
  // list: what it does, args: the processes it starts with, front: whether the shell waits for it
  function newJob(list, args, front) {
    if (sh.lent) Object.assign(sh, { jobs: [], plus: null, minus: null, lent: false }); // a copy sees the jobs of the shell it was made from, until it has some itself
    const job = { list, n: Math.max(0, ...sh.jobs.map((j) => j.n)) + 1, of: sh, state: 'Running', code: 0, sig: null, front, told: front, cwd: sh.cwd, more: [], did: [front ? 'front' : 'back'], tell: null, get text() { return this.words ??= written(list); } };
    job.task = newTask(job);
    job.over = new Promise((go) => { job.end = go; });
    job.procs = args.map(([a, lone]) => begun(a, { task: job.task, lone }));
    job.pid = job.procs[job.procs.length - 1].pid;
    job.dress = twin();
    sh.jobs.push(job);
    if (control()) { made.push(job); if (made.length > 60) made.shift(); }
    return job;
  }
  async function launch(job, by, what) { // by: the job this one was started in, if it was. Stopping or ending that takes this one along
    const { task: t } = job;
    let code = 0, sig = null;
    by?.more.push(job);
    task = t;
    dress(job.dress);
    since = performance.now();
    t.idle = false;
    try { code = await what(job.procs); } catch (e) { if (e instanceof Into) job.into = e.open; else try { code = left(e); } catch (x) { code = 1; if (x instanceof Killed) sig = x.sig; else console.error(x); } }
    tick();
    tasks.delete(t);
    if (by) by.more = by.more.filter((x) => x !== job);
    job.procs.forEach(gone);
    ended(job, code, job.procs[job.procs.length - 1].fell || sig);
  }
  function ended(job, code, sig) {
    if (job.done) return;
    Object.assign(job, { done: true, code, sig, state: sig ? FELL[sig] : code ? `Exit ${code}` : 'Done', told: false });
    job.end();
    job.tell?.();
    host.changed?.();
  }
  const simple = (c) => !c.kind && c.words.length > 0 && !BUILTINS[c.words[0].raw] && !sh.funcs.has(c.words[0].raw), shown = (c) => (simple(c) ? [c.words.map((w) => w.map((p) => p.v).join('')).filter(Boolean), true] : [sh.me.args, false]);
  // starts something, and waits until it's over or stopped
  function inFront(list, args, io, what) { const job = newJob(list, args, true); return front(job, io, () => { launch(job, task.job, what); }); }
  async function front(job, io, go) {
    job.front = true;
    await away(() => new Promise((yes) => { job.tell = yes; go?.(); }));
    Object.assign(job, { front: false, tell: null });
    if (isStopped(job)) {
      chooseAgain(sh);
      say(io, job, '\n');
      if (sh.loops) throw new Jump(99, false, 148);
      return 148;
    }
    dropJob(job);
    if (job.into) return job.into(io);
    if (job.sig === 'INT') throw new Killed(sh.me, 'INT'); // then the rest of the line is off too
    if (job.sig && job.sig !== 'PIPE') io.err.write(`${job.state.padEnd(27)}${core(job.sig)}${job.text}\n`);
    tell(io);
    return job.code;
  }
  function behind(list, io) { // with an & after it
    const only = list.length === 1 && list[0].cmds.length > 0 && list[0].cmds, by = task.job, ours = control();
    if (ours && only?.length === 1 && /^%/.test(only[0].words?.[0]?.raw || '')) return call('bg', BUILTINS.bg, [only[0].words[0].raw], { ...io }, `${me()}: `);
    const job = newJob(list, only ? only.map(shown) : [[sh.me.args, false]], false), own = { ...io, in: ours && io.in.tty ? io.in : { text: '' }, soft: false, last: only?.length === 1 && only[0].kind === 'sub' ? 2 : 0 };
    sh.last = job.pid;
    if (ours) { own.back = true; job.dress[0].lined = !only || (only.length === 1 && !!only[0].kind); }
    sh.kids = new Map([...sh.kids || [], [job.pid, job]]);
    if (ours) io.err.write(`[${job.n}] ${job.pid}\n`); else job.procs.forEach((p) => { p.deaf.add('INT').add('QUIT'); }); // so Ctrl+C is not for the jobs of a script
    chooseAgain(sh);
    later(() => { launch(job, by, (p) => (only?.length > 1 ? piped(only, own, p) : as(p[0], () => runList(list.map((x) => ({ ...x, bg: false })), own).catch(left)))); });
    return 0;
  }
  function dropJob(job) { sh.jobs = sh.jobs.filter((j) => j !== job); if (sh.plus === job || sh.minus === job) chooseAgain(sh); }
  const control = () => sh.typing && !sh.copy; // whether this is the shell you type in, itself
  const where = (path) => { const home = sh.vars.get('HOME'); return path === home || path.startsWith(`${home}/`) ? `~${path.slice(home.length)}` : path; };
  const row = (job, pid = '', text = job.text) => `[${job.n}]${sh.plus === job ? '+' : sh.minus === job ? '-' : ' '} ${pid} ${job.state.padEnd(27)}${core(job.sig)}${text}${isRunning(job) && text === job.text ? ' &' : ''}${job.cwd === sh.cwd ? '' : `  (wd: ${where(job.cwd)})`}\n`;
  function say(io, job, first = '') { io.err.write(`${first}${row(job)}${job.cwd === sh.cwd ? '' : `(wd now: ${where(sh.cwd)})\n`}`); job.told = true; }
  function tell(io) { // before the next prompt: what became of the jobs
    if (sh.copy) return;
    for (const j of sh.jobs) if (!j.told && !isRunning(j)) { if (sh.typing) say(io, j, isStopped(j) ? '\n' : ''); else if (j.sig && !/^(INT|PIPE|TERM)$/.test(j.sig)) io.err.write(`${me()}: ${j.procs[0].pid} ${j.state.padEnd(27)}${core(j.sig)}${j.text}\n`); else if (!j.sig && !sh.on.c) continue; j.told = true; } // in a script they stay on the list until jobs or wait has seen them
    const over = sh.jobs.filter((j) => j.told && !isRunning(j) && !isStopped(j));
    if (over.length) { sh.jobs = sh.jobs.filter((j) => !over.includes(j)); if (over.includes(sh.plus) || over.includes(sh.minus)) chooseAgain(sh); }
  }
  async function trapped(io) { // what a trap is for, when the command that was running is over
    const { me: p, code } = sh;
    while (p.hits.length) { const does = sh.traps.get(p.hits.shift()); if (does) await lines(does, io); }
    sh.code = code;
  }

  async function output(list, s, io) {
    const to = pipe(), line = sh.line;
    sh.sub = await inCopy(() => as(begun(sh.me.args), () => { sh.deep++; sh.hush = true; delete sh.on.e; return runList(list, { in: io.in, out: to, err: io.err, last: 1 }).catch(left); })); // hush: it doesn't say what was killed in it
    Object.assign(sh, { line, code: sh.sub });
    return to.text;
  }
  // -e: a command that fails ends the shell. Not one whose code is asked for: soft
  // The last command of ( … ), $(…) and bash -c takes the place of the shell it's in, when that has nothing to do after it.
  // last: 2 for ( … ), where that goes for another ( … ) and a command with a > too, if it's the only one
  const takes = (list, { cmds: [one], cmds, not }, last) => (cmds.length === 1 && !not && (last > 1 && list.length === 1 ? !one.kind || one.kind === 'sub' : !one.kind && !one.io.length && ![...sh.traps.values()].some(Boolean)) ? last : 0);
  async function runList(list, io) {
    const { last } = io;
    if (last) io = { ...io, last: 0 };
    for (const d of list.warn || []) io.err.write(`${me()}: warning: here-document at line ${d.line} delimited by end-of-file (wanted \`${d.until}')\n`);
    const joined = (p) => /^(&&|\|\|)$/.test(p?.op || '');
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!i || !joined(p)) { // a && b & goes to the background as one
        let to = i;
        while (joined(list[to + 1])) to++;
        if (list[to].bg) { sh.code = await behind(list.slice(i, to + 1), io); i = to; continue; }
      }
      if ((p.op === '&&' && sh.code) || (p.op === '||' && !sh.code)) continue;
      const soft = io.soft || p.not || joined(list[i + 1]), [one] = p.cmds;
      const here = last && i === list.length - 1 && takes(list, p, last);
      try { sh.code = await runPipe(p, soft === io.soft && !here ? io : { ...io, soft, last: here }); } catch (e) { if (p.not && e instanceof Jump) e.code = +!e.code; throw e; }
      if (p.not) sh.code = +!sh.code;
      if (sh.me.hits.length) await trapped(io);
      if (sh.code && sh.on.e && !soft && !(p.cmds.length === 1 && /^(group|if|for|count|while|case|def)$/.test(one.kind))) throw new Leave(sh.code);
    }
    return sh.code;
  }
  async function runPipe(p, io) {
    const { cmds } = p;
    if (cmds.length < 2) return cmds.length ? runOne(cmds[0], io) : 0;
    if (control()) return inFront([{ cmds }], cmds.map(shown), io, (ends) => piped(cmds, io, ends));
    return piped(cmds, io, cmds.map(shown).map(([args, lone]) => begun(args, { lone })));
  }
  async function piped(cmds, io, ends) { // ends: a process for each
    let input = io.in, code = 0, worst = 0;
    try {
      for (const [n, cmd] of cmds.entries()) {
        const last = n === cmds.length - 1, to = last ? io.out : pipe(wanted(cmds[n + 1]));
        code = await inCopy(() => as(ends[n], () => { sh.loops = 0; if (io.back && cmd.kind) sh.lined = true; return runOne(cmd, { ...io, in: input, out: to, err: cmd.both ? to : io.err, piped: true, last: cmd.kind === 'sub' ? 2 : 0 }).catch(left); }));
        worst = code || worst;
        if (!last) input = { text: to.text };
      }
    } finally { ends.forEach(gone); }
    return sh.on.P ? worst : code;
  }
  const me = () => (sh.lined ? `bash: line ${sh.line}` : sh.typing || !sh.name ? 'bash' : `${sh.name}: line ${sh.line}`);
  const quoted = (s) => (!s ? "''" : /[\s'"\\|&;()<>!{}*[?\]^$`]|^~|[=:]~|^#/.test(s) ? single(s) : s);
  const trace = (io, text) => { if (sh.on.x) io.err.write(`${'+'.repeat(sh.deep + 1)} ${text}\n`); };
  function sink(n) { return n.type === 'c' ? (n.dev === '5, 0' ? screen : { write() {} }) : { node: n, write(s) { n.data += s; touchNode(n); } }; }
  async function redirected(list, io) { // [in, out, err], as the < and > of a command have it
    const fd = [io.in, io.out, io.err];
    for (const r of list) {
      const n = r.fd ?? (r.op[0] === '<' ? 0 : 1);
      if (r.op.startsWith('<<') && r.op !== '<<<') { fd[0] = { text: (await expand(r.body, sh, io, true)).join('') }; continue; }
      const names = await expand(r.word, sh, io, r.op === '<<<');
      if (names.length !== 1 && r.op !== '<<<') throw new Wrong(`${r.word.raw ?? r.word.map((p) => p.v).join('')}: ambiguous redirect`);
      const [name = ''] = names;
      if (r.op === '<<<') fd[0] = { text: `${name}\n` };
      else if ((r.op === '>&' || r.op === '<&') && /^\d$/.test(name)) { if (!fd[name]) throw new Wrong(`${name}: Bad file descriptor`); fd[n] = fd[name]; } else {
        try {
          if (r.op === '<') { const from = get(name); fd[n] = from.dev === '5, 0' ? keys : { text: read(name), size: sizeOf(from) }; } else {
            if (sh.on.C && r.op === '>') { const { node: n1 } = walk(name); if (n1?.type === '-') throw new Wrong(`${name}: cannot overwrite existing file`); }
            const to = sink(open(name, r.op.endsWith('>>')));
            if (/^(&>|>&)/.test(r.op)) fd[1] = fd[2] = to; else fd[n] = to;
          }
        } catch (e) { if (!(e instanceof Fail)) throw e; throw new Wrong(`${name}: ${e.message}`); }
      }
    }
    return fd;
  }
  async function listed(words, v, io) { // the words of name=( … ), after what is in it already. [3]=x has a place of its own
    let to = v.length;
    for (const w of words) {
      const at = w[0]?.k === 't' && !w[0].q && w[0].v.match(/^\[([^\]]+)\]=/);
      if (at) { to = Number(sum((await expand(document(at[1]), sh, io, true)).join(''))); v[to++] = (await expand([{ ...w[0], v: w[0].v.slice(at[0].length) }, ...w.slice(1)], sh, io, true)).join(''); } else for (const x of await expand(w, sh, io)) v[to++] = x;
    }
    return v;
  }
  async function runOne(cmd, io) {
    if (cmd.line) sh.line = cmd.line;
    await breathe();
    if (cmd.kind === 'def') { sh.funcs.set(cmd.name, sh.typing && !sh.name ? { ...cmd.body, from: cmd.body.line - 1 } : cmd.body); return 0; }
    let fd = [io.in, io.out, io.err];
    try {
      if (cmd.kind) { fd = await redirected(cmd.io, io); return await runBig(cmd, { ...io, in: fd[0], out: fd[1], err: fd[2] }); }
      const argv = [];
      sh.sub = 0;
      // export a=$b is like a=$b: the value stays in one piece
      for (const w of cmd.words) {
        if (w.list) { // before the command itself, and one after the other: the next one may use it
          const [, name, more] = w[0].v.match(/^(\w+)(\+?)=$/), mine = !/^(export|readonly)$/.test(argv[0]) && !argv.some((a) => /^-\w*g/.test(a)) && sh.locals[sh.locals.length - 1], v = await listed(w.list, [], io);
          argv.push(name);
          if (mine && !mine.has(name)) { mine.set(name, back(name)); sh.vars.delete(name); sh.lists.delete(name); }
          trace(io, `${name}${more}=(${v.map((x) => `'${x.replace(/'/g, "'\\''")}'`).join(' ')})`);
          assign(name, more ? (sh.lists.get(name) || (sh.vars.has(name) ? [sh.vars.get(name)] : [])).concat(v) : v);
          continue;
        }
        const [set] = (/^(export|alias|local|declare|typeset|readonly)$/.test(argv[0] || '') && !w[0].q && w[0].v.match(/^\w+\+?=/)) || [];
        if (set) argv.push(set + (await expand([{ ...w[0], v: w[0].v.slice(set.length) }, ...w.slice(1)], sh, io, true)).join('')); else argv.push(...await expand(w, sh, io));
      }
      const env = [];
      for (const e of cmd.env) {
        const at = e.index == null ? undefined : Number(sum((await expand(document(e.index), sh, io, true)).join('')));
        const now = e.list ? '' : (await expand(e.parts, sh, io, true)).join('');
        let v;
        if (e.list && !sh.lists.has(e.name) && !sh.fixed.has(e.name)) assign(e.name, sh.vars.has(e.name) ? [sh.vars.get(e.name)] : []); // it's a list already while its own words are worked out
        if (e.list) v = await listed(e.list, e.more ? sh.lists.get(e.name).slice() : [], io); else v = (e.more ? (at == null ? valued(e.name) : sh.lists.get(e.name)?.at(at)) ?? '' : '') + now;
        env.push([e.name, v, at]);
        if (!argv.length) { trace(io, e.list ? `${e.raw}(${e.list.map((w) => w.raw).filter(Boolean).join(' ')})` : `${e.name}${e.index == null ? '' : `[${e.index}]`}${e.more ? '+' : ''}=${now === '' ? '' : quoted(now)}`); assign(e.name, v, at); }
      }
      if (argv.length && sh.on.x) { env.forEach(([k, v]) => trace(io, `${k}=${quoted(v)}`)); trace(io, argv.map(quoted).join(' ')); if (/^(export|readonly)$/.test(argv[0])) argv.slice(1).filter((a) => /^\w+=/.test(a)).forEach((a) => trace(io, a.replace(/=([\s\S]*)$/, (all, v) => `=${v && quoted(v)}`))); }
      fd = await redirected(cmd.io, io);
      if (!argv.length) return sh.sub;
      const own = { ...io, in: fd[0], out: fd[1], err: fd[2] }, before = env.map(([k, v]) => { const was = [k, sh.vars.get(k), exported.has(k)]; assign(k, v); exported.add(k); return was; });
      sh.now = cmd;
      try { const code = await start(argv, own); if (task.hit || task.gate) await breathe(); return code; } finally { sh.final = argv[argv.length - 1]; before.forEach(([k, v, out]) => { if (v == null) sh.vars.delete(k); else sh.vars.set(k, v); if (!out) exported.delete(k); }); }
    } catch (e) {
      if (!(e instanceof Wrong)) throw e;
      if (e instanceof Syntax) { e.says.forEach((s) => fd[2].write(`${me()}: ${s}\n`)); return 2; }
      fd[2].write(`${me()}: ${e.message}\n`);
      if (e instanceof Bad) throw new Drop(e.fatal);
      return 1;
    }
  }
  // the ones that are made of others
  async function runBig(cmd, io) {
    const soft = (list) => runList(list, { ...io, soft: true }), worth = (text) => { try { return sum(text); } catch (e) { if (!(e instanceof Bad) || e.fatal) throw e; io.err.write(`${me()}: ((: ${e.message}\n`); return null; } };
    const text = async (parts, how = true) => (await expand(parts, sh, io, how)).join(''), sums = async (s) => worth(await text(document(s)));
    async function loop(more) { // more: whether there is another round
      let code = 0;
      sh.loops++;
      try {
        for (;;) {
          try {
            if (!await more()) return code;
            await breathe();
            code = await runList(cmd.body, io);
          } catch (e) {
            if (!(e instanceof Jump)) throw e;
            ({ code } = e);
            if (--e.n > 0 && sh.loops > 1) throw e;
            if (!e.again) return code;
          }
        }
      } finally { sh.loops--; }
    }
    switch (cmd.kind) {
      case 'sub': {
        const go = () => { Object.assign(sh, { loops: 0, jobs: [], plus: null, minus: null, lent: false, hush: false }); return runList(cmd.list, { ...io, last: 2 }).catch(left); };
        if (io.last) return inCopy(() => { sh.me.sh = sh; return go(); });
        return control() ? inFront([{ cmds: [cmd] }], [[sh.me.args, false]], io, ([p]) => as(p, go)) : inCopy(() => as(begun(sh.me.args), go));
      }
      case 'group': return runList(cmd.list, io);
      case 'if': {
        for (const [test, then] of cmd.arms) if (!await soft(test)) return runList(then, io);
        return cmd.other ? runList(cmd.other, io) : 0;
      }
      case 'while': return loop(async () => !await soft(cmd.test) !== cmd.until);
      case 'for': {
        if (!/^[A-Za-z_]\w*$/.test(cmd.name)) throw new Wrong(`\`${cmd.name}': not a valid identifier`);
        const list = [];
        sh.loops++;
        try { if (cmd.words) for (const w of cmd.words) list.push(...await expand(w, sh, io)); else list.push(...sh.args.slice(1)); } finally { sh.loops--; }
        const says = `for ${cmd.name} in ${cmd.words ? cmd.words.map((w) => w.raw).filter(Boolean).join(' ') : '"$@"'}`;
        return loop(() => { if (!list.length) return false; trace(io, says); assign(cmd.name, list.shift()); return true; });
      }
      case 'count': {
        const [a, b, c] = cmd.three.map((s) => s.trim());
        let bad = false, first = true;
        const step = async (s) => { if (!s) return 1n; trace(io, `(( ${s} ))`); const v = await sums(s); if (v == null) bad = true; return v; };
        await step(a);
        const code = bad ? 1 : await loop(async () => { if (!first) await step(c); first = false; const v = bad ? 0n : await step(b); return !bad && v !== 0n; });
        return bad ? 1 : code;
      }
      case 'case': {
        trace(io, `case ${cmd.what.raw} in`);
        const what = await text(cmd.what);
        let code = 0, through = false;
        for (const arm of cmd.arms) {
          let hit = through;
          for (const f of arm.fits) hit ||= globRe(await text(f, 'marked')).test(what);
          if (!hit) continue;
          code = arm.list.length ? await runList(arm.list, io) : 0;
          if (arm.stop !== ';&' && arm.stop !== ';;&') return code;
          through = arm.stop === ';&';
        }
        return code;
      }
      case 'sum': { trace(io, `(( ${cmd.text.trim()} ))`); const v = await sums(cmd.text); return v ? 0 : 1; }
      case 'cond': return await holds(cmd.test, io) ? 0 : 1;
      default: throw new Wrong(`${cmd.kind}: not in this practice shell`);
    }
  }
  async function holds(t, io, not) { // [[ … ]]
    if (t.and) return await holds(t.and[0], io) && holds(t.and[1], io);
    if (t.or) return await holds(t.or[0], io) || holds(t.or[1], io);
    if (t.group) return holds(t.group, io);
    if (t.not) return !await holds(t.not, io, !not);
    const text = async (parts, how = true) => (await expand(parts, sh, io, how)).join(''), x = await text(t.x), say = (y) => trace(io, `[[ ${not ? '! ' : ''}${t.one ? `${t.one} ${x || "''"}` : `${x || "''"} ${t.two} ${y || "''"}`} ]]`);
    if (t.one) { say(); return fits(t.one, x); }
    if (/^(==?|!=)$/.test(t.two)) { const y = await text(t.y, 'marked'); say(y.replace(/\0/g, '')); return globRe(y).test(x) === (t.two !== '!='); }
    if (t.two === '=~') {
      let re = '';
      for (const p of t.y) re += p.k === 't' && !p.q ? classes(p.v).replace(/\[([^\]]*)\]/g, (all, set) => `[${set}]`) : p.q ? (await text([p])).replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&') : await text([p]);
      say(re);
      let m;
      try { m = x.match(new RegExp(re)); } catch { io.err.write(`${me()}: [[: invalid regular expression \`${re}'\n`); return false; }
      sh.lists.set('BASH_REMATCH', m ? [...m].map((s) => s ?? '') : []);
      return !!m;
    }
    const y = await text(t.y);
    say(y);
    if (/^-(eq|ne|lt|le|gt|ge)$/.test(t.two)) { try { return compared(sum(x), t.two, sum(y)); } catch (e) { if (!(e instanceof Bad) || e.fatal) throw e; io.err.write(`${me()}: [[: ${e.message}\n`); return false; } } // what is no number is just not true
    if (t.two === '<' || t.two === '>') return (byName(x, y) < 0) === (t.two === '<') && x !== y;
    return aged(x, t.two, y);
  }
  const compared = (a, op, b) => ({ '-eq': a === b, '-ne': a !== b, '-lt': a < b, '-le': a <= b, '-gt': a > b, '-ge': a >= b })[op];
  const aged = (x, op, y) => { const n = (p) => { try { return get(p); } catch { return null; } }, a = n(x), b = n(y); return op === '-ef' ? !!a && a === b : op === '-nt' ? !!a && (!b || a.at > b.at) : !!b && (!a || a.at < b.at); };
  function fits(op, x) { // -f x and the like, for [ too
    if (op === '-z') return !x;
    if (op === '-n') return !!x;
    if (op === '-v') return valued(x) != null;
    if (op === '-o') return !!sh.on[SETS[x]];
    if (op === '-t') return !host.plain;
    let n;
    try { n = get(x, !/[Lh]/.test(op)); } catch { return false; }
    return { '-a': true, '-e': true, '-f': n.type === '-', '-d': n.type === 'd', '-c': n.type === 'c', '-L': n.type === 'l', '-h': n.type === 'l', '-s': sizeOf(n) > 0, '-r': can(n, 4), '-w': can(n, 2), '-x': can(n, 1), '-O': n.uid === sh.uid, '-G': n.gid === sh.uid, '-k': !!(n.mode & 0o1000), '-u': !!(n.mode & 0o4000), '-g': !!(n.mode & 0o2000) }[op] ?? false;
  }
  // where the program is that a name stands for: the first one in PATH
  function lookUp(name) {
    for (const d of (sh.vars.get('PATH') || '').split(':')) {
      try { const n = get(`${d || '.'}/${name}`); if (n.type === '-' && n.mode & 0o111) return { path: `${d || '.'}/${name}`, node: n }; } catch { /* the next one */ }
    }
    return null;
  }
  async function start(argv, io, plain) { // plain: a program, no function and nothing of the shell's own
    const [name, ...args] = argv, entry = { argv, out: '', err: '', code: 0, cwd: sh.cwd, uid: sh.uid, line: sh.typed, piped: !!io.piped, script: sh.typing ? '' : sh.name };
    const seen = (to, key) => ({ tty: to.tty, node: to.node, write(s) { if (entry[key].length < 4e4) entry[key] += s; to.write(s); } });
    if (sh.count++ < 400) log.push(entry); // a loop can run a lot of them
    const own = { in: io.in, out: seen(io.out, 'out'), err: seen(io.err, 'err'), soft: io.soft, note: (what) => Object.assign(entry, what) };
    entry.code = await (async () => {
      if (!plain && sh.funcs.has(name)) return callFunction(name, args, own);
      if (!plain && BUILTINS[name]) { const code = (await call(name, BUILTINS[name], args, own, `${me()}: `)) ?? 0; sh.own = name; return code; }
      if (!plain && name[0] === '%' && control()) return call('fg', BUILTINS.fg, [name], own, `${me()}: `);
      let path = name, n;
      if (name.includes('/')) {
        try { n = get(name); } catch (e) { own.err.write(`${me()}: ${name}: ${e.message}\n`); return e.code === 'EACCES' ? 126 : 127; }
      } else {
        const hit = lookUp(name);
        if (!hit) {
          own.err.write(hint(name, args) || `${me()}: ${name}: command not found\n`);
          return 127;
        }
        ({ path, node: n } = hit);
        ran.set(name, path);
      }
      if (n.type === 'd') { own.err.write(`${me()}: ${path}: Is a directory\n`); return 126; }
      if (!can(n, 1)) { own.err.write(`${me()}: ${path}: Permission denied\n`); return 126; }
      if (!n.prog) entry.node = n;
      const by = n.prog ? argv : [...(n.data?.match(/^#!\s*(?:\S*\/env\s+)?([^\n]+)/)?.[1].trim().split(/\s+/) || ['bash']), path, ...args];
      const go = () => forked(by, async () => (n.prog ? (await call(name.split('/').pop(), PROGRAMS[n.prog][0], args, own)) ?? 0 : byShebang(path, args, own)), own.err, io.last);
      return control() ? inFront([{ cmds: [sh.now] }], [[by, true]], own, ([p]) => as(p, go)) : go();
    })();
    return entry.code;
  }
  async function callFunction(name, args, io) {
    const was = { args: sh.args, loops: sh.loops, from: sh.from }, mine = new Map();
    if (sh.calls.length > 400) { io.err.write(`${me()}: ${name}: maximum function nesting level exceeded (400)\n`); throw new Drop(); }
    sh.args = [was.args[0], ...args];
    sh.loops = 0;
    sh.from = sh.funcs.get(name).from || 0;
    sh.calls = [...sh.calls, name];
    sh.locals = [...sh.locals, mine];
    const { calls, locals } = sh;
    try { return await runOne(sh.funcs.get(name), io); } catch (e) { if (e instanceof Return) return e.exit; throw e; } finally {
      Object.assign(sh, was, { calls: calls.slice(0, -1), locals: locals.slice(0, -1) });
      mine.forEach((put1) => put1());
    }
  }
  const back = (name) => { const had = { v: sh.vars.get(name), l: sh.lists.get(name), out: exported.has(name), fixed: sh.fixed.has(name) }; return () => { sh.vars.delete(name); sh.lists.delete(name); if (had.v != null) sh.vars.set(name, had.v); if (had.l) sh.lists.set(name, had.l); if (!had.out) exported.delete(name); if (!had.fixed) sh.fixed.delete(name); }; };
  async function byShebang(path, args, io) {
    const text = read(path), [first, by, more = ''] = text.match(/^#![ \t]*(\S+)[ \t]*([^\n]*)/) || [], env = by && /\/env$/.test(by), what = env ? more : by, name = what?.replace(/^.*\//, '').trim();
    if (first && /\r$/.test(first)) { io.err.write(env ? `env: ‘${name}\\r’: No such file or directory\nenv: use -[v]S to pass options in shebang lines\n` : `${me()}: ${path}: ${by}: bad interpreter: No such file or directory\n`); return env ? 127 : 126; }
    if (!first || /^(ba|z|da)?sh$/.test(name)) return script(text, [path, ...args], io, env ? '' : more.trim());
    if (/^(python[\d.]*|perl|ruby|node|fish|awk|lua|php)$/.test(name)) { io.err.write(`${me()}: ${path}: only shell scripts run in this practice shell\n`); return 126; }
    if (!env) { try { if (get(by).prog) return await start([by, ...(more ? [more.trim()] : []), path, ...args], io, true); } catch (e) { if (!(e instanceof Fail)) throw e; } }
    io.err.write(env ? `env: ‘${name}’: No such file or directory\n` : `${me()}: ${path}: ${by}: bad interpreter: No such file or directory\n`);
    return env ? 127 : 126;
  }
  // in a bash of its own, which knows the variables that were exported and nothing else of this one
  async function script(text, args, io, opts = '', how = {}) {
    return inCopy(async () => {
      const p = inner(task);
      Object.assign(sh, fresh1(), { args, name: args[0], typing: false, copy: false, lent: false, hush: false, me: p, pid: p.pid });
      p.sh = sh;
      for (const n of [...sh.vars.keys()]) if (!exported.has(n)) sh.vars.delete(n);
      for (const c of opts.replace(/^-/, '')) sh.on[c] = true;
      if (how.pipefail) sh.on.P = true;
      if (how.one) sh.on.c = true;
      alias.clear(); // they are for typing
      let code, killed;
      try { code = await lines(text, io, how); } catch (e) { if (e instanceof Killed && e.who === p && e.sig !== 'KILL') killed = e; else if (!(e instanceof Leave)) throw e; code = e.exit; }
      const bye = sh.traps.get('EXIT');
      if (bye) { p.fell = null; sh.traps.delete('EXIT'); sh.code = code; try { await lines(bye, io); } catch (e) { if (!(e instanceof Leave)) throw e; code = e.exit; } }
      if (killed) throw killed;
      return code;
    });
  }
  async function lines(text, io, { check, one } = {}) { // of a script or of ~/.bashrc, one after the other. check: only see whether it can be read, for bash -n. one: it came with bash -c
    const all = text.replace(/\n$/, '').split('\n'), as = () => `${sh.typing && sh.name ? 'bash: ' : ''}${sh.name || 'bash'}: ${one ? '-c: ' : ''}`;
    let have = '', from = 0;
    const oops = (e) => {
      if (e instanceof More) { io.err.write(e.what && /^["'`)}]$/.test(e.what) ? `${as()}line ${e.line}: unexpected EOF while looking for matching \`${e.what}'\n` : `${as()}line ${all.length + 1}: syntax error: unexpected end of file${e.what ? ` from \`${e.what}' command on line ${e.line}` : ''}\n`); return sh.code = 2; }
      if (!(e instanceof Wrong)) throw e;
      if (e instanceof Syntax) { [...e.says.filter((w) => w !== 'syntax error'), `\`${all[e.line - 1]}'`].forEach((s) => io.err.write(`${as()}line ${e.line}: ${s}\n`)); return sh.code = 2; }
      io.err.write(`${as()}line ${from}: ${e.message}\n`);
      return sh.code = e instanceof Bad ? 1 : 2;
    };
    for (const [i, line] of all.entries()) {
      have = have ? `${have}\n${line}` : line;
      from ||= i + 1;
      if (i % 40 === 39) await breathe();
      let list;
      try { list = parse(have, from, i === all.length - 1); } catch (e) { if (e instanceof More && i < all.length - 1) continue; return oops(e); }
      have = ''; from = 0;
      if (check || !list.length) continue;
      if (!sh.typing && sh.jobs.length) { sh.line = list[0].line; tell(io); }
      try { await runList(list, one && i === all.length - 1 ? { ...io, last: 1 } : io); } catch (e) {
        if (!(e instanceof Drop)) throw e;
        sh.code = 1;
        if (e.fatal && !sh.typing) throw new Leave(1);
      }
    }
    return sh.code;
  }

  /* ------------------------------------------------------------------
     What a command gets: its options sorted out, and a way to write, read
     and complain
     ------------------------------------------------------------------ */
  class Usage extends Error { constructor(text, code = 1) { super(text); this.exit = code; } }
  async function call(name, fn, args, fds, before = '') {
    const io = {
      name, args: [...args], fds, tty: !!fds.out.tty,
      out: (s) => fds.out.write(s),
      line: (s = '') => fds.out.write(`${s}\n`),
      err: (s) => { fds.err.write(`${before}${name}: ${s}\n`); io.code = 1; },
      code: 0,
      async stdin() { // all of it
        if (!fds.in.tty) { const t = fds.in.text; fds.in.text = ''; return t; }
        let all = '';
        for (let l; (l = await typed()) != null;) all += `${l}\n`;
        return all;
      },
      async ask(q, end = '') { // one line. end: what it gives when there is none
        fds.err.write(q);
        if (fds.in.tty) return (await typed()) ?? end;
        if (!fds.in.text) return end;
        const [l, ...rest] = fds.in.text.split('\n');
        fds.in.text = rest.join('\n');
        return l;
      },
      yes: async (q) => /^y/i.test(await io.ask(`${name}: ${q} `)),
      // the text of the files, or what comes in through the pipe
      async *texts(files, say = (f, why) => io.err(`${ifOdd(f)}: ${why}`), live = false) { // live: what is typed comes line by line
        for (const f of files.length ? files : ['-']) {
          if (f === '-' && live && fds.in.tty) { for (let l; (l = await typed()) != null;) yield [f, `${l}\n`]; continue; }
          if (f === '-') { yield ['-', await io.stdin()]; continue; }
          let text;
          try { text = read(f); } catch (e) { if (!(e instanceof Fail)) throw e; say(f, e.message); continue; }
          yield [f, text];
        }
      },
      // names: the letters it has, one with a : wants a value. long: what the --words stand for
      opts(names, long = {}) {
        const o = {}, rest = [], known = new Map((names.match(/[^:]:?/g) || []).map((n) => [n[0], n[1] === ':'])), no = (what) => { throw new Usage(`${name}: ${what}, or not one this practice shell knows\nTry '${name} --help' for more information.\n`, /^(ls|sort|diff|[ef]?grep)$/.test(name) ? 2 : 1); };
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
  const SETS = { allexport: 'a', errexit: 'e', noclobber: 'C', noglob: 'f', nounset: 'u', pipefail: 'P', verbose: 'v', xtrace: 'x' };
  function jump(io, [n = '1']) { // break and continue
    if (!sh.loops) { io.err("only meaningful in a `for', `while', or `until' loop"); return 0; }
    if (!/^[-+]?\d+$/.test(n)) { io.err(`${n}: numeric argument required`); throw sh.typing ? new Jump(99, false, 2) : new Leave(2); }
    if (+n < 1) { io.err(`${n}: loop count out of range`); throw new Jump(99, false, 1); }
    throw new Jump(+n, io.name === 'continue');
  }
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
      const text = args.join(' '), [said, stop] = raw ? [text] : upTo(escapes(text));
      io.out(stop ? said : said + end);
    },
    printf(io, args) {
      const usage = 'printf: usage: printf [-v var] format [arguments]\n';
      let to = null;
      args = [...args];
      if (args[0]?.startsWith('-v')) {
        to = args[0].slice(2) || args[1];
        args.splice(0, args[0].length > 2 ? 1 : 2);
        if (to == null) { io.err('-v: option requires an argument'); throw new Usage(usage, 2); }
        if (!/^[A-Za-z_]\w*(\[\d+\])?$/.test(to)) { io.err(`\`${to}': not a valid identifier`); return 2; }
      }
      if (args[0] === '--') args.shift(); else if (/^-./.test(args[0] || '')) { io.err(`${args[0].slice(0, 2)}: invalid option`); throw new Usage(usage, 2); }
      if (!args.length) throw new Usage(usage, 2);
      const text = printed(io, args[0], args.slice(1), to == null), [, name, at] = to?.match(/^(\w+)(?:\[(\d+)\])?/) || [];
      if (name) assign(name, text, at && +at); else io.out(text);
      return undefined;
    },
    declare(io, args, only = '') { // and typeset, local, export and readonly, which are the same with something added
      const o = new Set(only), rest = [...args];
      for (; /^[-+]\w/.test(rest[0] || ''); rest.shift()) for (const c of rest[0].slice(1)) if (rest[0][0] === '-') o.add(c); else if (c === 'x') o.add('X');
      if (o.has('A')) { io.err('-A: lists with names are not in this practice shell'); return 2; }
      if (o.has('f') || o.has('F')) { for (const n of rest.length ? rest : [...sh.funcs.keys()].sort()) if (!sh.funcs.has(n)) io.code = 1; else io.out(o.has('F') ? (rest.length ? `${n}\n` : `declare -f ${n}\n`) : told(n)); return io.code; }
      const tell = (n) => { const l = sh.lists.get(n), flags = (l ? 'a' : '') + (sh.fixed.has(n) ? 'r' : '') + (exported.has(n) ? 'x' : ''), double = (v) => `"${v.replace(/["\\$`]/g, '\\$&')}"`; io.line(`declare -${flags || '-'} ${n}${l && !l.length && hollow.has(l) ? '' : l ? `=(${l.map((v, i) => `[${i}]=${double(v)}`).filter(() => true).join(' ')})` : sh.vars.has(n) ? `=${double(sh.vars.get(n))}` : ''}`); };
      if (!rest.length) { [...new Set([...sh.vars.keys(), ...sh.lists.keys(), ...exported])].filter((n) => (!o.has('x') || exported.has(n)) && (!o.has('r') || sh.fixed.has(n))).sort().forEach(tell); return 0; }
      for (const a of rest) {
        const [, name, more, , v] = a.match(/^([A-Za-z_]\w*)(\+?)(=([\s\S]*))?$/) || [];
        if (!name) { io.err(`\`${a}': not a valid identifier`); continue; }
        if (o.has('p') && v == null) { if (sh.vars.has(name) || sh.lists.has(name) || exported.has(name)) tell(name); else io.err(`${name}: not found`); continue; }
        const mine = !o.has('g') && sh.locals[sh.locals.length - 1];
        if (mine && !/^(export|readonly)$/.test(io.name) && !mine.has(name)) { mine.set(name, back(name)); sh.vars.delete(name); sh.lists.delete(name); }
        if (sh.fixed.has(name) && v != null) { io.fds.err.write(`${me()}: ${/^(local|declare|typeset)$/.test(io.name) ? `${io.name}: ` : ''}${name}: readonly variable\n`); io.code = 1; continue; }
        if (v != null) assign(name, o.has('i') ? String(sum(v)) : (more ? valued(name) ?? '' : '') + v); else if (o.has('a') && !sh.lists.has(name)) { const l = sh.vars.has(name) ? [sh.vars.get(name)] : []; hollow.add(l); assign(name, l); }
        if (o.has('x')) exported.add(name);
        if (o.has('X') || o.has('n')) exported.delete(name);
        if (o.has('r')) sh.fixed.add(name);
      }
      return undefined;
    },
    local(io, args) { if (!sh.locals.length) { io.err('can only be used in a function'); return 1; } return BUILTINS.declare(io, args); },
    export(io, args) { return BUILTINS.declare(io, args.filter((a) => a !== '-p'), 'x'); },
    readonly(io, args) { return BUILTINS.declare(io, args.filter((a) => a !== '-p'), 'r'); },
    unset(io, args) {
      const only = args.find((a) => /^-[fv]$/.test(a));
      for (const a of args.filter((x) => x[0] !== '-')) {
        const [, name, index] = a.match(/^([^[]*)(?:\[(.*)\])?$/) || [null, a];
        if (sh.fixed.has(name) && only !== '-f') { io.err(`${name}: cannot unset: readonly variable`); continue; }
        if (index != null) { const l = sh.lists.get(name); if (l) delete l[Number(sum(index))]; } else if (only !== '-f' && (sh.vars.has(name) || sh.lists.has(name))) { sh.vars.delete(name); sh.lists.delete(name); exported.delete(name); } else if (only !== '-v') sh.funcs.delete(name);
      }
    },
    shift(io, [n = '1']) { if (!/^\d+$/.test(n)) { io.err(`${n}: numeric argument required`); return 1; } if (+n >= sh.args.length) return 1; sh.args = [sh.args[0], ...sh.args.slice(+n + 1)]; return 0; },
    return(io, [n]) { if (!sh.calls.length && !sh.sourced) { io.err('can only `return\' from a function or sourced script'); return 2; } if (n != null && !/^[-+]?\d+$/.test(n)) { io.err(`${n}: numeric argument required`); throw new Return(2); } throw new Return(n == null ? sh.code : +n & 255); },
    break: jump, continue: jump,
    let(io, args) { if (!args.length) { io.err('expression expected'); return 1; } let v = 0n; for (const a of args) try { v = sum(a); } catch (e) { if (!(e instanceof Bad)) throw e; io.err(e.message); return 1; } return v ? 0 : 1; },
    async eval(io, args) {
      let list;
      try { list = parse(args.join(' '), 1, true); } catch (e) { if (!(e instanceof More)) throw e; io.fds.err.write(`${me()}: syntax error: unexpected end of file${e.what ? ` from \`${e.what}' command on line ${e.line}` : ''}\n`); return 2; }
      return runList(list, { ...io.fds });
    },
    async exec(io, args) { if (!args.length) return 0; if (/^(.*\/)?bash$/.test(args[0]) && args.length === 1 && sh.typing) { const { stack } = sh; await settle(); sh.stack = stack; return 0; } if (!control()) inner(task).lone = true; throw new Leave(await start(args, io.fds, true)); },
    async command(io, args) {
      if (/^-[vV]$/.test(args[0] || '')) { let any = false; for (const a of args.slice(1)) { const hit = lookUp(a); any ||= !!(alias.has(a) || sh.funcs.has(a) || BUILTINS[a] || KEYWORD.test(a) || hit); if (args[0] === '-V') BUILTINS.type(io, [a]); else if (alias.has(a)) io.line(`alias ${a}=${single(alias.get(a))}`); else if (sh.funcs.has(a) || BUILTINS[a] || KEYWORD.test(a)) io.line(a); else if (hit) io.line(hit.path); } return any ? 0 : 1; }
      if (!args.length) return 0;
      return BUILTINS[args[0]] ? BUILTINS.builtin(io, args) : start(args, io.fds, true);
    },
    builtin(io, [name, ...rest]) { if (!name) return 0; if (!BUILTINS[name]) { io.err(`${name}: not a shell builtin`); return 1; } return call(name, BUILTINS[name], rest, io.fds, `${me()}: `); },
    trap(io, args) {
      const rest = args.filter((a) => a !== '--' && a !== '-p'), known = (s) => (/^(EXIT|0)$/i.test(s) ? 'EXIT' : /^(ERR|DEBUG|RETURN)$/i.test(s) ? s.toUpperCase() : signal(s));
      if (args[0] === '-l') { io.out(signalList()); return 0; }
      if (!rest.length || args.includes('-p')) {
        const on = rest.map(known);
        [...sh.traps].filter(([n]) => !on.length || on.includes(n)).sort(([a], [b]) => (SIG[a] || (a === 'EXIT' ? 0 : 99)) - (SIG[b] || (b === 'EXIT' ? 0 : 99))).forEach(([n, does]) => io.line(`trap -- ${single(does)} ${SIG[n] ? 'SIG' : ''}${n}`));
        return 0;
      }
      const [does, ...on] = rest.length > 1 ? rest : ['-', ...rest];
      for (const s of on) { const n = known(s); if (!n) io.err(`${s}: invalid signal specification`); else if (does === '-') sh.traps.delete(n); else sh.traps.set(n, does); }
      return io.code;
    },
    async wait(io, args) {
      const want = args.filter((a) => a[0] !== '-'), { me: p } = sh, seenBy = (j) => { if (!sh.typing && !j.sig) j.told = true; };
      const until = async (what) => { // a signal that has a trap ends it
        await away(Promise.race([what, new Promise((go) => { p.wake = go; })]));
        p.wake = null;
        return p.hits.length > 0;
      };
      const all = want.length ? want.map((w) => (w[0] === '%' ? jobBy(io, w) : sh.kids.get(+w) || void io.err(/^\d+$/.test(w) ? `pid ${w} is not a child of this shell` : `\`${w}': not a pid or valid job spec`))) : sh.jobs.filter((j) => isRunning(j));
      if (args.includes('-n')) {
        const left1 = all.filter(isRunning), next = left1.length ? null : sh.jobs.find((j) => !isRunning(j) && !isStopped(j));
        if (next) { seenBy(next); tell(io.fds); return next.code; }
        if (!left1.length) return 127;
        let first;
        if (await until(Promise.race(left1.map((j) => j.over.then(() => { first ||= j; }))))) return 128 + SIG[p.hits[0]];
        seenBy(first);
        tell(io.fds);
        return first.code;
      }
      let code = 0;
      for (const j of all) {
        if (!j) { code = 127; continue; }
        if (!want.length && sh.typing && !isRunning(j)) continue; // it was over before the one with a lower number
        if (isRunning(j) && await until(j.over)) return 128 + SIG[p.hits[0]];
        seenBy(j);
        code = want.length ? (isStopped(j) ? 148 : j.code) : 0;
        if (!sh.typing) tell(io.fds); else if (!sh.copy && !isStopped(j)) { if (!j.told) say(io.fds, j); dropJob(j); }
      }
      if (sh.typing) { if (!want.length) sh.jobs.forEach((j) => { if (!isRunning(j) && !isStopped(j)) j.told = true; }); tell(io.fds); }
      return code;
    },
    jobs(io, args) {
      const o = args.filter((a) => /^-\w/.test(a)).join('').replace(/-/g, ''), want = args.filter((a) => !/^-\w/.test(a)), odd = o.match(/[^lnprs]/);
      if (odd) throw new Usage(`${me()}: jobs: -${odd[0]}: invalid option\njobs: usage: jobs [-lnprs] [jobspec ...] or jobs -x command [args]\n`, 2);
      for (const j of want.length ? want.map((w) => jobBy(io, w)) : [...sh.jobs]) {
        if (!j || j.front || (o.includes('r') && !isRunning(j)) || (o.includes('s') && !isStopped(j))) continue;
        if (o.includes('p')) io.line(j.procs[0].pid);
        else if (o.includes('l')) { const { cmds } = j.list[0], bits = j.list.length === 1 && cmds.length > 1 ? cmds.map((c) => written([{ cmds: [c] }])) : [j.text], end = isRunning(j) ? ' &' : ''; io.out(`${row(j, j.procs[0].pid, bits[0])}${bits.slice(1).map((b, i) => `     ${j.procs[i + 1].pid}${' '.repeat(26)}| ${b}${i === bits.length - 2 ? end : ''}\n`).join('')}`); } else io.out(row(j));
        if (!sh.copy) j.told = true;
      }
      if (!sh.copy) tell(io.fds);
      return io.code;
    },
    async fg(io, args) {
      if (!control()) { io.err('no job control'); return 1; }
      const job = jobBy(io, args.find((a) => a !== '--'));
      if (!job) return 1;
      if (!isRunning(job) && !isStopped(job)) { io.err('job has terminated'); return 1; }
      choose(sh, job);
      io.line(`${job.text}${job.cwd === sh.cwd ? '' : `\t(wd: ${where(job.cwd)})`}`);
      job.did.push('fg');
      return front(job, io.fds, () => continueJob(job));
    },
    bg(io, args) {
      if (!control()) { io.err('no job control'); return 1; }
      for (const w of args.length ? args : [undefined]) {
        const job = jobBy(io, w);
        if (!job) continue;
        if (isRunning(job)) { io.err(`job ${job.n} already in background`); io.code = 0; continue; }
        if (!isStopped(job)) { io.err('job has terminated'); continue; }
        io.line(`[${job.n}]${sh.plus === job ? '+' : sh.minus === job ? '-' : ''} ${job.text} &${job.cwd === sh.cwd ? '' : `\t(wd: ${where(job.cwd)})`}`);
        job.did.push('bg');
        continueJob(job);
        chooseAgain(sh);
      }
      return io.code;
    },
    kill(io, args) {
      const how = 'kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]\n', rest = [...args];
      let sig = 'TERM', any = false;
      if (/^-[lL]$/.test(rest[0] || '')) {
        if (rest.length === 1) { io.out(signalList()); return 0; }
        for (const a of rest.slice(1)) { const n = signal(/^\d+$/.test(a) && a > 128 ? a - 128 : a); if (!n) io.err(`${a}: invalid signal specification`); else io.line(/^\d+$/.test(a) ? n : SIG[n]); }
        return io.code;
      }
      if (/^-[sn]$/.test(rest[0] || '') || (/^-./.test(rest[0] || '') && rest[0] !== '--')) {
        const flag = rest.shift(), name = /^-[sn]$/.test(flag) ? rest.shift() : flag.slice(1);
        if (name == null) { io.err(`${flag}: option requires an argument`); return 1; }
        sig = signal(name);
        if (sig == null) { io.err(`${name}: invalid signal specification`); return 1; }
      }
      if (rest[0] === '--') rest.shift();
      if (!rest.length) throw new Usage(how, 2);
      for (const a of rest) {
        const p = procs.get(Math.abs(a));
        if (a[0] === '%') {
          const job = jobBy(io, a);
          if (!job) continue;
          if (!isRunning(job) && !isStopped(job)) { io.err(`(${job.procs[0].pid}) - No such process`); continue; }
          if (!job.procs.some(ours)) { io.err(`(${job.procs[0].pid}) - Operation not permitted`); continue; }
          if (sig && isStopped(job) && /^(TERM|HUP)$/.test(sig)) job.told = false;
          if (sig) { job.did.push(sig); later(() => hitAll(job, sig)); } // it gets there when this one is done
        } else if (!/^-?\d+$/.test(a)) { io.err(`\`${a}': not a pid or valid job spec`); continue; } else if (!p) { io.err(`(${a}) - No such process`); continue; } else if (!ours(p)) { io.err(`(${a}) - Operation not permitted`); continue; } else if (sig) {
          const job = p.task?.job, now = () => (a[0] === '-' && job ? hitAll(job, sig) : hit(p, sig));
          job?.did.push(sig);
          if (p.task === task) now(); else later(now);
        }
        any = true;
      }
      return any ? 0 : 1;
    },
    disown(io, args) {
      const o = args.filter((a) => /^-[ahr]+$/.test(a)).join(''), want = args.filter((a) => !/^-[ahr]+$/.test(a));
      for (const j of want.length ? want.map((w) => (/^\d+$/.test(w) ? sh.jobs.find((x) => x.procs[0].pid === +w || x.pid === +w) || void io.err(`${w}: no such job`) : jobBy(io, w))) : /[ar]/.test(o) ? sh.jobs.filter((j) => !o.includes('r') || isRunning(j)) : [jobBy(io)]) {
        if (!j || o.includes('h')) continue;
        if (isStopped(j)) io.fds.err.write(`${me()}: warning: deleting stopped job ${j.n} with process group ${j.procs[0].pid}\n`);
        dropJob(j);
      }
      return io.code;
    },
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
      const was = { name: sh.name, line: sh.line, sourced: sh.sourced, args: sh.args };
      Object.assign(sh, { name: args[0], sourced: true }, args.length > 1 && { args: [sh.args[0], ...args.slice(1)] });
      try { return await lines(text, io.fds); } catch (e) { if (e instanceof Return) return e.exit; throw e; } finally { Object.assign(sh, was); }
    },
    history(io, [n]) {
      if (n === '-c') { history.length = 0; return; }
      io.out(history.map((l, i) => `${String(i + 1).padStart(5)}  ${l}\n`).slice(n ? -n : 0).join(''));
    },
    type(io, args) {
      const o = args.filter((x) => /^-\w/.test(x)).join('');
      for (const a of args.filter((x) => !/^-\w/.test(x))) {
        const hit = lookUp(a), is = [];
        if (alias.has(a)) is.push(['alias', `${a} is aliased to \`${alias.get(a)}'`]);
        if (KEYWORD.test(a)) is.push(['keyword', `${a} is a shell keyword`]);
        if (sh.funcs.has(a)) is.push(['function', `${a} is a function\n${told(a).trimEnd()}`]);
        if (BUILTINS[a]) is.push(['builtin', `${a} is a shell builtin`]);
        if (hit) is.push(['file', ran.get(a) === hit.path && !o.includes('a') ? `${a} is hashed (${hit.path})` : `${a} is ${hit.path}`]);
        if (!is.length) { if (o.includes('t')) io.code = 1; else io.err(`${a}: not found`); }
        (o.includes('a') ? is : is.slice(0, 1)).forEach(([what, says]) => io.line(o.includes('t') ? what : says));
      }
    },
    umask(io, args) {
      const v = args.find((a) => a !== '-S');
      if (v == null) io.line(args[0] === '-S' ? 'ugo'.split('').map((w, i) => `${w}=${rwx({ type: '', mode: ~sh.umask & 0o777 }).slice(i * 3, i * 3 + 3).replace(/-/g, '')}`).join(',') : String(sh.umask.toString(8)).padStart(4, '0'));
      else if (/^[0-7]{1,4}$/.test(v)) sh.umask = parseInt(v, 8) & 0o777; else io.err(`${v}: octal number out of range`);
    },
    set(io, args) {
      if (!args.length) return io.out([...sh.vars].sort().map(([k, v]) => `${k}=${/^[\w@%+:,./-]*$/.test(v) ? v : single(v)}\n`).join(''));
      for (let k = 0; k < args.length; k++) {
        const a = args[k], on = a[0] === '-';
        if (a === '--') { sh.args = [sh.args[0], ...args.slice(k + 1)]; return 0; }
        if (!/^[-+]./.test(a)) { sh.args = [sh.args[0], ...args.slice(k)]; return 0; }
        for (const c of a.slice(1)) {
          if (c === 'o') {
            const name = args[++k];
            if (name == null) { io.out(Object.keys(SETS).sort().map((n) => (on ? `${n.padEnd(15)}\t${sh.on[SETS[n]] ? 'on' : 'off'}\n` : `set ${sh.on[SETS[n]] ? '-' : '+'}o ${n}\n`)).join('')); return 0; }
            if (!SETS[name]) { io.err(`${name}: invalid option name, or not one this practice shell knows`); return 2; }
            sh.on[SETS[name]] = on;
          } else if (Object.values(SETS).includes(c) && c !== 'P') sh.on[c] = on; else if (!/[hmBH]/.test(c)) { io.err(`${a[0]}${c}: invalid option, or not one this practice shell knows`); return 2; }
        }
      }
      return 0;
    },
    async read(io, args) {
      const o = {}, names = [];
      for (let k = 0; k < args.length; k++) {
        if (args[k] === '--') { names.push(...args.slice(k + 1)); break; }
        if (!/^-./.test(args[k])) { names.push(...args.slice(k)); break; }
        for (let j = 1; j < args[k].length; j++) {
          const c = args[k][j];
          if (/[rse]/.test(c)) { o[c] = true; continue; }
          if (!/[pndNta]/.test(c)) { io.err(`-${c}: invalid option, or not one this practice shell knows`); return 2; }
          o[c] = args[k].slice(j + 1) || args[++k];
          break;
        }
      }
      for (const n of names) if (!/^[A-Za-z_]\w*$/.test(n)) { io.err(`\`${n}': not a valid identifier`); return 1; }
      const from = io.fds.in, stop = o.d == null ? '\n' : o.d[0] || '\0', most = +(o.n ?? o.N ?? Infinity);
      if (from.tty && o.p) io.fds.err.write(o.p);
      let line = '', code = 0;
      for (;;) { // a \ at its end goes on with the next one
        let bit;
        if (from.tty) { const l = await typed({ hidden: !!o.s }); if (l == null) { code = 1; bit = ''; } else bit = l; } else {
          const { text } = from, end = text.indexOf(stop), to = Math.min(end < 0 ? text.length : end, most - line.length);
          bit = text.slice(0, to);
          from.text = text.slice(to === end ? to + 1 : to);
          if (end < 0 && to === text.length && most === Infinity) code = 1;
        }
        line += bit;
        if (o.r || code || !/(^|[^\\])(\\\\)*\\$/.test(bit)) break;
        line = line.slice(0, -1);
      }
      line = line.slice(0, most);
      const hide = (s) => (o.r ? s : s.replace(/\\([\s\S])/g, (all, c) => String.fromCharCode(0xe000 + c.charCodeAt(0)))), show = (s) => (o.r ? s : s.replace(/[\ue000-\uefff]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xe000)).replace(/\\$/, '')); // what has a \ before it doesn't count as a separator
      if (o.a) { const [bits, hard] = apart(hide(line)); assign(o.a, bits.filter((b, i) => !(i % 2) && (b || (hard && i < bits.length - 1))).map(show)); return code; }
      if (!names.length) { assign('REPLY', show(hide(line))); return code; }
      const [list] = o.N ? [[hide(line)]] : apart(hide(line), names.length);
      names.forEach((n, i) => assign(n, show(list[i] || '')));
      return code;
    },
    exit(io, [n]) {
      if (control() && sh.jobs.some(isStopped) && !/^(exit|logout|jobs)$/.test(sh.own)) { io.fds.err.write('exit\nThere are stopped jobs.\n'); return 1; } // the second time it does
      if (n != null && !/^[-+]?\d+$/.test(n)) { io.err(`${n}: numeric argument required`); throw new Leave(2, true); }
      throw new Leave(n == null ? sh.code : +n & 255, true);
    },
    true() {}, false: () => 1, ':': () => {},
    help(io) {
      const names = [...Object.keys(BUILTINS).filter((n) => /^\w+$/.test(n)), ...Object.keys(PROGRAMS).filter((n) => !PROGRAMS[n][4])];
      io.line('This practice shell knows these. man and --help say more about each:\n');
      io.out(grid([...new Set(names)].sort(), io.tty ? width() : 80));
    },
    test(io, args) { return test(args) ? 0 : 1; },
    '['(io, args) { if (args[args.length - 1] !== ']') { io.err("missing `]'"); return 2; } return test(args.slice(0, -1), '[') ? 0 : 1; },
  };
  // %1, %+, %-, %sleep or %?ee
  function jobBy(io, w) {
    const k = (w || '').replace(/^%/, ''), named = () => { const l = sh.jobs.filter((j) => (k[0] === '?' ? j.text.includes(k.slice(1)) : j.text.startsWith(k))); return l.length > 1 ? 'many' : l[0]; };
    if (w && w[0] !== '%') io.fds.err.write(`${me()}: ${io.name}: warning: ${w}: job specification requires leading \`%'\n`);
    const j = /^\d+$/.test(k) ? sh.jobs.find((x) => x.n === +k) : /^[%+]?$/.test(k) ? sh.plus : k === '-' ? sh.minus : named();
    if (j === 'many') { io.err(`${k}: ambiguous job spec`); return null; }
    if (!j) io.err(`${w || 'current'}: no such job`);
    return j || null;
  }
  const signal = (s) => { const n = String(s).toUpperCase().replace(/^SIG/, ''); return n === '0' ? '' : /^\d+$/.test(n) ? SIGNALS[n - 1] : SIG[n] ? n : undefined; }; // its name, however it was written. '' for 0, which only asks
  const signalList = () => { const l = [...SIGNALS.map((n, i) => [i + 1, `SIG${n}`]), ...Array.from({ length: 31 }, (_, i) => [34 + i, i < 16 ? `SIGRTMIN${i ? `+${i}` : ''}` : `SIGRTMAX${i < 30 ? `-${30 - i}` : ''}`])]; return l.map(([n, t], i) => `${String(n).padStart(2)}) ${t}${i % 5 === 4 || i === l.length - 1 ? (i === l.length - 1 ? '\t\n' : '\n') : '\t'}`).join(''); };
  const ours = (p) => !sh.uid || p.uid === sh.uid; // whether you may send it a signal
  BUILTINS['.'] = BUILTINS.source;
  BUILTINS.logout = BUILTINS.exit;
  BUILTINS.typeset = BUILTINS.declare;
  Object.setPrototypeOf(BUILTINS, null); // or else "constructor" would be one
  // commands the way bash writes them down. flat: for jobs, where those in a row stay on their line
  function writer(flat) {
    const w = (parts) => parts.raw ?? parts.map((p) => p.v).join(''), words = (l) => l.map(w).filter(Boolean).join(' '), pad = (n) => ' '.repeat(n * 4);
    const io = (l) => l.map((r) => ` ${r.fd ?? ''}${r.op}${/^(<<-?|[<>]&)$/.test(r.op) ? '' : ' '}${w(r.word)}`).join(''), docs = (l) => l.filter((r) => r.body).map((r) => `\n${r.body.raw}`).join('');
    const test = (t) => (t.and ? `${test(t.and[0])} && ${test(t.and[1])}` : t.or ? `${test(t.or[0])} || ${test(t.or[1])}` : t.group ? `( ${test(t.group)} )` : t.not ? `! ${test(t.not)}` : t.one ? (t.bare ? w(t.x) : `${t.one} ${w(t.x)}`) : `${w(t.x)} ${t.two} ${w(t.y)}`);
    const set = (e) => (e.list ? `${e.raw}(${words(e.list)})` : e.raw);
    const pipe1 = (p, n) => (p.not ? '! ' : '') + p.cmds.map((c) => one(c, n)).join(' | ');
    function list(l, n) { // one below the other, but && and || stay on their line
      let out = '';
      l.forEach((p, i) => { out += (i ? (p.op === ';' ? `${l[i - 1].bg ? ' &' : out.endsWith('\n') ? '' : ';'}${flat ? ' ' : `\n${pad(n)}`}` : ` ${p.op} `) : pad(n)) + pipe1(p, n); });
      return out + (l.length && l[l.length - 1].bg ? ' &' : '');
    }
    const line = (l, n) => list(l, n).trimStart(), close = (l) => (l.length && l[l.length - 1].bg ? '' : ';');
    function one(c, n) {
      const body = () => {
        switch (c.kind) {
          case undefined: return [...c.env.map(set), ...c.words.map(w).filter(Boolean)].join(' ');
          case 'sum': return `((${c.text}))`;
          case 'cond': return `[[ ${test(c.test)} ]]`;
          case 'sub': return `( ${line(c.list, n)} )`;
          case 'group': return flat ? `{ ${line(c.list, n)}${close(c.list)} }` : `{ \n${list(c.list, n + 1)}\n${pad(n)}}`;
          case 'if': { // an elif is an if in the else
            const arm = (k) => { const [a, b] = c.arms[k], deep = n + k, more = c.arms[k + 1]; return `if ${line(a, deep)}; then\n${list(b, deep + 1)}${close(b)}\n${more ? `${pad(deep)}else\n${pad(deep + 1)}${arm(k + 1)};\n` : c.other ? `${pad(deep)}else\n${list(c.other, deep + 1)}${close(c.other)}\n` : ''}${pad(deep)}fi`; };
            return arm(0);
          }
          case 'while': return `${c.until ? 'until' : 'while'} ${line(c.test, n)}; do\n${list(c.body, n + 1)}${close(c.body)}\n${pad(n)}done`;
          case 'for': return `for ${c.name} in ${c.words ? words(c.words) : '"$@"'};\n${pad(n)}do\n${list(c.body, n + 1)}${close(c.body)}\n${pad(n)}done`;
          case 'count': return `for ((${c.three.map((s) => s.trim() || '1').join('; ')}))\n${pad(n)}do\n${list(c.body, n + 1)}${close(c.body)}\n${pad(n)}done`;
          case 'case': return `case ${w(c.what)} in \n${c.arms.map((a) => `${pad(n + 1)}${a.fits.map(w).join(' | ')})\n${a.list.length ? list(a.list, n + 2) : ''}\n${pad(n + 1)}${a.stop || ';;'}\n`).join('')}${pad(n)}esac`;
          default: return `function ${c.name} () \n${pad(n)}${one(c.body, n)}`;
        }
      };
      return body() + (c.kind || c.words.length || c.env.length ? io(c.io) : io(c.io).trimStart()) + docs(c.io);
    }
    return { list, one };
  }
  const told = (name) => { const b = sh.funcs.get(name), group = b.kind === 'group'; return `${name} () \n${group ? '' : '{ \n    '}${writer().one(b, group ? 0 : 1)}${group ? '' : '\n}'}\n`; };
  const written = (list) => writer(true).list(list.map((p, i) => ({ ...p, bg: p.bg && i < list.length - 1, not: p.not && i > 0 })), 0);
  function test(a, name = 'test') {
    const no = (what) => { throw new Usage(`${me()}: ${name}: ${what}\n`, 2); };
    if (a.length > 3 && !(a.length === 4 && a[0] === '!')) { // several, with -a, -o and ( )
      let i = 0;
      const or = () => { let v = and(); while (a[i] === '-o') { i++; const w = and(); v = v || w; } return v; }, and = () => { let v = one(); while (a[i] === '-a') { i++; const w = one(); v = v && w; } return v; };
      const one = () => {
        if (i >= a.length) no('argument expected');
        if (a[i] === '!') { i++; return !one(); }
        if (a[i] === '(') { i++; const v = or(); if (a[i] !== ')') no("`)' expected"); i++; return v; }
        const n = i + 2 < a.length && TWO.test(a[i + 1]) && a[i + 1] !== '=~' ? 3 : i + 1 < a.length && ONE.test(a[i]) && !/^-[ao]$/.test(a[i + 1]) ? 2 : 1;
        i += n;
        return test(a.slice(i - n, i), name);
      };
      const v = or();
      if (i < a.length) no('too many arguments');
      return v;
    }
    if (a[0] === '!' && a.length > 1) return !test(a.slice(1), name);
    if (a.length < 2) return !!a[0];
    const [x, op, y] = a;
    if (x === '(' && y === ')') return !!op;
    if (a.length === 2) {
      if (!ONE.test(x)) no(`${x}: unary operator expected`);
      return fits(x, op);
    }
    if (/^-(nt|ot|ef)$/.test(op)) return aged(x, op, y);
    if (/^-(eq|ne|lt|le|gt|ge)$/.test(op)) { for (const v of [x, y]) if (!/^\s*[-+]?\d+\s*$/.test(v)) no(`${v}: integer expected`); } else if (!/^(=|==|!=|<|>)$/.test(op)) no(`${op}: binary operator expected`);
    return { '=': x === y, '==': x === y, '<': x < y, '>': x > y, '!=': x !== y, '-eq': +x === +y, '-ne': +x !== +y, '-lt': +x < +y, '-le': +x <= +y, '-gt': +x > +y, '-ge': +x >= +y }[op] ?? false;
  }
  // The numbers of printf, as exactly as C has them: a value is a fraction [n, d], never below 0
  const TEN = (n) => 10n ** BigInt(n), even = (n, d) => { const q = n / d, r = 2n * (n % d); return r > d || (r === d && q & 1n) ? q + 1n : q; }; // a half goes to the even side
  const after = ([n, d], p) => { const s = String(even(n * TEN(p), d)).padStart(p + 1, '0'); return [s.slice(0, s.length - p), s.slice(s.length - p)]; }; // what is before the point, and p digits after it
  const leading = ([n, d], p) => { // its first p + 1 digits, and the power of ten of the first of them
    if (!n) return ['0'.repeat(p + 1), 0];
    let x = String(n).length - String(d).length;
    if (x >= 0 ? n < d * TEN(x) : n * TEN(-x) < d) x--;
    const s = String(p >= x ? even(n * TEN(p - x), d) : even(n, d * TEN(x - p)));
    return s.length > p + 1 ? [s.slice(0, -1), x + 1] : [s, x];
  };
  const fraction = (x) => { let d = 1n; while (x % 1) { x *= 2; d *= 2n; } return [BigInt(x), d]; };
  const nearest = (digits, dot, e) => { // the nearest number bash can count with, which has 64 bits. null: too big for it
    const x = e - dot.length, size = (v) => v.toString(2).length;
    let n = BigInt(digits + dot || 0), d = 1n;
    if (!n || x < -5200) return [0n, 1n];
    if (x + String(n).length > 4933) return null;
    if (x < 0) d = TEN(-x); else n *= TEN(x);
    const at = (s) => (s < 0 ? even(n, d << BigInt(-s)) : even(n << BigInt(s), d));
    let s = 64 - size(n) + size(d), m = at(s);
    if (m >= 1n << 64n) m = at(--s);
    return s < 0 ? [m << BigInt(-s), 1n] : [m, 1n << BigInt(s)];
  };
  // One number in one of printf's ways. v: a BigInt for d i o u x X, and for the others { minus, x: the fraction, or word: inf or nan }
  function figure(flags, k, w, p, v) {
    const has = (f) => flags.includes(f), low = k.toLowerCase(), thousands = (s) => (has("'") ? s.replace(/\B(?=(\d{3})+$)/g, ',') : s);
    let zeros = has('0') && !has('-'), front = '', body, minus = false;
    if (/[diouxX]/.test(k)) {
      if (/[di]/.test(k)) { minus = v < 0n; body = String(minus ? -v : v); } else body = BigInt.asUintN(64, v).toString({ o: 8, u: 10 }[k] || 16);
      if (p != null) { body = p || v ? body.padStart(p, '0') : ''; zeros = false; }
      if (has('#')) { if (k === 'o' && body[0] !== '0') body = `0${body}`; else if (low === 'x' && v) front = '0x'; }
      if (/[diu]/.test(k)) body = thousands(body);
    } else if (v.word) { ({ minus, word: body } = v); zeros = false; } else {
      const dot = (a, b) => (b || has('#') ? `${a}.${b}` : a), power = (s, e) => `${dot(s[0], s.slice(1))}e${e < 0 ? '-' : '+'}${String(Math.abs(e)).padStart(2, '0')}`, short = (s) => (has('#') ? s : s.replace(/0+$/, ''));
      ({ minus } = v);
      if (low === 'f') { const [a, b] = after(v.x, p ?? 6); body = dot(thousands(a), b); } else if (low === 'e') body = power(...leading(v.x, p ?? 6)); else {
        const n = p === 0 ? 1 : p ?? 6, [s, e] = leading(v.x, n - 1);
        if (e < -4 || e >= n) body = power(short(s), e); else { const [a, b] = after(v.x, n - 1 - e); body = dot(thousands(a), short(b)); }
      }
    }
    const sign = minus ? '-' : /[ouxX]/.test(k) ? '' : has('+') ? '+' : has(' ') ? ' ' : '';
    if (k !== low) { front = front.toUpperCase(); body = body.toUpperCase(); }
    return has('-') ? (sign + front + body).padEnd(w) : zeros ? sign + front + body.padStart(w - sign.length - front.length, '0') : (sign + front + body).padStart(w);
  }
  const FORMAT = /%([-+ 0#']*)(\*|\d+)?(?:(\.)(\*|-?\d+)?)?[hjlLtz]*(?:\(([^)]*)\)T|([\s\S]?))/g;
  function outline(f, words) { // the format, cut into words and what is to be filled in
    const all = [];
    let at = 0;
    for (const m of f.matchAll(FORMAT)) { all.push(words(f.slice(at, m.index)), { text: m[0], at: m.index, flags: m[1], w: m[2], p: m[3] && (m[4] || '0'), time: m[5], k: m[6] }); at = m.index + m[0].length; }
    return [...all, words(f.slice(at))].filter((x) => x !== '');
  }
  const again = (s) => { // so that it can be typed again: %q
    if (!s) return "''";
    if (/[\x00-\x1f\x7f]/.test(s)) return `$'${s.replace(/[\x00-\x1f\x7f\\']/g, (c) => { const e = Object.keys(ESC).find((k) => ESC[k] === c && k !== 'e'); return e ? `\\${e}` : c === "'" ? "\\'" : `\\${c.charCodeAt(0).toString(8).padStart(3, '0')}`; })}'`;
    return s.replace(/[ !"$&'()*,;<>?[\\\]^`{|}]|^[#~]/g, '\\$&').replace(/([:=])~/g, '$1\\~');
  };
  function printed(io, f, args, now) { // the shell's printf. It goes through the format again for as long as there is something left. now: it's for the screen, line by line
    let out = '', i = 0;
    const oops = (text) => { const n = out.lastIndexOf('\n') + 1; if (now && n) { io.out(whole8(out.slice(0, n))); out = out.slice(n); } io.err(text); };
    const code = (c) => { if (/[xuU]/.test(c)) oops(`missing ${c === 'x' ? 'hex' : 'unicode'} digit for \\${c}`); }, odd = (v) => oops(`${v}: invalid ${/^0\d/.test(v) ? 'octal ' : v.startsWith('0x') ? 'hex ' : ''}number`);
    const all = outline(f, (s) => escapes(s, 'format', code)), next = () => (i++, args[i - 1]), size = (s) => (/^[\x00-\x7f]*$/.test(s) ? s.length : bytes(s));
    const count = (v, signed = true) => { // the number a text starts with
      if (v == null) return 0n;
      if (/^['"]/.test(v)) return BigInt(v.codePointAt(1) || 0);
      const [got, sign, digits] = /^\s*([-+]?)(0[xX][\da-fA-F]+|0[0-7]*|[1-9]\d*)/.exec(v) || [''], below = sign === '-', top = signed ? (1n << 63n) - (below ? 0n : 1n) : (1n << 64n) - 1n;
      let n = digits ? BigInt(/^0[0-7]/.test(digits) ? `0o${digits.slice(1)}` : digits) : 0n;
      if (!got || got.length < v.length) odd(v);
      if (n > top) { oops(`${v}: Numerical result out of range`); if (!signed) return top; n = top; }
      return below ? -n : n;
    };
    const real = (v) => {
      if (v == null) return { x: [0n, 1n] };
      if (/^['"]/.test(v)) return { x: [BigInt(v.codePointAt(1) || 0), 1n] };
      const [got, sign, hex, a, b = '', e = 0, word] = /^\s*([-+]?)(?:(0[xX][\da-fA-F]+)|(\d+|(?=\.\d))(?:\.(\d*))?(?:[eE]([-+]?\d+))?|(inf(?:inity)?|nan))/i.exec(v) || [''];
      if (!got || got.length < v.length) odd(v);
      const x = hex ? [BigInt(hex), 1n] : a == null ? [0n, 1n] : nearest(a, b, +e);
      if (!x) oops(`${v}: Numerical result out of range`);
      return { minus: sign === '-', x, word: word ? word.slice(0, 3).toLowerCase() : x ? '' : 'inf' };
    };
    do {
      const from = i;
      for (const one of all) {
        if (typeof one === 'string' || one.text === '%%') { out += one.text ? '%' : one; continue; }
        const { k, time } = one;
        let { flags } = one, w = one.w === '*' ? Number(count(next())) : +(one.w || 0), p = one.p == null ? null : one.p === '*' ? Number(count(next())) : +one.p;
        if (w < 0) { flags += '-'; w = -w; }
        w = Math.min(w, 1e6);
        p = p < 0 ? null : p && Math.min(p, 1e5);
        const put = (s) => { // width and precision are bytes here, not characters
          let n = size(s);
          if (p != null && n > p) { s = n === s.length ? s.slice(0, p) : UTF.decode(utf(s).slice(0, p)); n = p; }
          out += flags.includes('-') ? s + ' '.repeat(Math.max(0, w - n)) : ' '.repeat(Math.max(0, w - n)) + s;
        };
        if (time != null) { const v = count(next() ?? '-1'); put(strftime(time || '%X', v < 0n && v > -3n ? clock() : Number(v) * 1000)); } else if (k === 's') put(next() ?? ''); else if (k === 'b') { const [s, stop] = upTo(escapes(next() ?? '', 'b', code)); put(s); if (stop) return whole8(out); } else if (k === 'q' || k === 'Q') put(again(next() ?? '')); else if (k === 'c') { const s = next() || '\0'; p = null; put(s.charCodeAt(0) < 128 ? s[0] : '\ufffd'); } else if (/^[diouxXeEfFgG]$/.test(k)) { const s = figure(flags, k, w, p, /[diouxX]/.test(k) ? count(next(), /[di]/.test(k)) : real(next())); out += s; } else if (k === 'n') { const n = next(); if (n) assign(n, String(bytes(out))); } else {
          oops(!k ? "`%': missing format character" : /[aA]/.test(k) ? `%${k}: not in this practice shell` : `\`${k}': invalid format character`);
          return whole8(out);
        }
      }
      if (i === from) break;
    } while (i < args.length);
    return whole8(out);
  }
  const endless = (v) => (Number.isNaN(v) ? '-nan' : v < 0 ? '-inf' : '+inf'), said = (v) => (typeof v !== 'number' ? v : Number.isInteger(v) ? (Math.abs(v) < 1e21 ? String(v) : String(BigInt(v))) : !Number.isFinite(v) ? endless(v) : figure('', 'g', 0, null, { minus: v < 0, x: fraction(Math.abs(v)) })); // a number as awk writes it
  function filled(f, args) { // awk's printf: it counts characters, and a word is the number it starts with
    let out = '', i = 0;
    const next = (one) => { if (i >= args.length) throw new Usage(`awk: cmd. line:1: fatal: not enough arguments to satisfy format string\n\t\`${f}'\n\t${' '.repeat(one.at + 1)}^ ran out for this one\n`, 2); return args[i++]; }, num = (v) => (typeof v === 'number' ? v : parseFloat(v) || 0);
    for (const one of outline(f, (s) => s)) {
      if (typeof one === 'string') { out += one; continue; }
      const { k } = one;
      let { flags } = one, w = one.w === '*' ? Math.trunc(num(next(one))) : +(one.w || 0), p = one.p == null ? null : one.p === '*' ? Math.trunc(num(next(one))) : +one.p;
      if (w < 0) { flags += '-'; w = -w; }
      w = Math.min(w, 1e6);
      p = p < 0 ? null : p && Math.min(p, 1e5);
      const put = (s) => { const gap = ' '.repeat(Math.max(0, w - [...s].length)); out += flags.includes('-') ? s + gap : gap + s; };
      if (k === '%') out += '%'; else if (k === 's') { const s = said(next(one)); put(p == null ? s : [...s].slice(0, p).join('')); } else if (k === 'c') { const v = next(one); put(typeof v === 'number' ? String.fromCodePoint(Math.min(0x10ffff, Math.max(0, Math.trunc(v)))) : [...v][0] || ''); } else if (/^[diouxXeEfFgG]$/.test(k)) {
        const v = num(next(one));
        if (!Number.isFinite(v)) put(endless(v)); else out += figure(flags, k, w, p, /[diouxX]/.test(k) ? BigInt(Math.trunc(v)) : { minus: v < 0 || Object.is(v, -0), x: fraction(Math.abs(v)) });
      } else out += one.text;
    }
    return out;
  }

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
    if (n.prog) return `ELF 64-bit LSB pie executable, ${FAR ? 'ARM aarch64, version 1 (SYSV), dynamically linked, interpreter /lib/ld-linux-aarch64.so.1, for GNU/Linux 3.7.0' : 'x86-64, version 1 (SYSV), dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, for GNU/Linux 4.4.0'}, stripped`;
    if (n.pack) return n.pack.kind === 'deb' ? 'Debian binary package (format 2.0), with control.tar.xz, data compression xz' : 'Zstandard compressed data (v0.8+), Dictionary ID: None';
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
    const [o, rest] = io.opts('camd:t:r:', { 'no-create': 'c', date: 'd', reference: 'r' }), invalid = (s) => { throw new Usage(`touch: invalid date format ${curly(s)}\n`); };
    io.need(rest, 1, 'missing file operand');
    let at = clock();
    if (o.r) { const n = attempt(io, `failed to get attributes of ${q(o.r)}`, () => get(o.r)); if (!n) return; at = n.at; }
    if (o.d != null) { at = dated(o.d); if (Number.isNaN(at)) invalid(o.d); }
    if (o.t) { // [[CC]YY]MMDDhhmm[.ss]
      const m = o.t.match(/^(?:(\d\d)?(\d\d))?(\d\d)(\d\d)(\d\d)(\d\d)(?:\.(\d\d))?$/), y = !m?.[2] ? new Date(at).getFullYear() : m[1] ? +(m[1] + m[2]) : (m[2] > 68 ? 1900 : 2000) + +m[2];
      if (!m || m[3] < 1 || m[3] > 12 || m[4] < 1 || m[4] > 31 || m[5] > 23 || m[6] > 59) invalid(o.t);
      at = new Date(y, m[3] - 1, m[4], m[5], m[6], m[7] || 0).getTime();
    }
    const set = (n) => { if (!o.a || o.m) n.at = at; }; // -a is for when it was last read, which nothing here shows
    for (const f of rest.filter((x) => x !== '-')) attempt(io, f.endsWith('/') ? `setting times of ${q(f)}` : `cannot touch ${q(f)}`, () => {
      const w = walk(f);
      if (w.node) { if (w.node.uid !== sh.uid && !can(w.node, 2)) fail('EACCES'); set(w.node); } else if (!o.c) { if (f.endsWith('/')) fail('ENOENT'); set(put(w.dir, w.name, fresh('-', { data: '' }, 0o666))); }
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
  const CONTENT = ['data', 'size', 'prog', 'gz', 'tar', 'zip', 'plain', 'pack'];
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
    if (!o.f || o.f === '-') throw new Usage('tar: this practice shell needs the f, with a file name after it\n', 2);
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
    const missed = rest.filter((r) => !n.tar.some(([p]) => p === r || p === `${r}/` || p.startsWith(`${r.replace(/\/$/, '')}/`))), sorry = () => { missed.forEach((r) => io.fds.err.write(`tar: ${r}: Not found in archive\n`)); if (missed.length) { io.fds.err.write('tar: Exiting with failure status due to previous errors\n'); io.code = 2; } };
    if (o.t) { list.forEach(([p, x]) => io.line(row(p, x))); sorry(); return; }
    if (o.C && !attempt(io, `${o.C}: Cannot open`, () => get(o.C))) { io.fds.err.write('tar: Error is not recoverable: exiting now\n'); return 2; }
    unpack(io, list, o.C || '.', (p) => { if (o.v) io.line(p); });
    sorry();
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
    const had = seen(name)?.zip || [], n = attempt(io, name, () => open(name));
    if (!n) return 15;
    const now = new Map([...had, ...list]); // what was in it stays
    Object.assign(n, { zip: [...now], size: packed([...now]) + now.size * 60, data: 'PK\x03\x04\0' });
    if (!o.q) list.forEach(([p, x]) => io.line(`${had.some(([q]) => q === p) ? 'updating' : '  adding'}: ${p} (${x.type === '-' && sizeOf(x) > 60 ? `deflated ${(x.data || '').length < sizeOf(x) ? 2 : 48}%` : 'stored 0%'})`));
    return 0;
  }
  async function unzip(io) {
    const [o, [f, ...some]] = io.opts('lqd:on', {});
    if (!f) throw new Usage('unzip: which archive?\n', 10);
    let n; try { n = get(/\.zip$/.test(f) || walk(f).node ? f : `${f}.zip`); } catch { io.fds.err.write(`unzip:  cannot find or open ${f}, ${f}.zip or ${f}.ZIP.\n`); return 9; }
    if (!n.zip) { io.fds.err.write(`Archive:  ${f}\n  End-of-central-directory signature not found.  Either this file is not\n  a zipfile, or it constitutes one disk of a multi-part archive.\n`); return 9; }
    if (!o.q) io.line(`Archive:  ${f}`);
    const fits = (g) => ([p]) => globRe(g).test(p), list = some.length ? n.zip.filter((x) => some.some((g) => fits(g)(x))) : n.zip, unmet = some.filter((g) => !n.zip.some(fits(g)));
    if (o.l) {
      const at = (t) => { const d = new Date(t); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`; }, size = (x) => (x.type === '-' ? sizeOf(x) : 0);
      io.line(`  Length      Date    Time    Name\n---------  ---------- -----   ----\n${list.map(([p, x]) => `${String(size(x)).padStart(9)}  ${at(x.at)}   ${p}\n`).join('')}---------                     -------\n${String(list.reduce((s, [, x]) => s + size(x), 0)).padStart(9)}                     ${list.length} file${list.length === 1 ? '' : 's'}`);
      return unmet.length ? 11 : 0;
    }
    const dir = o.d || '.', shown = (p) => (o.d ? joined(dir, p) : p), made1 = [];
    let all = o.o ? 'y' : o.n ? 'n' : '', code = 0;
    for (const [p, x] of list) {
      let to = p, say = all;
      const there = () => seen(joined(dir, to), false);
      if (x.type === 'd') { if (there()) continue; made1.push([p, x]); }
      while (there() && !say) { // a file is there already: replace it?
        const a = await io.ask(`replace ${shown(to)}? [y]es, [n]o, [A]ll, [N]one, [r]ename: `, null);
        if (a == null) { io.fds.err.write(' NULL\n(EOF or read error, treating as "[N]one" ...)\n'); say = all = 'n'; code = 1; } else if (a[0] === 'A') say = all = 'y'; else if (a[0] === 'N') say = all = 'n'; else if (/^[ynY]/.test(a)) say = a[0].toLowerCase(); else if (/^[rR]/.test(a)) to = (await io.ask('new name: ')) || to; else io.fds.err.write(`error:  invalid response [${a || '{ENTER}'}]\n`);
      }
      if (there() && say === 'n') continue;
      if (!o.q) io.line(x.type === 'd' ? `   creating: ${shown(p)}` : `${sizeOf(x) > 60 ? '  inflating' : ' extracting'}: ${shown(to).padEnd(22)}  `);
      unpack(io, [[to, x]], dir, () => {});
    }
    unpack(io, made1, dir, () => {}); // their dates, now that everything is in them
    unmet.forEach((g) => io.fds.err.write(`caution: filename not matched:  ${g}\n`));
    return unmet.length ? 11 : code;
  }

  /* ------------------------------------------------------------------
     Text
     ------------------------------------------------------------------ */
  // a text as lines, without the last \n; and whether it had one
  const split = (text) => { const l = text.split('\n'); if (l[l.length - 1] === '') l.pop(); return l; };
  async function cat(io) {
    const [o, rest] = io.opts('nbeEAsT', { number: 'n', 'number-nonblank': 'b', 'show-ends': 'E', 'show-all': 'A' });
    let n = 0, start = true;
    for await (const [f, text] of io.texts(rest, undefined, true)) {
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
    if (!o.f && !o.F) return;
    // it goes on with what is added to them, until Ctrl+C. In a pipe it would never get to the other end
    const on = io.fds.out.text == null ? rest.filter((f) => f !== '-').flatMap((f) => { try { const n = get(f); return [{ f, n, had: (n.data || '').length }]; } catch { return []; } }) : [];
    for (let last = on[on.length - 1]; on.length;) {
      stirred();
      await nap(200);
      for (const w of on) {
        const { data = '' } = w.n;
        if (data.length < w.had) { io.fds.err.write(`tail: ${w.f}: file truncated\n`); w.had = 0; }
        if (data.length === w.had) continue;
        if (many && last !== w) io.line(`\n==> ${w.f} <==`);
        io.out(data.slice(w.had));
        w.had = data.length;
        last = w;
      }
    }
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
          if (named) { set += (LETTERS[named[1]] || '').replace(/[\\[\]^]/g, '\\$&'); j += named[0].length - 1; } else if (src[j] === '\\' && /[tn\\\]/]/.test(src[j + 1] || '') && more === 'awk') set += `\\${src[++j]}`; else set += /[\\[\]^]/.test(src[j]) ? `\\${src[j]}` : src[j];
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
      if ((m = s.match(/^"((?:[^"\\\n]|\\[\s\S])*)"/))) t.push({ k: 'str', v: escapes(m[1], 'awk'), i });
      else if (!value && (m = s.match(/^\/((?:[^/\\\n[]|\\.|\[\^?\]?[^\]\n]*\])*)\//))) t.push({ k: 're', v: m[1], i });
      else if ((m = s.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/))) t.push({ k: 'num', v: +m[0], i });
      else if ((m = s.match(/^[A-Za-z_]\w*/))) t.push({ k: /^(if|else|while|for|do|in|print|printf|next|exit|delete|break|continue|BEGIN|END|getline|function|return)$/.test(m[0]) ? 'word' : 'name', v: m[0], call: s[m[0].length] === '(', i });
      else if ((m = s.match(/^(?:&&|\|\||\+\+|--|[-+*/%^<>=!]=|!~|>>|[-+*/%^<>=!~?:$,;(){}[\]|\n])/))) t.push({ k: 'op', v: m[0], i });
      else no(i);
      i += m[0].length;
    }
    const E = { vars: new Map(Object.entries({ FS: ' ', OFS: ' ', ORS: '\n', NR: 0, FNR: 0, NF: 0, SUBSEP: '\x1c', FILENAME: '' })), rec: '', f: [], out: '', files: new Map() }, V = E.vars;
    const str = (v) => (v == null ? '' : typeof v === 'number' ? said(v) : String(v)), num = (v) => (typeof v === 'number' ? v : parseFloat(v == null ? 0 : String(v)) || 0);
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
          const s = k.v === 'print' ? (args.length ? args.map((a) => str(a())).join(str(V.get('OFS'))) : E.rec) + str(V.get('ORS')) : filled(str(args[0]()), args.slice(1).map((a) => { const v = a(); return typeof v === 'number' ? v : str(v); }));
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
      if (m[1] === 'F') fs = escapes(v ?? ' ', 'awk'); else if (m[1] === 'v') sets.push(v ?? ''); else throw new Usage('awk: this practice shell takes the program itself, not -f and a file\n', 2);
    }
    if (args[i] == null) throw new Usage("Usage: awk [-F fs] [-v var=value] 'program' [file ...]\n");
    const E = says({ name: 'awk' }, () => awkProgram(args[i])), files = args.slice(i + 1);
    if (fs != null) E.vars.set('FS', fs === 't' ? '\t' : fs);
    for (const s of sets) { const at = s.indexOf('='); if (at > 0) E.vars.set(s.slice(0, at), new Seen(escapes(s.slice(at + 1), 'awk'))); }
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
  // How far a clock is from UTC at some moment, in minutes, and what its time is called: TZ=Asia/Tokyo date
  const ZONES = { 'Asia/Tokyo': 'JST', 'Asia/Seoul': 'KST', 'Asia/Shanghai': 'CST', 'Asia/Taipei': 'CST', 'Asia/Hong_Kong': 'HKT', 'Asia/Manila': 'PST', 'Asia/Jakarta': 'WIB', 'Asia/Karachi': 'PKT', 'Asia/Dubai': '+04', 'Europe/Moscow': 'MSK', 'Africa/Lagos': 'WAT', 'Africa/Nairobi': 'EAT' }, zonesSeen = new Map(); // the names browsers don't know
  function zoneAt(at, tz = sh.vars.get('TZ')) {
    const m = tz?.match(/^(?:<([-+\w]+)>|([A-Za-z]{3,}))([-+]?)(\d\d?)(?::(\d\d))?$/); // UTC+3 is a place where it's three hours less, that's how it was once agreed
    if (m) return [(m[3] === '-' ? 1 : -1) * (m[4] * 60 + +(m[5] || 0)), m[1] || m[2]];
    if (tz === '') return [0, 'UTC'];
    try {
      const says = (l, long) => new Intl.DateTimeFormat(l, { timeZone: tz, timeZoneName: long ? 'longOffset' : 'short' }).formatToParts(at).find((p) => p.type === 'timeZoneName').value;
      const [, minus, h, min] = tz == null ? [] : says('en-GB', true).match(/([-+])(\d+):?(\d+)?/) || ['', '+', 0], away = tz == null ? -new Date(at).getTimezoneOffset() : (minus === '-' ? -1 : 1) * (h * 60 + +(min || 0)), key = `${tz}|${away}`, a = Math.abs(away);
      if (!zonesSeen.has(key)) zonesSeen.set(key, ZONES[tz || Intl.DateTimeFormat().resolvedOptions().timeZone] || ['en-GB', 'en-US', 'en-AU', 'en-IN', 'en-ZA'].map((l) => says(l)).find((n) => !/\d/.test(n)) || `${away < 0 ? '-' : '+'}${p2(Math.floor(a / 60))}${a % 60 ? p2(a % 60) : ''}`);
      return [away, zonesSeen.get(key)];
    } catch { return [0, /^[A-Za-z]{3,}/.exec(tz)?.[0] || 'UTC']; }
  }
  function dated(text, utc) { // a time in words, as date -d and touch -d take it: yesterday, 2 days ago, 24 Dec 2026 15:30, @0. NaN if it isn't one
    const other = text.match(/^\s*TZ="([^"]*)"\s*/), away = (t) => (utc && !other ? 0 : zoneAt(t, other?.[1])[0] * 6e4);
    if (other) text = text.slice(other[0].length);
    const now = new Date(clock() + away(clock())), by = { year: 0, month: 0, day: 0, ms: 0 }, MS = { sec: 1e3, second: 1e3, min: 6e4, minute: 6e4, hour: 36e5 }, month = (m) => MONTHS.findIndex((x) => m.startsWith(x.toLowerCase())), on = (y, mo, d) => new Date(Date.UTC(y, mo, d));
    let left = ` ${text.toLowerCase().replace(/[\s,]+/g, ' ').trim()} `, day = null, time = null, week = null, zone = null, m;
    const take = (re) => { m = left.match(re); if (m) left = `${left.slice(0, m.index)} ${left.slice(m.index + m[0].length)}`; return m; };
    if ((m = left.match(/^ @(-?\d+(\.\d+)?) $/))) return m[1] * 1000;
    if (take(/ (\d{4})[-/](\d\d?)[-/](\d\d?)(t(?=\d)|(?= ))/)) day = [+m[1], m[2] - 1, +m[3]];
    else if (take(/ (\d\d?)[ -](jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*([ -](\d{4}))?(?= )/)) day = [+(m[4] || now.getUTCFullYear()), month(m[2]), +m[1]];
    else if (take(/ (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d\d?)( (\d{4}))?(?= )/)) day = [+(m[4] || now.getUTCFullYear()), month(m[1]), +m[2]];
    if (take(/ (\d\d?):(\d\d)(:(\d\d)(\.\d+)?)?( ?(am|pm))?( ?([-+])(\d\d?):?(\d\d)?(?= )|z(?= )| (utc|gmt)(?= ))?(?= )/)) { // a + after a time is a time zone, in the real one too
      time = [m[7] ? (m[1] % 12) + (m[7] === 'pm' ? 12 : 0) : +m[1], +m[2], +(m[4] || 0)];
      if (m[8]) zone = m[9] ? (m[9] === '-' ? -1 : 1) * (m[10] * 60 + +(m[11] || 0)) : 0;
    }
    else if (take(/ (\d\d?) ?(am|pm)(?= )/)) time = [(m[1] % 12) + (m[2] === 'pm' ? 12 : 0), 0, 0];
    while (take(/ (now|today|yesterday|tomorrow)(?= )/)) by.day += { yesterday: -1, tomorrow: 1 }[m[1]] || 0;
    while (take(/ (([-+] ?)?\d+|next|last|this)? ?(sec|second|min|minute|hour|day|week|fortnight|month|year)s?( ago)?(?= )/)) {
      const n = (m[1] == null || m[1] === 'next' ? 1 : m[1] === 'last' ? -1 : m[1] === 'this' ? 0 : Number(m[1].replace(' ', ''))) * (m[4] ? -1 : 1), u = m[3];
      if (MS[u]) by.ms += n * MS[u]; else if (u === 'week' || u === 'fortnight') by.day += n * (u === 'week' ? 7 : 14); else by[u] += n;
    }
    if (take(/ ((next|last|this) )?(sun|mon|tue|wed|thu|fri|sat)[a-z]*(?= )/)) week = [WEEK.findIndex((w) => w.toLowerCase() === m[3]), { next: 1, last: -1 }[m[2]] || 0];
    const [y, mo, d] = day || [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()], [h, mi, sec] = time || (day || week ? [0, 0, 0] : [now.getUTCHours(), now.getUTCMinutes(), now.getUTCSeconds()]);
    if (left.trim() || Math.abs(zone) > 1440 || h > 23 || mi > 59 || sec > 60 || on(y, mo, d).getUTCMonth() !== mo || !d) return NaN;
    const ahead = week ? (week[0] - on(y, mo, d).getUTCDay() + 7) % 7 + 7 * (week[1] - (week[1] > 0 && on(y, mo, d).getUTCDay() !== week[0] ? 1 : 0)) : 0;
    const parts = [y + by.year, mo + by.month, d + by.day + ahead, h, mi, sec, time || day || week ? 0 : now.getUTCMilliseconds()], t = Date.UTC(...parts);
    const from = (x) => x - away(x - away(x)), first = Date.UTC(y, mo, d + ahead, h, mi, sec);
    if (zone != null) return t - zone * 6e4 + by.ms;
    return from(first) + away(from(first)) === first ? from(t) + by.ms : NaN; // the clocks went forward over some times that never were
  }
  const inC = (what) => /^(C|POSIX)(\.|$)/.test(['LC_ALL', what, 'LANG'].map((k) => sh.vars.get(k)).find(Boolean) || 'C'); // LC_ALL=C sort: without the habits of any country
  function strftime(text, real, utc) { // date's formats, and those of printf's %(…)T
    const plain = inC('LC_TIME');
    const [z, zone] = utc ? [0, 'UTC'] : zoneAt(real), d = new Date(real + z * 6e4), a = Math.abs(z), year = d.getUTCFullYear(), noon = () => (d.getUTCHours() < 12 ? 'am' : 'pm'), long = (o) => d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
    const day = Math.floor((Date.UTC(year, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(year, 0, 0)) / DAY), thu = new Date(Date.UTC(year, d.getUTCMonth(), d.getUTCDate() + 4 - (d.getUTCDay() || 7))), theirs = thu.getUTCFullYear(), weeks = (from) => Math.floor((day + 6 - ((d.getUTCDay() + 7 - from) % 7)) / 7); // the year a week belongs to is that of its Thursday
    const NUMBERS = { Y: [year, 1], y: [year % 100, 2], C: [Math.floor(year / 100), 2], G: [theirs, 1], g: [theirs % 100, 2], m: [d.getUTCMonth() + 1, 2], d: [d.getUTCDate(), 2], e: [d.getUTCDate(), 2, ' '], H: [d.getUTCHours(), 2], I: [d.getUTCHours() % 12 || 12, 2], k: [d.getUTCHours(), 2, ' '], l: [d.getUTCHours() % 12 || 12, 2, ' '], M: [d.getUTCMinutes(), 2], S: [d.getUTCSeconds(), 2], j: [day, 3], q: [Math.floor(d.getUTCMonth() / 3) + 1, 1], u: [d.getUTCDay() || 7, 1], w: [d.getUTCDay(), 1], s: [Math.floor(real / 1000), 1], U: [weeks(0), 2], W: [weeks(1), 2], V: [Math.ceil(((thu - Date.UTC(theirs, 0, 1)) / DAY + 1) / 7), 2] };
    const away = `${z < 0 ? '-' : '+'}${p2(Math.floor(a / 60))}`;
    const WORDS = {
      a: () => WEEK[d.getUTCDay()], A: () => long({ weekday: 'long' }), b: () => MONTHS[d.getUTCMonth()], h: () => MONTHS[d.getUTCMonth()], B: () => long({ month: 'long' }), p: () => (plain ? noon().toUpperCase() : noon()), P: noon, r: () => say(plain ? '%I:%M:%S %p' : '%l:%M:%S %P %Z'), F: () => say('%Y-%m-%d'), T: () => say('%H:%M:%S'), R: () => say('%H:%M'), D: () => say('%m/%d/%y'), c: () => say(plain ? '%a %b %e %T %Y' : '%a %d %b %Y %T %Z'), x: () => say(plain ? '%D' : '%d/%m/%y'), X: () => say('%T'), n: () => '\n', t: () => '\t', '%': () => '%',
      Z: () => zone, z: () => away + p2(a % 60), ':z': () => `${away}:${p2(a % 60)}`, '::z': () => `${away}:${p2(a % 60)}:00`, ':::z': () => away + (a % 60 ? `:${p2(a % 60)}` : ''),
    };
    const say = (t) => t.replace(/%([-_0^#+]*)(\d*)[EO]?(:{0,3}z|[a-zA-Z%])/g, (all, flags, wide, c) => {
      const has = (f) => flags.includes(f), fill = has('_') ? ' ' : has('0') || has('+') ? '0' : null, n = NUMBERS[c];
      if (n) { const plus = has('+') && c === 'Y' && +wide > 4 ? '+' : ''; return has('-') ? String(n[0]) : plus + String(n[0]).padStart((+wide || n[1]) - plus.length, fill || n[2] || '0'); }
      if (c === 'N') return `${String(d.getUTCMilliseconds()).padStart(3, '0')}000000`.slice(0, +wide || 9);
      let v = WORDS[c]?.();
      if (v == null) return all;
      if (has('^')) v = v.toUpperCase(); else if (has('#')) v = /[Zp]/.test(c) ? v.toLowerCase() : v.toUpperCase();
      return has('-') ? v : v.padStart(+wide || 0, fill || ' ');
    });
    return say(text);
  }
  function date(io, args) {
    args.splice(0, args.length, ...args.map((a) => a.replace(/^(-I|--iso-8601$|--iso-8601=)(.*)$/, (all, i, what) => `--iso=${what || 'date'}`)));
    const [o, rest] = io.opts('d:r:uRI:', { date: 'd', reference: 'r', utc: 'u', universal: 'u', 'rfc-email': 'R', iso: 'I' }), f = o.R ? '+%a, %d %b %Y %T %z' : o.I ? `+${{ date: '%F', hours: '%FT%H%:z', minutes: '%FT%R%:z', seconds: '%FT%T%:z' }[o.I] || '%F'}` : rest.find((a) => a[0] === '+'), odd = rest.filter((a) => a !== f);
    if (odd.length) throw new Usage(f || odd.length > 1 ? `date: extra operand ${curly(odd[f ? 0 : 1])}\nTry 'date --help' for more information.\n` : `date: invalid date ${curly(odd[0])}\n`);
    let real = clock();
    if (o.r) { const n = attempt(io, o.r, () => get(o.r)); if (!n) return; real = n.at; }
    if (o.d != null) { real = dated(o.d, o.u); if (Number.isNaN(real)) throw new Usage(`date: invalid date ${curly(o.d)}\n`); }
    io.line(strftime(f ? f.slice(1) : inC('LC_TIME') ? '%a %b %e %T %Z %Y' : '%a %e %b %T %Z %Y', real, o.u));
  }
  function uname(io) {
    const [o] = io.opts('asnrvmpio', { all: 'a', 'kernel-name': 's', nodename: 'n', 'kernel-release': 'r', 'kernel-version': 'v', machine: 'm', 'operating-system': 'o' }), all = [['s', 'Linux'], ['n', HOST], ['r', KERNEL], ['v', '#1 SMP PREEMPT_DYNAMIC'], ['m', MACHINE], ['o', 'GNU/Linux']];
    io.line(all.filter(([k]) => o.a || o[k] || (!Object.keys(o).length && k === 's')).map(([, v]) => v).join(' '));
  }
  function id(io) {
    const [o, [name]] = io.opts('ugnG', { user: 'u', group: 'g', name: 'n', groups: 'G' }), uid = name == null ? sh.uid : idOf('passwd', name);
    if (Number.isNaN(uid)) throw new Usage(`id: ${curly(name)}: no such user\n`);
    const all = groupsOf(uid), say = (n, f) => (o.n ? f(n) : n);
    io.line(o.u ? say(uid, owner) : o.g ? say(all[0], group) : o.G ? all.map((g) => say(g, group)).join(' ') : `uid=${uid}(${owner(uid)}) gid=${all[0]}(${group(all[0])}) groups=${all.map((g) => `${g}(${group(g)})`).join(',')}`);
  }
  async function sudo(io) {
    let args = [...io.args], uid = 0, login = false;
    for (; /^-/.test(args[0] || ''); args.shift()) { if (args[0] === '-u') { uid = idOf('passwd', args[1] || ''); if (Number.isNaN(uid)) throw new Usage(`sudo: unknown user ${args[1]}\nsudo: error initializing audit plugin sudoers_audit\n`); args.shift(); } else if (/^-[is]$/.test(args[0])) login = true; else throw new Usage(`sudo: ${args[0]}: not one this practice shell knows\n`); }
    if (!login && !args.length) throw new Usage('usage: sudo [-u user] command [arg ...]\nusage: sudo -i\n');
    if (sh.uid && !groupsOf(sh.uid).includes(998)) throw new Usage(`${owner(sh.uid)} is not in the sudoers file.\n`);
    const { pid } = inner(task), by = owner(sh.uid), noted = (text, pri) => logged('sudo', pid, text, { pri }), session = (what) => noted(`pam_unix(sudo:session): session ${what} for user ${owner(uid)}${what === 'opened' ? `(uid=${uid}) by ${by}(uid=${sh.uid})` : ''}`);
    noted(`${by.padStart(8)} : TTY=${inner(task).tty} ; PWD=${sh.cwd} ; USER=${owner(uid)} ; COMMAND=${args.length ? [lookUp(args[0])?.path || args[0], ...args.slice(1)].join(' ') : '/bin/bash'}`, 5);
    session('opened');
    const was = sh.uid, { umask } = sh, home = homeOf(owner(uid)) || '/', me1 = ['USER', 'LOGNAME', 'HOME'].map((k) => [k, sh.vars.get(k)]);
    if ((login && !args.length) || (args.length === 1 && /^(ba)?sh$/.test(args[0]) && io.fds.in.tty)) {
      return opens(io, () => {
        nested(login ? 'logout\n' : 'exit\n');
        sh.uid = uid;
        sh.vars.set('USER', owner(uid)); sh.vars.set('LOGNAME', owner(uid)); sh.vars.set('HOME', home);
        if (io.args.includes('-i')) { sh.cwd = home; setVar('PWD', home); }
        ourShell([login ? '-bash' : 'bash']);
        return 0;
      });
    }
    sh.uid = uid;
    sh.vars.set('USER', owner(uid)); sh.vars.set('LOGNAME', owner(uid)); sh.vars.set('HOME', home);
    sh.umask = 0o022;
    try {
      inner(task).passes = true;
      if (args[0].includes('/') || lookUp(args[0]) || hint(args[0])) return await start(args, io.fds, true);
      io.err(`${args[0]}: command not found`);
      return 1;
    } finally { session('closed'); sh.uid = was; sh.umask = umask; me1.forEach(([k, v]) => sh.vars.set(k, v)); }
  }
  // another shell to type in, and the one you are in waits until you leave it
  function opens(io, open) {
    if (task.frames.length > 1 || !isFront(task)) { io.err('a shell to type in opens at the prompt only'); return 1; }
    throw new Into(open);
  }
  // bash itself: with a script, with -c and a line, or another shell to type in
  async function bash(io) {
    const how = {}, args = [...io.args];
    let opts = '', text = null;
    for (; /^[-+]./.test(args[0] || ''); args.shift()) {
      if (args[0] === '--') { args.shift(); break; }
      if (args[0] === '--version') { io.line(`GNU bash, version ${BASH} (${MACHINE}-${FAR ? 'unknown' : 'pc'}-linux-gnu)`); return 0; }
      if (args[0] === '--help') throw new Usage(manual(io.name), 0);
      if (/^--(norc|noprofile|login|posix)$/.test(args[0])) continue;
      for (const c of args[0].slice(1)) if (c === 'n') how.check = true; else if (c === 'c') how.one = true; else if (c === 'o') { if (args[1] === 'pipefail') how.pipefail = true; else opts += SETS[args[1]] || ''; args.splice(1, 1); } else if (/[exufvC]/.test(c)) opts += c; else if (!/[il]/.test(c)) { io.err(`-${c}: invalid option, or not one this practice shell knows`); return 2; }
    }
    if (how.one) { text = args.shift(); if (text == null) { io.err('-c: option requires an argument'); return 2; } return script(text, args.length ? args : [io.name], io.fds, opts, how); }
    if (!args.length && io.fds.in.tty) {
      if (sh.stack.length > 20) { io.err('that is enough of them. exit leaves this one'); return 1; }
      return opens(io, async () => {
        nested('exit\n');
        Object.assign(sh, fresh1(), { vars: new Map([...sh.vars].filter(([k]) => exported.has(k))), args: ['bash'], old: sh.old });
        sh.vars.set('PS1', '\\u@\\h:\\w\\$ ');
        ourShell(['bash']);
        const { stack } = sh;
        await settle();
        sh.stack = stack;
        return 0;
      });
    }
    if (!args.length) return script(await io.stdin(), [io.name], io.fds, opts, how);
    let n;
    try { n = get(args[0]); } catch (e) { const hit = !args[0].includes('/') && lookUp(args[0]); if (!hit) { io.fds.err.write(`bash: ${args[0]}: ${e.message}\n`); return e.code === 'EACCES' ? 126 : 127; } n = hit.node; args[0] = hit.path; }
    if (n.type === 'd') { io.fds.err.write(`${args[0]}: ${args[0]}: Is a directory\n`); return 126; }
    if (n.prog || /^\x7fELF/.test(n.data || '')) { io.fds.err.write(`${args[0]}: ${args[0]}: cannot execute binary file\n`); return 126; }
    try { text = read(args[0]); } catch (e) { io.fds.err.write(`bash: ${args[0]}: ${e.message}\n`); return 126; }
    return script(text, args, io.fds, opts, how);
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
  // The page draws it, with demos/mste.js, and gets a way to read and write the files. What goes wrong is said as Python says it
  async function edit(io) {
    const [o, [name, ...more]] = io.opts('', { version: 'v' }), ERRNO = { EPERM: 1, ENOENT: 2, EACCES: 13, ENOTDIR: 20, EISDIR: 21, ELOOP: 40 };
    const says = (path, what) => { try { return what(); } catch (e) { throw e instanceof Fail ? new Error(`[Errno ${ERRNO[e.code] || 5}] ${e.message}: '${path}'`) : e; } };
    if (more.length) throw new Usage(`usage: mste [-h] [--version] [file]\nmste: error: unrecognized arguments: ${more.join(' ')}\n`, 2);
    if (!host.edit || !io.fds.in.tty || !io.fds.out.tty) throw new Usage(`${io.name}: it needs the terminal to itself, not a pipe or a file\n`);
    if (o.v) { io.line(`mste ${await host.edit()}`); return; }
    const files = { read(path) { try { get(path); } catch { return null; } return says(path, () => read(path)); }, write: (path, text) => says(path, () => sink(open(path)).write(text)) };
    while (!isFront(task)) { stopJob(task.job); await away(); }
    try { await away(() => host.edit(name, files)); } catch (e) {
      host.close?.();
      throw e instanceof Killed ? e : new Usage(`${io.name}: it didn’t load. Are you offline?\n`);
    }
  }
  function seconds(io, a) { // 5, 0.5, 2m or 1h, in milliseconds
    const [, n, unit = 's'] = a.match(/^(\d+\.?\d*|\.\d+|inf(?:inity)?)([smhd])?$/i) || [];
    if (n == null) throw new Usage(`${io.name}: invalid time interval ${curly(a)}\nTry '${io.name} --help' for more information.\n`);
    return (/^i/i.test(n) ? Infinity : +n) * { s: 1, m: 60, h: 3600, d: 86400 }[unit] * 1000;
  }
  const absolute = (path) => { const w = walk(path); return `/${[...w.way.map((x) => x[0]), ...(w.node ? [] : [w.name])].join('/')}`; };

  /* ------------------------------------------------------------------
     The machine: what runs on it besides your shell, how much memory that takes, its services and their
     journal. It was turned on two and a half hours ago, and the other one more than three weeks
     ------------------------------------------------------------------ */
  const BOOT = born - (FAR ? 23.4 : 0.1) * DAY, RAM = FAR ? 3884936 : 8178892, SWAP = FAR ? 0 : 2097148; // in K
  const SIZES = { bash: [5312, 8404], sh: [3512, 6930], sleep: [1916, 5612], yes: [1884, 5612], ps: [4220, 9916], top: [5508, 10964], mste: [14208, 22140], firefox: [861444, 3128772] }; // memory: what is in use, and what was asked for
  const comm = (p) => p.comm || base(/^\/\S*sh$/.test(p.args[0]) && p.args[1]?.includes('/') ? p.args[1] : p.args[0].replace(/^-/, '')).slice(0, 15); // the short name, as pgrep has it
  const weigh = (p) => { const n = comm(p), h = [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7); return p.size || SIZES[n] || [1800 + h, 5200 + h * 3]; };
  const lived = (p) => (p.halt || clock()) - p.at - (p.lost || 0); // without the time it was stopped
  const spent = (p) => p.used + (p.share ? Math.max(0, p.share * (lived(p) + 1200 * Math.sin(lived(p) / 2400 + p.pid))) : 0); // of the processor's time, in milliseconds
  const kin = (pid) => [...procs.values()].filter((p) => p.ppid === pid);
  const native = (pid, ppid, uid, args, at, more) => { const p = { pid, ppid, uid, args: [].concat(args), at, nice: 0, tty: '?', used: 0, hits: [], deaf: new Set(), ...more }; procs.set(pid, p); return p; }; // a process that is only there to be seen
  const asRoot = (what) => { const { uid } = sh; sh.uid = 0; try { return what(); } finally { sh.uid = uid; } }, seen = (path, follow) => asRoot(() => { try { return get(path, follow); } catch { return null; } });

  /* the journal, and the two files that have it as text */
  const journal = [], stamp = (at) => { const d = new Date(at); return `${MONTHS[d.getMonth()]} ${p2(d.getDate())} ${hms(at)}`; }, hms = (at) => { const d = new Date(at); return `${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`; };
  const [syslog, authlog] = ['syslog', 'auth.log'].map((n) => disk.kids.get('var').kids.get('log').kids.get(n));
  const entry = (e) => `${stamp(e.at)} ${HOST} ${e.who}${e.pid ? `[${e.pid}]` : ''}: `;
  function logged(who, pid, text, { pri = 6, unit = '', at = clock(), job = '' } = {}) { // pri: 3 is an error, 6 is only for information. job: what -x has more to say about
    const e = { at, who, pid, text, pri, unit, job };
    journal.push(e);
    [syslog, /^(sshd(-session)?|sudo)$/.test(who) && authlog].forEach((n) => { if (n) { n.data += `${entry(e)}${text}\n`; n.at = at; } });
  }
  let stir = 0; // while someone follows the journal something happens now and then: strangers try passwords on every machine that ssh can reach
  function stirred() {
    if (clock() < stir) return;
    if (stir) {
      const pid = ++pids, user = ['root', 'admin', 'test', 'ubuntu', 'oracle', 'pi'][pid % 6], from = `203.0.113.${pid % 2 ? 9 : 77} port ${40000 + ((pid * 7919) % 20000)}`, known = user === 'root';
      if (units.get('sshd.service')?.state !== 'active') logged('crond', ++pids, '(root) CMD (run-parts /etc/cron.hourly)', { unit: 'crond.service' });
      else { logged('sshd-session', pid, `Failed password for ${known ? '' : 'invalid user '}${user} from ${from} ssh2`, { unit: 'sshd.service' }); logged('sshd-session', pid, `Connection closed by ${known ? 'authenticating' : 'invalid'} user ${user} ${from} [preauth]`, { unit: 'sshd.service' }); }
    }
    stir = clock() + 4000 + Math.random() * 11000;
  }

  const anew = (what) => later(() => { task = top; dress(OURS); what(); }); // with a turn of its own, as the shell itself

  /* services. Each is a file that says what to run, and that really runs */
  const UNITS = '/usr/lib/systemd/system', MINE = '/etc/systemd/system', units = new Map();
  // what the daemons look like in ps, their memory, and what they say when they start, when they stop and when they get a HUP
  const DAEMONS = {
    'systemd-journald': [null, [31240, 50516], ['Journal started'], ['Received SIGTERM from PID 1 (systemd).']],
    'systemd-udevd': [null, [9820, 35308], [], []],
    crond: [null, [3316, 8032], ['(CRON) STARTUP (1.7.2)'], ['(CRON) INFO (Shutting down)']],
    'systemd-networkd': [null, [10120, 19220], [], []],
    sshd: ['sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups', [7408, 9336], ['Server listening on 0.0.0.0 port 22.', 'Server listening on :: port 22.'], ['Received signal 15; terminating.'], 'Received SIGHUP; restarting.'],
    cupsd: [null, [9212, 18400], [], []],
  };
  const first = (d) => (typeof d[2] === 'function' ? d[2]() : d[2]); // what it says when it starts
  const parsed = (text) => { const o = {}; let part = ''; for (const l of text.split('\n')) { const s = l.match(/^\[(\w+)\]/), kv = l.match(/^(\w+)\s*=\s*(.*?)\s*$/); if (s) [, part] = s; else if (kv) o[`${part}.${kv[1]}`] = kv[2]; } return o; };
  function unitOf(name) { // by its name, with or without .service, or by another name it has
    const full = /\.(service|target|socket|timer|mount)$/.test(name) ? name : `${name}.service`, path = [MINE, UNITS].map((d) => `${d}/${full}`).find((p) => seen(p, false)), n = path && seen(path, false);
    if (n?.type === 'l') return unitOf(base(n.to));
    if (!path || !seen(path)) return units.get(full) || null;
    if (!units.has(full)) units.set(full, { name: full, path, text: seen(path).data, state: 'inactive', sub: 'dead', at: 0, pid: 0, result: '' });
    return units.get(full);
  }
  const of = (u, key) => parsed(u.text)[key] || '', about = (u) => of(u, 'Unit.Description') || u.name, wants = (u) => of(u, 'Install.WantedBy'), wanted1 = (u) => `${MINE}/${wants(u)}.wants/${u.name}`;
  const enabled = (u) => (!wants(u) ? 'static' : seen(wanted1(u), false) ? 'enabled' : 'disabled');
  const systemd = (u, text, more) => logged('systemd', 1, text, { unit: u.name, ...more });
  // a program that nobody types to: a service, or what someone runs over ssh
  function apart1(argv, io, { pid = ++pids, ppid = 1, uid, cwd, env = {} }) {
    const job = newJob([], [[argv, true]], false), [p] = job.procs, [own] = job.dress, vars = { ...FIRST, HOME: homeOf(owner(uid)) || '/', USER: owner(uid), LOGNAME: owner(uid), PWD: cwd, TERM: 'dumb', ...env };
    dropJob(job);
    procs.delete(p.pid);
    procs.set(pid, Object.assign(p, { pid, ppid, uid, tty: '?', lead: true }));
    Object.assign(own, { uid, cwd, old: null, typing: false, umask: 0o022, funcs: new Map(), lists: new Map(), traps: new Map(), vars: new Map(Object.entries(vars)) });
    job.dress[1] = new Set(Object.keys(vars));
    later(() => { launch(job, null, ([q]) => as(q, () => start(argv, io, true))); });
    return job;
  }
  function up(u, how = {}) { // starts it. A promise of whether that worked
    const at = how.at ?? clock(), [path = '', ...args] = of(u, 'Service.ExecStart').split(/\s+/), once = of(u, 'Service.Type') === 'oneshot', name = base(path), n = path && [path, ...(path.includes('/') ? [] : ['/usr/local/bin', '/usr/bin'].map((b) => `${b}/${path}`))].map((q) => seen(q)).find(Boolean), d = n?.daemon && DAEMONS[n.daemon], uid = idOf('passwd', of(u, 'Service.User') || 'root');
    const pid = how.pid || ++pids, say = (e, text, pri) => logged(e, pid, text, { unit: u.name, at, pri });
    if (/^(oneshot|forking|dbus|notify)/.test(of(u, 'Service.Type'))) systemd(u, `Starting ${about(u)}...`, { at, job: 'start' });
    Object.assign(u, { at, pid, state: once ? 'activating' : 'active', sub: once ? 'start' : 'running', result: '', code: '', argv: [path, ...args].join(' '), p: null });
    if (!n || n.type !== '-' || Number.isNaN(uid) || !(n.mode & 0o111)) {
      const why = !n ? SAY.ENOENT : SAY.EACCES;
      if (!once) systemd(u, `Started ${about(u)}.`, { at, job: 'started' });
      if (!n) say(`(${name.slice(0, 15)})`, `${u.name}: Unable to locate executable '${path}': ${why}`, 3);
      say(`(${name.slice(0, 15)})`, `${u.name}: Failed at step EXEC spawning ${path}: ${why}`, 3);
      over(u, 'exited', 203, at);
      return Promise.resolve(!once);
    }
    if (d) {
      u.p = native(pid, 1, uid, d[0] || [path, ...args], at, { comm: name.slice(0, 15), size: d[1], used: 12 + (pid % 40), lead: true, reload: () => { if (d[4]) { logged(name, pid, d[4], { unit: u.name }); first(d).forEach((t) => logged(name, pid, t, { unit: u.name })); } }, fallen: (sig) => { d[3].forEach((t) => { if (sig === 'TERM') logged(name, pid, t, { unit: u.name }); }); if (sig === 'TERM') over(u, 'exited', 0); else over(u, 'killed', SIG[sig]); } });
      first(d).forEach((t) => say(name, t));
      systemd(u, `Started ${about(u)}.`, { at, job: 'started' });
      host.changed?.();
      return Promise.resolve(true);
    }
    // anything else is a program or a script, and runs beside the shell. What it prints is for the journal
    const cwd = of(u, 'Service.WorkingDirectory').replace(/^~$/, homeOf(owner(uid))) || '/', env1 = [...of(u, 'Service.Environment').matchAll(/"(\w+)=([^"]*)"|(\w+)=(\S*)/g)].map((m) => [m[1] || m[3], m[2] ?? m[4]]);
    let half = '';
    const to = { write(s) { const l = (half + s).replace(/\x1b\[[\d;]*m/g, '').split('\n'); half = l.pop(); l.forEach((t) => logged(name.slice(0, 15), pid, t, { unit: u.name })); } };
    const job = apart1([path, ...args], { in: { text: '' }, out: to, err: to }, { pid, uid, cwd, env: Object.fromEntries(env1) });
    [u.p] = job.procs;
    if (!once) systemd(u, `Started ${about(u)}.`, { job: 'started' });
    return new Promise((yes) => { job.over.then(() => anew(() => { if (half) to.write('\n'); yes(over(u, job.sig ? 'killed' : 'exited', job.sig ? SIG[job.sig] : job.code)); })); if (!once) yes(true); });
  }
  function over(u, how, code, at = clock()) { // its process has ended. Gives back whether that was in order
    const once = u.sub === 'start', { stopping } = u, well = how === 'exited' ? !code : stopping || (!once && /^(1|2|13|15)$/.test(code)), as1 = how === 'exited' ? { 0: 'SUCCESS', 1: 'FAILURE', 2: 'INVALIDARGUMENT', 203: 'EXEC' }[code] || 'n/a' : SIGNALS[code - 1], what = `code=${how}, status=${code}/${as1}`;
    Object.assign(u, { state: well ? 'inactive' : 'failed', sub: well ? 'dead' : 'failed', at, code: how === 'exited' ? what : `code=killed, signal=${as1}`, ended: u.pid, pid: 0, p: null, stopping: false, result: well ? 'success' : how === 'exited' ? 'exit-code' : 'signal' });
    if (!well) systemd(u, `${u.name}: Main process exited, ${what}`, { at, pri: 5 });
    systemd(u, `${u.name}: ${well ? 'Deactivated successfully.' : `Failed with result '${u.result}'.`}`, { at, pri: well ? 6 : 4 });
    if (once) systemd(u, well ? `Finished ${about(u)}.` : `Failed to start ${about(u)}.`, { at, pri: well ? 6 : 3, job: well ? 'started' : 'failed' });
    if (stopping) systemd(u, `Stopped ${about(u)}.`, { at });
    else if (/^(always|on-failure)$/.test(of(u, 'Service.Restart')) && !(well && of(u, 'Service.Restart') === 'on-failure') && !once) { // systemd starts it again by itself
      u.tries = [...(u.tries || []).filter((t) => at - t < 1e4), at];
      u.again = (u.again || 0) + 1;
      if (u.tries.length > 5) { u.state = u.sub = 'failed'; systemd(u, `${u.name}: Start request repeated too quickly.`, { pri: 4 }); } else anew(() => { systemd(u, `${u.name}: Scheduled restart job, restart counter is at ${u.again}.`); up(u); });
    }
    host.changed?.();
    return well;
  }
  async function down(u) {
    if (u.state !== 'active') { if (u.state === 'failed') Object.assign(u, { state: 'inactive', sub: 'dead' }); return; }
    systemd(u, `Stopping ${about(u)}...`);
    u.stopping = true;
    if (u.p) hit(u.p, 'TERM');
    for (let i = 0; u.stopping && i < 40; i++) await nap(50);
    if (u.stopping && u.p) hit(u.p, 'KILL');
  }

  /* how it came up */
  const boot = (secs, text, more) => logged(more?.who || 'systemd', more?.who ? more.pid : 1, text, { at: BOOT + secs * 1000, ...more });
  function wake() {
    const kernel = { who: 'kernel' };
    native(1, 0, 0, '/usr/lib/systemd/systemd', BOOT, { comm: 'systemd', size: [13212, 22796], used: 1460, lead: true });
    for (const [pid, name, state] of [[2, 'kthreadd'], [16, 'ksoftirqd/0'], [48, 'kworker/0:1-events', 'I']]) native(pid, pid === 2 ? 0 : 2, 0, `[${name}]`, BOOT, { comm: name.slice(0, 15), size: [0, 0], state, used: pid % 5, kernel: true });
    boot(0, `Linux version ${KERNEL} (practice)`, { ...kernel, pri: 5 });
    boot(0, 'Command line: root=/dev/practice ro quiet', kernel);
    boot(0.1, `Memory: ${RAM - 175360}K/${RAM}K available`, kernel);
    boot(0.4, 'usb 1-1: new keyboard found', kernel);
    boot(0.7, 'usb 1-2: device descriptor read/64, error -71', { ...kernel, pri: 3 });
    boot(0.9, 'practice: mounted filesystem with ordered data mode', kernel);
    boot(1.2, 'systemd 257 running in system mode');
    for (const [name, secs, pid] of [['systemd-journald', 1.4, 231], ['systemd-udevd', 1.7, 262], ['systemd-networkd', 1.8, 287], ['crond', 2.2, 418], ['sshd', 2.4, 427], ['backup', 2.6, 439]].slice(0, FAR ? -1 : 6)) {
      if (name === 'crond') { boot(1.9, 'Mounted /home.'); boot(2, 'Reached target Basic System.'); }
      up(unitOf(name), { at: BOOT + secs * 1000, pid });
    }
    boot(2.8, 'Reached target Multi-User System.');
    if (!FAR) boot(3.1, 'Reached target Graphical Interface.');
    boot(3.1, 'Startup finished in 1.203s (kernel) + 1.941s (userspace) = 3.144s.');
    if (FAR) return;
    signedIn(BOOT + 41e3);
    native(1194, 566, ME, '/usr/lib/firefox/firefox', BOOT + 96e3, { share: 0.021, many: true });
    native(2903, 503, ME, ['python3', '-m', 'http.server', '8000'], BOOT + 49e5, { size: [19844, 28512], used: 210 });
    // and since then
    for (const [mins, who, pid, text, unit, pri] of [
      [27, 'crond', 1630, '(root) CMD (run-parts /etc/cron.hourly)', 'crond'],
      [49, 'sshd-session', 2071, 'error: kex_exchange_identification: Connection closed by remote host', 'sshd', 3],
      [71, 'sshd-session', 2688, 'Failed password for invalid user admin from 203.0.113.9 port 51122 ssh2', 'sshd'],
      [71.05, 'sshd-session', 2688, 'Failed password for invalid user admin from 203.0.113.9 port 51122 ssh2', 'sshd'],
      [71.1, 'sshd-session', 2688, 'Connection closed by invalid user admin 203.0.113.9 port 51122 [preauth]', 'sshd'],
      [87, 'crond', 3015, '(root) CMD (run-parts /etc/cron.hourly)', 'crond'],
      [104, 'sshd-session', 3402, 'Failed password for root from 203.0.113.77 port 40218 ssh2', 'sshd'],
      [104.1, 'sshd-session', 3402, 'Connection closed by authenticating user root 203.0.113.77 port 40218 [preauth]', 'sshd'],
      [139, 'sudo', 4120, '    mark : TTY=pts/0 ; PWD=/home/mark ; USER=root ; COMMAND=/usr/bin/id'],
      [139, 'sudo', 4120, 'pam_unix(sudo:session): session opened for user root(uid=0) by mark(uid=1000)'],
      [139, 'sudo', 4120, 'pam_unix(sudo:session): session closed for user root'],
    ]) logged(who, pid, text, { at: BOOT + mins * 6e4, unit: unit ? `${unit}.service` : '', pri });
  }
  // the desktop, and the window your shell is in. When that is gone, so is the shell
  function signedIn(at) {
    if (!units.has('user@1000.service')) units.set('user@1000.service', { name: 'user@1000.service', path: `${UNITS}/user@.service`, text: '[Unit]\nDescription=User Manager for UID 1000\n[Service]\nType=notify\n', state: 'active', sub: 'running', at, result: '' });
    const late = at > BOOT + 6e4, a = late ? ++pids : 503, b = late ? ++pids : 566, u = units.get('user@1000.service');
    u.p = native(a, 1, ME, ['/usr/lib/systemd/systemd', '--user'], at, { comm: 'systemd', size: [11960, 21540], used: late ? 20 : 310, lead: true, reaps: true, fallen: () => { [...procs.values()].filter((p) => p.uid === ME && !p.kernel && p !== main.me).forEach((p) => hit(p, 'HUP')); } });
    Object.assign(u, { at, pid: a });
    systemd(u, 'Started User Manager for UID 1000.', { at });
    native(b, a, ME, '/usr/bin/gnome-shell', at + 1000, { size: [412180, 4180364], share: 0.008, many: true, tty: 'tty1', lead: true, fallen: () => { [...procs.values()].filter((p) => p.window || comm(p) === 'firefox').forEach((p) => hit(p, 'HUP')); } });
  }
  function terminal() { // what the shell is in
    const desk = () => [...procs.values()].find((p) => comm(p) === 'gnome-shell');
    if (!desk()) { procs.delete(units.get('user@1000.service')?.p?.pid); signedIn(clock()); }
    const old = procs.get(main.me?.ppid);
    if (old?.window) return old;
    const t = native(second ? ++pids : 4203, desk().ppid, ME, '/usr/lib/gnome-terminal-server', clock() - 3400, { comm: 'gnome-terminal-', size: [52804, 623140], share: 0.002, many: true, window: true, fallen: () => anew(closed) });
    second = true;
    return t;
  }
  let second = false; // whether there has been a shell before this one
  // Someone on another machine comes in over ssh, when that machine has seen that they may
  let guest = null; // who is at this one's shell: { p, own, uid, env, over: what to call when that ends }
  const listener = () => units.get('sshd.service')?.p?.pid || 1, met = (uid, how, pid) => { logged('sshd-session', pid, how, { unit: 'sshd.service' }); logged('sshd-session', pid, `pam_unix(sshd:session): session opened for user ${owner(uid)}(uid=${uid}) by ${owner(uid)}(uid=0)`, { unit: 'sshd.service' }); };
  const parted = (uid, pid) => logged('sshd-session', pid, `pam_unix(sshd:session): session closed for user ${owner(uid)}`, { unit: 'sshd.service' });
  async function login({ uid, how, env = {}, sockets = [] }) { // how: the line for the journal. Gives back a promise of its exit code, once the shell is there
    const size = [9880, 19260], own = native(++pids, listener(), 0, `sshd-session: ${owner(uid)} [priv]`, clock(), { comm: 'sshd-session', size, lead: true, fallen: () => anew(hangUp) });
    const p = native(++pids, own.pid, uid, `sshd-session: ${owner(uid)}@pts/0`, clock(), { comm: 'sshd-session', size, sockets, fallen: () => anew(hangUp) }), home = homeOf(owner(uid)) || '/';
    let over;
    const out = new Promise((yes) => { over = yes; });
    guest = { p, own, uid, over, at: clock(), from: env.SSH_CONNECTION?.split(' ')[0], env: { ...FIRST, HOME: home, USER: owner(uid), LOGNAME: owner(uid), PWD: home, ...env } };
    met(uid, how, own.pid);
    await begin();
    return { over: out };
  }
  async function leaves(code) { // whoever came in is gone again. What they left running in the background goes on
    const { p, own, uid, over } = guest;
    guest = null;
    parted(uid, own.pid);
    [p, own].forEach((x) => { x.fallen = null; gone(x); });
    await begin();
    over(code);
  }
  function hangUp() { // the line was cut
    if (!guest) return;
    main.jobs.forEach((j) => hitAll(j, 'HUP'));
    main.stack.length = 0;
    if (working) die(main.me, 'HUP'); else leaves(255);
  }
  // one command from another machine, without a terminal
  function serve(line, { uid, how, env, io, sockets = [] }) {
    const size = [9880, 19260], own = native(++pids, listener(), 0, `sshd-session: ${owner(uid)} [priv]`, clock(), { comm: 'sshd-session', size, lead: true }), p = native(++pids, own.pid, uid, `sshd-session: ${owner(uid)}@notty`, clock(), { comm: 'sshd-session', size, sockets });
    met(uid, how, own.pid);
    const job = apart1(['bash', '-c', line], io, { ppid: p.pid, uid, cwd: homeOf(owner(uid)) || '/', env }), end = () => { if (!procs.has(own.pid)) return; parted(uid, own.pid); [p, own].forEach(gone); };
    [p, own].forEach((x) => { x.fallen = () => anew(() => hitAll(job, 'HUP')); });
    return { over: job.over.then(() => { end(); return job.sig ? 255 : job.code; }), stop: () => { end(); anew(() => hitAll(job, 'HUP')); } };
  }
  function closed() { // the window is gone, and the shell with it. Its jobs get the same signal
    sh.jobs.forEach((j) => hitAll(j, 'HUP'));
    sh.stack.length = 0;
    if (working) { die(main.me, 'HUP'); return; }
    host.exit?.();
    begin().then(() => host.changed?.());
  }

  /* ps, and what else shows the processes */
  const perCent = (p) => (100 * spent(p)) / Math.max(1, clock() - p.at), ram = (p) => (100 * weigh(p)[0]) / RAM, mainOf = (p) => p.task?.job?.procs[0] || p;
  const doing = (p) => (p.halt || p.task?.gate ? 'T' : !p.task ? p.state || 'S' : inner(p.task) === p && !p.task.idle ? 'R' : 'S'), flags = (p) => doing(p) + (p.nice < 0 ? '<' : p.nice > 0 ? 'N' : '') + (p.lead ? 's' : '') + (p.many ? 'l' : '') + (p.task?.job?.front ? '+' : '');
  const clocked = (ms, wide) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60); return wide ? `${p2(Math.floor(m / 60))}:${p2(m % 60)}:${p2(s % 60)}` : `${m}:${p2(s % 60)}`; };
  const began = (p) => { const d = new Date(p.at), now = new Date(clock()); return d.getFullYear() !== now.getFullYear() ? String(d.getFullYear()) : d.toDateString() !== now.toDateString() ? `${MONTHS[d.getMonth()]}${p2(d.getDate())}` : `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const long = (at) => { const d = new Date(at); return `${WEEK[d.getDay()]} ${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2)} ${hms(at)} ${d.getFullYear()}`; };
  const elapsed = (ms) => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), t = `${p2(Math.floor(s / 60) % 60)}:${p2(s % 60)}`; return h >= 24 ? `${Math.floor(h / 24)}-${p2(h % 24)}:${t}` : h ? `${p2(h)}:${t}` : t; };
  // name: [what it says above it, how wide, below 0 when it stands to the left, what it shows, what it's sorted by]
  const COLS = {
    pid: ['PID', 7, (p) => p.pid], ppid: ['PPID', 7, (p) => p.ppid], pgid: ['PGID', 7, (p) => mainOf(p).pid], sid: ['SID', 7, (p) => (p.lead || !procs.get(main.me.ppid) ? p.pid : p.tty === '?' ? mainOf(p).pid : main.me.pid)], tpgid: ['TPGID', 7, (p) => (p.tty === '?' ? -1 : ahead()?.procs[0].pid ?? main.me.pid)],
    user: ['USER', -8, (p) => { const n = owner(p.uid); return n.length > 8 ? `${n.slice(0, 7)}+` : n; }], uid: ['UID', 5, (p) => p.uid], group: ['GROUP', -8, (p) => group(p.uid)], gid: ['GID', 5, (p) => p.uid],
    pcpu: ['%CPU', 4, (p) => perCent(p).toFixed(1), perCent], pmem: ['%MEM', 4, (p) => ram(p).toFixed(1), ram], c: ['C', 2, (p) => Math.floor(perCent(p)), perCent], rss: ['RSS', 5, (p) => weigh(p)[0]], vsz: ['VSZ', 6, (p) => weigh(p)[1]], sz: ['SZ', 5, (p) => Math.round(weigh(p)[1] / 4)],
    tty: ['TT', -8, (p) => p.tty], tname: ['TTY', -8, (p) => p.tty], stat: ['STAT', -4, flags], s: ['S', -1, doing], start_time: ['START', 5, began, (p) => p.at], start: ['STARTED', 8, (p) => (clock() - p.at < DAY ? hms(p.at) : `${MONTHS[new Date(p.at).getMonth()]} ${p2(new Date(p.at).getDate())}`), (p) => p.at], lstart: ['STARTED', 24, (p) => long(p.at), (p) => p.at],
    time: ['TIME', 8, (p) => clocked(spent(p), true), spent], bsdtime: ['TIME', 6, (p) => clocked(spent(p)), spent], times: ['TIME', 8, (p) => Math.floor(spent(p) / 1000)], etime: ['ELAPSED', 11, (p) => elapsed(clock() - p.at), (p) => clock() - p.at], etimes: ['ELAPSED', 7, (p) => Math.floor((clock() - p.at) / 1000)],
    ni: ['NI', 3, (p) => (p.state === 'I' ? 0 : p.nice)], pri: ['PRI', 3, (p) => 19 - p.nice], nlwp: ['NLWP', 4, (p) => (p.many ? 27 : 1)], psr: ['PSR', 3, () => 0], wchan: ['WCHAN', -6, (p) => ({ T: 'do_sig', R: '-' }[doing(p)] || 'do_sys')], comm: ['COMMAND', -15, comm], args: ['COMMAND', -27, (p) => p.args.join(' ')],
  };
  const ALSO = { '%cpu': 'pcpu', '%mem': 'pmem', cp: 'c', pgrp: 'pgid', sess: 'sid', session: 'sid', euser: 'user', ruser: 'user', uname: 'user', euid: 'uid', ruid: 'uid', egroup: 'group', rgroup: 'group', egid: 'gid', rsz: 'rss', rssize: 'rss', vsize: 'vsz', tt: 'tty', state: 's', stime: 'start_time', bsdstart: 'start_time', cputime: 'time', nice: 'ni', thcount: 'nlwp', ucmd: 'comm', ucomm: 'comm', cmd: 'args', command: 'args' };
  const HEADS = { euser: 'EUSER', ruser: 'RUSER', euid: 'EUID', ruid: 'RUID', stime: 'STIME', cmd: 'CMD', ucmd: 'CMD', sess: 'SESS', cp: 'CP' };
  function column(what) { // pid, or pid=, or pid=Number
    const [, name, own] = what.match(/^([^=]*)(?:=([\s\S]*))?$/), key = COLS[name] ? name : ALSO[name], c = COLS[key];
    if (!c) return null;
    const head = own ?? HEADS[name] ?? c[0];
    return { key, head, wide: Math.sign(c[1]) * Math.max(Math.abs(c[1]), head.length), show: c[2], by: c[3] || c[2] };
  }
  function table(cols, rows, bare) { // the last one is as long as it is
    const line = (cells) => cells.map((s, i) => { const { wide } = cols[i]; return wide > 0 ? String(s).padStart(wide) : i === cols.length - 1 ? s : String(s).padEnd(-wide); }).join(' ');
    return [...(bare || cols.every((c) => !c.head) ? [] : [line(cols.map((c) => c.head))]), ...rows.map(line)];
  }
  const sorting = (keys) => { // -rss,pid: the largest first
    const by = keys.split(',').filter(Boolean).map((k) => { const c = column(k.replace(/^[-+]/, '')); return c && [c.by, k[0] === '-' ? -1 : 1]; });
    return by.includes(null) ? null : (a, b) => { for (const [f, way] of by) { const [x, y] = [f(a), f(b)], d = typeof x === 'number' ? x - y : x < y ? -1 : +(x > y); if (d) return d * way; } return a.pid - b.pid; };
  };
  function kindred(list, plain) { // the children below their parents, with what to draw before each
    const out = [], go = (p, before, last, deep) => {
      out.push([p, !deep ? '' : plain ? '  '.repeat(deep) : `${before} \\_ `]);
      const kids = list.filter((q) => q.ppid === p.pid && q !== p);
      kids.forEach((q, i) => go(q, deep ? `${before}${last ? '    ' : ' |  '}` : '', i === kids.length - 1, deep + 1));
    };
    list.filter((p) => !list.some((q) => q.pid === p.ppid && q !== p)).sort((a, b) => !!b.kernel - !!a.kernel).forEach((p) => go(p, '', true, 0));
    return out;
  }
  function ps(io) {
    const HOW = "\nUsage:\n ps [options]\n\n Try 'ps --help <simple|list|output|threads|misc|all>'\n  or 'ps --help <s|l|o|t|m|a>'\n for additional help text.\n\nFor more details see ps(1).\n", no = (what) => { throw new Usage(`error: ${what}\n${HOW}`); };
    const args = [...io.args], picks = [], o = {}, me1 = inner(task), list = (s) => s.split(/[ ,]+/).filter(Boolean);
    const next = (rest) => rest || args.shift() || no('list of process IDs must follow -p'), users = (s) => list(s).map((u) => { const id = idOf('passwd', u); if (Number.isNaN(id)) no('user name does not exist'); return id; }), pick = (test) => picks.push(test);
    const pids1 = (s) => { const l = list(s); if (/^,|,,|,$/.test(s)) no('improper list'); if (l.some((x) => !/^\d+$/.test(x))) no('process ID list syntax error'); pick((p) => l.includes(String(p.pid))); }, form = (s) => { for (const w of /=[^,]*$/.test(s) && !/=,|=$/.test(s) ? [s] : s.split(/[\s,]+/).filter(Boolean)) { const c = column(w); if (!c) no(`unknown user-defined format specifier "${w}"`); (o.cols ||= []).push(c); } };
    if (/^-aux\w*$/.test(args[0] || '')) args[0] = args[0].slice(1);
    while (args.length) {
      const a = args.shift();
      if (a === '--help') throw new Usage(manual('ps'), 0);
      if (a.startsWith('--')) {
        const [, w, v] = a.match(/^--([^=]*)(?:=([\s\S]*))?$/), val = () => v ?? args.shift() ?? '';
        if (w === 'sort') o.sort = val(); else if (w === 'forest') o.tree = 'f'; else if (/^no-?head/.test(w)) o.bare = true; else if (w === 'pid') pids1(val()); else if (w === 'ppid') { const l = list(val()); pick((p) => l.includes(String(p.ppid))); } else if (w === 'format') form(val()); else if (/^user$/i.test(w)) { const l = users(val()); pick((p) => l.includes(p.uid)); } else if (/^(cols|columns|width)$/.test(w)) o.wide = +val(); else if (w === 'headers') continue; else no('unknown gnu long option');
        continue;
      }
      if (/^-?\d+(,\d+)*$/.test(a)) { pids1(a.replace(/^-/, '')); continue; }
      const dash = a[0] === '-';
      for (let i = +dash; i < a.length; i++) {
        const c = a[i], rest = a.slice(i + 1), done = () => { i = a.length; };
        if (c === 'o') { form(next(rest)); done(); } else if (c === 'p' || (dash && c === 'q')) { pids1(next(rest)); done(); } else if ((dash && c === 'u') || c === 'U') { const l = users(next(rest)); pick((p) => l.includes(p.uid)); done(); } else if (dash && c === 'C') { const l = list(next(rest)); pick((p) => l.some((n) => n.slice(0, 15) === comm(p))); done(); } else if (c === 't') { const l = list(next(rest)).map((t) => t.replace(/^\/dev\//, '')); pick((p) => l.includes(p.tty)); done(); } else if (!dash && c === 'k') { o.sort = next(rest); done(); } else if (dash) {
          if (/[Ae]/.test(c)) o.all = true; else if (c === 'a') pick((p) => p.tty !== '?' && !p.lead); else if (c === 'd') pick((p) => !p.lead); else if (/[flj]/.test(c)) o.how = `-${c}`; else if (c === 'F') o.how = '-f'; else if (c === 'H') o.tree = 'H'; else if (c === 'N') o.not = true; else if (c === 'w') o.wide = o.wide ? Infinity : 132; else if (!/[yMcLT]/.test(c)) no('unsupported SysV option');
        } else if (c === 'a' || c === 'x') o[c] = true; else if (/[ulj]/.test(c)) o.how = c; else if (c === 'f') o.tree = 'f'; else if (c === 'r') o.runs = true; else if (c === 'h') o.bare = true; else if (c === 'w') o.wide = o.wide ? Infinity : 132; else if (!/[cegnST]/.test(c)) no('unsupported option (BSD syntax)');
      }
    }
    tick();
    if (o.all || (o.a && o.x)) picks.push(() => true); else if (o.a) pick((p) => p.tty !== '?'); else if (o.x) pick((p) => p.uid === me1.uid);
    if (!picks.length) pick((p) => p.uid === me1.uid && p.tty === me1.tty);
    let rows = [...procs.values()].filter((p) => picks.some((t) => t(p)) !== !!o.not && (!o.runs || doing(p) === 'R')).sort((a, b) => a.pid - b.pid);
    const by = o.sort && (sorting(o.sort) || no('unknown sort specifier'));
    if (by) rows.sort(by);
    const FORMS = { u: 'user pid pcpu pmem vsz rss tname stat start_time bsdtime command', '-f': 'user=UID pid ppid c stime tname time cmd', l: 'uid pid ppid pri ni vsz rss wchan stat tname bsdtime command', j: 'ppid pid pgid sid tname tpgid stat uid bsdtime command', '-j': 'pid pgid sid tname time ucmd' }, plain = o.a || o.x || o.tree === 'f' ? 'pid tname stat bsdtime command' : 'pid tname time ucmd';
    let cols = o.cols, before = null;
    if (!cols && o.how === '-l') cols = ['s=S', 'uid', 'pid', 'ppid', 'c', 'pri', 'ni', 'sz=ADDR SZ', 'wchan', 'tname', 'time', 'ucmd'].map(column); else if (!cols) cols = (FORMS[o.how] || plain).split(' ').map(column);
    if (o.how === '-l' && !o.cols) { cols[7] = { ...cols[7], wide: 7, show: (p) => `- ${String(Math.round(weigh(p)[1] / 4)).padStart(5)}` }; cols[5] = { ...cols[5], show: (p) => 80 + p.nice }; }
    if (o.how === 'l' && !o.cols) cols[3] = { ...cols[3], show: (p) => 20 + p.nice };
    if (o.tree) { const l = kindred(rows, o.tree === 'H'); rows = l.map(([p]) => p); before = new Map(l); }
    const front1 = !o.cols && /^-?l$/.test(o.how || '') ? ['F ', (p) => (p.uid ? '0 ' : '4 ')] : null;
    const cells = rows.map((p) => cols.map((c) => (before && /^(args|comm)$/.test(c.key) ? before.get(p) : '') + c.show(p))), out = table(cols, cells, o.bare), most = o.wide || (io.tty ? width() : Infinity);
    const head = out.length - rows.length;
    out.forEach((l, i) => io.line(`${front1 ? (i < head ? front1[0] : front1[1](rows[i - head])) : ''}${l}`.slice(0, most)));
    return rows.length ? 0 : 1;
  }
  function pstree(io) {
    const [o, [who]] = io.opts('pnaAu', { 'show-pids': 'p', 'numeric-sort': 'n' }), root1 = who == null ? procs.get(1) : /^\d+$/.test(who) ? procs.get(+who) : null, uid = who != null && !/^\d+$/.test(who) ? idOf('passwd', who) : null;
    if (Number.isNaN(uid)) throw new Usage(`No such user name: ${who}\n`);
    const draw = (p) => {
      const name = comm(p) + (o.p ? `(${p.pid})` : '');
      let kids = kin(p.pid).sort((a, b) => (o.n ? a.pid - b.pid : comm(a) < comm(b) ? -1 : +(comm(a) > comm(b)) || a.pid - b.pid)).map(draw);
      if (!o.p) kids = kids.filter((k, i) => kids.findIndex((x) => x.join('\n') === k.join('\n')) === i).map((k) => { const n = kids.filter((x) => x.join('\n') === k.join('\n')).length; if (n < 2) return k; const b = `${n}*[`; return k.map((l, i) => (i ? ' '.repeat(b.length) : b) + l + (i ? '' : ']')); });
      const pad = ' '.repeat(name.length);
      return kids.length ? kids.flatMap((k, i) => k.map((l, j) => { const last = i === kids.length - 1; return (i || j ? pad : name) + (j ? (last ? '   ' : ' │ ') : !i ? (last ? '───' : '─┬─') : last ? ' └─' : ' ├─') + l; })) : [name];
    };
    const tops = uid == null ? [root1].filter(Boolean) : [...procs.values()].filter((p) => p.uid === uid && procs.get(p.ppid)?.uid !== uid);
    tops.forEach((p, i) => { if (i) io.line(); draw(p).forEach((l) => io.line(io.tty && l.length > width() ? `${l.slice(0, width() - 1)}+` : l)); });
    return tops.length ? 0 : 1;
  }

  /* finding them by their name, and sending them signals */
  function sender(io, args) { // takes the signal out of what was given: -9, -KILL, -SIGKILL or --signal KILL
    const i = args.findIndex((a) => /^-(\d+|(SIG)?[A-Z][A-Z\d]+)$/.test(a) || /^--signal(=|$)/.test(a));
    if (i < 0) return 'TERM';
    const [a] = args.splice(i, 1), name = a.startsWith('--') ? a.split('=')[1] ?? args.splice(i, 1)[0] : a.slice(1), sig = signal(name);
    if (sig == null) throw new Usage(`${io.name}: invalid signal: ${name}\n`, 2);
    return sig;
  }
  const delivered = () => away(new Promise((go) => { setTimeout(go, 12); })); // the program that sent it is done when it has arrived
  const send = (p, sig) => { const job = p.task?.job; if (!sig) return; job?.did.push(sig); if (p.task === task && p !== inner(task)) hit(p, sig); else later(() => hit(p, sig)); };
  async function pgrep(io, args) { // and pkill
    const kills = io.name === 'pkill', help = `Try \`${io.name} --help' for more information.\n`, sig = kills ? sender(io, args) : '';
    const [o, rest] = io.opts('alfixnocveP:u:U:d:t:g:s:r:', { list: 'l', 'list-full': 'a', full: 'f', exact: 'x', newest: 'n', oldest: 'o', count: 'c', inverse: 'v', echo: 'e', 'ignore-case': 'i', parent: 'P', euid: 'u', uid: 'U', delimiter: 'd', terminal: 't' });
    const by = o.P || o.u || o.U || o.t || o.r;
    if (rest.length > 1) throw new Usage(`${io.name}: only one pattern can be provided\n${help}`, 2);
    if (!rest.length && !by) throw new Usage(`${io.name}: no matching criteria specified\n${help}`, 2);
    const [pattern = ''] = rest, uids = [o.u, o.U].filter((x) => x != null).flatMap((x) => x.split(',')).map((u) => { const id = idOf('passwd', u); if (Number.isNaN(id)) throw new Usage(`${io.name}: invalid user name: ${u}\n`, 2); return id; });
    if (pattern.length > 15 && !o.f) io.fds.err.write(`${io.name}: pattern that searches for process name longer than 15 characters will result in zero matches\nTry \`${io.name} -f' option to match against the complete command line.\n`);
    let re;
    try { re = new RegExp(o.x ? `^(?:${pattern})$` : pattern, o.i ? 'i' : ''); } catch { throw new Usage(`${io.name}: ${pattern}: not a pattern\n`, 2); }
    const me1 = inner(task);
    let hits = [...procs.values()].filter((p) => p !== me1 && (re.test(o.f ? p.args.join(' ') : comm(p)) && (!uids.length || uids.includes(p.uid)) && (!o.P || o.P.split(',').includes(String(p.ppid))) && (!o.t || o.t.split(',').includes(p.tty)) && (!o.r || o.r.includes(doing(p)))) !== !!o.v).sort((a, b) => a.pid - b.pid);
    if ((o.n || o.o) && hits.length) hits = [hits.reduce((a, b) => ((b.at - a.at || b.pid - a.pid) > 0 === !!o.n ? b : a))];
    if (kills) {
      let any = false;
      for (const p of hits) { if (!ours(p)) { io.fds.err.write(`pkill: killing pid ${p.pid} failed: ${SAY.EPERM}\n`); continue; } any = true; if (o.e) io.line(`${comm(p)} killed (pid ${p.pid})`); send(p, sig); }
      await delivered();
      return any ? 0 : 1;
    }
    if (o.c) io.line(hits.length); else if (hits.length) io.line(hits.map((p) => p.pid + (o.a ? ` ${p.args.join(' ')}` : o.l ? ` ${comm(p)}` : '')).join(o.d ?? '\n'));
    return hits.length ? 0 : 1;
  }
  async function killall(io, args) {
    const sig = sender(io, args), [o, rest] = io.opts('eiqvwIu:s:r', { exact: 'e', interactive: 'i', quiet: 'q', verbose: 'v', wait: 'w', user: 'u' }), as1 = o.s ? signal(o.s) : sig, uid = o.u ? idOf('passwd', o.u) : null;
    if (as1 == null) throw new Usage(`${o.s}: unknown signal; killall -l lists signals.\n`);
    if (!rest.length && uid == null) throw new Usage(manual('killall'));
    for (const name of rest.length ? rest : [null]) {
      let any = false;
      for (const p of [...procs.values()].filter((x) => (name == null || (o.r ? new RegExp(name).test(comm(x)) : o.I ? comm(x).toLowerCase() === name.toLowerCase() : comm(x) === name.slice(0, 15))) && (uid == null || x.uid === uid) && x !== inner(task))) {
        if (!ours(p)) { io.fds.err.write(`${comm(p)}(${p.pid}): ${SAY.EPERM}\n`); continue; }
        if (o.i && !/^y/i.test(await io.ask(`Kill ${comm(p)}(${p.pid}) ? (y/N) `))) { any = true; continue; }
        any = true;
        send(p, as1);
        if (o.v) io.fds.err.write(`Killed ${comm(p)}(${p.pid}) with signal ${SIG[as1] || 0}\n`);
      }
      if (!any) { if (!o.q) io.fds.err.write(`${name}: no process found\n`); io.code = 1; }
    }
    await delivered();
    return io.code;
  }
  async function killer(io) { // /usr/bin/kill, for sudo and xargs. The shell has one of its own
    const args = [...io.args];
    let sig = 'TERM', any = true;
    if (/^(-l|--list|-L|--table)$/.test(args[0] || '')) { io.out(args[1] ? `${/^\d+$/.test(args[1]) ? signal(args[1]) : SIG[signal(args[1])]}\n` : `${SIGNALS.join(' ')}\n`); return 0; }
    if (/^(-s|--signal|-n)$/.test(args[0] || '')) sig = signal(args.splice(0, 2)[1] || ''); else if (/^-./.test(args[0] || '') && args[0] !== '--') { const w = args.shift().slice(1); sig = signal(w); if (sig == null) throw new Usage(`kill: invalid argument ${w}\n`); }
    if (args[0] === '--') args.shift();
    if (sig == null) throw new Usage('kill: unknown signal\n');
    if (!args.length) throw new Usage("kill: not enough arguments\nTry 'kill --help' for more information.\n");
    for (const a of args) {
      const p = procs.get(Math.abs(a));
      if (/^-?\d+$/.test(a) && p && ours(p)) send(p, sig); else { any = false; io.fds.err.write(/^-?\d+$/.test(a) ? `kill: sending signal to ${a} failed: ${p ? SAY.EPERM : 'No such process'}\n` : `kill: cannot find process "${a}"\n`); }
    }
    await delivered();
    return any ? 0 : 1;
  }

  /* how nice they are, and living on without the terminal. These become the command they start */
  const become = (io, args, fds) => { inner(task).lone = true; return start(args, { ...io.fds, ...fds }, true); };
  const there = (name) => (name.includes('/') ? seen(name) : lookUp(name)), missing = (io, name, say = '') => { io.fds.err.write(hint(name) || `${io.name}: ${say}${{ setsid: name, nohup: q(name) }[io.name] || curly(name)}: ${SAY.ENOENT}\n`); return 127; };
  function nice(io) {
    const args = [...io.args], p = inner(task);
    let by = 10, given = false;
    for (let m; (m = (args[0] || '').match(/^(?:-n|--adjustment)(?:=)?(.*)$|^-([-+]?\d+)$/)); given = true) { args.shift(); by = m[2] ?? (m[1] || args.shift()); }
    if (args[0] === '--help') throw new Usage(manual('nice'), 0);
    if (!/^[-+]?\d+$/.test(by)) throw new Usage(`nice: invalid adjustment ${curly(by ?? '')}\n`, 125);
    if (!args.length) { if (given) throw new Usage("nice: a command must be given with an adjustment\nTry 'nice --help' for more information.\n", 125); io.line(p.nice); return 0; }
    if (by < 0 && sh.uid) io.fds.err.write('nice: cannot set niceness: Permission denied\n'); else p.nice = Math.max(-20, Math.min(19, p.nice + +by));
    return there(args[0]) ? become(io, args) : missing(io, args[0]);
  }
  function renice(io) {
    const args = [...io.args], help = "Try 'renice --help' for more information.\n", want = [];
    let to = null, kind = 'p';
    while (args.length) { const a = args.shift(); if (/^(-n|--priority)$/.test(a)) to = args.shift(); else if (/^-[pgu]$|^--(pid|pgrp|user)$/.test(a)) kind = a.replace(/-/g, '')[0]; else if (to == null) to = a; else want.push([a, kind]); }
    if (to == null || !want.length) throw new Usage(`renice: not enough arguments\n${help}`);
    if (!/^[-+]?\d+$/.test(to)) throw new Usage(`renice: invalid priority '${to}'\n${help}`);
    for (const [a, k] of want) {
      const as1 = k === 'u' ? idOf('passwd', a) : +a, list = k === 'u' ? [...procs.values()].filter((p) => p.uid === as1) : [procs.get(as1)].filter(Boolean), what = `${as1} (${{ p: 'process', g: 'process group', u: 'user' }[k]} ID)`, now = Math.max(-20, Math.min(19, +to));
      if (Number.isNaN(as1)) { io.fds.err.write(`renice: bad ${k === 'u' ? 'user' : 'process ID'} value: ${a}\n`); io.code = 1; continue; }
      if (!list.length) { io.fds.err.write(`renice: failed to get priority for ${what}: No such process\n`); io.code = 1; continue; }
      const was = Math.min(...list.map((p) => p.nice));
      if (sh.uid && (!list.every(ours) || now < was)) { io.fds.err.write(`renice: failed to set priority for ${what}: ${list.every(ours) ? 'Permission denied' : SAY.EPERM}\n`); io.code = 1; continue; }
      tick();
      list.forEach((p) => { p.nice = now; p.task?.job?.did.push('renice'); });
      io.line(`${what} old priority ${was}, new priority ${now}`);
    }
    return io.code;
  }
  function nohup(io) {
    const { args, fds: { in: from, out, err } } = io, p = inner(task), help = "Try 'nohup --help' for more information.\n";
    if (args[0] === '--help') throw new Usage(manual('nohup'), 0);
    if (!args.length) throw new Usage(`nohup: missing operand\n${help}`, 125);
    let to = out;
    if (out.tty) { try { to = sink(open('nohup.out', true)); } catch (e) { io.err(`failed to open 'nohup.out': ${e.message}`); return 125; } }
    const says = [from.tty && 'ignoring input', out.tty ? "appending output to 'nohup.out'" : err.tty && 'redirecting standard error to standard output'].filter(Boolean).join(' and ');
    if (says) io.fds.err.write(`nohup: ${says}\n`);
    p.deaf.add('HUP');
    return there(args[0]) ? become(io, args, { in: from.tty ? { text: '' } : from, out: to, err: err.tty ? to : err }) : missing(io, args[0], 'failed to run command ');
  }
  function setsid(io) {
    const args = [...io.args], o = {};
    while (/^-/.test(args[0] || '')) { const a = args.shift(); if (a === '--help') throw new Usage(manual('setsid'), 0); if (/^(-\w*w\w*|--wait)$/.test(a)) o.w = true; }
    if (!args.length) throw new Usage("setsid: no command specified\nTry 'setsid --help' for more information.\n");
    if (!there(args[0])) return missing(io, args[0], 'failed to execute ');
    const job = newJob([], [[args, true]], false);
    dropJob(job);
    Object.assign(job.procs[0], { ppid: reaper(job.procs[0]), tty: '?', lead: true });
    later(() => { launch(job, null, ([p]) => as(p, () => start(args, { ...io.fds, in: { text: '' } }, true))); });
    return o.w ? away(job.over).then(() => job.code) : 0;
  }

  /* memory and load */
  const inUse = () => 511300 + [...procs.values()].reduce((n, p) => n + weigh(p)[0], 0), CACHE = [83412, 2647828, 41216], memory = () => { const used = inUse(), cache = CACHE[0] + CACHE[1]; return { used, free: RAM - used - cache, cache, there: RAM - used - 130000 }; };
  function free(io) {
    const [o] = io.opts('bkmghtws:c:', { human: 'h', mebi: 'm', gibi: 'g', kibi: 'k', bytes: 'b', total: 't', wide: 'w' }), m = memory();
    const say = (k) => { // 7.3Gi, 512Mi: the first that is short enough
      if (!o.h) return Math.trunc(o.b ? k * 1024 : o.m ? k / 1024 : o.g ? k / 1048576 : k);
      if (!k) return '0B';
      for (const [i, u] of ['Ki', 'Mi', 'Gi'].entries()) { const v = k / 1024 ** i; for (const s of [v.toFixed(1), String(Math.trunc(v))]) if (s.length < 4) return s + u; }
      return `${Math.trunc(k / 1048576)}Gi`;
    };
    const row1 = (name, list) => io.line(name.padEnd(8) + list.map((k) => String(say(k)).padStart(12)).join(''));
    io.line(`               total        used        free      shared  ${o.w ? '   buffers       cache' : 'buff/cache'}   available`);
    row1('Mem:', [RAM, m.used, m.free, CACHE[2], ...(o.w ? CACHE.slice(0, 2) : [m.cache]), m.there]);
    row1('Swap:', [SWAP, 0, SWAP]);
    if (o.t) row1('Total:', [RAM + SWAP, m.used, m.free + SWAP]);
  }
  const loads = () => { tick(); return load.map((n) => (n + 0.02).toFixed(2)).join(', '); };
  const since1 = () => { const m = Math.floor((clock() - BOOT) / 6e4), h = Math.floor(m / 60), d = Math.floor(h / 24); return `${d ? `${d} day${d > 1 ? 's' : ''}, ` : ''}${h % 24 || d ? `${String(h % 24).padStart(2)}:${p2(m % 60)}` : `${m % 60} min`}`; };
  const uptimes = () => `${hms(clock())} up ${since1()},  1 user,  load average: ${loads()}`;
  function uptime(io) {
    const [o] = io.opts('ps', { pretty: 'p', since: 's' }), s = Math.floor((clock() - BOOT) / 1000), d = new Date(BOOT);
    if (o.s) io.line(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${hms(BOOT)}`);
    else if (o.p) io.line(`up ${[[604800, 'week'], [86400, 'day', 7], [3600, 'hour', 24], [60, 'minute', 60]].map(([n, w, of1]) => [Math.floor(s / n) % (of1 || Infinity), w]).filter(([n]) => n).map(([n, w]) => `${n} ${w}${n > 1 ? 's' : ''}`).join(', ')}`);
    else io.line(` ${uptimes()}`);
  }
  async function vmstat(io) { // a row now, and with a number another one every so many seconds
    const [every, count = every == null ? 1 : Infinity] = io.args.filter((a) => a[0] !== '-').map(Number), n = (v, w) => String(Math.round(v)).padStart(w);
    if (Number.isNaN(every)) throw new Usage(manual('vmstat'));
    let was = busy(), at = clock();
    for (let i = 0; i < count; i++) {
      if (i) await nap(every * 1000);
      if (!(i % 20)) io.line('procs -----------memory---------- ---swap-- -----io---- -system-- -------cpu-------\n r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st gu');
      const m = memory(), now = busy(), took = Math.max(1, clock() - at), part = i ? Math.min(98, (100 * (now - was)) / took) : 2, sy = i ? 1 : 0, r = [...tasks].filter((t) => !t.idle && !t.gate && t.frames.length).length;
      [was, at] = [now, clock()];
      io.line([n(r, 2), n(0, 2), n(0, 6), n(m.free, 6), n(CACHE[0], 6), n(CACHE[1], 6), n(0, 4), n(0, 4), n(i ? 0 : 41, 5), n(i ? (i % 5 === 3 ? 24 : 0) : 17, 5), n(212 + part * 7 + (i * 37) % 90, 4), n(340 + part * 3 + (i * 53) % 120, 4), n(part, 2), n(sy, 2), n(100 - Math.round(part) - sy, 2), n(0, 2), n(0, 2), n(0, 2)].join(' '));
    }
  }
  const busy = () => { tick(); return [...procs.values()].reduce((sum, p) => sum + spent(p), 0); };

  // top has the screen to itself until q. The page draws it: host.screen() gives { size(), draw(text), key(ms), close() }
  async function top1(io) {
    const [o] = io.opts('bcn:d:u:p:o:iHSs1w:', {}), KEY = { cpu: (p) => p.now, mem: (p) => weigh(p)[0], time: spent, pid: (p) => p.pid }, page = !o.b && io.fds.out.tty && io.fds.in.tty ? host.screen?.() : null;
    let every = Math.max(0.1, +(o.d ?? 3) || 3) * 1000, by = /mem|res/i.test(o.o || '') ? 'mem' : /time/i.test(o.o || '') ? 'time' : /pid/i.test(o.o || '') ? 'pid' : 'cpu', back = 1, full = !!o.c, who = o.u ? idOf('passwd', o.u) : null, left1 = +(o.n ?? Infinity), was = new Map(), at = clock(), list = [], says = '';
    if (Number.isNaN(who)) throw new Usage('top: Invalid user\n');
    if (!o.b && !page) throw new Usage('top: failed tty get\n');
    const count = () => { tick(); const now = clock(), took = Math.max(1, now - at); procs.forEach((p) => { p.now = Math.max(0, Math.min(100, (100 * (spent(p) - (was.get(p) ?? spent(p)))) / took)); }); was = new Map([...procs.values()].map((p) => [p, spent(p)])); at = now; };
    const look = (w, h) => {
      const all = [...procs.values()], in1 = (s) => all.filter((p) => s.includes(doing(p))).length, m = memory(), mib = (k) => (k / 1024).toFixed(1).padStart(8), part = (f) => Math.min(100, all.filter(f).reduce((n, p) => n + p.now, 0)), us = part((p) => p.nice <= 0), ni = part((p) => p.nice > 0), sy = us + ni > 97 ? 0 : 0.7, pc = (n) => `${n.toFixed(1).padStart(5)} `;
      const [all1, wide, name, size] = [84, 66, 50, 44].map((n) => w >= n); // the columns there is room for
      list = all.filter((p) => (who == null || p.uid === who) && (!o.p || o.p.split(',').includes(String(p.pid)))).sort((a, b) => back * (KEY[by](b) - KEY[by](a)) || a.pid - b.pid);
      const spentAs = (p) => { const t = spent(p); return `${Math.floor(t / 6e4)}:${p2(Math.floor(t / 1000) % 60)}.${p2(Math.floor(t / 10) % 100)}`; };
      const head = `    PID ${name ? 'USER      ' : ''}${wide ? 'PR  NI ' : ''}${all1 ? '   VIRT    RES    SHR' : size ? '   RES' : ''} S  %CPU  %MEM ${wide ? '    TIME+ ' : ''}COMMAND`;
      const row1 = (p) => `${String(p.pid).padStart(7)} ${name ? `${owner(p.uid).padEnd(8)} ` : ''}${wide ? `${String(20 + p.nice).padStart(3)} ${String(p.nice).padStart(3)} ` : ''}${all1 ? `${String(weigh(p)[1]).padStart(7)} ` : ''}${size ? String(weigh(p)[0]).padStart(6) : ''}${all1 ? ` ${String(Math.round(weigh(p)[0] * 0.62)).padStart(6)}` : ''} ${doing(p)} ${p.now.toFixed(1).padStart(5)} ${ram(p).toFixed(1).padStart(5)} ${wide ? `${spentAs(p).padStart(9)} ` : ''}${full ? p.args.join(' ') : comm(p)}`;
      const lines = [`top - ${uptimes()}`, `Tasks: ${String(all.length).padStart(3)} total, ${String(in1('R')).padStart(3)} running, ${String(in1('SI')).padStart(3)} sleeping, ${String(in1('T')).padStart(3)} stopped,   0 zombie`, `%Cpu(s):${pc(us)}us,${pc(sy)}sy,${pc(ni)}ni,${pc(Math.max(0, 100 - us - ni - sy))}id,${pc(0)}wa,${pc(0)}hi,${pc(0)}si,${pc(0)}st`, `MiB Mem :${mib(RAM)} total,${mib(m.free)} free,${mib(m.used)} used,${mib(m.cache)} buff/cache`, `MiB Swap:${mib(SWAP)} total,${mib(SWAP)} free,${mib(0)} used.${mib(m.there)} avail Mem`, says];
      return [...lines.map((l) => l.slice(0, w)), o.b ? head : `\x1b[7m${head.slice(0, w).padEnd(w)}\x1b[m`, ...list.slice(0, Math.max(1, h - 7)).map((p) => { const l = row1(p).slice(0, w); return doing(p) === 'R' && !o.b ? `\x1b[1m${l}\x1b[m` : l; })].join('\n');
    };
    const drawn = () => { const [w, h] = page.size(); page.draw(look(w, h)); };
    async function asked(q) { // a question on the line above the list. null: never mind
      let text = '';
      for (;;) {
        says = q + text;
        drawn();
        const k = await away(() => page.key(0));
        if (k === 'enter') { says = ''; return text.trim(); }
        if (k === 'esc') { says = ''; return null; }
        if (k === 'backspace') text = text.slice(0, -1); else if (k?.length === 1) text += k;
      }
    }
    count();
    await nap(o.b ? 200 : 120);
    count();
    if (o.b) { for (let i = 0; i < (o.n ? left1 : Infinity); i++) { if (i) { await nap(every); count(); } io.out(`${i ? '\n' : ''}${look(+(o.w || 512), Infinity).replace(/ +$/gm, '')}\n`); } return 0; }
    try {
      for (let fresh = true; left1 > 0; left1 -= +fresh) {
        while (!isFront(task)) { stopJob(task.job); await away(); }
        drawn();
        if (left1 === 1) break;
        const key = await away(() => page.key(Math.max(50, at + every - clock())));
        fresh = key == null || /^( |enter)$/.test(key);
        if (key != null) says = '';
        if (fresh) count();
        else if (/^(q|Q)$/.test(key)) { if (list[0]) io.fds.note?.({ by: back > 0 ? by : '', first: comm(list[0]), ram: ram(list[0]).toFixed(1) }); break; }
        else if (/^[MPTN]$/.test(key)) [by, back] = [{ M: 'mem', P: 'cpu', T: 'time', N: 'pid' }[key], 1];
        else if (key === 'R') back = -back;
        else if (key === 'c') full = !full;
        else if (key === 'k' || key === 'r') {
          const first = list[0]?.pid, a = await asked(`PID to ${key === 'k' ? 'signal/kill' : 'renice'} [default pid = ${first}] `), pid = a === '' ? first : +a, p = procs.get(pid);
          if (a == null) continue;
          if (Number.isNaN(pid)) { says = 'Unacceptable integer'; continue; }
          const b = await asked(key === 'k' ? `Send pid ${pid} signal [15/sigterm] ` : `Renice PID ${pid} to value `), sig = signal(b || 15);
          if (b == null || (key === 'r' && !/^-?\d+$/.test(b))) continue;
          if (key === 'k' && sig == null) { says = 'Invalid signal'; continue; }
          if (!p) says = `Failed ${key === 'k' ? 'signal' : 'renice of'} pid ${pid}${key === 'k' ? ` with '${SIG[sig]}'` : ' to ' + b}: No such process`; else if (!ours(p) || (key === 'r' && sh.uid && b < p.nice)) says = `Failed ${key === 'k' ? `signal pid ${pid} with '${SIG[sig]}'` : `renice of PID ${pid} to ${b}`}: ${ours(p) ? 'Permission denied' : SAY.EPERM}`; else if (key === 'r') p.nice = Math.max(-20, Math.min(19, +b)); else { send(p, sig); await nap(60); count(); }
        } else if (key === 'd' || key === 's') { const a = await asked(`Change delay from ${(every / 1000).toFixed(1)} to `); if (+a > 0) every = Math.max(100, a * 1000); } else if (key === 'u') { const a = await asked('Which user (blank for all) '), id = a ? idOf('passwd', a) : null; if (a != null && !Number.isNaN(id)) who = id; else if (a) says = 'Invalid user'; } else if (/^[h?]$/.test(key)) says = 'M memory  P processor  T time  N pid  R other way round  k kill  r renice  c whole command  u user  d delay  q quit'; else if (key.length === 1) says = "Unknown command - try 'h' for help";
      }
    } catch (e) { if (!(e instanceof Killed && e.sig === 'INT')) throw e; } finally { says = ''; page.close(); }
    return 0;
  }

  /* systemctl and journalctl */
  const ago = (ms) => { const s = Math.floor(ms / 1000), m = Math.floor(s / 60), h = Math.floor(m / 60); return `${h > 47 ? `${Math.floor(h / 24)} days` : h >= 5 ? `${h}h` : h ? `${h}h ${m % 60}min` : m >= 5 ? `${m}min` : m ? `${m}min ${s % 60}s` : s ? `${s}s` : `${Math.max(1, Math.floor(ms))}ms`} ago`; };
  const zoned = (at) => { const d = new Date(at), z = zoneAt(at, undefined)[1]; return `${WEEK[d.getDay()]} ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${hms(at)} ${z}`; };
  const ink = (io, code, s) => (io.tty ? `\x1b[${code}m${s}\x1b[m` : s), says1 = (io, e) => `${entry(e)}${e.pri <= 3 ? ink(io, '1;31', e.text) : e.pri === 4 ? ink(io, '1;33', e.text) : e.text}`;
  const stale = (u) => { const n = seen(u.path); return n && n.data !== u.text; };
  const unfit = (u) => { const [path] = of(u, 'Service.ExecStart').split(/\s/); return !path ? `${u.name}: Service has no ExecStart=, ExecStop=, or SuccessAction=. Refusing.` : /^[^/].*\//.test(path) ? `${u.path}:${u.text.split('\n').findIndex((l) => /^\s*ExecStart\s*=/.test(l)) + 1}: Neither a valid executable name nor an absolute path: ${path}` : ''; };
  function status(io, u, rows = 10) {
    const { p } = u, on = u.state === 'active', bad = u.state === 'failed', m = (k) => (k / 1024).toFixed(1), it = (name, text) => io.line(`${name.padStart(11)}: ${text}`), kids = p ? [p, ...kin(p.pid)] : [], full = (q) => { const l = q.args.join(' '); return /^\w+: /.test(l) ? `"${l}"` : l; };
    io.line(`${on ? ink(io, '1;32', '●') : bad ? ink(io, '1;31', '×') : '○'} ${u.name} - ${about(u)}`);
    it('Loaded', unfit(u) && !u.name.includes('@') ? `${ink(io, '1;31', 'bad-setting')} (Reason: Unit ${u.name} has a bad unit file setting.)` : `loaded (${u.path}; ${enabled(u)}${wants(u) ? `; preset: ${/sshd|crond|backup/.test(u.name) ? 'enabled' : 'disabled'}` : ''})`);
    it('Active', `${on ? ink(io, '1;32', `active (${u.sub})`) : bad ? `${ink(io, '1;31', 'failed')} (Result: ${u.result})` : 'inactive (dead)'}${u.at ? ` since ${zoned(u.at)}; ${ago(clock() - u.at)}` : ''}`);
    if (!on && u.ended) { it('Process', `${u.ended} ExecStart=${u.argv} (${u.code})`); it('Main PID', `${u.ended} (${u.code})`); }
    if (p) {
      it('Main PID', `${p.pid} (${comm(p)})`);
      it('Tasks', `${kids.length} (limit: 9370)`);
      it('Memory', `${m(kids.reduce((n, q) => n + weigh(q)[0], 0))}M (peak: ${m(kids.reduce((n, q) => n + weigh(q)[0], 0) * 1.09)}M)`);
      it('CPU', spent(p) < 1000 ? `${Math.max(1, Math.round(spent(p)))}ms` : `${(spent(p) / 1000).toFixed(3)}s`);
      it('CGroup', `/${u.name.startsWith('user@') ? 'user.slice/user-1000.slice' : 'system.slice'}/${u.name}`);
      kids.forEach((q, i) => io.line(`${' '.repeat(13)}${i === kids.length - 1 ? '└─' : '├─'}${q.pid} ${full(q)}`));
    }
    const l = rows ? journal.filter((e) => e.unit === u.name).slice(-rows) : [];
    if (l.length) { io.line(); l.forEach((e) => io.line(says1(io, e))); }
    if (stale(u)) io.fds.err.write(`Warning: The unit file, source configuration file or drop-ins of ${u.name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n`);
    return on ? 0 : 3;
  }
  const everyUnit = () => { for (const d of [UNITS, MINE]) seen(d)?.kids.forEach((n, name) => { if (/\.service$/.test(name)) unitOf(name); }); return [...units.values()].sort((a, b) => (a.name < b.name ? -1 : 1)); };
  async function systemctl(io) {
    const [o, [verb = 'list-units', ...names]] = io.opts('t:n:aqfoH:l', { type: 't', state: 'H', failed: 'f', all: 'a', now: 'o', quiet: 'q', lines: 'n', full: 'l', 'no-pager': 'l', system: 'l' });
    const need = () => { if (!names.length) throw new Usage('Too few arguments.\n'); }, not = (what, n) => { io.fds.err.write(`Failed to ${what} ${n}: Unit ${n} not found.\n`); io.code = 5; }, may = (what) => { if (!sh.uid) return true; io.fds.err.write(`Failed to ${what}: Interactive authentication required.\n`); io.code = 1; return false; }, named = (n) => (/\.\w+$/.test(n) ? n : `${n}.service`);
    if (/^list-units$/.test(verb)) {
      const all = everyUnit().filter((u) => (o.f || o.H ? (o.f ? ['failed'] : o.H.split(',')).some((s) => s === u.state || s === u.sub) : o.a || u.state !== 'inactive') && (!o.t || o.t.split(',').includes('service')) && names.every((n) => (/[*?[]/.test(n) ? globRe(n).test(u.name) : named(n) === u.name)));
      const w = Math.max(4, ...all.map((u) => u.name.length)), s = Math.max(3, ...all.map((u) => u.sub.length)), a = Math.max(6, ...all.map((u) => u.state.length)), most = io.tty ? width() : Infinity, cut = (l) => (l.length > most ? `${l.slice(0, most - 1)}…` : l);
      if (all.length) {
        io.line(cut(`  ${'UNIT'.padEnd(w)} LOAD   ${'ACTIVE'.padEnd(a)} ${'SUB'.padEnd(s)} DESCRIPTION`));
        for (const u of all) { const bad = u.state === 'failed', l = cut(`${bad ? '●' : ' '} ${u.name.padEnd(w)} loaded ${u.state.padEnd(a)} ${u.sub.padEnd(s)} ${about(u)}`); io.line(bad ? ink(io, '1;31', l) : l); }
        io.line('\nLegend: LOAD   → Reflects whether the unit definition was properly loaded.\n        ACTIVE → The high-level unit activation state, i.e. generalization of SUB.\n        SUB    → The low-level unit activation state, values depend on unit type.\n');
      }
      io.line(`${all.length} loaded units listed.${o.a || o.f || o.H ? '' : ' Pass --all to see loaded but inactive units, too.\nTo show all installed unit files use \'systemctl list-unit-files\'.'}`);
      return 0;
    }
    if (verb === 'list-unit-files') {
      const all = everyUnit(), w = Math.max(...all.map((u) => u.name.length));
      io.line(`${'UNIT FILE'.padEnd(w)} STATE    PRESET`);
      all.forEach((u) => { const s = enabled(u); io.line(`${u.name.padEnd(w)} ${s.padEnd(8)} ${s === 'static' ? '-' : s}`); });
      io.line(`\n${all.length} unit files listed.`);
      return 0;
    }
    if (verb === 'daemon-reload') { if (!may('reload daemon')) return 1; units.forEach((u) => { const n = seen(u.path); if (n) u.text = n.data; else if (!u.p) units.delete(u.name); }); return 0; }
    if (verb === 'get-default') { io.line('graphical.target'); return 0; }
    if (verb === 'reset-failed') { if (!may('reset failed units')) return 1; units.forEach((u) => { if (u.state === 'failed' && (!names.length || names.map(named).includes(u.name))) Object.assign(u, { state: 'inactive', sub: 'dead', again: 0 }); }); return 0; }
    if (verb === 'status') {
      if (!names.length) { const bad = everyUnit().filter((u) => u.state === 'failed').length; io.line(`${ink(io, bad ? '1;31' : '1;32', '●')} ${HOST}\n    State: ${bad ? ink(io, '1;31', 'degraded') : ink(io, '1;32', 'running')}\n    Units: ${units.size} loaded\n     Jobs: 0 queued\n   Failed: ${bad} units\n    Since: ${zoned(BOOT)}; ${ago(clock() - BOOT)}`); return 0; }
      names.forEach((n, i) => { const u = unitOf(n); if (!u) { io.fds.err.write(`Unit ${named(n)} could not be found.\n`); io.code = 4; return; } if (i) io.line(); io.code = status(io, u, +(o.n ?? 10)) || io.code; });
      return io.code;
    }
    if (/^is-(active|enabled|failed)$/.test(verb)) {
      need();
      let well = false;
      for (const n of names) {
        const u = unitOf(n), alias1 = seen(`${MINE}/${named(n)}`, false)?.type === 'l', s = verb === 'is-enabled' ? (u ? (alias1 ? 'alias' : enabled(u)) : 'not-found') : u?.state || 'inactive';
        if (!o.q) io.line(s);
        well ||= verb === 'is-enabled' ? /^(enabled|static|alias)$/.test(s) : s === verb.slice(3);
      }
      return well ? 0 : verb === 'is-active' ? 3 : 1;
    }
    if (verb === 'cat') { need(); names.forEach((n, i) => { const u = unitOf(n); if (!u) { io.fds.err.write(`No files found for ${named(n)}.\n`); io.code = 1; } else io.out(`${i ? '\n' : ''}# ${u.path}\n${seen(u.path)?.data ?? u.text}`); }); return io.code; }
    if (/^(enable|disable)$/.test(verb)) {
      need();
      for (const n of names) {
        const u = unitOf(n), on = verb === 'enable';
        if (!u) { io.fds.err.write(`Failed to ${verb} unit: Unit ${named(n)} does not exist\n`); io.code = 1; continue; }
        if (!may(`${verb} unit`)) continue;
        if (!wants(u)) { io.fds.err.write('The unit files have no installation config (WantedBy=, RequiredBy=, UpheldBy=,\nAlso=, or Alias= settings in the [Install] section, and DefaultInstance= for\ntemplate units). This means they are not meant to be enabled or disabled using systemctl.\n'); continue; }
        const to = wanted1(u), dir1 = seen(`${MINE}/${wants(u)}.wants`) || (() => { const d = dir({}, { uid: 0, days: 0 }); seen(MINE).kids.set(`${wants(u)}.wants`, d); return d; })(), has = dir1.kids.has(u.name);
        if (on && !has) { dir1.kids.set(u.name, link(u.path, { uid: 0, days: 0 })); io.fds.err.write(`Created symlink '${to}' → '${u.path}'.\n`); }
        if (!on && has) { dir1.kids.delete(u.name); io.fds.err.write(`Removed '${to}'.\n`); }
        if (o.o) { if (on) await up1(u); else await down(u); }
      }
      return io.code;
    }
    async function up1(u) { // and says so when it doesn't work
      if (u.state === 'active') return;
      const odd = unfit(u);
      if (odd) { systemd(u, odd, { pri: 3 }); io.fds.err.write(`Failed to start ${u.name}: Unit ${u.name} has a bad unit file setting.\nSee system logs and 'systemctl status ${u.name}' for details.\n`); io.code = 1; return; }
      u.again = 0;
      const well = await away(up(u));
      if (!well) { io.fds.err.write(`Job for ${u.name} failed because the control process exited with error code.\nSee "systemctl status ${u.name}" and "journalctl -xeu ${u.name}" for details.\n`); io.code = 1; }
    }
    if (/^((try-|reload-or-)?restart|start|stop|reload|kill)$/.test(verb)) {
      need();
      for (const n of names) {
        const u = unitOf(n);
        if (!u) { not(verb, named(n)); continue; }
        if (!may(`${verb} ${u.name}`)) { io.fds.err.write(`See system logs and 'systemctl status ${u.name}' for details.\n`); continue; }
        if (stale(u)) io.fds.err.write(`Warning: The unit file, source configuration file or drop-ins of ${u.name} changed on disk. Run 'systemctl daemon-reload' to reload units.\n`);
        if (verb === 'start') await up1(u); else if (verb === 'stop') await down(u); else if (verb === 'kill') { if (u.p) hit(u.p, 'TERM'); } else if (verb === 'reload') {
          if (!of(u, 'Service.ExecReload')) { io.fds.err.write(`Failed to reload ${u.name}: Job type reload is not applicable for unit ${u.name}.\n`); io.code = 1; continue; }
          if (u.state !== 'active') { io.fds.err.write(`${u.name} is not active, cannot reload.\n`); io.code = 1; continue; }
          systemd(u, `Reloading ${about(u)}...`);
          logged('sshd', u.pid, 'Received SIGHUP; restarting.', { unit: u.name });
          first(DAEMONS.sshd).forEach((t) => logged('sshd', u.pid, t, { unit: u.name }));
          systemd(u, `Reloaded ${about(u)}.`);
        } else { await down(u); await up1(u); }
      }
      return io.code;
    }
    if (/^(reboot|poweroff|halt|suspend|hibernate)$/.test(verb)) throw new Usage(`systemctl: there is no real machine to ${verb} here\n`);
    throw new Usage(`Unknown command verb '${verb}', or not one this practice shell knows.\n`);
  }
  const LEVELS = ['emerg', 'alert', 'crit', 'err', 'warning', 'notice', 'info', 'debug'];
  const MORE = { // what -x adds
    start: (u) => [`A start job for unit ${u} has begun execution`, `A start job for unit ${u} has begun execution.`], started: (u) => [`A start job for unit ${u} has finished successfully`, `A start job for unit ${u} has finished successfully.`], failed: (u) => [`A start job for unit ${u} has failed`, `A start job for unit ${u} has finished with a failure.`],
  };
  async function journalctl(io, args) {
    const list = [];
    for (let i = 0; i < io.args.length; i++) { // -n and -b can have a number after them, or not
      const a = io.args[i], more = io.args[i + 1];
      if (/^(-\w*[nb]|--lines|--boot)$/.test(a) && /^[-+]?\d+$/.test(more || '')) { list.push(a.startsWith('--') ? `${a}=${more}` : a + more); i++; } else if (/^(-\w*)n$/.test(a) || a === '--lines') list.push(a === '--lines' ? '--lines=10' : `${a}10`); else list.push(a);
    }
    args.splice(0, args.length, ...list.flatMap((a) => { const m = a.match(/^-(\w*)b([-+]?\d+)?$/); return m ? [...(m[1] ? [`-${m[1]}`] : []), `--boot=${m[2] || 0}`] : [a === '--boot' ? '--boot=0' : a]; }));
    const [o, rest] = io.opts('u:p:n:t:g:o:S:U:B:frkxeaqlDL', { unit: 'u', priority: 'p', lines: 'n', identifier: 't', grep: 'g', output: 'o', since: 'S', until: 'U', boot: 'B', follow: 'f', reverse: 'r', dmesg: 'k', catalog: 'x', 'pager-end': 'e', all: 'a', quiet: 'q', full: 'l', 'no-pager': 'l', 'disk-usage': 'D', 'list-boots': 'L' });
    const level = (s) => (/^\d$/.test(s) ? +s : LEVELS.indexOf({ error: 'err', warn: 'warning', panic: 'emerg' }[s] || s)), time = (s) => {
      const d = new Date(clock()), day = (n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - n).getTime(), m = s.trim().match(/^-(\d+) *(s|sec|m|min|h|hour|hr|d|day)\w*$/), at = s === 'today' ? day(0) : s === 'yesterday' ? day(1) : s === 'now' ? clock() : m ? clock() - m[1] * { s: 1e3, m: 6e4, h: 36e5, d: DAY }[m[2][0]] : dated(s.replace(/\bmins?\b/, 'minutes'));
      if (Number.isNaN(at)) throw new Usage(`Failed to parse timestamp: ${s}\n`);
      return at;
    };
    if (o.D) { io.line('Archived and active journals take up 8M in the file system.'); return 0; }
    if (o.L) { io.line(`IDX BOOT ID                          FIRST ENTRY                 LAST ENTRY\n  0 ${'5e1fc0de'.repeat(4)} ${zoned(BOOT)} ${zoned(journal[journal.length - 1].at)}`); return 0; }
    if (+(o.B || 0) && +o.B !== 1) throw new Usage(`Data from the specified boot (${o.B}) is not available: No such boot ID in journal\n`);
    const [lo, hi] = o.p == null ? [0, 7] : o.p.includes('..') ? o.p.split('..').map(level) : [0, level(o.p)];
    if (lo < 0 || hi < 0) throw new Usage(`Unknown log level ${o.p}\n`);
    const us = (o.all || []).filter(([k]) => k === 'u').map(([, n]) => unitOf(n)?.name || (/\.\w+$/.test(n) ? n : `${n}.service`)), from = o.S ? time(o.S) : 0, to = o.U ? time(o.U) : Infinity, pid = rest.map((r) => r.match(/^_PID=(\d+)$/)?.[1]).find(Boolean);
    const odd = rest.find((r) => !/^\w+=/.test(r));
    if (odd) throw new Usage(`Failed to add match '${odd}': Invalid argument\n`);
    const fits = (e) => (!us.length || us.includes(e.unit)) && e.pri >= lo && e.pri <= hi && e.at >= from && e.at <= to && (!o.k || e.who === 'kernel') && (!o.t || e.who === o.t) && (!pid || +pid === e.pid) && (!o.g || new RegExp(o.g, /[A-Z]/.test(o.g) ? '' : 'i').test(e.text));
    const show = (e) => {
      io.line(o.o === 'cat' ? e.text : says1(io, e));
      if (o.x && e.job) { const [a, b] = MORE[e.job](e.unit); [`Subject: ${a}`, 'Defined-By: systemd', '', b].forEach((l) => io.line(`░░ ${l}`)); }
    };
    let l = journal.filter(fits);
    const last = o.n != null ? +o.n : o.f ? 10 : o.e ? 1000 : Infinity;
    l = last ? l.slice(-last) : [];
    if (o.r) l.reverse();
    l.forEach(show);
    if (!l.length && !o.f && !o.q) io.line('-- No entries --');
    if (!o.f || !io.tty) return 0;
    for (let n = journal.length; ;) { stirred(); await nap(250); for (; n < journal.length; n++) if (fits(journal[n])) show(journal[n]); }
  }

  // name: [what it does, one line of the manual, how it is called, its options, left out of help]
  const PROGRAMS = {
    awk: [awk, 'pattern scanning and processing language', "[-F fs] [-v var=value] 'program' [file ...]", 'F:what separates the fields|v:give a variable a value before it starts'],
    bash: [bash, 'GNU Bourne-Again SHell', '[OPTION]... [-c COMMAND | FILE] [ARGUMENT]...', 'c:run this line instead of a file|n:only check that the file can be read, run nothing|x:print each command before it runs|e:exit when a command fails|u:a variable that was never set is an error'],
    basename: [(io) => { io.need(io.args); io.line(base(io.args[0]).replace(new RegExp(`(?!^)${(io.args[1] || '').replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}$`), '')); }, 'strip directory and suffix from filenames', 'NAME [SUFFIX]'],
    cat: [cat, 'concatenate files and print on the standard output', '[OPTION]... [FILE]...', 'n:number all output lines|b:number nonempty output lines|E:display $ at end of each line'],
    chgrp: [chown, 'change group ownership', '[OPTION]... GROUP FILE...', 'R:operate on files and directories recursively'],
    chmod: [chmod, 'change file mode bits', '[OPTION]... MODE[,MODE]... FILE...', 'R:change files and directories recursively|v:output a diagnostic for every file processed'],
    chown: [chown, 'change file owner and group', '[OPTION]... [OWNER][:[GROUP]] FILE...', 'R:operate on files and directories recursively'],
    clear: [(io) => { host.clear?.(); if (!host.clear) io.out(''); }, 'clear the terminal screen', ''],
    cp: [cp, 'copy files and directories', '[OPTION]... SOURCE... DEST', 'r:copy directories recursively|i:prompt before overwrite|v:explain what is being done|p:preserve mode, ownership and timestamps|a:the same as -r and -p together, and it keeps symlinks|n:do not overwrite an existing file|b:move a file that would be overwritten aside, to its name and ~, or with --backup=numbered to its name and .~1~'],
    cut: [cut, 'remove sections from each line of files', 'OPTION... [FILE]...', 'd:use this instead of TAB for the field delimiter|f:select only these fields|c:select only these characters|s:do not print lines not containing delimiters'],
    date: [date, 'print or set the system date and time', '[OPTION]... [+FORMAT]', "d:display this time, not now: -d '2 days ago', -d 2026-12-24|r:display when this file was last changed|u:in Coordinated Universal Time (UTC)|I:as 2026-12-24"],
    df: [df, 'report file system space usage', '[OPTION]...', 'h:print sizes in powers of 1024 (e.g., 1023M)'],
    diff: [diff, 'compare files line by line', '[OPTION]... FILES', 'u:output 3 lines of unified context|q:report only when files differ'],
    dirname: [(io) => { io.need(io.args); io.args.forEach((a) => { const p = a.replace(/(.)\/+$/, '$1'), i = p.lastIndexOf('/'); io.line(i < 0 ? '.' : p.slice(0, i).replace(/(.)\/+$/, '$1') || '/'); }); }, 'strip last component from file name', 'NAME...'],
    du: [du, 'estimate file space usage', '[OPTION]... [FILE]...', 'h:print sizes in human readable format (e.g., 1K 234M 2G)|s:display only a total for each argument|a:write counts for all files, not just directories|c:produce a grand total|d:print the total for a directory only if it is N or fewer levels below: --max-depth=N does the same'],
    echo: [(io, a) => BUILTINS.echo(io, a), 'display a line of text', '[-ne] [STRING]...', 'n:do not output the trailing newline|e:enable interpretation of backslash escapes'],
    egrep: [grep, 'grep -E, by its old name', 'PATTERNS [FILE]...', '', true],
    env: [async (io) => { const args = [...io.args], was = new Map(sh.vars); for (; /^\w+=/.test(args[0] || ''); args.shift()) setVar(args[0].split('=')[0], args[0].slice(args[0].indexOf('=') + 1), true); try { if (args.length) return await (there(args[0]) ? become(io, args) : missing(io, args[0])); io.out(env()); } finally { sh.vars.clear(); was.forEach((v, k) => sh.vars.set(k, v)); } return 0; }, 'run a program in a modified environment', '[NAME=VALUE]... [COMMAND [ARG]...]'],
    false: [() => 1, 'do nothing, unsuccessfully', ''],
    fgrep: [grep, 'grep -F, by its old name', 'PATTERNS [FILE]...', '', true],
    file: [(io) => { const [o, rest] = io.opts('bL', { brief: 'b' }); io.need(rest, 1, 'which file?'); const w = Math.max(...rest.map((f) => f.length)); for (const f of rest) { let k; try { const n = get(f, !!o.L); k = kindOf(n); if (n.type === 'l') try { get(f); } catch { k = `broken ${k}`; } } catch (e) { k = `cannot open \`${f}' (${e.message})`; } io.line(o.b ? k : `${`${f}:`.padEnd(w + 1)} ${k}`); } }, 'determine file type', '[OPTION]... FILE...', 'b:do not prepend filenames to output lines|L:follow symlinks'],
    find: [find, 'search for files in a directory hierarchy', '[starting-point...] [expression]', 'name:the name fits this pattern, in quotes: -name "*.txt"|iname:the same, but capitals don\'t matter|type:f for files, d for directories, l for symlinks|size:+10M is larger than that, -1k smaller|mtime:-7 is changed in the last 7 days|empty:an empty file or directory|maxdepth:go down this far at most|exec:run a command on each: -exec grep -l main {} \\;|delete:delete what it finds. Look first'],
    free: [free, 'display amount of free and used memory in the system', '[options]', 'h:human-readable|m:in mebibytes|g:in gibibytes|w:buffers and cache apart|t:show total for RAM + swap'],
    grep: [grep, 'print lines that match patterns', '[OPTION]... PATTERNS [FILE]...', 'i:ignore case distinctions|v:select non-matching lines|c:print a count of matching lines|n:prefix each line with its line number|w:select only whole words|o:print only the matching part|r:read all files under each directory, recursively|l:print only the names of files that match|E:patterns are extended regular expressions|F:patterns are plain strings'],
    groups: [(io, [name]) => { io.line((name ? `${name} : ` : '') + groupsOf(name ? idOf('passwd', name) : sh.uid).map(group).join(' ')); }, 'print the groups a user is in', '[USERNAME]...'],
    gunzip: [gzip, 'expand files', '[OPTION]... FILE...', 'k:keep the compressed file'],
    gzip: [gzip, 'compress or expand files', '[OPTION]... FILE...', 'd:decompress|k:keep the original|c:write on standard output, keep original files unchanged'],
    head: [headTail, 'output the first part of files', '[OPTION]... [FILE]...', 'n:print the first N lines instead of the first 10|c:print the first N bytes of each file'],
    hostname: [(io) => io.line(HOST), "show or set the system's host name", ''],
    id: [id, 'print real and effective user and group IDs', '[OPTION]... [USER]', 'u:print only the user ID|g:print only the primary group ID|G:print all group IDs|n:print a name instead of a number'],
    journalctl: [journalctl, 'print log entries from the systemd journal', '[OPTIONS...]', 'b:show the current boot|u:show logs from the specified unit|p:show entries within the specified priority: err, warning, info and so on|f:follow the journal: Ctrl+C stops it|n:number of journal entries to show|r:show the newest entries first|e:the most recent ones|x:add explanations|k:show the messages of the kernel|g:show entries that match this pattern|S:show entries not older than this: --since today, --since "1 hour ago"|U:and not newer: --until'],
    kill: [killer, 'terminate a process', '[-signal | -s signal] pid...', 's:the signal to send, by its name or number. Without it that is TERM|l:list the signals'],
    killall: [killall, 'kill processes by name', '[OPTION]... [-SIGNAL] NAME...', "i:ask for confirmation before killing|u:kill only processes of this user|v:report if the signal was successfully sent|r:interpret NAME as an extended regular expression|q:don't print complaints"],
    less: [cat, 'display the contents of a file in a terminal', '[FILE]...'],
    ln: [ln, 'make links between files', '[OPTION]... TARGET LINK_NAME', 's:make symbolic links instead of hard links|f:remove existing destination files|v:print name of each linked file'],
    locate: [locate, 'find files by name, from an index', '[OPTION]... PATTERN...', 'i:ignore case distinctions|c:only print how many there are'],
    ls: [ls, 'list directory contents', '[OPTION]... [FILE]...', 'a:do not ignore entries starting with .|A:the same, without . and ..|l:use a long listing format|h:with -l, print sizes like 1K 234M 2G: human-readable|t:sort by time, newest first|S:sort by file size, largest first|r:reverse order while sorting|R:list subdirectories recursively|d:list directories themselves, not their contents|F:append indicator (one of */@) to entries|i:print the index number of each file|1:list one file per line'],
    man: [(io, args) => {
      if (args[0] === '-k') { args.shift(); return apropos(io); }
      const part = args.find((a) => /^\d$/.test(a)), name = args.find((a) => a !== part);
      if (!name) { io.line('What manual page do you want?\nFor example, try \'man man\'.'); return 1; }
      const own = BUILTINS[name] && !(part > 1), page = own ? null : (part ? [part] : [1, 5]).map((n) => seen(`/usr/share/man/man${n}/${name}.${n}.gz`)).find(Boolean);
      if (!page && !own) { io.fds.err.write(`No manual entry for ${name}${part ? ` in section ${part}` : ''}\n`); return 16; }
      io.out(page?.gz?.data || manual(name, true));
      return 0;
    }, 'an interface to the system reference manuals', '[-k] [section] page', 'k:search the short descriptions, as apropos does'],
    mkdir: [mkdir, 'make directories', '[OPTION]... DIRECTORY...', 'p:no error if existing, make parent directories as needed|v:print a message for each created directory|m:set file mode (as in chmod)'],
    more: [cat, 'display the contents of a file in a terminal', '[FILE]...', '', true],
    mste: [edit, 'simple terminal text editor', '[file]'],
    mv: [mv, 'move (rename) files', '[OPTION]... SOURCE... DEST', 'i:prompt before overwrite|n:do not overwrite an existing file|v:explain what is being done|b:move a file that would be overwritten aside, to its name and ~'],
    nl: [async (io) => { const [o, rest] = io.opts('b:', {}); let n = 0; for await (const [, text] of io.texts(rest)) for (const l of split(text)) io.line(l || o.b === 'a' ? `${String(++n).padStart(6)}\t${l}` : '       '); }, 'number lines of files', '[OPTION]... [FILE]...', 'b:a numbers the empty lines too'],
    nice: [nice, 'run a program with modified scheduling priority', '[-n N] [COMMAND [ARG]...]', 'n:add N to the niceness, 10 without this. From -20, most favorable to the process, to 19, least favorable'],
    nohup: [nohup, 'run a command immune to hangups, with output to a non-tty', 'COMMAND [ARG]...'],
    pgrep: [pgrep, 'look up processes based on name', '[options] pattern', 'a:list PID and full command line|l:list PID and process name|f:use full process name to match|u:match by effective user|x:match exactly with the command name|n:select most recently started|o:select least recently started|c:count of matching processes|P:match only child processes of the given parent|v:negates the matching'],
    pidof: [(io) => { const [o, rest] = io.opts('sx'), hits = [...procs.values()].filter((p) => rest.some((n) => comm(p) === base(n).slice(0, 15))).map((p) => p.pid).sort((a, b) => b - a); if (hits.length) io.line((o.s ? hits.slice(0, 1) : hits).join(' ')); return hits.length ? 0 : 1; }, 'find the process ID of a running program', '[-s] program...', 's:only one PID'],
    pkill: [pgrep, 'signal processes based on name', '[-signal] [options] pattern', 'e:display what is killed|f:use full process name to match|u:match by effective user|x:match exactly with the command name|n:select most recently started|P:match only child processes of the given parent'],
    printenv: [(io, list) => { if (!list.length) io.out(env()); for (const name of list) if (exported.has(name) && sh.vars.has(name)) io.line(sh.vars.get(name)); else io.code = 1; }, 'print all or part of environment', '[VARIABLE]...'],
    apropos: [apropos, 'search the manual page names and descriptions', '[-ae] keyword...', 'a:every keyword has to fit, not only one of them|e:look for the keyword as a whole word|r:the keyword is a regular expression. It always is, without -e'],
    ps: [ps, 'report a snapshot of the current processes', '[options]', 'e:all processes. Without options, only yours in this terminal|f:full-format listing|l:long format|p:select by process ID|C:select by command name|u:select by effective user|o:choose the columns: pid,ppid,user,ni,stat,%cpu,%mem,rss,etime,time,comm,args|a:without the dash, a u x are options of their own: ps aux shows every process, with its owner, memory and state. ps auxf draws the tree, and --sort=-%mem sorts them'],
    pstree: [pstree, 'display a tree of processes', '[-np] [pid | user]', 'p:show PIDs|n:sort output by PID'],
    readlink: [(io) => { const [o, rest] = io.opts('f', {}); io.need(rest); for (const f of rest) { try { const n = o.f ? null : get(f, false); if (n && n.type !== 'l') { io.code = 1; continue; } io.line(o.f ? absolute(f) : n.to); } catch { io.code = 1; } } }, 'print resolved symbolic links or canonical file names', '[OPTION]... FILE...', 'f:follow every symlink in every component of the name'],
    realpath: [(io) => { io.need(io.args); for (const f of io.args) attempt(io, ifOdd(f), () => { walk(f.replace(/(.)\/+$/, '$1')); io.line(absolute(f)); }); }, 'print the resolved path', 'FILE...'],
    renice: [renice, 'alter priority of running processes', '[-n] priority [-p] pid...', 'n:the new priority, from -20 to 19. Below what it was takes sudo|p:these are process IDs, as without it|u:these are users'],
    rm: [rm, 'remove files or directories', '[OPTION]... [FILE]...', 'r:remove directories and their contents recursively|f:ignore nonexistent files and arguments, never prompt|i:prompt before every removal|v:explain what is being done'],
    rmdir: [rmdir, 'remove empty directories', '[OPTION]... DIRECTORY...', 'v:output a diagnostic for every directory processed'],
    sed: [sed, 'stream editor for filtering and transforming text', "[OPTION]... 'script' [file]...", 'n:suppress automatic printing of pattern space|i:edit files in place: -i.bak keeps a copy|E:use extended regular expressions in the script|e:add the script to the commands to be executed'],
    sh: [bash, 'command interpreter (shell)', '[OPTION]... [-c COMMAND | FILE] [ARGUMENT]...', 'c:run this line instead of a file|n:only check that the file can be read, run nothing|x:print each command before it runs|e:exit when a command fails|u:a variable that was never set is an error'],
    seq: [(io) => { const n = io.args.map(Number), [a, by, b] = n.length === 1 ? [1, 1, n[0]] : n.length === 2 ? [n[0], 1, n[1]] : n; if (!n.length || n.some(Number.isNaN)) throw new Usage(n.length ? `seq: invalid floating point argument: ${curly(io.args[n.findIndex(Number.isNaN)])}\nTry 'seq --help' for more information.\n` : "seq: missing operand\nTry 'seq --help' for more information.\n"); for (let k = 0; k < 1e4 && (by > 0 ? a + k * by <= b : a + k * by >= b) && by; k++) io.line(String(+(a + k * by).toFixed(10))); }, 'print a sequence of numbers', '[FIRST [INCREMENT]] LAST'],
    setsid: [setsid, 'run a program in a new session', '[options] program [arguments]', 'w:wait program to exit, and use the same return'],
    sleep: [async (io) => { io.need(io.args); await nap(io.args.reduce((ms, a) => ms + seconds(io, a), 0)); }, 'delay for a specified amount of time', 'NUMBER[SUFFIX]'],
    sort: [sort, 'sort lines of text files', '[OPTION]... [FILE]...', 'r:reverse the result of comparisons|n:compare according to string numerical value|h:compare human readable numbers (e.g., 2K 1G)|u:output only the first of lines with equal keys|k:sort via a key: the number of the field|t:use this instead of blanks between the fields'],
    stat: [stat, 'display file or file system status', 'FILE...'],
    sudo: [sudo, 'execute a command as another user', '[-u user] command [arg ...]', 'u:run the command as this user instead of root|i:start a shell as root. exit leaves it'],
    systemctl: [systemctl, 'control the systemd system and service manager', 'COMMAND [UNIT...]', ' status:is it running? With its last lines in the journal| start:start it now. stop, restart and reload too, all of them with sudo| enable:start it at every boot from now on. disable takes that back, and with --now it starts or stops too| is-enabled:whether it starts at boot. is-active, whether it runs| cat:show the file that describes it| daemon-reload:read these files again, after you changed one| list-units:all that runs. --type=service, --state=failed| list-unit-files:all there are'],
    tac: [async (io) => { for await (const [, text] of io.texts(io.args)) io.out((text.match(/[^\n]*\n|[^\n]+$/g) || []).reverse().join('')); }, 'concatenate and print files in reverse', '[FILE]...'],
    tail: [headTail, 'output the last part of files', '[OPTION]... [FILE]...', 'n:output the last N lines, instead of the last 10|f:output appended data as the file grows: Ctrl+C stops it|c:output the last N bytes'],
    tar: [tar, 'an archiving utility', '[OPTION]... -f ARCHIVE [FILE]...', 'c:create a new archive|x:extract files from an archive|t:list the contents of an archive|f:use this archive file|v:verbosely list files processed|z:filter the archive through gzip|C:change to this directory first'],
    tee: [async (io) => { const [o, rest] = io.opts('a', { append: 'a' }), text = await io.stdin(); io.out(text); for (const f of rest) attempt(io, f, () => { sink(open(f, o.a)).write(text); }); }, 'read from standard input and write to standard output and files', '[OPTION]... [FILE]...', 'a:append to the given files, do not overwrite'],
    top: [top1, 'display Linux processes', '[-b] [-d seconds] [-n number] [-u user] [-p pids]', 'b:batch mode, for a pipe or a file|d:seconds between two updates|n:stop after so many|u:only those of this user|p:only these PIDs'],
    touch: [touch, 'change file timestamps', '[OPTION]... FILE...', "c:do not create any files|d:use this time instead of now: -d '10 days ago'|r:use this file's time instead of now|t:the same as -d, written [[CC]YY]MMDDhhmm[.ss]"],
    tr: [tr, 'translate or delete characters', '[OPTION]... STRING1 [STRING2]', 'd:delete characters in STRING1, do not translate|s:replace each sequence of a repeated character with a single one'],
    tree: [tree, 'list contents of directories in a tree-like format', '[-adf] [-L level] [directory ...]', 'L:descend only level directories deep|d:list directories only|a:all files are listed, hidden ones too'],
    true: [() => 0, 'do nothing, successfully', ''],
    uname: [uname, 'print system information', '[OPTION]...', 'a:print all information|r:print the kernel release|m:print the machine hardware name|n:print the network node hostname'],
    uniq: [uniq, 'report or omit repeated lines', '[OPTION]... [INPUT [OUTPUT]]', 'c:prefix lines by the number of occurrences|d:only print duplicate lines, one for each group|u:only print unique lines'],
    unzip: [unzip, 'list or extract files in a ZIP archive', '[-lnoq] [-d dir] file[.zip] [FILE...]', 'l:list the files, without extracting|d:where to extract them to|o:overwrite files without asking|n:never overwrite existing files|q:quiet mode'],
    updatedb: [(io) => { if (sh.uid) { io.err("can not open a temporary file for `/var/lib/plocate/plocate.db'"); return 1; } updatedb(); return 0; }, 'update the index locate looks in', ''],
    uptime: [uptime, 'tell how long the system has been running', '[-p] [-s]', 'p:show uptime in pretty format|s:system up since'],
    vmstat: [vmstat, 'report virtual memory statistics', '[delay [count]]'],
    wc: [wc, 'print newline, word, and byte counts for each file', '[OPTION]... [FILE]...', 'l:print the newline counts|w:print the word counts|c:print the byte counts|m:print the character counts'],
    whatis: [whatis, 'display one-line manual page descriptions', 'name...'],
    whereis: [(io, args) => args.forEach((a) => { const hit = lookUp(a); io.line(`${a}:${hit ? ` /usr/bin/${a} /usr/share/man/man1/${a}.1.gz` : ''}`); }), 'locate the binary, source, and manual page files for a command', 'name...'],
    which: [(io, args) => { for (const a of args) { const hit = lookUp(a); if (hit) io.line(hit.path); else { io.fds.err.write(`which: no ${a} in (${sh.vars.get('PATH')})\n`); io.code = 1; } } }, 'shows the full path of commands', 'programname...'],
    who: [(io) => { const d = new Date(guest ? guest.at : BOOT + 41e3); if (guest || !FAR) io.line(`${owner(guest?.uid ?? ME).padEnd(8)} ${(guest ? 'pts/0' : 'tty1').padEnd(12)} ${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}${guest?.from ? ` (${guest.from})` : ''}`); }, 'show who is logged on', ''],
    whoami: [(io) => io.line(owner(sh.uid)), 'print effective user name', ''],
    xargs: [xargs, 'build and execute command lines from standard input', '[OPTION]... COMMAND [INITIAL-ARGS]...', '0:items end with a null, not with a blank|n:use at most this many arguments per command line|I:replace this in the command with what is read'],
    yes: [async (io) => { const l = `${io.args.join(' ') || 'y'}\n`.repeat(100); for (;;) { io.out(l); await breathe(); } }, 'output a string repeatedly until killed', '[STRING]...'],
    zcat: [gzip, 'print compressed files', 'FILE...'],
    zip: [zip, 'package and compress files', '[-r] archive.zip FILE...', 'r:travel the directory structure recursively'],
  };
  // nano's keys work in mste, so that opens too
  PROGRAMS.nano = [...PROGRAMS.mste, '', true];
  PROGRAMS.firefox = [async (io) => { // there to be found, stopped and killed
    const p = inner(task), had = [...procs.values()].some((q) => q !== p && comm(q) === 'firefox');
    io.fds.err.write(had ? 'firefox: it is running already, only without a window you could see\n' : 'firefox: it runs, only without a window you could see\n');
    if (!had) for (Object.assign(p, { share: 0.02, many: true }); ;) await nap(36e5);
  }, 'a web browser', '[URL]', '', true];
  // what else a real computer may have. The parts put in front of this what they know better
  const LATE = new Set('service dnf rpm zypper yay paru flatpak snap sftp pip npm crontab mount umount passwd su adduser useradd usermod visudo locale tldr info watch reboot shutdown poweroff getopts mapfile readarray shopt times ulimit complete bind dirs pushd popd screen'.split(' '));
  const HINTS = [(name) => (/^(dnf|rpm|zypper|yay|paru|flatpak|snap)$/.test(name) ? `${name}: not on this machine. It has apt and pacman\n` : LATE.has(name) && `${name}: not in this practice shell\n`)], hint = (name, args) => HINTS.map((h) => h(name, args)).find(Boolean);
  function manual(name, page) {
    const p = PROGRAMS[name], how = p ? p[2] : '', opts = (p?.[3] || '').split('|').filter(Boolean).map((l) => { const at = l.indexOf(':'); return [l[0] === ' ' ? l.slice(1, at) : `-${l.slice(0, at)}`, l.slice(at + 1)]; }), w = Math.max(6, ...opts.map(([k]) => k.length + 2));
    if (!p) return `${name} is a builtin of the shell${page ? '. In a real one, help says more about it' : ''}\n`;
    const list = opts.map(([k, v]) => `       ${k.padEnd(w)} ${v}\n`).join('');
    return page ? `${`${name.toUpperCase()}(1)`.padEnd(20)}User Commands\n\nNAME\n       ${name} - ${p[1]}\n\nSYNOPSIS\n       ${name} ${how}\n${list ? `\nOPTIONS (the ones this practice shell knows)\n${list}` : ''}` : `Usage: ${name} ${how}\n${p[1][0].toUpperCase()}${p[1].slice(1)}.\n${list ? `\n${list}` : ''}`;
  }
  // every page of the manual that is there: its name, its section and what it says the thing is
  function pages() {
    const all = Object.entries(PROGRAMS).filter(([n, p]) => !p[4] && lookUp(n)).map(([n, p]) => [n, 1, p[1]]);
    for (const s of [1, 5]) for (const { gz } of seen(`/usr/share/man/man${s}`)?.kids?.values() || []) { const [, n, what] = gz?.data.match(/^NAME\n +(\S+) - (.*)/m) || []; if (n && (s > 1 || !PROGRAMS[n])) all.push([n, s, what]); }
    return all.sort(([a, s], [b, t]) => (a < b ? -1 : a > b ? 1 : s - t));
  }
  const briefly = ([n, s, what]) => `${`${n} (${s})`.padEnd(20)} - ${what}`;
  function apropos(io) {
    const [o, words] = io.opts('aer', { and: 'a', exact: 'e', regex: 'r' });
    if (!words.length) { io.fds.err.write('apropos what?\n'); return 1; }
    const all = pages(), like = words.map((w) => { const re = says(io, () => pattern(o.e ? `(^|[^[:alnum:]_])${w}([^[:alnum:]_]|$)` : w, true, 'i')); return ([n, , what]) => re.test(n) || re.test(what); });
    const hits = all.filter((p) => like[o.a ? 'every' : 'some']((fits) => fits(p))), lone = words.filter((w, i) => !all.some(like[i]));
    hits.forEach((p) => io.line(briefly(p)));
    lone.forEach((w) => io.fds.err.write(`${w}: nothing appropriate.\n`));
    if (!hits.length && lone.some((w) => / /.test(w))) io.fds.err.write('(no description has these words side by side. Without the quotes it looks for each of them)\n');
    return hits.length ? 0 : 16;
  }
  function whatis(io) {
    const [, names] = io.opts('', {}), all = pages(), ask = [...new Set(names)], lone = ask.filter((a) => !all.some(([n]) => n === a));
    if (!names.length) { io.fds.err.write('whatis what?\n'); return 1; }
    for (const a of ask) all.filter(([n]) => n === a).forEach((p) => io.line(briefly(p)));
    lone.forEach((a) => io.fds.err.write(`${a}: nothing appropriate.\n`));
    return lone.length < ask.length ? 0 : 16;
  }
  // each is a file in /usr/bin, as in a real one: take away its x and it won't run
  const program = (name, size) => { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 99991; return node('-', { data: ELF, prog: name, size: size || (name === 'ls' ? 142312 : 30000 + h) }, { ...root, mode: name === 'sudo' ? 0o4755 : 0o755 }); };
  Object.keys(PROGRAMS).sort().forEach((name) => disk.kids.get('usr').kids.get('bin').kids.set(name, program(name)));

  // chapters 09 and 08 are in files of their own. They get what they need of all this, and may add to it
  const parts = (window.practiceShell.parts || []).map((part) => part({
    get host() { return host; }, get sh() { return sh; }, get task() { return task; }, pid: () => inner(task).pid,
    at: (path) => { try { return get(path); } catch (e) { if (!(e instanceof Fail)) throw e; return null; } }, absolute, real: (path) => { try { return walk(path).node && absolute(path); } catch { return null; } }, save: (name, more) => { const w = walk(name); return put(w.dir, w.name, fresh('-', more, 0o666)); },
    clock, born, DAY, BOOT, HOST, KERNEL, MACHINE, RAM, SWAP, node, file, link, root, ELF, disk, seen, PROGRAMS, HINTS, program, manual, owner, idOf, procs, comm, doing, weigh, spent, ram, memory, loads, since1, ours, send, signal, SIGNALS, kin, tick, away, nap, typed, isFront, stopJob, lookUp, logged, Usage, Fail, Killed, More, p2, MONTHS, WEEK,
    main, get, walk, put, fresh, can, sizeOf, sink, open, homeOf, inner, native, units, DAEMONS, asTop, later, quoted: q, curly, serve, newPid: () => ++pids,
  }));
  updatedb();
  if (FAR) blank();
  wake();

  /* ------------------------------------------------------------------
     Typing a line
     ------------------------------------------------------------------ */
  // !! is the last line again, !12 the twelfth, !ssh the last that starts so, !$ the last word
  function recall(text) {
    let out = '', used = false, single1 = false, double1 = false;
    for (let i = 0; i < text.length; i++) {
      // a comment stays as it is, so the first line of a script (#!/usr/bin/env bash) can be pasted
      if (text[i] === '#' && !single1 && !double1 && (!i || /[\s;&()|<>]/.test(text[i - 1]))) { const rest = text.slice(i).match(/^.*/)[0]; out += rest; i += rest.length - 1; continue; }
      const m = !single1 && text[i] === '!' && !(text[i - 1] === '[' && text.includes(']', i)) && !/\$\{?$/.test(text.slice(0, i)) && text.slice(i).match(/^!(!|\$|-?\d+|[\w./-]+)/);
      if (text[i] === "'" && !double1) single1 = !single1; else if (text[i] === '"' && !single1) double1 = !double1;
      if (text[i] === '\\' && !single1) { out += text.slice(i, i + 2); i++; continue; }
      if (!m) { out += text[i]; continue; }
      const last = history[history.length - 1], k = m[1], hit = k === '!' ? last : k === '$' ? last?.split(/\s+/).pop() : /^-?\d+$/.test(k) ? history[k > 0 ? k - 1 : history.length + +k] : [...history].reverse().find((h) => h.startsWith(k));
      if (hit == null) throw new Wrong(`${m[0]}: event not found`);
      out += hit;
      used = true;
      i += m[0].length - 1;
    }
    return [out, used];
  }
  let working = false; // whether a line is running
  async function run(text, again) { // again: with more lines since it said More
    task = top;
    dress(OURS);
    since = performance.now();
    if (!again) { let used; try { [text, used] = recall(text); } catch (e) { wrong.write(`bash: ${e.message}\n`); return sh.code = 1; } if (used) wrong.write(`${text}\n`); }
    const { read } = sh, all = read + text.split('\n').length;
    if (!text.trim()) { sh.read = all; tell({ err: wrong }); return sh.code; }
    let list;
    try { list = parse(text, read + 1); } catch (e) {
      if (e instanceof More) throw e;
      if (!(e instanceof Wrong)) throw e;
      sh.read = all;
      keep(text);
      (e.says || [e.message]).forEach((s) => wrong.write(`bash: ${s}\n`));
      return sh.code = e instanceof Bad ? 1 : 2;
    }
    keep(flat(text));
    Object.assign(sh, { typed: text, read: all, from: 0, count: 0, loops: 0, calls: [], locals: [], deep: 0, name: '', sourced: false });
    tick();
    Object.assign(top, { hit: null, idle: false });
    working = true;
    try {
      await runList(list, { in: keys, out: screen, err: wrong });
      if (top.hit) throw top.hit;
    } catch (e) {
      if (e instanceof Leave || (e instanceof Killed && e.sig !== 'INT')) {
        const was = sh.stack.pop(), code = e.exit;
        sh.jobs.filter(isStopped).forEach((j) => hitAll(j, 'HUP'));
        if (was) { const { exported: out, bye, ...rest } = was; Object.assign(sh, rest); while (inner(top) !== sh.me) gone(top.frames.pop()); exported.clear(); out.forEach((n) => exported.add(n)); screen.write(e.says ? bye : ''); sh.code = code; } else if (guest) { screen.write(e.says ? 'logout\n' : ''); await leaves(code); } else { screen.write(e.says ? 'exit\n' : ''); host.exit?.(); await begin(); }
      } else if (e instanceof Killed) sh.code = 130; else if (e instanceof Drop) sh.code = 1; else if (!(e instanceof Jump || e instanceof Return)) throw e;
    } finally { tick(); working = false; Object.assign(top, { hit: null, idle: true }); }
    tell({ err: wrong });
    return sh.code;
  }
  const keep = (line) => { if (history[history.length - 1] !== line) history.push(line); };
  // the shell you are in waits while you are in another one: sudo -i, or bash typed in bash
  const nested = (bye) => { const { stack, ...now } = sh; stack.push({ ...now, vars: new Map(sh.vars), exported: new Set(exported), bye }); };
  const place = () => { const home = sh.vars.get('HOME'); return sh.cwd === home ? '~' : sh.cwd.startsWith(`${home}/`) ? `~${sh.cwd.slice(home.length)}` : sh.cwd; };
  const prompt = () => (sh.vars.get('PS1') || '').replace(/\\([uhHwW$nt\\]|\[|\]|e|033)/g, (all, c) => ({ u: owner(sh.uid), h: HOST, H: HOST, w: place(), W: place() === '~' ? '~' : base(sh.cwd), $: sh.uid ? '$' : '#', n: '\n', t: '', '\\': '\\', '[': '', ']': '', e: '\x1b', '033': '\x1b' })[c]);

  /* Tab: what the word at the end of the line could go on as: { from, list } */
  function complete(line) {
    const [, head, w] = line.match(/^([\s\S]*?)((?:[^\s\\'"|;&<>()=]|\\.)*)$/), cmd = !head.trim() || /(^|[|;&(]|\bsudo)\s*$/.test(head), plain = w.replace(/\\(.)/g, '$1');
    if (/^\$\w*$/.test(plain)) return { from: head.length, list: [...sh.vars.keys()].filter((k) => k.startsWith(plain.slice(1))).sort().map((k) => `$${k} `) };
    if (cmd && !plain.includes('/')) { const l = new Set([...alias.keys(), ...Object.keys(BUILTINS).filter((n) => /^\w/.test(n)), ...sh.funcs.keys()]); (sh.vars.get('PATH') || '').split(':').forEach((d) => { try { get(d).kids.forEach((n, k) => { if (n.type === '-' && n.mode & 0o111) l.add(k); }); } catch { /* not there */ } }); return { from: head.length, list: [...l].filter((n) => n.startsWith(plain)).sort().map((n) => `${n} `) }; }
    const at = plain.lastIndexOf('/') + 1, where = plain.slice(0, at), start1 = plain.slice(at), only = /(^|[|;&(]\s*)(cd|rmdir)\s+$/.test(head);
    let kids = [];
    try { kids = inside(get(tilde(where) || '.')); } catch { /* nothing */ }
    const odd = (s) => s.replace(/[\s\\'"|;&<>()$*?[\]#~!]/g, '\\$&'), dirs = (n, k) => { try { return get(joined(tilde(where) || '.', k)).type === 'd'; } catch { return false; } };
    return { from: head.length, list: kids.filter(([k, n]) => k.startsWith(start1) && (start1[0] === '.' || k[0] !== '.') && (!only || dirs(n, k))).map(([k, n]) => (where[0] === '~' ? where : odd(where)) + odd(k) + (dirs(n, k) ? '/' : ' ')) };
  }

  const ahead = () => main.jobs.find((j) => j.front);
  return {
    ...Object.assign({}, ...parts),
    run, log, history, complete: asTop(complete), prompt: asTop(prompt), disk, More,
    get cwd() { return main.cwd; }, get code() { return main.code; }, get uid() { return main.uid; },
    get vars() { return main.vars; }, alias: OURS[2], HOME,
    streams: { out: screen, err: wrong }, become(uid) { main.uid = uid; main.vars.set('USER', owner(uid)); main.vars.set('LOGNAME', owner(uid)); main.vars.set('HOME', homeOf(owner(uid))); }, // for the check
    look: asTop((path) => { const was = sh.uid; sh.uid = 0; try { return walk(path, false).node || null; } catch { return null; } finally { sh.uid = was; } }), // as root, for the exercises
    procs, comm, doing, get jobs() { return main.jobs; }, made, login, serve, hangUp: asTop(hangUp), get here() { return !!guest; },
    stop() { const job = ahead(), { far } = (job && inner(job.task)) || {}; if (far) far.stop(); else if (job) { job.did.push('INT'); hitAll(job, 'INT'); } else if (working) { top.hit = new Killed(main.me, 'INT'); later(() => { if (top.hit) top.no?.(top.hit); }); } }, // Ctrl+C
    pause() { const job = ahead(), { far } = (job && inner(job.task)) || {}; if (far) return far.pause(); if (job) { job.did.push('TSTP'); hitAll(job, 'TSTP'); } return isStopped(job); }, // Ctrl+Z, and whether that stopped something
    rest(on) { parts.forEach((p) => p?.rest?.(on)); if (!on) { resting?.go(); resting = null; } else if (!resting) { let go; resting = Object.assign(new Promise((yes) => { go = yes; }), { go }); } }, // while the page is away nothing keeps the processor busy
    end() { parts.forEach((p) => p?.end?.()); host = {}; tasks.forEach((t) => [...t.frames].forEach((p) => die(p, 'KILL'))); }, // for good
    ready: begin(),
  };
};
