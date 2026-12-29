import * as THREE from 'three'

import {
  deformStentPoint,
  EXPLORER_STENT_LENGTH as LENGTH,
  releaseAt,
  type ExplorerScaffoldPath,
} from './scaffoldGeometry'
import type { StentExplorerPose } from './types'

const TAU = 2 * Math.PI

/** Fixed topology: keep the index and attribute buffers across scrub frames. */
export function surfaceGrid(columns: number, rows: number, closeSides = false) {
  const geometry = new THREE.BufferGeometry()
  const stride = columns + 1
  const count = stride * (rows + 1)
  for (const name of ['position', 'color']) {
    geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  }
  const indices = []
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * stride + column
      const b = a + stride
      indices.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  // The longitudinal section has real faces between the inside and outside.
  if (closeSides) {
    for (let row = 0; row < rows / 2; row++) {
      const a = row * stride
      const b = (rows - row) * stride
      indices.push(a, b, a + stride, b, b - stride, a + stride)
      const c = a + columns
      const d = b + columns
      indices.push(c, c + stride, d, d, c + stride, d - stride)
    }
  }
  geometry.setIndex(indices)
  return geometry
}

export function finishSurface(geometry: THREE.BufferGeometry) {
  geometry.attributes.position.needsUpdate = true
  geometry.attributes.color.needsUpdate = true
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
}

type ShellKind = 'airway' | 'silicone' | 'cover'
export interface ShellOptions {
  kind: ShellKind
  pose: StentExplorerPose
  inner: number
  outer: number
  cutaway: boolean
  endoscopic?: boolean
  partial?: boolean
  span?: number
}

export const SHELL_COLUMNS = 80
const STEPS = 88
const BEVEL = 4
export const SHELL_ROWS = 2 * STEPS + 4 * BEVEL

/** Sweep a rounded, hollow section. The inner surface darkens with depth. */
export function updateShell(geometry: THREE.BufferGeometry, options: ShellOptions) {
  const { kind, pose, inner, outer, cutaway, partial, endoscopic } = options
  const airway = kind === 'airway'
  const silicone = kind === 'silicone'
  const span = options.span ?? (partial ? 0.6 : 1)
  const opening = cutaway ? Math.PI / 2 : airway && !endoscopic ? 1.12 : 0
  const seam = kind === 'cover' ? 0 : -Math.PI / 2
  const bevel = Math.min((outer - inner) * 0.48, 0.045)
  const { position, color } = geometry.attributes
  const base = new THREE.Color(airway ? '#da7e75' : silicone ? '#48bfc8' : '#4b9aaa')
  const lining = new THREE.Color(airway ? '#aa4d55' : silicone ? '#247583' : '#1f596a')
  const rim = new THREE.Color(airway ? '#ffb595' : silicone ? '#c9fcf8' : '#9be6ed')
  const tornEdge = new THREE.Color('#ff773e')
  const tint = new THREE.Color()
  const half = SHELL_ROWS / 2
  for (let row = 0; row <= SHELL_ROWS; row++) {
    const inside = row > half
    const section = inside ? SHELL_ROWS - row : row
    const edge = Math.max(0, BEVEL - Math.min(section, half - section)) / BEVEL
    const angle = (edge * Math.PI) / 2
    const depth = Math.min(1, Math.max(0, (section - BEVEL) / STEPS))
    const axial =
      (depth - 0.5) * (LENGTH * span - 2 * bevel) + Math.sign(depth - 0.5) * bevel * Math.sin(angle)
    const t = axial / LENGTH
    const r = (inner + outer) / 2 + (((inside ? -1 : 1) * (outer - inner)) / 2) * Math.cos(angle)
    const tear = kind === 'cover' ? pose.coverFailure * Math.max(0, 1 - (axial / 0.97) ** 2) : 0
    const brightness = inside ? 0.17 + 0.83 * Math.pow(Math.abs(depth - 0.5) * 2, 2) : 1
    for (let i = 0; i <= SHELL_COLUMNS; i++) {
      const u = i / SHELL_COLUMNS
      // Split the cover at the positive X edge. A longitudinal cut
      // retains only the posterior lip of this same tear.
      const distanceToLip = cutaway ? SHELL_COLUMNS - i : Math.min(i, SHELL_COLUMNS - i)
      const lip = tear ? Math.max(0, 1 - distanceToLip / (cutaway ? 16 : 8)) ** 1.4 : 0
      const gap = tear * (0.34 + Math.sin(axial * 18) * 0.05)
      let theta = (opening ? Math.PI / 2 : seam) + opening + (TAU - 2 * opening) * u
      theta += lip * (i < SHELL_COLUMNS / 2 ? 1 : -1) * gap
      let radius = r + lip * tear * 0.15
      tint
        .copy(inside ? lining : base)
        .multiplyScalar(brightness)
        .lerp(rim, edge)
      if (airway) {
        // Shallow, interrupted cartilage relief and a softer posterior surface.
        const arc = THREE.MathUtils.smoothstep(Math.sin(theta), -0.96, -0.55)
        const fold =
          (0.5 +
            0.5 *
              Math.cos(
                depth * TAU * 13 + 0.35 * Math.sin(3 * theta) + 0.12 * Math.cos(11 * theta),
              )) **
          0.65
        radius += 0.058 * fold * arc + 0.009 * Math.sin(theta * 7 + axial * 4)
        tint.lerp(rim, fold * arc * (inside ? 0.26 : 0.65))
        tint.multiplyScalar(
          (0.92 + 0.08 * Math.cos(13 * theta + 2 * axial)) *
            (endoscopic ? 0.08 + 0.92 * depth ** 2 : 0.8),
        )
      }
      // Contact shading on the recessed side, fading into the distal lumen.
      const occlusion = inside
        ? endoscopic
          ? 0.08 + 0.92 * depth ** 2
          : 1
        : 0.32 + 0.68 * THREE.MathUtils.smoothstep(Math.sin(theta), -0.55, 0.98)
      tint.multiplyScalar(occlusion + (1 - occlusion) * edge)
      if (tear > 0) tint.lerp(tornEdge, Math.min(1, tear * lip * 3))
      const point = deformStentPoint({ pose, length: LENGTH, radius, t, theta })
      if (silicone && pose.deployment < 1) {
        const fold = 1 - releaseAt(pose, t)
        point.z *= 1 - fold * 0.65
        point.x += fold * 0.15 * Math.cos(theta * 2)
      }
      const n = row * (SHELL_COLUMNS + 1) + i
      position.setXYZ(n, point.x, point.y, point.z)
      color.setXYZ(n, tint.r, tint.g, tint.b)
    }
  }
  finishSurface(geometry)
  if (!opening && !pose.coverFailure) smoothSeam(geometry, SHELL_COLUMNS, SHELL_ROWS)
}

