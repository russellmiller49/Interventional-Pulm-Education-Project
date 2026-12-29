'use client'

import type { Route } from 'next'
import { Check as CheckIcon } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { cn } from '@/lib/cn'

import { type Course, findLesson, lessonHref, type PracticeCase } from '../course'

/** Options chosen at each stage of a case, in order. */
type Log = number[][]

export function PracticeCases({
  course,
  cases,
  heading,
}: {
  course: Course
  cases: readonly PracticeCase[]
  heading: string
}) {
  const [index, setIndex] = useState(0)
  const [logs, setLogs] = useState<Record<string, Log>>({})
  const current = cases[index]
  const log = logs[current.id] ?? [[]]
  const solved = (id: string) => {
    const item = cases.find((entry) => entry.id === id)
    const stages = logs[id]
    return Boolean(
      item && stages && item.stages.every((stage, i) => stages[i]?.includes(stage.answer)),
    )
  }
  const done = solved(current.id)
  const count = cases.filter(({ id }) => solved(id)).length

  function choose(stage: number, option: number) {
    const entry = log.map((picks, i) => (i === stage ? [...picks, option] : picks))
    const next = { ...logs, [current.id]: entry }
    if (option === current.stages[stage].answer && stage < current.stages.length - 1) entry.push([])
    setLogs(next)
    if (
      cases.every(({ id, stages }) =>
        stages.every((item, i) => next[id]?.[i]?.includes(item.answer)),
      )
    )
      markModuleSection(course.id, 'practice', true)
  }

  return (
    <section aria-labelledby="cases-heading" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="cases-heading" className="text-xl font-semibold">
          {heading}
        </h2>
        <p className="text-sm text-muted-foreground">
          {count} of {cases.length} worked through
        </p>
      </div>
      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <nav
          aria-label="Cases"
          className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible"
        >
          {cases.map((item, i) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                i === index
                  ? 'border-primary bg-primary/10 text-foreground'
                  : 'border-border bg-card hover:bg-muted',
              )}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center text-xs tabular-nums text-muted-foreground">
                {solved(item.id) ? (
                  <CheckIcon className="h-4 w-4 text-emerald-600" aria-label="Done" />
                ) : (
                  i + 1
                )}
              </span>
              {item.tab}
            </button>
          ))}
        </nav>

        <article className="rounded-2xl border border-border bg-card p-5 md:p-6">
          <h3 className="text-lg font-semibold">{current.title}</h3>
          <dl className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {current.facts.map(({ label, value, alarm }) => (
              <div key={label} className="rounded-xl bg-muted px-3 py-2">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd
                  className={cn(
                    'text-sm font-semibold leading-5',
                    alarm && 'text-rose-700 dark:text-rose-300',
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <div aria-live="polite">
            {log.map((picks, i) => {
              const stage = current.stages[i]
              const settled = picks.includes(stage.answer)
              return (
                <div key={i} className="mt-5 border-t border-border pt-4">
                  <p className="max-w-3xl leading-7">{stage.scene}</p>
                  <p className="mt-2 font-semibold">{stage.prompt}</p>
                  <ul className="mt-3 space-y-2">
                    {stage.options.map((option, n) => {
                      const shown = picks.includes(n)
                      const right = n === stage.answer
                      return (
                        <li key={option.text}>
                          <button
                            type="button"
                            aria-disabled={settled || shown}
                            onClick={() => {
                              if (!settled && !shown) choose(i, n)
                            }}
                            className={cn(
                              'w-full rounded-xl border px-4 py-2.5 text-left text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                              shown
                                ? right
                                  ? 'border-emerald-600 bg-emerald-500/10'
                                  : 'border-rose-500 bg-rose-500/10'
                                : settled
                                  ? 'border-border text-muted-foreground'
                                  : 'border-border hover:border-primary/60',
                            )}
                          >
                            <span className="font-medium">{option.text}</span>
                            {(shown || settled) && (
                              <span className="mt-1 block text-foreground">{option.why}</span>
                            )}
                          </button>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
            {done && (
              <div className="mt-5 rounded-xl border-l-4 border-emerald-600 bg-emerald-500/10 px-4 py-3 text-sm leading-6">
                <p>{current.outcome}</p>
                <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 font-semibold">
                  {index < cases.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setIndex(index + 1)}
                      className="text-primary underline underline-offset-2"
                    >
                      Next patient
                    </button>
                  )}
                  <Link
                    href={lessonHref(course, current.lesson) as Route}
                    className="text-primary underline underline-offset-2"
                  >
                    Lesson: {findLesson(course, current.lesson)?.title}
                  </Link>
                </p>
              </div>
            )}
          </div>
        </article>
      </div>
    </section>
  )
}
