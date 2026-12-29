import { z } from 'zod'

import { boardReviewChapters } from '@/data/board-review'
import { publicEbusTrainingModules } from '@/data/ebus-training'
import { catalogEntries } from '@/features/lms/catalog/modules'
import { learningPaths } from '@/features/lms/catalog/paths'
import { challenges } from '@/features/module-beta/challenges/catalog'
import { course as peripheralAblation } from '@/features/peripheral-ablation/content/course'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { course as therapeuticBronchoscopy } from '@/features/therapeutic-bronchoscopy/course'
import { course as thermalAblation } from '@/features/thermal-ablation/content/course'
import { lessons as thoracoscopyLessons } from '@/features/thoracoscopy/content/lessons'
import { lessons as tracheostomyLessons } from '@/features/tracheostomy/content/lessons'
import { activeLocales } from '@/i18n/locale'
import {
  GUEST_EVENTS,
  SIGNUP_PLACEMENTS,
  type GuestEventDetail,
  type GuestEventName,
} from '@/lib/guest-metrics/events'
import {
  GUEST_CAMPAIGNS,
  GUEST_MEDIUMS,
  GUEST_REFERRERS,
  GUEST_SOURCES,
  type GuestOrigin,
} from '@/lib/guest-metrics/origin'
import { guestPageKind, type GuestPageKind } from '@/lib/guest-metrics/pages'
import {
  MAX_GUEST_ACTIVE_SECONDS,
  MAX_GUEST_EVENTS_PER_REPORT,
  MAX_GUEST_VIEWS,
} from '@/lib/guest-visits'

const idsOf = (items: readonly { readonly id: string }[]) => new Set(items.map(({ id }) => id))
const slugsOf = (items: readonly { readonly slug: string }[]) =>
  new Set(items.map(({ slug }) => slug))

const moduleIds = idsOf(catalogEntries)
const challengeSlugs = slugsOf(challenges)

/** The names that exist below a section whose pages are not listed in `pages.ts`. */
const pageNames: Readonly<Record<string, ReadonlySet<string>>> = {
  catalog: moduleIds,
  paths: idsOf(learningPaths),
  challenges: challengeSlugs,
  'board-prep': slugsOf(boardReviewChapters),
  'ebus-training': slugsOf(publicEbusTrainingModules),
}

const lessonIds: Readonly<Record<string, ReadonlySet<string>>> = {
  'rigid-bronchoscopy:learn': idsOf(rigidCourse.lessons),
  'therapeutic-bronchoscopy:learn': idsOf(therapeuticBronchoscopy.lessons),
  'thermal-ablation:learn': idsOf(thermalAblation.lessons),
  'peripheral-ablation:learn': idsOf(peripheralAblation.lessons),
  'tracheostomy:learn': idsOf(tracheostomyLessons),
  'medical-thoracoscopy:learn': idsOf(thoracoscopyLessons),
}

/** The page's kind when it is a page this site has, otherwise null. */
function knownPage(page: string, lesson: string | null): GuestPageKind | null {
  const kind = guestPageKind(page)
  if (!kind) return null
  const [root, sub] = page.split(':')
  if (sub && pageNames[root] && !pageNames[root].has(sub)) return null
  if (lesson !== null && !lessonIds[page]?.has(lesson)) return null
  return kind
}

/** Modules the general counts leave out, for guests as for signed-in learners. */
const UNCOUNTED_SUBJECTS = new Set(['baxter-crrt'])

const subjects: Readonly<Record<GuestEventName, (subject: string) => boolean>> = {
  card_select: (subject) => moduleIds.has(subject),
  search_select: (subject) => moduleIds.has(subject) || challengeSlugs.has(subject),
  challenge_open: (subject) => challengeSlugs.has(subject),
  challenge_finish: (subject) => challengeSlugs.has(subject),
  challenge_another: (subject) => challengeSlugs.has(subject),
  challenge_followup: (subject) => moduleIds.has(subject) || challengeSlugs.has(subject),
  lesson_finish: (subject) => moduleIds.has(subject),
  signup_select: (subject) => (SIGNUP_PLACEMENTS as readonly string[]).includes(subject),
}

const reportSchema = z
  .object({
    visit: z.string().uuid(),
    view: z.string().uuid(),
    /** 1 for the first page of the tab. */
    position: z.number().int().min(1).max(MAX_GUEST_VIEWS),
    page: z.string().max(120),
    lesson: z.string().max(100).nullable(),
    landing: z.string().max(120),
    locale: z.enum(activeLocales),
    interface: z.enum(['current', 'next']),
    seconds: z.number().int().min(0).max(MAX_GUEST_ACTIVE_SECONDS),
    interacted: z.boolean(),
    origin: z.object({
      source: z.enum(GUEST_SOURCES).nullable(),
      medium: z.enum(GUEST_MEDIUMS).nullable(),
      campaign: z.enum(GUEST_CAMPAIGNS).nullable(),
      referrer: z.enum(GUEST_REFERRERS),
    }),
    events: z
      .array(z.object({ event: z.enum(GUEST_EVENTS), subject: z.string().max(100) }))
      .max(MAX_GUEST_EVENTS_PER_REPORT),
  })
  .strict()

export interface GuestReport {
  readonly visit: string
  readonly view: string
  readonly position: number
  readonly page: string
  readonly lesson: string | null
  readonly kind: GuestPageKind['kind']
  readonly group: GuestPageKind['group']
  readonly landing: string
  readonly locale: string
  readonly interface: 'current' | 'next'
  readonly seconds: number
  readonly interacted: boolean
  readonly origin: GuestOrigin
  readonly events: readonly GuestEventDetail[]
}

/** The report to store, or null when it is malformed or names something this site does not have. */
export function resolveGuestReport(value: unknown): GuestReport | null {
  const parsed = reportSchema.safeParse(value)
  if (!parsed.success) return null
  const report = parsed.data
  const kind = knownPage(report.page, report.lesson)
  if (!kind || !knownPage(report.landing, null)) return null
  return {
    ...report,
    kind: kind.kind,
    group: kind.group,
    // One event this site does not know is left out. The visit still counts.
    events: report.events.filter(
      ({ event, subject }) => subjects[event](subject) && !UNCOUNTED_SUBJECTS.has(subject),
    ),
  }
}
