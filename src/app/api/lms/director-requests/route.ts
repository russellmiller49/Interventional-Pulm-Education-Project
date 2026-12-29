import { readBody, withProgramTools } from '@/features/lms/server/context'
import {
  decideDirectorRequest,
  listDirectorRequests,
  requestDirectorAccess,
} from '@/features/lms/server/service'
import { decideDirectorRequestSchema, directorRequestSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

/** Site admins: every request for director access. */
export async function GET() {
  return withProgramTools(async ({ repo, viewer }) => ({
    requests: await listDirectorRequests(repo, viewer),
  }))
}

/** Ask for director access. */
export async function POST(request: Request) {
  return withProgramTools(async ({ repo, viewer }) => {
    const input = directorRequestSchema.parse(await readBody(request))
    return { director: await requestDirectorAccess(repo, viewer, input) }
  })
}

/** Site admins: approve or decline a request. */
export async function PATCH(request: Request) {
  return withProgramTools(async ({ repo, viewer }) => {
    await decideDirectorRequest(
      repo,
      viewer,
      decideDirectorRequestSchema.parse(await readBody(request)),
    )
    return { requests: await listDirectorRequests(repo, viewer) }
  })
}
