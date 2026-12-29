import type { CtNoduleTarget, CtTrace } from '../content/ct-types'
import { mappedForks } from './arc-map'
import type { NavPlan, NavSession } from './nav-session'
import { planPrefilled, type PlanSession, type PlanSpec } from './plan-session'
import type { RollSession } from './roll-drill'
import type { TripPlan, TripSession } from './trip-session'

/**
 * What a trip's steps came to, for the step policy (`@/features/lms/step-policy`, owner decision
 * 2026-11-29).
 *
 * Here no step is passed by leaving it: a check has to land, or the bench is asked to show it
 * ("Show me"). So the one way on without doing a step is to have it shown before trying it. Where
 * a program requires each step, the bench offers to show a step only after the learner's own
 * attempt at it; these functions say when that is. A fork or a plan the bench demonstrates
 * (`worked`) is a demonstration, with nothing to attempt, and is left as it is.
 *
 * They also count, when a lesson ends, how many of its steps the learner did not do in that run:
 * steps the bench showed with no attempt before, and the steps of any trip not driven to its end.
 * A step tried and then shown was attempted, which is all that is asked. Only counts leave here:
 * nothing about a mark, a choice or how many tries a step took.
 *
 * Pure: reads the sessions the reducers already keep.
 */

/** The learner has tried the step the drive is on at this fork: a check, a mark or a choice that did not land. */
export function navStepAttempted(session: NavSession): boolean {
  const here = session.log[session.station]
  switch (session.phase) {
    case 'match':
      return (here?.matchMisses ?? 0) > 0
    case 'identify':
      // A mark standing on the opening being identified is one that missed: a mark in the lumen
      // moves on to the next opening.
      return Boolean(session.marks[session.identifyOption])
    case 'choose':
      return (here?.chooseMisses ?? 0) > 0
    default:
      return false
  }
}

/** The learner has tried the planning step the plan is on. */
export function planStepAttempted(plan: PlanSession): boolean {
  switch (plan.stage) {
    case 'lesion':
      return plan.log.lesion.misses > 0
    case 'segment':
      return plan.log.segment.misses > 0
    case 'frame':
      return plan.log.frame.misses > 0
    case 'arcs':
      return (plan.arcs[plan.division]?.misses ?? 0) > 0
    default:
      return false
  }
}

/** The learner has tried the step the drill is on at this division. */
export function rollStepAttempted(session: RollSession): boolean {
  const here = session.log[session.fork]
  if (session.phase === 'turn') return (here?.turnMisses ?? 0) > 0
  if (session.phase === 'choose') return (here?.chooseMisses ?? 0) > 0
  return false
}

/** Shown by the bench with no attempt of the learner's own before it. */
const shownUntried = (asked: boolean, shown: boolean, misses: number) =>
  asked && shown && misses === 0 ? 1 : 0

/**
 * Steps of a drive the bench did for the learner with no attempt before. Marking a fork's openings
 * is one step: the log keeps one tally for the fork, not one for each opening.
 */
export function navUndoneSteps(plan: NavPlan, session: NavSession): number {
  return session.log.reduce((sum, entry, station) => {
    if (plan.stations[station]?.worked) return sum
    return (
      sum +
      shownUntried(entry.matchAsked, entry.matchShown, entry.matchMisses) +
      shownUntried(entry.identifyAsked, entry.identifyShown, entry.identifyMisses) +
      shownUntried(entry.chooseAsked, entry.chooseShown, entry.chooseMisses)
    )
  }, 0)
}

/** Planning steps the bench did for the learner with no attempt before. */
export function planUndoneSteps(spec: PlanSpec, plan: PlanSession): number {
  // A demonstrated plan, and a map the bench drew, asked nothing of the learner.
  if (spec.worked || planPrefilled(spec, plan)) return 0
  const { lesion, segment, frame } = plan.log
  return (
    shownUntried(lesion.asked, lesion.shown, lesion.misses) +
    shownUntried(segment.asked, segment.shown, segment.misses) +
    shownUntried(frame.asked, frame.shown, frame.misses) +
    plan.arcs.filter((division) => division.shown && division.misses === 0).length
  )
}

/** Steps of one finished trip, planning and drive, that the learner did not do. */
export function tripUndoneSteps(trip: TripPlan, session: TripSession): number {
  return (
    (trip.plan && session.plan ? planUndoneSteps(trip.plan, session.plan) : 0) +
    (trip.nav && session.nav ? navUndoneSteps(trip.nav, session.nav) : 0)
  )
}

/**
 * How many steps a trip has, for a trip that was not driven to its end in this run: each planning
 * part (each mapped division of the map counted once), and each step of each fork the scope stops
 * at. None of them was reached, so demonstrated and unchecked steps count as well. Never less
 * than one.
 */
export function tripStepCount(
  trip: TripPlan,
  trace: CtTrace,
  target: CtNoduleTarget | null,
): number {
  const { plan, nav } = trip
  const planning = !plan
    ? 0
    : plan.prefilled
      ? 1
      : plan.parts.filter((part) => part !== 'arcs').length +
        (plan.parts.includes('arcs') && target ? mappedForks(trace, target).length : 0)
  const driving = !nav
    ? 0
    : nav.stations
        .filter((station) => !station.cruise)
        .reduce(
          (sum, station) =>
            sum + station.steps.filter((step) => step !== 'match' || !nav.matchOptional).length,
          0,
        )
  return Math.max(1, planning + driving)
}

/** Steps of the roll drill the bench did for the learner with no attempt before. */
export function rollUndoneSteps(session: RollSession): number {
  return session.log.reduce(
    (sum, entry) =>
      sum +
      shownUntried(true, entry.turnShown, entry.turnMisses) +
      shownUntried(true, entry.chooseShown, entry.chooseMisses),
    0,
  )
}
