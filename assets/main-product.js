import { getVehicle, setVehicle, subscribe } from './vehicle-store.js';

const money = (() => {
  let fmt = null;
  return (cents, currency) => {
    if (!fmt) {
      try {
        fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency });
      } catch {
        fmt = null;
      }
    }
    if (!fmt) return `${(cents / 100).toFixed(2)}`;
    return fmt.format(cents / 100);
  };
})();

const initPage = (root) => {
  if (root.dataset.productInit) return;
  root.dataset.productInit = '1';

  const readJson = (el) => {
    if (!el) return null;
    try {
      return JSON.parse(el.textContent || 'null');
    } catch {
      return null;
    }
  };

  const variants = readJson(root.querySelector('[data-product-variants]')) || [];
  const fitment = readJson(root.querySelector('[data-fitment-lines]')) || [];
  const tiersMap = readJson(root.querySelector('[data-tiers-map]')) || {};
  const tiersRawEl = root.querySelector('[data-tiers-raw]');
  const tiersRaw = tiersRawEl ? readJson(tiersRawEl) : null;
  const currency = root.dataset.currency || 'USD';

  const banner = root.querySelector('[data-fitment-banner]');
  const iconFitsTpl = banner?.querySelector('[data-icon-fits]');
  const iconNoFitTpl = banner?.querySelector('[data-icon-no-fit]');
  const fitCheck = root.querySelector('.product-fit-check');
  const fitYear = root.querySelector('[data-fit-year]');
  const fitMake = root.querySelector('[data-fit-make]');
  const fitModel = root.querySelector('[data-fit-model]');
  const fitSubmit = root.querySelector('[data-fit-submit]');

  /* ---------- gallery ---------- */
  const images = [...root.querySelectorAll('[data-gallery-image]')];
  const thumbs = [...root.querySelectorAll('[data-gallery-thumb]')];
  const showImage = (index) => {
    images.forEach((img) => img.classList.toggle('is-active', +img.dataset.galleryImage === index));
    thumbs.forEach((t) => {
      const active = +t.dataset.galleryThumb === index;
      t.classList.toggle('is-active', active);
      t.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  };
  thumbs.forEach((t) => t.addEventListener('click', () => showImage(+t.dataset.galleryThumb)));

  /* ---------- vehicle data for check-fit ---------- */
  let vehicleMap = {};
  const dataEl = root.querySelector('[data-vehicle-data]');
  if (dataEl) {
    try {
      vehicleMap = JSON.parse(dataEl.textContent || '{}');
    } catch {
      vehicleMap = {};
    }
  }
  const setOptions = (select, values) => {
    if (!select) return;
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
  if (fitYear && fitMake && fitModel) {
    const years = Object.keys(vehicleMap).sort((a, b) => Number(b) - Number(a));
    setOptions(fitYear, years);
    fitYear.addEventListener('change', () => {
      const makes =
        fitYear.value && vehicleMap[fitYear.value] ? Object.keys(vehicleMap[fitYear.value]).sort() : [];
      setOptions(fitMake, makes);
      setOptions(fitModel, []);
      fitMake.disabled = makes.length === 0;
      fitModel.disabled = true;
    });
    fitMake.addEventListener('change', () => {
      const models =
        fitYear.value && fitMake.value && vehicleMap[fitYear.value]?.[fitMake.value]
          ? vehicleMap[fitYear.value][fitMake.value]
          : [];
      setOptions(fitModel, models);
      fitModel.disabled = models.length === 0;
    });
  }

  /* ---------- fitment banner ---------- */
  const yearMatches = (pattern, year) =>
    String(pattern)
      .split(',')
      .some((part) => {
        const p = part.trim();
        const range = p.match(/^(\d{4})\s*-\s*(\d{4})$/);
        if (range) return Number(year) >= Number(range[1]) && Number(year) <= Number(range[2]);
        return p === String(year);
      });

  const vehicleName = (v) => `${v.year} ${v.make} ${v.model}`;

  const clearBanner = () => {
    banner
      .querySelectorAll('.product-fitment__row, .product-fitment__notes')
      .forEach((el) => el.remove());
  };

  const renderFitment = (vehicle) => {
    if (!banner) return;
    clearBanner();
    if (fitment.length === 0) {
      banner.removeAttribute('data-state');
      banner.style.display = 'none';
      updateBlocked(null);
      return;
    }
    banner.style.display = '';

    if (!vehicle) {
      banner.dataset.state = 'none';
      const row = document.createElement('div');
      row.className = 'product-fitment__row';
      const text = document.createElement('span');
      text.className = 'product-fitment__text';
      text.textContent = banner.dataset.prompt;
      const action = document.createElement('button');
      action.type = 'button';
      action.className = 'product-fitment__action';
      action.textContent = banner.dataset.select;
      action.addEventListener('click', () => {
        if (fitCheck) fitCheck.open = true;
        fitYear?.focus();
      });
      row.append(text, action);
      banner.appendChild(row);
      updateBlocked(null);
      return;
    }

    const name = vehicleName(vehicle);
    const fits = fitment.some(
      (line) =>
        yearMatches(line.years, vehicle.year) &&
        String(line.make).trim().toLowerCase() === vehicle.make.toLowerCase() &&
        String(line.model).trim().toLowerCase() === vehicle.model.toLowerCase()
    );
    const matched = fits ? fitment.find(
      (line) =>
        yearMatches(line.years, vehicle.year) &&
        String(line.make).trim().toLowerCase() === vehicle.make.toLowerCase() &&
        String(line.model).trim().toLowerCase() === vehicle.model.toLowerCase()
    ) : null;

    banner.dataset.state = fits ? 'fits' : 'no-fit';
    const row = document.createElement('div');
    row.className = 'product-fitment__row';
    const text = document.createElement('span');
    text.className = 'product-fitment__text';
    const iconTpl = fits ? iconFitsTpl : iconNoFitTpl;
    const iconSvg = iconTpl?.content?.firstElementChild;
    if (iconSvg) {
      const iconWrap = document.createElement('span');
      iconWrap.className = 'product-fitment__icon';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.appendChild(iconSvg.cloneNode(true));
      text.appendChild(iconWrap);
    }
    text.append(document.createTextNode(
      (fits ? banner.dataset.fits : banner.dataset.noFit).replace('{vehicle}', name)
    ));
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'product-fitment__action';
    action.textContent = banner.dataset.change;
    action.addEventListener('click', () => {
      if (fitCheck) fitCheck.open = true;
      fitYear?.focus();
    });
    row.append(text, action);
    banner.appendChild(row);
    if (matched?.notes) {
      const notes = document.createElement('p');
      notes.className = 'product-fitment__notes';
      notes.textContent = matched.notes;
      banner.appendChild(notes);
    }
    updateBlocked(fits);
  };

  /* ---------- variant / price / tiers ---------- */
  let currentVariant = variants[0] || null;
  const variantSelect = root.querySelector('[data-variant-select]');
  const priceNow = root.querySelector('[data-price-now]');
  const priceCompare = root.querySelector('[data-price-compare]');
  const stickyPrice = root.querySelector('[data-sticky-price]');
  const tiersBox = root.querySelector('[data-tiers]');

  const parseRawTiers = (raw) => {
    if (!raw) return [];
    return String(raw)
      .split('\n')
      .map((line) => line.split('|').map((s) => s.trim()))
      .filter((p) => p.length >= 2 && p[0] !== '')
      .map((p) => ({ quantity: Number(p[0]) || 0, price: p.slice(1).join(' | ') }));
  };

  const rawTiers = parseRawTiers(tiersRaw);

  const renderTiers = (variant) => {
    if (!tiersBox) return;
    tiersBox.innerHTML = '';
    let breaks = variant ? tiersMap[String(variant.id)] : null;
    let items = null;
    if (breaks && breaks.length) {
      items = breaks.map((b) => ({
        quantity: b.quantity,
        price: money(b.price, currency),
      }));
    } else if (rawTiers.length) {
      items = rawTiers;
    }
    if (!items || !items.length) {
      tiersBox.style.display = 'none';
      return;
    }
    tiersBox.style.display = '';
    const title = document.createElement('p');
    title.className = 'product-tiers__title';
    title.textContent = tiersBox.dataset.title || '';
    const list = document.createElement('ul');
    list.className = 'product-tiers__list';
    items.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = `${item.quantity}+ — ${item.price} ${tiersBox.dataset.each || ''}`.trim();
      list.appendChild(li);
    });
    tiersBox.append(title, list);
  };

  const renderPrice = (variant) => {
    if (!variant) return;
    const now = money(variant.price, currency);
    if (priceNow) priceNow.textContent = now;
    if (stickyPrice) stickyPrice.textContent = now;
    if (priceCompare) {
      if (variant.compare_at_price && variant.compare_at_price > variant.price) {
        priceCompare.textContent = money(variant.compare_at_price, currency);
        priceCompare.style.display = '';
      } else {
        priceCompare.style.display = 'none';
      }
    }
    if (variant.image && images[0]) {
      images[0].src = variant.image;
      images[0].removeAttribute('srcset');
    }
    renderTiers(variant);
  };

  if (variantSelect) {
    variantSelect.addEventListener('change', () => {
      const v = variants.find((x) => String(x.id) === variantSelect.value);
      if (!v) return;
      currentVariant = v;
      addButtons.forEach((b) => {
        b.dataset.variantId = v.id;
        b.disabled = !v.available || isBlocked();
      });
      renderPrice(v);
    });
  }

  /* ---------- add to cart ---------- */
  const addButtons = [...root.querySelectorAll('[data-add-to-cart]')];
  const statusEl = root.querySelector('[data-add-status]');
  const qtyInput = root.querySelector('[data-qty-input]');
  const qtyMinus = root.querySelector('[data-qty-minus]');
  const qtyPlus = root.querySelector('[data-qty-plus]');

  const setStatus = (msg, kind) => {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.dataset.kind = kind || '';
  };

  const updateCartBadge = (count) => {
    const badge = document.querySelector('.site-header__cart-badge');
    const link = document.querySelector('.site-header__cart');
    if (!link) return;
    const countText = (root.dataset.cartCountText || '').replace('%COUNT%', count);
    const visible = badge?.querySelector('[aria-hidden="true"]');
    const hidden = badge?.querySelector('.visually-hidden');
    if (badge && visible) {
      visible.textContent = count;
      if (hidden) hidden.textContent = countText;
    } else if (!badge && count > 0) {
      const el = document.createElement('span');
      el.className = 'site-header__cart-badge tnum';
      const vis = document.createElement('span');
      vis.setAttribute('aria-hidden', 'true');
      vis.textContent = count;
      const hid = document.createElement('span');
      hid.className = 'visually-hidden';
      hid.textContent = countText;
      el.append(vis, hid);
      link.appendChild(el);
    }
  };

  const adding = root.dataset.i18nAdding || '';
  const addedText = root.dataset.i18nAdded || '';
  const errorText = root.dataset.i18nError || '';

  let addingNow = false;
  const addToCart = async (button) => {
    if (addingNow || button.disabled) return;
    const variant = currentVariant;
    if (!variant) return;
    if (isBlocked()) {
      setStatus(root.dataset.i18nBlocked || '', 'error');
      return;
    }
    addingNow = true;
    addButtons.forEach((b) => {
      b.disabled = true;
      const label = b.querySelector('[data-add-label]');
      if (label) label.textContent = adding;
    });
    setStatus('', '');
    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          items: [{ id: variant.id, quantity: Math.max(1, parseInt(qtyInput?.value, 10) || 1) }],
        }),
      });
      if (!res.ok) throw new Error('add failed');
      const cart = await fetch('/cart.js', { headers: { Accept: 'application/json' } }).then((r) => r.json());
      updateCartBadge(cart.item_count || 0);
      document.dispatchEvent(new CustomEvent('cart:updated', { detail: { count: cart.item_count } }));
      const drawer = document.querySelector('[data-cart-drawer]');
      if (drawer && typeof drawer.showModal === 'function') drawer.showModal();
      setStatus(addedText, '');
    } catch {
      setStatus(errorText, 'error');
    } finally {
      addingNow = false;
      addButtons.forEach((b) => {
        b.disabled = !currentVariant?.available || isBlocked();
        const label = b.querySelector('[data-add-label]');
        if (label) label.textContent = root.dataset.i18nAdd || label.textContent;
      });
    }
  };

  addButtons.forEach((b) => b.addEventListener('click', () => addToCart(b)));

  /* ---------- quantity stepper ---------- */
  const clampQty = () => {
    if (!qtyInput) return;
    let v = parseInt(qtyInput.value, 10);
    if (Number.isNaN(v) || v < 1) v = 1;
    qtyInput.value = v;
  };
  qtyMinus?.addEventListener('click', () => {
    qtyInput.value = Math.max(1, (parseInt(qtyInput.value, 10) || 1) - 1);
  });
  qtyPlus?.addEventListener('click', () => {
    qtyInput.value = (parseInt(qtyInput.value, 10) || 1) + 1;
  });
  qtyInput?.addEventListener('change', clampQty);

  /* ---------- fit check submit ---------- */
  fitSubmit?.addEventListener('click', () => {
    const parts = [fitYear?.value, fitMake?.value, fitModel?.value].filter(Boolean);
    if (parts.length < 3) return;
    setVehicle({ year: fitYear.value, make: fitMake.value, model: fitModel.value });
    if (fitCheck) fitCheck.open = false;
  });

  /* ---------- block add when no fit ---------- */
  const blockNoFit = root.dataset.blockNoFit === 'true';
  let fitState = null; // true fits, false no-fit, null unknown
  const isBlocked = () => blockNoFit && fitState === false;
  const updateBlocked = (fits) => {
    fitState = fits;
    addButtons.forEach((b) => {
      b.disabled = !currentVariant?.available || isBlocked();
    });
    if (isBlocked()) setStatus(root.dataset.i18nBlocked || '', 'error');
    else if (statusEl?.dataset.kind === 'error' && statusEl.textContent === root.dataset.i18nBlocked) setStatus('', '');
  };

  /* ---------- init ---------- */
  const stored = getVehicle();
  if (fitYear && fitMake && fitModel && stored) {
    fitYear.value = stored.year;
    fitYear.dispatchEvent(new Event('change'));
    fitMake.value = stored.make;
    fitMake.dispatchEvent(new Event('change'));
    fitModel.value = stored.model;
  }

  subscribe(renderFitment);
  renderFitment(stored);

  if (variants.length) {
    currentVariant =
      variants.find((v) => String(v.id) === String(root.querySelector('[data-add-to-cart]')?.dataset.variantId)) ||
      variants[0];
    if (variantSelect && currentVariant) {
      variantSelect.value = String(currentVariant.id);
    }
    renderPrice(currentVariant);
  }
};

const initAll = (root = document) => {
  root.querySelectorAll('[data-main-product]').forEach(initPage);
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (event.target) initAll(event.target);
});
