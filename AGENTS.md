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

## Section build rules (apply to every task)
- Workspace is /home/shreya/Desktop/apex-auto-theme only.
- Read only AGENTS.md and the files the task names. Do not scan the whole repo.
- CSS: var(--token) only. Add a missing token once in snippets/css-variables.liquid with a role-based name and report it. Never copy numbers from screenshots; use the closest token.
- One set of CSS, no per-mode overrides. Scope styles under the section's own class inside {% stylesheet %}.
- Strings: {{ 'key' | t }} with keys in locales/en.default.json and schema labels in locales/en.default.schema.json. Keep JSON valid, no trailing commas.
- Liquid: never use filters inside {% if %}/{% elsif %}/{% unless %} conditions; assign the filtered value first, then test it.
- Never use filters inside {% if %}/{% elsif %}/{% unless %} — assign to a variable first (a Liquid error theme check misses).
- Icons: separate .svg in assets/ with currentColor, inlined with inline_asset_content.
- Blocks include {{ block.shopify_attributes }}. Use routes.* for URLs.
- Motion: transform and opacity only, duration/easing tokens, respect prefers-reduced-motion. No external libraries or CDNs. Vanilla JS in assets/, loaded with defer. Clean up on shopify:section:unload.
- Responsive: mobile-first. Only literals allowed are breakpoints 48rem (tablet) and 64rem (desktop). Single column on mobile, no horizontal scroll, touch targets at least --control-height. Content hidden on mobile must be reachable another way.
- Placement: add new sections to the template the task names, keeping the auto-generated comment block at the top of JSON templates.
- Finish: run bash tools/verify.sh and fix everything it reports. Before finishing, run `shopify theme push --development --only <each new or changed section>` to catch server-side Liquid errors that theme check misses. Before finishing, run `shopify theme push --development --only <each new or changed section>` to catch server-side Liquid errors that theme check misses.
- Final report, max 10 lines: tokens added, files changed, approximated colours, open doubts. No file listings or long summaries.

## Pull requests
- Before every PR run `bash tools/check-all.sh`. All checks must pass.
- Paste the check-all output in the PR description.
- Never reference a section/snippet/asset that is not in the same PR.
- Checklist: check-files.py and check-globals.py must pass; no filters inside if/elsif/unless; new/changed sections pushed with `shopify theme push --development --only`.
