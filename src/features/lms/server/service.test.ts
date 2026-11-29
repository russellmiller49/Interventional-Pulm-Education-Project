import { PROGRAM_CONSENT_VERSION, type ModuleProgressSummary } from '../shared'
import { LmsError } from './errors'
import { createMemoryRepository, emptyMemoryState, type MemoryLmsState } from './memory-repository'
import {
  archiveAssignment,
  createAssignments,
  createProgram,
  decideDirectorRequest,
  effectiveStepPolicy,
  generateJoinCode,
  getMe,
  getProgramDetail,
  joinProgram,
  listDirectorRequests,
  mergeProgress,
  normalizeJoinCode,
  removeMember,
  requestDirectorAccess,
  saveProgress,
  savePlan,
  updateAssignment,
  updateProgram,
  type LmsViewer,
} from './service'

const director: LmsViewer = { userId: '11111111-1111-4111-8111-111111111111', isAdmin: false }
const trainee: LmsViewer = { userId: '22222222-2222-4222-8222-222222222222', isAdmin: false }
const other: LmsViewer = { userId: '33333333-3333-4333-8333-333333333333', isAdmin: false }
const outsider: LmsViewer = { userId: '44444444-4444-4444-8444-444444444444', isAdmin: false }
const admin: LmsViewer = { userId: '55555555-5555-4555-8555-555555555555', isAdmin: true }

const consent = { consentVersion: PROGRAM_CONSENT_VERSION }

function summary(
  moduleId: string,
  over: Partial<ModuleProgressSummary> = {},
): ModuleProgressSummary {
  return {
    moduleId,
    totalUnits: 10,
    openedUnits: 4,
    doneUnits: 2,
    completeUnits: 1,
    percent: 20,
    markedDone: false,
    seconds: 600,
    lastActivityAt: '2026-11-29T10:00:00.000Z',
    units: { a: 'complete', b: 'done', c: 'opened', d: 'opened' },
    ...over,
  }
}

async function expectRefusal(promise: Promise<unknown>, status: number, code?: string) {
  await expect(promise).rejects.toBeInstanceOf(LmsError)
  await promise.catch((error: LmsError) => {
    expect(error.status).toBe(status)
    if (code) expect(error.code).toBe(code)
  })
}

async function setup() {
  const state: MemoryLmsState = emptyMemoryState()
  state.directorAccess.push(director.userId)
  state.people.push(
    {
      userId: director.userId,
      name: 'Dana Director',
      email: 'dana@example.org',
      trainingLevel: null,
      professionalRole: 'interventional_pulmonologist',
    },
    {
      userId: trainee.userId,
      name: 'Terry Trainee',
      email: 'terry@example.org',
      trainingLevel: 'fellow_year_1',
      professionalRole: 'pccm_fellow',
    },
    {
      userId: other.userId,
      name: 'Olu Other',
      email: 'olu@example.org',
      trainingLevel: 'fellow_year_2',
      professionalRole: 'pccm_fellow',
    },
  )
  const repo = createMemoryRepository(state)
  const program = await createProgram(repo, director, { name: 'Sample Fellowship' })
  const code = state.programs[0].joinCode
  return { repo, state, program, code }
}

describe('join codes', () => {
  it('generates readable codes and normalizes what a trainee types', () => {
    const code = generateJoinCode()
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/)
    expect(normalizeJoinCode(' abcd efgh ')).toBe('ABCD-EFGH')
    expect(normalizeJoinCode('abcd-efgh')).toBe('ABCD-EFGH')
  })
})

describe('creating a program', () => {
  it('needs director access', async () => {
    const repo = createMemoryRepository()
    await expectRefusal(createProgram(repo, outsider, { name: 'Mine' }), 403)
  })

  it('makes the creator its director and lets a site admin create one', async () => {
    const { repo, program } = await setup()
    expect(program.role).toBe('director')
    const me = await getMe(repo, director, 'account')
    expect(me.programs).toEqual([expect.objectContaining({ id: program.id, role: 'director' })])
    const adminProgram = await createProgram(repo, admin, { name: 'Admin Program' })
    expect(adminProgram.role).toBe('director')
  })
})

