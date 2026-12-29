'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  CircleDot,
  Eye,
  Monitor,
  RotateCcw,
  RotateCw,
  Timer,
} from 'lucide-react'
import { challengeLesson, type ScreenNeed } from '../catalog'
import { useFollowUp } from './followUp'
import { screenMinimumPx, screenWords } from './screen'
import type { ChallengeProps, ChallengeTask, DebriefRow } from './types'

/* ------------------------------------------------------------------ *
 * Time
 * ------------------------------------------------------------------ */

/** Whole seconds since the run started, frozen once `running` turns false. */
export function useElapsed(running: boolean, restartKey: unknown = 0) {
  const [seconds, setSeconds] = useState(0)
  const startedAt = useRef<number | null>(null)
  useEffect(() => {
    startedAt.current = null
    setSeconds(0)
  }, [restartKey])
  useEffect(() => {
    if (!running) return
    if (startedAt.current === null) startedAt.current = Date.now() - seconds * 1000
    const timer = window.setInterval(() => {
      setSeconds(Math.floor((Date.now() - (startedAt.current ?? Date.now())) / 1000))
    }, 500)
    return () => window.clearInterval(timer)
    // `seconds` is read once to resume from a pause; it must not restart the interval.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, restartKey])
  return seconds
}

export function formatDuration(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  const m = Math.floor(s / 60)
  return m ? `${m} min ${String(s % 60).padStart(2, '0')} s` : `${s} s`
}

/* ------------------------------------------------------------------ *
 * Screen size
 * ------------------------------------------------------------------ */

export { screenMinimumPx, screenWords }

/**
 * A full simulator below the width it was built for. The learner is told why and may go on: the
 * simulator still runs, it is only cramped.
 */
export function ScreenGate({ need, children }: { need: ScreenNeed; children: ReactNode }) {
  const [narrow, setNarrow] = useState<boolean | null>(null)
  const [override, setOverride] = useState(false)
  useEffect(() => {
    const query = window.matchMedia(`(max-width: ${screenMinimumPx[need] - 1}px)`)
    const update = () => setNarrow(screenMinimumPx[need] > 0 && query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [need])
  if (narrow === null) return null
  if (!narrow || override) return <>{children}</>
  return (
    <div className="space-y-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950">
      <p className="flex items-center gap-2 font-semibold">
        <Monitor size={18} aria-hidden />
        This challenge uses the module’s full console
      </p>
      <p>
        It needs a wider screen than this one: open the link on a tablet or computer. Copy it below,
        or continue here with a cramped view.
      </p>
      <button
        type="button"
        className="min-h-11 rounded-lg border border-amber-400 bg-white px-4 font-semibold"
        onClick={() => setOverride(true)}
      >
        Continue on this screen
      </button>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Layout
 * ------------------------------------------------------------------ */

/**
 * Text on the left, the simulator and its controls on the right, both on one screen. Below the
 * large breakpoint the text stacks on top. The visual column holds still while the text scrolls.
 */
export function ChallengeLayout({
  text,
  visual,
  wideVisual = false,
}: {
  text: ReactNode
  visual: ReactNode
  /** Give the simulator more of the row (consoles that need the width). */
  wideVisual?: boolean
}) {
  return (
    <div
      className={
        'grid items-start gap-5 ' +
        (wideVisual
          ? 'lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]'
          : 'lg:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]')
      }
    >
      <div className="min-w-0 space-y-4" data-challenge-text>
        {text}
      </div>
      <div
        className="min-w-0 lg:sticky lg:top-[calc(var(--challenge-top,0px)+0.75rem)]"
        data-challenge-visual
      >
        {visual}
      </div>
    </div>
  )
}

export function Brief({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-[0.95rem] leading-relaxed text-slate-800">
      {children}
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

export function TaskList({
  tasks,
  elapsed,
  note,
  onReveal,
  revealLabel = 'Show me the expert path',
}: {
  tasks: readonly ChallengeTask[]
  elapsed?: number
  /** What the simulator said about the last action, beside the tasks it belongs to. */
  note?: ReactNode
  onReveal?: () => void
  revealLabel?: string
}) {
  const current = tasks.findIndex((task) => !task.done)
  const done = tasks.filter((task) => task.done).length
  return (
    <section aria-labelledby="challenge-tasks" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="challenge-tasks" className="text-lg font-bold">
          Your task
        </h2>
        <p className="flex items-center gap-3 text-sm text-slate-600">
          <span role="status">
            {done} of {tasks.length} done
          </span>
          {elapsed !== undefined && (
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Timer size={15} aria-hidden />
              {formatDuration(elapsed)}
            </span>
          )}
        </p>
      </div>
      <ol className="space-y-2">
        {tasks.map((task, index) => {
          const Icon = task.done ? CheckCircle2 : index === current ? CircleDot : Circle
          return (
            <li
              key={task.id}
              data-task={task.id}
              data-done={task.done}
              aria-current={index === current ? 'step' : undefined}
              className={
                'flex gap-2.5 rounded-lg border px-3 py-2 ' +
                (task.done
                  ? 'border-teal-200 bg-teal-50 text-teal-950'
                  : index === current
                    ? 'border-blue-300 bg-white text-slate-950 shadow-sm'
                    : 'border-slate-200 bg-white text-slate-500')
              }
            >
              <Icon
                aria-hidden
                size={19}
                className={
                  'mt-0.5 shrink-0 ' +
                  (task.done ? 'text-teal-700' : index === current ? 'text-blue-700' : '')
                }
              />
              <div className="min-w-0">
                <p className="font-medium">
                  {task.label}
                  <span className="sr-only">{task.done ? ' (done)' : ''}</span>
                </p>
                {task.detail && index === current && (
                  <p className="mt-0.5 text-sm text-slate-600">{task.detail}</p>
                )}
              </div>
            </li>
          )
        })}
      </ol>
      {note ? (
        <div
          role="status"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          {note}
        </div>
      ) : null}
      {onReveal && (
        <button
          type="button"
          onClick={onReveal}
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-slate-700 underline underline-offset-4 hover:text-slate-950"
        >
          <Eye size={16} aria-hidden />
          {revealLabel}
        </button>
      )}
    </section>
  )
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

/**
 * What happened, beside what the task asked, then the teaching. Reaching it is what the pilot
 * counts as finishing a challenge.
 */
export function Debrief({
  heading,
  summary,
  rows,
  children,
  props,
  restart,
}: {
  heading: string
  summary?: ReactNode
  rows: readonly DebriefRow[]
  /** The teaching: why the expert path is the expert path. */
  children?: ReactNode
  props: ChallengeProps
  restart?: () => void
}) {
  const { item, locale, variant, track, nextVariant } = props
  const renderFollowUp = useFollowUp()
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    track('explanation')
    ref.current?.focus({ preventScroll: true })
    ref.current?.scrollIntoView({ block: 'nearest' })
  }, [track])
  return (
    <section
      ref={ref}
      tabIndex={-1}
      aria-labelledby="challenge-debrief"
      data-challenge-debrief
      className="space-y-4 rounded-xl border border-teal-200 bg-white p-4 shadow-sm outline-offset-2"
    >
      <div className="space-y-1">
        <h2 id="challenge-debrief" className="text-xl font-bold text-teal-950">
          {heading}
        </h2>
        {summary ? <div className="text-slate-700">{summary}</div> : null}
      </div>
      {rows.length > 0 && (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-200">
          {rows.map((row) => (
            <li key={row.label} className="flex gap-2.5 px-3 py-2.5" data-debrief-row={row.label}>
              {row.met ? (
                <CheckCircle2 aria-hidden size={19} className="mt-0.5 shrink-0 text-teal-700" />
              ) : (
                <AlertTriangle aria-hidden size={19} className="mt-0.5 shrink-0 text-amber-600" />
              )}
              <div className="min-w-0 space-y-0.5 text-sm">
                <p className="font-semibold text-slate-950">
                  {row.label}
                  <span className="sr-only">{row.met ? ': as asked.' : ': differs.'}</span>
                </p>
                <p className="text-slate-800">
                  <span className="font-medium">You: </span>
                  {row.yours}
                </p>
                {!row.met && (
                  <p className="text-slate-700">
                    <span className="font-medium">Expert path: </span>
                    {row.expected}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      {children ? (
        <div className="space-y-2 text-[0.95rem] leading-relaxed text-slate-800">{children}</div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3 pt-1">
        {nextVariant && (
          <button
            type="button"
            onClick={nextVariant}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-950 px-4 font-semibold text-white hover:bg-blue-900"
          >
            <RotateCw aria-hidden size={17} />
            Try another case
          </button>
        )}
        {restart && (
          <button
            type="button"
            onClick={restart}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 font-semibold hover:bg-slate-100"
          >
            <RotateCcw aria-hidden size={17} />
            Start over
          </button>
        )}
        {renderFollowUp ? null : (
          <a
            href={'/' + locale + challengeLesson(item, variant)}
            onClick={() => track('lesson')}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 font-semibold hover:bg-slate-100"
          >
            Learn more <ArrowRight aria-hidden size={17} />
          </a>
        )}
      </div>
      {renderFollowUp?.({ challenge: props, rows })}
    </section>
  )
}
