// Previous/next navigation for research pages. Same pattern as prev-next.js
// but cycles only through research projects.
(() => {
  const ORDER = [
    { slug: 'shannon-entropy',     title: 'How compressible is English?', tag: 'Information theory' },
    { slug: 'nbody',               title: 'n-body simulation',            tag: 'Physics · Rust' },
    { slug: 'anti-fingerprinting', title: 'Anti-fingerprinting browser',  tag: 'Browser privacy' },
    { slug: 'tiny-lm',             title: 'What do tiny language models actually learn?', tag: 'Interpretability' },
    { slug: 'scaling-laws',        title: 'Scaling laws on a laptop',     tag: 'AI · Compression' },
    { slug: 'p-vs-np',             title: 'P vs NP through SAT solvers',  tag: 'Complexity' },
  ];

  const parts = location.pathname.replace(/\/+$/, '').split('/');
  const slug = parts.pop();
  if (parts[parts.length - 1] !== 'research') return;

  const idx = ORDER.findIndex(p => p.slug === slug);
  if (idx === -1) return;

  const prev = ORDER[(idx - 1 + ORDER.length) % ORDER.length];
  const next = ORDER[(idx + 1) % ORDER.length];

  const article = document.querySelector('article');
  if (!article) return;

  const nav = document.createElement('nav');
  nav.className = 'prev-next';
  nav.setAttribute('aria-label', 'More research');
  nav.innerHTML = `
    <a class="pn-link pn-prev" href="/research/${prev.slug}/">
      <span class="pn-label">← Previous</span>
      <span class="pn-title">${prev.title}</span>
      <span class="pn-tag">${prev.tag}</span>
    </a>
    <a class="pn-link pn-next" href="/research/${next.slug}/">
      <span class="pn-label">Next →</span>
      <span class="pn-title">${next.title}</span>
      <span class="pn-tag">${next.tag}</span>
    </a>`;
  article.parentNode.insertBefore(nav, article.nextSibling);
})();
