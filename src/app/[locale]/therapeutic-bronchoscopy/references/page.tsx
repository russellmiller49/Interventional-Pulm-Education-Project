import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { NumbersAndSources } from '@/features/procedure-course/components/NumbersAndSources'
import { sources } from '@/features/therapeutic-bronchoscopy/content/sources'
import { THERAPEUTIC_NUMBERS } from '@/features/therapeutic-bronchoscopy/content/teachingNumbers'
import { course } from '@/features/therapeutic-bronchoscopy/course'

export const metadata: Metadata = {
  title: 'Numbers and sources · Therapeutic Bronchoscopy',
  description: 'Every clinical number in the therapeutic bronchoscopy lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TherapeuticBronchoscopyReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={course}
        active={`${course.base}/references`}
        title="Numbers and sources"
      />
      <NumbersAndSources numbers={THERAPEUTIC_NUMBERS} sources={sources} />
    </>
  )
}
