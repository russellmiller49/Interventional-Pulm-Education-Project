'use client'

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import ScopeScene from '@/features/bronchoscopy-foundations/components/scope/ScopeScene'
import { ScopeDock } from '@/features/bronchoscopy-foundations/components/scope/ScopeDock'
import {
  HELD_INTERVAL_MS,
  SCOPE_KEY_MAP,
  heldKeyCommand,
  scopeKeyCommand,
  scopeKeyboardHint,
} from '@/features/bronchoscopy-foundations/components/scope/scopeKeyMap'
import { PATIENT_TICK_LEGEND } from '@/features/bronchoscopy-foundations/components/scope/scopeSceneModel'
import type {
  AirwayLabel,
  ScopeCommand,
  ScopeInputMode,
  ScopePaneProps,
  ScopeViewSpec,
} from '@/features/bronchoscopy-foundations/components/scope/types'
import { useScopePlayback } from '@/features/bronchoscopy-foundations/components/scope/useScopePlayback'
import { loadStageScopeCase } from '@/features/bronchoscopy-foundations/components/stage/scopeCaseLoader'
import { scopeLocationCaption } from '@/features/bronchoscopy-foundations/engine/scope/scopeCaption'
import type { ScopeCase } from '@/features/bronchoscopy-foundations/engine/scope/scopeCase'
import { isForkWaitMessage } from '@/features/bronchoscopy-foundations/engine/scope/scopeMessages'
import type { ScopeRuntimeState } from '@/features/bronchoscopy-foundations/engine/scope/scopeRuntime'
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
  allTargetsNamed,
  driveCommand,
  driveDebrief,
  driveStart,
  driveTasks,
  driveTeaching,
  driveView,
  emptyRun,
  expertSteps,
  nameTip,
  patients,
  pickerGroups,
  type DriveRun,
  type DriveVariant,
} from './logic'

type SceneStatus = 'loading' | 'ready' | 'failed'

/**
 * The module's scope view and its control dock, without the airway map, the region strip or any
 * readout that names an airway: those would answer the challenge. The pieces are the ones the
 * lesson's own pane (`ScopeScenePane`) puts together, with the same keyboard and the same rule
 * that nothing moves until the 3D view has drawn.
 */
function DriveScope({
  view,
  state,
  onCommand,
  status,
  onStatus,
  namesShown,
  children,
}: {
  view: ScopeViewSpec
  state: ScopeRuntimeState
  onCommand: (command: ScopeCommand, inputMode: ScopeInputMode) => void
  status: SceneStatus
  onStatus: (status: SceneStatus) => void
  namesShown: boolean
  children: ReactNode
}) {
  const [root, setRoot] = useState<HTMLDivElement | null>(null)
  const ready = status === 'ready'
  const pane: ScopePaneProps = {
    view,
    state,
    map: null,
    onCommand,
    // Reset is not among this view's controls; Start over in the debrief begins again.
    onReset: () => {},
    controlsEnabled: ready,
    goals: [],
    caption: '',
    plain: true,
    // After the debrief the opening names are drawn for reference: they send nothing to the scope.
    referenceLabels: namesShown ? { on: true, used: true, onToggle: () => {} } : undefined,
  }
  const playback = useScopePlayback(pane, root, ready)
  const lastMove = useRef(0)
  const keyboard = (event: KeyboardEvent) => {
    if (!ready || event.altKey || event.metaKey || event.ctrlKey) return
    const target = event.target as HTMLElement
    if (target.closest('input, select, textarea, button, [contenteditable="true"]')) return
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key
    const control = SCOPE_KEY_MAP[key]
    if (!control || !view.controls.includes(control)) return
    const command = scopeKeyCommand(key, state)
    if (!command) return
    event.preventDefault()
    const now = performance.now()
    if (event.repeat) {
      if (command.type !== 'advance' && command.type !== 'rotate' && command.type !== 'deflect')
        return
      if (now - lastMove.current < HELD_INTERVAL_MS) return
      if (command.type === 'advance' && command.mm > 0 && isForkWaitMessage(state.message)) return
      lastMove.current = now
      onCommand(heldKeyCommand(command), 'keyboard')
      return
    }
    lastMove.current = now
    onCommand(command, 'keyboard')
  }
  const keys = scopeKeyboardHint(view.controls)
  return (
    <div
      className="grid items-start gap-3 xl:grid-cols-[minmax(0,1.45fr)_minmax(16rem,1fr)]"
      tabIndex={0}
      onKeyDown={keyboard}
      aria-label="Interactive scope workspace"
    >
      <div ref={setRoot} className="min-w-0 space-y-2" data-drive-scope={status}>
        <ScopeScene
          {...pane}
          visible={playback.visible}
          onStatus={onStatus}
          presentation={{ state, suctionTravel: 0 }}
        />
        <p className={sim.note}>{PATIENT_TICK_LEGEND}</p>
        {namesShown ? (
          <p className={sim.note} data-drive-location>
            Where the tip is now: {scopeLocationCaption(state)}
          </p>
        ) : null}
      </div>
      <div className="grid min-w-0 content-start gap-3">
        {status === 'loading' ? (
          <p className={sim.note} role="status">
            The 3D view is still loading. The controls open once it has drawn.
          </p>
        ) : null}
        <ScopeDock {...pane} needsStep={false} />
        {keys ? <p className={sim.note}>{keys}</p> : null}
        {children}
        <p className={sim.note}>{view.boundary}</p>
      </div>
    </div>
  )
}

