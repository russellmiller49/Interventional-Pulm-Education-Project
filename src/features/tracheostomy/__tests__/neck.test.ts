import { readFileSync } from 'node:fs'
import path from 'node:path'

import { judgeMark, patientNecks, structureNames } from '../content/necks'
import { procedureStart, procedureSteps, stepStart } from '../content/procedure'
import { emergencies } from '../content/emergencies'
import { troubles } from '../content/troubles'
import {
  cartilageWarning,
  clockLabel,
  gapAt,
  judge,
  needlePass,
  type NeedleSetup,
} from '../neck/needlePass'
import { poseAt, restPose } from '../neck/pose'
import {
  arcStart,
  interspaceY,
  LUMEN_BACK,
  LUMEN_FRONT,
  RING_HALF_HEIGHT,
  ringY,
  TRACT_WALL,
  tractPath,
} from '../neck/space'
import { structures } from '../neck/structures'

const assets = path.join(process.cwd(), 'public/tracheostomy')

/** Entry on the skin that brings a needle at this tilt and depth through the wall at `level`. */
function setup(change: Partial<NeedleSetup> = {}, level = interspaceY(2)): NeedleSetup {
  const base = { entry: level, side: 0, tilt: 20, lean: 0, depth: 24, ettTip: 6, ...change }
  for (let i = 0; i < 8; i++) {
    const { crossing } = needlePass({ ...base, side: 0, lean: 0 })
    if (crossing) base.entry += level - crossing[1]
  }
  return change.entry === undefined ? base : { ...base, entry: change.entry }
}

describe('needle pass', () => {
  it('accepts a midline pass between rings 2 and 3 with the tip in the lumen', () => {
    const findings = judge(setup())
    expect(findings.map(({ ok }) => ok)).toEqual([true, true, true, true, true])
    expect(needlePass(setup()).place).toBe('lumen')
  })

  it.each([
    ['Level', setup({}, ringY(2))],
    ['Level', setup({}, interspaceY(4))],
    ['Level', setup({}, 2)],
    ['Midline', setup({ side: 6 })],
    ['Endotracheal tube', setup({ ettTip: -20 })],
    ['Depth', setup({ depth: 12 })],
    ['Depth', setup({ depth: 36 })],
    ['Angle', setup({ tilt: 0 })],
  ] as const)('marks the fault: %s', (title, bad) => {
    expect(judge(bad).find((finding) => finding.title === title)?.ok).toBe(false)
  })

  it('shows the patient’s left on the image left', () => {
    expect(needlePass(setup({ side: 5 })).hours).toBeLessThan(0)
    expect(clockLabel(0)).toBe("12 o'clock")
    expect(clockLabel(-2)).toBe("10 o'clock")
    expect(clockLabel(1.5)).toBe('half past 1')
  })

  it('reports a line that misses the trachea', () => {
    expect(judge(setup({ side: 20 }))).toHaveLength(1)
  })

  it('warns as soon as the needle reaches a ring, before anyone checks the pass', () => {
    const { wallDepth } = needlePass(setup({}, ringY(2)))
    const at = (depth: number) => needlePass(setup({ depth }, ringY(2))).cartilage
    expect(at(0)).toBeUndefined()
    expect(at(wallDepth! - 4)).toBeUndefined()
    expect(at(wallDepth! - 1)).toEqual({ on: { kind: 'ring', ring: 2 }, through: false })
    expect(at(wallDepth! + 1)).toEqual({ on: { kind: 'ring', ring: 2 }, through: true })
    expect(cartilageWarning(at(wallDepth! + 1)!).title).toBe('Needle through ring 2')
  })

  it('warns for the pass the owner reported: 11 mm below the cricoid, straight back, 22 mm deep', () => {
    const pass = needlePass({ entry: -11, side: 0, tilt: 0, lean: 0, depth: 22, ettTip: -2 })
    expect(pass.place).toBe('lumen')
    expect(pass.cartilage).toEqual({ on: { kind: 'ring', ring: 2 }, through: true })
  })

  it('stays quiet in every space between rings and off the trachea, at any depth', () => {
    for (let depth = 0; depth <= 50; depth += 1) {
      for (const ring of [1, 2, 3, 4])
        expect(needlePass(setup({ depth }, interspaceY(ring))).cartilage).toBeUndefined()
      expect(needlePass(setup({ side: 20, depth })).cartilage).toBeUndefined()
    }
  })

  it('agrees with the check, and always sends the learner to a level it accepts', () => {
    for (let entry = -42; entry <= 16; entry += 1) {
      const line = { entry, side: 0, tilt: 20, lean: 0, depth: 30, ettTip: 6 }
      const { gap, cartilage } = needlePass(line)
      const level = judge(line).find(({ title }) => title === 'Level')!
      expect(Boolean(cartilage)).toBe(gap!.kind === 'ring' || gap!.kind === 'cricoid')
      if (cartilage) expect(level.ok).toBe(false)
    }
    const move = (ring: number) =>
      cartilageWarning({ on: { kind: 'ring', ring }, through: true }).move
    expect(move(1)).toMatch(/down to the space below/)
    expect(move(2)).toMatch(/just above or below/)
    expect(move(3)).toMatch(/up to the space above/)
    expect(move(5)).toMatch(/rings 2 and 3/)
  })

  it('names rings, spaces, cricoid and membrane', () => {
    expect(gapAt(8).kind).toBe('membrane')
    expect(gapAt(2).kind).toBe('cricoid')
    for (let n = 1; n <= 4; n++) {
      expect(gapAt(ringY(n))).toEqual({ kind: 'ring', ring: n })
      expect(gapAt(interspaceY(n))).toEqual({ kind: 'space', ring: n })
    }
  })
})

