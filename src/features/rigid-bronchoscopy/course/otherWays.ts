import type { Keyframe } from '@/features/procedure-course/stage/pose'

import { type CutawayView, REST, type RigidPose, type WayIn } from '../scene/pose'

export interface WayStep {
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
  look: CutawayView
}

export interface Way {
  id: WayIn
  tab: string
  /** When to choose it. */
  use: string
  rest: RigidPose
  steps: WayStep[]
}

const READY: RigidPose = { ...REST, head: 1, jaw: 1.15, guard: 0.5, epiglottis: -1 }

const blade: Way = {
  id: 'blade',
  tab: 'With a laryngoscope',
  use: 'Your own view of the cords is poor, or you are still learning.',
  rest: { ...READY, depth: 22, angle: 9 },
  steps: [
    {
      id: 'expose',
      title: 'Show the cords with the blade',
      short: 'Blade',
      seconds: 5,
      look: 'throat',
      keys: [
        { at: 0.75, pose: { blade: 1 } },
        { at: 0.6, pose: { epiglottis: -1 } },
        { at: 0.95, pose: { epiglottis: 1 } },
      ],
      actions: [
        'Neck extended and teeth guarded, as for any rigid intubation.',
        'Blade into the midline, curved or straight. Lift along the handle until you see the cords.',
      ],
      why: 'The blade lifts tongue and epiglottis out of the way before the barrel comes. What is left is a straight line to the cords.',
      view: 'The view along the blade: steel to the patient’s left, epiglottis lifted, cords ahead.',
    },
    {
      id: 'beside',
      title: 'Bring the barrel in beside the blade',
      short: 'Beside',
      seconds: 6,
      look: 'throat',
      keys: [
        { at: 0.01, pose: { barrel: 1, depth: -70, angle: 24 } },
        { at: 0.5, pose: { depth: 40, angle: 11, optic: 11 } },
        { at: 1, pose: { depth: 106, angle: 3 } },
      ],
      actions: [
        'Enter from the right side of the mouth, just beside the blade, lip in front.',
        'Look through the telescope now, not past the blade. Keep the cords in the center and the whole rim in view.',
      ],
      why: 'The blade opens the way, but it does not steer. A barrel passed by looking along the blade can catch an arytenoid unseen.',
      stop: 'Part of the rim is gone from the picture. Withdraw until you see all of it.',
      view: 'At first the blade shows on the patient’s left. Then only the cords, inside a full metal rim.',
    },
    {
      id: 'cords',
      title: 'Turn 90° and pass the cords',
      short: 'Cords',
      seconds: 6,
      look: 'larynx',
      keys: [
        { at: 0.25, pose: { depth: 122, angle: 1.3 } },
        { at: 0.3, pose: { roll: 0 } },
        { at: 0.6, pose: { roll: 90 } },
        { at: 0.65, pose: { depth: 122 } },
        { at: 1, pose: { depth: 156, roll: 180 } },
      ],
      actions: [
        'Hold the blade still.',
        'At the cords turn the lip to 3 or 9 o’clock, pass, and finish the turn below them.',
      ],
      why: 'However you reached the cords, the lip still has to lie along one of them.',
      view: 'The lip runs along a cord, then the first rings appear.',
    },
    {
      id: 'out',
      title: 'Blade out, then settle and connect',
      short: 'Blade out',
      seconds: 5,
      look: 'whole',
      keys: [
        { at: 0.05, pose: { blade: 1 } },
        { at: 0.6, pose: { blade: 0 } },
        { at: 0.45, pose: { depth: 156 } },
        { at: 1, pose: { depth: 224 } },
      ],
      actions: [
        'Once the barrel is through the cords, an assistant takes the blade out. The barrel does not move.',
        'Advance to the lower trachea, connect, and watch both sides of the chest.',
      ],
      why: 'With the barrel in place the blade only crowds the mouth and presses on teeth.',
      view: 'Rings in front, flat wall behind, carina ahead.',
    },
  ],
}

