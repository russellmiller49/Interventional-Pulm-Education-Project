# Peripheral imaging suite assets

CT-derived teaching context and authored geometry for the peripheral-imaging
course. Source headers, identifiers and local absolute paths are excluded. The
original clinical source files remain outside Git in the primary checkout.

| Asset                          | What it contains                                                                                                                                     |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `anatomy/thorax.glb`           | Four Slicer-derived layers: airways, lungs, ribs/spine and thoracic envelope; embedded Draco geometry                                                |
| `anatomy/suite-v1/chest.glb`   | The chest the 3D suite draws: airways, heart, great vessels, bones and lobes from the same CT (TotalSegmentator plus the course airway segmentation) |
| `anatomy/suite-v1/patient.glb` | Drawn patient: intubated, capped and draped, around the CT                                                                                           |
| `anatomy/suite-v1/staff.glb`   | Drawn bronchoscopist in lead apron, thyroid collar and leaded glasses                                                                                |
| `anatomy/suite-v1/screen.png`  | Projection of this CT shown on the display in the hub picture                                                                                        |
| `anatomy/ct-atlas.png`         | 192³ quantized CT packed into a 16 × 12 PNG atlas, with a baked authored part-solid nodule                                                           |
| `anatomy/dts-projections.png`  | Thirteen parallel projections for each of five authored sweeps, using the same nodule plus a straight tool                                           |
| `anatomy/fluoroview-carm.glb`  | Retained original FluoroView gantry animation; retirement remains an owner decision                                                                  |
| `anatomy/airway-tree.json`     | Centrelines and radii of the airways of the same CT, each branch named trachea to segmental bronchus (LAS mm)                                        |
| `sampling-window.glb`          | Repository-authored sphere and fictional needle side window                                                                                          |
| `imaging-suite.png`            | Text-free 2400 × 1000 room-mode still: bronchoscopist, patient, C-arm, table, beam and monitor cart, on `#061519`; about 450 KB                      |

`manifest.json` records source/output SHA-256 hashes and sizes for every binary
asset. `anatomy/manifest.json` records CT coordinates, quantization, source SHA,
anatomy layers and the nodule parameters. `anatomy/dts.json` records the projection
layout, processing and matching nodule provenance. `room-hero.json` records the
room render's scene sources, CT/airway hashes, camera, layers and tool versions.

The nodule is centered at `[85, -20, -30]` mm in LAS coordinates, with radius 9 mm,
a 4.05 mm core at −350 HU, and a smooth blend into the original surrounding lung.
These are authored teaching values from the physics contract and build parameters,
not a finding in the source CT. A voxel comparison to the contract commit found
495 changed voxels, all inside the nodule; no outside voxel changed. CT and DTS
use that same target density. The CT supplies context, while the analytic
sphere/tool geometry remains the source of exercise feedback.

The suite's C-arm and its stands, the procedure table, the monitor cart and the cone are procedural
components (`src/features/peripheral-imaging/components/suite`). The C-arm's posed source/detector
share `lib/physics.ts` and the original DRR renderer's geometry; everything else is authored housing
around them, not a manufacturer's dimensions. The chest, patient and staff models are built by
`IMAGING_SOURCE_DIR=… npm run imaging:suite-models`. From the CT: the shape and position of the
airways, heart, great vessels, bones and lobes. Drawn: tissue color, cartilage rings, and the whole
patient and staff figure. The patient is drawn around the CT for orientation only: it is not the
source patient's outline. Changed models go in a new `suite-v…` folder, because the old one may be
cached. `thorax.glb` remains the download and the registered navigation map; its airway surface is
the one the sensor marker is placed on. The live monitor canvas supplies the detector texture and the
cart's screen, keeping the view to two WebGL contexts.

Coordinates are millimeters, x left / y anterior / z superior. GLB roots convert
millimeters to meters; the runtime restores the teaching millimeter scale. That frame is
left-handed, so the scene is drawn inside one reflected group (`SCENE_REFLECTION` in
`suiteModel.ts`): from the head of the table the patient's left is on the viewer's left. The
package is approximately 11.8 MiB by file bytes, under the 12 MiB budget. Runtime assets are PNG,
GLB and JSON only; the existing decoder is local at `/fluoroview/draco/`.

Full provenance, interpretation limits, Slicer commands and optional nodule
parameters are in `docs/peripheral-imaging/slicer-assets.md`. Run Slicer in a
separate process, with `IMAGING_SOURCE_DIR` pointing at the original source.
After all exports and Draco compression:

```sh
npx tsx scripts/peripheral-imaging/render-room-hero.ts --screen
npx tsx scripts/peripheral-imaging/write-asset-manifest.ts
npx tsx scripts/peripheral-imaging/verify-nodule-assets.ts
npx jest src/features/peripheral-imaging --runInBand
```

The original FluoroView/SlicerHeart gantry retains its existing licensing; this
package does not present it as newly authored CAD or a new model download.
