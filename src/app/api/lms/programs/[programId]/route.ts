import { z } from 'zod'

import { readBody, withProgramTools } from '@/features/lms/server/context'
import { getProgramDetail, updateProgram } from '@/features/lms/server/service'
import { updateProgramSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ programId: string }>
}

const idSchema = z.string().uuid()

export async function GET(_request: Request, { params }: RouteContext) {
  return withProgramTools(async ({ repo, viewer }) => {
    const programId = idSchema.parse((await params).programId)
    return getProgramDetail(repo, viewer, programId)
  })
}

export async function PATCH(request: Request, { params }: RouteContext) {
  return withProgramTools(async ({ repo, viewer }) => {
    const programId = idSchema.parse((await params).programId)
    await updateProgram(repo, viewer, programId, updateProgramSchema.parse(await readBody(request)))
    return getProgramDetail(repo, viewer, programId)
  })
}
