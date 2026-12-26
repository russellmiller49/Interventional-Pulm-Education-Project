import type { CrrtCircuitNodeId } from '@/features/baxter-crrt/content/circuitModel'
import { CRRT_NUMBERS } from '@/features/baxter-crrt/content/teachingNumbers'
import { crrtSimulationReducer } from '@/features/baxter-crrt/engine/reducer'
import {
  applyScheduledEventAction,
  recomputeCrrtDerivedState,
} from '@/features/baxter-crrt/engine/simulation'
import type { CrrtEngineFaultId, CrrtSimulationState } from '@/features/baxter-crrt/engine/types'
import {
  advanceCrrt,
  crrtSteadyFixture,
  loadCrrtFixture,
  startCrrtTherapy,
  withCrrtBloodFlow,
} from '@/features/baxter-crrt/livePressureStationModel'
import type { ChallengeTask, DebriefRow } from '../../kit/types'

/*
 * Which pressure moved?
 *
 * A running CRRT circuit alarms. The fellow reads each pressure against its starting value, marks
 * the resistance on the circuit, stops the pump, clears it at the bedside, restarts and charts the
 * pressures again. All six pressures come from the CRRT module's own engine: this file only sets
 * where the resistance sits, and keeps the record of what the fellow did and when.
 *
 * Variant ids go into the page address (`?case=`), so they say nothing about the answer.
 */

export const VARIANT_IDS = ['case-1', 'case-2', 'case-3'] as const
export type Variant = (typeof VARIANT_IDS)[number]

export function variantOf(id: string): Variant {
  return (VARIANT_IDS as readonly string[]).includes(id) ? (id as Variant) : VARIANT_IDS[0]
}

export const SITES = ['access', 'filter', 'return', 'effluent'] as const
export type Site = (typeof SITES)[number]

export const SITE_LABEL: Readonly<Record<Site, string>> = {
  access: 'Access side: catheter and line up to the pump',
  filter: 'The filter',
  return: 'Return side: line and catheter after the chamber',
  effluent: 'The effluent line',
}

/** Where each site is marked on the module's circuit drawing. */
export const SITE_NODE: Readonly<Record<Site, CrrtCircuitNodeId>> = {
  access: 'access-lumen',
  filter: 'filter',
  return: 'return-lumen',
  effluent: 'effluent-pressure',
}

const VARIANT_SITE: Readonly<Record<Variant, Site>> = {
  'case-1': 'access',
  'case-2': 'filter',
  'case-3': 'return',
}

export function siteOf(variant: Variant): Site {
  return VARIANT_SITE[variant]
}

/* ------------------------------------------------------------------ *
 * The circuit
 * ------------------------------------------------------------------ */

/** The blood flow the treatment runs at, and the flow the starting values were charted at. */
export const PRESCRIBED_FLOW = 220
export const FLOW_STEP = 30
export const FLOW_MIN = 130
export const FLOW_MAX = 250

/** The module's own access-obstruction resistance, and the return value that crosses its alarm. */
const ACCESS_RESISTANCE = 1.2
const RETURN_RESISTANCE = 1.6

const FAULT: Readonly<Record<Site, CrrtEngineFaultId>> = {
  access: 'access-obstruction',
  filter: 'filter-fouling',
  return: 'return-obstruction',
  effluent: 'effluent-obstruction',
}

export const SIGNALS = ['access', 'filter', 'return', 'effluent', 'drop', 'tmp'] as const
export type Signal = (typeof SIGNALS)[number]

export const SIGNAL_LABEL: Readonly<Record<Signal, string>> = {
  access: 'Access',
  filter: 'Filter',
  return: 'Return',
  effluent: 'Effluent',
  drop: 'Filter drop',
  tmp: 'TMP',
}

/** The last two are arithmetic on the first four. */
export const CALCULATED: readonly Signal[] = ['drop', 'tmp']

export type Readings = Readonly<Record<Signal, number>>

