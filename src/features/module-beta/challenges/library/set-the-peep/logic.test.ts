import type {
  VentilationAction,
  VentilationSimulationState,
  VentilatorControlKey,
} from '@/features/mechanical-ventilation/engine'
import { plateauAcquisition } from '@/features/mechanical-ventilation/content/plateauAcquisition'
import { drivingPressureReadout } from '@/features/mechanical-ventilation/content/drivingPressure'
import meta from './meta'
import {
  drivingPressureAt,
  emptyRun,
  expertPath,
  holdBlocked,
  holdNote,
  observePeep,
  peepBrief,
  peepDebrief,
  peepTasks,
  settle,
  settleProblem,
  totalPeepAt,
  type PeepRun,
  type PeepVariant,
} from './logic'
import { definitions, openPatient, peepReducer } from './ventilator'

const refused =
  /simulat|\bmodel|authored|preset|synthetic|\bengine\b|reducer|\bseed\b|\bstate\b|score|points|grade|\bpass(es)?\b|mastery|\bexam\b|quiz|competenc|\bwrong\b|incorrect|\bcorrect\b/i

/** The learner's session as the component drives it: every action, then the observer. */
class Session {
  state: VentilationSimulationState
  run: PeepRun
  readonly notes: string[] = []
  constructor(readonly variant: PeepVariant) {
    this.state = { ...openPatient(variant), paused: false }
    this.run = emptyRun(this.state)
  }
  act(action: VentilationAction) {
    this.state = peepReducer(this.variant, this.state, action)
    const next = observePeep(this.run, this.state)
    if (next.lastHoldEnd !== this.run.lastHoldEnd) {
      const note = holdNote(this.variant, this.run, next)
      if (note) this.notes.push(note)
    }
    this.run = next
  }
  wait(seconds: number) {
    for (let i = 0; i < Math.round(seconds * 10); i += 1) this.act({ type: 'TICK', seconds: 0.1 })
  }
  set(control: VentilatorControlKey, value: number) {
    this.act({ type: 'SET_CONTROL', control, value })
  }
  /** Turns PEEP one step at a time, as the console's + and − do. */
  turnPeep(to: number) {
    for (let now = this.state.ventilator.settings.peepCmH2O; now !== to; ) {
      now += Math.sign(to - now)
      this.set('peepCmH2O', now)
    }
  }
  hold(hold: 'inspiratory' | 'expiratory') {
    this.wait(8.2)
    expect(holdBlocked(this.state, this.run)).toBeNull()
    this.act({ type: 'PERFORM_HOLD', hold })
    const from = this.run.lastHoldEnd
    for (let i = 0; i < 120 && this.run.lastHoldEnd === from; i += 1) this.wait(0.1)
    expect(this.run.lastHoldEnd).toBeGreaterThan(from)
  }
  leave() {
    const result = settle(this.variant, this.state, this.run)
    this.run = result.run
    return result.note
  }
  tasks() {
    return peepTasks(this.variant, this.run).map((task) => task.done)
  }
  level(peep: number) {
    return this.run.levels.find((level) => level.peep === peep)!
  }
  driving(peep: number) {
    return drivingPressureAt(this.run, this.level(peep))!
  }
  rows() {
    return peepDebrief(this.variant, this.state, this.run).rows
  }
  row(label: string) {
    return this.rows().find((row) => row.label === label)!
  }
}

/** Each expert path, through the actions the console's controls dispatch. */
const experts: Record<PeepVariant, (session: Session) => void> = {
  'case-1': (session) => {
    session.turnPeep(8)
    session.hold('inspiratory')
    session.turnPeep(12)
    session.hold('inspiratory')
    session.wait(90)
  },
  'case-2': (session) => {
    session.turnPeep(14)
    session.hold('inspiratory')
    session.turnPeep(10)
    session.hold('inspiratory')
    session.set('oxygenPercent', 60)
    session.wait(120)
  },
  'case-3': (session) => {
    session.set('ratePerMin', 14)
    session.hold('expiratory')
    session.wait(40)
  },
}

