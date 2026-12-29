import type { Metadata, Route } from 'next'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { setRequestLocale } from 'next-intl/server'

import { Button } from '@/components/ui/button'
import { InterfacePreviewPanel } from '@/features/site-interface/InterfacePreviewPanel'
import { resolveInterfaceViewer } from '@/features/site-interface/server'
import { Link } from '@/i18n/navigation'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Interface preview',
  robots: { index: false, follow: false },
}

const stageCopy = {
  preview:
    'Preview. Every visitor gets the current site. A site admin can switch the rebuilt interface on for their own browser here, and off again.',
  live: 'Live. Every visitor gets the rebuilt interface.',
  off: 'Off.',
} as const

/**
 * Where a site admin switches the rebuilt interface on for their own browser. `/admin` already
 * requires `site_admin` (the proxy); the switch itself is checked again by `/api/site-interface`.
 */
export default async function AdminInterfacePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  setRequestLocale(locale)
  const viewer = await resolveInterfaceViewer({ account: 'always' })
  if (viewer.stage === 'off') notFound()

  return (
    <div className="container max-w-3xl space-y-8 py-8 md:py-12">
      <header className="space-y-4">
        <Button asChild variant="outline" size="sm">
          <Link href={'/admin/modules' as Route}>
            <ArrowLeft aria-hidden="true" className="h-4 w-4" />
            Modules in development
          </Link>
        </Button>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Admin</p>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-foreground">
            Rebuilt interface
          </h1>
          <p className="mt-3 text-base leading-7 text-muted-foreground">
            The new header and navigation, module catalog, learner home, study plans, progress and
            training-program tools. Release stage: {stageCopy[viewer.stage]}
          </p>
        </div>
      </header>

      {viewer.stage === 'preview' ? <InterfacePreviewPanel canPreview={viewer.canPreview} /> : null}

      <section className="space-y-3 text-sm leading-6 text-muted-foreground">
        <h2 className="text-base font-semibold text-foreground">What the preview changes</h2>
        <ul className="list-disc space-y-1.5 ps-5">
          <li>Only this browser. The switch is a cookie that lasts 30 days.</li>
          <li>
            The beta-hub modules are listed as available modules, and their “in development” badge
            is hidden. Their addresses, access and feedback tools are unchanged.
          </li>
          <li>
            Launch is a source change (<code>config/site-interface.json</code>) and a deployment.
            The checklist is in <code>docs/site-rebuild.md</code>.
          </li>
        </ul>
      </section>
    </div>
  )
}