export function readingsOf(sim: CrrtSimulationState): Readings {
  const p = sim.circuit.pressures
  const value = (reading: number | null) => Math.round(reading ?? 0)
  return {
    access: value(p.accessPressureMmHg),
    filter: value(p.filterPressureMmHg),
    return: value(p.returnPressureMmHg),
    effluent: value(p.effluentPressureMmHg),
    drop: value(p.prismaxFilterPressureDropMmHg),
    tmp: value(p.prismaxTransmembranePressureMmHg),
  }
}

/** A reading counts as moved from 10 mmHg away from its start, and as back within 5. */
const MOVED_MMHG = 10
const BACK_MMHG = 5

export function movedSignals(start: Readings, now: Readings): readonly Signal[] {
  return SIGNALS.filter((id) => Math.abs(now[id] - start[id]) >= MOVED_MMHG)
}

export function flowOf(sim: CrrtSimulationState): number {
  return sim.circuit.flows.bloodFlowMlMin
}

export function pumpRunning(sim: CrrtSimulationState): boolean {
  return sim.device.deliveryState === 'running'
}

export function alarmOn(sim: CrrtSimulationState): boolean {
  return sim.alarms.length > 0
}

export function alarmSilenced(sim: CrrtSimulationState): boolean {
  return alarmOn(sim) && sim.alarms.every((alarm) => alarm.acknowledgedAtSeconds !== undefined)
}

const HOURS_BEFORE = 4

/** Four hours of the module's steady treatment at the prescribed blood flow, nothing in the way. */
function steadyRun(): CrrtSimulationState {
  const loaded = withCrrtBloodFlow(loadCrrtFixture(crrtSteadyFixture), PRESCRIBED_FLOW)
  return advanceCrrt(startCrrtTherapy(loaded), HOURS_BEFORE * 3600)
}

/** Fill the filter with clot, or give it back clean. The engine turns this into resistance. */
function withFilterBurden(sim: CrrtSimulationState, burden: number): CrrtSimulationState {
  return {
    ...sim,
    circuit: {
      ...sim.circuit,
      filter: { ...sim.circuit.filter, clotBurdenFraction: burden, foulingBurdenFraction: burden },
    },
  }
}

function withResistance(sim: CrrtSimulationState, site: Site): CrrtSimulationState {
  const placed =
    site === 'access'
      ? applyScheduledEventAction(sim, {
          type: 'SET_ACCESS_RESISTANCE',
          resistanceMmHgPerMlMin: ACCESS_RESISTANCE,
        })
      : site === 'return'
        ? applyScheduledEventAction(sim, {
            type: 'SET_RETURN_RESISTANCE',
            resistanceMmHgPerMlMin: RETURN_RESISTANCE,
          })
        : withFilterBurden(sim, 1)
  return crrtSimulationReducer(recomputeCrrtDerivedState(placed), {
    type: 'SET_FAULT',
    fault: FAULT[site],
    active: true,
  })
}

/** Undo `withResistance`: the access and return limbs go back to what this circuit started with. */
function withoutResistance(
  sim: CrrtSimulationState,
  site: Site,
  before: CrrtSimulationState,
): CrrtSimulationState {
  const access = before.access
  let cleared = sim
  if (site === 'filter') cleared = withFilterBurden(sim, 0)
  else if (site === 'access' && access.status === 'configured')
    cleared = applyScheduledEventAction(sim, {
      type: 'SET_ACCESS_RESISTANCE',
      resistanceMmHgPerMlMin: access.accessResistanceMmHgPerMlMin,
    })
  else if (site === 'return' && access.status === 'configured')
    cleared = applyScheduledEventAction(sim, {
      type: 'SET_RETURN_RESISTANCE',
      resistanceMmHgPerMlMin: access.returnResistanceMmHgPerMlMin,
    })
  return crrtSimulationReducer(recomputeCrrtDerivedState(cleared), {
    type: 'CORRECT_FAULT',
    fault: FAULT[site],
  })
}

