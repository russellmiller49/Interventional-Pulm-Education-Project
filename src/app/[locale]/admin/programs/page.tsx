import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { DirectorRequestsAdmin } from '@/features/lms/components/DirectorRequestsAdmin'
import { SITE_INTERFACE_STAGE } from '@/features/site-interface/stage'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Director access',
  robots: { index: false, follow: false },
}

/**
 * `/admin` requires `site_admin` (the proxy), and the API behind this page checks it again.
 */
export default async function AdminProgramsPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  if (SITE_INTERFACE_STAGE === 'off') notFound()
  return <DirectorRequestsAdmin />
}
