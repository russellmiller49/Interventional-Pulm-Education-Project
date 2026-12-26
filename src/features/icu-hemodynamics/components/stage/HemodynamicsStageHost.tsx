'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, LocateFixed } from 'lucide-react'

import {
  useCriticalCareActivityAnalytics,
  type ClinicalLearningItem,
} from '@/features/learning-module/activity'
import { AnswerVerdict } from '@/features/learning-module/components/AnswerVerdict'
import {
  firstPathwaySectionId,
  nextPathwaySection,
} from '@/features/learning-module/curriculum/types'
import { icuHemodynamicsNavBase } from '@/features/learning-module/moduleRoutes'
import { orderChoices } from '@/features/learning-module/stage/choiceOrder'
import { FlowContent } from '@/features/learning-module/stage/FlowContent'
import { HelpDialog } from '@/features/learning-module/stage/HelpDialog'
import {
  NowCard,
  type NowCardAction,
  type NowCardModel,
} from '@/features/learning-module/stage/NowCard'
import { SectionHeader } from '@/features/learning-module/stage/SectionHeader'
import { SectionsDrawer } from '@/features/learning-module/stage/SectionsDrawer'
import { StageSourcesFooter } from '@/features/learning-module/stage/StageSourcesFooter'
import { StageSourcesScope } from '@/features/learning-module/stage/StageSourcesScope'
import { StageTeachingScope } from '@/features/learning-module/stage/StageTeachingScope'
import shellStyles from '@/features/learning-module/stage/lesson-shell.module.css'
import stageStyles from '@/features/learning-module/stage/lesson-stage.module.css'
import { recordUnitFinished, useStepPolicy } from '@/features/lms/step-policy'
import { Link, useRouter } from '@/i18n/navigation'

import {
  pawpPlausibilityCommitment,
  pawpRecoveryCommitment,
  pawpRecoveryOutcomes,
} from '../../content/pawpCaptureSequence'
import { HEMODYNAMICS_NEXT_MODULE } from '../../content/moduleHandOffs'
import { hemodynamicsPathway } from '../../content/pathwayResolver'
import { hemodynamicCaseById } from '../../content/cases'
import { isOffMapTarget } from '../../content/mapAnswerTargets'
import { unidentifiedTraceDescription } from '../../content/introductoryTeaching'
import { waveformAtlasById } from '../../content/waveformAtlas'
import { routeStop, routeStopNumber, type RouteStopId } from '../../content/routeSpine'
import { hemodynamicsSecondCase } from '../../content/sectionSpecs'
import { hemodynamicsStageLesson, type HemodynamicsStageStep } from '../../content/stageLessons'
import { hemodynamicsStageSources } from '../../content/stageSources'
import { hemodynamicsStoryProblemsFor } from '../../content/storyProblems'
import {
  updateSelfPacedRecord,
  withSectionReviewed,
  withSectionVisited,
} from '../../engine/selfPacedProgress'
import {
  catheterTransitionAllowed,
  catheterTransitionHold,
  occlusionReleasedByLearner,
  paReturnEpisodeKey,
  paWaveformReturned,
} from '../../engine/catheterSafety'
import { catheterFlushBlocked } from '../../engine/pressureObservation'
import {
  DYNAMIC_RESPONSE_CLASSIFIED_CHECK,
  goalsMet,
  LEVEL_TOLERANCE_CM,
  PA_RETURN_CHECK,
  stageGoalLabel,
  stageGoalMet,
  stageWatchLabels,
  stageWatchValue,
  type StageWatch,
} from '../../engine/stageRuntime'
import type { CatheterPosition, HemodynamicSimulationState } from '../../engine/types'
import { CARDIAC_OUTPUT_PROVENANCE_CHOICES } from '../CardiacOutputMethodModel'
import { CardiacOutputDisagreementLab } from '../CardiacOutputDisagreementLab'
import {
  DerivedEpisodeWorkbench,
  DerivedProvenanceDrill,
  DerivedTransferComparison,
} from '../DerivedHemodynamicsWorkbench'
import { HemodynamicCaseActivity } from '../HemodynamicCaseActivity'
import { IcuHemodynamicsModuleFrameV2 } from '../IcuHemodynamicsModuleFrameV2'
import {
  catheterMapCaption,
  positionWords,
  type CatheterMapAnswer,
} from '../catheter-map/CatheterMap'
import { useHemodynamicsSelfPacedRecord } from '../useHemodynamicsSelfPacedRecord'
import { HemodynamicsExplanation, HemodynamicsQuestionBlock } from './HemodynamicsQuestion'
import { HemodynamicsSectionFigureView, sectionFigureShows } from './HemodynamicsSectionFigureView'
import {
  DERIVED_READING_COMPARISON_EPISODE_ID,
  DERIVED_READING_EPISODE_ID,
  derivedFigureMetricId,
} from '../../content/derivedFigure'
import { HemodynamicsSimulatorPane, simulatorPaneShows } from './HemodynamicsSimulatorPane'
import { HemodynamicsSourceList } from './HemodynamicsSourceList'
import { HemodynamicsStoryProblems, storyPart } from './HemodynamicsStoryProblems'
import { HemodynamicsTeachingColumn } from './HemodynamicsTeachingColumn'
import { QuestionSortControl } from './QuestionSortControl'
import { quickControlId } from './StageDocks'
import { useWorkspaceLayout } from './useWorkspaceLayout'
import { AtrialComponentActivity } from './AtrialComponentActivity'
import { emptyRecognitionRecord } from '../WaveformRecognitionDrill'
import { WaveformAtlasFigure } from '../WaveformAtlasFigure'
import {
  deriveStageProgress,
  emptyCommitments,
  entryStateFor,
  simulationWorkPerformed,
  stepAnswered,
  WEDGE_PLAUSIBILITY_KEY,
  WEDGE_RETURN_KEY,
  type StageCommitments,
} from './stageProgress'
import { useHemodynamicsStageSession } from './useHemodynamicsStageSession'
import styles from './hemodynamics-stage.module.css'
import flowStyles from './hemodynamics-flow.module.css'
import { HemodynamicsTaskDrafts } from './HemodynamicsTaskDrafts'
import {
  FlowPrerequisite,
  flowReadingParts,
  flowReadingTitle,
  flowTrailingParts,
} from './FlowPrerequisite'
import { hemodynamicsTaskPresentation } from '../../content/taskPresentation'
import { OPEN_STEP_WORK, PRACTICE_PART, StepWorkContext, useStepWork } from './stepWork'

/**
 * One section of the hemodynamics pathway on the lesson stage.
 *
 * The engine is the authority on the hands-on work: a step's goals are predicates over its state.
 * The host owns what the learner answered and where they are — the choices they checked, the
 * explanations they opened, the step they are looking at — and the Now card that makes every step
 * one thing. Nothing about an answer is persisted; a reload starts the section at its first step,
 * and the only thing written is the self-paced record (sections opened, sections marked reviewed).
 *
 * Self-paced (HD-01): every step can be reached and left without an answer, a correct answer or its
 * simulated actions. Questions are optional, with a hint and an explanation that opens before any
 * answer; Try again clears an answer. Moving past a step never performs it — only goals the learner
 * met on the simulator count, and a skipped step takes no before/after snapshot. What stays enforced
 * is the simulation's own safety: while the balloon is up the learner cannot leave the step, go back,
 * restart or change sections until it is down.
 *
 * A section paired to a case ends on it: the case is the last task, run inside the task card on the
 * case's own engine. While that task is current the section's patient is paused and its monitor and
 * docks are not mounted, so two simulations never run at once; Exit case, the end of the case and
 * Skip the case all finish the section and bring its completion card up.
 */
export function HemodynamicsStageHost({
  sectionId,
  locale = 'en',
}: {
  readonly sectionId: string
  readonly locale?: string
}) {
  const [restartCount, setRestartCount] = useState(0)
  return (
    <HemodynamicsStageSession
      key={`${sectionId}:${restartCount}`}
      sectionId={sectionId}
      locale={locale}
      onRestart={() => setRestartCount((count) => count + 1)}
    />
  )
}

const POSITION_CHOICES: readonly { readonly id: CatheterPosition; readonly label: string }[] = [
  { id: 'ra', label: 'The right atrium' },
  { id: 'rv', label: 'The right ventricle' },
  { id: 'pa', label: 'The pulmonary artery' },
]

const STOP_FOR_POSITION: Readonly<Record<CatheterPosition, RouteStopId | null>> = {
  introducer: null,
  ra: 'ra',
  rv: 'rv',
  pa: 'pa',
  wedge: 'wedge',
}

/**
 * The verdict's title, for the items that ask for a decision rather than a read.
 *
 * The shared card's titles were written for signal-recognition items — "That read holds", "That
 * mechanism predicts a different pattern" — and most of this module's items are reads. Its
 * management decisions are not: which move comes first, which sequence, whether to accept a curve.
 * Under those, "that mechanism predicts a different pattern" heads a verdict about a move, so the
 * decision-shaped items carry their own titles. An unsafe choice keeps the card's own words.
 */
const DECISION_FRAMES = {
  best: 'That is the move to make first',
  'reasonable-but-incomplete': 'Defensible, but it leaves a step out',
  'incorrect-mechanism': 'That move answers a different problem',
} as const

/** Transfer items whose stem asks for a move rather than a read; the type says only "transfer". */
const DECISION_SHAPED_TRANSFERS: ReadonlySet<string> = new Set([
  'hd-capstone-transfer-1',
  'hd-advance-transfer-1',
  'pac-pawp-transfer-1',
  'pac-td-transfer-1',
])

/**
 * Titles for the items whose own explanation contradicts the shared card's default sentence.
 *
 * "That mechanism predicts a different pattern" is true of most wrong answers here: a wrong
 * mechanism usually does predict something else on the screen. §1 Task 2 is the exception the
 * report caught (L1-03) — its whole teaching point is that a failing heart, vasodilation and a low
 * volume can all produce the same displayed number, so a header saying the mechanism predicts a
 * different pattern says the opposite of the body underneath it. The stem, the options, their
 * rationales and the key are untouched; only this one sentence is written for this one item.
 */
const ITEM_FRAMES: Readonly<
  Record<string, Partial<Record<ClinicalLearningItem['choices'][number]['plausibility'], string>>>
> = {
  'hd-why-predict-1': {
    'incorrect-mechanism': 'That cause cannot be picked out from this number',
  },
}

function verdictFrames(item: ClinicalLearningItem) {
  const specific = ITEM_FRAMES[item.id]
  if (specific) return specific
  return item.itemType === 'management-decision' || DECISION_SHAPED_TRANSFERS.has(item.id)
    ? DECISION_FRAMES
    : undefined
}

/** The part the Fick provenance question notes when its answer is checked. */
const PROVENANCE_PART = 'provenance'
/** The one element this host prints the step policy's sentence in; at most one is on screen. */
const STEP_POLICY_NOTICE_ID = 'hemodynamics-step-policy-notice'

const POSITION_WORDS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth'] as const
const COUNT_WORDS = ['one', 'two', 'three', 'four', 'five', 'six'] as const

/**
 * Where a walk stands, in words rather than as a second counter.
 *
 * The walk card names its stop by the number the catheter map prints on it, and a "Stop 1 of 4"
 * beside a card headed "Stop 2 · Right atrium" is two numberings for one place on one screen. So
 * the walk's position is said in words, and the only number on the card is the map's.
 */
function walkPositionWords(index: number, total: number): string {
  if (total <= 1) return 'The only stop in this walk.'
  const position = index >= total - 1 ? 'Last' : (POSITION_WORDS[index] ?? `Stop ${index + 1}`)
  const count = COUNT_WORDS[total - 1] ?? String(total)
  return `${position} of ${count} stops in this walk.`
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const next = { ...record }
  delete next[key]
  return next
}

function toggled(list: readonly string[], key: string): readonly string[] {
  return list.includes(key) ? list.filter((entry) => entry !== key) : [...list, key]
}

function snapshotRound(step: HemodynamicsStageStep): number | null {
  if (step.interaction.kind === 'simulator-task') return step.interaction.round
  if (step.interaction.kind === 'observe') return 0
  return null
}

