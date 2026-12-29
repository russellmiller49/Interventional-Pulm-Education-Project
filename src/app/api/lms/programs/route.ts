import { readBody, withProgramTools } from '@/features/lms/server/context'
import { createProgram } from '@/features/lms/server/service'
import { createProgramSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

/** Create a program. Needs director access. */
export async function POST(request: Request) {
  return withProgramTools(async ({ repo, viewer }) => {
    const input = createProgramSchema.parse(await readBody(request))
    return { program: await createProgram(repo, viewer, input) }
  })
}
