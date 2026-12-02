import type { ModuleProgressSummary, SharedUnitState } from '../shared'
import type { ModuleUnitOutcomes } from '../step-policy/outcomes'
import type { ModuleActivity } from './activity'
import type { AdapterReading, ModuleProgress, ModuleStatus, UnitProgress, UnitState } from './types'

/** Pure: one module's progress from its own record, the unit outcomes and this browser's activity. */
export function computeModuleProgress(input: {
  moduleId: string
  reading: AdapterReading | null
  outcomes: ModuleUnitOutcomes
  activity: ModuleActivity | undefined
}): ModuleProgress {
  const { moduleId, reading, outcomes, activity } = input
  const markedDone = Boolean(activity?.markedDoneAt)
  const seconds = activity?.seconds ?? 0

  if (!reading) {
    const status: ModuleStatus = markedDone ? 'complete' : activity ? 'in-progress' : 'not-started'
    return {
      moduleId,
      kind: 'visit',
      noun: '',
      units: [],
      total: 0,
      opened: 0,
      done: 0,
      complete: 0,
      percent: markedDone ? 100 : 0,
      status,
      markedDone,
      lastActivityAt: activity?.lastOpenedAt ?? null,
      resumeHref: activity?.lastHref || null,
      seconds,
    }
  }

  const opened = new Set(reading.openedIds)
  const reviewed = new Set(reading.reviewedIds ?? [])
  const units: UnitProgress[] = reading.units.map((unit) => {
    const outcome = outcomes[unit.id]
    const state = outcome?.completedAt
      ? 'complete'
      : outcome || reviewed.has(unit.id)
        ? 'done'
        : opened.has(unit.id)
          ? 'opened'
          : 'new'
    return {
      ...unit,
      state,
      ...(outcome && !outcome.completedAt ? { undoneSteps: outcome.lastUndoneSteps } : {}),
    }
  })

  const total = Math.max(reading.total ?? units.length, units.length)
  const completeCount = units.filter((unit) => unit.state === 'complete').length
  const doneCount = units.filter((unit) => unit.state === 'done').length + completeCount
  const openedCount = units.filter((unit) => unit.state !== 'new').length
  const percent = total > 0 ? Math.round((doneCount / total) * 100) : 0
  const finishedTimes = Object.values(outcomes).map((outcome) => outcome.lastFinishedAt)
  const lastActivityAt =
    [reading.updatedAt, activity?.lastOpenedAt, ...finishedTimes]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null

  const status: ModuleStatus =
    total > 0 && doneCount >= total
      ? 'complete'
      : openedCount > 0 || doneCount > 0 || activity
        ? 'in-progress'
        : 'not-started'

  return {
    moduleId,
    kind: 'tracked',
    noun: reading.noun,
    units,
    total,
    opened: openedCount,
    done: doneCount,
    complete: completeCount,
    percent,
    status,
    markedDone: false,
    lastActivityAt,
    resumeHref: reading.resumeHref ?? (activity?.lastHref || null),
    seconds,
  }
}

/** "3 of 15 sections reviewed", in the words the progress supports. */
export function progressLine(progress: ModuleProgress): string {
  if (progress.kind === 'visit') {
    if (progress.markedDone) return 'Marked done'
    return progress.status === 'in-progress' ? 'Opened' : 'Not started'
  }
  if (progress.status === 'not-started') return `${progress.total} ${progress.noun}`
  if (progress.done > 0) return `${progress.done} of ${progress.total} ${progress.noun} done`
  // The module's front page was opened, and no section yet.
  if (progress.opened === 0) return `Opened · ${progress.total} ${progress.noun}`
  return `${progress.opened} of ${progress.total} ${progress.noun} opened`
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return rest === 0 ? `${hours} hr` : `${hours} hr ${rest} min`
}

const unitRank: Readonly<Record<UnitState, number>> = { new: 0, opened: 1, done: 2, complete: 3 }

/**
 * Add what the account already holds to what this browser knows: a learner on a second device
 * sees the progress they made on the first. Only ever raises a figure.
 */
export function withAccountProgress(
  local: ModuleProgress,
  account: ModuleProgressSummary | undefined,
): ModuleProgress {
  if (!account) return local
  const lastActivityAt =
    [local.lastActivityAt, account.lastActivityAt]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null
  const seconds = Math.max(local.seconds, account.seconds)

  if (local.kind === 'visit') {
    const markedDone = local.markedDone || account.markedDone
    const touched = local.status !== 'not-started' || account.lastActivityAt !== null
    return {
      ...local,
      markedDone,
      percent: markedDone ? 100 : 0,
      status: markedDone ? 'complete' : touched ? 'in-progress' : 'not-started',
      lastActivityAt,
      seconds,
    }
  }

  const units = local.units.map((unit) => {
    const held: SharedUnitState | undefined = account.units[unit.id]
    return held && unitRank[held] > unitRank[unit.state] ? { ...unit, state: held } : unit
  })
  const total = local.total
  const cap = (value: number) => Math.min(value, total)
  const complete = cap(
    Math.max(units.filter((unit) => unit.state === 'complete').length, account.completeUnits),
  )
  const done = cap(
    Math.max(
      units.filter((unit) => unit.state === 'done' || unit.state === 'complete').length,
      account.doneUnits,
    ),
  )
  const opened = cap(
    Math.max(units.filter((unit) => unit.state !== 'new').length, account.openedUnits),
  )
  const status: ModuleStatus =
    total > 0 && done >= total
      ? 'complete'
      : opened > 0 || done > 0 || local.status !== 'not-started'
        ? 'in-progress'
        : 'not-started'
  return {
    ...local,
    units,
    opened,
    done,
    complete,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
    status,
    lastActivityAt,
    seconds,
  }
}

/** What a browser reports to the account about one module. Counts and unit states; no answers. */
export function toProgressSummary(progress: ModuleProgress): ModuleProgressSummary | null {
  if (progress.status === 'not-started') return null
  const units: Record<string, SharedUnitState> = {}
  for (const unit of progress.units) {
    if (unit.state === 'new') continue
    units[unit.id] = unit.state
  }
  return {
    moduleId: progress.moduleId,
    totalUnits: progress.total,
    openedUnits: progress.opened,
    doneUnits: progress.done,
    completeUnits: progress.complete,
    percent: progress.percent,
    markedDone: progress.markedDone,
    seconds: progress.seconds,
    lastActivityAt: progress.lastActivityAt
      ? new Date(progress.lastActivityAt).toISOString()
      : null,
    units,
  }
}
