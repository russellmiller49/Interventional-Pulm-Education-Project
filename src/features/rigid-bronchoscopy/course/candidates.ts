export type PlanId = 'mouth' | 'stoma' | 'flexible' | 'no'

export const plans: { id: PlanId; label: string; detail: string }[] = [
  { id: 'mouth', label: 'Rigid, through the mouth', detail: 'General anesthesia, rigid team' },
  { id: 'stoma', label: 'Rigid, through the stoma', detail: 'Barrel straight into the trachea' },
  {
    id: 'flexible',
    label: 'Flexible',
    detail: 'Through a tracheal tube or laryngeal mask if needed',
  },
  { id: 'no', label: 'No bronchoscopic treatment', detail: 'Treat or watch by another route' },
]

export interface Candidate {
  id: string
  title: string
  story: string
  chart: [string, string][]
  plan: PlanId
  why: string
}

export const candidates: Candidate[] = [
  {
    id: 'left-main',
    title: '64-year-old with a tumor in the left main bronchus',
    story:
      'Squamous cell carcinoma growing on a stalk. Breathless on one flight of stairs for two weeks. The left lung has just collapsed.',
    chart: [
      ['Residual lumen', '10%'],
      ['Beyond the tumor', 'Open bronchi, perfused lung'],
      ['Neck and mouth', 'Full movement, 5 cm opening'],
      ['Oxygen', '94% on 2 L/min'],
    ],
    plan: 'mouth',
    why: 'There is a symptom, open airway beyond the tumor, a lesion the barrel can reach, and time to benefit. A tumor on a stalk is also the best kind to core.',
  },
  {
    id: 'incidental',
    title: '71-year-old with a narrowing found on CT',
    story:
      'Nodes press on the bronchus intermedius from outside. The patient walks 3 km a day. Chemoradiation starts on Monday.',
    chart: [
      ['Residual lumen', '60%'],
      ['Type', 'Extrinsic compression only'],
      ['Symptoms', 'None'],
      ['Oxygen', '97% on room air'],
    ],
    plan: 'no',
    why: 'A moderate narrowing without symptoms carries mostly risk. And there is nothing inside the airway to core: pure compression responds to a stent or to treatment of the nodes.',
  },
  {
    id: 'neck',
    title: '58-year-old with rheumatoid arthritis and a tracheal tumor',
    story:
      'Comfortable at rest, short of breath on hills. Flexion and extension films show movement between C1 and C2.',
    chart: [
      ['Residual lumen', '45% of the mid-trachea'],
      ['Neck', 'Unstable C1–C2'],
      ['Mouth opening', '4 cm'],
      ['Oxygen', '96% on room air'],
    ],
    plan: 'flexible',
    why: 'Extending this neck puts the spinal cord at risk. Work with the flexible scope through a tracheal tube or laryngeal mask, and ask surgery and radiation oncology early.',
  },
  {
    id: 'stoma',
    title: '49-year-old with a tracheostomy and granulation above the carina',
    story:
      'Neck fused after a fracture. A tracheostomy has been in place for a year. Tissue at the tube tip now blocks most of the lower trachea.',
    chart: [
      ['Residual lumen', '25%'],
      ['Neck', 'Fused, no extension'],
      ['Stoma', 'Mature, one year old'],
      ['Oxygen', '92% on 35% by collar'],
    ],
    plan: 'stoma',
    why: 'The fused neck closes the way through the mouth, not the way through the stoma. The barrel enters below the problem and needs no extension.',
  },
  {
    id: 'ventilated',
    title: '60-year-old on a ventilator with a tumor at the right main bronchus',
    story:
      'Admitted with respiratory failure. Has failed two spontaneous breathing trials. The family has been told that nothing more can be done.',
    chart: [
      ['Residual lumen', '5%'],
      ['Beyond the tumor', 'Open on thin-cut CT'],
      ['Settings', 'FiO₂ 0.5, PEEP 5 cmH₂O'],
      ['Performance before', 'Working until last month'],
    ],
    plan: 'mouth',
    why: 'Respiratory failure from a blocked central airway is a reason to act. In one series, 10 of 19 ventilated patients came off the ventilator straight after a rigid procedure. The barrel does not seal, so agree on oxygenation first.',
  },
  {
    id: 'distal',
    title: '35-year-old with a tooth crown in the left lower lobe',
    story:
      'Aspirated during dental work yesterday. It sits in a basal segment. Coughing, otherwise well.',
    chart: [
      ['Site', 'Left lower lobe, basal segment'],
      ['Breathing', 'Comfortable'],
      ['Neck and mouth', 'Normal'],
      ['Oxygen', '98% on room air'],
    ],
    plan: 'flexible',
    why: 'It is small, stable and beyond the reach of the barrel. Flexible bronchoscopy succeeds in 60–90% of adults. Have the rigid set in the building in case it moves up.',
  },
]
