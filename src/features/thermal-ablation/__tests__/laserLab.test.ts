/** @jest-environment node */
import { laserGoals } from '../content/labs'
import { goal, holdOn, laser, play } from '../testing'

describe('laser goals', () => {
  it('rewards deep, gentle coagulation and refuses a close beam', () => {
    const bulk = goal(laserGoals, 'bulk')
    expect(play(bulk, laser('ndyag', 30, 10, bulk.kind))).toBe('met')
    expect(play(bulk, laser('ndyag', 40, 3, bulk.kind))).toBe('lost')
    expect(play(bulk, laser('co2', 6, 3, bulk.kind), 6)).not.toBe('met')
  })

  it('takes off thin granulation with a shallow laser, not with a deep one', () => {
    const thin = goal(laserGoals, 'thin')
    expect(play(thin, laser('co2', 6, 3, thin.kind))).toBe('met')
    expect(play(thin, laser('ndyag', 30, 10, thin.kind))).toBe('lost')
  })

  it('needs a clean surface before light enters', () => {
    const bleed = goal(laserGoals, 'bleed')
    expect(play(bleed, laser('ndyag', 30, 10, bleed.kind))).toBe('lost')
    expect(play(bleed, laser('ndyag', 30, 10, bleed.kind, { rinse: true }))).toBe('met')
  })

  it('reports a pop after the goal was met', () => {
    const bulk = goal(laserGoals, 'bulk')
    expect(holdOn(bulk, laser('ndyag', 30, 10, bulk.kind), 3)).toBe('Done. The goal.')
    expect(holdOn(bulk, laser('ndyag', 30, 10, bulk.kind), 15)).toMatch(/went on\. It popped/)
  })

  it('pops only after long seconds on one spot', () => {
    const pop = goal(laserGoals, 'pop')
    expect(play(pop, laser('ndyag', 30, 10, pop.kind), 2)).toBe('open')
    expect(play(pop, laser('ndyag', 30, 10, pop.kind))).toBe('met')
    expect(play(pop, laser('ndyag', 30, 10, pop.kind, { motion: 'fast' }), 8)).toBe('open')
  })
})
