import { getCatalogModules } from '../catalog/resolve'
import {
  buildSchedule,
  clampMinutesPerDay,
  groupByWeek,
  nextStudyDay,
  orderWork,
  remainingMinutes,
  suggestModuleIds,
} from './engine'
import { addDays, daysBetween, isIsoDate, weekdayOf } from './dates'

const MONDAY = '2026-11-30'
const weekdays = [1, 2, 3, 4, 5]

describe('dates', () => {
  it('validates and steps calendar dates without a time zone', () => {
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2028-02-29')).toBe(true)
    expect(weekdayOf(MONDAY)).toBe(1)
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(daysBetween(MONDAY, '2026-12-07')).toBe(7)
  })
})

describe('buildSchedule', () => {
  it('fills each study day in order and skips days off', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: weekdays, targetOn: null },
      work: [
        { moduleId: 'a', minutes: 45 },
        { moduleId: 'b', minutes: 30 },
      ],
      from: '2026-12-04', // a Friday
    })
    expect(schedule.days.map((day) => day.date)).toEqual(['2026-12-04', '2026-12-07', '2026-12-08'])
    expect(schedule.days[0].blocks).toEqual([{ moduleId: 'a', minutes: 30, finishes: false }])
    // Monday finishes A in 15 minutes and starts B with the rest of the day.
    expect(schedule.days[1].blocks).toEqual([
      { moduleId: 'a', minutes: 15, finishes: true },
      { moduleId: 'b', minutes: 15, finishes: false },
    ])
    expect(schedule.days[2]).toEqual({
      date: '2026-12-08',
      minutes: 15,
      blocks: [{ moduleId: 'b', minutes: 15, finishes: true }],
    })
    expect(schedule.totalMinutes).toBe(75)
    expect(schedule.finishOn).toBe('2026-12-08')
    expect(schedule.moduleFinishOn).toEqual({ a: '2026-12-07', b: '2026-12-08' })
  })

  it('says whether a target is met and the pace that would meet it', () => {
    const work = [{ moduleId: 'a', minutes: 300 }]
    const slow = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: weekdays, targetOn: '2026-12-04' },
      work,
      from: MONDAY,
    })
    expect(slow.meetsTarget).toBe(false)
    expect(slow.minutesPerDayForTarget).toBe(60) // five study days for 300 minutes
    const fast = buildSchedule({
      plan: { minutesPerDay: 60, studyDays: weekdays, targetOn: '2026-12-04' },
      work,
      from: MONDAY,
    })
    expect(fast.meetsTarget).toBe(true)
    expect(fast.finishOn).toBe('2026-12-04')
  })

  it('flags an assigned module that finishes after its due date', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: weekdays, targetOn: null },
      work: [
        { moduleId: 'assigned', minutes: 120, dueOn: '2026-12-01' },
        { moduleId: 'mine', minutes: 30 },
      ],
      from: MONDAY,
    })
    expect(schedule.lateModuleIds).toEqual(['assigned'])
  })

  it('schedules nothing, and says so, with no study days', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: [], targetOn: null },
      work: [{ moduleId: 'a', minutes: 30 }],
      from: MONDAY,
    })
    expect(schedule.days).toEqual([])
    expect(schedule.finishOn).toBeNull()
    expect(schedule.truncated).toBe(true)
  })

  it('stops at the horizon rather than scheduling years ahead', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 10, studyDays: [1], targetOn: null },
      work: [{ moduleId: 'a', minutes: 10_000 }],
      from: MONDAY,
    })
    expect(schedule.truncated).toBe(true)
    expect(schedule.finishOn).toBeNull()
    expect(schedule.days.length).toBeLessThanOrEqual(53)
  })

  it('is empty and on target when nothing is left', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: weekdays, targetOn: '2026-12-31' },
      work: [],
      from: MONDAY,
    })
    expect(schedule).toMatchObject({ days: [], totalMinutes: 0, finishOn: null, meetsTarget: true })
  })

  it('finds today or the next study day, and groups by week from Monday', () => {
    const schedule = buildSchedule({
      plan: { minutesPerDay: 30, studyDays: [1, 3, 5], targetOn: null },
      work: [{ moduleId: 'a', minutes: 150 }],
      from: MONDAY,
    })
    expect(nextStudyDay(schedule, '2026-12-01')?.date).toBe('2026-12-02')
    expect(groupByWeek(schedule.days).map((week) => [week.weekOf, week.minutes])).toEqual([
      ['2026-11-30', 90],
      ['2026-12-07', 60],
    ])
  })
})

describe('plan inputs', () => {
  it('puts assigned work first by due date and never lists a module twice', () => {
    expect(
      orderWork(
        [
          { moduleId: 'mine', minutes: 30 },
          { moduleId: 'both', minutes: 30 },
          { moduleId: 'finished', minutes: 0 },
        ],
        [
          { moduleId: 'later', minutes: 60, dueOn: '2026-12-20' },
          { moduleId: 'both', minutes: 30, dueOn: '2026-12-10' },
          { moduleId: 'undated', minutes: 15, dueOn: null },
        ],
      ).map((item) => item.moduleId),
    ).toEqual(['both', 'later', 'undated', 'mine'])
  })

  it('works out what is left of a module', () => {
    expect(remainingMinutes(120, undefined)).toBe(120)
    expect(remainingMinutes(120, { percent: 50, status: 'in-progress' })).toBe(60)
    expect(remainingMinutes(120, { percent: 99, status: 'in-progress' })).toBe(5)
    expect(remainingMinutes(120, { percent: 100, status: 'complete' })).toBe(0)
  })

  it('keeps minutes per day in range, in steps of five', () => {
    expect(clampMinutesPerDay(3)).toBe(10)
    expect(clampMinutesPerDay(32)).toBe(30)
    expect(clampMinutesPerDay(1000)).toBe(240)
    expect(clampMinutesPerDay(Number.NaN)).toBe(30)
  })

  it('suggests a focus in path order, then the rest, without repeats', () => {
    const modules = getCatalogModules()
    const ebus = suggestModuleIds(['ebus-staging'], modules)
    expect(ebus.slice(0, 3)).toEqual(['ebus-knobology', 'ebus-stations', 'ebus-guided'])
    expect(new Set(ebus).size).toBe(ebus.length)
    expect(suggestModuleIds([], modules)).toEqual([])
    const icu = suggestModuleIds(['critical-care-support'], modules)
    expect(icu[0]).toBe('mechanical-ventilation')
    expect(icu).toContain('tracheostomy')
  })
})
