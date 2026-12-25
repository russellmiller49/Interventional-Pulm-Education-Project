import { clamp } from '../scene/space'

/**
 * Two lungs on a rigid barrel. A teaching model: it keeps the direction and order of what the
 * settings do, not a patient's exact values.
 */
export interface Settings {
  mode: 'closed' | 'jet' | 'high-frequency'
  /** caps on the axial and oblique openings */
  capped: boolean
  /** gauze around the barrel in the throat */
  packed: boolean
  tip: 'high' | 'trachea' | 'right' | 'left'
  /** driving pressure, psi */
  drive: number
  /** breaths per minute */
  rate: number
  /** forceps, suction and blood narrowing the barrel */
  crowded: boolean
}

export interface Lungs {
  time: number
  /** gas above the resting volume, mL */
  left: number
  right: number
  /** arterial oxygen saturation, % */
  spo2: number
  /** smoothed gas exchange per lung, L/min */
  flowLeft: number
  flowRight: number
  /** arterial carbon dioxide as a trend, mmHg */
  co2: number
  /** pressure left in the chest at the end of expiration, cmH2O */
  trapped: number
  /** direction of flow at the barrel now: 1 in, -1 out */
  flow: number
}

export const REST_LUNGS: Lungs = {
  time: 0,
  left: 0,
  right: 0,
  spo2: 98,
  flowLeft: 2.4,
  flowRight: 2.6,
  co2: 44,
  trapped: 0,
  flow: 0,
}

export const DEFAULT_SETTINGS: Settings = {
  mode: 'closed',
  capped: true,
  packed: true,
  tip: 'trachea',
  drive: 50,
  rate: 12,
  crowded: false,
}

export const RATES = {
  closed: { min: 8, max: 20, start: 12 },
  jet: { min: 6, max: 24, start: 12 },
  'high-frequency': { min: 60, max: 180, start: 120 },
} as const
export const DRIVES = {
  jet: { min: 20, max: 50, start: 50 },
  'high-frequency': { min: 10, max: 35, start: 25 },
} as const

/** mL per cmH2O in each lung */
const COMPLIANCE = 28

/** Share of a delivered breath that escapes to the room or the throat. */
export function leakOf({ mode, capped, packed, tip }: Settings) {
  if (mode !== 'closed') return tip === 'high' ? 0.35 : 0
  const top = capped ? 0 : 0.9
  const throat = (packed ? 0.08 : 0.3) + (tip === 'high' ? 0.5 : 0)
  return clamp(top + throat, 0, 1)
}

export function breathOf(settings: Settings) {
  const { mode, drive, rate, crowded } = settings
  const cycle = 60 / rate
  const size =
    mode === 'closed'
      ? 520
      : mode === 'jet'
        ? 540 * (drive / 50)
        : 150 * (drive / 25) * (120 / rate) ** 0.6
  return {
    cycle,
    inspiration: mode === 'high-frequency' ? cycle * 0.35 : Math.min(1, cycle * 0.4),
    volume: size * (1 - leakOf(settings)) * (crowded ? (mode === 'closed' ? 0.65 : 0.9) : 1),
  }
}

/** Time constant of the way out, seconds. A jet has no valve: gas leaves only past the open end. */
export function exhaleTime({ mode, capped, crowded }: Settings) {
  if (mode === 'closed') return crowded ? 1.1 : 0.45
  return (capped ? 12 : 0.42) * (crowded ? (mode === 'jet' ? 16 : 6) : 1)
}

/** Share of the breath that reaches the right lung. */
export function rightShare({ mode, tip }: Settings) {
  if (tip === 'high' || tip === 'trachea') return 0.53
  // Side holes still open in the trachea serve the other lung when the circuit is closed;
  // a jet runs down the axis.
  const own = mode === 'closed' ? 0.66 : 0.92
  return tip === 'right' ? own : 1 - own
}

