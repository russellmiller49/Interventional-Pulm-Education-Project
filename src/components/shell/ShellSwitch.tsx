'use client'

import dynamic from 'next/dynamic'
import type { ReactNode } from 'react'

import { useInterfaceMark, useNewInterface } from '@/features/site-interface/client'

/*
 * During `preview` the server always sends the current header and footer; these switches swap in
 * the new ones in the browser for a viewer who has the preview on (see
 * `features/site-interface/client.ts`). The new shell is loaded on demand, so a visitor on the
 * current site downloads none of it.
 */

const NextHeader = dynamic(() => import('./NextHeader').then((mod) => mod.NextHeader), {
  ssr: false,
  loading: () => <div className="h-14" aria-hidden />,
})
const NextFooter = dynamic(() => import('./NextFooter').then((mod) => mod.NextFooter), {
  ssr: false,
})
const NextShellServices = dynamic(
  () => import('./NextShellServices').then((mod) => mod.NextShellServices),
  { ssr: false },
)

export function HeaderSwitch({ legacy }: { legacy: ReactNode }) {
  const active = useNewInterface()
  useInterfaceMark(active)
  return active ? (
    <>
      <NextHeader />
      <NextShellServices />
    </>
  ) : (
    legacy
  )
}

export function FooterSwitch({ legacy }: { legacy: ReactNode }) {
  return useNewInterface() ? <NextFooter /> : legacy
}
