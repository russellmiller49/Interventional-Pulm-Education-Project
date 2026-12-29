import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { pathsContainingModule } from '@/features/lms/catalog'
import { getCatalogModule, getCatalogModules } from '@/features/lms/catalog/resolve'
import { ModuleOverview } from '@/features/lms/components/ModuleOverview'
import { getPublicChallenges } from '@/features/module-beta/challenges/public.server'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'

interface ModulePageProps {
  params: Promise<{ locale: string; moduleId: string }>
}

export async function generateMetadata({ params }: ModulePageProps): Promise<Metadata> {
  const { moduleId } = await params
  const entry = getCatalogModule(moduleId)
  return {
    title: entry?.title ?? 'Module',
    description: entry?.summary,
    robots: interfaceRobots,
  }
}

export default async function ModulePage({ params }: ModulePageProps) {
  const { locale, moduleId } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)

  const entry = getCatalogModule(moduleId)
  if (!entry) notFound()

  const related = getCatalogModules()
    .filter((other) => other.track === entry.track && other.id !== entry.id)
    .slice(0, 4)

  return (
    <ModuleOverview
      module={entry}
      related={related}
      paths={pathsContainingModule(entry.id)}
      challenges={getPublicChallenges().filter((item) => item.moduleId === entry.id)}
    />
  )
}
