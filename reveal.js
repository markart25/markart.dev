// Fade sections in as they scroll into view
(() => {
  const targets = document.querySelectorAll('.content > section, main > section, article > h2, article > h2 ~ *');
  if (!targets.length || !('IntersectionObserver' in window)) return;

  targets.forEach(el => el.classList.add('reveal'));

  const io = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  targets.forEach(el => io.observe(el));
})();
