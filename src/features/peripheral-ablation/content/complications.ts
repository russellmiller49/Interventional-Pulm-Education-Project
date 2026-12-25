import type { DecisionOption } from '@/features/procedure-course/course'

import type { SiteId } from '../engine/block'
import type { Shot } from '../engine/solver'
import type { AblationPose } from '../scene/pose'
import type { ScanOptions } from '../scene/look'

export interface Complication {
  id: 'bleed' | 'air' | 'late' | 'leak' | 'fever'
  tab: string
  when: string
  scene: string
  facts: { label: string; value: string; tone?: 'plain' | 'good' | 'thin' | 'bad' }[]
  site: SiteId
  shots: Shot[]
  pose: Partial<AblationPose>
  plane?: 'coronal' | 'sagittal'
  /** Seen on a scan days or weeks later. */
  scan?: ScanOptions
  first: string[]
  why: string
  prompt: string
  options: DecisionOption[]
  answer: number
}

const heat: Shot = { energy: 'mwa', dose: 0.5 }

export const complications: Complication[] = [
  {
    id: 'bleed',
    tab: 'Blood during the case',
    when: 'While tunneling',
    scene:
      'The needle has crossed the airway wall. Blood fills the segment and the alveoli around the tumor.',
    facts: [
      { label: 'SpO₂', value: '91%, falling', tone: 'thin' },
      { label: 'Airway pressure', value: '28 cm H₂O', tone: 'thin' },
      { label: 'View', value: 'Red out', tone: 'bad' },
    ],
    site: 'vessel',
    shots: [],
    pose: { catheter: 1, needle: 1, blood: 1 },
    first: [
      'Keep the catheter wedged in the bleeding segment. Do not pull it out to look.',
      'Suction beside it through the tube. Cold saline through the catheter once the needle is out. Balloon or blocker if it does not stop.',
      'Turn the bleeding side down and protect the other lung. FiO₂ 1.0.',
      'No energy into a field you cannot see. Stop and rebook.',
    ],
    why: 'Blood in the alveoli looks like ground glass. After it, no scan can prove the tip or the margin today. The authors of an early microwave trial advise stopping or changing the plan when navigation is long, when bleeding needs treatment, or when blood hides the tumor.',
    prompt:
      'The segment is full of blood and the needle is still in place. What do you do with the catheter?',
    options: [
      {
        text: 'Withdraw it to the trachea for a wider view',
        why: 'You give up the only tamponade you have, and blood can reach the good lung.',
      },
      {
        text: 'Hold it wedged, and suction and instill cold saline',
        why: 'The wedged catheter contains the bleeding in one segment while you call for a blocker and turn the bleeding side down.',
      },
      {
        text: 'Pass the antenna again and coagulate along the whole track',
        why: 'The tip cannot be seen, so neither can the vessel you may be heating.',
      },
      {
        text: 'Exchange it for a biopsy forceps to clear the clot',
        why: 'Clot is helping. Pulling it off restarts the bleeding.',
      },
    ],
    answer: 1,
  },
  {
    id: 'air',
    tab: 'Air on the last spin',
    when: 'Before extubation',
    scene: 'The check spin shows a full margin, and a rim of air outside the lung.',
    facts: [
      { label: 'SpO₂', value: '97%', tone: 'good' },
      { label: 'Blood pressure', value: '118/70', tone: 'good' },
      { label: 'Air at the lateral edge', value: '7 mm', tone: 'thin' },
    ],
    site: 'clear',
    shots: [heat],
    pose: { catheter: 1, time: 1, air: 7 },
    first: [
      'Tell the anesthesiologist: a leak under positive pressure can grow into tension.',
      'Lower the pressures and PEEP. Look again with a spin or ultrasound before extubation.',
      'Drain if it is large or growing, if the patient is unstable, or if ventilation must go on.',
      'If small and stable, watch and repeat the film.',
    ],
    why: 'Drained pneumothorax followed 0 to 6.7% of bronchoscopic ablations. Percutaneous series drained 11 to 12%.',
    prompt: 'Air of 7 mm, stable patient, about to be extubated. What next?',
    options: [
      {
        text: 'Chest tube now, before positive pressure ends',
        why: 'A small, stable collection often needs no drain, and positive pressure is about to end.',
      },
      {
        text: 'Raise PEEP to push the lung back against the chest wall',
        why: 'Higher airway pressure drives more air through the leak.',
      },
      {
        text: 'Repeat the ablation to seal the leak with heat',
        why: 'More dead tissue at the pleura makes a lasting fistula more likely.',
      },
      {
        text: 'Lower the pressures, image again and keep a drain ready',
        why: 'Size, growth and symptoms decide. Say aloud what would make you drain, and keep the kit in the room.',
      },
    ],
    answer: 3,
  },
  {
    id: 'late',
    tab: 'Blood on day 9',
    when: 'Day 9, emergency department',
    scene: 'CT: a new cavity in the treated area, against the segmental artery.',
    facts: [
      { label: 'Coughed up', value: '30 mL of blood', tone: 'bad' },
      { label: 'Temperature', value: '38.4 °C', tone: 'thin' },
      { label: 'Hemoglobin', value: '12.1 g/dL' },
    ],
    site: 'vessel',
    shots: [],
    pose: {},
    scan: { grain: 0.25, healing: { scar: [13, 30, 6, 7.5], band: 0, bulge: 0 } },
    first: [
      'Admit to a monitored bed. Large-bore access, crossmatch, airway plan.',
      'CT angiography the same day, timed for the pulmonary and the bronchial arteries. A pulmonary artery branch in the cavity wall is not treated by bronchial embolization.',
      'Call interventional radiology and thoracic surgery now, while the bleeding is small.',
      'Treat infection. Stop anticoagulants and antiplatelets if you can.',
    ],
    why: 'In the largest bronchoscopic radiofrequency trial, one patient bled from day 8 with fever and new cavities beside a vessel, then died of massive hemoptysis. In an early microwave trial one patient came with mild hemoptysis on day 14. CT showed a cavity and no pseudoaneurysm, and the patient went home. They collapsed and died the next day, with blood in the pharynx. No autopsy was done. A clean CT does not make this safe.',
    prompt:
      'Thirty milliliters of blood, fever and this CT, 9 days after radiofrequency ablation. What next?',
    options: [
      {
        text: 'Admit, CT angiography today, embolization team called',
        why: 'A small bleed from an infected cavity on an artery is the warning. The next one can fill the airway.',
      },
      {
        text: 'Oral antibiotics, and repeat the CT in 4 weeks',
        why: 'Quiet cavities may be watched. This one bleeds, is infected and touches an artery.',
      },
      {
        text: 'Flexible bronchoscopy in clinic this week to find the source',
        why: 'It delays control of an arterial source and can dislodge clot without the means to stop what follows.',
      },
      {
        text: 'Reassure, since cavities are common after heat',
        why: 'Cavities are common. Fever with bleeding beside an artery is not part of the usual course.',
      },
    ],
    answer: 0,
  },
  {
    id: 'leak',
    tab: 'A leak that stays',
    when: 'Day 12',
    scene: 'The cavity has opened toward the pleura. Air leaks through the drain with each breath.',
    facts: [
      { label: 'Air leak', value: 'Continuous, 6 days', tone: 'bad' },
      { label: 'Drain', value: '24 F, on suction' },
      { label: 'Temperature', value: '37.9 °C', tone: 'thin' },
    ],
    site: 'clear',
    shots: [],
    pose: { air: 8 },
    scan: { grain: 0.25, healing: { scar: [14, 30, 5, 8.5], band: 0, bulge: 0 } },
    first: [
      'Drain well, treat infection, stop suction if the lung stays up without it.',
      'Balloon occlusion to find the airway that feeds the leak, then valves in that segment.',
      'Early surgical opinion.',
      'If you see the breach while you withdraw the applicator, fibrin glue has been used in the track.',
    ],
    why: 'Bronchopleural fistula followed 1.9% of 209 microwave sessions. Stay rose from 1.6 to 12 days. The pleura lay a median of 12.7 mm from the target, so distance did not prevent it. Valves, used outside their labeling, closed the leak in two patients and came out at 6 and 8 weeks.',
    prompt: 'Balloon occlusion of the posterior segment stops the leak. What do you offer first?',
    options: [
      {
        text: 'A second drain and higher suction',
        why: 'More suction keeps a fistula open once the space is drained.',
      },
      {
        text: 'Another ablation along the track to scar it closed',
        why: 'The hole comes from dead tissue. More heat adds to it.',
      },
      {
        text: 'One-way valves in the posterior segment',
        why: 'You have found the feeding airway. Valves let it rest and can come out in 6 to 8 weeks.',
      },
      {
        text: 'Talc through the drain at the bedside',
        why: 'Talc needs lung against chest wall. With a continuous leak it stays apart, and the cavity may be infected.',
      },
    ],
    answer: 2,
  },
  {
    id: 'fever',
    tab: 'Fever on day 3',
    when: 'Day 3, emergency department',
    scene:
      'CT: the expected dense zone with a rim of ground glass. No cavity, no consolidation beyond it.',
    facts: [
      { label: 'Temperature', value: '38.1 °C', tone: 'thin' },
      { label: 'Feels', value: 'Tired, aching' },
      { label: 'White cells', value: '10.8 × 10⁹/L' },
    ],
    site: 'clear',
    shots: [],
    pose: {},
    scan: { grain: 0.25, healing: { scar: [13.5, 5, 6, 0], band: 0, bulge: 0 } },
    first: [
      'Ask about cough, sputum, blood and breathlessness. Examine, and image if any is present.',
      'Rule out infection before you name it post-ablation syndrome.',
      'Then fluids, antipyretic, and a call in 48 hours. It usually settles in days. Fever that lasts or rises needs another scan.',
      'Fever after the first week, or with a cavity, is infection until shown otherwise.',
    ],
    why: 'Post-ablation syndrome was reported in 2 to 7% of patients, and in 3 of 10 in one small trial. Infection was found in 11% after bronchoscopic radiofrequency. The patient who later died there had fever at 24 hours that antibiotics did not settle, so an early start does not make a fever harmless.',
    prompt:
      'Low fever and aches on day 3, no cough, this CT, cultures negative at 24 hours. What fits best?',
    options: [
      {
        text: 'Lung abscess: drain it',
        why: 'There is no cavity and no fluid level, and it is early.',
      },
      {
        text: 'Post-ablation syndrome: supportive care and a call in 48 hours',
        why: 'Early, mild, with a clean scan and negative cultures. The call catches the patient who does not follow this course.',
      },
      {
        text: 'Treatment failure: plan a second ablation',
        why: 'Fever says nothing about the margin. The dense zone is what heat leaves behind.',
      },
      {
        text: 'Radiation-type pneumonitis: start steroids for 6 weeks',
        why: 'Pneumonitis has not been described at day 3 of a small zone, and steroids could mask infection.',
      },
    ],
    answer: 1,
  },
]
