import * as THREE from 'three'

import {
  STENT_LENGTH as SOURCE_STENT_LENGTH,
  STENT_RADIUS as SOURCE_STENT_RADIUS,
  buildScaffoldPaths,
  type ScaffoldPathRole,
} from '../engine/learningLabGeometry'
import { getStentExplorerArchitectureProfile } from './architectures'
import type { StentExplorerArchitectureId, StentExplorerPose } from './types'

export const EXPLORER_STENT_LENGTH = 4.8
export const EXPLORER_STENT_RADIUS = 1

const gaussian = (value: number, width: number) => Math.exp(-(value * value) / (2 * width * width))

const clamp01 = (value: number) => Math.min(1, Math.max(0, value))

export function deploymentScale(pose: StentExplorerPose) {
  return 0.3 + clamp01(pose.deployment) * 0.7
}

// A moving release front, in normalized axial coordinates. A partial cover
// samples this same field over its actual span, never over a second full length.
export function releaseAt(pose: StentExplorerPose, t: number) {
  return THREE.MathUtils.smoothstep(pose.deployment * 1.24 - (t + 0.5), 0, 0.24)
}

export function deformStentPoint({
  length,
  pose,
  radius,
  t,
  theta,
}: {
  length: number
  pose: StentExplorerPose
  radius: number
  t: number
  theta: number
}) {
  const axialScale = Math.max(0.55, pose.axialScale)
  const deployed = 0.3 + 0.7 * releaseAt(pose, t)
  const bendOffset = pose.bend * 1.38 * (1 - 4 * t * t)
  const kinkWindow = gaussian(t, 0.16)
  const innerCurveWindow = ((Math.cos(theta) + 1) / 2) ** 3
  const involution = pose.kink * kinkWindow * innerCurveWindow * radius * 0.58
  const radialX = radius * deployed * (1 - pose.radialCompression * 0.32)
  const radialZ = radius * deployed * (1 - pose.airwayCompression * 0.18)

  // Transport the section perpendicular to the bent centerline. Shearing
  // successive horizontal rings flattens the near and far openings.
  const slope = (-8 * t * pose.bend * 1.38) / (length * axialScale)
  const x = (Math.cos(theta) * radialX - involution) / Math.hypot(1, slope)
  return new THREE.Vector3(
    bendOffset + x,
    t * length * axialScale - x * slope,
    Math.sin(theta) * radialZ,
  )
}

export interface ExplorerScaffoldPath {
  id: string
  points: THREE.Vector3[]
  radius: number
  role: ScaffoldPathRole
  closed?: boolean
}

function densifyPath(points: readonly THREE.Vector3[]): THREE.Vector3[] {
  if (points.length >= 12) return points.map((point) => point.clone())
  const densified: THREE.Vector3[] = []
  for (let index = 0; index < points.length - 1; index += 1) {
    const start = points[index]
    const end = points[index + 1]
    for (let step = 0; step < 8; step += 1) {
      densified.push(start.clone().lerp(end, step / 8))
    }
  }
  densified.push(points.at(-1)!.clone())
  return densified
}

const baselinePathCache = new Map<StentExplorerArchitectureId, ExplorerScaffoldPath[]>()

function getBaselinePaths(architectureId: StentExplorerArchitectureId): ExplorerScaffoldPath[] {
  const cached = baselinePathCache.get(architectureId)
  if (cached) return cached

  const profile = getStentExplorerArchitectureProfile(architectureId)
  if (!profile.geometryBuilder) return []
  const source = buildScaffoldPaths(profile.geometryBuilder)
  const rings = source.filter((path) => path.closed)
  const paths = source.map((path) => {
    let points = path.points
    if (path.role === 'connector') {
      // Attach each bridge to two real crowns. The old centerlines ended
      // between struts, which left a visible gap once rendered as solids.
      const [, , row, column] = path.id.split('-').map(Number)
      const lower = rings[row].points[column * 4 + 1]
      const upper = rings[row + 1].points[column * 4]
      const middle = lower.clone().lerp(upper, 0.5)
      middle.multiplyScalar(SOURCE_STENT_RADIUS / Math.hypot(middle.x, middle.z))
      middle.y = (lower.y + upper.y) / 2
      points = [lower, middle, upper]
    }
    if (path.closed) {
      // Round each crown, retaining samples between crowns so a partially
      // released ring follows the same surface as its covering.
      const vertices = points
      points = vertices.flatMap((point, index) => {
        const prev = vertices[(index + vertices.length - 1) % vertices.length]
        const next = vertices[(index + 1) % vertices.length]
        const crown = new THREE.QuadraticBezierCurve3(
          point.clone().lerp(prev, 0.12),
          point,
          point.clone().lerp(next, 0.12),
        )
        return [
          ...crown.getPoints(4),
          point.clone().lerp(next, 0.38),
          point.clone().lerp(next, 0.62),
        ]
      })
    }
    return { ...path, points: densifyPath(points) }
  })
  baselinePathCache.set(architectureId, paths)
  return paths
}

function fractureRoleFor(architectureId: StentExplorerArchitectureId): ScaffoldPathRole {
  switch (architectureId) {
    case 'laser-cut-covered':
    case 'balloon-expanded-metal':
      return 'connector'
    case 'single-wire-knit-partial-cover':
      return 'single-wire'
    case 'hook-cross-covered':
      return 'capture'
    default:
      return 'wire-a'
  }
}

