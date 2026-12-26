import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { useReducer, type AnchorHTMLAttributes, type ReactNode } from 'react'

import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'

import { BaxterCrrtAssess } from '../components/BaxterCrrtAssess'
import { BaxterCrrtLearn } from '../components/BaxterCrrtLearn'
import { CrrtCasePlayer } from '../components/CrrtCasePlayer'
import { CrrtRapidDrillReview } from '../components/CrrtRapidDrillReview'
import { baxterCrrtCases } from '../content/completeCases'
import { crrtLearnTasks } from '../content/learnTasks'
import { createCrrtLearningSession, crrtLearningSessionReducer } from '../engine/learningSession'

/*
 * The every-step policy (owner decision of 2026-11-29). By default CRRT is as open as the
 * self-paced conversion left it, which the existing suites hold unchanged. These tests cover the
 * one new case, a program that asks its trainees to do each step, and the record of a finished
 * lesson that both cases write.
 */

jest.mock('@/features/critical-care/analytics', () => ({ recordCriticalCareEvent: jest.fn() }))
jest.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  Link: ({
    href,
    children,
    ...rest
  }: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & {
    href: string | { pathname: string; query?: Record<string, string> }
    children: ReactNode
  }) => (
    <a
      href={
        typeof href === 'string'
          ? href
          : `${href.pathname}?${new URLSearchParams(href.query ?? {}).toString()}`
      }
      {...rest}
    >
      {children}
    </a>
  ),
}))

const NOTICE = stepRequiredNotice('Test Program')
const GOALS = 'crrt-indications-modality'
const PRESSURES = 'crrt-circuit-pressures'
const goalsTasks = crrtLearnTasks[GOALS]!

