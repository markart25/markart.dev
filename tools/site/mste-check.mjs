// node tools/site/mste-check.mjs [path to mste.py] [how many runs]
//
// demos/mste.js is the editor in mste.py in JavaScript. This plays the same
// random keys to both and compares the whole screen after each one: letters,
// colours and cursor. mste.py runs unchanged, with a stand-in for curses that
// remembers what is drawn. Run it after mste changes.

import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import '../../demos/mste.js';

const { Editor, KEYS, shelf } = globalThis.mste, [file = `${homedir()}/coding/mste/mste.py`, runs = 400] = process.argv.slice(2);
const START = '# hello.py — a tiny greeting\nfrom sys import argv\n\ndef greet(name: str) -> None:\n    print(f"hello, {name}!")\n\nif __name__ == "__main__":\n    name = argv[1] if len(argv) > 1 else "world"\n    greet(name)';

/* ---------- the keys ---------- */
let seed = 1;
const rnd = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; }, pick = (list) => list[rnd(list.length)];
const NAMED = ['enter', 'tab', 'esc', 'backspace', 'delete', 'up', 'down', 'left', 'right', 'home', 'end', 'pgup', 'pgdn'], CTRL = [...'azyxsokuwg'].map((c) => `ctrl-${c}`);
const CHARS = [...'aaeeinot hello,nameyy\'"()é中🙂'];
const sequence = () => Array.from({ length: 40 + rnd(300) }, () => { const k = rnd(100); return k < 45 ? pick(CHARS) : k < 78 ? pick(NAMED) : pick(CTRL); });
const games = Array.from({ length: Number(runs) }, (_, i) => ({ size: [4 + rnd(16), 78 + rnd(30)], start: i % 5 ? START : i % 10 ? '' : null, keys: sequence() }));
for (const w of [30, 41, 55]) games.push({ size: [9, w], start: START, keys: sequence().filter((k) => k !== 'ctrl-g') }); // narrow, but for the help: curses wraps its long line into the next
games.push({ size: [15, 80], start: START, keys: ['ctrl-o', ...'x/y', 'enter', 'ctrl-s'] }); // a folder that isn't there

/* ---------- mste.py ---------- */
const PYTHON = `
import hashlib, importlib.util, json, os, sys, tempfile, types
class error(Exception): pass
curses = types.ModuleType('curses')
curses.error, curses.A_BOLD, curses.A_DIM, curses.color_pair = error, 0, 0, lambda n: n
curses.raw = curses.start_color = curses.use_default_colors = lambda: None
curses.init_pair = lambda *a: None
KEYS = dict(up='UP', down='DOWN', left='LEFT', right='RIGHT', home='HOME', end='END', pgup='PPAGE', pgdn='NPAGE', backspace='BACKSPACE', delete='DC')
for i, n in enumerate([*KEYS.values(), 'RESIZE']): setattr(curses, 'KEY_' + n, 1000 + i)
sys.modules['curses'] = curses
spec = importlib.util.spec_from_file_location('mste', sys.argv[1]); mste = importlib.util.module_from_spec(spec); sys.dont_write_bytecode = True; spec.loader.exec_module(mste)
mste.ensure_config_exists = lambda: mste.Path('/nonexistent')  # the defaults, and nothing written
class Over(Exception): pass
class Screen:
    def __init__(self, game): self.h, self.w = game['size']; self.keys = iter(game['keys']); self.seen = []; self.erase(); self.at = [0, 0]
    def getmaxyx(self): return self.h, self.w
    def keypad(self, on): pass
    def refresh(self): pass
    def erase(self): self.cells = [[(' ', 0)] * self.w for _ in range(self.h)]
    def move(self, y, x): self.at = [y, x]
    def addstr(self, y, x, text, attr=0):
        if y >= self.h: raise error()
        for i, c in enumerate(text): self.cells[y][x + i] = (c, attr)
        self.at = [y, x + len(text)]
    def get_wch(self):
        self.seen.append('\\n'.join(''.join(c for c, _ in r) + '|' + ''.join(str(a) for _, a in r) for r in self.cells) + '\\n%d,%d' % tuple(self.at))
        key = next(self.keys, None)
        if key is None: raise Over()
        if key in KEYS: return getattr(curses, 'KEY_' + KEYS[key])
        if key.startswith('ctrl-'): return chr(ord(key[5]) - 96)
        return dict(enter='\\n', tab='\\t', esc='\\x1b').get(key, key)
out = []
for game in json.load(sys.stdin):
    with tempfile.TemporaryDirectory() as d:
        os.chdir(d)
        if game['start'] is not None: open('hello.py', 'w', encoding='utf-8').write(game['start'])
        screen = Screen(game); ed = mste.Editor(screen, 'hello.py' if game['start'] is not None else None)
        try: ed.run()
        except Over: pass
        out.append(dict(seen=screen.seen if game.get('full') else [hashlib.md5(s.encode()).hexdigest() for s in screen.seen], files={f: open(f, encoding='utf-8').read() for f in sorted(os.listdir('.'))}))
        os.chdir('/')
json.dump(out, sys.stdout)
`;
const python = (list) => JSON.parse(execFileSync('python3', ['-c', PYTHON, file], { input: JSON.stringify(list), maxBuffer: 1 << 30, encoding: 'utf8' }));

