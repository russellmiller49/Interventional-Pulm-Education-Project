import { act, cleanup, fireEvent, render, within } from '@testing-library/react'
import type { AnchorHTMLAttributes, ReactNode } from 'react'
import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'
import type { EusbObservation } from '@/lib/eus-b-guided-bridge'
import { LessonHost } from '../components/LessonHost'
import type { StageRequest } from '../components/Workbench'
import { lessonById } from '../content/curriculum'
import type { Question } from '../content/types'
import { readProgress } from '../engine/progress'
import { held, marking, shown } from '../testing/observations'

const mockBench: { emit: (observation: EusbObservation) => void } = { emit: () => {} }

jest.mock('../components/Workbench', () => ({
  Workbench: ({
    stage,
    onObservation,
  }: {
    stage: StageRequest
    onObservation: (observation: EusbObservation) => void
  }) => {
    mockBench.emit = onObservation
    return <div data-testid="lab" data-lab={stage.labId} />
  },
}))
jest.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string
    children: ReactNode
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}))

const liver = lessonById('liver')!
const seven = lessonById('station-7')!
const NOTICE = stepRequiredNotice('Test Program')

/** The tasks of a lesson that ask the learner to do something. */
const tasksToDo = (lesson = liver) =>
  lesson.steps.filter((step) => step.kind !== 'brief' && step.kind !== 'debrief').length

beforeEach(() => window.localStorage.clear())
afterEach(cleanup)

function requireEveryStep() {
  syncStepPolicies({ 'eus-b-guided': { policy: 'required', programName: 'Test Program' } })
}

