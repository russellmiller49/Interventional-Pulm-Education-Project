/** @jest-environment node */
import { currentGoals } from '../content/labs'
import type { Motion } from '../engine/rig'
import { current, goal, holdOn, play } from '../testing'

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

  it('reports harm after the goal was met, and the wall before the char', () => {
    const touching = current('forcedAPC', 3, 'argon', { gap: 0, flow: 0.8 })
    expect(holdOn(goal(currentGoals, 'ooze'), touching, 3)).toBe(
      'You met the goal, then went on. Argon is in the wall. Start again on fresh tissue. Keep the tip off it.',
    )
    const hot = (seconds: number) =>
      holdOn(
        goal(currentGoals, 'vessel'),
        current('forcedCOAG', 6, 'probe', { stops: false }),
        seconds,
      )
    expect(hot(1.6)).toMatch(/went on\. (The surface is black|The cartilage is burned)/)
    expect(hot(8)).toMatch(/through the wall, down to the artery/)
  })

  it('lets soft coagulation end by itself', () => {
    expect(play(goal(currentGoals, 'stop'), current('softCOAG', 6, 'probe', {}))).toBe('met')
  })
})
