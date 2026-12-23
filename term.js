// term.js — the terminal on the home page is a (tiny) working shell.
// Type `help`. Tab completes, ↑/↓ walk history, Ctrl+R searches it, Ctrl+L clears.
// It only knows about this site: ls, cd, open, cat, grep, tree, git log, cal,
// man, wal, dust, fortune, cowsay, snake, blackjack and a few jokes.

(() => {
  const input = document.getElementById('term-input');
  const out = document.getElementById('term-out');
  const Desk = window.Desk;
  if (!input || !out || !Desk) return;

  const scroller = input.closest('.in'); // the side of the page it stands in
  const win = input.closest('.term');     // gets .term-on (wider, solid) while it has something to show
  const fetchBlock = win.parentNode.querySelectorAll('.fetch-body > .fetch-cmd:first-child, .fetch');
  const reduce = Desk.reduceMotion;

  /* ---------- what the "filesystem" holds ---------- */
  const slugOf = (href) => href.split('/').filter(Boolean).pop();
  const S = Desk.SITE;
  const projects = S.PROJECTS.map(([href, name, desc]) => ({ href, slug: slugOf(href), name, desc }));
  const research = S.RESEARCH.map(([href, name, desc]) => ({ href, slug: slugOf(href), name, desc }));
  const pages = S.PAGES.map(([href, name, desc]) => ({ href, slug: `${name}.md`, name, desc }));
  const WORKSPACES = ['about', 'projects', 'research', 'activity', 'elsewhere', 'contact'];
  const everything = [...projects, ...research, ...pages];
  const FOLDERS = { __proto__: null, projects, research, elsewhere: pages };

  // a path from the home folder however it was written: ~/projects/, ./projects, /home/mark/projects
  const bare = (path) => path.toLowerCase().replace(/^(~|\/home\/mark)(?=\/|$)/, '').replace(/^\/+/, '').replace(/^(\.\.?(\/|$))+/, '').replace(/\/+$/, '');
  const named = (path) => { const n = bare(path).split('/').pop().replace(/\.md$/, ''); return everything.find((f) => f.slug.replace(/\.md$/, '') === n); };
  const findFile = (arg) => {
    let a = arg.toLowerCase().replace(/\/+$/, '').replace(/\/readme\.md$/, '').replace(/\.md$/, '');
    a = a.split('/').pop(); // any path to it will do, also the ones ls and grep print
    if (!/[a-z0-9]/.test(a)) return null;
    return everything.find((f) => f.slug.replace(/\.md$/, '') === a)
      || everything.find((f) => f.slug.startsWith(a))
      || everything.find((f) => f.name.toLowerCase().includes(a));
  };

  /* ---------- output ---------- */
  // on small screens the terminal is as long as what it says, and the page scrolls
  const scrollDown = () => {
    if (Desk.roomy()) { scroller.scrollTop = scroller.scrollHeight; return; }
    // the prompt just above the keyboard, but never past the command you typed
    const r = input.getBoundingClientRect(), v = window.visualViewport, over = r.bottom + 14 - (v ? v.offsetTop + v.height : innerHeight);
    if (over <= 0 && r.top > 64) return;
    const top = [...out.querySelectorAll('.fetch-cmd')].pop()?.getBoundingClientRect().top ?? 0;
    scrollBy({ top: session || over < 0 ? over : Math.max(0, Math.min(over, top - 64)), behavior: 'instant' });
  };
  let failed = false; // for &&, || and $?
  function line(text = '', cls = '') {
    if (cls === 'err') failed = true;
    const p = document.createElement('p');
    p.className = `term-o ${cls}`.trim();
    p.textContent = text;
    out.appendChild(p);
    return p;
  }
  // letters that make a picture: a screen reader gets the words instead
  const drawing = (p, text) => { p.setAttribute('role', 'img'); p.setAttribute('aria-label', text); };
  function echo(cmd) {
    listed?.remove();
    const p = document.createElement('p');
    p.className = 'fetch-cmd';
    p.innerHTML = '<span class="p-user">mark@portfolio</span> <span class="p-path">~</span> <span class="p-sym">❯</span> ';
    p.append(document.createTextNode(cmd));
    out.appendChild(p);
  }
  function links(items, label = (f) => f.slug) {
    const p = document.createElement('p');
    p.className = 'term-o term-ls';
    items.forEach((f) => {
      const a = document.createElement('a');
      a.className = 'term-link';
      a.href = f.href;
      a.textContent = label(f);
      a.title = f.desc || f.name;
      p.appendChild(a);
    });
    out.appendChild(p);
  }
  // a command to press instead of typing it; one that ends in a space waits at the prompt for the rest
  function runButton(label, cmd = label) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'term-link', textContent: label });
    b.addEventListener('click', () => {
      if (cmd.endsWith(' ')) { input.value = cmd; scrollDown(); } else run(cmd);
      if (Desk.roomy() || cmd.endsWith(' ')) input.focus({ preventScroll: Desk.roomy() });
    });
    return b;
  }
  function table(rows) {
    const dl = document.createElement('dl');
    dl.className = 'term-o term-table';
    rows.forEach(([k, v]) => {
      const dt = document.createElement('dt'); dt.textContent = k;
      const dd = document.createElement('dd'); dd.textContent = v;
      dl.append(dt, dd);
    });
    out.appendChild(dl);
  }

  function openPage(f) {
    line(`opening ${f.href} …`, 'dim');
    scrollDown();
    const go = () => {
      Desk.visit(f.href);
    };
    setTimeout(go, reduce.matches ? 0 : 260);
  }

  /* ---------- commands ---------- */
  const history = [];
  let hIdx = 0;

  // every shape the dust knows, by the last part of its address: glare → /glare/
  const shapes = () => new Map((window.Dust?.names || []).filter((n) => n !== '404' && n !== '/start/' && n !== 'table').map((n) => [n.split('/').filter(Boolean).pop(), n]));

  const COMMANDS = {
    help(args) {
      table([
        ['ls [-l] [dir]', 'list projects, research or pages (-l adds dates)'],
        ['cd <dir>', 'jump to a section (cd projects)'],
        ['open <name>', 'open a project or write-up (or just type its name)'],
        ['cat <file>', 'a quick summary (cat mste, cat about.md)'],
        ['tree · git log', 'the whole site as a tree · my latest commits'],
        ['cal [month] [year]', 'a calendar in the heatmap’s colours (cal may, cal 2026)'],
        ['grep <words>', 'search the text of every page (grep sanitizer)'],
        ['man markart', 'the manual for this site'],
        ['fastfetch', 'the system info again'],
        ['wal [-p | -l | -s | name]', 'new wallpaper · picker · list · share link · set one'],
        ['dust <name>', 'turn the dust into something else (dust glare)'],
        ['theme [light | dark]', 'switch between light and dark'],
        ['snake · blackjack', 'snake (arrows / wasd / hjkl) · my Rust blackjack, same rules'],
        ['fortune · cowsay', 'lines from around the site · a cow'],
        ['whoami · date · uptime', 'the usual'],
        ['history · clear', 'and Ctrl+L clears too'],
        ['head · tail · wc', 'at the end of a pipe (git log | head -3)'],
        ['fortune | cowsay', 'pipes, && and ; work too (git log | grep mste)'],
      ]);
      const dl = out.lastChild, name = args[0]?.toLowerCase();
      for (const dt of dl.querySelectorAll('dt')) {
        const cmds = dt.textContent.split(' · ');
        if (name && !cmds.some((c) => c.split(' ')[0] === name)) { dt.nextSibling.remove(); dt.remove(); continue; }
        dt.replaceChildren(...cmds.flatMap((c, i) => [i ? ' · ' : '', runButton(c, c.replace(/ ?[<[].*/, (rest) => (rest.includes('<') ? ' ' : '')))]));
      }
      if (!dl.firstChild) { dl.remove(); return line(`help: no help topics match '${args[0]}'`, 'err'); }
      if (!name) line('tab completes · ↑↓ history, ctrl+r searches it · esc leaves the prompt', 'dim');
    },
    async ls(args) {
      const dirs = args.filter((x) => !x.startsWith('-')), flags = args.filter((x) => x.startsWith('-')), a = bare(dirs[0] || '~');
      if (dirs.length > 1) { for (const d of dirs) { line(`${d}:`); await COMMANDS.ls([...flags, d]); } return; }
      if (a && !WORKSPACES.includes(a) && !named(a)) return line(`ls: cannot access '${dirs[0]}': No such file or directory`, 'err');
      if (flags.some((x) => /^-[a-z]*l/.test(x))) return longList(a);
      if (!a) {
        const p = document.createElement('p');
        p.className = 'term-o term-ls';
        WORKSPACES.forEach((d) => {
          const s = document.createElement('a');
          s.className = 'term-link term-dir';
          s.href = `/#${d}`;
          s.dataset.cd = d;
          s.textContent = `${d}/`;
          p.appendChild(s);
        });
        out.appendChild(p);
        links(pages);
        return;
      }
      if (FOLDERS[a]) return links(FOLDERS[a]);
      if (WORKSPACES.includes(a)) return line(`(${a} is a section: cd ${a})`, 'dim');
      links([named(a)]);
    },
    cd(args) {
      if (args[0] === '/') return line('cd: permission denied: /', 'err');
      const raw = bare(args[0] || '~'), to = WORKSPACES.find((w) => w.startsWith(raw)); // cd pro is projects, not prompt-expander
      if (raw === '' || raw === 'home') return Desk.home?.section === 'home' ? null : Desk.goWorkspace?.('home'); // here already: the prompt keeps the keys
      if (to) return Desk.goWorkspace?.(to);
      const f = findFile(raw);
      if (f) return openPage(f);
      line(`cd: no such file or directory: ${args[0]}`, 'err');
    },
    open(args, piped, name = 'open') {
      if (!args.length) return line(`usage: ${name} <name>   (try: ls projects)`, 'dim');
      const q = args.join(' ');
      if (/^git(hub)?$/i.test(q)) { window.open('https://github.com/markart25', '_blank', 'noopener'); return line('opening github.com/markart25 in a new tab', 'dim'); }
      if (WORKSPACES.includes(bare(q))) return COMMANDS.cd([q]);
      const f = findFile(q);
      if (f) return openPage(f);
      line(`${name}: ${q}: No such file or directory`, 'err');
    },
    cat(args, piped) {
      if (!args.length && piped != null) return say(piped.split('\n'));
      if (!args.length) return line('usage: cat <name>   (try: cat mste, cat now.md)', 'dim');
      const q = args.join(' ');
      for (const a of !q.includes('/') && findFile(q) ? [q] : args) { // cat home server is one name, cat mste vibe is two
        const f = findFile(a), name = bare(a);
        if (/^about(\.md)?$/.test(name)) catAbout();
        else if (f) catFile(f);
        else line(`cat: ${a}: ${WORKSPACES.includes(name) ? 'Is a directory' : 'No such file or directory'}`, 'err');
      }
    },
    tree(args) { return tree(args[0]); },
    git(args) {
      if (args[0] === 'log') return gitLog(Number(args.join(' ').match(/ -(?:n ?)?(\d+)/)?.[1]) || (piping ? Infinity : 10));
      if (args[0] === 'status') return line('nothing to commit: you are looking at the deployed copy.', 'dim');
      line('git: only `git log` does anything here.', 'dim');
    },
    dust(args) {
      const D = window.Dust, all = shapes();
      if (!D?.ok) return line('dust: this browser is showing the picture instead', 'err');
      const q = (args[0] || '').toLowerCase().replace(/^\/|\/$/g, '');
      if (!q || q === '-l') {
        const p = document.createElement('p');
        p.className = 'term-o term-ls';
        for (const n of all.keys()) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'term-link';
          b.textContent = n;
          b.addEventListener('click', () => D.show(all.get(n)));
          p.appendChild(b);
        }
        out.appendChild(p);
        return line('click one, or dust <name> · dust hello puts it back', 'dim');
      }
      const name = q === 'random' ? [...all.keys()][Math.floor(Math.random() * all.size)] : [...all.keys()].find((n) => n === q) || [...all.keys()].find((n) => n.startsWith(q));
      if (!name) return line(`dust: no shape called ${args[0]} (dust -l lists them)`, 'err');
      D.show(all.get(name));
      line(name === 'hello' ? 'back to hello' : `that is ${name}. dust hello puts it back`, 'dim');
    },
    blackjack() { return blackjack(); },
    grep(args, piped) { return grep(args, piped); },
    glow(args) { return COMMANDS.open(args, null, 'glow'); },
    whoami() { line('mark'); line('GCSE student in the UK who builds small, useful things. (cd about)', 'dim'); },
    date() {
      line(new Date().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/London', timeZoneName: 'short' }));
    },
    cal(args) { return cal(args); },
    pwd() { line('/home/mark'); },
    theme(args) {
      const to = (args[0] || '').toLowerCase();
      if (to && to !== 'light' && to !== 'dark') return line('usage: theme [light | dark]', 'dim');
      if (to) window.__theme.set(to); else window.__theme.toggle();
      line(window.__theme.light() ? 'light' : 'dark', 'dim');
    },
    uptime() { line(`up ${document.getElementById('sys-uptime')?.textContent || '?'}`); },
    fastfetch() {
      if (piping) return table([...win.querySelectorAll('.fetch-list > div')].map((d) => [...d.children].map((c) => c.textContent)));
      fetchBlock.forEach((el) => { el.hidden = false; });
      out.textContent = '';
      win.classList.remove('term-on');
      scroller.scrollTop = 0;
      if (!Desk.roomy()) scrollDown();
      return 'noscroll';
    },
    async neofetch() { line('neofetch was archived in 2024. running fastfetch instead.', 'dim'); await new Promise((r) => setTimeout(r, 500)); return COMMANDS.fastfetch(); },
    wal(args) {
      const W = window.__wall;
      if (!W) return line('wal: no wallpaper engine here', 'err');
      const a = args.join(' ').toLowerCase();
      if (a === '-p' || a === 'pick' || a === '--pick') { Desk.openWallpapers?.(); return line('opening the picker…', 'dim'); }
      if (a === '-l' || a === 'ls' || a === '--list') {
        const cur = W.current();
        W.list.forEach((u) => line(`${u === cur ? '●' : ' '} ${W.name(u)}`, u === cur ? '' : 'dim'));
        return line('wal <name> sets one · wal -p opens the picker · wal -s copies a share link', 'dim');
      }
      if (a === '--link' || a === '-s' || a === 'share' || a === 'link') {
        const url = W.link();
        const p = line(`${W.name(W.current())} · `, 'dim');
        const el = document.createElement('a');
        el.className = 'term-link';
        el.href = url;
        el.textContent = url.replace(/^https?:\/\//, '');
        p.appendChild(el);
        Desk.copyWallLink?.();
        return line('copied · anyone opening it gets this wallpaper and accent', 'dim');
      }
      if (a && !a.startsWith('-')) {
        const hit = W.find(a) || W.list.find((u) => W.name(u).toLowerCase().includes(a));
        if (!hit) return line(`wal: no wallpaper matching '${a}' (wal -l lists them)`, 'err');
        line(`setting ${W.name(hit)} and re-theming…`, 'dim');
        return W.set(hit);
      }
      if (a) return line('usage: wal [-p | -l | -s | name]', 'dim');
      line('rolling a new wallpaper and re-theming…', 'dim');
      W.reroll();
    },
    man(args) {
      const page = (args[0] || '').toLowerCase();
      if (!page) return line('What manual page do you want? (try: man markart)', 'dim');
      if (!/^markart(\.dev)?$/.test(page)) return line(`No manual entry for ${page} (try: man markart)`, 'err');
      manPage();
    },
    fortune() {
      const [text, from] = FORTUNES[Math.floor(Math.random() * FORTUNES.length)];
      line(text);
      line(`    — ${from}`, 'dim');
    },
    cowsay(args, piped) { cowsay((args.join(' ') || piped || '').trim() || 'moo'); },
    snake() { return snake(); },
    echo(args) { line(args.join(' ').replace(/^-[neE]+ /, '')); },
    history(args) { history.forEach((h, i) => i >= history.length - (Math.abs(parseInt(args[0])) || Infinity) && line(`${String(i + 1).padStart(4)}  ${h}`)); },
    clear() {
      out.textContent = '';
      fetchBlock.forEach((el) => { el.hidden = true; });
      win.classList.remove('term-on');
      if (!Desk.roomy()) scrollDown();
      return 'noscroll';
    },
    hyprctl(args) {
      if (args[0] === 'dispatch' && args[1] === 'workspace' && /^[1-7]$/.test(args[2] || '')) {
        return COMMANDS.cd([['home', ...WORKSPACES][Number(args[2]) - 1]]);
      }
      if (args[0] === 'dispatch' && args[1] === 'fullscreen') return line('press f outside the prompt: just the dust', 'dim');
      line('try: hyprctl dispatch workspace 3', 'dim');
    },
    sudo() {
      line('mark is not in the sudoers file. This incident will be reported.', 'err');
      Desk.notify?.({ app: 'terminal', title: 'incident reported', body: 'someone tried sudo on a static website.', timeout: 3500 });
    },
    rm() { line('rm: it’s a static site. there’s nothing in here to delete.', 'err'); },
    pacman() { line('error: you cannot perform this operation unless you are root.', 'err'); },
    yay() { return COMMANDS.pacman(); },
    vim() { line('you’d never get back out. try `open mste`, the editor I wrote instead.', 'dim'); },
    exit() { line('there is no exit. try another section: 2–7', 'dim'); },
  };
  COMMANDS.nvim = COMMANDS.vim;
  COMMANDS.vi = COMMANDS.vim;
  COMMANDS.nano = COMMANDS.vim;
  COMMANDS.logout = COMMANDS.exit;
  COMMANDS['xdg-open'] = COMMANDS.open;
  COMMANDS.wallpaper = COMMANDS.wal;
  COMMANDS.dir = COMMANDS.ls;
  COMMANDS.less = COMMANDS.bat = COMMANDS.cat;
  const say = (lines) => lines.forEach((l) => { const f = everything.find((x) => x.slug === l); if (f) links([f]); else line(l); });
  for (const [c, cut] of [['head', (l, n) => l.slice(0, n)], ['tail', (l, n) => l.slice(Math.max(0, l.length - n))]]) {
    COMMANDS[c] = (args, piped) => (piped == null ? line(`usage: git log | ${c} -3`, 'dim') : piped && say(cut(piped.split('\n'), Number(args.join(' ').match(/\d+/)?.[0] ?? 10))));
  }
  COMMANDS.wc = (args, piped) => {
    if (piped == null) return line('usage: ls projects | wc -l', 'dim');
    const text = piped && `${piped}\n`, n = { l: text.split('\n').length - 1, w: text.split(/\s+/).filter(Boolean).length, c: new Blob([text]).size };
    line((args.join('').match(/[lwc]/g) || ['l', 'w', 'c']).map((k) => n[k]).join('  '));
  };
  for (const c of ['touch', 'mkdir', 'mv', 'cp']) COMMANDS[c] = () => line(`${c}: Read-only file system`, 'err');
  // the options each command knows (after a space: the ones that change nothing here); the commands not in it read their own
  const OPTIONS = new Map(Object.entries({ ls: 'l aAh1', grep: 'cilv nrREF', wc: 'lwc', head: 'n 0123456789', tail: 'n 0123456789', history: ' 0123456789', uptime: ' p', cat: '', open: '', glow: '', tree: '', date: '', whoami: '', pwd: '', fortune: '', snake: '', blackjack: '', fastfetch: '', clear: '' }).map(([c, o]) => [COMMANDS[c], o]));
  const options = (fn) => [...(OPTIONS.get(fn) || '').split(' ')[0]].map((c) => `-${c}`);

  /* ---------- cat: a summary straight from the home page's markup ---------- */
  function heading(text) { return line(text, 'term-h'); }
  function openLink(f, label = `open ${f.slug.replace(/\.md$/, '')}`) {
    const p = document.createElement('p');
    p.className = 'term-o';
    const a = document.createElement('a');
    a.className = 'term-link';
    a.href = f.href;
    a.textContent = `→ ${label}`;
    p.appendChild(a);
    out.appendChild(p);
  }
  function catFile(f) {
    const row = document.querySelector(`.plist .prow[href="${f.href}"]`);
    const tile = document.querySelector(`.rrow[href="${f.href}"]`);
    if (f.slug === 'now.md') {
      heading('# now');
      table([...document.querySelectorAll('.now-list li')].map((li) => [li.querySelector('.now-tag')?.textContent || '', li.querySelector('.now-what')?.textContent || '']));
    } else if (row) {
      heading(`# ${row.querySelector('.pr-name')?.textContent || f.name}`);
      line(row.querySelector('.pr-tag')?.dataset.tag || row.querySelector('.pr-tag')?.textContent || '', 'dim'); // a sorted list shows something else there
      line(row.querySelector('.pr-desc')?.textContent || f.desc || '');
    } else if (tile) {
      heading(`# ${tile.querySelector('.r-title')?.textContent || f.name}`);
      line(tile.querySelector('.r-tags')?.textContent || '', 'dim');
      line(tile.querySelector('.r-q')?.textContent || f.desc || '');
    } else {
      heading(`# ${f.name}`);
      line(f.desc || '');
    }
    openLink(f);
  }

  function catAbout() {
    heading('# about');
    document.querySelectorAll('.about-body > p').forEach((p) => line(p.textContent.replace(/\s+/g, ' ').trim(), p.classList.contains('currently') ? 'dim' : ''));
    table([...document.querySelectorAll('.facts > div')].map((d) => [d.querySelector('dt')?.textContent || '', d.querySelector('dd')?.textContent || '']));
    const p = document.createElement('p');
    p.className = 'term-o';
    const a = document.createElement('a');
    a.className = 'term-link term-dir';
    a.href = '/#about';
    a.dataset.cd = 'about';
    a.textContent = '→ cd about';
    p.appendChild(a);
    out.appendChild(p);
  }

  /* ---------- real data: /stats.json is built from GitHub with the site ---------- */
  const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 1e4))]); // a line that never gets its data would keep the next ones waiting
  const getStats = () => soon(Desk.stats());
  // project page -> its repo on GitHub, where there is one
  const REPO_OF = { mste: 'mste', vibe: 'vibe', labscreen: 'labscreen', shellfish: 'shellfish', markdots: 'markdots', 'dice-bot': 'dice-bot', 'blackjack-rust': 'blackjack-rust', glare: 'glare', 'facial-sentiment': 'facial_sentiment_analisys', 'markart-dev': 'markart.dev', markfolio: 'markart25.github.io', tennis: 'tennis' };
  const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/London' });

  async function longList(dir) {
    const set = FOLDERS[dir] || (!dir ? pages : named(dir) ? [named(dir)] : null);
    if (!set) return line(`(${dir} is a section: cd ${dir})`, 'dim');
    const stats = dir === 'projects' ? await getStats() : null;
    const pushed = new Map((stats?.repos || []).map((r) => [r.name, r.pushed]));
    const dl = document.createElement('dl');
    dl.className = 'term-o term-table term-long';
    set.forEach((f) => {
      const dt = document.createElement('dt');
      const a = document.createElement('a');
      a.className = 'term-link';
      a.href = f.href;
      a.textContent = f.slug;
      dt.appendChild(a);
      const dd = document.createElement('dd');
      const when = pushed.get(REPO_OF[f.slug]);
      dd.textContent = (dir === 'projects' ? `${when ? day(when) : '—'.padEnd(11)}  ` : '') + (f.desc || f.name);
      dl.append(dt, dd);
    });
    out.appendChild(dl);
    if (dir === 'projects') line(stats ? 'dates: last push to the repo on GitHub · — means no public repo' : 'dates need /stats.json, which did not load', 'dim');
  }

  async function gitLog(most) {
    const stats = await getStats();
    const byDay = stats?.commits?.byDay;
    if (!byDay) return line('git log: /stats.json did not load', 'err');
    const rows = [];
    for (const d of Object.keys(byDay).sort().reverse()) {
      for (const [repo, sha, time, msg] of [...byDay[d]].reverse()) {
        rows.push([`${sha}  ${d} ${time}`, `${repo.split('/').pop()}: ${msg}`]);
        if (rows.length === most) break;
      }
      if (rows.length === most) break;
    }
    table(rows);
    const p = line(`my last ${rows.length === 1 ? 'public commit' : `${rows.length} public commits`}, UK time · `, 'dim');
    const a = document.createElement('a');
    a.className = 'term-link';
    a.href = '/stats/';
    a.textContent = 'all of it on /stats';
    p.appendChild(a);
  }

  /* ---------- cal: laid out like the real one (weeks from Monday), each day in
     the heatmap's colour. A day the heatmap has opens its popup there. ---------- */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const getDays = () => Promise.all([getStats(), soon((window.Desk?.file?.('/contributions.json') ?? fetch('/contributions.json').then((r) => (r.ok ? r.json() : null))).catch(() => null))]).then(([stats, year]) => {
    const recent = year?.contributions || [], steps = recent.filter((d) => d.count).sort((a, b) => a.count - b.count), days = new Map();
    // stats.json goes back to the first day but has no levels: they follow the last year's
    for (const [date, count] of stats?.history || []) days.set(date, { count, level: steps.find((d) => d.count >= count)?.level ?? 4 });
    for (const d of recent) if (d.count || !days.has(d.date)) days.set(d.date, d);
    days.from = recent[0]?.date ?? '9'; // the heatmap has nothing before this
    return days;
  });

  async function cal(args) {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(new Date());
    let year = +today.slice(0, 4), month = args.length ? 0 : +today.slice(5, 7);
    for (const a of args) {
      const named = a.length > 2 ? MONTHS.findIndex((m) => m.toLowerCase().startsWith(a.toLowerCase())) : -1;
      if (named >= 0) month = named + 1;
      else if (/^\d{1,2}$/.test(a) && +a >= 1 && +a <= 12) month = +a;
      else if (/^\d{4}$/.test(a) && +a > 0) year = +a;
      else return line(`cal: ${a}: not a month or a year (cal may, cal 5 2026, cal 2026)`, 'err');
    }
    const days = await getDays(), box = document.createElement('div'), list = month ? [month] : MONTHS.map((_, i) => i + 1);
    let total = 0, active = 0, best = null;
    box.className = 'term-o term-cal';
    box.setAttribute('aria-live', 'off'); // up to 365 numbers: only the line under it is read out
    for (const m of list) {
      const one = document.createElement('div'), grid = document.createElement('div'), title = `${MONTHS[m - 1]} ${year}`;
      one.innerHTML = '<p></p>';
      one.firstChild.textContent = title;
      grid.className = 'cal-days';
      for (const d of ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']) grid.appendChild(document.createElement('i')).textContent = d;
      const first = new Date(Date.UTC(2000, m - 1, 1)), last = new Date(Date.UTC(2000, m, 0));
      first.setUTCFullYear(year); last.setUTCFullYear(year, m, 0); // Date.UTC would take 26 for 1926
      for (let n = 1; n <= last.getUTCDate(); n++) {
        const date = `${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(n).padStart(2, '0')}`, d = days.get(date), count = d?.count || 0;
        const there = count && date >= days.from, cell = grid.appendChild(document.createElement(there ? 'a' : 'span'));
        cell.textContent = n;
        if (n === 1) cell.style.gridColumnStart = (first.getUTCDay() + 6) % 7 + 1;
        if (date === today) cell.className = 'cal-today';
        if (!count) continue;
        total += count; active++;
        if (!best || count > best.count) best = { date, count };
        cell.dataset.level = d.level;
        cell.title = `${count} contribution${count === 1 ? '' : 's'}`;
        if (!there) continue;
        cell.setAttribute('aria-label', `${n} ${title}: ${cell.title}`);
        cell.href = '/#activity';
        cell.dataset.day = date;
      }
      one.appendChild(grid);
      box.appendChild(one);
    }
    out.appendChild(box);
    const when = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
    line(!days.size ? 'no colours: the contributions did not load' : !total ? 'nothing on GitHub then' : `${total} contribution${total === 1 ? '' : 's'} on ${active} day${active === 1 ? '' : 's'}${active > 1 ? `, most on ${when(best.date)} (${best.count})` : ''}${box.querySelector('a') ? '. pick a day to see it' : ''}`, 'dim');
  }

  // a day in cal: over to the heatmap, and its square pressed once it has arrived
  out.addEventListener('click', (e) => {
    const day = e.target.closest('a[data-day]')?.dataset.day;
    if (!day || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    Desk.goWorkspace?.('activity');
    const t0 = performance.now();
    let was = null, still = 0;
    (function look() {
      const c = document.querySelector(`.contrib-cell[data-date="${day}"]`), r = c?.getBoundingClientRect(), at = r && `${r.top | 0} ${r.left | 0}`;
      still = r?.width && at === was ? still + 1 : 0;
      was = at;
      if (still < 8 && performance.now() - t0 < (r?.width ? 2500 : 1100)) return requestAnimationFrame(look);
      if (!r?.width) return window.Dust?.hold?.([day]); // the line graph has no squares, but the towers are there
      if (r.top < 70 || r.bottom > innerHeight - 20) c.scrollIntoView({ block: 'center', behavior: 'instant' });
      c.click();
    })();
  });

  function tree(arg) {
    const dir = bare(arg || ''), only = FOLDERS[dir];
    if (dir && !only) return WORKSPACES.includes(dir) ? line(`(${dir} is a section: cd ${dir})`, 'dim') : line(`${arg}  [error opening dir]`, 'err');
    const p = document.createElement('p');
    p.className = 'term-o term-pre';
    const text = (t) => p.appendChild(document.createTextNode(t));
    const link = (f, label, cd) => {
      const a = document.createElement('a');
      a.className = 'term-link' + (cd ? ' term-dir' : '');
      a.href = cd ? `/#${cd}` : f.href;
      if (cd) a.dataset.cd = cd;
      a.textContent = label;
      p.appendChild(a);
    };
    const branch = (items, indent) => items.forEach((f, i) => {
      text(`${indent}${i === items.length - 1 ? '└── ' : '├── '}`);
      link(f, f.slug);
      text('\n');
    });
    if (only) { text(`${dir}/\n`); branch(only, ''); out.appendChild(p); return line(`${only.length} files`, 'dim'); }
    text('~\n');
    text('├── '); link(null, 'about/', 'about'); text('\n');
    text('├── '); link(null, 'projects/', 'projects'); text('\n');
    branch(projects, '│   ');
    text('├── '); link(null, 'research/', 'research'); text('\n');
    branch(research, '│   ');
    text('├── '); link(null, 'activity/', 'activity'); text('\n');
    text('├── '); link(null, 'elsewhere/', 'elsewhere'); text('\n');
    branch(pages, '│   ');
    text('└── '); link(null, 'contact/', 'contact'); text('\n');
    out.appendChild(p);
    line(`${6} directories, ${projects.length + research.length + pages.length} files`, 'dim');
  }

  /* ---------- man markart ---------- */
  function manPage() {
    const sec = (t) => line(t, 'term-h');
    const para = (t) => line(t, 'term-para');
    const top = line('', 'dim term-man');
    ['MARKART(1)', 'User Commands', 'MARKART(1)'].forEach((t) => { const s = document.createElement('span'); s.textContent = t; top.append(s, ' '); });
    sec('NAME');
    para('markart.dev - Mark’s portfolio, drawn in dust');
    sec('SYNOPSIS');
    para('scroll | 1-7 | f | d | t | / | w | W | ?');
    sec('DESCRIPTION');
    para('Seven sections. Every project and page has a shape, made of dust in the wallpaper’s colours. Scrolling goes through them, dragging turns one, clicking a name opens its page and q closes it again.');
    para('Plain HTML, CSS and vanilla JS. No build step, no framework.');
    sec('KEYS');
    table([
      ['1-7', 'go to a section'],
      ['j/k, arrows, scroll', 'next / previous, or down / up a page'],
      ['gg / G', 'first / last, or top / bottom of a page'],
      ['f', 'just the dust'],
      ['d', 'light / dark'],
      ['t', 'this terminal'],
      ['/  Ctrl+K', 'search everything'],
      ['w / Shift+W', 'random wallpaper / pick one'],
      ['?', 'every shortcut'],
    ]);
    sec('SHARING');
    para('Add ?wall=<name> to any link and it opens with that wallpaper, and so the same accent. wal -s or the picker copies one.');
    sec('SEE ALSO');
    links([...projects.filter((p) => p.slug === 'markart-dev' || p.slug === 'markdots')], (p) => `${p.slug}(7)`);
  }

  /* ---------- fortune: real lines from pages on this site ---------- */
  const FORTUNES = [
    ['Back up before you think you need to.', '/homeserver/'],
    ['Pin your base images.', '/homeserver/'],
    ['Compose files live in git.', '/homeserver/'],
    ['Alerts beat dashboards.', '/homeserver/'],
    ['Open the issue before you open the editor.', '/tennis/'],
    ['Keep the diff small.', '/tennis/'],
    ['Round, then measure.', '/tennis/'],
    ['If the box is off, the site is off, a tradeoff I’m fine with.', '/markart-dev/'],
    ['No dependency churn, no lockfile, no pnpm install breaking at 2am before a demo.', '/markart-dev/'],
  ];

  /* ---------- cowsay ---------- */
  function cowsay(text) {
    const words = text.split(/\s+/);
    const rows = [];
    let cur = '';
    words.forEach((w) => {
      if ((cur + ' ' + w).trim().length > 34 && cur) { rows.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    });
    if (cur) rows.push(cur);
    const width = Math.max(...rows.map((r) => r.length));
    const pad = (r) => r + ' '.repeat(width - r.length);
    const body = rows.length === 1
      ? [`< ${pad(rows[0])} >`]
      : rows.map((r, i) => `${i === 0 ? '/' : i === rows.length - 1 ? '\\' : '|'} ${pad(r)} ${i === 0 ? '\\' : i === rows.length - 1 ? '/' : '|'}`);
    drawing(line([
      ' ' + '_'.repeat(width + 2),
      ...body,
      ' ' + '-'.repeat(width + 2),
      '        \\   ^__^',
      '         \\  (oo)\\_______',
      '            (__)\\       )\\/\\',
      '                ||----w |',
      '                ||     ||',
    ].join('\n'), 'term-pre'), `a cow says: ${text}`);
  }

  /* ---------- snake ---------- */
  let game = null;
  function snake() {
    const touch = matchMedia('(pointer: coarse)').matches;
    // the game takes the whole window: hide fastfetch and old output
    out.textContent = '';
    fetchBlock.forEach((el) => { el.hidden = true; });
    const wrap = document.createElement('div');
    wrap.className = 'term-o snake';
    const hud = document.createElement('p');
    hud.className = 'snake-hud';
    const canvas = document.createElement('canvas');
    canvas.className = 'snake-board';
    wrap.append(hud, canvas);
    out.appendChild(wrap);

    const CELL = touch ? 18 : 16;
    const w = Math.max(240, out.clientWidth || scroller.clientWidth - 40);
    const roomH = Desk.roomy() ? innerHeight - 330 : CELL * 16;
    const cols = Math.max(12, Math.min(44, Math.floor(w / CELL)));
    const rows = Math.max(8, Math.min(26, Math.floor(roomH / CELL)));
    const dpr = (window.devicePixelRatio || 1) * Desk.zoom(); // sharp on a big screen too
    canvas.width = cols * CELL * dpr;
    canvas.height = rows * CELL * dpr;
    canvas.style.width = `${cols * CELL}px`; // the height follows, also when the window gets narrower
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const css = getComputedStyle(document.documentElement);
    const rgb = (n) => `rgb(${css.getPropertyValue(`--${n}-r`)}, ${css.getPropertyValue(`--${n}-g`)}, ${css.getPropertyValue(`--${n}-b`)})`;
    let C;
    const colours = () => { C = { head: rgb('accent-2'), body: rgb('accent'), food: css.getPropertyValue('--text').trim() || '#fff', dot: 'rgba(128,128,140,0.22)' }; };
    const recolour = () => { colours(); draw(); }; // another wallpaper, or light, in the middle of a game
    colours();

    let best = 0;
    try { best = Number(localStorage.getItem('snake-best') || 0) || 0; } catch {}
    let body, dir, queue, food, score, timer, state, ended; // state: ready | run | over | paused
    // pick from the cells that are actually free; false when the snake fills the board
    const placeFood = () => {
      const taken = new Set(body.map(([x, y]) => y * cols + x));
      const free = [];
      for (let i = 0; i < cols * rows; i++) if (!taken.has(i)) free.push(i);
      if (!free.length) return false;
      const c = free[Math.floor(Math.random() * free.length)];
      food = [c % cols, Math.floor(c / cols)];
      return true;
    };
    const reset = () => {
      const cy = Math.floor(rows / 2), cx = Math.floor(cols / 3);
      body = [[cx, cy], [cx - 1, cy], [cx - 2, cy]];
      dir = [1, 0]; queue = []; score = 0; state = 'ready';
      placeFood(); draw(); status();
    };
    const status = () => {
      const msg = (touch // short enough for one line, so the board stays where it is
        ? { ready: 'swipe to start', run: 'swipe to steer', paused: 'paused · tap to resume', over: 'over · tap to retry' }
        : { ready: 'arrows / wasd / hjkl', run: 'space pauses', paused: `paused · ${document.activeElement === input ? 'space' : 'click'} resumes`, over: `game over · ${document.activeElement === input ? 'enter' : 'click'} retries` })[state];
      hud.textContent = `${touch ? '' : 'snake · '}score ${score} · best ${best} · ${msg}`;
    };
    // square corners where the browser has no roundRect (Safari before 16)
    const rr = (x, y, s, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, s, s, r); else ctx.rect(x, y, s, s); ctx.fill(); };
    function draw() {
      ctx.clearRect(0, 0, cols * CELL, rows * CELL);
      ctx.fillStyle = C.dot;
      for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) ctx.fillRect(x * CELL + CELL / 2 - 1, y * CELL + CELL / 2 - 1, 2, 2);
      ctx.fillStyle = C.food;
      ctx.beginPath(); ctx.arc(food[0] * CELL + CELL / 2, food[1] * CELL + CELL / 2, CELL * 0.32, 0, Math.PI * 2); ctx.fill();
      body.forEach(([x, y], i) => {
        ctx.fillStyle = i === 0 ? C.head : C.body;
        ctx.globalAlpha = i === 0 ? 1 : Math.max(0.45, 1 - i * 0.025);
        rr(x * CELL + 1.5, y * CELL + 1.5, CELL - 3, 4);
      });
      ctx.globalAlpha = 1;
    }
    function step() {
      if (Desk.reading) return pause(); // Back on a phone opened a page over it
      if (queue.length) dir = queue.shift();
      const [hx, hy] = body[0];
      const nx = hx + dir[0], ny = hy + dir[1];
      const hit = nx < 0 || ny < 0 || nx >= cols || ny >= rows || body.slice(0, -1).some(([x, y]) => x === nx && y === ny);
      if (hit) return over();
      body.unshift([nx, ny]);
      if (nx === food[0] && ny === food[1]) {
        score++;
        if (!placeFood()) { draw(); return over(true); }
        clearInterval(timer);
        timer = setInterval(step, Math.max(55, 115 - score * 3));
        status();
      } else body.pop();
      draw();
    }
    function start() {
      if (state === 'over') reset();
      state = 'run'; status();
      clearInterval(timer);
      timer = setInterval(step, Math.max(55, 115 - score * 3));
    }
    function pause() {
      if (state !== 'run') return;
      clearInterval(timer);
      state = 'paused'; status();
    }
    function newBest() {
      if (score <= best) return false;
      best = score;
      try { localStorage.setItem('snake-best', String(best)); } catch {}
      return true;
    }
    function over(won = false) {
      clearInterval(timer);
      state = 'over';
      if (won) Desk.notify?.({ app: 'snake', title: 'you filled the board', body: `${score}. that’s the whole game.`, timeout: 4000 });
      if (newBest()) Desk.notify?.({ app: 'snake', title: 'new high score', body: `${score}. not bad.`, timeout: 3000 });
      status();
      canvas.classList.add('is-over');
      setTimeout(() => canvas.classList.remove('is-over'), 400);
    }
    function turn(dx, dy) {
      const last = queue.length ? queue[queue.length - 1] : dir;
      if (last[0] === -dx && last[1] === -dy) {
        if (state !== 'ready') return; // no reversing into yourself
        body.reverse(); dir = [dx, dy]; // but before the first step it can still face the other way
      } else if (last[0] !== dx && queue.length < 2) queue.push([dx, dy]);
      if (state !== 'run') start();
    }
    function quit() {
      clearInterval(timer);
      newBest();
      game = null;
      input.readOnly = false;
      input.removeEventListener('click', quit);
      input.placeholder = 'type help';
      input.removeEventListener('blur', onBlur);
      ['pointerdown', 'visibilitychange'].forEach((e) => document.removeEventListener(e, away));
      document.removeEventListener('colours', recolour);
      wrap.remove();
      line(`snake: final score ${score} · best ${best}`, 'dim');
      ended();
    }
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0] };
    const onBlur = () => { if (!touch) { pause(); status(); } }; // the click that took the focus has paused it already: space won't resume it now
    const away = (e) => { if (document.hidden || (e.type === 'pointerdown' && !wrap.contains(e.target))) pause(); }; // on a phone nothing blurs
    input.addEventListener('blur', onBlur);
    ['pointerdown', 'visibilitychange'].forEach((e) => document.addEventListener(e, away));
    document.addEventListener('colours', recolour);
    const go = () => { if (!touch) input.focus({ preventScroll: true }); if (state !== 'run') start(); };
    canvas.addEventListener('click', go);
    // swipes steer on touchscreens, while the finger is still moving: one stroke can turn several times
    let t0 = null, tapOn = null; // where the stroke is measured from; what a tap would answer
    canvas.addEventListener('touchstart', (e) => { t0 = [e.touches[0].clientX, e.touches[0].clientY]; tapOn = state; e.stopPropagation(); }, { passive: true });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const { clientX: x, clientY: y } = e.touches[0], dx = x - t0[0], dy = y - t0[1];
      const [near, far] = [Math.abs(dx), Math.abs(dy)].sort((a, b) => a - b);
      if (far < 20 || (tapOn === null && far < near * 1.5)) return; // the second turn of a stroke has to be a clear one
      t0 = [x, y]; tapOn = null;
      if (state !== 'over') Math.abs(dx) > Math.abs(dy) ? turn(Math.sign(dx), 0) : turn(0, Math.sign(dy));
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault(); // no click after it, that would start a game that has just ended
      if (tapOn === state) go();
    });

    game = {
      quit,
      key(e) {
        if (e.ctrlKey && (e.key === 'c' || e.key === 'l')) { e.preventDefault(); if (e.key === 'c') quit(); return; }
        if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        e.preventDefault();
        e.stopPropagation();
        if (k === 'q' || k === 'Escape') quit();
        else if (KEYS[k]) { if (state !== 'over') turn(...KEYS[k]); }
        else if ((k === 'Enter' || k === ' ') && !e.repeat) { if (state !== 'run') start(); else if (k === ' ') pause(); }
      },
    };
    input.value = '';
    input.readOnly = true;
    input.placeholder = touch ? 'tap here to quit' : 'playing snake · q quits';
    if (touch) input.addEventListener('click', quit); // there is no q without a keyboard
    if (touch) input.blur(); else input.focus({ preventScroll: true });
    reset();
    scroller.scrollTop = 0;
    if (!Desk.roomy()) wrap.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
    return new Promise((res) => { ended = res; }); // the rest of the line waits until you quit
  }

  /* ---------- grep: the text of every page ----------
     /search.json is each page split at its headings (tools/site/build.mjs),
     the same index the launcher searches. Case is ignored unless the
     pattern has a capital in it, like ripgrep's smart case. */
  let pageText = null;
  async function grep(args, piped) {
    const flags = args.filter((a) => /^-[a-z]+$/i.test(a)).join(''), words = args.filter((a) => a && !/^--?[a-z]+$/i.test(a)), same = (t) => t.replace(/[’‘]/g, "'"); // don't finds don’t
    if (words.length > 1 && /^[.~/*]+$/.test(words[words.length - 1])) words.pop(); // grep -r rust . : it looks everywhere anyway
    let q = words.join(' ').replace(/^["']|["']$/g, ''), only = '';
    const exact = /[A-Z]/.test(q) && !flags.includes('i'), low = (t) => same(exact ? t : t.toLowerCase());
    // the words as they are, or else read as a pattern: ^m, rust|python
    const pattern = () => { try { return flags.includes('F') ? null : new RegExp(same(q).replace(/\\\|/g, '|'), exact ? 'g' : 'gi'); } catch { return null; } };
    if (!q) return line('usage: grep <words>   (searches every page; -c counts per page)', 'dim');
    if (piped != null) {
      const re = pattern(), found = piped.split('\n').filter((l) => (low(l).includes(low(q)) || !!re && same(l).search(re) >= 0) !== flags.includes('v'));
      failed = !found.length; // for || and &&, like the real one
      if (flags.includes('c')) return line(`${found.length}`);
      say(found);
      return found.length || piping ? null : line(`grep: nothing matches “${q}”`, 'dim');
    }
    if (flags.includes('v')) return line('grep: -v needs a pipe here (ls projects | grep -v dots)', 'err');
    if (!pageText) {
      pageText = await soon(fetch('/search.json').then((r) => r.json()).catch(() => null));
      if (!pageText) return line('grep: could not read the index', 'err');
    }
    // grep rust glare: those words if a page has them, or else rust in glare
    const file = words.length > 1 && named(words[words.length - 1]), there = () => pageText.some((p) => (!only || p.u === only) && p.s.some(([, body]) => low(body).includes(low(q))));
    if (file && !there()) { only = file.href; q = words.slice(0, -1).join(' '); }
    const needle = low(q), names = flags.includes('l'), count = names || flags.includes('c'), re = there() ? null : pattern();
    const spots = (body) => { // [where, how long]
      if (re) return [...same(body).matchAll(re)].filter((m) => m[0]).map((m) => [m.index, m[0].length]);
      const at = [], hay = low(body);
      for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) at.push([i, q.length]);
      return at;
    };
    let hits = 0, files = 0, shown = 0;
    const MAX = piping ? Infinity : 24;
    for (const page of pageText) {
      if (only && page.u !== only) continue;
      const path = `~${page.u.replace(/\/$/, '')}.md`;
      let inPage = 0;
      for (const [h, body] of page.s) {
        for (const [at, long] of spots(body)) {
          hits++; inPage++;
          if (count || shown >= MAX) continue;
          let a = Math.max(0, at - 36), b = Math.min(body.length, at + long + 44);
          if (a > 0) a = body.indexOf(' ', a) + 1;
          if (b < body.length) b = body.lastIndexOf(' ', b);
          const p = line('', 'term-grep');
          const file = document.createElement('span'); file.className = 'tg-file'; file.textContent = `${path}${h ? `:${h}` : ''}: `;
          const hit = document.createElement('mark'); hit.textContent = body.slice(at, at + long);
          p.append(file, `${a > 0 ? '…' : ''}${body.slice(a, at)}`, hit, `${body.slice(at + long, b)}${b < body.length ? '…' : ''}`);
          shown++;
        }
      }
      if (inPage) { files++; if (count) line(names ? path : `${path}: ${inPage}`); }
    }
    failed = !hits;
    if (!hits) return piping ? null : line(`grep: nothing matches “${q}”${only && ` in ${only}`}`, 'dim');
    line(`${hits} match${hits === 1 ? '' : 'es'} in ${files} page${files === 1 ? '' : 's'}${!count && hits > shown ? `, first ${shown} shown (grep -c ${q} counts per page)` : ''}`, 'dim');
  }

  /* ---------- blackjack: main.rs from blackjack-rust, ported ----------
     Same deck (24 x the 13 values = six decks, reshuffled under 15 cards),
     same order of checks, same messages. What is different: no login or
     saves.csv (chips live in localStorage, starting from 100), cards are
     drawn side by side, and a typo re-asks instead of ending the program. */
  let session = false, waiting = null;
  const answer = (v) => { const w = waiting; waiting = null; if (w) w(v); };
  const QUIT = Symbol('quit');
  function ask(placeholder) {
    input.placeholder = placeholder;
    scrollDown();
    return new Promise((res) => { waiting = res; });
  }
  async function askInt(lines, placeholder) {
    for (;;) {
      lines.forEach((l) => {
        const n = l.match(/: (\d)$/)?.[1]; // "Hit: 1" can be clicked too
        if (!n) return line(l);
        const b = line().appendChild(document.createElement('button'));
        b.type = 'button';
        b.className = 'term-link term-pick';
        b.textContent = l;
        b.addEventListener('mousedown', (e) => e.preventDefault()); // the prompt keeps the focus, and a phone its keyboard away
        b.addEventListener('click', () => { input.value = ''; line(`> ${n}`, 'dim'); answer(n); if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true }); });
      });
      const v = await ask(placeholder);
      out.querySelectorAll('.term-pick').forEach((b) => b.replaceWith(b.textContent));
      if (v === null || /^(q|quit|exit)$/i.test(v)) throw QUIT;
      if (/^[+-]?\d+$/.test(v)) return Number(v);
      line('Please type a valid number!', 'err');
    }
  }
  function cards(values, hidden = 0) {
    const faces = values.map((v) => (v === 11 ? 'A' : String(v)));
    const rows = ['', '', ''];
    faces.forEach((f) => { rows[0] += '┌────┐ '; rows[1] += `│ ${f.padEnd(2)} │ `; rows[2] += '└────┘ '; });
    for (let i = 0; i < hidden; i++) { rows[0] += '┌────┐ '; rows[1] += '│////│ '; rows[2] += '└────┘ '; }
    drawing(line(rows.join('\n'), 'term-pre'), `cards: ${faces.map((f) => (f === 'A' ? 'ace' : f)).join(', ')}${hidden ? ', and one face down' : ''}`);
    deal();
  }
  // the same cards in dust, once the program has said all it has to say for now
  let felt = null, dealing = 0;
  function deal() {
    clearTimeout(dealing);
    dealing = setTimeout(async () => {
      const D = window.Dust;
      if (!D?.ok || location.pathname !== '/') return;
      Desk.homeShape = felt ? 'table' : ''; // and still there when you come back to this section
      if (!felt) { if (D.info().scene === 'table') D.show('hello'); return; }
      const laid = D.remake('table', { hand: felt });
      await D.show('table');
      await laid;
      D.hold(felt?.won || felt?.turn || null, 0.4);
    });
  }
  async function blackjack() {
    session = true;
    out.textContent = '';
    fetchBlock.forEach((el) => { el.hidden = true; });
    const BJ = 'bj-chips';
    let chips = 0;
    try { chips = Number(localStorage.getItem(BJ)) || 0; } catch {}
    if (chips <= 0) chips = 100;
    const save = () => { try { localStorage.setItem(BJ, String(chips)); } catch {} };

    heading('blackjack');
    line('My Rust blackjack, running here with the same rules: one player against the dealer, US rules, six decks, the dealer hits a soft 17, a natural pays 3:2.');
    line('No login here: your chips are kept in this browser. q or Ctrl+C leaves.', 'dim');
    openLink(projects.find((p) => p.slug === 'blackjack-rust'), 'the real one: open blackjack-rust');

    const fresh = () => { const d = []; for (let i = 0; i < 24; i++) d.push(2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11); return d; };
    const shuffle = (d) => { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } };
    let deck = fresh();
    shuffle(deck);
    const choice = () => askInt(['Hit: 1', 'Stand: 2'], '1 hit · 2 stand');
    const firstChoice = (a, b) => (a === b
      ? askInt(['Hit: 1', 'Stand: 2', 'Double Down: 3', 'Split: 4'], '1 hit · 2 stand · 3 double · 4 split')
      : askInt(['Hit: 1', 'Stand: 2', 'Double Down: 3'], '1 hit · 2 stand · 3 double'));

    // one split hand: a card is dealt to it, then hit / stand until it stands or busts
    async function splitHand(hand) {
      const draw = () => {
        const card = deck.pop();
        if (card === 11) hand.aces += 1;
        hand.total += card;
        hand.cards.push(card);
        cards(hand.cards);
      };
      draw();
      if (hand.total > 21) { hand.bust = true; if (hand.aces >= 1) { hand.bust = false; hand.total -= 10; hand.aces -= 1; } }
      for (;;) {
        if ((await choice()) !== 1) break;
        draw();
        if (hand.total > 21) {
          hand.bust = true;
          if (hand.aces >= 1) { hand.bust = false; hand.total -= 10; hand.aces -= 1; } else break;
        }
      }
    }

    try {
      while (chips > 0) {
        line(`Amount of chips: ${chips}`);
        if ((await askInt(['Keep Playing: 1', 'Stop: 2'], '1 keep playing · 2 stop')) !== 1) break;
        if (deck.length < 15) { line('Reshuffling deck...'); deck = fresh(); }
        shuffle(deck);
        line(`Cards remaining: ${deck.length}`);
        line(`Amount of chips: ${chips}`);
        let bet;
        for (;;) {
          bet = await askInt(['Your Bet:'], `your bet (1–${chips})`);
          if (chips >= bet && bet > 0) break;
          line(`You do not have the chips to bet ${bet}`);
          line(`You have ${chips} available`);
        }

        // dealer
        let dealerTotal = 0, dealerAces = 0, dealerBlackjack = false, dealerBust = false;
        line('----------'); line('DEALER CARDS');
        const dealerFirst = deck.pop();
        if (dealerFirst === 11) dealerAces += 1;
        dealerTotal += dealerFirst;
        const dealerHidden = deck.pop();
        if (dealerHidden === 11) dealerAces += 1;
        dealerTotal += dealerHidden;
        felt = { dealer: [dealerFirst, null], hands: [] };
        cards([dealerFirst], 1);
        if (dealerTotal > 21 && dealerAces >= 1) { dealerTotal -= 10; dealerAces -= 1; }
        else if (dealerTotal === 21) dealerBlackjack = true;

        // player
        let total = 0, aces = 0, bust = false, playerBlackjack = false, firstTurn = true, split = false;
        const hand2 = { total: 0, aces: 0, bust: false, cards: [] };
        line('----------'); line('PLAYER CARDS');
        const first = deck.pop();
        if (first === 11) aces += 1;
        total += first;
        const second = deck.pop();
        total += second;
        if (second === 11) aces += 1;
        if (total > 21 && aces >= 1) { total -= 10; aces -= 1; }
        else if (total === 21) playerBlackjack = true;
        const mine = [first, second];
        felt.hands = [mine];
        cards(mine);

        if (!dealerBlackjack) {
          for (;;) {
            const canDouble = firstTurn && chips >= bet * 2;
            const hit = canDouble ? await firstChoice(first, second) : await choice();
            if (hit === 1) {
              playerBlackjack = false; // a hit means it is no longer a natural
              const card = deck.pop();
              if (card === 11) aces += 1;
              total += card;
              mine.push(card);
              cards(mine);
              if (total > 21) {
                bust = true;
                if (aces >= 1) { bust = false; total -= 10; aces -= 1; } else break;
              }
            } else if (hit === 3 && canDouble) {
              bet += bet;
              playerBlackjack = false;
              const card = deck.pop();
              if (card === 11) aces += 1;
              total += card;
              mine.push(card);
              cards(mine);
              if (total > 21) { bust = true; if (aces >= 1) { bust = false; total -= 10; aces -= 1; } }
              break;
            } else if (hit === 4 && first === second && canDouble) {
              split = true;
              const hand1 = { total: first, aces: first === 11 ? 1 : 0, bust: false, cards: [first] };
              hand2.total = first; hand2.aces = first === 11 ? 1 : 0; hand2.cards = [first];
              felt.hands = [hand1.cards, hand2.cards];
              felt.turn = ['dealer', 'you-1']; // the hand that has to wait is dimmer
              await splitHand(hand1);
              line('----------'); line('NEXT HAND');
              felt.turn = ['dealer', 'you-2'];
              await splitHand(hand2);
              felt.turn = null;
              total = hand1.total; aces = hand1.aces; bust = hand1.bust;
              break;
            } else break;
            firstTurn = false;
          }
        } else line('DEALER HAS NATURAL BLACKJACK');

        // the dealer plays unless every player hand is already bust
        if (!bust || (split && !hand2.bust)) {
          line('----------'); line('DEALER CARDS CONTINUED');
          line('the dealers cards were:');
          const theirs = felt.dealer = [dealerFirst, dealerHidden];
          cards(theirs);
          while (dealerTotal <= 16 || (dealerTotal === 17 && dealerAces >= 1)) {
            dealerBlackjack = false;
            line(`dealer hits on ${dealerTotal}`);
            const card = deck.pop();
            if (card === 11) dealerAces += 1;
            dealerTotal += card;
            theirs.push(card);
            cards(theirs);
            if (dealerTotal > 21) {
              dealerBust = true;
              if (dealerAces >= 1) { dealerBust = false; dealerTotal -= 10; dealerAces -= 1; }
            }
          }
        }

        // 1 win · 2 loss · 3 push · 4 natural, pays 3:2
        let won;
        if (bust) { line('BUST'); won = 2; }
        else if (total > dealerTotal) {
          if (playerBlackjack) { line('YOU WON with natural'); won = 4; } else { line('YOU WON'); won = 1; }
        } else if (dealerBust) {
          if (playerBlackjack) { line('YOU WON with natural'); won = 4; } else { line('YOU WON DEALER IS BUST'); won = 1; }
        } else if (total === dealerTotal) {
          if (playerBlackjack && !dealerBlackjack) { line('YOU WON due to having natural'); won = 4; }
          else if (dealerBlackjack && !playerBlackjack) { line('YOU LOST due to dealer having natural'); won = 2; }
          else { line('PUSH'); won = 3; }
        } else { line('YOU LOST'); won = 2; }

        let won2 = 0;
        if (split) {
          if (hand2.bust) { line('BUST'); won2 = 2; }
          else if (hand2.total > dealerTotal) { line('YOU WON'); won2 = 1; }
          else if (dealerBust) { line('YOU WON DEALER IS BUST'); won2 = 1; }
          else if (hand2.total === dealerTotal) {
            if (dealerBlackjack) { line('YOU LOST due to dealer having natural'); won2 = 2; } else { line('PUSH'); won2 = 3; }
          } else { line('YOU LOST'); won2 = 2; }
        }

        felt.won = [won, won2].flatMap((w, i) => (w === 1 || w === 4 ? [`you-${i + 1}`] : w === 2 ? ['dealer'] : [])); // whoever won lights up
        deal();
        if (won === 1) chips += bet;
        else if (won === 2) chips -= bet;
        else if (won === 4) chips += Math.trunc((bet * 3) / 2);
        if (won2 === 1) chips += bet;
        else if (won2 === 2) chips -= bet;
        save();
      }
      if (chips <= 0) { line('You ran out of chips'); line('next time you start again from 100.', 'dim'); }
    } catch (e) {
      if (e !== QUIT) throw e;
    } finally {
      save();
      session = false;
      waiting = null;
      felt = null;
      deal();
      input.placeholder = 'type help';
      line(`blackjack: you leave with ${Math.max(0, chips)} chips`, 'dim');
    }
  }

  /* ---------- a line, read the way a shell does: quotes, $NAMES, $(…), < > | ; & && || ---------- */
  const VARS = { __proto__: null, USER: 'mark', HOME: '/home/mark', PWD: '/home/mark', SHELL: '/usr/bin/zsh', TERM: 'xterm-kitty', EDITOR: 'nvim' };
  // $(…) and $? have to wait for the commands before them: \x00…\x01 marks one, \x00…\x02 one in quotes
  function parse(text) { // [{ op, words }], op being what stands before it, or what is wrong with it
    const steps = [{ op: ';', words: [] }], fill = (w, end) => w.replace(/\\(.)|\$\(((?:[^()]|\([^()]*\))*)\)|`([^`]*)`|\$\?|\$\{?([a-z_]\w*)\}?/gi, (t, c, a, b, n) => c ?? (n ? VARS[n] ?? '' : `\x00${a ?? b ?? '?'}${end}`));
    let into = ''; // the < or > whose file comes next
    // a quote only counts round a whole word, so don't stays don't
    for (const [t, double, single] of text.replace(/[“”]/g, '"').matchAll(/"([^"]*)"(?![^\s;|&<>])|'([^']*)'(?![^\s;|&<>])|&&|\|\|?|;|&(?=\s|$)|[012&]?>>?(?:&\d)?|<|(?:\\.|\$\((?:[^()]|\([^()]*\))*\)|`[^`]*`|&(?![&\s]|$)|[^\s;|&\\<>])+/g)) {
      const step = steps[steps.length - 1], { words } = step, ends = /^(;|&&?|\|\|?)$/.test(t), redirect = /^[012&]?[<>]/.test(t);
      if ((ends || redirect) && (into || (ends && !words.length && !step.fed))) return `parse error near \`${t}'`;
      if (ends) steps.push({ op: t === '&' ? ';' : t, words: [] });
      else if (redirect && /\d$/.test(t)) step[step.quiet ? 'hush' : 'both'] = true; // 2>&1: errors go where the rest goes
      else if (redirect) into = t;
      else {
        const w = single ?? (double != null ? fill(double.replace(/\\(?![$`\\])/g, '\\\\'), '\x02') : fill(t.replace(/^~(?=\/|$)/, VARS.HOME), '\x01'));
        if (!into) words.push(w);
        else if (into === '<') {
          if (!findFile(w) && !/^about(\.md)?$/.test(bare(w))) return `no such file or directory: ${w}`;
          steps.splice(-1, 0, { op: step.op, words: ['cat', w] });
          Object.assign(step, { op: '|', fed: true });
        } else if (w !== '/dev/null') return `read-only file system: ${w}`;
        else { step.quiet ||= into[0] !== '2'; step.hush ||= /^[2&]/.test(into); }
        into = '';
      }
    }
    const { op, words, fed } = steps[steps.length - 1];
    if (into || (!words.length && !fed && op !== ';')) return `parse error near \`${into ? '\\n' : op}'`;
    return steps.filter((s) => s.words.length);
  }
  function month(one) { // of cal, in letters
    const cells = [...one.lastChild.children].map((c) => c.textContent.padStart(2));
    cells.splice(7, 0, ...Array(one.querySelector('[style]').style.gridColumnStart - 1).fill('  '));
    return [one.firstChild.textContent, ...cells.flatMap((_, i) => (i % 7 ? [] : cells.slice(i, i + 7).join(' ')))].join('\n');
  }
  // what a command printed, taken off the screen again as text for the next one in the pipe
  function take(from, not) {
    const got = [];
    while (out.lastChild && out.lastChild !== from) { got.unshift(out.lastChild); out.lastChild.remove(); }
    const said = got.filter((el) => !el.matches(not) && el.textContent[0] !== '→'), end = said[said.length - 1];
    out.append(...got.filter((el) => el.matches(not)));
    if (said.length > 1 && end.matches('.dim') && /^\S/.test(end.textContent)) said.pop(); // a remark to the reader
    return said.map((el) => (el.matches('.term-ls') ? [...el.children].map((c) => c.textContent).join('\n')
      : el.matches('.term-cal') ? [...el.children].map(month).join('\n')
      : el.matches('dl') ? [...el.querySelectorAll('dt')].map((dt) => `${dt.textContent}  ${dt.nextSibling.textContent}`).join('\n') : el.textContent.replace(/\n$/, ''))).join('\n');
  }

  let piping = false; // what is running now hands its output on
  // one line at a time: what you type while a line waits for its data comes after it
  let last = Promise.resolve();
  const run = (raw) => { last = last.catch(() => {}).then(() => runLine(raw)); };
  async function runLine(raw) {
    let lost = '';
    const cmdline = raw.trim().replace(/(^|\s)!(!|\$|-?\d+|[a-z]\S*)(?=\s|$)/gi, (t, gap, n, at, all) => { // !! !$ !3 !cat, but not inside '…'
      if (all.slice(0, at).split("'").length % 2 === 0) return t;
      const before = history[history.length - 1], past = n === '!' ? before : n === '$' ? before?.split(/\s+/).pop() : Number(n) ? history[n > 0 ? n - 1 : history.length + Number(n)] : [...history].reverse().find((h) => h.startsWith(n));
      if (past == null) lost = n;
      return gap + past;
    });
    if (cmdline) win.classList.add('term-on');
    echo(lost ? raw.trim() : cmdline);
    if (cmdline && !lost) history.push(cmdline);
    hIdx = history.length;
    if (!cmdline) return scrollDown();
    const steps = lost ? `event not found: ${lost}` : parse(cmdline);
    if (typeof steps === 'string') { line(`zsh: ${steps}`, 'err'); return scrollDown(); }
    const r = await runSteps(steps);
    if (out.firstChild) win.classList.add('term-on'); // Ctrl+L while it waited took it off
    if (r !== 'noscroll') scrollDown();
  }
  async function runSteps(steps, asText) { // asText: a $(…), so what it prints comes back instead of staying
    let r, piped, skip = false;
    const said = [];
    for (const [i, { op, words, quiet, hush, both }] of steps.entries()) {
      if (op !== '|') { skip = op === '&&' ? failed : op === '||' && !failed; piped = null; }
      if (skip) continue;
      const args = await expand(words), from = out.lastChild, on = steps[i + 1]?.op === '|';
      piping = on || quiet || asText;
      failed = false;
      win.classList.add('term-on'); // clear took it off
      r = args.length ? exec(args, piped) : null;
      if (r?.then) { if (!game) scrollDown(); r = await r; }
      if (piping) { piped = take(from, both ? '.tip' : '.err, .tip'); if (quiet) piped = ''; else if (!on) said.push(piped); }
      if (hush) for (const el of out.querySelectorAll('.err, .tip')) if (!from?.isConnected || from.compareDocumentPosition(el) & 4) el.remove();
    }
    piping = false;
    return asText ? said.join('\n') : r;
  }
  async function expand(words) { // the parts parse marked
    const done = [], code = Number(failed);
    for (let w of words) {
      let split = false;
      for (let m; (m = w.match(/\x00([^\x01\x02]*)([\x01\x02])/)); split ||= m[2] === '\x01') {
        const inner = parse(m[1]), text = m[1] === '?' ? code : typeof inner === 'string' ? '' : await runSteps(inner, true);
        if (typeof inner === 'string') line(`zsh: ${inner}`, 'err');
        w = w.replace(m[0], () => text);
      }
      done.push(...(split ? w.split(/\s+/).filter(Boolean) : [w]));
    }
    return done;
  }

  function exec([cmd, ...args], piped) {
    const name = cmd.toLowerCase();
    const fn = Object.prototype.hasOwnProperty.call(COMMANDS, name) && COMMANDS[name]; // not `__proto__`
    const program = !fn && named(name); // `mste` starts mste
    const known = OPTIONS.get(fn), odd = known != null && args.find((a) => (a[0] === '-' ? /^-+[^-]/.test(a) && !/^--colou?r/.test(a) && ![...a.slice(1)].every((c) => known.includes(c)) : a[0] === '+' && name === 'date'));
    if (/^(snake|blackjack)$/.test(name) && (piping || piped != null)) line(`${name}: needs the terminal to itself`, 'err');
    else if (fn && name !== 'echo' && /^(-h|--help)$/.test(args.join())) COMMANDS.help([name]);
    else if (odd) line(`${name}: no option ${odd} here${options(fn).length ? `, only ${options(fn).join(' ')}` : ''}`, 'err');
    else if (fn) return fn(args, piped);
    else if (program) return openPage(program);
    else if (!bare(name) || WORKSPACES.includes(bare(name))) return COMMANDS.cd([name]); // `projects` and .. go there
    else {
      line(`zsh: command not found: ${cmd}`, 'err');
      failed = 127;
      const near = name.length > 2 && [...visibleCommands, ...projects.map((p) => p.slug)].filter((w) => Math.abs(w.length - name.length) < 3).map((w) => [Desk.slips(name, w), w]).filter(([n, w]) => n <= (w.length > 7 ? 2 : 1)).sort((a, b) => a[0] - b[0])[0]?.[1];
      if (near) { // one slip away from something that exists: offer that, with the rest of the line as typed
        line('close to it: ', 'dim tip').append(runButton([near, ...args.map((a) => (/[\s;|&]/.test(a) ? `"${a}"` : a))].join(' ')));
      }
    }
  }

  /* ---------- completion ---------- */
  const visibleCommands = ['help', 'dust', 'ls', 'cd', 'open', 'cat', 'tree', 'git', 'cal', 'man', 'fastfetch', 'wal', 'theme', 'snake', 'blackjack', 'grep', 'head', 'tail', 'wc', 'fortune', 'cowsay', 'whoami', 'pwd', 'date', 'uptime', 'history', 'clear', 'echo', 'hyprctl'];
  let listed = null; // the names Tab showed: the next Tab or Enter takes them away again
  function complete() {
    // the word the cursor is at the end of, wherever in the line, and the command it belongs to
    const at = input.selectionStart, rest = input.value.slice(at), [, head = '', word] = input.value.slice(0, at).match(/^(.*[\s;|&(])?(.*)$/);
    const typed = head.split(/[;|&(]/).pop().trim().split(/\s+/), cmd = typed[0].toLowerCase(), dir = word.slice(0, word.lastIndexOf('/') + 1), where = bare(dir), name = word.slice(dir.length).toLowerCase();
    let pool;
    if (!cmd) {
      pool = [...visibleCommands.map((c) => `${c} `), ...projects.map((p) => p.slug).filter((s) => !visibleCommands.includes(s))]; // a project's name starts it
    } else {
      if (where) pool = (FOLDERS[where] || []).map((p) => p.slug);
      else if (typed.length > 1 && /^(cd|theme|help|man|dust|git|wal)$/.test(cmd)) pool = []; // they take one
      else if (/^-/.test(name) && OPTIONS.has(COMMANDS[cmd])) pool = options(COMMANDS[cmd]);
      else if (/^(ls|tree)$/.test(cmd)) pool = ['projects/', 'research/', 'elsewhere/', ...(cmd === 'tree' ? [] : pages.map((p) => p.slug))];
      else if (cmd === 'cd') pool = WORKSPACES.map((d) => `${d}/`);
      else if (cmd === 'theme') pool = ['light', 'dark'];
      else if (cmd === 'help') pool = visibleCommands;
      else if (cmd === 'man') pool = ['markart'];
      else if (cmd === 'dust') pool = ['-l', 'random', ...shapes().keys()];
      else if (cmd === 'git') pool = ['log', 'status'];
      else if (cmd === 'cal') pool = MONTHS.map((m) => m.toLowerCase());
      else if (cmd === 'wal') pool = ['-p', '-l', '-s', ...(window.__wall?.list || []).map((u) => window.__wall.name(u).replace(/ /g, '-'))];
      else pool = ['projects/', 'research/', ...(cmd === 'cat' ? ['about.md'] : []), ...projects.map((p) => p.slug), ...research.map((p) => p.slug), ...pages.map((p) => p.slug)];
    }
    const hits = pool.filter((c) => c.toLowerCase().startsWith(name)), put = (end) => {
      input.value = head + dir + end + rest;
      input.setSelectionRange(input.value.length - rest.length, input.value.length - rest.length);
    };
    listed?.remove();
    if (!hits.length) return;
    if (hits.length === 1) return put(hits[0].trim() + (hits[0].endsWith('/') || /^\s/.test(rest) ? '' : ' '));
    // common prefix, then show the options like zsh does
    let pre = hits[0];
    hits.forEach((h) => { while (!h.startsWith(pre)) pre = pre.slice(0, -1); });
    if (pre.length > name.length) put(pre);
    else {
      win.classList.add('term-on');
      listed = line(hits.join('   '), 'dim');
      scrollDown();
    }
  }

  /* ---------- wiring ---------- */
  let draft = ''; // what stood at the prompt before going up into the history
  // Ctrl+R: the last line with what you type next in it, and again for the one before
  let seek = null; // { q, at, was }
  const endSeek = () => { if (seek) listed?.remove(); seek = null; };
  input.addEventListener('blur', endSeek);
  function seekFor(q, below) {
    let at = q ? Math.min(below, history.length) : 0;
    while (--at >= 0 && !history[at].includes(q));
    seek.q = q;
    if (at >= 0) input.value = history[seek.at = hIdx = at];
    listed?.remove();
    win.classList.add('term-on');
    listed = line(`${q && at < 0 ? 'failing ' : ''}bck-i-search: ${q}`, 'dim');
    scrollDown();
  }
  function seeking(e) { // whether the key was for that
    const key = e.ctrlKey || e.metaKey ? `^${e.key}` : e.key;
    if (!seek) {
      if (key !== '^r' || !history.length) return false;
      seek = { at: history.length, was: input.value };
      seekFor('', 0);
    } else if (/^\^?(Shift|Control|Alt|AltGraph|Meta|CapsLock)$/.test(key)) return true;
    else if (key === '^r') seekFor(seek.q, seek.at);
    else if (key === 'Backspace') seekFor(seek.q.slice(0, -1), history.length);
    else if (key.length === 1) seekFor(seek.q + key, seek.at + 1);
    else {
      const stop = /^(Escape|\^[cg])$/.test(key);
      if (stop) { input.value = seek.was; hIdx = history.length; }
      endSeek();
      if (!stop) return false;
    }
    e.preventDefault(); e.stopPropagation();
    return true;
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // Enter picks a word there
    if (game) return game.key(e);
    if (!session && seeking(e)) return;
    if (e.ctrlKey && /^[aeuwd]$/.test(e.key) && (e.key !== 'd' || input.value)) { // to the start, to the end, delete back to the start, a word (Linux and Windows browsers keep Ctrl+W), the next letter
      e.preventDefault();
      const at = input.selectionStart, to = e.key === 'e' ? input.value.length : e.key === 'w' ? input.value.slice(0, at).replace(/\S+\s*$/, '').length : e.key === 'd' ? at : 0;
      if (/[uwd]/.test(e.key)) input.setRangeText('', to, e.key === 'd' ? at + 1 : at);
      return input.setSelectionRange(to, to);
    }
    if (session) {
      // a program (blackjack) is reading the prompt: Enter answers it, Ctrl+C / Esc ends it
      if (e.key === 'Enter') { e.preventDefault(); const v = input.value; input.value = ''; line(`> ${v}`, 'dim'); scrollDown(); answer(v.trim()); }
      else if (e.key === 'Escape' || (/^[cd]$/.test(e.key) && e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); input.value = ''; answer(null); }
      else if (e.key === 'l' && e.ctrlKey) e.preventDefault(); // the browser's address bar
      return;
    }
    if (e.key === 'Enter') { e.preventDefault(); run(input.value); input.value = ''; return; }
    if (e.key === 'Tab') { // with nothing typed it goes on to the next thing on the page, as everywhere
      if (e.shiftKey || !input.value.trim()) return;
      e.preventDefault();
      complete();
      return;
    }
    if (e.key === 'd' && e.ctrlKey) { e.preventDefault(); return run('exit'); }
    if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) { e.preventDefault(); if (hIdx === history.length) draft = input.value; if (hIdx > 0) input.value = history[--hIdx]; return; }
    if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) { e.preventDefault(); if (hIdx < history.length) input.value = history[++hIdx] ?? draft; return; }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); COMMANDS.clear(); return; }
    if (e.key === 'c' && e.ctrlKey && !window.getSelection()?.toString() && input.selectionStart === input.selectionEnd) { e.preventDefault(); win.classList.add('term-on'); echo(`${input.value}^C`); input.value = ''; hIdx = history.length; scrollDown(); return; }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); input.blur(); }
  });

  // several lines pasted stand one after another on the prompt, instead of run together
  input.addEventListener('paste', (e) => {
    const lines = (e.clipboardData?.getData('text/plain') || '').split('\n').map((l) => l.trim()).filter((l) => l);
    if (session || game || lines.length < 2) return;
    e.preventDefault();
    input.setRangeText(lines.join('; ').replace(/\s*\\; /g, ' ').replace(/(&&?|\|\|?|;); /g, '$1 '), input.selectionStart, input.selectionEnd, 'end');
  });

  // clicking anywhere in the terminal focuses the prompt (unless selecting text)
  win.addEventListener('mouseup', (e) => {
    if (e.target.closest('a, button, input') || window.getSelection()?.toString()) return;
    input.focus({ preventScroll: true });
  });

  out.addEventListener('click', (e) => {
    const a = e.target.closest('a.term-link');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (a.dataset.cd) { e.preventDefault(); return Desk.goWorkspace?.(a.dataset.cd); }
    const f = everything.find((x) => x.href === a.getAttribute('href'));
    // site pages open in place; anything else (a ?wall= share link) is a plain link
    if (f) { e.preventDefault(); openPage(f); }
  });

  function focusTerminal() {
    if (Desk.home?.section !== 'home') Desk.goWorkspace?.('home');
    const take = () => input.focus({ preventScroll: true });
    take(); // at once, or the first letters you type are lost
    if (document.activeElement !== input) setTimeout(take, 120); // the section is still on its way in
    if (!Desk.roomy()) input.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 't' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    if (Desk.reading || Desk.overlayOpen()) return;
    e.preventDefault();
    focusTerminal();
  });
  Desk.focusTerminal = focusTerminal;
  // blackjack-rust's page has a link that starts the game: it leaves the command here
  Desk.typeIn = () => { const cmd = Desk.toType; Desk.toType = ''; if (!cmd) return; focusTerminal(); if (session) return; game?.quit(); run(cmd); };
  Desk.typeIn();
})();
