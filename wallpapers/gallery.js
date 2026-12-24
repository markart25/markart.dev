// /wallpapers/: every wallpaper in theme.js's pool, with the accent and the
// eight-colour palette it produces.
//
// The palettes come from /wallpapers/palettes.json, which is written by
// tools/wallpapers/build.mjs running extract.js over each full image.
// The picture in the dust is dust/picture.js.

(async () => {
  const W = window.__wall, signal = window.Desk?.page?.signal; // stops when this page is closed
  const grid = document.getElementById('wg');

  const known = await fetch('/wallpapers/palettes.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  if (signal?.aborted) return; // closed while they were still on their way
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  // A picture with no strong colour (no palette in the file) gets its eight from the five
  // the site makes for it, dark to light
  const eight = ({ bg, pal, ac }) => ({ accent: pal[ac], palette: [mix(bg, pal[0], 0.15), ...pal, pal[ac], [238, 240, 245]], parts: [ac + 1, 1, 1, 2, 3, 4, 5, ac + 1, 0] });
  // Which dots of the picture gave each of them, the accent first (dust/picture.js numbers them 1 to 6).
  // 0: none did. An accent can be one made to go with the picture, and a picture may not have six hues
  const hue = ([r, g, b]) => { const max = Math.max(r, g, b), far = max - Math.min(r, g, b); return ((max === r ? (g - b) / far + 6 : max === g ? (b - r) / far + 2 : (r - g) / far + 4) % 6) * 4; }; // in 24ths of the wheel
  const partsOf = ({ accent, from }) => [from.indexOf(Math.floor(hue(accent))) + 1, 1, ...[1, 2, 3, 4, 5, 6].map((i) => (i > from.length ? 0 : i)), 1];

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
      if (!await Desk.copy(code.textContent, copy)) getSelection()?.selectAllChildren(code); // ready to copy by hand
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
    const name = W.name(url), slug = W.slug(url), its = known[slug]?.palette ? known[slug] : eight(W.pal(url)), { accent, palette: p, parts = partsOf(its) } = its;
    return { url, name, slug, parts, accent: hex(accent), palette: p.map(hex), edge: hex(mix(p[0], p[7], 0.2)), sixteen: [...p, mix(p[0], p[7], 0.35), ...p.slice(1)].map(hex) };
  });
  document.getElementById('wg-count').textContent = `${walls.length} wallpapers`;
  const about = new Map(); // the name of a part of the dust → what is about it here
  for (const wall of walls) {
    const { url, name, slug, parts, accent, palette } = wall;
    // the colours that share their dots with another have a second name, so that pointing at those dots marks only one (linesAt in dust.js)
    const dot = (c, label, part, own) => `<button type="button" style="background: ${c}" data-hex="${c}"${part ? ` data-dust="${slug}-${part}${own ? '' : ' shared'}"` : ''} aria-pressed="false" aria-label="${label}, ${c}${part ? '' : ', not in the picture'}" tabindex="-1"></button>`;
    const li = document.createElement('li');
    li.className = 'wg-item';
    li.dataset.url = url;
    // each button says whose it is, or there are fifteen called “use it”
    li.innerHTML = `
      <button class="wg-pick" type="button" aria-label="Use ${name} as the wallpaper"><img alt="" width="480" height="300" loading="lazy" decoding="async" src="${W.thumb(url)}"></button>
      <div class="wg-info">
        <span class="wg-name" id="wg-${slug}" data-dust="${[slug, ...[1, 2, 3, 4, 5, 6].map((i) => `${slug}-${i}`)].join(' ')}">${name}</span>
        <div class="wg-sw" role="group" aria-label="Colours of ${name}">${dot(accent, 'accent', parts[0])}${palette.map((c, i) => dot(c, `palette ${i}`, parts[i + 1], parts[i + 1] === i)).join('')}<code>${accent}</code></div>
        <span class="wg-acts">
          <button class="win-btn wg-use" type="button" aria-describedby="wg-${slug}">use it</button>
          <button class="win-btn wg-link" type="button" aria-describedby="wg-${slug}">copy link</button>
          <button class="win-btn wg-export" type="button" aria-describedby="wg-${slug}">get colours</button>
          <a class="win-btn" href="${url}" target="_blank" rel="noopener" aria-describedby="wg-${slug}">full size ↗&#xFE0E;</a>
        </span>
      </div>`;
    for (const b of li.querySelectorAll('.wg-pick, .wg-use')) b.addEventListener('click', () => W.set(url, { announce: false }));
    li.querySelector('.wg-link').addEventListener('click', async () => {
      const link = `${location.origin}/?wall=${slug}`, ok = await Desk.copy(link);
      Desk.notify({ app: 'clipboard', title: ok ? 'wallpaper link copied' : 'couldn’t copy the link', body: ok ? `anyone opening it gets ${name} · ?wall=${slug}` : link, timeout: ok ? 3200 : 8000 });
    });
    li.querySelector('.wg-export').addEventListener('click', () => openExport(wall));
    li.querySelector('.wg-sw button').tabIndex = 0; // Tab stops at a row once, the arrows go along it
    for (const el of li.querySelectorAll('[data-dust]:not([data-dust$=" shared"])')) about.set(el.dataset.dust.split(' ')[0], el);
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

  /* ---------- the dust ----------
     It turns into the wallpaper you point at, and a colour lights the dots that gave it. Click it: it is copied, and it
     stays lit until you click something else. The other way round, a dot says its colour, and the page goes there (dust.js) */
  let kept = null, said = null, tipped = ''; // the colour you clicked, the one you point at, and what the label at the pointer says
  let turning = 0, wants = '', shows = '', seen = 0, pointed = false; // the wallpaper it is about to show and the one it does, when the mouse last moved, and whether it is on a tile
  const swatchAt = (el) => el.closest?.('.wg-sw button'), urlOf = (el) => el?.closest('.wg-item').dataset.url || null, onDust = (el) => el.matches?.('#dust, html, body, main, .ws');
  function turn(url = null, wait = 0, sorted = false, fast = false) { // fast: the mouse is on its way to somewhere else
    const next = `${url} ${sorted}`;
    if (turning && next === wants && !fast) return;
    clearTimeout(turning);
    wants = next;
    turning = setTimeout(() => { turning = 0; shows = next; window.Dust?.peek?.(url === W.current() && !sorted ? null : url, sorted); }, shows === `${url} true` && !sorted ? 500 : wait); // you may be going to the heaps
  }
  // a row ends with the hex of the colour you point at, or of the one you clicked, or else of the accent
  function write(row) {
    const b = [said, kept].find((x) => x?.parentElement === row) || row.firstElementChild, code = row.lastElementChild;
    code.label = b.dataset.hex; // what it goes back to after “copied”
    if (b !== kept) code.classList.remove('copied');
    if (!code.matches('.copied')) code.textContent = code.label;
  }
  function say(b = null) {
    const was = said;
    said = b;
    if (b !== was) for (const x of [was, b]) if (x) write(x.parentElement);
  }
  function keep(b = null) {
    const was = kept;
    kept = b;
    for (const x of [was, b]) if (x) { x.setAttribute('aria-pressed', x === b); write(x.parentElement); }
    window.Dust?.hold?.(b?.dataset.dust?.split(' ') || null);
  }
  const look = (e) => {
    if (e.pointerType === 'touch' || (!seen && e.type !== 'pointermove')) return; // a page can open under a mouse at rest
    const { target } = e, li = target.closest?.('.wg-item'), how = target.closest?.('#wg-how'), dust = onDust(target), fast = Math.hypot(e.movementX, e.movementY) / (e.timeStamp - seen) > 0.35; // pixels in a millisecond
    if (e.type === 'pointermove') seen = e.timeStamp;
    pointed = !!li;
    if (li || how) turn(li ? urlOf(li) : W.current(), 100, !!(how || target.closest('.wg-export')), fast);
    else if (dust) { clearTimeout(turning); turning = 0; } // there you look at what it shows
    else if (!target.closest?.('#wg, .wg-dialog, .overlay')) turn(urlOf(kept), 300);
    const el = !dust ? swatchAt(target) : e.buttons || !window.Desk?.roomy() ? null : about.get(window.Dust?.under?.(e.clientX, e.clientY)), hex = el?.dataset.hex;
    say(hex ? el : null);
    const tip = !el ? '' : !dust ? (el.dataset.dust ? '' : 'not in the picture') : hex ? el.parentElement.lastElementChild.textContent : el.textContent;
    if (tip !== tipped) window.Desk?.tip?.(tipped = tip, e);
  };
  for (const ev of ['pointerover', 'pointermove']) document.addEventListener(ev, look, { signal, passive: true });
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') { turn(urlOf(kept), 300); say(); tipped = ''; pointed = false; } }, { signal });
  grid.addEventListener('focusin', ({ target }) => {
    if (!target.matches(':focus-visible')) return;
    turn(urlOf(target), 100, target.matches('.wg-export'));
    say(swatchAt(target));
  });
  grid.addEventListener('focusout', () => { if (pointed || dialog?.open) return; turn(urlOf(kept), 300); say(); });
  grid.addEventListener('keydown', (e) => {
    const b = swatchAt(e.target), step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!b || !step || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    const row = [...b.parentElement.querySelectorAll('button')], to = row[(row.indexOf(b) + step + row.length) % row.length];
    b.tabIndex = -1;
    to.tabIndex = 0;
    to.focus();
  });
  const near = (el) => setTimeout(() => window.Dust?.near?.(el)); // on a phone the shape is far up the page
  document.addEventListener('click', async (e) => {
    const { target } = e, dust = onDust(target), b = dust ? tipped && said : swatchAt(target); // tipped: not at the end of a drag, and not a finger
    if (dust ? !b : target.closest('.wg-dialog, .overlay')) return;
    if (!b || b === kept) {
      if (kept) keep();
      if (dust || pointed || dialog?.open || grid.querySelector(':focus-visible')) return;
      const how = target.closest('#wg-how'), at = how || target.closest('.wg-name'); // a finger can't point at them
      say();
      turn(how ? W.current() : urlOf(at), 0, !!how);
      if (at) near(at);
      return;
    }
    keep(b);
    if (!dust) { turn(urlOf(b)); near(b); }
    if (!b.dataset.dust) window.Desk?.tip?.('not in the picture', e);
    const code = b.parentElement.lastElementChild;
    await window.Desk?.copy(b.dataset.hex, code);
    if (dust && tipped && said === b) Desk.tip(tipped = code.textContent, e);
  }, { signal });
  document.addEventListener('wallpaper-change', () => { if (kept) { keep(); turn(); } }, { signal });
  document.addEventListener('wallpaper-change', mark, { signal });
  signal?.addEventListener('abort', () => { clearTimeout(turning); dialog?.remove(); });
  mark();
})();
