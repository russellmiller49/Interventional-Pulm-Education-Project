import { catalogTracks } from '../catalog/tracks'
import { learningPaths } from '../catalog/paths'
import type { CatalogModule, FocusId, ModuleLevel } from '../catalog/types'
import { addDays, daysBetween, isIsoDate, weekdayOf } from './dates'
import {
  MAX_MINUTES_PER_DAY,
  MIN_MINUTES_PER_DAY,
  STUDY_PLAN_VERSION,
  type PlanSchedule,
  type PlanWorkItem,
  type ScheduledBlock,
  type ScheduledDay,
  type StudyPlan,
} from './types'

/** A plan never schedules further out than this; a longer one is told so. */
export const PLAN_HORIZON_DAYS = 366

const levelRank: Readonly<Record<ModuleLevel, number>> = { foundation: 0, core: 1, advanced: 2 }

export function clampMinutesPerDay(value: number): number {
  if (!Number.isFinite(value)) return 30
  return Math.min(MAX_MINUTES_PER_DAY, Math.max(MIN_MINUTES_PER_DAY, Math.round(value / 5) * 5))
}

export function defaultPlan(today: string, focus: readonly FocusId[] = []): StudyPlan {
  return {
    version: STUDY_PLAN_VERSION,
    focus,
    moduleIds: [],
    minutesPerDay: 30,
    studyDays: [1, 2, 3, 4, 5],
    startOn: today,
    targetOn: null,
    updatedAt: new Date(0).toISOString(),
  }
}

/**
 * Modules for the chosen focus areas, in a teachable order: each matching learning path in its
 * own order first, then any other module that serves the focus, foundations before advanced.
 */
export function suggestModuleIds(
  focus: readonly FocusId[],
  modules: readonly CatalogModule[],
): string[] {
  if (focus.length === 0) return []
  const wanted = new Set(focus)
  const known = new Set(modules.map((entry) => entry.id))
  const ordered: string[] = []
  const add = (id: string) => {
    if (known.has(id) && !ordered.includes(id)) ordered.push(id)
  }

  const paths = learningPaths
    .map((path) => ({ path, hits: path.focus.filter((id) => wanted.has(id)).length }))
    .filter((entry) => entry.hits > 0)
    .sort((a, b) => b.hits - a.hits)
  for (const { path } of paths) for (const step of path.steps) add(step.moduleId)

  const trackOrder = catalogTracks.map((track) => track.id)
  const rest = modules
    .filter((entry) => entry.focus.some((id) => wanted.has(id)))
    .sort(
      (a, b) =>
        levelRank[a.level] - levelRank[b.level] ||
        trackOrder.indexOf(a.track) - trackOrder.indexOf(b.track),
    )
  for (const entry of rest) add(entry.id)
  return ordered
}

/** Minutes of a module still to do, from its plan allowance and how much of it is done. */
export function remainingMinutes(
  planMinutes: number,
  progress: { percent: number; status: string } | undefined,
): number {
  if (!progress) return planMinutes
  if (progress.status === 'complete') return 0
  const left = Math.round((planMinutes * (100 - progress.percent)) / 100 / 5) * 5
  return Math.max(5, left)
}

/**
 * The work in the order it will be scheduled: assigned modules first, soonest due date first,
 * then the learner's own queue. A module both assigned and chosen appears once, as assigned.
 */
export function orderWork(
  queue: readonly PlanWorkItem[],
  assigned: readonly PlanWorkItem[],
): PlanWorkItem[] {
  const seen = new Set<string>()
  const result: PlanWorkItem[] = []
  const due = [...assigned].sort((a, b) => {
    if (a.dueOn && b.dueOn) return a.dueOn.localeCompare(b.dueOn)
    return a.dueOn ? -1 : b.dueOn ? 1 : 0
  })
  for (const item of [...due, ...queue]) {
    if (seen.has(item.moduleId) || item.minutes <= 0) continue
    seen.add(item.moduleId)
    result.push(item)
  }
  return result
}

