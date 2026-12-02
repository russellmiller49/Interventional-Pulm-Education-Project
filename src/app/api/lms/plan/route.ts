import type { StudyPlan } from '@/features/lms/plan/types'
import { readBody, withLms } from '@/features/lms/server/context'
import { savePlan } from '@/features/lms/server/service'
import { studyPlanSchema } from '@/features/lms/shared'

export const dynamic = 'force-dynamic'

export async function PUT(request: Request) {
  return withLms(async ({ repo, viewer }) => {
    const plan = studyPlanSchema.parse(await readBody(request)) as StudyPlan
    return { plan: await savePlan(repo, viewer, plan) }
  })
}
