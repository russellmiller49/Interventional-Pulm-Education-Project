import { flow, freshFlood, type Handling } from '../chest/flood'
import { dose, judgeDwell } from '../content/delayed'
import { breathe, burns, type FreshGas, washout } from '../content/fire'
import { outlook } from '../content/plan'
import { judgeStent } from '../content/stents'
import { type Energy, ThermalBlock } from '../tissue/thermal'

const treat = (energy: Energy, power: number, seconds: number, tumor = 0) => {
  const block = new ThermalBlock({ tumor })
  block.step(seconds, energy, power)
  return block
}

describe('heat and cold in the airway wall', () => {
  it('kills as deep as contact cautery at 30 W did: 0.2, 0.4, 0.9 and 1.9 mm after 1, 2, 3 and 5 s', () => {
    for (const [seconds, depth] of [
      [1, 0.2],
      [2, 0.4],
      [3, 0.9],
      [5, 1.9],
    ])
      expect(Math.abs(treat('cautery', 30, seconds).deadDepth - depth)).toBeLessThan(0.4)
  })

  it('keeps argon plasma shallow, because the arc leaves dried tissue', () => {
    const [short, long] = [1, 5].map((seconds) => treat('argon', 30, seconds).deadDepth)
    expect(long).toBeLessThan(3)
    expect(long).toBeLessThan(short * 3)
  })

  it('sends Nd:YAG light deeper than either, and lets steam burst from below', () => {
    const laser = treat('ndyag', 40, 2, 6)
    expect(laser.deadDepth).toBeGreaterThan(5)
    expect(laser.popped).toBe(true)
    expect(treat('ndyag', 40, 1, 6).popped).toBe(false)
  })

  it('grows an ice ball wider than the tissue it kills', () => {
    const ice = treat('cryo', 1, 20, 4)
    expect(ice.iceDepth).toBeGreaterThan(ice.deadDepth)
    expect(ice.deadDepth).toBeGreaterThan(1)
    expect(ice.coldest).toBeLessThan(-40)
  })
})

describe('oxygen in the circuit', () => {
  it('falls from 60% to 30% in the times measured on the bench', () => {
    for (const gas of ['2', '5'] as FreshGas[])
      for (const part of ['inspired', 'expired'] as const) {
        const start = { inspired: 60, expired: 60 }
        expect(breathe(start, 21, gas, washout[gas][part])[part]).toBeCloseTo(30, 5)
      }
  })

  it('is still too high soon after the dial is turned down', () => {
    const start = { inspired: 60, expired: 60 }
    expect(burns(breathe(start, 30, '5', 30))).toBe(true)
    expect(burns(breathe(start, 30, '2', 60))).toBe(true)
    expect(burns(breathe(start, 30, '5', 240))).toBe(false)
  })
})

describe('bleeding between the lungs', () => {
  const after = (handling: Handling, seconds: number) => {
    let now = freshFlood
    for (let i = 0; i < seconds; i += 1) now = flow(now, handling, 1)
    return now
  }
  const open = { isolation: 'none', suction: false } as const

  it('spares the good lung when the bleeding side is down', () => {
    const [left, back, right] = (['left', 'back', 'right'] as const).map((position) =>
      after({ ...open, position }, 150),
    )
    expect(left.right).toBeLessThan(back.right)
    expect(back.right).toBeLessThan(right.right)
  })

  it('keeps the saturation up only with the bleeding side closed off', () => {
    expect(after({ ...open, position: 'left', isolation: 'blocker' }, 420).spo2).toBeGreaterThan(88)
    expect(after({ ...open, position: 'back' }, 420).spo2).toBeLessThan(75)
  })
})

describe('sizing and judging', () => {
  it('gives the ends of the tumor their dose only with the source beyond them', () => {
    expect(dose(28, 0, 10)).toBeCloseTo(1)
    expect(judgeDwell(24).good).toBe(false)
    expect(judgeDwell(48).good).toBe(true)
    expect(judgeDwell(70).good).toBe(false)
  })

  it('accepts a stent that covers both ends and is a little narrower than the airway', () => {
    const good = judgeStent(36, 11)
    expect([good.ends.good, good.fit.good]).toEqual([true, true])
    expect(judgeStent(28, 11).ends.good).toBe(false)
    expect(judgeStent(36, 9).fit.good).toBe(false)
    expect(judgeStent(36, 14).fit.good).toBe(false)
  })

  it('finds a lung worth opening only with open bronchi, blood flow and a recent collapse', () => {
    const lung = { open: true, weeks: 1, perfused: true }
    expect(outlook(lung).good).toBe(true)
    for (const change of [{ open: false }, { weeks: 8 }, { perfused: false }])
      expect(outlook({ ...lung, ...change }).good).toBe(false)
  })
})
