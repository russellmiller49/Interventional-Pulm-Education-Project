import { Environment, Html, Lightformer, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  type ReactNode,
  Suspense,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { Group, PerspectiveCamera, PointLight } from 'three'
import type { OrbitControls as Orbit } from 'three-stdlib'

import { CanvasErrorBoundary } from '@/components/airway-anatomy-lesson/CanvasErrorBoundary'

import { Instruments, usePoseFrame } from './Instruments'
import { NECK_SECTION, NeckModel, SectionFace } from './NeckModel'
import type { PoseStore } from './pose'
import { oralPath, tractPath, type Vec3 } from './space'
import type { SceneLabel } from './sceneLabel'
import { createTissueUniforms, setTissue, type TissueUniforms } from './tissue'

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

export function Loading() {
  return (
    <Html center>
      <p className="whitespace-nowrap rounded-full bg-slate-950/80 px-4 py-2 text-sm text-slate-200">
        Loading the neck model…
      </p>
    </Html>
  )
}

function StillSection({ note }: { note: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={NECK_SECTION}
        alt="Midline section of the neck: skin, thyroid isthmus over tracheal rings 2 and 3, tracheal lumen, esophagus and spine, with the innominate artery crossing in front of the trachea low in the neck"
        className="min-h-0 flex-1 object-contain"
      />
      <p className="max-w-md text-sm text-slate-300">{note}</p>
    </div>
  )
}

export function StageCanvas({
  children,
  label,
  camera,
  className,
}: {
  children: ReactNode
  label: string
  camera: { position: Vec3; fov: number; near?: number; far?: number }
  className?: string
}) {
  const [lost, setLost] = useState(false)
  const still = (
    <StillSection note="The 3D view cannot run in this browser. The section shows the same anatomy, and every step is described in the text." />
  )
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
          gl.toneMappingExposure = 1.02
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
}: {
  view: View
  /** Size of the region that must stay on screen, mm. */
  width: number
  height: number
  still?: boolean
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
      minDistance={60}
      maxDistance={900}
      onStart={() => {
        move.current = null
      }}
    />
  )
}

/** Patient on their back, head to the left, seen from their right side. */
export function Supine({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useLayoutEffect(() => {
    // x (patient left) goes away from the viewer, y (cranial) to the left, z (anterior) up.
    group.current?.matrix.set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1)
  }, [])
  return (
    <group ref={group} matrixAutoUpdate={false}>
      {children}
    </group>
  )
}

export function useTissue(cut: boolean) {
  return useMemo(() => {
    const uniforms = createTissueUniforms()
    uniforms.uSite.value.z = cut ? 1 : 0
    return uniforms
  }, [cut])
}

export function TissueDriver({ store, uniforms }: { store: PoseStore; uniforms: TissueUniforms }) {
  usePoseFrame(store, (pose) => setTissue(uniforms, pose))
  return null
}

// Behind the cut face only the far wall of the airway and the skin can be seen.
const BEHIND_CUT = new Set(['skin', 'airway-wall', 'epiglottis', 'arytenoids'])
const showInCut = (mesh: string) => BEHIND_CUT.has(mesh)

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

const CUT_VIEW: View = { position: [0.14, 0.3, 1], target: [13, 21, 0] }
const CLOSE_VIEW: View = { position: [0.14, 0.32, 1], target: [16, 16, 0] }

/** The midline cutaway with every instrument, driven by a pose store. */
export function CutawayScene({
  store,
  labels = [],
  close = false,
  still,
  view,
  children,
}: {
  store: PoseStore
  labels?: SceneLabel[]
  /** Extra objects, in the tracheal frame. */
  children?: ReactNode
  close?: boolean
  still?: boolean
  view?: View
}) {
  const uniforms = useTissue(true)
  return (
    <StageCanvas
      label="Midline cutaway of the neck, patient lying face up with the head to the left"
      camera={{ position: [60, 80, 420], fov: 24 }}
    >
      <StudioLight />
      <ViewControls
        view={view ?? (close ? CLOSE_VIEW : CUT_VIEW)}
        width={close ? 104 : 176}
        height={close ? 84 : 130}
        still={still}
      />
      <Suspense fallback={<Loading />}>
        <Supine>
          <NeckModel uniforms={uniforms} show={showInCut} />
          <SectionFace uniforms={uniforms} />
          <Instruments store={store} />
          <SceneLabels labels={labels} />
          {children}
        </Supine>
        <TissueDriver store={store} uniforms={uniforms} />
      </Suspense>
    </StageCanvas>
  )
}

const INSIDE = new Set(['airway-wall', 'carina'])
const showInside = (mesh: string) => INSIDE.has(mesh)

function ScopeCamera({ store }: { store: PoseStore }) {
  const light = useRef<PointLight>(null)
  const { camera } = useThree()
  usePoseFrame(store, (pose) => {
    const p =
      pose.scopeVia > 0.5 ? tractPath(pose.scopeAt, pose.level) : oralPath(pose.ettTip + pose.scope)
    // The front of the airway stays at 12 o'clock all the way round the bend.
    camera.up.set(0, p.tz, -p.ty)
    camera.position.set(0, p.y, p.z + 0.4)
    camera.lookAt(0, p.y + p.ty * 60, p.z + 0.4 + p.tz * 60)
    light.current?.position.set(0.9, p.y + p.ty, p.z + p.tz + 1)
  })
  return <pointLight ref={light} color="#fff4e4" intensity={95} distance={0} decay={1.25} />
}

/** What the bronchoscope shows: front of the trachea at 12 o'clock, patient's right on the right. */
export function ScopeScene({ store, children }: { store: PoseStore; children?: ReactNode }) {
  const uniforms = useTissue(false)
  return (
    <StageCanvas
      label="Bronchoscope view down the trachea, front wall at 12 o'clock"
      camera={{ position: [0, 5, 0], fov: 96, near: 0.4, far: 400 }}
    >
      <ambientLight intensity={0.16} color="#ffd9c4" />
      <Environment frames={1} resolution={64}>
        <Lightformer intensity={0.5} color="#ffe9d6" position={[0, 5, 0]} scale={[8, 8, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <NeckModel uniforms={uniforms} show={showInside} inside />
        <Instruments store={store} inside />
        {children}
        <TissueDriver store={store} uniforms={uniforms} />
      </Suspense>
      <ScopeCamera store={store} />
    </StageCanvas>
  )
}

/** Round bronchoscope picture with its clock marks. */
export function ScopeFrame({
  store,
  clock = true,
  className = '',
  children,
}: {
  store: PoseStore
  clock?: boolean
  className?: string
  /** Extra objects in the airway, in the tracheal frame. */
  children?: ReactNode
}) {
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return (
    <div className={className}>
      <figure className="relative aspect-square">
        <div className="absolute inset-0 overflow-hidden rounded-full bg-black ring-2 ring-slate-600">
          {ready && <ScopeScene store={store}>{children}</ScopeScene>}
          <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_44px_14px_rgba(0,0,0,.85)]" />
        </div>
        {clock && (
          <figcaption className="pointer-events-none absolute inset-0 text-[11px] font-semibold text-slate-100">
            <span className="absolute left-1/2 top-1.5 -translate-x-1/2 rounded bg-black/60 px-1.5">
              12 · front
            </span>
            <span className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-black/60 px-1.5">
              3
            </span>
            <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded bg-black/60 px-1.5">
              6 · back
            </span>
            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 rounded bg-black/60 px-1.5">
              9
            </span>
          </figcaption>
        )}
      </figure>
    </div>
  )
}
