#!/usr/bin/env python3
"""Run once from the theme root: python3 tools/merge-locales.py
Adds this theme's new translation keys to the locale files without touching existing keys."""
import json

ADD = {
  "locales/en.default.schema.json": {
    "general": {
      "appearance": "Appearance",
      "heading": "Heading",
      "colors_light": "Light mode colours",
      "colors_dark": "Dark mode colours"
    },
    "labels": {
      "default_mode": "Default colour mode",
      "corner_radius": "Corner radius",
      "color_bg": "Page background",
      "color_surface": "Card surface",
      "color_surface_sunken": "Sunken surface",
      "color_surface_tint": "Active / tint surface",
      "color_text": "Text",
      "color_text_muted": "Muted text",
      "color_border": "Border",
      "color_border_strong": "Strong border",
      "color_accent": "Accent (buttons, badges)",
      "color_accent_hover": "Accent hover",
      "color_on_accent": "Text on accent",
      "color_accent_text": "Accent text (links, prices)",
      "color_fits": "Fits",
      "color_fits_container": "Fits container",
      "color_on_fits_container": "Text on fits container",
      "color_doesnt_fit": "Doesn't fit",
      "color_doesnt_fit_container": "Doesn't fit container",
      "color_on_doesnt_fit_container": "Text on doesn't-fit container",
      "color_warning": "Warning (low stock)",
      "color_warning_container": "Warning container",
      "color_on_warning_container": "Text on warning container"
    },
    "options": {
      "default_mode": {
        "system": "Follow visitor's device",
        "light": "Light",
        "dark": "Dark"
      }
    }
  },
  "locales/en.default.json": {
    "accessibility": {
      "theme_toggle": "Switch between light and dark mode"
    }
  },
}

def deep(a, b):
    for k, v in b.items():
        if isinstance(v, dict) and isinstance(a.get(k), dict):
            deep(a[k], v)
        else:
            a[k] = v

for path, extra in ADD.items():
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    deep(data, extra)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print("updated", path)
