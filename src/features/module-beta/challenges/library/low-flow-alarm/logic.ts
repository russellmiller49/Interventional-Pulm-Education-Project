import { mcsScenarioById } from '@/features/mechanical-circulatory-support/content/scenarios'
import { MCS_NUMBERS } from '@/features/mechanical-circulatory-support/content/teachingNumbers'
import {
  IMPELLA_MEAN_FLOW_BY_P_LEVEL_LMIN,
  createInitialMcsState,
} from '@/features/mechanical-circulatory-support/engine/model'
import { mcsReducer } from '@/features/mechanical-circulatory-support/engine/reducer'
import type {
  ImpellaLeftPosition,
  McsAction,
  McsPatientControl,
  McsSimulationState,
} from '@/features/mechanical-circulatory-support/engine/types'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import meta from './meta'

/* ------------------------------------------------------------------ *
 * The three patients
 * ------------------------------------------------------------------ */

export type Variant = (typeof meta.variants)[number]
export const VARIANTS: readonly Variant[] = meta.variants

export const variantOf = (id: string): Variant =>
  VARIANTS.find((variant) => variant === id) ?? VARIANTS[0]

/** Where on the circulation the flow is being held down. */
export type Place = 'veins' | 'right-ventricle' | 'pump' | 'arteries'
export const PLACES: readonly Place[] = ['veins', 'right-ventricle', 'pump', 'arteries']

export const placeLabels: Record<Place, string> = {
  veins: 'Venous return: too little volume is coming back',
  'right-ventricle': 'Right ventricle: it is not delivering to the left side',
  pump: 'Across the aortic valve: the pump is out of position',
  arteries: 'Arteries: the pump works against too much pressure',
}

export const causeOf: Record<Variant, Place> = {
  'case-1': 'right-ventricle',
  'case-2': 'pump',
  'case-3': 'veins',
}

/** The level the pump ran at before the alarm, and the level it was turned down to. */
export const WORKING_LEVEL = 6
export const OPENING_LEVEL = 4
/** The level the catheter is moved at: the module's register, `impella-reposition-p-level`. */
export const REPOSITION_LEVEL = 2
/** Seconds the working level has to hold. */
export const HOLD_SECONDS = 8
/** Seconds run before the learner arrives, so the pressures have settled. */
const SETTLE_SECONDS = 20

export const briefLines: readonly string[] = [
  'Cardiogenic shock, day 2 on an Impella CP. It ran at P-6 overnight. An hour ago the low-flow alarm started, and the level was turned down to P-4. The alarm has not cleared.',
  'An arterial line and a pulmonary artery catheter are in. The team wants to turn the level back up. Find out what is holding the flow down first.',
]

const patientControls: readonly McsPatientControl[] = [
  'preloadPercent',
  'rightVentricularContractility',
  'pulmonaryVascularResistanceWU',
]

/**
 * Each patient is one of the module's own, at the same level with the same pump:
 * case-1 is the failing right ventricle of LVAD-02, case-2 the too-deep pump of IMP-02, and
 * case-3 the low-volume patient of the Section 6 story problems.
 */
function setup(variant: Variant): readonly McsAction[] {
  if (variant === 'case-2')
    return [{ type: 'SET_IMPELLA_CONTROL', side: 'left', control: 'position', value: 'too-deep' }]
  if (variant === 'case-3')
    return [{ type: 'SET_PATIENT_CONTROL', control: 'preloadPercent', value: 55 }]
  const source = mcsScenarioById.get('LVAD-02')
  if (!source) throw new Error('The module no longer has LVAD-02')
  return patientControls.map((control) => ({
    type: 'SET_PATIENT_CONTROL',
    control,
    value: source.initialPatient[control],
  }))
}

const QUARTER: McsAction = { type: 'TICK', seconds: 0.25 }

function runFor(sim: McsSimulationState, seconds: number): McsSimulationState {
  let next = sim
  for (let i = 0; i < seconds * 4; i++) next = mcsReducer(next, QUARTER)
  return next
}

function openingSim(variant: Variant): McsSimulationState {
  const opened = [
    ...setup(variant),
    {
      type: 'SET_IMPELLA_CONTROL',
      side: 'left',
      control: 'performanceLevel',
      value: OPENING_LEVEL,
    } as const,
  ].reduce<McsSimulationState>(mcsReducer, createInitialMcsState('practice', 'impella', null))
  return mcsReducer(runFor(opened, SETTLE_SECONDS), { type: 'CLEAR_ACTION_LOG' })
}

