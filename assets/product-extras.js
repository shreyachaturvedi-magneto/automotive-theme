import { getVehicle, subscribe } from './vehicle-store.js';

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

const readJson = (el) => {
  if (!el) return null;
  try {
    return JSON.parse(el.textContent || 'null');
  } catch {
    return null;
  }
};

const yearMatches = (pattern, year) =>
  String(pattern)
    .split(',')
    .some((part) => {
      const p = part.trim();
      const range = p.match(/^(\d{4})\s*-\s*(\d{4})$/);
      if (range) return Number(year) >= Number(range[1]) && Number(year) <= Number(range[2]);
      return p === String(year);
    });

const lineMatchesVehicle = (line, vehicle) =>
  yearMatches(line.years ?? '', vehicle.year) &&
  String(line.make ?? '').trim().toLowerCase() === vehicle.make.toLowerCase() &&
  String(line.model ?? '').trim().toLowerCase() === vehicle.model.toLowerCase();

const updateCartBadge = (root, count) => {
  const badge = document.querySelector('.site-header__cart-badge');
  const link = document.querySelector('.site-header__cart');
  if (!link) return;
  const countText = (root?.dataset?.cartCountText || '').replace('%COUNT%', count);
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

const refreshCart = async (root) => {
  const cart = await fetch('/cart.js', { headers: { Accept: 'application/json' } }).then((r) => r.json());
  updateCartBadge(root, cart.item_count || 0);
  document.dispatchEvent(new CustomEvent('cart:updated', { detail: { count: cart.item_count } }));
  const drawer = document.querySelector('[data-cart-drawer]');
  if (drawer && typeof drawer.showModal === 'function') drawer.showModal();
};

/* ---------- tabs ---------- */
const initTabs = (root) => {
  const tabs = [...root.querySelectorAll('[role="tab"]')];
  if (!tabs.length) return;

  const activate = (tab, focus = false) => {
    tabs.forEach((t) => {
      const selected = t === tab;
      t.setAttribute('aria-selected', selected ? 'true' : 'false');
      t.tabIndex = selected ? 0 : -1;
      const panel = root.querySelector(`[data-panel="${t.dataset.tab}"]`);
      if (panel) panel.hidden = !selected;
    });
    if (focus) tab.focus();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (e) => {
      let next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) {
        e.preventDefault();
        activate(next, true);
      }
    });
  });
  tabs.forEach((t) => (t.tabIndex = t.getAttribute('aria-selected') === 'true' ? 0 : -1));
};

/* ---------- compatibility table highlight ---------- */
const initCompat = (root) => {
  const rows = [...root.querySelectorAll('.product-compat__row')];
  if (!rows.length) return;

  const apply = (vehicle) => {
    rows.forEach((row) => {
      const td = row.children;
      const line = { years: row.dataset.years, make: td[1]?.textContent, model: td[2]?.textContent };
      const match = vehicle ? lineMatchesVehicle(line, vehicle) : false;
      row.classList.toggle('is-match', match);
    });
  };
  apply(getVehicle());
  return subscribe(apply);
};

/* ---------- kit ---------- */
const initKit = (root) => {
  const checks = [...root.querySelectorAll('[data-kit-check]')];
  if (!checks.length) return;
  const countEl = root.querySelector('[data-kit-count]');
  const totalEl = root.querySelector('[data-kit-total]');
  const addBtn = root.querySelector('[data-kit-add]');
  const addLabel = root.querySelector('[data-kit-add-label]');
  const statusEl = root.querySelector('[data-kit-status]');
  const currency = root.dataset.currency || 'USD';

  const fixedCount = root.querySelectorAll('[data-kit-fixed]').length;
  const labels = {
    count: root.dataset.i18nCount || '',
    adding: root.dataset.i18nAdding || '',
    added: root.dataset.i18nAdded || '',
    error: root.dataset.i18nError || '',
  };

  const recalc = () => {
    let count = fixedCount;
    let total = 0;
    checks.forEach((c) => {
      if (c.checked) {
        count += 1;
        total += Number(c.dataset.price) || 0;
      }
    });
    if (countEl) countEl.textContent = labels.count.replace('%COUNT%', count);
    if (totalEl) totalEl.textContent = money(total, currency);
  };

  checks.forEach((c) => c.addEventListener('change', recalc));
  recalc();

  let busy = false;
  addBtn?.addEventListener('click', async () => {
    if (busy) return;
    const items = [];
    root.querySelectorAll('[data-kit-fixed]').forEach((c) => {
      if (c.dataset.kitVariantId) items.push({ id: Number(c.dataset.kitVariantId), quantity: 1 });
    });
    checks.forEach((c) => {
      if (c.checked) items.push({ id: Number(c.dataset.variantId), quantity: 1 });
    });
    if (!items.length) return;
    busy = true;
    addBtn.disabled = true;
    if (addLabel) addLabel.textContent = labels.adding;
    if (statusEl) statusEl.textContent = '';
    try {
      const res = await fetch('/cart/add.js', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ items }),
      });
      if (!res.ok) throw new Error('add failed');
      await refreshCart(root);
      if (statusEl) {
        statusEl.textContent = labels.added;
        statusEl.dataset.kind = '';
      }
    } catch {
      if (statusEl) {
        statusEl.textContent = labels.error;
        statusEl.dataset.kind = 'error';
      }
    } finally {
      busy = false;
      addBtn.disabled = false;
      if (addLabel) addLabel.textContent = root.dataset.i18nAdd || addLabel.textContent;
    }
  });
};

