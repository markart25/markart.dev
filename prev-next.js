// Inject a previous/next project navigation block at the bottom of each
// project page. The ordering matches the home-page projects list.
(() => {
  const ORDER = [
    { slug: 'mste',             title: 'mste',             tag: 'Terminal editor' },
    { slug: 'vibe',             title: 'vibe',             tag: 'Sleep lock TUI' },
    { slug: 'markdots',         title: 'markdots',         tag: 'Dotfiles' },
    { slug: 'dice-bot',         title: 'dice-bot',         tag: 'Discord bot' },
    { slug: 'homeserver',       title: 'home server',      tag: 'Home lab' },
    { slug: 'blackjack-rust',   title: 'blackjack-rust',   tag: 'Rust game' },
    { slug: 'glare',            title: 'glare',            tag: 'ASCII eye · Rust' },
    { slug: 'facial-sentiment', title: 'facial sentiment', tag: 'CNN · webcam' },
    { slug: 'handheld-gps',     title: 'handheld GPS',     tag: 'ESP32 · hardware' },
    { slug: 'markart-dev',      title: 'markart.dev',      tag: 'This site' },
    { slug: 'markfolio',        title: 'markfolio',        tag: 'Earlier portfolio' },
    { slug: 'tennis',           title: 'tennis',           tag: 'OSS contribution' },
    { slug: 'unixporn-dots',    title: 'unixporn-dots',    tag: 'OSS contribution' },
  ];

  const path = location.pathname.replace(/\/+$/, '').split('/').pop();
  const idx = ORDER.findIndex(p => p.slug === path);
  if (idx === -1) return;

  const prev = ORDER[(idx - 1 + ORDER.length) % ORDER.length];
  const next = ORDER[(idx + 1) % ORDER.length];

  const article = document.querySelector('article');
  if (!article) return;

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
})();
