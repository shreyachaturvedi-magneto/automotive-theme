#!/usr/bin/env python3
"""Setup for the brand-statement section. Run from the theme root. Safe to run twice.

1. Adds missing tokens to snippets/css-variables.liquid (skips any that exist).
2. Adds the schema labels to locales/en.default.schema.json.
3. Adds the section to the homepage after the product row.
4. Lists any var(--token) the section uses that is not defined anywhere.
"""
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(".")
SECTION = ROOT / "sections/brand-statement.liquid"
CSS_VARS = ROOT / "snippets/css-variables.liquid"
SCHEMA_LOCALE = ROOT / "locales/en.default.schema.json"
INDEX = ROOT / "templates/index.json"

TOKENS = {
    "--text-display": "clamp(2.5rem, 4vw + 1rem, 4rem)",
    "--weight-light": "300",
    "--tracking-display": "-0.025em",
    "--tracking-caps": "0.2em",
    "--measure-heading": "11ch",
    "--measure-body": "28rem",
    "--media-card-width": "25rem",
    "--glow-size": "18rem",
    "--motion-lift": "1rem",
    "--motion-parallax": "4rem",
    "--motion-rotate": "120deg",
}

LABELS = {
    "name": "Brand statement",
    "content": "Content",
    "heading": "Heading",
    "text": "Text",
    "button_label": "Button label",
    "button_link": "Button link",
    "media": "Media",
    "image": "Image",
    "video": "Video",
    "video_info": "Plays muted on a loop. Used instead of the image when set.",
    "caption": "Caption",
    "spin_media": "Rotate media on scroll",
    "spin_media_info": "Best for cut-out part images such as rotors or wheels.",
    "motion": "Motion",
    "sticky_scroll": "Pin section while scrolling",
    "sticky_scroll_info": "Words light up as the visitor scrolls. Mobile always uses a simple reveal.",
    "scroll_length": "Scroll length",
    "show_glow": "Show cursor glow",
}


def defined_vars(text):
    return set(re.findall(r"(--[\w-]+)\s*:", text))


def need(path):
    if not path.exists():
        sys.exit(f"Missing {path}. Run this from the theme root and copy the section first.")


for p in (SECTION, CSS_VARS, SCHEMA_LOCALE, INDEX):
    need(p)

# 1. Tokens
css = CSS_VARS.read_text(encoding="utf-8")
new = {k: v for k, v in TOKENS.items() if k not in defined_vars(css)}
if new:
    end = css.rfind("{% endstyle %}")
    if end == -1:
        sys.exit("Could not find {% endstyle %} in snippets/css-variables.liquid")
    block = "  /* Brand statement and shared motion tokens */\n  :root {\n"
    block += "".join(f"    {k}: {v};\n" for k, v in new.items())
    block += "  }\n"
    css = css[:end] + block + css[end:]
    CSS_VARS.write_text(css, encoding="utf-8")
print(f"tokens: added {len(new)}, skipped {len(TOKENS) - len(new)} that already existed")

# 2. Locale labels
data = json.loads(SCHEMA_LOCALE.read_text(encoding="utf-8"))
group = data.setdefault("sections", {}).setdefault("brand_statement", {})
added = 0
for k, v in LABELS.items():
    if k not in group:
        group[k] = v
        added += 1
SCHEMA_LOCALE.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"locale: added {added} labels")

# 3. Homepage
index = json.loads(INDEX.read_text(encoding="utf-8"))
sections = index.setdefault("sections", {})
order = index.setdefault("order", [])
if any(s.get("type") == "brand-statement" for s in sections.values()):
    print("homepage: already has a brand statement, left as is")
else:
    sections["brand-statement"] = {"type": "brand-statement", "settings": {}}
    pos = order.index("product_row") + 1 if "product_row" in order else len(order)
    order.insert(pos, "brand-statement")
    INDEX.write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("homepage: added after the product row")

# 4. Undefined variables
section_text = SECTION.read_text(encoding="utf-8")
known = defined_vars(css) | defined_vars(section_text)
used = set(re.findall(r"var\((--[\w-]+)", section_text))
missing = sorted(used - known)
if missing:
    print("UNDEFINED tokens used by the section (send these to Claude):")
    for name in missing:
        print("  " + name)
else:
    print("variables: every token the section uses is defined")
