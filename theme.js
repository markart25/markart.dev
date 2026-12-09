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

  const storedUrl = sessionStorage.getItem('wallpaper');
  const storedAccent = sessionStorage.getItem('accent');
  const url = storedUrl || WALLPAPERS[Math.floor(Math.random() * WALLPAPERS.length)];
  if (!storedUrl) sessionStorage.setItem('wallpaper', url);

  // Apply wallpaper immediately so the user never sees a flash
  setBackground(url);
  addCredit(url);

  // Reuse the accent we extracted earlier this session, so navigating between
  // pages doesn't cause a colour flicker while the image reloads.
  if (storedAccent) {
    try { applyAccent(JSON.parse(storedAccent)); } catch {}
  }

  // Extract accent colour from the image if we haven't already this session
  if (!storedAccent) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const colour = extractAccent(img);
      if (colour) {
        applyAccent(colour);
        sessionStorage.setItem('accent', JSON.stringify(colour));
      }
    };
    img.onerror = () => {};
    img.src = url;
  }

  function nameFromUrl(u) {
    return u.split('/').pop().replace(/\.(jpg|png|jpeg|webp)$/i, '').replace(/[-_]/g, ' ');
  }

  function reroll() {
    // Pick a different wallpaper than the current one
    let next;
    do {
      next = WALLPAPERS[Math.floor(Math.random() * WALLPAPERS.length)];
    } while (next === sessionStorage.getItem('wallpaper') && WALLPAPERS.length > 1);

    sessionStorage.setItem('wallpaper', next);
    sessionStorage.removeItem('accent');

    // Flash + crossfade — briefly dim everything so the colour swap feels intentional
    document.body.classList.add('bg-swapping');
    setTimeout(() => {
      setBackground(next);
      const credit = document.getElementById('wallpaper-credit');
      if (credit) credit.querySelector('.wc-name').textContent = nameFromUrl(next);
      // Extract fresh accent
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const colour = extractAccent(img);
        if (colour) {
          applyAccent(colour);
          sessionStorage.setItem('accent', JSON.stringify(colour));
        }
        document.body.classList.remove('bg-swapping');
      };
      img.onerror = () => document.body.classList.remove('bg-swapping');
      img.src = next;
    }, 220);
  }

  function addCredit(url) {
    const name = nameFromUrl(url);
    const add = () => {
      if (document.getElementById('wallpaper-credit')) return;
      const el = document.createElement('div');
      el.id = 'wallpaper-credit';
      el.className = 'wallpaper-credit';
      el.innerHTML = `<span class="wc-label">wallpaper</span> <span class="wc-name">${name}</span>`;
      el.title = 'Click to roll a new wallpaper';
      el.addEventListener('click', reroll);
      document.body.appendChild(el);
    };
    if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
  }

  function setBackground(url) {
    const bg = `
      radial-gradient(1200px 600px at 85% -10%, rgba(var(--accent-r),var(--accent-g),var(--accent-b),0.12), transparent 60%),
      radial-gradient(900px 500px at -5% 20%, rgba(var(--accent-r),var(--accent-g),var(--accent-b),0.06), transparent 60%),
      linear-gradient(to bottom, rgba(10,11,16,0.78), rgba(10,11,16,0.92)),
      url("${url}")
    `;
    document.documentElement.style.setProperty('--wallpaper', `url("${url}")`);
    // Set on body once DOM ready
    const apply = () => { document.body.style.backgroundImage = bg; };
    if (document.body) apply(); else document.addEventListener('DOMContentLoaded', apply);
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

    let best = null;
    for (const v of buckets.values()) {
      if (!best || v.weight > best.weight) best = v;
    }

    const r = best.r / best.weight;
    const g = best.g / best.weight;
    const b = best.b / best.weight;

    // Boost to accent brightness
    const [h, , ] = rgbToHsl(r, g, b);
    const boosted = hslToRgb(h, 0.65, 0.72);
    return boosted;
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
