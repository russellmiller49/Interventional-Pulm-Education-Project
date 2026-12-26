'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { MechanicalVentilatorConsole } from '@/features/mechanical-ventilation/components/MechanicalVentilatorConsole'
import { plateauAcquisition } from '@/features/mechanical-ventilation/content/plateauAcquisition'
import { ventilationSimulationReducer } from '@/features/mechanical-ventilation/engine'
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
import { ClockControls, reopen, useVentilator } from './host'
import {
  CASE_ID,
  actionNote,
  attempts,
  circuitFindings,
  emptyRun,
  examinationFindings,
  examinations,
  expertPath,
  observePeak,
  peakBrief,
  peakDebrief,
  peakStart,
  peakTasks,
  readingsFor,
  treatments,
  type ExaminationId,
  type PeakRun,
  type PeakVariant,
  type TreatmentId,
} from './logic'

type Findings = { readonly exam: string | null; readonly circuit: string | null }
const noFindings: Findings = { exam: null, circuit: null }

export default function PeakPressureAlarm(props: ChallengeProps) {
  const variant = props.variant as PeakVariant
  const start = useCallback(() => peakStart(variant), [variant])
  const { state, dispatch } = useVentilator(start)
  const [run, setRun] = useState<PeakRun>(() => emptyRun(start()))
  const [attempt, setAttempt] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [finishedState, setFinished] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [findings, setFindings] = useState<Findings>(noFindings)
  const [brief] = useState(() => peakBrief(start()))

  // Each new state is read once, while rendering it: what has to be remembered goes into the run.
  const [seen, setSeen] = useState(state)
  if (seen !== state) {
    setSeen(state)
    setRun((current) => observePeak(current, state))
  }

  const tasks = useMemo(() => peakTasks(state, run), [state, run])
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // The patient's clock stops with the challenge.
  useEffect(() => {
    if (finished && !state.paused) dispatch({ type: 'SET_PAUSED', paused: true })
  }, [finished, state.paused, dispatch])

  function restart() {
    reopen(dispatch, CASE_ID, attempts[variant])
    setRun(emptyRun(start()))
    setNote(null)
    setFindings(noFindings)
    setRevealed(false)
    setFinished(false)
    setAttempt((n) => n + 1)
  }

  function act(id: ExaminationId | TreatmentId) {
    const action = { type: 'PERFORM_INTERVENTION', interventionId: id } as const
    const after = ventilationSimulationReducer(state, action)
    dispatch(action)
    setNote(actionNote(state, after, id))
    if (id === 'assess-patient')
      setFindings((current) => ({ ...current, exam: examinationFindings(after) }))
    if (id === 'inspect-circuit')
      setFindings((current) => ({ ...current, circuit: circuitFindings(after) }))
  }

  function commit(id: string) {
    if (run.reading) return
    setRun((current) => ({ ...current, reading: id }))
    setNote('Noted. Now find the cause and treat it.')
  }

  const debrief = finished ? peakDebrief(state, run) : null
  const met = debrief?.rows.filter((row) => row.met).length ?? 0
  const blood = state.patient.hemodynamics
  const acquisition = plateauAcquisition(state)

  const text = (
    <>
      <Brief>
        {brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {finished && debrief ? (
        <Debrief
          props={props}
          restart={restart}
          heading={revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
          summary={
            revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                {expertPath(state).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${debrief.rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : debrief.rows}
        >
          <p>
            <strong>Peak against plateau. </strong>
            {debrief.teaching.split}
          </p>
          <p>
            <strong>This patient. </strong>
            {debrief.teaching.cause}
          </p>
          {debrief.teaching.effort ? (
            <p>
              <strong>He was breathing during the hold. </strong>
              {debrief.teaching.effort}
            </p>
          ) : null}
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
    </>
  )

  // The question opens once a hold is done. Until it is answered it leads the side panel, so it is on
  // screen beside the console; answered, it drops below the bedside controls.
  const question =
    run.holds.length > 0 ? (
      <fieldset className={sim.group} disabled={finished || run.reading !== null}>
        <legend>What is driving the peak?</legend>
        <p className={sim.note}>Read Ppeak against the Pplateau your hold gave. One answer.</p>
        <div className="grid gap-2">
          {readingsFor(variant).map((option) => (
            <button
              key={option.id}
              type="button"
              className={sim.button}
              aria-pressed={run.reading === option.id}
              onClick={() => commit(option.id)}
            >
              {option.label}
            </button>
          ))}
        </div>
      </fieldset>
    ) : null

  const visual = (
    <div className="grid min-w-0 items-start gap-3 2xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0" data-peak-console>
        <MechanicalVentilatorConsole
          state={state}
          dispatch={dispatch}
          controlsEnabled={!finished}
          allowTeachingAnnotations={finished}
          // Nothing on screen calls a number a plateau until the learner has occluded for one.
          withholdUnacquiredPlateau={acquisition.status === 'reference-estimate'}
        />
      </div>
      <div className={sim.dark} data-peak-bedside>
        {run.reading === null ? question : null}
        <ClockControls
          state={state}
          dispatch={dispatch}
          disabled={finished}
          note="Speed it up while you wait for a treatment to work."
        />
        <fieldset className={sim.group} disabled={finished}>
          <legend>At the bedside</legend>
          <p className={sim.note}>
            HR {Math.round(blood.heartRatePerMin)} · BP {Math.round(blood.systolicMmHg)}/
            {Math.round(blood.diastolicMmHg)} · SpO₂{' '}
            {Math.round(state.patient.gasExchange.spo2Percent)}%
          </p>
          <div className={sim.row}>
            {examinations.map((item) => (
              <button
                key={item.id}
                type="button"
                className={sim.button}
                onClick={() => act(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
          {findings.exam ? <p className={sim.note}>Examination: {findings.exam}</p> : null}
          {findings.circuit ? <p className={sim.note}>Circuit: {findings.circuit}</p> : null}
        </fieldset>
        <fieldset className={sim.group} disabled={finished}>
          <legend>Treat</legend>
          <div className={sim.row}>
            {treatments.map((item) => (
              <button
                key={item.id}
                type="button"
                className={sim.button}
                onClick={() => act(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </fieldset>
        {run.reading !== null ? question : null}
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
