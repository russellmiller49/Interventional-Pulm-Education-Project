import type { Space } from './space'
import type { Anatomy, Open } from './anatomy'
import { add, clamp, distance, sub, unit, type Vec3 } from './vec'

/** A pass this near the lung pulls on it, mm. */
const CLOSE = 8

/** A sheet of fibrin across the pleural space, from the lung to the wall. */
export interface SeptumSpec {
  /** Height toward the head where it crosses the middle of the chest, mm. */
  y: number
  /** How much higher it stands at the front than at the back. */
  tilt: number
  /** How far it bellies, mm. */
  bulge: number
  seed: number
}

export interface Tear {
  p: Vec3
  r: number
  septum: number
}

/** Share of a septum that has to go before the rest of it comes down. */
export const OPENED = 0.12
/** Radius each pass of the closed forceps clears, mm. */
export const TEAR = { rigid: 16, flexible: 11 } as const

/** Height of a septum at x, z. `scene/tissue.ts` holds the same line of GLSL. */
export const septumHeight = ({ y, tilt, bulge, seed }: SeptumSpec, x: number, z: number) =>
  y + tilt * z + bulge * Math.sin(x / 23 + seed) * Math.cos(z / 27 + seed * 2)

/** Which pocket a point lies in, counted from the head. */
export function pocketAt(septa: SeptumSpec[], p: Vec3) {
  let k = 0
  for (const septum of septa) if (p[1] < septumHeight(septum, p[0], p[2])) k += 1
  return k
}

const AROUND = 72
const OUT = 12

/** The sheet as rows of points that run from the lung (or the middle) out to the wall. */
export function septumSheet(anatomy: Anatomy, septum: SeptumSpec, open: Open): Vec3[][] {
  const { lungCentre } = anatomy.info
  const at = (x: number, z: number): Vec3 => [x, septumHeight(septum, x, z), z]
  return Array.from({ length: AROUND + 1 }, (_, i) => {
    const angle = (i / AROUND) * Math.PI * 2
    const [cx, cz] = [Math.cos(angle), Math.sin(angle)]
    // From the wall inward, to the lung or the dome of the diaphragm.
    let outer = 0
    let inner = 0
    for (let r = 189; r > 0 && !inner; r -= 1.5) {
      const p = at(lungCentre[0] + cx * r, lungCentre[2] + cz * r)
      const free = anatomy.wall(p) < 0 && anatomy.lung(p, open) > 0
      if (free && !outer) outer = r
      if (!free && outer) inner = r
    }
    // A little into both surfaces, so no light shows at the edge.
    const from = Math.max(0, inner - 1)
    const to = outer ? outer + 3 : from
    return Array.from({ length: OUT + 1 }, (_, j) => {
      const r = from + ((to - from) * j) / OUT
      return at(lungCentre[0] + cx * r, lungCentre[2] + cz * r)
    })
  })
}

/** Fluid held in separate pockets, and the holes made in the septa between them. */
export class Pockets {
  tears: Tear[] = []
  /** Passes made against the lung, where a tear can go into it. */
  close = 0
  /** The scope has met a septum. */
  met = false

  /** Share of each septum that has gone. */
  readonly torn: number[]
  /** How far each septum has come down, 0 to 1. */
  readonly down: number[]
  /** Where the surface of each pocket is seen: at the very top until air can reach it. */
  readonly levels: number[]
  /** The pocket under the port. */
  home = 0
  private readonly real: number[]
  private open = 0
  private sealed = false
  private first: number[]
  private readonly basins: Space[]
  private readonly cells: { p: Vec3; area: number }[][]

  constructor(
    private readonly anatomy: Anatomy,
    readonly septa: SeptumSpec[],
    readonly ml: number[],
  ) {
    this.first = [...ml]
    this.basins = anatomy.spaces((p) => pocketAt(septa, p), ml.length)
    this.real = ml.map((v, k) => this.basins[k].level(v))
    this.levels = [...this.real]
    this.torn = septa.map(() => 0)
    this.down = septa.map(() => 0)
    this.cells = septa.map((septum) => {
      const rows = septumSheet(anatomy, septum, 0)
      return rows.slice(1).flatMap((row, i) =>
        row.slice(1).map((p, j) => ({
          p,
          area: distance(p, row[j]) * distance(p, rows[i][j + 1]),
        })),
      )
    })
  }

