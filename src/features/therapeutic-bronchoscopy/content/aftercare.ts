import type { DecisionOption } from '@/features/procedure-course/course'

import type { Vitals } from '../monitor/vitals'

export type EventId = 'gas' | 'tension' | 'clot' | 'trap'

export interface CrisisEvent {
  id: EventId
  tab: string
  story: string
  before: Vitals
  after: Vitals
  recovered: Vitals
  /** Name of the pressure reading, and whether carbon dioxide can be read. */
  pressure?: string
  capnography?: boolean
  causes: DecisionOption[]
  cause: number
  moves: DecisionOption[]
  move: number
  /** What the picture shows once the cause is named. */
  seen: string
  next: string
}

const calm: Vitals = { hr: 82, sys: 126, dia: 72, spo2: 98, co2: 37, pressure: 21 }

export const events: CrisisEvent[] = [
  {
    id: 'gas',
    tab: 'Patient 1',
    story:
      'Argon plasma for an oozing tumor in the left main bronchus. The patient is asleep and ventilated.',
    before: calm,
    after: { hr: 43, sys: 58, dia: 34, spo2: 87, co2: 13, pressure: 21 },
    recovered: { hr: 96, sys: 112, dia: 64, spo2: 97, co2: 33, pressure: 21 },
    causes: [
      {
        text: 'Tension pneumothorax on the treated side',
        why: 'Pressure in the airway would climb as the lung is squeezed. Here it has not moved.',
      },
      {
        text: 'Gas embolism from the argon',
        why: 'Carbon dioxide and blood pressure fall within a breath or two while airway pressure stays the same. Gas has reached the left heart and the coronary arteries, and the heart is failing.',
      },
      {
        text: 'Vagal reflex from touching the carina',
        why: 'It slows the heart and lowers the pressure. It does not take end-tidal carbon dioxide from 37 to 13.',
      },
    ],
    cause: 1,
    moves: [
      {
        text: 'Give atropine and finish the bleeding spot',
        why: 'Every second of argon sends more gas into the vein. The slow pulse is the result, not the cause.',
      },
      {
        text: 'Wake the patient to test the arms and legs',
        why: 'A deficit matters later, for hyperbaric oxygen. First the circulation has to come back.',
      },
      {
        text: 'Argon and current off, probe out, 100% oxygen, call for help',
        why: 'No more gas goes in, and oxygen helps the bubbles shrink. Then support the circulation and look at the heart with ultrasound.',
      },
    ],
    move: 2,
    seen: 'Bubbles pass from the bronchial wall into a pulmonary vein, through the left heart and up toward the brain.',
    next: 'Look at the heart with ultrasound. If the patient wakes with a deficit or a seizure, arrange hyperbaric oxygen.',
  },
  {
    id: 'tension',
    tab: 'Patient 2',
    story:
      'You have just dilated a tight scar in the left main bronchus. The patient is asleep and ventilated.',
    before: calm,
    after: { hr: 134, sys: 66, dia: 42, spo2: 83, co2: 24, pressure: 45 },
    recovered: { hr: 98, sys: 116, dia: 66, spo2: 97, co2: 38, pressure: 22 },
    causes: [
      {
        text: 'Tension pneumothorax',
        why: 'Airway pressure doubles while blood pressure falls. Air in the pleural space squeezes the lung and the veins that fill the heart.',
      },
      {
        text: 'Bronchospasm from the balloon',
        why: 'Airway pressure rises, but the blood pressure usually holds, and the carbon dioxide trace slopes instead of shrinking.',
      },
      {
        text: 'Gas embolism',
        why: 'No gas was blown into the tissue, and an embolism leaves airway pressure where it was.',
      },
    ],
    cause: 0,
    moves: [
      {
        text: 'Get a portable chest radiograph, then decide',
        why: 'The heart cannot fill now. In a patient with shock, treat first and take the picture afterward.',
      },
      {
        text: 'Decompress the left chest now, then place a tube',
        why: 'Letting the air out brings the veins and the heart back within seconds. The tube keeps it from coming back.',
      },
      {
        text: 'Give fluid and a vasopressor, and raise the ventilator pressure',
        why: 'More pressure pushes more air through the tear. Drugs cannot fill a heart that is squeezed shut.',
      },
    ],
    move: 1,
    seen: 'The left lung has collapsed. Air under pressure pushes the heart and trachea to the right.',
    next: 'Look at the bronchus for the tear. Then take a chest radiograph and keep airway pressure low.',
  },
  {
    id: 'clot',
    tab: 'Patient 3',
    story:
      'You have cored a tumor from the left main bronchus. It bled briskly and is now dry. The barrel is still in the left side.',
    before: { ...calm, hr: 88 },
    after: { hr: 108, sys: 144, dia: 86, spo2: 78, co2: 49, pressure: 37 },
    recovered: { hr: 90, sys: 128, dia: 74, spo2: 97, co2: 38, pressure: 22 },
    causes: [
      {
        text: 'Tension pneumothorax on the left',
        why: 'Possible after coring. But the blood pressure is high, not low, so there is no tension. Look in the airway first.',
      },
      {
        text: 'Heart failure from fluid given during the bleeding',
        why: 'It develops over a longer time, and frothy fluid fills both sides. Look for the common and quick cause first.',
      },
      {
        text: 'Clot in the right main bronchus',
        why: 'Blood ran over the carina while you worked on the left. The lung the patient depends on is now blocked.',
      },
    ],
    cause: 2,
    moves: [
      {
        text: 'Pull the barrel back to the trachea, clear the right side, ventilate',
        why: 'You see both sides from the trachea, and the good lung gets air again as soon as the clot is out.',
      },
      {
        text: 'Turn the oxygen to 100% and finish the last bites on the left',
        why: 'Oxygen cannot pass a clot. The left lung alone does not carry this patient.',
      },
      {
        text: 'Decompress the left chest',
        why: 'Nothing here says tension, and a needle makes the pneumothorax you were afraid of.',
      },
    ],
    move: 0,
    seen: 'A clot fills the right main bronchus. No air reaches the right lung, although blood still flows through it.',
    next: 'Check both sides after every bleeding, even when the treated side looks dry. If the saturation does not come back, look for a pneumothorax.',
  },
  {
    id: 'trap',
    tab: 'Patient 4',
    story:
      'Jet ventilation through a rigid barrel. The barrel has just been pushed into a narrow trachea.',
    before: { ...calm, pressure: 12 },
    after: { hr: 122, sys: 72, dia: 44, spo2: 88, co2: 0, pressure: 36 },
    recovered: { hr: 94, sys: 118, dia: 68, spo2: 97, co2: 0, pressure: 11 },
    pressure: 'Pause pressure',
    capnography: false,
    causes: [
      {
        text: 'Too little driving pressure on the jet',
        why: 'Then the chest would hardly rise. Here it stays up, and the pressure between breaths is climbing.',
      },
      {
        text: 'Air trapped behind the barrel',
        why: 'The barrel is wedged in the narrow trachea, so nothing escapes around it. The only way out is the barrel itself, half filled by the telescope. Pressure adds up with every breath.',
      },
      {
        text: 'Loss of blood into the airway',
        why: 'The heart rate and blood pressure fit, but bleeding does not raise the pressure between breaths.',
      },
    ],
    cause: 1,
    moves: [
      {
        text: 'Raise the driving pressure, because the saturation is falling',
        why: 'More air goes into lungs that cannot empty. That is how the lung bursts.',
      },
      {
        text: 'Give a vasopressor and go on at the same rate',
        why: 'The blood pressure is low because the full chest keeps blood from coming back to the heart. A drug does not empty it.',
      },
      {
        text: 'Stop the jet and let the chest empty',
        why: 'Blood returns to the heart as soon as the lungs empty. Then pull the barrel back and restart with less pressure and longer pauses.',
      },
    ],
    move: 2,
    seen: 'Both lungs are overfilled and squeeze the heart between them.',
    next: 'If the blood pressure does not recover once the chest is empty, treat a pneumothorax.',
  },
]

