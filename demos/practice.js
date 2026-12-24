// demos/practice.js — the exercises on /resources/learn-linux/ and the terminal to do them in.
//
// The shell itself is practice-shell.js. It is fetched when the terminal comes near, and it
// notes down every command that ran. After each line the exercises look at that list and at
// the files, and tick themselves off. What you did stays until you leave the site.
//
// The words of the exercises are in the page, one <ol> for each chapter.

(() => {
  const box = document.getElementById('practice');
  if (!box) return;
  const $ = (s) => box.querySelector(s), signal = window.Desk?.page?.signal, calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
  const PAGE = '/resources/learn-linux/', HOME = '/home/mark', SANDBOX = `${HOME}/sandbox`;
  const term = $('.pr-term'), input = $('.pr-line input'), label = $('.pr-line label'), found = $('.pr-found'), note = $('.pr-note'), said = $('.pr-said'), showMe = $('.pr-show'), next = $('.pr-next'), again = $('.pr-again'), keys = $('.pr-keys');
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };

  // the pages open in one window, so what you did is still there when you come back to this one
  const state = window.__practice ||= { done: new Set(), at: '1.1', sh: null, out: null, have: '', draft: '', slots: null };
  if (state.out) $('.pr-out').replaceWith(state.out); else state.out = $('.pr-out');
  const { out } = state;

  /* ---------- what each exercise wants to see ----------
     test: whether it's done, going by the commands that ran and by the files
     note: what there is to say about it then
     show: the lines that do it, for "Show me" */
  const plain = (s) => s.replace(/\x1b\[[\d;]*m/g, ''), lines = (s) => plain(s).split('\n').map((l) => l.trim()).filter(Boolean);
  const at = (path) => state.sh?.look(path), inside = (path, type) => [...(at(path)?.kids || [])].filter(([, n]) => n.type === type).map(([name]) => name);
  const ran = (names, test = () => true) => state.sh.log.find((e) => [names].flat().includes(e.argv[0]) && !e.code && test(e, plain(e.out)));
  const gave = (test) => state.sh.log.find((e) => test(lines(e.out), e)); // whatever it was that printed it, and also if it had something to complain about
  const after = (first, then) => state.sh.log.some((e, i, all) => first(e) && all.slice(i + 1).some(then)); // one, and later on the other
  const has = (e, letters) => [...letters].every((l) => e.argv.some((a) => /^-\w+$/.test(a) && a.includes(l)));
  const walk = (see, n = state.sh.disk, path = '') => { if (n.type === 'd' && !/^\/(usr|dev|proc|sys)$/.test(path)) n.kids.forEach((k, name) => { see(k, `${path}/${name}`); walk(see, k, `${path}/${name}`); }); };
  const some = (test) => { let hit = false; walk((n, path) => { hit ||= test(n, path); }); return hit; };
  const counts = (l, want) => l.length === want.length && want.every((w) => l.some((x) => x === w || x === w.replace(/^(\d+) (.*)$/, '$2 $1'))); // "2 London", or "London 2"
  const guide = () => inside(`${HOME}/learn-linux`, '-').filter((n) => n.endsWith('.md')).sort(), sandbox = (path = 'a/b/c') => (at(`${SANDBOX}/${path}`) ? [] : [`mkdir -p ~/sandbox/${path}`]);
  const VERSION = /\d+\.\d+\.\d+\S*/;
  const X = {
    1.1: { test: () => ran(['whoami', 'id', 'who', 'echo', 'printenv'], (e, o) => /(^|\()mark\b/m.test(o)) && ran(['hostname', 'uname', 'cat', 'echo'], (e, o) => /\bpractice\b/.test(o)) && ran(['echo', 'printenv', 'cat', 'grep'], (e, o) => /\bbash\b/.test(o)), note: 'You’re mark, on a machine called practice, and the shell is bash.', show: () => ['whoami', 'hostname', 'echo $SHELL'] },
    1.2: { test: () => ran('man', (e) => e.argv.includes('ls')) && ran('ls', (e, o) => has(e, 'lh') && lines(o).length > 1), note: 'With -h a size is 4.6K, and without it 4630.', show: () => ['man ls', 'ls -lh'] },
    1.3: { test: () => ran(['apropos', 'man'], (e, o) => /^d[uf] /m.test(o)), note: 'du is for files and directories, df for whole disks.', show: () => ['apropos "disk usage"'] },
    1.4: { test: () => state.sought, note: 'Enter runs it again, and another Ctrl+R looks further back.', show: () => ['whoami', '^rwho'] },
    1.5: { test: () => ran('uname', (e, o) => VERSION.test(o)) && ran('uname', (e, o) => /x86_64/.test(o)), note: () => `Kernel ${ran('uname', (e, o) => VERSION.test(o)).out.match(VERSION)[0]}, on x86_64.`, show: () => ['uname -a'] },
    2.1: { test: () => state.sh.log.some((e, i, all) => e.argv[0] === 'cd' && !e.code && /^\/var\/log\/?$/.test(e.argv[1]) && e.cwd === HOME && all.slice(i + 1).find((x) => x.argv[0] === 'cd')?.argv[1] === '-'), note: 'cd - also says where it took you.', show: () => ['cd /var/log', 'cd -'] },
    2.2: { test: () => ran('ls', (e, o) => has(e, 'l') && /\s\.viminfo$/m.test(o)), note: 'It’s .viminfo, with 14K.', show: () => ['ls -lah ~'] },
    2.3: { test: () => gave((l) => l.filter((x) => /^\/etc\/.*\.conf$/.test(x)).length > 8), note: () => (gave((l) => l.includes('/etc/audit/auditd.conf')) ? 'All of them, with the one in /etc/audit that only root can see.' : 'One is missing: only root can look into /etc/audit.'), show: () => ['find /etc -name "*.conf"'] },
    2.4: { test: () => ran('du', (e, o) => /\bDownloads$/m.test(o) && /\bDocuments$/m.test(o)), note: 'It’s Downloads, with 47M.', show: () => ['du -h --max-depth=1 ~'] },
    2.5: { test: () => ran('file', (e, o) => /\bls:.*ELF/.test(o)) && ran('stat', (e, o) => /File: .*\bls\b/.test(o)), note: 'An ELF executable, so a program. When it last changed is in the line that starts with Modify.', show: () => ['file /bin/ls', 'stat /bin/ls'] },
    3.1: { test: () => at(`${SANDBOX}/a/b/c`)?.type === 'd' && ran('mkdir', (e) => /a\/b\/c\/?$/.test(e.argv[e.argv.length - 1])), note: '-p makes the directories on the way too.', show: () => [at(SANDBOX) ? 'cd' : 'mkdir ~/sandbox', 'cd ~/sandbox', 'mkdir -p a/b/c'] },
    3.2: { test: () => { const a = inside(`${SANDBOX}/a`, '-'), b = inside(`${SANDBOX}/b`, '-'), same = b.filter((n) => a.includes(n)).length; return a.length > 2 && b.length > 2 && same > 1 && same < b.length && ran('cp') && ran('mv'); }, note: 'Renaming is moving something to another name.', show: () => [...sandbox(), 'cd ~/sandbox', 'touch a/1.txt a/2.txt a/3.txt', 'mkdir -p b', 'cp a/*.txt b', 'mv b/1.txt b/one.txt', 'ls a b'] },
    3.3: { test: () => inside(HOME, 'l').some((n) => /^(\/home\/mark\/|\.\/)?sandbox\/?$/.test(at(`${HOME}/${n}`).to)) && ran('ls', (e, o) => /-> \S*sandbox/.test(o)), note: 'cd into it and you are in ~/sandbox.', show: () => [...sandbox(), 'cd', `ln -s ~/sandbox ${at(`${HOME}/box`) ? 'box2' : 'box'}`, 'ls -l'] },
    3.4: { test: () => some((n, path) => /\/sandbox\.tar\.gz$/.test(path) && n.tar) && ran('tar', (e, o) => e.argv.slice(1).some((a, i) => /^(--list|-?[a-z]*t[a-z]*)$/.test(a) && (!i || a[0] === '-')) && /sandbox\//.test(o)), note: 't lists what is in it. An x there would take it out.', show: () => [...sandbox(), 'cd', 'tar czf sandbox.tar.gz sandbox', 'tar tzf sandbox.tar.gz'] },
    3.5: { test: () => state.done.has('3.1') && at(`${SANDBOX}/a`) && !at(`${SANDBOX}/a/b/c`) && after((e) => /^(rm|rmdir)$/.test(e.argv[0]) && !e.code && /\bc\/?$/.test(e.argv[e.argv.length - 1]), (e) => /^(ls|find|tree)$/.test(e.argv[0])), note: 'rm has no bin to get it back from.', show: () => [...sandbox(), 'cd ~/sandbox/a', 'ls -R b', 'rm -r b/c', 'ls -R b'] },
    4.1: { test: () => ran('id', (e, o) => /groups=/.test(o)), note: 'mark, wheel and developers. The primary one is the gid: mark.', show: () => ['id'] },
    4.2: { test: () => ran('chmod', (e) => /^0?600$/.test(e.argv[1])) && some((n) => n.type === '-' && n.mine && n.mode === 0o600) && ran('ls', (e, o) => o.split('\n').some((l) => /^-rw------- /.test(l) && !l.endsWith('.viminfo'))), note: 'Only you can read it or write to it now.', show: () => ['touch secret.txt', 'chmod 600 secret.txt', 'ls -l secret.txt'] },
    4.3: { test: () => after((e) => /\/hi\.sh$/.test(e.argv[0]) && e.code === 126, (e) => /\/hi\.sh$/.test(e.argv[0]) && !e.code), note: 'Without the x it can be read, but not run.', show: () => ["echo 'echo hi' > hi.sh", ...(at(`${HOME}/hi.sh`)?.mode & 0o111 ? ['chmod -x hi.sh'] : []), './hi.sh', 'chmod +x hi.sh', './hi.sh'] },
    4.4: { test: () => ran(['ls', 'stat'], (e, o) => /drwxrwxrwt/.test(o) && /\/tmp/.test(o)), note: 'It’s the t at the end. Everyone may write in /tmp, and the t keeps them from deleting each other’s files.', show: () => ['ls -ld /tmp'] },
    4.5: { test: () => gave((l) => l.some((x) => /mark:x:1000:1000:/.test(x))), note: 'UID 1000, /home/mark and /bin/bash.', show: () => ['grep mark /etc/passwd'] },
    5.1: { test: () => state.sh.vars.get('me') === 'mark' && ran(['echo', 'printf'], (e, o) => /\$\{?me\b/.test(e.line) && /\bmark\b/.test(o)), note: 'The quotes keep it one piece, whatever is in it.', show: () => ['me="$(whoami)"', 'echo "I am $me, and this is my shell"'] },
    5.2: { test: () => state.sh.vars.get('PATH')?.startsWith(`${HOME}/bin:`) && ran(['echo', 'printenv'], (e, o) => o.startsWith(`${HOME}/bin:`)), note: 'The shell looks there first now, until you close it.', show: () => ['export PATH="$HOME/bin:$PATH"', 'echo $PATH'] },
    5.3: { test: () => ran('wc', (e, o) => o.trim() === String(guide().length) && /\.md/.test(e.line)) && gave((l, e) => e.piped && l.map((x) => x.replace(/^\.\//, '')).join() === guide().join()), note: () => `There are ${guide().length}: ten chapters and the README.`, show: () => ['cd ~/learn-linux', 'ls *.md | wc -l', "ls | grep '\\.md$' | sort", 'cd'] },
    5.4: { test: () => ran('cat', (e, o) => /\d\d:\d\d:\d\d[^\n]*\n(.*\n)*Linux practice/.test(o)) && ran('uname', (e) => />>/.test(e.line)), note: 'With one > the date would have been gone.', show: () => ['date > today.txt', 'uname -a >> today.txt', 'cat today.txt'] },
    5.5: { test: () => /^\s*alias ll=/m.test(at(`${HOME}/.bashrc`)?.data || '') && state.sh.alias.has('ll') && ran('ls', (e) => /(^|[;&|]\s*)ll\b/.test(e.line)), note: 'Every shell you open from now on has it.', show: () => ["echo \"alias ll='ls -lah'\" >> ~/.bashrc", 'source ~/.bashrc', 'll'] },
    6.1: { test: () => gave((l) => l.join() === 'Alice,Carol'), note: 'Alice and Carol.', show: () => ["grep 'London' people.txt | cut -d',' -f1"] },
    6.2: { test: () => gave((l) => counts(l.map((x) => x.replace(/[\s,:]+/g, ' ')), ['1 Berlin', '2 London', '2 Paris'])), note: 'Three: two people in London, two in Paris and one in Berlin.', show: () => ["cut -d',' -f3 people.txt | sort | uniq -c"] },
    6.3: { test: () => ran('awk', (e, o) => /(^|\s)32(\.0+)?\s*$/.test(o)), note: '32.', show: () => ["awk -F',' '{ sum += $2 } END { print sum/NR }' people.txt"] },
    6.4: { test: () => ran('sed') && some((n, path) => /\/people2\.txt$/.test(path) && /Developer/.test(n.data) && !/Engineer/.test(n.data)) && /Engineer/.test(at(`${HOME}/people.txt`)?.data), note: 'people.txt still says Engineer.', show: () => ["sed 's/Engineer/Developer/g' people.txt > people2.txt", 'cat people2.txt'] },
    6.5: { test: () => gave((l, e) => e.piped && l[0] === '2 Engineer' && counts(l, ['2 Engineer', '1 Designer', '1 Director', '1 Manager'])), note: 'Engineer comes first, with two.', show: () => ["cut -d',' -f4 people.txt | sort | uniq -c | sort -rn"] },
  };

  /* ---------- the exercises ---------- */
  const lists = [...box.querySelectorAll('.pr-list')], ids = Object.keys(X).sort(), of = (c) => ids.filter((id) => id[0] === String(c));
  const button = (text, name, click) => { const b = make('button', '', text); b.type = 'button'; b.setAttribute('aria-label', name); b.addEventListener('click', click); return b; };
  const chapters = lists.map((l, i) => button(`0${i + 1}`, '', () => go(of(i + 1).find((id) => !state.done.has(id)) || `${i + 1}.1`))), numbers = of(1).map((id, i) => button(String(i + 1), '', () => go(`${state.at[0]}.${i + 1}`)));
  $('.pr-chapters').append(...chapters);
  $('.pr-numbers').append(...numbers);
  function go(id) { stopTyping(); state.at = id; draw(); }
  function draw() {
    const [c, n] = state.at.split('.').map(Number), done = state.done.has(state.at), x = X[state.at];
    lists.forEach((l, i) => { l.hidden = i !== c - 1; [...l.children].forEach((li, k) => { li.hidden = k !== n - 1; }); });
    chapters.forEach((b, i) => {
      const got = of(i + 1).filter((id) => state.done.has(id)).length;
      b.setAttribute('aria-pressed', i === c - 1);
      b.setAttribute('aria-label', `Chapter ${i + 1}, ${lists[i].dataset.name}: ${got} of ${of(i + 1).length} done`);
      b.title = lists[i].dataset.name;
      b.style.setProperty('--got', got / of(i + 1).length);
    });
    numbers.forEach((b, i) => {
      const got = state.done.has(`${c}.${i + 1}`);
      b.setAttribute('aria-pressed', i === n - 1);
      b.setAttribute('aria-label', `Exercise ${i + 1}${got ? ', done' : ''}`);
      b.style.setProperty('--got', got ? 1 : 0);
    });
    note.textContent = done ? `✓ ${typeof x.note === 'function' ? x.note() : x.note}` : '';
    note.hidden = !done;
    next.hidden = !done || state.done.size === ids.length;
    if (done && document.activeElement === showMe) (next.hidden ? input : next).focus({ preventScroll: true });
    showMe.hidden = done && !typing;
    $('.pr-count').textContent = state.done.size ? `${state.done.size} of ${ids.length} done` : `${ids.length} exercises`;
  }
  function check() {
    const got = ids.filter((id) => { if (state.done.has(id)) return false; try { return X[id].test(); } catch { return false; } });
    if (!got.length) return;
    got.forEach((id) => state.done.add(id));
    draw();
    said.textContent = got.map((id) => `Exercise ${id[2]} of chapter ${id[0]} is done.${id === state.at ? note.textContent.slice(1) : ''}`).join(' ');
    if (state.done.size === ids.length) print('That was the last of them. Chapters 07 to 10 need a real terminal.\n', 'tm-dim');
  }
  next.addEventListener('click', () => {
    const from = ids.indexOf(state.at);
    go([...ids.slice(from + 1), ...ids].find((id) => !state.done.has(id)));
    if (!touch.matches) input.focus({ preventScroll: true });
  });

  /* ---------- the screen ---------- */
  const INK = { '1;34': 'dir', '1;36': 'link', '1;32': 'run', '1;31': 'hit', '1;35': 'pic', '1;33': 'dev', '30;42': 'open', 35: 'name', 36: 'link', 32: 'run', 31: 'hit' };
  function inked(text) { // the colours of a terminal, \x1b[…m, as spans
    const bits = document.createDocumentFragment();
    let cls = '';
    text.split(/\x1b\[([\d;]*)m/).forEach((s, i) => { if (i % 2) cls = INK[s] || ''; else if (s) bits.append(cls ? make('span', `pr-${cls}`, s) : s); });
    return bits;
  }
  let last = null; // what is being added to
  function print(text, cls = '') {
    if (!text) return;
    if (!last || cls) out.append(last = make('div', cls));
    last.append(inked(text));
    if (cls) last = null;
    while (out.childNodes.length > 400) out.firstChild.remove();
    down();
  }
  const down = () => { term.scrollTop = term.scrollHeight; };
  const parts = (prompt) => { const m = prompt.match(/^([\w-]+@[\w-]+:)(.*?)([$#] ?)$/); return m ? [make('span', 'pr-who', m[1]), make('span', 'tm-prompt', m[2]), m[3]] : [prompt]; };
  function echo(before, line) {
    const p = make('div');
    p.setAttribute('aria-live', 'off'); // you know what you typed: a screen reader starts at the answer
    p.append(...parts(before), line);
    out.append(p);
    last = null;
  }
  const prompt = () => (state.have ? '> ' : state.sh?.prompt() ?? 'mark@practice:~$ ');
  const ask = (text = prompt()) => label.replaceChildren(...parts(text));
  function width() { // in letters
    const ruler = term.appendChild(make('span', 'pr-ruler', '0'.repeat(20))), w = ruler.getBoundingClientRect().width / 20;
    ruler.remove();
    return Math.floor(out.clientWidth / w) || 80;
  }

  /* ---------- the shell ---------- */
  let loading = null, busy = false, waiting = null; // waiting: a command that reads what you type next
  const ahead = []; // lines that came before the shell was ready for them
  function load() {
    return loading ||= (async () => {
      if (!window.practiceShell) await new Promise((yes, no) => { const s = make('script'); s.src = box.dataset.shell; s.onload = yes; s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.append(s); });
      if (!state.sh) await start();
    })().catch((e) => { loading = null; throw e; });
  }
  async function start() {
    const sh = window.practiceShell({ tty: (s) => state.print(s), clear: () => state.clear(), read: () => state.read(), width: () => state.width(), exit: () => state.print('That closed the shell. This is a new one.\n', 'tm-dim') });
    await sh.ready;
    state.sh = sh;
  }
  Object.assign(state, { // the shell may be older than this page
    print, width,
    clear() { out.replaceChildren(); last = null; },
    read: () => new Promise((yes, no) => { waiting = { yes, no }; ask(''); down(); answer(); }),
  });
  function answer() { if (waiting && ahead.length) { const w = waiting, line = ahead.shift(); waiting = null; echo('', line); w.yes(line); } }
  async function enter(line) {
    ahead.push(line);
    if (waiting) { answer(); return; }
    if (busy) return;
    busy = true;
    while (ahead.length) await one(ahead.shift());
    busy = false;
  }
  async function one(line) {
    const more = !!state.have;
    echo(prompt(), line);
    state.have = more ? `${state.have}\n${line}` : line;
    ask(state.sh ? '' : '… ');
    down();
    try {
      try { await load(); } catch { ahead.length = 0; state.have = ''; print('The shell didn’t load. Are you offline? Enter tries again.\n', 'pr-bad'); return; }
      try { await state.sh.run(state.have, more); state.have = ''; } catch (e) {
        if (e instanceof state.sh.More) return;
        state.have = '';
        print(`That was too much for this practice shell: ${e.message}\n`, 'pr-bad');
        console.error(e);
      }
      check();
      grow();
    } finally { last = null; hist = null; ask(); down(); }
  }

  /* ---------- the dust: the tree grows with yours, and the way to where you are is lit ---------- */
  const SHORT = { '': '/', '/bin': 'bin', '/etc': 'etc', '/home': 'home', '/var': 'var', '/home/mark': 'mark', '/var/log': 'log' }, over = (path) => path.replace(/\/[^/]*$/, '');
  const real = (path, n = 0) => path.split('/').filter(Boolean).reduce((way, p) => { // where it really is, if a symlink is on the way
    if (p === '.' || p === '..') return p === '.' ? way : over(way);
    const to = `${way}/${p}`, l = to in SHORT ? null : at(to);
    return l?.type === 'l' && n < 9 ? real(l.to[0] === '/' ? l.to : `${way}/${l.to}`, n + 1) : to;
  }, '');
  let grown = 'null';
  function grow() {
    if (!window.Dust?.ok || !state.sh) return;
    const here = real(state.sh.cwd), want = new Set(Object.keys(SHORT)), mine = [], files = new Map();
    const add = (path) => { const way = []; for (let p = path; !want.has(p); p = over(p)) way.push(p); if (want.size + way.length < 16) way.forEach((p) => want.add(p)); }; // more than that would be too small to read
    if (at(here || '/')?.type === 'd') add(here);
    walk((n, path) => { if (!n.mine) return; if (n.type === 'd') mine.push([n.at, path]); else files.set(over(path), (files.get(over(path)) || 0) + 1); });
    mine.sort((a, b) => b[0] - a[0]).forEach(([, path]) => add(path));
    // each keeps its place in the list for as long as it is there: its dots stay with it then
    const slots = state.slots = (state.slots || Object.keys(SHORT)).map((p) => (want.has(p) ? p : null));
    want.forEach((p) => { if (slots.includes(p)) return; const free = slots.indexOf(null); if (free < 0) slots.push(p); else slots[free] = p; });
    const short = (s) => ([...s].length > 12 ? `${[...s].slice(0, 11).join('')}…` : s);
    const folders = slots.map((p) => (p == null ? null : { name: SHORT[p] || p, text: SHORT[p] || short(p.replace(/^.*\//, '')), up: p ? slots.indexOf(over(p)) : null, files: files.get(p) || 0 }));
    const now = JSON.stringify(folders.length > 7 || folders.some((f) => f?.files) ? folders : null);
    if (now !== grown) { grown = now; window.Dust.remake(PAGE, { folders: JSON.parse(now) }); }
    const way = [];
    for (let p = here; ; p = over(p)) { way.push(SHORT[p] || p); if (!p) break; }
    window.Dust.hold(way, 0.45);
  }
  function shrink() { if (grown !== 'null') window.Dust?.remake?.(PAGE, { folders: null }); grown = 'null'; window.Dust?.hold?.(null); }

  /* ---------- keys ---------- */
  let hist = null, kept = '', cut = '', seek = null; // seek: Ctrl+R, { was, hit, below }
  const history = () => state.sh?.history || [];
  function older(d) { // up and down
    const l = history();
    if (hist == null) { hist = l.length; kept = input.value; }
    if (hist + d < 0 || hist + d > l.length) return;
    input.value = l[hist += d] ?? kept;
    input.setSelectionRange(input.value.length, input.value.length);
  }
  function complete() {
    if (!state.sh || waiting) return;
    const pos = input.selectionStart, { from, list } = state.sh.complete(input.value.slice(0, pos)), typed = input.value.slice(from, pos), put = (s) => input.setRangeText(s, from, pos, 'end');
    if (!list.length) return;
    if (list.length === 1) { put(input.value[pos] === ' ' ? list[0].trimEnd() : list[0]); return; }
    let same = list[0].trimEnd();
    list.forEach((l) => { while (!l.startsWith(same)) same = same.slice(0, -1); });
    if (same.length > typed.length) { put(same); return; }
    echo(prompt(), input.value); // nothing more in common: they are listed, in columns
    const names = list.map((l) => l.trim().replace(/\\(.)/g, '$1').replace(/^.*\/(?=.)/, '')), wide = Math.max(...names.map((s) => s.length)) + 2, rows = Math.ceil(names.length / Math.max(1, Math.floor(width() / wide)));
    print(Array.from({ length: rows }, (_, r) => `${names.filter((_, i) => i % rows === r).map((s) => s.padEnd(wide)).join('').trimEnd()}\n`).join(''));
    last = null;
  }
  // Ctrl+R: what you type is looked for in the lines before, from the last one back
  function search(back) {
    const l = history();
    if (!seek) { if (busy) return; seek = { was: input.value, hit: null, below: null }; input.value = ''; ask(touch.matches ? 'search: ' : '(reverse-i-search): '); } else if (back && seek.hit != null) seek.below = seek.hit;
    const q = input.value;
    let i = Math.min(seek.below ?? l.length, l.length);
    while (q && --i >= 0 && !l[i].includes(q));
    if (q && i >= 0) seek.hit = i; else if (!back) seek.hit = null;
    const hit = l[seek.hit ?? -1], from = hit?.indexOf(q);
    found.hidden = false;
    found.replaceChildren(...(hit == null ? [q ? 'no line before this one has that in it' : l.length ? 'type a few letters of a command you ran' : 'nothing to find yet: run something first'] : [hit.slice(0, from), make('mark', '', q), hit.slice(from + q.length)]));
    if (hit != null && !state.sought) { state.sought = true; check(); }
    down();
  }
  function stopSearch(take) { // with what it found, or with what stood there before
    const hit = history()[seek.hit ?? -1];
    input.value = take && hit != null ? hit : seek.was;
    seek = null;
    found.hidden = true;
    ask();
  }
  function interrupt() { // Ctrl+C
    ahead.length = 0;
    if (seek) stopSearch(false);
    if (waiting) { const w = waiting; waiting = null; echo('', `${input.value}^C`); input.value = ''; w.no(new state.sh.Stop()); return; }
    if (busy) { state.sh?.stop(); return; }
    echo(prompt(), `${input.value}^C`);
    input.value = '';
    state.have = '';
    hist = null;
    ask();
    down();
  }
  function endOfInput() { // Ctrl+D
    if (waiting) { const w = waiting; waiting = null; w.yes(null); } else if (state.have) interrupt(); else if (!busy) enter('exit');
  }
  function press(key) { // whether it was one of the keys a shell has
    const v = input.value, pos = input.selectionStart, back = v.slice(0, pos).replace(/\S+\s*$/, '').length;
    const to = { '^a': 0, '^e': v.length, '^u': 0, '^k': v.length, '^w': back, 'M-Backspace': back, 'M-b': back, 'M-f': pos + v.slice(pos).match(/^\s*\S*/)[0].length, '^d': Math.min(pos + 1, v.length) }[key];
    if (/^(Tab|Arrow(Up|Down)|\^[pn])$/.test(key) && seek) { stopSearch(true); return true; }
    if (key === 'Enter') { if (seek) stopSearch(true); const line = input.value; input.value = ''; enter(line); }
    else if (key === 'Tab') complete();
    else if (key === '^r') search(true);
    else if (key === '^c') interrupt();
    else if (key === '^d' && !v) endOfInput();
    else if (key === '^l') state.clear();
    else if (key === '^g' && seek) stopSearch(false);
    else if (key === 'Escape') { if (seek) stopSearch(false); else input.blur(); }
    else if (key === 'ArrowUp' || key === '^p') older(-1);
    else if (key === 'ArrowDown' || key === '^n') older(1);
    else if (key === 'PageUp' || key === 'PageDown') term.scrollBy(0, term.clientHeight * (key === 'PageUp' ? -0.9 : 0.9));
    else if (key === '^y') input.setRangeText(cut, pos, pos, 'end');
    else if (to != null) {
      const a = Math.min(pos, to), b = Math.max(pos, to), takes = /^(\^[ukwd]|M-Backspace)$/.test(key);
      if (takes && key !== '^d') cut = v.slice(a, b);
      if (takes) input.setRangeText('', a, b, 'end'); else input.setSelectionRange(to, to);
      if (takes && seek) search();
    } else return false;
    return true;
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing || e.metaKey) return;
    const letter = (window.Desk?.keyOf(e) ?? e.key).toLowerCase(), key = e.key.length > 1 ? (e.altKey ? 'M-' : '') + e.key : e.ctrlKey && !e.altKey ? `^${letter}` : e.altKey && !e.ctrlKey ? `M-${letter}` : '';
    arm(e.ctrlKey);
    if (!/^(Control|Shift|Alt|AltGraph|Meta|CapsLock)$/.test(e.key)) stopTyping();
    if (!key || (e.shiftKey && (key[0] === '^' || key === 'Tab'))) return;
    if (key === '^c' && (getSelection()?.toString() || input.selectionStart !== input.selectionEnd)) return; // that copies
    if (key === 'Tab' && !input.value.trim() && !seek) return; // with nothing typed it goes on to the next thing on the page
    if (press(key)) { e.preventDefault(); e.stopPropagation(); }
  });
  // A browser keeps Ctrl+W for itself and closes the tab. While Ctrl is down and there is something at the
  // prompt it asks first, and if you stay the word is gone, as you wanted
  const stay = (e) => { e.preventDefault(); setTimeout(() => { arm(false); press('^w'); }, 300); };
  const arm = (on) => window[on && input.value ? 'addEventListener' : 'removeEventListener']('beforeunload', stay);
  input.addEventListener('keyup', (e) => { if (e.key === 'Control') arm(false); });
  input.addEventListener('blur', () => arm(false));
  input.addEventListener('input', () => {
    const v = input.value, right = v.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—/g, '--'); // phones make them curly
    if (right !== v) { const end = v.length - input.selectionEnd; input.value = right; input.setSelectionRange(right.length - end, right.length - end); }
    if (seek) { seek.below = seek.hit = null; search(); }
  });
  input.addEventListener('paste', (e) => { // several lines run one after the other. What comes after the last one waits for you
    const text = (e.clipboardData?.getData('text/plain') || '').replace(/\r/g, '');
    if (!text.includes('\n') || seek) return;
    e.preventDefault();
    const l = (input.value.slice(0, input.selectionStart) + text).split('\n'), rest = l.pop() + input.value.slice(input.selectionEnd);
    input.value = '';
    l.forEach((line) => { enter(line); });
    input.value = rest;
  });
  term.addEventListener('mouseup', () => { if (!getSelection()?.toString()) input.focus({ preventScroll: true }); });
  addEventListener('resize', down, { signal });

  /* ---------- on a phone: the keys its keyboard hides, or hasn't got ---------- */
  for (const [text, key, name] of [['tab', 'Tab', 'Tab'], ['up', 'ArrowUp', 'The line before'], ['~'], ['/'], ['-'], ['|'], ['>'], ['$'], ['*'], ["'"], ['"'], ['^R', '^r', 'Ctrl+R: search'], ['^C', '^c', 'Ctrl+C: stop'], ['^D', '^d', 'Ctrl+D: end']]) {
    const b = button(text, name || text, () => {
      stopTyping();
      if (key) press(key); else { input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end'); if (seek) search(); }
    });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // the keyboard stays where it is
    keys.append(b);
  }
  function lift() { // so that they are just above the keyboard
    const v = window.visualViewport;
    if (!v || !touch.matches || document.activeElement !== input) return;
    const by = keys.getBoundingClientRect().bottom + 8 - v.offsetTop - v.height;
    let s = box.parentElement;
    while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
    if (by > 0) (s || document.scrollingElement).scrollBy({ top: by, behavior: 'instant' });
  }
  window.visualViewport?.addEventListener('resize', lift, { signal });

  /* ---------- "Show me" types it for you, "Start over" gives you a new disk ---------- */
  let typing = null;
  function stopTyping() {
    if (!typing) return;
    typing.off = true;
    typing = null;
    showMe.textContent = 'Show me';
    showMe.hidden = state.done.has(state.at);
  }
  showMe.addEventListener('click', async () => {
    if (typing) { stopTyping(); return; }
    const me = typing = { off: false }, pause = (ms) => new Promise((yes) => { setTimeout(yes, calm.matches ? 0 : ms); }), off = () => me.off || signal?.aborted;
    showMe.textContent = 'Stop';
    try { await load(); } catch { print('The shell didn’t load. Are you offline?\n', 'pr-bad'); stopTyping(); return; }
    if (seek) stopSearch(false);
    if (busy || state.have) { interrupt(); await pause(60); }
    const show = X[state.at].show();
    if (state.sh.cwd !== HOME && !/^(cd|mkdir (-p )?~)/.test(show[0])) show.unshift('cd');
    for (const line of show) {
      if (off()) break;
      const find = line.startsWith('^r'), text = find ? line.slice(2) : line;
      input.value = '';
      if (find) search();
      for (const c of text) { if (off()) break; input.value += c; if (find) search(); await pause(text.length > 30 ? 16 : 34); }
      await pause(280);
      if (off() || find) break;
      input.value = '';
      await enter(line);
      await pause(450);
    }
    if (typing === me) stopTyping();
  });
  let sure = 0;
  again.addEventListener('click', async () => {
    const calmly = () => { clearTimeout(sure); sure = 0; again.textContent = 'Start over'; };
    if (!sure) { sure = setTimeout(calmly, 3000); again.textContent = 'Sure? Press again'; return; }
    calmly();
    stopTyping();
    if (seek) stopSearch(false);
    ahead.length = 0;
    if (waiting) { waiting.no(new state.sh.Stop()); waiting = null; }
    state.done.clear();
    Object.assign(state, { have: '', sought: false, at: '1.1', slots: null });
    state.clear();
    if (state.sh) await start();
    shrink();
    draw();
    ask();
  });

  /* ---------- coming and going ---------- */
  input.value = state.draft;
  draw();
  ask();
  if (state.sh?.log.length) grow();
  requestAnimationFrame(down);
  const early = () => { load().catch(() => {}); }, near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); early(); } }, { rootMargin: '300px' });
  near.observe(term);
  input.addEventListener('focus', () => { early(); setTimeout(lift, 350); });
  signal?.addEventListener('abort', () => {
    near.disconnect();
    stopTyping();
    arm(false);
    clearTimeout(sure);
    if (seek) stopSearch(false);
    ahead.length = 0;
    if (waiting) { waiting.no(new state.sh.Stop()); waiting = null; }
    state.draft = input.value;
    shrink();
  });
})();
