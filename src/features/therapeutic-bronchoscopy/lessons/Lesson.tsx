'use client'

import dynamic from 'next/dynamic'

import type { LessonId } from '../course'

function Loading() {
  return (
    <p className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
      Loading the lesson…
    </p>
  )
}

const views = {
  obstruction: dynamic(() => import('./ObstructionLesson').then((m) => m.ObstructionLesson), {
    ssr: false,
    loading: Loading,
  }),
  plan: dynamic(() => import('./PlanLesson').then((m) => m.PlanLesson), {
    ssr: false,
    loading: Loading,
  }),
  fire: dynamic(() => import('./FireLesson').then((m) => m.FireLesson), {
    ssr: false,
    loading: Loading,
  }),
  mechanical: dynamic(() => import('./MechanicalLesson').then((m) => m.MechanicalLesson), {
    ssr: false,
    loading: Loading,
  }),
  heat: dynamic(() => import('./HeatLesson').then((m) => m.HeatLesson), {
    ssr: false,
    loading: Loading,
  }),
  cold: dynamic(() => import('./ColdLesson').then((m) => m.ColdLesson), {
    ssr: false,
    loading: Loading,
  }),
  balloon: dynamic(() => import('./BalloonLesson').then((m) => m.BalloonLesson), {
    ssr: false,
    loading: Loading,
  }),
  stents: dynamic(() => import('./StentLesson').then((m) => m.StentLesson), {
    ssr: false,
    loading: Loading,
  }),
  delayed: dynamic(() => import('./DelayedLesson').then((m) => m.DelayedLesson), {
    ssr: false,
    loading: Loading,
  }),
  bleeding: dynamic(() => import('./BleedingLesson').then((m) => m.BleedingLesson), {
    ssr: false,
    loading: Loading,
  }),
  aftercare: dynamic(() => import('./AftercareLesson').then((m) => m.AftercareLesson), {
    ssr: false,
    loading: Loading,
  }),
} satisfies Record<LessonId, unknown>

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return <View />
}
