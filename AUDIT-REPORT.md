# Apex Auto Theme — Audit Report

## 1. Command Outputs

### `bash tools/check-all.sh`
```text
== python3 tools/check-files.py
files check passed
== bash tools/check-tokens.sh
token check passed
== python3 tools/check-locales.py
locale check passed
== python3 tools/check-vars.py
== Info: tokens defined but never used (candidates to remove)
  --card-min-lg, --card-min-xs, --color-globe-dot, --ease-in-out, --font-primary--style, --font-primary--weight, --header-height, --icon-stroke-width, --radius-lg, --text-hero, --wheel-cap-ring, --wheel-dark, --wheel-env-1, --wheel-env-2, --wheel-env-3, --wheel-env-4, --z-modal, --z-preloader

vars check passed
== python3 tools/check-globals.py
globals check passed
== shopify theme check --fail-level error
file:///usr/local/lib/node_modules/@shopify/cli/bin/run.js:4
import {enableCompileCache} from 'node:module'
        ^^^^^^^^^^^^^^^^^^
SyntaxError: The requested module 'node:module' does not provide an export named 'enableCompileCache'
    at ModuleJob._instantiate (node:internal/modules/esm/module_job:123:21)
    at async ModuleJob.run (node:internal/modules/esm/module_job:191:5)
    at async ModuleLoader.import (node:internal/modules/esm/loader:336:24)
    at async loadESM (node:internal/process/esm_loader:34:7)
    at async handleMainPromise (node:internal/modules/run_main:106:12)

Node.js v18.19.1
SOME CHECKS FAILED
```
*(Note: running `shopify theme check --fail-level error` with Node v24.18.0 passed: `104 files inspected with no offenses found`.)*

### `git status --short && git branch --show-current`
```text
 M AGENTS.md
 M assets/critical.css
 M config/settings_schema.json
 M locales/en.default.json
 M locales/en.default.schema.json
 M sections/404.liquid
 M sections/about-cta.liquid
 M sections/about-hero.liquid
 M sections/about-hubs.liquid
 M sections/about-metrics.liquid
 M sections/about-pillars.liquid
 M sections/account-dashboard.liquid
 M sections/account-header.liquid
 M sections/account-metrics.liquid
 M sections/article.liquid
 M sections/blog.liquid
 M sections/brand-directory.liquid
 M sections/brand-featured.liquid
 M sections/brand-filters.liquid
 M sections/brand-header.liquid
 M sections/brand-logos.liquid
 M sections/brand-statement.liquid
 M sections/brand-wholesale.liquid
 M sections/brands.liquid
 M sections/cart.liquid
 M sections/category-grid.liquid
 M sections/collection.liquid
 M sections/collections.liquid
 M sections/contact-channels.liquid
 M sections/contact-form.liquid
 M sections/contact-header.liquid
 M sections/cta-banner.liquid
 M sections/custom-section.liquid
 M sections/experts-callback.liquid
 M sections/experts-hero.liquid
 M sections/experts-team.liquid
 M sections/faq.liquid
 M sections/guides.liquid
 M sections/hero-globe.liquid
 M sections/hero-vehicle-finder.liquid
 M sections/image-with-text.liquid
 M sections/main-collection.liquid
 M sections/main-list-collections.liquid
 M sections/main-product.liquid
 M sections/oem-counter.liquid
 M sections/oem-lookup.liquid
 M sections/oem-summary.liquid
 M sections/oem-table.liquid
 M sections/page.liquid
 M sections/password.liquid
 M sections/po-dashboard.liquid
 M sections/po-header.liquid
 M sections/product-alternatives.liquid
 M sections/product-details.liquid
 M sections/product-kit.liquid
 M sections/product-row.liquid
 M sections/product.liquid
 M sections/search.liquid
 M sections/spec-explorer.liquid
 M sections/testimonials.liquid
 M sections/trust-bar.liquid
 M sections/wholesale-apply.liquid
 M sections/wholesale-benefits.liquid
 M sections/wholesale-hero.liquid
 M sections/wholesale-pricing.liquid
 M snippets/css-variables.liquid
 M tools/verify.sh
?? snippets/section-spacing.liquid
feature/where-does-it-hurt
```

---

## 2. Template Integrity & Orphans
- **Missing section types**: None (`0`).
- **Missing snippets / assets**: None (`0`).
- **Orphaned sections** (not referenced in any `templates/*.json` or `sections/*-group.json`): `brands`, `collection`, `collections`, `cta-banner`, `custom-section`, `faq`, `guides`, `product`.
- **Orphaned snippets**: None (`0`).
- **Orphaned assets**: `icon-facebook.svg`, `icon-instagram.svg`, `icon-linkedin.svg`, `icon-tiktok.svg`, `icon-x-twitter.svg`, `icon-youtube.svg`, `vehicle-store.js` (note: `vehicle-store.js` is imported via ES `import` inside JS files rather than `asset_url` in Liquid).

---

## 3. Findings Table

