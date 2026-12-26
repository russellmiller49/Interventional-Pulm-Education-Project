'use client'

import { useEffect, useMemo, useReducer, useState, type CSSProperties } from 'react'
import { ChevronsLeft, ChevronsRight, Pause, Play, StepForward } from 'lucide-react'
import { McsIabpWaveformReference } from '@/features/mechanical-circulatory-support/components/stage/McsIabpWaveformReference'
import { ecgDisplayPoints } from '@/features/mechanical-circulatory-support/components/monitorDisplay'
import {
  iabpStripView,
  iabpTimingView,
  tracePath,
} from '@/features/mechanical-circulatory-support/components/teaching/selectors'
import { MCS_IABP_PRESSURE_SCALE } from '@/features/mechanical-circulatory-support/content/iabpWaveformReference'
import {
  deriveIabpCycleState,
  type IabpLandmarkPressures,
} from '@/features/mechanical-circulatory-support/engine/model'
import { mcsReducer } from '@/features/mechanical-circulatory-support/engine/reducer'
import type {
  McsAction,
  McsSimulationState,
} from '@/features/mechanical-circulatory-support/engine/types'
import {
  Brief,
  ChallengeLayout,
  Debrief,
  TaskList,
  formatDuration,
  useElapsed,
} from '../../kit/ChallengeShell'
import sim from '../../kit/sim.module.css'
import type { ChallengeProps } from '../../kit/types'
import {
  STEP_MS,
  balloonDebrief,
  balloonStart,
  balloonTasks,
  callError,
  chooseRatio,
  cycleSeconds,
  earlyInflationShape,
  emptyRun,
  errorNames,
  errorTeaching,
  eventInError,
  expertRun,
  fixDirection,
  goodTiming,
  iabp,
  landmarkSentence,
  patients,
  pressTiming,
  steadyLandmarks,
  timingErrors,
  timingIsNotPerfusion,
  timingOrder,
  traceAt12,
  traceShowed,
  type BalloonRun,
  type BalloonVariant,
  type Direction,
  type Ratio,
  type TimingError,
  type TimingEvent,
} from './logic'

/* ------------------------------------------------------------------ *
 * The strip: ECG over the arterial trace, on the module's fixed scale
 * ------------------------------------------------------------------ */

const W = 960
const LEFT = 42
const PLOT = W - LEFT - 8
const ECG_TOP = 4
const ECG_H = 40
const ART_TOP = 54
const PRESSURES = [40, 60, 80, 100, 120] as const

const markLetter = { notch: 'N', inflation: 'I', deflation: 'D', upstroke: 'U' } as const

