#!/bin/bash
# Builds the bedside view's patient, bed and cart. A changed model needs a new output folder: the
# old one may be cached.
set -euo pipefail
cd "$(dirname "$0")/../.."
out="${1:-public/models/cardiohelp-ecmo/bedside-v1}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
python3 scripts/cardiohelp-ecmo/build-bedside.py "$work" patient &
python3 scripts/cardiohelp-ecmo/build-bedside.py "$work" furniture &
wait %1 && wait %2
mkdir -p "$out"
node scripts/anatomy-models/compress.mjs "$work/patient.glb" "$out/patient.glb" 0.35 4 1.5
node scripts/anatomy-models/compress.mjs "$work/furniture.glb" "$out/furniture.glb" 0.3 4 1.5
