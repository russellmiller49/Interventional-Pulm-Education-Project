import { MCS_IABP_LIVE_TRACE_LIMITS } from '@/features/mechanical-circulatory-support/content/iabpWaveformReference'
import { mcsSectionLearningContract } from '@/features/mechanical-circulatory-support/content/sectionLearningContracts'
import {
  createInitialMcsState,
  measureIabpLandmarkPressures,
  type IabpLandmarkPressures,
} from '@/features/mechanical-circulatory-support/engine/model'
import { mcsReducer } from '@/features/mechanical-circulatory-support/engine/reducer'
import type {
  IabpDeviceState,
  McsAction,
  McsSimulationState,
} from '@/features/mechanical-circulatory-support/engine/types'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

/*
 * Time the balloon pump.
 *
 * The patient runs on the MCS module's own engine (`mcsReducer`), built the way the module's
 * Section 3 builds its mistimed beat: the default circulation, one timing offset moved, nothing
 * else. Everything the challenge judges is read from that state — the assist ratio, the two timing
 * offsets, the clock — plus a record of the learner's own presses, which the state does not keep.
 *
 * The module's monitor is not mounted while the learner works: its alarm bar names the timing
 * error ("Late deflation"), and its TIMING tile is a model index no console reports. The challenge
 * draws the ECG and arterial trace itself, from the same samples and the module's own strip
 * selector, and gives the five pressures the module's Section 3 readout gives.
 */

export type BalloonVariant = (typeof meta.variants)[number]

export type TimingError =
  | 'early-inflation'
  | 'late-inflation'
  | 'early-deflation'
  | 'late-deflation'
/** The four classic errors, in the order the module's timing table lists them. */
export const timingErrors: readonly TimingError[] = [
  'early-inflation',
  'late-inflation',
  'early-deflation',
  'late-deflation',
]
export const errorNames: Record<TimingError, string> = {
  'early-inflation': 'Early inflation',
  'late-inflation': 'Late inflation',
  'early-deflation': 'Early deflation',
  'late-deflation': 'Late deflation',
}

export type TimingEvent = 'inflation' | 'deflation'
export type Direction = 'earlier' | 'later'
export type Ratio = IabpDeviceState['assistRatio']

/** One press of Earlier or Later. */
export const STEP_MS = 20
/** The module's own control bounds for both offsets. */
export const LIMIT_MS = 180
/** Section 3's check: each event within 20 ms of its landmark (`isActionSatisfied`). */
export const WINDOW_MS = 20
/** Beats watched at the prescribed ratio before the timing counts as held. */
export const HOLD_BEATS = 5
/** The clock step the challenge's interval dispatches, as the module's own case clock does. */
export const TICK_SECONDS = 0.25

type Patient = {
  readonly error: Exclude<TimingError, 'early-deflation'>
  /** Relative LV contractility: each value is one the module's own cases use. */
  readonly contractility: number
  readonly inflationOffsetMs: number
  readonly deflationOffsetMs: number
  readonly brief: readonly string[]
}

const SAME_MONITOR =
  'On the monitor: ECG and the arterial trace on a fixed 40–120 mm Hg scale, with the five pressures the trace is read by. The balloon runs 1:1 on the ECG trigger.'

