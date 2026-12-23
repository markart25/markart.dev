// demos/server.js — "right now" on /homeserver/.
//
// /server.json is one static file the site's container writes when it starts
// (docker/40-server-json.sh): when the machine booted, when the container
// started, and what the machine is. No backend: the uptimes are worked out
// here from those two timestamps. Without the file (a local copy of the
// site, say) the whole block stays hidden.

(async () => {
  const host = document.getElementById('server-demo');
  if (!host) return;
  const { signal } = window.Desk?.page ?? {}; // this page's: another may be open by the time the file is here
  let s;
  try { const r = await fetch('/server.json', { cache: 'no-cache' }); if (!r.ok) return; s = await r.json(); } catch { return; }
  if (!(s?.boot > 0 && s?.started > 0)) return;
  const $ = (k) => host.querySelector(`[data-${k}]`);
  const span = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60);
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  };
  const when = (t) => new Date(t * 1000).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/London' });
  const tick = () => {
    const now = Date.now() / 1000;
    $('up').textContent = span(now - s.boot);
    $('run').textContent = span(now - s.started);
  };
  if (signal?.aborted) return;
  tick();
  const clock = setInterval(tick, 30000);
  signal?.addEventListener('abort', () => clearInterval(clock)); // the page was closed
  $('up-note').textContent = `since the machine last booted, ${when(s.boot)}`;
  $('run-note').textContent = `since this site’s container started, ${when(s.started)}`;
  const gb = s.mem_kb ? `${(s.mem_kb / 1048576).toFixed(1)} GB` : '';
  $('hw').textContent = s.cores ? `${s.cores} threads` : gb || '–';
  const cpu = (s.cpu || 'the machine').replace(/\((R|TM)\)/g, '').replace(/ CPU\b/, '').replace(/\s+/g, ' ').trim();
  $('hw-note').textContent = s.cores && gb ? `${gb} of memory, ${cpu}` : cpu;
  if (s.built) host.querySelector('[data-note]').textContent += ` The image it is running was built ${when(s.built)} (UK time).`;
  host.hidden = false;
  // which commit the running site was built from (deploy.json, written in CI)
  try {
    const d = await (await fetch('/deploy.json', { cache: 'no-cache' })).json();
    if (/^[0-9a-f]{40}$/.test(d.commit)) {
      const li = document.createElement('li'), b = document.createElement('b'), a = document.createElement('a'), note = document.createElement('span');
      a.href = `https://github.com/markart25/markart.dev/commit/${d.commit}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = d.commit.slice(0, 7);
      const s = String(d.subject || ''), short = s.length > 64 ? `${s.slice(0, 64).replace(/[\s,;:.]*\s\S*$/, '')}…` : s; // whole words, about three lines
      b.appendChild(a); note.textContent = `the commit this site was built from${short ? `: “${short}”` : ''}`; if (short !== s) note.title = s;
      li.append(b, note); host.querySelector('.demo-stats').appendChild(li);
    }
  } catch {}
})();
