import type { SupabaseClient } from '@supabase/supabase-js'

import type { ModuleProgressSummary, SharedUnitState } from '../shared'
import type { StudyPlan } from '../plan/types'
import { studyPlanSchema } from '../shared'
import type {
  AssignmentRow,
  DirectorRequestRow,
  LmsRepository,
  MemberRow,
  PersonRow,
  ProgramRow,
  ProgressRow,
} from './repository'

/*
 * The repository over the main-site Supabase project, with the service role. Tables:
 * `supabase/migrations/20261129120000_lms_programs_and_progress.sql`. Every caller is
 * `service.ts`, behind an authenticated API route; this file applies no access rule of its own.
 *
 * A database error is thrown, never swallowed: the route turns it into "storage unavailable", so
 * a missing migration reads as that and never as an empty program.
 */

type Row = Record<string, unknown>

function fail(operation: string, error: { message: string } | null): never {
  throw new Error(`LMS storage: ${operation} failed${error ? `: ${error.message}` : ''}`)
}

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const textOrNull = (value: unknown) => (typeof value === 'string' && value ? value : null)
const count = (value: unknown) => (typeof value === 'number' ? value : 0)

function toProgram(row: Row): ProgramRow {
  return {
    id: text(row.id),
    name: text(row.name),
    institution: textOrNull(row.institution),
    joinCode: text(row.join_code),
    defaultStepPolicy: row.default_step_policy === 'required' ? 'required' : 'open',
    archived: row.archived_at !== null && row.archived_at !== undefined,
    createdBy: text(row.created_by),
    createdAt: text(row.created_at),
  }
}

function toMember(row: Row): MemberRow {
  return {
    programId: text(row.program_id),
    userId: text(row.user_id),
    role: row.role === 'director' ? 'director' : 'trainee',
    active: row.active === true,
    joinedAt: text(row.joined_at),
    consentVersion: textOrNull(row.consent_version),
  }
}

function toAssignment(row: Row): AssignmentRow {
  return {
    id: text(row.id),
    programId: text(row.program_id),
    moduleId: text(row.module_id),
    stepPolicy: row.step_policy === 'required' ? 'required' : 'open',
    dueOn: textOrNull(row.due_on),
    note: textOrNull(row.note),
    traineeIds: Array.isArray(row.trainee_ids)
      ? row.trainee_ids.filter((id): id is string => typeof id === 'string')
      : null,
    createdBy: text(row.created_by),
    createdAt: text(row.created_at),
  }
}

function toUnits(value: unknown): Record<string, SharedUnitState> {
  const units: Record<string, SharedUnitState> = {}
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const [unitId, state] of Object.entries(value)) {
      if (state === 'opened' || state === 'done' || state === 'complete') units[unitId] = state
    }
  }
  return units
}

function toProgress(row: Row): ProgressRow {
  return {
    userId: text(row.user_id),
    moduleId: text(row.module_id),
    totalUnits: count(row.total_units),
    openedUnits: count(row.opened_units),
    doneUnits: count(row.done_units),
    completeUnits: count(row.complete_units),
    percent: count(row.percent_complete),
    markedDone: row.marked_done === true,
    seconds: count(row.seconds),
    lastActivityAt: row.last_activity_at
      ? new Date(text(row.last_activity_at)).toISOString()
      : null,
    units: toUnits(row.unit_states),
    updatedAt: text(row.updated_at),
  }
}

function toRequest(row: Row): DirectorRequestRow {
  const status = row.status === 'approved' || row.status === 'declined' ? row.status : 'pending'
  return {
    id: text(row.id),
    userId: text(row.user_id),
    programName: text(row.program_name),
    institution: text(row.institution),
    roleTitle: text(row.role_title),
    message: textOrNull(row.message),
    status,
    createdAt: text(row.created_at),
    decidedAt: textOrNull(row.decided_at),
  }
}

const PROGRESS_COLUMNS =
  'user_id,module_id,total_units,opened_units,done_units,complete_units,percent_complete,marked_done,seconds,unit_states,last_activity_at,updated_at'

