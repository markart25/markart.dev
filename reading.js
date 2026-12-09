// Append reading time to the .meta pill on article pages.
// Estimates ~220 wpm from the article body text.
(() => {
  const meta = document.querySelector('article .meta');
  const article = document.querySelector('article');
  if (!meta || !article) return;

  const text = (article.textContent || '').trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 40) return;

  const minutes = Math.max(1, Math.round(words / 220));
  const sep = document.createTextNode(' · ');
  const span = document.createElement('span');
  span.textContent = `${minutes} min read`;
  meta.append(sep, span);
})();
