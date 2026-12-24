'use client'

import { useMemo } from 'react'
import * as THREE from 'three'

import { PALETTE, TUBE_RADII } from './constants'
import type { AccessSite, CircuitLayout } from './layout'
import { buildFlowTubeGeometry } from './tubeGeometry'

/** The entry point: a clear film on the skin and a coloured collar where the cannula goes in. */
function AccessDressing({ site, along }: { site: AccessSite; along: THREE.CatmullRomCurve3 }) {
  const ringColor = PALETTE[site.ringColorKey]
  const alignment = useMemo(() => {
    const u = site.site === 'drainage' ? 0.03 : 0.97
    const tangent = along.getTangentAt(u).normalize()
    return {
      point: along.getPointAt(u),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent),
    }
  }, [along, site.site])
  return (
    <group userData={{ site: site.site }}>
      <mesh position={site.position} rotation={[-Math.PI / 2 + 0.08, 0, 0]} receiveShadow>
        <circleGeometry args={[0.044, 32]} />
        <meshPhysicalMaterial
          color={PALETTE.dressingFilm}
          transparent
          opacity={0.32}
          roughness={0.25}
          clearcoat={0.5}
          depthWrite={false}
        />
      </mesh>
      <mesh position={alignment.point} quaternion={alignment.quaternion} castShadow>
        <torusGeometry args={[0.02, 0.0055, 12, 32]} />
        <meshStandardMaterial color={ringColor} roughness={0.36} />
      </mesh>
    </group>
  )
}

function ConnectorHub({
  curve,
  curvePosition,
  color,
}: {
  curve: THREE.CatmullRomCurve3
  curvePosition: number
  color: string
}) {
  const { point, alignment } = useMemo(() => {
    const hubPoint = curve.getPointAt(curvePosition)
    const tangent = curve.getTangentAt(curvePosition).normalize()
    return {
      point: hubPoint,
      alignment: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), tangent),
    }
  }, [curve, curvePosition])

  return (
    <group position={point} quaternion={alignment}>
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[0.036, 0.024, 0.12, 24]} />
        <meshPhysicalMaterial
          color="#d8e5e5"
          transparent
          opacity={0.82}
          roughness={0.24}
          metalness={0.04}
          clearcoat={0.5}
          clearcoatRoughness={0.3}
        />
      </mesh>
      <mesh position={[-0.065, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.041, 0.041, 0.018, 24]} />
        <meshStandardMaterial color="#eef3ef" roughness={0.42} />
      </mesh>
      <mesh position={[0.055, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.04, 0.04, 0.024, 24]} />
        <meshStandardMaterial color={color} roughness={0.32} />
      </mesh>
    </group>
  )
}

function DistalPerfusionCatheter({
  curve,
  tint,
}: {
  curve: THREE.CatmullRomCurve3
  tint: THREE.Color
}) {
  const geometry = useMemo(() => buildFlowTubeGeometry(curve, TUBE_RADII.dpc, 10), [curve])
  return (
    <group>
      <mesh geometry={geometry} castShadow>
        <meshPhysicalMaterial color={tint} roughness={0.3} clearcoat={0.6} />
      </mesh>
      <mesh position={curve.getPointAt(0)}>
        <sphereGeometry args={[0.013, 16, 12]} />
        <meshStandardMaterial color={PALETTE.returnArteryRing} roughness={0.4} />
      </mesh>
    </group>
  )
}

export function PatientAccessSite({
  layout,
  returnTint,
}: {
  layout: CircuitLayout
  returnTint: THREE.Color
}) {
  const drainageRing = PALETTE[layout.drainageSite.ringColorKey]
  const returnRing = PALETTE[layout.returnSite.ringColorKey]
  return (
    <group>
      <AccessDressing site={layout.drainageSite} along={layout.drainageCannula} />
      <AccessDressing site={layout.returnSite} along={layout.returnCannula} />
      <ConnectorHub curve={layout.drainageCannula} curvePosition={1} color={drainageRing} />
      <ConnectorHub curve={layout.returnCannula} curvePosition={0} color={returnRing} />
      {layout.dpc ? <DistalPerfusionCatheter curve={layout.dpc} tint={returnTint} /> : null}
    </group>
  )
}
