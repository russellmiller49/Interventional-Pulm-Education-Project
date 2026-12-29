import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { type Group, type Mesh, MeshPhysicalMaterial, type MeshStandardMaterial } from 'three'

import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import { AIRWAY, rig, useJoints } from './joints'
import type { RigidStore } from './pose'
import { type TissueUniforms, yielding } from './tissue'

export const TOOLS_MODEL = `${AIRWAY}/tools.glb`
const DRACO = '/fluoroview/draco/'

export type ToolId =
  | 'ports'
  | 'axial-cap'
  | 'oblique-cap'
  | 'elbow'
  | 'hose'
  | 'eyepiece'
  | 'light-cable'
  | 'camera'
  | 'camera-buttons'
  | 'jaw'
  | 'grip'
  | 'guard'
  | 'hand'
  | 'sleeve'
  | 'tumor'
  | 'peanut'
  | 'lung-left'
  | 'lung-right'

const CLEAR: Partial<Record<ToolId, number>> = { elbow: 0.62, guard: 0.72 }

function toolMaterial(id: ToolId, source: MeshStandardMaterial) {
  const metal = source.metalness > 0.5
  return new MeshPhysicalMaterial({
    name: id,
    vertexColors: true,
    metalness: metal ? 0.95 : 0,
    roughness: source.roughness,
    envMapIntensity: metal ? 1.6 : 1,
    clearcoat: metal || id === 'sleeve' ? 0 : 0.45,
    clearcoatRoughness: 0.35,
    transparent: id in CLEAR,
    opacity: CLEAR[id] ?? 1,
    depthWrite: !(id in CLEAR),
  })
}

export function useTool(id: ToolId) {
  const { nodes } = useGLTF(TOOLS_MODEL, DRACO)
  const node = (nodes as unknown as Record<string, Mesh>)[id]
  const material = useMemo(
    () => toolMaterial(id, node.material as MeshStandardMaterial),
    [id, node],
  )
  useEffect(() => () => material.dispose(), [material])
  return { geometry: node.geometry, material }
}

export function Tool({ id }: { id: ToolId }) {
  const { geometry, material } = useTool(id)
  return <mesh geometry={geometry} material={material} scale={1000} />
}

export interface HeadParts {
  caps?: boolean
  circuit?: boolean
  optics?: boolean
}

/** Everything behind the barrel: ports, caps, breathing circuit, telescope and camera. */
export function InstrumentHead({ caps = true, circuit = false, optics = true }: HeadParts) {
  return (
    <>
      <Tool id="ports" />
      {caps && <Tool id="axial-cap" />}
      {caps && <Tool id="oblique-cap" />}
      {circuit && <Tool id="elbow" />}
      {circuit && <Tool id="hose" />}
      {optics && <Tool id="eyepiece" />}
      {optics && <Tool id="light-cable" />}
      {optics && <Tool id="camera" />}
      {optics && <Tool id="camera-buttons" />}
    </>
  )
}

/** Tooth guard, and the left hand with its thumb between the teeth and the barrel. */
export function Guarding({ store, uniforms }: { store: RigidStore; uniforms: TissueUniforms }) {
  const guard = useTool('guard')
  const joints = useJoints()
  const shield = useMemo(
    () => ({
      geometry: rig(guard.geometry, joints, 1000, true),
      material: yielding(guard.material, uniforms, { scale: 1000, kind: 'hard' }),
    }),
    [guard, joints, uniforms],
  )
  const plate = useRef<Group>(null)
  const hand = useRef<Group>(null)
  usePoseFrame(store, (pose) => {
    if (plate.current) plate.current.visible = pose.guard > 0.3
    if (!hand.current) return
    // The hand comes in from beside the head as the guard goes on.
    const away = 1 - Math.min(1, Math.max(0, pose.guard * 2 - 1))
    hand.current.visible = away < 0.98
    hand.current.position.set(60 * away, 95 * away, 40 * away)
  })
  return (
    <>
      <group ref={plate} scale={1000}>
        <mesh geometry={shield.geometry} material={shield.material} frustumCulled={false} />
      </group>
      <group ref={hand}>
        <Tool id="hand" />
        <Tool id="sleeve" />
      </group>
    </>
  )
}
