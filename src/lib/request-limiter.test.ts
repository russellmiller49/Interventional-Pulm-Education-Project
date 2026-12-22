/** @jest-environment node */
import { createRequestLimiter } from './request-limiter'

const from = (address: string) => new Headers({ 'x-forwarded-for': `${address}, 10.0.0.1` })

it('limits each address, then lets it back in the next window', () => {
  const allow = createRequestLimiter({ perClient: 2, total: 10, windowMs: 1_000 })
  expect([allow(from('a'), 0), allow(from('a'), 1), allow(from('a'), 2)]).toEqual([
    true,
    true,
    false,
  ])
  expect(allow(from('b'), 3)).toBe(true)
  expect(allow(from('a'), 1_001)).toBe(true)
})

it('stops at the total however many addresses are claimed', () => {
  const allow = createRequestLimiter({ perClient: 2, total: 3, windowMs: 1_000 })
  expect(['a', 'b', 'c', 'd'].map((address) => allow(from(address), 0))).toEqual([
    true,
    true,
    true,
    false,
  ])
})
