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

  const path = location.pathname.replace(/\/+$/, '').split('/').pop();
  const idx = ORDER.findIndex(p => p.slug === path);
  if (idx === -1) return;

  const prev = ORDER[(idx - 1 + ORDER.length) % ORDER.length];
  const next = ORDER[(idx + 1) % ORDER.length];

  const article = document.querySelector('article');
  if (!article) return;

  // The project's own commit log, from /stats.json (rebuilt daily in CI).
  // Only for projects with a public repo of mine.
  const REPO = {
    mste: 'mste', vibe: 'vibe', markdots: 'markdots', 'dice-bot': 'dice-bot',
    'blackjack-rust': 'blackjack-rust', glare: 'glare', labscreen: 'labscreen', shellfish: 'shellfish',
    'facial-sentiment': 'facial_sentiment_analisys',
    'markart-dev': 'markart.dev', markfolio: 'markart25.github.io',
  }[path];
  const log = document.createElement('section');
  if (REPO) {
    log.className = 'clog';
    log.hidden = true;
    (window.Desk?.stats?.() ?? fetch('/stats.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)).then((d) => {
      if (!d) return;
      const full = `markart25/${REPO}`, rows = [];
      for (const day of Object.keys(d.commits.byDay).sort().reverse()) {
        for (const [repo, sha, , msg] of [...d.commits.byDay[day]].reverse()) if (repo === full) rows.push([day, sha, msg]);
      }
      if (!rows.length) return;
      const how = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: '2-digit', timeZone: 'UTC' }), fmt = (day) => how.format(new Date(day + 'T12:00:00Z')); // made once: a long log asks a hundred times
      const SHOW = 8;
      log.innerHTML = `<p class="clog-head"><span><b>git log</b> · ${rows.length} commit${rows.length === 1 ? '' : 's'}</span><span>first ${fmt(rows[rows.length - 1][0])} · latest ${fmt(rows[0][0])}</span></p><ol></ol>`;
      const ol = log.querySelector('ol');
      // how the repo grew: lines of text after each day's commits (stats.json → growth)
      const g = (d.growth || {})[REPO];
      if (g && g.length) {
        const fig = document.createElement('div');
        fig.className = 'clog-size';
        const last = g[g.length - 1][1];
        let svg = '';
        if (g.length >= 3) {
          const W = 600, H = 70, t0 = Date.parse(g[0][0]), t1 = Date.parse(g[g.length - 1][0]) || t0 + 1;
          const top = Math.max(...g.map((p) => p[1])) || 1;
          const x = (day) => ((Date.parse(day) - t0) / (t1 - t0 || 1)) * (W - 24), y = (n) => H - 2 - (n / top) * (H - 8);
          // a step line: the count holds until the next day with commits
          let path = `M0,${y(g[0][1]).toFixed(1)}`;
          for (let i = 1; i < g.length; i++) path += `H${x(g[i][0]).toFixed(1)}V${y(g[i][1]).toFixed(1)}`;
          path += `H${W}`; // and on to today
          svg = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Lines in the repo over time, from ${g[0][1].toLocaleString('en-GB')} to ${last.toLocaleString('en-GB')}"><path class="cs-area" d="${path}V${H}H0Z"/><path class="cs-line" d="${path}"/></svg>`;
        }
        fig.innerHTML = `<p class="clog-head"><span><b>size</b> · ${last.toLocaleString('en-GB')} lines now</span><span>${g.length >= 3 ? `from ${g[0][1].toLocaleString('en-GB')} on ${fmt(g[0][0])}` : 'lines added minus lines removed, over every commit'}</span></p>${svg}`;
        log.prepend(fig);
      }
      rows.forEach(([day, sha, msg], i) => {
        const li = document.createElement('li');
        if (i >= SHOW) li.hidden = true;
        const a = document.createElement('a');
        a.href = `https://github.com/${full}/commit/${sha}`; a.target = '_blank'; a.rel = 'noopener'; a.textContent = sha;
        const t = document.createElement('time'); t.dateTime = day; t.textContent = fmt(day);
        const m = document.createElement('span'); m.className = 'cl-msg'; m.textContent = msg || '…';
        li.append(a, t, m); ol.appendChild(li);
      });
      if (rows.length > SHOW) {
        const more = document.createElement('button');
        more.type = 'button'; more.className = 'demo-btn clog-more'; more.textContent = `show all ${rows.length}`;
        more.addEventListener('click', () => { const rest = [...ol.querySelectorAll('li[hidden]')]; rest.forEach((li) => { li.hidden = false; }); more.remove(); rest[0].querySelector('a').focus({ preventScroll: true }); });
        log.appendChild(more);
      }
      log.hidden = false;
    }).catch(() => {});
  }

  const nav = document.createElement('nav');
  nav.className = 'prev-next';
  nav.setAttribute('aria-label', 'More projects');
  nav.innerHTML = `
    <a class="pn-link pn-prev" href="/${prev.slug}/">
      <span class="pn-label">← Previous</span>
      <span class="pn-title">${prev.title}</span>
      <span class="pn-tag">${prev.tag}</span>
    </a>
    <a class="pn-link pn-next" href="/${next.slug}/">
      <span class="pn-label">Next →</span>
      <span class="pn-title">${next.title}</span>
      <span class="pn-tag">${next.tag}</span>
    </a>`;
  article.parentNode.insertBefore(nav, article.nextSibling);
  if (REPO) article.parentNode.insertBefore(log, nav);
})();
