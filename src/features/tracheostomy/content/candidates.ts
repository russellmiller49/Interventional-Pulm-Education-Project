export type PlanId = 'wait' | 'percutaneous' | 'surgical' | 'not-yet'

export const plans: { id: PlanId; label: string; detail: string }[] = [
  { id: 'wait', label: 'Wait', detail: 'May well come off the ventilator without one' },
  { id: 'percutaneous', label: 'Percutaneous', detail: 'At the bedside, with a bronchoscope' },
  { id: 'surgical', label: 'Surgical', detail: 'Open, by a surgical team' },
  { id: 'not-yet', label: 'Fix something first', detail: 'Needs one, but not in this condition' },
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
    id: 'pneumonia-day-4',
    title: '61 years, pneumonia, day 4',
    story:
      'Oxygen needs have halved since admission. The patient follows commands and tolerated 20 minutes of pressure support this morning. The family has read that early tracheostomy helps.',
    chart: [
      ['FiO₂ / PEEP', '0.35 / 6'],
      ['PaO₂/FiO₂', '245'],
      ['Secretions', 'Moderate, strong cough'],
      ['Neck', 'Normal'],
    ],
    plan: 'wait',
    why: 'This patient is getting better and may be extubated within days. Clinicians predict long ventilation badly: in TracMan more than half of the patients assigned to wait never needed a tracheostomy.',
  },
  {
    id: 'neuromuscular',
    title: '46 years, Guillain-Barré syndrome, day 9',
    story:
      'No movement in the arms or legs, weak neck flexion, vital capacity 6 mL/kg and not yet improving. Awake and uncomfortable with the oral tube.',
    chart: [
      ['FiO₂ / PEEP', '0.30 / 5'],
      ['Platelets / INR', '236 / 1.1'],
      ['Neck', 'Rings easy to feel, extends well'],
      ['Ultrasound', 'No vessel in the path'],
    ],
    plan: 'percutaneous',
    why: 'Weeks of ventilation lie ahead, the lungs are good and the neck is ideal. Bedside percutaneous tracheostomy avoids a transfer and has fewer wound infections.',
  },
  {
    id: 'goiter',
    title: '70 years, COPD, two failed extubations, day 12',
    story:
      'A large multinodular goiter covers the front of the neck and pushes the trachea to the left. Radiation to the neck 8 years ago.',
    chart: [
      ['FiO₂ / PEEP', '0.40 / 5'],
      ['Platelets / INR', '188 / 1.0'],
      ['Neck', 'Rings not palpable, stiff skin'],
      ['Ultrasound', 'Vascular nodule over rings 1 to 4'],
    ],
    plan: 'surgical',
    why: 'The tracheostomy is indicated, but a blind needle would cross vascular thyroid to reach a displaced trachea through irradiated tissue. A surgeon can divide the gland and see the wall.',
  },
  {
    id: 'ards',
    title: '38 years, influenza ARDS, day 10',
    story:
      'Prone sessions stopped yesterday. Saturation drops to 82% when the circuit is opened for suction and takes ten minutes to recover.',
    chart: [
      ['FiO₂ / PEEP', '0.75 / 14'],
      ['PaO₂/FiO₂', '92'],
      ['Norepinephrine', '0.22 µg/kg/min, rising'],
      ['Neck', 'Normal'],
    ],
    plan: 'not-yet',
    why: 'The procedure needs a bronchoscope in the tube, a deflated cuff and minutes of leak. With PaO₂/FiO₂ below 100 on PEEP above 10 and rising vasopressor doses, that loss of pressure is dangerous. Plan it again when both have improved.',
  },
  {
    id: 'stridor',
    title: '66 years, laryngeal cancer, stridor at rest',
    story:
      'Sitting forward, using accessory muscles, speaking in single words. Not intubated. Flexible laryngoscopy shows a tumor that leaves a 3 mm slit.',
    chart: [
      ['SpO₂', '93% on 10 L'],
      ['Mental state', 'Alert, frightened'],
      ['Voice', 'Hoarse, inspiratory stridor'],
      ['Neck', 'Mobile, cricoid palpable'],
    ],
    plan: 'surgical',
    why: 'This is an awake surgical tracheostomy under local anesthesia, sitting up. The percutaneous technique assumes a tube already in the trachea. If the airway closes before the surgeon is ready, go through the cricothyroid membrane with a scalpel.',
  },
]
