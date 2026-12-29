#!/bin/sh
# Rebuilds every generated asset of the tracheostomy module from neck_shapes.py.
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/tracheostomy/neck/v1
mkdir -p "$work" "$out"
python3 scripts/tracheostomy/build_neck.py meshes --out "$work"
node scripts/anatomy-models/compress.mjs "$work/neck.glb" "$out/neck.glb" 0.05 2.2 0.7
python3 scripts/tracheostomy/build_neck.py section --out "$work"
cp "$work/section.webp" "$out/section.webp"
python3 scripts/tracheostomy/build_ultrasound.py --out public/tracheostomy/ultrasound/v1
