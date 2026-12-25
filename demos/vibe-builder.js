// demos/vibe-builder.js — the command builder on /vibe/.
//
// Every choice here is a real argument of vibe.py (see build_parser and the
// examples in its --help): the target (a duration, inf, claude, @time),
// --pid, `-- command`, --headless, --screen / --no-screen, --battery,
// --at-end, --warn, --grace and --push. The duration and time checks follow
// parse_duration and parse_clock, so a command built here is one vibe accepts.

(() => {
  const host = document.getElementById('vibe-builder');
  if (!host) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const mode = $('mode'), out = $('out'), note = $('note');

  // parse_duration: 2h, 90m, 1h30m, 45s, 1:30, or a bare number of hours
  function duration(text, allowZero = false) {
    const t = text.trim().toLowerCase().replace(/\s+/g, '');
    if (allowZero && ['0', 'off', 'no', 'none', 'never'].includes(t)) return 0;
    if (['inf', 'infinite', 'infinity', 'forever', '∞'].includes(t)) return allowZero ? 'it can’t be endless' : 'for that, pick “until I stop it”';
    if (!allowZero && /^@|\d[ap]m$/.test(t)) return 'for that, pick “until a time of day”';
    let secs = null, m;
    if (/^\d+(\.\d+)?$/.test(t)) secs = parseFloat(t) * 3600;
    else if ((m = t.match(/^(\d+):([0-5]?\d)$/))) secs = m[1] * 3600 + m[2] * 60;
    else if (t && (m = t.match(/^(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?(?:(\d+)s)?$/))) secs = parseFloat(m[1] || 0) * 3600 + parseInt(m[2] || 0, 10) * 60 + parseInt(m[3] || 0, 10);
    if (secs === null) return 'try 2h, 90m, 1h30m, 1:30 or a number of hours';
    secs = Math.round(secs);
    if (secs <= 0) return 'a duration must be more than zero';
    if (secs > 99 * 3600 + 59 * 60 + 59) return `the longest is 99h 59m${allowZero ? '' : '; for more, pick “until I stop it”'}`;
    return secs;
  }
  const quote = (s) => (/^[A-Za-z0-9_@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`);

  function next(h, m) { // when the clock says that next
    const end = new Date();
    end.setHours(h, m, 0, 0);
    if (end <= new Date()) end.setDate(end.getDate() + 1);
    return end;
  }
  const until = (text) => { // seconds until @18:30 or 6pm
    const m = text.match(/^@?(\d{1,2})(?::(\d\d))?(am|pm)?$/);
    return m ? (next((m[1] % (m[3] ? 12 : 24)) + (m[3] === 'pm' ? 12 : 0), m[2] || 0) - new Date()) / 1000 : 0;
  };
  // vibe's ends_at: 18:30, tomorrow 01:10, Fri 09:00
  const at = (secs) => {
    const end = new Date(Date.now() + secs * 1000), day = new Date();
    const time = end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (end.toDateString() === day.toDateString()) return time;
    day.setDate(day.getDate() + 1);
    return `${end.toDateString() === day.toDateString() ? 'tomorrow' : end.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  };
  // vibe's human: 1h 30m, 45s
  const human = (secs) => { const s = Math.ceil(secs), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return [h && `${h}h`, m && `${m}m`, s % 60 && !h && `${s % 60}s`].filter(Boolean).join(' '); };

  // What vibe does when you run that goes to the clock beside the page (dust/curses.js): from when it keeps the machine
  // awake, to when (0 if nobody knows), and what it says. Without its TUI there is only what it prints
  const fold = (text) => text.split(' ').reduce((lines, word) => { if (`${lines.at(-1)} ${word}`.length > 28) lines.push(word); else lines.push(`${lines.pop()} ${word}`); return lines; }, ['']).map((line) => line.trim().slice(0, 40)).filter(Boolean);
  function session(target, line, quiet) {
    const from = Date.now(), pid = target.match(/^--pid (.+)/)?.[1], cmd = target.match(/^-- (.+)/)?.[1], long = /^@|\d[ap]m$/.test(target) ? until(target) : duration(target);
    if (long > 0) { const says = `for ${human(long)} (until ${at(long)})`; return { from, to: from + long * 1000, print: quiet && [...fold(`$ ${line}`), ...fold(`vibe: Staying awake ${says}`)] }; }
    const says = target === 'inf' ? 'you stop it' : /^claude$/i.test(pid || target) ? 'Claude Code is done' : cmd ? `\`${cmd.length > 40 ? `${cmd.slice(0, 39)}…` : cmd}\` finishes` : pid.includes(',') ? `${pid.split(',').length} processes exit` : /^\d+$/.test(pid) ? `PID ${pid} exits` : `every ${pid} process exits`;
    return { from, to: target === 'inf' ? Infinity : 0, line: `until ${says}`, print: (quiet || cmd) && [...fold(`$ ${line}`), ...fold(`vibe: Staying awake until ${says}`)] };
  }
  const { Desk = {}, Dust } = window, page = Desk.page?.el || document;
  let mine = null; // what the builder says
  function show(what) { Desk.vibe.session = what; Dust?.settle?.(); }

  // vibe starts one program itself, so what only a shell understands (a && b, a & b, a | b, A=1 cmd) has to go through sh -c
  function wrap(cmd) {
    let q = '', plain = '';
    for (let i = 0; i < cmd.length; i++) {
      if (cmd[i] === '\\' && q !== "'") { if (++i === cmd.length) return null; plain += '_'; } else if (q) { if (cmd[i] === q) q = ''; } else if (cmd[i] === '"' || cmd[i] === "'") q = cmd[i]; else plain += cmd[i];
    }
    if (q || /(\||&&)\s*$/.test(plain)) return null; // not finished
    return /[;|]|[^<>]&(?!>|$)|^\(|^\w+=/.test(plain) ? `sh -c ${quote(cmd)}` : cmd;
  }

  function build(e) {
    let lasts = 0, target = ''; // seconds, when it is known
    const parts = ['vibe'], problems = [], says = [];
    const add = (say, ...words) => { says.push(say); parts.push(...words); };
    const shown = (k) => !$(k).closest('[data-for]')?.hidden, v = (k) => (shown(k) ? $(k).value.trim() : '');
    host.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(mode.value); });
    let tail = '';
    if (mode.value === 'timer') {
      const d = duration(v('dur') || '2h');
      if (typeof d === 'string') problems.push(d); else { lasts = d; target = v('dur') || '2h'; add(`stays awake for that long (until ${at(d)} if you start it now), then lets the machine sleep again`, v('dur').replace(/\s+/g, '') || '2h'); }
    } else if (mode.value === 'clock') {
      const t = v('time');
      if (!t) problems.push('pick a time of day'); else { const end = next(...t.split(':')); lasts = (end - Date.now()) / 1000; target = `@${t}`; add(`stays awake until ${t} ${end.getDate() === new Date().getDate() ? 'today' : 'tomorrow'}, then lets the machine sleep again`, `@${t}`); }
    } else if (mode.value === 'claude') add('stays awake until Claude Code is done', target = 'claude');
    else if (mode.value === 'inf') add('stays awake until you stop it', target = 'inf');
    else if (mode.value === 'pid') {
      const p = v('pid'), list = p.split(/[,\s]+/).filter(Boolean), pids = list.every((x) => /^\d+$/.test(x)); // make_watcher: several PIDs, or one name
      if (!list.length || p[0] === '-') problems.push('give a process ID or a process name');
      else if (!pids && list.length > 1) problems.push('one process name at a time, or several PIDs');
      else add(`stays awake until ${/^claude$/i.test(p) ? 'Claude Code is done' : `${list.length > 1 ? `processes ${list.join(', ')} have` : `${pids ? 'process' : 'every process called'} ${p} has`} exited (has to be running when you start vibe)`}`, '--pid', quote(target = pids ? list.join(',') : p));
    } else if (mode.value === 'cmd') {
      const c = v('cmd');
      const run = wrap(c);
      if (!c) problems.push('give the command to run'); else if (!run) problems.push('the command isn’t finished'); else { target = tail = ` -- ${run}`; says.push(`runs the command${run === c ? '' : ', all of it in one shell,'} and stays awake until it finishes`); }
    }
    if ($('headless').checked && shown('headless')) add('no TUI: it prints what happens and exits when the session ends', '--headless');
    if ($('screen').value === 'on') add('keeps the screen on too', '--screen');
    if ($('screen').value === 'off') add('lets the screen turn off', '--no-screen');
    if (v('battery') !== '') {
      const t = v('battery').toLowerCase().replace(/[%\s]+$/, ''), b = ['off', 'no', 'none'].includes(t) ? 0 : /^\d+$/.test(t) ? Number(t) : 100;
      if (b > 99) problems.push('battery is a percent from 0 to 99'); else add(b ? `on battery, stops below ${b}%` : 'never stops for a low battery', '--battery', b);
    }
    if (v('end')) add({ nothing: 'does nothing special when the session ends', sleep: 'puts the machine to sleep when the session ends by itself', lock: 'locks the screen when the session ends by itself' }[v('end')], '--at-end', v('end'));
    if (v('warn') !== '') {
      const w = duration(v('warn'), true);
      if (typeof w === 'string') problems.push(`warn: ${w}`); else add(!w ? 'no warning before the end' : w < lasts ? 'notifies you that long before the end' : 'no warning, as it’s over sooner than that', '--warn', v('warn').replace(/\s+/g, ''));
    }
    if (v('grace') !== '') {
      const g = duration(v('grace'), true);
      if (typeof g === 'string') problems.push(`grace: ${g}`); else add(g ? 'waits that long after the last Claude Code exits' : 'lets go as soon as the last Claude Code exits', '--grace', v('grace').replace(/\s+/g, ''));
    }
    if (v('push') !== '') {
      if (!/^https?:\/\/[^\s/]+/.test(v('push'))) problems.push('push needs an http(s) URL'); else add('also sends end and battery alerts to that ntfy topic', '--push', quote(v('push')));
    }
    const ok = !problems.length;
    const line = ok ? parts.join(' ') + tail : '…', said = ok ? `This ${says.join('; ')}.` : problems.join(' · ');
    if (line !== out.textContent) out.textContent = ''; // what hasn't changed stays: you may be selecting it
    if (!out.firstChild) line.split(' ').forEach((word, i) => { // a flag stays in one piece at the end of a line
      const w = document.createElement('span');
      w.textContent = word;
      if (word.startsWith('--')) w.className = 'nw';
      out.append(i ? ' ' : '', w);
    });
    $('copy').disabled = !ok;
    if (said !== note.textContent) {
      if (!e) { const how = note.getAttribute('aria-live'); note.setAttribute('aria-live', 'off'); setTimeout(() => note.setAttribute('aria-live', how), 400); } // the clock moving on isn't news
      note.textContent = said;
    }
    note.classList.toggle('is-bad', !ok);
    if (ok && (e || !mine)) show(mine = session(mode.value === 'pid' ? `--pid ${target}` : target.trim(), line, $('headless').checked && shown('headless'))); // not every ten seconds: it is running
  }
  host.addEventListener('input', build);
  // on a phone the clock is further up: a strip of it comes, but not over the command, nor over what was just changed
  host.addEventListener('change', (e) => { build(e); if (e.target.getBoundingClientRect().bottom < innerHeight * 0.68) Dust?.near?.(out); });
  $('copy').addEventListener('click', async () => {
    if (!await Desk.copy(out.textContent, $('copy'))) getSelection()?.selectAllChildren(out); // ready to copy by hand
  });
  // the rim of the clock was turned to a time of day, or, without one, let go
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  Desk.vibe = { until(time) {
    if (time) { mode.value = 'clock'; $('time').value = time; $('time').dispatchEvent(new Event('input', { bubbles: true })); return; }
    const { top, bottom } = host.getBoundingClientRect();
    if (top < 60 || bottom > innerHeight) host.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
  } };
  build();
  const signal = Desk.page?.signal, clock = setInterval(() => { if (!document.hidden) build(); }, 10000); // "until 18:30" is from now on

  // Point at one of the ways to run it, or at a line of its log, and the clock does that
  let over = null, waiting = 0, from = 0;
  const minutes = (t) => { const [h, m] = t.split(':'); return h * 60 + +m; };
  function example(el) {
    if (!el) return null;
    if (el.dataset.ended !== undefined) return { from: 0, to: 1 };
    const line = el.textContent.trim(), log = line.match(/^(\d\d:\d\d) → (\d\d:\d\d) +(.+?) {2,}(.+?) {2,}(.+)$/);
    if (!log) return session(line, `vibe ${line}`);
    const [, a, b, long, what, end] = log, first = Math.floor(minutes(a) / 5);
    return { from: 0, to: 0, print: ['$ vibe log', `${a} → ${b}  ${long}`, what, end], arc: [first % 144, Math.ceil(minutes(b) / 5) - first || 1] };
  }
  const exampleAt = (t) => t.closest('[data-ended], .vb-log [data-dust]') || t.closest('[data-times] code') || t.closest('[data-times] tr')?.querySelector('code');
  function point(el, wait) {
    if (el === over) return;
    over = el;
    clearTimeout(waiting);
    waiting = setTimeout(() => show(example(el) || mine), wait);
  }
  for (const by of ['pointerover', 'pointermove']) page.addEventListener(by, (e) => { // it takes a move to begin: the page may only be scrolling along under the pointer
    const el = exampleAt(e.target);
    if (e.pointerType !== 'touch' && el !== over) point(by === 'pointermove' ? el : null, 130);
  }, { passive: true, signal });
  page.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') point(null, 130); }, { signal });
  addEventListener('click', (e) => { // a finger taps it, and the same tap again, one elsewhere or a scroll lets go
    if (e.pointerType ? e.pointerType !== 'touch' : !matchMedia('(hover: none)').matches) return;
    const el = e.target.closest ? exampleAt(e.target) : null;
    from = scrollY;
    point(el === over ? null : el, 0);
  }, { signal });
  addEventListener('scroll', () => { if (over && !Desk.roomy?.() && Math.abs(scrollY - from) > 30) point(null, 0); }, { passive: true, signal });
  signal?.addEventListener('abort', () => { clearInterval(clock); clearTimeout(waiting); Desk.vibe = null; Dust?.settle?.(); }); // the page was closed
})();
