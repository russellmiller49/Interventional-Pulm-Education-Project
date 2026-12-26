import { cardiohelpScenarioById } from '@/features/cardiohelp-ecmo/content/scenarios'
import { challengeBySlug } from '../../catalog'
import meta from './meta'
import {
  CHECK_ACTION,
  PLACES,
  VARIANTS,
  VARIANT_IDS,
  baselineReadings,
  briefLines,
  causesOffered,
  circuitReducer,
  circuitRows,
  circuitStart,
  circuitTasks,
  circuitTeaching,
  clinicalSentences,
  consoleStatus,
  expertPath,
  fixLabel,
  openingRpm,
  placeLabel,
  readingsOf,
  specFor,
  supportModeOf,
  variantOf,
  type CircuitAction,
  type CircuitChallengeState,
  type Place,
  type Variant,
} from './logic'

const TICK: CircuitAction = { type: 'SIM', action: { type: 'TICK' } }
const DIAL_DOWN: CircuitAction = { type: 'SIM', action: { type: 'ROTARY_DELTA', delta: -1 } }
const DIAL_UP: CircuitAction = { type: 'SIM', action: { type: 'ROTARY_DELTA', delta: 1 } }
const CHECK: CircuitAction = { type: 'SIM', action: CHECK_ACTION }

/** A run, driven through the same actions the challenge's controls dispatch. */
class Bedside {
  state: CircuitChallengeState
  readonly notes: string[] = []
  constructor(readonly variant: Variant) {
    this.state = circuitStart(variant)
  }
  act(action: CircuitAction) {
    this.state = circuitReducer(this.state, action)
    if (this.state.note) this.notes.push(this.state.note)
    return this
  }
  wait(seconds: number) {
    for (let s = 0; s < seconds; s++) this.act(TICK)
    return this
  }
  place(place: Place) {
    return this.act({ type: 'PLACE', place })
  }
  fix(place: Place) {
    return this.act({ type: 'FIX', place })
  }
  turnDownUntilQuiet() {
    for (let i = 0; i < 40 && !this.state.run.holdingMoveMade; i++) this.act(DIAL_DOWN)
    return this
  }
  turnBackUp() {
    const opening = openingRpm(this.variant)
    for (let i = 0; i < 40 && this.state.sim.device.rpmSetpoint < opening; i++) this.act(DIAL_UP)
    return this
  }
  get tasks() {
    return circuitTasks(this.state)
  }
  task(id: string) {
    return this.tasks.find((task) => task.id === id)!
  }
  row(label: string) {
    return circuitRows(this.state).find((row) => row.label === label)!
  }
}

function expertRun(variant: Variant) {
  const spec = specFor(variant)
  const bed = new Bedside(variant).wait(5).place(spec.place)
  if (spec.firstMove === 'speed-down') {
    bed.turnDownUntilQuiet().wait(3).fix(spec.place).turnBackUp()
  } else {
    bed.act(CHECK).fix(spec.place)
  }
  return bed.wait(3)
}

