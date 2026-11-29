import type { ScopeCommand, ScopeInputMode, ScopeViewSpec } from '../components/scope/types'
import type { BronchStageLesson, BronchStageStep } from '../content/stageLessons'
import type { Plausibility } from '../content/types'
import type { ScopeCase } from './scope/scopeCase'
import { scopeGoalsMet } from './scope/scopeGoalEvaluation'
import { createScopeState, reduceScope } from './scope/scopeReducer'
import type { ScopeRuntimeState } from './scope/scopeRuntime'
import { isEnvironmentClockCommand } from './scope/scopeScripts'

/**
 * Everything a learner has answered or done on a section, for this session only.
 *
 * Nothing here is persisted and nothing here is a grade. A reload starts the section at its first
 * step. The step the learner is on is derived from how far they have moved (`confirmed`), never
 * stored, so the Now card and the step recap cannot disagree.
 *
 * Self-paced contract (BF-01): moving past a step and doing it are separate facts. `CONFIRM_THROUGH`
 * moves past a step whose work is done and records that it was done; `SKIP_PAST` moves past any
 * step and records nothing — no answer, no placed set, no met goal. Finishing needs only that the
 * learner has moved past every step.
 *
 * The scope runs through the pane engine's pure reducer, one state per step that shows a scope
 * view (an Act and its Observe have different starts). Every learner action reaches the engine as
 * a command with its input mode.
 *
 * Four things stay apart on an authored step (BF-PRE-REVIEW-01): a demonstration's playback, which
 * runs on its own state and never reaches this session; the scripted scene's own clock, which is
 * the one `scripted` command an authored step accepts (`isEnvironmentClockCommand`) because a
 * breathing patient and a waiting assistant do not wait for the learner; the learner's own
 * commands, which alone record an input mode; and `performedIds`, which stays historical.
 */
export interface LedgerCommitment {
  /** Row id → the milligrams the learner entered. */
  readonly entries: Readonly<Record<string, number>>
  /** The first total chosen in this session, used only for its rationale ordering. */
  readonly firstTotalChoiceId: string | null
  /** The last total chosen, for its rationale. */
  readonly lastTotalChoiceId: string | null
  /** The keyed total, once chosen: the step's work is done. */
  readonly heldTotalChoiceId: string | null
}

export interface ReportCommitment {
  /** Field id → the supported option chosen. */
  readonly chosen: Readonly<Record<string, string>>
  /** Field id → the last unsupported option refused (A08). */
  readonly refused: Readonly<Record<string, string>>
}

export interface ScenarioCommitment {
  /** Zero-based frame the scenario is on; equal to the frame count once done. */
  readonly frameIndex: number
  /** Frame id → the first choice made on it in this session. */
  readonly firstChoices: Readonly<Record<string, string>>
  /** Frame id → the last choice made on it, for its rationale. */
  readonly lastChoices: Readonly<Record<string, string>>
  readonly done: boolean
}

export interface BronchCommitments {
  /** Step id → the checked choice id, for prediction steps. */
  readonly choices: Readonly<Record<string, string>>
  readonly sorts: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly identifies: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** Step id → row id → the first opening clicked on that image. */
  readonly finds: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly sequences: Readonly<Record<string, readonly string[]>>
  readonly ledgers: Readonly<Record<string, LedgerCommitment>>
  readonly reports: Readonly<Record<string, ReportCommitment>>
  readonly scenarios: Readonly<Record<string, ScenarioCommitment>>
  /** The highest step the learner has moved past, whether or not its work was done. */
  readonly confirmed: number
  /**
   * The steps the learner actually answered or did. Sticky on purpose: a later command to the scope
   * cannot un-perform an earlier step. A step moved past with `SKIP_PAST` is never in it.
   */
  readonly performedIds: readonly string[]
  readonly finished: boolean
}

export interface BronchStageSession {
  /** Step id → the scope's state on that step, once its case has loaded. */
  readonly scope: Readonly<Record<string, ScopeRuntimeState>>
  readonly commitments: BronchCommitments
}

