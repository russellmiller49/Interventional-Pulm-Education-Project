'use client'

import type { KeyboardEvent, PointerEvent } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'

import { cn } from '@/lib/cn'

import { PATIENTS } from '../content/patients'
import type { ImageLayout, Transducer } from '../engine/geometry'
import { beamRay, beamToPixel, imageLayout, pixelToBeam, TRANSDUCERS } from '../engine/geometry'
import type { PlanePoint } from '../engine/needle'
import { NEEDLE_MAX_MM, runNeedle } from '../engine/needle'
import { UltrasoundRenderer } from '../engine/renderer'
import { TISSUE_LABEL } from '../engine/tissue'
import { caliperMm, placeNames } from '../state/judge'
import type { Caliper, Scanner } from '../state/scanner'
import { useStore } from '../state/store'

/** Seconds that fill the motion trace. */
const SWEEP_S = 5
export const TRACE_SPLIT = 0.62

interface Size {
  readonly w: number
  readonly h: number
}

/** A small copy of the picture for the 3D scan plane. */
export interface ScanPicture {
  readonly canvas: HTMLCanvasElement
  version: number
}

export function UltrasoundScreen({
  scanner,
  picture,
  onUnavailable,
}: {
  scanner: Scanner
  picture: ScanPicture | null
  onUnavailable: () => void
}) {
  const holder = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const breathDot = useRef<HTMLSpanElement>(null)
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const state = useStore(scanner.state)

  useEffect(() => {
    const box = holder.current
    if (!box) return
    const measure = () => setSize({ w: box.clientWidth, h: box.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    let renderer: UltrasoundRenderer
    try {
      renderer = new UltrasoundRenderer(target)
    } catch {
      onUnavailable()
      return
    }
    let raf = 0
    let last = performance.now()
    let frames = 0
    let anatomy: unknown = null
    let interior: unknown = null
    let tracing = false
    const small = picture?.canvas.getContext('2d') ?? null
    const lost = (event: Event) => {
      event.preventDefault()
      onUnavailable()
    }
    target.addEventListener('webglcontextlost', lost)

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw)
      const seconds = Math.min(0.1, (now - last) / 1000)
      last = now
      scanner.tick(seconds)
      const s = scanner.state.get()
      const { patient, motion } = scanner
      if (breathDot.current) {
        const share = motion.breathMm / scanner.excursionMm
        breathDot.current.style.bottom = `${Math.min(1, share) * 100}%`
      }
      if (!patient || patient.id !== s.patientId || s.status !== 'ready') return
      if (anatomy !== scanner.anatomy && scanner.anatomy) {
        renderer.setAnatomy(scanner.anatomy)
        anatomy = scanner.anatomy
      }
      if (interior !== patient.interior) {
        renderer.setInterior(patient.interior)
        renderer.clearTrace()
        interior = patient.interior
      }
      if (s.motionTrace !== tracing) {
        renderer.clearTrace()
        tracing = s.motionTrace
      }
      const look = PATIENTS[patient.id]
      renderer.render({
        frame: scanner.frame,
        probe: TRANSDUCERS[s.probe],
        settings: { depthMm: s.depthCm * 10, gain: s.gain, near: s.near, far: s.far },
        fluid: look.fluid,
        timeS: motion.timeS,
        breathMm: motion.breathMm,
        beat: motion.beat,
        wetness: look.wetness,
        persistence: scanner.moving ? 0.25 : 0.45,
        trace: s.motionTrace
          ? { beam: s.traceBeam, advance: s.frozen ? 0 : seconds / SWEEP_S }
          : null,
      })
      frames += 1
      if (small && picture && frames % 3 === 0) {
        const { width, height } = picture.canvas
        const shown = s.motionTrace ? target.height * TRACE_SPLIT : target.height
        small.drawImage(target, 0, 0, target.width, shown, 0, 0, width, height)
        picture.version += 1
      }
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      target.removeEventListener('webglcontextlost', lost)
      renderer.dispose()
    }
  }, [scanner, picture, onUnavailable])

  const density = typeof window === 'undefined' ? 1 : Math.min(2, window.devicePixelRatio || 1)
  const probe = TRANSDUCERS[state.probe]
  const height = state.motionTrace ? size.h * TRACE_SPLIT : size.h
  const layout = useMemo(
    () => imageLayout(probe, state.depthCm * 10, Math.max(1, size.w), Math.max(1, height)),
    [probe, state.depthCm, size.w, height],
  )

  return (
    <div
      ref={holder}
      className={cn(
        'relative h-full min-h-0 w-full select-none overflow-hidden bg-black',
        // A finger draws on the image while measuring or aiming, and scrolls the page otherwise.
        state.measuring || state.motionTrace ? 'touch-none' : 'touch-pan-y',
      )}
      data-testid="ultrasound-screen"
    >
      <canvas
        ref={canvas}
        width={Math.max(2, Math.round(size.w * density))}
        height={Math.max(2, Math.round(size.h * density))}
        className="block h-full w-full"
        role="img"
        aria-label={`Live ultrasound image, ${probe.label.toLowerCase()} probe, ${state.depthCm} cm deep`}
      />
      {size.w > 0 ? <Overlay scanner={scanner} layout={layout} probe={probe} size={size} /> : null}

      <div className="pointer-events-none absolute left-3 top-2.5 font-mono text-[11px] leading-4 text-slate-300">
        <p>{probe.label}</p>
        <p>{probe.frequencyMHz} MHz</p>
        <p>{state.depthCm} cm</p>
        {state.frozen ? <p className="mt-1 font-semibold text-sky-300">FROZEN</p> : null}
      </div>
      <div
        className="pointer-events-none absolute left-3 flex items-end gap-2 font-mono text-[11px] leading-4 text-slate-300"
        style={{ bottom: state.motionTrace ? size.h * (1 - TRACE_SPLIT) + 8 : 12 }}
      >
        <span className="relative mb-1 block h-14 w-1 rounded-full bg-slate-700">
          <span
            ref={breathDot}
            className="absolute -left-1 bottom-0 h-3 w-3 translate-y-1/2 rounded-full bg-sky-300"
          />
        </span>
        <span className="flex h-16 flex-col justify-between">
          <span>In</span>
          <span>Out</span>
        </span>
      </div>
      {state.status !== 'ready' ? (
        <p className="absolute inset-0 grid place-items-center bg-black/70 px-6 text-center text-sm text-slate-200">
          {state.status === 'loading'
            ? 'Bringing in the patient…'
            : 'The patient could not be loaded. Check the connection and reload the page.'}
        </p>
      ) : null}
    </div>
  )
}

