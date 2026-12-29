'use client'

import { useMemo, useRef } from 'react'
import { Clone, useGLTF } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'

import { OXYGENATOR_ASSET, OXYGENATOR_ROTATION, PALETTE } from './constants'
import type { CircuitLayout } from './layout'

// The CARDIOHELP disposable is an integrated HLS module: the centrifugal pump
// head sits directly beneath the membrane oxygenator on a console holder arm —
// not two separate devices. The oxygenator GLB rides on a procedural pump head.

/** The pump housing in section, from the drive collar up: a rounded cone. */
const HOUSING_PROFILE = [
  [0, -0.1],
  [0.158, -0.1],
  [0.166, -0.092],
  [0.166, -0.06],
  [0.178, -0.058],
  [0.184, -0.05],
  [0.184, -0.036],
  [0.176, -0.004],
  [0.158, 0.03],
  [0.128, 0.058],
  [0.09, 0.076],
  [0.05, 0.084],
  [0, 0.085],
].map(([radius, height]) => new THREE.Vector2(radius, height))

function PumpHead({ running, rpm, animate }: { running: boolean; rpm: number; animate: boolean }) {
  const rotor = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (running && animate && rotor.current)
      rotor.current.rotation.y -= delta * Math.max(1.5, rpm / 420)
  })

  return (
    <group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[HOUSING_PROFILE, 56]} />
        <meshPhysicalMaterial
          color={PALETTE.pumpHousing}
          roughness={0.22}
          metalness={0.04}
          clearcoat={0.7}
          clearcoatRoughness={0.3}
        />
      </mesh>
      <mesh position={[0, -0.04, 0.135]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.1, 0.1, 0.012, 32]} />
        <meshPhysicalMaterial
          color="#20343a"
          roughness={0.12}
          metalness={0.1}
          clearcoat={0.8}
          clearcoatRoughness={0.15}
          transparent
          opacity={0.86}
        />
      </mesh>
      <group ref={rotor} position={[0, -0.04, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        {Array.from({ length: 5 }, (_, index) => (
          <mesh key={index} rotation={[0, (index / 5) * Math.PI * 2, 0]} position={[0.05, 0, 0]}>
            <boxGeometry args={[0.08, 0.014, 0.03]} />
            <meshStandardMaterial
              color={running ? PALETTE.rotorRunning : PALETTE.rotorStopped}
              emissive={running ? '#277e84' : '#000000'}
              emissiveIntensity={0.7}
            />
          </mesh>
        ))}
      </group>
      <mesh position={[0, -0.1, 0.1]} rotation={[Math.PI / 2, 0, 0]} castShadow>
        <cylinderGeometry args={[0.03, 0.03, 0.08, 18]} />
        <meshPhysicalMaterial color="#d8e5e5" roughness={0.25} clearcoat={0.4} />
      </mesh>
    </group>
  )
}

export function HlsModule({
  layout,
  running,
  rpm,
  animate,
}: {
  layout: CircuitLayout
  running: boolean
  rpm: number
  animate: boolean
}) {
  const { scene } = useGLTF(OXYGENATOR_ASSET)
  const holder = useMemo(() => {
    const from = layout.hlsModulePosition.clone().add(new THREE.Vector3(0.08, 0.05, 0))
    // Lands on the console's upper body, taken from its transformed bounds. A fixed offset from the
    // console's floor position left the arm ending in mid-air once the console stood up.
    const to = layout.consoleHolderAnchor
    const mid = from.clone().lerp(to, 0.5)
    const span = to.clone().sub(from)
    const quaternion = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      span.clone().normalize(),
    )
    return { mid, length: span.length(), quaternion }
  }, [layout.consoleHolderAnchor, layout.hlsModulePosition])

  return (
    <group>
      <group position={layout.hlsModulePosition}>
        <group position={[0, 0.2, 0]} rotation={OXYGENATOR_ROTATION}>
          <Clone object={scene} castShadow receiveShadow />
        </group>
        <group position={[0, -0.16, 0]}>
          <PumpHead running={running} rpm={rpm} animate={animate} />
        </group>
      </group>
      <mesh position={holder.mid} quaternion={holder.quaternion} castShadow>
        <cylinderGeometry args={[0.02, 0.02, holder.length, 12]} />
        <meshStandardMaterial color={PALETTE.holderArm} roughness={0.4} metalness={0.35} />
      </mesh>
    </group>
  )
}
