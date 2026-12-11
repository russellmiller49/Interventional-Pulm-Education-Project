import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ProgramsHome } from '@/features/lms/components/ProgramsHome'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Training programs',
  robots: { index: false, follow: false },
}

export default async function ProgramsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface()
  return <ProgramsHome />
}
