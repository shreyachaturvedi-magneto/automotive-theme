#!/usr/bin/env python3
"""Run from the theme root: python3 tools/check-vars.py
Fails on: CSS variables used but never defined, colour tokens missing from light or dark,
and per-mode styling (data-theme) inside sections/blocks. Lists unused tokens as info."""
import re, glob, sys

TOKENS = "snippets/css-variables.liquid"
files = []
for pat in ("sections/*.liquid", "blocks/*.liquid", "snippets/*.liquid", "layout/*.liquid",
            "templates/*.liquid", "assets/*.css", "assets/*.js"):
    files += glob.glob(pat)

text = {f: open(f, encoding="utf-8").read() for f in files}
use_re = re.compile(r"var\(\s*(--[A-Za-z0-9_-]+)")
def_re = re.compile(r"(--[A-Za-z0-9_-]+)\s*:")

used, defined_anywhere = {}, set()
for f, t in text.items():
    for m in use_re.finditer(t):
        used.setdefault(m.group(1), set()).add(f)
    defined_anywhere |= set(def_re.findall(t))

errors = 0
undefined = sorted(v for v in used if v not in defined_anywhere)
if undefined:
    errors += 1
    print("== Variables used but never defined")
    for v in undefined:
        print(f"  {v}  ({', '.join(sorted(used[v]))})")

tok = text.get(TOKENS, "")
def block(start_pat):
    m = re.search(start_pat + r"\s*\{(.*?)\n  \}", tok, re.S)
    return set(re.findall(r"(--color-[A-Za-z0-9-]+)\s*:", m.group(1))) if m else set()
light = block(r":root,\s*:root\[data-theme='light'\]")
dark = block(r":root\[data-theme='dark'\]")
if light != dark:
    errors += 1
    print("== Colour tokens not defined in both modes")
    for v in sorted(light - dark): print(f"  {v}  (light only)")
    for v in sorted(dark - light): print(f"  {v}  (dark only)")

per_mode = [f for f in text if f.startswith(("sections/", "blocks/")) and "data-theme" in text[f]]
if per_mode:
    errors += 1
    print("== Per-mode styling found (use tokens instead)")
    for f in per_mode: print(f"  {f}")

legacy = [(v, sorted(fs)) for v, fs in used.items() if v in ("--color-background", "--color-foreground", "--style-border-radius-inputs")]
if legacy:
    print("== Info: legacy variable names still used (migrate to --color-bg / --color-text / --radius-input)")
    for v, fs in legacy: print(f"  {v}  ({', '.join(fs)})")

defined_in_tokens = set(def_re.findall(tok))
unused = sorted(v for v in defined_in_tokens if v not in used and not v.startswith("--color-on-"))
if unused:
    print("== Info: tokens defined but never used (candidates to remove)")
    print("  " + ", ".join(unused))

print("\nvars check FAILED" if errors else "\nvars check passed")
sys.exit(1 if errors else 0)