function BalloonStrip({
  state,
  annotated = false,
}: {
  state: McsSimulationState
  /** The debrief's view: the balloon's inflated time shaded and its landmarks lettered. */
  annotated?: boolean
}) {
  const device = iabp(state)
  const timing = iabpTimingView(state)
  const beats = Math.max(4, device.assistRatio * 2)
  const strip = timing && iabpStripView(state, timing, beats, MCS_IABP_PRESSURE_SCALE)
  if (!strip) return <p className={sim.note}>Collecting the first beats…</p>

  const artH = annotated ? 110 : 160
  const bandTop = ART_TOP + artH + 6
  const height = annotated ? bandTop + 40 : ART_TOP + artH + 8
  const end = state.waveforms[state.waveforms.length - 1].time
  const start = end - strip.windowSeconds
  const samples = state.waveforms.filter((sample) => sample.time >= start)
  const xAt = (time: number) => LEFT + ((time - start) / strip.windowSeconds) * PLOT
  const yAt = (mmHg: number) =>
    ART_TOP +
    (1 -
      (mmHg - MCS_IABP_PRESSURE_SCALE.minMmHg) /
        (MCS_IABP_PRESSURE_SCALE.maxMmHg - MCS_IABP_PRESSURE_SCALE.minMmHg)) *
      artH
  const ecg = ecgDisplayPoints(samples, state.patient.heartRateBpm)
    .map(
      (point, index) =>
        `${index === 0 ? 'M' : 'L'}${xAt(point.time).toFixed(1)} ${(
          ECG_TOP +
          (1 - (point.value + 0.3) / 1.6) * ECG_H
        ).toFixed(1)}`,
    )
    .join(' ')

  // The balloon's inflated time, merged into runs, from the same cycle helper the trace uses.
  const bands: { from: number; to: number }[] = []
  if (annotated) {
    let open: number | null = null
    samples.forEach((sample, index) => {
      const inflated = deriveIabpCycleState(
        sample.time,
        state.patient.heartRateBpm,
        device,
      ).inflated
      if (inflated && open === null) open = sample.time
      const last = index === samples.length - 1
      if (open !== null && (!inflated || last)) {
        bands.push({ from: open, to: sample.time })
        open = null
      }
    })
  }

  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      className="h-auto w-full"
      role="img"
      aria-label={
        `ECG above the arterial pressure trace, last ${beats} beats at 1:${device.assistRatio}, on a fixed ${MCS_IABP_PRESSURE_SCALE.minMmHg} to ${MCS_IABP_PRESSURE_SCALE.maxMmHg} mm Hg scale.` +
        (annotated
          ? ' The balloon’s inflated time is shaded under the trace, with the dicrotic notch (N), inflation (I), deflation (D) and the next upstroke (U) marked.'
          : '')
      }
      data-balloon-strip={annotated ? 'annotated' : 'live'}
    >
      <text x={LEFT - 6} y={ECG_TOP + 12} fontSize="11" textAnchor="end" fill="#66df9a">
        ECG
      </text>
      <path d={ecg} fill="none" stroke="#66df9a" strokeWidth="1.4" />
      {PRESSURES.map((mmHg) => (
        <g key={mmHg}>
          <line
            x1={LEFT}
            x2={W - 8}
            y1={yAt(mmHg)}
            y2={yAt(mmHg)}
            style={{ stroke: 'var(--line)' }}
            strokeDasharray={mmHg % 40 === 0 ? undefined : '3 5'}
          />
          <text
            x={LEFT - 6}
            y={yAt(mmHg) + 4}
            fontSize="11"
            textAnchor="end"
            style={{ fill: 'var(--stage-muted)' }}
          >
            {mmHg}
          </text>
        </g>
      ))}
      <text x={LEFT + 4} y={ART_TOP - 2} fontSize="11" fill="#ff7185">
        ART mm Hg
      </text>
      <g transform={`translate(${LEFT} ${ART_TOP})`}>
        <path
          d={tracePath(strip.arterial, PLOT, artH)}
          fill="none"
          stroke="#ff7185"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      </g>
      {annotated ? (
        <>
          {bands.map((band) => (
            <rect
              key={band.from}
              x={xAt(band.from)}
              y={bandTop}
              width={Math.max(1, xAt(band.to) - xAt(band.from))}
              height={9}
              fill="#54cbbb"
            />
          ))}
          {strip.landmarks.map((landmark) => {
            const x = LEFT + landmark.x * PLOT
            const balloonMark = landmark.id === 'inflation' || landmark.id === 'deflation'
            return (
              <g key={`${landmark.id}-${landmark.beatIndex}`}>
                <line
                  x1={x}
                  x2={x}
                  y1={ECG_TOP}
                  y2={bandTop + 12}
                  stroke={balloonMark ? '#54cbbb' : 'currentColor'}
                  strokeDasharray={
                    landmark.id === 'notch' ? '2 3' : landmark.id === 'upstroke' ? '6 3' : undefined
                  }
                  opacity="0.7"
                />
                <text
                  x={Math.min(W - 12, x + 2)}
                  y={balloonMark ? bandTop + 34 : bandTop + 22}
                  fontSize="12"
                  fontWeight="700"
                  fill={balloonMark ? '#54cbbb' : 'currentColor'}
                >
                  {markLetter[landmark.id]}
                </text>
              </g>
            )
          })}
        </>
      ) : null}
    </svg>
  )
}

/* ------------------------------------------------------------------ *
 * The five pressures, as the module's Section 3 readout lists them
 * ------------------------------------------------------------------ */

const tile: CSSProperties = {
  margin: 0,
  padding: '0.35rem 0.6rem',
  border: '1px solid var(--line)',
  borderRadius: '0.6rem',
  background: 'var(--panel)',
}

