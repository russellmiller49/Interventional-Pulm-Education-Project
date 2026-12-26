/** @jest-environment node */
import { currentGoals } from '../content/labs'
import type { Motion } from '../engine/rig'
import { current, goal, play } from '../testing'

describe('electrosurgery goals', () => {
  it('closes a vessel without sparks', () => {
    expect(play(goal(currentGoals, 'vessel'), current('softCOAG', 6, 'probe', {}))).toBe('met')
  })

  it('cuts a scar with a cutting output and a moving knife', () => {
    const cut = goal(currentGoals, 'cut')
    expect(play(cut, current('autoCUT', 3, 'knife', { motion: 'slow' }))).toBe('met')
    expect(play(cut, current('softCOAG', 6, 'knife', { motion: 'slow' }), 6)).not.toBe('met')
  })

  it('dries a surface with moving argon, and fails once the tip touches', () => {
    const ooze = goal(currentGoals, 'ooze')
    const argon = (gap: number, motion: Motion) =>
      play(
        ooze,
        current('forcedAPC', 3, 'argon', { gap, motion, flow: 0.8 }),
        motion === 'still' ? 6 : 15,
      )
    expect(argon(3, 'slow')).toBe('met')
    expect(argon(0, 'slow')).toBe('lost')
    expect(argon(3, 'still')).not.toBe('met')
  })

  it('lets soft coagulation end by itself', () => {
    expect(play(goal(currentGoals, 'stop'), current('softCOAG', 6, 'probe', {}))).toBe('met')
  })
})
