import { LESSONS } from '@/features/peripheral-imaging/data/lessons'
import {
  DETECTOR_FIELD,
  LESION_CENTER,
  LESION_RADIUS,
  projectToDetector,
  windowRelationship,
  type Point3,
} from '@/features/peripheral-imaging/lib/physics'
import { DTS } from '@/features/peripheral-imaging/lib/tomosynthesis'
import { DTS_TOOL_MM } from '@/features/peripheral-imaging/components/suite/dtsModel'
import meta from './meta'
import {
  CONTROLS,
  DTS_LIMIT,
  OBLIQUE,
  PLANE_KEYS,
  act,
  actionNote,
  callOpen,
  depthSeen,
  needlePath,
  patients,
  planesStale,
  tipNow,
  toolComplete,
  toolDebrief,
  toolStart,
  toolTasks,
  windowPlanes,
  type PlaneKey,
  type Relation,
  type ToolAction,
  type ToolRun,
  type ToolVariant,
} from './logic'

const variants = [...meta.variants] as ToolVariant[]
const drive = (variant: ToolVariant, run: ToolRun, actions: readonly ToolAction[]) =>
  actions.reduce((before, action) => act(variant, before, action), run)

const obliques: ToolAction[] = [
  { type: 'turn', orbit: 60 },
  { type: 'turn', orbit: -60 },
]
const sweep: ToolAction[] = [
  { type: 'arc', arc: 60 },
  { type: 'dts-plane', plane: -18 },
  { type: 'mark', mark: 'tool' },
  { type: 'dts-plane', plane: 0 },
  { type: 'mark', mark: 'lesion' },
]
const onWindow = (tip: Point3): ToolAction[] => {
  const planes = windowPlanes(tip)
  return PLANE_KEYS.map((key: PlaneKey) => ({ type: 'plane', key, value: planes[key] }))
}
const look = (variant: ToolVariant): ToolAction[] =>
  patients[variant].first === 'dts'
    ? sweep
    : [{ type: 'spin' }, { type: 'slab', on: false }, ...onWindow(patients[variant].tip)]
const move = (shift: Point3): ToolAction[] =>
  shift.map((value, axis) => ({ type: 'shift', axis: axis as 0 | 1 | 2, value }))

const toCall = (variant: ToolVariant) => drive(variant, toolStart, [...obliques, ...look(variant)])
const called = (variant: ToolVariant, relation: Relation = patients[variant].relation) =>
  act(variant, toCall(variant), { type: 'call', relation })
/** Move, spin if anything moved, bring the planes to the window, record. */
function finish(variant: ToolVariant, run: ToolRun, shift: Point3) {
  let next = drive(variant, run, move(shift))
  if (!next.spun || planesStale(next)) next = act(variant, next, { type: 'spin' })
  return drive(variant, next, [
    { type: 'slab', on: false },
    ...onWindow(tipNow(variant, next)),
    { type: 'record' },
  ])
}
const row = (variant: ToolVariant, run: ToolRun, label: string) =>
  toolDebrief(variant, run).find((item) => item.label === label)!

/**
 * How far the tip lies outside the nodule's dashed outline, in pixels of the 512 px projection: the
 * outline is drawn 5 px outside the nodule (`components/suite/ProjectionOverlays.tsx`).
 */
function outsideOutline(tip: Point3, orbit: number) {
  const at = (point: Point3) =>
    projectToDetector(point, orbit).map((n) => (n / DETECTOR_FIELD) * 512)
  const [, end] = needlePath(tip)
  const [center, edge] = [
    at(LESION_CENTER),
    at([LESION_CENTER[0], LESION_CENTER[1], LESION_CENTER[2] + LESION_RADIUS]),
  ]
  const [u, v] = at(end)
  return Math.hypot(u - center[0], v - center[1]) - (Math.abs(edge[1] - center[1]) + 5)
}

