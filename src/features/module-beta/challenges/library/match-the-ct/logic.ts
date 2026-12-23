import { buildGameTargets, type GameTarget } from '@/lib/airway-anatomy/airway-game'
import { buildBranchDebrief, type BranchDebrief } from '@/lib/airway-anatomy/branch-debrief'
import { edgeAbbreviation } from '@/lib/airway-anatomy/scope-location'
import { createGraphIndex, type AirwayGraphIndex } from '@/lib/airway-anatomy/scope-state'
import type {
  AirwayAnatomyCaseManifest,
  AirwayGraph,
  CenterlineLabels,
  Vec3,
} from '@/lib/airway-anatomy/types'
import { minus, plus, scalar, times } from '@/lib/bronchoscopy-core/frame'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

/**
 * Match the CT: one airway tree, its CT and the scope inside it. The learner marks on the CT where
 * the tip is, drives to the airway under the crosshair, and names it.
 *
 * Everything is judged from the module's own scope position and centerlines in patient millimeters
 * (LPS: x toward the patient's left, y toward the back, z toward the head).
 */

export type MatchVariant = (typeof meta.variants)[number]

/** A mark lies on the tip when it is this close to it. */
export const MARK_MM = 10
/** The tip is level with the crosshair when it is this close, inside the marked bronchus. */
export const ARRIVE_MM = 6

/* ------------------------------------------------------------------ *
 * The three positions
 * ------------------------------------------------------------------ */

type Position = {
  readonly brief: readonly string[]
  /** Where the scope starts: a centerline edge of the case and the distance along it. */
  readonly start: { readonly edgeId: number; readonly distanceMm: number }
  readonly startWords: string
  /** The marked bronchus: its label in the case, its first edge, and the middle of that edge. */
  readonly target: string
  readonly targetEdge: number
  readonly crosshair: Vec3
  /** The bronchus above the last fork, where the learner stops and marks the tip again. */
  readonly parentEdges: readonly number[]
  readonly parentWords: string
  /** The edges a scope may enter without leaving the way: down to the target, and up from the start. */
  readonly route: readonly number[]
  readonly names: readonly SegmentName[]
  /** What separates the marked bronchus from its neighbor at the last fork, in this airway. */
  readonly lastFork: string
  /** The same for a segment that leaves the route higher up, where one does. */
  readonly higherFork?: string
  readonly steps: readonly string[]
  readonly teaching: readonly { readonly heading: string; readonly body: string }[]
}

export type SegmentName = { readonly code: string; readonly name: string }

const segment = {
  RB4: 'middle lobe, lateral',
  RB5: 'middle lobe, medial',
  RB6: 'right lower lobe, superior',
  RB7: 'right lower lobe, medial basal',
  RB8: 'right lower lobe, anterior basal',
  RB10: 'right lower lobe, posterior basal',
  RB3: 'right upper lobe, anterior',
  LB3: 'left upper lobe, anterior',
  LB4: 'lingula, superior',
  LB5: 'lingula, inferior',
  LB6: 'left lower lobe, superior',
  'LB7+8': 'left lower lobe, anteromedial basal',
  LB9: 'left lower lobe, lateral basal',
  LB10: 'left lower lobe, posterior basal',
} as const

const named = (...codes: (keyof typeof segment)[]): SegmentName[] =>
  codes.map((code) => ({ code, name: segment[code] }))

const sides =
  'The scope view and the CT are turned left for right. In the airway the patient’s right is on the right of the view. On an axial or coronal slice it is on the left of the picture.'