function open(lesson = liver) {
  const view = render(<LessonHost lesson={lesson} />)
  const flow = () => view.container.querySelector('[data-eusb-flow]')!
  const pane = () => within(view.container.querySelector<HTMLElement>('[data-text-pane]')!)
  const primary = () => view.container.querySelector<HTMLButtonElement>('[data-now-primary]')!
  const kind = () => flow().getAttribute('data-step-kind')
  const next = () => fireEvent.click(primary())
  const question = (): Question => {
    const id = flow().getAttribute('data-activity-id')!.split(':')[1]
    const step = lesson.steps.find((entry) => entry.id === id)!
    if (!('question' in step)) throw new Error('not a question task')
    return step.question
  }
  /** Check a response to the question now on the page: the keyed option, or one that is not. */
  const respond = (keyed: boolean) => {
    const choice = question().choices.find((entry) => !!entry.correct === keyed)!
    fireEvent.click(pane().getByLabelText(choice.text))
    fireEvent.click(pane().getByRole('button', { name: 'Check response' }))
  }
  /** Do the task now on the page, whatever kind it is, then move on. */
  const doTask = (keyed = false) => {
    const step = lesson.steps.find(
      (entry) => entry.id === flow().getAttribute('data-activity-id')!.split(':')[1],
    )!
    if (step.kind === 'predict' || step.kind === 'check') respond(keyed)
    if (step.kind === 'lab') act(() => mockBench.emit(held(step.lab)))
    if (step.kind === 'identify') {
      const asked = Array.from(view.container.querySelectorAll('[data-requirement]')).map((item) =>
        item.getAttribute('data-requirement')!.replace('mark-', ''),
      )
      act(() => mockBench.emit(marking(step.lab, asked)))
    }
    next()
  }
  return { ...view, flow, pane, primary, kind, next, respond, doTask }
}

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('a program that asks for every step', () => {
  it('holds the way on from a question until a response is checked, and says why once', () => {
    requireEveryStep()
    const { container, primary, kind, next } = open()
    expect(kind()).toBe('predict')
    // The button keeps its ordinary label; it is not the way past the question.
    expect(primary()).toHaveTextContent('Continue')
    expect(primary()).not.toHaveTextContent('without answering')
    expect(primary()).toBeDisabled()
    const reasons = container.querySelectorAll('[data-now-disabled-reason]')
    expect(reasons).toHaveLength(1)
    expect(reasons[0]).toHaveTextContent(NOTICE)
    expect(primary()).toHaveAttribute('aria-describedby', reasons[0].id)
    next()
    expect(kind()).toBe('predict')
  })

  it('lets the learner go on after a response that is not the keyed one', () => {
    requireEveryStep()
    const { container, primary, kind, respond, next } = open()
    respond(false)
    expect(container.querySelector('[data-answer-verdict]')).not.toBeNull()
    expect(primary()).toBeEnabled()
    expect(container.querySelector('[data-now-disabled-reason]')).toBeNull()
    next()
    expect(kind()).toBe('brief')
  })

  it('keeps the explanation and the retry, and neither of them opens or closes the way on', () => {
    requireEveryStep()
    const { container, pane, primary, respond } = open()
    fireEvent.click(pane().getByRole('button', { name: 'Show explanation' }))
    expect(container.querySelector('[data-explanation-reveal]')).not.toBeNull()
    // Reading the explanation is not a response.
    expect(primary()).toBeDisabled()
    respond(false)
    expect(primary()).toBeEnabled()
    fireEvent.click(pane().getByRole('button', { name: 'Try again' }))
    // The task was attempted in this run; trying again does not close the way on.
    expect(primary()).toBeEnabled()
    expect(primary()).toHaveTextContent('Continue')
    expect(primary()).not.toHaveTextContent('without answering')
  })

  it('does not hold a reading task', () => {
    requireEveryStep()
    const { primary, kind, respond, next } = open()
    respond(true)
    next()
    expect(kind()).toBe('brief')
    expect(primary()).toBeEnabled()
  })

  it('offers no way past a scope task until its list is met, and shows the program’s sentence there', () => {
    requireEveryStep()
    const { container, primary, kind, respond, next } = open()
    respond(true)
    next()
    next()
    expect(kind()).toBe('lab')
    expect(container.querySelector('[data-skip-lab]')).toBeNull()
    const notices = container.querySelectorAll('[data-step-policy-notice]')
    expect(notices).toHaveLength(1)
    expect(notices[0]).toHaveTextContent(NOTICE)
    // The list is still the gate, and the task can still be started again.
    expect(primary()).toBeDisabled()
    expect(container.querySelector('[data-now-disabled-reason]')).toHaveTextContent(
      'To turn this on:',
    )
    expect(container.querySelector('[data-restart-task]')).not.toBeNull()

    act(() => mockBench.emit(held('liver-reach')))
    expect(primary()).toBeEnabled()
    expect(container.querySelector('[data-step-policy-notice]')).toBeNull()
    next()
    expect(kind()).toBe('debrief')
  })

  it('still lets a learner who asked to be shown the view go on', () => {
    requireEveryStep()
    const { primary, kind, respond, next } = open()
    respond(true)
    next()
    next()
    act(() => mockBench.emit(shown('liver-reach')))
    expect(primary()).toBeEnabled()
    expect(primary()).toHaveTextContent('Continue with the view shown')
    next()
    expect(kind()).toBe('debrief')
  })

  it('holds a landmark task the same way', () => {
    requireEveryStep()
    const { container, primary, kind, doTask } = open(seven)
    while (kind() !== 'identify') doTask()
    expect(container.querySelector('[data-skip-lab]')).toBeNull()
    expect(container.querySelector('[data-step-policy-notice]')).toHaveTextContent(NOTICE)
    expect(primary()).toBeDisabled()
    act(() =>
      mockBench.emit(
        marking('station-7-landmarks', ['left_atrium', 'pulmonary_artery', 'station_7']),
      ),
    )
    expect(primary()).toBeEnabled()
  })

  it('lets the outline go back, and forward only as far as the first task not yet done', () => {
    requireEveryStep()
    const { container, kind, respond, next } = open()
    respond(false)
    next()
    next()
    expect(kind()).toBe('lab')
    fireEvent.click(container.querySelector('[data-open-outline]')!)
    const rows = () =>
      Array.from(container.querySelectorAll('[data-outline] li[aria-current="page"] ol > li'))
    // The three tasks reached are links; nothing after the scope task is.
    expect(rows().map((row) => !!row.querySelector('button'))).toEqual(
      liver.steps.map((_, at) => at <= 2),
    )
    fireEvent.click(rows()[0].querySelector('button')!)
    expect(kind()).toBe('predict')
    // Back on the question already answered in this run, the way on is open.
    expect(container.querySelector<HTMLButtonElement>('[data-now-primary]')).toBeEnabled()
  })

  it('keeps the way on open from a scope task already done in this run', () => {
    requireEveryStep()
    const { container, primary, kind, respond, next } = open()
    respond(true)
    next()
    next()
    act(() => mockBench.emit(held('liver-reach')))
    next()
    fireEvent.click(container.querySelector('[data-now-back]')!)
    // The task starts fresh, so its own button waits for the view again.
    expect(kind()).toBe('lab')
    expect(primary()).toBeDisabled()
    expect(container.querySelector('[data-step-policy-notice]')).toBeNull()
    fireEvent.click(container.querySelector('[data-skip-lab]')!)
    expect(kind()).toBe('debrief')
  })

  it('records the lesson as finished with every task done', () => {
    requireEveryStep()
    const { kind, doTask } = open()
    for (let at = 0; at < liver.steps.length; at += 1) doTask(at % 2 === 0)
    expect(kind()).toBe('finished')
    expect(readProgress().progress.reviewedLessonIds).toEqual(['liver'])
    const outcome = readUnitOutcomes('eus-b-guided').liver
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
  })

  it('takes effect in a lesson that is already open', () => {
    const { container, primary } = open()
    expect(primary()).toHaveTextContent('Continue without answering')
    act(() => requireEveryStep())
    expect(primary()).toBeDisabled()
    expect(primary()).not.toHaveTextContent('without answering')
    expect(container.querySelector('[data-now-disabled-reason]')).toHaveTextContent(NOTICE)
  })
})

