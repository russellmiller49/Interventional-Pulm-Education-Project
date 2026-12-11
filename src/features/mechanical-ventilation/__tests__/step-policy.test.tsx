import type { AnchorHTMLAttributes, ReactNode } from 'react'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'

import {
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
  UNIT_OUTCOMES_STORAGE_KEY,
} from '@/features/lms/step-policy'

import { VentilationStageHost } from '../components/stage/VentilationStageHost'
import { ventilationSectionCase } from '../content/sectionCases'
import { ventilationPresentedStepIndexes, ventilationStageLesson } from '../content/stageLessons'
import { VENTILATION_SELF_PACED_KEY } from '../engine/selfPacedProgress'
import {
  nowPrimary,
  nowPrimaryLabel,
  pressPrimary,
  setConsoleControl,
} from '../test-support/stageHost'

/*
 * The step policy on the Learn stage (owner decision 2026-11-29).
 *
 * Open is the default and is what every other suite in this folder exercises. These cases switch
 * the module to `required` the way the shell does, through the cached policy in localStorage, and
 * read the result off the rendered section: no Skip the case, no explanation in place of the
 * learner's own choice, no task opened ahead of an undone one, and a Continue that waits for the
 * task to be attempted, never for the keyed choice. Both policies report the finished section.
 */

jest.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...props
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string | { pathname: string }
    children: ReactNode
  }) => (
    <a href={typeof href === 'string' ? href : href.pathname} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/mechanical-ventilation/learn',
}))

const MODULE_ID = 'mechanical-ventilation'
const NOTICE = stepRequiredNotice('Test Program')

// Unit outcomes are written where the rebuilt interface is showing, or where every step is required.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

beforeEach(() => {
  localStorage.clear()
  jest.useFakeTimers()
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: jest.fn(),
  })
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

const boot = () => act(() => jest.advanceTimersByTime(10))

