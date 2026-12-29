import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, type LineSegments } from 'three'

import type { TissueEdit, Tumor } from '../tissue/tumor'
import { crossSection } from './openLumen'
import type { Pose } from './pose'
import type { Site } from './site'
import { add, clamp, mix, type Vec3 } from './space'
import { type PoseStore, usePoseFrame } from './store'

const LINES = 70
const STATIONS = 48
const PER_LINE = 5

const slow = new Color('#d6f3ff')
const fast = new Color('#ff7a2f')

/** Air as streaks that speed up where the lumen is tight. */
export function AirStream({
  store,
  site,
  half,
  tumor,
  edit,
  still,
  reach = 62,
}: {
  store: PoseStore
  site: Site
  half: number
  tumor: Tumor | null
  edit: (pose: Pose) => TissueEdit
  still: boolean
  /** Length of airway shown either side of the lesion, mm. */
  reach?: number
}) {
  const invalidate = useThree((state) => state.invalidate)
  const lines = useRef<LineSegments>(null)
  const phase = useRef(0)
  const flow = useRef({ path: new Float32Array(0), speed: new Float32Array(0), time: [0] })
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    const n = LINES * PER_LINE * 2
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(n * 4), 4))
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])

  usePoseFrame(store, (pose) => {
    const path = new Float32Array(LINES * STATIONS * 3)
    const speed = new Float32Array(STATIONS)
    const time = [0]
    const state = edit(pose)
    for (let k = 0; k < STATIONS; k += 1) {
      const s = mix(-reach, reach * 0.62, k / (STATIONS - 1))
      const { share, middle, radius, frame } = crossSection(
        { site, half, squeeze: pose.squeeze, ring: pose.ring, tumor, edit: state },
        s,
      )
      speed[k] = 1 / Math.max(share, 0.06)
      if (k > 0) time.push(time[k - 1] + 2 / (speed[k] + speed[k - 1]))
      for (let i = 0; i < LINES; i += 1) {
        const r = Math.sqrt((i + 0.5) / LINES) * 0.78 * radius
        const a = i * 2.39996
        let p: Vec3 = add(add(middle, frame.left, Math.cos(a) * r), frame.front, Math.sin(a) * r)
        // Around a tumor, not through it.
        if (tumor && state.grow > 0.03)
          for (let j = 0; j < 14; j += 1) {
            if (tumor.natural(p) + (1 - state.grow) * 9 > 0.5) break
            p = add(p, tumor.side, -0.7)
          }
        path.set(p, (i * STATIONS + k) * 3)
      }
    }
    flow.current = { path, speed, time }
  })

  useFrame((_, dt) => {
    const { path, speed, time } = flow.current
    if (!path.length) return
    phase.current += still ? 0 : Math.min(dt, 0.05) * 8
    const total = time[time.length - 1]
    const position = geometry.attributes.position as BufferAttribute
    const colour = geometry.attributes.color as BufferAttribute
    const c = new Color()
    const place = (line: number, t: number, v: number, dim: number) => {
      let k = 0
      while (k < STATIONS - 2 && time[k + 1] < t) k += 1
      const u = clamp((t - time[k]) / (time[k + 1] - time[k] || 1))
      const o = (line * STATIONS + k) * 3
      position.setXYZ(
        v,
        mix(path[o], path[o + 3], u),
        mix(path[o + 1], path[o + 4], u),
        mix(path[o + 2], path[o + 5], u),
      )
      const fade = dim * Math.min(1, (6 * Math.min(t, total - t)) / total)
      c.copy(slow).lerp(fast, clamp((mix(speed[k], speed[k + 1], u) - 1.4) / 5))
      colour.setXYZW(v, c.r, c.g, c.b, fade)
    }
    let v = 0
    for (let i = 0; i < LINES; i += 1)
      for (let j = 0; j < PER_LINE; j += 1) {
        const t = (phase.current + ((i * 0.618) % 1) * total + (j / PER_LINE) * total) % total
        place(i, t, v, 0.95)
        place(i, Math.max(0, t - 1.1), v + 1, 0)
        v += 2
      }
    /* eslint-disable react-hooks/immutability -- three.js buffers */
    position.needsUpdate = true
    colour.needsUpdate = true
    /* eslint-enable react-hooks/immutability */
    if (!still) invalidate()
  })
  return (
    <lineSegments ref={lines} geometry={geometry} frustumCulled={false} renderOrder={8}>
      <lineBasicMaterial vertexColors transparent depthWrite={false} depthTest={false} />
    </lineSegments>
  )
}
