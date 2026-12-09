// Set the dynamic year in the footer (used on project pages)
(() => {
  const el = document.getElementById('footer-year');
  if (el) el.textContent = new Date().getFullYear();
})();
