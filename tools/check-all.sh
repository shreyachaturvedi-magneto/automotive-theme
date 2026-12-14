#!/usr/bin/env bash
cd "$(dirname "$0")/.." || exit 1
FAIL=0
run() { echo "== $*"; "$@" || FAIL=1; }
run python3 tools/check-files.py
run bash tools/check-tokens.sh
run python3 tools/check-locales.py
run python3 tools/check-vars.py
run python3 tools/check-globals.py
run shopify theme check --fail-level error
[ $FAIL -eq 0 ] && echo "ALL CHECKS PASSED" || { echo "SOME CHECKS FAILED"; exit 1; }
