import type { Keyframe as Key } from '@/features/procedure-course/stage/pose'

/**
 * State of a central-airway scene. Positions are millimetres along the airway from the middle of
 * the lesion, negative toward the mouth.
 */
export interface Pose {
  /** Tumor size, 0 to 1. */
  grow: number
  /** Wall pushed in from outside, mm. */
  squeeze: number
  /** Narrowing all round, fraction of the radius; negative stretches it. */
  ring: number
  /** Whitening of a scar, 0 to 1. */
  scar: number
  /** Red, swollen mucosa around the lesion, 0 to 1. */
  angry: number
  /** Camera of the bronchoscope, and its offset across the lumen. */
  cam: number
  camLeft: number
  camFront: number
  /** 0 looks down the airway, 1 looks at the lesion. */
  look: number
  /** Radial cuts made so far, 0 to 3: at 12, 3 and 9 o'clock. */
  cuts: number
  /** Frost, and coagulated mucosa, on the wall around the lesion, 0 to 1. */
  frost: number
  white: number
  /** Flexible bronchoscope shown in the cutaway. */
  scope: number
  /** Tip of the rigid barrel, its offset to the patient's left, and its turn (degrees). */
  barrel: number
  barrelLeft: number
  turn: number
  /** How far the barrel has cored, and how far the core has been lifted out. */
  core: number
  lift: number
  /** Tip of the instrument in use, and its offset toward the lesion's side of the wall. */
  tool: number
  reach: number
  /** Turns the instrument away from the lesion's side of the wall, degrees. */
  aim: number
  /** Forceps cups open, 0 to 1. */
  jaws: number
  /** Bites taken; a fraction is a bite being closed. */
  bites: number
  /** Piece held by forceps or probe, 0 or 1, and how far it has been drawn back, mm. */
  carry: number
  drawn: number
  /** Heat at the tip, the burn it has left, smoke, and tissue vaporised (mm). */
  glow: number
  burn: number
  smoke: number
  shave: number
  /** Radius of the ice ball, mm. */
  ice: number
  /** Balloon position and radius. */
  balloon: number
  inflate: number
  wire: number
  /** Tip of the stent's delivery sheath: the part beyond it is released. */
  sheath: number
  /** Stent present, 0 to 1, and how far it lies from its planned place, mm. */
  stent: number
  slip: number
  blood: number
  /** Depth of blood lying in the airway, 0 to 1, and where a balloon holds it back (mm). */
  pool: number
  dam: number
  /** Tip of a tracheal tube, and how full its cuff is, 0 to 1. */
  tube: number
  cuff: number
  /** Oxygen in the airway, 0 to 1; flames, 0 to 1; saline poured in, 0 to 1. */
  oxygen: number
  fire: number
  saline: number
}
export type Keyframe = Key<Pose>

export const HIDDEN = -240
export const restPose: Pose = {
  grow: 1,
  squeeze: 0,
  ring: 0,
  scar: 0,
  angry: 0,
  cam: -40,
  camLeft: 0,
  camFront: 0,
  look: 0,
  cuts: 0,
  frost: 0,
  white: 0,
  scope: 1,
  barrel: HIDDEN,
  barrelLeft: 0,
  turn: 0,
  core: HIDDEN,
  lift: 0,
  tool: HIDDEN,
  reach: 0,
  aim: 0,
  jaws: 0,
  bites: 0,
  carry: 0,
  drawn: 0,
  glow: 0,
  burn: 0,
  smoke: 0,
  shave: 0,
  ice: 0,
  balloon: HIDDEN,
  inflate: 0,
  wire: HIDDEN,
  sheath: HIDDEN,
  stent: 0,
  slip: 0,
  blood: 0,
  pool: 0,
  dam: HIDDEN,
  tube: HIDDEN,
  cuff: 1,
  oxygen: 0,
  fire: 0,
  saline: 0,
}
