#!/bin/sh
# Builds the patient of the circuit and cardiac device lessons, and the current paths through them.
#   scripts/thermal-ablation/build.sh [work folder]
set -e
cd "$(dirname "$0")/../.."
work="${1:-$(mktemp -d)}"
out=public/thermal-ablation/body/v1
chest=public/peripheral-imaging/anatomy/suite-v1/chest.glb
blender="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}"
mkdir -p "$work" "$out"
KEEP_MESH=lungs,heart,airways,bones,arteries,veins "$blender" -b --factory-startup \
  -P scripts/anatomy-models/mesh_to_sdf.py -- "$chest" "$work/mesh" 1 2 3
"$blender" -b --factory-startup \
  -P scripts/anatomy-models/mesh_to_sdf.py -- "$chest" "$work/sdf" 1 3 3
python3 scripts/thermal-ablation/body_current.py "$work" "$out"
node scripts/anatomy-models/compress.mjs "$work/body.glb" "$out/body.glb" 0.8 40 6
ls -l "$out"