function topologyLoad(pose: StentExplorerPose) {
  return clamp01(
    Math.max(
      Math.abs(pose.axialScale - 1) * 4,
      pose.axialExcursion,
      pose.bend,
      pose.radialCompression,
      pose.airwayCompression,
    ),
  )
}

function localWireGeometry({
  architectureId,
  path,
  pathProgress,
  pose,
  radius,
  theta,
}: {
  architectureId: StentExplorerArchitectureId
  path: ExplorerScaffoldPath
  pathProgress: number
  pose: StentExplorerPose
  radius: number
  theta: number
}) {
  const load = topologyLoad(pose)
  const deformationWindow = Math.sin(Math.PI * pathProgress)
  const wireDirection = path.role === 'wire-a' ? 1 : path.role === 'wire-b' ? -1 : 0

  if (architectureId === 'free-crossing-braid') {
    // Offset the two families in opposite directions at successive crossings.
    const shift = load * deformationWindow * 0.14
    const weave = Math.cos(8 * (3.35 * Math.PI * 2 * pathProgress + shift))
    return {
      radius: 1 + wireDirection * weave * 0.033,
      theta: theta + wireDirection * shift,
    }
  }

  if (architectureId === 'hook-cross-covered') {
    // Captured junction rings remain fixed relative to the more subtly
    // rotating braid families in this authored qualitative cue.
    return {
      radius,
      theta: theta + wireDirection * load * deformationWindow * 0.035,
    }
  }

  if (architectureId === 'single-wire-knit-partial-cover' && path.role === 'single-wire') {
    return {
      radius: radius * (1 + load * Math.sin(pathProgress * Math.PI * 12) * 0.045),
      theta,
    }
  }

  return { radius, theta }
}

/**
 * Adapts the retired lab's validated procedural topology into the persistent explorer pose.
 * Geometry is normalized and qualitative; it does not encode product dimensions or force.
 */
export function buildExplorerScaffoldPaths(
  architectureId: StentExplorerArchitectureId,
  pose: StentExplorerPose,
): ExplorerScaffoldPath[] {
  const profile = getStentExplorerArchitectureProfile(architectureId)
  if (!profile.geometryBuilder) return []

  const baselinePaths = getBaselinePaths(architectureId)
  const fractureRole = fractureRoleFor(architectureId)
  // Select a visible junction on the loaded segment, not the first path
  // in generation order (which can be at the far end or behind the device).
  let breakPath: ExplorerScaffoldPath | undefined
  let breakIndex = 0
  let nearest = Infinity
  if (pose.fracture > 0.02) {
    for (const path of baselinePaths) {
      if (path.role !== fractureRole) continue
      for (let i = 5; i < path.points.length - 5; i++) {
        const { x, y, z } = path.points[i]
        const distance =
          (x - 0.27) ** 2 +
          y ** 2 +
          (z - 1.05) ** 2 +
          (path.role === 'connector' ? (i - 8) ** 2 : 0)
        if (distance < nearest) {
          nearest = distance
          breakPath = path
          breakIndex = i
        }
      }
    }
  }

  return baselinePaths.flatMap((path) => {
    const points = path.points.map((point, pointIndex) => {
      const theta = Math.atan2(point.z, point.x)
      const normalizedRadius = Math.hypot(point.x, point.z) / SOURCE_STENT_RADIUS
      const pathProgress = pointIndex / Math.max(1, path.points.length - 1)
      const localGeometry = localWireGeometry({
        architectureId,
        path,
        pathProgress,
        pose,
        radius: EXPLORER_STENT_RADIUS * normalizedRadius,
        theta,
      })
      const transformedPoint = deformStentPoint({
        length: EXPLORER_STENT_LENGTH,
        pose,
        radius: localGeometry.radius,
        t: point.y / SOURCE_STENT_LENGTH,
        theta: localGeometry.theta,
      })

      if (
        (architectureId === 'laser-cut-covered' || architectureId === 'balloon-expanded-metal') &&
        path.role === 'connector'
      ) {
        const hingeWindow = Math.sin(Math.PI * pathProgress)
        const direction = path.id.length % 2 === 0 ? 1 : -1
        const lift = topologyLoad(pose) * hingeWindow * 0.1
        transformedPoint.x += Math.cos(theta) * lift
        transformedPoint.z += Math.sin(theta) * lift + direction * hingeWindow * 0.025
      }

      return transformedPoint
    })
    const transformed = {
      closed: path.closed,
      id: path.id,
      points,
      radius: path.radius,
      role: path.role,
    }

    if (path !== breakPath) return [transformed]

    const midpoint = breakIndex
    const requestedGap = Math.max(1, Math.round(1 + pose.fracture * 3))
    const maximumGap = Math.max(1, Math.min(midpoint - 3, points.length - midpoint - 3))
    const gap = Math.min(requestedGap, maximumGap)
    const before = points.slice(0, midpoint - gap)
    const after = points.slice(midpoint + gap)
    for (const [side, tip] of [before.slice(-4).reverse(), after.slice(0, 4)].entries()) {
      tip.forEach((point, i) => {
        const lift = pose.fracture * (1 - i / 4) ** 2
        point.z += lift * 0.17
        point.x += lift * (side === 0 ? -0.11 : 0.11)
      })
    }
    return [
      { ...transformed, id: `${path.id}-proximal`, points: before },
      { ...transformed, id: `${path.id}-distal`, points: after },
    ]
  })
}
