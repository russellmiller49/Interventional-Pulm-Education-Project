import type {
  ProgramAssignment,
  RosterTrainee,
  SharedStepPolicy,
  TraineeModuleProgress,
} from '../shared'

/*
 * A director's view of one trainee on one assigned module, worked out from the summary the
 * trainee's account holds. Pure, so the table, the totals and the CSV all agree.
 *
 * "Met" depends on what the assignment asked for:
 *   open      every section done (or, where a module has no sections to read, the trainee marked
 *             it done);
 *   required  every section finished with every step done.
 * A section finished with a step skipped counts toward `open` and not toward `required`.
 */

export type CellState =
  | 'not-assigned'
  | 'not-started'
  | 'in-progress'
  /** Every section done, but the assignment asked for every step and some were skipped. */
  | 'steps-outstanding'
  | 'met'

export interface MatrixCell {
  readonly state: CellState
  readonly total: number
  readonly done: number
  readonly complete: number
  readonly opened: number
  readonly seconds: number
  readonly lastActivityAt: string | null
  readonly markedDone: boolean
  /** True when the assignment has a due date that has passed and it is not met. */
  readonly overdue: boolean
}

const EMPTY = {
  total: 0,
  done: 0,
  complete: 0,
  opened: 0,
  seconds: 0,
  lastActivityAt: null,
  markedDone: false,
  overdue: false,
} as const

export function isAssignedTo(assignment: Pick<ProgramAssignment, 'traineeIds'>, userId: string) {
  return assignment.traineeIds === null || assignment.traineeIds.includes(userId)
}

function stateFor(policy: SharedStepPolicy, row: TraineeModuleProgress): CellState {
  const started = row.openedUnits > 0 || row.doneUnits > 0 || row.markedDone || row.seconds > 0
  if (row.totalUnits === 0) return row.markedDone ? 'met' : started ? 'in-progress' : 'not-started'
  const allDone = row.doneUnits >= row.totalUnits
  const allComplete = row.completeUnits >= row.totalUnits
  if (policy === 'required') {
    if (allComplete) return 'met'
    return allDone ? 'steps-outstanding' : started ? 'in-progress' : 'not-started'
  }
  return allDone ? 'met' : started ? 'in-progress' : 'not-started'
}

export function cellFor(
  assignment: ProgramAssignment,
  userId: string,
  progress: readonly TraineeModuleProgress[],
  today: string,
): MatrixCell {
  if (!isAssignedTo(assignment, userId)) return { state: 'not-assigned', ...EMPTY }
  const row = progress.find(
    (entry) => entry.userId === userId && entry.moduleId === assignment.moduleId,
  )
  const state = row ? stateFor(assignment.stepPolicy, row) : 'not-started'
  return {
    state,
    total: row?.totalUnits ?? 0,
    done: row?.doneUnits ?? 0,
    complete: row?.completeUnits ?? 0,
    opened: row?.openedUnits ?? 0,
    seconds: row?.seconds ?? 0,
    lastActivityAt: row?.lastActivityAt ?? null,
    markedDone: row?.markedDone ?? false,
    overdue: Boolean(assignment.dueOn && assignment.dueOn < today && state !== 'met'),
  }
}

export interface AssignmentTotals {
  readonly assigned: number
  readonly met: number
  readonly started: number
  readonly overdue: number
}

export function totalsFor(
  assignment: ProgramAssignment,
  trainees: readonly RosterTrainee[],
  progress: readonly TraineeModuleProgress[],
  today: string,
): AssignmentTotals {
  const cells = trainees
    .map((trainee) => cellFor(assignment, trainee.userId, progress, today))
    .filter((cell) => cell.state !== 'not-assigned')
  return {
    assigned: cells.length,
    met: cells.filter((cell) => cell.state === 'met').length,
    started: cells.filter((cell) => cell.state !== 'not-started').length,
    overdue: cells.filter((cell) => cell.overdue).length,
  }
}

export const cellWords: Readonly<Record<CellState, string>> = {
  'not-assigned': 'Not assigned',
  'not-started': 'Not started',
  'in-progress': 'In progress',
  'steps-outstanding': 'Done, steps skipped',
  met: 'Complete',
}

/** Quote a CSV cell, and keep a spreadsheet from reading it as a formula. */
export function csvCell(value: string | number | null): string {
  const text = value === null ? '' : String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

export function progressCsv(input: {
  trainees: readonly RosterTrainee[]
  assignments: readonly ProgramAssignment[]
  progress: readonly TraineeModuleProgress[]
  titleFor: (moduleId: string) => string
  today: string
}): string {
  const header = [
    'Trainee',
    'Email',
    'Training level',
    'Module',
    'Asked for',
    'Due',
    'Status',
    'Sections done',
    'Sections with every step done',
    'Sections in module',
    'Minutes on screen',
    'Last worked on',
    'Overdue',
  ]
  const rows = input.trainees.flatMap((trainee) =>
    input.assignments.flatMap((assignment) => {
      const cell = cellFor(assignment, trainee.userId, input.progress, input.today)
      if (cell.state === 'not-assigned') return []
      return [
        [
          trainee.name,
          trainee.email,
          trainee.trainingLevel,
          input.titleFor(assignment.moduleId),
          assignment.stepPolicy === 'required' ? 'Every step' : 'Skipping allowed',
          assignment.dueOn,
          cellWords[cell.state],
          cell.done,
          cell.complete,
          cell.total,
          Math.round(cell.seconds / 60),
          cell.lastActivityAt ? cell.lastActivityAt.slice(0, 10) : null,
          cell.overdue ? 'Yes' : 'No',
        ],
      ]
    }),
  )
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}