describe('read the circuit: the cases exist', () => {
  it('names only ECMO scenarios that exist (an unknown id would load the first one silently)', () => {
    for (const variant of VARIANT_IDS) {
      expect(cardiohelpScenarioById.has(specFor(variant).scenarioId)).toBe(true)
      expect(circuitStart(variant).sim.scenario.scenarioId).toBe(specFor(variant).scenarioId)
    }
  })

  it('offers exactly the variants the catalog lists, and they say nothing about the answer', () => {
    expect([...meta.variants]).toEqual([...VARIANT_IDS])
    expect(Object.keys(VARIANTS).sort()).toEqual([...VARIANT_IDS].sort())
    expect(challengeBySlug('read-the-circuit')?.variants).toEqual(meta.variants)
    for (const id of meta.variants) expect(id).toMatch(/^case-\d$/)
    expect(variantOf('nonsense')).toBe('case-1')
  })

  it('mixes venovenous and venoarterial support across three different places', () => {
    expect(new Set(VARIANT_IDS.map(supportModeOf))).toEqual(new Set(['vv', 'va']))
    expect(new Set(VARIANT_IDS.map((variant) => specFor(variant).place)).size).toBe(3)
  })

  it('opens with the problem already on the circuit and nothing done', () => {
    for (const variant of VARIANT_IDS) {
      const start = circuitStart(variant)
      expect(start.sim.scenario.activeFaults).toContain(specFor(variant).fault)
      expect(circuitTasks(start).some((task) => task.done)).toBe(false)
      expect(readingsOf(start.sim).flow).toBeLessThan(baselineReadings(variant).flow - 0.5)
      expect(start.sim.device.rpmSetpoint).toBe(openingRpm(variant))
    }
  })

  it('takes the earlier-shift numbers from the circuit itself, as the module’s own stems quote them', () => {
    expect(baselineReadings('case-1')).toMatchObject({ rpm: 3600, pVen: -36 })
    expect(baselineReadings('case-1').flow).toBeCloseTo(4.56, 1)
    expect(baselineReadings('case-2')).toMatchObject({
      rpm: 3200,
      pInt: 242,
      pArt: 211,
      deltaP: 31,
    })
    expect(baselineReadings('case-3')).toMatchObject({
      rpm: 3200,
      pInt: 242,
      pArt: 211,
      deltaP: 31,
    })
  })
})

describe('read the circuit: the expert path', () => {
  it.each(VARIANT_IDS)('%s completes every task with every row met', (variant) => {
    const bed = expertRun(variant)
    expect(bed.tasks.map((task) => task.done)).toEqual([true, true, true])
    expect(circuitRows(bed.state).filter((row) => !row.met)).toEqual([])
    expect(bed.state.sim.scenario.criticalErrors).toEqual([])
    expect(readingsOf(bed.state.sim).flow).toBeCloseTo(baselineReadings(variant).flow, 1)
  })

  it('quiets the drainage line by turning down, and only then offers the causes', () => {
    const bed = new Bedside('case-1').place('drainage')
    expect(readingsOf(bed.state.sim).chatter).toBe(true)
    expect(causesOffered(bed.state)).toBe(false)
    bed.act(DIAL_DOWN)
    expect(bed.task('first-move').done).toBe(false)
    expect(bed.state.note).toMatch(
      /^Speed 3600 → 3550 rpm\. Flow 2\.\d\d → 2\.\d\d L\/min, pVen −80 → −77 mmHg/,
    )
    bed.turnDownUntilQuiet()
    expect(bed.task('first-move').done).toBe(true)
    expect(readingsOf(bed.state.sim).chatter).toBe(false)
    expect(bed.state.note).toMatch(/The drainage line has gone quiet\.$/)
    expect(causesOffered(bed.state)).toBe(true)
  })

  it('holds the last task open until the speed is back where the run opened', () => {
    const bed = new Bedside('case-1').place('drainage').turnDownUntilQuiet().fix('drainage')
    expect(bed.task('restore').done).toBe(false)
    bed.turnBackUp()
    expect(bed.task('restore').done).toBe(true)
  })

  it('reads the expert path from the module lesson, naming only controls on screen', () => {
    for (const variant of VARIANT_IDS) {
      const steps = expertPath(variant)
      expect(steps.length).toBeGreaterThanOrEqual(5)
      expect(steps).toContain(
        `Place it on the map: ${placeLabel(specFor(variant).place, supportModeOf(variant))}.`,
      )
    }
    expect(expertPath('case-1')).toContain(
      'Reduce the setpoint by 300 RPM while you localize the cause.',
    )
    expect(expertPath('case-2')[2]).toBe(
      'Perform tip-to-tip circuit and sensor check before touching a setting.',
    )
  })
})

