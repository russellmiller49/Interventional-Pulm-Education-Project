#!/usr/bin/env bash
# Rebuilds the shared CT heart: build, simplify and quantize, then add the clip, anchors and manifest.
set -euo pipefail
cd "$(dirname "$0")/../.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python3 scripts/cardiac-assets/build-heart-tissue.py --out "$work/heart.glb"
# Scene units, not millimetres: 2.6 here is 0.11 mm on the heart.
node scripts/anatomy-models/compress.mjs "$work/heart.glb" "$work/small.glb" 2.6 --quantize
node scripts/cardiac-assets/finish-heart-tissue.mjs "$work/small.glb"
npx prettier --write --log-level warn public/models/cardiac/ct-asset-manifest.json
