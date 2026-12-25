'use client'

import { type PointerEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three'

import type { Vec3 } from '@/features/procedure-course/stage/label'

import { HIGH, LOW } from '../engine/block'
import type { AblationStore, Plane } from './pose'
import { CT_FRAGMENT, CT_VERTEX, VIEWS } from './shaders'
import type { LungUniforms } from './uniforms'

/** The lung weeks to months after treatment. */
export interface Healing {
  /** Half-size of the treated area, mm; density, HU; ground glass around it, mm; cavity, mm. */
  scar: [number, number, number, number]
  /** 0-1: contraction into a band toward the pleura. */
  band: number
  /** Radius of new growth at the edge, mm. */
  bulge: number
  /** Uptake on PET, 0-1: even rim, and one spot at the edge. */
  pet?: [number, number]
}

export interface ScanOptions {
  /** Outline of the tumor from the first scan. */
  outline?: boolean
  /** Line five millimeters around the tumor. */
  marginLine?: boolean
  /** Planned zone. */
  plan?: { at: Vec3; axis: Vec3; long: number; short: number }
  /** Ring where navigation expects the tumor. */
  target?: Vec3
  healing?: Healing
  /** The lung moved while the scanner turned. */
  smear?: boolean
  /** Image noise: 1 for cone-beam CT, less for diagnostic CT. */
  grain?: number
}

const ORDER: Record<Plane, number> = { axial: 0, coronal: 1, sagittal: 2 }
const NAMES: Record<Plane, string> = { axial: 'Axial', coronal: 'Coronal', sagittal: 'Sagittal' }
/** Letters at the left, right, top and bottom of each view. */
const SIDES: Record<Plane, [string, string, string, string]> = {
  axial: ['R', 'L', 'A', 'P'],
  coronal: ['R', 'L', 'S', 'I'],
  sagittal: ['A', 'P', 'S', 'I'],
}

const GAP = 3

/** Middle of a view: on the tumor, but moved so that the view stays inside the block. */
function hubOf(tumor: Vector3, plane: Plane, width: number, height: number, scale: number): Vec3 {
  const mm = scale / Math.max(1, Math.min(width, height))
  const across = plane === 'sagittal' ? 2 : 0
  const up = plane === 'axial' ? 2 : 1
  const hub = tumor.toArray() as Vec3
  for (const [axis, size] of [
    [across, width],
    [up, height],
  ]) {
    const half = (size * mm) / 2 + 0.5
    const low = LOW[axis] + half
    const high = HIGH[axis] - half
    hub[axis] = low > high ? (low + high) / 2 : Math.max(low, Math.min(high, hub[axis]))
  }
  return hub
}

/** Boxes for the views, as shares of the panel measured from the top left. */
function arrange(count: number, width: number, height: number) {
  const row = width / height > 1.15
  const gx = GAP / Math.max(width, 1)
  const gy = GAP / Math.max(height, 1)
  return Array.from({ length: count }, (_, i) =>
    row
      ? { x: (i * (1 + gx)) / count, y: 0, w: (1 - gx * (count - 1)) / count, h: 1 }
      : { x: 0, y: (i * (1 + gy)) / count, w: 1, h: (1 - gy * (count - 1)) / count },
  )
}

export function ScanPanel({
  lung,
  store,
  planes,
  options = {},
  scale = 54,
  label,
  loaded,
  className,
}: {
  lung: LungUniforms
  store: AblationStore
  planes: readonly Plane[]
  options?: ScanOptions
  /** Millimeters across the short side of each view. */
  scale?: number
  label: string
  loaded: boolean
  className?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const draw = useRef<() => void>(() => {})
  const [size, setSize] = useState({ width: 0, height: 0 })
  const [failed, setFailed] = useState(false)
  const boxes = useMemo(
    () => arrange(planes.length, size.width, size.height),
    [planes.length, size.height, size.width],
  )
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: CT_VERTEX,
        fragmentShader: CT_FRAGMENT,
        depthTest: false,
        uniforms: {
          ...lung.shared,
          uCross: { value: new Vector3() },
          uHub: { value: Array.from({ length: VIEWS }, () => new Vector3()) },
          uFrame: { value: Array.from({ length: VIEWS }, () => new Vector4()) },
          uPlane: { value: [0, 1, 2] },
          uViews: { value: 3 },
          uSize: { value: new Vector2(1, 1) },
          uScale: { value: 62 },
          uHalo: { value: 1 },
          uSaline: { value: 0 },
          uRing: { value: 0 },
          uMarginLine: { value: 0 },
          uCrossLines: { value: 1 },
          uGrain: { value: 1 },
          uPlan: { value: 0 },
          uPlanSize: { value: new Vector2(1, 1) },
          uPlanAt: { value: new Vector3() },
          uPlanAxis: { value: new Vector3(1, 0, 0) },
          uTarget: { value: new Vector3() },
          uTargetOn: { value: 0 },
          uHealing: { value: 0 },
          uScar: { value: new Vector4() },
          uBand: { value: 0 },
          uBulge: { value: 0 },
          uPet: { value: new Vector2() },
        },
      }),
    [lung],
  )

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let renderer: WebGLRenderer
    try {
      renderer = new WebGLRenderer({ canvas: element, antialias: false, alpha: true })
    } catch {
      setFailed(true)
      return
    }
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
    const scene = new Scene()
    const plate = new Mesh(new PlaneGeometry(2, 2), material)
    plate.frustumCulled = false
    scene.add(plate)
    const camera = new OrthographicCamera()
    let frame = 0
    draw.current = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        if (!material.uniforms.uVolume.value) return
        const pose = store.current
        material.uniforms.uCross.value.set(pose.x, pose.y, pose.z)
        material.uniforms.uHalo.value = pose.halo
        material.uniforms.uSaline.value = pose.saline
        renderer.render(scene, camera)
        element.dataset.drawn = 'true'
      })
    }
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (!width || !height) return
      renderer.setSize(width, height, false)
      setSize({ width, height })
      draw.current()
    })
    resize.observe(element.parentElement!)
    const stop = store.subscribe(() => draw.current())
    const quiet = lung.onChange(() => draw.current())
    return () => {
      stop()
      quiet()
      resize.disconnect()
      cancelAnimationFrame(frame)
      plate.geometry.dispose()
      material.dispose()
      renderer.dispose()
    }
  }, [lung, material, store])

  useEffect(() => {
    const u = material.uniforms
    const { outline, marginLine, plan, target, healing, grain = 1 } = options
    /* eslint-disable react-hooks/immutability -- three.js uniforms */
    u.uRing.value = outline ? 1 : 0
    u.uMarginLine.value = marginLine ? 1 : 0
    u.uGrain.value = grain
    u.uPlan.value = plan ? 1 : 0
    if (plan) {
      u.uPlanAt.value.set(...plan.at)
      u.uPlanAxis.value.set(...plan.axis)
      u.uPlanSize.value.set(plan.long / 2, plan.short / 2)
    }
    u.uTargetOn.value = target ? 1 : 0
    if (target) u.uTarget.value.set(...target)
    u.uHealing.value = healing ? 1 : 0
    if (healing) {
      u.uScar.value.set(...healing.scar)
      u.uBand.value = healing.band
      u.uBulge.value = healing.bulge
    }
    u.uPet.value.set(...(healing?.pet ?? [0, 0]))
    u.uScale.value = scale
    u.uViews.value = planes.length
    u.uPlane.value = Array.from({ length: VIEWS }, (_, i) => ORDER[planes[i] ?? 'axial'])
    const ratio = Math.min(2, window.devicePixelRatio)
    u.uSize.value.set(size.width * ratio, size.height * ratio)
    boxes.forEach(({ x, y, w, h }, i) => {
      u.uFrame.value[i].set(x, 1 - y - h, w, h)
      u.uHub.value[i].set(
        ...hubOf(lung.shared.uLesion.value, planes[i], w * size.width, h * size.height, scale),
      )
    })
    /* eslint-enable react-hooks/immutability */
    if (loaded) draw.current()
  })

  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = root.current!.getBoundingClientRect()
    const fx = (event.clientX - rect.left) / rect.width
    const fy = (event.clientY - rect.top) / rect.height
    const held = event.currentTarget.dataset.view
    const i =
      event.type === 'pointerdown' || held === undefined
        ? boxes.findIndex(({ x, y, w, h }) => fx >= x && fx <= x + w && fy >= y && fy <= y + h)
        : Number(held)
    if (i < 0) return
    event.currentTarget.dataset.view = String(i)
    const box = boxes[i]
    const wide = box.w * rect.width
    const high = box.h * rect.height
    const mm = scale / Math.min(wide, high)
    const u = ((fx - box.x) * rect.width - wide / 2) * mm
    const v = (high / 2 - (fy - box.y) * rect.height) * mm
    const plane = planes[i]
    const [hx, hy, hz] = hubOf(lung.shared.uLesion.value, plane, wide, high, scale)
    const keep = (n: number, axis: number) => Math.max(LOW[axis] + 1, Math.min(HIGH[axis] - 1, n))
    if (plane === 'axial') store.patch({ x: keep(hx + u, 0), z: keep(hz + v, 2) })
    if (plane === 'coronal') store.patch({ x: keep(hx + u, 0), y: keep(hy + v, 1) })
    if (plane === 'sagittal') store.patch({ z: keep(hz - u, 2), y: keep(hy + v, 1) })
  }

  if (failed)
    return (
      <p className="grid h-full place-items-center p-6 text-center text-sm text-slate-300">
        The scan needs WebGL, which this browser has turned off.
      </p>
    )
  return (
    <div
      ref={root}
      className={`relative touch-none select-none overflow-hidden bg-black ${className ?? ''}`}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        move(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event)
      }}
      onPointerUp={(event) => {
        delete event.currentTarget.dataset.view
      }}
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label={label}
        className={`absolute inset-0 h-full w-full cursor-crosshair ${options.smear ? 'blur-[5px]' : ''}`}
      />
      {boxes.map(({ x, y, w, h }, i) => {
        const plane = planes[i]
        const [left, right, top, bottom] = SIDES[plane]
        const bar = (10 / scale) * Math.min(w * size.width, h * size.height)
        const mark = 'absolute text-[11px] font-semibold text-slate-300/90'
        return (
          <div
            key={plane}
            aria-hidden
            className="pointer-events-none absolute"
            style={{
              left: `${x * 100}%`,
              top: `${y * 100}%`,
              width: `${w * 100}%`,
              height: `${h * 100}%`,
            }}
          >
            <span className="absolute left-1.5 top-1.5 rounded bg-slate-950/75 px-1.5 text-xs font-semibold text-cyan-100">
              {NAMES[plane]}
            </span>
            <span className={`${mark} left-1.5 top-1/2`}>{left}</span>
            <span className={`${mark} right-1.5 top-1/2`}>{right}</span>
            <span className={`${mark} left-1/2 top-1`}>{top}</span>
            <span className={`${mark} bottom-0.5 left-1/2`}>{bottom}</span>
            <span className="absolute bottom-2 right-2 flex flex-col items-end text-[10px] text-slate-300">
              10 mm
              <span className="h-1 border-x border-b border-slate-300" style={{ width: bar }} />
            </span>
          </div>
        )
      })}
    </div>
  )
}
