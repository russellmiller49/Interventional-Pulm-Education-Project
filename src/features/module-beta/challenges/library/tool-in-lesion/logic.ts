import { LESSONS } from '@/features/peripheral-imaging/data/lessons'
import { labControl } from '@/features/peripheral-imaging/engine/labMetrics'
import {
  LESION_CENTER,
  SLICE_THICKNESS,
  WINDOW_RADIUS,
  sphereSliceRadius,
  windowRelationship,
  type Point3,
} from '@/features/peripheral-imaging/lib/physics'
import { DTS } from '@/features/peripheral-imaging/lib/tomosynthesis'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

/*
 * Tool in lesion: on the frontal image the needle lies over the nodule in all three patients. The
 * fellow turns the C-arm, reads the reconstructed planes, says where the needle lies, moves it if
 * it needs moving, and records it in the lesion on planes that show where it is now.
 *
 * Everything is judged from the course's own geometry (`lib/physics.ts`): the needle lies along the
 * patient's left-right axis, its side-cutting window runs from 14 to 6 mm behind the tip, and
 * `windowRelationship` says whether that window is wholly in the lesion. Whether a plane shows the
 * window uses the same rule the planes are drawn with (`components/Diagrams.tsx`).
 *
 * The cone-beam planes are those of the last spin: a move leaves them behind until a new one. The
 * tomosynthesis images are fixed files with a needle 18 mm behind the nodule, its tip level with
 * the nodule's center (`build-dts-projections.py`). They can only be shown for a needle that lies
 * exactly there, so one patient's needle does, and that patient's sweep is the one before the move.
 */

export type ToolVariant = (typeof meta.variants)[number]
export type Relation = 'within' | 'front' | 'behind' | 'short'
export type PlaneKey = 'axial' | 'coronal' | 'sagittal'
export type Planes = Readonly<Record<PlaneKey, number>>
export type Mark = 'tool' | 'lesion'
type Teaching = { readonly lead: string; readonly text: string }

export const WINDOW_MM = { from: 14, to: 6 } as const

function control(lab: 'mpr' | 'geometry' | 'dts', key: string) {
  const spec = labControl(lab, key)
  if (spec?.kind !== 'range' || spec.min === undefined || spec.max === undefined)
    throw new Error(`The imaging course has no ${key} control.`)
  return {
    label: spec.label,
    min: spec.min,
    max: spec.max,
    step: spec.step ?? 1,
    unit: spec.unit ?? '',
  }
}
export const CONTROLS = {
  orbit: control('geometry', 'orbit'),
  arc: control('dts', 'sweep'),
  dtsPlane: control('dts', 'plane'),
  axial: control('mpr', 'axial'),
  coronal: control('mpr', 'coronal'),
  sagittal: control('mpr', 'sagittal'),
} as const
export const PLANE_KEYS: readonly PlaneKey[] = ['axial', 'coronal', 'sagittal']

/** How far each redirect slider goes, either way. */
export const SHIFT_LIMIT = 20
export const SHIFT_LABELS = [
  'Advance (+) or withdraw (−)',
  'Toward the front (+) or back (−)',
  'Toward the head (+) or feet (−)',
] as const

/** Obliquity each way that takes an 18 mm depth error clear of the dashed outline as it is drawn. */
export const OBLIQUE = 55
/** A tomosynthesis arc narrower than this barely separates the depths in these images. */
export const ARC_FOR_DEPTH = 40
/** How near a marked plane must be: the needle and the nodule are each sharp over several planes. */
export const MARK_TOLERANCE = { tool: 7, lesion: 9 } as const
/** The two marks have to say that there is a gap in depth. */
export const MARK_GAP = 9
const MARK_TRUTH = { tool: DTS.toolPlaneRelativeMm, lesion: 0 } as const

