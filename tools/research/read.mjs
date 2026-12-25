// tools/research/read.mjs — what the Shannon project's model makes of the text in the demo on
// /research/tiny-lm/, for the dust beside it (dust/letters.js) until somebody loads the model:
//
//   research/tiny-lm/read.json   next, sure   the character it expects after each one, and how sure it is, in %
//                                says         what the six probes answer after each layer
//                                looks        for each character, how much its twelve heads take from the ones before
//   dust/letters.js              FIRST        the text of the demo with the real model on /research/shannon-entropy/, what
//                                             the model paid for each character, and the bits a character that came out
//
//   node tools/research/read.mjs      after a change of one of the two texts, of the model or of probe.json
//
// It runs the site's own copy of the model, demos/shannon-model.js.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..', '..'), file = (path) => readFileSync(join(ROOT, path));
globalThis.window = {};
globalThis.fetch = async (path) => new Response(file(path));
new Function(String(file('demos/shannon-model.js')))();
const model = await window.ShannonModel.load('/research/shannon-entropy/');
const { most, layers, others } = JSON.parse(file('research/tiny-lm/probe.json')), probes = others.map((lines) => lines || layers);
const text = String(file('research/tiny-lm/index.html')).match(/<textarea[^>]*>([^<]*)/)[1];

// a number from 0 to 1 as one character, and the pairs in `looks` as two: 7 bits for which character, 5 for how much
const SIGNS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/', sign = (v) => SIGNS[Math.round(63 * Math.max(0, Math.min(1, v)))];
const says = probes.map((lines) => lines.map(() => '')), looks = [], next = [], sure = [], reader = model.reader();
for (const c of text) {
  const heads = [];
  const p = reader.push(model.stoi.get(c), (x, l, took) => {
    probes.forEach((lines, q) => {
      const v = x.reduce((sum, w, i) => sum + w * lines[l][i], lines[l][x.length]);
      says[q][l] += sign(q < 4 ? 1 / (1 + Math.exp(-v)) : v / (q === 4 ? most : 200)); // yes or no; how many letters; how many characters
    });
    if (!took) return;
    const n = took.length / 4;
    for (let h = 0; h < 4; h++) {
      const all = Array.from(took.subarray(h * n, h * n + n), (w, i) => [i, Math.round(w * 31)]).sort((a, b) => b[1] - a[1]);
      heads.push(all.slice(0, 6).filter(([, w]) => w > 1).map(([i, w]) => SIGNS[(i * 32 + w) >> 6] + SIGNS[(i * 32 + w) & 63]).join('')); // the others got a few % at most: what is left is shared out evenly among them
    }
  });
  const top = p.indexOf(Math.max(...p));
  next.push(model.meta.chars[top]);
  sure.push(Math.round(p[top] * 100));
  looks.push(heads.join(' '));
}
writeFileSync(join(ROOT, 'research/tiny-lm/read.json'), JSON.stringify({ text, next: next.join(''), sure, says, looks }));

const told = String(file('research/shannon-entropy/index.html')).match(/id="model-demo"[^]*?<textarea[^>]*>([^<]*)/)[1], ids = Array.from(told, (c) => model.stoi.get(c)), pays = model.reader(), coder = model.encoder();
const cost = ids.map((id, i) => { // the first is sent as it is, as in the demo
  if (!i) return 8;
  const p = pays.push(ids[i - 1]), cum = model.freqs(p);
  coder.encode(cum[id], cum[id + 1]);
  return -Math.log2(p[id]);
}).map((bits) => String(Number(bits.toFixed(2))).replace(/^0\./, '.')).join(' ');
const mean = Number((coder.finish().length / ids.length).toFixed(2)), dust = String(file('dust/letters.js'));
const first = dust.replace(/(const FIRST = \{\s*text: \[\.\.\.')[^']*('\], mean: )[\d.]+(,\s*cost: ')[^']*/, (_, a, b, c) => a + told + b + mean + c + cost);
if (first !== dust) writeFileSync(join(ROOT, 'dust/letters.js'), first);
console.log(`${text.length} characters, and ${told.length} at ${mean} bits each`);
