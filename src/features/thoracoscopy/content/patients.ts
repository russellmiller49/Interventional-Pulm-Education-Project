import type { Scan } from '../console/Ultrasound'
import type { Bite, ChestState } from '../engine/session'
import { judgeBite } from './bites'
import { chests } from './chests'

const FLUID = {
  straw: { colour: '#c79a45', clear: 0.03 },
  bloody: { colour: '#8d2f1d', clear: 0.055 },
  turbid: { colour: '#c4a457', clear: 0.085 },
  green: { colour: '#b59a4a', clear: 0.05 },
}

export interface SimPatient {
  id: string
  title: string
  story: string
  facts: { label: string; value: string }[]
  scan: Scan
  chest: ChestState
  /** Good samples needed before the pathologist can say what it is. */
  needs: {
    samples: number
    /** How many it takes with the small forceps, when that is more. */
    small?: number
    /** Samples that must hold fat, to show invasion. */
    deep?: number
    onDeposit: boolean
  }
  /** Set when the pleura is infected: good samples to aim for, and why. */
  infected?: { samples: number; why: string }
  scope: { better: 'rigid' | 'either'; why: string }
  result: string
  /** What the report says if the samples miss it. */
  missed: string
  /** `either` marks a patient in whom both choices can be defended. */
  talc: { give: boolean; either?: boolean; why: string }
  drain: { choice: 'tube' | 'catheter'; why: string }
  next: string
}