/* ---------- demos/mste.js, drawn the way curses does ---------- */
const paint = ({ title, rows, status, cursor, help }, [h, w]) => {
  const cells = Array.from({ length: h }, () => Array(w).fill([' ', 0]));
  const put = (y, x, text, kind) => [...text].forEach((c, i) => { cells[y][x + i] = [c, kind]; });
  let at = cursor;
  if (help) help.slice(0, h).forEach((l, y) => { put(y, 0, l, 0); at = [y, l.length]; });
  else {
    put(0, 0, title.padEnd(w - 1), 2);
    const gutter = rows.find(Boolean).n.length;
    rows.forEach((row, r) => {
      if (!row) { put(1 + r, 0, ' '.repeat(gutter), 3); return; }
      put(1 + r, 0, row.n, row.now ? 4 : 3);
      put(1 + r, gutter, row.text, 0);
      if (row.sel) put(1 + r, gutter + row.sel[0], [...row.text.padEnd(w)].slice(...row.sel).join(''), 5);
    });
    put(h - 2, 0, status + ' '.repeat(w - 1 - [...status].length), 1);
    put(h - 1, 0, KEYS.slice(0, w - 1), 0);
  }
  return `${cells.map((r) => `${r.map(([c]) => c).join('')}|${r.map(([, k]) => k).join('')}`).join('\n')}\n${at.join()}`;
};
const { createHash } = await import('node:crypto'), md5 = (s) => createHash('md5').update(s).digest('hex');
function port({ size, start, keys }) {
  const files = start === null ? {} : { 'hello.py': start }, ed = new Editor(shelf(files), start === null ? null : 'hello.py', () => size), run = ed.run(), seen = [];
  let { done } = run.next();
  for (const key of [...keys, null]) {
    if (done) break;
    seen.push(paint(ed.shown, size));
    if (key !== null) ({ done } = run.next(key));
  }
  return { seen, files };
}

const real = python(games);
const sorted = (files) => JSON.stringify(Object.keys(files).sort().map((f) => [f, files[f]]));
let screens = 0;
games.forEach((game, g) => {
  const { seen, files } = port(game), bad = seen.findIndex((s, i) => md5(s) !== real[g].seen[i]);
  screens += seen.length;
  if (bad < 0 && seen.length === real[g].seen.length && sorted(files) === sorted(real[g].files)) return;
  const [full] = python([{ ...game, full: true }]);
  console.log(`run ${g}, ${game.size.join('×')}, after ${game.keys.slice(Math.max(0, bad - 6), bad).join(' ')}\n--- mste.py\n${full.seen[bad]}\n--- demos/mste.js\n${seen[bad]}\nfiles: ${sorted(files) === sorted(full.files) ? 'same' : `${JSON.stringify(full.files)}\n       ${JSON.stringify(files)}`}`);
  process.exit(1);
});
console.log(`${games.length} runs of ${file}, ${screens.toLocaleString('en')} screens: all the same`);