export type Patient = {
  readonly brief: readonly string[]
  /** What the first look in depth is made with. */
  readonly first: 'dts' | 'cbct'
  /** The needle tip from the center of the nodule: left, front, head. */
  readonly tip: Point3
  readonly relation: Relation
  /** The move the expert makes, or none. */
  readonly move: Point3
  readonly spins: number
  readonly reading: string
  readonly adjustment: string
  readonly expertPath: readonly string[]
  readonly teaching: readonly Teaching[]
}

function lessonBlock(title: string) {
  const block = LESSONS.flatMap((lesson) => lesson.blocks).find((item) => item.title === title)
  if (!block) throw new Error(`The imaging course has no block called ${title}.`)
  return block
}
const FOLLOW_THE_TOOL = lessonBlock('Follow the tool, not the streak')
const SLAB = lessonBlock('A slab helps tracking but can conceal depth')
if (!SLAB.detail) throw new Error('The imaging course no longer says what tool-in-lesion is not.')

/** The course's sentence on limited-angle depth (`dts-acquisition`); a test holds it to the lesson. */
export const DTS_LIMIT =
  'Because the arc is limited, depth along the beam is measured less well than the image plane: a nodule and a needle can look sharp across the image yet stretched in depth'

const NOT_A_DIAGNOSIS: Teaching = {
  lead: 'Tool in lesion is not a diagnosis.',
  text: SLAB.detail.body.split('. ')[0] + '.',
}
const WINDOW_NOT_TIP: Teaching = {
  lead: 'Follow the part that takes the tissue.',
  text: 'A needle tip can be inside the lesion while a side-cutting window remains outside it. Read where the window begins and ends, on more than one thin plane.',
}

const NEEDLE = `The needle has a side-cutting window that runs from ${WINDOW_MM.from} to ${WINDOW_MM.to} mm behind its tip. That is the part that takes the tissue.`

const TURN_STEP = `Turn C-arm obliquity past ${OBLIQUE}° one way, then past ${OBLIQUE}° the other way, and watch the tip against the dashed outline of the nodule.`