function expert(variant: PeepVariant) {
  const session = new Session(variant)
  session.wait(2)
  session.hold('inspiratory')
  session.hold('expiratory')
  experts[variant](session)
  return session
}

describe.each(meta.variants)('set-the-peep: %s', (variant) => {
  it('opens running, passive, with nothing done and nothing to leave her on', () => {
    const session = new Session(variant)
    session.wait(5)
    expect(session.tasks()).toEqual([false, false, false, false])
    expect(settleProblem(variant, session.state, session.run)).not.toBeNull()
    expect(session.state.patient.drive.effortAmplitudeCmH2O).toBe(0)
  })

  it('is solved by the expert path, with every row met', () => {
    const session = expert(variant)
    expect(session.tasks()).toEqual([true, true, true, false])
    expect(session.leave()).toBeNull()
    expect(session.tasks()).toEqual([true, true, true, true])
    const rows = session.rows()
    expect(rows.length).toBeLessThanOrEqual(6)
    for (const row of rows) expect([row.label, row.met]).toEqual([row.label, true])
  })

  it('stays finished whatever the ventilator does next', () => {
    const session = expert(variant)
    session.leave()
    const before = session.rows()
    session.turnPeep(18)
    session.wait(20)
    expect(session.tasks()).toEqual([true, true, true, true])
    expect(session.run.settled).not.toBeNull()
    expect(session.rows().map((row) => row.met)).toEqual(before.map((row) => row.met))
  })
})

describe('what each patient does with PEEP', () => {
  it('case-1 recruits: driving pressure falls from 8 and the pressure holds', () => {
    const session = expert('case-1')
    expect(session.driving(5)).toBeGreaterThan(15)
    expect(session.driving(8)).toBeLessThan(13)
    expect(session.driving(12)).toBeLessThan(13)
    expect(session.level(12).spo2).toBeGreaterThan(session.level(5).spo2 + 5)
    expect(session.level(12).map).toBeGreaterThan(75)
  })

  it('case-2 overdistends: driving pressure, plateau and blood pressure all go the wrong way at 14', () => {
    const session = new Session('case-2')
    session.hold('inspiratory')
    session.hold('expiratory')
    session.turnPeep(14)
    session.hold('inspiratory')
    session.wait(60)
    expect(session.driving(14)).toBeGreaterThan(session.driving(12) + 8)
    expect(session.level(14).plateau).toBeGreaterThan(30)
    expect(session.level(14).map).toBeLessThan(65)
    expect(session.level(14).spo2).toBeLessThan(session.level(12).spo2)
  })

  it('case-3 traps gas: PEEP goes straight onto the plateau, and rate is what empties her', () => {
    const session = new Session('case-3')
    session.hold('inspiratory')
    session.hold('expiratory')
    expect(session.level(5).totalPeep).toBeGreaterThan(18)
    expect(session.driving(5)).toBeLessThan(9)
    session.turnPeep(8)
    session.hold('inspiratory')
    session.wait(60)
    expect(session.level(8).plateau! - session.level(5).plateau!).toBeCloseTo(3, 0)
    expect(session.state.patient.hemodynamics.mapMmHg).toBeLessThan(
      openPatient('case-3').patient.hemodynamics.mapMmHg - 1,
    )
    expect(session.tasks()[2]).toBe(false)
  })

  it('opens the first two on the same saturation and pressure', () => {
    const [a, b] = (['case-1', 'case-2'] as const).map((variant) => openPatient(variant).patient)
    expect(b.gasExchange.spo2Percent).toBe(a.gasExchange.spo2Percent)
    expect(b.hemodynamics.mapMmHg).toBe(a.hemodynamics.mapMmHg)
  })

  it('works the driving pressure as the module does', () => {
    const session = new Session('case-1')
    session.hold('inspiratory')
    const readout = drivingPressureReadout(
      plateauAcquisition(session.state),
      session.state.ventilator.settings.peepCmH2O,
      session.state.measurements.intrinsicPeepCmH2O,
    )
    session.hold('expiratory')
    expect(session.driving(5)).toBeCloseTo(readout.valueCmH2O!, 0)
  })
})

