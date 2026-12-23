import { fieldAt, skinDepth } from './anatomy'
import type { ProbeFrame, Transducer, Vec3 } from './geometry'
import { beamRay } from './geometry'
import type { Patient } from './sampler'
import { tissueAt } from './sampler'
import type { TissueName } from './tissue'
import { ABDOMEN_CODES, AIR_CODES, BONE_CODES, TISSUE, tissueName } from './tissue'

/** What one scan line meets, from the skin down to whatever stops the sound. */
export interface LineReading {
  readonly beam: number
  readonly touching: boolean
  /** Depth of the inner chest wall (mm), or null when bone or the image edge comes first. */
  readonly pleuraMm: number | null
  readonly blockedByRib: boolean
  /** First tissue inside the chest wall. */
  readonly first: TissueName | null
  /** First run of pleural fluid. */
  readonly fluid: { readonly fromMm: number; readonly toMm: number } | null
  /** What the sound meets on the far side of that fluid. */
  readonly beyond: TissueName | null
  /** Fluid between chest wall and whatever faces it, measured square to the chest wall (mm). */
  readonly separationMm: number
}

export interface Readout {
  readonly depthMm: number
  readonly lines: readonly LineReading[]
  /** Shares of the image, 0 to 1. */
  readonly contact: number
  readonly rib: number
  /** Share of lines on which each tissue shows, before anything blocks the sound. */
  readonly seen: Partial<Record<TissueName, number>>
  /** Median depth of the pleural line where it shows (mm). */
  readonly pleuraMm: number | null
  /** Where fluid holds lung or diaphragm furthest off the chest wall, measured square to it. */
  readonly pocket: { readonly mm: number; readonly beam: number; readonly fromMm: number } | null
  /** Tissue along the middle line, in order. */
  readonly center: readonly PathStep[]
}

export interface PathStep {
  readonly tissue: TissueName
  readonly fromMm: number
  readonly toMm: number
}

const LINES = 49
const along = (o: Vec3, d: Vec3, s: number): Vec3 => [
  o[0] + d[0] * s,
  o[1] + d[1] * s,
  o[2] + d[2] * s,
]

export function readScan(
  patient: Patient,
  frame: ProbeFrame,
  probe: Transducer,
  depthMm: number,
  breathMm: number,
): Readout {
  const lines: LineReading[] = []
  const counts = new Map<number, number>()
  let center: PathStep[] = []
  for (let i = 0; i < LINES; i += 1) {
    const beam = (i / (LINES - 1)) * 2 - 1
    const { origin, direction } = beamRay(frame, probe, beam)
    let gap = 0
    while (gap < 22 && skinDepth(patient, along(origin, direction, gap)) <= 1.1) gap += 0.75
    const touching = gap <= 20
    const reading = { beam, touching, pleuraMm: null as number | null, blockedByRib: false }
    let first: TissueName | null = null
    let separationMm = 0
    let from: number | null = null
    let to = 0
    const lengths = new Map<number, number>()
    const path: { tissue: TissueName; fromMm: number; toMm: number }[] = []
    if (touching) {
      for (let s = 0.5; s < depthMm; s += 1) {
        const code = tissueAt(patient, along(origin, direction, gap + s), breathMm)
        lengths.set(code, (lengths.get(code) ?? 0) + 1)
        const name = tissueName(code)
        const last = path[path.length - 1]
        if (name && last?.tissue === name) last.toMm = s + 0.5
        else if (name) path.push({ tissue: name, fromMm: s - 0.5, toMm: s + 0.5 })
        if (BONE_CODES.has(code)) {
          reading.blockedByRib = reading.pleuraMm === null
          break
        }
        if (code >= 10 && reading.pleuraMm === null) {
          reading.pleuraMm = s
          first = name
          if (code === TISSUE.pleuralFluid) {
            separationMm = separation(patient, along(origin, direction, gap + s), breathMm)
          }
        }
        if (code === TISSUE.pleuralFluid) {
          if (from === null) from = s - 0.5
          if (from !== null && (to === 0 || s - to < 2)) to = s + 0.5
        }
        if (AIR_CODES.has(code)) break
      }
    }
    lengths.forEach((mm, code) => {
      if (mm >= 2 || AIR_CODES.has(code)) counts.set(code, (counts.get(code) ?? 0) + 1)
    })
    if (i === (LINES - 1) / 2) center = path
    const last = path.findIndex((p) => p.tissue === 'pleuralFluid')
    lines.push({
      ...reading,
      first,
      beyond: last < 0 ? null : (path[last + 1]?.tissue ?? null),
      fluid: from !== null && to - from >= 2 ? { fromMm: from, toMm: to } : null,
      separationMm,
    })
  }
  const share = (n: number) => n / LINES
  const seen: Partial<Record<TissueName, number>> = {}
  counts.forEach((n, code) => {
    const name = tissueName(code)
    if (name) seen[name] = share(n)
  })
  const depths = lines
    .flatMap((l) => (l.pleuraMm === null ? [] : [l.pleuraMm]))
    .sort((a, b) => a - b)
  return {
    depthMm,
    lines,
    contact: share(lines.filter((l) => l.touching).length),
    rib: share(lines.filter((l) => l.blockedByRib).length),
    seen,
    pleuraMm: depths.length ? depths[depths.length >> 1] : null,
    pocket: deepestPocket(lines),
    center,
  }
}

/** Step off the chest wall at right angles until the fluid ends. */
function separation(patient: Patient, wall: Vec3, breathMm: number): number {
  const e = 4
  const slope = (d: Vec3) =>
    fieldAt(patient, along(wall, d, e), 1) - fieldAt(patient, along(wall, d, -e), 1)
  const g: Vec3 = [slope([1, 0, 0]), slope([0, 1, 0]), slope([0, 0, 1])]
  const size = Math.hypot(g[0], g[1], g[2])
  if (size < 0.5) return 0
  let mm = 0
  for (let s = 0; s < 120; s += 0.75) {
    const code = tissueAt(patient, along(wall, g, s / size), breathMm)
    if (code === TISSUE.pleuralFluid) mm = s + 0.75
    else if (s - mm > 2) break
  }
  return mm
}

/** The widest separation shown by at least three neighboring lines. */
function deepestPocket(lines: readonly LineReading[]): Readout['pocket'] {
  let best: Readout['pocket'] = null
  for (let i = 1; i < lines.length - 1; i += 1) {
    const mm = Math.min(lines[i - 1].separationMm, lines[i].separationMm, lines[i + 1].separationMm)
    const from = lines[i].fluid?.fromMm
    if (mm > 1.5 && from !== undefined && (!best || mm > best.mm)) {
      best = { mm, beam: lines[i].beam, fromMm: from }
    }
  }
  return best
}

export const seen = (readout: Readout, ...names: TissueName[]) =>
  names.reduce((total, name) => total + (readout.seen[name] ?? 0), 0)

export const abdomenSeen = (readout: Readout) =>
  Object.entries(readout.seen).some(
    ([name, share]) => ABDOMEN_CODES.has(TISSUE[name as TissueName]) && share > 0.08,
  )
