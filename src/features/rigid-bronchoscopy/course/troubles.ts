import type { DecisionOption } from '@/features/procedure-course/course'
import type { Keyframe } from '@/features/procedure-course/stage/pose'

import type { RigidPose } from '../scene/pose'
import type { WorkPose } from '../scene/workPose'

export interface Reading {
  spo2: number
  pressure: string
  chest: string
}

interface TroubleText {
  id: string
  tab: string
  story: string
  monitor: Reading
  /** what the monitor shows once the first move has worked */
  after: Reading
  prompt: string
  options: DecisionOption[]
  answer: number
  then: string[]
}

/** Head scene: the barrel on its way in, or just out. */
export interface HeadTrouble extends TroubleText {
  scene: 'head'
  look: 'throat' | 'larynx'
  pose: Partial<RigidPose>
  fix: Keyframe<RigidPose>[]
}

/** Chest scene: the barrel at work. */
export interface ChestTrouble extends TroubleText {
  scene: 'chest'
  kind: 'open' | 'tumor' | 'stenosis'
  look: 'chest' | 'carina' | 'trachea'
  extra?: 'clot' | 'fire' | 'tear' | 'tooth'
  pose: Partial<WorkPose>
  fix: Keyframe<WorkPose>[]
}

export type Trouble = HeadTrouble | ChestTrouble

