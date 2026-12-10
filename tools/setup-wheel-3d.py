#!/usr/bin/env python3
"""Setup for the 3D wheel in the brand statement. Run from the theme root. Safe to run twice.

1. Downloads three.js r128 into assets/three.min.js (self-hosted, no CDN at runtime).
2. Adds the wheel colour tokens to snippets/css-variables.liquid.
3. Adds the new editor labels to locales/en.default.schema.json.
"""
import json
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(".")
THREE = ROOT / "assets/three.min.js"
CSS_VARS = ROOT / "snippets/css-variables.liquid"
SCHEMA_LOCALE = ROOT / "locales/en.default.schema.json"
THREE_URL = "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"

TOKENS = {
    "--wheel-gunmetal": "#6b7176",
    "--wheel-black": "#1b1d1f",
    "--wheel-bronze": "#8a6a3f",
    "--wheel-silver": "#b9bec2",
    "--wheel-dark": "#0d0e0f",
    "--wheel-cap-ring": "#9aa0a5",
    "--wheel-env-1": "#ffffff",
    "--wheel-env-2": "#9aa3aa",
    "--wheel-env-3": "#2a2e32",
    "--wheel-env-4": "#6d7479",
}

LABELS = {
    "media_3d": "Show 3D wheel",
    "media_3d_info": "Loads a 3D model on tablets and desktops. Phones and reduced-motion visitors see the drawing.",
    "wheel_finish": "Wheel finish",
    "finish_gunmetal": "Gunmetal",
    "finish_black": "Matte black",
    "finish_bronze": "Bronze",
    "finish_silver": "Silver",
}

for p in (CSS_VARS, SCHEMA_LOCALE):
    if not p.exists():
        sys.exit(f"Missing {p}. Run this from the theme root.")

# 1. three.js
if THREE.exists():
    print("three.js: already in assets")
else:
    urllib.request.urlretrieve(THREE_URL, THREE)
    print(f"three.js: downloaded ({THREE.stat().st_size // 1024} KB)")

# 2. Tokens
css = CSS_VARS.read_text(encoding="utf-8")
defined = set(re.findall(r"(--[\w-]+)\s*:", css))
new = {k: v for k, v in TOKENS.items() if k not in defined}
if new:
    end = css.rfind("{% endstyle %}")
    if end == -1:
        sys.exit("Could not find {% endstyle %} in snippets/css-variables.liquid")
    block = "  /* 3D wheel colours */\n  :root {\n"
    block += "".join(f"    {k}: {v};\n" for k, v in new.items())
    block += "  }\n"
    CSS_VARS.write_text(css[:end] + block + css[end:], encoding="utf-8")
print(f"tokens: added {len(new)}")

# 3. Labels
data = json.loads(SCHEMA_LOCALE.read_text(encoding="utf-8"))
group = data.setdefault("sections", {}).setdefault("brand_statement", {})
added = sum(1 for k in LABELS if k not in group)
for k, v in LABELS.items():
    group.setdefault(k, v)
SCHEMA_LOCALE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"locale: added {added} labels")
