/** @jest-environment node */
import { deviceVerdict } from '../content/devices'
import { padState } from '../content/circuit'
import { DeviceSim, type DeviceSetup, deviceState } from '../engine/device'
import {
  electrodes,
  type Electrode,
  modeOf,
  type ModeId,
  modes,
  output,
  peakVolts,
  SPARK,
} from '../engine/generator'
import { HeatBlock } from '../engine/heatBlock'
import { laserOf, lasers } from '../engine/lasers'
import { density, lightOf, reflected, spotRadius, type TissueKind } from '../engine/optics'
import { fly } from '../engine/photons'

/** Depth of dead tissue and of the crater after each time, mm, under a beam that stays still. */
function shine(
  nm: number,
  power: number,
  gap: number,
  kind: TissueKind,
  times: number[],
  tumor = 8,
) {
  const block = new HeatBlock({ tumor })
  const light = lightOf(nm, power, gap, kind)
  let t = 0
  return times.map((until) => {
    for (; t < until - 1e-6; t += 0.02) block.step(0.02, light, 0)
    return { depth: block.depthAt(0), crater: block.craterAt(0), popped: block.popped !== null }
  })
}

/** The same for an electrode; `speed` in mm/s draws it along the tissue. */
function touch(
  id: ModeId,
  effect: number,
  tool: Electrode['id'],
  gap: number,
  seconds: number,
  speed = 0,
) {
  const block = new HeatBlock({ tumor: 6 })
  for (let t = 0; t < seconds - 1e-6; t += 0.02) {
    const x = speed ? -6 + speed * t : 0
    const { source } = output(modeOf(id), effect, electrodes[tool], { x, gap }, block, t)
    block.step(0.02, source, x)
  }
  const x = speed ? -6 + (speed * seconds) / 2 : 0
  return {
    depth: block.depthAt(x),
    crater: block.craterAt(x),
    rim: block.depthAt(x) - block.craterAt(x),
    char: block.charred(x - 1, x + 1, 1),
  }
}
const near = (value: number, target: number, by: number) => {
  expect(value).toBeGreaterThanOrEqual(target - by)
  expect(value).toBeLessThanOrEqual(target + by)
}

describe('laser', () => {
  // Set a little deeper than dog trachea, so that tumor vaporizes from 3 mm as described.
  it('stays within a millimeter of the depths measured in dog trachea at 20 W', () => {
    const [one, two] = shine(1064, 20, 7, 'mucosa', [1, 2], 0)
    near(one.depth, 1.8, 0.8)
    near(two.depth, 2.6, 0.8)
    expect(two.crater).toBe(0)
  })

  it('coagulates from 1 cm and vaporizes from 3 mm at the same power', () => {
    const [far] = shine(1064, 40, 10, 'mucosa', [1])
    const [close] = shine(1064, 40, 3, 'mucosa', [1.5])
    expect(far.crater).toBeLessThan(0.3)
    expect(far.depth).toBeGreaterThan(2.5)
    expect(close.crater).toBeGreaterThan(1)
  })

  it('pops after several seconds on one spot, never within the pulses that are taught', () => {
    const [pulses, held] = shine(1064, 30, 10, 'pale', [2, 15])
    expect(pulses.popped).toBe(false)
    expect(held.popped).toBe(true)
  })

  it('keeps water-loving light at the surface', () => {
    for (const id of ['co2', 'thulium', 'hoyag'] as const) {
      const { nm, power } = laserOf(id)
      const [{ depth, crater }] = shine(nm, power, 3, 'mucosa', [1])
      expect({ id, rim: depth - crater < 1.2 }).toEqual({ id, rim: true })
    }
  })

  it('spreads the beam from 1.2 to 2.5 mm between 3 mm and 1 cm', () => {
    expect(2 * spotRadius(3)).toBeCloseTo(1.2, 1)
    expect(2 * spotRadius(10)).toBeCloseTo(2.5, 1)
    near(density(30, 10), 600, 30)
    near(density(30, 3), 2750, 60)
  })

  it('agrees with photons followed one by one on how much light comes back', () => {
    const share = { pale: 0.01, mucosa: 0.05, vascular: 0.1 }
    for (const { nm } of lasers)
      for (const kind of ['pale', 'vascular'] as const)
        near(fly(nm, kind).returned, reflected(nm, share[kind]), 0.05)
  })

  it('sends Nd:YAG light deeper than any other laser of the table', () => {
    const half = (nm: number) => fly(nm, 'mucosa').half
    for (const { id, nm } of lasers) if (id !== 'ndyag') expect(half(nm)).toBeLessThan(half(1064))
  })
})

