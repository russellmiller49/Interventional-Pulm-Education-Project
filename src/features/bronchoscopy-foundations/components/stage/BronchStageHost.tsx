'use client'

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Check, Circle, LocateFixed } from 'lucide-react'

import type { ClinicalLearningItem } from '@/features/learning-module/activity'
import { AnswerVerdict } from '@/features/learning-module/components/AnswerVerdict'
import {
  firstPathwaySectionId,
  nextPathwaySection,
} from '@/features/learning-module/curriculum/types'
import { orderChoices } from '@/features/learning-module/stage/choiceOrder'
import { HelpDialog } from '@/features/learning-module/stage/HelpDialog'
import { type NowCardAction, type NowCardModel } from '@/features/learning-module/stage/NowCard'
import { SectionHeader } from '@/features/learning-module/stage/SectionHeader'
import { SectionsDrawer } from '@/features/learning-module/stage/SectionsDrawer'
import { StageSourcesFooter } from '@/features/learning-module/stage/StageSourcesFooter'
import { StageSourcesScope } from '@/features/learning-module/stage/StageSourcesScope'
import { StageTeachingScope } from '@/features/learning-module/stage/StageTeachingScope'
import shellStyles from '@/features/learning-module/stage/lesson-shell.module.css'
import stageStyles from '@/features/learning-module/stage/lesson-stage.module.css'
import {
  readStepsDone,
  recordStepsDone,
  recordUnitFinished,
  useStepPolicy,
} from '@/features/lms/step-policy'
import { Link, useRouter } from '@/i18n/navigation'

import { ScopePane } from '../scope/ScopePane'
import { goalHelp } from '../../engine/scope/goalHelp'
import {
  scopeControlId,
  type ScopeControlKey,
  type ScopeGoal,
  type ScopeViewSpec,
  type TreeAnswer,
} from '../scope/types'
import { microCasesForSection } from '../../content/microCases'
import { isBronchSectionId } from '../../content/sectionIds'
import {
  BENCH_APPROACH_DEPTH_MM,
  benchTargetObservation,
} from '../../engine/scope/scopeBenchTarget'
import {
  BRONCH_MODULE_ID,
  bronchSection,
  bronchoscopyFoundationsPathway,
  type BronchSectionId,
} from '../../content/pathway'
import { bronchSectionLinkTarget } from '../../content/pathwayResolver'
import {
  BRONCHOSCOPY_FOUNDATIONS_ASSESS_HREF,
  BRONCHOSCOPY_FOUNDATIONS_CLOSING_HREF,
  BRONCHOSCOPY_FOUNDATIONS_LEARN_HREF,
  BRONCHOSCOPY_FOUNDATIONS_NAV_BASE,
  bronchCaseLinkTarget,
} from '../../content/routes'
import { type BronchStageItem } from '../../content/stageItems'
import {
  bronchStageLesson,
  scopeViewOfStep,
  type BronchStageLesson,
  type BronchStageStep,
} from '../../content/stageLessons'
import { bronchStageSources } from '../../content/stageSources'
import { CAPSTONE_CASES } from '../../content/capstone'
import {
  availableSurveySnapshot,
  readBronchSelfPacedRecord,
  withReviewLater,
  withSectionOpened,
  withSectionReviewed,
  withSurveySnapshot,
  writeBronchSelfPacedRecord,
  type BronchSelfPacedRecord,
  clearBronchSectionPlaces,
  readBronchSectionPlace,
  writeBronchSectionPlace,
} from '../../engine/selfPacedProgress'
import { NEUTRAL_LOCATION_CAPTION, scopeLocationCaption } from '../../engine/scope/scopeCaption'
import type { ScopeCase } from '../../engine/scope/scopeCase'
import {
  scopeGoalClaim,
  scopeGoalsClaim,
  scopeGoalStatuses,
} from '../../engine/scope/scopeGoalEvaluation'
import {
  blockedGoalSentence,
  GOAL_CLAIM_TAG,
  GOAL_MODEL_LIMIT,
  goalListHeading,
  scopeDoneLead,
  scopeNowLine,
} from '../../engine/scope/goalPresentation'
import type { ScopeRuntimeState } from '../../engine/scope/scopeRuntime'
import {
  deriveStageProgress,
  ledgerCommitment,
  reportCommitment,
  scenarioCommitment,
  stepAttempted,
  stepWorkDone,
  doneStepIds,
  undoneStepCount,
  type BronchStageSession,
} from '../../engine/stageSession'
import { BronchoscopyFoundationsModuleFrame } from '../BronchoscopyFoundationsModuleFrame'
import { useBronchoscopyFoundationsRecord } from '../useBronchoscopyFoundationsRecord'
import styles from './bronch-stage.module.css'
import { BronchExplanation } from './BronchExplanation'
import { BronchFindControl } from './BronchFindControl'
import { BronchIdentifyControl } from './BronchIdentifyControl'
import { BronchLedgerControl } from './BronchLedgerControl'
import { BronchReportControl } from './BronchReportControl'
import { BronchScenarioControl } from './BronchScenarioControl'
import { BronchSequenceControl, initialSequenceOrder } from './BronchSequenceControl'
import { BronchSortControl } from './BronchSortControl'
import { BronchSourceList } from './BronchSourceList'
import { BronchCourseLayout } from './BronchCourseLayout'
import { BronchCourseTeaching } from './BronchCourseTeaching'
import { REWRITTEN_EXPLANATION_HEADING, REWRITTEN_VERDICT_FRAMES } from './verdictWords'
import { ConfiguredPolicies, NumberSourceNote } from '../LocalNotes'
import { useScopeDemonstration } from './useScopeDemonstration'
import { MapWorkspace } from './MapWorkspace'
import { MediaWorkspace } from './MediaWorkspace'
import { MonitorPanel } from './MonitorPanel'
import { loadStageScopeCase } from './scopeCaseLoader'
import { useBronchStageSession } from './useBronchStageSession'
import { inspectionReport } from '../../engine/inspectionReport'

/**
 * One section of the Bronchoscopy Foundations pathway on the lesson stage.
 *
 * The pane engine is the authority on the scope: a step's goals are predicates over its state and
 * the events since the step began. The host owns this session's answers — which choice was
 * checked, which set was placed, which frame a scenario is on — and the view around them: the step
 * the learner is looking at when it is not the live one, the choice not yet checked, which
 * explanations are open, and the Now card that makes every step one thing.
 *
 * Self-paced contract (BF-01): every question and activity is optional. The learner can open an
 * explanation before answering, try again, go back to the teaching, or continue without answering
 * or completing — and moving on never records that anything was done. Nothing about answers,
 * attempts or assistance is persisted. The only writes are to the self-paced record: the section
 * opened, the reviewed mark when the learner finishes (with undo), a review-later mark, and the
 * lower-airway survey when the learner actually met its goals.
 *
 * Step policy (owner decision 2026-11-29, `@/features/lms/step-policy`): a program may ask its
 * trainees to complete each step. While it does, the way on without doing a step is not offered,
 * Continue waits for the learner's own attempt (never for a keyed answer), an explanation that
 * states the answer opens after that attempt, and the program's notice stands where the way on
 * was. Under either policy the end of a section reports how many of its steps were not done in
 * this run: a count, with nothing about any answer.
 */
export function BronchStageHost({
  sectionId,
  locale = 'en',
}: {
  readonly sectionId: string
  readonly locale?: string
}) {
  const [restartCount, setRestartCount] = useState(0)
  return (
    <BronchStageSessionView
      key={`${sectionId}:${restartCount}`}
      sectionId={sectionId}
      locale={locale}
      onRestart={() => {
        // A restarted section opens at its first screen, on this visit and the next.
        writeBronchSectionPlace(sectionId, null)
        setRestartCount((count) => count + 1)
      }}
    />
  )
}

const DECISION_FRAMES = {
  best: 'That is the move to make first',
  'reasonable-but-incomplete': 'Defensible, but it leaves a step out',
  'incorrect-mechanism': 'That move answers a different problem',
} as const

function verdictFrames(item: ClinicalLearningItem) {
  return item.itemType === 'management-decision' ? DECISION_FRAMES : undefined
}

/** What the way on says for an activity that is not done; null where there is nothing to skip. */
function skipLabel(kind: BronchStageStep['interaction']['kind'], last: boolean): string | null {
  const verb = last ? 'Finish' : 'Continue'
  switch (kind) {
    case 'prediction':
      return `${verb} without answering`
    case 'sort':
    case 'identify':
    case 'sequence':
      return `${verb} without checking`
    case 'find':
    case 'ledger':
    case 'report':
    case 'scenario':
    case 'scope-task':
    case 'observe':
      return `${verb} without completing`
    default:
      return null
  }
}

const EXPLANATION_NOTE = 'Opened without an answer. Nothing is recorded; you can still answer.'

function firstScopeStart(view: ScopeViewSpec): boolean {
  return view.start.kind === 'bench'
}

