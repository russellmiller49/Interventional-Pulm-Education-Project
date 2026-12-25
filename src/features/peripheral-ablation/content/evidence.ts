export interface Headline {
  id: string
  /** As it appears on a slide. */
  claim: string
  ask: string
  behind: string
  source: string
}

export const headlines: Headline[] = [
  {
    id: 'success',
    claim: '“100% technical success”',
    ask: 'What counted as success?',
    behind:
      'All 30 antennas reached the tumor and delivered the planned energy, and the 1-month scan covered every tumor. At one edge, 10% of tumors had a margin under 5 mm. Nothing here is a cure rate.',
    source: 'NAVABLATE, microwave, 30 patients',
  },
  {
    id: 'safety',
    claim: '“Adverse events in 3.3%”',
    ask: 'Related to the device, or to the day?',
    behind:
      '3.3% were judged related to the device. Counting the procedure and the anesthesia, 70% of patients had an event and 13.3% had one of grade 3.',
    source: 'NAVABLATE, microwave, 30 patients',
  },
  {
    id: 'complete',
    claim: '“90.5% complete ablation”',
    ask: 'When, and by what test?',
    behind:
      'By CT at 12 months. At 6 months it was 93.8%, and success on the day was 99.4%. One trial, three numbers. One patient died of hemoptysis caused by the procedure.',
    source: 'BRONC-RFII, radiofrequency, 126 patients',
  },
  {
    id: 'control',
    claim: '“97.6% control at 3 years”',
    ask: 'Control of what?',
    behind:
      'Of the primary tumor. Add the lobe it sat in and the same trial reads 90.6%. It also has the longest follow-up of these five.',
    source: 'RTOG 0236, stereotactic radiation, 55 patients',
  },
  {
    id: 'survival',
    claim: '“74.3 against 33% alive at 1 year”',
    ask: 'Who chose the treatment?',
    behind:
      'The doctors did. 41 patients fit enough for pulsed field were matched with 50 who did not have it. Matching cannot see frailty.',
    source: 'Moore 2025, pulsed field in stage IV',
  },
]

export interface ControlRow {
  label: string
  detail: string
  value: number
  route: 'bronch' | 'other'
  when: string
  counted: string
  n: string
}

/** Local control as each study counted it. */
export const controlRows: ControlRow[] = [
  {
    label: 'Stereotactic radiation',
    detail: 'RTOG 0236',
    value: 97.6,
    route: 'other',
    when: '3 years',
    counted: 'Primary tumor control',
    n: '55 patients',
  },
  {
    label: 'Percutaneous microwave',
    detail: 'Wang 2025',
    value: 95.5,
    route: 'other',
    when: '1 year',
    counted: 'Local control',
    n: '126 in both arms',
  },
  {
    label: 'Percutaneous radiofrequency',
    detail: 'ACOSOG Z4033',
    value: 68.9,
    route: 'other',
    when: '1 year',
    counted: 'Free of local recurrence',
    n: '51 patients',
  },
  {
    label: 'Bronchoscopic microwave',
    detail: 'Wang 2025',
    value: 95,
    route: 'bronch',
    when: '1 year',
    counted: 'Local control',
    n: '126 in both arms',
  },
  {
    label: 'Bronchoscopic radiofrequency, cone-beam CT',
    detail: 'Hong 2025',
    value: 97.2,
    route: 'bronch',
    when: '1 year',
    counted: 'Free of local progression',
    n: '46 patients in all',
  },
  {
    label: 'Bronchoscopic radiofrequency, fluoroscopy',
    detail: 'Hong 2025',
    value: 55.4,
    route: 'bronch',
    when: '1 year',
    counted: 'Free of local progression',
    n: '46 patients in all',
  },
  {
    label: 'Bronchoscopic radiofrequency',
    detail: 'BRONC-RFII',
    value: 90.5,
    route: 'bronch',
    when: '1 year',
    counted: 'Complete ablation on CT',
    n: '126 patients',
  },
  {
    label: 'Bronchoscopic cryo',
    detail: 'Xu 2026',
    value: 86.7,
    route: 'bronch',
    when: '110 days',
    counted: 'Local control',
    n: '14 patients',
  },
]

export const sideBySide: { label: string; bronch: number; other: number; note: string }[] = [
  { label: 'Local control, 1 year', bronch: 95, other: 95.5, note: 'No difference seen' },
  {
    label: 'Alive without progression, 1 year',
    bronch: 91.7,
    other: 90.9,
    note: 'No difference seen',
  },
  { label: 'Chest pain', bronch: 10, other: 66.7, note: 'p < 0.001' },
  { label: 'Pneumothorax aspirated', bronch: 3.3, other: 18.8, note: 'p = 0.006' },
]

/** Registered trials, read on ClinicalTrials.gov on 24 December 2026. */
export const trialsRead = '24 December 2026'
export const trials: { id: string; question: string; size: string; status: string }[] = [
  {
    id: 'NCT07722182',
    question: 'Bronchoscopic microwave or stereotactic radiation, phase 2',
    size: '100',
    status: 'Not yet recruiting',
  },
  {
    id: 'NCT07741344',
    question: 'Microwave or surgery',
    size: '292',
    status: 'Registered',
  },
  {
    id: 'NCT06052098',
    question: 'Radiofrequency through the airway or through the chest wall',
    size: '110',
    status: 'Registered',
  },
  {
    id: 'NCT06572540',
    question: 'Cryo through the airway or through the chest wall',
    size: '110',
    status: 'Registered',
  },
  {
    id: 'NCT07487064',
    question: 'Pulsed field, large setting, then resection',
    size: '25',
    status: 'Recruiting',
  },
  {
    id: 'NCT06840288',
    question: 'Ablation registry, one cancer center',
    size: '250',
    status: 'Recruiting',
  },
]
