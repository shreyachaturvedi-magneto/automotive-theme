#!/usr/bin/env python3
"""Setup for the brand-logos section. Run from the theme root. Safe to run twice."""
import json
import pathlib
import re
import sys

SECTION = pathlib.Path("sections/brand-logos.liquid")
CSS_VARS = pathlib.Path("snippets/css-variables.liquid")
SCHEMA_LOCALE = pathlib.Path("locales/en.default.schema.json")
INDEX = pathlib.Path("templates/index.json")

for p in (SECTION, CSS_VARS, SCHEMA_LOCALE, INDEX):
    if not p.exists():
        sys.exit(f"Missing {p}. Run this from ~/Desktop/apex-auto-theme")

LABELS = {
    "name": "Brand logos",
    "heading": "Heading",
    "motion": "Motion",
    "animate": "Scroll logos automatically",
    "animate_info": "Off shows a still, centred row. Visitors with reduced motion always see the still row.",
    "speed": "Speed",
    "speed_info": "Seconds per logo. Higher is slower.",
    "direction": "Direction",
    "direction_left": "Left",
    "direction_right": "Right",
    "pause_on_hover": "Pause on hover",
    "edge_fade": "Fade edges",
    "logos": "Logos",
    "logo_height": "Logo height",
    "gap": "Space between logos",
    "logo_style": "Logo style",
    "style_mono": "Monochrome",
    "style_original": "Original colours",
    "hover_color": "Show original colours on hover",
    "appearance": "Appearance",
    "background": "Background",
    "background_default": "Page",
    "background_surface": "Card",
    "dividers": "Show divider lines",
    "logo": "Logo",
    "image": "Logo image",
    "image_info": "Use a transparent PNG or SVG. Without an image the brand name is shown as text.",
    "brand_name": "Brand name",
    "brand_name_info": "Used as alt text, and shown when there is no image.",
    "link": "Link",
}

# 1. Per-mode token: monochrome logos are black in light mode, white in dark mode
css = CSS_VARS.read_text(encoding="utf-8")
if "--logo-mono-filter" in css:
    print("tokens: already added")
else:
    end = css.rfind("{% endstyle %}")
    if end == -1:
        sys.exit("Could not find {% endstyle %} in snippets/css-variables.liquid")
    block = (
        "  /* Brand logos: monochrome filter per mode */\n"
        "  :root { --logo-mono-filter: grayscale(1) brightness(0); }\n"
        "  :root[data-theme='dark'] { --logo-mono-filter: grayscale(1) brightness(0) invert(1); }\n"
    )
    css = css[:end] + block + css[end:]
    CSS_VARS.write_text(css, encoding="utf-8")
    print("tokens: added --logo-mono-filter (light + dark)")

# 2. Labels
data = json.loads(SCHEMA_LOCALE.read_text(encoding="utf-8"))
group = data.setdefault("sections", {}).setdefault("brand_logos", {})
added = sum(1 for k in LABELS if k not in group)
for k, v in LABELS.items():
    group.setdefault(k, v)
SCHEMA_LOCALE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"locale: added {added} labels")

# 3. Homepage: after testimonials, else at the end
index = json.loads(INDEX.read_text(encoding="utf-8"))
sections, order = index.setdefault("sections", {}), index.setdefault("order", [])
if any(s.get("type") == "brand-logos" for s in sections.values()):
    print("homepage: already has brand logos")
else:
    names = ["Northline", "Vantor", "Kessler", "Ardent", "Torqwell", "Halden", "Stratus", "Corvane"]
    sections["brand-logos"] = {
        "type": "brand-logos",
        "blocks": {f"logo-{i}": {"type": "logo", "settings": {"name": n}} for i, n in enumerate(names, 1)},
        "block_order": [f"logo-{i}" for i in range(1, len(names) + 1)],
        "settings": {},
    }
    after = next((k for k in order if sections.get(k, {}).get("type") == "testimonials"), None)
    order.insert(order.index(after) + 1 if after else len(order), "brand-logos")
    INDEX.write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("homepage: added")

# 4. Undefined variables
src = SECTION.read_text(encoding="utf-8")
defined = set(re.findall(r"(--[\w-]+)\s*:", css)) | set(re.findall(r"(--[\w-]+)\s*:", src))
missing = sorted(set(re.findall(r"var\((--[\w-]+)", src)) - defined)
print("UNDEFINED tokens (send these to Claude): " + ", ".join(missing) if missing else "variables: all defined")