function sectorPath(probe: Transducer, layout: ImageLayout, depthMm: number): string {
  const at = (beam: number, depth: number) => {
    const { x, y } = beamToPixel(probe, layout, beam, depth)
    return `${x.toFixed(1)} ${y.toFixed(1)}`
  }
  if (probe.kind === 'linear') {
    return `M${at(-1, 0)}L${at(1, 0)}L${at(1, depthMm)}L${at(-1, depthMm)}Z`
  }
  const near = probe.faceRadius * layout.scale
  const far = (probe.faceRadius + depthMm) * layout.scale
  return `M${at(-1, 0)}A${near} ${near} 0 0 0 ${at(1, 0)}L${at(1, depthMm)}A${far} ${far} 0 0 1 ${at(-1, depthMm)}Z`
}

function Overlay({
  scanner,
  layout,
  probe,
  size,
}: {
  scanner: Scanner
  layout: ImageLayout
  probe: Transducer
  size: Size
}) {
  const state = useStore(scanner.state)
  const { scan } = useStore(scanner.live)
  const dragging = useRef<'a' | 'b' | 'line' | null>(null)
  const depthMm = state.depthCm * 10
  const imageHeight = layout.height
  const point = (p: PlanePoint) => ({
    x: layout.centerX + p.x * layout.scale,
    y: layout.top + p.y * layout.scale,
  })
  const local = (event: PointerEvent<SVGElement>) => {
    const svg = event.currentTarget.ownerSVGElement ?? (event.currentTarget as SVGSVGElement)
    const box = svg.getBoundingClientRect()
    return { px: event.clientX - box.left, py: event.clientY - box.top }
  }
  const plane = (px: number, py: number): PlanePoint | null =>
    pixelToBeam(probe, depthMm, layout, px, py)
      ? { x: (px - layout.centerX) / layout.scale, y: (py - layout.top) / layout.scale }
      : null

  const down = (event: PointerEvent<SVGSVGElement>) => {
    const { px, py } = local(event)
    if (state.measuring) {
      const at = plane(px, py)
      if (!at) return
      const ends = state.caliper
      const grab = (p: PlanePoint) => Math.hypot(p.x - at.x, p.y - at.y) * layout.scale < 16
      if (ends && grab(ends.a)) dragging.current = 'a'
      else if (ends && grab(ends.b)) dragging.current = 'b'
      else {
        dragging.current = 'b'
        scanner.state.set({ caliper: { a: at, b: at } })
      }
      event.currentTarget.setPointerCapture(event.pointerId)
    } else if (state.motionTrace && py < imageHeight) {
      dragging.current = 'line'
      event.currentTarget.setPointerCapture(event.pointerId)
      aim(px, py)
    }
  }
  const aim = (px: number, py: number) => {
    const hit = pixelToBeam(probe, depthMm, layout, px, Math.max(py, layout.top + 4))
    if (hit) scanner.state.set({ traceBeam: Math.max(-0.95, Math.min(0.95, hit.beam)) })
  }
  const move = (event: PointerEvent<SVGSVGElement>) => {
    const held = dragging.current
    if (!held) return
    const { px, py } = local(event)
    if (held === 'line') return aim(px, py)
    const at = plane(px, py)
    if (at && state.caliper) scanner.state.set({ caliper: { ...state.caliper, [held]: at } })
  }
  const up = () => {
    dragging.current = null
    if (state.caliper && caliperMm(state.caliper) < 1.5) scanner.state.set({ caliper: null })
  }

  const patient = scanner.patient
  const needle =
    state.needle && patient && state.status === 'ready'
      ? {
          run: runNeedle(patient, scanner.frame, probe, state.needle, scanner.motion.breathMm),
          pose: state.needle,
        }
      : null
  const names =
    state.names && scan && patient && !scanner.moving
      ? spread(
          placeNames(
            patient,
            scanner.frame,
            scan.now,
            (beam) => beamRay(scanner.frame, probe, beam),
            scanner.motion.breathMm,
          ).map(({ tissue, beam, depth }) => ({
            text: TISSUE_LABEL[tissue],
            ...beamToPixel(probe, layout, beam, depth),
          })),
          size,
        )
      : []

  const every = probe.kind === 'linear' ? 1 : 5
  const line = [
    beamToPixel(probe, layout, state.traceBeam, 0),
    beamToPixel(probe, layout, state.traceBeam, depthMm),
  ]
  const dot = beamToPixel(probe, layout, -1, 0)

  return (
    <svg
      width={size.w}
      height={size.h}
      className={cn(
        'absolute inset-0',
        (state.measuring || state.motionTrace) && 'cursor-crosshair',
      )}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <defs>
        <clipPath id="us-sector">
          <path d={sectorPath(probe, layout, depthMm)} />
        </clipPath>
        <linearGradient id="us-steel" x1="0" x2="1">
          <stop offset="0" stopColor="#f8fafc" />
          <stop offset="1" stopColor="#cbd5e1" />
        </linearGradient>
      </defs>

      <circle
        // Beside the image, or just inside it where there is no room beside.
        cx={size.w < 480 && probe.kind === 'linear' ? dot.x + 11 : Math.max(10, dot.x - 13)}
        cy={Math.max(13, dot.y + 9)}
        r={5}
        fill="#34d399"
      >
        <title>Marker side of the probe</title>
      </circle>

      {Array.from({ length: Math.floor(state.depthCm) + 1 }, (_, cm) => {
        const y = layout.top + cm * 10 * layout.scale
        const major = cm % every === 0
        return (
          <g key={cm}>
            <line x1={size.w - (major ? 14 : 9)} x2={size.w - 4} y1={y} y2={y} stroke="#94a3b8" />
            {major && cm > 0 ? (
              <text x={size.w - 18} y={y + 3.5} textAnchor="end" fontSize={11} fill="#cbd5e1">
                {cm}
              </text>
            ) : null}
          </g>
        )
      })}

      {state.motionTrace ? (
        <line
          x1={line[0].x}
          y1={line[0].y}
          x2={line[1].x}
          y2={line[1].y}
          stroke="#7dd3fc"
          strokeWidth={1.5}
          strokeDasharray="5 5"
          tabIndex={0}
          role="slider"
          aria-label="M-mode line"
          aria-orientation="horizontal"
          aria-valuemin={-95}
          aria-valuemax={95}
          aria-valuenow={Math.round(state.traceBeam * 100)}
          className="outline-none focus-visible:[stroke-width:3]"
          onKeyDown={(event) => {
            const step = { ArrowLeft: -0.04, ArrowRight: 0.04 }[event.key]
            if (!step) return
            event.preventDefault()
            event.stopPropagation()
            const beam = Math.max(-0.95, Math.min(0.95, state.traceBeam + step))
            scanner.state.set({ traceBeam: beam })
          }}
        />
      ) : null}

      {needle ? <NeedleShaft needle={needle} point={point} scale={layout.scale} /> : null}

      {names.map(({ text, x, y }) => (
        <text
          key={text}
          x={x}
          y={y}
          textAnchor="middle"
          fontSize={12.5}
          fontWeight={600}
          fill="#fde68a"
          stroke="#000"
          strokeWidth={3.5}
          paintOrder="stroke"
        >
          {text}
        </text>
      ))}

      {state.caliper ? (
        <Calipers
          caliper={state.caliper}
          point={point}
          size={size}
          onMove={(caliper) => scanner.state.set({ caliper })}
        />
      ) : null}
    </svg>
  )
}

