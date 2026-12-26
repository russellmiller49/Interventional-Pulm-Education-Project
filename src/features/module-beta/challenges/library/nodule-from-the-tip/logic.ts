import {
  AIRWAY_DRILL,
  DRILL_ANSWER_LABELS,
  drillDebrief,
} from '@/features/peripheral-imaging/content/airwayDrill'
import { AIRWAY_BRANCHES } from '@/features/peripheral-imaging/content/airwayNames'
import { imagingLesson } from '@/features/peripheral-imaging/content/pathway'
import {
  DRILL_NODULE_BRONCHUS,
  DRILL_ORBIT_LIMIT,
  airwayDrillCase,
  type AirwayDrillCase,
  type DrillAnswer,
  type DrillDepth,
  type DrillSide,
} from '@/features/peripheral-imaging/lib/airwayDrill'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import meta from './meta'

/*
 * "Where is the nodule?" on the Peripheral Bronchoscopy Imaging course's own drill: the catheter
 * parked in a bronchus near the course nodule that does not reach it, the C-arm free to turn
 * `DRILL_ORBIT_LIMIT` degrees either way, and the image alone on screen. Every answer, distance and
 * sentence about a position comes from `lib/airwayDrill.ts` and `content/airwayDrill.ts`, which
 * compute them from the airway tree of the course CT.
 */

export type NoduleVariant = (typeof meta.variants)[number]

/**
 * Three positions a set, each set holding three of the four answers, so every set has a position
 * in front of the tip and one behind it, one medial and one lateral. The last position of each set
 * needs a different withdrawal: inside LB7+8, back to the lower lobe bronchus, back to the left
 * main bronchus. `logic.test.ts` holds all of this.
 */
const POSITION_IDS: Readonly<Record<NoduleVariant, readonly [string, string, string]>> = {
  'set-a': ['position-1', 'position-2', 'position-3'],
  'set-b': ['position-7', 'position-4', 'position-5'],
  'set-c': ['position-8', 'position-3', 'position-6'],
}

export function positionsFor(variant: NoduleVariant): readonly AirwayDrillCase[] {
  return POSITION_IDS[variant].map((id) => {
    const entry = airwayDrillCase(id)
    if (!entry) throw new Error(`The nodule challenge needs drill ${id}.`)
    return entry
  })
}

export const POSITION_COUNT = 3

/* ------------------------------------------------------------------ *
 * What the learner did
 * ------------------------------------------------------------------ */

export type PositionRun = {
  /** The C-arm reached LAO at the room's limit while this position was on screen. */
  readonly lao: boolean
  /** The C-arm reached RAO at the room's limit while this position was on screen. */
  readonly rao: boolean
  /** The first placement, kept for the debrief. */
  readonly first: DrillAnswer | null
  readonly tries: number
  /** Placed where the image shows it, at the first try or a later one. */
  readonly placed: boolean
}

export type Withdrawal = 'LMB' | 'LLL-bronchus' | 'LB7+8'
export const WITHDRAWALS: readonly Withdrawal[] = ['LMB', 'LLL-bronchus', 'LB7+8']

export type NoduleRun = {
  /** The position on screen, 0-based. */
  readonly index: number
  /** The C-arm obliquity the image is drawn at: negative is LAO, positive RAO. */
  readonly orbit: number
  readonly positions: readonly PositionRun[]
  /** The final call, made once. */
  readonly withdrawal: Withdrawal | null
}

const freshPosition: PositionRun = { lao: false, rao: false, first: null, tries: 0, placed: false }

export function noduleStart(variant: NoduleVariant): NoduleRun {
  return {
    index: 0,
    orbit: 0,
    positions: positionsFor(variant).map(() => freshPosition),
    withdrawal: null,
  }
}

function withPosition(run: NoduleRun, patch: Partial<PositionRun>): NoduleRun {
  return {
    ...run,
    positions: run.positions.map((position, i) =>
      i === run.index ? { ...position, ...patch } : position,
    ),
  }
}

export const currentPosition = (run: NoduleRun) => run.positions[run.index]

export const obliquesSeen = (position: PositionRun) => position.lao && position.rao

