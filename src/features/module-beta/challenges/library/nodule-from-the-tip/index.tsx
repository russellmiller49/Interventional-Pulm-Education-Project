'use client'

import { useCallback, useMemo, useState, type CSSProperties } from 'react'
import { ArrowRight } from 'lucide-react'
import { DrillAxialFigure } from '@/features/peripheral-imaging/components/figures/DrillAxialFigure'
import { ImagingSuitePane } from '@/features/peripheral-imaging/components/suite/ImagingSuitePane'
import {
  AIRWAY_DRILL,
  airwayDrillValues,
  airwayDrillView,
  drillDebrief,
} from '@/features/peripheral-imaging/content/airwayDrill'
import {
  DRILL_ORBIT_LIMIT,
  type DrillDepth,
  type DrillSide,
} from '@/features/peripheral-imaging/lib/airwayDrill'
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
  BRIEF,
  BRONCHI_DRAWN_NOTE,
  DEPTH_LABELS,
  FINAL_CALL_QUESTION,
  HEART_SPINE_RULE,
  ORIENTATION_TEACHING,
  PARALLAX_TEACHING,
  PLACE_QUESTION,
  POSITION_COUNT,
  SIDE_LABELS,
  UI,
  WITHDRAWALS,
  WITHDRAWAL_LABELS,
  answerOf,
  canPlace,
  currentPosition,
  debriefFocus,
  expertPath,
  finalCallOpen,
  nextPosition,
  noduleComplete,
  noduleDebrief,
  noduleStart,
  noduleTasks,
  obliqueNote,
  placeNodule,
  placementNote,
  positionsFor,
  turnCarm,
  withdrawTo,
  type NoduleVariant,
  type Withdrawal,
} from './logic'

/**
 * The palette tokens the imaging suite reads from the course's module shell
 * (`peripheral-imaging-module.module.css`) that `sim.dark` does not carry. Without `--panel-3` the
 * suite's buttons fall back to a near-white fill under light text.
 */
const SUITE_TOKENS = {
  '--panel-3': '#1f4249',
  '--cyan': '#36c3ca',
  '--surface-base': '#061519',
} as CSSProperties

/** The site's light-theme muted text, for the course's axial figure on the light debrief card. */
const LIGHT_MUTED = { '--muted-foreground': '215 16% 47%' } as CSSProperties

const DEPTHS: readonly DrillDepth[] = ['anterior', 'posterior']
const SIDES: readonly DrillSide[] = ['medial', 'lateral']