export const patients: Record<ToolVariant, Patient> = {
  'case-1': {
    brief: [
      'Peripheral nodule in the left lung, 18 mm across. The biopsy needle is out, and on the frontal image it lies over the nodule.',
      NEEDLE,
      'You have the C-arm and a tomosynthesis sweep. The one cone-beam CT spin is kept for confirming the needle after your call.',
    ],
    first: 'dts',
    tip: [0, DTS.toolPlaneRelativeMm, 0],
    relation: 'behind',
    move: [10, 18, 0],
    spins: 1,
    reading:
      'The needle is behind the nodule. On both obliques its tip leaves the outline, and on the wide sweep it is sharpest about 18 mm behind the plane where the nodule is.',
    adjustment:
      'Bring the needle about 18 mm toward the front, then about 10 mm further in. The tip was already level with the middle of the nodule, so moving it forward alone would leave the window at the near edge.',
    expertPath: [
      `Fluoroscopy: ${TURN_STEP} The tip leaves the outline on both sides, so the frontal overlap was only superimposition.`,
      'Tomosynthesis: set the DTS arc to 60°. Scroll DTS plane depth to about −18 mm, where the thin horizontal needle is sharpest, and select Needle is sharpest here. Scroll to about 0 mm, where the round nodule is sharpest, and select Nodule is sharpest here.',
      'Call it: the needle is behind the nodule.',
      'Redirect: toward the front +18 mm, and advance +10 mm, so that the middle of the window, 10 mm behind the tip, comes to the middle of the nodule.',
      'Cone-beam CT: take a spin, switch Thick slab off and set the axial, coronal and sagittal slices to 0 mm. The green window lies inside the outline on all three. Record it.',
    ],
    teaching: [
      {
        lead: 'What the sweep can and cannot show.',
        text: `${DTS_LIMIT}. On the 20° arc this needle looks much the same in every plane. On the 60° arc it is sharpest well behind the nodule, and still leaves a faint line in the nodule’s own plane. That line is blur from another depth. It does not put the needle in the nodule.`,
      },
      {
        lead: 'Overlap is not contact.',
        text: 'A single projection collapses the separation along the beam. Turning the C-arm brings it back: two structures at different depths move apart on the image.',
      },
      WINDOW_NOT_TIP,
      NOT_A_DIAGNOSIS,
    ],
  },
  'case-2': {
    brief: [
      'Peripheral nodule in the left lung, 18 mm across. The biopsy needle is out, and on the frontal image it lies over the nodule, with the tip near the far edge.',
      NEEDLE,
      'You have the C-arm and cone-beam CT.',
    ],
    first: 'cbct',
    tip: [11, 2, -1],
    relation: 'within',
    move: [0, 0, 0],
    spins: 1,
    reading:
      'The window is inside the nodule. The tip stays over the nodule on both obliques, and on thin axial, coronal and sagittal planes the whole green segment lies inside the outline.',
    adjustment:
      'Leave the needle where it is. The tip is past the far edge because the window sits behind it, and the window is where it should be.',
    expertPath: [
      `Fluoroscopy: ${TURN_STEP} The tip stays over the nodule. That does not yet say where the window is.`,
      'Cone-beam CT: take a spin and switch Thick slab off. Set the axial slice to −1 mm, the coronal slice to 2 mm and the sagittal slice to 1 mm, so that all three planes run through the green window.',
      'Call it: the sampling window is inside the nodule.',
      'Do not move the needle. The planes already show where it is, so record it on them.',
    ],
    teaching: [
      WINDOW_NOT_TIP,
      {
        lead: 'Why not center the tip?',
        text: 'Pulling this needle back until the tip sits in the middle of the nodule would take most of the window out of it. A move also makes the planes you have out of date, so it costs another spin.',
      },
      { lead: SLAB.title + '.', text: SLAB.body },
      NOT_A_DIAGNOSIS,
    ],
  },
  'case-3': {
    brief: [
      'Peripheral nodule in the left lung, 18 mm across. The biopsy needle is out, and on the frontal image the tip lies close to the middle of the nodule.',
      NEEDLE,
      'You have the C-arm and cone-beam CT.',
    ],
    first: 'cbct',
    tip: [-4, 1, -2],
    relation: 'short',
    move: [14, 0, 0],
    spins: 2,
    reading:
      'The tip is in and the window is not. The tip stays over the nodule on both obliques, but on thin planes the green segment ends before the outline of the nodule begins.',
    adjustment:
      'Advance the needle about 14 mm along its own line. Nothing else needs to change: its depth and its height are already right.',
    expertPath: [
      `Fluoroscopy: ${TURN_STEP} The tip stays over the nodule at every angle. Turning the C-arm cannot settle this one.`,
      'Cone-beam CT: take a spin and switch Thick slab off. Set the axial slice to −2 mm, the coronal slice to 1 mm and the sagittal slice to −14 mm, so that all three planes run through the green window. On the sagittal plane there is no nodule around it.',
      'Call it: the tip is in, but the window is short of the nodule.',
      'Redirect: advance +14 mm, and leave the other two at 0.',
      'Take a new spin. Set the sagittal slice to 0 mm. The green window now lies inside the outline on all three planes. Record it.',
    ],
    teaching: [
      WINDOW_NOT_TIP,
      {
        lead: 'Why the C-arm could not show it.',
        text: 'Turning the C-arm tests depth. This needle was at the right depth and the right height, and short along its own line. On these projections the window cannot be told from the shaft, so only the thin planes answer it.',
      },
      {
        lead: 'Metal misleads.',
        text: FOLLOW_THE_TOOL.body.split('. ').slice(0, 2).join('. ') + '.',
      },
      NOT_A_DIAGNOSIS,
    ],
  },
}

export const RELATIONS: readonly { readonly id: Relation; readonly text: string }[] = [
  { id: 'front', text: 'The needle is in front of the nodule' },
  { id: 'within', text: 'The sampling window is inside the nodule' },
  { id: 'short', text: 'The tip is in, but the window is short of the nodule' },
  { id: 'behind', text: 'The needle is behind the nodule' },
]
export const CALL_QUESTION = 'Where does the needle lie?'

