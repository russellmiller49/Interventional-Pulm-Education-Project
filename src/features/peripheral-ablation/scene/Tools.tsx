import { useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  GreaterDepth,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from 'three'

import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import { type Route, ROUTE_STEP, tipAhead } from '../engine/route'
import type { Energy } from '../engine/solver'
import type { AblationPose, AblationStore } from './pose'
import type { LungUniforms } from './uniforms'

const AROUND = 28

/** One turned piece of a tool: distance from the tip (mm, backward), radius and finish. */
interface Piece {
  profile: [number, number][]
  color: string
  metal?: number
  rough?: number
  glow?: string
}

const STEEL = { color: '#dfe5ea', metal: 0.95, rough: 0.24 }
const GOLD = { color: '#e9c46f', metal: 0.95, rough: 0.25 }
const LONG = 170

const round = (radius: number, length: number, steps = 7): [number, number][] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = (i / steps) * (Math.PI / 2)
    return [length * (1 - Math.cos(a)), Math.max(0.001, radius * Math.sin(a))]
  })

export const CATHETER_RADIUS = 1.75
const CATHETER: Piece[] = [
  { profile: [[1.6, 0.98], [0.1, 0.98]], color: '#0a0d12', rough: 0.6 },
  { profile: [[0.1, 0.98], [0, 1.08], [0, 1.52], [0.24, 1.75], [2.6, 1.75]], ...STEEL },
  { profile: [[2.6, 1.75], [2.7, 1.7], [LONG, 1.7]], color: '#2c3a4b', metal: 0.05, rough: 0.42 },
] // prettier-ignore

const NEEDLE: Piece[] = [
  { profile: [[0, 0.001], [2.4, 0.42], [16, 0.42]], ...STEEL },
  { profile: [[9, 0.44], [13, 0.9], [LONG, 0.9]], color: '#e8edf2', rough: 0.45 },
] // prettier-ignore

/** Active parts as they look; radii are those of each class of applicator. */
const APPLICATORS: Record<Energy, { radius: number; pieces: Piece[] }> = {
  mwa: {
    radius: 0.95,
    pieces: [
      { profile: [...round(0.95, 2.2)], ...STEEL },
      { profile: [[2.2, 0.95], [17, 0.95]], color: '#f4f1e8', rough: 0.3 },
      { profile: [[17, 0.97], [18.4, 0.97]], ...GOLD },
      { profile: [[18.4, 0.95], [LONG, 0.95]], color: '#f0c94a', rough: 0.5 },
    ],
  },
  rfa: {
    radius: 0.92,
    pieces: [
      { profile: [...round(0.92, 1.6), [14, 0.92]], ...STEEL },
      { profile: [[14, 0.94], [15, 0.94]], color: '#1d2733', rough: 0.5 },
      { profile: [[15, 0.9], [LONG, 0.9]], color: '#63b3d6', rough: 0.45 },
    ],
  },
  cryo: {
    radius: 0.95,
    pieces: [
      { profile: [...round(0.95, 1.1), [12, 0.95]], ...STEEL },
      { profile: [[12, 0.98], [13, 0.98]], ...GOLD },
      { profile: [[13, 0.9], [LONG, 0.9]], color: '#dfe8f4', rough: 0.4 },
    ],
  },
  pef: {
    radius: 0.41,
    pieces: [
      { profile: [[0, 0.001], [2, 0.41], [9, 0.41]], ...GOLD },
      { profile: [[7, 0.88], [7.2, 0.9], [8.6, 0.9]], ...STEEL },
      { profile: [[8.6, 0.88], [LONG, 0.88]], color: '#8d6fd1', rough: 0.45 },
    ],
  },
} // prettier-ignore

export const toolRadius = (energy: Energy) => APPLICATORS[energy].radius

/** Where each tool ends for a pose, as distances along the route. */
export function toolEnds(route: Route, energy: Energy, pose: AblationPose) {
  const catheter = pose.catheter * route.parked
  const reach = route.target + tipAhead(energy)
  return {
    catheter,
    needle: catheter + pose.needle * (route.target + 2 - catheter),
    applicator: catheter + pose.applicator * (reach - catheter),
  }
}

