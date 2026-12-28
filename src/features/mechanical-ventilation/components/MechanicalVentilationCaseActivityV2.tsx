'use client'

import { useEffect, useReducer, useState } from 'react'
import { Link } from '@/i18n/navigation'
import type { CriticalCareActivityMode } from '@/features/learning-module/activity'
import { SimulationLaunchGate } from '@/features/learning-module/components/SimulationLaunchGate'
import { mechanicalVentilationCaseById } from '../content/runtimeCases'
import { branchResolution } from '../content/caseFindings'
import { casePresentationModelNote, caseResponseModelNote } from '../content/caseModelNotes'
import { ventilationCaseExplanation, ventilationCaseMechanismHint } from '../content/caseTeaching'
import { isVentilationCaseLive, ventilationSectionLabel } from '../content/learnerMap'
import { plateauReadingValidity } from '../content/plateauValidity'
import {
  capturePostActionBaseline,
  ventilationPostActionCoaching,
  type PostActionBaseline,
  type PostActionCoaching,
} from '../content/postActionCoaching'
import {
  createInitialSimulationState,
  ventilationSimulationReducer,
  type VentilationAction,
  type VentilationSimulationState,
  type VentilatorDeviceId,
} from '../engine'
import { MechanicalVentilatorConsole } from './MechanicalVentilatorConsole'
import { MechanicalVentilationModuleFrame } from './MechanicalVentilationModuleFrame'
import { BedsidePanel } from './BedsidePanel'
import { SourcesPanel } from './SourcesPanel'
import { PostActionCoachingPanel } from './PostActionCoachingPanel'
import { VentilationReinforcement } from './VentilationReinforcement'
import type { VentilationLocation } from '../engine/selfPacedProgress'
import { useVentilationSelfPacedProgress } from './useVentilationSelfPacedProgress'
import { useVentilationStepWork } from './stage/stepWork'
import styles from './case-flow.module.css'
import task from './stage/task-flow.module.css'

export type VentilationCaseSection = 'practice' | 'assess'
export interface MechanicalVentilationCaseActivityV2Props {
  readonly locale?: string
  readonly caseId: string
  readonly deviceId: VentilatorDeviceId
  readonly mode: CriticalCareActivityMode
  readonly section: VentilationCaseSection
  readonly seedToken?: string
}
/** A case run as the last task of a Learn section, inside that section. */
export interface VentilationCaseEmbedding {
  /** "Section 7 · Does the breath have time to finish?" */
  readonly sectionLabel: string
  readonly sectionNumber: number
  /** Where the learner is, so that Resume reopens the section and not Practice. */
  readonly returnLocation: VentilationLocation
  /** Leaves the case and finishes the section. */
  readonly onLeave: () => void
  /** "Finish the case", where the section tells it apart from leaving early. Defaults to `onLeave`. */
  readonly onFinish?: () => void
  /**
   * The step policy's own sentence, printed as the reason Finish is waiting while a program asks
   * for every step (`useStepPolicy`) and the case's question has not been compared. Absent
   * otherwise.
   */
  readonly finishHeldReason?: string | null
}

/** The element the embedded case prints that sentence in. */
const CASE_STEP_POLICY_NOTICE_ID = 'mv-case-step-policy-notice'
interface CaseSession {
  state: VentilationSimulationState
  baseline: PostActionBaseline | null
  coaching: PostActionCoaching | null
}
function initialCase(caseId: string, deviceId: VentilatorDeviceId): CaseSession {
  return {
    state: createInitialSimulationState(caseId, 'practice', 1, deviceId),
    baseline: null,
    coaching: null,
  }
}
function caseReducer(session: CaseSession, action: VentilationAction): CaseSession {
  const state = ventilationSimulationReducer(session.state, action)
  if (action.type === 'LOAD_CASE') return { state, baseline: null, coaching: null }
  const definition = mechanicalVentilationCaseById.get(state.caseId)!
  const record = state.interventions.at(-1)
  const changedRecord = record && record.id !== session.state.interventions.at(-1)?.id
  const baseline = changedRecord
    ? capturePostActionBaseline(state, definition, record)
    : session.baseline
  const coaching = changedRecord
    ? null
    : (session.coaching ??
      (baseline ? ventilationPostActionCoaching(state, definition, baseline) : null))
  return { state, baseline, coaching }
}

/** Old Practice/Challenge URLs share one ungraded case, without legacy reads or graded writes. */
export default function MechanicalVentilationCaseActivityV2(
  props: MechanicalVentilationCaseActivityV2Props,
) {
  if (!isVentilationCaseLive(props.caseId)) return <HeldDoubleTriggeringCase {...props} />
  return <LiveCase key={props.caseId + ':' + props.deviceId} {...props} />
}

