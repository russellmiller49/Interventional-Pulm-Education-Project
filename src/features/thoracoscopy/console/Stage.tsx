'use client'

import type { ReactNode } from 'react'

import type { Session } from '../engine/session'
import { ConsoleLoading } from './Console'

/** Hands the session to the lesson once the anatomy is there. */
export function WithSession({
  state,
  children,
}: {
  state: { session: Session | null; failed: boolean }
  children: (session: Session) => ReactNode
}) {
  return state.session ? children(state.session) : <ConsoleLoading failed={state.failed} />
}
