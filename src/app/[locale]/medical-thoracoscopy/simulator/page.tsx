import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { SimulatorLoader } from '@/features/thoracoscopy/components/SimulatorLoader'

export const metadata: Metadata = {
  title: 'Simulator · Medical thoracoscopy',
  description:
    'Take seven patients from ultrasound to chest tube: choose the port, drain, survey, biopsy, and decide on talc.',
}

interface PageProps {
  params: Promise<{ locale: string }>
}

export default async function ThoracoscopySimulatorPage({ params }: PageProps) {
  const { locale } = await params
  setRequestLocale(locale)
  return <SimulatorLoader />
}
