'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/cn'

import { CASES } from '../content/cases'
import { isCase, OPENING_VIEW } from '../content/course'
import { LESSONS } from '../content/lessons'
import type { Lesson, PatientId } from '../content/types'
import { finish, recallProgress } from '../state/progress'
import { Scanner } from '../state/scanner'
import { useStore } from '../state/store'
import { ActivityPanel } from './ActivityPanel'
import { Segmented } from './controls'
import { HandControls } from './HandControls'
import { MachineControls } from './MachineControls'
import type { MenuTab } from './MenuPanel'
import { MenuPanel } from './MenuPanel'
import type { Layer, Side } from './PatientScene'
import type { ScanPicture } from './UltrasoundScreen'
import { UltrasoundScreen } from './UltrasoundScreen'

const PatientScene = dynamic(() => import('./PatientScene'), { ssr: false })

const FIRST: PatientId = 'free-flowing'
const SIDES: readonly { value: Side; label: string }[] = [
  { value: 'back', label: 'Back' },
  { value: 'right', label: 'Right' },
  { value: 'front', label: 'Front' },
  { value: 'left', label: 'Left' },
]
const LAYERS: readonly { value: Layer; label: string }[] = [
  { value: 'skin', label: 'Skin' },
  { value: 'ribs', label: 'Ribs' },
  { value: 'inside', label: 'Inside' },
]

const sideFor = ([x, y]: readonly [number, number, number]): Side =>
  Math.abs(x) > Math.abs(y) * 1.25 ? (x < 0 ? 'right' : 'left') : y > 0 ? 'back' : 'front'

