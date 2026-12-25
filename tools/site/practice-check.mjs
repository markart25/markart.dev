// node tools/site/practice-check.mjs [words]           only the cases with these words in them
// node tools/site/practice-check.mjs --from file       the cases in that file instead
//
// demos/practice-shell.js pretends to be bash and GNU's tools. This types the
// cases in practice-cases.txt into it and into the real ones, each in a fresh
// copy of the same filesystem, and compares what they print and which files
// are left. An empty line ends a case, and a line with only a dot in it stands
// for an empty line. "#any order" compares the lines sorted: a real disk lists
// a directory in an order of its own.
//
// The real side runs in a sandbox: namespaces of its own, a root folder that
// holds nothing but that copy, and /usr read-only. It needs Linux with bash,
// GNU's tools, tree and file, and subordinate user ids (/etc/subuid).
// On a nearly full disk a big file can take 4 KB more, and ls -s and du say so.

import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

process.env.TZ = 'Europe/London';
globalThis.window = globalThis;
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

const only = process.argv.slice(2), from = readFileSync(only[0] === '--from' ? only.splice(0, 2)[1] : new URL('practice-cases.txt', import.meta.url), 'utf8'), cases = from.trim().split(/\n\s*\n/).map((c) => c.trim().replace(/^\.$/gm, '')).filter((c) => only.every((w) => c.includes(w)));
const now = Date.now();

/* ---------- its filesystem as a tar archive ---------- */
const raw = (s) => (/[\udc80-\udcff]/u.test(s) ? Buffer.concat([...s].map((c) => (/^[\udc80-\udcff]$/.test(c) ? Buffer.from([c.charCodeAt(0) & 255]) : Buffer.from(c)))) : Buffer.from(s)); // a byte that belongs to no character is half a surrogate pair in there
const octal = (n, w) => `${Math.floor(n).toString(8).padStart(w - 1, '0')}\0`;
function header(name, n, size) {
  const h = Buffer.alloc(512), put = (s, at) => h.write(s, at, 'utf8');
  put(name, 0); put(octal(n.mode, 8), 100); put(octal(n.uid, 8), 108); put(octal(n.gid, 8), 116); put(octal(size, 12), 124); put(octal(n.at / 1000, 12), 136); put('        ', 148);
  put(n.type === 'd' ? '5' : n.type === 'l' ? '2' : '0', 156); if (n.type === 'l') put(n.to, 157); put('ustar\x0000', 257);
  put(`${h.reduce((s, b) => s + b, 0).toString(8).padStart(6, '0')}\0 `, 148);
  return h;
}
const { disk } = practiceShell({ now: () => now }), parts = [], big = [];
(function pack(n, path) {
  if (/^(usr|dev|proc|sys)(\/|$)/.test(path) || n.type === 'c') return;
  if (path) { const data = raw(n.data || ''); if (n.type === '-' && n.size > data.length) big.push([path, n.size, n.at]); parts.push(header(path + (n.type === 'd' ? '/' : ''), n, n.type === '-' ? data.length : 0)); if (n.type === '-') parts.push(data, Buffer.alloc((512 - (data.length % 512)) % 512)); }
  if (n.type === 'd') n.kids.forEach((k, name) => pack(k, path ? `${path}/${name}` : name));
})(disk, '');
const work = mkdtempSync(join(process.env.TMPDIR || '/var/tmp', 'practice-')); // on a disk: in memory a directory isn't 4096 bytes
writeFileSync(join(work, 'disk.tar'), Buffer.concat([...parts, Buffer.alloc(1024)]));
// tar sets a directory's time before it fills it, and growing a file changes its own
writeFileSync(join(work, 'big'), big.map(([p, size, at]) => `fallocate -l ${size} '${p}'; touch -h -d @${at / 1000} '${p}'`).join('\n') + '\n');

/* ---------- the real side ---------- */
// a line that starts with #root runs the case as root
const LIST = "cd /; find home etc var tmp root -printf '%y %m %U %G %p' \\( -type l -printf ' -> %l' -o -type f -printf ' %s' -o -true \\) -printf '\\n' 2>/dev/null | sort";
cases.forEach((c, i) => { mkdirSync(join(work, String(i))); writeFileSync(join(work, `${i}/in`), `${c}\n`); });
writeFileSync(join(work, 'all.sh'), `
set -u; cd '${work}' || exit 1
one() {
  i=$1; r=$i/root; mkdir -p $r/usr $r/dev $r/proc $r/sys
  tar xpf disk.tar --same-owner --numeric-owner -C $r; (cd $r && . ${work}/big)
  touch $r/dev/null; mount --bind /dev/null $r/dev/null && mount --bind /usr $r/usr && mount -o remount,ro,bind $r/usr || exit 1
  id=1000; groups=1000,998,1001; home=/home/mark; who=mark
  if grep -q '^#root' $i/in; then id=0; groups=0; home=/root; who=root; fi
  env -i HOME=$home USER=$who LOGNAME=$who SHELL=/bin/bash PATH=/usr/local/bin:/usr/bin:/bin HISTFILE=/dev/null LANG=en_US.UTF-8 LC_TIME=C TZ=Europe/London TERM=dumb PS1= PS2= COLUMNS=80 \\
    timeout 10 chroot --userspec=$id:$id --groups=$groups $r /usr/bin/env -C /home/mark /usr/bin/bash --noprofile --norc --noediting -i < $i/in > $i/out 2> $i/err
  chroot $r /usr/bin/bash -c ${JSON.stringify(LIST).replace(/\$/g, '\\$')} > $i/files
  umount $r/usr && umount $r/dev/null && rm -r --one-file-system "$r" # never while something is mounted in it
}
for ((n = 0; n < ${cases.length}; n++)); do one $n; done
`);
const ran = spawnSync('unshare', ['-r', '--map-auto', '--mount', '--fork', '--kill-child', 'bash', join(work, 'all.sh')], { encoding: 'utf8', timeout: 900e3, maxBuffer: 1e8 });
if (ran.status) console.log('the sandbox:', ran.status, ran.stderr.slice(0, 2000));

