import { clamp } from '../airway/space'

/**
 * Heat and cold in a block of airway wall under one spot of contact, worked out as it happens.
 * The field is round about the axis of the instrument: `r` runs outward and `z` down, in mm.
 *
 * Heat moves by conduction, water boils at 100 °C and freezes at 0 °C, blood in the artery stays
 * at 37 °C and carries heat away. Tissue death follows the Arrhenius rate for burns, or reaches
 * the lethal cold of -40 °C. The share of the generator's power that enters the tissue is set so
 * that the depths agree with the published ones (see `energies`).
 */
/** Size of one cell of the grid, mm, and the number of cells outward and down. */
export const CELL = 0.25
export const NR = 44
export const NZ = 60
const BODY = 37
const DIFFUSION = 0.135 // mm²/s
const HEAT = 3.7e-3 // J per mm³ and °C
/** Latent heat as the rise of temperature the same energy would give. */
const STEAM = 440
const ICE = 68

export type Energy = 'cautery' | 'argon' | 'ndyag' | 'cryo'

export interface Layers {
  /** Tumor lying on the wall, mm. */
  tumor: number
}
/** Depth of each layer of the wall below its own surface, mm. */
export const wallLayers = {
  mucosa: 0,
  cartilage: 1.2,
  outside: 3,
  artery: 5.2,
  blood: 6.1,
} as const
export type LayerId = 'tumor' | keyof typeof wallLayers

export function layerAt(depth: number, tumor: number): LayerId {
  const d = depth - tumor
  if (d < 0) return 'tumor'
  if (d < wallLayers.cartilage) return 'mucosa'
  if (d < wallLayers.outside) return 'cartilage'
  if (d < wallLayers.artery) return 'outside'
  if (d < wallLayers.blood) return 'artery'
  return 'blood'
}

const temperature = (h: number) => {
  if (h > 100) return h < 100 + STEAM ? 100 : h - STEAM
  if (h >= 0) return h
  return h > -ICE ? (h / ICE) * 2 : -2 + (h + ICE) * 2
}

export class ThermalBlock {
  /** Energy content as °C, so that boiling and freezing take their time. */
  private h = new Float32Array(NR * NZ).fill(BODY)
  private next = new Float32Array(NR * NZ)
  private warm = new Float32Array(NR * NZ).fill(BODY)
  private injury = new Float32Array(NR * NZ)
  /** 1 where tissue has turned to vapor. */
  readonly gone = new Uint8Array(NR * NZ)
  /** Highest energy content reached, for charring. */
  readonly peak = new Float32Array(NR * NZ).fill(BODY)
  /** Depth of tissue vaporized under each ring, in cells. */
  readonly floor = new Uint8Array(NR)
  seconds = 0
  onTime = 0
  /** Steam has burst out from under the surface. */
  popped = false

  constructor(readonly layers: Layers) {}

  temperatureAt(i: number, k: number) {
    return this.warm[k * NR + i]
  }
  /** Share of cells killed, 0 to 1. */
  deadAt(i: number, k: number) {
    return 1 - Math.exp(-this.injury[k * NR + i])
  }

  private source(energy: Energy, power: number, i: number, k: number) {
    const r = (i + 0.5) * CELL
    const z = (k - this.floor[i] + 0.5) * CELL
    if (z < 0) return 0
    if (energy === 'cautery') {
      const a = 0.8
      const d2 = r * r + z * z + a * a
      // The electrode has to warm up, and warm tissue conducts better.
      const rise = 0.3 + 0.9 * clamp(this.onTime / 5) ** 2
      return (power * 0.066 * rise * 2 * a) / (Math.PI ** 2 * d2 * d2)
    }
    if (energy === 'argon') {
      // The arc leaves tissue that has dried and jumps to wet tissue beside it.
      const wet = 1 - clamp((this.h[k * NR + i] - 160) / 160)
      const spread = 2.1
      return (
        ((power * 0.2 * wet) / (Math.PI * spread ** 2 * 0.45)) *
        Math.exp(-((r / spread) ** 2) - z / 0.45)
      )
    }
    // Nd:YAG light scatters deep into pale tissue; char on the surface holds it back.
    const char = this.peak[this.floor[i] * NR + i] > 600 ? 0.5 : 1
    const spread = 1.5 + 0.22 * z
    const deep = 3.4
    return (
      ((power * 0.52 * char) / (Math.PI * spread ** 2 * deep)) *
      Math.exp(-((r / spread) ** 2) - z / deep)
    )
  }