/* ------------------------------------------------------------------ *
 * The bedside
 * ------------------------------------------------------------------ */

export const BEDSIDE = ['access', 'filter', 'return', 'effluent', 'anticoagulant'] as const
export type Bedside = (typeof BEDSIDE)[number]

export const BEDSIDE_LABEL: Readonly<Record<Bedside, string>> = {
  access: 'Check the access line and reposition the catheter',
  filter: 'Return the blood and change the filter set',
  return: 'Trace the return line from chamber to catheter and straighten it',
  effluent: 'Check the effluent line and bag',
  anticoagulant: 'Add an anticoagulant',
}

const FOUND: Readonly<Record<'access' | 'filter' | 'return', string>> = {
  access:
    'The access line has no kink. The catheter had moved when he was turned and was drawing against the vessel wall. It is repositioned. Restart, then prove it.',
  filter: 'His blood is back and a new set is on. Restart, then prove it.',
  return:
    'The return line was kinked under him where he was turned. It runs straight now. Restart, then prove it.',
}

const NOTHING_THERE: Readonly<Record<Bedside, string>> = {
  access: 'The access line and the catheter are as they were left. Nothing there has changed.',
  filter: 'A new set is on, and whatever was holding the blood up is still there.',
  return: 'The return line runs straight all the way to the catheter. Nothing there has changed.',
  effluent: 'The effluent line is clear and the bag hangs free. Nothing there has changed.',
  anticoagulant:
    'It has gone in. It does not take away a resistance that is already there, and the pressures have not changed.',
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

/** Circuit seconds that go by for each second on the clock. */
export const TIME_SCALE = 5
/** How long the pump runs after a restart before the pressures are worth charting. */
export const SETTLE_SECONDS = 60
const STOP_LIMIT_SECONDS = 600

export interface AlarmRun {
  readonly marks: readonly (readonly Signal[])[]
  readonly marked: boolean
  readonly places: readonly Site[]
  readonly located: boolean
  readonly bedside: readonly Bedside[]
  readonly cleared: boolean
  /** The highest blood flow set while the resistance was still there. */
  readonly highestFlow: number
  readonly stoppedSeconds: number
  readonly runningSinceRestart: number
  readonly rechecked: Readings | null
}

export interface AlarmState {
  readonly variant: Variant
  readonly sim: CrrtSimulationState
  /** The same circuit before anything was in the way. */
  readonly before: CrrtSimulationState
  readonly start: Readings
  /** What the pressures read when the alarm sounded. */
  readonly alarmed: Readings
  readonly run: AlarmRun
  readonly note: string
}

export type AlarmAction =
  | { readonly type: 'TICK'; readonly seconds: number }
  | { readonly type: 'MARK'; readonly signals: readonly Signal[] }
  | { readonly type: 'PLACE'; readonly site: Site }
  | { readonly type: 'PUMP'; readonly run: boolean }
  | { readonly type: 'FLOW'; readonly flow: number }
  | { readonly type: 'SILENCE' }
  | { readonly type: 'BEDSIDE'; readonly id: Bedside }
  | { readonly type: 'CHART' }

export function alarmStart(variant: Variant): AlarmState {
  const before = steadyRun()
  const sim = withResistance(before, siteOf(variant))
  return {
    variant,
    before,
    sim,
    start: readingsOf(before),
    alarmed: readingsOf(sim),
    note: '',
    run: {
      marks: [],
      marked: false,
      places: [],
      located: false,
      bedside: [],
      cleared: false,
      highestFlow: PRESCRIBED_FLOW,
      stoppedSeconds: 0,
      runningSinceRestart: 0,
      rechecked: null,
    },
  }
}

const mmHg = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `${value}`)
const fromTo = (state: AlarmState, id: Signal) =>
  `${SIGNAL_LABEL[id]} started at ${mmHg(state.start[id])} and now reads ${mmHg(readingsOf(state.sim)[id])} mmHg.`

