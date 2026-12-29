import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ProgramsComingSoon } from '@/features/lms/components/ProgramsComingSoon'
import { ProgramsHome } from '@/features/lms/components/ProgramsHome'
import { mayOpenProgramTools } from '@/features/lms/server/program-tools'
import { requireNewInterface } from '@/features/site-interface/server'
import { PROGRAM_TOOLS_STAGE } from '@/features/site-interface/stage'

export const metadata: Metadata = {
  title: 'For programs',
  robots: { index: false, follow: false },
}

interface ProgramsPageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<{ view?: string }>
}

export default async function ProgramsPage({ params, searchParams }: ProgramsPageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)

  if (PROGRAM_TOOLS_STAGE === 'open') return <ProgramsHome />
  const canOpenTools = await mayOpenProgramTools()
  return canOpenTools && (await searchParams).view === 'tools' ? (
    <ProgramsHome />
  ) : (
    <ProgramsComingSoon canOpenTools={canOpenTools} />
  )
}