function HemodynamicsStageSession({
  sectionId,
  locale,
  onRestart,
}: {
  readonly sectionId: string
  readonly locale: string
  readonly onRestart: () => void
}) {
  const router = useRouter()
  const lesson = useMemo(() => hemodynamicsStageLesson(sectionId), [sectionId])
  const nextSection = nextPathwaySection(hemodynamicsPathway, sectionId)
  const secondCase = hemodynamicsSecondCase(sectionId)
  const stageSources = useMemo(() => hemodynamicsStageSources(lesson.sectionId), [lesson.sectionId])
  const { record } = useHemodynamicsSelfPacedRecord()

  /* ---------------------------------------------------------------- *
   * Answers, movement and view state
   * ---------------------------------------------------------------- */
  const [commitments, setCommitments] = useState<StageCommitments>(emptyCommitments)
  const [pendingChoice, setPendingChoice] = useState<Record<string, string>>({})
  const [hintsOpen, setHintsOpen] = useState<readonly string[]>([])
  const [explanationsOpen, setExplanationsOpen] = useState<readonly string[]>([])
  const [sortDraft, setSortDraft] = useState<Record<string, string>>({})
  const [walkStopIndex, setWalkStopIndex] = useState(0)
  const [viewIndex, setViewIndex] = useState<number | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [spotlight, setSpotlight] = useState<{ stepId: string; key: string; count: number } | null>(
    null,
  )
  const [snapshots, setSnapshots] = useState<Record<string, HemodynamicSimulationState>>({})
  const [recognitionRecord, setRecognitionRecord] = useState(emptyRecognitionRecord)
  const [confirmedPlaces, setConfirmedPlaces] = useState<Set<string>>(() => new Set())
  const [placeNote, setPlaceNote] = useState<string | null>(null)
  const [placeSelection, setPlaceSelection] = useState<string | null>(null)
  // In-session feedback state for the derived-hemodynamics drills. Nothing here gates a step.
  const [derivedSeparated, setDerivedSeparated] = useState(false)
  const [derivedDisagreementPreserved, setDerivedDisagreementPreserved] = useState(false)
  const [derivedThresholdResolved, setDerivedThresholdResolved] = useState(false)
  // The case open on the section's last task, if any, and the cases opened in this visit.
  const [openCaseId, setOpenCaseId] = useState<string | null>(null)
  const [casesOpened, setCasesOpened] = useState<readonly string[]>([])
  const [completionFocusRequest, setCompletionFocusRequest] = useState(0)
  /*
   * Whether a program asks for every step of this module (owner decision 2026-11-29). The default
   * is open and everything below behaves as HD-01 left it. While it is required the ways past a
   * step are not offered, the reveal that stands in for an answer follows the learner's own, and
   * Continue waits for the step to be attempted: never for a keyed answer. The balloon hold, the
   * flush and wedge rules and every control on the simulator are untouched by it.
   */
  const stepPolicy = useStepPolicy('icu-hemodynamics')
  const everyStepRequired = !stepPolicy.allowSkip
  // What the section can say about its steps when it is finished. None of it is an answer.
  const [enteredIds, setEnteredIds] = useState<readonly string[]>(() =>
    lesson.steps[0] ? [lesson.steps[0].id] : [],
  )
  const [answeredParts, setAnsweredParts] = useState<readonly string[]>([])
  const [goalsMetIds, setGoalsMetIds] = useState<readonly string[]>([])
  const [casesFinished, setCasesFinished] = useState<readonly string[]>([])
  const finishRecorded = useRef<string | null>(null)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const nowFocusRef = useRef<HTMLDivElement>(null)
  const workspace = useWorkspaceLayout()
  const completionRef = useRef<HTMLElement>(null)
  const focusedTask = useRef<string | null>(null)
  const previousCaseId = useRef<string | null>(null)

  const progress = deriveStageProgress(lesson, commitments)
  const liveIndex = progress.liveIndex
  const activeIndex = Math.max(0, Math.min(viewIndex ?? liveIndex, lesson.steps.length - 1))
  const activeStep = lesson.steps[activeIndex]
  const lookingBack = viewIndex !== null && viewIndex < liveIndex
  const isLastStep = activeIndex === lesson.steps.length - 1
  const performedIds = progress.performedIds
  const finished = commitments.finished
  const interaction = activeStep.interaction
  /*
   * One engine at a time (report P-06 is why the lab used to be a link). On the case step the case
   * owns the only simulation: the section's patient stops ticking, and its monitor and docks are
   * not mounted. Moving to any other task resumes it from where it stopped.
   */
  const onCaseStep = interaction.kind === 'case'
  const runningCaseId = onCaseStep ? openCaseId : null
  const { state, dispatch, load } = useHemodynamicsStageSession(lesson.runtime.initial, !onCaseStep)
  const presentation = hemodynamicsTaskPresentation(lesson.sectionId, activeStep)
  /*
   * One rule, consulted by every route out of a step (HD-PRE-REVIEW-01 / report L5-07).
   *
   * `catheterTransitionHold` reads both balloon flags and an in-flight transition together, so
   * Continue, Finish, the task list, Back, the section links, Restart and Save & exit can no longer
   * disagree about whether the simulation may be left. `held` replaces the old `balloonActive`,
   * which several of those routes did not consult at all.
   */
  const hold = catheterTransitionHold(state)
  const held = hold !== null
  const readingParts = flowReadingParts(sectionId, interaction.kind, activeStep.ordinal)
  const [readingPositions, setReadingPositions] = useState<Record<string, number>>({})
  const readingIndex = readingPositions[activeStep.id] ?? 0
  /*
   * A task's positions: its leading pages, then its own content, then any trailing pages. The flow
   * section's Explain task gives its explanation first and then reads the rest of the method a
   * page at a time (`flowTrailingParts`).
   */
  const trailingParts = flowTrailingParts(sectionId, interaction.kind, activeStep.phase)
  const trailingIndex = readingIndex - readingParts.length - 1
  const readingPart = lookingBack
    ? undefined
    : readingIndex < readingParts.length
      ? readingParts[readingIndex]
      : trailingIndex >= 0
        ? trailingParts[trailingIndex]
        : undefined
  /*
   * The derived-values reading can compare its worked episode with one that is missing body size.
   * The choice is held here, per page, so the drawing beside the text shows the same episode.
   */
  const [comparisonEpisodeFor, setComparisonEpisodeFor] = useState<string | null>(null)
  const comparisonEpisode =
    readingPart !== undefined && comparisonEpisodeFor === `${activeStep.id}:${readingPart}`
  const [taskBaselines, setTaskBaselines] = useState<Record<string, HemodynamicSimulationState>>({})
  const performedNow = simulationWorkPerformed(
    activeStep,
    state,
    commitments,
    taskBaselines[activeStep.id],
  )
  const reviewed = record.reviewedSectionIds.includes(lesson.sectionId)

  /* ---------------------------------------------------------------- *
   * Step work: what has been attempted, for the step policy and the outcome
   * ---------------------------------------------------------------- */
  const liveStep = lesson.steps[liveIndex]
  const partAnswered = (stepId: string, part: string) => answeredParts.includes(`${stepId}:${part}`)
  /** A task's pages: its leading pages passed and, where it has trailing pages, the last reached. */
  const pagesRead = (step: HemodynamicsStageStep) =>
    (readingPositions[step.id] ?? 0) >=
    flowReadingParts(sectionId, step.interaction.kind, step.ordinal).length +
      flowTrailingParts(sectionId, step.interaction.kind, step.phase).length
  /** The story problems of a section's first Explain task, each checked once. */
  const storiesAnswered = (step: HemodynamicsStageStep) =>
    step.interaction.kind !== 'explain' ||
    step.interaction.round !== 0 ||
    hemodynamicsStoryProblemsFor(lesson.sectionId).every((story) =>
      partAnswered(step.id, storyPart(story.id)),
    )
  /**
   * Whether a step's own work has been done in this visit. Done means attempted, never correct: an
   * answer or a sort checked, the walk finished, the step's goals met on the simulator, something
   * checked in a practice, the case run to its end, a reading shown and its pages read. Which
   * answer was checked is not consulted anywhere here.
   */
  function stepWorkDone(step: HemodynamicsStageStep): boolean {
    const shown = enteredIds.includes(step.id) && pagesRead(step)
    const goalsDone = (goals: Parameters<typeof goalsMet>[0]) =>
      goals.length === 0 ||
      performedIds.has(step.id) ||
      goalsMetIds.includes(step.id) ||
      (step.id === liveStep.id && goalsMet(goals, state))
    const work = step.interaction
    switch (work.kind) {
      case 'walk':
        return commitments.walkDone
      case 'prediction':
        return commitments.choices[step.id] !== undefined
      case 'sort':
        return commitments.sort !== null
      case 'simulator-task':
        return shown && goalsDone(work.goals)
      case 'observe':
        return (
          shown &&
          goalsDone(work.goals) &&
          work.commitments.every(
            (kind) =>
              commitments.choices[
                `${step.id}:${kind === 'plausibility' ? WEDGE_PLAUSIBILITY_KEY : WEDGE_RETURN_KEY}`
              ] !== undefined,
          ) &&
          (!work.provenance || partAnswered(step.id, PROVENANCE_PART))
        )
      case 'explain':
        return shown && storiesAnswered(step)
      case 'recognition-practice':
      case 'component-identification':
      case 'provenance-drill':
      case 'derived-workbench':
      case 'derived-transfer':
      case 'disagreement':
        return partAnswered(step.id, PRACTICE_PART)
      case 'case':
        return casesFinished.includes(work.caseId)
      default:
        return shown
    }
  }
  const undoneSteps = lesson.steps.filter((step) => !stepWorkDone(step)).length
  const firstUndone = lesson.steps.findIndex((step) => !stepWorkDone(step))
  const firstUndoneIndex = firstUndone === -1 ? lesson.steps.length : firstUndone
  /** Required only: a task ahead of the live one opens once every task before it is done. */
  const forwardBlocked = (index: number) =>
    everyStepRequired && index > liveIndex && index > firstUndoneIndex
  /** Required only: the way on from the current task waits for its work. */
  const heldForWork = everyStepRequired && !lookingBack && !stepWorkDone(activeStep)

  /** Goals met on the live task stay met for the outcome when the learner leaves it. */
  function noteLiveGoals() {
    const work = liveStep.interaction
    if (
      (work.kind === 'simulator-task' || work.kind === 'observe') &&
      work.goals.length > 0 &&
      goalsMet(work.goals, state)
    ) {
      setGoalsMetIds((current) =>
        current.includes(liveStep.id) ? current : [...current, liveStep.id],
      )
    }
  }

  const stepWork = useMemo(
    () => ({
      answerFirst: everyStepRequired,
      attempted: answeredParts.some((part) => part.startsWith(`${activeStep.id}:`)),
      noteAnswered: (part: string) =>
        setAnsweredParts((current) =>
          current.includes(`${activeStep.id}:${part}`)
            ? current
            : [...current, `${activeStep.id}:${part}`],
        ),
    }),
    [activeStep.id, answeredParts, everyStepRequired],
  )

  /*
   * Reaching the end of the section, under either policy: its id and how many of its steps were
   * left undone in this visit. Nothing about answers. Recorded again if the learner goes back and
   * does a step they had left, so the count is the one on screen.
   */
  useEffect(() => {
    if (!finished) {
      finishRecorded.current = null
      return
    }
    const key = String(undoneSteps)
    if (finishRecorded.current === key) return
    finishRecorded.current = key
    recordUnitFinished('icu-hemodynamics', lesson.sectionId, { undoneSteps })
  }, [finished, lesson.sectionId, undoneSteps])

  // Lifecycle analytics keep their automatic open/visible/phase events. HD-01 removed every call that
  // reported an answer, a hint, a completion or a mastery; nothing here sends a learner's responses.
  useCriticalCareActivityAnalytics({
    moduleId: 'icu-hemodynamics',
    activityId: lesson.lifecycleActivityId,
    mode: 'guided',
    phase: activeStep.phase,
  })

  useEffect(() => {
    const key = `${activeStep.id}:${readingPart ?? ''}`
    const previous = focusedTask.current
    focusedTask.current = key
    if (previous === null) return
    nowFocusRef.current?.focus({ preventScroll: true })
    nowFocusRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
    // In the desktop workspace the visual pane scrolls on its own; a new task starts at its top.
    const visualPane = nowFocusRef.current
      ?.closest('[data-flow-content]')
      ?.querySelector<HTMLElement>(':scope > [data-flow-visual]')
    if (visualPane) visualPane.scrollTop = 0
  }, [activeStep.id, readingPart])

  /*
   * A new stop of the walk is read from its top. The text column goes back to the task card's
   * start; the visual column stays where the learner left it, so the catheter map and the
   * reference tracing change in place under their eyes.
   */
  const walkedStop = useRef(walkStopIndex)
  useEffect(() => {
    if (walkedStop.current === walkStopIndex) return
    walkedStop.current = walkStopIndex
    nowFocusRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [walkStopIndex])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    // A new section can mount before Next's history update is visible to this effect.
    // Retaining the old activity query here would navigate straight back to that section.
    url.searchParams.set('activity', lesson.sectionId)
    url.searchParams.set('phase', activeStep.phase)
    window.history.replaceState(window.history.state, '', url)
  }, [activeStep.phase, lesson.sectionId])

  useEffect(() => {
    updateSelfPacedRecord((current) => withSectionVisited(current, lesson.sectionId))
  }, [lesson.sectionId])

  /* ---------------------------------------------------------------- *
   * Questions
   * ---------------------------------------------------------------- */
  const hintFor = (step: HemodynamicsStageStep) =>
    `One idea from this section: ${lesson.spec.newConcept}${step.rationale ? ` ${step.rationale}` : ''}`

  function checkChoice(key: string) {
    const choiceId = pendingChoice[key]
    if (!choiceId) return
    setCommitments((current) => ({
      ...current,
      choices: { ...current.choices, [key]: choiceId },
    }))
  }

  function tryAgain(key: string) {
    setCommitments((current) => ({ ...current, choices: withoutKey(current.choices, key) }))
    setPendingChoice((current) => withoutKey(current, key))
  }

  function toggleExplanation(key: string) {
    setExplanationsOpen((current) => toggled(current, key))
    setCommitments((current) =>
      current.explanationsShown.includes(key)
        ? current
        : { ...current, explanationsShown: [...current.explanationsShown, key] },
    )
  }

  function questionProps(key: string, step: HemodynamicsStageStep) {
    return {
      name: `hd-question-${key}`,
      selectedId: pendingChoice[key] ?? null,
      onSelect: (choiceId: string) =>
        setPendingChoice((current) => ({ ...current, [key]: choiceId })),
      checkedId: commitments.choices[key],
      onCheck: () => checkChoice(key),
      onTryAgain: () => tryAgain(key),
      explanationOpen: explanationsOpen.includes(key),
      onToggleExplanation: () => toggleExplanation(key),
      hintOpen: hintsOpen.includes(key),
      onToggleHint: () => setHintsOpen((current) => toggled(current, key)),
      hint: hintFor(step),
    }
  }

  function commitSort() {
    if (interaction.kind !== 'sort') return
    const placed = Object.fromEntries(
      interaction.sort.rows.flatMap((row) =>
        sortDraft[row.id] ? [[row.id, sortDraft[row.id]]] : [],
      ),
    )
    if (Object.keys(placed).length === 0) return
    setCommitments((current) => ({ ...current, sort: placed }))
  }

  /* ---------------------------------------------------------------- *
   * Movement
   * ---------------------------------------------------------------- */
  const openStep = useCallback(
    (index: number, entry: HemodynamicSimulationState | null, mode: 'forward' | 'reenter') => {
      const step = lesson.steps[index]
      if (!step) return
      setEnteredIds((current) => (current.includes(step.id) ? current : [...current, step.id]))
      if (entry) load(entry)
      const opened = entry ?? state
      setTaskBaselines((current) =>
        mode === 'reenter' || !current[step.id] ? { ...current, [step.id]: opened } : current,
      )
      const round = snapshotRound(step)
      if (round !== null) {
        setSnapshots((current) => {
          const beforeKey = `before:${round}`
          if (mode === 'forward' && current[beforeKey]) return current
          const next = { ...current, [beforeKey]: opened }
          if (mode === 'reenter') delete next[`after:${round}`]
          return next
        })
      }
    },
    [lesson.steps, load, state],
  )

  /** Move past a step — performing it only if the learner's own simulation work on it is done. */
  const continuePast = useCallback(
    (index: number) => {
      // The same eligibility rule the banner, the task list and Finish use. Reading only
      // `balloonInflated` here let a section be left mid-float (report L5-07).
      if (!catheterTransitionAllowed(state)) return
      const step = lesson.steps[index]
      if (!step) return
      const performed = simulationWorkPerformed(step, state, commitments, taskBaselines[step.id])
      setCommitments((current) => ({
        ...current,
        confirmed: Math.max(current.confirmed, index),
        performedIds:
          performed && !current.performedIds.includes(step.id)
            ? [...current.performedIds, step.id]
            : current.performedIds,
      }))
      setViewIndex(null)
      setSpotlight(null)
      setPlaceNote(null)
      const round = snapshotRound(step)
      // A skipped step takes no "after" snapshot, so nothing reads an untouched state as a result.
      if (performed && round !== null) {
        setSnapshots((current) => ({ ...current, [`after:${round}`]: state }))
      }
      const next = index + 1
      if (next < lesson.steps.length) {
        openStep(next, lesson.steps[next].entryState?.() ?? null, 'forward')
      }
    },
    [commitments, lesson.steps, openStep, state, taskBaselines],
  )

  /** Open any step live: later ones are reached without doing the steps between; earlier ones restart. */
  function moveTo(target: number) {
    if (held || runningCaseId) return
    const index = Math.max(0, Math.min(target, lesson.steps.length - 1))
    if (index === liveIndex && viewIndex === null) return
    if (forwardBlocked(index)) return
    noteLiveGoals()
    const entry = entryStateFor(lesson, index, liveIndex)
    setCommitments((current) => ({ ...current, confirmed: index - 1 }))
    setViewIndex(null)
    setSpotlight(null)
    setPlaceNote(null)
    openStep(index, entry, index > liveIndex ? 'forward' : 'reenter')
  }

  function goBack() {
    if (held || runningCaseId || activeIndex <= 0) return
    setViewIndex(activeIndex - 1)
  }

  function returnToLive() {
    setViewIndex(null)
  }

  /** The course's first section, at its first task. In the first section it restarts it. */
  function restartCourse() {
    if (held) return
    const firstId = firstPathwaySectionId(hemodynamicsPathway)
    if (firstId === sectionId) onRestart()
    else goToSection(firstId)
  }

  function goToSection(nextId: string) {
    if (held || nextId === sectionId) return
    // Changing sections intentionally starts that section's safe session. A document navigation
    // avoids racing query-only Next transitions against the current session's phase history.
    window.location.assign(
      `/${locale}${icuHemodynamicsNavBase}/learn?activity=${encodeURIComponent(nextId)}`,
    )
  }

  function finish() {
    if (!catheterTransitionAllowed(state)) return
    const performed = simulationWorkPerformed(
      activeStep,
      state,
      commitments,
      taskBaselines[activeStep.id],
    )
    setCommitments((current) => ({
      ...current,
      confirmed: Math.max(current.confirmed, activeIndex),
      performedIds:
        performed && !current.performedIds.includes(activeStep.id)
          ? [...current.performedIds, activeStep.id]
          : current.performedIds,
      finished: true,
    }))
    setViewIndex(null)
    updateSelfPacedRecord((current) => withSectionReviewed(current, lesson.sectionId, true))
  }

  /* ---------------------------------------------------------------- *
   * The case: the section's last task, and the second case section eight offers
   * ---------------------------------------------------------------- */
  function openCase(caseId: string) {
    if (held) return
    if (liveIndex !== lesson.caseStepIndex && forwardBlocked(lesson.caseStepIndex)) return
    // The second case opens from the completion card, which can be read from any task.
    if (liveIndex === lesson.caseStepIndex) setViewIndex(null)
    else moveTo(lesson.caseStepIndex)
    setOpenCaseId(caseId)
    setCasesOpened((current) => (current.includes(caseId) ? current : [...current, caseId]))
  }

  /** Exit case, the end of the case and Skip the case: the section is finished either way. */
  function closeCase() {
    setOpenCaseId(null)
    if (!finished) finish()
    setCompletionFocusRequest((count) => count + 1)
  }

  /** The case run to its own end. Which choices were made in it is not kept. */
  function caseRunToEnd() {
    if (runningCaseId)
      setCasesFinished((current) =>
        current.includes(runningCaseId) ? current : [...current, runningCaseId],
      )
    closeCase()
  }

  /** Required only: leaving a case before its end leaves the task still to do. */
  function leaveCaseUnfinished() {
    nowFocusRef.current?.focus({ preventScroll: true })
    setOpenCaseId(null)
  }

  useEffect(() => {
    const previous = previousCaseId.current
    previousCaseId.current = runningCaseId
    // The case replaces the task card's body; the card's heading is where reading resumes.
    if (runningCaseId && !previous) nowFocusRef.current?.focus({ preventScroll: true })
  }, [runningCaseId])

  useEffect(() => {
    if (completionFocusRequest === 0) return
    completionRef.current?.focus({ preventScroll: true })
    completionRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
  }, [completionFocusRequest])

  /* ---------------------------------------------------------------- *
   * The walk, the map, and confirming a place
   * ---------------------------------------------------------------- */
  const walkStop: RouteStopId | null =
    interaction.kind === 'walk' && !commitments.walkDone
      ? (interaction.stops[walkStopIndex] ?? null)
      : null
  const walkPosition: CatheterPosition | null =
    interaction.kind === 'walk' ? (interaction.positions[walkStopIndex] ?? null) : null

  useEffect(() => {
    if (interaction.kind !== 'walk' || commitments.walkDone || lookingBack) return
    if (!walkPosition || state.catheter.position === walkPosition) return
    dispatch({ type: 'SET_CATHETER_POSITION', position: walkPosition })
    // The walk moves the tip to each stop so the monitor shows the tracing that stop writes.
  }, [
    commitments.walkDone,
    dispatch,
    interaction.kind,
    lookingBack,
    state.catheter.position,
    walkPosition,
  ])

  const locationItem =
    interaction.kind === 'prediction' && interaction.mapTargets ? interaction : null
  const locationAnswered = locationItem ? commitments.choices[activeStep.id] !== undefined : false
  const locationShown = locationItem ? commitments.explanationsShown.includes(activeStep.id) : false
  const locationRevealed = locationAnswered || locationShown

  const keyedStops = (): readonly RouteStopId[] => {
    if (!locationItem) return []
    const keyed = locationItem.mapTargets!.find(
      (target) => target.choiceId === locationItem.item.correctChoiceIds[0],
    )
    return keyed && !isOffMapTarget(keyed) ? [keyed.stopId] : []
  }

  const stops: readonly RouteStopId[] = walkStop
    ? [walkStop]
    : locationItem
      ? locationRevealed
        ? keyedStops()
        : []
      : activeStep.stops

  const mapCaption = walkStop
    ? `You are here: ${routeStop(walkStop).title.toLowerCase()}. ${walkPositionWords(walkStopIndex, interaction.kind === 'walk' ? interaction.stops.length : 0)}`
    : locationItem && !locationRevealed
      ? 'Where is the tip? Choose a place below.'
      : interaction.kind === 'simulator-task' &&
          lesson.sectionId === 'catheter-advancement' &&
          interaction.round === 0
        ? 'Confirm each place as the tracing settles there.'
        : catheterMapCaption(stops)

  const tipVisible =
    (activeStep.chamberLabel === 'shown' || locationRevealed) &&
    activeStep.surface !== 'recognition'

  /*
   * Confirming a place, and saying what happened where it was said.
   *
   * The response was rendered in the Now card while the pins are in the simulator pane, so a
   * mismatched or premature confirmation looked like nothing at all (report L5-02). It is rendered
   * at the control now, and the row the learner pressed stays selected, so a second press on the
   * same row has an answer on screen rather than needing a second event to produce one. Nothing is
   * counted: the response describes the tracing at that moment and clears when the tip moves.
   */
  const confirmPlaceOnMap = (choiceId: string) => {
    const position = choiceId as CatheterPosition
    setPlaceSelection(choiceId)
    if (state.catheter.position === position && state.catheter.targetPosition === null) {
      dispatch({ type: 'VALIDATE_SIGNAL', check: `waveform-confirmed-${position}` })
      setConfirmedPlaces((current) => new Set([...current, choiceId]))
      setPlaceNote(`Confirmed: ${positionWords(position)}.`)
    } else {
      setPlaceNote(
        state.catheter.targetPosition !== null
          ? 'The tip is still moving. Wait for the tracing to settle, then confirm.'
          : 'The tracing on the monitor does not match that place. Look at the shape again.',
      )
    }
  }

  /*
   * What a confirmation and its response belong to, adjusted during render rather than in an
   * effect so the same render already shows the right thing.
   *
   * A response belongs to the tracing it was given about, so it clears when the tip moves. A
   * confirmation belongs to the task it was made in: the badges used to carry into the next task,
   * so a later step opened with places already marked confirmed (report L5-06, Figure 28).
   */
  const placeKey = `${state.catheter.position}:${state.catheter.targetPosition ?? ''}`
  const [placeTaskId, setPlaceTaskId] = useState(activeStep.id)
  const [placeObservation, setPlaceObservation] = useState(placeKey)
  if (placeTaskId !== activeStep.id) {
    setPlaceTaskId(activeStep.id)
    setConfirmedPlaces(new Set())
    setPlaceNote(null)
    setPlaceSelection(null)
  }
  if (placeObservation !== placeKey) {
    setPlaceObservation(placeKey)
    setPlaceNote(null)
    setPlaceSelection(null)
  }

  const mapAnswer: CatheterMapAnswer | undefined = locationItem
    ? {
        legend: locationItem.item.stem,
        name: `hd-locate-${activeStep.id}`,
        choices: orderChoices(locationItem.item.id, locationItem.item.choices).map((choice) => ({
          id: choice.id,
          label: choice.label,
        })),
        targets: Object.fromEntries(
          locationItem.mapTargets!.map((target) => [
            target.choiceId,
            isOffMapTarget(target) ? null : target.stopId,
          ]),
        ),
        selectedChoiceId: locationAnswered
          ? commitments.choices[activeStep.id]
          : (pendingChoice[activeStep.id] ?? null),
        onSelect: (choiceId) =>
          setPendingChoice((current) => ({ ...current, [activeStep.id]: choiceId })),
        disabled: locationAnswered,
        revealed: locationAnswered
          ? { keyedChoiceId: locationItem.item.correctChoiceIds[0] }
          : undefined,
      }
    : interaction.kind === 'simulator-task' &&
        lesson.sectionId === 'catheter-advancement' &&
        !lookingBack
      ? {
          legend: 'Which place is the tip at now?',
          name: `hd-confirm-${activeStep.id}`,
          choices: POSITION_CHOICES,
          targets: Object.fromEntries(
            POSITION_CHOICES.map((choice) => [choice.id, STOP_FOR_POSITION[choice.id]]),
          ),
          selectedChoiceId: placeSelection,
          onSelect: confirmPlaceOnMap,
          disabled: performedNow,
          confirmed: confirmedPlaces,
          hint: 'After each move, wait for the tracing to settle, then confirm the place it says. A place is confirmed only when the tracing matches it.',
          note: placeNote,
        }
      : undefined

  /* ---------------------------------------------------------------- *
   * Goals, spotlight
   * ---------------------------------------------------------------- */
  const goals =
    interaction.kind === 'simulator-task' || interaction.kind === 'observe' ? interaction.goals : []
  const goalsMetNow = goals.map((goal) => stageGoalMet(goal, state))
  const firstUnmetKey = (() => {
    const unmet = goals.find((goal) => !stageGoalMet(goal, state))
    if (!unmet) return null
    switch (unmet.type) {
      case 'level':
        return 'level'
      case 'zeroed':
        return 'zero'
      case 'position':
        return 'advance'
      case 'wedge-stored':
        return state.catheter.balloonInflated ? 'cursor' : 'inflate'
      case 'balloon-down':
        return 'deflate'
      case 'series':
      case 'trials-reviewed':
        return 'inject'
      case 'frozen':
        return 'freeze'
      case 'check':
        return unmet.id.startsWith('waveform-confirmed')
          ? 'advance'
          : unmet.id === 'fast-flush'
            ? 'flush'
            : unmet.id === 'dynamic-response-corrected'
              ? 'repair'
              : 'flush'
      /*
       * Which control is next for a case milestone.
       *
       * These three cover several operations each, so "the control" depends on where the run has
       * got to — and, for the line, on whether the catheter is allowing a flush at all. Pointing
       * at a disabled Flush while the tip sits in an occluding position is the same defect the
       * capstone's stated order had (report L9-02): the control that moves the run on is the one
       * that unblocks it.
       */
      case 'intervention':
        if (unmet.id === 'reposition-catheter') {
          return state.catheter.balloonInflated ? 'deflate' : 'withdraw'
        }
        if (unmet.id === 'repeat-valid-thermodilution') {
          return catheterFlushBlocked(state, 'pulmonary-artery') ? 'withdraw' : 'inject'
        }
        if (Math.abs(state.measurementSystem.transducerLevelCm) > LEVEL_TOLERANCE_CM) return 'level'
        if (!state.measurementSystem.zeroed) return 'zero'
        if (catheterFlushBlocked(state, 'pulmonary-artery')) return 'withdraw'
        return state.signalValidationChecks.includes(DYNAMIC_RESPONSE_CLASSIFIED_CHECK)
          ? 'repair'
          : 'flush'
      default:
        return null
    }
  })()

  useEffect(() => {
    if (!spotlight || spotlight.stepId !== activeStep.id) return
    const timer = window.setTimeout(() => {
      const control = document.getElementById(quickControlId(spotlight.key))
      if (!control) return
      // The capstone groups its docks in disclosures, and a control inside a closed one cannot take
      // focus: "Show me where" quietly did nothing there. Open the disclosures on the way down.
      for (
        let group = control.closest('details');
        group;
        group = group.parentElement?.closest('details') ?? null
      ) {
        group.open = true
      }
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      control.focus({ preventScroll: true })
      control.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [activeStep.id, spotlight])

  function showWhere() {
    if (!firstUnmetKey) return
    setSpotlight((current) => ({
      stepId: activeStep.id,
      key: firstUnmetKey,
      count: current?.stepId === activeStep.id ? current.count + 1 : 1,
    }))
  }

  /* ---------------------------------------------------------------- *
   * The Now card
   * ---------------------------------------------------------------- */
  const stepPosition = `Task ${activeStep.ordinal} of ${lesson.steps.length}`
  const canGoBack = activeIndex > 0 && !held && !runningCaseId
  const showWhereAction =
    firstUnmetKey && !performedNow && !lookingBack
      ? {
          label: spotlight?.stepId === activeStep.id ? 'Highlight it again' : 'Show me where',
          onActivate: showWhere,
          icon: <LocateFixed aria-hidden="true" />,
        }
      : undefined
  const moveForward = () => {
    // Guard the handler as well as its button.
    if (heldForWork) return
    noteLiveGoals()
    if (isLastStep) finish()
    else continuePast(activeIndex)
  }
  const moveOn = (label: string): NowCardAction => ({
    label: isLastStep
      ? interaction.kind === 'explain'
        ? activeStep.actionLabel
        : 'Finish the section'
      : label,
    onActivate: moveForward,
    icon: <ArrowRight aria-hidden="true" />,
    // Required only: the policy's own sentence is the reason the way on is waiting.
    ...(heldForWork ? { disabled: true, disabledReason: stepPolicy.notice ?? undefined } : {}),
  })
  const optionalTaskStatus =
    'These actions are optional. Continuing without them records nothing about them.'

  const nowModel: NowCardModel = (() => {
    const base: NowCardModel = {
      kicker: stepPosition,
      heading: activeStep.title,
      body: activeStep.instruction,
      why: activeStep.rationale,
      ...(canGoBack
        ? {
            back: {
              label: 'Back to previous task',
              onActivate: goBack,
            },
          }
        : {}),
    }
    if (readingPart && trailingIndex >= 0) {
      const lastPage = trailingIndex >= trailingParts.length - 1
      return {
        ...base,
        kicker: `${stepPosition} · The method ${trailingIndex + 1} of ${trailingParts.length}`,
        heading: flowReadingTitle(readingPart),
        body: 'The rest of the method, a part at a time, with the reference curve beside it.',
        primary: lastPage
          ? moveOn(activeStep.actionLabel)
          : {
              label: 'Next page',
              onActivate: () =>
                setReadingPositions((current) => ({
                  ...current,
                  [activeStep.id]: readingIndex + 1,
                })),
              icon: <ArrowRight aria-hidden="true" />,
            },
        secondary: {
          label: 'Back to the explanation',
          onActivate: () =>
            setReadingPositions((current) => ({
              ...current,
              [activeStep.id]: readingParts.length,
            })),
        },
      }
    }
    if (readingPart)
      return {
        ...base,
        kicker: `${stepPosition} · Introduction ${readingIndex + 1} of ${readingParts.length}`,
        heading: flowReadingTitle(readingPart),
        body: 'Follow the observation and its source inputs before applying the method.',
        primary: {
          label:
            readingIndex < readingParts.length - 1
              ? 'Continue introduction'
              : 'Apply this to the task',
          onActivate: () =>
            setReadingPositions((current) => ({ ...current, [activeStep.id]: readingIndex + 1 })),
        },
      }
    if (lookingBack) {
      const canRedo =
        (interaction.kind === 'simulator-task' ||
          interaction.kind === 'observe' ||
          interaction.kind === 'walk') &&
        !performedIds.has(activeStep.id)
      return {
        ...base,
        status:
          'Reviewing an earlier step. The monitor shows the current live state, not a historical snapshot. Controls are paused; answers you checked in this visit are kept.',
        primary: {
          label: `Return to step ${liveIndex + 1}`,
          onActivate: returnToLive,
          icon: <ArrowRight aria-hidden="true" />,
        },
        ...(canRedo
          ? { secondary: { label: 'Do this task now', onActivate: () => moveTo(activeIndex) } }
          : {}),
      }
    }
    if (interaction.kind === 'case') {
      const kicker = `${stepPosition} · Apply`
      if (runningCaseId) {
        // The case drives from here: its checkpoints are its progress and its own exits lead back.
        const second =
          runningCaseId !== interaction.caseId ? hemodynamicCaseById.get(runningCaseId) : null
        return {
          kicker,
          heading: second ? `A second case on this mechanism: ${second.title}` : activeStep.title,
          body: activeStep.instruction,
        }
      }
      const start = {
        label: casesOpened.includes(interaction.caseId)
          ? 'Run the case again'
          : activeStep.actionLabel,
        onActivate: () => openCase(interaction.caseId),
        icon: <ArrowRight aria-hidden="true" />,
      }
      if (finished) {
        return {
          ...base,
          kicker,
          status: reviewed
            ? 'Section finished and marked reviewed on this device.'
            : 'Section finished.',
          secondary: start,
        }
      }
      return {
        ...base,
        kicker,
        primary: start,
        // Required only: no skip, and the policy's sentence stands where it was offered.
        ...(everyStepRequired
          ? { status: stepPolicy.notice ?? undefined }
          : { secondary: { label: 'Skip the case · finish the section', onActivate: closeCase } }),
      }
    }
    if (finished && isLastStep) {
      return {
        ...base,
        status: reviewed
          ? 'Section finished and marked reviewed on this device.'
          : 'Section finished.',
      }
    }
    switch (interaction.kind) {
      case 'read':
        return { ...base, primary: moveOn(activeStep.actionLabel) }
      case 'walk': {
        if (commitments.walkDone) {
          return { ...base, status: 'Every stop visited.', primary: moveOn('Continue') }
        }
        const last = walkStopIndex >= interaction.stops.length - 1
        return {
          ...base,
          // Next stop stays at the foot of the view, so a stop can be read and left without
          // scrolling to find the button (owner, 2026-11-11).
          pinActions: true,
          status: walkPositionWords(walkStopIndex, interaction.stops.length),
          primary: {
            label: last ? 'Finish the walk' : 'Next stop',
            onActivate: () => {
              if (last) setCommitments((current) => ({ ...current, walkDone: true }))
              else setWalkStopIndex((index) => index + 1)
            },
            icon: <ArrowRight aria-hidden="true" />,
          },
          ...(walkStopIndex > 0
            ? {
                secondary: {
                  label: 'Previous stop',
                  onActivate: () => setWalkStopIndex((index) => Math.max(0, index - 1)),
                },
              }
            : {}),
        }
      }
      case 'prediction': {
        if (commitments.choices[activeStep.id] !== undefined) {
          return { ...base, primary: moveOn('Continue') }
        }
        if (everyStepRequired)
          return {
            ...base,
            status: activeStep.questionTraceId
              ? 'The question is the tracing and vignette on this card. Its labels appear when you check an answer.'
              : undefined,
            primary: moveOn('Continue'),
          }
        return {
          ...base,
          status: activeStep.questionTraceId
            ? 'The question is the tracing and vignette on this card. Its labels appear when you check an answer or open the explanation.'
            : 'Optional question. Check an answer, open the explanation, or continue without answering.',
          primary: moveOn('Continue without answering'),
        }
      }
      case 'sort':
        return commitments.sort || commitments.sortShown || everyStepRequired
          ? { ...base, primary: moveOn('Continue') }
          : {
              ...base,
              status:
                'Optional sort. Place any rows and check them, open the worked sort, or continue without sorting.',
              primary: moveOn('Continue without sorting'),
            }
      case 'simulator-task':
        return performedNow
          ? {
              ...base,
              status: 'Done. The actions on this step are recorded for this visit.',
              primary: moveOn('Continue'),
            }
          : everyStepRequired
            ? { ...base, primary: moveOn('Continue'), secondary: showWhereAction }
            : {
                ...base,
                status: optionalTaskStatus,
                primary: moveOn('Continue without these actions'),
                secondary: showWhereAction,
              }
      case 'observe':
        if (goals.length === 0) {
          return {
            ...base,
            status: everyStepRequired
              ? 'Read the observation below.'
              : 'Read the observation below. Any question on it is optional.',
            primary: moveOn(activeStep.actionLabel),
          }
        }
        return performedNow
          ? { ...base, status: 'Done.', primary: moveOn(activeStep.actionLabel) }
          : everyStepRequired
            ? { ...base, primary: moveOn(activeStep.actionLabel), secondary: showWhereAction }
            : {
                ...base,
                status: `${optionalTaskStatus} The questions below are optional too.`,
                primary: moveOn('Continue without these actions'),
                secondary: showWhereAction,
              }
      case 'explain':
        // Pages follow this card: the way on reads them, and the task can still be left from here.
        if (trailingParts.length > 0)
          return {
            ...base,
            primary: {
              label: `Read on: the method, ${trailingParts.length} pages`,
              onActivate: () =>
                setReadingPositions((current) => ({
                  ...current,
                  [activeStep.id]: readingParts.length + 1,
                })),
              icon: <ArrowRight aria-hidden="true" />,
              // Required only: the story problems on this card come before its pages.
              ...(everyStepRequired && !storiesAnswered(activeStep)
                ? { disabled: true, disabledReason: stepPolicy.notice ?? undefined }
                : {}),
            },
            ...(everyStepRequired
              ? {}
              : {
                  secondary: {
                    ...moveOn(activeStep.actionLabel),
                    label: 'Continue without these pages',
                  },
                }),
          }
        return { ...base, primary: moveOn(activeStep.actionLabel) }
      case 'recognition-practice':
        return {
          ...base,
          status: everyStepRequired
            ? undefined
            : 'Optional practice. Try, show or compare tracings for as long as it is useful, then continue.',
          primary: moveOn('Continue'),
        }
      case 'component-identification':
        return {
          ...base,
          status: everyStepRequired
            ? undefined
            : 'Optional practice. Check a component, show it, switch numbering, or move on at any point.',
          primary: moveOn('Continue'),
        }
      case 'provenance-drill':
      case 'derived-workbench':
      case 'derived-transfer':
      case 'disagreement':
        return {
          ...base,
          status: everyStepRequired
            ? undefined
            : 'Optional practice. Check your reasoning or open it directly, then continue when ready.',
          primary: moveOn('Continue'),
        }
      default:
        return base
    }
  })()

  /* ---------------------------------------------------------------- *
   * The Now card's body
   * ---------------------------------------------------------------- */
  const traceEntry = activeStep.questionTraceId
    ? waveformAtlasById.get(activeStep.questionTraceId)
    : undefined
  const traceRevealed =
    interaction.kind !== 'prediction' ||
    commitments.choices[activeStep.id] !== undefined ||
    commitments.explanationsShown.includes(activeStep.id)
  const questionFigure = traceEntry ? (
    <WaveformAtlasFigure
      entry={
        traceRevealed
          ? traceEntry
          : {
              ...traceEntry,
              label: 'Right-atrial question trace',
              normalRange: null,
              insertionDepth: null,
            }
      }
      annotated={traceRevealed}
      ecgLandmarks
      readable
      figureDescription={
        traceRevealed
          ? undefined
          : `${unidentifiedTraceDescription(traceEntry)} Axis 0–${traceEntry.scaleMaxMmHg} mmHg. Mechanism labels appear when you check an answer${everyStepRequired ? '' : ' or open the explanation'}.`
      }
    />
  ) : null

  const predictionBody = (step: HemodynamicsStageStep) => {
    if (step.interaction.kind !== 'prediction') return null
    const item = step.interaction.item
    const chosen = item.choices.find((choice) => choice.id === pendingChoice[step.id])
    return (
      <HemodynamicsQuestionBlock
        item={item}
        {...questionProps(step.id, step)}
        frames={verdictFrames(item)}
        choicesElsewhere={
          step.interaction.mapTargets ? (
            <p className={stageStyles.taskInstruction} data-map-answer-note>
              Choose a place on the catheter map.
              {chosen ? ` Chosen: ${chosen.label}.` : ''}
            </p>
          ) : undefined
        }
      />
    )
  }

  const nowBody: ReactNode = (() => {
    if (lookingBack) {
      if (interaction.kind === 'prediction') return predictionBody(activeStep)
      return (
        <StepRecap
          step={activeStep}
          commitments={commitments}
          performed={performedIds.has(activeStep.id)}
          state={state}
        />
      )
    }
    switch (interaction.kind) {
      case 'walk': {
        if (commitments.walkDone || !walkStop) return null
        const stop = routeStop(walkStop)
        return (
          <section className={styles.walk} data-walk-stop={stop.id} aria-label={stop.title}>
            <p className={styles.kicker}>
              {/* The number is the catheter map's, which also counts the line; the walk's own
                  position is said in words beneath (report L3-05). */}
              Map stop {routeStopNumber(stop.id)} · {stop.title}
            </p>
            <p className={styles.analogy}>{stop.analogy}</p>
            <dl>
              <div>
                <dt>On the monitor</dt>
                <dd>{stop.monitorLabel}.</dd>
              </div>
              <div>
                <dt>{activeStep.surface === 'line' ? 'Try this' : 'Later activity'}</dt>
                <dd>
                  {stop.wiggle.change} {stop.wiggle.watch}
                  {activeStep.surface !== 'line'
                    ? ' These controls become available in the procedural lessons.'
                    : ''}
                </dd>
              </div>
            </dl>
            {/*
              The short list, with the label that says what kind of list it is. It rendered as
              four bare lines with the marker reset away, under a definition list, so it read as
              more prose. The label is authored per stop, because the five lists are not all the
              same kind of thing.
            */}
            <p
              className={styles.kicker}
              id={`${activeStep.id}-walk-checklist`}
              data-walk-checklist-label
            >
              {stop.checklistLabel}
            </p>
            <ul aria-labelledby={`${activeStep.id}-walk-checklist`} data-walk-checklist>
              {stop.checklist.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {everyStepRequired ? (
              <p id={STEP_POLICY_NOTICE_ID} className={styles.dockNote} data-step-policy-notice>
                {stepPolicy.notice}
              </p>
            ) : (
              <button
                type="button"
                className={shellStyles.nowSecondary}
                data-skip-task
                disabled={held}
                onClick={() => continuePast(activeIndex)}
              >
                Continue without finishing the walk
              </button>
            )}
          </section>
        )
      }
      case 'prediction':
        return predictionBody(activeStep)
      case 'derived-workbench':
        return (
          <ul className={styles.goalList} data-step-goals-optional aria-label="Things to try">
            {[
              'Name every input one calculation depends on',
              'Withhold a value for the input that makes it unreadable',
              'Keep the values that input does not touch',
              'Trace a flow-dependent value to the method that produced it',
              'Keep a two-method disagreement without averaging it',
              'Read a boundary inside its context, not as a universal number',
            ].map((label) => (
              <li key={label}>
                <span className={styles.goalMark} aria-hidden="true" />
                <span>{label}</span>
              </li>
            ))}
          </ul>
        )
      case 'sort': {
        const checked = commitments.sort !== null
        const placed = interaction.sort.rows.filter((row) => sortDraft[row.id]).length
        return (
          <>
            <QuestionSortControl
              sort={interaction.sort}
              draft={sortDraft}
              committed={commitments.sort}
              shown={commitments.sortShown && !checked && !everyStepRequired}
              onChange={(rowId, originId) =>
                setSortDraft((current) => ({ ...current, [rowId]: originId }))
              }
            />
            <div className={stageStyles.completionActions} data-question-actions>
              {checked ? (
                <button
                  type="button"
                  className={shellStyles.nowSecondary}
                  data-question-try-again
                  onClick={() => setCommitments((current) => ({ ...current, sort: null }))}
                >
                  Try again
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={shellStyles.nowSecondary}
                    data-question-check
                    disabled={placed === 0}
                    onClick={commitSort}
                  >
                    Check placements
                  </button>
                  {/* Required only: the worked sort follows the learner's own placements. */}
                  {everyStepRequired ? null : (
                    <button
                      type="button"
                      className={shellStyles.nowSecondary}
                      data-question-explanation-toggle
                      aria-expanded={commitments.sortShown}
                      onClick={() =>
                        setCommitments((current) => ({
                          ...current,
                          sortShown: !current.sortShown,
                        }))
                      }
                    >
                      {commitments.sortShown ? 'Hide the worked sort' : 'Show the worked sort'}
                    </button>
                  )}
                </>
              )}
            </div>
          </>
        )
      }
      case 'simulator-task':
      case 'observe': {
        const wedgeQuestions = interaction.kind === 'observe' ? interaction.commitments : []
        const provenance = interaction.kind === 'observe' && interaction.provenance
        return (
          <>
            {goals.length > 0 ? (
              /*
               * A progress list, not a set of inputs. Each row was a bordered box led by an empty
               * circle, which reads as a radio button and was clicked as one (report L2-11). A row
               * is now plain text with a mark that says what happened — a tick when the engine has
               * seen the step done, a dash when it has not — and the same fact in words.
               */
              <ul className={styles.goalList} data-step-goals aria-label="What to do">
                {goals.map((goal, index) => (
                  <li key={`${goal.type}-${index}`} data-met={goalsMetNow[index]}>
                    <span className={styles.goalMark} aria-hidden="true">
                      {goalsMetNow[index] ? <Check /> : null}
                    </span>
                    <span>{stageGoalLabel(goal)}</span>
                    <small>{goalsMetNow[index] ? 'done' : 'not yet done'}</small>
                  </li>
                ))}
              </ul>
            ) : null}
            {interaction.kind === 'observe' && lesson.runtime.comparison === 'ventricle-artery' ? (
              <VentricleArtery state={state} />
            ) : null}
            {wedgeQuestions.includes('plausibility') ? (
              <section
                className={styles.commitment}
                data-commitment={`${activeStep.id}:${WEDGE_PLAUSIBILITY_KEY}`}
                aria-label="Is the stored value plausible?"
              >
                <p className={styles.kicker}>Is the stored value plausible?</p>
                <HemodynamicsQuestionBlock
                  item={pawpPlausibilityCommitment}
                  {...questionProps(`${activeStep.id}:${WEDGE_PLAUSIBILITY_KEY}`, activeStep)}
                  frames={verdictFrames(pawpPlausibilityCommitment)}
                />
              </section>
            ) : null}
            {goals.some((goal) => goal.type === 'reassessed') ? (
              <div className={styles.returnCheck} data-reassess>
                <p>
                  <strong>Reassess.</strong> Read the corrected pressures and the series against a
                  patient who has not changed, as one set, before anything on the screen is believed
                  again.
                </p>
                <button
                  type="button"
                  className={shellStyles.nowSecondary}
                  disabled={state.reassessed}
                  onClick={() => dispatch({ type: 'REASSESS' })}
                >
                  {state.reassessed ? 'Reassessed' : 'Reassess the screen against the patient'}
                </button>
              </div>
            ) : null}
            {interaction.kind === 'simulator-task' &&
            goals.some((goal) => goal.type === 'check' && goal.id === PA_RETURN_CHECK) ? (
              <ReturnCheck
                state={state}
                onObserved={(episode) =>
                  dispatch({ type: 'VALIDATE_SIGNAL', check: `${PA_RETURN_CHECK}:${episode}` })
                }
              />
            ) : null}
            {wedgeQuestions.includes('return') ? (
              <>
                <ReturnCheck
                  state={state}
                  onObserved={(episode) =>
                    dispatch({ type: 'VALIDATE_SIGNAL', check: `${PA_RETURN_CHECK}:${episode}` })
                  }
                />
                <section
                  className={styles.commitment}
                  data-commitment={`${activeStep.id}:${WEDGE_RETURN_KEY}`}
                  aria-label="And if it had not come back?"
                >
                  <p className={styles.kicker}>And if it had not come back?</p>
                  <HemodynamicsQuestionBlock
                    item={pawpRecoveryCommitment}
                    {...questionProps(`${activeStep.id}:${WEDGE_RETURN_KEY}`, activeStep)}
                    frames={verdictFrames(pawpRecoveryCommitment)}
                  />
                </section>
              </>
            ) : null}
            {provenance ? (
              <ProvenanceQuestion
                onResolved={() =>
                  setCommitments((current) =>
                    current.provenanceResolved ? current : { ...current, provenanceResolved: true },
                  )
                }
              />
            ) : null}
          </>
        )
      }
      case 'explain': {
        const round = interaction.round
        const predictionStep = lesson.steps.find(
          (s) => s.interaction.kind === 'prediction' && s.interaction.round === round,
        )
        const predictionItem =
          predictionStep && predictionStep.interaction.kind === 'prediction'
            ? predictionStep.interaction.item
            : undefined
        const chosenId = predictionStep ? commitments.choices[predictionStep.id] : undefined
        const before = snapshots[`before:${round}`]
        const after = snapshots[`after:${round}`]
        return (
          <>
            {/*
              The prediction's reasoning, again, in full: the verdict when the learner answered,
              and the explanation when they moved on without answering. Several Explain
              instructions begin "Read the reasoning", so the reasoning comes first either way.
            */}
            {predictionItem ? (
              <div data-explain-recap={chosenId ? 'answered' : 'not-answered'}>
                {chosenId ? (
                  <AnswerVerdict
                    item={predictionItem}
                    choiceId={chosenId}
                    outcome="stated"
                    timing="immediate-after-commit"
                    theme="dark"
                    frames={verdictFrames(predictionItem)}
                  />
                ) : (
                  <HemodynamicsExplanation
                    item={predictionItem}
                    heading="The reasoning"
                    note="The question earlier in this section was not answered. Here is its reasoning; nothing is recorded."
                  />
                )}
              </div>
            ) : null}
            {lesson.runtime.comparison === 'ventricle-artery' ? (
              <VentricleArtery state={state} />
            ) : before && after && lesson.runtime.watch.length > 0 ? (
              <>
                {lesson.sectionId === 'pressure-system' ? (
                  <p className={styles.dockNote}>
                    These snapshots show PAC pressure estimates from the loaded fault and after
                    correction. The live monitor reads the latest displayed cardiac cycle and can
                    vary with respiration.
                  </p>
                ) : null}
                {round === 1 && lesson.runtime.transferWatch ? (
                  <p className={styles.dockNote} data-transfer-watch-note>
                    Model estimates of each line’s pressures before and after the arterial repair,
                    not the monitor’s last beat. The arterial rows are the line you repaired; the
                    pulmonary-artery and right-atrial rows are there to show what a repair of one
                    line leaves alone.
                  </p>
                ) : null}
                <BeforeAfter
                  before={before}
                  after={after}
                  watch={
                    round === 1 && lesson.runtime.transferWatch
                      ? lesson.runtime.transferWatch
                      : lesson.runtime.watch
                  }
                />
              </>
            ) : lesson.runtime.watch.length > 0 ? (
              <p className={styles.dockNote} data-before-after-absent>
                There is no before-and-after table here because the hands-on step for this part was
                not done in this visit. Nothing was changed on the simulator to compare.
              </p>
            ) : null}
            {round === 0 ? <HemodynamicsStoryProblems sectionId={lesson.sectionId} /> : null}
          </>
        )
      }
      default:
        return null
    }
  })()

  /* ---------------------------------------------------------------- *
   * Panes
   * ---------------------------------------------------------------- */
  /*
   * Whether the docks can be operated, and the line on the simulator that says why not. Only looking
   * back pauses them; an unanswered question never does (HD-01). The monitor's own alarm
   * acknowledgement and the balloon's deflate stay live throughout.
   */
  const controlsEnabled = !lookingBack
  const pausedReason = lookingBack
    ? 'The controls are paused while you look back at an earlier step. Return to the live step to take them.'
    : undefined
  // A question may keep its own case-specific reasoning folded until the learner checks an answer or
  // opens the explanation. Nothing else — no other step, source or teaching block — waits on it.
  const revealOpen =
    interaction.kind !== 'prediction' ||
    commitments.choices[activeStep.id] !== undefined ||
    commitments.explanationsShown.includes(activeStep.id)

  const extraSurface: ReactNode = (() => {
    switch (interaction.kind) {
      case 'component-identification':
        return (
          <AtrialComponentActivity
            key={activeStep.id}
            selections={{
              guided: commitments.componentSelections[`${activeStep.id}:guided`],
              independent: commitments.componentSelections[`${activeStep.id}:independent`],
            }}
            onChange={(numbering, selections) =>
              setCommitments((current) => ({
                ...current,
                componentSelections: {
                  ...current.componentSelections,
                  [`${activeStep.id}:${numbering}`]: selections,
                },
              }))
            }
            enabled={controlsEnabled}
          />
        )
      case 'provenance-drill':
        return (
          <div className={styles.surfaceCard} data-surface="provenance-drill">
            <DerivedProvenanceDrill
              separated={derivedSeparated}
              onSeparated={() => setDerivedSeparated(true)}
            />
          </div>
        )
      case 'derived-workbench':
        return (
          <div className={styles.surfaceCard} data-surface="derived-workbench">
            <DerivedEpisodeWorkbench
              focused
              dispatch={dispatch}
              checks={state.signalValidationChecks}
              disagreementPreserved={derivedDisagreementPreserved}
              onDisagreementPreserved={() => setDerivedDisagreementPreserved(true)}
              thresholdContextResolved={derivedThresholdResolved}
              onThresholdContextResolved={() => setDerivedThresholdResolved(true)}
            />
          </div>
        )
      case 'derived-transfer':
        return (
          <div className={styles.surfaceCard} data-surface="derived-transfer">
            <DerivedTransferComparison />
          </div>
        )
      case 'disagreement':
        return (
          <div className={styles.surfaceCard} data-surface="disagreement">
            <CardiacOutputDisagreementLab progressive />
          </div>
        )
      default:
        return null
    }
  })()

  const simulator = (
    <HemodynamicsSimulatorPane
      stepKey={activeStep.id}
      state={state}
      dispatch={dispatch}
      surface={activeStep.surface}
      anatomy={activeStep.anatomy}
      flushLine={activeStep.flushLine}
      controlsEnabled={controlsEnabled}
      pausedReason={pausedReason}
      chamberLabel={tipVisible ? 'shown' : 'withheld'}
      stops={stops}
      mapCaption={mapCaption}
      mapAnswer={mapAnswer}
      tipVisible={tipVisible}
      requireFreshObservation={lesson.sectionId === 'pressure-system'}
      recognitionRecord={recognitionRecord}
      onRecognitionRecord={setRecognitionRecord}
      referenceLabel={
        lesson.sectionId === 'why-measure'
          ? 'Separate reference patient · the text vignette is the question'
          : undefined
      }
      presentation={presentation}
      baseline={taskBaselines[activeStep.id]}
      onResetDemonstration={
        activeStep.entryState && interaction.kind === 'read' && !lookingBack
          ? () => load(activeStep.entryState!())
          : undefined
      }
    >
      {extraSurface ? (
        <fieldset className={flowStyles.surfaceFieldset} disabled={!controlsEnabled}>
          {extraSurface}
        </fieldset>
      ) : null}
    </HemodynamicsSimulatorPane>
  )

  const teaching = (
    <StageTeachingScope
      value={{
        phase: activeStep.phase,
        predictionCommitted: revealOpen,
        stepId: activeStep.id,
      }}
    >
      <HemodynamicsTeachingColumn
        lesson={lesson}
        step={activeStep}
        stops={walkStop ? [walkStop] : activeStep.stops}
        provenanceResolved={commitments.provenanceResolved}
        state={state}
        flow
      />
    </StageTeachingScope>
  )

  /*
   * The visual column: the simulator, when this step draws one, and the question's tracing. A case
   * (its own monitor and workspace) and a reading part have none, and neither does a step whose
   * simulator would be empty; those are one column.
   */
  const readingOnly = onCaseStep || readingPart !== undefined
  const simulatorShown =
    !readingOnly &&
    simulatorPaneShows({
      presentation,
      surface: activeStep.surface,
      state,
      baseline: taskBaselines[activeStep.id],
      hasWorkbench: extraSurface !== null,
    })
  /*
   * The section's drawing, where the step names one (`presentation.figure`). On a question that
   * has not been answered the catheter's parts keep their names and hold back what each measures.
   * A reading part keeps the drawing beside it; a case has its own screen.
   */
  const figureAnswered =
    interaction.kind === 'sort' ? Boolean(commitments.sort) || commitments.sortShown : revealOpen
  const figureShown = !onCaseStep && sectionFigureShows(presentation.figure, state)
  const sectionFigure = figureShown ? (
    <div className={flowStyles.sectionFigure} data-section-figure={presentation.figure}>
      <HemodynamicsSectionFigureView
        figure={presentation.figure}
        state={state}
        answered={figureAnswered}
        derived={
          presentation.figure === 'derived-value'
            ? {
                metricId: derivedFigureMetricId(activeStep.phase, readingPart),
                // Numbers only beside the page that reads the same worked episode.
                episodeId: readingPart?.startsWith('metric:')
                  ? comparisonEpisode
                    ? DERIVED_READING_COMPARISON_EPISODE_ID
                    : DERIVED_READING_EPISODE_ID
                  : undefined,
              }
            : undefined
        }
        // Numbers only beside the page that reads the same episode.
        fickEpisodeId={readingPart?.startsWith('fick:') ? readingPart.slice(5) : undefined}
      />
    </div>
  ) : null
  // The walk's reference tracing goes under the catheter map: where the tip is, then what it shows.
  const figureUnderSimulator = presentation.figure === 'normal-reference'
  const visual =
    sectionFigure || (!readingOnly && (simulatorShown || questionFigure)) ? (
      <>
        {figureUnderSimulator ? null : sectionFigure}
        {!readingOnly && simulatorShown ? simulator : null}
        {!readingOnly ? questionFigure : null}
        {figureUnderSimulator ? sectionFigure : null}
      </>
    ) : null

  const sources = (
    <footer className={flowStyles.references}>
      <StageSourcesFooter
        count={stageSources.evidenceIds.length}
        label="Sources for this section"
        claimsVisible={revealOpen}
      >
        <HemodynamicsSourceList records={stageSources.records} claimsVisible={revealOpen} />
      </StageSourcesFooter>
    </footer>
  )

  /*
   * The text column: the task card (the teaching, then the question or the next move — teaching
   * first, as every section reads), the section's purpose and task list, and — in the desktop
   * workspace, where the page does not scroll — the sources, one line that opens in place. Always
   * ahead of the visual: on its left, or above it. Below the workspace the sources end the page.
   */
  /*
   * Required only: the policy's sentence is on screen once. On the task card it is the reason the
   * way on is waiting, or it stands where the walk's or the case's skip was. When the card has no
   * need of it and tasks ahead are held, it is printed under the task list instead.
   */
  const walkNoticeShown =
    everyStepRequired &&
    !lookingBack &&
    !readingPart &&
    interaction.kind === 'walk' &&
    !commitments.walkDone &&
    walkStop !== null
  const noticeOnCard =
    everyStepRequired &&
    (walkNoticeShown ||
      nowModel.status === stepPolicy.notice ||
      (!hold &&
        nowModel.primary?.disabled === true &&
        nowModel.primary.disabledReason === stepPolicy.notice))
  const listNoticeShown =
    everyStepRequired &&
    !noticeOnCard &&
    lesson.steps.some((_, index) => index !== activeIndex && forwardBlocked(index))
  const policyNoticeElementShown = walkNoticeShown || listNoticeShown

  const textColumn = (
    <>
      <div ref={nowFocusRef} tabIndex={-1} data-now-focus>
        <NowCard
          model={
            hold && nowModel.primary
              ? {
                  ...nowModel,
                  primary: {
                    ...nowModel.primary,
                    disabled: true,
                    disabledReason: `${hold.state} ${hold.recovery}`,
                  },
                }
              : nowModel
          }
        >
          <div className={flowStyles.taskContent} data-flow-reading={readingPart}>
            {onCaseStep ? (
              runningCaseId ? (
                // The case keeps its own pacing inside: what the policy asks of it is its end.
                <StepWorkContext.Provider value={OPEN_STEP_WORK}>
                  <HemodynamicCaseActivity
                    key={runningCaseId}
                    caseId={runningCaseId}
                    mode="practice"
                    locale={locale}
                    embedded={{
                      sectionId: lesson.sectionId,
                      sectionTitle: lesson.title,
                      sectionNumber: lesson.index + 1,
                      relation:
                        interaction.kind === 'case' && runningCaseId !== interaction.caseId
                          ? 'second-case'
                          : 'last-task',
                      onReturnToSection:
                        everyStepRequired && !finished ? leaveCaseUnfinished : closeCase,
                      onCaseFinished: caseRunToEnd,
                    }}
                  />
                </StepWorkContext.Provider>
              ) : null
            ) : readingPart ? (
              <FlowPrerequisite
                key={readingPart}
                part={readingPart}
                state={state}
                figureBeside={figureShown}
                comparisonEpisode={comparisonEpisode}
                onComparisonEpisode={(on) =>
                  setComparisonEpisodeFor(on ? `${activeStep.id}:${readingPart}` : null)
                }
              />
            ) : (
              <>
                {presentation.kind === 'case' && activeIndex === 0 ? (
                  <section className={flowStyles.caseBrief} aria-label="Patient brief">
                    <h3>Patient brief</h3>
                    <p>{hemodynamicCaseById.get('HD-08')!.presentation}</p>
                    <p>
                      Review the available pressure signals and acquisition records before selecting
                      a measurement or intervention. Values are simulated; unmeasured physiology is
                      not an observed finding.
                    </p>
                  </section>
                ) : null}
                {teaching}
                {nowBody}
              </>
            )}
          </div>
        </NowCard>
      </div>
      {activeIndex === 0 ? (
        <p className={styles.dockNote}>
          Reload or Restart section returns to the first step. The sections you opened or marked
          reviewed stay on this device; answers, actions and the live patient are not saved.
        </p>
      ) : null}
      {activeIndex === 0 ? (
        <details className={stageStyles.objectives} data-stage-objectives>
          <summary>What this section is for</summary>
          <p>{lesson.spec.objective}</p>
          <p>
            <strong>One new idea:</strong> {lesson.spec.newConcept}
          </p>
        </details>
      ) : null}
      <details className={flowStyles.taskMap}>
        <summary>
          {everyStepRequired ? 'Tasks in this section' : 'Tasks in this section · open any task'}
        </summary>
        <ol data-step-list>
          {lesson.steps.map((step, index) => {
            const rowState =
              index === activeIndex
                ? 'current'
                : performedIds.has(step.id)
                  ? 'done'
                  : stepAnswered(step, commitments)
                    ? 'answered'
                    : index <= commitments.confirmed
                      ? 'passed'
                      : 'upcoming'
            const suffix =
              rowState === 'done'
                ? ' · done'
                : rowState === 'answered'
                  ? ' · answered'
                  : rowState === 'passed'
                    ? ' · moved on'
                    : ''
            return (
              <li key={step.id} data-step-state={rowState}>
                <button
                  type="button"
                  aria-current={index === activeIndex ? 'step' : undefined}
                  disabled={
                    held || runningCaseId !== null || index === activeIndex || forwardBlocked(index)
                  }
                  aria-describedby={
                    forwardBlocked(index) && policyNoticeElementShown
                      ? STEP_POLICY_NOTICE_ID
                      : undefined
                  }
                  onClick={() => {
                    if (index < liveIndex) setViewIndex(index)
                    else if (index === liveIndex) returnToLive()
                    else moveTo(index)
                  }}
                >
                  {step.ordinal}. {step.title}
                  {suffix}
                </button>
              </li>
            )
          })}
        </ol>
        {listNoticeShown ? (
          <p id={STEP_POLICY_NOTICE_ID} className={styles.dockNote} data-step-policy-notice>
            {stepPolicy.notice}
          </p>
        ) : null}
      </details>
      {finished && !runningCaseId ? (
        <section
          ref={completionRef}
          tabIndex={-1}
          className={stageStyles.completion}
          role="status"
          aria-live="polite"
          data-stage-completion
        >
          <h3>Section finished</h3>
          <p data-reviewed-state={reviewed ? 'reviewed' : 'not-reviewed'}>
            {reviewed
              ? 'Marked reviewed on this device. Nothing about your answers is saved.'
              : 'Not marked reviewed.'}{' '}
            <button
              type="button"
              className={shellStyles.nowSecondary}
              data-reviewed-toggle
              onClick={() =>
                updateSelfPacedRecord((current) =>
                  withSectionReviewed(current, lesson.sectionId, !reviewed),
                )
              }
            >
              {reviewed ? 'Undo: not reviewed yet' : 'Mark as reviewed'}
            </button>
          </p>
          {secondCase ? (
            <p data-second-case={secondCase.caseId}>
              <button
                type="button"
                className={shellStyles.nowSecondary}
                disabled={held}
                onClick={() => openCase(secondCase.caseId)}
              >
                A second case on this mechanism: {secondCase.title}
              </button>
            </p>
          ) : null}
          {/*
            The course's hand-off (critical care plan, round 3): the last section says where its
            readings are used next. Not offered while a simulation is held, like the buttons below.
          */}
          {!nextSection && !held ? (
            <p data-next-module={HEMODYNAMICS_NEXT_MODULE.href}>
              {HEMODYNAMICS_NEXT_MODULE.line}{' '}
              <Link className={styles.moduleLink} href={HEMODYNAMICS_NEXT_MODULE.href}>
                Open {HEMODYNAMICS_NEXT_MODULE.moduleTitle}
              </Link>
            </p>
          ) : null}
          <div className={stageStyles.completionActions}>
            {nextSection ? (
              <button
                type="button"
                className={shellStyles.nowPrimary}
                data-next-section={nextSection.id}
                disabled={held}
                onClick={() => goToSection(nextSection.id)}
              >
                Continue to the next section: {nextSection.title}
                <ArrowRight aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                className={shellStyles.nowPrimary}
                disabled={held}
                onClick={() => router.push(`${icuHemodynamicsNavBase}/assess`)}
              >
                Open the applied case
                <ArrowRight aria-hidden="true" />
              </button>
            )}
          </div>
        </section>
      ) : null}
      {workspace ? sources : null}
    </>
  )

  // The questions and practices of this section read the step policy from here (`stepWork`).
  const task = (
    <StepWorkContext.Provider value={stepWork}>
      <FlowContent kind={presentation.kind} teaching={textColumn} visual={visual ?? undefined} />
    </StepWorkContext.Provider>
  )

  const header = (
    <SectionHeader
      breadcrumb={held ? undefined : { href: icuHemodynamicsNavBase, label: 'ICU Hemodynamics' }}
      kicker={`Section ${lesson.index + 1} of ${lesson.total} · ${lesson.minutes} min`}
      title={lesson.title}
      sectionsControl={
        <SectionsDrawer
          pathway={hemodynamicsPathway}
          activeSectionId={sectionId}
          position={`${lesson.index + 1} of ${lesson.total}`}
          label="ICU hemodynamics pathway"
          onSelect={goToSection}
        />
      }
      helpRef={helpButtonRef}
      onHelp={() => setHelpOpen(true)}
      onRestart={onRestart}
      restartLabel={held ? 'Abandon this simulation and restart the section' : 'Restart section'}
      // A held simulation must come down before the learner leaves the section, as for Save & exit.
      onRestartCourse={held ? undefined : restartCourse}
      saveAndExitHref={held ? undefined : icuHemodynamicsNavBase}
    />
  )

  const helpDialog = (
    <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusTo={helpButtonRef}>
      <p className={shellStyles.kicker}>{stepPosition}</p>
      <p>
        <strong>{activeStep.title}</strong>
      </p>
      <p>{activeStep.instruction}</p>
      {activeStep.rationale ? <p>{activeStep.rationale}</p> : null}
      {everyStepRequired ? (
        <p>{stepPolicy.notice}</p>
      ) : (
        <p>
          Every task in this section is optional: open any of them from Tasks in this section, and
          continue without answering or acting whenever you like.
        </p>
      )}
      {showWhereAction ? (
        <button
          type="button"
          className={shellStyles.nowSecondary}
          onClick={() => {
            setHelpOpen(false)
            showWhere()
          }}
        >
          <LocateFixed aria-hidden="true" /> Show me where
        </button>
      ) : null}
    </HelpDialog>
  )

  return (
    <IcuHemodynamicsModuleFrameV2
      locale={locale}
      activeHref={`${icuHemodynamicsNavBase}/learn`}
      activityMode
      documentFlow
      desktopWorkspace
    >
      <HemodynamicsTaskDrafts taskId={activeStep.id}>
        <StageSourcesScope>
          <div
            className={`${shellStyles.shell} ${flowStyles.flow}`}
            data-lesson-shell
            data-critical-care-activity-shell="true"
            data-stage={activeStep.id}
            data-presentation={presentation.kind}
            aria-label="Guided ICU hemodynamics section"
          >
            <header className={shellStyles.header}>{header}</header>
            {hold ? (
              <aside className={flowStyles.safety} role="status" data-catheter-hold={hold.reason}>
                <p data-catheter-hold-state>
                  <strong>{hold.state}</strong>{' '}
                  <span>
                    Moving on, changing section and Save &amp; exit wait for it, because none of
                    them would end it. Restarting the section is offered as an abandon instead.
                  </span>
                </p>
                <p data-catheter-hold-recovery>{hold.recovery}</p>
                <div className={stageStyles.completionActions}>
                  {hold.controlKey ? (
                    <button
                      type="button"
                      className={shellStyles.nowSecondary}
                      data-catheter-hold-locate
                      onClick={() =>
                        setSpotlight((current) => ({
                          stepId: activeStep.id,
                          key: hold.controlKey!,
                          count: current?.stepId === activeStep.id ? current.count + 1 : 1,
                        }))
                      }
                    >
                      <LocateFixed aria-hidden="true" /> Show me that control
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={shellStyles.nowSecondary}
                    data-catheter-hold-abandon
                    onClick={onRestart}
                  >
                    Abandon this simulation and restart the section
                  </button>
                </div>
                <p data-catheter-hold-abandon-note>
                  Abandoning resets this section&apos;s simulated patient and clears what you
                  answered here. It is not a float, a confirmed artery, a deflation you performed or
                  a completed skill, and it records none of those. The sections you have opened or
                  marked reviewed are untouched.
                </p>
              </aside>
            ) : null}
            <div
              className={flowStyles.activity}
              data-single-column={visual ? undefined : onCaseStep ? 'case' : 'reading'}
            >
              {task}
            </div>
            {workspace ? null : sources}
            {helpDialog}
          </div>
        </StageSourcesScope>
      </HemodynamicsTaskDrafts>
    </IcuHemodynamicsModuleFrameV2>
  )
}

/* ------------------------------------------------------------------ *
 * Pieces
 * ------------------------------------------------------------------ */

/**
 * The last step of a wedge: say, yourself, whether the artery came back.
 *
 * Before HD-PRE-REVIEW-01 this offered one button, "The artery is back", enabled from the moment
 * the tip was in a confirmed artery — which is before any balloon has gone up. The step the module
 * calls the one that gets skipped was therefore a click-through, and a click taken in an earlier
 * task satisfied a later wedge (report L6-05, Figure 32).
 *
 * Three things changed and nothing else. The control belongs to the occlusion that has just been
 * released, so it says so until there is one. Both answers are offered, because "it has not come
 * back" is the answer the sequence exists to be able to give. And an answer is checked against what
 * the simulation is actually showing rather than accepted as proof: only an observation the current
 * tracing supports records the check, a mistaken reading gets the reason and another look, and the
 * persistent-occlusion branch shows the authored response for that outcome — which stops, does not
 * flush or manipulate, and escalates. No complication is injected, no attempt is counted, and the
 * outcomes and the recovery question below stay readable whatever is answered.
 */
function ReturnCheck({
  state,
  onObserved,
}: {
  readonly state: HemodynamicSimulationState
  readonly onObserved: (episode: string) => void
}) {
  /*
   * The answer is held with the occlusion it was given about.
   *
   * It used to be a bare choice in React state, which outlived the episode: a second occlusion
   * opened already showing the first one's answer and its "Recorded for this occlusion" line,
   * although the engine had correctly refused to carry the check itself over (sanity review of
   * HD-PRE-REVIEW-01, blocker 2). The episode key is the identity, so nothing here needs a second
   * source of truth — an answer whose episode is not the current one simply is not this episode's
   * answer.
   */
  const [answer, setAnswer] = useState<{
    readonly episode: string
    readonly choice: 'returned' | 'not-returned'
  } | null>(null)
  const episode = paReturnEpisodeKey(state)
  const returned = paWaveformReturned(state)
  const automatic = !occlusionReleasedByLearner(state)
  const choice = answer !== null && answer.episode === episode ? answer.choice : null
  const confirmed =
    episode !== null && state.signalValidationChecks.includes(`${PA_RETURN_CHECK}:${episode}`)
  const persistent = pawpRecoveryOutcomes.find((outcome) => !outcome.paWaveformReturned)!
  /*
   * Said whenever the simulation's own cutoff ended the occlusion. It belongs beside either
   * answer, because it is a fact about the release and not about the tracing: the observation can
   * be right while the deflation is still not the learner's.
   */
  const automaticNote = automatic
    ? ' The release itself was not yours: this simulation ended the occlusion at its own cutoff, so it is not recorded as a deflation you performed, and the step still asks for one.'
    : ''

  function answered(next: 'returned' | 'not-returned') {
    if (episode === null) return
    setAnswer({ episode, choice: next })
    if (next === 'returned' && returned) onObserved(episode)
  }

  return (
    <div className={styles.returnCheck} data-return-check data-return-episode={episode ?? 'none'}>
      <p>
        <strong>Has the pulmonary-artery tracing come back?</strong> Look at the monitor: the notch,
        the diastolic run-off, the pulsatility.
      </p>
      {episode === null ? (
        <p className={styles.dockNote} data-return-unavailable>
          {state.catheter.balloonInflated
            ? 'The balloon is still up. This question is about the tracing after it comes down.'
            : 'Nothing to answer yet: this question is about the tracing after an occlusion in this task has been released.'}
        </p>
      ) : (
        <div className={stageStyles.completionActions}>
          <button
            type="button"
            className={shellStyles.nowSecondary}
            data-return-answer="returned"
            aria-pressed={choice === 'returned'}
            onClick={() => answered('returned')}
          >
            {confirmed ? 'The artery is back — recorded' : 'The artery is back'}
          </button>
          <button
            type="button"
            className={shellStyles.nowSecondary}
            data-return-answer="not-returned"
            aria-pressed={choice === 'not-returned'}
            onClick={() => answered('not-returned')}
          >
            It has not come back
          </button>
        </div>
      )}
      {choice !== null && episode !== null ? (
        <p
          role="status"
          data-return-response={returned === (choice === 'returned') ? 'agrees' : 'differs'}
        >
          {choice === 'returned'
            ? returned
              ? `${
                  confirmed
                    ? 'Recorded for this occlusion:'
                    : 'Observed, and not yet recorded for this occlusion:'
                } pulsatility and the notch are back on the monitor, and the occlusion has ended at the vessel.${automaticNote}`
              : `Not recorded — the tracing does not support that yet. ${whyNotReturned(state)} Look again, and answer when the monitor agrees with you.`
            : returned
              ? `Look again: the tracing on the monitor has its systolic pulse, its diastolic run-off and its dicrotic notch back, which is the artery returning. Nothing is recorded either way.${automaticNote}`
              : `${persistent.whatItMeans} ${persistent.requiredResponse}`}
        </p>
      ) : null}
    </div>
  )
}

/**
 * Why the current tracing is not yet the artery returning, in the simulation's own terms.
 *
 * Only reasons about the tracing belong here. How the occlusion ended is a separate fact and is
 * said separately; it never makes a returned waveform read as absent (sanity blocker 1).
 */
function whyNotReturned(state: HemodynamicSimulationState): string {
  const catheter = state.catheter
  if (catheter.balloonInflated) return 'The balloon is still inflated.'
  if (catheter.targetPosition !== null) return 'The tip is still moving.'
  if (catheter.position !== 'pa')
    return `The tip is not in the pulmonary artery; it is at ${positionWords(catheter.position)}.`
  return 'The simulation does not show the artery back.'
}

/**
 * Which Fick result was measured: an optional question with its reasoning available before any
 * answer. Checking an answer or opening the reasoning opens the method model beside it; neither
 * requires the best-supported reading, and nothing is kept once the step changes.
 */
function ProvenanceQuestion({ onResolved }: { readonly onResolved: () => void }) {
  const [selected, setSelected] = useState<string | null>(null)
  const [checked, setChecked] = useState<string | null>(null)
  const [shown, setShown] = useState(false)
  // While a program asks for every step, the reasoning follows the learner's own reading.
  const { answerFirst, noteAnswered } = useStepWork()
  const choice = CARDIAC_OUTPUT_PROVENANCE_CHOICES.find((candidate) => candidate.id === checked)
  const best = CARDIAC_OUTPUT_PROVENANCE_CHOICES.find((candidate) => candidate.isDefensible)!
  return (
    <section
      className={styles.commitment}
      data-commitment="provenance"
      aria-label="Which result was measured?"
    >
      <p className={styles.kicker}>Which result was measured?</p>
      <fieldset
        className={stageStyles.choiceList}
        data-prediction-choices
        disabled={checked !== null}
      >
        <legend>
          Two Fick results are on record for the same patient in the same hour. One had oxygen
          uptake measured by expired-gas analysis over the sampling interval; the other used a
          substituted figure. Which statement describes them?
        </legend>
        {orderChoices('hd-provenance', CARDIAC_OUTPUT_PROVENANCE_CHOICES).map((candidate) => (
          <label
            key={candidate.id}
            className={stageStyles.choice}
            data-selected={selected === candidate.id}
          >
            <input
              type="radio"
              name="hd-provenance"
              value={candidate.id}
              checked={(checked ?? selected) === candidate.id}
              onChange={() => setSelected(candidate.id)}
            />
            <span>{candidate.label}</span>
          </label>
        ))}
      </fieldset>
      {choice ? (
        <p
          className={stageStyles.taskInstruction}
          data-provenance-outcome={choice.isDefensible ? 'correct' : 'not-correct'}
          role="status"
        >
          <strong>{choice.isDefensible ? 'Correct.' : 'Not correct.'}</strong> {choice.why}
          {choice.isDefensible ? '' : ` ${best.why}`}
        </p>
      ) : shown && !answerFirst ? (
        <p className={stageStyles.taskInstruction} data-provenance-outcome="shown" role="status">
          <strong>Shown without an answer.</strong> {best.label} {best.why}
        </p>
      ) : null}
      <div className={stageStyles.completionActions} data-question-actions>
        {checked ? (
          <button
            type="button"
            className={shellStyles.nowSecondary}
            data-question-try-again
            onClick={() => {
              setChecked(null)
              setSelected(null)
            }}
          >
            Try again
          </button>
        ) : (
          <>
            <button
              type="button"
              className={shellStyles.nowSecondary}
              data-question-check
              disabled={!selected}
              onClick={() => {
                if (!selected) return
                setChecked(selected)
                noteAnswered(PROVENANCE_PART)
                onResolved()
              }}
            >
              Check this reading
            </button>
            {answerFirst ? null : (
              <button
                type="button"
                className={shellStyles.nowSecondary}
                data-question-explanation-toggle
                aria-expanded={shown}
                onClick={() => {
                  setShown((current) => !current)
                  onResolved()
                }}
              >
                {shown ? 'Hide the reasoning' : 'Show the reasoning'}
              </button>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/**
 * The ventricle and the artery, side by side: the same peak, a floor that steps up, and a notch
 * that appears — read from the engine, which models no systolic gradient across the pulmonic
 * valve unless there is one.
 */
function VentricleArtery({ state }: { readonly state: HemodynamicSimulationState }) {
  const m = state.measurements
  const rows: readonly { readonly label: string; readonly rv: string; readonly pa: string }[] = [
    { label: 'Systolic peak (mmHg)', rv: String(m.rvSystolicMmHg), pa: String(m.papSystolicMmHg) },
    {
      label: 'Diastolic floor (mmHg)',
      rv: String(m.rvDiastolicMmHg),
      pa: String(m.papDiastolicMmHg),
    },
    { label: 'Notch on the way down', rv: 'none', pa: 'present' },
    { label: 'Diastole', rv: 'dips low, then climbs', pa: 'runs off, never to the floor' },
  ]
  return (
    <table className={stageStyles.compareTable} data-ventricle-artery>
      <caption className={shellStyles.kicker}>The ventricle and the artery, side by side</caption>
      <thead>
        <tr>
          <th scope="col">Reading</th>
          <th scope="col">Right ventricle</th>
          <th scope="col">Pulmonary artery</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row">{row.label}</th>
            <td>{row.rv}</td>
            <td data-direction={row.rv === row.pa ? 'same' : 'changed'}>{row.pa}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function BeforeAfter({
  before,
  after,
  watch,
}: {
  readonly before: HemodynamicSimulationState
  readonly after: HemodynamicSimulationState
  readonly watch: readonly StageWatch[]
}) {
  return (
    <table className={stageStyles.compareTable} data-before-after>
      <caption className={shellStyles.kicker}>What actually changed</caption>
      <thead>
        <tr>
          <th scope="col">Reading</th>
          <th scope="col">Before</th>
          <th scope="col">After</th>
          <th scope="col">Change</th>
        </tr>
      </thead>
      <tbody>
        {watch.map((key) => {
          const meta = stageWatchLabels[key]
          const b = stageWatchValue(key, before)
          const a = stageWatchValue(key, after)
          const numeric = typeof a === 'number' && typeof b === 'number'
          // The change is taken between unrounded values and then shown at the table's precision,
          // so an offset reads as one change on every row (HD-PRE-REVIEW-02, report L2-14).
          const change = numeric ? a - b : null
          const direction = numeric
            ? Math.abs(a - b) < 0.5 * 10 ** -meta.digits
              ? 'same'
              : a > b
                ? 'up'
                : 'down'
            : a === b
              ? 'same'
              : 'changed'
          const format = (value: number | string | null) =>
            value === null ? '—' : typeof value === 'number' ? value.toFixed(meta.digits) : value
          return (
            <tr key={key}>
              <th scope="row">
                {meta.label}
                {meta.unit ? ` (${meta.unit})` : ''}
              </th>
              <td>{format(b)}</td>
              <td data-direction={direction}>{format(a)}</td>
              <td data-change>
                {change === null
                  ? '—'
                  : direction === 'same'
                    ? 'none'
                    : `${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(meta.digits)}`}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

/**
 * What an earlier step holds, said honestly: the actions only if the learner performed them, and a
 * plain line when they moved on without doing so. A check mark is never drawn for work not done.
 */
function recapLines(
  step: HemodynamicsStageStep,
  commitments: StageCommitments,
  performed: boolean,
  state: HemodynamicSimulationState,
): readonly { readonly text: string; readonly met: boolean }[] {
  switch (step.interaction.kind) {
    case 'walk':
      return performed
        ? step.interaction.stops.map((stopId) => ({ text: routeStop(stopId).title, met: true }))
        : [{ text: 'Moved on without finishing the walk.', met: false }]
    case 'sort':
      return commitments.sort
        ? [{ text: `${Object.keys(commitments.sort).length} questions placed.`, met: true }]
        : [{ text: 'Not sorted.', met: false }]
    case 'simulator-task':
    case 'observe':
      return performed
        ? step.interaction.goals.map((goal) => ({ text: stageGoalLabel(goal), met: true }))
        : [
            {
              text: 'Moved on without doing these actions. Nothing was recorded for them.',
              met: false,
            },
          ]
    case 'explain':
      return [{ text: `The tip: ${positionWords(state.catheter.position)}.`, met: false }]
    default:
      return (step.expectedResponse ?? []).map((text) => ({ text, met: false }))
  }
}

function StepRecap({
  step,
  commitments,
  performed,
  state,
}: {
  readonly step: HemodynamicsStageStep
  readonly commitments: StageCommitments
  readonly performed: boolean
  readonly state: HemodynamicSimulationState
}) {
  const lines = recapLines(step, commitments, performed, state)
  if (lines.length === 0) return null
  return (
    <ul className={styles.goalList} data-step-review>
      {lines.map((line) => (
        <li key={line.text} data-met={line.met}>
          <span className={styles.goalMark} aria-hidden="true">
            {line.met ? <Check /> : null}
          </span>
          <span>{line.text}</span>
        </li>
      ))}
    </ul>
  )
}
