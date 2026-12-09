#!/usr/bin/env bash
set -e
bash tools/check-tokens.sh
for f in locales/*.json config/settings_schema.json; do
  python3 -c "import json,sys;json.load(open('$f'))" || { echo "Invalid JSON: $f"; exit 1; }
done
shopify theme check --fail-level error
echo "VERIFY OK"
