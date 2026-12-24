#!/usr/bin/env bash
# Rebuilds the opened aorta and the balloon of the intra-aortic balloon pump view.
set -euo pipefail
cd "$(dirname "$0")/../.."
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
python3 scripts/cardiac-assets/build-iabp-tissue.py "$work"
for name in iabp-aorta iabp-balloon; do
  node scripts/anatomy-models/compress.mjs "$work/$name.glb" "public/anatomy-models/heart-v1/$name.glb" 1.4 --quantize
done