export type BronchStageAction =
  | {
      readonly type: 'SCOPE_INIT'
      readonly stepId: string
      readonly view: ScopeViewSpec
      readonly scopeCase: ScopeCase | null
    }
  | {
      readonly type: 'SCOPE_RESET'
      readonly stepId: string
      readonly view: ScopeViewSpec
      readonly scopeCase: ScopeCase | null
    }
  | {
      readonly type: 'SCOPE_COMMAND'
      readonly stepId: string
      readonly command: ScopeCommand
      readonly inputMode: ScopeInputMode
      readonly view: ScopeViewSpec
      readonly scopeCase: ScopeCase | null
    }
  | { readonly type: 'COMMIT_CHOICE'; readonly stepId: string; readonly choiceId: string }
  /** Clears an answered question, sort, naming set or order so the learner can try it again. */
  | { readonly type: 'RETRY_STEP'; readonly stepId: string }
  | {
      readonly type: 'COMMIT_SORT'
      readonly stepId: string
      readonly answers: Readonly<Record<string, string>>
    }
  | {
      readonly type: 'COMMIT_IDENTIFY'
      readonly stepId: string
      readonly answers: Readonly<Record<string, string>>
    }
  | {
      readonly type: 'FIND_ANSWER'
      readonly stepId: string
      readonly rowId: string
      readonly markerId: string
      readonly rowCount: number
    }
  | { readonly type: 'COMMIT_SEQUENCE'; readonly stepId: string; readonly order: readonly string[] }
  | {
      readonly type: 'LEDGER_ENTRY'
      readonly stepId: string
      readonly rowId: string
      readonly mg: number
    }
  | {
      readonly type: 'LEDGER_TOTAL'
      readonly stepId: string
      readonly choiceId: string
      readonly plausibility: Plausibility
    }
  | {
      readonly type: 'REPORT_OPTION'
      readonly stepId: string
      readonly fieldId: string
      readonly optionId: string
      readonly supported: boolean
    }
  | {
      readonly type: 'SCENARIO_CHOICE'
      readonly stepId: string
      readonly frameId: string
      readonly choiceId: string
      readonly plausibility: Plausibility
      readonly frameCount: number
    }
  /** Move past the next step once its work is done, recording that it was done. */
  | { readonly type: 'CONFIRM_THROUGH'; readonly index: number }
  /** Move past the next step without doing it. Records nothing about the step. */
  | { readonly type: 'SKIP_PAST'; readonly index: number }
  /**
   * Move past the next step once the learner has made their own attempt at it, whether or not the
   * attempt reached the step's keyed end. Used only where a program requires each step
   * (`@/features/lms/step-policy`): there a wrong answer must still let the learner go on.
   */
  | { readonly type: 'CONFIRM_ATTEMPTED'; readonly index: number }
  | { readonly type: 'FINISH' }

export function emptyCommitments(): BronchCommitments {
  return {
    choices: {},
    sorts: {},
    identifies: {},
    finds: {},
    sequences: {},
    ledgers: {},
    reports: {},
    scenarios: {},
    confirmed: -1,
    performedIds: [],
    finished: false,
  }
}

export function emptyBronchStageSession(): BronchStageSession {
  return { scope: {}, commitments: emptyCommitments() }
}

const EMPTY_LEDGER: LedgerCommitment = {
  entries: {},
  firstTotalChoiceId: null,
  lastTotalChoiceId: null,
  heldTotalChoiceId: null,
}
const EMPTY_REPORT: ReportCommitment = { chosen: {}, refused: {} }
const EMPTY_SCENARIO: ScenarioCommitment = {
  frameIndex: 0,
  firstChoices: {},
  lastChoices: {},
  done: false,
}

export function ledgerCommitment(session: BronchStageSession, stepId: string): LedgerCommitment {
  return session.commitments.ledgers[stepId] ?? EMPTY_LEDGER
}

export function reportCommitment(session: BronchStageSession, stepId: string): ReportCommitment {
  return session.commitments.reports[stepId] ?? EMPTY_REPORT
}

export function scenarioCommitment(
  session: BronchStageSession,
  stepId: string,
): ScenarioCommitment {
  return session.commitments.scenarios[stepId] ?? EMPTY_SCENARIO
}

/**
 * Whether the learner drove this scope state at all. A goal the untouched start state already
 * meets is not the learner's work, so a met goal only counts once a learner command has reached
 * the engine (a scripted demonstration runs on its own state and is refused here anyway).
 */
export function learnerActedOnScope(state: ScopeRuntimeState): boolean {
  return state.inputModes.some((mode) => mode !== 'scripted')
}

