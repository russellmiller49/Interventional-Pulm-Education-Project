import type { ReactNode } from 'react'

import { NextFooter } from '@/components/shell/NextFooter'
import { NextHeader } from '@/components/shell/NextHeader'
import { NextShellServices } from '@/components/shell/NextShellServices'
import { FooterSwitch, HeaderSwitch } from '@/components/shell/ShellSwitch'
import type { SiteInterfaceStage } from '@/features/site-interface/stage'

import { Footer } from './Footer'
import { Navigation } from './Navigation'
import { SiteHeaderHeight } from './SiteHeaderHeight'

interface LayoutProps {
  children: ReactNode
  /** The release stage of the rebuilt interface for this page's language. */
  stage: SiteInterfaceStage
}

/*
 * The site frame. Which header and footer fill it depends on the release stage of the rebuilt
 * interface (`features/site-interface/stage.ts`): the current ones, the new ones, or, during the
 * preview, the current ones with a switch that swaps the new ones in for a viewer who has the
 * preview on. The frame itself — `#site-header`, `#main-content`, the footer as the next sibling —
 * is the same in every stage, because the module shells and `globals.css` are written against it.
 */
export function Layout({ children, stage }: LayoutProps) {
  const legacyHeader = (
    <div
      data-shell="legacy"
      className="container flex min-h-16 items-center justify-between gap-4 py-4 md:min-h-20"
    >
      <Navigation />
    </div>
  )

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header
        id="site-header"
        className="site-header sticky top-0 z-40 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75"
      >
        {stage === 'live' ? (
          <>
            <NextHeader />
            <NextShellServices />
          </>
        ) : stage === 'preview' ? (
          <HeaderSwitch legacy={legacyHeader} />
        ) : (
          legacyHeader
        )}
      </header>
      <SiteHeaderHeight headerId="site-header" />
      <main id="main-content" className="flex-1">
        {children}
      </main>
      {stage === 'live' ? (
        <NextFooter />
      ) : stage === 'preview' ? (
        <FooterSwitch legacy={<Footer />} />
      ) : (
        <Footer />
      )}
    </div>
  )
}
