import { notFound } from 'next/navigation'
import { pilot } from '@/features/module-beta/challenges/pilot'
import { ChallengePanel } from '@/features/module-beta/challenges/ChallengePanel'

export default async function Panel({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  const item = pilot()?.available.find((entry) => entry.slug === slug)
  if (!item) notFound()
  return <ChallengePanel key={slug} item={item} locale={locale} />
}
