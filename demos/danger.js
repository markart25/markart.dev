// demos/danger.js — the command checker on /shellfish/.
//
// The rules are src/danger.rs from shellfish, ported function by function:
// the same splitting into simple commands, the same wrappers peeled off, the
// same checks in the same order with the same words. Nothing typed here is
// run or sent anywhere. tools/site/danger-check.mjs compares it with the
// tests in danger.rs.

(() => {
  const SAFE = 0, CAUTION = 1, DANGER = 2;
  const HOME = '/home/mark';

  /* ---------- splitting a line into simple commands ---------- */
  function split(input) {
    const chars = Array.from(input), segments = [];
    let seg = { words: [], redirects: [] }, word = '', glob = false, inWord = false, pending = null, i = 0;
    const flushWord = () => {
      if (inWord) {
        if (pending !== null) { seg.redirects.push([pending, word]); pending = null; } else seg.words.push({ text: word, glob });
      }
      word = ''; glob = false; inWord = false;
    };
    const flushSeg = () => { if (seg.words.length || seg.redirects.length) { segments.push(seg); seg = { words: [], redirects: [] }; } };
    while (i < chars.length) {
      const c = chars[i];
      if (c === '\\') {
        if (i + 1 < chars.length) { if (chars[i + 1] !== '\n') { word += chars[i + 1]; inWord = true; } i += 2; } else i += 1;
        continue;
      }
      if (c === "'") {
        inWord = true; i += 1;
        while (i < chars.length && chars[i] !== "'") word += chars[i++];
        i += 1;
        continue;
      }
      if (c === '"') {
        inWord = true; i += 1;
        while (i < chars.length && chars[i] !== '"') {
          if (chars[i] === '\\' && i + 1 < chars.length && '"\\$`'.includes(chars[i + 1])) { word += chars[i + 1]; i += 2; continue; }
          word += chars[i++];
        }
        i += 1;
        continue;
      }
      if (c === '#' && !inWord) { while (i < chars.length && chars[i] !== '\n') i += 1; continue; } // a comment
      if (c === ' ' || c === '\t') { flushWord(); i += 1; continue; }
      if (';\n|&()`'.includes(c)) {
        if (c === '&' && chars[i + 1] === '>') { // `&>` is a redirect
          flushWord();
          let op = '&>'; i += 2;
          if (chars[i] === '>') { op += '>'; i += 1; }
          pending = op;
          continue;
        }
        if (c === '(' && word.endsWith('$') && inWord) word = word.slice(0, -1); // `$(` starts a command of its own
        flushWord(); pending = null; flushSeg(); i += 1;
        continue;
      }
      if (c === '<' || c === '>') {
        if (chars[i + 1] === '(') { flushWord(); flushSeg(); i += 2; continue; } // `<(` is like a subshell
        let op = '';
        if (inWord && /^[0-9]*$/.test(word)) { op = word; word = ''; inWord = false; } else flushWord(); // digits right before it are a file descriptor
        op += c; i += 1;
        while (i < chars.length && '><&|'.includes(chars[i])) op += chars[i++];
        pending = op;
        continue;
      }
      if (c === '*' || c === '?' || c === '[') glob = true;
      word += c; inWord = true; i += 1;
    }
    flushWord(); flushSeg();
    return segments;
  }

  /* ---------- helpers ---------- */
  const BLOCK_DEVICE = /^\/dev\/(sd[a-z]+\d*|nvme\d+(n\d+)?(p\d+)?|hd[a-z]\d*|vd[a-z]\d*|xvd[a-z]\d*|mmcblk\d+(p\d+)?|dm-\d+|md\d+|disk\/.+|mapper\/.+)$/;
  const isBlockDevice = (p) => BLOCK_DEVICE.test(p.trim());
  const isSystemFile = (p) => ['/etc/', '/boot/', '/usr/', '/bin/', '/sbin/', '/lib/'].some((d) => p.trim().startsWith(d));
  const basename = (s) => s.slice(s.lastIndexOf('/') + 1);
  const isAssignment = (s) => /^[A-Za-z_][A-Za-z0-9_]*=/.test(s);
  const isMode = (s) => /^-[rwxXst]+$/.test(s); // symbolic modes such as -x look like options
  const short = (t, c) => t.startsWith('-') && !t.startsWith('--') && t.includes(c);
  function startsWithVariable(s) {
    s = s.trim();
    if (!s.startsWith('$') || s.startsWith('$HOME') || s.startsWith('${HOME}') || s.startsWith('$PWD')) return false;
    return /^\$(\{[^}]*\}|[A-Za-z0-9_]*)\//.test(s) && !(s[1] === '{' && !s.includes('}'));
  }
  function isWorldWritable(mode) {
    if (/^[0-9]+$/.test(mode)) { const d = Number(mode.at(-1)); return d < 8 && (d & 2) !== 0; }
    return mode.split(',').some((part) => {
      const i = part.search(/[+=]/);
      if (i < 0) return false;
      const who = part.slice(0, i);
      return (who === '' || who.includes('a') || who.includes('o')) && part.slice(i + 1).includes('w');
    });
  }
  function skipOptions(words, withValue = []) {
    let i = 0;
    while (i < words.length) {
      const t = words[i].text;
      if (t === '--') return words.slice(i + 1);
      if (!t.startsWith('-') || t === '-') break;
      i += withValue.includes(t) ? 2 : 1;
    }
    return words.slice(i);
  }
  const SYSTEM = ['/bin', '/boot', '/dev', '/etc', '/home', '/lib', '/lib32', '/lib64', '/opt', '/proc', '/root', '/run', '/sbin', '/srv', '/sys', '/usr', '/var', '/efi', '/usr/bin', '/usr/lib', '/usr/local', '/usr/share', '/var/lib', '/boot/efi'];
  // the root, the home folder, here or above, or a top-level system folder; null for anywhere else
  function criticalPath(path, includeCwd) {
    const p = path.trim();
    if (!p) return null;
    for (const h of ['~', '$HOME', '${HOME}', HOME]) {
      if (p.startsWith(h) && ['', '*', '.*'].includes(p.slice(h.length).replace(/^\/+/, ''))) return 'your home directory';
    }
    let trimmed = p.replace(/\/+$/, '');
    if (trimmed.endsWith('/*')) trimmed = trimmed.slice(0, -2);
    if (trimmed === '' || trimmed === '/*' || p === '/') return '/ (the whole system)';
    if (includeCwd && ['.', './', '..', '../', './*', '../*', '*', '.*'].includes(p)) return ['.', './', './*', '*', '.*'].includes(p) ? 'the current directory' : 'the parent directory';
    return SYSTEM.includes(trimmed) ? `the system directory ${trimmed}` : null;
  }

  /* ---------- rules for the whole line ---------- */
  // env's NAME=value can only be read one way: with \S+= a link with "==== ==== …" in ?cmd= froze the tab (Rust's patterns don't backtrack)
  const PIPE_TO_SHELL = /\b(curl|wget|fetch|aria2c|http|xh)\b[^|;&]*\|\s*(sudo\s+(-\S+\s+)*|doas\s+|env\s+(\S[^\s=]*=\S*\s+)*)?(\/usr)?(\/bin\/)?(ba|z|fi|da|k|tc|c)?sh\b/;
  const SHELL_FROM_DOWNLOAD = /\b(ba|z|fi|da|k)?sh\s+(-\S+\s+)*(<\(\s*(curl|wget)\b|-c\s+["']?\$\(\s*(curl|wget)\b)/;
  const PIPE_TO_INTERPRETER = /\b(curl|wget)\b[^|;&]*\|\s*(sudo\s+)?(python3?|perl|ruby|node)\b/;
  const FUNC_DEF = /([A-Za-z_:.][\w:.]*)\s*\(\)\s*\{([^}]*)\}/g;
  function checkWhole(command, add) {
    if (PIPE_TO_SHELL.test(command) || SHELL_FROM_DOWNLOAD.test(command)) add(DANGER, 'runs a script straight from the internet (curl | sh)');
    else if (PIPE_TO_INTERPRETER.test(command)) add(DANGER, 'runs downloaded code without reviewing it');
    for (const [, name, inside] of command.matchAll(FUNC_DEF)) { // a function that pipes itself into itself
      const body = inside.replace(/\s/g, '');
      if (body.includes(`${name}|${name}&`) || body.includes(`${name}&${name}&`)) add(DANGER, 'this is a fork bomb: it will freeze the machine');
    }
  }

  /* ---------- one check per program ---------- */
  function checkRm(args, add) {
    let recursive = false, force = false, noPreserve = false, ended = false;
    const targets = [];
    for (const a of args) {
      const t = a.text;
      if (!ended && t === '--') ended = true;
      else if (!ended && t.startsWith('--')) { if (t === '--recursive') recursive = true; else if (t === '--force') force = true; else if (t === '--no-preserve-root') noPreserve = true; }
      else if (!ended && t.startsWith('-') && t.length > 1) { if (/[rR]/.test(t)) recursive = true; if (t.includes('f')) force = true; }
      else targets.push(a);
    }
    if (noPreserve) add(DANGER, 'rm --no-preserve-root can delete the whole system');
    const flags = recursive ? (force ? 'rm -rf' : 'rm -r') : force ? 'rm -f' : 'rm';
    for (const { text, glob } of targets) {
      const what = criticalPath(text, true);
      if (what) {
        if (recursive) add(DANGER, `${flags} on ${what} deletes everything in it`);
        else if (glob) add(DANGER, `${flags} with a wildcard on ${what}`);
        else add(CAUTION, `${flags} on ${what}`);
      } else if (glob) {
        if (recursive) add(DANGER, `${flags} with a wildcard (${text}) deletes everything it matches`);
        else add(CAUTION, `${flags} with a wildcard (${text})`);
      } else if (recursive && startsWithVariable(text)) add(DANGER, `${flags} ${text}: if the variable is empty this deletes from /`);
      else if (recursive) add(CAUTION, `${flags} permanently deletes ${text}`);
    }
  }
  const isRecursive = (args) => args.some((a) => a.text === '--recursive' || short(a.text, 'R'));
  function checkChmod(args, add) {
    const recursive = isRecursive(args), positional = args.filter((a) => !a.text.startsWith('-') || isMode(a.text));
    const mode = positional[0]?.text ?? '', open = isWorldWritable(mode);
    let critical = null;
    for (const t of positional.slice(1)) critical = criticalPath(t.text, false) ?? critical;
    if (recursive && open) add(DANGER, `chmod -R ${mode} makes everything world-writable`);
    else if (open) add(CAUTION, `chmod ${mode} makes files world-writable`);
    if (critical) {
      if (recursive) add(DANGER, `recursive chmod on ${critical} can break the system`);
      else if (open) add(DANGER, `chmod ${mode} on ${critical}`);
    }
  }
  function checkChown(cmd, args, add) {
    if (!isRecursive(args)) return;
    for (const t of args.filter((a) => !a.text.startsWith('-')).slice(1)) {
      const what = criticalPath(t.text, false);
      if (what) add(DANGER, `recursive ${cmd} on ${what} can break the system`);
    }
  }
  function checkDd(args, add) {
    for (const { text } of args) {
      if (!text.startsWith('of=')) continue;
      const target = text.slice(3);
      if (['/dev/null', '/dev/stdout', '-'].includes(target)) continue;
      add(DANGER, isBlockDevice(target) ? `dd overwrites the disk ${target}` : `dd writes raw bytes over ${target}`);
    }
  }
  function checkFind(args, add, depth) {
    const roots = [];
    for (const a of args) { if (a.text.startsWith('-') || a.text === '(' || a.text === '!') break; roots.push(a); }
    let critical = null;
    for (const r of roots) if ((critical = criticalPath(r.text, false))) break;
    const at = args.findIndex((a) => ['-exec', '-execdir', '-ok', '-okdir'].includes(a.text));
    if (at >= 0) {
      const rest = [];
      for (const { text } of args.slice(at + 1)) { if (text === ';' || text === '+') break; rest.push(text); }
      const inner = collect();
      classifyInto(rest.join(' ').replaceAll('{}', 'FILE'), inner.add, depth + 1);
      if (inner.level() > SAFE) add(critical ? DANGER : inner.level(), `find runs \`${rest.join(' ')}\` on every match`);
    }
    if (args.some((a) => a.text === '-delete')) { if (critical) add(DANGER, `find -delete under ${critical}`); else add(CAUTION, 'find -delete removes every match'); }
  }
  function checkGit(args, add) {
    let i = 0;
    while (i < args.length) { // global options come before the subcommand
      const t = args[i].text;
      if (['-C', '-c', '--git-dir', '--work-tree', '--namespace'].includes(t)) i += 2; else if (t.startsWith('-')) i += 1; else break;
    }
    if (i >= args.length) return;
    const sub = args[i].text, rest = args.slice(i + 1).map((a) => a.text), has = (f) => rest.includes(f), hasShort = (c) => rest.some((t) => short(t, c));
    if (sub === 'push') {
      if (has('--force') || hasShort('f') || rest.some((t) => t.startsWith('+'))) add(DANGER, "git push --force can overwrite other people's commits");
      else if (rest.some((t) => t.startsWith('--force-with-lease') || t.startsWith('--force-if-includes'))) add(CAUTION, 'force-pushes (with lease)');
      if (has('--delete') || hasShort('d') || rest.some((t) => t.startsWith(':') && t.length > 1)) add(CAUTION, 'deletes a remote branch');
      if (has('--mirror')) add(DANGER, 'git push --mirror can delete remote branches');
    } else if (sub === 'reset') {
      if (has('--hard')) add(DANGER, 'git reset --hard throws away uncommitted changes');
      else if (has('--merge') || has('--keep')) add(CAUTION, 'git reset can discard changes');
    } else if (sub === 'clean') {
      if (has('--force') || hasShort('f')) add(hasShort('x') || hasShort('X') ? DANGER : CAUTION, 'git clean deletes untracked files');
    } else if (sub === 'checkout' || sub === 'restore') {
      if (has('.') || (sub === 'checkout' && has('--'))) add(CAUTION, 'discards uncommitted changes');
      if (has('--force') || (sub === 'checkout' && hasShort('f'))) add(CAUTION, 'throws away local changes');
    } else if (sub === 'branch') {
      if (has('-D') || (has('--delete') && has('--force'))) add(CAUTION, 'force-deletes a branch');
    } else if (sub === 'stash') {
      if (rest[0] === 'clear' || rest[0] === 'drop') add(CAUTION, 'deletes stashed changes');
    } else if (sub === 'filter-branch' || sub === 'filter-repo') add(CAUTION, 'rewrites the repository history');
  }

  /* ---------- one simple command ---------- */
  const PARTITIONERS = ['fdisk', 'cfdisk', 'gdisk', 'parted', 'sfdisk', 'sgdisk', 'cgdisk'];
  const RUNNERS = ['command', 'builtin', 'exec', 'nohup', 'time', 'stdbuf', 'unbuffer', 'chronic', 'caffeinate', 'systemd-inhibit'];
  function checkSegment(seg, add, depth) {
    for (const [op, target] of seg.redirects) {
      if (op.includes('>') && isBlockDevice(target)) add(DANGER, `writes directly to the disk device ${target}`);
      else if (op.includes('>') && isSystemFile(target)) add(CAUTION, `overwrites the system file ${target}`);
    }
    let words = seg.words;
    for (;;) { // peel off whatever only runs another command
      if (!words.length) return;
      if (isAssignment(words[0].text)) { words = words.slice(1); continue; }
      const name = basename(words[0].text), rest = words.slice(1);
      if (['sudo', 'doas', 'pkexec', 'run0'].includes(name)) {
        add(CAUTION, `runs with root privileges (${name})`);
        words = skipOptions(rest, ['-u', '-g', '-C', '-h', '-p', '-U', '-r', '-t', '-D', '-R']);
      } else if (name === 'env') {
        words = skipOptions(rest, ['-u', '-C', '-S']);
        while (words.length && isAssignment(words[0].text)) words = words.slice(1);
      } else if (name === 'nice') words = skipOptions(rest, ['-n']);
      else if (name === 'ionice') words = skipOptions(rest, ['-c', '-n', '-p', '-P', '-u']);
      else if (name === 'timeout') words = skipOptions(rest, ['-s', '-k']).slice(1); // and the duration
      else if (RUNNERS.includes(name)) words = skipOptions(rest);
      else if (name === 'xargs') words = skipOptions(rest, ['-I', '-i', '-n', '-L', '-l', '-P', '-d', '-E', '-e', '-s', '-a', '--max-args', '--max-procs', '--delimiter', '--arg-file']);
      else break;
    }
    const cmd = basename(words[0].text), args = words.slice(1), any = (list) => args.some((a) => list.includes(a.text));
    switch (cmd) {
      case 'rm': return checkRm(args, add);
      case 'dd': return checkDd(args, add);
      case 'shred': return args.some((a) => isBlockDevice(a.text)) ? add(DANGER, 'shred destroys a whole disk') : add(CAUTION, 'shred permanently destroys file contents');
      case 'wipefs': if (args.length && !any(['-n', '--no-act'])) add(DANGER, 'wipefs erases filesystem signatures'); return;
      case 'chmod': return checkChmod(args, add);
      case 'chown': case 'chgrp': return checkChown(cmd, args, add);
      case 'git': return checkGit(args, add);
      case 'tee': case 'cp': case 'mv': case 'install': case 'pv': case 'badblocks': case 'cat': {
        const dev = args.find((a) => isBlockDevice(a.text));
        if (dev && ((cmd !== 'cat' && cmd !== 'pv') || seg.redirects.some(([op]) => op.includes('>')))) add(DANGER, `writes directly to the disk device ${dev.text}`);
        if (cmd === 'mv' && args.at(-1)?.text === '/dev/null') add(DANGER, 'moving files to /dev/null destroys them');
        return;
      }
      case 'find': return checkFind(args, add, depth);
      case 'kill': if (args.length >= 2 && args.at(-1).text === '-1') add(DANGER, 'kill -1 signals every process you own'); return;
      case 'crontab': if (any(['-r'])) add(DANGER, 'crontab -r deletes all your cron jobs'); return;
      case 'shutdown': case 'reboot': case 'poweroff': case 'halt': return add(CAUTION, `${cmd} turns off or restarts the machine`);
      case 'systemctl': case 'loginctl': if (any(['poweroff', 'reboot', 'halt', 'kexec', 'suspend', 'hibernate'])) add(CAUTION, 'turns off, suspends or restarts the machine'); return;
      case 'sh': case 'bash': case 'zsh': case 'fish': case 'dash': case 'ksh': case 'su': { // look inside sh -c '…'
        const at = args.findIndex((a) => a.text === '-c');
        if (at >= 0 && args[at + 1]) classifyInto(args[at + 1].text, add, depth + 1);
        return;
      }
      case 'eval': return classifyInto(args.map((a) => a.text).join(' '), add, depth + 1);
    }
    if (['mkfs', 'mke2fs', 'mkswap', 'mkdosfs', 'mkntfs', 'mkexfatfs'].includes(cmd) || cmd.startsWith('mkfs.')) add(DANGER, `${cmd} formats a filesystem and erases its data`);
    else if (PARTITIONERS.includes(cmd) && args.length && !any(['-l', '--list', '-p', '--print', 'print', '-d', '--dump'])) add(DANGER, `${cmd} can rewrite the partition table`);
  }

  function collect() {
    const found = [];
    return { found, add: (level, reason) => { if (!found.some((f) => f.reason === reason)) found.push({ level, reason }); }, level: () => Math.max(SAFE, ...found.map((f) => f.level)) };
  }
  let inside = []; // the commands found within others (sh -c, eval, find -exec), for the demo to show
  function classifyInto(command, add, depth) {
    if (depth > 4) return;
    if (depth && command.trim()) inside.push(command.trim());
    checkWhole(command, add);
    for (const seg of split(command)) checkSegment(seg, add, depth);
  }
  function classify(command) { // the worst first, as on the card
    const all = collect();
    inside = [];
    classifyInto(command, all.add, 0);
    return { level: all.level(), reasons: all.found.sort((a, b) => b.level - a.level).map((f) => f.reason), inside };
  }

  /* ---------- what is typed: encode_for_prompt in src/app.rs ---------- */
  const CONTROL = /[\0-\x1f\x7f-\x9f]/g;
  function encodeForPrompt(command, bracketed) {
    const cleaned = command.trim().replace(/\t/g, ' ').replace(CONTROL, (c) => (c === '\n' ? c : ''));
    if (bracketed) return `\x1b[200~${cleaned}\x1b[201~`;
    let out = '';
    for (const line of cleaned.split('\n').map((l) => l.trim())) { // continuation lines get a space, separate commands get "; "
      if (line && out) out = out.replace(/\\$/, '') + (/(\\|\||&&)$/.test(out) ? ' ' : '; ');
      out += line;
    }
    return out;
  }

  if (typeof document === 'undefined') { globalThis.danger = { classify, encodeForPrompt }; return; } // the check in tools/site

  /* ---------- the demo ---------- */
  const host = document.getElementById('sf-demo');
  if (!host) return;
  const $ = (k) => host.querySelector(`[data-${k}]`), input = host.querySelector('textarea');
  const LEVEL = [['SAFE', 'sf-safe', 'typed at your prompt as soon as you ask'], ['CAUTION', 'sf-warn', 'typed as soon as you ask, with this on the card'], ['DANGER', 'sf-danger', 'not typed until you confirm it with ']];
  const text = (tag, s, cls) => { const el = document.createElement(tag); el.textContent = s; if (cls) el.className = cls; return el; };
  // in dust, a line is the last turn of the shell, shared out between its commands from the opening
  // in, and what runs inside one of them is the turn within that
  const RIBS = Array.from({ length: 15 }, (_, i) => `rib-${i}`);
  // The animal in the dust goes by a risk (dust/shellfish.js): that of the badge or the example you point at, or
  // else of the command in the box, while that is on screen
  const badges = document.querySelector('.sf-badges');
  let risk = SAFE, seen = false, aimed = null, waiting = 0;
  function feel() {
    const mood = `${aimed ?? (seen ? risk : SAFE)}`;
    if (host.dataset.mood === mood) return;
    host.dataset.mood = mood;
    window.Dust?.settle?.(); // with reduced motion it only looks again when something changed
  }
  function aim(e, wait = 0) {
    const el = e?.target.closest('.sf-badges li, #sf-demo [data-try]');
    clearTimeout(waiting);
    waiting = setTimeout(() => {
      aimed = !el ? null : el.dataset.try ? classify(el.dataset.try).level : [...badges.children].indexOf(el);
      feel();
    }, el ? wait : 0);
  }
  for (const el of badges ? [badges, host] : []) {
    el.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') aim(e, 110); }); // not when you only pass
    el.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') aim(); });
  }
  host.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) aim(e); });
  host.addEventListener('focusout', () => aim());
  badges?.addEventListener('click', (e) => aim(e)); // a finger, until it touches the screen again
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && aimed !== null) aim(); }, { signal: window.Desk?.page?.signal });
  new IntersectionObserver(([e]) => { seen = e.intersectionRatio > 0.9; feel(); }, { threshold: 0.95 }).observe(input);

  function check() {
    input.parentElement.dataset.text = input.value; // what it grows with
    const command = input.value.trim(), { level, reasons, inside } = classify(command), parts = split(command);
    host.classList.toggle('is-empty', !command);
    risk = level;
    feel();
    const [name, cls, then] = LEVEL[level], v = $('verdict');
    v.className = `sf-verdict ${cls}`;
    v.replaceChildren(...(command ? [text('b', name), ' ', then, ...(level === DANGER ? [text('kbd', 'y', 'kbd')] : [])] : ['type a command']));
    $('why').replaceChildren(...reasons.map((r) => text('li', r)));
    const seen = $('seen');
    seen.replaceChildren();
    const list = (codes, part) => codes.forEach((c, i) => { const el = text('code', c); el.dataset.dust = part(i); seen.append(i ? ', ' : '', el); });
    if (parts.length > 1) {
      seen.append(`It reads this as ${parts.length} commands: `);
      list(parts.map((p) => [...p.words.map((w) => (/\s/.test(w.text) || !w.text ? `'${w.text}'` : w.text)), ...p.redirects.map((r) => r.join(' '))].join(' ')), (i) => RIBS.filter((_, k) => Math.floor(k * parts.length / 15) === i).join(' '));
    }
    if (inside.length) { seen.append(parts.length > 1 ? '. And it looks inside: ' : 'It looks inside: '); list(inside, () => 'inside'); }
  }
  input.addEventListener('input', check);
  host.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { input.value = b.dataset.try; check(); }));
  const shared = window.Share?.get('cmd');
  if (shared) input.value = shared.slice(0, 300);
  window.Share?.button(host.querySelector('[data-try]').parentElement, () => ({ cmd: input.value.trim() }), '#sf-demo');
  check();

  /* ---------- the bytes that reach the shell ---------- */
  const typing = document.getElementById('sf-type'), reply = typing?.querySelector('textarea');
  if (!reply) return;
  const LETTER = { r: '\r', n: '\n', t: '\t', '\\': '\\' };
  const read = (s) => s.replace(/\\(?:([rnt\\])|(?:x|u00)([0-9a-f]{2}))/gi, (all, c, hex) => (hex ? String.fromCharCode(parseInt(hex, 16)) : LETTER[c] ?? all));
  const spell = (c) => ({ '\r': '\\r', '\n': '\\n', '\t': '\\t' }[c] || `\\x${c.charCodeAt(0).toString(16).padStart(2, '0')}`);
  const show = (key, s) => typing.querySelector(`[data-${key}]`).replaceChildren(...s.split(/(\x1b\[20[01]~|[\0-\x1f\x7f-\x9f])/).map((p, i) => (i % 2 ? text('b', p.replace(CONTROL, spell)) : p)));
  function type() {
    reply.parentElement.dataset.text = reply.value;
    const raw = read(reply.value), on = encodeForPrompt(raw, true), kept = on.split('\n').length - 1;
    let lines = 0;
    show('on', on);
    show('off', encodeForPrompt(raw, false));
    show('gone', (raw.match(CONTROL) || []).filter((c) => c !== '\t' && (c !== '\n' || ++lines > kept)).join(' ') || 'nothing');
  }
  reply.addEventListener('input', type);
  typing.querySelectorAll('[data-try]').forEach((b) => b.addEventListener('click', () => { reply.value = b.dataset.try; type(); }));
  type();
})();
