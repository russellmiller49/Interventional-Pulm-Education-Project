/**
 * Trace the route to the nodule: the bronchial branch tracing module's own trip, shortened.
 *
 * The trip is the module's (`engine/trip-session`): the CT trace, the segment, the nested arcs and
 * the drive all run through its reducers and its route geometry. What is left out is the ostium
 * circle's four words, which the map shows, and the fly-through of the central airways, which the
 * scope makes by itself. This file adds only what the challenge judges: which bronchus was named
 * and in what order, and that the airway was followed back before it was named.
 *
 * Nothing here reads or writes the learner's progress in the module.
 */
import type { CtNoduleTarget, CtTrace } from '@/features/bronchial-branch-tracing/content/ct-types'
import { routePlan } from '@/features/bronchial-branch-tracing/content/nav-lessons'
import { frameWords, sectorPhrase } from '@/features/bronchial-branch-tracing/content/plan-copy'
import { targetById, traceForTarget } from '@/features/bronchial-branch-tracing/content/targets'
import {
  mappedForks,
  type Anatomical,
  type Rim,
} from '@/features/bronchial-branch-tracing/engine/arc-map'
import { forkFacts } from '@/features/bronchial-branch-tracing/engine/fork-facts'
import { routeOption } from '@/features/bronchial-branch-tracing/engine/nav-session'
import {
  divisionBearings,
  lesionPathSlices,
  lesionShowPoint,
  planFrame,
} from '@/features/bronchial-branch-tracing/engine/plan-session'
import {
  startTrip,
  tripReducer,
  type TripAction,
  type TripPlan,
  type TripSession,
} from '@/features/bronchial-branch-tracing/engine/trip-session'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

export type RouteVariant = (typeof meta.variants)[number]

type Patient = {
  readonly targetId: string
  /** The bronchus the segmental bronchus leaves from, in words. */
  readonly parent: string
  readonly brief: readonly string[]
  /** What separates this route from its look-alikes, from the module's own fork explanations. */
  readonly teaching: readonly { readonly heading: string; readonly body: string }[]
}

const METHOD_CLOSE = {
  heading: 'When the view stops matching the map',
  body: 'Back out to the last division you are sure of, then choose again. The scope rolls as it enters each branch, so turn the map, or the scope, until the two sit the same way before you pick an opening.',
}

/** Three lesions of the module's own set, one lobe each, none from its closing set. */
export const patients: Readonly<Record<RouteVariant, Patient>> = {
  'case-1': {
    targetId: 'l-posterior-basal',
    parent: 'the left basal trunk',
    brief: [
      'A nodule in the left lower lobe, ringed on slice 268. An airway runs into it.',
      'You have the thin-slice CT now and the scope afterwards. Plan the route from the nodule back, then drive it.',
    ],
    teaching: [
      {
        heading: 'LB10 or its neighbors',
        body: 'The left basal trunk divides at about slice 285 and both daughters leave downward, so the level alone does not separate them. The common trunk for LB7+8 and LB9 heads toward the patient’s left. LB10 runs back and down, and from slice 279 down it is a separate round lumen behind and inside the others.',
      },
      {
        heading: 'The last division climbs',
        body: 'LB10 runs down, yet the branch that reaches this nodule turns back and up at the last division, from about slice 266 to 271. Follow the lumen from the last connection you are certain of. Do not force every step toward a lower slice.',
      },
      METHOD_CLOSE,
    ],
  },
  'case-2': {
    targetId: 'r-middle-lateral',
    parent: 'the middle lobe bronchus',
    brief: [
      'A nodule in the right middle lobe, ringed on slice 320. An airway runs into it.',
      'You have the thin-slice CT now and the scope afterwards. Plan the route from the nodule back, then drive it.',
    ],
    teaching: [
      {
        heading: 'RB4 or RB5',
        body: 'The middle lobe bronchus divides at about slice 307, almost entirely in one axial plane. The airways look like dark channels there, not round rings. The channel that carries on outward and slightly backward is RB4. The one that turns forward and medially is RB5. The wedge of soft tissue between them is the wall to look for.',
      },
      {
        heading: 'Forks that lie in the slice',
        body: 'RB4 also divides in the plane, at about slice 306: one daughter turns forward, and RB4a carries on outward and slightly backward. Each channel is only about a millimeter thick in the slice direction, so one slice up or down changes the picture more than usual. The last division separates up from down, and there you have to scroll again.',
      },
      METHOD_CLOSE,
    ],
  },
  'case-3': {
    targetId: 'r-posterior',
    parent: 'the short trunk RB1 and RB2 share',
    brief: [
      'A nodule in the right upper lobe, ringed on slice 447. An airway runs into it.',
      'You have the thin-slice CT now and the scope afterwards. Plan the route from the nodule back, then drive it.',
    ],
    teaching: [
      {
        heading: 'High in the lobe, and still RB2',
        body: 'The nodule sits high, and this route climbs to reach it, so RB1 is tempting. The connection decides it. RB1 and RB2 share a short trunk that divides at about slice 393. Scrolling up from there, the front lumen is small, round and stays in the same place: RB1, climbing toward the apex. The back one slides backward and outward: RB2, and this is the airway you followed down from the nodule.',
      },
      {
        heading: 'One branch up, one branch down',
        body: 'At the second division past the ostium one branch leaves upward, marked on slice 404, and the other downward, marked on slice 394. Find each on its own slice before you draw it.',
      },
      METHOD_CLOSE,
    ],
  },
}

