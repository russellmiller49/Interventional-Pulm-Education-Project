import type { DecisionOption } from '@/features/procedure-course/course'

/** How a bubble travels, stage by stage. `from` and `to` are shares of the whole way. */
export const gasSteps = [
  {
    id: 'wall',
    title: 'The tip touches the wall',
    short: 'Into the wall',
    seconds: 4,
    from: 0,
    to: 0.08,
    text: 'The tip rests on the tumor in the left main bronchus. No plasma lights, but argon still flows, under pressure, into tissue that heat has just opened.',
  },
  {
    id: 'vein',
    title: 'Gas enters a pulmonary vein',
    short: 'Into a vein',
    seconds: 5,
    from: 0.08,
    to: 0.26,
    text: 'Torn veins lie in the bed of the tumor. Pressure in them is only a few mmHg. Positive-pressure ventilation and a bronchoscope wedged in the bronchus push the gas in.',
  },
  {
    id: 'heart',
    title: 'Straight to the left heart',
    short: 'Left heart',
    seconds: 5,
    from: 0.26,
    to: 0.62,
    text: 'No lung lies between a pulmonary vein and the aorta, so nothing filters the bubbles. In the coronary arteries they cause ST change, bradycardia and arrest.',
  },
  {
    id: 'brain',
    title: 'Up the carotid arteries',
    short: 'To the brain',
    seconds: 5,
    from: 0.62,
    to: 1,
    text: 'In the brain they cause a stroke. Under anesthesia you see none of it: the patient wakes slowly, is weak on one side, or has a seizure.',
  },
] as const

export interface Move {
  id: string
  label: string
  /** Place in the right order, or null when it does not belong. */
  order: number | null
  why: string
  done?: string
}
export const gasMoves: Move[] = [
  {
    id: 'ct',
    label: 'CT of the head first',
    order: null,
    why: 'Later, once the patient is stable. An early scan can be normal, and it must not delay oxygen.',
  },
  {
    id: 'oxygen',
    label: '100% oxygen',
    order: 1,
    why: 'Next, not first. Argon is still running into the wall. Stop the source, then give oxygen: with no spark left, it is safe.',
    done: '100% oxygen, and nitrous oxide off if it is running. Oxygen draws gas out of the bubbles, so they shrink.',
  },
  {
    id: 'stop',
    label: 'Energy and gas off, probe out',
    order: 0,
    why: '',
    done: 'Nothing more goes in. Say it aloud, so that everyone acts on it: gas embolism.',
  },
  {
    id: 'continue',
    label: 'Finish the last bleeding spot',
    order: null,
    why: 'Not now. Every further burst adds gas. Press with the bronchoscope or a balloon if it bleeds.',
  },
  {
    id: 'hyperbaric',
    label: 'Call for hyperbaric oxygen',
    order: 3,
    why: 'Soon, if there is any new neurologic deficit. First the patient needs a circulation.',
    done: 'You called early. For a new neurologic deficit, hyperbaric oxygen is the treatment, and it is worth a transfer.',
  },
  {
    id: 'support',
    label: 'Flat on the back, support the circulation',
    order: 2,
    why: 'Almost. Take away the gas and give oxygen first: both take seconds.',
    done: 'Flat on the back, fluids and vasopressors, CPR if there is no pulse. Echocardiography at the bedside shows gas in the heart.',
  },
  {
    id: 'left-side',
    label: 'Head down, left side down',
    order: null,
    why: 'That is taught for air in the veins, on its way to the right heart. This gas is in arteries and goes where the blood goes. Keep the patient flat.',
  },
]

export const gasCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'Twenty minutes after argon in the right main bronchus the patient has not woken, and the left arm does not move. CT of the head is normal. What now?',
  options: [
    {
      text: 'Reverse the anesthetic and observe, since the scan is normal',
      why: 'A focal deficit is not residual anesthesia. The scan is often normal this early.',
    },
    {
      text: 'Give thrombolysis for an ischemic stroke',
      why: 'The clot here is gas. Lysis does nothing for a bubble and would open the fresh wound in the airway.',
    },
    {
      text: 'Repeat the CT in 24 hours and decide then',
      why: 'By then the time to shrink the bubbles has passed.',
    },
    {
      text: 'Keep 100% oxygen on and arrange hyperbaric oxygen now',
      why: 'Argon, slow waking and a focal deficit add up to gas embolism. A normal early scan does not exclude it.',
    },
  ],
  answer: 3,
}
