import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleHub } from '@/features/procedure-course/components/ModuleHub'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { rigidCourse } from '@/features/rigid-bronchoscopy/course/course'

export const metadata: Metadata = {
  title: 'Rigid Bronchoscopy',
  description:
    'Drive a rigid bronchoscope through a 3D airway: intubation, ventilation through the barrel, main bronchi, tumor coring, foreign bodies, complications and waking the patient.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function RigidBronchoscopyPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={rigidCourse} active={rigidCourse.base} title={rigidCourse.name} />
      <ModuleHub course={rigidCourse} />
    </>
  )
}