export const patients: Record<BalloonVariant, Patient> = {
  // IABP-01's patient and offset: the module's late-deflation case.
  'case-1': {
    error: 'late-deflation',
    contractility: 0.42,
    inflationOffsetMs: 0,
    deflationOffsetMs: 150,
    brief: [
      'An adult in cardiogenic shock from a failing left ventricle, in sinus rhythm, on an intra-aortic balloon pump. The timing was changed at the last check. The balloon is running and the console reports no fault.',
      SAME_MONITOR,
    ],
  },
  // Section 3's own changed example (`startingActions`: inflation −120 ms) on its default patient.
  'case-2': {
    error: 'early-inflation',
    contractility: 0.46,
    inflationOffsetMs: -120,
    deflationOffsetMs: 0,
    brief: [
      'An adult with a weak left ventricle, in sinus rhythm, on an intra-aortic balloon pump after the console was re-timed this morning. The balloon is running and the console reports no fault.',
      SAME_MONITOR,
    ],
  },
  // Section 3's late-inflation demonstration (+120 ms), on the capstone case's weaker ventricle.
  'case-3': {
    error: 'late-inflation',
    contractility: 0.38,
    inflationOffsetMs: 120,
    deflationOffsetMs: 0,
    brief: [
      'An adult with a poorly contracting left ventricle, in sinus rhythm, on an intra-aortic balloon pump overnight. The nurse asks whether the balloon is doing anything. It is running and the console reports no fault.',
      SAME_MONITOR,
    ],
  },
}

/* ------------------------------------------------------------------ *
 * The patient
 * ------------------------------------------------------------------ */

export function iabp(state: McsSimulationState): IabpDeviceState {
  if (state.device.kind !== 'iabp') throw new Error('The balloon challenge needs an IABP.')
  return state.device
}

export function tick(state: McsSimulationState, seconds: number) {
  let next = state
  for (let t = 0; t < seconds - 1e-9; t += TICK_SECONDS)
    next = mcsReducer(next, { type: 'TICK', seconds: TICK_SECONDS })
  return next
}

const reduceAll = (state: McsSimulationState, actions: readonly McsAction[]) =>
  actions.reduce<McsSimulationState>((current, action) => mcsReducer(current, action), state)

/**
 * The patient as the challenge opens: running 1:1 on the ECG, one event mistimed, and a few
 * seconds of beats already on the strip. Built with the module's own actions and with no case
 * loaded, as Section 3 builds its example, so the record of the build is cleared and nothing the
 * learner did is in the action log yet.
 */
export function balloonStart(variant: BalloonVariant): McsSimulationState {
  const patient = patients[variant]
  const built = reduceAll(createInitialMcsState('practice', 'iabp', null), [
    {
      type: 'SET_PATIENT_CONTROL',
      control: 'leftVentricularContractility',
      value: patient.contractility,
    },
    { type: 'SET_IABP_CONTROL', control: 'inflationOffsetMs', value: patient.inflationOffsetMs },
    { type: 'SET_IABP_CONTROL', control: 'deflationOffsetMs', value: patient.deflationOffsetMs },
    { type: 'CLEAR_ACTION_LOG' },
  ])
  return tick(built, 6)
}

export const cycleSeconds = (state: McsSimulationState) =>
  60 / Math.max(25, state.patient.heartRateBpm)

export const offsetOf = (state: McsSimulationState, event: TimingEvent) =>
  event === 'inflation' ? iabp(state).inflationOffsetMs : iabp(state).deflationOffsetMs

export function isAligned(state: McsSimulationState) {
  const device = iabp(state)
  return (
    device.running &&
    Math.abs(device.inflationOffsetMs) <= WINDOW_MS &&
    Math.abs(device.deflationOffsetMs) <= WINDOW_MS
  )
}

/**
 * The five pressures the trace is read by, as the module measures them, with the mean pressure
 * averaged over the last three seconds. The model's instantaneous mean swings a few mm Hg within
 * each assist cycle, which moved all five numbers together on every frame; the relationships
 * between them do not change, and the average holds the numbers still long enough to read.
 */
export function steadyLandmarks(state: McsSimulationState): IabpLandmarkPressures | null {
  const recent = state.trends.filter((sample) => sample.time >= state.timeSeconds - 3)
  const mapMmHg = recent.length
    ? recent.reduce((sum, sample) => sum + sample.mapMmHg, 0) / recent.length
    : state.metrics.mapMmHg
  return measureIabpLandmarkPressures(state.patient, state.device, { ...state.metrics, mapMmHg })
}

