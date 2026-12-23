'use client'

import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react'
import { type ReactNode, useEffect, useRef, useState } from 'react'

import { cn } from '@/lib/cn'

import { poseAt, PoseStore } from '../neck/pose'
import type { SceneLabel } from '../neck/sceneLabel'
import { CutawayScene, ScopeFrame } from '../neck/Stage'
import { useReducedMotion } from '../scene/useReducedMotion'
import { procedureSteps, stepStart } from '../content/procedure'
import { ControlBar, StageButton } from './controls'

/** Waveform beside the picture while the circuit is on the new tube. */
export function Capnogram({
  on,
  low,
  label,
}: {
  on: boolean
  /** A small trace: some gas moves, not enough. */
  low?: boolean
  label: string
}) {
  const [rise, top] = low ? [33, 31] : [14, 10]
  const wave = Array.from({ length: 5 }, (_, i) => {
    const x = i * 44
    return on
      ? `L${x + 8} 40 L${x + 12} ${rise} L${x + 30} ${top} L${x + 33} 40`
      : `L${x + 8} 40 L${x + 33} 40`
  }).join(' ')
  return (
    <figure className="rounded-lg border border-white/15 bg-black/75 px-3 py-2">
      <figcaption className="flex justify-between gap-4 text-xs font-semibold text-amber-200">
        <span>CO₂</span>
        <span>{label}</span>
      </figcaption>
      <svg viewBox="0 0 220 46" className="mt-1 h-11 w-44" aria-hidden>
        <path d={`M0 40 ${wave} L220 40`} fill="none" stroke="#fcd34d" strokeWidth={2} />
      </svg>
    </figure>
  )
}

export function SceneWithScope({
  store,
  children,
  still,
  close,
  labels,
}: {
  store: PoseStore
  children?: ReactNode
  labels?: SceneLabel[]
  still?: boolean
  close?: boolean
}) {
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden">
      <CutawayScene store={store} still={still} close={close} labels={labels} />
      <ScopeFrame
        store={store}
        className="absolute right-3 top-3 w-[min(42%,17.5rem)] [@media(max-height:760px)]:w-[13.5rem]"
      />
      <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
        ← Head · Feet →
      </p>
      {children}
    </div>
  )
}

export function ProcedureLab({ step, onStep }: { step: number; onStep: (step: number) => void }) {
  const still = useReducedMotion()
  const [store] = useState(() => new PoseStore(stepStart(0)))
  const [t, setT] = useState(still ? 1 : 0)
  const [playing, setPlaying] = useState(!still)
  const time = useRef(t)
  const current = procedureSteps[step]

  useEffect(() => {
    time.current = still ? 1 : 0
    setT(time.current)
    setPlaying(!still)
  }, [step, still])

  useEffect(() => {
    store.set(poseAt(stepStart(step), current.keys, t))
  }, [current, step, store, t])

  useEffect(() => {
    if (!playing) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      time.current = Math.min(1, time.current + dt / current.seconds)
      setT(time.current)
      if (time.current < 1) frame = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [current, playing])

  function toggle() {
    if (!playing && time.current >= 1) {
      time.current = 0
      setT(0)
    }
    setPlaying(!playing)
  }

  return (
    <>
      <SceneWithScope store={store} still={still}>
        <div className="pointer-events-none absolute left-3 top-3 max-w-[min(48%,24rem)] space-y-2">
          <p className="rounded-xl bg-slate-950/75 px-3 py-2 text-sm leading-5 text-slate-100">
            <strong className="block text-cyan-200">On the bronchoscope</strong>
            {current.scope}
          </p>
          {current.capnogram && t > current.capnogram.at && (
            <Capnogram on label={current.capnogram.label} />
          )}
        </div>
      </SceneWithScope>
      <ControlBar>
        <div className="flex flex-wrap items-center gap-3">
          <StageButton strong onClick={toggle}>
            {playing ? (
              <Pause className="h-4 w-4" aria-hidden />
            ) : (
              <Play className="h-4 w-4" aria-hidden />
            )}
            {playing ? 'Pause' : t >= 1 ? 'Replay' : 'Play'}
          </StageButton>
          <input
            type="range"
            aria-label={`Move through step ${step + 1}`}
            min={0}
            max={1}
            step={0.005}
            value={t}
            onChange={(event) => {
              setPlaying(false)
              time.current = Number(event.target.value)
              setT(time.current)
            }}
            className="h-6 min-w-32 flex-1 cursor-pointer accent-cyan-300"
          />
          <div className="flex items-center gap-1">
            {step > 0 && (
              <StageButton onClick={() => onStep(step - 1)}>
                <ChevronLeft className="h-4 w-4" aria-hidden />
                Previous step
              </StageButton>
            )}
            {step < procedureSteps.length - 1 && (
              <StageButton strong={!playing && t >= 1} onClick={() => onStep(step + 1)}>
                Next step
                <ChevronRight className="h-4 w-4" aria-hidden />
              </StageButton>
            )}
          </div>
        </div>
        <ol className="mt-2 flex gap-1 overflow-x-auto pb-1" aria-label="Steps">
          {procedureSteps.map((item, i) => (
            <li key={item.id} className="min-w-9 flex-1">
              <button
                type="button"
                onClick={() => onStep(i)}
                aria-current={i === step ? 'step' : undefined}
                title={item.title}
                className={cn(
                  'w-full truncate rounded-md border-t-4 px-1 py-1 text-center text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  i === step
                    ? 'border-cyan-300 bg-white/10 text-white'
                    : i < step
                      ? 'border-emerald-400/70 text-slate-300 hover:bg-white/10'
                      : 'border-white/20 text-slate-300 hover:bg-white/10',
                )}
              >
                <span className="xl:hidden">{i + 1}</span>
                <span className="hidden xl:inline">{item.short}</span>
              </button>
            </li>
          ))}
        </ol>
      </ControlBar>
    </>
  )
}