function requireEveryStep() {
  syncStepPolicies({ 'baxter-crrt': { policy: 'required', programName: 'Test Program' } })
}
const button = (name: string | RegExp) => screen.getByRole('button', { name })
const click = (name: string | RegExp) => fireEvent.click(button(name))
const skip = () => screen.queryByRole('button', { name: 'Skip this task' })
const notices = () => document.querySelectorAll('[data-step-policy-notice]')
const taskHeading = (title: string) => screen.getByRole('heading', { level: 2, name: title })
const taskMap = () => screen.getByText(/^Lesson tasks ·/).closest('details')!
const finished = () => !!screen.queryByRole('heading', { name: 'End of this lesson' })
/** Make the modality exercise's four requested selections, then use its own way on. */
function modalities() {
  for (const name of [
    'SCUF Slow continuous ultrafiltration',
    'CVVH Continuous venovenous hemofiltration',
    'CVVHD Continuous venovenous hemodialysis',
    'CVVHDF Continuous venovenous hemodiafiltration',
  ])
    click(name)
  click('Review observations and continue')
}
/** Check an answer to the question on screen: an accepted option, or one that is not. */
function answer(taskIndex: number, accepted: boolean) {
  const choice = goalsTasks[taskIndex].choices!.find((option) => option.correct === accepted)!
  fireEvent.click(screen.getByRole('radio', { name: choice.label }))
  click('Check reasoning')
}

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState({}, '', `/en/baxter-crrt/learn?lesson=${GOALS}`)
})

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('a lesson, when the program asks for every step', () => {
  it('does not hold a reading task', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    expect(button('Continue')).toBeEnabled()
    expect(notices()).toHaveLength(0)
    click('Continue')
    expect(taskHeading(goalsTasks[1].title)).toBeVisible()
  })

  it('offers no Skip on an exercise, keeps its own gate and reason, and says why once', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={PRESSURES} />)
    const group = screen.getByRole('group', { name: 'Task actions' })
    const primary = within(group).getByRole('button', { name: 'Review observations and continue' })
    expect(within(group).getAllByRole('button')).toEqual([primary])
    expect(skip()).toBeNull()
    expect(primary).toBeDisabled()
    expect(notices()).toHaveLength(1)
    expect(notices()[0]).toHaveTextContent(NOTICE)
    // The reason the exercise itself gives is still the first thing the button is described by.
    expect(primary).toHaveAccessibleDescription(
      'Still to select, in order: Patient access, Pre-pump segment, Blood pump, Filter, Return segment, Patient return. ' +
        NOTICE,
    )
    for (const name of [
      'Patient access',
      'Pre-pump segment',
      'Blood pump',
      'Filter',
      'Return segment',
      'Patient return',
    ])
      click(name)
    expect(primary).toBeEnabled()
    expect(notices()).toHaveLength(0)
    fireEvent.click(primary)
    expect(taskHeading(crrtLearnTasks[PRESSURES]![1].title)).toBeVisible()
  })

  it('offers no Skip on a question until an answer is checked, whichever answer it is', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    click('Continue')
    click('Continue')
    modalities()
    const question = screen.getByRole('region', { name: 'Application check' })
    // Not described as optional, and with no way past it.
    expect(within(question).getByRole('heading', { name: 'Application check' })).toBeVisible()
    expect(question).not.toHaveTextContent(/optional|or skip/i)
    expect(document.querySelector('[data-now-card]')).not.toHaveTextContent('optional try')
    expect(
      within(question)
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Show worked explanation', 'Check reasoning'])
    expect(notices()).toHaveLength(1)
    expect(within(question).getByText(NOTICE)).toBeVisible()

    // The worked explanation stays, and reading it is not an answer.
    click('Show worked explanation')
    expect(screen.getByText('Worked explanation · no answer recorded.')).toBeVisible()
    expect(skip()).toBeNull()

    answer(3, false)
    expect(screen.getByRole('status')).toHaveTextContent('Your choice is not the accepted answer')
    expect(notices()).toHaveLength(0)
    // Trying again after an attempt brings the ordinary row back: the step was attempted.
    click('Try again')
    expect(skip()).not.toBeNull()
    answer(3, false)
    click('Review feedback and continue')
    expect(taskHeading(goalsTasks[4].title)).toBeVisible()
    expect(skip()).toBeNull()
  })

  it('offers no Skip on an exercise with its own check until that check has been used', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={PRESSURES} />)
    // Open the lesson, then turn the policy on at the pressure lab so the test can get there.
    act(() => syncStepPolicies({}))
    for (let step = 0; step < 3; step++) fireEvent.click(skip()!)
    act(() => requireEveryStep())
    expect(taskHeading(crrtLearnTasks[PRESSURES]![3].title)).toBeVisible()
    expect(skip()).toBeNull()
    const group = screen.getByRole('group', { name: 'Task actions' })
    expect(within(group).queryAllByRole('button')).toEqual([])
    expect(within(group).getByText(NOTICE)).toBeVisible()
    expect(screen.getByRole('group', { name: '3. Prediction' })).toBeInTheDocument()
    // Its explanation is still one press away, and is not a prediction.
    click('Show explanation')
    expect(screen.getByText('Worked example · no prediction recorded.')).toBeVisible()
    expect(skip()).toBeNull()
    expect(button('Review pressure comparison and continue')).toBeDisabled()
  })

  it('lets Lesson tasks go back to any task and ahead only as far as the first one not done', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    const rows = () => within(taskMap()).getAllByRole('button')
    // The first task is reading, so the one after it is open; nothing beyond that is.
    expect(rows().map((row) => row.hasAttribute('disabled'))).toEqual([
      false,
      false,
      true,
      true,
      true,
    ])
    fireEvent.click(rows()[3])
    expect(taskHeading(goalsTasks[0].title)).toBeVisible()
    click('Continue')
    click('Continue')
    // On the exercise, not yet done: it is the furthest the list reaches.
    expect(rows().map((row) => row.hasAttribute('disabled'))).toEqual([
      false,
      false,
      false,
      true,
      true,
    ])
    fireEvent.click(rows()[0])
    expect(taskHeading(goalsTasks[0].title)).toBeVisible()
    fireEvent.click(rows()[2])
    expect(taskHeading(goalsTasks[2].title)).toBeVisible()
  })

  it('records the finished lesson, with every task done, under the lesson’s own id', () => {
    requireEveryStep()
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    click('Continue')
    click('Continue')
    modalities()
    answer(3, false)
    click('Review feedback and continue')
    expect(readUnitOutcomes('baxter-crrt')).toEqual({})
    answer(4, true)
    click('Review feedback and continue')
    expect(finished()).toBe(true)
    const outcomes = readUnitOutcomes('baxter-crrt')
    expect(Object.keys(outcomes)).toEqual([GOALS])
    expect(outcomes[GOALS].lastUndoneSteps).toBe(0)
    expect(outcomes[GOALS].completedAt).toBe(outcomes[GOALS].firstFinishedAt)
    expect(window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|score|choice|response|evidence/i,
    )
  })
})

