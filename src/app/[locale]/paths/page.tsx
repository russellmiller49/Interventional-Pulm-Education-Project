import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { learningPaths } from '@/features/lms/catalog'
import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { PathsIndex } from '@/features/lms/components/PathViews'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Learning paths',
  robots: { index: false, follow: false },
}

export default async function PathsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface()
  return <PathsIndex paths={learningPaths} modules={getCatalogModules()} />
}
