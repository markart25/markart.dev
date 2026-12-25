// node tools/site/practice-random.mjs [how many] [seed]
//
// Writes random scripts and runs each in a real bash and in demos/practice-shell.js.
// What they print and their exit codes have to be the same. Of what goes wrong only
// the line numbers may differ: inside $( … ) bash counts in a way of its own.
// The scripts print, count and compare. They touch no files and start no programs.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

globalThis.window = globalThis;
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

/* ---------- a script ---------- */
let seed = Number(process.argv[3]) || 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (l) => l[Math.floor(rnd() * l.length)], n = (k) => Math.floor(rnd() * k), maybe = (p) => rnd() < p;
const V = ['a', 'b', 'c', 'n', 'i', 's'];
const OPS = ['+', '-', '*', '/', '%', '<<', '>>', '&', '|', '^', '<', '>', '<=', '>=', '==', '!=', '&&', '||', '**', ','];
const num = (d = 0) => (d > 2 || maybe(0.4) ? pick(['1', '2', '3', '7', '10', '0', '-2', '08', '0x1f', ...V]) : pick([
  () => `${num(d + 1)} ${pick(OPS)} ${num(d + 1)}`,
  () => `(${num(d + 1)})`,
  () => `${pick(V)}${pick(['++', '--'])}`,
  () => `${pick(['++', '--'])}${pick(V)}`,
  () => `${pick(['!', '-', '~', '+'])}${num(d + 1)}`,
  () => `${pick(V)} ${pick(['=', '+=', '-=', '*=', '%='])} ${num(d + 1)}`,
  () => `${num(d + 1)} ? ${num(d + 1)} : ${num(d + 1)}`,
])());
const CHANGES = [':-none', '-d', '#h', '%o', '##*l', '%%l*', '/l/L', '//l/L', ':1', ':1:2', '^', '^^', ',,', ':+set', ': -2'];
const str = () => pick([
  () => `"$${pick(V)}"`, () => `$${pick(V)}`,
  () => pick(['x', 'hello', '"a b"', "'*'", '""', 'x=1', '~x', "'it  is'", 'a#b']),
  () => `$((${num(1)}))`, () => `"\${${pick(V)}${pick(CHANGES)}}"`, () => `\${#${pick(V)}}`, () => `$(${simple(3)})`,
  () => '"$@"', () => '$*', () => '$#', () => `$${n(4)}`, () => '$?', () => `"<$${pick(V)}>"`, () => `{${n(3)}..${n(6)}}`, () => 'p{a,b}q',
  () => '"$*"', () => '${@:2}', () => '"${l[@]}"', () => '${#l[@]}', () => '${l[1]}',
])();
const words = (k) => Array.from({ length: k }, str).join(' ');
const test = (d = 0) => (d < 2 && maybe(0.3)
  ? pick([() => `${test(d + 1)} && ${test(d + 1)}`, () => `${test(d + 1)} || ${test(d + 1)}`, () => `! ${test(d + 1)}`, () => `( ${test(d + 1)} )`])()
  : pick([() => `${str()} == ${str()}`, () => `${str()} != ${str()}`, () => `-z ${str()}`, () => `-n ${str()}`, () => `${str()}`, () => `${pick(V)} -${pick(['eq', 'ne', 'lt', 'gt', 'le', 'ge'])} ${n(5)}`, () => `$${pick(V)} -${pick(['eq', 'gt'])} ${n(5)}`, () => `$${pick(V)} =~ ${pick(['^[0-9]+$', 'l+', '^(h|x)', '[[:alpha:]]'])}`, () => `${str()} < ${str()}`])());
