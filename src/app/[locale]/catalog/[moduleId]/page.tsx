import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { pathsContainingModule } from '@/features/lms/catalog'
import { getCatalogModule, getCatalogModules } from '@/features/lms/catalog/resolve'
import { ModuleOverview } from '@/features/lms/components/ModuleOverview'
import { requireNewInterface } from '@/features/site-interface/server'

interface ModulePageProps {
  params: Promise<{ locale: string; moduleId: string }>
}

export async function generateMetadata({ params }: ModulePageProps): Promise<Metadata> {
  const { moduleId } = await params
  return {
    title: getCatalogModule(moduleId)?.title ?? 'Module',
    robots: { index: false, follow: false },
  }
}

export default async function ModulePage({ params }: ModulePageProps) {
  const { locale, moduleId } = await params
  setRequestLocale(locale)
  await requireNewInterface()

  const entry = getCatalogModule(moduleId)
  if (!entry) notFound()

  const related = getCatalogModules()
    .filter((other) => other.track === entry.track && other.id !== entry.id)
    .slice(0, 4)

  return <ModuleOverview module={entry} related={related} paths={pathsContainingModule(entry.id)} />
}
