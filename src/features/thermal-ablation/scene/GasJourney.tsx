import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import {
  CatmullRomCurve3,
  DoubleSide,
  type InstancedMesh,
  type Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three'

import type { SceneLabel, Vec3 } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  type View,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'
import { noise3 } from '@/features/therapeutic-bronchoscopy/tissue/noise'

const MODEL = '/anatomy-models/v2/thoracic-anatomy-2.glb'
const DRACO = '/fluoroview/draco/'

/** Middle of the vessels on the way from the left main bronchus to the left carotid artery, mm. */
const WAY: Vec3[] = [
  [19.5, 23.5, 0],
  [26, 21, 9],
  [30, 17, 16],
  [20, 11, 16],
  [8, 4, 18],
  [16, -8, 34],
  [34, -22, 54],
  [44, -34, 66],
  [30, -22, 62],
  [8, -8, 50],
  [-6, 6, 44],
  [-20, 26, 42],
  [-21, 46, 42],
  [-13, 64, 30],
  [-4, 74, 14],
  [-1, 88, 18],
  [0, 104, 21],
  [4, 125, 19],
  [9, 146, 17],
  [14, 167, 15],
]
export const ROUTE = new CatmullRomCurve3(WAY.map((p) => new Vector3(...p)))
const BUBBLES = 130

const PARTS: Record<string, { opacity: number; order: number }> = {
  airway: { opacity: 1, order: 0 },
  'pulmonary-venous-system': { opacity: 0.55, order: 2 },
  heart: { opacity: 0.4, order: 3 },
  aorta: { opacity: 0.42, order: 4 },
  arteries: { opacity: 0.45, order: 4 },
}

function Organs() {
  const { nodes } = useGLTF(MODEL, DRACO)
  const parts = useMemo(
    () =>
      Object.entries(PARTS).map(([name, { opacity, order }]) => {
        const mesh = nodes[name] as Mesh
        const source = mesh.material as MeshStandardMaterial
        const material = new MeshPhysicalMaterial({
          vertexColors: true,
          normalMap: source.normalMap,
          roughnessMap: source.roughnessMap,
          roughness: source.roughness,
          clearcoat: 0.4,
          transparent: opacity < 1,
          opacity,
          depthWrite: opacity === 1,
          side: name === 'airway' ? DoubleSide : undefined,
        })
        return { name, order, geometry: mesh.geometry, material }
      }),
    [nodes],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  return (
    <group scale={1000} position={[0, 210, -150]}>
      {parts.map(({ name, order, geometry, material }) => (
        <mesh key={name} geometry={geometry} material={material} renderOrder={order} />
      ))}
    </group>
  )
}

/** Bubbles strung along the way, the first of them `reach` of the whole way from the start. */
function Bubbles({ reach }: { reach: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const time = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  useEffect(() => invalidate(), [invalidate, reach])
  useFrame((_, delta) => {
    if (!mesh.current) return
    time.current += Math.min(delta, 0.05)
    const pose = new Object3D()
    for (let i = 0; i < BUBBLES; i += 1) {
      // They keep coming: each one drifts from the wall to the front of the column.
      const share = (i / BUBBLES + time.current * 0.05) % 1
      const at = share ** 0.85 * Math.max(0.02, reach)
      const p = ROUTE.getPointAt(Math.min(1, at))
      const spread = 1.2 + 4.6 * Math.max(0, 1 - Math.abs(at - 0.4) / 0.16)
      pose.position.set(
        p.x + (noise3(i * 1.9, 0.4, 3) - 0.5) * 2 * spread,
        p.y + (noise3(i * 2.7, 5.1, 9) - 0.5) * 2 * spread,
        p.z + (noise3(i * 3.3, 8.8, 1) - 0.5) * 2 * spread,
      )
      pose.scale.setScalar((0.5 + 0.9 * noise3(i * 1.3, 2.2, 6) ** 2) * Math.min(1, share * 12))
      pose.updateMatrix()
      mesh.current.setMatrixAt(i, pose.matrix)
    }
    mesh.current.instanceMatrix.needsUpdate = true
    invalidate()
  })
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, BUBBLES]}
      frustumCulled={false}
      renderOrder={9}
    >
      <sphereGeometry args={[1, 14, 10]} />
      <meshPhysicalMaterial
        color="#eaf5ff"
        emissive="#8fc4ff"
        emissiveIntensity={0.7}
        roughness={0.1}
        depthTest={false}
        transparent
        opacity={0.92}
      />
    </instancedMesh>
  )
}

export function GasJourney({
  reach,
  labels,
  view,
  frame,
  still,
}: {
  reach: number
  labels: SceneLabel[]
  view: View
  frame: { width: number; height: number }
  still: boolean
}) {
  return (
    <StageCanvas
      label="Airways, pulmonary veins, heart and aorta from the front. Bubbles of argon travel from the left main bronchus through a pulmonary vein and the left heart into the arteries of the neck."
      camera={{ position: [60, 40, 700], fov: 26 }}
      still={
        <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
          The 3D view cannot run in this browser. The text describes the way the gas takes.
        </p>
      }
    >
      <StudioLight />
      <ViewControls view={view} width={frame.width} height={frame.height} still={still} />
      <Suspense fallback={<StageLoading text="Loading the heart…" />}>
        <Organs />
        <mesh position={WAY[0]} renderOrder={1}>
          <sphereGeometry args={[6.5, 32, 24]} />
          <meshPhysicalMaterial color="#f0b48c" roughness={0.5} emissive="#5a2a14" />
        </mesh>
        <Bubbles reach={reach} />
        <SceneLabels labels={labels} />
      </Suspense>
    </StageCanvas>
  )
}
