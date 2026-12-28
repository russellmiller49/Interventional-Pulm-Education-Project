import type { Metadata } from 'next'
import { Suspense } from 'react'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { CatalogView } from '@/features/lms/components/CatalogView'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'Catalog',
  robots: { index: false, follow: false },
}

export default async function CatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface()

  return (
    <Suspense fallback={null}>
      <CatalogView modules={getCatalogModules()} />
    </Suspense>
  )
}
