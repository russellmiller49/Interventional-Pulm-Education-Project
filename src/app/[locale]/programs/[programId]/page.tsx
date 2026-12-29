import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { ProgramView } from '@/features/lms/components/ProgramView'
import { mayOpenProgramTools } from '@/features/lms/server/program-tools'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Training program',
  robots: { index: false, follow: false },
}

interface ProgramPageProps {
  params: Promise<{ locale: string; programId: string }>
}

export default async function ProgramPage({ params }: ProgramPageProps) {
  const { locale, programId } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  if (!(await mayOpenProgramTools())) redirect(`/${locale}/programs`)
  return <ProgramView programId={programId} modules={getCatalogModules()} />
}