class Swept {
  readonly geometry = new BufferGeometry()
  private position: Float32Array
  private normal: Float32Array
  private rows: number
  constructor(private piece: Piece) {
    // Long straight parts are cut into short lengths so that they can bend.
    const profile: [number, number][] = []
    piece.profile.forEach(([d, r], i) => {
      const last = piece.profile[i - 1]
      if (last && Math.abs(d - last[0]) > 1.5) {
        const n = Math.ceil(Math.abs(d - last[0]) / 1.2)
        for (let k = 1; k < n; k += 1)
          profile.push([last[0] + ((d - last[0]) * k) / n, last[1] + ((r - last[1]) * k) / n])
      }
      profile.push([d, r])
    })
    this.piece = { ...piece, profile }
    this.rows = profile.length
    const count = this.rows * (AROUND + 1)
    this.position = new Float32Array(count * 3)
    this.normal = new Float32Array(count * 3)
    const index: number[] = []
    for (let i = 0; i < this.rows - 1; i += 1)
      for (let j = 0; j < AROUND; j += 1) {
        const a = i * (AROUND + 1) + j
        const b = a + AROUND + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
    this.geometry.setAttribute('position', new BufferAttribute(this.position, 3))
    this.geometry.setAttribute('normal', new BufferAttribute(this.normal, 3))
    this.geometry.setIndex(index)
  }
  /** Lays the piece along the route with its tip at `tip`. */
  lay(route: Route, tip: number) {
    const { profile } = this.piece
    let n = 0
    for (let i = 0; i < this.rows; i += 1) {
      const [d, r] = profile[i]
      const s = Math.max(0, tip - d) / ROUTE_STEP
      const k = Math.min(route.points.length - 2, Math.floor(s))
      const f = Math.min(1, s - k)
      const before = profile[Math.max(0, i - 1)]
      const after = profile[Math.min(this.rows - 1, i + 1)]
      const run = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1
      const slope = (after[1] - before[1]) / run
      const flat = (after[0] - before[0]) / run
      const mix = (list: Route['points'], c: number) =>
        list[k][c] + (list[k + 1][c] - list[k][c]) * f
      const p = [0, 1, 2].map((c) => mix(route.points, c))
      const t = [0, 1, 2].map((c) => mix(route.tangents, c))
      const u = [0, 1, 2].map((c) => mix(route.normals, c))
      const w = [t[1] * u[2] - t[2] * u[1], t[2] * u[0] - t[0] * u[2], t[0] * u[1] - t[1] * u[0]]
      for (let j = 0; j <= AROUND; j += 1) {
        const a = (j / AROUND) * Math.PI * 2
        const x = Math.cos(a)
        const y = Math.sin(a)
        for (let c = 0; c < 3; c += 1) {
          const out = u[c] * x + w[c] * y
          this.position[n + c] = p[c] + out * r
          this.normal[n + c] = out * flat + t[c] * slope
        }
        n += 3
      }
    }
    this.geometry.attributes.position.needsUpdate = true
    this.geometry.attributes.normal.needsUpdate = true
    this.geometry.computeBoundingSphere()
  }
}

function makeTool(pieces: Piece[], ghost: MeshBasicMaterial) {
  return pieces.map((piece) => {
    const swept = new Swept(piece)
    const material = new MeshStandardMaterial({
      color: new Color(piece.color),
      metalness: piece.metal ?? 0,
      roughness: piece.rough ?? 0.4,
      envMapIntensity: 1.25,
    })
    const mesh = new Mesh(swept.geometry, material)
    // The part inside uncut tissue shows through faintly.
    const through = new Mesh(swept.geometry, ghost)
    through.renderOrder = 5
    return { swept, mesh, through }
  })
}

export function Tools({
  route,
  energy,
  store,
  lung,
}: {
  route: Route
  energy: Energy
  store: AblationStore
  lung: LungUniforms
}) {
  const invalidate = useThree((state) => state.invalidate)
  const tools = useMemo(() => {
    const ghost = new MeshBasicMaterial({
      color: '#bfe9ff',
      transparent: true,
      opacity: 0.2,
      depthFunc: GreaterDepth,
      depthWrite: false,
    })
    return {
      catheter: makeTool(CATHETER, ghost),
      needle: makeTool(NEEDLE, ghost),
      applicator: makeTool(APPLICATORS[energy].pieces, ghost),
      ghost,
    }
  }, [energy])
  useEffect(
    () => () => {
      for (const { swept, mesh } of [...tools.catheter, ...tools.needle, ...tools.applicator]) {
        swept.geometry.dispose()
        ;(mesh.material as MeshStandardMaterial).dispose()
      }
      tools.ghost.dispose()
    },
    [tools],
  )
  const apply = (pose: AblationPose) => {
    const ends = toolEnds(route, energy, pose)
    const set = (tool: typeof tools.catheter, tip: number, shown: boolean) => {
      for (const { swept, mesh, through } of tool) {
        mesh.visible = shown
        through.visible = shown
        if (shown) swept.lay(route, tip)
      }
    }
    // eslint-disable-next-line react-hooks/immutability -- three.js objects
    set(tools.catheter, ends.catheter, pose.catheter > 0.02)
    set(tools.needle, ends.needle, pose.needle > 0.01)
    set(tools.applicator, ends.applicator, pose.applicator > 0.01)
    lung.setTool(
      route,
      Math.max(pose.needle > 0.01 ? ends.needle : 0, pose.applicator > 0.01 ? ends.applicator : 0),
      pose.applicator > 0.01 ? toolRadius(energy) : 0.6,
      ends.catheter,
      CATHETER_RADIUS,
    )
  }
  usePoseFrame(store, apply)
  useEffect(() => {
    apply(store.current)
    invalidate()
  })
  return (
    <group>
      {[...tools.catheter, ...tools.needle, ...tools.applicator].map(({ mesh, through }) => (
        <group key={mesh.uuid}>
          <primitive object={mesh} />
          <primitive object={through} />
        </group>
      ))}
    </group>
  )
}
