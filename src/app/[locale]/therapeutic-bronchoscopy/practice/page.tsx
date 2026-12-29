import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { PracticeCases } from '@/features/procedure-course/components/PracticeCases'
import { cases } from '@/features/therapeutic-bronchoscopy/content/cases'
import { course } from '@/features/therapeutic-bronchoscopy/course'

export const metadata: Metadata = {
  title: 'Cases · Therapeutic Bronchoscopy',
  description:
    'Eight patients with a blocked, narrowed or bleeding airway, each with three decisions that follow from the last.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TherapeuticBronchoscopyPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active={`${course.base}/practice`} title="Cases" />
      <div className="container pb-16 pt-6">
        <PracticeCases course={course} cases={cases} heading="Eight patients" />
      </div>
    </>
  )
}
