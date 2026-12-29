import {
  createInitialSimulationState,
  deriveSimulation,
  ecmoSimulationReducer,
  type EcmoSimulationState,
  type FaultId,
  type SimulationAction,
  type SupportMode,
} from '@/features/cardiohelp-ecmo/engine'
import {
  ecmoCircuitSegment,
  resolveEcmoModeText,
} from '@/features/cardiohelp-ecmo/content/circuitSegments'
import { ecmoDrillSpec } from '@/features/cardiohelp-ecmo/content/drillSpecs'
import { cardiohelpLearnLessonByScenarioId } from '@/features/cardiohelp-ecmo/content/learnLessons'
import { ecmoLearnPredictionFor } from '@/features/cardiohelp-ecmo/content/learnPredictionItems'
import {
  ecmoLocalizationRow,
  type EcmoLocalizationRowId,
} from '@/features/cardiohelp-ecmo/content/localizationCards'
import type { EcmoMapAnswerTarget } from '@/features/cardiohelp-ecmo/content/mapAnswerTargets'
import {
  cardiohelpScenarioById,
  TIP_TO_TIP_CHECK_ID,
} from '@/features/cardiohelp-ecmo/content/scenarios'
import type { ChallengeTask, DebriefRow } from '../../kit/types'

/*
 * Read the circuit.
 *
 * Flow has fallen on a running ECMO circuit. The fellow reads the console against the numbers from
 * earlier in the shift, places the problem on the pressure-zone map, makes a first move with the
 * hands, deals with the cause and brings support back. Everything the circuit does is the ECMO
 * module's own engine; this file only keeps the record of what the fellow did and when.
 *
 * Variant ids go into the page address (`?case=`), so they say nothing about the answer.
 */

export const VARIANT_IDS = ['case-1', 'case-2', 'case-3'] as const
export type Variant = (typeof VARIANT_IDS)[number]

/** The four places the module's diagnostic grammar can put a pressure or gas problem. */
export const PLACES = ['drainage', 'membrane', 'return', 'gas'] as const
export type Place = (typeof PLACES)[number]

type FirstMove = 'speed-down' | 'inspect'

export interface VariantSpec {
  readonly scenarioId: string
  readonly place: Place
  readonly fault: FaultId
  readonly firstMove: FirstMove
  /** The module lesson's response steps for this case, in order (`<scenario>-<id>`). */
  readonly lessonSteps: readonly string[]
}

export const VARIANTS: Readonly<Record<Variant, VariantSpec>> = {
  // Venovenous, stabilization, 3600 rpm: the vein is drawing shut on the cannula.
  'case-1': {
    scenarioId: 'preload-drainage-collapse',
    place: 'drainage',
    fault: 'preload-limited',
    firstMove: 'speed-down',
    lessonSteps: ['reduce-rpm', 'correct-drainage-cause'],
  },
  // Venoarterial, maintenance, 3200 rpm: resistance beyond the membrane on the arterial return.
  'case-2': {
    scenarioId: 'va-afterload-arterial-return-obstruction',
    place: 'return',
    fault: 'return-obstruction',
    firstMove: 'inspect',
    lessonSteps: ['clear-arterial-return'],
  },
  // Venovenous, maintenance, 3200 rpm: the membrane lung is the resistance.
  'case-3': {
    scenarioId: 'afterload-oxygenator-resistance',
    place: 'membrane',
    fault: 'oxygenator-resistance',
    firstMove: 'inspect',
    lessonSteps: ['correct-oxygenator-resistance'],
  },
}

export function variantOf(id: string): Variant {
  return (VARIANT_IDS as readonly string[]).includes(id) ? (id as Variant) : VARIANT_IDS[0]
}

const PLACE_SEGMENT = {
  drainage: 'drainage',
  membrane: 'membrane',
  return: 'return',
  gas: 'gas-supply',
} as const

