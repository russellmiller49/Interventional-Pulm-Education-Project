import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { ProgramView } from '@/features/lms/components/ProgramView'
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
  await requireNewInterface()
  return <ProgramView programId={programId} modules={getCatalogModules()} />
}
