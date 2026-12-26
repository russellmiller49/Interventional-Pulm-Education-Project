import { clamp } from '@/features/therapeutic-bronchoscopy/airway/space'
import { wallLayers } from '@/features/therapeutic-bronchoscopy/tissue/thermal'

/**
 * Heat in a block of airway wall, worked out as it happens. The block is cut through the middle of
 * the instrument: `x` runs across the cut face, `y` away from it and `z` down, in mm. The
 * instrument can move along the face.
 *
 * Heat moves by conduction, water boils at 100 °C, blood in the artery stays at 37 °C, and tissue
 * dies at the Arrhenius rate for burns. These are the constants of the therapeutic bronchoscopy
 * wall, so the same treatment reaches the same depth in both modules.
 */
export const CELL = 0.3
export const NX = 74
export const NY = 26
export const NZ = 50
export const HALF_WIDTH = (NX * CELL) / 2
export const THICK = NY * CELL
export const DEPTH = NZ * CELL
const COLUMNS = NX * NY
const COUNT = COLUMNS * NZ

const BODY = 37
const DIFFUSION = 0.135 // mm²/s
export const HEAT = 3.7e-3 // J per mm³ and °C
/** Latent heat of water as the rise of temperature the same energy would give. */
export const STEAM = 440
/** Energy content at which a cell has turned to vapor. */
const GONE = 100 + STEAM + 220
/** Energy content at which the surface has charred: 160 °C on average over a cell, more on top. */
export const CHAR = 600
const DT = 0.02
/**
 * Share of the light entering tissue that stays as heat. Smoke, cooling gas and the whitening of
 * cooked tissue take the rest. A balance between two reports: 30 to 40 W from 3 mm chars and
 * vaporizes tumor within a second or two (Cavaliere 2000), and 20 W reached 1.8 mm after 1 s and
 * 2.6 mm after 2 s in dog trachea (Tong 2017). This share gives 2.4 and 3.3 mm there.
 */
export const KEPT = 0.3
/** How much the radius of a fiber's beam grows per mm. */
export const OPENS = 0.096
/** Radius of the hole that a burst of steam leaves, mm. */
const BURST = 1.5

/** Energy content to temperature: boiling holds it at 100 °C. */
export const temperature = (h: number) => (h <= 100 ? h : h < 100 + STEAM ? 100 : h - STEAM)

/** Light entering from above. */
export interface Light {
  kind: 'light'
  power: number
  /** Radius that holds 86% of the beam at the surface, mm. */
  spot: number
  /** Share of the light that enters intact tissue. */
  enters: number
  /** Depth over which it falls to 37%, mm; in tissue, and in blood lying on it. */
  reach: number
  bloodReach: number
  /** Sideways spread of the light per mm of depth. */
  scatter: number
}
/** A metal electrode touching the tissue. */
export interface Contact {
  kind: 'contact'
  /** Watts that heat the tissue as current passes through it. */
  current: number
  /** Watts that arrive as sparks and heat a thin skin of tissue. */
  spark: number
  radius: number
}
/** Ionized argon between a probe and the tissue. */
export interface Plasma {
  kind: 'plasma'
  power: number
  /** Radius of the patch the arcs can reach, mm. */
  spread: number
}
export type Source = Light | Contact | Plasma

export interface BlockOptions {
  /** Tumor lying on the wall, mm. */
  tumor: number
  /** Blood lying on the surface, mm. */
  film?: number
}

export class HeatBlock {
  /** Energy content as °C, so that boiling takes its time. */
  private h = new Float32Array(COUNT).fill(BODY)
  private next = new Float32Array(COUNT)
  readonly warm = new Float32Array(COUNT).fill(BODY)
  private injury = new Float32Array(COUNT)
  readonly peak = new Float32Array(COUNT).fill(BODY)
  /** Cells vaporized under each place on the surface. */
  readonly floor = new Uint8Array(COLUMNS)
  /** Blood on each place, mm, and the energy it has taken up, J per mm². */
  readonly film = new Float32Array(COLUMNS)
  private filmHeat = new Float32Array(COLUMNS)
  /** Char on each place, 0 to 1. */
  readonly char = new Float32Array(COLUMNS)
  seconds = 0
  onTime = 0
  /** Energy sent into the block, J. */
  joules = 0
  /** Where steam has burst out from under the surface. */
  popped: { x: number; depth: number } | null = null
  readonly tumor: number
  private spare = 0

