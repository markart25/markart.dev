// dust/marks.js — logos, cut out of a thick sheet. Loaded the first time one of them is asked for, like
// things.js. The names have to be in MORE in shapes.js too.
//
// They are the projects' and companies' own and stand for nothing but what they name. The files in /icons/ are
// from Simple Icons (16.38.0, CC0). Under a free licence are Rust (CC BY-SA 4.0), Debian and Neovim (CC BY-SA 3.0),
// Gentoo (CC BY-SA 2.5), Git (Jason Long, CC BY 3.0), Bash (Free Software Foundation, Free Art License), CSS and
// WebAssembly (CC0), JavaScript, Nginx Proxy Manager, Ratatui and React (MIT) and Vaultwarden (AGPL 3.0). Tux is by
// Larry Ewing, made with The GIMP. The others are their owners' trademarks: README.md has where their rules are.

window.Dust.more(({ build, dot, ink, tint, between, fuzz, sway, ahead, outline, outlines }) => {
  // A file has one path, made of closed loops. These are they, each as a path of its own
  const TAKES = { m: 2, l: 2, t: 2, h: 1, v: 1, s: 4, q: 4, c: 6, a: 7 }, ARC = /((?:-?(?:\d*\.)?\d+[\s,]*){3})([01])[\s,]*([01])((?:[\s,]*-?(?:\d*\.)?\d+){2})/g; // an arc's flags can be stuck to the number after them
  function loops(d) {
    const list = [];
    let x = 0, y = 0, from;
    for (const [, c, rest] of d.matchAll(/([a-z])([^a-z]*)/gi)) {
      const k = c.toLowerCase(), near = c === k, n = TAKES[k];
      if (k === 'z') { list[list.length - 1] += c; [x, y] = from; continue; }
      const v = (k === 'a' ? rest.replace(ARC, '$1 $2 $3 $4 ') : rest).match(/-?(?:\d*\.)?\d+/g).map(Number);
      for (let i = 0; i < v.length; i += n) {
        const p = v.slice(i, i + n);
        if (k !== 'v') x = p[Math.max(0, n - 2)] + (near ? x : 0);
        if (k !== 'h') y = p[n - 1] + (near ? y : 0);
        if (k === 'm' && !i) { from = [x, y]; list.push(`M${from}`); } else list[list.length - 1] += (k === 'm' ? (near ? 'l' : 'L') : c) + p;
      }
    }
    return list.map((l) => `${l}z`);
  }

  // parts, one drawn over the other: which loops (null for all of them, or a path of its own), what colour, how
  // bright (0 is a hole), how far it stands out, how much ink it gets on paper if that isn't the usual, and its group
  const logo = (file, { wide = 1.72, deep = 0.13, parts } = {}) => ({
    needs: () => outline(file),
    make() {
      const whole = outlines[file] || '', each = parts ? loops(whole) : [], list = parts || [[]];
      const paths = list.map(([of]) => new Path2D(!of ? whole : typeof of === 'string' ? of : of.map((i) => each[i]).join('')));
      const sheet = (draw) => {
        let pick; // drawn when its first dot is asked for: then the two sheets don't hold up the same frame
        return () => {
          pick ||= ink(wide, wide, (g, W) => { const k = W / 25.4; g.scale(k, k); g.translate(0.7, 0.7); paths.forEach((p, i) => { g.fillStyle = g.strokeStyle = tint(0, 1, 20 * i + 20); draw(g, p, i); }); }, 700);
          let p; do p = pick(); while (p[4] % 20); // on the seam of two parts the pixels are a mix of both numbers
          return [p[0], p[1], p[4] / 20 - 1];
        };
      };
      const hole = (i) => list[i][2] === 0, face = sheet((g, p, i) => { g.fill(p); g.lineWidth = 0.22; if (hole(i)) g.stroke(p); }), edge = sheet((g, p, i) => {
        g.lineWidth = 0.13; g.globalCompositeOperation = 'destination-out'; g.fill(p); g.globalCompositeOperation = 'source-over'; // it hides the edges of what it lies on
        if (!hole(i)) g.stroke(p);
      });
      const out = (m) => list[m]?.[3] || 0, put = (x, y, z, m, tone, more, times, size) => {
        const [, colour = 0.52, bright = 1.05, , paper = 0, group = 0] = list[m] || [];
        dot(x, y, group ? deep + out(m) : z, colour + tone + (x * 0.5 + y) * (parts ? 0.12 : 0.42), (bright + more) * times, size, group, -1 - paper);
      };
      return build([
        [50, () => { const [x, y, m] = face(); put(x, y, deep + out(m) + fuzz() * 0.006, m, 0, 0, 1, 0.12); }],
        [9, () => { const [x, y, m] = face(); put(x, y, -deep, m, 0, 0, 0.4, 0.05); }],
        [16, () => { const [x, y, m] = edge(); put(x, y, deep + out(m), m, 0.12, 0.7, 1, 0.2); }],
        [16, () => { const [x, y, m] = edge(); put(x, y, between(-deep, deep + out(m)), m, -0.1, 0.7, 0.34, 0.06); }],
      ], 0.11);
    },
    turn: sway(0.04, -0.12, 0.5, 0.42),
  });
  // a plate with something bright on it
  const badge = (on, wide) => ({ wide, parts: [[null, 0.3, 0.68], [on, 0.92, 1.8, 0.07]] });

  // Tux blinks now and then. His eyes are flat, at this height and this far out: that is what a matrix needs to close them
  const EYES = [0.47, 0.18], open = (t) => { const k = (t % 5.2 - 3) / 0.34; return [k > 0 && k < 1 ? 1 - 0.92 * Math.sin(Math.PI * k) ** 2 : 1]; };
  let lids = 1;
  const tux = {
    ...logo('linux', { parts: [[[0], 0.35, 0.16, 0, 1.9], [[4], 0.95, 2, 0.03, 0.12], [[1, 2], 0.95, 2.6, 0.05, 0.1, 1], [[3, 5, 6], 0.08, 1.7, 0.1, 1], [[7, 8, 9], 0.35, 0, 0.1, 1.9]] }),
    step(dt, still, t) { [lids] = still ? [1] : ahead(open, t); },
    part: () => [[1, 0, 0, 0, lids, 0, 0, EYES[0] * (1 - lids) / EYES[1], 1]],
  };

  return {
    rust: logo('rust'), arch: logo('archlinux'), gentoo: logo('gentoo'), hyprland: logo('hyprland'), neovim: logo('neovim'),
    // the tools in the about section
    python: logo('python', { parts: [[[0, 1], 0.1], [[2, 3], 0.9]] }),
    cplusplus: logo('cplusplus', badge([1, 2, 3])),
    gnubash: logo('gnubash', { deep: 0.08, parts: [[null, 0.3, 0.95], [[3], 0.3, 0.2], [[1, 2], 0.92, 2, 0.07]] }),
    git: logo('git', { parts: [['M12 .4 23.6 12 12 23.6.4 12z', 0.92, 1.8, 0.07], [null, 0.3, 0.68]] }),
    linux: tux,
    espressif: logo('espressif'),
    raspberrypi: logo('raspberrypi', { parts: [[null, 0.5, 0.25, 0, 1.9], [[3, 5], 0.1, 1.2, 0.05], [[1, 2, 4, 6, 7, 8, 9, 10, 11, 12, 13], 0.92, 1.2, 0.05]] }),
    // contact, and the web buttons there
    github: logo('github'), discord: logo('discord'), apple: logo('apple'), debian: logo('debian', { deep: 0.08 }),
    vim: logo('vim', { parts: [[null, 0.2, 0.5], [[1, 2, 3, 4], 0.9, 1.5, 0.08]] }),
    firefox: logo('firefoxbrowser', { parts: [['M11.7 7.4a5.5 5.5 0 1 0 .01 0z', 0.08, 0.75], [null, 0.88]] }),
    fedora: logo('fedora', badge([1])),
    ubuntu: logo('ubuntu', { parts: [[[1, 2, 4], 0.35], [[0, 3, 5], 0.92, 1.3, 0.05]] }),
    // uses, devices and the home server
    docker: logo('docker', { wide: 1.95 }), nextcloud: logo('nextcloud', { wide: 2.1 }), vaultwarden: logo('vaultwarden'),
    kde: logo('kde', { parts: [[[1], 0.2, 0.9], [[0], 0.92, 1.3, 0.08]] }),
    obsidian: logo('obsidian', { parts: [[[1], 0.12], [[2], 0.35], [[0], 0.6], [[3], 0.9]] }),
    portainer: logo('portainer', { parts: [[[0, 1, 2, 3], 0.5], [[4, 5, 6, 7, 8], 0.95, 1.4], [[9], 0.3], [[10], 0.08]] }),
    nginx: logo('nginx', badge([1])),
    nginxproxymanager: logo('nginxproxymanager', { deep: 0.07 }),
    cloudflare: logo('cloudflare', { wide: 1.95, parts: [[[0], 0.9], [[1], 0.4]] }),
    githubactions: logo('githubactions', { deep: 0.07 }),
    ntfy: logo('ntfy'), duckduckgo: logo('duckduckgo'),
    openbsd: logo('openbsd', { deep: 0.06, parts: [[[0], 0.35, 0.3], [null, 0.7, 1.3]] }),
    // what the projects are made with
    pytorch: logo('pytorch'), micropython: logo('micropython', { wide: 1.5 }), javascript: logo('javascript', { wide: 1.5 }),
    opencv: logo('opencv', { parts: [[[0], 0.95], [[1], 0.5], [[2], 0.05]] }),
    ollama: logo('ollama', { deep: 0.08 }),
    ratatui: logo('ratatui', { parts: [[[5], 0.95], [[3, 4], 0.45], [[0, 1, 2], 0.08]] }),
    webassembly: logo('webassembly', badge([1, 2, 3], 1.5)), typescript: logo('typescript', badge([1, 2], 1.5)), css: logo('css', badge([1, 2, 3], 1.5)), html5: logo('html5', badge([1])),
    arduino: logo('arduino', { wide: 2.1, parts: [[[0, 1, 2], 0.25], [[3, 4], 0.92, 1.4]] }),
    astro: logo('astro', { parts: [[[1], 0.35], [[0], 0.95]] }),
    react: logo('react', { parts: [[null, 0.3], [[0], 0.95, 1.6]] }),
    claude: logo('claude'), claudecode: logo('claudecode', { wide: 1.95 }),
    adventofcode: logo('adventofcode'), codeforces: logo('codeforces', { parts: [[[0], 0.9], [[1], 0.45], [[2], 0.05]] }),
  };
});
