/** @jest-environment node */
import fs from 'node:fs'
import path from 'node:path'

import { ACTIVITIES, OPENING_VIEW, patientAt } from '../content/course'
import { PATIENTS } from '../content/patients'
import type { PatientId, Step, View } from '../content/types'
import { VIEWS } from '../content/views'
import type { ProbeFrame } from '../engine/geometry'
import { BREATHING } from '../engine/motion'
import type { PlanePoint } from '../engine/needle'
import { abdomenSeen, seen } from '../engine/readout'
import type { Patient } from '../engine/sampler'
import { tissueAt } from '../engine/sampler'
import { TISSUE, tissueName } from '../engine/tissue'
import { judgeMeasurement, judgeNeedle, judgeSite, placeNames } from '../state/judge'
import { beamRay } from '../engine/geometry'
import { ASSETS, bed, manifest, scanAt } from '../testSupport/bed'

const IDS = Object.keys(PATIENTS) as PatientId[]

/** Every step with the patient on the bed and the place the probe starts from. */
const steps = ACTIVITIES.flatMap((activity) => {
  let start: View = activity.start
  return activity.steps.map((step, i) => {
    start = step.start ?? start
    const entry = {
      name: `${activity.id}: ${step.title}`,
      patient: patientAt(activity, i),
      step,
      start,
    }
    if (step.show) start = step.show
    return entry
  })
})
const of = <K extends Step['kind']>(kind: K) =>
  steps.filter(
    (s): s is (typeof steps)[number] & { step: Extract<Step, { kind: K }> } => s.step.kind === kind,
  )

describe('the shipped patients', () => {
  it.each(IDS)('%s holds only known tissues and has its 3D surfaces', (id) => {
    const codes = new Set(bed(id).interior)
    codes.delete(0)
    codes.forEach((code) => expect(tissueName(code)).not.toBeNull())
    expect(fs.statSync(path.join(ASSETS, `case-${id}-surfaces.bin`)).size).toBeGreaterThan(10_000)
  })

  it('keeps each finding on the side its story says', () => {
    const { cases } = manifest
    expect(cases['free-flowing'].right.fluid_ml).toBeGreaterThan(600)
    expect(cases['free-flowing'].left.fluid_ml).toBeUndefined()
    expect(cases.small.left.fluid_ml).toBeLessThan(100)
    expect(cases.malignant.left.nodules).toBeGreaterThan(5)
    expect(cases.pneumothorax.right.air_ml).toBeGreaterThan(200)
    expect(cases.ascites.right.ascites_ml).toBeGreaterThan(300)
    expect(cases.normal).toEqual({ right: {}, left: {} })
  })

  it.each(IDS)('%s opens for free scanning with the probe on the skin', (id) => {
    const { scan } = scanAt(id, OPENING_VIEW[id])
    expect(scan.now.contact).toBeGreaterThan(0.85)
    expect(scan.now.rib).toBeLessThan(0.6)
  })
})

describe('reading an image', () => {
  it('shows liver under the right base and spleen under the left', () => {
    expect(seen(scanAt('normal', VIEWS.rightBase).scan.now, 'liver')).toBeGreaterThan(0.2)
    expect(seen(scanAt('small', VIEWS.leftSmall).scan.now, 'spleen')).toBeGreaterThan(0.2)
    expect(abdomenSeen(scanAt('normal', VIEWS.rightBase).scan.now)).toBe(true)
  })

  it('brings lung down over the liver on inspiration', () => {
    const { scan } = scanAt('normal', VIEWS.rightBase, { deep: true })
    expect(seen(scan.inspiration, 'lung')).toBeGreaterThan(seen(scan.expiration, 'lung') + 0.1)
    expect(seen(scan.inspiration, 'liver')).toBeLessThan(seen(scan.expiration, 'liver'))
  })

  it('stops at bone and at air', () => {
    const { scan } = scanAt('normal', VIEWS.frontRibs)
    const rib = scan.now.lines.find((l) => l.blockedByRib)
    expect(rib?.first).toBeNull()
    const lung = scan.now.lines.find((l) => l.first === 'lung')
    expect(lung?.pleuraMm).toBeGreaterThan(8)
    expect(seen(scan.now, 'heart', 'mediastinum', 'liver')).toBe(0)
  })

  it('names what is shown, once each, inside that tissue', () => {
    const { patient, frame, probe, scan } = scanAt('free-flowing', VIEWS.rightFluid)
    const names = placeNames(patient, frame, scan.now, (beam) => beamRay(frame, probe, beam), 0)
    expect(new Set(names.map((n) => n.tissue)).size).toBe(names.length)
    expect(names.map((n) => n.tissue)).toEqual(
      expect.arrayContaining(['pleuralFluid', 'diaphragm', 'liver', 'rib']),
    )
    for (const { tissue, beam, depth } of names) {
      const { origin, direction } = beamRay(frame, probe, beam)
      const at = [0, 1, 2].map((i) => origin[i] + direction[i] * depth)
      expect(tissueName(tissueAt(patient, [at[0], at[1], at[2]], 0))).toBe(tissue)
    }
  })
})

