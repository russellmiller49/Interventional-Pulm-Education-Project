import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'

import { ImagingCaseActivity } from '../components/ImagingCaseActivity'
import { PeripheralImagingIntegratedCasesLanding } from '../components/PeripheralImagingIntegratedCasesLanding'
import { PeripheralImagingPracticeLanding } from '../components/PeripheralImagingPracticeLanding'
import { imagingMicroCasesInPathwayOrder } from '../content/microCases'
import { imagingStageLesson, type ImagingStageLesson } from '../content/stageLessons'
import {
  emptyImagingStageSession,
  imagingStageReducer,
  undoneStepCount,
  type ImagingStageAction,
  type ImagingStageSession,
} from '../engine/stageSession'
import {
  clickPrimary,
  clickSkip,
  currentStepId,
  installDom,
  mountSection,
  nowPrimary,
  nowSecondary,
  nowSkip,
  nowStatus,
  performGuidedStep,
  placeSortRows,
  reachIndependent,
  storedProgress,
} from '../test-support/stageHarness'

/**
 * Step policy (owner decision 2026-11-29). By default every step can be skipped, exactly as before.
 * Where a program requires each step, a step with work to do cannot be skipped, Continue waits for
 * that work (an answer checked or a set placed, right or not; a checklist met), and the explanation
 * and the matches, which state the answer, follow the learner's own answer.
 */
jest.mock(
  '../components/suite/ImagingSuitePane',
  () =>
    jest.requireActual<typeof import('../test-support/SuiteTestDouble')>(
      '../test-support/SuiteTestDouble',
    ).suitePaneDouble,
)
jest.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string | { pathname: string }
    children: React.ReactNode
    [key: string]: unknown
  }) => (
    <a href={typeof href === 'string' ? href : href.pathname} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
}))

const MODULE_ID = 'peripheral-imaging'
const NOTICE = stepRequiredNotice('Test Program')

