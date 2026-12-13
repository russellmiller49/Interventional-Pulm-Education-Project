'use client'

import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'

import {
  bifurcationWires,
  createLimbSurface,
  updateLimbSurface,
  type Bifurcation,
  type Limb,
} from '../../explorer/bifurcationGeometry'
import {
  buildExplorerScaffoldPaths,
  EXPLORER_STENT_LENGTH,
  type ExplorerScaffoldPath,
} from '../../explorer/scaffoldGeometry'
import {
  SHELL_COLUMNS,
  SHELL_ROWS,
  surfaceGrid,
  updateShell,
  updateWires,
  type ShellOptions,
} from '../../explorer/surfaceGeometry'
import {
  getStentExplorerArchitectureProfile,
  hasExplorerArchitectureCover,
  isYExplorerArchitecture,
} from '../../explorer/architectures'
import { getStentExplorerAirwayPose, getStentExplorerPose } from '../../explorer/pose'
import type { StentExplorerStationId, StentExplorerViewMode } from '../../explorer/types'

// Clip every solid and strand in the same local coordinate system.
const section = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)]
const whole: THREE.Plane[] = []

function Finish({ kind, cutaway, endoscopic, pose }: ShellOptions) {
  const airway = kind === 'airway'
  const cover = kind === 'cover'
  const reveal = THREE.MathUtils.smoothstep(pose.mucus, 0.22, 0.58)
  const translucent = !endoscopic && !cutaway && (airway || cover || reveal > 0)
  return (
    <meshPhysicalMaterial
      vertexColors
      roughness={airway ? 0.47 : cover ? 0.42 : 0.46}
      clearcoat={endoscopic ? 0.06 : airway ? 0.16 : 0.21}
      clearcoatRoughness={0.28}
      envMapIntensity={endoscopic ? 0.04 : airway ? 0.18 : 0.3}
      side={THREE.DoubleSide}
      transparent={translucent}
      depthWrite={!translucent}
      opacity={translucent ? (airway ? 0.79 : cover ? 0.56 - reveal * 0.32 : 1 - reveal * 0.72) : 1}
    />
  )
}

function Shell(props: ShellOptions) {
  const { cutaway, kind, endoscopic, pose, inner, outer, span, partial } = props
  const open = cutaway || (kind === 'airway' && !endoscopic)
  const geometry = useMemo(() => surfaceGrid(SHELL_COLUMNS, SHELL_ROWS, open), [open])
  useLayoutEffect(() => {
    updateShell(geometry, { cutaway, kind, endoscopic, pose, inner, outer, span, partial })
  }, [geometry, cutaway, kind, endoscopic, pose, inner, outer, span, partial])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh
      geometry={geometry}
      receiveShadow
      castShadow={kind !== 'airway' && (cutaway || pose.mucus < 0.22)}
      renderOrder={kind === 'airway' ? -2 : 1}
    >
      <Finish {...props} />
    </mesh>
  )
}

function Wires({
  paths,
  cutaway,
  thickness,
}: {
  paths: ExplorerScaffoldPath[]
  cutaway: boolean
  thickness: number
}) {
  const geometry = useMemo(() => new THREE.BufferGeometry(), [])
  useLayoutEffect(() => {
    updateWires(geometry, paths, thickness)
  }, [geometry, paths, thickness])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshStandardMaterial
        vertexColors
        metalness={0.78}
        roughness={0.28}
        envMapIntensity={0.87}
        clipShadows
        clippingPlanes={cutaway ? section : whole}
        side={THREE.DoubleSide}
      />
    </mesh>
  )
}

function Branch({
  model,
  limb,
  cutaway,
  endoscopic,
}: {
  model: Bifurcation
  limb: Limb
  cutaway: boolean
  endoscopic: boolean
}) {
  const open = cutaway || Boolean(model.airway && !endoscopic)
  const geometry = useMemo(() => createLimbSurface(open), [open])
  useLayoutEffect(() => {
    updateLimbSurface(geometry, model, limb, open)
  }, [geometry, model, limb, open])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  const { airway, architectureId } = model
  const reveal = THREE.MathUtils.smoothstep(
    Math.max(model.pose.mucus, model.pose.branchCompromise),
    0,
    0.42,
  )
  const transparent = !endoscopic && !cutaway && Boolean(airway || reveal > 0)
  return (
    <mesh
      geometry={geometry}
      receiveShadow
      castShadow={!airway && !transparent}
      renderOrder={airway ? -2 : 0}
    >
      <meshPhysicalMaterial
        vertexColors
        roughness={0.44}
        clearcoat={endoscopic ? 0 : 0.25}
        envMapIntensity={endoscopic ? 0.015 : 0.32}
        side={THREE.DoubleSide}
        transparent={transparent}
        depthWrite={!transparent}
        opacity={transparent ? (airway ? 0.76 : 1 - 0.62 * reveal) : 1}
        metalness={!airway && architectureId === 'metallic-y' ? 0.16 : 0}
      />
    </mesh>
  )
}