const PLACE_ROW: Readonly<Record<Place, EcmoLocalizationRowId>> = {
  drainage: 'drainage-limitation',
  membrane: 'membrane-resistance',
  return: 'return-path-resistance',
  gas: 'gas-path-failure',
}

/** The module's own labels for the bedside correction of each cause (Practice case player). */
const FIX_LABEL: Readonly<Record<Place, string>> = {
  drainage: 'Resolve the identified drainage limitation',
  return: 'Remove the identified return-side obstruction',
  membrane: 'Call for the backup and exchange the oxygenator',
  gas: 'Restore the verified gas source',
}

export const CHECK_LABEL = 'Perform tip-to-tip circuit and sensor check'
export const CHECK_DONE_LABEL = 'Tip-to-tip check documented'

export function specFor(variant: Variant): VariantSpec {
  return VARIANTS[variant]
}

export function scenarioFor(variant: Variant) {
  const scenario = cardiohelpScenarioById.get(specFor(variant).scenarioId)
  if (!scenario)
    throw new Error(`read-the-circuit: no ECMO scenario ${specFor(variant).scenarioId}`)
  return scenario
}

export function supportModeOf(variant: Variant): SupportMode {
  return scenarioFor(variant).supportMode
}

/** The circuit map's own name for a place, in the support mode on screen. */
export function placeLabel(place: Place, mode: SupportMode): string {
  return resolveEcmoModeText(ecmoCircuitSegment(PLACE_SEGMENT[place]).label, mode)
}

export function fixLabel(place: Place): string {
  return FIX_LABEL[place]
}

export function mapTargets(): readonly EcmoMapAnswerTarget[] {
  return PLACES.map((place) => ({ choiceId: place, segmentId: PLACE_SEGMENT[place] }))
}

/* ------------------------------------------------------------------ *
 * Words
 * ------------------------------------------------------------------ */

const BUILDER_WORDS =
  /\b(simulat\w*|model\w*|authored|preset|synthetic|engine|reducer|seed|state|scenario)\b/i

/**
 * Module teaching text, less any sentence that talks about the software rather than the patient.
 * The module says what it cannot show in its own lessons; a challenge reuses only the clinical part.
 */
export function clinicalSentences(text: string): string {
  return text
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => !BUILDER_WORDS.test(sentence))
    .join(' ')
    .trim()
}

const MINUS = '\u2212'

function signed(value: number): string {
  const rounded = Math.round(value)
  return rounded < 0 ? `${MINUS}${Math.abs(rounded)}` : String(rounded)
}

export interface Readings {
  readonly rpm: number
  readonly flow: number
  readonly pVen: number | null
  readonly pInt: number | null
  readonly pArt: number | null
  readonly deltaP: number | null
  readonly chatter: boolean
}

export function readingsOf(sim: EcmoSimulationState): Readings {
  const { readouts } = sim.circuit
  return {
    rpm: sim.device.rpmSetpoint,
    flow: sim.circuit.bloodFlow,
    pVen: readouts.pVen.displayed,
    pInt: readouts.pInt.displayed,
    pArt: readouts.pArt.displayed,
    deltaP: readouts.deltaP.displayed,
    chatter: sim.circuit.drainageChatter && sim.device.pumpRunning,
  }
}

const pressure = (value: number | null) => (value === null ? '--' : signed(value))

/** "flow 4.56 L/min · pVen −36 · pInt 255 · pArt 219 · Δp 36 mmHg" */
export function formatReadings(readings: Readings): string {
  return [
    `flow ${readings.flow.toFixed(2)} L/min`,
    `pVen ${pressure(readings.pVen)}`,
    `pInt ${pressure(readings.pInt)}`,
    `pArt ${pressure(readings.pArt)}`,
    `Δp ${pressure(readings.deltaP)} mmHg`,
  ].join(' · ')
}

const baselines = new Map<Variant, Readings>()

