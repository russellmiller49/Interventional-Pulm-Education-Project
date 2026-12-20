import { breathRun } from './Breath'
import { completedBreath } from '@/features/mechanical-ventilation/engine/teachingBreath'

it('shows two distinct rate changes with complete captured breaths supporting the respective answers', () => {
  const primary = breathRun(0)
  const optional = breathRun(1)
  expect(primary.after.values.rate).not.toBe(optional.after.values.rate)
  for (const { before, after } of [primary, optional]) {
    const a = completedBreath(before.waveforms)
    const b = completedBreath(after.waveforms)
    const emptying = (samples: typeof a) =>
      samples.at(-1)!.time - samples.find((sample) => sample.phase === 'expiration')!.time
    expect(after.values.rate).toBeGreaterThan(before.values.rate)
    expect(after.values.intrinsicPeep).toBeGreaterThan(before.values.intrinsicPeep)
    expect(b.at(-2)!.flowLMin).toBeLessThan(a.at(-2)!.flowLMin)
    expect(b.at(-2)!.flowLMin).toBeLessThan(0)
    expect(emptying(b)).toBeLessThan(emptying(a))
  }
})