/* ---------- alternatives ---------- */
const initAlts = (root) => {
  const cards = [...root.querySelectorAll('.product-alt')];
  if (!cards.length) return;
  const fitmentMap = readJson(root.querySelector('[data-alt-fitment]')) || {};
  const currency = root.dataset.currency || 'USD';

  const applyFit = (vehicle) => {
    cards.forEach((card) => {
      const badge = card.querySelector('[data-alt-fit]');
      const btn = card.querySelector('[data-alt-add]');
      if (!badge) return;
      const raw = fitmentMap[String(btn?.dataset.variantId || '')];
      if (!raw) {
        badge.hidden = true;
        return;
      }
      const lines = String(raw)
        .split('\n')
        .map((l) => l.split('|').map((s) => s.trim()))
        .filter((p) => p.length >= 3)
        .map((p) => ({ years: p[0], make: p[1], model: p[2] }));
      if (!vehicle || lines.length === 0) {
        badge.hidden = true;
        return;
      }
      const fits = lines.some((l) => lineMatchesVehicle(l, vehicle));
      badge.hidden = false;
      badge.dataset.fit = fits ? 'yes' : 'no';
      badge.textContent = fits ? root.dataset.i18nFits : root.dataset.i18nNoFit;
    });
  };
  applyFit(getVehicle());
  subscribe(applyFit);

  const buttons = [...root.querySelectorAll('[data-alt-add]')];
  const labels = {
    adding: root.dataset.i18nAdding || '',
    added: root.dataset.i18nAdded || '',
    error: root.dataset.i18nError || '',
  };
  let busy = false;
  buttons.forEach((btn) => {
    btn.addEventListener('click', async () => {
      if (busy || btn.disabled) return;
      busy = true;
      btn.disabled = true;
      const original = btn.textContent;
      btn.textContent = labels.adding;
      try {
        const res = await fetch('/cart/add.js', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: [{ id: Number(btn.dataset.variantId), quantity: 1 }] }),
        });
        if (!res.ok) throw new Error('add failed');
        await refreshCart(root);
        btn.textContent = labels.added;
      } catch {
        btn.textContent = labels.error;
      } finally {
        setTimeout(() => {
          btn.disabled = false;
          btn.textContent = original;
          busy = false;
        }, 1500);
      }
    });
  });
};

/* ---------- boot ---------- */
const initAll = (root = document) => {
  root.querySelectorAll('[data-product-details]').forEach((el) => {
    if (el.dataset.detailsInit) return;
    el.dataset.detailsInit = '1';
    initTabs(el);
    initCompat(el);
  });
  root.querySelectorAll('[data-product-kit]').forEach((el) => {
    if (el.dataset.kitInit) return;
    el.dataset.kitInit = '1';
    initKit(el);
  });
  root.querySelectorAll('[data-product-alts]').forEach((el) => {
    if (el.dataset.altsInit) return;
    el.dataset.altsInit = '1';
    initAlts(el);
  });
};

initAll();

document.addEventListener('shopify:section:load', (event) => {
  if (event.target) initAll(event.target);
});
