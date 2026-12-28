import { getCatalogModules } from '../catalog/resolve'
import type { ModuleProgress } from '../progress/types'
import { buildIcs } from './ics'
import { planWork } from './usePlanSchedule'

const modules = new Map(getCatalogModules().map((entry) => [entry.id, entry]))

function progress(
  moduleId: string,
  percent: number,
  status: ModuleProgress['status'],
): ModuleProgress {
  return {
    moduleId,
    kind: 'tracked',
    noun: 'sections',
    units: [],
    total: 10,
    opened: 0,
    done: 0,
    complete: 0,
    percent,
    status,
    markedDone: false,
    lastActivityAt: null,
    resumeHref: null,
    seconds: 0,
  }
}

describe('planWork', () => {
  it('schedules assigned work first, then the learner’s own modules, with what is left of each', () => {
    const work = planWork({
      planModuleIds: ['fluoroview', 'mechanical-ventilation', 'tnm-9-staging'],
      assignments: [
        { moduleId: 'mechanical-ventilation', dueOn: '2026-12-20' },
        { moduleId: 'baxter-crrt', dueOn: '2026-12-10' },
      ],
      modules,
      progress: {
        'mechanical-ventilation': progress('mechanical-ventilation', 50, 'in-progress'),
        'tnm-9-staging': progress('tnm-9-staging', 100, 'complete'),
      },
    })
    expect(work.map((item) => item.moduleId)).toEqual([
      'baxter-crrt',
      'mechanical-ventilation',
      'fluoroview',
    ])
    const ventilation = work.find((item) => item.moduleId === 'mechanical-ventilation')!
    expect(ventilation.minutes).toBe(
      Math.max(5, Math.round(modules.get('mechanical-ventilation')!.planMinutes / 2 / 5) * 5),
    )
    expect(ventilation.dueOn).toBe('2026-12-20')
  })

  it('ignores a module that is no longer in the catalog', () => {
    expect(
      planWork({ planModuleIds: ['retired-module'], assignments: [], modules, progress: {} }),
    ).toEqual([])
  })
})

describe('buildIcs', () => {
  const ics = buildIcs({
    days: [
      {
        date: '2026-12-31',
        minutes: 30,
        blocks: [
          { moduleId: 'a', minutes: 20, finishes: true },
          { moduleId: 'b', minutes: 10, finishes: false },
        ],
      },
    ],
    titleFor: (id) => (id === 'a' ? 'EBUS, Guided; Course' : 'CRRT'),
    stamp: new Date('2026-11-29T12:00:00.000Z'),
  })

  it('writes one all-day event per study day, ending the next day', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0')).toBe(true)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231')
    expect(ics).toContain('DTEND;VALUE=DATE:20270101')
    expect(ics).toContain('UID:study-20261231@interventionalpulm.com')
    expect(ics).toContain('DTSTAMP:20261129T120000Z')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('escapes the characters a calendar file reserves', () => {
    expect(ics).toContain('SUMMARY:Study 30 min: EBUS\\, Guided\; Course\\, CRRT')
    expect(ics).toContain('DESCRIPTION:EBUS\\, Guided\; Course (20 min)\\nCRRT (10 min)')
  })
})
