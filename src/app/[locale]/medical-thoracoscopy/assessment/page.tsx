import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { Assessment } from '@/features/thoracoscopy/components/Assessment'
import { ModuleTabs } from '@/features/thoracoscopy/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Assessment · Medical thoracoscopy',
  description: 'Sixteen questions on medical thoracoscopy, with a reason for every option.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopyAssessmentPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/medical-thoracoscopy/assessment" title="Assessment" />
      <div className="container pb-16 pt-6">
        <Assessment />
      </div>
    </>
  )
}
