// demos/server.js — "right now" on /homeserver/.
//
// /server.json is one static file the site's container writes when it starts
// (docker/40-server-json.sh): when the machine booted, when the container
// started, and what the machine is. No backend: the uptimes are worked out
// here from those two timestamps. The block keeps its room from the start and
// shows when the numbers are in. Without the file (a local copy of the site,
// say) that room goes and the block stays hidden.

(async () => {
  const host = document.getElementById('server-demo');
  if (!host) return;
  const { signal } = window.Desk?.page ?? {}; // this page's: another may be open by the time the file is here
  const file = (path) => fetch(path, { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  // deploy.json: which commit the running site was built from (written in CI)
  const [s, d] = await Promise.all([file('/server.json'), file('/deploy.json')]);
  if (signal?.aborted) return;
  delete host.dataset.wait;
  if (!(s?.boot > 0 && s?.started > 0)) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const span = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };
  const when = (t) => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' }).replaceAll(' ', '\xa0'); // a date stays on one line
  const tick = () => {
    const now = Date.now() / 1000;
    $('up').textContent = span(now - s.boot);
    $('run').textContent = span(now - s.started);
  };
  tick();
  const clock = setInterval(tick, 30000);
  signal?.addEventListener('abort', () => clearInterval(clock)); // the page was closed
  $('up-note').textContent = `since the machine last booted, ${when(s.boot)}`;
  $('run-note').textContent = `since this site’s container started, ${when(s.started)}`;
  const gb = s.mem_kb ? `${(s.mem_kb / 1048576).toFixed(1)} GB` : '';
  $('hw').textContent = s.cores ? `${s.cores} threads` : gb || '–';
  const cpu = (s.cpu || 'the machine').replace(/\((R|TM)\)/g, '').replace(/ CPU\b/, '').replace(/\s+/g, ' ').trim();
  $('hw-note').textContent = s.cores && gb ? `${gb} of memory, ${cpu}` : cpu;
  if (s.built) $('built').textContent = ` The image it is running was built ${when(s.built)} (UK time).`;
  else $('built').remove();
  if (/^[0-9a-f]{40}$/.test(d?.commit)) {
    const a = document.createElement('a'), note = $('commit-note');
    a.href = `https://github.com/markart25/markart.dev/commit/${d.commit}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = d.commit.slice(0, 7);
    const s = String(d.subject || ''), short = s.length > 64 ? `${s.slice(0, 64).replace(/[\s,;:.]*\s\S*$/, '')}…` : s; // whole words, about three lines
    $('commit').replaceChildren(a);
    if (short) note.textContent += `: “${short}”`;
    if (short !== s) note.title = s;
  } else $('commit').parentElement.remove();
  host.hidden = false;
})();
