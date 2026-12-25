export type BridgeId = 'mask' | 'lma' | 'tube'

export const bridges: { id: BridgeId; label: string }[] = [
  { id: 'mask', label: 'Awake, mask oxygen' },
  { id: 'lma', label: 'Laryngeal mask' },
  { id: 'tube', label: 'Tracheal tube' },
]

export interface Leaver {
  id: string
  title: string
  detail: string
  best: BridgeId
  why: string
}

export const leavers: Leaver[] = [
  {
    id: 'simple',
    title: 'Tumor cored from the left main bronchus',
    detail: 'Dry, paralytic reversed, breathing well through the barrel, opening their eyes.',
    best: 'mask',
    why: 'Nothing is left to protect against. Suction, take the barrel out under vision, and support the jaw.',
  },
  {
    id: 'stent',
    title: 'New silicone stent in the mid-trachea',
    detail: 'Still deep. The infusions stopped five minutes ago.',
    best: 'lma',
    why: 'The usual bridge while the drugs wear off. It ventilates from above, where a tube could catch the stent and move it.',
  },
  {
    id: 'swollen',
    title: 'Third dilation of a subglottic stenosis',
    detail: 'Swollen subglottis, several passes, weak breaths, blood in the pharynx.',
    best: 'tube',
    why: 'Swelling is still to come, the breathing is weak and the airway is soiled. A small tube over an exchanger through the barrel keeps the way open. It crosses a fresh dilation, so take it out as soon as the swelling allows.',
  },
]

export const beforeOut: { title: string; text: string }[] = [
  {
    title: 'Dry on both sides',
    text: 'Bleeding stopped, clot cleared, both lungs inspected with the flexible scope.',
  },
  { title: 'Packs counted', text: 'Every gauze that went into the mouth is out, counted aloud.' },
  {
    title: 'Paralytic reversed',
    text: 'Confirmed on the nerve stimulator, not judged by time.',
  },
  {
    title: 'Bridge agreed',
    text: 'Both teams have said what comes next, and what comes after that if it fails.',
  },
  {
    title: 'Out under vision',
    text: 'Withdraw with small turns and look at the subglottis and the cords on the way.',
  },
  {
    title: 'Set kept together',
    text: 'Nobody takes the instrument apart until the patient is breathing safely.',
  },
]

export interface Rate {
  id: string
  label: string
  value: number
  shown: string
  counted: string
}

/** What each published rate counts. */
export const rates: Rate[] = [
  {
    id: 'procedure-death',
    label: 'Death from the procedure',
    value: 0.5,
    shown: '0.5%',
    counted: '1,115 therapeutic procedures for malignant obstruction, two thirds of them rigid.',
  },
  {
    id: 'any',
    label: 'Any complication',
    value: 3.9,
    shown: '3.9%',
    counted: 'Same registry. From 0.9% to 11.7% between hospitals.',
  },
  {
    id: 'thirty',
    label: 'Death within 30 days',
    value: 14.8,
    shown: '14.8%',
    counted: 'Same patients. Mostly the cancer and the state they arrived in.',
  },
  {
    id: 'coring',
    label: 'Complication of coring',
    value: 32,
    shown: '10 of 31',
    counted: 'One hospital, coring as the main tool. Mostly bleeding that was easily controlled.',
  },
]