const tube: Way = {
  id: 'tube',
  tab: 'Beside a tracheal tube',
  use: 'The patient is already intubated, or you want ventilation to go on until the last moment. A good way to learn.',
  rest: { ...READY, tube: 1, cuff: 1, barrel: 1, depth: -60, angle: 60, optic: 11 },
  steps: [
    {
      id: 'follow',
      title: 'Follow the tube down to the epiglottis',
      short: 'Follow',
      seconds: 7,
      look: 'throat',
      keys: [
        { at: 0.35, pose: { depth: 24, angle: 50 } },
        { at: 0.7, pose: { depth: 62, angle: 22 } },
        { at: 1, pose: { depth: 86, angle: 9 } },
      ],
      actions: [
        '100% oxygen. The circuit stays on the tube, and ventilation goes on.',
        'Tube to the left corner of the mouth. Enter at the right corner, slightly in front of it, lip in front.',
        'Follow the tube along the tongue until the epiglottis appears.',
      ],
      why: 'The tube has already found the larynx. Behind the tongue it is the best landmark you have.',
      stop: 'You lose sight of the tube. Withdraw until you see it again.',
      view: 'The tube lies at 6 o’clock and runs away under the epiglottis.',
    },
    {
      id: 'lift',
      title: 'Lift the epiglottis and see the tube between the cords',
      short: 'Lift',
      seconds: 5,
      look: 'larynx',
      keys: [
        { at: 0.35, pose: { depth: 95, angle: 6, epiglottis: -0.5 } },
        { at: 0.75, pose: { epiglottis: 1, rise: 2 } },
        { at: 1, pose: { depth: 112, angle: 2.4, rise: 1.5 } },
      ],
      actions: [
        'Lip under the epiglottis, then lift the whole barrel forward.',
        'Stop above the cords. The cuff stays up, so the patient is still being ventilated.',
        'Have a laryngoscope and a second tube within reach before you go on.',
      ],
      why: 'Everything up to here can wait. From the next step on there is no airway until the barrel is in.',
      view: 'The tube passes between the two cords, behind them the arytenoids.',
    },
    {
      id: 'withdraw',
      title: 'Cuff down, and draw the tube back under vision',
      short: 'Withdraw',
      seconds: 6,
      look: 'larynx',
      keys: [
        { at: 0.25, pose: { cuff: 0 } },
        { at: 0.3, pose: { drawn: 0 } },
        { at: 1, pose: { drawn: 108 } },
      ],
      actions: [
        'Suction above the cuff. Then ask for apnea, and for the cuff to be emptied.',
        'An assistant draws the tube back slowly while you watch its tip.',
        'Say “stop” as soon as the tip is out of the larynx. The tube stays in the throat.',
      ],
      why: 'A full cuff pulled through the larynx tears cords and can dislocate an arytenoid. A tube held in the throat can go straight back.',
      stop: 'Blood, tumor or swelling hides the cords as the tube comes back. Put the tube down again and inflate the cuff.',
      view: 'The tip of the tube slides back out of the cords. For a moment they stand open.',
    },
    {
      id: 'through',
      title: 'Barrel through the open cords',
      short: 'Through',
      seconds: 5,
      look: 'larynx',
      keys: [
        { at: 0.3, pose: { roll: 90, rise: 0 } },
        { at: 0.35, pose: { depth: 118, angle: 1.3 } },
        { at: 0.85, pose: { depth: 156 } },
        { at: 0.5, pose: { roll: 90 } },
        { at: 1, pose: { roll: 180 } },
      ],
      actions: [
        'Turn the lip 90° and go through at once, before the cords close.',
        'Finish the turn below the cords.',
      ],
      why: 'Emptying the cuff started the clock. The barrel follows the tube out as one movement.',
      stop: 'The barrel does not pass at the first attempt. Draw it back a little, put the tube back between the cords under vision, cuff up, ventilate. If the tube does not pass either, take both out and ventilate by mask.',
      view: 'The gap the tube has left, then the first rings.',
    },
    {
      id: 'swap',
      title: 'Settle, connect, and only then give up the tube',
      short: 'Swap',
      seconds: 6,
      look: 'whole',
      keys: [
        { at: 0.4, pose: { depth: 224 } },
        { at: 0.6, pose: { drawn: 108 } },
        { at: 1, pose: { drawn: 335 } },
      ],
      actions: [
        'Advance until the side holes are below the cords, and move the circuit to the side port.',
        'Watch both sides of the chest rise and fall.',
        'Now take the tube out of the mouth, and keep it on the table.',
      ],
      why: 'Until the chest moves, the tube in the throat is your way back.',
      view: 'Rings in front, flat wall behind, carina ahead.',
    },
  ],
}