/** The same patient and settings at 1:2, run on for a few seconds: for the debrief's comparison. */
export function traceAt12(state: McsSimulationState) {
  return tick(mcsReducer(state, { type: 'SET_IABP_CONTROL', control: 'assistRatio', value: 2 }), 4)
}

/* ------------------------------------------------------------------ *
 * What the learner did
 * ------------------------------------------------------------------ */

export type Move =
  | { readonly kind: 'ratio'; readonly ratio: Ratio; readonly at: number }
  | {
      readonly kind: 'timing'
      readonly event: TimingEvent
      readonly direction: Direction
      readonly from: number
      readonly to: number
      readonly at: number
    }

export type BalloonRun = {
  /** The first error named, and the ratio on screen when it was named. */
  readonly firstCall: TimingError | null
  readonly calledAtRatio: Ratio | null
  /** Names that did not fit the trace. */
  readonly misses: number
  readonly named: boolean
  /** Every ratio change and timing press, in order. */
  readonly moves: readonly Move[]
  /** The clock at the last control change, for the hold. */
  readonly lastChangeAt: number
}

export const emptyRun: BalloonRun = {
  firstCall: null,
  calledAtRatio: null,
  misses: 0,
  named: false,
  moves: [],
  lastChangeAt: 0,
}

/** A timing press as an action and a record, or no action at the control's limit. */
export function pressTiming(
  state: McsSimulationState,
  run: BalloonRun,
  event: TimingEvent,
  direction: Direction,
): { readonly action: McsAction | null; readonly run: BalloonRun } {
  const from = offsetOf(state, event)
  const to = Math.max(
    -LIMIT_MS,
    Math.min(LIMIT_MS, from + (direction === 'later' ? STEP_MS : -STEP_MS)),
  )
  if (to === from) return { action: null, run }
  return {
    action: {
      type: 'SET_IABP_CONTROL',
      control: event === 'inflation' ? 'inflationOffsetMs' : 'deflationOffsetMs',
      value: to,
    },
    run: {
      ...run,
      moves: [...run.moves, { kind: 'timing', event, direction, from, to, at: state.timeSeconds }],
      lastChangeAt: state.timeSeconds,
    },
  }
}

export function chooseRatio(
  state: McsSimulationState,
  run: BalloonRun,
  ratio: Ratio,
): { readonly action: McsAction | null; readonly run: BalloonRun } {
  if (iabp(state).assistRatio === ratio) return { action: null, run }
  return {
    action: { type: 'SET_IABP_CONTROL', control: 'assistRatio', value: ratio },
    run: {
      ...run,
      moves: [...run.moves, { kind: 'ratio', ratio, at: state.timeSeconds }],
      lastChangeAt: state.timeSeconds,
    },
  }
}

/** Naming the error. Only a name that fits opens the timing controls. */
export function callError(
  variant: BalloonVariant,
  state: McsSimulationState,
  run: BalloonRun,
  call: TimingError,
): { readonly run: BalloonRun; readonly fits: boolean } {
  if (run.named) return { run, fits: true }
  const fits = call === patients[variant].error
  return {
    fits,
    run: {
      ...run,
      firstCall: run.firstCall ?? call,
      calledAtRatio: run.calledAtRatio ?? iabp(state).assistRatio,
      misses: fits ? run.misses : run.misses + 1,
      named: fits,
    },
  }
}

const timingMoves = (run: BalloonRun) =>
  run.moves.filter((move): move is Extract<Move, { kind: 'timing' }> => move.kind === 'timing')

/**
 * Presses that left the ventricle ejecting against the balloon, or made that worse: inflation
 * moved further before the notch, or deflation further into the next upstroke.
 */
export function loadAddingPresses(run: BalloonRun) {
  return timingMoves(run).filter((move) =>
    move.event === 'inflation'
      ? move.to < -WINDOW_MS && move.to < move.from
      : move.to > WINDOW_MS && move.to > move.from,
  )
}

/** Whole beats since the last control change. */
export const beatsHeld = (state: McsSimulationState, run: BalloonRun) =>
  Math.max(0, Math.floor((state.timeSeconds - run.lastChangeAt) / cycleSeconds(state) + 1e-6))

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