const choiceClass = (selected: boolean) =>
  'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-[0.95rem] ' +
  (selected
    ? 'border-blue-600 bg-blue-50 font-medium text-blue-950'
    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400')
const primaryClass =
  'inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-950 px-4 font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50'

export default function NoduleFromTheTip(props: ChallengeProps) {
  const variant = props.variant as NoduleVariant
  const entries = useMemo(() => positionsFor(variant), [variant])
  const view = useMemo(() => airwayDrillView(), [])
  const [attempt, setAttempt] = useState(0)
  const [run, setRun] = useState(() => noduleStart(variant))
  const [revealed, setRevealed] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [depth, setDepth] = useState<DrillDepth | null>(null)
  const [side, setSide] = useState<DrillSide | null>(null)
  const [withdrawal, setWithdrawal] = useState<Withdrawal | null>(null)
  // After the run: which position the learner is looking back at, and the C-arm for it.
  const [reviewIndex, setReviewIndex] = useState<number | null>(null)
  const [reviewOrbit, setReviewOrbit] = useState(0)

  const finished = revealed || noduleComplete(run)
  const elapsed = useElapsed(!finished, attempt)
  const position = currentPosition(run)

  const shownIndex = finished ? (reviewIndex ?? debriefFocus(variant, run)) : run.index
  const entry = entries[shownIndex]
  const orbit = finished ? reviewOrbit : run.orbit
  // As in the course's drill, the bronchi over the nodule are drawn once a position is placed.
  const bronchiDrawn = finished || position.placed
  const lab = useMemo(
    () => ({ values: airwayDrillValues(entry, orbit, bronchiDrawn), events: [] }),
    [entry, orbit, bronchiDrawn],
  )

  function turn(angle: number) {
    if (finished) {
      setReviewOrbit(Math.max(-DRILL_ORBIT_LIMIT, Math.min(DRILL_ORBIT_LIMIT, angle)))
      return
    }
    const after = turnCarm(run, angle)
    const message = obliqueNote(currentPosition(run), currentPosition(after))
    setRun(after)
    if (message) setNote(message)
  }

  function place() {
    if (!depth || !side) return
    const { run: after, outcome } = placeNodule(variant, run, answerOf(depth, side))
    setRun(after)
    const message = placementNote(entries[run.index], outcome)
    setNote(outcome === 'placed' ? `${message} ${BRONCHI_DRAWN_NOTE}` : message)
  }

  function next() {
    setRun(nextPosition(run))
    setDepth(null)
    setSide(null)
    setNote(null)
  }

  function commitWithdrawal() {
    if (withdrawal) setRun(withdrawTo(run, withdrawal))
  }

  function restart() {
    setRun(noduleStart(variant))
    setRevealed(false)
    setNote(null)
    setDepth(null)
    setSide(null)
    setWithdrawal(null)
    setReviewIndex(null)
    setReviewOrbit(0)
    setAttempt((n) => n + 1)
  }

  // Each control appears below the tasks when its moment comes; bring it into view once, on arrival.
  const arrive = useCallback(
    (element: HTMLElement | null) =>
      element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    [],
  )

  const rows = finished ? noduleDebrief(variant, run) : []
  const met = rows.filter((row) => row.met).length
  const focus = drillDebrief(entry)

  const text = (
    <>
      <Brief>
        {BRIEF.map((line) => (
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
          rows={revealed ? [] : rows}
        >
          <p>
            <strong>{UI.parallaxHeading} </strong>
            {PARALLAX_TEACHING} {HEART_SPINE_RULE}
          </p>
          <p data-nodule-focus={shownIndex + 1}>
            <strong>{UI.focusHeading(shownIndex + 1)} </strong>
            {focus.side} {focus.depth}
          </p>
          <div style={LIGHT_MUTED}>
            <DrillAxialFigure entry={entry} />
          </div>
          <p>
            <strong>{ORIENTATION_TEACHING.title}. </strong>
            {ORIENTATION_TEACHING.body}
          </p>
        </Debrief>
      ) : (
        <>
          <TaskList
            tasks={noduleTasks(run)}
            elapsed={elapsed}
            note={note}
            onReveal={() => setRevealed(true)}
          />
          {canPlace(run) && (
            <fieldset
              ref={arrive}
              className="space-y-3 rounded-xl border border-blue-300 bg-white p-4 shadow-sm"
              data-nodule-place
            >
              <legend className="px-1 font-semibold text-slate-950">{PLACE_QUESTION}</legend>
              <div role="radiogroup" aria-label={UI.depth} className="grid gap-2 sm:grid-cols-2">
                {DEPTHS.map((value) => (
                  <label key={value} className={choiceClass(depth === value)}>
                    <input
                      type="radio"
                      name="nodule-depth"
                      value={value}
                      checked={depth === value}
                      onChange={() => setDepth(value)}
                    />
                    {DEPTH_LABELS[value]}
                  </label>
                ))}
              </div>
              <div role="radiogroup" aria-label={UI.side} className="grid gap-2 sm:grid-cols-2">
                {SIDES.map((value) => (
                  <label key={value} className={choiceClass(side === value)}>
                    <input
                      type="radio"
                      name="nodule-side"
                      value={value}
                      checked={side === value}
                      onChange={() => setSide(value)}
                    />
                    {SIDE_LABELS[value]}
                  </label>
                ))}
              </div>
              <button
                type="button"
                className={primaryClass}
                disabled={!depth || !side}
                onClick={place}
                data-nodule-commit
              >
                {UI.place} <ArrowRight aria-hidden size={17} />
              </button>
            </fieldset>
          )}
          {position.placed && run.index < POSITION_COUNT - 1 && (
            <button
              ref={arrive}
              type="button"
              className={primaryClass}
              onClick={next}
              data-nodule-next
            >
              {UI.next} <ArrowRight aria-hidden size={17} />
            </button>
          )}
          {finalCallOpen(run) && (
            <fieldset
              ref={arrive}
              className="space-y-3 rounded-xl border border-blue-300 bg-white p-4 shadow-sm"
              data-nodule-withdraw
            >
              <legend className="px-1 font-semibold text-slate-950">{FINAL_CALL_QUESTION}</legend>
              <div className="grid gap-2">
                {WITHDRAWALS.map((value) => (
                  <label key={value} className={choiceClass(withdrawal === value)}>
                    <input
                      type="radio"
                      name="nodule-withdraw"
                      value={value}
                      checked={withdrawal === value}
                      onChange={() => setWithdrawal(value)}
                    />
                    {WITHDRAWAL_LABELS[value]}
                  </label>
                ))}
              </div>
              <button
                type="button"
                className={primaryClass}
                disabled={!withdrawal}
                onClick={commitWithdrawal}
                data-nodule-commit-withdraw
              >
                {UI.withdraw} <ArrowRight aria-hidden size={17} />
              </button>
            </fieldset>
          )}
        </>
      )}
    </>
  )

  const visual = (
    <div className={sim.dark} style={SUITE_TOKENS} data-nodule-challenge>
      {finished ? (
        <fieldset className={sim.group}>
          <legend>{UI.lookAgain}</legend>
          <div className={sim.row}>
            {entries.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className={sim.button}
                aria-pressed={i === shownIndex}
                onClick={() => {
                  setReviewIndex(i)
                  setReviewOrbit(0)
                }}
              >
                {UI.positionButton(i + 1)}
              </button>
            ))}
          </div>
          <p className={sim.note}>{UI.lookAgainNote}</p>
        </fieldset>
      ) : (
        <p className="m-0 font-semibold" data-nodule-position={run.index + 1}>
          {UI.positionOf(run.index + 1)}
        </p>
      )}
      {/* Below 68rem the suite lays the image and its C-arm control side by side; wider, it keeps
          a column for the 3D view, which stays closed until the run is over. */}
      <div style={finished ? undefined : { maxWidth: '60rem' }}>
        {/* After the run the monitor keeps the frontal image it opened with as a baseline beside the
            current one. A fresh pane for each position looked at keeps that baseline the
            position's own; during the run the catheter moves without one. */}
        <ImagingSuitePane
          key={finished ? `review:${shownIndex}` : 'asked'}
          presentation="comparison"
          view={view}
          lab={lab}
          controlsEnabled
          independent={!finished}
          monitorSize="large"
          goals={[]}
          chainCaption=""
          onLabChange={(patch) => {
            if (typeof patch.drillOrbit === 'number') turn(patch.drillOrbit)
          }}
          onLabReset={() => turn(0)}
        />
      </div>
      <p className={sim.note} data-nodule-legend>
        {bronchiDrawn ? AIRWAY_DRILL.revealLegend : AIRWAY_DRILL.imageLegend}
      </p>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} />
}
