import { Environment, Html, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { type ReactNode, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { PerspectiveCamera } from 'three'
import type { OrbitControls as Orbit } from 'three-stdlib'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'

import type { SceneLabel, Vec3 } from './label'
import type { PoseStore } from './pose'

/** Runs once per new pose, and asks for a frame whenever the pose changes. */
export function usePoseFrame<P>(store: PoseStore<P>, apply: (pose: P) => void) {
  const invalidate = useThree((state) => state.invalidate)
  const last = useRef<P | null>(null)
  useEffect(() => {
    invalidate()
    return store.subscribe(() => invalidate())
  }, [store, invalidate])
  useFrame(() => {
    if (last.current === store.current) return
    last.current = store.current
    apply(store.current)
  }, -1)
}

export function StageLoading({ text }: { text: string }) {
  return (
    <Html center>
      <p className="whitespace-nowrap rounded-full bg-slate-950/80 px-4 py-2 text-sm text-slate-200">
        {text}
      </p>
    </Html>
  )
}

export function StudioLight() {
  return (
    <>
      <Environment frames={1} resolution={128}>
        <Lightformer intensity={2.6} color="#fff6ea" position={[2, 5, 3]} scale={[7, 5, 1]} />
        <Lightformer intensity={1.8} color="#dcecff" position={[-6, 1, 3]} scale={[3, 7, 1]} />
        <Lightformer intensity={2.2} color="#bfe4ff" position={[3, 1, -6]} scale={[8, 3, 1]} />
      </Environment>
      <hemisphereLight args={['#fff8f0', '#4d627c', 0.55]} />
      <directionalLight position={[120, 260, 220]} color="#fff3e6" intensity={1.55} />
      <directionalLight position={[-200, 90, 120]} color="#dcebff" intensity={0.75} />
    </>
  )
}

export function StageCanvas({
  children,
  label,
  camera,
  className,
  still,
  exposure = 1.02,
}: {
  children: ReactNode
  label: string
  camera: { position: Vec3; fov: number; near?: number; far?: number }
  className?: string
  /** Shown when the browser cannot draw 3D. */
  still: ReactNode
  exposure?: number
}) {
  const [lost, setLost] = useState(false)
  if (lost || (typeof window !== 'undefined' && typeof WebGL2RenderingContext === 'undefined'))
    return still
  return (
    <CanvasErrorBoundary fallback={still}>
      <Canvas
        role="img"
        aria-label={label}
        className={className}
        camera={{ near: camera.near ?? 5, far: camera.far ?? 1600, ...camera }}
        gl={{ antialias: true, alpha: true }}
        dpr={[1, 2]}
        frameloop="demand"
        onCreated={({ gl }) => {
          gl.toneMappingExposure = exposure
          gl.domElement.addEventListener('webglcontextlost', () => setLost(true), { once: true })
        }}
      >
        {children}
      </Canvas>
    </CanvasErrorBoundary>
  )
}

export interface View {
  position: Vec3
  target: Vec3
}

/** Frames a view for the canvas shape, and glides when the view changes. */
export function ViewControls({
  view,
  width,
  height,
  still,
  minDistance = 60,
  maxDistance = 1400,
}: {
  view: View
  /** Size of the region that must stay on screen, mm. */
  width: number
  height: number
  still?: boolean
  minDistance?: number
  maxDistance?: number
}) {
  const controls = useRef<Orbit>(null)
  const { camera, size, invalidate } = useThree()
  const move = useRef<{ from: View; t: number } | null>(null)
  const first = useRef(true)
  const goal = useMemo(() => {
    const lens = camera as PerspectiveCamera
    const half = Math.tan(((lens.fov / 2) * Math.PI) / 180)
    const aspect = size.width / Math.max(size.height, 1)
    const distance = Math.max(height / 2 / half, width / 2 / half / aspect)
    const [x, y, z] = view.position
    const n = Math.hypot(x, y, z)
    return {
      target: view.target,
      position: [
        view.target[0] + (x / n) * distance,
        view.target[1] + (y / n) * distance,
        view.target[2] + (z / n) * distance,
      ] as Vec3,
    }
  }, [camera, height, size.height, size.width, view, width])
  useLayoutEffect(() => {
    const orbit = controls.current
    if (!orbit) return
    if (first.current || still) {
      first.current = false
      camera.position.set(...goal.position)
      orbit.target.set(...goal.target)
      orbit.update()
    } else {
      move.current = {
        from: {
          position: camera.position.toArray() as Vec3,
          target: orbit.target.toArray() as Vec3,
        },
        t: 0,
      }
    }
    invalidate()
  }, [camera, goal, invalidate, still])
  useFrame((_, dt) => {
    const orbit = controls.current
    if (!move.current || !orbit) return
    const m = move.current
    m.t = Math.min(1, m.t + Math.min(dt, 0.05) / 0.8)
    const e = m.t * m.t * (3 - 2 * m.t)
    camera.position.set(...(m.from.position.map((v, i) => v + (goal.position[i] - v) * e) as Vec3))
    orbit.target.set(...(m.from.target.map((v, i) => v + (goal.target[i] - v) * e) as Vec3))
    orbit.update()
    if (m.t >= 1) move.current = null
    else invalidate()
  })
  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enablePan={false}
      enableDamping={false}
      minDistance={minDistance}
      maxDistance={maxDistance}
      onStart={() => {
        move.current = null
      }}
    />
  )
}

const TONES = {
  default: 'bg-slate-950/80 text-slate-100 ring-white/15',
  danger: 'bg-rose-950/90 text-rose-100 ring-rose-300/40',
  target: 'bg-cyan-950/90 text-cyan-100 ring-cyan-300/50',
}

export function SceneLabels({ labels }: { labels: SceneLabel[] }) {
  return (
    <>
      {labels.map(({ text, at, dx = 0, dy = -34, tone = 'default' }) => (
        <Html key={text} position={at} zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
          <svg
            width={Math.abs(dx) + 8}
            height={Math.abs(dy) + 8}
            className="absolute overflow-visible"
            aria-hidden
          >
            <line x1={0} y1={0} x2={dx} y2={dy} stroke="rgba(226,240,250,.75)" strokeWidth={1.2} />
            <circle r={2.6} fill="#f1f7fb" />
          </svg>
          <span
            className={`absolute whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-medium ring-1 ${TONES[tone]}`}
            style={{
              left: dx,
              top: dy,
              transform: `translate(${dx > 4 ? '0' : dx < -4 ? '-100%' : '-50%'}, ${dy > 0 ? '0' : '-100%'})`,
            }}
          >
            {text}
          </span>
        </Html>
      ))}
    </>
  )
}
