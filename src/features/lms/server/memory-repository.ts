import { randomUUID } from 'node:crypto'

import type { ModuleProgressSummary } from '../shared'
import type { StudyPlan } from '../plan/types'
import type {
  AssignmentRow,
  DirectorRequestRow,
  LmsRepository,
  MemberRow,
  PersonRow,
  ProgramRow,
  ProgressRow,
} from './repository'

/** Everything the memory repository holds. Plain data, so a demo server can seed and reset it. */
export interface MemoryLmsState {
  programs: ProgramRow[]
  members: MemberRow[]
  assignments: (AssignmentRow & { archivedAt?: string })[]
  progress: ProgressRow[]
  plans: Record<string, StudyPlan>
  people: PersonRow[]
  directorAccess: string[]
  directorRequests: DirectorRequestRow[]
}

export function emptyMemoryState(): MemoryLmsState {
  return {
    programs: [],
    members: [],
    assignments: [],
    progress: [],
    plans: {},
    people: [],
    directorAccess: [],
    directorRequests: [],
  }
}

function toAssignmentRow(row: MemoryLmsState['assignments'][number]): AssignmentRow {
  return {
    id: row.id,
    programId: row.programId,
    moduleId: row.moduleId,
    stepPolicy: row.stepPolicy,
    dueOn: row.dueOn,
    note: row.note,
    traineeIds: row.traineeIds,
    createdBy: row.createdBy,
    createdAt: row.createdAt,
  }
}

/** The repository over an in-memory state: for tests, and for a server with no database. */
export function createMemoryRepository(state: MemoryLmsState = emptyMemoryState()): LmsRepository {
  return {
    async getProgress(userId) {
      return state.progress.filter((row) => row.userId === userId)
    },
    async upsertProgress(userId, modules: readonly ModuleProgressSummary[], at) {
      for (const entry of modules) {
        state.progress = state.progress.filter(
          (row) => !(row.userId === userId && row.moduleId === entry.moduleId),
        )
        state.progress.push({ ...entry, userId, updatedAt: at })
      }
    },
    async getProgressForUsers(userIds, moduleIds) {
      const users = new Set(userIds)
      const modules = new Set(moduleIds)
      return state.progress.filter((row) => users.has(row.userId) && modules.has(row.moduleId))
    },
    async getPlan(userId) {
      return state.plans[userId] ?? null
    },
    async savePlan(userId, plan) {
      state.plans[userId] = plan
    },

    async createProgram(input, at) {
      const program: ProgramRow = { ...input, id: randomUUID(), archived: false, createdAt: at }
      state.programs.push(program)
      return program
    },
    async getProgram(programId) {
      return state.programs.find((program) => program.id === programId) ?? null
    },
    async getPrograms(programIds) {
      const ids = new Set(programIds)
      return state.programs.filter((program) => ids.has(program.id))
    },
    async findProgramByJoinCode(joinCode) {
      return state.programs.find((program) => program.joinCode === joinCode) ?? null
    },
    async updateProgram(programId, patch) {
      state.programs = state.programs.map((program) =>
        program.id === programId ? { ...program, ...patch } : program,
      )
    },

    async getMember(programId, userId) {
      return (
        state.members.find((row) => row.programId === programId && row.userId === userId) ?? null
      )
    },
    async listMemberships(userId) {
      return state.members.filter((row) => row.userId === userId)
    },
    async listMembers(programId) {
      return state.members.filter((row) => row.programId === programId)
    },
    async upsertMember(member) {
      state.members = state.members.filter(
        (row) => !(row.programId === member.programId && row.userId === member.userId),
      )
      state.members.push(member)
    },

    async listAssignments(programIds) {
      const ids = new Set(programIds)
      return state.assignments
        .filter((row) => ids.has(row.programId) && !row.archivedAt)
        .map(toAssignmentRow)
    },
    async getAssignment(assignmentId) {
      const found = state.assignments.find((row) => row.id === assignmentId && !row.archivedAt)
      return found ? toAssignmentRow(found) : null
    },
    async createAssignments(rows) {
      const created = rows.map((row) => ({ ...row, id: randomUUID() }))
      state.assignments.push(...created)
      return created
    },
    async updateAssignment(assignmentId, patch) {
      state.assignments = state.assignments.map((row) =>
        row.id === assignmentId ? { ...row, ...patch } : row,
      )
    },
    async archiveAssignment(assignmentId, at) {
      state.assignments = state.assignments.map((row) =>
        row.id === assignmentId ? { ...row, archivedAt: at } : row,
      )
    },

    async getPeople(userIds) {
      const ids = new Set(userIds)
      return state.people.filter((person) => ids.has(person.userId))
    },

    async hasDirectorAccess(userId) {
      return state.directorAccess.includes(userId)
    },
    async grantDirectorAccess(userId) {
      if (!state.directorAccess.includes(userId)) state.directorAccess.push(userId)
    },
    async getLatestDirectorRequest(userId) {
      return (
        state.directorRequests
          .filter((row) => row.userId === userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null
      )
    },
    async getDirectorRequest(requestId) {
      return state.directorRequests.find((row) => row.id === requestId) ?? null
    },
    async createDirectorRequest(input) {
      const row: DirectorRequestRow = {
        ...input,
        id: randomUUID(),
        status: 'pending',
        decidedAt: null,
      }
      state.directorRequests.push(row)
      return row
    },
    async listDirectorRequests() {
      return [...state.directorRequests].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    },
    async decideDirectorRequest(requestId, status, _decidedBy, at) {
      state.directorRequests = state.directorRequests.map((row) =>
        row.id === requestId ? { ...row, status, decidedAt: at } : row,
      )
    },
  }
}
