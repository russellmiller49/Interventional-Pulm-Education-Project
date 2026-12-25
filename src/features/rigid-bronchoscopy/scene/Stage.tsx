import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { type ReactNode, Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { type Group, Matrix4, type PointLight } from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  usePoseFrame,
  type View,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { BRONCHI_MODEL, FACE_MODEL, HEAD_MODEL, MidlineSection, Parts, SECTION } from './Anatomy'
import { BarrelInUse } from './Barrel'
import { Laryngoscope, StomaTract, TrachealTube } from './OtherWays'
import type { RigidStore } from './pose'
import { Guarding, InstrumentHead } from './Tools'
import { axisOf, TABLE_TILT } from './space'
import { createTissue, setTissue, type TissueUniforms } from './tissue'

export function StillAirway({ note }: { note: string }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 p-4 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={SECTION}
        alt="Midline section of the head and neck in the position for rigid bronchoscopy: head extended, mouth open, and a straight line from the upper teeth past the tongue and epiglottis into the trachea"
        className="min-h-0 flex-1 object-contain"
      />
      <p className="max-w-md text-sm text-slate-300">{note}</p>
    </div>
  )
}

const STILL = (
  <StillAirway note="The 3D view cannot run in this browser. The section shows the same anatomy, and every step is described in the text." />
)

/** Patient on their back, head to the left, seen from their right side; the table is level. */
export function OnTable({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null)
  useLayoutEffect(() => {
    if (!group.current) return
    // x (patient left) goes away from the viewer, y (cranial) to the left, z (anterior) up.
    const supine = new Matrix4().set(0, -1, 0, 0, 0, 0, 1, 0, -1, 0, 0, 0, 0, 0, 0, 1)
    group.current.matrix.makeRotationZ(-TABLE_TILT).multiply(supine)
    group.current.matrixWorldNeedsUpdate = true
  }, [])
  return (
    <group ref={group} matrixAutoUpdate={false}>
      {children}
    </group>
  )
}

export function TissueDriver({ store, uniforms }: { store: RigidStore; uniforms: TissueUniforms }) {
  usePoseFrame(store, (pose) => setTissue(uniforms, pose))
  return null
}

/** What leads the barrel in, when it does not find its own way through the mouth. */
export type WayIn = 'blade' | 'tube' | 'stoma'

function WayOf({
  way,
  store,
  uniforms,
  half,
}: {
  way?: WayIn
  store: RigidStore
  uniforms: TissueUniforms
  half?: boolean
}) {
  if (way === 'blade') return <Laryngoscope store={store} />
  if (way === 'tube') return <TrachealTube store={store} />
  if (way === 'stoma') return <StomaTract uniforms={uniforms} half={half} />
  return null
}

export function useTissue(cut: boolean) {
  return useMemo(() => createTissue(cut), [cut])
}

export const VIEWS = {
  whole: { view: { position: [0.06, 0.1, 1], target: [-62, -40, 0] }, width: 350, height: 300 },
  throat: { view: { position: [0.1, 0.16, 1], target: [-62, -16, 0] }, width: 230, height: 150 },
  larynx: { view: { position: [0.12, 0.2, 1], target: [-34, -8, 0] }, width: 130, height: 92 },
  trachea: { view: { position: [0.1, 0.16, 1], target: [6, 4, 0] }, width: 230, height: 130 },
  neck: { view: { position: [0.1, 0.2, 1], target: [14, 20, 0] }, width: 210, height: 130 },
} satisfies Record<string, { view: View; width: number; height: number }>

const CUT_HEAD = [
  'throat',
  'epiglottis-half',
  'teeth-upper',
  'teeth-lower',
  'gum-upper',
  'gum-lower',
]
const INSIDE_HEAD = ['throat', 'epiglottis', 'teeth-upper', 'teeth-lower', 'gum-upper', 'gum-lower']

