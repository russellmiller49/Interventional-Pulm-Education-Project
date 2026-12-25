import { useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, type Group, type Mesh } from 'three'

import { HIDDEN, type Pose } from './pose'
import { toolRoute } from './route'
import { Round } from './Round'
import { narrow, narrowingAt, type Site } from './site'
import { add, clamp, lumenAround, mix, pathTo, smoothstep, unit, type Vec3 } from './space'
import { type PoseStore, usePoseFrame } from './store'

export interface StentSpec {
  kind: 'covered' | 'bare' | 'silicone'
  /** Length and outer diameter when open, mm. */
  length: number
  diameter: number
  /** Planned middle of the stent, mm from the middle of the lesion. */
  middle?: number
}

/** Radius of the stent at a place along it, as it lies in the airway now. */
function stentRadius(site: Site, spec: StentSpec, pose: Pose, s: number) {
  const place = pathTo(site.path).at(site.at + (spec.middle ?? 0) + pose.slip + s)
  const room = Math.min(spec.diameter / 2, place.radius - 0.1)
  if (spec.kind === 'silicone') {
    // Folded inside the barrel, open beyond its tip.
    if (pose.barrel < HIDDEN + 20) return room
    const beyond = (spec.middle ?? 0) + pose.slip + s - pose.barrel
    return mix(4.7, room, smoothstep(1, 9, beyond))
  }
  if (pose.sheath < HIDDEN + 20) return room
  const beyond = (spec.middle ?? 0) + s - pose.sheath
  // The ends flare a little once they are free.
  const flare =
    spec.kind === 'bare' ? 0 : 0.35 * smoothstep(spec.length / 2 - 6, spec.length / 2, Math.abs(s))
  return mix(1.35, Math.min(room + flare, place.radius), smoothstep(0, 10, beyond))
}

const WIRES = 14
const STEPS = 60

