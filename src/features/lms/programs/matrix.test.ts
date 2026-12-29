import type { ProgramAssignment, RosterTrainee, TraineeModuleProgress } from '../shared'
import { cellFor, csvCell, progressCsv, totalsFor } from './matrix'

const today = '2026-11-29'
const amara = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const daniel = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'

function assignment(over: Partial<ProgramAssignment> = {}): ProgramAssignment {
  return {
    id: 'a1',
    moduleId: 'ebus-guided',
    stepPolicy: 'open',
    dueOn: null,
    note: null,
    createdAt: '2026-11-01T00:00:00.000Z',
    traineeIds: null,
    ...over,
  }
}

function row(userId: string, over: Partial<TraineeModuleProgress> = {}): TraineeModuleProgress {
  return {
    userId,
    moduleId: 'ebus-guided',
    totalUnits: 10,
    openedUnits: 0,
    doneUnits: 0,
    completeUnits: 0,
    percent: 0,
    markedDone: false,
    seconds: 0,
    lastActivityAt: null,
    ...over,
  }
}

const trainees: RosterTrainee[] = [
  {
    userId: amara,
    name: 'Amara',
    email: 'a@x.org',
    trainingLevel: 'fellow_year_1',
    professionalRole: null,
    joinedAt: '',
  },
  {
    userId: daniel,
    name: 'Daniel',
    email: 'd@x.org',
    trainingLevel: 'fellow_year_2',
    professionalRole: null,
    joinedAt: '',
  },
]

describe('a trainee on an assigned module', () => {
  it('is not started with no record, and not assigned when it went to someone else', () => {
    expect(cellFor(assignment(), amara, [], today).state).toBe('not-started')
    expect(cellFor(assignment({ traineeIds: [daniel] }), amara, [], today).state).toBe(
      'not-assigned',
    )
  })

  it('meets an open assignment when every section is done, steps skipped or not', () => {
    const progress = [row(amara, { openedUnits: 10, doneUnits: 10, completeUnits: 4 })]
    expect(cellFor(assignment(), amara, progress, today).state).toBe('met')
  })

  it('meets a required assignment only with every step of every section done', () => {
    const required = assignment({ stepPolicy: 'required' })
    expect(
      cellFor(
        required,
        amara,
        [row(amara, { openedUnits: 10, doneUnits: 10, completeUnits: 9 })],
        today,
      ).state,
    ).toBe('steps-outstanding')
    expect(
      cellFor(
        required,
        amara,
        [row(amara, { openedUnits: 10, doneUnits: 10, completeUnits: 10 })],
        today,
      ).state,
    ).toBe('met')
    expect(
      cellFor(
        required,
        amara,
        [row(amara, { openedUnits: 3, doneUnits: 2, completeUnits: 2 })],
        today,
      ).state,
    ).toBe('in-progress')
  })

  it('takes the trainee’s own mark where a module has no sections to read', () => {
    const simulator = assignment({ moduleId: 'ebus-simulator' })
    const base = { moduleId: 'ebus-simulator', totalUnits: 0 }
    expect(cellFor(simulator, amara, [row(amara, { ...base, seconds: 600 })], today).state).toBe(
      'in-progress',
    )
    expect(
      cellFor(simulator, amara, [row(amara, { ...base, markedDone: true })], today).state,
    ).toBe('met')
  })

  it('is overdue only past the due date and only while unmet', () => {
    const due = assignment({ dueOn: '2026-11-20' })
    expect(cellFor(due, amara, [], today).overdue).toBe(true)
    expect(cellFor(due, amara, [row(amara, { doneUnits: 10 })], today).overdue).toBe(false)
    expect(cellFor(assignment({ dueOn: '2026-12-20' }), amara, [], today).overdue).toBe(false)
    expect(cellFor(assignment({ dueOn: today }), amara, [], today).overdue).toBe(false)
  })
})

describe('totals and export', () => {
  const progress = [
    row(amara, {
      openedUnits: 10,
      doneUnits: 10,
      completeUnits: 10,
      seconds: 5400,
      lastActivityAt: '2026-11-28T09:00:00.000Z',
    }),
    row(daniel, { openedUnits: 2, doneUnits: 1 }),
  ]

  it('counts who was assigned, who started and who has met it', () => {
    expect(totalsFor(assignment({ dueOn: '2026-11-20' }), trainees, progress, today)).toEqual({
      assigned: 2,
      met: 1,
      started: 2,
      overdue: 1,
    })
    expect(
      totalsFor(assignment({ traineeIds: [daniel] }), trainees, progress, today).assigned,
    ).toBe(1)
  })

  it('exports one row per trainee per assignment, with nothing about answers', () => {
    const csv = progressCsv({
      trainees,
      assignments: [assignment({ stepPolicy: 'required', dueOn: '2026-12-20' })],
      progress,
      titleFor: () => 'EBUS: Guided Course',
      today,
    })
    const lines = csv.split('\r\n')
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe(
      '"Amara","a@x.org","fellow_year_1","EBUS: Guided Course","Every step","2026-12-20","Complete","10","10","10","90","2026-11-28","No"',
    )
    expect(csv).not.toMatch(/answer|score|correct/i)
  })

  it('keeps a spreadsheet from running a cell as a formula', () => {
    expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
    expect(csvCell('+1')).toBe('"\'+1"')
    expect(csvCell(null)).toBe('""')
    expect(csvCell(12)).toBe('"12"')
  })
})