describe.each(variants)('%s', (variant) => {
  const patient = patients[variant]

  it('has nothing done at the start', () => {
    expect(toolTasks(variant, toolStart).some((task) => task.done)).toBe(false)
    expect(callOpen(variant, toolStart)).toBe(false)
  })

  it('is met in full along the expert path', () => {
    const run = finish(variant, called(variant), patient.move)
    expect(toolComplete(run)).toBe(true)
    expect(toolTasks(variant, run).every((task) => task.done)).toBe(true)
    const rows = toolDebrief(variant, run)
    expect(rows).toHaveLength(6)
    expect(rows.filter((item) => !item.met)).toEqual([])
    expect(run.spins).toBe(patient.spins)
  })

  it('lies over the nodule on the frontal image', () => {
    expect(outsideOutline(patient.tip, 0)).toBeLessThan(0)
  })

  it('has the window where the patient says it is', () => {
    const { full, intersects, tipInside } = windowRelationship(patient.tip)
    const end = patient.tip.map((n, axis) => n + patient.move[axis]) as Point3
    expect(windowRelationship(end).full).toBe(true)
    if (patient.relation === 'within') {
      expect(full).toBe(true)
      expect(patient.move).toEqual([0, 0, 0])
    } else {
      expect(intersects).toBe(false)
      expect(tipInside).toBe(patient.relation === 'short')
    }
  })

  it('cannot be finished without the looks and the call', () => {
    expect(act(variant, toolStart, { type: 'call', relation: patient.relation })).toBe(toolStart)
    expect(act(variant, toolStart, { type: 'shift', axis: 0, value: 10 })).toBe(toolStart)
    expect(act(variant, toolStart, { type: 'record' })).toBe(toolStart)
    // One oblique, or the planes without the obliques, is not both.
    expect(callOpen(variant, drive(variant, toolStart, look(variant)))).toBe(false)
    expect(callOpen(variant, drive(variant, toolStart, obliques))).toBe(false)
  })

  it('freezes once recorded', () => {
    const done = finish(variant, called(variant), patient.move)
    for (const action of [
      { type: 'turn', orbit: 10 },
      { type: 'spin' },
      { type: 'shift', axis: 1, value: -20 },
      { type: 'slab', on: true },
      { type: 'record' },
    ] as ToolAction[])
      expect(act(variant, done, action)).toBe(done)
  })
})

it('separates only the needle at another depth when the C-arm turns', () => {
  // Every angle that counts as an oblique shows the gap where there is one.
  for (let orbit = OBLIQUE; orbit <= CONTROLS.orbit.max; orbit += 1)
    for (const angle of [-orbit, orbit])
      expect(outsideOutline(patients['case-1'].tip, angle)).toBeGreaterThan(1)
  // The other two stay over the nodule at any angle, in the lesion or short of it.
  for (let orbit = CONTROLS.orbit.min; orbit <= CONTROLS.orbit.max; orbit += 1) {
    expect(outsideOutline(patients['case-2'].tip, orbit)).toBeLessThan(0)
    expect(outsideOutline(patients['case-3'].tip, orbit)).toBeLessThan(0)
  }
})

it('shows tomosynthesis only for a needle that lies where those images have it', () => {
  for (const variant of variants)
    if (patients[variant].first === 'dts')
      expect(patients[variant].tip).toEqual([DTS_TOOL_MM.end, DTS.toolPlaneRelativeMm, 0])
  expect(variants.filter((variant) => patients[variant].first === 'dts')).toEqual(['case-1'])
})

it('quotes the course on what a limited arc leaves out', () => {
  const taught = LESSONS.flatMap((lesson) => lesson.blocks).map((block) => block.body)
  expect(taught.some((body) => body.includes(DTS_LIMIT))).toBe(true)
})

