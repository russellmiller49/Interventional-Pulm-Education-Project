#!/bin/sh
# Rebuilds the lung block of the peripheral ablation module from lung_block.py.
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/peripheral-ablation/block/v1
mkdir -p "$work" "$out"
python3 scripts/peripheral-ablation/build_block.py --out "$work"
node scripts/anatomy-models/compress.mjs "$work/block.glb" "$out/block.glb" 0.03 1.6 0.5
gzip -9 -n -c "$work/volume.bin" > "$out/volume.bin.gz"
ls -l "$out"