function simple() {
  return pick([
    () => `echo ${words(1 + n(3))}`, () => `echo ${words(1 + n(2))}`, () => `printf '%s|' ${words(1 + n(3))}; echo`,
    () => `${pick(V)}=${str()}`, () => `${pick(V)}+=${str()}`, () => `${pick(V)}=$((${num()}))`, () => `((${num()}))`,
    () => `[ ${pick([() => `"$${pick(V)}" = ${pick(['x', '""', '3'])}`, () => `-n "$${pick(V)}"`, () => `"$${pick(V)}" -gt ${n(5)}`])()} ]`,
    () => `[[ ${test()} ]]`, () => pick(['true', 'false', ':', 'set -u', 'set +u', 'set -e', 'set +e', 'set -o pipefail']),
    () => `f ${words(n(3))}`, () => `g ${words(n(2))}`, () => `local ${pick(V)}=${str()}`, () => `return ${n(3)}`,
    () => pick(['break', 'continue', 'break 2', 'continue 2']), () => `l=(${words(n(4))})`, () => `${pick(['local', 'declare', 'declare -a'])} l${pick(['', '+'])}=(${words(n(4))})`, () => `l=([${n(5)}]=${str()} ${str()})`, () => `l+=(${str()})`, () => `l[${n(4)}]=${str()}`,
    () => 'shift', () => `set -- ${words(n(4))}`, () => `let ${pick(V)}=${n(9)}`, () => `read ${pick(V)} ${pick(V)} <<< ${str()}`,
    () => `IFS=${pick([',', "' '", ':', "''"])} read -r ${pick(V)} ${pick(V)} <<< ${pick(['"a,b c:d"', '" x  y "', '"$a"'])}`,
    () => `unset ${pick(V)}`, () => `exit ${n(4)}`, () => `echo $${pick(V)} | { read ${pick(V)}; echo "got $${pick(V)}"; }`,
    () => `eval "echo \\$${pick(V)}"`, () => `export ${pick(V)}=${str()}`,
  ])();
}
const block = (d, ind) => Array.from({ length: 1 + n(3) }, () => ind + stmt(d, ind)).join('\n');
function stmt(d, ind) {
  if (d > 2 || maybe(0.45)) { const s = simple(); return maybe(0.2) && !/;/.test(s) ? `${s} ${pick(['&&', '||'])} ${simple()}` : maybe(0.08) ? `! ${s}` : s; }
  const b = () => `\n${block(d + 1, `${ind}  `)}\n${ind}`;
  return pick([
    () => `if ${pick([() => `[[ ${test()} ]]`, () => `((${num()}))`, () => simple()])()}; then${b()}${maybe(0.4) ? `elif [[ ${test()} ]]; then${b()}` : ''}${maybe(0.4) ? `else${b()}` : ''}fi`,
    () => `for ${pick(V)} in ${words(1 + n(3))}; do${b()}done`,
    () => `for ((k${d} = 0; k${d} < ${n(4)}; k${d}++)); do${b()}done`,
    () => `m${d}=0; while ((m${d}++ < ${n(4)})); do${b()}done`,
    () => `case ${str()} in ${pick(['x', '[0-9]*', '"$a"', 'h*|a*', '""'])})${b()};; ${pick(['?', '*', '$b', '"a b"'])})${b()}${pick([';;', ';&', ';;&'])} *) echo other;; esac`,
    () => `{${b()}}`, () => `(${b()})`, () => `{${b()}} | while read -r r1; do echo "[$r1]"; done`, () => `x${d}=$(${b()}); echo "$x${d}"`,
  ])();
}

/* ---------- both, and the comparison ---------- */
const count = Number(process.argv[2]) || 500, work = mkdtempSync(join(tmpdir(), 'practice-')), cwd = join(work, 'r'), text = join(cwd, 's.sh');
mkdirSync(cwd);
let bad = 0, skipped = 0;
for (let i = 0; i < count && bad < 5; i++) {
  const from = seed, f = block(1, '  '), all = `f() {\n${f}\n}\ng() { echo "g $# $1"; f "$@"; }\na=hello b=3 n=5 s="a b"\n${block(0, '')}\n${block(0, '')}\necho "end $? $a $b $c $n $i $s"\n`;
  if (/(^|[^\w$"{])[fg] /m.test(f)) { skipped++; continue; } // it calls itself without an end
  writeFileSync(text, all);
  const really = spawnSync('/usr/bin/timeout', ['3', '/usr/bin/bash', 's.sh', 'one', 'two 2', '3'], { cwd, encoding: 'utf8', maxBuffer: 1e8, env: { PATH: '/none', HOME: '/home/mark', LC_ALL: 'en_US.UTF-8' } });
  if (really.status === 124 || really.signal) { skipped++; continue; } // or never ends
  const sh = practiceShell({ plain: true, read: async () => null, width: () => 80 }), here = { stdout: '', stderr: '', status: 0 };
  await sh.ready;
  await sh.run('mkdir /tmp/r; cd /tmp/r; touch s.sh');
  sh.look('/tmp/r/s.sh').data = all;
  sh.streams.out.write = (s) => { here.stdout += s; };
  sh.streams.err.write = (s) => { here.stderr += s; };
  const late = setTimeout(() => { here.stderr += 'it takes too long\n'; sh.stop(); }, 5000);
  try { here.status = await sh.run('PATH=/none /usr/bin/bash s.sh one "two 2" 3'); } catch (e) { here.stderr += e.stack; }
  clearTimeout(late);
  const same = (r) => [r.stdout, r.stderr.replace(/line \d+:/g, 'line:'), r.status].join('\n');
  if (same(really) === same(here)) continue;
  bad++;
  const show = (r) => `${r.stdout}--- errors\n${r.stderr}--- exit code ${r.status}\n`;
  writeFileSync(join(work, 'really'), show(really));
  writeFileSync(join(work, 'here'), show(here));
  console.log(`\n=== seed ${from}\n${all}\n${spawnSync('diff', ['-U3', 'really', 'here'], { cwd: work, encoding: 'utf8' }).stdout.slice(0, 3000)}`);
}
rmSync(work, { recursive: true, force: true });
console.log(`${count} scripts, ${skipped} left out because they never end, ${bad ? `${bad} different` : 'the rest all the same'}`);
process.exit(bad ? 1 : 0);