export const patients: Record<MatchVariant, Position> = {
  'case-1': {
    brief: [
      'The crosshair on the CT sits in one segmental bronchus, and that is where the sample is wanted.',
      'The scope is already in the airway. No names are shown on either picture.',
    ],
    start: { edgeId: 0, distanceMm: 118 },
    startWords: 'in the trachea, just above the carina',
    target: 'RB5',
    targetEdge: 19,
    crosshair: [-55.5, -185.1, -215.2],
    parentEdges: [9],
    parentWords: 'the middle lobe bronchus',
    route: [0, 1, 4, 9],
    names: named('RB3', 'RB4', 'RB5', 'RB6', 'RB7', 'RB8'),
    lastFork:
      'The two middle lobe segments leave side by side on the same slice. RB5 runs forward and stays medial. RB4 runs out toward the chest wall.',
    steps: [
      'The scope is in the trachea with the carina ahead. On the axial CT, step toward the head until the trachea is one round lumen, just above where it divides (about slice 139). Mark it.',
      'Take the opening on the right of the view at the carina. The next opening on the right is the upper lobe: leave it and go straight on down the bronchus intermedius.',
      'At its end the airway divides front to back. The crosshair lies in front, so press Recenter, steer up and enter the upper opening, the middle lobe.',
      'Stop above the next fork and mark the tip on the CT at about slice 102.',
      'The marked branch is the medial one. Medial is on the left of this view, so steer left and enter. Confirm the tip about 6 mm in. The segment is RB5.',
    ],
    teaching: [
      {
        heading: 'Medial and lateral change sides',
        body: `${sides} The medial middle lobe segment is on the left of the scope view and to the right of its neighbor on the axial slice.`,
      },
      {
        heading: 'Front or back at the end of the bronchus intermedius',
        body: 'The middle lobe opens on the front wall and the lower lobe continues behind it. A crosshair in front of the bronchus intermedius sends you to the upper opening.',
      },
      {
        heading: 'Read both branches on one slice',
        body: 'RB4 and RB5 leave the middle lobe at the same level here, so one axial slice shows both. Compare the way they run before you choose.',
      },
    ],
  },
  'case-2': {
    brief: [
      'The crosshair on the CT sits in one segmental bronchus, and that is where the sample is wanted.',
      'The scope is past the carina, looking at a fork. No names are shown on either picture.',
    ],
    start: { edgeId: 2, distanceMm: 41 },
    startWords: 'near the end of the left main bronchus',
    target: 'LB5',
    targetEdge: 43,
    crosshair: [57.0, -180.6, -206.4],
    parentEdges: [20],
    parentWords: 'the lingular bronchus',
    route: [0, 2, 496, 20],
    names: named('LB3', 'LB4', 'LB5', 'LB6', 'LB7+8', 'LB9'),
    lastFork:
      'The two lingular segments are stacked, one above the other. LB5 runs down toward the feet. LB4 stays level. A coronal slice shows it better than an axial one.',
    steps: [
      'The fork ahead is front over back. The end of the bronchus intermedius looks much the same, so withdraw to the carina if you are unsure which side you are on. The scope is in the left main bronchus.',
      'On the axial CT find the left main bronchus just before it divides (about slice 116) and mark it.',
      'The crosshair lies in front, so steer up at the fork and enter the upper opening, the left upper lobe.',
      'At the next fork one branch climbs and one runs down. Press Recenter, steer down and enter the lower opening, the lingula. Stop above its fork and mark the tip at about slice 112.',
      'On the coronal CT the marked branch is the lower of the two. Steer down and enter. Confirm the tip about 5 mm in. The segment is LB5.',
    ],
    teaching: [
      {
        heading: 'Which side first',
        body: 'The end of the left main bronchus and the end of the bronchus intermedius both divide front to back. If the view alone does not settle the side, withdraw to the carina and look again.',
      },
      {
        heading: 'Up and down need a coronal slice',
        body: 'The lingula stacks superior over inferior. On axial slices the two segments show up on different levels. The coronal slice puts them in one picture, one above the other.',
      },
      {
        heading: 'Left and right',
        body: sides,
      },
    ],
  },
  'case-3': {
    brief: [
      'The crosshair on the CT sits in one segmental bronchus, and that is where the sample is wanted.',
      'Someone else drove the scope in and stopped. You were not told where. No names are shown on either picture.',
    ],
    start: { edgeId: 4, distanceMm: 15 },
    startWords: 'in the bronchus intermedius, on the other side from the crosshair',
    target: 'LB10',
    targetEdge: 25,
    crosshair: [48.4, -149.4, -229.6],
    parentEdges: [11],
    parentWords: 'the left basal trunk',
    route: [0, 1, 4, 2, 5, 11],
    names: named('RB6', 'RB10', 'LB6', 'LB7+8', 'LB9', 'LB10'),
    lastFork:
      'LB10 leaves toward the back and runs down. The stem of the other basal segments carries on in front of it.',
    higherFork:
      'LB6 leaves the back wall near the top of the lower lobe. The crosshair is lower down, so the route carries on along the basal trunk.',
    steps: [
      'The fork ahead is front over back, which fits either side. Withdraw to the carina: the scope comes back out of the opening on the right of the view. It was in the bronchus intermedius.',
      'Mark the tip on the CT wherever you are sure of it. The trachea just above the carina, about slice 139, is the easiest place.',
      'Take the opening on the left of the view and follow the long left main bronchus to its fork. The crosshair lies behind, so press Recenter, steer down and enter the lower opening, the left lower lobe.',
      'The first branch off the back wall leaves near slice 107, well above the crosshair. Leave it on the lower left and take the opening on the upper right, the basal trunk.',
      'Stop above the next fork and mark the tip at about slice 96. The marked branch leaves here, toward the back. Press Recenter, steer down and enter. Confirm the tip about 5 mm in. The segment is LB10.',
    ],
    teaching: [
      {
        heading: 'Find the scope before you move it on',
        body: 'The scope started in the bronchus intermedius, across the carina from the crosshair. Its fork looks like the one at the end of the left main bronchus. The carina is the place that tells you the side.',
      },
      {
        heading: 'Two branches leave the back wall',
        body: 'LB6 and LB10 both run toward the back. LB6 leaves first, near the top of the lower lobe. LB10 leaves lower down, from the basal trunk. The slice where the branch joins its parent tells them apart.',
      },
      {
        heading: 'Left and right',
        body: sides,
      },
    ],
  },
}

