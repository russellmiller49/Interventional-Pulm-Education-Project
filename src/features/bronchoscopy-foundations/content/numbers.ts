import { SOURCE_BY_ID, type BronchSourceId } from '../data/sources'

/**
 * The numbers register: every clinical number the course teaches, written once.
 *
 * A lesson never types a clinical number. It writes `num('platelets-biopsy')`, which leaves a token
 * in the copy; the section registry resolves the token to the value before anything renders, and
 * records which rows each card used so the card can name its sources in one line. The validators
 * refuse a clinical digit typed by hand (`handTypedDigitErrors`), so a value cannot drift away from
 * its source, and a guideline update is one edit here.
 *
 * Each row carries its class, its sources with their grade, when it was checked and by whom, and
 * the faculty signature. Nothing ships to learners on an unsigned row: `unsignedNumberIds` is the
 * release gate, and it is checked whenever the module's release stage is `published`.
 *
 * Row numbers are the rows of the rewrite plan's register (2026-10-08). A plan row with several
 * values has one entry per value here, so a sentence can use each on its own.
 */
export type NumberClass =
  /** A value a guideline or consensus statement recommends. Taught exactly, with its source. */
  | 'guideline'
  /** A property of a device class, from the instructions for the scopes the unit uses. */
  | 'device'
  /** Set by the institution. Shown when configured; otherwise the row's fallback wording. */
  | 'local-slot'

export type NumberStatus =
  /** Checked against the source text; waiting for the faculty signature. */
  | 'verified'
  /** Signed by faculty. The only status a published course may use. */
  | 'signed'
  /** Named in the plan, value not yet taken from its source. Cannot be used in copy. */
  | 'to-extract'
  /** A local slot with no guideline value. */
  | 'local-slot'

export interface NumberCitation {
  readonly sourceId: BronchSourceId
  /** The source's own grade for this recommendation, as printed. */
  readonly grade: string | null
  /** Recommendation number, table, figure or page. Null until recorded. */
  readonly locator: string | null
}

export interface NumberRow {
  /** The plan's register row. */
  readonly row: number
  readonly label: string
  /** The words that replace the token. Null until extracted, and for a slot with no guideline value. */
  readonly value: string | null
  /** What a local slot says when the institution has not set it. */
  readonly fallback?: string
  readonly class: NumberClass
  readonly status: NumberStatus
  readonly sources: readonly NumberCitation[]
  /** ISO date the value was checked against its source. */
  readonly checkedOn: string | null
  readonly checkedBy: string | null
  /** Faculty signature. Null until Russell Miller signs the row. */
  readonly signedBy: string | null
  /** Anything the sources disagree on; shown in the sources panel, never in the lesson. */
  readonly note?: string
  /** A definition (a grading scale), not a threshold a local protocol could set differently. */
  readonly isDefinition?: true
}

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time, and approved five more by message the same day. `checkedBy` still says
 * who read the source. Never spread it into a shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  status: 'signed',
  signedBy: 'Russell Miller, 2026-12-23',
} as const

const PLAN = { checkedOn: '2026-10-08', checkedBy: 'Rewrite plan register', signedBy: null }
const ATS_BAL: NumberCitation = { sourceId: 'U6', grade: null, locator: null }
const NASHVILLE: NumberCitation = {
  sourceId: 'U15',
  grade: 'Delphi consensus',
  locator: 'Results; Figure 5',
}
const NASHVILLE_CHECK = {
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the PMC article text',
  signedBy: 'Russell Miller, 2026-10-08',
  isDefinition: true,
} as const
/** A row taken from its source by an agent and spot-checked. Unsigned until a row adds its own signature. */
const EXTRACTED = (copy: string) => ({
  checkedOn: '2026-10-08',
  checkedBy: `Claude, against ${copy}`,
  signedBy: null,
})
const VAP = (grade: string, locator: string): NumberCitation => ({ sourceId: 'U7', grade, locator })
const VAP_NOTE =
  'The guideline suggests withholding antibiotics when an invasive quantitative culture grows less than this. It prefers noninvasive sampling with semiquantitative culture to diagnose VAP (Section I; weak recommendation, low-quality evidence).'
