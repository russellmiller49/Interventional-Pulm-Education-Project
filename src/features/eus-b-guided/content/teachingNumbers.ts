import { defineTeachingNumbers } from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number the EUS-B guided course teaches, with its source.
 *
 * The first five values were read from the article's PubMed abstract on 2026-11-12 and read again
 * on 2026-11-18; no full text was read. The owner approved all five in the physician review packet
 * of 2026-11-19, the first as percentage points, and they are signed with that decision.
 * `adrenal-negative-malignant` was read from its abstract on 2026-11-28 and signed on 2026-12-23.
 */
const ABSTRACT = {
  checkedOn: '2026-11-18',
} as const

/** Spread into each row the owner approved by name; never into a shared check object. */
const SIGNED_BY_OWNER_DECISION_2026_11_19 = {
  signedBy: 'Russell Miller, review-packet decision of 2026-11-19 (sources checked by Claude)',
  signedOn: '2026-11-19',
} as const

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const EUSB_NUMBERS = defineTeachingNumbers('eus-b-guided', {
  'added-sensitivity-eus': {
    label: 'Gain in sensitivity for N2/N3 disease from adding the esophageal route to EBUS',
    value: '12 percentage points (95% CI 8 to 18)',
    appliesTo: 'Mediastinal nodal staging of lung cancer; pooled across studies',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'korevaar2016',
        year: 2016,
        grade: 'systematic review and meta-analysis',
        locator: 'Abstract, Findings',
      },
    ],
    ...ABSTRACT,
    ...SIGNED_BY_OWNER_DECISION_2026_11_19,
    checkedBy: 'PubMed abstract (PMID 27773666); full text not read',
    note: 'The abstract reports an absolute increase of 0.12 (95% CI 0.08 to 0.18), written here as percentage points. The 2024 randomised trial below found a smaller difference that was not statistically significant; the lesson shows both.',
  },
  'trial-sensitivity-ebus-alone': {
    label: 'Sensitivity for N2/N3 disease with EBUS alone in the randomised trial',
    value: '75.0%',
    appliesTo: 'Known or suspected, potentially operable non-small cell lung cancer',
    class: 'expert-reference',
    sources: [
      { sourceId: 'oki2024', year: 2024, grade: 'randomised trial', locator: 'Abstract, Results' },
    ],
    ...ABSTRACT,
    ...SIGNED_BY_OWNER_DECISION_2026_11_19,
    checkedBy: 'PubMed abstract (PMID 39624385); full text not read',
  },
  'trial-sensitivity-combined': {
    label: 'Sensitivity for N2/N3 disease with EBUS plus EUS-B in the randomised trial',
    value: '79.3%',
    appliesTo: 'Known or suspected, potentially operable non-small cell lung cancer',
    class: 'expert-reference',
    sources: [
      { sourceId: 'oki2024', year: 2024, grade: 'randomised trial', locator: 'Abstract, Results' },
    ],
    ...ABSTRACT,
    ...SIGNED_BY_OWNER_DECISION_2026_11_19,
    checkedBy: 'PubMed abstract (PMID 39624385); full text not read',
    note: 'The difference from EBUS alone was not statistically significant (p = 0.698).',
  },
  'adrenal-seen-eus-b': {
    label: 'Share of patients in whom the left adrenal gland was seen with the EBUS scope',
    value: '84%',
    appliesTo: 'Patients with known or suspected lung cancer; pooled across studies',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'moretti2023',
        year: 2023,
        grade: 'systematic review and meta-analysis',
        locator: 'Abstract, Results (0.84; 95% CI 0.70 to 0.92)',
      },
    ],
    ...ABSTRACT,
    ...SIGNED_BY_OWNER_DECISION_2026_11_19,
    checkedBy: 'PubMed abstract (PMID 37827042); full text not read',
  },
  'adrenal-seen-eus': {
    label:
      'Share of patients in whom the left adrenal gland was seen with a gastrointestinal echoendoscope',
    value: '99%',
    appliesTo: 'Patients with known or suspected lung cancer; pooled across studies',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'moretti2023',
        year: 2023,
        grade: 'systematic review and meta-analysis',
        locator: 'Abstract, Results (0.99; 95% CI 0.90 to 1.00)',
      },
    ],
    ...ABSTRACT,
    ...SIGNED_BY_OWNER_DECISION_2026_11_19,
    checkedBy: 'PubMed abstract (PMID 37827042); full text not read',
  },
  'adrenal-negative-malignant': {
    label:
      'Share of patients with a negative EUS or EUS-B sample of the left adrenal gland in whom malignancy was still found',
    value: '7%',
    appliesTo:
      'Patients with known or suspected lung cancer who had a reference standard after the negative sample; pooled across 8 studies of EUS and EUS-B',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'moretti2023',
        year: 2023,
        grade: 'systematic review and meta-analysis',
        locator:
          'Abstract, Results: remaining risk of malignancy 0.07 (95% CI 0.04 to 0.12; n = 8)',
      },
    ],
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: Moretti 2023, PubMed abstract (PMID 37827042, https://doi.org/10.1016/j.lungcan.2023.107391); full text not read',
    note: 'Pooled across EUS and EUS-B; the abstract does not give it for EUS-B alone.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

/** The words that render for a registered number. */
export const n = EUSB_NUMBERS.value
