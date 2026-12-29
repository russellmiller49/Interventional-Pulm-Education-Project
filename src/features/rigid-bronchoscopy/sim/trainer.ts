import { barrelAxis, CARINA, clamp, CORDS, mix } from '../scene/space'

/**
 * Rules of the intubation trainer. The learner moves the barrel; this file says what the tip meets.
 * Lengths are millimetres and angles degrees, in the frame of the 3D model.
 */
export interface Hands {
  /** past the upper teeth */
  depth: number
  /** off the line of the trachea: 78 is upright at the lips */
  angle: number
  /** clock position of the lip: 0 = 12 o'clock, 90 = 3 o'clock */
  roll: number
  /** whole barrel lifted forward, away from the teeth */
  lift: number
}

export type LandmarkId = 'uvula' | 'epiglottis' | 'arytenoids' | 'cords' | 'trachea'

export type FaultId =
  | 'palate'
  | 'back-wall'
  | 'tongue'
  | 'teeth'
  | 'epiglottis-over'
  | 'behind-larynx'
  | 'cord'
  | 'too-deep'

export interface Trainer {
  hands: Hands
  /** where the epiglottis lies against the barrel */
  epiglottis: 'free' | 'under' | 'over'
  seen: LandmarkId[]
  fault: FaultId | null
  /** each kind of contact, counted once per contact */
  contacts: Partial<Record<FaultId, number>>
}

export const START: Trainer = {
  hands: { depth: 6, angle: 78, roll: 0, lift: 0 },
  epiglottis: 'free',
  seen: [],
  fault: null,
  contacts: {},
}

export const LIMITS = {
  depth: { min: 0, max: 268, step: 2 },
  angle: { min: -8, max: 84, step: 1 },
  roll: { min: -90, max: 270, step: 5 },
  lift: { min: 0, max: 8, step: 1 },
} as const

/** Middle of the open passage at each level, and how far the tip may stray to either side. */
const PASSAGE: [y: number, z: number, back: number, front: number][] = [
  [-120, 0, 6, 6],
  [20, 0, 5, 5],
  [36, -0.5, 5, 6],
  [50, -4, 7, 8],
  [63, -9, 7, 10],
  [75, -14, 9, 12],
  [90, -20, 10, 14],
  [105, -20, 14, 18],
  [120, -14, 22, 20],
  [140, -2, 28, 22],
  [160, 6, 40, 40],
]

export function passageAt(y: number) {
  const at = clamp(y, PASSAGE[0][0], PASSAGE[PASSAGE.length - 1][0])
  const i = Math.max(
    1,
    PASSAGE.findIndex(([level]) => level >= at),
  )
  const [a, b] = [PASSAGE[i - 1], PASSAGE[i]]
  const t = (at - a[0]) / (b[0] - a[0])
  return { z: mix(a[1], b[1], t), back: mix(a[2], b[2], t), front: mix(a[3], b[3], t) }
}

export const EPIGLOTTIS_TIP = 62
/** The lip must have the epiglottis on it from here down. */
const INLET = 48
const ARYTENOIDS = 40

export const tipOfHands = ({ depth, angle, lift }: Hands) => barrelAxis(depth, angle, lift).tip

/** Degrees between the lip and 3 or 9 o'clock. */
const offSlit = (roll: number) =>
  Math.min(Math.abs(roll - 90), Math.abs(roll - 270), Math.abs(roll + 90))
export const lipForward = (roll: number) => Math.abs(roll) <= 35
export const lipInSlit = (roll: number) => offSlit(roll) <= 35

function contactAt(hands: Hands, epiglottis: Trainer['epiglottis']): FaultId | null {
  const [y, z] = tipOfHands(hands)
  const passage = passageAt(y)
  const off = z - passage.z
  if (y < CARINA + 5) return 'too-deep'
  if (hands.angle < -1 && hands.depth > 60) return 'teeth'
  if (epiglottis === 'over' && y < INLET + 6) return 'epiglottis-over'
  if (off < -passage.back) {
    if (y < ARYTENOIDS + 6) return 'behind-larynx'
    return y > 92 ? 'palate' : 'back-wall'
  }
  if (off > passage.front) return 'tongue'
  if (y < CORDS + 5 && y > CORDS - 8 && !lipInSlit(hands.roll)) return 'cord'
  return null
}

/** Contacts that stop the barrel from going deeper until something changes. */
const STOPS: readonly FaultId[] = [
  'palate',
  'back-wall',
  'tongue',
  'epiglottis-over',
  'behind-larynx',
  'cord',
  'too-deep',
]

const LANDMARKS: readonly [LandmarkId, (y: number, state: Trainer) => boolean][] = [
  ['uvula', (y) => y < 122],
  ['epiglottis', (y) => y < 90],
  ['arytenoids', (y, state) => y < 58 && state.epiglottis === 'under'],
  ['cords', (y, state) => y < 48 && state.epiglottis === 'under'],
  ['trachea', (y) => y < CORDS - 8],
]