const ASA = (locator: string): NumberCitation => ({ sourceId: 'U1', grade: null, locator })
const ASA_FASTING = (locator: string): NumberCitation => ({
  sourceId: 'U25',
  grade: null,
  locator,
})
/** Read from the journal's own full text on 2026-11-14. Unsigned until a row adds its own signature. */
const ASA_FASTING_CHECK = {
  checkedOn: '2026-11-14',
  checkedBy: 'Claude, against the journal full text (Anesthesiology 2017;126:376–393)',
  signedBy: null,
} as const
const ASA_COPY = 'a hosted copy of the journal PDF (Anesthesiology 2018;128:437–479)'
const METHB = (grade: string | null, locator: string): NumberCitation => ({
  sourceId: 'U17',
  grade,
  locator,
})
const METHB_COPY = 'the publisher’s version of the article (Am J Hematol 2021;96:1666–1678)'
const FLUMAZENIL_ROW = {
  class: 'guideline',
  status: 'signed',
  sources: [
    {
      sourceId: 'U20',
      grade: null,
      locator: 'Dosage and administration: reversal of conscious sedation',
    },
  ],
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the DailyMed label text',
  signedBy: 'Russell Miller, 2026-10-08',
} as const
/** The dose Russell Miller chose on 2026-10-08: the expert panel's, not the product label's (U18). */
const METHYLENE_BLUE_ROW = {
  class: 'guideline',
  status: 'signed',
  sources: [METHB(null, 'Methylene blue (methylthioninium chloride)')],
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the Europe PMC full text (PMC9291883)',
  signedBy: 'Russell Miller, 2026-10-08',
  note: 'The product label (U18) gives 1 mg/kg over 5–30 minutes with a repeat at one hour; faculty chose the expert panel’s regimen. Avoid in G6PD deficiency; serotonin syndrome with serotonergic drugs.',
} as const
const SCOPE_CLASS_ROW = {
  class: 'device',
  status: 'verified',
  checkedOn: '2026-12-23',
  checkedBy:
    'Claude, against FDA 510(k) summaries K222861 and K250862, the manufacturers’ product pages and the Ambu specification sheet',
  signedBy: null,
} as const