/** Whether a step's own work is done, regardless of whether the learner has moved past it. */
export function stepWorkDone(
  lesson: BronchStageLesson,
  step: BronchStageStep,
  index: number,
  session: BronchStageSession,
): boolean {
  const { commitments } = session
  const interaction = step.interaction
  switch (interaction.kind) {
    case 'read':
    case 'explain':
      return commitments.confirmed >= index
    case 'prediction':
      return commitments.choices[step.id] !== undefined
    case 'scope-task':
    case 'observe': {
      const state = session.scope[step.id]
      return state ? learnerActedOnScope(state) && scopeGoalsMet(interaction.goals, state) : false
    }
    case 'sort':
      return commitments.sorts[step.id] !== undefined
    case 'identify':
      return commitments.identifies[step.id] !== undefined
    case 'find':
      return interaction.find.rows.every(
        (row) => commitments.finds[step.id]?.[row.id] !== undefined,
      )
    case 'sequence':
      return commitments.sequences[step.id] !== undefined
    case 'ledger':
      return ledgerCommitment(session, step.id).heldTotalChoiceId !== null
    case 'report': {
      const report = reportCommitment(session, step.id)
      return interaction.report.fields.every((field) => report.chosen[field.id] !== undefined)
    }
    case 'scenario':
      return scenarioCommitment(session, step.id).done
    default:
      return false
  }
}

/**
 * Whether the learner has made their own attempt at a step. A step whose work is done counts; so
 * does one answered without reaching its keyed end: a statement checked on the accounting card, a
 * statement given for every field of the report (held or refused), a decision made on the
 * observation a case is on. Correctness is never asked for here.
 */
export function stepAttempted(
  lesson: BronchStageLesson,
  step: BronchStageStep,
  index: number,
  session: BronchStageSession,
): boolean {
  if (stepWorkDone(lesson, step, index, session)) return true
  const interaction = step.interaction
  switch (interaction.kind) {
    case 'ledger':
      return ledgerCommitment(session, step.id).lastTotalChoiceId !== null
    case 'report': {
      const report = reportCommitment(session, step.id)
      return interaction.report.fields.every(
        (field) => report.chosen[field.id] !== undefined || report.refused[field.id] !== undefined,
      )
    }
    case 'scenario': {
      const scenario = scenarioCommitment(session, step.id)
      const frame = interaction.scenario.frames[scenario.frameIndex]
      return frame ? scenario.lastChoices[frame.id] !== undefined : scenario.done
    }
    default:
      return false
  }
}

/**
 * The steps of a section the learner has done in this run.
 *
 * A reading step is done when it is shown. Any other step is done when the learner attempted it
 * (`stepAttempted`) or continued past it with its work done. A step before `firstReachedIndex` was
 * not reached in this run (the section opened at a saved place), whatever it is. Only step ids
 * leave this function: nothing about an answer.
 */
export function doneStepIds(
  lesson: BronchStageLesson,
  session: BronchStageSession,
  firstReachedIndex = 0,
): string[] {
  const { commitments } = session
  return lesson.steps
    .filter((step, index) => {
      if (index < firstReachedIndex) return false
      if (step.interaction.kind === 'read' || step.interaction.kind === 'explain')
        return commitments.confirmed >= index
      return (
        commitments.performedIds.includes(step.id) || stepAttempted(lesson, step, index, session)
      )
    })
    .map((step) => step.id)
}

/**
 * How many of a section's steps the learner has not done, counted when the section ends: the steps
 * not done in this run (`doneStepIds`) and not done on an earlier visit to the section either
 * (`earlierDone`, kept by the learning record so that a section left part-way and returned to can
 * still be finished with every step done).
 */
export function undoneStepCount(
  lesson: BronchStageLesson,
  session: BronchStageSession,
  firstReachedIndex = 0,
  earlierDone: ReadonlySet<string> = new Set(),
): number {
  const done = new Set(doneStepIds(lesson, session, firstReachedIndex))
  return lesson.steps.filter((step) => !done.has(step.id) && !earlierDone.has(step.id)).length
}

function withPerformed(commitments: BronchCommitments, stepId: string): BronchCommitments {
  if (commitments.performedIds.includes(stepId)) return commitments
  return { ...commitments, performedIds: [...commitments.performedIds, stepId] }
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const next = { ...record }
  delete next[key]
  return next
}

const RETRYABLE: ReadonlySet<BronchStageStep['interaction']['kind']> = new Set([
  'prediction',
  'sort',
  'identify',
  'find',
  'sequence',
])

