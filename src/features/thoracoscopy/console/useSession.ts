import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'

import { useReducedMotion } from '@/features/tracheostomy/scene/useReducedMotion'

import { type Anatomy, loadAnatomy } from '../engine/anatomy'
import { type ChestState, Session, type Snapshot } from '../engine/session'
import type { ScopeKind, ScopePose } from '../engine/scope'

export function useAnatomy() {
  const [state, setState] = useState<{ anatomy: Anatomy | null; failed: boolean }>({
    anatomy: null,
    failed: false,
  })
  useEffect(() => {
    let live = true
    loadAnatomy().then(
      (anatomy) => live && setState({ anatomy, failed: false }),
      () => live && setState({ anatomy: null, failed: true }),
    )
    return () => {
      live = false
    }
  }, [])
  return state
}

export interface SessionOptions {
  kind?: ScopeKind
  port?: { space: number; line: 'anterior axillary' | 'mid-axillary' | 'posterior axillary' }
  pose?: Partial<ScopePose>
  /** Starts with fluid to the wall round a lung of this size, and the trocar just in. */
  sealed?: number
}

/** One chest for as long as `key` stays the same. */
export function useSession(key: string, chest: ChestState, options: SessionOptions = {}) {
  const { anatomy, failed } = useAnatomy()
  const still = useReducedMotion()
  const session = useMemo(() => {
    if (!anatomy) return null
    const { port, sealed, ...rest } = options
    const made = new Session(anatomy, chest, {
      ...rest,
      ...(port && { port: anatomy.port(port.space, port.line) }),
    })
    if (sealed !== undefined) {
      made.seal(sealed)
      made.enter()
    }
    return made
    // The key stands for the chest and its options.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anatomy, key])
  useEffect(() => {
    if (session) session.still = still
  }, [session, still])
  return { session, failed }
}

export function useSnapshot(session: Session): Snapshot {
  return useSyncExternalStore(session.subscribe, session.snapshot, session.snapshot)
}
