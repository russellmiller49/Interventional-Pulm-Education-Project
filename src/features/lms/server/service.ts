import { randomInt } from 'node:crypto'

import { catalogEntryById } from '../catalog/modules'
import type { StudyPlan } from '../plan/types'
import {
  PROGRAM_CONSENT_VERSION,
  type DirectorAccess,
  type DirectorRequestView,
  type LmsMe,
  type ModuleProgressSummary,
  type MyAssignment,
  type ProgramAssignment,
  type ProgramDetail,
  type ProgramSummary,
  type RosterTrainee,
  type SharedStepPolicy,
  type SharedUnitState,
  type TraineeModuleProgress,
} from '../shared'
import { LmsError, notAllowed, notFound } from './errors'
import type {
  AssignmentRow,
  LmsRepository,
  MemberRow,
  PersonRow,
  ProgramRow,
  ProgressRow,
} from './repository'

/*
 * Every rule about who may see or change what in the LMS layer. The API routes authenticate the
 * request and call these; nothing else reads or writes program data.
 *
 * The rules, in one place:
 *   - A learner reads and writes only their own progress and plan.
 *   - A program is run by its directors. Only a director of that program sees its join code, its
 *     roster and its trainees' progress, and only on modules the program assigned to that trainee.
 *   - A trainee joins with the code and an explicit consent, sees the program's name and their
 *     own assignments, and can leave at any time. Leaving ends the sharing at once.
 *   - Creating a program needs director access, granted by a site admin. A site admin has no
 *     access to a program's trainees by being an admin.
 */

export interface LmsViewer {
  readonly userId: string
  readonly isAdmin: boolean
}

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const MAX_PROGRAMS_PER_DIRECTOR = 12
const MAX_ACTIVE_ASSIGNMENTS = 60

export function generateJoinCode(): string {
  let code = ''
  for (let index = 0; index < 8; index += 1) {
    code += JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)]
  }
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

export function normalizeJoinCode(input: string): string {
  const letters = input.toUpperCase().replace(/[^A-Z0-9]/g, '')
  return letters.length === 8 ? `${letters.slice(0, 4)}-${letters.slice(4)}` : letters
}

const unitRank: Readonly<Record<SharedUnitState, number>> = { opened: 1, done: 2, complete: 3 }

/**
 * Merge a browser's report into what the account already holds. Progress only ever grows: a
 * second device that has seen less never takes anything away.
 */
export function mergeProgress(
  previous: ModuleProgressSummary | undefined,
  next: ModuleProgressSummary,
): ModuleProgressSummary {
  if (!previous) return next
  const units: Record<string, SharedUnitState> = { ...previous.units }
  for (const [unitId, state] of Object.entries(next.units)) {
    const held = units[unitId]
    if (!held || unitRank[state] > unitRank[held]) units[unitId] = state
  }
  const states = Object.values(units)
  const totalUnits = Math.max(next.totalUnits, 0)
  const cap = (value: number) => (totalUnits > 0 ? Math.min(value, totalUnits) : value)
  const completeUnits = cap(
    Math.max(
      previous.completeUnits,
      next.completeUnits,
      states.filter((s) => s === 'complete').length,
    ),
  )
  const doneUnits = cap(
    Math.max(previous.doneUnits, next.doneUnits, states.filter((s) => s !== 'opened').length),
  )
  const openedUnits = cap(Math.max(previous.openedUnits, next.openedUnits, states.length))
  const lastActivityAt =
    [previous.lastActivityAt, next.lastActivityAt]
      .filter((value): value is string => value !== null)
      .sort()
      .at(-1) ?? null
  const markedDone = previous.markedDone || next.markedDone
  return {
    moduleId: next.moduleId,
    totalUnits,
    openedUnits,
    doneUnits,
    completeUnits,
    percent:
      totalUnits > 0
        ? Math.round((doneUnits / totalUnits) * 100)
        : Math.max(previous.percent, next.percent),
    markedDone,
    seconds: Math.max(previous.seconds, next.seconds),
    lastActivityAt,
    units,
  }
}

function stripRow(row: ProgressRow): ModuleProgressSummary {
  return {
    moduleId: row.moduleId,
    totalUnits: row.totalUnits,
    openedUnits: row.openedUnits,
    doneUnits: row.doneUnits,
    completeUnits: row.completeUnits,
    percent: row.percent,
    markedDone: row.markedDone,
    seconds: row.seconds,
    lastActivityAt: row.lastActivityAt,
    units: row.units,
  }
}

function summarize(program: ProgramRow, role: MemberRow['role']): ProgramSummary {
  return {
    id: program.id,
    name: program.name,
    institution: program.institution,
    role,
    archived: program.archived,
  }
}

