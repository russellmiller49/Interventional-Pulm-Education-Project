import type { DecisionOption } from '@/features/procedure-course/course'
import { HIDDEN, type Pose, restPose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import type { LabStep } from '@/features/therapeutic-bronchoscopy/content/steps'

export const laserRest: Pose = { ...restPose, cam: -78, barrel: -60, scope: 0 }

/** A pulse of light between two moments of a step. */
const pulse = (from: number, to: number, burn: number) => [
  { at: from - 0.005, pose: { glow: 0 } },
  { at: from, pose: { glow: 1, burn: burn - 1 } },
  { at: to, pose: { glow: 1, burn } },
  { at: to + 0.005, pose: { glow: 0 } },
]

export const laserSteps: LabStep[] = [
  {
    id: 'lumen',
    title: 'Find the airway beyond the tumor',
    short: 'Look past',
    seconds: 5,
    scope: 'Tumor fills most of the trachea. The dark crescent is the only way on.',
    keys: [
      { at: 0, pose: { cam: -78 } },
      { at: 0.8, pose: { cam: -35, barrel: -46 } },
    ],
    teach: [
      'You need to know where the lumen goes before you burn. If you cannot see it, or show it with a small bronchoscope or on CT, do not fire.',
      'Ask what lies behind each wall. Esophagus: behind the trachea and the left main bronchus. Innominate artery: in front of the trachea. Pulmonary artery: in front of both main bronchi. Aortic arch: above the left one.',
    ],
  },
  {
    id: 'aim',
    title: 'Line the fiber up with the airway',
    short: 'Aim',
    seconds: 5,
    scope:
      'Fiber in view, aiming light on tumor. Oxygen is at 40% or less, and everyone wears goggles.',
    keys: [
      { at: 0.05, pose: { tool: -38, reach: 1 } },
      { at: 0.9, pose: { tool: -24, reach: 5, aim: 0 } },
    ],
    teach: [
      'Put the fiber well beyond the bronchoscope, at least 4 mm, and hold it about 1 cm from the tumor.',
      'Fire along the airway, never straight at the wall. A beam that misses then travels down the lumen.',
    ],
  },
  {
    id: 'coagulate',
    title: 'Pulse, move, pulse',
    short: 'Coagulate',
    seconds: 10,
    scope: 'Each pulse leaves a pale, shrunken patch. Suction clears the smoke between pulses.',
    keys: [
      ...pulse(0.05, 0.13, 1),
      { at: 0.14, pose: { reach: 5, aim: 0 } },
      { at: 0.24, pose: { reach: 4.4, aim: 75 } },
      ...pulse(0.25, 0.33, 2),
      { at: 0.34, pose: { reach: 4.4, aim: 75 } },
      { at: 0.44, pose: { reach: 1.6, aim: 0 } },
      ...pulse(0.45, 0.53, 3),
      { at: 0.54, pose: { reach: 1.6, aim: 0 } },
      { at: 0.64, pose: { reach: 4.4, aim: -75 } },
      ...pulse(0.65, 0.73, 4),
      { at: 0.74, pose: { reach: 4.4, aim: -75 } },
      { at: 0.84, pose: { reach: 2.5, aim: -150 } },
      ...pulse(0.85, 0.93, 5),
      { at: 0, pose: { smoke: 0 } },
      { at: 0.95, pose: { smoke: 1 } },
      { at: 1, pose: { smoke: 0 } },
    ],
    teach: [
      'Use 30 to 40 W, pulses of 1 second or less, and a new spot each time. The aim is a pale, dry tumor, not a crater.',
      'With the Nd:YAG laser the dead zone is deeper than the pale surface suggests. Stop before it looks finished.',
    ],
  },
  {
    id: 'core',
    title: 'Take the bulk away with steel',
    short: 'Debulk',
    seconds: 8,
    scope: 'The barrel cores the coagulated tumor. It bleeds little.',
    keys: [
      { at: 0, pose: { tool: HIDDEN, reach: 0, aim: 0 } },
      { at: 0.15, pose: { turn: -90, barrel: -16, cam: -32 } },
      { at: 0.4, pose: { turn: -140, barrel: 0 } },
      { at: 0.6, pose: { turn: -40, barrel: 16 } },
      { at: 0.61, pose: { core: 19, lift: 0 } },
      { at: 0.9, pose: { lift: 80, cam: -90, blood: 0.18 } },
      { at: 0.905, pose: { lift: 100 } },
      { at: 1, pose: { cam: -31, barrel: -40, blood: 0.18, turn: -90 } },
    ],
    teach: [
      'Light coagulates, steel removes. Vaporizing a bulky tumor takes far longer and fills the airway with smoke.',
      'Core, or take pieces with forceps. If it bleeds, press with the barrel first, then coagulate.',
    ],
  },
  {
    id: 'base',
    title: 'Treat the base along the wall',
    short: 'Base',
    seconds: 8,
    scope: 'The beam skims the base. The wall under it is only a few millimeters thick.',
    keys: [
      { at: 0.05, pose: { tool: -34, reach: 3 } },
      { at: 0.18, pose: { tool: -18, reach: 6 } },
      { at: 0.2, pose: { cam: -29 } },
      ...pulse(0.2, 0.3, 6),
      { at: 0.42, pose: { tool: -11, reach: 6 } },
      ...pulse(0.44, 0.54, 7),
      { at: 0.66, pose: { tool: -4, reach: 6 } },
      ...pulse(0.68, 0.78, 8),
      { at: 0.1, pose: { smoke: 0 } },
      { at: 0.82, pose: { smoke: 1 } },
      { at: 0.9, pose: { smoke: 0, blood: 0 } },
      { at: 1, pose: { tool: -40, reach: 1 } },
    ],
    teach: [
      'Turn the power down, keep the beam nearly parallel to the wall, and keep it moving.',
      'Leave the last of the tumor. The wall is worth more than a clean surface.',
    ],
  },
  {
    id: 'check',
    title: 'Standby, then check',
    short: 'Check',
    seconds: 6,
    scope: 'Open to the carina. No bleeding, no loose tissue, no char left behind.',
    keys: [
      { at: 0, pose: { tool: HIDDEN } },
      { at: 0.7, pose: { cam: 26 } },
      { at: 1, pose: { cam: 30 } },
    ],
    teach: [
      'Say “laser on standby” before the fiber leaves the bronchoscope. A fiber that fires inside the channel destroys the scope and can start a fire.',
      'Clean both lungs, take out charred pieces, and look at the base once more.',
    ],
  },
]

export const laserAirwayCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'A tumor closes the left main bronchus. No light shows past it, and CT shows the lung behind it filled with fluid. How do you start?',
  options: [
    {
      text: 'Laser through the middle of the tumor at 40 W until a lumen appears',
      why: 'You would be drilling blind. The bronchus may curve away from the beam. The pulmonary artery lies just in front of it, and the aortic arch just above.',
    },
    {
      text: 'Laser at 15 W, because low power cannot perforate',
      why: 'It can. Time does what power does not, and you still cannot see what the beam meets.',
    },
    {
      text: 'Coagulate the rim where tumor meets wall, all the way around',
      why: 'That sends the beam into the wall itself, over the full circle, with nothing known about the lumen beyond.',
    },
    {
      text: 'Find the lumen first, with suction, a small bronchoscope or a gentle probe',
      why: 'Once you can place the axis of the bronchus you can treat along it. If you cannot find it, put the heat away.',
    },
  ],
  answer: 3,
}
