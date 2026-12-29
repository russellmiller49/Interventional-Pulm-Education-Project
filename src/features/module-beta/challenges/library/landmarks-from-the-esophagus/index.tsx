'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Workbench, type StageRequest } from '@/features/eus-b-guided/components/Workbench'
import { orderChoices } from '@/features/learning-module/stage/choiceOrder'
import type { EusbObservation } from '@/lib/eus-b-guided-bridge'
import type { EusbLabId } from '@/lib/eus-b-guided-contract'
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
  continueRun,
  emptyRun,
  esophagusDebrief,
  esophagusTasks,
  liveNote,
  observe,
  patients,
  questionOpen,
  retryStage,
  stageOf,
  type EsophagusRun,
  type EsophagusVariant,
} from './logic'

const clock = () => Date.now() / 1000

export default function LandmarksFromTheEsophagus(props: ChallengeProps) {
  const variant = props.variant as EsophagusVariant
  const patient = patients[variant]
  const [attempt, setAttempt] = useState(0)
  // Each start of a lab is a new session for the frame, which itself is never remounted.
  const [labRun, setLabRun] = useState(0)
  const [run, setRun] = useState<EsophagusRun>(emptyRun)
  const [revealed, setRevealed] = useState(false)

  const finished = revealed || run.answer !== null
  const loaded = run.startedAt !== null
  const elapsed = useElapsed(loaded && !finished, attempt)
  const tasks = useMemo(() => esophagusTasks(variant, run), [variant, run])
  const current = stageOf(variant, run)
  const find = current.kind === 'find' ? run.finds[current.lab] : undefined

  // Afterward: the last view looked for, labeled. The learner's own image, if they held one.
  const review = useMemo(() => {
    const last = [...patient.stages].reverse().find((stage) => stage.kind === 'find')!
    return { lab: last.lab, held: run.finds[last.lab]?.held }
  }, [patient, run.finds])
  const labId: EusbLabId = finished ? review.lab : current.lab
  const heldImage = finished ? review.held : undefined
  const driving = current.kind === 'find'
  const stage = useMemo<StageRequest>(
    () => ({
      labId,
      phase: finished ? 'review' : 'work',
      names: finished ? 'shown' : 'hidden',
      panes: driving && !finished ? ['ultrasound', 'endoscope'] : ['ultrasound'],
      held: heldImage ? [heldImage] : undefined,
      request: labRun * 2 + (finished ? 1 : 0),
    }),
    [labId, finished, driving, heldImage, labRun],
  )

  const receive = useCallback(
    (next: EusbObservation) => {
      if (finished) return
      const now = clock()
      setRun((before) => observe(variant, before, next, now))
    },
    [variant, finished],
  )

  // Development only: the run, for a check in a browser, and `play()`, which feeds this stage's
  // expert path to the challenge as lab observations so the text column can be checked alone.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    let live = true
    void import('./scan').then(({ expertObservations }) => {
      if (!live) return
      Object.assign(window, {
        __landmarksFromTheEsophagus: {
          variant,
          run,
          tasks,
          stage,
          play: () => expertObservations(current.lab).forEach(receive),
        },
      })
    })
    return () => {
      live = false
      delete (window as { __landmarksFromTheEsophagus?: unknown }).__landmarksFromTheEsophagus
    }
  }, [variant, run, tasks, stage, current, receive])

  function goOn() {
    setRun((before) => continueRun(variant, before))
    setLabRun((n) => n + 1)
  }

  function again() {
    setRun((before) => retryStage(variant, before))
    setLabRun((n) => n + 1)
  }

  function restart() {
    setRun(emptyRun)
    setRevealed(false)
    setLabRun((n) => n + 1)
    setAttempt((n) => n + 1)
  }

  const arrive = useCallback(
    (element: HTMLElement | null) =>
      element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    [],
  )

  const rows = finished ? esophagusDebrief(variant, run) : []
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
            note={liveNote(variant, run)}
            onReveal={() => setRevealed(true)}
          />
          {questionOpen(variant, run) && (
            <fieldset
              ref={arrive}
              className="space-y-3 rounded-xl border border-blue-300 bg-white p-4 shadow-sm"
              data-esophagus-question
            >
              <legend className="px-1 text-sm font-semibold text-blue-900">
                From the landmarks you marked
              </legend>
              <p className="text-slate-700">{patient.questionLead}</p>
              <p className="font-semibold text-slate-950">{patient.question.prompt}</p>
              <div className="grid gap-2">
                {orderChoices(patient.question.id, patient.question.choices).map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-choice={choice.id}
                    onClick={() => setRun((before) => answerWith(variant, before, choice.id))}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left font-medium text-slate-900 hover:border-blue-500 hover:bg-blue-50"
                  >
                    {choice.text}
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
    <div className={sim.dark} data-landmarks-from-the-esophagus={variant}>
      <div className={sim.row} style={{ minHeight: '2.75rem' }}>
        {finished ? (
          <p className={sim.note}>
            {run.finds[review.lab]?.how === 'found'
              ? 'The image you held, with its landmarks named.'
              : 'The reference view, with its landmarks named.'}
          </p>
        ) : driving ? (
          <>
            {find && (
              <button type="button" className={sim.button} onClick={goOn}>
                {find.how === 'found' ? 'Continue with this image' : 'Continue with the view shown'}
              </button>
            )}
            {loaded && find?.how !== 'found' && (
              <button type="button" className={sim.button} onClick={again}>
                Start this task again
              </button>
            )}
            {!find && (
              <p className={sim.note}>
                Steer until the target is in the image, then keep still for one second. The lab
                holds the view for you.
              </p>
            )}
          </>
        ) : (
          <p className={sim.note}>Click each landmark on the ultrasound image.</p>
        )}
      </div>
      {/* The lab fills the height it is given: the image, with the scope's controls beside it. */}
      <div className="[&_iframe]:!h-[clamp(480px,calc(100dvh-14rem),760px)]">
        <Workbench
          stage={stage}
          sessionId={`challenge-landmarks-${variant}-${attempt}-${labRun}`}
          locale={props.locale}
          fill
          onObservation={receive}
        />
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
