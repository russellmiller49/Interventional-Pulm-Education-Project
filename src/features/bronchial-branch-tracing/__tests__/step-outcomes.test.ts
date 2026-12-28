import type { CtTrace } from '../content/ct-types'
import { ALL_LESSONS, buildTrip, routePlan } from '../content/nav-lessons'
import { targetById, traceForTarget } from '../content/targets'
import { mappedForks, type FrameLabels } from '../engine/arc-map'
import { responsePlane } from '../engine/junction-feedback'
import {
  navReducer,
  routeOption,
  startSession,
  type NavAction,
  type NavPlan,
  type NavSession,
  type NavStep,
} from '../engine/nav-session'
import {
  divisionBearings,
  planReducer,
  startPlan,
  type PlanAction,
  type PlanSession,
  type PlanSpec,
} from '../engine/plan-session'
import {
  ROLL_DRILL_FORKS,
  rollForkGeometry,
  rollReducer,
  startRollDrill,
  type RollAction,
  type RollSession,
} from '../engine/roll-drill'
import {
  navStepAttempted,
  navUndoneSteps,
  planStepAttempted,
  planUndoneSteps,
  rollStepAttempted,
  rollUndoneSteps,
  tripStepCount,
  tripUndoneSteps,
} from '../engine/step-outcomes'
import { startTrip } from '../engine/trip-session'
import { traceById } from '../geometry/native-ct'

/**
 * Step policy (owner decision 2026-11-29). No step here is passed by leaving it: a check lands or
 * the bench shows it. So "did the learner do the step" is "did they try it before it was shown",
 * and that is all these functions read. Each case drives the real reducers.
 */
const ALL_STEPS: NavStep[] = ['match', 'identify', 'choose']
const central = traceById('central-right')
const twoForks: NavPlan = {
  traceId: 'central-right',
  stations: [
    { checkpointIndex: 0, steps: ALL_STEPS },
    { checkpointIndex: 1, steps: ALL_STEPS },
  ],
  arrive: false,
}

/** A mark on the opening's own plane, well away from its lumen. */
function farMark(trace: CtTrace, plan: NavPlan, state: NavSession) {
  const plane = responsePlane(
    trace,
    plan.stations[state.station].checkpointIndex,
    state.identifyOption,
  )!
  return {
    slice: plane.slice,
    pixel: [plane.pixel[0] + 60, plane.pixel[1] + 60] as [number, number],
  }
}
function awayOption(trace: CtTrace, plan: NavPlan, state: NavSession) {
  const checkpointIndex = plan.stations[state.station].checkpointIndex
  const route = routeOption(trace, checkpointIndex)
  const options = trace.checkpoints[checkpointIndex].decision!.options.length
  return Array.from({ length: options }, (_, i) => i).find(
    (option) => option !== route && !state.declined.includes(option),
  )!
}

/**
 * Drives a trip to its end the way the bench lets a learner: every step shown, either at once
 * (`tryFirst` false) or only after one try of the learner's own that did not land.
 */
function drive(trace: CtTrace, plan: NavPlan, tryFirst: boolean) {
  const reduce = navReducer(trace, plan)
  let state = startSession(trace, plan)
  let shownUntried = 0
  for (let guard = 0; guard < 600; guard++) {
    let action: NavAction | null
    const tryNow = tryFirst && !navStepAttempted(state)
    switch (state.phase) {
      case 'match':
        action = tryNow ? { type: 'check-match' } : { type: 'show-match' }
        break
      case 'identify':
        action = tryNow
          ? { type: 'mark', mark: farMark(trace, plan, state) }
          : { type: 'show-mark' }
        break
      case 'choose':
        action = tryNow
          ? { type: 'choose', option: awayOption(trace, plan, state) }
          : { type: 'show-choice' }
        break
      case 'astray-in':
        action = { type: 'astray-arrive' }
        break
      case 'astray':
        action = { type: 'back-out' }
        break
      case 'astray-out':
        action = { type: 'astray-return' }
        break
      case 'ready':
        action = { type: 'drive' }
        break
      case 'drive':
        action = { type: 'arrive' }
        break
      default:
        action = null
    }
    if (!action) break
    if (action.type.startsWith('show-') && !navStepAttempted(state)) shownUntried++
    const next = reduce(state, action)
    expect(next).not.toBe(state)
    state = next
  }
  expect(['arrived', 'done']).toContain(state.phase)
  return { state, shownUntried }
}

