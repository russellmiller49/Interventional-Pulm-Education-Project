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

const views: Partial<Record<LessonId, React.ComponentType>> = {
  heat: dynamic(() => import('./HeatLesson').then((m) => m.HeatLesson), {
    ssr: false,
    loading: Loading,
  }),
  light: dynamic(() => import('./LightLesson').then((m) => m.LightLesson), {
    ssr: false,
    loading: Loading,
  }),
  power: dynamic(() => import('./PowerLesson').then((m) => m.PowerLesson), {
    ssr: false,
    loading: Loading,
  }),
  'airway-laser': dynamic(() => import('./AirwayLaserLesson').then((m) => m.AirwayLaserLesson), {
    ssr: false,
    loading: Loading,
  }),
  electrodes: dynamic(() => import('./ElectrodesLesson').then((m) => m.ElectrodesLesson), {
    ssr: false,
    loading: Loading,
  }),
}

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return View ? <View /> : null
}
