'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
  type ReactNode,
  type RefObject,
} from 'react'
import { ArrowRight, LocateFixed } from 'lucide-react'

import { FlowContent } from '@/features/learning-module/stage/FlowContent'
import { HelpDialog } from '@/features/learning-module/stage/HelpDialog'
import { LessonShell } from '@/features/learning-module/stage/LessonShell'
import {
  NowCard,
  type NowCardAction,
  type NowCardModel,
} from '@/features/learning-module/stage/NowCard'
import { SectionHeader } from '@/features/learning-module/stage/SectionHeader'
import { SectionsDrawer } from '@/features/learning-module/stage/SectionsDrawer'
import shellStyles from '@/features/learning-module/stage/lesson-shell.module.css'
import stageStyles from '@/features/learning-module/stage/lesson-stage.module.css'
import { mechanicalVentilationNavBase } from '@/features/learning-module/moduleRoutes'
import { criticalCareLearningPathway } from '@/features/critical-care/content/learningPathways'
import { recordUnitFinished, useStepPolicy } from '@/features/lms/step-policy'
import { Link, useRouter } from '@/i18n/navigation'

import type { BreathStopId } from '../../content/breathSpine'
import { ventilationCasePresentationTitle } from '../../content/casePresentation'
import {
  markedIntervalLook,
  inspectionFigureState,
  nowCardStatusLine,
  remainingIntervalSeconds,
  ventilationExperimentStatus,
  type ExperimentGoalState,
} from '../../content/experimentStatus'
import { isFoundationUnit } from '../../content/foundations'
import { resolveGuidedConsoleTasks } from '../../content/guidedConsoleTask'
import { ventilationLearningUnits } from '../../content/learningCurriculum'
import { ventilationExperimentForDevice } from '../../content/learningExperiments'
import {
  ventilationPartSetupLine,
  ventilationRoundRelationLine,
  ventilationSectionLabel,
  ventilationSectionTimeLine,
} from '../../content/learnerMap'
import { ventilationReferenceMarker } from '../../content/referenceEvidence'
import {
  VENTILATION_SECTION_CASE_TASK_TITLE,
  ventilationCaseHomeUnitId,
  ventilationSectionCase,
} from '../../content/sectionCases'
import {
  resolvePresentedStepIndex,
  roundManeuver,
  roundQuestionKind,
  ventilationPresentedStepIndexes,
  ventilationStageLesson,
  type VentilationStageStep,
} from '../../content/stageLessons'
import { ventilationStageSources } from '../../content/stageSources'
import { ventilationStepPerformed } from '../../content/stepCompletion'
import { labGoalMet } from '../../engine/learningLab'
import { observationFor } from '../../engine/learningObservation'
import type { VentilatorDeviceId } from '../../engine/types'
import { BreathMap, breathMapCaption } from '../breath-map/BreathMap'
import { VentilationCaseWorkspace } from '../MechanicalVentilationCaseActivityV2'
import { MechanicalVentilationModuleFrame } from '../MechanicalVentilationModuleFrame'
import type { ConsolePendingSetting } from '../MechanicalVentilatorConsole'
import { VentilationReinforcement } from '../VentilationReinforcement'
import { useVentilationSelfPacedProgress } from '../useVentilationSelfPacedProgress'
import { CapturedResult } from './RecordedBreathComparison'
import {
  cancelTaskHeadingReveal,
  consumeTaskHeadingReveal,
  requestTaskHeadingReveal,
  revealTaskHeading,
} from './revealTaskHeading'
import {
  VentilationStepWorkContext,
  ventilationCaseQuestionId,
  ventilationObservationQuestionId,
} from './stepWork'
import { VentilationConsoleSurface } from './VentilationConsoleSurface'
import { VentilationPeepComparison } from './VentilationPeepComparison'
import { VentilationSourceList } from './VentilationSourceList'
import { VENTILATION_SOURCES_ID, VentilationTeachingColumn } from './VentilationTeachingColumn'
import {
  readDevicePreference,
  saveDevicePreference,
  useVentilationLabSession,
} from './useVentilationLabSession'
import styles from './task-flow.module.css'

const stepRound = (step: VentilationStageStep): 0 | 1 =>
  'round' in step.interaction ? step.interaction.round : 0

const GOAL_STATE_WORD: Record<ExperimentGoalState, string> = {
  done: 'Done',
  'in-progress': 'In progress',
  'to-do': 'To do',
  repeat: 'Repeat',
}
const GOAL_STATE_MARK: Record<ExperimentGoalState, string> = {
  done: '✓',
  'in-progress': '…',
  'to-do': '○',
  repeat: '↻',
}
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/**
 * The location question's hint where Part 1's look line, its usual hint, names the keyed place: a
 * way of looking that goes through every stop and points at none of them.
 */
export const VENTILATION_LOCATION_HINT =
  'Take the four stops on the breath map in turn. At each one, compare the airway pressure trace with the patient’s effort, and ask whether they still match.'

const ventilationPathway = criticalCareLearningPathway('mechanical-ventilation')

/** The one element the section prints the step policy's sentence in; at most one is on screen. */
const STEP_POLICY_NOTICE_ID = 'mv-step-policy-notice'

/*
 * The fixed desktop workspace: the same viewport the shared activity frame and the site's scroll
 * lock use (`globals.css`, `mechanical-ventilation-module.module.css`). Inside it the section is two
 * panes that scroll on their own — the task and its reading on the left, the console on the right —
 * and the page itself does not scroll. Below it the section flows in the document.
 */
const WORKSPACE_QUERY = '(min-width: 1024px) and (min-height: 700px)'
function subscribeToWorkspace(onChange: () => void) {
  const media = window.matchMedia?.(WORKSPACE_QUERY)
  media?.addEventListener('change', onChange)
  return () => media?.removeEventListener('change', onChange)
}
function useWorkspaceLayout(): boolean {
  return useSyncExternalStore(
    subscribeToWorkspace,
    () => window.matchMedia?.(WORKSPACE_QUERY).matches ?? false,
    () => false,
  )
}

/*
 * Whether the workspace is two panes or one. The panes are a container query on the task body
 * (`task-flow.module.css`), in rem so they follow the reader's text size; this reads the answer off
 * the layout instead of restating the threshold — the console is beside the text, or below it. A
 * window resize changes the task body, and a text-size change that switches the layout changes the
 * text column's width, so observing the two catches every switch.
 */