describe('mistakes the debrief names', () => {
  it('turning PEEP up before measuring', () => {
    const session = new Session('case-1')
    session.wait(1)
    session.turnPeep(10)
    session.hold('inspiratory')
    session.hold('expiratory')
    expect(session.row('Measured before changing').met).toBe(false)
    expect(session.row('Measured before changing').yours).toMatch(/before both holds/)
  })

  it('going on up after a plateau over 30', () => {
    const session = new Session('case-2')
    session.hold('inspiratory')
    session.hold('expiratory')
    session.turnPeep(14)
    session.hold('inspiratory')
    session.turnPeep(16)
    session.hold('inspiratory')
    session.turnPeep(12)
    const row = session.row('When a plateau went over 30')
    expect(row.met).toBe(false)
    expect(row.yours).toMatch(
      /at PEEP 14, and you went up to 16.*at PEEP 16, and you went down to 12/,
    )
  })

  it('answering trapped gas with more PEEP and a faster rate', () => {
    const session = new Session('case-3')
    session.hold('inspiratory')
    session.turnPeep(10)
    session.hold('inspiratory')
    session.set('ratePerMin', 28)
    session.wait(10)
    const row = session.row('Moves that cost her')
    expect(row.met).toBe(false)
    expect(row.yours).toMatch(/raised the rate to 28 b\/min and raised PEEP to 10/)
    expect(session.row('What the expiratory hold showed').met).toBe(false)
  })

  it('leaving too early is refused, and told what to look at', () => {
    const session = new Session('case-1')
    session.hold('inspiratory')
    session.hold('expiratory')
    expect(session.leave()).toMatch(/three PEEP levels/)
    session.turnPeep(6)
    session.hold('inspiratory')
    session.turnPeep(7)
    session.hold('inspiratory')
    session.set('oxygenPercent', 80)
    session.wait(120)
    expect(session.leave()).toMatch(/one you have not tried/)
    session.turnPeep(14)
    session.hold('inspiratory')
    expect(session.leave()).toMatch(/The limit is/)
    session.turnPeep(13)
    session.hold('inspiratory')
    session.turnPeep(12)
    session.hold('inspiratory')
    session.turnPeep(13)
    expect(session.leave()).toMatch(/What has the last step/)
    session.turnPeep(12)
    session.wait(120)
    expect(session.leave()).toBeNull()
    expect(session.row('Where you left her').met).toBe(false)
    expect(session.row('Where you left her').yours).toMatch(/4 times/)
  })

  it('leaving on a low saturation or a trapped lung is refused', () => {
    const open = new Session('case-2')
    open.hold('inspiratory')
    open.hold('expiratory')
    open.turnPeep(10)
    open.hold('inspiratory')
    open.turnPeep(8)
    open.hold('inspiratory')
    expect(open.leave()).toMatch(/what else raises it/)
    const trapped = new Session('case-3')
    trapped.hold('expiratory')
    expect(trapped.leave()).toMatch(/what is keeping the rest in/)
    trapped.set('ratePerMin', 14)
    expect(trapped.leave()).toMatch(/Measure her total PEEP at these settings/)
  })
})

it('any level from 8 to 12 can be defended in the first two patients', () => {
  for (const variant of ['case-1', 'case-2'] as const)
    for (const peep of [8, 10, 12]) {
      const session = new Session(variant)
      session.hold('inspiratory')
      session.hold('expiratory')
      for (const level of [8, 10, 12].filter((value) => value !== peep)) {
        session.turnPeep(level)
        session.hold('inspiratory')
      }
      session.turnPeep(peep)
      session.hold('inspiratory')
      session.set('oxygenPercent', 60)
      session.wait(150)
      expect([variant, peep, session.leave()]).toEqual([variant, peep, null])
    }
})

