'use client'

import { useCallback, useEffect, useId, useMemo, useState, type CSSProperties } from 'react'
import { DTSImage, MPR } from '@/features/peripheral-imaging/components/Diagrams'
import { SamplingScene3D } from '@/features/peripheral-imaging/components/Scene3D'
import { Monitor } from '@/features/peripheral-imaging/components/suite/Monitor'
import type { Point3 } from '@/features/peripheral-imaging/lib/physics'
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
  CALL_QUESTION,
  CONTROLS,
  PLANE_KEYS,
  RELATIONS,
  SHIFT_LABELS,
  SHIFT_LIMIT,
  act,
  actionNote,
  callOpen,
  needlePath,
  patients,
  planesStale,
  spinOpen,
  tipNow,
  tipOnPlanes,
  toolComplete,
  toolDebrief,
  toolStart,
  toolTasks,
  windowPlanes,
  type PlaneKey,
  type Planes,
  type ToolAction,
  type ToolVariant,
} from './logic'

type View = 'fluoro' | 'dts' | 'cbct'

const VIEW_LABELS: Record<View, string> = {
  fluoro: 'Fluoroscopy',
  dts: 'Tomosynthesis',
  cbct: 'Cone-beam CT',
}
const PLANE_NAMES: Record<PlaneKey, 'Axial' | 'Coronal' | 'Sagittal'> = {
  axial: 'Axial',
  coronal: 'Coronal',
  sagittal: 'Sagittal',
}
/** The monitor is square and sized from its height, so the image and its controls share a screen. */
const MONITOR_SIZE = {
  '--suite-display-height': 'clamp(260px, calc(100dvh - 21rem), 460px)',
  width: 'var(--suite-display-height)',
  maxWidth: '100%',
} as CSSProperties

const signed = (value: number, unit: string) => `${value > 0 ? '+' : ''}${value}${unit}`
const noSource = () => {}

/** A slider in the console's own colors: the course's is drawn for a light card. */
function Range({
  label,
  value,
  min,
  max,
  step = 1,
  unit,
  plus = false,
  hint,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit: string
  plus?: boolean
  hint?: string
  onChange: (value: number) => void
}) {
  const id = useId()
  const shown = plus ? signed(value, unit) : `${value}${unit}`
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} aria-hidden="true" className="shrink-0 font-semibold tabular-nums">
          {shown}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="block h-7 w-full cursor-pointer"
        style={{ accentColor: 'var(--cyan-bright)' }}
      />
      {hint && <p className={sim.note}>{hint}</p>}
    </div>
  )
}

/** The course's three planes through one needle position. */
function PlaneRow({
  tip,
  planes,
  slab,
  onPlane,
}: {
  tip: Point3
  planes: Planes
  slab: boolean
  onPlane?: (key: PlaneKey, value: number) => void
}) {
  return (
    <div className="grid grid-cols-3 gap-3">
      {PLANE_KEYS.map((key) => (
        <div key={key} className="min-w-0 space-y-1" data-plane={key}>
          <MPR plane={PLANE_NAMES[key]} position={planes[key]} tip={tip} slab={slab} />
          {onPlane && (
            <Range
              {...CONTROLS[key]}
              plus
              value={planes[key]}
              onChange={(value) => onPlane(key, value)}
            />
          )}
        </div>
      ))}
    </div>
  )
}

