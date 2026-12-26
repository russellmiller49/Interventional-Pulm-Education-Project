import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { course } from '@/features/peripheral-ablation/content/course'
import { ModuleHub } from '@/features/procedure-course/components/ModuleHub'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Peripheral ablation',
  description:
    'Bronchoscopic ablation of peripheral lung tumors in 3D: who to treat, how heat, ice and pulsed field build a zone, how to prove the margin on cone-beam CT, and how to follow it.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function PeripheralAblationPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/peripheral-ablation" title={course.name} />
      <ModuleHub course={course} />
    </>
  )
}