describe('the default, with no program asking for every step', () => {
  it('still offers the way on without answering and without finishing', () => {
    const { container, primary, kind, next } = open()
    expect(primary()).toHaveTextContent('Continue without answering')
    expect(primary()).toBeEnabled()
    expect(container.querySelector('[data-now-disabled-reason]')).toBeNull()
    next()
    next()
    expect(kind()).toBe('lab')
    expect(container.querySelector('[data-skip-lab]')).toHaveTextContent(
      'Continue without finishing',
    )
    expect(container.querySelector('[data-step-policy-notice]')).toBeNull()
    expect(container).not.toHaveTextContent('asks you to complete each step')
  })

  it('records a lesson gone through without doing its tasks as finished, with each one counted', () => {
    const { container, kind, next } = open()
    for (let at = 0; at < liver.steps.length; at += 1) {
      const skip = container.querySelector('[data-skip-lab]')
      if (skip) fireEvent.click(skip)
      else next()
    }
    expect(kind()).toBe('finished')
    const outcome = readUnitOutcomes('eus-b-guided').liver
    expect(outcome.lastUndoneSteps).toBe(tasksToDo())
    expect(outcome.lastUndoneSteps).toBeGreaterThan(0)
    expect(outcome.completedAt).toBeUndefined()
  })

  it('counts only the tasks left undone, whichever response was checked', () => {
    const { container, kind, next, respond } = open()
    // The first question is answered, with an option that is not the keyed one; the rest is passed.
    respond(false)
    for (let at = 0; at < liver.steps.length; at += 1) {
      const skip = container.querySelector('[data-skip-lab]')
      if (skip) fireEvent.click(skip)
      else next()
    }
    expect(kind()).toBe('finished')
    expect(readUnitOutcomes('eus-b-guided').liver.lastUndoneSteps).toBe(tasksToDo() - 1)
  })

  it('counts a scope task as done once its list was met, and stores nothing about responses', () => {
    const { kind, doTask } = open()
    for (let at = 0; at < liver.steps.length; at += 1) doTask(false)
    expect(kind()).toBe('finished')
    expect(readUnitOutcomes('eus-b-guided').liver.lastUndoneSteps).toBe(0)
    const stored = window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY) ?? ''
    expect(stored).not.toMatch(/answer|correct|score|choice|selected|held/i)
  })
})