function HeldDoubleTriggeringCase({
  locale = 'en',
  caseId,
  deviceId,
  section,
}: MechanicalVentilationCaseActivityV2Props) {
  const { visit } = useVentilationSelfPacedProgress()
  useEffect(() => {
    visit({ section, id: caseId, step: 0 })
  }, [visit, section, caseId])
  const definition = mechanicalVentilationCaseById.get(caseId)!
  return (
    <MechanicalVentilationModuleFrame
      locale={locale}
      activeHref={'/mechanical-ventilation/' + section}
      taskFlow
    >
      <article className={`${task.flow} ${task.content}`} data-mv03-model-hold>
        <h1>{definition.title}</h1>
        <p>
          <strong>Worked explanation</strong>
        </p>
        <p data-mv03-held-reason>
          This case is a worked explanation without a live run. With paired breaths, the simulator’s
          intrinsic PEEP reading alternates between the short gap inside a pair and the longer gap
          between pairs, so a falling number on a live run would not show that air trapping
          improved.
        </p>
        <h2>The mechanism</h2>
        <p data-case-learner-explanation>{ventilationCaseExplanation(caseId)}</p>
        <h2>What to examine in a tracing</h2>
        <ul>
          {definition.learningObjectives.map((objective) => (
            <li key={objective}>{objective}</li>
          ))}
        </ul>
        <Link href="/mechanical-ventilation/practice">Continue to other cases</Link>
        <Link
          href={{
            pathname: '/mechanical-ventilation/learn',
            query: { activity: 'triggering-and-cycling' },
          }}
        >
          Review {ventilationSectionLabel('triggering-and-cycling')}
        </Link>
        <SourcesPanel deviceId={deviceId} />
      </article>
    </MechanicalVentilationModuleFrame>
  )
}

function LiveCase({
  locale = 'en',
  caseId,
  deviceId,
  section,
}: MechanicalVentilationCaseActivityV2Props) {
  return (
    <MechanicalVentilationModuleFrame
      locale={locale}
      activeHref={'/mechanical-ventilation/' + section}
      taskFlow
    >
      <VentilationCaseWorkspace caseId={caseId} deviceId={deviceId} section={section} />
    </MechanicalVentilationModuleFrame>
  )
}

/**
 * One case: its brief, the console, the actions and the worked explanation.
 *
 * Practice opens it on its own page. A Learn section opens the same case as its last task
 * (`embedded`), on its own patient and clock, with a way back to the section where Practice has
 * its links to other cases. Nothing else about the case differs between the two.
 */