/** The same circuit at the same speed with nothing wrong: the numbers from earlier in the shift. */
export function baselineReadings(variant: Variant): Readings {
  const known = baselines.get(variant)
  if (known) return known
  const start = createInitialSimulationState(specFor(variant).scenarioId, 'challenge')
  const clear = deriveSimulation(
    { ...start, scenario: { ...start.scenario, activeFaults: [] } },
    { advancePatient: false },
  )
  const readings = readingsOf(clear)
  baselines.set(variant, readings)
  return readings
}

const MODE_NAME: Readonly<Record<SupportMode, string>> = {
  vv: 'Venovenous',
  va: 'Venoarterial',
}

export function briefLines(variant: Variant): readonly string[] {
  const scenario = scenarioFor(variant)
  const earlier = baselineReadings(variant)
  return [
    `${MODE_NAME[scenario.supportMode]} ECMO, ${scenario.clinicalPhase} phase. Nobody has touched the pump speed: ${earlier.rpm} rpm all shift.`,
    `Earlier this shift: ${formatReadings(earlier)}.`,
    'The nurse calls you to the bedside because the flow has dropped. Read the console and the circuit, then act.',
  ]
}

/* ------------------------------------------------------------------ *
 * The record
 * ------------------------------------------------------------------ */

export type MoveKind =
  | 'speed-down'
  | 'speed-up'
  | 'flow-mode'
  | 'rpm-mode'
  | 'flow-target-down'
  | 'flow-target-up'
  | 'inspect'
  | 'sweep-down'
  | 'sweep-up'
  | 'zero-flow'
  | 'override'
  | 'clamp'

export interface CircuitRun {
  /** Every place the fellow committed on the map, in order. */
  readonly placements: readonly Place[]
  /** Every change made with the hands at the console or the bedside, in order. */
  readonly moves: readonly MoveKind[]
  /** Every cause the fellow acted on, in order. */
  readonly fixes: readonly Place[]
  /** The highest speed the pump was set to while the problem was still there. */
  readonly maxRpmWithProblem: number
  /** The first move with the hands was made and the circuit answered as it should. */
  readonly holdingMoveMade: boolean
}

export interface CircuitChallengeState {
  readonly variant: Variant
  readonly sim: EcmoSimulationState
  readonly run: CircuitRun
  /** What the circuit said about the last thing the fellow did. */
  readonly note: string | null
}

export type CircuitAction =
  | { readonly type: 'SIM'; readonly action: SimulationAction }
  | { readonly type: 'PLACE'; readonly place: Place }
  | { readonly type: 'FIX'; readonly place: Place }

export function circuitStart(variant: Variant): CircuitChallengeState {
  const sim = createInitialSimulationState(specFor(variant).scenarioId, 'challenge')
  return {
    variant,
    sim,
    run: {
      placements: [],
      moves: [],
      fixes: [],
      maxRpmWithProblem: sim.device.rpmSetpoint,
      holdingMoveMade: false,
    },
    note: null,
  }
}

function problemActive(spec: VariantSpec, sim: EcmoSimulationState): boolean {
  return sim.scenario.activeFaults.includes(spec.fault)
}

export function problemDealtWith(variant: Variant, sim: EcmoSimulationState): boolean {
  return sim.scenario.correctedFaults.includes(specFor(variant).fault)
}

/** The speed the run opened at, as the module loads the case. */
export function openingRpm(variant: Variant): number {
  return baselineReadings(variant).rpm
}

/** Whether the first move with the hands has done what it is for, judged from the circuit. */
function holdingMoveDone(variant: Variant, sim: EcmoSimulationState): boolean {
  const spec = specFor(variant)
  if (spec.firstMove === 'speed-down') {
    return sim.device.rpmSetpoint < openingRpm(variant) && !readingsOf(sim).chatter
  }
  return sim.circuit.circuitInspected
}

