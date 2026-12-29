import { cookies } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import type { User } from '@supabase/supabase-js'

import { supabaseServer } from '@/lib/supabase/server'

import {
  SITE_INTERFACE_COOKIE,
  SITE_INTERFACE_STAGE,
  interfaceServesLocale,
  isNewInterfaceActive,
  isPreviewCookieOn,
  type SiteInterfaceStage,
} from './stage'

export interface InterfaceViewer {
  /**
   * The signed-in account, when it was looked up. Null otherwise: nobody signed in, a development
   * server opened with the local unlock, or a request whose answer did not depend on the account.
   */
  user: User | null
  isAdmin: boolean
  /** May switch the preview on: a site admin, or anyone outside production. */
  canPreview: boolean
  /** The new interface is what this request gets. */
  active: boolean
  stage: SiteInterfaceStage
}

/** Outside production the preview is open to whoever runs the server. */
export const previewOpenToAll = process.env.NODE_ENV !== 'production'

async function loadAccount(): Promise<{ user: User | null; isAdmin: boolean }> {
  try {
    const supabase = await supabaseServer()
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser()
    if (error || !user) return { user: null, isAdmin: false }

    const { data: admin } = await supabase
      .from('site_entitlements')
      .select('entitlement')
      .eq('user_id', user.id)
      .eq('entitlement', 'site_admin')
      .eq('status', 'active')
      .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`)
      .maybeSingle()

    return { user, isAdmin: Boolean(admin) }
  } catch {
    // No Supabase configuration (a lane server) or an unreachable project: no account.
    return { user: null, isAdmin: false }
  }
}

/**
 * Who is asking, and which interface they get.
 *
 * The account is looked up only when the answer depends on it: during the preview, for a browser
 * that has the switch on. A visitor on the current site costs no extra query on the pages that
 * call this (the home page, the dashboard). Pass `account: 'always'` where the page is about the
 * viewer's own permission, such as the admin switch.
 */
export async function resolveInterfaceViewer(
  options: { account?: 'when-needed' | 'always'; locale?: string } = {},
): Promise<InterfaceViewer> {
  const cookieStore = await cookies()
  const previewCookie = cookieStore.get(SITE_INTERFACE_COOKIE)?.value
  const needsAccount =
    options.account === 'always' ||
    (SITE_INTERFACE_STAGE === 'preview' && isPreviewCookieOn(previewCookie) && !previewOpenToAll)

  const { user, isAdmin } = needsAccount ? await loadAccount() : { user: null, isAdmin: false }
  const canPreview = previewOpenToAll || isAdmin
  const active = isNewInterfaceActive({ previewCookie, canPreview, locale: options.locale })

  return { user, isAdmin, canPreview, active, stage: SITE_INTERFACE_STAGE }
}

/**
 * Gate for every page that exists only in the new interface. Answers 404 to anyone who is not
 * being shown it, so the pages cannot be reached by address before launch.
 */
export async function requireNewInterface(locale?: string): Promise<InterfaceViewer> {
  // A reader who changes language here goes to the site in that language, not to a missing page.
  if (SITE_INTERFACE_STAGE !== 'off' && !interfaceServesLocale(locale)) redirect(`/${locale}`)
  const viewer = await resolveInterfaceViewer({ locale })
  if (!viewer.active) notFound()
  return viewer
}