export function VentilationCaseWorkspace({
  caseId,
  deviceId,
  section,
  embedded,
}: {
  readonly caseId: string
  readonly deviceId: VentilatorDeviceId
  readonly section: VentilationCaseSection
  readonly embedded?: VentilationCaseEmbedding
}) {
  const [session, dispatch] = useReducer(caseReducer, undefined, () =>
    initialCase(caseId, deviceId),
  )
  const state = session.state
  const definition = mechanicalVentilationCaseById.get(caseId)!
  const [explanation, setExplanation] = useState(false)
  const [hint, setHint] = useState(false)
  const [repeat, setRepeat] = useState(0)
  const [variation, setVariation] = useState(1)
  /*
   * Required only, and only inside a Learn section: the case's explanation and its end wait for the
   * learner's own compared choice on its one question. Which choice is never consulted, and no
   * control on the console reads this.
   */
  const { answerFirst } = useVentilationStepWork()
  const [questionCompared, setQuestionCompared] = useState(false)
  const answerOutstanding = Boolean(embedded) && answerFirst && !questionCompared
  const { visit, storageAvailable } = useVentilationSelfPacedProgress()
  const validity = plateauReadingValidity(state)
  const resolution = branchResolution(caseId, state.branch)
  const returnSection = embedded?.returnLocation.section
  const returnId = embedded?.returnLocation.id
  const returnStep = embedded?.returnLocation.step
  useEffect(() => {
    visit({ section, id: caseId, step: explanation ? 1 : 0 })
    // The case is recorded as opened, as Practice records it; the learner's place stays the section.
    if (returnSection && returnId !== undefined && returnStep !== undefined)
      visit({ section: returnSection, id: returnId, step: returnStep })
  }, [visit, section, caseId, explanation, returnSection, returnId, returnStep])
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') dispatch({ type: 'TICK', seconds: 0.1 })
    }, 100)
    const hide = () => {
      if (document.visibilityState !== 'visible') dispatch({ type: 'SET_PAUSED', paused: true })
    }
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  function restart(anotherVariation = false) {
    dispatch({
      type: 'LOAD_CASE',
      caseId,
      deviceId,
      experience: 'practice',
      attempt: variation + (anotherVariation ? 1 : 0),
    })
    setExplanation(false)
    setHint(false)
    setQuestionCompared(false)
    setRepeat((current) => current + 1)
    if (anotherVariation) setVariation((current) => current + 1)
  }
  const Title = embedded ? 'h2' : 'h1'
  return (
    <>
      <div
        className={embedded ? styles.flow : `${styles.flow} ${task.flow}`}
        data-case-flow="self-paced"
        data-section-case={embedded ? caseId : undefined}
      >
        <div className={styles.document}>
          <header className={task.block}>
            {embedded ? (
              <p className={styles.caseStrip} data-case-strip>
                Case · the last task of {embedded.sectionLabel}
              </p>
            ) : null}
            <Title data-case-title>{definition.title}</Title>
            <p>{definition.patientDescription}</p>
            {casePresentationModelNote(state, definition) ? (
              <p className={task.note} data-case-model-note>
                {casePresentationModelNote(state, definition)}
              </p>
            ) : null}
            <p>
              {embedded && answerFirst
                ? 'Inspect, experiment, and reassess.'
                : 'Inspect, experiment, and reassess. Optional questions and explanations are available throughout.'}
            </p>
            <nav className={task.tools} aria-label="Case navigation">
              {answerOutstanding && !explanation ? null : (
                <button type="button" onClick={() => setExplanation((open) => !open)}>
                  {explanation ? 'Return to the case' : 'Show explanation'}
                </button>
              )}
              <button type="button" onClick={() => setHint((open) => !open)}>
                Hint
              </button>
              <button type="button" onClick={() => restart()}>
                Restart patient
              </button>
              <button type="button" onClick={() => restart(true)}>
                Try another variation
              </button>
              {embedded ? (
                <button type="button" data-leave-case onClick={embedded.onLeave}>
                  Leave the case
                </button>
              ) : (
                <Link href="/mechanical-ventilation/practice">Continue to another case</Link>
              )}
            </nav>
            {hint ? <p>{definition.hintLadder.join(' ')}</p> : null}
            <p className={task.note}>
              Visited topics and location are saved locally. Reload starts a fresh paused patient;
              responses and runs stay in this session.
            </p>
            {!storageAvailable ? (
              <p role="status">This browser cannot save your place. The case remains available.</p>
            ) : null}
          </header>
          {explanation ? (
            <section className={task.block} data-case-explanation>
              <h2>Case explanation</h2>
              <p data-case-learner-explanation>{ventilationCaseExplanation(caseId)}</p>
              {resolution ? <p>{resolution.cause}</p> : null}
              <p>
                <strong>Priority: </strong>
                {
                  definition.priorityOptions.find(
                    (option) => option.id === definition.correctPriorityId,
                  )?.label
                }
              </p>
              <p>
                <strong>Expected response: </strong>
                {
                  definition.responseOptions.find(
                    (option) => option.id === definition.correctResponseId,
                  )?.label
                }
              </p>
              {caseResponseModelNote(caseId) ? (
                <p data-case-model-boundary>{caseResponseModelNote(caseId)}</p>
              ) : null}
              <h3>Actions to consider</h3>
              <ul>
                {definition.expectedActions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
              <h3>Safety considerations</h3>
              <ul>
                {definition.unsafeActions.map((action) => (
                  <li key={action}>{action}</li>
                ))}
              </ul>
            </section>
          ) : null}
          <SimulationLaunchGate
            activityTitle={definition.title}
            minimumViewport="tablet"
            bandwidthClass="standard"
            estimatedSizeLabel="Interactive ventilator console"
            theme="dark"
            lightweightAlternativeHref="/mechanical-ventilation/learn"
          >
            <div className={styles.workspace}>
              <section className={styles.ventilator} aria-label="Working simulation">
                <div className={task.tools} aria-label="Playback and inspection">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'SET_PAUSED', paused: !state.paused })}
                  >
                    {state.paused ? 'Run physiology' : 'Pause'}
                  </button>
                  <button type="button" onClick={() => dispatch({ type: 'STEP_BREATH' })}>
                    One breath
                  </button>
                  <select
                    aria-label="Simulation speed"
                    value={state.speed}
                    onChange={(event) =>
                      dispatch({
                        type: 'SET_SPEED',
                        speed: Number(event.target.value) as 1 | 5 | 30,
                      })
                    }
                  >
                    <option value={1}>1×</option>
                    <option value={5}>5×</option>
                    <option value={30}>30×</option>
                  </select>
                  <span data-simulation-time={state.simulationTime}>
                    {state.simulationTime.toFixed(1)} simulated seconds
                  </span>
                </div>
                <MechanicalVentilatorConsole state={state} dispatch={dispatch} controlsEnabled />
                <p className={task.note}>
                  {validity.interpretable
                    ? 'The trace estimate is within this model’s interpretability conditions.'
                    : validity.reason}{' '}
                  A pressure estimate is separate from a performed hold.
                </p>
                <BedsidePanel state={state} definition={definition} compact requireAssessment />
              </section>
              <section className={styles.task} aria-label="Case actions">
                <h2>Actions and observation</h2>
                <p>
                  Each action runs through the existing patient and device model. Reassess the
                  actual response and its timing.
                </p>
                {definition.interventions.map((intervention) => {
                  const performed = state.interventions.some(
                    (record) => record.interventionId === intervention.id,
                  )
                  const missing =
                    intervention.prerequisites?.filter(
                      (id) => !state.interventions.some((record) => record.interventionId === id),
                    ) ?? []
                  return (
                    <div key={intervention.id} className={task.block}>
                      <button
                        type="button"
                        disabled={(performed && !intervention.repeatable) || missing.length > 0}
                        onClick={() =>
                          dispatch({
                            type: 'PERFORM_INTERVENTION',
                            interventionId: intervention.id,
                          })
                        }
                      >
                        {intervention.label}
                      </button>
                      <p className={task.note} data-action-description>
                        {intervention.description}
                      </p>
                      {missing.length ? (
                        <p>
                          Requires the actual preceding action:{' '}
                          {missing
                            .map(
                              (id) =>
                                definition.interventions.find((item) => item.id === id)?.label ??
                                id,
                            )
                            .join(', ')}
                          .
                        </p>
                      ) : null}
                      {performed ? <span> · action recorded</span> : null}
                    </div>
                  )
                })}
                {state.lastResponse ? <p role="status">{state.lastResponse}</p> : null}
                {state.criticalErrors.length ? (
                  <section className={task.boundary} role="alert" aria-label="Safety interruption">
                    <h3>Safety interruption</h3>
                    <p>Stop and treat these findings before you continue.</p>
                    <ul>
                      {state.criticalErrors.map((finding) => (
                        <li key={finding}>{finding}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                {state.alarms.length ? (
                  <section aria-label="Active safety signals">
                    <h3>Active safety signals</h3>
                    <ul>
                      {state.alarms.map((alarm) => (
                        <li key={alarm.id}>{alarm.message}</li>
                      ))}
                    </ul>
                  </section>
                ) : null}
                {session.coaching ? (
                  <PostActionCoachingPanel coaching={session.coaching} />
                ) : session.baseline ? (
                  <p>Observe the action’s response interval before comparing its readings.</p>
                ) : null}
              </section>
            </div>
          </SimulationLaunchGate>
          <VentilationReinforcement
            key={caseId + ':' + repeat}
            id={caseId + '-mechanism'}
            purpose="A guided comparison, not a test: the case title already names the mechanism. Use this to find the observation on this patient that sets it apart from the two other mechanisms in the same group."
            prompt="Which mechanism could explain this pattern?"
            choices={definition.mechanismOptions}
            bestChoiceId={definition.correctMechanismId}
            hint={ventilationCaseMechanismHint(caseId)}
            explanation={ventilationCaseExplanation(caseId)}
            onChoose={() => setQuestionCompared(true)}
          />
          <SourcesPanel deviceId={deviceId} />
          {embedded ? (
            <div className={task.tools}>
              <button
                type="button"
                data-finish-case
                disabled={answerOutstanding || undefined}
                aria-describedby={
                  answerOutstanding && embedded.finishHeldReason
                    ? CASE_STEP_POLICY_NOTICE_ID
                    : undefined
                }
                onClick={embedded.onFinish ?? embedded.onLeave}
              >
                Finish the case · back to Section {embedded.sectionNumber}
              </button>
              {answerOutstanding && embedded.finishHeldReason ? (
                <p id={CASE_STEP_POLICY_NOTICE_ID} className={task.note} data-step-policy-notice>
                  {embedded.finishHeldReason}
                </p>
              ) : null}
            </div>
          ) : (
            <Link href="/mechanical-ventilation/practice">Continue to another case</Link>
          )}
        </div>
      </div>
    </>
  )
}
