/**
 * The step policy on the MCS lesson stage (owner decision 2026-11-29).
 *
 * Open is the default and is what every other suite in this folder exercises. These cases switch
 * the module to `required` the way the shell does, through the cached policy in localStorage, and
 * read the result off the rendered stage: no Skip the case, no answer shown in place of the
 * learner's own, no task opened ahead of an undone one, and a pinned Continue that waits for the
 * task to be attempted, never for the keyed answer. Both policies report the finished section.
 */
import { act, fireEvent, screen, within } from '@testing-library/react'

jest.mock('@/i18n/navigation', () =>
  jest
    .requireActual<
      typeof import('../test-support/mcsWorkbenchStubs')
    >('../test-support/mcsWorkbenchStubs')
    .navigationModule(),
)
jest.mock('../components/McsAnatomy3D', () =>
  jest
    .requireActual<
      typeof import('../test-support/mcsWorkbenchStubs')
    >('../test-support/mcsWorkbenchStubs')
    .anatomyModule(),
)

import {
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
  UNIT_OUTCOMES_STORAGE_KEY,
} from '@/features/lms/step-policy'

import { mcsPracticeScenarios } from '../content/scenarios'
import { mcsSectionCase } from '../content/sectionSpecs'
import { buildMcsStageLesson } from '../content/stageLessons'
import {
  answerIdentification,
  commitPrediction,
  commitTransfer,
  continueStep,
  currentStepId,
  mountSection,
  nowCard,
  nowPrimary,
  nowStatus,
  performAction,
  performTransferWork,
  setupMcsStage,
  teardownMcsStage,
} from '../test-support/mcsStage'
import { mockRouterPush } from '../test-support/mcsWorkbenchStubs'

const MODULE_ID = 'mechanical-circulatory-support'
const NOTICE = stepRequiredNotice('Test Program')

// Unit outcomes are written where the rebuilt interface is showing, or where every step is required.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))
const SECTION = 'iabp-efficacy-limits'

beforeEach(() => setupMcsStage())
afterEach(() => teardownMcsStage())