describe('every step can be done', () => {
  it.each(of('scan').map((s) => [s.name, s] as const))('%s', (_, { patient, step, start }) => {
    // Nothing is given away by where the probe starts.
    expect(step.met(scanAt(patient, start).scan)).toBe(false)
    const show = step.show
    if (!show) throw new Error('No view to show')
    const trace = show.traceBeam ?? 0
    const excursion = BREATHING.quiet.excursionMm
    // The view has to last through the breath, or it would flicker in and out.
    for (const breathMm of [0, excursion / 2, excursion]) {
      expect(step.met(scanAt(patient, show, { trace, breathMm }).scan)).toBe(true)
    }
  })

  it.each(of('mark').map((s) => [s.name, s] as const))('%s', (_, { patient, step }) => {
    if (!step.show) throw new Error('No view to show')
    expect(judgeSite(scanAt(patient, step.show, { deep: true }).scan)).toEqual({
      ok: true,
      note: '',
    })
  })

  it('puts every needle in the side of the chest, through fluid and nothing stray', () => {
    for (const { patient, step } of [...of('mark'), ...of('needle')]) {
      if (!step.show) throw new Error('No view to show')
      const { scan } = scanAt(patient, step.show, { deep: true })
      expect(scan.spineCm).toBeGreaterThan(12)
      for (const { center } of [scan.expiration, scan.inspiration]) {
        const fluid = center.findIndex((s) => s.tissue === 'pleuralFluid')
        for (const { tissue } of center.slice(0, fluid)) {
          expect(['skin', 'fat', 'muscle']).toContain(tissue)
        }
      }
    }
  })

  it('shows the first A-line wherever the pleural line is taught', () => {
    for (const view of [VIEWS.frontOneRib, VIEWS.frontRibs]) {
      const { scan } = scanAt('normal', view)
      const pleura = scan.now.pleuraMm ?? Infinity
      expect(scan.now.depthMm).toBeGreaterThan(pleura * 2)
    }
  })

  it.each(of('needle').map((s) => [s.name, s] as const))('%s', (_, { patient, step }) => {
    if (!step.show) throw new Error('No view to show')
    const { patient: on, frame, probe } = scanAt(patient, step.show)
    const run = (angle: number, advance: number) =>
      judgeNeedle(on, frame, probe, { side: 1, angle, advance }, BREATHING.quiet.excursionMm)
    for (const angle of [25, 35, 45]) {
      const wins = Array.from({ length: 90 }, (_, mm) => run(angle, mm + 1).ok).filter(Boolean)
      // Wide enough to stop in by hand.
      expect(wins.length).toBeGreaterThanOrEqual(8)
    }
    expect(run(10, 60).note).toMatch(/^Bone/)
    expect(run(30, 90).tone).toBe('stop')
    expect(run(30, 0).ok).toBe(false)
  })
})

/** The two borders of the fluid straight down from a beam position, in image coordinates. */
function across(patient: Patient, frame: ProbeFrame, x: number): { a: PlanePoint; b: PlanePoint } {
  const wet = (y: number) => {
    const p = [0, 1, 2].map((i) => frame.face[i] + frame.lateral[i] * x + frame.depth[i] * y)
    return tissueAt(patient, [p[0], p[1], p[2]], 0) === TISSUE.pleuralFluid
  }
  let top = 5
  while (!wet(top)) top += 0.5
  let end = top
  while (wet(end)) end += 0.5
  return { a: { x, y: top }, b: { x, y: end } }
}

describe('judging a measurement', () => {
  const { patient, frame, scan } = scanAt('free-flowing', VIEWS.rightFluid)
  const line = across(patient, frame, 0)
  const judge = (a: PlanePoint, b: PlanePoint, rest = true) =>
    judgeMeasurement(patient, frame, scan.now, { a, b }, 0, rest)

  it('accepts a line from border to border, drawn either way', () => {
    expect(judge(line.a, line.b)).toEqual({ ok: true, note: '' })
    expect(judge(line.b, line.a).ok).toBe(true)
  })

  it('says what to change about the others', () => {
    expect(judge(line.a, line.b, false).note).toMatch(/during a breath/)
    expect(judge(line.a, { x: 0, y: line.b.y - 20 }).note).toMatch(/runs past the end of your line/)
    expect(judge(line.a, { x: 0, y: line.b.y + 18 }).note).toMatch(/runs past the fluid/)
    expect(judge({ x: 0, y: 3 }, { x: 0, y: 16 }).note).toMatch(/leaves the fluid/)
  })

  it('accepts the thin layer and finds it under 10 mm', () => {
    const thin = scanAt('small', VIEWS.leftSmall)
    const spots = [-14, -12, -10, -8].map((x) => across(thin.patient, thin.frame, x))
    const good = spots.filter(
      (s) => judgeMeasurement(thin.patient, thin.frame, thin.scan.now, s, 0, true).ok,
    )
    expect(good.length).toBeGreaterThan(0)
    expect(thin.scan.expiration.pocket?.mm).toBeLessThan(10)
  })
})

describe('judging a site', () => {
  it('turns down a site beside the spine', () => {
    const { scan } = scanAt('free-flowing', VIEWS.rightFluid)
    expect(judgeSite({ ...scan, spineCm: 4 }).note).toMatch(/4\.0 cm from the middle of the spine/)
  })

  it('turns down a rib and dry lung', () => {
    const { scan } = scanAt('normal', VIEWS.rightHigh)
    expect(judgeSite(scan).ok).toBe(false)
    const ribbed = scanAt('normal', VIEWS.frontOneRib).scan
    expect(judgeSite(ribbed).note).toMatch(/rib/i)
  })

  it('turns down the intercostal vessels where the marking step begins', () => {
    const step = steps.find((s) => s.name.startsWith('site') && s.step.kind === 'mark')
    if (!step) throw new Error('No marking step')
    expect(judgeSite(scanAt(step.patient, step.start, { deep: true }).scan).ok).toBe(false)
  })
})
