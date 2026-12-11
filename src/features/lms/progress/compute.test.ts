import type { ModuleProgressSummary } from '../shared'
import {
  computeModuleProgress,
  formatMinutes,
  progressLine,
  toProgressSummary,
  withAccountProgress,
} from './compute'
import type { AdapterReading } from './types'

const units = ['a', 'b', 'c', 'd'].map((id) => ({ id, title: id.toUpperCase() }))

function reading(over: Partial<AdapterReading> = {}): AdapterReading {
  return {
    noun: 'sections',
    units,
    openedIds: [],
    reviewedIds: [],
    updatedAt: null,
    resumeHref: null,
    ...over,
  }
}

const finished = (undone: number, completedAt?: string) => ({
  firstFinishedAt: '2026-11-28T10:00:00.000Z',
  lastFinishedAt: '2026-11-28T10:00:00.000Z',
  ...(completedAt ? { completedAt } : {}),
  lastUndoneSteps: undone,
})

describe('computeModuleProgress', () => {
  it('is not started with an empty record', () => {
    const progress = computeModuleProgress({
      moduleId: 'm',
      reading: reading(),
      outcomes: {},
      activity: undefined,
    })
    expect(progress).toMatchObject({
      kind: 'tracked',
      status: 'not-started',
      total: 4,
      opened: 0,
      done: 0,
      percent: 0,
    })
    expect(progressLine(progress)).toBe('4 sections')
  })

  it('separates opened, done and every-step-done, strongest fact first', () => {
    const progress = computeModuleProgress({
      moduleId: 'm',
      reading: reading({ openedIds: ['a', 'b', 'c'], reviewedIds: ['b'] }),
      outcomes: { a: finished(0, '2026-11-28T10:00:00.000Z'), c: finished(2) },
      activity: undefined,
    })
    expect(progress.units.map((unit) => unit.state)).toEqual(['complete', 'done', 'done', 'new'])
    expect(progress.units[2].undoneSteps).toBe(2)
    expect(progress).toMatchObject({
      opened: 3,
      done: 3,
      complete: 1,
      percent: 75,
      status: 'in-progress',
    })
    expect(progressLine(progress)).toBe('3 of 4 sections done')
  })

  it('never calls an opened section done', () => {
    const progress = computeModuleProgress({
      moduleId: 'm',
      reading: reading({ openedIds: ['a', 'b', 'c', 'd'], reviewedIds: null }),
      outcomes: {},
      activity: undefined,
    })
    expect(progress).toMatchObject({ opened: 4, done: 0, percent: 0, status: 'in-progress' })
    expect(progressLine(progress)).toBe('4 of 4 sections opened')
  })

  it('is complete when every section is done', () => {
    const progress = computeModuleProgress({
      moduleId: 'm',
      reading: reading({ openedIds: ['a', 'b', 'c', 'd'], reviewedIds: ['a', 'b', 'c', 'd'] }),
      outcomes: {},
      activity: undefined,
    })
    expect(progress).toMatchObject({ status: 'complete', percent: 100 })
  })

  it('uses the stated total when the outline cannot be listed', () => {
    const progress = computeModuleProgress({
      moduleId: 'board-prep',
      reading: reading({
        noun: 'chapters',
        units: units.slice(0, 2),
        total: 24,
        openedIds: ['a', 'b'],
        reviewedIds: ['a', 'b'],
      }),
      outcomes: {},
      activity: undefined,
    })
    expect(progress).toMatchObject({ total: 24, done: 2, percent: 8, status: 'in-progress' })
  })

  it('knows only a visit, and the learner’s own mark, for a module with no record', () => {
    const base = {
      firstOpenedAt: '2026-11-28T10:00:00.000Z',
      lastOpenedAt: '2026-11-29T10:00:00.000Z',
      lastHref: '/fluoroview',
      seconds: 300,
    }
    const opened = computeModuleProgress({
      moduleId: 'fluoroview',
      reading: null,
      outcomes: {},
      activity: base,
    })
    expect(opened).toMatchObject({
      kind: 'visit',
      status: 'in-progress',
      percent: 0,
      resumeHref: '/fluoroview',
    })
    expect(progressLine(opened)).toBe('Opened')
    const marked = computeModuleProgress({
      moduleId: 'fluoroview',
      reading: null,
      outcomes: {},
      activity: { ...base, markedDoneAt: '2026-11-29T11:00:00.000Z' },
    })
    expect(marked).toMatchObject({ status: 'complete', percent: 100, markedDone: true })
    expect(
      computeModuleProgress({
        moduleId: 'fluoroview',
        reading: null,
        outcomes: {},
        activity: undefined,
      }).status,
    ).toBe('not-started')
  })

  it('resumes where the module says, else at the last page opened', () => {
    const activity = {
      firstOpenedAt: 'x',
      lastOpenedAt: '2026-11-29T10:00:00.000Z',
      lastHref: '/m/learn?section=b',
      seconds: 0,
    }
    expect(
      computeModuleProgress({
        moduleId: 'm',
        reading: reading({ resumeHref: '/m/learn?section=c' }),
        outcomes: {},
        activity,
      }).resumeHref,
    ).toBe('/m/learn?section=c')
    expect(
      computeModuleProgress({ moduleId: 'm', reading: reading(), outcomes: {}, activity })
        .resumeHref,
    ).toBe('/m/learn?section=b')
  })
})

