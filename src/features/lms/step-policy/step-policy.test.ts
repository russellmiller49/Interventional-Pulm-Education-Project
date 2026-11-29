/** @jest-environment jsdom */
import { act, renderHook } from '@testing-library/react'

import {
  STEP_POLICY_STORAGE_KEY,
  UNIT_OUTCOMES_STORAGE_KEY,
  clearStepPolicies,
  isLearningRecordOn,
  readStepPolicy,
  readStepsDone,
  readUnitOutcomes,
  recordStepsDone,
  recordUnitFinished,
  syncStepPolicies,
  useStepPolicy,
} from './index'

const showNewInterface = () => document.documentElement.setAttribute('data-interface', 'next')

beforeEach(() => {
  window.localStorage.clear()
  showNewInterface()
})
afterEach(() => document.documentElement.removeAttribute('data-interface'))

describe('step policy', () => {
  it('is open for every module until a program requires each step', () => {
    expect(readStepPolicy('ebus-guided')).toEqual({
      policy: 'open',
      allowSkip: true,
      requiredBy: null,
      notice: null,
    })
  })

  it('requires each step only for the modules a program assigned that way', () => {
    syncStepPolicies({ 'ebus-guided': { policy: 'required', programName: 'UCSD PCCM' } })
    const required = readStepPolicy('ebus-guided')
    expect(required.allowSkip).toBe(false)
    expect(required.requiredBy).toBe('UCSD PCCM')
    expect(required.notice).toContain('UCSD PCCM asks you to complete each step')
    expect(required.notice).toContain('A wrong answer never holds you back')
    expect(readStepPolicy('baxter-crrt').allowSkip).toBe(true)
  })

  it('updates a mounted module when the assignments change, and clears', () => {
    const { result } = renderHook(() => useStepPolicy('icu-hemodynamics'))
    expect(result.current.allowSkip).toBe(true)
    act(() =>
      syncStepPolicies({ 'icu-hemodynamics': { policy: 'required', programName: 'Program A' } }),
    )
    expect(result.current.allowSkip).toBe(false)
    act(() => clearStepPolicies())
    expect(result.current.allowSkip).toBe(true)
  })

  it('treats a stored value it cannot read as open', () => {
    window.localStorage.setItem(STEP_POLICY_STORAGE_KEY, '{not json')
    expect(readStepPolicy('ebus-guided').allowSkip).toBe(true)
    window.localStorage.setItem(
      STEP_POLICY_STORAGE_KEY,
      JSON.stringify({ version: 1, modules: { 'ebus-guided': { policy: 'strict' } } }),
    )
    expect(readStepPolicy('ebus-guided').allowSkip).toBe(true)
  })
})

describe('unit outcomes', () => {
  const first = new Date('2026-11-29T10:00:00.000Z')
  const later = new Date('2026-11-30T10:00:00.000Z')

  it('records a finish with steps left undone as finished, not complete', () => {
    expect(recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 2 }, first)).toBe(true)
    expect(readUnitOutcomes('ebus-guided')['lesson-1']).toEqual({
      firstFinishedAt: first.toISOString(),
      lastFinishedAt: first.toISOString(),
      lastUndoneSteps: 2,
    })
  })

  it('records completion the first time every step is done, and never takes it away', () => {
    recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 2 }, first)
    recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 }, later)
    recordUnitFinished(
      'ebus-guided',
      'lesson-1',
      { undoneSteps: 3 },
      new Date('2026-12-01T10:00:00Z'),
    )
    const outcome = readUnitOutcomes('ebus-guided')['lesson-1']
    expect(outcome.firstFinishedAt).toBe(first.toISOString())
    expect(outcome.completedAt).toBe(later.toISOString())
    expect(outcome.lastUndoneSteps).toBe(3)
  })

  it('keeps modules apart and ignores an unreadable store', () => {
    recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 }, first)
    expect(readUnitOutcomes('baxter-crrt')).toEqual({})
    window.localStorage.setItem(UNIT_OUTCOMES_STORAGE_KEY, 'nope')
    expect(readUnitOutcomes('ebus-guided')).toEqual({})
  })

  it('stores nothing about answers', () => {
    recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 }, first)
    const stored = window.localStorage.getItem(UNIT_OUTCOMES_STORAGE_KEY) ?? ''
    expect(stored).not.toMatch(/answer|correct|score|choice/i)
  })
})

describe('steps done across visits', () => {
  it('adds steps and never removes one', () => {
    expect(readStepsDone('bronchoscopy-foundations', 'plan').size).toBe(0)
    expect(recordStepsDone('bronchoscopy-foundations', 'plan', ['a', 'b'])).toBe(true)
    expect(recordStepsDone('bronchoscopy-foundations', 'plan', ['b', 'c'])).toBe(true)
    // Nothing new: nothing is written.
    expect(recordStepsDone('bronchoscopy-foundations', 'plan', ['a'])).toBe(false)
    expect(recordStepsDone('bronchoscopy-foundations', 'plan', [])).toBe(false)
    expect([...readStepsDone('bronchoscopy-foundations', 'plan')]).toEqual(['a', 'b', 'c'])
  })

  it('keeps units and modules apart', () => {
    recordStepsDone('bronchoscopy-foundations', 'plan', ['a'])
    expect(readStepsDone('bronchoscopy-foundations', 'prepare').size).toBe(0)
    expect(readStepsDone('ebus-guided', 'plan').size).toBe(0)
  })
})

describe('where a learning record is kept', () => {
  beforeEach(() => document.documentElement.removeAttribute('data-interface'))

  it('writes nothing for a learner on the current site', () => {
    expect(isLearningRecordOn('ebus-guided')).toBe(false)
    expect(recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 })).toBe(false)
    expect(recordStepsDone('ebus-guided', 'lesson-1', ['a'])).toBe(false)
    expect(window.localStorage.length).toBe(0)
  })

  it('keeps one where the rebuilt interface is showing', () => {
    showNewInterface()
    expect(isLearningRecordOn('ebus-guided')).toBe(true)
    expect(recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 })).toBe(true)
  })

  it('keeps one for a module a program requires every step of, and only that module', () => {
    syncStepPolicies({ 'ebus-guided': { policy: 'required', programName: 'Program A' } })
    expect(isLearningRecordOn('ebus-guided')).toBe(true)
    expect(isLearningRecordOn('baxter-crrt')).toBe(false)
    expect(recordUnitFinished('ebus-guided', 'lesson-1', { undoneSteps: 0 })).toBe(true)
    expect(recordUnitFinished('baxter-crrt', 'lesson-1', { undoneSteps: 0 })).toBe(false)
  })
})
