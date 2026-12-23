export interface ChartItem {
  id: string
  label: string
  value: string
  /** True when it has to be dealt with before the first cut. */
  stop: boolean
  why: string
}

export const chartItems: ChartItem[] = [
  {
    id: 'platelets',
    label: 'Platelets',
    value: '42 × 10⁹/L',
    stop: true,
    why: 'Below 50. The odds of later bleeding were five times as high below this count. Transfuse, then check again.',
  },
  {
    id: 'inr',
    label: 'INR',
    value: '1.3',
    stop: false,
    why: 'Up to 1.5 is accepted. No plasma needed.',
  },
  {
    id: 'enoxaparin',
    label: 'Enoxaparin 1 mg/kg',
    value: 'Last dose 5 h ago',
    stop: true,
    why: 'Wait 12 hours after a treatment dose. For a heparin infusion stop 4 hours before and check that the aPTT is below 50 s. For apixaban or rivaroxaban wait 48 hours, longer with poor kidney function.',
  },
  {
    id: 'gas',
    label: 'PaO₂/FiO₂ and PEEP',
    value: '215 on PEEP 8',
    stop: false,
    why: 'Enough reserve. Below 100 with PEEP above 10 the French guideline advises against going ahead.',
  },
  {
    id: 'icp',
    label: 'Intracranial pressure',
    value: '22 mmHg',
    stop: true,
    why: 'Above 15 the French guideline advises against going ahead. The bronchoscope raises CO₂, and CO₂ raises the intracranial pressure further.',
  },
  {
    id: 'pressor',
    label: 'Norepinephrine',
    value: '0.05 µg/kg/min, falling',
    stop: false,
    why: 'Low and falling. Sedation and relaxant will lower the blood pressure a little, so keep the infusion connected.',
  },
  {
    id: 'skin',
    label: 'Front of the neck',
    value: 'Red, warm, indurated',
    stop: true,
    why: 'Infection at the site is a reason not to cut there. Treat it first.',
  },
  {
    id: 'spine',
    label: 'Cervical spine',
    value: 'CT clear, collar off',
    stop: false,
    why: 'You can extend the neck. With an unstable spine keep it neutral and expect a harder procedure.',
  },
  {
    id: 'scope',
    label: 'Tube and bronchoscope',
    value: '6.5 mm tube, 5.9 mm scope',
    stop: true,
    why: 'The scope would fill about 80% of the lumen and almost no breath would pass. Use a slim bronchoscope, or change to a tube of 8.0 mm.',
  },
  {
    id: 'feed',
    label: 'Tube feeding',
    value: 'Running at 60 mL/h',
    stop: true,
    why: 'Stop it and empty the stomach before sedation. The cuff leaves the trachea during the pull-back, and nothing then protects the lungs.',
  },
  {
    id: 'consent',
    label: 'Consent',
    value: 'Discussed with spouse, signed',
    stop: false,
    why: 'Done. It should cover the tube, the likely course and what happens if the patient does not improve.',
  },
  {
    id: 'ultrasound',
    label: 'Neck ultrasound',
    value: 'Rings seen, no vessel in the path',
    stop: false,
    why: 'Mark the level on the skin while the neck is already extended: the marks move when the neck does.',
  },
]

export interface Role {
  id: string
  name: string
  short: string
  /** Place in the plan view, 0-100. */
  x: number
  y: number
  task: string
}

export const roles: Role[] = [
  {
    id: 'airway',
    name: 'Airway operator and bronchoscopist',
    short: 'Airway',
    x: 50,
    y: 9,
    task: 'At the head. Holds the endotracheal tube from pull-back to the end, drives the bronchoscope and calls every position aloud: “12 o’clock, between two and three.” In many units these are two people.',
  },
  {
    id: 'operator',
    name: 'Operator',
    short: 'Operator',
    x: 21,
    y: 36,
    task: 'On the patient’s right if right-handed. Makes the puncture and keeps a hand on the wire.',
  },
  {
    id: 'assistant',
    name: 'Assistant',
    short: 'Assistant',
    x: 79,
    y: 36,
    task: 'Opposite the operator. Hands over each device in order and pins the wire at the skin during exchanges.',
  },
  {
    id: 'therapist',
    name: 'Ventilator',
    short: 'Ventilator',
    x: 82,
    y: 12,
    task: 'FiO₂ 1.0, a mandatory mode, a higher pressure limit while the scope is in the tube. Watches exhaled volume and CO₂ and says so when either falls.',
  },
  {
    id: 'nurse',
    name: 'Drugs and monitor',
    short: 'Drugs',
    x: 20,
    y: 72,
    task: 'Gives sedation, analgesia and relaxant. Watches pressure and rhythm, and keeps a running call of the saturation.',
  },
  {
    id: 'rescue',
    name: 'Rescue table',
    short: 'Rescue',
    x: 80,
    y: 72,
    task: 'Laryngoscope, spare endotracheal tube, supraglottic airway, a tracheostomy tube one size smaller, scalpel and suture. Open before you start.',
  },
]
