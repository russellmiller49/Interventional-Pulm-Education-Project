import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

export const bleedRest: Pose = { ...restPose, cam: -34, grow: 0.8, blood: 0.5, pool: 0.12 }
/** Middle of the blocker's balloon, mm from the bleeding site. */
export const BLOCKER = -17

export const bleedSteps: LabStep[] = [
  {
    id: 'stay',
    title: 'Stay at the source',
    short: 'Stay',
    seconds: 7,
    scope: 'Blood wells up from the left. Suction at the source keeps the lumen in sight.',
    keys: [
      { at: 0, pose: { pool: 0.12 } },
      { at: 0.35, pose: { pool: 0.34, blood: 1, cam: -26 } },
      { at: 0.45, pose: { tool: -22 } },
      { at: 0.65, pose: { tool: -5, reach: -2, pool: 0.34 } },
      { at: 1, pose: { pool: 0.22 } },
    ],
    teach: [
      'Do not pull back to clean the lens. If you lose the view now, you may not find the source again.',
      'Say it aloud: “Bleeding from the left. Left side down. Oxygen up. Blocker, large tube and rigid scope in the room.”',
      'Raise the oxygen only when no heat source is on.',
    ],
  },
  {
    id: 'cold',
    title: 'Cold saline, then a drug',
    short: 'Cold and drug',
    seconds: 7,
    scope: 'Cold saline runs over the source. The mucosa turns pale as its vessels close.',
    keys: [
      { at: 0, pose: { tool: HIDDEN, saline: 0 } },
      { at: 0.7, pose: { saline: 1, white: 0.3, pool: 0.12 } },
      { at: 1, pose: { white: 0.3, pool: 0.06, blood: 0.55 } },
    ],
    teach: [
      'In a randomized trial, 5 mL of iced saline was given up to three times first.',
      'If it still bled, either epinephrine 0.2 mg (2 mL of 1:10,000) or tranexamic acid 100 mg in 2 mL stopped it in 83%. Each could be given up to three times.',
      'Once a clot has formed, leave it alone. Suction beside it, not on it.',
    ],
  },
  {
    id: 'block',
    title: 'Block the bronchus',
    short: 'Block',
    seconds: 8,
    scope:
      'The balloon fills the left main bronchus. Blood stays behind it, and the way to the right is clean.',
    keys: [
      { at: 0, pose: { pool: 0.06, white: 0.3 } },
      { at: 0.3, pose: { pool: 0.3, blood: 1, white: 0.1, balloon: -52 } },
      { at: 0.55, pose: { balloon: BLOCKER, inflate: 0, pool: 0.34, dam: HIDDEN, cam: -40 } },
      { at: 0.56, pose: { dam: BLOCKER } },
      { at: 0.8, pose: { inflate: 7.4 } },
      { at: 1, pose: { cam: -44, pool: 0.75 } },
    ],
    teach: [
      'If it goes on bleeding, stop trying drugs and isolate the side.',
      'Pass a blocker or a 6 to 7 Fr Fogarty catheter beside the bronchoscope, so that you keep both suction and view. Inflate it under vision until the bleeding side is shut off.',
      'Without a blocker, put a large tube into the main bronchus of the good lung. On the right it may cover the upper lobe.',
    ],
  },
  {
    id: 'release',
    title: 'Let it down under vision',
    short: 'Release',
    seconds: 7,
    scope:
      'Balloon down, bronchoscope in place. A dark clot lies on the source, and nothing fresh runs.',
    keys: [
      { at: 0, pose: { dam: BLOCKER, inflate: 7.4, pool: 0.75 } },
      { at: 0.35, pose: { inflate: 7.4, pool: 0.12, blood: 0.35 } },
      { at: 0.65, pose: { inflate: 0, balloon: BLOCKER } },
      { at: 0.9, pose: { balloon: -60, cam: -34 } },
      { at: 0.95, pose: { balloon: HIDDEN } },
      { at: 1, pose: { pool: 0.07, dam: -9 } },
    ],
    teach: [
      'A balloon presses on the mucosa. Let it down every few hours, always while you look, and be ready to inflate it again.',
      'Use that time to arrange embolization or surgery. The balloon is not the treatment.',
    ],
  },
]

export const bleedCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You take a forceps bite from a tumor in the right main bronchus. Bright blood fills the view within seconds. Saturation is still 96%. What do you do first?',
  options: [
    {
      text: 'Withdraw to the trachea, clean the lens and go back down',
      why: 'You lose the source and the clot forms across the carina. Clear the lens with suction and saline where you are.',
    },
    {
      text: 'Hold the tip at the source with suction on, and turn the patient right side down',
      why: 'You keep the view, and gravity keeps the blood in the lung that is already bleeding. Both take seconds and buy time for everything else.',
    },
    {
      text: 'Fire argon plasma toward the brightest red until the field turns dark',
      why: 'Heat works on a source you can see, with oxygen at 40% or less. Through a pool of blood it chars the surface and leaves the vessel open.',
    },
    {
      text: 'Stop, take the bronchoscope out and send the patient for CT angiography',
      why: 'CT helps in a stable patient with hemoptysis of unknown source. Here you know the source, and leaving gives up the airway.',
    },
  ],
  answer: 1,
}