const stoma: Way = {
  id: 'stoma',
  tab: 'Through a stoma',
  use: 'The patient has a tracheostomy or a laryngectomy. Neck, jaw and teeth no longer matter.',
  rest: { ...REST, head: 0.85, jaw: 0, stoma: 1, barrel: 1, depth: -46, angle: 90, optic: 11 },
  steps: [
    {
      id: 'ready',
      title: 'Stand beside the neck, short barrel in hand',
      short: 'Ready',
      seconds: 4,
      look: 'whole',
      keys: [
        { at: 0.1, pose: { depth: -120 } },
        { at: 1, pose: { depth: -26 } },
      ],
      actions: [
        'Take the tracheoscope. It is shorter and has no side holes that would lie outside the neck.',
        'On the table: a tracheostomy tube of the same size and one size smaller, for the end and for a barrel that does not pass.',
        'Topical lidocaine to the stoma. Pre-oxygenate, then take out the tracheostomy tube.',
        'Stand at the side of the neck. It needs no extension; only the chin has to be out of the way.',
      ],
      why: 'The stoma lies below everything that makes a mouth difficult: teeth, tongue, a stiff neck, the larynx.',
      stop: 'The tracheostomy is less than 7 to 10 days old. The tract has not formed, so the barrel can open a false passage in front of the trachea and the tube may not go back. Go through the mouth. If that way is closed, use a flexible scope through the tracheostomy tube, or wait.',
      view: 'The opening in the neck, with the dark trachea behind it.',
    },
    {
      id: 'enter',
      title: 'Enter upright, lip toward the feet',
      short: 'Enter',
      seconds: 4,
      look: 'neck',
      keys: [
        { at: 0.01, pose: { depth: -26 } },
        { at: 1, pose: { depth: 10 } },
      ],
      actions: [
        'At 90° to the neck, lip on the side of the patient’s feet. Once the barrel is lowered, the lip is in front, as through the mouth.',
        'Go in only until the opening of the barrel is inside the trachea.',
      ],
      why: 'The back wall is one short trachea-width away, and the esophagus lies right behind it.',
      stop: 'Red wall fills the picture. You are touching the back wall. Come back a few millimeters.',
      view: 'Edge of the stoma all round, and the back wall coming closer.',
    },
    {
      id: 'lower',
      title: 'Lower the barrel at once',
      short: 'Lower',
      seconds: 5,
      look: 'neck',
      keys: [
        { at: 0.55, pose: { angle: 44 } },
        { at: 0.35, pose: { depth: 10 } },
        { at: 1, pose: { angle: 23, depth: 26 } },
      ],
      actions: [
        'Bring the handle down toward the chin until the barrel lies almost along the trachea.',
        'Watch the rim. All of it stays in the picture.',
      ],
      why: 'Every millimeter forward while the barrel is still upright goes into the back wall.',
      view: 'The back wall swings away and the lumen opens toward the carina.',
    },
    {
      id: 'turn',
      title: 'Turn the lip to the back wall and advance',
      short: 'Turn',
      seconds: 5,
      look: 'neck',
      keys: [
        { at: 0.5, pose: { roll: 180 } },
        { at: 0.5, pose: { depth: 26, angle: 23 } },
        { at: 1, pose: { depth: 42, angle: 16 } },
      ],
      actions: [
        'Turn the barrel 180°, so that the lip glides along the membranous wall.',
        'Advance under vision, no further than the work needs.',
      ],
      why: 'The trachea is short from here. The carina and the right main bronchus come sooner than you expect.',
      view: 'Rings in front, flat wall behind, carina ahead.',
    },
    {
      id: 'seal',
      title: 'Connect, and close the ways out',
      short: 'Seal',
      seconds: 3,
      look: 'whole',
      keys: [{ at: 1, pose: { depth: 42 } }],
      actions: [
        'Connect the circuit or the jet, and watch both sides of the chest.',
        'On a closed circuit gas leaks beside the barrel and up through the larynx. Pack gauze round the stoma, pack the throat, and count the packs.',
        'For a short task, mouth and nose can be held shut instead. A jet needs neither: the open top is its way out.',
        'After laryngectomy there is no way up. Only the stoma leaks.',
      ],
      why: 'It is the same leak as in the mouth, in a new place.',
      view: 'A steady picture of the carina while the chest rises and falls.',
    },
  ],
}

export const ways = [blade, tube, stoma]
