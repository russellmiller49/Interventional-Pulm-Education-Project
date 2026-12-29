import { betaRollout } from '../rollout'
import type { Challenge } from './catalog'
import { listedChallenges } from './release'

/*
 * The public list with the two server-side stops applied: a challenge withdrawn in an emergency
 * (`QUICK_CHALLENGES_WITHDRAWN`, no deployment needed), and one whose module is withheld from the
 * hub. Server only: the rollout file holds reviewer notes that must not reach the browser.
 */
export function getPublicChallenges(
  withdrawn = process.env.QUICK_CHALLENGES_WITHDRAWN ?? '',
): readonly Challenge[] {
  const stopped = new Set(withdrawn.split(',').map((slug) => slug.trim()))
  return listedChallenges.filter(
    (item) => !stopped.has(item.slug) && betaRollout[item.moduleId].stage !== 'withheld',
  )
}

export function getPublicChallenge(slug: string): Challenge | undefined {
  return getPublicChallenges().find((item) => item.slug === slug)
}
