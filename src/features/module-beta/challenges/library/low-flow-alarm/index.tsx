'use client'

import { useEffect, useReducer, useRef, useState } from 'react'
import { CirculationMap } from '@/features/mechanical-circulatory-support/components/circulation-map/CirculationMap'
import { McsEchoLongAxisFigure } from '@/features/mechanical-circulatory-support/components/stage/McsEchoLongAxisFigure'
import type { McsEchoFigureStateId } from '@/features/mechanical-circulatory-support/content/impellaEchoPosition'
import type { McsMapSegmentId } from '@/features/mechanical-circulatory-support/content/supportSpine'
import type {
  ImpellaLeftPosition,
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
  PLACES,
  TREATMENTS,
  briefLines,
  causeOf,
  expertPath,
  expertRun,
  flowRange,
  levelOf,
  looked,
  lowFlowReducer,
  lowFlowRows,
  lowFlowStart,
  lowFlowTasks,
  lowFlowTeaching,
  placeLabels,
  placed,
  pressesOf,
  pumpAlarms,
  pumpFlow,
  rangeWords,
  treatmentLabels,
  treatmentReady,
  variantOf,
  wedgeIsOld,
  type Place,
  type Variant,
} from './logic'
import styles from './low-flow.module.css'

/* ------------------------------------------------------------------ *
 * The monitor: the engine's own waveform samples on fixed scales
 * ------------------------------------------------------------------ */

const STRIP_SECONDS = 5
const STRIP = { width: 480, height: 60 } as const