/** The C-arm turned to `orbit`, held to what the room allows. */
export function turnCarm(run: NoduleRun, orbit: number): NoduleRun {
  const angle = Math.max(-DRILL_ORBIT_LIMIT, Math.min(DRILL_ORBIT_LIMIT, Math.round(orbit)))
  const position = currentPosition(run)
  const next = { ...run, orbit: angle }
  if (position.placed) return next
  return withPosition(next, {
    lao: position.lao || angle <= -DRILL_ORBIT_LIMIT,
    rao: position.rao || angle >= DRILL_ORBIT_LIMIT,
  })
}

/** Whether the learner can place the nodule now: both obliques seen, not yet placed. */
export const canPlace = (run: NoduleRun) =>
  run.withdrawal === null && obliquesSeen(currentPosition(run)) && !currentPosition(run).placed

export type PlaceOutcome = 'placed' | 'depth' | 'side' | 'both' | 'not-yet'

export function answerOf(depth: DrillDepth, side: DrillSide): DrillAnswer {
  return `${depth}-${side}`
}

export function placeNodule(
  variant: NoduleVariant,
  run: NoduleRun,
  answer: DrillAnswer,
): { run: NoduleRun; outcome: PlaceOutcome } {
  if (!canPlace(run)) return { run, outcome: 'not-yet' }
  const expected = positionsFor(variant)[run.index].answer
  const [depth, side] = expected.split('-')
  const [chosenDepth, chosenSide] = answer.split('-')
  const position = currentPosition(run)
  const outcome: PlaceOutcome =
    answer === expected
      ? 'placed'
      : chosenSide === side
        ? 'depth'
        : chosenDepth === depth
          ? 'side'
          : 'both'
  return {
    run: withPosition(run, {
      first: position.first ?? answer,
      tries: position.tries + 1,
      placed: outcome === 'placed',
    }),
    outcome,
  }
}

/** On to the next position, at a frontal C-arm. */
export function nextPosition(run: NoduleRun): NoduleRun {
  if (!currentPosition(run).placed || run.index >= POSITION_COUNT - 1) return run
  return { ...run, index: run.index + 1, orbit: 0 }
}

/** The last position is placed: its bronchi are drawn and the final call is open. */
export const finalCallOpen = (run: NoduleRun) =>
  run.index === POSITION_COUNT - 1 && currentPosition(run).placed && run.withdrawal === null

export function withdrawTo(run: NoduleRun, choice: Withdrawal): NoduleRun {
  return finalCallOpen(run) ? { ...run, withdrawal: choice } : run
}

export const noduleComplete = (run: NoduleRun) => run.withdrawal !== null

/**
 * The bronchus the catheter must come back to before it can take the way to the nodule: the last
 * named bronchus its path shares with that way (`sharedBronchus`, computed by the module).
 */
export function withdrawalAnswer(entry: AirwayDrillCase): Withdrawal {
  const shared = entry.sharedBronchus
  if (!(WITHDRAWALS as readonly string[]).includes(shared))
    throw new Error(`No withdrawal choice names ${shared}.`)
  return shared as Withdrawal
}

/* ------------------------------------------------------------------ *
 * Words
 * ------------------------------------------------------------------ */

const limit = `${DRILL_ORBIT_LIMIT}°`
export const LAO = `LAO ${limit}`
export const RAO = `RAO ${limit}`

/** The drill's own situation, then what this challenge asks of it. */
export const BRIEF: readonly string[] = [
  AIRWAY_DRILL.situation,
  'Three catheter positions follow, one at a time, on fluoroscopy alone. At each, say where the nodule lies from the tip: in front of it or behind it, medial or lateral to it.',
]

export const DEPTH_LABELS: Readonly<Record<DrillDepth, string>> = {
  anterior: 'Anterior: in front of the tip',
  posterior: 'Posterior: behind the tip',
}
export const SIDE_LABELS: Readonly<Record<DrillSide, string>> = {
  medial: 'Medial: toward the midline',
  lateral: 'Lateral: toward the chest wall',
}

export const WITHDRAWAL_LABELS: Readonly<Record<Withdrawal, string>> = {
  LMB: `The ${AIRWAY_BRANCHES.LMB.name.toLowerCase()}`,
  'LLL-bronchus': `The ${AIRWAY_BRANCHES['LLL-bronchus'].name.toLowerCase()}`,
  'LB7+8': `The last division inside ${DRILL_NODULE_BRONCHUS}`,
}

export const FINAL_CALL_QUESTION = `The way to the nodule is through ${DRILL_NODULE_BRONCHUS}. Where do you withdraw the catheter to before you redirect it?`