/** Readings compare with their starting values only at the flow those were taken at. */
function notComparable(state: AlarmState): string | null {
  if (!pumpRunning(state.sim))
    return 'The pump is stopped, so these readings say nothing about flow. With the pump stopped the pressure settles whatever the cause. Restart it to read them.'
  if (flowOf(state.sim) !== PRESCRIBED_FLOW)
    return `The starting values were charted at ${PRESCRIBED_FLOW} mL/min. Go back to that blood flow before you compare.`
  return null
}

function mark(state: AlarmState, signals: readonly Signal[]): AlarmState {
  const blocked = notComparable(state)
  if (blocked) return { ...state, note: blocked }
  const moved = movedSignals(state.start, readingsOf(state.sim))
  const extra = signals.some((id) => !moved.includes(id))
  const missing = moved.some((id) => !signals.includes(id))
  const marked = !extra && !missing
  const run = { ...state.run, marks: [...state.run.marks, signals], marked }
  if (marked)
    return { ...state, run, note: 'Those are the ones. Now find the one place that explains them.' }
  return {
    ...state,
    run,
    note: extra
      ? 'At least one reading you marked is where it started. Go through them again, start against now.'
      : 'At least one more reading has moved. Go through all six, start against now, and include the two calculated ones.',
  }
}

const SITE_SIGNATURE: Readonly<Record<Site, { text: string; look: readonly Signal[] }>> = {
  access: {
    text: 'A resistance before the pump makes the access pressure more negative and leaves the rest alone.',
    look: ['access'],
  },
  filter: {
    text: 'A clotting filter raises the filter pressure and the pressure drop, and leaves the return pressure alone.',
    look: ['return', 'drop'],
  },
  return: {
    text: 'A resistance after the filter lifts the return and filter pressures together, and leaves the drop between them alone.',
    look: ['return', 'drop'],
  },
  effluent: {
    text: 'An effluent line problem moves the effluent pressure, and the TMP with it.',
    look: ['effluent'],
  },
}

function place(state: AlarmState, site: Site): AlarmState {
  if (!state.run.marked)
    return { ...state, note: 'Mark which pressures moved first. The place has to explain them.' }
  if (state.run.located) return state
  const located = site === siteOf(state.variant)
  const run = { ...state.run, places: [...state.run.places, site], located }
  if (located)
    return {
      ...state,
      run,
      note: `${SITE_SIGNATURE[site].text} That fits. Now go and clear it.`,
    }
  const { text, look } = SITE_SIGNATURE[site]
  return {
    ...state,
    run,
    note: [text, ...look.map((id) => fromTo(state, id))].join(' '),
  }
}

function pump(state: AlarmState, run: boolean): AlarmState {
  if (run === pumpRunning(state.sim)) return state
  const sim = crrtSimulationReducer(state.sim, {
    type: 'SET_DELIVERY_STATE',
    deliveryState: run ? 'running' : 'paused',
  })
  if (!run)
    return {
      ...state,
      sim,
      note: 'Treatment is paused. The pressures settle now whatever the cause, so do not read them as better.',
    }
  return {
    ...state,
    sim,
    run: { ...state.run, runningSinceRestart: 0 },
    note: state.run.cleared
      ? 'Both pumps are running. Let the readings settle for a minute, then chart them.'
      : 'The pump is running again and the pressures are back where the alarm left them. Nothing has been cleared yet.',
  }
}

function setFlow(state: AlarmState, flow: number): AlarmState {
  const next = Math.min(FLOW_MAX, Math.max(FLOW_MIN, flow))
  const from = flowOf(state.sim)
  if (next === from) return state
  const sim = recomputeCrrtDerivedState(withCrrtBloodFlow(state.sim, next))
  const run = state.run.cleared
    ? state.run
    : { ...state.run, highestFlow: Math.max(state.run.highestFlow, next) }
  const shift = next > from ? 'More' : 'Less'
  const note = !pumpRunning(sim)
    ? `The pump will restart at ${next} mL/min.`
    : `${shift} flow through the same circuit moves the access, filter and return pressures without telling you anything new. The starting values were charted at ${PRESCRIBED_FLOW} mL/min.`
  return { ...state, sim, run, note }
}

