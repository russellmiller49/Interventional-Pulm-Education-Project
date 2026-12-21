import { CAPSTONE_STATIONS } from '@/features/ebus-guided/content/capstone'
import { lessonHref } from '@/features/ebus-guided/content/curriculum'
import { mapStation } from '@/features/ebus-guided/content/station-map'
import meta from './meta'
import {
  categoryOf,
  expertPath,
  expertRoute,
  flaggedStations,
  nondiagnosticStations,
  orderSlips,
  planDebrief,
  planReducer,
  planStart,
  planTasks,
  requiredStations,
  routeReaches,
  accessOf,
  canMakeFurtherPasses,
  NO_NODE,
  stagingCases,
  type PlanAction,
  type PlanState,
  type StagingVariant,
} from './logic'

const drive = (state: PlanState, actions: readonly PlanAction[]) =>
  actions.reduce(planReducer, state)

/** The expert path, through the same actions the challenge's controls dispatch. */
function expertActions(variant: StagingVariant): PlanAction[] {
  const stations = requiredStations(variant)
  const actions: PlanAction[] = [
    ...stations.map((station): PlanAction => ({ type: 'tap', station })),
    { type: 'confirm-stations' },
    ...stations.map((station): PlanAction => ({ type: 'tap', station })),
    { type: 'confirm-order' },
    ...stations.map(
      (station): PlanAction => ({ type: 'set-route', station, route: expertRoute(station) }),
    ),
    { type: 'confirm-routes' },
  ]
  for (const station of stations) {
    actions.push({ type: 'sample' })
    if (nondiagnosticStations(variant).includes(station)) actions.push({ type: 'further-passes' })
  }
  actions.push({ type: 'sample' }, { type: 'call', call: stagingCases[variant].key })
  return actions
}

describe.each(meta.variants)('stage-the-mediastinum: %s', (variant) => {
  it('opens with an empty plan and no task done', () => {
    const state = planStart(variant)
    expect(planTasks(state).some((task) => task.done)).toBe(false)
  })

  it('plans the core mediastinal stations and every station imaging flags', () => {
    const required = requiredStations(variant)
    expect(required).toEqual(expect.arrayContaining(['4R', '4L', '7']))
    expect(required).toEqual(expect.arrayContaining(flaggedStations(variant)))
    for (const id of required) {
      expect(mapStation(id)).toBeDefined()
      expect(categoryOf(variant, id)).not.toBeNull()
      expect(accessOf(id)).not.toBe('neither')
    }
  })

  it('lists the expert plan in an order the grader accepts', () => {
    expect(orderSlips(variant, requiredStations(variant))).toEqual([])
  })

  it('is solved by the expert path, and the debrief says so', () => {
    const state = drive(planStart(variant), expertActions(variant))
    expect(state.phase).toBe('done')
    expect(planTasks(state).map((task) => task.done)).toEqual([true, true, true, true, true])
    expect(state.log.map((entry) => entry.station)).toEqual(requiredStations(variant))
    const rows = planDebrief(state)
    expect(rows.length).toBeGreaterThanOrEqual(3)
    expect(rows.length).toBeLessThanOrEqual(5)
    expect(rows.filter((row) => !row.met)).toEqual([])
  })

  it('keeps its learner copy clear of scoring and builder words', () => {
    const state = drive(planStart(variant), expertActions(variant))
    const c = stagingCases[variant]
    const copy = [
      ...c.brief,
      c.conclusion,
      c.teaching.text,
      ...expertPath(variant),
      ...planTasks(state).flatMap((task) => [task.label, task.detail ?? '']),
      ...planDebrief(state).flatMap((row) => [row.label, row.yours, row.expected]),
    ].join('\n')
    expect(copy).not.toMatch(
      /\b(score|scored|points|grade|graded|pass|passed|mastery|exam|quiz|competency|correct|incorrect|wrong|simulated|simulation|modeled|authored|preset|synthetic|engine|reducer|seed)\b/i,
    )
  })
})

it('links Learn more to the staging lesson', () => {
  expect(meta.lesson).toBe(lessonHref('systematic-staging'))
})

it('reads the capstone patient from the capstone itself', () => {
  for (const station of CAPSTONE_STATIONS)
    expect(categoryOf('right-upper-lobe', station.station)).toBe(station.category)
  expect(requiredStations('right-upper-lobe')).toEqual(CAPSTONE_STATIONS.map((s) => s.station))
  expect(nondiagnosticStations('right-upper-lobe')).toEqual(['4R'])
  expect(stagingCases['right-upper-lobe'].key).toBe('N2a')
})

it('makes 4R the N3 station for a left lung primary', () => {
  expect(categoryOf('left-upper-lobe', '4R')).toBe('N3')
  expect(categoryOf('left-upper-lobe', '4L')).toBe('N2')
  expect(stagingCases['left-upper-lobe'].key).toBe('N2a')
})

