'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ScopeDock } from '@/features/bronchoscopy-foundations/components/scope/ScopeDock'
import ScopeScene from '@/features/bronchoscopy-foundations/components/scope/ScopeScene'
import {
  HELD_INTERVAL_MS,
  SCOPE_KEY_MAP,
  heldKeyCommand,
  scopeKeyCommand,
  scopeKeyboardHint,
} from '@/features/bronchoscopy-foundations/components/scope/scopeKeyMap'
import { PATIENT_TICK_LEGEND } from '@/features/bronchoscopy-foundations/components/scope/scopeSceneModel'
import type {
  ScopeCommand,
  ScopeInputMode,
  ScopePaneProps,
  TreeAnswer,
} from '@/features/bronchoscopy-foundations/components/scope/types'
import { useScopePlayback } from '@/features/bronchoscopy-foundations/components/scope/useScopePlayback'
import { loadStageScopeCase } from '@/features/bronchoscopy-foundations/components/stage/scopeCaseLoader'
import { scopeLocationCaption } from '@/features/bronchoscopy-foundations/engine/scope/scopeCaption'
import type { ScopeCase } from '@/features/bronchoscopy-foundations/engine/scope/scopeCase'
import { isForkWaitMessage } from '@/features/bronchoscopy-foundations/engine/scope/scopeMessages'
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
import { AirwayTree } from './AirwayTree'
import {
  HELP_OFF,
  LANDMARKS,
  anteriorDeg,
  claimStart,
  currentMark,
  drive,
  expertSteps,
  fromHand,
  handState,
  landmarkAt,
  landmarkIds,
  markStart,
  nameLandmark,
  openSession,
  patients,
  shownMessage,
  wayOut,
  whereDebrief,
  whereTasks,
  whereTeaching,
  whereView,
  type WhereSession,
  type WhereVariant,
} from './logic'
import styles from './where-am-i.module.css'

type SceneStatus = 'loading' | 'ready' | 'failed'

/**
 * The scene leaves the patient-direction marks off its rim while a question is open on the tree.
 * One is: where the tip was. It is answered on this challenge's own tree, so no choices are drawn.
 */
const OPEN_QUESTION: TreeAnswer = {
  name: 'where-am-i',
  legend: 'Where did you start?',
  choices: [],
  selectedChoiceId: null,
  onSelect: () => {},
  disabled: false,
}