function requireEveryStep() {
  act(() => {
    syncStepPolicies({ [MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
  })
}

const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[data-step-list] button')]
const notices = () =>
  [...document.querySelectorAll('[data-step-policy-notice]')].map((node) => node.textContent ?? '')
const disabledReason = () => document.querySelector('[data-now-disabled-reason]')?.textContent ?? ''
const secondary = () => nowCard().querySelector<HTMLButtonElement>('[data-now-secondary]')
const primary = () => nowPrimary() as HTMLButtonElement

function sectionCase(): HTMLElement {
  const root = document.querySelector<HTMLElement>('[data-section-case]')
  if (!root) throw new Error('No case running in the section')
  return root
}

/** Works the case through its visible controls to its end, with a prediction that is not keyed. */
function runTheCaseToItsEnd(caseId: string) {
  const scenario = mcsPracticeScenarios.find((candidate) => candidate.id === caseId)!
  const root = sectionCase()
  fireEvent.click(within(root).getByRole('button', { name: /Arterial waveform/ }))
  const unkeyed = scenario.predictionOptions.find(
    (option) => option.id !== scenario.correctPredictionId,
  )!
  fireEvent.click(within(root).getByRole('radio', { name: unkeyed.label }))
  fireEvent.click(within(root).getByRole('button', { name: 'Compare prediction' }))
  fireEvent.click(within(root).getByRole('button', { name: 'Open worked explanation' }))
  expect(document.querySelector('[data-case-finished]')).not.toBeNull()
}

describe('the default policy', () => {
  it('still offers every way past a task, and reports a skipped section as undone', () => {
    const lesson = buildMcsStageLesson(SECTION)
    mountSection(SECTION)

    expect(nowCard().parentElement?.querySelector('[data-show-answer]')).not.toBeNull()
    expect(primary()).toBeEnabled()
    expect(rows().filter((row) => row.disabled)).toHaveLength(1)
    expect(notices()).toEqual([])
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})

    fireEvent.click(rows().at(-1)!)
    expect(secondary()).toHaveTextContent('Skip the case · finish the section')
    fireEvent.click(secondary()!)

    // Nothing was answered, run or reached on the way, and the case was skipped.
    const outcome = readUnitOutcomes(MODULE_ID)[SECTION]
    expect(outcome.lastUndoneSteps).toBe(lesson.steps.length)
    expect(outcome.completedAt).toBeUndefined()
    expect(window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|choice|prediction/i,
    )
  })

  it('reports a section without a case when its last task is left for the next section', () => {
    const lesson = buildMcsStageLesson('mcs-foundations-signals')
    mountSection('mcs-foundations-signals')
    fireEvent.click(rows().at(-1)!)
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    fireEvent.click(primary())

    // The first reading was shown; nothing else was done.
    expect(mockRouterPush).toHaveBeenCalled()
    expect(readUnitOutcomes(MODULE_ID)['mcs-foundations-signals'].lastUndoneSteps).toBe(
      lesson.steps.length - 1,
    )
  })
})

describe('every step required', () => {
  it('opens a section at its first task, whatever place was saved', () => {
    const lesson = buildMcsStageLesson(SECTION)
    const { unmount } = mountSection(SECTION, 'transfer')
    expect(currentStepId()).not.toBe(lesson.steps[0].id)
    unmount()

    requireEveryStep()
    mountSection(SECTION, 'transfer')
    expect(currentStepId()).toBe(lesson.steps[0].id)
  })

  it('holds each task until it is attempted, runs the case to its end, and reports it complete', () => {
    requireEveryStep()
    const lesson = buildMcsStageLesson(SECTION)
    const stepId = (index: number) => lesson.steps[index].id
    mountSection(SECTION)

    // A question: Continue waits, the answer is not shown in place of one, the hint is offered.
    expect(currentStepId()).toBe(stepId(0))
    expect(primary()).toHaveTextContent('Continue')
    expect(primary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(document.querySelector('[data-show-answer]')).toBeNull()
    expect(document.querySelector('[data-step-hint-trigger]')).not.toBeNull()
    expect(
      rows()
        .slice(1)
        .every((row) => row.disabled),
    ).toBe(true)
    fireEvent.click(rows()[2])
    fireEvent.click(primary())
    expect(currentStepId()).toBe(stepId(0))

    // An answer that is not the keyed one is still an answer: the way on opens.
    answerIdentification(SECTION, 'wrong')
    expect(document.querySelector('[data-verdict-outcome="not-correct"]')).not.toBeNull()
    expect(primary()).toBeEnabled()
    expect(document.querySelector('[data-try-again]')).not.toBeNull()
    expect(rows()[1]).toBeEnabled()
    expect(rows()[2]).toBeDisabled()
    continueStep()

    expect(currentStepId()).toBe(stepId(1))
    expect(primary()).toBeDisabled()
    expect(document.querySelector('[data-show-answer]')).toBeNull()
    commitPrediction(SECTION, 'incorrect-mechanism')
    // Back is always open.
    expect(rows()[0]).toBeEnabled()
    continueStep()

    // The action task waits for an action; the controls themselves do not read the policy.
    expect(currentStepId()).toBe(stepId(2))
    expect(primary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(screen.getByRole('slider', { name: 'RV contractility' })).toBeEnabled()
    performAction(SECTION)
    expect(primary()).toBeEnabled()
    continueStep()

    // The observation and the explanation are read; they are done once shown.
    expect(currentStepId()).toBe(stepId(3))
    expect(primary()).toBeEnabled()
    continueStep()
    expect(currentStepId()).toBe(stepId(4))
    expect(primary()).toBeEnabled()
    continueStep()

    // The closing task: its answer and the work on the new patient.
    expect(currentStepId()).toBe(stepId(5))
    expect(primary()).toBeDisabled()
    commitTransfer(SECTION)
    expect(primary()).toBeDisabled()
    performTransferWork(SECTION)
    expect(primary()).toHaveTextContent('Continue to the case')
    expect(primary()).toBeEnabled()
    continueStep()

    // The case: no skip, and the sentence stands where it was offered.
    const caseId = mcsSectionCase(SECTION)!.caseId
    expect(currentStepId()).toBe(stepId(6))
    expect(secondary()).toBeNull()
    expect(nowStatus()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    fireEvent.click(primary())

    // Leaving it early comes back to a section that is not finished, with the case still to do.
    fireEvent.click(within(sectionCase()).getByRole('button', { name: /Exit case/ }))
    expect(document.querySelector('[data-stage-completion]')).toBeNull()
    expect(primary()).toHaveTextContent('Run the case again')
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    fireEvent.click(primary())

    runTheCaseToItsEnd(caseId)
    fireEvent.click(within(sectionCase()).getByRole('button', { name: /^Back to Section/ }))

    expect(document.querySelector('[data-stage-completion]')).not.toBeNull()
    const outcome = readUnitOutcomes(MODULE_ID)[SECTION]
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toEqual(expect.any(String))
    expect(primary()).toBeEnabled()
  })

  it('takes the walk a stop at a time, and holds what comes after it', () => {
    requireEveryStep()
    const lesson = buildMcsStageLesson('mcs-foundations-signals')
    mountSection('mcs-foundations-signals')

    // A reading is done once shown.
    expect(primary()).toBeEnabled()
    continueStep()
    expect(currentStepId()).toBe(lesson.steps[1].id)
    expect(rows()[2]).toBeDisabled()
    // The sentence is on screen once: under the task list, as the reason its rows are held.
    expect(notices()).toEqual([NOTICE])

    let guard = 12
    while (primary().textContent?.includes('Next stop') && guard-- > 0) {
      expect(primary()).toBeEnabled()
      continueStep()
    }
    expect(currentStepId()).toBe(lesson.steps[1].id)
    expect(primary()).toBeEnabled()
    expect(rows()[2]).toBeEnabled()
    continueStep()
    expect(currentStepId()).toBe(lesson.steps[2].id)
  })
})
