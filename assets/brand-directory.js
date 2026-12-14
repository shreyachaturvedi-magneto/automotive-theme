/* Shop by Brand directory: quick filter, category chips and A-Z jumps.
   Sections opt in with data-brand-search / data-brand-chip / data-brand-letter
   and the grid with data-brand-directory. Listeners live on the elements
   themselves, so nothing leaks when a section is unloaded in the editor. */
(() => {
  if (window.__brandDirectoryInit) return;
  window.__brandDirectoryInit = true;

  const norm = (value) => (value || '').toLowerCase().trim();
  const state = { query: '', category: 'all' };

  function applyFilters() {
    document.querySelectorAll('[data-brand-directory]').forEach((dir) => {
      const cards = dir.querySelectorAll('[data-brand-card]');
      let visible = 0;

      cards.forEach((card) => {
        const item = card.closest('.brand-directory__item') || card;
        const name = norm(card.dataset.name);
        const category = norm(card.dataset.category);
        const show =
          (!state.query || name.includes(state.query)) &&
          (state.category === 'all' || category === state.category);
        item.hidden = !show;
        if (show) visible += 1;
      });

      const empty = dir.querySelector('[data-brand-empty]');
      if (empty) empty.hidden = visible > 0;
    });
  }

  document.querySelectorAll('[data-brand-search]').forEach((input) => {
    input.addEventListener('input', () => {
      state.query = norm(input.value);
      applyFilters();
    });
  });

  document.querySelectorAll('[data-brand-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const group = chip.closest('[data-brand-filters]');
      if (group) {
        group.querySelectorAll('[data-brand-chip]').forEach((other) => other.classList.remove('is-active'));
      }
      chip.classList.add('is-active');
      state.category = norm(chip.dataset.category) || 'all';
      applyFilters();
    });
  });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.querySelectorAll('[data-brand-letter]').forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const letter = norm(link.dataset.brandLetter);
      const dir = document.querySelector('[data-brand-directory]');
      if (!dir) return;

      const card = [...dir.querySelectorAll('[data-brand-card]')].find((candidate) => {
        const item = candidate.closest('.brand-directory__item');
        const hidden = item ? item.hidden : false;
        return !hidden && norm(candidate.dataset.name).startsWith(letter);
      });

      if (!card) return;
      link.classList.add('is-active');
      card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
    });
  });
})();
