import { skinDepth } from './anatomy'
import type { ProbeFrame, Transducer, Vec3 } from './geometry'
import type { PathStep } from './readout'
import type { Patient } from './sampler'
import { tissueAt } from './sampler'
import type { TissueName } from './tissue'
import { tissueName } from './tissue'

/** A needle held in the image plane, entering beside one end of the probe. */
export interface NeedlePose {
  /** 1 enters at the image's right end of the probe, -1 at its left. */
  readonly side: 1 | -1
  /** Degrees off the probe's axis, leaning under the probe. */
  readonly angle: number
  /** Distance advanced past the skin (mm). */
  readonly advance: number
}

export interface PlanePoint {
  /** Millimeters across the image from the probe's middle; right is positive. */
  readonly x: number
  /** Millimeters below the probe face. */
  readonly y: number
}

export interface NeedleRun {
  readonly entry: PlanePoint
  readonly tip: PlanePoint
  readonly path: readonly PathStep[]
  readonly tipTissue: TissueName
  /** True when bone stops it short of the distance asked for. */
  readonly stopped: boolean
  readonly advance: number
}

const GAP_MM = 5
export const NEEDLE_MAX_MM = 90

export const planePoint = (frame: ProbeFrame, p: PlanePoint): Vec3 => [
  frame.face[0] + frame.lateral[0] * p.x + frame.depth[0] * p.y,
  frame.face[1] + frame.lateral[1] * p.x + frame.depth[1] * p.y,
  frame.face[2] + frame.lateral[2] * p.x + frame.depth[2] * p.y,
]

const halfFootprint = (probe: Transducer) =>
  probe.kind === 'linear' ? probe.halfWidth : probe.faceRadius * Math.sin(probe.halfAngle)

/** Where the needle would go if advanced `NEEDLE_MAX_MM`, and what it meets on the way. */
export function runNeedle(
  patient: Patient,
  frame: ProbeFrame,
  probe: Transducer,
  needle: NeedlePose,
  breathMm: number,
): NeedleRun {
  const x = needle.side * (halfFootprint(probe) + GAP_MM)
  let y = -24
  while (y < 40 && skinDepth(patient, planePoint(frame, { x, y })) < 0.5) y += 0.5
  const entry = { x, y }
  const angle = (needle.angle * Math.PI) / 180
  const across = -needle.side * Math.sin(angle)
  const down = Math.cos(angle)
  const at = (s: number): PlanePoint => ({ x: entry.x + across * s, y: entry.y + down * s })
  const path: { tissue: TissueName; fromMm: number; toMm: number }[] = []
  let advance = needle.advance
  let stopped = false
  for (let s = 0.5; s <= needle.advance; s += 0.5) {
    const name = tissueName(tissueAt(patient, planePoint(frame, at(s)), breathMm)) ?? 'muscle'
    if (name === 'rib' || name === 'vertebra') {
      stopped = true
      advance = s
      path.push({ tissue: name, fromMm: s - 0.5, toMm: s })
      break
    }
    const last = path[path.length - 1]
    if (last?.tissue === name) last.toMm = s
    else path.push({ tissue: name, fromMm: s - 0.5, toMm: s })
  }
  return {
    entry,
    tip: at(advance),
    path,
    tipTissue: path[path.length - 1]?.tissue ?? 'skin',
    stopped,
    advance,
  }
}

/** Structures a pleural needle should never enter, met anywhere on the way. */
export const HARM: readonly TissueName[] = [
  'intercostalBundle',
  'lung',
  'wetLung',
  'atelectasis',
  'consolidation',
  'diaphragm',
  'liver',
  'spleen',
  'kidney',
  'bowel',
  'heart',
  'blood',
  'mediastinum',
]

export const harmOn = (run: NeedleRun) =>
  run.path.find((step) => {
    // A few millimeters of mediastinal fat can edge the pleural space; that is no injury.
    const least = step.tissue === 'mediastinum' ? 5 : 1
    return HARM.includes(step.tissue) && step.toMm - step.fromMm >= least
  })?.tissue ?? null
