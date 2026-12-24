#!/bin/bash
# Builds the 3D suite's chest, patient and staff models. A changed model needs a new output folder:
# the old one may be cached. IMAGING_SOURCE_DIR holds the course CT's airway segmentation.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${IMAGING_SOURCE_DIR:?Set IMAGING_SOURCE_DIR to the FluoroView New_patient folder}"
out="${1:-public/peripheral-imaging/anatomy/suite-v1}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
python3 scripts/peripheral-imaging/build-suite-anatomy.py "$work" &
python3 scripts/peripheral-imaging/build-suite-figures.py "$work" &
wait %1 && wait %2
mkdir -p "$out"
node scripts/anatomy-models/compress.mjs "$work/chest.glb" "$out/chest.glb" 0.5 6 3
node scripts/anatomy-models/compress.mjs "$work/patient.glb" "$out/patient.glb" 0.3 4 1.5
node scripts/anatomy-models/compress.mjs "$work/staff.glb" "$out/staff.glb" 0.3 4 1.5