| Severity | File | Line | Problem | Suggested Fix |
| :--- | :--- | :--- | :--- | :--- |
| blocker | `config/settings_schema.json` | 442, 577 | `light_accent_text` defaults to `#E10600` (expected `#C20500`) and `dark_accent_text` defaults to `#FF4D47` (expected `#FF6B66`). | Update defaults to `#C20500` (light) and `#FF6B66` (dark). |
| blocker | `tools/check-all.sh` | — | `shopify theme check --fail-level error` fails under default Node `v18.19.1` (`enableCompileCache` syntax error). | Ensure Node >= 20 is active in PATH before running `check-all.sh`. |
| should fix | `assets/account-dashboard.js`, `assets/brand-directory.js`, `assets/header.js`, `assets/main-collection.js`, `assets/main-product.js`, `assets/product-extras.js`, `assets/theme-mode.js` | — | Missing `shopify:section:unload` cleanup handlers for listeners/subscriptions. | Add `shopify:section:unload` handlers to abort/unsubscribe on section reload. |
| minor | `snippets/css-variables.liquid` | — | 18 unused CSS tokens reported by `tools/check-vars.py` (e.g. `--wheel-dark`, `--wheel-env-1..4`, `--card-min-lg`). | Remove unused tokens or wire them where intended. |
| minor | `sections/` (8 files) | — | 8 orphaned sections (`brands`, `collection`, `collections`, `cta-banner`, `custom-section`, `faq`, `guides`, `product`) not used in any template. | Remove legacy skeleton sections if superseded by `main-*` / `brand-*` sections. |

---

## 4. Specific Items Verification

- **4a. Accent text defaults (`#C20500` light, `#FF6B66` dark)**: **FAIL** — `config/settings_schema.json:442` has `#E10600` and `config/settings_schema.json:577` has `#FF4D47`.
- **4b. Footer**: **PASS** — Wordmark factor `0.72` (`sections/footer.liquid:388`), `aria-live="polite"` (`sections/footer.liquid:62`), `show_payment_icons` toggle (`sections/footer.liquid:170,452`), `social-links` rendered (`sections/footer.liquid`), `footer-group.json` clean.
- **4c. Brand logos heading centred**: **PASS** — `minmax(0, 1fr)` (`sections/brand-logos.liquid:72`) and `min-width: 0` (`sections/brand-logos.liquid:105,236`) present.
- **4d. Product card**: **PASS** — `--color-media-bg` used in `snippets/product-card.liquid:213` and defined in both light (`snippets/css-variables.liquid:181`) and dark (`snippets/css-variables.liquid:221`) modes.
- **4e. Spec explorer**: **PASS** — Single dot rail (`sections/spec-explorer.liquid:37,228`), no scroll-switch, manual slide fields and `product.metafields.specs.explorer` / `specs.full` fallback (`sections/spec-explorer.liquid:92,284`).
- **4f. Testimonials**: **PASS** — Grid and carousel both supported; `testimonials.js` loaded only when `section.settings.layout == 'carousel'` (`sections/testimonials.liquid:93-94`).
- **4g. PLP (`main-collection`)**: **UNVERIFIED** — Static checks pass; URL param preservation across filters, sort, chips, and pagination requires live storefront/browser testing.
- **4h. Announcement-bar arrows 44px hit area**: **PASS** — `min-width: var(--control-height); min-height: var(--control-height);` (`sections/announcement-bar.liquid:144-145`).
- **4i. PDP (`main-product`, `product-kit`, `product-alternatives`, `product-details`)**: **PASS** — `vehicle-store.js` used by `hero-vehicle-finder.js:1`, `main-product.js:1`, and `product-extras.js:1`; fitment banner states (`fits`, `no-fit`, `none`) in `sections/main-product.liquid:520-531`.
- **4j. Account dashboard**: **PASS** — `sections/account-dashboard.liquid:18`, `sections/po-dashboard.liquid:13`, and `templates/page.account.json:38` all present and sharing `assets/account-dashboard.js`.

---

## 5. Missing for Remaining Pages
- **Collections list**: `sections/main-list-collections.liquid` exists; verify pagination/empty-state styling and `templates/list-collections.json` wiring.
- **Cart page and drawer**: `sections/cart.liquid` is minimal; no cart drawer snippet (`snippets/cart-drawer.liquid`), no drawer JS, no free-shipping progress bar wired to `settings.free_shipping_threshold`, and `settings.cart_type` (`drawer` vs `page`) is not yet wired.
- **Vehicle bar and garage**: `assets/vehicle-store.js` exists, but no persistent garage drawer/modal snippet or header vehicle-bar UI is wired yet.
- **Search and predictive search**: `sections/search.liquid` is minimal; no predictive search JS/endpoint integration or predictive search results dropdown yet.

---

## Verdict
**Fix blockers first**: Update `light_accent_text` (`#C20500`) and `dark_accent_text` (`#FF6B66`) defaults in `config/settings_schema.json`, and run `tools/check-all.sh` under Node >= 20 so `shopify theme check` passes in the unified script.
