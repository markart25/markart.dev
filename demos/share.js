// demos/share.js — "copy link" for the demos, like the wallpaper links.
//
// A demo calls Share.get('key') to read a value somebody shared, and
// Share.button(row, () => ({ key: value }), '#anchor') to add a button that
// copies a link carrying the current values. The values travel in the
// page's query string and nowhere else.

window.Share = (() => {
  const params = new URLSearchParams(location.search);
  const get = (key) => (params.has(key) ? params.get(key) : null);
  function button(row, values, anchor = '') {
    if (!row) return null;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'demo-btn demo-share';
    btn.textContent = 'copy link';
    btn.title = 'Copy a link that opens this demo the way it is now';
    btn.addEventListener('click', async () => {
      const url = new URL(location.pathname, location.origin);
      const wall = window.__wall?.current?.(); // keep the wallpaper too, as the address bar does
      if (wall) url.searchParams.set('wall', window.__wall.slug(wall));
      for (const [k, v] of Object.entries(values())) if (v !== '' && v != null) url.searchParams.set(k, v);
      url.hash = anchor;
      let ok = false;
      try { await navigator.clipboard.writeText(url.href); ok = true; } catch {}
      if (window.Desk?.notify) window.Desk.notify({ app: 'clipboard', title: ok ? 'link copied' : 'couldn’t copy the link', body: ok ? 'whoever opens it sees this demo set up the same way' : url.href, timeout: ok ? 3200 : 8000 });
      else { btn.textContent = ok ? 'copied' : 'could not copy'; setTimeout(() => { btn.textContent = 'copy link'; }, 1600); }
    });
    row.appendChild(btn);
    return btn;
  }
  // a shared link names its demo in the hash: scroll there once the page has settled, unless the reader has moved on
  let moved = false;
  for (const ev of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(ev, () => { moved = true; }, { once: true, passive: true });
  if (location.hash && [...params.keys()].some((k) => k !== 'wall')) addEventListener('load', () => setTimeout(() => {
    if (moved) return;
    const demo = document.getElementById(location.hash.slice(1));
    demo?.scrollIntoView({ block: demo.offsetHeight > innerHeight * 0.8 ? 'start' : 'center' });
  }, 600));
  return { get, button };
})();
