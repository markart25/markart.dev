// prev-next.js — the end of every project page: how big its repo has been, its
// commit log (both from /stats.json), and links to the previous and next
// project, in the order of the list on the home page.
(() => {
  const ORDER = [
    { slug: 'mste',             title: 'mste',             tag: 'Terminal editor' },
    { slug: 'vibe',             title: 'vibe',             tag: 'Keeps the machine awake' },
    { slug: 'shellfish',        title: 'shellfish',        tag: 'AI + shell TUI · Rust' },
    { slug: 'markdots',         title: 'markdots',         tag: 'Dotfiles' },
    { slug: 'dice-bot',         title: 'dice-bot',         tag: 'Discord bot' },
    { slug: 'homeserver',       title: 'home server',      tag: 'Home lab' },
    { slug: 'labscreen',        title: 'labscreen',        tag: 'Pi status screen' },
    { slug: 'blackjack-rust',   title: 'blackjack-rust',   tag: 'Rust game' },
    { slug: 'glare',            title: 'glare',            tag: 'ASCII eye · Rust' },
    { slug: 'facial-sentiment', title: 'facial sentiment', tag: 'CNN · webcam' },
    { slug: 'handheld-gps',     title: 'handheld GPS',     tag: 'ESP32 · hardware' },
    { slug: 'pico-adblocker',   title: 'pico-adblocker',   tag: 'Pico 2 W · DNS' },
    { slug: 'markart-dev',      title: 'markart.dev',      tag: 'This site' },
    { slug: 'markfolio',        title: 'markfolio',        tag: 'Earlier portfolio' },
    { slug: 'tennis',           title: 'tennis',           tag: 'Open-source contribution' },
    { slug: 'unixporn-dots',    title: 'unixporn-dots',    tag: 'Open-source contribution' },
  ];

  const slug = location.pathname.split('/')[1];
  const at = ORDER.findIndex((p) => p.slug === slug);
  if (at < 0) return; // a new page that isn't in the list yet
  const link = (p, side, label) => `
    <a class="pn-link pn-${side}" href="/${p.slug}/">
      <span class="pn-label">${label}</span>
      <span class="pn-title">${p.title}</span>
      <span class="pn-tag">${p.tag}</span>
    </a>`;
  const nav = document.createElement('nav');
  nav.className = 'prev-next';
  nav.setAttribute('aria-label', 'More projects');
  nav.innerHTML = link(ORDER.at(at - 1), 'prev', '← Previous') + link(ORDER[(at + 1) % ORDER.length], 'next', 'Next →');
  document.querySelector('article').after(nav);

  // The project's own commit log, from /stats.json (rebuilt daily in CI).
  // Only for projects with a public repo of mine.
  const repo = {
    mste: 'mste', vibe: 'vibe', markdots: 'markdots', 'dice-bot': 'dice-bot',
    'blackjack-rust': 'blackjack-rust', glare: 'glare', labscreen: 'labscreen', shellfish: 'shellfish',
    'facial-sentiment': 'facial_sentiment_analisys',
    'markart-dev': 'markart.dev', markfolio: 'markart25.github.io',
  }[slug];
  if (!repo) return;
  (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)).then((d) => {
    const full = `markart25/${repo}`, rows = []; // the newest first
    for (const day of Object.keys(d?.commits.byDay || {}).sort().reverse()) {
      for (const [of, sha, , msg] of [...d.commits.byDay[day]].reverse()) if (of === full) rows.push([day, sha, msg]);
    }
    if (!rows.length) return;
    const how = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }); // made once: a long log asks a hundred times
    const date = (day) => how.format(new Date(day)), num = (n) => n.toLocaleString('en-GB');
    const head = (left, right) => `<p class="clog-head"><span>${left}</span><span>${right}</span></p>`;
    const log = document.createElement('section');
    log.className = 'clog';
    log.innerHTML = `${size(d.growth[repo])}${head(`<b>git log</b> · ${rows.length} commit${rows.length === 1 ? '' : 's'}`, `first ${date(rows.at(-1)[0])} · latest ${date(rows[0][0])}`)}<ol></ol>`;

    // how the repo grew: [day, lines of text after that day's commits]
    function size(days) {
      if (!days?.length) return '';
      const [first, from] = days[0], [last, now] = days.at(-1), title = `<b>size</b> · ${num(now)} lines now`;
      if (days.length < 3) return `<div class="clog-size">${head(title, 'lines added minus lines removed, over every commit')}</div>`;
      const W = 600, H = 70, top = Math.max(1, ...days.map(([, n]) => n));
      const x = (day) => (((Date.parse(day) - Date.parse(first)) / (Date.parse(last) - Date.parse(first))) * (W - 24)).toFixed(1);
      const y = (n) => (H - 2 - (n / top) * (H - 8)).toFixed(1);
      // a step line: the count holds until the next day with commits, and the last one on to today
      const path = `M0,${y(from)}${days.slice(1).map(([day, n]) => `H${x(day)}V${y(n)}`).join('')}H${W}`;
      return `<div class="clog-size">${head(title, `from ${num(from)} on ${date(first)}`)}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Lines in the repo over time, from ${num(from)} to ${num(now)}"><path class="cs-area" d="${path}V${H}H0Z"/><path class="cs-line" d="${path}"/></svg></div>`;
    }

    const SHOW = 8, list = log.querySelector('ol');
    rows.forEach(([day, sha, msg], i) => {
      const li = document.createElement('li');
      li.hidden = i >= SHOW;
      li.innerHTML = `<a href="https://github.com/${full}/commit/${sha}" target="_blank" rel="noopener">${sha}</a><time datetime="${day}">${date(day)}</time><span class="cl-msg"></span>`;
      li.querySelector('.cl-msg').textContent = msg || '…';
      list.append(li);
    });
    if (rows.length > SHOW) {
      const more = document.createElement('button');
      more.type = 'button'; more.className = 'demo-btn clog-more'; more.textContent = `show all ${rows.length}`;
      more.addEventListener('click', () => {
        for (const li of list.children) li.hidden = false;
        more.remove();
        list.children[SHOW].querySelector('a').focus({ preventScroll: true });
      });
      log.append(more);
    }
    nav.before(log);
  });
})();