describe('a step tried before it is shown', () => {
  it('is a check, a mark or a choice that did not land, at the fork the scope is at', () => {
    const reduce = navReducer(central, twoForks)
    let state = startSession(central, twoForks)
    expect(state.phase).toBe('match')
    expect(navStepAttempted(state)).toBe(false)
    state = reduce(state, { type: 'check-match' })
    expect([state.phase, navStepAttempted(state)]).toEqual(['match', true])

    state = reduce(state, { type: 'show-match' })
    expect([state.phase, navStepAttempted(state)]).toEqual(['identify', false])
    state = reduce(state, { type: 'mark', mark: farMark(central, twoForks, state) })
    expect([state.identifyOption, navStepAttempted(state)]).toEqual([0, true])
    // The next opening is its own step: nothing tried on it yet.
    state = reduce(state, { type: 'show-mark' })
    expect([state.phase, state.identifyOption, navStepAttempted(state)]).toEqual([
      'identify',
      1,
      false,
    ])

    state = reduce(state, { type: 'show-mark' })
    expect([state.phase, navStepAttempted(state)]).toEqual(['choose', false])
    state = reduce(state, { type: 'choose', option: awayOption(central, twoForks, state) })
    for (const action of ['astray-arrive', 'back-out', 'astray-return'] as const)
      state = reduce(state, { type: action })
    expect([state.phase, navStepAttempted(state)]).toEqual(['choose', true])
    // On the way to the next fork there is nothing to show.
    state = reduce(state, { type: 'show-choice' })
    expect([state.phase, navStepAttempted(state)]).toEqual(['ready', false])
  })

  it('is a mark, a segment, a circle or a division that did not fit, in planning', () => {
    const target = targetById('r-apical-anterior')!
    const trace = traceForTarget('r-apical-anterior')
    const spec: PlanSpec = {
      traceId: trace.id,
      targetId: target.id,
      parts: ['lesion', 'segment', 'frame', 'arcs'],
    }
    const reduce = planReducer(trace, target, spec)
    const run = (state: PlanSession, ...actions: PlanAction[]) => actions.reduce(reduce, state)
    let plan = startPlan(trace, target, spec)
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['lesion', false])
    plan = run(plan, { type: 'mark-lesion', mark: { slice: 300, pixel: [10, 10] } })
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['lesion', true])

    plan = run(plan, { type: 'show-lesion' })
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['segment', false])
    plan = run(plan, { type: 'choose-segment', code: 'RB3' })
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['segment', true])

    plan = run(plan, { type: 'show-segment' })
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['frame', false])
    const mirrored: FrameLabels = {
      top: 'medial',
      right: 'anterior',
      bottom: 'lateral',
      left: 'posterior',
    }
    plan = run(
      plan,
      ...(Object.keys(mirrored) as (keyof FrameLabels)[]).map(
        (rim) => ({ type: 'label-rim', rim, word: mirrored[rim] }) as PlanAction,
      ),
    )
    // Labelling is not yet a check.
    expect(planStepAttempted(plan)).toBe(false)
    plan = run(plan, { type: 'check-frame' })
    expect([plan.stage, planStepAttempted(plan)]).toEqual(['frame', true])

    plan = run(plan, { type: 'show-frame' })
    expect([plan.stage, plan.division, planStepAttempted(plan)]).toEqual(['arcs', 0, false])
    plan = run(
      plan,
      { type: 'place-arc', sector: 0 },
      { type: 'place-arc', sector: 2 },
      { type: 'lead-on', index: 0 },
      { type: 'check-arcs' },
    )
    expect([plan.division, planStepAttempted(plan)]).toEqual([0, true])
    // The next division is its own step.
    plan = run(plan, { type: 'show-arcs' })
    if (plan.stage === 'arcs') expect(planStepAttempted(plan)).toBe(false)
  })

  it('is a turn or a choice that did not fit, in the drill', () => {
    const run = (state: RollSession, ...actions: RollAction[]) => actions.reduce(rollReducer, state)
    let drill = run(startRollDrill(), { type: 'drive' }, { type: 'arrive' })
    expect([drill.phase, rollStepAttempted(drill)]).toEqual(['turn', false])
    // The map as drawn does not sit as a rolled picture does.
    drill = run(drill, { type: 'check' })
    expect([drill.phase, rollStepAttempted(drill)]).toEqual(['turn', true])
    drill = run(drill, { type: 'show-turn' })
    expect([drill.phase, rollStepAttempted(drill)]).toEqual(['choose', false])
    const geometry = rollForkGeometry(0)
    drill = run(drill, { type: 'choose', option: geometry.routeOption === 0 ? 1 : 0 })
    expect([drill.phase, rollStepAttempted(drill)]).toEqual(['choose', true])
  })
})

