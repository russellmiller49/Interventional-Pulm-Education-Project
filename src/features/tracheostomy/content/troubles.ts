import type { CheckOption } from '../lessons/Check'
import type { SceneLabel } from '../neck/sceneLabel'
import { type Keyframe, type Pose, withPose } from '../neck/pose'

export interface Trouble {
  id: string
  tab: string
  /** What is happening, without naming the problem. */
  story: string
  monitor: { spo2: string; co2: boolean; pressure: string }
  pose: Pose
  /** Labels appear only after an answer. */
  labels: SceneLabel[]
  prompt: string
  options: CheckOption[]
  answer: number
  /** Plays after the answer. */
  fix: Keyframe[]
  then: string[]
}

const ready = { ettTip: 2, incision: 1 }
const wired = { ...ready, wireOn: 1, wire: 110, wireBend: 1 }
const tubeIn = { ...ready, tubeOn: 1, tube: 83, tubeCuff: 1, loaderOn: 0 }

export const troubles: Trouble[] = [
  {
    id: 'cuff',
    tab: 'Sudden leak',
    story:
      'The needle goes in. Air bubbles come back at once, the ventilator alarms for a large leak, and the bronchoscope shows rings but no needle.',
    monitor: { spo2: '97%', co2: true, pressure: 'Low' },
    pose: withPose({
      ettTip: -26,
      incision: 1,
      needleOn: 1,
      needle: 27,
      bubbles: 1,
      ettCuff: 0.25,
    }),
    labels: [
      { text: 'Needle in the cuff', at: [0, -7, 7], dx: 70, dy: -60, tone: 'danger' },
      { text: 'Tube tip below the puncture', at: [0, -26, 0], dx: 60, dy: 44 },
    ],
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Pass the wire while you have air',
        why: 'The wire would run into or beside the tube, and everything after it would follow.',
      },
      {
        text: 'Take the needle out and pull the tube back until its tip is at the cricoid',
        why: 'The bubbles came from the cuff. With the needle out the tube is free; raise it under vision, then puncture again.',
      },
      {
        text: 'Inflate the cuff with more air until the leak stops',
        why: 'The cuff has a hole in it. More air leaks out as fast as it goes in, and the tube is still in the way.',
      },
      {
        text: 'Exchange the endotracheal tube over a catheter before anything else',
        why: 'That may come next if ventilation fails, but the needle is still through the cuff and holding the tube.',
      },
    ],
    answer: 1,
    fix: [
      { at: 0.3, pose: { needle: -50 } },
      { at: 0.32, pose: { needleOn: 0, bubbles: 0 } },
      { at: 0.9, pose: { ettTip: 2 } },
    ],
    then: [
      'If you can still ventilate, carry on quickly: the new tube solves the leak.',
      'If you cannot, pack the pharynx or exchange the tube before you go on.',
      'After the next puncture, check that the tube slides 1 cm in and out without moving the needle.',
    ],
  },
  {
    id: 'off-midline',
    tab: 'Needle at 10 o’clock',
    story:
      'The needle is clearly in the lumen between rings 2 and 3 and air comes back freely. On the bronchoscope it enters at 10 o’clock.',
    monitor: { spo2: '98%', co2: true, pressure: 'Normal' },
    pose: withPose({ ...ready, shift: 7.6, needleOn: 1, needle: 38, bubbles: 1 }),
    labels: [],
    prompt: 'What do you do?',
    options: [
      {
        text: 'Accept it: the level is right and the wire will center itself',
        why: 'The wire marks the hole, not the midline. The dilator will push the side wall in and split the rings on that side.',
      },
      {
        text: 'Leave the needle in and angle it toward the midline before the wire',
        why: 'The hole in the wall stays where it is whatever the angle.',
      },
      {
        text: 'Take the needle out and puncture again in the midline',
        why: 'A second needle hole costs almost nothing. An off-center dilation cannot be undone.',
      },
    ],
    answer: 2,
    fix: [
      { at: 0.34, pose: { needle: -46, bubbles: 0, shift: 7.6 } },
      { at: 0.55, pose: { shift: 0, needle: -46 } },
      { at: 0.92, pose: { needle: 31 } },
      { at: 1, pose: { bubbles: 1 } },
    ],
    then: [
      '10 o’clock on the bronchoscope is the patient’s left. Move the needle toward their right.',
      'Press with a fingertip first and center the dent before the next puncture.',
    ],
  },
  {
    id: 'flat-trace',
    tab: 'Flat CO₂ trace',
    story:
      'The tube went in with some resistance. You connect the circuit: pressure is high, the CO₂ trace is flat, and the neck is starting to swell and crackle.',
    monitor: { spo2: '91%', co2: false, pressure: 'High' },
    pose: withPose({ ...ready, front: 16.5, tubeOn: 1, tube: 83, tubeCuff: 0, loaderOn: 0 }),
    labels: [
      { text: 'Tube in front of the trachea', at: [0, -48, 16], dx: 30, dy: -70, tone: 'danger' },
      { text: 'Endotracheal tube still in place', at: [0, 12, 0], dx: -20, dy: 60, tone: 'target' },
    ],
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Stop, disconnect, and ventilate through the endotracheal tube',
        why: 'That tube is still in the trachea. Each breath through the new one is going into the neck and mediastinum.',
      },
      {
        text: 'Pass a suction catheter down the new tube to clear it',
        why: 'It will not pass, because there is no airway at the end of the tube. Meanwhile the oxygen is falling.',
      },
      {
        text: 'Needle both sides of the chest for tension pneumothorax',
        why: 'Pneumothorax may follow, but the swelling and the flat trace started with the first breath through this tube. Stop those breaths first.',
      },
      {
        text: 'Advance the tube another 2 cm past the obstruction',
        why: 'It goes further down in front of the trachea, toward the great vessels.',
      },
    ],
    answer: 0,
    fix: [
      { at: 0.5, pose: { tube: -40 } },
      { at: 0.55, pose: { tubeOn: 0 } },
      { at: 0.9, pose: { ettTip: -30 } },
    ],
    then: [
      'Take the new tube out, cover the stoma, and advance the endotracheal tube past the hole if it leaks.',
      'Look for a pneumothorax once the airway is secure.',
      'Start again only after the bronchoscope shows a wire in the lumen.',
    ],
  },
  {
    id: 'back-wall',
    tab: 'Blood on the back wall',
    story:
      'The dilator jumped forward. As you withdraw it, the bronchoscope shows a vertical tear in the back wall with blood along it. Oxygenation is steady.',
    monitor: { spo2: '96%', co2: true, pressure: 'Normal' },
    pose: withPose({ ...wired, dilatorOn: 1, dilator: 62, guide: 84, blood: 0.55 }),
    labels: [{ text: 'Back wall and esophagus', at: [0, -30, -7], dx: 40, dy: 60, tone: 'danger' }],
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Finish the tube quickly so its cuff tamponades the tear',
        why: 'Placing the tube blind to the tear can push its tip through it. The cuff may end up on the tear itself.',
      },
      {
        text: 'Take the dilator out, stop, and measure how long the tear is and where it ends',
        why: 'You are ventilating well through the endotracheal tube. Length, depth and distance from the carina decide everything that follows.',
      },
      {
        text: 'Extubate to look at the whole trachea',
        why: 'The endotracheal tube is the airway, and it may be needed to carry breaths past the tear.',
      },
    ],
    answer: 1,
    fix: [
      { at: 0.55, pose: { dilator: -55, guide: -33 } },
      { at: 0.58, pose: { dilatorOn: 0 } },
      { at: 0.95, pose: { scope: -14 } },
    ],
    then: [
      'If the tear ends far enough above the carina, advance the endotracheal tube until its cuff lies below it.',
      'Look for pneumothorax and mediastinal air, keep airway pressure low, and call thoracic surgery.',
      'Check the esophagus before the patient is fed.',
    ],
  },
  {
    id: 'bleeding',
    tab: 'Bleeding around the tube',
    story:
      'The tube is in and the trace is good. Dark blood wells up steadily around the flange. Pressure and oxygenation are normal.',
    monitor: { spo2: '98%', co2: true, pressure: 'Normal' },
    pose: withPose({ ...tubeIn, blood: 0.35, scope: 4 }),
    labels: [{ text: 'Anterior jugular or thyroid vein', at: [0, -10, 24], dx: 90, dy: -34 }],
    prompt: 'What do you do first?',
    options: [
      {
        text: 'Take the tube out to find the vessel',
        why: 'The tube is pressing on the tract, and it is a new airway through a tract that will close. Keep it.',
      },
      {
        text: 'Leave the tube, press and pack around it, and look inside with the bronchoscope',
        why: 'Steady dark blood is a vein in the skin edge or the isthmus. Pressure stops most of it. The bronchoscope tells you whether it is also running into the airway.',
      },
      {
        text: 'Overinflate the cuff to compress the innominate artery',
        why: 'That is for sudden bright bleeding days or weeks later. This is venous and comes from the wound.',
      },
    ],
    answer: 1,
    fix: [
      { at: 0.5, pose: { blood: 0.12 } },
      { at: 1, pose: { blood: 0.02 } },
    ],
    then: [
      'Suction clots before they block the tube.',
      'Inject lidocaine with epinephrine at the skin edge, or place a suture.',
      'If it soaks through packing or the blood is bright, the wound needs opening by a surgeon.',
    ],
  },
  {
    id: 'lost-tube',
    tab: 'Exhaled volume gone',
    story:
      'You have just withdrawn the dilator. Exhaled volume drops to zero and oxygen saturation is falling. The bronchoscope picture shows only pink tissue.',
    monitor: { spo2: '84%', co2: false, pressure: 'Low' },
    pose: withPose({ ...wired, ettTip: 46, ettCuff: 0.9, hold: 4.6, scope: 6 }),
    labels: [
      { text: 'Tube has slipped above the cords', at: [0, 44, -2], dx: 10, dy: 64, tone: 'danger' },
      { text: 'Open tract', at: [0, -6, 18], dx: 60, dy: -44 },
    ],
    prompt: 'The dilated tract is open and the wire is still in it. What do you do first?',
    options: [
      {
        text: 'Place the tracheostomy tube over the wire now, cuff up, and check for CO₂',
        why: 'The tract is open, the wire was seen in the lumen, and the loaded tube is in your hand. It is the fastest airway in the room.',
      },
      {
        text: 'Turn up the tidal volume to overcome the leak',
        why: 'The gas goes out through the mouth and the stoma. None of it reaches the lungs.',
      },
      {
        text: 'Pull the wire, cover the stoma, and start mask ventilation',
        why: 'That is the fallback if the tube will not pass. It gives up a wire that already leads into the trachea.',
      },
      {
        text: 'Wait for the bronchoscopist to find the cords again',
        why: 'With the saturation at 84% and falling, there is no time to look for a view.',
      },
    ],
    answer: 0,
    fix: [
      { at: 0.02, pose: { tubeOn: 1, tube: -50, loaderOn: 1, loader: 1 } },
      { at: 0.55, pose: { tube: 83, tent: 0 } },
      { at: 0.72, pose: { loader: 0, wire: -60 } },
      { at: 0.75, pose: { loaderOn: 0, wireOn: 0 } },
      { at: 0.95, pose: { tubeCuff: 1 } },
    ],
    then: [
      'If the tube does not pass on the first try, cover the stoma and ventilate by mask or supraglottic airway, then reintubate from above.',
      'If the tube slips before dilation, advance it back over the bronchoscope instead.',
      'One person holds the endotracheal tube from pull-back to the end. This is why.',
    ],
  },
]