describe('read the circuit: typical mistakes', () => {
  it('records turning the speed up into a collapsing vein, and the module counts it unsafe', () => {
    const bed = new Bedside('case-1').place('drainage')
    for (let i = 0; i < 4; i++) bed.act(DIAL_UP)
    expect(bed.state.sim.scenario.criticalErrors).toContain('rpm-during-collapse')
    expect(bed.task('first-move').done).toBe(false)
    bed.turnDownUntilQuiet().fix('drainage').turnBackUp().wait(2)
    expect(bed.tasks.every((task) => task.done)).toBe(true)
    expect(bed.row('First move with your hands')).toMatchObject({
      yours: 'Turned the speed up',
      met: false,
    })
    expect(bed.row('The pump')).toMatchObject({
      yours: 'Driven to 3800 rpm with the problem still there',
      met: false,
    })
  })

  it('records turning the speed back up before the drainage cause is resolved', () => {
    const bed = new Bedside('case-1').place('drainage').turnDownUntilQuiet().act(DIAL_UP)
    expect(bed.row('The pump').met).toBe(false)
    expect(bed.row('The pump').yours).toBe('Speed turned up while the vein was still drawing shut')
  })

  it('catches flow mode chasing the lost flow on the clock, without a hand on the dial', () => {
    const bed = new Bedside('case-2')
      .place('return')
      .act({ type: 'SIM', action: { type: 'SET_PUMP_MODE', mode: 'lpm' } })
      .wait(10)
    expect(bed.state.sim.device.rpmSetpoint).toBeGreaterThan(openingRpm('case-2'))
    expect(bed.task('first-move').done).toBe(false)
    expect(bed.row('The pump').met).toBe(false)
    expect(bed.row('First move with your hands').yours).toBe(
      'Switched the console to flow (LPM) mode',
    )
  })

  it('leaves the map task open after a wrong place, and remembers the first one', () => {
    const bed = new Bedside('case-3').place('return')
    expect(bed.task('place').done).toBe(false)
    expect(bed.state.note).toMatch(
      /^Return-side resistance: Both post-pump pressures rise together/,
    )
    bed.place('membrane')
    expect(bed.task('place').done).toBe(true)
    bed.act(CHECK).fix('membrane')
    expect(bed.tasks.every((task) => task.done)).toBe(true)
    expect(bed.row('Where the problem is')).toMatchObject({
      yours: placeLabel('return', 'vv'),
      met: false,
    })
  })

  it('does not treat a speed change as walking the circuit on a resistance case', () => {
    const bed = new Bedside('case-3').place('membrane').act(DIAL_DOWN)
    expect(bed.task('first-move').done).toBe(false)
    expect(causesOffered(bed.state)).toBe(false)
    bed.act(CHECK)
    expect(bed.task('first-move').done).toBe(true)
    expect(bed.row('First move with your hands').met).toBe(false)
  })

  it('records the sweep as a first move on a failing membrane', () => {
    const bed = new Bedside('case-3')
      .place('membrane')
      .act({ type: 'SIM', action: { type: 'SET_SWEEP', sweep: 4.5 } })
    expect(bed.state.note).toMatch(/^Sweep 4\.0 → 4\.5 L\/min\. Nothing on the circuit moved/)
    expect(bed.row('First move with your hands')).toMatchObject({
      yours: 'Raised the sweep gas',
      met: false,
    })
  })

  it('records a wrong cause without touching the circuit, and keeps the last task open', () => {
    const bed = new Bedside('case-2').place('return').act(CHECK).fix('membrane')
    expect(bed.state.sim.scenario.activeFaults).toContain('return-obstruction')
    expect(bed.task('restore').done).toBe(false)
    expect(bed.state.note).toMatch(
      /^Membrane resistance: .* That is not the pattern on this console\.$/,
    )
    bed.fix('return')
    expect(bed.task('restore').done).toBe(true)
    expect(bed.row('The cause')).toMatchObject({ yours: fixLabel('membrane'), met: false })
  })

  it('ignores a cause before the first move, and a second placement once placed', () => {
    const bed = new Bedside('case-2').fix('return')
    expect(bed.state.run.fixes).toEqual([])
    bed.place('return').place('drainage')
    expect(bed.state.run.placements).toEqual(['return'])
  })

  it('says when the console has locked itself', () => {
    const bed = new Bedside('case-3').wait(181)
    expect(bed.state.sim.device.locked).toBe(true)
    expect(consoleStatus(bed.state.sim)).toMatch(/Hold to unlock/)
    bed.act(DIAL_UP)
    expect(bed.state.sim.device.rpmSetpoint).toBe(3200)
  })
})

