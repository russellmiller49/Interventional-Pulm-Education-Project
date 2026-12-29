import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { course } from '@/features/thermal-ablation/content/course'
import { LaserLabView } from '@/features/thermal-ablation/labs/Lab'

export const metadata: Metadata = {
  title: 'Laser lab · Thermal ablation',
  description:
    'Eight lasers over living airway tissue: choose wavelength, power and distance, and see what dies, what chars and what pops.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalLaserLabPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active="/thermal-ablation/laser-lab" title="Laser lab" />
      <LaserLabView />
    </>
  )
}
