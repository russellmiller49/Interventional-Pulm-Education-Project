import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { CatmullRomCurve3, Color, type InstancedMesh, Matrix4, Vector3 } from 'three'

import { axisOf, HILUM, tipOf } from './tree'
import type { WorkStore } from './workPose'

export type GasRoute = 'left' | 'right' | 'holes-left' | 'holes-right' | 'throat'

export interface GasState {
  /** 1 while gas goes in, -1 while it comes out, 0 at rest */
  flow: number
  /** share of the particles on each route */
  routes: Partial<Record<GasRoute, number>>
}

const COUNT = 90
const IN = new Color('#a5f3fc')
const OUT = new Color('#fcd34d')
const LEAK = new Color('#fda4af')

/** Paths from inside the barrel to where the gas goes. */
function curves(depth: number, yaw: number): Record<GasRoute, CatmullRomCurve3> {
  const on = (back: number, side = 0): Vector3 => {
    const [x, y] = tipOf(depth, yaw, depth - back)
    const [dx, dy] = axisOf(yaw)
    return new Vector3(x - dy * side, y + dx * side, 9)
  }
  const branch = (side: 1 | -1) => {
    const out = (side > 0 ? 40 : -24) * (Math.PI / 180)
    const at = (r: number) => new Vector3(Math.sin(out) * r, HILUM - 6 - Math.cos(out) * r, 9)
    return [at(24), at(52), at(78)]
  }
  const path = (...points: Vector3[]) => new CatmullRomCurve3(points, false, 'centripetal')
  const beside = (back: number, side: number) => on(back, side)
  return {
    left: path(on(34), on(4), ...branch(1)),
    right: path(on(34), on(4), ...branch(-1)),
    'holes-left': path(on(70), beside(58, 8), beside(40, 8.6), ...branch(1)),
    'holes-right': path(on(70), beside(58, -8), beside(40, -8.6), ...branch(-1)),
    throat: path(on(30), beside(46, 8), beside(84, 8.6), beside(120, 8.6)),
  }
}

/** Gas as small lights that run with the breath. */
export function Gas({ store, gas }: { store: WorkStore; gas: { current: GasState } }) {
  const mesh = useRef<InstancedMesh>(null)
  const clock = useRef(0)
  const scratch = useMemo(
    () => ({ matrix: new Matrix4(), point: new Vector3(), key: '', paths: curves(-34, 0) }),
    [],
  )
  useFrame((_, dt) => {
    const dots = mesh.current
    if (!dots) return
    const { depth, yaw } = store.current
    const key = `${depth.toFixed(1)}:${yaw.toFixed(1)}`
    /* eslint-disable react-hooks/immutability -- scratch objects reused on every frame */
    if (key !== scratch.key) {
      scratch.key = key
      scratch.paths = curves(depth, yaw)
    }
    /* eslint-enable react-hooks/immutability */
    const { flow, routes } = gas.current
    clock.current += Math.min(dt, 0.05) * flow * 0.85
    const list = Object.entries(routes) as [GasRoute, number][]
    const total = list.reduce((sum, [, share]) => sum + share, 0) || 1
    let at = 0
    let used = 0
    let next = ((list[0]?.[1] ?? 0) / total) * COUNT
    for (let i = 0; i < COUNT; i += 1) {
      while (i >= next && at < list.length - 1) {
        at += 1
        used = i
        next += (list[at][1] / total) * COUNT
      }
      const route = list[at]?.[0]
      const amount = route && flow !== 0 ? 1 : 0
      const phase = (i - used) * 0.618
      const t = (((phase + clock.current) % 1) + 1) % 1
      if (route) scratch.paths[route].getPoint(t, scratch.point)
      const size = amount * (0.75 + 0.5 * Math.sin(Math.PI * t))
      const jitter = ((i * 37) % 11) / 11 - 0.5
      scratch.matrix
        .makeScale(size, size, size)
        .setPosition(scratch.point.x + jitter * 3.4, scratch.point.y, scratch.point.z)
      dots.setMatrixAt(i, scratch.matrix)
      dots.setColorAt(i, route === 'throat' ? LEAK : flow < 0 ? OUT : IN)
    }
    dots.instanceMatrix.needsUpdate = true
    if (dots.instanceColor) dots.instanceColor.needsUpdate = true
  })
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COUNT]} frustumCulled={false}>
      <sphereGeometry args={[1.25, 12, 10]} />
      <meshBasicMaterial toneMapped={false} depthTest={false} transparent opacity={0.9} />
    </instancedMesh>
  )
}
