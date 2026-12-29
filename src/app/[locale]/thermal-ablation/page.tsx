import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { course } from '@/features/thermal-ablation/content/course'
import { ModuleHub } from '@/features/procedure-course/components/ModuleHub'
import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'

export const metadata: Metadata = {
  title: 'Thermal ablation',
  description:
    'Laser, electrosurgery and argon plasma in the airway, in 3D: what heat does to tissue, a laser lab, an electrosurgery lab with the generator and its waveform, fire and eye safety, cardiac devices and gas embolism.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalAblationPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/thermal-ablation" title={course.name} />
      <ModuleHub course={course} />
    </>
  )
}
