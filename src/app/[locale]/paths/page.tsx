import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { learningPaths } from '@/features/lms/catalog'
import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { PathsIndex } from '@/features/lms/components/PathViews'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'

export const metadata: Metadata = {
  title: 'Learning paths',
  robots: interfaceRobots,
}

export default async function PathsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  return <PathsIndex paths={learningPaths} modules={getCatalogModules()} />
}