/**
 * Lay the work out over the study days from `from` onward. Each study day holds up to
 * `minutesPerDay`; a module longer than a day runs across consecutive study days, and a day's
 * spare minutes start the next module.
 */
export function buildSchedule(input: {
  plan: Pick<StudyPlan, 'minutesPerDay' | 'studyDays' | 'targetOn'>
  work: readonly PlanWorkItem[]
  /** The first day to schedule on: today, or the plan's start date if that is later. */
  from: string
}): PlanSchedule {
  const { plan, from } = input
  const work = input.work.filter((item) => item.minutes > 0)
  const totalMinutes = work.reduce((sum, item) => sum + item.minutes, 0)
  const studyDays = new Set(plan.studyDays.filter((day) => day >= 0 && day <= 6))
  const perDay = clampMinutesPerDay(plan.minutesPerDay)

  const days: ScheduledDay[] = []
  const moduleFinishOn: Record<string, string> = {}
  let truncated = false

  if (work.length > 0 && studyDays.size > 0) {
    let index = 0
    let left = work[0].minutes
    for (let offset = 0; index < work.length; offset += 1) {
      if (offset >= PLAN_HORIZON_DAYS) {
        truncated = true
        break
      }
      const date = addDays(from, offset)
      if (!studyDays.has(weekdayOf(date))) continue

      const blocks: ScheduledBlock[] = []
      let room = perDay
      while (room > 0 && index < work.length) {
        const minutes = Math.min(room, left)
        left -= minutes
        room -= minutes
        const finishes = left === 0
        blocks.push({ moduleId: work[index].moduleId, minutes, finishes })
        if (finishes) {
          moduleFinishOn[work[index].moduleId] = date
          index += 1
          left = work[index]?.minutes ?? 0
        }
      }
      days.push({ date, minutes: perDay - room, blocks })
    }
  } else if (work.length > 0) {
    truncated = true
  }

  const finishOn = truncated ? null : (days.at(-1)?.date ?? null)
  const lateModuleIds = work
    .filter((item) => {
      if (!item.dueOn) return false
      const finish = moduleFinishOn[item.moduleId]
      return !finish || finish > item.dueOn
    })
    .map((item) => item.moduleId)

  const target = isIsoDate(plan.targetOn) ? plan.targetOn : null
  let meetsTarget: boolean | null = null
  let minutesPerDayForTarget: number | null = null
  if (target && work.length > 0) {
    meetsTarget = finishOn !== null && finishOn <= target
    let studyDayCount = 0
    for (let offset = 0; offset <= daysBetween(from, target); offset += 1) {
      if (studyDays.has(weekdayOf(addDays(from, offset)))) studyDayCount += 1
    }
    minutesPerDayForTarget =
      studyDayCount > 0 ? Math.ceil(totalMinutes / studyDayCount / 5) * 5 : null
  } else if (target) {
    meetsTarget = true
  }

  return {
    days,
    totalMinutes,
    finishOn,
    moduleFinishOn,
    lateModuleIds,
    meetsTarget,
    minutesPerDayForTarget,
    truncated,
  }
}

/** The scheduled day for `today`, or the next one after it. */
export function nextStudyDay(schedule: PlanSchedule, today: string): ScheduledDay | null {
  return schedule.days.find((day) => day.date >= today) ?? null
}

/** Schedule days grouped into calendar weeks starting on Monday. */
export function groupByWeek(
  days: readonly ScheduledDay[],
): { weekOf: string; days: ScheduledDay[]; minutes: number }[] {
  const weeks = new Map<string, ScheduledDay[]>()
  for (const day of days) {
    const sinceMonday = (weekdayOf(day.date) + 6) % 7
    const weekOf = addDays(day.date, -sinceMonday)
    weeks.set(weekOf, [...(weeks.get(weekOf) ?? []), day])
  }
  return [...weeks.entries()].map(([weekOf, list]) => ({
    weekOf,
    days: list,
    minutes: list.reduce((sum, day) => sum + day.minutes, 0),
  }))
}