/** Share normals across the duplicated vertices of a periodic section. */
export function smoothSeam(geometry: THREE.BufferGeometry, columns: number, rows: number) {
  const normal = geometry.attributes.normal
  const direction = new THREE.Vector3()
  for (let row = 0; row <= rows; row++) {
    const a = row * (columns + 1),
      b = a + columns
    direction
      .set(
        normal.getX(a) + normal.getX(b),
        normal.getY(a) + normal.getY(b),
        normal.getZ(a) + normal.getZ(b),
      )
      .normalize()
    normal.setXYZ(a, direction.x, direction.y, direction.z)
    normal.setXYZ(b, direction.x, direction.y, direction.z)
  }
}

const SIDES = 10
const palette = {
  'wire-a': '#dce7f5',
  'wire-b': '#90c8ec',
  capture: '#ffba61',
  connector: '#ffb86b',
  'single-wire': '#bdeedd',
  'silicone-ridge': '#badbe4',
}
const cos = Array.from({ length: SIDES }, (_, i) => Math.cos((TAU * i) / SIDES))
const sin = Array.from({ length: SIDES }, (_, i) => Math.sin((TAU * i) / SIDES))

/** Batch all wires into a single indexed mesh. Transport the normal along
 * each path so the tube doesn't flip where the curvature changes sign. */
export function updateWires(
  geometry: THREE.BufferGeometry,
  paths: ExplorerScaffoldPath[],
  thickness = 1,
) {
  const count = paths.reduce((total, path) => total + path.points.length, 0) * SIDES
  const topology = paths.map((path) => path.points.length * (path.closed ? -1 : 1)).join(',')
  if (geometry.userData.topology !== topology) {
    geometry.userData.topology = topology
    geometry.dispose()
    for (const name of ['position', 'normal', 'color']) {
      geometry.setAttribute(
        name,
        new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage),
      )
    }
    const indices = []
    let start = 0
    for (const path of paths) {
      const end = start + path.points.length * SIDES
      for (let j = start; j < (path.closed ? end : end - SIDES); j += SIDES) {
        const next = j + SIDES === end ? start : j + SIDES
        for (let k = 0; k < SIDES; k++) {
          const k1 = (k + 1) % SIDES
          indices.push(j + k, j + k1, next + k, next + k, j + k1, next + k1)
        }
      }
      start = end
    }
    geometry.setIndex(indices)
  }
  const { position, normal, color } = geometry.attributes
  const tangent = new THREE.Vector3(),
    across = new THREE.Vector3(),
    up = new THREE.Vector3()
  const shade = new THREE.Color(),
    hot = new THREE.Color('#ff5523')
  let index = 0
  for (const { id, points, role, radius, closed } of paths) {
    const metal = new THREE.Color(palette[role])
    const last = points.length - 1
    for (let i = 0; i <= last; i++) {
      const point = points[i]
      tangent
        .subVectors(
          points[i + 1] ?? points[closed ? 0 : last],
          points[i - 1] ?? points[closed ? last : 0],
        )
        .normalize()
      if (i === 0) across.set(point.x, 0, point.z).normalize()
      up.crossVectors(tangent, across)
      if (up.lengthSq() < 1e-8)
        up.crossVectors(
          tangent,
          Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0),
        )
      up.normalize()
      across.crossVectors(up, tangent).normalize()
      const tip = (id.endsWith('-proximal') && i >= last - 2) || (id.endsWith('-distal') && i <= 2)
      shade.copy(tip ? hot : metal)
      if (!tip) shade.multiplyScalar(0.15 + 0.85 * THREE.MathUtils.smoothstep(point.z, -0.8, 0.7))
      const width = radius * thickness * (tip ? 1.32 : 1)
      for (let k = 0; k < SIDES; k++) {
        const x = across.x * cos[k] + up.x * sin[k],
          y = across.y * cos[k] + up.y * sin[k],
          z = across.z * cos[k] + up.z * sin[k]
        position.setXYZ(index, point.x + width * x, point.y + width * y, point.z + width * z)
        normal.setXYZ(index, x, y, z)
        color.setXYZ(index, shade.r, shade.g, shade.b)
        index++
      }
    }
  }
  position.needsUpdate = normal.needsUpdate = color.needsUpdate = true
  geometry.computeBoundingSphere()
}
