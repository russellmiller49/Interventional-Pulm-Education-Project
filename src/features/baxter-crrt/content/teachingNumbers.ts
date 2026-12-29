import {
  defineTeachingNumbers,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical and device number the CRRT module teaches, with its source.
 *
 * Guideline rows cite records already in the module's source map. Device rows were read from
 * the PrisMax Operator's Manual (AW8035 Rev B, program 2.XX) on 2026-10-08; locators are PDF
 * pages. Rows that cite a textbook the source map does not hold yet name it in
 * `CRRT_NUMBER_ONLY_SOURCES`. Unsigned rows: `npm run numbers:signoff -- baxter-crrt`.
 *
 * Signatures. A signed row names the owner in `signedBy` and says how he signed it. On
 * 2026-11-13 Russell Miller approved rows by name in a written decision; Claude applied each
 * signature to its row alone, after checking the row against its source. The `checkedBy` line
 * says who read the source; the signature does not claim the owner re-read it. The shared CHECK
 * objects below stay unsigned, so no row is signed by inheritance. One constant carries that
 * signature (`SIGNED_BY_OWNER_DECISION`, below).
 */
const CHECK = {
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the source text',
  signedBy: null,
  signedOn: null,
} as const

/** The hyperkalemia and liver-failure rows behind CRRT-03, read from each source's full text. */
const CHECK_CRRT_03 = {
  checkedOn: '2026-10-31',
  checkedBy: 'Claude, against the source text',
  signedBy: null,
  signedOn: null,
} as const

/**
 * Rows read against the full text of the AJKD Core Curriculum 2025 (REVIEW-CKRT-CORE-2025).
 *
 * The paper has a published erratum (Am J Kidney Dis 2025;86(3):422, PMID 40846440), read in full
 * on 2026-11-18. It corrects two things: the dialysate rate in the first presentation of Case 3
 * (p. 780; 2,000 mL/h, printed as mL/min) and the dose units in Table 2's example prescriptions
 * (p. 772; mL/kg/h, printed as mL/kg/min). What the audit of 2026-11-18 found: no row in this
 * register cites p. 772 or the first presentation of Case 3, and the numbers in the corrected
 * table are those of the original, with the dose units changed. Whether anything else needs
 * review is the owner's call. Draw any future row from the corrected table.
 */
const CHECK_AJKD = {
  checkedOn: '2026-11-09',
  checkedBy: 'Claude, against the full text of the AJKD Core Curriculum 2025',
  signedBy: null,
  signedOn: null,
} as const

const AJKD = 'REVIEW-CKRT-CORE-2025'

const ajkd = (locator: string): TeachingNumberCitation => ({
  sourceId: AJKD,
  year: 2025,
  grade: null,
  locator,
})

const UKKA = 'GUID-UKKA-HYPERKALEMIA-2023'
const KDIGO_ACUTE_K = 'CONSENSUS-KDIGO-ACUTE-HYPERKALEMIA-2020'
const EASL = 'GUID-EASL-ALF-2017'

const manual = (sourceId: string, locator: string): TeachingNumberCitation => ({
  sourceId,
  year: 2019,
  grade: null,
  locator,
})

/** Rows re-checked against their sources in the owner's register review of 2026-11-13. */
const RECHECKED = { checkedOn: '2026-11-13' } as const

/** The UKKA rows were re-read against the July 2026 update of the guideline. */
const UKKA_RECHECK =
  'Claude, against the UKKA guideline updated July 2026 (and the October 2023 version it replaces) and the KDIGO paper’s full text, 2026-11-13'

/**
 * The owner's signature for rows he approved by name in a written decision of 2026-11-13.
 *
 * Russell Miller approved each signed row in writing; Claude checked each against its source and
 * applied the signature to that row alone. `checkedBy` says who read the source; the signature does
 * not claim the owner re-read it. The shared CHECK constants stay unsigned, so no row is signed by
 * inheritance. Rows once held for a decision say so in their note.
 */
const SIGNED_BY_OWNER_DECISION = {
  signedBy: 'Russell Miller, written decision of 2026-11-13 (sources checked by Claude)',
  signedOn: '2026-11-13',
} as const

/**
 * The owner's signature for the one row whose value he changed in his written ruling of
 * 2026-11-14 (`crrt-conflict-calcium-ratio`: "Use ≥2.5"). The row was signed on 2026-11-13 as
 * "above 2.5"; that signature does not cover the new value, so the row carries this one. He
 * confirmed on 2026-11-18 that the row is to be re-signed under the 11/14 ruling. No other row
 * uses it.
 */
const SIGNED_BY_OWNER_DECISION_2026_11_14 = {
  signedBy: 'Russell Miller, written decision of 2026-11-14 (sources checked by Claude)',
  signedOn: '2026-11-14',
} as const

/** Sources cited by a number and not yet in `learnerSourceMap`. */
export const CRRT_NUMBER_ONLY_SOURCES = [
  {
    id: 'TEXT-ACUTE-NEPHROLOGY-2015',
    title:
      'Oudemans-van Straaten HM, Forni LG, Groeneveld ABJ, Bagshaw SM, Joannidis M, eds. Acute Nephrology for the Critical Care Physician. Springer; 2015.',
  },
  {
    id: 'TEXT-CLINICAL-HANDBOOK-NEPHROLOGY-2024',
    title:
      'Williams ME, Goldfarb-Rumyantzev A, Brown RS. Kidney replacement therapy: dialysis. In: Clinical Handbook of Nephrology. Elsevier; 2024:152–229.',
  },
  {
    id: 'TEXT-BRENNER-RECTOR-12E-CH64',
    title:
      'Neyra JA, Teixeira JP, Tolwani AJ. Critical care nephrology. In: Brenner & Rector’s The Kidney. 12th ed. Elsevier; 2026:1881–1898.',
  },
  {
    id: 'TEXT-NUTRITION-KIDNEY-SUPPORT-2024',
    title:
      'Cotoia A, De Rosa S, Ferrari F, Pota V, Umbrello M, eds. Nutrition, Metabolism and Kidney Support: A Critical Care Approach. Springer; 2024.',
  },
  {
    id: 'GUIDE-ESPEN-AKI-CKD-2024',
    title:
      'Sabatino A, Fiaccadori E, Barazzoni R, et al. ESPEN practical guideline on clinical nutrition in hospitalized patients with acute or chronic kidney disease. Clin Nutr. 2024;43(9):2238–2254. doi:10.1016/j.clnu.2024.08.002.',
  },
  {
    id: 'TRIAL-RICH-2020',
    title:
      'Zarbock A, Küllmar M, Kindgen-Milles D, et al. Effect of regional citrate anticoagulation vs systemic heparin anticoagulation during continuous kidney replacement therapy on dialysis filter life span and mortality among critically ill patients with acute kidney injury. JAMA. 2020;324(16):1629–1639. doi:10.1001/jama.2020.18618.',
  },
] as const

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const CRRT_NUMBERS = defineTeachingNumbers('baxter-crrt', {
  'dose-delivered': {
    label: 'Delivered effluent dose',
    value: '20–25 mL/kg/h',
    class: 'guideline',
    sources: [
      {
        sourceId: 'GUID-KDIGO-AKI-2012',
        year: 2012,
        grade: '1A',
        locator: 'Recommendation 5.8.4, p. 113',
      },
      {
        sourceId: 'GUID-RRT-ICU-2026',
        year: 2026,
        grade: 'Grade A (strong), moderate certainty',
        locator: 'Recommendation 5.1',
      },
      { sourceId: 'RENAL-2009', year: 2009, grade: 'randomized trial', locator: 'Primary outcome' },
      ajkd('Dose of Solute Clearance With CKRT, p. 777'),
    ],
    note: 'RENAL compared 25 with 40 mL/kg/h and ATN 20 with 35 mL/kg/h; neither found a benefit from the higher dose. German–Austrian Recommendation 5.1 says the dose is to be administered; its text calls 20–25 mL/kg/h the target dose to achieve.',
    ...CHECK,
    ...RECHECKED,
    checkedBy:
      'Claude. KDIGO 5.8.4 (p. 113), German–Austrian 5.1 and the RENAL and ATN abstracts re-read 2026-11-13; AJKD 2025 read 2026-11-09 from its full text',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'dose-prescribed': {
    label: 'Prescribed effluent dose commonly used to help reach the delivered target',
    value: '25–30 mL/kg/h',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'GUID-KDIGO-AKI-2012',
        year: 2012,
        grade: 'Not graded',
        locator: 'Recommendation 5.8.4 and its rationale, pp. 113–114',
      },
      {
        sourceId: 'GUID-RRT-ICU-2026',
        year: 2026,
        grade: null,
        locator: 'Section 5, Dose in CRRT (text)',
      },
      {
        sourceId: 'TEXT-BRENNER-RECTOR-12E-CH64',
        year: 2026,
        grade: null,
        locator: 'Dose of kidney replacement therapy, p. 1894',
      },
      {
        sourceId: 'TEXT-ACUTE-NEPHROLOGY-2015',
        year: 2015,
        grade: null,
        locator: 'Chapter 13, p. 169',
      },
    ],
    note: 'A prescription above the delivered target allows for interruptions and, in pre-dilution, for the diluted blood the filter sees. It does not guarantee the delivered dose, which is measured from the effluent actually produced. KDIGO’s statement that delivery usually needs a higher prescription is not graded; Acute Nephrology gives this range for pre-dilution.',
    ...CHECK,
    ...RECHECKED,
    checkedBy:
      'Claude, against KDIGO 2012 (pp. 113–114), the German–Austrian guideline text, Brenner chapter 64 (p. 1894) and Acute Nephrology (p. 169), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'filtration-fraction-ceiling': {
    label: 'Filtration fraction ceiling',
    value: '25%',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'REVIEW-CRRT-PRINCIPLES-2021',
        year: 2021,
        grade: null,
        locator: 'Section 3.4.2, Filtration fraction',
      },
      ajkd('Dose of Solute Clearance With CKRT, p. 778'),
    ],
    note: 'Scope: the usual maximum that guides prescription in post-dilution CVVH, with filtration fraction as ultrafiltration rate over plasma flow (2021 review, section 3.4.2, equation 7). A guide to prescription: exceeding it raises the risk of filter clotting and does not make clotting certain. AJKD 2025 (p. 778) gives at or below 20%–25% for any modality, with filtration fraction as its Table 5 writes it, and says regional citrate is anecdotally reported to tolerate a higher fraction. No flat 20% row exists: no source in this register gives one for this expression. Both sources re-read from their PDFs on 2026-11-13.',
    ...CHECK,
    checkedBy: 'Claude, against the source text. AJKD 2025 added 2026-11-09 from its full text',
    // Approved by name: 25% as the usual post-dilution CVVH maximum, Claure-Del Granado and Clark
    // 2021, section 3.4.2.
    ...SIGNED_BY_OWNER_DECISION,
  },
  'filtration-fraction-ceiling-range': {
    label: 'Filtration fraction ceiling, as a range',
    value: '20%–25%',
    class: 'expert-reference',
    sources: [ajkd('Dose of Solute Clearance With CKRT, p. 778')],
    note: 'The ceiling the module teaches (clinical review, 2026-11-13): keep the fraction at or below this range to lower the risk of filter clotting, any modality, with regional citrate a possible exception. A range used to lower that risk; not a universal safety threshold and not a device alarm limit. The source writes filtration fraction as total ultrafiltration over plasma flow plus pre-filter replacement (Table 5, p. 778), which is the expression the module computes. Re-read from the PDF on 2026-11-13. The published erratum (Am J Kidney Dis 2025;86(3):422) corrects units in Table 2 and the initial presentation of Case 3 (p. 780); it does not name Table 5 or the filtration-fraction guidance.',
    ...CHECK_AJKD,
    // Approved by name: 20%–25% as source-specific guidance from Teixeira et al., AJKD Core
    // Curriculum 2025, Table 5, p. 778.
    ...SIGNED_BY_OWNER_DECISION,
  },
  'postfilter-ica': {
    label: 'Post-filter ionized calcium on regional citrate',
    value: '0.25–0.35 mmol/L',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-ACUTE-NEPHROLOGY-2015',
        year: 2015,
        grade: null,
        locator: 'Chapter 15, section 15.4.3, p. 195',
      },
    ],
    note: 'The textbook’s target band when the citrate dose is titrated to the post-filter value; the same paragraph says many protocols use a fixed citrate-to-blood-flow proportion instead. It lies inside the below 0.4 mmol/L bound in postfilter-ica-ceiling.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the textbook (section 15.4.3, p. 195), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'calcium-ratio': {
    label: 'Total-to-ionized calcium ratio that raises concern for citrate accumulation',
    value: '2.5 or more',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-ACUTE-NEPHROLOGY-2015',
        year: 2015,
        grade: null,
        locator: 'Chapter 15, section 15.4.8, p. 196, and key messages, p. 197',
      },
      {
        sourceId: 'CITRATE-SCHNEIDER-2017-PATTERNS',
        year: 2017,
        grade: null,
        locator: 'Citrate accumulation, and Table 1',
      },
      ajkd('Complications of CKRT, p. 783, and Figure 2, p. 784'),
    ],
    note: 'A concern, not a diagnosis by itself: read it with the trend in the ratio, a falling systemic ionized calcium, a rising calcium requirement and an anion-gap metabolic acidosis. Total and ionized calcium must be in the same molar units (mmol/L) from the same systemic sample; AJKD notes laboratories often report them in different units. Acute Nephrology gives a rise above 2.25–2.5, AJKD a ratio of 2.5 or more from a normal of about 2, and Schneider calls 2.5 the usual cut-off and counts a trend toward it. The value reads 2.5 or more, the AJKD wording, by the owner’s ruling of 2026-11-14; it read above 2.5 before.',
    ...CHECK,
    checkedOn: '2026-11-18',
    checkedBy:
      'Claude, against the textbook, the Schneider 2017 full text (PMC5694623) and AJKD 2025, 2026-11-13; AJKD 2025 p. 783 and Figure 2 re-read for the 2.5 or more wording, 2026-11-18',
    ...SIGNED_BY_OWNER_DECISION_2026_11_14,
  },
  'tmp-alarm': {
    label: 'PrisMax TMP alarm',
    value: 'above +300 mmHg',
    class: 'device',
    sources: [manual('MATH-PM-005', 'PDF p. 219')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. Alarm when TMP is higher than +300 mmHg; a fixed limit that only an authorized service technician can set.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'clotting-advisory': {
    label: 'PrisMax filter clotting advisory',
    value: '100 mmHg above the starting pressure drop or TMP',
    class: 'device',
    sources: [
      manual('DEV-PM-014', 'Specifications, PDF p. 319'),
      manual('MATH-PM-005', 'PDF p. 219'),
    ],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. A rise over the initial value, not an absolute pressure: the advisory comes when the filter pressure drop is 100 mmHg above the initial drop, or TMP is 100 mmHg above the initial TMP, or both. The initial TMP is reset after each self test and each change in blood flow, PFR or replacement rate (PDF p. 219).',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'access-low-limit': {
    label: 'PrisMax Access Extremely Negative',
    value: 'below −250 mmHg',
    class: 'device',
    sources: [manual('DEV-PM-014', 'Specifications, PDF pp. 240 and 318')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. Pressure in the access pod more negative than −250 mmHg: the low access pressure warning limit, listed as Access Extremely Negative among the CRRT default extreme limits.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'return-high-limit': {
    label: 'PrisMax Return Extremely Positive',
    value: 'above +350 mmHg',
    class: 'device',
    sources: [manual('DEV-PM-014', 'Specifications, PDF pp. 240 and 318')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. Pressure in the return deaeration chamber greater than +350 mmHg. The specification is on PDF p. 318; the earlier locator gave p. 319.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'return-disconnect-limit': {
    label: 'PrisMax Return Disconnection: the initial (default) limit',
    value: 'below +10 mmHg',
    class: 'device',
    sources: [
      manual('DEV-PM-009', 'PDF pp. 205 and 240'),
      manual('DEV-PM-014', 'Specifications, PDF p. 319'),
    ],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. The return disconnect limit is initially +10 mmHg and can change when the return pressure’s operating point changes, to a minimum of −20 mmHg (PDF p. 205). Separately, a drop below the operating point by 50 mmHg (blood flow up to 200 mL/min) or 70 mmHg (above 200 mL/min) is detected, and that drop can be set as low as 5 mmHg (PDF p. 319). Not every disconnection is caught by a fixed +10 mmHg.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'filter-high-limit': {
    label: 'PrisMax High Filter Pressure',
    value: 'above +450 mmHg',
    class: 'device',
    sources: [manual('DEV-PM-014', 'Specifications, PDF pp. 240 and 319')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. Pressure in the filter pod, immediately before the filter, greater than +450 mmHg.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'set-life': {
    label: 'PrisMax CRRT set life: maximum',
    value: '72 hours',
    class: 'device',
    sources: [manual('DEV-PM-014', 'Specifications, PDF p. 338')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. The maximum and default life of a CRRT set. Separately, the manual recommends changing the set every 24 hours of use for filter performance, and requires the change after 72 hours.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'postfilter-ica-ceiling': {
    label: 'Post-filter ionized calcium for effective anticoagulation (second source)',
    value: 'below 0.4 mmol/L',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-BRENNER-RECTOR-12E-CH64',
        year: 2026,
        grade: null,
        locator: 'Anticoagulation, p. 1894',
      },
      ajkd('Anticoagulation, p. 781'),
    ],
    note: 'An upper bound for effective circuit anticoagulation: Brenner gives optimal anticoagulation when the hemofilter ionized calcium is below 0.4 mmol/L, and AJKD 2025 a target typically below 0.4. The narrower 0.25–0.35 mmol/L band in Acute Nephrology (postfilter-ica) lies inside it, so the two do not conflict. Teach both.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against Brenner chapter 64 (p. 1894) and AJKD 2025, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'systemic-ica': {
    label: 'Systemic ionized calcium on citrate: published targets for the calcium infusion',
    value: '1.0–1.1 mmol/L in one published protocol, up to 1.35 mmol/L in others',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-CLINICAL-HANDBOOK-NEPHROLOGY-2024',
        year: 2024,
        grade: null,
        locator: 'Table 12.8, p. 163',
      },
      {
        sourceId: 'TEXT-NUTRITION-KIDNEY-SUPPORT-2024',
        year: 2024,
        grade: null,
        locator: 'Chapter 45, p. 557',
      },
    ],
    note: 'Protocols differ. The handbook’s example order set raises the calcium gluconate infusion below 1.0 and lowers it above 1.1 mmol/L; Cotoia 2024 (p. 557) says each protocol has its own target, from 1.0 to 1.35 mmol/L. Corrected 2026-12-23; it read "1.0–1.1 mmol/L", stated as the band. Held for the owner on 2026-11-13; he signed the row on 2026-12-23.',
    ...CHECK,
    ...RECHECKED,
    checkedBy:
      'Claude, second source check: Clinical Handbook of Nephrology 2024 (Dialysis_Chapter.pdf), Table 12.8, printed p. 163 (text layer); Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), ch. 45, printed p. 557; Heise, Continuous renal replacement procedures in the ICU, printed p. 56; Schneider 2017 full text (PMC5694623, https://doi.org/10.1186/s13054-017-1880-1); AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, pp. 781-784',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'citrate-monitoring': {
    label: 'Calcium monitoring on citrate: published schedules',
    value:
      'ionized calcium every 4–8 hours, more often at first in patients at risk, and total calcium at least daily',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-CLINICAL-HANDBOOK-NEPHROLOGY-2024',
        year: 2024,
        grade: null,
        locator: 'Table 12.8, p. 163',
      },
      { sourceId: 'TEXT-ACUTE-NEPHROLOGY-2015', year: 2015, grade: null, locator: 'p. 196' },
      {
        sourceId: 'TEXT-NUTRITION-KIDNEY-SUPPORT-2024',
        year: 2024,
        grade: null,
        locator: 'Table 38.1, p. 445; Chapter 45, p. 557',
      },
      {
        sourceId: 'REVIEW-CKRT-CORE-2025',
        year: 2025,
        grade: null,
        locator: 'Anticoagulation, p. 781',
      },
    ],
    note: 'Published schedules differ. The handbook: ionized calcium every 4 hours until stable, then every 6, and total calcium every 12. Acute Nephrology: every 6–8 hours, every 2 hours at first in patients at risk (pp. 196–197). Cotoia 2024: circuit and systemic every 6–8 hours, total once a day. Schneider 2017: every 6 hours after the start. AJKD 2025: total calcium at least daily. Corrected 2026-12-23; it gave the handbook’s schedule alone. Held for the owner on 2026-11-13; he signed the row on 2026-12-23.',
    ...CHECK,
    ...RECHECKED,
    checkedBy:
      'Claude, second source check: Clinical Handbook of Nephrology 2024 (Dialysis_Chapter.pdf), Table 12.8, printed p. 163 (text layer); Acute Nephrology for the Critical Care Physician 2015, p. 196; Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), Table 38.1, p. 445, and ch. 45, p. 557; Schneider 2017 full text (doi:10.1186/s13054-017-1880-1); AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 781',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'blood-flow-range': {
    label: 'CRRT blood flow: the range one handbook writes in CRRT orders',
    value: '120–250 mL/min',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-CLINICAL-HANDBOOK-NEPHROLOGY-2024',
        year: 2024,
        grade: null,
        locator: 'Table 12.8, p. 163',
      },
    ],
    note: 'The blood pump rate in the handbook’s table of what to write in CRRT orders. The table also prints an average of 180 and gives no basis for it, so it is no longer taught (corrected 2026-12-23). AJKD 2025 gives 120–150 mL/min on regional citrate (citrate-blood-flow) and little filter-life gain above about 250 (blood-flow-plateau). Held for the owner on 2026-11-13; he signed the row on 2026-12-23.',
    ...CHECK,
    ...RECHECKED,
    checkedBy:
      'Claude, second source check: Clinical Handbook of Nephrology 2024 (Dialysis_Chapter.pdf), Table 12.8, printed p. 163 (text layer); AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, Table 2, p. 772 (page image), and pp. 779-780',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'liberation-urine-output': {
    label: 'Urine output above which a trial off CRRT is more likely to succeed: two thresholds',
    value:
      'more than 400–450 mL/day without diuretics or 2,300 mL/day with them (BEST Kidney cohort); more than 500 mL/day without diuretics or 2 L/day with them (AJKD 2025)',
    appliesTo:
      'A patient with AKI on CRRT who is being considered for a trial off. Both are observational predictors, not criteria that settle the decision.',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-ACUTE-NEPHROLOGY-2015',
        year: 2015,
        grade: 'observational (BEST Kidney)',
        locator: 'Chapter 12, p. 162',
      },
      ajkd('Timing of CKRT Initiation and Discontinuation, p. 777'),
    ],
    note: 'Both taught, by the owner’s ruling of 2026-11-14. Acute Nephrology reports a better than 80% probability of sustained weaning above the first pair, from the BEST Kidney study. The primary analysis (Uchino et al., Crit Care Med 2009;37:2576–2582) defines success as no kidney replacement therapy for at least 7 days; its abstract names urine output as the strongest predictor, weaker with diuretics, and gives no cutoffs. Its full text was not read. AJKD 2025 calls the second pair "reasonable criteria for consideration of KRT discontinuation", from observational studies, and says no trial data guide de-escalation. Held for the owner on 2026-11-13; he signed the row on 2026-12-23.',
    ...CHECK,
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: Acute Nephrology 2015, ch. 12, p. 162; AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 777; Katulka 2020 systematic review, full text (PMC7020497, https://doi.org/10.1186/s13054-020-2751-8), diagnostic-accuracy table; Uchino 2009, PubMed abstract only (PMID 19623048, https://doi.org/10.1097/CCM.0b013e3181a38241)',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'gain-loss-window': {
    label: 'PrisMax unintended fluid gain or loss: the sliding window',
    value: '3 hours',
    class: 'device',
    sources: [
      manual('DEV-PM-012', 'Protecting from fluid imbalance, PDF p. 217'),
      manual('DEV-PM-008', 'CRRT Gain/Loss Limit Reached, PDF p. 112'),
    ],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. The accumulated unintended fluid-balance error is counted over a sliding 3-hour window (the alarm reads the last 180 minutes). The limit itself is set per patient and confirmed at setup. Reaching it ends the current treatment: the fluid pumps will not restart and the set is discarded.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'hyperkalemia-severe': {
    label: 'Severe hyperkalemia',
    value: '≥6.5 mmol/L',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: null, locator: 'Introduction, p. 10' },
      { sourceId: UKKA, year: 2026, grade: '1C', locator: 'Guideline 14.2, pp. 13 and 64' },
      { sourceId: UKKA, year: 2026, grade: '1B', locator: 'Guideline 16.3.1, pp. 14 and 86' },
    ],
    note: 'UKKA grades mild 5.5–5.9, moderate 6.0–6.4 and severe 6.5 mmol/L or more. The KDIGO conference paper says no common, standardized severity grading exists, and its figure is an expert-opinion risk classification.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'calcium-dose': {
    label: 'IV calcium for ECG changes of hyperkalemia',
    value:
      '30 mL of 10% calcium gluconate over 10 minutes (or 10 mL of 10% calcium chloride over 5)',
    appliesTo: 'Equivalent 6.8 mmol doses. UKKA keeps calcium chloride for arrest or peri-arrest.',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '2C', locator: 'Guideline 16.2a, pp. 14 and 76' },
      { sourceId: UKKA, year: 2026, grade: '1C', locator: 'Guideline 16.2b, pp. 14 and 76' },
      { sourceId: KDIGO_ACUTE_K, year: 2020, grade: null, locator: 'Figure 3 footnote' },
    ],
    note: 'The July 2026 update changed 16.2a (dose and rate) from a recommendation graded 1C to a suggestion graded 2C; 16.2b (chloride in arrest or peri-arrest, gluconate otherwise) stays a 1C recommendation. UKKA does not give calcium for a normal ECG (rationale, pp. 80–81). The rates and the 6.8 mmol equivalence are UKKA’s; the KDIGO footnote gives the 30 mL of gluconate as 6.9 mmol and the chloride as 6.8 mmol, with no rates, and quotes the European Resuscitation Council: chloride over 2–5 minutes.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'calcium-without-ecg': {
    label: 'Potassium at which KDIGO gives calcium when no ECG is available',
    value: 'above 6.5 mmol/L',
    appliesTo:
      'Only when the potassium is known and an ECG or a cardiac monitor is not immediately possible (KDIGO conference, emergency department).',
    class: 'consensus',
    sources: [
      {
        sourceId: KDIGO_ACUTE_K,
        year: 2020,
        grade: null,
        locator: 'Treatment of hyperkalemia, Cellular membrane stabilization',
      },
    ],
    note: 'KDIGO suggests it, ungraded. UKKA gives calcium only for ECG changes. Both are shown in CRRT-03.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: 'Claude, against the KDIGO conference paper’s full text (PMC7448835), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'insulin-glucose': {
    label: 'Insulin-glucose for severe hyperkalemia',
    value: '10 units of soluble insulin with 25 g glucose',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '1B', locator: 'Guideline 16.3.1, pp. 14 and 86' },
    ],
    note: 'UKKA states further study is needed before 5 units can be recommended (p. 97). KDIGO’s algorithm uses 5 units: see insulin-low-dose. The two regimens are kept as separate rows.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'insulin-low-dose': {
    label: 'Insulin dose in the KDIGO hyperkalemia algorithm',
    value: '5 units with 25 g glucose',
    class: 'consensus',
    sources: [{ sourceId: KDIGO_ACUTE_K, year: 2020, grade: null, locator: 'Figure 3 footnote' }],
    note: 'The figure says its action thresholds are opinion based; its doses are cited to a 2010 systematic review and an observational study. The paper’s text also discusses 10 units. UKKA’s 10 units is a separate row (insulin-glucose).',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: 'Claude, against the KDIGO conference paper’s full text (PMC7448835), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'insulin-peak': {
    label: 'Peak potassium fall after insulin-glucose',
    value: '30–60 minutes',
    class: 'guideline',
    sources: [{ sourceId: UKKA, year: 2026, grade: null, locator: 'Rationale 16.3, p. 87' }],
    note: 'UKKA gives the peak fall at 30–60 minutes. The KDIGO paper gives 30–60 minutes as the onset of action, so it is not cited for the peak.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'rebound-window': {
    label: 'When potassium may rebound after shifting therapy',
    value: 'around 2–3 hours',
    class: 'consensus',
    sources: [
      { sourceId: KDIGO_ACUTE_K, year: 2020, grade: null, locator: 'Reassessment' },
      { sourceId: UKKA, year: 2026, grade: null, locator: 'Rationale 16.3, p. 87' },
    ],
    note: 'May, not will, and not at an exact time: KDIGO says rebound may occur at 2–3 hours if potassium has not been eliminated from the body. UKKA says the fall may hold for up to 2 hours, usually followed by a gradual rebound.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'insulin-repeat': {
    label: 'Potassium at which UKKA says to consider a further insulin-glucose infusion',
    value: 'still 6.0 mmol/L or higher 2 hours after the infusion',
    class: 'guideline',
    sources: [{ sourceId: UKKA, year: 2026, grade: null, locator: 'Rationale 16.3, p. 98' }],
    note: 'Considered after reassessing potassium, not repeated automatically. The same paragraph says repeated doses raise the risk of hypoglycemia, and to seek specialist advice if potassium stays uncontrolled. Rationale text, ungraded. In the October 2023 version the paragraph is on p. 93; the earlier locator gave p. 92.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'post-insulin-glucose-trigger': {
    label: 'Pre-treatment glucose that calls for a follow-on infusion',
    value: 'below 7.0 mmol/L (126 mg/dL)',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '2B', locator: 'Guideline 16.3.3, pp. 14 and 86' },
    ],
    note: 'mg/dL is converted from the printed mmol/L.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'post-insulin-glucose': {
    label: 'Follow-on glucose after insulin',
    value: '10% glucose at 50 mL/h for 5 hours',
    appliesTo:
      'Only when the pre-treatment blood glucose is below 7.0 mmol/L (post-insulin-glucose-trigger).',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '2B', locator: 'Guideline 16.3.3, pp. 14 and 86' },
    ],
    note: 'UKKA prints this as a recommendation with a grade of 2B.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'salbutamol-dose': {
    label: 'Nebulized salbutamol for severe hyperkalemia',
    value: '10–20 mg of nebulized salbutamol',
    appliesTo:
      'An adjunct to insulin-glucose for severe hyperkalemia (6.5 mmol/L or more); never monotherapy. Salbutamol is albuterol.',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '1B', locator: 'Guideline 16.4.1, pp. 14 and 101' },
      { sourceId: UKKA, year: 2026, grade: '1A', locator: 'Guideline 16.4.3, pp. 15 and 101' },
    ],
    note: '16.4.1 gives the dose as adjuvant therapy for severe hyperkalemia; 16.4.3 says it is not used as monotherapy. UKKA advises a lower dose and cardiac monitoring in cardiac disease (p. 101).',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'glucose-checks': {
    label: 'Blood glucose checks after insulin-glucose',
    value: 'at 0, 30, 60, 90, 120, 180, 240, 300 and 360 minutes',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '1C', locator: 'Guideline 17.2, pp. 15 and 114' },
    ],
    note: 'EASL separately asks for glucose checks every 2 hours in hyperacute liver failure, with or without insulin.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'potassium-recheck': {
    label: 'Potassium checks after treatment',
    value: 'at 1, 2, 4, 6 and 24 hours',
    appliesTo:
      'At least these times, after moderate or severe hyperkalemia is identified and treated.',
    class: 'guideline',
    sources: [
      { sourceId: UKKA, year: 2026, grade: '2C', locator: 'Guideline 17.1.2, pp. 15 and 113' },
      { sourceId: KDIGO_ACUTE_K, year: 2020, grade: null, locator: 'Reassessment' },
    ],
    note: 'KDIGO says potassium can be rechecked at 60 minutes; UKKA gives the full series as a minimum.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy: UKKA_RECHECK,
    ...SIGNED_BY_OWNER_DECISION,
  },
  'alf-sodium-recommendation': {
    label: 'Serum sodium in acute liver failure: EASL recommendation',
    value: '140–150 mmol/L',
    class: 'guideline',
    sources: [
      {
        sourceId: EASL,
        year: 2017,
        grade: 'Evidence II-2, grade 1 (strong)',
        locator: 'Metabolic management, recommendations, p. 1062',
      },
    ],
    note: 'The same guideline gives other values, each in its own context: 140–145 mmol/L in the metabolic-management text (p. 1062); 135–145 mmol/L in Table 9, standard care at admission (p. 1056); and 140–145 mmol/L as a general measure for raised intracranial pressure (alf-sodium-icp). They are shown as separate statements.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy:
      'Claude, against the EASL guideline full text (J Hepatol 2017;66:1047–1081), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'alf-sodium-icp': {
    label: 'Serum sodium in raised intracranial pressure: EASL general measures',
    value: '140–145 mmol/L',
    class: 'guideline',
    sources: [
      {
        sourceId: EASL,
        year: 2017,
        grade: null,
        locator: 'Therapeutic options for raised intracranial pressure, p. 1066',
      },
    ],
    note: 'Text, ungraded: one of the general measures for raised intracranial pressure.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy:
      'Claude, against the EASL guideline full text (J Hepatol 2017;66:1047–1081), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'alf-sodium-rate': {
    label: 'Limit on the rate of sodium correction in acute liver failure (EASL)',
    value: '10 mmol/L per 24 hours',
    appliesTo:
      'A ceiling on the rate of change when correcting sodium: not a target rate, and not a rate shown to be safe for every patient.',
    class: 'guideline',
    sources: [
      { sourceId: EASL, year: 2017, grade: null, locator: 'Metabolic management, p. 1062' },
    ],
    note: 'Ungraded text: rapid change in sodium should be avoided, and correction should not exceed this. The guideline does not separate acute from chronic hyponatremia. The earlier locator gave p. 1061.',
    ...CHECK_CRRT_03,
    ...RECHECKED,
    checkedBy:
      'Claude, against the EASL guideline full text (J Hepatol 2017;66:1047–1081), 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'blood-leak-normalization-floor': {
    label: 'PrisMax blood leak detector: lowest signal that can be normalized',
    value: '85%',
    class: 'device',
    sources: [manual('DEV-PM-008', 'Blood Leak Detector normalization, PDF pp. 37–38')],
    note: 'PrisMax operator’s manual AW8035 Rev B (June 2019), program version 2.XX; locators are PDF pages, one ahead of the printed page numbers. The minimum signal for re-normalizing, not the alarm threshold: once normalized, the alarm sounds below 60.1% at rates under 5,000 mL/h, and up to 73.4% at higher rates. Before normalizing, an effluent sample goes to the laboratory for red cells; if blood is present the treatment is ended and the set changed. The 85% step is on PDF p. 38; the earlier locator gave p. 37 alone.',
    ...CHECK,
    ...RECHECKED,
    checkedBy: 'Claude, against the operator’s manual, 2026-11-13',
    ...SIGNED_BY_OWNER_DECISION,
  },
  'oliguria-start': {
    label: 'Oliguria after which starting CRRT is likely reasonable',
    value: '48–72 hours or more',
    appliesTo: 'A patient with AKI who is a candidate for escalation of care.',
    class: 'expert-reference',
    sources: [ajkd('Timing of CKRT Initiation and Discontinuation, pp. 776–777')],
    note: 'Starting earlier gave no benefit in AKIKI, IDEAL-ICU and STARRT-AKI; the single-center ELAIN trial is the exception.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, pp. 776-777',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'krt-aki-mortality': {
    label: 'Mortality of critically ill patients with AKI who need kidney replacement therapy',
    value: 'about 50%',
    class: 'expert-reference',
    sources: [ajkd('Timing of CKRT Initiation and Discontinuation, p. 777')],
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 777 (repeated on p. 785)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'dose-trial-high': {
    label: 'Higher effluent dose that gave no benefit in the ATN and RENAL trials',
    value: '35–40 mL/kg/h',
    class: 'expert-reference',
    sources: [ajkd('Dose of Solute Clearance With CKRT, p. 777')],
    note: 'ATN compared 35 with 20 mL/kg/h and RENAL 40 with 25. The higher doses brought more hypophosphatemia and hypotension.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 777',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'dose-high-lysis': {
    label: 'Effluent dose that may be needed in rhabdomyolysis or tumor lysis syndrome',
    value: '40 mL/kg/h or more',
    class: 'expert-reference',
    sources: [ajkd('Dose of Solute Clearance With CKRT, p. 778')],
    note: 'The review advises stepping back toward the standard range once metabolic control is achieved and the underlying process has improved.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 778',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lactate-endogenous-clearance': {
    label: 'Endogenous lactate clearance in critical illness (estimate)',
    value: '750–2,000 mL/min',
    class: 'physiology',
    sources: [ajkd('Dose of Solute Clearance With CKRT, p. 778')],
    note: 'The review’s example of very high-dose CRRT clearance is 50 mL/min, a small fraction of this.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 778',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'kpi-delivered-dose': {
    label: 'Proposed CRRT quality benchmark: delivered dose as a share of prescribed',
    value: 'above 80%',
    class: 'expert-reference',
    sources: [ajkd('Monitoring CKRT Performance, Figure 3, p. 785')],
    note: 'Proposed benchmarks; the review says they need prospective validation and adaptation to local practice.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, Figure 3, p. 785 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'kpi-downtime': {
    label: 'Proposed CRRT quality benchmark: downtime',
    value: 'below 15% of the prescribed time',
    class: 'expert-reference',
    sources: [ajkd('Monitoring CKRT Performance, Figure 3, p. 785')],
    note: 'Proposed benchmarks; the review says they need prospective validation and adaptation to local practice.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, Figure 3, p. 785 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'kpi-filter-life': {
    label: 'Proposed CRRT quality benchmark: filter life',
    value: 'more than 60% of filters lasting over 60 hours',
    class: 'expert-reference',
    sources: [ajkd('Monitoring CKRT Performance, Figure 3, p. 785')],
    note: 'Proposed benchmarks; the review says they need prospective validation and adaptation to local practice.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, Figure 3, p. 785 (page image)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'rich-filter-life': {
    label: 'Filter life gained with regional citrate over systemic heparin in the RICH trial',
    value: '15 hours longer',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'REVIEW-CKRT-CORE-2025',
        year: 2025,
        grade: null,
        locator: 'Anticoagulation, p. 781',
      },
      { sourceId: 'TRIAL-RICH-2020', year: 2020, grade: null, locator: 'Abstract, Results' },
    ],
    note: 'RICH randomized 596 patients; citrate also gave fewer bleeding events and more new infections (68.0% against 55.4%). It stopped early and was underpowered for mortality. Primary abstract read; full text not read.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 781; RICH trial (Zarbock 2020), PubMed abstract (PMID 33095849, https://doi.org/10.1001/jama.2020.18618); full text not read',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'no-anticoagulation-centers': {
    label: 'Share of centers that start CRRT without anticoagulation',
    value: 'about 33%–50%',
    class: 'expert-reference',
    sources: [ajkd('Anticoagulation, p. 781')],
    note: 'Anticoagulation is added if filters clot early.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 781',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'citrate-lactate-risk': {
    label: 'Serum lactate and the risk of citrate accumulation',
    value: 'below 4 mmol/L, low risk; 4–8 mmol/L, intermediate; above 8 mmol/L, high',
    class: 'expert-reference',
    sources: [ajkd('Anticoagulation, p. 781')],
    note: 'Given as a rough guide. Lactate, like citrate, is metabolized mainly by the liver.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 781; Schneider 2017 full text (doi:10.1186/s13054-017-1880-1)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'citrate-blood-flow': {
    label: 'Blood flow on regional citrate',
    value: '120–150 mL/min',
    class: 'expert-reference',
    sources: [ajkd('Blood Flow, p. 779')],
    note: 'Lower than the general CRRT range in blood-flow-range: less citrate is needed, which lowers the metabolic load.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 779; Schneider 2017 full text (doi:10.1186/s13054-017-1880-1)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'blood-flow-plateau': {
    label: 'Blood flow above which filter life gains little',
    value: 'about 250 mL/min',
    class: 'expert-reference',
    sources: [ajkd('Blood Flow, p. 779')],
    note: 'One trial of 100 patients randomized to 150 or 250 mL/min found no difference in filter life.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 779',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'calcium-ratio-normal': {
    label: 'Normal total-to-ionized calcium ratio',
    value: 'about 2',
    class: 'physiology',
    sources: [
      {
        sourceId: 'REVIEW-CKRT-CORE-2025',
        year: 2025,
        grade: null,
        locator: 'Complications of CKRT, p. 782, and Figure 2, p. 784',
      },
    ],
    note: 'About half of circulating calcium is ionized.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, pp. 782-784, including Figure 2',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'hypophosphatemia-onset': {
    label: 'When hypophosphatemia appears on phosphate-free CRRT solutions',
    value: 'within about 48 hours',
    class: 'expert-reference',
    sources: [ajkd('Complications of CKRT, p. 783')],
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 783',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'amino-acid-loss': {
    label: 'Amino acids lost to the CRRT effluent',
    value: '10–20 g a day',
    class: 'expert-reference',
    sources: [ajkd('Nutrition and Physical Rehabilitation, p. 785')],
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 785; Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), ch. 45',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'nutrition-energy': {
    label: 'Daily energy on CRRT: the starting point',
    value: '20–30 kcal/kg',
    class: 'guideline',
    sources: [
      {
        sourceId: 'GUIDE-ESPEN-AKI-CKD-2024',
        year: 2024,
        grade: null,
        locator: 'Recommendation 10, p. 2243',
      },
      {
        sourceId: 'TEXT-NUTRITION-KIDNEY-SUPPORT-2024',
        year: 2024,
        grade: null,
        locator: 'pp. 255-256 (quoting KDIGO 2012)',
      },
    ],
    note: 'ESPEN measures energy need by indirect calorimetry first, and gives this range where that is not available. Sources differ: AJKD 2025 (p. 785) gives 25–35 kcal/kg. Owner decision, 2026-12-23: teach 20–30 as a starting point.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: ESPEN practical guideline 2024, full text, recommendation 10, p. 2243; Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), pp. 255-256; AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 785',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'nutrition-protein': {
    label: 'Daily protein on CRRT',
    value: '1.5–1.7 g/kg',
    class: 'guideline',
    sources: [
      {
        sourceId: 'GUIDE-ESPEN-AKI-CKD-2024',
        year: 2024,
        grade: null,
        locator: 'Recommendation 18, p. 2247',
      },
    ],
    note: 'KDIGO 2012 gives up to 1.7 g/kg (as quoted by Cotoia 2024, pp. 255-256). The higher ceiling is in its own row. Owner decision, 2026-12-23: teach 1.5–1.7, and say that some U.S. guidance allows more.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: ESPEN practical guideline 2024, full text, recommendation 18, p. 2247; Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), pp. 255-256; AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 785',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'nutrition-protein-upper': {
    label: 'Daily protein on CRRT: the upper limit some U.S. guidance allows',
    value: '2.5 g/kg',
    class: 'expert-reference',
    sources: [
      ajkd('Nutrition and Physical Rehabilitation, p. 785'),
      {
        sourceId: 'TEXT-NUTRITION-KIDNEY-SUPPORT-2024',
        year: 2024,
        grade: null,
        locator: 'pp. 255-256 (quoting ASPEN)',
      },
    ],
    note: 'No randomized trial supports going above 1.7 g/kg.',
    ...CHECK_AJKD,
    checkedBy:
      'Claude, second source check: ESPEN practical guideline 2024, full text, recommendation 18, p. 2247; Cotoia et al., eds, Nutrition, Metabolism and Kidney Support (Springer 2024), pp. 255-256; AJKD Core Curriculum 2025 (PIIS027263862401120X.pdf), full text, p. 785',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

export type CrrtNumberId = (typeof CRRT_NUMBERS.rows)[number]['id']
