const instances = new Map();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const SELECTOR = '[data-where-does-it-hurt]';

const systemIdFrom = (target) => {
  const el = target instanceof Element ? target.closest('[data-system]') : null;
  return el ? el.dataset.system : null;
};

const initSection = (section) => {
  if (instances.has(section)) return;

  const controller = new AbortController();
  const { signal } = controller;

  const reduced = motionQuery.matches;
  const svg = section.querySelector('.wdih__car');
  const hotspotLinks = [...section.querySelectorAll('.wdih__hotspot-link')];

  if (!reduced) {
    section.classList.add('wdih--anim');

    const drawEls = svg ? [...svg.querySelectorAll('.wdih__draw')] : [];
    drawEls.forEach((el, index) => {
      el.style.setProperty('--i', index);
      try {
        el.style.setProperty('--len', el.getTotalLength());
      } catch {
        el.style.setProperty('--len', 600);
      }
    });
    hotspotLinks.forEach((el, index) => {
      el.style.setProperty('--i', index);
    });
  }

  let revealed = reduced;
  let observer = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          section.dataset.inview = entry.isIntersecting ? 'true' : 'false';
          if (entry.isIntersecting && !revealed) {
            revealed = true;
            section.classList.add('is-in');
          }
        }
      },
      { threshold: 0.2 }
    );
    observer.observe(section);
  } else {
    section.dataset.inview = 'true';
    section.classList.add('is-in');
  }

  const clearIntro = () => section.classList.remove('wdih--anim');
  const introTimer = window.setTimeout(clearIntro, 2000);

  let activeId = null;
  const setActive = (id, on) => {
    section.querySelectorAll(`[data-system="${CSS.escape(id)}"]`).forEach((el) => {
      el.classList.toggle('is-active', on);
    });
  };
  const activate = (id) => {
    if (!id || id === activeId) return;
    if (activeId) setActive(activeId, false);
    activeId = id;
    setActive(id, true);
  };
  const deactivate = (id, relatedTarget) => {
    if (!id || id !== activeId) return;
    if (systemIdFrom(relatedTarget) === id) return;
    setActive(id, false);
    activeId = null;
  };

  section.addEventListener('pointerover', (event) => activate(systemIdFrom(event.target)), { signal });
  section.addEventListener('pointerout', (event) => deactivate(systemIdFrom(event.target), event.relatedTarget), {
    signal,
  });
  section.addEventListener('focusin', (event) => activate(systemIdFrom(event.target)), { signal });
  section.addEventListener('focusout', (event) => deactivate(systemIdFrom(event.target), event.relatedTarget), {
    signal,
  });

  instances.set(section, {
    destroy: () => {
      window.clearTimeout(introTimer);
      if (observer) observer.disconnect();
      controller.abort();
      instances.delete(section);
    },
  });
};

const initAll = (root = document) => {
  const found = root.matches?.(SELECTOR) ? [root] : [];
  root.querySelectorAll?.(SELECTOR).forEach((el) => found.push(el));
  found.forEach(initSection);
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (event.target) initAll(event.target);
});

document.addEventListener('shopify:section:unload', (event) => {
  if (!event.target) return;
  const targets = event.target.matches?.(SELECTOR) ? [event.target] : [];
  event.target.querySelectorAll?.(SELECTOR).forEach((el) => targets.push(el));
  targets.forEach((el) => {
    const inst = instances.get(el);
    if (inst) inst.destroy();
  });
});
