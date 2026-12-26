import { PoseStore } from '@/features/procedure-course/stage/pose'

/** Routes other than the barrel alone through the mouth. */
export type WayIn = 'blade' | 'tube' | 'stoma'
/** How closely the cutaway looks. */
export type CutawayView = 'whole' | 'throat' | 'larynx' | 'trachea' | 'neck'

/** Everything the scene can show, as plain numbers, so that any two states can be blended. */
export interface RigidPose {
  /** 0 on a pillow, 1 fully extended */
  head: number
  /** 0 closed, 1 open */
  jaw: number
  /** 1 when the barrel is in use */
  barrel: number
  /** how far the tip has passed the upper teeth, mm */
  depth: number
  /** degrees off the line of the trachea */
  angle: number
  /** whole barrel lifted forward, mm */
  rise: number
  /** clock position of the lip in degrees: 0 = 12 o'clock, 90 = 3 o'clock */
  roll: number
  /** telescope tip behind the lip of the barrel, mm */
  optic: number
  /** epiglottis: -1 fallen on the back wall, 0 at rest, 1 lifted */
  epiglottis: number
  /** 1 when the barrel lies in front of the epiglottis and folds it down */
  over: number
  /** tooth guard and thumb */
  guard: number
  /** 0 cords apart, 1 larynx closed in spasm */
  spasm: number
  /** laryngoscope blade: 0 out of the mouth, 1 lifting the tongue */
  blade: number
  /** 1 when a tracheal tube is in use */
  tube: number
  /** how far the tracheal tube has been drawn back, mm */
  drawn: number
  /** cuff of the tracheal tube: 0 empty, 1 full */
  cuff: number
  /** 1 when the barrel enters through a stoma in the neck; depth then counts from the stoma */
  stoma: number
}

export const REST: RigidPose = {
  head: 0,
  jaw: 0,
  barrel: 0,
  depth: -120,
  angle: 72,
  rise: 0,
  roll: 0,
  optic: 14,
  epiglottis: 0,
  over: 0,
  guard: 0,
  spasm: 0,
  blade: 0,
  tube: 0,
  drawn: 0,
  cuff: 0,
  stoma: 0,
}

export type RigidStore = PoseStore<RigidPose>
export const rigidStore = (pose: Partial<RigidPose> = {}): RigidStore =>
  new PoseStore<RigidPose>({ ...REST, ...pose })
