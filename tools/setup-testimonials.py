#!/usr/bin/env python3
"""Setup for the testimonials section. Run from the theme root. Safe to run twice."""
import json
import pathlib
import re
import sys

SECTION = pathlib.Path("sections/testimonials.liquid")
CSS_VARS = pathlib.Path("snippets/css-variables.liquid")
SCHEMA_LOCALE = pathlib.Path("locales/en.default.schema.json")
STORE_LOCALE = pathlib.Path("locales/en.default.json")
INDEX = pathlib.Path("templates/index.json")

for p in (SECTION, CSS_VARS, SCHEMA_LOCALE, STORE_LOCALE, INDEX):
    if not p.exists():
        sys.exit(f"Missing {p}. Run this from ~/Desktop/apex-auto-theme")

TOKENS = {"--star-size": "1rem", "--star-size-lg": "1.25rem", "--motion-lift": "1rem"}

SCHEMA_LABELS = {
    "name": "Testimonials",
    "heading": "Heading",
    "rating": "Average rating",
    "rating_info": "Shown large with stars, for example 4.9",
    "summary": "Rating note",
    "badge": "Badge",
    "review": "Review",
    "review_rating": "Stars",
    "quote": "Quote",
    "author": "Name",
    "tag": "Tag",
    "tag_info": "A vehicle or customer type, for example 2019 Honda Civic or Workshop",
}

STORE_STRINGS = {"out_of": "/ 5.0", "rated": "Rated {{ rating }} out of 5"}


def defined(text):
    return set(re.findall(r"(--[\w-]+)\s*:", text))


# Tokens
css = CSS_VARS.read_text(encoding="utf-8")
new = {k: v for k, v in TOKENS.items() if k not in defined(css)}
if new:
    end = css.rfind("{% endstyle %}")
    if end == -1:
        sys.exit("Could not find {% endstyle %} in snippets/css-variables.liquid")
    block = "  /* Testimonials tokens */\n  :root {\n" + "".join(f"    {k}: {v};\n" for k, v in new.items()) + "  }\n"
    css = css[:end] + block + css[end:]
    CSS_VARS.write_text(css, encoding="utf-8")
print(f"tokens: added {len(new)}")

# Locales
for path, group_path, items in (
    (SCHEMA_LOCALE, ("sections", "testimonials"), SCHEMA_LABELS),
    (STORE_LOCALE, ("testimonials",), STORE_STRINGS),
):
    data = json.loads(path.read_text(encoding="utf-8"))
    node = data
    for key in group_path:
        node = node.setdefault(key, {})
    for k, v in items.items():
        node.setdefault(k, v)
    path.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print("locales: updated")

# Homepage: after the spec explorer, else brand statement, else at the end
index = json.loads(INDEX.read_text(encoding="utf-8"))
sections, order = index.setdefault("sections", {}), index.setdefault("order", [])
if any(s.get("type") == "testimonials" for s in sections.values()):
    print("homepage: already has testimonials")
else:
    sections["testimonials"] = {
        "type": "testimonials",
        "blocks": {
            "review-1": {"type": "review", "settings": {}},
            "review-2": {"type": "review", "settings": {
                "quote": "We run six service bays and order daily. The fitment check and wholesale pricing save our writers an hour every morning.",
                "author": "Elena Rostova", "tag": "Workshop"}},
            "review-3": {"type": "review", "settings": {
                "quote": "I tow heavy trailers every weekend and these slotted rotors handle steep grades without a hint of fade. Best upgrade on the truck.",
                "author": "Derek Vance", "tag": "2021 Ford F-150"}},
        },
        "block_order": ["review-1", "review-2", "review-3"],
        "settings": {},
    }
    after = next((k for k in order if sections.get(k, {}).get("type") in ("spec-explorer", "brand-statement")), None)
    order.insert(order.index(after) + 1 if after else len(order), "testimonials")
    INDEX.write_text(json.dumps(index, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print("homepage: added")

# Undefined variables
src = SECTION.read_text(encoding="utf-8")
missing = sorted(set(re.findall(r"var\((--[\w-]+)", src)) - defined(css) - defined(src))
print("UNDEFINED tokens (send these to Claude): " + ", ".join(missing) if missing else "variables: all defined")
