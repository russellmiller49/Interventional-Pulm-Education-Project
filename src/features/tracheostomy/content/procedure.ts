import { type Keyframe, type Pose, poseAt, restPose } from '../neck/pose'

export interface ProcedureStep {
  id: string
  title: string
  /** Name on the step bar. */
  short: string
  seconds: number
  /** What the operator and the airway operator do. */
  actions: string[]
  why: string
  stop?: string
  /** What the bronchoscope shows. */
  scope: string
  keys: Keyframe[]
  capnogram?: { at: number; label: string }
}

export const procedureStart: Pose = { ...restPose, scope: 70 }

export const procedureSteps: ProcedureStep[] = [
  {
    id: 'scope-in',
    title: 'Bronchoscope in through the endotracheal tube',
    short: 'Scope in',
    seconds: 5,
    actions: [
      'Give sedation, analgesia and a muscle relaxant. Set FiO₂ 1.0 and a mandatory mode with a set rate.',
      'Pass the bronchoscope through a sealed swivel adapter. Suction the airway.',
      'Watch exhaled volume: the scope narrows the tube, so ventilation falls and CO₂ rises while it is in.',
      'Take it out whenever nobody needs the picture. Put it back for the pull-back, needle, wire, dilator and tube.',
    ],
    why: 'A paralyzed patient does not cough on the needle, and full oxygen buys time during the leak that follows.',
    scope: 'The end of the endotracheal tube, tracheal rings in front, and the carina far below.',
    keys: [{ at: 1, pose: { scope: 4 } }],
  },
  {
    id: 'incision',
    title: 'Incision and blunt dissection',
    short: 'Incise',
    seconds: 4,
    actions: [
      'Infiltrate with lidocaine and epinephrine.',
      'Cut 1.5 cm in the midline, vertically, over the planned space.',
      'Spread with a clamp or fingertip until you feel the rings. Push the isthmus down if it is in the way.',
    ],
    why: 'A vertical midline cut stays between the anterior jugular veins and can be extended up or down. If the skin is too tight, the dilator will buckle later.',
    scope: 'Nothing has changed yet. The scope stays inside the tube.',
    keys: [
      { at: 0.1, pose: { incision: 0.05 } },
      { at: 0.8, pose: { incision: 1 } },
    ],
  },
  {
    id: 'withdraw',
    title: 'Pull back the endotracheal tube',
    short: 'Pull back',
    seconds: 7,
    actions: [
      'The airway operator deflates the cuff, holds tube and scope together, and pulls back slowly under vision.',
      'Stop when the tip is level with the cricoid and the planned space is in view. Reinflate the cuff gently, only until the leak lessens, and hold the tube there by hand.',
    ],
    why: 'From the cords to the space between rings 2 and 3 is only about 36 mm, and the cuff alone is nearly that long. With the tip above the puncture, the cuff has to lie in the larynx, at or through the cords. That is why the tube leaks and why nobody lets go of it.',
    stop: 'If exhaled volume disappears, the tube is coming out. Advance it over the bronchoscope before anything else.',
    scope:
      'The rings slide past until the cricoid is at the edge of the view and rings 1 to 3 lie ahead.',
    keys: [
      { at: 0.15, pose: { ettCuff: 0, ettTip: -62 } },
      { at: 0.82, pose: { ettTip: 2, ettCuff: 0 } },
      { at: 1, pose: { ettCuff: 0.9 } },
    ],
  },
  {
    id: 'press',
    title: 'Press to confirm the level',
    short: 'Find level',
    seconds: 6,
    actions: [
      'Press on the trachea through the incision with a fingertip or closed clamp.',
      'The bronchoscopist calls the position: which space, and what o’clock.',
      'Dim the lights: the scope’s glow through the skin is a second check.',
    ],
    why: 'It is the cheapest correction in the whole procedure. Moving a finger costs nothing; moving a needle hole does.',
    scope: 'The front wall dents inward at 12 o’clock, between rings 2 and 3.',
    keys: [
      { at: 0, pose: { fingerOn: 1, finger: -16 } },
      { at: 0.3, pose: { finger: 8.5, tent: 0 } },
      { at: 0.45, pose: { tent: 5.2, finger: 11.5 } },
      { at: 0.6, pose: { tent: 0.8, finger: 9.5 } },
      { at: 0.74, pose: { tent: 5.2, finger: 11.5 } },
      { at: 0.86, pose: { tent: 0, finger: 8.5 } },
      { at: 0.98, pose: { finger: -30, fingerOn: 1 } },
      { at: 1, pose: { fingerOn: 0 } },
    ],
  },
  {
    id: 'needle',
    title: 'Needle in, aspirating',
    short: 'Needle',
    seconds: 7,
    actions: [
      'Hold the needle in the midline, tilted slightly toward the feet, on a syringe half full of saline.',
      'Aspirate as you advance, with the scope tip kept just inside the endotracheal tube. Stop at the first bubbles.',
      'Accept the pass only if the bronchoscope shows it between 11 and 1 o’clock, between two rings.',
      'Move the endotracheal tube 1 cm in and out. The needle must stay still. If it moves with the tube, it has pierced it.',
    ],
    why: 'The dilators follow this hole. A needle through a ring or off center makes a fractured ring more likely, and with it tracheal stenosis.',
    stop: 'If the needle shows at 10 or 2 o’clock, or through a ring, take it out and start again. If no air comes back, do not go deeper: withdraw and redirect.',
    scope: 'The wall tents, then the needle tip appears at 12 o’clock and points down the trachea.',
    keys: [
      { at: 0, pose: { needleOn: 1, needle: -45 } },
      { at: 0.32, pose: { needle: 9 } },
      { at: 0.52, pose: { needle: 23, tent: 3.4 } },
      { at: 0.7, pose: { needle: 31, tent: 0 } },
      { at: 0.74, pose: { bubbles: 0.1 } },
      { at: 1, pose: { bubbles: 1 } },
    ],
  },
  {
    id: 'wire',
    title: 'Guidewire toward the carina',
    short: 'Wire',
    seconds: 5,
    actions: [
      'Hold the sheath still and take off the syringe and needle.',
      'Pass the wire, soft J first. It should run without resistance.',
      'Watch it go down toward the carina, not up toward the cords.',
    ],
    why: 'Everything from here runs over this wire. A wire that has curled up into the larynx will steer the dilator the same way.',
    stop: 'Resistance, or no wire on the bronchoscope, means it is not in the lumen. Do not dilate.',
    scope: 'A gold line drops from the sheath and runs to the carina.',
    keys: [
      { at: 0.12, pose: { syringe: 0, bubbles: 0, wireOn: 0, wire: -60 } },
      { at: 0.13, pose: { wireOn: 1 } },
      { at: 1, pose: { wire: 112 } },
    ],
  },
  {
    id: 'needle-out',
    title: 'Sheath out, wire stays',
    short: 'Sheath out',
    seconds: 4,
    actions: [
      'Withdraw the sheath over the wire while an assistant pins the wire at the skin.',
      'From now on one person always has a hand on the wire.',
    ],
    why: 'Losing the wire here means starting again through tissue that is already bleeding.',
    scope: 'Only the wire remains, entering at 12 o’clock.',
    keys: [
      { at: 0.75, pose: { needle: -62, wireBend: 0.1 } },
      { at: 0.8, pose: { needleOn: 0 } },
      { at: 1, pose: { wireBend: 1, hold: 0.5 } },
    ],
  },
  {
    id: 'punch',
    title: 'Short dilator opens the track',
    short: 'Pre-dilate',
    seconds: 6,
    actions: [
      'Pass the short 14 Fr dilator over the wire with a small twist.',
      'Bring it out, leaving the wire.',
    ],
    why: 'It makes room for the guiding catheter, which stiffens the wire so that the big dilator cannot kink it.',
    scope: 'A blue tip comes through beside the wire. The back wall stays clear.',
    keys: [
      { at: 0, pose: { punchOn: 1, punch: -45 } },
      { at: 0.28, pose: { punch: 16, tent: 0 } },
      { at: 0.38, pose: { tent: 2.4 } },
      { at: 0.5, pose: { punch: 42, tent: 0, hold: 0.5 } },
      { at: 0.62, pose: { punch: 42, hold: 1.1 } },
      { at: 0.96, pose: { punch: -50, punchOn: 1 } },
      { at: 1, pose: { punchOn: 0 } },
    ],
  },
  {
    id: 'dilate',
    title: 'Single tapered dilator',
    short: 'Dilate',
    seconds: 9,
    actions: [
      'Wet the dilator so that its coating turns slippery. Seat it against the ridge on the guiding catheter and take both over the wire as one unit.',
      'Advance in an arc: in at the skin, then toward the feet, following the curve of the dilator.',
      'Stop when the skin-level mark on the dilator reaches the skin. Move it in and out twice, then withdraw.',
    ],
    why: 'The front wall bends in under the dilator and comes close to the back wall. Following the curve keeps the force along the trachea instead of straight at the esophagus. Forceps, balloon and rotating dilators exist too; the single dilator has the lowest failure rate.',
    stop: 'If it will not pass, lengthen the skin incision and check that the wire still slides. Do not push harder. If the edge of a ring breaks into the lumen, make sure the tube lies clear of it, record it, and look again before decannulation.',
    scope:
      'The dilator fills the front of the lumen. The back wall must stay in view the whole time.',
    keys: [
      { at: 0, pose: { dilatorOn: 1, dilator: -55, guide: -33, wireBend: 1 } },
      { at: 0.18, pose: { dilator: 4, guide: 26, tent: 0 } },
      { at: 0.32, pose: { dilator: 26, guide: 48, tent: 3.6 } },
      { at: 0.52, pose: { dilator: 73, guide: 93, tent: 0, hold: 1.1 } },
      { at: 0.62, pose: { dilator: 44, guide: 66, hold: 3.6 } },
      { at: 0.74, pose: { dilator: 73, guide: 93 } },
      { at: 0.97, pose: { dilator: -58, guide: -36, dilatorOn: 1 } },
      { at: 1, pose: { dilatorOn: 0 } },
    ],
  },
  {
    id: 'tube',
    title: 'Tube on its loading dilator',
    short: 'Tube in',
    seconds: 6,
    actions: [
      'The tube is already mounted on its loading dilator, cuff empty and lubricated, with no step at the tip.',
      'Pass it over the wire along the same arc until the flange meets the skin.',
    ],
    why: 'A step between tube and dilator is what catches on a ring and pushes the front wall in.',
    stop: 'If it holds up at the wall, take it out and dilate again.',
    scope: 'The dilator tip, then the bevel of the tube, slide down in front of you.',
    keys: [
      { at: 0, pose: { tubeOn: 1, tube: -62, loader: 1, loaderOn: 1, tubeCuff: 0 } },
      { at: 0.3, pose: { tube: 2, tent: 0 } },
      { at: 0.46, pose: { tube: 16, tent: 1.6 } },
      { at: 0.95, pose: { tube: 83, tent: 0 } },
    ],
  },
  {
    id: 'ventilate',
    title: 'Loader out, cuff up, ventilate',
    short: 'Ventilate',
    seconds: 7,
    actions: [
      'Hold the flange. Remove the loading dilator, guiding catheter and wire together.',
      'Insert the inner cannula, inflate the cuff, and move the circuit to the new tube.',
      'Look for a CO₂ waveform and the expected exhaled volume before anyone touches the old tube.',
    ],
    why: 'A tube in front of the trachea can look perfect from outside. Only exhaled CO₂ and the bronchoscope tell you.',
    stop: 'No waveform or high pressure: move the circuit back to the endotracheal tube, which is still in place, and then take the new tube out.',
    scope: 'The new tube crosses the lumen from the front and runs down out of view.',
    capnogram: { at: 0.72, label: 'New tube' },
    keys: [
      { at: 0.34, pose: { loader: 0, wire: -70, loaderOn: 1, wireOn: 1 } },
      { at: 0.36, pose: { loaderOn: 0, wireOn: 0 } },
      { at: 0.44, pose: { tubeCuff: 0 } },
      { at: 0.66, pose: { tubeCuff: 1 } },
    ],
  },
  {
    id: 'confirm',
    title: 'Look down the new tube, then remove the old one',
    short: 'Secure',
    seconds: 9,
    actions: [
      'Pass the bronchoscope through the new tube: rings, the tip clear of both walls, carina below.',
      'Only now take out the endotracheal tube.',
      'Suture the flange and tie it with one finger of slack. Record tube type and size, date, and how difficult the last laryngoscopy was.',
    ],
    why: 'Until this look, the endotracheal tube is the airway. After it, the new tube is.',
    scope: 'Down the inside of the new tube, then open trachea and the carina.',
    capnogram: { at: 0, label: 'New tube' },
    keys: [
      { at: 0.14, pose: { scope: 80, scopeOut: 1, scopeVia: 0, scopeAt: -30 } },
      { at: 0.15, pose: { scopeVia: 1 } },
      { at: 0.5, pose: { scopeAt: 94 } },
      { at: 0.62, pose: { scopeAt: 94, ettTip: 2, ett: 1, ettCuff: 0.9 } },
      { at: 0.66, pose: { ettCuff: 0 } },
      { at: 0.94, pose: { ettTip: 100, ett: 1 } },
      { at: 1, pose: { ett: 0 } },
    ],
  },
]

/** Pose at the start of a step: every earlier step played to its end. */
export function stepStart(step: number): Pose {
  return procedureSteps
    .slice(0, step)
    .reduce((pose, { keys }) => poseAt(pose, keys, 1), procedureStart)
}
