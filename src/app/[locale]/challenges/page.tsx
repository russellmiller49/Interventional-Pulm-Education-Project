import type { Metadata } from 'next'
import { setRequestLocale } from 'next-intl/server'

import { ChallengesView } from '@/features/lms/components/ChallengesView'
import { getPublicChallenges } from '@/features/module-beta/challenges/public.server'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'

export const metadata: Metadata = {
  title: 'Quick challenges',
  description:
    'Work one interventional pulmonology or critical care problem on a live simulator in about five minutes, then see your moves beside an expert’s.',
  robots: interfaceRobots,
}

export default async function ChallengesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  return <ChallengesView challenges={getPublicChallenges()} />
}
