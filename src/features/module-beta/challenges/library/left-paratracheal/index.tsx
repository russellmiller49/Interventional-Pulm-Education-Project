'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Workbench } from '@/features/ebus-guided/components/Workbench'
import { choiceOrder } from '@/features/ebus-guided/content/authoring'
import { EMPTY_EBUS_OBSERVATION, type EbusObservation } from '@/lib/ebus-guided-bridge'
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
  answerWith,
  choiceText,
  emptyRun,
  find4lDebrief,
  find4lTasks,
  holdCheck,
  liveNote,
  observe,
  patients,
  recordHold,
  type Find4lRun,
  type Find4lVariant,
} from './logic'

const clock = () => Date.now() / 1000

export default function Find4l(props: ChallengeProps) {
  const variant = props.variant as Find4lVariant
  const patient = patients[variant]
  const [attempt, setAttempt] = useState(0)
  const [run, setRun] = useState<Find4lRun>(emptyRun)
  const [observation, setObservation] = useState<EbusObservation>(EMPTY_EBUS_OBSERVATION)
  const [revealed, setRevealed] = useState(false)
  // A refused Continue stays on screen until the scope turns or another landmark is found.
  const [refusal, setRefusal] = useState<{ text: string; roll: number; found: number } | null>(null)

  const finished = revealed || (run.held !== null && run.answer !== null)
  const loaded = run.startedAt !== null
  const elapsed = useElapsed(loaded && !finished, attempt)
  const tasks = useMemo(() => find4lTasks(variant, run), [variant, run])

  const receive = useCallback((next: EbusObservation) => {
    const now = clock()
    setObservation(next)
    setRun((current) => observe(current, next, now))
  }, [])

  // Development only: `window.__find4l.play()` feeds this patient's expert path to the challenge
  // as workbench observations, so the text column can be checked without a built EBUS embed.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    let live = true
    const timers: number[] = []
    void import('./scan').then(({ scanner, play: playScan }) => {
      if (!live) return
      Object.assign(window, {
        __find4l: {
          play(stepMs = 150) {
            const observations = playScan(
              scanner(patient.lesson, patient.lab.initialRoll ?? 0),
              patient.expertScript,
            )
            observations.forEach((obs, index) =>
              timers.push(window.setTimeout(() => receive(obs), index * stepMs)),
            )
            return observations.length
          },
        },
      })
    })
    return () => {
      live = false
      timers.forEach((timer) => window.clearTimeout(timer))
      delete (window as { __find4l?: unknown }).__find4l
    }
  }, [patient, receive])

  function hold() {
    const now = clock()
    const check = holdCheck(variant, run, observation)
    setRun((current) => recordHold(variant, current, observation, now))
    setRefusal(
      check.ok ? null : { text: check.text, roll: observation.roll, found: run.found.length },
    )
  }

  function restart() {
    setRun(emptyRun)
    setObservation(EMPTY_EBUS_OBSERVATION)
    setRevealed(false)
    setRefusal(null)
    setAttempt((n) => n + 1)
  }

  const shownRefusal =
    refusal && refusal.roll === observation.roll && refusal.found === run.found.length
      ? refusal.text
      : null
  const note = shownRefusal ?? liveNote(variant, run, observation)
  const rows = finished ? find4lDebrief(variant, run) : []
  const met = rows.filter((row) => row.met).length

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
                {patient.expertPath.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : rows}
        >
          {patient.teaching.map((item) => (
            <p key={item.lead}>
              <strong>{item.lead} </strong>
              {item.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <>
          <TaskList
            tasks={tasks}
            elapsed={elapsed}
            note={note}
            onReveal={() => setRevealed(true)}
          />
          {run.held && (
            <fieldset
              className="space-y-3 rounded-xl border border-blue-300 bg-white p-4 shadow-sm"
              data-find-4l-question
            >
              <legend className="px-1 text-sm font-semibold text-blue-900">
                Your image is held
              </legend>
              {patient.questionLead && <p className="text-slate-700">{patient.questionLead}</p>}
              <p className="font-semibold text-slate-950">{patient.question.prompt}</p>
              <div className="grid gap-2">
                {choiceOrder(patient.question).map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-choice={choice.id}
                    onClick={() => setRun((current) => answerWith(current, choice.id))}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left font-medium text-slate-900 hover:border-blue-500 hover:bg-blue-50"
                  >
                    {choiceText(patient, choice.text)}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} data-find-4l={variant}>
      {loaded && !run.held && !finished && (
        <div className={sim.row}>
          <button type="button" className={sim.button} onClick={hold}>
            Continue with this image
          </button>
          <p className={sim.note}>Holds the ultrasound image on screen for the last question.</p>
        </div>
      )}
      {/* The workbench fills a fixed-height frame on a wide screen; this one gives it the column. */}
      <div className="[&_iframe]:!h-[clamp(480px,calc(100dvh-14rem),900px)] [&_iframe]:rounded-lg">
        <Workbench
          key={attempt}
          lab={patient.lab}
          locked={run.held !== null || finished}
          reveal={finished}
          sessionId={`challenge-left-paratracheal-${variant}-${attempt}`}
          onObservation={receive}
          console
        />
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
