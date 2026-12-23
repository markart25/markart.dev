// /wallpapers/: every wallpaper in theme.js's pool, with the accent and the
// eight-colour palette it produces.
//
// The colours come from /wallpapers/palettes.json, which is written by
// tools/wallpapers/build.mjs running extract.js over each full image. A
// wallpaper that is missing from the file is worked out here instead
// (that loads the full image, so it only happens when its tile is on screen).

(async () => {
  const W = window.__wall, signal = window.Desk?.page?.signal; // stops when this page is closed
  const grid = document.getElementById('wg');
  const count = document.getElementById('wg-count');
  if (!W || !grid) return;

  const known = await fetch('/wallpapers/palettes.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  count.textContent = `${W.list.length} wallpapers`;

  function swatches(host, colours) {
    host.textContent = '';
    if (!colours) { host.textContent = 'no strong colour in this one to build a palette from'; return; }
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
    host.setAttribute('aria-label', `${host.getAttribute('aria-label')}: the accent is ${code.textContent}`);
  }

  /* ---------- export: the palette as config files ----------
     Built from the nine colours shown on the tile (accent + palette 0–7,
     which runs dark to light). This is this site's own extraction, not
     pywal's output, so a real `wal -i` on the same image will differ.
     Terminals want 16 colours: 8 is a grey between the darkest and the
     lightest, 9–14 repeat 1–6 and 15 repeats 7, as pywal does. */
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const FORMATS = {
    kitty: {
      file: (slug) => `${slug}-kitty.conf`,
      make: (name, slug, { accent, palette: p }) => {
        const sixteen = [...p.slice(0, 8), mix(p[0], p[7], 0.35), ...p.slice(1, 7), p[7]];
        return [`# ${name}: colours from markart.dev/wallpapers`, '# use: put this in ~/.config/kitty/', '# and add this line to kitty.conf:', `# include ${slug}-kitty.conf`, '',
          `background ${hex(p[0])}`, `foreground ${hex(p[7])}`, `cursor ${hex(accent)}`, `selection_background ${hex(accent)}`, `selection_foreground ${hex(p[0])}`,
          `active_border_color ${hex(accent)}`, `inactive_border_color ${hex(mix(p[0], p[7], 0.2))}`, '',
          ...sixteen.map((c, i) => `color${i} ${hex(c)}`), ''].join('\n');
      },
    },
    // Hyprland's config is Lua now; the ones before that read hyprland.conf
    hyprland: {
      label: 'hyprland.lua',
      file: (slug) => `${slug}-hyprland.lua`,
      make: (name, slug, { accent, palette: p }) => {
        const h = (c) => `"rgb(${hex(c).slice(1)})"`;
        return [`-- ${name}: colours from markart.dev/wallpapers`, '-- use: put this in ~/.config/hypr/', '-- and add this line to hyprland.lua:', `-- require("${slug}-hyprland")`, '',
          'local colours = {', `    accent = ${h(accent)},`, `    background = ${h(p[0])},`, `    foreground = ${h(p[7])},`, ...p.map((c, i) => `    color${i} = ${h(c)},`), '}', '',
          'hl.config({', '    general = {', '        col = {', '            active_border = colours.accent,', `            inactive_border = ${h(mix(p[0], p[7], 0.2))},`, '        },', '    },', '})', '', 'return colours', ''].join('\n');
      },
    },
    hyprconf: {
      label: 'hyprland.conf',
      file: (slug) => `${slug}-hyprland.conf`,
      make: (name, slug, { accent, palette: p }) => {
        const h = (c) => `rgb(${hex(c).slice(1)})`;
        return [`# ${name}: colours from markart.dev/wallpapers`, '# use: put this in ~/.config/hypr/', '# and add this line to hyprland.conf:', `# source = ~/.config/hypr/${slug}-hyprland.conf`, '',
          `$accent = ${h(accent)}`, `$background = ${h(p[0])}`, `$foreground = ${h(p[7])}`, ...p.map((c, i) => `$color${i} = ${h(c)}`), '',
          'general {', '    col.active_border = $accent', `    col.inactive_border = ${h(mix(p[0], p[7], 0.2))}`, '}', ''].join('\n');
      },
    },
    css: {
      file: (slug) => `${slug}.css`,
      make: (name, slug, { accent, palette: p }) => [`/* ${name}: colours from markart.dev/wallpapers */`, ':root {',
        `  --accent: ${hex(accent)};`, `  --background: ${hex(p[0])};`, `  --foreground: ${hex(p[7])};`, ...p.map((c, i) => `  --color${i}: ${hex(c)};`), '}', ''].join('\n'),
    },
    json: {
      label: 'colors.json',
      file: (slug) => `${slug}-colors.json`,
      make: (name, slug, { accent, palette: p }) => {
        const sixteen = [...p.slice(0, 8), mix(p[0], p[7], 0.35), ...p.slice(1, 7), p[7]];
        return JSON.stringify({ wallpaper: name, source: 'markart.dev/wallpapers', accent: hex(accent),
          special: { background: hex(p[0]), foreground: hex(p[7]), cursor: hex(accent) },
          colors: Object.fromEntries(sixteen.map((c, i) => [`color${i}`, hex(c)])) }, null, 2) + '\n';
      },
    },
  };
  // A picture with no strong colour gets its eight from the five the site makes
  // for it, in the order of --pal-0 to --pal-7 in style.css
  const eight = (c) => c && { accent: c.accent, palette: [mix(c.bg, c.palette[0], 0.15), ...c.palette, c.accent, [238, 240, 245]] };
  let dialog = null;
  function openExport(name, slug, colours) {
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'wg-dialog';
      dialog.setAttribute('aria-labelledby', 'wgd-title');
      dialog.innerHTML = `
        <form method="dialog" class="wgd-head"><span class="wgd-title" id="wgd-title"></span><button class="win-btn" aria-label="Close">close</button></form>
        <div class="wgd-tabs" role="tablist">${Object.keys(FORMATS).map((k) => `<button class="win-btn" type="button" role="tab" data-fmt="${k}">${FORMATS[k].label || k}</button>`).join('')}</div>
        <pre class="wgd-code" tabindex="0"></pre>
        <div class="wgd-acts"><button class="demo-btn primary" type="button" data-copy>copy</button><button class="demo-btn" type="button" data-save>download</button><span class="demo-note" data-file></span></div>
        <p class="demo-note">Made from the colours this page pulled out of the image. It is not pywal’s output, so <code>wal -i</code> on the same picture will give different values.</p>`;
      document.body.appendChild(dialog);
      dialog.querySelector('.wgd-tabs').addEventListener('keydown', (e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key], all = [...e.currentTarget.children];
        if (step) { const b = all[(all.indexOf(e.target) + step + all.length) % all.length]; b.click(); b.focus(); }
      });
      dialog.addEventListener('mousedown', (e) => {
        const r = dialog.getBoundingClientRect();
        if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close();
      });
    }
    let fmt = dialog.dataset.fmt || 'kitty';
    const show = () => {
      dialog.dataset.fmt = fmt;
      dialog.querySelectorAll('[data-fmt]').forEach((b) => { const on = b.dataset.fmt === fmt; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
      const code = dialog.querySelector('.wgd-code');
      code.textContent = '';
      for (const part of FORMATS[fmt].make(name, slug, colours).split(/(#[0-9a-f]{6}\b|rgb\([0-9a-f]{6}\))/)) { // each colour with a dot of itself
        const c = part.match(/^(?:#|rgb\()([0-9a-f]{6})\)?$/)?.[1], i = document.createElement('i');
        if (c) i.style.setProperty('--dot', `#${c}`);
        code.append(c ? i : '', part);
      }
      dialog.querySelector('[data-file]').textContent = FORMATS[fmt].file(slug);
    };
    dialog.querySelector('.wgd-title').textContent = `${name} · colours`;
    dialog.setAttribute('aria-label', `${name} · colours`);
    dialog.querySelectorAll('[data-fmt]').forEach((b) => { b.onclick = () => { fmt = b.dataset.fmt; show(); }; });
    dialog.querySelector('[data-copy]').onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(dialog.querySelector('.wgd-code').textContent); ok = true; } catch {}
      dialog.querySelector('[data-copy]').textContent = ok ? 'copied' : 'select and copy by hand';
      setTimeout(() => { dialog.querySelector('[data-copy]').textContent = 'copy'; }, 1600);
    };
    dialog.querySelector('[data-save]').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([dialog.querySelector('.wgd-code').textContent], { type: 'text/plain' }));
      a.download = FORMATS[fmt].file(slug);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 40000);
    };
    show();
    dialog.showModal();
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
          <button class="win-btn wg-export" type="button">get colours</button>
          <a class="win-btn" target="_blank" rel="noopener">full size ↗&#xFE0E;</a>
        </span>
      </div>`;
    li.querySelector('img').src = W.thumb(url);
    li.querySelector('.wg-name').textContent = W.name(url);
    li.querySelector('.wg-name').id = `wg-${slug}`;
    li.querySelectorAll('.wg-acts > *').forEach((b) => b.setAttribute('aria-describedby', `wg-${slug}`)); // or there are fifteen buttons called “use it”
    li.querySelector('.wg-pick').setAttribute('aria-label', `Use ${W.name(url)} as the wallpaper`);
    li.querySelector('a').href = url;
    const sw = li.querySelector('.wg-sw');
    sw.setAttribute('aria-label', `Accent and palette for ${W.name(url)}`);
    if (slug in known) swatches(sw, known[slug] || eight(W.pal(url))); else { sw.textContent = '…'; lazy.observe(li); }

    const use = () => { if (!W.busy()) W.set(url, { announce: false }); };
    li.querySelector('.wg-pick').addEventListener('click', use);
    li.querySelector('.wg-use').addEventListener('click', use);
    li.querySelector('.wg-link').addEventListener('click', async () => {
      const link = `${location.origin}/?wall=${slug}`;
      let ok = false;
      try { await navigator.clipboard.writeText(link); ok = true; } catch {}
      window.Desk?.notify?.({ app: 'clipboard', title: ok ? 'wallpaper link copied' : 'couldn’t copy the link', body: ok ? `anyone opening it gets ${W.name(url)} · ?wall=${slug}` : link, timeout: ok ? 3200 : 8000 });
    });
    li.querySelector('.wg-export').addEventListener('click', async () => {
      const colours = slug in known ? known[slug] || eight(W.pal(url)) : await W.inspect(url);
      if (!colours) { window.Desk?.notify?.({ app: 'wallpapers', title: 'no palette for this one', body: 'it has no strong colour to build a scheme from' }); return; }
      openExport(W.name(url), slug, colours);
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