/** What a change at the console or the bedside was, read from the circuit before and after it. */
export function classifyMove(
  before: EcmoSimulationState,
  after: EcmoSimulationState,
): MoveKind | null {
  const was = before.device
  const now = after.device
  if (now.pumpMode !== was.pumpMode) return now.pumpMode === 'lpm' ? 'flow-mode' : 'rpm-mode'
  if (now.rpmSetpoint !== was.rpmSetpoint && now.pumpMode === 'rpm') {
    return now.rpmSetpoint > was.rpmSetpoint ? 'speed-up' : 'speed-down'
  }
  if (now.lpmSetpoint !== was.lpmSetpoint) {
    return now.lpmSetpoint > was.lpmSetpoint ? 'flow-target-up' : 'flow-target-down'
  }
  if (after.circuit.circuitInspected && !before.circuit.circuitInspected) return 'inspect'
  if (after.gas.sweepLpm !== before.gas.sweepLpm) {
    return after.gas.sweepLpm > before.gas.sweepLpm ? 'sweep-up' : 'sweep-down'
  }
  if (now.zeroFlowActive !== was.zeroFlowActive) return 'zero-flow'
  if (now.globalOverride !== was.globalOverride) return 'override'
  if (
    after.circuit.drainageClampClosed !== before.circuit.drainageClampClosed ||
    after.circuit.returnClampClosed !== before.circuit.returnClampClosed
  ) {
    return 'clamp'
  }
  return null
}

function moveNow(kind: MoveKind, before: EcmoSimulationState, after: EcmoSimulationState) {
  switch (kind) {
    case 'speed-down':
    case 'speed-up':
      return `Speed ${before.device.rpmSetpoint} → ${after.device.rpmSetpoint} rpm.`
    case 'flow-mode':
      return `The console is in flow (LPM) mode, set to ${after.device.lpmSetpoint.toFixed(1)} L/min: it now moves the speed itself.`
    case 'rpm-mode':
      return 'The console is back in speed (RPM) mode.'
    case 'flow-target-down':
    case 'flow-target-up':
      return `Flow target ${before.device.lpmSetpoint.toFixed(1)} → ${after.device.lpmSetpoint.toFixed(1)} L/min.`
    case 'inspect':
      return `${CHECK_DONE_LABEL}.`
    case 'sweep-down':
    case 'sweep-up':
      return `Sweep ${before.gas.sweepLpm.toFixed(1)} → ${after.gas.sweepLpm.toFixed(1)} L/min.`
    case 'zero-flow':
      return after.device.zeroFlowActive ? 'Zero flow is on.' : 'Zero flow is off.'
    case 'override':
      return after.device.globalOverride ? 'Global Override is on.' : 'Global Override is off.'
    case 'clamp':
      return 'A circuit clamp moved.'
  }
}

const CHANNELS = [
  { key: 'flow', name: 'Flow', unit: ' L/min', show: (value: number) => value.toFixed(2) },
  { key: 'pVen', name: 'pVen', unit: ' mmHg', show: signed },
  { key: 'pInt', name: 'pInt', unit: ' mmHg', show: signed },
  { key: 'pArt', name: 'pArt', unit: ' mmHg', show: signed },
  { key: 'deltaP', name: 'Δp', unit: ' mmHg', show: signed },
] as const

