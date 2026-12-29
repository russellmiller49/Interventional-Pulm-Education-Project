import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ModuleTabs } from '@/features/procedure-course/components/ModuleTabs'
import { course } from '@/features/therapeutic-bronchoscopy/course'
import { SimulatorLoader } from '@/features/therapeutic-bronchoscopy/sim/SimulatorLoader'

export const metadata: Metadata = {
  title: 'Debulking simulator · Therapeutic bronchoscopy',
  description:
    'Open four blocked airways with the rigid barrel, forceps, cryoprobe and argon plasma, while you manage oxygen and bleeding.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function DebulkingSimulatorPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return (
    <>
      <ModuleTabs course={course} active={`${course.base}/simulator`} title="Debulking simulator" />
      <SimulatorLoader />
    </>
  )
}
