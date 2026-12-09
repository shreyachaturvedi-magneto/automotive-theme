// Light/dark toggle. The initial mode is set by snippets/theme-mode-script.liquid before paint.
const KEY = 'theme-mode';
const root = document.documentElement;

const sync = () => {
  const dark = root.getAttribute('data-theme') === 'dark';
  document.querySelectorAll('[data-theme-toggle]').forEach((b) => b.setAttribute('aria-pressed', String(dark)));
};

document.addEventListener('click', (event) => {
  if (!event.target.closest('[data-theme-toggle]')) return;
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem(KEY, next); } catch (e) { /* storage blocked: choice lasts this visit */ }
  sync();
});

// Follow device changes only while the visitor has not chosen a mode.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch (err) {}
  if (!saved) { root.setAttribute('data-theme', e.matches ? 'dark' : 'light'); sync(); }
});

sync();
