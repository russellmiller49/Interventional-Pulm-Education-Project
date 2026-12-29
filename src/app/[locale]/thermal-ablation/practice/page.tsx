import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { practiceCases } from '@/features/thermal-ablation/content/cases'
import { course } from '@/features/thermal-ablation/content/course'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { PracticeCases } from '@/features/procedure-course/components/PracticeCases'

export const metadata: Metadata = {
  title: 'Cases · Thermal ablation',
  description:
    'Eight patients treated with laser, electrosurgery and argon plasma, from the first setting to gas embolism and an implanted defibrillator.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalAblationPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/thermal-ablation/practice" title="Cases" />
      <div className="container pb-16 pt-6">
        <PracticeCases course={course} cases={practiceCases} heading="Eight patients" />
      </div>
    </>
  )
}