describe('a lesson, by default', () => {
  it('still offers Skip and the optional wording, with no word of a program', () => {
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    click('Continue')
    click('Continue')
    expect(
      within(screen.getByRole('group', { name: 'Task actions' }))
        .getAllByRole('button')
        .map((item) => item.textContent),
    ).toEqual(['Review observations and continue', 'Skip'])
    fireEvent.click(skip()!)
    const question = screen.getByRole('region', { name: 'Application check' })
    expect(
      within(question).getByRole('heading', { name: 'Optional application check' }),
    ).toBeVisible()
    expect(question).toHaveTextContent('you can try again or skip')
    expect(document.querySelector('[data-now-card]')).toHaveTextContent('Apply · optional try')
    expect(skip()).not.toBeNull()
    expect(notices()).toHaveLength(0)
    expect(
      within(taskMap())
        .getAllByRole('button')
        .some((row) => row.hasAttribute('disabled')),
    ).toBe(false)
    expect(document.body).not.toHaveTextContent('asks you to complete each step')
  })

  it('records a lesson gone through without its exercises as finished, with each one counted', () => {
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    click('Continue')
    click('Continue')
    for (let step = 0; step < 3; step++) fireEvent.click(skip()!)
    expect(finished()).toBe(true)
    const outcome = readUnitOutcomes('baxter-crrt')[GOALS]
    // Two reading tasks were shown; the exercise and both questions were passed over.
    expect(outcome.lastUndoneSteps).toBe(3)
    expect(outcome.completedAt).toBeUndefined()
  })

  it('counts a task as done once it was attempted, whichever answer was checked', () => {
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    click('Continue')
    click('Continue')
    fireEvent.click(skip()!)
    answer(3, false)
    click('Review feedback and continue')
    fireEvent.click(skip()!)
    expect(finished()).toBe(true)
    expect(readUnitOutcomes('baxter-crrt')[GOALS].lastUndoneSteps).toBe(2)
  })

  it('counts a task jumped over from Lesson tasks as not done', () => {
    render(<BaxterCrrtLearn initialLessonId={GOALS} />)
    // Straight to the last question: the four tasks before it were never done or shown.
    fireEvent.click(within(taskMap()).getAllByRole('button')[4])
    answer(4, true)
    click('Review feedback and continue')
    expect(finished()).toBe(true)
    // The first reading task was on screen at the start; the other three were not reached.
    expect(readUnitOutcomes('baxter-crrt')[GOALS].lastUndoneSteps).toBe(3)
  })
})

describe('a case, when the program asks for every step', () => {
  function Player() {
    const [session, dispatch] = useReducer(
      crrtLearningSessionReducer,
      {
        caseDefinition: baxterCrrtCases.find((item) => item.id === 'CRRT-01')!,
        experience: 'practice' as const,
        roleLens: 'integrated' as const,
        attempt: 1,
        deviceId: 'prismax-aw8035-2xx' as const,
      },
      createCrrtLearningSession,
    )
    return (
      <CrrtCasePlayer
        session={session}
        dispatch={dispatch}
        onRoleChange={() => {}}
        onReset={() => dispatch({ type: 'RESET' })}
      />
    )
  }
  const debriefButton = () => button('End run and review debrief')

  it('holds the debrief until the run has a recorded action, then opens it', () => {
    requireEveryStep()
    render(<Player />)
    expect(debriefButton()).toBeDisabled()
    expect(notices()).toHaveLength(1)
    expect(debriefButton()).toHaveAccessibleDescription(NOTICE)
    // The worked plan and the hints stay, and neither is a run.
    click('Explain this case')
    expect(screen.getByRole('region', { name: 'Worked example' })).toBeVisible()
    click('Reveal hint 1')
    expect(debriefButton()).toBeDisabled()
    click('+5 min')
    expect(debriefButton()).toBeEnabled()
    expect(notices()).toHaveLength(0)
    fireEvent.click(debriefButton())
    expect(screen.getByText(/^Debrief opened · \d+ recorded events? in this run$/)).toBeVisible()
    // A case is not a lesson: nothing is recorded for it.
    expect(readUnitOutcomes('baxter-crrt')).toEqual({})
  })

  it('by default opens the debrief with no run, as before', () => {
    render(<Player />)
    expect(debriefButton()).toBeEnabled()
    expect(notices()).toHaveLength(0)
    fireEvent.click(debriefButton())
    expect(screen.getByText('Debrief opened · no run performed')).toBeVisible()
  })

  it('does not describe the challenge as something to continue past', () => {
    requireEveryStep()
    render(<BaxterCrrtAssess />)
    const rules = screen.getByText('Challenge flow').closest('div')!
    expect(rules).toHaveTextContent('Use hints, or explore the simulation.')
    expect(rules).not.toHaveTextContent('continue without answering')
  })
})

describe('a safety drill, when the program asks for every step', () => {
  it('opens the worked example on a checked response, and not before', () => {
    requireEveryStep()
    render(<CrrtRapidDrillReview />)
    expect(screen.queryByRole('button', { name: 'Show worked safety example' })).toBeNull()
    expect(notices()).toHaveLength(1)
    expect(notices()[0]).toHaveTextContent(NOTICE)
    expect(screen.getByTestId('crrt-rapid-drill-review')).not.toHaveTextContent(
      /optional try|open the worked/i,
    )
    fireEvent.click(screen.getAllByRole('radio')[0])
    click('Check this response')
    expect(screen.getByRole('heading', { name: 'Worked safety example' })).toBeVisible()
    expect(notices()).toHaveLength(0)
  })

  it('by default still offers the worked example first', () => {
    render(<CrrtRapidDrillReview />)
    expect(button('Show worked safety example')).toBeEnabled()
    expect(screen.getByTestId('crrt-rapid-drill-review')).toHaveTextContent(
      'Optional try: choose a response and check it, or open the worked safety example first.',
    )
    expect(notices()).toHaveLength(0)
  })
})
