import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { AdditiveBlending, type Group, LatheGeometry, type PointLight, Vector2 } from 'three'

import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import { HILUM, tipOf } from './tree'
import type { WorkStore } from './workPose'

/** Clot filling the right main bronchus; it goes as `blood` goes. */
export function Clot({ store }: { store: WorkStore }) {
  const group = useRef<Group>(null)
  usePoseFrame(store, ({ blood }) => {
    if (!group.current) return
    group.current.visible = blood > 0.02
    group.current.scale.setScalar(Math.max(blood, 0.01))
  })
  const lumps = [
    [-6, -8, 0, 4.4, 6.5, 4.2],
    [-10, -18, -1, 4.6, 7.5, 4.2],
    [-13.6, -29, -2, 4, 7, 3.8],
    [-3, -3, 1.4, 3, 3.4, 2.8],
  ]
  return (
    <group ref={group} position={[0, HILUM, 0]}>
      {lumps.map(([x, y, z, a, b, c]) => (
        <mesh key={y} position={[x, y, z]} rotation={[0, 0, -0.36]} scale={[a, b, c]}>
          <sphereGeometry args={[1, 36, 24]} />
          <meshPhysicalMaterial color="#6d0a10" roughness={0.2} clearcoat={0.9} />
        </mesh>
      ))}
    </group>
  )
}

/** Slit in the membranous wall. */
export function Tear() {
  return (
    <group position={[1.2, -64, -6.3]} rotation={[0, 0, 0.07]}>
      <mesh scale={[2.1, 11.5, 0.55]}>
        <sphereGeometry args={[1, 40, 28]} />
        <meshPhysicalMaterial color="#a4201f" roughness={0.3} clearcoat={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.18]} scale={[1.25, 9.6, 0.5]}>
        <sphereGeometry args={[1, 40, 28]} />
        <meshStandardMaterial color="#12060a" roughness={1} />
      </mesh>
    </group>
  )
}

const CROWN = [
  [0, -1],
  [3, -0.6],
  [3.6, 2],
  [4.1, 6],
  [4, 9],
  [3.4, 10],
  [0, 10.2],
].map(([x, y]) => new Vector2(x, y))
const ROOT = [
  [0, -13],
  [0.9, -12.4],
  [1.9, -8],
  [2.7, -3],
  [3, 0],
].map(([x, y]) => new Vector2(x, y))

/** An upper incisor, lying where it was lost. */
export function Tooth() {
  return (
    <group rotation={[0.3, 0.5, 0.7]} scale={0.82}>
      <mesh scale={[1, 1, 0.62]}>
        <latheGeometry args={[CROWN, 48]} />
        <meshPhysicalMaterial color="#f3ead6" roughness={0.22} clearcoat={0.8} />
      </mesh>
      <mesh scale={[1, 1, 0.8]}>
        <latheGeometry args={[ROOT, 48]} />
        <meshPhysicalMaterial color="#d8bd8c" roughness={0.5} />
      </mesh>
    </group>
  )
}

/** A flame: round below, drawn out to a point above. */
const FLAME = new LatheGeometry(
  Array.from({ length: 22 }, (_, i) => {
    const t = i / 21
    return new Vector2(Math.sin(Math.PI * t ** 0.62) * (1 - t * 0.35), t - 0.4)
  }),
  28,
)

const TONGUES = Array.from({ length: 9 }, (_, i) => ({
  phase: i * 2.4,
  side: Math.cos(i * 2.4) * 2.8,
  front: Math.sin(i * 2.4) * 2.8,
  size: 0.7 + ((i * 7) % 5) / 8,
}))

/**
 * A flexible scope on fire at the tip of the barrel. `blood` stands for the size of the fire. The
 * scope is drawn from outside only: through the telescope the learner looks from where it is.
 */
export function Fire({
  store,
  scope,
  still,
}: {
  store: WorkStore
  scope: boolean
  still: boolean
}) {
  const group = useRef<Group>(null)
  const flames = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const invalidate = useThree((state) => state.invalidate)
  useFrame(({ clock }) => {
    if (!group.current || !flames.current) return
    const { depth, yaw, blood } = store.current
    const [x, y] = tipOf(depth, yaw)
    // The scope is pulled as the gas goes off, and the flames go with it.
    group.current.position.set(x, y - 11 + (1 - blood) * 120, -0.6)
    group.current.rotation.z = (yaw * Math.PI) / 180
    group.current.visible = blood > 0.03
    const now = still ? 0 : clock.elapsedTime
    flames.current.children.forEach((tongue, i) => {
      const { phase, side, front, size } = TONGUES[i]
      const beat = 0.8 + 0.3 * Math.sin(now * 11 + phase) + 0.18 * Math.sin(now * 23 + phase * 2)
      const tall = 11 * size * beat * blood
      tongue.scale.set(2.5 * size, tall, 2.5 * size)
      tongue.position.set(side, tall * 0.42 - 1, front)
    })
    if (light.current) light.current.intensity = 700 * blood * (0.8 + 0.2 * Math.sin(now * 17))
    if (!still && blood > 0.03) invalidate()
  })
  return (
    <group ref={group}>
      {scope && (
        <>
          <mesh position={[0, 200, 0]}>
            <cylinderGeometry args={[2.6, 2.6, 400, 40]} />
            <meshPhysicalMaterial color="#15181d" roughness={0.45} clearcoat={0.4} />
          </mesh>
          <mesh>
            <cylinderGeometry args={[2.6, 2.2, 1.6, 40]} />
            <meshPhysicalMaterial color="#2a2f37" roughness={0.3} />
          </mesh>
        </>
      )}
      <group ref={flames} position={[0, scope ? 0 : -6, 0]}>
        {TONGUES.map(({ phase }, i) => (
          <mesh key={phase} geometry={FLAME}>
            <meshBasicMaterial
              color={i % 3 === 0 ? '#ffe27a' : i % 3 === 1 ? '#ffa22e' : '#ff5a14'}
              transparent
              opacity={0.62}
              blending={AdditiveBlending}
              depthWrite={false}
              toneMapped={false}
            />
          </mesh>
        ))}
      </group>
      <pointLight ref={light} color="#ff9a3c" distance={90} decay={1.6} position={[0, -4, 5]} />
    </group>
  )
}
