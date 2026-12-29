import { recordGuestEvent } from '@/lib/guest-metrics/events'

import { readStepPolicy } from './policy'
import { announce, isRecord, readJson, writeJson } from './storage'

/*
 * Unit outcomes: which sections or lessons a learner has finished, and whether every step in them
 * was done.
 *
 * A module calls `recordUnitFinished` when a learner reaches the end of a section or lesson. It
 * records a finish and how many of the section's steps were left undone — nothing about answers,
 * correctness, help, or what was seen. This is the one thing the LMS knows about the inside of a
 * module that the module's own visit record does not already say, and it is what a program
 * director's "complete every step" setting is reported against.
 *
 * Kept in this browser; the shell copies a coarse summary to the learner's account when they are
 * signed in (`progress/sync.ts`).
 */

/**
 * Whether this browser keeps a learning record for a module at all.
 *
 * It does where the rebuilt interface is showing (`<html data-interface="next">`), and for a
 * module a program has assigned with every step required. Otherwise nothing below writes: a
 * learner on the current site gets no new storage key, and the modules' statements about what
 * this browser keeps stay true for them until the rebuild is launched.
 */
export function isLearningRecordOn(moduleId: string): boolean {
  if (typeof document === 'undefined') return false
  if (document.documentElement.getAttribute('data-interface') === 'next') return true
  return readStepPolicy(moduleId).policy === 'required'
}

export const UNIT_OUTCOMES_STORAGE_KEY = 'ip-lms-unit-outcomes-v1'
export const UNIT_OUTCOMES_CHANGED_EVENT = 'ip-lms:unit-outcomes-changed'

const MAX_UNITS_PER_MODULE = 128

export interface UnitOutcome {
  /** The first time the learner reached the end of the unit. */
  readonly firstFinishedAt: string
  /** The most recent time. */
  readonly lastFinishedAt: string
  /** The first time it was finished with every step done. Absent until that happens. */
  readonly completedAt?: string
  /** Steps left undone the last time it was finished. */
  readonly lastUndoneSteps: number
}

export type ModuleUnitOutcomes = Readonly<Record<string, UnitOutcome>>

function parseOutcome(value: unknown): UnitOutcome | null {
  if (!isRecord(value)) return null
  const { firstFinishedAt, lastFinishedAt, completedAt, lastUndoneSteps } = value
  if (typeof firstFinishedAt !== 'string' || typeof lastFinishedAt !== 'string') return null
  return {
    firstFinishedAt,
    lastFinishedAt,
    ...(typeof completedAt === 'string' ? { completedAt } : {}),
    lastUndoneSteps:
      typeof lastUndoneSteps === 'number' &&
      Number.isInteger(lastUndoneSteps) &&
      lastUndoneSteps > 0
        ? Math.min(lastUndoneSteps, 999)
        : 0,
  }
}

function readAll(): Record<string, Record<string, UnitOutcome>> {
  const stored = readJson(UNIT_OUTCOMES_STORAGE_KEY)
  if (!isRecord(stored) || stored.version !== 1 || !isRecord(stored.modules)) return {}
  const modules: Record<string, Record<string, UnitOutcome>> = {}
  for (const [moduleId, units] of Object.entries(stored.modules)) {
    if (!isRecord(units)) continue
    const parsed: Record<string, UnitOutcome> = {}
    for (const [unitId, outcome] of Object.entries(units)) {
      const value = parseOutcome(outcome)
      if (value) parsed[unitId] = value
    }
    modules[moduleId] = parsed
  }
  return modules
}

export function readUnitOutcomes(moduleId: string): ModuleUnitOutcomes {
  return readAll()[moduleId] ?? {}
}

export function readAllUnitOutcomes(): Readonly<Record<string, ModuleUnitOutcomes>> {
  return readAll()
}

export interface UnitFinish {
  /**
   * How many of the unit's steps the learner left undone: continued past without answering,
   * skipped, or never reached. Zero means every step was done.
   */
  readonly undoneSteps: number
}

