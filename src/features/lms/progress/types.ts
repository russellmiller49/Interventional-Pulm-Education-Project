/*
 * Progress, as the LMS layer sees it.
 *
 * Every module keeps its own record in the browser, in its own shape. An adapter
 * (`adapters/<module>.ts`) reads that record through the module's own code and reports it in one
 * shape. The LMS writes nothing into a module's record and stores no answers.
 *
 * Three facts per unit (a section, lesson or chapter), from weakest to strongest:
 *   opened    the learner opened it. A location fact, nothing more.
 *   reviewed  the module's own record says the learner finished it or marked it reviewed.
 *   complete  the learner reached the end with every step done (`step-policy/outcomes.ts`).
 * "Done" below means reviewed or finished. Nothing here is a score.
 */

export interface AdapterUnit {
  readonly id: string
  readonly title: string
  /** Where the unit opens, when the module can be opened at a unit. */
  readonly href?: string
  readonly minutes?: number
}

export interface AdapterReading {
  /** What the module calls its units: "sections", "lessons", "chapters". */
  readonly noun: string
  readonly units: readonly AdapterUnit[]
  /**
   * The number of units, where the outline cannot be listed in the browser and `units` holds only
   * the ones the learner has touched. Defaults to `units.length`.
   */
  readonly total?: number
  readonly openedIds: readonly string[]
  /** Null when the module's record keeps no finished or reviewed mark, only what was opened. */
  readonly reviewedIds: readonly string[] | null
  /** When the module's record last changed, if it says. */
  readonly updatedAt: string | null
  /** Where the module itself would resume, if it says. */
  readonly resumeHref: string | null
}

export type ProgressAdapter = () => AdapterReading

export type UnitState = 'new' | 'opened' | 'done' | 'complete'

export interface UnitProgress extends AdapterUnit {
  readonly state: UnitState
  /** Steps left undone the last time the unit was finished, when that is known. */
  readonly undoneSteps?: number
}

export type ModuleStatus = 'not-started' | 'in-progress' | 'complete'

export interface ModuleProgress {
  readonly moduleId: string
  /** `tracked`: read from the module's record. `visit`: only that it was opened is known. */
  readonly kind: 'tracked' | 'visit'
  readonly noun: string
  readonly units: readonly UnitProgress[]
  readonly total: number
  readonly opened: number
  /** Units reviewed or finished. */
  readonly done: number
  /** Units finished with every step done. */
  readonly complete: number
  /** Share of units done, 0 to 100. For a `visit` module: 100 once the learner marks it done. */
  readonly percent: number
  readonly status: ModuleStatus
  /** The learner marked the module done themselves (offered where nothing else can be read). */
  readonly markedDone: boolean
  readonly lastActivityAt: string | null
  /** Where to continue: the module's own resume point, else the last page opened. */
  readonly resumeHref: string | null
  /** Seconds the module was open in a visible tab, as counted by this browser. */
  readonly seconds: number
}

export type ProgressMap = Readonly<Record<string, ModuleProgress>>