function useSideBySidePanes(content: RefObject<HTMLDivElement | null>, workspace: boolean) {
  const [sideBySide, setSideBySide] = useState(true)
  useLayoutEffect(() => {
    const root = content.current
    if (!workspace || !root) return undefined
    const text = root.querySelector<HTMLElement>(
      ':scope > [data-flow-content] > [data-flow-teaching]',
    )
    const visual = root.querySelector<HTMLElement>(
      ':scope > [data-flow-content] > [data-flow-visual]',
    )
    if (!text || !visual) return undefined
    const check = () =>
      setSideBySide(visual.getBoundingClientRect().left >= text.getBoundingClientRect().right - 1)
    check()
    if (typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(check)
    observer.observe(root)
    observer.observe(text)
    return () => observer.disconnect()
  }, [content, workspace])
  return sideBySide
}

/** One section of the Learn pathway, on the shared flowing stage (the ECMO format). */
/**
 * Bring "Section finished" clear of the pinned Continue bar. The card is the answer to leaving or
 * skipping the case, and under a long last task it otherwise sits behind that bar.
 */
function revealSectionFinished(from: HTMLElement): void {
  const done = from
    .closest('[data-flow-content]')
    ?.querySelector<HTMLElement>('[data-section-completion]')
  if (!done) return
  const footer = from.ownerDocument.querySelector<HTMLElement>('[data-now-footer]')
  done.style.scrollMarginBottom = `${(footer?.getBoundingClientRect().height ?? 0) + 12}px`
  done.scrollIntoView?.({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
}

export function VentilationStageHost({
  unitId,
  locale = 'en',
}: {
  readonly unitId: string
  readonly locale?: string
}) {
  const progress = useVentilationSelfPacedProgress()
  /*
   * While a program asks for every step, a section opens at its first task. A reload starts a fresh
   * patient with no answers or captures, so a saved place further on would be a place whose earlier
   * tasks have not been done in this run. Under the default policy the saved place is kept.
   */
  const { allowSkip } = useStepPolicy('mechanical-ventilation')
  if (!progress.ready) return <p role="status">Opening the section…</p>
  return (
    <VentilationStageSession
      key={unitId}
      unitId={unitId}
      locale={locale}
      initialStep={
        allowSkip && progress.progress.location?.id === unitId ? progress.progress.location.step : 0
      }
      visit={progress.visit}
      storageAvailable={progress.storageAvailable}
    />
  )
}

function VentilationStageSession({
  unitId,
  locale,
  initialStep,
  visit,
  storageAvailable,
}: {
  unitId: string
  locale: string
  initialStep: number
  visit: ReturnType<typeof useVentilationSelfPacedProgress>['visit']
  storageAvailable: boolean
}) {
  const router = useRouter()
  /*
   * The lesson's shape — its steps, ids and gates — is the same on every console, so the saved
   * position and the step the lab opens are read from it before the session exists. What is shown
   * is `lesson` below, in the selected console's words.
   */
  const structure = useMemo(() => ventilationStageLesson(unitId), [unitId])
  /*
   * `index` is the step's position in the lesson, which is what the saved reading location holds.
   * The learner is shown the presented steps only (N6). A saved position past the end of a lesson
   * that has since been reorganised reopens the section at its first task, and says so.
   */
  const presented = useMemo(() => ventilationPresentedStepIndexes(structure), [structure])
  // Read once, at mount: the first visit rewrites the stored position to the task now shown.
  const [reorganised] = useState(() => initialStep >= structure.steps.length)
  const [index, setIndex] = useState(() => resolvePresentedStepIndex(structure, initialStep))
  const position = Math.max(0, presented.indexOf(index))
  const previousIndex = position > 0 ? presented[position - 1] : null
  const nextIndex = position < presented.length - 1 ? presented[position + 1] : null
  const [device] = useState<VentilatorDeviceId>(readDevicePreference)
  const workspace = useWorkspaceLayout()
  const contentRef = useRef<HTMLDivElement>(null)
  const sideBySide = useSideBySidePanes(contentRef, workspace)
  const { session, engine, lab } = useVentilationLabSession({
    unitId,
    device,
    round: stepRound(structure.steps[index]),
  })
  // The cycle-off threshold and the rise time in this console's own names (author, 2026-11-12).
  const lesson = useMemo(
    () => ventilationStageLesson(unitId, session.device),
    [unitId, session.device],
  )
  const step = lesson.steps[index]
  const interaction = step.interaction
  const presentation = step.presentation
  const experiment = ventilationExperimentForDevice(unitId, session.device)!
  const round = experiment.rounds[session.round]
  const evidence = session.evidence[session.round]
  const sources = ventilationStageSources(unitId, session.device)
  const nextUnit = ventilationLearningUnits[lesson.index + 1]
  const peepLesson = unitId === 'oxygenation-response'
  const [restartCount, setRestartCount] = useState(0)
  const [walkStop, setWalkStop] = useState<BreathStopId>('trigger')
  const [entry, setEntry] = useState<{ stepId: string; at: number }>({ stepId: step.id, at: 0 })
  const [pending, setPending] = useState<ConsolePendingSetting | null>(null)
  const [help, setHelp] = useState<{ stepId: string; controlId: string; count: number } | null>(
    null,
  )
  const [helpOpen, setHelpOpen] = useState(false)
  const helpButtonRef = useRef<HTMLButtonElement>(null)
  const headingRef = useRef<HTMLDivElement>(null)
  /*
   * The section's last task, where it has one: its paired case, run here on its own patient and
   * clock. It is not one of the lesson's steps — it has no round, no console pane of the section's
   * and nothing to capture — so the host opens it in place of the two panes and the section's own
   * patient is paused meanwhile. Leaving it finishes the section.
   */
  const sectionCase = useMemo(() => ventilationSectionCase(unitId), [unitId])
  const [caseOpen, setCaseOpen] = useState(false)
  const [caseOutcome, setCaseOutcome] = useState<'run' | 'skipped' | null>(null)
  const caseRef = useRef<HTMLDivElement>(null)
  const caseReturn = useRef(false)
  const taskCount = presented.length + (sectionCase ? 1 : 0)
  const caseAhead = sectionCase !== null && caseOutcome === null
  /*
   * Whether a program asks for every step of this module (owner decision 2026-11-29). The default
   * is open and everything below behaves as before. While it is required there is no Skip the
   * case, no explanation shown in place of the learner's own choice, no task opened ahead of an
   * undone one, and Continue waits for the task to be attempted: never for the keyed choice. The
   * capture rule, the clock and every console control are untouched by it.
   */
  const stepPolicy = useStepPolicy('mechanical-ventilation')
  const everyStepRequired = !stepPolicy.allowSkip
  // What the section can say about its tasks when it is finished. None of it is an answer.
  const [workedIds, setWorkedIds] = useState<readonly string[]>([])
  const [answeredIds, setAnsweredIds] = useState<readonly string[]>([])
  const [observationOffered, setObservationOffered] = useState<readonly string[]>([])
  const [caseFinished, setCaseFinished] = useState(false)
  const finishRecorded = useRef<string | null>(null)
  const stepWork = useMemo(
    () => ({
      answerFirst: everyStepRequired,
      noteAnswered: (questionId: string) =>
        setAnsweredIds((current) =>
          current.includes(questionId) ? current : [...current, questionId],
        ),
    }),
    [everyStepRequired],
  )
  /*
   * Set only by the explicit navigation handlers below — Continue, Back, the task list and
   * Restart — and consumed by the next committed step. A tick, Run/Pause, a capture, a control
   * change or a disclosure never sets it, so none of them moves focus or the page (N4). "Show me
   * where" is the one other explicit focus mover, and it moves focus to the control it names.
   */
  const revealRequested = useRef(false)
  useEffect(() => {
    visit({ section: 'learn', id: unitId, step: index })
  }, [index, unitId, visit])
  useLayoutEffect(() => {
    if (!revealRequested.current) return
    revealRequested.current = false
    if (!headingRef.current) return
    revealTaskHeading(headingRef.current)
    // In the desktop workspace the console pane scrolls on its own; a new task starts at its top.
    const visualPane = headingRef.current
      .closest('[data-flow-content]')
      ?.querySelector<HTMLElement>(':scope > [data-flow-visual]')
    if (visualPane) visualPane.scrollTop = 0
  }, [index, restartCount])
  useLayoutEffect(() => {
    if (consumeTaskHeadingReveal(unitId) && headingRef.current)
      revealTaskHeading(headingRef.current, 'if-needed')
  }, [unitId])
  // Opening the case brings its card into view and focus; leaving it, the section's last card.
  useLayoutEffect(() => {
    if (caseOpen) {
      if (caseRef.current) revealTaskHeading(caseRef.current)
      return
    }
    if (!caseReturn.current) return
    caseReturn.current = false
    if (!headingRef.current) return
    revealTaskHeading(headingRef.current)
    revealSectionFinished(headingRef.current)
  }, [caseOpen])
  // Skipping the case answers on the same card, which a long last task leaves below the fold.
  useLayoutEffect(() => {
    if (caseOutcome === 'skipped' && headingRef.current) revealSectionFinished(headingRef.current)
  }, [caseOutcome])

  /*
   * Explicit same-tab navigation to another section. The request names its destination, and the
   * navigation runs as a transition so this component can tell when it settles: arriving unmounts
   * this section, so if the transition ends and this section is still here, the navigation did not
   * happen and its request is withdrawn rather than left for a later arrival.
   */
  const [sectionPending, startSectionNavigation] = useTransition()
  const requestedSection = useRef<string | null>(null)
  const navigateToSection = useCallback(
    (sectionId: string) => {
      requestedSection.current = sectionId
      requestTaskHeadingReveal(sectionId)
      startSectionNavigation(() => {
        router.push({ pathname: '/mechanical-ventilation/learn', query: { activity: sectionId } })
      })
    },
    [router],
  )
  useEffect(() => {
    if (sectionPending || requestedSection.current === null) return
    cancelTaskHeadingReveal(requestedSection.current)
    requestedSection.current = null
  }, [sectionPending])

  function goToStep(next: number) {
    noteCurrentStep()
    const target = Math.max(0, Math.min(next, lesson.steps.length - 1))
    const targetStep = lesson.steps[target]
    const targetRound = stepRound(targetStep)
    lab({ type: 'OPEN_ROUND', round: targetRound })
    if (targetStep.interaction.kind === 'simulator-task') lab({ type: 'START_EXPERIMENT' })
    if (targetStep.interaction.kind === 'advance-breath')
      engine({ type: 'SET_PAUSED', paused: true })
    // A question about a marked interval is asked on that breath, held still on the console.
    if (
      targetStep.interaction.kind === 'prediction' &&
      ventilationReferenceMarker(unitId, targetRound)
    )
      engine({ type: 'SET_PAUSED', paused: true })
    setEntry({
      stepId: targetStep.id,
      at: targetRound === session.round ? session.simulation.simulationTime : 0,
    })
    setIndex(target)
    setHelp(null)
  }
  /** Explicit step navigation: change the step, then bring its card into view and focus it. */
  function navigateToStep(next: number) {
    const target = Math.max(0, Math.min(next, lesson.steps.length - 1))
    if (target === index) return
    // Required only: back is always open; forward stops at the first task whose work is not done.
    const order = presented.indexOf(target)
    if (everyStepRequired && order > position && order > firstUndonePosition) return
    revealRequested.current = true
    goToStep(target)
  }
  /** The course's first section, at its first task. In the first section it restarts it. */
  function restartCourse() {
    const first = ventilationLearningUnits[0]
    if (!first || first.id === unitId) restart()
    else navigateToSection(first.id)
  }
  function openCase() {
    if (!sectionCase || caseOpen) return
    // Required only: the case is the last task, and opens once the tasks before it are done.
    if (everyStepRequired && firstUndonePosition < presented.length) return
    noteCurrentStep()
    engine({ type: 'SET_PAUSED', paused: true })
    setHelp(null)
    setCaseOpen(true)
  }
  /** Leaving the case finishes the section: the learner lands on its last card, now finished. */
  function leaveCase() {
    const last = presented[presented.length - 1]
    caseReturn.current = true
    setCaseOpen(false)
    setCaseOutcome('run')
    if (index !== last) goToStep(last)
  }
  /** "Finish the case": the case run to its end. */
  function finishCase() {
    setCaseFinished(true)
    leaveCase()
  }
  /** Required only: leaving the case before its end leaves it still to do. */
  function leaveCaseEarly() {
    const last = presented[presented.length - 1]
    caseReturn.current = true
    setCaseOpen(false)
    if (index !== last) goToStep(last)
  }
  /** A fresh run: what was done on the patient that has just been replaced no longer counts. */
  function clearStepWork() {
    setWorkedIds([])
    setAnsweredIds([])
    setObservationOffered([])
    setCaseFinished(false)
  }
  function restart() {
    clearStepWork()
    setCaseOpen(false)
    setCaseOutcome(null)
    revealRequested.current = true
    setRestartCount((count) => count + 1)
    lab({ type: 'RESTART' })
    engine({ type: 'SET_PAUSED', paused: true })
    setIndex(presented[0])
    setEntry({ stepId: lesson.steps[presented[0]].id, at: 0 })
    setHelp(null)
  }

  /* --------------------------------------------------------------------------------------------
   * The step's state, from the lab
   * ------------------------------------------------------------------------------------------ */

  const simulatorTask = interaction.kind === 'simulator-task' || interaction.kind === 'observe'
  const status = ventilationExperimentStatus(session)
  const captured = Boolean(evidence.response)
  const goalsMet =
    session.phase === 'experiment' && round.goals.every((goal) => labGoalMet(goal, session))
  const performed = ventilationStepPerformed(step, session, {
    enteredAtSeconds: entry.stepId === step.id ? entry.at : 0,
  })
  const guidedTasks = useMemo(
    () =>
      simulatorTask && !captured
        ? resolveGuidedConsoleTasks(round.goals, session, pending)
        : interaction.kind === 'advance-breath' && !performed
          ? null
          : [],
    [simulatorTask, captured, round.goals, session, pending, interaction.kind, performed],
  )
  const nextGuided = guidedTasks?.find((task) => !task.satisfied) ?? null
  const readingTask = roundManeuver(round) === 'pause'
  const whereControlId =
    interaction.kind === 'advance-breath' && !performed
      ? 'mv-clock-one-breath'
      : (nextGuided?.controlId ?? null)
  const guidedControlId = help?.stepId === step.id ? whereControlId : null
  const helpCount = help?.stepId === step.id ? help.count : 0
  useEffect(() => {
    if (helpCount === 0 || !help) return
    const timer = window.setTimeout(() => {
      const control = document.getElementById(help.controlId)
      if (!control) return
      const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
      control.focus({ preventScroll: true })
      control.scrollIntoView?.({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
    }, 0)
    return () => window.clearTimeout(timer)
    // Only an explicit request moves focus; the control it names is read at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helpCount])
  function showWhere() {
    if (!whereControlId) return
    setHelp((current) => ({
      stepId: step.id,
      controlId: whereControlId,
      count: current?.stepId === step.id ? current.count + 1 : 1,
    }))
  }

  /*
   * Section 1 opens with the console running beside why a ventilator exists: the first thing a
   * learner sees is breaths being delivered. Run and Pause are transient, so this records nothing.
   */
  const orientationRuns = unitId === 'breathing-with-support' && step.ordinal === 1
  useEffect(() => {
    if (orientationRuns) engine({ type: 'SET_PAUSED', paused: false })
  }, [orientationRuns, restartCount, engine])

  /*
   * A simulator task is always worked on its part's experiment: arriving on one — by Continue, the
   * task list, a resumed reading location or after a reset before any prediction — opens it from
   * its baseline. Nothing else starts an experiment.
   */
  useEffect(() => {
    if (simulatorTask && session.phase === 'explore') lab({ type: 'START_EXPERIMENT' })
  }, [simulatorTask, session.phase, lab])

  /*
   * A live run that reaches the capture gate captures, by default. It never captures a comparison
   * that no longer isolates one change: that one waits for the learner's own click, or a reset.
   * It is an effect of the session changing, so it fires only as model time actually advances.
   */
  const confounds = session.confounds ?? []
  const autoCaptureHeld = simulatorTask && status.canCapture && !captured && confounds.length > 0
  useEffect(() => {
    if (simulatorTask && status.canCapture && !captured && confounds.length === 0)
      lab({ type: 'COMPARE' })
  }, [simulatorTask, status.canCapture, captured, confounds.length, lab])

  /* --------------------------------------------------------------------------------------------
   * What the card says
   * ------------------------------------------------------------------------------------------ */

  /*
   * Which of the section's questions are behind the learner: answered, or moved on from. The first
   * is the location question where the section opens on one, else Part 1's prediction.
   */
  const firstQuestionIndex = lesson.steps.findIndex(
    (candidate) =>
      candidate.interaction.kind === 'locate' ||
      (candidate.interaction.kind === 'prediction' && candidate.interaction.round === 0),
  )
  const firstQuestionIsLocation = lesson.steps[firstQuestionIndex]?.interaction.kind === 'locate'
  const answered = {
    first:
      (firstQuestionIsLocation
        ? session.evidence[0].location !== undefined
        : session.evidence[0].prediction !== undefined) || index > firstQuestionIndex,
    second:
      session.evidence[1].prediction !== undefined ||
      (lesson.transferPredictionStepIndex >= 0 && index > lesson.transferPredictionStepIndex),
  }
  /*
   * A location question not yet answered (author's ruling, 2026-11-15, Section 12): the breath map
   * lights the whole breath rather than the stops this section works at, which included the keyed
   * one, and Part 1's look line and hint, which the card borrows, wait when they name the keyed
   * place (`locationDenyPatterns`).
   */
  const locationPending = interaction.kind === 'locate' && !answered.first
  const namesLocation = (text: string) =>
    locationPending &&
    (lesson.spec.locationDenyPatterns ?? []).some((pattern) => pattern.test(text))
  const litStops = locationPending ? [] : step.stops

  const marker = ventilationReferenceMarker(unitId, session.round)
  const inspectionFigure = simulatorTask ? inspectionFigureState(session) : null
  const authoredLook =
    marker && inspectionFigure
      ? markedIntervalLook(marker.markerId, inspectionFigure)
      : (step.guide?.look ?? round.look)
  const lookLine = namesLocation(authoredLook) ? null : authoredLook
  const questionHint =
    interaction.kind === 'locate'
      ? namesLocation(round.look)
        ? VENTILATION_LOCATION_HINT
        : round.look
      : round.hint
  const question =
    interaction.kind === 'prediction' || interaction.kind === 'locate' ? interaction.item : null
  const questionKind = roundQuestionKind(round)
  const questionPurpose =
    interaction.kind === 'locate'
      ? 'Locate the timing relationship on the breath.'
      : marker
        ? `Read interval ${marker.markerId} on the frozen breath on the console, then check your reading against its samples.`
        : roundManeuver(round) === 'pause'
          ? 'Read the frozen traces at one instant, then compare your reading with the captured samples.'
          : questionKind === 'identify'
            ? 'Identify the reading or control that answers this, then check it on a real run.'
            : questionKind === 'reflect'
              ? 'Think through what would guide the next step. There is no reading to predict here; the experiment afterwards shows what the action changes.'
              : questionKind === 'interpret'
                ? roundManeuver(round) === 'hold'
                  ? 'Interpret the measurement this maneuver produces, then compare it with the measurement status.'
                  : 'Interpret what these readings would mean together, then compare with a real run.'
                : 'Predict the response to one change, then compare it with a real run.'
  const relationLine = ventilationRoundRelationLine(round)
  const firstOfPart =
    !peepLesson &&
    presented.find((candidate) => stepRound(lesson.steps[candidate]) === stepRound(step)) === index
  const startsOtherPart =
    nextIndex !== null && stepRound(lesson.steps[nextIndex]) !== stepRound(step)
  const observation = captured ? observationFor(session) : null
  const lastStep = nextIndex === null

  const body = simulatorTask
    ? round.task
    : question
      ? peepLesson
        ? step.instruction
        : round.introduction
      : step.instruction

  /* --------------------------------------------------------------------------------------------
   * Step work: what has been attempted in this run, for the step policy and the outcome
   * ------------------------------------------------------------------------------------------ */

  /** An Explain task of a foundation section asks one question about the captured response. */
  const observationShown =
    (interaction.kind === 'explain' || interaction.kind === 'interpret') &&
    Boolean(evidence.baseline && evidence.response && observation) &&
    isFoundationUnit(unitId)
  /** Kept when the learner leaves a task, so a later part's fresh patient does not undo it. */
  function noteCurrentStep() {
    if (performed)
      setWorkedIds((current) => (current.includes(step.id) ? current : [...current, step.id]))
    if (observationShown)
      setObservationOffered((current) =>
        current.includes(step.id) ? current : [...current, step.id],
      )
  }
  /**
   * Whether a task's own work has been done in this run, by the module's own rule
   * (`ventilationStepPerformed`): a reading opened, a choice compared, a breath watched, a result
   * captured. An Explain task that asks about the captured response also wants that choice
   * compared. Attempted, never correct: which choice is not consulted.
   */
  const stepWorkDone = (row: VentilationStageStep) => {
    const current = row.id === step.id
    const worked = workedIds.includes(row.id) || (current && performed)
    const asked = observationOffered.includes(row.id) || (current && observationShown)
    return worked && (!asked || answeredIds.includes(ventilationObservationQuestionId(row.id)))
  }
  const firstUndone = presented.findIndex((stepIndex) => !stepWorkDone(lesson.steps[stepIndex]))
  const firstUndonePosition = firstUndone === -1 ? presented.length : firstUndone
  /** The case, run to its end with its one question compared. */
  const caseDone =
    sectionCase !== null &&
    caseFinished &&
    answeredIds.includes(ventilationCaseQuestionId(sectionCase.caseId))
  const undoneSteps =
    presented.filter((stepIndex) => !stepWorkDone(lesson.steps[stepIndex])).length +
    (sectionCase !== null && !caseDone ? 1 : 0)
  /** Required only: the way on waits while this task, or one before it, is still to do. */
  const heldForWork = everyStepRequired && firstUndonePosition <= position
  /** Required only: the policy's sentence stands where Skip the case was offered. */
  const skipNotice =
    everyStepRequired && lastStep && caseAhead && !heldForWork && !simulatorTask
      ? stepPolicy.notice
      : null
  /** The section's end: its last task reached, and its case run or passed over. */
  const sectionFinished = lastStep && !caseAhead && !heldForWork
  /*
   * Reaching the end of the section, under either policy: its id and how many of its tasks were
   * left undone in this run. Nothing about answers. Recorded again if the learner goes back and
   * does a task they had left, so the count is the one on screen.
   */
  useEffect(() => {
    if (!sectionFinished) {
      finishRecorded.current = null
      return
    }
    const key = String(undoneSteps)
    if (finishRecorded.current === key) return
    finishRecorded.current = key
    recordUnitFinished('mechanical-ventilation', unitId, { undoneSteps })
  }, [sectionFinished, undoneSteps, unitId])

  const continueAhead: NowCardAction | undefined =
    nextIndex !== null
      ? { label: 'Continue', onActivate: () => navigateToStep(nextIndex) }
      : caseAhead
        ? { label: 'Continue to the case', onActivate: openCase }
        : nextUnit
          ? {
              label: `Continue to ${ventilationSectionLabel(nextUnit.id)}`,
              icon: <ArrowRight aria-hidden="true" />,
              onActivate: () => navigateToSection(nextUnit.id),
            }
          : {
              label: 'Continue to Applications',
              icon: <ArrowRight aria-hidden="true" />,
              onActivate: () => router.push('/mechanical-ventilation/assess'),
            }
  // Required only: the policy's own sentence is the reason the way on is waiting.
  const continueToNext: NowCardAction | undefined =
    heldForWork && continueAhead
      ? {
          ...continueAhead,
          onActivate: undefined,
          disabled: true,
          disabledReason: stepPolicy.notice ?? undefined,
        }
      : continueAhead
  const showMeWhere: NowCardAction | undefined = whereControlId
    ? {
        label: 'Show me where',
        icon: <LocateFixed aria-hidden="true" />,
        onActivate: showWhere,
      }
    : undefined

  const remaining = remainingIntervalSeconds(status)
  const runAndCapture: NowCardAction = {
    label: remaining > 0 ? `Run ${Math.ceil(remaining)} s and capture` : 'Capture result',
    onActivate: () => lab(remaining > 0 ? { type: 'RUN_AND_CAPTURE' } : { type: 'COMPARE' }),
  }

  /*
   * One line of state, said once. While a goal is still to be done the guided instruction above it
   * is the next move, so the status line is left out; it speaks for the clock, the interval and the
   * capture once everything requested is in place.
   */
  const statusLine = simulatorTask
    ? nextGuided
      ? undefined
      : nowCardStatusLine(
          status,
          pending
            ? { label: pending.label, displayValue: pending.displayValue, unit: pending.unit }
            : null,
        )
    : interaction.kind === 'advance-breath' && performed
      ? 'A new breath has gone by on the console.'
      : undefined

  const nowModel: NowCardModel = {
    kicker: `Task ${position + 1} of ${taskCount}${peepLesson ? '' : ` · Part ${session.round + 1} of 2`}`,
    heading: step.title,
    body,
    pinActions: true,
    back:
      previousIndex !== null
        ? { label: 'Back', onActivate: () => navigateToStep(previousIndex) }
        : undefined,
    why: step.rationale,
    status: skipNotice ?? statusLine,
    ...(simulatorTask
      ? captured
        ? { primary: continueToNext }
        : goalsMet || autoCaptureHeld
          ? { primary: runAndCapture, secondary: showMeWhere }
          : { secondary: showMeWhere }
      : interaction.kind === 'advance-breath'
        ? performed
          ? { primary: continueToNext }
          : { secondary: showMeWhere }
        : {
            primary: continueToNext,
            // Nothing gates: the case can be passed over, and stays in the task list and Practice.
            secondary:
              lastStep && caseAhead && !everyStepRequired
                ? { label: 'Skip the case', onActivate: () => setCaseOutcome('skipped') }
                : undefined,
          }),
  }

  // A single goal is the card's own heading; the checklist earns its place from two goals up.
  const goalList =
    simulatorTask && status.goals.length > 1 ? (
      <ol className={styles.goalList} aria-label="What this task needs" data-step-goals>
        {status.goals.map((goal, goalIndex) => (
          <li key={goalIndex} data-goal-state={goal.state}>
            <span aria-hidden="true" className={styles.goalMark}>
              {GOAL_STATE_MARK[goal.state]}
            </span>
            <span>
              <span className={styles.srOnly}>{GOAL_STATE_WORD[goal.state]}: </span>
              {capitalize(goal.label)}
              {goal.note ? <small> — {goal.note}</small> : null}
            </span>
          </li>
        ))}
      </ol>
    ) : null

  const partNotes = (
    <>
      {firstOfPart ? (
        <p className={styles.note} data-part-setup>
          {ventilationPartSetupLine(unitId, session.round)}
        </p>
      ) : null}
      {firstOfPart && relationLine ? (
        <p className={styles.note} data-part-relation={round.relation?.kind}>
          {relationLine}
        </p>
      ) : null}
    </>
  )

  const explanation =
    interaction.kind === 'explain' || interaction.kind === 'interpret' ? (
      <section className={styles.cardSection} data-experiment-explanation>
        <h3>{round.title}</h3>
        <p>{round.explanation}</p>
        {evidence.baseline && evidence.response ? (
          <>
            <CapturedResult round={round} evidence={evidence} effort={presentation.effort} />
            {observation && isFoundationUnit(unitId) ? (
              <VentilationReinforcement
                key={step.id + '-observation'}
                id={step.id + '-observation'}
                purpose="Read the captured response on its own, separately from the prediction."
                prompt={observation.prompt}
                choices={observation.choices}
                explanation={observation.feedback}
                hint="Read the baseline and the response, including whether the measurement is valid."
              />
            ) : null}
          </>
        ) : (
          <p data-no-observation>
            This part has not been run yet. The explanation says what to expect.
          </p>
        )}
      </section>
    ) : null

  const pairing = lesson.spec.practicePairing
  const pairedHomeUnitId = pairing ? ventilationCaseHomeUnitId(pairing.caseId) : null
  const completion =
    lastStep && !caseAhead && !heldForWork ? (
      <section
        className={stageStyles.completion}
        role="status"
        aria-live="polite"
        data-stage-completion
        data-section-completion
      >
        <h3>Section finished</h3>
        {sectionCase ? (
          <>
            <p data-section-case-outcome={caseOutcome ?? undefined}>
              {caseOutcome === 'run'
                ? `You opened this section’s case: ${sectionCase.title}.`
                : `You skipped this section’s case: ${sectionCase.title}. It stays the last task in this section’s list, and in Practice.`}
            </p>
            <div className={styles.tools}>
              <button type="button" data-reopen-case onClick={openCase}>
                {caseOutcome === 'run' ? 'Run the case again' : 'Open the case'}
              </button>
            </div>
          </>
        ) : pairing ? (
          <p data-practice-pairing={pairing.kind}>
            {pairing.kind === 'mechanism-match'
              ? 'A case on this mechanism: '
              : 'A case in this part of the pathway: '}
            <Link
              href={{
                pathname: '/mechanical-ventilation/practice',
                query: { case: pairing.caseId },
              }}
            >
              {ventilationCasePresentationTitle(pairing.caseId)}
            </Link>
            .
            {pairing.kind === 'mechanism-match' && pairedHomeUnitId && pairedHomeUnitId !== unitId
              ? ` It is also the last task of ${ventilationSectionLabel(pairedHomeUnitId)}.`
              : ''}
          </p>
        ) : null}
      </section>
    ) : null

  const cardChildren: ReactNode = (
    <div
      className={styles.cardBody}
      data-experiment-stage={simulatorTask ? status.stage : undefined}
      data-running={simulatorTask ? status.running : undefined}
    >
      {partNotes}
      {question ? (
        <>
          {lookLine ? (
            <p className={styles.note} data-step-look>
              {lookLine}
            </p>
          ) : null}
          <VentilationReinforcement
            key={step.id}
            id={question.id}
            purpose={questionPurpose}
            prompt={question.stem}
            choices={question.choices}
            explanation={question.explanation}
            hint={questionHint}
            bestChoiceId={question.correctChoiceIds[0]}
            caseFit={false}
            onChoose={(choice) => {
              if (interaction.kind === 'prediction')
                lab({ type: 'COMMIT', choice: ['a', 'b', 'c'].indexOf(choice) })
              else lab({ type: 'LOCATE', choiceId: choice })
            }}
          />
        </>
      ) : null}
      {interaction.kind === 'sort' ? (
        <section className={styles.cardSection}>
          <h3>Selected settings and reported measurements</h3>
          <p>Compare what you set with what the patient and the ventilator report.</p>
          <table>
            <thead>
              <tr>
                <th>Screen value</th>
                <th>Origin</th>
                <th>Explanation</th>
              </tr>
            </thead>
            <tbody>
              {interaction.sort.rows.map((row) => (
                <tr key={row.id}>
                  <td>{row.label}</td>
                  <td>{row.origin}</td>
                  <td>{row.rationale}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
      {goalList}
      {/*
        The next move on the console, when it adds to the task: which screen, which tile, which
        confirm key. A pause-or-inspect task already says its whole move in the task itself; there
        the line appears only above the console.
      */}
      {simulatorTask && !captured && nextGuided && !readingTask ? (
        <p className={styles.guidedInstruction} data-guided-instruction>
          {nextGuided.instruction}
        </p>
      ) : null}
      {simulatorTask && status.backgroundPaused && !captured && status.stage !== 'ready' ? (
        <p className={styles.boundary} data-background-pause>
          The clock stopped because this page went to the background. That was not your pause, so
          nothing was recorded for it. Press Run on the clock bar to carry on.
        </p>
      ) : null}
      {autoCaptureHeld ? (
        <p className={styles.boundary} data-auto-capture-held>
          Automatic capture is held: this comparison no longer isolates one change. Capture it
          yourself if you still want it, or reset the patient for a clean repeat.
        </p>
      ) : null}
      {simulatorTask && captured && evidence.baseline && evidence.response ? (
        <section className={styles.cardSection} data-captured-result-near-task>
          <CapturedResult round={round} evidence={evidence} effort={presentation.effort} />
        </section>
      ) : null}
      {explanation}
      {startsOtherPart ? (
        <p className={styles.note} data-part-change-notice>
          Continue opens Part {stepRound(lesson.steps[nextIndex!]) + 1} on a fresh, paused patient.
          This part’s run and captured breaths are not kept.
        </p>
      ) : null}
      {completion}
      {simulatorTask ? (
        <p className={styles.srOnly} role="status" aria-live="polite" data-experiment-announcement>
          {status.announcement}
        </p>
      ) : null}
    </div>
  )

  /* --------------------------------------------------------------------------------------------
   * The page
   * ------------------------------------------------------------------------------------------ */

  const breathWalk = presentation.layout === 'breath-walk'
  const peepVisual = peepLesson && !simulatorTask
  /*
   * The breath map leads the text column: the full map on a breath-walk step, the one-line strip
   * on any other console step. The strip used to sit between the clock bar and the console, where
   * it cost the console pane the row its tab bar needed; it orients the reading, so it goes with it.
   */
  const breathMap = breathWalk ? (
    <BreathMap
      emphasis={interaction.kind === 'walk' ? [walkStop] : litStops}
      caption={interaction.kind === 'walk' ? breathMapCaption([walkStop]) : undefined}
      walk={interaction.kind === 'walk' ? { selected: walkStop, onSelect: setWalkStop } : undefined}
    />
  ) : peepVisual ? null : (
    <BreathMap variant="strip" emphasis={litStops} />
  )

  const teaching = (
    <VentilationTeachingColumn
      lesson={lesson}
      step={step}
      state={session.simulation}
      stops={interaction.kind === 'walk' ? [walkStop] : litStops}
      roundIndex={session.round}
      showCapturedReference={!marker}
      landmarkChooser={interaction.kind === 'walk'}
      guideLook={simulatorTask ? (lookLine ?? undefined) : undefined}
      breathMap={breathMap}
      answered={answered}
    />
  )

  const visual = peepVisual ? (
    <VentilationPeepComparison
      key={restartCount}
      explanationOpen={interaction.kind === 'explain'}
    />
  ) : (
    <VentilationConsoleSurface
      session={session}
      step={step}
      round={round}
      engine={engine}
      lab={lab}
      guidedControlId={guidedControlId}
      onPendingChange={setPending}
      density={workspace ? 'laptop' : undefined}
      cue={
        simulatorTask && !captured && nextGuided
          ? nextGuided.instruction
          : interaction.kind === 'advance-breath' && !performed
            ? 'Press One breath on the clock bar.'
            : null
      }
      onSelectDevice={(selected) => {
        clearStepWork()
        saveDevicePreference(selected)
        lab({ type: 'DEVICE', device: selected })
        engine({ type: 'SET_PAUSED', paused: true })
        setIndex(presented[0])
        setEntry({ stepId: lesson.steps[presented[0]].id, at: 0 })
      }}
      onResetPatient={() => {
        lab({ type: 'RESET' })
        lab({ type: 'START_EXPERIMENT' })
        engine({ type: 'SET_PAUSED', paused: true })
      }}
    />
  )

  const header = (
    <SectionHeader
      breadcrumb={{ href: mechanicalVentilationNavBase, label: 'Mechanical Ventilation' }}
      /* The topic word leads the question, so the section can be recognised by name. */
      kicker={`Section ${lesson.index + 1} of ${lesson.total} · ${lesson.unit.shortTitle} · ${lesson.minutes} min`}
      title={lesson.title}
      sectionsControl={
        <SectionsDrawer
          pathway={ventilationPathway}
          activeSectionId={unitId}
          position={`${lesson.index + 1} of ${lesson.total}`}
          label="Mechanical ventilation pathway"
          onSelect={(sectionId) => {
            if (sectionId !== unitId) navigateToSection(sectionId)
          }}
        />
      }
      helpRef={helpButtonRef}
      onHelp={() => setHelpOpen(true)}
      onRestart={restart}
      restartLabel="Restart section"
      onRestartCourse={restartCourse}
      saveAndExitHref="/mechanical-ventilation/learn"
      resumedNote={
        reorganised
          ? 'This section was reorganised; it reopens at its first task.'
          : !storageAvailable
            ? 'This browser cannot save your place. Every section still works.'
            : undefined
      }
    />
  )

  const helpDialog = caseOpen ? (
    <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusTo={helpButtonRef}>
      <p className={shellStyles.kicker}>
        Task {taskCount} of {taskCount}
      </p>
      <p>
        <strong>{VENTILATION_SECTION_CASE_TASK_TITLE}</strong>
      </p>
      {everyStepRequired ? (
        <>
          <p>
            This is the section’s last task: a patient case on its own patient and clock. Inspect,
            act and reassess.
          </p>
          <p>{stepPolicy.notice}</p>
        </>
      ) : (
        <p>
          This is the section’s last task: a patient case on its own patient and clock. Inspect, act
          and reassess, and open Show explanation whenever you like. Leave the case returns you to
          the section, finished.
        </p>
      )}
    </HelpDialog>
  ) : (
    <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} returnFocusTo={helpButtonRef}>
      <p className={shellStyles.kicker}>{nowModel.kicker}</p>
      <p>
        <strong>{step.title}</strong>
      </p>
      <p>{body}</p>
      {nextGuided ? <p data-help-guided>{nextGuided.instruction}</p> : null}
      {statusLine ? <p>{statusLine}</p> : null}
      {step.rationale ? <p>{step.rationale}</p> : null}
      <p>
        Look at: {step.lookIn.landmark}
        {step.lookIn.alsoLandmark ? `, and ${step.lookIn.alsoLandmark}` : ''}.
      </p>
      {everyStepRequired ? (
        <p>{stepPolicy.notice}</p>
      ) : (
        <p>
          Every task in this section is open: choose any of them from Tasks in this section, and
          move on without answering whenever you like.
        </p>
      )}
      {whereControlId ? (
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

  const sourcesBlock = (
    <section
      className={styles.block}
      id={VENTILATION_SOURCES_ID}
      aria-labelledby={`${VENTILATION_SOURCES_ID}-heading`}
    >
      <h2 id={`${VENTILATION_SOURCES_ID}-heading`}>Sources</h2>
      <VentilationSourceList records={sources.records} claimsVisible />
    </section>
  )

  /*
   * The text column: the task, its reading, the section's purpose and task list, and — in the
   * desktop workspace's two panes, where the page does not scroll — the sources. It is always on
   * the left of the visual, and on top of it when the two stack. Wherever the console comes after
   * the text — the workspace as one pane (a 1024–1240 px window, or enlarged text), or the page
   * below the workspace — the sources come after the console: the open list runs 1,600–3,400 px,
   * and the learner would otherwise scroll through all of it before reaching the work.
   */
  /*
   * Required only: tasks ahead of the first undone one are held, and so is the case until the
   * tasks before it are done. The policy's sentence is on screen once: on the task card while it is
   * the reason the way on is waiting or stands where Skip the case was, otherwise under this list.
   */
  const taskHeld = (order: number) =>
    everyStepRequired && order > position && order > firstUndonePosition
  const caseHeld = everyStepRequired && firstUndonePosition < presented.length
  const noticeOnCard =
    everyStepRequired &&
    (nowModel.status === stepPolicy.notice ||
      (nowModel.primary?.disabled === true &&
        nowModel.primary.disabledReason === stepPolicy.notice))
  const listNoticeShown =
    everyStepRequired &&
    !noticeOnCard &&
    (caseHeld || presented.some((_, order) => taskHeld(order)))

  const textColumn = (
    <>
      <div
        ref={headingRef}
        tabIndex={-1}
        data-now-focus
        data-step-heading
        data-current-step={step.id}
        className={styles.nowFocus}
      >
        <NowCard model={nowModel}>{cardChildren}</NowCard>
      </div>
      {teaching}
      {position === 0 ? (
        <details className={stageStyles.objectives} data-stage-objectives>
          <summary>What this section is for</summary>
          <p>{lesson.spec.objective}</p>
          <p>
            <strong>One new idea:</strong> {lesson.spec.newConcept}
          </p>
          <p className={styles.note} data-section-time>
            {ventilationSectionTimeLine(unitId)}
          </p>
        </details>
      ) : null}
      <details className={styles.taskMap} data-task-map>
        <summary>Tasks in this section</summary>
        <ol data-step-list>
          {presented.map((stepIndex, order) => {
            const row = lesson.steps[stepIndex]
            const rowState =
              stepIndex === index
                ? 'current'
                : ventilationStepPerformed(row, session, { enteredAtSeconds: 0 }) &&
                    order < position
                  ? 'done'
                  : 'open'
            const held = taskHeld(order)
            return (
              <li key={row.id} data-step-state={rowState} data-step-id={row.id}>
                <button
                  type="button"
                  aria-current={stepIndex === index ? 'step' : undefined}
                  disabled={stepIndex === index || held}
                  aria-describedby={held && listNoticeShown ? STEP_POLICY_NOTICE_ID : undefined}
                  onClick={() => navigateToStep(stepIndex)}
                >
                  {order + 1}. {row.title}
                  {rowState === 'done' ? ' · done' : ''}
                </button>
              </li>
            )
          })}
          {sectionCase ? (
            <li
              data-step-state={caseOutcome === 'run' ? 'done' : 'open'}
              data-case-row={sectionCase.caseId}
            >
              <button
                type="button"
                disabled={caseHeld || undefined}
                aria-describedby={caseHeld && listNoticeShown ? STEP_POLICY_NOTICE_ID : undefined}
                onClick={openCase}
              >
                {taskCount}. {VENTILATION_SECTION_CASE_TASK_TITLE}
                {caseOutcome === 'run' ? ' · done' : ''}
              </button>
            </li>
          ) : null}
        </ol>
        {listNoticeShown ? (
          <p id={STEP_POLICY_NOTICE_ID} className={styles.note} data-step-policy-notice>
            {stepPolicy.notice}
          </p>
        ) : null}
      </details>
      {workspace && sideBySide ? sourcesBlock : null}
    </>
  )

  return (
    <MechanicalVentilationModuleFrame
      locale={locale}
      activeHref="/mechanical-ventilation/learn"
      activityMode
      taskFlow
    >
      <div
        className={styles.flow}
        data-stage-frame
        data-layout={caseOpen ? 'case' : presentation.layout}
        data-workspace={workspace || undefined}
      >
        <VentilationStepWorkContext.Provider value={stepWork}>
          <LessonShell
            section="learn"
            stage={step.id}
            module="mechanical-ventilation"
            label="Self-paced mechanical ventilation section"
            header={header}
            footer={workspace ? undefined : sourcesBlock}
          >
            <div ref={contentRef} className={styles.content}>
              {caseOpen && sectionCase ? (
                <div
                  ref={caseRef}
                  tabIndex={-1}
                  className={styles.sectionCase}
                  data-flow-content
                  data-single-column="case"
                  data-task-kicker={`Task ${taskCount} of ${taskCount}`}
                >
                  <p className={shellStyles.kicker} data-case-kicker>
                    Task {taskCount} of {taskCount} · {VENTILATION_SECTION_CASE_TASK_TITLE}
                  </p>
                  <VentilationCaseWorkspace
                    caseId={sectionCase.caseId}
                    deviceId={session.device}
                    section="practice"
                    embedded={{
                      sectionLabel: ventilationSectionLabel(unitId),
                      sectionNumber: sectionCase.sectionNumber,
                      returnLocation: { section: 'learn', id: unitId, step: index },
                      onLeave:
                        everyStepRequired && caseOutcome === null ? leaveCaseEarly : leaveCase,
                      onFinish: finishCase,
                      finishHeldReason: everyStepRequired ? stepPolicy.notice : null,
                    }}
                  />
                </div>
              ) : (
                <FlowContent kind={presentation.layout} teaching={textColumn} visual={visual}>
                  {workspace && !sideBySide ? sourcesBlock : null}
                </FlowContent>
              )}
            </div>
          </LessonShell>
        </VentilationStepWorkContext.Provider>
        {helpDialog}
      </div>
    </MechanicalVentilationModuleFrame>
  )
}
