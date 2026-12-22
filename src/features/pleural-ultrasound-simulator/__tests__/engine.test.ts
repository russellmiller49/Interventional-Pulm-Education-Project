/** @jest-environment node */
import type { ProbeKind, Vec3 } from '../engine/geometry'
import {
  beamRay,
  beamToPixel,
  dot,
  imageLayout,
  length,
  pixelToBeam,
  probeFrame,
  TRANSDUCERS,
} from '../engine/geometry'
import { beatPhase, BreathClock, BREATHING, breathPhase } from '../engine/motion'

const KINDS = Object.keys(TRANSDUCERS) as ProbeKind[]
const pose = (rotation = 0, tilt = 0, rock = 0) =>
  probeFrame({ contact: [0, 0, 0], normal: [0, 1, 0], rotation, tilt, rock })

describe('holding the probe', () => {
  it('puts the head on the left of the image when the marker points to the head', () => {
    const { lateral, depth } = pose()
    expect(lateral[2]).toBeCloseTo(-1)
    expect(depth[1]).toBeCloseTo(-1)
  })

  it('turns the marker to the viewer’s left when it is rotated counterclockwise', () => {
    // Facing the back, the viewer's left is the patient's left: positive x.
    const marker = pose(90).lateral.map((v) => -v)
    expect(marker[0]).toBeCloseTo(1)
  })

  it('keeps the image plane square through every hand movement', () => {
    for (const rotation of [-170, -40, 0, 65, 180])
      for (const tilt of [-45, 0, 30])
        for (const rock of [-25, 0, 20]) {
          const { lateral, depth, elevation } = pose(rotation, tilt, rock)
          for (const axis of [lateral, depth, elevation]) expect(length(axis)).toBeCloseTo(1)
          expect(dot(lateral, depth)).toBeCloseTo(0)
          expect(dot(lateral, elevation)).toBeCloseTo(0)
          expect(dot(depth, elevation)).toBeCloseTo(0)
        }
  })

  it('rocks toward the far end of the image and away from the marker', () => {
    const { depth } = pose(0, 0, 20)
    expect(dot(depth, pose().lateral)).toBeGreaterThan(0.3)
  })
})

describe.each(KINDS)('the %s picture', (kind) => {
  const probe = TRANSDUCERS[kind]
  const depthMm = probe.depthCm.start * 10
  const layout = imageLayout(probe, depthMm, 800, 600)

  it('finds the same beam and depth under a pixel that drew them', () => {
    for (const beam of [-0.95, -0.3, 0, 0.6, 0.95])
      for (const depth of [2, depthMm / 2, depthMm - 2]) {
        const { x, y } = beamToPixel(probe, layout, beam, depth)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(800)
        expect(y).toBeLessThanOrEqual(600)
        const back = pixelToBeam(probe, depthMm, layout, x, y)
        expect(back?.beam).toBeCloseTo(beam, 5)
        expect(back?.depth).toBeCloseTo(depth, 5)
      }
  })

  it('reads nothing outside the scanned area', () => {
    expect(pixelToBeam(probe, depthMm, layout, 1, 1)).toBeNull()
  })

  it('draws a millimeter as a millimeter in both directions', () => {
    const { origin } = beamRay(pose(), probe, 0)
    const end = beamRay(pose(), probe, 1).origin
    const across = Math.hypot(...([0, 1, 2].map((i) => end[i] - origin[i]) as unknown as Vec3))
    const a = beamToPixel(probe, layout, 0, 0)
    const b = beamToPixel(probe, layout, 1, 0)
    expect(Math.hypot(a.x - b.x, a.y - b.y) / layout.scale).toBeCloseTo(across, 4)
  })
})

describe('breathing', () => {
  it('starts and ends at rest, and pauses there', () => {
    expect(breathPhase(0)).toBeCloseTo(0)
    expect(breathPhase(0.36)).toBeCloseTo(1)
    expect(breathPhase(0.9)).toBe(0)
    expect(breathPhase(1)).toBeCloseTo(0)
  })

  it('never jumps when the depth of breathing changes', () => {
    const clock = new BreathClock()
    let last = 0
    let most = 0
    for (let i = 0; i < 1800; i += 1) {
      const mode = i < 600 ? 'quiet' : i < 1200 ? 'deep' : 'quiet'
      const mm = clock.advance(1 / 60, mode)
      most = Math.max(most, mm)
      expect(Math.abs(mm - last)).toBeLessThan(0.6)
      last = mm
    }
    expect(most).toBeGreaterThan(BREATHING.quiet.excursionMm)
    expect(most).toBeLessThanOrEqual(BREATHING.deep.excursionMm)
  })

  it('stands still through a hold', () => {
    const clock = new BreathClock()
    for (let i = 0; i < 50; i += 1) clock.advance(1 / 60, 'quiet')
    const held = clock.advance(1 / 60, 'hold')
    expect(clock.advance(2, 'hold')).toBe(held)
  })

  it('keeps the heartbeat between 0 and 1', () => {
    const beats = Array.from({ length: 300 }, (_, i) => beatPhase(i / 60))
    expect(Math.min(...beats)).toBe(0)
    expect(Math.max(...beats)).toBeGreaterThan(0.95)
    expect(Math.max(...beats)).toBeLessThanOrEqual(1)
  })
})
