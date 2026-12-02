'use client'

import type { Route } from 'next'
import { useCallback, useState } from 'react'

import { useRouter } from '@/i18n/navigation'
import { supabaseBrowser, supabaseCookieBrowser } from '@/lib/supabase/browser'

/** Signs out of both Supabase clients, as the current header does, then returns to sign-in. */
export function useSignOut() {
  const router = useRouter()
  const [signingOut, setSigningOut] = useState(false)

  const signOut = useCallback(async () => {
    setSigningOut(true)
    const tasks: Promise<unknown>[] = []
    try {
      tasks.push(supabaseCookieBrowser().auth.signOut())
    } catch {
      // no Supabase project on this server
    }
    try {
      tasks.push(supabaseBrowser().auth.signOut())
    } catch {
      // the legacy local-storage client may not exist
    }
    await Promise.allSettled(tasks)
    router.replace('/login' as Route)
    router.refresh()
  }, [router])

  return { signOut, signingOut }
}