export const troubles: Trouble[] = [
  {
    id: 'entry',
    tab: 'No view',
    scene: 'head',
    look: 'throat',
    pose: {
      head: 0.8,
      jaw: 1,
      guard: 1,
      barrel: 1,
      depth: 92,
      angle: 9,
      epiglottis: -1,
      over: 1,
      optic: 11,
    },
    fix: [
      { at: 0.35, pose: { depth: 30, angle: 66 } },
      { at: 0.4, pose: { over: 0 } },
      { at: 0.5, pose: { depth: -80 } },
      { at: 0.9, pose: { head: 1, jaw: 1.15 } },
    ],
    story:
      'Second attempt at intubation. Pale tissue covers the picture again. The patient is paralyzed.',
    monitor: { spo2: 91, pressure: '118/70', chest: 'Not ventilated for 90 s' },
    after: { spo2: 98, pressure: '122/74', chest: 'Rises with the mask' },
    prompt: 'What do you do now?',
    options: [
      {
        text: 'Push on: the cords must be just behind it',
        why: 'The pale tissue is the epiglottis, folded in front of the lip. Behind it you would find the arytenoids or the esophagus.',
      },
      {
        text: 'Come out, ventilate by mask, and change something before the next look',
        why: 'Oxygen first. Then one change: more extension with the head supported, a laryngoscope blade, a smaller barrel, or another pair of hands. The same attempt gives the same view.',
      },
      {
        text: 'Turn the lip to 6 o’clock and try once more',
        why: 'The lip can pick up the epiglottis only when it faces forward.',
      },
      {
        text: 'Lever the handle back over the tooth guard until the vocal cords come into view',
        why: 'The lever would be the upper teeth.',
      },
    ],
    answer: 1,
    then: [
      'Still no view: intubate with a tracheal tube first, then pass the barrel beside it. Withdraw the tube only as the barrel reaches the cords.',
      'No line of sight at all: flexible scope through a tracheal tube or laryngeal mask, or a rigid barrel through a stoma.',
    ],
  },
  {
    id: 'other-lung',
    tab: 'Falling saturation',
    scene: 'chest',
    kind: 'open',
    look: 'chest',
    extra: 'clot',
    pose: { depth: 14, yaw: 20, left: 0.35, right: 0.04, blood: 1 },
    fix: [
      { at: 0.3, pose: { depth: -12 } },
      { at: 0.4, pose: { yaw: 0 } },
      { at: 0.65, pose: { blood: 0 } },
      { at: 1, pose: { right: 0.85, left: 0.8 } },
    ],
    story:
      'Coring in the left main bronchus on a closed circuit. Some oozing, now stopped. The tumor still blocks the left side. The right chest has stopped moving.',
    monitor: { spo2: 84, pressure: '132/80', chest: 'Right side silent' },
    after: { spo2: 96, pressure: '128/78', chest: 'Right side moves' },
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Finish the last of the tumor so that the left lung opens',
        why: 'It may take minutes. At the moment neither lung is working.',
      },
      {
        text: 'Go back to the trachea and suction the right side',
        why: 'Blood runs downhill into the good lung. Barrel position first, then blood or tumor in the lung you depend on.',
      },
      {
        text: 'Decompress the right chest with a needle',
        why: 'A pneumothorax is possible, but the blood pressure is steady and clot is far more likely. Look first; it takes seconds.',
      },
      {
        text: 'Change to a jet at 50 psi',
        why: 'Gas driven onto a clot packs it deeper.',
      },
    ],
    answer: 1,
    then: [
      'Large cast: grasp it, or freeze it with a cryoprobe, and take it out with the barrel.',
      'Right side clear and still silent: now think of a pneumothorax. Ultrasound is quickest.',
    ],
  },
  {
    id: 'full-chest',
    tab: 'Chest stays full',
    scene: 'chest',
    kind: 'stenosis',
    look: 'chest',
    pose: { depth: -52, forceps: 6, bite: 0.4, left: 1.25, right: 1.25, roll: 180 },
    fix: [
      { at: 0.35, pose: { forceps: -60, bite: 0 } },
      { at: 0.9, pose: { left: 0.35, right: 0.35 } },
    ],
    story:
      'Jet ventilation above a tight stenosis. Telescope, suction and forceps are all in the barrel. The chest rose and has not fallen.',
    monitor: { spo2: 92, pressure: '62/40', chest: 'Held full on both sides' },
    after: { spo2: 96, pressure: '104/62', chest: 'Has fallen' },
    prompt: 'First order?',
    options: [
      {
        text: '“More driving pressure, the chest is stiff.”',
        why: 'The chest is stiff because it is full.',
      },
      {
        text: '“Fluid bolus and phenylephrine.”',
        why: 'Blood pressure is low because no blood returns to the chest. Let the gas out first.',
      },
      {
        text: '“Stop the jet.” Then empty the barrel.',
        why: 'Each further breath adds pressure. Once the barrel is empty the chest falls, and blood flows back to the heart.',
      },
      {
        text: '“Needle decompression, both sides.”',
        why: 'Trapped gas is still inside the lungs. A needle now makes the pneumothorax you fear.',
      },
    ],
    answer: 2,
    then: [
      'Blood pressure does not recover, or one side stays up and silent: treat a tension pneumothorax on that side now, without waiting for imaging. Chest tube before the jet starts again.',
      'Go on with a slower rate, a shorter inspiration and one instrument at a time.',
    ],
  },
  {
    id: 'bleeding',
    tab: 'Brisk bleeding',
    scene: 'chest',
    kind: 'tumor',
    look: 'trachea',
    pose: { depth: -58, roll: 270, freed: 1, carried: 200, blood: 1 },
    fix: [
      { at: 0.4, pose: { depth: -30 } },
      { at: 0.85, pose: { blood: 0.1 } },
      { at: 1, pose: { blood: 0 } },
    ],
    story:
      'A carcinoid has just come off the tracheal wall. Its base is bleeding briskly. The jet is running on 100% oxygen.',
    monitor: { spo2: 96, pressure: '124/72', chest: 'Both sides move' },
    after: { spo2: 97, pressure: '122/70', chest: 'Both sides move' },
    prompt: 'You have suctioned. What next?',
    options: [
      {
        text: 'Argon plasma to the base straight away',
        why: 'At 100% oxygen that starts a fire.',
      },
      {
        text: 'Take the barrel out, clean the telescope, and go back in',
        why: 'You would be giving up the airway in a bleeding patient.',
      },
      {
        text: 'Slide the barrel over the base and hold for 3 minutes',
        why: 'Compression works at any oxygen concentration, and the patient is ventilated all the while.',
      },
      {
        text: 'Call for embolization',
        why: 'It is the plan if you cannot control the bleeding, not the first move with a barrel beside it.',
      },
    ],
    answer: 2,
    then: [
      'Ice-cold saline, then dilute epinephrine.',
      'Meanwhile bring FiO₂ to 0.40 or less and wait 1 to 3 minutes. Then heat to the base, if it still oozes.',
    ],
  },
  {
    id: 'tear',
    tab: 'Air under the skin',
    scene: 'chest',
    kind: 'open',
    look: 'trachea',
    extra: 'tear',
    pose: { depth: -58, left: 0.4, right: 0.3 },
    fix: [
      { at: 0.35, pose: { depth: -70 } },
      { at: 1, pose: { depth: -24 } },
    ],
    story:
      'The barrel jumped forward during dilation. There is a dark slit in the back wall of the trachea, and the neck crackles under your fingers. The jet is running.',
    monitor: { spo2: 90, pressure: '104/60', chest: 'Right side quieter' },
    after: { spo2: 94, pressure: '108/64', chest: 'Low pressure, past the tear' },
    prompt: 'What is the first thing to do?',
    options: [
      {
        text: 'Stop the jet, and do not advance',
        why: 'Each jet drives gas through the tear into the mediastinum. Stop, then ventilate with the lowest pressure that works, past the tear.',
      },
      {
        text: 'Cover the tear with an uncovered metal stent',
        why: 'An uncovered stent does not seal. A covered one is an option later, in a poor surgical candidate.',
      },
      {
        text: 'Finish the dilation while you have the view',
        why: 'More force on a torn wall lengthens the tear.',
      },
      {
        text: 'Send the patient for CT',
        why: 'Needed soon, with a safe airway. Not with gas still going into the mediastinum.',
      },
    ],
    answer: 0,
    then: [
      'Get a cuffed tube past the tear, or let the patient breathe.',
      'Look for a pneumothorax and drain it. CT. Call the thoracic surgeon.',
      'If the esophagus is intact and there is no mediastinitis, most partial-thickness tears heal without an operation. In one series after intubation 29 of 29 healed, all treated with fibrin glue, 2 of them full thickness.',
    ],
  },
  {
    id: 'tooth',
    tab: 'Missing tooth',
    scene: 'chest',
    kind: 'open',
    look: 'carina',
    extra: 'tooth',
    pose: { depth: -36, roll: 180, object: 27 },
    fix: [
      { at: 0.35, pose: { yaw: -13 } },
      { at: 0.9, pose: { depth: 8 } },
    ],
    story:
      'The work is done. As the tooth guard comes off, the upper right incisor is missing. It was loose before the case.',
    monitor: { spo2: 98, pressure: '126/74', chest: 'Both sides move' },
    after: { spo2: 98, pressure: '124/72', chest: 'Both sides move' },
    prompt: 'What now?',
    options: [
      {
        text: 'Finish, and tell the patient in recovery',
        why: 'A tooth in a bronchus means pneumonia and a second procedure.',
      },
      {
        text: 'Order a chest film for tomorrow',
        why: 'By then it may have moved out of reach. The means to find it are in your hand now.',
      },
      {
        text: 'Look for it before the patient wakes: mouth, pharynx, both lungs',
        why: 'It is a foreign body until it has been found, and the patient is already anesthetized with a barrel in place.',
      },
      {
        text: 'Wake the patient and ask whether it was swallowed',
        why: 'Nobody knows what went down under anesthesia.',
      },
    ],
    answer: 2,
    then: [
      'Not found: film of the neck, chest and upper abdomen.',
      'Record it, tell the patient, and arrange dental care.',
      'After all kinds of anesthesia about 1 patient in 4,500 needs dental repair. No reliable rate exists for rigid bronchoscopy.',
    ],
  },
  {
    id: 'spasm',
    tab: 'Silent larynx',
    scene: 'head',
    look: 'larynx',
    pose: { head: 1, jaw: 0.6, barrel: 0, depth: 118, angle: 1.5, epiglottis: 0.9, spasm: 1 },
    fix: [
      { at: 0.35, pose: { jaw: 1 } },
      { at: 0.9, pose: { spasm: 0 } },
    ],
    story:
      'The barrel came out two minutes ago. The stridor has just stopped. The chest heaves, the neck pulls in, and the mask does not fog.',
    monitor: { spo2: 86, pressure: '160/95', chest: 'Strong effort, no air' },
    after: { spo2: 97, pressure: '138/82', chest: 'Fogs the mask' },
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Succinylcholine 100 mg, then the barrel back in through the cords while they relax',
        why: 'Usually not needed. It is the last step, at 0.1–0.5 mg/kg. Do not push a scope through closed cords.',
      },
      {
        text: 'Suction, jaw thrust, tight mask with positive pressure and 100% oxygen',
        why: 'Silence with effort is a closed larynx. Removing the blood on the cords and holding steady pressure opens most.',
      },
      {
        text: 'Nebulized epinephrine and heliox',
        why: 'They help swelling, where some air still moves. Here none does.',
      },
      {
        text: 'Wait: the silence means the stridor has cleared',
        why: 'With strong effort and no fog on the mask, silence is worse than stridor.',
      },
    ],
    answer: 1,
    then: [
      'Not opening: deepen with propofol.',
      'Still closed: succinylcholine 0.1–0.5 mg/kg, ready to intubate.',
    ],
  },
  {
    id: 'fire',
    tab: 'Fire',
    scene: 'chest',
    kind: 'open',
    look: 'trachea',
    extra: 'fire',
    pose: { depth: -52, blood: 1, left: 0.4, right: 0.4 },
    fix: [{ at: 0.6, pose: { blood: 0 } }],
    story:
      'Laser through the flexible scope. A pop, a flash, and smoke from the barrel. The flexible scope is alight.',
    monitor: { spo2: 95, pressure: '140/85', chest: 'Jet running' },
    after: { spo2: 91, pressure: '136/80', chest: 'Gases off' },
    prompt: 'What happens in the first seconds, all at once?',
    options: [
      {
        text: 'Turn the oxygen up before the saturation falls',
        why: 'Oxygen feeds the fire.',
      },
      {
        text: 'Pull out the metal barrel and leave the rest',
        why: 'Steel does not burn, and it is the patient’s airway.',
      },
      {
        text: 'Gases off, burning scope out, saline in',
        why: 'Take away the oxygen, the fuel and the heat together. The barrel stays, ready to ventilate as soon as the fire is out.',
      },
      {
        text: 'CO₂ extinguisher into the barrel',
        why: 'It is for a fire that the first actions did not put out.',
      },
    ],
    answer: 2,
    then: [
      'The operating-room advisory says to remove the tracheal tube at once, because the tube is what burns. A steel barrel is not fuel. Anything else in it is: scope, catheter, silicone or covered stent, gauze.',
      'Fire out: ventilate with as little oxygen as the patient can bear. Then inspect for burns and fragments.',
    ],
  },
]
