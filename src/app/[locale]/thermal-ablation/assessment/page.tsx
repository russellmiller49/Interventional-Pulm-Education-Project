import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { course } from '@/features/thermal-ablation/content/course'
import { assessmentQuestions } from '@/features/thermal-ablation/content/quizItems'
import { Assessment } from '@/features/procedure-course/components/Assessment'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Assessment · Thermal ablation',
  description:
    'Sixteen questions on laser, electrosurgery and argon plasma in the airway, with a reason for every option.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalAblationAssessmentPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/thermal-ablation/assessment" title="Assessment" />
      <div className="container pb-16 pt-6">
        <Assessment course={course} questions={assessmentQuestions} />
      </div>
    </>
  )
}
