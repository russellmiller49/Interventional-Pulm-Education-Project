import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/tracheostomy/components/ModuleTabs'
import { NumbersAndSources } from '@/features/tracheostomy/components/NumbersAndSources'

export const metadata: Metadata = {
  title: 'Numbers and sources · Tracheostomy',
  description: 'Every clinical number in the tracheostomy lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TracheostomyReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs active="/tracheostomy/references" title="Numbers and sources" />
      <NumbersAndSources />
    </>
  )
}
