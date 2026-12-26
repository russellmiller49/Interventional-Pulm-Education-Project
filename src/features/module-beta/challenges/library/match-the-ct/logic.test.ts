import fs from 'fs'
import path from 'path'
import { driveScope } from '@/lib/airway-anatomy/drive'
import {
  buildScopePoseSnapshot,
  createInitialScopeState,
  sampleEdgePose,
  updateLookOffset,
  type ScopeState,
} from '@/lib/airway-anatomy/scope-state'
import {
  buildTransportFrames,
  poseWithTransport,
  scopeOpticalFrame,
} from '@/lib/airway-anatomy/transport-frames'
import type {
  AirwayAnatomyCaseManifest,
  AirwayGraph,
  CenterlineLabels,
  Vec3,
} from '@/lib/airway-anatomy/types'
import { minus, scalar, steerFrame, unit } from '@/lib/bronchoscopy-core/frame'
import {
  airwayMap,
  canConfirm,
  canName,
  expertSteps,
  finished,
  matchDebrief,
  matchNote,
  matchReducer,
  matchTasks,
  matchTeaching,
  movedTo,
  patients,
  sideTurns,
  startRun,
  type MatchAction,
  type MatchRun,
  type MatchVariant,
  type Tip,
} from './logic'
import meta from './meta'

const read = <T>(file: string) =>
  JSON.parse(
    fs.readFileSync(path.join(process.cwd(), 'public/airway-anatomy/case-001', file), 'utf8'),
  ) as T
const manifest = read<AirwayAnatomyCaseManifest>('case_manifest.json')
const graph = read<AirwayGraph>('metadata/airway_graph.json')
const labels = read<CenterlineLabels>('metadata/centerline_labels.json')
const map = airwayMap(graph, labels, manifest.ostialLandmarks)
const frames = buildTransportFrames(
  graph,
  manifest.orientationLandmarks,
  manifest.interaction.rootUpLps,
)
const variants = meta.variants
const edgeOf = (id: number) => map.index.edgesById.get(id)!

/* ---- the module's own scope, driven the way its buttons drive it ---- */

const STEP_MM = 3
const STEER_DEG = 3
const clamp = (value: number) => Math.max(-1, Math.min(1, value))
const frameOf = (scope: ScopeState) =>
  scopeOpticalFrame(
    poseWithTransport(
      buildScopePoseSnapshot({ state: scope, graph, labels, lookAheadMm: 12 }),
      frames,
    ),
  )
function steer(scope: ScopeState, right: number, up: number): ScopeState {
  const next = steerFrame(frameOf(scope), right, up)
  const base = frames.at(scope.edgeId, scope.distanceMm)
  const deg = 180 / Math.PI
  return updateLookOffset(scope, {
    yawDeg: Math.atan2(-scalar(next.forward, base.right), scalar(next.forward, base.forward)) * deg,
    pitchDeg: Math.asin(clamp(scalar(next.forward, base.up))) * deg,
  })
}

