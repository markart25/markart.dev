(() => {
  const WALLPAPERS = [
    '/wallpaper.jpg',
    '/wallpapers/a_building_with_a_flag_on_the_roof.jpg',
    '/wallpapers/beach_landscape.png',
    '/wallpapers/blue-tree.jpg',
    '/wallpapers/bluelake.jpg',
    '/wallpapers/clouds.jpg',
    '/wallpapers/cloudy-day.jpg',
    '/wallpapers/dark-bright-mountains.jpg',
    '/wallpapers/foggy-green.png',
    '/wallpapers/gir-house.png',
    '/wallpapers/japan-car.jpg',
    '/wallpapers/my-neighbor-totoro-sunflowers.png',
    '/wallpapers/sakura.jpg',
    '/wallpapers/snowy-house.jpg',
    '/wallpapers/trees.png',
  ];

  let palettesP = null; // /wallpapers/palettes.json, fetched once (see extractFrom)

  // A wallpaper's short name, as used in share links: /?wall=bluelake
  const slugOf = (u) => u.split('/').pop().replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[\s_]+/g, '-');
  function findWall(q) {
    const n = String(q || '').trim().toLowerCase().replace(/\.[a-z]+$/, '').replace(/[\s_]+/g, '-');
    if (!n) return null;
    return WALLPAPERS.find((u) => slugOf(u) === n) || WALLPAPERS.find((u) => slugOf(u).includes(n)) || null;
  }

  // Shared link: ?wall=<name> picks the wallpaper (and so the accent, which is
  // worked out from it the same way every time). The parameter is then taken
  // out of the address bar so it doesn't override later rerolls on reload.
  try {
    const params = new URLSearchParams(location.search);
    if (params.has('wall')) {
      const shared = findWall(params.get('wall'));
      if (shared && shared !== sessionStorage.getItem('wallpaper')) {
        sessionStorage.setItem('wallpaper', shared);
        sessionStorage.removeItem('accent');
        sessionStorage.removeItem('palette');
      }
      params.delete('wall');
      const qs = params.toString();
      history.replaceState(history.state, '', location.pathname + (qs ? `?${qs}` : '') + location.hash);
    }
  } catch {}

  const storedUrl = sessionStorage.getItem('wallpaper');
  const storedAccent = sessionStorage.getItem('accent');
  const storedPalette = sessionStorage.getItem('palette');
  const url = storedUrl || WALLPAPERS[Math.floor(Math.random() * WALLPAPERS.length)];
  if (!storedUrl) sessionStorage.setItem('wallpaper', url);

  // Apply wallpaper immediately so the user never sees a flash
  new Image().src = screenOf(url); // start the download now, not when the stylesheet has loaded
  setBackground(url);
  addCredit(url);

  // Reuse the accent we extracted earlier this session, so navigating between
  // pages doesn't cause a colour flicker while the image reloads.
  if (storedAccent) {
    try { applyAccent(JSON.parse(storedAccent)); } catch {}
  }
  if (storedPalette) {
    try { applyPalette(JSON.parse(storedPalette)); } catch {}
  }

  // Extract accent colour from the image if we haven't already this session
  if (!storedAccent || !storedPalette) extractFrom(url);

  // The colours for each wallpaper are worked out once from the full-size
  // file and kept in /wallpapers/palettes.json (2 KB), so the page never has
  // to download an original just to read its colours. null there means the
  // picture has no strong colour and the default accent stays. Only if that
  // file can't be read does the page fall back to measuring the original.
  function extractFrom(src, done) {
    palettesP ||= fetch('/wallpapers/palettes.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
    palettesP.then((known) => {
      const slug = slugOf(src);
      if (!known || !(slug in known)) return measure(src, done);
      // a newer wallpaper was picked while this one's colours were loading
      if (sessionStorage.getItem('wallpaper') !== src) return done && done();
      const result = known[slug];
      if (result) {
        applyAccent(result.accent);
        applyPalette(result.palette);
        sessionStorage.setItem('accent', JSON.stringify(result.accent));
        sessionStorage.setItem('palette', JSON.stringify(result.palette));
      } else resetColours();
      done && done();
    });
  }
  function measure(src, done) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const result = extractAccent(img);
      if (result) {
        applyAccent(result.accent);
        applyPalette(result.palette);
        sessionStorage.setItem('accent', JSON.stringify(result.accent));
        sessionStorage.setItem('palette', JSON.stringify(result.palette));
      } else resetColours();
      done && done();
    };
    img.onerror = () => done && done();
    img.src = src;
  }

  function nameFromUrl(u) {
    return u.split('/').pop().replace(/\.(jpg|png|jpeg|webp)$/i, '').replace(/[-_]/g, ' ');
  }

  let swapping = false;
  // Swap to a specific wallpaper: dim + blur, swap once loaded, re-theme
  function setWallpaper(next, { announce = true, done } = {}) {
    if (swapping || !next || next === sessionStorage.getItem('wallpaper')) { done && done(); return; }
    swapping = true;
    sessionStorage.setItem('wallpaper', next);
    sessionStorage.removeItem('accent');
    sessionStorage.removeItem('palette');

    document.body.classList.add('bg-swapping');
    const pre = new Image();
    pre.onload = pre.onerror = () => {
      setBackground(next);
      const credit = document.getElementById('wallpaper-credit');
      const nm = credit && credit.querySelector('.wc-name');
      if (nm) nm.textContent = nameFromUrl(next);
      extractFrom(next, () => {
        setTimeout(() => {
          document.body.classList.remove('bg-swapping');
          swapping = false;
          if (announce) window.Desk?.notify?.({ app: 'wallpaper', title: 'new wallpaper', body: `${nameFromUrl(next)} · accent and palette re-themed`, timeout: 2800 });
          document.dispatchEvent(new CustomEvent('wallpaper-change', { detail: { url: next } }));
          done && done();
        }, 60);
      });
    };
    setTimeout(() => { pre.src = screenOf(next); }, 200);
  }
  function reroll() {
    const cur = sessionStorage.getItem('wallpaper');
    const pool = WALLPAPERS.filter((w) => w !== cur);
    setWallpaper(pool[Math.floor(Math.random() * pool.length)]);
  }
  window.__reroll = reroll;
  // used by the wallpaper picker (desk.js) and `wal` in the terminal
  window.__wall = {
    list: WALLPAPERS,
    current: () => sessionStorage.getItem('wallpaper'),
    set: setWallpaper,
    reroll,
    name: nameFromUrl,
    thumb: (u) => `/wallpapers/thumbs/${u.split('/').pop().replace(/\.[a-z]+$/i, '')}.webp`,
    busy: () => swapping,
    // the accent + palette a wallpaper would give, without applying it (/wallpapers/)
    inspect: (u) => new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(extractAccent(img));
      img.onerror = () => resolve(null);
      img.src = u;
    }),
    find: findWall,
    slug: slugOf,
    // a link to this page that opens with this wallpaper
    link: (u = sessionStorage.getItem('wallpaper')) => `${location.origin}${location.pathname}?wall=${slugOf(u)}${location.hash}`,
  };

  function addCredit(url) {
    const name = nameFromUrl(url);
    const add = () => {
      let el = document.getElementById('wallpaper-credit');
      if (el) {
        // The waybar already carries a wallpaper module
        const nm = el.querySelector('.wc-name');
        if (nm) nm.textContent = name;
        el.title = `Wallpaper: ${name}. Click to pick another`;
        // the picker lives in desk.js; without it, just roll a random one
        el.addEventListener('click', () => (window.Desk?.openWallpapers ? window.Desk.openWallpapers() : reroll()));
        return;
      }
      el = document.createElement('button');
      el.type = 'button';
      el.id = 'wallpaper-credit';
      el.className = 'wallpaper-credit';
      el.innerHTML = `<span class="wc-label">wallpaper</span> <span class="wc-name"></span>`;
      el.querySelector('.wc-name').textContent = name;
      el.title = 'Click to roll a new wallpaper';
      el.addEventListener('click', reroll);
      document.body.appendChild(el);
    };
    if (document.body && document.readyState !== 'loading') add();
    else document.addEventListener('DOMContentLoaded', add);
  }

  // What is painted behind the page: a copy no wider than 2560px, as WebP
  // (/wallpapers/screen/, made with ImageMagick: see the README). The
  // originals are 1 to 11 MB each and stay for the "full size" links.
  function screenOf(u) {
    return u.startsWith('/wallpapers/') ? `/wallpapers/screen/${u.split('/').pop().replace(/\.[a-z]+$/i, '')}.webp` : u;
  }
  function setBackground(url) {
    document.documentElement.style.setProperty('--wallpaper', `url("${screenOf(url)}")`);
  }

  function extractAccent(img) {
    const canvas = document.createElement('canvas');
    const size = 120;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, size, size);

    let data;
    try {
      data = ctx.getImageData(0, 0, size, size).data;
    } catch (e) {
      return null;
    }

    const buckets = new Map();
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const [h, s, l] = rgbToHsl(r, g, b);

      // Skip too dark, too light, too desaturated
      if (l < 0.18 || l > 0.85) continue;
      if (s < 0.22) continue;

      // Quantise hue into 24 buckets (15° each)
      const hBucket = Math.floor(h * 24);
      const key = hBucket;
      const existing = buckets.get(key) || { weight: 0, r: 0, g: 0, b: 0 };
      const weight = s * (1 - Math.abs(l - 0.5) * 1.2);
      existing.weight += weight;
      existing.r += r * weight;
      existing.g += g * weight;
      existing.b += b * weight;
      buckets.set(key, existing);
    }

    if (!buckets.size) return null;

    const ranked = [...buckets.values()].sort((a, b) => b.weight - a.weight);
    const best = ranked[0];

    const r = best.r / best.weight;
    const g = best.g / best.weight;
    const b = best.b / best.weight;

    // Boost to accent brightness
    const [h, , ] = rgbToHsl(r, g, b);
    const accent = hslToRgb(h, 0.65, 0.72);

    // A pywal-ish palette for the fastfetch colour blocks: the strongest
    // hues in the image, evened out in lightness, from dark to light.
    const hues = ranked.slice(0, 6).map(v => rgbToHsl(v.r / v.weight, v.g / v.weight, v.b / v.weight));
    while (hues.length < 6) hues.push([(h + hues.length * 0.09) % 1, 0.5, 0.6]);
    const palette = [
      hslToRgb(h, 0.35, 0.16),
      ...hues.map(([hh, ss], i) => hslToRgb(hh, Math.min(0.7, Math.max(0.35, ss)), 0.48 + i * 0.05)),
      hslToRgb(h, 0.25, 0.9),
    ].map(c => c.map(Math.round));
    return { accent, palette };
  }

  // Back to the stylesheet's own colours, for a wallpaper with no strong one
  function resetColours() {
    const { style } = document.documentElement;
    for (const c of ['r', 'g', 'b']) { style.removeProperty(`--accent-${c}`); style.removeProperty(`--accent-2-${c}`); }
    for (let i = 0; i < 8; i++) style.removeProperty(`--pal-${i}`);
  }

  function applyPalette(pal) {
    if (!Array.isArray(pal)) return;
    const root = document.documentElement;
    pal.slice(0, 8).forEach(([r, g, b], i) => root.style.setProperty(`--pal-${i}`, `rgb(${r}, ${g}, ${b})`));
  }

  function applyAccent([r, g, b]) {
    const root = document.documentElement;
    root.style.setProperty('--accent-r', Math.round(r));
    root.style.setProperty('--accent-g', Math.round(g));
    root.style.setProperty('--accent-b', Math.round(b));

    // Secondary accent: shift hue slightly
    const [h, s, l] = rgbToHsl(r, g, b);
    const [r2, g2, b2] = hslToRgb((h + 0.08) % 1, s, Math.min(l + 0.05, 0.85));
    root.style.setProperty('--accent-2-r', Math.round(r2));
    root.style.setProperty('--accent-2-g', Math.round(g2));
    root.style.setProperty('--accent-2-b', Math.round(b2));
  }

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    let h = 0, s = 0;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
        case g: h = ((b - r) / d + 2) / 6; break;
        case b: h = ((r - g) / d + 4) / 6; break;
      }
    }
    return [h, s, l];
  }

  function hslToRgb(h, s, l) {
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else {
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1/6) return p + (q - p) * 6 * t;
        if (t < 1/2) return q;
        if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
        return p;
      };
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
      const p = 2 * l - q;
      r = hue2rgb(p, q, h + 1/3);
      g = hue2rgb(p, q, h);
      b = hue2rgb(p, q, h - 1/3);
    }
    return [r * 255, g * 255, b * 255];
  }
})();
