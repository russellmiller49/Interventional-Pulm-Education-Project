import type { Keyframe } from '@/features/procedure-course/stage/pose'

import type { AblationPose } from '../scene/pose'
import type { Look } from '../scene/look'

export interface ProcedureStep {
  id: string
  title: string
  short: string
  /** Seconds the step plays. */
  seconds: number
  look: Look
  /** Number of the cone-beam CT spin that this step takes. */
  spin?: number
  /** Said on the stage. */
  view: string
  does: string[]
  /** What has to be true before the next step. */
  go: string
  keys: Keyframe<AblationPose>[]
}

export const procedureSteps: ProcedureStep[] = [
  {
    id: 'plan',
    title: 'Plan the zone',
    short: 'Plan',
    seconds: 4,
    look: 'open',
    view: 'Thin-section CT: the tumor, a 5 mm shell around it, and the zone that would cover both.',
    does: [
      'Outline the tumor in three planes. Add a shell of 5 to 10 mm.',
      'Name the neighbor on each of the six sides, with its distance.',
      'Choose energy, dose and tip position on paper. Decide now what would make you stop.',
      'Tissue, nodes and tumor-board decision are settled, or will be settled in this session.',
    ],
    go: 'The planned zone covers the shell and touches nothing it should not.',
    keys: [],
  },
  {
    id: 'lung',
    title: 'Open the lung',
    short: 'Lung',
    seconds: 6,
    look: 'cut',
    view: 'Dependent lung has collapsed within minutes of induction. Recruitment opens it.',
    does: [
      'General anesthesia, single-lumen tube, paralysis. Clear secretions.',
      'Recruit, then hold PEEP. Keep FiO₂ under 1.0 if oxygenation allows.',
      'Rehearse one inspiratory hold with the anesthesiologist: every spin will use it.',
    ],
    go: 'The lung is open and the hold is agreed.',
    keys: [
      { at: 0.15, pose: { collapse: 1.95, moveY: -6, moveZ: -3 } },
      { at: 0.8, pose: { collapse: 0, moveY: 0, moveZ: 0 } },
    ],
  },
  {
    id: 'baseline',
    title: 'Baseline spin',
    short: 'Spin 1',
    seconds: 5,
    look: 'cut',
    spin: 1,
    view: 'The tumor is visible where it lies today. Register the target to this scan, not to last week’s.',
    does: [
      'Inspiratory hold with pressure. Wait 5 to 7 seconds, then spin.',
      'Is the tumor visible? Is there new collapse? Has it moved?',
      'Mark the tumor and overlay it on fluoroscopy.',
    ],
    go: 'You can see the whole tumor and the target sits on it.',
    keys: [],
  },
  {
    id: 'navigate',
    title: 'Navigate',
    short: 'Navigate',
    seconds: 6,
    look: 'open',
    view: 'The catheter follows the bronchus and parks facing the tumor.',
    does: [
      'Drive to the last airway that points at the center of the tumor.',
      'Straighten the approach: the applicator cannot turn after it leaves the catheter.',
      'Do not wedge a small airway longer than you must. Blocked airflow makes a heat zone larger.',
    ],
    go: 'The catheter points at the center in two fluoroscopic angles.',
    keys: [
      { at: 0.03, pose: { catheter: 0 } },
      { at: 0.9, pose: { catheter: 1 } },
    ],
  },
  {
    id: 'needle',
    title: 'Needle and tunnel',
    short: 'Spin 2',
    seconds: 7,
    look: 'cut',
    spin: 2,
    view: 'The needle has crossed the airway wall and lies in the tumor.',
    does: [
      'Puncture the wall and pass the needle into the tumor. Blunt applicators need a dilated tunnel.',
      'Spin and prove it on three planes: tool in lesion.',
      'Biopsy now, with rapid cytology, if tissue is still missing.',
    ],
    go: 'Needle in the tumor, no bleeding into the airway, no pneumothorax.',
    keys: [
      { at: 0.05, pose: { needle: 0 } },
      { at: 0.4, pose: { needle: 1 } },
    ],
  },
  {
    id: 'applicator',
    title: 'Place the applicator',
    short: 'Spin 3',
    seconds: 8,
    look: 'cut',
    spin: 3,
    view: 'Orange line: the zone predicted from this tip position. It must pass the shell on every side.',
    does: [
      'Exchange the needle for the applicator without losing the tunnel.',
      'Pull the catheter back so that no metal or plastic sits in the zone.',
      'Spin. Draw the predicted zone from the real tip, then measure its thinnest margin.',
    ],
    go: 'Predicted margin of 5 mm or more all around, with neighbors outside.',
    keys: [
      { at: 0.22, pose: { needle: 0 } },
      { at: 0.24, pose: { applicator: 0 } },
      { at: 0.55, pose: { applicator: 1 } },
    ],
  },
  {
    id: 'energy',
    title: 'Deliver energy',
    short: 'Energy',
    seconds: 9,
    look: 'cut',
    view: 'Microwave, 100 W for 7 minutes. Yellow line: edge of the dead tissue.',
    does: [
      'Small tidal volumes or repeated holds, as agreed.',
      'Watch the tip on intermittent fluoroscopy, and the temperature or impedance.',
      'Stop if the view is lost, if blood fills the airway, or if the tip moves.',
    ],
    go: 'The planned dose is complete.',
    keys: [
      { at: 0.02, pose: { time: 0, halo: 0 } },
      { at: 0.95, pose: { time: 1 } },
    ],
  },
  {
    id: 'wait',
    title: 'Wait 10 minutes',
    short: 'Wait',
    seconds: 6,
    look: 'cut',
    view: 'What a scan would show, minute by minute. Ground glass is still forming, so an early spin reads the margin too thin.',
    does: [
      'Leave the applicator in place: it holds the way back in, and may tamponade the track.',
      'The microwave studies waited 10 minutes. An earlier scan shows less than is there.',
      'Look for bleeding and for a rise in airway pressure.',
    ],
    go: 'Ten minutes have passed.',
    keys: [
      { at: 0.05, pose: { halo: 0 } },
      { at: 0.95, pose: { halo: 1 } },
    ],
  },
  {
    id: 'check',
    title: 'Check spin',
    short: 'Spin 4',
    seconds: 6,
    look: 'cut',
    spin: 4,
    view: 'The first outline of the tumor laid over the new zone. The thinnest side decides.',
    does: [
      'Same breath-hold as the baseline spin.',
      'Register on vessel branch points near the tumor. Overlay the first outline.',
      'Measure the shortest distance on every side, the vessel side first.',
      'Read the pleura for air before you withdraw anything.',
    ],
    go: '5 mm or more on every side: finish. Less: move the applicator and treat again, if a safe position exists.',
    keys: [],
  },
  {
    id: 'finish',
    title: 'Withdraw and look',
    short: 'Finish',
    seconds: 6,
    look: 'open',
    view: 'Applicator out first, then the catheter, with the airway in view.',
    does: [
      'Withdraw slowly and watch the airway for blood for several minutes.',
      'Chest film or ultrasound for pneumothorax after extubation.',
      'Write down energy, dose, number of applications, thinnest margin and its side. Send it to the radiologist.',
      'Tell the patient to call for fever, chest pain, breathlessness or coughing blood, up to three weeks.',
    ],
    go: 'Home the same or the next day in most series.',
    keys: [
      { at: 0.05, pose: { applicator: 1 } },
      { at: 0.45, pose: { applicator: 0 } },
      { at: 0.5, pose: { catheter: 1 } },
      { at: 0.95, pose: { catheter: 0 } },
    ],
  },
]
