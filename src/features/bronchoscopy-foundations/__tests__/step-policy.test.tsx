import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'

import { BronchCaseActivity } from '../components/BronchCaseActivity'
import { BronchIntegratedCases } from '../components/BronchIntegratedCases'
import { BronchoscopyFoundationsHub } from '../components/BronchoscopyFoundationsHub'
import { bronchMicroCasesInPathwayOrder } from '../content/microCases'
import type { BronchSectionId } from '../content/pathway'
import {
  bronchStageLesson,
  type BronchStageLesson,
  type BronchStageStep,
} from '../content/stageLessons'
import {
  bronchStageReducer,
  emptyBronchStageSession,
  stepAttempted,
  doneStepIds,
  undoneStepCount,
  type BronchStageAction,
  type BronchStageSession,
} from '../engine/stageSession'
import { completeCourseStep, reachCourseStep } from '../test-support/courseHarness'
import {
  answerLedger,
  chooseReportOption,
  clickPrimary,
  commitById,
  currentStepId,
  decideFrame,
  fillLedgerEntries,
  installDom,
  mountSection,
  nowPrimary,
  nowStatus,
  otherChoiceId,
  placeSortRows,
  settle,
} from '../test-support/stageHarness'

/**
 * Step policy (owner decision 2026-11-29). By default every step can be left, exactly as before.
 * Where a program requires each step, the way on without doing a step is not offered, Continue
 * waits for the learner's own attempt and never for a keyed answer, and an explanation that names
 * the answer opens after that attempt. Under either policy the end of a section reports how many
 * of its steps were not done: a count, nothing about answers.
 */
jest.mock(
  '../components/scope/ScopePane',
  () =>
    jest.requireActual<typeof import('../test-support/ScopeTestDouble')>(
      '../test-support/ScopeTestDouble',
    ).scopePaneDouble,
)
jest.mock('../components/stage/scopeCaseLoader', () => ({
  loadStageScopeCase: () =>
    Promise.resolve(
      jest
        .requireActual<
          typeof import('../test-support/teachingCase')
        >('../test-support/teachingCase')
        .teachingCase(),
    ),
}))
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

const MODULE_ID = 'bronchoscopy-foundations'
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

const skipControl = () =>
  document.querySelector<HTMLButtonElement>('[data-now-card] [data-now-skip]')
const notice = () => document.querySelector('[data-step-policy-notice]')
const revealToggle = () => document.querySelector<HTMLButtonElement>('[data-show-explanation]')

function stepOfKind(lesson: BronchStageLesson, kind: BronchStageStep['interaction']['kind']) {
  const step = lesson.steps.find(
    (candidate) => candidate.interaction.kind === kind && candidate.course?.kind !== 'transfer',
  )
  if (!step) throw new Error(`${lesson.sectionId} has no ${kind} step`)
  return step
}

/** Reach a step by doing every step before it, the way a learner held to each step would. */
async function openStep(sectionId: BronchSectionId, kind: BronchStageStep['interaction']['kind']) {
  const { lesson } = await mountSection(sectionId)
  const step = stepOfKind(lesson, kind)
  await reachCourseStep(lesson, step)
  return { lesson, step }
}

/** Leave every step the learner can leave, and continue the rest, to the end of the section. */
async function leaveEveryStep(lesson: BronchStageLesson) {
  for (
    let guard = 0;
    !document.querySelector('[data-section-completion]') && guard <= lesson.steps.length + 1;
    guard++
  ) {
    const skip = skipControl()
    if (skip) fireEvent.click(skip)
    else clickPrimary()
    await settle()
  }
  expect(document.querySelector('[data-section-completion]')).not.toBeNull()
}

function activityStepCount(lesson: BronchStageLesson) {
  return lesson.steps.filter(
    (step) => step.interaction.kind !== 'read' && step.interaction.kind !== 'explain',
  ).length
}

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('the default policy', () => {
  it('still offers the way on, the explanation and no notice on an unanswered question', async () => {
    const { lesson } = await mountSection('ventilated-patient')
    const check = lesson.steps[lesson.predictionStepIndex]
    await reachCourseStep(lesson, check)
    expect(skipControl()).toHaveTextContent('Continue without answering')
    expect(screen.getByRole('button', { name: 'Show the explanation' })).toBeInTheDocument()
    expect(notice()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    fireEvent.click(skipControl()!)
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.predictionStepIndex + 1].id)
  })

  it('reports a section left at every step as finished with those steps not done', async () => {
    const { lesson } = await mountSection('ventilated-patient')
    await leaveEveryStep(lesson)
    const outcome = readUnitOutcomes(MODULE_ID)['ventilated-patient']
    expect(outcome.lastUndoneSteps).toBe(activityStepCount(lesson))
    expect(outcome.completedAt).toBeUndefined()
    // The learner's own "You skipped" list is unchanged.
    expect(document.querySelector('[data-completion-moved-past]')).not.toBeNull()
  })
})