export function createSupabaseRepository(db: SupabaseClient): LmsRepository {
  return {
    async getProgress(userId) {
      const { data, error } = await db
        .from('lms_module_progress')
        .select(PROGRESS_COLUMNS)
        .eq('user_id', userId)
      if (error) fail('read progress', error)
      return (data ?? []).map((row) => toProgress(row as Row))
    },
    async upsertProgress(userId, modules: readonly ModuleProgressSummary[], at) {
      if (modules.length === 0) return
      const { error } = await db.from('lms_module_progress').upsert(
        modules.map((entry) => ({
          user_id: userId,
          module_id: entry.moduleId,
          total_units: entry.totalUnits,
          opened_units: entry.openedUnits,
          done_units: entry.doneUnits,
          complete_units: entry.completeUnits,
          percent_complete: entry.percent,
          marked_done: entry.markedDone,
          seconds: entry.seconds,
          unit_states: entry.units,
          last_activity_at: entry.lastActivityAt,
          updated_at: at,
        })),
        { onConflict: 'user_id,module_id' },
      )
      if (error) fail('save progress', error)
    },
    async getProgressForUsers(userIds, moduleIds) {
      if (userIds.length === 0 || moduleIds.length === 0) return []
      const { data, error } = await db
        .from('lms_module_progress')
        .select(PROGRESS_COLUMNS)
        .in('user_id', [...userIds])
        .in('module_id', [...moduleIds])
      if (error) fail('read trainee progress', error)
      return (data ?? []).map((row) => toProgress(row as Row))
    },
    async getPlan(userId) {
      const { data, error } = await db
        .from('lms_study_plans')
        .select('plan')
        .eq('user_id', userId)
        .maybeSingle()
      if (error) fail('read plan', error)
      const parsed = studyPlanSchema.safeParse((data as Row | null)?.plan)
      return parsed.success ? (parsed.data as StudyPlan) : null
    },
    async savePlan(userId, plan) {
      const { error } = await db
        .from('lms_study_plans')
        .upsert(
          { user_id: userId, plan, updated_at: new Date().toISOString() },
          { onConflict: 'user_id' },
        )
      if (error) fail('save plan', error)
    },

    async createProgram(input, at) {
      const { data, error } = await db
        .from('lms_programs')
        .insert({
          name: input.name,
          institution: input.institution,
          join_code: input.joinCode,
          default_step_policy: input.defaultStepPolicy,
          created_by: input.createdBy,
          created_at: at,
          updated_at: at,
        })
        .select('*')
        .single()
      if (error || !data) fail('create program', error)
      return toProgram(data as Row)
    },
    async getProgram(programId) {
      const { data, error } = await db
        .from('lms_programs')
        .select('*')
        .eq('id', programId)
        .maybeSingle()
      if (error) fail('read program', error)
      return data ? toProgram(data as Row) : null
    },
    async getPrograms(programIds) {
      if (programIds.length === 0) return []
      const { data, error } = await db
        .from('lms_programs')
        .select('*')
        .in('id', [...programIds])
      if (error) fail('read programs', error)
      return (data ?? []).map((row) => toProgram(row as Row))
    },
    async findProgramByJoinCode(joinCode) {
      const { data, error } = await db
        .from('lms_programs')
        .select('*')
        .eq('join_code', joinCode)
        .maybeSingle()
      if (error) fail('find program', error)
      return data ? toProgram(data as Row) : null
    },
    async updateProgram(programId, patch) {
      const now = new Date().toISOString()
      const { error } = await db
        .from('lms_programs')
        .update({
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.institution !== undefined ? { institution: patch.institution } : {}),
          ...(patch.defaultStepPolicy ? { default_step_policy: patch.defaultStepPolicy } : {}),
          ...(patch.joinCode ? { join_code: patch.joinCode } : {}),
          ...(patch.archived !== undefined ? { archived_at: patch.archived ? now : null } : {}),
          updated_at: now,
        })
        .eq('id', programId)
      if (error) fail('update program', error)
    },

    async getMember(programId, userId) {
      const { data, error } = await db
        .from('lms_program_members')
        .select('*')
        .eq('program_id', programId)
        .eq('user_id', userId)
        .maybeSingle()
      if (error) fail('read membership', error)
      return data ? toMember(data as Row) : null
    },
    async listMemberships(userId) {
      const { data, error } = await db.from('lms_program_members').select('*').eq('user_id', userId)
      if (error) fail('read memberships', error)
      return (data ?? []).map((row) => toMember(row as Row))
    },
    async listMembers(programId) {
      const { data, error } = await db
        .from('lms_program_members')
        .select('*')
        .eq('program_id', programId)
      if (error) fail('read members', error)
      return (data ?? []).map((row) => toMember(row as Row))
    },
    async upsertMember(member) {
      const { error } = await db.from('lms_program_members').upsert(
        {
          program_id: member.programId,
          user_id: member.userId,
          role: member.role,
          active: member.active,
          consent_version: member.consentVersion,
          joined_at: member.joinedAt,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'program_id,user_id' },
      )
      if (error) fail('save membership', error)
    },

    async listAssignments(programIds) {
      if (programIds.length === 0) return []
      const { data, error } = await db
        .from('lms_assignments')
        .select('*')
        .in('program_id', [...programIds])
        .is('archived_at', null)
        .order('created_at', { ascending: true })
      if (error) fail('read assignments', error)
      return (data ?? []).map((row) => toAssignment(row as Row))
    },
    async getAssignment(assignmentId) {
      const { data, error } = await db
        .from('lms_assignments')
        .select('*')
        .eq('id', assignmentId)
        .is('archived_at', null)
        .maybeSingle()
      if (error) fail('read assignment', error)
      return data ? toAssignment(data as Row) : null
    },
    async createAssignments(rows) {
      if (rows.length === 0) return []
      const { data, error } = await db
        .from('lms_assignments')
        .insert(
          rows.map((row) => ({
            program_id: row.programId,
            module_id: row.moduleId,
            step_policy: row.stepPolicy,
            due_on: row.dueOn,
            note: row.note,
            trainee_ids: row.traineeIds,
            created_by: row.createdBy,
            created_at: row.createdAt,
            updated_at: row.createdAt,
          })),
        )
        .select('*')
      if (error) fail('create assignments', error)
      return (data ?? []).map((row) => toAssignment(row as Row))
    },
    async updateAssignment(assignmentId, patch) {
      const { error } = await db
        .from('lms_assignments')
        .update({
          ...(patch.stepPolicy ? { step_policy: patch.stepPolicy } : {}),
          ...(patch.dueOn !== undefined ? { due_on: patch.dueOn } : {}),
          ...(patch.note !== undefined ? { note: patch.note } : {}),
          ...(patch.traineeIds !== undefined ? { trainee_ids: patch.traineeIds } : {}),
          updated_at: new Date().toISOString(),
        })
        .eq('id', assignmentId)
      if (error) fail('update assignment', error)
    },
    async archiveAssignment(assignmentId, at) {
      const { error } = await db
        .from('lms_assignments')
        .update({ archived_at: at, updated_at: at })
        .eq('id', assignmentId)
      if (error) fail('archive assignment', error)
    },

    async getPeople(userIds) {
      if (userIds.length === 0) return []
      const { data, error } = await db
        .from('site_profiles')
        .select('id,email,first_name,last_name,training_level,professional_role')
        .in('id', [...userIds])
      if (error) fail('read profiles', error)
      return (data ?? []).map((value): PersonRow => {
        const row = value as Row
        return {
          userId: text(row.id),
          name: [text(row.first_name).trim(), text(row.last_name).trim()].filter(Boolean).join(' '),
          email: textOrNull(row.email),
          trainingLevel: textOrNull(row.training_level),
          professionalRole: textOrNull(row.professional_role),
        }
      })
    },

    async hasDirectorAccess(userId) {
      const { data, error } = await db
        .from('lms_director_access')
        .select('user_id')
        .eq('user_id', userId)
        .maybeSingle()
      if (error) fail('read director access', error)
      return Boolean(data)
    },
    async grantDirectorAccess(userId, grantedBy, at) {
      const { error } = await db
        .from('lms_director_access')
        .upsert(
          { user_id: userId, granted_by: grantedBy, granted_at: at },
          { onConflict: 'user_id' },
        )
      if (error) fail('grant director access', error)
    },
    async getLatestDirectorRequest(userId) {
      const { data, error } = await db
        .from('lms_director_requests')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      if (error) fail('read director request', error)
      return data ? toRequest(data as Row) : null
    },
    async getDirectorRequest(requestId) {
      const { data, error } = await db
        .from('lms_director_requests')
        .select('*')
        .eq('id', requestId)
        .maybeSingle()
      if (error) fail('read director request', error)
      return data ? toRequest(data as Row) : null
    },
    async createDirectorRequest(input) {
      const { data, error } = await db
        .from('lms_director_requests')
        .insert({
          user_id: input.userId,
          program_name: input.programName,
          institution: input.institution,
          role_title: input.roleTitle,
          message: input.message,
          created_at: input.createdAt,
        })
        .select('*')
        .single()
      if (error || !data) fail('create director request', error)
      return toRequest(data as Row)
    },
    async listDirectorRequests() {
      const { data, error } = await db
        .from('lms_director_requests')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200)
      if (error) fail('list director requests', error)
      return (data ?? []).map((row) => toRequest(row as Row))
    },
    async decideDirectorRequest(requestId, status, decidedBy, at) {
      const { error } = await db
        .from('lms_director_requests')
        .update({ status, decided_by: decidedBy, decided_at: at })
        .eq('id', requestId)
      if (error) fail('decide director request', error)
    },
  }
}
