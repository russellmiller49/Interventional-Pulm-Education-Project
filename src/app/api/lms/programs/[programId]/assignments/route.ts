import { z } from 'zod'

import { readBody, withProgramTools } from '@/features/lms/server/context'
import { createAssignments } from '@/features/lms/server/service'
import { createAssignmentSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ programId: string }>
}

export async function POST(request: Request, { params }: RouteContext) {
  return withProgramTools(async ({ repo, viewer }) => {
    const programId = z
      .string()
      .uuid()
      .parse((await params).programId)
    const input = createAssignmentSchema.parse(await readBody(request))
    return createAssignments(repo, viewer, programId, input)
  })
}
