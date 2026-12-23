'use client'

import type { Route } from 'next'
import Link from 'next/link'
import { useRef, useState } from 'react'

import { markModuleSection } from '@/features/learning-module/engine/moduleProgress'
import { cn } from '@/lib/cn'

import { BOUNDARY, lessonHref, lessons } from '../content/lessons'
import { assessmentQuestions } from '../content/quizItems'

export function Assessment() {
  const [picks, setPicks] = useState<number[]>([])
  const [index, setIndex] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  const total = assessmentQuestions.length
  const over = index === total
  const question = assessmentQuestions[Math.min(index, total - 1)]
  const pick = picks[index]
  const answered = pick !== undefined
  const missed = assessmentQuestions.filter(({ answer }, i) => picks[i] !== answer)

  function go(next: number) {
    setIndex(next)
    if (next === total) markModuleSection('medical-thoracoscopy', 'assessment', true)
    requestAnimationFrame(() => heading.current?.focus())
  }

  if (over)
    return (
      <section className="max-w-3xl rounded-2xl border border-border bg-card p-6 md:p-8">
        <h2 ref={heading} tabIndex={-1} className="text-2xl font-semibold focus:outline-none">
          {total - missed.length} of {total}
        </h2>
        {missed.length === 0 ? (
          <p className="mt-3 leading-7">Every answer matched. You can move on.</p>
        ) : (
          <>
            <p className="mt-3 leading-7">Go back to these lessons before you try again:</p>
            <ul className="mt-3 list-disc space-y-2 pl-5">
              {[...new Set(missed.map(({ lesson }) => lesson))].map((id) => (
                <li key={id}>
                  <Link
                    href={lessonHref(id) as Route}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    {lessons.find((lesson) => lesson.id === id)?.title}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            setPicks([])
            go(0)
          }}
          className="mt-6 rounded-lg border border-border px-4 py-2 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Start again
        </button>
        <p className="mt-6 text-sm leading-6 text-muted-foreground">{BOUNDARY}</p>
      </section>
    )

  return (
    <section className="max-w-3xl rounded-2xl border border-border bg-card p-6 md:p-8">
      <div className="flex items-center gap-4">
        <p className="shrink-0 text-sm text-muted-foreground">
          Question {index + 1} of {total}
        </p>
        <div className="flex flex-1 gap-1" aria-hidden>
          {assessmentQuestions.map(({ id, answer }, i) => (
            <span
              key={id}
              className={cn(
                'h-1.5 flex-1 rounded-full',
                picks[i] === undefined
                  ? i === index
                    ? 'bg-primary'
                    : 'bg-muted-foreground/25'
                  : picks[i] === answer
                    ? 'bg-emerald-500'
                    : 'bg-rose-500',
              )}
            />
          ))}
        </div>
      </div>
      <h2
        ref={heading}
        tabIndex={-1}
        className="mt-4 text-lg font-semibold leading-7 focus:outline-none"
      >
        {question.prompt}
      </h2>
      <ul className="mt-4 space-y-2">
        {question.options.map((option, i) => (
          <li key={option.text}>
            <button
              type="button"
              aria-pressed={pick === i}
              aria-disabled={answered}
              onClick={() => {
                if (!answered) setPicks([...picks, i])
              }}
              className={cn(
                'w-full rounded-xl border px-4 py-2.5 text-left leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                !answered
                  ? 'border-border hover:border-primary/60'
                  : i === question.answer
                    ? 'border-emerald-600 bg-emerald-500/10'
                    : i === pick
                      ? 'border-rose-500 bg-rose-500/10'
                      : 'border-border',
              )}
            >
              <span className={cn(answered && 'font-medium')}>{option.text}</span>
              {answered && <span className="mt-1 block text-sm leading-6">{option.why}</span>}
            </button>
          </li>
        ))}
      </ul>
      {answered && (
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={() => go(index + 1)}
            className="rounded-lg bg-primary px-5 py-2.5 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {index < total - 1 ? 'Next question' : 'See your result'}
          </button>
        </div>
      )}
    </section>
  )
}