/* ------------------------------------------------------------------ *
 * Reading the pump
 * ------------------------------------------------------------------ */

export function leftPump(sim: McsSimulationState) {
  if (sim.device.kind !== 'impella') throw new Error('This challenge runs on the Impella')
  return sim.device.left
}

export const levelOf = (sim: McsSimulationState) => leftPump(sim).performanceLevel
export const pumpFlow = (sim: McsSimulationState) => sim.metrics.leftDeviceFlowLMin

/** The manual's mean-flow range for a level on the Impella CP, from the module's table. */
export function flowRange(level: number): readonly [number, number] {
  const range = IMPELLA_MEAN_FLOW_BY_P_LEVEL_LMIN.cp[level]
  return range ? [range[0], range[1]] : [0, 0]
}

export const rangeWords = (level: number) => {
  const [low, high] = flowRange(level)
  return `${low.toFixed(1)}–${high.toFixed(1)} L/min`
}

const hasAlarm = (sim: McsSimulationState, id: string) =>
  sim.alarms.some((alarm) => alarm.active && alarm.id === id)

/**
 * The pump alarms on the console. The position alarm names one patient's cause outright, so it
 * joins the list only once the learner has the echo in front of them.
 */
export function pumpAlarms(sim: McsSimulationState, echoSeen: boolean): readonly string[] {
  return [
    hasAlarm(sim, 'impella-left-suction') ? 'Suction' : null,
    hasAlarm(sim, 'impella-left-low-flow') ? 'Low flow' : null,
    echoSeen && hasAlarm(sim, 'impella-left-position') ? 'Pump position' : null,
  ].filter((label): label is string => label !== null)
}

const anyPumpAlarm = (sim: McsSimulationState) => pumpAlarms(sim, true).length > 0

/** Flow at or above the low end of the range for the level it is on, with nothing alarming. */
export const flowInRange = (sim: McsSimulationState) =>
  pumpFlow(sim) >= flowRange(levelOf(sim))[0] && !anyPumpAlarm(sim)

const treated = (sim: McsSimulationState) => levelOf(sim) >= OPENING_LEVEL && flowInRange(sim)

/* ------------------------------------------------------------------ *
 * What the learner can do
 * ------------------------------------------------------------------ */

export type Treatment = 'volume' | 'inotrope' | 'pulmonary-vasodilator' | 'afterload' | 'reposition'
export const TREATMENTS: readonly Treatment[] = [
  'volume',
  'inotrope',
  'pulmonary-vasodilator',
  'afterload',
  'reposition',
]

export const treatmentLabels: Record<Treatment, string> = {
  volume: 'Give volume',
  inotrope: 'Inotrope for the right ventricle',
  'pulmonary-vasodilator': 'Pulmonary vasodilator',
  afterload: 'Vasodilator to lower the MAP',
  reposition: 'Reposition: inlet to 3.5 cm',
}

/** One press of each drug or volume button, on the module's own patient controls. */
const doseSteps: Record<
  Exclude<Treatment, 'reposition'>,
  { control: McsPatientControl; change: number; presses: number }
> = {
  volume: { control: 'preloadPercent', change: 15, presses: 4 },
  inotrope: { control: 'rightVentricularContractility', change: 0.25, presses: 3 },
  'pulmonary-vasodilator': { control: 'pulmonaryVascularResistanceWU', change: -2, presses: 2 },
  afterload: { control: 'systemicVascularResistanceDynSecCm5', change: -300, presses: 2 },
}

const fits: Record<Variant, readonly Treatment[]> = {
  'case-1': ['inotrope', 'pulmonary-vasodilator'],
  'case-2': ['reposition'],
  'case-3': ['volume'],
}

export type Move =
  | { kind: 'level'; from: number; to: number }
  | { kind: 'treatment'; treatment: Treatment }