const ROWS = {
  // 1 · Fasting
  /*
   * Fasting (owner ruling r2-554-bf-fasting, 2026-11-15): the unconditional 4 hours for food is
   * replaced by the ASA framework for the elective population, as in EBUS Guided. BTS 2013's 4
   * hours stays here as history, in the note.
   */
  'fasting-solids': {
    row: 1,
    label: 'Fasting before elective sedation or anesthesia: solid food',
    value:
      'at least 6 hours after a light meal, and typically 8 hours or more after fried or fatty food or meat',
    class: 'guideline',
    sources: [ASA_FASTING('Recommendations for Solids and Nonhuman Milk; Table 1')],
    ...ASA_FASTING_CHECK,
    note: 'Written for healthy patients having an elective procedure under general anesthesia, regional anesthesia or procedural sedation. BTS 2013 (grade D) and ICS/NCCP(I)/IAB 2019 (3A) gave 4 hours for food before flexible bronchoscopy, as this row recorded them until 2026-11-14; neither was re-read for this change. That is earlier bronchoscopy guidance and no longer the default taught here.',
    checkedBy:
      'Claude, second source check: ASA fasting 2017 journal full text; also BTS 2013 full text (local copy of the BTS PDF) p. i4 and ICS/NCCP(I)/IAB 2019 full text (PMC6681731), fasting section',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'fasting-clear-fluids': {
    row: 1,
    label: 'Fasting before elective sedation or anesthesia: clear liquids',
    value: '2 hours',
    class: 'guideline',
    sources: [
      { sourceId: 'U25', grade: null, locator: 'Recommendations for Clear Liquids; Table 1' },
      {
        sourceId: 'U14',
        grade: 'D',
        locator: 'Summary of recommendations, Patient satisfaction, p. i4',
      },
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "What should be the optimum duration of fasting before flexible bronchoscopy?"',
      },
    ],
    ...ASA_FASTING_CHECK,
    note: 'The same 2 hours is in BTS 2013 and ICS/NCCP(I)/IAB 2019; both were read for this row on 2026-12-23.',
    checkedBy:
      'Claude, second source check: ASA fasting 2017 full text; BTS 2013 full text (local copy of the BTS PDF) p. i4; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 2 · Oxygen trigger
  'oxygen-trigger': {
    row: 2,
    label: 'The latest point to act on a falling saturation',
    value: 'a fall of more than 4% from baseline, or SpO₂ under 90% for over 1 minute',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'D',
        locator: 'Summary of recommendations, Hypoxaemia, p. i1',
      },
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "Is oxygen supplementation routinely required during flexible bronchoscopy?"',
      },
      ASA('Recommendations for supplemental oxygen, p. 444'),
    ],
    note: 'The figures are from BTS 2013 and ICS/NCCP(I)/IAB 2019, which use them to start oxygen. ASA 2018 gives oxygen throughout moderate sedation unless it is contraindicated and prints no trigger. Faculty decision, 2026-12-23: teach oxygen from the start, and keep these figures as the latest point to act.',
    ...PLAN,
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i1; ICS/NCCP(I)/IAB 2019 full text (PMC6681731); ASA sedation 2018 full text pp. 443, 444 and 451',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 3 · Spray-as-you-go
  'lidocaine-spray-concentration': {
    row: 3,
    label: 'Lidocaine concentration for spray-as-you-go',
    value: '1%',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'A',
        locator: 'Summary of recommendations, Topical anaesthesia, p. i2',
      },
      {
        sourceId: 'U2',
        grade: '1A',
        locator:
          'Recommendation under "What is the optimum lignocaine concentration for "spray-as-you-go" technique?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i2; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 4 · Nebulized lidocaine
  'nebulized-lidocaine': {
    row: 4,
    label: 'Nebulized lidocaine',
    value: 'not recommended',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'B',
        locator: 'Summary of recommendations, Topical anaesthesia, p. i2',
      },
      {
        sourceId: 'U2',
        grade: '1A',
        locator:
          'Recommendation under "Should nebulized lignocaine be administered for topical anesthesia during flexible bronchoscopy?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i2; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 5 · Lidocaine ceiling
  'lidocaine-ceiling': {
    row: 5,
    label: 'Total lidocaine: the upper limit one bronchoscopy guideline suggests',
    value: '8.0 mg/kg',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '2A',
        locator:
          'Recommendation under "What is the maximum permissible dose limit of lignocaine to be used?"',
      },
    ],
    note: 'Only the 2019 guideline prints this limit. BTS 2013 sets no ceiling: use the lowest dose that controls cough (p. i2, grade D). The U.S. label for the 4% topical solution is lower (row lidocaine-label-limit). Faculty decision, 2026-12-23: name both, and send the learner to the unit’s limit.',
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 full text (local copy of the BTS PDF) p. i2',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lidocaine-label-limit': {
    row: 5,
    label: 'Total lidocaine: the U.S. label limit for the 4% topical solution, healthy adults',
    value: 'no more than 4.5 mg/kg, and under 300 mg in all',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U28',
        grade: null,
        locator: 'Dosage and administration: maximum recommended dosages, normal healthy adults',
      },
    ],
    note: 'The label is for the 4% topical solution. It says the dose should be kept below 300 mg and should never exceed 4.5 mg/kg.',
    ...PLAN,
    checkedBy: 'Claude, against the label text dated 2026-12-01 (openFDA)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 6 · Midazolam
  'midazolam-draw-up-under-70': {
    row: 6,
    label: 'Midazolam drawn up at the start, patient under 70',
    value: '5 mg',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'D',
        locator: 'Summary of recommendations, Benzodiazepines, p. i2',
      },
    ],
    ...PLAN,
    checkedBy: 'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i2',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'midazolam-draw-up-over-70': {
    row: 6,
    label: 'Midazolam drawn up at the start, patient over 70',
    value: '2 mg',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'D',
        locator: 'Summary of recommendations, Benzodiazepines, p. i2',
      },
    ],
    ...PLAN,
    checkedBy: 'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i2',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 7 · Platelets
  'platelets-bal': {
    row: 7,
    label: 'Minimum platelet count for BAL',
    value: '20,000/µL',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3B',
        locator:
          'Recommendation under "What should be the minimum platelet count for bronchoscopic sampling?"',
      },
      {
        sourceId: 'U14',
        grade: 'D',
        locator: 'Summary of recommendations, Bleeding complications, p. i1',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i1; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'platelets-biopsy': {
    row: 7,
    label: 'Minimum platelet count for endobronchial or transbronchial biopsy',
    value: '50,000/µL',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3B',
        locator:
          'Recommendation under "What should be the minimum platelet count for bronchoscopic sampling?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 full text (local copy of the BTS PDF) p. i1',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 8 · P2Y12 inhibitors
  'p2y12-hold': {
    row: 8,
    label: 'Stop clopidogrel or ticagrelor before biopsy',
    value: 'at least 5 days',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '2A',
        locator:
          'Recommendation under "Should antiplatelet agents be discontinued before bronchoscopy?"',
      },
    ],
    note: 'BTS 2013 says stop clopidogrel 7 days before (grade C, p. i1). Both guidelines continue low-dose aspirin. Prasugrel has its own row.',
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 full text (local copy of the BTS PDF) p. i1; U.S. labels for clopidogrel and ticagrelor (openFDA)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'prasugrel-hold': {
    row: 8,
    label: 'Stop prasugrel before biopsy',
    value: 'at least 7 days',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U29',
        grade: null,
        locator:
          'Dosage and administration; Warnings and precautions: discontinue before any surgery',
      },
      { sourceId: 'U30', grade: null, locator: 'Antiplatelet drug table' },
    ],
    note: 'The label figure is for any surgery. ICS/NCCP(I)/IAB 2019 gives at least 5 days for all three drugs. Faculty decision, 2026-12-23: teach the hold by drug.',
    ...PLAN,
    checkedBy:
      'Claude, against the prasugrel label text dated 2025-03-02 (openFDA) and the Eur Respir Rev 2017 full text (PMC9488780)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 9 · Warfarin and NOACs
  'warfarin-hold': {
    row: 9,
    label: 'Stop warfarin before biopsy',
    value: 'at least 5 days',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "In patients receiving anticoagulation, how should the therapy be modified before flexible bronchoscopy?"',
      },
      { sourceId: 'U14', grade: 'good practice point', locator: 'Appendix 7, p. i37' },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 Appendix 7 page image, p. i37',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'inr-before-biopsy': {
    row: 9,
    label: 'INR before biopsy',
    value: 'under 1.5',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "In patients receiving anticoagulation, how should the therapy be modified before flexible bronchoscopy?"',
      },
      { sourceId: 'U14', grade: 'good practice point', locator: 'Appendix 7, p. i37' },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 Appendix 7 page image, p. i37',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'noac-hold': {
    row: 9,
    label: 'Stop a NOAC before biopsy',
    value: 'at least 2 days',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "In patients receiving anticoagulation, how should the therapy be modified before flexible bronchoscopy?"; Appendix 2',
      },
    ],
    ...PLAN,
    note: 'Appendix 2 gives 72 hours for dabigatran in renal failure. BSG/ESGE 2021 and the 2017 European Respiratory Review paper give longer dabigatran holds when clearance is below 50 mL/min.',
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731) with Appendix 2; BSG/ESGE 2021 (PMC8355884); ERR 2017 (PMC9488780); AFP 2023 summary of CHEST 2022',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 10 · After sedation
  'post-sedation-restriction': {
    row: 10,
    label: 'No driving, machinery or legal documents after sedation',
    value: '24 hours',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U14',
        grade: 'good practice point',
        locator: 'Summary of recommendations, Patient satisfaction, p. i4',
      },
    ],
    ...PLAN,
    checkedBy: 'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i4',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 11 · Endobronchial biopsies
  'endobronchial-biopsy-minimum': {
    row: 11,
    label: 'Biopsies of a visible endobronchial tumour',
    value: 'at least 5',
    class: 'guideline',
    sources: [
      { sourceId: 'U14', grade: 'D', locator: 'Summary of recommendations, Lung cancer, p. i2' },
    ],
    ...PLAN,
    note: 'ICS/NCCP(I)/IAB 2019 recommends at least 4–5 specimens (3A). More may be needed for molecular testing.',
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i2; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 12 · Imaging after TBLB
  'cxr-after-tblb': {
    row: 12,
    label: 'Chest radiograph after transbronchial biopsy',
    value: 'only if the patient is symptomatic or pneumothorax is suspected',
    class: 'guideline',
    sources: [
      { sourceId: 'U14', grade: 'D', locator: 'Summary of recommendations, Pneumothorax, p. i1' },
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "Should postprocedure chest radiograph be routinely performed following transbronchial lung biopsy?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: BTS 2013 full text (local copy of the BTS PDF) p. i1; ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 13 · BAL technique
  'bal-total-volume': {
    row: 13,
    label: 'Total saline instilled for BAL',
    value: '100–300 mL',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-aliquots': {
    row: 13,
    label: 'Number of BAL aliquots',
    value: '3–5',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-suction-ceiling': {
    row: 13,
    label: 'Suction pressure during BAL',
    value: 'under 100 mmHg',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  // 14 · BAL return
  'bal-return-optimal': {
    row: 14,
    label: 'Optimal BAL return',
    value: '30% or more',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-return-minimum': {
    row: 14,
    label: 'Minimum BAL return',
    value: '5%',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-abort-rule': {
    row: 14,
    label: 'Abort the lavage when the return is',
    value: 'less than 5% of each aliquot',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-cell-analysis-volume': {
    row: 14,
    label: 'Pooled volume needed for cell analysis',
    value: '10–20 mL',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-cell-analysis-minimum': {
    row: 14,
    label: 'Least pooled volume for cell analysis',
    value: '5 mL',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  'bal-epithelial-flag': {
    row: 14,
    label: 'Epithelial cells that flag a suboptimal sample',
    value: 'over 5%',
    class: 'guideline',
    status: 'signed',
    sources: [ATS_BAL],
    ...PLAN,
    signedBy: 'Russell Miller, 2026-10-11',
  },
  // 15 · Quantitative cultures for VAP
  'vap-bal-threshold': {
    row: 15,
    label: 'Quantitative BAL culture: the threshold for suspected VAP',
    value: '10⁴ CFU/mL',
    class: 'guideline',
    status: 'signed',
    sources: [VAP('weak recommendation, very low-quality evidence', 'Section II recommendation')],
    ...EXTRACTED('the PMC article text (PMC4981759), sections I and II'),
    signedBy: 'Russell Miller, 2026-10-11',
    note: VAP_NOTE,
  },
  'vap-brush-threshold': {
    row: 15,
    label: 'Quantitative protected-brush culture: the threshold for suspected VAP',
    value: '10³ CFU/mL',
    class: 'guideline',
    status: 'signed',
    sources: [VAP('weak recommendation, very low-quality evidence', 'Section II recommendation')],
    ...EXTRACTED('the PMC article text (PMC4981759), sections I and II'),
    signedBy: 'Russell Miller, 2026-10-11',
    note: VAP_NOTE,
  },
  // 16 · Tube and scope
  'tube-scope-margin': {
    row: 16,
    label: 'Tube inner diameter larger than the scope outer diameter by',
    value: 'at least 2.0 mm',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: 'UPP (usual practice point)',
        locator:
          'Recommendation under "What is the optimum size of bronchoscope and endotracheal tube for performing flexible bronchoscopy in intensive care unit patients?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 full text (local copy of the BTS PDF) p. i23 and Appendix 11, p. i41',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'working-channel-minimum': {
    row: 16,
    label: 'Working channel for bronchoscopy in a ventilated patient',
    value: 'at least 2 mm',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: 'UPP (usual practice point)',
        locator:
          'Recommendation under "What is the optimum size of bronchoscope and endotracheal tube for performing flexible bronchoscopy in intensive care unit patients?"',
      },
    ],
    ...PLAN,
    checkedBy: 'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 17 · Ventilator settings
  'vent-fio2': {
    row: 17,
    label: 'FiO₂ for bronchoscopy on the ventilator',
    value: '100%',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "What changes should be made in ventilator settings during flexible bronchoscopy in mechanically ventilated patients?"',
      },
    ],
    ...PLAN,
    checkedBy:
      'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731); BTS 2013 full text (local copy of the BTS PDF) p. i23',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vent-fio2-lead-time': {
    row: 17,
    label: 'Start the raised FiO₂ before the procedure',
    value: 'at least 5–10 minutes',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: '3A',
        locator:
          'Recommendation under "What changes should be made in ventilator settings during flexible bronchoscopy in mechanically ventilated patients?"',
      },
    ],
    ...PLAN,
    checkedBy: 'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vent-tidal-volume-increase': {
    row: 17,
    label: 'Tidal volume may be raised during the procedure by',
    value: '100–150 mL',
    class: 'guideline',
    sources: [
      {
        sourceId: 'U2',
        grade: 'good practice',
        locator:
          'Ventilator settings during flexible bronchoscopy in mechanically ventilated patients',
      },
    ],
    ...PLAN,
    checkedOn: '2026-12-23',
    checkedBy: 'Claude, second source check: ICS/NCCP(I)/IAB 2019 full text (PMC6681731)',
    note: 'Printed as "may be increased", a usual practice point without research evidence. The same passage records a second strategy: limit the pressure and accept a smaller tidal volume to avoid dynamic hyperinflation, at the risk of hypercarbia.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 18 · Bleeding grades (Nashville)
  'nashville-grade-1': {
    row: 18,
    label: 'Nashville grade 1',
    value: 'suction for less than 1 minute, or a wedge, and the bleeding stops by itself',
    class: 'guideline',
    status: 'signed',
    sources: [NASHVILLE],
    ...NASHVILLE_CHECK,
  },
  'nashville-grade-2': {
    row: 18,
    label: 'Nashville grade 2',
    value:
      'suction for more than 1 minute, or a repeat wedge, or cold saline, a vasoactive drug or a thrombogenic agent',
    class: 'guideline',
    status: 'signed',
    sources: [NASHVILLE],
    ...NASHVILLE_CHECK,
  },
  'nashville-grade-3': {
    row: 18,
    label: 'Nashville grade 3',
    value:
      'selective intubation with a tube or a bronchial blocker for less than 20 minutes, or stopping the procedure early',
    class: 'guideline',
    status: 'signed',
    sources: [NASHVILLE],
    ...NASHVILLE_CHECK,
  },
  'nashville-grade-4': {
    row: 18,
    label: 'Nashville grade 4',
    value:
      'selective intubation for more than 20 minutes, new ICU admission, red-cell transfusion, bronchial artery embolization or resuscitation',
    class: 'guideline',
    status: 'signed',
    sources: [NASHVILLE],
    ...NASHVILLE_CHECK,
  },
  // 19 · Reversal and monitoring
  'sedation-check-interval': {
    row: 19,
    label: 'Moderate sedation: how often to check the response to voice and the blood pressure',
    value: 'every 5 minutes',
    class: 'guideline',
    sources: [ASA('Recommendations for patient monitoring, p. 443')],
    ...EXTRACTED(ASA_COPY),
    note: 'Printed as an example ("e.g., at 5-min intervals"). The same page asks for continuous pulse oximetry with alarms, capnography unless the procedure precludes it, and a designated person other than the operator to watch the patient.',
    checkedBy: 'Claude, second source check: ASA 2018 full text, p. 443',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'reversal-discharge-wait': {
    row: 19,
    label: 'After the last dose of a reversal agent, wait before discharge',
    value: 'up to 2 hours',
    class: 'guideline',
    sources: [ASA('Table 5, recovery and discharge criteria')],
    ...EXTRACTED(ASA_COPY),
    note: 'The recommendation itself (p. 448) says "a sufficient time"; the figure is printed only in Table 5.',
    checkedBy: 'Claude, second source check: ASA 2018 full text, p. 448 and Table 5, p. 465',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'flumazenil-first-dose': {
    row: 19,
    label: 'Flumazenil to reverse a benzodiazepine: the first dose',
    value: '0.2 mg intravenously over 15 seconds',
    ...FLUMAZENIL_ROW,
  },
  'flumazenil-repeat': {
    row: 19,
    label: 'Flumazenil: further doses if the patient is not awake enough after 45 seconds',
    value: '0.2 mg every 60 seconds, to a total of 1 mg',
    ...FLUMAZENIL_ROW,
    note: 'Most patients respond to 0.6–1 mg.',
  },
  'flumazenil-resedation': {
    row: 19,
    label: 'Flumazenil for resedation',
    value:
      'repeat at 20-minute intervals, no more than 1 mg at a time and no more than 3 mg in an hour',
    ...FLUMAZENIL_ROW,
    note: 'Given at 0.2 mg a minute. It can provoke seizures or withdrawal in a patient dependent on benzodiazepines.',
  },
  'naloxone-dose': {
    row: 19,
    label: 'Naloxone to reverse an opioid: the dose',
    value: '0.1–0.2 mg intravenously every 2–3 minutes until the patient responds',
    class: 'guideline',
    status: 'signed',
    sources: [
      {
        sourceId: 'U21',
        grade: null,
        locator: 'Dosage and administration: usage in adults, postoperative opioid depression',
      },
    ],
    checkedOn: '2026-10-08',
    checkedBy: 'Claude, against the DailyMed label text',
    signedBy: 'Russell Miller, 2026-10-08',
    note: 'Titrate to adequate ventilation and alertness; a larger dose than needed reverses analgesia and raises blood pressure. ASA 2018 names the agent and prints no dose.',
  },
  // 21 · Methemoglobinemia
  'methb-oximeter-plateau': {
    row: 21,
    label: 'Methemoglobinemia: where the pulse oximeter reading settles',
    value: 'about 85%',
    class: 'guideline',
    sources: [{ sourceId: 'U17', grade: null, locator: 'Question 1, pulse oximetry' }],
    ...EXTRACTED(METHB_COPY),
    note: 'Confirm with co-oximetry (Question 3). The source does not use the term "saturation gap".',
    checkedBy:
      'Claude, second source check: Iolascon 2021 full text (PMC9291883); Br J Haematol 2026 review full text (PMC13570158)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'methb-treat-symptomatic': {
    row: 21,
    label: 'Methemoglobin level at which to treat a patient with symptoms',
    value: '20%',
    class: 'guideline',
    sources: [
      { sourceId: 'U26', grade: null, locator: 'Management, Acute methaemoglobinaemia' },
      {
        sourceId: 'U17',
        grade: null,
        locator:
          'Question 4 (neonatal and childhood section); Question 5, acute setting, for adults with symptoms',
      },
    ],
    ...EXTRACTED(METHB_COPY),
    note: 'Sources print "above" this level. The 2021 paper prints the 20%/30% pair in its childhood section; the 2026 review applies it to acute methemoglobinemia in general.',
    checkedBy:
      'Claude, second source check: Iolascon 2021 full text; Br J Haematol 2026 review full text (PMC13570158, doi 10.1111/bjh.70647)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'methb-treat-asymptomatic': {
    row: 21,
    label: 'Methemoglobin level at which to treat a patient without symptoms',
    value: '30%',
    class: 'guideline',
    sources: [
      { sourceId: 'U26', grade: null, locator: 'Management, Acute methaemoglobinaemia' },
      { sourceId: 'U17', grade: null, locator: 'Question 4 (neonatal and childhood section)' },
    ],
    ...EXTRACTED(METHB_COPY),
    note: 'Sources print "above" this level. The 2021 panel favored monitoring adults with few or no symptoms; The 2021 paper prints the 20%/30% pair in its childhood section; the 2026 review applies it to acute methemoglobinemia in general.',
    checkedBy:
      'Claude, second source check: Iolascon 2021 full text; Br J Haematol 2026 review full text (PMC13570158, doi 10.1111/bjh.70647)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'methylene-blue-dose': {
    row: 21,
    label: 'Methylene blue, first dose',
    value: '1–2 mg/kg (0.2 mL/kg of a 1% solution) intravenously over 3–5 minutes',
    ...METHYLENE_BLUE_ROW,
  },
  'methylene-blue-repeat': {
    row: 21,
    label: 'Methylene blue, repeat dose',
    value: '1 mg/kg if the methemoglobin level has not fallen substantially within 30–60 minutes',
    ...METHYLENE_BLUE_ROW,
  },
  'methylene-blue-response-time': {
    row: 21,
    label: 'Methylene blue: when the methemoglobin level should have fallen',
    value: 'about 1 hour',
    ...METHYLENE_BLUE_ROW,
  },
  'methylene-blue-long-acting-repeat': {
    row: 21,
    label: 'Methylene blue after dapsone or another long-acting oxidant: repeat dosing',
    value: 'every 6–8 hours for up to 2–3 days',
    ...METHYLENE_BLUE_ROW,
  },
  'methylene-blue-infusion': {
    row: 21,
    label: 'Methylene blue after a long-acting oxidant: continuous infusion',
    value: '0.1–0.25 mg/kg/hr',
    ...METHYLENE_BLUE_ROW,
  },
  // 22 · Scope classes, by the outer diameter of the distal end and the working channel.
  // The class ranges are Russell Miller's (2026-12-23). The locators name scopes whose published
  // sizes sit at the ends of each range. Nominal sizes; the insertion tube can be wider.
  'scope-ultrathin-od': {
    row: 22,
    label: 'Ultrathin bronchoscope: outer diameter at the distal end',
    value: '3.2 mm or less',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator: 'BF-MP190F 3.0 mm (product page); BF-XP190 3.1 mm (K250862)',
      },
      {
        sourceId: 'U27',
        grade: null,
        locator: '2.7/1.2: distal tip 3.0 mm, insertion cord 2.7 mm',
      },
    ],
    note: 'Usually 2.7–3.1 mm. A 2.2 mm neonatal scope has no working channel.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-ultrathin-channel': {
    row: 22,
    label: 'Ultrathin bronchoscope: working channel',
    value: '1.2–1.7 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator: 'BF-XP190 1.2 mm (K250862); BF-MP190F 1.7 mm (product page)',
      },
    ],
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-thin-od': {
    row: 22,
    label: 'Thin bronchoscope: outer diameter at the distal end',
    value: '3.8–4.2 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator: 'BF-P190 4.2 mm, insertion tube 4.1 mm (K250862, p. 12)',
      },
    ],
    note: 'The Ambu aScope 5 Broncho 4.2/2.2 is named for its 4.2 mm insertion cord; its tip is 4.4 mm.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-thin-channel': {
    row: 22,
    label: 'Thin bronchoscope: working channel',
    value: '2.0–2.2 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      { sourceId: 'U19', grade: null, locator: 'BF-P190 2.0 mm (K250862, p. 12)' },
      { sourceId: 'U27', grade: null, locator: '4.2/2.2: instrument channel 2.2 mm' },
    ],
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-diagnostic-od': {
    row: 22,
    label: 'Standard diagnostic bronchoscope: outer diameter at the distal end',
    value: '4.8–5.5 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator:
          'BF-Q190 4.8 mm (product page); BF-H1100 4.9 mm and BF-H190 5.5 mm (K222861, p. 13)',
      },
    ],
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-diagnostic-channel': {
    row: 22,
    label: 'Standard diagnostic bronchoscope: working channel',
    value: '2.0–2.2 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator: 'BF-H190 2.0 mm and BF-H1100 2.2 mm (K222861, p. 13)',
      },
    ],
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-therapeutic-od': {
    row: 22,
    label: 'Therapeutic bronchoscope: outer diameter at the distal end',
    value: '5.8–6.2 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator:
          'BF-1TH1100 5.8 mm and BF-1TH190 6.2 mm (K222861, p. 15); BF-XT190 6.1 mm (K250862)',
      },
    ],
    note: 'The insertion tube is wider than the tip on the BF-1TH1100 (6.1 mm) and the BF-XT190 (6.3 mm).',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'scope-therapeutic-channel': {
    row: 22,
    label: 'Therapeutic bronchoscope: working channel',
    value: '2.8–3.2 mm',
    ...SCOPE_CLASS_ROW,
    sources: [
      {
        sourceId: 'U19',
        grade: null,
        locator:
          'BF-1TH190 2.8 mm and BF-1TH1100 3.0 mm (K222861, p. 15); BF-XT190 3.2 mm (K250862)',
      },
    ],
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // 23 · Topical vasoconstrictor
  'topical-vasoconstrictor': {
    row: 23,
    label: 'Topical vasoconstrictor for airway bleeding: agent and concentration',
    value: null,
    fallback: 'the agent and concentration in your local protocol',
    class: 'local-slot',
    status: 'local-slot',
    sources: [],
    checkedOn: null,
    checkedBy: null,
    signedBy: null,
  },
} as const satisfies Record<string, NumberRow>

