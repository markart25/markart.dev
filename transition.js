// Page transitions now live in desk.js (window morphs via cross-document
// View Transitions, with a JS fallback). This file only makes sure a page
// restored from the back/forward cache is never left faded out.
(() => {
  if (window.__transitionsAttached) return;
  window.__transitionsAttached = true;
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) document.documentElement.style.opacity = '';
  });
})();
