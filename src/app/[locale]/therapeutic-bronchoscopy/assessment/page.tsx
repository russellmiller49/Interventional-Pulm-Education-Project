import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { Assessment } from '@/features/procedure-course/components/Assessment'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { questions } from '@/features/therapeutic-bronchoscopy/content/questions'
import { course } from '@/features/therapeutic-bronchoscopy/course'

export const metadata: Metadata = {
  title: 'Assessment · Therapeutic Bronchoscopy',
  description: 'Sixteen questions on therapeutic bronchoscopy, with a reason for every option.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function TherapeuticBronchoscopyAssessmentPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active={`${course.base}/assessment`} title="Assessment" />
      <div className="container pb-16 pt-6">
        <Assessment course={course} questions={questions} />
      </div>
    </>
  )
}