export default function ToolInLesion(props: ChallengeProps) {
  const variant = props.variant as ToolVariant
  const patient = patients[variant]
  const [attempt, setAttempt] = useState(0)
  const [run, setRun] = useState(toolStart)
  const [revealed, setRevealed] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [view, setView] = useState<View>('fluoro')
  /** Afterward: the needle as it was found, or as it was recorded. */
  const [after, setAfter] = useState<'found' | 'end'>('end')

  const finished = revealed || toolComplete(run)
  const elapsed = useElapsed(!finished, attempt)
  const tasks = useMemo(() => toolTasks(variant, run), [variant, run])
  const tip = useMemo(() => tipNow(variant, run), [variant, run])
  const spunTip = tipOnPlanes(variant, run)
  const stale = planesStale(run)
  const canSpin = spinOpen(variant, run)

  const pose = useMemo(() => ({ orbit: run.orbit, tilt: 0 }), [run.orbit])
  const needle = useMemo(() => needlePath(tip), [tip])

  function use(action: ToolAction) {
    if (finished) return
    const next = act(variant, run, action)
    const message = actionNote(variant, run, next, action)
    setRun(next)
    // A move answers the last note; scrolling and turning leave it on screen until there is a new one.
    if (message || action.type === 'shift') setNote(message)
  }

  // Development only: the needle, the planes and the tasks, for a check in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    Object.assign(window, { __toolInLesion: { variant, run, tip, tasks, patient } })
    return () => {
      delete (window as { __toolInLesion?: unknown }).__toolInLesion
    }
  }, [variant, run, tip, tasks, patient])

  function restart() {
    setRun(toolStart)
    setRevealed(false)
    setNote(null)
    setView('fluoro')
    setAfter('end')
    setAttempt((n) => n + 1)
  }

  const arrive = useCallback(
    (element: HTMLElement | null) =>
      element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
    [],
  )

  const rows = finished ? toolDebrief(variant, run) : []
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
          {callOpen(variant, run) && (
            <fieldset
              ref={arrive}
              className="space-y-3 rounded-xl border border-blue-300 bg-white p-4 shadow-sm"
              data-tool-call
            >
              <legend className="px-1 font-semibold text-slate-950">{CALL_QUESTION}</legend>
              <div className="grid gap-2">
                {RELATIONS.map((relation) => (
                  <button
                    key={relation.id}
                    type="button"
                    data-choice={relation.id}
                    onClick={() => use({ type: 'call', relation: relation.id })}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-left font-medium text-slate-900 hover:border-blue-500 hover:bg-blue-50"
                  >
                    {relation.text}
                  </button>
                ))}
              </div>
            </fieldset>
          )}
        </>
      )}
    </>
  )

  const redirect = run.call !== null && (
    <fieldset className={sim.group} data-tool-redirect>
      <legend>Redirect the needle, from where it was found</legend>
      <div className={view === 'cbct' ? 'grid gap-4 sm:grid-cols-3' : 'grid gap-2'}>
        {SHIFT_LABELS.map((label, index) => (
          <Range
            key={label}
            label={label}
            value={run.shift[index]}
            min={-SHIFT_LIMIT}
            max={SHIFT_LIMIT}
            unit=" mm"
            plus
            onChange={(value) => use({ type: 'shift', axis: index as 0 | 1 | 2, value })}
          />
        ))}
      </div>
      <p className={sim.note}>
        Fluoroscopy follows the needle. The cone-beam planes change only with a new spin.
      </p>
    </fieldset>
  )

  const spinButton = (
    <button
      type="button"
      className={sim.button}
      disabled={!canSpin}
      onClick={() => {
        use({ type: 'spin' })
        setView('cbct')
      }}
      data-tool-spin
    >
      {run.spins ? 'Take a new spin' : 'Take a cone-beam spin'}
    </button>
  )

  const views: readonly View[] =
    patient.first === 'dts' ? ['fluoro', 'dts', 'cbct'] : ['fluoro', 'cbct']
  const endTip: Point3 = revealed
    ? [
        patient.tip[0] + patient.move[0],
        patient.tip[1] + patient.move[1],
        patient.tip[2] + patient.move[2],
      ]
    : tip
  const shownTip = after === 'found' ? patient.tip : endTip

  const visual = finished ? (
    <div className={sim.dark} data-tool-in-lesion={variant} data-tool-review={after}>
      <div className={sim.row}>
        <button
          type="button"
          className={sim.button}
          aria-pressed={after === 'found'}
          onClick={() => setAfter('found')}
        >
          As it was found
        </button>
        <button
          type="button"
          className={sim.button}
          aria-pressed={after === 'end'}
          onClick={() => setAfter('end')}
        >
          {revealed ? 'As the expert leaves it' : 'As you recorded it'}
        </button>
        <p className={sim.note}>The nodule, the needle and its window, and the thin planes.</p>
      </div>
      <SamplingScene3D tip={shownTip} />
      <PlaneRow tip={shownTip} planes={windowPlanes(shownTip)} slab={false} />
    </div>
  ) : (
    <div className={sim.dark} data-tool-in-lesion={variant}>
      <div className={sim.row} role="group" aria-label="Images">
        {views.map((id) => (
          <button
            key={id}
            type="button"
            className={sim.button}
            aria-pressed={view === id}
            style={view === id ? { borderColor: 'var(--cyan-bright)' } : undefined}
            onClick={() => setView(id)}
          >
            {VIEW_LABELS[id]}
          </button>
        ))}
      </div>

      {/* The projection keeps its renderer while another image is on screen. */}
      <div hidden={view !== 'fluoro'} data-tool-view="fluoro">
        <div className="grid items-start gap-4 md:grid-cols-[auto_minmax(14rem,1fr)]">
          <div style={MONITOR_SIZE} className="min-w-0">
            <Monitor
              pose={pose}
              depth={0}
              onSource={noSource}
              zoom={1.5}
              showTool={false}
              catheter={needle}
            />
          </div>
          <div className="grid min-w-0 gap-3">
            <Range
              {...CONTROLS.orbit}
              plus
              value={run.orbit}
              onChange={(orbit) => use({ type: 'turn', orbit })}
            />
            <p className={sim.note}>
              Dashed outline: the nodule. White line: the needle, with a dot at its tip.
            </p>
            {view === 'fluoro' && redirect}
            {run.call !== null && <div className={sim.row}>{spinButton}</div>}
          </div>
        </div>
      </div>

      {view === 'dts' && (
        <div
          className="grid items-start gap-4 md:grid-cols-[minmax(0,24rem)_minmax(14rem,1fr)]"
          data-tool-view="dts"
        >
          <div className="min-w-0 [&_figcaption]:!text-slate-300">
            <DTSImage sweep={run.arc} plane={run.dtsPlane} />
          </div>
          <div className="grid min-w-0 gap-3">
            <Range
              {...CONTROLS.arc}
              value={run.arc}
              onChange={(arc) => use({ type: 'arc', arc })}
            />
            <Range
              {...CONTROLS.dtsPlane}
              plus
              value={run.dtsPlane}
              hint="Minus is toward the back, plus toward the front."
              onChange={(plane) => use({ type: 'dts-plane', plane })}
            />
            {run.call === null ? (
              <div className={sim.row}>
                <button
                  type="button"
                  className={sim.button}
                  onClick={() => use({ type: 'mark', mark: 'tool' })}
                >
                  Needle is sharpest here
                </button>
                <button
                  type="button"
                  className={sim.button}
                  onClick={() => use({ type: 'mark', mark: 'lesion' })}
                >
                  Nodule is sharpest here
                </button>
              </div>
            ) : (
              <p className={sim.note}>This sweep shows the needle as it was found.</p>
            )}
            <p className={sim.note} data-tool-marks>
              Needle: {run.marks.tool ? signed(run.marks.tool.plane, ' mm') : 'not marked'}. Nodule:{' '}
              {run.marks.lesion ? signed(run.marks.lesion.plane, ' mm') : 'not marked'}.
            </p>
            {redirect}
          </div>
        </div>
      )}

      {view === 'cbct' && (
        <div className="grid min-w-0 gap-3" data-tool-view="cbct">
          <div className={sim.row}>
            {spinButton}
            {spunTip && (
              <button
                type="button"
                className={sim.button}
                aria-pressed={run.slab}
                onClick={() => use({ type: 'slab', on: !run.slab })}
                data-tool-slab
              >
                Thick slab: {run.slab ? 'on' : 'off'}
              </button>
            )}
            {spunTip && run.call !== null && (
              <button
                type="button"
                className={sim.button}
                onClick={() => use({ type: 'record' })}
                data-tool-record
              >
                Record: window in the nodule
              </button>
            )}
          </div>
          {spunTip ? (
            <>
              {stale && (
                <p className="m-0 font-semibold" style={{ color: 'var(--amber)' }} data-tool-stale>
                  The needle has moved since this spin.
                </p>
              )}
              <PlaneRow
                tip={spunTip}
                planes={run.planes}
                slab={run.slab}
                onPlane={(key, value) => use({ type: 'plane', key, value })}
              />
              <p className={sim.note}>
                Gold outline: the nodule. White: the needle. Green: its side-cutting window.
              </p>
            </>
          ) : (
            <p className={sim.note}>
              {canSpin
                ? 'No spin yet.'
                : 'The spin is kept for after your call, to confirm where the needle ends up.'}
            </p>
          )}
          {redirect}
        </div>
      )}
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
