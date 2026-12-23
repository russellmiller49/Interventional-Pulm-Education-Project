'use client'

import dynamic from 'next/dynamic'

import type { LessonId } from '../content/lessons'

function Loading() {
  return (
    <p className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
      Loading the lesson…
    </p>
  )
}

const views = {
  'neck-anatomy': dynamic(() => import('./NeckAnatomyLesson').then((m) => m.NeckAnatomyLesson), {
    ssr: false,
    loading: Loading,
  }),
  tube: dynamic(() => import('./TubeLesson').then((m) => m.TubeLesson), {
    ssr: false,
    loading: Loading,
  }),
  airflow: dynamic(() => import('./AirflowLesson').then((m) => m.AirflowLesson), {
    ssr: false,
    loading: Loading,
  }),
  'why-and-when': dynamic(() => import('./CandidateLesson').then((m) => m.CandidateLesson), {
    ssr: false,
    loading: Loading,
  }),
  prepare: dynamic(() => import('./PrepareLesson').then((m) => m.PrepareLesson), {
    ssr: false,
    loading: Loading,
  }),
  ultrasound: dynamic(() => import('./UltrasoundLesson').then((m) => m.UltrasoundLesson), {
    ssr: false,
    loading: Loading,
  }),
  procedure: dynamic(() => import('./ProcedureLesson').then((m) => m.ProcedureLesson), {
    ssr: false,
    loading: Loading,
  }),
  needle: dynamic(() => import('./NeedleLesson').then((m) => m.NeedleLesson), {
    ssr: false,
    loading: Loading,
  }),
  trouble: dynamic(() => import('./TroubleLesson').then((m) => m.TroubleLesson), {
    ssr: false,
    loading: Loading,
  }),
  'first-week': dynamic(() => import('./FirstWeekLesson').then((m) => m.FirstWeekLesson), {
    ssr: false,
    loading: Loading,
  }),
  emergencies: dynamic(() => import('./EmergencyLesson').then((m) => m.EmergencyLesson), {
    ssr: false,
    loading: Loading,
  }),
  later: dynamic(() => import('./LaterLesson').then((m) => m.LaterLesson), {
    ssr: false,
    loading: Loading,
  }),
} satisfies Record<LessonId, unknown>

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return <View />
}