export function move(state: Trainer, change: Partial<Hands>): Trainer {
  const wanted = { ...state.hands, ...change }
  for (const key of ['depth', 'angle', 'roll', 'lift'] as const)
    wanted[key] = clamp(wanted[key], LIMITS[key].min, LIMITS[key].max)
  const deeper = wanted.depth > state.hands.depth
  let hands = { ...wanted }
  let { epiglottis } = state
  let fault: FaultId | null = null
  // Walk the change in small steps, so that a jump of the slider meets everything on the way.
  const steps = Math.max(1, Math.ceil(Math.abs(wanted.depth - state.hands.depth) / 2))
  for (let i = 1; i <= steps; i += 1) {
    const depth = mix(state.hands.depth, wanted.depth, i / steps)
    const next = { ...wanted, depth }
    const [y, z] = tipOfHands(next)
    if (y > EPIGLOTTIS_TIP + 4) epiglottis = 'free'
    else if (epiglottis === 'free' && y <= EPIGLOTTIS_TIP) {
      const behind = z < passageAt(EPIGLOTTIS_TIP).z + 6
      epiglottis = lipForward(wanted.roll) && behind ? 'under' : 'over'
    }
    fault = contactAt(next, epiglottis)
    hands = next
    if (deeper && fault && STOPS.includes(fault)) break
  }
  const contacts = { ...state.contacts }
  if (fault && fault !== state.fault) contacts[fault] = (contacts[fault] ?? 0) + 1
  const draft: Trainer = { hands, epiglottis, seen: state.seen, fault, contacts }
  const [y] = tipOfHands(hands)
  return {
    ...draft,
    seen: LANDMARKS.filter(
      ([id, reached]) => state.seen.includes(id) || (!fault && reached(y, draft)),
    ).map(([id]) => id),
  }
}

/** Highest side hole sits this far behind the lip. */
export const TOP_HOLE = 82
export type Connection = 'leak' | 'both-lungs' | 'not-in-trachea'
export function connect({ hands, fault }: Trainer): Connection {
  const [y] = tipOfHands(hands)
  if (y > CORDS - 8 || fault === 'behind-larynx') return 'not-in-trachea'
  return y + TOP_HOLE > CORDS ? 'leak' : 'both-lungs'
}

/** How far the epiglottis stands off the back wall in the picture, -1 to 1. */
export function epiglottisPose({ hands, epiglottis }: Trainer) {
  const [y] = tipOfHands(hands)
  if (epiglottis === 'free') return -1
  if (epiglottis === 'over') return -1
  const under = clamp((EPIGLOTTIS_TIP - y) / 14, 0, 1)
  return clamp(-0.6 + under * 1.2 + hands.lift * 0.14, -1, 1)
}

export type NextMove =
  | 'withdraw'
  | 'enter-more'
  | 'lower-handle'
  | 'raise-handle'
  | 'advance'
  | 'lip-front'
  | 'lift'
  | 'turn-lip'
  | 'pass-cords'
  | 'settle'
  | 'connect'

/** The next useful movement from any position. */
export function nextMove(state: Trainer): NextMove {
  const { hands, fault, epiglottis } = state
  const [y] = tipOfHands(hands)
  if (fault === 'cord') return 'turn-lip'
  if (fault === 'teeth') return 'lift'
  if (fault) return 'withdraw'
  if (y < CORDS - 8) return y + TOP_HOLE > CORDS ? 'settle' : 'connect'
  if (y < CORDS + 14) {
    if (hands.angle > 2) return 'lower-handle'
    return lipInSlit(hands.roll) ? 'pass-cords' : 'turn-lip'
  }
  if (epiglottis === 'free' && !lipForward(hands.roll)) return 'lip-front'
  if (epiglottis === 'under') return hands.angle > 3 ? 'lift' : 'advance'
  if (hands.depth < 20) return 'enter-more'
  const line = taughtAngle(hands.depth)
  if (hands.angle > line + 3) return 'lower-handle'
  return hands.angle < line - 9 ? 'raise-handle' : 'advance'
}

/** Angle of the barrel at each depth on the taught way in. */
const TAUGHT: [depth: number, angle: number][] = [
  [18, 78],
  [32, 58],
  [44, 42],
  [56, 29],
  [68, 18],
  [80, 11],
  [92, 7],
  [104, 4],
  [116, 1.5],
]
export function taughtAngle(depth: number) {
  const i = clamp(
    TAUGHT.findIndex(([at]) => at >= depth),
    1,
    TAUGHT.length - 1,
  )
  const [a, b] = depth > 116 ? TAUGHT.slice(-2) : [TAUGHT[i - 1], TAUGHT[i]]
  return mix(a[1], b[1], clamp((depth - a[0]) / (b[0] - a[0]), 0, 1))
}
