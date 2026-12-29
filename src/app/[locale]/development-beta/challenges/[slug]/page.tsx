import { notFound } from 'next/navigation'
import { betaModuleById } from '@/features/module-beta/catalog'
import { betaRollout } from '@/features/module-beta/rollout'
import { BetaTestingFrame } from '@/features/module-beta/BetaTestingFrame'
import { pilot } from '@/features/module-beta/challenges/pilot'
import { Browse } from '@/features/module-beta/challenges/Discovery'
import { challengeBySlug } from '@/features/module-beta/challenges/catalog'

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  const current = pilot()
  if (!current || !challengeBySlug(slug)) notFound()
  const item = current.available.find((entry) => entry.slug === slug)
  if (!item)
    return (
      <div className="container py-12">
        <h1 className="text-2xl font-bold">This challenge is unavailable</h1>
        <Browse locale={locale} />
      </div>
    )
  const moduleEntry = betaModuleById(item.moduleId)!
  const note = betaRollout[moduleEntry.id].note
  return (
    <BetaTestingFrame
      key={slug}
      moduleEntry={moduleEntry}
      locale={locale}
      challenge={item}
      reviewNote={note ? { audience: note.audience, prompts: note.lookFor } : null}
    />
  )
}
