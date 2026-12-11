// Pause the brands marquee while it is off-screen.
const marquees = new Set();
let observer = null;

function update() {
  for (const el of marquees) {
    el.classList.toggle('is-paused', !el.dataset.visible);
  }
}

function watch(el) {
  if (!('IntersectionObserver' in window)) return;
  if (!observer) {
    observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        entry.target.dataset.visible = entry.isIntersecting ? 'true' : '';
      }
      update();
    });
  }
  el.dataset.visible = '';
  marquees.add(el);
  observer.observe(el);
  update();
}

function init(root = document) {
  root.querySelectorAll('[data-brands]').forEach((el) => {
    if (!el._brandsWatched) {
      el._brandsWatched = true;
      watch(el);
    }
  });
}

init();
document.addEventListener('shopify:section:load', (e) => {
  if (e.target) init(e.target);
});
document.addEventListener('shopify:section:unload', (e) => {
  e.target?.querySelectorAll('[data-brands]').forEach((el) => {
    el._brandsWatched = false;
    marquees.delete(el);
    observer?.unobserve(el);
  });
});
