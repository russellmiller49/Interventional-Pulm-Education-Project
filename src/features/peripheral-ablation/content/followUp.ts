import type { Healing } from '../scene/look'

export type CourseId = 'heat' | 'cryo' | 'pef' | 'regrowth'
export type Month = '0' | '1' | '3' | '6' | '12' | '24'

export interface Look {
  title: string
  text: string
  /** None on the day of treatment: the fresh zone is shown. */
  healing?: Healing
  /** Uptake on PET: even rim, and one spot at the edge. */
  pet?: [number, number]
  petText?: string
  alarm?: boolean
}

export interface HealingCourse {
  id: CourseId
  label: string
  looks: Partial<Record<Month, Look>>
}

export const MONTHS: { id: Month; label: string }[] = [
  { id: '0', label: 'Same day' },
  { id: '1', label: '1 month' },
  { id: '3', label: '3' },
  { id: '6', label: '6' },
  { id: '12', label: '12' },
  { id: '24', label: '24' },
]

const heal = (scar: Healing['scar'], band = 0, bulge = 0): Healing => ({ scar, band, bulge })

export const healingCourses: HealingCourse[] = [
  {
    id: 'heat',
    label: 'After heat',
    looks: {
      '0': {
        title: 'Target sign',
        text: 'Dense center, a lucent ring, and a denser outer ring of ground glass. Still growing.',
      },
      '1': {
        title: 'Larger than the tumor',
        text: 'Expected. The dense area is dead tumor plus margin. This scan is the new baseline.',
        healing: heal([13.4, 26, 2.5, 3.6]),
        pet: [0.55, 0],
        petText: 'An even rim of uptake is inflammation. Too early to judge.',
      },
      '3': {
        title: 'Starting to shrink',
        text: 'About the size of the first tumor or larger. The cavity closes. From here it may only get smaller.',
        healing: heal([10.8, 24, 0.8, 1.2], 0.15),
        pet: [0.24, 0],
        petText: 'Uptake near the blood pool, as a thin even rim.',
      },
      '6': {
        title: 'Smaller than month 1',
        text: 'Volume down by two thirds from the day of treatment in one microwave series.',
        healing: heal([8.6, 18, 0, 0], 0.55),
        pet: [0.12, 0],
        petText: 'No focus above the blood pool.',
      },
      '12': {
        title: 'Scar',
        text: 'A band, a thin line or a small nodule that no longer changes.',
        healing: heal([7.6, 10, 0, 0], 0.95),
        pet: [0.06, 0],
        petText: 'No uptake.',
      },
      '24': {
        title: 'Scar, unchanged',
        text: 'Keep scanning. Late growth in an old scar is regrowth until biopsy says otherwise.',
        healing: heal([7, 4, 0, 0], 1),
        pet: [0.04, 0],
        petText: 'No uptake.',
      },
    },
  },
  {
    id: 'cryo',
    label: 'After cryo',
    looks: {
      '0': {
        title: 'Ice, then haze',
        text: 'Ice shows as an oval, then ground glass from blood and edema. Widest at 24 hours in pigs.',
      },
      '1': {
        title: 'Haze gone, cavity common',
        text: 'It clears sooner than heat. A cavity may be there. It must not grow.',
        healing: heal([9.2, 20, 0.6, 3.6]),
        pet: [0.4, 0],
        petText: 'An even rim. Too early to judge.',
      },
      '3': {
        title: 'Shrinking',
        text: 'Every one of 79 zones in one series was smaller at 1 and at 3 months. Most cavities have closed.',
        healing: heal([7.2, 16, 0, 0], 0.4),
        pet: [0.16, 0],
        petText: 'Uptake near the blood pool.',
      },
      '6': {
        title: 'Thin scar',
        text: 'A line or small band. Enhancement inside it now would be a warning.',
        healing: heal([6.2, 8, 0, 0], 0.95),
        pet: [0.06, 0],
        petText: 'No uptake.',
      },
      '12': {
        title: 'Scar',
        text: 'No change expected.',
        healing: heal([5.4, 0, 0, 0], 1),
        pet: [0.04, 0],
        petText: 'No uptake.',
      },
      '24': {
        title: 'Scar, unchanged',
        text: 'Growth at this stage needs tissue.',
        healing: heal([5.2, 0, 0, 0], 1),
        pet: [0.04, 0],
        petText: 'No uptake.',
      },
    },
  },
  {
    id: 'pef',
    label: 'After pulsed field',
    looks: {
      '0': {
        title: 'Little to see',
        text: 'Faint haze at most. You cannot read a margin from it.',
      },
      '1': {
        title: 'The nodule is still there',
        text: 'Same size or slightly different. There is no burn, no cavity and no scar to follow.',
        healing: heal([7.3, 36, 1.6, 0]),
      },
      '3': {
        title: 'Stable or smaller',
        text: 'Stable is not the same as dead. Size alone cannot tell you which.',
        healing: heal([6.8, 34, 0, 0]),
      },
      '6': {
        title: 'The end of the data',
        text: 'In one study of 12 patients at 6 months, 4 had partly responded and 8 were stable. Later scans are hardly described.',
        healing: heal([6, 32, 0, 0]),
      },
    },
  },
  {
    id: 'regrowth',
    label: 'Regrowth after heat',
    looks: {
      '0': {
        title: 'Thin on one side',
        text: 'The record says: least margin 2 mm, posterior and medial.',
      },
      '1': {
        title: 'Nothing unusual',
        text: 'Regrowth cannot be told from the normal course yet.',
        healing: heal([13.4, 26, 2.5, 3.6]),
        pet: [0.55, 0],
        petText: 'An even rim. Too early to judge.',
      },
      '3': {
        title: 'Still nothing',
        text: 'Shrinking as expected. The thin side is a little full.',
        healing: heal([10.8, 24, 0.8, 0.6], 0.15, 3.4),
        pet: [0.22, 0.3],
        petText: 'Slightly uneven rim. Repeat it early.',
      },
      '6': {
        title: 'A bulge on the thin side',
        text: 'The scar shrinks and one edge grows. The total size may look stable, so compare the shape.',
        healing: heal([8.6, 18, 0, 0], 0.5, 5.2),
        pet: [0.12, 0.95],
        petText: 'A focus at the edge of the first tumor. This is regrowth until proven otherwise.',
        alarm: true,
      },
      '12': {
        title: 'A mass on a scar',
        text: 'Six months of delay. Biopsy and treatment were possible at the first bulge.',
        healing: heal([7, 12, 0, 0], 0.85, 8.4),
        pet: [0.08, 1],
        petText: 'Intense focus.',
        alarm: true,
      },
    },
  },
]
