import {
  defineTeachingNumbers,
  teachingNumberErrors,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'
import { SOURCES } from '../data/sources'

/**
 * Every clinical number the Peripheral Imaging module teaches that was withheld before the
 * teaching-first redo, with its source.
 *
 * Each row was checked on 2026-10-08; `checkedBy` says how much of the source was read, because
 * three of the studies were read as abstracts only. The ICRP dose limits come from Publications 103
 * and 118, which are not in `data/sources.ts` (its `icrp` record is Publication 139, which was not
 * read), so they are listed in `PI_NUMBER_ONLY_SOURCES`, with the radial EBUS yield series.
 *
 * AAPM MPPG 12.a prints no kerma–area-product action level. Do not add one under its name.
 *
 * Every row was signed by the owner on 2026-12-23. Any unsigned rows:
 * `npm run numbers:signoff -- peripheral-imaging`.
 */
const CHECKED = { checkedOn: '2026-10-08', signedBy: null, signedOn: null } as const

/** Sources cited by a number and not in `data/sources.ts`. */
export const PI_NUMBER_ONLY_SOURCES = [
  {
    id: 'icrp103',
    shortName: 'ICRP Publication 103',
    title:
      'International Commission on Radiological Protection. The 2007 Recommendations of the International Commission on Radiological Protection. ICRP Publication 103. Ann ICRP. 37(2–4).',
  },
  {
    id: 'icrp118',
    shortName: 'ICRP Publication 118',
    title:
      'International Commission on Radiological Protection. ICRP Statement on Tissue Reactions / Early and Late Effects of Radiation in Normal Tissues and Organs. ICRP Publication 118. Ann ICRP. 41(1–2).',
  },
  {
    id: 'hwang2018',
    shortName: 'Hwang, Br J Radiol',
    title:
      'Hwang EJ, Kim H, Park CM, Yoon SH, Lim HJ, Goo JM. Cone beam computed tomography virtual navigation-guided transthoracic biopsy of small (≤ 1 cm) pulmonary nodules: impact of nodule visibility during real-time fluoroscopy. Br J Radiol. 2018;91(1087):20170805. doi:10.1259/bjr.20170805',
  },
  {
    id: 'chen2014',
    shortName: 'Chen, Ann Am Thorac Soc',
    title:
      'Chen A, Chenna P, Loiselle A, Massoni J, Mayse M, Misselhorn D. Radial probe endobronchial ultrasound for peripheral pulmonary lesions. A 5-year institutional experience. Ann Am Thorac Soc. 2014;11(4):578–582. doi:10.1513/AnnalsATS.201311-384OC',
  },
  {
    id: 'cfr20',
    shortName: '10 CFR 20.1201',
    title:
      'U.S. Nuclear Regulatory Commission. Occupational dose limits for adults. 10 CFR § 20.1201. https://www.law.cornell.edu/cfr/text/10/20.1201',
  },
] as const

const cite = (
  sourceId: string,
  year: number,
  locator: string,
  grade: string | null = null,
): TeachingNumberCitation => ({ sourceId, year, grade, locator })

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const PI_NUMBERS = defineTeachingNumbers('peripheral-imaging', {
  'aapm-first-notification': {
    label: 'Dose notifications during a procedure',
    value: 'first at 3 Gy Kₐ,r, then every 1 Gy',
    appliesTo: 'Cumulative reference air kerma, announced to the operator during the procedure',
    class: 'guideline',
    sources: [cite('aapm12', 2022, '§5.3')],
    note: 'A notification prompts a decision about the rest of the procedure. It is not a limit.',
    ...CHECKED,
    checkedBy: 'Claude, second source check: AAPM MPPG 12.a full text, PMC8906204, section 5.3',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'aapm-substantial-dose': {
    label: 'Substantial radiation dose level',
    value: '5 Gy Kₐ,r or 3 Gy peak skin dose',
    appliesTo: 'The suggested level that triggers follow-up for possible skin injury',
    class: 'guideline',
    sources: [cite('aapm12', 2022, '§5.4')],
    note: 'A trigger for documentation, physics review and skin follow-up. It is not a dose limit and does not predict injury. The guideline gives no kerma–area-product level.',
    ...CHECKED,
    checkedBy: 'Claude, second source check: AAPM MPPG 12.a full text, PMC8906204, section 5.4',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'icrp-effective-limit': {
    label: 'ICRP recommended occupational limit: effective dose',
    value: '20 mSv per year averaged over 5 years, with no single year above 50 mSv',
    class: 'guideline',
    sources: [cite('icrp103', 2007, 'Table 6, as reproduced on the ICRPaedia “Dose limits” page')],
    ...CHECKED,
    note: 'An international recommendation. The U.S. federal limit is 50 mSv per year, with no 5-year average (10 CFR 20.1201).',
    checkedBy:
      'Claude, second source check: ICRPaedia "Dose limits" page (ICRP), which prints the Publication 103 Table 6 limits and the Publication 118 statement; the publications themselves were not opened. U.S.: 10 CFR 20.1201 at Cornell LII; AAPM MPPG 12.a section 11.2 full text; South Carolina Regulation 61-64 (X-Rays) RHB 3.4 as a sample state rule',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'icrp-lens-limit': {
    label: 'ICRP recommended occupational limit: lens of the eye',
    value: '20 mSv per year averaged over 5 years, with no single year above 50 mSv',
    class: 'guideline',
    sources: [
      cite(
        'icrp118',
        2012,
        'Statement on Tissue Reactions, as quoted on the ICRPaedia “Dose limits” page',
      ),
    ],
    ...CHECKED,
    note: 'An international recommendation. The U.S. federal limit is 150 mSv per year (10 CFR 20.1201).',
    checkedBy:
      'Claude, second source check: ICRPaedia "Dose limits" page (ICRP), which prints the Publication 103 Table 6 limits and the Publication 118 statement; the publications themselves were not opened. U.S.: 10 CFR 20.1201 at Cornell LII; AAPM MPPG 12.a section 11.2 full text; South Carolina Regulation 61-64 (X-Rays) RHB 3.4 as a sample state rule',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'icrp-skin-extremity-limit': {
    label: 'ICRP recommended occupational limit: skin, hands and feet',
    value: '500 mSv per year',
    class: 'guideline',
    sources: [cite('icrp103', 2007, 'Table 6, as reproduced on the ICRPaedia “Dose limits” page')],
    note: 'An international recommendation, averaged over the most exposed 1 cm² of skin. The U.S. federal limit is the same figure, averaged over 10 cm² (10 CFR 20.1201).',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: ICRPaedia "Dose limits" page (ICRP), which prints the Publication 103 Table 6 limits and the Publication 118 statement; the publications themselves were not opened. U.S.: 10 CFR 20.1201 at Cornell LII; AAPM MPPG 12.a section 11.2 full text; South Carolina Regulation 61-64 (X-Rays) RHB 3.4 as a sample state rule',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'us-effective-limit': {
    label: 'U.S. federal occupational limit: effective dose',
    value: '50 mSv (5 rem) per year',
    class: 'guideline',
    sources: [cite('cfr20', 2007, '§20.1201(a)(1)(i)')],
    note: 'Total effective dose equivalent. The federal rule binds Nuclear Regulatory Commission licensees; states set the rule for X-ray equipment.',
    ...CHECKED,
    checkedOn: '2026-12-23',
    checkedBy: 'Claude, against 10 CFR 20.1201 on the Cornell Legal Information Institute site',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'us-lens-limit': {
    label: 'U.S. federal occupational limit: lens of the eye',
    value: '150 mSv (15 rem) per year',
    class: 'guideline',
    sources: [cite('cfr20', 2007, '§20.1201(a)(2)(i)')],
    note: 'The ICRP recommends 20 mSv per year averaged over 5 years.',
    ...CHECKED,
    checkedOn: '2026-12-23',
    checkedBy: 'Claude, against 10 CFR 20.1201 on the Cornell Legal Information Institute site',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'us-skin-extremity-limit': {
    label: 'U.S. federal occupational limit: skin or any extremity',
    value: '500 mSv (50 rem) per year',
    class: 'guideline',
    sources: [cite('cfr20', 2007, '§20.1201(a)(2)(ii) and (c)')],
    note: 'Averaged over the 10 cm² of skin with the highest exposure.',
    ...CHECKED,
    checkedOn: '2026-12-23',
    checkedBy: 'Claude, against 10 CFR 20.1201 on the Cornell Legal Information Institute site',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'mobile-cbct-total-dap': {
    label: 'Total dose–area product, mobile CBCT bronchoscopy',
    value: '41.92 Gy·cm² (mean)',
    appliesTo: 'A retrospective single-centre series; range 9.10 to 113.08 Gy·cm²',
    class: 'expert-reference',
    sources: [cite('mobile', 2023, 'Table 4')],
    note: 'Standard deviation 26.19 Gy·cm². Median fluoroscopy time 11.2 minutes; a median of one spin (range 1 to 5).',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Salahuddin 2023 full text, PMC10000788, Table 4 and Discussion',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'mobile-cbct-spin-dap': {
    label: 'Dose–area product from the CBCT spins in the same series',
    value: '11.35 Gy·cm² (mean), about 27% of the total',
    class: 'expert-reference',
    sources: [{ sourceId: 'mobile', year: 2023, grade: null, locator: 'Table 4' }],
    note: 'Fluoroscopy gave the rest. The authors’ discussion rounds the share to one third.',
    ...CHECKED,
    appliesTo:
      'CBCT spins only, same 51 procedures; standard deviation 6.24, range 4.38 to 28.53 Gy·cm²',
    checkedBy:
      'Claude, second source check: Salahuddin 2023 full text, PMC10000788, Table 4 and Discussion',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'confirm-dap': {
    label: 'Dose–area product, robotic bronchoscopy with mobile CBCT',
    value: '25.7 Gy·cm² (median; interquartile range 11.0 to 46.7)',
    appliesTo: 'The prospective multicentre CONFIRM study',
    class: 'expert-reference',
    sources: [cite('confirm', 2026, 'Abstract, Results')],
    note: 'A median of two spins per procedure (interquartile range 1 to 3).',
    ...CHECKED,
    checkedBy:
      "Claude, second source check: CONFIRM (Husta, Thorax 2026;81:267-275): PubMed abstract, and full text in the physician's own literature library (extracted text, radiation table and Discussion)",
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'verhoeven-fluoroscopy-dap': {
    label: 'Fluoroscopy dose–area product over a learning curve',
    value: 'from 19.0 to 2.2 Gy·cm² per procedure',
    appliesTo:
      'Average of the first and of the last period in a 100-procedure, single-centre series of CBCT-guided navigation bronchoscopy on one vendor’s fixed systems',
    class: 'expert-reference',
    sources: [cite('verhoeven', 2021, 'Results, text')],
    note: 'Low-dose protocols, a replacement C-arm and operator experience changed together. Fluoroscopy time rose while its dose fell.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Verhoeven 2021 full text, PMC8460082. Table 2 is an image and I did not see it',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'verhoeven-total-dap': {
    label: 'Total procedural dose–area product over the same learning curve',
    value: 'from 47.5 to 25.4 Gy·cm² per procedure',
    appliesTo: 'Fluoroscopy and CBCT together, average of the first period against the last',
    class: 'expert-reference',
    sources: [cite('verhoeven', 2021, 'Results, text')],
    ...CHECKED,
    note: 'Most of the fall came from fluoroscopy; the CBCT part did not fall significantly.',
    checkedBy:
      'Claude, second source check: Verhoeven 2021 full text, PMC8460082. Table 2 is an image and I did not see it',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'rebus-yield-by-position': {
    label: 'Diagnostic yield by radial EBUS probe position',
    value: '84% with the probe within the lesion and 48% with the probe adjacent to it',
    appliesTo:
      'A retrospective single-centre series of 467 peripheral lesions sampled with radial EBUS guidance',
    class: 'expert-reference',
    sources: [cite('chen2014', 2014, 'Abstract, Results')],
    note: 'Overall yield 69%; the probe identified 96% of the lesions.',
    ...CHECKED,
    checkedBy:
      "Claude, second source check: Chen 2014 (PMID 24635641): PubMed abstract, and full text in the physician's own literature library (extracted text)",
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  // Expert-session round, part 2: the educators' slides open on this study; checked 2026-10-20.
  'fluoro-visibility-accuracy': {
    label: 'Diagnostic accuracy by nodule visibility on live fluoroscopy',
    value: '89.1% when the nodule was visible on live fluoroscopy and 76.7% when it was not',
    appliesTo:
      'A retrospective series of 213 nodules of 1 cm or less biopsied through the chest wall under CBCT virtual navigation, 29.6% not visible; accuracy calculated in the 172 with a definite final diagnosis',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'hwang2018',
        year: 2018,
        grade: null,
        locator: 'Abstract, Results; accuracy denominator in Results',
      },
    ],
    note: 'Percutaneous, not bronchoscopic: it does not predict bronchoscopic yield. Visibility was the only independent predictor (odds ratio 2.49, 95% CI 1.01 to 6.12).',
    checkedBy:
      'Claude, second source check: Hwang 2018: PubMed abstract and the PMC article page (PMC6221790) through a page reader; the API returned no full text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vespa-atelectasis': {
    label: 'Any atelectasis on the second CT, about 40 to 45 minutes after induction',
    value: '84.2% with a laryngeal mask, 100% oxygen and no PEEP, and 28.9% with the VESPA bundle',
    appliesTo: 'Bronchoscopy under general anesthesia, multicentre randomized trial',
    class: 'consensus',
    sources: [{ sourceId: 'vespa', year: 2022, grade: null, locator: 'Abstract, Results' }],
    note: 'Randomized, 38 patients per arm. The airway, the recruitment maneuver, the oxygen and the PEEP changed together, so the result cannot be credited to PEEP alone.',
    ...CHECKED,
    checkedBy:
      "Claude, second source check: VESPA (Salahuddin, Chest 2022;162:1393-1401): PubMed abstract; Table 1 as an image and the Discussion in the physician's own literature library. The Methods text was missing from that copy",
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vespa-peep': {
    label: 'PEEP in the VESPA bundle',
    value: '8 to 10 cm H₂O',
    appliesTo:
      'With an endotracheal tube, a recruitment maneuver after intubation and an inspired oxygen fraction titrated below 1.0',
    class: 'consensus',
    sources: [
      {
        sourceId: 'vespa',
        year: 2022,
        grade: null,
        locator: 'Abstract, Methods; delivered settings in Table 1',
      },
    ],
    note: 'One of four changes made together; the result cannot be credited to PEEP. As delivered: median PEEP 10 cm H₂O, oxygen 50%, tidal volume 8 mL/kg of ideal body weight (Table 1).',
    ...CHECKED,
    checkedBy: 'Claude, second source check: against the PubMed abstract and Table 1',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

export type PiNumberId = (typeof PI_NUMBERS.rows)[number]['id']

/** The short name printed in a citation under a number. */
const SOURCE_SHORT_NAMES: Readonly<Record<string, string>> = {
  aapm12: 'AAPM MPPG 12.a',
  mobile: 'Salahuddin, Diagnostics',
  confirm: 'Husta, Thorax',
  verhoeven: 'Verhoeven, J Bronchol Intervent Pulmonol',
  vespa: 'Salahuddin, Chest',
  ...Object.fromEntries(PI_NUMBER_ONLY_SOURCES.map((source) => [source.id, source.shortName])),
}

/** "AAPM MPPG 12.a 2022, §5.3". */
export function piNumberCitation(id: PiNumberId): string {
  return PI_NUMBERS.get(id)
    .sources.map(
      (source) =>
        `${SOURCE_SHORT_NAMES[source.sourceId] ?? source.sourceId} ${source.year}, ${source.locator}`,
    )
    .join('; ')
}

const registeredSourceIds = new Set<string>([
  ...SOURCES.map((source) => source.id),
  ...PI_NUMBER_ONLY_SOURCES.map((source) => source.id),
])

const piNumberErrors = teachingNumberErrors(PI_NUMBERS, registeredSourceIds)
if (piNumberErrors.length > 0) {
  throw new Error(`The imaging numbers register is invalid:\n${piNumberErrors.join('\n')}`)
}
