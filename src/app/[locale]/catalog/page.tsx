import type { Metadata } from 'next'
import { Suspense } from 'react'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { CatalogView } from '@/features/lms/components/CatalogView'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'

export const metadata: Metadata = {
  title: 'Modules',
  robots: interfaceRobots,
}

export default async function CatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)

  return (
    <Suspense fallback={null}>
      <CatalogView modules={getCatalogModules()} />
    </Suspense>
  )
}
