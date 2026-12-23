import { mcsStageLessonIds } from '@/features/mechanical-circulatory-support/content/stageLessons'
import { MCS_NUMBERS } from '@/features/mechanical-circulatory-support/content/teachingNumbers'
import { mcsStoryProblems } from '@/features/mechanical-circulatory-support/content/storyProblems'
import { mcsScenarioById } from '@/features/mechanical-circulatory-support/content/scenarios'
import meta from './meta'
import {
  HOLD_SECONDS,
  OPENING_LEVEL,
  PLACES,
  REPOSITION_LEVEL,
  TREATMENTS,
  VARIANTS,
  briefLines,
  causeOf,
  expertActions,
  expertPath,
  expertRun,
  levelOf,
  lowFlowReducer,
  lowFlowRows,
  lowFlowStart,
  lowFlowTasks,
  lowFlowTeaching,
  openingReadings,
  placeLabels,
  pumpAlarms,
  pumpFlow,
  rangeWords,
  treatmentLabels,
  treatmentReady,
  tryFromOpening,
  variantOf,
  wedgeIsOld,
  type LowFlowAction,
  type LowFlowState,
  type Variant,
} from './logic'

const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|software|score|points|grade|\bpass(es|ed)?\b|mastery|\bexam|\btest|quiz|competenc|\bwrong\b|incorrect|\bcorrect/i

function play(variant: Variant, actions: readonly LowFlowAction[], seconds = 3) {
  let state = lowFlowStart(variant)
  for (const action of actions) state = wait(lowFlowReducer(state, action), seconds)
  return state
}
function wait(state: LowFlowState, seconds: number) {
  let next = state
  for (let i = 0; i < seconds * 4; i++) next = lowFlowReducer(next, { type: 'TICK', seconds: 0.25 })
  return next
}
const done = (state: LowFlowState) =>
  lowFlowTasks(state)
    .filter((task) => task.done)
    .map((task) => task.id)
const row = (state: LowFlowState, label: string) =>
  lowFlowRows(state).find((candidate) => candidate.label === label)!
const up = (n: number): LowFlowAction[] =>
  Array.from({ length: n }, () => ({ type: 'LEVEL', change: 1 }))

describe('the three patients', () => {
  it.each(VARIANTS)('%s opens at P-4 on the same single alarm with nothing done', (variant) => {
    const state = lowFlowStart(variant)
    expect(levelOf(state.sim)).toBe(OPENING_LEVEL)
    expect(pumpAlarms(state.sim, false)).toEqual(['Low flow'])
    expect(done(state)).toEqual([])
    expect(done(wait(state, 60))).toEqual([])
    expect(state.sim.actionIds).toEqual([])
  })

  it('separates them by the filling pressures and the echo', () => {
    const rv = openingReadings('case-1')
    const deep = openingReadings('case-2')
    const dry = openingReadings('case-3')
    expect(rv.rap).toBeGreaterThanOrEqual(rv.wedge)
    expect(rv.papi).toBeLessThan(1)
    expect(deep.wedge).toBeGreaterThan(deep.rap + 5)
    expect(dry.rap).toBeLessThan(5)
    expect(dry.papi).toBeGreaterThan(rv.papi)
    const echo = (variant: Variant) =>
      lowFlowReducer(lowFlowStart(variant), { type: 'ECHO' }).run.echo
    expect(VARIANTS.map(echo)).toEqual(['correct', 'too-deep', 'correct'])
  })

  it('takes each patient from the module', () => {
    const rv = lowFlowStart('case-1').sim.patient
    const source = mcsScenarioById.get('LVAD-02')!.initialPatient
    expect(rv.rightVentricularContractility).toBe(source.rightVentricularContractility)
    expect(rv.pulmonaryVascularResistanceWU).toBe(source.pulmonaryVascularResistanceWU)
    expect(mcsScenarioById.get('IMP-02')!.initialDevice).toMatchObject({
      left: { position: 'too-deep' },
    })
    expect(
      mcsStoryProblems.find((story) => story.id === 'story-volume-for-suction')!.setup,
    ).toContainEqual({ type: 'SET_PATIENT_CONTROL', control: 'preloadPercent', value: 55 })
  })

  it('uses the register’s flow ranges and levels', () => {
    expect(MCS_NUMBERS.value('impella-cp-flow-by-level')).toContain('P-4 2.0–2.5')
    expect(rangeWords(4)).toBe('2.0–2.5 L/min')
    expect(rangeWords(6)).toBe('2.5–2.9 L/min')
    expect(MCS_NUMBERS.value('impella-reposition-p-level')).toBe(`P-${REPOSITION_LEVEL}`)
    expect(MCS_NUMBERS.value('impella-cp-inlet-depth')).toContain('3.5 cm')
    expect(MCS_NUMBERS.value('impella-cp-inlet-too-deep')).toContain('4 cm')
  })
})

