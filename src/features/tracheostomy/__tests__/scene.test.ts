import { streamline } from '../scene/flow'
import {
  airwayRadius,
  axisHeight,
  cannulaPoint,
  cuffCenter,
  cuffGeometry,
  end,
  hub,
  shaftRadius,
  sleeve,
  tip,
} from '../scene/geometry'
import { routes, type AirflowMode } from '../scene/routes'
import { cartilage, ringCount, tracheaTop, wallAngle } from '../scene/trachea'

describe('Tracheostomy cutaway', () => {
  test.each([
    ['inflated', ['tube'], ['tube']],
    ['deflated', ['tube'], ['tube', 'upper']],
    ['speaking-valve', ['tube'], ['upper']],
    ['capped', ['upper'], ['upper']],
  ] as const)(
    '%s uses the intended routes in each direction',
    (mode: AirflowMode, inhale, exhale) => {
      expect(routes(mode, 'Inspiration')).toEqual(inhale)
      expect(routes(mode, 'Expiration')).toEqual(exhale)
    },
  )

  test('the tube route follows the bore from the connector through the distal tip', () => {
    expect(cannulaPoint(hub).y).toBeCloseTo(axisHeight)
    expect(cannulaPoint(end).y).toBeCloseTo(tip)
    const path = streamline('tube')
    const samples = path.getSpacedPoints(500)
    for (let i = 0; i < 100; i++) {
      const center = cannulaPoint(hub + ((end - hub) * i) / 99)
      expect(Math.min(...samples.map((p) => p.distanceTo(center)))).toBeLessThan(0.01)
    }
  })

  test('the upper route passes behind the deflated cuff inside the trachea', () => {
    const samples = streamline('upper')
      .getSpacedPoints(120)
      .filter((p) => Math.abs(p.y - cuffCenter) < 0.48)
    expect(samples.length).toBeGreaterThan(12)
    for (const point of samples) {
      expect(point.z - 0.11).toBeGreaterThan(-airwayRadius)
      expect(point.z + 0.11).toBeLessThan(-(shaftRadius + 0.065))
    }
  })

  test.each([true, false])(
    'cuff endpoints stay fixed, clear the shaft and stay inside the airway (cut=%s)',
    (cut) => {
      const cuff = cuffGeometry(cut)
      const empty = cuff.attributes.position
      const full = cuff.morphAttributes.position![0]
      expect(full.count).toBe(empty.count)
      const radii = (attribute: typeof empty) =>
        Array.from({ length: attribute.count }, (_, i) =>
          Math.hypot(attribute.getX(i), attribute.getZ(i)),
        )
      expect(Math.min(...radii(empty))).toBeCloseTo(shaftRadius)
      expect(Math.max(...radii(empty))).toBeLessThan(shaftRadius + 0.065)
      expect(Math.max(...radii(full))).toBeLessThanOrEqual(airwayRadius)
      expect(Math.max(...radii(full))).toBeGreaterThan(airwayRadius - 0.03)
      expect(full.getY(0)).toBeCloseTo(empty.getY(0))
      expect(full.getY(full.count - 1)).toBeCloseTo(empty.getY(empty.count - 1))
    },
  )

  test('the longitudinal section removes only the near half and retains the hollow bore', () => {
    const model = sleeve(hub, end, 0.155, 0.205, true)
    const { position } = model.attributes
    const x = Array.from({ length: position.count }, (_, i) => position.getX(i))
    expect(Math.max(...x)).toBeCloseTo(0)
    expect(Math.min(...x)).toBeCloseTo(-0.205)
    expect(Array.from(model.getIndex()!.array).every((i) => i < position.count)).toBe(true)
    expect(Array.from(position.array).every(Number.isFinite)).toBe(true)
  })
})

describe('Tracheostomy stoma and cartilage', () => {
  test.each([false, true])('the whole tract lies in the second interspace (cut=%s)', (cut) => {
    const shaft = Array.from({ length: 241 }, (_, i) => cannulaPoint(hub + ((end - hub) * i) / 240))
    let previous = tracheaTop
    for (let ring = 1; ring <= ringCount; ring++) {
      const band = cartilage(ring, cut)
      const position = band.attributes.position
      const anterior: number[] = []
      let minimumDistanceSq = Infinity
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i),
          y = position.getY(i),
          z = position.getZ(i)
        if (Math.abs(x) < 0.01 && z > 0) anterior.push(y)
        if (Math.abs(x) > shaftRadius + 0.05) continue
        for (const p of shaft) {
          minimumDistanceSq = Math.min(minimumDistanceSq, x * x + (y - p.y) ** 2 + (z - p.z) ** 2)
        }
      }
      // Exclude a missing or pinched midline, even if the tube clears it.
      const bottom = Math.min(...anterior),
        top = Math.max(...anterior)
      expect(top - bottom).toBeGreaterThan(0.16)
      expect(top).toBeLessThan(previous)
      previous = bottom
      if (ring <= 2) expect(bottom).toBeGreaterThan(axisHeight + shaftRadius)
      else expect(top).toBeLessThan(axisHeight - shaftRadius)
      expect(Math.sqrt(minimumDistanceSq)).toBeGreaterThan(shaftRadius + 0.015)
      expect(anterior.every((y) => wallAngle(y, 0, true) === 0)).toBe(true)
    }
    expect(wallAngle(axisHeight, 0, true)).toBeGreaterThan(0)
  })
})