export type Refusal = 'stale' | 'slab' | 'planes' | 'outside'

export type ToolRun = {
  readonly orbit: number
  readonly turned: { readonly low: number; readonly high: number }
  /** Tomosynthesis: the arc and plane on screen, and the planes the learner marked. */
  readonly arc: number
  readonly dtsPlane: number
  readonly marks: Readonly<Partial<Record<Mark, { readonly plane: number; readonly arc: number }>>>
  readonly markMisses: number
  /** How far the needle has been moved from where it was found. */
  readonly shift: Point3
  /** Where the needle was, by that measure, at the last spin. */
  readonly spun: Point3 | null
  readonly spins: number
  readonly planes: Planes
  readonly slab: boolean
  /** All three thin planes have run through the window at once, before the call. */
  readonly followed: boolean
  readonly call: Relation | null
  readonly refusals: readonly Refusal[]
  readonly recorded: { readonly tip: Point3; readonly shift: Point3 } | null
}

/** The planes open away from the needle and the nodule, as a thick slab. */
export const PLANES_AT_START: Planes = { axial: 15, coronal: 15, sagittal: 18 }

export const toolStart: ToolRun = {
  orbit: 0,
  turned: { low: 0, high: 0 },
  arc: 20,
  dtsPlane: 28,
  marks: {},
  markMisses: 0,
  shift: [0, 0, 0],
  spun: null,
  spins: 0,
  planes: PLANES_AT_START,
  slab: true,
  followed: false,
  call: null,
  refusals: [],
  recorded: null,
}

export type ToolAction =
  | { readonly type: 'turn'; readonly orbit: number }
  | { readonly type: 'arc'; readonly arc: number }
  | { readonly type: 'dts-plane'; readonly plane: number }
  | { readonly type: 'mark'; readonly mark: Mark }
  | { readonly type: 'spin' }
  | { readonly type: 'plane'; readonly key: PlaneKey; readonly value: number }
  | { readonly type: 'slab'; readonly on: boolean }
  | { readonly type: 'call'; readonly relation: Relation }
  | { readonly type: 'shift'; readonly axis: 0 | 1 | 2; readonly value: number }
  | { readonly type: 'record' }

const plus = (a: Point3, b: Point3): Point3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
const same = (a: Point3, b: Point3) => a.every((n, index) => n === b[index])

/** The needle now, and as the last spin caught it. */
export const tipNow = (variant: ToolVariant, run: ToolRun) => plus(patients[variant].tip, run.shift)
export const tipOnPlanes = (variant: ToolVariant, run: ToolRun) =>
  run.spun && plus(patients[variant].tip, run.spun)
export const planesStale = (run: ToolRun) => run.spun !== null && !same(run.spun, run.shift)

/** The needle on the projection, tail to tip, in the course's patient coordinates. */
export function needlePath(tip: Point3): readonly Point3[] {
  const at = plus(LESION_CENTER, tip)
  return [[at[0] - 65, at[1], at[2]], at]
}

/** Whether each thin plane shows the window, by the rule the planes are drawn with. */
export function windowOnPlanes(tip: Point3, planes: Planes): Record<PlaneKey, boolean> {
  const [x, y, z] = tip
  const cut = (gap: number) => sphereSliceRadius(gap, WINDOW_RADIUS, SLICE_THICKNESS) > 0
  return {
    axial: cut(z - planes.axial),
    coronal: cut(y - planes.coronal),
    sagittal:
      planes.sagittal + SLICE_THICKNESS / 2 > x - WINDOW_MM.from &&
      planes.sagittal - SLICE_THICKNESS / 2 < x - WINDOW_MM.to,
  }
}
const throughWindow = (tip: Point3, planes: Planes) =>
  Object.values(windowOnPlanes(tip, planes)).every(Boolean)

/** The planes that run through the middle of the window. */
export const windowPlanes = ([x, y, z]: Point3): Planes => ({
  axial: z,
  coronal: y,
  sagittal: x - (WINDOW_MM.from + WINDOW_MM.to) / 2,
})

