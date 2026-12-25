// term.js — the terminal on the home page is a (tiny) working shell.
// Type `help`. Tab completes, ↑/↓ walk history, Ctrl+R searches it, Ctrl+L clears.
// It only knows about this site: ls, cd, open, cat, grep, tree, git log, cal,
// man, wal, dust, plot, figlet, fortune, cowsay, snake, blackjack and a few jokes.
//
// What it says is in the dust as well. An answer that is about something shows
// it until the next line, a name shows it while you point at it, and the thing
// in the dust marks its name and opens it.

(() => {
  const input = document.getElementById('term-input');
  const out = document.getElementById('term-out');
  const { Desk, Dust } = window;
  if (!input || !out || !Desk) return;

  const scroller = input.closest('.in'); // the side of the page it stands in
  const win = input.closest('.term');     // gets .term-on (wider, solid) while it has something to show
  const fetchBlock = win.parentNode.querySelectorAll('.fetch-body > .fetch-cmd:first-child, .fetch');
  const reduce = Desk.reduceMotion;

  /* ---------- what the "filesystem" holds ---------- */
  const lastPart = (path) => path.split('/').filter(Boolean).pop();
  const files = (list, end = '') => list.map(([href, name, desc]) => ({ href, id: lastPart(href), slug: lastPart(href) + end, name, desc }));
  const projects = files(Desk.SITE.PROJECTS), research = files(Desk.SITE.RESEARCH), pages = files(Desk.SITE.PAGES, '.md');
  const SECTIONS = Desk.SECTIONS.slice(1), WORKSPACES = SECTIONS.map((s) => s.id); // all but home
  const everything = [...projects, ...research, ...pages];
  const FOLDERS = { __proto__: null, projects, research, elsewhere: pages };

  // a path from the home folder however it was written: ~/projects/, ./projects, /home/mark/projects
  const bare = (path) => path.toLowerCase().replace(/^(~|\/home\/mark)(?=\/|$)/, '').replace(/^\/+/, '').replace(/^(\.\.?(\/|$))+/, '').replace(/\/+$/, '');
  const named = (path) => { const n = bare(path).split('/').pop().replace(/\.md$/, ''); return everything.find((f) => f.id === n); };
  const findFile = (path) => { // any path to it will do, also the ones ls and grep print, or a part of its name
    const n = bare(path).replace(/\/readme\.md$/, '').replace(/\.md$/, '').split('/').pop();
    if (!/[a-z0-9]/.test(n)) return null;
    return everything.find((f) => f.id === n)
      || everything.find((f) => f.slug.startsWith(n))
      || everything.find((f) => f.name.toLowerCase().includes(n));
  };

  // * and ? in a name: cat *.md, ls projects/m*. One that fits nothing stays as it is
  const glob = (path) => {
    const [, dir = '', name] = bare(path).match(/^(.*\/)?(.*)$/), like = new RegExp(`^${name.replace(/[^\w*?-]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.')}$`);
    const hits = /[*?]/.test(name) ? [...(dir ? [] : WORKSPACES), ...(dir ? FOLDERS[dir.slice(0, -1)] || [] : pages).map((f) => f.slug)].filter((n) => like.test(n)) : [];
    return hits.length ? hits.map((n) => dir + n) : [path];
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
  function make(tag, cls, text) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  let failed = false; // for &&, || and $?
  function line(text = '', cls = '') {
    if (cls === 'err') failed = true;
    const p = make('p', `term-o ${cls}`.trim(), text);
    out.append(p);
    return p;
  }
  // letters that make a picture: a screen reader gets the words instead
  const drawing = (p, text) => { p.setAttribute('role', 'img'); p.setAttribute('aria-label', text); };
  function echo(cmd) {
    listed?.remove();
    const p = make('p', 'fetch-cmd');
    p.setAttribute('aria-live', 'off'); // you know what you typed: a screen reader starts at the answer
    p.innerHTML = '<span class="p-user">mark@portfolio</span> <span class="p-path">~</span> <span class="p-sym">❯</span> ';
    p.append(cmd);
    out.append(p);
  }
  /* What the dust shows, one of these: { shape, parts: what of it is lit, rest: how bright the others stay, draw: puts
     into the shape what this one is about, wall: a wallpaper }. The first that is there counts:
     typed: what the line at the prompt will show, before you press Enter
     said:  what the last answer is about, until the next line
     made:  what `dust`, `plot`, `figlet` or a game made of it, until `dust hello` */
  let typed = null, said = null, made = null, names = null, leaving = false; // names: see listNames. leaving: a page is about to open, and the dust is that already
  const drawn = {}; // whose drawing is in a shape just now
  function showNow(close) { // close: on a phone a strip of it comes to this line, whichever section that is by now
    const now = typed || said || made || { shape: 'hello' }, { shape, parts, rest, draw, wall } = now;
    Desk.homeShape = shape; // it is still there when you come back to this section
    if (!Dust.ok || Desk.reading || (Desk.home && Desk.home.section !== 'home' && (Desk.roomy() || !close))) return;
    if (draw && drawn[shape] !== now) { drawn[shape] = now; draw(); }
    Dust.show(shape);
    Dust.hold(parts || null, rest);
    if (shape === WALLS) peek(wall);
    names = null;
  }
  const shaped = (el, shape, part) => { if (shape?.split(' ').some((name) => Dust.has(name))) { el.dataset.shape = shape; if (part) el.dataset.dust = part; } return el; }; // what it turns the dust into while you point at it, and what of that lights up
  const tells = (shape, parts) => { if (Dust.has(shape) && Desk.roomy()) said = { shape, parts: piping ? null : parts }; }; // on a phone the dust is far up the page
  // the dust on the wallpapers page can be any of the pictures, once it is there
  const WALLS = '/wallpapers/';
  let peeking = 0;
  function peek(url, tries = 40) {
    clearTimeout(peeking);
    if (Dust.info?.().scene === WALLS) Dust.peek(url); else if (url && tries) peeking = setTimeout(peek, 60, url, tries - 1);
  }
  for (const by of ['pointerover', 'focusin']) out.addEventListener(by, (e) => { const a = e.target.closest('[data-wall]'); if (a && Desk.roomy()) peek(a.dataset.wall); });
  for (const by of ['pointerout', 'focusout']) out.addEventListener(by, (e) => { if (e.target.closest('[data-wall]')) peeking = setTimeout(() => { if (Dust.info?.().scene === WALLS) Dust.peek((typed || said)?.wall); }, 200); });
  const pathOf = (href) => href.split(/[?#]/)[0]; // a page's shape goes by its address
  const link = (href, text) => shaped(Object.assign(make('a', 'term-link', text), { href }), pathOf(href));
  function wordsLink(page, words, text, part = '') { // to these words on a page, lit up there, as from a search. part: the heading they are under
    const a = link(`${page}#:~:text=${encodeURIComponent(words).replace(/-/g, '%2D')}`, text);
    a.dataset.part = part;
    return a;
  }
  function dirLink(dir, text = `${dir}/`) { // goes to a section
    const a = link(`/#${dir}`, text);
    a.classList.add('term-dir');
    a.dataset.cd = dir;
    return shaped(a, dir);
  }
  function fit(p) { // names in columns, down and then across, in as few rows as fit: what ls does
    for (let n = 1; p.clientWidth && n <= p.children.length && (p.style.setProperty('--rows', n), p.scrollWidth > p.clientWidth); n++);
  }
  let wide = 0;
  function refit() { // the window has another size: the columns too, and the prompt stays in sight, unless you were reading further up
    if (wide !== (wide = out.clientWidth)) out.querySelectorAll('.term-ls').forEach(fit);
    if (Desk.roomy() && end && document.activeElement === input) scrollDown();
  }
  addEventListener('resize', refit);
  function columns(els, cls = '') {
    const p = line('', `term-ls ${cls}`);
    p.append(...els);
    fit(p);
    return p;
  }
  const links = (items, label = (f) => f.slug) => columns(items.map((f) => Object.assign(link(f.href, label(f)), { title: f.desc })));
  function button(text, click) {
    const b = Object.assign(make('button', 'term-link', text), { type: 'button' });
    b.addEventListener('click', click);
    return b;
  }
  // a command to press instead of typing it; one that ends in a space waits at the prompt for the rest
  const runButton = (label, cmd = label) => button(label, () => {
    const more = cmd.endsWith(' ');
    if (more) { input.value = cmd; scrollDown(); } else run(cmd);
    if (Desk.roomy() || more) input.focus({ preventScroll: Desk.roomy() });
  });
  function table(rows, cls = '') { // what stands on the left can also be a link, or a list of things
    const dl = make('dl', `term-o term-table ${cls}`.trim());
    for (const [left, right] of rows) {
      const dt = make('dt'), dd = make('dd'), { shape, dust } = (right.dataset?.shape ? right : left).dataset || {};
      dt.append(...[left].flat());
      dd.append(right);
      shaped(dd, shape, dust); // the whole row answers
      dl.append(dt, dd);
    }
    out.append(dl);
  }
  function wipe(showFetch) { // an empty terminal, with what fastfetch says or without
    out.textContent = '';
    fetchBlock.forEach((el) => { el.hidden = !showFetch; });
  }
  const plural = (n, word, end = 's') => `${n.toLocaleString('en-GB')} ${word}${n === 1 ? '' : end}`;

  // coming back to this section its side starts at the top: put it where it was. And what a page
  // was opened from, the prompt or a name in the output, has the keys again when it closes
  let left = null, y = 0, end = true;
  scroller.addEventListener('scroll', () => { y = scroller.scrollTop; end = y + scroller.clientHeight > scroller.scrollHeight - 4; }, { passive: true });
  const back = () => { if (Desk.roomy()) scroller.scrollTop = y; };
  addEventListener('ws:switch', back);
  addEventListener('ws:switch', (e) => { if (e.detail === 'home') showNow(); });
  addEventListener('home', () => { refit(); back(); showNow(); if (left && Desk.roomy() && Desk.home.section === 'home') left.focus({ preventScroll: true }); left = null; });
  function openPage(f) {
    left = document.activeElement;
    leaving = true;
    if (Desk.roomy() && Dust.has(pathOf(f.href))) Dust.show(pathOf(f.href));
    line(`opening ${f.href} …`, 'dim');
    scrollDown();
    setTimeout(() => Desk.visit(f.href), reduce.matches ? 0 : 260);
  }

  /* ---------- commands ---------- */
  const history = [];
  let hIdx = 0;

  const showDust = () => setTimeout(() => Dust.near(input)); // on a phone the shape is far up the page. Once this line has scrolled
  function keep(what) { said = null; made = what.shape === 'hello' ? null : what; showNow(true); }
  const plotter = async () => { try { if (!window.Plot) await import('/demos/plot.js?v=3'); } catch {} return window.Plot; };
  const graphed = (graph) => { const shape = graph.surface ? 'surface' : 'curve'; return { shape, draw: () => Dust.remake(shape, { graph }) }; };
  const written = (text) => ({ shape: 'figlet', draw: () => { Desk.figlet = text; Dust.remake('figlet', {}); } }); // see dust/terminal.js
  const noLonger = (shape, part) => out.querySelectorAll(`[data-shape="${shape}"]${part ? `[data-dust="${part}"]` : ''}`).forEach((el) => { delete el.dataset.shape; delete el.dataset.dust; }); // what was in it until now
  // every shape the dust knows, by the last part of its address: glare → /glare/
  const shapes = () => new Map((Dust.names || []).filter((n) => !['404', '/start/', 'table', 'curve', 'surface', 'figlet'].includes(n) && !n.startsWith('made-with-')).map((n) => [lastPart(n), n]));
  // the letters of the options: -l -a and -la are both "la". Which ones a command knows is in OPTIONS
  const letters = (args) => args.filter((a) => /^-\w/.test(a)).join('');

  // the shell on the learn-linux page, and the commands it has that you might try here
  const PRACTICE = { href: '/resources/learn-linux/#practice' }, IN_PRACTICE = /^(sh|rmdir|ln|chmod|chown|find|sort|uniq|cut|tr|sed|awk|tar|zip|unzip|gzip|less|more|nano|id|groups|env|export|alias|which|type|file|stat|du|df|uname|hostname|diff|tee|xargs|sleep|seq|apropos|printf|read|source|ps|pstree|top|htop|kill|killall|pkill|pgrep|jobs|fg|bg|nice|renice|nohup|disown|free|vmstat|systemctl|journalctl|apt|apt-get|apt-cache|apt-mark|dpkg|ip|ping|dig|host|nslookup|traceroute|mtr|ss|curl|wget|ssh|ssh-keygen|ssh-copy-id|scp|rsync|ufw|hostnamectl)$/;
  const overThere = () => line('it works in the shell on ', 'dim tip').append(link(PRACTICE.href, 'learn-linux'));
  let before = null; // where cd went last: you are back at ~ by the time you can type cd -
  // what these show, each time: with their answer, when you point at them in help, and once you have typed them
  const SHOWS = { __proto__: null, ls: 'elsewhere', tree: '/markart-dev/', 'git log': 'activity', cal: 'activity', 'man markart': '/markart-dev/', fastfetch: 'arch', neofetch: 'arch', wal: WALLS, whoami: 'hello', date: 'clock', uptime: 'orbit', pwd: '/resources/learn-linux/', pacman: 'arch', yay: 'arch', hyprctl: 'hyprland' };
  const LIKE = { __proto__: null, ...SHOWS, cd: 'projects', open: 'research', cat: '/mste/', dust: '/glare/', plot: 'sine', figlet: 'figlet', snake: 'snake', blackjack: '/blackjack-rust/', bash: PRACTICE.href.split('#')[0] }; // and in help something these can show
  const COMMANDS = {
    help(args) {
      const name = args[0]?.toLowerCase(), rows = [
        ['ls [-l] [dir]', 'list projects, research or pages (-l adds dates)'],
        ['cd <dir>', 'jump to a section (cd projects)'],
        ['open <name>', 'open a project or write-up (or just type its name)'],
        ['cat <file>', 'a quick summary (cat mste, cat about.md)'],
        ['tree · git log', 'the whole site as a tree · my latest commits'],
        ['cal [month] [year]', 'a calendar in the heatmap’s colours (cal may)'],
        ['grep <words>', 'search the text of every page (grep sanitizer)'],
        ['man markart', 'the manual for this site'],
        ['fastfetch', 'the system info again'],
        ['wal [-p|-l|-s|name]', 'new wallpaper · picker · list · share · set one'],
        ['dust <name>', 'turn the dust into something else (dust glare)'],
        ['plot <formula>', 'or into a graph (plot sin(x), plot sin(x)*cos(y))'],
        ['figlet <words>', 'or into words (figlet hello, date | figlet)'],
        ['theme [light | dark]', 'switch between light and dark'],
        ['snake · blackjack', 'arrows, wasd, hjkl · my Rust blackjack, same rules'],
        ['bash', 'a shell to practise in, on the learn-linux page'],
        ['fortune · cowsay', 'lines from around the site · a cow'],
        ['whoami · date · uptime', 'the usual'],
        ['history · clear', 'and Ctrl+L clears too'],
        ['head · tail · wc', 'at the end of a pipe (git log | head -3)'],
        ['fortune | cowsay', 'pipes, && and ; work too (git log | grep mste)'],
      ].map(([cmds, what]) => [cmds.split(' · '), what]).filter(([cmds]) => !name || cmds.some((c) => c.split(' ')[0] === name));
      if (!rows.length) return line(`help: no help topics match '${args[0]}'`, 'err');
      // each can be pressed; one that needs a <word> waits for it at the prompt
      table(rows.map(([cmds, what]) => [cmds.flatMap((c, i) => [i ? ' · ' : '', shaped(runButton(c, c.replace(/ ?[<[].*/, (rest) => (rest.includes('<') ? ' ' : ''))), LIKE[c.replace(/ ?[<[].*/, '')])]), what]));
      if (!name) line('tab completes · ↑↓ history, ctrl+r searches it · esc leaves the prompt', 'dim');
    },
    async ls(args) {
      const paths = args.filter((a) => !a.startsWith('-')).flatMap(glob), long = letters(args).includes('l'), files = paths.filter(named);
      if (files.length) { showFiles(files.map(named), long); tells(named(files[files.length - 1]).href); } // the files first, in one piece
      for (const d of paths.length ? paths.filter((p) => !named(p)) : ['~']) await listFolder(d, long, paths.length > 1);
    },
    cd(args) {
      if (args[0] === '/') return line('cd: permission denied: /', 'err');
      if (args[0] === '-') return before ? COMMANDS.cd([before]) : line('cd: no such entry in dir stack', 'err');
      const raw = bare(args[0] || '~'), to = WORKSPACES.find((w) => w.startsWith(raw)); // cd pro is projects, not prompt-expander
      if (raw === '' || raw === 'home') return Desk.home.section === 'home' ? null : Desk.goWorkspace('home'); // here already: the prompt keeps the keys
      if (to) { before = to; return Desk.goWorkspace(to); }
      const f = findFile(raw);
      if (f) { before = f.slug; return openPage(f); }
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
      if (!args.length && piped != null) return piped && say(piped.split('\n'));
      if (!args.length) return line('usage: cat <name>   (try: cat mste, cat now.md)', 'dim');
      const q = args.join(' ');
      for (const a of !q.includes('/') && findFile(q) ? [q] : args.flatMap(glob)) { // cat home server is one name, cat mste vibe is two
        const f = findFile(a), name = bare(a); // '' is ~ itself
        if (/^about(\.md)?$/.test(name)) catAbout();
        else if (f) catFile(f);
        else line(`cat: ${a}: ${a && !name || WORKSPACES.includes(name) ? 'Is a directory' : 'No such file or directory'}`, 'err');
      }
    },
    tree,
    git(args) {
      if (args[0] === 'log') return gitLog(Number(args.join(' ').match(/ -(?:n ?)?(\d+)/)?.[1]) || (piping ? Infinity : 10), args.includes('--oneline'));
      if (args[0] === 'status') return line('nothing to commit: you are looking at the deployed copy.', 'dim');
      line('git: only `git log` does anything here.', 'dim');
    },
    dust(args) {
      if (!Dust.ok) return line('dust: this browser is showing the picture instead', 'err');
      const all = shapes(), names = [...all.keys()], q = (args[0] || '').toLowerCase().replace(/^\/|\/$/g, '');
      if (!q || q === '-l') {
        columns(names.map((n) => shaped(button(n, (e) => { keep({ shape: all.get(n) }); Dust.near(e.target); }), all.get(n))));
        return line('pick one, or dust <name> · dust hello puts it back', 'dim');
      }
      const name = q === 'random' ? names[Math.floor(Math.random() * names.length)] : all.has(q) ? q : names.find((n) => n.startsWith(q));
      if (!name) return line(`dust: no shape called ${args[0]} (dust -l lists them)`, 'err');
      keep({ shape: all.get(name) });
      showDust();
      if (name === 'hello') return line('back to hello', 'dim');
      const f = everything.find((x) => x.href === all.get(name));
      line('that is ', 'dim').append(f ? link(f.href, name) : name, '. dust hello puts it back');
    },
    async plot(args) {
      if (!Dust.ok) return line('plot: this browser is showing the picture instead', 'err');
      if (!args.length) {
        columns(['sin(x)', 'sin(x)*cos(y)', 'sin(r)/r', 'x^3 - 3x*y^2', 'sin(x), cos(x)', 'tan(x)'].map((f) => runButton(f, `plot ${f}`)));
        return line('pick one, or plot <formula>: a curve, or a surface if there is a y in it', 'dim');
      }
      const Plot = await plotter();
      if (!Plot) return line('plot: could not load what reads the formula', 'err');
      let graph;
      try { graph = Plot.read(args.join(' ')); } catch (e) { return line(`plot: ${e.message}`, 'err'); }
      const now = graphed(graph);
      noLonger(now.shape);
      graph.formulas.forEach(({ text }, i) => shaped(line(`${graph.surface ? 'z' : 'y'} = ${text}`), now.shape, graph.surface ? 'top' : `f${i + 1}`));
      line(`${Plot.says(graph)} · drag turns it · dust hello ends it`, 'dim');
      keep(now);
      showDust();
    },
    figlet(args, piped) {
      if (!Dust.ok) return line('figlet: this browser is showing the picture instead', 'err');
      const text = (args.join(' ') || piped || '').trim();
      if (!text) return line('usage: figlet <words>   (try: figlet hello, date | figlet)', 'dim');
      keep(written(text));
      showDust();
      line('it’s in the dust. dust hello puts it back', 'dim');
    },
    blackjack,
    grep,
    glow(args) { return COMMANDS.open(args, null, 'glow'); },
    whoami() { line('mark'); line('GCSE student in the UK who builds small, useful things. (cd about)', 'dim'); },
    date() {
      line(new Date().toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Europe/London', timeZoneName: 'short' }).replace(/,/g, '').replace('GMT+0', 'GMT').replace('GMT+1', 'BST'));
    },
    cal,
    pwd() { line('/home/mark'); tells(SHOWS.pwd, ['home', 'mark']); }, // the tree on the learn-linux page
    theme(args) {
      const to = (args[0] || '').toLowerCase();
      if (to && to !== 'light' && to !== 'dark') return line('usage: theme [light | dark]', 'dim');
      if (to) window.__theme.set(to); else window.__theme.toggle();
      line(window.__theme.light() ? 'light' : 'dark', 'dim');
    },
    uptime() { line(`up ${document.getElementById('sys-uptime').textContent}`); },
    fastfetch() {
      if (piping) return table([...win.querySelectorAll('.fetch-list > div')].map((d) => [...d.children].map((c) => c.textContent)));
      wipe(true);
      win.classList.remove('term-on');
      scroller.scrollTop = 0;
      if (!Desk.roomy()) scrollDown();
      return 'noscroll';
    },
    async neofetch() { line('neofetch was archived in 2024. running fastfetch instead.', 'dim'); await new Promise((r) => setTimeout(r, 500)); return COMMANDS.fastfetch(); },
    wal(args) {
      const W = window.__wall, a = args.join(' ').toLowerCase();
      if (/^(-p|--pick|pick)$/.test(a)) { Desk.openWallpapers(); return line('opening the picker…', 'dim'); }
      if (/^(-l|--list|ls)$/.test(a)) {
        const cur = W.current();
        W.list.forEach((u) => { const b = shaped(runButton(W.name(u), `wal ${W.name(u)}`), WALLS); b.dataset.wall = u; line(u === cur ? '● ' : '  ').append(b); });
        return line('wal <name> sets one · wal -p opens the picker · wal -s copies a share link', 'dim');
      }
      if (/^(-s|--link|link|share)$/.test(a)) {
        const url = W.link();
        line(`${W.name(W.current())} · `, 'dim').append(link(url, url.replace(/^https?:\/\//, '')));
        Desk.copyWallLink();
        return line('copied · anyone opening it gets this wallpaper and accent', 'dim');
      }
      if (a.startsWith('-')) return line('usage: wal [-p | -l | -s | name]', 'dim');
      if (!a) { line('rolling a new wallpaper and re-theming…', 'dim'); W.reroll(); return; }
      const hit = W.find(a);
      if (!hit) return line(`wal: no wallpaper matching '${a}' (wal -l lists them)`, 'err');
      line(`setting ${W.name(hit)} and re-theming…`, 'dim');
      return W.set(hit);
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
      line('    — ', 'dim').append(wordsLink(from, text, from));
      tells(from);
    },
    cowsay(args, piped) { cowsay((args.join(' ') || piped || '').trim() || 'moo'); },
    snake,
    echo(args) { line(args.join(' ').replace(/^-[neE]+ /, '')); },
    history(args) { history.forEach((h, i) => i >= history.length - (Math.abs(parseInt(args[0])) || Infinity) && line(`${String(i + 1).padStart(4)}  ${h}`)); },
    clear() {
      wipe(false);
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
      Desk.notify({ app: 'terminal', title: 'incident reported', body: 'someone tried sudo on a static website.', timeout: 3500 });
    },
    async rm(args) {
      if (/r/i.test(letters(args)) && Dust.ok && Desk.roomy() && !reduce.matches) { // for a moment it looks as if there was
        Dust.show('heap');
        await new Promise((r) => setTimeout(r, 1400));
      }
      line('rm: it’s a static site. there’s nothing in here to delete.', 'err');
    },
    yay() { line('error: you cannot perform this operation unless you are root.', 'err'); },
    pacman() { COMMANDS.yay(); overThere(); },
    vim() { line('you’d never get back out. try ', 'dim').append(shaped(runButton('open mste'), '/mste/'), ', the editor I wrote instead.'); },
    exit() { line('there is no exit. try another section: 2–7', 'dim'); },
    bash() { openPage(PRACTICE); },
  };
  COMMANDS.nvim = COMMANDS.vi = COMMANDS.nano = COMMANDS.vim;
  COMMANDS.logout = COMMANDS.exit;
  COMMANDS['xdg-open'] = COMMANDS.open;
  COMMANDS.wallpaper = COMMANDS.wal;
  COMMANDS.dir = COMMANDS.ls;
  COMMANDS.less = COMMANDS.bat = COMMANDS.cat;
  const say = (lines) => lines.forEach((l) => { const f = everything.find((x) => x.slug === l); if (f) links([f]); else line(l); });
  // head mste is cat mste | head
  function ofFiles(c, args) {
    const names = args.filter((a) => !/^(-.*|\d+)$/.test(a)), was = piping;
    return names.length && runSteps(`cat ${names.join(' ')} | ${c} ${args.filter((a) => !names.includes(a)).join(' ')}`).then((r) => { piping = was; return r; });
  }
  for (const [c, cut] of [['head', (l, n) => l.slice(0, n)], ['tail', (l, n) => l.slice(Math.max(0, l.length - n))]]) {
    COMMANDS[c] = (args, piped) => {
      if (piped == null) return ofFiles(c, args) || line(`usage: git log | ${c} -3`, 'dim');
      return piped && say(cut(piped.split('\n'), Number(args.join(' ').match(/\d+/)?.[0] ?? 10)));
    };
  }
  COMMANDS.wc = (args, piped) => {
    if (piped == null) return ofFiles('wc', args) || line('usage: ls projects | wc -l', 'dim');
    const text = piped && `${piped}\n`, n = { l: text.split('\n').length - 1, w: text.split(/\s+/).filter(Boolean).length, c: new Blob([text]).size };
    line((letters(args).match(/[lwc]/g) || ['l', 'w', 'c']).map((k) => n[k]).join('  '));
  };
  for (const c of ['touch', 'mkdir', 'mv', 'cp']) COMMANDS[c] = () => { line(`${c}: Read-only file system`, 'err'); overThere(); };
  // the options each command knows (after a space: the ones that change nothing here); the commands not in it read their own
  const OPTIONS = new Map(Object.entries({ ls: 'l aAh1', grep: 'cilv nrREF', wc: 'lwc', head: 'n 0123456789', tail: 'n 0123456789', history: ' 0123456789', uptime: ' p', cat: '', open: '', glow: '', tree: '', date: '', whoami: '', pwd: '', figlet: '', fortune: '', snake: '', blackjack: '', fastfetch: '', clear: '' }).map(([c, o]) => [COMMANDS[c], o]));
  const options = (fn) => [...(OPTIONS.get(fn) || '').split(' ')[0]].map((c) => `-${c}`);

  /* ---------- cat: a summary straight from the home page's markup ---------- */
  const rowOf = (f) => document.querySelector(`:is(.prow, .rrow)[href="${f.href}"]`); // in the list of its section
  function heading(text) { return line(text, 'term-h'); }
  function openLink(f, label = `open ${f.id}`) { line().append(link(f.href, `→ ${label}`)); }
  const copied = (el, to, shape, part) => { to.append(...el.cloneNode(true).childNodes); return shaped(to, shape, part); }; // each word in it keeps its own shape
  function catFile(f) {
    if (f.slug === 'now.md') {
      heading('# now');
      table([...document.querySelectorAll('.now-list li')].map((li) => [...li.children].map((c) => copied(c, make('span'), li.dataset.shape))));
    } else {
      const row = rowOf(f), text = (part) => row?.querySelector(part)?.textContent;
      heading(`# ${(text('.pr-name, .r-title') || f.name).replace(/\/$/, '')}`);
      if (row) line(row.querySelector('.pr-tag')?.dataset.tag || text('.r-tags'), 'dim'); // data-tag: a sorted list shows something else there
      line(text('.pr-desc, .r-q') || f.desc);
    }
    openLink(f);
    tells(f.href);
  }

  function catAbout() {
    heading('# about');
    document.querySelectorAll('.about-body > p').forEach((p) => { // its links are links here too
      line('', p.classList.contains('currently') ? 'dim' : '').append(...[...p.childNodes].map((n, i) => {
        const t = n.textContent.replace(/\s+/g, ' '), { shape, dust } = n.dataset || {};
        return n.href ? copied(n, link(n.getAttribute('href'), ''), shape, dust) : shape ? shaped(make('span', '', t), shape, dust) : i ? t : t.trimStart();
      }));
    });
    table([...document.querySelectorAll('.facts > div')].map((d) => [...d.children].map((c) => copied(c, make('span'), d.dataset.shape, c.dataset.dust))));
    line().append(dirLink('about', '→ cd about'));
    tells('about');
  }

  /* ---------- real data: /stats.json is built from GitHub with the site ---------- */
  const soon = (p) => Promise.race([p, new Promise((r) => setTimeout(r, 1e4))]); // a line that never gets its data would keep the next ones waiting
  const getStats = () => soon(Desk.stats());
  const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Europe/London' });

  const onlySection = (dir) => { tells(dir); line(`(${dir} is a section: cd ${dir})`, 'dim'); };
  const showFiles = (found, long, dirs = []) => (long ? table([...dirs.map((s) => [dirLink(s.id), s.desc]), ...found.map((f) => [link(f.href, f.slug), f.desc])], 'term-long') : links(found));
  async function listFolder(path, long, title) {
    const dir = bare(path), found = dir ? FOLDERS[dir] : pages;
    if (!found) return WORKSPACES.includes(dir) ? onlySection(dir) : line(`ls: cannot access '${path}': No such file or directory`, 'err');
    tells(dir || SHOWS.ls);
    if (title) line(`${path}:`);
    if (!long && !dir) columns(WORKSPACES.map((d) => dirLink(d)));
    if (!long || dir !== 'projects') return showFiles(found, long, dir ? [] : SECTIONS);
    const stats = await getStats(), pushed = new Map(stats?.repos?.map((r) => [r.name, r.pushed]));
    table(found.map((f) => {
      const when = pushed.get(rowOf(f)?.dataset.repo || f.slug); // tennis is a fork: its row has no repo of mine
      return [link(f.href, f.slug), shaped(make('span', 'term-hang', `${when ? day(when) : '—'.padEnd(11)}  ${f.desc}`), f.href)];
    }), 'term-long');
    line(stats ? 'dates: last push to the repo on GitHub · — means no public repo' : 'dates need /stats.json, which did not load', 'dim');
  }

  async function gitLog(most, short) {
    const [stats, days] = await Promise.all([getStats(), getDays()]);
    const byDay = stats?.commits?.byDay;
    if (!byDay) return line('git log: /stats.json did not load', 'err');
    const list = Object.keys(byDay).sort().reverse().flatMap((d) => [...byDay[d]].reverse().map((c) => [d, ...c])).slice(0, most);
    const pageOf = new Map(everything.map((f) => [rowOf(f)?.dataset.repo || f.id, f]));
    const rows = list.map(([d, repo, sha, time, msg]) => { // when: that day in the activity. What: the project's page
      const name = repo.split('/').pop(), f = pageOf.get(name), what = shaped(make('span'), f?.href);
      what.append(f ? link(f.href, name) : name, `: ${msg}`);
      return [dayLink(days, d, short ? sha : `${sha}  ${d} ${time}`), what];
    });
    table(rows);
    tells(SHOWS['git log'], list.map(([d]) => d));
    line(`my last ${rows.length === 1 ? 'public commit' : `${rows.length} public commits`}, UK time · `, 'dim').append(link('/stats/', 'all of it on /stats'));
  }

  /* ---------- cal: laid out like the real one (weeks from Monday), each day in
     the heatmap's colour. A day the heatmap has opens its popup there. ---------- */
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  async function getDays() {
    const [stats, year] = await Promise.all([getStats(), soon(Desk.file('/contributions.json').catch(() => null))]);
    const recent = year?.contributions || [], steps = recent.filter((d) => d.count).sort((a, b) => a.count - b.count), days = new Map();
    // stats.json goes back to the first day but has no levels: they follow the last year's
    for (const [date, count] of stats?.history || []) days.set(date, { count, level: steps.find((d) => d.count >= count)?.level ?? 4 });
    for (const d of recent) if (d.count || !days.has(d.date)) days.set(d.date, d);
    days.from = recent[0]?.date ?? '9'; // the heatmap has nothing before this
    return days;
  }
  function dayLink(days, date, text) { // to that day in the activity, if it is there
    const there = days.get(date)?.count && date >= days.from, a = make(there ? 'a' : 'span', '', text);
    if (!there) return a;
    a.href = '/#activity';
    a.dataset.day = date;
    a.title = `${new Date(`${date}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).replace(',', '')} · ${plural(days.get(date).count, 'contribution')}`;
    return shaped(a, 'activity', date);
  }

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
    const days = await getDays(), box = make('div', 'term-o term-cal'), lit = [];
    let total = 0, active = 0, best = null;
    box.setAttribute('aria-live', 'off'); // up to 365 numbers: only the line under it is read out
    for (const m of month ? [month] : MONTHS.map((_, i) => i + 1)) {
      const one = make('div'), grid = make('div', 'cal-days'), title = `${MONTHS[m - 1]} ${year}`;
      grid.append(...['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].map((d) => make('i', '', d)));
      const from = `${String(year).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
      for (const at = new Date(from); at.getUTCMonth() === m - 1; at.setUTCDate(at.getUTCDate() + 1)) {
        const date = at.toISOString().slice(0, 10), n = at.getUTCDate(), d = days.get(date), count = d?.count || 0, cell = dayLink(days, date, n);
        grid.append(cell);
        lit.push(date);
        if (n === 1) cell.style.gridColumnStart = (at.getUTCDay() + 6) % 7 + 1;
        if (date === today) cell.className = 'cal-today';
        if (!count) continue;
        total += count; active++;
        if (!best || count > best.count) best = { date, count };
        cell.dataset.level = d.level;
        cell.title ||= plural(count, 'contribution');
        if (cell.href) cell.setAttribute('aria-label', `${n} ${title}: ${plural(count, 'contribution')}`);
      }
      one.append(make('p', '', title), grid);
      box.append(one);
    }
    out.append(box);
    const when = (iso) => new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(',', '');
    if (!total) said = null;
    if (!days.size) return line('no colours: the contributions did not load', 'dim');
    if (!total) return line('nothing on GitHub then', 'dim');
    if (lit[lit.length - 1] >= days.from) tells(SHOWS.cal, month ? lit : null); // the month among the others
    line(`${plural(total, 'contribution')} on ${plural(active, 'day')}${active > 1 ? `, most on ${when(best.date)} (${best.count})` : ''}${box.querySelector('a') ? '. pick a day to see it' : ''}`, 'dim');
  }

  // a day in cal: over to the heatmap, and its square pressed once it has arrived
  out.addEventListener('click', (e) => {
    const day = e.target.closest('a[data-day]')?.dataset.day;
    if (!day || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    Desk.goWorkspace('activity');
    const t0 = performance.now();
    let was = null, still = 0;
    (function look() {
      const c = document.querySelector(`.contrib-cell[data-date="${day}"]`), r = c?.getBoundingClientRect(), at = r && `${r.top | 0} ${r.left | 0}`;
      still = r?.width && at === was ? still + 1 : 0;
      was = at;
      if (still < 8 && performance.now() - t0 < (r?.width ? 2500 : 1100)) return requestAnimationFrame(look);
      if (!r?.width) return Dust.hold?.([day]); // the line graph has no squares, but the towers are there
      if (r.top < 70 || r.bottom > innerHeight - 20) c.scrollIntoView({ block: 'center', behavior: 'instant' });
      c.click();
    })();
  });

  function tree([arg = '']) {
    const dir = bare(arg), only = FOLDERS[dir];
    if (dir && !only) return WORKSPACES.includes(dir) ? onlySection(dir) : line(`${arg}  [error opening dir]`, 'err');
    const p = line(only ? `${dir}/\n` : '~\n', 'term-pre');
    const branch = (i, all) => (i === all.length - 1 ? '└── ' : '├── ');
    const twigs = (items, indent) => items.forEach((f, i) => p.append(indent + branch(i, items), link(f.href, f.slug), '\n'));
    tells(only ? dir : SHOWS.tree);
    if (only) { twigs(only, ''); return line(`${only.length} files`, 'dim'); }
    WORKSPACES.forEach((d, i) => { p.append(branch(i, WORKSPACES), dirLink(d), '\n'); twigs(FOLDERS[d] || [], '│   '); });
    line(`${WORKSPACES.length} directories, ${everything.length} files`, 'dim');
  }

  /* ---------- man markart ---------- */
  function manPage() {
    const para = (t) => line(t, 'term-para');
    line('', 'dim term-man').append(...['MARKART(1)', 'User Commands', 'MARKART(1)'].flatMap((t) => [make('span', '', t), ' ']));
    heading('NAME');
    para('markart.dev - Mark’s portfolio, drawn in dust');
    heading('SYNOPSIS');
    para('scroll | 1-7 | f | d | t | / | w | W | ?');
    heading('DESCRIPTION');
    para('Seven sections. Every project and page has a shape, made of dust in the wallpaper’s colours. Scrolling goes through them, dragging turns one, clicking a name opens its page and q closes it again.');
    para('Plain HTML, CSS and vanilla JS. No build step, no framework.');
    heading('KEYS');
    table([
      ['1-7', 'go to a section'],
      ['j/k, arrows, scroll', 'next / previous, or down / up on a page'],
      ['gg / G', 'first / last, or top / bottom of a page'],
      ['f', 'just the dust'],
      ['d', 'light / dark'],
      ['t', 'this terminal'],
      ['/  Ctrl+K', 'search everything'],
      ['w / Shift+W', 'random wallpaper / pick one'],
      ['?', 'every shortcut'],
    ], 'term-para');
    heading('SHARING');
    para('Add ?wall=<name> to any link and it opens with that wallpaper, and so the same accent. wal -s or the picker copies one.');
    heading('SEE ALSO');
    links(projects.filter((p) => p.slug === 'markart-dev' || p.slug === 'markdots'), (p) => `${p.slug}(7)`).classList.add('term-para');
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
    const rows = [];
    for (const part of text.split(/\n\s+/)) for (const [i, w] of part.split(/\s+/).entries()) { // a line that is set in begins a new one, as in the real cow
      const longer = `${rows[rows.length - 1]} ${w}`;
      if (i && longer.length <= 34) rows[rows.length - 1] = longer; else rows.push(w);
    }
    const width = Math.max(...rows.map((r) => r.length)), end = rows.length - 1;
    const body = rows.map((r, i) => {
      const [left, right] = !end ? '<>' : i === 0 ? '/\\' : i === end ? '\\/' : '||';
      return `${left} ${r.padEnd(width)} ${right}`;
    });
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

  /* ---------- snake: as big as the window, in the dust (dust/terminal.js draws it from what Desk.snake says).
     On phones, or if things are to keep still, on a board of its own here ---------- */
  let game = null, rounds = 0;
  function snake() {
    const touch = matchMedia('(pointer: coarse)').matches, inDust = Dust.ok && Desk.roomy() && !touch && !reduce.matches;
    // the game takes the whole window: fastfetch and old output come back after it (they have been read out)
    const before = [...out.children], fetched = !fetchBlock[0].hidden;
    before.forEach((el) => el.setAttribute('aria-live', 'off'));
    wipe(false);
    const wrap = make('div', 'term-o snake'), hud = make('p', 'snake-hud');
    wrap.append(hud);
    out.append(wrap);

    let best = 0;
    try { best = Number(localStorage.getItem('snake-best') || 0) || 0; } catch {}
    let body, dir, queue, food, score, steps = 0, timer, state, won = false, ended; // state: ready | run | over | paused
    const pace = () => Math.max(55, 115 - score * 3); // faster with every bite
    const { cols, rows, draw, crash, leave } = inDust ? inTheDust() : onCanvas();
    // the board in the terminal
    function onCanvas() {
      const canvas = make('canvas', 'snake-board'), CELL = touch ? 18 : 16;
      wrap.append(canvas);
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
      document.addEventListener('colours', recolour);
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

      canvas.addEventListener('click', () => go());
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
      return {
        cols, rows, draw,
        crash() { canvas.classList.add('is-over'); setTimeout(() => canvas.classList.remove('is-over'), 400); },
        leave() { document.removeEventListener('colours', recolour); },
      };
    }
    // the board in the dust: only its size is worked out here, about 500 cells in the form of the room
    function inTheDust() {
      const had = made, words = document.querySelectorAll('.ws-home > .side-l, #year');
      const makeWay = (on) => words.forEach((el) => el.toggleAttribute('inert', on)); // the words on the left and the year are out of the way meanwhile (home.css)
      const g = Desk.snake = { on: true, cols: 1, rows: 1, get body() { return body; }, get food() { return food; }, get steps() { return steps; }, get round() { return rounds; }, get pace() { return pace(); }, get state() { return state; }, get won() { return won; } };
      makeWay(true);
      const r = Desk.homeRoom(), high = (r.bottom - r.top) / 0.99, wide = (Math.min(r.right - r.left, (r.bottom - r.top) * 2.4) - innerHeight * 0.08) / 1.075, cell = Math.sqrt(wide * high / 560);
      g.cols = Math.max(12, Math.floor(wide / cell - 0.9));
      g.rows = Math.max(8, Math.floor(high / cell - 0.9));
      const click = (e) => { if (e.target.matches?.('#dust, html, body, main, .ws')) go(); }, section = (e) => makeWay(e.detail === 'home');
      addEventListener('click', click);
      addEventListener('ws:switch', section);
      document.addEventListener('layout-change', quit);
      made = { shape: 'snake', draw: () => Dust.remake('snake', {}) };
      showNow();
      return {
        cols: g.cols, rows: g.rows, draw() {}, crash() {},
        leave() {
          g.on = false;
          made = had;
          makeWay(false);
          removeEventListener('click', click);
          removeEventListener('ws:switch', section);
          document.removeEventListener('layout-change', quit);
          setTimeout(() => { if (Desk.snake === g) { Desk.snake = null; Dust.remake('snake', {}); } }, 1500); // it is still fading
        },
      };
    }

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
      dir = [1, 0]; queue = []; score = 0; state = 'ready'; won = false; rounds++;
      placeFood(); draw(); status();
    };
    const status = () => {
      const msg = (touch // short enough for one line, so the board stays where it is
        ? { ready: 'swipe to start', run: 'swipe to steer', paused: 'paused · tap to resume', over: 'over · tap to retry' }
        : { ready: 'arrows / wasd / hjkl', run: 'space pauses', paused: `paused · ${document.activeElement === input ? 'space' : 'click'} resumes`, over: `game over · ${document.activeElement === input ? 'enter' : 'click'} retries` })[state];
      hud.textContent = `${touch ? '' : 'snake · '}score ${score} · best ${best} · ${msg}`;
    };
    function step() {
      if (Desk.reading) return pause(); // Back on a phone opened a page over it
      if (queue.length) dir = queue.shift();
      const [hx, hy] = body[0];
      const nx = hx + dir[0], ny = hy + dir[1];
      const hit = nx < 0 || ny < 0 || nx >= cols || ny >= rows || body.slice(0, -1).some(([x, y]) => x === nx && y === ny);
      if (hit) return over();
      body.unshift([nx, ny]);
      steps++;
      if (nx === food[0] && ny === food[1]) {
        score++;
        if (!placeFood()) { draw(); return over(true); }
        tick();
        status();
      } else body.pop();
      draw();
    }
    function start() {
      if (state === 'over') reset();
      state = 'run'; status();
      tick();
    }
    function tick() {
      clearInterval(timer);
      timer = setInterval(step, pace());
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
    function over(full = false) {
      clearInterval(timer);
      state = 'over'; won = full;
      if (won) Desk.notify({ app: 'snake', title: 'you filled the board', body: `${score}. that’s the whole game.`, timeout: 4000 });
      if (newBest()) Desk.notify({ app: 'snake', title: 'new high score', body: `${score}. not bad.`, timeout: 3000 });
      status();
      crash();
    }
    function turn(dx, dy) {
      const last = queue.length ? queue[queue.length - 1] : dir;
      if (last[0] === -dx && last[1] === -dy) {
        if (state !== 'ready') return; // no reversing into yourself
        body.reverse(); dir = [dx, dy]; rounds++; // but before the first step it can still face the other way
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
      leave();
      wipe(fetched);
      out.append(...before);
      line(`snake: final score ${score} · best ${best}`, 'dim');
      ended();
    }
    const KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0] };
    const onBlur = () => { if (!touch) { pause(); status(); } }; // the click that took the focus has paused it already: space won't resume it now
    const away = (e) => { if (document.hidden || (e.type === 'pointerdown' && !wrap.contains(e.target))) pause(); }; // on a phone nothing blurs
    input.addEventListener('blur', onBlur);
    ['pointerdown', 'visibilitychange'].forEach((e) => document.addEventListener(e, away));
    const go = () => { if (!touch) input.focus({ preventScroll: true }); if (state !== 'run') start(); };
    game = {
      quit,
      key(e) {
        if (e.ctrlKey && (e.key === 'c' || e.key === 'l')) { e.preventDefault(); if (e.key === 'c') quit(); return; }
        if (e.key === 'Tab' || e.ctrlKey || e.metaKey || e.altKey) return;
        const by = Desk.keyOf(e), k = by.length === 1 ? by.toLowerCase() : by;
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
  async function grep(args, piped) {
    const flags = letters(args), words = args.filter((a) => a && !/^--?[a-z]+(=|$)/i.test(a)), same = (t) => t.replace(/[’‘]/g, "'"); // don't finds don’t
    if (words.length > 1 && /^[.~/*]+$/.test(words[words.length - 1])) words.pop(); // grep -r rust . : it looks everywhere anyway
    let q = words.join(' ').replace(/^["']|["']$/g, '');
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
    const pageText = await soon(Desk.file('/search.json').catch(() => null));
    if (!pageText) return line('grep: could not read the index', 'err');
    // grep rust glare: those words if a page has them, or else rust in glare
    let where = pageText;
    const file = words.length > 1 && named(words[words.length - 1]), there = () => where.some((p) => p.s.some(([, body]) => low(body).includes(low(q))));
    if (file && !there()) { where = pageText.filter((p) => p.u === file.href); q = words.slice(0, -1).join(' '); }
    const needle = low(q), names = flags.includes('l'), count = names || flags.includes('c'), re = there() ? null : pattern();
    const spots = (body) => { // [where, how long]
      if (re) return [...same(body).matchAll(re)].filter((m) => m[0]).map((m) => [m.index, m[0].length]);
      const at = [], hay = low(body);
      for (let i = hay.indexOf(needle); i >= 0; i = hay.indexOf(needle, i + needle.length)) at.push([i, q.length]);
      return at;
    };
    let hits = 0, files = 0, shown = 0, found = '';
    const MAX = piping ? Infinity : 24;
    for (const page of where) {
      const path = `~${page.u.replace(/\/$/, '')}.md`;
      let inPage = 0;
      for (const [h, body] of page.s) {
        for (const [at, long] of spots(body)) {
          hits++; inPage++;
          if (count || shown >= MAX) continue;
          let a = Math.max(0, at - 36), b = Math.min(body.length, at + long + 44);
          if (a > 0) a = body.indexOf(' ', a) + 1;
          if (b < body.length) b = body.lastIndexOf(' ', b);
          // the link takes the words around the match, and the next ones too if they are also further up
          const from = body.lastIndexOf(' ', at) + 1, all = `${h} ${body}`.toLowerCase(), at0 = all.length - body.length + from;
          let to = from, said = '';
          do {
            to = body.indexOf(' ', Math.max(to + 1, at + long));
            said = body.slice(from, to < 0 ? body.length : to).replace(/[.,;:!?)”’"]+$/, '');
          } while (to > 0 && all.indexOf(said.toLowerCase()) < at0);
          shaped(line('', 'term-grep'), page.u).append(
            wordsLink(page.u, said, `${path}${h ? `:${h}` : ''}`, h), make('span', 'tg-file', ': '),
            `${a > 0 ? '…' : ''}${body.slice(a, at)}`.replace('……', '…'), make('mark', '', body.slice(at, at + long)), `${body.slice(at + long, b)}${b < body.length ? '…' : ''}`.replace('……', '…'),
          );
          shown++;
        }
      }
      if (inPage) { files++; found = page.u; if (count) line().append(link(page.u, path), names ? '' : `: ${inPage}`); }
    }
    failed = !hits;
    if (!hits) return piping ? null : line(`grep: nothing matches “${q}”${where === pageText ? '' : ` in ${file.href}`}`, 'dim');
    if (files === 1) tells(found);
    line(`${plural(hits, 'match', 'es')} in ${plural(files, 'page')}${!count && hits > shown ? `, first ${shown} shown (grep -c ${q} counts per page)` : ''}`, 'dim');
  }

  /* ---------- blackjack: main.rs from blackjack-rust, ported ----------
     Same deck (24 x the 13 values = six decks, reshuffled under 15 cards),
     same rules, same messages. What is different: no login or saves.csv
     (chips live in localStorage, starting from 100), cards are drawn side
     by side, and a typo re-asks instead of ending the program. */
  let session = null; // while a game reads the prompt: what takes the next answer (null ends the game)
  const QUIT = Symbol('quit');
  function answer(v) { // a click instead of Enter
    input.value = '';
    line(`> ${v}`, 'dim').setAttribute('aria-live', 'off');
    session(v);
    if (!matchMedia('(pointer: coarse)').matches) input.focus({ preventScroll: true });
  }
  async function askInt(lines, placeholder) {
    for (;;) {
      lines.forEach((l) => {
        const [, text, n] = l.match(/^(.*): (\d)$/) || []; // "Hit: 1" can be clicked too
        if (!n) return line(l);
        const b = line().appendChild(document.createElement('button')), part = onTable(text);
        b.type = 'button';
        b.className = 'term-link term-pick';
        b.textContent = l;
        if (part) shaped(b, 'table', part);
        b.addEventListener('mousedown', (e) => e.preventDefault()); // the prompt keeps the focus, and a phone its keyboard away
        b.addEventListener('click', () => answer(n));
      });
      const v = await new Promise((res) => {
        session = res;
        input.placeholder = placeholder;
        scrollDown();
      });
      out.querySelectorAll('.term-pick').forEach((b) => { b.parentNode.setAttribute('aria-live', 'off'); b.replaceWith(b.textContent); }); // or a screen reader hears them all again
      if (v === null || /^(q|quit|exit)$/i.test(v)) throw QUIT;
      if (/^[+-]?\d+$/.test(v)) return Number(v);
      line('Please type a valid number!', 'err');
    }
  }
  function cards(values, whose) { // null is one face down. whose: the name of their part of the table
    const row = (box) => values.map(box).join('');
    noLonger('table', whose);
    drawing(shaped(line([
      row(() => '┌────┐ '),
      row((v) => (v ? `│ ${(v === 11 ? 'A' : String(v)).padEnd(2)} │ ` : '│////│ ')),
      row(() => '└────┘ '),
    ].join('\n'), 'term-pre'), 'table', whose), `cards: ${values.map((v) => (v === 11 ? 'ace' : v ?? 'and one face down')).join(', ')}`);
    deal();
  }
  // The same game on a table in the dust (dust/cards.js), once the program has said all it has to say for now. It can be
  // played there as well: `felt` is what lies on it, onTable the part of it that stands for a line of the program
  let felt = null, dealing = 0;
  const onTable = (text) => ({ Hit: 'shoe', Stand: `you-${(felt?.turn ?? 0) + 1}${felt?.pair ? ' split' : ''}`, 'Double Down': 'bet-1', Split: 'split', 'Keep Playing': 'shoe' })[text];
  function can(part) { // what a click there does: the same as the line that goes with it, or it moves the bet. Any other part only marks what the program says about it
    if (Desk.reading) return null; // the table is on that page for something else
    const named = [...out.querySelectorAll('[data-shape="table"]')].filter((el) => el.dataset.dust.split(' ').includes(part)), b = named.find((el) => el.matches('.term-pick') && el.dataset.dust.split(' ')[0] === part);
    if (b) return { says: b.textContent.replace(/: \d$/, '').toLowerCase(), line: b, go: () => { b.click(); setTimeout(() => felt.again?.()); } };
    const next = part.startsWith('chip-') && [...out.querySelectorAll('.term-pick')].find((el) => el.textContent.startsWith('Keep Playing'));
    if (next) return { says: `+${part.slice(5)}`, line: next, go: () => { next.click(); setTimeout(() => felt.bet?.(part)?.go?.()); } }; // a chip before the next hand starts it, with that as the bet
    return felt.bet?.(part) || (named.length && { line: named.pop() });
  }
  function deal() {
    clearTimeout(dealing);
    dealing = setTimeout(() => {
      made = { shape: 'table', draw: () => Dust.remake('table', { hand: felt }) };
      showNow(true);
      if (Dust.ok) showDust();
    });
  }
  addEventListener('home', () => { if (felt && Dust.ok) Dust.remake('table', { hand: felt }); }); // blackjack-rust's page lays other cards on it
  async function blackjack() {
    out.textContent = '';
    fetchBlock.forEach((el) => { el.hidden = true; });
    const had = made?.shape === 'table' ? null : made;
    let chips = 100;
    try { chips = Number(localStorage.getItem('bj-chips')) || 100; } catch {}

    heading('blackjack');
    line('My Rust blackjack, running here with the same rules: one player against the dealer, US rules, six decks, the dealer hits a soft 17, a natural pays 3:2.');
    line('No login here: your chips are kept in this browser. q or Ctrl+C leaves.', 'dim');
    openLink(projects.find((p) => p.slug === 'blackjack-rust'), 'the real one: open blackjack-rust');

    const fresh = () => Array(24).fill([2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 10, 10, 11]).flat();
    const shuffle = (d) => { for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } };
    let deck = fresh();
    shuffle(deck);
    const choice = (canDouble, canSplit) => askInt(
      ['Hit: 1', 'Stand: 2', ...(canDouble ? ['Double Down: 3'] : []), ...(canSplit ? ['Split: 4'] : [])],
      `1 hit · 2 stand${canDouble ? ' · 3 double' : ''}${canSplit ? ' · 4 split' : ''}`);

    const newHand = () => ({ cards: [], total: 0, aces: 0, bust: false });
    function give(hand, card) { // an ace counts 11 until that is too much
      hand.cards.push(card);
      hand.total += card;
      if (card === 11) hand.aces += 1;
      if (hand.total <= 21) return;
      if (hand.aces) { hand.total -= 10; hand.aces -= 1; } else hand.bust = true;
    }
    const lay = () => { felt = { dealer: [], hands: [], bets: [], chips, left: deck.length, can }; deal(); };
    const hit = (hand, whose) => { give(hand, deck.pop()); felt.left = deck.length; cards(hand.cards, whose); };
    const at21 = (hand) => hand.total === 21 && !!line('21! standing'); // there it stands by itself

    const stacks = [1, 5, 25, 100, 500].map((n) => `chip-${n}`).join(' ');
    const put = (n) => { input.value = n || ''; felt.bets = n ? [n] : []; deal(); };
    const betTyped = () => { const n = Number(input.value); if (felt.bet) { felt.bets = n > 0 && n <= chips && n % 1 === 0 ? [n] : []; deal(); } };
    input.addEventListener('input', betTyped);
    lay();
    try {
      let bet = 0, stake = 0; // stake: the bet before it was doubled
      while (chips > 0) {
        shaped(line(`Amount of chips: ${chips}`), 'table', stacks);
        if ((await askInt(['Keep Playing: 1', 'Stop: 2'], '1 keep playing · 2 stop')) !== 1) break;
        if (deck.length < 15) { line('Reshuffling deck...'); deck = fresh(); }
        shuffle(deck);
        noLonger('table'); // those cards are in the tray now
        shaped(line(`Cards remaining: ${deck.length}`), 'table', 'shoe');
        shaped(line(`Amount of chips: ${chips}`), 'table', stacks);
        lay();
        felt.bet = (part) => { // on the table: a chip goes to the bet, the bet comes back, and the shoe deals
          const n = felt.bets[0] || 0, chip = Number(part.match(/^chip-(\d+)$/)?.[1]);
          if (chip) return n + chip <= chips && { says: `+${chip}`, go: () => put(n + chip) };
          return n && { 'bet-1': { says: 'take it back', go: () => put(0) }, shoe: { says: 'deal', go: () => answer(String(n)) } }[part];
        };
        if (stake) felt.again = () => put(Math.min(stake, chips)); // whoever plays there goes on with the same bet
        for (;;) {
          bet = await askInt(['Your Bet:'], `your bet (1–${chips})`);
          if (chips >= bet && bet > 0) { stake = bet; break; }
          line(`You do not have the chips to bet ${bet}`);
          line(`You have ${chips} available`);
        }

        const dealer = newHand(), you = newHand();
        for (const hand of [dealer, dealer, you, you]) give(hand, deck.pop());
        const [first, second] = you.cards, dealerNatural = dealer.total === 21;
        let hands = [you], natural = you.total === 21;
        noLonger('table');
        Object.assign(felt, { dealer: [dealer.cards[0], null], hands: [you.cards], bets: [bet], bet: null, again: null, left: deck.length });
        line('----------'); line('DEALER CARDS');
        cards(felt.dealer, 'dealer');
        line('----------'); line('PLAYER CARDS');
        cards(you.cards, 'you-1');

        if (dealerNatural) line('DEALER HAS NATURAL BLACKJACK');
        else {
          for (let firstTurn = true; !at21(you); firstTurn = false) {
            const canDouble = firstTurn && chips >= bet * 2, canSplit = (felt.pair = canDouble && first === second);
            const play = await choice(canDouble, canSplit);
            if (play === 1) {
              natural = false; // a hit means it is no longer a natural
              hit(you, 'you-1');
              if (you.bust) break;
            } else if (play === 3 && canDouble) {
              bet += bet;
              felt.bets = [bet];
              natural = false;
              hit(you, 'you-1');
              break;
            } else if (play === 4 && canSplit) {
              hands = [newHand(), newHand()];
              hands.forEach((hand) => give(hand, first));
              Object.assign(felt, { hands: hands.map((hand) => hand.cards), bets: [bet, bet], pair: false });
              for (const [i, hand] of hands.entries()) {
                if (i) { line('----------'); line('NEXT HAND'); }
                felt.turn = i; // the hand that has to wait is dimmer
                do { hit(hand, `you-${i + 1}`); } while (!hand.bust && !at21(hand) && (await choice()) === 1);
              }
              felt.turn = null;
              break;
            } else break;
          }
        }

        // the dealer plays unless every player hand is already bust
        if (hands.some((hand) => !hand.bust)) {
          line('----------'); line('DEALER CARDS CONTINUED');
          line('the dealers cards were:');
          felt.dealer = dealer.cards;
          cards(dealer.cards, 'dealer');
          while (dealer.total <= 16 || (dealer.total === 17 && dealer.aces)) {
            line(`dealer hits on ${dealer.total}`);
            hit(dealer, 'dealer');
          }
        }

        const prize = natural ? Math.trunc((bet * 3) / 2) : bet; // a natural pays 3:2
        const result = (hand) => {
          if (hand.bust) return ['BUST', -bet];
          if (hand.total > dealer.total) return [natural ? 'YOU WON with natural' : 'YOU WON', prize];
          if (dealer.bust) return [natural ? 'YOU WON with natural' : 'YOU WON DEALER IS BUST', prize];
          if (hand.total < dealer.total) return ['YOU LOST', -bet];
          return natural && !dealerNatural ? ['YOU WON due to having natural', prize] : ['PUSH', 0];
        };
        const results = hands.map(result);
        Object.assign(felt, { says: results.map(([says]) => says), pays: results.map(([, pays]) => pays), pair: false });
        results.forEach(([says, pays], i) => { shaped(line(says), 'table', `says you-${i + 1}`); chips += pays; });
        deal();
        try { localStorage.setItem('bj-chips', String(chips)); } catch {}
      }
      if (!chips) { line('You ran out of chips'); line('next time you start again from 100.', 'dim'); }
    } catch (e) {
      if (e !== QUIT) throw e;
    } finally {
      session = null;
      felt.can = null; // it can still be looked at
      input.removeEventListener('input', betTyped);
      Desk.tip?.();
      const leave = (now) => { if (session || made?.shape !== 'table') return; clearTimeout(dealing); made = had; showNow(now); };
      if (chips) leave(true); else setTimeout(leave, 5000); // time to see what the last hand came to
      input.placeholder = 'type help';
      line(`blackjack: you leave with ${chips} chips`, 'dim');
    }
  }

  /* ---------- a line, read the way a shell does: quotes, $NAMES, $(…), < > | ; & && || ---------- */
  const VARS = { __proto__: null, USER: 'mark', HOME: '/home/mark', PWD: '/home/mark', SHELL: '/usr/bin/zsh', TERM: 'xterm-kitty', EDITOR: 'nvim' };
  // $(…) and $? have to wait for the commands before them: \x00…\x01 marks one, \x00…\x02 one in quotes
  function parse(text) { // [{ op, words }], op being what stands before it, or what is wrong with it
    const steps = [{ op: ';', words: [] }], fill = (w, end) => w.replace(/\\(.)|\$\(((?:[^()]|\([^()]*\))*)\)|`([^`]*)`|\$\?|\$\{?([a-z_]\w*)\}?/gi, (t, c, a, b, n) => c ?? (n ? VARS[n] ?? '' : `\x00${a ?? b ?? '?'}${end}`));
    let into = ''; // the < or > whose file comes next
    // a quote only counts round a whole word, so don't stays don't
    for (const [t, double, single] of text.replace(/[“”]/g, '"').matchAll(/"((?:\\.|[^"\\])*)"(?![^\s;|&<>])|'([^']*)'(?![^\s;|&<>])|&&|\|\|?|;|&(?=\s|$)|[012&]?>>?(?:&\d)?|<|(?:\\.|\$\((?:[^()]|\([^()]*\))*\)|`[^`]*`|&(?![&\s]|$)|[^\s;|&\\<>])+/g)) {
      const step = steps[steps.length - 1], { words } = step, ends = /^(;|&&?|\|\|?)$/.test(t), redirect = /^[012&]?[<>]/.test(t);
      if ((ends || redirect) && (into || (ends && !words.length && !step.fed))) return `parse error near \`${t}'`;
      if (ends) steps.push({ op: t === '&' ? ';' : t, words: [] });
      else if (redirect && /\d$/.test(t)) step[step.quiet ? 'hush' : 'both'] = true; // 2>&1: errors go where the rest goes
      else if (redirect) into = t;
      else {
        const w = single ?? (double != null ? fill(double.replace(/\\([$`"\\])?/g, (t, c) => (c ? t : '\\\\')), '\x02') : fill(t.replace(/^~(?=\/|$)/, VARS.HOME), '\x01'));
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
    echo(lost ? raw.trim() : cmdline);
    if (cmdline && !lost) history.push(cmdline);
    hIdx = history.length;
    if (!cmdline) return scrollDown();
    clearTimeout(pause);
    typed = said = null;
    read = '';
    leaving = false;
    const r = lost ? line(`zsh: event not found: ${lost}`, 'err') : await runSteps(cmdline);
    if (out.firstChild) win.classList.add('term-on'); // not after clear
    if (r !== 'noscroll') scrollDown();
    if (!leaving) showNow();
  }
  async function runSteps(text, asText) { // asText: a $(…), so what it prints comes back instead of staying
    const steps = parse(text), printed = [];
    if (typeof steps === 'string') { line(`zsh: ${steps}`, 'err'); return ''; }
    let r, piped, skip = false;
    for (const [i, { op, words, quiet, hush, both }] of steps.entries()) {
      if (op !== '|') { skip = op === '&&' ? failed : op === '||' && !failed; piped = null; }
      if (skip) continue;
      const args = await expand(words), from = out.lastChild, on = steps[i + 1]?.op === '|', told = said;
      piping = on || quiet || asText;
      failed = false;
      win.classList.add('term-on'); // before it runs: a game measures the room it has
      r = args.length ? exec(args, piped) : null;
      if (r?.then) { if (!game) scrollDown(); r = await r; }
      if (failed) said = told;
      if (said && !piping && (said !== told || op === '|')) for (let el = from?.isConnected ? from.nextSibling : out.firstChild; el; el = el.nextSibling) if (!el.dataset.shape) shaped(el, said.shape, said.parts?.join(' ')); // pointing at the answer shows it again, later on
      if (piping) { piped = take(from, both ? '.tip' : '.err, .tip'); if (quiet) piped = ''; else if (!on) printed.push(piped); }
      if (hush) for (const el of out.querySelectorAll('.err, .tip')) if (!from?.isConnected || from.compareDocumentPosition(el) & 4) el.remove();
    }
    piping = false;
    return asText ? printed.join('\n') : r;
  }
  async function expand(words) { // the parts parse marked
    const done = [], code = Number(failed);
    for (let w of words) {
      let split = false;
      for (let m; (m = w.match(/\x00([^\x01\x02]*)([\x01\x02])/)); split ||= m[2] === '\x01') {
        const text = m[1] === '?' ? code : await runSteps(m[1], true);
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
    else if (fn) {
      tells(SHOWS[name] || SHOWS[`${name} ${args[0]}`]);
      return fn(args, piped);
    }
    else if (program) return openPage(program);
    else if (!bare(name) || WORKSPACES.includes(bare(name))) return COMMANDS.cd([name]); // `projects` and .. go there
    else {
      line(`zsh: command not found: ${cmd}`, 'err');
      failed = 127;
      if (IN_PRACTICE.test(name)) return overThere();
      const near = name.length > 2 && [...visibleCommands, ...projects.map((p) => p.slug)].filter((w) => Math.abs(w.length - name.length) < 3).map((w) => [Desk.slips(name, w), w]).filter(([n, w]) => n <= (w.length > 7 ? 2 : 1)).sort((a, b) => a[0] - b[0])[0]?.[1];
      if (near) { // one slip away from something that exists: offer that, with the rest of the line as typed
        line('close to it: ', 'dim tip').append(shaped(runButton([near, ...args.map((a) => (/[\s;|&]/.test(a) ? `"${a}"` : a))].join(' ')), LIKE[near] || placeOf(near)));
      }
    }
  }

  /* ---------- completion ---------- */
  const visibleCommands = ['help', 'dust', 'plot', 'figlet', 'ls', 'cd', 'open', 'cat', 'tree', 'git', 'cal', 'man', 'fastfetch', 'wal', 'theme', 'snake', 'blackjack', 'bash', 'grep', 'head', 'tail', 'wc', 'fortune', 'cowsay', 'whoami', 'pwd', 'date', 'uptime', 'history', 'clear', 'echo', 'hyprctl'];
  let listed = null; // what Tab or Ctrl+R showed last: the next one, or Enter, takes it away
  function list(what, cmd) {
    listed?.remove();
    win.classList.add('term-on');
    listed = typeof what === 'string' ? line(what, 'dim') : columns(what.map((t) => { // pressing one does what typing the rest of it would
      const b = button(t, () => { input.value = input.value.replace(/[^\s;|&(/]*$/, '') + t + (t.endsWith('/') ? '' : ' '); listed?.remove(); input.focus({ preventScroll: true }); ahead(); });
      return shaped(b, !cmd ? LIKE[t] || placeOf(t) : cmd === 'dust' ? shapes().get(t) : cmd === 'help' ? LIKE[t] : placeOf(t));
    }), 'dim');
    scrollDown();
  }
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
    const hits = pool.filter((c) => c.toLowerCase().startsWith(name)), put = (end) => input.setRangeText(end, at - name.length, at, 'end');
    listed?.remove();
    if (!hits.length) return;
    if (hits.length === 1) return put(hits[0].trim() + (hits[0].endsWith('/') || /^\s/.test(rest) ? '' : ' '));
    // common prefix, then show the options like zsh does
    let pre = hits[0];
    hits.forEach((h) => { while (!h.startsWith(pre)) pre = pre.slice(0, -1); });
    if (pre.length > name.length) put(pre);
    else list(hits.map((h) => h.trim()), cmd);
  }

  /* ---------- the line at the prompt ----------
     Once it says in full what it is about, the dust shows that: it needn't wait for Enter.
     A graph and the words of figlet are drawn as you type them */
  function placeOf(path) { const dir = bare(path).replace(/\.md$/, ''); return WORKSPACES.includes(dir) ? dir : named(path)?.href; }
  async function about(text) {
    const cmd = text.split(/\s/)[0].toLowerCase(), rest = text.slice(cmd.length).trim(), words = rest.toLowerCase().split(/\s+/), only = (shape) => (Dust.has(shape) ? { shape } : null);
    if (!rest) return only(SHOWS[cmd] || (cmd === 'snake' ? cmd : placeOf(cmd)));
    if (cmd === 'figlet') return written(rest.replace(/^["']|["']$/g, ''));
    if (cmd === 'plot') { const Plot = await plotter(); try { return graphed(Plot.read(rest)); } catch { return /^(curve|surface)$/.test(typed?.shape) ? typed : null; } } // half a formula: the last whole one stays
    if (cmd === 'dust') return only(shapes().get(words[0]));
    if (cmd === 'wal') { const W = window.__wall, wall = W.list.find((u) => W.name(u).replace(/ /g, '-') === words.join('-')); return wall ? { shape: WALLS, wall } : null; }
    return only(SHOWS[`${cmd} ${words[0]}`] || (/^(cd|ls|dir|tree|cat|less|bat|open|xdg-open|glow|head|tail)$/.test(cmd) ? words.map(placeOf).filter(Boolean).pop() : null));
  }
  let pause = 0, read = '';
  function ahead() {
    clearTimeout(pause);
    if (Dust.ok && Desk.roomy()) pause = setTimeout(async () => {
      const text = input.value.split(/[|;&<>]/)[0].trim();
      if (text === read || game || session) return;
      read = text;
      const next = await about(text);
      if (read !== text || (!next && !typed)) return;
      typed = next;
      showNow();
    }, 280);
  }
  for (const by of ['input', 'keyup']) input.addEventListener(by, ahead); // keyup: Tab and the way through the history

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
    list(`${q && at < 0 ? 'failing ' : ''}bck-i-search: ${q}`);
  }
  function seeking(e) { // whether the key was for that
    const key = e.ctrlKey || e.metaKey || (e.altKey && /^([bfd]|Backspace)$/.test(e.key)) ? `^${e.key}` : e.key;
    if (!seek) {
      if (key !== '^r' || !history.length) return false;
      if (hIdx === history.length) draft = input.value;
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
  // the keys that move along the line, and the ones that also take what they pass: Ctrl+Y puts that back
  let cut = '';
  function edits(e) { // whether the key was one of them
    const key = e.ctrlKey ? `^${e.key}` : e.altKey ? `M-${e.key}` : '', v = input.value, at = input.selectionStart, end = v.length;
    const back = v.slice(0, at).replace(/\S+\s*$/, '').length, on = (re) => at + v.slice(at).match(re)[0].length; // Linux and Windows browsers keep Ctrl+W
    const to = { '^a': 0, '^e': end, '^u': 0, '^k': end, '^w': back, '^d': Math.min(at + 1, end), 'M-b': back, 'M-f': on(/^\S*\s*/), 'M-d': on(/^\s*\S*/), 'M-Backspace': back }[key];
    if (key === '^y' && cut) { input.setRangeText(cut, at, input.selectionEnd, 'end'); return true; }
    if (to == null || (key === '^d' && !v) || (to === at && /^(\^k|M)/.test(key))) return false; // at the end of the line Ctrl+K is still the search
    const from = Math.min(at, to), takes = /^(\^[ukwd]|M-(d|Backspace))$/.test(key);
    if (takes && key !== '^d') cut = v.slice(from, Math.max(at, to));
    if (takes) input.setRangeText('', from, Math.max(at, to));
    const now = takes ? from : to, x = input.scrollWidth * now / input.value.length;
    input.setSelectionRange(now, now);
    if (x < input.scrollLeft || x > input.scrollLeft + input.clientWidth) input.scrollLeft = x - input.clientWidth / 2; // on a long line the cursor stays in sight
    return true;
  }
  // Up and Down go through the lines that begin with what you typed, or through all of them if none does
  function recall(d) {
    if (hIdx === history.length) draft = input.value;
    const like = history.some((h) => h.startsWith(draft)) ? draft : '';
    let i = hIdx + d;
    while (history[i] != null && (history[i] === input.value || !history[i].startsWith(like))) i += d;
    if (i >= 0 && i <= history.length) input.value = history[hIdx = i] ?? draft;
    if (Desk.roomy()) scrollDown(); // you may have been reading further up
  }
  input.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // Enter picks a word there
    if (game) return game.key(e);
    if (!session && seeking(e)) return;
    if (edits(e)) { e.preventDefault(); return e.stopPropagation(); }
    if (session) {
      // a program (blackjack) is reading the prompt: Enter answers it, Ctrl+C / Esc ends it
      if (e.key === 'Enter') { e.preventDefault(); const v = input.value; input.value = ''; line(`> ${v}`, 'dim').setAttribute('aria-live', 'off'); scrollDown(); session(v.trim()); }
      else if (e.key === 'Escape' || (/^[cd]$/.test(e.key) && e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); input.value = ''; session(null); }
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
    if (e.key === 'ArrowUp' || (e.key === 'p' && e.ctrlKey)) { e.preventDefault(); return recall(-1); }
    if (e.key === 'ArrowDown' || (e.key === 'n' && e.ctrlKey)) { e.preventDefault(); return recall(1); }
    if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); COMMANDS.clear(); said = null; showNow(); return; }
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
    if (matchMedia('(pointer: coarse)').matches && e.target.closest('[data-shape]')) return; // that tap is for the dust, and the keyboard would come up over it
    input.focus({ preventScroll: true });
  });

  out.addEventListener('click', (e) => {
    const a = e.target.closest('a.term-link');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (a.dataset.cd) { e.preventDefault(); return Desk.goWorkspace?.(a.dataset.cd); }
    if (a.dataset.part != null) { e.preventDefault(); left = a; return Desk.visit(a.href, { part: a.dataset.part }); }
    const f = everything.find((x) => x.href === a.getAttribute('href'));
    // site pages open in place; anything else (a ?wall= share link) is a plain link
    if (f) { e.preventDefault(); openPage(f); }
  });

  function focusTerminal() {
    if (document.documentElement.classList.contains('bare')) Desk.bare(false); // f had hidden it
    if (Desk.home?.section !== 'home') Desk.goWorkspace?.('home');
    const take = () => { input.focus({ preventScroll: true }); if (Desk.roomy()) scrollDown(); };
    take(); // at once, or the first letters you type are lost
    if (document.activeElement !== input) setTimeout(take, 120); // the section is still on its way in
    if (!Desk.roomy()) input.scrollIntoView({ block: 'center', behavior: reduce.matches ? 'auto' : 'smooth' });
  }
  /* ---------- the other way round ----------
     Point at something in the dust and its name in the last answer is marked; a click there goes where that goes */
  let marked = [], press = [0, 0], typing = false;
  function listNames() { // part of the dust, or a shape → { els: what the last answer says about it, many: about how many parts that is }
    const asked = [...out.querySelectorAll('.fetch-cmd')].pop(), all = new Map();
    for (const el of out.querySelectorAll('[data-shape]')) {
      if (asked && !(asked.compareDocumentPosition(el) & 4)) continue;
      const parts = el.dataset.dust?.split(' '), many = parts?.length || 0;
      for (const name of parts || el.dataset.shape.split(' ')) { // a day in cal, not the month round it
        const had = all.get(name);
        if (!had || many < had.many) all.set(name, { els: [el], many }); else if (many === had.many) had.els.push(el);
      }
    }
    return all;
  }
  const inList = (part) => (/^row-\d$/.test(part) ? document.querySelectorAll('.ew a')[part.slice(4)]?.getAttribute('href') : part); // the small ones in `elsewhere` are its pages
  const canPoint = (e) => (said || made) && !(typed || game || session || Desk.reading) && Desk.roomy() && Desk.home?.section === 'home' && e.target.matches?.('#dust, html, body, main, .ws');
  function namesAt(e) {
    const now = said || made;
    if (!canPoint(e)) return [];
    names ||= listNames();
    const part = Dust.under(e.clientX, e.clientY, (name) => names.has(inList(name)));
    if (part == null) return [];
    const { els = [] } = names.get(part ? inList(part) : now.shape) || {};
    return Object.assign(part ? [...els] : els.filter((el) => el.matches('a, button')), { part, of: names });
  }
  function mark(els = [], e) {
    if (els[0] !== marked[0]) {
      marked.forEach((el) => el.classList.remove('is-told'));
      els.forEach((el) => el.classList.add('is-told'));
      if (els.part) Dust.hold([els.part]); else if (marked.part) showNow();
      if (els.part || marked.part) Desk.tip(els.part && !els[0].matches('.term-pre') ? [els[0].dataset.day ? '' : els[0].textContent, els[0].title].filter(Boolean).join(' · ') : '', e);
      marked = els;
    }
    if (els.length) win.closest('main').classList.add('on-shape');
  }
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') mark(e.buttons ? [] : namesAt(e), e); });
  for (const [on, by] of [[window, 'ws:switch'], [document, 'page'], [document.documentElement, 'pointerleave']]) on.addEventListener(by, () => mark());
  addEventListener('pointerdown', (e) => { press = [e.clientX, e.clientY]; typing = document.activeElement === input; });
  addEventListener('click', (e) => { // before home.js, for which a click ends just the dust
    const turned = Math.hypot(e.clientX - press[0], e.clientY - press[1]) > 5;
    if (turned && typing && Desk.roomy() && e.target.matches?.('#dust, html, body, main, .ws')) input.focus({ preventScroll: true }); // you turn what you made and type on
    if (turned || document.documentElement.classList.contains('bare')) return;
    const [el] = marked.part && marked.of === names && canPoint(e) ? marked : namesAt(e), to = el?.closest('a, button') || el?.querySelector('a, button');
    if (!to) return;
    e.stopPropagation(); // or home.js looks for what is there in the section it goes to, and presses that day as well
    to.focus({ preventScroll: true }); // where the keys are again when its page closes
    to.click();
  }, true);

  addEventListener('keydown', (e) => {
    if (Desk.keyOf(e) !== 't' || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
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
