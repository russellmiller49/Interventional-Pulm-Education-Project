'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { MechanicalVentilatorConsole } from '@/features/mechanical-ventilation/components/MechanicalVentilatorConsole'
import type { BreathCursorReading } from '@/features/mechanical-ventilation/content/lungFigure'
import type { WaveformSample } from '@/features/mechanical-ventilation/engine'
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
import { reopen, useVentilator } from '../peak-pressure-alarm/host'
import {
  emptyRun,
  namesFor,
  observeStep,
  patients,
  readInterval,
  stepBrief,
  stepDebrief,
  stepStart,
  stepTasks,
  type StepRun,
  type StepVariant,
} from './logic'

const capital = (word: string) => word[0].toUpperCase() + word.slice(1)

export default function BreathOutOfStep(props: ChallengeProps) {
  const variant = props.variant as StepVariant
  const patient = patients[variant]
  const start = useCallback(() => stepStart(variant), [variant])
  const { state, dispatch } = useVentilator(start)
  const [run, setRun] = useState<StepRun>(() => emptyRun(start()))
  const [brief] = useState(() => stepBrief(variant, start()))
  const [frozen, setFrozen] = useState<readonly WaveformSample[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [finishedState, setFinished] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  // Whether the learner has moved the cursor on this frozen breath: the figure opens it mid-push.
  const cursor = useRef<{ first: string | null; moved: boolean }>({ first: null, moved: false })

  // Each new state is read once, while rendering it: what has to be remembered goes into the run.
  const [seen, setSeen] = useState(state)
  if (seen !== state) {
    setSeen(state)
    setRun((current) => observeStep(variant, current, state))
  }

  const tasks = useMemo(() => stepTasks(variant, state, run), [variant, state, run])
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)
  const located = tasks[0].done

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // The patient's clock stops with the challenge.
  useEffect(() => {
    if (finished && !state.paused) dispatch({ type: 'SET_PAUSED', paused: true })
  }, [finished, state.paused, dispatch])

  const onCursor = useCallback((reading: BreathCursorReading | null) => {
    if (!reading) return
    const key = Object.values(reading).join(':')
    if (cursor.current.first === null) cursor.current.first = key
    else if (key !== cursor.current.first) cursor.current.moved = true
  }, [])

  function restart() {
    reopen(dispatch, patient.caseId, 1)
    setRun(emptyRun(start()))
    setFrozen(null)
    cursor.current = { first: null, moved: false }
    setNote(null)
    setRevealed(false)
    setFinished(false)
    setAttempt((n) => n + 1)
  }

  function freeze() {
    cursor.current = { first: null, moved: false }
    setFrozen(state.waveforms)
    dispatch({ type: 'SET_PAUSED', paused: true })
    setNote(
      `${capital(patient.his)} last complete breath is on the Monitoring screen, with ${patient.his} effort drawn under the traces. Move the cursor to where they part, then press Use this captured interval.`,
    )
  }

  function goLive() {
    setFrozen(null)
    dispatch({ type: 'SET_PAUSED', paused: false })
    setNote(null)
  }

  function use(sample: WaveformSample) {
    if (!frozen) return
    const result = readInterval(variant, run, frozen, sample, cursor.current.moved)
    setRun(result.run)
    setNote(result.note)
  }

  function name(id: string) {
    if (run.name) return
    setRun((current) => ({ ...current, name: id }))
    setNote(
      `Noted. Now change the one setting that brings the ventilator into step with ${patient.he === 'he' ? 'him' : 'her'}.`,
    )
  }

  const debrief = finished ? stepDebrief(variant, state, run) : null
  const met = debrief?.rows.filter((row) => row.met).length ?? 0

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
                {patient.path.map((step) => (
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
            <strong>Where they part. </strong>
            {debrief.teaching.located}
          </p>
          <p>
            <strong>Why that setting. </strong>
            {debrief.teaching.setting}
          </p>
          <p>
            <strong>The effort trace. </strong>A ventilator does not display effort without an
            esophageal balloon or an Edi catheter; at the bedside you infer it from the flow and
            pressure traces.
          </p>
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
    </>
  )

  const visual = (
    <div className="grid min-w-0 items-start gap-3 2xl:grid-cols-[minmax(0,1fr)_18rem]">
      <div className="min-w-0" data-step-console>
        <MechanicalVentilatorConsole
          state={state}
          dispatch={dispatch}
          controlsEnabled={!finished}
          allowTeachingAnnotations={finished}
          inspection={
            frozen
              ? {
                  samples: frozen,
                  label: `${capital(patient.his)} last complete breath`,
                  effort: true,
                  revealMarkerEvidence: false,
                  onInspect: finished ? undefined : use,
                  onCursor,
                }
              : null
          }
        />
      </div>
      <div className={sim.dark} data-step-side>
        <fieldset className={sim.group} disabled={finished}>
          <legend>The breath</legend>
          <div className={sim.row}>
            {frozen ? (
              <button type="button" className={sim.button} onClick={goLive}>
                Back to live breathing
              </button>
            ) : (
              <button type="button" className={sim.button} onClick={freeze}>
                Freeze the last breath
              </button>
            )}
          </div>
          <p className={sim.note}>
            {frozen
              ? 'The clock is stopped while you read it; the console still takes setting changes.'
              : `Freezing stops the clock and draws ${patient.his} last complete breath with ${patient.his} effort under it.`}
          </p>
        </fieldset>
        {located ? (
          <fieldset className={sim.group} disabled={finished || run.name !== null}>
            <legend>What is it?</legend>
            <p className={sim.note}>One answer.</p>
            <div className="grid gap-2">
              {namesFor(variant).map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={sim.button}
                  aria-pressed={run.name === option.id}
                  onClick={() => name(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