export type NumberId = keyof typeof ROWS

export const NUMBER_REGISTER: Readonly<Record<NumberId, NumberRow>> = ROWS
export const NUMBER_IDS = Object.keys(ROWS) as readonly NumberId[]

/**
 * The institution's own values, by register id. A configured value replaces the guideline value
 * wherever the row is used, and fills a local slot. Empty until the institution sets one.
 */
export const INSTITUTION_VALUES: Partial<Readonly<Record<NumberId, string>>> = {}

export function isNumberId(value: string): value is NumberId {
  return Object.prototype.hasOwnProperty.call(ROWS, value)
}

// ── Tokens ───────────────────────────────────────────────────────────────────────────────────────

const TOKEN = /\{\{num:([a-z0-9-]+)\}\}/g

/** The register value, as a token the registry resolves. Use inside a template literal. */
export function num(id: NumberId): string {
  return `{{num:${id}}}`
}

/** What a row says to the learner: the institution's value, the guideline value, or the fallback. */
export function numberText(id: NumberId): string | null {
  const row = NUMBER_REGISTER[id]
  return INSTITUTION_VALUES[id] ?? row.value ?? row.fallback ?? null
}

/** Every token id in a string, known or not, in order of appearance and without repeats. */
export function numberTokensIn(text: string): readonly string[] {
  return [...new Set([...text.matchAll(TOKEN)].map((match) => match[1]))]
}