/* ---------- this side, and the comparison ---------- */
const files = (d) => {
  const out = [];
  (function go(n, path) {
    if (path === 'home' || path === 'etc' || path === 'var' || path === 'tmp' || path === 'root' || /^(home|etc|var|tmp|root)\//.test(path)) out.push(`${{ '-': 'f' }[n.type] || n.type} ${n.mode.toString(8)} ${n.uid} ${n.gid} ${path}${n.type === 'l' ? ` -> ${n.to}` : n.type === '-' ? ` ${n.size ?? raw(n.data || '').length}` : ''}`);
    if (n.type === 'd') n.kids.forEach((k, name) => go(k, path ? `${path}/${name}` : name));
  })(d, '');
  return out.sort();
};
const p2 = (n) => String(n).padStart(2, '0'), stamps = [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8].map((m) => { const d = new Date(now + m * 6e4); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; });
const same = (s) => s.replace(new RegExp(`(${stamps.join('|')})(:\\d\\d(\\.\\d+)?)?`, 'g'), 'NOW');
let bad = 0;
for (const [i, c] of cases.entries()) {
  let out = '', err = '';
  const sh = practiceShell({ now: () => now, plain: true, read: async () => null, width: () => 80 }), err1 = sh.streams.err;
  sh.streams.out.write = (s) => { out += raw(s); };
  err1.write = (s) => { err += raw(s); };
  await sh.ready;
  sh.alias.clear();
  await sh.run('export LC_TIME=C');
  sh.history.length = 0;
  if (c.startsWith('#root')) sh.become(0);
  let have = '';
  for (const line of c.split('\n')) {
    have = have ? `${have}\n${line}` : line;
    try { await sh.run(have, have !== line); have = ''; } catch (e) { if (e instanceof sh.More) continue; err += `CRASHED ${e.stack}\n`; have = ''; }
  }
  const real = (f) => (existsSync(join(work, `${i}/${f}`)) ? readFileSync(join(work, `${i}/${f}`), 'utf8') : '');
  const quiet = (s) => s.replace(/^xargs: \S+: terminated by signal 13\n/gm, '').replace(/^bash: \[.*tcsetattr.*\n/gm, '').replace(/(mark|root)@[\w-]+:[^$#\n]*[$#] /g, '').replace(/^bash: (cannot set terminal process group.*|no job control in this shell)\n/gm, '').replace(/^exit\n/gm, '').replace(/^logout\n/gm, '');
  const loose = /^#any order/m.test(c) ? (s) => s.split('\n').sort().join('\n') : (s) => s, fuzzy = (s) => loose(same(s).replace(/, or not one this practice shell knows/g, '').replace(/(\/var)?\/tmp\/practice-\w+/g, ''));
  const kept = (list) => list.map((l) => (/\.(gz|tgz|tar|xz|zip|bz2|zst|tbz|z) \S+$/.test(l) ? l.replace(/ \S+$/, ' packed') : l)).join('\n');
  const want = { out: fuzzy(real('out')), err: fuzzy(quiet(real('err'))), files: kept(real('files').trim().split('\n').sort()) }, got = { out: fuzzy(out), err: fuzzy(quiet(err)), files: kept(files(sh.disk)) };
  const wrong = ['out', 'err', 'files'].filter((k) => want[k] !== got[k]);
  if (!wrong.length) continue;
  bad++;
  console.log(`\n=== ${c.replace(/\n/g, '\n    ')}`);
  for (const k of wrong) {
    if (k !== 'files') {
      writeFileSync(join(work, 'really'), want[k]); writeFileSync(join(work, 'here'), got[k]);
      console.log(`--- ${k}\n${spawnSync('diff', ['-U2', 'really', 'here'], { cwd: work, encoding: 'utf8' }).stdout.replace(/^(---|\+\+\+) (\w+).*$/gm, '$1 $2').slice(0, 3000)}`);
      continue;
    }
    const a = new Set(want.files.split('\n')), b = new Set(got.files.split('\n'));
    console.log(`--- files, really: ${[...a].filter((x) => !b.has(x)).slice(0, 8).join(' | ')}\n--- files, here:   ${[...b].filter((x) => !a.has(x)).slice(0, 8).join(' | ')}`);
  }
}
rmSync(work, { recursive: true, force: true });
console.log(`\n${cases.length} cases, ${bad ? `${bad} different` : 'all the same'}`);
process.exit(bad ? 1 : 0);