describe('the expert path', () => {
  it.each(VARIANTS)('%s meets every task and row', (variant) => {
    const state = expertRun(variant)
    expect(done(state)).toEqual(['look', 'place', 'treat', 'return'])
    expect(lowFlowRows(state).filter((entry) => !entry.met)).toEqual([])
    expect(lowFlowRows(state).length).toBeLessThanOrEqual(6)
    expect(levelOf(state.sim)).toBe(6)
    expect(pumpAlarms(state.sim, true)).toEqual([])
    expect(expertPath(variant).length).toBeGreaterThan(3)
  })

  it('needs the hold, not one good moment', () => {
    const state = play('case-3', expertActions['case-3'].slice(0, -1))
    const back = lowFlowReducer(state, { type: 'LEVEL', change: 1 })
    expect(done(wait(back, HOLD_SECONDS - 2))).not.toContain('return')
    expect(done(wait(back, HOLD_SECONDS + 1))).toContain('return')
  })
})

describe('what goes amiss', () => {
  it.each(VARIANTS)('%s: turning the level up never brings the flow into range', (variant) => {
    const state = play(variant, up(5))
    expect(done(state)).toEqual([])
    expect(row(state, 'The level while the cause was there').met).toBe(false)
    expect(row(state, 'First change').met).toBe(false)
    expect(row(state, 'Before changing anything').met).toBe(false)
  })

  it('halves the flow and brings on suction when the level goes up on a failing right ventricle', () => {
    const tried = tryFromOpening('case-1', up(2))
    expect(tried.flowAfter).toBeLessThan(tried.flowBefore * 0.7)
    expect(tried.suction).toBe(true)
    const state = play('case-1', up(1))
    expect(state.run.note).toMatch(/suction alarm is on, and the pump moves less/)
    expect(row(state, 'The level while the cause was there').yours).toMatch(/suction alarm on/)
    expect(tryFromOpening('case-3', up(1)).suction).toBe(true)
  })

  it('names volume given to a failing right ventricle', () => {
    const state = play('case-1', [
      { type: 'WEDGE' },
      { type: 'ECHO' },
      { type: 'PLACE', place: 'veins' },
      ...Array.from({ length: 5 }, (): LowFlowAction => ({ type: 'TREAT', treatment: 'volume' })),
    ])
    expect(done(state)).toEqual(['look'])
    expect(row(state, 'Other treatments').yours).toMatch(/give volume/)
    expect(row(state, 'What was holding the flow down').met).toBe(false)
    expect(treatmentReady(state, 'volume')).toBe(false)
    expect(state.sim.metrics.rapMmHg).toBeGreaterThan(openingReadings('case-1').rap)
  })

  it('names a catheter moved at P-4, and the run can still finish', () => {
    const state = wait(
      play('case-2', [
        { type: 'WEDGE' },
        { type: 'ECHO' },
        { type: 'PLACE', place: 'pump' },
        { type: 'TREAT', treatment: 'reposition' },
        ...up(2),
      ]),
      HOLD_SECONDS,
    )
    expect(done(state)).toHaveLength(4)
    expect(row(state, 'Level when the catheter moved')).toMatchObject({ met: false, yours: 'P-4.' })
    expect(row(state, 'The level while the cause was there').met).toBe(true)
  })

  it.each(VARIANTS)('%s: only the fitting treatment brings the flow back', (variant) => {
    for (const treatment of TREATMENTS) {
      const presses = Array.from({ length: 5 }, (): LowFlowAction => ({ type: 'TREAT', treatment }))
      const state = play(variant, [{ type: 'ECHO' }, ...presses])
      const fits =
        (variant === 'case-1' && treatment === 'inotrope') ||
        (variant === 'case-2' && treatment === 'reposition') ||
        (variant === 'case-3' && treatment === 'volume')
      expect([treatment, done(state).includes('treat')]).toEqual([treatment, fits])
    }
  })

  it('will not take a place before the wedge and the echo, or reposition without the echo', () => {
    const state = play('case-2', [
      { type: 'PLACE', place: 'pump' },
      { type: 'TREAT', treatment: 'reposition' },
    ])
    expect(state.run.placements).toEqual([])
    expect(state.run.moves).toEqual([])
    expect(state.run.repositionedAt).toBeNull()
  })

  it('holds the position alarm back until the echo is in', () => {
    const { sim } = lowFlowStart('case-2')
    expect(pumpAlarms(sim, false)).not.toContain('Pump position')
    expect(pumpAlarms(sim, true)).toContain('Pump position')
  })
})

