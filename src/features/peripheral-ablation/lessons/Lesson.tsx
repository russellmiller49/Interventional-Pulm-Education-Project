'use client'

import dynamic from 'next/dynamic'

import type { LessonId } from '../content/course'

function Loading() {
  return (
    <p className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
      Loading the lesson…
    </p>
  )
}

const views = {
  place: dynamic(() => import('./PlaceLesson').then((m) => m.PlaceLesson), {
    ssr: false,
    loading: Loading,
  }),
  candidates: dynamic(() => import('./CandidatesLesson').then((m) => m.CandidatesLesson), {
    ssr: false,
    loading: Loading,
  }),
  target: dynamic(() => import('./TargetLesson').then((m) => m.TargetLesson), {
    ssr: false,
    loading: Loading,
  }),
  energies: dynamic(() => import('./EnergiesLesson').then((m) => m.EnergiesLesson), {
    ssr: false,
    loading: Loading,
  }),
  'zone-lab': dynamic(() => import('./ZoneLabLesson').then((m) => m.ZoneLabLesson), {
    ssr: false,
    loading: Loading,
  }),
  room: dynamic(() => import('./RoomLesson').then((m) => m.RoomLesson), {
    ssr: false,
    loading: Loading,
  }),
  procedure: dynamic(() => import('./ProcedureLesson').then((m) => m.ProcedureLesson), {
    ssr: false,
    loading: Loading,
  }),
  margin: dynamic(() => import('./MarginLesson').then((m) => m.MarginLesson), {
    ssr: false,
    loading: Loading,
  }),
  complications: dynamic(() => import('./ComplicationsLesson').then((m) => m.ComplicationsLesson), {
    ssr: false,
    loading: Loading,
  }),
  'follow-up': dynamic(() => import('./FollowUpLesson').then((m) => m.FollowUpLesson), {
    ssr: false,
    loading: Loading,
  }),
  immune: dynamic(() => import('./ImmuneLesson').then((m) => m.ImmuneLesson), {
    ssr: false,
    loading: Loading,
  }),
  evidence: dynamic(() => import('./EvidenceLesson').then((m) => m.EvidenceLesson), {
    ssr: false,
    loading: Loading,
  }),
} satisfies Record<LessonId, unknown>

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return <View />
}
