// Working out colours from a picture. The site itself doesn't load this:
// tools/wallpapers/build.mjs runs it over every wallpaper.
//
//   Extract.pixels(src, w, h)      a picture as raw pixels
//   Extract.dust(pixels, light)    the five dust colours, the accent and the ground, and the piles they came from
//   Extract.scheme(src)            an eight-colour, pywal-ish palette, and which hues it came from

window.Extract = (() => {
  const toHsl = (r, g, b) => {
    const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (!d) return [0, 0, l];
    const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [h / 6, d / (1 - Math.abs(2 * l - 1)), l];
  };
  const toRgb = (h, s, l) => {
    const f = (n) => { const k = (n + h * 12) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
    return [f(0), f(8), f(4)];
  };
  // how bright a colour looks, as WCAG counts it
  const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const luminance = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
  const apart = (a, b) => { const e = Math.abs(a - b); return Math.min(e, 1 - e); }; // two hues, round the wheel
  // where a hue is for the eye (OKLab), in turns: on the wheel above, two greens or two blues can be far apart and still look the same
  const seen = (h) => {
    const [r, g, b] = toRgb(h, 0.8, 0.65).map(linear);
    const l = Math.cbrt(0.4122 * r + 0.5363 * g + 0.0515 * b), m = Math.cbrt(0.2119 * r + 0.6807 * g + 0.1074 * b), s = Math.cbrt(0.0883 * r + 0.2817 * g + 0.63 * b);
    return Math.atan2(0.0259 * l + 0.7828 * m - 0.8087 * s, 1.978 * l - 2.4286 * m + 0.4506 * s) / (2 * Math.PI);
  };

  const pixels = (src, w, h) => new Promise((done, fail) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h || Math.round(w * img.height / img.width);
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, 0, 0, c.width, c.height);
      done({ d: g.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height });
    };
    img.onerror = fail;
    img.src = src;
  });

  /* The picture's colours are sorted into nine piles (k-means), the five most
     colourful piles with different hues are kept, those that would look the same
     are moved apart, and each is then lightened or darkened until text in it can
     be read on the ground. */
  function dust({ d, w, h }, light) {
    const px = [];
    for (let i = 0; i < w * h; i += 5) px.push([d[i * 4] / 255, d[i * 4 + 1] / 255, d[i * 4 + 2] / 255]);
    let piles = Array.from({ length: 9 }, (_, i) => px[Math.floor(px.length * (i + 0.5) / 9)].slice()), sizes;
    for (let round = 0; round < 9; round++) {
      const sum = piles.map(() => [0, 0, 0, 0]);
      for (const p of px) {
        let best = 0, near = 9;
        piles.forEach((c, i) => {
          const e = (c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2 + (c[2] - p[2]) ** 2;
          if (e < near) { near = e; best = i; }
        });
        for (let j = 0; j < 3; j++) sum[best][j] += p[j];
        sum[best][3]++;
      }
      piles = piles.map((c, i) => (sum[i][3] ? [0, 1, 2].map((j) => sum[i][j] / sum[i][3]) : c));
      sizes = sum.map((s) => s[3]);
    }
    const ranked = piles.map((c, i) => {
      const [hue, s, l] = toHsl(...c);
      return { h: hue, s, l, weight: sizes[i] * (0.15 + s * s * (1 - Math.abs(l - 0.5))), pile: c };
    }).sort((a, b) => b.weight - a.weight);
    const got = [];
    for (const gap of [0.09, 0.04, 0]) {
      for (const c of ranked) if (got.length < 5 && !got.includes(c) && got.every((o) => apart(c.h, o.h) >= gap)) got.push(c);
    }
    got.sort((a, b) => a.l - b.l);

    // a wallpaper that is all one colour still gets a warm and a cool neighbour
    const strong = got.filter((c) => c.s > 0.12), base = (strong[0] || got[0]).h;
    if (Math.max(0, ...strong.map((c) => apart(c.h, base))) < 0.16) {
      got[4].h = (base + 0.44) % 1; got[4].s = 0.8;
      got[3].h = (base + 0.86) % 1; got[3].s = 0.7;
      got[1].h = (base + 0.93) % 1;
    }

    const green = (c) => Math.max(0, 1 - Math.abs(c.h - 0.33) / 0.13); // pure green shouts, so it is toned down
    const ground = got[0];
    const bg = light ? toRgb(ground.h, Math.min(0.3, ground.s * 0.4), 0.945) : toRgb(ground.h, Math.min(0.5, ground.s * 0.6), 0.045);
    const pull = (c) => c.s * Math.min(1, 0.12 + c.l * 1.5) * (1 - 0.6 * green(c));
    const ac = got.reduce((m, c, i) => (pull(c) > pull(got[m]) ? i : m), 0);
    // a yellow dark enough to read on white is mud, so there the accent takes the orange or the green beside it
    if (light && apart(got[ac].h, 0.15) < 0.06) got[ac].h = got[ac].h < 0.15 ? 0.08 : 0.28;
    // hues the eye can't tell apart are moved until it can, all but the accent
    for (let n = 0; n < 200; n++) for (let i = 0; i < 5; i++) for (let j = 0; j < i; j++) {
      if (i === 2 && !j && ac) continue; // these two never stand side by side, unless c0 is the accent
      let d = seen(got[i].h) - seen(got[j].h);
      d -= Math.round(d);
      const step = Math.max(0, 0.055 - Math.abs(d)) * (d < 0 ? -0.2 : 0.2);
      if (i !== ac) got[i].h = (got[i].h + step + 1) % 1;
      if (j !== ac) got[j].h = (got[j].h - step + 1) % 1;
    }
    const pal = got.map((c, i) => {
      const s = Math.min(0.9, Math.max(c.s * 1.35, 0.6)) * (1 - green(c) * 0.42);
      let l = light ? 0.44 - i * 0.035 : 0.58 + i * 0.055, rgb = toRgb(c.h, s, l);
      for (let n = 0; n < 14; n++) {
        const a = luminance(rgb), b = luminance(bg);
        if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= (light ? 5.05 : 6)) break; // 5.05 on the page is 4.5 on a demo's grey panel
        l += light ? -0.03 : 0.03;
        rgb = toRgb(c.h, s, l);
      }
      return rgb;
    });
    return { bg, pal, ac, piles: [...got, ...ranked.filter((c) => !got.includes(c))].map((c) => c.pile) }; // the five that were taken first
  }

  /* The scheme shown and exported on /wallpapers/: the strongest hues in the
     picture, evened out in lightness, from dark to light. null when there is
     no strong colour to build one from. */
  async function scheme(src) {
    const { d } = await pixels(src, 120, 120);
    const buckets = new Map();
    for (let i = 0; i < d.length; i += 4) {
      const [r, g, b] = [d[i], d[i + 1], d[i + 2]], [h, s, l] = toHsl(r / 255, g / 255, b / 255);
      if (l < 0.18 || l > 0.85 || s < 0.22) continue; // too dark, too light, too grey
      const key = Math.floor(h * 24), v = buckets.get(key) || { weight: 0, r: 0, g: 0, b: 0 };
      const weight = s * (1 - Math.abs(l - 0.5) * 1.2);
      v.weight += weight; v.r += r * weight; v.g += g * weight; v.b += b * weight;
      buckets.set(key, v);
    }
    if (!buckets.size) return null;
    const from = [...buckets.keys()].sort((a, b) => buckets.get(b).weight - buckets.get(a).weight).slice(0, 6);
    const hues = from.map((k) => buckets.get(k)).map((v) => toHsl(v.r / v.weight / 255, v.g / v.weight / 255, v.b / v.weight / 255));
    const h = hues[0][0];
    while (hues.length < 6) hues.push([(h + hues.length * 0.09) % 1, 0.5, 0.6]);
    const bytes = (c) => c.map((v) => Math.round(v * 255));
    const ground = toRgb(h, 0.35, 0.16);
    const onGround = ([hh, s], i) => { // lighter until it stands out there: in a terminal these are text
      let l = 0.48 + i * 0.05, c;
      do { c = toRgb(hh, Math.min(0.7, Math.max(0.35, s)), l); l += 0.02; } while ((luminance(c) + 0.05) / (luminance(ground) + 0.05) < 3);
      return c;
    };
    return { palette: [ground, ...hues.map(onGround), toRgb(h, 0.25, 0.9)].map(bytes), from }; // from: which 24th of the colour wheel each of the six is
  }

  return { pixels, dust, scheme };
})();
