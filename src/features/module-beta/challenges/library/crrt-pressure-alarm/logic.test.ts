import {
  BEDSIDE_LABEL,
  PRESCRIBED_FLOW,
  SETTLE_SECONDS,
  SITES,
  VARIANT_IDS,
  alarmReducer,
  alarmRows,
  alarmStart,
  alarmTasks,
  alarmTeaching,
  expertPath,
  movedSignals,
  readingsOf,
  siteOf,
  variantOf,
  type AlarmAction,
  type AlarmState,
  type Signal,
  type Variant,
} from './logic'

const play = (state: AlarmState, ...actions: AlarmAction[]) => actions.reduce(alarmReducer, state)
const done = (state: AlarmState) =>
  alarmTasks(state)
    .filter((task) => task.done)
    .map((task) => task.id)
const row = (state: AlarmState, label: string) =>
  alarmRows(state).find((item) => item.label === label)!

const MOVED: Record<Variant, readonly Signal[]> = {
  'case-1': ['access'],
  'case-2': ['filter', 'drop', 'tmp'],
  'case-3': ['filter', 'return', 'tmp'],
}

const mark = (variant: Variant): AlarmAction => ({ type: 'MARK', signals: MOVED[variant] })
const recover: AlarmAction[] = [
  { type: 'PUMP', run: true },
  { type: 'TICK', seconds: SETTLE_SECONDS },
  { type: 'CHART' },
]
const expert = (variant: Variant): AlarmAction[] => [
  mark(variant),
  { type: 'PLACE', site: siteOf(variant) },
  { type: 'PUMP', run: false },
  { type: 'BEDSIDE', id: siteOf(variant) },
  ...recover,
]

describe('the three circuits', () => {
  it('start alike and alarm at the limits the module states', () => {
    const [access, filter, back] = VARIANT_IDS.map(alarmStart)
    expect(access.start).toEqual(filter.start)
    expect(access.start).toEqual(back.start)
    expect(access.start).toEqual({
      access: -39,
      filter: 115,
      return: 49,
      effluent: -20,
      drop: 41,
      tmp: 84,
    })
    expect(access.alarmed.access).toBeLessThan(-250)
    expect(filter.alarmed.drop - filter.start.drop).toBeGreaterThan(100)
    expect(back.alarmed.return).toBeGreaterThan(350)
  })

  it.each(VARIANT_IDS)('%s moves its own set of pressures', (variant) => {
    const state = alarmStart(variant)
    expect([...movedSignals(state.start, state.alarmed)].sort()).toEqual([...MOVED[variant]].sort())
  })

  it('falls back to the first patient for an unknown id', () => {
    expect(variantOf('nope')).toBe('case-1')
  })
})

describe.each(VARIANT_IDS)('%s', (variant) => {
  it('has nothing done at the start, and waiting does nothing', () => {
    expect(done(alarmStart(variant))).toEqual([])
    expect(done(play(alarmStart(variant), { type: 'TICK', seconds: 600 }))).toEqual([])
  })

  it('the expert path meets every task and every row', () => {
    const end = play(alarmStart(variant), ...expert(variant))
    expect(alarmTasks(end).every((task) => task.done)).toBe(true)
    expect(alarmRows(end).filter((item) => !item.met)).toEqual([])
    expect(alarmRows(end).length).toBeLessThanOrEqual(6)
    expect(alarmTeaching(end).length).toBeLessThanOrEqual(4)
    expect(expertPath(variant).join(' ')).toContain(BEDSIDE_LABEL[siteOf(variant)])
    for (const id of ['access', 'filter', 'return', 'drop', 'tmp'] as const)
      expect(Math.abs(readingsOf(end.sim)[id] - end.start[id])).toBeLessThanOrEqual(5)
  })

  it('freezes once the recovered pressures are charted', () => {
    const end = play(alarmStart(variant), ...expert(variant))
    expect(
      play(
        end,
        { type: 'PUMP', run: false },
        { type: 'FLOW', flow: 130 },
        { type: 'TICK', seconds: 60 },
      ),
    ).toBe(end)
  })

  it('cannot be finished by pressing everything in the wrong order', () => {
    const state = play(
      alarmStart(variant),
      { type: 'SILENCE' },
      ...SITES.map((site): AlarmAction => ({ type: 'PLACE', site })),
      { type: 'PUMP', run: false },
      ...SITES.map((id): AlarmAction => ({ type: 'BEDSIDE', id })),
      { type: 'BEDSIDE', id: 'anticoagulant' },
      { type: 'MARK', signals: ['access', 'filter', 'return', 'effluent', 'drop', 'tmp'] },
      ...recover,
    )
    expect(done(state)).toEqual([])
  })
})

