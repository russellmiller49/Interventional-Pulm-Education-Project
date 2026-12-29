'use client'

import { useMemo } from 'react'

import type { CatalogModule } from '../catalog/types'
import type { ProgressMap } from '../progress/types'
import { useProgress } from '../progress/useProgress'
import type { MyAssignment } from '../shared'
import { useLmsMe } from '../sync/me'
import { todayIso } from './dates'
import { buildSchedule, orderWork, remainingMinutes } from './engine'
import { useStudyPlan } from './store'
import type { PlanSchedule, PlanWorkItem, StudyPlan } from './types'

/** Pure: the work a schedule has to fit, from the plan's queue and the learner's assignments. */
export function planWork(input: {
  planModuleIds: readonly string[]
  assignments: readonly Pick<MyAssignment, 'moduleId' | 'dueOn'>[]
  modules: ReadonlyMap<string, CatalogModule>
  progress: ProgressMap
}): PlanWorkItem[] {
  const minutesLeft = (moduleId: string) => {
    const entry = input.modules.get(moduleId)
    return entry ? remainingMinutes(entry.planMinutes, input.progress[moduleId]) : 0
  }
  return orderWork(
    input.planModuleIds.map((moduleId) => ({ moduleId, minutes: minutesLeft(moduleId) })),
    input.assignments.map((assignment) => ({
      moduleId: assignment.moduleId,
      minutes: minutesLeft(assignment.moduleId),
      dueOn: assignment.dueOn,
    })),
  )
}

export interface PlanScheduleState {
  readonly plan: StudyPlan | null
  readonly ready: boolean
  readonly today: string
  readonly work: readonly PlanWorkItem[]
  /** Null until there is a plan to schedule against. */
  readonly schedule: PlanSchedule | null
  readonly progress: ProgressMap
  readonly assignments: readonly MyAssignment[]
  readonly save: ReturnType<typeof useStudyPlan>['save']
}

/** The learner's plan laid out from today, with assigned work first. */
export function usePlanSchedule(modules: readonly CatalogModule[]): PlanScheduleState {
  const { plan, ready: planReady, save } = useStudyPlan()
  const { me, status } = useLmsMe()
  const ids = useMemo(() => modules.map((entry) => entry.id), [modules])
  const byId = useMemo(() => new Map(modules.map((entry) => [entry.id, entry])), [modules])
  const { progress, ready: progressReady } = useProgress(ids)
  const today = todayIso()
  const assignments = useMemo(() => me?.assignments ?? [], [me])

  const work = useMemo(
    () => planWork({ planModuleIds: plan?.moduleIds ?? [], assignments, modules: byId, progress }),
    [plan, assignments, byId, progress],
  )
  const schedule = useMemo(
    () =>
      plan
        ? buildSchedule({ plan, work, from: plan.startOn > today ? plan.startOn : today })
        : null,
    [plan, work, today],
  )

  return {
    plan,
    ready: planReady && progressReady && status === 'ready',
    today,
    work,
    schedule,
    progress,
    assignments,
    save,
  }
}
