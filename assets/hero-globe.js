const instances = new Map();
const landCache = new Map();
const placesCache = new Map();

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
const prefersReducedMotion = () => motionQuery.matches;

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEG = Math.PI / 180;
const DOT_COUNT = 2200;
const COUNT_MS = 1200;
const ROTATE_DEG_PER_SEC = 4;

const normalizeName = (s) =>
  (s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const fetchJsonCached = (cache, url) => {
  if (!url) return Promise.resolve(null);
  if (!cache.has(url)) {
    cache.set(
      url,
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    );
  }
  return cache.get(url);
};

const decodeLandMask = (json) => {
  if (!json || !json.data) return null;
  const bin = atob(json.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return { width: json.width || 360, height: json.height || 180, bytes };
};

const isLandCell = (mask, latDeg, lonDeg) => {
  const row = Math.min(mask.height - 1, Math.max(0, Math.floor(89.5 - latDeg + 0.5)));
  const col = ((Math.floor(lonDeg + 180) % mask.width) + mask.width) % mask.width;
  const idx = row * mask.width + col;
  return (mask.bytes[idx >> 3] & (1 << (7 - (idx & 7)))) !== 0;
};

const buildLandDots = (mask) => {
  if (!mask) return [];
  const dots = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < DOT_COUNT; i += 1) {
    const y = 1 - (i / (DOT_COUNT - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * i;
    const x = Math.cos(theta) * r;
    const z = Math.sin(theta) * r;
    const latDeg = Math.asin(y) / DEG;
    const lonDeg = Math.atan2(z, x) / DEG;
    if (!isLandCell(mask, latDeg, lonDeg)) continue;
    const latRad = latDeg * DEG;
    dots.push({
      latRad,
      lonRad: lonDeg * DEG,
      sinLat: Math.sin(latRad),
      cosLat: Math.cos(latRad),
    });
  }
  return dots;
};

const buildPlaceMap = (json) => {
  const map = new Map();
  if (!json || !Array.isArray(json.places)) return map;
  for (const entry of json.places) {
    const [name, lat, lon, , aliases] = entry;
    const coords = { lat, lon };
    map.set(normalizeName(name), coords);
    if (Array.isArray(aliases)) {
      for (const alias of aliases) map.set(normalizeName(alias), coords);
    }
  }
  return map;
};

const projectPoint = (latRad, lonRad, lat0Rad, lon0Rad) => {
  const dLon = lonRad - lon0Rad;
  const sinLat = Math.sin(latRad);
  const cosLat = Math.cos(latRad);
  const sinLat0 = Math.sin(lat0Rad);
  const cosLat0 = Math.cos(lat0Rad);
  const x = cosLat * Math.sin(dLon);
  const y = cosLat0 * sinLat - sinLat0 * cosLat * Math.cos(dLon);
  const z = sinLat0 * sinLat + cosLat0 * cosLat * Math.cos(dLon);
  return { x, y, z };
};

const toVec3 = (latRad, lonRad) => {
  const cosLat = Math.cos(latRad);
  return [cosLat * Math.cos(lonRad), cosLat * Math.sin(lonRad), Math.sin(latRad)];
};

const buildGreatCirclePath = (a, b, lat0Rad, lon0Rad) => {
  const va = toVec3(a.latRad, a.lonRad);
  const vb = toVec3(b.latRad, b.lonRad);
  const dot = Math.max(-1, Math.min(1, va[0] * vb[0] + va[1] * vb[1] + va[2] * vb[2]));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);
  const steps = 24;
  let d = '';

  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    let vx;
    let vy;
    let vz;
    if (sinOmega < 1e-4) {
      vx = va[0] + (vb[0] - va[0]) * t;
      vy = va[1] + (vb[1] - va[1]) * t;
      vz = va[2] + (vb[2] - va[2]) * t;
    } else {
      const s0 = Math.sin((1 - t) * omega) / sinOmega;
      const s1 = Math.sin(t * omega) / sinOmega;
      vx = s0 * va[0] + s1 * vb[0];
      vy = s0 * va[1] + s1 * vb[1];
      vz = s0 * va[2] + s1 * vb[2];
    }
    const lat = Math.atan2(vz, Math.hypot(vx, vy));
    const lon = Math.atan2(vy, vx);
    const p = projectPoint(lat, lon, lat0Rad, lon0Rad);
    const sx = (50 + p.x * 48).toFixed(2);
    const sy = (50 - p.y * 48).toFixed(2);
    d += `${i === 0 ? 'M' : 'L'} ${sx} ${sy} `;
  }
  return d.trim();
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

  const landUrl = hero.dataset.globeLandUrl;
  const placesUrl = hero.dataset.geoPlacesUrl;
  const baseLon = Number(hero.dataset.centerLon) || 60;
  const baseLat = Number(hero.dataset.centerLat) || 20;
  const rotateMode = hero.dataset.rotation === 'slow';
  const notFoundLabel = hero.dataset.notFoundLabel || 'Place not found';

  let centerLon = baseLon;
  let landDots = [];
  let cities = [];
  let routeEntries = [];
  let ctx = canvas ? canvas.getContext('2d') : null;
  let globeW = 0;
  let globeH = 0;
  let dotColor = getComputedStyle(hero).getPropertyValue('--color-globe-dot').trim();
  let dataLoaded = false;
  let dataLoading = false;
  let isInView = false;
  let hasCounted = false;
  let animRafId = null;
  let countRafId = null;
  let lastFrameTime = 0;
  let routeStartTime = 0;

  const readDotColor = () => {
    dotColor = getComputedStyle(hero).getPropertyValue('--color-globe-dot').trim();
  };

  const drawGlobe = () => {
    if (!ctx || !canvas || globeW <= 0 || globeH <= 0) return;
    ctx.clearRect(0, 0, globeW, globeH);
    if (landDots.length === 0) return;

    const cx = globeW / 2;
    const cy = globeH / 2;
    const radius = Math.min(cx, cy) * 0.96;
    const lat0Rad = baseLat * DEG;
    const lon0Rad = centerLon * DEG;
    const sinLat0 = Math.sin(lat0Rad);
    const cosLat0 = Math.cos(lat0Rad);

    ctx.fillStyle = dotColor;

    for (let i = 0; i < landDots.length; i += 1) {
      const d = landDots[i];
      const dLon = d.lonRad - lon0Rad;
      const cosDLon = Math.cos(dLon);
      const z = sinLat0 * d.sinLat + cosLat0 * d.cosLat * cosDLon;
      if (z <= 0) continue;

      const x = d.cosLat * Math.sin(dLon);
      const y = cosLat0 * d.sinLat - sinLat0 * d.cosLat * cosDLon;
      ctx.globalAlpha = 0.25 + z * 0.6;
      ctx.beginPath();
      ctx.arc(cx + x * radius, cy - y * radius, 0.9 + z * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const sizeAndDrawCanvas = () => {
    if (!canvas || !globeEl) return;
    const rect = globeEl.getBoundingClientRect();
    globeW = rect.width;
    globeH = rect.height;
    if (globeW <= 0 || globeH <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(globeW * dpr);
    canvas.height = Math.round(globeH * dpr);
    ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawGlobe();
    }
  };

  const updatePinsAndRoutes = () => {
    const lat0Rad = baseLat * DEG;
    const lon0Rad = centerLon * DEG;
    const visibleCities = [];

    for (const c of cities) {
      if (!c.resolved) {
        if (window.Shopify && window.Shopify.designMode) {
          c.el.classList.add('hero-globe__pin--warning');
          c.el.style.left = '50%';
          c.el.style.top = '50%';
          c.el.style.opacity = '1';
          c.el.hidden = false;
          const tag = c.el.querySelector('.hero-globe__pin-tag');
          if (tag) tag.textContent = `${c.label || c.place || 'City'}: ${notFoundLabel}`;
        } else {
          c.el.hidden = true;
        }
        continue;
      }

      const p = projectPoint(c.latRad, c.lonRad, lat0Rad, lon0Rad);
      if (p.z <= 0) {
        c.el.hidden = true;
        continue;
      }

      c.el.hidden = false;
      c.el.style.left = `${(50 + p.x * 48).toFixed(2)}%`;
      c.el.style.top = `${(50 - p.y * 48).toFixed(2)}%`;
      c.el.style.opacity = String(Math.min(1, p.z / 0.25));
      visibleCities.push(c);
    }

    if (!routesSvg) return;
    routesSvg.replaceChildren();
    routeEntries = [];
    if (visibleCities.length < 2) return;

    const showDots = !prefersReducedMotion();
    for (let i = 0; i < visibleCities.length - 1; i += 1) {
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', buildGreatCirclePath(visibleCities[i], visibleCities[i + 1], lat0Rad, lon0Rad));
      path.setAttribute('class', 'hero-globe__route-path');
      routesSvg.appendChild(path);

      if (showDots) {
        const dot = document.createElementNS(SVG_NS, 'circle');
        dot.setAttribute('cx', '0');
        dot.setAttribute('cy', '0');
        dot.setAttribute('r', '0.65');
        dot.setAttribute('class', 'hero-globe__route-dot');
        routesSvg.appendChild(dot);

        routeEntries.push({
          path,
          dot,
          length: path.getTotalLength(),
          duration: 3.2 + (i % 3) * 0.55,
          offset: i / Math.max(1, visibleCities.length - 1),
        });
      }
    }
  };

  const resolveCities = (placeMap) => {
    cities = cityEls.map((el) => {
      const place = el.dataset.place || '';
      const label = el.dataset.label || place;
      const latRaw = el.dataset.lat;
      const lonRaw = el.dataset.lon;
      const latNum = latRaw !== '' && latRaw !== undefined ? Number(latRaw) : NaN;
      const lonNum = lonRaw !== '' && lonRaw !== undefined ? Number(lonRaw) : NaN;

      let coords = null;
      if (Number.isFinite(latNum) && Number.isFinite(lonNum) && latNum >= -90 && latNum <= 90 && lonNum >= -180 && lonNum <= 180) {
        coords = { lat: latNum, lon: lonNum };
      } else if (place) {
        coords = placeMap.get(normalizeName(place)) || null;
      }

      if (!coords) return { el, place, label, resolved: false };
      return {
        el,
        place,
        label,
        resolved: true,
        latRad: coords.lat * DEG,
        lonRad: coords.lon * DEG,
      };
    });
  };

  const stopAnimLoop = () => {
    if (animRafId !== null) {
      cancelAnimationFrame(animRafId);
      animRafId = null;
    }
    lastFrameTime = 0;
  };

  const stepAnim = (now) => {
    if (!isInView || document.hidden || prefersReducedMotion()) {
      animRafId = null;
      return;
    }
    if (!routeStartTime) routeStartTime = now;
    const elapsedSec = (now - routeStartTime) / 1000;

    if (rotateMode && lastFrameTime) {
      const dt = (now - lastFrameTime) / 1000;
      centerLon = ((centerLon + dt * ROTATE_DEG_PER_SEC + 180) % 360) - 180;
      drawGlobe();
      updatePinsAndRoutes();
    }
    lastFrameTime = now;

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
    if (!rotateMode && routeEntries.length === 0) return;
    lastFrameTime = 0;
    animRafId = requestAnimationFrame(stepAnim);
  };

  const loadGeoData = () => {
    if (dataLoaded || dataLoading) return;
    dataLoading = true;
    Promise.all([
      fetchJsonCached(landCache, landUrl),
      fetchJsonCached(placesCache, placesUrl),
    ]).then(([landJson, placesJson]) => {
      if (signal.aborted) return;
      dataLoading = false;
      dataLoaded = true;
      landDots = buildLandDots(decodeLandMask(landJson));
      resolveCities(buildPlaceMap(placesJson));
      sizeAndDrawCanvas();
      updatePinsAndRoutes();
      startAnimLoop();
    });
  };

  const setFinalStats = () => {
    for (const el of statEls) {
      const target = Number(el.dataset.countTarget);
      if (!Number.isNaN(target)) el.textContent = target.toLocaleString();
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
      const t = Math.min(1, (now - begin) / COUNT_MS);
      const eased = 1 - Math.pow(1 - t, 3);
      for (let i = 0; i < targets.length; i += 1) {
        targets[i].el.textContent = Math.round(targets[i].value * eased).toLocaleString();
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

  if (prefersReducedMotion()) setFinalStats();

  let resizeObserver = null;
  if ('ResizeObserver' in window && globeEl) {
    resizeObserver = new ResizeObserver(() => sizeAndDrawCanvas());
    resizeObserver.observe(globeEl);
  }

  let themeObserver = null;
  if ('MutationObserver' in window) {
    themeObserver = new MutationObserver(() => {
      readDotColor();
      drawGlobe();
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }

  let preloadObserver = null;
  let viewObserver = null;
  if ('IntersectionObserver' in window) {
    preloadObserver = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          loadGeoData();
          preloadObserver.disconnect();
        }
      },
      { rootMargin: '100% 0px' }
    );
    preloadObserver.observe(hero);

    viewObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          isInView = entry.isIntersecting;
          if (isInView) {
            loadGeoData();
            startCountUp();
            startAnimLoop();
          } else {
            stopAnimLoop();
          }
        }
      },
      { threshold: 0.1 }
    );
    viewObserver.observe(hero);
  } else {
    isInView = true;
    loadGeoData();
    startCountUp();
    startAnimLoop();
  }

  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) stopAnimLoop();
      else startAnimLoop();
    },
    { signal }
  );

  motionQuery.addEventListener(
    'change',
    () => {
      updatePinsAndRoutes();
      if (prefersReducedMotion()) {
        stopAnimLoop();
        if (countRafId !== null) {
          cancelAnimationFrame(countRafId);
          countRafId = null;
        }
        setFinalStats();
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
      if (preloadObserver) preloadObserver.disconnect();
      if (viewObserver) viewObserver.disconnect();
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
