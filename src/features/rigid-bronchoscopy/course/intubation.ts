import { type Keyframe, startOfStep } from '@/features/procedure-course/stage/pose'

import { REST, type RigidPose } from '../scene/pose'

export interface IntubationStep {
  id: string
  title: string
  short: string
  seconds: number
  keys: Keyframe<RigidPose>[]
  actions: string[]
  why: string
  stop?: string
  /** What the telescope shows. */
  view: string
  look: 'whole' | 'throat' | 'larynx' | 'trachea'
}

export const intubationSteps: IntubationStep[] = [
  {
    id: 'position',
    title: 'Extend the neck and support the head',
    short: 'Position',
    seconds: 5,
    look: 'whole',
    keys: [
      { at: 0.1, pose: { head: 0, jaw: 0 } },
      { at: 0.85, pose: { head: 1, epiglottis: -1 } },
      { at: 1, pose: { jaw: 0.35 } },
    ],
    actions: [
      'Patient supine, eyes closed and taped. Stand directly behind the head.',
      'Lower the head of the table until the neck is extended. The head stays supported; it never hangs.',
      'Suction the pharynx. Check that the patient is deep enough and that mask ventilation works.',
    ],
    why: 'The barrel does not bend. Mouth, pharynx and larynx have to be brought onto one line before it goes in.',
    stop: 'The neck will not extend, or extension has not been cleared. Choose another route.',
    view: 'The telescope is still outside. Its tip sits just inside the barrel, so that the whole metal rim is in the picture.',
  },
  {
    id: 'guard',
    title: 'Open the mouth and guard the teeth',
    short: 'Guard',
    seconds: 4,
    look: 'throat',
    keys: [
      { at: 0.4, pose: { guard: 0.5 } },
      { at: 0.55, pose: { guard: 0.5 } },
      { at: 0.7, pose: { jaw: 1.15 } },
      { at: 1, pose: { guard: 1 } },
    ],
    actions: [
      'Tooth guard on the upper teeth.',
      'Your non-dominant hand opens the mouth: index finger on the lower jaw, middle finger on the palate.',
      'Lay the thumb across the upper teeth. The barrel will turn on it.',
    ],
    why: 'The thumb is the fulcrum. It feels pressure that steel and teeth would not tell you about.',
    stop: 'Metal rests on a tooth, on the gum or on the lip.',
    view: 'Metal rim all the way round. If it disappears during the procedure, the telescope is ahead of the barrel.',
  },
  {
    id: 'enter',
    title: 'Enter in the midline, upright, lip in front',
    short: 'Enter',
    seconds: 5,
    look: 'throat',
    keys: [
      { at: 0.01, pose: { barrel: 1, depth: -70, angle: 78 } },
      { at: 1, pose: { depth: 24, angle: 76, optic: 11 } },
    ],
    actions: [
      'Hold barrel, head and telescope in the dominant hand.',
      'Go in at 90° to the table, in the midline, with the longer edge of the bevel (the lip) at 12 o’clock.',
      'Follow the tongue to its back.',
    ],
    why: 'The lip will lift the epiglottis later. It can only do that if it faces forward.',
    view: 'Hard palate, then the arches on either side. Tongue in front.',
  },
  {
    id: 'uvula',
    title: 'Find the uvula and start to lower the handle',
    short: 'Uvula',
    seconds: 5,
    look: 'throat',
    keys: [
      { at: 0.35, pose: { angle: 52 } },
      { at: 0.55, pose: { depth: 42 } },
      { at: 0.85, pose: { angle: 32 } },
      { at: 1, pose: { depth: 58 } },
    ],
    actions: [
      'Find the uvula, hanging low in the picture. It proves you are in the midline.',
      'Turn the barrel on your thumb to about 45°. The handle comes down toward the floor behind the head.',
    ],
    why: 'A tonsil or a plain wall instead of the uvula means the barrel has slid to one side.',
    stop: 'Red wall fills the view. Withdraw to the uvula and start again from there.',
    view: 'The uvula hangs in the center, with the palatal arches on either side.',
  },
  {
    id: 'epiglottis',
    title: 'Follow the tongue to the epiglottis',
    short: 'Epiglottis',
    seconds: 5,
    look: 'throat',
    keys: [
      { at: 0.45, pose: { depth: 72, angle: 16 } },
      { at: 1, pose: { depth: 84, angle: 10 } },
    ],
    actions: [
      'Advance along the back of the tongue while the handle keeps coming down.',
      'Stop as soon as a pale curved edge drops into the top of the picture.',
    ],
    why: 'The epiglottis is easy to pass without noticing. Behind it lies the esophagus.',
    stop: 'Smooth mucosa with no epiglottis: you are too deep. Withdraw slowly until it drops into view.',
    view: 'The pale edge of the epiglottis at 12 o’clock. The arytenoids just show beneath it.',
  },
  {
    id: 'lift',
    title: 'Slide under the epiglottis and lift',
    short: 'Lift',
    seconds: 6,
    look: 'larynx',
    keys: [
      { at: 0.45, pose: { depth: 95, angle: 7, epiglottis: -0.5 } },
      { at: 0.75, pose: { epiglottis: 1, rise: 2 } },
      { at: 1, pose: { depth: 105, angle: 3.5, rise: 0.5 } },
    ],
    actions: [
      'Put the lip beneath the epiglottis.',
      'Lift the whole barrel forward, toward the ceiling. The barrel is now almost level with the table.',
    ],
    why: 'Lifting moves the tongue and epiglottis. Tilting back only moves the teeth.',
    stop: 'The view improves only when you lever back. Take the barrel off the teeth and re-extend the neck.',
    view: 'Epiglottis up and out of the way. Two arytenoids below, two white cords ahead, apex at 12 o’clock.',
  },
  {
    id: 'turn',
    title: 'At the cords, turn the barrel 90°',
    short: 'Turn',
    seconds: 5,
    look: 'larynx',
    keys: [
      { at: 0.4, pose: { depth: 122, angle: 1.3, rise: 0 } },
      { at: 0.5, pose: { roll: 0 } },
      { at: 1, pose: { roll: 90 } },
    ],
    actions: [
      'Stop just above the cords, with the opening in the center of the picture.',
      'Turn the barrel clockwise until the lip is at 3 o’clock, along the patient’s right cord. A turn to 9 o’clock works the same way.',
    ],
    why: 'The opening is a slit. Turned, the bevel is parallel to it and the lip slips between the cords. Unturned, the lip rides on a cord or an arytenoid.',
    stop: 'A cord or arytenoid moves with the barrel. Withdraw, turn, and look again.',
    view: 'The thick part of the rim travels from 12 to 3 o’clock and lies along the right cord.',
  },
  {
    id: 'pass',
    title: 'Pass the cords and finish the turn',
    short: 'Pass',
    seconds: 5,
    look: 'larynx',
    keys: [
      { at: 0.4, pose: { depth: 134 } },
      { at: 0.45, pose: { roll: 100 } },
      { at: 0.8, pose: { depth: 152, roll: 180 } },
      { at: 1, pose: { depth: 160 } },
    ],
    actions: [
      'Advance gently with small turning movements.',
      'As the cords slide past, turn on to 6 o’clock.',
    ],
    why: 'The lip now glides along the flat back wall and the opening looks forward. Some experts turn back to 12 o’clock instead, to keep the lip off that soft wall. No study compares the two. All agree on the 90° at the cords.',
    stop: 'It is tight. Take a smaller barrel; do not push.',
    view: 'Cords pass the rim, then the cricoid and the first tracheal rings.',
  },
  {
    id: 'settle',
    title: 'Settle in the lower trachea, then connect',
    short: 'Connect',
    seconds: 5,
    look: 'trachea',
    keys: [{ at: 0.75, pose: { depth: 224 } }],
    actions: [
      'Advance until the side holes are below the cords. The tip then lies a few centimeters above the carina.',
      'Connect the circuit or the jet.',
      'Watch both sides of the chest rise and fall.',
    ],
    why: 'Holes above the cords let the breath out into the pharynx, whatever the ventilator is set to.',
    stop: 'The chest does not rise on both sides. Check the depth of the barrel before you change the ventilator.',
    view: 'Rings in front, flat muscular wall behind, carina ahead.',
  },
]

export const stepStart = (index: number): RigidPose => startOfStep(REST, intubationSteps, index)
