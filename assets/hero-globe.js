const instances = new Map();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => motionQuery.matches;

const SVG_NS = 'http://www.w3.org/2000/svg';
const DOT_COUNT = 1150;
const COUNT_DURATION_MS = 1200;

const createSphereDots = () => {
  const dots = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const cosTilt = Math.cos(0.24);
  const sinTilt = Math.sin(0.24);

  for (let i = 0; i < DOT_COUNT; i += 1) {
    const y = 1 - (i / (DOT_COUNT - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = goldenAngle * i;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;

    const ry = y * cosTilt - z * sinTilt;
    const rz = y * sinTilt + z * cosTilt;
    if (rz < -0.08) continue;

    const depth = Math.max(0, (rz + 0.08) / 1.08);
    const seed = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    dots.push({
      x,
      y: ry,
      radius: 0.85 + depth * 1.15 + (seed > 0.88 ? 0.55 : 0),
      alpha: 0.16 + depth * 0.62,
      phase: seed * Math.PI * 2,
      speed: 0.8 + seed * 1.4,
    });
  }

  return dots;
};

const buildArcPath = (x1, y1, x2, y2) => {
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy) || 1;
  let nx = -dy / dist;
  let ny = dx / dist;
  if (ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  const arch = Math.min(12, Math.max(4, dist * 0.25));
  const cx = mx + nx * arch;
  const cy = my + ny * arch;
  return `M ${x1} ${y1} Q ${cx.toFixed(2)} ${cy.toFixed(2)} ${x2} ${y2}`;
};

const initHeroGlobe = (hero) => {
  if (!hero) return;
  const existing = instances.get(hero);
  if (existing) existing.destroy();

  const controller = new AbortController();
  const { signal } = controller;

  const globeEl = hero.querySelector('[data-globe-stage]');
  const canvas = hero.querySelector('[data-globe-canvas]');
  const routesSvg = hero.querySelector('[data-globe-routes]');
  const cityEls = Array.from(hero.querySelectorAll('[data-globe-city]'));
  const statEls = Array.from(hero.querySelectorAll('[data-count-target]'));

  const dots = canvas ? createSphereDots() : [];
  let ctx = canvas ? canvas.getContext('2d') : null;
  let globeWidth = 0;
  let globeHeight = 0;
  let dotColor = getComputedStyle(hero).getPropertyValue('--color-globe-dot').trim();
  let routeEntries = [];
  let animRafId = null;
  let countRafId = null;
  let hasCounted = false;
  let isInView = false;
  let startTime = 0;

  const readDotColor = () => {
    dotColor = getComputedStyle(hero).getPropertyValue('--color-globe-dot').trim();
  };

  const drawGlobe = (timeSec, animateTwinkle) => {
    if (!ctx || !canvas || globeWidth <= 0 || globeHeight <= 0) return;
    ctx.clearRect(0, 0, globeWidth, globeHeight);
    const cx = globeWidth / 2;
    const cy = globeHeight / 2;
    const radius = Math.min(cx, cy) * 0.96;
    ctx.fillStyle = dotColor;

    for (let i = 0; i < dots.length; i += 1) {
      const dot = dots[i];
      const twinkle = animateTwinkle ? 0.85 + 0.15 * Math.sin(timeSec * dot.speed + dot.phase) : 1;
      ctx.globalAlpha = dot.alpha * twinkle;
      ctx.beginPath();
      ctx.arc(cx + dot.x * radius, cy - dot.y * radius, dot.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const sizeAndDrawCanvas = () => {
    if (!canvas || !globeEl) return;
    const rect = globeEl.getBoundingClientRect();
    globeWidth = rect.width;
    globeHeight = rect.height;
    if (globeWidth <= 0 || globeHeight <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(globeWidth * dpr);
    canvas.height = Math.round(globeHeight * dpr);
    ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGlobe(0, false);
    }
  };

  const buildRoutes = () => {
    if (!routesSvg) return;
    routesSvg.replaceChildren();
    routeEntries = [];
    if (cityEls.length < 2) return;

    const showDots = !prefersReducedMotion();

    for (let i = 0; i < cityEls.length - 1; i += 1) {
      const a = cityEls[i];
      const b = cityEls[i + 1];
      const x1 = Number(a.dataset.x);
      const y1 = Number(a.dataset.y);
      const x2 = Number(b.dataset.x);
      const y2 = Number(b.dataset.y);
      if ([x1, y1, x2, y2].some((v) => Number.isNaN(v))) continue;

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', buildArcPath(x1, y1, x2, y2));
      path.setAttribute('class', 'hero-globe__route-path');
      routesSvg.appendChild(path);

      if (showDots) {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', '0');
        dot.setAttribute('cy', '0');
        dot.setAttribute('r', '0.65');
        dot.setAttribute('class', 'hero-globe__route-dot');
        routesSvg.appendChild(dot);

        const length = path.getTotalLength();
        routeEntries.push({
          path,
          dot,
          length,
          duration: 3.2 + (i % 3) * 0.55,
          offset: i / Math.max(1, cityEls.length - 1),
        });
      }
    }
  };

  const stopAnimLoop = () => {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
  };

  const stepAnim = (now) => {
    if (!isInView || document.hidden || prefersReducedMotion()) {
      animRafId = null;
      return;
    }
    if (!startTime) startTime = now;
    const elapsedSec = (now - startTime) / 1000;

    drawGlobe(elapsedSec, true);

    for (let i = 0; i < routeEntries.length; i += 1) {
      const entry = routeEntries[i];
      const progress = (elapsedSec / entry.duration + entry.offset) % 1;
      const pt = entry.path.getPointAtLength(progress * entry.length);
      entry.dot.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
    }

    animRafId = requestAnimationFrame(stepAnim);
  };

  const startAnimLoop = () => {
    if (animRafId !== null || !isInView || document.hidden || prefersReducedMotion()) return;
    if (!canvas && routeEntries.length === 0) return;
    startTime = 0;
    animRafId = requestAnimationFrame(stepAnim);
  };

  const setFinalStats = () => {
    for (const el of statEls) {
      const target = Number(el.dataset.countTarget);
      if (!Number.isNaN(target)) {
        el.textContent = target.toLocaleString();
      }
    }
  };

  const startCountUp = () => {
    if (hasCounted || statEls.length === 0) return;
    hasCounted = true;
    if (prefersReducedMotion()) {
      setFinalStats();
      return;
    }

    const targets = statEls.map((el) => ({
      el,
      value: Math.max(0, Number(el.dataset.countTarget) || 0),
    }));

    const begin = performance.now();
    const tickCount = (now) => {
      const t = Math.min(1, (now - begin) / COUNT_DURATION_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      for (let i = 0; i < targets.length; i += 1) {
        const { el, value } = targets[i];
        el.textContent = Math.round(value * eased).toLocaleString();
      }
      if (t < 1 && !prefersReducedMotion()) {
        countRafId = requestAnimationFrame(tickCount);
      } else {
        countRafId = null;
        setFinalStats();
      }
    };
    countRafId = requestAnimationFrame(tickCount);
  };

  sizeAndDrawCanvas();
  buildRoutes();
  if (prefersReducedMotion()) setFinalStats();

  let resizeObserver = null;
  if ('ResizeObserver' in window && globeEl) {
    resizeObserver = new ResizeObserver(() => {
      sizeAndDrawCanvas();
    });
    resizeObserver.observe(globeEl);
  }

  let themeObserver = null;
  if ('MutationObserver' in window) {
    themeObserver = new MutationObserver(() => {
      readDotColor();
      drawGlobe(0, !prefersReducedMotion() && isInView);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }

  let intersectionObserver = null;
  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isInView = entry.isIntersecting;
          if (isInView) {
            startCountUp();
            startAnimLoop();
          } else {
            stopAnimLoop();
          }
        }
      },
      { threshold: 0.1 }
    );
    intersectionObserver.observe(hero);
  } else {
    isInView = true;
    startCountUp();
    startAnimLoop();
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) {
        stopAnimLoop();
      } else {
        startAnimLoop();
      }
    },
    { signal }
  );

  motionQuery.addEventListener(
    'change',
    () => {
      buildRoutes();
      if (prefersReducedMotion()) {
        stopAnimLoop();
        if (countRafId !== null) {
          cancelAnimationFrame(countRafId);
          countRafId = null;
        }
        setFinalStats();
        drawGlobe(0, false);
      } else {
        startAnimLoop();
      }
    },
    { signal }
  );

  instances.set(hero, {
    destroy: () => {
      stopAnimLoop();
      if (countRafId !== null) cancelAnimationFrame(countRafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (themeObserver) themeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      controller.abort();
      instances.delete(hero);
    },
  });
};

const initAll = (root = document) => {
  root.querySelectorAll('[data-hero-globe]').forEach(initHeroGlobe);
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (event.target) initAll(event.target);
});

document.addEventListener('shopify:section:unload', (event) => {
  if (!event.target) return;
  event.target.querySelectorAll('[data-hero-globe]').forEach((hero) => {
    const inst = instances.get(hero);
    if (inst) inst.destroy();
  });
});