export function numberIdsIn(text: string): readonly NumberId[] {
  return numberTokensIn(text).filter(isNumberId)
}

/** The copy with its tokens removed: what the digit rule and the word counts read. */
export function stripNumberTokens(text: string): string {
  return text.replace(TOKEN, ' ')
}

/** The copy as the learner reads it. A token that cannot be resolved throws: it never renders. */
export function resolveNumbers(text: string): string {
  return text.replace(TOKEN, (_, id: string) => {
    const value = isNumberId(id) ? numberText(id) : null
    if (value === null) throw new Error(`Number "${id}" has no value to render.`)
    return value
  })
}

/** What is wrong with the tokens in one string. */
export function numberTokenErrors(where: string, text: string): readonly string[] {
  return numberTokensIn(text).flatMap((id) => {
    if (!isNumberId(id)) return [`${where} names a number "${id}" that is not in the register.`]
    if (numberText(id) === null)
      return [
        `${where} uses "${id}", which is still to extract; the register has no value for it yet.`,
      ]
    return []
  })
}

// ── Hand-typed digits ────────────────────────────────────────────────────────────────────────────

/**
 * Digits that are names, not clinical numbers: segment codes (RB1, LB1+2, B6), a clock position
 * ("6 o'clock"), and a bleeding grade used as a label ("grade 2").
 */
