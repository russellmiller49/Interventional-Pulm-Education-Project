import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { learningPathById } from '@/features/lms/catalog'
import { getCatalogModules } from '@/features/lms/catalog/resolve'
import { PathDetail } from '@/features/lms/components/PathViews'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'

interface PathPageProps {
  params: Promise<{ locale: string; pathId: string }>
}

export async function generateMetadata({ params }: PathPageProps): Promise<Metadata> {
  const { pathId } = await params
  return {
    title: learningPathById(pathId)?.title ?? 'Learning path',
    robots: interfaceRobots,
  }
}

export default async function PathPage({ params }: PathPageProps) {
  const { locale, pathId } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)
  const path = learningPathById(pathId)
  if (!path) notFound()
  return <PathDetail path={path} modules={getCatalogModules()} />
}
