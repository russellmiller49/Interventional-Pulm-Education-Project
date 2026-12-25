import { BARREL_RADIUS, barrelAxis, CARINA, CORDS } from '../scene/space'
import {
  connect,
  type Hands,
  move,
  passageAt,
  START,
  tipOfHands,
  type Trainer,
} from '../sim/trainer'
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
})
