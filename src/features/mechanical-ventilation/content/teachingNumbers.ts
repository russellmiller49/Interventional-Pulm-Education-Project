import {
  defineTeachingNumbers,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number Mechanical Ventilation teaches, with its source.
 *
 * Copy and components read a value from here rather than typing it. The rows were checked on
 * 2026-10-08 against the ARDS Network protocol summary card (text extracted from the PDF), the
 * PubMed records of the 2017 guideline and the 2015 driving-pressure analysis, and the supplied
 * copy of Tobin's 3rd edition. The owner signed every row on 2026-12-23.
 * Any unsigned rows: `npm run numbers:signoff -- mechanical-ventilation`.
 * The driving-pressure row was rechecked on 2026-10-31 against the AARC 2024 full text.
 */
const CHECK = {
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the source text',
  signedBy: null,
  signedOn: null,
} as const

const card = (locator: string): TeachingNumberCitation => ({
  sourceId: 'ardsnet-arma-2000',
  year: 2000,
  grade: null,
  locator: `Protocol summary card: ${locator}`,
})
const ATS_2017: TeachingNumberCitation = {
  sourceId: 'ats-esicm-sccm-ards-2017',
  year: 2017,
  grade: 'strong recommendation, moderate confidence',
  locator: 'Abstract, Results',
}
/**
 * Owner ruling `mv-354-clinical-checks` (2026-11-14): the asthma chapter's figures are not a strategy
 * for every obstruction. What generalizes is the reasoning about gas trapping.
 */
const ASTHMA_SCOPE =
  'Written for status asthmaticus on controlled ventilation. The reasoning generalizes wherever expiration does not finish (a faster rate or a shorter expiration traps more gas); the figure does not transfer to mucus plugging, an obstructed tube, or every patient with COPD.'
const asthma: TeachingNumberCitation = {
  sourceId: 'tobin-3e-severe-asthma',
  year: 2013,
  grade: null,
  locator: 'Table 30-2, p. 731',
}

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const VENTILATION_NUMBERS = defineTeachingNumbers('mechanical-ventilation', {
  'pbw-male': {
    label: 'Predicted body weight, male',
    value: '50 + 2.3 × (height in inches − 60) kg',
    class: 'consensus',
    sources: [card('Part I, step 1')],
    note: 'In centimeters: 50 + 0.91 × (height − 152.4).',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pbw-female': {
    label: 'Predicted body weight, female',
    value: '45.5 + 2.3 × (height in inches − 60) kg',
    class: 'consensus',
    sources: [card('Part I, step 1')],
    note: 'In centimeters: 45.5 + 0.91 × (height − 152.4).',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vt-ards-goal': {
    label: 'Tidal volume goal in ARDS',
    value: '6 mL/kg PBW',
    class: 'consensus',
    sources: [card('Part I, steps 3 and 4')],
    note: 'The protocol starts at 8 mL/kg and steps down by 1 mL/kg at intervals of 2 hours or less.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vt-ards-range': {
    label: 'Tidal volume range in ARDS',
    value: '4–8 mL/kg PBW',
    class: 'guideline',
    sources: [ATS_2017, card('Plateau pressure goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ATS/ESICM/SCCM 2017, PubMed abstract (doi:10.1164/rccm.201703-0548ST); ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pplat-limit': {
    label: 'Plateau pressure limit',
    value: '≤30 cmH₂O',
    class: 'guideline',
    sources: [card('Plateau pressure goal'), ATS_2017],
    note: 'The ARDS Network card prints ≤30 cmH₂O; the 2017 guideline says below 30 cmH₂O.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image; ATS/ESICM/SCCM 2017, PubMed abstract (doi:10.1164/rccm.201703-0548ST)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pplat-pause': {
    label: 'Inspiratory pause used to read a plateau',
    value: '0.5 seconds',
    class: 'consensus',
    sources: [card('Plateau pressure goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'driving-pressure-reference': {
    label: 'Driving pressure reference (plateau − total PEEP)',
    value: 'about 15 cmH₂O',
    appliesTo: 'A passive patient, with plateau and total PEEP each read on a hold',
    class: 'guideline',
    sources: [
      {
        sourceId: 'aarc-assessment-2024',
        year: 2024,
        grade: 'conditional recommendation, low certainty',
        locator:
          'Recommendation 5; Table 2 prints the target of ≤15 cmH₂O; PICO 1 gives the total-PEEP definition',
      },
      {
        sourceId: 'aoyama-driving-pressure-2018',
        year: 2018,
        grade: null,
        locator: 'Abstract: cutoffs of 13–15 cmH₂O',
      },
      {
        sourceId: 'bugedo-driving-pressure-2017',
        year: 2017,
        grade: null,
        locator: 'Section "Clinical use of driving pressure"',
      },
      {
        sourceId: 'amato-driving-pressure-2015',
        year: 2015,
        grade: 'observational',
        locator: 'Abstract',
      },
      {
        sourceId: 'agrafiotis-driving-pressure-rcts-2026',
        year: 2026,
        grade: null,
        locator: 'Abstract; Results; Table 1',
      },
    ],
    note: 'AARC 2024 prints a target of ≤15 cmH₂O under a conditional, low-certainty suggestion to assess driving pressure. Bugedo 2017 reports suggested cutoffs of 14 to 18 and proposes 15 as a safety limit rather than a target. Trials aimed at ≤14 or ≤10; pooled, they have not shown lower mortality.',
    ...CHECK,
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: AARC 2024 full text and Table 2 page image (doi:10.4187/respcare.12007); Bugedo 2017 full text (PMC5543756); Agrafiotis 2026 full text (PMC13072659, https://doi.org/10.1186/s13054-026-05876-3); Aoyama 2018 and Amato 2015, abstracts only',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'driving-pressure-aarc-target': {
    label: 'Driving pressure target printed by AARC',
    value: '≤15 cmH₂O',
    class: 'guideline',
    sources: [
      {
        sourceId: 'aarc-assessment-2024',
        year: 2024,
        grade: 'conditional recommendation, low certainty',
        locator: 'Recommendation 5; Table 2',
      },
    ],
    note: 'The grade belongs to the suggestion to assess driving pressure. Table 2 prints the target beside it, with no separate grade.',
    ...CHECK,
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: AARC 2024 PDF, Table 2 page image and Recommendation 5 (doi:10.4187/respcare.12007)',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'oxygenation-pao2': {
    label: 'ARDS Network protocol oxygenation goal, PaO₂',
    value: '55–80 mmHg',
    class: 'consensus',
    sources: [card('Oxygenation goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'oxygenation-spo2': {
    label: 'ARDS Network protocol oxygenation goal, SpO₂',
    value: '88–95%',
    class: 'consensus',
    sources: [card('Oxygenation goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'peep-minimum': {
    label: 'Minimum PEEP in the ARDS Network protocol',
    value: '5 cmH₂O',
    class: 'consensus',
    sources: [card('Oxygenation goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'ph-goal': {
    label: 'pH goal in the ARDS Network protocol',
    value: '7.30–7.45',
    class: 'consensus',
    sources: [card('pH goal')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'rate-maximum': {
    label: 'Maximum set respiratory rate in the ARDS Network protocol',
    value: '35 breaths/min',
    class: 'consensus',
    sources: [card('Part I, step 5; acidosis management')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'ph-severe-acidosis': {
    label: 'pH below which the ARDS Network protocol lets tidal volume rise, once the rate is 35',
    value: '7.15',
    class: 'consensus',
    sources: [card('Acidosis management')],
    note: 'Below 7.15 at a rate of 35, tidal volume may rise in 1 mL/kg steps and the plateau goal may be exceeded.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ARDS Network ventilator protocol card (ardsnet.org, file dated 2008-07), p. 1, text and page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-vt': {
    label: 'Tidal volume in severe asthma',
    value: '7–9 mL/kg',
    class: 'expert-reference',
    sources: [asthma],
    note: ASTHMA_SCOPE,
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-rate': {
    label: 'Respiratory rate in severe asthma',
    value: '10–14 breaths/min',
    class: 'expert-reference',
    sources: [asthma],
    note: ASTHMA_SCOPE,
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-flow': {
    label: 'Inspiratory flow in severe asthma',
    value: '60–70 L/min',
    class: 'expert-reference',
    sources: [asthma],
    note: ASTHMA_SCOPE,
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-peep': {
    label: 'Set PEEP in severe asthma on controlled ventilation',
    value: '≤5 cmH₂O',
    class: 'expert-reference',
    sources: [asthma],
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-pplat': {
    label: 'Plateau pressure goal in dynamic hyperinflation (severe asthma)',
    value: '<30 cmH₂O, ideally ≤25',
    class: 'expert-reference',
    sources: [asthma],
    note: ASTHMA_SCOPE,
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'obstruction-ph': {
    label: 'pH accepted in permissive hypercapnia in severe asthma',
    value: '≥7.20',
    class: 'expert-reference',
    sources: [asthma],
    note: ASTHMA_SCOPE,
    ...CHECK,
    checkedBy:
      'Claude, second source check: Tobin, Principles and Practice of Mechanical Ventilation 3e, Table 30-2, p. 731 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

export type VentilationNumberId = (typeof VENTILATION_NUMBERS.rows)[number]['id']

export interface PeepFio2Step {
  readonly fio2: string
  readonly peep: string
}

/** The ARDS Network card's two tables, in the order printed. */
export const PEEP_FIO2_LOWER_PEEP: readonly PeepFio2Step[] = [
  { fio2: '0.3', peep: '5' },
  { fio2: '0.4', peep: '5' },
  { fio2: '0.4', peep: '8' },
  { fio2: '0.5', peep: '8' },
  { fio2: '0.5', peep: '10' },
  { fio2: '0.6', peep: '10' },
  { fio2: '0.7', peep: '10' },
  { fio2: '0.7', peep: '12' },
  { fio2: '0.7', peep: '14' },
  { fio2: '0.8', peep: '14' },
  { fio2: '0.9', peep: '14' },
  { fio2: '0.9', peep: '16' },
  { fio2: '0.9', peep: '18' },
  { fio2: '1.0', peep: '18–24' },
]

export const PEEP_FIO2_HIGHER_PEEP: readonly PeepFio2Step[] = [
  { fio2: '0.3', peep: '5' },
  { fio2: '0.3', peep: '8' },
  { fio2: '0.3', peep: '10' },
  { fio2: '0.3', peep: '12' },
  { fio2: '0.3', peep: '14' },
  { fio2: '0.4', peep: '14' },
  { fio2: '0.4', peep: '16' },
  { fio2: '0.5', peep: '16' },
  { fio2: '0.5', peep: '18' },
  { fio2: '0.5–0.8', peep: '20' },
  { fio2: '0.8', peep: '22' },
  { fio2: '0.9', peep: '22' },
  { fio2: '1.0', peep: '22' },
  { fio2: '1.0', peep: '24' },
]

export const PEEP_FIO2_TABLE_SOURCES: readonly TeachingNumberCitation[] = [
  card('Oxygenation goal, both tables'),
  {
    sourceId: 'ardsnet-alveoli-2004',
    year: 2004,
    grade: null,
    locator: 'Higher PEEP, lower FiO₂ table',
  },
]