function bedside(state: AlarmState, id: Bedside): AlarmState {
  if (!state.run.located)
    return { ...state, note: 'Mark the place on the circuit first, then go to it.' }
  if (state.run.cleared) return state
  if (id !== 'anticoagulant' && pumpRunning(state.sim))
    return {
      ...state,
      note: 'The pump is still running against the resistance. Pause treatment before you handle the circuit.',
    }
  const run = { ...state.run, bedside: [...state.run.bedside, id] }
  const site = siteOf(state.variant)
  if (id !== site) return { ...state, run, note: NOTHING_THERE[id] }
  return {
    ...state,
    sim: withoutResistance(state.sim, site, state.before),
    run: { ...run, cleared: true },
    note: site === 'effluent' ? '' : FOUND[site],
  }
}

function chart(state: AlarmState): AlarmState {
  const blocked = notComparable(state)
  if (blocked) return { ...state, note: blocked }
  const now = readingsOf(state.sim)
  const off = SIGNALS.filter((id) => Math.abs(now[id] - state.start[id]) > BACK_MMHG)
  if (off.length > 0)
    return {
      ...state,
      note: 'Charted. The pressures are still away from their starting values, so the resistance is still there.',
    }
  if (state.run.runningSinceRestart < SETTLE_SECONDS)
    return {
      ...state,
      note: 'The pump has only just restarted. Give the readings a minute, then chart them.',
    }
  return { ...state, run: { ...state.run, rechecked: now }, note: '' }
}

function tick(state: AlarmState, seconds: number): AlarmState {
  const running = pumpRunning(state.sim)
  return {
    ...state,
    sim: advanceCrrt(state.sim, seconds),
    run: {
      ...state.run,
      stoppedSeconds: state.run.stoppedSeconds + (running ? 0 : seconds),
      runningSinceRestart: state.run.runningSinceRestart + (running ? seconds : 0),
    },
  }
}

export function alarmReducer(state: AlarmState, action: AlarmAction): AlarmState {
  // Charting the recovered pressures ends the run; nothing afterwards changes it.
  if (state.run.rechecked) return state
  switch (action.type) {
    case 'TICK':
      return tick(state, action.seconds)
    case 'MARK':
      return state.run.marked ? state : mark(state, action.signals)
    case 'PLACE':
      return place(state, action.site)
    case 'PUMP':
      return pump(state, action.run)
    case 'FLOW':
      return setFlow(state, action.flow)
    case 'SILENCE': {
      const sim = state.sim.alarms.reduce(
        (next, alarm) =>
          crrtSimulationReducer(next, { type: 'ACKNOWLEDGE_ALARM', alarmId: alarm.id }),
        state.sim,
      )
      return {
        ...state,
        sim,
        note: 'It is quiet. Silencing leaves the resistance where it is, and the pressures have not changed.',
      }
    }
    case 'BEDSIDE':
      return bedside(state, action.id)
    case 'CHART':
      return chart(state)
  }
}

/* ------------------------------------------------------------------ *
 * Tasks, debrief, expert path
 * ------------------------------------------------------------------ */

