// /wallpapers/: every wallpaper in theme.js's pool, with the accent and the
// eight-colour palette it produces.
//
// The colours come from /wallpapers/palettes.json, which is written by
// tools/wallpapers/build.mjs running theme.js's own extraction over each full
// image. A wallpaper that is missing from the file is worked out here instead
// (that loads the full image, so it only happens when its tile is on screen).

(async () => {
  const W = window.__wall;
  const grid = document.getElementById('wg');
  const count = document.getElementById('wg-count');
  if (!W || !grid) return;

  const known = await fetch('/wallpapers/palettes.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  count.textContent = `${W.list.length} wallpapers`;

  function swatches(host, colours) {
    host.textContent = '';
    if (!colours) { host.textContent = 'no strong colour in this one: the accent stays as it was'; return; }
    const add = (c, label, cls) => {
      const i = document.createElement('i');
      i.className = cls;
      i.style.background = hex(c);
      i.title = `${label} ${hex(c)}`;
      host.appendChild(i);
    };
    add(colours.accent, 'accent', 'wg-accent');
    colours.palette.forEach((c, k) => add(c, `palette ${k}`, ''));
    const code = document.createElement('code');
    code.textContent = hex(colours.accent);
    host.appendChild(code);
  }

  const lazy = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (!en.isIntersecting) return;
    lazy.unobserve(en.target);
    W.inspect(en.target.dataset.url).then((c) => swatches(en.target.querySelector('.wg-sw'), c));
  }), { rootMargin: '200px' });

  W.list.forEach((url) => {
    const slug = W.slug(url);
    const li = document.createElement('li');
    li.className = 'wg-item';
    li.dataset.url = url;
    li.innerHTML = `
      <button class="wg-pick" type="button"><img alt="" width="480" height="300" loading="lazy" decoding="async"></button>
      <div class="wg-info">
        <span class="wg-name"></span>
        <span class="wg-sw" role="img"></span>
        <span class="wg-acts">
          <button class="win-btn wg-use" type="button">use it</button>
          <button class="win-btn wg-link" type="button">copy link</button>
          <a class="win-btn" target="_blank" rel="noopener">full size ↗</a>
        </span>
      </div>`;
    const img = li.querySelector('img');
    img.addEventListener('load', () => img.classList.add('loaded'), { once: true });
    img.addEventListener('error', () => img.classList.add('loaded'), { once: true });
    img.src = W.thumb(url);
    li.querySelector('.wg-name').textContent = W.name(url);
    li.querySelector('.wg-pick').setAttribute('aria-label', `Use ${W.name(url)} as the wallpaper`);
    li.querySelector('a').href = url;
    const sw = li.querySelector('.wg-sw');
    sw.setAttribute('aria-label', `Accent and palette for ${W.name(url)}`);
    if (slug in known) swatches(sw, known[slug]); else { sw.textContent = '…'; lazy.observe(li); }

    const use = () => { if (!W.busy()) W.set(url, { announce: true }); };
    li.querySelector('.wg-pick').addEventListener('click', use);
    li.querySelector('.wg-use').addEventListener('click', use);
    li.querySelector('.wg-link').addEventListener('click', async () => {
      const link = `${location.origin}/?wall=${slug}`;
      let ok = false;
      try { await navigator.clipboard.writeText(link); ok = true; } catch {}
      window.Desk?.notify?.({ app: 'clipboard', title: ok ? 'wallpaper link copied' : 'couldn’t copy the link', body: ok ? `anyone opening it gets ${W.name(url)} · ?wall=${slug}` : link, timeout: ok ? 3200 : 8000 });
    });
    grid.appendChild(li);
  });

  const mark = () => {
    const cur = W.current();
    grid.querySelectorAll('.wg-item').forEach((li) => {
      const on = li.dataset.url === cur;
      li.classList.toggle('is-current', on);
      li.querySelector('.wg-use').textContent = on ? 'in use' : 'use it';
    });
  };
  document.addEventListener('wallpaper-change', mark);
  mark();
})();
