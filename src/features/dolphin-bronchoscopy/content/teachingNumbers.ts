import {
  defineTeachingNumbers,
  teachingNumberErrors,
  type TeachingNumberCitation,
} from '../../learning-module/numbers/teachingNumbers'
import { DOLPHIN_SOURCE_IDS } from '../data/sources'
import { DOLPHIN_BRONCHOSCOPY_MODULE_ID } from './release'

/**
 * Every number the Dolphin Bronchoscopy module teaches, with its source.
 *
 * Copy states these values in its own words and names the rows it uses (`numberIds`); the
 * authoring rules refuse a digit in learner copy that no cited row, airway label or case value
 * accounts for. Where sources differ, both rows are taught side by side and say which source gives
 * which.
 *
 * Checked 2026-11-03 against the files in the owner's Drive, read in place. The 2024 deck exports
 * without slide numbers, so its locators are slide titles. Corrections that check made to the
 * build plan: Tsang's 4–5 cm nasopharynx is its width, not its length; Ivančić's doses are for light
 * sedation before CT, not bronchoscopy; "9" branches comes from the poster and the 2019 form, not from
 * Harper; the poster's "frequent" paired branches occur in 1 to 4 of the 10 animals in the data
 * sheet, and the module teaches the counts.
 *
 * Not here because no source gives them: tramadol and albuterol doses, the lidocaine jelly volume,
 * and an expected lavage return (Van Bonn and Dover 2018, p. 556, know of no expected values for
 * lavage in marine mammals). The NMMP emergency drug table (annual-training slide 33) gives
 * furosemide and others, but it is held until the owner checks it (README). The module teaches those
 * drugs "per the NMMP protocol".
 *
 * None is signed, and none may be signed yet: on 2026-12-23 the owner held every row here for a
 * veterinarian to review. The list for that review is in the README, "Held for the veterinarian".
 */
const CHECKED = { checkedOn: '2026-11-03', signedBy: null, signedOn: null } as const

const FULL_TEXT = 'Claude, against the full text in the owner’s Drive'
const MAPPING =
  'Claude, against the IAAAM 2026 poster and the Dolphin CT Branching Data sheet in the owner’s Drive'
const ANNUAL_DECK =
  'Claude, against the slides and their images in the NMMP annual-training deck (owner’s copy, read in place, 2026-11-03)'
const HANDBOOK =
  'Claude, against the chapter in the owner’s copy of the CRC Handbook of Marine Mammal Medicine, read in place (2026-11-03)'

const cite = (
  sourceId: string,
  year: number,
  locator: string,
  grade: string | null = null,
): TeachingNumberCitation => ({ sourceId, year, grade, locator })