type Trip = { scope: ScopeState; run: MatchRun }
const begin = (variant: MatchVariant): Trip => {
  const { edgeId, distanceMm } = patients[variant].start
  return { scope: createInitialScopeState(graph, edgeId, distanceMm), run: startRun(variant) }
}
const tipOf = ({ scope }: Trip): Tip => ({
  edgeId: scope.edgeId,
  lps: sampleEdgePose(edgeOf(scope.edgeId), scope.distanceMm).point,
})
function press(trip: Trip, mm: number): Trip {
  const scope = driveScope(trip.scope, mm, graph, frames, frameOf(trip.scope), null)
  return { scope, run: movedTo(trip.run, scope.edgeId) }
}
/** Advances to the end of this bronchus, recenters, steers at the opening and goes in. */
function enter(trip: Trip, child: number): Trip {
  let now = trip
  const room = () => edgeOf(now.scope.edgeId).lengthMm - now.scope.distanceMm
  while (room() > STEP_MM) now = press(now, STEP_MM)
  const node = map.index.nodesById.get(edgeOf(now.scope.edgeId).endNodeId)!
  expect(node.childEdgeIds).toContain(child)
  const branch = edgeOf(child)
  const toward = unit(minus(sampleEdgePose(branch, Math.min(8, branch.lengthMm)).point, node.lps))
  const off = (scope: ScopeState) => -scalar(frameOf(scope).forward, toward)
  let scope = updateLookOffset(now.scope, { yawDeg: 0, pitchDeg: 0, rollDeg: 0 })
  for (let i = 0; i < 40; i += 1) {
    const best = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]
      .map(([x, y]) => steer(scope, x * STEER_DEG, y * STEER_DEG))
      .sort((a, b) => off(a) - off(b))[0]
    if (off(best) >= off(scope) - 1e-6) break
    scope = best
  }
  now = press({ ...now, scope }, STEP_MM)
  if (now.scope.edgeId !== child) now = press(now, STEP_MM)
  expect(now.scope.edgeId).toBe(child)
  return now
}
const act = (variant: MatchVariant, trip: Trip, action: MatchAction): Trip => ({
  ...trip,
  run: matchReducer(variant, map, trip.run, action),
})
const shifted = (at: Vec3, by: number): Vec3 => [at[0] + by, at[1], at[2]]
const markTip = (variant: MatchVariant, trip: Trip, off = 4) =>
  act(variant, trip, { type: 'mark', at: shifted(tipOf(trip).lps, off), tip: tipOf(trip) })
const confirm = (variant: MatchVariant, trip: Trip) =>
  act(variant, trip, { type: 'confirm', tip: tipOf(trip) })

/** The route down from where the scope starts, for each position. */
const down: Record<MatchVariant, readonly number[]> = {
  'case-1': [1, 4, 9],
  'case-2': [496, 20],
  'case-3': [2, 5, 11],
}
function toLastFork(variant: MatchVariant, from: Trip): Trip {
  let trip = from
  if (variant === 'case-3') while (trip.scope.edgeId !== 0) trip = press(trip, -STEP_MM)
  trip = markTip(variant, trip)
  for (const edge of down[variant]) trip = enter(trip, edge)
  return trip
}
function level(variant: MatchVariant, from: Trip): Trip {
  let trip = from
  const { crosshair } = patients[variant]
  const gap = (t: Trip) => Math.hypot(...minus(tipOf(t).lps, crosshair))
  for (let next = press(trip, 1); gap(next) < gap(trip); next = press(trip, 1)) trip = next
  return trip
}
function expert(variant: MatchVariant): Trip {
  let trip = markTip(variant, toLastFork(variant, begin(variant)))
  trip = level(variant, enter(trip, patients[variant].targetEdge))
  trip = confirm(variant, trip)
  return act(variant, trip, { type: 'name', code: patients[variant].target })
}

const doneIds = (variant: MatchVariant, run: MatchRun) =>
  matchTasks(variant, run)
    .filter((task) => task.done)
    .map((task) => task.id)
const row = (variant: MatchVariant, run: MatchRun, label: string) =>
  matchDebrief(variant, map, run).find((entry) => entry.label === label)!

