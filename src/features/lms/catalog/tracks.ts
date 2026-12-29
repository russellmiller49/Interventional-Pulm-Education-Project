import type { CatalogTrack, FocusArea, FocusId, TrackId } from './types'

export const catalogTracks: readonly CatalogTrack[] = [
  {
    id: 'bronchoscopy',
    title: 'Bronchoscopy and airway anatomy',
    shortTitle: 'Bronchoscopy',
    summary:
      'The flexible bronchoscopy itself, and the segmental anatomy it depends on, in the scope view, in 3D and on CT.',
  },
  {
    id: 'ebus-staging',
    title: 'EBUS and mediastinal staging',
    shortTitle: 'EBUS and staging',
    summary:
      'Linear EBUS from the image controls to the stations, sampling and TNM-9, then the same scope in the esophagus.',
  },
  {
    id: 'peripheral',
    title: 'Peripheral bronchoscopy and imaging',
    shortTitle: 'Peripheral',
    summary:
      'Planning a route to a peripheral lesion, the imaging that confirms the tool is in it, and peripheral ablation.',
  },
  {
    id: 'therapeutic-airway',
    title: 'Therapeutic airway and pleura',
    shortTitle: 'Airway and pleura',
    summary:
      'Rigid and therapeutic bronchoscopy, thermal ablation, airway stents, tracheostomy and medical thoracoscopy.',
  },
  {
    id: 'critical-care',
    title: 'Critical care',
    shortTitle: 'Critical care',
    summary:
      'The ventilator, the pulmonary-artery catheter, mechanical circulatory support, ECMO and CRRT, each on a simulated patient.',
  },
  {
    id: 'boards-evidence',
    title: 'Board review and evidence',
    shortTitle: 'Boards and evidence',
    summary:
      'Interventional pulmonology board review chapters, journal club audio and the teaching image library.',
  },
]

export function trackById(id: TrackId): CatalogTrack {
  const track = catalogTracks.find((entry) => entry.id === id)
  if (!track) throw new Error(`Unknown catalog track: ${id}`)
  return track
}

export const focusAreas: readonly FocusArea[] = [
  {
    id: 'bronchoscopy-basics',
    title: 'Flexible bronchoscopy',
    summary: 'Preparing for and performing a supervised flexible bronchoscopy.',
  },
  {
    id: 'airway-anatomy',
    title: 'Airway anatomy',
    summary: 'Segmental anatomy in the scope view, in 3D and on CT.',
  },
  {
    id: 'ebus-staging',
    title: 'EBUS and staging',
    summary: 'Linear EBUS, EUS-B, the nodal stations and TNM-9.',
  },
  {
    id: 'peripheral-navigation',
    title: 'Peripheral and robotic bronchoscopy',
    summary: 'Route planning, navigation and intraprocedural imaging.',
  },
  {
    id: 'therapeutic-airway',
    title: 'Therapeutic airway and pleura',
    summary: 'Rigid bronchoscopy, ablation, stents, tracheostomy and thoracoscopy.',
  },
  {
    id: 'critical-care-support',
    title: 'ICU devices and support',
    summary: 'Ventilation, hemodynamics, MCS, ECMO and CRRT.',
  },
  {
    id: 'board-review',
    title: 'Board review',
    summary: 'Chapter review and journal club for the IP boards.',
  },
]

export function focusById(id: FocusId) {
  return focusAreas.find((entry) => entry.id === id)
}

/**
 * The interests a learner chose at registration (`interestOptions` in
 * `src/lib/site-auth/profile-options.ts`), mapped to focus areas so the first recommendation needs
 * no new question.
 */
const interestFocus: Readonly<Record<string, readonly FocusId[]>> = {
  flexible_bronchoscopy: ['bronchoscopy-basics', 'airway-anatomy'],
  ebus: ['ebus-staging'],
  robotic_bronchoscopy: ['peripheral-navigation'],
  peripheral_bronchoscopy: ['peripheral-navigation'],
  airway_disease: ['therapeutic-airway'],
  interventional_pulmonology: ['ebus-staging', 'peripheral-navigation', 'therapeutic-airway'],
  lung_cancer: ['ebus-staging', 'peripheral-navigation'],
  critical_care_bronchoscopy: ['bronchoscopy-basics', 'critical-care-support'],
}

const goalFocus: Readonly<Record<string, readonly FocusId[]>> = {
  learn_fundamentals: ['bronchoscopy-basics', 'airway-anatomy'],
  board_preparation: ['board-review'],
}

const roleFocus: Readonly<Record<string, readonly FocusId[]>> = {
  critical_care_fellow: ['critical-care-support'],
  pccm_fellow: ['bronchoscopy-basics', 'critical-care-support'],
  pulmonary_fellow: ['bronchoscopy-basics'],
  intensivist: ['critical-care-support'],
  interventional_pulmonology_fellow: [
    'ebus-staging',
    'peripheral-navigation',
    'therapeutic-airway',
  ],
}

export interface FocusProfileInput {
  readonly interests?: readonly string[] | null
  readonly learningGoals?: readonly string[] | null
  readonly professionalRole?: string | null
}

/** Focus areas suggested by what the learner told the site at registration, most-voted first. */
export function suggestFocusFromProfile(profile: FocusProfileInput): FocusId[] {
  const votes = new Map<FocusId, number>()
  const add = (ids: readonly FocusId[] | undefined, weight: number) => {
    for (const id of ids ?? []) votes.set(id, (votes.get(id) ?? 0) + weight)
  }
  for (const interest of profile.interests ?? []) add(interestFocus[interest], 2)
  for (const goal of profile.learningGoals ?? []) add(goalFocus[goal], 2)
  if (profile.professionalRole) add(roleFocus[profile.professionalRole], 1)

  const order = focusAreas.map((entry) => entry.id)
  return [...votes.entries()]
    .sort((a, b) => b[1] - a[1] || order.indexOf(a[0]) - order.indexOf(b[0]))
    .map(([id]) => id)
}