function BronchStageSessionView({
  sectionId,
  locale,
  onRestart,
}: {
  readonly sectionId: string
  readonly locale: string
  readonly onRestart: () => void
}) {
  const router = useRouter()
  const stepPolicy = useStepPolicy(BRONCH_MODULE_ID)
  const [initialRecord] = useState(readBronchSelfPacedRecord)
  const lesson = useMemo(() => {
    const base = bronchStageLesson(sectionId as BronchStageLesson['sectionId'])
    return {
      ...base,
      steps: base.steps.map(
        (step): BronchStageStep =>
          step.course?.learnerRecord
            ? {
                ...step,
                interaction: {
                  kind: 'report',
                  report: inspectionReport({
                    inspectionSnapshot: availableSurveySnapshot(initialRecord),
                  }),
                },
              }
            : step,
      ),
    }
  }, [sectionId, initialRecord])
  const { session, dispatch } = useBronchStageSession(lesson)
  const nextSection = nextPathwaySection(bronchoscopyFoundationsPathway, sectionId)
  const stageSources = useMemo(() => bronchStageSources(lesson.sectionId), [lesson.sectionId])

  const [pendingChoice, setPendingChoice] = useState<Record<string, string>>({})
  const [sortDraft, setSortDraft] = useState<Record<string, string>>({})
  const [identifyDraft, setIdentifyDraft] = useState<Record<string, string>>({})
  const [sequenceDraft, setSequenceDraft] = useState<Record<string, readonly string[]>>({})
  const [explanationShown, setExplanationShown] = useState<Record<string, boolean>>({})
  // Each retry of a click-on-image set starts it again at its first image.
  const [findRound, setFindRound] = useState(0)
  // Which scenario frame's feedback is open, held here so the Now card can say what comes next.
  const [scenarioFeedback, setScenarioFeedback] = useState<{
    readonly stepId: string
    readonly frameId: string
  } | null>(null)
  const [viewIndex, setViewIndex] = useState<number | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  // "Show me where" is on for this step. Only that, and the control to put the focus on once, is
  // kept: what the help says and highlights is read from the current goals and scope state on
  // every render, so it cannot stay attached to a requirement the learner has since met.
  const [spotlight, setSpotlight] = useState<{
    readonly stepId: string
    readonly count: number
    readonly focusKey: ScopeControlKey
  } | null>(null)
  // Opening names on request (A30): the pane draws them; nothing is sent to the scope or recorded.
  const [referenceNames, setReferenceNames] = useState<{
    readonly stepId: string
    readonly on: boolean
    readonly used: boolean
  } | null>(null)
  const [scopeCase, setScopeCase] = useState<ScopeCase | null>(null)
  const [caseFailed, setCaseFailed] = useState(false)
  const [caseLoadGeneration, setCaseLoadGeneration] = useState(0)
  // Which steps' examples the learner has opened, so the button says Watch, then Replay.
  const [examplesWatched, setExamplesWatched] = useState<Record<string, boolean>>({})
  const [pilotHints, setPilotHints] = useState<Record<string, boolean>>({})
  const [storageFailed, setStorageFailed] = useState(false)
  const saveRecord = useCallback(
    (update: (record: BronchSelfPacedRecord) => BronchSelfPacedRecord) => {
      const current = readBronchSelfPacedRecord()
      const next = update(current)
      if (next === current) return
      const failed = !writeBronchSelfPacedRecord(next)
      queueMicrotask(() => setStorageFailed(failed))
    },
    [],
  )
  const goalHeadingId = useId()
  const stepGoalsId = useId()
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const nowFocusRef = useRef<HTMLDivElement>(null)
  const completionRecorded = useRef(false)
  const previousFocusStep = useRef<string | null>(null)

  const { commitments } = session
  const progress = deriveStageProgress(lesson, session)
  const liveIndex = progress.liveIndex
  const activeIndex = Math.max(0, Math.min(viewIndex ?? liveIndex, lesson.steps.length - 1))
  const activeStep = lesson.steps[activeIndex]
  const lookingBack = viewIndex !== null && viewIndex < liveIndex
  const isLastStep = activeIndex === lesson.steps.length - 1
  const predictionCommitted = progress.predictionCommitted
  const finished = commitments.finished
  const interaction = activeStep.interaction
  const workDone = stepWorkDone(lesson, activeStep, activeIndex, session)
  /** The learner's own attempt at this step, right or not: what a required step waits for. */
  const attempted = stepAttempted(lesson, activeStep, activeIndex, session)
  /**
   * Whether this step may show what its answer is. Always, at the learner's own pace; where each
   * step is required, once the learner has made their own attempt at it.
   */
  const revealOffered = stepPolicy.allowSkip || attempted
  const explanationOpen = explanationShown[activeStep.id] === true && revealOffered
  /*
   * The frame whose feedback the learner is reading after a keyed decision, before choosing
   * "Continue to the next observation" (fellow walkthrough A13). Only while this session actually
   * holds that decision and the case is not finished — a stale id after a restart opens nothing.
   */
  const scenarioFeedbackFrameId = (() => {
    if (interaction.kind !== 'scenario' || scenarioFeedback?.stepId !== activeStep.id) return null
    const commitment = scenarioCommitment(session, activeStep.id)
    return !commitment.done && commitment.lastChoices[scenarioFeedback.frameId] !== undefined
      ? scenarioFeedback.frameId
      : null
  })()
  const demonstration = useScopeDemonstration(activeStep, scopeCase)
  const hasDemonstration = !!(activeStep.learn?.demonstration ?? activeStep.course?.demonstration)
    ?.length
  /*
   * The controls do not wait for the example (owner feedback, 2026-11-03: a learner who went
   * straight to the controls found them dead behind "Try with guidance"). The learner's attempt is
   * the step's own scope state, which the example never touches (`useScopeDemonstration` plays on a
   * copy), so the first use of a control is simply the attempt's first move. "Try with guidance"
   * after the example starts the attempt again from a fresh scope, as before. Watching is optional.
   */
  const exampleWatched = examplesWatched[activeStep.id] === true

  /* ---------------------------------------------------------------- *
   * The case and the scope states
   * ---------------------------------------------------------------- */
  const needsCase = lesson.steps.some(
    (step) => step.workspace.kind === 'scope' || step.workspace.kind === 'map',
  )
  const profile = useMemo(() => {
    for (const step of lesson.steps) {
      const view = scopeViewOfStep(step)
      if (view) return view.profile
    }
    return 'adult-teaching-combined-left-basal-v1' as const
  }, [lesson.steps])

  useEffect(() => {
    if (!needsCase) return
    let cancelled = false
    loadStageScopeCase(profile).then(
      (loaded) => {
        if (!cancelled) setScopeCase(loaded)
      },
      () => {
        if (!cancelled) setCaseFailed(true)
      },
    )
    return () => {
      cancelled = true
    }
  }, [needsCase, profile, caseLoadGeneration])

  // The current authored task owns its workspace; reviewing it preserves its existing state.
  const paneStep = activeStep
  const paneView = scopeViewOfStep(paneStep)
  const paneState: ScopeRuntimeState | undefined = session.scope[paneStep.id]

  useEffect(() => {
    if (!paneView || session.scope[paneStep.id]) return
    if (!scopeCase && !firstScopeStart(paneView)) return
    dispatch({ type: 'SCOPE_INIT', stepId: paneStep.id, view: paneView, scopeCase })
  }, [dispatch, paneStep.id, paneView, scopeCase, session.scope])

  useEffect(() => {
    nowFocusRef.current?.focus({ preventScroll: true })
    if (previousFocusStep.current !== null)
      nowFocusRef.current?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
    previousFocusStep.current = activeStep.id
  }, [activeStep.id])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    url.searchParams.set('phase', activeStep.phase)
    window.history.replaceState(window.history.state, '', url)
  }, [activeStep.phase])

  useEffect(() => {
    saveRecord((record) => withSectionOpened(record, lesson.sectionId))
  }, [lesson.sectionId, saveRecord])

  // Return to the screen the learner had reached. The place is read once, when the section mounts,
  // and applied after mount, so the server's first screen and the browser's first render agree.
  // Each earlier screen is moved past, exactly as "continue without answering" does: nothing is
  // marked done, no answer comes back and the screen opens fresh.
  const [resumeStepId] = useState(() => readBronchSectionPlace(sectionId))
  const resumeIndex = Math.max(
    resumeStepId ? lesson.steps.findIndex((step) => step.id === resumeStepId) : 0,
    0,
  )
  const resumeStarted = useRef(false)
  useEffect(() => {
    if (resumeStarted.current) return
    resumeStarted.current = true
    for (let past = 0; past < resumeIndex; past++) dispatch({ type: 'SKIP_PAST', index: past })
  }, [resumeIndex, dispatch])

  // Keep the place: the screen the learner is on, once past the first. A finished section and a
  // section still on its first screen keep none, so they open at the start. Nothing is written
  // until the return above has landed.
  useEffect(() => {
    if (liveIndex < resumeIndex) return
    const place = !finished && liveIndex > 0 ? (lesson.steps[liveIndex]?.id ?? null) : null
    writeBronchSectionPlace(lesson.sectionId, place)
  }, [resumeIndex, finished, liveIndex, lesson])

  // The learning record keeps which steps were done across visits, so a section left part-way and
  // returned to can still end with every step done. Step ids only.
  const [earlierDone] = useState(() => readStepsDone(BRONCH_MODULE_ID, sectionId))
  useEffect(() => {
    recordStepsDone(BRONCH_MODULE_ID, lesson.sectionId, doneStepIds(lesson, session, resumeIndex))
  }, [lesson, session, resumeIndex])

  useEffect(() => {
    if (!finished || completionRecorded.current) return
    completionRecorded.current = true
    const surveyStep =
      lesson.sectionId === 'systematic-survey'
        ? lesson.steps.find((step) => step.interaction.kind === 'scope-task')
        : undefined
    // The survey is saved only when its goals were met on the learner's own controls.
    const surveyState =
      surveyStep && commitments.performedIds.includes(surveyStep.id)
        ? session.scope[surveyStep.id]
        : undefined
    saveRecord((record) => {
      const reviewed = withSectionReviewed(record, lesson.sectionId, true)
      return surveyState ? withSurveySnapshot(reviewed, surveyState.ledger) : reviewed
    })
    // What the learning record is told about the inside of a section: that it was finished, and
    // how many of its steps were not done, in this run or on an earlier visit.
    recordUnitFinished(BRONCH_MODULE_ID, lesson.sectionId, {
      undoneSteps: undoneStepCount(lesson, session, resumeIndex, earlierDone),
    })
  }, [finished, lesson, session, resumeIndex, earlierDone, commitments.performedIds, saveRecord])

  /* ---------------------------------------------------------------- *
   * Progression
   * ---------------------------------------------------------------- */
  const confirmThrough = useCallback(
    (index: number) => {
      dispatch({ type: 'CONFIRM_THROUGH', index })
      setViewIndex(null)
      setSpotlight(null)
    },
    [dispatch],
  )

  /** Moves on without doing the step; on the last step, finishes. Records nothing about the step. */
  function skipPast(index: number) {
    demonstration.stop()
    dispatch({ type: 'SKIP_PAST', index })
    if (index === lesson.steps.length - 1) dispatch({ type: 'FINISH' })
    setViewIndex(null)
    setSpotlight(null)
  }

  /**
   * Where each step is required: moves on from a step the learner attempted without reaching its
   * keyed end, so an answer that did not hold never keeps them there. On the last step, finishes.
   */
  function continueAttempted(index: number) {
    demonstration.stop()
    dispatch({ type: 'CONFIRM_ATTEMPTED', index })
    if (index === lesson.steps.length - 1) dispatch({ type: 'FINISH' })
    setViewIndex(null)
    setSpotlight(null)
  }

  function commitChoice(step: BronchStageStep) {
    if (step.interaction.kind !== 'prediction') return
    const choiceId = pendingChoice[step.id]
    if (!choiceId) return
    dispatch({ type: 'COMMIT_CHOICE', stepId: step.id, choiceId })
    setViewIndex(null)
  }

  function commitSort(step: BronchStageStep) {
    if (step.interaction.kind !== 'sort') return
    if (step.interaction.sort.rows.some((row) => !sortDraft[row.id])) return
    dispatch({ type: 'COMMIT_SORT', stepId: step.id, answers: { ...sortDraft } })
  }

  function commitIdentify(step: BronchStageStep) {
    if (step.interaction.kind !== 'identify') return
    if (step.interaction.identify.rows.some((row) => !identifyDraft[row.id])) return
    dispatch({ type: 'COMMIT_IDENTIFY', stepId: step.id, answers: { ...identifyDraft } })
  }

  function sequenceOrder(step: BronchStageStep): readonly string[] {
    if (step.interaction.kind !== 'sequence') return []
    return sequenceDraft[step.id] ?? initialSequenceOrder(step.interaction.sequence)
  }

  function commitSequence(step: BronchStageStep) {
    if (step.interaction.kind !== 'sequence') return
    dispatch({ type: 'COMMIT_SEQUENCE', stepId: step.id, order: sequenceOrder(step) })
  }

  function retryStep(step: BronchStageStep) {
    dispatch({ type: 'RETRY_STEP', stepId: step.id })
    if (step.interaction.kind === 'prediction')
      setPendingChoice((current) => ({ ...current, [step.id]: '' }))
    if (step.interaction.kind === 'find') setFindRound((round) => round + 1)
  }

  function toggleExplanation(stepId: string) {
    setExplanationShown((current) => ({ ...current, [stepId]: !current[stepId] }))
  }

  function goBack() {
    const target = activeIndex - 1
    if (target < 0 || target > commitments.confirmed) return
    setViewIndex(target)
    setSpotlight(null)
  }

  function returnToLive() {
    setViewIndex(null)
  }

  function goToSection(nextId: string) {
    if (nextId === sectionId) return
    router.push({ pathname: BRONCHOSCOPY_FOUNDATIONS_LEARN_HREF, query: { section: nextId } })
  }

  /** The course's first section, at its first task. In the first section it restarts it. */
  function restartCourse() {
    const firstId = firstPathwaySectionId(bronchoscopyFoundationsPathway)
    clearBronchSectionPlaces()
    if (firstId === sectionId) onRestart()
    else goToSection(firstId)
  }

  function finish() {
    dispatch({ type: 'CONFIRM_THROUGH', index: activeIndex })
    dispatch({ type: 'FINISH' })
  }

  function beginPilotAttempt() {
    if (!paneView) return
    demonstration.stop()
    dispatch({ type: 'SCOPE_RESET', stepId: activeStep.id, view: paneView, scopeCase })
    setSpotlight(null)
  }

  function watchExample() {
    setExamplesWatched((current) => ({ ...current, [activeStep.id]: true }))
    demonstration.start()
  }

  /** The nearest earlier teaching the learner has already been through, for "Review the teaching". */
  const teachingIndex = (() => {
    for (let index = Math.min(activeIndex - 1, commitments.confirmed); index >= 0; index -= 1) {
      const step = lesson.steps[index]
      if (step.activity === 'teaching' || step.activity === 'debrief') return index
    }
    return -1
  })()

  /* ---------------------------------------------------------------- *
   * The answer on the map, the goals, the spotlight
   * ---------------------------------------------------------------- */
  const treeItem =
    interaction.kind === 'prediction' && interaction.stage.choiceAirways ? interaction : null
  const treeCommittedId = treeItem ? commitments.choices[activeStep.id] : undefined
  const treeAnswer: TreeAnswer | undefined = treeItem
    ? {
        name: `bronch-tree-${activeStep.id}`,
        legend: treeItem.stage.item.stem,
        choices: orderChoices(treeItem.stage.item.id, treeItem.stage.item.choices).map(
          (choice) => ({
            id: choice.id,
            label: choice.label,
            airway: treeItem.stage.choiceAirways?.[choice.id] ?? null,
          }),
        ),
        selectedChoiceId: treeCommittedId ?? pendingChoice[activeStep.id] ?? null,
        committedChoiceId: treeCommittedId ?? null,
        correctChoiceIds:
          treeCommittedId !== undefined ? treeItem.stage.item.correctChoiceIds : undefined,
        onSelect: (choiceId) =>
          setPendingChoice((current) => ({ ...current, [activeStep.id]: choiceId })),
        disabled: treeCommittedId !== undefined || lookingBack,
        hint:
          treeCommittedId === undefined
            ? 'Choose the airway on the map, then check your answer below.'
            : undefined,
      }
    : undefined

  const goalInteraction =
    interaction.kind === 'scope-task' || interaction.kind === 'observe' ? interaction : null
  const goals: readonly ScopeGoal[] = goalInteraction ? goalInteraction.goals : []
  const activeScopeState = session.scope[activeStep.id]
  const goalStatuses = activeScopeState
    ? scopeGoalStatuses(goals, activeScopeState)
    : goals.map((goal) => ({ goal, met: false, claim: scopeGoalClaim(goal.test) }))
  const goalsMetNow = goalStatuses.map((status) => status.met)
  const goalsClaim = scopeGoalsClaim(goals)
  /** A rewritten section's goal card says what to do and when it is done, in plain words. */
  const plainGoals = lesson.section.authoringContract === 2
  /** Where the tip is now, so a met goal is never read as a statement about the present view. */
  const liveLocationLine =
    goals.length > 0 && activeScopeState ? scopeNowLine(activeScopeState) : null
  // "Show me where" for the goal the learner is on: its first requirement not yet met, read against
  // where the tip is now (A30). Advice only; nothing here is dispatched.
  const firstUnmetHelp = (() => {
    const index = goalsMetNow.findIndex((met) => !met)
    if (index < 0 || !goalInteraction || activeStep.learn || !activeScopeState) return null
    const help = goalHelp(goals[index].test, activeScopeState, goalInteraction.view, scopeCase)
    return help?.control && goalInteraction.view.controls.includes(help.control) ? help : null
  })()
  const firstUnmetKey = firstUnmetHelp?.control ?? null
  // What the pane shows while help is on: the help for the requirement the learner is on now. A
  // goal met since the request, a move that changes the useful control, or the last goal being
  // met all change this without another request; with nothing left to help with it is null.
  const helpNow = spotlight?.stepId === activeStep.id ? firstUnmetHelp : null

  // The focus moves once, when the learner asks. It never follows a later change of advice: that
  // would take the keyboard from the control in use and hand its next key to a different one.
  useEffect(() => {
    if (!spotlight) return
    const timer = window.setTimeout(() => {
      const control = document.getElementById(scopeControlId(spotlight.focusKey))
      if (!control) return
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      control.focus({ preventScroll: true })
      control.scrollIntoView?.({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' })
    }, 0)
    return () => window.clearTimeout(timer)
  }, [spotlight])

  function showWhere() {
    const focusKey = firstUnmetHelp?.control
    if (!focusKey) return
    setSpotlight((current) => ({
      stepId: activeStep.id,
      count: current?.stepId === activeStep.id ? current.count + 1 : 1,
      focusKey,
    }))
  }
  // Offered only where the step has no in-view labels of its own, and never while the engine is
  // withholding labels until the learner identifies the view (the unfamiliar-clear script).
  const referenceNamesOffered =
    goalInteraction !== null &&
    goals.length > 0 &&
    !treeItem &&
    goalInteraction.view.mode === 'guided-walk' &&
    // A naming record asks for the names; it does not also hand them out.
    goalInteraction.view.ledger?.naming !== true &&
    !goalInteraction.view.controls.includes('branchLabels') &&
    activeScopeState?.inputs.branchLabels !== true &&
    activeScopeState?.script?.phase !== 'unidentified'
  const referenceNamesNow =
    referenceNames?.stepId === activeStep.id ? referenceNames : { on: false, used: false }

  /* ---------------------------------------------------------------- *
   * The Now card
   * ---------------------------------------------------------------- */
  const chunkIds = [...new Set(lesson.steps.map((step) => step.course?.id ?? step.id))]
  const stepPosition = `Part ${chunkIds.indexOf(activeStep.course!.id) + 1} of ${chunkIds.length} · ${activeStep.course!.title}`
  const lookInLine = undefined
  const previousStep = activeIndex > 0 ? lesson.steps[activeIndex - 1] : undefined
  const canGoBack =
    previousStep !== undefined && activeIndex - 1 <= commitments.confirmed && !finished
  const showWhereAction =
    firstUnmetKey && !workDone && !lookingBack
      ? {
          label: spotlight?.stepId === activeStep.id ? 'Highlight it again' : 'Show me where',
          onActivate: showWhere,
          icon: <LocateFixed aria-hidden="true" />,
        }
      : undefined
  const continueAction = {
    label: 'Continue',
    onActivate: () => confirmThrough(activeIndex),
    icon: <ArrowRight aria-hidden="true" />,
  }
  const finishAction = {
    label: 'Finish the section',
    onActivate: finish,
    icon: <ArrowRight aria-hidden="true" />,
  }
  const skipText = skipLabel(interaction.kind, isLastStep)
  /** This step has work the learner has not done, and is the one they are on. */
  const wayOnWithheld = !!skipText && !workDone && !lookingBack && !finished
  const skipAction: NowCardAction | undefined =
    wayOnWithheld && stepPolicy.allowSkip
      ? { label: skipText, onActivate: () => skipPast(activeIndex) }
      : undefined
  // Where each step is required the program's notice stands where the way on was, until the
  // learner has made their own attempt at the step.
  const policyNotice =
    wayOnWithheld && !stepPolicy.allowSkip && !attempted ? stepPolicy.notice : null
  const goalsReason = stepPolicy.allowSkip
    ? 'Continue opens once the goals are met. You can also continue without completing them.'
    : 'Continue opens once the goals are met.'
  /**
   * Where each step is required, the way on from an accounting card, a report or a case: held
   * until the learner has answered, then open whether or not the answer held.
   */
  const requiredContinue: NowCardAction = {
    label: isLastStep ? 'Finish the section' : 'Continue',
    onActivate: () => continueAttempted(activeIndex),
    icon: <ArrowRight aria-hidden="true" />,
    disabled: !attempted,
  }

  const nowModel: NowCardModel = (() => {
    const base: NowCardModel = {
      kicker: stepPosition,
      heading: activeStep.title,
      body: activeStep.instruction,
      where: lookInLine,
      why: activeStep.rationale,
      ...(canGoBack && previousStep
        ? {
            back: {
              label: 'Back',
              onActivate: goBack,
            },
          }
        : {}),
    }
    if (lookingBack) {
      return {
        ...base,
        status:
          'You are looking back at an earlier step. Your current activity and this session’s answers are kept while you review.',
        primary: {
          label: 'Return to the current task',
          onActivate: returnToLive,
          icon: <ArrowRight aria-hidden="true" />,
        },
      }
    }
    if (finished && isLastStep) {
      return { ...base, status: 'You have reached the end of this section.' }
    }
    switch (interaction.kind) {
      case 'read':
        return {
          ...base,
          primary: { label: activeStep.actionLabel, onActivate: () => confirmThrough(activeIndex) },
        }
      case 'prediction': {
        const committed = commitments.choices[activeStep.id] !== undefined
        if (committed)
          return {
            ...base,
            primary: isLastStep ? finishAction : continueAction,
            secondary: { label: 'Try this check again', onActivate: () => retryStep(activeStep) },
          }
        return {
          ...base,
          primary: {
            label: activeStep.actionLabel,
            onActivate: () => commitChoice(activeStep),
            disabled: !pendingChoice[activeStep.id],
            disabledReason: interaction.stage.choiceAirways
              ? 'Choose an airway on the airway map to check your answer.'
              : 'Choose one option to check your answer.',
          },
        }
      }
      case 'sort': {
        if (commitments.sorts[activeStep.id])
          return {
            ...base,
            primary: continueAction,
            secondary: { label: 'Try the set again', onActivate: () => retryStep(activeStep) },
          }
        const remaining = interaction.sort.rows.filter((row) => !sortDraft[row.id]).length
        return {
          ...base,
          primary: {
            label: activeStep.actionLabel,
            onActivate: () => commitSort(activeStep),
            disabled: remaining > 0,
            disabledReason: `${remaining} of ${interaction.sort.rows.length} still to place before checking.`,
          },
        }
      }
      case 'identify': {
        if (commitments.identifies[activeStep.id])
          return {
            ...base,
            primary: continueAction,
            secondary: { label: 'Try the names again', onActivate: () => retryStep(activeStep) },
          }
        const remaining = interaction.identify.rows.filter((row) => !identifyDraft[row.id]).length
        return {
          ...base,
          primary: {
            label: activeStep.actionLabel,
            onActivate: () => commitIdentify(activeStep),
            disabled: remaining > 0,
            disabledReason: `${remaining} of ${interaction.identify.rows.length} still to name before checking.`,
          },
        }
      }
      case 'find': {
        const answered = commitments.finds[activeStep.id] ?? {}
        const remaining = interaction.find.rows.filter((row) => !answered[row.id]).length
        if (remaining === 0)
          return {
            ...base,
            primary: isLastStep ? finishAction : continueAction,
            secondary: { label: 'Try the images again', onActivate: () => retryStep(activeStep) },
          }
        return {
          ...base,
          primary: {
            ...continueAction,
            disabled: true,
            disabledReason: `${remaining} of ${interaction.find.rows.length} images still to answer.`,
          },
        }
      }
      case 'sequence':
        if (commitments.sequences[activeStep.id])
          return {
            ...base,
            primary: continueAction,
            secondary: { label: 'Try the order again', onActivate: () => retryStep(activeStep) },
          }
        return {
          ...base,
          primary: { label: activeStep.actionLabel, onActivate: () => commitSequence(activeStep) },
        }
      case 'ledger':
        if (workDone)
          return {
            ...base,
            status: 'Done. The record allows that statement.',
            primary: continueAction,
          }
        if (!stepPolicy.allowSkip)
          return {
            ...base,
            status: attempted
              ? 'Choose another statement and check it, open the worked arithmetic, or continue.'
              : 'Work through the accounting on this card.',
            primary: requiredContinue,
          }
        return {
          ...base,
          status:
            ledgerCommitment(session, activeStep.id).lastTotalChoiceId !== null
              ? 'Choose another statement and check it, open the worked arithmetic, or continue without completing it.'
              : 'Work through the accounting on this card, open the worked arithmetic, or continue without completing it.',
        }
      case 'report':
        if (workDone)
          return {
            ...base,
            status: 'Done. Every field says only what the evidence supports.',
            primary: continueAction,
          }
        if (!stepPolicy.allowSkip)
          return {
            ...base,
            status: attempted
              ? 'Give each field a statement the evidence supports, open what it supports, or continue.'
              : 'Give each field a statement the evidence supports.',
            primary: requiredContinue,
          }
        return {
          ...base,
          status:
            'Give each field a statement the evidence supports, open what it supports, or continue without completing the report.',
        }
      case 'scenario': {
        if (workDone)
          return {
            ...base,
            status: 'Done. You worked the case to its end.',
            primary: continueAction,
          }
        // After a decision the instruction names the next real step, not the decision just made.
        if (scenarioFeedbackFrameId)
          return {
            ...base,
            status: stepPolicy.allowSkip
              ? 'Read the feedback on your decision, then continue to the next observation. You can also continue without completing the case.'
              : 'Read the feedback on your decision, then continue to the next observation.',
            ...(stepPolicy.allowSkip ? {} : { primary: requiredContinue }),
          }
        if (!stepPolicy.allowSkip)
          return {
            ...base,
            status: attempted
              ? 'Decide again on this observation, open its reasoning, or continue.'
              : 'Decide on this card.',
            primary: requiredContinue,
          }
        const scenario = scenarioCommitment(session, activeStep.id)
        const frame = interaction.scenario.frames[scenario.frameIndex]
        return {
          ...base,
          status:
            frame && scenario.lastChoices[frame.id] !== undefined
              ? 'Decide again on this observation, open its reasoning, or continue without completing the case.'
              : 'Decide on this card, open the reasoning for this observation, or continue without completing the case.',
        }
      }
      case 'scope-task':
        if (activeStep.learn || hasDemonstration) {
          // The example plays on its own copy of the scope, step by step, with the controls held.
          if (demonstration.state)
            return {
              ...base,
              status:
                'Showing the example, not your attempt. Select Try with guidance to use the controls yourself.',
              primary: demonstration.finished
                ? { label: 'Try with guidance', onActivate: beginPilotAttempt }
                : { label: 'Next demonstration movement', onActivate: demonstration.next },
              secondary: demonstration.finished
                ? { label: 'Replay the example', onActivate: watchExample }
                : { label: 'Try with guidance', onActivate: beginPilotAttempt },
            }
          // The controls are live from the start; the example is one button away, never a gate.
          return {
            ...base,
            status: workDone
              ? (activeStep.learn?.success ?? scopeDoneLead(goalsClaim, plainGoals))
              : activeScopeState?.events.includes('bench-advanced-off-target')
                ? 'You advanced before centering the target. Reset this attempt, establish the aim, and keep it centered as you advance.'
                : undefined,
            primary: workDone
              ? isLastStep
                ? finishAction
                : continueAction
              : {
                  ...continueAction,
                  disabled: true,
                  disabledReason: goalsReason,
                },
            secondary: hasDemonstration
              ? {
                  label: exampleWatched ? 'Replay the example' : 'Watch the example',
                  onActivate: watchExample,
                }
              : { label: 'Reset this attempt', onActivate: beginPilotAttempt },
          }
        }
        if (workDone)
          return {
            ...base,
            status: scopeDoneLead(goalsClaim, plainGoals),
            primary: isLastStep ? finishAction : continueAction,
          }
        return {
          ...base,
          status: caseFailed
            ? 'The airway model could not be loaded. Reload the page to try again.'
            : !activeScopeState
              ? 'Loading the airway model…'
              : lesson.section.authoringContract === 2
                ? 'Use the scope controls to meet the goals.'
                : 'Use the scope controls to meet the goals. The goals check the resulting view and your own actions.',
          primary: {
            ...continueAction,
            disabled: true,
            disabledReason: goalsReason,
          },
          secondary: showWhereAction,
        }
      case 'observe':
        if (workDone)
          return {
            ...base,
            status: scopeDoneLead(goalsClaim, plainGoals),
            primary: isLastStep ? finishAction : continueAction,
          }
        return {
          ...base,
          status: !activeScopeState
            ? 'Loading the airway model…'
            : 'Meet the goals using the scope controls.',
          primary: {
            ...continueAction,
            disabled: true,
            disabledReason: goalsReason,
          },
          secondary: showWhereAction,
        }
      case 'explain':
        return { ...base, primary: isLastStep ? finishAction : continueAction }
      default:
        return base
    }
  })()

  /* ---------------------------------------------------------------- *
   * The Now card's body
   * ---------------------------------------------------------------- */
  const goalList = (
    <>
      {goals.length > 0 ? (
        <p className={styles.goalGroupHeading} id={goalHeadingId} data-goal-group={goalsClaim}>
          {goalListHeading(goalsClaim, goalsMetNow.every(Boolean), plainGoals)}
        </p>
      ) : null}
      <ul
        id={stepGoalsId}
        tabIndex={-1}
        className={stageStyles.taskList}
        data-step-goals
        aria-labelledby={goals.length > 0 ? goalHeadingId : undefined}
        aria-label={goals.length > 0 ? undefined : 'The goals on this card'}
      >
        {goalStatuses.map(({ goal, met, claim }) => (
          <li key={goal.id} data-goal={goal.id} data-met={met} data-goal-claim={claim}>
            {met ? <Check aria-hidden="true" /> : <Circle aria-hidden="true" />}
            <span>
              {/* Only a card that carries both kinds needs to mark them apart row by row. */}
              {goalsClaim === 'mixed' && !plainGoals ? (
                <span className={styles.goalClaimTag} data-goal-claim-tag={claim}>
                  {GOAL_CLAIM_TAG[claim]}
                </span>
              ) : null}
              {goal.label}
            </span>
          </li>
        ))}
      </ul>
      {/* A rewritten section says where the tip is once, in the pane beside the view. */}
      {goals.length > 0 && !plainGoals ? (
        <p className={styles.goalLimit} data-goal-basis={goalsClaim} data-goal-now>
          {liveLocationLine ? `${liveLocationLine} ` : ''}
          {GOAL_MODEL_LIMIT}
        </p>
      ) : null}
    </>
  )

  function policiesLine(stage: BronchStageItem) {
    return (
      <>
        <NumberSourceNote ids={stage.numberIds} className={styles.figureCaption} />
        <ConfiguredPolicies ids={stage.localPolicyIds} className={styles.figureCaption} />
      </>
    )
  }

  function verdictFor(stage: BronchStageItem, choiceId: string) {
    return (
      <>
        <QuestionContext stage={stage} choiceId={choiceId} />
        <AnswerVerdict
          item={stage.item}
          choiceId={choiceId}
          outcome="stated"
          timing="immediate-after-commit"
          theme="dark"
          frames={
            lesson.section.authoringContract === 2
              ? REWRITTEN_VERDICT_FRAMES
              : verdictFrames(stage.item)
          }
          explanationHeading={
            lesson.section.authoringContract === 2 ? REWRITTEN_EXPLANATION_HEADING : undefined
          }
        />
        {policiesLine(stage)}
      </>
    )
  }

  function explanationToggle(step: BronchStageStep, label: string) {
    const open = explanationShown[step.id] === true
    return (
      <button
        type="button"
        className={shellStyles.nowSecondary}
        data-show-explanation
        aria-expanded={open}
        onClick={() => toggleExplanation(step.id)}
      >
        {open ? 'Hide the explanation' : label}
      </button>
    )
  }

  function predictionBody(step: BronchStageStep) {
    if (step.interaction.kind !== 'prediction') return null
    const { stage } = step.interaction
    const committedId = commitments.choices[step.id]
    if (committedId) return verdictFor(stage, committedId)
    const selected = pendingChoice[step.id] ?? null
    return (
      <>
        {stage.situation ? (
          <p className={stageStyles.taskInstruction} data-item-situation>
            {stage.situation}
          </p>
        ) : null}
        {stage.media ? <MediaWorkspaceInline stage={stage} /> : null}
        {stage.choiceAirways ? (
          <p className={stageStyles.taskInstruction} data-tree-answer-note>
            Choose the airway on the map.
            {selected
              ? ` Chosen: ${stage.item.choices.find((choice) => choice.id === selected)?.label ?? ''}.`
              : ''}
          </p>
        ) : (
          <fieldset className={stageStyles.choiceList} data-prediction-choices>
            <legend>{stage.item.stem}</legend>
            {orderChoices(stage.item.id, stage.item.choices).map((choice) => (
              <label
                key={choice.id}
                className={stageStyles.choice}
                data-selected={selected === choice.id}
              >
                <input
                  type="radio"
                  name={`bronch-prediction-${step.id}`}
                  value={choice.id}
                  checked={selected === choice.id}
                  onChange={() =>
                    setPendingChoice((current) => ({ ...current, [step.id]: choice.id }))
                  }
                />
                <span>{choice.label}</span>
              </label>
            ))}
          </fieldset>
        )}
        {/* The explanation names the best-supported option, so where each step is required it
            waits for the learner's own answer; the way back to the teaching does not. */}
        {revealOffered || teachingIndex >= 0 ? (
          <div className={styles.pilotButtons} data-question-help>
            {revealOffered ? explanationToggle(step, 'Show the explanation') : null}
            {teachingIndex >= 0 ? (
              <button
                type="button"
                className={shellStyles.nowSecondary}
                data-review-teaching
                onClick={() => setViewIndex(teachingIndex)}
              >
                Review the teaching
              </button>
            ) : null}
          </div>
        ) : null}
        {explanationShown[step.id] && revealOffered ? (
          <>
            <BronchExplanation item={stage.item} note={EXPLANATION_NOTE} />
            {policiesLine(stage)}
          </>
        ) : null}
      </>
    )
  }

  const nowBody: ReactNode = (() => {
    if (lookingBack) {
      const committedId =
        interaction.kind === 'prediction' ? commitments.choices[activeStep.id] : undefined
      if (interaction.kind === 'prediction' && committedId)
        return verdictFor(interaction.stage, committedId)
      return <StepRecap lesson={lesson} step={activeStep} index={activeIndex} session={session} />
    }
    switch (interaction.kind) {
      case 'prediction':
        return predictionBody(activeStep)
      case 'sort':
        return (
          <>
            {!commitments.sorts[activeStep.id] && revealOffered
              ? explanationToggle(activeStep, 'Show the worked matches')
              : null}
            <BronchSortControl
              sort={interaction.sort}
              draft={sortDraft}
              committed={commitments.sorts[activeStep.id] ?? null}
              revealed={explanationOpen}
              onChange={(rowId, originId) =>
                setSortDraft((current) => ({ ...current, [rowId]: originId }))
              }
            />
          </>
        )
      case 'identify':
        return (
          <>
            {!commitments.identifies[activeStep.id] && revealOffered
              ? explanationToggle(activeStep, 'Show the names')
              : null}
            <BronchIdentifyControl
              identify={interaction.identify}
              draft={identifyDraft}
              committed={commitments.identifies[activeStep.id] ?? null}
              revealed={explanationOpen}
              onChange={(rowId, choiceId) =>
                setIdentifyDraft((current) => ({ ...current, [rowId]: choiceId }))
              }
            />
          </>
        )
      case 'find':
        return (
          <>
            {!workDone && revealOffered ? explanationToggle(activeStep, 'Show the answers') : null}
            <BronchFindControl
              key={`${activeStep.id}:${findRound}`}
              find={interaction.find}
              answers={commitments.finds[activeStep.id] ?? {}}
              revealed={explanationOpen}
              onAnswer={(rowId, markerId) =>
                dispatch({
                  type: 'FIND_ANSWER',
                  stepId: activeStep.id,
                  rowId,
                  markerId,
                  rowCount: interaction.find.rows.length,
                })
              }
            />
          </>
        )
      case 'sequence':
        return (
          <>
            {!commitments.sequences[activeStep.id] && revealOffered
              ? explanationToggle(activeStep, 'Show the worked order')
              : null}
            <BronchSequenceControl
              sequence={interaction.sequence}
              order={sequenceOrder(activeStep)}
              committed={commitments.sequences[activeStep.id] ?? null}
              revealed={explanationOpen}
              onChange={(order) =>
                setSequenceDraft((current) => ({ ...current, [activeStep.id]: order }))
              }
            />
          </>
        )
      case 'ledger':
        return (
          <>
            {!workDone && revealOffered
              ? explanationToggle(activeStep, 'Show the worked arithmetic')
              : null}
            <BronchLedgerControl
              ledger={interaction.ledger}
              commitment={ledgerCommitment(session, activeStep.id)}
              revealed={explanationOpen}
              revealOffered={revealOffered}
              onEntry={(rowId, mg) =>
                dispatch({ type: 'LEDGER_ENTRY', stepId: activeStep.id, rowId, mg })
              }
              onTotal={(choiceId, plausibility) =>
                dispatch({ type: 'LEDGER_TOTAL', stepId: activeStep.id, choiceId, plausibility })
              }
            />
          </>
        )
      case 'report':
        return (
          <>
            {!workDone && revealOffered
              ? explanationToggle(activeStep, 'Show what the evidence supports')
              : null}
            <BronchReportControl
              report={interaction.report}
              commitment={reportCommitment(session, activeStep.id)}
              revealed={explanationOpen}
              onOption={(fieldId, optionId, supported) =>
                dispatch({
                  type: 'REPORT_OPTION',
                  stepId: activeStep.id,
                  fieldId,
                  optionId,
                  supported,
                })
              }
            />
          </>
        )
      case 'scenario':
        return (
          <>
            {!workDone && !scenarioFeedbackFrameId && revealOffered
              ? explanationToggle(activeStep, 'Show the reasoning')
              : null}
            <BronchScenarioControl
              scenario={interaction.scenario}
              integrated
              revealOffered={revealOffered}
              feedbackFrameId={scenarioFeedbackFrameId}
              onFeedbackFrameChange={(frameId) =>
                setScenarioFeedback(frameId ? { stepId: activeStep.id, frameId } : null)
              }
              baseline={
                lesson.section.authoringContract === 2
                  ? undefined
                  : lesson.section.blocks.find((block) => block.role === 'normal-reference')?.body
              }
              commitment={scenarioCommitment(session, activeStep.id)}
              revealed={explanationOpen}
              onChoice={(frameId, choiceId, plausibility) =>
                dispatch({
                  type: 'SCENARIO_CHOICE',
                  stepId: activeStep.id,
                  frameId,
                  choiceId,
                  plausibility,
                  frameCount: interaction.scenario.frames.length,
                })
              }
            />
          </>
        )
      case 'scope-task':
      case 'observe':
        return (
          <>
            {demonstration.state ? (
              <p role="status" data-demonstration-caption>
                {demonstration.caption}
              </p>
            ) : (
              goalList
            )}
            {activeStep.learn?.support === 'transfer' && !workDone ? (
              <button
                type="button"
                className={shellStyles.nowSecondary}
                onClick={() => setPilotHints((current) => ({ ...current, [activeStep.id]: true }))}
              >
                Show a hint
              </button>
            ) : null}
          </>
        )
      case 'explain': {
        const predictionStep = lesson.steps[lesson.predictionStepIndex]
        const stage =
          predictionStep?.interaction.kind === 'prediction'
            ? predictionStep.interaction.stage
            : undefined
        if (!stage || !predictionStep) return null
        const chosenId = commitments.choices[predictionStep.id]
        return (
          <div data-explain-recap>
            {chosenId ? (
              verdictFor(stage, chosenId)
            ) : (
              <BronchExplanation
                item={stage.item}
                heading="The reasoning behind the earlier question"
                // Where each step is required the question cannot be left unanswered: it has no
                // answer here only because the section opened at a saved place, and answers are
                // not kept. The reasoning is shown without saying the learner left it.
                note={
                  stepPolicy.allowSkip
                    ? 'You continued without answering that question. Its reasoning is here to read.'
                    : undefined
                }
              />
            )}
          </div>
        )
      }
      default:
        return null
    }
  })()

  /* ---------------------------------------------------------------- *
   * Current task workspace
   * ---------------------------------------------------------------- */
  const deciding =
    interaction.kind === 'prediction' && commitments.choices[activeStep.id] === undefined
  // Controls belong to actual scope work. A question step has no scope controls to use.
  const scopeLive = interaction.kind === 'scope-task' || interaction.kind === 'observe'
  // Held only while the example plays (its status line says how to take over), never before it.
  const controlsEnabled =
    !deciding && !lookingBack && !finished && scopeLive && !demonstration.state
  const lockedReason = demonstration.state
    ? undefined
    : finished
      ? 'You reached the end of this section. Restart the section to practice again.'
      : deciding
        ? 'The scope rests while this question is open. Its controls are used on the hands-on steps.'
        : !scopeLive && !lookingBack
          ? 'The scope rests on this step. Its controls open on the next hands-on step.'
          : undefined
  // Said unasked when this attempt can no longer meet a goal (a broken "without"), with the way
  // out. The five-controls bench says it in its own status line instead.
  const blockedSentence =
    goalInteraction && activeScopeState && !activeStep.learn && !demonstration.state
      ? (blockedGoalSentence(
          goals,
          activeScopeState,
          goalInteraction.view.controls.includes('reset'),
        ) ?? undefined)
      : undefined
  const pausedReason =
    !deciding && lookingBack
      ? 'The controls are paused while you look back at an earlier step. Return to the live step to take them.'
      : undefined

  const scenarioFrame =
    interaction.kind === 'scenario'
      ? interaction.scenario.frames[
          Math.min(
            scenarioCommitment(session, activeStep.id).frameIndex,
            interaction.scenario.frames.length - 1,
          )
        ]
      : undefined

  const locationCaption = treeItem
    ? NEUTRAL_LOCATION_CAPTION
    : paneState
      ? scopeLocationCaption(paneState)
      : NEUTRAL_LOCATION_CAPTION

  const simulator: ReactNode = (() => {
    {
      const chunk = activeStep.course!
      if (
        activeStep.activity === 'independent-check' &&
        interaction.kind === 'prediction' &&
        !treeItem
      )
        return null
      if (chunk.kind === 'teach' || chunk.kind === 'debrief') {
        if (chunk.visual !== 'section') return null
        if (activeStep.workspace.kind !== 'media') return null
      }
      if (chunk.kind === 'practice' && !scopeLive) return null
    }
    const workspace = activeStep.workspace
    if (scenarioFrame) {
      return (
        <MonitorPanel
          readings={scenarioFrame.readings}
          caption={
            interaction.kind === 'scenario'
              ? (interaction.scenario.boundary ?? scenarioFrame.time ?? '')
              : ''
          }
        />
      )
    }
    switch (workspace.kind) {
      case 'monitor':
        return <MonitorPanel readings={workspace.readings} caption={workspace.caption} />
      case 'media':
        return (
          <MediaWorkspace
            media={workspace.media}
            caption={workspace.caption}
            mediaNotes={workspace.mediaNotes}
            comparisonNote={workspace.comparisonNote}
          />
        )
      case 'map':
        return (
          <MapWorkspace
            map={scopeCase?.map ?? null}
            lit={treeItem ? [] : workspace.lit}
            caption={workspace.caption}
            locationCaption={NEUTRAL_LOCATION_CAPTION}
            treeAnswer={treeAnswer}
          />
        )
      case 'scope': {
        const view = paneView ?? workspace.view
        if (!paneState) {
          return (
            <p role="status" data-scope-loading={caseFailed ? 'failed' : 'loading'}>
              {caseFailed ? (
                <>
                  The airway model could not be loaded.{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setCaseFailed(false)
                      setCaseLoadGeneration((value) => value + 1)
                    }}
                  >
                    Reload the airway model
                  </button>
                </>
              ) : (
                'Loading the airway model…'
              )}
            </p>
          )
        }
        const liveView: ScopeViewSpec = treeItem ? { ...view, litAirways: [] } : view
        const displayedState = demonstration.state ?? paneState
        const target = view.benchTarget
          ? benchTargetObservation(displayedState, view.benchTarget.point)
          : null
        return (
          <>
            {view.benchSuction ? (
              <p className={styles.figureCaption}>
                Bench fluid model: the liquid level and emptying rate illustrate aspiration, not
                clinical volume or suction performance.
              </p>
            ) : null}
            {target ? (
              <p role="status" data-target-status>
                Gold target: {target.position}. Practice depth: {Math.round(displayedState.depthMm)}{' '}
                mm; practice band {BENCH_APPROACH_DEPTH_MM.min}–{BENCH_APPROACH_DEPTH_MM.max} mm.
                Bench exercise distances.
              </p>
            ) : null}
            <ScopePane
              view={liveView}
              state={displayedState}
              map={scopeCase?.map ?? null}
              onCommand={(command, inputMode) => {
                if (!controlsEnabled) return
                dispatch({
                  type: 'SCOPE_COMMAND',
                  stepId: paneStep.id,
                  command,
                  inputMode,
                  view: liveView,
                  scopeCase,
                })
              }}
              onReset={() => {
                dispatch({ type: 'SCOPE_RESET', stepId: paneStep.id, view: liveView, scopeCase })
                // A new attempt starts without the last one's help; it is there to ask for again.
                setSpotlight(null)
                // A new attempt starts: the names count as used in it only if they are still on.
                setReferenceNames((current) =>
                  current?.stepId === paneStep.id ? { ...current, used: current.on } : current,
                )
              }}
              controlsEnabled={controlsEnabled}
              plain={lesson.section.authoringContract === 2}
              lockedReason={lockedReason}
              pausedReason={pausedReason}
              goals={!demonstration.state && activeStep.id === paneStep.id ? goalStatuses : []}
              caption={locationCaption}
              treeAnswer={treeAnswer}
              spotlightKey={helpNow?.control ?? (blockedSentence ? 'reset' : undefined)}
              helpTarget={helpNow?.target ?? null}
              // A ruled-out goal is explained once, by the blocked line; help would only repeat it.
              helpSentence={blockedSentence ? undefined : helpNow?.sentence}
              blockedSentence={blockedSentence}
              referenceLabels={
                referenceNamesOffered
                  ? {
                      on: referenceNamesNow.on,
                      used: referenceNamesNow.used,
                      onToggle: () =>
                        setReferenceNames({
                          stepId: activeStep.id,
                          on: !referenceNamesNow.on,
                          used: referenceNamesNow.used || !referenceNamesNow.on,
                        }),
                    }
                  : undefined
              }
              allGoalsHref={goals.length > 0 ? `#${stepGoalsId}` : undefined}
            />
          </>
        )
      }
      default:
        return null
    }
  })()

  // Teaching that follows the section's question opens once the learner answered it or moved past it.
  const teachingOpen =
    predictionCommitted ||
    (lesson.predictionStepIndex >= 0 && commitments.confirmed >= lesson.predictionStepIndex)

  const teaching = (
    <StageTeachingScope
      value={{ phase: activeStep.phase, predictionCommitted: teachingOpen, stepId: activeStep.id }}
    >
      <BronchCourseTeaching
        lesson={lesson}
        step={activeStep}
        hintShown={pilotHints[activeStep.id] === true}
      />
    </StageTeachingScope>
  )

  // Screens passed by returning to a saved place were not skipped on this visit.
  const resumedPastIds = new Set(lesson.steps.slice(0, resumeIndex).map((step) => step.id))
  const movedPastTitles = [
    ...new Set(
      progress.movedPastIds
        .filter((id) => !resumedPastIds.has(id))
        .map((id) => lesson.steps.find((step) => step.id === id)?.title ?? id),
    ),
  ]

  const completion =
    finished && isLastStep ? (
      <CompletionCard
        lesson={lesson}
        nextSectionId={nextSection && isBronchSectionId(nextSection.id) ? nextSection.id : null}
        movedPast={movedPastTitles}
      />
    ) : null

  const header = (
    <SectionHeader
      breadcrumb={{ href: BRONCHOSCOPY_FOUNDATIONS_NAV_BASE, label: 'Bronchoscopy foundations' }}
      kicker={`Section ${lesson.index + 1} of ${lesson.total} · Estimated ${lesson.minutes} min`}
      title={lesson.title}
      sectionsControl={
        <SectionsDrawer
          pathway={bronchoscopyFoundationsPathway}
          activeSectionId={lesson.sectionId}
          position={`${lesson.index + 1} of ${lesson.total}`}
          label="Sections"
          onSelect={goToSection}
        />
      }
      helpRef={helpButtonRef}
      onHelp={() => setHelpOpen(true)}
      onRestart={onRestart}
      restartLabel="Restart section"
      onRestartCourse={restartCourse}
      saveAndExitHref={BRONCHOSCOPY_FOUNDATIONS_NAV_BASE}
    />
  )

  const helpDialog = (
    <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusTo={helpButtonRef}>
      <p>
        <strong>{activeStep.title}.</strong> {activeStep.instruction}
      </p>
      {lookInLine}
      {activeStep.rationale ? <p>{activeStep.rationale}</p> : null}
      {stepPolicy.allowSkip ? (
        <p>
          You can open the explanation before answering, try again, go back to the teaching, or
          continue without answering.
        </p>
      ) : null}
      {firstUnmetKey && !workDone ? (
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
    <BronchoscopyFoundationsModuleFrame
      locale={locale}
      activeHref={BRONCHOSCOPY_FOUNDATIONS_LEARN_HREF}
      activityMode
      courseMode
    >
      <StageSourcesScope>
        <BronchCourseLayout
          stepId={activeStep.id}
          presentation={activeStep.course!.presentation}
          activity={demonstration.state ? 'demonstration' : (activeStep.activity ?? 'teaching')}
          header={header}
          model={nowModel}
          skip={skipAction}
          notice={policyNotice}
          teaching={teaching}
          workspace={simulator}
          response={nowBody}
          completion={completion}
          focusRef={nowFocusRef}
          storageFailed={storageFailed}
          overlay={helpDialog}
          footer={
            <>
              {lesson.section.authoringContract === 2 ? (
                // The hub carries the course's one boundary statement; a section says only what
                // happens to the learner's work.
                <p data-stage-footer-note>
                  Your answers are not saved. This device remembers the screen you were on.
                </p>
              ) : (
                <p>
                  Professional education for supervised learning. Follow current device
                  instructions, local policy and supervising judgment. Reloading starts this section
                  again from its first step: answers and scope positions are not saved. Where you
                  left off and the sections you open or mark stay on this device.
                </p>
              )}
              <ReviewLaterToggle sectionId={lesson.sectionId} />
              <StageSourcesFooter
                count={stageSources.evidenceIds.length}
                label="Sources for this section"
                claimsVisible
              >
                <BronchSourceList records={stageSources.records} />
              </StageSourcesFooter>
            </>
          }
        />
      </StageSourcesScope>
    </BronchoscopyFoundationsModuleFrame>
  )
}

/* ------------------------------------------------------------------ *
 * Pieces
 * ------------------------------------------------------------------ */

/** A prediction's own still, inside the Now card rather than the Simulator panel. */
function MediaWorkspaceInline({ stage }: { readonly stage: BronchStageItem }) {
  if (!stage.media) return null
  return <MediaWorkspace media={[stage.media]} caption="The image this decision is about." />
}

/**
 * The question a verdict answers, kept in view while the verdict is read (fellow walkthrough A15).
 *
 * Checking an answer used to replace the situation, the stem and the options with the verdict
 * alone, so "You chose", the explanation and the comparison of the other answers had nothing on the
 * page to refer back to. The question stays, as it was asked and in the order it was shown, with the
 * learner's own answer marked. Saying which answer is best supported, and how the others compare,
 * remains the shared verdict card's job; this adds no second verdict.
 */
function QuestionContext({
  stage,
  choiceId,
}: {
  readonly stage: BronchStageItem
  readonly choiceId: string
}) {
  return (
    <section
      className={styles.questionContext}
      data-question-context
      aria-label="The question you answered"
    >
      <p className={styles.kicker}>The question</p>
      {stage.situation ? <p data-question-situation>{stage.situation}</p> : null}
      <MediaWorkspaceInline stage={stage} />
      <p className={styles.questionStem} data-question-stem>
        {stage.item.stem}
      </p>
      {stage.choiceAirways ? null : (
        <ul className={styles.questionOptions} data-question-options>
          {orderChoices(stage.item.id, stage.item.choices).map((choice) => (
            <li
              key={choice.id}
              data-question-option={choice.id}
              data-chosen={choice.id === choiceId || undefined}
            >
              {choice.label}
              {choice.id === choiceId ? <strong> — your answer</strong> : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** The learner's own review-later mark for this section. */
function ReviewLaterToggle({ sectionId }: { readonly sectionId: BronchSectionId }) {
  const { record, hydrated } = useBronchoscopyFoundationsRecord()
  const on = record.reviewLaterSectionIds.includes(sectionId)
  return (
    <button
      type="button"
      className={shellStyles.nowSecondary}
      aria-pressed={on}
      disabled={!hydrated}
      data-review-later-toggle={on}
      onClick={() =>
        writeBronchSelfPacedRecord(withReviewLater(readBronchSelfPacedRecord(), sectionId, !on))
      }
    >
      Review this section later
    </button>
  )
}

function recapLines(
  lesson: BronchStageLesson,
  step: BronchStageStep,
  index: number,
  session: BronchStageSession,
): readonly string[] {
  const { commitments } = session
  const movedPast = index <= commitments.confirmed && !commitments.performedIds.includes(step.id)
  switch (step.interaction.kind) {
    case 'prediction': {
      const chosen = commitments.choices[step.id]
      const label = step.interaction.stage.item.choices.find(
        (choice) => choice.id === chosen,
      )?.label
      return label ? [`Answered: ${label}`] : movedPast ? ['Moved on without answering.'] : []
    }
    case 'sort':
      return commitments.sorts[step.id]
        ? ['Placed the set and read the reasoning.']
        : movedPast
          ? ['Moved on without placing the set.']
          : []
    case 'identify':
      return commitments.identifies[step.id]
        ? ['Named the views and read the reasoning.']
        : movedPast
          ? ['Moved on without naming the views.']
          : []
    case 'find': {
      const answered = Object.keys(commitments.finds[step.id] ?? {}).length
      return answered
        ? [`Images answered: ${answered} of ${step.interaction.find.rows.length}.`]
        : movedPast
          ? ['Moved on without answering the images.']
          : []
    }
    case 'sequence':
      return commitments.sequences[step.id]
        ? ['Ordered the steps and read the reasoning.']
        : movedPast
          ? ['Moved on without ordering the steps.']
          : []
    case 'ledger':
      return ledgerCommitment(session, step.id).heldTotalChoiceId
        ? ['The statement the record allows.']
        : movedPast
          ? ['Moved on without completing the accounting.']
          : []
    case 'report': {
      const report = reportCommitment(session, step.id)
      const done = step.interaction.report.fields.filter((field) => report.chosen[field.id]).length
      return done
        ? [
            `Report fields filled from the evidence: ${done} of ${step.interaction.report.fields.length}.`,
          ]
        : movedPast
          ? ['Moved on without completing the report.']
          : []
    }
    case 'scenario': {
      const scenario = scenarioCommitment(session, step.id)
      return scenario.done
        ? ['Worked the case to its end.']
        : movedPast
          ? ['Moved on without completing the case.']
          : []
    }
    case 'scope-task':
    case 'observe': {
      const state = session.scope[step.id]
      const met = state
        ? scopeGoalStatuses(step.interaction.goals, state)
            .filter((status) => status.met)
            .map((status) => status.goal.label)
        : []
      return movedPast ? [...met, 'Moved on before every goal was met.'] : met
    }
    case 'read':
    case 'explain':
      return commitments.confirmed >= index ? ['Read.'] : []
    default:
      return []
  }
}

function StepRecap({
  lesson,
  step,
  index,
  session,
}: {
  readonly lesson: BronchStageLesson
  readonly step: BronchStageStep
  readonly index: number
  readonly session: BronchStageSession
}) {
  const lines = recapLines(lesson, step, index, session)
  if (lines.length === 0) return null
  return (
    <ul className={stageStyles.taskList} data-step-review>
      {lines.map((line) => (
        <li key={line} data-met="true">
          <Check aria-hidden="true" />
          <span>{line}</span>
        </li>
      ))}
    </ul>
  )
}

function CompletionCard({
  lesson,
  nextSectionId,
  movedPast,
}: {
  readonly lesson: BronchStageLesson
  readonly nextSectionId: BronchSectionId | null
  readonly movedPast: readonly string[]
}) {
  const { record, hydrated } = useBronchoscopyFoundationsRecord()
  const reviewed = record.reviewedSectionIds.includes(lesson.sectionId)
  const integratedCase = CAPSTONE_CASES.find((entry) => entry.pairedSectionId === lesson.sectionId)
  const practiceCase = microCasesForSection(lesson.sectionId)[0]
  const { section } = lesson
  const next = nextSectionId ? bronchSection(nextSectionId) : null
  return (
    <section
      className={styles.completion}
      data-section-completion
      data-reviewed={reviewed}
      aria-label="End of section"
    >
      <p className={styles.kicker}>End of section</p>
      <h3 className={styles.completionTitle} data-completion-title>
        You have finished section {lesson.index + 1} of {lesson.total}: {lesson.title}.
      </h3>
      {next ? (
        <p data-completion-next>
          <strong>
            Next: {next.title} · {next.minutes} min.
          </strong>{' '}
          {next.clinicalQuestion}
        </p>
      ) : null}
      {movedPast.length > 0 ? (
        <p data-completion-moved-past>
          You skipped: {movedPast.join('; ')}. Restart the section to try them.
        </p>
      ) : null}
      {section.physicalSkillNote ? (
        <p data-completion-physical-skill>
          <strong>What the app cannot see.</strong> {section.physicalSkillNote}
        </p>
      ) : null}
      {section.authoringContract === 2 ? null : (
        <p data-completion-competence>
          Self-paced online learning does not establish procedural competence.
        </p>
      )}
      {integratedCase ? (
        <p>
          This idea also appears in the integrated case{' '}
          <Link
            className={styles.completionLink}
            href={`${BRONCHOSCOPY_FOUNDATIONS_ASSESS_HREF}#case-${integratedCase.id}`}
            data-paired-integrated-case={integratedCase.id}
          >
            {integratedCase.presentationTitle}
          </Link>
          .
        </p>
      ) : null}
      {practiceCase ? (
        <p>
          A short case uses this idea somewhere else:{' '}
          <Link
            className={styles.completionLink}
            href={bronchCaseLinkTarget(practiceCase.id)}
            data-paired-practice-case={practiceCase.id}
          >
            {practiceCase.presentationTitle}
          </Link>
          .
        </p>
      ) : null}
      <div className={styles.completionActions}>
        {nextSectionId ? (
          <Link
            className={shellStyles.nowPrimary}
            href={bronchSectionLinkTarget(nextSectionId)}
            data-next-section={nextSectionId}
          >
            Start the next section
          </Link>
        ) : (
          <Link
            className={shellStyles.nowPrimary}
            href={BRONCHOSCOPY_FOUNDATIONS_CLOSING_HREF}
            data-next-section="closing"
          >
            Finish: what comes next
          </Link>
        )}
        <Link className={shellStyles.nowSecondary} href={BRONCHOSCOPY_FOUNDATIONS_NAV_BASE}>
          Back to the overview
        </Link>
      </div>
      <p className={styles.completionMark} data-completion-reviewed>
        {reviewed ? 'Marked as reviewed on the overview.' : 'Not marked as reviewed.'}{' '}
        <button
          type="button"
          className={styles.completionLink}
          data-toggle-reviewed
          disabled={!hydrated}
          onClick={() =>
            writeBronchSelfPacedRecord(
              withSectionReviewed(readBronchSelfPacedRecord(), lesson.sectionId, !reviewed),
            )
          }
        >
          {reviewed ? 'Remove the mark' : 'Mark as reviewed'}
        </button>
      </p>
    </section>
  )
}
