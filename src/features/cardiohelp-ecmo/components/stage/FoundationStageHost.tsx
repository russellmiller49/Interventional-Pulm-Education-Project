'use client'

import { useEffect, useId, useMemo, useReducer, useRef, useState } from 'react'
import { ArrowRight, SlidersHorizontal } from 'lucide-react'

import { HeldDisagreement } from '@/features/critical-care/components/teaching/EvidenceRenderers'
import { criticalCareLearningPathway } from '@/features/critical-care/content/learningPathways'
import { criticalCareSourceConflictById } from '@/features/critical-care/content/sourceConflicts'
import { useCriticalCareActivityAnalytics } from '@/features/learning-module/activity'
import { ChoiceReasoningFeedback } from '@/features/learning-module/components/ChoiceReasoningFeedback'
import {
  firstPathwaySectionId,
  nextPathwaySection,
} from '@/features/learning-module/curriculum/types'
import { cardiohelpEcmoNavBase } from '@/features/learning-module/moduleRoutes'
import { recordUnitFinished, useStepPolicy } from '@/features/lms/step-policy'
import { useRouter } from '@/i18n/navigation'

import { orderChoices } from '../../content/choiceOrder'
import { ecmoMapAnswerTargets } from '../../content/mapAnswerTargets'
import { ecmoFoundationStageSources } from '../../content/stageSources'
import { deriveEcmoCircuitPresentation } from '../../content/circuitPresentation'
import {
  ecmoCircuitWalkStopsForSection,
  ecmoWalkStopSceneLabelIds,
  ecmoWalkStopSegmentIds,
  type EcmoCircuitWalkStop,
  type EcmoWalkComparisonBeat,
} from '../../content/circuitWalk'
import { ecmoDeliveryComponentById } from '../../content/deliveryAttribution'
import { ecmoFoundationSectionById } from '../../content/foundationLessons'
import {
  ecmoFoundationInitialVariant,
  ecmoFoundationLessonRuntime,
  ecmoFoundationPrimaryVariant,
  ecmoFoundationVariant,
  ecmoFoundationVariants,
  type EcmoFoundationGuidedAction,
  type EcmoInteractiveFoundationSectionId,
} from '../../content/foundationLessonRuntime'
import { ecmoSectionSpecById } from '../../content/sectionSpecs'
import { ecmoStoryProblemsFor } from '../../content/storyProblems'
import { persistTopicVisit } from '../../engine/progress'
import type { GuidedControlId, SupportMode } from '../../engine/types'
import {
  createEcmoFoundationSessionState,
  ecmoFoundationRestoreAction,
  ecmoFoundationSessionReducer,
  createFoundationVariantState,
  ecmoFoundationSnapshot,
  type EcmoFoundationComparisonPlan,
} from '../../session/foundationSession'
import {
  CircuitMapAnswerChoices,
  type CircuitMapAnswerProps,
} from '../circuit-map/CircuitMapAnswerFieldset'
import { CardiohelpConsole } from '../CardiohelpConsole'
import { CardiohelpModuleFrame } from '../CardiohelpModuleFrame'
import { EcmoSourceList } from '../evidence/EcmoSourceList'
import { EcmoStageSources } from '../shell/EcmoStageSources'
import { FitWidthSurface } from '../FitWidthSurface'
import { EcmoContextStrip, type EcmoContextStripLine } from '../shell/EcmoContextStrip'
import { EcmoHelpDialog } from '../shell/EcmoHelpDialog'
import { EcmoOptionalExplanation } from '../shell/EcmoOptionalExplanation'
import { EcmoNowCard, type NowCardModel } from '../shell/EcmoNowCard'
import { EcmoLookInLine } from '../shell/EcmoLookInLine'
import { EcmoOtherAnswers, ECMO_VERDICT_FRAMES } from '../shell/EcmoOtherAnswers'
import { EcmoSectionHeader } from '../shell/EcmoSectionHeader'
import { EcmoSimulatorSurfaces } from '../shell/EcmoSimulatorSurfaces'
import shellStyles from '../shell/EcmoActivityShell.module.css'
import { EcmoFoundationTeachingPanel } from '../teaching/EcmoFoundationTeachingPanel'
import {
  CircuitPressureIdentity,
  PART_MEASUREMENT_IDENTITY,
  styles as teachingStyles,
} from '../teaching/shared'
import { FoundationComparison } from '../teaching/FoundationComparison'
import { type FoundationPressureSite } from '../teaching/CircuitFlowPathPanel'
import { ecmoSensorSite, ecmoGasPathSegmentIds } from '../../content/circuitSegments'
import {
  buildFoundationStageLesson,
  foundationCircuitLocationDisclosure,
} from './adapters/foundationStageAdapter'
import { FoundationStoryProblems } from './FoundationStoryProblems'
import { SectionsDrawer } from './SectionsDrawer'
import { StageLayout } from './StageLayout'
import { ActivityContent } from './ActivityContent'
import { ecmoTaskPresentation } from './activityPresentation'
import {
  baselineGroups,
  baselineGroupLabels,
  foundationPresentationSections,
} from './foundationPresentationSections'
import {
  revealEcmoTargetIfNeeded,
  scrollEcmoTargetIntoView,
  scrollTaskPaneToTop,
} from './scrollTaskPaneToTop'
import { StageSourcesScope } from './StageSourcesScope'
import { StageTeachingScope } from './StageTeachingScope'
import { StepList } from './StepList'
import { type StagePhase, type StageSurfaceId } from './stageModel'
import styles from './EcmoLessonStage.module.css'

/**
 * A foundation section on the lesson stage.
 *
 * The session is the foundation reducer, mounted once, fed by every pane: a fault-free reference
 * circuit or an existing case loaded as a non-scored teaching preview, restored atomically. The six
 * authored phases organize the task outline. Only the visited topic and current location persist.
 * Answers and model runs stay in this session; a link or refresh opens a fresh teaching model.
 * Learners may reveal teaching, repeat an optional response, or leave any step without earning
 * a performed action.
 */

const FIXED_PATHWAY_COPY: Readonly<Record<SupportMode, string>> = {
  vv: 'VV pathway · this section teaches series physiology and always runs on the VV reference circuit.',
  va: 'VA pathway · this section teaches parallel circulation and always runs on the VA reference circuit.',
}

const COMBINED_BASELINE_PRESENTATION = {
  kind: 'guided-device',
  console: true,
  surfaces: ['monitor'],
} as const

/** The one element that carries the step policy's sentence; at most one is on screen. */
const STEP_POLICY_NOTICE_ID = 'ecmo-step-policy-notice'

const LOOKING_BACK =
  'You are looking back at an earlier step; nothing you have worked through is lost.'

interface Progression {
  readonly sectionReviewed: boolean
  readonly index: number
  readonly furthestPerformed: number
  readonly performedIds: readonly string[]
  readonly committedPredictionId: string | null
  readonly committedTransferId: string | null
  readonly storyCommittedByStepId: Readonly<Record<string, string>>
  readonly choiceByStepId: Readonly<Record<string, string>>
  /** Attribution steps: which component the learner assigned to each candidate change. */
  readonly attributionByStepId: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly review: number | null
  /**
   * The furthest step the learner has ever entered, which is not the same as the furthest performed:
   * entering a step does not perform it. This is what decides whether they are looking back.
   */
  readonly furthestEntered: number
  readonly surfacesByStepId: Readonly<Record<string, readonly StageSurfaceId[]>>
  /** The step whose teaching column the learner chose to see in full before committing. */
  readonly expandedTeachingStepId: string | null
  /** Every step that has been on screen in this run. A reading step is done once it is shown. */
  readonly enteredIds: readonly string[]
  /** Steps on which the learner ran one of the bounded actions while the step was current. */
  readonly actedStepIds: readonly string[]
}

export function FoundationStageHost({
  sectionId,
  supportMode,
  initialPhase = 'recognize',
  locale = 'en',
}: {
  readonly sectionId: EcmoInteractiveFoundationSectionId
  readonly supportMode: SupportMode
  /** The phase the URL asked for. Nothing about it is persisted. */
  readonly initialPhase?: StagePhase
  readonly locale?: string
}) {
  const runtime = ecmoFoundationLessonRuntime(sectionId)
  const resolvedMode = runtime.supportMode ?? supportMode
  const [restartCount, setRestartCount] = useState(0)
  return (
    <FoundationStageSession
      key={`${sectionId}:${resolvedMode}:${initialPhase}:${restartCount}`}
      sectionId={sectionId}
      supportMode={resolvedMode}
      requestedPhase={initialPhase}
      locale={locale}
      onRestart={() => setRestartCount((count) => count + 1)}
    />
  )
}