  at(p: Vec3) {
    return pocketAt(this.septa, p)
  }
  levelAt(p: Vec3) {
    return this.levels[this.at(p)]
  }
  /** The pocket that held most when the scope went in. */
  get largest() {
    return this.first.indexOf(Math.max(...this.first))
  }
  get total() {
    return this.ml.reduce((a, b) => a + b, 0)
  }

  private set(k: number, ml: number) {
    this.ml[k] = ml < 6 ? 0 : ml
    this.real[k] = this.basins[k].level(this.ml[k], this.open)
    this.show(k)
  }

  /** Air reaches a pocket through the port, or through a hole in every septum on the way to it. */
  private show(k: number) {
    let vented = !this.sealed
    for (let i = Math.min(k, this.home); i < Math.max(k, this.home); i += 1)
      if (!this.torn[i]) vented = false
    this.levels[k] = vented || !this.ml[k] ? this.real[k] : this.anatomy.info.origin[0]
  }

  /** Fits the fluid round a lung of this size. */
  settle(open: number, sealed: boolean) {
    this.open = open
    this.sealed = sealed
    this.ml.forEach((ml, k) => this.set(k, ml))
  }

  /** Fills every pocket to the wall round a lung of this size. */
  fill(open: number) {
    this.basins.forEach((basin, k) => {
      this.ml[k] = basin.capacity(open)
    })
    this.first = [...this.ml]
    this.settle(open, true)
  }

  /** Has this part of a septum been torn away? */
  gone(septum: number, p: Vec3, slack = 0) {
    return (
      this.down[septum] > 0.5 ||
      this.tears.some((t) => t.septum === septum && distance(t.p, p) < t.r - slack)
    )
  }

  /** The first whole septum between two points. */
  between(from: Vec3, to: Vec3, slack = 0): { septum: number; p: Vec3; distance: number } | null {
    const far = distance(from, to)
    if (far < 1e-3) return null
    const u = unit(sub(to, from))
    const steps = Math.ceil(far / 5)
    let last = from
    for (let i = 1; i <= steps; i += 1) {
      const p = add(from, u, (far * i) / steps)
      for (let k = 0; k < this.septa.length; k += 1) {
        const a = last[1] - septumHeight(this.septa[k], last[0], last[2])
        const b = p[1] - septumHeight(this.septa[k], p[0], p[2])
        if (a * b > 0) continue
        const met = add(last, sub(p, last), clamp(a / (a - b || 1)))
        if (!this.gone(k, met, slack)) return { septum: k, p: met, distance: distance(from, met) }
      }
      last = p
    }
    return null
  }

  tear(septum: number, p: Vec3, r: number) {
    if (this.anatomy.lung(p, 0) < CLOSE) this.close += 1
    this.tears = [...this.tears, { p, r, septum }]
    const cells = this.cells[septum]
    const all = cells.reduce((sum, { area }) => sum + area, 0)
    this.torn[septum] =
      cells.reduce((sum, cell) => sum + (this.gone(septum, cell.p) ? cell.area : 0), 0) / all
  }

  /** Has the way from one pocket to the other been opened wide? */
  joined(a: number, b: number) {
    for (let k = Math.min(a, b); k < Math.max(a, b); k += 1) if (this.torn[k] < OPENED) return false
    return true
  }

  drain(k: number, ml: number) {
    const before = this.ml[k]
    this.set(k, Math.max(0, before - ml))
    return before - this.ml[k]
  }

  /**
   * Fluid runs through a hole until its surface falls to the lowest edge of that hole. A septum
   * opened wide comes down, and the two pockets then drain as one.
   */
  flow(step: number) {
    this.septa.forEach((_, k) => {
      if (this.torn[k] >= OPENED && this.down[k] < 1) {
        const whole = this.down[k] <= 0.5
        this.down[k] = Math.min(1, this.down[k] + step / 1.8)
        if (whole && this.down[k] > 0.5) this.tears = [...this.tears]
      }
      const lip =
        this.down[k] > 0.5
          ? 999
          : Math.max(...this.tears.filter((t) => t.septum === k).map((t) => t.p[0] + t.r * 0.6))
      const { real } = this
      const [high, low] = real[k] < real[k + 1] ? [k, k + 1] : [k + 1, k]
      const head = Math.min(real[low], lip) - real[high]
      if (!(head > 0.6) || this.ml[high] <= 0) return
      const spare = this.ml[high] - this.basins[high].volume(real[high] + head, this.open)
      const run = Math.min(spare * 0.5, 260 * step * clamp(head / 12, 0.1, 1))
      this.set(high, this.ml[high] - run)
      this.set(low, this.ml[low] + run)
    })
  }
}