function requireEveryStep() {
  act(() => {
    syncStepPolicies({ [MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
  })
}

function mount(unitId: string) {
  render(<VentilationStageHost unitId={unitId} />)
  boot()
  const lesson = ventilationStageLesson(unitId)
  return { lesson, presented: ventilationPresentedStepIndexes(lesson) }
}

const currentStep = () =>
  document.querySelector('[data-current-step]')?.getAttribute('data-current-step')
const ownRows = () => [
  ...document.querySelectorAll<HTMLButtonElement>(
    '[data-step-list] li:not([data-case-row]) button',
  ),
]
const caseRow = () =>
  document.querySelector<HTMLButtonElement>('[data-step-list] [data-case-row] button')
const notices = () =>
  [...document.querySelectorAll('[data-step-policy-notice]')].map((node) => node.textContent ?? '')
const disabledReason = () => document.querySelector('[data-now-disabled-reason]')?.textContent ?? ''
const nowStatus = () => document.querySelector('[data-now-status]')?.textContent ?? ''
const card = () => document.querySelector<HTMLElement>('[data-now-card]')!
const button = (name: string | RegExp, scope: HTMLElement = document.body) =>
  within(scope).queryByRole<HTMLButtonElement>('button', { name })

function press(target: HTMLElement) {
  act(() => {
    fireEvent.click(target)
  })
  boot()
}

/** Compare the first listed choice of a question: an attempt, with no regard to the key. */
function compareFirstChoice(scope: HTMLElement) {
  fireEvent.click(within(scope).getAllByRole('radio')[0])
  press(within(scope).getByRole('button', { name: 'Compare my choice' }))
}

describe('the default policy', () => {
  it('still offers every way past a task, and reports what was left undone', () => {
    const { presented } = mount('oxygenation-response')

    expect(ownRows().filter((row) => row.disabled)).toHaveLength(1)
    expect(caseRow()).toBeEnabled()
    press(ownRows()[1])
    expect(nowPrimaryLabel()).toBe('Continue')
    expect(nowPrimary()).toBeEnabled()
    expect(button('Show explanation', card())).not.toBeNull()
    expect(notices()).toEqual([])
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})

    press(ownRows().at(-1)!)
    press(button('Skip the case', card())!)

    // The first reading and the last one were opened. Three tasks were not done: the question was
    // left unanswered, the simulator task was never reached, and the case was skipped.
    expect(screen.getByRole('heading', { name: 'Section finished' })).toBeInTheDocument()
    const outcome = readUnitOutcomes(MODULE_ID)['oxygenation-response']
    expect(presented).toHaveLength(4)
    expect(outcome.lastUndoneSteps).toBe(3)
    expect(outcome.completedAt).toBeUndefined()
    expect(localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(/answer|correct|choice/i)
  })

  it('reopens a section at the saved task', () => {
    const { lesson, presented } = mount('oxygenation-response')
    press(ownRows()[2])
    cleanup()
    mount('oxygenation-response')
    expect(currentStep()).toBe(lesson.steps[presented[2]].id)
  })
})

describe('every step required', () => {
  it('holds a question until a choice is compared, and keeps the capture rule as it was', () => {
    requireEveryStep()
    const { lesson, presented } = mount('waveform-anatomy')
    const stepId = (order: number) => lesson.steps[presented[order]].id

    // A reading is done once it is opened: the next task opens, the ones after it do not.
    expect(nowPrimary()).toBeEnabled()
    expect(ownRows()[1]).toBeEnabled()
    expect(
      ownRows()
        .slice(2)
        .every((row) => row.disabled),
    ).toBe(true)
    press(ownRows()[3])
    expect(currentStep()).toBe(stepId(0))
    pressPrimary()
    boot()

    // A question: Continue waits, the explanation is not offered in place of a choice, the hint is.
    expect(currentStep()).toBe(stepId(1))
    expect(nowPrimaryLabel()).toBe('Continue')
    expect(nowPrimary()).toBeDisabled()
    expect(disabledReason()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(button('Show explanation', card())).toBeNull()
    expect(button('Hint', card())).not.toBeNull()
    pressPrimary()
    expect(currentStep()).toBe(stepId(1))

    // Any compared choice opens the way, keyed or not.
    const question = lesson.steps[presented[1]].interaction
    if (question.kind !== 'prediction') throw new Error('Expected the section question')
    const unkeyed = question.item.choices.find(
      (choice) => !question.item.correctChoiceIds.includes(choice.id),
    )!
    fireEvent.click(within(card()).getByRole('radio', { name: unkeyed.label }))
    press(button('Compare my choice', card())!)
    expect(nowPrimary()).toBeEnabled()
    expect(button('Try again', card())).not.toBeNull()
    // Back is always open.
    expect(ownRows()[0]).toBeEnabled()
    pressPrimary()
    boot()

    // The simulator task keeps its own rule: no Continue until the result is captured.
    expect(currentStep()).toBe(stepId(2))
    expect(nowPrimary()).toBeNull()
    expect(ownRows()[3]).toBeDisabled()
    // With no Continue on the card to carry it, the sentence is under the task list, once.
    expect(notices()).toEqual([NOTICE])
    setConsoleControl('peakFlowLMin', 60)
    expect(nowPrimaryLabel()).toMatch(/^Run \d+ s and capture$/)
    pressPrimary()
    expect(nowPrimaryLabel()).toBe('Continue')
    expect(nowPrimary()).toBeEnabled()
    pressPrimary()
    boot()

    // The explanation asks one question about the captured response; it is a step's work too.
    expect(currentStep()).toBe(stepId(3))
    const observation = document.querySelector<HTMLElement>(
      `[data-reinforcement="${stepId(3)}-observation"]`,
    )!
    expect(observation).not.toBeNull()
    expect(nowPrimary()).toBeDisabled()
    expect(button('Show explanation', observation)).toBeNull()
    compareFirstChoice(observation)
    expect(nowPrimary()).toBeEnabled()
  })

  it('opens the section at its first task, whatever place was saved', () => {
    const { lesson, presented } = mount('oxygenation-response')
    press(ownRows()[2])
    expect(JSON.parse(localStorage.getItem(VENTILATION_SELF_PACED_KEY)!).location.step).toBe(
      presented[2],
    )
    cleanup()
    requireEveryStep()
    mount('oxygenation-response')
    expect(currentStep()).toBe(lesson.steps[presented[0]].id)
  })

  it('runs the case to its end before the section is finished, and reports it complete', () => {
    requireEveryStep()
    const { lesson, presented } = mount('oxygenation-response')
    const sectionCase = ventilationSectionCase('oxygenation-response')!
    expect(caseRow()).toBeDisabled()

    pressPrimary()
    boot()
    compareFirstChoice(card())
    pressPrimary()
    boot()
    setConsoleControl('peepCmH2O', 10)
    pressPrimary()
    pressPrimary()
    boot()

    // The last task of the section's own: no Skip the case, and the sentence stands in its place.
    expect(currentStep()).toBe(lesson.steps[presented.at(-1)!].id)
    expect(nowPrimaryLabel()).toBe('Continue to the case')
    expect(nowPrimary()).toBeEnabled()
    expect(button('Skip the case', card())).toBeNull()
    expect(nowStatus()).toBe(NOTICE)
    expect(notices()).toEqual([])
    expect(document.querySelector('[data-section-completion]')).toBeNull()
    pressPrimary()
    boot()

    // In the case: its explanation and its end wait for the learner's own compared choice.
    const caseFlow = () => document.querySelector<HTMLElement>('[data-section-case]')!
    expect(caseFlow()).not.toBeNull()
    expect(button('Show explanation', caseFlow())).toBeNull()
    expect(button(/^Finish the case/, caseFlow())).toBeDisabled()
    expect(notices()).toEqual([NOTICE])

    // Leaving early comes back to a section that is not finished, with the case still to do.
    press(button('Leave the case', caseFlow())!)
    expect(document.querySelector('[data-section-completion]')).toBeNull()
    expect(nowPrimaryLabel()).toBe('Continue to the case')
    expect(readUnitOutcomes(MODULE_ID)).toEqual({})
    pressPrimary()
    boot()

    const mechanism = document.querySelector<HTMLElement>(
      `[data-reinforcement="${sectionCase.caseId}-mechanism"]`,
    )!
    compareFirstChoice(mechanism)
    expect(button(/^Finish the case/, caseFlow())).toBeEnabled()
    press(button(/^Finish the case/, caseFlow())!)

    expect(screen.getByRole('heading', { name: 'Section finished' })).toBeInTheDocument()
    const outcome = readUnitOutcomes(MODULE_ID)['oxygenation-response']
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toEqual(expect.any(String))
  })
})
