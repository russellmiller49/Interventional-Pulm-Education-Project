import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  UNIT_OUTCOMES_STORAGE_KEY,
  readUnitOutcomes,
  stepRequiredNotice,
  syncStepPolicies,
} from '@/features/lms/step-policy'

import { NavLessonHost } from '../components/NavLessonHost'
import { CATALOG_MODULE_ID } from '../content/module'
import { ORIENTATION_CHECK, lessonById, plannedTarget } from '../content/nav-lessons'
import { ROLL_DRILL_FORKS, ROLL_DRILL_ID } from '../engine/roll-drill'
import { readSelfPacedRecord } from '../engine/selfPacedProgress'
import { traceById } from '../geometry/native-ct'

/**
 * Step policy (owner decision 2026-11-29), on the real lesson host and benches. The pictures are
 * stood in for: the scope and the CT draw nothing here, and every step is worked from the task
 * card, as a keyboard user works it.
 *
 * By default "Show me" is offered at once and the trip list opens any trip, exactly as before.
 * Where a program requires each step, "Show me" follows the learner's own attempt at the step, the
 * trip list opens no trip ahead of the one reached, and the program's notice stands where "Show
 * me" was. Under either policy the end of a lesson reports how many of its steps were not done.
 */
jest.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => '/learn/anatomy/branch-tracing/learn',
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}))
jest.mock('../components/ScopeView', () => ({
  ScopeView: function ScopeViewDouble({ onReady }: { onReady?: (ready: boolean) => void }) {
    const { useEffect } = jest.requireActual<typeof import('react')>('react')
    useEffect(() => onReady?.(true), [onReady])
    return <div data-scope-double />
  },
}))
jest.mock('../components/TracingCtViewer', () => ({
  // Where the bench takes a mark, one control stands for a click well away from any airway.
  TracingCtViewer: ({
    onMark,
    markSlice,
  }: {
    onMark?: (mark: { slice: number; pixel: [number, number] }) => void
    markSlice?: number
  }) => (
    <div data-ct-double>
      {onMark && markSlice !== undefined ? (
        <button onClick={() => onMark({ slice: markSlice, pixel: [5, 5] })}>
          Mark away from the airway
        </button>
      ) : null}
    </div>
  ),
}))
jest.mock('../components/ReferenceCtView', () => ({
  ReferenceCtView: () => <div data-reference-double />,
  referenceIndexFor: () => 0,
}))
jest.mock('../components/AirwayTreeInset', () => ({
  AirwayTreeInset: () => <div data-tree-double />,
}))

const NOTICE = stepRequiredNotice('Test Program')

beforeEach(() => {
  window.localStorage.clear()
  jest.useFakeTimers()
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  // Reduced motion: a shown turn is set at once, and a drive arrives without frames.
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: (query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
  })
})
afterEach(() => {
  cleanup()
  jest.useRealTimers()
})

function requireEachStep() {
  syncStepPolicies({ [CATALOG_MODULE_ID]: { policy: 'required', programName: 'Test Program' } })
}

const button = (name: string | RegExp) => screen.queryByRole('button', { name })
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const notice = () => document.querySelector('[data-step-policy-notice]')
const phase = () => document.querySelector('[data-bench]')?.getAttribute('data-bench-phase')
const tripList = () => [...document.querySelectorAll('[data-lesson-notes] ol li')]
const settle = () =>
  act(() => {
    jest.advanceTimersByTime(8000)
  })

// The learning record is written only where the rebuilt interface is showing, or for a module a
// program requires every step of (`isLearningRecordOn`). These tests run where it is showing.
beforeEach(() => document.documentElement.setAttribute('data-interface', 'next'))
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('the orientation check, three forks to match', () => {
  const trips = ORIENTATION_CHECK.trips.length

  it('by default shows a step at once, opens any trip from its list, and reports the steps shown untried', () => {
    render(<NavLessonHost requestedId={ORIENTATION_CHECK.id} />)
    expect(phase()).toBe('match')
    expect(button('Show me')).not.toBeNull()
    expect(notice()).toBeNull()
    // Every other trip is a button on the list.
    expect(tripList().filter((item) => item.querySelector('button'))).toHaveLength(trips - 1)

    // Straight to the last trip, and its one step shown without a try.
    fireEvent.click(tripList()[trips - 1].querySelector('button')!)
    expect(tripList()[trips - 1]).toHaveAttribute('data-trip-current', 'true')
    press('Show me')
    expect(phase()).toBe('done')
    expect(readSelfPacedRecord().record.reviewedLessonIds).toContain(ORIENTATION_CHECK.id)
    const outcome = readUnitOutcomes(CATALOG_MODULE_ID)[ORIENTATION_CHECK.id]
    // The two trips never opened, one step each, and the step shown here.
    expect(outcome.lastUndoneSteps).toBe(trips)
    expect(outcome.completedAt).toBeUndefined()
  })

  it('where each step is required, shows a step only after a try, holds the trips ahead, and reports the lesson complete', () => {
    requireEachStep()
    render(<NavLessonHost requestedId={ORIENTATION_CHECK.id} />)
    for (let trip = 0; trip < trips; trip++) {
      expect(tripList()[trip]).toHaveAttribute('data-trip-current', 'true')
      // No trip ahead of this one opens from the list; the ones behind do.
      expect(tripList().map((item) => Boolean(item.querySelector('button')))).toEqual(
        Array.from({ length: trips }, (_, index) => index < trip),
      )

      expect(phase()).toBe('match')
      expect(button('Show me')).toBeNull()
      expect(document.querySelectorAll('[data-step-policy-notice]')).toHaveLength(1)
      expect(notice()).toHaveTextContent(NOTICE)
      // The CT as it opens does not face the scope: a check that does not land.
      press('Check the match')
      expect(phase()).toBe('match')
      expect(notice()).toBeNull()
      // A try that missed never holds the learner: the bench now shows the step.
      press('Show me')
      expect(phase()).toBe('done')
      if (trip < trips - 1) press('Next trip')
    }
    const outcome = readUnitOutcomes(CATALOG_MODULE_ID)[ORIENTATION_CHECK.id]
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
    expect(window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY)).not.toMatch(
      /answer|correct|score|choice|miss|shown/i,
    )
  })

  it('counts a lesson opened at a saved trip as not having reached the trips before it', () => {
    requireEachStep()
    const { unmount } = render(<NavLessonHost requestedId={ORIENTATION_CHECK.id} />)
    press('Check the match')
    press('Show me')
    press('Next trip')
    unmount()
    render(<NavLessonHost requestedId={ORIENTATION_CHECK.id} />)
    expect(tripList()[1]).toHaveAttribute('data-trip-current', 'true')
    for (let trip = 1; trip < trips; trip++) {
      press('Check the match')
      press('Show me')
      if (trip < trips - 1) press('Next trip')
    }
    expect(readUnitOutcomes(CATALOG_MODULE_ID)[ORIENTATION_CHECK.id].lastUndoneSteps).toBe(1)
  })
})