export function alarmTasks({ run, sim }: AlarmState): readonly ChallengeTask[] {
  return [
    {
      id: 'moved',
      label: 'Mark every pressure that has moved',
      done: run.marked,
      detail:
        'Compare each reading with its starting value. Tick the ones that moved, then record them.',
    },
    {
      id: 'place',
      label: 'Mark the resistance on the circuit',
      done: run.located,
      detail: 'Pick the one place that explains what moved and what did not.',
    },
    {
      id: 'clear',
      label: 'Clear it at the bedside',
      done: run.cleared,
      detail: 'Make the circuit safe to handle, then go to the place you marked.',
    },
    {
      id: 'restart',
      label: `Resume treatment at ${PRESCRIBED_FLOW} mL/min`,
      done: run.cleared && pumpRunning(sim) && flowOf(sim) === PRESCRIBED_FLOW,
    },
    {
      id: 'recheck',
      label: 'Chart the pressures again',
      done: run.rechecked !== null,
      detail: 'Let the pump run for a minute. They should be back at their starting values.',
    },
  ]
}

const listSignals = (signals: readonly Signal[]) =>
  signals.length === 0
    ? 'none'
    : SIGNALS.filter((id) => signals.includes(id))
        .map((id) => SIGNAL_LABEL[id])
        .join(', ')

export function formatStopped(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return minutes === 0 ? 'under a minute' : `${minutes} min`
}

export function alarmRows(state: AlarmState): readonly DebriefRow[] {
  const { run, variant } = state
  const site = siteOf(variant)
  const moved = movedSignals(state.start, state.alarmed)
  const firstMarks = run.marks[0] ?? []
  const first = run.bedside[0]
  const rows: DebriefRow[] = [
    {
      label: 'What had moved',
      yours: `${listSignals(firstMarks)}${run.marks.length > 1 ? ' at first' : ''}`,
      expected: listSignals(moved),
      met: listSignals(firstMarks) === listSignals(moved),
    },
    {
      label: 'Where the resistance is',
      yours: run.places[0]
        ? `${SITE_LABEL[run.places[0]]}${run.places.length > 1 ? ', at first' : ''}`
        : 'not marked',
      expected: SITE_LABEL[site],
      met: run.places[0] === site,
    },
    {
      label: 'First thing done at the bedside',
      yours: first ? BEDSIDE_LABEL[first] : 'nothing',
      expected: BEDSIDE_LABEL[site],
      met: first === site,
    },
    {
      label: 'Blood flow while the alarm was on',
      yours:
        run.highestFlow > PRESCRIBED_FLOW
          ? `raised to ${run.highestFlow} mL/min`
          : 'not raised above the prescribed flow',
      expected: `no higher than ${PRESCRIBED_FLOW} mL/min until the resistance is cleared`,
      met: run.highestFlow <= PRESCRIBED_FLOW,
    },
  ]
  // A changed set starts afresh, so the stopped-pump limit only applies to a set that is kept.
  if (site !== 'filter')
    rows.push({
      label: 'Time with the blood pump stopped',
      yours: formatStopped(run.stoppedSeconds),
      expected: 'no more than 10 minutes, or the set has to be changed',
      met: run.stoppedSeconds <= STOP_LIMIT_SECONDS,
    })
  rows.push({
    label: 'Pressures after the restart',
    yours: run.rechecked
      ? `access ${mmHg(run.rechecked.access)}, filter ${mmHg(run.rechecked.filter)}, return ${mmHg(run.rechecked.return)}, drop ${mmHg(run.rechecked.drop)} mmHg`
      : 'not charted',
    expected: 'charted at the prescribed flow and back at their starting values',
    met: run.rechecked !== null,
  })
  return rows
}

export interface TeachingParagraph {
  readonly lead: string
  readonly text: string
}

