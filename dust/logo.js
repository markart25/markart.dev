// dust/logo.js — the site's own logo, the M in the bar: its pixels, as blocks. Point at the avatar on the first
// screen. Written like marks.js and things.js, and loaded when it is asked for.

window.Dust.more(({ build, dot, between, fuzz, oneOf, rnd, sway }) => {
  // its three layers of pixels as they are drawn there, one on top of the other: edge, shade, face
  const layers = [...document.querySelectorAll('#bar .m-logo path')].map((p) => [...p.getAttribute('d').matchAll(/M(\d+) (\d+)h(\d+)v(\d+)/g)].map((m) => m.slice(1).map(Number)));
  const OUT = [0.03, 0.1, 0.17], BACK = -0.16;
  function logo() {
    const layer = new Map();
    layers.forEach((rects, n) => rects.forEach(([x, y, w, h]) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) layer.set(`${i} ${j}`, n); }));
    const s = 1.76 / 27, all = [...layer].map(([key, n]) => { const [i, j] = key.split(' ').map(Number), open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !layer.has(`${i + a} ${j + b}`)); return { x: (i + 0.5 - 16) * s, y: (16.5 - j - 0.5) * s, n, open }; });
    const rim = all.filter((p) => p.open.length), tone = (p) => 0.5 + (p.x * 0.5 + p.y) * 0.42;
    return build([
      [52, () => { const p = oneOf(all), half = s * 0.46; dot(p.x + between(-half, half), p.y + between(-half, half), OUT[p.n] + fuzz() * 0.004, tone(p) + (p.n - 1) * 0.12, [0.25, 0.75, 1.45][p.n], 0.1); }],
      [16, () => { const p = oneOf(all), [x, y] = rnd() < 0.5 ? [between(-0.5, 0.5), oneOf([-0.47, 0.47])] : [oneOf([-0.47, 0.47]), between(-0.5, 0.5)]; dot(p.x + x * s, p.y + y * s, OUT[p.n], tone(p) + (p.n - 1) * 0.12 + 0.08, [0.4, 1.1, 1.9][p.n], 0.12); }],
      [16, () => { const p = oneOf(rim), [a, b] = oneOf(p.open), k = between(-0.5, 0.5); dot(p.x + (a ? a * 0.5 : k) * s, p.y + (b ? -b * 0.5 : k) * s, between(BACK, OUT[p.n]), tone(p) - 0.15, 0.45, 0.06); }],
      [8, () => { const p = oneOf(all); dot(p.x + between(-0.5, 0.5) * s, p.y + between(-0.5, 0.5) * s, BACK, tone(p) - 0.2, 0.3, 0.05); }],
    ], 0.11);
  }
  return { logo: { make: logo, turn: sway(0.04, -0.12, 0.5, 0.42) } };
});