/** Self-expanding metal stent, bare or covered, let out of its sheath from the far end first. */
export function MetalStent({
  store,
  site,
  spec,
  half,
}: {
  store: PoseStore
  site: Site
  spec: StentSpec
  /** Half length of the narrowed wall, as in the scene. */
  half: number
}) {
  const group = useRef<Group>(null)
  const { wires, cover } = useMemo(() => {
    const strands = WIRES * 2
    const w = new BufferGeometry()
    const count = strands * (STEPS + 1) * 4
    w.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    w.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
    const index: number[] = []
    for (let k = 0; k < strands; k += 1)
      for (let i = 0; i < STEPS; i += 1)
        for (let e = 0; e < 4; e += 1) {
          const base = (k * (STEPS + 1) + i) * 4
          const a = base + e
          const b = base + ((e + 1) % 4)
          index.push(a, b, a + 4, b, b + 4, a + 4)
        }
    w.setIndex(index)
    const c = new BufferGeometry()
    const rows = STEPS + 1
    const sides = 48
    c.setAttribute('position', new BufferAttribute(new Float32Array(rows * (sides + 1) * 3), 3))
    const faces: number[] = []
    for (let i = 0; i < STEPS; i += 1)
      for (let j = 0; j < sides; j += 1) {
        const a = i * (sides + 1) + j
        faces.push(a, a + 1, a + sides + 1, a + sides + 1, a + 1, a + sides + 2)
      }
    c.setIndex(faces)
    return { wires: w, cover: c }
  }, [])
  useEffect(
    () => () => {
      wires.dispose()
      cover.dispose()
    },
    [cover, wires],
  )
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    group.current.visible = pose.stent > 0.5
    if (!group.current.visible) return
    const path = pathTo(site.path)
    const n = narrowingAt(site, half, pose.squeeze, pose.ring)
    const rows = Array.from({ length: STEPS + 1 }, (_, i) => {
      const s = (i / STEPS - 0.5) * spec.length
      return {
        frame: path.at(site.at + (spec.middle ?? 0) + pose.slip + s),
        radius: stentRadius(site, spec, pose, s),
      }
    })
    const at = (i: number, angle: number, extra: number): Vec3 => {
      const { frame, radius } = rows[i]
      const r = radius + extra
      return narrow(
        add(add(frame.at, frame.left, Math.cos(angle) * r), frame.front, Math.sin(angle) * r),
        n,
      )
    }
    const position = wires.attributes.position as BufferAttribute
    const normal = wires.attributes.normal as BufferAttribute
    let v = 0
    const turns = (spec.length / spec.diameter) * 0.42
    for (let k = 0; k < WIRES * 2; k += 1) {
      const way = k % 2 ? 1 : -1
      const start = ((k >> 1) / WIRES) * Math.PI * 2
      for (let i = 0; i <= STEPS; i += 1) {
        const angle = start + way * (i / STEPS) * turns * Math.PI * 2
        const weave =
          0.09 * Math.sin((i / STEPS) * turns * WIRES * Math.PI * 2 + (way > 0 ? 0 : Math.PI))
        const w = 0.14 / Math.max(rows[i].radius, 1)
        const corners: Vec3[] = [
          at(i, angle - w, weave - 0.13),
          at(i, angle + w, weave - 0.13),
          at(i, angle + w, weave + 0.13),
          at(i, angle - w, weave + 0.13),
        ]
        const { frame } = rows[i]
        corners.forEach((p, e) => {
          const out = e < 2 ? -0.75 : 0.75
          const side = e === 0 || e === 3 ? -0.65 : 0.65
          const c = Math.cos(angle)
          const d = Math.sin(angle)
          position.setXYZ(v, p[0], p[1], p[2])
          normal.setXYZ(
            v,
            frame.left[0] * (c * out - d * side) + frame.front[0] * (d * out + c * side),
            frame.left[1] * (c * out - d * side) + frame.front[1] * (d * out + c * side),
            frame.left[2] * (c * out - d * side) + frame.front[2] * (d * out + c * side),
          )
          v += 1
        })
      }
    }
    /* eslint-disable react-hooks/immutability -- three.js buffers */
    position.needsUpdate = true
    normal.needsUpdate = true
    if (spec.kind === 'covered') {
      const skin = cover.attributes.position as BufferAttribute
      let u = 0
      for (let i = 0; i <= STEPS; i += 1)
        for (let j = 0; j <= 48; j += 1, u += 1)
          skin.setXYZ(u, ...at(i, (j / 48) * Math.PI * 2, -0.16))
      skin.needsUpdate = true
      cover.computeVertexNormals()
    }
    /* eslint-enable react-hooks/immutability */
  })
  return (
    <>
      <group ref={group} visible={false}>
        <mesh geometry={wires} frustumCulled={false}>
          <meshPhysicalMaterial
            color="#dbe2e7"
            metalness={0.55}
            roughness={0.28}
            side={DoubleSide}
          />
        </mesh>
        {spec.kind === 'covered' && (
          <mesh geometry={cover} frustumCulled={false} renderOrder={3}>
            <meshPhysicalMaterial
              color="#e9f2f4"
              transparent
              opacity={0.34}
              roughness={0.16}
              clearcoat={1}
              side={DoubleSide}
              depthWrite={false}
            />
          </mesh>
        )}
      </group>
      <Round
        store={store}
        profile={[
          [0, 1.45],
          [0, 1.95],
          [300, 1.95],
        ]}
        route={(pose) => toolRoute(site, pose, { tip: pose.sheath, reach: 0, park: -5 })}
        opacity={(pose) => (pose.sheath > HIDDEN + 20 ? 1 : 0)}
      >
        <meshPhysicalMaterial
          color="#9fc7d8"
          transparent
          opacity={0.62}
          roughness={0.22}
          clearcoat={0.6}
          side={DoubleSide}
        />
      </Round>
      <Round
        store={store}
        profile={[
          [0, 0],
          [2.5, 1.2],
          [6, 1.5],
          [7, 0.7],
          [300, 0.7],
        ]}
        route={(pose) =>
          toolRoute(site, pose, {
            tip: (spec.middle ?? 0) + spec.length / 2 + 7,
            reach: 0,
            park: -5,
          })
        }
        opacity={(pose) => (pose.sheath > HIDDEN + 20 ? 1 : 0)}
      >
        <meshPhysicalMaterial color="#e6d27a" roughness={0.35} clearcoat={0.4} />
      </Round>
    </>
  )
}