describe('a planning lesson, the airway into the lesion and its segment', () => {
  const lesson = lessonById('start-at-the-lesion')!
  const stage = () => document.querySelector('[data-bench]')?.getAttribute('data-plan-stage')
  const segmentOf = (trip: number) =>
    plannedTarget(traceById(lesson.trips[trip].traceId)).segment.bronchusCode

  it('by default shows each planning step at once', () => {
    render(<NavLessonHost requestedId={lesson.id} />)
    expect(stage()).toBe('lesion')
    expect(notice()).toBeNull()
    press('Show me')
    expect(stage()).toBe('segment')
    press('Show me')
    expect(button('Next trip')).not.toBeNull()
  })

  it('where each step is required, shows a planning step only after a try at it, and reports the lesson complete', () => {
    requireEachStep()
    render(<NavLessonHost requestedId={lesson.id} />)
    for (let trip = 0; trip < lesson.trips.length; trip++) {
      expect(stage()).toBe('lesion')
      expect(button('Show me')).toBeNull()
      expect(notice()).toHaveTextContent(NOTICE)
      press('Mark away from the airway')
      expect(stage()).toBe('lesion')
      expect(notice()).toBeNull()
      press('Show me')

      expect(stage()).toBe('segment')
      expect(button('Show me')).toBeNull()
      expect(notice()).toHaveTextContent(NOTICE)
      // Any segmental bronchus but the lesion's own.
      const other = [...document.querySelectorAll<HTMLButtonElement>('[data-segment-choice]')].find(
        (choice) => choice.getAttribute('data-segment-choice') !== segmentOf(trip),
      )!
      fireEvent.click(other)
      expect(stage()).toBe('segment')
      expect(notice()).toBeNull()
      press('Show me')
      if (trip < lesson.trips.length - 1) press('Next trip')
    }
    const outcome = readUnitOutcomes(CATALOG_MODULE_ID)[lesson.id]
    expect(outcome.lastUndoneSteps).toBe(0)
    expect(outcome.completedAt).toBe(outcome.firstFinishedAt)
  })
})

describe('the roll drill', () => {
  /** Drive to the first stop, where the map is to be turned. */
  function openDrill() {
    render(<NavLessonHost requestedId={ROLL_DRILL_ID} />)
    press('Drive in')
    settle()
    expect(phase()).toBe('turn')
  }
  const awayChoice = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-choice]')].filter(
      (choice) => !choice.disabled,
    )

  it('by default shows a step at once, and reports every step shown untried', () => {
    openDrill()
    for (let stop = 0; stop < ROLL_DRILL_FORKS.length; stop++) {
      expect(notice()).toBeNull()
      press('Show me')
      expect(phase()).toBe('choose')
      press('Show me')
      expect(phase()).toBe('ready')
      press(/^(Drive on|On to the next route|Finish)$/)
      if (button('Drive in')) press('Drive in')
      settle()
    }
    expect(phase()).toBe('done')
    expect(readSelfPacedRecord().record.reviewedLessonIds).toContain(ROLL_DRILL_ID)
    expect(readUnitOutcomes(CATALOG_MODULE_ID)[ROLL_DRILL_ID].lastUndoneSteps).toBe(
      ROLL_DRILL_FORKS.length * 2,
    )
  })

  it('where each step is required, shows the turn and the choice only after a try at each', () => {
    requireEachStep()
    openDrill()
    expect(button('Show me')).toBeNull()
    expect(notice()).toHaveTextContent(NOTICE)
    // The map as drawn does not sit as the rolled picture does.
    press('Check the map')
    expect(phase()).toBe('turn')
    expect(notice()).toBeNull()
    press('Show me')
    expect(phase()).toBe('choose')
    expect(button('Show me')).toBeNull()
    expect(notice()).toHaveTextContent(NOTICE)
    // One opening at a time until one leads away: then the bench offers to show the choice.
    for (const choice of awayChoice()) {
      if (phase() !== 'choose' || button('Show me')) break
      fireEvent.click(choice)
    }
    if (phase() === 'choose') {
      expect(notice()).toBeNull()
      press('Show me')
    }
    expect(phase()).toBe('ready')
  })
})