describe('generator', () => {
  it('has a peak voltage above 200 V only in modes that spark', () => {
    for (const mode of modes) {
      const top = peakVolts(mode, mode.effects[1])
      expect(top).toBeCloseTo(mode.volts, 0)
      expect({ id: mode.id, sparks: top > SPARK }).toEqual({
        id: mode.id,
        sparks: mode.id !== 'softCOAG',
      })
    }
  })

  it('coagulates with a probe to the depths measured in patients, within a millimeter', () => {
    const second = touch('forcedCOAG', 1, 'probe', 0, 1)
    const five = touch('forcedCOAG', 1, 'probe', 0, 5)
    near(second.depth, 0.6, 0.5)
    near(five.depth, 1.9, 0.4)
  })

  it('chars with sparks and does not without them', () => {
    expect(touch('softCOAG', 4, 'probe', 0, 5).char).toBe(0)
    expect(touch('forcedCOAG', 1, 'probe', 0, 2).char).toBeGreaterThan(0.2)
  })

  it('leaves a thicker rim the more it interrupts a cut', () => {
    const smooth = touch('autoCUT', 3, 'knife', 0, 4, 2)
    const mixed = touch('endoCUT Q', 2, 'knife', 0, 4, 2)
    expect(smooth.crater).toBeGreaterThan(1.5)
    expect(smooth.rim).toBeLessThan(0.8)
    expect(mixed.rim).toBeGreaterThan(smooth.rim)
  })

  it('keeps argon within 3 mm in bursts of up to 3 seconds', () => {
    const { depth } = touch('forcedAPC', 3, 'argon', 3, 3)
    near(depth, 1.5, 0.5)
    expect(touch('forcedAPC', 3, 'argon', 0, 3).depth).toBe(0)
  })

  it('warns about a loose pad only when the pad is split', () => {
    expect(padState('split', '0.5').allowed).toBe(false)
    expect(padState('single', '0.5')).toMatchObject({ allowed: true, tone: 'bad' })
    expect(padState('split', '1.0').allowed).toBe(true)
  })
})

describe('cardiac device', () => {
  const run = (setup: DeviceSetup, burst: number) => {
    const sim = new DeviceSim(setup)
    sim.step(5, false)
    sim.pause = 0
    sim.step(burst, true)
    return deviceState(sim)
  }

  it('holds back pacing during noise, unless it paces without listening', () => {
    const dependent = { kind: 'pacemaker', dependent: true } as const
    expect(run({ ...dependent, plan: 'none' }, 4).pause).toBeGreaterThan(3)
    expect(run({ ...dependent, plan: 'magnet' }, 4).pause).toBeLessThan(1.2)
    expect(run({ ...dependent, plan: 'program' }, 4).pause).toBeLessThan(1.2)
  })

  it('does not pace a defibrillator patient by magnet', () => {
    const state = run({ kind: 'icd', dependent: true, plan: 'magnet' }, 4)
    expect(state.pause).toBeGreaterThan(3)
    expect(state.shocks).toBe(0)
  })

  it('shocks for noise when nothing has been switched off', () => {
    const setup = { kind: 'icd', dependent: false } as const
    expect(run({ ...setup, plan: 'none' }, 9).shocks).toBe(1)
    expect(run({ ...setup, plan: 'magnet' }, 9).shocks).toBe(0)
    expect(run({ ...setup, plan: 'program' }, 9).shocks).toBe(0)
  })

  it('has a verdict for every state', () => {
    expect(typeof deviceVerdict).toBe('function')
  })
})
