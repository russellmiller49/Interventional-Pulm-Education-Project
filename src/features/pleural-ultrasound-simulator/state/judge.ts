import type { LiveScan } from '../content/types'
import { num } from '../content/teachingNumbers'
import type { ProbeFrame, Transducer } from '../engine/geometry'
import { fieldAt } from '../engine/anatomy'
import type { NeedlePose } from '../engine/needle'
import { harmOn, planePoint, runNeedle } from '../engine/needle'
import type { Readout } from '../engine/readout'
import type { Patient } from '../engine/sampler'
import { tissueAt } from '../engine/sampler'
import type { TissueName } from '../engine/tissue'
import { TISSUE, tissueName } from '../engine/tissue'
import type { Caliper } from './scanner'

/** What the learner is told about a measurement, a site or a needle. */
export interface Verdict {
  readonly ok: boolean
  readonly note: string
}

export const caliperMm = ({ a, b }: Caliper) => Math.hypot(a.x - b.x, a.y - b.y)

export function judgeMeasurement(
  patient: Patient,
  frame: ProbeFrame,
  readout: Readout,
  caliper: Caliper,
  breathMm: number,
  atRest: boolean,
): Verdict {
  const mm = caliperMm(caliper)
  if (!atRest) {
    return {
      ok: false,
      note: 'This frame was frozen during a breath. Unfreeze, then freeze when the breath marker rests at the bottom.',
    }
  }
  const [near, far] = caliper.a.y <= caliper.b.y ? [caliper.a, caliper.b] : [caliper.b, caliper.a]
  const at = (s: number) =>
    planePoint(frame, {
      x: near.x + ((far.x - near.x) * s) / mm,
      y: near.y + ((far.y - near.y) * s) / mm,
    })
  const isFluid = (s: number) => tissueAt(patient, at(s), breathMm) === TISSUE.pleuralFluid
  let wet = 0
  let steps = 0
  for (let s = 0.5; s < mm; s += 0.5) {
    steps += 1
    if (isFluid(s)) wet += 1
  }
  const slack = Math.max(2.5, mm * 0.08)
  if (steps === 0 || wet / steps < 0.6 || !isFluid(mm / 2)) {
    return {
      ok: false,
      note: 'That line leaves the fluid. Start on the chest wall side of the dark space.',
    }
  }
  if (isFluid(-slack) || isFluid(mm + slack)) {
    return {
      ok: false,
      note: 'The fluid runs past the end of your line. Reach from border to border.',
    }
  }
  if (wet * 0.5 < mm - 2 * slack) {
    return { ok: false, note: 'The line runs past the fluid. End it on the far border.' }
  }
  const e = 5
  const start = at(0)
  const wall = [0, 1, 2].map((axis) => {
    const step = [0, 0, 0]
    step[axis] = e
    const [x, y, z] = step
    return (
      fieldAt(patient, [start[0] + x, start[1] + y, start[2] + z], 1) -
      fieldAt(patient, [start[0] - x, start[1] - y, start[2] - z], 1)
    )
  })
  const end = at(mm)
  const along = [0, 1, 2].reduce((sum, i) => sum + wall[i] * (end[i] - start[i]), 0)
  const square = along / (Math.hypot(wall[0], wall[1], wall[2]) * mm || 1)
  if (square < 0.8) {
    return {
      ok: false,
      note: 'That line is oblique, so it overestimates. Go straight across from the chest wall.',
    }
  }
  const widest = readout.pocket?.mm ?? 0
  // The bright borders are a millimeter or more thick, which matters in a thin layer.
  if (mm < widest * 0.75 - 1.5) {
    return { ok: false, note: 'The fluid is wider elsewhere in this image. Measure it there.' }
  }
  return { ok: true, note: '' }
}

const NEEDED_MM = 10

const centerFluid = (readout: Readout) => {
  const step = readout.center.find((s) => s.tissue === 'pleuralFluid')
  return step ? step.toMm - step.fromMm : 0
}

/** Is the middle of the probe a safe place for a needle through the whole breath? */
export function judgeSite(scan: LiveScan): Verdict {
  const { expiration, inspiration } = scan
  const meets = (...names: TissueName[]) =>
    [expiration, inspiration].some((r) => {
      const first = r.center.findIndex((s) => s.tissue === 'pleuralFluid')
      const before = first < 0 ? r.center : r.center.slice(0, first)
      return before.some((s) => names.includes(s.tissue) && s.toMm - s.fromMm >= 1)
    })
  if (meets('rib', 'vertebra')) {
    return {
      ok: false,
      note: 'A rib lies under the middle of the probe. Slide until the middle is clear.',
    }
  }
  if (meets('intercostalBundle')) {
    return {
      ok: false,
      note: 'The intercostal vessels lie under the middle of the probe. Slide toward the lower rib of this space.',
    }
  }
  if (meets('lung', 'wetLung')) {
    return { ok: false, note: 'Lung comes under this point during the breath. Move away from it.' }
  }
  if (meets('diaphragm')) {
    return {
      ok: false,
      note: 'The diaphragm comes under this point during the breath. Slide toward the head.',
    }
  }
  if (Math.min(centerFluid(expiration), centerFluid(inspiration)) < NEEDED_MM) {
    return {
      ok: false,
      note: `Less than ${num('working-depth')} of fluid stays under this point. Find a deeper pocket.`,
    }
  }
  if (scan.spineCm < 6) {
    return {
      ok: false,
      note: `This point is ${scan.spineCm.toFixed(1)} cm from the middle of the spine. Stay beyond ${num('spine-distance')}.`,
    }
  }
  return { ok: true, note: '' }
}