it('a hold on a changed breath is not compared with the others', () => {
  const session = new Session('case-1')
  session.hold('inspiratory')
  session.hold('expiratory')
  session.set('vtMl', 350)
  for (const peep of [8, 10]) {
    session.turnPeep(peep)
    session.hold('inspiratory')
  }
  expect(session.notes.at(-1)).toMatch(/cannot be compared/)
  expect(session.tasks()[2]).toBe(false)
  expect(totalPeepAt(session.run, session.level(10))).toBeNull()
})

it('holds are refused until she has had a few breaths, and changing mode does nothing', () => {
  const session = new Session('case-2')
  session.turnPeep(13)
  expect(holdBlocked(session.state, session.run)).toMatch(/few breaths/)
  session.wait(9)
  expect(holdBlocked(session.state, session.run)).toBeNull()
  const before = session.state
  session.act({ type: 'SELECT_MODE', mode: 'pressure-ac' })
  expect(session.state).toBe(before)
})

it('writes no builder or scoring words, and the brief gives nothing away', () => {
  for (const variant of meta.variants) {
    const brief = peepBrief(variant, openPatient(variant)).join(' ')
    expect(brief).not.toMatch(/asthma|wheez|ARDS|recruit|overdisten|trap|obstruct/i)
    const session = expert(variant)
    const { rows, teaching } = peepDebrief(variant, session.state, session.run)
    const unmet = new Session(variant)
    const copy = [
      brief,
      meta.title,
      meta.question,
      ...meta.skills,
      ...peepTasks(variant, session.run).flatMap((task) => [task.label, task.detail ?? '']),
      ...rows.flatMap((row) => [row.label, row.yours, row.expected]),
      ...unmet.rows().flatMap((row) => [row.label, row.yours, row.expected]),
      ...teaching.flatMap((part) => [part.heading, part.text]),
      ...expertPath(variant),
      ...session.notes,
      settleProblem(variant, unmet.state, unmet.run) ?? '',
    ]
    for (const line of copy) expect(line).not.toMatch(refused)
    expect(teaching.length).toBeLessThanOrEqual(4)
  }
})

it('keeps each patient on the case it came from', () => {
  expect(meta.variants.map((variant) => definitions[variant].id)).toEqual([
    'MV-01',
    'MV-01',
    'MV-06',
  ])
})

it('counts PEEP turned down far enough for the lung to close as a move that cost her', () => {
  const cost = (variant: PeepVariant, to: number) => {
    const session = new Session(variant)
    session.turnPeep(to)
    session.wait(60)
    const row = peepDebrief(variant, session.state, session.run).rows.find(
      (entry) => entry.label === 'Moves that cost her',
    )!
    return { row, spo2: session.state.patient.gasExchange.spo2Percent }
  }
  const down = cost('case-2', 4)
  expect(down.row).toMatchObject({ met: false, yours: 'You took PEEP down to 4.' })
  expect(down.spo2).toBeLessThan(76)
  // The debrief's saturations on 45% oxygen: near 82% on PEEP 10 and 78% on PEEP 8.
  const saturation = (to: number) => {
    const session = new Session('case-2')
    session.turnPeep(to)
    session.wait(180)
    return session.state.patient.gasExchange.spo2Percent
  }
  expect(Math.abs(saturation(10) - 82)).toBeLessThan(1.5)
  expect(Math.abs(saturation(8) - 78)).toBeLessThan(1.5)
  expect(cost('case-2', 8).row.met).toBe(true)
  // Dropping PEEP in the obstructed patient is the right direction.
  expect(cost('case-3', 0).row.met).toBe(true)
})
