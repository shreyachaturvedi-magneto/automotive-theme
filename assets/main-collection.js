function initCollectionPage(root) {
  if (root.dataset.collectionInit) return;
  root.dataset.collectionInit = '1';

  const dialog = root.querySelector('[data-filter-dialog]');
  if (!dialog) return;

  const openBtn = root.querySelector('[data-filter-open]');
  const closeBtn = root.querySelector('[data-filter-close]');

  const open = () => {
    if (typeof dialog.showModal === 'function' && !dialog.open) dialog.showModal();
  };
  const close = () => {
    if (dialog.open) dialog.close();
  };

  openBtn?.addEventListener('click', open);
  closeBtn?.addEventListener('click', close);
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) close();
  });
}

document
  .querySelectorAll('[data-collection-page]')
  .forEach(initCollectionPage);

document.addEventListener('shopify:section:load', (event) => {
  event.target
    ?.querySelectorAll?.('[data-collection-page]')
    .forEach(initCollectionPage);
});
