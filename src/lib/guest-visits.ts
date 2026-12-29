import { stripLocalePrefix } from '@/i18n/path'
import {
  isPublicListedPath,
  isPublicUnlistedPath,
  resolveSiteModuleId,
} from '@/lib/site-auth/access'

/** Where the browser keeps the visit until the tab closes. */
export const GUEST_VISIT_STORAGE_KEY = 'ip-guest-visit'
export const GUEST_VISIT_ENDPOINT = '/api/guest-visits'
export const MAX_GUEST_ACTIVE_SECONDS = 14_400

const PAGE_KEY_PATTERN = /^[a-z0-9]+(?:[-:][a-z0-9]+)*$/

const UNCOUNTED_MODULES = new Set([
  // The research study and its participants are not site traffic.
  'socrates',
  'socrates-demo',
  // Kept out of general usage tracking for signed-in learners too, in `SiteUsageTracker`.
  'baxter-crrt',
  'critical-care',
  'icu-simulation',
])

/**
 * The name a guest's page is counted under: the module id the signed-in reports use, so the two can
 * be compared. Null for a page that is not open to guests. Addresses are never stored as typed,
 * because a shared preference card carries its access token in the path.
 */
export function guestPageKey(pathname: string): string | null {
  const path = stripLocalePrefix(pathname).pathname
  if (path === '/') return 'home'

  const listed = isPublicListedPath(path)
  if (!listed && !isPublicUnlistedPath(path)) return null

  const segments = path.split('/').filter(Boolean)
  const moduleId = resolveSiteModuleId(path)
  if (moduleId && UNCOUNTED_MODULES.has(moduleId)) return null

  let key = moduleId ?? (listed ? segments.join(':') : null)
  // The signed-in reports put every anatomy page under one id. These are separate modules.
  if (key === 'anatomy' && segments[2]) key = `anatomy:${segments[2]}`

  return key && key.length <= 120 && PAGE_KEY_PATTERN.test(key) ? key : null
}
