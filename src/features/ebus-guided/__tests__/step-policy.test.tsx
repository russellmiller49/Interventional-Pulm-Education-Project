import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'
import type { EbusObservation } from '@/lib/ebus-guided-bridge'
import { CasePlayer } from '../components/CasePlayer'
import { ChapterReviewPage } from '../components/ChapterReviewPage'
import { LessonHost } from '../components/LessonHost'
import { FINAL_CASES } from '../content/cases'
import { chapterReview } from '../content/chapter-reviews'
import { LESSONS, partsOf } from '../content/curriculum'
import { READING_ITEMS } from '../content/node-features'
import { activitiesForLesson } from '../content/stage'
import type { Lab, Lesson, Question } from '../content/types'
import { readProgress } from '../engine/selfPacedProgress'
import { acquired } from '../testing/linked-fixture'

jest.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/ebus-guided/learn',
}))
jest.mock('../components/Workbench', () => ({
  Workbench: ({
    onObservation,
    lab,
    sessionId,
  }: {
    onObservation: (value: EbusObservation) => void
    lab: Lab
    sessionId: string
  }) => (
    <section data-mock-workbench>
      {lab.linkedLesson && (
        <button
          onClick={() => {
            const image = acquired(lab.linkedLesson!, lab.linkedVariant)
            onObservation({
              ...image,
              linked: { ...image.linked!, source: { ...image.linked!.source!, sessionId } },
            })
          }}
        >
          Render changed scan
        </button>
      )}
      <button
        onClick={() => {
          const image = acquired(lab.linkedLesson!, lab.linkedVariant)
          onObservation({ ...image, frameReady: false })
        }}
      >
        Lose the frame
      </button>
    </section>
  ),
}))
jest.mock('../components/DecisionImage', () => ({
  DecisionImage: ({ station }: { station: string }) => <figure data-mock-case-images={station} />,
}))

/*
 * The every-step policy (owner decision of 2026-11-29). By default the course is as open as it has
 * been since EBUS-01, which `lesson.test.tsx` and the other suites hold unchanged. These tests
 * cover the one new case: a program that asks its trainees to do each step.
 */
const NOTICE = stepRequiredNotice('Test Program')
const lessonNamed = (id: string) => LESSONS.find((lesson) => lesson.id === id)!
const question = lessonNamed('clinical-question')
const preparation = lessonNamed('preparation')
const stationSeven = lessonNamed('station-seven')
const nodeReading = lessonNamed('node-characterization')