describe('read the circuit: the words', () => {
  const BUILDER =
    /\b(simulated|simulation|modell?ed|model|authored|preset|synthetic|engine|reducer|seed|state|scenario)\b/i
  const SCORING = /\b(score|points?|grade|pass|passed|passes|mastery|exam|quiz|competency)\b/i
  const VERDICT = /\b(correct|incorrect|wrong)\b/i

  function everything(variant: Variant) {
    const spec = specFor(variant)
    const mode = supportModeOf(variant)
    const runs = [expertRun(variant)]
    const sloppy = new Bedside(variant).place(PLACES.find((p) => p !== spec.place)!)
    sloppy.place(spec.place).act(DIAL_UP).act(DIAL_UP).act(CHECK).turnDownUntilQuiet()
    for (const place of PLACES) sloppy.fix(place)
    sloppy.turnBackUp()
    runs.push(sloppy)
    const authored = [
      ...briefLines(variant),
      ...runs.flatMap((bed) => bed.tasks.flatMap((task) => [task.label, task.detail ?? ''])),
      ...runs.flatMap((bed) => bed.notes),
      ...PLACES.map((place) => placeLabel(place, mode)),
      ...PLACES.map(fixLabel),
      ...runs.flatMap((bed) =>
        circuitRows(bed.state).flatMap((row) => [row.label, row.yours, row.expected]),
      ),
      consoleStatus({
        ...runs[0].state.sim,
        device: { ...runs[0].state.sim.device, locked: true },
      }) ?? '',
    ]
    const teaching = [
      ...expertPath(variant),
      ...runs.flatMap((bed) => circuitTeaching(bed.state).flatMap((p) => [p.lead, p.text])),
    ]
    return { authored, teaching }
  }

  it.each(VARIANT_IDS)('%s: no builder or scoring words anywhere a learner reads', (variant) => {
    const { authored, teaching } = everything(variant)
    for (const line of [...authored, ...teaching]) {
      expect(line).not.toMatch(BUILDER)
      expect(line).not.toMatch(SCORING)
    }
  })

  it.each(VARIANT_IDS)('%s: no verdict words in the stem, options, tasks or notes', (variant) => {
    for (const line of everything(variant).authored) expect(line).not.toMatch(VERDICT)
  })

  it.each(VARIANT_IDS)('%s: the brief and tasks do not name the answer', (variant) => {
    const bed = new Bedside(variant)
    const before = [...briefLines(variant), ...bed.tasks.flatMap((t) => [t.label, t.detail ?? ''])]
    for (const line of before) {
      expect(line).not.toMatch(
        /drainage limitation|obstruction|oxygenator|membrane|return-side|preload|clot|kink|cannula/i,
      )
    }
  })

  it('teaches from the module: three paragraphs, the reflex rationale only when the pump was pushed', () => {
    const clean = circuitTeaching(expertRun('case-3').state)
    expect(clean.map((p) => p.lead)).toEqual([
      'Membrane resistance.',
      'The reflex to resist.',
      'Carry it forward.',
    ])
    const pushed = new Bedside('case-3').place('membrane').act(DIAL_UP)
    const reflex = circuitTeaching(pushed.state)[1].text
    expect(reflex).toMatch(/More speed pushes more blood into a clotting oxygenator/)
    expect(reflex).not.toMatch(/simulation/)
  })

  it('drops only the sentences about the software', () => {
    expect(clinicalSentences('Flow falls. In this simulation it is fixed. Turn it down.')).toBe(
      'Flow falls. Turn it down.',
    )
  })
})