/** Midline cutaway of head, neck and trachea with the barrel in place. */
export function CutawayScene({
  store,
  labels = [],
  view = 'throat',
  still,
  way,
  children,
}: {
  store: RigidStore
  labels?: SceneLabel[]
  view?: keyof typeof VIEWS
  still?: boolean
  way?: WayIn
  children?: ReactNode
}) {
  const uniforms = useTissue(true)
  const frame = VIEWS[view]
  return (
    <StageCanvas
      label="Midline cutaway of the head and airway, patient lying face up with the head to the left"
      camera={{ position: [40, 60, 700], fov: 24, near: 20, far: 3000 }}
      still={STILL}
    >
      <StudioLight />
      <ViewControls view={frame.view} width={frame.width} height={frame.height} still={still} />
      <Suspense fallback={<StageLoading text="Loading the airway model…" />}>
        <OnTable>
          <Parts url={HEAD_MODEL} names={CUT_HEAD} uniforms={uniforms} />
          <Parts url={FACE_MODEL} names={['face']} uniforms={uniforms} />
          <Parts url={BRONCHI_MODEL} names={['bronchi']} uniforms={uniforms} />
          <MidlineSection uniforms={uniforms} />
          <BarrelInUse store={store} length={way === 'stoma' ? 300 : 400} holes={way !== 'stoma'}>
            <InstrumentHead />
          </BarrelInUse>
          <Guarding store={store} uniforms={uniforms} />
          <WayOf way={way} store={store} uniforms={uniforms} half />
          <SceneLabels labels={labels} />
          {children}
        </OnTable>
        <TissueDriver store={store} uniforms={uniforms} />
      </Suspense>
    </StageCanvas>
  )
}

function OpticCamera({ store }: { store: RigidStore }) {
  const light = useRef<PointLight>(null)
  const { camera } = useThree()
  usePoseFrame(store, (pose) => {
    const { tip, along, front } = axisOf(pose)
    const y = tip[0] - along[0] * pose.optic
    const z = tip[1] - along[1] * pose.optic
    camera.up.set(0, front[0], front[1])
    camera.position.set(0, y, z)
    camera.lookAt(0, y + along[0] * 50, z + along[1] * 50)
    light.current?.position.set(0, y + along[0] + front[0] * 1.6, z + along[1] + front[1] * 1.6)
  })
  return <pointLight ref={light} color="#fff4e4" intensity={150} distance={0} decay={1.3} />
}

/** What the telescope shows: front of the patient at 12 o'clock, patient's right on the right. */
export function TelescopeScene({
  store,
  way,
  children,
}: {
  store: RigidStore
  way?: WayIn
  children?: ReactNode
}) {
  const uniforms = useTissue(false)
  return (
    <StageCanvas
      label="Telescope view through the barrel, front of the patient at 12 o'clock"
      camera={{ position: [0, 100, 0], fov: 84, near: 0.4, far: 500 }}
      still={null}
      exposure={0.95}
    >
      <ambientLight intensity={0.14} color="#ffd9c4" />
      <Environment frames={1} resolution={64}>
        <Lightformer intensity={0.5} color="#ffe9d6" position={[0, 5, 0]} scale={[8, 8, 1]} />
      </Environment>
      <Suspense fallback={null}>
        <Parts url={HEAD_MODEL} names={INSIDE_HEAD} uniforms={uniforms} inside />
        <Parts url={BRONCHI_MODEL} names={['bronchi']} uniforms={uniforms} inside />
        <Parts url={FACE_MODEL} names={['face']} uniforms={uniforms} inside />
        <BarrelInUse store={store} holes={way !== 'stoma'} />
        <WayOf way={way} store={store} uniforms={uniforms} />
        {children}
        <TissueDriver store={store} uniforms={uniforms} />
      </Suspense>
      <OpticCamera store={store} />
    </StageCanvas>
  )
}

const DRACO = '/fluoroview/draco/'
export const preloadAirway = () =>
  [HEAD_MODEL, BRONCHI_MODEL, FACE_MODEL].forEach((url) => useGLTF.preload(url, DRACO))

const HOURS = [
  ['12 · front', 'left-1/2 top-1.5 -translate-x-1/2'],
  ['3 · right', 'right-1.5 top-1/2 -translate-y-1/2'],
  ['6 · back', 'bottom-1.5 left-1/2 -translate-x-1/2'],
  ['9 · left', 'left-1.5 top-1/2 -translate-y-1/2'],
]

/** Round telescope picture with its clock marks. */
export function TelescopeFrame({
  store,
  clock = true,
  className = '',
  way,
  children,
}: {
  store: RigidStore
  way?: WayIn
  clock?: boolean
  className?: string
  children?: ReactNode
}) {
  return (
    <figure className={`relative aspect-square ${className}`}>
      <div className="absolute inset-0 overflow-hidden rounded-full bg-black ring-2 ring-slate-600">
        <TelescopeScene store={store} way={way}>
          {children}
        </TelescopeScene>
        <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_44px_14px_rgba(0,0,0,.85)]" />
      </div>
      {clock && (
        <figcaption className="pointer-events-none absolute inset-0 text-[11px] font-semibold text-slate-100">
          {HOURS.map(([text, at]) => (
            <span key={text} className={`absolute rounded bg-black/60 px-1.5 ${at}`}>
              {text}
            </span>
          ))}
        </figcaption>
      )}
    </figure>
  )
}