function isAssignedTo(assignment: AssignmentRow, userId: string) {
  return assignment.traineeIds === null || assignment.traineeIds.includes(userId)
}

async function requireDirector(repo: LmsRepository, viewer: LmsViewer, programId: string) {
  const [program, member] = await Promise.all([
    repo.getProgram(programId),
    repo.getMember(programId, viewer.userId),
  ])
  // The same answer whether the program is missing or not theirs: nothing leaks by probing ids.
  if (!program || !member?.active || member.role !== 'director') throw notFound('That program')
  return program
}

async function directorAccess(repo: LmsRepository, viewer: LmsViewer): Promise<DirectorAccess> {
  const [granted, request] = await Promise.all([
    viewer.isAdmin ? true : repo.hasDirectorAccess(viewer.userId),
    repo.getLatestDirectorRequest(viewer.userId),
  ])
  return {
    granted,
    request: request
      ? { status: request.status, at: request.decidedAt ?? request.createdAt }
      : null,
  }
}

// ── Learner ────────────────────────────────────────────────────────────────────────────────────

export async function getMe(
  repo: LmsRepository,
  viewer: LmsViewer,
  mode: 'account' | 'demo',
): Promise<LmsMe> {
  const memberships = (await repo.listMemberships(viewer.userId)).filter((member) => member.active)
  const programRows = await repo.getPrograms(memberships.map((member) => member.programId))
  const byId = new Map(programRows.map((program) => [program.id, program]))

  const programs: ProgramSummary[] = []
  const traineeProgramIds: string[] = []
  for (const member of memberships) {
    const program = byId.get(member.programId)
    // A trainee no longer sees an archived program; its directors still do.
    if (!program || (program.archived && member.role !== 'director')) continue
    programs.push(summarize(program, member.role))
    if (member.role === 'trainee') traineeProgramIds.push(program.id)
  }

  const [assignmentRows, director, plan, progress] = await Promise.all([
    repo.listAssignments(traineeProgramIds),
    directorAccess(repo, viewer),
    repo.getPlan(viewer.userId),
    repo.getProgress(viewer.userId),
  ])

  const assignments: MyAssignment[] = assignmentRows
    .filter((row) => isAssignedTo(row, viewer.userId) && catalogEntryById(row.moduleId))
    .map((row) => ({
      id: row.id,
      programId: row.programId,
      programName: byId.get(row.programId)?.name ?? 'Your program',
      moduleId: row.moduleId,
      stepPolicy: row.stepPolicy,
      dueOn: row.dueOn,
      note: row.note,
      assignedAt: row.createdAt,
    }))

  return {
    mode,
    storage: 'ready',
    userId: viewer.userId,
    isAdmin: viewer.isAdmin,
    programs,
    assignments,
    director,
    plan,
    progress: progress.map(stripRow),
  }
}

export async function saveProgress(
  repo: LmsRepository,
  viewer: LmsViewer,
  modules: readonly ModuleProgressSummary[],
  now: Date = new Date(),
): Promise<ModuleProgressSummary[]> {
  const known = modules.filter((entry) => catalogEntryById(entry.moduleId))
  if (known.length === 0) return []
  const held = new Map((await repo.getProgress(viewer.userId)).map((row) => [row.moduleId, row]))
  const merged = known.map((entry) => {
    const previous = held.get(entry.moduleId)
    return mergeProgress(previous ? stripRow(previous) : undefined, entry)
  })
  await repo.upsertProgress(viewer.userId, merged, now.toISOString())
  return merged
}

export async function savePlan(
  repo: LmsRepository,
  viewer: LmsViewer,
  plan: StudyPlan,
): Promise<StudyPlan> {
  const cleaned: StudyPlan = {
    ...plan,
    moduleIds: [...new Set(plan.moduleIds.filter((id) => catalogEntryById(id)))],
    studyDays: [...new Set(plan.studyDays)].sort(),
  }
  await repo.savePlan(viewer.userId, cleaned)
  return cleaned
}

// ── Programs ───────────────────────────────────────────────────────────────────────────────────

