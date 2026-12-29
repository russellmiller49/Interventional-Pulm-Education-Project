import { poseAt, startOfStep } from '@/features/procedure-course/stage/pose'

import { ways } from '../course/otherWays'
import { axisOf, BARREL_RADIUS, barrelAxis, CARINA, CORDS, STOMA } from '../scene/space'
import {
  connect,
  type Hands,
  move,
  nextMove,
  passageAt,
  START,
  tipOfHands,
  type Trainer,
} from '../sim/trainer'
import { barrelInBronchus, yawOf } from '../sim/bronchus'
import { DEFAULT_SETTINGS, findingOf, settle, type Settings } from '../sim/ventilation'

const play = (moves: Partial<Hands>[], from: Trainer = START) =>
  moves.reduce((state, change) => move(state, change), from)

/** The way in that the lesson teaches. */
const TAUGHT: Partial<Hands>[] = [
  { depth: 24, angle: 76 },
  { angle: 50 },
  { depth: 44 },
  { angle: 32 },
  { depth: 58 },
  { angle: 16 },
  { depth: 72 },
  { angle: 10 },
  { depth: 84 },
  { angle: 7 },
  { depth: 96 },
  { angle: 3, lift: 2 },
  { depth: 108, lift: 0, angle: 2 },
  { depth: 122, angle: 1 },
  { roll: 90 },
  { depth: 150 },
  { roll: 180 },
  { depth: 224 },
]

describe('intubation trainer', () => {
  it('lets the taught sequence reach the trachea without touching anything', () => {
    let state = START
    for (const change of TAUGHT) {
      state = move(state, change)
      expect({ change, fault: state.fault }).toEqual({ change, fault: null })
    }
    expect(state.contacts).toEqual({})
    expect(state.epiglottis).toBe('under')
    expect(state.seen).toEqual(['uvula', 'epiglottis', 'arytenoids', 'cords', 'trachea'])
    expect(connect(state)).toBe('both-lungs')
  })

  it('stops at the cords while the lip still points forward', () => {
    const state = play([...TAUGHT.slice(0, 13), { depth: 160 }])
    expect(state.fault).toBe('cord')
    expect(tipOfHands(state.hands)[0]).toBeGreaterThan(CORDS - 1)
    expect(play([{ depth: 120 }, { roll: 90 }, { depth: 150 }], state).fault).toBeNull()
  })

  it('folds the epiglottis when the lip does not point forward', () => {
    const state = play([...TAUGHT.slice(0, 9), { roll: 90 }, { angle: 7 }, { depth: 110 }])
    expect(state.epiglottis).toBe('over')
    expect(state.fault).toBe('epiglottis-over')
    expect(play([{ depth: 80 }], state).epiglottis).toBe('free')
  })

  it('meets the palate when pushed on without lowering the handle', () => {
    expect(play([{ depth: 70 }]).fault).toBe('palate')
  })

  it('counts levering on the teeth', () => {
    expect(play([...TAUGHT.slice(0, 12), { angle: -4 }]).fault).toBe('teeth')
  })

  it('leaks until the highest side hole has passed the cords, and stops at the carina', () => {
    const early = play([...TAUGHT.slice(0, 17), { depth: 180 }])
    expect(connect(early)).toBe('leak')
    const deep = play([{ depth: 268 }], play(TAUGHT))
    expect(deep.fault).toBe('too-deep')
    expect(tipOfHands(deep.hands)[0]).toBeGreaterThan(CARINA)
  })

  it('keeps a straight barrel inside the passage when it lies along the trachea', () => {
    for (const depth of [110, 140, 180, 230]) {
      const [y, z] = barrelAxis(depth, 1.2).tip
      expect(Math.abs(z - passageAt(y).z)).toBeLessThan(BARREL_RADIUS)
    }
  })
})

