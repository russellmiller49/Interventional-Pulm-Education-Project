import { ASSESS_TARGET_IDS, lobeOf } from '@/features/bronchial-branch-tracing/content/targets'
import { routeOption } from '@/features/bronchial-branch-tracing/engine/nav-session'
import {
  divisionBearings,
  segmentChoices,
} from '@/features/bronchial-branch-tracing/engine/plan-session'
import {
  arrived,
  expertAction,
  expertRun,
  expertSteps,
  finished,
  patients,
  routeCase,
  routeDebrief,
  routeReducer,
  routeTasks,
  startRun,
  type RouteAction,
  type RouteRun,
  type RouteVariant,
} from './logic'
import meta from './meta'

const variants = meta.variants

/** Runs the expert's actions until `stop` says so. */
function expertUntil(variant: RouteVariant, stop: (run: RouteRun) => boolean, from?: RouteRun) {
  const reduce = routeReducer(variant)
  let run = from ?? startRun(variant)
  for (let guard = 0; guard < 200 && !stop(run); guard += 1) {
    const action = expertAction(variant, run)
    if (!action) break
    run = reduce(run, action)
  }
  return run
}
const row = (variant: RouteVariant, run: RouteRun, label: string) =>
  routeDebrief(variant, run).find((entry) => entry.label === label)!

it('uses three lobes and nothing from the module’s closing set', () => {
  const targets = variants.map((variant) => routeCase(variant).target)
  expect(new Set(targets.map(lobeOf)).size).toBe(3)
  targets.forEach((target) => expect(ASSESS_TARGET_IDS).not.toContain(target.id))
})

