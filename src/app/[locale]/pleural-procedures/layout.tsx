import type { ReactNode } from 'react'

import { assertDraftModulesEnabled } from '@/lib/draft-module-guard'

/**
 * Guards every page in this folder. The ultrasound simulator is open by direct link, so its page
 * lives in `(direct-link)/pleural-procedures`, which has the same address and not this layout.
 */
export default async function PleuralProceduresLayout({ children }: { children: ReactNode }) {
  await assertDraftModulesEnabled({ allowPccmIntroCourse: true })
  return children
}
