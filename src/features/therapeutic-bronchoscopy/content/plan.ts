import type { DecisionOption } from '@/features/procedure-course/course'

export interface LungState {
  /** Bronchi beyond the tumor are open on CT. */
  open: boolean
  /** Weeks since the lung collapsed. */
  weeks: number
  /** The lung still takes up contrast. */
  perfused: boolean
}

/** What opening the left main bronchus does in this patient. */
export function outlook({ open, weeks, perfused }: LungState) {
  if (!open)
    return {
      good: false,
      title: 'No airway to reach',
      text: 'The barrel opens the main bronchus, and tumor fills every branch behind it. No air gets in, and the patient feels no different.',
    }
  if (!perfused)
    return {
      good: false,
      title: 'Air without blood',
      text: 'The lung fills, but no blood passes it. It is dead space: more air to move for the same oxygen, so breathing gets harder.',
    }
  if (weeks > 4)
    return {
      good: false,
      title: 'Opened too late',
      text: 'After more than about 4 weeks a collapsed lung seldom expands again. Expect little, and treat for another reason or not at all.',
    }
  return {
    good: true,
    title: 'Worth opening',
    text: 'Air returns to a lung that still has blood flow. This is the patient who breathes better the same day.',
  }
}

export interface ToolRow {
  lesion: string
  first: string
  avoid: string
}
export const toolMap: ToolRow[] = [
  {
    lesion: 'Bulky tumor in the lumen',
    first: 'Coagulate, then core, forceps or cryoprobe',
    avoid: 'Contact freezing: too slow',
  },
  {
    lesion: 'Tumor on a stalk',
    first: 'Snare the stalk',
    avoid: 'Burning the whole bulk away',
  },
  {
    lesion: 'Pressed from outside',
    first: 'Balloon, then stent',
    avoid: 'Any tool that burns',
  },
  {
    lesion: 'Mixed',
    first: 'Debulk, dilate, look again',
    avoid: 'Stent before clearing',
  },
  {
    lesion: 'Thin benign web',
    first: 'Three cuts, gentle balloon',
    avoid: 'Burning the full ring; stent',
  },
  {
    lesion: 'Oxygen need above 40%',
    first: 'Barrel, forceps, cryoprobe',
    avoid: 'Any source of heat',
  },
]

export const planCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'A patient sits upright with stridor. A tumor in the mid trachea leaves about 5 mm. Which plan for the airway is safest?',
  options: [
    {
      text: 'Paralysis, then a 7.5 tube past the tumor',
      why: 'The tube can push or shear the tumor and close the last few millimeters, and a paralyzed patient cannot breathe around it.',
    },
    {
      text: 'Tracheostomy under local anesthesia first',
      why: 'The opening would lie above the tumor or go through it. It adds bleeding and leaves the narrowing in place.',
    },
    {
      text: 'Breathing on their own until the rigid barrel is in, with a rescue plan agreed',
      why: 'The patient keeps the airway they have until you hold a better one. Once the barrel is past the cords, a relaxant and controlled ventilation keep the oxygen steadier than spontaneous breathing.',
    },
    {
      text: 'Flexible debulking in the bronchoscopy suite with moderate sedation',
      why: 'The bronchoscope fills most of the lumen that is left, and nothing would hold the airway if it bled or swelled.',
    },
  ],
  answer: 2,
}
