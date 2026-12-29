import { limitAttempts, readBody, withProgramTools } from '@/features/lms/server/context'
import { joinProgram } from '@/features/lms/server/service'
import { joinProgramSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

/** Join a program as a trainee, with its code and the sharing consent. */
export async function POST(request: Request) {
  return withProgramTools(async ({ repo, viewer }) => {
    limitAttempts(`join:${viewer.userId}`, 10, 10 * 60 * 1000)
    const input = joinProgramSchema.parse(await readBody(request))
    return { program: await joinProgram(repo, viewer, input) }
  })
}
