#!/bin/sh
# Rebuilds every generated asset of the thoracoscopy simulator from chest_shapes.py.
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/medical-thoracoscopy/v1
mkdir -p "$work" "$out"
for part in space body textures; do python3 scripts/medical-thoracoscopy/build_chest.py $part --out "$work"; done
node scripts/anatomy-models/compress.mjs "$work/chest.raw.glb" "$out/chest.glb" 0.12 4 1.2
node scripts/anatomy-models/compress.mjs "$work/body.raw.glb" "$out/body.glb" 0.35 6 2.5
cp "$work"/*.webp "$work/fields.bin" "$work/fields.json" "$work/surface.json" "$out/"