/* ------------------------------------------------------------------ *
 * The airway map the module loads
 * ------------------------------------------------------------------ */

export type AirwayMap = {
  readonly index: AirwayGraphIndex
  readonly graph: AirwayGraph
  readonly labels: CenterlineLabels
  readonly targets: readonly GameTarget[]
  readonly ostia: AirwayAnatomyCaseManifest['ostialLandmarks']
}

export function airwayMap(
  graph: AirwayGraph,
  labels: CenterlineLabels,
  ostia: AirwayAnatomyCaseManifest['ostialLandmarks'],
): AirwayMap {
  return {
    index: createGraphIndex(graph),
    graph,
    labels,
    targets: buildGameTargets(graph, labels),
    ostia,
  }
}

const mmBetween = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** How far a point lies from the straight piece of centerline between two points. */
function mmToPiece(at: Vec3, from: Vec3, to: Vec3): number {
  const along = minus(to, from)
  const t = scalar(minus(at, from), along) / Math.max(scalar(along, along), 1e-9)
  return mmBetween(at, plus(from, times(along, Math.max(0, Math.min(1, t)))))
}

/** The edge whose centerline runs closest to a point. */
function nearestEdge(map: AirwayMap, at: Vec3): number {
  let best = map.graph.edges[0].id
  let gap = Infinity
  for (const edge of map.graph.edges)
    for (let i = 1; i < edge.pointsLps.length; i += 1) {
      const mm = mmToPiece(at, edge.pointsLps[i - 1], edge.pointsLps[i])
      if (mm < gap) {
        gap = mm
        best = edge.id
      }
    }
  return best
}

function parentEdge(map: AirwayMap, edgeId: number): number | null {
  const edge = map.index.edgesById.get(edgeId)
  return edge ? (map.index.nodesById.get(edge.startNodeId)?.parentEdgeId ?? null) : null
}