export function bronchStageReducer(lesson: BronchStageLesson) {
  return (session: BronchStageSession, action: BronchStageAction): BronchStageSession => {
    const { commitments } = session
    switch (action.type) {
      case 'SCOPE_INIT': {
        if (session.scope[action.stepId]) return session
        const state = createScopeState(action.view, action.scopeCase)
        return { ...session, scope: { ...session.scope, [action.stepId]: state } }
      }
      case 'SCOPE_RESET': {
        const state = createScopeState(action.view, action.scopeCase)
        return { ...session, scope: { ...session.scope, [action.stepId]: state } }
      }
      case 'SCOPE_COMMAND': {
        const authored = lesson.steps.find((step) => step.id === action.stepId)
        if (
          action.inputMode === 'scripted' &&
          (authored?.learn || authored?.course) &&
          !isEnvironmentClockCommand(action.view, action.command)
        )
          return session
        const current = session.scope[action.stepId]
        if (!current) return session
        const next = reduceScope(current, action.command, action.inputMode, {
          view: action.view,
          scopeCase: action.scopeCase,
        })
        return { ...session, scope: { ...session.scope, [action.stepId]: next } }
      }
      case 'COMMIT_CHOICE': {
        if (commitments.choices[action.stepId] !== undefined) return session
        return {
          ...session,
          commitments: withPerformed(
            {
              ...commitments,
              choices: { ...commitments.choices, [action.stepId]: action.choiceId },
            },
            action.stepId,
          ),
        }
      }
      case 'RETRY_STEP': {
        const index = lesson.steps.findIndex((step) => step.id === action.stepId)
        const step = lesson.steps[index]
        if (!step || !RETRYABLE.has(step.interaction.kind) || commitments.finished) return session
        const kind = step.interaction.kind
        return {
          ...session,
          commitments: {
            ...commitments,
            choices:
              kind === 'prediction'
                ? withoutKey(commitments.choices, action.stepId)
                : commitments.choices,
            sorts:
              kind === 'sort' ? withoutKey(commitments.sorts, action.stepId) : commitments.sorts,
            identifies:
              kind === 'identify'
                ? withoutKey(commitments.identifies, action.stepId)
                : commitments.identifies,
            finds:
              kind === 'find' ? withoutKey(commitments.finds, action.stepId) : commitments.finds,
            sequences:
              kind === 'sequence'
                ? withoutKey(commitments.sequences, action.stepId)
                : commitments.sequences,
            performedIds: commitments.performedIds.filter((id) => id !== action.stepId),
            confirmed: Math.min(commitments.confirmed, index - 1),
          },
        }
      }
      case 'COMMIT_SORT': {
        if (commitments.sorts[action.stepId] !== undefined) return session
        return {
          ...session,
          commitments: withPerformed(
            { ...commitments, sorts: { ...commitments.sorts, [action.stepId]: action.answers } },
            action.stepId,
          ),
        }
      }
      case 'COMMIT_IDENTIFY': {
        if (commitments.identifies[action.stepId] !== undefined) return session
        return {
          ...session,
          commitments: withPerformed(
            {
              ...commitments,
              identifies: { ...commitments.identifies, [action.stepId]: action.answers },
            },
            action.stepId,
          ),
        }
      }
      case 'FIND_ANSWER': {
        const answers = commitments.finds[action.stepId] ?? {}
        if (answers[action.rowId] !== undefined) return session
        const next = { ...answers, [action.rowId]: action.markerId }
        const updated = { ...commitments, finds: { ...commitments.finds, [action.stepId]: next } }
        return {
          ...session,
          commitments:
            Object.keys(next).length >= action.rowCount
              ? withPerformed(updated, action.stepId)
              : updated,
        }
      }
      case 'COMMIT_SEQUENCE': {
        if (commitments.sequences[action.stepId] !== undefined) return session
        return {
          ...session,
          commitments: withPerformed(
            {
              ...commitments,
              sequences: { ...commitments.sequences, [action.stepId]: [...action.order] },
            },
            action.stepId,
          ),
        }
      }
      case 'LEDGER_ENTRY': {
        const ledger = ledgerCommitment(session, action.stepId)
        if (ledger.heldTotalChoiceId !== null) return session
        return {
          ...session,
          commitments: {
            ...commitments,
            ledgers: {
              ...commitments.ledgers,
              [action.stepId]: {
                ...ledger,
                entries: { ...ledger.entries, [action.rowId]: action.mg },
              },
            },
          },
        }
      }
      case 'LEDGER_TOTAL': {
        const ledger = ledgerCommitment(session, action.stepId)
        if (ledger.heldTotalChoiceId !== null) return session
        const next: LedgerCommitment = {
          ...ledger,
          firstTotalChoiceId: ledger.firstTotalChoiceId ?? action.choiceId,
          lastTotalChoiceId: action.choiceId,
          heldTotalChoiceId: action.plausibility === 'best' ? action.choiceId : null,
        }
        const updated = {
          ...commitments,
          ledgers: { ...commitments.ledgers, [action.stepId]: next },
        }
        return {
          ...session,
          commitments: next.heldTotalChoiceId ? withPerformed(updated, action.stepId) : updated,
        }
      }
      case 'REPORT_OPTION': {
        const report = reportCommitment(session, action.stepId)
        const next: ReportCommitment = action.supported
          ? {
              chosen: { ...report.chosen, [action.fieldId]: action.optionId },
              refused: Object.fromEntries(
                Object.entries(report.refused).filter(([fieldId]) => fieldId !== action.fieldId),
              ),
            }
          : { ...report, refused: { ...report.refused, [action.fieldId]: action.optionId } }
        return {
          ...session,
          commitments: {
            ...commitments,
            reports: { ...commitments.reports, [action.stepId]: next },
          },
        }
      }
      case 'SCENARIO_CHOICE': {
        const scenario = scenarioCommitment(session, action.stepId)
        if (scenario.done) return session
        const advanced = action.plausibility === 'best'
        const frameIndex = advanced ? scenario.frameIndex + 1 : scenario.frameIndex
        const next: ScenarioCommitment = {
          frameIndex,
          firstChoices: {
            ...scenario.firstChoices,
            [action.frameId]: scenario.firstChoices[action.frameId] ?? action.choiceId,
          },
          lastChoices: { ...scenario.lastChoices, [action.frameId]: action.choiceId },
          done: frameIndex >= action.frameCount,
        }
        const updated = {
          ...commitments,
          scenarios: { ...commitments.scenarios, [action.stepId]: next },
        }
        return {
          ...session,
          commitments: next.done ? withPerformed(updated, action.stepId) : updated,
        }
      }
      case 'CONFIRM_THROUGH': {
        if (action.index !== commitments.confirmed + 1 || !lesson.steps[action.index])
          return session
        const current = lesson.steps[action.index]
        if (
          current.interaction.kind !== 'read' &&
          current.interaction.kind !== 'explain' &&
          !stepWorkDone(lesson, current, action.index, session)
        )
          return session
        const moved: BronchCommitments = { ...commitments, confirmed: action.index }
        return { ...session, commitments: withPerformed(moved, current.id) }
      }
      case 'SKIP_PAST': {
        if (action.index !== commitments.confirmed + 1 || !lesson.steps[action.index])
          return session
        return { ...session, commitments: { ...commitments, confirmed: action.index } }
      }
      case 'CONFIRM_ATTEMPTED': {
        const current = lesson.steps[action.index]
        if (action.index !== commitments.confirmed + 1 || !current) return session
        if (!stepAttempted(lesson, current, action.index, session)) return session
        const moved: BronchCommitments = { ...commitments, confirmed: action.index }
        return { ...session, commitments: withPerformed(moved, current.id) }
      }
      case 'FINISH':
        if (commitments.confirmed < lesson.steps.length - 1) return session
        return { ...session, commitments: { ...commitments, finished: true } }
      default:
        return session
    }
  }
}