describe('the account’s copy', () => {
  const local = computeModuleProgress({
    moduleId: 'm',
    reading: reading({ openedIds: ['a'], reviewedIds: [] }),
    outcomes: {},
    activity: undefined,
  })
  const account: ModuleProgressSummary = {
    moduleId: 'm',
    totalUnits: 4,
    openedUnits: 3,
    doneUnits: 2,
    completeUnits: 1,
    percent: 50,
    markedDone: false,
    seconds: 1200,
    lastActivityAt: '2026-11-20T10:00:00.000Z',
    units: { a: 'complete', b: 'done', c: 'opened' },
  }

  it('adds progress made on another device, and never lowers a figure', () => {
    const merged = withAccountProgress(local, account)
    expect(merged.units.map((unit) => unit.state)).toEqual(['complete', 'done', 'opened', 'new'])
    expect(merged).toMatchObject({
      opened: 3,
      done: 2,
      complete: 1,
      percent: 50,
      seconds: 1200,
      status: 'in-progress',
    })
    expect(
      withAccountProgress(merged, {
        ...account,
        units: {},
        openedUnits: 0,
        doneUnits: 0,
        completeUnits: 0,
      }),
    ).toMatchObject({ opened: 3, done: 2, complete: 1 })
    expect(withAccountProgress(local, undefined)).toBe(local)
  })

  it('reports counts and unit states, and nothing else', () => {
    const summary = toProgressSummary(withAccountProgress(local, account))!
    expect(Object.keys(summary).sort()).toEqual(
      [
        'completeUnits',
        'doneUnits',
        'lastActivityAt',
        'markedDone',
        'moduleId',
        'openedUnits',
        'percent',
        'seconds',
        'totalUnits',
        'units',
      ].sort(),
    )
    expect(summary.units).toEqual({ a: 'complete', b: 'done', c: 'opened' })
    expect(
      toProgressSummary(
        computeModuleProgress({
          moduleId: 'm',
          reading: reading(),
          outcomes: {},
          activity: undefined,
        }),
      ),
    ).toBeNull()
  })
})

describe('formatMinutes', () => {
  it('reads as a person would say it', () => {
    expect(formatMinutes(45)).toBe('45 min')
    expect(formatMinutes(60)).toBe('1 hr')
    expect(formatMinutes(152)).toBe('2 hr 32 min')
  })
})

describe('progressLine', () => {
  it('says a module was opened when no section has been', () => {
    const progress = computeModuleProgress({
      moduleId: 'm',
      reading: reading(),
      outcomes: {},
      activity: {
        firstOpenedAt: 'x',
        lastOpenedAt: '2026-11-29T10:00:00.000Z',
        lastHref: '/m',
        seconds: 0,
      },
    })
    expect(progress.status).toBe('in-progress')
    expect(progressLine(progress)).toBe('Opened · 4 sections')
  })
})
