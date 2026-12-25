import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { Group } from 'three'

import { PoseStore } from '@/features/procedure-course/stage/pose'
import type { SceneLabel, Vec3 } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  usePoseFrame,
  type View,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { barrelGeometry, useBarrelMaterial } from './Barrel'
import { Tool, type ToolId } from './Tools'
import { StillAirway } from './Stage'

export interface KitPose {
  /** 0 assembled, 1 taken apart */
  apart: number
  /** 0 bronchoscope with side holes, 1 the shorter tracheoscope */
  short: number
  /** jaws of the forceps, 0 closed, 1 open */
  bite: number
}
export type KitStore = PoseStore<KitPose>
export const kitStore = (pose: Partial<KitPose> = {}): KitStore =>
  new PoseStore<KitPose>({ apart: 0, short: 0, bite: 0, ...pose })

export const BARREL = { long: 400, short: 300 }

function Tube({ length, holes }: { length: number; holes: boolean }) {
  const geometry = useMemo(() => barrelGeometry(length), [length])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} material={useBarrelMaterial(length, holes)} />
}

function Rod({ from, to, radius }: { from: number; to: number; radius: number }) {
  return (
    <mesh position={[0, (from + to) / 2, 0]}>
      <cylinderGeometry args={[radius, radius, to - from, 40]} />
      <meshPhysicalMaterial color="#aab1b7" metalness={0.92} roughness={0.3} />
    </mesh>
  )
}

/** Where each group goes when the set is taken apart: the offset from its working position. */
const APART: Record<'caps' | 'optic' | 'circuit' | 'head', Vec3> = {
  caps: [0, 42, 0],
  optic: [0, 150, 0],
  circuit: [46, 0, 0],
  head: [0, 26, 0],
}

function Part({
  store,
  move,
  children,
}: {
  store: KitStore
  move: Vec3
  children: React.ReactNode
}) {
  const group = useRef<Group>(null)
  usePoseFrame(store, ({ apart }) =>
    group.current?.position.set(move[0] * apart, move[1] * apart, move[2] * apart),
  )
  return <group ref={group}>{children}</group>
}

function Set({ store, length }: { store: KitStore; length: number }) {
  const show = (...ids: ToolId[]) => ids.map((id) => <Tool key={id} id={id} />)
  return (
    <group position={[0, -length, 0]}>
      <Tube length={length} holes={length === BARREL.long} />
      <group position={[0, length, 0]}>
        <Part store={store} move={APART.head}>
          {show('ports')}
        </Part>
        <Part store={store} move={APART.caps}>
          {show('axial-cap')}
        </Part>
        <Part store={store} move={[-30, 56, 0]}>
          {show('oblique-cap')}
        </Part>
        <Part store={store} move={[APART.circuit[0], APART.head[1], 0]}>
          {show('elbow', 'hose')}
        </Part>
        <Part store={store} move={APART.optic}>
          <Rod from={-length + 11} to={76} radius={2.75} />
          {show('eyepiece', 'light-cable', 'camera', 'camera-buttons')}
        </Part>
      </group>
    </group>
  )
}

export const KIT_VIEWS = {
  whole: { view: { position: [0.12, 0.35, 1], target: [84, 10, 0] }, width: 720, height: 250 },
  head: { view: { position: [0.3, 0.4, 1], target: [-46, 6, 0] }, width: 250, height: 170 },
  tip: { view: { position: [0.1, 0.9, 0.55], target: [318, 0, 0] }, width: 190, height: 90 },
} satisfies Record<string, { view: View; width: number; height: number }>

/** The assembled set lying with its tip to the right; it can be taken apart. */
export function KitScene({
  store,
  length = BARREL.long,
  labels = [],
  view = 'whole',
  still,
}: {
  store: KitStore
  length?: number
  labels?: SceneLabel[]
  view?: keyof typeof KIT_VIEWS
  still?: boolean
}) {
  const frame = KIT_VIEWS[view]
  return (
    <StageCanvas
      label="Rigid bronchoscope with its ports, caps, breathing circuit, telescope and camera"
      camera={{ position: [120, 160, 900], fov: 24, near: 20, far: 4000 }}
      still={
        <StillAirway note="The 3D view cannot run in this browser. Each part is described in the text." />
      }
    >
      <StudioLight />
      <ViewControls
        view={frame.view}
        width={frame.width}
        height={frame.height}
        still={still}
        maxDistance={2400}
      />
      <Suspense fallback={<StageLoading text="Loading the instruments…" />}>
        {/* Barrel along the screen, tip to the right, circuit port up. */}
        <group rotation={[0, 0, Math.PI / 2]}>
          <Set store={store} length={length} />
          <SceneLabels labels={labels} />
        </group>
      </Suspense>
    </StageCanvas>
  )
}