/* ------------------------------------------------------------------ *
 * The trip
 * ------------------------------------------------------------------ */

export type RouteCase = {
  readonly target: CtNoduleTarget
  readonly trace: CtTrace
  readonly trip: TripPlan
  /** The divisions the map draws, as checkpoint indexes, from the segmental ostium out. */
  readonly forks: readonly number[]
  /** The words round the ostium circle. */
  readonly rim: Record<Rim, Anatomical>
  /** The fork that gives off the segmental bronchus: the first one the scope stops at. */
  readonly takeoff: number
  /** Where that fork lies on the CT. */
  readonly takeoffSlice: number
}

const cases = new Map<RouteVariant, RouteCase>()
export function routeCase(variant: RouteVariant): RouteCase {
  const known = cases.get(variant)
  if (known) return known
  const { targetId } = patients[variant]
  const target = targetById(targetId)
  if (!target) throw new Error(`No lesion ${targetId}`)
  const trace = traceForTarget(targetId)
  const nav = routePlan(trace, { matchOptional: true, cruise: true })
  const forks = mappedForks(trace, target)
  const frame = planFrame(trace, target)
  const first = nav.stations.find((station) => !station.cruise)
  if (!frame || !first) throw new Error(`Lesion ${targetId} has no map to drive by`)
  const takeoff = first.checkpointIndex
  const built: RouteCase = {
    target,
    trace,
    trip: {
      // Without `frame` among the parts, the circle's words are given and its turn is the scope's.
      plan: { traceId: trace.id, targetId, parts: ['lesion', 'segment', 'arcs'] },
      nav,
    },
    forks,
    rim: frameWords(frame),
    takeoff,
    takeoffSlice: forkFacts(trace, takeoff)!.forkSlice,
  }
  cases.set(variant, built)
  return built
}