describe('ventilation model', () => {
  const run = (change: Partial<Settings>, seconds = 60) => {
    const settings = { ...DEFAULT_SETTINGS, ...change }
    const lungs = settle(settings, seconds)
    return { ...lungs, finding: findingOf(settings, lungs) }
  }

  it('fills both lungs with the circuit closed and the tip in the trachea', () => {
    const lungs = run({})
    expect(lungs.finding).toBe('both')
    expect(lungs.spo2).toBeGreaterThan(95)
    expect(lungs.trapped).toBeLessThan(3)
  })

  it('loses the breath through an open top, an unpacked throat or holes above the cords', () => {
    expect(run({ capped: false }).spo2).toBeLessThan(85)
    const unpacked = run({ packed: false })
    expect(unpacked.finding).toBe('leak-throat')
    expect(run({ tip: 'high' }).flowLeft).toBeLessThan(unpacked.flowLeft)
  })

  it('needs an open end on a jet: capped, the chest fills and stays full', () => {
    const open = run({ mode: 'jet', capped: false })
    expect(open.finding).toBe('both')
    const capped = run({ mode: 'jet', capped: true })
    expect(capped.finding).toBe('stacking')
    expect(capped.trapped).toBeGreaterThan(16)
    expect(capped.spo2).toBeLessThan(open.spo2)
  })

  it('traps gas when the barrel is crowded or the rate is high', () => {
    const open = run({ mode: 'jet', capped: false })
    expect(run({ mode: 'jet', capped: false, crowded: true }).trapped).toBeGreaterThan(
      open.trapped + 3,
    )
    expect(run({ mode: 'jet', capped: false, crowded: true, rate: 24 }).trapped).toBeGreaterThan(
      run({ mode: 'jet', capped: false, crowded: true, rate: 8 }).trapped,
    )
  })

  it('shares a closed breath through the side holes but not a jet', () => {
    const closed = run({ tip: 'right' })
    const jet = run({ mode: 'jet', capped: false, tip: 'right' })
    expect(closed.flowLeft).toBeGreaterThan(jet.flowLeft + 0.5)
    expect(jet.finding).toBe('one-lung')
    expect(jet.spo2).toBeLessThan(closed.spo2 - 5)
  })

  it('clears carbon dioxide with bigger, slower high-frequency breaths', () => {
    const base = { mode: 'high-frequency', capped: false, rate: 160, drive: 18 } as const
    expect(run({ ...base, rate: 100, drive: 30 }).co2).toBeLessThan(run(base).co2 - 8)
  })

  it('keeps oxygen up on a weak high-frequency jet while CO₂ climbs', () => {
    for (const rate of [120, 150]) {
      const weak = run({ mode: 'high-frequency', capped: false, drive: 15, rate }, 120)
      expect(weak.finding).toBe('small-breaths')
      expect(weak.spo2).toBeGreaterThan(94)
      expect(weak.co2).toBeGreaterThan(58)
    }
    const usual = run({ mode: 'high-frequency', capped: false, drive: 25, rate: 120 }, 120)
    expect(usual.finding).toBe('both')
    expect(usual.co2).toBeLessThan(50)
  })

  it('names the cause of a high CO₂ in each mode', () => {
    expect(run({ rate: 8 }, 120).finding).toBe('few-breaths')
    expect(run({ rate: 12, crowded: true }, 120).finding).toBe('crowded')
    const jet = { mode: 'jet', capped: false } as const
    expect(run({ ...jet, rate: 6, drive: 50 }, 120).finding).toBe('few-breaths')
    expect(run({ ...jet, rate: 12, drive: 30 }, 120).finding).toBe('weak-jet')
    for (const rate of [6, 8])
      expect(run({ ...jet, rate, crowded: true }, 120).finding).toBe('crowded')
  })

  it('loses part of each jet when the holes lie above the cords', () => {
    for (const settings of [
      { mode: 'jet', drive: 50, rate: 12 },
      { mode: 'high-frequency', drive: 25, rate: 120 },
    ] as const) {
      const high = run({ ...settings, capped: false, tip: 'high' }, 120)
      expect(high.finding).toBe('leak-holes-jet')
      expect(high.spo2).toBeGreaterThan(94)
      expect(high.co2).toBeGreaterThan(run({ ...settings, capped: false }, 120).co2 + 10)
    }
  })

  it('answers each high CO₂ with a change that lowers it', () => {
    const settled = (change: Partial<Settings>) => run(change, 120).co2
    expect(settled({ rate: 14 })).toBeLessThan(settled({ rate: 8 }) - 15)
    expect(settled({ crowded: false })).toBeLessThan(settled({ crowded: true }) - 15)
    const jet = { mode: 'jet', capped: false } as const
    expect(settled({ ...jet, rate: 12, drive: 50 })).toBeLessThan(
      settled({ ...jet, rate: 12, drive: 30 }) - 15,
    )
  })

  it('calls the crowded jet a narrowed way out, and empties better when slowed', () => {
    for (const settings of [
      { mode: 'jet', drive: 50, rate: 12, slow: 6 },
      { mode: 'high-frequency', drive: 25, rate: 150, slow: 60 },
    ] as const) {
      const { slow, ...rest } = settings
      const crowded = run({ ...rest, capped: false, crowded: true }, 120)
      expect(crowded.finding).toBe('slow-exit')
      const slowed = run({ ...rest, rate: slow, capped: false, crowded: true }, 120)
      expect(slowed.trapped).toBeLessThan(crowded.trapped - 3)
    }
  })
})

