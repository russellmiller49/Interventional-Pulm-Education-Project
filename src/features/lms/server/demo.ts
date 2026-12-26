import type { ModuleProgressSummary } from '../shared'
import { PROGRAM_CONSENT_VERSION } from '../shared'
import { createMemoryRepository, emptyMemoryState, type MemoryLmsState } from './memory-repository'
import type { LmsRepository } from './repository'
import type { LmsViewer } from './service'

/*
 * Sample data for a development server that has no database, so the program pages can be seen
 * and exercised end to end. Never used in production (`context.ts`). The people are invented, the
 * state lives in this process and is rebuilt when the server restarts.
 */

export const DEMO_USER_ID = '00000000-0000-4000-8000-000000000001'
export const demoViewer: LmsViewer = { userId: DEMO_USER_ID, isAdmin: true }

const DEMO_DIRECTOR_ID = '00000000-0000-4000-8000-000000000002'
const DIRECTED_PROGRAM_ID = '00000000-0000-4000-8000-0000000000a1'
const JOINED_PROGRAM_ID = '00000000-0000-4000-8000-0000000000a2'

const trainees = [
  { id: '00000000-0000-4000-8000-000000000011', name: 'Amara Okafor', level: 'fellow_year_1' },
  { id: '00000000-0000-4000-8000-000000000012', name: 'Daniel Reyes', level: 'fellow_year_1' },
  { id: '00000000-0000-4000-8000-000000000013', name: 'Priya Raman', level: 'fellow_year_2' },
  { id: '00000000-0000-4000-8000-000000000014', name: 'Tomasz Kowalski', level: 'fellow_year_2' },
  { id: '00000000-0000-4000-8000-000000000015', name: 'Mei-Ling Chen', level: 'fellow_year_3' },
  { id: '00000000-0000-4000-8000-000000000016', name: 'Samuel Adeyemi', level: 'fellow_year_1' },
] as const

function isoDaysFrom(now: Date, days: number) {
  const date = new Date(now)
  date.setDate(date.getDate() + days)
  return date.toISOString()
}

function dayFrom(now: Date, days: number) {
  return isoDaysFrom(now, days).slice(0, 10)
}

function progress(
  moduleId: string,
  total: number,
  opened: number,
  done: number,
  complete: number,
  minutes: number,
  lastActivityAt: string | null,
): ModuleProgressSummary {
  return {
    moduleId,
    totalUnits: total,
    openedUnits: opened,
    doneUnits: done,
    completeUnits: complete,
    percent: total > 0 ? Math.round((done / total) * 100) : 0,
    markedDone: false,
    seconds: minutes * 60,
    lastActivityAt,
    units: {},
  }
}

