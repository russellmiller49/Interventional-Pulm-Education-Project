import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

export const coringRest: Pose = { ...restPose, cam: -62, barrel: -46, camLeft: 2.4 }

export const coringSteps: LabStep[] = [
  {
    id: 'look',
    title: 'Look past the tumor',
    short: 'Look past',
    seconds: 5,
    scope:
      'A lobulated mass from the right wall. The dark crescent on the left is the only way on.',
    keys: [
      { at: 0.1, pose: { cam: -62, barrel: -46, look: 0 } },
      { at: 0.7, pose: { cam: -36, barrel: -30 } },
      { at: 1, pose: { cam: -34, barrel: -30 } },
    ],
    teach: [
      'Stop the barrel above the tumor, clear of it, and find the lumen that is left.',
      'Know where the airway runs beyond it before you cut. If you cannot tell the axis of the airway, do not core.',
    ],
  },
  {
    id: 'seat',
    title: 'Seat the bevel at the base',
    short: 'Seat bevel',
    seconds: 5,
    scope: 'The long lip of the bevel slides between the tumor and the right wall.',
    keys: [
      { at: 0.05, pose: { turn: 0 } },
      { at: 0.45, pose: { turn: -90, barrel: -24 } },
      { at: 1, pose: { barrel: -12, cam: -30 } },
    ],
    teach: [
      'Turn the barrel so that its long lip lies against the wall the tumor grows from.',
      'Keep the barrel parallel to the airway. A tilted barrel goes through the wall.',
    ],
  },
  {
    id: 'core',
    title: 'Turn and advance',
    short: 'Core',
    seconds: 8,
    scope: 'Tumor rides up into the barrel as it turns. The wall stays outside the bevel.',
    keys: [
      { at: 0, pose: { blood: 0 } },
      { at: 0.16, pose: { turn: -40, barrel: -6 } },
      { at: 0.32, pose: { turn: -140, barrel: 0 } },
      { at: 0.48, pose: { turn: -40, barrel: 6 } },
      { at: 0.64, pose: { turn: -140, barrel: 12 } },
      { at: 0.85, pose: { turn: -90, barrel: 19 } },
      { at: 1, pose: { barrel: 19, blood: 0.35 } },
    ],
    teach: [
      'Push gently while you turn the barrel a quarter turn each way, like a corkscrew.',
      'If the lumen or the tip leaves your view, stop and draw back.',
    ],
  },
  {
    id: 'lift',
    title: 'Lift the core out',
    short: 'Lift out',
    seconds: 6,
    scope: 'Forceps or suction draw the core up the barrel. The raw base starts to bleed.',
    keys: [
      { at: 0, pose: { core: 22, tool: -60, jaws: 1 } },
      { at: 0.25, pose: { tool: -19, jaws: 1, lift: 0, cam: -30 } },
      { at: 0.34, pose: { jaws: 0.3 } },
      { at: 0.7, pose: { tool: -91, lift: 72, cam: -104, blood: 0.6 } },
      { at: 0.71, pose: { tool: HIDDEN, lift: 100 } },
      { at: 1, pose: { cam: -26, blood: 0.75 } },
    ],
    teach: [
      'Take the core out in one piece with rigid forceps or a large suction catheter.',
      'Look at once at the base and at both lungs. A loose piece or a clot in the good side kills faster than the tumor did.',
    ],
  },
  {
    id: 'press',
    title: 'Press on the base',
    short: 'Press',
    seconds: 7,
    scope: 'The barrel leans on the raw base. Blood stops tracking down the wall.',
    keys: [
      { at: 0.3, pose: { barrel: 4, barrelLeft: -2.2, turn: 90 } },
      { at: 0.95, pose: { blood: 0.12 } },
      { at: 1, pose: { cam: -26 } },
    ],
    teach: [
      'The barrel is your first tool against bleeding: lay its side on the base and press.',
      'Suction and iced saline clear the view. Heat comes after that, on a dry field and with the oxygen down.',
    ],
  },
  {
    id: 'trim',
    title: 'Trim with forceps',
    short: 'Trim',
    seconds: 8,
    scope: 'Small bites along the wall, never into it.',
    keys: [
      { at: 0, pose: { tool: -40, jaws: 1, reach: 4 } },
      { at: 0.1, pose: { barrel: -20, barrelLeft: 0, turn: -90, blood: 0.1 } },
      { at: 0.2, pose: { tool: -8, reach: 7, bites: 0 } },
      { at: 0.28, pose: { jaws: 0, bites: 1 } },
      { at: 0.38, pose: { tool: -20, reach: 4 } },
      { at: 0.42, pose: { jaws: 1 } },
      { at: 0.52, pose: { tool: 0, reach: 7, bites: 1 } },
      { at: 0.6, pose: { jaws: 0, bites: 2 } },
      { at: 0.7, pose: { tool: -14, reach: 4 } },
      { at: 0.74, pose: { jaws: 1 } },
      { at: 0.84, pose: { tool: 8, reach: 7, bites: 2 } },
      { at: 0.92, pose: { jaws: 0, bites: 3 } },
      { at: 1, pose: { tool: -30, reach: 2 } },
    ],
    teach: [
      'Take what still narrows the lumen. Keep the jaws parallel to the wall.',
      'Do not chase the last of the tumor. The wall is thin, and in places a large artery touches it from outside.',
    ],
  },
  {
    id: 'check',
    title: 'Check and stop',
    short: 'Check',
    seconds: 6,
    scope: 'The carina and both main bronchi are open and clean.',
    keys: [
      { at: 0, pose: { tool: HIDDEN } },
      { at: 0.6, pose: { cam: 14, blood: 0.05 } },
      { at: 1, pose: { cam: 22 } },
    ],
    teach: [
      'Clear blood from both lungs, then judge the lumen against the healthy airway beside it.',
      'More than half of the normal lumen is the usual goal. Stop there.',
    ],
  },
]

export const mechanicalCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You have cored half of a tumor in the left main bronchus. The field fills with blood and you lose the lumen. What now?',
  options: [
    {
      text: 'Keep coring: finishing quickly is the best way to stop the bleeding',
      why: 'Without the axis of the airway in view, the bevel can leave the lumen. Blood at the base is not worth a hole in the wall.',
    },
    {
      text: 'Take the barrel out and change to a flexible bronchoscope',
      why: 'You would give up the large suction, the ventilation and the pressure that the barrel offers, just when you need them.',
    },
    {
      text: 'Stop, press with the barrel, suction, and find the lumen again before you go on',
      why: 'Pressure slows the bleeding and suction clears the view. Coring goes on only when you can see where the airway runs.',
    },
    {
      text: 'Fire argon plasma into the blood until it stops',
      why: 'Heat needs a source you can see and lower oxygen. Fired blind, it chars clot, and the bleeding goes on beneath.',
    },
  ],
  answer: 2,
}
