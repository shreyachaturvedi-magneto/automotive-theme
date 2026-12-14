import { setVehicle } from './vehicle-store.js';

const instances = new Map();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const hoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');

const setOptions = (select, values) => {
  const placeholder = select.options[0];
  select.replaceChildren();
  if (placeholder) select.appendChild(placeholder);
  for (const val of values) {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = val;
    select.appendChild(opt);
  }
  select.selectedIndex = 0;
};

const initHero = (hero) => {
  if (!hero) return;
  const prev = instances.get(hero);
  if (prev) prev.destroy();

  const controller = new AbortController();
  const { signal } = controller;

  const dataEl = hero.querySelector('[data-vehicle-data]');
  const form = hero.querySelector('[data-vehicle-form]');
  const yearEl = hero.querySelector('[data-vehicle-year]');
  const makeEl = hero.querySelector('[data-vehicle-make]');
  const modelEl = hero.querySelector('[data-vehicle-model]');
  const queryEl = hero.querySelector('[data-vehicle-query]');
  const glowEl = hero.querySelector('[data-hero-cursor-glow]');

  let vehicleMap = {};
  if (dataEl) {
    try {
      vehicleMap = JSON.parse(dataEl.textContent || '{}');
    } catch {
      vehicleMap = {};
    }
  }

  if (yearEl && makeEl && modelEl) {
    const years = Object.keys(vehicleMap).sort((a, b) => Number(b) - Number(a));
    setOptions(yearEl, years);
    makeEl.disabled = true;
    modelEl.disabled = true;

    yearEl.addEventListener(
      'change',
      () => {
        const makes = yearEl.value && vehicleMap[yearEl.value] ? Object.keys(vehicleMap[yearEl.value]).sort() : [];
        setOptions(makeEl, makes);
        setOptions(modelEl, []);
        makeEl.disabled = makes.length === 0;
        modelEl.disabled = true;
      },
      { signal }
    );

    makeEl.addEventListener(
      'change',
      () => {
        const models =
          yearEl.value && makeEl.value && vehicleMap[yearEl.value]?.[makeEl.value]
            ? vehicleMap[yearEl.value][makeEl.value]
            : [];
        setOptions(modelEl, models);
        modelEl.disabled = models.length === 0;
      },
      { signal }
    );
  }

  if (form && queryEl && yearEl && makeEl && modelEl) {
    form.addEventListener(
      'submit',
      (event) => {
        const parts = [yearEl.value, makeEl.value, modelEl.value].filter(Boolean);
        if (parts.length < 3) {
          event.preventDefault();
          return;
        }
        queryEl.value = parts.join(' ');
        setVehicle({
          year: yearEl.value,
          make: makeEl.value,
          model: modelEl.value,
        });
      },
      { signal }
    );
  }

  let inView = true;
  let rafId = null;
  let cx = 0;
  let cy = 0;
  let tx = 0;
  let ty = 0;
  let hasMoved = false;

  const stopGlowLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const glowAllowed = () =>
    Boolean(glowEl) && inView && !motionQuery.matches && hoverQuery.matches;

  const tickGlow = () => {
    rafId = null;
    if (!glowAllowed()) return;
    cx += (tx - cx) * 0.16;
    cy += (ty - cy) * 0.16;
    glowEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
    if (Math.abs(tx - cx) > 0.5 || Math.abs(ty - cy) > 0.5) {
      rafId = requestAnimationFrame(tickGlow);
    }
  };

  if (glowEl) {
    hero.addEventListener(
      'pointermove',
      (event) => {
        if (!glowAllowed()) return;
        const rect = hero.getBoundingClientRect();
        tx = event.clientX - rect.left - glowEl.offsetWidth / 2;
        ty = event.clientY - rect.top - glowEl.offsetHeight / 2;
        if (!hasMoved) {
          hasMoved = true;
          cx = tx;
          cy = ty;
          glowEl.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
        }
        glowEl.dataset.active = 'true';
        if (rafId === null) rafId = requestAnimationFrame(tickGlow);
      },
      { signal, passive: true }
    );

    hero.addEventListener(
      'pointerleave',
      () => {
        hasMoved = false;
        glowEl.dataset.active = 'false';
        stopGlowLoop();
      },
      { signal }
    );
  }

  let observer = null;
  if ('IntersectionObserver' in window) {
    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          inView = entry.isIntersecting;
          hero.dataset.inView = inView ? 'true' : 'false';
          if (!inView) {
            hasMoved = false;
            stopGlowLoop();
            if (glowEl) glowEl.dataset.active = 'false';
          }
        }
      },
      { threshold: 0 }
    );
    observer.observe(hero);
  }

  motionQuery.addEventListener(
    'change',
    () => {
      if (motionQuery.matches) {
        stopGlowLoop();
        if (glowEl) glowEl.dataset.active = 'false';
      }
    },
    { signal }
  );

  instances.set(hero, {
    destroy: () => {
      stopGlowLoop();
      if (observer) observer.disconnect();
      controller.abort();
      instances.delete(hero);
    },
  });
};

const initAll = (root = document) => {
  root.querySelectorAll('[data-hero-vehicle-finder]').forEach(initHero);
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (event.target) initAll(event.target);
});

document.addEventListener('shopify:section:unload', (event) => {
  if (!event.target) return;
  event.target.querySelectorAll('[data-hero-vehicle-finder]').forEach((hero) => {
    const inst = instances.get(hero);
    if (inst) inst.destroy();
  });
});
