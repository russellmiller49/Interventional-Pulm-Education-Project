import type { Keyframe } from '@/features/procedure-course/stage/pose'

import { WORK_REST, type WorkPose } from '../scene/workPose'

export interface WorkStep {
  id: string
  title: string
  short: string
  seconds: number
  keys: Keyframe<WorkPose>[]
  actions: string[]
  why: string
  stop?: string
  /** Shown over the picture. */
  note: string
  /** Where to look when the work has moved out of the sequence's own view. */
  view?: WorkView
}

type WorkView = 'cords' | 'trachea' | 'carina' | 'chest'

export interface WorkSequence {
  id: string
  tab: string
  kind: 'tumor' | 'stenosis' | 'object'
  view: WorkView
  rest: WorkPose
  steps: WorkStep[]
}

const spin = (from: number, to: number, turns: number[]): Keyframe<WorkPose>[] =>
  turns.map((roll, i) => ({ at: from + ((to - from) * i) / (turns.length - 1), pose: { roll } }))

export const coring: WorkSequence = {
  id: 'core',
  tab: 'Core a tumor',
  kind: 'tumor',
  view: 'trachea',
  rest: { ...WORK_REST, depth: -76, roll: 180, optic: 11 },
  steps: [
    {
      id: 'read',
      title: 'Read the lesion first',
      short: 'Read',
      seconds: 3,
      keys: [{ at: 1, pose: { depth: -66 } }],
      actions: [
        'Suction until you see its base and its edges.',
        'Growing from the wall, pressing from outside, or both? Coring does nothing for pure compression.',
        'Find the lumen beyond it and the long axis of the airway. Keep the barrel parallel to that axis.',
      ],
      why: 'Tumor that fills the lumen has often grown into the wall, and then there is no clean plane to follow. Axis and view protect the wall.',
      stop: 'Vessels on the surface, a tumor wider than the barrel, or brisk bleeding at the biopsy: coagulate first, once oxygen is down to 40%.',
      note: 'Tumor on the right wall, open lumen beside it',
    },
    {
      id: 'base',
      title: 'Set the lip at the base',
      short: 'Lip',
      seconds: 4,
      keys: [
        { at: 0.6, pose: { roll: 270 } },
        { at: 1, pose: { depth: -51 } },
      ],
      actions: [
        'Turn the lip to the side of the tumor.',
        'Bring it to the upper edge of the base, between tumor and wall.',
      ],
      why: 'In a series of patients treated by coring alone, bleeding came mostly when the barrel cut into tumor and not around it.',
      note: 'Lip between tumor and wall',
    },
    {
      id: 'core',
      title: 'Corkscrew with gentle pressure',
      short: 'Corkscrew',
      seconds: 6,
      keys: [
        ...spin(0, 0.85, [270, 330, 262, 340, 266, 330, 270]),
        { at: 0.2, pose: { depth: -49, optic: 15 } },
        { at: 0.85, pose: { depth: -42, optic: 19 } },
        { at: 0.4, pose: { freed: 0.15 } },
        { at: 1, pose: { freed: 1, blood: 0.35 } },
      ],
      actions: [
        'Turn back and forth and advance a few millimeters at a time.',
        'Keep both the rim and the lumen beyond in the picture.',
      ],
      why: 'Rotation lets a blunt edge separate tissue that a straight push would tear.',
      stop: 'You lose the rim or the lumen, or resistance rises without progress. Draw back until you see both.',
      note: 'The barrel shears the tumor off the wall',
    },
    {
      id: 'take',
      title: 'Take it out before it falls',
      short: 'Remove',
      seconds: 6,
      keys: [
        { at: 0.01, pose: { bite: 1 } },
        { at: 0.3, pose: { forceps: 14 } },
        { at: 0.45, pose: { bite: 0.25 } },
        { at: 0.5, pose: { carried: 0 } },
        { at: 0.75, pose: { optic: 19 } },
        { at: 1, pose: { forceps: -60, carried: 160, blood: 0.7, optic: 11 } },
      ],
      actions: [
        'Grasp it with forceps, or freeze it with a cryoprobe.',
        'Draw it through the barrel.',
      ],
      why: 'A loose piece that drops into the good lung leaves the patient with no lung at all.',
      note: 'Forceps carry the specimen up the barrel',
    },
    {
      id: 'press',
      title: 'Cover the base and hold',
      short: 'Compress',
      seconds: 6,
      keys: [
        { at: 0.01, pose: { bite: 0, blood: 1 } },
        { at: 0.35, pose: { depth: -30, roll: 270 } },
        { at: 0.8, pose: { blood: 0.12 } },
        { at: 1, pose: { blood: 0 } },
      ],
      actions: [
        'Bleeding: slide the barrel over the base and press.',
        'Hold for at least 3 minutes by the clock. Suction meanwhile.',
      ],
      why: 'The side of the barrel is the fastest compress you have, and the patient is ventilated all the while.',
      stop: 'Still bleeding after that: cold saline, dilute epinephrine, then heat, with oxygen at 40% or less.',
      note: 'The side of the barrel compresses the base',
    },
    {
      id: 'inspect',
      title: 'Clear both sides and look again',
      short: 'Inspect',
      seconds: 4,
      keys: [{ at: 1, pose: { depth: -34, roll: 180 } }],
      actions: [
        'Coagulate the base if it oozes.',
        'Flexible scope through the barrel: clear blood and pus from the airways beyond, then from the other lung.',
      ],
      why: 'The goal is an open airway, not a clean wall. In the AQuIRE registry success meant a lumen of more than half of normal.',
      note: 'Open airway, clean lumen',
    },
  ],
}

