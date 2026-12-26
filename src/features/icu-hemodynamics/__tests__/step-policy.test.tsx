import { act, cleanup, fireEvent, screen } from '@testing-library/react'

import {
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
  UNIT_OUTCOMES_STORAGE_KEY,
} from '@/features/lms/step-policy'

import { hemodynamicsStoryProblemsFor } from '../content/storyProblems'
import {
  clickPrimary,
  control,
  currentStepId,
  identifyComponents,
  installDom,
  leaveTask,
  mountSection,
  nowPrimary,
  nowStatus,
  setLevel,
  skipCase,
  skipCaseButton,
} from '../test-support/stageHarness'

/*
 * The step policy on the hemodynamics stage (owner decision 2026-11-29).
 *
 * Open is the default and is what every other suite in this folder exercises. These cases switch
 * the module to `required` the way the shell does, through the cached policy in localStorage, and
 * read the result off the rendered stage: no "continue without", no reveal before the learner's own
 * answer, no task opened ahead of an undone one, and a way on that waits for the task to be
 * attempted, never for the keyed answer. Both policies report the finished section.
 */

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

const MODULE_ID = 'icu-hemodynamics'
const NOTICE = stepRequiredNotice('Test Program')

// Unit outcomes are written where the rebuilt interface is showing, or where every step is required.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

beforeEach(() => {
  localStorage.clear()
  jest.useFakeTimers()
  installDom()
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }) as never
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

