import type { DecisionOption } from '@/features/procedure-course/course'
import { HIDDEN, type Pose, restPose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import type { LabStep } from '@/features/therapeutic-bronchoscopy/content/steps'

export const snareRest: Pose = { ...restPose, cam: -58, grow: 0.74 }

export const snareSteps: LabStep[] = [
  {
    id: 'stalk',
    title: 'Find the stalk',
    short: 'Stalk',
    seconds: 5,
    scope: 'A smooth round tumor. Pass beside it and look for where it is tied to the wall.',
    keys: [
      { at: 0.5, pose: { cam: -24 } },
      { at: 0.75, pose: { cam: -16, camLeft: 3, camFront: 2 } },
      { at: 1, pose: { cam: -27, camLeft: 0, camFront: 0 } },
    ],
    teach: [
      'A snare is for a tumor on a stalk. If the base is as wide as the tumor, the loop has nothing to close on.',
      'Push the tumor gently with the closed sheath. A stalk lets it swing.',
    ],
  },
  {
    id: 'open',
    title: 'Open the loop on the free side',
    short: 'Open',
    seconds: 5,
    scope: 'Sheath out, then the loop opens in the lumen, away from the stalk.',
    keys: [
      { at: 0, pose: { tool: -24, reach: -4.5, jaws: 0 } },
      { at: 0.4, pose: { tool: -14, reach: -5.5 } },
      { at: 1, pose: { jaws: 1 } },
    ],
    teach: [
      'Push the sheath out until its colored mark is in view, so that current cannot reach the bronchoscope.',
      'Pedal still up. Rehearse the whole movement once.',
    ],
  },
  {
    id: 'over',
    title: 'Slip it over the tumor',
    short: 'Over',
    seconds: 6,
    scope: 'The loop passes over the head and comes to lie around the stalk.',
    keys: [
      { at: 0.7, pose: { reach: 5 } },
      { at: 1, pose: { tool: -11, reach: 5.6 } },
    ],
    teach: [
      'Work the wire down to the stalk, a little above the wall. A loop that lies on the wall cuts the wall.',
    ],
  },
  {
    id: 'close',
    title: 'Close until it holds',
    short: 'Close',
    seconds: 5,
    scope: 'The wire bites. Lifting the tumor pulls the stalk away from the wall.',
    keys: [
      { at: 0.7, pose: { jaws: 0.34, tool: -7.6 } },
      { at: 1, pose: { reach: 4.8 } },
    ],
    teach: [
      'Your assistant closes slowly and stops when you both feel resistance. A fast, hard close cuts cold, and the stalk bleeds.',
      'Lift the tumor toward the lumen before you use current.',
    ],
  },
  {
    id: 'cut',
    title: 'Current and closure together',
    short: 'Cut',
    seconds: 7,
    scope: 'The stalk whitens, then parts. Keep the loop off every other wall.',
    keys: [
      { at: 0.08, pose: { glow: 0 } },
      { at: 0.1, pose: { glow: 1, burn: 0, smoke: 0 } },
      { at: 0.3, pose: { glow: 1, burn: 0.45 } },
      { at: 0.31, pose: { glow: 0 } },
      { at: 0.44, pose: { glow: 0 } },
      { at: 0.45, pose: { glow: 1 } },
      { at: 0.72, pose: { glow: 1, burn: 1, jaws: 0.05, tool: -2 } },
      { at: 0.73, pose: { glow: 0, bites: 1, drawn: 0 } },
      { at: 0.85, pose: { smoke: 1 } },
      { at: 1, pose: { smoke: 0, drawn: 3, tool: -14, reach: 0 } },
    ],
    teach: [
      'Short bursts, closing a little with each one. A mode that takes turns between cutting and coagulating suits a snare.',
      'If the loop will not go through, stop the current. More current on a stuck wire burns the wall.',
    ],
  },
  {
    id: 'retrieve',
    title: 'Get the piece out, then look at the base',
    short: 'Retrieve',
    seconds: 6,
    scope: 'A small, pale, dry base. The piece goes to pathology whole.',
    keys: [
      { at: 0, pose: { tool: HIDDEN, jaws: 0 } },
      { at: 0.65, pose: { drawn: 86, cam: -96 } },
      { at: 0.66, pose: { drawn: 200 } },
      { at: 1, pose: { cam: -14 } },
    ],
    teach: [
      'Catch the tumor at once with forceps, a basket or a cryoprobe. Loose in the airway it can block the good lung.',
      'Check the base for bleeding, and mark the cut end of the stalk for the pathologist.',
    ],
  },
]

export const electrodeUses = [
  {
    name: 'Snare',
    lesion: 'Tumor on a stalk',
    how: 'Around the stalk. Close and activate together.',
    care: 'A broad base: it cannot close',
  },
  {
    name: 'Blunt probe',
    lesion: 'Small base, a bleeding point',
    how: 'Touch, then 1 to 2 seconds. Look, repeat.',
    care: 'Time: every second goes deeper',
  },
  {
    name: 'Knife',
    lesion: 'Thin web',
    how: 'Light touch, under 1 second a cut, at 9, 12 and 3 o’clock.',
    care: 'Not at 6 o’clock: no cartilage there',
  },
  {
    name: 'Hot forceps',
    lesion: 'A piece you want in the pathology jar',
    how: 'Close, lift, a brief burst.',
    care: 'Bleeding, no less than with cold forceps',
  },
] as const

export const electrodeCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You hold a blunt probe on the base of a tumor at 30 W. The surface turned white after 1 second. What does a further 4 seconds add?',
  options: [
    {
      text: 'Nothing: white tissue no longer conducts',
      why: 'Coagulated tissue still conducts until it is dry. Current goes on spreading into the wall.',
    },
    {
      text: 'Depth: enough to reach cartilage',
      why: 'In patients, necrosis went from 0.2 mm at 1 second to 1.9 mm at 5, with damaged cartilage from 3 seconds on.',
    },
    {
      text: 'Width only, because the probe is blunt',
      why: 'The burn does widen. It also deepens, and depth is what costs you cartilage.',
    },
    {
      text: 'A stronger seal without added risk',
      why: 'Vessels at the surface are closed already. The rest of the time goes into the wall.',
    },
  ],
  answer: 1,
}
