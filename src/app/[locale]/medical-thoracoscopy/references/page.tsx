import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/thoracoscopy/components/ModuleTabs'
import { NumbersAndSources } from '@/features/thoracoscopy/components/NumbersAndSources'

export const metadata: Metadata = {
  title: 'Numbers and sources · Medical thoracoscopy',
  description: 'Every clinical number in the medical thoracoscopy lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopyReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/medical-thoracoscopy/references" title="Numbers and sources" />
      <NumbersAndSources />
    </>
  )
}
