// Smooth page transitions.
// Modern browsers (Chrome 126+, Safari 18+) get native cross-document
// View Transitions via the @view-transition CSS rule.
// Older browsers get a simple JS fade fallback.

(() => {
  // Guard against double-attach on bfcache restore
  if (window.__transitionsAttached) return;
  window.__transitionsAttached = true;

  // Restore visibility if page is served from bfcache
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) document.documentElement.style.opacity = '';
  });

  // If the browser supports native cross-document view transitions, do nothing.
  if ('startViewTransition' in document) return;

  // Fallback: intercept internal link clicks, fade out, then navigate.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) return;

    const href = a.getAttribute('href');
    if (!href) return;
    if (href.startsWith('#')) return;                // in-page anchor
    if (a.target === '_blank') return;
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (e.button !== 0) return;                      // ignore middle/right click

    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return;      // external
    if (url.pathname === location.pathname) return;  // same page, hash change

    e.preventDefault();
    document.documentElement.style.transition = 'opacity 0.18s ease-out';
    document.documentElement.style.opacity = '0';
    setTimeout(() => { location.href = a.href; }, 180);
  });
})();