export async function createProgram(
  repo: LmsRepository,
  viewer: LmsViewer,
  input: { name: string; institution?: string; defaultStepPolicy?: SharedStepPolicy },
  now: Date = new Date(),
): Promise<ProgramSummary> {
  if (!viewer.isAdmin && !(await repo.hasDirectorAccess(viewer.userId))) {
    throw notAllowed('Creating a program needs director access.')
  }
  const directing = (await repo.listMemberships(viewer.userId)).filter(
    (member) => member.active && member.role === 'director',
  )
  if (directing.length >= MAX_PROGRAMS_PER_DIRECTOR) {
    throw new LmsError(409, 'too-many-programs', 'You already direct the most programs allowed.')
  }

  const at = now.toISOString()
  let program: ProgramRow | null = null
  for (let attempt = 0; attempt < 5 && !program; attempt += 1) {
    const joinCode = generateJoinCode()
    if (await repo.findProgramByJoinCode(joinCode)) continue
    program = await repo.createProgram(
      {
        name: input.name,
        institution: input.institution || null,
        joinCode,
        defaultStepPolicy: input.defaultStepPolicy ?? 'open',
        createdBy: viewer.userId,
      },
      at,
    )
  }
  if (!program) throw new LmsError(503, 'storage-unavailable', 'Could not create the program.')

  await repo.upsertMember({
    programId: program.id,
    userId: viewer.userId,
    role: 'director',
    active: true,
    joinedAt: at,
    consentVersion: null,
  })
  return summarize(program, 'director')
}

export async function joinProgram(
  repo: LmsRepository,
  viewer: LmsViewer,
  input: { code: string; consentVersion: string },
  now: Date = new Date(),
): Promise<ProgramSummary> {
  if (input.consentVersion !== PROGRAM_CONSENT_VERSION) {
    throw new LmsError(400, 'consent-required', 'Joining needs the current sharing agreement.')
  }
  const program = await repo.findProgramByJoinCode(normalizeJoinCode(input.code))
  if (!program || program.archived) {
    throw new LmsError(
      404,
      'code-not-found',
      'No program uses that code. Check it with your director.',
    )
  }
  const existing = await repo.getMember(program.id, viewer.userId)
  if (existing?.active && existing.role === 'director') {
    throw new LmsError(409, 'already-director', 'You direct this program.')
  }
  await repo.upsertMember({
    programId: program.id,
    userId: viewer.userId,
    role: 'trainee',
    active: true,
    joinedAt: existing?.active ? existing.joinedAt : now.toISOString(),
    consentVersion: input.consentVersion,
  })
  return summarize(program, 'trainee')
}

/** A trainee leaves, or a director removes a trainee. */
export async function removeMember(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  userId: string,
): Promise<void> {
  const target = await repo.getMember(programId, userId)
  if (userId === viewer.userId) {
    if (!target?.active) throw notFound('That membership')
    if (target.role === 'director') {
      const directors = (await repo.listMembers(programId)).filter(
        (member) => member.active && member.role === 'director',
      )
      if (directors.length <= 1) {
        throw new LmsError(
          409,
          'last-director',
          'A program needs a director. Archive the program instead.',
        )
      }
    }
  } else {
    await requireDirector(repo, viewer, programId)
    if (!target?.active || target.role !== 'trainee') throw notFound('That trainee')
  }
  await repo.upsertMember({ ...target, active: false })
}

function personName(person: PersonRow | undefined) {
  return person?.name || person?.email || 'Unnamed account'
}

export async function getProgramDetail(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
): Promise<ProgramDetail> {
  const [program, member] = await Promise.all([
    repo.getProgram(programId),
    repo.getMember(programId, viewer.userId),
  ])
  if (!program || !member?.active) throw notFound('That program')
  if (program.archived && member.role !== 'director') throw notFound('That program')

  const rows = (await repo.listAssignments([programId])).filter((row) =>
    catalogEntryById(row.moduleId),
  )
  const base = {
    ...summarize(program, member.role),
    defaultStepPolicy: program.defaultStepPolicy,
    createdAt: program.createdAt,
  }

  if (member.role !== 'director') {
    return {
      program: base,
      // A trainee sees their own assignments, and never who else an assignment went to.
      assignments: rows
        .filter((row) => isAssignedTo(row, viewer.userId))
        .map((row) => ({ ...toProgramAssignment(row), traineeIds: null })),
      director: null,
    }
  }

  const members = (await repo.listMembers(programId)).filter((entry) => entry.active)
  const traineeMembers = members.filter((entry) => entry.role === 'trainee')
  const traineeIds = traineeMembers.map((entry) => entry.userId)
  const moduleIds = [...new Set(rows.map((row) => row.moduleId))]
  const [people, progressRows] = await Promise.all([
    repo.getPeople(members.map((entry) => entry.userId)),
    traineeIds.length > 0 && moduleIds.length > 0
      ? repo.getProgressForUsers(traineeIds, moduleIds)
      : Promise.resolve([] as ProgressRow[]),
  ])
  const personById = new Map(people.map((person) => [person.userId, person]))

  const trainees: RosterTrainee[] = traineeMembers
    .map((entry) => {
      const person = personById.get(entry.userId)
      return {
        userId: entry.userId,
        name: personName(person),
        email: person?.email ?? null,
        trainingLevel: person?.trainingLevel ?? null,
        professionalRole: person?.professionalRole ?? null,
        joinedAt: entry.joinedAt,
      }
    })
    .sort((a, b) => a.name.localeCompare(b.name))

  // Only what the program assigned to that trainee, whatever else their account holds.
  const assignedTo = (userId: string, moduleId: string) =>
    rows.some((row) => row.moduleId === moduleId && isAssignedTo(row, userId))
  const progress: TraineeModuleProgress[] = progressRows
    .filter((row) => assignedTo(row.userId, row.moduleId))
    .map((row) => ({
      userId: row.userId,
      moduleId: row.moduleId,
      totalUnits: row.totalUnits,
      openedUnits: row.openedUnits,
      doneUnits: row.doneUnits,
      completeUnits: row.completeUnits,
      percent: row.percent,
      markedDone: row.markedDone,
      seconds: row.seconds,
      lastActivityAt: row.lastActivityAt,
    }))

  return {
    program: base,
    assignments: rows.map(toProgramAssignment),
    director: {
      joinCode: program.joinCode,
      trainees,
      directors: members
        .filter((entry) => entry.role === 'director')
        .map((entry) => ({ userId: entry.userId, name: personName(personById.get(entry.userId)) })),
      progress,
    },
  }
}

