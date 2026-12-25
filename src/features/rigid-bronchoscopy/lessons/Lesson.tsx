'use client'

import dynamic from 'next/dynamic'

import type { RigidLessonId } from '../course/course'

function Loading() {
  return (
    <p className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
      Loading the lesson…
    </p>
  )
}

const views = {
  instrument: dynamic(() => import('./InstrumentLesson').then((m) => m.InstrumentLesson), {
    ssr: false,
    loading: Loading,
  }),
  candidates: dynamic(() => import('./CandidateLesson').then((m) => m.CandidateLesson), {
    ssr: false,
    loading: Loading,
  }),
  'straight-line': dynamic(() => import('./StraightLineLesson').then((m) => m.StraightLineLesson), {
    ssr: false,
    loading: Loading,
  }),
  'shared-airway': dynamic(() => import('./SharedAirwayLesson').then((m) => m.SharedAirwayLesson), {
    ssr: false,
    loading: Loading,
  }),
  intubation: dynamic(() => import('./IntubationLesson').then((m) => m.IntubationLesson), {
    ssr: false,
    loading: Loading,
  }),
  'your-hands': dynamic(() => import('./TrainerLesson').then((m) => m.TrainerLesson), {
    ssr: false,
    loading: Loading,
  }),
  'other-ways': dynamic(() => import('./OtherWaysLesson').then((m) => m.OtherWaysLesson), {
    ssr: false,
    loading: Loading,
  }),
  ventilation: dynamic(() => import('./VentilationLesson').then((m) => m.VentilationLesson), {
    ssr: false,
    loading: Loading,
  }),
  'main-bronchus': dynamic(() => import('./MainBronchusLesson').then((m) => m.MainBronchusLesson), {
    ssr: false,
    loading: Loading,
  }),
  'tumor-and-stenosis': dynamic(() => import('./TumorLesson').then((m) => m.TumorLesson), {
    ssr: false,
    loading: Loading,
  }),
  'foreign-body': dynamic(() => import('./ForeignBodyLesson').then((m) => m.ForeignBodyLesson), {
    ssr: false,
    loading: Loading,
  }),
  trouble: dynamic(() => import('./TroubleLesson').then((m) => m.TroubleLesson), {
    ssr: false,
    loading: Loading,
  }),
  finish: dynamic(() => import('./FinishLesson').then((m) => m.FinishLesson), {
    ssr: false,
    loading: Loading,
  }),
} satisfies Record<RigidLessonId, unknown>

export function Lesson({ id }: { id: RigidLessonId }) {
  const View = views[id]
  return <View />
}