beforeEach(() => {
  localStorage.clear()
  window.matchMedia = jest.fn().mockReturnValue({
    matches: false,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
})
afterEach(cleanup)

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

function requireEveryStep() {
  syncStepPolicies({ 'ebus-guided': { policy: 'required', programName: 'Test Program' } })
}
const primary = () => document.querySelector('[data-now-primary]') as HTMLButtonElement
const next = () => fireEvent.click(primary())
const heading = (name: string) => screen.getByRole('heading', { name })
const finished = () => !!screen.queryByRole('heading', { name: 'Lesson finished' })
const notices = () => document.querySelectorAll('[data-step-policy-notice]')
const noSkipControl = () => {
  expect(screen.queryByRole('button', { name: /without/i })).not.toBeInTheDocument()
  expect(document.querySelector('[data-skip-acquisition]')).toBeNull()
}
/** Check a response to a question on screen: the keyed option, or one that is not. */
function respond(item: Question, keyed: boolean) {
  const choice = item.choices.find((entry) => !!entry.correct === keyed)!
  fireEvent.click(screen.getByLabelText(choice.text))
  fireEvent.click(screen.getByRole('button', { name: 'Check response' }))
}
/** Pair every cue with a response that is not its own, and check: an attempt, not a completion. */
function mismatch(lesson: Lesson) {
  const pairs = lesson.matching!.pairs
  pairs.forEach((pair, index) =>
    fireEvent.change(screen.getByLabelText(pair.cue), {
      target: { value: pairs[(index + 1) % pairs.length].id },
    }),
  )
  fireEvent.click(screen.getByRole('button', { name: 'Check matches' }))
}
/** Place the steps in the order they are offered, which is not the authored order, and check. */
function misorder(lesson: Lesson) {
  const steps = lesson.sequence!.steps
  for (const step of [...steps.slice(1), steps[0]])
    fireEvent.click(screen.getByRole('button', { name: step.text }))
  fireEvent.click(screen.getByRole('button', { name: 'Check sequence' }))
}
/** The questions an activity of this lesson asks, by the activity on screen. */
function checksOnScreen(lesson: Lesson): Question[] {
  const id = document.querySelector('[data-ebus-flow]')!.getAttribute('data-activity-id')
  const activity = activitiesForLesson(lesson).find((entry) => entry.id === id)!
  const unit = partsOf(lesson).find((entry) => entry.id === activity.lessonId) ?? lesson
  return activity.questions.map((slot) => unit[slot])
}

describe('a lesson, when the program asks for every step', () => {
  it('holds the way on from a check until a response is checked, and says why once', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    // The button keeps its ordinary label and weight; it is not a way past the check.
    expect(primary()).toBeDisabled()
    expect(primary()).not.toHaveTextContent('without')
    expect(primary()).toHaveAttribute('data-prominent')
    noSkipControl()
    expect(notices()).toHaveLength(1)
    expect(document.querySelector('[data-advance-note]')).toHaveTextContent(NOTICE)
    next()
    expect(screen.getByText(question.question.prompt)).toBeVisible()
  })

  it('opens the way on after a response that is not the keyed one', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    respond(question.question, false)
    expect(document.querySelector('[data-answer-verdict]')).not.toBeNull()
    expect(primary()).toBeEnabled()
    expect(notices()).toHaveLength(0)
    const first = activitiesForLesson(question)[0]
    next()
    expect(document.querySelector('[data-ebus-flow]')).not.toHaveAttribute(
      'data-activity-id',
      first.id,
    )
  })

  it('keeps the hint, the explanation and the retry, and none of them stands in for a response', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    fireEvent.click(screen.getByRole('button', { name: 'Hint' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show explanation' }))
    expect(document.querySelector('[data-explanation-reveal]')).toHaveTextContent(
      'Shown without an answer',
    )
    expect(primary()).toBeDisabled()
    respond(question.question, false)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    // Attempted once in this session: trying again does not close the way on.
    expect(document.querySelector('[data-answer-verdict]')).toBeNull()
    expect(primary()).toBeEnabled()
    expect(primary()).not.toHaveTextContent('without')
  })

  it('does not hold a reading step', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    respond(question.question, true)
    next()
    expect(document.querySelector('[data-activity-kind]')).toHaveTextContent('Teaching')
    expect(primary()).toBeEnabled()
    expect(notices()).toHaveLength(0)
  })

  it('holds a matching task until the matches are checked, and offers the answer only after that', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    respond(question.question, true)
    next()
    next()
    expect(heading('State the information needed')).toBeInTheDocument()
    expect(primary()).toBeDisabled()
    expect(primary()).toHaveTextContent(/^Continue$/)
    expect(screen.queryByRole('button', { name: 'Show the matches' })).not.toBeInTheDocument()
    expect(document.querySelector('[data-advance-note]')).toHaveTextContent(NOTICE)
    mismatch(question)
    // Not completed, and it does not have to be: the attempt opens the way on and the answer.
    expect(document.querySelector('[data-matching-state="review"]')).not.toBeNull()
    expect(primary()).toBeEnabled()
    expect(primary()).not.toHaveTextContent('without')
    expect(screen.getByRole('button', { name: 'Show the matches' })).toBeEnabled()
    next()
    expect(document.querySelector('[data-activity-kind]')).not.toHaveTextContent('Guided task')
  })

  it('holds an ordering task the same way', () => {
    requireEveryStep()
    render(<LessonHost lesson={preparation} />)
    respond(preparation.question, false)
    next()
    next()
    expect(document.querySelector('[data-sequence-order]')).not.toBeNull()
    expect(primary()).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Show the sequence' })).not.toBeInTheDocument()
    misorder(preparation)
    expect(primary()).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Show the sequence' })).toBeEnabled()
  })

  it('offers no way past an acquisition, keeps its own gate, and goes on with a real image', () => {
    requireEveryStep()
    render(<LessonHost lesson={stationSeven} />)
    respond(stationSeven.question, false)
    next()
    next()
    next()
    expect(primary()).toHaveTextContent('Continue with this image')
    expect(primary()).toBeDisabled()
    noSkipControl()
    expect(notices()).toHaveLength(1)
    expect(notices()[0]).toHaveTextContent(NOTICE)
    // The sentence that offered the way past it is not shown.
    expect(document.querySelector('[data-acquisition-waiting]')).toHaveTextContent(
      /^Work through the steps below\.$/,
    )
    fireEvent.click(screen.getByText('Render changed scan'))
    expect(primary()).toBeEnabled()
    next()
    expect(heading('Read the acquired window')).toBeInTheDocument()
    expect(document.querySelector('[data-evidence-identity="held"]')).toBeInTheDocument()
  })

  it('says how to get the image back when a check on it cannot be answered, without offering a way past', () => {
    requireEveryStep()
    render(<LessonHost lesson={stationSeven} />)
    respond(stationSeven.question, true)
    next()
    next()
    next()
    fireEvent.click(screen.getByText('Render changed scan'))
    next()
    next()
    fireEvent.click(screen.getByText('Render changed scan'))
    next()
    expect(screen.getByText(stationSeven.transfer.prompt)).toBeVisible()
    fireEvent.click(screen.getByText('Lose the frame'))
    const reason = document.querySelector('[data-question-unavailable]')!
    expect(reason).toHaveTextContent('The held image is unavailable in the current view')
    expect(reason).toHaveTextContent('The explanation stays open.')
    expect(reason).not.toHaveTextContent('continue without answering')
    expect(primary()).toBeDisabled()
    noSkipControl()
    // The existing ways to recover stay: the explanation, and the way back to the acquisition.
    expect(screen.getByRole('button', { name: 'Show explanation' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: /Back to the acquisition/ }))
    expect(primary()).toHaveTextContent('Continue with this image')
    noSkipControl()
  })

  it('lets the outline go back to any task and ahead only as far as the first one not done', () => {
    requireEveryStep()
    render(<LessonHost lesson={question} />)
    const tasks = () =>
      within(screen.getByRole('list', { name: 'Tasks in this lesson' })).getAllByRole('button')
    fireEvent.click(screen.getByRole('button', { name: 'Course outline' }))
    // On an unanswered first check nothing ahead can be opened, and no row offers to jump.
    expect(tasks().map((task) => task.hasAttribute('disabled'))).toEqual([false, true, true, true])
    expect(screen.getByRole('list', { name: 'Tasks in this lesson' })).not.toHaveTextContent(
      'Jump ahead',
    )
    expect(document.querySelector('[data-ebus-outline]')).toHaveTextContent(
      'Jump ahead or revisit any lesson',
    )
    expect(document.querySelector('[data-ebus-outline]')).not.toHaveTextContent('lesson or task')
    fireEvent.click(tasks()[3])
    fireEvent.click(screen.getByRole('button', { name: /Close/ }))
    expect(screen.getByText(question.question.prompt)).toBeVisible()

    respond(question.question, false)
    fireEvent.click(screen.getByRole('button', { name: 'Course outline' }))
    // With the check answered, the next task is open from the outline; the ones after it are not.
    expect(tasks().map((task) => task.hasAttribute('disabled'))).toEqual([false, false, true, true])
    fireEvent.click(tasks()[1])
    expect(document.querySelector('[data-activity-kind]')).toHaveTextContent('Teaching')
    fireEvent.click(screen.getByRole('button', { name: 'Course outline' }))
    expect(tasks()[0]).toHaveTextContent('Review')
    fireEvent.click(tasks()[0])
    expect(screen.getByText('Review · Current activity paused')).toBeVisible()
  })

  it('waits for a response to each of the eight images in the reading task', () => {
    requireEveryStep()
    render(<LessonHost lesson={nodeReading} />)
    let guard = 0
    while (!document.querySelector('[data-node-reading]') && guard++ < 6) {
      for (const item of checksOnScreen(nodeReading)) respond(item, false)
      next()
    }
    expect(document.querySelector('[data-node-reading]')).not.toBeNull()
    expect(primary()).toBeDisabled()
    expect(document.querySelector('[data-advance-note]')).toHaveTextContent(NOTICE)
    READING_ITEMS.forEach((item, index) => {
      expect(primary()).toBeDisabled()
      respond(item.question, index % 2 === 0)
      if (index < READING_ITEMS.length - 1)
        fireEvent.click(document.querySelector('[data-next-image]')!)
    })
    expect(primary()).toBeEnabled()
    expect(notices()).toHaveLength(0)
  })

  it('records the finished lesson, with every step done, under the lesson’s own id', () => {
    requireEveryStep()
    render(<LessonHost lesson={stationSeven} />)
    respond(stationSeven.question, false)
    next()
    next()
    next()
    fireEvent.click(screen.getByText('Render changed scan'))
    next()
    next()
    fireEvent.click(screen.getByText('Render changed scan'))
    next()
    respond(stationSeven.transfer, false)
    next()
    // The record task: the way on waits for its check to run, not for the record to be accepted.
    expect(heading('Record what this window establishes')).toBeInTheDocument()
    expect(primary()).toBeDisabled()
    expect(primary()).toHaveTextContent(/^Finish lesson$/)
    expect(readUnitOutcomes('ebus-guided')).toEqual({})
    fireEvent.click(screen.getByText('Check and save record'))
    expect(screen.queryByText('Record task checked', { exact: false })).not.toBeInTheDocument()
    expect(primary()).toBeEnabled()
    next()
    expect(finished()).toBe(true)
    // The session list still says the record was not completed; the step was attempted.
    expect(document.querySelector('[data-session-summary]')).toHaveTextContent(
      'Record what this window establishes: Task not completed',
    )
    expect(readProgress().progress.reviewedLessonIds).toEqual(['station-seven'])
    const outcomes = readUnitOutcomes('ebus-guided')
    expect(Object.keys(outcomes)).toEqual(['station-seven'])
    expect(outcomes['station-seven'].lastUndoneSteps).toBe(0)
    expect(outcomes['station-seven'].completedAt).toBe(outcomes['station-seven'].firstFinishedAt)
    expect(localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|score|choice|selected|held/i,
    )
  })

  it('counts the steps passed over before the policy took effect, and the ones never reached', () => {
    render(<LessonHost lesson={question} />)
    // Open: the first check and the matching task are passed over.
    expect(primary()).toHaveTextContent('Continue without answering')
    next()
    next()
    expect(primary()).toHaveTextContent('Continue without completing this task')
    next()
    act(() => requireEveryStep())
    expect(primary()).toBeDisabled()
    respond(question.transfer, false)
    expect(primary()).toHaveTextContent(/^Finish lesson$/)
    next()
    expect(finished()).toBe(true)
    const outcome = readUnitOutcomes('ebus-guided')['clinical-question']
    expect(outcome.lastUndoneSteps).toBe(2)
    expect(outcome.completedAt).toBeUndefined()
    cleanup()
    localStorage.clear()

    // Jumped to the last task from the outline while open: the three before it were never reached.
    render(<LessonHost lesson={question} />)
    fireEvent.click(screen.getByRole('button', { name: 'Course outline' }))
    fireEvent.click(
      within(screen.getByRole('list', { name: 'Tasks in this lesson' })).getAllByRole('button')[3],
    )
    act(() => requireEveryStep())
    respond(question.transfer, true)
    next()
    expect(finished()).toBe(true)
    expect(readUnitOutcomes('ebus-guided')['clinical-question'].lastUndoneSteps).toBe(3)
  })
})

