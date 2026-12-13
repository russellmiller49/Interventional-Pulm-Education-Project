import * as THREE from 'three'

import { deploymentScale, type ExplorerScaffoldPath } from './scaffoldGeometry'
import type {
  StentExplorerArchitectureId,
  StentExplorerPose,
  StentMechanicsModifiers,
} from './types'
import { finishSurface, surfaceGrid, smoothSeam } from './surfaceGeometry'

export interface Bifurcation {
  architectureId: StentExplorerArchitectureId
  pose: StentExplorerPose
  modifiers?: StentMechanicsModifiers
  airway?: boolean
}
const TAU = 2 * Math.PI
const COLUMNS = 64
const ROWS = 28
const RIM = 3
const HALF = ROWS + RIM

export type Limb = -1 | 0 | 1

/** The outer semicircle of each branch mates to half the trunk.
 * Both inner semicircles meet along a single curved carinal seam. */
export function bifurcationPoint(
  model: Bifurcation,
  limb: Limb,
  t: number,
  theta: number,
  inset = 0,
) {
  const { pose, airway, modifiers, architectureId } = model
  const x = Math.cos(theta),
    z = Math.sin(theta)
  const scale = airway ? 1 : deploymentScale(pose)
  const trunk = ((airway ? 1.18 : 0.85) - inset) * scale
  const dynamic = architectureId === 'dynamic-y'
  const posterior = airway ? 0 : (dynamic ? 0.13 : 0) + pose.posteriorMotion * 0.38
  const membrane = posterior * Math.max(0, -z) ** 4
  if (limb === 0) {
    const y = -0.12 + t * (airway ? 3.25 : 2.67)
    return new THREE.Vector3(trunk * x, y, trunk * (z + membrane * Math.sin(t * Math.PI)))
  }
  const spread = airway
    ? 2.15
    : (1.35 + (modifiers?.branchAngleMismatch ?? 0.5) * 0.65) * (0.23 + 0.77 * scale)
  const length = airway
    ? 2.78
    : limb === -1
      ? 2.28
      : 2 + (modifiers?.distalOrificeCompromise ?? 0.25) * 0.55
  const radius =
    ((airway ? 0.93 : 0.66) - inset) *
    scale *
    (limb === 1 && !airway ? 1 - pose.branchCompromise * 0.28 : 1)
  const tilt = Math.atan2(spread, length)
  const seamX = trunk * Math.max(0, x)
  const seamY = -0.12 + Math.min(0, x) * ((airway ? 0.96 : 0.62) * scale - inset)
  const tipX = spread + radius * x * Math.cos(tilt)
  const tipY = -length + radius * x * Math.sin(tilt)
  // Ease into the oblique branch, leaving both lumens open through the junction.
  const blend = t * (0.58 + 0.42 * t)
  return new THREE.Vector3(
    limb * THREE.MathUtils.lerp(seamX, tipX, blend),
    THREE.MathUtils.lerp(seamY, tipY, t),
    z * THREE.MathUtils.lerp(trunk, radius, THREE.MathUtils.smoothstep(t, 0, 0.65)),
  )
}

export function createLimbSurface(open = false) {
  return surfaceGrid(COLUMNS, 2 * HALF, open)
}

export function updateLimbSurface(
  geometry: THREE.BufferGeometry,
  model: Bifurcation,
  limb: Limb,
  open = false,
) {
  const { architectureId, airway } = model
  const thickness = airway ? 0.085 : architectureId === 'metallic-y' ? 0.058 : 0.16
  const { position, color } = geometry.attributes
  const outer = new THREE.Color(
    airway ? '#d98581' : architectureId === 'metallic-y' ? '#4999af' : '#48bfc8',
  )
  const inside = new THREE.Color(airway ? '#974751' : '#186375')
  const rim = new THREE.Color(airway ? '#ffb599' : '#c2fff6')
  const back = new THREE.Color('#efad5d')
  const tint = new THREE.Color()
  for (let row = 0; row <= 2 * HALF; row++) {
    const n = Math.min(row, 2 * HALF - row)
    const edge = Math.max(0, n - ROWS) / RIM
    const t = Math.min(1, n / ROWS) + 0.017 * Math.sin((edge * Math.PI) / 2)
    const inner = row > HALF
    const inset = thickness * 0.5 * (1 + (inner ? 1 : -1) * Math.cos((edge * Math.PI) / 2))
    for (let col = 0; col <= COLUMNS; col++) {
      const theta = open ? Math.PI * (1 + col / COLUMNS) : (col / COLUMNS - 0.25) * TAU
      const p = bifurcationPoint(model, limb, t, theta, inset)
      const i = row * (COLUMNS + 1) + col
      position.setXYZ(i, p.x, p.y, p.z)
      tint.copy(inner ? inside : outer)
      if (airway)
        tint.lerp(rim, 0.48 * (0.5 + 0.5 * Math.cos(t * TAU * 7 + Math.sin(theta * 2) * 0.3)))
      if (!airway && limb === 0 && architectureId === 'dynamic-y' && Math.sin(theta) < -0.72)
        tint.lerp(back, 0.85)
      tint
        .multiplyScalar(
          inner
            ? 0.12 + 0.88 * t * t
            : 0.35 + 0.65 * THREE.MathUtils.smoothstep(Math.sin(theta), -0.48, 1),
        )
        .lerp(rim, edge)
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
  }
  finishSurface(geometry)
  if (!open) smoothSeam(geometry, COLUMNS, 2 * HALF)
}

export function bifurcationWires(model: Bifurcation): ExplorerScaffoldPath[] {
  const paths: ExplorerScaffoldPath[] = []
  for (const limb of [-1, 0, 1] as const) {
    for (const direction of [-1, 1]) {
      for (let i = 0; i < 8; i++) {
        paths.push({
          id: `limb-${limb}-${i}-${direction}`,
          role: direction === 1 ? 'wire-a' : 'wire-b',
          radius: 0.024,
          points: Array.from({ length: 65 }, (_, index) => {
            const t = index / 64
            return bifurcationPoint(model, limb, t, TAU * (i / 8 + direction * t), -0.018)
          }),
        })
      }
    }
  }
  return paths
}
