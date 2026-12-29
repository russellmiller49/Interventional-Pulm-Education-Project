import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

export const cryoRest: Pose = { ...restPose, cam: -46 }

export const cryoSteps: LabStep[] = [
  {
    id: 'near',
    title: 'Stop short of the tumor',
    short: 'Approach',
    seconds: 5,
    scope: 'Friable tumor fills the right main bronchus. The probe comes in at 3 o’clock.',
    keys: [
      { at: 0, pose: { cam: -46 } },
      { at: 0.55, pose: { cam: -22 } },
      { at: 0.56, pose: { tool: -24, reach: 0 } },
      { at: 1, pose: { tool: -16, reach: 1 } },
    ],
    teach: [
      'Hold the bronchoscope 0.5 to 1 cm above the lesion, with the probe about 4 mm beyond its tip.',
      'Use a rigid barrel or a large tube. The bronchoscope will leave the airway with every piece, so you need a way straight back.',
    ],
  },
  {
    id: 'freeze',
    title: 'Touch tumor, then freeze',
    short: 'Freeze',
    seconds: 6,
    scope: 'Frost spreads from the tip. The probe now holds the tissue around it.',
    keys: [
      { at: 0.2, pose: { tool: -6, reach: 2 } },
      { at: 0.28, pose: { ice: 0.3 } },
      { at: 1, pose: { ice: 5 } },
    ],
    teach: [
      'Put the tip into tumor and freeze for 3 to 15 seconds. Ice grows a few millimeters around it.',
      'Do not touch the wall: healthy mucosa freezes to the probe as well, and tears when you pull.',
    ],
  },
  {
    id: 'pull',
    title: 'Pull everything out together',
    short: 'Pull out',
    seconds: 5,
    scope: 'Bronchoscope, probe and frozen tumor leave as one. Keep the pedal down.',
    keys: [
      { at: 0, pose: { carry: 1, bites: 1, blood: 0 } },
      { at: 0.75, pose: { carry: 1, ice: 5, cam: -112, tool: -96, drawn: 90, blood: 0.5 } },
      { at: 0.76, pose: { tool: HIDDEN, ice: 0, carry: 0 } },
      { at: 1, pose: { cam: -80 } },
    ],
    teach: [
      'The piece is wider than the channel. Pull bronchoscope, probe and tissue out in one movement.',
      'Release the piece in saline. A frozen piece keeps its structure, so it is a good specimen too.',
    ],
  },
  {
    id: 'return',
    title: 'Go straight back in',
    short: 'Back in',
    seconds: 5,
    scope: 'A torn surface that oozes. Look here before you look anywhere else.',
    keys: [
      { at: 0.4, pose: { cam: -22, blood: 0.65 } },
      { at: 1, pose: { cam: -18, blood: 0.18 } },
    ],
    teach: [
      'Expect bleeding: in 225 patients it was mild in 4% and moderate in 8%, and none was severe.',
      'Wedge or press, give iced saline, and have argon plasma ready with the oxygen down.',
    ],
  },
  {
    id: 'again',
    title: 'Repeat until it is open',
    short: 'Repeat',
    seconds: 9,
    scope: 'Piece by piece the bronchus intermedius and its branches come into view.',
    keys: [
      { at: 0, pose: { tool: -16, reach: 1 } },
      { at: 0.1, pose: { tool: 1, reach: 2.5 } },
      { at: 0.26, pose: { ice: 5 } },
      { at: 0.27, pose: { carry: 1, bites: 2, drawn: 0 } },
      { at: 0.44, pose: { carry: 1, ice: 5, cam: -112, tool: -91, drawn: 92 } },
      { at: 0.45, pose: { carry: 0, tool: HIDDEN, ice: 0 } },
      { at: 0.54, pose: { cam: -16 } },
      { at: 0.55, pose: { tool: -12, reach: 1 } },
      { at: 0.62, pose: { tool: 8, reach: 2.5 } },
      { at: 0.74, pose: { ice: 5 } },
      { at: 0.75, pose: { carry: 1, bites: 3, drawn: 0 } },
      { at: 0.9, pose: { carry: 1, ice: 5, cam: -112, tool: -84, drawn: 92, grow: 0.62 } },
      { at: 0.91, pose: { carry: 0, tool: HIDDEN, ice: 0 } },
      { at: 1, pose: { cam: -20, blood: 0.12 } },
    ],
    teach: [
      'Work from the near end toward the lung, and stop when the lumen is open and the pieces get small.',
      'Long lesions do worse. In one series, tumors longer than 2 cm were the ones that stayed closed.',
    ],
  },
]

export const coldUses = [
  {
    name: 'Freeze and pull',
    time: '3–15 s',
    works: 'At once',
    use: 'Tumor in the lumen, blood clot, mucus, foreign bodies that hold water',
  },
  {
    name: 'Freeze and thaw',
    time: '30 s, 3 cycles',
    works: 'Over days',
    use: 'Tumor base, granulation tissue, early cancer in the wall',
  },
  {
    name: 'Spray',
    time: '5–10 s, 2–4 cycles',
    works: 'Mostly over days',
    use: 'A wide surface, in an airway that can vent the gas',
  },
] as const

/** Room for nitrogen to leave between bronchoscope and tube, mm². */
export const ventArea = (tube: number, scope: number) => (Math.PI / 4) * (tube ** 2 - scope ** 2)
export const VENT_MINIMUM = 20

export const coldCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'A patient with stridor has a tracheal tumor that leaves a 4 mm channel. They need 60% oxygen. Which cold treatment can help now?',
  options: [
    {
      text: 'Contact freezing for three 30-second cycles',
      why: 'The tumor would swell first and die over days. In a critical airway that swelling can close the last 4 mm.',
    },
    {
      text: 'Freeze and pull, through a rigid barrel',
      why: 'It removes tumor at once and needs no limit on oxygen. The barrel holds the airway between passes and can press on a bleeding base.',
    },
    {
      text: 'Liquid nitrogen spray above the tumor',
      why: 'Nitrogen expands about 700-fold and needs a way out. Past a 4 mm channel it can be trapped beyond the tumor.',
    },
    {
      text: 'Freeze and pull through a small tube, under moderate sedation',
      why: 'The bronchoscope leaves the airway with each piece. Without a secure airway you may not get back in time if it bleeds.',
    },
  ],
  answer: 1,
}
