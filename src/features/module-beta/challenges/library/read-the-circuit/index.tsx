'use client'

import { useCallback, useEffect, useReducer, useState } from 'react'
import { CardiohelpConsole } from '@/features/cardiohelp-ecmo/components/CardiohelpConsole'
import { CircuitSchematic } from '@/features/cardiohelp-ecmo/components/CircuitAndMonitors'
import type { CircuitMapAnswerProps } from '@/features/cardiohelp-ecmo/components/circuit-map/CircuitMapAnswerFieldset'
import type { SimulationAction } from '@/features/cardiohelp-ecmo/engine'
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
import styles from './circuit.module.css'
import {
  CHECK_ACTION,
  CHECK_DONE_LABEL,
  CHECK_LABEL,
  PLACES,
  briefLines,
  causesOffered,
  circuitReducer,
  circuitRows,
  circuitStart,
  circuitTasks,
  circuitTeaching,
  consoleStatus,
  expertPath,
  fixLabel,
  mapTargets,
  placeLabel,
  placed,
  readingsOf,
  variantOf,
  type Place,
  type Variant,
} from './logic'

const MAP_VIEW = { view: 'diagnostic', stepId: 'read-the-circuit' } as const
const SWEEP_STEP = 0.5

export default function ReadTheCircuit(props: ChallengeProps) {
  const variant = variantOf(props.variant)
  const [attempt, setAttempt] = useState(0)
  return (
    <CircuitRun
      key={attempt}
      props={props}
      variant={variant}
      attempt={attempt}
      restart={() => setAttempt((n) => n + 1)}
    />
  )
}

function CircuitRun({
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
  const [state, dispatch] = useReducer(circuitReducer, variant, circuitStart)
  const [revealed, setRevealed] = useState(false)
  const [finishedState, setFinished] = useState(false)
  const [selected, setSelected] = useState<Place | null>(null)
  const tasks = circuitTasks(state)
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // The console and the circuit run on the module's clock, one second a second, until the end.
  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(
      () => dispatch({ type: 'SIM', action: { type: 'TICK' } }),
      1000,
    )
    return () => window.clearInterval(timer)
  }, [finished])

  const simDispatch = useCallback(
    (action: SimulationAction) => dispatch({ type: 'SIM', action }),
    [],
  )

  const circuit = state.sim
  const mode = circuit.supportMode
  const located = placed(state)

  function place() {
    if (!selected) return
    dispatch({ type: 'PLACE', place: selected })
    setSelected(null)
  }

  const mapAnswer: CircuitMapAnswerProps | null =
    finished || located
      ? null
      : {
          item: {
            id: 'read-the-circuit-place',
            stem: 'Where on the circuit is the problem?',
            choices: PLACES.map((choice) => ({ id: choice, label: placeLabel(choice, mode) })),
          },
          targets: mapTargets(),
          selectedChoiceId: selected,
          committedChoiceId: null,
          correctChoiceIds: [],
          name: 'read-the-circuit-place',
          onSelect: (choice) => setSelected(choice as Place),
          stemShownElsewhere: true,
          inlineActions: (
            <button
              type="button"
              className={`${sim.button} ${styles.place}`}
              disabled={!selected}
              onClick={place}
              data-place-commit
            >
              Place it here
            </button>
          ),
        }

  const status = finished ? null : consoleStatus(circuit)
  const note =
    state.note || status ? (
      <div className="space-y-1">
        {state.note ? <p>{state.note}</p> : null}
        {status ? <p className="font-medium">{status}</p> : null}
      </div>
    ) : null

  const rows = finished && !revealed ? circuitRows(state) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {briefLines(variant).map((line) => (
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
          {circuitTeaching(state).map((paragraph) => (
            <p key={paragraph.lead}>
              <strong>{paragraph.lead} </strong>
              {paragraph.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
    </>
  )

  const va = mode === 'va'
  const patient = circuit.patient
  const inspected = circuit.circuit.circuitInspected
  const sweep = circuit.gas.sweepLpm
  const chattering = readingsOf(circuit).chatter

  const visual = (
    <div
      className={`${sim.dark} ${styles.root}`}
      data-finished={finished ? 'true' : 'false'}
      data-read-the-circuit={variant}
    >
      <div className={styles.columns}>
        <div className={styles.column}>
          <p className={styles.patient} data-patient-monitor>
            <span>
              MAP <strong>{Math.round(patient.meanArterialPressure)} mmHg</strong>
            </span>
            <span>
              {va ? 'Right-arm SpO₂' : 'SpO₂'}{' '}
              <strong>{(va ? patient.rightRadialSpo2 : patient.spo2).toFixed(0)}%</strong>
            </span>
            <span>
              Drainage line <strong>{chattering ? 'chattering' : 'quiet'}</strong>
            </span>
          </p>
          <CardiohelpConsole state={circuit} dispatch={simDispatch} controlsEnabled={!finished} />
        </div>
        <div className={styles.column}>
          <CircuitSchematic
            state={circuit}
            dispatch={simDispatch}
            controlsEnabled={false}
            circuitFit="pane"
            circuitAutoScroll={false}
            circuitViewPreference={MAP_VIEW}
            liveReadings="closed"
            mapAnswer={mapAnswer}
          />
          <fieldset className={sim.group} disabled={finished} data-bedside>
            <legend>At the bedside</legend>
            <div className={sim.row}>
              <button
                type="button"
                className={sim.button}
                disabled={inspected}
                onClick={() => simDispatch(CHECK_ACTION)}
                data-bedside-check
              >
                {inspected ? CHECK_DONE_LABEL : CHECK_LABEL}
              </button>
            </div>
            <div className={`${sim.row} ${styles.sweep}`} role="group" aria-label="Sweep gas">
              <span>Sweep gas</span>
              <button
                type="button"
                className={sim.button}
                aria-label={`Lower the sweep gas by ${SWEEP_STEP} L/min`}
                disabled={sweep <= 0}
                onClick={() =>
                  simDispatch({ type: 'SET_SWEEP', sweep: Math.max(0, sweep - SWEEP_STEP) })
                }
              >
                −
              </button>
              <strong aria-live="polite">{sweep.toFixed(1)} L/min</strong>
              <button
                type="button"
                className={sim.button}
                aria-label={`Raise the sweep gas by ${SWEEP_STEP} L/min`}
                disabled={sweep >= 15}
                onClick={() => simDispatch({ type: 'SET_SWEEP', sweep: sweep + SWEEP_STEP })}
              >
                +
              </button>
            </div>
            {causesOffered(state) && !finished ? (
              <div className="grid gap-2" role="group" aria-label="Deal with the cause">
                <p className={sim.note}>Deal with the cause:</p>
                <div className={sim.row}>
                  {PLACES.map((cause) => (
                    <button
                      key={cause}
                      type="button"
                      className={sim.button}
                      onClick={() => dispatch({ type: 'FIX', place: cause })}
                      data-fix={cause}
                    >
                      {fixLabel(cause)}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </fieldset>
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