export const DOLPHIN_NUMBERS = defineTeachingNumbers(DOLPHIN_BRONCHOSCOPY_MODULE_ID, {
  // ── Why look ─────────────────────────────────────────────────────────────────────────────────
  'pneumonia-necropsy-share': {
    label: 'Pneumonia confirmed at death in a managed population',
    value: 'about half (21 of 42)',
    appliesTo:
      'U.S. Navy bottlenose dolphins that died between 1980 and 2010, confirmed by histopathology',
    class: 'expert-reference',
    sources: [cite('venn-watson-2012', 2012, 'Abstract; Table 1')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Venn-Watson 2012 full text: abstract, methods, results, Table 1',
    checkedOn: '2026-12-23',
  },
  'tidal-exchange': {
    label: 'Air exchanged in one dolphin breath',
    value: '75–90% of the air in the lungs in one-third of a second',
    class: 'physiology',
    sources: [cite('venn-watson-2012', 2012, 'Introduction')],
    note: 'The same paragraph notes that dolphins have no turbinates or other upper-airway filters.',
    checkedBy: FULL_TEXT,
    ...CHECKED,
  },

  // ── The passage ──────────────────────────────────────────────────────────────────────────────
  'bony-nasal-passage': {
    label: 'Bony nasal passage',
    value: '5–7 cm long and 2–3 cm across',
    class: 'physiology',
    sources: [{ sourceId: 'tsang-2002', year: 2002, grade: null, locator: 'p. 225' }],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'nasopharynx-width': {
    label: 'Nasopharynx, width',
    value: '4–5 cm across',
    class: 'physiology',
    sources: [{ sourceId: 'tsang-2002', year: 2002, grade: null, locator: 'p. 225' }],
    note: 'Tsang gives the diameter, not the length.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'nasopharynx-depth': {
    label: 'Scope depth at which the nasopharynx comes into view',
    value: 'about 10–15 cm from the blowhole surface',
    appliesTo: 'Bottlenose dolphin',
    class: 'expert-reference',
    sources: [cite('van-bonn-2018', 2018, 'p. 556')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: CRC Handbook 3rd ed. text, printed p. 556 (PDF p. 577)',
    checkedOn: '2026-12-23',
  },
  'spout-length': {
    label: 'Laryngeal spout',
    value: 'about 5–7 cm long',
    class: 'physiology',
    sources: [{ sourceId: 'tsang-2002', year: 2002, grade: null, locator: 'p. 225' }],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'laryngeal-cavity': {
    label: 'The cavity below the laryngeal spout',
    value: 'pear-shaped, 4–5 cm on its long axis',
    class: 'physiology',
    sources: [{ sourceId: 'tsang-2002', year: 2002, grade: null, locator: 'p. 225' }],
    note: 'No cricoid is visible on this module’s CT, so the model’s larynx is drawn to Tsang’s length. It is not a separate measurement.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227; scripts/airway-anatomy/build-dolphin-case.py lines 148-150 and 375-379; airway_graph.json edge 4',
    checkedOn: '2026-12-23',
  },
  'rtb-below-spout': {
    label: 'Right tracheal bronchus below the spout',
    value: 'about 10 cm below the lower end of the laryngeal spout',
    class: 'physiology',
    sources: [cite('tsang-2002', 2002, 'pp. 225–226, Figs 2–3')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'rtb-above-carina': {
    label: 'Right tracheal bronchus above the carina',
    value: 'about 5 cm (a mean of 5.1 cm on CT)',
    class: 'physiology',
    sources: [
      cite('tsang-2002', 2002, 'p. 226'),
      cite('ivancic-2014', 2014, 'Results; Table 2 (5.09 ± 0.65 cm)'),
      cite('dolphin-001-ct', 2026, 'TRA edge 6, RTB origin to carina node 7: 57 mm'),
    ],
    note: 'Tsang gives about 5 cm; Ivančić measured a mean of 5.1 cm in four dolphins on CT; this module’s CT measures 57 mm.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227; Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911; airway_graph.json edge 6 (56.6 mm)',
    checkedOn: '2026-12-23',
  },
  'rtb-diameter': {
    label: 'Right tracheal bronchus, widest diameter',
    value: '1.53 cm, about 42% of the 3.63 cm trachea',
    class: 'physiology',
    sources: [cite('ivancic-2014', 2014, 'Table 3')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911, Table 3 and p. 911',
    checkedOn: '2026-12-23',
  },
  'rtb-level': {
    label: 'Vertebral level of the right tracheal bronchus',
    value: 'T1–T2',
    class: 'physiology',
    sources: [cite('ivancic-2014', 2014, 'Results')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911',
    checkedOn: '2026-12-23',
  },
  'carina-level': {
    label: 'Vertebral level of the carina',
    value: 'between T3 and the T4–T5 disc',
    class: 'physiology',
    sources: [cite('ivancic-2014', 2014, 'Results; Fig. 9')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911',
    checkedOn: '2026-12-23',
  },
  'airway-generations-ct': {
    label: 'Airway generations visible on CT',
    value: '16–19 (mean 17)',
    class: 'physiology',
    sources: [cite('ivancic-2014', 2014, 'Results')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911',
    checkedOn: '2026-12-23',
  },
  'thoracic-vertebrae-ribs': {
    label: 'Thoracic vertebrae and sternal ribs',
    value: '12 thoracic vertebrae; the first 4 ribs reach the sternum',
    class: 'physiology',
    sources: [cite('ivancic-2014', 2014, 'Results')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911',
    checkedOn: '2026-12-23',
  },
  'porpoise-naris-limit': {
    label: 'Width of each naris in the harbor porpoise',
    value: '8.1–8.2 mm',
    appliesTo: 'Harbor porpoise, the smaller-species contrast case; not a dolphin value',
    class: 'physiology',
    sources: [
      {
        sourceId: 'harper-2001',
        year: 2001,
        grade: null,
        locator: 'pp. 191 (8.2 mm, largest dowel to pass) and 194 (8.1 mm)',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Harper 2001 full text (local PDF), page image of p. 191, text of pp. 192-194',
    checkedOn: '2026-12-23',
  },
  'porpoise-segmental-diameter': {
    label: 'Segmental bronchus diameter in the harbor porpoise',
    value: 'about 3 mm',
    appliesTo: 'Harbor porpoise; not measured in the dolphin',
    class: 'physiology',
    sources: [cite('harper-2001', 2001, 'p. 193')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Harper 2001 full text (local PDF), page image of p. 191, text of pp. 192-194',
    checkedOn: '2026-12-23',
  },
  'branches-per-main-bronchus': {
    label: 'Numbered branches off each main bronchus',
    value: '14 (the porpoise-based form records 9; this module’s CT shows 13 on the right)',
    appliesTo: 'Bottlenose dolphin, ten animals mapped from CT',
    class: 'expert-reference',
    sources: [
      cite(
        'nmmp-mapping-2026',
        2026,
        'Poster, Results ("9 vs. 14 bronchi"); data sheet LB1–14, RB1–14',
      ),
      cite('nmmp-form-2019', 2019, 'site list RB1–RB9, LB1–LB9'),
      cite('dolphin-001-ct', 2026, 'geometry-review.json RMBBranches (13), LMBBranches (14)'),
    ],
    note: 'Work in preparation, taught as counts with its basis.',
    checkedBy: MAPPING,
    ...CHECKED,
  },
  'mapping-sample': {
    label: 'Dolphins in the airway-mapping series',
    value: '10 (5 male, 5 female)',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'nmmp-mapping-2026',
        year: 2026,
        grade: null,
        locator: 'Poster, Materials & Methods; data sheet, Dolphin column (M1–M5, F1–F5)',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Dolphin CT Branching Data sheet exported as CSV from Drive (last modified 2026-12-19), all ten rows counted; IAAAM 2026 poster text',
    checkedOn: '2026-12-23',
  },
  'mapping-paired-branches': {
    label: 'Branches that arose together from one point',
    value:
      'RB2 with RB3 in 4 of 10; RB4 with RB5 in 2; LB4/LB5, LB6/LB7, LB8/LB9, LB11/LB12 and RB5/RB6 in 1 each',
    class: 'expert-reference',
    sources: [cite('nmmp-mapping-2026', 2026, 'Dolphin CT Branching Data, Sheet1')],
    note: 'The poster calls concurrent emergence frequent; the data sheet counts are what the module teaches. The sheet notes the CTs were flipped horizontally before reading, so sides are to be confirmed.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Dolphin CT Branching Data sheet exported as CSV from Drive (last modified 2026-12-19), all ten rows counted; IAAAM 2026 poster text',
    checkedOn: '2026-12-23',
  },
  'mapping-lb10': {
    label: 'Direction of LB10',
    value: 'lateral in all 5 females; in the 5 males, lateral 2, dorsomedial 2, ventral 1',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'nmmp-mapping-2026',
        year: 2026,
        grade: null,
        locator: 'Poster, Results; data sheet, column headed LB10',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Dolphin CT Branching Data sheet exported as CSV from Drive (last modified 2026-12-19), all ten rows counted; IAAAM 2026 poster text',
    checkedOn: '2026-12-23',
  },
  'mapping-lb1': {
    label: 'Direction of LB1',
    value: 'lateral in all 5 females; dorsolateral in all 5 males',
    class: 'expert-reference',
    sources: [cite('nmmp-mapping-2026', 2026, 'Dolphin CT Branching Data, Sheet1')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Dolphin CT Branching Data sheet exported as CSV from Drive (last modified 2026-12-19), all ten rows counted; IAAAM 2026 poster text',
    checkedOn: '2026-12-23',
  },
  'mapping-rb1': {
    label: 'Direction of RB1',
    value: 'dorsolateral in all 10',
    class: 'expert-reference',
    sources: [cite('nmmp-mapping-2026', 2026, 'Dolphin CT Branching Data, Sheet1')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Dolphin CT Branching Data sheet exported as CSV from Drive (last modified 2026-12-19), all ten rows counted; IAAAM 2026 poster text',
    checkedOn: '2026-12-23',
  },

  // ── Instruments ──────────────────────────────────────────────────────────────────────────────
  'scope-reach-tsang': {
    label: 'Reach of a 55 cm bronchoscope through the blowhole',
    value:
      'a 55 cm Olympus BF P30 reached the origins of 3–4 subsegmental branches, 3–4 cm past the carina',
    appliesTo:
      'The bottlenose dolphins in Tsang’s series; in the false killer whale it reached only the carina',
    class: 'device',
    sources: [{ sourceId: 'tsang-2002', year: 2002, grade: null, locator: 'pp. 224, 226–227' }],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'scope-working-length': {
    label: 'Working length, bronchoscope against gastrointestinal endoscope',
    value: '600 mm bronchoscope; 1030 mm gastrointestinal scope',
    class: 'device',
    sources: [
      cite(
        'nmmp-workshop-2024',
        2024,
        'Module 1 slides (Gildea), “GI Endoscopes vs Bronchoscopes”',
      ),
    ],
    note: 'The slide names no models; the owner is to name them so the row can cite an IFU.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Module1 deck (Gildea) text in the 2024 workshop Drive folder',
    checkedOn: '2026-12-23',
  },
  'scope-sizes-annual': {
    label: 'Scope sizes on the NMMP annual-training slide',
    value:
      'bronchoscope 60 cm working length, 5.8 mm outer diameter; gastrointestinal endoscope 110 cm, 9.9 mm; working channel 2.8 mm',
    class: 'device',
    sources: [cite('nmmp-annual-training', 2025, 'slide 11, “GI Endoscopes vs Bronchoscopes”')],
    note: 'Sources differ: the 2024 Module 1 slide gives the gastrointestinal scope as 1030 mm. Neither slide names a model.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: annual-training pptx, slide text and extracted image viewed (slide 11, image14.png and image15.png)',
    checkedOn: '2026-12-23',
  },
  'brush-nmmp': {
    label: 'The bronchoscope cytology brush on the NMMP tray',
    value: 'brush 3.0 mm across, sheath 1.7 mm across, shaft 115 cm long; sterile, single use',
    class: 'device',
    sources: [
      {
        sourceId: 'nmmp-annual-training',
        year: 2025,
        grade: null,
        locator:
          'slide 47, the brush package (ConMed bronchoscope sheathed cytology brush, REF 000107)',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: annual-training pptx, slide text and extracted image viewed (slide 47, image66.jpeg, the package label)',
    checkedOn: '2026-12-23',
  },
  'scope-harper': {
    label: 'The gastroscope used in the harbor porpoise',
    value: 'Olympus GIF-100: 104 cm working length, 9.5 mm outer diameter, 2.8 mm channel',
    class: 'device',
    sources: [
      {
        sourceId: 'harper-2001',
        year: 2001,
        grade: null,
        locator: 'p. 191, Materials and methods; p. 194',
      },
    ],
    ...CHECKED,
    note: 'Too wide for the porpoise’s nares; used through the larynx of carcass lungs.',
    checkedBy:
      'Claude, second source check: Harper 2001 full text (local PDF), page image of p. 191, text of pp. 192-194',
    checkedOn: '2026-12-23',
  },

  // ── Before the day ───────────────────────────────────────────────────────────────────────────
  'fasting-tsang': {
    label: 'Fast before the procedure, as Tsang held it',
    value: '4–6 h without food',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 224')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },

  // ── The room ─────────────────────────────────────────────────────────────────────────────────
  'procedure-record': {
    label: 'What the NMMP procedure record logs',
    value:
      'each drug with its dosage (mg/kg), dose (mg), route, time given and time of effect; respiratory rate, heart rate (tachy, mean and brady) and rectal temperature every 5 min; time out of the water, time back in and the total',
    class: 'expert-reference',
    sources: [
      cite(
        'nmmp-annual-training',
        2025,
        'slide 37, “Patient monitoring”: the Navy Marine Mammal Program Procedure Record',
      ),
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: annual-training pptx, slide text and extracted image viewed (slide 37, image52.png, the blank form)',
    checkedOn: '2026-12-23',
  },

  // ── Sedation and topical anaesthesia ─────────────────────────────────────────────────────────
  'midazolam-im-first': {
    label: 'Midazolam, first dose',
    value: '0.06–0.08 mg/kg IM',
    class: 'expert-reference',
    sources: [cite('nmmp-workshop-2024', 2024, 'slide “Bronchoscopy Sedation protocol”')],
    ...CHECKED,
    note: 'Haulena and Schmitt (2018, pp. 570, 572) advise caution with midazolam in Pacific bottlenose dolphins and their hybrids: some have had profound respiratory and cardiac depression.',
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44); drug-sheet image (slide 33); CRC Handbook 3rd ed. page image p. 572, text of p. 570',
    checkedOn: '2026-12-23',
  },
  'midazolam-topup': {
    label: 'Midazolam, top-up',
    value: '0.01 mg/kg IV or IM',
    class: 'expert-reference',
    sources: [cite('nmmp-workshop-2024', 2024, 'slide “Bronchoscopy Sedation protocol”')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44); drug-sheet image (slide 33)',
    checkedOn: '2026-12-23',
  },
  'midazolam-im-tsang': {
    label: 'Midazolam IM, as Tsang gave it for bronchoscopy',
    value: '0.04–0.06 mg/kg IM',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 224')],
    note: 'Sources differ: the NMMP workshop gives 0.06–0.08 mg/kg IM.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227 (dose read on the p. 224 image); repeated in CRC Table 26.1',
    checkedOn: '2026-12-23',
  },
  'midazolam-im-ivancic': {
    label: 'Midazolam IM, light sedation for CT',
    value: '0.02–0.09 mg/kg IM',
    appliesTo: 'Sedation for CT in the live dolphin, not for bronchoscopy',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'ivancic-2014',
        year: 2014,
        grade: null,
        locator: 'p. 906, Materials and methods',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911; doses read on the p. 906 image',
    checkedOn: '2026-12-23',
  },
  'diazepam-po-tsang': {
    label: 'Diazepam by mouth, as Tsang gave it',
    value: '0.16–0.17 mg/kg PO',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 224')],
    note: 'Sources differ: the NMMP drug sheet lists 0.1 mg/kg PO or IM; Haulena and Heath list 0.2 mg/kg PO an hour before bronchoscopy. The 2024 workshop lists oral diazepam an hour before as optional, without a dose.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227 (dose read on the p. 224 image); repeated in CRC Table 26.1',
    checkedOn: '2026-12-23',
  },
  'diazepam-nmmp': {
    label: 'Diazepam, NMMP procedure drug sheet',
    value: '0.1 mg/kg PO or IM',
    appliesTo:
      'Listed among the procedure drugs, between the first midazolam dose and the top-up; the sheet gives no timing',
    class: 'expert-reference',
    sources: [cite('nmmp-annual-training', 2025, 'slide 33, table “Dolphin Procedure Drug Doses”')],
    note: 'Sources differ: Haulena and Heath list 0.2 mg/kg PO an hour before bronchoscopy; Tsang gave 0.16–0.17 mg/kg PO.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: annual-training pptx, slide text and extracted image viewed (slide 33, image47.png)',
    checkedOn: '2026-12-23',
  },
  'diazepam-po-haulena-heath': {
    label: 'Diazepam by mouth before bronchoscopy, Haulena and Heath',
    value: '0.2 mg/kg PO, given 1 h before bronchoscopy',
    appliesTo: 'One bottlenose dolphin (Reidarson et al. 1998)',
    class: 'expert-reference',
    sources: [cite('haulena-heath-2001', 2001, 'p. 659, Table 1')],
    note: 'Sources differ: the NMMP drug sheet lists 0.1 mg/kg PO or IM. Haulena and Schmitt (2018, Table 26.1, p. 572) give 0.1–0.22 mg/kg IM or PO as premedication for out-of-water procedures.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: CRC Handbook 2nd ed. page image, printed p. 659 (PDF p. 710)',
    checkedOn: '2026-12-23',
  },
  flumazenil: {
    label: 'Flumazenil, to reverse midazolam, as Ivančić gave it',
    value: '0.003–0.012 mg/kg IV or IM',
    appliesTo:
      'Given after CT in the live dolphin; the 2024 NMMP workshop slide names flumazenil without a dose',
    class: 'expert-reference',
    sources: [
      cite('ivancic-2014', 2014, 'Methods'),
      cite('nmmp-workshop-2024', 2024, 'slide “Bronchoscopy Sedation protocol”'),
    ],
    note: 'Sources differ: the NMMP annual-training drug sheet gives 0.010 mg/kg IM; Haulena and Schmitt list 0.04 mg/kg.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Ivancic 2014 full text (Drive PDF), page images of pp. 906 and 911; doses read on the p. 906 image',
    checkedOn: '2026-12-23',
  },
  'flumazenil-nmmp': {
    label: 'Flumazenil, NMMP procedure drug sheet',
    value: '0.010 mg/kg IM',
    appliesTo:
      'Reversal of midazolam; the sheet works it for a 181 kg dolphin: 1.8 mg, 18.1 mL of 0.1 mg/mL',
    class: 'expert-reference',
    sources: [
      cite(
        'nmmp-annual-training',
        2025,
        'slide 33, table “Dolphin Procedure Drug Doses”, Reversal',
      ),
    ],
    note: 'Sources differ: Ivančić gave 0.003–0.012 mg/kg IV or IM after CT; Haulena and Schmitt list 0.04 mg/kg.',
    checkedBy: ANNUAL_DECK,
    ...CHECKED,
  },
  'flumazenil-haulena': {
    label: 'Flumazenil, Haulena and Schmitt',
    value: '0.04 mg/kg',
    appliesTo:
      'Reversal of midazolam in cetaceans; the table gives no route, and the chapter text says IV or IM',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'haulena-2018',
        year: 2018,
        grade: null,
        locator: 'p. 572, Table 26.1, midazolam row; route p. 570',
      },
    ],
    note: 'Sources differ: the NMMP drug sheet gives 0.010 mg/kg IM; Ivančić gave 0.003–0.012 mg/kg IV or IM after CT.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: CRC Handbook 3rd ed. page image p. 572 (Table 26.1); text of p. 570',
    checkedOn: '2026-12-23',
  },
  'lidocaine-max': {
    label: 'Lidocaine, total topical maximum',
    value: '4 mg/kg',
    appliesTo:
      'Every way it is given, added together: atomizer, injection for catheter placement, jelly and the bronchial syringes',
    class: 'expert-reference',
    sources: [
      cite('nmmp-workshop-2024', 2024, 'slide “Lidocaine dosage”'),
      cite('nmmp-annual-training', 2025, 'slide 44, checklist box “Max lidocaine: Dose 4mg/kg”'),
    ],
    note: 'The workshop works the example for a 181 kg dolphin: 724 mg, which is 72.4 mL of 1% or 36.2 mL of 2%.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44)',
    checkedOn: '2026-12-23',
  },
  'lidocaine-split': {
    label: 'Lidocaine, how the topical dose is given',
    value:
      'atomizer 10 mL and 5 mL injected for catheter placement, both 1%; jelly; syringes into the bronchi',
    class: 'expert-reference',
    sources: [cite('nmmp-workshop-2024', 2024, 'slide “Calculating the total dose”')],
    note: 'The slide leaves the jelly and intrabronchial volumes blank: they are counted as given. Its 5 mL line reads “Injection for catheter placement”.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44), slide 42',
    checkedOn: '2026-12-23',
  },
  'lidocaine-strength': {
    label: 'Lidocaine in each milliliter',
    value: '1% is 10 mg/mL; 2% is 20 mg/mL',
    class: 'teaching-convention',
    sources: [cite('nmmp-workshop-2024', 2024, 'slide “Lidocaine dosage”')],
    note: 'The definition of percent strength (grams per 100 mL), worked on the workshop slide.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44), slides 41 and 44',
    checkedOn: '2026-12-23',
  },
  'lignocaine-tsang': {
    label: 'Lignocaine, as Tsang gave it',
    value:
      '5 mL of 4% into the blowhole; 2 mL of 4% sprayed twice on the glottis; 2 mL of 2% into the upper trachea, 2 mL of 2% into the tracheal bronchus and 2 mL of 2% into the left and right main bronchi',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'pp. 224–226')],
    ...CHECKED,
    note: 'Tsang does not say whether the last 2 mL was given to each main bronchus or shared between them.',
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227 (pp. 224 and 225 on page images, p. 226 as text)',
    checkedOn: '2026-12-23',
  },

  // ── Sampling ─────────────────────────────────────────────────────────────────────────────────
  'bal-volume-nmmp': {
    label: 'Lavage volume that can be given safely, NMMP workshop',
    value: '2 mL/kg at most',
    class: 'expert-reference',
    sources: [
      cite('nmmp-annual-training', 2025, 'slide 44, checklist box “Max saline: Dose 2 mL/kg”'),
      cite('nmmp-workshop-2024', 2024, 'slide on bronchoalveolar lavage (question and answer)'),
    ],
    note: 'Sources differ: Tsang instilled 2 × 50 mL of warm saline. The annual-training checklist sets “Max saline: Dose 2 mL/kg” on its own line, apart from “Max lidocaine: Dose 4mg/kg”.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: 2024 workshop deck text and annual-training deck text (slides 36, 39-42, 44), slides 40 and 44',
    checkedOn: '2026-12-23',
  },
  'bal-volume-tsang': {
    label: 'Lavage volume, as Tsang gave it',
    value: '2 × 50 mL of warm saline, with gentle suction',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 226')],
    note: 'Done in two dolphins. Sources differ: the NMMP workshop gives 2 mL/kg.',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },

  // ── Time ─────────────────────────────────────────────────────────────────────────────────────
  'procedure-duration': {
    label: 'Bronchoscopy time',
    value: '10–20 min',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 226')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'shallow-water-recovery': {
    label: 'Recovery in shallow water',
    value: 'about 30 min',
    class: 'expert-reference',
    sources: [cite('tsang-2002', 2002, 'p. 226')],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: Tsang 2002 full text (local PDF), page images of pp. 224 and 225, text of pp. 226-227',
    checkedOn: '2026-12-23',
  },
  'breath-window': {
    label: 'How long the glottis stays open in a breath',
    value: 'a fraction of a second; the inhalation takes about 0.3 s',
    class: 'physiology',
    sources: [
      cite('haulena-2018', 2018, 'p. 569 (citing Ridgway 1972; Snyder 1983)'),
      cite('tsang-2002', 2002, 'p. 225; Fig. 1 (descriptive; no measured value)'),
    ],
    note: 'Haulena and Schmitt time the inhalation at 0.3 s, and Venn-Watson the exchange at one-third of a second; Tsang describes the opening without timing it. No source times the open glottis itself. The simulator’s breathing cue holds it open longer so it can be seen, and says so.',
    checkedBy: HANDBOOK,
    ...CHECKED,
  },
  'breath-hold-length': {
    label: 'The breath-hold after each breath',
    value: 'usually 20–30 s',
    appliesTo: 'Bottlenose dolphin: the apneustic plateau held after inspiration',
    class: 'physiology',
    sources: [cite('haulena-2018', 2018, 'p. 575 (citing Ridgway and McCormick 1971)')],
    note: 'The same chapter gives a resting rate of 1–3 breaths a minute (pp. 569, 575).',
    ...CHECKED,
    checkedBy:
      'Claude, second source check: CRC Handbook 3rd ed. text, printed p. 575 (PDF p. 596)',
    checkedOn: '2026-12-23',
  },
  'post-procedure-fever': {
    label: 'Fever after bronchoscopy',
    value: 'a low-grade fever in the first 24 h is normal',
    class: 'expert-reference',
    sources: [
      cite('nmmp-annual-training', 2025, 'slide 52, “Risks associated with Standard bronchoscopy”'),
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: annual-training slide 52 text; same line in the 2024 Module1 deck',
    checkedOn: '2026-12-23',
  },

  // ── This CT ──────────────────────────────────────────────────────────────────────────────────
  'case-animal': {
    label: 'The animal this module’s CT comes from',
    value: 'male bottlenose dolphin, 19 years, 213 kg',
    class: 'physiology',
    sources: [
      {
        sourceId: 'dolphin-001-ct',
        year: 2026,
        grade: null,
        locator: 'DICOM header of the source study: sex M, age 019Y, weight 213.0 kg',
      },
    ],
    ...CHECKED,
    checkedBy:
      'Claude, second source check: DICOM header of one source image (Local-Data/Dolphin_bronch, study of 2025-02-11, 1.25 mm series)',
    checkedOn: '2026-12-23',
  },
})

export type DolphinNumberRowId = (typeof DOLPHIN_NUMBERS.rows)[number]['id']

export const DOLPHIN_NUMBER_IDS: ReadonlySet<string> = new Set(
  DOLPHIN_NUMBERS.rows.map((row) => row.id),
)

export function dolphinNumberErrors(): readonly string[] {
  return teachingNumberErrors(DOLPHIN_NUMBERS, DOLPHIN_SOURCE_IDS)
}

const registerErrors = dolphinNumberErrors()
if (registerErrors.length > 0) {
  throw new Error(`The dolphin numbers register is invalid:\n${registerErrors.join('\n')}`)
}
