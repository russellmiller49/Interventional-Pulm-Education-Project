import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { type InstancedMesh, Object3D } from 'three'

import { noise3 } from '@/features/therapeutic-bronchoscopy/tissue/noise'

import type { Rig } from '../engine/rig'
import { relief } from './Bench'

const COUNT = 90

/** Bubbles of argon that spread below the surface from where the tip touched. */
export function GasInWall({ rig, amount, at }: { rig: Rig; amount: number; at: number }) {
  const mesh = useRef<InstancedMesh>(null)
  const shown = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  const seeds = useMemo(
    () =>
      Array.from({ length: COUNT }, (_, i) => {
        const r = Math.sqrt((i + 0.5) / COUNT)
        const side = noise3(i * 3.1, 0.7, 5) * 2 - 1
        return {
          // Spreads sideways more than down: gas follows the loose layer under the mucosa.
          x: Math.sign(side || 1) * r * 8,
          y: 0.7 + 1.1 * noise3(i * 1.7, 4.2, 2) + 0.5 * r,
          size: 0.14 + 0.34 * noise3(i * 2.3, 9.1, 8) ** 2,
          order: r,
        }
      }),
    [],
  )
  useFrame((_, delta) => {
    if (!mesh.current) return
    const goal = Math.min(1, amount)
    shown.current += (goal - shown.current) * Math.min(1, delta * 6)
    const pose = new Object3D()
    seeds.forEach(({ x, y, size, order }, i) => {
      const grown = Math.min(1, Math.max(0, (shown.current - order * 0.85) * 6))
      const px = Math.max(-10.4, Math.min(10.4, at + x))
      pose.position.set(px, relief(px, 0, rig.block.tumor) - y, 0.16)
      pose.scale.setScalar(Math.max(1e-4, size * grown))
      pose.updateMatrix()
      mesh.current?.setMatrixAt(i, pose.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
    if (Math.abs(goal - shown.current) > 0.004) invalidate()
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1, 16, 12]} />
      <meshPhysicalMaterial
        color="#d9ecff"
        emissive="#7fa8ff"
        emissiveIntensity={0.35}
        roughness={0.08}
        clearcoat={1}
        transparent
        opacity={0.85}
      />
    </instancedMesh>
  )
}
