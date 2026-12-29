import publicChallenges from '../../../../config/public-challenges.json'
import { SITE_INTERFACE_STAGE } from '@/features/site-interface/stage'

import { challenges, type Challenge } from './catalog'

/*
 * Which quick challenges the public site offers, at `/challenges`.
 *
 * `config/public-challenges.json` lists the slugs the owner has released, one decision each. While
 * the interface is in preview, the person previewing it sees every challenge, with the unreleased
 * ones marked; once it is live, a visitor sees the released ones and no others. The development hub
 * keeps its own switch (`pilot.ts`).
 */

export const publicChallengesPath = '/challenges'
export const publicChallengePath = (item: Pick<Challenge, 'slug'>) =>
  `${publicChallengesPath}/${item.slug}`

const released: ReadonlySet<string> = new Set<string>(publicChallenges.released)

export function isChallengeReleased(slug: string) {
  return released.has(slug)
}

/** The challenges this build offers, in catalog order. */
export const listedChallenges: readonly Challenge[] = challenges.filter(
  (item) => SITE_INTERFACE_STAGE !== 'live' || released.has(item.slug),
)

export const areChallengesListed = listedChallenges.length > 0

/** The challenges that belong to a module, for its page and for the home page. */
export function challengesForModule(moduleId: string): Challenge[] {
  return listedChallenges.filter((item) => item.moduleId === moduleId)
}
