'use client'

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { CardiohelpConsole } from '@/features/cardiohelp-ecmo/components/CardiohelpConsole'
import {
  ARTERIAL_TRACE_GRID,
  ARTERIAL_TRACE_LABEL,
  ARTERIAL_TRACE_VIEW,
  arterialTracePath,
  arterialTraceY,
} from '@/features/cardiohelp-ecmo/components/monitor/arterialTrace'
import { VaAorticStreamsDiagram } from '@/features/cardiohelp-ecmo/components/teaching/VaAorticStreamsDiagram'
import type { EcmoSimulationState, SimulationAction } from '@/features/cardiohelp-ecmo/engine'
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
import styles from './lines.module.css'
import {
  MIXINGS,
  PLANS,
  SITES,
  SWEEP_LOWEST,
  SWEEP_STEP,
  briefLines,
  expertPath,
  expertRun,
  linesReducer,
  linesRows,
  linesStart,
  linesTasks,
  linesTeaching,
  mixingLabels,
  mixingOf,
  placed,
  planLabels,
  planned,
  sampledAll,
  siteLabels,
  variantOf,
  type Mixing,
  type Sample,
  type Variant,
} from './logic'

/* ------------------------------------------------------------------ *
 * The right radial line: the module's own trace arithmetic
 * ------------------------------------------------------------------ */

function RadialTrace({ patient }: { patient: EcmoSimulationState['patient'] }) {
  const { width, height } = ARTERIAL_TRACE_VIEW
  const map = Math.round(patient.meanArterialPressure)
  const pulse = Math.round(patient.pulsePressure)
  return (
    <section className={styles.panel} aria-label="Bedside monitor" data-monitor>
      <p className={styles.readings}>
        <span>
          HR <strong>{Math.round(patient.heartRate)}</strong>
        </span>
        <span>
          MAP <strong>{map} mmHg</strong>
        </span>
        <span>
          Pulse pressure <strong data-pulse-pressure>{pulse} mmHg</strong>
        </span>
        <span>
          Finger SpO₂ <strong>no trace</strong>
        </span>
      </p>
      <svg
        className={styles.trace}
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={`Right radial arterial line, schematic. Mean ${map} mmHg, pulse pressure ${pulse} mmHg.`}
      >
        {ARTERIAL_TRACE_GRID.map((pressure) => (
          <line
            key={pressure}
            x1={0}
            x2={width}
            y1={arterialTraceY(pressure)}
            y2={arterialTraceY(pressure)}
            style={{ stroke: 'var(--line)' }}
          />
        ))}
        <path
          d={arterialTracePath(patient)}
          fill="none"
          stroke="#ff7185"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <p className={sim.note}>
        {ARTERIAL_TRACE_LABEL}, right radial. Lines at {ARTERIAL_TRACE_GRID.join(', ')} mmHg. Read
        its level and height, not the shape of each beat.
      </p>
    </section>
  )
}

