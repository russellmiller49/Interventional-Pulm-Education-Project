import type { Metadata, Route } from 'next'
import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'

import { ChallengeView } from '@/features/lms/components/ChallengeView'
import { EmptyNote, LmsPage, linkButton } from '@/features/lms/components/primitives'
import { challengeBySlug } from '@/features/module-beta/challenges/catalog'
import { getPublicChallenge } from '@/features/module-beta/challenges/public.server'
import { requireNewInterface } from '@/features/site-interface/server'
import { interfaceRobots } from '@/features/site-interface/stage'
import { Link } from '@/i18n/navigation'

interface ChallengePageProps {
  params: Promise<{ locale: string; slug: string }>
}

export async function generateMetadata({ params }: ChallengePageProps): Promise<Metadata> {
  const item = getPublicChallenge((await params).slug)
  return {
    title: item ? `${item.title} · Quick challenge` : 'Quick challenge',
    description: item?.question,
    robots: item ? interfaceRobots : { index: false, follow: false },
  }
}

export default async function ChallengePage({ params }: ChallengePageProps) {
  const { locale, slug } = await params
  setRequestLocale(locale)
  await requireNewInterface(locale)

  if (!challengeBySlug(slug)) notFound()
  const item = getPublicChallenge(slug)
  // Someone kept the link to a challenge that has been taken down, or is not out yet.
  if (!item) {
    return (
      <LmsPage>
        <EmptyNote
          title="This challenge is not open right now"
          action={
            <Link href={'/challenges' as Route} className={linkButton.primary}>
              See the other challenges
            </Link>
          }
        />
      </LmsPage>
    )
  }
  return (
    <Suspense fallback={null}>
      <ChallengeView key={slug} item={item} />
    </Suspense>
  )
}
