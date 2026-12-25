import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, type Mesh } from 'three'

import { noise3 } from '../tissue/noise'
import type { Site } from './site'
import { add, clamp, pathTo, smoothstep } from './space'
import { type PoseStore, usePoseFrame } from './store'

const ROWS = 60
const ACROSS = 14

/** Blood lying on the back wall. `pool` is its depth as a share of the lumen. */
export function BloodPool({
  store,
  site,
  from,
  to,
  still,
}: {
  store: PoseStore
  site: Site
  /** Stretch of airway it can cover, mm from the source. */
  from: number
  to: number
  still?: boolean
}) {
  const mesh = useRef<Mesh>(null)
  const clock = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(ROWS * (ACROSS + 1) * 3), 3))
    const index: number[] = []
    for (let i = 0; i < ROWS - 1; i += 1)
      for (let j = 0; j < ACROSS; j += 1) {
        const a = i * (ACROSS + 1) + j
        index.push(a, a + ACROSS + 1, a + 1, a + 1, a + ACROSS + 1, a + ACROSS + 2)
      }
    g.setIndex(index)
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, () => {})
  useFrame((_, dt) => {
    if (!mesh.current) return
    const { pool, dam } = store.current
    mesh.current.visible = pool > 0.01
    if (!mesh.current.visible) return
    if (!still) clock.current += Math.min(dt, 0.05)
    const path = pathTo(site.path)
    const position = geometry.attributes.position as BufferAttribute
    for (let i = 0; i < ROWS; i += 1) {
      const s = from + ((to - from) * i) / (ROWS - 1)
      const f = path.at(site.at + s)
      const r = f.radius
      // Above a balloon there is no blood.
      const here = pool * smoothstep(dam - 1, dam + 3, s) * smoothstep(from, from + 14, s)
      const level = r * (-0.62 + 1.5 * clamp(here))
      const half =
        here < 0.004
          ? 0
          : (Math.sqrt(Math.max(r * r - level * level, 0)) + 0.25) *
            smoothstep(0, 0.09, here + 0.03 * noise3(s / 6, 2, 8))
      for (let j = 0; j <= ACROSS; j += 1) {
        const u = (2 * j) / ACROSS - 1
        const ripple =
          0.35 *
          noise3(s / 5 - clock.current * 1.6, u * 1.6, 4) *
          (1 - Math.abs(u)) *
          clamp(here * 5)
        const p = add(add(f.at, f.left, u * half), f.front, level + ripple)
        position.setXYZ(i * (ACROSS + 1) + j, ...p)
      }
    }
    // eslint-disable-next-line react-hooks/immutability -- three.js buffer
    position.needsUpdate = true
    geometry.computeVertexNormals()
    if (!still) invalidate()
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false} renderOrder={1}>
      <meshPhysicalMaterial
        color="#6d060a"
        roughness={0.3}
        clearcoat={0.6}
        clearcoatRoughness={0.25}
        side={DoubleSide}
        emissive="#240102"
      />
    </mesh>
  )
}