export interface LowFlowRun {
  /** The last wedge pressure, and how many changes had been made when it was taken. */
  readonly wedge: {
    readonly value: number
    readonly atSeconds: number
    readonly afterMoves: number
  } | null
  readonly echo: ImpellaLeftPosition | null
  /** Both looks were taken before anything was changed. */
  readonly lookedFirst: boolean
  readonly placements: readonly Place[]
  readonly moves: readonly Move[]
  /** The level turned up past P-4 while the cause was still there. */
  readonly raised: {
    readonly to: number
    readonly flowBefore: number
    readonly flowAfter: number
    readonly suction: boolean
  } | null
  readonly repositionedAt: number | null
  readonly causeTreated: boolean
  readonly heldSeconds: number
  readonly note: string | null
}

export interface LowFlowState {
  readonly variant: Variant
  readonly sim: McsSimulationState
  readonly run: LowFlowRun
}

export type LowFlowAction =
  | { type: 'TICK'; seconds: number }
  | { type: 'WEDGE' }
  | { type: 'ECHO' }
  | { type: 'PLACE'; place: Place }
  | { type: 'LEVEL'; change: 1 | -1 }
  | { type: 'TREAT'; treatment: Treatment }

export function lowFlowStart(variant: Variant): LowFlowState {
  return {
    variant,
    sim: openingSim(variant),
    run: {
      wedge: null,
      echo: null,
      lookedFirst: false,
      placements: [],
      moves: [],
      raised: null,
      repositionedAt: null,
      causeTreated: false,
      heldSeconds: 0,
      note: null,
    },
  }
}

export const looked = (state: LowFlowState) => state.run.wedge !== null && state.run.echo !== null
/** Something has been changed since the wedge, so it no longer describes the patient. */
export const wedgeIsOld = (state: LowFlowState) =>
  state.run.wedge !== null && state.run.moves.length > state.run.wedge.afterMoves
export const placed = (state: LowFlowState) => state.run.placements.includes(causeOf[state.variant])

export const pressesOf = (state: LowFlowState, treatment: Treatment) =>
  state.run.moves.filter((move) => move.kind === 'treatment' && move.treatment === treatment).length

export function treatmentReady(state: LowFlowState, treatment: Treatment): boolean {
  if (treatment === 'reposition') return state.run.echo !== null
  return pressesOf(state, treatment) < doseSteps[treatment].presses
}

/** What to look at again after a place that does not fit. It names no other place. */
const lookAgain: Record<Place, string> = {
  veins:
    'Too little volume would leave the right atrial pressure low. Read it again, then place the limit.',
  'right-ventricle':
    'A failing right ventricle brings the right atrial pressure up to the wedge pressure and the PAPi down. Compare those three again.',
  pump: 'Measure the inlet against the annulus on the echo again, and see which side of the valve the outlet is on.',
  arteries:
    'Afterload holds flow down when the arterial pressure is high. Read the MAP again, then place the limit.',
}

const treatmentNotes: Record<Exclude<Treatment, 'reposition'>, string> = {
  volume: 'Volume is in. Watch the right atrial pressure and the pump flow together.',
  inotrope: 'Inotrope started. Watch the right atrial pressure, the PAPi and the pump flow.',
  'pulmonary-vasodilator':
    'Pulmonary vasodilator started. Watch the pulmonary artery pressure and the pump flow.',
  afterload: 'Vasodilator started. Watch the MAP and the pump flow.',
}

const one = (value: number) => value.toFixed(1)

/** Clock-driven bookkeeping, after every action. */
function settle(state: LowFlowState, seconds = 0): LowFlowState {
  const { sim, run } = state
  const holding = levelOf(sim) === WORKING_LEVEL && flowInRange(sim)
  return {
    ...state,
    run: {
      ...run,
      causeTreated: run.causeTreated || treated(sim),
      heldSeconds: holding ? run.heldSeconds + seconds : 0,
    },
  }
}

const withRun = (state: LowFlowState, run: Partial<LowFlowRun>): LowFlowState => ({
  ...state,
  run: { ...state.run, ...run },
})

const moved = (state: LowFlowState, move: Move): Partial<LowFlowRun> => ({
  moves: [...state.run.moves, move],
  lookedFirst: state.run.moves.length === 0 ? looked(state) : state.run.lookedFirst,
})

