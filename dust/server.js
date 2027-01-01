// dust/server.js — the home server, and a request on its way to it. Loaded when it is asked for, like things.js.
//
// The parts are the ones its page names: a browser, Cloudflare's DNS, the router, the laptop with what runs on it,
// and the disk. One request after the other goes from part to part, each for another service. Point at a service and
// the next one is for that. When the answer is back, the browser shows whose it is.

window.Dust.more(({ build, dot, ball, circle, box, shown, add, tilt, tint, ink, rrect, disc, mono, between, fuzz, side, upTo, part, rnd, sway, at, send, outline, outlines, lit }) => {
  const TAU = Math.PI * 2, GONE = [0, 60, 0], ZERO = [0, 0, 0]; // GONE: far above the window
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i])), arch = (k, bow) => bow.map((v) => v * 4 * k * (1 - k));

  // what runs on it, in the order it stands on the screen. `shows` is what the browser gets: what is in the address bar,
  // a logo from /icons/, and a letter where there is none
  const RUNS = [
    { name: 'nginx-proxy-manager', shows: ['', 'nginxproxymanager', 'P'] },
    { name: 'markart.dev', shows: ['markart.dev', '', 'M'] },
    { name: 'nextcloud', shows: ['', 'nextcloud', 'N'] },
    { name: 'dice-bot', shows: ['', 'discord', 'D'] },
    { name: 'password-manager', shows: ['', 'vaultwarden', 'V'] },
    { name: 'artyukhov.co.uk', shows: ['artyukhov.co.uk', '', 'A'] },
    { name: 'open-webui', shows: ['', '', 'O'] },
    { name: 'news.markart.dev', shows: ['news.markart.dev', '', 'N'] },
    { name: 'ntfy', shows: ['', 'ntfy', 'N'] },
    { name: 'cloudflare-ddns' },
    { name: 'mail' }, // the page doesn't say which way that comes in, so it only lights up
  ];
  const N = RUNS.length, GO = N - 1, TURNS = [1, 2, 6, 5, 4, 7, 3, 9, 8]; // how many of them have requests, and whose turn it is while nothing is pointed at
  const TOP = 110, ROW = 45.5; // the first name on the screen, and from one to the next, of 616 pixels

  /* ---------- where everything is, and the ways between ---------- */
  const W = 1.46, H = 0.9, line = (i) => (0.5 - (TOP + i * ROW) / 616) * H; // the screen in the lid, and how high up a name is on it
  const up = ([x, y, z]) => add(tilt([x, y + 0.46, z], -0.2), [0, -0.36, -0.42]);
  const TIP = 0.62, onDisk = (p) => tilt(p, TIP); // the disk leans towards you, or you couldn't look into it
  const LINKS = [12, 18, 26, 14, 12], BEADS = LINKS.reduce((a, b) => a + b), CLUMPS = 20, RING = 24, TICK = 1 / 60; // beads in each line; clumps in a request, and in the ring where it arrives
  const LEDS = [0.087, 0.149, 0.211], AWAY = 9;
  let laid = '', spots = [], beads = [], ways = [];
  // The browser, the cloud and the router are over the laptop and the disk is under it, to the right, clear of the page's
  // outline. In a wide room, as on a phone, the three stand side by side and the disk next to the laptop
  function lay(high, wide) {
    const now = `${high.toFixed(2)} ${wide}`;
    if (now === laid) return; // asked again with every scroll on a phone
    laid = now;
    const k = Math.max(0, Math.min(1, (high - 1.3) / 0.9));
    const win = mix([wide ? -0.74 : -0.55, high - 0.28, -0.05], [-0.36, high - 0.28, 0], k), cloud = mix([wide ? 0.06 : 0.14, high - 0.2, -0.05], [0.56, high - 0.2, -0.05], k), box = mix([wide ? 0.82 : 0.68, 0.84, -0.1], [0.3, 1.07, 0], k);
    const lap = [wide ? -0.3 : 0, 0, 0], row = (i, x = -0.644) => add(up([x, line(i), 0.03]), lap); // the dot in front of a name
    const disk = wide ? [0.93, -0.3, 0.1] : [0.56, -0.78, 0.4], base = wide ? [0.48, -0.375, 0.1] : [0.42, -0.4, 0.53], plug = add(disk, wide ? onDisk([-0.33, 0, 0]) : onDisk([0, 0.03, -0.25]));
    const door = add(win, [0.42, 0.02, 0]), sky = add(cloud, [-0.21, -0.04, 0]), foot = add(win, [0.12, -0.28, 0]), top = add(box, [-0.12, 0.065, 0]), out = add(box, [-0.2, -0.065, 0]), wan = add(box, [0.1, 0.065, 0]), low = add(cloud, [0, -0.14, 0]), BOW = [-0.12, 0.13, 0.04];
    spots = [win, cloud, box, disk, lap];
    beads = [[door, sky], [foot, top], [out, row(0), BOW], [wan, low], [base, plug]].flatMap(([a, b, bow = ZERO], l) => Array.from({ length: LINKS[l] }, (_, i) => {
      const k = l < 4 ? (i + 0.5) / LINKS[l] : (Math.floor(i / 3) + (i % 3) * 0.24 + 0.25) / 4; // the one to the disk is dashed, as on the page
      return add(mix(a, b, k), arch(k, bow));
    }));
    // each request's way as a list of places, one for every 1/60 s; when it is at its service; and when it stops, and where
    ways = RUNS.slice(0, GO).map(({ name }, i) => {
      const way = [], stops = [], tunnel = /webui|news|ntfy/.test(name), web = !tunnel && !/dice|ddns/.test(name), beside = row(i, -0.76); // those five don't go by the proxy, and three of them come through Cloudflare's tunnel
      let here, goal = 0;
      const go = (to, bow = ZERO) => { const n = here ? Math.ceil(far(here, to) / 1.8 / TICK) : 1; for (let j = 1; j <= n; j++) way.push(add(mix(here || to, to, j / n), arch(j / n, bow))); here = to; };
      const stop = (n = 8) => { stops.push([way.length, here]); for (let j = 0; j < n; j++) way.push(here); };
      const there = () => { go(out); if (web) { go(row(0), BOW); stop(); if (i) { go(row(i)); stop(); } } else { go(beside, BOW); go(row(i)); stop(); } goal ||= way.length; };
      const home = () => { go(web ? row(0) : beside); go(out, BOW); };
      if (name === 'cloudflare-ddns') { go(row(i)); home(); go(wan); go(low); goal = way.length; stop(12); go(wan); there(); } // this one starts here, and what it is after is the DNS
      else if (tunnel) { // it goes to Cloudflare itself, and down the line that was opened from here
        go(add(win, [-0.1, 0.23, 0.03])); go(door); go(sky); stop(); go(low); go(wan); stop(3);
        there(); home(); go(wan); go(low); go(sky); go(door); go(win); stop();
      } else {
        go(add(win, [-0.1, 0.23, 0.03]));
        if (web) { go(door); go(sky); stop(); go(door); }
        go(foot); go(top); stop(3);
        there();
        if (web && i) { go(row(N)); go(base); go(plug); go(add(disk, onDisk([-0.09, 0.06, 0]))); stop(12); go(plug); go(base); go(row(N)); go(row(i)); }
        home(); go(top); go(foot); go(win); stop();
      }
      return { way, stops, goal };
    });
  }
  lay(2.2, false);
  const run = { i: 1, from: 0, key: '', page: 1, arm: 1 }; // whose request is under way, since when, for what was pointed at, whose page the browser shows, and how the disk's arm is turned

  const server = {
    needs: () => Promise.all(RUNS.map(async ({ shows }) => { try { if (shows?.[1]) await outline(shows[1]); } catch {} })), // without it there is a letter
    make(room) {
      let bodies = 0;
      const next = (n = 1) => { const from = bodies; bodies += n; return (i = 0) => 5 + 10 * (from + i); };
      const browser = next(), cloud = next(), router = next(), disk = next(), lap = next(), site = next(N), bead = next(BEADS), ring = next(RING), led = next(4), comet = next(GO * CLUMPS); // in the order step() places them
      const alone = room === undefined, on = alone ? 0 : lap(); // a small copy of it (mini in shapes.js) is the laptop alone
      const scr = ink(W, H, (g) => {
        mono(g, 'docker ps', 96, 45, 50, 1, 1.3, 700);
        RUNS.forEach(({ name }, i) => { const y = TOP + i * ROW; mono(g, name.replace(/-(?=proxy|manager|webui)/g, ' '), 96, y, 44, 0.5, 0.95, 700); disc(g, 59, y, 12, 0.85, 1.4); });
      });
      const key = () => { const r = upTo(5), c = upTo(14); return [-0.62 + c * 0.0955 + between(-0.034, 0.034), -0.335, -0.27 + r * 0.1 + between(-0.034, 0.034)]; };
      const laptop = [
        [34, () => { const q = scr(), n = Math.floor(((0.5 - q[1] / H) * 616 - TOP) / ROW + 0.5); if (n >= 0) part(RUNS[Math.min(N - 1, n)].name); dot(...up([q[0], q[1], 0.012]), q[2], q[3] * 1.25, 0.12, on); }],
        [12, () => { part('laptop'); dot(...up(box(1.56, 1, 0.03, 0.85)), 0.6, 0.9, 0.1, on); }],
        [13, () => { part('laptop'); dot(...add(box(1.56, 0.06, 0.96, 0.7), [0, -0.375, 0.05]), 0.35, 0.75, 0, on); }],
        [12, () => { part('laptop'); dot(...key(), 0.7, 0.9, 0.08, on); }],
      ];
      if (alone) return build(laptop);

      const sheet = (w, h, draw) => { let pick; return () => (pick ||= ink(w, h, (g, wide, high) => { g.scale(0.5, 0.5); draw(g, high * 2); }, 500))(); }; // 1000 wide to draw on, and not before it is needed
      const sites = RUNS.map(({ shows }) => shows && sheet(0.8, 0.56, (g, h) => {
        const [address, logo, letter] = shows;
        if (address) mono(g, address, 214, 62, Math.min(84, 1270 / address.length), 0.75, 1.9, 700);
        g.fillStyle = tint(0.95, 1.5);
        if (outlines[logo]) { g.translate(500 - 204, h * 0.6 - 204); g.scale(17, 17); g.fill(new Path2D(outlines[logo])); }
        else { g.font = '800 440px Onest'; g.textAlign = 'center'; g.fillText(letter, 500, h * 0.62); }
      }));
      const ports = sheet(0.62, 0.1, (g, h) => { mono(g, '80', 90, h / 2, 118, 0.95, 1.4); mono(g, '443', 330, h / 2, 118, 0.95, 1.4); });
      const puffs = sheet(0.42, 0.28, (g) => {
        const puff = (grow, colour) => { g.fillStyle = colour; [[250, 420, 150], [470, 270, 215], [720, 400, 175]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r + grow, 0, 7); g.fill(); }); rrect(g, 100 - grow, 380 - grow, 800 + grow * 2, 200 + grow * 2, 100 + grow); g.fill(); };
        puff(0, tint(0.9, 1.3)); g.globalCompositeOperation = 'destination-out'; puff(-26, '#000');
      });
      const dns = sheet(0.42, 0.28, (g) => { g.textAlign = 'center'; mono(g, 'DNS', 500, 425, 215, 0.95, 1.4); });
      return build([
        ...laptop,
        [8, () => { // its edge, the line under the address, and three buttons
          part('browser');
          const k = rnd(), [x, y] = circle(0.014);
          if (k < 0.78) dot(...box(0.84, 0.56, 0.04, 0.9), 0.55, 1, 0.1, browser());
          else if (k < 0.92) dot(between(-0.42, 0.42), 0.18, 0.02 + fuzz() * 0.004, 0.55, 0.9, 0.05, browser());
          else dot(-0.375 + upTo(3) * 0.045 + x, 0.232 + y, 0.022, 0.7, 1, 0.08, browser());
        }],
        ...sites.map((pick, i) => [pick ? 2.1 : 0, () => {
          let q;
          do q = pick(); while (q[1] < 0.18 && RUNS[i].shows[0] && rnd() < 0.7); // an address is small, so it gets more of them
          part(RUNS[i].name); dot(q[0], q[1], 0.022 + fuzz() * 0.004, q[2], q[3], 0.12, site(i));
        }]),
        [4, () => { const inside = rnd() < 0.42, [x, y, c, b] = inside ? dns() : puffs(); part('cloudflare'); dot(x, y, inside ? 0 : side() * 0.03, c, b, 0.1, cloud()); }],
        [6.4, () => { // two aerials, and the ports it forwards
          part('router');
          const k = rnd(), s = side();
          if (k < 0.6) dot(...shown(0.66, 0.13, 0.34, 0.75), 0.5, 1, 0.1, router());
          else if (k < 0.79) { const q = rnd(), [x, z] = circle(0.011); dot(s * (0.27 + q * 0.05) + x, 0.06 + q * 0.3, -0.15 + z, 0.7, 1.1, 0.08, router()); }
          else { const [x, y, c, b] = ports(); dot(x, y, 0.175, c, b, 0.12, router()); }
        }],
        [0.6, () => { const i = upTo(4), [x, y] = circle(Math.sqrt(rnd()) * 0.013); part(i < 3 ? 'router' : 'laptop'); dot(x, y, 0, 1, 1.9, 0.15, led(i)); }],
        [6, () => { // the disk, with its lid off
          part('disk');
          const k = rnd(), [x, z] = circle(k < 0.8 ? 0.2 : 0.045);
          dot(...onDisk(k < 0.55 ? box(0.66, 0.07, 0.48, 0.92) : [x - 0.09, 0.036, z]), k < 0.55 ? 0.4 : 0.75, 1, 0.08, disk());
        }],
        // What turns is placed by part() below. Pointing looks for these dots where they are noted down, so that is AWAY to the side
        [3, () => { const r = 0.078 + upTo(5) * 0.024, a = (upTo(9) + rnd() * 0.55) / 9 * TAU + r * 40; part('disk'); dot(AWAY, Math.cos(a) * r, Math.sin(a) * r, 0.9, 1, 0.05, 1); }], // what is on it, in rings
        [0.9, () => { const k = rnd(); part('disk'); dot(AWAY, k * 0.25, fuzz() * 0.012 * (1.5 - k), 1, 1.3, 0.08, 2); }], // the arm that comes in to read it
        [2.9, () => dot(...ball(0.006), 0.4, 0.95, 0.05, bead(upTo(BEADS)))],
        [0.7, () => dot(...ball(0.006), 0.95, 1.6, 0.1, ring(upTo(RING)))],
        ...RUNS.slice(0, GO).map(({ name }, i) => [0.75, () => { // a request: its head, and what it draws after it
          const j = rnd() < 0.25 ? 0 : upTo(CLUMPS), k = 1 - j / CLUMPS;
          part(name); dot(...ball(j ? 0.004 + 0.011 * k : 0.017, 0.2), 0.95, j ? 0.7 + k * 1.3 : 2.4, j ? 0.12 : 0.35, comet(i * CLUMPS + j));
        }]),
      ]);
    },
    turn: sway(0.22, -0.32, 0.22, 0.22),
    reach(room) {
      const wide = room.w > room.h, out = wide ? 1.3 : 1, below = wide ? 0.44 + room.h / 4 : 1.31, size = Math.min((room.w - (wide ? 0.08 : 0.16)) / 2 / out, (room.h - 0.05) / (below + (wide ? 1.4 : 2)), 0.86);
      const above = Math.max(1.38, Math.min(2.45, (room.h - 0.05) / size - below));
      lay(above / 1.06, wide); // what is higher up is nearer to you, so it looks higher still
      return [out, above, below, size];
    },
    step(dt, still, t) {
      const names = lit() || [], wants = ways.map((_, i) => i).filter((i) => names.includes(RUNS[i].name)), key = wants.length < GO ? wants.join() : '', anew = key && key !== run.key;
      let q = (t - run.from) / TICK; // how far it is on its way
      if (still) { run.i = wants[0] ?? 1; run.page = RUNS[run.i].shows ? run.i : 1; }
      else if (anew || q < 0 || q > ways[run.i].way.length + 130) {
        const list = key ? wants : TURNS;
        run.i = anew ? wants[0] : list[(list.indexOf(run.i) + 1) % list.length];
        run.from = t;
        q = 0;
      }
      run.key = key;
      const { way, stops, goal } = ways[run.i], end = way.length - 1, [win, , box, disk, lap] = spots;
      if (q > end + 12 && RUNS[run.i].shows) run.page = run.i;
      let n = 0;
      const put = (p) => at(n++, ...p);
      spots.forEach(put);
      for (let i = 0; i < N; i++) put(i === run.page ? win : GONE);
      beads.forEach(put);
      // the dots come after it by 0.2 s, and so does all that it sets off
      const late = q - 12, stop = !still && stops.find(([k]) => late > k && late < k + 34), wide = stop && 0.02 + 0.09 * (1 - (1 - (late - stop[0]) / 34) ** 2);
      for (let i = 0; i < RING; i++) { const a = i / RING * TAU; put(stop ? add(stop[1], [Math.cos(a) * wide, Math.sin(a) * wide, 0]) : GONE); }
      const head = !still && late > 0 && late < end ? way[Math.floor(late)] : GONE, reads = far(head, disk) < 0.4;
      const flicker = (i, busy) => busy && Math.sin(q * 1.3 + i * 2.1) * Math.sin(q * 0.47 + i) > 0.1;
      LEDS.forEach((x, i) => put(flicker(i, far(head, box) < 0.42) ? GONE : add(box, [x, 0, 0.176])));
      put(flicker(3, reads) ? GONE : add(lap, [-0.68, -0.375, 0.535]));
      run.arm += ((reads || still ? 0.5 : 1.05) - run.arm) * (still ? 1 : 1 - Math.exp(-dt * 9));
      for (let i = 0; i < GO; i++) for (let j = 0; j < CLUMPS; j++) { // with nothing moving it is the way itself that shows, as far as the service
        const k = still ? goal * (1 - j / CLUMPS) : q - j * 1.1;
        put(i !== run.i || k > end + 20 ? GONE : way[Math.max(0, Math.min(end, Math.floor(k)))]);
      }
      send(n);
    },
    part(t) {
      const plane = (a, mid) => { const c = Math.cos(a), s = Math.sin(a), lie = (x, z) => tilt([x, 0, z], TIP); return [...add(spots[3], onDisk(mid)).map((v) => v / AWAY), ...lie(c, s), ...lie(-s, c)]; };
      return [plane(t * 1.4, [-0.09, 0.037, 0]), plane(Math.PI + run.arm, [0.24, 0.045, 0.16])];
    },
  };

  return { '/homeserver/': server };
});
