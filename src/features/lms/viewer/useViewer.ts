'use client'

import { useSyncExternalStore } from 'react'

import { browserHasSession } from '@/lib/site-auth/session-cookie'
import { hasSupabaseBrowserConfig, supabaseCookieBrowser } from '@/lib/supabase/browser'

/*
 * The signed-in account, for the new shell and the learner pages: one fetch shared by every
 * component that asks.
 *
 * `guest` is a visitor without an account on a site that has accounts: every module is open to
 * them, and a study plan and saved progress come with a free account. `local` means the server has
 * no account system at all (a development server with no Supabase project), and everything personal
 * then lives on this device.
 */

export interface ViewerProfile {
  readonly professionalRole: string | null
  readonly trainingLevel: string | null
  readonly institution: string | null
  readonly interests: readonly string[]
  readonly learningGoals: readonly string[]
}

export interface ViewerAccount {
  readonly id: string
  readonly email: string | null
  readonly firstName: string | null
  readonly displayName: string
  readonly initials: string
  readonly isAdmin: boolean
  readonly profile: ViewerProfile
}

export type ViewerState =
  | { readonly status: 'loading'; readonly account: null }
  | { readonly status: 'signed-in'; readonly account: ViewerAccount }
  | { readonly status: 'guest'; readonly account: null }
  | { readonly status: 'local'; readonly account: null }

const LOADING: ViewerState = { status: 'loading', account: null }
const GUEST: ViewerState = { status: 'guest', account: null }
const LOCAL: ViewerState = { status: 'local', account: null }

let state: ViewerState = LOADING
let started = false
const listeners = new Set<() => void>()

function publish(next: ViewerState) {
  state = next
  for (const listener of listeners) listener()
}

function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  const letters = parts.length > 1 ? [parts[0], parts[parts.length - 1]] : parts
  return (
    letters
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('')
      .slice(0, 2) || '?'
  )
}

function stringList(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

async function load() {
  if (!hasSupabaseBrowserConfig()) return publish(LOCAL)

  try {
    const supabase = supabaseCookieBrowser()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) return publish(GUEST)

    const [{ data: profile }, { data: admin }] = await Promise.all([
      supabase
        .from('site_profiles')
        .select(
          'first_name,last_name,professional_role,training_level,institution,interests,learning_goals',
        )
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('site_entitlements')
        .select('entitlement')
        .eq('user_id', user.id)
        .eq('entitlement', 'site_admin')
        .eq('status', 'active')
        .maybeSingle(),
    ])

    const row = (profile ?? {}) as Record<string, unknown>
    const firstName = typeof row.first_name === 'string' ? row.first_name.trim() : ''
    const lastName = typeof row.last_name === 'string' ? row.last_name.trim() : ''
    const displayName =
      [firstName, lastName].filter(Boolean).join(' ') || user.email?.split('@')[0] || 'Learner'

    publish({
      status: 'signed-in',
      account: {
        id: user.id,
        email: user.email ?? null,
        firstName: firstName || null,
        displayName,
        initials: initialsOf(displayName),
        isAdmin: Boolean(admin),
        profile: {
          professionalRole:
            typeof row.professional_role === 'string' ? row.professional_role : null,
          trainingLevel: typeof row.training_level === 'string' ? row.training_level : null,
          institution: typeof row.institution === 'string' ? row.institution : null,
          interests: stringList(row.interests),
          learningGoals: stringList(row.learning_goals),
        },
      },
    })
  } catch {
    publish(GUEST)
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  if (!started) {
    started = true
    void load()
    try {
      if (hasSupabaseBrowserConfig()) {
        supabaseCookieBrowser().auth.onAuthStateChange(() => void load())
      }
    } catch {
      // no project configured: stays local
    }
  }
  return () => {
    listeners.delete(listener)
  }
}

const getSnapshot = () => state
const getServerSnapshot = () => LOADING

export function useViewer(): ViewerState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}

function mayHaveSession() {
  return browserHasSession()
}

const subscribeNever = () => () => undefined

/**
 * Whether to show the page a visitor without an account gets. True on the server and until the
 * account is known, unless this browser carries a session, so a guest sees one page and a signed-in
 * learner is not first told to sign up.
 */
export function useIsGuest(): boolean {
  const { status } = useViewer()
  const sessionLikely = useSyncExternalStore(subscribeNever, mayHaveSession, () => false)
  return status === 'guest' || (status === 'loading' && !sessionLikely)
}

/** For tests. */
export function resetViewerForTests(next: ViewerState = LOADING) {
  state = next
  started = next !== LOADING
  for (const listener of listeners) listener()
}