export const PLACE_QUESTION = AIRWAY_DRILL.question

/** What the image says about the learner's placement. A miss names the half, never the answer. */
export function placementNote(entry: AirwayDrillCase, outcome: PlaceOutcome): string {
  switch (outcome) {
    case 'placed': {
      const position = drillDebrief(entry).position
      return `Yes: ${position.charAt(0).toLowerCase()}${position.slice(1)}`
    }
    case 'depth':
      return 'The side is as you read it; the depth is not. Turn the C-arm again and watch which way the nodule moves against the tip at each oblique.'
    case 'side':
      return 'The depth is as you read it; the side is not. Look at the frontal image: is the nodule drawn further from the midline than the tip, or nearer it?'
    case 'both':
      return `Neither the depth nor the side. ${AIRWAY_DRILL.method}`
    case 'not-yet':
      return `Turn the C-arm to ${LAO} and to ${RAO} first.`
  }
}

/** What the C-arm has shown so far, said when an oblique is first reached. */
export function obliqueNote(before: PositionRun, after: PositionRun): string | null {
  if (after.placed) return null
  const reached = !before.lao && after.lao ? LAO : !before.rao && after.rao ? RAO : null
  if (!reached) return null
  return obliquesSeen(after)
    ? `${reached} seen. Both obliques seen: place the nodule when you are ready. You can keep turning the C-arm.`
    : `${reached} seen. Now turn to ${after.lao ? RAO : LAO}.`
}

export const BRONCHI_DRAWN_NOTE =
  'The bronchi that cross the nodule are now drawn on the image, with the catheter in its bronchus.'

/** The rest of what the screen says, in one place so the copy checks read it. */
export const UI = {
  place: 'Place the nodule',
  next: 'Next catheter position',
  withdraw: 'Withdraw it there',
  depth: 'Depth',
  side: 'Side',
  lookAgain: 'Look again',
  lookAgainNote:
    'The bronchi and the 3D view are open now. Turn the C-arm and watch each bronchus against the nodule.',
  parallaxHeading: 'Why turning the C-arm shows depth.',
  positionOf: (n: number) => `Catheter position ${n} of ${POSITION_COUNT}`,
  positionButton: (n: number) => `Position ${n}`,
  focusHeading: (n: number) => `Catheter position ${n}, on the image.`,
} as const

/* ------------------------------------------------------------------ *
 * Tasks
 * ------------------------------------------------------------------ */

function positionDetail(position: PositionRun): string {
  if (obliquesSeen(position))
    return 'Both obliques seen. Choose the depth and the side below, then place the nodule.'
  const seen = position.lao
    ? `${LAO} seen; ${RAO} to go.`
    : position.rao
      ? `${RAO} seen; ${LAO} to go.`
      : ''
  return `Turn the C-arm obliquity to ${LAO} (-${limit}) and to ${RAO} (+${limit}), and watch the nodule against the tip. ${seen}`.trim()
}