describe('joining and leaving', () => {
  it('needs the code and the current consent', async () => {
    const { repo, code } = await setup()
    await expectRefusal(
      joinProgram(repo, trainee, { code: 'ZZZZ-ZZZZ', ...consent }),
      404,
      'code-not-found',
    )
    await expectRefusal(
      joinProgram(repo, trainee, { code, consentVersion: '2020-01-01' }),
      400,
      'consent-required',
    )
    const joined = await joinProgram(repo, trainee, {
      code: code.toLowerCase().replace('-', ' '),
      ...consent,
    })
    expect(joined.role).toBe('trainee')
  })

  it('records the consent version with the membership', async () => {
    const { repo, state, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    expect(state.members.find((m) => m.userId === trainee.userId)).toMatchObject({
      role: 'trainee',
      active: true,
      consentVersion: PROGRAM_CONSENT_VERSION,
    })
  })

  it('does not let a director join their own program as a trainee', async () => {
    const { repo, code } = await setup()
    await expectRefusal(joinProgram(repo, director, { code, ...consent }), 409, 'already-director')
  })

  it('lets a trainee leave, which ends the sharing at once', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: null,
    })
    await saveProgress(repo, trainee, [summary('ebus-guided')])
    expect((await getProgramDetail(repo, director, program.id)).director?.progress).toHaveLength(1)

    await removeMember(repo, trainee, program.id, trainee.userId)
    const detail = await getProgramDetail(repo, director, program.id)
    expect(detail.director?.trainees).toEqual([])
    expect(detail.director?.progress).toEqual([])
    expect((await getMe(repo, trainee, 'account')).programs).toEqual([])
    await expectRefusal(getProgramDetail(repo, trainee, program.id), 404)
  })

  it('lets a director remove a trainee but not another program’s, and never the last director', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await expectRefusal(removeMember(repo, other, program.id, trainee.userId), 404)
    await expectRefusal(
      removeMember(repo, director, program.id, director.userId),
      409,
      'last-director',
    )
    await removeMember(repo, director, program.id, trainee.userId)
    expect((await getProgramDetail(repo, director, program.id)).director?.trainees).toEqual([])
  })

  it('refuses a code for an archived program', async () => {
    const { repo, program, code } = await setup()
    await updateProgram(repo, director, program.id, { archived: true })
    await expectRefusal(joinProgram(repo, trainee, { code, ...consent }), 404)
  })
})

describe('what each person can see', () => {
  it('shows a director the roster and progress only on what was assigned to that trainee', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await joinProgram(repo, other, { code, ...consent })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'required',
      dueOn: '2026-12-20',
      traineeIds: null,
    })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['baxter-crrt'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: [trainee.userId],
    })
    await saveProgress(repo, trainee, [
      summary('ebus-guided'),
      summary('baxter-crrt'),
      summary('mechanical-ventilation'),
    ])
    await saveProgress(repo, other, [summary('ebus-guided'), summary('baxter-crrt')])

    const detail = await getProgramDetail(repo, director, program.id)
    expect(detail.director?.trainees.map((t) => t.name)).toEqual(['Olu Other', 'Terry Trainee'])
    const seen = detail
      .director!.progress.map(
        (row) => `${row.userId === trainee.userId ? 'terry' : 'olu'}:${row.moduleId}`,
      )
      .sort()
    // Not Terry's unassigned ventilation module, and not Olu's CRRT, which was assigned to Terry only.
    expect(seen).toEqual(['olu:ebus-guided', 'terry:baxter-crrt', 'terry:ebus-guided'])
  })

  it('never includes unit detail or anything about answers in what a director gets', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: null,
    })
    await saveProgress(repo, trainee, [summary('ebus-guided')])
    const row = (await getProgramDetail(repo, director, program.id)).director!.progress[0]
    expect(Object.keys(row).sort()).toEqual(
      [
        'completeUnits',
        'doneUnits',
        'lastActivityAt',
        'markedDone',
        'moduleId',
        'openedUnits',
        'percent',
        'seconds',
        'totalUnits',
        'userId',
      ].sort(),
    )
  })

  it('shows a trainee the program and their own assignments, and nothing about anyone else', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await joinProgram(repo, other, { code, ...consent })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: null,
    })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['baxter-crrt'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: [other.userId],
    })

    const detail = await getProgramDetail(repo, trainee, program.id)
    expect(detail.director).toBeNull()
    expect(detail.assignments.map((a) => a.moduleId)).toEqual(['ebus-guided'])
    expect(detail.assignments[0].traineeIds).toBeNull()
    expect(JSON.stringify(detail)).not.toContain(other.userId)
    expect(JSON.stringify(detail)).not.toMatch(/[A-Z2-9]{4}-[A-Z2-9]{4}/)
  })

  it('answers a non-member exactly as it would for a program that does not exist', async () => {
    const { repo, program } = await setup()
    await expectRefusal(getProgramDetail(repo, outsider, program.id), 404, 'not-found')
    await expectRefusal(
      getProgramDetail(repo, outsider, '99999999-9999-4999-8999-999999999999'),
      404,
      'not-found',
    )
    await expectRefusal(getProgramDetail(repo, admin, program.id), 404)
  })

  it('refuses every director action to a trainee and to an outsider', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    const assign = {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open' as const,
      dueOn: null,
      traineeIds: null,
    }
    for (const viewer of [trainee, outsider, admin]) {
      await expectRefusal(createAssignments(repo, viewer, program.id, assign), 404)
      await expectRefusal(updateProgram(repo, viewer, program.id, { name: 'Taken over' }), 404)
    }
    const { created } = await createAssignments(repo, director, program.id, assign)
    await expectRefusal(
      updateAssignment(repo, trainee, program.id, created[0].id, { dueOn: null }),
      404,
    )
    await expectRefusal(archiveAssignment(repo, trainee, program.id, created[0].id), 404)
  })

  it('does not let a director touch another program’s assignment through their own', async () => {
    const { repo, state, program } = await setup()
    state.directorAccess.push(other.userId)
    const second = await createProgram(repo, other, { name: 'Second Program' })
    const { created } = await createAssignments(repo, other, second.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: null,
    })
    await expectRefusal(archiveAssignment(repo, director, program.id, created[0].id), 404)
    await expectRefusal(
      updateAssignment(repo, director, program.id, created[0].id, { dueOn: '2027-01-01' }),
      404,
    )
  })
})

