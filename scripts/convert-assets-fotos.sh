#!/usr/bin/env bash
# Convierte JPG de assets del editor a PNG en public/*/fotos (mismo slug que portadas).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ASSETS="${CURSOR_ASSETS:-$ROOT/../.cursor/projects/Users-jessicapopoca-Projects-blue-pos/assets}"
POUT="$ROOT/public/productos/fotos"
COUT="$ROOT/public/combos/fotos"
mkdir -p "$POUT" "$COUT"

for f in "$ASSETS"/*.jpg; do
  [ -f "$f" ] || continue
  base=$(basename "$f" .jpg)
  case "$base" in
    kit-ritual-matcha|latte-y-mochi|ritual-gongfu)
      dest="$COUT/$base.png"
      ;;
    *)
      dest="$POUT/$base.png"
      ;;
  esac
  sips -s format png "$f" --out "$dest" >/dev/null
  echo "✓ $dest"
done