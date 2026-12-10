#!/usr/bin/env python3
"""Run from the theme root: python3 tools/check-locales.py
Fails if a translation key used in the theme is missing from the locale files.
- "t:group.key" in section/block schemas and settings_schema.json -> locales/en.default.schema.json
- {{ 'group.key' | t }} in Liquid files                           -> locales/en.default.json
"""
import json, re, sys, glob, os

def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)

def has(tree, dotted):
    cur = tree
    for part in dotted.split("."):
        if not isinstance(cur, dict) or part not in cur:
            return False
        cur = cur[part]
    return True

schema_loc = load("locales/en.default.schema.json")
main_loc = load("locales/en.default.json")

schema_files = glob.glob("sections/*.liquid") + glob.glob("blocks/*.liquid") + glob.glob("config/settings_schema.json")
liquid_files = glob.glob("sections/*.liquid") + glob.glob("blocks/*.liquid") + glob.glob("snippets/*.liquid") + glob.glob("layout/*.liquid") + glob.glob("templates/*.liquid")

schema_re = re.compile(r'"t:([A-Za-z0-9_.]+)"')
t_re = re.compile(r"""['"]([A-Za-z0-9_.]+)['"]\s*\|\s*t\b""")

missing = []
for path in schema_files:
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        for key in schema_re.findall(line):
            if not has(schema_loc, key):
                missing.append((path, n, "t:" + key, "en.default.schema.json"))
for path in liquid_files:
    for n, line in enumerate(open(path, encoding="utf-8"), 1):
        for key in t_re.findall(line):
            if not has(main_loc, key):
                missing.append((path, n, key, "en.default.json"))

if missing:
    for path, n, key, where in sorted(set(missing)):
        print(f"{path}:{n}  {key}  (missing in {where})")
    print(f"\n{len(set(missing))} missing translation key(s)")
    sys.exit(1)
print("locale check passed")
