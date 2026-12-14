#!/usr/bin/env python3
"""Run from the theme root: python3 tools/check-globals.py
Stricter global-token check, on top of check-tokens.sh. FAIL on:
- colour literals in .svg assets (use currentColor)
- border-radius / box-shadow / z-index / font-family literals
- raw px spacing (padding, margin, gap, inset...) other than 0 and 1px  [reported per file, FAIL]
- per-mode styling (data-theme) inside sections/blocks
Excluded: snippets/css-variables.liquid, config/, locales/, tools/, *.min.js"""
import re, glob, sys, os

SKIP = ("snippets/css-variables.liquid",)
files = []
for pat in ("sections/*.liquid", "blocks/*.liquid", "snippets/*.liquid", "layout/*.liquid", "templates/*.liquid",
            "assets/*.css", "assets/*.js", "assets/*.svg"):
    files += [f for f in glob.glob(pat) if f not in SKIP and not f.endswith(".min.js")]

decl_re = re.compile(r"(?<![\w\"'-])([a-z-]+)\s*:\s*([^;{}\n\"]+)")
num_unit = re.compile(r"(?<![\w.-])(-?\d*\.?\d+)(px|rem|em)\b")
colour_re = re.compile(r"#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(")
SPACING = {"padding", "padding-top", "padding-bottom", "padding-left", "padding-right", "padding-inline",
           "padding-block", "margin", "margin-top", "margin-bottom", "margin-left", "margin-right",
           "margin-inline", "margin-block", "gap", "row-gap", "column-gap", "inset", "top", "bottom", "left", "right"}
problems = {}

def add(f, n, msg):
    problems.setdefault(f, []).append(f"  line {n}: {msg}")

for f in files:
    txt = open(f, encoding="utf-8", errors="ignore").read()
    if f.endswith(".svg"):
        for n, line in enumerate(txt.splitlines(), 1):
            if colour_re.search(line):
                add(f, n, "colour literal in SVG (use currentColor)")
        continue
    if f.startswith(("sections/", "blocks/")) and "data-theme" in txt:
        add(f, 0, "per-mode styling (data-theme)")
    for n, line in enumerate(txt.splitlines(), 1):
        if "{%" in line and "schema" in line: continue
        for prop, val in decl_re.findall(line):
            v = val.strip()
            if "var(" in v and not num_unit.search(re.sub(r"var\([^)]*\)", "", v)):
                continue
            if prop == "border-radius" and re.search(r"\d", v) and v not in ("0", "50%", "9999px"):
                add(f, n, f"border-radius literal: {v}")
            elif prop == "box-shadow" and v != "none" and num_unit.search(v):
                add(f, n, f"box-shadow literal: {v}")
            elif prop == "z-index" and re.fullmatch(r"-?\d+", v) and int(v) not in (-1, 0, 1):
                add(f, n, f"z-index literal: {v} (use a --z-* token)")
            elif prop == "font-family" and "var(" not in v and "inherit" not in v:
                add(f, n, f"font-family literal: {v}")
            elif prop in SPACING:
                for num, unit in num_unit.findall(re.sub(r"var\([^)]*\)", "", v)):
                    if unit == "px" and float(num) in (0.0, 1.0): continue
                    if float(num) == 0: continue
                    add(f, n, f"raw spacing in {prop}: {v}")
                    break

if problems:
    total = sum(len(v) for v in problems.values())
    for f in sorted(problems):
        print(f"{f}  ({len(problems[f])})")
        for m in problems[f][:12]: print(m)
        if len(problems[f]) > 12: print(f"  ... {len(problems[f]) - 12} more")
    print(f"\nglobals check FAILED ({total} problem(s) in {len(problems)} file(s))")
    sys.exit(1)
print("globals check passed")