interface ModelProps extends Bifurcation {
  stationId: StentExplorerStationId
  viewMode: StentExplorerViewMode
  inner: number
}

export function Airway({ modifiers, stationId, architectureId, viewMode }: ModelProps) {
  const airwayPose = useMemo(
    () =>
      getStentExplorerAirwayPose(
        stationId,
        getStentExplorerPose(stationId, architectureId, 0),
        modifiers,
      ),
    [stationId, architectureId, modifiers],
  )
  const model = useMemo(
    () => ({ pose: airwayPose, architectureId, airway: true }),
    [airwayPose, architectureId],
  )
  const cutaway = viewMode === 'cutaway'
  const endoscopic = viewMode === 'endoscopic'
  if (isYExplorerArchitecture(architectureId))
    return (
      <>
        {([-1, 0, 1] as const).map((limb) => (
          <Branch key={limb} model={model} limb={limb} cutaway={cutaway} endoscopic={endoscopic} />
        ))}
      </>
    )
  return (
    <Shell
      kind="airway"
      inner={1.12}
      outer={1.31}
      pose={airwayPose}
      cutaway={cutaway}
      endoscopic={endoscopic}
      span={stationId === 'migration' ? 1.47 : 1.16}
    />
  )
}

function DeploymentSleeve({ pose, cutaway }: Pick<ShellOptions, 'pose' | 'cutaway'>) {
  const extent = Math.max(0, 1 - pose.deployment * 1.24)
  if (extent < 0.01) return null
  const length = EXPLORER_STENT_LENGTH * pose.axialScale
  const front = (0.5 - extent) * length
  return (
    <group position={[0, front, 0]}>
      <mesh position={[0, (extent * length) / 2, 0]} scale-y={extent * length}>
        <cylinderGeometry args={[0.37, 0.37, 1, 64, 1, true]} />
        <meshStandardMaterial
          color="#7faaca"
          metalness={0.4}
          roughness={0.28}
          transparent
          opacity={0.52}
          side={THREE.DoubleSide}
          depthWrite={false}
          clippingPlanes={cutaway ? section : whole}
        />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.37, 0.037, 12, 64]} />
        <meshStandardMaterial
          color="#ffc463"
          metalness={0.5}
          roughness={0.22}
          clippingPlanes={cutaway ? section : whole}
        />
      </mesh>
    </group>
  )
}

export function StentModel({
  pose,
  modifiers,
  stationId,
  architectureId,
  viewMode,
  inner,
}: ModelProps) {
  const cutaway = viewMode === 'cutaway'
  const endoscopic = viewMode === 'endoscopic'
  const model = useMemo(
    () => ({ pose, architectureId, modifiers }),
    [architectureId, pose, modifiers],
  )
  const paths = useMemo(
    () =>
      architectureId === 'metallic-y'
        ? bifurcationWires(model)
        : buildExplorerScaffoldPaths(architectureId, pose),
    [model, architectureId, pose],
  )
  const partial =
    getStentExplorerArchitectureProfile(architectureId).coverage === 'partially-covered'
  const covered =
    hasExplorerArchitectureCover(architectureId) &&
    (stationId !== 'metal-architecture' || (modifiers?.coverInspection ?? 1) > 0)
  const thickness =
    stationId === 'architecture-lumen' ? 0.55 + 0.6 * (modifiers?.wallOccupancy ?? 0.75) : 1
  if (isYExplorerArchitecture(architectureId)) {
    return (
      <>
        {([-1, 0, 1] as const).map((limb) => (
          <Branch key={limb} model={model} limb={limb} cutaway={cutaway} endoscopic={endoscopic} />
        ))}
        {paths.length > 0 && <Wires paths={paths} cutaway={cutaway} thickness={0.95} />}
      </>
    )
  }
  return (
    <>
      {architectureId === 'solid-silicone' ? (
        <Shell
          pose={pose}
          cutaway={cutaway}
          endoscopic={endoscopic}
          kind="silicone"
          inner={inner}
          outer={1}
        />
      ) : (
        <>
          {covered && (
            <Shell
              pose={pose}
              cutaway={cutaway}
              endoscopic={endoscopic}
              kind="cover"
              inner={inner}
              outer={1 - 0.038 * thickness}
              partial={partial}
            />
          )}
          <Wires paths={paths} cutaway={cutaway} thickness={0.76 * thickness} />
        </>
      )}
      {stationId === 'deploy-rescue' && architectureId !== 'solid-silicone' && (
        <DeploymentSleeve pose={pose} cutaway={cutaway} />
      )}
    </>
  )
}