beforeEach(() => {
  window.localStorage.clear()
  jest.useFakeTimers()
  installDom()
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

function requireEachStep() {
  syncStepPolicies({ [MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
}

const notice = () => document.querySelector('[data-step-policy-notice]')
/** The step's own status line: the footer's status with the program's notice, shown under it, left out. */
const stepStatus = () => nowStatus().replace(NOTICE, '').trim()

function choose(id: string) {
  const radio = document.querySelector<HTMLInputElement>(
    `[data-prediction-choices] input[value="${id}"]`,
  )
  if (!radio) throw new Error(`Choice ${id} missing on step ${currentStepId()}`)
  fireEvent.click(radio)
  clickPrimary()
}

function otherChoice(lesson: ImagingStageLesson, index: number) {
  const check = lesson.steps[index].interaction
  if (check.kind !== 'prediction') throw new Error('Missing check')
  return check.item.choices.find((choice) => !check.item.correctChoiceIds.includes(choice.id))!.id
}

function reachKind(
  lesson: ImagingStageLesson,
  kind: ImagingStageLesson['steps'][number]['interaction']['kind'],
) {
  const target = lesson.steps.find((step) => step.interaction.kind === kind)
  if (!target) throw new Error(`${lesson.sectionId} has no ${kind} step`)
  for (let count = 0; currentStepId() !== target.id; count++) {
    if (count > lesson.steps.length) throw new Error(`${kind} step not reachable`)
    performGuidedStep(lesson)
  }
  return target
}

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('the default policy', () => {
  it('still offers the skip, the explanation and no notice', () => {
    const { lesson } = mountSection('projection')
    reachKind(lesson, 'lab-task')
    expect(nowPrimary()).toBeNull()
    expect(nowSkip()).toHaveTextContent('Skip this step')
    expect(nowStatus()).toBe(
      'Work through the checklist and watch the image change, or skip this step.',
    )
    expect(notice()).toBeNull()
    reachIndependent(lesson)
    expect(nowSecondary()).toHaveTextContent('Show the explanation')
    expect(nowSkip()).toHaveTextContent('Continue without answering')
    clickSkip()
    expect(currentStepId()).toBe(lesson.steps[lesson.predictionStepIndex + 1].id)
  })

  it('records a section finished at the learner’s own pace, with the steps left undone', () => {
    const { lesson } = mountSection('projection')
    while (!document.querySelector('[data-section-completion]')) {
      const step = lesson.steps.find((candidate) => candidate.id === currentStepId())!
      if (step.interaction.kind === 'read' || step.interaction.kind === 'explain') clickPrimary()
      else clickSkip()
    }
    const outcome = readUnitOutcomes(MODULE_ID).projection
    expect(outcome.lastUndoneSteps).toBeGreaterThan(0)
    expect(outcome.completedAt).toBeUndefined()
  })

  it('writes only the module’s own record for a learner on the current site', () => {
    document.documentElement.removeAttribute('data-interface')
    const { lesson } = mountSection('projection')
    while (!document.querySelector('[data-section-completion]')) {
      const step = lesson.steps.find((candidate) => candidate.id === currentStepId())!
      if (step.interaction.kind === 'read' || step.interaction.kind === 'explain') clickPrimary()
      else clickSkip()
    }
    expect(storedProgress().reviewedSectionIds).toEqual(['projection'])
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
  })
})

describe('a program that requires each step', () => {
  it('holds a hands-on step until its checklist is met, with the notice where the skip was', () => {
    requireEachStep()
    const { lesson } = mountSection('projection')
    const act = reachKind(lesson, 'lab-task')
    expect(nowSkip()).toBeNull()
    // The way on is in view, named for the step it leads to, and held.
    expect(nowPrimary()).not.toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(document.querySelectorAll('[data-step-policy-notice]')).toHaveLength(1)
    expect(notice()).toHaveTextContent(NOTICE)
    expect(stepStatus()).toBe('Work through the checklist and watch the image change.')
    // Its own work opens the way on.
    performGuidedStep(lesson)
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(act) + 1].id)
  })

  it('holds a check until it is answered, keeps the explanation for after, and lets a wrong answer go on', () => {
    requireEachStep()
    const { lesson } = mountSection('projection')
    reachIndependent(lesson)
    expect(nowSkip()).toBeNull()
    expect(nowSecondary()).toBeNull()
    expect(document.querySelector('[data-explanation-reveal]')).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(notice()).toHaveTextContent(NOTICE)
    expect(stepStatus()).toBe('Choose an interpretation and check it.')

    choose(otherChoice(lesson, lesson.predictionStepIndex))
    expect(document.querySelector('[data-answer-verdict]')).toHaveAttribute(
      'data-verdict-outcome',
      'not-correct',
    )
    expect(notice()).toBeNull()
    expect(nowPrimary()).toBeEnabled()
    // Trying again is still the learner's own choice.
    expect(screen.getByRole('button', { name: 'Try this question again' })).toBeInTheDocument()
    clickPrimary()
    expect(currentStepId()).toBe(lesson.steps[lesson.predictionStepIndex + 1].id)
  })

  it('holds a matching set until it is checked, with no matches shown first, then goes on whatever was placed', () => {
    requireEachStep()
    const { lesson } = mountSection('imaging-questions')
    const step = reachKindByReading(lesson, 'sort')
    if (step.interaction.kind !== 'sort') throw new Error('Missing sort')
    expect(nowSkip()).toBeNull()
    expect(nowSecondary()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(notice()).toHaveTextContent(NOTICE)
    expect(stepStatus()).toMatch(/^\d+ of \d+ still to place\.$/)
    // Every statement on the first origin offered: placed, and not all of it holds.
    placeSortRows()
    expect(stepStatus()).toBe('Every statement is placed. Check the matches.')
    clickPrimary()
    expect(document.querySelectorAll('[data-sort-verdict]').length).toBeGreaterThan(0)
    expect(notice()).toBeNull()
    clickPrimary()
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('keeps the walk’s own steps and withholds only the way round them', () => {
    requireEachStep()
    const { lesson } = mountSection('chain-walk')
    const walk = lesson.steps.find((step) => step.interaction.kind === 'walk')!
    for (let count = 0; currentStepId() !== walk.id; count++) {
      if (count > lesson.steps.length) throw new Error('The walk is not reachable')
      clickPrimary()
    }
    expect(nowSkip()).toBeNull()
    expect(notice()).toHaveTextContent(NOTICE)
    expect(nowPrimary()).toHaveTextContent('Next component')
    expect(nowPrimary()).toBeEnabled()
    // Every component visited without the one control change: Continue is in view, and held.
    for (let stop = 0; stop < 6; stop++) clickPrimary()
    expect(currentStepId()).toBe(walk.id)
    expect(nowSkip()).toBeNull()
    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).toBeDisabled()
    expect(stepStatus()).toBe('All six components visited. Finish the checklist to continue.')
  })

  it('names a reused closing question a review, not an optional one, and reports the finished section as complete', () => {
    requireEachStep()
    const { lesson } = mountSection('projection')
    reachIndependent(lesson)
    choose(otherChoice(lesson, lesson.predictionStepIndex))
    clickPrimary()
    // The step before the review names it without "optional".
    expect(nowStatus()).not.toMatch(/optional/i)
    clickPrimary()
    expect(currentStepId()).toBe(lesson.steps[lesson.transferStepIndex].id)
    const card = document.querySelector('[data-now-card]')!
    expect(card.querySelector('[data-now-focus] h2')?.textContent).toMatch(/^Review · /)
    expect(card.querySelector('[data-now-focus]')?.textContent).not.toMatch(
      /optional|without answering/i,
    )
    expect(card.querySelector('[data-transfer-origin]')?.textContent).toMatch(/^Review of /)
    expect(nowSkip()).toBeNull()
    expect(nowPrimary()).toBeDisabled()

    choose(otherChoice(lesson, lesson.transferStepIndex))
    expect(nowPrimary()).toHaveTextContent('Finish the section')
    clickPrimary()
    expect(document.querySelector('[data-section-completion]')).not.toBeNull()
    expect(notice()).toBeNull()
    expect(storedProgress().reviewedSectionIds).toEqual(['projection'])

    const outcome = readUnitOutcomes(MODULE_ID).projection
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
    expect(Object.keys(readUnitOutcomes(MODULE_ID))).toEqual(['projection'])
    expect(window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|score|choice/i,
    )
  })
})

/** Reading screens, then the first step of the given kind: for a section with no hands-on work. */
function reachKindByReading(
  lesson: ImagingStageLesson,
  kind: ImagingStageLesson['steps'][number]['interaction']['kind'],
) {
  const target = lesson.steps.find((step) => step.interaction.kind === kind)
  if (!target) throw new Error(`${lesson.sectionId} has no ${kind} step`)
  for (let count = 0; currentStepId() !== target.id; count++) {
    if (count > lesson.steps.length) throw new Error(`${kind} step not reachable`)
    clickPrimary()
  }
  return target
}

describe('the count of steps not done', () => {
  function run(lesson: ImagingStageLesson, actions: readonly ImagingStageAction[]) {
    const reducer = imagingStageReducer(lesson)
    return actions.reduce<ImagingStageSession>(reducer, emptyImagingStageSession(lesson))
  }

  it('leaves reading steps out, and counts every other step by whether its work was done', () => {
    const lesson = imagingStageLesson('projection')
    const everyStep = lesson.steps.map((_, index) => ({ type: 'SKIP_PAST' as const, index }))
    const activities = lesson.steps.filter(
      (step) => step.interaction.kind !== 'read' && step.interaction.kind !== 'explain',
    ).length
    expect(undoneStepCount(lesson, run(lesson, [...everyStep, { type: 'FINISH' }]))).toBe(
      activities,
    )
    // A wrong answer to the check is a done step.
    const check = lesson.steps[lesson.predictionStepIndex]
    const answered = run(lesson, [
      ...everyStep.slice(0, lesson.predictionStepIndex),
      {
        type: 'COMMIT_CHOICE',
        stepId: check.id,
        choiceId: otherChoice(lesson, lesson.predictionStepIndex),
      },
      ...everyStep.slice(lesson.predictionStepIndex),
      { type: 'FINISH' },
    ])
    expect(undoneStepCount(lesson, answered)).toBe(activities - 1)
  })
})

describe('cases outside the sections', () => {
  const practice = imagingMicroCasesInPathwayOrder()[0]

  it('offer the explanation before an answer by default, and say so on their lists', () => {
    render(<ImagingCaseActivity caseId={practice.id} />)
    expect(screen.getByRole('button', { name: 'Show the explanation' })).toBeInTheDocument()
    cleanup()
    render(<PeripheralImagingPracticeLanding />)
    expect(document.body.textContent).toContain(
      'Check an answer, show the explanation first, try again or move on — answers are not saved.',
    )
    cleanup()
    render(<PeripheralImagingIntegratedCasesLanding />)
    expect(document.body.textContent).toContain(
      'Each case can show its explanation before you answer',
    )
  })

  it('hold the explanation for the learner’s own answer where each step is required', () => {
    requireEachStep()
    render(<ImagingCaseActivity caseId={practice.id} />)
    expect(screen.queryByRole('button', { name: 'Show the explanation' })).toBeNull()
    const other = practice.item.choices.find(
      (choice) => !practice.item.correctChoiceIds.includes(choice.id),
    )!
    fireEvent.click(document.querySelector(`[data-prediction-choices] input[value="${other.id}"]`)!)
    fireEvent.click(document.querySelector('[data-now-primary]')!)
    // The feedback, with its explanation, follows the answer whatever it was.
    expect(document.querySelector('[data-case-verdict] [data-answer-verdict]')).not.toBeNull()
    cleanup()
    render(<PeripheralImagingPracticeLanding />)
    expect(document.body.textContent).toContain(
      'Check an answer, try again or move on — answers are not saved.',
    )
    expect(document.body.textContent).not.toMatch(/explanation first/)
    cleanup()
    render(<PeripheralImagingIntegratedCasesLanding />)
    expect(document.body.textContent).toContain(
      'Each case lets you check an answer as often as you like',
    )
    expect(document.body.textContent).not.toMatch(/explanation before you answer/)
  })
})