describe('assignments', () => {
  it('reaches the trainee with the program name, the due date and the step policy', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'required',
      dueOn: '2026-12-20',
      note: 'Before the course.',
      traineeIds: null,
    })
    const me = await getMe(repo, trainee, 'account')
    expect(me.assignments).toEqual([
      expect.objectContaining({
        moduleId: 'ebus-guided',
        programName: 'Sample Fellowship',
        stepPolicy: 'required',
        dueOn: '2026-12-20',
        note: 'Before the course.',
      }),
    ])
    // A director is not assigned their own program's work.
    expect((await getMe(repo, director, 'account')).assignments).toEqual([])
  })

  it('accepts only catalog modules and only trainees of the program', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await expectRefusal(
      createAssignments(repo, director, program.id, {
        moduleIds: ['board-navigator'],
        stepPolicy: 'open',
        dueOn: null,
        traineeIds: null,
      }),
      400,
      'unknown-module',
    )
    await expectRefusal(
      createAssignments(repo, director, program.id, {
        moduleIds: ['ebus-guided'],
        stepPolicy: 'open',
        dueOn: null,
        traineeIds: [outsider.userId],
      }),
      400,
      'no-trainees',
    )
  })

  it('requires every step only where the module has steps to require', async () => {
    expect(effectiveStepPolicy('ebus-guided', 'required')).toBe('required')
    expect(effectiveStepPolicy('ebus-simulator', 'required')).toBe('open')
    const { repo, program } = await setup()
    const { created } = await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided', 'ebus-simulator'],
      stepPolicy: 'required',
      dueOn: null,
      traineeIds: null,
    })
    expect(created.map((a) => [a.moduleId, a.stepPolicy])).toEqual([
      ['ebus-guided', 'required'],
      ['ebus-simulator', 'open'],
    ])
  })

  it('does not assign a module twice, and drops an archived one from every view', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    const input = {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open' as const,
      dueOn: null,
      traineeIds: null,
    }
    const first = await createAssignments(repo, director, program.id, input)
    const second = await createAssignments(repo, director, program.id, input)
    expect(second).toEqual({ created: [], alreadyAssigned: ['ebus-guided'] })
    await archiveAssignment(repo, director, program.id, first.created[0].id)
    expect((await getMe(repo, trainee, 'account')).assignments).toEqual([])
    expect((await getProgramDetail(repo, director, program.id)).assignments).toEqual([])
  })

  it('can be edited by the director', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    const { created } = await createAssignments(repo, director, program.id, {
      moduleIds: ['ebus-guided'],
      stepPolicy: 'open',
      dueOn: null,
      traineeIds: null,
    })
    await updateAssignment(repo, director, program.id, created[0].id, {
      stepPolicy: 'required',
      dueOn: '2027-01-15',
    })
    expect((await getMe(repo, trainee, 'account')).assignments[0]).toMatchObject({
      stepPolicy: 'required',
      dueOn: '2027-01-15',
    })
  })
})

