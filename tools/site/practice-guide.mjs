// node tools/site/practice-guide.mjs [path to learn-linux]
//
// Types every command that the guide shows, exercises or not, into the practice shell, and
// lists the ones it doesn't know. That is no fault by itself: dnf or snap belong to other
// systems. A command that breaks or never stops is one, and then this ends with 1.
// Run it when the guide has changed. It looks for it in ~/coding/learn-linux.

import { readFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

globalThis.window = globalThis;
globalThis.fetch = async (url) => { throw new TypeError(`this check asks nobody anything: ${url}`); };
for (const part of ['shell', 'text', 'users', 'files', 'pager', 'network', 'packages']) await import(`../../demos/practice-${part}.js`);

// what the guide takes for granted
const FIRST = {
  '02': 'mkdir -p Documents Downloads build; touch image.png',
  '03': 'mkdir -p backups Documents Pictures code archive restore project source dest old-project empty-dir site; for f in a.txt b.txt c.txt file.txt old.txt one.jpg project/x app.log f g site/index.html; do echo "$f" > "$f"; done; seq 5000 > big.log',
  '04': 'mkdir -p project website shared .ssh; for f in script.sh file.txt secret.txt public.txt; do echo x > "$f"; done',
  '05': 'touch image.jpg image.png report1.md a.tmp Apple; printf "b\\na\\nb\\n" > names.txt; command() { echo out; echo err >&2; }; cmd1() { true; }; cmd2() { echo two; }',
  '06': 'mkdir -p code; echo "import torch" > code/a.py; echo "main TODO" > b.py; touch x.tmp y.log',
  '07': 'printf "#!/bin/bash\\nsleep 1\\n" > heavy_job.sh; chmod +x heavy_job.sh',
  '09': 'mkdir -p project src dest .ssh; echo hi > file.txt; echo hi > big.iso',
  10: 'echo x > config.txt; printf "one\\ntwo\\n" > input.txt',
};
const UNKNOWN = /command not found|practice shell|not on this machine|unrecognized|invalid (option|argument|action)|Unknown command verb/;
const folder = process.argv[2] || join(homedir(), 'coding/learn-linux'), wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
let typed = 0, wrong = 0;

for (const f of readdirSync(folder).filter((n) => /^\d\d-.*\.md$/.test(n)).sort()) {
  let out = '', answers = [];
  const sh = practiceShell({
    tty: (s) => { out += s; }, width: () => 100,
    read: () => Promise.resolve(answers.shift() ?? null), // no answer is Ctrl+D
  });
  await sh.ready;
  // what it says to a line, after Ctrl+C when it doesn't end by itself
  async function type(line) {
    let over = false, broke = '';
    out = '';
    sh.run(line).catch((e) => { broke = e.stack || String(e); }).then(() => { over = true; });
    for (let t = 0; t < 2500 && !over; t += 15) await wait(15);
    for (let k = 0; k < 20 && !over; k++) { sh.stop(); await wait(100); }
    return { broke: broke || (over ? '' : 'it never stops'), says: out.replace(/\x1b\[[\d;?]*[A-Za-z]/g, '').trim() };
  }
  if (FIRST[f.slice(0, 2)]) await type(FIRST[f.slice(0, 2)]);
  for (const [, block] of readFileSync(join(folder, f), 'utf8').matchAll(/^```bash\n([\s\S]*?)^```/gm)) {
    // a script goes in whole, anything else line by line
    const whole = /^(#!|(if|for|while|read|case) |\w+\(\) |cat > |count=)/m.test(block);
    for (const line of whole ? [block.trimEnd()] : block.split('\n').filter((l) => /^\s*[^\s#]/.test(l))) {
      typed++;
      answers = whole ? ['12', 'secret', 'yes'] : [];
      const { broke, says } = await type(line.replace('<ID>', '1').replace('<gateway-ip>', '192.168.1.1'));
      if (broke) wrong++;
      if (broke || UNKNOWN.test(says.split('\n').slice(0, 4).join('\n'))) console.log(`${broke ? 'BROKEN' : '      '} ${f.slice(0, 2)}  ${line.split('\n').slice(0, 3).join(' … ').replace(/\s+#.*$/, '')}\n            ${(broke || says).split('\n').slice(0, broke ? 4 : 2).join('\n            ')}`);
    }
  }
  sh.end();
}
console.log(`${typed} commands typed, ${wrong ? `${wrong} broken` : 'none of them broken'}`);
process.exit(wrong ? 1 : 0);