export default function DriveWithoutLabels(props: ChallengeProps) {
  const variant = props.variant as DriveVariant
  const patient = patients[variant]
  const view = useMemo(() => driveView(variant), [variant])
  const [scopeCase, setScopeCase] = useState<ScopeCase | null>(null)
  const [caseFailed, setCaseFailed] = useState(false)
  const [caseAttempt, setCaseAttempt] = useState(0)
  const [scope, setScope] = useState<ScopeRuntimeState | null>(null)
  const [status, setStatus] = useState<SceneStatus>('loading')
  const [run, setRun] = useState<DriveRun>(emptyRun)
  const [note, setNote] = useState<string | null>(null)
  const [revealed, setRevealed] = useState(false)
  /** The scope and the run as they stood when the challenge ended; the debrief reads these. */
  const [final, setFinal] = useState<{ state: ScopeRuntimeState; run: DriveRun } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const finished = final !== null
  const elapsed = useElapsed(scope !== null && status === 'ready' && !finished, attempt)

  useEffect(() => {
    let cancelled = false
    loadStageScopeCase(view.profile).then(
      (loaded) => {
        if (cancelled) return
        setScopeCase(loaded)
        setScope((current) => current ?? driveStart(variant, loaded))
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
      setScope((current) =>
        current ? driveCommand(variant, current, command, inputMode, scopeCase) : current,
      )
    },
    [scopeCase, variant],
  )

  // A note is about the airway it was given in, so it clears when the tip moves to another.
  const where = scope ? `${scope.place}:${scope.location.label ?? ''}` : ''
  const [noteKey, setNoteKey] = useState(where)
  if (noteKey !== where) {
    setNoteKey(where)
    setNote(null)
  }

  const tasks = useMemo(() => driveTasks(variant, run), [variant, run])

  function name(label: AirwayLabel) {
    if (!scope || finished) return
    const outcome = nameTip(variant, scope, run, label, elapsed)
    setRun(outcome.run)
    setNote(outcome.note)
    if (allTargetsNamed(variant, outcome.run)) setFinal({ state: scope, run: outcome.run })
  }

  function reveal() {
    if (!scope) return
    setRevealed(true)
    setFinal({ state: scope, run })
  }

  function restart() {
    if (scopeCase) setScope(driveStart(variant, scopeCase))
    setRun(emptyRun)
    setNote(null)
    setRevealed(false)
    setFinal(null)
    setAttempt((n) => n + 1)
  }

  const rows = final ? driveDebrief(variant, final.state, final.run, revealed) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {final ? (
        <Debrief
          props={props}
          restart={restart}
          heading={revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
          summary={
            revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                {patient.targets.map((target, index) => (
                  <li key={target.label}>
                    <strong>{target.label}. </strong>
                    {expertSteps(variant, index).join(' ')}
                  </li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : rows}
        >
          {driveTeaching(variant).map((block) => (
            <p key={block.heading}>
              <strong>{block.heading}. </strong>
              {block.body}
            </p>
          ))}
          <p>The opening names are on in the scope view now. Drive on to see each segment named.</p>
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={note}
          onReveal={scope ? reveal : undefined}
        />
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} data-drive-challenge={variant}>
      {scope ? (
        <DriveScope
          view={view}
          state={scope}
          onCommand={send}
          status={status}
          onStatus={setStatus}
          namesShown={finished}
        >
          {finished ? null : (
            <fieldset className={sim.group} disabled={status !== 'ready'} data-drive-picker>
              <legend>Where is the tip?</legend>
              {pickerGroups(variant).map((group) => (
                <div key={group.heading} className={sim.row}>
                  <span className="w-full text-[0.8rem] text-[var(--muted)]">{group.heading}</span>
                  {group.labels.map((label) => (
                    <button
                      key={label}
                      type="button"
                      className={sim.button}
                      data-segment={label}
                      onClick={() => name(label)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              ))}
              <p className={sim.note}>
                Choose the segment the tip is inside. Every name you give is kept.
              </p>
            </fieldset>
          )}
        </DriveScope>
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