/** In the marked bronchus or anywhere beyond it, named or not. */
function isTarget(variant: MatchVariant, map: AirwayMap, edgeId: number): boolean {
  for (let edge: number | null = edgeId; edge !== null; edge = parentEdge(map, edge))
    if (edge === patients[variant].targetEdge) return true
  return false
}

/** What separates the branch entered from the one the route takes, in the module's words. */
function branchCue(variant: MatchVariant, map: AirwayMap, edgeId: number): BranchDebrief | null {
  return buildBranchDebrief({
    index: map.index,
    labels: map.labels,
    ostialLandmarks: map.ostia,
    target: map.targets.find((entry) => entry.abbr === patients[variant].target)!,
    pickedEdgeId: edgeId,
  })
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

export type Tip = { readonly edgeId: number; readonly lps: Vec3 }

export type TipMark = {
  readonly at: Vec3
  readonly tip: Tip
  readonly offMm: number
  readonly fits: boolean
  /** The mark is in the bronchus the tip is in, though not level with it. */
  readonly sameAirway: boolean
}

export type ArrivalCheck = {
  readonly tip: Tip
  readonly offMm: number
  readonly inTarget: boolean
  readonly fits: boolean
}

export type MatchRun = {
  /** Every edge the tip has been in, in order. */
  readonly visited: readonly number[]
  readonly marks: readonly TipMark[]
  readonly checks: readonly ArrivalCheck[]
  readonly named: string | null
  readonly revealed: boolean
  /** The last thing the learner committed, for the line beside the tasks. */
  readonly last: 'mark' | 'check' | null
}

export const startRun = (variant: MatchVariant): MatchRun => ({
  visited: [patients[variant].start.edgeId],
  marks: [],
  checks: [],
  named: null,
  revealed: false,
  last: null,
})

export type MatchAction =
  | { readonly type: 'mark'; readonly at: Vec3; readonly tip: Tip }
  | { readonly type: 'confirm'; readonly tip: Tip }
  | { readonly type: 'name'; readonly code: string }
  | { readonly type: 'reveal' }

export const finished = (run: MatchRun) => run.named !== null || run.revealed

const firstFit = (run: MatchRun) => run.marks.findIndex((mark) => mark.fits)

/** The second mark: made after the first one fitted, with the tip above the last fork. */
function secondFit(variant: MatchVariant, run: MatchRun): number {
  const first = firstFit(run)
  if (first < 0) return -1
  return run.marks.findIndex(
    (mark, i) => i > first && mark.fits && patients[variant].parentEdges.includes(mark.tip.edgeId),
  )
}

export const canConfirm = (variant: MatchVariant, run: MatchRun) =>
  !finished(run) && secondFit(variant, run) >= 0 && !run.checks.some((check) => check.fits)

export const canName = (run: MatchRun) => !finished(run) && run.checks.some((check) => check.fits)

/** The scope entered another bronchus. The module reports each one once. */
export function movedTo(run: MatchRun, edgeId: number): MatchRun {
  return finished(run) || run.visited[run.visited.length - 1] === edgeId
    ? run
    : { ...run, visited: [...run.visited, edgeId] }
}

export function matchReducer(
  variant: MatchVariant,
  map: AirwayMap,
  run: MatchRun,
  action: MatchAction,
): MatchRun {
  if (finished(run)) return run
  switch (action.type) {
    case 'mark': {
      if (secondFit(variant, run) >= 0) return run
      const offMm = mmBetween(action.at, action.tip.lps)
      const label = (edgeId: number) => edgeAbbreviation(map.labels, edgeId)
      return {
        ...run,
        last: 'mark',
        marks: [
          ...run.marks,
          {
            at: action.at,
            tip: action.tip,
            offMm,
            fits: offMm <= MARK_MM,
            sameAirway: label(nearestEdge(map, action.at)) === label(action.tip.edgeId),
          },
        ],
      }
    }
    case 'confirm': {
      if (!canConfirm(variant, run)) return run
      const offMm = mmBetween(patients[variant].crosshair, action.tip.lps)
      const inTarget = isTarget(variant, map, action.tip.edgeId)
      return {
        ...run,
        last: 'check',
        checks: [
          ...run.checks,
          { tip: action.tip, offMm, inTarget, fits: inTarget && offMm <= ARRIVE_MM },
        ],
      }
    }
    case 'name':
      return canName(run) && patients[variant].names.some((entry) => entry.code === action.code)
        ? { ...run, named: action.code }
        : run
    case 'reveal':
      return { ...run, revealed: true }
  }
}

/* ------------------------------------------------------------------ *
 * Tasks, and the line beside them
 * ------------------------------------------------------------------ */

export function matchTasks(variant: MatchVariant, run: MatchRun): ChallengeTask[] {
  return [
    {
      id: 'mark-start',
      label: 'Mark on the CT where the scope tip is now',
      done: firstFit(run) >= 0,
      detail:
        'Move the scope if you need a landmark. Then find the same airway on the CT, click it, and press “The tip is here”.',
    },
    {
      id: 'mark-parent',
      label: 'Drive toward the crosshair. Stop above the last fork and mark the tip again',
      done: secondFit(variant, run) >= 0,
      detail:
        'Follow the marked airway back on the CT to see where it leaves its parent. Stop in that parent bronchus.',
    },
    {
      id: 'arrive',
      label: 'Bring the tip to the crosshair and confirm it',
      done: run.checks.some((check) => check.fits),
      detail: 'Enter the marked bronchus, level with the crosshair.',
    },
    {
      id: 'name',
      label: 'Name the segment',
      done: run.named === patients[variant].target,
      detail: 'One answer. Use the lobe, and the side the branch left from.',
    },
  ]
}

/** What the last action found. It says where to look and never names the airway. */
export function matchNote(variant: MatchVariant, run: MatchRun): string | null {
  if (finished(run) || !run.last) return null
  if (run.last === 'mark') {
    const mark = run.marks[run.marks.length - 1]
    if (!mark.fits)
      return mark.sameAirway
        ? 'That is the bronchus the tip is in, at a different level. Use the fork ahead of the scope: how far is the tip from it?'
        : 'The tip is not there. Look at how the fork ahead divides, side to side or front to back, and find an airway on the CT that divides the same way. If the side is in doubt, withdraw to the carina.'
    if (secondFit(variant, run) >= 0)
      return 'That is the tip, and the marked airway leaves from this bronchus. Check on the CT which way it leaves before you steer.'
    return patients[variant].parentEdges.includes(mark.tip.edgeId)
      ? 'That is the tip. Look again at how the marked airway leaves this bronchus, then mark the tip once more above the fork.'
      : firstFit(run) === run.marks.length - 1
        ? 'That is the tip. Now follow the marked airway back on the CT and plan the turns.'
        : 'That is the tip. The crosshair airway does not leave from this bronchus. Follow it back on the CT to its parent.'
  }
  const check = run.checks[run.checks.length - 1]
  if (check.fits)
    return 'The tip is at the crosshair. Name the segment: which lobe, and which side did the branch leave from?'
  return check.inTarget
    ? 'This is the marked bronchus, but the tip is not level with the crosshair. Advance or withdraw a little.'
    : 'The tip is not in the marked bronchus. Go back to the fork above. On the CT, which way does the marked branch leave: toward the front or back, the head or feet, the midline or the chest wall?'
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

/** The branches entered off the route. Going deeper inside one of them is the same turn. */
export function sideTurns(variant: MatchVariant, map: AirwayMap, run: MatchRun): number[] {
  const onRoute = (edgeId: number) =>
    patients[variant].route.includes(edgeId) || isTarget(variant, map, edgeId)
  return run.visited.filter(
    (edgeId, i) => !onRoute(edgeId) && (i === 0 || onRoute(run.visited[i - 1])),
  )
}

const markCount = (n: number) => (n === 1 ? 'one mark' : `${n} marks`)
const mm = (value: number) => `${Math.round(value)} mm`

export function matchDebrief(variant: MatchVariant, map: AirwayMap, run: MatchRun): DebriefRow[] {
  const { target, startWords, parentWords, names } = patients[variant]
  const first = firstFit(run)
  const second = secondFit(variant, run)
  const between = run.marks.slice(first + 1, second < 0 ? undefined : second)
  const missed = between.filter((mark) => !mark.fits).length
  const turns = sideTurns(variant, map, run)
  const turnNames = [
    ...new Set(turns.map((edge) => branchCue(variant, map, edge)?.picked ?? 'a side branch')),
  ]
  const arrival = run.checks.findIndex((check) => check.fits)
  const label = (code: string) => {
    const entry = names.find((name) => name.code === code)
    return entry ? `${entry.code} (${entry.name})` : code
  }
  return [
    {
      label: 'Finding the tip on the CT',
      met: first === 0,
      yours:
        first < 0
          ? 'No mark lay on the tip.'
          : first === 0
            ? `Your first mark was ${mm(run.marks[0].offMm)} from the tip.`
            : `${markCount(first)} lay away from the tip before one was on it.`,
      expected: `The scope started ${startWords}. Find that airway on the CT before driving on.`,
    },
    {
      label: 'Marking again above the last fork',
      met: second >= 0 && missed === 0,
      yours:
        second < 0
          ? 'Not marked.'
          : missed === 0
            ? `${mm(run.marks[second].offMm)} from the tip, in ${parentWords}.`
            : `In ${parentWords}, after ${markCount(missed)} away from the tip.`,
      expected: `Stop in ${parentWords} and mark the tip there, first time.`,
    },
    {
      label: 'The turns',
      met: turns.length === 0,
      yours: turns.length
        ? `You entered ${turnNames.join(', then ')} on the way.`
        : 'Every opening you took led toward the crosshair.',
      expected: 'Read each fork on the CT first, then enter only the opening that leads on.',
    },
    {
      label: 'Arriving at the crosshair',
      met: arrival === 0,
      yours:
        arrival < 0
          ? 'Not confirmed.'
          : arrival === 0
            ? `Confirmed ${mm(run.checks[0].offMm)} from the crosshair, first time.`
            : `Confirmed after ${arrival === 1 ? 'one try' : `${arrival} tries`} away from it.`,
      expected: `Confirm once the tip is in the marked bronchus, within ${ARRIVE_MM} mm of the crosshair.`,
    },
    {
      label: 'The segment',
      met: run.named === target,
      yours: run.named ? label(run.named) : 'Not named.',
      expected: label(target),
    },
  ]
}

/** One paragraph on the first side branch entered, when there was one; then the teaching. */
export function matchTeaching(
  variant: MatchVariant,
  map: AirwayMap,
  run: MatchRun,
): { heading: string; body: string }[] {
  const { target, teaching, lastFork, higherFork, parentEdges } = patients[variant]
  const turned = sideTurns(variant, map, run)[0]
  const cue = turned === undefined ? null : branchCue(variant, map, turned)
  const from = turned === undefined ? null : parentEdge(map, turned)
  const atLastFork = from !== null && parentEdges.includes(from)
  const opening = !cue
    ? [{ heading: 'The last fork', body: lastFork }]
    : [
        {
          heading: `You entered ${cue.picked}`,
          body: atLastFork
            ? lastFork
            : cue.intended === target && higherFork
              ? higherFork
              : `The route takes ${cue.intended} there. ${[cue.scope && `Scope: ${cue.scope}.`, cue.ct && `${cue.ct}.`].filter(Boolean).join(' ')}`,
        },
      ]
  return [...opening, ...teaching]
}

export const expertSteps = (variant: MatchVariant) => patients[variant].steps
