import { unlocalizedPathname } from '@/i18n/path'
import { challenges } from './catalog'
import type { Action } from './activity'
import { dayMs } from './pilot'

type Session = { user_id: string; module_id: string; route_path: string; started_at: string | null }
export type Activity = { user_id: string; challenge: string; activity_date: string; action: Action }

export function participation(
  start: number,
  sessions: Session[],
  activity: Activity[],
  excluded: Set<string>,
) {
  const previous = new Set<string>()
  const courses = new Set<string>()
  const end = start + 28 * dayMs
  for (const row of sessions) {
    if (!row.started_at || excluded.has(row.user_id)) continue
    const at = Date.parse(row.started_at)
    const item = challenges.find((c) => c.moduleId === row.module_id)
    if (!item || !(at >= start - 28 * dayMs && at < end)) continue
    const [, moduleId, part] = unlocalizedPathname(row.route_path.split(/[?#]/)[0]).split('/')
    if (moduleId !== item.moduleId || (part !== 'learn' && part !== 'practice')) continue
    ;(at < start ? previous : courses).add(row.user_id)
  }
  const people = {
    open: new Set<string>(),
    explanation: new Set<string>(),
    another: new Set<string>(),
    lesson: new Set<string>(),
  }
  const weekly = new Map<string, Map<number, Set<string>>>()
  for (const { user_id: id, challenge, activity_date, action } of activity) {
    const week = Math.floor((Date.parse(activity_date) - start) / (7 * dayMs))
    if (
      excluded.has(id) ||
      !(week >= 0 && week < 4) ||
      !challenges.some((c) => c.slug === challenge)
    )
      continue
    people[action].add(id)
    if (action !== 'explanation') continue
    const weeks = weekly.get(id) ?? new Map<number, Set<string>>()
    const cases = weeks.get(week) ?? new Set<string>()
    cases.add(challenge)
    weeks.set(week, cases)
    weekly.set(id, weeks)
  }
  let eligible = 0,
    returned = 0
  for (const weeks of weekly.values()) {
    if (![...weeks.keys()].some((w) => w < 3)) continue
    eligible++
    const distinct = new Set([...weeks.values()].flatMap((cases) => [...cases]))
    if (weeks.size > 1 && distinct.size > 1) returned++
  }
  const explained = [...people.explanation]
  return {
    courses: courses.size,
    explained: explained.length,
    overlap: explained.filter((id) => courses.has(id)).length,
    reach: new Set([...courses, ...explained]).size,
    previous: previous.size,
    newReach: explained.filter((id) => !previous.has(id)).length,
    opened: people.open.size,
    another: people.another.size,
    lesson: people.lesson.size,
    eligible,
    returned,
  }
}