function FoundationStageSession({
  sectionId,
  supportMode,
  requestedPhase,
  locale,
  onRestart,
}: {
  readonly sectionId: EcmoInteractiveFoundationSectionId
  readonly supportMode: SupportMode
  readonly requestedPhase: StagePhase
  readonly locale: string
  readonly onRestart: () => void
}) {
  const router = useRouter()
  const runtime = ecmoFoundationLessonRuntime(sectionId)
  const section = ecmoFoundationSectionById.get(sectionId)
  const lesson = useMemo(
    () => buildFoundationStageLesson(sectionId, supportMode),
    [sectionId, supportMode],
  )
  const focusedFoundation = Boolean(lesson.steps[0]?.foundationTask)
  // These teaching sequences restart at their first task on refresh/deep links. No demonstration,
  // answer, or performed step is reconstructed from a URL or historical completion record.
  const mount = { index: 0, clamped: requestedPhase !== 'recognize' }
  const mountPhase = lesson.steps[mount.index]?.phase ?? 'recognize'
  const variants = ecmoFoundationVariants(runtime, supportMode)
  const primaryVariant = ecmoFoundationPrimaryVariant(runtime, supportMode)
  const initialVariant = ecmoFoundationInitialVariant(runtime, supportMode, mountPhase)
  const trackIsFixed = runtime.supportMode !== undefined

  const [session, dispatch] = useReducer(ecmoFoundationSessionReducer, initialVariant, (variant) =>
    createEcmoFoundationSessionState(
      focusedFoundation ? { ...variant, holdsClock: true } : variant,
    ),
  )
  const [progression, setProgression] = useState<Progression>(() => ({
    sectionReviewed: false,
    index: mount.index,
    furthestPerformed: -1,
    performedIds: [],
    committedPredictionId: null,
    committedTransferId: null,
    storyCommittedByStepId: {},
    choiceByStepId: {},
    attributionByStepId: {},
    review: null,
    furthestEntered: mount.index,
    surfacesByStepId: {},
    expandedTeachingStepId: null,
    enteredIds: lesson.steps[mount.index] ? [lesson.steps[mount.index].id] : [],
    actedStepIds: [],
  }))
  const walkStops = ecmoCircuitWalkStopsForSection(sectionId)
  const [activeWalkStop, setActiveWalkStop] = useState<EcmoCircuitWalkStop | null>(
    walkStops[0] ?? null,
  )
  const [activeComparisonId, setActiveComparisonId] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const nowFocusRef = useRef<HTMLDivElement>(null)
  const teachingRef = useRef<HTMLDivElement>(null)
  const mapQuestionKickerId = useId()
  const mapQuestionHintId = useId()
  const [baselineGroupIndex, setBaselineGroupIndex] = useState(0)
  const [pressureSite, setPressureSite] = useState<FoundationPressureSite>('pVen')
  /*
   * A console or gas-panel control the teaching text is pointing at, lit while the learner hovers
   * or focuses its name (tester feedback, 2026-10-14: "hover over the text and then highlight those
   * buttons or dials on the simulation"). Cleared on every step change.
   */
  const [pointer, setPointer] = useState<{
    readonly stepId: string
    readonly controlId: GuidedControlId | null
  } | null>(null)

  const activeIndex = Math.min(progression.index, lesson.steps.length - 1)
  const activeStep = lesson.steps[activeIndex]
  /*
   * Whether a program asks for every step of this module (owner decision 2026-11-29). The default
   * is open, and everything below behaves as it always has. While it is required there is no Skip,
   * no answer shown before the learner's own, and no way forward past a step whose work is not
   * done. Done means attempted: nothing here asks for a keyed answer.
   */
  const stepPolicy = useStepPolicy('cardiohelp-ecmo')
  const everyStepRequired = !stepPolicy.allowSkip
  const finishRecorded = useRef<string | null>(null)
  const mappedPresentation = ecmoTaskPresentation(lesson, activeStep)
  // Kept per step, so a highlight never outlives the text that pointed at it.
  const pointedControl = pointer?.stepId === activeStep.id ? pointer.controlId : null
  const normalReading =
    (sectionId === 'vv-normal-state' || sectionId === 'va-normal-state') &&
    activeStep.phase === 'recognize'
  const readingGroups = baselineGroups[supportMode]
  const baselineGroup = normalReading ? readingGroups[baselineGroupIndex] : undefined
  const presentation =
    normalReading && baselineGroup === 'all' ? COMBINED_BASELINE_PRESENTATION : mappedPresentation
  const performedIds = useMemo(() => new Set(progression.performedIds), [progression.performedIds])
  const foundationTask = activeStep.foundationTask
  const focusedStory = foundationTask?.storyProblemId
    ? ecmoStoryProblemsFor(sectionId).find((story) => story.id === foundationTask.storyProblemId)
    : undefined
  const storyCommittedId = progression.storyCommittedByStepId[activeStep.id]
  const comparisonStep = foundationTask?.comparisonOf
    ? lesson.steps.find((step) => step.id === `${sectionId}-${foundationTask.comparisonOf}`)
    : foundationTask?.actionId
      ? activeStep
      : undefined
  const comparisonPlan = comparisonStep ? comparisonPlanFor(comparisonStep) : undefined
  const savedComparison = comparisonPlan ? session.comparisons[comparisonPlan.taskId] : undefined
  const comparisonReady =
    !foundationTask?.actionId || savedComparison?.actionId === foundationTask.actionId
  const stepPerformed = performedIds.has(activeStep.id) && comparisonReady
  const focusedMapQuestion =
    (activeStep.interaction.kind === 'prediction' ||
      activeStep.interaction.kind === 'transfer-item') &&
    ecmoMapAnswerTargets(activeStep.interaction.item.id) !== null
  const isLastStep = activeIndex === lesson.steps.length - 1
  const predictionCommitted = progression.committedPredictionId !== null
  const finished = progression.committedTransferId !== null || progression.sectionReviewed
  /** The completion card is on screen: the section is reviewed, and the map question is not mid-answer. */
  const completionShown = finished && (!focusedMapQuestion || progression.sectionReviewed)
  const sectionSpec = ecmoSectionSpecById.get(sectionId)
  const pathway = criticalCareLearningPathway('cardiohelp-ecmo', supportMode)
  const nextSection = nextPathwaySection(pathway, sectionId)
  const conflict = section?.heldDisagreementId
    ? criticalCareSourceConflictById.get(section.heldDisagreementId)
    : undefined

  const lifecycleAnalytics = useCriticalCareActivityAnalytics({
    moduleId: 'cardiohelp-ecmo',
    activityId: lesson.lifecycleActivityId,
    mode: 'guided',
    phase: activeStep.phase,
    enabled: false,
  })

  useEffect(() => {
    persistTopicVisit({ section: 'learn', scenarioId: sectionId, supportMode })
  }, [sectionId, supportMode])

  const running = session.clockRunning
  useEffect(() => {
    if (!running) return undefined
    const timer = setInterval(
      () => dispatch({ type: 'SIMULATION', action: { type: 'STEP' } }),
      1000,
    )
    return () => clearInterval(timer)
  }, [running])

  useEffect(() => {
    nowFocusRef.current?.focus({ preventScroll: true })
    scrollTaskPaneToTop(nowFocusRef.current)
  }, [activeStep.id, baselineGroup])

  useEffect(() => {
    if (!foundationTask || presentation) return
    const frame = requestAnimationFrame(() => {
      const target = teachingRef.current?.querySelector<HTMLElement>(
        `[data-active-foundation-block="${foundationTask.block}"]`,
      )
      if (!target) return
      // Scroll only the teaching pane, once on entry, never on a simulation update.
      scrollEcmoTargetIntoView(target)
      if (activeStep.lookIn?.pane === 'teaching') {
        const heading = target.querySelector<HTMLElement>('h3')
        if (heading) {
          heading.tabIndex = -1
          heading.focus({ preventScroll: true })
        }
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [activeStep.id, activeStep.lookIn?.pane, foundationTask, presentation])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    url.searchParams.set('phase', activeStep.phase)
    window.history.replaceState(window.history.state, '', url)
  }, [activeStep.phase])

  /* ---------------------------------------------------------------- *
   * Bounded actions and the walk
   * ---------------------------------------------------------------- */

  function comparisonPlanFor(
    step: (typeof lesson.steps)[number],
  ): EcmoFoundationComparisonPlan | undefined {
    const actionId = step.foundationTask?.actionId
    const guided = runtime.guidedActions.find((action) => action.id === actionId)
    const resultVariant = guided?.variantId
      ? ecmoFoundationVariant(runtime, supportMode, guided.variantId)
      : undefined
    if (!guided || !resultVariant) return undefined
    return { taskId: step.id, baselineVariant: primaryVariant, resultVariant, guided }
  }

  function runFocusedComparison(plan: EcmoFoundationComparisonPlan) {
    if (answerBeforeRunning) return
    dispatch({ type: 'RUN_COMPARISON', plan })
    requestAnimationFrame(() => {
      const control = nowFocusRef.current?.querySelector<HTMLElement>('[data-comparison-run]')
      if (!control) return
      // Keep the action in place. The saved result follows it; do not scroll an entire table into
      // view at the expense of its activating control. The live status announces completion.
      control.focus({ preventScroll: true })
      revealEcmoTargetIfNeeded(control)
    })
  }

  function resetFocusedComparison(plan: EcmoFoundationComparisonPlan) {
    dispatch({ type: 'OPEN_COMPARISON', plan, reset: true })
    setProgression((current) => ({
      ...current,
      performedIds: current.performedIds.filter((id) => id !== plan.taskId),
    }))
    requestAnimationFrame(() => {
      const control = nowFocusRef.current?.querySelector<HTMLElement>('[data-comparison-run]')
      if (!control) return
      control.focus({ preventScroll: true })
      revealEcmoTargetIfNeeded(control)
    })
  }

  function runGuidedAction(guided: EcmoFoundationGuidedAction) {
    if (guided.kind === 'restore-and-apply') {
      const variant = guided.variantId
        ? ecmoFoundationVariant(runtime, supportMode, guided.variantId)
        : undefined
      if (!variant) return
      noteActionRun()
      dispatch(ecmoFoundationRestoreAction(variant, guided))
      return
    }
    noteActionRun()
    if (guided.kind === 'advance') {
      dispatch({ type: 'ADVANCE', seconds: guided.settleSeconds, id: guided.id })
      return
    }
    dispatch(
      guided.capturesSnapshot
        ? { type: 'CAPTURE_SNAPSHOT', id: guided.id }
        : { type: 'RECORD_INTERACTION', id: guided.id },
    )
  }

  /** An action was run on the current step. Which one, and what it showed, is not kept. */
  function noteActionRun() {
    const stepId = activeStep.id
    setProgression((current) =>
      current.actedStepIds.includes(stepId)
        ? current
        : { ...current, actedStepIds: [...current.actedStepIds, stepId] },
    )
  }

  function runComparisonBeat(beat: EcmoWalkComparisonBeat) {
    const guided = runtime.guidedActions.find((action) => action.id === beat.guidedActionId)
    if (!guided) return
    setActiveComparisonId(beat.id)
    runGuidedAction(guided)
  }

  const displayWalkStop = foundationTask?.walkStopId
    ? (walkStops.find((stop) => stop.id === foundationTask.walkStopId) ?? null)
    : focusedFoundation && foundationTask?.block !== 'blood-path'
      ? null
      : activeWalkStop
  const emphasisSceneLabelIds = displayWalkStop
    ? ecmoWalkStopSceneLabelIds(displayWalkStop, supportMode)
    : null
  const circuitPresentation =
    foundationTask?.block === 'pressure-sites'
      ? deriveEcmoCircuitPresentation(session.simulation, {
          kind: 'foundation-walk-stop',
          stopId: `pressure-${pressureSite}`,
          segmentIds: [ecmoSensorSite(pressureSite).segmentId],
          sensorSiteIds: [pressureSite, ...ecmoSensorSite(pressureSite).derivedFromSiteIds],
        })
      : foundationTask?.block === 'circuit-patient'
        ? // The task compares pArt with the patient's MAP: ring pArt on the map (MAP is lit on the monitor).
          deriveEcmoCircuitPresentation(session.simulation, {
            kind: 'foundation-walk-stop',
            stopId: 'circuit-patient-part',
            segmentIds: [ecmoSensorSite('pArt').segmentId],
            sensorSiteIds: ['pArt'],
          })
        : foundationTask?.block === 'gas-path'
          ? deriveEcmoCircuitPresentation(session.simulation, {
              kind: 'foundation-walk-stop',
              stopId: 'gas-path',
              segmentIds: ecmoGasPathSegmentIds,
              sensorSiteIds: [],
            })
          : displayWalkStop
            ? deriveEcmoCircuitPresentation(session.simulation, {
                kind: 'foundation-walk-stop',
                stopId: displayWalkStop.id,
                segmentIds: ecmoWalkStopSegmentIds(displayWalkStop),
                sensorSiteIds:
                  focusedFoundation || predictionCommitted ? displayWalkStop.sensorSiteIds : [],
              })
            : null
  // The map opens on the step's authored view, once per step entry; the walk sections author the
  // pressure-zone map so the marked stop is on screen without a tab click.
  const circuitViewPreference = activeStep.circuitView
    ? { view: activeStep.circuitView, stepId: activeStep.id }
    : null

  /* ---------------------------------------------------------------- *
   * Progression
   * ---------------------------------------------------------------- */

  function enterStep(index: number, performedNow: readonly string[]) {
    const nextStep = lesson.steps[index]
    if (!nextStep) return
    const comparisonOwner = nextStep.foundationTask?.comparisonOf
      ? lesson.steps.find(
          (step) => step.id === `${sectionId}-${nextStep.foundationTask?.comparisonOf}`,
        )
      : nextStep
    const plan = comparisonOwner ? comparisonPlanFor(comparisonOwner) : undefined
    if (plan) dispatch({ type: 'OPEN_COMPARISON', plan })
    if (nextStep.entryVariantId) {
      const variant = ecmoFoundationVariant(runtime, supportMode, nextStep.entryVariantId)
      if (variant) dispatch(ecmoFoundationRestoreAction(variant))
    }
    setProgression((current) => ({
      ...current,
      index,
      review: null,
      performedIds: performedNow,
      furthestEntered: Math.max(current.furthestEntered, index),
      furthestPerformed: Math.max(current.furthestPerformed, index - 1),
      enteredIds: current.enteredIds.includes(nextStep.id)
        ? current.enteredIds
        : [...current.enteredIds, nextStep.id],
    }))
  }

  function recordPerformed(stepId: string): readonly string[] {
    return progression.performedIds.includes(stepId)
      ? progression.performedIds
      : [...progression.performedIds, stepId]
  }

  const walkingBloodPath = Boolean(presentation && foundationTask?.block === 'blood-path')
  const walkIndex = walkStops.findIndex((stop) => stop.id === activeWalkStop?.id)

  /** A reading step shown in parts: the signal groups of a normal state, the stops of the walk. */
  function readInParts(step: (typeof lesson.steps)[number]): boolean {
    if (
      (sectionId === 'vv-normal-state' || sectionId === 'va-normal-state') &&
      step.phase === 'recognize'
    )
      return readingGroups.length > 1
    return (
      step.foundationTask?.block === 'blood-path' &&
      Boolean(ecmoTaskPresentation(lesson, step)) &&
      walkStops.length > 1
    )
  }

  /**
   * Whether a step's own work has been done in this run. Done means attempted, never correct: an
   * answer or a set of attributions committed, the comparison run (after its question, where it
   * has one), one of the bounded actions taken, a reading shown and, where it comes in parts, read
   * through. Nothing about which answer or which action is consulted.
   */
  function stepWorkDone(step: (typeof lesson.steps)[number]): boolean {
    const continued = progression.performedIds.includes(step.id)
    const shown = progression.enteredIds.includes(step.id)
    switch (step.interaction.kind) {
      case 'prediction':
      case 'transfer-item':
      case 'attribution':
        return continued
      case 'bounded-actions': {
        const actionId = step.foundationTask?.actionId
        if (actionId && comparisonPlanFor(step)) {
          const ran = session.comparisons[step.id]?.actionId === actionId
          return step.foundationTask?.storyProblemId
            ? ran && Boolean(progression.storyCommittedByStepId[step.id])
            : ran
        }
        // The shared foundations draw no action buttons on such a step, so there is nothing to run.
        return focusedFoundation || step.interaction.actions.length === 0
          ? shown
          : progression.actedStepIds.includes(step.id)
      }
      default:
        return readInParts(step) ? continued : shown
    }
  }

  const undoneSteps = lesson.steps.filter((step) => !stepWorkDone(step)).length
  const firstUndone = lesson.steps.findIndex((step) => !stepWorkDone(step))
  const firstUndoneIndex = firstUndone === -1 ? lesson.steps.length : firstUndone
  /** Required only: the step's Continue waits for one of its actions to be run. */
  const holdForWork =
    everyStepRequired &&
    activeStep.interaction.kind === 'bounded-actions' &&
    !stepWorkDone(activeStep)
  /** Required only: a story's comparison is the answer to its question, so the question comes first. */
  const answerBeforeRunning =
    everyStepRequired && Boolean(focusedStory) && !storyCommittedId && !savedComparison

  function advance() {
    if (normalReading && baselineGroupIndex < readingGroups.length - 1) {
      setBaselineGroupIndex(baselineGroupIndex + 1)
      return
    }
    if (walkingBloodPath && walkIndex < walkStops.length - 1) {
      setActiveWalkStop(walkStops[walkIndex + 1])
      return
    }
    // Guard the actual Continue handler, not just its button. A reset invalidates this task's
    // comparison, even if its step had previously been marked performed.
    if (!comparisonReady) return
    if (holdForWork) return
    const performedNow = recordPerformed(activeStep.id)
    const next = activeIndex + 1
    if (next >= lesson.steps.length) {
      setProgression((current) => ({
        ...current,
        performedIds: performedNow,
        furthestPerformed: Math.max(current.furthestPerformed, activeIndex),
      }))
      return
    }
    enterStep(next, performedNow)
  }

  function skipStep() {
    if (everyStepRequired) return
    if (isLastStep) setProgression((current) => ({ ...current, sectionReviewed: true }))
    else enterStep(activeIndex + 1, progression.performedIds)
  }

  function retryQuestion() {
    setProgression((current) => ({
      ...current,
      sectionReviewed: false,
      performedIds: current.performedIds.filter((id) => id !== activeStep.id),
      committedPredictionId:
        activeStep.interaction.kind === 'prediction' ? null : current.committedPredictionId,
      committedTransferId:
        activeStep.interaction.kind === 'transfer-item' ? null : current.committedTransferId,
      storyCommittedByStepId: { ...current.storyCommittedByStepId, [activeStep.id]: '' },
      choiceByStepId: { ...current.choiceByStepId, [activeStep.id]: '' },
      attributionByStepId: { ...current.attributionByStepId, [activeStep.id]: {} },
    }))
  }

  const selectedChoiceId = progression.choiceByStepId[activeStep.id] ?? null

  /**
   * Commit the whole set of attributions at once.
   *
   * One commitment for the set rather than one per row, so the learner reasons across all of them
   * before any of them is marked — two of the candidates act on the same component by different
   * routes, and revealing the first would give away the second.
   */
  function commitAttribution() {
    if (activeStep.interaction.kind !== 'attribution' || stepPerformed) return
    const answers = progression.attributionByStepId[activeStep.id] ?? {}
    const complete = activeStep.interaction.attribution.candidates.every(
      (candidate) => answers[candidate.id],
    )
    if (!complete) return
    const performedNow = recordPerformed(activeStep.id)
    setProgression((current) => ({
      ...current,
      performedIds: performedNow,
      furthestPerformed: Math.max(current.furthestPerformed, activeIndex),
    }))
  }

  function commitPrediction() {
    if (activeStep.interaction.kind !== 'prediction' || !selectedChoiceId || stepPerformed) return
    const performedNow = recordPerformed(activeStep.id)
    setProgression((current) => ({
      ...current,
      committedPredictionId: selectedChoiceId,
      performedIds: performedNow,
      furthestPerformed: Math.max(current.furthestPerformed, activeIndex),
    }))
    lifecycleAnalytics.recordPredictionSubmitted()
  }

  function commitTransfer() {
    if (activeStep.interaction.kind !== 'transfer-item' || !selectedChoiceId || stepPerformed)
      return
    const performedNow = recordPerformed(activeStep.id)
    setProgression((current) => ({
      ...current,
      committedTransferId: selectedChoiceId,
      performedIds: performedNow,
      furthestPerformed: Math.max(current.furthestPerformed, activeIndex),
    }))
    lifecycleAnalytics.recordTransferCompleted()
    lifecycleAnalytics.recordActivityCompleted()
  }

  /**
   * Selecting a row in the step list reviews it in place, and changes nothing else.
   *
   * Deliberately not navigation. Entering a step loads the state that step's copy is written
   * against — `phase-restoration` pins that — so a row that teleported would silently discard an
   * evolved case the learner had built with the bounded actions. The way back is the Now card's
   * Back control, which steps one at a time and says what it is doing.
   */
  function selectStepRow(index: number) {
    // Required only: back is always open; forward stops at the first step whose work is not done.
    if (everyStepRequired && index > activeIndex && index > firstUndoneIndex) return
    goToStep(index)
  }

  /**
   * Back to a step already worked, on the learner's own request.
   *
   * An owner review in September 2026 found learners restarting a whole section to revisit one
   * step, because the step list only ever expanded a recap and nothing offered a way back. This is
   * that way back: the performed set is carried through untouched, so the section does not lose its
   * progress, and the step is entered exactly as it is entered going forward — including reloading
   * the state its copy assumes, because a step read against someone else's state is a step whose
   * copy is no longer true.
   */
  function goToStep(index: number) {
    const target = lesson.steps[index]
    if (!target || index === progression.index) return
    enterStep(index, progression.performedIds)
  }

  function toggleSurface(surface: StageSurfaceId, open: boolean) {
    const stepId = activeStep.id
    setProgression((current) => {
      const next = new Set(current.surfacesByStepId[stepId] ?? activeStep.surfaces)
      if (open) next.add(surface)
      else next.delete(surface)
      return { ...current, surfacesByStepId: { ...current.surfacesByStepId, [stepId]: [...next] } }
    })
  }

  function goToSection(targetId: string) {
    if (targetId === sectionId) return
    router.push({
      pathname: `${cardiohelpEcmoNavBase}/learn`,
      query: { lesson: targetId, track: supportMode },
    })
  }

  /** The track's first section, at its first task. In the first section it restarts it. */
  function restartCourse() {
    const firstId = firstPathwaySectionId(pathway)
    if (firstId === sectionId) onRestart()
    else goToSection(firstId)
  }

  /*
   * Reaching the end of the section, under either policy: the section's id on this track and how
   * many of its steps were left undone in this run. Nothing about answers. Recorded again if the
   * learner goes back and does a step they had left, so the count is the one on screen.
   */
  useEffect(() => {
    if (!finished) {
      finishRecorded.current = null
      return
    }
    const key = String(undoneSteps)
    if (finishRecorded.current === key) return
    finishRecorded.current = key
    recordUnitFinished('cardiohelp-ecmo', `${supportMode}:${sectionId}`, { undoneSteps })
  }, [finished, sectionId, supportMode, undoneSteps])

  const openSurfaces = useMemo(
    () =>
      new Set<StageSurfaceId>(progression.surfacesByStepId[activeStep.id] ?? activeStep.surfaces),
    [activeStep.id, activeStep.surfaces, progression.surfacesByStepId],
  )
  const activeVariant =
    variants.find((variant) => variant.id === session.variantId) ?? primaryVariant

  /* ---------------------------------------------------------------- *
   * The Now card
   * ---------------------------------------------------------------- */

  const stepPosition = `Task ${activeStep.ordinal} of ${lesson.steps.length}`

  /*
   * Where this step's work is done, said in the same words the pane carries.
   *
   * One line, under the instruction, on every step. It exists because a learner review in September
   * 2026 found four steps on which the only way to know which of three panes was meant was to try
   * them: "I'm guessing I should read the middle panel, but not sure." `StageLayout` prints the
   * matching caption on the pane itself, and `foundationLessonRuntime` refuses at import to author a
   * phase without a location, so the two cannot drift apart.
   */
  const lookInLine =
    !presentation && activeStep.lookIn ? <EcmoLookInLine location={activeStep.lookIn} /> : undefined
  const previousStep = activeIndex > 0 ? lesson.steps[activeIndex - 1] : undefined
  const canGoBack = previousStep !== undefined
  const lookingBack = activeIndex < progression.furthestEntered
  /** A step's own status line, with the looking-back reassurance appended when it applies. */
  const withLookingBack = (own: string) => (lookingBack ? `${own} ${LOOKING_BACK}` : own)

  const nowModel: NowCardModel = (() => {
    /*
     * The way back, offered on every step after the first.
     *
     * The previous step is performed by construction — a learner only reaches step N by working
     * step N-1, and a lesson mounted at a later phase marks the steps before it performed — so this
     * is always a real destination rather than a control that sometimes does nothing.
     */
    const base = {
      kicker: stepPosition,
      heading: activeStep.title,
      body: activeStep.instruction,
      // The step's way forward stays in view in a flowing task; see `NowCardModel.pinActions`.
      pinActions: Boolean(presentation),
      where: presentation ? undefined : lookInLine,
      why: activeStep.rationale,

      ...(canGoBack && previousStep
        ? {
            back: {
              label: `Back to ${previousStep.title}`,
              onActivate: () => goToStep(activeIndex - 1),
            },
          }
        : {}),
      ...(lookingBack ? { status: LOOKING_BACK } : {}),
    }
    if (normalReading)
      return {
        ...base,
        body: `Read ${baselineGroupLabels[baselineGroup ?? 'all'].toLowerCase()} against this modeled run's own reference.`,
        kicker: `${stepPosition} · Signal group ${baselineGroupIndex + 1} of ${readingGroups.length}`,
        ...(baselineGroupIndex > 0
          ? {
              back: {
                label: 'Back to the previous signal group',
                onActivate: () => setBaselineGroupIndex(baselineGroupIndex - 1),
              },
            }
          : {}),
        primary: {
          label:
            baselineGroupIndex < readingGroups.length - 1
              ? `Continue to ${baselineGroupLabels[readingGroups[baselineGroupIndex + 1]]}`
              : 'Continue',
          onActivate: advance,
        },
      }
    if (walkingBloodPath)
      return {
        ...base,
        ...(walkIndex > 0
          ? {
              back: {
                label: 'Back along the blood path',
                onActivate: () => setActiveWalkStop(walkStops[walkIndex - 1]),
              },
            }
          : {}),
        primary: {
          label:
            walkIndex < walkStops.length - 1
              ? 'Follow blood to the next stop'
              : 'Continue to the gas path',
          onActivate: advance,
        },
      }
    if (focusedStory && !storyCommittedId && (!savedComparison || everyStepRequired))
      return {
        ...base,
        primary: {
          label: 'Submit answer',
          disabled: !selectedChoiceId,
          disabledReason: 'Choose an option before running the story comparison.',
          onActivate: () => {
            if (!selectedChoiceId || progression.storyCommittedByStepId[activeStep.id]) return
            setProgression((current) => ({
              ...current,
              storyCommittedByStepId: {
                ...current.storyCommittedByStepId,
                [activeStep.id]: selectedChoiceId,
              },
            }))
          },
        },
      }
    switch (activeStep.interaction.kind) {
      case 'attribution': {
        const answers = progression.attributionByStepId[activeStep.id] ?? {}
        const unanswered = activeStep.interaction.attribution.candidates.filter(
          (candidate) => !answers[candidate.id],
        ).length
        return stepPerformed
          ? {
              ...base,
              status: withLookingBack('Answers recorded.'),
              primary: isLastStep
                ? undefined
                : {
                    label: 'Continue',
                    onActivate: advance,
                    icon: <ArrowRight aria-hidden="true" />,
                  },
            }
          : {
              ...base,
              primary: {
                label: activeStep.actionLabel,
                onActivate: commitAttribution,
                disabled: unanswered > 0,
                disabledReason:
                  unanswered === 1
                    ? 'One change still needs a component.'
                    : `${unanswered} changes still need a component.`,
                icon: <SlidersHorizontal aria-hidden="true" />,
              },
            }
      }
      case 'prediction':
        if (focusedMapQuestion) return base
        return stepPerformed
          ? { ...base, status: withLookingBack('Committed.') }
          : {
              ...base,
              primary: {
                label: activeStep.actionLabel,
                onActivate: commitPrediction,
                disabled: selectedChoiceId === null,
                disabledReason: 'Choose one option to enable this.',
                icon: <SlidersHorizontal aria-hidden="true" />,
              },
            }
      case 'transfer-item':
        if (focusedMapQuestion) return base
        return stepPerformed
          ? { ...base, status: withLookingBack('This section is available to review at any time.') }
          : {
              ...base,
              primary: {
                label: activeStep.actionLabel,
                onActivate: commitTransfer,
                disabled: selectedChoiceId === null,
                disabledReason: 'Choose one option to enable this.',
                icon: <SlidersHorizontal aria-hidden="true" />,
              },
            }
      case 'bounded-actions':
        if (comparisonPlan && foundationTask?.actionId)
          return {
            ...base,
            status: savedComparison ? undefined : 'Run the comparison to continue.',
            primary: savedComparison ? { label: 'Continue', onActivate: advance } : undefined,
          }
        return {
          ...base,
          primary: {
            label: activeStep.actionLabel,
            onActivate: advance,
            ...(holdForWork
              ? { disabled: true, disabledReason: stepPolicy.notice ?? undefined }
              : {}),
          },
        }
      default:
        return stepPerformed && isLastStep
          ? { ...base, status: withLookingBack('Done.') }
          : {
              ...base,
              primary: {
                label: activeStep.actionLabel,
                onActivate: advance,
                icon: <ArrowRight aria-hidden="true" />,
              },
            }
    }
  })()

  /*
   * When the answer / skip row is drawn, and what it offers.
   *
   * It used to follow every step. On a reading step there is nothing to reveal and the card's own
   * button already moves on, so the row was three controls for no question. It is drawn where there
   * is a question, or where the step's own way forward is not available yet (a comparison that has
   * not been run). Before an answer it offers the answer and a skip; after one, another attempt.
   */
  const stepHasQuestion =
    Boolean(focusedStory) ||
    activeStep.interaction.kind === 'prediction' ||
    activeStep.interaction.kind === 'transfer-item' ||
    activeStep.interaction.kind === 'attribution'
  const questionAnswered =
    stepHasQuestion && (focusedStory ? Boolean(storyCommittedId) : stepPerformed)
  const supportOffered = stepHasQuestion || (!completionShown && !nowModel.primary)
  /** Required only: the policy's sentence stands where Skip would have been offered. */
  const supportNotice =
    everyStepRequired && supportOffered && !questionAnswered && !completionShown
      ? stepPolicy.notice
      : null

  /*
   * The prediction, when it is a question about a place.
   *
   * `content/mapAnswerTargets` says which items are answered on the circuit: every choice has to be
   * somewhere on the drawing, or the item keeps its list. When one qualifies the radio group moves
   * out of this pane and onto the map as numbered pins, and the map also carries the question and submission control for the introductory tasks.
   */
  const mapAnswerItem =
    activeStep.interaction.kind === 'prediction' || activeStep.interaction.kind === 'transfer-item'
      ? activeStep.interaction.item
      : null
  const mapAnswerTargets = mapAnswerItem ? ecmoMapAnswerTargets(mapAnswerItem.id) : null
  const mapAnswer: CircuitMapAnswerProps | null =
    mapAnswerItem && mapAnswerTargets
      ? {
          item: mapAnswerItem,
          targets: mapAnswerTargets,
          selectedChoiceId: selectedChoiceId ?? null,
          committedChoiceId:
            activeStep.interaction.kind === 'prediction'
              ? progression.committedPredictionId
              : progression.committedTransferId,
          correctChoiceIds: mapAnswerItem.correctChoiceIds,
          name: `ecmo-foundation-${activeStep.id}`,
          ...(focusedMapQuestion
            ? {
                // The rows, Submit and the answer live in the question card; the map keeps its pins.
                choicesOutsideMap: true,
                inlineActions: (
                  <div className={styles.mapQuestionActions} data-map-question-actions>
                    {!stepPerformed ? (
                      <button
                        type="button"
                        className={shellStyles.nowPrimary}
                        disabled={!selectedChoiceId}
                        aria-describedby={selectedChoiceId ? undefined : mapQuestionHintId}
                        onClick={
                          activeStep.interaction.kind === 'prediction'
                            ? commitPrediction
                            : commitTransfer
                        }
                      >
                        Submit answer
                      </button>
                    ) : (
                      <>
                        <div data-verdict>
                          <ChoiceReasoningFeedback
                            choice={
                              mapAnswerItem.choices.find(
                                (choice) => choice.id === selectedChoiceId,
                              )!
                            }
                            outcome="stated"
                            frames={ECMO_VERDICT_FRAMES}
                            explanation={mapAnswerItem.explanation}
                            evidenceIds={mapAnswerItem.evidenceIds}
                          />
                          <EcmoOtherAnswers
                            item={mapAnswerItem}
                            committedChoiceId={selectedChoiceId!}
                          />
                        </div>
                        {activeStep.interaction.kind === 'prediction' ? (
                          <button
                            type="button"
                            className={shellStyles.nowPrimary}
                            onClick={advance}
                          >
                            Continue
                          </button>
                        ) : nextSection ? (
                          <div data-stage-completion>
                            <p>Section reviewed.</p>
                            <button
                              type="button"
                              className={shellStyles.nowPrimary}
                              onClick={() => goToSection(nextSection.id)}
                            >
                              Continue to {nextSection.title}
                            </button>
                          </div>
                        ) : null}
                      </>
                    )}
                  </div>
                ),
              }
            : {}),
          onSelect: (choiceId) =>
            setProgression((current) => ({
              ...current,
              choiceByStepId: { ...current.choiceByStepId, [activeStep.id]: choiceId },
            })),
        }
      : null
  /*
   * Which pane a compact viewport opens on for this step.
   *
   * A map-answered step's only answer control is the set of places on the circuit map, in the
   * simulator pane, and at a compact width exactly one pane is on screen — so that step has to open
   * there whatever its authored location says. Everything else follows the location the Now card
   * prints, so the pane the learner is sent to is the pane they are shown.
   */
  const compactPane = mapAnswer
    ? 'tertiary'
    : activeStep.lookIn?.pane === 'teaching'
      ? 'secondary'
      : activeStep.lookIn?.pane === 'simulator'
        ? 'tertiary'
        : 'primary'

  function choiceFieldset(
    item: {
      readonly id: string
      readonly stem: string
      readonly choices: readonly { id: string; label: string }[]
    },
    legendId: string,
    disabled = stepPerformed,
  ) {
    return (
      <fieldset
        className={styles.choiceList}
        disabled={disabled}
        aria-labelledby={legendId}
        data-prediction-choices
      >
        <legend id={legendId}>{item.stem}</legend>
        {orderChoices(item.id, item.choices).map((choice) => (
          <label
            key={choice.id}
            className={styles.choice}
            data-selected={selectedChoiceId === choice.id}
          >
            <input
              type="radio"
              name={`ecmo-foundation-${activeStep.id}`}
              value={choice.id}
              checked={selectedChoiceId === choice.id}
              onChange={() =>
                setProgression((current) => ({
                  ...current,
                  choiceByStepId: { ...current.choiceByStepId, [activeStep.id]: choice.id },
                }))
              }
            />
            <span>{choice.label}</span>
          </label>
        ))}
      </fieldset>
    )
  }

  /*
   * Every applicable teaching step can load its authored state. Transfer needs it too: the VV capstone's
   * transfer answer is "load the re-drainage preview and read it", which cannot happen if the
   * actions vanish when the transfer item appears.
   *
   * Open on Act and on Observe, folded elsewhere. Observe was folded until a learner review in
   * September 2026: four sections tell the learner at that step to compare a value "after each
   * action" or "in both states", and the buttons those sentences mean were behind a closed
   * disclosure on a step where the console is not operable either.
   *
   * On the Act step this whole block is handed to the Now card as its interaction body rather than
   * rendered after it, which is what the card's own contract has always said should happen with it.
   * Before that it sat below the card, in the same flat outlined box as a radio option, beside a
   * bright "Continue" that advanced the step without any action having been run — so the only
   * control that looked like a control was the one that skipped the work.
   */
  const boundedActions =
    !focusedFoundation && activeStep.phase !== 'recognize' && activeStep.phase !== 'predict' ? (
      <details
        className={styles.boundedActionsPanel}
        open={activeStep.phase === 'act' || activeStep.phase === 'observe'}
        data-bounded-actions
      >
        <summary>Actions you can take</summary>
        <div className={styles.boundedActions}>
          {runtime.guidedActions.map((guided) => (
            <button
              key={guided.id}
              type="button"
              className={styles.boundedAction}
              data-guided-action={guided.id}
              data-guided-action-kind={guided.kind}
              onClick={() => runGuidedAction(guided)}
            >
              <span className="font-semibold">{guided.label}</span>
              <small>{guided.description}</small>
            </button>
          ))}
          {session.interactionsSinceRestore.length > 0 ? (
            <div data-interaction-evidence>
              <p className={shellStyles.kicker}>Looked at since this circuit was loaded</p>
              <ul className="mt-1 grid gap-1">
                {session.interactionsSinceRestore.map((id) => (
                  <li key={id} data-interaction={id}>
                    {runtime.guidedActions.find((guided) => guided.id === id)?.label ?? id}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </details>
    ) : null

  const nowBody = (() => {
    const { interaction } = activeStep
    if (focusedMapQuestion) return null
    if (focusedStory) {
      const choice = focusedStory.item.choices.find(
        (candidate) => candidate.id === storyCommittedId,
      )
      return (
        <>
          {choiceFieldset(focusedStory.item, 'story-prediction-heading', Boolean(choice))}
          {choice ? (
            <ChoiceReasoningFeedback
              choice={choice}
              outcome="stated"
              frames={ECMO_VERDICT_FRAMES}
              explanation={focusedStory.item.explanation}
              evidenceIds={focusedStory.item.evidenceIds}
            />
          ) : null}
        </>
      )
    }
    if (interaction.kind === 'attribution') {
      const { attribution } = interaction
      const answers = progression.attributionByStepId[activeStep.id] ?? {}
      const revealed = stepPerformed
      return (
        <div className={styles.attribution} data-attribution>
          <p className={styles.attributionPrompt}>{attribution.prompt}</p>
          {attribution.candidates.map((candidate) => {
            const chosen = answers[candidate.id]
            const right = chosen === candidate.componentId
            const actual = ecmoDeliveryComponentById(candidate.componentId)
            const selectId = `attribution-${candidate.id}`
            return (
              <div
                key={candidate.id}
                className={styles.attributionRow}
                data-attribution-candidate={candidate.id}
                data-attribution-outcome={
                  revealed ? (right ? 'correct' : 'not-correct') : undefined
                }
              >
                <label htmlFor={selectId}>{candidate.label}</label>
                <select
                  id={selectId}
                  value={chosen ?? ''}
                  disabled={revealed}
                  onChange={(event) =>
                    setProgression((current) => ({
                      ...current,
                      attributionByStepId: {
                        ...current.attributionByStepId,
                        [activeStep.id]: {
                          ...(current.attributionByStepId[activeStep.id] ?? {}),
                          [candidate.id]: event.target.value,
                        },
                      },
                    }))
                  }
                >
                  <option value="">Choose a component…</option>
                  {attribution.components.map((component) => (
                    <option key={component.id} value={component.id}>
                      {component.label}
                    </option>
                  ))}
                </select>
                {revealed ? (
                  <p className={styles.attributionVerdict}>
                    <strong data-attribution-outcome-label>
                      {right ? 'Correct.' : 'Not correct.'}
                    </strong>{' '}
                    {right ? '' : `This acts on ${actual?.label.toLowerCase()}. `}
                    {candidate.rationale}
                  </p>
                ) : null}
              </div>
            )
          })}
          {revealed ? (
            <div className={styles.attributionComponents} data-attribution-components>
              {attribution.components.map((component) => (
                <p key={component.id}>
                  <strong>{component.label}.</strong> {component.definition}
                </p>
              ))}
            </div>
          ) : null}
          <EcmoSourceList
            compact
            evidenceIds={attribution.sourceIds}
            claims={attribution.claims}
            title="Sources"
            headingLevel={4}
          />
        </div>
      )
    }
    if (interaction.kind === 'bounded-actions') return focusedFoundation ? null : boundedActions
    if (interaction.kind === 'prediction' || interaction.kind === 'transfer-item') {
      const { item } = interaction
      const committedId =
        interaction.kind === 'prediction'
          ? progression.committedPredictionId
          : progression.committedTransferId
      const committedChoice = item.choices.find((choice) => choice.id === committedId)
      return (
        <>
          {mapAnswer && focusedMapQuestion ? null : mapAnswer ? (
            <div className={styles.mapAnswerPrompt} data-map-answer-prompt>
              <p id="prediction-heading" className={styles.mapAnswerStem}>
                {item.stem}
              </p>
              <p>
                Choose the place on the circuit map in the Simulator panel. Four places are numbered
                on the drawing, and the same numbers label the choices.
              </p>
              {selectedChoiceId ? (
                <p data-map-answer-chosen>
                  <strong>You have chosen:</strong>{' '}
                  {item.choices.find((choice) => choice.id === selectedChoiceId)?.label}
                </p>
              ) : null}
            </div>
          ) : (
            choiceFieldset(
              item,
              interaction.kind === 'prediction' ? 'prediction-heading' : 'transfer-heading',
            )
          )}
          {committedChoice ? (
            <div className="grid gap-3" data-verdict>
              <ChoiceReasoningFeedback
                choice={committedChoice}
                outcome="stated"
                frames={ECMO_VERDICT_FRAMES}
                explanation={item.explanation}
                evidenceIds={item.evidenceIds}
              />
              {/*
                Why the other answers do not fit.

                Five foundation sections tell the learner, one pane to the left, to "commit a
                prediction, then read why the other answers do not fit" — and this card showed only
                the chosen option's rationale, so there was nothing to read. The drill half of the
                same pathway has offered exactly this disclosure all along; the shared card the
                foundations render does not, and is four other modules' as well. So the foundations
                render it themselves, in the wording their own instruction already uses.
              */}
              <EcmoOtherAnswers item={item} committedChoiceId={committedChoice.id} />
              {interaction.kind === 'prediction' && !focusedMapQuestion ? (
                <button type="button" className={shellStyles.nowPrimary} onClick={advance}>
                  Continue
                </button>
              ) : null}
            </div>
          ) : null}
        </>
      )
    }
    return null
  })()

  /* ---------------------------------------------------------------- *
   * Panes
   * ---------------------------------------------------------------- */

  const simulation = session.simulation
  const activeAlarm = simulation.alarms.find((alarm) => alarm.active && alarm.source === 'device')
  const contextLine: EcmoContextStripLine = {
    mode: supportMode.toUpperCase(),
    flow: simulation.circuit.flowSensorConnected
      ? `${simulation.circuit.bloodFlow.toFixed(2)} L/min`
      : '-- · flow sensor disconnected',
    rpm: `${simulation.device.rpmSetpoint} RPM`,
    sweep: `${simulation.gas.sweepLpm.toFixed(1)} L/min`,
    alarm: activeAlarm
      ? { priority: activeAlarm.priority, text: activeAlarm.message }
      : { priority: 'none', text: 'No active device alarm' },
  }

  /*
   * Where the page's numbers come from, and the clock that moves them — in the sections that let the
   * learner run the circuit.
   *
   * The four shared foundations used to open their visual column with a one-sentence card instead:
   * "VV reference circuit. You don’t operate the circuit in these sections. It shows what each task
   * is about; when a task changes it, the button is in the task." (tester feedback, 2026-10-13: "When
   * do I click on this simulator?"). The same tester (2026-10-23) asked for it to go: every task
   * there now says what to look at, and a task that changes the circuit has its button in the task.
   * Which state is loaded is still stamped on the task (`data-active-state-variant`).
   */
  const stateCard = focusedFoundation ? null : (
    <div className={styles.stateCard} data-active-state-variant={activeVariant.id}>
      <p className={shellStyles.kicker}>The numbers on this page come from</p>
      <p className="font-semibold">{activeVariant.label}</p>
      {running ? null : (
        <p data-clock-held>
          The clock is held here, so the circuit stays as it is until you start it.
        </p>
      )}
      <div className={styles.stateControls}>
        <button
          type="button"
          className={shellStyles.nowSecondary}
          data-clock-running={running}
          onClick={() => dispatch({ type: 'SET_CLOCK_RUNNING', running: !running })}
        >
          {running ? 'Pause the circuit' : 'Let the circuit run on'}
        </button>
        <button
          type="button"
          className={shellStyles.nowSecondary}
          data-restore-primary
          onClick={() => dispatch(ecmoFoundationRestoreAction(primaryVariant))}
        >
          Restore {primaryVariant.label}
        </button>
      </div>
    </div>
  )

  const consoleNode = (
    <>
      <FitWidthSurface mode={presentation ? 'actual' : 'fit'} label="CARDIOHELP console">
        <CardiohelpConsole
          state={simulation}
          dispatch={(action) => dispatch({ type: 'SIMULATION', action })}
          controlsEnabled={false}
          guidedControlId={pointedControl}
        />
      </FitWidthSurface>
      {focusedFoundation ? <CircuitPressureIdentity /> : null}
    </>
  )

  /*
   * Every source this lesson cites, for the footer that cites them all in one place.
   * Derived from the content registries rather than reported by the panes at render, so the
   * set cannot go stale behind a surface that quietly starts citing something new — see
   * `content/stageSources.ts` and the rendered check in `stage-sources.test.ts`.
   */
  const stageSources = useMemo(() => ecmoFoundationStageSources(sectionId), [sectionId])

  const simulator = (
    <>
      <EcmoSimulatorSurfaces
        console={presentation && !presentation.console ? null : consoleNode}
        surfaceIds={presentation?.surfaces}
        state={simulation}
        dispatch={(action) => dispatch({ type: 'SIMULATION', action })}
        controlsEnabled={false}
        emphasisSceneLabelIds={emphasisSceneLabelIds}
        circuitPresentation={circuitPresentation}
        mapAnswer={mapAnswer}
        circuitMeasurementNote={focusedFoundation ? PART_MEASUREMENT_IDENTITY : undefined}
        monitorEmphasis={foundationTask?.block === 'circuit-patient' ? 'map' : undefined}
        // Keep the existing whole-map frame; highlighting follows the active teaching task.
        circuitAutoScroll={false}
        circuitFit="pane"
        circuitViewPreference={circuitViewPreference}
        locationDisclosure={foundationCircuitLocationDisclosure(
          sectionId,
          stepPerformed,
          Boolean(foundationTask?.mapRetrieval),
        )}
        // The readings a teaching task is about are printed in its own text.
        liveReadings={focusedFoundation ? 'closed' : 'open'}
        guidedControlId={pointedControl}
        openSurfaces={openSurfaces}
        onToggleSurface={toggleSurface}
      />
    </>
  )

  const prose = activeStep.teaching.prose
  /*
   * Per-step reveal of the teaching column.
   *
   * A foundation panel is written as a whole lesson — the walk, the comparisons, the definitions,
   * the boundaries. Read all at once on the first step it is a wall (the R4 baseline measured a
   * teaching pane holding twelve screens of it). Each task selects its relevant blocks; the full
   * teaching remains available without an answer.
   */
  const teachingPreview = false
  const teachingExpanded = teachingPreview && progression.expandedTeachingStepId === activeStep.id
  const narrative =
    section && prose !== 'none' ? (
      <section className={teachingStyles.section} aria-labelledby="lesson-narrative-heading">
        <h3 id="lesson-narrative-heading" className={teachingStyles.heading}>
          Lesson narrative
        </h3>
        <p className="mt-2">{section.summary}</p>
        {/*
          S5-3 (ECMO-FELLOW-04): the section's key points reached the learner only at Explain, the
          fifth task, after the optional prediction they are the teaching for. The first task now
          carries them under the summary. They are the section's existing points, unchanged, and the
          full narrative at Explain is where it was.
        */}
        {prose === 'summary' && activeStep.phase === 'recognize' && section.bullets ? (
          <div className="mt-3" data-lesson-key-points>
            <p className="font-semibold">Key points</p>
            <ul className="mt-2 grid gap-2">
              {section.bullets.map((bullet) => (
                <li key={bullet} className="rounded-xl border px-3 py-2">
                  {bullet}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {prose === 'full' ? (
          <>
            <div className="mt-3 grid gap-3" data-lesson-paragraphs>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            {section.bullets ? (
              // A plain list, and no device-scope note under it: the explain page read as a stack of
              // boxes (tester feedback, 2026-10-14); the device scope is in "About this module".
              <ul className="mt-3 grid list-disc gap-1 pl-5" data-lesson-bullets>
                {section.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}
        {/*
          The narrative's own source list used to sit here, at every prose level. An owner
          review moved every stage list into one folded block in the footer, so this pane
          carries the lesson and the footer carries what it rests on.
        */}
      </section>
    ) : null

  const teaching = (
    <div
      className={styles.teachingColumn}
      ref={teachingRef}
      data-focused-foundation={focusedFoundation || undefined}
      data-pane="teaching"
      data-teaching-preview={teachingPreview && !teachingExpanded ? 'true' : undefined}
    >
      {teachingPreview ? (
        <button
          type="button"
          className={styles.teachingRevealToggle}
          aria-expanded={teachingExpanded}
          data-teaching-reveal
          onClick={() =>
            setProgression((current) => ({
              ...current,
              expandedTeachingStepId: teachingExpanded ? null : activeStep.id,
            }))
          }
        >
          {teachingExpanded
            ? 'Show only the first part of the teaching'
            : 'Show the rest of the teaching for this section'}
        </button>
      ) : null}
      <StageTeachingScope
        value={{
          phase: activeStep.phase,
          predictionCommitted,
          stepId: activeStep.id,
          foundationBlock: foundationTask?.block,
          focusedPresentation: Boolean(presentation),
          teachingSections: foundationPresentationSections[sectionId]?.[activeStep.phase]?.filter(
            (id) =>
              !normalReading ||
              baselineGroupIndex === 0 ||
              (id !== 'vv-topology-heading' && id !== 'va-topology-heading'),
          ),
          baselineGroup,
          onPointControl: (controlId) => setPointer({ stepId: activeStep.id, controlId }),
          foundationNavigation:
            !presentation &&
            foundationTask &&
            activeStep.lookIn?.pane === 'teaching' &&
            activeStep.interaction.kind === 'read'
              ? {
                  instruction: activeStep.instruction,
                  nextTitle: lesson.steps[activeIndex + 1]?.title ?? 'the next step',
                  onContinue: advance,
                }
              : undefined,
        }}
      >
        {/*
          At Explain the narrative comes first.

          The Explain step's instruction is "review the lesson narrative", and the narrative was
          rendered after the whole teaching panel — roughly the tenth block down a pane that scrolls
          on its own and is never scrolled for the learner, under a first line reading "Circuit walk
          · stop N of 6". A learner review in September 2026: "it tells me to read the lesson
          narrative, which I'm guessing is the middle panel, although it's not labeled 'lesson
          narrative' it's labeled 'circuit walk'." At every other step the narrative is a summary or
          absent, and the panel is what the step is about, so the order only flips where the step
          asks for the narrative by name.
        */}
        {prose === 'full' ? narrative : null}
        {foundationTask?.block === 'application' ||
        (presentation &&
          !focusedFoundation &&
          activeStep.phase === 'predict' &&
          foundationPresentationSections[sectionId]) /*
            A question about a new case stands alone: the teaching panel steps aside for it.

            This slot used to hold a card saying the case was separate, that "the reference circuit
            is not the case", how to answer, and what Back does. A tester (2026-10-13) read it on a
            page with no circuit on it and asked what it referred to. Nothing replaces it: the
            question states its own findings, and the column it stood in is given to the question.
          */ ? null : (
          <EcmoFoundationTeachingPanel
            sectionId={sectionId}
            state={simulation}
            snapshot={session.snapshot}
            pressureSite={pressureSite}
            onPressureSiteChange={setPressureSite}
            walk={{
              activeStopId: foundationTask?.walkStopId ?? activeWalkStop?.id,
              onStopChange: setActiveWalkStop,
              navigationInTask: Boolean(presentation),
              onRunComparison: runComparisonBeat,
              activeComparisonId,
              pastPrediction: focusedFoundation || predictionCommitted,
            }}
          />
        )}
        {prose === 'full' ? null : narrative}
        {conflict && prose === 'full' ? (
          <HeldDisagreement conflict={conflict} headingLevel={3} />
        ) : null}
      </StageTeachingScope>
    </div>
  )

  const storyProblems = ecmoStoryProblemsFor(sectionId)
  /*
   * The comparison: its replay controls, then its matched Before / After / Change.
   *
   * A fellow walkthrough (S3-1) pressed "Increase pump speed by 300 rpm", watched the button vanish,
   * and found the result table under two screens of teaching; the host then jumped the page 900 px to
   * reach it. In a flowing task the block now sits directly under the Now card's action: the Run
   * button's slot is taken, after a run, by Repeat and Reset in the same place, and the saved result
   * is the next thing below them. The teaching follows, unchanged. Nothing reruns on layout: the
   * table reads the saved comparison, and only these buttons write one.
   */
  const comparisonBlock = comparisonPlan ? (
    <div
      className={styles.comparisonBlock}
      data-comparison-block
      data-active-state-variant={activeVariant.id}
    >
      {foundationTask?.actionId && !answerBeforeRunning ? (
        <div className={styles.comparisonControls} data-comparison-controls>
          <button
            type="button"
            className={savedComparison ? shellStyles.nowSecondary : shellStyles.nowPrimary}
            data-now-primary={
              !savedComparison && (!focusedStory || storyCommittedId) ? true : undefined
            }
            data-comparison-run
            onClick={() => runFocusedComparison(comparisonPlan)}
          >
            {savedComparison
              ? 'Repeat this comparison'
              : focusedStory && !storyCommittedId
                ? 'Run comparison without answering'
                : comparisonPlan.guided.label}
          </button>
          {savedComparison ? (
            <button
              type="button"
              className={shellStyles.nowSecondary}
              onClick={() => resetFocusedComparison(comparisonPlan)}
            >
              Reset this comparison
            </button>
          ) : null}
        </div>
      ) : null}
      <FoundationComparison
        baseline={ecmoFoundationSnapshot(
          createFoundationVariantState(comparisonPlan.baselineVariant),
        )}
        comparison={savedComparison}
        actionId={comparisonPlan.guided.id}
        supportMode={supportMode}
      />
    </div>
  ) : null
  // In a flowing task the question (for a story step), the action's replay row and the result lead
  // the card; the teaching and the simulator surfaces follow. The fixed fallback keeps its order.
  const comparisonLeads = Boolean(presentation && comparisonBlock)
  // Required only: no Skip, and the answer is not shown in place of the learner's own.
  const optionalExplanation = supportOffered ? (
    <EcmoOptionalExplanation
      key={activeStep.id}
      onContinue={questionAnswered || completionShown || everyStepRequired ? undefined : skipStep}
      onRetry={questionAnswered ? retryQuestion : undefined}
      notice={supportNotice}
      noticeId={STEP_POLICY_NOTICE_ID}
    >
      {!stepHasQuestion || questionAnswered || everyStepRequired ? null : mapAnswerItem ? (
        <>
          <p>{mapAnswerItem.explanation}</p>
          <ul>
            {mapAnswerItem.choices.map((choice) => (
              <li key={choice.id}>
                <strong>{choice.label}</strong> {choice.rationale}
              </li>
            ))}
          </ul>
        </>
      ) : focusedStory ? (
        <p>{focusedStory.item.explanation}</p>
      ) : activeStep.interaction.kind === 'attribution' ? (
        <ul>
          {activeStep.interaction.attribution.candidates.map((candidate) => (
            <li key={candidate.id}>
              <strong>{candidate.label}</strong> {candidate.rationale}
            </li>
          ))}
        </ul>
      ) : null}
    </EcmoOptionalExplanation>
  ) : null
  /*
   * A question answered on the map, as one card: the question, the numbered places, Submit, and
   * Show answer / Skip, together and set apart from the task's own text.
   *
   * The stem used to be a callout above the map, with the numbered places and Submit under the map
   * and Show answer / Skip under the legend after that — a tester (2026-10-23) read it as more
   * step-by-step text rather than a question to answer. The card now takes the column beside the
   * map, so on a wide screen the question and the drawing it is about are side by side. The map
   * keeps its numbered pins, which label the same radios; its sensor labels stay withheld until the
   * answer is submitted.
   */
  const mapQuestionCard =
    focusedMapQuestion && mapAnswer ? (
      <section
        className={styles.mapQuestionCallout}
        aria-labelledby={mapQuestionKickerId}
        data-map-question-callout
      >
        <p id={mapQuestionKickerId} className={styles.mapQuestionKicker}>
          Question
        </p>
        <CircuitMapAnswerChoices
          {...mapAnswer}
          legendClassName={styles.mapQuestionStem}
          hint={
            stepPerformed ? null : (
              <p id={mapQuestionHintId} className={styles.mapQuestionHow}>
                Choose one of the numbered places, in this list or on the map, then submit your
                answer.
              </p>
            )
          }
        />
        {optionalExplanation}
      </section>
    ) : null
  const task = (
    <>
      <div
        ref={nowFocusRef}
        tabIndex={-1}
        data-now-focus
        data-active-phase={activeStep.phase}
        data-active-state-variant={focusedFoundation ? activeVariant.id : undefined}
      >
        <EcmoNowCard model={nowModel}>
          {comparisonLeads ? (
            <div className={styles.comparisonLead} data-comparison-lead>
              {/*
                One unit beside the comparison, so on a wide screen the question and the values that
                answer it sit side by side (tester feedback, 2026-10-14: "should the values be next
                to the question … so that they change when you select an answer?").
              */}
              {focusedStory ? <div data-story-question>{nowBody}</div> : null}
              {comparisonBlock}
            </div>
          ) : null}
          <ActivityContent
            presentation={presentation}
            teaching={mapQuestionCard ?? teaching}
            visual={
              presentation && (presentation.console || presentation.surfaces.length > 0)
                ? simulator
                : null
            }
          >
            {(comparisonLeads && focusedStory) || focusedMapQuestion ? null : nowBody}
            {comparisonLeads ? null : comparisonBlock}
            {mapQuestionCard ? null : optionalExplanation}
          </ActivityContent>
        </EcmoNowCard>
      </div>
      {/*
        Says where the page's numbers come from. It read "Model reference for this task" with a note
        that the values were "a teaching anchor … not a set of bedside target values", and on a
        question page with no circuit drawn a tester (2026-10-14) said there was no model or circuit
        there to refer to. The teaching panel's live numbers are what it refers to, so it says that.
      */}
      {!focusedFoundation ? stateCard : null}
      {/* On the Act step the card carries these; rendering them here too would duplicate every id. */}
      {activeStep.interaction.kind === 'bounded-actions' ? null : boundedActions}
      {!focusedFoundation &&
      (activeStep.phase === 'observe' || activeStep.phase === 'explain') &&
      storyProblems.length > 0 ? (
        <FoundationStoryProblems
          stories={storyProblems}
          state={session.simulation}
          ranActionIds={session.interactionsSinceRestore}
          answerFirst={everyStepRequired}
          onRun={(guidedActionId) => {
            const guided = runtime.guidedActions.find((action) => action.id === guidedActionId)
            if (guided) runGuidedAction(guided)
          }}
        />
      ) : null}
      {activeIndex === 0 && sectionSpec ? (
        <details className={styles.objectives} data-stage-objectives>
          <summary>What this section is for</summary>
          <p>{sectionSpec.objective}</p>
          <p>
            <strong>One new idea:</strong> {sectionSpec.newConcept}
          </p>
        </details>
      ) : null}
      {/*
        S1-7 (ECMO-FELLOW-04): an optional recap on the last task of a section whose tasks never
        print its narrative. Folded, and never required; once the section is reviewed the same
        points are shown on the completion card instead.
      */}
      {isLastStep && section?.recap && !completionShown ? (
        <details className={styles.objectives} data-section-recap>
          <summary>Key points from this section</summary>
          <ul>
            {section.recap.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
        </details>
      ) : null}
      <details open={!presentation} data-task-history>
        <summary>Tasks in this section</summary>
        <StepList
          lesson={lesson}
          currentIndex={activeIndex}
          furthestPerformedIndex={progression.furthestPerformed}
          performedStepIds={performedIds}
          predictionCommitted={predictionCommitted}
          reviewIndex={progression.review}
          recapFor={(index) => {
            const step = lesson.steps[index]
            if (!step) return []
            if (
              step.interaction.kind === 'prediction' ||
              step.interaction.kind === 'transfer-item'
            ) {
              const choiceId = progression.choiceByStepId[step.id]
              const choice = step.interaction.item.choices.find((item) => item.id === choiceId)
              return choice ? [`You chose: ${choice.label}`] : ['Committed.']
            }
            return []
          }}
          onSelect={selectStepRow}
          {...(everyStepRequired
            ? {
                lockedAfterIndex: firstUndoneIndex,
                // Printed under the list only when the task itself is not already showing it.
                lockedReason: supportNotice || holdForWork ? null : stepPolicy.notice,
                lockedReasonId: holdForWork && !supportNotice ? undefined : STEP_POLICY_NOTICE_ID,
              }
            : {})}
        />
      </details>
      {completionShown ? (
        <section
          className={styles.completion}
          role="status"
          aria-live="polite"
          data-stage-completion
        >
          <h3>Section reviewed</h3>
          {section?.recap ? (
            <div className={styles.objectives} data-section-recap>
              <p>
                <strong>Key points from this section</strong>
              </p>
              <ul>
                {section.recap.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {/* S9-3: as on the drill card — "reviewed" is a place marker, not a record of performance. */}
          <p data-section-reviewed-meaning>
            “Reviewed” marks where you have been in this section. It does not record that a step was
            performed or answered.
          </p>
          <p>Continue to the next section to keep building on this.</p>
          {nextSection ? (
            <div className={styles.completionActions}>
              <button
                type="button"
                className={shellStyles.nowPrimary}
                onClick={() => goToSection(nextSection.id)}
              >
                Continue to next section: {nextSection.title}
                <ArrowRight aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </>
  )

  const header = (
    <EcmoSectionHeader
      breadcrumb={{ href: cardiohelpEcmoNavBase, label: 'ECMO Management' }}
      kicker={`${focusedFoundation ? 'Shared foundations · ' : ''}${supportMode.toUpperCase()} track · Section ${lesson.index + 1} of ${lesson.total} · ${lesson.minutes} min`}
      title={lesson.title}
      meta={trackIsFixed ? [FIXED_PATHWAY_COPY[supportMode]] : undefined}
      sectionsControl={
        <SectionsDrawer
          pathway={pathway}
          activeSectionId={sectionId}
          position={`${lesson.index + 1} of ${lesson.total}`}
          onSelect={goToSection}
        />
      }
      onMainMenu={() =>
        router.push({ pathname: `${cardiohelpEcmoNavBase}/learn`, query: { track: supportMode } })
      }
      helpRef={helpButtonRef}
      onHelp={() => setHelpOpen(true)}
      onRestart={onRestart}
      restartLabel="Restart section"
      onRestartCourse={restartCourse}
      onSaveAndExit={() => router.push(cardiohelpEcmoNavBase)}
      resumedNote={
        focusedFoundation && mount.clamped
          ? 'This section restarted at its first teaching task. Answers and demonstrations are not restored by a link or refresh; historical completion is kept.'
          : mount.clamped
            ? `This section reopened at its first task with a fresh teaching state. Choose any task from the outline. Earlier choices, snapshots, and actions were not restored.`
            : mount.index > 0
              ? `Opened at the ${requestedPhase} step with a clean teaching state. Earlier choices, snapshots, and actions were not restored.`
              : undefined
      }
    />
  )

  const helpDialog = (
    <EcmoHelpDialog
      open={helpOpen}
      onClose={() => setHelpOpen(false)}
      returnFocusTo={helpButtonRef}
    >
      <p className={shellStyles.kicker}>{stepPosition}</p>
      <p>
        <strong>{activeStep.title}</strong>
      </p>
      <p>{activeStep.instruction}</p>
      {lookInLine ? <p>{lookInLine}</p> : null}
      {activeStep.rationale ? <p>{activeStep.rationale}</p> : null}
    </EcmoHelpDialog>
  )

  return (
    <CardiohelpModuleFrame
      locale={locale}
      activeHref={`${cardiohelpEcmoNavBase}/learn`}
      activityMode
    >
      <StageSourcesScope>
        <StageLayout
          presentation={presentation}
          stageId={activeStep.id}
          label={`${supportMode.toUpperCase()} foundation section`}
          supportMode={supportMode}
          fixedPathway={trackIsFixed ? supportMode : undefined}
          header={header}
          contextStrip={
            /*
             * Not in the shared foundations: the learner does not operate the circuit there, and the
             * line of mode, flow, speed, sweep and alarm only repeated the circuit beside the task
             * (tester feedback, 2026-10-23: "redundant banner"). Drills and cases keep it.
             */
            focusedFoundation ||
            presentation?.kind === 'concept' ||
            presentation?.kind === 'comparison-lab' ? undefined : (
              <EcmoContextStrip line={contextLine} badge="Simulated values" />
            )
          }
          simulator={simulator}
          teaching={teaching}
          task={task}
          compactPane={compactPane}
          footer={
            <>
              <EcmoStageSources
                sources={stageSources}
                label="Sources for this section"
                claimsVisible
              />
            </>
          }
          overlay={helpDialog}
        />
      </StageSourcesScope>
    </CardiohelpModuleFrame>
  )
}
