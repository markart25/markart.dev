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
    let secs = null, m;
    if (/^\d+(\.\d+)?$/.test(t)) secs = parseFloat(t) * 3600;
    else if ((m = t.match(/^(\d+):([0-5]?\d)$/))) secs = m[1] * 3600 + m[2] * 60;
    else if (t && (m = t.match(/^(?:(\d+(?:\.\d+)?)h)?(?:(\d+)m)?(?:(\d+)s)?$/))) secs = parseFloat(m[1] || 0) * 3600 + parseInt(m[2] || 0, 10) * 60 + parseInt(m[3] || 0, 10);
    if (secs === null) return 'try 2h, 90m, 1h30m, 1:30 or a number of hours';
    secs = Math.round(secs);
    if (secs <= 0) return 'a duration must be more than zero';
    if (secs > 99 * 3600 + 59 * 60) return 'the longest timer is 99h 59m; use “forever” for longer';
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
    const long = t === 'inf' ? 12 * 3600 : /^@|[ap]m$/.test(t) ? until(t) : duration(t);
    if (typeof long === 'number' && long > 0) (codes.includes(e.target) ? code : row).dataset.dust = rim(long).join(' ');
  }, true);
  const at = (secs) => new Date(Date.now() + secs * 1000).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  function build(e) {
    let lasts = 0; // seconds, when it is known
    const parts = ['vibe'], problems = [], says = [];
    const v = (k) => $(k).value.trim();
    host.querySelectorAll('[data-for]').forEach((el) => { el.hidden = !el.dataset.for.split(' ').includes(mode.value); });
    let tail = '';
    if (mode.value === 'timer') {
      const d = duration(v('dur') || '2h');
      if (typeof d === 'string') problems.push(d); else { parts.push(v('dur').replace(/\s+/g, '') || '2h'); lasts = d; says.push(`stays awake for that long${d < 864e2 ? ` (until ${at(d)} if you start it now)` : ''}, then lets the machine sleep again`); }
    } else if (mode.value === 'clock') {
      const t = v('time');
      if (!/^\d{1,2}:\d{2}$/.test(t)) problems.push('pick a time of day'); else { const [h, m] = t.split(':').map(Number), end = new Date(); end.setHours(h, m, 0, 0); if (end <= new Date()) end.setDate(end.getDate() + 1); lasts = (end - Date.now()) / 1000; parts.push(`@${t}`); says.push(`stays awake until ${t} (tomorrow, if that time has already passed today)`); }
    } else if (mode.value === 'claude') { parts.push('claude'); says.push('stays awake until Claude Code is done'); }
    else if (mode.value === 'inf') { parts.push('inf'); says.push('stays awake until you stop it'); }
    else if (mode.value === 'pid') {
      const p = v('pid');
      if (!p) problems.push('give a process ID or a process name'); else { parts.push('--pid', quote(p)); says.push(`stays awake until ${/^\d+$/.test(p) ? `process ${p}` : `the process called ${p}`} exits`); }
    } else if (mode.value === 'cmd') {
      const c = v('cmd');
      if (!c) problems.push('give the command to run'); else { tail = ` -- ${c}`; says.push('runs the command and stays awake until it finishes'); }
    }
    if ($('headless').checked) { parts.push('--headless'); says.push('no TUI: it prints what happens and exits when the session ends'); }
    if ($('screen').value === 'on') { parts.push('--screen'); says.push('keeps the screen on too'); }
    if ($('screen').value === 'off') { parts.push('--no-screen'); says.push('lets the screen turn off'); }
    if (v('battery') !== '') {
      const b = Number(v('battery'));
      if (!Number.isInteger(b) || b < 0 || b > 99) problems.push('battery is a percent from 0 to 99'); else { parts.push('--battery', String(b)); says.push(b ? `on battery, stops below ${b}%` : 'never stops for a low battery'); }
    }
    if ($('end').value) { parts.push('--at-end', $('end').value); says.push({ nothing: 'does nothing special when the session ends', sleep: 'puts the machine to sleep when the session ends by itself', lock: 'locks the screen when the session ends by itself' }[$('end').value]); }
    if (['timer', 'clock'].includes(mode.value) && v('warn') !== '') {
      const w = duration(v('warn'), true);
      if (typeof w === 'string') problems.push(`warn: ${w}`); else { parts.push('--warn', v('warn').replace(/\s+/g, '')); says.push(w ? 'notifies you that long before a timer ends' : 'no warning before a timer ends'); }
    }
    if (mode.value === 'claude' && v('grace') !== '') {
      const g = duration(v('grace'), true);
      if (typeof g === 'string') problems.push(`grace: ${g}`); else { parts.push('--grace', v('grace').replace(/\s+/g, '')); says.push('waits that long after the last Claude Code exits'); }
    }
    if (v('push') !== '') {
      if (!/^https?:\/\/[^\s/]+/.test(v('push'))) problems.push('push needs an http(s) URL'); else { parts.push('--push', quote(v('push'))); says.push('also sends end and battery alerts to that ntfy topic'); }
    }
    const ok = !problems.length;
    if (e) arc(ok ? lasts : 0); // only once you have changed something
    out.textContent = '';
    (ok ? parts.join(' ') + tail : '…').split(' ').forEach((word, i) => { // a flag stays in one piece at the end of a line
      const w = document.createElement('span');
      w.textContent = word;
      if (word.startsWith('--')) w.className = 'nw';
      out.append(i ? ' ' : '', w);
    });
    $('copy').disabled = !ok;
    note.textContent = ok ? `This ${says.join('; ')}.` : problems.join(' · ');
    note.classList.toggle('is-bad', !ok);
  }
  host.addEventListener('input', build);
  host.addEventListener('change', build);
  $('copy').addEventListener('click', async () => {
    let ok = false;
    try { await navigator.clipboard.writeText(out.textContent); ok = true; } catch {}
    $('copy').textContent = ok ? 'copied' : 'select it and copy by hand';
    setTimeout(() => { $('copy').textContent = 'copy'; }, 1600);
  });
  build();
})();