export default function WhereAmI(props: ChallengeProps) {
  const variant = props.variant as WhereVariant
  const patient = patients[variant]
  const view = useMemo(() => whereView(variant), [variant])
  const [scopeCase, setScopeCase] = useState<ScopeCase | null>(null)
  const [caseFailed, setCaseFailed] = useState(false)
  const [caseAttempt, setCaseAttempt] = useState(0)
  const [session, setSession] = useState<WhereSession | null>(null)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const [revealed, setRevealed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const ready = status === 'ready'
  const finished = session?.run.finished === true || revealed
  const elapsed = useElapsed(session !== null && ready && !finished, attempt)

  useEffect(() => {
    let cancelled = false
    loadStageScopeCase(view.profile).then(
      (loaded) => {
        if (cancelled) return
        setScopeCase(loaded)
        setSession((current) => current ?? openSession(variant, loaded))
      },
      () => {
        if (!cancelled) setCaseFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [view.profile, variant, caseAttempt])

  const send = useCallback(
    (command: ScopeCommand, inputMode: ScopeInputMode) => {
      if (!scopeCase) return
      setSession((current) =>
        current
          ? drive(variant, current, fromHand(variant, command), inputMode, scopeCase)
          : current,
      )
    },
    [scopeCase, variant],
  )

  const act = (change: (current: WhereSession) => WhereSession) =>
    setSession((current) => (current && !finished ? change(current) : current))

  const scope = session?.scope ?? null
  const shown = useMemo(
    () => (scope ? { ...scope, message: shownMessage(scope.message) } : null),
    [scope],
  )
  // The dock reads the hand; the picture is drawn from the scope itself.
  const hand = useMemo(() => (shown ? handState(variant, shown) : null), [shown, variant])
  const pane: ScopePaneProps | null = shown && {
    view,
    state: shown,
    map: null,
    onCommand: send,
    // Reset is not among this view's controls; Start over in the debrief begins again.
    onReset: () => {},
    controlsEnabled: ready,
    goals: [],
    caption: '',
    plain: true,
    treeAnswer: finished ? undefined : OPEN_QUESTION,
    referenceLabels: finished ? { on: true, used: true, onToggle: () => {} } : undefined,
  }

  const lastMove = useRef(0)
  const keyboard = (event: KeyboardEvent) => {
    if (!ready || !hand || event.altKey || event.metaKey || event.ctrlKey) return
    const target = event.target as HTMLElement
    if (target.closest('input, select, textarea, button, [contenteditable="true"]')) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    const control = SCOPE_KEY_MAP[key]
    if (!control || !view.controls.includes(control)) return
    const command = scopeKeyCommand(key, hand)
    if (!command) return
    event.preventDefault()
    const now = performance.now()
    if (event.repeat) {
      if (command.type !== 'advance' && command.type !== 'rotate' && command.type !== 'deflect')
        return
      if (now - lastMove.current < HELD_INTERVAL_MS) return
      if (command.type === 'advance' && command.mm > 0 && isForkWaitMessage(hand.message)) return
      lastMove.current = now
      send(heldKeyCommand(command), 'keyboard')
      return
    }
    lastMove.current = now
    send(command, 'keyboard')
  }

  function restart() {
    if (scopeCase) setSession(openSession(variant, scopeCase))
    setRevealed(false)
    setAttempt((n) => n + 1)
  }

  // Development only: read where the scope is while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' || !session || !scopeCase) return
    ;(window as unknown as Record<string, unknown>).__whereAmI = {
      variant,
      tip: session.scope.location.label,
      edgeId: session.scope.engine?.edgeId,
      depthMm: session.scope.depthMm,
      handRotationDeg: handState(variant, session.scope).inputs.rotationDeg,
      deflectionDeg: session.scope.inputs.deflectionDeg,
      anteriorDeg: anteriorDeg(session.scope),
      landmark: landmarkAt(session.scope, scopeCase),
      wayOut: wayOut(variant, session.run, session.scope.inputs.rotationDeg, scopeCase),
      run: session.run,
    }
  }, [session, scopeCase, variant])

  const rows = session && finished && !revealed ? whereDebrief(variant, session) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        <p>{patient.brief}</p>
        <p>{HELP_OFF}</p>
      </Brief>
      {session && scopeCase && finished ? (
        <Debrief
          props={props}
          restart={restart}
          heading={revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
          summary={
            revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                {expertSteps(variant, scopeCase).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={rows}
        >
          {whereTeaching(variant).map((block) => (
            <p key={block.heading}>
              <strong>{block.heading}. </strong>
              {block.body}
            </p>
          ))}
          <p>The opening names and the patient’s front and left are on in the scope view now.</p>
        </Debrief>
      ) : (
        <TaskList
          tasks={session ? whereTasks(session.run) : []}
          elapsed={elapsed}
          note={session?.note}
          onReveal={session ? () => setRevealed(true) : undefined}
        />
      )}
    </>
  )

  const clocks =
    session && scopeCase
      ? wayOut(variant, session.run, session.scope.inputs.rotationDeg, scopeCase)
      : []
  const keys = scopeKeyboardHint(view.controls)

  const visual = (
    <div className={sim.dark} data-where-am-i={variant}>
      {session && scopeCase && pane && hand ? (
        <div
          className={styles.workspace}
          tabIndex={0}
          onKeyDown={keyboard}
          aria-label="Interactive scope workspace"
        >
          <div className={styles.column}>
            <div ref={setRoot} className="min-w-0">
              <Scene pane={pane} root={root} ready={ready} onStatus={setStatus} />
            </div>
            {status === 'loading' ? (
              <p className={sim.note} role="status">
                The 3D view is still loading. The controls open once it has drawn.
              </p>
            ) : null}
            <ScopeDock {...pane} state={hand} needsStep={false} />
            {finished ? (
              <>
                <p className={sim.note} data-where-location>
                  Where the tip is now: {scopeLocationCaption(session.scope)}
                </p>
                <p className={sim.note}>{PATIENT_TICK_LEGEND}</p>
              </>
            ) : (
              <div className={sim.group} data-way-out>
                <p className={sim.note}>
                  <strong>Your way out.</strong>{' '}
                  {clocks.length
                    ? 'The openings you backed out of, first to last, as clock positions with the scope held as it is now. They turn when the scope turns.'
                    : 'Each opening you back out of is kept here as a clock position.'}
                </p>
                {clocks.length ? (
                  <ol className={styles.wayOut}>
                    {clocks.map((clock, index) => (
                      <li key={index}>{clock} o’clock</li>
                    ))}
                  </ol>
                ) : null}
              </div>
            )}
          </div>
          <div className={styles.column}>
            {finished ? null : (
              <fieldset className={sim.group} disabled={!ready} data-where-landmarks>
                <legend>Which landmark is ahead?</legend>
                <div className={styles.landmarks}>
                  {landmarkIds.map((id) => (
                    <button
                      key={id}
                      type="button"
                      className={sim.button}
                      data-landmark={id}
                      onClick={() => act((current) => nameLandmark(current, id, scopeCase))}
                    >
                      {LANDMARKS[id].button}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <AirwayTree
              key={attempt}
              scopeCase={scopeCase}
              mark={currentMark(session.run)}
              onMark={(label) => act((current) => markStart(current, label))}
              answer={
                finished
                  ? {
                      start: patient.start,
                      tipLps: session.scope.pose?.opticalFrame?.position ?? null,
                      view: patient.bestView,
                    }
                  : undefined
              }
            />
            {finished ? null : (
              <button
                type="button"
                className={sim.button}
                disabled={!ready}
                onClick={() => act((current) => claimStart(variant, current))}
              >
                This is where I started
              </button>
            )}
          </div>
          <p className={`${sim.note} ${styles.foot}`}>
            Rotation reads from how your hand was holding the scope when the picture settled.{' '}
            {view.boundary} {keys}
          </p>
        </div>
      ) : caseFailed ? (
        <p role="alert">
          The airways could not be loaded.{' '}
          <button
            type="button"
            className={sim.button}
            onClick={() => {
              setCaseFailed(false)
              setCaseAttempt((n) => n + 1)
            }}
          >
            Reload the airways
          </button>
        </p>
      ) : (
        <p role="status">Loading the airways…</p>
      )}
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}

/** The module's scope view alone: no map, and no readout that names an airway. */
function Scene({
  pane,
  root,
  ready,
  onStatus,
}: {
  pane: ScopePaneProps
  root: HTMLDivElement | null
  ready: boolean
  onStatus: (status: SceneStatus) => void
}) {
  const playback = useScopePlayback(pane, root, ready)
  return (
    <ScopeScene
      {...pane}
      visible={playback.visible}
      onStatus={onStatus}
      presentation={{ state: pane.state, suctionTravel: 0 }}
    />
  )
}
