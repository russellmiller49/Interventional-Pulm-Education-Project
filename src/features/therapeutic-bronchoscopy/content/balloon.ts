import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

export const webRest: Pose = { ...restPose, cam: -34, ring: 0.62, scar: 1 }

export const webSteps: LabStep[] = [
  {
    id: 'size',
    title: 'Size it up',
    short: 'Size up',
    seconds: 4,
    scope: 'A thin pale ring with a round hole. The cartilage above and below it is intact.',
    keys: [
      { at: 0, pose: { cam: -40 } },
      { at: 1, pose: { cam: -17 } },
    ],
    teach: [
      'Measure three things: length, diameter, and whether the cartilage still holds the wall open.',
      'A simple web is shorter than 1 cm with sound cartilage. This one can be cut and dilated.',
    ],
  },
  {
    id: 'cut',
    title: 'Cut at 12, 3 and 9 o’clock',
    short: 'Cut',
    seconds: 9,
    scope: 'Three short radial cuts. The back wall is left alone: the esophagus lies behind it.',
    keys: [
      { at: 0, pose: { tool: -10, reach: 0, aim: 0, glow: 0 } },
      { at: 0.12, pose: { tool: -3, reach: 4 } },
      { at: 0.14, pose: { glow: 1 } },
      { at: 0.28, pose: { tool: 1.5, reach: 7.6, cuts: 1, ring: 0.57, smoke: 0.4 } },
      { at: 0.3, pose: { glow: 0 } },
      { at: 0.4, pose: { tool: -4, reach: 3, aim: -90 } },
      { at: 0.43, pose: { glow: 1 } },
      { at: 0.56, pose: { tool: 1.5, reach: 7.6, cuts: 2, ring: 0.52, smoke: 0.8 } },
      { at: 0.58, pose: { glow: 0 } },
      { at: 0.68, pose: { tool: -4, reach: 3, aim: 90 } },
      { at: 0.71, pose: { glow: 1 } },
      { at: 0.86, pose: { tool: 1.5, reach: 7.6, cuts: 3, ring: 0.47, smoke: 1 } },
      { at: 0.88, pose: { glow: 0 } },
      { at: 1, pose: { tool: -14, reach: 0, smoke: 1.05 } },
    ],
    teach: [
      'Cut only scar, and leave bridges of mucosa between the cuts. They grow back over the wound.',
      'Never burn or cut the full circle. A ring of raw wall heals as a longer, tighter ring.',
    ],
  },
  {
    id: 'pass',
    title: 'Pass the balloon under vision',
    short: 'Pass balloon',
    seconds: 5,
    scope: 'Wire first, then the balloon, with about 1 cm of it beyond each side of the ring.',
    keys: [
      { at: 0, pose: { tool: HIDDEN, wire: -20, smoke: 0 } },
      { at: 0.4, pose: { wire: 52 } },
      { at: 0.42, pose: { balloon: -46 } },
      { at: 1, pose: { balloon: 0, cam: -30 } },
    ],
    teach: [
      'Give oxygen first: the balloon will block the airway while it is up.',
      'Check with your own eyes that it lies across the stenosis. Blind passage can create a false route.',
    ],
  },
  {
    id: 'inflate',
    title: 'Inflate in steps',
    short: 'Inflate',
    seconds: 9,
    scope: 'Through the clear balloon the wall blanches. The waist gives way at the third size.',
    keys: [
      { at: 0.16, pose: { inflate: 6, ring: 0.44 } },
      { at: 0.34, pose: { inflate: 6, ring: 0.36 } },
      { at: 0.48, pose: { inflate: 6.8 } },
      { at: 0.64, pose: { ring: 0.24 } },
      { at: 0.76, pose: { inflate: 7.6 } },
      { at: 0.95, pose: { ring: 0.09, scar: 0.8 } },
    ],
    teach: [
      'Hold for about 1 minute, up to three times at each size, then go one size up. If the waist gives easily, go up sooner.',
      'Use the pressure printed on the balloon for each diameter.',
    ],
  },
  {
    id: 'look',
    title: 'Look at the wall again',
    short: 'Look again',
    seconds: 6,
    scope: 'A wide lumen with short, shallow tears and a little blood. No fat, no hole.',
    keys: [
      { at: 0.14, pose: { inflate: 1.3 } },
      { at: 0.4, pose: { balloon: -60 } },
      { at: 0.42, pose: { balloon: HIDDEN, wire: HIDDEN, blood: 0.14, scar: 0.55 } },
      { at: 1, pose: { cam: -18 } },
    ],
    teach: [
      'Shallow tears are common: about half of the sessions in one series, and none went through the wall. Accept them and stop at this size.',
      'Fat, a hole, or air under the skin means a full-thickness tear. Stop, keep airway pressure low, and look for a pneumothorax.',
    ],
  },
]

export const complexScene = {
  scope: 'A long pale scar. The side walls have fallen in, so the lumen has the shape of an A.',
}

export const balloonCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'After a tracheostomy, a 55-year-old has a 3 cm stenosis with collapsed cartilage. They are fit for surgery. What comes first?',
  options: [
    {
      text: 'A covered metal stent until an operation date is found',
      why: 'The FDA notice of 2005 advises against metal stents in benign tracheal disease before every other option has been explored, and against using one as a bridge. It can turn an operable stenosis into an inoperable one.',
    },
    {
      text: 'Laser to the whole ring, then the largest balloon',
      why: 'A full ring of burned wall scars down again, and the balloon spends its force on the healthy wall beside the scar.',
    },
    {
      text: 'A surgical opinion on resection',
      why: 'Long stenoses with damaged cartilage usually come back after dilation. Resection can cure them, so ask before anything is done that makes surgery harder. If the patient breathes badly meanwhile, dilate gently.',
    },
    {
      text: 'Dilation every month without further plan',
      why: 'Most complex stenoses recur. Repeated dilation is a bridge to a decision, not the decision.',
    },
  ],
  answer: 2,
}