  constructor({ tumor, film = 0 }: BlockOptions) {
    this.tumor = tumor
    this.film.fill(film)
  }

  /** Column under a place on the cut face. */
  column(x: number, y = 0) {
    const i = Math.round(clamp((x + HALF_WIDTH) / CELL - 0.5, 0, NX - 1))
    const j = Math.round(clamp(y / CELL - 0.5, 0, NY - 1))
    return j * NX + i
  }
  /** Share of cells killed, 0 to 1. */
  dead(cell: number) {
    return 1 - Math.exp(-this.injury[cell])
  }
  isGone(i: number, j: number, k: number) {
    return k < this.floor[j * NX + i]
  }
  /** How far the surface under an instrument has dried, 0 to 1. */
  dryness(x: number, radius: number) {
    let sum = 0
    let n = 0
    this.near(x, radius, (column, d) => {
      const c = this.floor[column] * COLUMNS + column
      if (d > radius || c >= COUNT) return
      sum += clamp((this.h[c] - 130) / 260)
      n += 1
    })
    return n ? sum / n : 0
  }

  private near(x: number, reach: number, visit: (column: number, d: number) => void) {
    const from = Math.max(0, Math.floor((x - reach + HALF_WIDTH) / CELL))
    const to = Math.min(NX - 1, Math.ceil((x + reach + HALF_WIDTH) / CELL))
    const back = Math.min(NY - 1, Math.ceil(reach / CELL))
    for (let j = 0; j <= back; j += 1)
      for (let i = from; i <= to; i += 1) {
        const d = Math.hypot((i + 0.5) * CELL - HALF_WIDTH - x, (j + 0.5) * CELL)
        if (d <= reach) visit(j * NX + i, d)
      }
  }

  /** Moves the clock on. The instrument is at `x`; no source means the pedal is up. */
  step(seconds: number, source: Source | null, x = 0) {
    this.spare += seconds
    while (this.spare >= DT) {
      this.spare -= DT
      this.conduct()
      if (source) {
        this.onTime += DT
        this.fire(source, x)
      }
      this.settle(source)
      this.seconds += DT
    }
  }

  private conduct() {
    const { h, next, warm, floor } = this
    const artery = Math.round((this.tumor + wallLayers.blood) / CELL)
    const rate = (DT * DIFFUSION) / CELL ** 2
    for (let c = 0; c < COUNT; c += 1) warm[c] = temperature(h[c])
    for (let k = 0; k < NZ; k += 1)
      for (let j = 0; j < NY; j += 1)
        for (let i = 0; i < NX; i += 1) {
          const column = j * NX + i
          const c = k * COLUMNS + column
          const top = floor[column]
          if (k < top || k >= artery) {
            next[c] = BODY
            continue
          }
          const t = warm[c]
          let flow = 0
          if (i > 0 && k >= floor[column - 1]) flow += warm[c - 1] - t
          if (i < NX - 1 && k >= floor[column + 1]) flow += warm[c + 1] - t
          if (j > 0 && k >= floor[column - NX]) flow += warm[c - NX] - t
          if (j < NY - 1 && k >= floor[column + NX]) flow += warm[c + NX] - t
          if (k > top) flow += warm[c - COLUMNS] - t
          if (k < NZ - 1) flow += warm[c + COLUMNS] - t
          let e = h[c] + rate * flow
          if (t > BODY && t < 60) e += DT * 0.012 * (BODY - t)
          // Air and evaporation cool the surface.
          if (k === top && t > BODY) e -= DT * 0.3 * (t - 25)
          next[c] = e
        }
    this.h = next
    this.next = h
  }