export function seedDemoState(now: Date = new Date()): MemoryLmsState {
  const state = emptyMemoryState()
  const created = isoDaysFrom(now, -40)

  state.people.push(
    {
      userId: DEMO_USER_ID,
      name: 'You (development preview)',
      email: null,
      trainingLevel: null,
      professionalRole: 'interventional_pulmonologist',
    },
    {
      userId: DEMO_DIRECTOR_ID,
      name: 'Sample Director',
      email: null,
      trainingLevel: null,
      professionalRole: 'interventional_pulmonologist',
    },
    ...trainees.map((trainee) => ({
      userId: trainee.id,
      name: trainee.name,
      email: `${trainee.name.split(' ')[0].toLowerCase()}@sample.invalid`,
      trainingLevel: trainee.level,
      professionalRole: 'pccm_fellow',
    })),
  )
  state.directorAccess.push(DEMO_USER_ID, DEMO_DIRECTOR_ID)

  state.programs.push(
    {
      id: DIRECTED_PROGRAM_ID,
      name: 'Sample PCCM Fellowship',
      institution: 'Sample University Hospital',
      joinCode: 'SAMP-LE22',
      defaultStepPolicy: 'open',
      archived: false,
      createdBy: DEMO_USER_ID,
      createdAt: created,
    },
    {
      id: JOINED_PROGRAM_ID,
      name: 'Sample IP Fellowship',
      institution: 'Sample Medical Center',
      joinCode: 'SAMP-LE33',
      defaultStepPolicy: 'required',
      archived: false,
      createdBy: DEMO_DIRECTOR_ID,
      createdAt: created,
    },
  )

  state.members.push(
    {
      programId: DIRECTED_PROGRAM_ID,
      userId: DEMO_USER_ID,
      role: 'director',
      active: true,
      joinedAt: created,
      consentVersion: null,
    },
    ...trainees.map((trainee, index) => ({
      programId: DIRECTED_PROGRAM_ID,
      userId: trainee.id,
      role: 'trainee' as const,
      active: true,
      joinedAt: isoDaysFrom(now, -36 + index * 2),
      consentVersion: PROGRAM_CONSENT_VERSION,
    })),
    {
      programId: JOINED_PROGRAM_ID,
      userId: DEMO_DIRECTOR_ID,
      role: 'director',
      active: true,
      joinedAt: created,
      consentVersion: null,
    },
    {
      programId: JOINED_PROGRAM_ID,
      userId: DEMO_USER_ID,
      role: 'trainee',
      active: true,
      joinedAt: isoDaysFrom(now, -12),
      consentVersion: PROGRAM_CONSENT_VERSION,
    },
  )

  const assign = (
    id: string,
    programId: string,
    moduleId: string,
    stepPolicy: 'open' | 'required',
    dueInDays: number | null,
    note: string | null,
    traineeIds: readonly string[] | null,
    createdBy: string,
  ) =>
    state.assignments.push({
      id,
      programId,
      moduleId,
      stepPolicy,
      dueOn: dueInDays === null ? null : dayFrom(now, dueInDays),
      note,
      traineeIds,
      createdBy,
      createdAt: isoDaysFrom(now, -21),
    })

  assign(
    '00000000-0000-4000-8000-0000000000b1',
    DIRECTED_PROGRAM_ID,
    'mechanical-ventilation',
    'required',
    9,
    'Before the first ICU block.',
    null,
    DEMO_USER_ID,
  )
  assign(
    '00000000-0000-4000-8000-0000000000b2',
    DIRECTED_PROGRAM_ID,
    'bronchoscopy-foundations',
    'open',
    23,
    null,
    null,
    DEMO_USER_ID,
  )
  assign(
    '00000000-0000-4000-8000-0000000000b3',
    DIRECTED_PROGRAM_ID,
    'icu-hemodynamics',
    'open',
    null,
    null,
    null,
    DEMO_USER_ID,
  )
  assign(
    '00000000-0000-4000-8000-0000000000b4',
    DIRECTED_PROGRAM_ID,
    'ebus-guided',
    'required',
    44,
    'Second-years, before the EBUS course.',
    [trainees[2].id, trainees[3].id, trainees[4].id],
    DEMO_USER_ID,
  )
  assign(
    '00000000-0000-4000-8000-0000000000b5',
    JOINED_PROGRAM_ID,
    'ebus-guided',
    'required',
    14,
    'Finish before your first supervised EBUS list.',
    null,
    DEMO_DIRECTOR_ID,
  )
  assign(
    '00000000-0000-4000-8000-0000000000b6',
    JOINED_PROGRAM_ID,
    'peripheral-imaging',
    'open',
    30,
    null,
    null,
    DEMO_DIRECTOR_ID,
  )

  // [ventilation, bronchoscopy, hemodynamics, ebus]: opened, done, complete, minutes, days ago.
  const rows: Record<string, (readonly [number, number, number, number, number] | null)[]> = {
    [trainees[0].id]: [[14, 14, 14, 118, 1], [15, 11, 6, 122, 1], [4, 2, 0, 41, 3], null],
    [trainees[1].id]: [[9, 8, 8, 64, 2], [6, 3, 1, 38, 6], null, null],
    [trainees[2].id]: [
      [14, 14, 12, 131, 5],
      [15, 15, 9, 160, 4],
      [9, 9, 4, 201, 2],
      [12, 9, 9, 110, 1],
    ],
    [trainees[3].id]: [[3, 1, 1, 12, 16], null, null, [2, 0, 0, 9, 16]],
    [trainees[4].id]: [
      [14, 14, 14, 96, 8],
      [15, 15, 15, 149, 7],
      [9, 7, 2, 150, 3],
      [23, 23, 23, 280, 2],
    ],
    [trainees[5].id]: [null, [2, 1, 0, 14, 11], null, null],
  }
  const moduleTotals = [
    ['mechanical-ventilation', 14],
    ['bronchoscopy-foundations', 15],
    ['icu-hemodynamics', 9],
    ['ebus-guided', 23],
  ] as const
  for (const [userId, modules] of Object.entries(rows)) {
    modules.forEach((entry, index) => {
      if (!entry) return
      const [moduleId, total] = moduleTotals[index]
      const [opened, done, complete, minutes, daysAgo] = entry
      state.progress.push({
        ...progress(moduleId, total, opened, done, complete, minutes, isoDaysFrom(now, -daysAgo)),
        userId,
        updatedAt: isoDaysFrom(now, -daysAgo),
      })
    })
  }

  return state
}

const globalStore = globalThis as typeof globalThis & { __ipLmsDemoRepository?: LmsRepository }

/** One repository per server process, kept across hot reloads. */
export function getDemoRepository(): LmsRepository {
  globalStore.__ipLmsDemoRepository ??= createMemoryRepository(seedDemoState())
  return globalStore.__ipLmsDemoRepository
}
