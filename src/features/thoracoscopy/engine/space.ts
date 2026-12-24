import { clamp, mix } from './vec'

/** Lung sizes at which the room around the lung is measured, 0 fallen to 1 full. */
export const SIZES = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.75, 1]

/** The room for fluid and air around the lung, or in one part of it. */
export class Space {
  constructor(
    private readonly x0: number,
    private readonly spacing: number,
    /** mm³ at or below each x plane, for each lung size. */
    private readonly planes: Float64Array[],
  ) {}

  /** Reads a value between two of the measured lung sizes. */
  private between(open: number, read: (planes: Float64Array) => number) {
    let i = 0
    while (i < SIZES.length - 2 && SIZES[i + 1] < open) i += 1
    const t = clamp((open - SIZES[i]) / (SIZES[i + 1] - SIZES[i]))
    const a = read(this.planes[i])
    return t ? mix(a, read(this.planes[i + 1]), t) : a
  }

  /** mL the space holds with the lung this size. */
  capacity(open = 0) {
    return this.between(open, (planes) => planes[0]) / 1000
  }

  /** mL of fluid when its surface stands at x = level. */
  volume(level: number, open = 0) {
    return (
      this.between(open, (planes) => {
        const s = clamp((level - this.x0) / this.spacing, 0, planes.length - 1.001)
        const i = Math.floor(s)
        return mix(planes[i], planes[i + 1], s - i)
      }) / 1000
    )
  }

  /** Where the surface of this many mL stands. A full space has its surface at the very top. */
  level(ml: number, open = 0) {
    const last = this.planes[0].length
    if (ml <= 0) return this.x0 + this.spacing * last
    let lo = this.x0
    if (ml >= this.capacity(open) * 0.998) return lo
    let hi = lo + this.spacing * (last - 1)
    for (let i = 0; i < 24; i += 1) {
      const mid = (lo + hi) / 2
      if (this.volume(mid, open) > ml) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }

  /** The largest the lung can be with this much fluid and air around it. */
  fit(ml: number) {
    if (ml >= this.capacity(0)) return 0
    let lo = 0
    let hi = 1
    for (let i = 0; i < 18; i += 1) {
      const mid = (lo + hi) / 2
      if (this.capacity(mid) > ml) lo = mid
      else hi = mid
    }
    return (lo + hi) / 2
  }
}