export const dilation: WorkSequence = {
  id: 'dilate',
  tab: 'Dilate a stenosis',
  kind: 'stenosis',
  view: 'trachea',
  rest: { ...WORK_REST, depth: -72, roll: 180, optic: 11 },
  steps: [
    {
      id: 'measure',
      title: 'Measure it, then choose the tool',
      short: 'Measure',
      seconds: 3,
      keys: [{ at: 1, pose: { depth: -60 } }],
      actions: [
        'Compare the opening with the barrel or with open forceps.',
        'Under about 5 mm: telescope tip, a small dilator or a balloon first. Over 5 mm: the barrel itself.',
      ],
      why: 'A barrel forced into a hole half its size tears the wall instead of stretching the scar.',
      note: 'Scar ring in the mid-trachea',
    },
    {
      id: 'balloon',
      title: 'Lay the balloon across it',
      short: 'Balloon',
      seconds: 3,
      keys: [
        { at: 0.1, pose: { balloon: 0.05 } },
        { at: 1, pose: { balloon: 0.08, depth: -57 } },
      ],
      actions: [
        'Pre-oxygenate, and tell anesthesia that the airway is about to close.',
        'Center the balloon on the ring. Stop the jet.',
      ],
      why: 'Inflated, the balloon is a plug. A jet behind it has nowhere to go.',
      note: 'Folded balloon across the ring',
    },
    {
      id: 'inflate',
      title: 'Inflate for 30 to 60 seconds',
      short: 'Inflate',
      seconds: 5,
      keys: [
        { at: 0.6, pose: { balloon: 1 } },
        { at: 0.15, pose: { opened: 0 } },
        { at: 0.75, pose: { opened: 0.8 } },
      ],
      actions: ['Watch the waist in the balloon give way.', 'Watch the clock and the saturation.'],
      why: 'A balloon pushes outward only. A barrel also drags along the wall.',
      stop: 'Saturation falls: deflate. You can always inflate again.',
      note: 'Airway closed while the balloon is up',
    },
    {
      id: 'barrel',
      title: 'Follow with the barrel',
      short: 'Barrel',
      seconds: 6,
      keys: [
        { at: 0.25, pose: { balloon: 0 } },
        { at: 0.3, pose: { depth: -57 } },
        ...spin(0.3, 0.95, [180, 235, 150, 225, 160, 180]),
        { at: 0.95, pose: { depth: -24, opened: 1 } },
      ],
      actions: [
        'Deflate, ventilate, look for a tear.',
        'Turn the barrel gently through the ring. Go up one size at a time.',
      ],
      why: 'The barrel gives you feel and keeps ventilation going. No study has shown that one method keeps the airway open longer.',
      stop: 'It will not pass. Make a few radial cuts in the scar, dilate again, and use no force.',
      note: 'The barrel passes through the opened ring',
    },
  ],
}