const NOTATION = [
  // Device model identifiers are names, not unsourced clinical measurements.
  /\bBF-(?:1TH|XT|H|P|Q|XP|MP)\d{3,4}F?\b/g,
  /\b[RL]?B\d{1,2}(\s?[+–-]\s?\d{1,2})?\b/g,
  /\b\d{1,2}\s+o[’']clock\b/gi,
  /\bgrades?\s+[1-4](\s?(–|-|to|and|or)\s?[1-4])?\b/gi,
]

/**
 * A clinical number typed by hand. Teaching copy takes its numbers from the register, so what is
 * left after the tokens and the notation above must hold no digit.
 */
export function handTypedDigitErrors(where: string, text: string): readonly string[] {
  const rest = NOTATION.reduce(
    (current, pattern) => current.replace(pattern, ' '),
    stripNumberTokens(text),
  )
  const found = rest.match(/\S*\d\S*/g)
  return found
    ? [
        `${where} types a number by hand (${[...new Set(found)].join(', ')}); take it from the numbers register with num().`,
      ]
    : []
}

// ── Sources and the signature gate ───────────────────────────────────────────────────────────────

/** Short names for the one-line source note under a card. */
const SOURCE_SHORT_NAMES: Partial<Readonly<Record<BronchSourceId, string>>> = {
  U1: 'ASA 2018',
  U2: 'ICS/NCCP(I)/IAB 2019',
  U4: 'ASRA checklist',
  U6: 'ATS 2012',
  U7: 'IDSA/ATS 2016',
  U14: 'BTS 2013',
  U15: 'Nashville scale, Chest 2020',
  U16: 'ACCP 2011',
  U17: 'Iolascon, Am J Hematol 2021',
  U18: 'methylene blue label, 2024',
  U19: 'Olympus specifications',
  U20: 'flumazenil label',
  U21: 'naloxone label',
  U25: 'ASA 2017',
  U26: 'Twine and Rees 2026',
  U27: 'Ambu aScope 5 specifications',
  U28: 'U.S. lidocaine topical label',
  U29: 'U.S. prasugrel label',
  U30: 'Eur Respir Rev 2017',
}

export function numberSourceName(sourceId: BronchSourceId): string {
  return SOURCE_SHORT_NAMES[sourceId] ?? SOURCE_BY_ID.get(sourceId)?.title ?? sourceId
}

/** The sources behind a card's numbers, each named once, in the order the card first uses them. */
export function numberSourceNames(ids: readonly NumberId[]): readonly string[] {
  return [
    ...new Set(
      ids.flatMap((id) =>
        NUMBER_REGISTER[id].sources.map((source) => numberSourceName(source.sourceId)),
      ),
    ),
  ]
}

/**
 * Whether a card using these rows should send the learner to the local protocol: it teaches a
 * guideline or device value. A definition is the same everywhere, and a local slot already says so.
 */
export function numbersNeedLocalCheck(ids: readonly NumberId[]): boolean {
  return ids.some((id) => {
    const row = NUMBER_REGISTER[id]
    return !row.isDefinition && row.class !== 'local-slot'
  })
}

/** The rows faculty has not signed yet. A published course may use none of them. */
export function unsignedNumberIds(ids: readonly NumberId[]): readonly NumberId[] {
  return ids.filter((id) => NUMBER_REGISTER[id].signedBy === null)
}

/** What is wrong with the register itself. Checked at import. */
export function numberRegisterErrors(): readonly string[] {
  const errors: string[] = []
  for (const id of NUMBER_IDS) {
    const row = NUMBER_REGISTER[id]
    const where = `Number ${id}`
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)) errors.push(`${where} is not a kebab-case id.`)
    for (const source of row.sources)
      if (!SOURCE_BY_ID.has(source.sourceId))
        errors.push(`${where} cites an unregistered source ${source.sourceId}.`)
    if (row.status === 'to-extract' && row.value !== null)
      errors.push(`${where} is marked to extract but carries a value.`)
    if ((row.status === 'verified' || row.status === 'signed') && row.value === null)
      errors.push(`${where} is ${row.status} with no value.`)
    if ((row.status === 'verified' || row.status === 'signed') && row.sources.length === 0)
      errors.push(`${where} is ${row.status} with no source.`)
    if ((row.status === 'verified' || row.status === 'signed') && !(row.checkedOn && row.checkedBy))
      errors.push(`${where} is ${row.status} without the date and the person who checked it.`)
    if ((row.status === 'signed') !== (row.signedBy !== null))
      errors.push(`${where}: a row is signed exactly when it names who signed it.`)
    if (row.class === 'local-slot' && !row.fallback && row.value === null)
      errors.push(`${where} is a local slot with nothing to say when it is not configured.`)
  }
  for (const id of Object.keys(INSTITUTION_VALUES))
    if (!isNumberId(id)) errors.push(`An institution value is set for an unknown number "${id}".`)
  return errors
}

const registerErrors = numberRegisterErrors()
if (registerErrors.length > 0) {
  throw new Error(`The numbers register is invalid:\n${registerErrors.join('\n')}`)
}
