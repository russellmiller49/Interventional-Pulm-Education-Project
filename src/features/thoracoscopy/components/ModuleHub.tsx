'use client'

import type { Route } from 'next'
import { ArrowRight, Check, ClipboardCheck, Stethoscope, Video } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'

import { lessonHref, lessonIndex, lessons, parts, type PartId } from '../content/lessons'
import { useFinishedLessons } from '../lessons/progress'

export function ModuleHub() {
  const finished = useFinishedLessons()
  const next = lessons.find(({ id }) => !finished.includes(id))
  const target = next ?? lessons[0]
  return (
    <div className="container space-y-8 pb-16 pt-6">
      <section className="grid overflow-hidden rounded-3xl border border-border bg-card shadow-sm lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <div className="flex flex-col justify-center gap-5 p-6 md:p-8">
          <p className="max-w-xl text-base leading-7 text-muted-foreground">
            Learn the pleural space from the inside. Choose the port with ultrasound, let the lung
            fall, drive the scope into every corner, biopsy over bone, and decide on talc. Then take
            six patients from port to chest tube yourself.
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <Link
              href={lessonHref(target.id) as Route}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              {finished.length === 0
                ? 'Start lesson 1'
                : next
                  ? `Continue: ${next.title}`
                  : 'Review from lesson 1'}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            {finished.length > 0 && (
              <p className="text-sm text-muted-foreground">
                {finished.length} of {lessons.length} lessons done
              </p>
            )}
          </div>
        </div>
        <div className="relative min-h-52 bg-slate-950 lg:min-h-72">
          <Image
            src="/medical-thoracoscopy/v1/cover.webp"
            alt="View through the thoracoscope of pale deposits on the ribs of the chest wall, beside the chest from outside with the scope passing through its port"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 640px"
            className="object-cover"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {(Object.keys(parts) as PartId[]).map((part) => (
          <section key={part} aria-labelledby={`part-${part}`}>
            <h2 id={`part-${part}`} className="text-lg font-semibold">
              {parts[part].title}
            </h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground lg:min-h-12">
              {parts[part].summary}
            </p>
            <ol className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
              {lessons
                .filter((lesson) => lesson.part === part)
                .map((lesson) => (
                  <li key={lesson.id}>
                    <Link
                      href={lessonHref(lesson.id) as Route}
                      className="flex gap-3 px-4 py-3 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
                    >
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold tabular-nums text-muted-foreground">
                        {finished.includes(lesson.id) ? (
                          <Check className="h-4 w-4 text-emerald-600" aria-label="Done" />
                        ) : (
                          lessonIndex(lesson.id) + 1
                        )}
                      </span>
                      <span>
                        <span className="block font-semibold leading-6">{lesson.title}</span>
                        <span className="block text-sm leading-5 text-muted-foreground">
                          {lesson.summary}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="grid gap-4 md:grid-cols-3" aria-label="After the lessons">
        {[
          {
            href: '/medical-thoracoscopy/simulator',
            icon: Video,
            title: 'Simulator',
            text: 'Six patients, from the ultrasound to the chest tube, with a review of what you did.',
          },
          {
            href: '/medical-thoracoscopy/practice',
            icon: Stethoscope,
            title: 'Cases',
            text: 'Eight patients with decisions to make, and the procedure to put in order.',
          },
          {
            href: '/medical-thoracoscopy/assessment',
            icon: ClipboardCheck,
            title: 'Assessment',
            text: 'Sixteen questions, one at a time, with a reason for every option.',
          },
        ].map(({ href, icon: Icon, title, text }) => (
          <Link
            key={href}
            href={href as Route}
            className="flex items-center gap-4 rounded-2xl border border-border bg-card px-5 py-4 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Icon className="h-6 w-6 shrink-0 text-primary" aria-hidden />
            <span>
              <span className="block font-semibold">{title}</span>
              <span className="block text-sm leading-6 text-muted-foreground">{text}</span>
            </span>
          </Link>
        ))}
      </section>

      <p className="max-w-3xl text-sm leading-6 text-muted-foreground">
        For clinicians caring for adults. The anatomy is a model of a right chest and the
        instruments are generic. Do your first procedures under supervision.
      </p>
    </div>
  )
}
