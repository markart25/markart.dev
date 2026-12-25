// node tools/site/practice-tools.mjs [how many] [seed] [tool,tool …]
//
// The tools for text in demos/practice-text.js, from head to awk, against the real ones.
// First the lines in practice-tools.txt: each asks about something rare, or was wrong once.
// Then random calls with a few small files. Both have to print the same and end with the
// same code. It needs GNU's tools and the locale en_US.utf8.

import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

globalThis.window = globalThis;
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

let seed = Number(process.argv[3]) || 1;
const many = Number(process.argv[2] ?? 600), only = process.argv[4]?.split(',');
const n = (k) => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * k); };
const pick = (l) => l[n(l.length)], maybe = (x, p = 0.5) => (n(100) < p * 100 ? x : '');
const some = (l, k) => [...new Set(Array.from({ length: n(k + 1) }, () => pick(l)))].join(' ');

/* ---------- the files and the calls ---------- */
const SETUP = String.raw`printf 'Alice,30,London,Engineer\nBob,25,Paris,Designer\nCarol,35,London,Manager\nDave,28,Berlin,Engineer\nEve,42,Paris,Director\n' > people.txt
printf '10\n9\n2\n-3\n1.5\n10\n007\n1e3\n\n2K\n1M\n' > nums.txt
printf 'one\ttwo  three\n\n\n  lead\ttab\nOne two\nonetwo\ntrail  \n\nlast line' > mixed.txt
printf 'café\nnaïve\nПривет, мир\nzebra\nÉcole\necole\n' > utf.txt
printf 'b\na\nb\nB\nA\na\na\nc\n' > dup.txt
printf 'a 1 x\nb 2 y\nc 3 z\n' > left.txt
printf 'a one\nc three\nd four\n' > right.txt
printf 'plain\n' > plain.txt; seq 30 > thirty.txt; : > empty.txt`;
const F = ['people.txt', 'nums.txt', 'mixed.txt', 'utf.txt', 'dup.txt', 'left.txt', 'thirty.txt', 'empty.txt'], file = () => pick(F);
const files = () => pick([file(), file(), `${file()} ${file()}`, `- < ${file()}`, 'nosuch.txt', `${file()} nosuch.txt`]);
const RE = ['a', 'o', 'on', '^a', 'e$', '^$', '[aeiou]', '[0-9]\\+', '[0-9]+', 'o\\|a', 'o|a', '(on|er)', '\\(on\\|er\\)', 'n.*n', '.', 'l\\{2\\}', 'l{2}', '\\bt', '\\w\\+', '[[:upper:]]', '[^,]*', 'London', ',.*,', '\\.', '*', 'x*', '\\(.\\)\\1', '(.)\\1', 'é', 'П', '\\<o', 'e\\>', '[[:space:]]', '\\s', '^[^,]*,'];
const LIST = ['1', '2', '1,3', '2-', '-2', '1-2', '3-4', '1,3-', '5', '2,1'];
const num = (k) => String(n(k)), key = () => `-k${1 + n(4)}${maybe(`.${1 + n(3)}`, 0.3)}${maybe(pick(['n', 'r', 'b', 'f', 'nr', 'g', 'h', 'V', 'd', 'i', 'M', 'bf']))}${maybe(`,${1 + n(4)}${maybe(`.${n(4)}`, 0.3)}${maybe(pick(['n', 'r', 'b']), 0.2)}`)}`;
const bytes1 = (cmd) => `${pick(["printf 'caf\\303\\251\\0\\1\\177end\\n'", 'seq 40', 'cat utf.txt', "printf '%0100d' 0", "printf '\\0%.0s' {1..48}", ':'])} > b1; ${cmd}`, type1 = () => `-t ${pick(['a', 'c', 'x1', 'x2', 'x4', 'x8', 'd1', 'd2', 'd4', 'd8', 'u1', 'u2', 'u4', 'u8', 'o1', 'o2', 'o4', 'o8', 'x1z', 'cz', 'x2z', 'f4', 'f8', 'xC', 'dS', 'uI', 'oL', 'x1c', 'ax2'])}`;
const TOOLS = {
  grep: () => `grep ${some(['-i', '-v', '-c', '-n', '-o', '-w', '-x', '-l', '-L', '-h', '-H', '-q', '-s', '-m1', '-m2', '-A1', '-B1', '-C1', '-b', '-z', '-e b', '-e ^c', '-r', '-Z', '-T', '-a', '-A 2 -B 1', '-2'], 4)} ${pick(['', '', '-E', '-F', '-P', '-G'])} '${pick([...RE, '\\d+', '^(?!A)', '(?<x>o)n', '[[:alpha:]]{3,}', 'a.c', '^.{5}$', '\\Bn', 'o$', '(a|b)+', '[^[:space:]]+$', '[a-c]', '^\\s*$', 'one|two', '(', '\\', 'a\\{1', 'a{1', '**', '^*'])}' ${files()}`,
  sed: () => `sed ${maybe('-n', 0.3)} ${maybe('-E', 0.3)} '${pick([
    `s/${pick(RE)}/${pick(['X', '[&]', '', '&&', '\\U&', '\\u&', '\\L&', '-'])}/${pick(['', 'g', '2', 'gi', 'p', 'gp', 'I'])}`,
    `${pick(['1', '$', '2,4', '/a/', '/a/,/e/', '2~2', '0~3', '3!', '/^$/', '1,/o/', '2,+1', '$!'])}${pick(['d', 'p', 'q', '=', 's/o/0/', 'aADDED', 'iBEFORE', 'cCHANGED', 'y/abc/xyz/', 'N;s/\\n/+/', 'l', 'G', 'x', 'h;G', 'n;d'])}`,
    's/a/b/;s/b/c/', '1!G;h;$!d', '$!N;P;D', ':a;s/^\\(o*\\)n/\\1o/;ta', '/o/{s/o/0/;p}', 's/\\(.*\\),\\(.*\\)/\\2 \\1/', 's|/|-|g', 'y/aeiou/AEIOU/'])}' ${files().replace(' nosuch.txt', '')}`,
  sort: () => `sort ${maybe(key(), 0.7)} ${maybe(key(), 0.3)} ${maybe(pick(['-t,', "-t' '", '-t:', '-tn']))} ${maybe(pick(['-r', '-n', '-u', '-s', '-f', '-b', '-V', '-g', '-h', '-d', '-i', '-M', '-c', '-C', '-m', '-z', '-nu', '-fu']), 0.6)} ${files()}`,
  uniq: () => `${pick(['sort dup.txt | uniq', 'uniq', 'sort mixed.txt | uniq', 'sort -f dup.txt | uniq'])} ${pick(['', '-c', '-d', '-u', '-D', '--group', '--group=both', '--group=append', '--all-repeated=separate', '--all-repeated=prepend'])} ${some(['-i', '-f1', '-s1', '-w1', '-z', '-f 2'], 2)}${pick(['', ' dup.txt', ' < dup.txt', ' mixed.txt'])}`,
  cut: () => `cut ${pick([`-d, -f${pick(LIST)}`, `-c${pick(LIST)}`, `-b${pick(LIST)}`, `-f${pick(LIST)}`, `-d' ' -f${pick(LIST)}`, `-d, -f${pick(LIST)} -s`, `-d, -f${pick(LIST)} --complement`, `-d, -f${pick(LIST)} --output-delimiter=:`, `-c${pick(LIST)} --output-delimiter=_`, '-f', '-d,', '-c0', '-d,, -f1', '-f 3-1', '-f a', '-f 0-1', '-f 1,,2', "-d '' -f1", '-c 1 -f 1', '-b2-4 --complement', '-z -c1-3', "-f2 -d$'\\n'", '-s -c1', '-d, -f-', '-d, -f 2-3,1'])} ${files()}`,
  tr: () => `tr ${pick(['a-z A-Z', '-d a-m', "-s ' '", '-s a-z', "-cd '0-9\\n'", "-c a-z '\\n'", "'[:lower:]' '[:upper:]'", "-d '\\n'", 'abc x', 'a-c xyz', "-s '\\n'", '-d', 'a', "'a-e' '[*]'", "-cs 'a-zA-Z' '\\n'", "'\\t' ' '", '-t abcd xy', "'[:alpha:]' x", "-d '[:punct:]'", "-c '[:alnum:]\\n' _", "'\\n,' ' ;'", "-ds 'a' 'l'", "'a-e' '[x*2]yz'", "'\\141-\\143' 'A-C'", "'[=a=]' x", "'a-' 'x_'", "'\\\\' /", 'z-a x', "'[:foo:]' x", "'[:lower:]' 'A-Z'", "'é' 'e'", "abc ''", "'[:digit:][:space:]' 'N*'", '-c a b', "'[:upper:][:lower:]' '[:lower:][:upper:]'", "a-c '[:upper:]'"])} < ${file()}`,
  wc: () => `wc ${some(['-l', '-w', '-c', '-m', '-L', '--total=always', '--total=never', '--total=only', '--total=auto'], 3)} ${files()}`,
  head: () => `head ${pick(['', '-n2', '-n 3', '-2', '-n-2', '-c5', '-c-5', '-n0', '-q', '-v', '-n1 -v', '-nx', '-c 1K'])} ${files()}`,
  tail: () => `tail ${pick(['', '-n2', '-n 3', '-2', '-n+2', '-c5', '-c+5', '-n0', '-q', '-v', '-n1 -v', '-nx', '-n+0', '-n-3'])} ${files()}`,
  nl: () => `nl ${some(['-ba', '-bt', '-w3', "-s': '", '-nln', '-nrz', '-v5', '-i2', '-bn', '-bpo', '-l2 -ba', '-ha -fa', '-p', '-d::', '-v-3', '-i-1', "-b 'pt$'", '-w1', '-nxx'], 3)} ${pick([files(), "<(printf 'a\\n\\\\:\\\\:\\\\:\\nh\\n\\\\:\\\\:\\nb\\n\\n\\nb2\\n\\\\:\\nf\\n')"])}`,
  tac: () => `tac ${pick(['', '', "-s ' '", "-b -s ' '", "-r -s '[a-c]'", '-s ,', '-b', "-s ''"])} ${files()}`, rev: () => `rev ${file()}`,
  paste: () => `paste ${some(['-d,', '-s', "-d':;'", "-d'\\0'", "-d '\\n'", "-d '\\t\\\\'", '-z', "-d ''", '-d é'], 2)} ${pick([`${file()} ${file()}`, `${file()} ${file()} ${file()}`, file(), 'left.txt right.txt', '- - < thirty.txt', '- - - < people.txt', '- left.txt < right.txt', 'nosuch.txt left.txt', '-s nosuch.txt left.txt'])}`,
  fold: () => `fold ${pick(['-w5', '-w10 -s', '-s -w7', '-w1', '-b -w4', '', '-sw3', '-b -s -w6', '-c -w4', '-w0', '-wx', '-5', '-w 200'])} ${files()}`,
  expand: () => `${pick(['expand', 'expand -i', 'expand -t4', 'unexpand', 'unexpand -a', 'unexpand -t3', 'expand -t2,5,9', 'unexpand -t2,5,9', "expand -t '2 4'", 'expand -t 4,2', 'expand -t 0', 'expand -tx', 'expand -t 2,/4', 'expand -t 2,+4', 'unexpand --first-only -t4', 'expand -3'])} ${pick([file(), "<(printf 'a\\tb\\t\\tc\\n        x\\n   \\ty        z\\n')"])}`,
  seq: () => `seq ${pick(['', '', '-w ', "-s ' ' ", '-s, ', "-f '%.2f' ", "-f 'x%03gy' ", '-w -s: '])}${pick(['5', '5 1', 'x', '1 0 3', num(12), `${num(9)} ${num(20)}`, `${num(9)} ${1 + n(3)} ${num(30)}`, `${num(9)}.5 ${num(20)}`, `${20 - n(5)} -${1 + n(4)} ${num(9)}`, `-${1 + n(9)} ${num(9)}`, `0 .${1 + n(8)} 3`, '1 0.25 2', '-5 -1', '1e1', '1.5e1 17', '1 2e-1 2', '0x10', '1 2 3 4', '10 1', '1 -1 1', '1.00 3', '5 0.5 6.5', '99 101', '009 11', '1 .5 1.9'])}`,
  comm: () => `comm ${some(['-1', '-2', '-3', '-12', '--total', '--output-delimiter=,', '--check-order', '--nocheck-order', '-z'], 3)} ${pick([`<(sort -u ${file()}) <(sort -u ${file()})`, 'dup.txt left.txt', 'left.txt right.txt', 'thirty.txt nums.txt', 'left.txt', 'nosuch.txt left.txt', '- left.txt < right.txt'])}`,
  join: () => `join ${some(['-v1', '-v2', '-a1', '-a2', '-e -', '-i', '-1 2', '-2 2', '-j2', '--header', '--check-order', '--nocheck-order'], 3)} ${pick(['', '-t,', "-t' '"])} ${pick(['', '-o1.1,2.2', '-o0,1.2,2.2,1.3', '-oauto'])} ${pick(['left.txt right.txt', 'right.txt left.txt', '<(sort people.txt) <(sort people.txt)', 'left.txt left.txt', 'dup.txt left.txt', '<(sort dup.txt) <(sort dup.txt)', 'left.txt nosuch.txt', 'empty.txt left.txt', 'thirty.txt thirty.txt'])}`,
  awk: () => `awk ${maybe('-F,', 0.6)} '${pick(['{print $1}', '{print $NF}', 'NR==2', '/o/', '!/o/', '$2 > 28', '{print NR, NF}', '{ s += $2 } END { print s, s/NR }', 'BEGIN { OFS="-" } { $1=$1; print }', '{ $2=""; print }', '{ print length }', '{ print length($1), substr($1, 2, 3) }', '{ print toupper($0) }', '{ c[$1]++ } END { for (k in c) n++; print n }', 'NR%2', 'END { print NR }', '{ printf "%-8s|%5d|\\n", $1, $2 }', '{ gsub(/o/, "0"); print }', '{ print index($0, "o") }', '{ n = split($0, a, "o"); print n, a[1] }', 'NF', '{ print $2 * 2 }', '{ print ($1 ~ /^A/) ? "yes" : "no" }', 'BEGIN { while (i < 3) print i++ }', '{ print $(NF-1) }', '{ if (match($0, /o+/)) print RSTART, RLENGTH }', '{ x = x $1 } END { print x }', 'BEGIN { printf "%5.2f %e %g %x %o %c %s\\n", 3.14159, 1234.5, 0.0001, 255, 8, 65, "ok" }', 'BEGIN { print 1/3, 1e6, 1e20, 100000 * 100000, 2^10, 7%3, -7%3 }', 'BEGIN { print substr("hello", 0, 3), substr("hello", 4, 9), index("abc", "c") }', '{ print; next; print "never" }', 'NR==1, NR==3', '/a/, /e/ { print NR }', 'BEGIN { srand(42); print rand(), rand() }'])}' ${pick([file(), file(), files()])}`,
  printf: () => `printf ${pick(["'%s\\n' a b c", "'%d-%d\\n' 1 2 3", "'%5s|%-5s|\\n' ab cd", "'%05d\\n' 42", "'%.2f\\n' 3.14159", "'%x %X %o\\n' 255 255 8", "'%%\\n'", "'%c\\n' hello", "'%q\\n' 'a b'", "'%s'", "'%b\\n' 'a\\tb'", "'\\x41\\101\\n'", "'%d\\n' x", "'%d\\n' 0x1f 010", "'%e\\n' 12345.678", "'%g\\n' 0.00001 100000 1000000", "'%*d\\n' 5 42", "'%s %s\\n' a", "'%+d % d\\n' 5 5", "'%.3s\\n' abcdef", "-- '-%s\\n' a", "'%i\\n' -5", "'%u\\n' 5"])}`,
  tee: () => `echo hi | tee ${pick(['x1', '-a x1', 'x1 x2'])}; cat x1`,
  diff: () => `diff ${some(['-q', '-i', '-w', '-b', '-B', '-s', '-Z', '-E', '-t', '-T', "-I '^a'", '-d'], 2)} ${pick(['', '', '-u', '-U1', '-U0', '-c', '-C1', '-y', '-y -W 60', '-y --suppress-common-lines', '-y --left-column', '--label x --label y -u'])} ${pick(['left.txt right.txt', 'people.txt people.txt', 'dup.txt <(sort dup.txt)', '<(seq 20) <(seq 3 2 25)', '<(seq 30 | sed 5d) thirty.txt', '<(seq 40) <(seq 40 | sed "7s/$/x/;30d;12i new")', 'mixed.txt utf.txt', 'people.txt <(tr a-z A-Z < people.txt)', 'mixed.txt <(tr -s " \\n" < mixed.txt)', 'people.txt <(tac people.txt)', 'empty.txt left.txt', 'left.txt empty.txt', 'nosuch.txt left.txt', '- left.txt < right.txt', '<(printf "a\\nb") <(printf "a\\nb\\n")', '<(printf "a\\nb") <(printf "a\\nc")'])} | sed 's#/dev/fd/[0-9]*#FD#g; s#/proc/self/fd/[0-9]*#FD#g'`,
  cmp: () => `cmp ${pick(['', '-b', '-s', '-n 5', '-i 2'])} ${pick(['left.txt right.txt', 'people.txt people.txt', 'dup.txt mixed.txt', 'empty.txt dup.txt', 'nosuch.txt dup.txt'])}`,
  xargs: () => `${pick([`${pick(['echo a b c', 'seq 5', "printf 'a b\\nc\\n'", ':', "printf '\"a b\" c\\\\ d\\n'", "printf 'it'\\''s\\n'", "printf 'a \\nb\\nc'", "printf '  x  y \\n\\n z'"])} | xargs ${pick(['', 'echo', '-n2', '-n1 echo x', '-I{} echo "<{}>"', '-t echo', '-r echo', '-L1 echo', "-d '\\n' echo", 'nosuchcmd', '-n1 false', "-d ' ' echo", '-L2 echo', '-n0', '-nx', '-s 12 echo', '-I% -n1 echo %-%', '-n2 -t', '-E b echo', "sh -c 'echo $# $0'", "-n1 sh -c 'exit 255'", "-n1 sh -c 'exit 3'", '-P2 -n1 echo', '--max-args=1 echo', '-i echo {}{}', '-a left.txt echo'])}`, `printf 'a\\0b c\\0' | xargs -0 ${pick(['echo', '-n1 echo', '-I{} echo "<{}>"', '-L1 echo'])}`])}`,
  basename: () => `${pick(['basename', 'dirname'])} ${pick(['/a/b.txt', '/a/b/', 'b', '/', 'a//b//', './x', '/a/b.txt .txt', ''])}`,
  column: () => `column ${pick([`-t ${some(['-s,', '-R 1', '-R 2', "-o' | '", '-N A,B,C,D', '-H 2', '-N A,B,C -O C,A', '-l 2', '-L', '-d -N A,B', "-s' '"], 3)}`, `-J -N A,B,C,D ${some(['-s,', '-n name', '-L', '-H 2', "-s' '"], 2)}`, some(['-x', '-c 40', '-c 100', '-s,', "-o' | '", '-L'], 2), '-t -x', '-N a'])} ${pick(['people.txt', 'left.txt', 'mixed.txt', 'thirty.txt', 'dup.txt', 'utf.txt', 'empty.txt', 'nums.txt'])}`,
  split: () => `split ${pick(['', '-l 7', '-n 3', '-n l/3', '-n r/4', '-b 20', '-C 20', "-t ' '"])} ${some(['-d', '-x', '-a 3', '--verbose', '-e', '--additional-suffix=.p', '--numeric-suffixes=3'], 3)} ${pick(['thirty.txt', 'people.txt', '- < mixed.txt', 'nums.txt'])} q.; for f in q.*; do echo "$f $(wc -c < "$f")"; done; rm -f q.*`,
  od: () => bytes1(`od ${maybe(`-A ${pick('doxn'.split(''))}`, 0.4)} ${maybe(type1(), 0.7)} ${maybe(type1(), 0.3)} ${maybe(`-w${pick(['1', '4', '8', '12', '16', '32', ''])}`, 0.4)} ${maybe('-v', 0.2)} ${maybe(`-N ${num(40)}`, 0.3)} ${maybe(`-j ${num(12)}`, 0.3)} ${maybe(pick(['-c', '-x', '-b', '-a', '-d', '-i', '-l', '-o', '-s']), 0.3)} b1; od -S 3 ${maybe('-N 20')} b1`),
  hexdump: () => bytes1(`hexdump ${maybe(pick(['-C', '-b', '-c', '-d', '-o', '-x', '-X']), 0.7)} ${maybe('-v', 0.2)} ${maybe(`-n ${1 + n(40)}`, 0.3)} ${maybe(`-s ${num(12)}`, 0.3)} ${maybe(`-e '${pick(['16/1 "%02x " "\\n"', '"%07.7_ax " 8/2 "%04x " "\\n"', '4/4 "%d " "\\n"', '/1 "%_u "', '/1 "%_c" "|"', '1/8 "%x " "\\n"', '"%_ad: " 4/1 "%3d" "\\n"', '/1 "%_p"', '8/1 "%o " "  " 8/1 "%_p" "\\n"', '2/4 "%08X " "\\n"'])}'`, 0.4)} b1`),
  xxd: () => bytes1(pick([`xxd ${pick(['', '-p', '-b', '-i', '-u', '-e', '-p -u', '-i -u', '-i -b', '-d'])} ${some(['-c 8', '-c 5', '-g 1', '-g 4', '-l 20', '-s 3', '-o 16'], 2)} b1`, `${pick(['xxd b1 | xxd -r', 'xxd -p b1 | xxd -r -p', 'xxd -c 8 b1 | xxd -r -c 8', 'xxd -g 1 b1 | xxd -r', 'echo "41 42 43" | xxd -r -p', 'echo "0000: 4142 43" | xxd -r', 'echo 4a4bzz4c | xxd -r -p'])} | od -c`])),
  base64: () => bytes1(pick(['base64', 'base32']).replace(/.+/, (b) => `${b} ${pick(['', '-w0', '-w 10', '-w 3'])} b1${maybe(` | ${b} -d${maybe('i')} | od -c`, 0.4)}`)),
  sums: () => bytes1(`${pick(['md5sum', 'sha1sum', 'sha256sum', 'sha512sum'])} ${pick(['b1', 'b1 left.txt', '--tag b1', '-b b1', '-z b1 | tr "\\0" "\\n"', '< b1', 'b1 nosuch.txt', '-c b1', 'b1 > s; md5sum -c s', 'b1 left.txt > s; echo x >> b1; sha256sum -c s; md5sum -c s', 'b1 > s; md5sum --quiet -c s', 'b1 > s; md5sum --status -c s'])}`),
  factor: () => `factor ${pick([num(100000), `${1 + n(1e9)}${num(1e9)}`, `${num(1e6)} ${num(1e6)}`, `-h ${2 ** (1 + n(20))} ${n(1000) * 36}`, '-- -3', '1.5', '007', '+12', ''])} < thirty.txt`,
  expr: () => `expr ${Array.from({ length: 1 + n(3) }, () => pick(['1', '7', '-3', '0', 'abc', "''", '12', '007', 'b'])).reduce((a, b) => `${a} ${pick(['+', '-', '\\*', '/', '%', '=', '!=', '\\<', '\\>=', ':', ''])} ${b}`)}${maybe(` \\${pick(['&', '|'])} ${num(3)}`, 0.2)}`,
  cal: () => `cal ${pick(['-m', '-s'])} ${maybe('-j', 0.2)} ${maybe('-w', 0.2)} ${pick(['', '', '-3', '-n 2', '-n 5', '-1', '-S -n 3', '-y', '-Y'])} ${pick([`${1 + n(12)} ${1 + n(9998)}`, `${1 + n(12)} ${1970 + n(80)}`, `${1 + n(28)} ${1 + n(12)} ${1970 + n(80)}`, String(1 + n(9998)), '9 1752', '1752', '2 1700', '2 1900', '2 2000', 'feb 2024', '13 2026', '0 2026', '31 2 2026', '0', 'x 2026', '12 9999'])} | cat`,
  truncate: () => `cp people.txt t1; truncate ${pick(['-s 5', '-s +3', '-s -7', '-s \\<20', '-s \\>200', '-s /10', '-s %10', '-s 1K', '-r left.txt', '-r left.txt -s +2', '-s x', '-s 0', '-c -s 1', '-s', '-o -s 1'])} t1; wc -c t1; head -c 12 t1 | od -c`,
};
for (const t of only || []) if (!TOOLS[t]) { console.error(`${t} isn't one of them: ${Object.keys(TOOLS).join(' ')}`); process.exit(2); }
const own = only ? [] : readFileSync(new URL('practice-tools.txt', import.meta.url), 'utf8').split('\n').filter((l) => l && l[0] !== '#');
const names = only || Object.keys(TOOLS), lines = [...own, ...Array.from({ length: many }, () => TOOLS[pick(names)]().replace(/ {2,}(?=[^']*$)/g, ' ').trim())];

/* ---------- both of them ---------- */
const MARK = '@@@', script = `${SETUP}\n${lines.map((l) => `( eval '${l.replace(/'/g, "'\\''")}' ) 2>&1; echo "=$?"; echo '${MARK}'`).join('\n')}\n`;
const dir = mkdtempSync(join(tmpdir(), 'practice-tools-'));
writeFileSync(`${dir}/t.sh`, script);
mkdirSync(`${dir}/t`);
const real = spawnSync('bash', ['--norc', '--noprofile', '../t.sh'], { cwd: `${dir}/t`, input: '', encoding: 'utf8', maxBuffer: 1e8, env: { PATH: '/usr/bin:/bin', HOME: `${dir}/t`, LC_ALL: 'en_US.utf8', TZ: 'UTC', COLUMNS: '80' } }).stdout;
rmSync(dir, { recursive: true });
let here = '';
const sh = practiceShell({ tty: (s) => { here += s; }, width: () => 80, read: () => Promise.resolve(null) });
await sh.ready;
{ const bin = sh.disk.kids.get('usr').kids.get('bin').kids; bin.set('xxd', { ...bin.get('od'), prog: 'xxd' }); } // it comes with vim
await sh.run(`mkdir -p /tmp/x/t; cd /tmp/x/t; export TZ=UTC; cat > ../t.sh <<'EndOfScript'\n${script}EndOfScript`);
here = '';
await sh.run('bash ../t.sh < /dev/null');

// the time a file was made is never the same
const cut = (text) => text.replace(/\x1b\[[\d;]*[mK]/g, '').replace(/\r\n/g, '\n').replace(/\d\d:\d\d:\d\d\.\d{9}/g, 'TIME').split(`${MARK}\n`), a = cut(real), b = cut(here), told = new Set();
let bad = 0;
if (a.length <= lines.length) console.error(`the real shell stopped after ${a.length - 1} of ${lines.length}`);
lines.forEach((l, i) => {
  if (a[i] === b[i]) return;
  bad++;
  if (told.has(l)) return;
  told.add(l);
  if (told.size <= 12) console.log(`$ ${l}\n--- real\n${a[i] ?? '(nothing)'}--- here\n${b[i] ?? '(nothing)'}`);
});
console.log(bad ? `${bad} of ${lines.length} are different` : `${own.length} lines and ${many} random calls: all the same`);
process.exit(bad ? 1 : 0);
