#!/usr/bin/env python3
"""Run from the theme root: python3 tools/check-files.py
Catches the "does not refer to an existing section file" class of upload errors BEFORE uploading:
- every section "type" in templates/*.json and sections/*.json has sections/<type>.liquid
- every {% sections 'group' %} has sections/<group>.json
- every {% render 'x' %} has snippets/x.liquid
- every 'file' | asset_url has assets/<file>
- every {% schema %} block is valid JSON
- no filter inside {% if/elsif/unless %} (a Liquid error theme check misses)
"""
import json, re, glob, os, sys

errors = []

def read(p):
    with open(p, encoding="utf-8") as f:
        return f.read()

def load_json_template(p):
    t = read(p)
    t = re.sub(r"/\*.*?\*/", "", t, flags=re.S)
    t = re.sub(r"^\s*//.*$", "", t, flags=re.M)
    return json.loads(t)

# 1. section types used by JSON templates and section groups
for p in sorted(glob.glob("templates/*.json") + glob.glob("sections/*.json")):
    try:
        data = load_json_template(p)
    except Exception as e:
        errors.append(f"{p}: invalid JSON ({e})"); continue
    for key, sec in (data.get("sections") or {}).items():
        typ = sec.get("type")
        if typ and not os.path.exists(f"sections/{typ}.liquid"):
            errors.append(f"{p}: section '{key}' uses type '{typ}' but sections/{typ}.liquid does not exist")

# 2-5. Liquid references and schema validity
liquid = sorted(glob.glob("sections/*.liquid") + glob.glob("blocks/*.liquid") + glob.glob("snippets/*.liquid")
                + glob.glob("layout/*.liquid") + glob.glob("templates/*.liquid"))
render_re = re.compile(r"\{%-?\s*render\s+'([^']+)'")
sections_re = re.compile(r"\{%-?\s*sections\s+'([^']+)'")
asset_re = re.compile(r"'([^']+\.[A-Za-z0-9]+)'\s*\|\s*asset_(?:url|img_url)")
schema_re = re.compile(r"\{%-?\s*schema\s*-?%\}(.*?)\{%-?\s*endschema\s*-?%\}", re.S)
tag_if_re = re.compile(r"\{%-?\s*(?:if|elsif|unless)\b[^%]*\|")
liq_block_if_re = re.compile(r"^\s*(?:if|elsif|unless)\s.*\|")

for p in liquid:
    t = read(p)
    for name in render_re.findall(t):
        if not os.path.exists(f"snippets/{name}.liquid"):
            errors.append(f"{p}: render '{name}' but snippets/{name}.liquid does not exist")
    for name in sections_re.findall(t):
        if not os.path.exists(f"sections/{name}.json"):
            errors.append(f"{p}: sections '{name}' but sections/{name}.json does not exist")
    for name in asset_re.findall(t):
        if not os.path.exists(f"assets/{name}"):
            errors.append(f"{p}: asset '{name}' does not exist in assets/")
    for m in schema_re.finditer(t):
        try:
            json.loads(m.group(1))
        except Exception as e:
            errors.append(f"{p}: {{% schema %}} is not valid JSON ({e})")
    in_liquid_tag = False
    for n, line in enumerate(t.splitlines(), 1):
        if tag_if_re.search(line):
            errors.append(f"{p}:{n}: filter inside if/elsif/unless (assign to a variable first)")
        if re.search(r"\{%-?\s*liquid\b", line): in_liquid_tag = True
        if in_liquid_tag and liq_block_if_re.search(line):
            errors.append(f"{p}:{n}: filter inside if/elsif/unless in a liquid block")
        if in_liquid_tag and "%}" in line: in_liquid_tag = False

if errors:
    print("\n".join(errors))
    print(f"\nfiles check FAILED ({len(errors)} problem(s))")
    sys.exit(1)
print("files check passed")