/** Keep names inside the picture and off each other. */
function spread(list: { text: string; x: number; y: number }[], size: Size) {
  const kept: { text: string; x: number; y: number }[] = []
  for (const item of [...list].sort((a, b) => a.y - b.y)) {
    const half = item.text.length * 3.6
    const x = Math.max(half + 4, Math.min(size.w - half - 34, item.x))
    let y = Math.max(16, Math.min(size.h - 8, item.y))
    for (const other of kept) {
      const near = Math.abs(other.x - x) < half + other.text.length * 3.6 + 6
      if (near && Math.abs(other.y - y) < 16) y = other.y + 16
    }
    kept.push({ text: item.text, x, y })
  }
  return kept
}

function NeedleShaft({
  needle: { run, pose },
  point,
  scale,
}: {
  needle: { run: ReturnType<typeof runNeedle>; pose: { side: 1 | -1; angle: number } }
  point: (p: PlanePoint) => { x: number; y: number }
  scale: number
}) {
  const angle = (pose.angle * Math.PI) / 180
  const across = -pose.side * Math.sin(angle)
  const down = Math.cos(angle)
  const along = (s: number) => point({ x: run.entry.x + across * s, y: run.entry.y + down * s })
  const entry = point(run.entry)
  const tip = point(run.tip)
  const end = along(NEEDLE_MAX_MM)
  // Sound trapped in the shaft draws fainter copies deeper down.
  const echo = (n: number) => ({ dx: 0, dy: n * 1.7 * scale })
  return (
    <g>
      <g clipPath="url(#us-sector)">
        <line
          x1={tip.x}
          y1={tip.y}
          x2={end.x}
          y2={end.y}
          stroke="#7dd3fc"
          strokeDasharray="3 7"
          strokeWidth={1.25}
          opacity={0.9}
        />
        {run.advance > 0 ? (
          <>
            {[1, 2].map((n) => (
              <line
                key={n}
                x1={entry.x}
                y1={entry.y + echo(n).dy}
                x2={tip.x}
                y2={tip.y + echo(n).dy}
                stroke="#fff"
                strokeWidth={1.2}
                opacity={0.22 / n}
              />
            ))}
            <line
              x1={entry.x}
              y1={entry.y}
              x2={tip.x}
              y2={tip.y}
              stroke="#f8fafc"
              strokeWidth={2.4}
              opacity={0.9}
            />
            <circle cx={tip.x} cy={tip.y} r={3} fill="#fff" />
          </>
        ) : null}
      </g>
      <path
        d={`M${entry.x} ${entry.y}l${-across * 26} ${-down * 26}`}
        stroke="url(#us-steel)"
        strokeWidth={4}
        strokeLinecap="round"
      />
      <circle cx={entry.x} cy={entry.y} r={4} fill="none" stroke="#7dd3fc" strokeWidth={1.5} />
    </g>
  )
}