function requireEveryStep() {
  act(() => {
    syncStepPolicies({ [MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
  })
}

function rows(): HTMLButtonElement[] {
  return [...document.querySelectorAll<HTMLButtonElement>('[data-step-list] button')]
}

function notices(): string[] {
  return [...document.querySelectorAll('[data-step-policy-notice]')].map(
    (node) => node.textContent ?? '',
  )
}

function disabledReason(): string {
  return document.querySelector('[data-now-disabled-reason]')?.textContent ?? ''
}

function questionAction(name: 'check' | 'hint-toggle' | 'explanation-toggle' | 'try-again') {
  return document.querySelector<HTMLButtonElement>(`[data-now-card] [data-question-${name}]`)
}

/** Check the first listed option, whichever it is: an attempt, with no regard to the key. */
function checkFirstOption() {
  fireEvent.click(document.querySelector<HTMLInputElement>('[data-prediction-choices] input')!)
  fireEvent.click(questionAction('check')!)
}

function answerStories() {
  for (const story of document.querySelectorAll<HTMLElement>('[data-story]')) {
    fireEvent.click(story.querySelector<HTMLInputElement>('input[type="radio"]')!)
    fireEvent.click(
      [...story.querySelectorAll('button')].find(
        (button) => button.textContent === 'Check, then watch the move',
      )!,
    )
  }
}

describe('the default policy', () => {
  it('still offers every way past a task', () => {
    const { lesson } = mountSection('pressure-system')

    expect(document.querySelector('[data-skip-task]')).toHaveTextContent(
      'Continue without finishing the walk',
    )
    expect(rows().filter((row) => row.disabled)).toHaveLength(1)
    expect(document.querySelector('[data-step-list]')?.closest('details')).toHaveTextContent(
      'Tasks in this section · open any task',
    )
    fireEvent.click(rows()[lesson.predictionStepIndex])
    expect(nowPrimary()).toHaveTextContent('Continue without answering')
    expect(nowPrimary()).toBeEnabled()
    expect(questionAction('explanation-toggle')).not.toBeNull()
    fireEvent.click(rows()[lesson.caseStepIndex])
    expect(skipCaseButton()).not.toBeNull()
    expect(notices()).toEqual([])
  })

  it('reports a section left task by task with the tasks that were not done', () => {
    const { lesson } = mountSection('why-measure')
    let guard = 20
    while (!document.querySelector('[data-stage-completion]') && guard-- > 0) leaveTask()

    // The two readings were shown; the two questions and the sort were not answered, and the
    // Explain task counts only if it has no story problem left unanswered.
    const stories = hemodynamicsStoryProblemsFor('why-measure').length
    const outcome = readUnitOutcomes(MODULE_ID)['why-measure']
    expect(lesson.steps).toHaveLength(6)
    expect(outcome.lastUndoneSteps).toBe(stories > 0 ? 4 : 3)
    expect(outcome.completedAt).toBeUndefined()
    expect(localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(/answer|correct|choice/i)
  })

  it('reports a skipped case as a step left undone', () => {
    const { lesson } = mountSection('pressure-system')
    fireEvent.click(rows()[lesson.caseStepIndex])
    skipCase()

    const outcome = readUnitOutcomes(MODULE_ID)['pressure-system']
    expect(outcome.lastUndoneSteps).toBeGreaterThanOrEqual(lesson.steps.length - 1)
    expect(outcome.completedAt).toBeUndefined()
  })
})

describe('every step required', () => {
  it('holds each task of a section until it is attempted, and reports it complete', () => {
    requireEveryStep()
    const { lesson } = mountSection('why-measure')
    const stepId = (index: number) => lesson.steps[index].id

    // A reading is done once it is shown: the next task opens, the ones after it do not.
    expect(nowPrimary()).toBeEnabled()
    expect(rows()[1]).toBeEnabled()
    expect(
      rows()
        .slice(2)
        .every((row) => row.disabled),
    ).toBe(true)
    expect(document.querySelector('[data-step-list]')?.closest('details')).not.toHaveTextContent(
      'open any task',
    )
    fireEvent.click(rows()[5])
    expect(currentStepId()).toBe(stepId(0))
    clickPrimary()

    // A question: no way on, no explanation in place of an answer, the hint still offered.
    expect(currentStepId()).toBe(stepId(1))
    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).not.toHaveTextContent('without')
    expect(nowPrimary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(questionAction('explanation-toggle')).toBeNull()
    expect(questionAction('hint-toggle')).not.toBeNull()
    expect(document.querySelector('[data-question-optional]')).toBeNull()
    expect(nowStatus()).not.toMatch(/optional/i)
    fireEvent.click(nowPrimary()!)
    expect(currentStepId()).toBe(stepId(1))

    // Any checked answer opens the way, keyed or not; Try again closes it again until one is in.
    const item = lesson.steps[1].interaction
    if (item.kind !== 'prediction') throw new Error('Expected the section question')
    const unkeyed = item.item.choices.find(
      (choice) => !item.item.correctChoiceIds.includes(choice.id),
    )!
    fireEvent.click(screen.getByRole('radio', { name: unkeyed.label }))
    fireEvent.click(questionAction('check')!)
    expect(nowPrimary()).toBeEnabled()
    expect(questionAction('try-again')).not.toBeNull()
    // Back is always open.
    expect(rows()[0]).toBeEnabled()
    clickPrimary()
    clickPrimary()

    // The sort: the worked sort is not shown in place of the learner's own placements.
    expect(currentStepId()).toBe(stepId(3))
    expect(nowPrimary()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Show the worked sort' })).toBeNull()
    const firstRow = document.querySelector<HTMLSelectElement>('[data-sort-row] select')!
    fireEvent.change(firstRow, { target: { value: firstRow.options[1].value } })
    fireEvent.click(screen.getByRole('button', { name: 'Check placements' }))
    expect(nowPrimary()).toBeEnabled()
    clickPrimary()

    // The Explain task waits for its story problems, where the section has them.
    expect(currentStepId()).toBe(stepId(4))
    if (document.querySelector('[data-story]')) {
      expect(nowPrimary()).toBeDisabled()
      expect(screen.queryByRole('button', { name: 'Show what happens' })).toBeNull()
      answerStories()
    }
    clickPrimary()

    // The last task finishes the section only once it has been attempted.
    expect(currentStepId()).toBe(stepId(5))
    expect(nowPrimary()).toHaveTextContent('Finish the section')
    expect(nowPrimary()).toBeDisabled()
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    checkFirstOption()
    clickPrimary()

    expect(screen.getByRole('heading', { name: 'Section finished' })).toBeInTheDocument()
    const outcome = readUnitOutcomes(MODULE_ID)['why-measure']
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toEqual(expect.any(String))
  })

  it('takes the walk to its end, and waits for the actions of a simulator task', () => {
    const { lesson } = mountSection('pressure-system')
    requireEveryStep()

    // The walk: its skip is gone and the policy's sentence stands in its place, once.
    expect(document.querySelector('[data-skip-task]')).toBeNull()
    expect(notices()).toEqual([NOTICE])
    expect(
      rows()
        .slice(1)
        .every((row) => row.disabled),
    ).toBe(true)
    clickPrimary()
    expect(nowStatus()).toMatch(/Every stop visited/)
    expect(nowPrimary()).toBeEnabled()

    // A simulator task, reached the default way and then held: the sentence is the reason.
    act(() => syncStepPolicies({}))
    fireEvent.click(rows()[lesson.predictionStepIndex + 1])
    requireEveryStep()
    expect(nowPrimary()).toHaveTextContent('Continue')
    expect(nowPrimary()).not.toHaveTextContent('without')
    expect(nowPrimary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(nowStatus()).not.toMatch(/optional/i)
    // The simulator's own controls do not read the policy.
    expect(control('zero')).toBeEnabled()
    setLevel(0)
    fireEvent.click(control('zero'))
    expect(nowPrimary()).toBeEnabled()
    clickPrimary()
    expect(currentStepId()).toBe(lesson.steps[lesson.predictionStepIndex + 2].id)
  })

  it('does not skip the case, and leaving it early leaves it still to do', () => {
    const { lesson } = mountSection('pressure-system')
    fireEvent.click(rows()[lesson.caseStepIndex])
    requireEveryStep()

    expect(skipCaseButton()).toBeNull()
    expect(nowStatus()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(nowPrimary()).toHaveTextContent('Start the case')
    clickPrimary()
    act(() => {
      jest.advanceTimersByTime(50)
    })
    fireEvent.click(screen.getByRole('button', { name: 'Exit case' }))

    expect(document.querySelector('[data-stage-completion]')).toBeNull()
    expect(currentStepId()).toBe(lesson.steps[lesson.caseStepIndex].id)
    expect(nowPrimary()).toHaveTextContent('Run the case again')
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
  })

  it('waits for one checked answer in a practice, and shows no component before it', () => {
    const { lesson } = mountSection('waveform-components')
    clickPrimary()
    requireEveryStep()

    expect(currentStepId()).toBe(lesson.steps[1].id)
    expect(lesson.steps[1].interaction.kind).toBe('component-identification')
    expect(nowPrimary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(nowStatus()).not.toMatch(/optional/i)
    expect(screen.queryByRole('button', { name: 'Show this component' })).toBeNull()
    identifyComponents('guided')
    expect(nowPrimary()).toBeEnabled()
  })
})