export const markNear = (mark: Mark, plane: number, arc: number) =>
  arc >= ARC_FOR_DEPTH && Math.abs(plane - MARK_TRUTH[mark]) <= MARK_TOLERANCE[mark]

export const obliquesSeen = (run: ToolRun) =>
  run.turned.low <= -OBLIQUE && run.turned.high >= OBLIQUE
export function depthSeen(variant: ToolVariant, run: ToolRun) {
  if (patients[variant].first === 'cbct') return run.followed
  const { tool, lesion } = run.marks
  return !!tool && !!lesion && lesion.plane - tool.plane >= MARK_GAP
}
export const callOpen = (variant: ToolVariant, run: ToolRun) =>
  run.call === null && obliquesSeen(run) && depthSeen(variant, run)
/** Tomosynthesis first: the spin is for after the call. */
export const spinOpen = (variant: ToolVariant, run: ToolRun) =>
  run.recorded === null && (patients[variant].first === 'cbct' || run.call !== null)
export const toolComplete = (run: ToolRun) => run.recorded !== null

function recordCheck(variant: ToolVariant, run: ToolRun): Refusal | null {
  const tip = tipOnPlanes(variant, run)
  if (!tip || planesStale(run)) return 'stale'
  if (run.slab) return 'slab'
  if (!throughWindow(tip, run.planes)) return 'planes'
  return windowRelationship(tip).full ? null : 'outside'
}

const clampTo = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** One use of a control. Nothing changes once the needle is recorded in the nodule. */
export function act(variant: ToolVariant, run: ToolRun, action: ToolAction): ToolRun {
  if (run.recorded) return run
  const followed = (next: ToolRun): ToolRun => {
    const tip = tipOnPlanes(variant, next)
    return next.call === null && tip && !next.slab && throughWindow(tip, next.planes)
      ? { ...next, followed: true }
      : next
  }
  switch (action.type) {
    case 'turn': {
      const orbit = clampTo(action.orbit, CONTROLS.orbit.min, CONTROLS.orbit.max)
      return {
        ...run,
        orbit,
        turned: { low: Math.min(run.turned.low, orbit), high: Math.max(run.turned.high, orbit) },
      }
    }
    case 'arc':
      return DTS.sweeps.includes(action.arc) ? { ...run, arc: action.arc } : run
    case 'dts-plane':
      return {
        ...run,
        dtsPlane: clampTo(action.plane, CONTROLS.dtsPlane.min, CONTROLS.dtsPlane.max),
      }
    case 'mark': {
      if (run.call !== null || patients[variant].first !== 'dts') return run
      if (!markNear(action.mark, run.dtsPlane, run.arc))
        return { ...run, markMisses: run.markMisses + 1 }
      return {
        ...run,
        marks: { ...run.marks, [action.mark]: { plane: run.dtsPlane, arc: run.arc } },
      }
    }
    case 'spin':
      return spinOpen(variant, run)
        ? followed({ ...run, spun: run.shift, spins: run.spins + 1 })
        : run
    case 'plane': {
      const { min, max } = CONTROLS[action.key]
      return followed({
        ...run,
        planes: { ...run.planes, [action.key]: clampTo(action.value, min, max) },
      })
    }
    case 'slab':
      return followed({ ...run, slab: action.on })
    case 'call':
      return callOpen(variant, run) ? { ...run, call: action.relation } : run
    case 'shift': {
      if (run.call === null) return run
      const shift: Point3 = [...run.shift]
      shift[action.axis] = clampTo(action.value, -SHIFT_LIMIT, SHIFT_LIMIT)
      return { ...run, shift }
    }
    case 'record': {
      if (run.call === null || !run.spun) return run
      const refusal = recordCheck(variant, run)
      return refusal
        ? { ...run, refusals: [...run.refusals, refusal] }
        : { ...run, recorded: { tip: tipNow(variant, run), shift: run.shift } }
    }
  }
}

