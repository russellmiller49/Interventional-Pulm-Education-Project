import { z } from 'zod'

import type { StudyPlan } from './plan/types'

/*
 * What crosses the wire between the learner pages and `/api/lms/*`. Types and validation only, so
 * both sides can import it.
 *
 * The privacy line, stated once: a learner's account holds, per catalog module, how many units
 * were opened, done and finished with every step done, time on the module, and dates. It never
 * holds an answer, a choice, a score or anything about correctness. A program director sees those
 * same summaries for their own active trainees, and only for modules the program assigned.
 */

export const moduleIdSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9][a-z0-9-]*$/)

const unitIdSchema = z.string().min(1).max(200)
const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const isoDateTimeSchema = z.string().datetime({ offset: true })

export const unitStateSchema = z.enum(['opened', 'done', 'complete'])
export type SharedUnitState = z.infer<typeof unitStateSchema>

/** One module's summary, as a learner's browser reports it. */
export const moduleProgressSchema = z
  .object({
    moduleId: moduleIdSchema,
    totalUnits: z.number().int().min(0).max(500),
    openedUnits: z.number().int().min(0).max(500),
    doneUnits: z.number().int().min(0).max(500),
    completeUnits: z.number().int().min(0).max(500),
    percent: z.number().int().min(0).max(100),
    markedDone: z.boolean(),
    seconds: z.number().int().min(0).max(31_536_000),
    lastActivityAt: isoDateTimeSchema.nullable(),
    /** Unit id → state, for the units the learner has touched. */
    units: z
      .record(unitIdSchema, unitStateSchema)
      .refine((value) => Object.keys(value).length <= 256),
  })
  .strict()
export type ModuleProgressSummary = z.infer<typeof moduleProgressSchema>

export const progressBatchSchema = z
  .object({ modules: z.array(moduleProgressSchema).min(1).max(64) })
  .strict()

export const studyPlanSchema = z
  .object({
    version: z.literal(1),
    focus: z.array(z.string().min(1).max(64)).max(16),
    moduleIds: z.array(moduleIdSchema).max(64),
    minutesPerDay: z.number().int().min(10).max(240),
    studyDays: z.array(z.number().int().min(0).max(6)).max(7),
    startOn: isoDateSchema,
    targetOn: isoDateSchema.nullable(),
    updatedAt: isoDateTimeSchema,
  })
  .strict()

export const stepPolicySchema = z.enum(['open', 'required'])
export type SharedStepPolicy = z.infer<typeof stepPolicySchema>

export const programNameSchema = z.string().trim().min(2).max(120)

export const createProgramSchema = z
  .object({
    name: programNameSchema,
    institution: z.string().trim().max(160).optional(),
    defaultStepPolicy: stepPolicySchema.optional(),
  })
  .strict()

export const updateProgramSchema = z
  .object({
    name: programNameSchema.optional(),
    institution: z.string().trim().max(160).nullable().optional(),
    defaultStepPolicy: stepPolicySchema.optional(),
    rotateJoinCode: z.literal(true).optional(),
    archived: z.boolean().optional(),
  })
  .strict()

/** The exact consent a trainee gives when joining; a change of meaning needs a new version. */
export const PROGRAM_CONSENT_VERSION = '2026-11-29'
export const PROGRAM_CONSENT_TEXT =
  'I agree to share with this program’s directors my name, email and training level, and, for the modules this program assigns to me: how much of each I have opened and finished, whether every step was completed, the time I spent, and the dates. My answers are never shared. I can leave the program at any time, which stops the sharing.'

export const joinProgramSchema = z
  .object({
    code: z.string().trim().min(6).max(16),
    consentVersion: z.literal(PROGRAM_CONSENT_VERSION),
  })
  .strict()

export const createAssignmentSchema = z
  .object({
    moduleIds: z.array(moduleIdSchema).min(1).max(24),
    stepPolicy: stepPolicySchema,
    dueOn: isoDateSchema.nullable(),
    note: z.string().trim().max(500).optional(),
    /** Null assigns to every trainee, including ones who join later. */
    traineeIds: z.array(z.string().uuid()).min(1).max(500).nullable(),
  })
  .strict()

