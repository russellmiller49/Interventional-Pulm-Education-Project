import {
  defineTeachingNumbers,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number the Cardiohelp ECMO module teaches that was withheld before the
 * teaching-first redo, with its source.
 *
 * Device rows were read in the CARDIOHELP-i Instructions for Use (United States, revision 2.3) and
 * cite records in `evidence.ts`. The textbook rows cite `ECMO_NUMBER_ONLY_SOURCES` until those
 * books are added to the evidence registry.
 *
 * Every row was signed by the owner on 2026-12-23. Any unsigned rows:
 * `npm run numbers:signoff -- cardiohelp-ecmo`.
 */
const CHECK = {
  checkedOn: '2026-10-08',
  checkedBy: 'Claude, against the source text',
  signedBy: null,
  signedOn: null,
} as const

/** Sources cited by a number and not yet in `content/evidence.ts`. */
export const ECMO_NUMBER_ONLY_SOURCES = [
  {
    id: 'TEXT-HEI-ELS-2023',
    title:
      'Hei F, Guan Y, Yu K, eds. Extracorporeal Life Support. Springer Nature Singapore; 2023.',
  },
  {
    id: 'TEXT-SCHMIDT-ECMO-ADULTS-2022',
    title:
      'Schmidt GA, ed. Extracorporeal Membrane Oxygenation for Adults. 2nd ed. Springer Nature Switzerland; 2022.',
  },
  {
    id: 'TEXT-TAHA-ECMO-PRACTICAL-2024',
    title:
      'Taha AR, Caridi-Scheible M, Leiendecker ER, Miller CF, eds. ECMO: A Practical Guide to Management. Springer Nature Switzerland; 2024.',
  },
  {
    id: 'TEXT-CLARIZIA-ATLAS-CARDIAC-2024',
    title:
      'Clarizia NA, Soltesz E. Approaches and Techniques for Extracorporeal Membrane Oxygenation. In: Atlas of Cardiac Surgical Techniques. 3rd ed. Elsevier; 2024:329-341.',
  },
  {
    id: 'ecmo-book-ch14',
    title: 'The ECMO Book - Physiology of Retrograde Flow. Chapter 14.',
  },
  {
    id: 'elso-ecpr-2021',
    title:
      'Richardson ASC, Tonna JE, Nanjayya V, et al. Extracorporeal Cardiopulmonary Resuscitation in Adults. Interim Guideline Consensus Statement From the Extracorporeal Life Support Organization. ASAIO J. 2021;67:221-228.',
  },
  {
    id: 'elso-anticoagulation-2014',
    title:
      'Extracorporeal Life Support Organization. ELSO Anticoagulation Guideline. Ann Arbor, MI: ELSO; 2014.',
  },
  {
    id: 'elso-anticoagulation-2021',
    title:
      'McMichael ABV, Ryerson LM, Ratano D, Fan E, Faraoni D, Annich GM. 2021 ELSO Adult and Pediatric Anticoagulation Guidelines. ASAIO J. 2022;68:303-310.',
  },
] as const

/** Rows added with the left-ventricular unloading response. */
const CHECK_LV_UNLOADING = { ...CHECK, checkedOn: '2026-11-01' } as const

/** Rows added with the differential-hypoxemia lesson's separate actions. */
const CHECK_DIFFERENTIAL_HYPOXEMIA = { ...CHECK, checkedOn: '2026-11-01' } as const

const cite = (
  sourceId: string,
  year: number,
  locator: string,
  grade: string | null = null,
): TeachingNumberCitation => ({ sourceId, year, grade, locator })

const IFU = 'ifu-us-2025-scope'
const IFU_LIMITS = '§14.10.2 Warning Limits, Alarm Limits and Interventions, p. 204'
const HEI = 'TEXT-HEI-ELS-2023'
const SCHMIDT = 'TEXT-SCHMIDT-ECMO-ADULTS-2022'
const TAHA = 'TEXT-TAHA-ECMO-PRACTICAL-2024'
const CLARIZIA = 'TEXT-CLARIZIA-ATLAS-CARDIAC-2024'
const ELSO_DUAL_CIRCULATION = 'elso-dual-circulation-2024'
const ELSO_ECPR = 'elso-ecpr-2021'
const ECMO_BOOK_RETROGRADE = 'ecmo-book-ch14'

/**
 * The owner's signature, from his worksheet of 2026-12-23. He pressed Sign on each row that spreads
 * this, one row at a time; `checkedBy` still says who read the source. Never spread it into a
 * shared check object.
 */
const SIGNED_BY_OWNER_DECISION_2026_12_23 = {
  signedBy: 'Russell Miller, written decision of 2026-12-23 (sources checked by Claude)',
  signedOn: '2026-12-23',
} as const

export const ECMO_NUMBERS = defineTeachingNumbers('cardiohelp-ecmo', {
  'pven-factory-limits': {
    label: 'Venous pressure (pVen), factory limits',
    value: 'warning at −100 mmHg, alarm at −150 mmHg',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    note: 'Factory settings; a program sets its own. The same manual advises avoiding negative pressures beyond −75 mmHg where possible.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'negative-pressure-caution': {
    label: 'Negative pressure the manual advises avoiding',
    value: 'beyond −75 mmHg',
    class: 'device',
    sources: [
      {
        sourceId: 'ifu-us-2025-scope',
        year: 2025,
        grade: null,
        locator: '§2.2.4 General Precautionary Measures During Use, p. 17',
      },
    ],
    note: 'To prevent cavitation and hemolysis. A rapid swing from low to high negative pressure in the venous line is also to be avoided.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 17 and p. 18 as text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pint-part-factory-limits': {
    label: 'Internal and arterial pressure (pInt, pArt), factory limits',
    value: 'warning at 400 mmHg, alarm at 500 mmHg',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pressure-drop-factory-limit': {
    label: 'Pressure drop across the oxygenator (Δp), factory upper limit',
    value: '60 mmHg',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    note: 'The lower limit is deactivated at the factory. The trend at a fixed flow matters more than one value.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pressure-drop-typical': {
    label: 'Pressure drop across the oxygenator, usual operating range',
    value: '10 to 35 mmHg',
    class: 'expert-reference',
    sources: [cite(SCHMIDT, 2022, 'Table 2.1 Circuit pressures, p. 73')],
    ...CHECK,
    checkedBy: 'Claude, second source check: Schmidt 2022, p. 73 (PDF 86), Table 2.1, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pump-inlet-pressure-typical': {
    label: 'Pressure before the pump: range in one textbook table',
    value: '−50 to −200 mmHg',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-SCHMIDT-ECMO-ADULTS-2022',
        year: 2022,
        grade: null,
        locator: 'Table 2.1 Circuit pressures, p. 73; hemolysis and negative pressure, pp. 241–242',
      },
    ],
    note: 'Values toward −200 are not a target. The same book places hemolysis risk beyond about −100 mmHg (pp. 241–242), and the CARDIOHELP manual advises avoiding pressures beyond −75 mmHg where possible. As shipped, the console only alarms at these limits. With the pressure intervention switched on, as it is in this simulator, the console also slows the pump at the alarm limit and stops it beyond.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Schmidt 2022: p. 73 (PDF 86) Table 2.1 as a page image; p. 148 (PDF 159) and pp. 241-242 (PDF 248-249) as text. Hei 2023 p. 93 (PDF 105) as text. CARDIOHELP IFU pp. 17, 130 and 204',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'pre-oxygenator-pressure-typical': {
    label: 'Pressure at the oxygenator inlet, usual operating range',
    value: '225 to 275 mmHg',
    class: 'expert-reference',
    sources: [cite(SCHMIDT, 2022, 'Table 2.1 Circuit pressures, p. 73')],
    ...CHECK,
    checkedBy: 'Claude, second source check: Schmidt 2022, p. 73 (PDF 86), Table 2.1, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'post-oxygenator-pressure-typical': {
    label: 'Pressure at the oxygenator outlet, usual operating range',
    value: '190 to 260 mmHg',
    class: 'expert-reference',
    sources: [cite(SCHMIDT, 2022, 'Table 2.1 Circuit pressures, p. 73')],
    ...CHECK,
    checkedBy: 'Claude, second source check: Schmidt 2022, p. 73 (PDF 86), Table 2.1, page image',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'clamp-release-pressure': {
    label: 'Pump pressure above the pressure beyond a clamp before the clamp is opened',
    value: '10–20 mmHg',
    class: 'device',
    sources: [cite(IFU, 2025, '§2.2.4 Starting the Perfusion, p. 19')],
    note: 'The arterial clamp is not released with the pump running while the venous side is still clamped, and no clamp is opened at high speed.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 19 as text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'svo2-factory-limit': {
    label: 'Venous saturation (SvO₂), factory lower warning limit',
    value: '60%',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'hb-factory-limits': {
    label: 'Hemoglobin, factory limits',
    value: '7.0 and 15.0 g/dL',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    note: 'Hematocrit factory limits are 21% and 40%.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'speed-factory-limit': {
    label: 'Pump speed, factory upper alarm limit',
    value: '4,500 rpm',
    class: 'device',
    sources: [
      {
        sourceId: 'ifu-us-2025-scope',
        year: 2025,
        grade: null,
        locator: '§14.10.1 Speed/Flow and §14.10.2, pp. 203–204; §6.2.2, p. 129',
      },
    ],
    note: 'The pump runs from 0 to 5,000 rpm. The limit is monitored only in LPM mode; the console ships in RPM mode.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image; pp. 129 and 203 as text; p. 205 for the factory control mode',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'flow-factory-limit': {
    label: 'Blood flow, factory upper limit',
    value: '8.0 L/min',
    class: 'device',
    sources: [cite(IFU, 2025, IFU_LIMITS)],
    note: 'The disposable’s own maximum flow applies.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: CARDIOHELP System IFU, revision 2.3 (2025-01), English, US; local copy, PDF page = printed page. p. 204 as a page image (factory settings table); p. 130, 136 or 138 as text for what the console does at the limit',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'full-support-flow': {
    label: 'Blood flow for full support in an adult',
    value: '60–80 mL/kg/min',
    class: 'expert-reference',
    sources: [cite(HEI, 2023, 'Ch. 1 Physiology of Extracorporeal Life Support, p. 15')],
    ...CHECK,
    checkedBy: 'Claude, second source check: Hei 2023 p. 15 (PDF 31), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'sweep-start': {
    label: 'Starting sweep gas flow',
    value: '1:1 with blood flow',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'ecmo-book-ch18',
        year: 2023,
        grade: null,
        locator: 'Ch. 18 Sweep Gas Flow Titration, Stabilization, p. 184',
      },
      {
        sourceId: 'TEXT-HEI-ELS-2023',
        year: 2023,
        grade: null,
        locator: 'Management of adult ECLS, Sweep Gas Flow, p. 93',
      },
      {
        sourceId: 'elso-adult-vv-2021',
        year: 2021,
        grade: null,
        locator: 'Mode of Support, CO₂ Removal',
      },
    ],
    note: 'The ECMO Book starts at 1:1 and adjusts to the gas; Hei and colleagues give 0.5:1 to 1:1. ELSO’s 2021 adult VV guideline calls 2 L/min of sweep with 2 L/min of blood flow a reasonable start, titrated often so that PaCO₂ and pH change slowly.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: ECMO Book p. 184 (PDF 278) and Hei 2023 p. 93 (PDF 105), text. ELSO adult VV guideline 2021, full text in PubMed Central, section CO2 Removal',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'sweep-recheck': {
    label: 'First arterial blood gas after starting',
    value: '20–30 minutes',
    class: 'expert-reference',
    sources: [cite('ecmo-book-ch18', 2023, 'Ch. 18 Sweep Gas Flow Titration, initiation')],
    ...CHECK,
    checkedBy: 'Claude, second source check: ECMO Book p. 184 (PDF 278), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'paco2-correction-time': {
    label: 'Time over which hypercapnia is corrected after ECMO starts',
    value: '4–8 hours',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-TAHA-ECMO-PRACTICAL-2024',
        year: 2024,
        grade: null,
        locator: 'Ch. 5 Physiology I: Venovenous ECMO, Fig. 5.5 caption, p. 66',
      },
      {
        sourceId: 'elso-adult-vv-2021',
        year: 2021,
        grade: null,
        locator: 'Mode of Support, CO₂ Removal (slow correction; no time given)',
      },
    ],
    note: 'From one figure caption in Taha 2024. ELSO’s 2021 adult VV guideline gives no time; it asks for a slow, controlled change because a rapid fall in PaCO₂ is associated with neurologic injury.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Taha 2024 p. 66 (PDF 76), Fig. 5.5 caption, text. ELSO adult VV guideline 2021, full text, CO2 Removal',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'heparin-bolus': {
    label: 'Heparin bolus at cannulation',
    value: '50–100 units/kg',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-HEI-ELS-2023',
        year: 2023,
        grade: null,
        locator: 'Anticoagulation chapter, p. 72',
      },
      {
        sourceId: 'elso-anticoagulation-2014',
        year: 2014,
        grade: null,
        locator: 'UNFH Bolus, p. 4',
      },
    ],
    note: 'Given just before the cannulas go in. The lower end for severe coagulopathy, active bleeding or transthoracic cannulation.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Hei 2023 p. 72 (PDF 85), text; ELSO 2014 guideline p. 4, society PDF; Schmidt 2022 p. 163 (PDF 173), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'act-target': {
    label: 'Activated clotting time on heparin',
    value: '180–220 seconds',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'elso-anticoagulation-2014',
        year: 2014,
        grade: null,
        locator: 'Minimum and Maximum UNFH Dose Ranges, p. 4',
      },
      {
        sourceId: 'elso-anticoagulation-2021',
        year: 2022,
        grade: null,
        locator: 'ACT, p. 304; Table 4, p. 306 (no fixed ACT range)',
      },
      {
        sourceId: 'TEXT-HEI-ELS-2023',
        year: 2023,
        grade: null,
        locator: 'Ch. 9 Adverse Events and Complications, p. 121',
      },
    ],
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: against the 2014 and 2021 ELSO guidelines and the textbooks',
    note: 'The classic range, from ELSO’s 2014 guideline. ELSO’s 2021 guideline gives no fixed ACT range: ACT devices are not interchangeable, results are read as a trend, and the ACT goal is adjusted to agree with the other heparin tests. A starting point, not a required value; the target is set for the patient.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'anti-xa-target': {
    label: 'Anti-factor Xa activity on heparin',
    value: '0.3–0.7 IU/mL',
    class: 'guideline',
    sources: [
      {
        sourceId: 'elso-anticoagulation-2021',
        year: 2022,
        grade: null,
        locator: 'Tables 4 and 5, p. 306',
      },
      {
        sourceId: 'elso-anticoagulation-2014',
        year: 2014,
        grade: null,
        locator: 'Anti-Factor Xa Activity Levels, p. 6',
      },
      {
        sourceId: 'TEXT-HEI-ELS-2023',
        year: 2023,
        grade: null,
        locator: 'Ch. 9 Adverse Events and Complications, p. 121',
      },
    ],
    checkedOn: '2026-12-23',
    checkedBy:
      'Claude, second source check: against the 2014 and 2021 ELSO guidelines and the textbooks',
    note: 'ELSO’s 2021 guideline splits this span into narrower goals (0.3–0.5, 0.4–0.6 or 0.5–0.7 IU/mL). It is not formally graded and each center tailors its own regimen. A starting point, not a required value.',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'aptt-target': {
    label: 'aPTT on heparin',
    value: '1.5 to 2.5 times baseline',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-HEI-ELS-2023',
        year: 2023,
        grade: null,
        locator: 'Ch. 9 Adverse Events and Complications, p. 121',
      },
      {
        sourceId: 'TEXT-SCHMIDT-ECMO-ADULTS-2022',
        year: 2022,
        grade: null,
        locator: 'p. 166 (ratio); p. 280 (50 to 80 seconds)',
      },
      {
        sourceId: 'elso-anticoagulation-2021',
        year: 2022,
        grade: null,
        locator: 'aPTT, p. 304; Table 5, p. 306',
      },
    ],
    note: 'ELSO’s 2021 guideline notes that this ratio comes from a 1972 study outside ECMO and was never validated on ECMO; its own table uses 60 to 90 seconds. Schmidt reports that some centers use 50 to 80 seconds. Each laboratory sets its own range. A starting point, not a required value.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: against the 2014 and 2021 ELSO guidelines and the textbooks',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'va-flow-goal': {
    label: 'General goal for VA ECMO flow',
    value: '60 mL/kg/min',
    class: 'expert-reference',
    sources: [cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, pp. 83–84')],
    note: 'Hei and colleagues give 60–80 mL/kg/min for full support. On peripheral VA the flow is titrated to the lowest that perfuses, because more flow is more afterload for the left ventricle.',
    ...CHECK,
    checkedBy:
      'Claude, second source check: Taha 2024 p. 83 (PDF 92), text; ELSO adult VA guideline 2021, society PDF, full text searched',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lv-vent-pulsatility': {
    label: 'Arterial pulsatility below which Taha 2024 advises left-ventricular venting',
    value: 'less than 10 mmHg between systolic and diastolic',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'TEXT-TAHA-ECMO-PRACTICAL-2024',
        year: 2024,
        grade: null,
        locator: 'Ch. 6 Physiology II: Venoarterial ECMO, Left Ventricular Venting, pp. 84–85',
      },
      {
        sourceId: 'elso-adult-va-2021',
        year: 2021,
        grade: null,
        locator: 'Left Ventricular Venting Strategies, p. 830; Table 9, p. 841',
      },
    ],
    ...CHECK,
    note: 'One sign among several. ELSO’s 2021 VA guideline asks for prompt action on pulmonary edema, a pulse pressure under 5–10 mmHg, stasis, or a closed aortic valve with a distended ventricle, and lists lower flow, vasodilation, PEEP and an inotrope before a device. Whether the valve opens is judged on echo.',
    checkedBy:
      'Claude, second source check: Taha 2024 pp. 84-85 (PDF 93-94); Clarizia 2024 p. 329; ECMO Book p. 153 (PDF 248); ELSO adult VA guideline 2021 pp. 830 and 841 (society PDF), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lv-ejection-pulsatility': {
    label: 'Arterial pulse pressure used as a sign of left-ventricular ejection on VA ECMO',
    value: 'above 10 mmHg',
    class: 'expert-reference',
    sources: [
      cite(CLARIZIA, 2024, 'Ch. 32, Left Ventricular Distention, p. 329'),
      cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, Left Ventricular Venting, p. 85'),
    ],
    note: 'Clarizia and Soltesz: reached with inotropic therapy, afterload reduction, AV synchrony and more PEEP. A wider pulse does not by itself show that the ventricle has recovered (Taha, Ch. 9, p. 139).',
    ...CHECK_LV_UNLOADING,
    checkedBy:
      'Claude, second source check: Clarizia 2024 p. 329; Taha 2024 pp. 85 and 139 (PDF 94, 146); ELSO adult VA guideline 2021 p. 841, text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'va-map-goal': {
    label: 'Usual MAP goal on ECMO',
    value: 'above 65 mmHg',
    class: 'expert-reference',
    sources: [cite(TAHA, 2024, 'Ch. 9 Patient Care while on ECMO, Table 9.1, p. 140')],
    note: 'A general monitoring goal for ECMO patients, not specific to VA. The same table gives a pulse-pressure goal above 25 mmHg for daily monitoring; the 10 mmHg line on p. 85 is the venting decision, which is what this module teaches. More pressure is also more afterload: after ECPR, ELSO 2021 advises a MAP of at least 60 and under 80 mmHg to limit left-ventricular distension.',
    ...CHECK_LV_UNLOADING,
    checkedBy:
      'Claude, second source check: Taha 2024 p. 140 (PDF 147), Table 9.1, page image. ELSO ECPR guideline 2021 (Richardson), full text in PubMed Central. ELSO adult VA guideline 2021 p. 841, text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lv-unloading-flow': {
    label: 'Circuit flow in the left-ventricular loading lesson after it is turned down',
    value: 'about 3.0 L/min',
    appliesTo: 'The lesson patient at 2,400 rpm, down from about 4.0 L/min at 3,200 rpm',
    class: 'teaching-convention',
    sources: [cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, pp. 84–85')],
    note: 'A round figure chosen for this simulated patient, not a goal or a safe flow for any other. The source gives the rule, the lowest flow that still perfuses, and no number.',
    ...CHECK_LV_UNLOADING,
    checkedBy:
      'Claude, second source check: Taha 2024 pp. 84-85 (PDF 93-94), text; ELSO adult VA guideline 2021 p. 839',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'lv-unloading-response': {
    label: 'Simulated response of a loading left ventricle',
    value:
      'pulse pressure 8 mmHg with one move and 12 mmHg with both; native output 1.2 and 1.6 L/min',
    appliesTo: 'The lesson patient, from a pulse pressure of 5 mmHg and native output of 0.8 L/min',
    class: 'teaching-convention',
    sources: [
      cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, pp. 84–85'),
      cite(CLARIZIA, 2024, 'Ch. 32, Left Ventricular Distention, p. 329'),
      cite('ecmo-book-ch14', 2023, 'Ch. 14 Physiology of Retrograde Flow, venting options, p. 153'),
    ],
    note: 'The sources give the direction and the 10 mmHg line, not a size or a rate. The values are set so that, in this simulated patient, either move alone stays under the line and the two together cross it. They are not the size of response to expect: a patient may respond to one move, to both, or to neither and need mechanical unloading. The model opens the aortic valve when the pulse pressure crosses the line, which is a simplification; at the bedside valve opening, distension and stasis are assessed on echo.',
    ...CHECK_LV_UNLOADING,
    checkedBy:
      'Claude, second source check: Taha 2024 pp. 84-85; Clarizia 2024 p. 329; ECMO Book p. 153 (PDF 248), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'mixing-point-pulse-pressure': {
    label:
      'Right-arm pulse pressure at which the mixing point often lies beyond the innominate artery',
    value: 'above 20 mmHg',
    appliesTo: 'Femoral VA ECMO',
    class: 'consensus',
    sources: [
      cite(
        ELSO_DUAL_CIRCULATION,
        2024,
        'Dynamic nature of the mixing point in the setting of dual circulation',
      ),
    ],
    note: 'An estimate from the pulse. The paper says the mixing point cannot be readily measured, and that a mechanical left-ventricular vent moves it further down the aorta.',
    ...CHECK_DIFFERENTIAL_HYPOXEMIA,
    checkedBy:
      'Claude, second source check: Badulak 2024, full text in PubMed Central (PMC11588769), and its correction (PMC12018604)',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'ecmo-minimum-oxygenation': {
    label: 'Minimum arterial oxygenation target on ECMO',
    value: 'SaO₂ 80% with PaO₂ above 50 mmHg',
    class: 'expert-reference',
    sources: [cite(TAHA, 2024, 'Ch. 9 Patient Care while on ECMO, p. 139')],
    note: 'A floor for ECMO patients generally, not a right-arm goal; the same chapter’s SpO₂ goal is above 88% (Table 9.1, p. 140). Badulak 2024 leaves the acceptable range to the bedside team and ties treatment to tissue hypoxia.',
    ...CHECK_DIFFERENTIAL_HYPOXEMIA,
    checkedBy:
      'Claude, second source check: Taha 2024 p. 139 (PDF 146), text; p. 140 Table 9.1, page image. Badulak 2024 and ELSO adult VV 2021, full text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'ecpr-saturation-target': {
    label: 'Arterial saturation target after ECPR',
    value: '92–97%',
    class: 'guideline',
    sources: [
      cite(ELSO_ECPR, 2021, 'Further Care Within the First Few Hours'),
      cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, p. 86, quoting the same guideline'),
    ],
    note: 'Written to avoid hyperoxia after ECPR. No source read gives a right-arm target for differential hypoxemia, so the lesson shows this beside the Taha floor and names which is which.',
    ...CHECK_DIFFERENTIAL_HYPOXEMIA,
    checkedBy:
      'Claude, second source check: ELSO ECPR guideline 2021 (Richardson), full text in PubMed Central, Further Care Within the First Few Hours; Taha 2024 pp. 85-86 (PDF 94-95), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'va-peep-pulmonary-edema': {
    label:
      'PEEP to consider after ECPR for pulmonary edema and left-ventricular afterload (ELSO 2021)',
    value: 'at least 10 cmH₂O',
    class: 'guideline',
    sources: [cite(ELSO_ECPR, 2021, 'Further Care Within the First Few Hours')],
    appliesTo:
      'Patients after ECPR, as "consider"; not a recommendation for differential hypoxemia',
    note: 'Written for patients after ECPR, as "consider". No source read gives a PEEP or FiO₂ for differential hypoxemia itself: FiO₂ and PEEP are set for the patient’s lung problem, recruitment, hemodynamics and risk of overdistension.',
    ...CHECK_DIFFERENTIAL_HYPOXEMIA,
    checkedBy:
      'Claude, second source check: ELSO ECPR guideline 2021 (Richardson), full text in PubMed Central; ELSO adult VA guideline 2021 pp. 830 and 835, text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'differential-ventilator-right-arm': {
    label: 'Illustrative right-arm SpO₂ in this simulation with the ventilator raised',
    value: '86%',
    appliesTo: 'The lesson patient, from 82%, and the Practice case patient, from 78%',
    class: 'teaching-convention',
    sources: [
      cite(
        ECMO_BOOK_RETROGRADE,
        2023,
        'Ch. 14 Physiology of Retrograde Flow, mitigation of upper-body hypoxia, pp. 158–159',
      ),
      cite(ELSO_DUAL_CIRCULATION, 2024, 'Implications for clinical management, Hypoxemia'),
      cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, p. 86'),
    ],
    note: 'The sources give the direction, not a size or a rate. The value is set to improve and stay low, so the plan still has a reason, and it matches the ventilator card in the Practice case. It is this model’s illustration: not a clinical target, and not the size of response to expect. A real shunt may not respond.',
    ...CHECK_DIFFERENTIAL_HYPOXEMIA,
    checkedBy:
      'Claude, second source check: ECMO Book pp. 158-159 (PDF 253-254); Taha 2024 pp. 85-86; Badulak 2024 full text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
  'air-entrainment-rate': {
    label: 'Air entering the circuit',
    value: 'about 4% of patients',
    class: 'expert-reference',
    sources: [cite(TAHA, 2024, 'Ch. 8 Complications and Emergencies, p. 130')],
    ...CHECK,
    checkedBy: 'Claude, second source check: Taha 2024 p. 130 (PDF 137), text',
    checkedOn: '2026-12-23',
    ...SIGNED_BY_OWNER_DECISION_2026_12_23,
  },
})

export type EcmoNumberId = (typeof ECMO_NUMBERS.rows)[number]['id']

/**
 * First moves for massive air in the circuit. Taha et al. 2024, Ch. 8, pp. 130–131 (text and
 * algorithm), re-read 2026-11-18. Owner ruling `ecmo-365-assembled-and-unsourced-lines`
 * (2026-11-14): VA and VV are told apart; where air threatens the return limb the patient is
 * isolated at once, before the source is looked for (the source's VV column lists the search
 * first); and support for the patient is given as the patient needs it, in parallel.
 */
export const ECMO_AIR_FIRST_MOVES = Object.freeze({
  massiveVa: [
    'Clamp the arterial return limb and stop the pump, then clamp the drainage limb: on VA, air that passes goes to the systemic circulation.',
    'Call for help at once: the ECMO team and the backup circuit.',
    'Find and correct the source of the air; aspirate air seen in the arterial limb and de-air the circuit.',
    'Support the patient while the circuit is down: ventilation, and inotropes or vasopressors as this patient needs.',
    'Exchange the circuit if the air cannot be cleared quickly.',
  ],
  massiveVv: [
    'If air is in the return limb or heading for it, clamp the return limb at once. Protecting the patient comes before finding the source.',
    'Call for help at once: the ECMO team and the backup circuit.',
    'Find and correct the source of the air; aspirate air seen in the return limb and de-air the circuit.',
    'Support the patient on the ventilator while extracorporeal flow is reduced or stopped.',
    'Exchange the circuit if the air cannot be cleared quickly.',
  ],
  /** Printed under the list, because the list is not the source's order word for word. */
  note: 'Adapted from the source’s algorithm: where air threatens the return limb the clamp comes before the search for the source, and support for the patient runs alongside.',
  source: cite(TAHA, 2024, 'Ch. 8 Complications and Emergencies, pp. 130–131'),
} as const)

/**
 * Differential hypoxemia on peripheral VA ECMO: how it is found and what is done, in order.
 * Taha et al. 2024, Ch. 6 Physiology II: Venoarterial ECMO, p. 86.
 */
export const ECMO_DIFFERENTIAL_HYPOXEMIA_MOVES = Object.freeze({
  recognize:
    'Measure oxygenation in the right arm (right radial PaO₂ or SpO₂) or with a forehead probe.',
  moves: [
    'Improve native lung oxygenation with the ventilator, set for this patient.',
    'Raising VA flow moves the mixing point but loads the recovering left ventricle; use it as a temporary step.',
    'If the heart has recovered and the lungs have not, consider converting to VV.',
    'If both heart and lungs still need support, consider a venous return limb (V-AV). Both are decisions for the ECMO team and this patient.',
  ],
  source: cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, p. 86'),
} as const)

/**
 * What the ventilator does not treat in differential hypoxemia: why the lungs are failing.
 * The ECMO Book, Ch. 14 Physiology of Retrograde Flow, pp. 158–159.
 */
export const ECMO_DIFFERENTIAL_HYPOXEMIA_CAUSES = Object.freeze({
  moves: [
    'Treat why the lungs are failing: diuresis for pulmonary edema, antibiotics for pneumonia, secretion clearance for mucus plugging, bronchodilators for bronchospasm.',
    'Recheck left-ventricular venting, because an under-vented ventricle floods the lungs.',
  ],
  source: cite(
    ECMO_BOOK_RETROGRADE,
    2023,
    'Ch. 14 Physiology of Retrograde Flow, mitigation of upper-body hypoxia, pp. 158–159',
  ),
} as const)

/**
 * What the differential-hypoxemia lesson carries out and what it only plans. The drill's Explain is
 * its authored panel, so the panel and the scenario's debrief print this one sentence.
 */
export const ECMO_DIFFERENTIAL_HYPOXEMIA_LESSON_RECORD = `In this lesson the right radial gas and the ventilator are carried out. The gas confirms the pattern and changes no reading. The ventilator lifts this simulated patient’s right arm to ${ECMO_NUMBERS.value('differential-ventilator-right-arm')} while the femoral and post-oxygenator saturations stay high, because it acts on the native lungs. That figure is the model’s illustration, not a target or the response to expect. Treating the lung cause and V-AV or VV are decisions made for the individual patient and are only a recorded plan here, so a right arm that stays low on the monitor is the patient before those moves.`

/**
 * Resuming after an arterial bubble stop on the CARDIOHELP-i.
 *
 * Instructions for Use, revision 2.3 (2025-01), re-read 2026-11-18. What the manual prints:
 * - §6.4.2 Resetting the Bubble Stop, pp. 146–147: the warning that the cause is corrected and the
 *   system is free of bubbles before the sensor is reset; and the reset itself (Interventions,
 *   Bubbles, Reset, Confirm), on which the pump starts again.
 * - §2.2.4, pp. 18–19: before clamping, RPM mode, the clamp behind the pump and the speed to 0 rpm;
 *   a clamp is opened only once pump pressure is 10 to 20 mmHg above the pressure behind it; the
 *   arterial clamp is not released on a running pump while the venous side is still clamped; a
 *   clamp is not opened at high speed.
 * - pp. 20 and 134: after an active reset of the bubble alarm the pump returns to the speed last set.
 * - The message tables: the remedy for a detected bubble is to clamp, de-air or replace the system.
 * It prints no single sequence for resuming after air. The order below is assembled from those
 * rules. Clamping, de-airing and the decision to reopen are general ECMO emergency practice and the
 * unit's own protocol (owner ruling `ecmo-365-assembled-and-unsourced-lines`, 2026-11-14).
 */
export const ECMO_AIR_RESUME = Object.freeze({
  /** The action label everywhere the one simulated resumption step is offered. */
  label: 'Reset the bubble stop; open the return clamp last',
  conditions: [
    'First: the source of the air is found and corrected, and the whole circuit has been inspected and is free of bubbles.',
    'The return clamp stays closed until then.',
    'In RPM mode, turn the set speed down: when the reset is confirmed the pump returns to the speed last set.',
    'Open the drainage clamp.',
    'On the Interventions screen touch Bubbles, then Reset, then Confirm. The pump restarts on Confirm.',
    `Bring the speed up until pump pressure is ${ECMO_NUMBERS.value('clamp-release-pressure')} above the pressure beyond the return clamp, then open the return clamp last. Then bring flow back up and reassess the patient.`,
  ],
  /** What is the manufacturer's and what is not, printed under the steps. */
  manufacturerNote:
    'From the CARDIOHELP instructions: the warning before a reset; the reset itself, after which the pump returns to the speed last set; and the clamp rules (RPM mode before clamping; the venous side open before the arterial clamp is released; the pressure margin; not at high speed). The instructions name the remedy for air (clamp, de-air or replace the system) and leave how to de-air to the disposable’s own instructions. They print no clamp order for resuming: this one is assembled from those rules. Follow your unit’s protocol.',
  /** The simulator performs all of it with one control. */
  simulatorNote:
    'In this simulator the whole resumption is one button. That is an abstraction, not training in the device sequence.',
  sources: [
    cite('ifu-console-workflow', 2025, '§6.4.2 Resetting the Bubble Stop, pp. 146–147'),
    cite(IFU, 2025, '§2.2.4 Starting the Perfusion, p. 19'),
  ],
} as const)

/** The resume conditions as one sentence, for a rationale or a debrief line. */
export const ECMO_AIR_RESUME_SENTENCE = `Resume only when the source of the air is corrected and the whole circuit has been inspected and is free of bubbles; the return clamp stays closed until then. Then turn the set speed down, open the drainage clamp, reset the bubble stop on the Interventions screen (Bubbles, Reset, Confirm), which restarts the pump at the speed last set, and open the return clamp last, once pump pressure is ${ECMO_NUMBERS.value('clamp-release-pressure')} above the pressure beyond the clamp, by the manufacturer’s instructions and your unit’s protocol.`

/**
 * Driving the disposable by hand when the console has failed.
 * Instructions for Use, revision 2.3, §6.4.4, pp. 148–151.
 */
export const ECMO_EMERGENCY_DRIVE_STEPS = Object.freeze({
  steps: [
    'Close the arterial and the venous clamps.',
    'Open the safety bar, detach the sensor cable and the venous probe, and lift the disposable off the console.',
    'Lock the disposable onto the emergency drive and unfold the hand crank.',
    'Open the venous clamp and crank clockwise, watching the LED speed indicator.',
    'Once the speed is sufficient, open the arterial clamp.',
  ],
  source: cite('ifu-console-workflow', 2025, '§6.4.4, pp. 148–151'),
} as const)

/** The emergency drive as one sentence. */
export const ECMO_EMERGENCY_DRIVE_SENTENCE =
  'If the console itself has failed, move the disposable to the emergency drive: both clamps closed, disposable across, venous clamp open, crank clockwise, and the arterial clamp open once the speed is up.'

/**
 * Left-ventricular distension on peripheral VA ECMO: what is done, in order.
 * Taha et al. 2024, Ch. 6, Left Ventricular Venting, pp. 84–85.
 */
export const ECMO_LV_DISTENSION_MOVES = Object.freeze({
  recognize:
    'Narrow or absent arterial pulsatility, an aortic valve that does not open on echo, a distended ventricle, and worsening pulmonary edema, with flow and mean pressure that look acceptable.',
  moves: [
    'Titrate VA flow down to the lowest that still perfuses.',
    'Add or raise an inotrope to help the ventricle eject.',
    'Take volume off with diuretics or renal replacement.',
    `Consider venting the ventricle promptly if pulsatility stays ${ECMO_NUMBERS.value('lv-vent-pulsatility')} or echo shows a closed aortic valve, distension or stasis: an intra-aortic balloon pump or an Impella, an atrial septostomy, or a surgical vent.`,
  ],
  source: cite(TAHA, 2024, 'Ch. 6 Physiology II: Venoarterial ECMO, pp. 84–85'),
} as const)

/** The oxygenator that is failing: what is checked and done, in order. */
export const ECMO_OXYGENATOR_FAILURE_SENTENCE = `Confirm the pressure drop is rising at an unchanged flow (usual range ${ECMO_NUMBERS.value('pressure-drop-typical')}; factory upper limit ${ECMO_NUMBERS.value('pressure-drop-factory-limit')}), send a post-oxygenator gas, look at the membrane for clot, and call the perfusionist with the primed backup. A failing oxygenator is exchanged; more pump speed is not a treatment.`
