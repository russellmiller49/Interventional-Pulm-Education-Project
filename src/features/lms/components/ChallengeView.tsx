'use client'

import type { Route } from 'next'
import { ArrowLeft } from 'lucide-react'
import { useLocale } from 'next-intl'

import type { Action } from '@/features/module-beta/challenges/activity'
import type { Challenge } from '@/features/module-beta/challenges/catalog'
import { ChallengePanel } from '@/features/module-beta/challenges/ChallengePanel'
import { FollowUpContext, type FollowUpProps } from '@/features/module-beta/challenges/kit/followUp'
import { PublicFollowUp } from '@/features/module-beta/challenges/PublicFollowUp'
import { publicChallengePath } from '@/features/module-beta/challenges/release'
import { Link } from '@/i18n/navigation'
import { recordGuestEvent } from '@/lib/guest-metrics/events'

/** Following the lesson link is counted where the link is, with the module it leads to. */
function countForGuests(item: Challenge, action: Action) {
  if (action === 'open') recordGuestEvent('challenge_open', item.slug)
  else if (action === 'explanation') recordGuestEvent('challenge_finish', item.slug)
  else if (action === 'another') recordGuestEvent('challenge_another', item.slug)
}

const renderFollowUp = (props: FollowUpProps) => <PublicFollowUp {...props} />

/** One quick challenge on the public site: the simulator, the debrief and where to go next. */
export function ChallengeView({ item }: { item: Challenge }) {
  const locale = useLocale()
  return (
    <div className="mx-auto w-full max-w-[1680px] px-3 pb-12 pt-3 sm:px-5">
      <Link
        href={'/challenges' as Route}
        className="lms-surface mb-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" />
        All quick challenges
      </Link>
      <FollowUpContext.Provider value={renderFollowUp}>
        <ChallengePanel
          item={item}
          locale={locale}
          sharePath={publicChallengePath(item)}
          onAction={countForGuests}
          inPage
        />
      </FollowUpContext.Provider>
    </div>
  )
}