export interface StageProgress {
  /** The steps the learner answered or did, exactly; not a contiguous prefix. */
  readonly performedIds: ReadonlySet<string>
  /** Activities the learner moved past without answering or doing them, in step order. */
  readonly movedPastIds: readonly string[]
  /** The step the learner is on: the one after the furthest step moved past. */
  readonly liveIndex: number
  readonly predictionCommitted: boolean
  readonly transferCommitted: boolean
}

/** Where the learner is, from the commitments. */
export function deriveStageProgress(
  lesson: BronchStageLesson,
  session: BronchStageSession,
): StageProgress {
  const { commitments } = session
  const performedIds = new Set(commitments.performedIds)
  const movedPastIds = lesson.steps
    .filter(
      (step, index) =>
        index <= commitments.confirmed &&
        step.interaction.kind !== 'read' &&
        step.interaction.kind !== 'explain' &&
        !performedIds.has(step.id),
    )
    .map((step) => step.id)
  const predictionStep = lesson.steps[lesson.predictionStepIndex]
  const transferStep = lesson.steps[lesson.transferStepIndex]
  return {
    performedIds,
    movedPastIds,
    liveIndex: Math.min(commitments.confirmed + 1, lesson.steps.length - 1),
    predictionCommitted: predictionStep
      ? commitments.choices[predictionStep.id] !== undefined
      : false,
    transferCommitted: transferStep ? commitments.choices[transferStep.id] !== undefined : false,
  }
}
