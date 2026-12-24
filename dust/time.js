// dust/time.js — a clock and a calendar. Loaded when one of them is asked for, like things.js.

window.Dust.more(({ build, dot, ball, circle, box, add, tint, ink, disc, mono, between, fuzz, upTo, rnd, rz, sway }) => {
  const TAU = Math.PI * 2;

  // what the time is in the UK, and where you are, for the start page
  const UK = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23' });
  const clock = (at) => ({
    make() {
      const face = ink(1.7, 1.7, (g, W) => { g.textAlign = 'center'; for (let h = 1; h < 13; h++) { const a = h / 12 * TAU; mono(g, `${h}`, W / 2 + Math.sin(a) * W * 0.355, W / 2 - Math.cos(a) * W * 0.355, W * (h % 3 ? 0.062 : 0.094), h % 3 ? 0.6 : 1, 1); } }, 1200);
      const hand = (long, wide, colour, g) => () => { const y = between(-0.12, long); dot(between(-1, 1) * wide * (y < 0 ? 1.2 : 1 - y / long * 0.55), y, 0.07 + fuzz() * 0.015, colour, 1.6, 0.22, g); };
      return build([
        [30, () => { const a = rnd() * TAU, b = rnd() * TAU, r = 0.92 + Math.cos(b) * 0.045; dot(Math.cos(a) * r, Math.sin(a) * r, Math.sin(b) * 0.09, 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(a)), 0.95, 0.1); }],
        [9, () => { const k = upTo(60), a = k / 60 * TAU, main = k % 5 === 0, r = between(main ? 0.78 : 0.81, 0.85); dot(Math.sin(a) * r + fuzz() * (main ? 0.008 : 0.003), Math.cos(a) * r + fuzz() * (main ? 0.008 : 0.003), 0.01, main ? 1 : 0.55, 1.2, 0.08); }],
        [20, () => { const [x, y, c, b] = face(); dot(x, y, 0.02 + fuzz() * 0.012, c, b * 1.35, 0.1); }],
        [9, () => { const [x, y] = circle(Math.sqrt(rnd()) * 0.9); dot(x, y, -0.07, 0.15, 0.3); }],
        [9, hand(0.44, 0.032, 0.9, 7)], [10, hand(0.68, 0.022, 0.95, 1)], [4, hand(0.76, 0.006, 0.5, 2)],
        [2, () => dot(...add(ball(0.035, 0.3), [0, 0, 0.08]), 1, 1.8, 0.2)],
      ]);
    },
    part() {
      const now = new Date(), [h, m] = at(now), s = now % 60000 / 1000;
      return [rz(-(m + s / 60) / 60 * TAU), rz(-s / 60 * TAU), rz(-(h % 12 + (m + s / 60) / 60) / 12 * TAU)];
    },
    turn: sway(0.05, 0, 0.42, 0.3),
    reach: [1.0, 0.99, 0.99],
  });

  // a page of the calendar: this month, today on a disc in front of it, the days that are over fainter
  const month = {
    make() {
      const now = new Date(), y = now.getFullYear(), m = now.getMonth(), today = now.getDate();
      const lead = (new Date(y, m, 1).getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate(), weeks = Math.ceil((lead + days) / 7);
      const W = 2.1, COL = W / 7, ROW = 0.25, HEAD = 0.5, H = HEAD + weeks * ROW, TODAY = 40;
      const page = ink(W, H, (g, w) => {
        const k = w / W, say = (text, x, y, size, weight, ...look) => { g.font = `${weight} ${size * k}px Onest`; g.fillStyle = tint(...look); g.fillText(text, x * k, y * k); };
        say(now.toLocaleDateString('en-GB', { month: 'long' }), 0.07, 0.15, 0.25, 800, 0.95, 1);
        g.textAlign = 'right';
        say(y, W - 0.07, 0.15, 0.25, 800, 0.4, 0.75);
        g.textAlign = 'center';
        [...'MTWTFSS'].forEach((d, i) => say(d, (i + 0.5) * COL, 0.385, 0.09, 800, 0.5, 0.75));
        for (let d = 1; d <= days; d++) {
          const n = lead + d - 1, x = (n % 7 + 0.5) * COL, y = HEAD + (Math.floor(n / 7) + 0.5) * ROW;
          if (d === today) { disc(g, x * k, y * k, 0.115 * k, 1, 1, TODAY); g.globalCompositeOperation = 'destination-out'; }
          say(d, x, y, 0.135, 700, 0.12 + n % 7 / 6 * 0.75, d < today ? 0.45 : 1);
          g.globalCompositeOperation = 'source-over';
        }
      }, 1100);
      return build([
        [50, () => { const [x, y, c, b, mark] = page(), front = rnd() < 0.62; dot(x, y, (mark === TODAY ? 0.17 : 0.02) + (front ? 0.03 : between(-0.03, 0.03)), c, b * (front ? 1.15 : 0.45), 0.1); }],
        [22, () => dot(between(-0.54, 0.54) * W, between(-0.54, 0.54) * H, -0.05 + fuzz() * 0.004, 0.2, 0.22)],
        [7, () => { const [x, y, z] = box(W * 1.08, H * 1.08, 0.05, 1); dot(x, y, z - 0.05, 0.6, 0.8, 0.08); }],
      ], 0.18);
    },
    turn: sway(0.06, -0.1, 0.26, 0.3),
  };

  return {
    clock: clock((now) => UK.formatToParts(now).filter((p) => p.type !== 'literal').map((p) => +p.value)),
    'local-clock': clock((now) => [now.getHours(), now.getMinutes()]),
    month,
  };
});
