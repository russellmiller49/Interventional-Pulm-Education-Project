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

const views: Record<LessonId, React.ComponentType> = {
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
  circuit: dynamic(() => import('./CircuitLesson').then((m) => m.CircuitLesson), {
    ssr: false,
    loading: Loading,
  }),
  waveforms: dynamic(() => import('./WaveformsLesson').then((m) => m.WaveformsLesson), {
    ssr: false,
    loading: Loading,
  }),
  electrodes: dynamic(() => import('./ElectrodesLesson').then((m) => m.ElectrodesLesson), {
    ssr: false,
    loading: Loading,
  }),
  argon: dynamic(() => import('./ArgonLesson').then((m) => m.ArgonLesson), {
    ssr: false,
    loading: Loading,
  }),
  devices: dynamic(() => import('./DevicesLesson').then((m) => m.DevicesLesson), {
    ssr: false,
    loading: Loading,
  }),
  'time-out': dynamic(() => import('./TimeOutLesson').then((m) => m.TimeOutLesson), {
    ssr: false,
    loading: Loading,
  }),
  gas: dynamic(() => import('./GasLesson').then((m) => m.GasLesson), {
    ssr: false,
    loading: Loading,
  }),
  choose: dynamic(() => import('./ChooseLesson').then((m) => m.ChooseLesson), {
    ssr: false,
    loading: Loading,
  }),
}

export function Lesson({ id }: { id: LessonId }) {
  const View = views[id]
  return <View />
}
