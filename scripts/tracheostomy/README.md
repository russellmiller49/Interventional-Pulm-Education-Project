# Tracheostomy assets

`sh scripts/tracheostomy/build.sh` rebuilds everything the lessons show, from one set of shapes:

| Script                | Output                                                                             |
| --------------------- | ---------------------------------------------------------------------------------- |
| `neck_shapes.py`      | The anatomy, as signed-distance functions in millimetres. Nothing is patient data. |
| `build_neck.py`       | `public/tracheostomy/neck/v1/neck.glb` (meshes) and `section.webp` (midline cut)   |
| `build_ultrasound.py` | `public/tracheostomy/ultrasound/v1/`: B-mode sheets for three necks, `frames.json` |

Because all three come from the same functions, a ring, the innominate artery or the isthmus lies at
the same place in the 3D model, in the painted section, on the ultrasound and in the needle trainer.
The meshing, occlusion and GLB code is shared with `scripts/anatomy-models`.

**Frame.** x = patient's left, y = toward the head along the trachea, z = toward the front.
y = 0 is the lower border of the cricoid and z = 0 the axis of the lumen. The center of ring _n_ is at
y = -4 - 6.2 (_n_ - 1). `src/features/tracheostomy/neck/space.ts` repeats these numbers for the
needle trainer and the instruments: change both together.

**Check after a rebuild.** `npx jest src/features/tracheostomy` compares the mesh names with the
structures a learner can pick, and the ultrasound frames with the names on their labels. New output
goes to a new version folder (`v2`), because the old one is cached.

`cover.webp` on the module page is a capture of the lesson "The procedure, step by step" during
the step "Dilate".

`repair_meshy_models.py` and `render_model_audit.py` belong to the older models in
`public/tracheostomy/models/`. No page loads those since the December 2026 rebuild. The manifest in that
folder keeps their sources and the license of the larynx model.
