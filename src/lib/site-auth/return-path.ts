import { challengeReturn } from '@/features/module-beta/challenges/catalog'
import { stripLocalePrefix } from '@/i18n/path'

/** Pages a guest is invited to sign up from, by shape: a known section and at most one plain id. */
const RETURN_PATTERN =
  /^\/(?:plan|progress|programs|paths|catalog|challenges)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?$/

/**
 * The page to come back to after registering, confirming an email address or signing in, or an empty
 * string. Only an address of a known shape is carried through those steps, never query data.
 */
export function carriedReturnPath(path: string) {
  if (!path.startsWith('/') || path.startsWith('//')) return ''
  const clean = path.split(/[?#]/)[0]
  return RETURN_PATTERN.test(stripLocalePrefix(clean).pathname) ? clean : challengeReturn(clean)
}
