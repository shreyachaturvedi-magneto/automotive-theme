#!/usr/bin/env bash
set -e
bash tools/check-tokens.sh
python3 tools/check-locales.py
python3 tools/check-vars.py
python3 tools/check-files.py
python3 tools/check-globals.py
for f in locales/*.json config/settings_schema.json; do
  python3 -c "import json,sys;json.load(open('$f'))" || { echo "Invalid JSON: $f"; exit 1; }
done
shopify theme check --fail-level error
echo "VERIFY OK"