describe.each(variants)('%s', (variant) => {
  const { trace, target, forks, takeoff, takeoffSlice } = routeCase(variant)
  const bronchus = target.segment.bronchusCode

  it('starts with nothing done, and the brief gives neither the bronchus nor the segment', () => {
    expect(routeTasks(variant, startRun(variant)).filter((task) => task.done)).toEqual([])
    const brief = patients[variant].brief.join(' ')
    segmentChoices(target).forEach((choice) => {
      expect(brief).not.toContain(choice.code)
      expect(brief.toLowerCase()).not.toContain(` ${choice.name} segment`)
    })
    expect(brief).not.toContain(target.segment.code)
    // The slice in the brief is the module's.
    expect(brief).toContain(`slice ${target.slice}`)
  })

  it('the expert path does every task, in order, and meets every row', () => {
    let done = 0
    const reduce = routeReducer(variant)
    let run = startRun(variant)
    for (let action = expertAction(variant, run); action; action = expertAction(variant, run)) {
      run = reduce(run, action)
      const now = routeTasks(variant, run).filter((task) => task.done).length
      expect(now - done).toBeGreaterThanOrEqual(0)
      expect(now - done).toBeLessThanOrEqual(1)
      done = now
    }
    expect(done).toBe(5)
    expect(arrived(run)).toBe(true)
    const rows = routeDebrief(variant, run)
    expect(rows).toHaveLength(5)
    expect(rows.filter((entry) => !entry.met)).toEqual([])
    expect(expertSteps(variant)).toHaveLength(4 + forks.length)
    expect(expertSteps(variant).join(' ')).toContain(bronchus)
  })

  it('a bronchus named before the airway was followed back is not taken', () => {
    const reduce = routeReducer(variant)
    let run = expertUntil(variant, (r) => r.session.plan?.stage === 'segment')
    const before = run.session
    for (const choice of segmentChoices(target))
      run = reduce(run, { type: 'name', code: choice.code })
    expect(run.early).toBe(true)
    expect(run.names).toEqual([])
    expect(run.session).toBe(before)
    // The module's own action does not go round it.
    run = reduce(run, { type: 'plan', action: { type: 'choose-segment', code: bronchus } })
    expect(run.session.plan?.stage).toBe('segment')
  })

  it('names the neighbor that was named first, and asks for the trace again', () => {
    const reduce = routeReducer(variant)
    const other = segmentChoices(target).find((choice) => choice.code !== bronchus)!.code
    let run = expertUntil(variant, (r) => r.session.plan?.stage === 'segment')
    run = reduce(run, { type: 'look', slice: takeoffSlice })
    run = reduce(run, { type: 'name', code: other })
    run = reduce(run, { type: 'name', code: bronchus })
    expect(run.early).toBe(true)
    expect(run.session.plan?.stage).toBe('segment')
    run = expertUntil(variant, finished, run)
    const named = row(variant, run, 'Its segmental bronchus')
    expect(named.met).toBe(false)
    expect(named.yours).toBe(`${other}, then ${bronchus}.`)
    expect(routeDebrief(variant, run).filter((entry) => !entry.met)).toHaveLength(1)
  })

  it('a mark away from the airway, and a division drawn round the other way, are both told', () => {
    const reduce = routeReducer(variant)
    let run = startRun(variant)
    run = reduce(run, {
      type: 'plan',
      action: {
        type: 'mark-lesion',
        mark: { slice: target.slice, pixel: [target.pixel[0] + 40, target.pixel[1] + 40] },
      },
    })
    expect(routeTasks(variant, run)[0].done).toBe(false)
    run = expertUntil(variant, (r) => r.session.plan?.stage === 'arcs', run)
    const bearings = divisionBearings(trace, target, 0, 0)
    const astray = bearings.findIndex((bearing) => !bearing.onRoute)
    bearings.forEach((bearing) => {
      run = reduce(run, { type: 'plan', action: { type: 'place-arc', sector: bearing.sector } })
    })
    run = reduce(run, { type: 'plan', action: { type: 'lead-on', index: astray } })
    run = reduce(run, { type: 'plan', action: { type: 'check-arcs' } })
    expect(run.session.plan?.division).toBe(0)
    run = expertUntil(variant, finished, run)
    expect(row(variant, run, 'The airway into the nodule').yours).toMatch(
      /^1 mark in another place/,
    )
    expect(row(variant, run, 'The map').yours).toBe('Division 1 took 2 checks.')
    expect(row(variant, run, 'The map').met).toBe(false)
  })

  it('names each branch driven that leads away, at the takeoff and past it', () => {
    const reduce = routeReducer(variant)
    let run = expertUntil(
      variant,
      (r) => r.session.nav?.phase === 'choose' && r.session.stage === 'navigate',
    )
    const leave = (checkpointIndex: number) => {
      const options = trace.checkpoints[checkpointIndex].decision!.options
      const option = options.findIndex((_, i) => i !== routeOption(trace, checkpointIndex))
      const actions: RouteAction[] = [
        { type: 'nav', action: { type: 'choose', option } },
        { type: 'nav', action: { type: 'astray-arrive' } },
        { type: 'nav', action: { type: 'back-out' } },
        { type: 'nav', action: { type: 'astray-return' } },
      ]
      run = actions.reduce(reduce, run)
      return options[option].airway.code
    }
    const wrong = leave(takeoff)
    expect(routeTasks(variant, run)[3].done).toBe(false)
    const station = run.session.nav!.station
    run = expertUntil(
      variant,
      (r) => r.session.nav?.phase === 'choose' && r.session.nav.station === station + 1,
      run,
    )
    leave(forks[0])
    run = expertUntil(variant, finished, run)
    expect(row(variant, run, 'Into the segmental bronchus').yours).toContain(`Into ${wrong} first`)
    expect(row(variant, run, 'The turns past it').yours).toMatch(/At division 1, 1 turn/)
    expect(routeDebrief(variant, run).filter((entry) => !entry.met)).toHaveLength(2)
  })

  it('freezes once the scope arrives or the path is shown', () => {
    const reduce = routeReducer(variant)
    const later: RouteAction[] = [
      { type: 'name', code: 'RB3' },
      { type: 'look', slice: 300 },
      { type: 'nav', action: { type: 'choose', option: 0 } },
      { type: 'nav', action: { type: 'turn', operation: 'flip' } },
      { type: 'reveal' },
    ]
    const there = expertRun(variant)
    later.forEach((action) => expect(reduce(there, action)).toBe(there))
    const shown = reduce(startRun(variant), { type: 'reveal' })
    expect(shown.revealed).toBe(true)
    expect(arrived(shown)).toBe(true)
    later.forEach((action) => expect(reduce(shown, action)).toBe(shown))
    expect(reduce(shown, { type: 'restart' })).toEqual(startRun(variant))
  })
})
