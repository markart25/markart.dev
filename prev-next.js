// prev-next.js — the end of every project and write-up: links to the one before it
// and the one after, in the order of the home page (the lists in desk.js). A project
// also gets how big its repo has been and its commit log, both from /stats.json, if
// its <article> names the repo: data-repo="mste".
(() => {
  const { PROJECTS, RESEARCH } = Desk.SITE;
  const path = location.pathname.replace('index.html', ''), research = path.startsWith('/research/'), list = research ? RESEARCH : PROJECTS;
  const at = list.findIndex(([href]) => href === path);
  if (at < 0) return; // a new page that isn't in the list yet
  const link = ([href, title, desc], side, label) => `
    <a class="pn-link pn-${side}" href="${href}">
      <span class="pn-label">${label}</span>
      <span class="pn-title">${title}</span>
      <span class="pn-tag">${desc}</span>
    </a>`;
  const nav = document.createElement('nav');
  nav.className = 'prev-next';
  nav.setAttribute('aria-label', research ? 'More research' : 'More projects');
  nav.innerHTML = link(list.at(at - 1), 'prev', '← Previous') + link(list[(at + 1) % list.length], 'next', 'Next →');
  const article = document.querySelector('article'), { repo } = article.dataset;
  article.after(nav);

  if (!repo) return;
  Desk.stats().then((d) => {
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
      const [first, from] = days[0], [last, now] = days.at(-1);
      if (days.length < 3) return `<div class="clog-size">${head(`<b>size</b> · ${num(now)} lines now`, 'lines added minus lines removed, over every commit')}</div>`;
      const W = 600, H = 70, top = Math.max(1, ...days.map(([, n]) => n));
      const x = (day) => (((Date.parse(day) - Date.parse(first)) / (Date.parse(last) - Date.parse(first))) * (W - 24)).toFixed(1);
      const y = (n) => (H - 2 - (n / top) * (H - 8)).toFixed(1);
      // a step line: the count holds until the next day with commits, and the last one on to today
      const path = `M0,${y(from)}${days.slice(1).map(([day, n]) => `H${x(day)}V${y(n)}`).join('')}H${W}`;
      // a step is as wide as the time its number held. Each number stands at its own end of the chart
      const steps = days.map(([day, n], i) => `<rect data-day="${day}" data-say="${num(n)} on ${date(day)}" x="${x(day)}" width="${((days[i + 1] ? x(days[i + 1][0]) : W) - x(day)).toFixed(1)}" height="${H}"/>`).join('');
      return `<div class="clog-size">${head(`<b>size</b> · ${num(from)} on ${date(first)}`, `${num(now)} lines now`)}<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Lines in the repo over time, from ${num(from)} to ${num(now)}"><path class="cs-area" d="${path}V${H}H0Z"/><path class="cs-line" d="${path}"/>${steps}</svg></div>`;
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

    // point at a step, or at a commit in the list: how many lines there were from that day on
    const chart = log.querySelector('svg');
    if (!chart) return;
    const said = log.querySelector('.clog-head').lastChild, now = said.textContent;
    let lit = null;
    const show = (step) => { lit?.classList.remove('on'); lit = step; lit?.classList.add('on'); said.textContent = lit?.dataset.say || now; };
    const stepOf = ({ target: t }) => t.closest('rect') || chart.querySelector(`[data-day="${t.closest('li')?.querySelector('time').dateTime}"]`);
    for (const ev of ['pointerover', 'focusin']) log.addEventListener(ev, (e) => show(stepOf(e)));
    log.addEventListener('focusout', () => show(null));
    log.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') show(null); }); // what a tap showed stays
  });
})();