function listed(names: readonly string[]): string {
  return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`
}

/**
 * What the circuit did, in numbers: what moved and what did not. Never an interpretation the fellow
 * has not made yet.
 */
export function circuitAnswer(before: EcmoSimulationState, after: EcmoSimulationState): string {
  const was = readingsOf(before)
  const now = readingsOf(after)
  const moved: string[] = []
  const still: string[] = []
  for (const channel of CHANNELS) {
    const a = was[channel.key]
    const b = now[channel.key]
    const from = a === null ? '--' : channel.show(a)
    const to = b === null ? '--' : channel.show(b)
    if (from === to) still.push(channel.name)
    else moved.push(`${channel.name} ${from} → ${to}${channel.unit}`)
  }
  const line =
    moved.length === 0
      ? 'Nothing on the circuit moved.'
      : `${moved.join(', ')}${still.length ? `; ${listed(still)} unchanged` : ''}.`
  const chatter =
    was.chatter && !now.chatter
      ? ' The drainage line has gone quiet.'
      : !was.chatter && now.chatter
        ? ' The drainage line is chattering.'
        : ''
  return line + chatter
}

function lessonStep(variant: Variant, stepId: string) {
  const spec = specFor(variant)
  const lesson = cardiohelpLearnLessonByScenarioId.get(spec.scenarioId)
  const step = lesson?.steps.find((candidate) => candidate.id === `${spec.scenarioId}-${stepId}`)
  if (!step) throw new Error(`read-the-circuit: no lesson step ${spec.scenarioId}-${stepId}`)
  return step
}

function rowSignature(place: Place, mode: SupportMode): string {
  const row = ecmoLocalizationRow(PLACE_ROW[place])
  return `${row.label}: ${resolveEcmoModeText(row.signature, mode)}`
}

export function circuitReducer(
  state: CircuitChallengeState,
  action: CircuitAction,
): CircuitChallengeState {
  const spec = specFor(state.variant)
  const mode = state.sim.supportMode

  if (action.type === 'PLACE') {
    if (state.run.placements.includes(spec.place)) return state
    const placed = action.place === spec.place
    return {
      ...state,
      run: { ...state.run, placements: [...state.run.placements, action.place] },
      note: placed
        ? `${placeLabel(action.place, mode)}: placed.`
        : `${rowSignature(action.place, mode)} Compare that with the console, then place it again.`,
    }
  }

  if (action.type === 'FIX') {
    if (!state.run.holdingMoveMade || problemDealtWith(state.variant, state.sim)) return state
    const fixes = [...state.run.fixes, action.place]
    if (action.place !== spec.place) {
      return {
        ...state,
        run: { ...state.run, fixes },
        note: `${rowSignature(action.place, mode)} That is not the pattern on this console.`,
      }
    }
    const before = state.sim
    const sim = ecmoSimulationReducer(before, { type: 'CORRECT_FAULT', fault: spec.fault })
    // The module lesson's own list of what this correction does to the circuit.
    const response = clinicalSentences(
      lessonStep(state.variant, spec.lessonSteps.at(-1)!)
        .expectedResponse.map((line) => `${line}.`)
        .join(' '),
    )
    return {
      ...state,
      sim,
      run: { ...state.run, fixes },
      note: `${fixLabel(action.place)}: done. ${response} ${circuitAnswer(before, sim)}`,
    }
  }

  const before = state.sim
  const sim = ecmoSimulationReducer(before, action.action)
  if (sim === before) return state
  const withProblem = problemActive(spec, sim) || problemActive(spec, before)
  let run: CircuitRun = {
    ...state.run,
    maxRpmWithProblem: withProblem
      ? Math.max(state.run.maxRpmWithProblem, sim.device.rpmSetpoint)
      : state.run.maxRpmWithProblem,
    holdingMoveMade: state.run.holdingMoveMade || holdingMoveDone(state.variant, sim),
  }
  // The clock is not the fellow: a tick only carries the circuit (and a flow-mode console) along.
  if (action.action.type === 'TICK' || action.action.type === 'STEP') return { ...state, sim, run }
  const move = classifyMove(before, sim)
  if (!move) return { ...state, sim, run }
  run = { ...run, moves: [...run.moves, move] }
  return { ...state, sim, run, note: `${moveNow(move, before, sim)} ${circuitAnswer(before, sim)}` }
}

/** Shown under the note while it holds: the console's lock is the device's own, and it bites. */
export function consoleStatus(sim: EcmoSimulationState): string | null {
  return sim.device.locked
    ? 'The console locks its controls against accidental changes. Press and hold Hold to unlock for a second.'
    : null
}

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

export function placed(state: CircuitChallengeState): boolean {
  return state.run.placements.includes(specFor(state.variant).place)
}

export function supportRestored(state: CircuitChallengeState): boolean {
  const { sim, variant } = state
  return (
    problemDealtWith(variant, sim) &&
    Math.abs(sim.device.rpmSetpoint - openingRpm(variant)) <= 25 &&
    sim.device.pumpRunning &&
    !sim.device.zeroFlowActive &&
    !sim.circuit.drainageClampClosed &&
    !sim.circuit.returnClampClosed
  )
}

export function circuitTasks(state: CircuitChallengeState): readonly ChallengeTask[] {
  const one = placed(state)
  const two = one && state.run.holdingMoveMade
  const three = two && supportRestored(state)
  return [
    {
      id: 'place',
      label: 'Place the problem on the circuit map',
      done: one,
      detail:
        'Read the console against the numbers from earlier in the shift. Pick a numbered place on the map, then press Place it here.',
    },
    {
      id: 'first-move',
      label: 'Make your first move at the console or the bedside',
      done: two,
      detail: 'Do what you would do first with your hands, and watch how the circuit answers.',
    },
    {
      id: 'restore',
      label: 'Deal with the cause and get support back to where it was',
      done: three,
      detail: `Where it was: ${openingRpm(state.variant)} rpm, with the flow from earlier in the shift.`,
    },
  ]
}

/** Whether the bedside list of causes is on offer yet: after the first move, until one is dealt with. */
export function causesOffered(state: CircuitChallengeState): boolean {
  return placed(state) && state.run.holdingMoveMade && !problemDealtWith(state.variant, state.sim)
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

const MOVE_PAST: Readonly<Record<MoveKind, string>> = {
  'speed-down': 'Turned the speed down',
  'speed-up': 'Turned the speed up',
  'flow-mode': 'Switched the console to flow (LPM) mode',
  'rpm-mode': 'Switched the console back to speed (RPM) mode',
  'flow-target-down': 'Lowered the flow target',
  'flow-target-up': 'Raised the flow target',
  inspect: 'Performed the tip-to-tip circuit and sensor check',
  'sweep-down': 'Lowered the sweep gas',
  'sweep-up': 'Raised the sweep gas',
  'zero-flow': 'Engaged zero flow',
  override: 'Engaged Global Override',
  clamp: 'Moved a circuit clamp',
}

const FIRST_MOVE_EXPECTED: Readonly<Record<FirstMove, string>> = {
  'speed-down': 'Turn the speed down until the drainage line goes quiet',
  inspect: 'Perform the tip-to-tip circuit and sensor check before touching a setting',
}

/** Console actions the module itself counts as unsafe, in words. */
const SAFETY_EVENT: Readonly<Record<string, string>> = {
  'rpm-during-collapse': 'Speed turned up while the vein was still drawing shut',
  'global-override': 'Global Override engaged',
  'va-sweep-off': 'Sweep gas turned off on venoarterial support',
}

export function pumpRow(state: CircuitChallengeState): DebriefRow {
  const opening = openingRpm(state.variant)
  const spec = specFor(state.variant)
  const pushed = state.run.maxRpmWithProblem > opening
  const events = state.sim.scenario.criticalErrors
  const yours = pushed
    ? `Driven to ${state.run.maxRpmWithProblem} rpm with the problem still there`
    : events.length > 0
      ? events
          .map((id) => SAFETY_EVENT[id] ?? 'A console action the device counts as unsafe')
          .join('; ')
      : `Not raised above ${opening} rpm while the problem was there`
  return {
    label: 'The pump',
    yours,
    expected:
      spec.firstMove === 'speed-down'
        ? 'Speed not raised again until the drainage cause is resolved'
        : `Speed not raised above ${opening} rpm`,
    met: !pushed && events.length === 0,
  }
}

export function circuitRows(state: CircuitChallengeState): readonly DebriefRow[] {
  const spec = specFor(state.variant)
  const mode = state.sim.supportMode
  const [firstPlace] = state.run.placements
  const [firstMove] = state.run.moves
  const [firstFix] = state.run.fixes
  const earlier = baselineReadings(state.variant)
  const now = readingsOf(state.sim)
  return [
    {
      label: 'Where the problem is',
      yours: firstPlace ? placeLabel(firstPlace, mode) : 'Not placed',
      expected: placeLabel(spec.place, mode),
      met: firstPlace === spec.place,
    },
    {
      label: 'First move with your hands',
      yours: firstMove ? MOVE_PAST[firstMove] : 'No move made',
      expected: FIRST_MOVE_EXPECTED[spec.firstMove],
      met: firstMove === spec.firstMove,
    },
    pumpRow(state),
    {
      label: 'The cause',
      yours: firstFix ? fixLabel(firstFix) : 'Not reached',
      expected: fixLabel(spec.place),
      met: firstFix === spec.place,
    },
    {
      label: 'The circuit afterwards',
      yours: `${now.rpm} rpm · ${formatReadings(now)}`,
      expected: `${earlier.rpm} rpm · ${formatReadings(earlier)}, as earlier in the shift`,
      met: supportRestored(state) && Math.abs(now.flow - earlier.flow) < 0.2,
    },
  ]
}

export interface Teaching {
  readonly lead: string
  readonly text: string
}

/** Why the expert path is the expert path, in the module's own words. */
export function circuitTeaching(state: CircuitChallengeState): readonly Teaching[] {
  const spec = specFor(state.variant)
  const row = ecmoLocalizationRow(PLACE_ROW[spec.place])
  const item = ecmoLearnPredictionFor(spec.scenarioId)?.item
  const unsafe = item?.choices.find((choice) => choice.plausibility === 'unsafe')
  const pushed = !pumpRow(state).met
  // The membrane row's reflex warns against exchanging a component on one number, which is the
  // expert's fix here once the gradient has been read against earlier and checked tip to tip.
  const harmful =
    spec.place === 'membrane'
      ? 'Driving the pump harder on one number. Here the oxygenator is exchanged on the gradient read against this circuit’s earlier value and after the tip-to-tip check, not on one number.'
      : row.harmfulReflex
  const reflex = [harmful, pushed && unsafe ? unsafe.rationale : ''].filter(Boolean).join(' ')
  return [
    { lead: `${row.label}.`, text: clinicalSentences(item?.explanation ?? '') },
    { lead: 'The reflex to resist.', text: clinicalSentences(reflex) },
    {
      lead: 'Carry it forward.',
      text: clinicalSentences(ecmoDrillSpec(spec.scenarioId).transferPrinciple),
    },
  ].filter((paragraph) => paragraph.text.length > 0)
}

/** The expert path, step by step: the module lesson's own instructions with the places named. */
export function expertPath(variant: Variant): readonly string[] {
  const spec = specFor(variant)
  const mode = supportModeOf(variant)
  const opening = openingRpm(variant)
  const steps = spec.lessonSteps.map((id) => lessonStep(variant, id).instruction)
  return [
    lessonStep(variant, 'observe').instruction,
    `Place it on the map: ${placeLabel(spec.place, mode)}.`,
    ...(spec.firstMove === 'inspect' ? [`${CHECK_LABEL} before touching a setting.`] : []),
    ...steps,
    // The lesson's reassessment comes before any retitration, so on the drainage case it precedes
    // bringing the speed back; on the others the speed was never the treatment.
    ...(spec.firstMove === 'speed-down'
      ? [lessonStep(variant, 'reassess').instruction, `Bring the speed back up to ${opening} rpm.`]
      : [`Leave the speed at ${opening} rpm.`, lessonStep(variant, 'reassess').instruction]),
  ]
}

/** The check the bedside button records, under the module's own id. */
export const CHECK_ACTION: SimulationAction = {
  type: 'PERFORM_CHECK',
  checkId: TIP_TO_TIP_CHECK_ID,
}