export const followUp = [
  {
    what: 'After cautery, argon plasma or laser',
    when: 'When symptoms change, or a few weeks after extensive treatment',
  },
  {
    what: 'After contact cryotherapy',
    when: 'Sources range from 1–2 days to 1–2 weeks. Dead tissue has to be cleared',
  },
  { what: 'After photodynamic therapy', when: '2 to 3 days, planned on the day of the light' },
  {
    what: 'After a stent for cancer',
    when: 'One look at 4 to 6 weeks, sooner for new cough, breathlessness or fever',
  },
] as const

export const afterCheck: { prompt: string; options: DecisionOption[]; answer: number } = {
  prompt:
    'You have opened the left main bronchus of a patient with squamous cell lung cancer. The patient breathes well and wants to go home. What protects this result best?',
  options: [
    {
      text: 'A bronchoscopy every month, whether there are symptoms or not',
      why: 'Looking does not hold the tumor back. A planned look is worthwhile for a stent or when symptoms return.',
    },
    {
      text: 'Cancer treatment started or resumed without delay',
      why: 'Relief from opening the airway alone lasts about 2 to 3 months. The open bronchus is the chance to give radiation or drugs safely.',
    },
    {
      text: 'A covered metal stent now, while the bronchus is wide',
      why: 'In a randomized trial, patients with a first cancer treatment still ahead had no fewer recurrences with a stent.',
    },
    {
      text: 'Inhaled steroids and airway clearance for three months',
      why: 'They treat neither the tumor nor its regrowth. Clearance matters with a stent, which this patient does not have.',
    },
  ],
  answer: 1,
}
