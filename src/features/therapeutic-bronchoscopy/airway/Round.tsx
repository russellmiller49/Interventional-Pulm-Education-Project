import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import type { Material, Mesh } from 'three'

import type { Pose } from './pose'
import type { Route } from './route'
import { type PoseStore, usePoseFrame } from './store'
import { type Profile, refine, sweepGeometry, writeSweep } from './sweep'

/** A round body that follows a route: shafts, sheaths, balloons, probes. */
export function Round({
  store,
  profile,
  route,
  opacity = () => 1,
  step = 3,
  sides = 28,
  children,
}: {
  store: PoseStore
  profile: Profile | ((pose: Pose) => Profile)
  route: (pose: Pose) => Route
  opacity?: (pose: Pose) => number
  /** Longest gap between rows, mm. */
  step?: number
  sides?: number
  children: ReactNode
}) {
  const mesh = useRef<Mesh>(null)
  const fixed = useMemo(
    () => (typeof profile === 'function' ? null : refine(profile, step)),
    [profile, step],
  )
  const rows = fixed ?? refine((profile as (p: Pose) => Profile)(store.current), step)
  const geometry = useMemo(() => sweepGeometry(rows.length, sides), [rows.length, sides])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    const alpha = opacity(pose)
    mesh.current.visible = alpha > 0.02
    if (!mesh.current.visible) return
    writeSweep(
      geometry,
      fixed ?? refine((profile as (p: Pose) => Profile)(pose), step),
      route(pose),
      sides,
    )
    const material = mesh.current.material as Material
    const base = (material.userData.opacity ??= material.opacity) as number
    material.opacity = base * alpha
    material.transparent = material.opacity < 0.995
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      {children}
    </mesh>
  )
}