/** Studded silicone tube. */
export function SiliconeStent({
  store,
  site,
  spec,
  half,
}: {
  store: PoseStore
  site: Site
  spec: StentSpec
  half: number
}) {
  const mesh = useRef<Mesh>(null)
  const { geometry, grid } = useMemo(() => {
    const rows = 96
    const sides = 72
    const g = new BufferGeometry()
    const count = (rows + 1) * (sides + 1) * 2
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    const index: number[] = []
    const inner = (rows + 1) * (sides + 1)
    for (let i = 0; i < rows; i += 1)
      for (let j = 0; j < sides; j += 1) {
        const a = i * (sides + 1) + j
        index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2)
        const b = a + inner
        index.push(b, b + 1, b + sides + 1, b + 1, b + sides + 2, b + sides + 1)
      }
    for (const i of [0, rows])
      for (let j = 0; j < sides; j += 1) {
        const a = i * (sides + 1) + j
        if (i === 0) index.push(a, a + 1, a + inner, a + 1, a + inner + 1, a + inner)
        else index.push(a, a + inner, a + 1, a + 1, a + inner, a + inner + 1)
      }
    g.setIndex(index)
    return { geometry: g, grid: { rows, sides } }
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    mesh.current.visible = pose.stent > 0.5
    if (!mesh.current.visible) return
    const path = pathTo(site.path)
    const n = narrowingAt(site, half, pose.squeeze, pose.ring)
    const position = geometry.attributes.position as BufferAttribute
    const { rows, sides } = grid
    let v = 0
    for (const layer of [0, 1])
      for (let i = 0; i <= rows; i += 1) {
        const s = (i / rows - 0.5) * spec.length
        const frame = path.at(site.at + (spec.middle ?? 0) + pose.slip + s)
        const radius = stentRadius(site, spec, pose, s)
        const folded = clamp((spec.diameter / 2 - radius) / 2)
        for (let j = 0; j <= sides; j += 1, v += 1) {
          const a = (j / sides) * Math.PI * 2
          // Three double rows of studs, every 5 mm.
          const row = Math.abs(((s + 100) % 5) - 2.5)
          const spoke = Math.abs(((a / (Math.PI / 3) + 0.25) % 1) - 0.5) * (Math.PI / 3) * radius
          const stud = Math.sqrt(Math.max(0, 1 - (row * row + spoke * spoke) / 1.7)) * 0.95
          const pleat = folded * 0.9 * Math.cos(a * 2)
          const r = layer
            ? radius - 1.75 + pleat
            : radius - 0.75 + stud * (1 - folded * 0.6) + pleat
          const p = narrow(
            add(add(frame.at, frame.left, Math.sin(a) * r), frame.front, Math.cos(a) * r),
            n,
          )
          position.setXYZ(v, p[0], p[1], p[2])
        }
      }
    // eslint-disable-next-line react-hooks/immutability -- three.js buffer
    position.needsUpdate = true
    geometry.computeVertexNormals()
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false} visible={false} renderOrder={3}>
      <meshPhysicalMaterial
        color="#eef0ea"
        transparent
        opacity={0.66}
        roughness={0.24}
        clearcoat={0.8}
        clearcoatRoughness={0.2}
        side={DoubleSide}
      />
    </mesh>
  )
}

export const Y_STENT = '/therapeutic-bronchoscopy/airway/v1/y-stent.glb'

/** Silicone Y stent seated on the main carina. `slip` is how far above its seat it is, mm. */
export function YStent({ store }: { store: PoseStore }) {
  const { nodes } = useGLTF(Y_STENT, '/fluoroview/draco/')
  const group = useRef<Group>(null)
  const source = (Object.values(nodes) as Mesh[]).find((node) => node.isMesh)!.geometry
  const geometry = useMemo(() => {
    // Seated silicone lies on the mucosa: what would stand in the wall is moved inside it.
    const seated = source.clone()
    const position = seated.attributes.position
    const near = lumenAround([0, 10, 0], 70, ['trachea', 'right-main', 'left-main'])
    const made = new BufferAttribute(new Float32Array(position.count * 3), 3)
    const e = 0.4
    for (let i = 0; i < position.count; i += 1) {
      const p: Vec3 = [position.getX(i) * 1000, position.getY(i) * 1000, position.getZ(i) * 1000]
      const d = near(p)
      const goal = d < -3 ? d : -3 + 2.6 * smoothstep(-3, 3.2, d)
      const slope = unit([
        near([p[0] + e, p[1], p[2]]) - near([p[0] - e, p[1], p[2]]),
        near([p[0], p[1] + e, p[2]]) - near([p[0], p[1] - e, p[2]]),
        near([p[0], p[1], p[2] + e]) - near([p[0], p[1], p[2] - e]),
      ])
      const q = add(p, slope, goal - d)
      made.setXYZ(i, q[0] / 1000, q[1] / 1000, q[2] / 1000)
    }
    seated.setAttribute('position', made)
    seated.computeVertexNormals()
    return seated
  }, [source])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    group.current.visible = pose.stent > 0.5
    group.current.position.y = -pose.slip
    // Folded while it is still in the barrel; the limbs spread as they pass the carina.
    group.current.scale.x = 1 - 0.5 * smoothstep(0, 26, -pose.slip)
  })
  return (
    <group ref={group} visible={false}>
      <mesh geometry={geometry} scale={1000} renderOrder={3}>
        <meshPhysicalMaterial
          color="#eef0ea"
          transparent
          opacity={0.7}
          roughness={0.24}
          clearcoat={0.8}
          side={DoubleSide}
        />
      </mesh>
    </group>
  )
}