export function PleuralUltrasoundSimulator() {
  const [scanner] = useState(() => new Scanner(FIRST, OPENING_VIEW[FIRST]))
  const [picture, setPicture] = useState<ScanPicture | null>(null)
  const [activity, setActivity] = useState<Lesson | null>(null)
  const [tab, setTab] = useState<MenuTab>('lessons')
  const [open, setOpen] = useState(true)
  const [layer, setLayer] = useState<Layer>('skin')
  const [look, setLook] = useState<{ side: Side; at: number }>({ side: 'back', at: 0 })
  const [unavailable, setUnavailable] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const { patientId, pose } = useStore(scanner.state)

  useEffect(() => {
    recallProgress()
    const canvas = document.createElement('canvas')
    canvas.width = 420
    canvas.height = 336
    // The canvas needs the browser, so it is made after the first render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPicture({ canvas, version: 0 })
    scanner.state.set({ names: true })
    void scanner.start()
  }, [scanner])

  // Turn the patient so the probe stays in view when a step moves it to another side.
  const side = sideFor(pose.normal)
  const [facing, setFacing] = useState(side)
  if (side !== facing) {
    setFacing(side)
    setLook({ side, at: look.at + 1 })
  }

  useEffect(() => {
    const act = (event: KeyboardEvent) => {
      const box = root.current
      const target = event.target as HTMLElement | null
      if (!box || event.metaKey || event.ctrlKey || event.altKey) return
      if (target?.matches('input, textarea, select, [contenteditable="true"]')) return
      if (!box.contains(document.activeElement) && !box.matches(':hover')) return
      const fine = event.shiftKey ? 0.4 : 1
      const moves: Record<string, () => void> = {
        arrowup: () => scanner.slide(0, 2.5 * fine),
        arrowdown: () => scanner.slide(0, -2.5 * fine),
        arrowleft: () => scanner.slide(-2.5 * fine, 0),
        arrowright: () => scanner.slide(2.5 * fine, 0),
        q: () => scanner.turn({ rotation: 3 * fine }),
        e: () => scanner.turn({ rotation: -3 * fine }),
        w: () => scanner.turn({ tilt: -1.5 * fine }),
        s: () => scanner.turn({ tilt: 1.5 * fine }),
        a: () => scanner.turn({ rock: -1.5 * fine }),
        d: () => scanner.turn({ rock: 1.5 * fine }),
      }
      const move = moves[event.key.toLowerCase()]
      if (!move) return
      event.preventDefault()
      move()
    }
    window.addEventListener('keydown', act)
    return () => window.removeEventListener('keydown', act)
  }, [scanner])

  const fail = useCallback(() => setUnavailable(true), [])

  const begin = (chosen: Lesson) => {
    setActivity(chosen)
    setLayer('skin')
  }
  const leave = () => {
    if (activity) setTab(isCase(activity) ? 'patients' : 'lessons')
    setActivity(null)
    setOpen(true)
    scanner.state.set({
      needle: null,
      mark: null,
      motionTrace: false,
      measuring: false,
      caliper: null,
      frozen: false,
    })
  }
  const visit = (id: PatientId) => {
    void scanner.admit(id)
    scanner.place(OPENING_VIEW[id])
    scanner.state.set({ breath: 'quiet', motionTrace: false })
  }
  const series: readonly Lesson[] = activity && isCase(activity) ? CASES : LESSONS
  const next = activity ? (series[series.indexOf(activity) + 1] ?? null) : null
  const shownLayer = !open && layer === 'inside' ? 'ribs' : layer
  const layers = open ? LAYERS : LAYERS.slice(0, 2)

  if (unavailable) {
    return (
      <p className="mx-auto max-w-xl rounded-xl border border-border bg-card p-6 text-base leading-relaxed">
        This browser could not start the ultrasound image, which needs WebGL 2. Turn on hardware
        acceleration in the browser settings, or open the page in a current version of Chrome, Edge,
        Firefox or Safari.
      </p>
    )
  }

  return (
    <div
      ref={root}
      className={cn(
        'grid overflow-clip rounded-xl border border-border bg-card text-card-foreground shadow-sm',
        'lg:h-[calc(100dvh-var(--site-header-height)-4.25rem)] lg:min-h-[600px]',
        'lg:grid-cols-[minmax(290px,25%)_minmax(0,1fr)_minmax(270px,23%)]',
      )}
      data-testid="pleural-ultrasound-simulator"
    >
      <div className="min-h-0 lg:border-e lg:border-border">
        {activity ? (
          <ActivityPanel
            key={activity.id}
            scanner={scanner}
            activity={activity}
            next={next}
            onLeave={leave}
            onNext={() => next && begin(next)}
            onFinish={() => finish(activity.id)}
            onReveal={setOpen}
          />
        ) : (
          <MenuPanel
            tab={tab}
            onTab={setTab}
            onOpen={begin}
            patient={patientId}
            onPatient={visit}
          />
        )}
      </div>

      {/* On a small screen the image stays in view while the hand controls below it are used. */}
      <div className="flex min-h-0 min-w-0 flex-col max-lg:contents">
        <div className="min-h-0 flex-1 max-lg:sticky max-lg:top-[var(--site-header-height)] max-lg:z-10 max-lg:h-[78vw] max-lg:max-h-[46dvh]">
          <UltrasoundScreen scanner={scanner} picture={picture} onUnavailable={fail} />
        </div>
        <MachineControls scanner={scanner} names={open} />
      </div>

      <div className="flex min-h-0 min-w-0 flex-col lg:border-s lg:border-border">
        <div className="relative min-h-0 flex-1 bg-gradient-to-b from-slate-100 to-slate-300 dark:from-slate-800 dark:to-slate-950 max-lg:h-[80vw] max-lg:max-h-[36dvh] max-lg:flex-none">
          <PatientScene scanner={scanner} picture={picture} layer={shownLayer} look={look} />
          <div className="absolute inset-x-2 top-2 flex justify-center">
            <Segmented label="Show" value={shownLayer} options={layers} onChange={setLayer} />
          </div>
          <div className="absolute inset-x-2 bottom-2 flex justify-center">
            <Segmented
              label="Turn the patient"
              value={look.side}
              options={SIDES}
              onChange={(chosen) => setLook({ side: chosen, at: look.at + 1 })}
            />
          </div>
        </div>
        <HandControls scanner={scanner} />
      </div>
    </div>
  )
}