/** The slices the CT can show: the route's own, widened to every slice the nodule is on. */
export function sliceRange({ trace, target }: RouteCase): [number, number] {
  const frames = target.patch.frames.map((frame) => frame.slice)
  return [
    Math.max(239, Math.min(trace.range[0], ...frames)),
    Math.min(478, Math.max(trace.range[1], ...frames)),
  ]
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

export type RouteRun = {
  readonly session: TripSession
  /** Slices looked at since the airway was marked, or since the last bronchus named. */
  readonly looked: readonly number[]
  /** Every bronchus named, in order. */
  readonly names: readonly string[]
  /** A bronchus was named before the airway had been followed back to where it leaves. */
  readonly early: boolean
  readonly revealed: boolean
}

export type RouteAction =
  | TripAction
  /** The CT is on this slice now. */
  | { readonly type: 'look'; readonly slice: number }
  | { readonly type: 'name'; readonly code: string }
  | { readonly type: 'reveal' }

/** How near the takeoff's slice the learner must have scrolled before naming the bronchus. */
export const FOLLOWED_SLICES = 3

export function followedBack(variant: RouteVariant, run: RouteRun) {
  const { takeoffSlice } = routeCase(variant)
  return run.looked.some((slice) => Math.abs(slice - takeoffSlice) <= FOLLOWED_SLICES)
}

export function startRun(variant: RouteVariant): RouteRun {
  const { trace, target, trip } = routeCase(variant)
  return {
    session: startTrip(trace, target, trip),
    looked: [],
    names: [],
    early: false,
    revealed: false,
  }
}

export const arrived = (run: RouteRun) => run.session.nav?.phase === 'arrived'
export const finished = (run: RouteRun) => run.revealed || arrived(run)

export function routeReducer(variant: RouteVariant) {
  const { trace, target, trip } = routeCase(variant)
  const step = tripReducer(trace, target, trip)
  return function reduce(run: RouteRun, action: RouteAction): RouteRun {
    if (action.type === 'restart') return startRun(variant)
    // Once the scope is there, or the path was shown, nothing changes what was done.
    if (finished(run)) return run
    switch (action.type) {
      case 'reveal':
        return { ...expertRun(variant), revealed: true }
      case 'look':
        return run.session.plan?.stage !== 'segment' || run.looked.includes(action.slice)
          ? run
          : { ...run, looked: [...run.looked, action.slice] }
      case 'name': {
        if (run.session.plan?.stage !== 'segment') return run
        if (!followedBack(variant, run)) return run.early ? run : { ...run, early: true }
        const session = step(run.session, {
          type: 'plan',
          action: { type: 'choose-segment', code: action.code },
        })
        if (session === run.session) return run
        // A name that did not fit is answered by following the airway back again.
        return { ...run, session, names: [...run.names, action.code], looked: [], early: false }
      }
      case 'plan':
        // The bronchus is named through `name`, which asks for the trace first.
        if (action.action.type === 'choose-segment') return run
        break
    }
    let session = step(run.session, action)
    // An opening chosen toward the nodule is driven into at once.
    if (session.nav?.phase === 'ready')
      session = step(session, { type: 'nav', action: { type: 'drive' } })
    return session === run.session ? run : { ...run, session }
  }
}

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

const segmentNamed = (variant: RouteVariant, run: RouteRun) =>
  run.session.plan?.segmentChoice === routeCase(variant).target.segment.bronchusCode

const mapDrawn = (run: RouteRun) =>
  Boolean(run.session.plan?.arcs.length) && run.session.plan!.arcs.every((entry) => entry.ok)

/** The station of the drive that stands at the segmental bronchus's takeoff. */
function takeoffStation(variant: RouteVariant) {
  const { trip, takeoff } = routeCase(variant)
  return trip.nav!.stations.findIndex((station) => station.checkpointIndex === takeoff)
}

function takeoffTaken(variant: RouteVariant, run: RouteRun) {
  const nav = run.session.nav
  if (run.session.stage !== 'navigate' || !nav) return false
  const station = takeoffStation(variant)
  return nav.station > station || (nav.station === station && nav.choice !== null)
}

export function routeTasks(variant: RouteVariant, run: RouteRun): ChallengeTask[] {
  const { target } = routeCase(variant)
  const plan = run.session.plan
  return [
    {
      id: 'mark',
      label: 'Mark the airway that runs into the nodule',
      done: Boolean(plan?.lesionMark?.ok),
      detail: `The nodule is ringed on slice ${target.slice}. Scroll above and below it, find the lumen that leads into it, and click inside that lumen.`,
    },
    {
      id: 'segment',
      label: 'Follow it back and name its segmental bronchus',
      done: segmentNamed(variant, run),
      detail:
        'Keep the lumen in view as it joins larger airways. Click to drop a pin where you have got to.',
    },
    {
      id: 'map',
      label: 'Draw each division from there to the nodule',
      done: mapDrawn(run),
      detail:
        'Scroll from the fork until the branches separate. Compare them with each other: which side does each leave toward? Mark the one that goes on toward the nodule.',
    },
    {
      id: 'takeoff',
      label: 'Drive the scope into that segmental bronchus',
      done: takeoffTaken(variant, run),
      detail:
        'The scope flies through the central airways and stops where the bronchus leaves. The openings carry the same numbers on the CT.',
    },
    {
      id: 'arrive',
      label: 'Follow your map to the nodule',
      done: arrived(run),
      detail: 'At each fork take the opening on the side of the arc that holds the star.',
    },
  ]
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

const count = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`

export function routeDebrief(variant: RouteVariant, run: RouteRun): DebriefRow[] {
  const { trace, target, trip, takeoff } = routeCase(variant)
  const plan = run.session.plan!
  const nav = run.session.nav!
  const bronchus = target.segment.bronchusCode
  const [low, high] = lesionPathSlices(trace)
  const code = (checkpointIndex: number, option: number) =>
    trace.checkpoints[checkpointIndex].decision!.options[option].airway.code

  const markMisses = plan.log.lesion.misses
  const missed = plan.arcs.flatMap((entry, i) =>
    entry.misses ? [{ i, misses: entry.misses }] : [],
  )
  const atTakeoff = nav.log[takeoffStation(variant)]
  const awayAtTakeoff = atTakeoff?.away ?? []
  const later = trip.nav!.stations.flatMap((station, i) => {
    const wrong = nav.log[i]?.wrongTurns ?? 0
    return station.checkpointIndex > takeoff && wrong
      ? [{ division: routeCase(variant).forks.indexOf(station.checkpointIndex) + 1, wrong }]
      : []
  })
  const turns = plan.arcs.length

  return [
    {
      label: 'The airway into the nodule',
      yours: markMisses
        ? `${count(markMisses, 'mark')} in another place first, then slice ${plan.lesionMark?.slice}.`
        : `First mark, on slice ${plan.lesionMark?.slice}.`,
      expected: `The lumen that runs into the nodule at the first mark, between slices ${low} and ${high}.`,
      met: markMisses === 0,
    },
    {
      label: 'Its segmental bronchus',
      yours: `${run.names.join(', then ')}.`,
      expected: `${bronchus}, once the airway had been followed back to where it leaves (about slice ${routeCase(variant).takeoffSlice}).`,
      met: run.names.length === 1 && run.names[0] === bronchus,
    },
    {
      label: 'The map',
      yours: missed.length
        ? `${missed
            .map(({ i, misses }) => `Division ${i + 1} took ${misses + 1} checks`)
            .join('. ')}.`
        : `All ${turns} divisions fitted at the first check.`,
      expected: `Each of the ${turns} divisions at the first check, with both branches found on the CT before drawing.`,
      met: missed.length === 0,
    },
    {
      label: 'Into the segmental bronchus',
      yours: awayAtTakeoff.length
        ? `Into ${awayAtTakeoff.map((option) => code(takeoff, option)).join(' and ')} first, backed out, then ${bronchus}.`
        : `${bronchus} at the first choice.`,
      expected: `${bronchus}, opening ${routeOption(trace, takeoff) + 1}, at the first choice.`,
      met: awayAtTakeoff.length === 0,
    },
    {
      label: 'The turns past it',
      yours: later.length
        ? `${later
            .map(
              ({ division, wrong }) =>
                `At division ${division}, ${count(wrong, 'turn')} into a branch that leads away`,
            )
            .join('. ')}.`
        : `All ${turns} from the map, no branch driven that leads away.`,
      expected: `The opening on the side of the starred arc at all ${turns} divisions.`,
      met: later.length === 0,
    },
  ]
}

/* ------------------------------------------------------------------ *
 * The expert path
 * ------------------------------------------------------------------ */

/** The next thing an expert does from here, as the action its control sends. */
export function expertAction(variant: RouteVariant, run: RouteRun): RouteAction | null {
  const { trace, target, takeoffSlice } = routeCase(variant)
  const { plan, nav, stage } = run.session
  if (finished(run)) return null
  if (stage === 'plan' && plan) {
    if (plan.stage === 'lesion')
      return { type: 'plan', action: { type: 'mark-lesion', mark: lesionShowPoint(trace) } }
    if (plan.stage === 'segment')
      return followedBack(variant, run)
        ? { type: 'name', code: target.segment.bronchusCode }
        : { type: 'look', slice: takeoffSlice }
    if (plan.stage === 'arcs') {
      const bearings = divisionBearings(trace, target, plan.division, 0)
      const here = plan.arcs[plan.division]
      if (here.placed.length < bearings.length)
        return {
          type: 'plan',
          action: { type: 'place-arc', sector: bearings[here.placed.length].sector },
        }
      const onRoute = bearings.findIndex((bearing) => bearing.onRoute)
      if (here.leadsOn !== onRoute)
        return { type: 'plan', action: { type: 'lead-on', index: onRoute } }
      return { type: 'plan', action: { type: 'check-arcs' } }
    }
    return { type: 'plan', action: { type: 'finish' } }
  }
  if (!nav) return null
  if (nav.phase === 'choose')
    return {
      type: 'nav',
      action: {
        type: 'choose',
        option: routeOption(
          trace,
          routeCase(variant).trip.nav!.stations[nav.station].checkpointIndex,
        ),
      },
    }
  return { type: 'nav', action: { type: 'arrive' } }
}

export function expertRun(variant: RouteVariant): RouteRun {
  const reduce = routeReducer(variant)
  let run = startRun(variant)
  for (let guard = 0; guard < 200; guard += 1) {
    const action = expertAction(variant, run)
    if (!action) return run
    run = reduce(run, action)
  }
  throw new Error(`The expert path of ${variant} does not arrive`)
}

export function expertSteps(variant: RouteVariant): string[] {
  const { trace, target, takeoff, takeoffSlice, forks, rim } = routeCase(variant)
  const point = lesionShowPoint(trace)
  const bronchus = target.segment.bronchusCode
  const facts = forkFacts(trace, takeoff)!
  const opening = facts.openings[routeOption(trace, takeoff)]
  const way = takeoffSlice > point.slice ? 'toward the head' : 'toward the feet'
  return [
    `Slice ${point.slice}: click the lumen that runs into the nodule.`,
    `Follow it back ${way} to about slice ${takeoffSlice}, where it leaves ${patients[variant].parent}. Name ${bronchus}.`,
    ...forks.map((fork, division) => {
      const bearings = divisionBearings(trace, target, division, 0)
      const onward = bearings.find((bearing) => bearing.onRoute)!
      const others = bearings.filter((bearing) => !bearing.onRoute)
      return `Division ${division + 1}, slice ${forkFacts(trace, fork)!.forkSlice}: the branch that goes on leaves ${sectorPhrase(onward.sector, rim)}, the other ${others
        .map((bearing) => sectorPhrase(bearing.sector, rim))
        .join(' and ')}.`
    }),
    `Drive. At the first stop take opening ${opening.index + 1}, on the ${opening.side} of the view: ${bronchus}.`,
    `Then the starred side each time: ${forks
      .map((fork, division) => {
        const option = routeOption(trace, fork)
        return `division ${division + 1}, opening ${option + 1} (${forkFacts(trace, fork)!.openings[option].side})`
      })
      .join('; ')}.`,
  ]
}