export function balloonTasks(state: McsSimulationState, run: BalloonRun): ChallengeTask[] {
  const compared = run.moves.some((move) => move.kind === 'ratio' && move.ratio === 2)
  const set = run.named && timingMoves(run).length > 0 && isAligned(state)
  const atPrescribed = iabp(state).assistRatio === 1
  const held = beatsHeld(state, run)
  return [
    {
      id: 'compare',
      label: 'Set 1:2, so an assisted beat sits beside an unassisted one',
      done: compared,
      detail: 'Use the assist ratio under the trace.',
    },
    {
      id: 'name',
      label: 'Name the timing error from the trace',
      done: run.named,
      detail: 'Read the assisted beat against the unassisted one, then choose under the trace.',
    },
    {
      id: 'set',
      label: 'Bring inflation to the dicrotic notch and deflation to just before the next upstroke',
      done: set,
      detail: `Each press moves the event ${STEP_MS} ms. Give the trace two or three beats after each press.`,
    },
    {
      id: 'hold',
      label: `Return to 1:1 and watch ${HOLD_BEATS} beats hold`,
      done: compared && set && atPrescribed && held >= HOLD_BEATS,
      detail: !set
        ? 'Set the timing first.'
        : atPrescribed
          ? `Held for ${Math.min(held, HOLD_BEATS)} of ${HOLD_BEATS} beats. The clock must be running.`
          : 'When the three relationships hold at 1:2, go back to the prescribed 1:1.',
    },
  ]
}

/* ------------------------------------------------------------------ *
 * The expert path
 * ------------------------------------------------------------------ */

export type ExpertStep =
  | { readonly kind: 'ratio'; readonly ratio: Ratio }
  | { readonly kind: 'call'; readonly error: TimingError }
  | { readonly kind: 'press'; readonly event: TimingEvent; readonly direction: Direction }
  | { readonly kind: 'watch'; readonly beats: number }

export function eventInError(variant: BalloonVariant): TimingEvent {
  return patients[variant].error.endsWith('inflation') ? 'inflation' : 'deflation'
}

/** Which way the mistimed event has to move. */
export function fixDirection(variant: BalloonVariant): Direction {
  const patient = patients[variant]
  const offset =
    eventInError(variant) === 'inflation' ? patient.inflationOffsetMs : patient.deflationOffsetMs
  return offset > 0 ? 'earlier' : 'later'
}

/** The moves an expert makes, in order, on the controls the challenge shows. */
export function expertSteps(variant: BalloonVariant): ExpertStep[] {
  const patient = patients[variant]
  const event = eventInError(variant)
  const offset = event === 'inflation' ? patient.inflationOffsetMs : patient.deflationOffsetMs
  const presses = Math.round(Math.abs(offset) / STEP_MS)
  return [
    { kind: 'ratio', ratio: 2 },
    { kind: 'watch', beats: 4 },
    { kind: 'call', error: patient.error },
    ...Array.from({ length: presses }, (): ExpertStep[] => [
      { kind: 'press', event, direction: fixDirection(variant) },
      { kind: 'watch', beats: 2 },
    ]).flat(),
    { kind: 'watch', beats: 4 },
    { kind: 'ratio', ratio: 1 },
    { kind: 'watch', beats: HOLD_BEATS + 1 },
  ]
}

/** One step of a run, through the same functions the challenge's controls call. */
export function applyStep(
  variant: BalloonVariant,
  current: { readonly state: McsSimulationState; readonly run: BalloonRun },
  step: ExpertStep,
) {
  const { state, run } = current
  if (step.kind === 'watch') return { state: tick(state, step.beats * cycleSeconds(state)), run }
  if (step.kind === 'call') return { state, run: callError(variant, state, run, step.error).run }
  const move =
    step.kind === 'ratio'
      ? chooseRatio(state, run, step.ratio)
      : pressTiming(state, run, step.event, step.direction)
  return { state: move.action ? mcsReducer(state, move.action) : state, run: move.run }
}