  private fire(source: Source, x: number) {
    const { h, floor } = this
    if (source.kind === 'light') {
      this.joules += source.power * DT
      const { spot, scatter, reach } = source
      // Most light is gone within four times its reach.
      const last = Math.min(NZ, Math.ceil((reach * 4) / CELL) + 1)
      const wide = spot * 1.6 + scatter * reach * 3
      this.near(x, wide, (column, r) => {
        const surface = this.atSurface(source, column, r)
        if (surface <= 0 && scatter === 0) return
        const top = floor[column]
        // The beam goes on opening inside a crater, and smoke in it takes some of the light.
        const sunk = top * CELL
        const waist = ((spot + sunk * OPENS) * (spot + sunk * OPENS)) / 2
        const clear = Math.exp(-sunk / 6)
        for (let n = 0; n < last && top + n < NZ; n += 1) {
          const z = (n + 0.5) * CELL
          const s2 = waist + (scatter * z) ** 2
          const profile = Math.exp(-(r * r) / s2) / (Math.PI * s2)
          const share = Math.exp((-n * CELL) / reach) - Math.exp((-(n + 1) * CELL) / reach)
          const shade = this.shade(source, column)
          h[(top + n) * COLUMNS + column] +=
            (DT * source.power * source.enters * shade * clear * profile * share) / (CELL * HEAT)
        }
      })
      return
    }
    if (source.kind === 'contact') {
      const { current, spark, radius: a } = source
      this.joules += (current + spark) * DT
      const top = floor[this.column(x)]
      this.near(x, a * 5, (column, r) => {
        const own = floor[column]
        for (let k = own; k < Math.min(NZ, own + 26); k += 1) {
          const z = Math.max(0, (k - top + 0.5) * CELL)
          const d2 = r * r + z * z + a * a
          let q = (current * 2 * a) / (Math.PI ** 2 * d2 * d2)
          if (k === own) q += (spark * Math.exp(-((r / a) ** 2))) / (Math.PI * a * a * CELL)
          h[k * COLUMNS + column] += (DT * q) / HEAT
        }
      })
      return
    }
    // Arcs share the current between the places that are still wet.
    this.joules += source.power * DT
    const { spread } = source
    let total = 0
    const wet = (column: number, r: number) => {
      const c = floor[column] * COLUMNS + column
      return (1 - clamp((h[c] - 160) / 160)) * Math.exp(-((r / spread) ** 2))
    }
    this.near(x, spread * 2.2, (column, r) => {
      total += wet(column, r) * CELL * CELL * 2
    })
    // Where everything has dried, the arcs starve instead of digging.
    const area = Math.max(total, 0.45 * Math.PI * spread * spread)
    this.near(x, spread * 2.2, (column, r) => {
      const w = wet(column, r) / area
      for (let n = 0; n < 6 && floor[column] + n < NZ; n += 1) {
        const share = Math.exp((-n * CELL) / 0.45) - Math.exp((-(n + 1) * CELL) / 0.45)
        h[(floor[column] + n) * COLUMNS + column] += (DT * source.power * w * share) / (CELL * HEAT)
      }
    })
  }

  /** Light that blood and char on a place let through. */
  private shade(light: Light, column: number) {
    const film = this.film[column]
    return (film > 0 ? Math.exp(-film / light.bloodReach) : 1) * (1 - 0.8 * this.char[column])
  }
  /** Heats what lies on the surface. Returns the intensity there, W per mm². */
  private atSurface(light: Light, column: number, r: number) {
    const s2 = (light.spot * light.spot) / 2
    const intensity = (light.power * Math.exp(-(r * r) / s2)) / (Math.PI * s2)
    if (intensity < 1e-3) return intensity
    const film = this.film[column]
    const taken = film > 0 ? intensity * (1 - Math.exp(-film / light.bloodReach)) : 0
    if (taken > 0) {
      // Blood cooks, dries and leaves a dark crust.
      this.filmHeat[column] += taken * DT
      if (this.filmHeat[column] > film * 2.4) {
        this.film[column] = 0
        this.char[column] = Math.min(1, this.char[column] + 0.35 + 0.5 * film)
      }
    }
    const char = this.char[column]
    if (char > 0) {
      const c = this.floor[column] * COLUMNS + column
      if (c < COUNT) this.h[c] += (DT * (intensity - taken) * 0.8 * char * KEPT) / (CELL * HEAT)
    }
    return intensity
  }

  private settle(source: Source | null) {
    const { h, injury, peak, floor, char } = this
    for (let c = 0; c < COUNT; c += 1) {
      const e = h[c]
      if (e > 43) {
        const t = temperature(e)
        injury[c] += DT * Math.exp(225.98 - 75535 / (Math.min(t, 100) + 273.15))
        if (e > peak[c]) peak[c] = e
      }
    }
    for (let column = 0; column < COLUMNS; column += 1) {
      const top = floor[column]
      const c = top * COLUMNS + column
      if (c >= COUNT) continue
      if (h[c] > GONE && top < NZ - 1) {
        // What is left beneath keeps some of the crust.
        floor[column] += 1
        char[column] = Math.min(1, char[column] + 0.06)
      } else if (h[c] > CHAR) char[column] = Math.min(1, char[column] + DT * 1.4)
    }
    if (this.popped || source?.kind !== 'light' || source.reach < 1) return
    // Steam trapped under a cooler surface.
    let best = { i: 0, k: 0, h: 270 }
    for (let i = 0; i < NX; i += 1)
      for (let k = floor[i] + 4; k < NZ; k += 1) {
        const e = h[k * COLUMNS + i]
        if (e > best.h && e > h[floor[i] * COLUMNS + i]) best = { i, k, h: e }
      }
    if (best.k > 0) this.burst((best.i + 0.5) * CELL - HALF_WIDTH, best.k - floor[best.i])
  }

