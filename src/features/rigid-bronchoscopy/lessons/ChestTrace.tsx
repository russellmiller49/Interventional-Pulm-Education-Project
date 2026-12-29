'use client'

import { type RefObject, useEffect, useRef } from 'react'

import type { Lungs } from '../sim/ventilation'

const SECONDS = 16
const W = 260
const H = 64

/** How full the chest is over the last seconds: it should come back to the baseline. */
export function ChestTrace({ lungs, still }: { lungs: RefObject<Lungs>; still: boolean }) {
  const line = useRef<SVGPolylineElement>(null)
  useEffect(() => {
    if (still) return
    const points: [number, number][] = []
    let frame = 0
    const tick = () => {
      const { time, left, right } = lungs.current
      if (points.length && time < points[points.length - 1][0]) points.length = 0
      points.push([time, left + right])
      while (points.length && points[0][0] < time - SECONDS) points.shift()
      line.current?.setAttribute(
        'points',
        points
          .map(
            ([at, volume]) =>
              `${(W * (1 - (time - at) / SECONDS)).toFixed(1)},${(H - 4 - Math.min(1, volume / 2200) * (H - 8)).toFixed(1)}`,
          )
          .join(' '),
      )
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [lungs, still])
  if (still) return null
  return (
    <figure className="rounded-lg border border-white/15 bg-black/50 px-3 py-2">
      <figcaption className="flex justify-between text-xs text-slate-300">
        <span>Gas in the chest</span>
        <span>last {SECONDS} s</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="mt-1 h-16 w-full" aria-hidden>
        <line x1={0} x2={W} y1={H - 4} y2={H - 4} stroke="#475569" strokeDasharray="4 4" />
        <polyline ref={line} fill="none" stroke="#67e8f9" strokeWidth={2} strokeLinejoin="round" />
      </svg>
    </figure>
  )
}
