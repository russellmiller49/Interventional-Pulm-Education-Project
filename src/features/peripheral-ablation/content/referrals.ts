import type { SiteId } from '../engine/block'

export type Path = 'other' | 'ablate' | 'wait'

export const paths: { id: Path; label: string }[] = [
  { id: 'other', label: 'Surgery or radiation first' },
  { id: 'ablate', label: 'Ablation, in a trial or registry' },
  { id: 'wait', label: 'Not yet: something is missing' },
]

export interface Referral {
  id: string
  tab: string
  title: string
  facts: [string, string][]
  site: SiteId
  radius: number
  subsolid?: boolean
  path: Path
  /** Said when the learner has chosen this path, or the reason another path is better. */
  why: string
}

export const referrals: Referral[] = [
  {
    id: 'fit',
    tab: '1',
    title: 'A 61-year-old who runs a farm',
    facts: [
      ['Tumor', '16 mm solid adenocarcinoma, N0 on EBUS'],
      ['Lung function', 'FEV₁ 88%, DLCO 82%'],
      ['Wish', '“The one without a cut”'],
    ],
    site: 'vessel',
    radius: 8,
    path: 'other',
    why: 'Fit for resection, with one tumor and nothing that argues for sparing lung. Surgery comes first, or an ablate-and-resect trial. A preference for no incision is a reason to explain, not to ablate.',
  },
  {
    id: 'copd',
    tab: '2',
    title: 'A 78-year-old with severe COPD',
    facts: [
      ['Tumor', '14 mm adenocarcinoma, N0 on EBUS and PET'],
      ['Lung function', 'FEV₁ 38%, oxygen at night'],
      ['Before', 'No chest radiation, no interstitial disease'],
    ],
    site: 'clear',
    radius: 7,
    path: 'other',
    why: 'Not fit for surgery, but nothing stands against stereotactic radiation: 97.6% control at 3 years, no anesthesia, no puncture. Ablation would need a reason to come first.',
  },
  {
    id: 'field',
    tab: '3',
    title: 'A 70-year-old, 2 years after radiation',
    facts: [
      ['Tumor', '13 mm, biopsy shows squamous recurrence at the edge of the old field'],
      ['Lung function', 'FEV₁ 58%, earlier lobectomy on the other side'],
      ['Staging', 'No other disease on PET, nodes negative'],
    ],
    site: 'clear',
    radius: 6.5,
    path: 'ablate',
    why: 'Repeat radiation and surgery both carry a price here. Radiologists accept thermal ablation for recurrent lung cancer. Some protocols exclude radiated lung, so read the entry criteria and consent for the unknown.',
  },
  {
    id: 'mets',
    tab: '4',
    title: 'A 58-year-old with colorectal metastases',
    facts: [
      ['Tumors', 'Two, 9 and 11 mm, both proven, no other sites for 14 months'],
      ['Before', 'Three wedge resections'],
      ['Wish', 'To lose no more lung'],
    ],
    site: 'clear',
    radius: 5.5,
    path: 'ablate',
    why: 'Few, small, slow tumors in a patient who may need treatment again. This is where sparing lung counts. The tumor board should still compare radiation and the percutaneous route.',
  },
  {
    id: 'large',
    tab: '5',
    title: 'A 74-year-old with a 34 mm tumor',
    facts: [
      ['Tumor', '34 mm squamous carcinoma, N0'],
      ['Lung function', 'FEV₁ 49%'],
      ['Asked for', '“Microwave, two or three overlaps”'],
    ],
    site: 'vessel',
    radius: 15.5,
    path: 'other',
    why: 'A 5 mm margin would need a zone 44 mm wide. Above 3 cm ablation is not offered outside a trial. Radiation can cover this size.',
  },
  {
    id: 'tissue',
    tab: '6',
    title: 'A 69-year-old with a nodule and a node',
    facts: [
      ['Nodule', '12 mm, part-solid, no biopsy'],
      ['PET', 'Faint uptake in the nodule, SUV 4.1 at station 4R'],
      ['Lung function', 'FEV₁ 41%'],
    ],
    site: 'clear',
    radius: 6,
    subsolid: true,
    path: 'wait',
    why: 'No tissue and an unsampled node. If 4R holds cancer, local treatment of the nodule is the answer to a different question. EBUS and biopsy first; both can be done in the same session as a later ablation.',
  },
]
