import { z } from 'zod'

import { withLms } from '@/features/lms/server/context'
import { removeMember } from '@/features/lms/server/service'

export const dynamic = 'force-dynamic'

interface RouteContext {
  params: Promise<{ programId: string; userId: string }>
}

const idSchema = z.string().uuid()

/** Leave a program (`userId` is `me`), or, as its director, remove a trainee. */
export async function DELETE(_request: Request, { params }: RouteContext) {
  return withLms(async ({ repo, viewer }) => {
    const { programId, userId } = await params
    const target = userId === 'me' ? viewer.userId : idSchema.parse(userId)
    await removeMember(repo, viewer, idSchema.parse(programId), target)
    return { removed: true }
  })
}
