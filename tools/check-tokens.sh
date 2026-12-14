#!/usr/bin/env bash
# Fails if raw colours, font sizes in px/rem, or timing values appear outside the token files.
cd "$(dirname "$0")/.." || exit 1
FILES=$(find . -type f \( -name '*.liquid' -o -name '*.css' -o -name '*.js' -o -name '*.json' \) \
  ! -path './config/settings_schema.json' ! -path './config/settings_data.json' \
  ! -path './snippets/css-variables.liquid' ! -path './locales/*' ! -path './tools/*' ! -name '*.min.js')
BAD=0
check() { # label, regex
  OUT=$(grep -nE "$2" $FILES 2>/dev/null)
  if [ -n "$OUT" ]; then echo "== $1"; echo "$OUT"; BAD=1; fi
}
check "hex colours"        '#[0-9a-fA-F]{3,8}\b'
check "rgb/hsl colours"    '(rgba?|hsla?)\('
check "font-size literals" 'font-size:[^;]*[0-9](px|rem|em)'
check "time literals"      '(transition|animation)[^;]*[0-9.]+m?s'
check "font-family names"  'font-family:[^;]*(Inter|Arial|Helvetica|Georgia)'
[ $BAD -eq 0 ] && echo "token check passed" || { echo "token check FAILED"; exit 1; }