export const updateAssignmentSchema = z
  .object({
    stepPolicy: stepPolicySchema.optional(),
    dueOn: isoDateSchema.nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
    traineeIds: z.array(z.string().uuid()).min(1).max(500).nullable().optional(),
  })
  .strict()

export const directorRequestSchema = z
  .object({
    programName: programNameSchema,
    institution: z.string().trim().min(2).max(160),
    roleTitle: z.string().trim().min(2).max(120),
    message: z.string().trim().max(1000).optional(),
  })
  .strict()

export const decideDirectorRequestSchema = z
  .object({ requestId: z.string().uuid(), decision: z.enum(['approved', 'declined']) })
  .strict()

// ── Views ──────────────────────────────────────────────────────────────────────────────────────

export type ProgramRole = 'director' | 'trainee'

export interface ProgramSummary {
  readonly id: string
  readonly name: string
  readonly institution: string | null
  readonly role: ProgramRole
  readonly archived: boolean
}

/** An assignment as the learner it is assigned to sees it. */
export interface MyAssignment {
  readonly id: string
  readonly programId: string
  readonly programName: string
  readonly moduleId: string
  readonly stepPolicy: SharedStepPolicy
  readonly dueOn: string | null
  readonly note: string | null
  readonly assignedAt: string
}

export interface DirectorAccess {
  /** May create programs. */
  readonly granted: boolean
  readonly request: {
    readonly status: 'pending' | 'approved' | 'declined'
    readonly at: string
  } | null
}

export interface LmsMe {
  /**
   * `account`: a signed-in account backed by the database. `demo`: a development server with no
   * database, holding sample data that is reset with the server. `local`: nothing to load, and
   * everything stays in this browser.
   */
  readonly mode: 'account' | 'demo' | 'local'
  /** Why `local`, when the reason is that storage is missing rather than nobody being signed in. */
  readonly storage: 'ready' | 'unavailable'
  readonly userId: string | null
  readonly isAdmin: boolean
  readonly programs: readonly ProgramSummary[]
  readonly assignments: readonly MyAssignment[]
  readonly director: DirectorAccess
  readonly plan: StudyPlan | null
  readonly progress: readonly ModuleProgressSummary[]
}

export interface RosterTrainee {
  readonly userId: string
  readonly name: string
  readonly email: string | null
  readonly trainingLevel: string | null
  readonly professionalRole: string | null
  readonly joinedAt: string
}

export interface ProgramAssignment {
  readonly id: string
  readonly moduleId: string
  readonly stepPolicy: SharedStepPolicy
  readonly dueOn: string | null
  readonly note: string | null
  readonly createdAt: string
  /** Null: every trainee. Otherwise the trainees it is assigned to. */
  readonly traineeIds: readonly string[] | null
}

/** One trainee's summary on one assigned module. */
export interface TraineeModuleProgress {
  readonly userId: string
  readonly moduleId: string
  readonly totalUnits: number
  readonly openedUnits: number
  readonly doneUnits: number
  readonly completeUnits: number
  readonly percent: number
  readonly markedDone: boolean
  readonly seconds: number
  readonly lastActivityAt: string | null
}

export interface ProgramDetail {
  readonly program: ProgramSummary & {
    readonly defaultStepPolicy: SharedStepPolicy
    readonly createdAt: string
  }
  readonly assignments: readonly ProgramAssignment[]
  /** Present for a director only. */
  readonly director: {
    readonly joinCode: string
    readonly trainees: readonly RosterTrainee[]
    readonly directors: readonly { readonly userId: string; readonly name: string }[]
    readonly progress: readonly TraineeModuleProgress[]
  } | null
}

export interface DirectorRequestView {
  readonly id: string
  readonly userId: string
  readonly name: string
  readonly email: string | null
  readonly programName: string
  readonly institution: string
  readonly roleTitle: string
  readonly message: string | null
  readonly status: 'pending' | 'approved' | 'declined'
  readonly createdAt: string
}

export interface LmsApiError {
  readonly error: string
  readonly code: string
}
