#!/usr/bin/env bash
# Rebuilds the three Impella pump models.
set -euo pipefail
cd "$(dirname "$0")/../.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python3 scripts/cardiac-assets/build-impella.py "$work"
for name in impella-cp impella-55 impella-rp; do
  node scripts/anatomy-models/compress.mjs "$work/$name.glb" "public/anatomy-models/heart-v1/$name.glb" 0.35 --quantize
done
