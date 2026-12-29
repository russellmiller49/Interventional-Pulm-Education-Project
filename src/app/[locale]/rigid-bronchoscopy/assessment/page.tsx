import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { Assessment } from '@/features/procedure-course/components/Assessment'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { questions } from '@/features/rigid-bronchoscopy/course/questions'

export const metadata: Metadata = {
  title: 'Assessment · Rigid Bronchoscopy',
  description: 'Seventeen questions on rigid bronchoscopy, with a reason for every option.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function RigidBronchoscopyAssessmentPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={rigidCourse}
        active={`${rigidCourse.base}/assessment`}
        title="Assessment"
      />
      <div className="container pb-16 pt-6">
        <Assessment course={rigidCourse} questions={questions} />
      </div>
    </>
  )
}