describe('the three positions match the module’s own airway', () => {
  it.each(variants)('%s: edges, labels and crosshair', (variant) => {
    const { target, targetEdge, crosshair, parentEdges, route, names } = patients[variant]
    const edge = edgeOf(targetEdge)
    expect(labels.edgeLabels[String(targetEdge)]?.abbreviatedLabel).toBe(target)
    const middle = sampleEdgePose(edge, edge.lengthMm / 2).point
    expect(Math.hypot(...minus(middle, crosshair))).toBeLessThan(0.2)
    const parent = map.index.nodesById.get(edge.startNodeId)!.parentEdgeId
    expect(parentEdges).toContain(parent)
    // Every edge between the carina and the target is on the route.
    for (let id = parent; id !== null; ) {
      expect(route).toContain(id)
      id = map.index.nodesById.get(edgeOf(id).startNodeId)!.parentEdgeId
    }
    expect(route).toContain(patients[variant].start.edgeId)
    expect(names.map((entry) => entry.code)).toContain(target)
    const known = Object.values(labels.edgeLabels).map((label) => label?.abbreviatedLabel)
    for (const entry of names) expect(known).toContain(entry.code)
  })

  it('uses three different lobes', () => {
    const lobes = variants.map(
      (variant) => map.targets.find((entry) => entry.abbr === patients[variant].target)!.lobe,
    )
    expect(new Set(lobes).size).toBe(3)
  })

  it.each(variants)('%s: the slices named in the expert path hold the airway they name', (v) => {
    const slices = [
      ...expertSteps(v)
        .join(' ')
        .matchAll(/slice (\d+)/g),
    ].map((m) => Number(m[1]))
    expect(slices.length).toBeGreaterThan(1)
    const { originLps, spacingXyzMm } = manifest.ct
    for (const slice of slices) {
      const z = originLps[2] + slice * spacingXyzMm[2]
      const near = patients[v].route.some((id) => {
        const { pointsLps } = edgeOf(id)
        const heights = pointsLps.map((point) => point[2])
        return z > Math.min(...heights) - 1.5 && z < Math.max(...heights) + 1.5
      })
      expect(near).toBe(true)
    }
  })
})

describe('the expert path', () => {
  it.each(variants)('%s: driven with the module’s own steering, meets everything', (variant) => {
    const { run } = expert(variant)
    expect(doneIds(variant, run)).toEqual(['mark-start', 'mark-parent', 'arrive', 'name'])
    const rows = matchDebrief(variant, map, run)
    expect(rows).toHaveLength(5)
    expect(rows.filter((entry) => !entry.met)).toEqual([])
    expect(finished(run)).toBe(true)
    expect(matchTeaching(variant, map, run)[0].heading).toBe('The last fork')
  })

  it.each(variants)('%s: nothing is done at the start and nothing can be claimed', (variant) => {
    const trip = begin(variant)
    expect(doneIds(variant, trip.run)).toEqual([])
    expect(canConfirm(variant, trip.run)).toBe(false)
    expect(canName(trip.run)).toBe(false)
    expect(confirm(variant, trip).run).toBe(trip.run)
    expect(act(variant, trip, { type: 'name', code: patients[variant].target }).run).toBe(trip.run)
    // Pressing the mark with the pin still on the crosshair is not the tip.
    const marked = act(variant, trip, {
      type: 'mark',
      at: patients[variant].crosshair,
      tip: tipOf(trip),
    })
    expect(doneIds(variant, marked.run)).toEqual([])
  })
})

