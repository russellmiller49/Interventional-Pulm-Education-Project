import {
  defineTeachingNumbers,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number the ICU Hemodynamics module teaches that was withheld before the
 * teaching-first redo, with its source.
 *
 * Each row was read in the source text on 2026-10-08, and the leg-raise, continuous-output, wedge
 * and tamponade rows on 2026-11-01. Rows citing the pulmonary-artery-catheter reviews use records
 * already in `sources.ts`. The textbook chapters and the leg-raise papers are listed in
 * `HEMODYNAMICS_NUMBER_ONLY_SOURCES` until they are added to the source registry.
 *
 * The owner signed every row but `flotation-ectopy`, which he held, on 2026-12-23. Unsigned rows:
 * `npm run numbers:signoff -- icu-hemodynamics`.
 */
const CHECK = {
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the source text',
  signedBy: null,
  signedOn: null,
} as const

const CHECK_2026_11_01 = { ...CHECK, checkedOn: '2026-11-01' } as const

/** Sources cited by a number and not yet in `content/sources.ts`. */
export const HEMODYNAMICS_NUMBER_ONLY_SOURCES = [
  {
    id: 'TEXT-AHM-2021-CH6-PATD',
    title:
      'Zitzmann A, Reuter DA, Löser B. Pulmonary artery thermodilution. In: Kirov MY, Kuzkov VV, Saugel B, eds. Advanced Hemodynamic Monitoring: Basics and New Horizons. Springer; 2021:51–58.',
  },
  {
    id: 'TEXT-AHM-2021-CH24-CS',
    title:
      'Grigoryev EV, Efremov SM. Cardiogenic shock. In: Kirov MY, Kuzkov VV, Saugel B, eds. Advanced Hemodynamic Monitoring: Basics and New Horizons. Springer; 2021:235–244.',
  },
  {
    id: 'TEXT-ESICM-HM-2019-CH2-SHOCK',
    title:
      'Shock: definition and recognition. In: Pinsky MR, Teboul JL, Vincent JL, eds. Hemodynamic Monitoring. Lessons from the ICU. Springer; 2019:7–20.',
  },
  {
    id: 'TEXT-RAGOSTA-3E-CO',
    title:
      'Cardiac output and shunts. In: Ragosta M, ed. Textbook of Clinical Hemodynamics. 3rd ed. Elsevier; 2025: chapter 3.',
  },
  {
    id: 'TEXT-RAGOSTA-3E-CH10-PERICARDIAL',
    title:
      'Ragosta M. Pericardial and restrictive myocardial diseases. In: Ragosta M, ed. Textbook of Clinical Hemodynamics. 3rd ed. Elsevier; 2025: chapter 10.',
  },
  {
    id: 'TEXT-RAGOSTA-3E-CH8-RIGHT',
    title:
      'Ragosta M. Right-sided heart disorders. In: Ragosta M, ed. Textbook of Clinical Hemodynamics. 3rd ed. Elsevier; 2025: chapter 8.',
  },
  {
    id: 'TEXT-RAGOSTA-3E-CH11-SHOCK',
    title:
      'Taylor AM. Left ventricular hemodynamics, heart failure, shock, and mechanical circulatory support. In: Ragosta M, ed. Textbook of Clinical Hemodynamics. 3rd ed. Elsevier; 2025: chapter 11.',
  },
  {
    id: 'TEXT-ESICM-HM-2019-CH33-SEPSIS',
    title:
      'Martin C, Duclos G, Leone M. Cardiopulmonary monitoring of septic shock. In: Pinsky MR, Teboul JL, Vincent JL, eds. Hemodynamic Monitoring. Lessons from the ICU. Springer; 2019: chapter 33.',
  },
  {
    id: 'TEXT-ESICM-HM-2019-CH24-FLUID',
    title:
      'Monnet X, Teboul JL. Assessment of fluid responsiveness. In: Pinsky MR, Teboul JL, Vincent JL, eds. Hemodynamic Monitoring. Lessons from the ICU. Springer; 2019: chapter 24.',
  },
  {
    id: 'TEXT-AHM-2021-CH17-DYNAMIC',
    title:
      'Monnet X, Teboul JL. Dynamic tests. In: Kirov MY, Kuzkov VV, Saugel B, eds. Advanced Hemodynamic Monitoring: Basics and New Horizons. Springer; 2021: chapter 17.',
  },
  {
    id: 'TEXT-GIRAUD-ICU-2016-CH3',
    title:
      'Giraud R, Bendjelid K. Hemodynamic monitoring techniques. In: Hemodynamic Monitoring in the ICU. Springer; 2016: chapter 3.',
  },
  {
    id: 'LIT-MONNET-2015-PLR-RULES',
    title:
      'Monnet X, Teboul JL. Passive leg raising: five rules, not a drop of fluid! Crit Care. 2015;19:18. doi:10.1186/s13054-014-0708-5.',
  },
  {
    id: 'LIT-MONNET-2016-PLR-META',
    title:
      'Monnet X, Marik P, Teboul JL. Passive leg raising for predicting fluid responsiveness: a systematic review and meta-analysis. Intensive Care Med. 2016;42(12):1935–1947. doi:10.1007/s00134-015-4134-1.',
  },
  {
    id: 'LIT-HADIAN-2006-PAC',
    title:
      'Hadian M, Pinsky MR. Evidence-based review of the use of the pulmonary artery catheter: impact data and complications. Crit Care. 2006;10(Suppl 3):S8. doi:10.1186/cc4834.',
  },
  {
    id: 'LIT-KEARNEY-1995-PA-RUPTURE',
    title:
      'Kearney TJ, Shabot MM. Pulmonary artery rupture associated with the Swan-Ganz catheter. Chest. 1995;108(5):1349–1352. doi:10.1378/chest.108.5.1349.',
  },
  {
    id: 'TEXT-ESICM-HM-2019-CH30-VASOPRESSOR',
    title:
      'Fiorini F, Antcliffe D, Gordon AC. Lessons from the ICU: choosing the right vasopressor. In: Pinsky MR, Teboul JL, Vincent JL, eds. Hemodynamic Monitoring. Lessons from the ICU. Springer; 2019: chapter 30.',
  },
  {
    id: 'fda-label-norepinephrine',
    title:
      'Norepinephrine bitartrate injection. U.S. prescribing information. Biocon Pharma; 2025. DailyMed set id 0ea48ab6-e166-df31-b132-70ef982a2d02.',
  },
  {
    id: 'fda-label-vasopressin',
    title:
      'Vasopressin injection. U.S. prescribing information. American Regent; 2024. DailyMed set id 0ab267f4-9ec9-44fd-8521-f975074667d9.',
  },
  {
    id: 'fda-label-epinephrine',
    title:
      'Epinephrine injection. U.S. prescribing information. Hikma; 2026. DailyMed set id 1e8ebac1-5b32-47f9-a930-86a98a24dccc.',
  },
  {
    id: 'fda-label-dobutamine',
    title:
      'Dobutamine injection. U.S. prescribing information. Hikma; 2024. DailyMed set id 74ba9408-17d3-48ac-be0b-a4fee9e7a1a5.',
  },
  {
    id: 'fda-label-milrinone',
    title:
      'Milrinone lactate in dextrose injection. U.S. prescribing information. Hikma; 2026. DailyMed set id 4c2f052b-7ba2-4122-a50b-37ef2a834d61.',
  },
] as const

const cite = (
  sourceId: string,
  year: number,
  locator: string,
  grade: string | null = null,
): TeachingNumberCitation => ({ sourceId, year, grade, locator })

const BOOTSMA_1 = 'pac-waveforms-part-1-2021'
const BOOTSMA_2 = 'pac-derived-part-2-2021'
const EMCRIT = 'emcrit-rhc-supplied-2026'
const MONNET_CHAPTER = 'TEXT-ESICM-HM-2019-CH24-FLUID'
const MONNET_RULES = 'LIT-MONNET-2015-PLR-RULES'

/** The rise in cardiac output that makes a leg raise positive: the `plr-response` row's figure. */
export const PLR_POSITIVE_RISE_PERCENT = 10

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const HEMODYNAMICS_NUMBERS = defineTeachingNumbers('icu-hemodynamics', {
  'balloon-volume': {
    label: 'Balloon inflation volume',
    value: '1.5 mL of air',
    class: 'expert-reference',
    sources: [
      { sourceId: 'pac-waveforms-part-1-2021', year: 2022, grade: null, locator: 'p. 6' },
      {
        sourceId: 'edwards-swan-ganz-ifu-2023',
        year: 2023,
        grade: null,
        locator: 'Specifications table, balloon inflation capacity',
      },
      {
        sourceId: 'emcrit-rhc-supplied-2026',
        year: 2024,
        grade: null,
        locator: 'Balloon inflation',
      },
    ],
    note: 'Air only, never liquid. The volume printed on the catheter in use is the limit: the smallest catheters hold less, 0.7 to 1.0 mL in one Edwards table.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 1 (J Clin Monit Comput 2022;36:5-15) full text, PMC8894225; EMCrit IBCC "Right heart catheterization", public page https://emcrit.org/ibcc/rhc/ (Farkas, byline August 26 2024), read December 2026; the supplied July 2026 capture was not opened; Edwards IFU DOC-0222632A and DOC-0073849A (PDF text, specification tables). Whitener 2014 not reachable (paywalled, not in PMC, not in the local folders)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'overwedge-volume': {
    label: 'A wedge tracing with less than the full balloon volume',
    value: 'a wedge at under 1–1.5 mL means the tip is too distal',
    class: 'expert-reference',
    sources: [cite(BOOTSMA_1, 2022, '§2.5.3, pp. 11–12'), cite(EMCRIT, 2024, 'Overwedging')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 1 (J Clin Monit Comput 2022;36:5-15) full text, PMC8894225; EMCrit IBCC "Right heart catheterization", public page https://emcrit.org/ibcc/rhc/ (Farkas, byline August 26 2024), read December 2026; the supplied July 2026 capture was not opened',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'retract-distance': {
    label: 'Pulmonary-artery tracing does not return after deflation',
    value: 'withdraw the catheter about 2 cm',
    class: 'expert-reference',
    sources: [cite(BOOTSMA_1, 2022, '§2.3.4, p. 8')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 1 (J Clin Monit Comput 2022;36:5-15) full text, PMC8894225',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'wedge-inflation-limit': {
    label: 'Longest the balloon stays inflated for a wedge',
    value: 'two respiratory cycles, or 10 to 15 seconds',
    class: 'device',
    sources: [
      cite(
        'edwards-swan-ganz-ifu-2023',
        2023,
        '§12.3 Balloon inflation and wedge pressure measurement; §14.1 Perforation of the pulmonary artery',
      ),
    ],
    note: 'An upper limit, not a time to aim for: deflate as soon as the end-expiratory value is read. The instructions for the catheter in use apply.',
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: Edwards IFU DOC-0222632A (2023) sections 12.3 and 14.1, PDF text; DOC-0073849A checked for agreement',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'flotation-ectopy': {
    label: 'Ventricular ectopy while the tip crosses the right ventricle',
    value: 'premature ventricular beats in 48% of insertions in one series',
    class: 'expert-reference',
    sources: [{ sourceId: 'LIT-HADIAN-2006-PAC', year: 2006, grade: null, locator: 'Arrhythmias' }],
    note: 'Usually brief and self-limited. In the same series ventricular tachycardia appeared in 33%, and 2 of 60 insertions needed treatment. Sustained ectopy: advance promptly into the pulmonary artery, or deflate and withdraw to the right atrium.',
    ...CHECK,
    checkedBy: 'Claude, second source check: against the full text on PubMed Central',
    checkedOn: '2026-12-23',
  },
  'pa-rupture-mortality': {
    label: 'Mortality of pulmonary-artery rupture',
    value:
      '70% in a 17-year single-hospital series (7 of 10 ruptures) and over 50% in a later review',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'LIT-KEARNEY-1995-PA-RUPTURE',
        year: 1995,
        grade: null,
        locator: 'Abstract, Results',
      },
      {
        sourceId: 'emcrit-rhc-supplied-2026',
        year: 2024,
        grade: null,
        locator: 'Wedge pressure measurement carries risk',
      },
    ],
    note: 'Rare: 10 ruptures in 32,442 catheterized patients (0.031%) in that series.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: against the PubMed abstract (Kearney) and the EMCrit page',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'injectate-volume': {
    label: 'Thermodilution injectate',
    value: '10 mL, iced',
    class: 'expert-reference',
    sources: [cite('TEXT-AHM-2021-CH6-PATD', 2021, '§6.4.2, p. 56')],
    note: 'The chapter reports the highest reproducibility with 10-mL iced injectate. The volume must match the monitor’s setting.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, printed p. 56 (PDF p. 67), section 6.4.2',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'thermodilution-spread': {
    label: 'Agreement between thermodilution injections',
    value: 'within 10% of each other; discard an outlier and repeat',
    class: 'expert-reference',
    sources: [cite('TEXT-AHM-2021-CH6-PATD', 2021, '§6.4.3, p. 56')],
    note: 'The same chapter notes that three injections, though usual, may be too few.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, printed p. 56, section 6.4.3',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'bsa-dubois': {
    label: 'Body surface area (DuBois)',
    value: 'BSA (m²) = 0.007184 × weight (kg)^0.425 × height (cm)^0.725',
    class: 'physiology',
    sources: [
      {
        sourceId: 'TEXT-RAGOSTA-3E-CO',
        year: 2025,
        grade: null,
        locator: 'Table 3.1, footnote, p. 51',
      },
    ],
    ...CHECK,
    checkedBy:
      'Claude, second source check: against the page image; edition year from the publisher listing',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'cardiac-index-range': {
    label: 'Cardiac index, reference range',
    value: '2.5–4.0 L/min/m²',
    class: 'expert-reference',
    sources: [
      cite(BOOTSMA_2, 2022, 'Table 1, p. 18'),
      cite('TEXT-AHM-2021-CH6-PATD', 2021, 'Table 6.1, p. 53'),
    ],
    note: 'Bootsma gives 2.5–4.0; the monitoring textbook gives 2.5–4.5.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, Table 1; Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, Table 6.1, printed p. 53, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'svr-range': {
    label: 'Systemic vascular resistance, reference range',
    value: '800–1,200 dyn·s·cm⁻⁵',
    class: 'expert-reference',
    sources: [
      cite(BOOTSMA_2, 2022, 'Table 1, p. 18'),
      cite('TEXT-AHM-2021-CH6-PATD', 2021, 'Table 6.1, p. 53'),
    ],
    note: 'Bootsma gives 800–1,200; the monitoring textbook gives 800–1,500.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, Table 1; Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, Table 6.1, printed p. 53, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'svri-range': {
    label: 'Systemic vascular resistance index, reference range',
    value: '1,600–2,500 dyn·s·cm⁻⁵·m²',
    class: 'expert-reference',
    sources: [cite('TEXT-AHM-2021-CH6-PATD', 2021, 'Table 6.1, p. 53')],
    note: 'SVRI = 80 × (MAP − CVP) ÷ cardiac index. The table’s printed formula puts BSA in the denominator with cardiac output, which does not reproduce its own standard values; the formula here is the standard one.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, Table 6.1, printed p. 53, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pvri-range': {
    label: 'Pulmonary vascular resistance index, reference range',
    value: '160–270 dyn·s·cm⁻⁵·m²',
    class: 'expert-reference',
    sources: [cite('TEXT-AHM-2021-CH6-PATD', 2021, 'Table 6.1, p. 53')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 6, local text and page image, Table 6.1, printed p. 53, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'cardiogenic-shock-ci': {
    label: 'Cardiac index in cardiogenic shock',
    value: 'below 2.2 L/min/m², usually with systolic pressure below 90 mm Hg',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-AHM-2021-CH24-CS',
        year: 2021,
        grade: null,
        locator: 'Table 24.2, p. 240, and §24.3.3',
      },
      {
        sourceId: 'emcrit-rhc-supplied-2026',
        year: 2024,
        grade: null,
        locator: 'Interpretation: cardiac index',
      },
    ],
    note: 'A common hemodynamic criterion, not the diagnosis: that also needs clinical evidence of hypoperfusion, and some patients are normotensive. The EMCrit review gives below 1.8 without support or below 2.2 with support.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.2 (printed p. 240) and section 24.3.3; EMCrit IBCC "Right heart catheterization", public page https://emcrit.org/ibcc/rhc/ (Farkas, byline August 26 2024), read December 2026; the supplied July 2026 capture was not opened',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'fluid-responsiveness': {
    label: 'Fluid responsiveness',
    value:
      'stroke volume or cardiac index up by 15% or more after 250 mL or 3 mL/kg of crystalloid',
    class: 'expert-reference',
    sources: [cite(BOOTSMA_2, 2022, 'Table 2')],
    ...CHECK,
    checkedBy:
      'Claude, second source check: Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, Table 2 and text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'plr-position': {
    label: 'Leg-raise maneuver',
    value: 'from 45° semi-recumbent to trunk flat and legs at 45°',
    class: 'expert-reference',
    sources: [
      cite(MONNET_CHAPTER, 2019, '§24.5.1, p. 290, and the five rules, p. 292'),
      cite(MONNET_RULES, 2015, 'Rules 1 and 5'),
    ],
    note: 'Move the bed, not the legs by hand: pain, cough or waking can raise cardiac output on their own.',
    ...CHECK_2026_11_01,
    checkedBy:
      'Claude, second source check: Hemodynamic Monitoring (ESICM, Springer 2019) ch. 24, local text, pp. 290 and 292; Monnet and Teboul, Crit Care 2015;19:18, full text PMC4293822, rules 1 and 5',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'plr-response': {
    label: 'Positive leg raise',
    value: `cardiac output up by ${PLR_POSITIVE_RISE_PERCENT}% or more during the raise`,
    class: 'expert-reference',
    sources: [
      cite('LIT-MONNET-2016-PLR-META', 2016, 'Abstract, results'),
      cite(MONNET_CHAPTER, 2019, '§24.5.2, p. 291, and Table 24.1'),
      cite('TEXT-AHM-2021-CH17-DYNAMIC', 2021, '§17.4.2, p. 166'),
    ],
    note: 'Monnet 2016 pools the threshold at 10 ± 2%, with sensitivity 0.85 and specificity 0.91. Read on pulse pressure instead, sensitivity falls to 0.56. The 15% threshold belongs to a fluid bolus, not to a leg raise.',
    ...CHECK_2026_11_01,
    checkedBy:
      'Claude, second source check: Monnet 2016, PubMed abstract (PMID 26825952); Hemodynamic Monitoring (ESICM, Springer 2019) ch. 24, local text section 24.5.2, p. 291; Advanced Hemodynamic Monitoring section 17.4.2, p. 166',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'plr-timing': {
    label: 'When to read a leg raise',
    value: 'the rise comes within the first minute and can fade after it',
    class: 'expert-reference',
    sources: [
      cite(MONNET_CHAPTER, 2019, '§24.5.3, p. 292'),
      cite('TEXT-AHM-2021-CH17-DYNAMIC', 2021, '§17.4.3, pp. 166–167'),
      cite(MONNET_RULES, 2015, 'Rule 3'),
    ],
    note: 'Real-time measures: arterial pulse contour, LVOT VTI by echo or esophageal Doppler. End-tidal CO₂ up by more than 5% can stand in only when ventilation is constant. Monnet and Teboul exclude thermodilution, pulmonary or transpulmonary.',
    ...CHECK_2026_11_01,
    checkedBy:
      'Claude, second source check: Hemodynamic Monitoring (ESICM, Springer 2019) ch. 24, local text section 24.5.3, p. 292; Advanced Hemodynamic Monitoring section 17.4.3, pp. 166-167; Monnet and Teboul, Crit Care 2015;19:18, full text PMC4293822, rule 3',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'cco-response-time': {
    label: 'Continuous thermodilution cardiac output',
    value: 'trend CCO averages the last 4–12 min; STAT CCO updates every 30–60 s',
    class: 'expert-reference',
    sources: [cite(BOOTSMA_2, 2022, 'Delayed response in CCO measurement results')],
    note: 'After a pacing change, a significant rise on STAT CCO took at least 270 s, so neither display catches a leg raise.',
    ...CHECK_2026_11_01,
    checkedBy:
      'Claude, second source check: Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, section on delayed CCO response',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'wedge-right-versus-left-failure': {
    label: 'Wedge in right-sided and left-sided failure',
    value: 'low or normal with isolated RV failure; 15 mm Hg or more makes LV failure likely',
    class: 'expert-reference',
    sources: [
      cite(BOOTSMA_2, 2022, 'Left heart failure'),
      cite('TEXT-RAGOSTA-3E-CH11-SHOCK', 2025, 'p. 227'),
    ],
    ...CHECK_2026_11_01,
    note: 'A wedge of 15 mm Hg or less does not rule out LV failure, above all with a preserved ejection fraction (Bootsma).',
    checkedBy:
      'Claude, second source check: Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, Left heart failure; Ragosta 3rd ed. p. 227, local text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'tamponade-diastolic-pressures': {
    label: 'Diastolic pressures in tamponade',
    value:
      'equal across the chambers, typically about 20 mm Hg, but 6–12 mm Hg in low-pressure tamponade',
    class: 'expert-reference',
    sources: [
      cite('TEXT-RAGOSTA-3E-CH10-PERICARDIAL', 2025, 'pp. 193–194 and 197'),
      cite(BOOTSMA_2, 2022, 'Restrictive pathophysiology and tamponade'),
    ],
    note: 'Pressures may not equalize with a raised LV diastolic pressure, severe pulmonary hypertension or a loculated effusion (Ragosta, pp. 196–197).',
    ...CHECK_2026_11_01,
    checkedBy:
      'Claude, second source check: Ragosta 3rd ed. pp. 193-194 and 196-197, local text; Bootsma part 2 (J Clin Monit Comput 2022;36:17-31) full text, PMC7917533, tamponade section',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'norepinephrine-dose': {
    label: 'Norepinephrine',
    value: '0.05–0.4 μg/kg/min',
    class: 'expert-reference',
    sources: [
      { sourceId: 'TEXT-AHM-2021-CH24-CS', year: 2021, grade: null, locator: 'Table 24.1, p. 239' },
      { sourceId: 'fda-label-norepinephrine', year: 2025, grade: null, locator: '§2.2 Dosage' },
      {
        sourceId: 'TEXT-ESICM-HM-2019-CH30-VASOPRESSOR',
        year: 2019,
        grade: null,
        locator: 'Table 30.2, p. 374',
      },
    ],
    ...CHECK,
    appliesTo: 'Cardiogenic shock',
    note: 'From a cardiogenic-shock table. A second textbook runs to 1.0 μg/kg/min. The U.S. label is not weight-based: 8–12 μg/min to start, then usually 2–4 μg/min.',
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.1, printed p. 239; U.S. prescribing information through openFDA (Biocon, June 2025); Hemodynamic Monitoring (ESICM 2019) Table 30.2, printed p. 374',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'vasopressin-dose': {
    label: 'Vasopressin',
    value: '0.02–0.04 U/min',
    class: 'expert-reference',
    sources: [
      { sourceId: 'TEXT-AHM-2021-CH24-CS', year: 2021, grade: null, locator: 'Table 24.1, p. 239' },
      { sourceId: 'fda-label-vasopressin', year: 2024, grade: null, locator: '§2.2 Dosage' },
    ],
    ...CHECK,
    appliesTo: 'Cardiogenic shock',
    note: 'From a cardiogenic-shock table. The U.S. label gives 0.01–0.07 U/min in septic shock and 0.03–0.1 U/min after cardiotomy.',
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.1, printed p. 239; U.S. prescribing information through openFDA (American Regent, October 2024; Fresenius, February 2025); Hemodynamic Monitoring (ESICM 2019) Table 30.2, printed p. 374',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'epinephrine-dose': {
    label: 'Epinephrine',
    value: '0.01–0.5 μg/kg/min',
    class: 'expert-reference',
    sources: [
      { sourceId: 'TEXT-AHM-2021-CH24-CS', year: 2021, grade: null, locator: 'Table 24.1, p. 239' },
      { sourceId: 'fda-label-epinephrine', year: 2026, grade: null, locator: '§2.2, septic shock' },
    ],
    ...CHECK,
    appliesTo: 'Cardiogenic shock',
    note: 'From a cardiogenic-shock table, which does not recommend it as the first drug there. The U.S. label gives 0.05–2 μg/kg/min in septic shock.',
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.1, printed p. 239; U.S. prescribing information through openFDA (Hikma, May 2026); Hemodynamic Monitoring (ESICM 2019) Table 30.2, printed p. 374',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'dobutamine-dose': {
    label: 'Dobutamine',
    value: '2.5–20 μg/kg/min',
    class: 'expert-reference',
    sources: [
      { sourceId: 'TEXT-AHM-2021-CH24-CS', year: 2021, grade: null, locator: 'Table 24.1, p. 239' },
      { sourceId: 'fda-label-dobutamine', year: 2024, grade: null, locator: 'Recommended dosage' },
    ],
    ...CHECK,
    note: 'The U.S. label starts at 0.5–1 μg/kg/min and gives 2–20 as the usual range.',
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.1, printed p. 239; U.S. prescribing information through openFDA (Hikma, July 2024)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'milrinone-dose': {
    label: 'Milrinone',
    value: '0.125–0.75 μg/kg/min',
    class: 'expert-reference',
    sources: [
      { sourceId: 'TEXT-AHM-2021-CH24-CS', year: 2021, grade: null, locator: 'Table 24.1, p. 239' },
      {
        sourceId: 'fda-label-milrinone',
        year: 2026,
        grade: null,
        locator: 'Dosage and administration, maintenance dose and renal adjustment',
      },
    ],
    ...CHECK,
    note: 'The U.S. label gives 0.375–0.75 μg/kg/min, and less when creatinine clearance is reduced.',
    checkedBy:
      'Claude, second source check: Advanced Hemodynamic Monitoring (Springer 2021) ch. 24, local text and page images: Table 24.1, printed p. 239; U.S. prescribing information through openFDA (Hikma, May 2026)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

export type HemodynamicsNumberId = (typeof HEMODYNAMICS_NUMBERS.rows)[number]['id']

/**
 * The four shock profiles, as the pulmonary-artery catheter shows them.
 *
 * From Table 2.1 of the ESICM monitoring textbook (2019), with cardiac output taken from the
 * table's own grouping into low-output and high-output states. That table prints one "High" for
 * obstructive filling pressure, and the chapter's text (§2.3.1.3) means central venous pressure,
 * so the row names the RAP and `HEMODYNAMICS_OBSTRUCTIVE_PATTERNS` separates the wedge by cause.
 * Its "High" for cardiogenic is also the central venous pressure (§2.3.1.2), and the wedge is
 * normal or low when the right ventricle is the one that failed, so that row names the side and
 * `HEMODYNAMICS_CARDIOGENIC_PATTERNS` reads each one.
 */
export const HEMODYNAMICS_SHOCK_PROFILES = Object.freeze([
  {
    id: 'hypovolemic',
    label: 'Hypovolemic',
    cardiacOutput: 'Low',
    fillingPressures: 'Low',
    systemicVascularResistance: 'High',
    mixedVenousSaturation: 'Low',
    firstMove: 'Volume, and stop the loss.',
  },
  {
    id: 'cardiogenic',
    label: 'Cardiogenic',
    cardiacOutput: 'Low',
    fillingPressures: 'High on the failing side: wedge in LV failure, RAP in RV failure (below)',
    systemicVascularResistance: 'High',
    mixedVenousSaturation: 'Low',
    firstMove: 'Inotrope, a vasopressor to hold pressure, and treat the cause.',
  },
  {
    id: 'obstructive',
    label: 'Obstructive',
    cardiacOutput: 'Low',
    fillingPressures: 'RAP high; wedge depends on the cause (below)',
    systemicVascularResistance: 'High',
    mixedVenousSaturation: 'Low',
    firstMove:
      'Relieve the obstruction: drain the tamponade, decompress the chest, treat the embolus.',
  },
  {
    id: 'distributive',
    label: 'Distributive',
    cardiacOutput: 'High',
    fillingPressures: 'Low or normal',
    systemicVascularResistance: 'Low',
    mixedVenousSaturation: 'High',
    firstMove: 'Vasopressor and volume, and treat the source.',
  },
] as const)

export const HEMODYNAMICS_SHOCK_PROFILE_SOURCE = cite(
  'TEXT-ESICM-HM-2019-CH2-SHOCK',
  2019,
  'Table 2.1',
)

/**
 * Cardiogenic shock read one side of the heart at a time.
 *
 * The filling pressure that rises is the one behind the ventricle that failed. Shock from
 * right-sided failure shows a normal to low wedge (Ragosta, p. 227), so a cardiogenic case does
 * not need a high wedge.
 */
export const HEMODYNAMICS_CARDIOGENIC_PATTERNS = Object.freeze([
  {
    id: 'left-ventricular',
    label: 'Left ventricular failure',
    reading: 'Wedge high.',
    why: 'The LV empties poorly, its end-diastolic pressure rises, and the lungs congest.',
    sources: [cite('TEXT-RAGOSTA-3E-CH11-SHOCK', 2025, 'pp. 225 and 227')],
  },
  {
    id: 'right-ventricular',
    label: 'Right ventricular failure',
    reading: 'RAP high; wedge low or normal.',
    why: 'The RV passes little blood across the lungs, so the left heart is underfilled. Severe pulmonary hypertension and RV infarction are causes.',
    sources: [
      cite('TEXT-RAGOSTA-3E-CH11-SHOCK', 2025, 'p. 227'),
      cite('TEXT-RAGOSTA-3E-CH8-RIGHT', 2025, 'pp. 161 and 164'),
    ],
  },
  {
    id: 'biventricular',
    label: 'Both ventricles',
    reading: 'RAP and wedge both high.',
    why: 'Pressure rises behind each ventricle. Left heart failure is the most common cause of right heart failure.',
    sources: [
      cite('TEXT-RAGOSTA-3E-CH11-SHOCK', 2025, 'p. 225'),
      cite('TEXT-RAGOSTA-3E-CH8-RIGHT', 2025, 'p. 161'),
    ],
  },
] as const)

/**
 * Obstructive shock read one side of the heart at a time.
 *
 * The RAP is high in all three for different reasons, and the wedge differs by cause. Each reading
 * is the pressure a pulmonary-artery catheter shows; `why` is the mechanism behind it. Tension
 * pneumothorax carries no wedge because none of the sources read gives one.
 */
export const HEMODYNAMICS_OBSTRUCTIVE_PATTERNS = Object.freeze([
  {
    id: 'pulmonary-embolism',
    label: 'Massive pulmonary embolism',
    reading: `RAP and PA pressures high, RAP above the wedge. Wedge: ${HEMODYNAMICS_NUMBERS.value('wedge-right-versus-left-failure')}. A wedge of 15 mm Hg or less does not rule out LV failure.`,
    why: 'The obstruction sits upstream of the left heart: little blood crosses the lungs, and the dilated RV compresses a small LV.',
    sources: [
      cite(BOOTSMA_2, 2022, 'Left heart failure'),
      cite('TEXT-RAGOSTA-3E-CH11-SHOCK', 2025, 'p. 227'),
      cite('TEXT-GIRAUD-ICU-2016-CH3', 2016, '§3.1.4, p. 47'),
      cite('TEXT-ESICM-HM-2019-CH2-SHOCK', 2019, 'Table 2.1'),
    ],
  },
  {
    id: 'tamponade',
    label: 'Cardiac tamponade',
    reading: `RAP and wedge rise together and are ${HEMODYNAMICS_NUMBERS.value('tamponade-diastolic-pressures')}. A low RAP does not exclude it. Nor do unequal pressures: a raised LV diastolic pressure, severe pulmonary hypertension or a loculated effusion can keep them apart.`,
    why: 'The pericardium compresses both sides of the heart through diastole, so the two sides reach the same pressure.',
    sources: [
      cite('TEXT-RAGOSTA-3E-CH10-PERICARDIAL', 2025, 'pp. 193–194 and 197'),
      cite(BOOTSMA_2, 2022, 'Restrictive pathophysiology and tamponade'),
    ],
  },
  {
    id: 'tension-pneumothorax',
    label: 'Tension pneumothorax',
    reading: 'RAP high.',
    why: 'Pleural pressure lifts the RAP and compresses both ventricles, so the transmural pressure that fills the heart is low.',
    sources: [
      cite('TEXT-ESICM-HM-2019-CH2-SHOCK', 2019, 'Table 2.1 and §2.3.1.3'),
      cite('TEXT-ESICM-HM-2019-CH33-SEPSIS', 2019, 'Table 33.1'),
    ],
  },
] as const)
