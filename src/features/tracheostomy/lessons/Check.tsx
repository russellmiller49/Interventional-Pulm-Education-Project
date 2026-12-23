'use client'

import { Check as CheckIcon, X } from 'lucide-react'
import { type ReactNode, useId, useState } from 'react'

import { cn } from '@/lib/cn'

export interface CheckOption {
  text: string
  /** Why this choice holds or fails, shown after the learner commits. */
  why: string
}

interface CheckProps {
  prompt: ReactNode
  options: CheckOption[]
  answer: number
  onAnswer?: (choice: number) => void
  /** Dark styling, for questions that sit on the stage. */
  dark?: boolean
}

/** One question. The learner commits first; then the chosen option and the best one are explained. */
export function Check({ prompt, options, answer, onAnswer, dark }: CheckProps) {
  const [choice, setChoice] = useState<number>()
  const label = useId()
  const done = choice !== undefined
  return (
    <section
      aria-labelledby={label}
      className={cn(
        'rounded-xl border p-4',
        dark ? 'border-white/15 bg-slate-950/60' : 'border-primary/30 bg-primary/5',
      )}
    >
      <p id={label} className="font-semibold leading-6">
        {prompt}
      </p>
      <div className="mt-3 space-y-2">
        {options.map((option, i) => {
          const best = done && i === answer
          const missed = done && i === choice && i !== answer
          return (
            <button
              key={option.text}
              type="button"
              aria-disabled={done}
              aria-pressed={choice === i}
              onClick={() => {
                if (done) return
                setChoice(i)
                onAnswer?.(i)
              }}
              className={cn(
                'flex w-full items-start gap-2 rounded-lg border px-3 py-2 text-left text-sm leading-5 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                dark ? 'border-white/15' : 'border-border bg-background',
                !done && (dark ? 'hover:bg-white/10' : 'hover:border-primary/60'),
                best && 'border-emerald-500 bg-emerald-500/10',
                missed && 'border-rose-500 bg-rose-500/10',
                done && !best && !missed && 'opacity-60',
              )}
            >
              {best && (
                <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden />
              )}
              {missed && <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" aria-hidden />}
              <span>{option.text}</span>
            </button>
          )
        })}
      </div>
      <div aria-live="polite">
        {done && (
          <div className="mt-3 space-y-2 text-sm leading-6">
            {choice !== answer && <p>{options[choice].why}</p>}
            <p>
              <strong>
                {choice === answer ? 'Yes. ' : `Best choice: ${options[answer].text}. `}
              </strong>
              {options[answer].why}
            </p>
            {choice !== answer && (
              <button
                type="button"
                onClick={() => setChoice(undefined)}
                className="font-medium text-primary underline underline-offset-2"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
