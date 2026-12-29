import { z } from 'zod'

import { defaultLocale } from '@/i18n/locale'
import { stripLocalePrefix } from '@/i18n/path'
import { guestPageKey, MAX_GUEST_ACTIVE_SECONDS } from '@/lib/guest-visits'

const HOST_PATTERN = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/
// No `@`, so a campaign link that carries someone's address does not store it.
const CAMPAIGN_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/

function optionalText(pattern: RegExp, maxLength: number) {
  return z
    .unknown()
    .transform((value) =>
      typeof value === 'string' && value.length <= maxLength && pattern.test(value) ? value : null,
    )
}

const guestVisitSchema = z
  .object({
    visitId: z.string().uuid(),
    path: z.string().startsWith('/').max(300),
    activeSeconds: z.number().int().min(0).max(MAX_GUEST_ACTIVE_SECONDS),
    interacted: z.boolean(),
    referrer: optionalText(HOST_PATTERN, 120),
    source: optionalText(CAMPAIGN_PATTERN, 60),
    campaign: optionalText(CAMPAIGN_PATTERN, 60),
  })
  .strip()

export interface GuestVisit {
  activeSeconds: number
  campaign: string | null
  interacted: boolean
  locale: string
  page: string
  referrer: string | null
  source: string | null
  visitId: string
}

/** The visit to store, or null when the report is malformed or not about a guest page. */
export function resolveGuestVisit(value: unknown): GuestVisit | null {
  const parsed = guestVisitSchema.safeParse(value)
  if (!parsed.success) return null

  const { path, ...visit } = parsed.data
  const page = guestPageKey(path)
  if (!page) return null

  return { ...visit, page, locale: stripLocalePrefix(path).locale ?? defaultLocale }
}