export function toolTasks(variant: ToolVariant, run: ToolRun): ChallengeTask[] {
  const dts = patients[variant].first === 'dts'
  return [
    {
      id: 'obliques',
      label: 'Turn the C-arm both ways and watch the tip against the nodule',
      done: obliquesSeen(run),
      detail: `Go at least ${OBLIQUE}° each way from the frontal image.`,
    },
    dts
      ? {
          id: 'depth',
          label: 'Find the depth of the needle and of the nodule on tomosynthesis',
          done: depthSeen(variant, run),
          detail:
            'Choose the arc and scroll the planes. The needle is a thin horizontal line, the nodule a soft round density. Mark the plane where each is sharpest.',
        }
      : {
          id: 'depth',
          label: 'Take a cone-beam spin and lay three thin planes through the window',
          done: depthSeen(variant, run),
          detail:
            'The window is the green segment of the needle. Bring it into the axial, coronal and sagittal slice at the same time, with the thick slab off.',
        },
    {
      id: 'call',
      label: 'Say where the needle lies',
      done: run.call !== null,
      detail: 'It opens after both looks. Your first call is the one recorded.',
    },
    {
      id: 'record',
      label: 'Move the needle only if it needs it, then record the window in the nodule',
      done: run.recorded !== null,
      detail:
        'Record it on thin planes that run through the window and show the needle where it is now.',
    },
  ]
}

const signed = (n: number) => (n > 0 ? `+${n}` : String(n).replace('-', '−'))
const REFUSED: Record<Refusal, string> = {
  stale:
    'The needle has moved since that spin. These planes show where it was. Take a new spin first.',
  slab: 'The thick slab adds depths together. Switch it off and read thin planes.',
  planes:
    'The green window is not in all three planes. Bring each slice to it, then record what they show.',
  outside:
    'On these planes the window does not lie wholly inside the outline of the nodule. Look at where each end of it falls.',
}

/** What the text column says about the last control used. */
export function actionNote(
  variant: ToolVariant,
  before: ToolRun,
  after: ToolRun,
  action: ToolAction,
): string | null {
  if (before === after) return null
  switch (action.type) {
    case 'turn': {
      if (obliquesSeen(before)) return null
      if (obliquesSeen(after))
        return 'Both obliques seen. Did the tip stay over the nodule, or leave it?'
      const { low, high } = after.turned
      if (high >= OBLIQUE && before.turned.high < OBLIQUE)
        return `Seen past ${OBLIQUE}°. Now turn the other way, past −${OBLIQUE}°.`
      if (low <= -OBLIQUE && before.turned.low > -OBLIQUE)
        return `Seen past −${OBLIQUE}°. Now turn the other way, past ${OBLIQUE}°.`
      return null
    }
    case 'mark': {
      const name = action.mark === 'tool' ? 'needle' : 'nodule'
      if (after.markMisses > before.markMisses)
        return after.arc < ARC_FOR_DEPTH
          ? `On this narrow arc the ${name} looks much the same from plane to plane. Widen the arc and scroll again.`
          : `The ${name} is sharper in another plane. Scroll to both sides of this one and compare.`
      return after.marks.tool && after.marks.lesion
        ? after.marks.lesion.plane - after.marks.tool.plane >= MARK_GAP
          ? 'Both planes marked. Compare their depths.'
          : 'Your two planes are close together. Scroll again and mark each where it is sharpest.'
        : `Marked at ${signed(after.dtsPlane)} mm. Now the ${action.mark === 'tool' ? 'nodule' : 'needle'}.`
    }
    case 'spin':
      return 'New spin. The planes show the needle as it is now.'
    case 'plane':
    case 'slab':
      return after.followed && !before.followed
        ? 'All three thin planes run through the window. Read where it begins and ends.'
        : null
    case 'call':
      return patients[variant].first === 'dts'
        ? 'Recorded. Set the needle where you want it, then take the spin.'
        : 'Recorded. If the needle needs moving, set it and take a new spin. If not, record it on these planes.'
    case 'record': {
      const refusal = after.refusals[after.refusals.length - 1]
      return after.recorded || !refusal ? null : REFUSED[refusal]
    }
    default:
      return null
  }
}

