import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { NumbersAndSources } from '@/features/procedure-course/components/NumbersAndSources'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { sources } from '@/features/rigid-bronchoscopy/course/sources'
import { RIGID_NUMBERS } from '@/features/rigid-bronchoscopy/content/teachingNumbers'

export const metadata: Metadata = {
  title: 'Numbers and sources · Rigid Bronchoscopy',
  description: 'Every clinical number in the rigid bronchoscopy lessons with its source.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function RigidBronchoscopyReferencesPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={rigidCourse}
        active={`${rigidCourse.base}/references`}
        title="Numbers and sources"
      />
      <NumbersAndSources numbers={RIGID_NUMBERS} sources={sources} />
    </>
  )
}