describe('tube path', () => {
  it('crosses the wall between two rings and never in a ring', () => {
    for (const level of [interspaceY(1), interspaceY(2)]) {
      const { y, z } = tractPath(TRACT_WALL, level)
      expect(z).toBeCloseTo(10, 1)
      expect(Math.abs(y - level)).toBeLessThan(0.2)
      expect(gapAt(y).kind).toBe('space')
    }
    expect(RING_HALF_HEIGHT * 2).toBeLessThan(6.2)
  })

  it('runs down the middle of the lumen once inside', () => {
    const { z, ty } = tractPath(90, interspaceY(2))
    expect(z).toBeLessThan(LUMEN_FRONT)
    expect(z).toBeGreaterThan(-LUMEN_BACK)
    expect(ty).toBe(-1)
    expect(arcStart(interspaceY(2))).toBeGreaterThan(interspaceY(2))
  })
})

describe('animation keys', () => {
  it('uses only pose fields and rising times within each step', () => {
    const all = [
      ...procedureSteps.map(({ keys }) => keys),
      ...troubles.flatMap((trouble) => Object.values(trouble).filter(isKeys)),
      ...emergencies.flatMap(({ stages }) => stages.map(({ keys }) => keys)),
    ]
    expect(all.length).toBeGreaterThan(20)
    for (const keys of all) {
      const times = keys.map(({ at }) => at)
      expect([...times].sort((a, b) => a - b)).toEqual(times)
      for (const { at, pose } of keys) {
        expect(at).toBeGreaterThanOrEqual(0)
        expect(at).toBeLessThanOrEqual(1)
        for (const [name, value] of Object.entries(pose)) {
          expect(restPose).toHaveProperty(name)
          expect(Number.isFinite(value)).toBe(true)
        }
      }
    }
  })

  it('starts each step where the step before it ended', () => {
    let pose = procedureStart
    procedureSteps.forEach(({ keys }, i) => {
      expect(stepStart(i)).toEqual(pose)
      pose = poseAt(pose, keys, 1)
    })
  })

  it('eases between keys and holds the last value', () => {
    const keys = [
      { at: 0.5, pose: { wire: 10 } },
      { at: 1, pose: { wire: 20 } },
    ]
    const from = { ...restPose, wire: 0 }
    expect(poseAt(from, keys, 0).wire).toBe(0)
    expect(poseAt(from, keys, 0.25).wire).toBeCloseTo(5)
    expect(poseAt(from, keys, 0.5).wire).toBe(10)
    expect(poseAt(from, keys, 1).wire).toBe(20)
  })
})

function isKeys(value: unknown): value is (typeof procedureSteps)[number]['keys'] {
  return (
    Array.isArray(value) && value.length > 0 && typeof value[0] === 'object' && 'pose' in value[0]
  )
}

describe('assets', () => {
  it('has a mesh in the model for every structure that can be picked', () => {
    const glb = readFileSync(path.join(assets, 'neck/v1/neck.glb'))
    const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8')) as {
      nodes: { name?: string }[]
    }
    const names = new Set(json.nodes.map(({ name }) => name))
    for (const { meshes } of structures) for (const mesh of meshes) expect(names).toContain(mesh)
  })

  it('has labeled ultrasound frames for every neck', () => {
    const { necks } = JSON.parse(
      readFileSync(path.join(assets, 'ultrasound/v1/frames.json'), 'utf8'),
    ) as { necks: Record<string, { frames: { y: number; seen: [string, ...number[]][] }[] }> }
    for (const { id } of patientNecks) {
      const { frames } = necks[id]
      expect(frames[0].y).toBeGreaterThan(frames[frames.length - 1].y)
      const seen = new Set(frames.flatMap((frame) => frame.seen.map(([name]) => name)))
      expect(seen).toContain('ring')
      expect(seen).toContain('cricoid')
      const unnamed = ['strap', 'sternomastoid', 'bone']
      for (const name of seen)
        if (!unnamed.includes(name)) expect(structureNames).toHaveProperty(name)
    }
  })

  it('keeps the high artery away from an accepted puncture', () => {
    expect(judgeMark('usual', interspaceY(2)).ok).toBe(true)
    expect(judgeMark('usual', interspaceY(4)).ok).toBe(false)
    expect(judgeMark('usual', 10).ok).toBe(false)
  })
})