describe('program settings', () => {
  it('rotates the join code, after which the old one stops working', async () => {
    const { repo, state, program, code } = await setup()
    await updateProgram(repo, director, program.id, { rotateJoinCode: true })
    expect(state.programs[0].joinCode).not.toBe(code)
    await expectRefusal(joinProgram(repo, trainee, { code, ...consent }), 404)
  })

  it('hides an archived program from its trainees but not its director', async () => {
    const { repo, program, code } = await setup()
    await joinProgram(repo, trainee, { code, ...consent })
    await updateProgram(repo, director, program.id, { archived: true })
    expect((await getMe(repo, trainee, 'account')).programs).toEqual([])
    expect((await getMe(repo, director, 'account')).programs[0].archived).toBe(true)
  })
})

describe('a learner’s own record', () => {
  it('only ever grows, whichever device reports', () => {
    const merged = mergeProgress(
      summary('ebus-guided', {
        units: { a: 'complete', b: 'done' },
        doneUnits: 2,
        completeUnits: 1,
        openedUnits: 2,
        seconds: 900,
      }),
      summary('ebus-guided', {
        units: { a: 'opened', c: 'opened' },
        doneUnits: 0,
        completeUnits: 0,
        openedUnits: 2,
        seconds: 100,
        percent: 0,
        lastActivityAt: '2026-11-20T00:00:00.000Z',
      }),
    )
    expect(merged.units).toEqual({ a: 'complete', b: 'done', c: 'opened' })
    expect(merged).toMatchObject({
      doneUnits: 2,
      completeUnits: 1,
      openedUnits: 3,
      percent: 20,
      seconds: 900,
      lastActivityAt: '2026-11-29T10:00:00.000Z',
    })
  })

  it('keeps only catalog modules', async () => {
    const repo = createMemoryRepository()
    const saved = await saveProgress(repo, trainee, [
      summary('ebus-guided'),
      summary('board-navigator'),
    ])
    expect(saved.map((entry) => entry.moduleId)).toEqual(['ebus-guided'])
    expect((await getMe(repo, trainee, 'account')).progress.map((entry) => entry.moduleId)).toEqual(
      ['ebus-guided'],
    )
    expect((await getMe(repo, other, 'account')).progress).toEqual([])
  })

  it('saves a plan with unknown modules removed', async () => {
    const repo = createMemoryRepository()
    const plan = {
      version: 1 as const,
      focus: ['ebus-staging' as const],
      moduleIds: ['ebus-guided', 'literature-atlas', 'ebus-guided'],
      minutesPerDay: 30,
      studyDays: [5, 1, 1],
      startOn: '2026-11-30',
      targetOn: null,
      updatedAt: '2026-11-29T10:00:00.000Z',
    }
    const saved = await savePlan(repo, trainee, plan)
    expect(saved.moduleIds).toEqual(['ebus-guided'])
    expect(saved.studyDays).toEqual([1, 5])
    expect((await getMe(repo, trainee, 'account')).plan).toEqual(saved)
  })
})

describe('director access', () => {
  it('is requested by a user and granted by a site admin', async () => {
    const repo = createMemoryRepository()
    const request = {
      programName: 'New Fellowship',
      institution: 'A Hospital',
      roleTitle: 'Program Director',
    }
    const pending = await requestDirectorAccess(repo, outsider, request)
    expect(pending).toMatchObject({ granted: false, request: { status: 'pending' } })
    await expectRefusal(requestDirectorAccess(repo, outsider, request), 409, 'request-pending')
    await expectRefusal(listDirectorRequests(repo, outsider), 403)

    const [listed] = await listDirectorRequests(repo, admin)
    await expectRefusal(
      decideDirectorRequest(repo, outsider, { requestId: listed.id, decision: 'approved' }),
      403,
    )
    await decideDirectorRequest(repo, admin, { requestId: listed.id, decision: 'approved' })
    await expectRefusal(
      decideDirectorRequest(repo, admin, { requestId: listed.id, decision: 'declined' }),
      409,
    )

    expect((await getMe(repo, outsider, 'account')).director).toMatchObject({
      granted: true,
      request: { status: 'approved' },
    })
    await expect(createProgram(repo, outsider, { name: 'New Fellowship' })).resolves.toMatchObject({
      role: 'director',
    })
  })

  it('stays refused when declined', async () => {
    const repo = createMemoryRepository()
    await requestDirectorAccess(repo, outsider, {
      programName: 'X Program',
      institution: 'Y Hospital',
      roleTitle: 'PD',
    })
    const [listed] = await listDirectorRequests(repo, admin)
    await decideDirectorRequest(repo, admin, { requestId: listed.id, decision: 'declined' })
    await expectRefusal(createProgram(repo, outsider, { name: 'X Program' }), 403)
  })
})