export function shiftText([x, y, z]: Point3) {
  const parts = [
    x && `${Math.abs(x)} mm ${x > 0 ? 'further in' : 'back along its line'}`,
    y && `${Math.abs(y)} mm toward the ${y > 0 ? 'front' : 'back'}`,
    z && `${Math.abs(z)} mm toward the ${z > 0 ? 'head' : 'feet'}`,
  ].filter(Boolean)
  return parts.join(', ')
}
const relationText = (relation: Relation) =>
  RELATIONS.find((item) => item.id === relation)!.text + '.'
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`
const REFUSAL_NAMES: Record<Refusal, string> = {
  stale: 'on planes from before the move',
  slab: 'on the thick slab',
  planes: 'without the window in all three planes',
  outside: 'with the window not wholly inside the nodule',
}

export function toolDebrief(variant: ToolVariant, run: ToolRun): DebriefRow[] {
  const patient = patients[variant]
  const { tool, lesion } = run.marks
  const needsMove = patient.move.some(Boolean)
  const shift = run.recorded?.shift ?? run.shift
  const moved = shift.some(Boolean)
  const reasons = [...new Set(run.refusals)].map((reason) => REFUSAL_NAMES[reason])
  return [
    {
      label: 'Turning the C-arm',
      yours: `You turned from ${signed(run.turned.low)}° to ${signed(run.turned.high)}°.`,
      expected: `Past ${OBLIQUE}° each way before calling the needle in or out.`,
      met: obliquesSeen(run),
    },
    patient.first === 'dts'
      ? {
          label: 'The tomosynthesis planes',
          yours:
            tool && lesion
              ? `You marked the needle at ${signed(tool.plane)} mm on a ${tool.arc}° arc and the nodule at ${signed(lesion.plane)} mm on a ${lesion.arc}° arc.` +
                (run.markMisses
                  ? ` ${plural(run.markMisses, 'mark')} before that did not fit the images.`
                  : '')
              : 'The two planes were not both marked.',
          expected:
            'The widest arc, 60°, with the needle sharpest near −18 mm and the nodule near 0 mm.',
          met: depthSeen(variant, run) && run.markMisses === 0,
        }
      : {
          label: 'The thin planes',
          yours: run.followed
            ? 'You laid all three thin planes through the window before calling it.'
            : 'The three thin planes were not laid through the window.',
          expected: 'Axial, coronal and sagittal slices through the green window, slab off.',
          met: run.followed,
        },
    {
      label: 'Your call',
      yours: run.call ? relationText(run.call) : 'Not called.',
      expected: patient.reading,
      met: run.call === patient.relation,
    },
    {
      label: 'The adjustment',
      yours: moved
        ? `You moved the needle ${shiftText(shift)}.` +
          (needsMove ? '' : ' Its window was already inside the nodule.')
        : 'You left the needle where it was.',
      expected: patient.adjustment,
      met: run.recorded !== null && moved === needsMove,
    },
    {
      label: 'Recording it',
      yours:
        (run.recorded ? 'Recorded with the window inside the nodule.' : 'Not recorded.') +
        (reasons.length ? ` Before that you tried to record it ${reasons.join(', and ')}.` : ''),
      expected:
        'Record it once, on thin planes through the window, from a spin taken after the last move.',
      met: run.recorded !== null && reasons.length === 0,
    },
    {
      label: 'Cone-beam spins',
      yours: `${plural(run.spins, 'spin')}.`,
      expected: `${plural(patient.spins, 'spin')}: ${
        patient.first === 'dts'
          ? 'one, after the move.'
          : needsMove
            ? 'one to find the window, one after the move.'
            : 'the first one already shows the needle where it is.'
      }`,
      met: run.recorded !== null && run.spins <= patient.spins,
    },
  ]
}