function changeLevel(state: LowFlowState, change: 1 | -1): LowFlowState {
  const from = levelOf(state.sim)
  const to = Math.min(9, Math.max(1, from + change))
  if (to === from)
    return withRun(state, { note: `P-${from} is as far as the level goes in that direction.` })
  const sim = mcsReducer(state.sim, {
    type: 'SET_IMPELLA_CONTROL',
    side: 'left',
    control: 'performanceLevel',
    value: to,
  })
  const before = pumpFlow(state.sim)
  const after = pumpFlow(sim)
  const suction = hasAlarm(sim, 'impella-left-suction')
  const { raised, causeTreated } = state.run
  const escalating = to > from && to > OPENING_LEVEL && !causeTreated && !flowInRange(sim)
  const words = [`P-${to}: ${one(after)} L/min. The range at P-${to} is ${rangeWords(to)}.`]
  if (suction && !hasAlarm(state.sim, 'impella-left-suction'))
    words.push(
      after < before
        ? `The suction alarm is on, and the pump moves less than it did at P-${from}.`
        : 'The suction alarm is on.',
    )
  else if (escalating) words.push('The flow has not come up with the level.')
  return settle(
    withRun(
      { ...state, sim },
      {
        ...moved(state, { kind: 'level', from, to }),
        raised: escalating
          ? {
              to: Math.max(to, raised?.to ?? 0),
              flowBefore: raised?.flowBefore ?? before,
              flowAfter: after,
              suction: suction || (raised?.suction ?? false),
            }
          : raised,
        note: words.join(' '),
      },
    ),
  )
}

function treat(state: LowFlowState, treatment: Treatment): LowFlowState {
  if (!treatmentReady(state, treatment)) return state
  const log = moved(state, { kind: 'treatment', treatment })
  if (treatment === 'reposition') {
    if (leftPump(state.sim).position === 'correct')
      return withRun(state, {
        ...log,
        note: 'The echo already has the inlet 3.5 cm below the annulus and the outlet above the valve. The catheter stays where it is.',
      })
    const level = levelOf(state.sim)
    const sim = mcsReducer(state.sim, {
      type: 'SET_IMPELLA_CONTROL',
      side: 'left',
      control: 'position',
      value: 'correct',
    })
    return settle(
      withRun(
        { ...state, sim },
        {
          ...log,
          echo: 'correct',
          repositionedAt: level,
          note: `Catheter moved under echo at P-${level}. The inlet is now 3.5 cm below the annulus and the outlet is above the valve.`,
        },
      ),
    )
  }
  const { control, change } = doseSteps[treatment]
  const sim = mcsReducer(state.sim, {
    type: 'SET_PATIENT_CONTROL',
    control,
    value: Number((state.sim.patient[control] + change).toFixed(2)),
  })
  return settle(withRun({ ...state, sim }, { ...log, note: treatmentNotes[treatment] }))
}

export function lowFlowReducer(state: LowFlowState, action: LowFlowAction): LowFlowState {
  switch (action.type) {
    case 'TICK':
      return settle(
        { ...state, sim: mcsReducer(state.sim, { type: 'TICK', seconds: action.seconds }) },
        action.seconds,
      )
    case 'WEDGE': {
      const value = state.sim.metrics.pcwpMmHg
      return withRun(state, {
        wedge: { value, atSeconds: state.sim.timeSeconds, afterMoves: state.run.moves.length },
        note: `Wedge pressure ${value} mm Hg, with a right atrial pressure of ${state.sim.metrics.rapMmHg}.`,
      })
    }
    case 'ECHO':
      return withRun(state, {
        echo: leftPump(state.sim).position,
        note: 'Parasternal long axis, with the aortic valve and the inlet in one plane. Read the inlet depth from the annulus.',
      })
    case 'PLACE': {
      if (!looked(state) || placed(state)) return state
      const fitsHere = action.place === causeOf[state.variant]
      return withRun(state, {
        placements: [...state.run.placements, action.place],
        note: fitsHere
          ? 'That fits the pressures and the echo. Now treat it.'
          : lookAgain[action.place],
      })
    }
    case 'LEVEL':
      return changeLevel(state, action.change)
    case 'TREAT':
      return treat(state, action.treatment)
  }
}

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