describe('hints of the trainer', () => {
  it('lead from the lips to a connected barrel without a contact', () => {
    let state = START
    const acts: Record<ReturnType<typeof nextMove>, (hands: Hands) => Partial<Hands>> = {
      withdraw: ({ depth }) => ({ depth: depth - 6 }),
      'enter-more': ({ depth }) => ({ depth: depth + 4 }),
      'lower-handle': ({ angle }) => ({ angle: angle - (angle > 6 ? 3 : 1) }),
      'raise-handle': ({ angle }) => ({ angle: angle + 3 }),
      advance: ({ depth }) => ({ depth: depth + 4 }),
      'lip-front': () => ({ roll: 0 }),
      lift: ({ angle, lift }) => ({ angle: Math.max(1, angle - 2), lift: Math.min(2, lift + 1) }),
      'turn-lip': () => ({ roll: 90, lift: 0 }),
      'pass-cords': ({ depth }) => ({ depth: depth + 4 }),
      settle: ({ depth }) => ({ depth: depth + 6 }),
      connect: () => ({}),
    }
    const log: string[] = []
    for (let i = 0; i < 200 && nextMove(state) !== 'connect'; i += 1) {
      const next = nextMove(state)
      log.push(next)
      state = move(state, acts[next](state.hands))
    }
    expect({ end: nextMove(state), contacts: state.contacts, log: log.length < 120 }).toEqual({
      end: 'connect',
      contacts: {},
      log: true,
    })
    expect(connect(state)).toBe('both-lungs')
  })
})

describe('the other ways in', () => {
  const at = (id: string, step: number, t = 1) => {
    const { rest, steps } = ways.find((way) => way.id === id)!
    return poseAt(startOfStep(rest, steps, step), steps[step].keys, t)
  }

  it('end with the tip in the trachea, above the carina', () => {
    for (const { id, steps } of ways) {
      const pose = at(id, steps.length - 1)
      const [y] = axisOf(pose).tip
      expect(y).toBeGreaterThan(CARINA + 20)
      expect(y).toBeLessThan(STOMA[0] - 20)
      expect(pose).toMatchObject({ barrel: 1, roll: 180, blade: 0, spasm: 0 })
    }
  })

  it('keep a barrel through the stoma between the front and back walls', () => {
    const { steps } = ways.find(({ id }) => id === 'stoma')!
    for (let step = 1; step < steps.length; step += 1)
      for (let t = 0.05; t <= 1; t += 0.05) {
        const pose = at('stoma', step, t)
        const { tip } = axisOf(pose)
        // Centre of the tip never closer to the back wall (z = -7) than its own radius.
        expect(tip[1]).toBeGreaterThan(-7 + (pose.angle > 60 ? 1 : BARREL_RADIUS - 0.5))
      }
  })

  it('never have the larynx empty and the tube beyond reach before the barrel is in', () => {
    const { steps } = ways.find(({ id }) => id === 'tube')!
    steps.forEach((_, step) => {
      for (let t = 0; t <= 1; t += 0.05) {
        const pose = at('tube', step, t)
        const through = axisOf(pose).tip[0] < CORDS - 20
        // The cuff is empty before the tube moves, and the tube waits in the throat.
        if (pose.drawn > 0.5) expect(pose.cuff).toBe(0)
        if (!through) expect(pose.drawn).toBeLessThanOrEqual(108)
      }
    })
  })
})

describe('entering a main bronchus', () => {
  it('needs the head turned away from the target', () => {
    expect(barrelInBronchus(0, 20)).toEqual({ depth: -3, blocked: true, tip: 'trachea' })
    expect(barrelInBronchus(40, 20).tip).toBe('right')
    expect(yawOf(40)).toBeLessThan(0)
    expect(barrelInBronchus(-50, 20).tip).toBe('left')
    expect(yawOf(-50)).toBeGreaterThan(0)
    expect(barrelInBronchus(-25, 20).blocked).toBe(true)
  })

  it('leaves the other lung to the side holes, or to nothing on a jet', () => {
    const closed = settle({ ...DEFAULT_SETTINGS, tip: 'left' })
    const jet = settle({ ...DEFAULT_SETTINGS, mode: 'jet', capped: false, tip: 'left' })
    expect(closed.flowRight).toBeGreaterThan(jet.flowRight + 0.5)
  })
})
