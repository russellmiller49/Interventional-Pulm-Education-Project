import {
  ventilationSimulationReducer,
  type VentilationAction,
  type VentilationSimulationState,
  type WaveformSample,
} from '@/features/mechanical-ventilation/engine'
import {
  breathStopIndex,
  completedBreath,
} from '@/features/mechanical-ventilation/engine/teachingBreath'
import meta from './meta'
import {
  BREATHS_IN_STEP,
  emptyRun,
  names,
  namesFor,
  observeStep,
  patients,
  readInterval,
  stepBrief,
  stepDebrief,
  stepStart,
  stepTasks,
  stopAt,
  type StepRun,
  type StepVariant,
} from './logic'

/** The learner's session as the component drives it: every action, then the observer. */
class Session {
  state: VentilationSimulationState
  run: StepRun
  frozen: readonly WaveformSample[] | null = null
  note = ''
  constructor(readonly variant: StepVariant) {
    this.state = stepStart(variant)
    this.run = emptyRun(this.state)
  }
  act(action: VentilationAction) {
    this.state = ventilationSimulationReducer(this.state, action)
    this.run = observeStep(this.variant, this.run, this.state)
  }
  wait(seconds: number) {
    for (let i = 0; i < Math.round(seconds / 0.1); i += 1) this.act({ type: 'TICK', seconds: 0.1 })
  }
  freeze() {
    this.frozen = this.state.waveforms
    this.act({ type: 'SET_PAUSED', paused: true })
  }
  goLive() {
    this.frozen = null
    this.act({ type: 'SET_PAUSED', paused: false })
  }
  use(index: number, moved = true) {
    const breath = completedBreath(this.frozen!)
    const result = readInterval(this.variant, this.run, this.frozen!, breath[index], moved)
    this.run = result.run
    this.note = result.note
  }
  done(id: string) {
    return stepTasks(this.variant, this.state, this.run).find((task) => task.id === id)!.done
  }
}

const expertValue: Record<StepVariant, number> = {
  weaning: 1.5,
  'after-surgery': 20,
  pneumonia: 100,
}

/** A setting a fellow might reach for that the case's rule does not accept. */
const mistake: Record<StepVariant, [VentilationAction & { type: 'SET_CONTROL' }, string]> = {
  weaning: [{ type: 'SET_CONTROL', control: 'triggerThreshold', value: 0.5 }, 'Flow trigger'],
  'after-surgery': [
    { type: 'SET_CONTROL', control: 'pressureSupportCmH2O', value: 12 },
    'ΔPsupport',
  ],
  pneumonia: [{ type: 'SET_CONTROL', control: 'pRampMs', value: 0 }, 'P-ramp'],
}