export function lowFlowTasks(state: LowFlowState): ChallengeTask[] {
  const { run } = state
  return [
    {
      id: 'look',
      label: 'Get a wedge pressure and an echo of the pump',
      done: looked(state),
      detail: 'Both buttons sit under the pressure traces.',
    },
    {
      id: 'place',
      label: 'Place what is holding the flow down on the circulation map',
      done: placed(state),
      detail: 'Pick a numbered pin or its row, then place it.',
    },
    {
      id: 'treat',
      label: `Treat it: flow in range at P-${OPENING_LEVEL} or above, no pump alarm`,
      done: run.causeTreated,
      detail: 'A treatment can take more than one press.',
    },
    {
      id: 'return',
      label: `Return to P-${WORKING_LEVEL} and hold it there, in range, for ${HOLD_SECONDS} seconds`,
      done: run.causeTreated && run.heldSeconds >= HOLD_SECONDS,
      detail: `The range at P-${WORKING_LEVEL} is ${rangeWords(WORKING_LEVEL)}.`,
    },
  ]
}

/* ------------------------------------------------------------------ *
 * The expert path
 * ------------------------------------------------------------------ */

const levels = (change: 1 | -1, times: number): LowFlowAction[] =>
  Array.from({ length: times }, () => ({ type: 'LEVEL', change }))
const doses = (treatment: Treatment, times: number): LowFlowAction[] =>
  Array.from({ length: times }, () => ({ type: 'TREAT', treatment }))

/** The expert's presses, in order, on the same actions the buttons dispatch. */
export const expertActions: Record<Variant, readonly LowFlowAction[]> = {
  'case-1': [
    { type: 'WEDGE' },
    { type: 'ECHO' },
    { type: 'PLACE', place: 'right-ventricle' },
    ...doses('inotrope', 2),
    ...doses('pulmonary-vasodilator', 2),
    ...levels(1, 2),
  ],
  'case-2': [
    { type: 'WEDGE' },
    { type: 'ECHO' },
    { type: 'PLACE', place: 'pump' },
    ...levels(-1, 2),
    ...doses('reposition', 1),
    ...levels(1, 4),
  ],
  'case-3': [
    { type: 'WEDGE' },
    { type: 'ECHO' },
    { type: 'PLACE', place: 'veins' },
    ...doses('volume', 3),
    ...levels(1, 2),
  ],
}

/** The expert path, played through: three seconds after each press, then the hold. */
export function expertRun(variant: Variant): LowFlowState {
  const wait = (state: LowFlowState, seconds: number) => {
    let next = state
    for (let i = 0; i < seconds * 4; i++)
      next = lowFlowReducer(next, { type: 'TICK', seconds: 0.25 })
    return next
  }
  const played = expertActions[variant].reduce(
    (state, action) => wait(lowFlowReducer(state, action), 3),
    lowFlowStart(variant),
  )
  return wait(played, HOLD_SECONDS)
}

export interface Opening {
  readonly flow: number
  readonly map: number
  readonly rap: number
  readonly wedge: number
  readonly papi: number
}

export function openingReadings(variant: Variant): Opening {
  const { metrics } = openingSim(variant)
  return {
    flow: metrics.leftDeviceFlowLMin,
    map: metrics.mapMmHg,
    rap: metrics.rapMmHg,
    wedge: metrics.pcwpMmHg,
    papi: metrics.papi,
  }
}

export function expertPath(variant: Variant): readonly string[] {
  const { rap, wedge, papi } = openingReadings(variant)
  const back = `Go back to P-${WORKING_LEVEL} one level at a time and check that the flow stays in range, ${rangeWords(WORKING_LEVEL)}.`
  if (variant === 'case-1')
    return [
      `Leave the level at P-${OPENING_LEVEL}. Wedge the catheter and image the pump: wedge ${wedge}, right atrial pressure ${rap}, PAPi ${one(papi)}, inlet at 3.5 cm.`,
      'Place the limit at the right ventricle.',
      'Start an inotrope (two presses) and a pulmonary vasodilator (two presses). Watch the right atrial pressure fall and the PAPi and pump flow rise.',
      back,
    ]
  if (variant === 'case-2')
    return [
      `Leave the level at P-${OPENING_LEVEL}. Wedge the catheter and image the pump: wedge ${wedge}, right atrial pressure ${rap}, and an inlet 5 cm below the annulus with the outlet at the valve.`,
      'Place the limit across the aortic valve: the pump is too deep.',
      `Turn the level down to P-${REPOSITION_LEVEL}, then bring the inlet back to 3.5 cm under echo.`,
      back,
    ]
  return [
    `Leave the level at P-${OPENING_LEVEL}. Wedge the catheter and image the pump: wedge ${wedge}, right atrial pressure ${rap}, inlet at 3.5 cm.`,
    'Place the limit at the venous return.',
    'Give volume (three presses), watching the right atrial pressure and the pump flow after each one.',
    back,
  ]
}