function toProgramAssignment(row: AssignmentRow): ProgramAssignment {
  return {
    id: row.id,
    moduleId: row.moduleId,
    stepPolicy: row.stepPolicy,
    dueOn: row.dueOn,
    note: row.note,
    createdAt: row.createdAt,
    traineeIds: row.traineeIds,
  }
}

export async function updateProgram(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  patch: {
    name?: string
    institution?: string | null
    defaultStepPolicy?: SharedStepPolicy
    rotateJoinCode?: true
    archived?: boolean
  },
): Promise<void> {
  await requireDirector(repo, viewer, programId)
  let joinCode: string | undefined
  if (patch.rotateJoinCode) {
    for (let attempt = 0; attempt < 5 && !joinCode; attempt += 1) {
      const candidate = generateJoinCode()
      if (!(await repo.findProgramByJoinCode(candidate))) joinCode = candidate
    }
  }
  await repo.updateProgram(programId, {
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.institution !== undefined ? { institution: patch.institution || null } : {}),
    ...(patch.defaultStepPolicy ? { defaultStepPolicy: patch.defaultStepPolicy } : {}),
    ...(joinCode ? { joinCode } : {}),
    ...(patch.archived !== undefined ? { archived: patch.archived } : {}),
  })
}

// ── Assignments ────────────────────────────────────────────────────────────────────────────────

/** `required` only means something where the module has steps to require. */
export function effectiveStepPolicy(moduleId: string, policy: SharedStepPolicy): SharedStepPolicy {
  return policy === 'required' && catalogEntryById(moduleId)?.stepPolicy ? 'required' : 'open'
}

async function validTraineeIds(
  repo: LmsRepository,
  programId: string,
  traineeIds: readonly string[] | null,
): Promise<string[] | null> {
  if (traineeIds === null) return null
  const active = new Set(
    (await repo.listMembers(programId))
      .filter((member) => member.active && member.role === 'trainee')
      .map((member) => member.userId),
  )
  const kept = [...new Set(traineeIds)].filter((id) => active.has(id))
  if (kept.length === 0) {
    throw new LmsError(400, 'no-trainees', 'Choose at least one trainee in this program.')
  }
  return kept
}

export async function createAssignments(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  input: {
    moduleIds: readonly string[]
    stepPolicy: SharedStepPolicy
    dueOn: string | null
    note?: string
    traineeIds: readonly string[] | null
  },
  now: Date = new Date(),
): Promise<{ created: ProgramAssignment[]; alreadyAssigned: string[] }> {
  await requireDirector(repo, viewer, programId)
  const moduleIds = [...new Set(input.moduleIds)]
  const unknown = moduleIds.filter((id) => !catalogEntryById(id))
  if (unknown.length > 0) {
    throw new LmsError(400, 'unknown-module', `Not a catalog module: ${unknown.join(', ')}.`)
  }
  const traineeIds = await validTraineeIds(repo, programId, input.traineeIds)
  const existing = await repo.listAssignments([programId])
  const taken = new Set(existing.map((row) => row.moduleId))
  const fresh = moduleIds.filter((id) => !taken.has(id))
  if (existing.length + fresh.length > MAX_ACTIVE_ASSIGNMENTS) {
    throw new LmsError(
      409,
      'too-many-assignments',
      'This program has the most assignments allowed.',
    )
  }

  const at = now.toISOString()
  const created = await repo.createAssignments(
    fresh.map((moduleId) => ({
      programId,
      moduleId,
      stepPolicy: effectiveStepPolicy(moduleId, input.stepPolicy),
      dueOn: input.dueOn,
      note: input.note || null,
      traineeIds,
      createdBy: viewer.userId,
      createdAt: at,
    })),
  )
  return {
    created: created.map(toProgramAssignment),
    alreadyAssigned: moduleIds.filter((id) => taken.has(id)),
  }
}