function SampleTable({ samples }: { samples: readonly Sample[] }) {
  if (!samples.length) return <p className={sim.note}>No blood drawn yet.</p>
  return (
    <div className={styles.scroll} tabIndex={0} role="region" aria-label="Samples, newest first">
      <table className={styles.table} data-samples>
        <thead>
          <tr>
            <th scope="col">Drawn</th>
            <th scope="col">Site</th>
            <th scope="col">SaO₂</th>
            <th scope="col">PaCO₂</th>
            <th scope="col">pH</th>
          </tr>
        </thead>
        <tbody>
          {samples
            .map((sample, index) => (
              <tr key={index} data-sample={sample.site}>
                <td>{formatDuration(sample.atSeconds)}</td>
                <td>{siteLabels[sample.site]}</td>
                <td>{sample.sao2}%</td>
                <td>{sample.paco2 ?? '—'}</td>
                <td>{sample.ph?.toFixed(2) ?? '—'}</td>
              </tr>
            ))
            .reverse()}
        </tbody>
      </table>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * The challenge
 * ------------------------------------------------------------------ */

export default function TwoArterialLines(props: ChallengeProps) {
  const variant = variantOf(props.variant)
  const [attempt, setAttempt] = useState(0)
  return (
    <LinesRunView
      key={`${variant}-${attempt}`}
      props={props}
      variant={variant}
      attempt={attempt}
      restart={() => setAttempt((n) => n + 1)}
    />
  )
}

function LinesRunView({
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
  const [live, dispatch] = useReducer(linesReducer, variant, linesStart)
  const [expert, setExpert] = useState<ReturnType<typeof expertRun> | null>(null)
  const [finishedState, setFinished] = useState(false)
  const [selected, setSelected] = useState<Mixing | null>(null)
  const revealed = expert !== null
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)
  const tasks = linesTasks(live)

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // The console and the patient run on the module's clock, one second a second, until the end.
  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(
      () => dispatch({ type: 'SIM', action: { type: 'TICK' } }),
      1000,
    )
    return () => window.clearInterval(timer)
  }, [finished])

  // Development only: read the run while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    ;(window as unknown as Record<string, unknown>).__twoArterialLines = {
      variant,
      patient: live.sim.patient,
      gas: live.sim.gas,
      rpm: live.sim.device.rpmSetpoint,
      run: live.run,
      tasks: linesTasks(live),
    }
  }, [live, variant])

  const simDispatch = useCallback(
    (action: SimulationAction) => dispatch({ type: 'SIM', action }),
    [],
  )

  // The expert path leaves its own finished patient on the screen.
  const shown = expert ?? live
  const { sim: circuit, run } = shown

  // The console sounds its own alarms. The gas panel's and the monitor's name the sample or the
  // supply the fellow has not checked yet, so they stay off it.
  const consoleState = useMemo(
    () => ({
      ...circuit,
      alarms: circuit.alarms.filter((alarm) => alarm.source === 'device'),
    }),
    [circuit],
  )

  const located = placed(shown)
  const asking = !finished && !located && sampledAll(shown)
  const drawn: Mixing | null = located ? mixingOf[variant] : asking ? selected : null
  const sweep = circuit.gas.sweepLpm
  const ventilatorUp = run.changes.includes('ventilator')

  function place() {
    if (!selected) return
    dispatch({ type: 'PLACE', mixing: selected })
    setSelected(null)
  }

  const note =
    run.note || circuit.device.locked ? (
      <div className="space-y-1">
        {run.note ? <p>{run.note}</p> : null}
        {circuit.device.locked ? (
          <p className="font-medium">
            The console locks its controls against accidental changes. Press and hold Hold to unlock
            for a second.
          </p>
        ) : null}
      </div>
    ) : null

  const rows = finishedState && !revealed ? linesRows(live) : []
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
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={rows}
        >
          {linesTeaching(variant).map((paragraph) => (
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
          note={note}
          onReveal={() => setExpert(expertRun(variant))}
        />
      )}
    </>
  )

  const visual = (
    <div
      className={`${sim.dark} ${styles.root}`}
      data-finished={finished ? 'true' : 'false'}
      data-two-arterial-lines={variant}
    >
      <div className={styles.columns}>
        <div className={styles.column}>
          <fieldset className={sim.group} disabled={finished} data-bedside>
            <legend>At the bedside</legend>
            <div className={sim.row}>
              <div className={styles.sweep} role="group" aria-label="Sweep gas">
                <span>Sweep, set</span>
                <button
                  type="button"
                  className={sim.button}
                  aria-label={`Lower the sweep by ${SWEEP_STEP} L/min`}
                  disabled={sweep <= SWEEP_LOWEST}
                  onClick={() => dispatch({ type: 'SWEEP', change: -1 })}
                >
                  −
                </button>
                <strong data-sweep>{sweep.toFixed(1)} L/min</strong>
                <button
                  type="button"
                  className={sim.button}
                  aria-label={`Raise the sweep by ${SWEEP_STEP} L/min`}
                  onClick={() => dispatch({ type: 'SWEEP', change: 1 })}
                >
                  +
                </button>
              </div>
              <button
                type="button"
                className={sim.button}
                onClick={() => dispatch({ type: 'TRACE_GAS_LINE' })}
              >
                Trace the gas line
              </button>
              {run.gasLineTraced && !circuit.gas.sourceConnected ? (
                <button
                  type="button"
                  className={sim.button}
                  onClick={() => dispatch({ type: 'RECONNECT_GAS' })}
                >
                  Reconnect the gas supply
                </button>
              ) : null}
              <button
                type="button"
                className={sim.button}
                disabled={ventilatorUp}
                onClick={() => dispatch({ type: 'RAISE_VENTILATOR' })}
                data-ventilator
              >
                {ventilatorUp ? 'Ventilator support raised' : 'Raise ventilator support'}
              </button>
            </div>
            {run.confirmed ? (
              <div className="mt-2 grid gap-1" role="group" aria-label="Configuration">
                <p className={sim.note}>The configuration:</p>
                <div className={sim.row}>
                  {PLANS.map((plan) => (
                    <button
                      key={plan}
                      type="button"
                      className={sim.button}
                      disabled={planned(shown)}
                      onClick={() => dispatch({ type: 'PLAN', plan })}
                      data-plan={plan}
                    >
                      {planLabels[plan]}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </fieldset>
          <CardiohelpConsole
            state={consoleState}
            dispatch={simDispatch}
            controlsEnabled={!finished}
          />
        </div>
        <div className={styles.column}>
          <RadialTrace patient={circuit.patient} />
          <section className={styles.panel} aria-label="Blood samples">
            <div className={sim.row} role="group" aria-label="Draw from">
              <span>Draw from</span>
              {SITES.map((site) => (
                <button
                  key={site}
                  type="button"
                  className={sim.button}
                  disabled={finished}
                  onClick={() => dispatch({ type: 'SAMPLE', site })}
                  data-draw={site}
                >
                  {siteLabels[site]}
                </button>
              ))}
            </div>
            <SampleTable samples={run.samples} />
          </section>
          <section className={styles.panel} aria-label="The mixing zone" data-mixing>
            <div
              className={drawn === null || drawn === 'none' ? styles.unplaced : undefined}
              data-aorta={drawn ?? 'unplaced'}
            >
              <VaAorticStreamsDiagram
                key={drawn === 'circuit' ? 'circuit' : 'native'}
                comparison={false}
                initialIllustration={drawn === 'circuit' ? 'circuit-stronger' : 'native-stronger'}
              />
            </div>
            {located ? (
              <p className={sim.note} data-mixing-placed>
                {mixingLabels[mixingOf[variant]]}.
              </p>
            ) : asking ? (
              <>
                <fieldset className={styles.choices}>
                  <legend>Where do the two arterial lines put the mixing zone?</legend>
                  {MIXINGS.map((mixing) => (
                    <label key={mixing}>
                      <input
                        type="radio"
                        name="two-arterial-lines-mixing"
                        value={mixing}
                        checked={selected === mixing}
                        onChange={() => setSelected(mixing)}
                      />
                      <span>{mixingLabels[mixing]}</span>
                    </label>
                  ))}
                </fieldset>
                <button
                  type="button"
                  className={sim.button}
                  disabled={!selected}
                  onClick={place}
                  data-place-commit
                >
                  Place it here
                </button>
              </>
            ) : (
              <p className={sim.note}>
                Circuit blood comes up the aorta from the femoral cannula and meets what the heart
                ejects. Place the meeting point once all three sites have been sampled.
              </p>
            )}
          </section>
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
