import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { course } from '@/features/peripheral-ablation/content/course'
import { sources } from '@/features/peripheral-ablation/content/references'
import { ABLATION_NUMBERS } from '@/features/peripheral-ablation/content/teachingNumbers'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { NumbersAndSources } from '@/features/procedure-course/components/NumbersAndSources'

export const metadata: Metadata = {
  title: 'Numbers and sources · Peripheral ablation',
  description: 'Every clinical number in the peripheral ablation lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function PeripheralAblationReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={course}
        active="/peripheral-ablation/references"
        title="Numbers and sources"
      />
      <NumbersAndSources numbers={ABLATION_NUMBERS} sources={sources} />
    </>
  )
}
