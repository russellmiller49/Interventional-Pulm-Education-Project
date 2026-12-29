import { getLmsContext, hasProgramTools, lmsJson } from '@/features/lms/server/context'
import { getMe } from '@/features/lms/server/service'
import type { LmsMe } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

function local(storage: LmsMe['storage']): LmsMe {
  return {
    mode: 'local',
    storage,
    userId: null,
    isAdmin: false,
    programs: [],
    assignments: [],
    director: { granted: false, request: null },
    plan: null,
    progress: [],
  }
}

/**
 * Everything the shell and the learner home need about the account, in one request. Always
 * answers 200: with nobody signed in, or with storage not set up, it says so and the pages work
 * from the browser's own records.
 */
export async function GET() {
  try {
    const context = await getLmsContext()
    if (context.mode === 'none') {
      return lmsJson(local(context.reason === 'storage-unavailable' ? 'unavailable' : 'ready'))
    }
    const me = await getMe(context.repo, context.viewer, context.mode)
    // While the program tools are closed an assignment has nobody behind it, so none is shown.
    return lmsJson(
      hasProgramTools(context)
        ? me
        : {
            ...me,
            programs: [],
            assignments: [],
            director: { granted: false, request: null },
          },
    )
  } catch (error) {
    console.warn('LMS account read failed', error instanceof Error ? error.message : error)
    return lmsJson(local('unavailable'))
  }
}