function Strip({
  state,
  read,
  label,
  value,
  unit,
  maximum,
  color,
}: {
  state: McsSimulationState
  read: 'arterialMmHg' | 'papMmHg' | 'cvpMmHg'
  label: string
  value: string
  unit: string
  maximum: number
  color: string
}) {
  const start = state.timeSeconds - STRIP_SECONDS
  const path = state.waveforms
    .filter((sample) => sample.time >= start)
    .map((sample, index) => {
      const x = ((sample.time - start) / STRIP_SECONDS) * STRIP.width
      const y = STRIP.height * (1 - Math.min(1, Math.max(0, sample[read] / maximum)))
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
    })
    .join(' ')
  return (
    <div className={styles.strip} data-strip={read}>
      <svg
        viewBox={`0 0 ${STRIP.width} ${STRIP.height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`${label} trace, last ${STRIP_SECONDS} seconds, on a 0 to ${maximum} mm Hg scale`}
      >
        {[0.25, 0.5, 0.75].map((part) => (
          <line
            key={part}
            x1={0}
            x2={STRIP.width}
            y1={STRIP.height * part}
            y2={STRIP.height * part}
            style={{ stroke: 'var(--line)' }}
          />
        ))}
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <p style={{ color }}>
        <strong>{value}</strong>
        <small>{unit}</small>
      </p>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Pump flow over the last minute, against the range for the level
 * ------------------------------------------------------------------ */

const TREND_SECONDS = 60
const TREND = { width: 480, height: 104, left: 30, bottom: 88, top: 6, maximum: 4 } as const

function FlowTrend({ state }: { state: McsSimulationState }) {
  const start = state.timeSeconds - TREND_SECONDS
  const x = (time: number) =>
    TREND.left + ((time - start) / TREND_SECONDS) * (TREND.width - TREND.left)
  const y = (flow: number) => TREND.bottom - (flow / TREND.maximum) * (TREND.bottom - TREND.top)
  const [low, high] = flowRange(levelOf(state))
  const path = state.trends
    .filter((sample) => sample.time >= start)
    .map(
      (sample, index) =>
        `${index === 0 ? 'M' : 'L'}${x(sample.time).toFixed(1)} ${y(sample.leftDeviceFlowLMin).toFixed(1)}`,
    )
    .join(' ')
  return (
    <svg
      viewBox={`0 0 ${TREND.width} ${TREND.height}`}
      className="h-auto w-full"
      role="img"
      aria-label={`Pump flow over the last minute, now ${pumpFlow(state).toFixed(1)} L/min. The shaded band is the range for P-${levelOf(state)}, ${rangeWords(levelOf(state))}.`}
      data-flow-trend
    >
      <rect
        x={TREND.left}
        y={y(high)}
        width={TREND.width - TREND.left}
        height={y(low) - y(high)}
        fill="#76d69b"
        opacity="0.2"
      />
      {[0, 1, 2, 3, 4].map((tick) => (
        <g key={tick}>
          <line
            x1={TREND.left}
            x2={TREND.width}
            y1={y(tick)}
            y2={y(tick)}
            style={{ stroke: 'var(--line)' }}
          />
          <text
            x={TREND.left - 6}
            y={y(tick) + 4}
            fontSize="12"
            textAnchor="end"
            style={{ fill: 'var(--muted)' }}
          >
            {tick}
          </text>
        </g>
      ))}
      <path d={path} fill="none" stroke="#f4c66e" strokeWidth="2.5" />
      <text x={TREND.left} y={TREND.height - 2} fontSize="12" style={{ fill: 'var(--muted)' }}>
        1 min ago
      </text>
      <text
        x={TREND.width}
        y={TREND.height - 2}
        fontSize="12"
        textAnchor="end"
        style={{ fill: 'var(--muted)' }}
      >
        now
      </text>
    </svg>
  )
}

/* ------------------------------------------------------------------ *
 * The module's long-axis drawing, held on this patient's position
 * ------------------------------------------------------------------ */

const echoStateOf: Record<ImpellaLeftPosition, McsEchoFigureStateId> = {
  correct: 'aligned',
  'too-deep': 'too-deep',
  'too-shallow': 'inlet-in-aorta',
}

/**
 * The drawing keeps its own position and takes no prop for it, so the patient's position is
 * chosen on its own buttons, which the stylesheet hides.
 */
function EchoView({ position }: { position: ImpellaLeftPosition }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLButtonElement>(`[data-echo-state-button="${echoStateOf[position]}"]`)
      ?.click()
  }, [position])
  return (
    <div ref={ref} data-echo-view>
      <McsEchoLongAxisFigure />
      <p className={sim.note}>Impella CP: the inlet belongs 3.5 cm below the annulus.</p>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * The challenge
 * ------------------------------------------------------------------ */

const segmentOf: Record<Place, McsMapSegmentId> = {
  veins: 'venous-return',
  'right-ventricle': 'right-ventricle',
  pump: 'aortic-valve',
  arteries: 'systemic-bed',
}

export default function LowFlowAlarm(props: ChallengeProps) {
  const variant = variantOf(props.variant)
  const [attempt, setAttempt] = useState(0)
  return (
    <LowFlowRunView
      key={`${variant}-${attempt}`}
      props={props}
      variant={variant}
      attempt={attempt}
      restart={() => setAttempt((n) => n + 1)}
    />
  )
}

function LowFlowRunView({
  props,
  variant,
  attempt,
  restart,
}: {
  props: ChallengeProps
  variant: Variant
  attempt: number
  restart: () => void
}) {
  const [live, dispatch] = useReducer(lowFlowReducer, variant, lowFlowStart)
  const [expert, setExpert] = useState<ReturnType<typeof expertRun> | null>(null)
  const [finishedState, setFinished] = useState(false)
  const [selected, setSelected] = useState<Place | null>(null)
  const [picture, setPicture] = useState<'map' | 'echo'>('map')
  const revealed = expert !== null
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)
  const tasks = lowFlowTasks(live)

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // The module's clock, a quarter second every quarter second, until the end.
  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(() => dispatch({ type: 'TICK', seconds: 0.25 }), 250)
    return () => window.clearInterval(timer)
  }, [finished])

  // Development only: read the run while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    ;(window as unknown as Record<string, unknown>).__lowFlowAlarm = {
      variant,
      cause: causeOf[variant],
      level: levelOf(live.sim),
      metrics: live.sim.metrics,
      run: live.run,
      tasks: lowFlowTasks(live),
    }
  }, [live, variant])

  // The expert path leaves its own finished patient on the screen.
  const shown = expert ?? live
  const { sim: patient, run } = shown
  const metrics = patient.metrics
  const level = levelOf(patient)
  const alarms = pumpAlarms(patient, run.echo !== null)
  const located = placed(shown)
  const asking = !finished && looked(shown) && !located

  function place() {
    if (!selected) return
    dispatch({ type: 'PLACE', place: selected })
    setSelected(null)
  }

  const rows = finishedState && !revealed ? lowFlowRows(live) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {briefLines.map((line) => (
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
                {expertPath(variant).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them. Pump flow is ${pumpFlow(patient).toFixed(1)} L/min at P-${level}, with a MAP of ${metrics.mapMmHg} mm Hg.`
            )
          }
          rows={rows}
        >
          {lowFlowTeaching(variant).map((paragraph) => (
            <p key={paragraph.lead}>
              <strong>{paragraph.lead} </strong>
              {paragraph.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={run.note}
          onReveal={() => setExpert(expertRun(variant))}
        />
      )}
    </>
  )

  const visual = (
    <div
      className={`${sim.dark} ${styles.root}`}
      data-low-flow-alarm={variant}
      data-finished={finished ? 'true' : 'false'}
    >
      <div className={styles.columns}>
        <div className={styles.column}>
          <section className={styles.pump} aria-label="Impella CP" data-pump>
            <div className={styles.pumpHead}>
              <p className={styles.flow}>
                Impella CP flow <strong data-pump-flow>{pumpFlow(patient).toFixed(1)}</strong> L/min{' '}
                <small>
                  range at P-{level}: {rangeWords(level)}
                </small>
              </p>
              <div className={sim.row} role="group" aria-label="Performance level">
                <button
                  type="button"
                  className={sim.button}
                  aria-label="Turn the level down"
                  disabled={finished || level <= 1}
                  onClick={() => dispatch({ type: 'LEVEL', change: -1 })}
                >
                  −
                </button>
                <strong className={styles.level} data-pump-level>
                  P-{level}
                </strong>
                <button
                  type="button"
                  className={sim.button}
                  aria-label="Turn the level up"
                  disabled={finished || level >= 9}
                  onClick={() => dispatch({ type: 'LEVEL', change: 1 })}
                >
                  +
                </button>
              </div>
              <div
                className={styles.alarms}
                role="status"
                aria-label="Pump alarms"
                data-pump-alarms
              >
                {alarms.length ? (
                  alarms.map((alarm) => (
                    <span key={alarm} data-alarm={alarm}>
                      {alarm}
                    </span>
                  ))
                ) : (
                  <span data-alarm="none">No pump alarm</span>
                )}
              </div>
            </div>
            <FlowTrend state={patient} />
          </section>
          <section className="grid gap-1.5" aria-label="Pressures" data-monitor>
            <Strip
              state={patient}
              read="arterialMmHg"
              label="Arterial pressure"
              value={`${metrics.mapMmHg}`}
              unit="MAP, mm Hg"
              maximum={160}
              color="#ff7185"
            />
            <Strip
              state={patient}
              read="papMmHg"
              label="Pulmonary artery pressure"
              value={`${metrics.papSystolicMmHg}/${metrics.papDiastolicMmHg}`}
              unit="PA, mm Hg"
              maximum={60}
              color="#f5c867"
            />
            <Strip
              state={patient}
              read="cvpMmHg"
              label="Right atrial pressure"
              value={`${metrics.rapMmHg}`}
              unit="RAP, mm Hg"
              maximum={30}
              color="#69c9ff"
            />
            <div className={styles.readings}>
              <span>
                PAPi <strong>{metrics.papi.toFixed(1)}</strong>
              </span>
              <span data-wedge>
                Wedge <strong>{run.wedge ? `${run.wedge.value} mm Hg` : '—'}</strong>
                {wedgeIsOld(shown) && ', before the last change'}
              </span>
              <button
                type="button"
                className={sim.button}
                disabled={finished}
                onClick={() => dispatch({ type: 'WEDGE' })}
              >
                {run.wedge ? 'Wedge again' : 'Wedge the catheter'}
              </button>
              <button
                type="button"
                className={sim.button}
                disabled={finished || run.echo !== null}
                onClick={() => {
                  dispatch({ type: 'ECHO' })
                  setPicture('echo')
                }}
              >
                {run.echo ? 'Echo in view' : 'Echo the pump'}
              </button>
            </div>
          </section>
          <fieldset className={sim.group} disabled={finished} data-treatments>
            <legend>Treat</legend>
            <div className={sim.row}>
              {TREATMENTS.map((treatment) => {
                const presses = pressesOf(shown, treatment)
                return (
                  <button
                    key={treatment}
                    type="button"
                    className={sim.button}
                    disabled={!treatmentReady(shown, treatment)}
                    onClick={() => {
                      dispatch({ type: 'TREAT', treatment })
                      if (treatment === 'reposition') setPicture('echo')
                    }}
                    data-treat={treatment}
                  >
                    {treatmentLabels[treatment]}
                    {presses ? ` (${presses})` : ''}
                  </button>
                )
              })}
            </div>
            <p className={sim.note}>
              Each press is one step up in treatment, not a dose. Repositioning needs the echo.
            </p>
          </fieldset>
        </div>
        <div className={styles.column}>
          <div className={sim.row} role="group" aria-label="Picture">
            <button
              type="button"
              className={`${sim.button} ${picture === 'map' ? styles.pressed : ''}`}
              aria-pressed={picture === 'map'}
              onClick={() => setPicture('map')}
            >
              Circulation map
            </button>
            <button
              type="button"
              className={`${sim.button} ${picture === 'echo' ? styles.pressed : ''}`}
              aria-pressed={picture === 'echo'}
              disabled={run.echo === null}
              onClick={() => setPicture('echo')}
            >
              Echo
            </button>
          </div>
          {picture === 'echo' && run.echo ? (
            <EchoView position={run.echo} />
          ) : (
            <div className="grid gap-2" data-map-view>
              <CirculationMap
                state={patient}
                emphasis={
                  located
                    ? {
                        segmentIds: [segmentOf[causeOf[variant]]],
                        caption: `${placeLabels[causeOf[variant]]}.`,
                        tone: 'implicated',
                      }
                    : null
                }
                answer={
                  asking
                    ? {
                        prompt: 'What is holding the pump flow down?',
                        options: PLACES.map((choice) => ({
                          id: choice,
                          label: placeLabels[choice],
                          segmentIds: [segmentOf[choice]],
                        })),
                        selectedOptionId: selected,
                        committedOptionId: null,
                        correctOptionId: '',
                        name: 'low-flow-place',
                        onSelect: (choice) => setSelected(choice as Place),
                      }
                    : null
                }
              />
              {asking ? (
                <button
                  type="button"
                  className={sim.button}
                  disabled={!selected}
                  onClick={place}
                  data-place-commit
                >
                  Place it here
                </button>
              ) : null}
              {!finished && !looked(shown) ? (
                <p className={sim.note}>
                  The pins appear once the wedge pressure and the echo are in.
                </p>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
