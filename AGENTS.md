# Apex Auto Theme: Agent Guide

Shopify theme for automotive parts stores (B2C and B2B), built on Shopify's
Skeleton v1.0.0 (sections + JSON templates). Read this before changing code.

## Structure
- Standard Online Store 2.0 structure: `sections/`, `blocks/`, `snippets/`,
  `templates/*.json`, `layout/theme.liquid`, `config/`, `locales/`, `assets/`.
- One section per file. Each has a `{% schema %}` with settings, blocks and a
  `presets` entry so merchants can add it in the theme editor.
- Section-specific CSS and JS may use `{% stylesheet %}` and `{% javascript %}`.
  Shared CSS and JS go in `assets/`.
- Page-wide layout comes from the `.shopify-section` grid in `assets/critical.css`.
- Use `routes.*` for storefront URLs. Every UI string uses `{{ 'key' | t }}`
  and schema labels use `t:` keys. Add keys to `locales/en.default*.json`.

## Design tokens (strict)
- Every colour, font, size, space, radius, duration and easing is a global
  CSS variable defined in `snippets/css-variables.liquid` from
  `config/settings_schema.json`. Use `var(--token)` everywhere else, including
  inside `{% stylesheet %}`.
- No raw hex, rgb(), font names, px font sizes or timing values outside those
  two files. If a token is missing, add it there first.
- Token names are roles (`--color-accent`, `--space-4`), never hues.
- Light and dark mode switch with `data-theme` on `<html>`. Never write
  per-mode styles inside a section.
- Legacy names `--color-background`, `--color-foreground` and
  `--style-border-radius-inputs` still exist as aliases. Do not use them in new
  code. Migrate old uses to `--color-bg`, `--color-text` and `--radius-input`.
- After every change run `bash tools/check-tokens.sh` and fix every match.

## Motion
- Animate only `transform` and `opacity`, with duration and easing tokens.
- Respect `prefers-reduced-motion`.
- No animation libraries. The one exception is a small canvas globe library,
  loaded only by the globe hero section.

## JavaScript
- Plain ES modules. One shared `vehicle-store` module owns garage, fitment
  and compare state; sections subscribe to it.
- Images use `image_url` with `srcset` and `sizes`, lazy-loaded below the fold.

## Design source
- Stitch screens are visual references only. Do not copy their markup or styles.
