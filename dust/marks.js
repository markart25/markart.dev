// dust/marks.js — logos, cut out of a thick sheet. Loaded the first time one of them is asked for, like
// things.js. The names have to be in MORE in shapes.js too.
//
// They are the projects' own, from the files in /icons/: Rust (CC BY-SA 4.0), Arch Linux (its
// trademark), Gentoo (CC BY-SA 2.5), Neovim (CC BY-SA 3.0) and Hyprland.

window.Dust.more(({ build, dot, ink, tint, between, fuzz, sway, outline, outlines }) => {
  const logo = (file, deep = 0.13) => ({
    needs: () => outline(file),
    make() {
      const w = 1.72, sheet = (draw) => ink(w, w, (g, W) => { const k = W / 25.4; g.scale(k, k); g.translate(0.7, 0.7); draw(g, new Path2D(outlines[file] || '')); }, 1100);
      const face = sheet((g, p) => { g.fillStyle = tint(0, 1); g.fill(p); }), edge = sheet((g, p) => { g.strokeStyle = tint(0, 1); g.lineWidth = 0.13; g.stroke(p); });
      const tone = (x, y) => 0.52 + (x * 0.5 + y) * 0.42;
      return build([
        [50, () => { const [x, y] = face(); dot(x, y, deep + fuzz() * 0.006, tone(x, y), 1.05, 0.12); }],
        [9, () => { const [x, y] = face(); dot(x, y, -deep, tone(x, y), 0.4, 0.05); }],
        [16, () => { const [x, y] = edge(); dot(x, y, deep, tone(x, y) + 0.12, 1.75, 0.2); }],
        [16, () => { const [x, y] = edge(); dot(x, y, between(-deep, deep), tone(x, y) - 0.1, 0.6, 0.06); }],
      ], 0.11);
    },
    turn: sway(0.04, -0.12, 0.5, 0.42),
  });

  return { rust: logo('rust'), arch: logo('archlinux'), gentoo: logo('gentoo'), hyprland: logo('hyprland'), neovim: logo('neovim') };
});
