import { catalogEntryById } from '../../catalog/modules'
import { isRecord, readJson } from '../../step-policy/storage'
import type { AdapterReading } from '../types'

/** Written by `BoardReviewProgressToggle`: chapter slug → `{ completed, updatedAt }`. */
const BOARD_REVIEW_PROGRESS_KEY = 'ip-board-review-progress'

function titleFromSlug(slug: string) {
  const words = slug.replace(/-/g, ' ')
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/*
 * The chapter list lives in the content build, which is too large to ship to the browser for a
 * progress count. The chapters the learner has marked complete are listed by slug; the total is
 * the catalog's chapter count, which the catalog test checks against the content.
 */
export function read(): AdapterReading {
  const stored = readJson(BOARD_REVIEW_PROGRESS_KEY)
  const completed: { id: string; updatedAt: string | null }[] = []
  if (isRecord(stored)) {
    for (const [slug, record] of Object.entries(stored)) {
      if (isRecord(record) && record.completed === true) {
        completed.push({
          id: slug,
          updatedAt: typeof record.updatedAt === 'string' ? record.updatedAt : null,
        })
      }
    }
  }
  const ids = completed.map((entry) => entry.id)
  const updatedAt =
    completed
      .map((entry) => entry.updatedAt)
      .filter((value): value is string => value !== null)
      .sort()
      .at(-1) ?? null

  return {
    noun: 'chapters',
    units: ids.map((id) => ({ id, title: titleFromSlug(id), href: `/board-prep/${id}` })),
    total: catalogEntryById('board-prep')?.units?.count,
    openedIds: ids,
    reviewedIds: ids,
    updatedAt,
    resumeHref: null,
  }
}
