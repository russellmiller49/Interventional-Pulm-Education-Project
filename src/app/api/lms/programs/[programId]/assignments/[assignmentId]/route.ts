import { z } from 'zod'

import { readBody, withProgramTools } from '@/features/lms/server/context'
import { archiveAssignment, updateAssignment } from '@/features/lms/server/service'
import { updateAssignmentSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ programId: string; assignmentId: string }>
}

const idSchema = z.string().uuid()

export async function PATCH(request: Request, { params }: RouteContext) {
  return withProgramTools(async ({ repo, viewer }) => {
    const { programId, assignmentId } = await params
    const patch = updateAssignmentSchema.parse(await readBody(request))
    await updateAssignment(
      repo,
      viewer,
      idSchema.parse(programId),
      idSchema.parse(assignmentId),
      patch,
    )
    return { updated: true }
  })
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  return withProgramTools(async ({ repo, viewer }) => {
    const { programId, assignmentId } = await params
    await archiveAssignment(repo, viewer, idSchema.parse(programId), idSchema.parse(assignmentId))
    return { removed: true }
  })
}
