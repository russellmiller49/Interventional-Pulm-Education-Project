import { z } from 'zod'

import { hasProgramTools, withLms } from '@/features/lms/server/context'
import { programToolsNotOpen } from '@/features/lms/server/errors'
import { removeMember } from '@/features/lms/server/service'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ programId: string; userId: string }>
}

const idSchema = z.string().uuid()

/** Leave a program (`userId` is `me`), or, as its director, remove a trainee. */
export async function DELETE(_request: Request, { params }: RouteContext) {
  return withLms(async (context) => {
    const { repo, viewer } = context
    const { programId, userId } = await params
    // Leaving is always possible. Removing somebody else is a director's tool.
    if (userId !== 'me' && !hasProgramTools(context)) throw programToolsNotOpen()
    const target = userId === 'me' ? viewer.userId : idSchema.parse(userId)
    await removeMember(repo, viewer, idSchema.parse(programId), target)
    return { removed: true }
  })
}
