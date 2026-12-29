import type { Metadata } from 'next'
import { Suspense } from 'react'
import { setRequestLocale } from 'next-intl/server'

import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { PlanView } from '@/features/lms/components/PlanView'
import { requireNewInterface } from '@/features/site-interface/server'

export const metadata: Metadata = {
  title: 'My plan',
  robots: { index: false, follow: false },
}

export default async function PlanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  return (
    <Suspense fallback={null}>
      <PlanView modules={getCatalogModules()} />
    </Suspense>
  )
}
