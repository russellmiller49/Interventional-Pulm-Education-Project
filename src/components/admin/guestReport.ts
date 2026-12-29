import { z } from 'zod'

import { catalogEntryById } from '@/features/lms/catalog/modules'
import { challengeBySlug } from '@/features/module-beta/challenges/catalog'

/* What `guest_activity_report` returns, and the words the admin page puts to it. */

const row = z.object({ name: z.string(), visits: z.number(), learning: z.number() })
const period = z.object({
  visits: z.number(),
  learning: z.number(),
  median_seconds: z.number(),
})

const guestReportSchema = z.object({
  from: z.string(),
  to: z.string(),
  periods: z
    .object({ current: period.optional(), previous: period.optional() })
    .nullable()
    .transform((value) => value ?? {}),
  daily: z.array(z.object({ day: z.string(), visits: z.number(), learning: z.number() })),
  channels: z.array(row),
  campaigns: z.array(row),
  landings: z.array(row),
  modules: z.array(
    z.object({
      name: z.string(),
      group: z.enum(['public', 'preview']),
      visits: z.number(),
      used: z.number(),
      median_seconds: z.number(),
      finished: z.number(),
    }),
  ),
  home: z.object({
    landed: z.number(),
    chose: z.number(),
    opened: z.number(),
    learning: z.number(),
  }),
  actions: z.record(z.string(), z.number()),
  subjects: z.array(z.object({ event: z.string(), name: z.string(), visits: z.number() })),
  collection: z.object({
    stored: z.number(),
    malformed: z.number(),
    over_limit: z.number(),
    last_stored_at: z.string().nullable(),
    first_day: z.string().nullable(),
  }),
})

export type GuestActivity = z.output<typeof guestReportSchema>

export function parseGuestActivity(value: unknown): GuestActivity | null {
  const parsed = guestReportSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

const names: Readonly<Record<string, string>> = {
  home: 'Home',
  catalog: 'Modules (list)',
  challenges: 'Quick challenges (list)',
  paths: 'Learning paths (list)',
  plan: 'Study plan',
  progress: 'Progress',
  programs: 'For programs',
  search: 'Search',
  resources: 'Resources',
  unknown: 'Not known',
  linkedin: 'LinkedIn',
  newsletter: 'Newsletter',
  email: 'Email link',
  mail: 'Webmail',
  qr: 'QR code',
  search_engine: 'Search engine',
  social: 'Other social media',
  assistant: 'AI assistant',
  'other-site': 'Another website',
  other: 'Other tagged link',
}

/** `anatomy:airway` and the like become the title a reader of the site would know. */
export function guestName(name: string): string {
  if (names[name]) return names[name]
  const [root, sub] = name.split(':')
  if (root === 'challenges' && sub) return challengeBySlug(sub)?.title ?? sub
  const title = (id: string | undefined) => (id ? catalogEntryById(id)?.title : undefined)
  if ((root === 'catalog' || root === 'paths') && sub) {
    return `${title(sub) ?? sentence(sub)} (overview)`
  }
  if (sub) return `${title(root) ?? sentence(root)}: ${sentence(sub)}`
  return title(root) ?? challengeBySlug(root)?.title ?? sentence(root)
}

/** Where visits came from: the same words, except that `search` here is a search engine. */
export const channelName = (name: string) =>
  name === 'search' ? names.search_engine : guestName(name)

function sentence(name: string) {
  const words = name.replaceAll('-', ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** `38%`, or null when there are too few visits for a share to mean anything. */
export function share(part: number, whole: number): string | null {
  return whole < 20 ? null : `${Math.round((part / whole) * 100)}%`
}

export function duration(seconds: number) {
  return seconds < 60
    ? `${Math.round(seconds)} s`
    : `${(seconds / 60).toFixed(seconds < 600 ? 1 : 0)} min`
}

export function change(current: number, previous: number | undefined) {
  if (previous === undefined) return null
  const by = current - previous
  return by === 0 ? 'Same as before' : `${Math.abs(by)} ${by > 0 ? 'more' : 'fewer'} than before`
}
