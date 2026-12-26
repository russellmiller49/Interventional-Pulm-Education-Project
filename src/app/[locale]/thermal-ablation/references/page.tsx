import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { course } from '@/features/thermal-ablation/content/course'
import { sources } from '@/features/thermal-ablation/content/references'
import { THERMAL_NUMBERS } from '@/features/thermal-ablation/content/teachingNumbers'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { NumbersAndSources } from '@/features/procedure-course/components/NumbersAndSources'

export const metadata: Metadata = {
  title: 'Numbers and sources · Thermal ablation',
  description: 'Every clinical number in the thermal ablation lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalAblationReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={course}
        active="/thermal-ablation/references"
        title="Numbers and sources"
      />
      <NumbersAndSources numbers={THERMAL_NUMBERS} sources={sources} />
    </>
  )
}
