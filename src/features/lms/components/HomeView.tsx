'use client'

import type { Challenge } from '@/features/module-beta/challenges/catalog'

import type { CatalogModule, LearningPath } from '../catalog/types'
import { useIsGuest } from '../viewer/useViewer'
import { GuestHome } from './GuestHome'
import { LearnerHome } from './LearnerHome'

interface HomeViewProps {
  readonly modules: readonly CatalogModule[]
  readonly paths: readonly LearningPath[]
  readonly challenges: readonly Challenge[]
  /** A notice carried over from a redirect: a closed course, or an area that needs access. */
  readonly notice?: string | null
}

/** The home page: an introduction for a guest, a workspace for someone with an account. */
export function HomeView({ notice, ...props }: HomeViewProps) {
  return useIsGuest() ? <GuestHome {...props} /> : <LearnerHome {...props} notice={notice} />
}
