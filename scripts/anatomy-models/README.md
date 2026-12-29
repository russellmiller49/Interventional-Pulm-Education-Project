# Anatomy viewer models

Builds the four models on `/learn/anatomy` and `/xr/<slug>` into `public/anatomy-models/v2/`.

| Model        | Output                   | Source                                                      |
| ------------ | ------------------------ | ----------------------------------------------------------- |
| `thoracic-1` | `thoracic-anatomy-1.glb` | `ebus-case-001-segmentation.nrrd` label map                 |
| `thoracic-2` | `thoracic-anatomy-2.glb` | `lymph-node-education.glb` surfaces, TotalSegmentator lobes |
| `y-stent`    | `airway-y-stent.glb`     | `airway-y-stent.glb` surfaces, including its lobes          |
| `te-fistula` | `te-fistula.glb`         | `te-fistula-segmentation-2026-05-25.nrrd` label map         |

A fifth model, `ebus-simulator`, is the anatomy in the EBUS simulator's external and see-through
views. See [EBUS simulator model](#ebus-simulator-model).

The source GLBs and label maps stay in `public/models/` as build inputs. CTs, TotalSegmentator
output and caches are in Local-Data (`raw-assets/anatomy/viewer-models-v2/`).

## Steps

```zsh
B=/Applications/Blender.app/Contents/MacOS/Blender
C=$IP_LOCAL_DATA/raw-assets/anatomy/viewer-models-v2/cache

T=public/models/lymph-node-education.glb; Y=public/models/airway-y-stent.glb
BODY=(aorta arteries heart pulmonary-artery pulmonary-venous-system thyroid veins esophagus airway)
NODES=({2r,2l,4r,4l,5,6,7,10r,10l,11rs,11ri,11l}-lymph-node)
LOBES=(right-upper-lobe right-middle-lobe right-lower-lobe left-upper-lobe left-lower-lobe)
sdf() { $B -b --factory-startup -P scripts/anatomy-models/mesh_to_sdf.py -- "$@" }

# 1. Surface sources to signed-distance grids (thoracic-2 and y-stent only).
#    Arguments: input, output folder, source units per meter, voxel (mm), half-width (voxels), names
export SOURCE_IS_LPS_MM=1 KEEP_MESH=node-labels
sdf $T $C/t2 1000 0.6 8 $BODY
sdf $T $C/t2 1000 0.4 10 $NODES
sdf $T $C/t2 1000 0.5 6 peripheral-blood-vessels node-labels
unset SOURCE_IS_LPS_MM KEEP_MESH
sdf $Y $C/ys 1 0.6 8 $BODY
sdf $Y $C/ys 1 0.35 12 stent
sdf $Y $C/yslow 1 1.5 4 $LOBES

# 2. Build (about 20 s each), then simplify and compress
python3 scripts/anatomy-models/build.py te-fistula
node scripts/anatomy-models/compress.mjs $C/glb/te-fistula.glb public/anatomy-models/v2/te-fistula.glb 0.03
```

Pass `0.05` (mm) as the simplification error for the other three models. The thoracic-2 lobes come
from TotalSegmentator 2.13 (`total` task, `-ml`) run on that CT, saved as `ts/t2_total.nii.gz`. `npx jest src/data/__tests__/printable-models.test.ts` checks that
the registry and the GLBs list the same structures and colors.

## EBUS simulator model

```zsh
E=EBUS-course/apps/web
sdf $E/public/simulator/case-001/models/simplified_sim_model.glb $C/es 1 0.6 10
python3 scripts/anatomy-models/build.py ebus-simulator
node scripts/anatomy-models/compress.mjs $C/glb/ebus-simulator.glb \
  $E/src/features/simulator/models/ebus-anatomy-tissue.glb 0.05 1.6 0.5 --quantize
```

The simulator's ultrasound volume is cut from `simplified_sim_model.glb`, so this model is resurfaced
from those meshes, not from the label map: nodes stay within about 0.3 mm of the source. The heart
carries up to about 1.3 mm of epicardial fat and the airway is drawn at its outer wall. Rebuild it
whenever the source model changes; `tissueModel.test.ts` in the course app checks that the two agree.
It is quantized instead of Draco-compressed because the course app has no Draco decoder, and it is
bundled by Vite, so its file name changes with its content.

## How a surface is made

Each structure becomes a signed-distance field, is smoothed with shrink correction, and is meshed
with normals taken from the field. Touching structures are smoothed as one body and then divided, so
neighbors meet without gaps. Vertex color carries the tissue color and self-occlusion; a small
tiling normal and roughness map carries surface grain.

Model space is patient left / superior / anterior in meters, so every volume uses the same
`patientToModelMatrix`, and `volumeCenterPatientMm` is the CT's center in LPS.

From the CT: structure shape and position, lobes and fissures, the fistula opening, and where
epicardial fat lies. Illustrative: cartilage rings, the membranous wall, surface grain and color.

## GLB conventions the viewer reads

- Node name = segment id. Node `extras.swatch` is the menu and highlight color; `color` in
  `src/data/printable-models.ts` must match it.
- Material `extras.rimOpacity: [facing, grazing, power]` marks a translucent surface.
- `src/lib/anatomy-materials.ts` applies the translucency and the solid cut faces.

Files here ship with the build. `public/models/` does not: it is served from Storage and needs an
upload. Published files are cached as immutable, so put a changed model in a new version folder.