export function stepLungs(lungs: Lungs, settings: Settings, dt: number): Lungs {
  const breath = breathOf(settings)
  const phase = lungs.time % breath.cycle
  const inspiring = phase < breath.inspiration
  const right = rightShare(settings)
  const tau = exhaleTime(settings)
  const fast = settings.mode === 'high-frequency'
  const pressure = (lungs.left + lungs.right) / (2 * COMPLIANCE)
  // A full chest takes less of each breath.
  const room = clamp(1 - (pressure - 30) / 30, 0, 1)
  const inflow = inspiring ? (breath.volume / breath.inspiration) * room : 0
  const escape = settings.mode === 'closed' && inspiring ? 0 : 1 / tau
  const next = { ...lungs, time: lungs.time + dt }
  next.right = Math.max(0, lungs.right + dt * (inflow * right - lungs.right * escape))
  next.left = Math.max(0, lungs.left + dt * (inflow * (1 - right) - lungs.left * escape))
  next.flow = inspiring && inflow > 0 ? 1 : pressure > 1.2 ? -1 : 0
  const newBreath = Math.floor(next.time / breath.cycle) > Math.floor(lungs.time / breath.cycle)
  if (newBreath) {
    next.trapped = (next.left + next.right) / (2 * COMPLIANCE)
    // What moves in and out is what is not already sitting in the chest.
    const swing = (share: number, held: number) =>
      Math.max(
        0,
        breath.volume * share * room -
          held * (settings.capped && settings.mode !== 'closed' ? 0.6 : 0),
      )
    // Fast, small breaths hardly exceed the dead space: what they clear rises with the driving
    // pressure and falls with the rate.
    const minute = (share: number, held: number) =>
      fast
        ? 4.6 *
          (settings.drive / 25) *
          (120 / settings.rate) ** 0.35 *
          (1 - leakOf(settings)) *
          share *
          room
        : (Math.max(0, swing(share, held) - 62) * settings.rate) / 1000
    const blend = clamp(breath.cycle / 6, 0.02, 0.6)
    next.flowRight += (minute(right, lungs.right) - lungs.flowRight) * blend
    next.flowLeft += (minute(1 - right, lungs.left) - lungs.flowLeft) * blend
  }
  // Saturation follows how much lung is ventilated; trends are sped up about tenfold. Small, fast
  // jets of oxygen keep a lung saturated long before they clear its CO₂.
  const served = (flow: number, share: number) =>
    clamp(fast ? (breath.volume * share * room) / 28 : flow / 1.1, 0, 1)
  const ventilated = (served(next.flowLeft, 1 - right) + served(next.flowRight, right)) / 2
  const squeeze = clamp((next.trapped - 14) / 16, 0, 1)
  const goal = 58 + 40 * clamp(ventilated * 1.02, 0, 1) ** 0.75 - 14 * squeeze
  next.spo2 += (clamp(goal, 50, 99) - lungs.spo2) * Math.min(1, dt / (goal < lungs.spo2 ? 9 : 5))
  const total = Math.max(0.6, next.flowLeft + next.flowRight)
  const co2 = clamp((44 * 4.6) / total, 28, 110)
  next.co2 += (co2 - lungs.co2) * Math.min(1, dt / 14)
  return next
}

/** Runs the model without a screen, for tests and for reduced motion. */
export function settle(settings: Settings, seconds = 60, from: Lungs = REST_LUNGS) {
  let lungs = from
  for (let t = 0; t < seconds; t += 0.02) lungs = stepLungs(lungs, settings, 0.02)
  return lungs
}

export type Finding =
  | 'both'
  | 'leak-top'
  | 'leak-throat'
  | 'leak-holes'
  | 'leak-holes-jet'
  | 'one-lung'
  | 'one-lung-shared'
  | 'stacking'
  | 'slow-exit'
  | 'crowded'
  | 'few-breaths'
  | 'weak-jet'
  | 'small-breaths'

/** The one thing to notice about the present settings. */
export function findingOf(settings: Settings, lungs: Lungs): Finding {
  const { mode, capped, packed, tip, crowded, drive } = settings
  if (lungs.trapped > 16) return 'stacking'
  if (mode === 'closed' && !capped) return 'leak-top'
  if (tip === 'high') return mode === 'closed' ? 'leak-holes' : 'leak-holes-jet'
  if (tip !== 'trachea') return mode === 'closed' ? 'one-lung-shared' : 'one-lung'
  if (mode !== 'closed' && (capped || lungs.trapped > 6)) return 'slow-exit'
  if (mode === 'closed' && !packed) return 'leak-throat'
  if (lungs.co2 <= 58) return 'both'
  if (crowded) return 'crowded'
  if (mode === 'high-frequency') return 'small-breaths'
  if (mode === 'closed') return 'few-breaths'
  return drive < 45 ? 'weak-jet' : 'few-breaths'
}
