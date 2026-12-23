// /wallpapers/: every wallpaper in theme.js's pool, with the accent and the
// eight-colour palette it produces.
//
// The palettes come from /wallpapers/palettes.json, which is written by
// tools/wallpapers/build.mjs running extract.js over each full image.

(async () => {
  const W = window.__wall, signal = window.Desk?.page?.signal; // stops when this page is closed
  const grid = document.getElementById('wg');

  const known = await fetch('/wallpapers/palettes.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // A picture with no strong colour (null in the file) gets its eight from the five
  // the site makes for it, in the order of --pal-0 to --pal-7 in style.css
  const eight = ({ bg, pal, ac }) => ({ accent: pal[ac], palette: [mix(bg, pal[0], 0.15), ...pal, pal[ac], [238, 240, 245]] });

  /* ---------- export: the palette as config files ----------
     Built from the nine colours shown on the tile (accent + palette 0–7,
     which runs dark to light). This is this site's own extraction, not
     pywal's output, so a real `wal -i` on the same image will differ.
     Terminals want 16 colours: 8 is a grey between the darkest and the
     lightest, 9–14 repeat 1–6 and 15 repeats 7, as pywal does.
     `make` gets a wallpaper as in `walls` below and gives the lines of the file. */
  const FORMATS = {
    kitty: {
      label: 'kitty',
      file: (slug) => `${slug}-kitty.conf`,
      make: ({ name, slug, accent, palette: p, edge, sixteen }) => [
        `# ${name}: colours from markart.dev/wallpapers`, '# use: put this in ~/.config/kitty/', '# and add this line to kitty.conf:', `# include ${slug}-kitty.conf`, '',
        `background ${p[0]}`, `foreground ${p[7]}`, `cursor ${accent}`, `selection_background ${accent}`, `selection_foreground ${p[0]}`,
        `active_border_color ${accent}`, `inactive_border_color ${edge}`, '',
        ...sixteen.map((c, i) => `color${i} ${c}`), ''],
    },
    // Hyprland's config is Lua now; the ones before that read hyprland.conf
    hyprland: {
      label: 'hyprland.lua',
      file: (slug) => `${slug}-hyprland.lua`,
      make: ({ name, slug, accent, palette: p, edge }) => {
        const rgb = (c) => `"rgb(${c.slice(1)})"`;
        return [`-- ${name}: colours from markart.dev/wallpapers`, '-- use: put this in ~/.config/hypr/', '-- and add this line to hyprland.lua:', `-- require("${slug}-hyprland")`, '',
          'local colours = {', `    accent = ${rgb(accent)},`, `    background = ${rgb(p[0])},`, `    foreground = ${rgb(p[7])},`, ...p.map((c, i) => `    color${i} = ${rgb(c)},`), '}', '',
          'hl.config({', '    general = {', '        col = {', '            active_border = colours.accent,', `            inactive_border = ${rgb(edge)},`, '        },', '    },', '})', '', 'return colours', ''];
      },
    },
    hyprconf: {
      label: 'hyprland.conf',
      file: (slug) => `${slug}-hyprland.conf`,
      make: ({ name, slug, accent, palette: p, edge }) => {
        const rgb = (c) => `rgb(${c.slice(1)})`;
        return [`# ${name}: colours from markart.dev/wallpapers`, '# use: put this in ~/.config/hypr/', '# and add this line to hyprland.conf:', `# source = ~/.config/hypr/${slug}-hyprland.conf`, '',
          `$accent = ${rgb(accent)}`, `$background = ${rgb(p[0])}`, `$foreground = ${rgb(p[7])}`, ...p.map((c, i) => `$color${i} = ${rgb(c)}`), '',
          'general {', '    col.active_border = $accent', `    col.inactive_border = ${rgb(edge)}`, '}', ''];
      },
    },
    css: {
      label: 'css',
      file: (slug) => `${slug}.css`,
      make: ({ name, accent, palette: p }) => [`/* ${name}: colours from markart.dev/wallpapers */`, ':root {',
        `  --accent: ${accent};`, `  --background: ${p[0]};`, `  --foreground: ${p[7]};`, ...p.map((c, i) => `  --color${i}: ${c};`), '}', ''],
    },
    json: {
      label: 'colors.json',
      file: (slug) => `${slug}-colors.json`,
      make: ({ name, accent, palette: p, sixteen }) => [JSON.stringify({ wallpaper: name, source: 'markart.dev/wallpapers', accent,
        special: { background: p[0], foreground: p[7], cursor: accent },
        colors: Object.fromEntries(sixteen.map((c, i) => [`color${i}`, c])) }, null, 2), ''],
    },
  };
  let dialog = null, shown = null, format = 'kitty'; // the pop-up, the wallpaper in it, and which file it shows
  function openExport(wall) {
    dialog ||= makeDialog();
    shown = wall;
    dialog.querySelector('.wgd-title').textContent = `${wall.name} · colours`;
    showFile();
    dialog.showModal();
  }
  function showFile() {
    const { file, make } = FORMATS[format], code = dialog.querySelector('.wgd-code');
    dialog.querySelectorAll('[data-fmt]').forEach((b) => { const on = b.dataset.fmt === format; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    code.textContent = '';
    for (const part of make(shown).join('\n').split(/(#[0-9a-f]{6}\b|rgb\([0-9a-f]{6}\))/)) { // each colour with a dot of itself
      const c = part.match(/^(?:#|rgb\()([0-9a-f]{6})\)?$/)?.[1], i = document.createElement('i');
      if (c) i.style.setProperty('--dot', `#${c}`);
      code.append(c ? i : '', part);
    }
    dialog.querySelector('[data-file]').textContent = file(shown.slug);
  }
  function makeDialog() {
    const d = document.createElement('dialog');
    d.className = 'wg-dialog';
    d.setAttribute('aria-labelledby', 'wgd-title');
    d.innerHTML = `
      <form method="dialog" class="wgd-head"><span class="wgd-title" id="wgd-title"></span><button class="win-btn" aria-label="Close">close</button></form>
      <div class="wgd-tabs" role="tablist">${Object.entries(FORMATS).map(([k, { label }]) => `<button class="win-btn" type="button" role="tab" data-fmt="${k}">${label}</button>`).join('')}</div>
      <pre class="wgd-code" tabindex="0"></pre>
      <div class="wgd-acts"><button class="demo-btn primary" type="button" data-copy>copy</button><button class="demo-btn" type="button" data-save>download</button><span class="demo-note" data-file></span></div>
      <p class="demo-note">Made from the colours this page pulled out of the image. It is not pywal’s output, so <code>wal -i</code> on the same picture will give different values.</p>`;
    document.body.appendChild(d);
    const tabs = d.querySelector('.wgd-tabs'), code = d.querySelector('.wgd-code'), copy = d.querySelector('[data-copy]');
    tabs.addEventListener('click', (e) => { if (e.target.dataset.fmt) { format = e.target.dataset.fmt; showFile(); } });
    tabs.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], all = [...tabs.children];
      if (step) { const b = all[(all.indexOf(e.target) + step + all.length) % all.length]; b.click(); b.focus(); }
    });
    copy.addEventListener('click', async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(code.textContent); ok = true; } catch {}
      copy.textContent = ok ? 'copied' : 'select and copy by hand';
      setTimeout(() => { copy.textContent = 'copy'; }, 1600);
    });
    d.querySelector('[data-save]').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([code.textContent], { type: 'text/plain' }));
      a.download = FORMATS[format].file(shown.slug);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 40000);
    });
    d.addEventListener('mousedown', (e) => { // beside it
      const r = d.getBoundingClientRect();
      if (e.target === d && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) d.close();
    });
    return d;
  }

  /* ---------- the tiles ---------- */
  const walls = W.list.map((url) => {
    const name = W.name(url), slug = W.slug(url), { accent, palette: p } = known[slug] || eight(W.pal(url));
    return { url, name, slug, accent: hex(accent), palette: p.map(hex), edge: hex(mix(p[0], p[7], 0.2)), sixteen: [...p, mix(p[0], p[7], 0.35), ...p.slice(1)].map(hex) };
  });
  document.getElementById('wg-count').textContent = `${walls.length} wallpapers`;
  for (const wall of walls) {
    const { url, name, slug, accent, palette } = wall, dot = (c, label, cls = '') => `<i class="${cls}" style="background: ${c}" title="${label} ${c}"></i>`;
    const li = document.createElement('li');
    li.className = 'wg-item';
    li.dataset.url = url;
    // each button says whose it is, or there are fifteen called “use it”
    li.innerHTML = `
      <button class="wg-pick" type="button" aria-label="Use ${name} as the wallpaper"><img alt="" width="480" height="300" loading="lazy" decoding="async" src="${W.thumb(url)}"></button>
      <div class="wg-info">
        <span class="wg-name" id="wg-${slug}">${name}</span>
        <span class="wg-sw" role="img" aria-label="Accent and palette for ${name}: the accent is ${accent}">${dot(accent, 'accent', 'wg-accent')}${palette.map((c, i) => dot(c, `palette ${i}`)).join('')}<code>${accent}</code></span>
        <span class="wg-acts">
          <button class="win-btn wg-use" type="button" aria-describedby="wg-${slug}">use it</button>
          <button class="win-btn wg-link" type="button" aria-describedby="wg-${slug}">copy link</button>
          <button class="win-btn wg-export" type="button" aria-describedby="wg-${slug}">get colours</button>
          <a class="win-btn" href="${url}" target="_blank" rel="noopener" aria-describedby="wg-${slug}">full size ↗&#xFE0E;</a>
        </span>
      </div>`;
    for (const b of li.querySelectorAll('.wg-pick, .wg-use')) b.addEventListener('click', () => W.set(url, { announce: false }));
    li.querySelector('.wg-link').addEventListener('click', async () => {
      const link = `${location.origin}/?wall=${slug}`;
      let ok = false;
      try { await navigator.clipboard.writeText(link); ok = true; } catch {}
      window.Desk?.notify?.({ app: 'clipboard', title: ok ? 'wallpaper link copied' : 'couldn’t copy the link', body: ok ? `anyone opening it gets ${name} · ?wall=${slug}` : link, timeout: ok ? 3200 : 8000 });
    });
    li.querySelector('.wg-export').addEventListener('click', () => openExport(wall));
    grid.appendChild(li);
  }

  const mark = () => {
    const cur = W.current();
    grid.querySelectorAll('.wg-item').forEach((li) => {
      const on = li.dataset.url === cur;
      li.classList.toggle('is-current', on);
      li.querySelector('.wg-use').textContent = on ? 'in use' : 'use it';
    });
  };
  // point at one and the dust beside the page shows it before you pick it
  let peeking = 0;
  const peek = (e, wait) => {
    const url = e?.target.closest?.('.wg-item')?.dataset.url;
    clearTimeout(peeking);
    peeking = setTimeout(() => window.Dust?.peek?.(url), wait);
  };
  grid.addEventListener('pointerover', (e) => { if (e.pointerType !== 'touch') peek(e, 140); });
  grid.addEventListener('pointerleave', () => peek(null, 300));
  grid.addEventListener('focusin', (e) => { if (e.target.matches(':focus-visible')) peek(e, 140); });
  grid.addEventListener('focusout', () => peek(null, 300));
  document.addEventListener('wallpaper-change', mark, { signal });
  signal?.addEventListener('abort', () => dialog?.remove());
  mark();
})();
