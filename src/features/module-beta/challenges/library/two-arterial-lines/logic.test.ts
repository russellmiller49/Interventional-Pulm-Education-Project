import { cardiohelpLearnLessonByScenarioId } from '@/features/cardiohelp-ecmo/content/learnLessons'
import meta from './meta'
import {
  SITES,
  SWEEP_LIMIT,
  VARIANTS,
  briefLines,
  expertActions,
  expertPath,
  expertRun,
  findings,
  linesReducer,
  linesRows,
  linesStart,
  linesTasks,
  linesTeaching,
  mixingLabels,
  mixingOf,
  openingSim,
  planLabels,
  readSite,
  variantOf,
  type LinesAction,
  type LinesState,
  type Variant,
} from './logic'

const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|software|score|points|\bgrade|\bpass(es|ed)?\b|mastery|\bexam|\btest|quiz|competenc|\bwrong\b|incorrect|\bcorrect/i

const tick: LinesAction = { type: 'SIM', action: { type: 'TICK' } }
const wait = (seconds: number): LinesAction[] => Array.from({ length: seconds }, () => tick)
const pumpUp: LinesAction = { type: 'SIM', action: { type: 'ROTARY_DELTA', delta: 1 } }
const pumpDown: LinesAction = { type: 'SIM', action: { type: 'ROTARY_DELTA', delta: -1 } }
const draw = (site: (typeof SITES)[number]): LinesAction => ({ type: 'SAMPLE', site })
const all = SITES.map(draw)
const run = (variant: Variant, actions: readonly LinesAction[]) =>
  actions.reduce(linesReducer, linesStart(variant))
const done = (state: LinesState) =>
  linesTasks(state)
    .filter((task) => task.done)
    .map((task) => task.id)
const row = (state: LinesState, label: string) =>
  linesRows(state).find((item) => item.label === label)!

it('keeps the readings each patient is built on', () => {
  expect(
    VARIANTS.map((variant) => {
      const f = findings(variant)
      return [
        f.right.sao2,
        f.femoral,
        f.returned,
        f.right.paco2,
        f.right.ph,
        f.pulse,
        f.after.sao2,
        f.after.paco2,
        f.after.ph,
      ]
    }),
  ).toMatchInlineSnapshot(`
    [
      [
        78,
        99,
        99,
        46,
        7.36,
        28,
        86,
        46,
        7.36,
      ],
      [
        80,
        78,
        61,
        90,
        7.07,
        18,
        96,
        48,
        7.34,
      ],
      [
        96,
        99,
        99,
        62,
        7.23,
        18,
        96,
        54,
        7.29,
      ],
    ]
  `)
})

it.each(VARIANTS)('%s: starts with nothing done, and time alone does nothing', (variant) => {
  expect(done(linesStart(variant))).toEqual([])
  expect(done(run(variant, wait(300)))).toEqual([])
})

it.each(VARIANTS)('%s: the expert path meets every task and every row', (variant) => {
  let state = linesStart(variant)
  const said: string[] = []
  for (const action of expertActions(variant)) {
    state = action ? linesReducer(state, action) : wait(30).reduce(linesReducer, state)
    if (state.run.note) said.push(state.run.note)
  }
  expect(state).toEqual(expertRun(variant))
  expect(linesTasks(state).filter((task) => !task.done)).toEqual([])
  expect(linesRows(state).filter((item) => !item.met)).toEqual([])
  const words = [
    ...said,
    ...briefLines,
    ...expertPath(variant),
    ...linesTeaching(variant).flatMap((item) => [item.lead, item.text]),
    ...linesRows(state).flatMap((item) => [item.label, item.yours, item.expected]),
    ...linesTasks(state).flatMap((task) => [task.label, task.detail ?? '']),
    ...Object.values(mixingLabels),
    ...Object.values(planLabels),
    ...(meta.skills as readonly string[]),
    meta.question,
  ]
  for (const line of words) expect(line).not.toMatch(refused)
})

it.each(VARIANTS)('%s: pressing every control does not finish it', (variant) => {
  const state = run(variant, [
    ...all,
    { type: 'PLACE', mixing: 'native' },
    { type: 'PLACE', mixing: 'circuit' },
    { type: 'PLACE', mixing: 'none' },
    pumpUp,
    { type: 'SWEEP', change: 1 },
    { type: 'TRACE_GAS_LINE' },
    { type: 'RECONNECT_GAS' },
    { type: 'RAISE_VENTILATOR' },
    ...wait(40),
    ...all,
    { type: 'PLAN', plan: 'raise' },
    { type: 'PLAN', plan: 'leave' },
  ])
  expect(done(state)).toEqual(['sample', 'place'])
})

it('needs all three samples before the mixing zone can be placed', () => {
  const state = run('case-1', [draw('right-radial'), { type: 'PLACE', mixing: 'native' }])
  expect(state.run.placements).toEqual([])
})

