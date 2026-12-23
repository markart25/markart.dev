// reading.js — "n min read", after the tags under a page's title.
// Estimates ~220 wpm from the article body text.
(() => {
  const meta = document.querySelector('article .meta');
  const article = document.querySelector('article');
  if (!meta || !article) return;

  // Clone first so stripping <script>/<style> doesn't remove them from the page.
  // textContent includes CSS/JS token streams, which inflate the word count
  // by hundreds if a page keeps its <style> block inside <article>.
  const clone = article.cloneNode(true);
  clone.querySelectorAll('script, style').forEach((el) => el.remove());
  const text = (clone.textContent || '').trim();
  const words = text.split(/\s+/).filter(Boolean).length;
  if (words < 40) return;

  const minutes = Math.max(1, Math.round(words / 220));
  const sep = document.createTextNode(' · ');
  const span = document.createElement('span');
  span.textContent = `${minutes}\u00a0min\u00a0read`;
  const by = document.createElement('span'); // whose page it is: on a phone the bar has no room for the name (style.css)
  by.className = 'by';
  by.innerHTML = '\u00a0· <a href="/#about">by\u00a0Mark</a>';
  meta.append(sep, span, by);
  for (const t of meta.childNodes) if (t.nodeType === 3) t.data = t.data.replaceAll(' ·', '\u00a0·').replaceAll('-', '-\u2060'); // a line breaks after a dot, never before one or in "self-hosted"
})();