async function requireAssignment(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  assignmentId: string,
) {
  await requireDirector(repo, viewer, programId)
  const assignment = await repo.getAssignment(assignmentId)
  if (!assignment || assignment.programId !== programId) throw notFound('That assignment')
  return assignment
}

export async function updateAssignment(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  assignmentId: string,
  patch: {
    stepPolicy?: SharedStepPolicy
    dueOn?: string | null
    note?: string | null
    traineeIds?: readonly string[] | null
  },
): Promise<void> {
  const assignment = await requireAssignment(repo, viewer, programId, assignmentId)
  await repo.updateAssignment(assignmentId, {
    ...(patch.stepPolicy
      ? { stepPolicy: effectiveStepPolicy(assignment.moduleId, patch.stepPolicy) }
      : {}),
    ...(patch.dueOn !== undefined ? { dueOn: patch.dueOn } : {}),
    ...(patch.note !== undefined ? { note: patch.note || null } : {}),
    ...(patch.traineeIds !== undefined
      ? { traineeIds: await validTraineeIds(repo, programId, patch.traineeIds) }
      : {}),
  })
}

export async function archiveAssignment(
  repo: LmsRepository,
  viewer: LmsViewer,
  programId: string,
  assignmentId: string,
  now: Date = new Date(),
): Promise<void> {
  await requireAssignment(repo, viewer, programId, assignmentId)
  await repo.archiveAssignment(assignmentId, now.toISOString())
}

// ── Director access ────────────────────────────────────────────────────────────────────────────

export async function requestDirectorAccess(
  repo: LmsRepository,
  viewer: LmsViewer,
  input: { programName: string; institution: string; roleTitle: string; message?: string },
  now: Date = new Date(),
): Promise<DirectorAccess> {
  if (viewer.isAdmin || (await repo.hasDirectorAccess(viewer.userId))) {
    return { granted: true, request: null }
  }
  const latest = await repo.getLatestDirectorRequest(viewer.userId)
  if (latest?.status === 'pending') {
    throw new LmsError(409, 'request-pending', 'Your request is already waiting for review.')
  }
  const created = await repo.createDirectorRequest({
    userId: viewer.userId,
    programName: input.programName,
    institution: input.institution,
    roleTitle: input.roleTitle,
    message: input.message || null,
    createdAt: now.toISOString(),
  })
  return { granted: false, request: { status: created.status, at: created.createdAt } }
}

export async function listDirectorRequests(
  repo: LmsRepository,
  viewer: LmsViewer,
): Promise<DirectorRequestView[]> {
  if (!viewer.isAdmin) throw notAllowed()
  const rows = await repo.listDirectorRequests()
  const people = new Map(
    (await repo.getPeople([...new Set(rows.map((row) => row.userId))])).map((person) => [
      person.userId,
      person,
    ]),
  )
  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    name: personName(people.get(row.userId)),
    email: people.get(row.userId)?.email ?? null,
    programName: row.programName,
    institution: row.institution,
    roleTitle: row.roleTitle,
    message: row.message,
    status: row.status,
    createdAt: row.createdAt,
  }))
}

export async function decideDirectorRequest(
  repo: LmsRepository,
  viewer: LmsViewer,
  input: { requestId: string; decision: 'approved' | 'declined' },
  now: Date = new Date(),
): Promise<void> {
  if (!viewer.isAdmin) throw notAllowed()
  const request = await repo.getDirectorRequest(input.requestId)
  if (!request) throw notFound('That request')
  if (request.status !== 'pending') {
    throw new LmsError(409, 'already-decided', 'That request has already been decided.')
  }
  const at = now.toISOString()
  await repo.decideDirectorRequest(request.id, input.decision, viewer.userId, at)
  if (input.decision === 'approved')
    await repo.grantDirectorAccess(request.userId, viewer.userId, at)
}
