// dust/year.js — my contributions on GitHub as a city: a tower for each day, and in it a block for each
// contribution, from /contributions.json and /stats.json. Loaded the first time it is asked for, like things.js.
//
// Everything in it has a name, so that what the page says can light exactly the blocks it counts:
//   2026-12-10  2026-12  2026      a day, a month, a year
//   2026-12-10/3                   a commit: which one it is of that day's in /stats.json
//   2026-12-10/mste                a repo that was made then
//   hour-8  commits-3  repo-mste   the commits made between 08:00 and 09:00, on a Wednesday, to one repo
//   weekday-3  level-4             every Wednesday, the days of one colour
//   commits  repos  contributions  all of them, every new repo, everything
// Desk.range says which days there are (the line graph's, see github.js), Desk.block which one has the ring round it,
// and Desk.blockAt(x, y) what is at a point of the window: home.js and stats.js ask that.

window.Dust.more(({ build, dot, ball, ink, tint, tilt, between, fuzz, side, upTo, oneOf, part, rnd, sway, at, send }) => {
  const Desk = window.Desk || {}, get = (path) => Desk.file?.(path) ?? fetch(path).then((r) => r.json());
  let days = [], stats = null, repos = []; // repos: [day, time, name], when it was made
  let clock = 0, pace = 1; // it stops turning for as long as a block is pointed at, or its day is open
  const needs = () => Promise.all([
    get('/contributions.json').then((d) => { days = d.contributions; }),
    get('/stats.json').then((s) => { stats = s; repos = s.repos.filter((r) => !r.fork).map((r) => [...new Date(r.created).toLocaleString('sv-SE', { timeZone: 'Europe/London' }).split(' '), r.name]); }).catch(() => {}),
  ]);
  const LOW = -0.5, HIGH = 1.35, WIDE = 2.3, LAMPS = 24, AWAY = [60, 0, 0];
  const ways = {}, say = (day, how) => (ways[Object.keys(how)] ||= new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...how })).format(new Date(day)).replace(',', ''); // one for each way to say it: toLocaleDateString makes a new one for every day

  // the blocks of a day, the first at the bottom. What GitHub counts besides commits and new repos (a pull request, say)
  // lies on top, without more to tell
  function blocks({ date, count }) {
    const list = [
      ...(stats?.commits.byDay[date] || []).map(([repo, , time, message], i) => {
        const name = repo.replace(`${stats.user}/`, '');
        return [time, i, `${name}${message ? `: ${message}` : ''}`, 'commits', `repo-${name}`, `hour-${+time.slice(0, 2)}`, `commits-${new Date(date).getUTCDay()}`];
      }),
      ...repos.filter(([day]) => day === date).map(([, time, name]) => [time.slice(0, 5), name, `new repo: ${name}`, 'repos']),
    ].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([time, name, about, ...of]) => ({ name: `${date}/${name}`, count: 1, about: `${time} ${about}`, of }));
    while (list.length < count) list.push({ name: `${date}/+${list.length}`, count: 1, about: '', of: [] });
    return list;
  }
  // Which towers there are, where, and what is written in front of them: [name, words, x]. A year has a week across and a
  // day deep, like the squares on the page. Fewer days stand in a row, like the points of the line graph, and so do the
  // months of all the years
  function plan(range) {
    if (range === 'year') {
      const from = new Date(days[0].date).getUTCDay(), months = {}; // weeks from Sunday
      const towers = days.map((d, i) => ({ ...d, name: d.date, x: (Math.floor((i + from) / 7) / 52 - 0.5) * WIDE, z: ((i + from) % 7 - 3) * 0.1 }));
      for (const { date, x } of towers) (months[date.slice(0, 7)] ||= []).push(x);
      const signs = Object.entries(months).map(([m, all]) => [m, say(m, { month: 'short' }).slice(0, 3), (all[0] + all.at(-1)) / 2]).reverse().filter((_, i) => i % 2 === 0); // every other month, or they'd run into each other
      return { towers, signs, w: 0.034, d: 0.066, front: 0.3 };
    }
    let towers, signs;
    if (range === 'all') {
      const counts = new Map([...(stats?.history || []), ...days.filter((d) => d.count).map((d) => [d.date, d.count])]), list = [...counts.keys()].sort(), months = {};
      for (const d = new Date(list[0].slice(0, 7)); d <= new Date(list.at(-1)); d.setUTCMonth(d.getUTCMonth() + 1)) months[d.toISOString().slice(0, 7)] = [];
      for (const day of list) months[day.slice(0, 7)].push({ name: day, count: counts.get(day), about: `${say(day, { day: 'numeric', month: 'short' })}: ${counts.get(day)}`, of: [] });
      towers = Object.entries(months).map(([name, own]) => ({ name, own, count: own.reduce((sum, d) => sum + d.count, 0) }));
      const most = Math.max(...towers.map((t) => t.count));
      for (const t of towers) t.level = Math.ceil(t.count / most * 4);
      signs = towers.flatMap(({ name }, i) => (i && name.slice(5) !== '01' ? [] : [[name.slice(0, 4), name.slice(0, 4), i]]));
    } else {
      towers = days.slice(-range).map((d) => ({ ...d, name: d.date }));
      const gap = Math.ceil(towers.length / 7);
      signs = towers.flatMap(({ date }, i) => ((towers.length - 1 - i) % gap ? [] : [[date, say(date, { day: 'numeric', month: 'short' }), i]]));
    }
    const step = (WIDE - 0.1) / towers.length, w = Math.min(0.15, step * 0.74);
    towers.forEach((t, i) => Object.assign(t, { x: (i + 0.5 - towers.length / 2) * step, z: 0 }));
    return { towers, signs: signs.map(([name, text, i]) => [name, text, towers[i].x]), w, d: Math.max(0.09, w), front: 0, row: true };
  }

  function city(range) {
    const spots = new Map(); // where each block is, and what
    let best = [], ring = null, row = false;
    return {
      needs, spots,
      make() {
        spots.clear();
        if (!days.some((d) => d.count)) return build([], 1);
        const { towers, signs, w, d, front, ...how } = plan(range()), most = Math.max(1, ...towers.map((t) => t.count)), all = [];
        row = !!how.row;
        for (const t of towers) {
          t.high = (t.count / most) ** 0.7 * HIGH;
          t.own ||= t.count ? blocks(t) : [];
          const sum = t.own.reduce((n, b) => n + b.count, 0), last = t === towers.at(-1) ? ' so far' : '';
          t.says = `${say(t.name, t.date ? { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' } : { month: 'short', year: 'numeric' })} · ${t.count.toLocaleString('en-GB')} contribution${t.count === 1 ? '' : 's'}${last}`;
          let y = LOW;
          for (const b of t.own) {
            const tall = t.high * b.count / sum;
            all.push(Object.assign(b, { t, y, tall: tall - Math.min(0.024, tall * 0.4), top: b === t.own.at(-1) }));
            spots.set(b.name, { at: [t.x, y + b.tall / 2, t.z], day: t.name, names: [b.name, t.name, t.name.slice(0, 7), ...b.of], says: b.about ? `${t.says}\n${b.about}` : t.says });
            y += tall;
          }
        }
        const tops = towers.filter((t) => t.count === most), often = all.flatMap((b) => Array(Math.round((b.tall + 0.025) * 1000)).fill(b)); // the higher, the more dust
        best = tops.length < 3 ? tops.map((t) => [t.x, LOW + t.high + 0.045, t.z]) : [];
        const written = ink(WIDE + 0.4, 0.12, (g, W, H) => {
          g.font = `700 ${H * 0.72}px Onest`;
          g.textAlign = 'center';
          signs.forEach(([, text, x], i) => { g.fillStyle = tint(0.75, 1, i); g.fillText(text, (x / (WIDE + 0.4) + 0.5) * W, H * 0.5); });
        }, 2400);
        const shape = build([
          [all.length && 80, () => { // the front and the sides. Not the back: it would show between the blocks in front of it
            const { t, name, y, tall, top } = oneOf(often), k = rnd(), face = k < 0.6 ? 2 : 0, q = [between(-1, 1), rnd(), between(-1, 1)];
            if (top && k > 0.9) q[1] = 1;
            else {
              q[face] = face ? 1 : side();
              if (rnd() < 0.5) { if (rnd() < 0.5) q[1] = upTo(2); else q[2 - face] = side(); } // more at the edges
            }
            part(name);
            dot(t.x + q[0] * w / 2, y + q[1] * tall, t.z + q[2] * d / 2, 0.1 + t.level * 0.225, 0.6 + t.high * 0.65, 0.04);
          }],
          [17, () => { // the ground each of them stands on
            const t = oneOf(towers);
            part(`${t.name}/`);
            dot(t.x + between(-0.47, 0.47) * w, LOW - 0.012, t.z + between(-0.55, 0.55) * d, 0.25, 0.5);
          }],
          [8, () => { const [x, y, c, b, i] = written(), q = tilt([x, y, 0], -0.5); part(`${signs[i][0]}/`); dot(q[0], LOW - 0.03 + q[1], front + d / 2 + 0.11 + q[2], c, b * 1.3, 0.04); }],
          [2.5, () => { const a = w / 2 + 0.027, b = d / 2 + 0.033, [x, z] = rnd() * (a + b) < a ? [between(-a, a), side() * b] : [side() * a, between(-b, b)]; dot(x, fuzz() * 0.005, z, 1, 1.9, 0.12, 5); }],
          [2.5, () => dot(...ball(0.007, 0.2), 1, 1.9, 0.2, 8 + 10 * (1 + upTo(LAMPS * 2)))],
        ]);
        // one name for many blocks. The dots are drawn later, so the blocks get their numbers here
        const { names } = shape, groups = {}, number = (name) => { if (!names.has(name)) names.set(name, names.size + 1); return names.get(name); };
        const put = (group, ...list) => { (groups[group] ||= []).push(...list.map(number)); };
        for (const { name, own, date, level } of towers) {
          const month = name.slice(0, 7), its = own.map((b) => b.name);
          put(month, `${name}/`, ...its);
          for (const group of [name.slice(0, 4), 'contributions']) put(group, ...its);
          if (date) {
            for (const group of [date, `level-${level}`]) put(group, `${name}/`, ...its);
            put(`weekday-${new Date(date).getUTCDay()}`, ...its);
          }
          for (const b of own) for (const group of b.of) put(group, b.name);
        }
        for (const [name] of signs) put(name, `${name}/`);
        for (const name in groups) names.set(name, groups[name]);
        return shape;
      },
      step(dt, still, t) {
        pace += ((Desk.block ? 0 : 1) - pace) * (1 - Math.exp(-dt * 6));
        if (!still) clock += dt * pace;
        const to = spots.get(Desk.block)?.at; // the ring runs up and down the tower with the pointer
        ring = to && (ring && !still ? ring.map((v, i) => v + (to[i] - v) * (1 - Math.exp(-dt * 25))) : to);
        at(0, ...(ring || AWAY));
        // a light on top of the busiest day, as on the highest buildings. If two are as busy, on both
        const r = still ? 0.014 : 0.01 - 0.006 * Math.cos(t * 1.6);
        for (let i = 0; i < LAMPS * 2; i++) {
          const [x, y, z] = best[i % 2] || AWAY, up = 1 - (i + 1) / LAMPS, q = Math.sqrt(Math.max(0, 1 - up * up)) * r;
          at(1 + i, x + Math.cos(i * 1.2) * q, y + up * r, z + Math.sin(i * 1.2) * q);
        }
        send(1 + LAMPS * 2);
      },
      push: 0.07, // what you point at has to stay where it is
      reach: () => (row ? [1.2, 0.86, 0.62] : [1.26, 0.82, 0.72]),
      turn: () => (row ? along : over)(clock),
    };
  }
  const over = sway(0.55, 0, 0.45, 0.13), along = sway(0.3, 0, 0.34, 0.13);
  const cities = { activity: city(() => Desk.range || 'year'), '/stats/': city(() => 'year'), lifetime: city(() => 'all') };
  // the block at a point of the window, for the pages: { day (or month), names, says }. It gets the ring
  Desk.blockAt = (x, y) => {
    const { spots } = cities[Dust.info().scene] || {}, name = spots && Dust.under(x, y, (n) => spots.has(n));
    Desk.block = name || null;
    return spots?.get(name) || null;
  };
  return cities;
});
