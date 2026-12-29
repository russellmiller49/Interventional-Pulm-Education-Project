import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, type Mesh } from 'three'

import type { Pose } from '@/features/therapeutic-bronchoscopy/airway/pose'
import { toolRoute } from '@/features/therapeutic-bronchoscopy/airway/route'
import { type Site, sideOf } from '@/features/therapeutic-bronchoscopy/airway/site'
import {
  add,
  cross,
  pathTo,
  unit,
  type Vec3,
} from '@/features/therapeutic-bronchoscopy/airway/space'
import { type PoseStore, usePoseFrame } from '@/features/therapeutic-bronchoscopy/airway/store'

const ROWS = 72
const SIDES = 10
const WIRE = 0.3

/** Half length and half width of the open loop, mm. */
export const LOOP = { long: 11.5, wide: 7.2 }

/** Points along the wire. It lies in the plane across the stalk. `jaws` is how far it is open. */
export function loopCurve(site: Site, pose: Pose): Vec3[] {
  const { at, along } = toolRoute(site, pose)(0)
  const frame = pathTo(site.path).at(site.at)
  const toward = sideOf(frame, site.side + pose.aim)
  const across = unit(cross(toward, along))
  const open = Math.max(0.02, pose.jaws)
  const long = LOOP.long * (0.16 + 0.84 * open)
  const wide = LOOP.wide * open
  return Array.from({ length: ROWS }, (_, i) => {
    const a = -Math.PI + (2 * Math.PI * i) / (ROWS - 1)
    // Both ends meet in the sheath, so the loop is a teardrop.
    const drop = Math.sin(a / 2) ** 2
    const s = long * (1 + Math.cos(a))
    return add(add(at, along, s), across, wide * Math.sin(a) * (0.35 + 0.65 * (1 - drop) + 0.2))
  })
}

/** The wire loop of a snare, beyond its sheath. */
export function SnareLoop({ store, site }: { store: PoseStore; site: Site }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(ROWS * SIDES * 3), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(ROWS * SIDES * 3), 3))
    const index: number[] = []
    for (let i = 0; i < ROWS - 1; i += 1)
      for (let j = 0; j < SIDES; j += 1) {
        const [a, b] = [i * SIDES + j, i * SIDES + ((j + 1) % SIDES)]
        index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES)
      }
    g.setIndex(index)
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    mesh.current.visible = pose.tool > -200 && pose.jaws > 0.015
    if (!mesh.current.visible) return
    const curve = loopCurve(site, pose)
    const plane = sideOf(pathTo(site.path).at(site.at), site.side + pose.aim)
    const { attributes } = mesh.current.geometry
    const position = attributes.position as BufferAttribute
    const normal = attributes.normal as BufferAttribute
    curve.forEach((p, i) => {
      const ahead = curve[Math.min(ROWS - 1, i + 1)]
      const behind = curve[Math.max(0, i - 1)]
      const side = unit(cross(unit(add(ahead, behind, -1)), plane))
      for (let j = 0; j < SIDES; j += 1) {
        const a = (j / SIDES) * 2 * Math.PI
        const n = add(side.map((v) => v * Math.cos(a)) as Vec3, plane, Math.sin(a))
        normal.setXYZ(i * SIDES + j, ...n)
        position.setXYZ(i * SIDES + j, ...add(p, n, WIRE))
      }
    })
    position.needsUpdate = true
    normal.needsUpdate = true
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial
        color="#f4f1e6"
        emissive="#8a8f94"
        emissiveIntensity={0.35}
        metalness={0.35}
        roughness={0.3}
        clearcoat={0.6}
      />
    </mesh>
  )
}
