'use client'

import { useCallback, useMemo, useState } from 'react'
import { BedsideMonitor } from '@/features/icu-hemodynamics/components/BedsideMonitor'
import { CatheterMap } from '@/features/icu-hemodynamics/components/catheter-map/CatheterMap'
import { WedgeCursorPicker } from '@/features/icu-hemodynamics/components/stage/WedgeCursorPicker'
import { useHemodynamicsStageSession } from '@/features/icu-hemodynamics/components/stage/useHemodynamicsStageSession'
import {
  assistedWedgeCursorTime,
  wedgeCursorReadingAt,
} from '@/features/icu-hemodynamics/engine/measurementProvenance'
import {
  paReturnEpisodeKey,
  paWaveformReturned,
} from '@/features/icu-hemodynamics/engine/catheterSafety'
import { PA_RETURN_CHECK } from '@/features/icu-hemodynamics/engine/stageRuntime'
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
  emptyRun,
  endExpirationRule,
  floatDebrief,
  floatStart,
  floatTasks,
  migratedTeaching,
  patients,
  placeNames,
  placeNow,
  places,
  routeToArtery,
  type FloatRun,
  type FloatVariant,
  type Place,
} from './logic'

export default function FloatAndWedge(props: ChallengeProps) {
  const variant = props.variant as FloatVariant
  const patient = patients[variant]
  const [attempt, setAttempt] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [run, setRun] = useState<FloatRun>(emptyRun)
  const [note, setNote] = useState<string | null>(null)
  const [selected, setSelected] = useState<Place | null>(null)
  const [returnAnswer, setReturnAnswer] = useState<string | null>(null)

  const start = useCallback(() => floatStart(variant), [variant])
  const [finishedState, setFinished] = useState(false)
  const { state, dispatch, load } = useHemodynamicsStageSession(start, !finishedState)
  const tasks = useMemo(() => floatTasks(variant, state, run), [variant, state, run])
  const finished = finishedState || revealed
  const elapsed = useElapsed(!finished, attempt)

  if (!finishedState && tasks.every((task) => task.done)) setFinished(true)

  // A note describes the tracing it was given about, so it clears when the tip moves.
  const catheter = state.catheter
  const placeKey = `${catheter.position}:${catheter.targetPosition ?? ''}:${catheter.balloonInflated}`
  const [noteKey, setNoteKey] = useState(placeKey)
  if (noteKey !== placeKey) {
    setNoteKey(placeKey)
    setNote(null)
    setSelected(null)
  }

  // How long each wedge stays up, and whether the simulation had to let one down. These follow
  // the clock, so they are adjusted while rendering rather than in an effect.
  const upNow =
    catheter.balloonInflated && catheter.wedgeStartedAt !== null
      ? state.timeSeconds - catheter.wedgeStartedAt
      : 0
  if (upNow > run.longestOcclusion) setRun({ ...run, longestOcclusion: upNow })
  const [forcedSeen, setForcedSeen] = useState(false)
  if (catheter.forcedSafetyRecovery !== forcedSeen) {
    setForcedSeen(catheter.forcedSafetyRecovery)
    if (catheter.forcedSafetyRecovery) {
      setRun((current) => ({ ...current, autoReleased: true }))
      // After the reset above, so this note is the one that shows.
      setNote(
        'The balloon stayed up too long and came down by itself. Check the pulmonary-artery tracing, then wedge again and store within a few breaths.',
      )
    }
  }

  function restart() {
    load(floatStart(variant))
    setRun(emptyRun)
    setNote(null)
    setSelected(null)
    setReturnAnswer(null)
    setRevealed(false)
    setFinished(false)
    setAttempt((n) => n + 1)
  }

  function name(choice: string) {
    const place = choice as Place
    setSelected(place)
    const now = placeNow(state)
    if (now === null) {
      setNote(
        catheter.position === 'introducer'
          ? 'The tip is still in the introducer. Advance it first.'
          : 'The tip is still moving. Wait for the tracing to settle, then name it.',
      )
      return
    }
    setRun((current) => ({
      ...current,
      firstCall: current.firstCall ?? place,
      misses: place === now ? current.misses : current.misses + 1,
      confirmed:
        place === now && !current.confirmed.includes(place)
          ? [...current.confirmed, place]
          : current.confirmed,
    }))
    if (place === now) {
      if (place !== 'wedge')
        dispatch({ type: 'VALIDATE_SIGNAL', check: `waveform-confirmed-${place}` })
      setNote(`${placeNames[place]}: that matches the tracing.`)
    } else {
      setNote('The tracing on the monitor does not match that place. Look at its shape again.')
    }
  }

  function advance() {
    if (catheter.position === 'pa' || catheter.position === 'wedge') {
      setNote(
        'Advancing farther from here would push the tip into a distal branch, so the catheter stays where it is.',
      )
      return
    }
    dispatch({ type: 'ADVANCE_CATHETER' })
  }

  function store() {
    const cursor = catheter.wedgeCursor
    if (!cursor) return
    if (cursor.placement !== 'manual') {
      setRun((current) => ({ ...current, assistedRefused: current.assistedRefused + 1 }))
      setNote(
        'Move the cursor yourself before storing: the assisted placement is not your reading.',
      )
      return
    }
    const assisted = assistedWedgeCursorTime(state)
    const reference = assisted === null ? null : wedgeCursorReadingAt(state, assisted, 'assisted')
    setRun((current) => ({
      ...current,
      storeAttempts: current.storeAttempts + 1,
      stored: { yours: cursor.cycleMeanMmHg, endExpiratory: reference?.cycleMeanMmHg ?? null },
    }))
    dispatch({ type: 'STORE_WEDGE' })
    setNote(
      cursor.withinModeledEndExpiratoryWindow
        ? 'Stored at end expiration. Deflate now.'
        : 'Stored, but from a point away from end expiration. Deflate, then take another wedge.',
    )
  }

  const episode = paReturnEpisodeKey(state)
  const returnConfirmed =
    episode !== null && state.signalValidationChecks.includes(`${PA_RETURN_CHECK}:${episode}`)
  function answerReturn(answer: 'back' | 'not-back') {
    if (episode === null) return
    setReturnAnswer(`${episode}:${answer}`)
    const back = paWaveformReturned(state)
    if ((answer === 'back') === back) {
      if (back) dispatch({ type: 'VALIDATE_SIGNAL', check: `${PA_RETURN_CHECK}:${episode}` })
      setNote(back ? 'The pulmonary-artery tracing is back.' : 'Agreed: it has not come back yet.')
    } else {
      setRun((current) => ({ ...current, returnMisread: current.returnMisread + 1 }))
      setNote('Look again at the notch, the diastolic run-off and the pulsatility.')
    }
  }

  const occluding = catheter.position === 'wedge' && catheter.balloonInflated
  const moving = catheter.targetPosition !== null
  const debrief = finished ? floatDebrief(variant, state, run, revealed) : null
  const met = debrief?.rows.filter((row) => row.met).length ?? 0

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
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
                <li>Name the start from its tracing: {placeNames[patient.start].toLowerCase()}.</li>
                <li>
                  {patient.start === 'wedge'
                    ? 'Do not inflate or flush. Withdraw until the pulmonary-artery tracing returns, and confirm it.'
                    : `Advance one stop at a time, naming ${routeToArtery(patient.start)
                        .slice(1)
                        .map((place) => placeNames[place].toLowerCase())
                        .join(' then ')} as each tracing settles.`}
                </li>
                <li>
                  Inflate from the confirmed artery, let the occlusion settle for about a breath,
                  and set the cursor at end expiration yourself.
                </li>
                <li>Store, deflate at once, and confirm the artery tracing is back.</li>
              </ol>
            ) : (
              `${met} of ${debrief.rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : debrief.rows}
        >
          {debrief.contrast && (
            <p>
              <strong>{placeNames[patient.start]} from its tracing. </strong>
              {debrief.contrast}
            </p>
          )}
          <p>
            <strong>End expiration. </strong>
            {endExpirationRule[patient.breathing]}
          </p>
          {variant === 'morning-round' && (
            <p>
              <strong>A wedge with the balloon down. </strong>
              {migratedTeaching}
            </p>
          )}
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} data-float-challenge>
      <div className="grid min-w-0 items-start gap-3 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 gap-3">
          <BedsideMonitor
            state={state}
            dispatch={dispatch}
            chamberLabel={finished ? 'shown' : 'withheld'}
            showControls={false}
            focus="pac"
          />
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <fieldset className={sim.group} disabled={finished}>
              <legend>The catheter</legend>
              <div className={sim.row}>
                <button
                  type="button"
                  className={sim.button}
                  disabled={moving || catheter.position === 'introducer' || occluding}
                  onClick={() => dispatch({ type: 'RETRACT_CATHETER' })}
                >
                  Withdraw
                </button>
                <button
                  type="button"
                  className={sim.button}
                  disabled={moving || occluding}
                  onClick={advance}
                >
                  Advance
                </button>
              </div>
              <p className={sim.note}>
                {moving
                  ? 'Moving. The monitor holds the last tracing until the tip arrives.'
                  : 'One stop at a time. The balloon floats the tip forward for you.'}
              </p>
            </fieldset>
            <fieldset className={sim.group} disabled={finished}>
              <legend>The balloon</legend>
              <div className={sim.row}>
                <button
                  type="button"
                  className={sim.button}
                  disabled={moving || catheter.balloonInflated}
                  onClick={() => dispatch({ type: 'START_WEDGE' })}
                >
                  Inflate to wedge
                </button>
                <button
                  type="button"
                  className={sim.button}
                  disabled={!occluding}
                  onClick={() => dispatch({ type: 'DEFLATE_WEDGE' })}
                >
                  Deflate
                </button>
                <button
                  type="button"
                  className={sim.button}
                  disabled={
                    !occluding || catheter.wedgeCursor === null || catheter.storedWedgeMmHg !== null
                  }
                  onClick={store}
                >
                  Store the wedge
                </button>
              </div>
              <p className={sim.note}>
                {occluding && catheter.wedgeStartedAt !== null
                  ? `Up for ${Math.max(0, state.timeSeconds - catheter.wedgeStartedAt).toFixed(0)} s.`
                  : catheter.floatBalloonInflated
                    ? 'Up for the float.'
                    : 'Down.'}
              </p>
            </fieldset>
          </div>
        </div>
        {occluding ? (
          <WedgeCursorPicker
            state={state}
            dispatch={dispatch}
            enabled={!finished}
            controlId="challenge-wedge-cursor"
          />
        ) : (
          <div className="grid min-w-0 gap-3">
            {episode !== null && !returnConfirmed && !finished ? (
              <fieldset className={sim.group}>
                <legend>After the wedge</legend>
                <p className={sim.note}>Has the pulmonary-artery tracing come back?</p>
                <div className={sim.row}>
                  <button
                    type="button"
                    className={sim.button}
                    aria-pressed={returnAnswer === `${episode}:back`}
                    onClick={() => answerReturn('back')}
                  >
                    It is back
                  </button>
                  <button
                    type="button"
                    className={sim.button}
                    aria-pressed={returnAnswer === `${episode}:not-back`}
                    onClick={() => answerReturn('not-back')}
                  >
                    Not back yet
                  </button>
                </div>
              </fieldset>
            ) : null}
            <CatheterMap
              emphasis={[]}
              tipPosition={finished ? catheter.position : undefined}
              balloonUp={catheter.balloonInflated}
              answer={{
                legend: 'Where is the tip now?',
                name: 'float-challenge-place',
                choices: places.map((place) => ({ id: place, label: placeNames[place] })),
                targets: { ra: 'ra', rv: 'rv', pa: 'pa', wedge: 'wedge' },
                selectedChoiceId: selected,
                onSelect: name,
                disabled: finished,
                confirmed: new Set(run.confirmed),
              }}
            />
          </div>
        )}
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
