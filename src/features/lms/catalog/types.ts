/*
 * The module catalog of the rebuilt interface: the one list the new navigation, home page,
 * catalog, search, study plans and program assignments all read.
 *
 * What may be listed is a rule, not a habit (`catalog.test.ts` enforces it):
 *   - `established`: a module the current public site already lists (not a draft path and not an
 *     unlisted path in `src/lib/draft-modules.ts`).
 *   - `beta`: a module on the beta-testing hub (`hubBetaModules` in
 *     `src/features/module-beta/rollout.ts`), carried here by the owner's decision of 2026-11-29
 *     so it is available as a full module when the rebuild launches.
 * Nothing else. A module in development that is not on the hub — including a hub module the owner
 * has withheld — never appears, because nothing outside this list is rendered.
 */

export type TrackId =
  | 'bronchoscopy'
  | 'ebus-staging'
  | 'peripheral'
  | 'therapeutic-airway'
  | 'critical-care'
  | 'boards-evidence'

export type ModuleFormat =
  /** Ordered lessons or sections with their own outline. */
  | 'course'
  /** A free-running simulator or interactive lab. */
  | 'simulator'
  /** Reading with questions, chapter by chapter. */
  | 'review'
  /** Audio. */
  | 'audio'
  /** Something to look things up in. */
  | 'reference'

export type ModuleLevel = 'foundation' | 'core' | 'advanced'

export type FocusId =
  | 'bronchoscopy-basics'
  | 'airway-anatomy'
  | 'ebus-staging'
  | 'peripheral-navigation'
  | 'therapeutic-airway'
  | 'critical-care-support'
  | 'board-review'

export interface ModulePart {
  readonly label: string
  readonly href: string
}

export interface ModuleUnits {
  /** What the module calls its pieces: "sections", "lessons", "chapters". */
  readonly noun: string
  readonly count: number
}

export interface CatalogEntry {
  /** Stable. Stored in study plans, assignments and progress rows, so never rename one. */
  readonly id: string
  readonly title: string
  readonly shortTitle: string
  /** Where the module opens. */
  readonly path: string
  readonly track: TrackId
  readonly format: ModuleFormat
  readonly level: ModuleLevel
  /** One sentence on what it teaches. */
  readonly summary: string
  /** Who it is written for, where the module says. */
  readonly audience?: string
  /**
   * Minutes to go through once, by the module's own count. Left out where the module gives no
   * basis (a simulator, a reference), and always left out here for a beta-hub module, whose
   * figure is read from the hub (`resolve.ts`).
   */
  readonly minutes?: number
  readonly minutesBasis?: string
  /** What a study plan budgets for the module when it states no minutes of its own. */
  readonly planMinutes?: number
  readonly units?: ModuleUnits
  /** Ways in beyond the front door: Learn, Practice, Cases and so on. */
  readonly parts: readonly ModulePart[]
  readonly focus: readonly FocusId[]
  readonly source: 'established' | 'beta'
  /** For a `beta` module, its id on the beta-testing hub. */
  readonly betaId?: string
  /**
   * How far a learner has got can be read from the module's own record (`tracked`), or only that
   * they opened it (`visit`).
   */
  readonly progress: 'tracked' | 'visit'
  /**
   * Whether a program director's "complete every step" setting can be applied: the module has
   * steps a learner may currently continue past without doing.
   */
  readonly stepPolicy: boolean
  /** Shown beside the title when the module needs something particular. */
  readonly requirement?: string
  readonly keywords: readonly string[]
}

/** A catalog entry with its time resolved: what pages, plans and assignments work with. */
export interface CatalogModule extends CatalogEntry {
  readonly planMinutes: number
}

export interface CatalogTrack {
  readonly id: TrackId
  readonly title: string
  readonly shortTitle: string
  readonly summary: string
}

export interface LearningPathStep {
  readonly moduleId: string
  /** Why it sits here in the order. */
  readonly why: string
}

export interface LearningPath {
  readonly id: string
  readonly title: string
  readonly summary: string
  readonly audience: string
  readonly focus: readonly FocusId[]
  readonly steps: readonly LearningPathStep[]
}

export interface FocusArea {
  readonly id: FocusId
  readonly title: string
  readonly summary: string
}
