import type { CatalogModule, FocusId } from './types'

/*
 * "How long do you have?" The home page answers with something that fits: a quick challenge, one
 * sitting with a simulator, or a course worked through in order.
 */

/** Good first choices for someone the site knows nothing about, best first. */
const openingSimulators = ['ebus-simulator', 'synchronized-anatomy', 'fluoroview']
const openingCourses = ['bronchoscopy-foundations', 'ebus-guided', 'mechanical-ventilation']

function pick(
  modules: readonly CatalogModule[],
  format: CatalogModule['format'],
  opening: readonly string[],
  focus: readonly FocusId[],
  limit: number,
): CatalogModule[] {
  const rank = (entry: CatalogModule) => {
    const matched = focus.findIndex((id) => entry.focus.includes(id))
    const first = opening.indexOf(entry.id)
    return (matched === -1 ? focus.length : matched) * 100 + (first === -1 ? opening.length : first)
  }
  return modules
    .filter((entry) => entry.format === format)
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => rank(a.entry) - rank(b.entry) || a.index - b.index)
    .slice(0, limit)
    .map(({ entry }) => entry)
}

/** Simulators for one sitting, the learner's focus first. */
export function sessionSimulators(
  modules: readonly CatalogModule[],
  focus: readonly FocusId[] = [],
  limit = 3,
) {
  return pick(modules, 'simulator', openingSimulators, focus, limit)
}

/** Courses to start, the learner's focus first. */
export function sessionCourses(
  modules: readonly CatalogModule[],
  focus: readonly FocusId[] = [],
  limit = 3,
) {
  return pick(modules, 'course', openingCourses, focus, limit)
}

/** The first of each subject, so three challenges are not three of the same kind. */
export function oneOfEachTopic<T extends { readonly topic: string; readonly moduleId: string }>(
  items: readonly T[],
  preferredModuleIds: ReadonlySet<string> = new Set(),
  limit = 3,
): T[] {
  const ordered = [
    ...items.filter((item) => preferredModuleIds.has(item.moduleId)),
    ...items.filter((item) => !preferredModuleIds.has(item.moduleId)),
  ]
  const seen = new Set<string>()
  const chosen: T[] = []
  for (const item of ordered) {
    if (seen.has(item.topic)) continue
    seen.add(item.topic)
    chosen.push(item)
    if (chosen.length === limit) break
  }
  return chosen
}
