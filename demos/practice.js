// demos/practice.js — the exercises on /resources/learn-linux/ and the terminal to do them in.
//
// The shell itself is practice-shell.js. It is fetched when the terminal comes near, and it
// notes down every command that ran. After each line the exercises look at that list and at
// the files, and tick themselves off. Its editor is mste.js, fetched when it is wanted. What
// you did stays until you leave the site.
//
// The words of the exercises are in the page, one <ol> for each chapter.

(() => {
  const box = document.getElementById('practice');
  if (!box) return;
  const $ = (s) => box.querySelector(s), signal = window.Desk?.page?.signal, calm = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(pointer: coarse)');
  const PAGE = '/resources/learn-linux/', HOME = '/home/mark', SANDBOX = `${HOME}/sandbox`;
  const term = $('.pr-term'), input = $('.pr-line input'), label = $('.pr-line label'), found = $('.pr-found'), note = $('.pr-note'), said = $('.pr-said'), showMe = $('.pr-show'), next = $('.pr-next'), again = $('.pr-again'), keys = $('.pr-keys');
  const make = (tag, cls, text) => { const el = document.createElement(tag); if (cls) el.className = cls; if (text != null) el.textContent = text; return el; };

  // the pages open in one window, so what you did is still there when you come back to this one, and what
  // was running then may still be
  //   have     the lines of a command that isn't finished
  //   ahead    lines that came before the shell was ready for them
  //   busy     something runs
  //   waiting  a command that reads what you type next: { yes, text, hidden, shell: the other machine's, when it's at its prompt }
  //   open     the file that is open in mste: { name, files, yes, no, ed }
  //   full     a program that has the screen to itself, as top does: { el, keys: those it hasn't read, yes, more: whether it wants clicks and F keys too, or 'all' or 'line' for less and more, which read nearly every key, has: which of its keys a phone gets a button for }
  const state = window.__practice ||= { done: new Set(), files: {}, at: '1.1', sh: null, out: null, have: '', draft: '', slots: null, ahead: [], busy: null, waiting: null, open: null, full: null };
  state.flush?.();
  if (state.out) $('.pr-out').replaceWith(state.out); else state.out = $('.pr-out');
  const { out } = state;

  /* ---------- what each exercise wants to see ----------
     test: whether it's done, going by the commands that ran and by the files
     note: what there is to say about it then
     show: the lines that do it, for "Show me", or { mste: a file, keys: what to press in it }, or { line, keys: what to press while it runs } */
  const plain = (s) => s.replace(/\x1b\[[\d;]*[mK]/g, ''), lines = (s) => plain(s).split('\n').map((l) => l.trim()).filter(Boolean);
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
  const full = (path, cwd) => (path[0] === '/' ? path : `${cwd}/${path}`), free = (name) => { let n = name; for (let i = 2; at(`${HOME}/${n}`); i++) n = name.replace('.', `${i}.`); return n; };
  const script = (e) => { // the script a command ran, if it did, and what the script was given
    const [name, ...rest] = e.argv, i = /^(ba)?sh$/.test(name) ? rest.findIndex((a) => !/^[-+]/.test(a)) : -1, n = e.node || (i < 0 ? null : at(full(rest[i], e.cwd)));
    return n?.type === '-' && !n.prog ? { node: n, text: n.data || '', args: rest.slice(i + 1) } : null;
  };
  const dated = (name) => { const d = new Date(), y = String(d.getFullYear()), [m, day] = [d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')), n = name.replace(/\D/g, ''); return [y, y.slice(2)].some((x) => [x + m + day, day + m + x, m + day + x].some((s) => n.includes(s))); };
  // chapter 08: what became of packages, one after the other: fetched, +htop, >htop when it ran, -htop
  const moves = () => state.sh.log.filter((e) => !e.code).flatMap((e) => e.did || [`>${e.argv[0]}`]), tried = () => moves().filter((m) => m[0] === '+').map((m) => m.slice(1)).find((n) => { let k = 0; for (const m of moves()) if (m === ['fetched', `+${n}`, `>${n}`, `-${n}`][k]) k++; return k === 4; });
  const came = (name) => (state.sh.log.find((e) => e.did?.includes(`+${name}`))?.did || []).filter((d) => d[0] === '+' && d !== `+${name}`).map((d) => d.slice(1)), and = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1');
  const arch = () => (state.sh.log.filter((e) => /^(pacman|apt|apt-get|dpkg)$/.test(e.argv[0])).pop()?.argv[0] === 'pacman'); // which of the two you use
  const filed = () => state.sh.log.filter((e) => !e.code && ((e.argv[0] === 'dpkg' && e.argv.some((a) => /^(-L|--listfiles)$/.test(a))) || (e.argv[0] === 'pacman' && /^-[QF]\w*l/.test(e.argv[1])))).map((e) => lines(e.out).map((l) => l.replace(/^\S+ (?=\/|usr)/, ''))).find((l) => l.length > 3);
  const looked = () => { // an editor that a search found, and that was looked up after it
    const found = new Map(); // and whether it was editors that were searched for
    for (const e of state.sh.log) {
      const [name, how = '', ...rest] = e.argv, apt = /^apt/.test(name), pac = name === 'pacman';
      if (e.code) continue;
      if ((apt && how === 'search') || (pac && /^-Ss/.test(how))) lines(e.out).forEach((l) => { const m = l.match(/^(?:core\/|extra\/)?([\w.+-]+)(?:\/| - | \S+-\d)/); if (m) found.set(m[1], found.get(m[1]) || /edit/i.test(rest.join(' '))); });
      else if ((apt && how === 'show') || (pac && /^-[SQ]i/.test(how))) { const hit = rest.find((n) => found.get(n) || (found.has(n) && /edit/i.test(state.sh.packages.list.get(n)?.about))); if (hit) return hit; }
    }
    return null;
  };
  // chapter 09: what became of a line, as ping example.com or headers markart.dev, and the site that dig and curl were both asked about
  const did = (e, what) => !e.code && e.did?.some((d) => what.test(d));
  const asked = () => { const names = state.sh.log.flatMap((e) => (/^(dig|host|nslookup)$/.test(e.argv[0]) && !e.code && e.did) || []).map((n) => n.replace(/^www\./, '')); return state.sh.log.flatMap((e) => (!e.code && e.did) || []).filter((d) => /^headers /.test(d)).map((d) => d.slice(8)).reverse().find((h) => names.includes(h.replace(/^www\./, ''))); };
  const topped = () => state.sh.log.find((e) => e.argv[0] === 'top' && e.by === 'mem' && !e.code);
  const old = (e) => e.argv[0] === 'find' && e.argv[e.argv.indexOf('-mtime') + 1] === '+7', text = (...rows) => rows.flatMap((r, i) => (i ? ['enter', r] : [r])); // as keys for mste
  const inTurn = (did, ...want) => did.reduce((k, d) => k + (k < want.length && want[k].test(d)), 0) === want.length; // whether they came one after the other, whatever was between them
  const pidOf = () => { // the PID that ps printed and that pgrep found too
    const seen = new Set(state.sh.log.filter((e) => /^(ps|grep)$/.test(e.argv[0])).flatMap((e) => lines(e.out)).map((l) => l.match(/^\S+\s+(\d+)\s/)?.[1]));
    return state.sh.log.filter((e) => /^(pgrep|pidof)$/.test(e.argv[0]) && !e.code).flatMap((e) => lines(e.out)).flatMap((l) => l.split(/\s+/)).find((p) => seen.has(p));
  };
  const X = {
    1.1: { test: () => ran(['whoami', 'id', 'who', 'echo', 'printenv'], (e, o) => /(^|\()mark\b/m.test(o)) && ran(['hostname', 'uname', 'cat', 'echo'], (e, o) => /\bpractice\b/.test(o)) && ran(['echo', 'printenv', 'cat', 'grep'], (e, o) => /\bbash\b/.test(o)), note: 'You’re mark, on a machine called practice, and the shell is bash.', show: () => ['whoami', 'hostname', 'echo $SHELL'] },
    1.2: { test: () => ran('man', (e) => e.argv.includes('ls')) && ran('ls', (e, o) => has(e, 'lh') && lines(o).length > 1), note: 'With -h a size is 4.6K, and without it 4630.', show: () => [{ line: 'man ls', keys: ['/human', 'enter', 'q'] }, 'ls -lh'] },
    1.3: { test: () => ran(['apropos', 'man'], (e, o) => /^d[uf] /m.test(o)), note: 'du is for files and directories, df for whole disks.', show: () => ['apropos usage'] },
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
    3.4: { test: () => some((n, path) => /\/sandbox\.tar\.gz$/.test(path) && /^\x1f/.test(n.data)) && ran('tar', (e, o) => e.argv.slice(1).some((a, i) => /^(--list|-?[a-z]*t[a-z]*)$/.test(a) && (!i || a[0] === '-')) && /sandbox\//.test(o)), note: 't lists what is in it. An x there would take it out.', show: () => [...sandbox(), 'cd', 'tar czf sandbox.tar.gz sandbox', 'tar tzf sandbox.tar.gz'] },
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
    7.1: { test: () => !!pidOf(), note: () => `${pidOf()} both times.${gave((l, e) => e.argv[0] === 'grep' && l.some((x) => / grep /.test(x))) ? ' The other line is grep itself: the word it looks for is in its own command.' : ''}`, show: () => ['ps aux | grep firefox', 'pgrep firefox'] },
    7.2: {
      test: () => ran('jobs') && state.sh.made.some((j) => inTurn(j.did, /^back$/, /^fg$/, /^(TSTP|STOP)$/, /^bg$/, /^(TERM|KILL|INT|HUP|QUIT)$/)),
      note: 'kill takes the number of a job, as %1, or a PID.',
      show: () => { const n = Math.max(0, ...state.sh.jobs.map((j) => j.n)) + 1; return ['sleep 200 &', 'jobs', { line: 'fg', keys: ['^z'] }, 'bg', `kill %${n}`, 'jobs']; },
    },
    7.3: { test: () => topped(), note: () => `It’s ${topped().first}, with ${topped().ram}% of it.`, show: () => [{ line: 'top', keys: ['M', 'q'] }] },
    7.4: { test: () => state.sh.log.some((e) => e.argv[0] === 'systemctl' && e.argv.some((a) => /^sshd?(\.service)?$/.test(a)) && /Active: /.test(e.out)), note: 'Active says whether it runs now, and enabled that it starts at every boot.', show: () => ['systemctl status sshd'] },
    7.5: { test: () => ran('journalctl', (e, o) => /Linux version/.test(o)) && ran('journalctl', (e, o) => /(^| )(-\w*p ?|--priority[= ])(0\.\.)?(err|3)\b/.test(e.argv.join(' ')) && o.trim()), note: 'The backup didn’t run: backup.service looks for its script in ~/bin, and it isn’t there. That one you could mend.', show: () => ['journalctl -b', 'journalctl -b -p err'] },
    8.1: { test: () => gave((l) => l.some((x) => /^ID(_LIKE)?=/.test(x))), note: 'ID_LIKE says which families it’s from. This one is made up and has both apt and pacman. A real one has one of them.', show: () => ['cat /etc/os-release'] },
    8.2: {
      test: () => !!tried(),
      note: () => { const name = tried(), l = came(name), still = l.filter((d) => state.sh.packages.have.has(d)); return !l.length ? `${name} needed nothing that wasn’t there already.` : still.length ? `${and(l)} came along with it, and ${still.length > 1 ? 'are' : 'is'} still here. sudo apt autoremove takes away what nothing needs any more.` : `${and(l)} came along with it, and went with it too.`; },
      show: () => (arch() ? ['sudo pacman -Syu htop', 'sudo pacman -Rns htop'] : ['sudo apt update', 'sudo apt install htop', 'sudo apt remove htop']).flatMap((line) => (/update/.test(line) ? [line] : /-Syu|install/.test(line) ? [{ line, says: ['y'] }, { line: 'htop', keys: ['t', 'q'] }] : [{ line, says: ['y'] }])),
    },
    8.3: { test: () => !!filed(), note: () => { const l = filed(), bin = l.find((f) => /^\/?usr\/s?bin\/./.test(f)); return bin ? `The program itself is ${bin.replace(/^(?=usr)/, '/')}, and the rest is what goes with it.` : 'There is no program in it: it’s for others to use.'; }, show: () => [arch() ? 'pacman -Ql tree' : 'dpkg -L tree'] },
    8.4: { test: () => !!looked(), note: () => `${looked()}: ${state.sh.packages.list.get(looked()).about}.`, show: () => (arch() ? ['pacman -Ss "text editor"', 'pacman -Si micro'] : ['apt search "text editor"', 'apt show micro']) },
    8.5: { test: () => ran('apt-mark', (e) => e.argv[1] === 'showmanual') || ran('apt', (e) => e.argv.includes('--manual-installed')) || ran('pacman', (e) => /^-Q\w*e/.test(e.argv[1]) || (/^-Q/.test(e.argv[1]) && e.argv.includes('-e')) || e.argv.includes('--explicit')), note: () => { const all = [...state.sh.packages.have.values()], n = all.filter((h) => !h.auto).length; return `${n} of the ${all.length} packages here. The other ${all.length - n} came because something needed them.`; }, show: () => [arch() ? 'pacman -Qe' : 'apt-mark showmanual'] },
    9.1: { test: () => ran('ip', (e, o) => /\b192\.168\.1\.42\/24\b/.test(o)) && ran('ip', (e, o) => /^default via /m.test(o)), note: 'inet 192.168.1.42/24 is the address, and default via 192.168.1.1 is the router.', show: () => ['ip -br addr', 'ip route'] },
    9.2: { test: () => after((e) => did(e, /^ping [\d.]+$/), (e) => did(e, /^ping .*[a-z]/)), note: 'Both answer, so the connection works, and so does DNS. If only the first one did, it would be DNS: no name could be looked up then.', show: () => ['ping -c 4 8.8.8.8', 'ping -c 4 example.com'] },
    9.3: { test: () => state.sh.log.some((e) => did(e, /^listening$/)) && state.sh.log.some((e) => did(e, /^owners$/)), note: 'sshd has port 22 and python3 has 8000. Without sudo you only see the names of your own programs: python3.', show: () => ['ss -tuln', 'sudo ss -tulpn'] },
    9.4: { test: () => !!asked(), note: () => (/^(markart\.dev|api\.github\.com)$/.test(asked()) ? 'These headers are real: your browser just asked for them. Only the address is made up.' : 'This shell can’t reach other sites, so it made that answer up, and the address too. Ask markart.dev and the headers are real.'), show: () => ['dig +short markart.dev', 'curl -I https://markart.dev'] },
    9.5: {
      test: () => state.sh.log.some((e) => did(e, /^key$/)) && state.sh.net.logins().some((l) => l.to === 'pi' && l.how === 'publickey' && l.what !== 'copy'),
      note: 'No password this time: pi found your key in its ~/.ssh/authorized_keys.',
      show: () => { const has1 = (path) => at(`${HOME}/.ssh/${path}`), known = / ?192\.168\.1\.50[ ,]/.test(has1('known_hosts')?.data || ''); return [...(has1('id_ed25519') ? [] : [{ line: 'ssh-keygen -t ed25519', says: ['', '', ''] }]), { line: 'ssh-copy-id mark@192.168.1.50', says: known ? ['raspberry'] : ['yes', 'raspberry'] }, { line: 'ssh mark@192.168.1.50', says: ['hostname', 'exit'] }]; },
    },
    10.1: {
      test() { // one script that says something else to each of the three
        const said = new Map();
        for (const e of state.sh.log) { const s = script(e); if (s?.args.length) said.set(s.node, { ...said.get(s.node), [e.asked]: plain(e.out + e.err).split(s.args[0]).join('').trim() }); }
        return [...said.values()].some((got) => got['-'] && got.d && got.none && new Set([got['-'], got.d, got.none]).size === 3);
      },
      note: '-f is for a file, -d for a directory, and -e for either.',
      show: () => { const f = free('check.sh'); return [{ mste: f, keys: text('#!/usr/bin/env bash', '', 'if [[ -d "$1" ]]; then', '    echo "$1 is a directory"', 'elif [[ -e "$1" ]]; then', '    echo "$1 is a file"', 'else', '    echo "$1 does not exist"', 'fi') }, `chmod +x ${f}`, `./${f} notes.txt`, `./${f} projects`, `./${f} nothing`]; },
    },
    10.2: {
      test() { // a loop renamed two or more, and left none out
        const moved = state.sh.log.filter((e) => e.argv[0] === 'mv' && !e.code && dated(e.argv[e.argv.length - 1].replace(/^.*\//, '')));
        return moved.some((e) => {
          const txt = inside(full(e.argv[e.argv.length - 1].replace(/[^/]*$/, ''), e.cwd), '-').filter((n) => n.endsWith('.txt'));
          return txt.length > 1 && txt.every(dated) && moved.filter((o) => o.line === e.line).length > 1 && [e.line, ...state.sh.log.filter((o) => o.line === e.line).map((o) => script(o)?.text)].some((t) => /\bfor\b/.test(t));
        });
      },
      note: 'Run it a second time and they get the date twice.',
      show: () => ['mkdir -p ~/sandbox/week', 'cd ~/sandbox/week', 'touch mon.txt tue.txt wed.txt', 'for f in *.txt; do mv "$f" "${f%.txt}-$(date +%F).txt"; done', 'ls'],
    },
    10.3: {
      test: () => some((n) => n.mine && /\bcount_lines\s*\(\s*\)|\bfunction\s+count_lines\b/.test(n.data)) && new Set(state.sh.log.filter((e) => {
        const f = e.argv[0] === 'count_lines' && e.argv[1] && at(full(e.argv[1], e.cwd)), n = (f?.data || '').split('\n').length - 1;
        return f && lines(e.out).some((l) => new RegExp(`(^|\\D)${n}(\\D|$)`).test(l));
      }).map((e) => e.argv[1])).size > 1,
      note: 'A function gives text back by printing it, and $(…) catches that.',
      show: () => { const f = free('lines.sh'); return [{ mste: f, keys: text('#!/usr/bin/env bash', '', 'count_lines() {', '    wc -l < "$1"', '}', '', 'for f in "$@"; do', '    echo "$f: $(count_lines "$f")"', 'done') }, `chmod +x ${f}`, `./${f} people.txt notes.txt access.log`]; },
    },
    10.4: {
      test: () => state.sh.log.some((e) => e.code && /unbound variable/.test(e.err) && /^\s*set\s+-(euo\s+pipefail|\w*u)/m.test(script(e)?.text)),
      note: 'It stopped right there. Without -u the name would have been empty, and the script would have gone on.',
      show() {
        if (at(`${HOME}/lines.sh`)) return [{ mste: 'lines.sh', keys: ['end', 'enter', 'set -euo pipefail', 'enter', 'echo "Hello, $nobody"'] }, 'bash lines.sh people.txt'];
        const f = free('strict.sh');
        return [{ mste: f, keys: text('#!/usr/bin/env bash', 'set -euo pipefail', '', 'echo "Hello, $nobody"', 'echo "This line is never reached"') }, `bash ${f}`];
      },
    },
    10.5: {
      test: () => state.sh.log.some((e) => old(e) && !e.argv.includes('-delete') && lines(e.out).length && lines(e.out).every((f) => !at(full(f, e.cwd)))) && state.sh.log.some((e) => e.script && old(e)) && state.sh.log.some((e) => e.script && e.argv[0] === 'tar' && !e.code),
      note: 'The newer ones are still there, and so is the one it just made.',
      show: () => ["find ~/backups -name '*.tar.gz' -mtime +7", { mste: 'backup.sh', keys: ['ctrl-w', 'show recent', 'enter', 'home', '# --- delete the old ones ---', 'enter', `find "$dest_dir" -name '*.tar.gz' -mtime +7 -delete`, 'enter', 'enter'] }, './backup.sh ~/Documents', 'ls ~/backups'],
    },
  };

  /* ---------- the exercises ---------- */
  const lists = [...box.querySelectorAll('.pr-list')], CH = lists.map((l) => Number(l.dataset.chapter)), ids = CH.flatMap((c) => [1, 2, 3, 4, 5].map((n) => `${c}.${n}`)), of = (c) => ids.filter((id) => id.startsWith(`${c}.`));
  const button = (text, name, click) => { const b = make('button', '', text); b.type = 'button'; b.setAttribute('aria-label', name); b.addEventListener('click', click); return b; };
  const chapters = lists.map((l, i) => button(l.dataset.chapter, '', () => go(of(CH[i]).find((id) => !state.done.has(id)) || `${CH[i]}.1`))), numbers = of(1).map((id, i) => button(String(i + 1), '', () => go(`${state.at.split('.')[0]}.${i + 1}`)));
  $('.pr-chapters').append(...chapters);
  $('.pr-numbers').append(...numbers);
  function go(id) { stopTyping(); state.at = id; draw(); grow(); }
  function draw() {
    const [c, n] = state.at.split('.').map(Number), done = state.done.has(state.at), x = X[state.at];
    lists.forEach((l, i) => { l.hidden = CH[i] !== c; [...l.children].forEach((li, k) => { li.hidden = k !== n - 1; }); });
    chapters.forEach((b, i) => {
      const all = of(CH[i]), got = all.filter((id) => state.done.has(id)).length;
      b.setAttribute('aria-pressed', CH[i] === c);
      b.setAttribute('aria-label', `Chapter ${CH[i]}, ${lists[i].dataset.name}: ${got} of ${all.length} done`);
      b.title = lists[i].dataset.name;
      b.style.setProperty('--got', got / all.length);
      if (CH[i] === c) Object.assign($('.pr-chapters').dataset, lists[i].dataset); // its number and its name, for the style sheet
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
    offer();
    $('.pr-count').textContent = state.done.size ? `${state.done.size} of ${ids.length} done` : `${ids.length} exercises`;
  }
  const offer = () => { showMe.hidden = !typing && (state.done.has(state.at) || !!state.open); }; // not while you are in mste yourself
  function check() {
    const { log } = state.sh || { log: [] };
    for (const e of log.slice(log.seen)) { const [f] = script(e)?.args || []; if (f) e.asked = at(full(f, e.cwd))?.type || 'none'; } // what a script was asked about, as it is right after
    log.seen = log.length;
    const got = ids.filter((id) => { if (state.done.has(id)) return false; try { return X[id].test(); } catch { return false; } });
    if (!got.length) return;
    got.forEach((id) => state.done.add(id));
    draw();
    said.textContent = got.map((id) => `Exercise ${id.split('.')[1]} of chapter ${id.split('.')[0]} is done.${id === state.at ? note.textContent.slice(1) : ''}`).join(' ');
    if (state.done.size === ids.length) print('That was the last of them. A real terminal is next.\n', 'tm-dim');
  }
  next.addEventListener('click', () => {
    const from = ids.indexOf(state.at);
    go([...ids.slice(from + 1), ...ids].find((id) => !state.done.has(id)));
    if (!touch.matches) input.focus({ preventScroll: true });
  });

  /* ---------- the screen ---------- */
  const INK = { '1;34': 'dir', '1;36': 'link', '1;32': 'run', '1;31': 'hit', '1;35': 'pic', '1;33': 'dev', '30;42': 'open', '30;46': 'at', '30;47': 'rev', 1: 'bold', 7: 'rev', 31: 'hit', 32: 'run', 33: 'dev', 34: 'blue', 35: 'name', 36: 'link', 30: 'dim', 90: 'dim', 91: 'hit', 92: 'run', 93: 'dev', 94: 'blue', 95: 'name', 96: 'link', 4: 'under', '5;7': 'cursor', '40;31;1': 'hit', '40;33;1': 'dev', '37;41': 'rev', '30;43': 'rev', '34;42': 'open', '37;44': 'rev' };
  function looks(codes) { // the classes for them. What isn't in the list is put together from what is
    if (INK[codes]) return `pr-${INK[codes]}`;
    const l = codes.split(';').map(Number), rest = l.filter((n) => n !== 4 && n !== 7), all = rest.join(';');
    return l.some((n) => n === 38 || n === 48) ? '' : [...l.filter((n) => n === 4 || n === 7), ...(INK[all] ? [all] : rest)].filter((n) => INK[n]).map((n) => `pr-${INK[n]}`).join(' ');
  }
  function inked(text) { // the colours of a terminal, \x1b[…m, as spans
    const bits = document.createDocumentFragment();
    let cls = '';
    text.split(/\x1b\[([\d;]*)m/).forEach((s, i) => { if (i % 2) cls = looks(s); else if (s) bits.append(cls ? make('span', cls, s) : s); });
    return bits;
  }
  // What is printed goes on the screen once a frame, since a loop can print a lot. The line that isn't
  // finished yet is a piece of its own: a \r starts it again, and a question stays in front of its answer
  const KEEP = 3000; // lines
  let last = null, tail = '', end = make('span'), fresh = '', soon = 0; // last: the piece that is being added to, tail: the text of that line and end: its place, fresh: what isn't on the screen yet
  function settle(text) { // as a terminal shows it: \r goes back to the start of the line and \b one letter
    if (!/[\r\b\x07]|\x1b\[[\d;?]*[A-Zac-ln-z]/.test(text)) return text;
    return text.replace(/\x07|\x1b\[[\d;?]*[A-JL-Zac-ln-z]/g, '').split('\n').map((l) => {
      const cells = [];
      let i = 0, pen = '';
      for (const c of l.match(/\x1b\[\d*K|\x1b\[[\d;]*m|[^]/gu) || []) if (c === '\r') i = 0; else if (c === '\b') i = Math.max(0, i - 1); else if (c.endsWith('K') && c.length > 1) cells.length = Math.min(cells.length, i); else if (c.length > 2) pen += c; else { cells[i++] = pen + c; pen = ''; }
      return cells.join('') + pen;
    }).join('\n');
  }
  function flush() {
    cancelAnimationFrame(soon);
    soon = 0;
    if (!fresh) return;
    const all = tail + fresh, cut = all.lastIndexOf('\n') + 1, rows = settle(all.slice(0, cut)).split('\n').slice(-KEEP);
    [tail, fresh] = [all.slice(cut), ''];
    end.remove();
    for (let i = 0; i < rows.length; i += 300) { // in pieces, for the oldest to go one at a time
      const more = i + 300 < rows.length, some = rows.slice(i, i + 300);
      if (!last || last.lines > 300) { out.append(last = make('div')); last.lines = 0; }
      last.append(inked(some.join('\n') + (more ? '\n' : '')));
      last.lines += some.length - !more;
    }
    end.replaceChildren(inked(settle(tail)));
    if (tail) last.append(end);
    let n = 0;
    for (const el of [...out.children].reverse()) if ((n += el.lines || 1) > KEEP) el.remove();
    down();
  }
  function finish() { flush(); [last, tail, end] = [null, '', make('span')]; } // the next thing begins on a line of its own
  function print(text, cls) {
    if (!text) return;
    if (cls) { finish(); out.append(make('div', cls, text)); down(); return; }
    fresh += text;
    if (fresh.length > 1e6) fresh = fresh.slice(-5e5); // nobody is looking: the page is in the background
    soon ||= requestAnimationFrame(flush);
  }
  const down = () => { term.scrollTop = term.scrollHeight; };
  const parts = (prompt) => { // on a phone who and where goes, unless it's somebody else or the other machine
    const [, name, at, dir, end] = prompt.match(/^([\w.-]+)@([\w-]+):(.*?)([$#] ?)$/) || [], who = name === 'mark' ? 'pr-who' : 'pr-who is-else';
    if (!name) return [inked(settle(prompt))];
    return [...(at === 'practice' ? [make('span', who, name), make('span', 'pr-who', '@practice'), make('span', who, ':')] : [make('span', who, `${name}@`), make('span', 'pr-far', `${at}:`)]), make('span', 'tm-prompt', dir), end];
  };
  function echo(before, line) {
    finish();
    const p = make('div');
    p.setAttribute('aria-live', 'off'); // you know what you typed: a screen reader starts at the answer
    p.append(...parts(before), line);
    out.append(p);
  }
  const there = () => state.waiting?.shell; // the shell on the other machine, while you are at its prompt
  const prompt = () => (there() ? state.waiting.text : state.have ? '> ' : state.sh?.prompt() ?? 'mark@practice:~$ ');
  const ask = (text = state.waiting ? state.waiting.text : state.busy ? '' : prompt()) => { label.replaceChildren(...parts(text)); input.classList.toggle('pr-secret', !!state.waiting?.hidden); };
  const letter = () => { const ruler = term.appendChild(make('span', 'pr-ruler', '0'.repeat(20))), { width: w, height: h } = ruler.getBoundingClientRect(); ruler.remove(); return [w / 20, h]; }; // how big one is
  function room(long) { // in letters, across and down. long: there will be a bar at the side
    if (long) term.style.overflowY = 'scroll';
    const [w, h] = letter(), { paddingTop, paddingBottom } = getComputedStyle(term), across = out.clientWidth;
    term.style.overflowY = '';
    return [Math.floor(across / w) || 80, Math.floor((term.clientHeight - parseFloat(paddingTop) - parseFloat(paddingBottom)) / h) || 24];
  }
  const width = () => room()[0];

  /* ---------- the shell ---------- */
  let loading = null;
  const fetched = (src) => new Promise((yes, no) => { const s = make('script'); s.src = src; s.async = false; s.onload = yes; s.onerror = () => { s.remove(); no(new Error('offline')); }; document.head.append(s); }), once = (src) => (state.files[src] ||= fetched(src).catch((e) => { delete state.files[src]; throw e; }));
  function load() {
    return loading ||= (async () => {
      await Promise.all(box.dataset.shell.split(' ').map(once)); // the shell and its parts, in this order
      if (!state.sh) await start();
    })().catch((e) => { loading = null; throw e; });
  }
  async function start() { // the shell may be older than this page: what it calls is looked up in state each time
    const sh = window.practiceShell({ tty: (s) => state.print(s), clear: () => state.clear(), read: (how) => state.read(how), edit: (...a) => state.edit(...a), screen: (...a) => state.screen(...a), width: () => state.width(), changed: () => state.changed(), exit: () => state.print('That closed the shell. This is a new one.\n', 'tm-dim') });
    await sh.ready;
    state.sh = sh;
    state.since = Date.now();
    if (claimed) grow();
  }
  Object.assign(state, {
    print, flush, width, room, one, show, paint,
    clear() { cancelAnimationFrame(soon); soon = 0; fresh = ''; finish(); out.replaceChildren(); },
    read: ({ hidden, shell, more, until } = {}) => new Promise((yes) => { // a line for a program, or for the shell of another machine. until: a promise, for when nobody waits for it any more
      flush();
      const me = state.waiting = { yes, text: shell ? (more ? '> ' : shell.prompt()) : tail, hidden, shell };
      if (shell) finish(); else { end.remove(); tail = ''; }
      ask();
      if (shell) { hist = null; check(); grow(); }
      down();
      until?.then(() => { if (state.waiting !== me) return; state.waiting = null; if (me.text && !shell) echo(me.text, ''); if (hidden) input.value = ''; ask(''); yes(null); });
      answer();
    }),
    async edit(name, files) {
      if (!window.mste) await fetched(box.dataset.editor);
      if (!files) return window.mste.VERSION;
      return new Promise((yes, no) => { state.open = { name, files, yes, no, ed: null }; state.show(); });
    },
    screen(more, has = 'qMPh', back = more) { // for a program that draws all of it. back: what was there comes back after it
      const me = { el: null, keys: [], yes: null, more, has, back, typing: false, beyond: null, rows: [] };
      if (more === 'all') state.paint(me, ''); // there is no bar at the side any more then, so the size is right
      return {
        type: (on) => state.type(me, on),
        size: () => state.room(more === 'line'), draw: (text, beyond, now) => { Object.assign(me, { beyond, has: now || me.has }); state.paint(me, text); }, // beyond: whether there is more text above and below, now: the keys that make sense now
        key: (ms) => new Promise((yes) => { // the next one you press, or null when that takes too long
          if (me.keys.length) { yes(me.keys.shift()); return; }
          const t = ms && setTimeout(() => me.yes?.(null), ms);
          me.yes = (k) => { clearTimeout(t); me.yes = null; yes(k); };
        }),
        close: (keep) => { if (keep) me.back = false; if (state.full === me) state.paint(null); }, // keep: what it shows stays
      };
    },
    changed() { // a process came or went, maybe by itself
      clearTimeout(state.soon);
      state.soon = setTimeout(() => { if (!state.busy && !state.have && !seek) ask(); grow(); }, 160);
    },
    settled() { finish(); hist = null; ask(prompt()); if (state.held) said.textContent = 'Back at the prompt'; state.held = false; check(); grow(); down(); },
  });
  function paint(me, text) { // what top shows. The last of it stays, and the shell goes on below. htop and watch leave the screen as it was. me: null when it's over
    const now = me && state.full !== me;
    if (now) { finish(); out.append(me.el = make('div', 'pr-full is-on')); }
    if (!me && state.full) { if (state.full.typing) input.value = ''; if (state.full.back) state.full.el.remove(); else state.full.el.classList.remove('is-on'); }
    if (now || !me) state.full = me;
    if (text) state.held = true;
    filled();
    if (!me) return;
    ask('');
    me.el.setAttribute('aria-live', me.more === 'line' && !me.typing ? 'polite' : 'off');
    me.el.replaceChildren(inked(text));
    if (me.more === 'all' && !me.typing) { // a screen reader hears the rows that are new
      const rows = plain(text).split('\n').map((l) => l.trim()).filter(Boolean), more = rows.filter((l) => !me.rows.includes(l));
      if (more.length) said.textContent = more.join('\n');
      me.rows = rows;
    }
    down();
  }
  const pager = () => typeof state.full?.more === 'string'; // less, man or more
  let own = ''; // the keys that have a button because it wants them
  const PLAIN = input.getAttribute('aria-label');
  function filled() {
    const { full } = state, list = pager() ? Object.entries(full.has) : [], name = !full ? PLAIN : full.typing ? 'A line for the program. Enter sends it, Escape drops it' : 'Keys for the program. q quits';
    if (input.getAttribute('aria-label') !== name) input.setAttribute('aria-label', name);
    term.classList.toggle('is-full', !!full);
    term.classList.toggle('is-line', full?.more === 'line');
    keys.classList.toggle('is-typing', !!full?.typing);
    if (list.length && own !== String(list)) {
      own = String(list);
      keys.querySelectorAll('.pr-own').forEach((b) => b.remove());
      keys.prepend(...list.map(([key, what]) => knob([key.replace(/^\^./, (s) => s.toUpperCase()), '', `${key}: ${what}`, key])));
      keys.scrollLeft = 0;
    }
    keys.querySelectorAll('.pr-top').forEach((b) => { b.hidden = b.matches('.pr-own') ? !pager() : pager() || !full?.has.includes(b.textContent); });
  }
  // A program wants to be typed to, or doesn't any more: on a phone the keyboard comes up, and goes again when it wasn't there before.
  // GAP is in front of what it writes, for a backspace to have something to take away
  const GAP = '\u200b';
  state.type = (me, on = true) => {
    if (typeof me.more === 'string') { me.typing = on; sofar = input.value = on && touch.matches ? GAP : ''; filled(); }
    if (!touch.matches) return;
    if (on) { me.up ??= document.activeElement === input; input.focus({ preventScroll: true }); } else { if (!me.up) input.blur(); me.up = null; }
  };
  const feed = (key) => { const { full } = state; if (full.yes) full.yes(key); else full.keys.push(key); };
  function answer() {
    const { waiting: w, ahead } = state;
    if (!w || !ahead.length) return;
    const line = ahead.shift();
    state.waiting = null;
    if (w.hidden) print(w.text); else echo(w.text, line); // a password isn't shown, and nor is that Enter
    ask('');
    w.yes(line);
  }
  async function enter(line) {
    const { ahead } = state;
    ahead.push(line);
    if (state.waiting) { answer(); return; }
    if (state.busy) return;
    const me = state.busy = {};
    while (ahead.length && state.busy === me) await state.one(ahead.shift());
    if (state.busy === me) state.busy = null;
  }
  async function one(line) {
    const more = !!state.have;
    let sh = null;
    echo(prompt(), line);
    state.have = more ? `${state.have}\n${line}` : line;
    ask(state.sh ? '' : '… ');
    down();
    try {
      try { await load(); ({ sh } = state); } catch { state.ahead.length = 0; state.have = ''; print('The shell didn’t load. Are you offline? Enter tries again.\n', 'pr-bad'); return; }
      try { await sh.run(state.have, more); if (state.sh === sh) state.have = ''; } catch (e) {
        if (e instanceof sh.More || state.sh !== sh) return;
        state.have = '';
        state.print(`That was too much for this practice shell: ${e.message}\n`, 'pr-bad');
        console.error(e);
      }
    } finally { if (!sh || state.sh === sh) state.settled(); } // on the page as it is now: you may have left and come back. And not when you started over
  }

  /* ---------- mste, in the place of the terminal's lines until it's closed ---------- */
  let editor = null, frame = null;
  function show() {
    const { open } = state, typed = document.activeElement === input;
    frame = window.mste.frame();
    frame.addEventListener('keydown', stopTyping);
    term.append(frame);
    term.classList.add('is-editing');
    editor = window.mste.live(frame, {
      signal, fill: true,
      open: () => (open.ed ||= new window.mste.Editor(open.files, open.name, () => [18, 80])),
      left() {
        const inside = frame.contains(document.activeElement);
        hide();
        if (inside) input.focus({ preventScroll: true });
        open.yes();
      },
    });
    if (typed) editor.field.focus({ preventScroll: true });
    editor.field.addEventListener('focus', () => { setTimeout(lift, 350); });
    offer();
  }
  function hide() {
    frame.remove();
    term.classList.remove('is-editing');
    state.open = editor = frame = null;
    offer();
  }

  /* ---------- the dust: the disk as a tree, with what is in the directory you are in, and the way there lit ---------- */
  const SHORT = { '': '/', '/bin': 'bin', '/etc': 'etc', '/home': 'home', '/var': 'var', '/home/mark': 'mark', '/var/log': 'log' }, over = (path) => path.replace(/\/[^/]*$/, '');
  const here = () => { const { net } = state.sh, on = net?.on(); return (on && net.machine(on).shell) || state.sh; }; // the machine you are on, which may be pi
  const real = (path, n = 0) => path.split('/').filter(Boolean).reduce((way, p) => { // where it really is, if a symlink is on the way
    if (p === '.' || p === '..') return p === '.' ? way : over(way);
    const to = `${way}/${p}`, l = to in SHORT ? null : here().look(to);
    return l?.type === 'l' && n < 9 ? real(l.to[0] === '/' ? l.to : `${way}/${l.to}`, n + 1) : to;
  }, '');
  let grown = 'null';
  const gone = () => !!signal?.aborted, grow = () => { if (window.Dust?.ok && state.sh && !gone()) ({ 7: processes, 8: packages, 9: network }[state.at.split('.')[0]] || directories)(); };
  function directories() {
    const sh = here(), cwd = real(sh.cwd), kids = (path) => sh.look(`${path}/`)?.kids, want = new Set(Object.keys(SHORT)), mine = [], files = new Map();
    const add = (path) => { const way = []; for (let p = path; !want.has(p); p = over(p)) way.push(p); if (want.size + way.length < 16) way.forEach((p) => want.add(p)); }; // more than that would be too small to read
    if (kids(cwd)) add(cwd);
    walk((n, path) => { if (!n.mine) return; if (n.type === 'd') mine.push([n.at, path]); else files.set(over(path), [...(files.get(over(path)) || []), path].slice(0, 9)); }, sh.disk);
    mine.sort((a, b) => b[0] - a[0]).forEach(([, path]) => add(path));
    // elsewhere only your own files show. Where you are it's what ls would print, the first sixteen, with the directories before the files
    const all = [...(kids(cwd) || [])].filter(([name, n]) => (name[0] !== '.' || n.mine) && !want.has(`${cwd}/${name}`)).map(([name]) => `${cwd}/${name}`).sort((a, b) => a.localeCompare(b, 'en')), open = all.filter(kids);
    files.set(cwd, [...open.map((path) => `${path}/`), ...all.filter((path) => !open.includes(path))].slice(0, 16));
    // each keeps its place in the list for as long as it is there: its dots stay with it then
    const slots = placed(want, Object.keys(SHORT));
    const folders = slots.map((p) => (p == null ? null : { name: SHORT[p] || p, text: SHORT[p] || short(p.replace(/^.*\//, '')), up: p ? slots.indexOf(over(p)) : null, files: files.get(p) || [] }));
    const way = [];
    for (let p = cwd; ; p = over(p)) { way.push(SHORT[p] || p); if (!p) break; }
    way[0] += '/'; // with all that is in it
    plant(folders, way);
  }
  const short = (s, most = 12) => ([...s].length > most ? `${[...s].slice(0, most - 1).join('')}…` : s);
  const placed = (want, first) => {
    const slots = state.slots = (state.slots?.[0] === first[0] ? state.slots : first).map((p) => (want.has(p) ? p : null));
    want.forEach((p) => { if (slots.includes(p)) return; const free = slots.indexOf(null); if (free < 0) slots.push(p); else slots[free] = p; });
    return slots;
  };
  const TOP = Object.entries(SHORT).map(([path, name], i, all) => ({ name, up: path ? all.findIndex(([p]) => p === over(path)) : null, files: [] })); // as it is before the shell has one
  let tree = TOP, lit = null, told = '', word = '', shown = ''; // what is in the dust now, what of it is lit by itself, what you point at in it or in the terminal, and what is lit now
  function plant(folders, way) {
    const now = JSON.stringify(folders);
    [tree, lit] = [folders, way];
    if (now !== grown) { grown = now; window.Dust.remake(PAGE, { folders: JSON.parse(now) }).then(() => { if (gone()) return; shown = ''; hold(); look(); }); }
    hold();
  }
  // In chapter 07 it's the tree of the processes: what your shell started, what that is in, and as much of the rest as can still be read
  function processes() {
    const { procs, comm, doing } = here(), all = [...procs.values()], name = (p) => `pid-${p.pid}`, text = (p) => short(comm(p).replace(/^systemd-|^gnome-(?=t)|-$/g, '')), want = new Set([1]);
    const shell = all.find((p) => p.typed), under = (p, top) => p && (p === top || under(procs.get(p.ppid), top)), mine = all.filter((p) => under(p, shell)).slice(-9);
    const add = (p) => { for (let q = p; q && !want.has(q.pid); q = procs.get(q.ppid)) want.add(q.pid); };
    const wide = (pid) => Math.max([...text(procs.get(pid))].length + 1.8, all.filter((p) => p.ppid === pid && want.has(p.pid)).reduce((n, p) => n + wide(p.pid), 0)); // in letters, as the shape makes room for them
    mine.forEach(add);
    for (const p of [...all.filter((q) => q.share || q.task), ...['sshd', 'crond', 'python3'].flatMap((n) => all.filter((q) => comm(q) === n)), ...all].filter((q) => !q.kernel)) if (!want.has(p.pid)) { const was = new Set(want); add(p); if (wide(1) > 33 || want.size > 15) { want.clear(); was.forEach((x) => want.add(x)); } }
    const slots = placed(want, [1]), folders = slots.map((pid) => { const p = procs.get(pid); return p ? { name: name(p), text: text(p), up: pid === 1 ? null : slots.indexOf(p.ppid), files: [] } : null; });
    plant(folders, mine.filter((p) => doing(p) !== 'T').map(name)); // what is stopped goes dark
  }
  // In chapter 08 it's what was installed by name, and below it what only came for that. What you put there yourself is lit
  function packages() {
    const { have, neededBy, list } = here().packages, kids = (n) => list.get(n).deps.filter((d) => have.get(d)?.auto && neededBy(d).length === 1), mine = [...have].filter(([, h]) => h.at > state.since).sort((a, b) => b[1].at - a[1].at).map(([n]) => n);
    const up = new Map([['', null]]), asked = [...have].filter(([, h]) => !h.auto).map(([n]) => n), wide = (n) => Math.max([...short(n)].length + 1.8, [...up].filter(([, p]) => p === n).reduce((sum, [k]) => sum + wide(k), 0));
    const add = (n, under) => { up.set(n, under); if (wide('') > 33 || up.size > 15) { up.delete(n); return; } kids(n).forEach((d) => { if (!up.has(d)) add(d, n); }); };
    [...mine.filter((n) => asked.includes(n)), 'mste', 'man-db', 'tree', 'sudo', 'nano', ...asked].forEach((n) => { if (asked.includes(n) && !up.has(n)) add(n, ''); });
    const slots = placed(new Set(up.keys()), ['']), folders = slots.map((n) => (n == null ? null : { name: `pack-${n}`, text: n ? short(n) : 'packages', up: n ? slots.indexOf(up.get(n)) : null, files: [] }));
    plant(folders, ['pack-', ...mine.map((n) => `pack-${n}`)]);
  }
  // In chapter 09 it's the network: this machine and pi behind the router, and the sites you talked to. The way of the last packet is lit, and pi while you are on it
  function network() {
    const ways = state.sh.net.ways(), on = state.sh.net.on(), up = new Map([['internet', null], ['router', 'internet'], ['practice', 'router'], ['pi', 'router']]), last1 = ways[0] || ['practice'], letters = (n) => [...short(n, 14)].length + 1.8;
    let wide = letters('practice') + letters('pi');
    for (const w of ways) { const site = w[3]; if (site && wide + letters(site) <= 42 && up.size < 8) { up.set(site, 'internet'); wide += letters(site); } }
    const slots = placed(new Set(up.keys()), ['internet']), folders = slots.map((n) => (n == null ? null : { name: `net-${n}`, text: short(n, 14), up: up.get(n) ? slots.indexOf(up.get(n)) : null, files: [] }));
    plant(folders, [...new Set(['practice', ...last1, ...(on ? ['router', on] : [])])].map((n) => `net-${n}`));
  }
  function shrink() { if (grown !== 'null') window.Dust?.remake?.(PAGE, { folders: null }); [grown, tree, lit, shown] = ['null', TOP, null, '']; window.Dust?.hold?.(null); }

  /* ---------- the other way round: point at a part of the tree and it is named, click it and the shell goes
     there, by typing what you would have typed. While the terminal is on screen the tree is only the shell's.
     Before that the lines of the page about a part are marked too, as on every page ---------- */
  const root = document.documentElement, dust = document.getElementById('dust'), roomy = () => root.classList.contains('desk'), LONG = Object.fromEntries(Object.entries(SHORT).map(([path, name]) => [name, path || '/']));
  const FOR = { '/': 'the root directory', '/bin': 'essential user commands (ls, cp, …)', '/boot': 'the kernel and bootloader files', '/dev': 'device files (disks, terminals, /dev/null)', '/etc': 'system-wide configuration files', '/home': 'users’ personal directories', '/home/mark': 'your stuff lives here', '/lib': 'shared libraries', '/media': 'auto-mounted removable drives', '/mnt': 'manually mounted filesystems', '/opt': 'optional/third-party software', '/proc': 'live kernel & process info (virtual)', '/root': 'the root user’s home directory', '/run': 'runtime data since last boot', '/sbin': 'system admin commands', '/srv': 'data served by the system (web, ftp)', '/sys': 'kernel & hardware info (virtual)', '/tmp': 'temporary files (often cleared on reboot)', '/usr': 'most installed programs and their files', '/var': 'variable data: logs, caches, mail, databases', '/var/log': 'logs' }; // the guide's own words, from its chapter 02
  const quoted = (s) => s.replace(/[\s\\'"|;&<>()$`*?[\]{}#~!]/g, '\\$&');
  // says: what stands beside the pointer. words: how it can be written in a line, first the way you would. line(): what a click types
  function about(name) {
    const sh = state.sh && here(), on = state.sh?.net?.on(), [, kind, id] = name.match(/^(pid|pack|net)-(.*)$/) || [];
    if (kind && !sh) return null; // it starts over
    if (kind === 'pid') { const p = sh.procs.get(Number(id)); return p && { says: `PID ${id}: ${short(p.args.join(' '), 60)}`, words: [id, sh.comm(p), p.args[0]], line: () => `ps -fp ${id}` }; }
    if (kind === 'pack') {
      const { have, list } = sh.packages, byName = [...have.values()].filter((h) => !h.auto).length;
      return id ? { says: `${id}: ${list.get(id).about}`, words: [id], line: () => `${arch() ? 'pacman -Qi' : 'apt show'} ${id}` } : { says: `${byName} installed by name, ${have.size - byName} that came with them`, words: [], line: () => (arch() ? 'pacman -Qe' : 'apt-mark showmanual') };
    }
    if (kind === 'net') {
      const known = (at('/etc/hosts')?.data || '').split('\n').map((l) => l.split(/\s+/)).find((l) => l.indexOf(id) > 0)?.[0], ip = id === 'router' ? '192.168.1.1' : state.sh.net.machine(id)?.card.addrs.find((a) => !a.v6)?.ip || known, to = { router: ip, internet: '8.8.8.8' }[id] || id;
      return { says: id === 'internet' ? 'the wider internet' : ip ? `${id}, ${ip}` : id, words: [to, ip, id], line: () => (id === (on || 'practice') ? 'ip -br addr' : `ping -c 4 ${to}`) };
    }
    const path = LONG[name] || name.replace(/(.)\/$/, '$1'), cwd = sh?.cwd ?? HOME, home = sh?.vars.get('HOME') ?? HOME, node = sh?.look(path);
    const words = [...(cwd !== '/' && path.startsWith(`${cwd}/`) ? [quoted(path.slice(cwd.length + 1)).replace(/^-/, './-')] : []), ...(path === home ? ['~'] : path.startsWith(`${home}/`) ? [`~/${quoted(path.slice(home.length + 1))}`] : []), quoted(path)];
    return {
      says: `${on ? `${on}:` : ''}${path}${node?.type === 'l' ? ` → ${node.to}` : ''}${FOR[path] ? `: ${FOR[path]}` : ''}`, words,
      line() {
        if (!sh || sh.look(`${path}/`)) return sh && real(cwd) === real(path) ? 'ls' : `cd ${words[0]}`;
        const text = (sh.look(real(path))?.data || '').slice(0, 2e4), [across, high] = room(), rows = text.split('\n').reduce((sum, l) => sum + Math.max(1, Math.ceil(l.length / across)), 0);
        return `${!text || /[\0-\x08\x0e-\x1a\x1c-\x1f\x7f\ufffd]/.test(text) ? 'file' : rows > high - 2 ? 'less' : 'cat'} ${words[0]}`;
      },
    };
  }
  function route(name) { // what is on the way there: from the top of the tree, or in the network from the machine you are on
    const up = (n) => { const way = []; for (let d = tree.find((f) => f && (f.name === n || f.files.includes(n))); d; d = tree[d.up]) way.push(d.name); return way; }, way = up(name);
    if (!name.startsWith('net-')) return [way[0] === name ? `${name}/` : name, ...way];
    const from = up(`net-${state.sh?.net.on() || 'practice'}`), meet = way.find((n) => from.includes(n));
    return [...way.slice(0, way.indexOf(meet) + 1), ...from.slice(0, from.indexOf(meet))];
  }
  // and from the words of the terminal: the part of the tree each is about, or the nearest that shows of what it is in
  const WORD = /(?:\\.|[^\s\\@:='"|;&<>()])+/g;
  function partOf(text) {
    const spot = (p) => [SHORT[p], p, `${p}/`].find((n) => n && tree.some((d) => d && (d.name === n || d.files.includes(n)))), sh = state.sh && here();
    if (!sh || !text) return '';
    const host = text.replace(/^\/\//, '').replace(/\/.*$/, ''); // of an address
    if (/^(pid|pack|net)-/.test(tree[0].name)) return tree.find((d) => d && about(d.name)?.words.some((w) => w === text || w === host))?.name || '';
    const plain = text.replace(/\\(.)/g, '$1').replace(/^~(?=\/|$)/, sh.vars.get('HOME') ?? HOME), path = (plain[0] === '/' ? plain : `${sh.cwd}/${plain}`).replace(/\/+$/, '');
    let p = real(over(path)) + path.slice(over(path).length), found = spot(p) || spot(p = real(path)); // a link itself, before what it leads to
    while (!found && p && sh.look(path)) found = (p = over(p)) && spot(p);
    return found || '';
  }
  function wordAt({ target, clientX: x, clientY: y }) { // in what the terminal says, or in the exercise
    const at = [out, $('.pr-task')].some((el) => el.contains(target)) && (document.caretPositionFromPoint?.(x, y) || document.caretRangeFromPoint?.(x, y)), node = at && (at.offsetNode || at.startContainer), i = at && (at.offset ?? at.startOffset);
    if (node?.nodeType !== 3) return '';
    const from = node.data.lastIndexOf('\n', i - 1) + 1, m = [...node.data.slice(from).split('\n', 1)[0].matchAll(WORD)].find((w) => from + w.index <= i && i <= from + w.index + w[0].length), r = document.createRange();
    if (!m) return '';
    r.setStart(node, from + m.index);
    r.setEnd(node, from + m.index + m[0].length);
    return [...r.getClientRects()].some((b) => x > b.left - 4 && x < b.right + 4 && y > b.top - 4 && y < b.bottom + 4) ? m[0].replace(/(\w)[.,?]+$/, '$1') : '';
  }
  function hold() { // lit is what you point at, or else what the line you type is about, or else where you are
    if (!window.Dust?.ok || gone()) return;
    const typed = seek || (state.waiting && !there()) ? [] : (input.value.match(WORD) || []).slice(1), names = told || word ? [told || word] : [...new Set(typed.map(partOf))].filter(Boolean);
    const now = names.length ? [names.flatMap(route), 0.3] : [lit, 0.45];
    if (shown !== (shown = JSON.stringify(now))) window.Dust.hold(...now);
  }
  const paging = () => here().jobs.find((j) => j.front)?.procs.some((p) => /^(less|more|man)$/.test(here().comm(p))); // whether what has the screen only shows a text: q leaves that, and nothing is lost
  const listens = () => !state.open && (!state.full || paging()) && (!state.waiting || !!there()); // whether the shell would hear a click. Not over an editor, over top or over a question: that waits for your answer
  const mentions = [...document.querySelectorAll('article [data-dust]')]; // the lines about a part. With etc/ they still light etc, but the dust doesn't answer with them
  let claimed = false, inSight = false; // the tree is only the shell's now, the terminal is on screen
  function take(on) {
    if (on !== claimed) mentions.forEach((el) => { el.dataset.dust = el.dataset.dust.split(' ').map((n) => (on ? `${n}/` : n.slice(0, -1))).join(' '); });
    claimed = on;
  }
  const onDust = (e) => e.target.matches?.('#dust, html, body, main') && !root.classList.contains('bare');
  function partAt(e) {
    const { scene, asked } = window.Dust.info(), name = onDust(e) && scene === PAGE && asked === PAGE && window.Dust.under(e.clientX, e.clientY);
    return name && (roomy() || !mentions.some((el) => el.dataset.dust.split(' ').includes(name))) ? name : ''; // on a phone a tap on what the page is about goes to its lines
  }
  let mouse = null, aim = ' ', aiming = 0; // where the pointer is, and at what: a part of the tree and one that a word is about
  function look() { // also when it stays where it is and the tree has changed
    const at = mouse && !mouse.buttons, name = at ? partAt(mouse) : '', other = at && !name ? partOf(wordAt(mouse)) : '';
    dust.classList.toggle('goes', !!name && (!state.sh || listens()));
    if (aim === (aim = `${name} ${other}`)) return;
    clearTimeout(aiming);
    aiming = setTimeout(tell, name || other ? 60 : 140, name, other); // not every part the pointer runs over
  }
  function tell(name, other = '') {
    const it = name && about(name);
    [told, word] = [it ? name : '', other];
    window.Desk?.tip?.(it ? it.says : '', mouse);
    hold();
  }
  async function visit(name) {
    if (typing?.name === name) return; // a double click
    if (typing) { stopTyping(); input.value = ''; } // that was typed by the page, not by you
    if (seek) stopSearch(false);
    const me = typing = { off: false, name }, off = () => me.off || gone(), stop = () => { if (typing === me) stopTyping(); };
    const seen = () => { const { left, top, bottom } = term.getBoundingClientRect(); return [top + 16, bottom - 16].every((y) => term.contains(document.elementFromPoint(left + 16, y))); };
    if (!touch.matches) input.focus({ preventScroll: true });
    if (!seen()) { term.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' }); for (let i = 0; i < 40 && !seen() && !off(); i++) await nap(30); }
    try { await load(); } catch { print('The shell didn’t load. Are you offline?\n', 'pr-bad'); stop(); return; }
    for (let i = 0; i < 6 && state.full && listens() && !off(); i++) { feed(i % 3 === 1 ? 'esc' : 'q'); await nap(60); } // out of less: its help or a search may be open
    const it = !off() && !state.full && listens() && about(name);
    if (!it) { stop(); return; }
    down();
    if (input.value.trim() || ((!state.busy || there()) && prompt() === '> ')) { // you have begun a line: it goes into that, and Enter is yours
      const { value, selectionEnd: i } = input, [, before = '', begun] = value.slice(0, i).match(/^(.*[\s=:<>|;&("'])?(.*)$/), whole = begun && (before.trim() || /[/~]/.test(begun)) && it.words.find((w) => w.startsWith(begun));
      if (it.words[0]) input.setRangeText(`${whole ? whole.slice(begun.length) : `${begun && ' '}${it.words[0]}`}${/^\S/.test(value.slice(i)) ? ' ' : ''}`, i, i, 'end');
      stop();
      return;
    }
    const line = it.line();
    input.value = '';
    for (const c of line) { if (off()) return; input.value += c; await pause(Math.min(30, 420 / line.length)); }
    await pause(200);
    while (!off() && state.busy && !there()) { // something still runs: this is for after that, unless it asks you something meanwhile
      if (state.waiting) { input.value = ''; stop(); }
      await nap(40);
    }
    if (off()) return;
    input.value = '';
    enter(line);
    stop();
  }
  if (window.Dust?.ok) {
    let press = [0, 0, null];
    const watch = new IntersectionObserver((l) => { take(inSight = l.at(-1).intersectionRatio >= 0.6); if (claimed) state.changed(); }, { threshold: 0.6 }), on = (what, fn) => addEventListener(what, fn, { signal, capture: true, passive: true });
    watch.observe(term);
    on('pointermove', (e) => { if (e.pointerType !== 'touch') { mouse = e; look(); } });
    root.addEventListener('pointerleave', () => { mouse = null; look(); }, { signal });
    on('pointerdown', (e) => { press = [e.clientX, e.clientY, document.activeElement]; });
    on('click', (e) => { // before the dust itself hears of it, or it would go to the page's lines
      if (!onDust(e)) return;
      const turned = Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5, name = turned ? '' : (e.pointerType !== 'touch' && told && aim === `${told} ` && told) || partAt(e); // with a mouse the one the label says, though the tree may have turned a little since
      if (turned && roomy() && term.contains(press[2])) press[2].focus({ preventScroll: true }); // you turn the tree and type on
      if (!name || (state.sh && !listens())) return;
      take(true);
      visit(name).finally(() => take(inSight));
    });
    signal?.addEventListener('abort', () => { watch.disconnect(); clearTimeout(aiming); take(false); dust.classList.remove('goes'); if (told) window.Desk?.tip?.(); if (typing?.name) input.value = ''; }); // half of a command isn't yours to find again
  }

  /* ---------- keys ---------- */
  let hist = null, kept = '', cut = '', seek = null; // seek: Ctrl+R, { was, hit, below }
  const history = () => (there() || state.sh)?.history || [];
  function older(d) { // up and down
    const l = history();
    if (hist == null) { hist = l.length; kept = input.value; }
    if (hist + d < 0 || hist + d > l.length) return;
    input.value = l[hist += d] ?? kept;
    input.setSelectionRange(input.value.length, input.value.length);
  }
  function complete() {
    if (!state.sh || (state.waiting && !there())) return;
    const pos = input.selectionStart, { from, list } = (there() || state.sh).complete(input.value.slice(0, pos)), typed = input.value.slice(from, pos), put = (s) => input.setRangeText(s, from, pos, 'end');
    if (!list.length) return;
    if (list.length === 1) { put(input.value[pos] === ' ' ? list[0].trimEnd() : list[0]); return; }
    let same = list[0].trimEnd();
    list.forEach((l) => { while (!l.startsWith(same)) same = same.slice(0, -1); });
    if (same.length > typed.length) { put(same); return; }
    echo(prompt(), input.value); // nothing more in common: they are listed, in columns
    const names = list.map((l) => l.trim().replace(/\\(.)/g, '$1').replace(/^.*\/(?=.)/, '')), wide = Math.max(...names.map((s) => s.length)) + 2, rows = Math.ceil(names.length / Math.max(1, Math.floor(width() / wide)));
    print(Array.from({ length: rows }, (_, r) => `${names.filter((_, i) => i % rows === r).map((s) => s.padEnd(wide)).join('').trimEnd()}\n`).join(''));
    finish();
  }
  // Ctrl+R: what you type is looked for in the lines before, from the last one back
  function search(back) {
    const l = history();
    if (!seek) { if (state.busy && !there()) return; seek = { was: input.value, hit: null, below: null }; input.value = ''; ask(touch.matches ? 'search: ' : '(reverse-i-search): '); } else if (back && seek.hit != null) seek.below = seek.hit;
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
    const { waiting: w } = state;
    state.ahead.length = 0;
    if (seek) stopSearch(false);
    if (w?.shell) { state.waiting = null; echo(w.text, `${input.value}^C`); input.value = ''; ask(''); w.yes('\x03'); return; }
    if (w) { if (!w.hidden) { echo(w.text, `${input.value}^C`); w.text = ''; ask(); } input.value = ''; state.sh.stop(); return; } // the shell says when it's over: passwd, for example, goes on asking
    if (state.busy) { if (!state.full) print('^C\n'); state.sh?.stop(); return; }
    echo(prompt(), `${input.value}^C`);
    input.value = '';
    state.have = '';
    hist = null;
    ask();
    down();
  }
  function suspend() { // Ctrl+Z stops what is in front, until fg or bg
    const { waiting: w, full } = state;
    if (w?.shell) return;
    if (!state.sh?.pause()) { if (!w && !full) print('^Z'); return; }
    if (full) { paint(null); full.yes?.(null); return; }
    print(w ? `${w.text}${w.hidden ? '' : input.value}^Z` : '^Z');
    if (!w) return;
    state.waiting = null;
    input.value = '';
    ask('');
    w.yes(undefined);
  }
  function endOfInput() { // Ctrl+D
    const { waiting: w } = state;
    if (w?.shell) { finish(); out.append(last = make('div')); last.append(...parts(w.text)); last.lines = 0; } else if (w) print(w.text);
    if (w) { state.waiting = null; ask(''); w.yes(null); } else if (state.have) interrupt(); else if (!state.busy) enter('exit');
  }
  function press(key) { // whether it was one of the keys a shell has
    const v = input.value, pos = input.selectionStart, back = v.slice(0, pos).replace(/\S+\s*$/, '').length;
    const to = { '^a': 0, '^e': v.length, '^u': 0, '^k': v.length, '^w': back, 'M-Backspace': back, 'M-b': back, 'M-f': pos + v.slice(pos).match(/^\s*\S*/)[0].length, '^d': Math.min(pos + 1, v.length) }[key];
    if (/^(Tab|Arrow(Up|Down)|\^[pn])$/.test(key) && seek) { stopSearch(true); return true; }
    if (key === 'Enter') { if (seek) stopSearch(true); const line = input.value; input.value = ''; enter(line); }
    else if (key === 'Tab') complete();
    else if (key === '^r') search(true);
    else if (key === '^c') interrupt();
    else if (key === '^z' && state.busy) suspend();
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
  // a key as less and more read it: esc, left or ^f, and esc and then v for Alt+V. Nothing for those that are the browser's, and for Ctrl+C and Ctrl+Z
  function taken(e) {
    const alt = e.altKey && !e.ctrlKey && !e.getModifierState('AltGraph'), k = window.Desk?.keyOf(e) ?? e.key;
    if (e.key.length > 1) return !e.ctrlKey && !e.altKey && /^(Enter|Escape|Backspace|Delete|Home|End|Arrow\w+|Page\w+)$/.test(e.key) && [e.key.replace('Escape', 'esc').replace('Arrow', '').toLowerCase()];
    if (e.ctrlKey && !e.altKey) return !e.shiftKey && /^[a-z]$/i.test(k) && !/[cvz]/i.test(k) && [`^${k.toLowerCase()}`];
    return alt ? ['esc', k] : [state.full.typing ? e.key : k];
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing || e.metaKey) return;
    const all = pager() && taken(e);
    if (all) { e.preventDefault(); e.stopPropagation(); stopTyping(); all.forEach(feed); return; }
    if (state.full && !pager() && !e.ctrlKey && !e.altKey) { // top reads one key at a time
      const k = /^(Enter|Escape|Backspace|Arrow(Up|Down)|Page(Up|Down)|Home|End|F([1-9]|10))$/.test(e.key) ? (state.full.more || !/^F\d/.test(e.key)) && e.key.replace('Escape', 'esc').replace('Arrow', '').toLowerCase() : e.key.length === 1 && (window.Desk?.keyOf(e) ?? e.key);
      if (!k) return;
      e.preventDefault();
      e.stopPropagation();
      stopTyping();
      feed(k);
      return;
    }
    const letter = (window.Desk?.keyOf(e) ?? e.key).toLowerCase(), key = e.key.length > 1 ? (e.altKey ? 'M-' : '') + e.key : e.ctrlKey && !e.altKey ? `^${letter}` : e.altKey && !e.ctrlKey ? `M-${letter}` : '';
    arm(e.ctrlKey);
    if (!/^(Control|Shift|Alt|AltGraph|Meta|CapsLock)$/.test(e.key)) stopTyping();
    if (!key || (e.shiftKey && (key[0] === '^' || key === 'Tab')) || (pager() && !/^\^[cz]$/.test(key))) return;
    if (key === '^c' && (getSelection()?.toString() || input.selectionStart !== input.selectionEnd)) return; // that copies
    if (key === 'Tab' && !input.value.trim() && !seek) return; // with nothing typed it goes on to the next thing on the page
    if (press(key)) { e.preventDefault(); e.stopPropagation(); hold(); }
  });
  box.addEventListener('keydown', (e) => { // after Show me a button has the keys. q and Escape would close the page then, and are meant for what has the screen
    const key = window.Desk?.keyOf(e) ?? e.key;
    if (!state.full || e.target === input || !(key === 'q' || (key === 'Escape' && pager())) || e.ctrlKey || e.altKey || e.metaKey) return;
    e.preventDefault();
    e.stopPropagation();
    stopTyping();
    input.focus({ preventScroll: true });
    feed(key === 'q' ? key : 'esc');
  });
  // A browser keeps Ctrl+W for itself and closes the tab. While Ctrl is down and there is something at the
  // prompt it asks first, and if you stay the word is gone, as you wanted
  const stay = (e) => { e.preventDefault(); setTimeout(() => { arm(false); press('^w'); }, 300); };
  const arm = (on) => window[on && input.value ? 'addEventListener' : 'removeEventListener']('beforeunload', stay);
  input.addEventListener('keyup', (e) => { if (e.key === 'Control') arm(false); });
  input.addEventListener('blur', () => arm(false));
  let sofar = ''; // what a phone's keyboard wrote while less is typed to. It may change a whole word later, so what is different now counts
  input.addEventListener('input', () => {
    if (state.full?.typing && sofar) {
      const now = input.value;
      let same = 0;
      while (same < sofar.length && sofar[same] === now[same]) same++;
      for (let i = same; i < sofar.length; i++) feed('backspace');
      [...now.slice(same)].forEach(feed);
      sofar = now || (input.value = GAP);
      return;
    }
    if (state.full) { [...input.value].forEach(feed); input.value = ''; return; } // on a phone
    const v = input.value, right = v.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/—/g, '--'); // phones make them curly
    if (right !== v) { const end = v.length - input.selectionEnd; input.value = right; input.setSelectionRange(right.length - end, right.length - end); }
    if (seek) { seek.below = seek.hit = null; search(); }
    hold();
  });
  input.addEventListener('paste', (e) => { // several lines run one after the other. What comes after the last one waits for you
    const text = (e.clipboardData?.getData('text/plain') || '').replace(/\r/g, '');
    if (!text.includes('\n') || seek || state.full) return;
    e.preventDefault();
    const l = (input.value.slice(0, input.selectionStart) + text).split('\n'), rest = l.pop() + input.value.slice(input.selectionEnd);
    input.value = '';
    l.forEach((line) => { enter(line); });
    input.value = rest;
  });
  term.addEventListener('mouseup', () => { if (!state.open && !getSelection()?.toString() && !(state.full?.more && touch.matches)) input.focus({ preventScroll: true }); });
  term.addEventListener('click', (e) => { // htop has things to click on, and is told which letter that was
    const { full } = state;
    if (full?.more !== true || getSelection()?.toString()) return;
    const { left, top } = full.el.getBoundingClientRect(), [w, h] = letter();
    stopTyping();
    feed(`@${Math.floor((e.clientX - left) / w)},${Math.floor((e.clientY - top) / h)}`);
  });
  addEventListener('resize', down, { signal });
  const sizes = new ResizeObserver(() => { if (pager()) state.full.yes?.('resize'); });
  sizes.observe(term);
  // The wheel, or a finger, moves the text in less by lines. When there is none that way the page moves, as it does anywhere else
  const reads = (d) => state.full?.more === 'all' && !state.full.typing && !!state.full.beyond?.[d > 0 ? 1 : 0];
  let pull = null; // { mine: whether it's for less, px: how far since the last line, at }
  function pulled(px) {
    const h = letter()[1], n = Math.trunc((pull.px += px) / h);
    pull.px -= n * h;
    if (state.full) for (let i = Math.min(30, Math.abs(n)); i--;) feed(n > 0 ? 'down' : 'up');
  }
  term.addEventListener('wheel', (e) => {
    if (e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (!pull || e.timeStamp - pull.at > 250) pull = { mine: reads(e.deltaY), px: 0 };
    pull.at = e.timeStamp;
    if (!pull.mine || !e.cancelable) return;
    e.preventDefault();
    stopTyping();
    pulled(e.deltaY * (e.deltaMode ? letter()[1] : 1));
  }, { passive: false });
  let finger = null;
  term.addEventListener('touchstart', (e) => { const [t] = e.touches; pull = null; finger = e.touches.length === 1 ? [t.clientX, t.clientY] : null; }, { passive: true });
  term.addEventListener('touchmove', (e) => {
    if (!finger) return;
    const [t] = e.touches, dy = finger[1] - t.clientY;
    pull ||= { mine: Math.abs(dy) > Math.abs(finger[0] - t.clientX) && reads(dy), px: 0 };
    if (!pull.mine || !e.cancelable) return;
    e.preventDefault();
    stopTyping();
    finger[1] = t.clientY;
    pulled(dy);
  }, { passive: false });

  /* ---------- on a phone: the keys its keyboard hides, or hasn't got ---------- */
  const knob = ([text, key, name, its]) => { // its: the key that less and more get for it
    const b = button(text, name || text, () => {
      stopTyping();
      if (its && !state.full) return;
      if (/^[/&]$/.test(its)) { state.full.up ??= document.activeElement === input; input.focus({ preventScroll: true }); } // a phone only brings its keyboard while your finger asks for it
      if (its === 'h') keys.scrollLeft = 0; // out of the help is q, and that's at the start
      if (its) feed(its); else if (editor) editor.press([{ Tab: 'tab', ArrowUp: 'up' }[key] || text]); else if (key) press(key); else if (state.full) feed(text); else { input.setRangeText(text, input.selectionStart, input.selectionEnd, 'end'); if (seek) search(); }
    });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // the keyboard stays where it is
    b.className = its ? 'pr-top pr-own' : key === '' ? 'pr-top' : text[0] === '^' ? 'pr-ctrl' : key ? '' : 'pr-sign'; // top: for top and mtr. ctrl: mste has its own
    return b;
  };
  keys.append(...[['q', '', 'q: quit'], ['M', '', 'M: sort by memory'], ['P', '', 'P: sort by processor'], ['p', '', 'p: pause'], ['n', '', 'n: names or numbers'], ['r', '', 'r: start again'], ['h', '', 'h: help'], ['tab', 'Tab', 'Tab'], ['up', 'ArrowUp', 'The line before'], ['~'], ['/'], ['-'], ['|'], ['>'], ['$'], ['*'], ["'"], ['"'], ['^R', '^r', 'Ctrl+R: search'], ['^C', '^c', 'Ctrl+C: stop'], ['^Z', '^z', 'Ctrl+Z: pause'], ['^D', '^d', 'Ctrl+D: end'], ...[...'&%[]{}();=#!'].map((c) => [c])].map(knob));
  function lift() { // so that they are just above the keyboard
    const v = window.visualViewport;
    if (!v || !touch.matches || (document.activeElement !== input && (!editor || document.activeElement !== editor.field))) return;
    const by = keys.getBoundingClientRect().bottom + 8 - v.offsetTop - v.height;
    let s = box.parentElement;
    while (s && !(s.scrollHeight > s.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(s).overflowY))) s = s.parentElement;
    if (by > 0) (s || document.scrollingElement).scrollBy({ top: by, behavior: 'instant' });
  }
  window.visualViewport?.addEventListener('resize', lift, { signal });

  /* ---------- "Show me" types it for you, "Start over" gives you a new disk ---------- */
  let typing = null;
  const nap = (ms) => new Promise((yes) => { setTimeout(yes, ms); }), pause = (ms) => nap(calm.matches ? 0 : ms);
  function stopTyping() {
    if (!typing) return;
    typing.off = true;
    typing = null;
    showMe.textContent = 'Show me';
    offer();
  }
  const NAMED = /^(enter|end|home|up|down|ctrl-\w)$/;
  showMe.addEventListener('click', async () => {
    if (typing) { const { name } = typing; stopTyping(); if (name == null) { if (state.full && !touch.matches) input.focus({ preventScroll: true }); return; } } // else it was a click in the dust that typed
    const me = typing = { off: false }, off = () => me.off || gone();
    showMe.textContent = 'Stop';
    try { await load(); } catch { print('The shell didn’t load. Are you offline?\n', 'pr-bad'); stopTyping(); return; }
    if (seek) stopSearch(false);
    const leave = async () => { for (let i = 0; i < 6 && pager() && !off(); i++) { feed(i % 3 === 1 ? 'esc' : 'q'); await nap(60); } }; // Ctrl+C isn't enough for less
    await leave();
    if ((state.busy && !there()) || state.have) { interrupt(); await pause(60); await leave(); }
    for (let i = 0; i < 3 && there() && !off(); i++) { enter('exit'); await pause(300); } // home from pi first
    const show = X[state.at].show();
    if (state.sh.cwd !== HOME && !/^(cd|mkdir (-p )?~)/.test(show[0]) && state.at[0] !== '7') show.unshift('cd');
    for (const step of show) {
      if (off()) break;
      const line = step.mste ? `mste ${step.mste}` : step.line || step, find = line.startsWith('^r'), text = find ? line.slice(2) : line;
      input.value = '';
      if (find) search();
      for (const c of text) { if (off()) break; input.value += c; if (find) search(); hold(); await pause(text.length > 30 ? 16 : 34); }
      await pause(280);
      if (off() || find) break;
      input.value = '';
      const ran = enter(line);
      for (const word of step.says || []) { // the answer to what it asks
        while (state.busy && !state.waiting && !off()) await new Promise((yes) => { setTimeout(yes, 20); });
        await pause(900);
        if (off() || !state.waiting) break;
        for (const c of word) { if (off()) break; input.value += c; await pause(34); }
        await pause(300);
        if (off()) break;
        input.value = '';
        enter(word);
      }
      if (step.mste) {
        while (!editor && state.busy && !off()) await new Promise((yes) => { setTimeout(yes, 20); });
        for (const c of [...step.keys, 'ctrl-s', 'ctrl-x'].flatMap((k) => (NAMED.test(k) ? [k] : [...k]))) {
          if (off() || !editor) break;
          if (/^ctrl/.test(c)) await pause(500);
          if (!off()) editor?.press([c]);
          await pause(14);
        }
        if (off()) break; // the file stays open, and is yours from here
      } else for (const key of step.keys || []) {
        while (state.busy && !off() && !(key[0] === '^' ? state.sh.jobs.some((j) => j.front) : state.full)) await new Promise((yes) => { setTimeout(yes, 20); });
        await pause(1200);
        if (off() || !state.busy) break;
        if (key[0] === '^') press(key); else for (const c of NAMED.test(key) ? [key] : key) { if (off()) break; feed(c); await pause(70); }
      }
      await ran;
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
    if (state.open) hide();
    if (state.full) paint(null);
    const had = state.sh;
    had?.end();
    state.sh = loading = null;
    state.done.clear();
    Object.assign(state, { have: '', sought: false, at: '1.1', slots: null, ahead: [], busy: null, waiting: null });
    state.clear();
    if (had) await load().catch(() => {});
    shrink();
    if (claimed) grow();
    draw();
    ask();
  });

  /* ---------- coming and going ---------- */
  input.value = state.draft;
  if (state.full?.typing) sofar = input.value;
  draw();
  ask();
  state.sh?.rest(false);
  if (state.sh?.log.length) grow();
  if (state.open) show();
  filled();
  requestAnimationFrame(down);
  const early = () => { load().catch(() => {}); }, near = new IntersectionObserver((l) => { if (l.some((e) => e.isIntersecting)) { near.disconnect(); early(); } }, { rootMargin: '300px' });
  near.observe(term);
  input.addEventListener('focus', () => { early(); setTimeout(lift, 350); });
  signal?.addEventListener('abort', () => {
    near.disconnect();
    sizes.disconnect();
    stopTyping();
    arm(false);
    clearTimeout(sure);
    if (seek) stopSearch(false);
    clearTimeout(state.soon);
    state.sh?.rest(true); // a loop you left running takes a break until you are back
    frame?.remove(); // state.open keeps the file, with what you typed
    editor = null;
    state.draft = input.value;
    shrink();
  });
})();