export function expertRun(variant: BalloonVariant) {
  return expertSteps(variant).reduce((current, step) => applyStep(variant, current, step), {
    state: balloonStart(variant),
    run: emptyRun,
  })
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

/*
 * The module's own words for each error: its "What each mistiming does" table
 * (`IabpTimingTriggeringPanel`), which is not exported, copied verbatim.
 */
export const errorTeaching: Record<TimingError, { where: string; does: string }> = {
  'early-inflation': {
    where: 'Before the notch, while ejection continues',
    does: 'The balloon inflates into an open aortic valve, so the ventricle ejects against it. Afterload rises and the augmented peak is lower.',
  },
  'late-inflation': {
    where: 'After the notch, into diastole',
    does: 'Part of diastole has already passed. The augmented peak is lower and coronary filling gains less.',
  },
  'early-deflation': {
    where: 'Well before the next upstroke',
    does: 'Augmentation ends too soon and aortic pressure recovers before the next beat, so much of the fall in end-diastolic pressure is lost.',
  },
  'late-deflation': {
    where: 'Into the next upstroke',
    does: 'The ventricle ejects against a still-inflated balloon. Assisted end-diastolic pressure is no longer below unassisted. This is the dangerous error: fix it first.',
  },
}

/** What this patient's trace showed at 1:2, in words. */
export const traceShowed: Record<Patient['error'], string> = {
  'late-deflation':
    'Augmentation begins at the notch. The pressure does not dip before the next upstroke: assisted end-diastolic pressure is not below unassisted, and the assisted systolic peak is not below unassisted systole.',
  'early-inflation':
    'The augmentation rises out of the systolic peak with no V between them: the balloon is inflating while the ventricle is still ejecting.',
  'late-inflation':
    'The pressure falls well past the end of systole before a late augmentation that stays below unassisted systole, while the end-diastolic dip is still there.',
}

/**
 * Early inflation hides from the numbers. With deflation untouched the end-diastolic and assisted
 * systolic relationships still look right, and the merged peak reads tall.
 */
export const earlyInflationShape =
  'Early inflation shows on the shape more than in the numbers. Deflation is unchanged, so the end-diastolic pressures still look right, and the augmentation runs into systole, so the peak you read is systole and balloon together.'

const contract = mcsSectionLearningContract('iabp-timing-triggering')
/** "Check timing at 1:2. Fix late deflation first, then move inflation to the dicrotic notch. …" */
export const timingOrder = contract.whatThisDoesNotEstablish
/** "Correct timing is a precondition, not an outcome. …" */
export const timingIsNotPerfusion = contract.organResponseExplanation
/** "With good timing, three things are true. …" */
export const goodTiming = MCS_IABP_LIVE_TRACE_LIMITS.doesNotShow

export function expectedFirstMove(variant: BalloonVariant) {
  const event = eventInError(variant)
  const direction = fixDirection(variant)
  if (event === 'deflation')
    return 'Deflation earlier, so the balloon is down before the next ejection. Inflation is already at the notch: leave it.'
  return direction === 'later'
    ? 'Inflation later, toward the dicrotic notch. Deflation is already right: leave it.'
    : 'Inflation earlier, toward the dicrotic notch. Deflation is already right: leave it.'
}

export function describeInflation(offset: number) {
  if (offset === 0) return 'at the notch'
  return `${Math.abs(offset)} ms ${offset < 0 ? 'before' : 'after'} the notch`
}

export function describeDeflation(offset: number) {
  if (offset === 0) return 'at its landmark, just before the next upstroke'
  return `${Math.abs(offset)} ms ${offset < 0 ? 'earlier' : 'later'} than its landmark`
}

export function balloonDebrief(
  variant: BalloonVariant,
  state: McsSimulationState,
  run: BalloonRun,
  revealed: boolean,
): DebriefRow[] {
  const patient = patients[variant]
  const device = iabp(state)
  const rows: DebriefRow[] = []

  rows.push({
    label: 'Compared at 1:2',
    yours:
      run.calledAtRatio === null
        ? 'You did not name the error.'
        : run.calledAtRatio === 2
          ? 'You set 1:2 and read an assisted beat beside an unassisted one before naming the error.'
          : `You named the error at 1:${run.calledAtRatio}${run.calledAtRatio === 1 ? ', with every beat assisted and nothing to compare it with' : ''}.`,
    expected: 'Set 1:2 first, so each assisted beat sits beside an unassisted one.',
    met: run.calledAtRatio === 2,
  })

  rows.push({
    label: 'The timing error',
    yours: !run.firstCall
      ? 'You did not name it.'
      : run.firstCall === patient.error
        ? `You called it ${errorNames[run.firstCall].toLowerCase()}.`
        : `You first called it ${errorNames[run.firstCall].toLowerCase()}. ${
            !run.named
              ? `${run.misses === 1 ? 'That name did not fit' : `None of your ${run.misses} names fitted`} the trace.`
              : run.misses === 1
                ? 'Your second name fitted.'
                : `${run.misses} names did not fit before one did.`
          }`,
    expected: `${errorNames[patient.error]}. ${traceShowed[patient.error]}`,
    met: run.firstCall === patient.error,
  })

  const first = timingMoves(run)[0]
  rows.push({
    label: 'Your first timing move',
    yours: first
      ? `${first.event === 'inflation' ? 'Inflation' : 'Deflation'}, ${STEP_MS} ms ${first.direction}.`
      : 'You did not move either event.',
    expected: expectedFirstMove(variant),
    met: Boolean(
      first && first.event === eventInError(variant) && first.direction === fixDirection(variant),
    ),
  })

  const loaded = loadAddingPresses(run)
  const loadedInflation = loaded.filter((move) => move.event === 'inflation').length
  const loadedDeflation = loaded.length - loadedInflation
  rows.push({
    label: 'Load on the ventricle',
    yours: loaded.length
      ? [
          loadedInflation
            ? `${loadedInflation} ${loadedInflation === 1 ? 'press' : 'presses'} moved inflation further before the notch`
            : '',
          loadedDeflation
            ? `${loadedDeflation} ${loadedDeflation === 1 ? 'press' : 'presses'} moved deflation further into the next upstroke`
            : '',
        ]
          .filter(Boolean)
          .join(', and ') + '. Each one had the ventricle ejecting against the balloon.'
      : 'No press moved inflation before the notch or deflation into the next upstroke.',
    expected:
      'Never move inflation before the notch or deflation into the next upstroke: either way the ventricle ejects against the balloon.',
    met: loaded.length === 0 && timingMoves(run).length > 0,
  })

  rows.push({
    label: 'Final timing',
    yours: `Inflation ${describeInflation(device.inflationOffsetMs)}; deflation ${describeDeflation(
      device.deflationOffsetMs,
    )}; running 1:${device.assistRatio}.`,
    expected: `Both events within ${WINDOW_MS} ms of their landmarks, held for ${HOLD_BEATS} beats back on 1:1.`,
    met: !revealed && isAligned(state) && device.assistRatio === 1,
  })

  return rows
}

/** The pressures, as the debrief prints them under its comparison. */
export function landmarkSentence(landmarks: IabpLandmarkPressures | null) {
  if (!landmarks || landmarks.unassistedSystolicMmHg === null) return null
  return `Augmentation ${landmarks.augmentedDiastolicMmHg} against unassisted systole ${landmarks.unassistedSystolicMmHg}; assisted end-diastolic ${landmarks.assistedEndDiastolicMmHg} against unassisted ${landmarks.unassistedEndDiastolicMmHg}; assisted systole ${landmarks.assistedSystolicMmHg} against unassisted ${landmarks.unassistedSystolicMmHg} mm Hg.`
}