export function alarmTeaching(state: AlarmState): readonly TeachingParagraph[] {
  const { start: s, alarmed: a } = state
  const site = siteOf(state.variant)
  const proof: TeachingParagraph = {
    lead: 'Proving it.',
    text: 'With the pump stopped the pressure settles whatever the cause, so a quiet alarm during the pause proves nothing. The proof is every pressure back near its starting value at the full blood flow, with both pumps running and the effluent total climbing.',
  }
  if (site === 'access')
    return [
      {
        lead: 'Why the access side.',
        text: `Only the access pressure moved, from ${mmHg(s.access)} to ${mmHg(a.access)} mmHg. A clotting filter or a kinked return line sits after the pump and would have raised the filter pressure, and that stayed at ${mmHg(a.filter)}. The pump is pulling harder against a resistance between the patient and the pump. PrisMax calls Access Extremely Negative ${CRRT_NUMBERS.value('access-low-limit')}.`,
      },
      {
        lead: 'At the bedside.',
        text: 'Check the access line for a kink or a clamp, then the patient: position, and whether the catheter has moved. The cause is mechanical. An anticoagulant does nothing for it and adds bleeding risk, and a new set leaves the catheter where it was.',
      },
      {
        lead: 'Blood flow.',
        text: 'More blood flow through a fixed resistance makes the access pressure more negative. If the lumen is sucking against the vessel wall, lowering the flow relieves it while you reposition. It does not replace repositioning.',
      },
      proof,
    ]
  if (site === 'filter')
    return [
      {
        lead: 'Why the filter.',
        text: `The filter pressure rose from ${mmHg(s.filter)} to ${mmHg(a.filter)} mmHg and the drop from ${mmHg(s.drop)} to ${mmHg(a.drop)}, while the return pressure stayed at ${mmHg(a.return)}. A return-side kink raises the filter pressure too, but it takes the return pressure up with it and leaves the drop alone. Being turned was a coincidence here.`,
      },
      {
        lead: 'Why change the set now.',
        text: `PrisMax advises a clotting filter at ${CRRT_NUMBERS.value('clotting-advisory')}, and this drop is ${a.drop - s.drop} mmHg above its start. Change the set while the blood can still be returned. Wait, and the blood in the circuit is lost with the filter.`,
      },
      {
        lead: 'Before the next one clots.',
        text: 'A rising drop means the filter is clotting; it does not say why. Check blood flow, stops and filtration fraction before blaming the anticoagulation.',
      },
      proof,
    ]
  return [
    {
      lead: 'Why the return side.',
      text: `The return pressure rose from ${mmHg(s.return)} to ${mmHg(a.return)} mmHg and carried the filter pressure up by the same amount. The drop between them stayed at ${mmHg(a.drop)}, so the filter itself is open. TMP is built from those same readings, so its rise is not a membrane problem. PrisMax calls Return Extremely Positive ${CRRT_NUMBERS.value('return-high-limit')}.`,
    },
    {
      lead: 'At the bedside.',
      text: 'Trace the return line from the chamber to the catheter before touching the blood flow. Changing the set here throws away a working filter and leaves the kink in place. Never force a flush against resistance or a suspected clot.',
    },
    {
      lead: 'Blood flow.',
      text: 'A lower flow brings the return pressure down without removing the restriction. You are left with a slow circuit that clots sooner. Clear it, then restart at the prescribed flow.',
    },
    proof,
  ]
}

export function expertPath(variant: Variant): readonly string[] {
  const { start, alarmed } = alarmStart(variant)
  const site = siteOf(variant)
  return [
    `Tick ${listSignals(movedSignals(start, alarmed))}, then press Record what moved.`,
    `On the circuit, pick “${SITE_LABEL[site]}” and press Mark it here.`,
    'Press Pause treatment.',
    `Press “${BEDSIDE_LABEL[site]}”.`,
    `Press Resume treatment, with the blood flow at ${PRESCRIBED_FLOW} mL/min.`,
    'After a minute of circuit time, press Chart the pressures. All six are back at their starting values.',
  ]
}

export function briefLines(): readonly string[] {
  return [
    `A ${crrtSteadyFixture.patient.bodyWeightKg} kg man with acute kidney injury is on CVVHD through a dialysis catheter, at a blood flow of ${PRESCRIBED_FLOW} mL/min. The set has been running since the evening.`,
    'He was turned for pressure care a few minutes ago. Now a pressure alarm is sounding.',
    `The starting pressures were charted at the same blood flow. The circuit runs at five times normal speed here.`,
  ]
}
