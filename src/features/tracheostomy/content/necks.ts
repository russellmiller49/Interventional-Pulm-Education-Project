import { gapAt } from '../neck/needlePass'

export type NeckId = 'usual' | 'high-innominate' | 'deep'

export interface PatientNeck {
  id: NeckId
  tab: string
  story: string
  /** Extra tissue in front of the airway, mm. */
  fat: number
}

export const patientNecks: PatientNeck[] = [
  {
    id: 'usual',
    tab: 'Patient A',
    story: '54 years, day 11 of ventilation for pneumonia. BMI 26. Easy landmarks.',
    fat: 0,
  },
  {
    id: 'high-innominate',
    tab: 'Patient B',
    story:
      '78 years, day 12 after a stroke. Thin, with a faint pulse just above the sternal notch.',
    fat: 0,
  },
  {
    id: 'deep',
    tab: 'Patient C',
    story: '49 years, day 13 after ARDS. BMI 47. You cannot feel the cricoid.',
    fat: 24,
  },
]

export const structureNames: Record<string, string> = {
  ring: 'Tracheal ring',
  cricoid: 'Cricoid',
  'thyroid-cartilage': 'Thyroid cartilage',
  'cricothyroid-membrane': 'Cricothyroid membrane',
  thyroid: 'Thyroid',
  innominate: 'Innominate artery',
  artery: 'Carotid',
  esophagus: 'Esophagus',
  'anterior-jugular': 'Anterior jugular',
  'inferior-thyroid-vein': 'Thyroid vein',
  'ring-1': 'Ring 1',
  'ring-2': '2',
  'ring-3': '3',
  'ring-4': '4',
  'ring-5': '5',
}

/** Response to a marked level. */
export function judgeMark(neck: NeckId, y: number): { ok: boolean; text: string } {
  const gap = gapAt(y)
  if (gap.kind === 'membrane')
    return {
      ok: false,
      text: 'That is at or above the cricothyroid membrane. Slide down past the thick dark ring of the cricoid first.',
    }
  if (gap.kind === 'cricoid')
    return {
      ok: false,
      text: 'That is the cricoid, the thickest dark ring. Start counting from here.',
    }
  if (gap.kind === 'ring')
    return {
      ok: false,
      text: `The dark arch in the image is ring ${gap.ring}. Move a few millimeters until the arch disappears: that is the space.`,
    }
  if (gap.ring > 2)
    return {
      ok: false,
      text: `You are between rings ${gap.ring} and ${gap.ring + 1}. ${
        neck === 'high-innominate'
          ? 'The large black circle in front of the trachea is the innominate artery.'
          : 'Too low: the airway gets deeper and more veins cross in front of it.'
      }`,
    }
  if (neck === 'high-innominate')
    return {
      ok: true,
      text: `Between rings ${gap.ring} and ${gap.ring + 1}: the right level in most necks. Now slide on toward the feet and watch what comes in from the patient's right.`,
    }
  return {
    ok: true,
    text: `Between rings ${gap.ring} and ${gap.ring + 1}. ${
      neck === 'deep'
        ? 'Now read the distance from skin to airway: it decides the tube.'
        : 'No vessel in the path. Thyroid isthmus in front is expected.'
    }`,
  }
}
