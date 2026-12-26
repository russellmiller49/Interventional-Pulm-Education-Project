import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { CompareEnergies } from '@/features/peripheral-ablation/components/CompareEnergies'
import { course } from '@/features/peripheral-ablation/content/course'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Compare energies · Peripheral ablation',
  description:
    'Radiofrequency, microwave, cryoablation and pulsed electric field side by side: mechanism, zone, vessels, scans and evidence.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function PeripheralAblationComparePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/peripheral-ablation/compare" title="Compare energies" />
      <CompareEnergies />
    </>
  )
}