/* ------------------------------------------------------------------ *
 * The debrief
 * ------------------------------------------------------------------ */

const lower = (label: string) => label.charAt(0).toLowerCase() + label.slice(1)

function moveWords(move: Move): string {
  return move.kind === 'level'
    ? `Turned the level from P-${move.from} to P-${move.to}`
    : treatmentLabels[move.treatment]
}

const firstChange: Record<Variant, string> = {
  'case-1': 'Treat the right ventricle: an inotrope or a pulmonary vasodilator.',
  'case-2': `Turn the level down to P-${REPOSITION_LEVEL}, ready to move the catheter.`,
  'case-3': 'Give volume. The level had already come down.',
}

function firstChangeFits(variant: Variant, move: Move | undefined): boolean {
  if (!move) return false
  if (move.kind === 'level') return variant === 'case-2' && move.to < move.from
  return variant !== 'case-2' && fits[variant].includes(move.treatment)
}

export function lowFlowRows(state: LowFlowState): DebriefRow[] {
  const { variant, run } = state
  const cause = causeOf[variant]
  const first = run.moves[0]
  const extra = TREATMENTS.filter(
    (treatment) => !fits[variant].includes(treatment) && pressesOf(state, treatment) > 0,
  )
  const rows: DebriefRow[] = [
    {
      label: 'Before changing anything',
      yours: run.lookedFirst
        ? 'Wedge pressure and echo first.'
        : 'Changed something before both the wedge pressure and the echo were in.',
      expected: 'Wedge pressure and echo first. Each cause of low flow is told apart by them.',
      met: run.lookedFirst,
    },
    {
      label: 'What was holding the flow down',
      yours: run.placements.length
        ? `First placed: ${lower(placeLabels[run.placements[0]])}.`
        : 'Not placed.',
      expected: `${placeLabels[cause]}.`,
      met: run.placements[0] === cause,
    },
    {
      label: 'First change',
      yours: first ? `${moveWords(first)}.` : 'None.',
      expected: firstChange[variant],
      met: firstChangeFits(variant, first),
    },
    {
      label: 'The level while the cause was there',
      yours: run.raised
        ? `Turned up to P-${run.raised.to}: flow ${one(run.raised.flowBefore)} before, ${one(run.raised.flowAfter)} L/min after${run.raised.suction ? ', with the suction alarm on' : ''}.`
        : `Never turned up past P-${OPENING_LEVEL}.`,
      expected: `Leave it at P-${OPENING_LEVEL} or below until the cause is treated.`,
      met: run.raised === null,
    },
  ]
  if (variant === 'case-2')
    rows.push({
      label: 'Level when the catheter moved',
      yours: run.repositionedAt === null ? 'Not moved.' : `P-${run.repositionedAt}.`,
      expected: `P-${REPOSITION_LEVEL}: turn support down before the catheter is moved.`,
      met: run.repositionedAt !== null && run.repositionedAt <= REPOSITION_LEVEL,
    })
  rows.push({
    label: 'Other treatments',
    yours: extra.length
      ? `Also used: ${extra.map((treatment) => lower(treatmentLabels[treatment])).join(', ')}.`
      : 'None the patient did not need.',
    expected: 'None. They leave the cause where it is.',
    met: extra.length === 0,
  })
  return rows
}

export interface Teaching {
  readonly lead: string
  readonly text: string
}

/** What one untreated change does from the opening, played on the same patient. */
export function tryFromOpening(variant: Variant, actions: readonly LowFlowAction[]) {
  const opened = lowFlowStart(variant)
  const changed = actions.reduce(lowFlowReducer, opened)
  const sim = runFor(changed.sim, 10)
  return {
    flowBefore: pumpFlow(opened.sim),
    flowAfter: pumpFlow(sim),
    mapBefore: opened.sim.metrics.mapMmHg,
    mapAfter: sim.metrics.mapMmHg,
    rapBefore: opened.sim.metrics.rapMmHg,
    rapAfter: sim.metrics.rapMmHg,
    suction: hasAlarm(sim, 'impella-left-suction'),
  }
}

