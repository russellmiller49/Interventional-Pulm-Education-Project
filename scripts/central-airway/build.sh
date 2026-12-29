#!/bin/sh
# Rebuilds the central airway model, its painted section and the tree data of the therapeutic module.
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/therapeutic-bronchoscopy/airway/v1
mkdir -p "$work" "$out"
python3 scripts/central-airway/airway_shapes.py
python3 scripts/central-airway/build_airway.py section --out "$work" &
python3 scripts/central-airway/build_airway.py meshes --out "$work"
wait
python3 scripts/central-airway/build_y_stent.py "$work"
node scripts/anatomy-models/compress.mjs "$work/airway.glb" "$out/airway.glb" 0.05 2.0 0.6
node scripts/anatomy-models/compress.mjs "$work/y-stent.glb" "$out/y-stent.glb" 0.05 2.0 0.6
cp "$work/section.webp" "$out/section.webp"
ls -l "$out"
