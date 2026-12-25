'use client'

import type { Route } from 'next'
import { ArrowLeft, ArrowRight, Check as CheckIcon, List } from 'lucide-react'
import Link from 'next/link'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/cn'

import { type Course, lessonHref, lessonIndex } from '../course'
import { finishLesson, useFinishedLessons } from './progress'

function LessonMenu({ course, current }: { course: Course; current: string }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const finished = useFinishedLessons(course)
  useEffect(() => {
    if (!open) return
    const close = (event: PointerEvent | KeyboardEvent) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !root.current?.contains(event.target as Node)
      )
        setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-1.5 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <List className="h-4 w-4" aria-hidden />
        All lessons
      </button>
      {open && (
        <nav
          aria-label="Lessons"
          className="absolute right-0 top-full z-50 mt-2 max-h-[70vh] w-80 overflow-y-auto rounded-xl border border-border bg-popover p-2 shadow-xl"
        >
          {course.parts.map(({ id: part, title }) => (
            <div key={part} className="pb-1">
              <p className="px-3 pb-1 pt-2 text-xs font-semibold text-muted-foreground">{title}</p>
              {course.lessons
                .filter((lesson) => lesson.part === part)
                .map((lesson) => (
                  <Link
                    key={lesson.id}
                    href={lessonHref(course, lesson.id) as Route}
                    aria-current={lesson.id === current ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm hover:bg-muted',
                      lesson.id === current && 'bg-primary/10 font-semibold text-primary',
                    )}
                  >
                    <span className="w-5 shrink-0 text-xs tabular-nums text-muted-foreground">
                      {finished.includes(lesson.id) ? (
                        <CheckIcon className="h-4 w-4 text-emerald-600" aria-label="Done" />
                      ) : (
                        lessonIndex(course, lesson.id) + 1
                      )}
                    </span>
                    {lesson.title}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
      )}
    </div>
  )
}

interface LessonFrameProps {
  course: Course
  id: string
  /** Teaching text, left column. */
  children: ReactNode
  /** The visual with its own controls, right column. */
  stage: ReactNode
  /** Leaves the stage on the page background instead of the dark theatre. */
  plain?: boolean
  /** Gives the stage more height than a phone screen, for a view with many controls. */
  tall?: boolean
}

export function LessonFrame({ course, id, children, stage, plain, tall }: LessonFrameProps) {
  const { lessons } = course
  const index = lessonIndex(course, id)
  const lesson = lessons[index]
  const previous = lessons[index - 1]
  const next = lessons[index + 1]
  const finished = useFinishedLessons(course)
  return (
    <div className="flex flex-col lg:h-[calc(100dvh-var(--site-header-height,4rem))] lg:min-h-[620px]">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-card px-4 py-2 lg:px-6">
        <Link
          href={course.base as Route}
          className="mr-auto text-sm font-medium text-primary hover:underline sm:mr-0"
        >
          {course.name}
        </Link>
        <h1 className="order-last w-full text-base font-semibold sm:order-none sm:w-auto sm:min-w-0 sm:flex-1 sm:truncate lg:text-lg">
          {lesson.title}
        </h1>
        <span className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
          <span className="flex gap-1" aria-hidden>
            {lessons.map((item) => (
              <span
                key={item.id}
                className={cn(
                  'h-1.5 w-4 rounded-full',
                  item.id === id
                    ? 'bg-primary'
                    : finished.includes(item.id)
                      ? 'bg-emerald-500'
                      : 'bg-muted-foreground/25',
                )}
              />
            ))}
          </span>
          Lesson {index + 1} of {lessons.length}
        </span>
        <LessonMenu course={course} current={id} />
      </header>
      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(21rem,27rem)_minmax(0,1fr)]">
        <div className="order-2 flex min-h-0 flex-col border-border lg:order-1 lg:border-r">
          <div
            data-lesson-text
            tabIndex={0}
            role="region"
            aria-label="Lesson text"
            className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5 text-[15px] leading-7 focus-visible:outline-none lg:px-6 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:leading-7 [&_h3]:text-[15px] [&_h3]:font-semibold [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5"
          >
            {children}
          </div>
          <footer className="flex items-center justify-between gap-3 border-t border-border bg-card px-5 py-3">
            {previous ? (
              <Link
                href={lessonHref(course, previous.id) as Route}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden />
                Back
              </Link>
            ) : (
              <span />
            )}
            <Link
              href={(next ? lessonHref(course, next.id) : course.after.href) as Route}
              onClick={() => finishLesson(course, id)}
              className="inline-flex min-w-0 items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              <span className="truncate">Next: {next ? next.title : course.after.label}</span>
              <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
            </Link>
          </footer>
        </div>
        <div
          className={cn(
            'order-1 flex min-h-0 min-w-0 flex-col lg:order-2',
            !plain &&
              (tall ? 'h-[60rem] sm:h-[52rem]' : 'h-[min(calc(100svh-7rem),52rem)] min-h-[36rem]'),
            !plain &&
              'bg-[radial-gradient(ellipse_at_50%_38%,#1d3a52_0%,#0d2034_55%,#071322_100%)] text-slate-100 lg:h-auto lg:min-h-0',
          )}
        >
          {stage}
        </div>
      </div>
    </div>
  )
}
