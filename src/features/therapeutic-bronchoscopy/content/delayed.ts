import type { DecisionOption } from '@/features/procedure-course/course'

import { HIDDEN, type Pose, restPose } from '../airway/pose'
import type { LabStep } from './steps'

/** Half of the length of the tumor in the brachytherapy scene, mm. */
export const TUMOR_HALF = 14
/** Distance from the catheter at which the dose is prescribed, mm. */
export const DOSE_POINT = 10

/** Places where the source stops, mm along the airway from the middle of the tumor. */
export const dwells = (length: number) => {
  const n = Math.max(2, Math.round(length / 5) + 1)
  return Array.from({ length: n }, (_, i) => -length / 2 + (length * i) / (n - 1))
}
const raw = (length: number, along: number, distance: number) =>
  dwells(length).reduce((sum, s) => sum + 1 / ((along - s) ** 2 + distance ** 2), 0) /
  dwells(length).length

/** Dose as a multiple of the prescribed dose. Every stop falls with the square of the distance. */
export const dose = (length: number, along: number, distance: number) =>
  raw(length, along, distance) / raw(length, 0, DOSE_POINT)

export function judgeDwell(length: number) {
  const edge = dose(length, TUMOR_HALF, DOSE_POINT)
  if (edge < 0.7)
    return {
      good: false,
      text: `The ends of the tumor get only ${Math.round(edge * 100)}% of the dose. Send the source further on both sides.`,
    }
  if (length > 62)
    return {
      good: false,
      text: 'The tumor is covered, and so is a long stretch of healthy wall. That adds bronchitis and scarring without a gain.',
    }
  return {
    good: true,
    text: `The whole tumor lies inside the treated zone, with ${Math.round(edge * 100)}% of the dose at its ends.`,
  }
}

export const pdtRest: Pose = { ...restPose, cam: -36, grow: 0.95 }
export const pdtSteps: LabStep[] = [
  {
    id: 'inject',
    title: 'Day 0: give the drug',
    short: 'Drug',
    seconds: 5,
    scope: 'Flat tumor along the wall. The airway is narrow but not critical.',
    keys: [
      { at: 0, pose: { cam: -40 } },
      { at: 1, pose: { cam: -26 } },
    ],
    teach: [
      'Porfimer 2 mg/kg goes in slowly by vein. Tumor keeps it longer than healthy tissue does. So does the skin.',
      'From this hour the patient must stay out of sunlight.',
    ],
  },
  {
    id: 'light',
    title: 'Day 2: switch it on with light',
    short: 'Light',
    seconds: 7,
    scope: 'Red light at 630 nm. It does not heat the tissue; it starts a chemical reaction.',
    keys: [
      { at: 0, pose: { tool: -18 } },
      { at: 0.35, pose: { tool: 14, reach: 0 } },
      { at: 0.45, pose: { glow: 1 } },
      { at: 0.95, pose: { glow: 1 } },
      { at: 1, pose: { glow: 0 } },
    ],
    teach: [
      'At 40 to 50 hours, place the diffusing fiber along the tumor: 200 J for each centimeter, about 8 minutes at 400 mW/cm.',
      'Nothing looks different when you finish. The reactive oxygen that forms kills the cells and closes their vessels over the next days.',
    ],
  },
  {
    id: 'slough',
    title: 'Day 4: expect it to look worse',
    short: 'Slough',
    seconds: 6,
    scope: 'Swelling and thick gray slough. The lumen is smaller than before treatment.',
    keys: [
      { at: 0, pose: { tool: HIDDEN } },
      { at: 0.8, pose: { grow: 1.12, white: 1, angry: 0.6 } },
      { at: 1, pose: { cam: -24 } },
    ],
    teach: [
      'Dead tissue swells before it leaves. In the trachea or at the carina this can close the airway.',
      'That is why this treatment is never the answer for a patient in distress.',
    ],
  },
  {
    id: 'clear',
    title: 'Clear it out',
    short: 'Clear out',
    seconds: 7,
    scope: 'Slough comes away with forceps and suction. The wall under it is raw but open.',
    keys: [
      { at: 0, pose: { tool: -16, jaws: 1 } },
      { at: 0.3, pose: { tool: 0, reach: 3 } },
      { at: 0.4, pose: { jaws: 0 } },
      { at: 0.7, pose: { tool: -14, reach: 0, grow: 0.62, white: 0.5 } },
      { at: 0.75, pose: { tool: HIDDEN } },
      { at: 1, pose: { grow: 0.5, white: 0.1, angry: 0.4, cam: -20 } },
    ],
    teach: [
      'Book this bronchoscopy for 2 to 3 days after the light, on the day you plan the treatment.',
      'A second dose of light is possible up to 120 hours after the drug.',
    ],
  },
]

export const pdtDays = [
  { day: 0, label: '0' },
  { day: 2, label: '2' },
  { day: 4.5, label: '4–5' },
  { day: 30, label: '30' },
] as const

export const delayedCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'Lung cancer has regrown along the wall of the bronchus intermedius after full external radiation. The patient is comfortable, with a cough and streaks of blood. The CT shows tumor against the pulmonary artery. Which concern weighs most against brachytherapy?',
  options: [
    {
      text: 'It takes weeks to work',
      why: 'True, and acceptable here. This patient is stable and can wait for a delayed effect.',
    },
    {
      text: 'Earlier external radiation rules it out',
      why: 'Regrowth after external radiation is one of the main reasons to use it, because the dose stays close to the catheter.',
    },
    {
      text: 'Tumor lies against a major artery, and the wall between them would get the highest dose',
      why: 'Bleeding after brachytherapy was fatal in 7% of a large series. Invasion of a major vessel is a reason not to give it.',
    },
    {
      text: 'The patient would have to stay out of sunlight for a month',
      why: 'That belongs to photodynamic therapy, where a drug makes the skin sensitive to light. Brachytherapy uses no such drug.',
    },
  ],
  answer: 2,
}
