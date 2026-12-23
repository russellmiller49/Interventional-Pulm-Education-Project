/** How far the diaphragm travels in one breath, and how fast. */
export interface Breathing {
  readonly ratePerMin: number
  readonly excursionMm: number
}

export type BreathMode = 'quiet' | 'deep' | 'hold'

export const BREATHING: Record<Exclude<BreathMode, 'hold'>, Breathing> = {
  quiet: { ratePerMin: 14, excursionMm: 13 },
  deep: { ratePerMin: 9, excursionMm: 26 },
}

/** 0 at end expiration, 1 at end inspiration: a quicker breath in, a slower one out, then a rest. */
export function breathPhase(cycle: number): number {
  const t = cycle - Math.floor(cycle)
  const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x)
  if (t < 0.36) return ease(t / 0.36)
  if (t < 0.84) return 1 - ease((t - 0.36) / 0.48)
  return 0
}

/** Ventricular contraction, 0 to 1. */
export function beatPhase(timeS: number, bpm = 76): number {
  const t = (timeS * bpm) / 60
  const p = t - Math.floor(t)
  const ease = (x: number) => x * x * (3 - 2 * x)
  if (p < 0.08) return 0
  if (p < 0.3) return ease((p - 0.08) / 0.22)
  if (p < 0.52) return 1 - ease((p - 0.3) / 0.22)
  return 0
}

/** Carries the breath across changes of rate and through a hold without a jump. */
export class BreathClock {
  private cycle = 0
  private amplitude = BREATHING.quiet.excursionMm

  advance(seconds: number, mode: BreathMode): number {
    if (mode !== 'hold') {
      const target = BREATHING[mode]
      this.cycle += (seconds * target.ratePerMin) / 60
      this.amplitude += (target.excursionMm - this.amplitude) * Math.min(1, seconds * 1.5)
    }
    return this.amplitude * breathPhase(this.cycle)
  }
}
