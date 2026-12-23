// research-nav.js — links to the previous and next research page at the end of
// each, as prev-next.js does for the projects.
(() => {
  const ORDER = [
    { slug: 'shannon-entropy',     title: 'How compressible is English?', tag: 'Information theory' },
    { slug: 'nbody',               title: 'n-body simulation',            tag: 'Physics · Rust' },
    { slug: 'anti-fingerprinting', title: 'Anti-fingerprinting browser',  tag: 'Browser privacy' },
    { slug: 'tiny-lm',             title: 'What do tiny language models actually learn?', tag: 'Interpretability' },
    { slug: 'scaling-laws',        title: 'Scaling laws on a laptop',     tag: 'AI · Compression' },
    { slug: 'p-vs-np',             title: 'P vs NP through SAT solvers',  tag: 'Complexity' },
  ];

  const slug = location.pathname.split('/')[2];
  const at = ORDER.findIndex((p) => p.slug === slug);
  if (at < 0) return; // a new page that isn't in the list yet
  const link = (p, side, label) => `
    <a class="pn-link pn-${side}" href="/research/${p.slug}/">
      <span class="pn-label">${label}</span>
      <span class="pn-title">${p.title}</span>
      <span class="pn-tag">${p.tag}</span>
    </a>`;
  const nav = document.createElement('nav');
  nav.className = 'prev-next';
  nav.setAttribute('aria-label', 'More research');
  nav.innerHTML = link(ORDER.at(at - 1), 'prev', '← Previous') + link(ORDER[(at + 1) % ORDER.length], 'next', 'Next →');
  document.querySelector('article').after(nav);
})();