export const retrieval: WorkSequence = {
  id: 'object',
  tab: 'Bring out a peanut',
  kind: 'object',
  view: 'carina',
  rest: { ...WORK_REST, depth: -30, roll: 180, optic: 11, object: 34 },
  steps: [
    {
      id: 'approach',
      title: 'Stop short of it',
      short: 'Approach',
      seconds: 5,
      keys: [
        { at: 0.35, pose: { yaw: -16 } },
        { at: 1, pose: { depth: 12 } },
      ],
      actions: [
        'Head to the left, barrel into the right main bronchus.',
        'Stop a few millimeters above the object. Suction only what lies in front of it.',
        'Swollen, bleeding mucosa: a little dilute epinephrine.',
      ],
      why: 'Pushed deeper, it leaves the reach of the barrel.',
      note: 'Peanut in the bronchus intermedius',
    },
    {
      id: 'grasp',
      title: 'Open the jaws around it',
      short: 'Grasp',
      seconds: 5,
      keys: [
        { at: 0.01, pose: { forceps: -18 } },
        { at: 0.2, pose: { optic: 14 } },
        { at: 0.25, pose: { forceps: 2 } },
        { at: 0.45, pose: { bite: 1 } },
        { at: 0.75, pose: { forceps: 23 } },
        { at: 1, pose: { bite: 0.62 } },
      ],
      actions: [
        'Open the forceps fully before they reach it, then pass them on either side.',
        'Smooth jaws for something round, toothed jaws for something sharp or uneven.',
        'Hold a peanut; do not crush it.',
      ],
      why: 'Closed jaws act as a ramrod. A crushed peanut becomes ten foreign bodies.',
      note: 'Jaws on either side of the peanut',
    },
    {
      id: 'draw',
      title: 'Draw it to the rim',
      short: 'Draw back',
      seconds: 4,
      keys: [
        { at: 0.75, pose: { forceps: 5, object: 15, optic: 17 } },
        { at: 1, pose: { forceps: 4, object: 14 } },
      ],
      actions: [
        'Small enough: into the barrel and out.',
        'Too large: hold it against the rim. The barrel limits the tool, not the object.',
      ],
      why: 'Held at the rim, it is shielded by the lip and cannot swing against the cords.',
      note: 'Held at the rim',
    },
    {
      id: 'together',
      title: 'Withdraw everything as one',
      short: 'Withdraw',
      seconds: 6,
      keys: [
        { at: 0.35, pose: { depth: -8, object: -6 } },
        { at: 0.45, pose: { yaw: 0 } },
        { at: 1, pose: { depth: -112, object: -110 } },
      ],
      view: 'cords',
      actions: [
        'Barrel, forceps and object leave together, with the cords relaxed.',
        'Have the next barrel and Magill forceps ready.',
      ],
      why: 'Most objects are lost at the cords.',
      stop: 'It slips and blocks the trachea: this is the one time to push. Move it down into one main bronchus and ventilate the other lung.',
      note: 'Barrel, forceps and peanut as one',
    },
    {
      id: 'again',
      title: 'Go back in and look again',
      short: 'Look again',
      seconds: 4,
      keys: [
        { at: 0.01, pose: { forceps: -40, bite: 0, object: -400, optic: 11 } },
        { at: 0.5, pose: { depth: -30 } },
        { at: 1, pose: { depth: -20 } },
      ],
      actions: [
        'Inspect the whole tree for fragments or a second object.',
        'Suction the pus that was trapped behind it.',
      ],
      why: 'A retained fragment looks like treatment failure a month later.',
      note: 'Every bronchus inspected',
    },
  ],
}