it('case-1: the pump and the sweep leave the right arm where it was', () => {
  const state = run('case-1', [
    ...all,
    ...Array.from({ length: 6 }, () => pumpUp),
    { type: 'SWEEP', change: 1 },
    ...wait(40),
  ])
  expect(readSite(state.sim, 'right-radial').sao2).toBe(findings('case-1').right.sao2)
  expect(row(state, 'First change')).toMatchObject({ met: false, yours: 'Changed the pump speed' })
  expect(row(state, 'Pump speed and sweep')).toMatchObject({ met: false })
  expect(row(state, 'Pump speed and sweep').yours).toMatch(/Pump taken to 3700 rpm.*4\.5 L\/min/)
})

it('case-1: a femoral repeat proves nothing, and the debrief says it came first', () => {
  const change: LinesAction[] = [...all, { type: 'RAISE_VENTILATOR' }, ...wait(20)]
  const femoral = run('case-1', [...change, draw('femoral')])
  expect(done(femoral)).not.toContain('confirm')
  expect(femoral.run.note).toMatch(/Which site shows what the brain is receiving/)
  const state = [draw('right-radial')].reduce(linesReducer, femoral)
  expect(done(state)).toContain('confirm')
  expect(row(state, 'First sample after the change')).toMatchObject({ met: false })
  expect(row(state, 'First sample after the change').yours).toMatch(/^Femoral/)
})

it('case-1: leaving the configuration is answered with the number, and named in the debrief', () => {
  const state = run('case-1', [
    ...all,
    { type: 'RAISE_VENTILATOR' },
    ...wait(20),
    draw('right-radial'),
    { type: 'PLAN', plan: 'leave' },
  ])
  expect(done(state)).not.toContain('plan')
  expect(state.run.note).toMatch(/still reads 86%/)
  expect(row(state, 'The configuration').met).toBe(false)
})

it('case-2: turning up the sweep or the pump brings no gas to the oxygenator', () => {
  const state = run('case-2', [...all, { type: 'SWEEP', change: 1 }, pumpUp, ...wait(60)])
  expect(readSite(state.sim, 'post-oxygenator').sao2).toBe(findings('case-2').returned)
  expect(row(state, 'First change')).toMatchObject({ met: false, yours: 'Changed the sweep' })
})

it('case-2: the supply cannot be reconnected before the line is traced', () => {
  expect(run('case-2', [{ type: 'RECONNECT_GAS' }]).sim.gas.sourceConnected).toBe(false)
})

it('case-2: a gas drawn at once is too early; settings put back still count', () => {
  const early = run('case-2', [
    ...all,
    pumpUp,
    { type: 'TRACE_GAS_LINE' },
    { type: 'RECONNECT_GAS' },
    pumpDown,
    draw('right-radial'),
  ])
  expect(done(early)).toContain('change')
  expect(done(early)).not.toContain('confirm')
  expect(early.run.note).toMatch(/Give it more time/)
  expect(done([...wait(30), draw('right-radial')].reduce(linesReducer, early))).toContain('confirm')
})

it('case-3: a large sweep rise is not one step', () => {
  const up = Array.from({ length: 6 }, (): LinesAction => ({ type: 'SWEEP', change: 1 }))
  const state = run('case-3', [...all, ...up, ...wait(30), draw('right-radial')])
  expect(done(state)).not.toContain('change')
  expect(state.sim.gas.sweepLpm - openingSim('case-3').gas.sweepLpm).toBeGreaterThan(SWEEP_LIMIT)
  expect(row(state, 'Pump speed and sweep')).toMatchObject({ met: false })
})

it('case-3: half a step is enough to show on the repeat gas', () => {
  const state = run('case-3', [
    ...all,
    { type: 'SWEEP', change: 1 },
    ...wait(30),
    draw('right-radial'),
  ])
  expect(done(state)).toContain('confirm')
})

it('treating before any gas is named in the debrief', () => {
  const state = run('case-1', [{ type: 'RAISE_VENTILATOR' }])
  expect(row(state, 'First change')).toMatchObject({
    met: false,
    yours: 'Raised ventilator support, before a right radial gas',
  })
})

it('answers a mixing zone that does not fit with the readings, not the answer', () => {
  for (const variant of VARIANTS)
    for (const mixing of ['native', 'circuit', 'none'] as const) {
      if (mixing === mixingOf[variant]) continue
      const note = run(variant, [...all, { type: 'PLACE', mixing }]).run.note!
      expect(note).toMatch(/\?$/)
      expect(note).not.toMatch(refused)
    }
})

it('opens every patient with the same words, and links lessons that exist', () => {
  expect(variantOf('nonsense')).toBe('case-1')
  for (const link of [meta.lesson, ...Object.values(meta.variantLessons)]) {
    const url = new URL(link, 'https://example.org')
    expect(url.pathname).toBe('/cardiohelp-ecmo/learn')
    expect(url.searchParams.get('track')).toBe('va')
    expect(cardiohelpLearnLessonByScenarioId.has(url.searchParams.get('lesson')!)).toBe(true)
  }
})
