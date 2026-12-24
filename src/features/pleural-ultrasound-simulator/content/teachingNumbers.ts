import { defineTeachingNumbers } from '../../learning-module/numbers/teachingNumbers'

/**
 * Every clinical number the simulator teaches, with its source. None is signed yet.
 *
 * Values were read on 2026-12-22, some from full text and some from PubMed abstracts. `checkedBy` says
 * which.
 */
const ABSTRACT = {
  checkedOn: '2026-12-22',
  signedBy: null,
  signedOn: null,
} as const

export const PLEURAL_US_NUMBERS = defineTeachingNumbers('pleural-ultrasound-simulator', {
  'minimum-depth': {
    label:
      'Fluid depth below which a parapneumonic effusion is usually watched rather than sampled',
    value: '10 mm',
    appliesTo: 'Free-flowing parapneumonic effusion',
    class: 'guideline',
    sources: [
      {
        sourceId: 'colice2000',
        year: 2000,
        grade: null,
        locator: 'Risk categories table: category 1, minimal free-flowing effusion under 10 mm',
      },
    ],
    ...ABSTRACT,
    checkedBy:
      'Matches the site’s board chapters on pleural infection and pleural effusion; the abstract (PMID 11035692) names the category but not the depth',
  },
  'working-depth': {
    label: 'Fluid depth a marked site keeps through the whole breath',
    value: '10 mm',
    appliesTo: 'Any tap',
    class: 'teaching-convention',
    sources: [],
    ...ABSTRACT,
    checkedBy: 'Matches the working minimum in the site’s board chapter on pleural effusion',
    note: 'A common working minimum, not a guideline threshold. Depth alone does not make a site safe.',
  },
  'ventilated-depth': {
    label: 'Fluid depth used for safe thoracentesis in ventilated patients',
    value: '15 mm or more, seen across three intercostal spaces',
    appliesTo: 'Mechanically ventilated patients',
    class: 'expert-reference',
    sources: [
      { sourceId: 'lichtenstein1999', year: 1999, grade: null, locator: 'Abstract, Interventions' },
    ],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 10501751)',
  },
  'volume-estimate': {
    label: 'Estimating volume from the pleural separation',
    value: '20 mL for each millimeter',
    appliesTo: 'Supine with the trunk raised 15°, posterior axillary line, end expiration',
    class: 'expert-reference',
    sources: [{ sourceId: 'balik2006', year: 2006, grade: null, locator: 'Abstract, Results' }],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 16432674)',
    note: 'The mean prediction error in the study was about 160 mL.',
  },
  'b-line-count': {
    label: 'B-lines in one intercostal space that make it abnormal',
    value: 'three or more',
    appliesTo: 'Longitudinal view between two ribs',
    class: 'consensus',
    sources: [
      {
        sourceId: 'volpicelli2012',
        year: 2012,
        grade: null,
        locator: 'Interstitial syndrome: definition of a positive region',
      },
    ],
    ...ABSTRACT,
    checkedBy:
      'Full text on the publisher’s page (PMID 22392031), statement on interstitial syndrome',
    note: 'The same statement asks for two or more such chest regions on each side before calling the syndrome diffuse.',
  },
  'lung-point-accuracy': {
    label: 'Accuracy of the lung point for pneumothorax',
    value: 'specificity of 100% and a sensitivity of 66%',
    class: 'expert-reference',
    sources: [
      { sourceId: 'lichtenstein2000', year: 2000, grade: null, locator: 'Abstract, Results' },
    ],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 11126253)',
  },
  'spine-distance': {
    label: 'Distance from the spine beyond which the rib usually shields the intercostal artery',
    value: '6 cm',
    appliesTo: 'Seventh to eleventh intercostal spaces, posterolateral chest wall',
    class: 'expert-reference',
    sources: [
      {
        sourceId: 'helm2013',
        year: 2013,
        grade: null,
        locator: 'Abstract, Results and Conclusions',
      },
    ],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 23079732)',
    note: 'The rib shielded 17% of arteries 3 cm from the spine and 97% at 6 cm. The abstract does not say whether the distance starts at the midline or at the edge of the vertebra. The simulator measures from the midline.',
  },
  'malignant-thickness': {
    label: 'Pleural and diaphragmatic thickening that suggests malignancy',
    value: 'pleura over 1 cm, diaphragm over 7 mm',
    class: 'expert-reference',
    sources: [{ sourceId: 'qureshi2009', year: 2009, grade: null, locator: 'Abstract, Results' }],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 18852159)',
    note: 'The abstract gives 26 of 33 malignant effusions recognized but prints the sensitivity as 73% (26/33 is 79%), so the case quotes the counts.',
  },
  'infection-ph': {
    label: 'Pleural fluid pH at which a parapneumonic effusion is drained',
    value: '7.2 or below',
    class: 'guideline',
    sources: [
      {
        sourceId: 'bts2023',
        year: 2023,
        grade: 'Strong, by consensus',
        locator: 'Pleural infection: which patients can be treated with intercostal drainage',
      },
    ],
    ...ABSTRACT,
    checkedBy: 'Full text',
  },
  'infection-ldh': {
    label: 'Intermediate pleural fluid results at which a drain is considered',
    value: 'a pH between 7.2 and 7.4 with an LDH above 900 IU/L',
    appliesTo:
      'Parapneumonic effusion, more so with continuing fever, a large volume, glucose of 4.0 mmol/L (72 mg/dL) or below, pleural enhancement on CT or septa on ultrasound',
    class: 'guideline',
    sources: [
      {
        sourceId: 'bts2023',
        year: 2023,
        grade: 'Strong, by consensus',
        locator: 'Pleural infection: which patients can be treated with intercostal drainage',
      },
    ],
    ...ABSTRACT,
    checkedBy: 'Full text',
  },
  'drain-limit': {
    label: 'Most fluid to remove in one aspiration',
    value: 'no more than 1.5 L',
    appliesTo: 'Therapeutic aspiration. Stop sooner for chest symptoms',
    class: 'consensus',
    sources: [
      {
        sourceId: 'bts2023procedures',
        year: 2023,
        grade: null,
        locator:
          'Pleural aspiration: re-expansion pulmonary oedema, and the clinical practice points',
      },
    ],
    ...ABSTRACT,
    checkedBy: 'Full text',
  },
  'cytology-yield': {
    label: 'Sensitivity of pleural fluid cytology for malignancy',
    value: 'about 60%',
    appliesTo: 'All tumor types together; lower in mesothelioma',
    class: 'consensus',
    sources: [
      {
        sourceId: 'bts2023procedures',
        year: 2023,
        grade: null,
        locator: 'Pleural aspiration: diagnostic samples',
      },
    ],
    ...ABSTRACT,
    checkedBy: 'Full text',
  },
  'transudate-echoes': {
    label: 'Transudates that show echoes without septa on ultrasound',
    value: 'about half',
    class: 'expert-reference',
    sources: [{ sourceId: 'chen2008', year: 2008, grade: null, locator: 'Abstract, Results' }],
    ...ABSTRACT,
    checkedBy: 'PubMed abstract (PMID 17996356)',
    note: '70 of 127 transudates (55%). None was septated or evenly echogenic.',
  },
})

export const num = PLEURAL_US_NUMBERS.value
