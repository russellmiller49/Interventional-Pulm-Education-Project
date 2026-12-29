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
  purpose: dynamic(() => import('./PurposeLesson').then((m) => m.PurposeLesson), {
    ssr: false,
    loading: Loading,
  }),
  inside: dynamic(() => import('./InsideLesson').then((m) => m.InsideLesson), {
    ssr: false,
    loading: Loading,
  }),
  port: dynamic(() => import('./PortLesson').then((m) => m.PortLesson), {
    ssr: false,
    loading: Loading,
  }),
  entry: dynamic(() => import('./EntryLesson').then((m) => m.EntryLesson), {
    ssr: false,
    loading: Loading,
  }),
  driving: dynamic(() => import('./DrivingLesson').then((m) => m.DrivingLesson), {
    ssr: false,
    loading: Loading,
  }),
  survey: dynamic(() => import('./SurveyLesson').then((m) => m.SurveyLesson), {
    ssr: false,
    loading: Loading,
  }),
  appearances: dynamic(() => import('./AppearanceLesson').then((m) => m.AppearanceLesson), {
    ssr: false,
    loading: Loading,
  }),
  biopsy: dynamic(() => import('./BiopsyLesson').then((m) => m.BiopsyLesson), {
    ssr: false,
    loading: Loading,
  }),
  talc: dynamic(() => import('./TalcLesson').then((m) => m.TalcLesson), {
    ssr: false,
    loading: Loading,
  }),
  trouble: dynamic(() => import('./TroubleLesson').then((m) => m.TroubleLesson), {
    ssr: false,
    loading: Loading,
  }),
} satisfies Record<LessonId, unknown>

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return <View />
}
