// node tools/site/practice-users.mjs [words]           only the sessions with these words in them
// node tools/site/practice-users.mjs --from file       the sessions in that file instead
//
// demos/practice-users.js pretends to be useradd, passwd, su, sudo and the others. This types the sessions in
// practice-users.txt into it and into the real ones, which have the same /etc to start with, and compares the screens, what is
// in /etc after them, whose the home directories are, and what went to the log. = starts a session, and one with #root
// in its title is root's. A step is a line, or ^C or ^D for that key.
//
// The real tools run in a sandbox: a user namespace of its own, whose root is nobody special outside of it, a root folder in
// memory with /usr read-only, and copies of passwd, su, sudo and so on that may become that root. The computer's own users
// can't be reached from there. It needs Linux with shadow, util-linux and sudo, python for the log, and subordinate user ids
// (/etc/subuid).

import { mkdtempSync, writeFileSync, readFileSync, readdirSync, lstatSync, existsSync, rmSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

process.env.TZ = 'UTC';
globalThis.window = globalThis;
let heard = null; // what goes to the log here: a list for the shell that is being made
const ears = (core) => { const { logged } = core, mine = heard; core.logged = (who, pid, text, how = {}) => { mine?.push(`${how.pri ?? 6} ${who}: ${text}`); return logged(who, pid, text, how); }; };
await import('../../demos/practice-shell.js');
practiceShell.parts = [ears];
for (const part of ['text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

const only = process.argv.slice(2), from = readFileSync(only[0] === '--from' ? only.splice(0, 2)[1] : new URL('practice-users.txt', import.meta.url), 'utf8');
const sessions = from.split(/^= ?/m).slice(1).map((s) => { const [name, ...steps] = s.replace(/\n+$/, '').split('\n'); return { name, steps }; }).filter((s) => !only.length || only.some((w) => `${s.name}\n${s.steps.join('\n')}`.includes(w)));
const sleep = (ms) => new Promise((go) => { setTimeout(go, ms); }), ETC = ['passwd', 'shadow', 'group', 'gshadow', 'default/useradd', 'sudoers', 'shells'];

/* ---------- the practice disk as a tar archive ---------- */
const octal = (n, w) => `${Math.floor(n).toString(8).padStart(w - 1, '0')}\0`;
function header(name, n, size) {
  const h = Buffer.alloc(512), put = (s, at) => h.write(s, at, 'utf8');
  put(name, 0); put(octal(n.mode, 8), 100); put(octal(n.uid, 8), 108); put(octal(n.gid, 8), 116); put(octal(size, 12), 124); put(octal(n.at / 1000, 12), 136); put('        ', 148);
  put(n.type === 'd' ? '5' : n.type === 'l' ? '2' : '0', 156); if (n.type === 'l') put(n.to, 157); put('ustar\x0000', 257);
  put(`${h.reduce((s, b) => s + b, 0).toString(8).padStart(6, '0')}\0 `, 148);
  return h;
}
const parts = [], work = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'users-'));
(function pack(n, path) {
  if (/^(usr|dev|proc|sys)(\/|$)/.test(path) || n.type === 'c') return;
  if (path) { const data = Buffer.from(n.data || ''); parts.push(header(path + (n.type === 'd' ? '/' : ''), n, n.type === '-' ? data.length : 0)); if (n.type === '-') parts.push(data, Buffer.alloc((512 - (data.length % 512)) % 512)); }
  if (n.type === 'd') n.kids.forEach((k, name) => pack(k, path ? `${path}/${name}` : name));
})(practiceShell({}).disk, '');
writeFileSync(join(work, 'disk.tar'), Buffer.concat([...parts, Buffer.alloc(1024)]));
process.once('exit', () => rmSync(work, { recursive: true, force: true }));

/* ---------- the real side ---------- */
writeFileSync(join(work, 'log.py'), `import os, re, socket
s = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM); s.bind('/dev/log'); os.chmod('/dev/log', 0o666)
f = open('/.own/log', 'a', buffering=1)
while True:
    m = s.recv(8192).decode('utf8', 'replace'); r = re.match(r'<(\\d+)>\\S+ +\\d+ [\\d:]+ (.*?)(?:\\[\\d+\\])?: (.*)', m, re.S)
    f.write(f"{int(r[1]) & 7} {r[2]}: {r[3]}\\n" if r else m + '\\n')
`);
writeFileSync(join(work, 'rc'), "PS1='\\$ '\n");
writeFileSync(join(work, 'box.sh'), `set -u
[ "$(id -u)" = 0 ] && ! grep -q '^ *0 *0 *4294967295' /proc/self/uid_map || exit 9 # never as the computer's real root
mount -t tmpfs -o mode=755 tmpfs "$2" && cd "$2" || exit 9 # $1 who types, $2 a folder of its own, $3 where the files for this are
tar xpf "$3/disk.tar" --same-owner --numeric-owner && mkdir -p usr dev/pts proc sys run/sudo .own/lib var/spool || exit 9
[ -e var/spool/mail ] || ln -s ../mail var/spool/mail
mount --bind /usr usr && mount -o remount,ro,bind usr || exit 9
for t in passwd su newgrp chsh chfn gpasswd chage sudo unix_chkpwd; do cp /usr/bin/$t .own/$t && chown 0:0 .own/$t && chmod 4755 .own/$t && mount --bind .own/$t usr/bin/$t || exit 9; done
cp -r /usr/lib/sudo/. .own/lib && chown -R 0:0 .own/lib && mount --bind .own/lib usr/lib/sudo || exit 9 # sudo wants its own to belong to root
mount -t proc proc proc; mount -t devpts devpts dev/pts -o newinstance,ptmxmode=0666,mode=620; ln -s pts/ptmx dev/ptmx
for d in null zero urandom random tty full; do : > dev/$d; mount --bind /dev/$d dev/$d; done
for i in 0 1 2; do ln -s /proc/self/fd/$i dev/$([ $i = 0 ] && echo stdin || { [ $i = 1 ] && echo stdout || echo stderr; }); done; ln -s /proc/self/fd dev/fd
hostname practice
cp -r /etc/pam.d etc/; cp -r /etc/security etc/
sed -i '/pam_limits\\|pam_systemd\\|pam_loginuid\\|pam_keyinit/d; s/pam_faillock.so.*/pam_permit.so/; s/pam_unix.so/& nodelay/' etc/pam.d/*
printf 'FAIL_DELAY 0\\n' >> etc/login.defs; [ -e etc/environment ] || : > etc/environment
cp "$3/log.py" "$3/rc" .own/; : > .own/log; chmod 666 .own/log
chroot . /usr/bin/python3 -I /.own/log.py < /dev/null > /dev/null 2>&1 &
for ((i = 0; i < 60; i++)); do [ -S dev/log ] && break; sleep 0.03; done
if [ "$1" = root ]; then id=0:0 groups=0 home=/root; else id=1000:1000 groups=1000,998,1001 home=/home/mark; fi
chroot --userspec=$id --groups=$groups . /usr/bin/env -i -C $home HOME=$home USER=$1 LOGNAME=$1 SHELL=/bin/bash PATH=/usr/local/bin:/usr/bin:/bin LANG=C.UTF-8 TERM=dumb HISTFILE=/dev/null TZ=UTC \\
  /usr/bin/script -qfec "stty cols 900 rows 40; exec bash --noprofile --rcfile /.own/rc -i" /dev/null
`);
const NANO = existsSync('/usr/bin/vi') || existsSync('/usr/bin/nano') && readFileSync('/usr/lib/sudo/sudoers.so').includes('/usr/bin/nano\0'); // the editor that sudo takes when none was asked for
let box = 0;
async function real({ name, steps }) {
  const own = mkdtempSync(join(work, `${box++}-`)), who = /#root/.test(name) ? 'root' : 'mark';
  const p = spawn('unshare', ['-r', '--map-auto', '--mount', '--pid', '--fork', '--kill-child', '--uts', '--ipc', '--net', 'bash', '--norc', join(work, 'box.sh'), who, own, work], { env: { PATH: '/usr/bin:/bin', HOME: '/' }, detached: true });
  const kill = () => { try { process.kill(-p.pid, 'SIGKILL'); } catch { /* it's gone */ } };
  process.once('exit', kill);
  let out = '', last = Date.now(), gone = false;
  const hear = (b) => { out += b; last = Date.now(); };
  p.stdout.on('data', hear); p.stderr.on('data', hear); p.on('exit', () => { gone = true; });
  // the next step waits until something asks for it, or nothing has come for a long time
  const quiet = async (long = 5000) => { const since = Date.now(); while (!gone) { const still = Date.now() - last; if (still > 70 && /(^|\n|\r)[^\n]*([$#>?:\]] ?|\] )$/.test(out)) return; if (still > 2500 && Date.now() - since > long) return; await sleep(10); } };
  await quiet(15000);
  for (const s of steps) { p.stdin.write(/^\^[A-Z]$/.test(s) ? String.fromCharCode(s.charCodeAt(1) - 64) : `${s}\n`); last = Date.now(); await sleep(15); await quiet(); }
  let kids = '';
  try { kids = readFileSync(`/proc/${p.pid}/task/${p.pid}/children`, 'utf8').trim().split(' ')[0]; } catch { /* gone */ }
  const root = `/proc/${kids}/root${own}`, inside = (id) => (id === process.getuid() ? 0 : id - 1e5 + 1), files = {}, had = (f) => { try { return readFileSync(`${root}/${f}`, 'utf8'); } catch { return null; } };
  for (const f of ETC.flatMap((f) => [f, `${f}-`])) { try { const s = lstatSync(`${root}/etc/${f}`); files[f] = `${(s.mode & 0o7777).toString(8)} ${inside(s.uid)} ${inside(s.gid)}\n${readFileSync(`${root}/etc/${f}`, 'utf8')}`; } catch { files[f] = null; } }
  let homes = [];
  try { homes = readdirSync(`${root}/home`).map((h) => { const s = lstatSync(`${root}/home/${h}`); return `${(s.mode & 0o7777).toString(8)} ${inside(s.uid)} ${inside(s.gid)} ${h}`; }).sort(); } catch { /* there is none */ }
  const log = had('.own/log') || '';
  kill();
  process.off('exit', kill);
  await new Promise((go) => { if (gone) go(); else p.on('exit', go); });
  return { screen: out.replace(/\r/g, '').replace(/\x1b\[\?2004[hl]/g, ''), files, homes, log };
}

/* ---------- this side ---------- */
async function here({ name, steps }) {
  let out = '', busy = false, waiting = null, have = '';
  const mine = heard = [], tty = (s) => { out += s.replace(/\x1b\[[\d;]*[mK]/g, ''); }, ahead = [];
  const sh = practiceShell({ tty, read: ({ hidden, until }) => new Promise((go) => { waiting = Object.assign(go, { hidden }); until.then(() => { if (waiting === go) { waiting = null; if (hidden) tty('\n'); } }); }), width: () => 900, exit: () => tty('') });
  heard = null;
  await sh.ready;
  const root = /#root/.test(name);
  await sh.run('unalias -a; PATH=/usr/local/bin:/usr/bin:/bin; unset EDITOR LESS; export LANG=C.UTF-8 TERM=dumb TZ=UTC HISTFILE=/dev/null');
  if (!NANO) sh.disk.kids.get('usr').kids.get('bin').kids.delete('nano');
  sh.vars.set('PS1', '\\$ ');
  if (root) sh.become(0);
  if (root) await sh.run('cd');
  sh.log.length = sh.history.length = mine.length = 0;
  out = sh.prompt();
  async function go() {
    busy = true;
    while (ahead.length) {
      const l = ahead.shift(), more = !!have;
      have = more ? `${have}\n${l}` : l;
      try { await sh.run(have, more); have = ''; } catch (e) { if (!(e instanceof sh.More)) { tty(`CRASH ${e.stack}\n`); have = ''; } }
      tty(have ? '> ' : sh.prompt());
    }
    busy = false;
  }
  for (const s of steps) {
    for (let i = 0; busy && !waiting && i < 1500; i++) await sleep(4);
    if (/^\^[A-Z]$/.test(s)) {
      if (s === '^C') { tty(!busy ? `^C\n${sh.prompt()}` : waiting?.hidden ? '' : '^C\n'); have = ''; if (busy) sh.stop(); } else if (waiting) { const w = waiting; waiting = null; w(null); }
    } else if (waiting) { const w = waiting; waiting = null; if (!w.hidden) tty(`${s}\n`); w(s); } else { tty(`${s}\n`); ahead.push(s); if (!busy) go(); }
    await sleep(s === '^C' ? 50 : 2);
  }
  for (let i = 0; busy && !waiting && i < 1500; i++) await sleep(4);
  await sleep(20);
  const files = {}, at = (path) => path.split('/').reduce((n, x) => n?.kids?.get(x), sh.disk), mode = (n) => `${n.mode.toString(8)} ${n.uid} ${n.gid}`;
  for (const f of ETC.flatMap((f) => [f, `${f}-`])) { const n = at(`etc/${f}`); files[f] = n ? `${mode(n)}\n${n.data}` : null; }
  const homes = [...at('home')?.kids || []].map(([h, n]) => `${mode(n)} ${h}`).sort();
  sh.end();
  return { screen: out, files, homes, log: `${mine.join('\n')}\n` };
}

/* ---------- the comparison ---------- */
const p2 = (n) => String(n).padStart(2, '0'), stamps = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((m) => { const d = new Date(Date.now() + m * 6e4); return `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}`; });
const same = (s) => s.replace(/\x07/g, '').replace(/\$6\$[\w./]*\$[\w./]{86}/g, '$6$…').replace(/editor path = \S+\)/g, 'editor path = …)').replace(/\^C\n?(?=visudo exiting)/g, '^C').replace(/(session left in \/tmp\/\S*?)\w{8}(?=(\.\w+)?$)/gm, '$1…').replace(new RegExp(`(${stamps.join('|')})(:\\d\\d(\\.\\d+)?)?`, 'g'), 'NOW').replace(/^((?:[\w-]+|I have no name!)@practice:[^\n]*?|-?(ba)?sh-5\.\d+)([$#]) /gm, '$3 ').replace(/\bpts\/\d+/g, 'pts/N').replace(/(by process|\w+\[)\s*\d+/g, '$1 N').replace(/[ \t]+$/gm, '').replace(/\n*(\n[$#])?$/, '').replace(/\n{3,}/g, '\n\n');
// who sits at the terminal is asked for in another way there, and PAM has some lines more: of a helper, and of a file for all that have none of their own
const quiet = (s) => same(s).replace(/ by \w*\(uid=/g, ' by (uid=').replace(/logname=\w*/g, 'logname=').replace(/^\d (unix_chkpwd: |\w+: pam_warn\().*\n/gm, '').replace(/\n\s*(?=\n)/g, '');
const diff = (a, b) => { const x = a.split('\n'), y = b.split('\n'), out = []; let i = 0, j = 0; while (i < x.length || j < y.length) { if (x[i] === y[j]) { out.push(`  ${x[i]}`); i++; j++; continue; } let k = 1; for (; k < 40; k++) if (x[i + k] === y[j] || x[i] === y[j + k]) break; if (x[i + k] === y[j] && i < x.length && j < y.length) { while (k--) out.push(`- ${x[i++]}`); } else if (x[i] === y[j + k] && i < x.length) { while (k--) out.push(`+ ${y[j++]}`); } else { if (i < x.length) out.push(`- ${x[i++]}`); if (j < y.length) out.push(`+ ${y[j++]}`); } } const keep = out.map((l, n) => out.slice(Math.max(0, n - 3), n + 2).some((z) => z[0] !== ' ')); return out.filter((_, n) => keep[n]).join('\n'); };
let bad = 0, next = 0;
await Promise.all([1, 2, 3, 4, 5, 6].map(async () => {
  while (next < sessions.length) {
    const s = sessions[next++], [a, b] = await Promise.all([real(s), here(s)]), says = [];
    if (same(a.screen) !== same(b.screen)) says.push(`--- screen: - really, + here\n${diff(same(a.screen), same(b.screen))}`);
    for (const f of Object.keys(a.files)) if (same(a.files[f] ?? '(none)') !== same(b.files[f] ?? '(none)')) says.push(`--- /etc/${f}\n${diff(same(a.files[f] ?? '(none)'), same(b.files[f] ?? '(none)'))}`);
    if (a.homes.join('\n') !== b.homes.join('\n')) says.push(`--- /home\n${diff(a.homes.join('\n'), b.homes.join('\n'))}`);
    if (quiet(a.log) !== quiet(b.log)) says.push(`--- the log\n${diff(quiet(a.log), quiet(b.log))}`);
    if (says.length) { bad++; console.log(`\n=== ${s.name}\n${says.join('\n')}`); }
  }
}));
console.log(`\n${sessions.length} sessions, ${bad ? `${bad} different` : 'all the same'}`);
process.exit(bad ? 1 : 0);