function Calipers({
  caliper,
  point,
  size,
  onMove,
}: {
  caliper: Caliper
  point: (p: PlanePoint) => { x: number; y: number }
  size: Size
  onMove: (caliper: Caliper) => void
}) {
  const a = point(caliper.a)
  const b = point(caliper.b)
  const nudge = (end: 'a' | 'b') => (event: KeyboardEvent<SVGGElement>) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[
      event.key
    ]
    if (!step) return
    event.preventDefault()
    event.stopPropagation()
    onMove({ ...caliper, [end]: { x: caliper[end].x + step[0], y: caliper[end].y + step[1] } })
  }
  const label = `${caliperMm(caliper).toFixed(0)} mm`
  const x = Math.min(size.w - 60, Math.max(a.x, b.x) + 12)
  return (
    <g>
      <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#fbbf24" strokeDasharray="2 4" />
      {(['a', 'b'] as const).map((end) => {
        const p = end === 'a' ? a : b
        return (
          <g
            key={end}
            tabIndex={0}
            role="button"
            aria-label={`Caliper ${end === 'a' ? 'one' : 'two'}. Arrow keys move it.`}
            onKeyDown={nudge(end)}
            className="cursor-move outline-none [&:focus-visible>circle]:opacity-60"
          >
            <circle cx={p.x} cy={p.y} r={13} fill="#fbbf24" opacity={0.001} />
            <path
              d={`M${p.x - 7} ${p.y}h14M${p.x} ${p.y - 7}v14`}
              stroke="#fbbf24"
              strokeWidth={1.75}
            />
          </g>
        )
      })}
      <text
        x={x}
        y={(a.y + b.y) / 2 + 5}
        fontSize={15}
        fontWeight={700}
        fill="#fbbf24"
        stroke="#000"
        strokeWidth={4}
        paintOrder="stroke"
      >
        {label}
      </text>
    </g>
  )
}
