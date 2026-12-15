import type { FocusId } from '../catalog/types'

/*
 * A study plan: what to work through, in what order, and how much on which days. It schedules
 * time; it gates nothing. The schedule is recomputed from what is left each time it is shown, so
 * a missed day moves the finish date and never puts the learner "behind" on anything.
 */

export const STUDY_PLAN_VERSION = 1 as const

export const MIN_MINUTES_PER_DAY = 10
export const MAX_MINUTES_PER_DAY = 240

export interface StudyPlan {
  readonly version: typeof STUDY_PLAN_VERSION
  readonly focus: readonly FocusId[]
  /** Catalog module ids, in the order to work through them. */
  readonly moduleIds: readonly string[]
  readonly minutesPerDay: number
  /** Days of the week to study on: 0 is Sunday, 6 is Saturday. */
  readonly studyDays: readonly number[]
  /** Local calendar date, YYYY-MM-DD. */
  readonly startOn: string
  /** A date to finish by, or null for no deadline. */
  readonly targetOn: string | null
  readonly updatedAt: string
}

/** One thing a schedule has to fit in. */
export interface PlanWorkItem {
  readonly moduleId: string
  /** Minutes still to do. */
  readonly minutes: number
  /** A date an assignment is due, if it is assigned. */
  readonly dueOn?: string | null
}

export interface ScheduledBlock {
  readonly moduleId: string
  readonly minutes: number
  /** True on the block that finishes the module. */
  readonly finishes: boolean
}

export interface ScheduledDay {
  /** Local calendar date, YYYY-MM-DD. */
  readonly date: string
  readonly minutes: number
  readonly blocks: readonly ScheduledBlock[]
}

export interface PlanSchedule {
  readonly days: readonly ScheduledDay[]
  readonly totalMinutes: number
  /** The date the last block lands on, or null when nothing is left. */
  readonly finishOn: string | null
  /** The date each module finishes on. */
  readonly moduleFinishOn: Readonly<Record<string, string>>
  /** Assigned modules that would finish after their due date at this pace. */
  readonly lateModuleIds: readonly string[]
  /** True when a target date is set and the plan finishes on or before it. */
  readonly meetsTarget: boolean | null
  /**
   * Minutes per study day that would finish by the target, when a target is set and there are
   * study days before it. Null otherwise.
   */
  readonly minutesPerDayForTarget: number | null
  /** True when the schedule was cut off at the planning horizon before everything fitted. */
  readonly truncated: boolean
}
