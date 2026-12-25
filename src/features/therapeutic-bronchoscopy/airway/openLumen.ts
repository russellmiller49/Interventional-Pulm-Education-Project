import type { TissueEdit } from '../tissue/tumor'
import { narrow, narrowingAt, type Site } from './site'
import { add, clamp, pathTo, type Vec3 } from './space'

/** What narrows an airway: the wall moved in, a tumor inside it, or both. */
export interface Blockage {
  site: Site
  half: number
  squeeze?: number
  ring?: number
  /** Surface of the tumor, negative inside. */
  tumor?: { natural: (p: Vec3) => number } | null
  edit?: TissueEdit
}

const SPOKES = 24
const STEPS = 12

/**
 * Lumen left at one place, as a share of the healthy cross-section, with its middle and mean
 * radius. The lumen is read along spokes from the healthy axis moved with the wall.
 */
export function crossSection(
  { site, half, squeeze = 0, ring = 0, tumor, edit }: Blockage,
  s: number,
) {
  const frame = pathTo(site.path).at(site.at + s)
  const n = narrowingAt(site, half, squeeze, ring)
  const shrink = edit ? (1 - edit.grow) * 9 + (edit.shave ?? 0) : 0
  const middle: Vec3 = [0, 0, 0]
  let open = 0
  let whole = 0
  for (let i = 0; i < SPOKES; i += 1) {
    const a = ((i + 0.5) / SPOKES) * Math.PI * 2
    const c = Math.cos(a)
    const d = Math.sin(a)
    for (let k = 0; k < STEPS; k += 1) {
      const at = (r: number) =>
        add(add(frame.at, frame.left, c * r * frame.radius), frame.front, d * r * frame.radius)
      const r0 = k / STEPS
      const r1 = (k + 1) / STEPS
      const rest = at((r0 + r1) / 2)
      const cell = r1 * r1 - r0 * r0
      whole += cell
      if (tumor && tumor.natural(rest) + shrink < 0) continue
      // How much this cell shrinks when the wall moves.
      const p0 = narrow(at(r0), n)
      const p1 = narrow(at(r1), n)
      const e = 0.12
      const q = narrow(
        add(
          add(frame.at, frame.left, Math.cos(a + e) * r1 * frame.radius),
          frame.front,
          Math.sin(a + e) * r1 * frame.radius,
        ),
        n,
      )
      const radial = Math.hypot(...add(p1, p0, -1)) / ((r1 - r0) * frame.radius)
      const around = Math.hypot(...add(q, p1, -1)) / (2 * Math.sin(e / 2) * r1 * frame.radius)
      const kept = cell * Math.min(radial * around, 1.6)
      open += kept
      const m = narrow(rest, n)
      for (let j = 0; j < 3; j += 1) middle[j] += m[j] * kept
    }
  }
  const share = open / whole
  return {
    share,
    middle: (open > 1e-4 ? middle.map((v) => v / open) : frame.at) as Vec3,
    radius: frame.radius * Math.sqrt(Math.max(share, 0.01)),
    frame,
  }
}

/** Share of the healthy lumen left at the tightest place, 0 to 1. */
export function openShare(blockage: Blockage) {
  let least = 1
  for (let s = -blockage.half; s <= blockage.half; s += 3)
    least = Math.min(least, crossSection(blockage, s).share)
  return least
}

/**
 * Pressure needed to move 30 L/min through an adult trachea that has lost part of its area.
 * The three points are from a flow study (Brouns 2007); between them the line is drawn through
 * the points on logarithmic axes.
 */
export const pressurePoints = [
  { lost: 0.5, pascal: 7 },
  { lost: 0.8, pascal: 46 },
  { lost: 0.9, pascal: 235 },
] as const

export function pressureCost(lost: number) {
  const x = (v: number) => Math.log(1 / (1 - v))
  const last = pressurePoints.length - 2
  let i = 0
  while (i < last && lost > pressurePoints[i + 1].lost) i += 1
  const a = pressurePoints[i]
  const b = pressurePoints[i + 1]
  const slope = Math.log(b.pascal / a.pascal) / (x(b.lost) - x(a.lost))
  return a.pascal * Math.exp(slope * (x(clamp(lost, 0, 0.97)) - x(a.lost)))
}
