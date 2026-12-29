import {
  ventilationSimulationReducer,
  type VentilationAction,
  type VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import meta from './meta'
import {
  actionNote,
  attempts,
  emptyRun,
  examinations,
  expertPath,
  keyedReading,
  RESOLVED_GAP_CMH2O,
  observePeak,
  peakBrief,
  peakDebrief,
  peakStart,
  peakTasks,
  readings,
  readingsFor,
  treatments,
  type PeakRun,
  type PeakVariant,
  suctionFinding,
} from './logic'

/** The learner's session as the component drives it: every action, then the observer. */
class Session {
  state: VentilationSimulationState
  run: PeakRun
  constructor(variant: PeakVariant) {
    this.state = peakStart(variant)
    this.run = emptyRun(this.state)
  }
  act(action: VentilationAction) {
    this.state = ventilationSimulationReducer(this.state, action)
    this.run = observePeak(this.run, this.state)
  }
  /** Simulated seconds at the current speed, in the component's 0.1 s ticks. */
  wait(seconds: number) {
    const ticks = Math.round(seconds / (0.1 * this.state.speed))
    for (let i = 0; i < ticks; i += 1) this.act({ type: 'TICK', seconds: 0.1 })
  }
  waitUntil(done: () => boolean, maxSeconds: number) {
    for (let waited = 0; waited < maxSeconds && !done(); waited += 0.1 * this.state.speed)
      this.act({ type: 'TICK', seconds: 0.1 })
  }
  tasks() {
    return peakTasks(this.state, this.run)
  }
  done(id: string) {
    return this.tasks().find((task) => task.id === id)!.done
  }
}

const expectedCause: Record<PeakVariant, string> = {
  'case-1': 'secretions',
  'case-2': 'bronchospasm',
  'case-3': 'hme-or-ett',
}

const fixFor: Record<string, string> = {
  secretions: 'suction-airway',
  bronchospasm: 'bronchodilator',
  'hme-or-ett': 'remove-hme',
}

describe('peak-pressure-alarm', () => {
  it('lists one attempt per variant', () => {
    expect(Object.keys(attempts).sort()).toEqual([...meta.variants].sort())
  })

  describe.each(meta.variants)('variant %s', (variant) => {
    it('draws its own cause, with the alarm limit left where the case sets it', () => {
      const state = peakStart(variant)
      expect(state.branch).toBe(expectedCause[variant])
      expect(state.paused).toBe(false)
      expect(state.ventilator.settings.highPressureLimitCmH2O).toBe(60)
      expect(peakStart(variant).branch).toBe(state.branch)
    })

    it('completes every task and meets every debrief row on the expert path', () => {
      const session = new Session(variant)
      session.wait(3)
      expect(session.tasks().every((task) => !task.done)).toBe(true)

      // Measure first.
      session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
      session.waitUntil(() => session.done('hold'), 8)
      expect(session.done('hold')).toBe(true)
      const first = session.run.holds[0]
      expect(first.peak - first.plateau).toBeGreaterThan(RESOLVED_GAP_CMH2O)

      // Read it.
      session.run = { ...session.run, reading: keyedReading }
      expect(session.done('reading')).toBe(true)

      // Examine, then treat what was found.
      session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'assess-patient' })
      session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'inspect-circuit' })
      session.act({ type: 'PERFORM_INTERVENTION', interventionId: fixFor[session.state.branch] })
      expect(session.done('treat')).toBe(true)
      expect(session.done('reassess')).toBe(false)

      // Wait, at 30× as the note suggests for a bronchodilator, until the console's peak comes down.
      session.act({ type: 'SET_SPEED', speed: 30 })
      session.waitUntil(() => session.run.resolvedAt !== null, 900)
      expect(session.run.resolvedAt).not.toBeNull()
      session.act({ type: 'SET_SPEED', speed: 1 })
      session.waitUntil(
        () => session.state.measurements.peakPressureCmH2O < session.run.openingPeak - 10,
        20,
      )

      // Reassess.
      session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
      session.waitUntil(() => session.done('reassess'), 8)
      expect(session.tasks().map((task) => [task.id, task.done])).toEqual([
        ['hold', true],
        ['reading', true],
        ['treat', true],
        ['reassess', true],
      ])

      const { rows, teaching } = peakDebrief(session.state, session.run)
      expect(rows.length).toBeGreaterThanOrEqual(3)
      expect(rows.length).toBeLessThanOrEqual(5)
      for (const row of rows) expect([row.label, row.met]).toEqual([row.label, true])
      expect(teaching.cause).not.toMatch(/were the cause/)
      expect(expertPath(session.state)).toHaveLength(4)
    })
  })

  it('does not count a repeat hold taken before the console shows the peak down', () => {
    const session = new Session('case-3')
    session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
    session.waitUntil(() => session.done('hold'), 8)
    session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'inspect-circuit' })
    session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'remove-hme' })
    session.waitUntil(() => session.run.resolvedAt !== null, 30)
    // At once, while the console still shows the old peak.
    session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
    session.waitUntil(() => session.run.holds.length === 2, 8)
    expect(session.run.holds[1].peak).toBeGreaterThan(session.run.openingPeak - 5)
    expect(session.done('reassess')).toBe(false)
    // Once it has come down, the same maneuver does count.
    session.waitUntil(
      () => session.state.measurements.peakPressureCmH2O < session.run.openingPeak - 10,
      20,
    )
    session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
    session.waitUntil(() => session.done('reassess'), 8)
    expect(session.done('reassess')).toBe(true)
  })

  it('leaves the reading and the measure-first rows unmet when the learner treats first', () => {
    const session = new Session('case-1')
    session.wait(2)
    session.act({ type: 'SET_CONTROL', control: 'vtMl', value: 350 })
    session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'bronchodilator' })
    session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'suction-airway' })
    session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
    session.waitUntil(() => session.done('hold'), 8)
    session.run = { ...session.run, reading: readings[2].id }
    const { rows, teaching } = peakDebrief(session.state, session.run)
    const met = Object.fromEntries(rows.map((row) => [row.label, row.met]))
    expect(met).toMatchObject({
      'Measured before treating': false,
      'Peak against plateau': false,
      'The cause': true,
      Safety: false,
    })
    // The bronchodilator did nothing for secretions, and the teaching says why.
    expect(teaching.cause).toMatch(/relaxes muscle it was not made of/)
  })

  it('leaves the treatment open when the wrong cause is treated', () => {
    const session = new Session('case-3')
    session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
    session.waitUntil(() => session.done('hold'), 8)
    session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'bronchodilator' })
    session.act({ type: 'SET_SPEED', speed: 30 })
    session.wait(420)
    expect(session.done('treat')).toBe(false)
    expect(session.done('reassess')).toBe(false)
    const row = peakDebrief(session.state, session.run).rows.find((r) => r.label === 'The cause')!
    expect(row.met).toBe(false)
  })

  it('answers each bedside action from what the reducer did with it', () => {
    let state = peakStart('case-3')
    const press = (id: Parameters<typeof actionNote>[2]) => {
      const before = state
      state = ventilationSimulationReducer(state, {
        type: 'PERFORM_INTERVENTION',
        interventionId: id,
      })
      return actionNote(before, state, id)
    }
    expect(press('remove-hme')).toMatch(/Inspect the circuit first/)
    expect(press('assess-patient')).toBe('Bilateral chest excursion is present.')
    expect(press('inspect-circuit')).toBe('The HME appears loaded and resistive.')
    expect(press('remove-hme')).toMatch(/if the HME is the cause/)
    expect(press('remove-hme')).toBe('Already done.')
    expect(press('suction-airway')).toMatch(/will not advance beyond the tube/)
    expect(press('suction-airway')).toMatch(/will not advance beyond the tube/)
  })

  it('writes no builder, scoring or correctness words in anything the learner reads', () => {
    const refused =
      /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i
    for (const variant of meta.variants) {
      const session = new Session(variant)
      session.act({ type: 'PERFORM_HOLD', hold: 'inspiratory' })
      session.waitUntil(() => session.done('hold'), 8)
      // Two treatments, so every cause's explanation of a non-response is read too.
      session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'bronchodilator' })
      session.act({ type: 'PERFORM_INTERVENTION', interventionId: 'suction-airway' })
      const { rows, teaching } = peakDebrief(session.state, session.run)
      expect(teaching.cause.split('. ').length).toBeGreaterThan(2)
      const copy = [
        ...peakBrief(session.state),
        ...session.tasks().flatMap((task) => [task.label, task.detail]),
        ...rows.flatMap((row) => [row.label, row.yours, row.expected]),
        teaching.split,
        teaching.cause,
        teaching.effort,
        ...expertPath(session.state),
        ...readings.map((option) => option.label),
        ...[...examinations, ...treatments].map((action) => action.label),
        ...[...examinations, ...treatments].map((action) =>
          actionNote(session.state, session.state, action.id),
        ),
      ]
      for (const line of copy) expect(line ?? '').not.toMatch(refused)
    }
  })

  it('offers three readings, the keyed one in a different place for each patient', () => {
    expect(readings).toHaveLength(3)
    const places = (['case-1', 'case-2', 'case-3'] as const).map((variant) => {
      const offered = readingsFor(variant).map((option) => option.id)
      expect(new Set(offered)).toEqual(new Set(readings.map((option) => option.id)))
      return offered.indexOf(keyedReading)
    })
    expect(new Set(places).size).toBe(3)
  })
})

it('says whether the suction catheter passed in this patient', () => {
  expect(suctionFinding(peakStart('case-1'))).toBe('The catheter advances freely.')
  expect(suctionFinding(peakStart('case-3'))).toBe('The catheter will not advance beyond the tube.')
})
