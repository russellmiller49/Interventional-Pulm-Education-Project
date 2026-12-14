'use client'

import { useLayoutEffect, useMemo } from 'react'
import * as THREE from 'three'
import { bifurcationPoint, type Bifurcation } from '../../explorer/bifurcationGeometry'
import type { StentExplorerViewMode } from '../../explorer/types'
import { isYExplorerArchitecture } from '../../explorer/architectures'
import { deformStentPoint, EXPLORER_STENT_LENGTH as LENGTH } from '../../explorer/scaffoldGeometry'
import { finishSurface, surfaceGrid, smoothSeam } from '../../explorer/surfaceGeometry'

const section = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)]
const whole: THREE.Plane[] = []
const COLUMNS = 64,
  ROWS = 32
const findings = {
  mucus: ['#bd6b11', '#ffd06a'],
  granulation: ['#9a1831', '#fc7466'],
  ingrowth: ['#852554', '#e87aa9'],
  overgrowth: ['#852554', '#e87aa9'],
  branch: ['#a04b26', '#ffb16a'],
}
type Finding = keyof typeof findings
interface PatchProps extends Bifurcation {
  kind: Finding
  amount: number
  inner: number
  viewMode: StentExplorerViewMode
}

/** Build a contiguous patch on the luminal surface. Only the open cells or
 * a selected defect admit a through-wall patch, as determined by the pose. */
function shapePatch(geometry: THREE.BufferGeometry, props: PatchProps) {
  const { kind, amount, pose, inner, architectureId, modifiers } = props
  const yShape = isYExplorerArchitecture(architectureId)
  const mucus = kind === 'mucus'
  const branch = kind === 'branch'
  const through = kind === 'ingrowth'
  const pocket = modifiers?.retentionPocket ?? 0
  const endCell = (modifiers?.exposedEndIngrowth ?? 0) > 0
  const cuff = kind === 'granulation' || kind === 'overgrowth'
  const center = branch
    ? -2.13
    : mucus
      ? -0.34 - pocket * 0.68
      : through
        ? endCell
          ? 1.94
          : 0.04
        : 2.36
  const reach = branch
    ? 0.18
    : mucus
      ? 0.25 + amount * 0.98
      : through
        ? 0.2 + amount * (endCell ? 0.24 : 0.7)
        : 0.08 + amount * 0.4
  const width = branch
    ? 0.63
    : mucus
      ? 0.57 + amount * 0.96
      : through
        ? 0.25 + amount * 0.87
        : Math.PI
  const angle = through ? (pose.coverFailure > 0 ? 0 : -0.38) : branch ? -0.76 : -Math.PI / 2
  const height = branch
    ? amount * 0.49
    : mucus
      ? amount * (0.27 + 1.07 * pocket)
      : through
        ? amount * 0.84
        : amount * 0.53
  const { position, color } = geometry.attributes
  const [shadow, light] = findings[kind].map((value) => new THREE.Color(value))
  const tint = new THREE.Color()
  for (let j = 0; j <= ROWS; j++) {
    const v = (2 * j) / ROWS - 1
    for (let i = 0; i <= COLUMNS; i++) {
      const u = (2 * i) / COLUMNS - 1
      const theta = angle + u * width
      const phase = v * Math.PI
      const side = cuff ? 1 : Math.sqrt(Math.max(0, 1 - u * u))
      const axialWave = Math.sin(phase) * side
      const lobes =
        Math.sin(theta * 7 + axialWave * 4) +
        0.55 * Math.sin(theta * 12 - axialWave * 6) +
        0.36 * Math.cos(theta * 21 + axialWave * 8)
      const volume = side * (0.5 + 0.5 * Math.cos(phase))
      const raised =
        volume *
        (1 + lobes * (mucus ? 0.055 : 0.14)) *
        (cuff ? 0.75 + 0.25 * Math.cos(theta * 2 + 1) : 1)
      const axial = center + axialWave * reach * (1 + 0.09 * lobes) + Math.sin(theta * 4) * 0.04
      const base = inner + (through ? 0.25 : 0.012) * side
      const radius = base - Math.min(height * raised * (mucus ? 0.48 : 1), inner * 0.86)
      const point = yShape
        ? bifurcationPoint(
            props,
            branch ? 1 : 0,
            branch ? 0.89 + axialWave * 0.09 : 0.11 + axialWave * 0.1,
            theta,
            (architectureId === 'metallic-y' ? 0.054 : 0.155) + Math.min(height * raised, 0.4),
          )
        : deformStentPoint({ length: LENGTH, pose, radius, theta, t: axial / LENGTH })
      // Lift a broad meniscus rather than collapsing all the surface normals at the axis.
      if (mucus && !yShape) point.z += height * raised * 0.56
      const n = j * (COLUMNS + 1) + i
      position.setXYZ(n, point.x, point.y, point.z)
      tint.copy(shadow).lerp(light, Math.min(1, 0.24 + 0.54 * raised + 0.1 * lobes))
      color.setXYZ(n, tint.r, tint.g, tint.b)
    }
  }
  finishSurface(geometry)
  if (cuff) smoothSeam(geometry, COLUMNS, ROWS)
}

function Patch(props: PatchProps) {
  const geometry = useMemo(() => surfaceGrid(COLUMNS, ROWS), [])
  useLayoutEffect(() => {
    shapePatch(geometry, props)
  }, [geometry, props])
  useLayoutEffect(() => () => geometry.dispose(), [geometry])
  const wet = props.kind === 'mucus'
  return (
    <mesh geometry={geometry} castShadow receiveShadow>
      <meshPhysicalMaterial
        vertexColors
        clippingPlanes={props.viewMode === 'cutaway' ? section : whole}
        clipShadows
        side={THREE.DoubleSide}
        clearcoat={wet ? 0.5 : 0.25}
        roughness={wet ? 0.36 : 0.5}
        clearcoatRoughness={wet ? 0.14 : 0.3}
        envMapIntensity={0.26}
      />
    </mesh>
  )
}

export function StentFindings(
  props: Bifurcation & { inner: number; viewMode: StentExplorerViewMode },
) {
  const { pose } = props
  return (
    <>
      {pose.mucus > 0.005 && <Patch {...props} amount={pose.mucus} kind="mucus" />}
      {pose.granulation > 0.005 && (
        <Patch {...props} amount={pose.granulation} kind="granulation" />
      )}
      {pose.tumorIngrowth > 0.005 && (
        <Patch {...props} amount={pose.tumorIngrowth} kind="ingrowth" />
      )}
      {pose.tumorOvergrowth > 0.005 && (
        <Patch {...props} amount={pose.tumorOvergrowth} kind="overgrowth" />
      )}
      {pose.branchCompromise > 0.005 && (
        <Patch {...props} amount={pose.branchCompromise} kind="branch" />
      )}
    </>
  )
}