  /** Moves the clock on. `power` in watts; for the cryoprobe, 1 is on and 0 is off. */
  step(seconds: number, energy: Energy, power: number) {
    const frozen = energy === 'cryo'
    const dt = 0.01
    const n = Math.max(1, Math.round(seconds / dt))
    const { tumor } = this.layers
    const artery = Math.round((tumor + wallLayers.blood) / CELL)
    for (let s = 0; s < n; s += 1) {
      const { h, next, warm } = this
      for (let c = 0; c < h.length; c += 1) warm[c] = temperature(h[c])
      for (let k = 0; k < NZ; k += 1)
        for (let i = 0; i < NR; i += 1) {
          const c = k * NR + i
          if (this.gone[c]) {
            next[c] = BODY
            continue
          }
          if (k >= artery) {
            next[c] = BODY
            continue
          }
          const t = warm[c]
          const conduct = (other: number) => ((t < -1 ? 4.2 : 1) + (warm[other] < -1 ? 4.2 : 1)) / 2
          const inner = i > 0 ? c - 1 : c
          const outer = i < NR - 1 ? c + 1 : c
          const up = k > 0 && !this.gone[c - NR] ? c - NR : c
          const down = k < NZ - 1 ? c + NR : c
          const ri = i / (i + 0.5)
          const ro = (i + 1) / (i + 0.5)
          const flow =
            ri * conduct(inner) * (warm[inner] - t) +
            ro * conduct(outer) * (warm[outer] - t) +
            conduct(up) * (warm[up] - t) +
            conduct(down) * (warm[down] - t)
          let e = h[c] + ((dt * DIFFUSION) / CELL ** 2) * flow
          e += dt * 0.012 * (BODY - t) * (t > 0 && t < 60 ? 1 : 0)
          // Gas and evaporation cool the surface.
          if (up === c && t > 37) e -= dt * (energy === 'ndyag' ? 0.9 : 0.25) * (t - 25)
          if (power > 0 && !frozen) e += (dt * this.source(energy, power, i, k)) / HEAT
          next[c] = e
        }
      if (frozen && power > 0)
        for (let i = 0; i * CELL < 1.2; i += 1)
          for (let k = 0; k < 4; k += 1) next[k * NR + i] = Math.min(next[k * NR + i], -ICE - 37)
      this.h = next
      this.next = h
      this.seconds += dt
      if (power > 0) this.onTime += dt
      this.settle(dt, energy)
    }
    for (let c = 0; c < this.h.length; c += 1) this.warm[c] = temperature(this.h[c])
  }

  private settle(dt: number, energy: Energy) {
    const { h, injury, peak } = this
    for (let c = 0; c < h.length; c += 1) {
      const t = temperature(h[c])
      if (t > 43) injury[c] += dt * Math.exp(225.98 - 75535 / (Math.min(t, 100) + 273.15))
      else if (t < -20) injury[c] += dt * (t < -40 ? 0.9 : 0.05)
      if (h[c] > peak[c]) peak[c] = h[c]
    }
    if (energy === 'cryo') return
    for (let i = 0; i < NR; i += 1) {
      const top = this.floor[i]
      if (top < NZ && h[top * NR + i] > 100 + STEAM + 220) {
        this.gone[top * NR + i] = 1
        this.floor[i] += 1
      }
    }
    if (energy === 'ndyag' && !this.popped) {
      // Steam trapped under a cooler surface.
      const surface = this.floor[0]
      for (let k = surface + 4; k < NZ; k += 1) if (h[k * NR] > 270) this.popped = true
    }
  }

  /** Where a value running down the axis falls below its limit, mm, between cell middles. */
  private edge(value: (k: number) => number, limit: number) {
    let last = -1
    for (let k = 0; k < NZ; k += 1) if (value(k) > limit) last = k
    if (last < 0 || last === NZ - 1) return Math.max(0, last) * CELL
    const a = value(last)
    const b = value(last + 1)
    return (last + 0.5 + (a - limit) / (a - b || 1)) * CELL
  }
  /** Depth of dead tissue under the instrument, mm from the original surface. */
  get deadDepth() {
    return this.edge((k) => (this.gone[k * NR] ? 1 : this.deadAt(0, k)), 0.63)
  }
  get iceDepth() {
    return this.edge((k) => -this.warm[k * NR], 1)
  }
  get deadWidth() {
    let width = 0
    for (let i = 0; i < NR; i += 1)
      if (this.floor[i] > 0 || this.deadAt(i, this.floor[i]) > 0.63) width = (i + 1) * CELL * 2
    return width
  }
  get hottest() {
    return this.warm.reduce((a, b) => Math.max(a, b), -100)
  }
  get coldest() {
    return this.warm.reduce((a, b) => Math.min(a, b), 100)
  }
}
