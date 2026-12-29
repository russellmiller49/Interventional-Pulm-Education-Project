import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { ProgressView } from '@/features/lms/components/ProgressView'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Progress',
  robots: { index: false, follow: false },
}

export default async function ProgressPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  return <ProgressView modules={getCatalogModules()} />
}