describe('typical mistakes', () => {
  it('does not take a mark on a narrow arc, or in a plane where the needle is blurred', () => {
    const narrow = drive('case-1', toolStart, [{ type: 'dts-plane', plane: -18 }])
    const early = act('case-1', narrow, { type: 'mark', mark: 'tool' })
    expect(early.marks.tool).toBeUndefined()
    expect(actionNote('case-1', narrow, early, { type: 'mark', mark: 'tool' })).toMatch(/Widen/)
    const blurred = drive('case-1', toolStart, [
      { type: 'arc', arc: 60 },
      { type: 'dts-plane', plane: 0 },
      { type: 'mark', mark: 'tool' },
    ])
    expect(blurred.markMisses).toBe(1)
    const end = finish(
      'case-1',
      drive('case-1', blurred, [...obliques, ...sweep, { type: 'call', relation: 'behind' }]),
      [10, 18, 0],
    )
    expect(row('case-1', end, 'The tomosynthesis planes')).toMatchObject({
      met: false,
      yours: expect.stringContaining('1 mark before that did not fit the images.'),
    })
  })

  it('asks for a gap between the two planes', () => {
    const close = drive('case-1', toolStart, [
      { type: 'arc', arc: 60 },
      { type: 'dts-plane', plane: -11 },
      { type: 'mark', mark: 'tool' },
      { type: 'dts-plane', plane: -9 },
      { type: 'mark', mark: 'lesion' },
    ])
    expect(close.markMisses).toBe(0)
    expect(depthSeen('case-1', close)).toBe(false)
  })

  it('brings the needle forward and forgets the window behind the tip', () => {
    const run = finish('case-1', called('case-1'), [0, 18, 0])
    expect(toolComplete(run)).toBe(false)
    expect(run.refusals).toEqual(['outside'])
    const end = finish('case-1', run, [10, 18, 0])
    expect(row('case-1', end, 'Recording it').yours).toContain('not wholly inside the nodule')
    expect(row('case-1', end, 'Cone-beam spins').met).toBe(false)
  })

  it('moves a needle that was already in', () => {
    const run = finish('case-2', called('case-2'), [-2, 0, 0])
    expect(toolComplete(run)).toBe(true)
    expect(row('case-2', run, 'The adjustment')).toMatchObject({
      met: false,
      yours: expect.stringContaining('Its window was already inside the nodule.'),
    })
    expect(row('case-2', run, 'Cone-beam spins')).toMatchObject({ met: false })
  })

  it('takes the tip for the window', () => {
    const run = act('case-3', called('case-3', 'within'), { type: 'record' })
    expect(toolComplete(run)).toBe(false)
    expect(run.refusals).toEqual(['outside'])
    const end = finish('case-3', run, [14, 0, 0])
    expect(row('case-3', end, 'Your call').met).toBe(false)
    expect(row('case-3', end, 'Recording it').met).toBe(false)
    expect(row('case-3', end, 'The adjustment').met).toBe(true)
  })

  it('records on planes from before the move', () => {
    const moved = drive('case-3', called('case-3'), move([14, 0, 0]))
    const run = act('case-3', moved, { type: 'record' })
    expect(run.refusals).toEqual(['stale'])
    const end = finish('case-3', run, [14, 0, 0])
    expect(toolComplete(end)).toBe(true)
    expect(row('case-3', end, 'Recording it').yours).toContain('on planes from before the move')
  })

  it('reads the slab, or planes that miss the window', () => {
    const slab = drive('case-2', called('case-2'), [
      { type: 'slab', on: true },
      { type: 'record' },
      { type: 'slab', on: false },
      { type: 'plane', key: 'coronal', value: -15 },
      { type: 'record' },
    ])
    expect(slab.refusals).toEqual(['slab', 'planes'])
    // With the slab on, planes through the window do not count as the look before the call.
    const thick = drive('case-2', toolStart, [
      ...obliques,
      { type: 'spin' },
      ...onWindow(patients['case-2'].tip),
    ])
    expect(callOpen('case-2', thick)).toBe(false)
  })
})
