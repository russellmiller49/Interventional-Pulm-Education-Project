import { clamp, smoothstep } from '../airway/space'

export type Position = 'back' | 'left' | 'right'
export type Isolation = 'none' | 'blocker' | 'tube'

/** Blood in each lung as a share of what floods it, saturation, and seconds since it began. */
export interface Flood {
  t: number
  left: number
  right: number
  spo2: number
}
export const freshFlood: Flood = { t: 0, left: 0.06, right: 0, spo2: 97 }

/** mL each second from the left lower lobe, and mL that flood one lung. */
const BLEED = 2.4
const LUNG = 520
/** Share of the blood that runs over the carina, by position. */
const SPILL: Record<Position, number> = { back: 0.45, left: 0.07, right: 0.92 }

export interface Handling {
  position: Position
  isolation: Isolation
  suction: boolean
}

/** Share of the blood that reaches the right lung now. */
export function spillOf(left: number, { position, isolation, suction }: Handling) {
  if (isolation !== 'none') return 0
  const over = SPILL[position] + (1 - SPILL[position]) * 0.8 * smoothstep(0.6, 1, left)
  return over * (suction ? 0.6 : 1)
}

/** What the open lung can keep up on pure oxygen. */
export function saturationOf(left: number, right: number) {
  const open = 0.45 * (1 - left) + 0.55 * (1 - right)
  return open > 0.55
    ? 91 + (8 * (open - 0.55)) / 0.45
    : Math.max(35, 91 - 78 * ((0.55 - open) / 0.55) ** 1.3)
}

export function flow(now: Flood, handling: Handling, seconds: number): Flood {
  const spill = spillOf(now.left, handling)
  // A blocker holds pressure at the source, so little more comes.
  const rate = (handling.isolation === 'blocker' ? 0.25 : 1) * BLEED
  const removed = handling.suction && handling.isolation !== 'blocker' ? 0.3 : 0
  const left = clamp(now.left + (rate * (1 - spill) * (1 - removed) * seconds) / LUNG)
  const right = clamp(now.right + (rate * spill * seconds) / LUNG)
  const goal = saturationOf(left, right)
  return {
    t: now.t + seconds,
    left,
    right,
    spo2: goal + (now.spo2 - goal) * Math.exp(-seconds / 25),
  }
}