describe('a lesson, by default', () => {
  it('still offers each way past a step, with no word of a program', () => {
    render(<LessonHost lesson={stationSeven} />)
    expect(primary()).toHaveTextContent('Continue without answering')
    expect(primary()).toBeEnabled()
    expect(primary()).not.toHaveAttribute('data-prominent')
    next()
    next()
    next()
    expect(screen.getByRole('button', { name: 'Continue without an image' })).toBeEnabled()
    expect(document.querySelector('[data-acquisition-waiting]')).toHaveTextContent(
      'You can also continue without an image',
    )
    expect(notices()).toHaveLength(0)
    expect(document.body).not.toHaveTextContent('asks you to complete each step')
    cleanup()
    render(<LessonHost lesson={question} />)
    next()
    next()
    expect(primary()).toHaveTextContent('Continue without completing this task')
    expect(screen.getByRole('button', { name: 'Show the matches' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Course outline' }))
    const tasks = within(screen.getByRole('list', { name: 'Tasks in this lesson' }))
    expect(tasks.getAllByRole('button').some((task) => task.hasAttribute('disabled'))).toBe(false)
    expect(tasks.getByRole('button', { name: /Jump ahead/ })).toBeEnabled()
  })

  it('records the finished lesson at the learner’s own pace too, with the steps left undone', () => {
    render(<LessonHost lesson={question} />)
    expect(primary()).toHaveTextContent('Continue without answering')
    while (!finished()) next()
    const outcome = readUnitOutcomes('ebus-guided')['clinical-question']
    expect(outcome.lastUndoneSteps).toBeGreaterThan(0)
    expect(outcome.completedAt).toBeUndefined()
  })

  it('writes no learning record for a learner on the current site', () => {
    document.documentElement.removeAttribute('data-interface')
    render(<LessonHost lesson={question} />)
    while (!finished()) next()
    expect(readProgress().progress.reviewedLessonIds).toEqual(['clinical-question'])
    expect(readUnitOutcomes('ebus-guided')).toEqual({})
    expect(localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).toBeNull()
  })
})

describe('a case and a chapter review, when the program asks for every step', () => {
  const item = FINAL_CASES[0]
  const review = chapterReview('anatomy')!

  it('holds each case decision until a response is checked, whichever it is', () => {
    requireEveryStep()
    render(<CasePlayer item={item} kind="integrated" onExit={jest.fn()} />)
    item.questions.forEach((entry, index) => {
      const last = index === item.questions.length - 1
      expect(primary()).toBeDisabled()
      expect(primary()).toHaveTextContent(last ? /^Open debrief$/ : /^Next check$/)
      expect(document.querySelectorAll('[data-now-disabled-reason]')).toHaveLength(1)
      expect(document.querySelector('[data-now-disabled-reason]')).toHaveTextContent(NOTICE)
      expect(screen.queryByRole('button', { name: /without/i })).not.toBeInTheDocument()
      expect(document.body).not.toHaveTextContent('or continue')
      fireEvent.click(screen.getByRole('button', { name: 'Show explanation' }))
      expect(primary()).toBeDisabled()
      respond(entry, index % 2 === 1)
      expect(primary()).toBeEnabled()
      expect(document.querySelector('[data-now-disabled-reason]')).toBeNull()
      next()
    })
    expect(document.querySelector('[data-case-debrief]')).not.toBeNull()
    expect(document.querySelector('[data-case-debrief]')).not.toHaveTextContent(
      'Not answered in this session.',
    )
  })

  it('keeps the way on open after a retry in a case', () => {
    requireEveryStep()
    render(<CasePlayer item={item} kind="practice" onExit={jest.fn()} />)
    respond(item.questions[0], false)
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    expect(primary()).toBeEnabled()
    expect(primary()).toHaveTextContent(/^(Next check|Open debrief)$/)
  })

  it('holds each review image the same way', () => {
    requireEveryStep()
    render(<ChapterReviewPage chapterId="anatomy" />)
    review.items.forEach((entry, index) => {
      const last = index === review.items.length - 1
      expect(primary()).toBeDisabled()
      expect(primary()).toHaveTextContent(last ? /^Open the summary$/ : /^Next image$/)
      expect(document.querySelector('[data-now-disabled-reason]')).toHaveTextContent(NOTICE)
      respond(entry.question, false)
      expect(primary()).toBeEnabled()
      next()
    })
    expect(document.querySelector('[data-review-summary]')).not.toBeNull()
    // A case and a review are not lessons: nothing is recorded for them.
    expect(readUnitOutcomes('ebus-guided')).toEqual({})
  })

  it('by default still offers the way on without answering', () => {
    render(<CasePlayer item={item} kind="integrated" onExit={jest.fn()} />)
    expect(primary()).toBeEnabled()
    expect(primary()).toHaveTextContent('Continue without answering')
    expect(document.querySelector('[data-now-disabled-reason]')).toBeNull()
    cleanup()
    render(<ChapterReviewPage chapterId="anatomy" />)
    expect(primary()).toBeEnabled()
    expect(primary()).toHaveTextContent('Continue without answering')
    expect(document.body).not.toHaveTextContent('asks you to complete each step')
  })
})