describe('breath-out-of-step', () => {
  it('has one patient per variant', () => {
    expect(Object.keys(patients).sort()).toEqual([...meta.variants].sort())
  })

  describe.each(meta.variants)('variant %s', (variant) => {
    const patient = patients[variant]

    it('opens running, out of step, with the brief read off the console', () => {
      const session = new Session(variant)
      expect(session.state.paused).toBe(false)
      expect(session.done('fix')).toBe(false)
      const [first] = stepBrief(variant, session.state)
      const settings = session.state.ventilator.settings
      if (settings.mode !== 'pressure-support') throw new Error('expected pressure support')
      expect(first).toContain(`ETS ${settings.etsPercent} %`)
      expect(first).toContain(`P-ramp ${settings.pRampMs} ms`)
    })

    it('completes every task and meets every debrief row on the expert path', () => {
      const session = new Session(variant)
      session.wait(8)
      session.freeze()
      const breath = completedBreath(session.frozen!)
      expect(breath.length).toBeGreaterThan(4)
      // The cursor can be put on the keyed stop on this patient's own breath.
      const keyed = breath
        .slice(0, -1)
        .findIndex((_, index) => stopAt(breath, index) === patient.keyedStop)
      expect(keyed).toBeGreaterThanOrEqual(0)
      session.use(keyed)
      expect(session.note).toMatch(/^That is where they part/)
      expect(session.done('locate')).toBe(true)

      session.run = { ...session.run, name: patient.caseId }
      session.act({ type: 'SET_CONTROL', control: patient.control, value: expertValue[variant] })
      expect(session.done('fix')).toBe(true)
      expect(session.done('hold')).toBe(false)

      session.goLive()
      session.wait(30)
      expect(session.done('hold')).toBe(true)

      const { rows, teaching } = stepDebrief(variant, session.state, session.run)
      expect(rows.length).toBeGreaterThanOrEqual(3)
      for (const row of rows) expect([row.label, row.met]).toEqual([row.label, true])
      expect(rows.find((row) => row.label === 'In step')!.yours).toMatch(
        /^In step from your first change/,
      )
      expect(teaching.located.length).toBeGreaterThan(20)
      expect(patient.path).toHaveLength(4)
    })

    it('leaves the place and the fix open on a typical mistake', () => {
      const session = new Session(variant)
      session.wait(8)
      session.freeze()
      const breath = completedBreath(session.frozen!)
      // Pressing "Use" without moving the cursor records nothing.
      session.use(breathStopIndex(breath, 'inspiration'), false)
      expect(session.run.intervals).toHaveLength(0)
      // Emptying, with no effort, is never where they part.
      const quiet = breath.findIndex((_, index) => stopAt(breath, index) === 'expiration')
      session.use(quiet)
      expect(session.done('locate')).toBe(false)
      expect(session.note).toBe(patient.rationales.expiration)

      // A neighbouring label, then a setting the case does not accept.
      session.run = { ...session.run, name: 'MV-10' }
      const [action, label] = mistake[variant]
      session.act(action)
      session.goLive()
      session.wait(20)
      expect(session.done('fix')).toBe(false)
      expect(session.done('hold')).toBe(false)
      const rows = stepDebrief(variant, session.state, session.run).rows
      const met = Object.fromEntries(rows.map((row) => [row.label, row.met]))
      expect(met).toEqual({
        'Where on the breath': false,
        'What it is': false,
        'The setting': false,
        'In step': false,
      })
      expect(rows.find((row) => row.label === 'The setting')!.yours).toContain(label)
    })
  })

  it('reads the stop from the machine phase and the effort together', () => {
    // A premature cycle: the patient is still pulling after the push ends.
    const at = (time: number, phase: WaveformSample['phase'], pmusCmH2O: number) =>
      ({
        time,
        phase,
        pmusCmH2O,
        pawCmH2O: 10,
        flowLMin: 0,
        volumeMl: 0,
        triggered: time === 0,
        spontaneous: true,
      }) satisfies WaveformSample
    const early = [
      at(0, 'inspiration', -1),
      at(0.1, 'inspiration', -4),
      at(0.2, 'expiration', -6),
      at(0.3, 'expiration', -3),
      at(0.4, 'expiration', 0),
      at(0.5, 'expiration', -2),
      at(0.6, 'inspiration', -2.5),
    ]
    expect([0, 1, 2, 3, 4, 5].map((index) => stopAt(early, index))).toEqual([
      'trigger',
      'inspiration',
      'cycling',
      'cycling',
      'expiration',
      'trigger',
    ])
  })

  it('writes no builder, scoring or correctness words in anything the learner reads', () => {
    const refused =
      /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i
    for (const variant of meta.variants) {
      const session = new Session(variant)
      const patient = patients[variant]
      const { rows, teaching } = stepDebrief(variant, session.state, session.run)
      const copy = [
        ...stepBrief(variant, session.state),
        ...stepTasks(variant, session.state, session.run).flatMap((task) => [
          task.label,
          task.detail,
        ]),
        ...rows.flatMap((row) => [row.label, row.yours, row.expected]),
        teaching.located,
        teaching.setting,
        ...patient.path,
        ...Object.values(patient.rationales),
        ...names.map((name) => name.label),
      ]
      for (const line of copy) expect(line ?? '').not.toMatch(refused)
    }
  })

  it('offers six of the module’s mechanism labels, every keyed one among them', () => {
    expect(names).toHaveLength(6)
    for (const variant of meta.variants)
      expect(names.map((name) => name.id)).toContain(patients[variant].caseId)
    expect(BREATHS_IN_STEP).toBe(5)
  })
})

it('leaves flow below demand out for the pneumonia patient, where it would be a second answer', () => {
  expect(namesFor('pneumonia').map((name) => name.id)).not.toContain('MV-05')
  expect(namesFor('pneumonia').map((name) => name.id)).toContain(patients.pneumonia.caseId)
  expect(namesFor('weaning')).toBe(names)
})