export const patients: SimPatient[] = [
  {
    id: 'breast',
    title: 'Breathless again after two taps',
    story:
      'Age 62, breast cancer treated 6 years ago. The right effusion came back within 3 weeks of each tap.',
    facts: [
      { label: 'Fluid', value: 'Exudate, cytology negative twice' },
      { label: 'After the last tap', value: 'Breathing better, lung fully up' },
      { label: 'SpO₂', value: '94% on room air' },
    ],
    scan: { open: 0.42 },
    chest: { ...chests.metastases, fluid: { ml: 1640, ...FLUID.bloody } },
    needs: { samples: 1, onDeposit: true },
    scope: {
      better: 'either',
      why: 'The deposits are soft and there are plenty. Small samples are enough to make this diagnosis.',
    },
    result: 'Metastatic adenocarcinoma of breast origin. Receptors reported on the same tissue.',
    missed:
      'Chronic inflammation, no malignant cells. The deposits you saw were not in the samples.',
    talc: {
      give: true,
      why: 'Deposits are plain to see, the effusion keeps coming back, and the lung comes up. Talc now saves another procedure.',
    },
    drain: {
      choice: 'tube',
      why: 'After talc the tube empties the chest and keeps the two surfaces together.',
    },
    next: 'Oncology review with the receptor results. The tube comes out once output has fallen and the lung is up.',
  },
  {
    id: 'pipefitter',
    title: 'A retired pipefitter with a dull ache',
    story:
      'Age 74. Ache in the right chest for 3 months, 7 kg lost. CT: effusion and thick pleura all around the lung.',
    facts: [
      { label: 'Fluid', value: 'Exudate, atypical cells' },
      { label: 'After the last tap', value: 'Pain on drainage, lung did not come up' },
      { label: 'SpO₂', value: '93% on room air' },
    ],
    scan: { open: 0.35 },
    chest: { ...chests.mesothelioma, fluid: { ml: 1730, ...FLUID.bloody } },
    needs: { samples: 3, deep: 2, onDeposit: false },
    scope: {
      better: 'rigid',
      why: 'The pleura is thick and firm all around the lung, and the pathologist needs the fat beneath it to show invasion. Large forceps bite through to the fat. Small ones slide off firm pleura, and on a deposit they need more bites to get as deep.',
    },
    result:
      'Epithelioid mesothelioma, invading fat beneath the pleura. The deep samples showed the invasion.',
    missed: 'Atypical mesothelial cells. Too little tissue to judge invasion.',
    talc: {
      give: false,
      why: 'The peel holds the lung a long way from the wall. Talc cannot join surfaces that do not meet.',
    },
    drain: {
      choice: 'catheter',
      why: 'An indwelling catheter lets the patient drain at home, and does not need the lung to come up.',
    },
    next: 'Mesothelioma team meeting. Routine radiotherapy to the port site is not advised.',
  },
  {
    id: 'fever',
    title: 'Five weeks of fever',
    story: 'Age 29, moved to the country last year. Night sweats and a one-sided effusion.',
    facts: [
      { label: 'Fluid', value: '90% lymphocytes, ADA 38 U/L' },
      { label: 'Sputum', value: 'PCR negative for tuberculosis' },
      { label: 'SpO₂', value: '96% on room air' },
    ],
    scan: { open: 0.45, strands: true },
    chest: { ...chests.tuberculosis, fluid: { ml: 1590, ...FLUID.green } },
    needs: { samples: 2, onDeposit: false },
    scope: {
      better: 'either',
      why: 'The nodules are small, soft and widespread. Either forceps will bring out granulomas.',
    },
    result:
      'Necrotizing granulomas. PCR on tissue positive for tuberculosis; culture and sensitivities to follow.',
    missed: 'Inflammation only. Too little tissue to split between histology and culture.',
    talc: {
      give: false,
      why: 'This effusion goes away with treatment of the tuberculosis. Nothing here calls for pleurodesis.',
    },
    drain: { choice: 'tube', why: 'A tube for a day or two until the lung is up.' },
    next: 'Start treatment and notify public health. Keep airborne precautions until sputum has excluded disease in the lung itself.',
  },
  {
    id: 'hidden',
    title: 'Everything looks merely inflamed',
    story: 'Age 68, a current smoker. A new effusion, and a 1.5 cm nodule in the right lower lobe.',
    facts: [
      { label: 'Fluid', value: 'Exudate, cytology negative once' },
      { label: 'PET', value: 'Nodule bright, pleura equivocal' },
      { label: 'SpO₂', value: '95% on room air' },
    ],
    scan: { open: 0.46 },
    chest: { ...chests.sparse, fluid: { ml: 1570, ...FLUID.straw } },
    needs: { samples: 1, onDeposit: true },
    scope: {
      better: 'either',
      why: 'The deposits sit low in the recess. A 30° lens or a tip that bends turns to face them. A 0° lens sees them only when the whole shaft points that way.',
    },
    result: 'Adenocarcinoma of lung origin: the pleura is involved, stage IVA.',
    missed:
      'Chronic pleuritis, no malignant cells. A handful of deposits low in the recess went unsampled, and the patient would have been staged as operable.',
    talc: {
      give: false,
      either: true,
      why: 'Waiting is the safer call: a first effusion, no tissue diagnosis yet, and a nodule that could be operable if the pleura were benign. Talc in the same sitting is defensible once you have seen and sampled unmistakable deposits and the lung comes up.',
    },
    drain: { choice: 'tube', why: 'A tube brings the lung to the wall, with or without talc.' },
    next: 'Molecular testing on the tissue, and oncology review.',
  },
  {
    id: 'shipyard',
    title: 'White patches in a shipyard worker',
    story:
      'Age 70. A small effusion found on a radiograph for another reason. No pain, no weight loss.',
    facts: [
      { label: 'Fluid', value: 'Exudate, cytology negative twice' },
      { label: 'CT', value: 'Calcified plaques, no mass' },
      { label: 'SpO₂', value: '97% on room air' },
    ],
    scan: { open: 0.48 },
    chest: { look: { plaque: 0.75, redness: 0.5 }, fluid: { ml: 1540, ...FLUID.straw } },
    needs: { samples: 5, small: 8, onDeposit: false },
    scope: {
      better: 'either',
      why: 'Either will do. With the small forceps take extra: a benign answer needs enough tissue to be believed.',
    },
    result: 'Nonspecific pleuritis with fibrosis. No malignancy in any of the samples.',
    missed: 'Inflammation in scant material. The pathologist cannot rule out mesothelioma on this.',
    talc: {
      give: false,
      why: 'No sign of cancer, little fluid and no symptoms. There is nothing for talc to treat.',
    },
    drain: { choice: 'tube', why: 'A tube until the lung is up, then out.' },
    next: 'Clinic and imaging for at least a year, often two, and sooner for pain, new fluid or weight loss: some nonspecific pleuritis later proves to be malignant, and asbestos raises the odds.',
  },
  {
    id: 'stuck',
    title: 'A side that has had a tube before',
    story:
      'Age 59, lung adenocarcinoma. A chest tube on this side 3 years ago. A new effusion that comes back, and breathlessness on one flight of stairs.',
    facts: [
      { label: 'Fluid', value: 'Malignant cells, too few for molecular tests' },
      { label: 'CT', value: 'Lung close to the wall at the side' },
      { label: 'SpO₂', value: '93% on room air' },
    ],
    scan: {
      open: 0.36,
      stuck: [
        { space: 5, line: 'mid-axillary', radius: 34 },
        { space: 7, line: 'mid-axillary', radius: 34 },
        { space: 6, line: 'anterior axillary', radius: 30 },
      ],
      strands: true,
    },
    chest: {
      ...chests.metastases,
      // Where the scan shows lung that does not slide.
      adhesions: [
        { at: { space: 5, line: 'mid-axillary' }, weight: 0.6, width: 40, seed: 7 },
        { at: { space: 7, line: 'mid-axillary' }, weight: 0.45, width: 26, seed: 12 },
        { at: { space: 6, line: 'anterior axillary' }, weight: 0.3, width: 32, seed: 2 },
      ],
      fluid: { ml: 1720, ...FLUID.bloody },
      seed: 9,
    },
    needs: { samples: 5, small: 10, onDeposit: true },
    scope: {
      better: 'either',
      why: 'Either can do it. Molecular testing uses up tissue, so with the small forceps take 10 samples or more. A tip that bends helps you see around the strands.',
    },
    result: 'Adenocarcinoma, with enough tissue for molecular testing.',
    missed:
      'Adenocarcinoma, but not enough tissue for the molecular panel. The question that brought the patient here is still open.',
    talc: {
      give: true,
      why: 'Malignant effusion that recurs, symptoms from it, and a lung that comes up apart from a few strands.',
    },
    drain: { choice: 'tube', why: 'After talc the tube keeps the lung against the wall.' },
    next: 'Treatment follows the molecular result. When molecular tests are wanted, the Indian guideline asks for 10 to 12 samples.',
  },
  {
    id: 'septated',
    title: 'Still febrile with a tube in',
    story:
      'Age 71, severe COPD. A week into treatment for pleural infection: a chest tube, antibiotics and six doses of tPA with DNase, and still 38.6 °C.',
    facts: [
      { label: 'Fluid', value: 'pH 7.04, glucose 22 mg/dL, culture negative' },
      { label: 'CT', value: 'A large collection remains around the lung, no thick peel' },
      { label: 'Thoracic surgery', value: 'Too frail for VATS under general anesthesia' },
      { label: 'SpO₂', value: '92% on 2 L/min' },
    ],
    scan: { open: 0.38, strands: true, septa: chests.septated.pockets.septa },
    chest: { ...chests.septated, fluid: { ml: 0, ...FLUID.turbid } },
    needs: { samples: 2, onDeposit: false },
    infected: {
      samples: 2,
      why: 'Send tissue for culture as well as histology. The question is which organism, and whether anything else lies beneath.',
    },
    scope: {
      better: 'either',
      why: 'Fresh fibrin gives way to either. The large closed forceps open a wider hole with each pass. A tip that bends looks around the edge into the next pocket.',
    },
    result:
      'Acute fibrinopurulent pleuritis, no malignancy. Streptococcus intermedius grew from the pleural tissue, though the fluid had grown nothing.',
    missed: 'Fibrin and neutrophils only. Too little tissue for both culture and histology.',
    talc: {
      give: false,
      why: 'This pleura is infected. The treatment is drainage and antibiotics, and talc has no part in it.',
    },
    drain: {
      choice: 'tube',
      why: 'A new chest tube, placed under vision across the opened pockets, and the old one comes out. An indwelling catheter is for drainage at home, not for an infected space that must empty now.',
    },
    next: 'Antibiotics matched to the organism, and ultrasound again within a day or two. If the fever stays or fluid collects again, ask thoracic surgery to look again. A peel needs decortication, which medical thoracoscopy cannot offer.',
  },
]

/** Whether the samples sent are enough for the pathologist to reach the diagnosis. */
export function diagnosed({ needs }: SimPatient, bites: Bite[]) {
  const good = bites.filter((bite) => judgeBite(bite).good)
  const small = needs.samples / (needs.small ?? needs.samples)
  const tissue = good.reduce((sum, bite) => sum + (bite.forceps === 'rigid' ? 1 : small), 0)
  return (
    tissue >= needs.samples - 1e-6 &&
    (!needs.onDeposit || good.some(({ lesion }) => lesion)) &&
    good.filter(({ fat }) => fat).length >= (needs.deep ?? 0)
  )
}
