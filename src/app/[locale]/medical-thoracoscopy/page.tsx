import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleHub } from '@/features/thoracoscopy/components/ModuleHub'
import { ModuleTabs } from '@/features/thoracoscopy/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Medical thoracoscopy',
  description:
    'Drive a thoracoscope through a 3D pleural space: port choice, survey, pleural biopsy, talc and complications, with seven patients to take from port to chest tube.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopyPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/medical-thoracoscopy" title="Medical thoracoscopy" />
      <ModuleHub />
    </>
  )
}
