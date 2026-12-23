// node tools/site/danger-check.mjs [path to shellfish's src/danger.rs]
//
// demos/danger.js is that file in JavaScript. This runs the commands in its
// own tests (assert_danger, assert_warning, assert_safe) through the port.
// Run it after the rules in shellfish change.

import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import '../../demos/danger.js';

const file = process.argv[2] || `${homedir()}/coding/shellfish/src/danger.rs`;
const source = readFileSync(file, 'utf8'), LEVELS = ['safe', 'warning', 'danger'];
let ran = 0, wrong = 0;
const expect = (level, literal) => {
  const cmd = JSON.parse(literal), got = LEVELS[globalThis.danger.classify(cmd).level];
  ran++;
  if (got !== level) { wrong++; console.log(`${cmd}\n  expected ${level}, got ${got}`); }
};
for (const [, level, literal] of source.matchAll(/assert_(danger|warning|safe)\(("(?:[^"\\]|\\.)*")\)/g)) expect(level, literal);
const harmless = source.match(/fn harmless_commands_are_safe\(\) \{\s*for cmd in \[([\s\S]*?)\] \{/)?.[1] || '';
for (const [literal] of harmless.matchAll(/"(?:[^"\\]|\\.)*"/g)) expect('safe', literal);
// and what it types, with the tests of encode_for_prompt in app.rs
const str = (literal) => JSON.parse(literal.replace(/\\x/g, '\\u00'));
for (const [, cmd, on, want] of readFileSync(file.replace('danger.rs', 'app.rs'), 'utf8').matchAll(/encode_for_prompt\(("(?:[^"\\]|\\.)*"), (true|false)\),\s*b("(?:[^"\\]|\\.)*")\.to_vec/g)) {
  ran++;
  if (globalThis.danger.encodeForPrompt(str(cmd), on === 'true') !== str(want)) { wrong++; console.log(`typed wrongly: ${cmd}`); }
}
console.log(`${ran} commands from ${file}: ${wrong ? `${wrong} wrong` : 'all the same'}`);
process.exit(wrong || !ran ? 1 : 0);
