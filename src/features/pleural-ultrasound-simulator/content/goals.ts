import type { LineReading, Readout } from '../engine/readout'
import { seen } from '../engine/readout'
import type { TissueName } from '../engine/tissue'
import type { LiveScan } from './types'

const LUNG: readonly TissueName[] = ['lung', 'wetLung']

export const markerToHead = (scan: LiveScan, within = 20) => Math.abs(scan.rotation) <= within

/** Two ribs near the edges with an unbroken pleural line over lung between them. */
export function batSign(readout: Readout): boolean {
  const { lines } = readout
  const middle = lines.findIndex((l) => Math.abs(l.beam) < 0.45 && LUNG.includes(l.first ?? 'skin'))
  if (middle < 0) return false
  for (let start = middle; start < lines.length; start += 1) {
    if (!LUNG.includes(lines[start].first ?? 'skin')) continue
    let left = start
    let right = start
    while (left > 0 && !lines[left - 1].blockedByRib) left -= 1
    while (right < lines.length - 1 && !lines[right + 1].blockedByRib) right += 1
    const between = lines.slice(left, right + 1)
    const lung = between.filter((l) => LUNG.includes(l.first ?? 'skin')).length
    const wide = between.length >= lines.length * 0.25
    if (left > 0 && right < lines.length - 1 && wide && lung / between.length > 0.85) return true
    start = right
  }
  return false
}

export const lineAt = (readout: Readout, beam: number): LineReading =>
  readout.lines[Math.round(((beam + 1) / 2) * (readout.lines.length - 1))]

/** The motion trace is running and its line crosses the pleura over lung. */
export const tracesLung = (scan: LiveScan) =>
  scan.motionTrace && LUNG.includes(lineAt(scan.now, scan.traceBeam).first ?? 'skin')

/** The motion trace runs through fluid and into lung beyond it. */
export function tracesFluidToLung(scan: LiveScan): boolean {
  const { fluid, beyond } = lineAt(scan.expiration, scan.traceBeam)
  const lung =
    beyond === 'atelectasis' || beyond === 'consolidation' || LUNG.includes(beyond ?? 'skin')
  return scan.motionTrace && lung && fluid !== null && fluid.toMm - fluid.fromMm > 6
}

const share = (readout: Readout, name: TissueName) =>
  readout.lines.filter((l) => l.first === name).length / readout.lines.length

/** Sliding lung and still pleural air side by side in one image. */
export const lungPoint = (scan: LiveScan) =>
  [scan.expiration, scan.inspiration, scan.now].some(
    (r) => share(r, 'lung') > 0.1 && share(r, 'pleuralAir') > 0.1,
  )

export const airUnderProbe = (scan: LiveScan) => share(scan.now, 'pleuralAir') > 0.3

export const organ = (readout: Readout) => seen(readout, 'liver', 'spleen')

/** Lung, diaphragm and the organ below it in one image. */
export const lungBase = (scan: LiveScan) =>
  seen(scan.now, 'diaphragm') > 0.12 &&
  organ(scan.now) > 0.18 &&
  Math.max(seen(scan.now, 'lung'), seen(scan.inspiration, 'lung')) > 0.12

/** Fluid with the diaphragm and lung that bound it. */
export const boundedFluid = (scan: LiveScan) =>
  seen(scan.now, 'pleuralFluid') > 0.2 &&
  seen(scan.now, 'diaphragm') > 0.1 &&
  seen(scan.now, 'lung', 'wetLung', 'atelectasis', 'consolidation') > 0.08

export const wetInterspace = (scan: LiveScan) => share(scan.now, 'wetLung') > 0.4

export const nodules = (scan: LiveScan) => seen(scan.now, 'nodule') > 0.08

export const fluidBelowDiaphragm = (scan: LiveScan) =>
  seen(scan.now, 'ascites') > 0.2 && seen(scan.now, 'diaphragm') > 0.15