export function noduleTasks(run: NoduleRun): ChallengeTask[] {
  return [
    ...run.positions.map((position, i) => ({
      id: `position-${i + 1}`,
      label: `Catheter position ${i + 1}: turn to both obliques and place the nodule`,
      done: position.placed,
      detail: positionDetail(position),
    })),
    {
      id: 'withdraw',
      label: 'Choose where to withdraw the catheter to',
      done: run.withdrawal !== null,
      detail: 'The bronchi are drawn on the image now. Follow the white line back from the tip.',
    },
  ]
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

function halvesThatDiffered(expected: DrillAnswer, chosen: DrillAnswer) {
  const [depth, side] = expected.split('-')
  const [chosenDepth, chosenSide] = chosen.split('-')
  return { depth: chosenDepth !== depth, side: chosenSide !== side }
}

function positionRow(entry: AirwayDrillCase, position: PositionRun, index: number): DebriefRow {
  const teaching = drillDebrief(entry)
  const first = position.first
  const differed = first ? halvesThatDiffered(entry.answer, first) : { depth: true, side: true }
  const which =
    differed.depth && differed.side
      ? 'the depth and the side'
      : differed.depth
        ? 'the depth'
        : 'the side'
  const yours =
    first === null
      ? 'Not placed.'
      : first === entry.answer
        ? `${DRILL_ANSWER_LABELS[first]}, at your first placement.`
        : `${DRILL_ANSWER_LABELS[first]} at first: ${which} differed.${position.placed ? ` Then ${lower(DRILL_ANSWER_LABELS[entry.answer])}.` : ''}`
  const why = [differed.side ? teaching.side : null, differed.depth ? teaching.depth : null]
    .filter(Boolean)
    .join(' ')
  return {
    label: `Catheter position ${index + 1}`,
    yours,
    expected: `${teaching.position} ${why}`.trim(),
    met: first === entry.answer,
  }
}

export function noduleDebrief(variant: NoduleVariant, run: NoduleRun): DebriefRow[] {
  const entries = positionsFor(variant)
  const last = entries[entries.length - 1]
  return [
    ...entries.map((entry, i) => positionRow(entry, run.positions[i], i)),
    {
      label: 'Where to withdraw',
      yours: run.withdrawal ? `${WITHDRAWAL_LABELS[run.withdrawal]}.` : 'No choice made.',
      expected: drillDebrief(last).next,
      met: run.withdrawal === withdrawalAnswer(last),
    },
  ]
}

/**
 * The position the debrief opens on: the first one placed differently at first, else the one on
 * screen when the run ended.
 */
export function debriefFocus(variant: NoduleVariant, run: NoduleRun): number {
  const entries = positionsFor(variant)
  const differed = run.positions.findIndex(
    (position, i) => position.first !== null && position.first !== entries[i].answer,
  )
  return differed >= 0 ? differed : run.index
}

/* ------------------------------------------------------------------ *
 * Teaching, from the course's own sections
 * ------------------------------------------------------------------ */

const projection = imagingLesson('projection')
function block(title: string) {
  const found = projection.blocks.find((entry) => entry.title === title)
  if (!found) throw new Error(`The nodule challenge needs the block "${title}" of Projection.`)
  return found
}

const parallaxBlock = block('Superimposition and parallax')
const bronchiBlock = block('Which bronchus reaches the nodule')
const conventionsBlock = block('Alignment view versus advancement view')

/** Why a turn of the C-arm shows depth. */
export const PARALLAX_TEACHING = parallaxBlock.body

/** The reading rule the drill's depth feedback uses. */
export const HEART_SPINE_RULE = (() => {
  const point = bronchiBlock.points?.find((entry) => entry.startsWith('What moves with the heart'))
  if (!point) throw new Error('The nodule challenge needs the heart-and-spine point of Projection.')
  return point
})()

/** Orientation: the rule above is only as good as the console's labels. */
export const ORIENTATION_TEACHING = (() => {
  const detail = conventionsBlock.detail
  if (!detail) throw new Error('The nodule challenge needs the orientation note of Projection.')
  return detail
})()

/** The expert path, in order, for "Show me the expert path". */
export function expertPath(variant: NoduleVariant): string[] {
  const entries = positionsFor(variant)
  return [
    AIRWAY_DRILL.method,
    `Turn to ${LAO} and to ${RAO} at each position. ${HEART_SPINE_RULE}`,
    ...entries.map(
      (entry, i) => `Catheter position ${i + 1}: ${lower(DRILL_ANSWER_LABELS[entry.answer])}.`,
    ),
    `Then withdraw and redirect. ${drillDebrief(entries[entries.length - 1]).next}`,
  ]
}

/** Every sentence this challenge adds, for the copy checks in `logic.test.ts`. */
export function authoredCopy(variant: NoduleVariant, run: NoduleRun): string[] {
  const entries = positionsFor(variant)
  return [
    meta.title,
    meta.question,
    ...meta.skills,
    ...BRIEF,
    ...Object.values(DEPTH_LABELS),
    ...Object.values(SIDE_LABELS),
    ...Object.values(WITHDRAWAL_LABELS),
    FINAL_CALL_QUESTION,
    BRONCHI_DRAWN_NOTE,
    ...Object.values(UI).flatMap((value) =>
      typeof value === 'string'
        ? [value]
        : Array.from({ length: POSITION_COUNT }, (_, i) => value(i + 1)),
    ),
    ...entries.flatMap((entry) =>
      (['placed', 'depth', 'side', 'both', 'not-yet'] as const).map((outcome) =>
        placementNote(entry, outcome),
      ),
    ),
    ...noduleTasks(run).flatMap((task) => [task.label, task.detail ?? '']),
    ...noduleDebrief(variant, run).flatMap((row) => [row.label, row.yours, row.expected]),
    ...expertPath(variant),
  ].filter((text) => text.length > 0)
}