  /** Steam throws out the tissue that covered it. */
  private burst(x: number, cells: number) {
    this.popped = { x, depth: cells * CELL }
    this.near(x, BURST, (column, r) => {
      const hole = Math.round(cells * (1 - (r / BURST) ** 2))
      this.floor[column] = Math.min(NZ - 1, this.floor[column] + hole)
    })
  }

  /** Depth of dead or missing tissue under a place on the cut face, mm from the first surface. */
  depthAt(x: number) {
    const column = this.column(x)
    let last = -1
    const value = (k: number) => (k < this.floor[column] ? 1 : this.dead(k * COLUMNS + column))
    for (let k = 0; k < NZ; k += 1) if (value(k) > 0.63) last = k
    if (last < 0) {
      // Less than half of the first cell: read it from how far that cell has gone.
      return (value(0) / 0.63) * 0.5 * CELL
    }
    if (last === NZ - 1) return DEPTH
    const a = value(last)
    const b = value(last + 1)
    return (last + 0.5 + (a - 0.63) / (a - b || 1)) * CELL
  }
  /** Depth of the crater, mm. */
  craterAt(x: number) {
    return this.floor[this.column(x)] * CELL
  }
  /** Deepest dead tissue anywhere along the cut face. */
  get deepest() {
    let depth = 0
    for (let i = 0; i < NX; i += 1)
      depth = Math.max(depth, this.depthAt((i + 0.5) * CELL - HALF_WIDTH))
    return depth
  }
  /** Deepest crater along the cut face, mm. */
  get deepestCrater() {
    let cells = 0
    for (let i = 0; i < NX; i += 1) cells = Math.max(cells, this.floor[i])
    return cells * CELL
  }
  /** Length of surface that has died along the cut face, mm. */
  get width() {
    let cells = 0
    for (let i = 0; i < NX; i += 1) if (this.floor[i] > 0 || this.dead(i) > 0.63) cells += 1
    return cells * CELL
  }
  /** Share of the surface between two places that has been coagulated or removed. */
  covered(from: number, to: number, back = 3) {
    let done = 0
    let all = 0
    for (let j = 0; j * CELL < back; j += 1)
      for (let i = 0; i < NX; i += 1) {
        const x = (i + 0.5) * CELL - HALF_WIDTH
        if (x < from || x > to) continue
        const column = j * NX + i
        all += 1
        if (this.floor[column] > 0 || this.dead(column) > 0.63) done += 1
      }
    return all ? done / all : 0
  }
  /** Tissue turned to vapor, mm³, both sides of the cut. */
  get removed() {
    let cells = 0
    for (let c = 0; c < COLUMNS; c += 1) cells += this.floor[c]
    return cells * CELL ** 3 * 2
  }
  /** How black the surface is under the tip, 0 to 1. */
  charUnder(x: number) {
    return this.char[this.column(x)]
  }
  /** Share of a stretch of surface that is black. */
  charred(from = -HALF_WIDTH, to = HALF_WIDTH, back = 2) {
    let sum = 0
    let all = 0
    for (let j = 0; j * CELL < back; j += 1)
      for (let i = 0; i < NX; i += 1) {
        const x = (i + 0.5) * CELL - HALF_WIDTH
        if (x < from || x > to) continue
        all += 1
        sum += this.char[j * NX + i] > 0.4 ? 1 : 0
      }
    return all ? sum / all : 0
  }
  get hottest() {
    let t = 0
    for (let c = 0; c < COUNT; c += 1) if (this.warm[c] > t) t = this.warm[c]
    return t
  }
  /** Temperature of the surface under a place, °C. */
  surfaceAt(x: number) {
    const column = this.column(x)
    return temperature(this.h[Math.min(NZ - 1, this.floor[column]) * COLUMNS + column])
  }
}