const HARM_NOTE: Partial<Record<TissueName, string>> = {
  intercostalBundle:
    'The needle is crossing the intercostal vessels. Withdraw and aim over the lower rib.',
  diaphragm: 'The needle has reached the diaphragm. Withdraw.',
  liver: 'The needle has crossed the diaphragm into the liver. Withdraw.',
  spleen: 'The needle has crossed the diaphragm into the spleen. Withdraw.',
}

export interface NeedleVerdict extends Verdict {
  readonly tone: 'plain' | 'good' | 'stop'
}

/** Follows the needle at rest and at the top of a breath, since the lung comes to meet it. */
export function judgeNeedle(
  patient: Patient,
  frame: ProbeFrame,
  probe: Transducer,
  needle: NeedlePose,
  excursionMm: number,
): NeedleVerdict {
  const [rest, full] = [0, excursionMm].map((mm) => runNeedle(patient, frame, probe, needle, mm))
  if (rest.stopped) {
    return { ok: false, tone: 'stop', note: 'Bone. Withdraw to the skin and change the angle.' }
  }
  const now = harmOn(rest)
  if (now) {
    return {
      ok: false,
      tone: 'stop',
      note: HARM_NOTE[now] ?? 'The needle has reached the lung. Withdraw.',
    }
  }
  const later = harmOn(full)
  if (later) {
    return {
      ok: false,
      tone: 'stop',
      note:
        later === 'diaphragm' || later === 'liver' || later === 'spleen'
          ? 'The diaphragm meets the tip during the breath. Withdraw a little.'
          : 'The lung meets the tip on inspiration. Withdraw a little.',
    }
  }
  const last = rest.path[rest.path.length - 1]
  if (!last) return { ok: false, tone: 'plain', note: 'The tip is at the skin.' }
  if (last.tissue === 'pleuralFluid') {
    const into = last.toMm - last.fromMm
    return into >= 5
      ? { ok: true, tone: 'good', note: `The tip is ${Math.round(into)} mm into the fluid.` }
      : {
          ok: false,
          tone: 'plain',
          note: 'The tip has just entered the fluid. Advance a few millimeters.',
        }
  }
  const layer: Partial<Record<TissueName, string>> = {
    skin: 'in the skin',
    fat: 'in fat',
    muscle: 'in chest wall muscle',
    cartilage: 'in cartilage',
  }
  const where = layer[last.tissue] ?? 'at the pleura'
  return {
    ok: false,
    tone: 'plain',
    note: `The tip is ${where}, ${Math.round(rest.advance)} mm in.`,
  }
}

/** Where to print the names of what the image shows: one spot per tissue, inside it. */
export function placeNames(
  patient: Patient,
  frame: ProbeFrame,
  readout: Readout,
  at: (beam: number, depth: number) => { origin: readonly number[]; direction: readonly number[] },
  breathMm: number,
): { tissue: TissueName; beam: number; depth: number }[] {
  const spots = new Map<TissueName, { beam: number; depth: number }[]>()
  const beams = readout.lines.filter((_, i) => i % 3 === 1)
  const stride = readout.depthMm / 48
  for (const line of beams) {
    if (!line.touching) continue
    const { origin, direction } = at(line.beam, 0)
    for (let depth = 2; depth < readout.depthMm - 3; depth += stride) {
      const code = tissueAt(
        patient,
        [
          origin[0] + direction[0] * depth,
          origin[1] + direction[1] * depth,
          origin[2] + direction[2] * depth,
        ],
        breathMm,
      )
      const name = tissueName(code)
      if (!name || name === 'outside') continue
      const list = spots.get(name) ?? []
      list.push({ beam: line.beam, depth })
      spots.set(name, list)
      if (name === 'rib' || name === 'vertebra') break
      if (['lung', 'wetLung', 'pleuralAir', 'gas'].includes(name)) {
        if (list.filter((p) => p.beam === line.beam).length > 3) break
      }
    }
  }
  const placed: { tissue: TissueName; beam: number; depth: number }[] = []
  spots.forEach((list, tissue) => {
    if (list.length < (tissue === 'diaphragm' || tissue === 'nodule' || tissue === 'rib' ? 2 : 5))
      return
    const beam = list.reduce((sum, p) => sum + p.beam, 0) / list.length
    const depth = list.reduce((sum, p) => sum + p.depth, 0) / list.length
    const far = (p: { beam: number; depth: number }) =>
      ((p.beam - beam) * 0.6 * readout.depthMm) ** 2 + (p.depth - depth) ** 2
    const spot = list.reduce((best, p) => (far(p) < far(best) ? p : best))
    placed.push({ tissue, ...spot })
  })
  return placed
}