describe('typical mistakes', () => {
  it('case-3: marks the left main bronchus while the scope is on the right', () => {
    const start = begin('case-3')
    const leftMain = sampleEdgePose(edgeOf(2), 41).point
    const mistaken = act('case-3', start, { type: 'mark', at: leftMain, tip: tipOf(start) })
    expect(doneIds('case-3', mistaken.run)).toEqual([])
    expect(matchNote('case-3', mistaken.run)).toMatch(/withdraw to the carina/)
    const { run } = toLastFork('case-3', mistaken)
    const found = row('case-3', run, 'Finding the tip on the CT')
    expect(found.met).toBe(false)
    expect(found.expected).toMatch(/bronchus intermedius, on the other side/)
  })

  it('case-1: enters the lateral segment, and the debrief names it', () => {
    let trip = markTip('case-1', toLastFork('case-1', begin('case-1')))
    trip = confirm('case-1', enter(trip, 18))
    expect(canName(trip.run)).toBe(false)
    expect(matchNote('case-1', trip.run)).toMatch(/Go back to the fork above/)
    while (trip.scope.edgeId !== 9) trip = press(trip, -STEP_MM)
    trip = confirm('case-1', level('case-1', enter(trip, 19)))
    trip = act('case-1', trip, { type: 'name', code: 'RB4' })
    expect(finished(trip.run)).toBe(true)
    expect(doneIds('case-1', trip.run)).not.toContain('name')
    expect(row('case-1', trip.run, 'The turns').yours).toMatch(/RB4/)
    expect(row('case-1', trip.run, 'Arriving at the crosshair').met).toBe(false)
    expect(row('case-1', trip.run, 'The segment').yours).toMatch(/lateral/)
    expect(matchTeaching('case-1', map, trip.run)[0].heading).toBe('You entered RB4')
  })

  it('case-3: turns into LB6, the first branch off the back wall', () => {
    let trip = begin('case-3')
    while (trip.scope.edgeId !== 0) trip = press(trip, -STEP_MM)
    trip = enter(enter(enter(trip, 2), 5), 10)
    expect(sideTurns('case-3', map, trip.run)).toEqual([10])
    const [opening] = matchTeaching('case-3', map, trip.run)
    expect(opening.heading).toBe('You entered LB6')
    expect(opening.body).toMatch(/lower down/)
  })

  it('case-2: takes the lower lobe, and hears the module’s own landmark for that fork', () => {
    const trip = enter(begin('case-2'), 5)
    const [opening] = matchTeaching('case-2', map, trip.run)
    expect(opening.heading).toBe('You entered LLL')
    expect(opening.body).toMatch(/LUL anterior/)
  })

  it('counts a side branch once however deep the scope goes, and again on a second visit', () => {
    let run = startRun('case-1')
    for (const edge of [1, 3, 6, 12, 6, 3, 1, 3]) run = movedTo(run, edge)
    expect(sideTurns('case-1', map, run)).toEqual([3, 3])
    // Past the crosshair, in an unnamed branch of the marked bronchus, is still the marked airway.
    let past = startRun('case-1')
    for (const edge of [1, 4, 9, 19, 41]) past = movedTo(past, edge)
    expect(sideTurns('case-1', map, past)).toEqual([])
  })
})

describe('what the learner is told, and when', () => {
  it('says so when the mark is in the right bronchus at another level', () => {
    const trip = begin('case-2')
    const higher = sampleEdgePose(edgeOf(2), 15).point
    const { run } = act('case-2', trip, { type: 'mark', at: higher, tip: tipOf(trip) })
    expect(run.marks[0]).toMatchObject({ fits: false, sameAirway: true })
    expect(matchNote('case-2', run)).toMatch(/different level/)
  })

  it('needs a separate second mark, made above the last fork', () => {
    let trip = markTip('case-1', begin('case-1'))
    trip = markTip('case-1', trip)
    expect(doneIds('case-1', trip.run)).toEqual(['mark-start'])
    expect(matchNote('case-1', trip.run)).toMatch(/does not leave from this bronchus/)
  })

  it('never names the answer before it is earned', () => {
    for (const variant of variants) {
      const { target, targetEdge, parentWords } = patients[variant]
      let trip = toLastFork(variant, begin(variant))
      const said = [matchNote(variant, trip.run)]
      trip = markTip(variant, trip)
      said.push(matchNote(variant, trip.run))
      trip = confirm(variant, level(variant, enter(trip, targetEdge)))
      said.push(matchNote(variant, trip.run))
      const words = [
        ...said,
        ...patients[variant].brief,
        ...matchTasks(variant, trip.run).flatMap((t) => [t.label, t.detail]),
      ].join(' ')
      expect(words).not.toContain(target)
      expect(words).not.toContain(parentWords)
    }
  })

  it('freezes once it is over', () => {
    const { run, scope } = expert('case-1')
    const tip = tipOf({ run, scope })
    expect(movedTo(run, 3)).toBe(run)
    for (const action of [
      { type: 'mark', at: tip.lps, tip },
      { type: 'confirm', tip },
      { type: 'name', code: 'RB4' },
      { type: 'reveal' },
    ] as const)
      expect(matchReducer('case-1', map, run, action)).toBe(run)
  })
})
