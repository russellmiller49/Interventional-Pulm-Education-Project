'use client'

import { type RefObject, useEffect, useRef } from 'react'

import { clamp } from '../airway/space'

export interface Vitals {
  hr: number
  sys: number
  dia: number
  spo2: number
  co2: number
  /** Airway pressure, cm H2O. */
  pressure: number
}

const bump = (x: number, at: number, width: number, height: number) =>
  height * Math.exp(-(((x - at) / width) ** 2))

/** One heartbeat, 0 to 1. */
const ecg = (x: number) =>
  bump(x, 0.18, 0.028, 0.13) -
  bump(x, 0.285, 0.009, 0.14) +
  bump(x, 0.31, 0.011, 1) -
  bump(x, 0.338, 0.011, 0.24) +
  bump(x, 0.56, 0.05, 0.25)
/** One pulse at the finger. */
const pulse = (x: number) => bump(x, 0.42, 0.11, 1) + bump(x, 0.68, 0.13, 0.42)
/** One breath: carbon dioxide rises as air leaves, stays level, and falls with the next breath. */
const capnogram = (x: number) =>
  x < 0.36
    ? 0
    : x < 0.44
      ? (x - 0.36) / 0.08
      : x < 0.86
        ? 0.94 + 0.14 * (x - 0.44)
        : Math.max(0, 1 - (x - 0.86) / 0.04)

const SECONDS = 7
const RATE = 14

const rows = [
  { colour: '#5eead4', of: (v: Vitals, beat: number) => ecg(beat) * 0.8 + 0.12 },
  {
    colour: '#67e8f9',
    of: (v: Vitals, beat: number) =>
      pulse(beat) * 0.85 * clamp((v.sys - v.dia) / 50, 0.12) * clamp((v.spo2 - 40) / 50, 0.3) +
      0.05,
  },
  {
    colour: '#fcd34d',
    of: (v: Vitals, _: number, breath: number) => (capnogram(breath) * v.co2) / 50,
  },
] as const

/** Three traces drawn by a moving bar, as a bedside monitor does. Numbers stand beside them. */
export function Monitor({
  vitals,
  shown,
  still,
  pressure = 'Peak pressure',
  capnography = true,
}: {
  /** Read on every frame. */
  vitals: RefObject<Vitals>
  /** The same values, for the numbers. */
  shown: Vitals
  still: boolean
  pressure?: string
  capnography?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const node = canvas.current
    const ctx = node?.getContext('2d')
    if (!node || !ctx) return
    let width = 0
    let height = 0
    const resize = () => {
      const scale = Math.min(window.devicePixelRatio || 1, 2)
      width = node.clientWidth
      height = node.clientHeight
      node.width = width * scale
      node.height = height * scale
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
    }
    resize()
    const watch = new ResizeObserver(resize)
    watch.observe(node)
    const active = capnography ? rows : rows.slice(0, 2)
    let beat = 0
    let breath = 0
    let at = 0
    const last: (number | null)[] = active.map(() => null)
    const draw = (dt: number) => {
      const v = vitals.current
      const steps = Math.max(1, Math.ceil(dt / 0.004))
      for (let k = 0; k < steps; k += 1) {
        const d = dt / steps
        beat = (beat + (d * v.hr) / 60) % 1
        breath = (breath + (d * RATE) / 60) % 1
        const before = at
        at = (at + d / SECONDS) % 1
        const wrapped = at < before
        const x = at * width
        ctx.clearRect(x, 0, Math.max(10, width * 0.035), height)
        active.forEach(({ colour, of }, i) => {
          const tall = height / active.length
          const y = tall * (i + 0.92) - clamp(of(v, beat, breath), -0.15, 1.05) * tall * 0.8
          if (last[i] !== null && !wrapped) {
            ctx.strokeStyle = colour
            ctx.lineWidth = 2
            ctx.lineJoin = 'round'
            ctx.beginPath()
            ctx.moveTo(before * width, last[i]!)
            ctx.lineTo(x, y)
            ctx.stroke()
          }
          last[i] = y
        })
      }
    }
    if (still) {
      const redraw = () => {
        ctx.clearRect(0, 0, width, height)
        at = 0
        last.fill(null)
        for (let k = 0; k < 400; k += 1) draw((SECONDS * 0.985) / 400)
      }
      redraw()
      const timer = window.setInterval(redraw, 1500)
      return () => {
        window.clearInterval(timer)
        watch.disconnect()
      }
    }
    let before = performance.now()
    let frame = requestAnimationFrame(function tick(now) {
      draw(Math.min(0.05, (now - before) / 1000))
      before = now
      frame = requestAnimationFrame(tick)
    })
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
    }
  }, [capnography, still, vitals])
  const numbers = [
    { label: 'Heart rate', value: Math.round(shown.hr), colour: 'text-teal-300' },
    { label: 'Saturation', value: `${Math.round(shown.spo2)}%`, colour: 'text-cyan-300' },
    {
      label: 'Blood pressure',
      value: `${Math.round(shown.sys)}/${Math.round(shown.dia)}`,
      colour: 'text-rose-300',
    },
    capnography
      ? { label: 'End-tidal CO₂', value: Math.round(shown.co2), colour: 'text-amber-300' }
      : null,
    { label: pressure, value: Math.round(shown.pressure), colour: 'text-violet-300' },
  ].filter((n) => n !== null)
  return (
    <div className="grid min-h-0 grid-cols-[minmax(0,1fr)_auto] gap-4 overflow-hidden bg-black/60 p-3">
      <div className="relative min-h-0">
        <canvas ref={canvas} className="absolute inset-0 h-full w-full" aria-hidden />
      </div>
      <dl className="grid grid-cols-2 content-center gap-x-5 gap-y-2 text-right">
        {numbers.map(({ label, value, colour }) => (
          <div key={label}>
            <dt className="text-[11px] leading-3 text-slate-300">{label}</dt>
            <dd className={`text-xl font-semibold leading-6 tabular-nums sm:text-2xl ${colour}`}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
