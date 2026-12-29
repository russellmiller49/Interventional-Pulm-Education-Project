'use client'

import { createContext, useContext, type ReactNode } from 'react'

import type { ChallengeProps, DebriefRow } from './types'

export type FollowUpProps = {
  readonly challenge: ChallengeProps
  readonly rows: readonly DebriefRow[]
}

/**
 * What a page puts at the end of the debrief in place of the plain "Learn more" link. The
 * development hub provides nothing and keeps the link; the public page provides suggested modules.
 */
export const FollowUpContext = createContext<((props: FollowUpProps) => ReactNode) | null>(null)

export const useFollowUp = () => useContext(FollowUpContext)