describe('the words', () => {
  it('never uses a refused word', () => {
    const copy: string[] = [
      meta.title,
      meta.question,
      ...meta.skills,
      ...briefLines,
      ...Object.values(placeLabels),
      ...Object.values(treatmentLabels),
    ]
    for (const variant of VARIANTS) {
      copy.push(...expertPath(variant))
      copy.push(...lowFlowTeaching(variant).flatMap(({ lead, text }) => [lead, text]))
      const actions: LowFlowAction[] = [
        { type: 'WEDGE' },
        { type: 'ECHO' },
        ...PLACES.map((place): LowFlowAction => ({ type: 'PLACE', place })),
        ...TREATMENTS.map((treatment): LowFlowAction => ({ type: 'TREAT', treatment })),
        ...up(6),
      ]
      let state = lowFlowStart(variant)
      for (const action of actions) {
        state = lowFlowReducer(state, action)
        copy.push(state.run.note ?? '')
      }
      copy.push(...lowFlowTasks(state).flatMap((task) => [task.label, task.detail ?? '']))
      copy.push(...lowFlowRows(state).flatMap((entry) => [entry.yours, entry.expected]))
    }
    for (const line of copy) expect(line).not.toMatch(refused)
  })

  it('gives nothing away in the shared opening, and each off-path note leaves the cause unnamed', () => {
    expect(briefLines.join(' ')).not.toMatch(
      /right ventric|volume|deep|position|suction|afterload/i,
    )
    for (const variant of VARIANTS) {
      const seen = play(variant, [{ type: 'WEDGE' }, { type: 'ECHO' }])
      for (const place of PLACES.filter((candidate) => candidate !== causeOf[variant])) {
        const { note } = lowFlowReducer(seen, { type: 'PLACE', place }).run
        expect(note).toMatch(/again/)
      }
    }
  })

  it('links to real sections', () => {
    for (const lesson of [meta.lesson, ...Object.values(meta.variantLessons)])
      expect(mcsStageLessonIds).toContain(
        new URL(lesson, 'https://x.test').searchParams.get('lesson'),
      )
    expect(variantOf('nonsense')).toBe('case-1')
    expect(pumpFlow(lowFlowStart('case-1').sim)).toBeGreaterThan(0)
  })
})

it('keeps the pulmonary artery diastolic pressure at or above the wedge, start to finish', () => {
  for (const variant of VARIANTS) {
    let state = lowFlowStart(variant)
    const check = () =>
      expect(state.sim.metrics.papDiastolicMmHg).toBeGreaterThanOrEqual(state.sim.metrics.pcwpMmHg)
    check()
    for (const action of expertActions[variant]) {
      state = lowFlowReducer(state, action)
      check()
      for (let i = 0; i < 12; i += 1) state = lowFlowReducer(state, { type: 'TICK', seconds: 0.25 })
      check()
    }
  }
})

it('marks a wedge taken before the last change', () => {
  let state = lowFlowReducer(lowFlowStart('case-3'), { type: 'WEDGE' })
  expect(wedgeIsOld(state)).toBe(false)
  state = lowFlowReducer(state, { type: 'TREAT', treatment: 'volume' })
  expect(wedgeIsOld(state)).toBe(true)
  expect(wedgeIsOld(lowFlowReducer(state, { type: 'WEDGE' }))).toBe(false)
})
