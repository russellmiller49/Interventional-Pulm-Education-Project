import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleHub } from '@/features/tracheostomy/components/ModuleHub'
import { ModuleTabs } from '@/features/tracheostomy/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Tracheostomy',
  description:
    'Neck anatomy in 3D, animated percutaneous tracheostomy with the bronchoscope view, ultrasound, needle practice, tube emergencies and decannulation.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TracheostomyPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/tracheostomy" title="Tracheostomy" />
      <ModuleHub />
    </>
  )
}
