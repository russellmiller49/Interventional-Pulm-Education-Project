import { announce, isRecord, readJson, writeJson } from '../step-policy/storage'

/*
 * What this browser knows about a learner's use of each catalog module, whatever the module
 * itself records: when it was first and last opened, the last page (so "Continue" can return
 * there), and how long it was on screen. Location and time only.
 *
 * Also holds the learner's own "done" mark, offered for modules whose record cannot be read
 * (a simulator, a reference) so a study plan can still be worked through.
 */

export const ACTIVITY_STORAGE_KEY = 'ip-lms-activity-v1'
export const ACTIVITY_CHANGED_EVENT = 'ip-lms:activity-changed'

export interface ModuleActivity {
  readonly firstOpenedAt: string
  readonly lastOpenedAt: string
  /** The last page of the module that was opened, with its lesson or section selector. */
  readonly lastHref: string
  readonly seconds: number
  /** Set when the learner marks the module done themselves. */
  readonly markedDoneAt?: string
}

export type ActivityMap = Readonly<Record<string, ModuleActivity>>

function parseActivity(value: unknown): ModuleActivity | null {
  if (!isRecord(value)) return null
  const { firstOpenedAt, lastOpenedAt, lastHref, seconds, markedDoneAt } = value
  if (typeof firstOpenedAt !== 'string' || typeof lastOpenedAt !== 'string') return null
  return {
    firstOpenedAt,
    lastOpenedAt,
    lastHref: typeof lastHref === 'string' && lastHref.startsWith('/') ? lastHref : '',
    seconds: typeof seconds === 'number' && seconds > 0 ? Math.floor(seconds) : 0,
    ...(typeof markedDoneAt === 'string' ? { markedDoneAt } : {}),
  }
}

export function readActivity(): ActivityMap {
  const stored = readJson(ACTIVITY_STORAGE_KEY)
  if (!isRecord(stored) || stored.version !== 1 || !isRecord(stored.modules)) return {}
  const modules: Record<string, ModuleActivity> = {}
  for (const [moduleId, value] of Object.entries(stored.modules)) {
    const parsed = parseActivity(value)
    if (parsed) modules[moduleId] = parsed
  }
  return modules
}

function write(modules: ActivityMap, quiet = false) {
  const saved = writeJson(ACTIVITY_STORAGE_KEY, { version: 1, modules })
  if (saved && !quiet) announce(ACTIVITY_CHANGED_EVENT)
  return saved
}

/** The learner opened a page of a module. */
export function recordModuleOpened(moduleId: string, href: string, now: Date = new Date()) {
  const modules = readActivity()
  const at = now.toISOString()
  const previous = modules[moduleId]
  return write({
    ...modules,
    [moduleId]: {
      firstOpenedAt: previous?.firstOpenedAt ?? at,
      lastOpenedAt: at,
      lastHref: href,
      seconds: previous?.seconds ?? 0,
      ...(previous?.markedDoneAt ? { markedDoneAt: previous.markedDoneAt } : {}),
    },
  })
}

/** Add time on screen. Quiet: a counter ticking should not re-render every progress view. */
export function addModuleSeconds(moduleId: string, seconds: number) {
  if (seconds <= 0) return false
  const modules = readActivity()
  const previous = modules[moduleId]
  if (!previous) return false
  return write(
    { ...modules, [moduleId]: { ...previous, seconds: previous.seconds + seconds } },
    true,
  )
}

export function setModuleMarkedDone(moduleId: string, done: boolean, now: Date = new Date()) {
  const modules = readActivity()
  const at = now.toISOString()
  const previous = modules[moduleId] ?? {
    firstOpenedAt: at,
    lastOpenedAt: at,
    lastHref: '',
    seconds: 0,
  }
  const rest: ModuleActivity = {
    firstOpenedAt: previous.firstOpenedAt,
    lastOpenedAt: previous.lastOpenedAt,
    lastHref: previous.lastHref,
    seconds: previous.seconds,
  }
  return write({ ...modules, [moduleId]: done ? { ...rest, markedDoneAt: at } : rest })
}
