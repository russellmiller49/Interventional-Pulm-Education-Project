# Thermal ablation module

Current handoff for `/thermal-ablation`: laser, electrosurgery and argon plasma in the central airway.
It replaced the single-file lab `public/thermal-ablation/index.html` on 2026-12-25. That address now
redirects to the module, and the file is in Git history (`13f97a63`).

## What it is

Twelve guided lessons, a laser lab, an electrosurgery lab, eight practice cases, a 16-question
assessment and a page of numbers and sources. It runs on the shared kit in `src/features/procedure-course/`.

| Part           | Lessons                                                                                           |
| -------------- | ------------------------------------------------------------------------------------------------- |
| Heat and light | What heat does to tissue, Where light goes, Power density, A laser in the airway                  |
| Current        | The circuit through the patient, Cut and coagulate, Snare, probe, knife and forceps, Argon plasma |
| Safely         | Before the pedal, Pacemakers and defibrillators, Gas embolism, Choose the energy                  |

Opening an obstructed airway, cryotherapy, stents and practice in an airway fire belong to
`/therapeutic-bronchoscopy`, which this module links to.

## Where things are

All paths are under `src/features/thermal-ablation/`.

- `content/`: every learner text, check, case and question. `teachingNumbers.ts` is the numbers register
  (`npm run numbers:signoff -- thermal-ablation`), `references.ts` the sources, `labs.ts` the lab goals,
  `verdicts.ts` the sentences the labs say about the tissue. Files that the browser test reads must not
  import from 3D files.
- `engine/`: no 3D. `heatBlock.ts` is a 22 mm wide block of tumor and airway wall that conducts heat,
  boils, chars, scars and pops. `optics.ts` and `photons.ts` say where light of a wavelength goes, from the
  measured absorption of water and blood in `spectrum.ts`. `lasers.ts` holds the eight lasers,
  `generator.ts` the VIO 3 outputs, `device.ts` a pacemaker or defibrillator beside current, and
  `currents.ts` loads the current lines.
- `scene/Bench.tsx`: the block with an instrument over it, used by six lessons and both labs.
  `BodyScene.tsx` shows the patient with current lines, `GasJourney.tsx` the way of a gas bubble.
- `lessons/`, `labs/`: one file each. `lessons/benchKit.tsx` holds the pedal and the readings.
- The airway scenes (laser, snare, choice of energy) use the airway of `/therapeutic-bronchoscopy`.

The body and its current lines are made by the scripts in `scripts/thermal-ablation/` and saved in
`public/thermal-ablation/`. Change the version folder when they change: files are cached for a long time.

## What sets the model

The depth of a lesson is set to published measurements, and `__tests__/engine.test.ts` pins them:

- Contact cautery at 30 W: van Boxem 2000 (human bronchus).
- Near-infrared laser at 20 W: Tong 2017 (dog trachea). The block runs a little deeper, 2.4 and 3.3 mm
  against 1.8 and 2.6 mm after 1 and 2 seconds, because the same constants must also char and vaporize at
  3 mm within 1 to 2 seconds, as Cavaliere and Dumon describe.
- Argon plasma: within 3 mm in bursts of up to 3 seconds.
- Every lab goal is played by a test with a setting that should reach it and with one that should not.

## Checks

- `npx jest src/features/thermal-ablation`: content rules, engine against published depths, both labs.
- `e2e/thermal-ablation.spec.ts`: every lesson and lab, pedal by mouse and keyboard, cases, assessment,
  phone width, no WebGL.
- Evidence (clinical reads, screenshots, calibration scripts):
  `Interventional-Pulm-Local-Data/authoring-imports/module-fact-sheets-2026-12-24/thermal-evidence/`.
  The two fact sheets are next to that folder.

## Owner review

On 2026-12-25 Russell Miller signed the 44 numbers one at a time, agreed with the 16 assessment answers
and the 8 patients, and answered the four questions of the pull request. `numbersSignoff.test.ts` pins
the signed values. A changed value, or a new number, needs a new signature.

This module and therapeutic bronchoscopy both teach the argon tip 1 to 5 mm from the tissue, by the
owner's written decision of the same day. Change them together.

Not reviewed on their own: the checks inside the lessons, the best tool for each lesion
(`content/choose.ts`), the faults in the room, and the order of the first moves in gas embolism.
