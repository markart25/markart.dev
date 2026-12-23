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

  // how long that is on the clock beside the page: its rim, five minutes at a time, from the hour hand on
  function rim(secs) {
    const now = new Date(), from = Math.floor(((now.getHours() % 12) * 60 + now.getMinutes()) / 5), n = Math.min(144, Math.max(1, Math.round(secs / 300)));
    return Array.from({ length: n }, (_, i) => `rim-${(from + i) % 144}`);
  }
  const arc = (secs) => window.Dust?.hold?.(secs ? rim(secs) : null, 0.5);
  // the times in the table above are shown there too while you point at them
  const until = (text) => { // seconds until @18:30 or 6pm
    const m = text.match(/^@?(\d{1,2})(?::(\d\d))?(am|pm)?$/), end = new Date();
    if (!m) return 0;
    end.setHours((m[1] % (m[3] ? 12 : 24)) + (m[3] === 'pm' ? 12 : 0), m[2] || 0, 0, 0);
    if (end <= new Date()) end.setDate(end.getDate() + 1);
    return (end - new Date()) / 1000;
  };
  document.querySelector('[data-times]')?.addEventListener('pointerover', (e) => {
    const row = e.target.closest('tr'), codes = [...row?.cells[1]?.querySelectorAll('code') || []];
    const code = codes.includes(e.target) ? e.target : codes[0], t = code?.textContent.trim() || '';
    const long = t === 'inf' ? 12 * 3600 : t === 'claude' ? 600 : /^@|[ap]m$/.test(t) ? until(t) : duration(t);
    if (typeof long === 'number' && long > 0) (codes.includes(e.target) ? code : row).dataset.dust = rim(long).join(' ');
  }, true);
  // vibe's ends_at: 18:30, tomorrow 01:10, Fri 09:00
  const at = (secs) => {
    const end = new Date(Date.now() + secs * 1000), day = new Date();
    const time = end.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    if (end.toDateString() === day.toDateString()) return time;
    day.setDate(day.getDate() + 1);
    return `${end.toDateString() === day.toDateString() ? 'tomorrow' : end.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  };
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
    let lasts = 0; // seconds, when it is known
    const parts = ['vibe'], problems = [], says = [];
    const shown = (k) => !$(k).closest('[data-for]')?.hidden, v = (k) => (shown(k) ? $(k).value.trim() : '');
    host.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(mode.value); });
    let tail = '';
    if (mode.value === 'timer') {
      const d = duration(v('dur') || '2h');
      if (typeof d === 'string') problems.push(d); else { parts.push(v('dur').replace(/\s+/g, '') || '2h'); lasts = d; says.push(`stays awake for that long (until ${at(d)} if you start it now), then lets the machine sleep again`); }
    } else if (mode.value === 'clock') {
      const t = v('time');
      if (!/^\d{1,2}:\d{2}$/.test(t)) problems.push('pick a time of day'); else { const [h, m] = t.split(':').map(Number), end = new Date(); end.setHours(h, m, 0, 0); if (end <= new Date()) end.setDate(end.getDate() + 1); lasts = (end - Date.now()) / 1000; parts.push(`@${t}`); says.push(`stays awake until ${t} ${end.getDate() === new Date().getDate() ? 'today' : 'tomorrow'}, then lets the machine sleep again`); }
    } else if (mode.value === 'claude') { parts.push('claude'); says.push('stays awake until Claude Code is done'); }
    else if (mode.value === 'inf') { parts.push('inf'); says.push('stays awake until you stop it'); }
    else if (mode.value === 'pid') {
      const p = v('pid'), list = p.split(/[,\s]+/).filter(Boolean), pids = list.every((x) => /^\d+$/.test(x)); // make_watcher: several PIDs, or one name
      if (!list.length || p[0] === '-') problems.push('give a process ID or a process name');
      else if (!pids && list.length > 1) problems.push('one process name at a time, or several PIDs');
      else { parts.push('--pid', quote(pids ? list.join(',') : p)); says.push(`stays awake until ${/^claude$/i.test(p) ? 'Claude Code is done' : `${list.length > 1 ? `processes ${list.join(', ')} have` : `${pids ? 'process' : 'every process called'} ${p} has`} exited (has to be running when you start vibe)`}`); }
    } else if (mode.value === 'cmd') {
      const c = v('cmd');
      const run = wrap(c);
      if (!c) problems.push('give the command to run'); else if (!run) problems.push('the command isn’t finished'); else { tail = ` -- ${run}`; says.push(`runs the command${run === c ? '' : ', all of it in one shell,'} and stays awake until it finishes`); }
    }
    if ($('headless').checked && shown('headless')) { parts.push('--headless'); says.push('no TUI: it prints what happens and exits when the session ends'); }
    if ($('screen').value === 'on') { parts.push('--screen'); says.push('keeps the screen on too'); }
    if ($('screen').value === 'off') { parts.push('--no-screen'); says.push('lets the screen turn off'); }
    if (v('battery') !== '') {
      const t = v('battery').toLowerCase().replace(/[%\s]+$/, ''), b = ['off', 'no', 'none'].includes(t) ? 0 : /^\d+$/.test(t) ? Number(t) : 100;
      if (b > 99) problems.push('battery is a percent from 0 to 99'); else { parts.push('--battery', String(b)); says.push(b ? `on battery, stops below ${b}%` : 'never stops for a low battery'); }
    }
    if (v('end')) { parts.push('--at-end', $('end').value); says.push({ nothing: 'does nothing special when the session ends', sleep: 'puts the machine to sleep when the session ends by itself', lock: 'locks the screen when the session ends by itself' }[$('end').value]); }
    if (['timer', 'clock'].includes(mode.value) && v('warn') !== '') {
      const w = duration(v('warn'), true);
      if (typeof w === 'string') problems.push(`warn: ${w}`); else { parts.push('--warn', v('warn').replace(/\s+/g, '')); says.push(!w ? 'no warning before the end' : w < lasts ? 'notifies you that long before the end' : 'no warning, as it’s over sooner than that'); }
    }
    if (mode.value === 'claude' && v('grace') !== '') {
      const g = duration(v('grace'), true);
      if (typeof g === 'string') problems.push(`grace: ${g}`); else { parts.push('--grace', v('grace').replace(/\s+/g, '')); says.push(g ? 'waits that long after the last Claude Code exits' : 'lets go as soon as the last Claude Code exits'); }
    }
    if (v('push') !== '') {
      if (!/^https?:\/\/[^\s/]+/.test(v('push'))) problems.push('push needs an http(s) URL'); else { parts.push('--push', quote(v('push'))); says.push('also sends end and battery alerts to that ntfy topic'); }
    }
    const ok = !problems.length;
    if (e) arc(ok ? lasts : 0); // only once you have changed something
    const line = ok ? parts.join(' ') + tail : '…', said = ok ? `This ${says.join('; ')}.` : problems.join(' · ');
    if (line !== out.textContent) out.textContent = ''; // what hasn't changed stays: you may be selecting it
    if (!out.firstChild) line.split(' ').forEach((word, i) => { // a flag stays in one piece at the end of a line
      const w = document.createElement('span');
      w.textContent = word;
      if (word.startsWith('--')) w.className = 'nw';
      out.append(i ? ' ' : '', w);
    });
    $('copy').disabled = !ok;
    note.setAttribute('aria-live', e ? 'polite' : 'off'); // the clock moving on isn't news
    if (said !== note.textContent) note.textContent = said;
    note.classList.toggle('is-bad', !ok);
  }
  host.addEventListener('input', build);
  host.addEventListener('change', build);
  let back = 0;
  $('copy').addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(out.textContent); ok = true; } catch {}
    if (!ok) getSelection()?.selectAllChildren(out); // ready to copy by hand
    $('copy').textContent = ok ? 'copied' : 'couldn’t copy';
    clearTimeout(back); // pressed twice
    back = setTimeout(() => { $('copy').textContent = 'copy'; }, 1600);
  });
  build();
  const signal = window.Desk?.page?.signal, clock = setInterval(() => { if (!document.hidden) build(); }, 10000); // "until 18:30" is from now on
  signal?.addEventListener('abort', () => clearInterval(clock)); // the page was closed
})();
