// node tools/site/practice-jobs.mjs [words]           only the sessions with these words in them
//
// Jobs depend on time and on keys, so practice-check.mjs can't look at them. This types
// each session below into a real bash that has a terminal of its own (script from
// util-linux gives it one), and into demos/practice-shell.js, and compares the screens.
// A step is a line, or ^Z, ^C or ^D for that key, or +0.5 to wait that long. An empty line
// is Enter. Process numbers become N1, N2 … in the order they turn up.
//
// It needs Linux with bash and util-linux, and takes a minute or two.

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

globalThis.window = globalThis;
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

const only = process.argv.slice(2), all = readFileSync(new URL('practice-jobs.txt', import.meta.url), 'utf8').split(/^=.*\n/m).slice(1).map((s) => s.replace(/\n$/, '').split('\n')), names = [...readFileSync(new URL('practice-jobs.txt', import.meta.url), 'utf8').matchAll(/^= ?(.*)$/gm)].map((m) => m[1]);
const GAP = 260, sleep = (ms) => new Promise((go) => { setTimeout(go, ms); });

async function real(steps) {
  const home = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'jobs-'));
  const p = spawn('script', ['-qfec', `stty -echoctl echo cols 100 rows 40; exec env 'PS1=$ ' bash --norc --noprofile -i`, '/dev/null'], { cwd: home, env: { HOME: home, PATH: '/usr/bin:/bin', TERM: 'dumb', LANG: 'en_US.UTF-8', HISTFILE: '/dev/null' } });
  let out = '';
  p.stdout.on('data', (b) => { out += b; });
  await sleep(350);
  for (const s of steps) {
    if (/^\+[\d.]+$/.test(s)) { await sleep(s.slice(1) * 1000); continue; }
    if (/^\^[A-Z]$/.test(s)) out += s === '^D' ? '' : s; // with echoctl the terminal writes it, but not at the same moment each time
    p.stdin.write(/^\^[A-Z]$/.test(s) ? String.fromCharCode(s.charCodeAt(1) - 64) : `${s}\n`);
    await sleep(GAP);
  }
  await sleep(150);
  p.kill('SIGHUP');
  await sleep(30);
  rmSync(home, { recursive: true, force: true });
  return out.replace(/\r/g, '').replace(/\x1b\[\?2004[hl]/g, '').replaceAll(home, '/home/mark');
}

// the page's side of it: a prompt, lines that wait until the shell is ready for them, and the keys
async function here(steps) {
  let out = '', busy = false, waiting = null;
  const ahead = [], tty = (s) => { out += s.replace(/\x1b\[[\d;]*m/g, ''); };
  const sh = practiceShell({ tty, read: ({ until }) => (ahead.length ? Promise.resolve(ahead.shift()) : new Promise((go) => { waiting = go; until.then(() => { if (waiting === go) waiting = null; }); })), width: () => 100, exit: () => tty('') });
  await sh.ready;
  await sh.run(`mkdir /tmp/x; echo "unalias -a; cd /tmp/x; HOME=/tmp/x; PS1='\\$ '" > ~/.bashrc; exit`); // a new shell, which has read no lines yet
  sh.log.length = sh.history.length = 0;
  out = '$ ';
  let have = '';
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
    if (/^\+[\d.]+$/.test(s)) { await sleep(s.slice(1) * 1000); continue; }
    if (/^\^[A-Z]$/.test(s)) {
      if (s === '^C') { tty(busy ? '^C\n' : `^C\n${sh.prompt()}`); have = ''; sh.stop(); } else if (s === '^Z') { tty('^Z'); if (sh.pause()) { waiting?.(undefined); waiting = null; } } else if (waiting) { const w = waiting; waiting = null; w(null); }
    } else {
      tty(`${s}\n`);
      if (waiting) { const w = waiting; waiting = null; w(s); } else { ahead.push(s); if (!busy) go(); }
    }
    await sleep(GAP);
  }
  await sleep(150);
  sh.end();
  return out;
}
// The real terminal shows the control characters too, bash ends the line of a ^C when the program is gone and the
// page at once, and a shell in the shell has another prompt here
const same = (s) => {
  const seen = [], no = (n) => { if (!seen.includes(n)) seen.push(n); return `N${seen.indexOf(n) + 1}`; };
  return s.replace(/[\x00-\x08\x0b-\x1f]/g, '').replaceAll('mark@practice:~$ ', '$ ').replaceAll('/tmp/x', '~').replaceAll('/home/mark', '~')
    .replace(/\b\d{4,7}\b/g, no).replace(/ +(?=N\d)/g, ' ').replace(/^ (?=N\d)/gm, '').replace(/\^C\n*/g, '^C\n').replace(/[ \t]+$/gm, '').replace(/\n{2,}/g, '\n').replace(/\n\$ ?$/, '').trimEnd();
};

let bad = 0;
const wanted = all.map((steps, i) => [names[i], steps]).filter(([n, s]) => !only.length || only.some((w) => `${n}\n${s.join('\n')}`.includes(w)));
for (let i = 0; i < wanted.length; i += 4) { // four at a time, and each on both sides at once
  await Promise.all(wanted.slice(i, i + 4).map(async ([name, steps]) => {
    let a, b;
    for (let i = 0; i < 10; i++) { // bash itself doesn't always answer the same: a notice comes before the prompt or after it
      [a, b] = (await Promise.all([real(steps), here(steps)])).map(same);
      if (a === b) return;
    }
    bad++;
    console.log(`=== ${name}\n--- really\n${a}\n--- here\n${b}\n`);
  }));
}
console.log(`${wanted.length} sessions, ${bad ? `${bad} different` : 'all the same'}`);
process.exit(bad ? 1 : 0);