describe('a program that requires each step', () => {
  it('holds a question until it is answered, shows the notice once, and lets a wrong answer go on', async () => {
    requireEachStep()
    const { lesson } = await mountSection('ventilated-patient')
    const check = lesson.steps[lesson.predictionStepIndex]
    await reachCourseStep(lesson, check)
    expect(currentStepId()).toBe(check.id)
    expect(skipControl()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(document.querySelectorAll('[data-step-policy-notice]')).toHaveLength(1)
    expect(notice()).toHaveTextContent(NOTICE)
    // The explanation names the best-supported option: not before the learner's own answer.
    expect(revealToggle()).toBeNull()
    expect(document.querySelector('[data-explanation-reveal]')).toBeNull()

    commitById(otherChoiceId(check))
    expect(['not-correct', 'unsafe']).toContain(
      document.querySelector('[data-answer-verdict]')?.getAttribute('data-verdict-outcome'),
    )
    expect(notice()).toBeNull()
    expect(nowPrimary()).toBeEnabled()
    clickPrimary()
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.predictionStepIndex + 1].id)
  })

  it('holds a matching set until it is checked, with no worked matches first, then goes on whatever was placed', async () => {
    requireEachStep()
    const { lesson, step } = await openStep('ventilated-patient', 'sort')
    if (step.interaction.kind !== 'sort') throw new Error('not a sort')
    expect(skipControl()).toBeNull()
    expect(revealToggle()).toBeNull()
    expect(notice()).toHaveTextContent(NOTICE)
    expect(nowPrimary()).toBeDisabled()
    // Every statement on the first origin: placed, and not all of it holds.
    const origin = step.interaction.sort.rows[0].origin
    placeSortRows(
      step,
      Object.fromEntries(step.interaction.sort.rows.map((row) => [row.id, origin])),
    )
    clickPrimary()
    expect(document.querySelectorAll('[data-sort-verdict]').length).toBeGreaterThan(0)
    expect(notice()).toBeNull()
    clickPrimary()
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('opens the accounting card’s way on after a statement is checked, held or not', async () => {
    requireEachStep()
    const { lesson, step } = await openStep('sedation-and-monitoring', 'ledger')
    expect(skipControl()).toBeNull()
    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).toBeDisabled()
    expect(notice()).toHaveTextContent(NOTICE)
    expect(nowStatus()).toBe('Work through the accounting on this card.')
    // The worked arithmetic is not offered, or pointed to, before the learner's own answer.
    expect(revealToggle()).toBeNull()
    expect(document.querySelector('[data-ledger-total]')?.textContent).not.toMatch(
      /worked arithmetic/,
    )

    fillLedgerEntries(step)
    expect(nowPrimary()).toBeDisabled()
    answerLedger(step, 'incorrect-mechanism')
    expect(document.querySelector('[data-ledger-outcome]')).toHaveAttribute(
      'data-ledger-outcome',
      'other',
    )
    expect(notice()).toBeNull()
    expect(revealToggle()).toHaveTextContent('Show the worked arithmetic')
    expect(nowPrimary()).toBeEnabled()
    clickPrimary()
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('opens a case’s way on after a decision on the observation it is on, and not before', async () => {
    requireEachStep()
    const { lesson, step } = await openStep('ventilated-patient', 'scenario')
    if (step.interaction.kind !== 'scenario') throw new Error('not a scenario')
    expect(skipControl()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(nowStatus()).toBe('Decide on this card.')
    expect(revealToggle()).toBeNull()
    expect(document.querySelector('[data-case-response]')?.textContent).not.toMatch(
      /open the reasoning/,
    )

    // The keyed decision moves the case on; the next observation is again the learner's to decide.
    if (step.interaction.scenario.frames.length > 1) {
      decideFrame(step, 'best')
      expect(nowPrimary()).toBeDisabled()
      expect(nowStatus()).not.toMatch(/without completing/)
      fireEvent.click(document.querySelector('[data-scenario-continue]')!)
      expect(nowPrimary()).toBeDisabled()
    }
    const frameId = document
      .querySelector('[data-bronch-scenario] [data-scenario-frame]')!
      .getAttribute('data-scenario-frame')
    const frame = step.interaction.scenario.frames.find((entry) => entry.id === frameId)!
    const other = frame.choices.find((choice) => choice.plausibility !== 'best')!
    fireEvent.click(
      document.querySelector(`[data-scenario-frame="${frame.id}"] input[value="${other.id}"]`)!,
    )
    fireEvent.click(document.querySelector('[data-scenario-decide]')!)
    expect(document.querySelector('[data-bronch-scenario] [data-scenario-done]')).toBeNull()
    expect(nowPrimary()).toBeEnabled()
    expect(revealToggle()).toHaveTextContent('Show the reasoning')
    clickPrimary()
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('opens a report’s way on once every field has a statement, refused or held', async () => {
    requireEachStep()
    const { lesson, step } = await openStep('describe-findings', 'report')
    if (step.interaction.kind !== 'report') throw new Error('not a report')
    expect(skipControl()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(revealToggle()).toBeNull()
    const fields = step.interaction.report.fields
    const refusable = fields.find((field) => field.options.some((option) => !option.supported))!
    for (const field of fields) {
      expect(nowPrimary()).toBeDisabled()
      chooseReportOption(step, field.id, field.id !== refusable.id)
    }
    expect(document.querySelector('[data-report-verdict="refused"]')).not.toBeNull()
    expect(nowPrimary()).toBeEnabled()
    expect(revealToggle()).toHaveTextContent('Show what the evidence supports')
    clickPrimary()
    await settle()
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('keeps a scope step’s own gate, with no way round it', async () => {
    requireEachStep()
    const { lesson, step } = await openStep('right-side', 'scope-task')
    expect(skipControl()).toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(document.querySelector('[data-now-disabled-reason]')?.textContent).toBe(
      'Continue opens once the goals are met.',
    )
    expect(notice()).toHaveTextContent(NOTICE)
    await completeCourseStep(lesson, step)
    expect(currentStepId()).toBe(lesson.steps[lesson.steps.indexOf(step) + 1].id)
  })

  it('reports a section finished with every step attempted as complete, wrong answers included', async () => {
    requireEachStep()
    const { lesson } = await mountSection('ventilated-patient')
    for (let guard = 0; guard <= lesson.steps.length; guard++) {
      if (document.querySelector('[data-section-completion]')) break
      expect(skipControl()).toBeNull()
      const step = lesson.steps.find((candidate) => candidate.id === currentStepId())!
      if (step.interaction.kind === 'prediction') {
        // Every question answered with a distractor.
        commitById(otherChoiceId(step))
        clickPrimary()
        await settle()
      } else await completeCourseStep(lesson, step)
    }
    expect(document.querySelector('[data-section-completion]')).not.toBeNull()
    expect(document.querySelector('[data-completion-moved-past]')).toBeNull()
    const outcome = readUnitOutcomes(MODULE_ID)['ventilated-patient']
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
    expect(Object.keys(readUnitOutcomes(MODULE_ID))).toEqual(['ventilated-patient'])
    expect(window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|score|choice/i,
    )
  })

  it('counts the steps done before leaving when the section is returned to at a saved place', async () => {
    requireEachStep()
    const { lesson } = await mountSection('ventilated-patient')
    const resumeAt = lesson.steps[lesson.predictionStepIndex + 1]
    await reachCourseStep(lesson, resumeAt)
    cleanup()
    await mountSection('ventilated-patient')
    await settle()
    expect(currentStepId()).toBe(resumeAt.id)
    await reachCourseStep(lesson, lesson.steps.at(-1)!)
    await completeCourseStep(lesson, lesson.steps.at(-1)!)
    expect(document.querySelector('[data-section-completion]')).not.toBeNull()
    // Every step was done, some on the first visit and the rest on the second.
    const outcome = readUnitOutcomes(MODULE_ID)['ventilated-patient']
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
  })
})

describe('what counts as an attempt', () => {
  function run(lesson: BronchStageLesson, actions: readonly BronchStageAction[]) {
    const reducer = bronchStageReducer(lesson)
    return actions.reduce<BronchStageSession>(reducer, emptyBronchStageSession())
  }

  it('is an answer of any kind, and is what CONFIRM_ATTEMPTED asks for', () => {
    const lesson = bronchStageLesson('sedation-and-monitoring')
    const index = lesson.steps.findIndex((step) => step.interaction.kind === 'ledger')
    const step = lesson.steps[index]
    if (step.interaction.kind !== 'ledger') throw new Error('not a ledger')
    const before = Array.from({ length: index }, (_, past) => ({
      type: 'SKIP_PAST' as const,
      index: past,
    }))
    const untouched = run(lesson, before)
    expect(stepAttempted(lesson, step, index, untouched)).toBe(false)
    // Moving on by the required way is refused while nothing has been answered.
    expect(run(lesson, [...before, { type: 'CONFIRM_ATTEMPTED', index }])).toEqual(untouched)

    const other = step.interaction.ledger.totalChoices.find(
      (choice) => choice.plausibility !== 'best',
    )!
    const answered = run(lesson, [
      ...before,
      {
        type: 'LEDGER_TOTAL',
        stepId: step.id,
        choiceId: other.id,
        plausibility: other.plausibility,
      },
    ])
    expect(stepAttempted(lesson, step, index, answered)).toBe(true)
    // The existing way on still asks for the keyed statement; the required way does not.
    expect(
      bronchStageReducer(lesson)(answered, { type: 'CONFIRM_THROUGH', index }).commitments
        .confirmed,
    ).toBe(index - 1)
    const moved = bronchStageReducer(lesson)(answered, { type: 'CONFIRM_ATTEMPTED', index })
    expect(moved.commitments.confirmed).toBe(index)
    expect(moved.commitments.performedIds).toContain(step.id)
  })

  it('counts reading steps as done when shown, and every other step by the learner’s own attempt', () => {
    const lesson = bronchStageLesson('ventilated-patient')
    const everyStep = lesson.steps.map((_, index) => ({ type: 'SKIP_PAST' as const, index }))
    const left = run(lesson, [...everyStep, { type: 'FINISH' }])
    const activities = lesson.steps.filter(
      (step) => step.interaction.kind !== 'read' && step.interaction.kind !== 'explain',
    ).length
    expect(undoneStepCount(lesson, left)).toBe(activities)
    // A wrong answer to the question is a done step.
    const check = lesson.steps[lesson.predictionStepIndex]
    const answered = run(lesson, [
      ...everyStep.slice(0, lesson.predictionStepIndex),
      { type: 'COMMIT_CHOICE', stepId: check.id, choiceId: otherChoiceId(check) },
      ...everyStep.slice(lesson.predictionStepIndex),
      { type: 'FINISH' },
    ])
    expect(undoneStepCount(lesson, answered)).toBe(activities - 1)
    // Screens before the place the section opened at were not reached in this run.
    expect(undoneStepCount(lesson, answered, 2)).toBeGreaterThanOrEqual(2)
    expect(undoneStepCount(lesson, left, lesson.steps.length)).toBe(lesson.steps.length)
  })

  it('counts a step done on an earlier visit, so a section returned to can still be complete', () => {
    const lesson = bronchStageLesson('ventilated-patient')
    const everyStep = lesson.steps.map((_, index) => ({ type: 'SKIP_PAST' as const, index }))
    const left = run(lesson, [...everyStep, { type: 'FINISH' }])
    const firstTwo = new Set(lesson.steps.slice(0, 2).map((step) => step.id))
    // Opened at the third screen: the first two were not reached in this run.
    const withoutEarlier = undoneStepCount(lesson, left, 2)
    expect(undoneStepCount(lesson, left, 2, firstTwo)).toBe(withoutEarlier - 2)
    // Every step done earlier: nothing is left undone, however this run went.
    const all = new Set(lesson.steps.map((step) => step.id))
    expect(undoneStepCount(lesson, left, lesson.steps.length, all)).toBe(0)
    // The ids handed to the learning record are steps, and only the ones done in this run.
    expect(doneStepIds(lesson, left, 2).every((id) => !firstTwo.has(id))).toBe(true)
    expect(doneStepIds(lesson, left).every((id) => all.has(id))).toBe(true)
  })
})

describe('cases outside the sections', () => {
  const practice = bronchMicroCasesInPathwayOrder()[0]

  it('offer the explanation before an answer by default', () => {
    render(<BronchCaseActivity caseId={practice.id} />)
    expect(screen.getByRole('button', { name: 'Show the explanation' })).toBeInTheDocument()
    cleanup()
    render(<BronchIntegratedCases />)
    expect(screen.getAllByRole('button', { name: 'Show the explanation' }).length).toBeGreaterThan(
      0,
    )
  })

  it('hold the explanation for the learner’s own answer where each step is required', () => {
    requireEachStep()
    render(<BronchCaseActivity caseId={practice.id} />)
    expect(screen.queryByRole('button', { name: 'Show the explanation' })).toBeNull()
    const item = practice.stage.item
    const other = item.choices.find((choice) => !item.correctChoiceIds.includes(choice.id))!
    fireEvent.click(document.querySelector(`[data-prediction-choices] input[value="${other.id}"]`)!)
    fireEvent.click(document.querySelector('[data-now-primary]')!)
    // The feedback, with its explanation, follows the answer whatever it was.
    expect(document.querySelector('[data-case-verdict] [data-answer-verdict]')).not.toBeNull()
    cleanup()
    render(<BronchIntegratedCases />)
    expect(screen.queryByRole('button', { name: 'Show the explanation' })).toBeNull()
  })
})

describe('the hub', () => {
  it('says a step can be skipped by default, and gives the program’s notice in its place when it cannot', () => {
    render(<BronchoscopyFoundationsHub />)
    expect(screen.getByText(/You can skip any question or activity/)).toBeInTheDocument()
    cleanup()
    requireEachStep()
    render(<BronchoscopyFoundationsHub />)
    expect(screen.queryByText(/You can skip any question or activity/)).toBeNull()
    expect(screen.getByText(new RegExp(NOTICE.slice(0, 40)))).toHaveTextContent(NOTICE)
  })
})