const suctionOrder =
  'For a suction alarm: reduce the P-level by one or two levels, give volume if the patient is underfilled, check position with echo, assess the right ventricle, then return to the previous level.'

export function lowFlowTeaching(variant: Variant): readonly Teaching[] {
  const { map, rap, wedge, papi } = openingReadings(variant)
  const up = tryFromOpening(variant, levels(1, 2))
  if (variant === 'case-1') {
    const volume = tryFromOpening(variant, doses('volume', 1))
    return [
      {
        lead: 'A failing right ventricle.',
        text: `The right atrial pressure (${rap}) had risen above the wedge pressure (${wedge}) and the PAPi was ${one(papi)}. A left-sided pump can only move blood the right heart has already delivered through the lungs. A wedge pressure that is not low does not rule this out: read it against the right atrial pressure. The echo had the inlet at 3.5 cm, so position was not the cause, and a MAP of ${map} was not high afterload.`,
      },
      {
        lead: 'Why turning it up makes it worse.',
        text: `In this patient P-${WORKING_LEVEL} takes the flow from ${one(up.flowBefore)} to ${one(up.flowAfter)} L/min and brings on the suction alarm. Escalating a pump against an underfilled ventricle worsens the underfilling and the blood trauma.`,
      },
      {
        lead: 'Why volume is not the answer here.',
        text: `One step of volume takes the right atrial pressure from ${volume.rapBefore} to ${volume.rapAfter} and leaves the flow far below range. Treat the right heart: an inotrope, a pulmonary vasodilator, right-sided support.`,
      },
      { lead: 'The order.', text: suctionOrder },
    ]
  }
  if (variant === 'case-2')
    return [
      {
        lead: 'A pump too far into the ventricle.',
        text: `The inlet sat 5 cm below the annulus, past the 4 cm limit for a CP, with the outlet at the valve. With the outlet no longer clear of the valve, much of the blood the pump moved went back into the ventricle instead of out into the aorta. The wedge pressure (${wedge}) was well above the right atrial pressure (${rap}): the ventricle was full, so volume and the right heart were not the limit.`,
      },
      {
        lead: 'Why turning it up does not help.',
        text: `P-${WORKING_LEVEL} takes the flow from ${one(up.flowBefore)} to ${one(up.flowAfter)} L/min against a range of ${rangeWords(WORKING_LEVEL)}. Raising support against a pump out of position increases blood trauma without restoring the position that was lost. An obstructed inlet causes hemolysis, often presenting as dark or blood-colored urine.`,
      },
      {
        lead: `Why P-${REPOSITION_LEVEL} first.`,
        text: `Support comes down to ${MCS_NUMBERS.value('impella-reposition-p-level')} before the catheter moves, the inlet comes back to 3.5 cm below the annulus under imaging, and the level goes back up once the depth is confirmed.`,
      },
    ]
  const dilate = tryFromOpening(variant, doses('afterload', 1))
  return [
    {
      lead: 'An underfilled ventricle.',
      text: `The right atrial pressure (${rap}) and the wedge pressure (${wedge}) were both low. The right ventricle was not failing: that brings the right atrial pressure up to the wedge pressure and the PAPi down, and here the PAPi was ${one(papi)}. The echo had the inlet at 3.5 cm.`,
    },
    {
      lead: 'Why turning it up makes it worse.',
      text: `P-${WORKING_LEVEL} brings on the suction alarm and leaves the flow at ${one(up.flowAfter)} L/min, against a range of ${rangeWords(WORKING_LEVEL)}. The pump pulls harder on an empty chamber and causes hemolysis. A vasodilator is harmful here too: one step takes a MAP of ${dilate.mapBefore} to ${dilate.mapAfter}.`,
    },
    {
      lead: 'Volume to a finding.',
      text: 'With volume in the ventricle the pump moves what it was asked for, and the wedge pressure rises as the chamber refills. Give it while the filling pressures are low and the flow answers, then stop: volume given only to reach a flow number congests the ventricle the pump was relieving. Then find out why the volume was low, starting with bleeding.',
    },
    { lead: 'The order.', text: suctionOrder },
  ]
}
