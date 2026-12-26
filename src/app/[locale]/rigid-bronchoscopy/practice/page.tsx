import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { PracticeCases } from '@/features/procedure-course/components/PracticeCases'
import { cases } from '@/features/rigid-bronchoscopy/course/cases'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'
import { intubationSequence } from '@/features/rigid-bronchoscopy/course/sequence'
import { StepSequencer } from '@/features/skill-lab/components/StepSequencer'

export const metadata: Metadata = {
  title: 'Practice · Rigid Bronchoscopy',
  description:
    'Ten rigid bronchoscopy patients with decisions to make, and the intubation to put in order.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function RigidBronchoscopyPracticePage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={rigidCourse} active={`${rigidCourse.base}/practice`} title="Practice" />
      <div className="container space-y-12 pb-16 pt-6">
        <PracticeCases course={rigidCourse} cases={cases} heading="Ten patients" />
        <section aria-labelledby="order-heading" className="space-y-4">
          <h2 id="order-heading" className="text-xl font-semibold">
            The intubation from memory
          </h2>
          <div className="max-w-4xl">
            <StepSequencer sequence={intubationSequence} />
          </div>
        </section>
      </div>
    </>
  )
}
