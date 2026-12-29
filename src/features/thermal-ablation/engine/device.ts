export type DeviceKind = 'pacemaker' | 'icd'
export type Plan = 'none' | 'magnet' | 'program'
export interface DeviceSetup {
  kind: DeviceKind
  /** No heartbeat of the patient's own to fall back on. */
  dependent: boolean
  plan: Plan
}

/** Continuous noise that a defibrillator takes for fibrillation and treats, s. */
export const DETECT = 7
const HISTORY = 12
const RATE = 100

export interface Sample {
  t: number
  ecg: number
  pulse: number
}

const bump = (t: number, at: number, width: number) => Math.exp(-(((t - at) / width) ** 2))

/** A heart, an implanted device and the noise of cautery on its lead. */
export class DeviceSim {
  t = 0
  noise = 0
  shocks = 0
  shockAt = -99
  /** Longest time without a beat, s. */
  pause = 0
  samples: Sample[] = []
  private beats: { t: number; paced: boolean }[] = []
  private due = 0.2
  constructor(public setup: DeviceSetup) {}

  get asynchronous() {
    const { kind, plan, dependent } = this.setup
    return (plan === 'magnet' && kind === 'pacemaker') || (plan === 'program' && dependent)
  }
  get treats() {
    return this.setup.kind === 'icd' && this.setup.plan === 'none'
  }
  get lastBeat() {
    return this.beats[this.beats.length - 1]?.t ?? 0
  }

  step(dt: number, on: boolean) {
    for (let left = dt; left > 1e-6; left -= 1 / RATE) this.tick(Math.min(left, 1 / RATE), on)
  }

  private tick(dt: number, on: boolean) {
    this.t += dt
    const { t } = this
    this.noise = on ? this.noise + dt : Math.max(0, this.noise - dt)
    if (this.treats && this.noise > DETECT) {
      this.noise = 0
      this.shocks += 1
      this.shockAt = t
    }
    const fixed = this.asynchronous
    const inhibited = on && !fixed && this.setup.dependent
    const every = fixed ? 0.7 : this.setup.dependent ? 1 : 0.82
    if (inhibited) this.due = Math.max(this.due, t + 0.6)
    if (t >= this.due) {
      this.beats.push({ t, paced: fixed || this.setup.dependent })
      if (this.beats.length > 30) this.beats.shift()
      this.due = t + every
    }
    this.pause = Math.max(this.pause, t - this.lastBeat)
    let ecg = 0
    let pulse = 0.06
    for (const beat of this.beats) {
      const s = t - beat.t
      if (s > 1.6) continue
      if (beat.paced)
        ecg +=
          1.5 * bump(s, 0.012, 0.008) -
          0.9 * bump(s, 0.09, 0.035) +
          0.5 * bump(s, 0.17, 0.04) +
          0.35 * bump(s, 0.38, 0.07)
      else
        ecg +=
          0.12 * bump(s, 0.02, 0.03) +
          1.1 * bump(s, 0.14, 0.014) -
          0.25 * bump(s, 0.17, 0.014) +
          0.28 * bump(s, 0.38, 0.06)
      pulse += 0.9 * bump(s, 0.36, 0.085) + 0.38 * bump(s, 0.58, 0.1) + 0.12 * bump(s, 0.8, 0.14)
    }
    if (on) {
      const wild = Math.sin(t * 913.7) * 0.5 + Math.sin(t * 1531.1 + 2) * 0.5
      ecg = ecg * 0.4 + wild * 1.25
    }
    const jolt = t - this.shockAt
    if (jolt < 0.5) ecg = 2.2 * Math.exp(-jolt * 9) * Math.cos(jolt * 14)
    this.samples.push({ t, ecg, pulse })
    while (this.samples[0].t < t - HISTORY) this.samples.shift()
  }
}

export interface DeviceState {
  t: number
  shocks: number
  noise: number
  /** Time since the last heartbeat, and the longest gap so far, s. */
  since: number
  pause: number
}
export const deviceState = (sim: DeviceSim): DeviceState => ({
  t: sim.t,
  shocks: sim.shocks,
  noise: sim.noise,
  since: sim.t - sim.lastBeat,
  pause: sim.pause,
})
export const WINDOW = HISTORY
