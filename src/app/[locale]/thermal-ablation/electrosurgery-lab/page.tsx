import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { course } from '@/features/thermal-ablation/content/course'
import { ElectrosurgeryLabView } from '@/features/thermal-ablation/labs/Lab'

export const metadata: Metadata = {
  title: 'Electrosurgery lab · Thermal ablation',
  description:
    'A generator with its cutting, coagulation and argon outputs, the voltage at the tip, and the tissue under your electrode.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThermalElectrosurgeryLabPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs
        course={course}
        active="/thermal-ablation/electrosurgery-lab"
        title="Electrosurgery lab"
      />
      <ElectrosurgeryLabView />
    </>
  )
}