function Readout({ landmarks }: { landmarks: IabpLandmarkPressures | null }) {
  if (!landmarks) return null
  const items: [string, number | null][] = [
    ['Unassisted systole', landmarks.unassistedSystolicMmHg],
    ['Diastolic augmentation', landmarks.augmentedDiastolicMmHg],
    ['Assisted systole', landmarks.assistedSystolicMmHg],
    ['Unassisted end-diastolic', landmarks.unassistedEndDiastolicMmHg],
    ['Assisted end-diastolic', landmarks.assistedEndDiastolicMmHg],
  ]
  return (
    <div className="grid gap-1.5" data-balloon-readout>
      <dl
        className="grid gap-1.5"
        style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(8.5rem, 1fr))', margin: 0 }}
      >
        {items.map(([label, value]) => (
          <div key={label} style={tile}>
            <dt style={{ color: 'var(--stage-muted)', fontSize: '0.75rem' }}>{label}</dt>
            <dd style={{ margin: 0, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
              {value === null ? '—' : value}{' '}
              <small style={{ color: 'var(--stage-muted)', fontWeight: 400 }}>mm Hg</small>
            </dd>
          </div>
        ))}
      </dl>
      {landmarks.unassistedSystolicMmHg === null ? (
        <p className={sim.note}>
          At 1:1 every beat is assisted. Set the ratio to 1:2 to compare an assisted beat with an
          unassisted one.
        </p>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * The challenge
 * ------------------------------------------------------------------ */

type Act = McsAction | { type: 'LOAD'; state: McsSimulationState }
const reducer = (state: McsSimulationState, action: Act) =>
  action.type === 'LOAD' ? action.state : mcsReducer(state, action)

const pressed: CSSProperties = {
  borderColor: 'var(--cyan-bright)',
  background: 'rgba(113, 225, 229, 0.16)',
}

const eventNames: Record<TimingEvent, string> = { inflation: 'Inflation', deflation: 'Deflation' }

const ratioNotes: Record<Ratio, string> = {
  1: '1:1. Every beat is assisted, so there is no unassisted beat to compare with.',
  2: '1:2. Every other beat is assisted: read each assisted beat against the unassisted one beside it.',
  3: '1:3. One beat in three is assisted.',
}

const wrongCall =
  'That does not fit this trace. Compare the assisted beat with the unassisted one: where the augmentation begins, how tall it stands, and how low the pressure falls before the next upstroke.'

/** What the expert watches for while moving the event in error. */
const stopWhen: Record<TimingEvent, string> = {
  inflation:
    'the augmentation rises in a sharp V straight off the end of systole and stands above unassisted systole',
  deflation:
    'the pressure dips just before the next upstroke, the assisted end-diastolic pressure is at its lowest and below the unassisted one, and the next systole peaks below unassisted systole',
}

export default function TimeTheBalloon(props: ChallengeProps) {
  const variant = props.variant as BalloonVariant
  const patient = patients[variant]
  const [state, dispatch] = useReducer(reducer, variant, balloonStart)
  const [run, setRun] = useState<BalloonRun>(emptyRun)
  const [note, setNote] = useState<string | null>(null)
  const [lastCall, setLastCall] = useState<TimingError | null>(null)
  const [running, setRunning] = useState(true)
  const [revealed, setRevealed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  const tasks = useMemo(() => balloonTasks(state, run), [state, run])
  // Once every task is done the clock stops and the controls go, so nothing can undo a task.
  const finished = revealed || tasks.every((task) => task.done)
  const elapsed = useElapsed(!finished, attempt)

  // The module's own case clock: a quarter second every quarter second, or half-second steps for
  // reduced motion. It stops for good when the challenge is finished.
  useEffect(() => {
    if (!running || finished) return
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    const intervalMs = reducedMotion ? 500 : 250
    const timer = window.setInterval(
      () => dispatch({ type: 'TICK', seconds: intervalMs / 1000 }),
      intervalMs,
    )
    return () => window.clearInterval(timer)
  }, [running, finished])

  // Development only: read the settings while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    const device = iabp(state)
    ;(window as unknown as Record<string, unknown>).__timeTheBalloon = {
      variant,
      error: patient.error,
      inflationOffsetMs: device.inflationOffsetMs,
      deflationOffsetMs: device.deflationOffsetMs,
      assistRatio: device.assistRatio,
      run,
      tasks,
    }
  }, [state, run, tasks, variant, patient.error])

  const device = iabp(state)
  const landmarks = useMemo(() => steadyLandmarks(state), [state])

  function restart() {
    dispatch({ type: 'LOAD', state: balloonStart(variant) })
    setRun(emptyRun)
    setNote(null)
    setLastCall(null)
    setRunning(true)
    setRevealed(false)
    setAttempt((n) => n + 1)
  }

  function setRatio(ratio: Ratio) {
    const move = chooseRatio(state, run, ratio)
    if (!move.action) return
    setRun(move.run)
    dispatch(move.action)
    setNote(ratioNotes[ratio])
  }

  function press(event: TimingEvent, direction: Direction) {
    const move = pressTiming(state, run, event, direction)
    if (!move.action) {
      setNote(`${eventNames[event]} is at its ${direction === 'later' ? 'latest' : 'earliest'}.`)
      return
    }
    setRun(move.run)
    dispatch(move.action)
    setNote(
      `${eventNames[event]} ${STEP_MS} ms ${direction}. Give it two or three beats, then read the trace again.`,
    )
  }

  function name(call: TimingError) {
    const result = callError(variant, state, run, call)
    setLastCall(call)
    setRun(result.run)
    setNote(
      result.fits
        ? `${errorNames[call]}: that fits the trace. The inflation and deflation controls are now under the trace.`
        : wrongCall,
    )
  }

  function stepOneCycle() {
    setRunning(false)
    dispatch({ type: 'TICK', seconds: cycleSeconds(state) })
  }

  // The debrief's two pictures, each at 1:2: the timing as it was handed over, and as it was left.
  const given = useMemo(
    () => (finished ? traceAt12(balloonStart(variant)) : null),
    [finished, variant],
  )
  const final = useMemo(
    () => (finished ? traceAt12(revealed ? expertRun(variant).state : state) : null),
    [finished, revealed, variant, state],
  )
  const rows = finished ? balloonDebrief(variant, state, run, revealed) : []
  const met = rows.filter((row) => row.met).length
  const finalLandmarks = final ? steadyLandmarks(final) : null
  const event = eventInError(variant)
  const other: TimingEvent = event === 'inflation' ? 'deflation' : 'inflation'
  const teaching = errorTeaching[patient.error]

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {finished ? (
        <Debrief
          props={props}
          restart={restart}
          heading={revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
          summary={
            revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                <li>Set 1:2, so each assisted beat sits beside an unassisted one.</li>
                <li>
                  Read the assisted beat. {traceShowed[patient.error]} Name it:{' '}
                  {errorNames[patient.error].toLowerCase()}.
                </li>
                <li>
                  Move {event} {fixDirection(variant)}, {STEP_MS} ms at a time, watching two or
                  three beats after each press, until {stopWhen[event]}. Leave {other} where it is.
                </li>
                <li>
                  Confirm the three relationships on the five pressures, then return to the
                  prescribed 1:1 and watch five beats.
                </li>
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : rows}
        >
          <p>
            <strong>
              {errorNames[patient.error]}: {teaching.where.toLowerCase()}.{' '}
            </strong>
            {teaching.does}
            {patient.error === 'early-inflation' ? ` ${earlyInflationShape}` : null}
          </p>
          <p>
            <strong>Good timing at 1:2. </strong>
            {goodTiming}
            {landmarkSentence(finalLandmarks)
              ? ` ${revealed ? 'Set this way' : 'At your final timing'}: ${landmarkSentence(finalLandmarks)}`
              : null}
          </p>
          <p>
            <strong>Then look past the balloon. </strong>
            {timingOrder} {timingIsNotPerfusion}
          </p>
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
    </>
  )

  const visual = finished ? (
    <div className={sim.dark} data-balloon-challenge="debrief">
      {given ? (
        <section className="grid gap-1.5">
          <h3 className="m-0 text-base font-bold">The timing you were given, at 1:2</h3>
          <BalloonStrip state={given} annotated />
          <Readout landmarks={steadyLandmarks(given)} />
        </section>
      ) : null}
      {final ? (
        <section className="grid gap-1.5">
          <h3 className="m-0 text-base font-bold">
            {revealed ? 'Set by the expert path, at 1:2' : 'Your final timing, at 1:2'}
          </h3>
          <BalloonStrip state={final} annotated />
          <Readout landmarks={finalLandmarks} />
        </section>
      ) : null}
      <p className={sim.note}>
        U: systolic upstroke / next ejection. N: dicrotic-notch reference for aortic-valve closure.
        I: inflation starts. D: deflation completes. The filled band means balloon inflated. With
        late deflation the band can extend into the next beat, including a beat not selected for
        assistance by the 1:2 schedule.
      </p>
      <details>
        <summary className="cursor-pointer font-semibold">The five landmarks, drawn</summary>
        <div className="mt-2 max-w-xl">
          <McsIabpWaveformReference detailOpen={false} />
        </div>
      </details>
    </div>
  ) : (
    <div className={sim.dark} data-balloon-challenge="live">
      <div className={sim.row} style={{ justifyContent: 'space-between' }}>
        <p className="m-0">
          <strong>IABP</strong> · ECG trigger · 1:{device.assistRatio}{' '}
          <span style={{ color: 'var(--stage-muted)' }}>
            · HR {state.patient.heartRateBpm} · {state.timeSeconds.toFixed(1)} s
          </span>
        </p>
        <div className={sim.row}>
          <button
            type="button"
            className={sim.button}
            aria-pressed={running}
            onClick={() => setRunning((current) => !current)}
          >
            <span className="inline-flex items-center gap-1.5">
              {running ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              {running ? 'Pause' : 'Run'}
            </span>
          </button>
          <button type="button" className={sim.button} onClick={stepOneCycle}>
            <span className="inline-flex items-center gap-1.5">
              <StepForward size={16} aria-hidden />
              One cardiac cycle
            </span>
          </button>
        </div>
      </div>
      <BalloonStrip state={state} />
      <Readout landmarks={landmarks} />
      <div className={sim.controls}>
        <fieldset className={sim.group}>
          <legend>Assist ratio</legend>
          <div className={sim.row}>
            {([1, 2, 3] as const).map((ratio) => (
              <button
                key={ratio}
                type="button"
                className={sim.button}
                aria-pressed={device.assistRatio === ratio}
                style={device.assistRatio === ratio ? pressed : undefined}
                onClick={() => setRatio(ratio)}
              >
                1:{ratio}
              </button>
            ))}
          </div>
          <p className={sim.note}>
            {device.assistRatio === 1
              ? 'Every beat is assisted.'
              : `One beat in ${device.assistRatio} is assisted.`}
          </p>
        </fieldset>
        {run.named ? null : (
          <fieldset className={sim.group} data-balloon-call>
            <legend>What is the timing error?</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {timingErrors.map((error) => (
                <button
                  key={error}
                  type="button"
                  className={sim.button}
                  aria-pressed={lastCall === error}
                  style={lastCall === error ? pressed : undefined}
                  onClick={() => name(error)}
                >
                  {errorNames[error]}
                </button>
              ))}
            </div>
          </fieldset>
        )}
        {run.named
          ? (['inflation', 'deflation'] as const).map((timingEvent) => (
              <fieldset key={timingEvent} className={sim.group} data-balloon-control={timingEvent}>
                <legend>{eventNames[timingEvent]}</legend>
                <div className={sim.row}>
                  <button
                    type="button"
                    className={sim.button}
                    onClick={() => press(timingEvent, 'earlier')}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <ChevronsLeft size={16} aria-hidden />
                      Earlier
                    </span>
                  </button>
                  <button
                    type="button"
                    className={sim.button}
                    onClick={() => press(timingEvent, 'later')}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      Later
                      <ChevronsRight size={16} aria-hidden />
                    </span>
                  </button>
                </div>
                <p className={sim.note}>
                  {timingEvent === 'inflation'
                    ? 'Inflation belongs at the dicrotic notch.'
                    : 'Deflation belongs immediately before the next upstroke.'}{' '}
                  Each press moves it {STEP_MS} ms.
                </p>
              </fieldset>
            ))
          : null}
      </div>
      {!running ? (
        <p className={sim.note} role="status">
          Paused: the trace holds still. Run, or step one cardiac cycle at a time.
        </p>
      ) : null}
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} />
}
