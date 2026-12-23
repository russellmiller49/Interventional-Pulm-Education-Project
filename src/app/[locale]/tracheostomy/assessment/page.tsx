import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { Assessment } from '@/features/tracheostomy/components/Assessment'
import { ModuleTabs } from '@/features/tracheostomy/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Assessment · Tracheostomy',
  description: 'Sixteen questions on tracheostomy, with a reason for every option.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TracheostomyAssessmentPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/tracheostomy/assessment" title="Assessment" />
      <div className="container pb-16 pt-6">
        <Assessment />
      </div>
    </>
  )
}
