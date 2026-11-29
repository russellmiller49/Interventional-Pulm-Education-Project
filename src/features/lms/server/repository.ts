import type { ModuleProgressSummary, ProgramRole, SharedStepPolicy } from '../shared'
import type { StudyPlan } from '../plan/types'

/*
 * Storage for the LMS layer, as an interface: the service (`service.ts`) holds every rule about
 * who may see or change what, and never talks to a database directly. Two implementations:
 * `supabase-repository.ts` for a deployed site, and `memory-repository.ts` for tests and for a
 * development server that has no database.
 */

export interface ProgramRow {
  readonly id: string
  readonly name: string
  readonly institution: string | null
  readonly joinCode: string
  readonly defaultStepPolicy: SharedStepPolicy
  readonly archived: boolean
  readonly createdBy: string
  readonly createdAt: string
}

export interface MemberRow {
  readonly programId: string
  readonly userId: string
  readonly role: ProgramRole
  readonly active: boolean
  readonly joinedAt: string
  readonly consentVersion: string | null
}

export interface AssignmentRow {
  readonly id: string
  readonly programId: string
  readonly moduleId: string
  readonly stepPolicy: SharedStepPolicy
  readonly dueOn: string | null
  readonly note: string | null
  readonly traineeIds: readonly string[] | null
  readonly createdBy: string
  readonly createdAt: string
}

export interface PersonRow {
  readonly userId: string
  readonly name: string
  readonly email: string | null
  readonly trainingLevel: string | null
  readonly professionalRole: string | null
}

export interface ProgressRow extends ModuleProgressSummary {
  readonly userId: string
  readonly updatedAt: string
}

export interface DirectorRequestRow {
  readonly id: string
  readonly userId: string
  readonly programName: string
  readonly institution: string
  readonly roleTitle: string
  readonly message: string | null
  readonly status: 'pending' | 'approved' | 'declined'
  readonly createdAt: string
  readonly decidedAt: string | null
}

export interface LmsRepository {
  // Learner
  getProgress(userId: string): Promise<ProgressRow[]>
  upsertProgress(
    userId: string,
    modules: readonly ModuleProgressSummary[],
    at: string,
  ): Promise<void>
  getProgressForUsers(
    userIds: readonly string[],
    moduleIds: readonly string[],
  ): Promise<ProgressRow[]>
  getPlan(userId: string): Promise<StudyPlan | null>
  savePlan(userId: string, plan: StudyPlan): Promise<void>

  // Programs
  createProgram(
    input: Omit<ProgramRow, 'id' | 'createdAt' | 'archived'>,
    at: string,
  ): Promise<ProgramRow>
  getProgram(programId: string): Promise<ProgramRow | null>
  getPrograms(programIds: readonly string[]): Promise<ProgramRow[]>
  findProgramByJoinCode(joinCode: string): Promise<ProgramRow | null>
  updateProgram(
    programId: string,
    patch: Partial<
      Pick<ProgramRow, 'name' | 'institution' | 'defaultStepPolicy' | 'joinCode' | 'archived'>
    >,
  ): Promise<void>

  // Membership
  getMember(programId: string, userId: string): Promise<MemberRow | null>
  listMemberships(userId: string): Promise<MemberRow[]>
  listMembers(programId: string): Promise<MemberRow[]>
  upsertMember(member: MemberRow): Promise<void>

  // Assignments (archived ones are never returned)
  listAssignments(programIds: readonly string[]): Promise<AssignmentRow[]>
  getAssignment(assignmentId: string): Promise<AssignmentRow | null>
  createAssignments(rows: readonly Omit<AssignmentRow, 'id'>[]): Promise<AssignmentRow[]>
  updateAssignment(
    assignmentId: string,
    patch: Partial<Pick<AssignmentRow, 'stepPolicy' | 'dueOn' | 'note' | 'traineeIds'>>,
  ): Promise<void>
  archiveAssignment(assignmentId: string, at: string): Promise<void>

  // People
  getPeople(userIds: readonly string[]): Promise<PersonRow[]>

  // Director access
  hasDirectorAccess(userId: string): Promise<boolean>
  grantDirectorAccess(userId: string, grantedBy: string, at: string): Promise<void>
  getLatestDirectorRequest(userId: string): Promise<DirectorRequestRow | null>
  getDirectorRequest(requestId: string): Promise<DirectorRequestRow | null>
  createDirectorRequest(
    input: Omit<DirectorRequestRow, 'id' | 'status' | 'decidedAt'>,
  ): Promise<DirectorRequestRow>
  listDirectorRequests(): Promise<DirectorRequestRow[]>
  decideDirectorRequest(
    requestId: string,
    status: 'approved' | 'declined',
    decidedBy: string,
    at: string,
  ): Promise<void>
}