it('will not compare readings with the pump stopped or at another blood flow', () => {
  const start = alarmStart('case-3')
  const paused = play(start, { type: 'PUMP', run: false }, mark('case-3'))
  expect(paused.run.marks).toEqual([])
  expect(paused.note).toMatch(/settles whatever the cause/)
  const slower = play(start, { type: 'FLOW', flow: 190 }, mark('case-3'))
  expect(slower.run.marks).toEqual([])
  expect(slower.note).toMatch(/charted at 220/)
})

it('names calling a return-side kink a clotting filter and changing the set', () => {
  const state = play(
    alarmStart('case-3'),
    { type: 'MARK', signals: ['return'] },
    mark('case-3'),
    { type: 'PLACE', site: 'filter' },
    { type: 'PLACE', site: 'return' },
    { type: 'PUMP', run: false },
    { type: 'BEDSIDE', id: 'filter' },
    { type: 'BEDSIDE', id: 'return' },
    ...recover,
  )
  expect(alarmTasks(state).every((task) => task.done)).toBe(true)
  expect(row(state, 'What had moved')).toMatchObject({ met: false, yours: 'Return at first' })
  expect(row(state, 'Where the resistance is').met).toBe(false)
  expect(row(state, 'First thing done at the bedside')).toMatchObject({
    met: false,
    yours: BEDSIDE_LABEL.filter,
  })
})

it('names raising the blood flow into an access problem, which makes it more negative', () => {
  const start = alarmStart('case-1')
  const raised = play(start, { type: 'FLOW', flow: 250 })
  expect(readingsOf(raised.sim).access).toBeLessThan(start.alarmed.access)
  const end = play(raised, { type: 'FLOW', flow: PRESCRIBED_FLOW }, ...expert('case-1'))
  expect(row(end, 'Blood flow while the alarm was on')).toMatchObject({
    met: false,
    yours: 'raised to 250 mL/min',
  })
})

it('names an anticoagulant given first, and a pump left stopped too long', () => {
  const end = play(
    alarmStart('case-1'),
    mark('case-1'),
    { type: 'PLACE', site: 'access' },
    { type: 'BEDSIDE', id: 'anticoagulant' },
    { type: 'PUMP', run: false },
    { type: 'TICK', seconds: 660 },
    { type: 'BEDSIDE', id: 'access' },
    ...recover,
  )
  expect(row(end, 'First thing done at the bedside').yours).toBe('Add an anticoagulant')
  expect(row(end, 'Time with the blood pump stopped')).toMatchObject({
    met: false,
    yours: '11 min',
  })
})

it('asks for the pump to be paused first, and for a minute before charting', () => {
  const placed = play(alarmStart('case-1'), mark('case-1'), { type: 'PLACE', site: 'access' })
  const early = play(placed, { type: 'BEDSIDE', id: 'access' })
  expect(early.run.cleared).toBe(false)
  expect(early.note).toMatch(/Pause treatment/)
  const restarted = play(
    placed,
    { type: 'PUMP', run: false },
    { type: 'BEDSIDE', id: 'access' },
    { type: 'PUMP', run: true },
    { type: 'CHART' },
  )
  expect(restarted.run.rechecked).toBeNull()
  expect(restarted.note).toMatch(/minute/)
})
