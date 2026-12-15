import { readBody, withLms } from '@/features/lms/server/context'
import { saveProgress } from '@/features/lms/server/service'
import { progressBatchSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

/** Save this browser's progress summaries to the account. Returns the merged summaries. */
export async function PUT(request: Request) {
  return withLms(async ({ repo, viewer }) => {
    const batch = progressBatchSchema.parse(await readBody(request))
    return { modules: await saveProgress(repo, viewer, batch.modules) }
  })
}
