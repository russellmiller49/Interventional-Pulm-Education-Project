export interface Candidate {
  id: string
  title: string
  story: string
  /** Thoracoscopy is the best next step. */
  yes: boolean
  why: string
}

export const candidates: Candidate[] = [
  {
    id: 'exudate',
    title: 'Exudate, two negative cytologies',
    story: 'Age 71, shipyard work, large right effusion. CT shows fluid and no pleural lesion.',
    yes: true,
    why: 'No target for a needle, and asbestos exposure. Thoracoscopy samples pleura under vision and can treat the effusion in the same sitting.',
  },
  {
    id: 'failure',
    title: 'Bilateral effusions, swollen ankles',
    story: 'Age 78, ejection fraction 25%. The fluid is a transudate.',
    yes: false,
    why: 'The heart explains this fluid. Treat the failure, and look further only if the fluid does not follow.',
  },
  {
    id: 'mass',
    title: 'A 3 cm pleural mass on the lateral wall',
    story: 'Age 66, small effusion, mass against the 7th rib and easy to reach.',
    yes: false,
    why: 'There is a target and almost no space. An image-guided needle gives a similar yield with less to go through.',
  },
  {
    id: 'infection',
    title: 'Fever and septated pus',
    story: 'Age 49, day 1. No chest tube and no antibiotics yet.',
    yes: false,
    why: 'Antibiotics and a tube come first, then intrapleural tPA with DNase. Thoracoscopy is not first treatment for pleural infection.',
  },
  {
    id: 'lymphocytes',
    title: 'Lymphocytic exudate, no organism found',
    story: 'Age 34, moved from a high-incidence country. Fever for 5 weeks, ADA borderline.',
    yes: true,
    why: 'Tissue gives histology, culture and drug sensitivities when the fluid has not.',
  },
  {
    id: 'hypoxic',
    title: 'Known cancer, SpO₂ 86% on 6 L',
    story: 'Age 63, PaCO₂ 58 mmHg and rising, large effusion.',
    yes: false,
    why: 'Uncorrected respiratory failure rules it out today. Drain the fluid, then judge again.',
  },
]