describe('the count of steps not done', () => {
  const asked = (state: NavSession) =>
    state.log.reduce(
      (sum, entry) =>
        sum + Number(entry.matchAsked) + Number(entry.identifyAsked) + Number(entry.chooseAsked),
      0,
    )

  it('is every asked step of a drive when each was shown untried, and none when each was tried first', () => {
    const mapped = traceForTarget('r-apical-anterior')
    const plans: [CtTrace, NavPlan][] = [
      [central, twoForks],
      [mapped, routePlan(mapped, { matchOptional: false, cruise: false })],
    ]
    for (const [trace, plan] of plans) {
      const shown = drive(trace, plan, false)
      expect(asked(shown.state)).toBeGreaterThan(0)
      expect(navUndoneSteps(plan, shown.state)).toBe(asked(shown.state))
      const tried = drive(trace, plan, true)
      // Driven as the bench allows where each step is required: nothing was shown untried.
      expect(tried.shownUntried).toBe(0)
      expect(navUndoneSteps(plan, tried.state)).toBe(0)
    }
  })

  it('leaves out a fork the bench demonstrates, and a fork flown through', () => {
    const worked: NavPlan = {
      ...twoForks,
      stations: twoForks.stations.map((station) => ({ ...station, worked: true })),
    }
    expect(navUndoneSteps(worked, drive(central, worked, false).state)).toBe(0)
    const mapped = traceForTarget('r-apical-anterior')
    const cruising = routePlan(mapped, { matchOptional: true, cruise: true })
    const flown = cruising.stations.filter((station) => station.cruise).length
    expect(flown).toBeGreaterThan(0)
    const { state } = drive(mapped, cruising, false)
    // Only the forks stopped at were asked anything: one choice each, the turn being optional.
    expect(navUndoneSteps(cruising, state)).toBe(cruising.stations.length - flown)
  })

  it('counts planning steps the same way, and nothing for a demonstrated plan or a map the bench drew', () => {
    const target = targetById('r-apical-anterior')!
    const trace = traceForTarget('r-apical-anterior')
    const divisions = mappedForks(trace, target).length
    const spec: PlanSpec = {
      traceId: trace.id,
      targetId: target.id,
      parts: ['lesion', 'segment', 'views', 'frame', 'arcs'],
    }
    const showAll = (using: PlanSpec) => {
      let plan = startPlan(trace, target, using)
      const reduce = planReducer(trace, target, using)
      for (const action of [
        { type: 'show-lesion' },
        { type: 'show-segment' },
        { type: 'views-done' },
        { type: 'show-frame' },
        ...Array.from({ length: divisions }, () => ({ type: 'show-arcs' })),
      ] as PlanAction[])
        plan = reduce(plan, action)
      expect(plan.stage).toBe('review')
      return plan
    }
    expect(planUndoneSteps(spec, showAll(spec))).toBe(3 + divisions)
    expect(planUndoneSteps({ ...spec, worked: true }, showAll({ ...spec, worked: true }))).toBe(0)

    // The learner's own map: every division drawn and checked, the rest tried then shown.
    const reduce = planReducer(trace, target, spec)
    let plan = startPlan(trace, target, spec)
    plan = reduce(plan, { type: 'mark-lesion', mark: { slice: 300, pixel: [10, 10] } })
    plan = reduce(plan, { type: 'show-lesion' })
    plan = reduce(plan, { type: 'choose-segment', code: target.segment.bronchusCode })
    plan = reduce(plan, { type: 'views-done' })
    plan = reduce(plan, { type: 'show-frame' })
    expect(plan.stage).toBe('arcs')
    for (let division = 0; division < divisions; division++) {
      const bearings = divisionBearings(trace, target, division, plan.frameTurn ?? 0)
      for (const bearing of bearings)
        plan = reduce(plan, { type: 'place-arc', sector: bearing.sector })
      plan = reduce(plan, { type: 'lead-on', index: bearings.findIndex((b) => b.onRoute) })
      plan = reduce(plan, { type: 'check-arcs' })
    }
    expect(plan.stage).toBe('review')
    // Only the circle was shown without a try.
    expect(planUndoneSteps(spec, plan)).toBe(1)

    const prefilled: PlanSpec = { ...spec, parts: ['frame', 'arcs'], prefilled: true }
    expect(planUndoneSteps(prefilled, startPlan(trace, target, prefilled))).toBe(0)
  })

  it('adds a trip’s planning and its drive, and counts every step of a trip that was not driven', () => {
    for (const lesson of ALL_LESSONS)
      lesson.trips.forEach((spec) => {
        const built = buildTrip(spec, { matchOptional: false, cruise: true })
        const session = startTrip(built.trace, built.target, built.trip)
        // Nothing has been shown at the start of a trip.
        expect([lesson.id, spec.title, tripUndoneSteps(built.trip, session)]).toEqual([
          lesson.id,
          spec.title,
          0,
        ])
        expect(tripStepCount(built.trip, built.trace, built.target)).toBeGreaterThanOrEqual(1)
      })
    const mapped = traceForTarget('r-apical-anterior')
    const target = targetById('r-apical-anterior')!
    const nav = routePlan(mapped, { matchOptional: true, cruise: true })
    const stopped = nav.stations.filter((station) => !station.cruise).length
    expect(
      tripStepCount(
        { plan: { traceId: mapped.id, targetId: target.id, parts: ['frame', 'arcs'] }, nav },
        mapped,
        target,
      ),
    ).toBe(1 + mappedForks(mapped, target).length + stopped)
  })

  it('counts the drill’s turns and choices shown untried', () => {
    const run = (state: RollSession, ...actions: RollAction[]) => actions.reduce(rollReducer, state)
    let shown = startRollDrill()
    let tried = startRollDrill()
    for (let fork = 0; fork < ROLL_DRILL_FORKS.length; fork++) {
      if (shown.phase === 'start') shown = run(shown, { type: 'drive' })
      shown = run(shown, { type: 'arrive' }, { type: 'show-turn' }, { type: 'show-choice' })
      expect(shown.phase).toBe('ready')
      if (fork < ROLL_DRILL_FORKS.length - 1) shown = run(shown, { type: 'drive' })

      if (tried.phase === 'start') tried = run(tried, { type: 'drive' })
      tried = run(tried, { type: 'arrive' })
      // A turn that does not fit, then shown; a choice that leads away, then shown.
      const geometry = rollForkGeometry(fork)
      tried = run(tried, { type: 'turn', degrees: 180 }, { type: 'check' })
      if (tried.phase === 'turn') {
        expect(rollStepAttempted(tried)).toBe(true)
        tried = run(tried, { type: 'show-turn' })
      }
      tried = run(tried, { type: 'choose', option: geometry.routeOption === 0 ? 1 : 0 })
      expect(rollStepAttempted(tried)).toBe(true)
      tried = run(tried, { type: 'show-choice' })
      expect(tried.phase).toBe('ready')
      if (fork < ROLL_DRILL_FORKS.length - 1) tried = run(tried, { type: 'drive' })
    }
    expect(rollUndoneSteps(shown)).toBe(ROLL_DRILL_FORKS.length * 2)
    expect(rollUndoneSteps(tried)).toBe(0)
  })
})
