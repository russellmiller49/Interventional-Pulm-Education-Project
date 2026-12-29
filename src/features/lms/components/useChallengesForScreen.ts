'use client'

import { useMemo, useSyncExternalStore } from 'react'

import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { screenMinimumPx } from '@/features/module-beta/challenges/kit/screen'

const phoneQuery = `(max-width: ${screenMinimumPx.tablet - 1}px)`

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(phoneQuery)
  query?.addEventListener('change', onChange)
  return () => query?.removeEventListener('change', onChange)
}

const onPhone = () => window.matchMedia?.(phoneQuery).matches ?? false

/** The same challenges, with the ones this screen can run first when it is a phone's. */
export function useChallengesForScreen(challenges: readonly Challenge[]): readonly Challenge[] {
  const phone = useSyncExternalStore(subscribe, onPhone, () => false)
  return useMemo(
    () =>
      phone
        ? [
            ...challenges.filter((item) => item.screen === 'phone'),
            ...challenges.filter((item) => item.screen !== 'phone'),
          ]
        : challenges,
    [challenges, phone],
  )
}