/**
 * Record that the learner reached the end of a section or lesson. A module calls this at every
 * finish, under either step policy; it writes only where a learning record is kept
 * (`isLearningRecordOn`).
 *
 * `moduleId` is the catalog id (`src/features/lms/catalog/modules.ts`); `unitId` is the module's
 * own section or lesson id. Safe to call more than once: the first finish and the first complete
 * finish are kept, so a later run with steps skipped never takes a completion away.
 */
export function recordUnitFinished(
  moduleId: string,
  unitId: string,
  finish: UnitFinish,
  now: Date = new Date(),
): boolean {
  if (!moduleId || !unitId || unitId.length > 200) return false
  // Counted for a guest whether or not this browser keeps a record: the module, not the section.
  recordGuestEvent('lesson_finish', moduleId)
  if (!isLearningRecordOn(moduleId)) return false
  const undoneSteps = Number.isFinite(finish.undoneSteps)
    ? Math.max(0, Math.floor(finish.undoneSteps))
    : 0
  const at = now.toISOString()
  const all = readAll()
  const units = { ...(all[moduleId] ?? {}) }
  const previous = units[unitId]
  if (!previous && Object.keys(units).length >= MAX_UNITS_PER_MODULE) return false

  const completedAt = previous?.completedAt ?? (undoneSteps === 0 ? at : undefined)
  units[unitId] = {
    firstFinishedAt: previous?.firstFinishedAt ?? at,
    lastFinishedAt: at,
    ...(completedAt ? { completedAt } : {}),
    lastUndoneSteps: undoneSteps,
  }

  const saved = writeJson(UNIT_OUTCOMES_STORAGE_KEY, {
    version: 1,
    modules: { ...all, [moduleId]: units },
  })
  if (saved) announce(UNIT_OUTCOMES_CHANGED_EVENT)
  return saved
}

/*
 * Steps done across visits.
 *
 * A module that lets a learner leave a section part-way and return to the same place calls
 * `recordStepsDone` as steps are done and `readStepsDone` when the section opens, so that a
 * section worked through over two visits can still be recorded as finished with every step done.
 * Step ids only: nothing about what was answered.
 */

export const UNIT_STEPS_STORAGE_KEY = 'ip-lms-unit-steps-v1'

const MAX_STEPS_PER_UNIT = 96

function readAllSteps(): Record<string, Record<string, string[]>> {
  const stored = readJson(UNIT_STEPS_STORAGE_KEY)
  if (!isRecord(stored) || stored.version !== 1 || !isRecord(stored.modules)) return {}
  const modules: Record<string, Record<string, string[]>> = {}
  for (const [moduleId, units] of Object.entries(stored.modules)) {
    if (!isRecord(units)) continue
    const parsed: Record<string, string[]> = {}
    for (const [unitId, steps] of Object.entries(units)) {
      if (Array.isArray(steps)) {
        parsed[unitId] = steps.filter((step): step is string => typeof step === 'string')
      }
    }
    modules[moduleId] = parsed
  }
  return modules
}

/** The steps of a unit the learner has done on this or an earlier visit. */
export function readStepsDone(moduleId: string, unitId: string): ReadonlySet<string> {
  return new Set(readAllSteps()[moduleId]?.[unitId] ?? [])
}

/** Add to the steps of a unit the learner has done. Never removes one. */
export function recordStepsDone(
  moduleId: string,
  unitId: string,
  stepIds: readonly string[],
): boolean {
  if (!moduleId || !unitId || stepIds.length === 0) return false
  if (!isLearningRecordOn(moduleId)) return false
  const all = readAllSteps()
  const units = { ...(all[moduleId] ?? {}) }
  const held = units[unitId] ?? []
  const added = stepIds.filter((id) => typeof id === 'string' && id && !held.includes(id))
  if (added.length === 0) return false
  if (!units[unitId] && Object.keys(units).length >= MAX_UNITS_PER_MODULE) return false
  units[unitId] = [...held, ...added].slice(0, MAX_STEPS_PER_UNIT)
  return writeJson(UNIT_STEPS_STORAGE_KEY, { version: 1, modules: { ...all, [moduleId]: units } })
}
