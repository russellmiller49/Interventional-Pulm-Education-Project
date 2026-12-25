import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'

import { PoseStore as Store } from '@/features/procedure-course/stage/pose'

import type { Pose } from './pose'

export type PoseStore = Store<Pose>
export const createStore = (pose: Pose): PoseStore => new Store(pose)

/**
 * Applies each new pose once, and the current one again whenever the component renders, because a
 * lesson can change the lesion or the tool while the pose stays the same.
 */
export function usePoseFrame(store: PoseStore, apply: (pose: Pose) => void) {
  const invalidate = useThree((state) => state.invalidate)
  const last = useRef<Pose | null>(null)
  const latest = useRef(apply)
  useLayoutEffect(() => {
    latest.current = apply
    last.current = null
    invalidate()
  })
  useEffect(() => store.subscribe(() => invalidate()), [store, invalidate])
  useFrame(() => {
    if (last.current === store.current) return
    last.current = store.current
    latest.current(store.current)
  }, -1)
}
