#!/bin/sh
# Rebuilds every generated asset of the rigid bronchoscopy module from head_shapes.py.
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/rigid-bronchoscopy/airway/v1
mkdir -p "$work" "$out"
python3 scripts/rigid-bronchoscopy/build_head.py meshes --out "$work" &
python3 scripts/rigid-bronchoscopy/build_head.py section --out "$work" &
python3 scripts/rigid-bronchoscopy/build_head.py joints --out "$work" &
python3 scripts/rigid-bronchoscopy/build_tools.py --out "$work" &
wait
for name in head bronchi face tools; do
  node scripts/anatomy-models/compress.mjs "$work/$name.glb" "$out/$name.glb" 0.06 2.2 0.7
done
cp "$work/section.webp" "$out/section.webp"
cp "$work/joints.bin" "$out/joints.bin"
ls -la "$out"
