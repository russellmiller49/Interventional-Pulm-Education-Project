import { crossSection, openShare, pressureCost } from '../airway/openLumen'
import { restPose } from '../airway/pose'
import { barrelRoute, toolRoute } from '../airway/route'
import { narrow, narrowingAt, sites } from '../airway/site'
import { add, dot, lumen, pathTo, type Vec3, WALL } from '../airway/space'
import { Tumor, untouched } from '../tissue/tumor'

const trachea = sites.trachea

describe('airway paths', () => {
  it('keep the instruments inside the lumen from the trachea to the lower lobes', () => {
    for (const id of ['right-lower', 'left-lower', 'right-upper', 'left-upper'] as const) {
      const path = pathTo(id)
      for (let s = 0; s < path.length - 4; s += 3) expect(lumen(path.at(s).at)).toBeLessThan(-1.2)
    }
  })

  it('keep the patient’s left and the front of the airway where the views expect them', () => {
    const { along, left, front } = pathTo('left-lower').at(40)
    expect(along[1]).toBeLessThan(-0.9)
    expect(left[0]).toBeGreaterThan(0.9)
    expect(front[2]).toBeGreaterThan(0.9)
  })

  it('run the rigid barrel straight, and an instrument from the scope to the wall', () => {
    const barrel = barrelRoute(trachea, { ...restPose, barrel: 0 })
    expect(dot(barrel(0).along, barrel(200).along)).toBeCloseTo(1)
    const tool = toolRoute(trachea, { ...restPose, cam: -30, tool: 0, reach: 7 })
    expect(tool(0).at[0]).toBeLessThan(-6)
    expect(Math.abs(tool(30).at[0])).toBeLessThan(0.5)
  })
})

describe('narrowing', () => {
  it('moves the wall in on one side and leaves the rest of the airway alone', () => {
    const n = narrowingAt(trachea, 20, 8)
    const wall = add(n.center, n.side, n.radius)
    expect(narrow(wall, n)[0]).toBeGreaterThan(wall[0] + 6)
    const above: Vec3 = [wall[0], wall[1] + 40, wall[2]]
    expect(narrow(above, n)).toEqual(above)
  })

  it('takes three quarters of the area with half of the diameter', () => {
    const share = openShare({ site: trachea, half: 20, ring: 0.5 })
    expect(share).toBeGreaterThan(0.22)
    expect(share).toBeLessThan(0.28)
    expect(crossSection({ site: trachea, half: 20, ring: 0.5 }, 30).share).toBeCloseTo(1)
  })

  it('passes through the published pressures and rises steeply beyond 70%', () => {
    expect(pressureCost(0.5)).toBeCloseTo(7)
    expect(pressureCost(0.8)).toBeCloseTo(46)
    expect(pressureCost(0.9)).toBeCloseTo(235)
    expect(pressureCost(0.9) - pressureCost(0.7)).toBeGreaterThan(8 * pressureCost(0.7))
  })
})

describe('tumors', () => {
  const polyp = new Tumor({ site: trachea, kind: 'polyp', half: 17, seed: 7 }, 1.2)

  it('grow from one wall and leave a way past', () => {
    const open = openShare({ site: trachea, half: 20, tumor: polyp, edit: untouched })
    expect(open).toBeGreaterThan(0.02)
    expect(open).toBeLessThan(0.35)
    expect(polyp.natural([-8, 42, 0])).toBeLessThan(0)
    expect(polyp.natural([8.5, 42, 0])).toBeGreaterThan(0)
  })

  it('lie outside the wall when they only press on it', () => {
    const mass = new Tumor({ site: trachea, kind: 'extrinsic', half: 20 }, 1.5)
    for (let x = -9; x <= 9; x += 1) expect(mass.natural([x, 42, 0])).toBeGreaterThan(0)
    expect(mass.natural([-9.6 - WALL - 8, 42, 0])).toBeLessThan(0)
  })

  it('open the lumen when a barrel cores them, and give up the core as one piece', () => {
    const core = { from: [0, 42, 0] as Vec3, along: [0, -1, 0] as Vec3, radius: 5.8, depth: 22 }
    const before = openShare({ site: trachea, half: 20, tumor: polyp, edit: untouched })
    const left = polyp.remaining({ grow: 1, core }, false)
    const whole = polyp.remaining(untouched, false)
    expect(left.index.length).toBeLessThan(whole.index.length)
    expect(polyp.openShare({ grow: 1, core })).toBeGreaterThan(before + 0.3)
    const piece = polyp.piece(([x, y, z]) => Math.max(Math.hypot(x, z) - 5.8, 20 - y), false)
    for (let i = 0; i < piece.positions.length; i += 3)
      expect(Math.hypot(piece.positions[i], piece.positions[i + 2])).toBeLessThan(6.5)
  })

  it('show a flat face in the section', () => {
    const cut = polyp.remaining(untouched, true)
    for (let i = 2; i < cut.positions.length; i += 3)
      expect(cut.positions[i]).toBeLessThanOrEqual(0.7)
    expect(cut.look.filter((v, i) => i % 4 === 3 && v === 1).length).toBeGreaterThan(50)
  })
})
