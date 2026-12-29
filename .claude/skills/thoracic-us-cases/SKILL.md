---
name: thoracic-us-cases
description: >-
  Extend this project's thoracic ultrasound simulator
  (src/features/pleural-ultrasound-simulator, page /pleural-procedures/pleural-ultrasound-simulator):
  add a patient or a pathology, a lesson or a case, a tissue, a probe, or tune how the B-mode image,
  M-mode, breathing or needle looks. Use it whenever the user mentions adding a patient, case or
  structure to the ultrasound simulator, the ultrasound image looking wrong, or its anatomy package
  (scripts/pleural-ultrasound-simulator). It says which file owns what, how to rebuild the anatomy,
  how to check the image without trusting the browser pane, and the pitfalls already met.
---

# Thoracic ultrasound simulator

One adult CT gives the chest. Each patient is that chest with pathology built into its own pleural
spaces. The image is computed on the GPU from label volumes; the goals, names, measurements and
needle events are read from the **same volumes** on the CPU, so what the learner is told always
matches what is on the screen, and all of it can be tested in jest without a GPU.

An older engine (`src/features/thoracic-ultrasound-simulator`: single case, frame atlas, worker) was
removed on 2026-12-23. Its last commit is `b4c42739`.

## Where things live

| Concern                                                             | File (under `src/features/pleural-ultrasound-simulator/`) |
| ------------------------------------------------------------------- | --------------------------------------------------------- |
| Tissue codes and names                                              | `engine/tissue.ts` (codes also in `scripts/…/cases.py`)   |
| Probes, image layout, probe pose math                               | `engine/geometry.ts`                                      |
| Breathing, lung sliding, organ travel                               | `engine/motion.ts`, mirrored in `engine/shaders.ts`       |
| How each tissue scatters and absorbs; echo, shadow, speckle, M-mode | `engine/shaders.ts`, driven by `engine/renderer.ts`       |
| What the probe sees (CPU)                                           | `engine/sampler.ts`, `engine/readout.ts`                  |
| Needle path and events                                              | `engine/needle.ts`                                        |
| Patients (label, fluid look, wetness, position)                     | `content/patients.ts`                                     |
| Starting and target probe positions                                 | `content/views.ts`                                        |
| When a scanning step is met                                         | `content/goals.ts`, `state/judge.ts`                      |
| Lessons, cases, sources                                             | `content/lessons.ts`, `cases.ts`, `sources.ts`            |
| Clinical numbers awaiting or holding a signature                    | `content/teachingNumbers.ts`                              |
| Live state (probe, breath, freeze, calipers, needle)                | `state/scanner.ts`                                        |
| 3D patient, image, controls, lesson panel                           | `components/`                                             |

| Anatomy build                            | File (under `scripts/pleural-ultrasound-simulator/`) |
| ---------------------------------------- | ---------------------------------------------------- |
| CT + segmentation → chest masks          | `anatomy.py`                                         |
| Pathology in each pleural space          | `cases.py` (`CASES`, `Side`)                         |
| Volumes, distance fields, `anatomy.json` | `build.py`                                           |
| Surfaces for the 3D view                 | `surfaces.py`, `pack-surfaces.mjs`                   |

The CT and segmentation are read in place from Local-Data. Never copy them, or any CT intensity,
into the repo.

## Adding a patient

1. Add a `Case` to `CASES` in `cases.py`: fluid level, how far fluid holds the lung off the wall and
   the diaphragm, depth of airless lung, air, nodules, ascites.
2. Rebuild (about 30 seconds): `python3 scripts/pleural-ultrasound-simulator/build.py`. The volumes
   are served as immutable for a year, so **after a release write to the next version folder** (see
   the note at the top of `build.py`) instead of over the released one.
3. Add the id to `PatientId` and `PATIENTS`, then views, then the lesson or case that uses it.
4. Run the tests below. `patients.test.ts` checks that every target view meets its goal at both ends
   of the breath, that no starting view already meets it, and that a needle has a safe path wherever
   a step asks for one.

A new tissue needs a code in both `cases.py` and `engine/tissue.ts`, how it scatters and absorbs in `engine/shaders.ts`, and a name.

## Checking the work

```bash
npx jest src/features/pleural-ultrasound-simulator
```

Then look at the image. The built-in browser pane throttles animation to about one frame a second
when it is hidden, so motion looks broken there when it is not. Judge motion with Playwright
running headless Chrome on the real GPU (`--use-angle=metal`), which holds the display rate.

Look for: a bright pleural line between two shadowed ribs, equally spaced reverberation lines over
aerated lung, black fluid with brighter tissue behind it, a thin bright diaphragm, clean rib
shadows, seashore grain on M-mode over sliding lung and straight lines over pneumothorax.

## Pitfalls (each was a real bug)

- **The shaders and the CPU sampler must agree.** Change breathing or sliding in both, or the names
  and goals drift away from the picture.
- **A step must not open already met**, and must not be met by the previous view while the probe is
  still gliding. `scanner.place()` clears the live reading for this reason.
- **Orbiting under the patient shows the cut faces** of the trunk; the camera's polar limits prevent
  it.
- **Side and direction words** ("to the left", "toward the head") are easy to flip. The marker side
  is screen left; check a wording change against the running image.
- **Everything needs a keyboard route**: calipers, the M-mode line, the needle and the probe have
  one. Keep it when changing them.
- **jsdom has no WebGL2**: component tests replace the image and the 3D scene, and drive
  `requestAnimationFrame` by hand. Disk-backed helpers live in `testSupport/`, never in `__tests__/`.
- **Clinical numbers** go through `teachingNumbers.ts`. Never fill in `signedBy` or `signedOn`
  without the owner's written decision.
