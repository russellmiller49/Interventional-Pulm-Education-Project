import { resolveInterfaceViewer } from '@/features/site-interface/server'
import { canUseProgramTools } from '@/features/site-interface/stage'

import { isDemoServer } from './context'

/**
 * Whether this request may see the training-program tools. While they are "coming soon" that is a
 * site admin, or a development server running on sample data. The API asks the same question for
 * itself (`withProgramTools`), so a page that forgot to ask would still show nothing.
 */
export async function mayOpenProgramTools(): Promise<boolean> {
  if (isDemoServer) return true
  return canUseProgramTools(await resolveInterfaceViewer({ account: 'always' }))
}
