import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, RotateCw, CheckCircle2 } from 'lucide-react'
import type { Challenge } from './catalog'
import type { Action } from './activity'

export type ExampleProps = {
  item: Challenge
  index: 0 | 1
  locale: string
  another: () => void
  track: (action: Action) => void
}

export function Retry({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="space-y-3 rounded-xl border p-4">
      <p>The example could not load. Please try again.</p>
      <button
        type="button"
        className="min-h-11 rounded-lg border px-4 font-semibold"
        onClick={retry}
      >
        Retry
      </button>
    </div>
  )
}

type Choice = { id: string; label: string; rationale?: string }
type ExerciseProps = ExampleProps & {
  prompt: string
  context?: string
  choices?: readonly Choice[]
  answer?: string
  explanation?: ReactNode
  visual: (revealed: boolean, choose: (id: string) => void, choice?: string) => ReactNode
  lesson: string
  // Images must be decoded before the learner can answer or we count the explanation.
  images?: (revealed: boolean) => number
}

export function Exercise({
  index,
  locale,
  another,
  track,
  prompt,
  context,
  choices,
  answer,
  explanation,
  visual,
  lesson,
  images,
}: ExerciseProps) {
  const [choice, select] = useState<string>()
  const [loaded, setLoaded] = useState(0)
  const [failed, setFailed] = useState(false)
  const revealed = choice !== undefined
  const ready = loaded >= (images?.(revealed) ?? 0)
  const result = useRef<HTMLDivElement>(null)
  const selected = choices?.find((c) => c.id === choice)
  const key = choices?.find((c) => c.id === answer)
  useEffect(() => {
    if (!failed && ready && revealed) {
      result.current?.focus({ preventScroll: true })
      result.current?.scrollIntoView({ block: 'nearest' })
      if (index === 0) track('explanation')
    }
  }, [ready, failed, revealed, index, track])
  if (failed) throw new Error('Teaching image unavailable')
  function choose(value: string) {
    if (!ready || revealed) return
    select(value)
  }
  return (
    <div className="space-y-4">
      {context && <p className="text-base leading-relaxed">{context}</p>}
      <h2 className="text-xl font-semibold leading-snug" id="decision">
        {prompt}
      </h2>
      <div
        onErrorCapture={() => setFailed(true)}
        onLoadCapture={(event) => {
          if (event.target instanceof HTMLImageElement) setLoaded((n) => n + 1)
        }}
        inert={!ready && !revealed}
      >
        {visual(revealed, choose, choice)}
      </div>
      {!ready && <p role="status">Loading images…</p>}
      {!revealed && (
        <div className="space-y-2">
          {choices && (
            <div role="group" aria-labelledby="decision" className="grid gap-2 sm:grid-cols-2">
              {choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  disabled={!ready}
                  onClick={() => choose(c.id)}
                  className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-3 text-left font-medium text-slate-900 hover:border-teal-700 hover:bg-teal-50 focus-visible:ring-2 focus-visible:ring-teal-600 disabled:opacity-50"
                >
                  {c.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            disabled={!ready}
            onClick={() => choose('')}
            className="min-h-11 font-medium text-teal-800 underline underline-offset-4"
          >
            Show explanation
          </button>
        </div>
      )}
      {revealed && ready && (
        <div className="space-y-4">
          <div
            ref={result}
            tabIndex={-1}
            className="space-y-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-teal-950 outline-offset-2"
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <CheckCircle2 aria-hidden size={18} />
              {index ? 'Example complete' : 'Challenge complete'}
            </p>
            {selected && selected.id !== answer && (
              <p>
                You chose {selected.label}. {selected.rationale}
              </p>
            )}
            {key && <h3 className="text-lg font-bold">{key.label}</h3>}
            {explanation}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {index === 0 && (
              <button
                type="button"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-blue-950 px-4 font-semibold text-white hover:bg-blue-900"
                onClick={another}
              >
                <RotateCw aria-hidden size={17} />
                Try another
              </button>
            )}
            <a
              href={'/' + locale + lesson}
              onClick={() => track('lesson')}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-300 px-4 font-semibold hover:bg-slate-100"
            >
              Learn more <ArrowRight aria-hidden size={17} />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
