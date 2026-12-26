# Therapeutic bronchoscopy module

Current handoff for `/therapeutic-bronchoscopy`. The admin prototype at
`/admin/therapeutic-bronchoscopy` is a separate, older page: see `therapeutic-bronchoscopy.md`.

## What it is

Eleven guided lessons, a debulking simulator with four patients, eight practice cases, a 16-question
assessment and a page of numbers and sources. It runs on the shared kit in
`src/features/procedure-course/`, like rigid bronchoscopy and peripheral ablation.

| Part                  | Lessons                                                                                      |
| --------------------- | -------------------------------------------------------------------------------------------- |
| Before you treat      | Read the obstruction, Plan the treatment, Prevent an airway fire                             |
| Open the airway       | Core and clear, Use heat, Use cold, Dilate a stenosis                                        |
| Keep it open and safe | Place a stent, Treatments that work later, Stop airway bleeding, Complications and follow-up |

Rigid intubation and ventilation through the barrel belong to `/rigid-bronchoscopy` and are not taught
again here. The physics of laser, current and argon belongs to `/thermal-ablation`, which shares the block
of airway wall and the snare scene of this module. `/airway-stent-mechanics` stays as it is. Both are
linked from the module page.

## Where things are

All paths are under `src/features/therapeutic-bronchoscopy/`.

- `course.ts`: lesson list, tabs, cover, the one boundary statement.
- `content/`: every learner text, check, case and question. `teachingNumbers.ts` is the numbers register
  (all rows unsigned: `npm run numbers:signoff -- therapeutic-bronchoscopy`), `sources.ts` the references.
  Content and `sim/patients.ts` must not import from 3D files, not even a type: the browser tests read
  them, and a type check without the cache fails. `airway/scene.ts` and `monitor/vitals.ts` hold the
  shared types, and `__tests__/content.test.ts` guards this.
- `lessons/`: one file per lesson. `AirwayLab.tsx` plays a list of steps, `scenes.ts` sets each scene.
- `airway/`: the cutaway and the bronchoscope view of one airway, the tools, stents, fire and dose.
  `pose.ts` is everything a scene can show, as plain numbers, so any two states blend.
- `tissue/`: tumors as signed distance fields (`tumor.ts`, `grid.ts`), and heat and cold in the airway
  wall (`thermal.ts`: conduction, boiling, freezing, Arrhenius injury), set to published depths.
- `block/`: the cut block of airway wall. `chest/`: lungs, blood between them, the four emergencies.
- `sim/`: the simulator. `session.ts` holds the rules (oxygen washout, bleeding, bites, wall injury,
  stent) without any 3D, and is tested on its own.

The airway, its vessels, the section picture and the Y-stent are made by `scripts/central-airway/`
(`build.sh`, needs Blender) and saved in `public/therapeutic-bronchoscopy/airway/v1/`. Change the
version folder when the model changes: files are cached for a long time.

## Simulator and the older prototype

The simulator does not use the prototype's worker engine. It needs the same tumors, burns and frost as
the lessons, in both views at once, and a bite takes about 1 ms and a new surface 3 to 4 ms on the main
thread. The prototype has a snare and free steering, which the simulator does not, so it was left alone.

## Checks

- `npx jest src/features/therapeutic-bronchoscopy`: content rules, airway geometry, heat against
  published depths, oxygen washout against the bench study, bleeding, simulator rules.
- `e2e/therapeutic-bronchoscopy.spec.ts`: every lesson, the fire, the simulator, cases, assessment,
  phone width, no WebGL.
- Evidence (screenshots, the clinical reader's report and the changes made after it):
  `Interventional-Pulm-Local-Data/authoring-imports/module-fact-sheets-2026-12-24/therapeutic-evidence/`.
  The fact sheet with sources and disagreements is next to that folder.

## Open for the owner

Numbers are unsigned, and keyed answers await review. The questions that need a decision are in one
table in the pull request.