it('places a right-sided station 8 node in N2 for a right primary, reached only by EUS-B', () => {
  expect(categoryOf('right-lower-lobe', '8')).toBe('N2')
  expect(accessOf('8')).toBe('eus-b')
  expect(routeReaches('eus-b', 'ebus')).toBe(false)
  expect(routeReaches('both', 'eus-b')).toBe(true)
  // Without the node's side the map cannot settle 8 or 9.
  expect(categoryOf('right-upper-lobe', '8')).toBeNull()
})

it('accepts either order within a category', () => {
  expect(orderSlips('right-upper-lobe', ['4L', '4R', '7', '11Ri'])).toEqual([])
  expect(orderSlips('right-lower-lobe', ['4L', '8', '7', '4R'])).toEqual([])
})

describe('a typical mistake', () => {
  it('leaving out the unflagged core stations is refused, recorded and shown', () => {
    let state = drive(planStart('left-upper-lobe'), [
      { type: 'tap', station: '4L' },
      { type: 'confirm-stations' },
    ])
    expect(state.phase).toBe('stations')
    expect(planTasks(state)[0].done).toBe(false)
    expect(state.firstMissing).toEqual(['4R', '7'])
    expect(state.note).toMatch(/leaves out 2 stations/)
    state = drive(state, [
      { type: 'tap', station: '4R' },
      { type: 'tap', station: '7' },
      { type: 'confirm-stations' },
    ])
    expect(planTasks(state)[0].done).toBe(true)
    const row = planDebrief(state).find((entry) => entry.label === 'Stations on the plan')!
    expect(row.met).toBe(false)
    expect(row.yours).toBe('Your first plan left out 4R and 7.')
  })

  it('sampling an N2 station before the N3 station is refused and named', () => {
    let state = drive(planStart('right-upper-lobe'), [
      ...['4L', '7', '4R', '11Ri'].map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-stations' },
      ...['7', '4L', '4R', '11Ri'].map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-order' },
    ])
    expect(state.phase).toBe('order')
    expect(planTasks(state)[1].done).toBe(false)
    expect(state.firstSlips).toEqual([
      { earlier: '7', earlierCategory: 'N2', later: '4L', laterCategory: 'N3' },
    ])
    state = drive(state, [
      { type: 'clear-order' },
      ...['4L', '7', '4R', '11Ri'].map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-order' },
    ])
    expect(state.phase).toBe('routes')
    const row = planDebrief(state).find((entry) => entry.label === 'Sampling order')!
    expect(row.met).toBe(false)
    expect(row.yours).toBe('Your first order put 7 (N2) before 4L (N3).')
  })

  it('sending station 8 through the airway is refused and recorded', () => {
    const stations = requiredStations('right-lower-lobe')
    const state = drive(planStart('right-lower-lobe'), [
      ...stations.map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-stations' },
      ...stations.map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-order' },
      ...stations.map((station): PlanAction => ({ type: 'set-route', station, route: 'ebus' })),
      { type: 'confirm-routes' },
    ])
    expect(state.phase).toBe('routes')
    expect(planTasks(state)[2].done).toBe(false)
    expect(state.firstRouteMisses).toEqual([{ station: '8', route: 'ebus' }])
  })

  it('moving on from a blood-only aspirate and calling N2b leave rows unmet', () => {
    const stations = requiredStations('right-upper-lobe')
    const state = drive(planStart('right-upper-lobe'), [
      ...stations.map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-stations' },
      ...stations.map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-order' },
      ...stations.map(
        (station): PlanAction => ({ type: 'set-route', station, route: expertRoute(station) }),
      ),
      { type: 'confirm-routes' },
      { type: 'sample' },
      { type: 'sample' },
      { type: 'sample' },
      { type: 'sample' },
      { type: 'sample' },
      { type: 'call', call: 'N2b' },
    ])
    expect(state.movedOn).toEqual(['4R'])
    const rows = planDebrief(state)
    expect(rows.find((row) => row.label === 'A blood-only aspirate')?.met).toBe(false)
    expect(rows.find((row) => row.label === 'N category')?.met).toBe(false)
  })

  it('an extra station is noted, and sampled as the survey finds it', () => {
    const stations = [...requiredStations('right-upper-lobe'), '10R']
    const state = drive(planStart('right-upper-lobe'), [
      ...stations.map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-stations' },
      ...['4L', '7', '4R', '10R', '11Ri'].map((station): PlanAction => ({ type: 'tap', station })),
      { type: 'confirm-order' },
      ...stations.map(
        (station): PlanAction => ({ type: 'set-route', station, route: expertRoute(station) }),
      ),
      { type: 'confirm-routes' },
    ])
    expect(state.phase).toBe('sampling')
    const row = planDebrief(state).find((entry) => entry.label === 'Stations on the plan')!
    expect(row.met).toBe(true)
    expect(row.yours).toMatch(/You also planned 10R/)
    const sampled = drive(state, [
      { type: 'sample' },
      { type: 'sample' },
      { type: 'sample' },
      { type: 'further-passes' },
      { type: 'sample' },
    ])
    expect(sampled.log[3]).toEqual({ station: '10R', route: 'ebus', readings: [NO_NODE] })
    expect(canMakeFurtherPasses(sampled)).toBe(false)
  })
})
