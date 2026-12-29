import type {
  AirwayLabel,
  ScopeCommand,
  ScopeInputMode,
  ScopeState,
  ScopeViewSpec,
} from '@/features/bronchoscopy-foundations/components/scope/types'
import {
  airwayDisplayName,
  labelAncestry,
  treeNodeByLabel,
} from '@/features/bronchoscopy-foundations/content/airwayTree'
import { section as larynxAndEntry } from '@/features/bronchoscopy-foundations/content/sections/larynx-and-entry'
import { section as leftSide } from '@/features/bronchoscopy-foundations/content/sections/left-side'
import { section as rightSide } from '@/features/bronchoscopy-foundations/content/sections/right-side'
import type { BronchSectionDefinition } from '@/features/bronchoscopy-foundations/content/types'
import {
  openingInsetMm,
  type ScopeCase,
} from '@/features/bronchoscopy-foundations/engine/scope/scopeCase'
import { scopeFrame } from '@/features/bronchoscopy-foundations/engine/scope/scopeFrame'
import { normalizeRotationDeg } from '@/features/bronchoscopy-foundations/engine/scope/scopeInputs'
import { SCOPE_MESSAGES } from '@/features/bronchoscopy-foundations/engine/scope/scopeMessages'
import { pointInOpticalField } from '@/features/bronchoscopy-foundations/engine/scope/scopeOstia'
import {
  createScopeState,
  reduceScope,
} from '@/features/bronchoscopy-foundations/engine/scope/scopeReducer'
import type { ScopeRuntimeState } from '@/features/bronchoscopy-foundations/engine/scope/scopeRuntime'
import {
  CARINA_ZONE_MM,
  FORK_STANDOFF_MM,
} from '@/features/bronchoscopy-foundations/engine/scope/scopeScripts'
import { sampleEdgePose } from '@/lib/airway-anatomy/scope-state'
import { minus, scalar, type OpticalFrame } from '@/lib/bronchoscopy-core/frame'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

export type WhereVariant = (typeof meta.variants)[number]

/* ------------------------------------------------------------------ *
 * Landmarks
 * ------------------------------------------------------------------ */

/**
 * The four carinas a bronchoscopist comes back to, each at the end of an airway whose wall shows
 * rings and a flat membranous strip, so the standard view can be set there.
 */
export const LANDMARKS = {
  main: { parent: 'TR', openings: ['RMSB', 'LMSB'], button: 'Main carina', words: 'main carina' },
  'right-main-end': {
    parent: 'RMSB',
    openings: ['RUL', 'BI'],
    button: 'Right upper lobe and bronchus intermedius',
    words: 'end of the right main bronchus',
  },
  'intermedius-end': {
    parent: 'BI',
    openings: ['RML', 'RLL'],
    button: 'Middle lobe and right lower lobe',
    words: 'end of the bronchus intermedius',
  },
  'left-main-end': {
    parent: 'LMSB',
    openings: ['LUL', 'LLL'],
    button: 'Left upper lobe and left lower lobe',
    words: 'end of the left main bronchus',
  },
} as const satisfies Record<
  string,
  {
    readonly parent: AirwayLabel
    readonly openings: readonly [AirwayLabel, AirwayLabel]
    readonly button: string
    readonly words: string
  }
>

export type LandmarkId = keyof typeof LANDMARKS
export const landmarkIds = Object.keys(LANDMARKS) as LandmarkId[]

/* ------------------------------------------------------------------ *
 * Patients
 * ------------------------------------------------------------------ */

type Teaching = { readonly section: BronchSectionDefinition; readonly block: string }

type Patient = {
  readonly start: AirwayLabel
  /** How the picture is rolled when it settles: the control section's true rotation. */
  readonly rolledDeg: number
  readonly brief: string
  /** The view of the tree that separates this airway from its neighbors. */
  readonly bestView: TreeViewId
  /** What settles it in this patient. */
  readonly settles: string
  readonly teaching: Teaching
}

export const patients: Record<WhereVariant, Patient> = {
  'case-1': {
    start: 'RB3',
    rolledDeg: -120,
    brief:
      'An adult having a diagnostic bronchoscopy. The patient coughs hard. When the picture settles it is sharp, but it has rolled and you cannot name the airway in front of you. The patient is stable and no tool is out.',
    bestView: 'right',
    settles:
      'Two side openings placed this airway: the right main bronchus from the trachea, then the first opening off its lateral wall. Only the upper lobe leaves that early on the right. Inside it, the anterior opening is RB3.',
    teaching: { section: rightSide, block: 'upper-lobe' },
  },
  'case-2': {
    start: 'RB4',
    rolledDeg: 155,
    brief:
      'An adult having a diagnostic bronchoscopy. You take the scope over from a colleague after a bout of coughing. The picture is sharp and rolled, and your colleague is no longer sure which lobe this is. The patient is stable and no tool is out.',
    bestView: 'front',
    settles:
      'The anterior opening where the bronchus intermedius ends is the middle lobe. On a rolled picture it can sit anywhere on the rim, and the lower lobe can take its place. Once inside, RB4 is the lateral opening and RB5 the medial one, wherever they sit on the screen.',
    teaching: { section: rightSide, block: 'two-lobes' },
  },
  'case-3': {
    start: 'LB6',
    rolledDeg: 75,
    brief:
      'An adult having a diagnostic bronchoscopy. You look up to check the monitor while the patient coughs. When you look back the picture is sharp and rolled, and you do not recognize the airway. The patient is stable and no tool is out.',
    bestView: 'left',
    settles:
      'The first large carina on the way out was not the main carina. On the rolled picture its two openings sat level, like the two main bronchi. With the membranous wall at 6 o’clock they do not: the upper lobe is up and to the left, and the lower lobe is below. Keep withdrawing and a long bronchus follows, with another carina at its top. That second carina is the main one. Take the first for it, and the left lower lobe becomes the “right main bronchus” and LB6 the “right upper lobe”: the mark goes on the other lung.',
    teaching: { section: leftSide, block: 'left-main' },
  },
}

export const HELP_OFF =
  'You are at the head of the bed. The opening names, the marks for the patient’s front and left, and the position on the map are all off. Find out where the tip was when the picture settled, mark it on the tree, and drive back to it.'

/** The module's line under its scope views on the lung sections. */
const VIEW_LINE = (() => {
  if (rightSide.act.kind !== 'scope-lab') throw new Error('The lung sections drive the scope.')
  return rightSide.act.view.boundary
})()

/**
 * Guided travel as the lung sections set it up, with every orientation help left out: no names, no
 * reference roll, and no recenter (it would only bring back the roll the case opened with).
 */
export function whereView(variant: WhereVariant): ScopeViewSpec {
  const { start, rolledDeg } = patients[variant]
  return {
    sectionId: 'where-am-i',
    mode: 'guided-walk',
    profile: 'adult-teaching-combined-left-basal-v1',
    start: { kind: 'airway', label: start, at: 'mid' },
    controls: ['advance', 'withdraw', 'rotate', 'deflect', 'capture'],
    assists: {
      'centerline-lock': true,
      'aim-guard': true,
      'branch-labels': false,
      'align-to-branch': false,
      'reference-orientation': false,
    },
    defaults: { branchLabels: false, rotationDeg: rolledDeg },
    litAirways: [],
    boundary: VIEW_LINE,
  }
}

/* ------------------------------------------------------------------ *
 * The rotation control
 * ------------------------------------------------------------------ */

/**
 * The rotation control reads from where the hand was when the picture settled. The scope's own
 * number would tell the learner how far to turn back.
 */
export function handState(variant: WhereVariant, state: ScopeRuntimeState): ScopeRuntimeState {
  return {
    ...state,
    inputs: {
      ...state.inputs,
      rotationDeg: normalizeRotationDeg(state.inputs.rotationDeg - patients[variant].rolledDeg),
    },
  }
}

export function fromHand(variant: WhereVariant, command: ScopeCommand): ScopeCommand {
  return command.type === 'set-rotation'
    ? {
        type: 'set-rotation',
        deg: normalizeRotationDeg(command.deg + patients[variant].rolledDeg),
      }
    : command
}

/* ------------------------------------------------------------------ *
 * Reading the scope
 * ------------------------------------------------------------------ */

const ANTERIOR: [number, number, number] = [0, -1, 0]
/** How far off the standard view still counts as set: well under the hour the course calls rolled. */
export const UPRIGHT_TOLERANCE_DEG = 20
/** One press of Advance: a nudge forward to look is not going deeper. */
const ONE_STEP_MM = 3

/** How far back the learner looks before naming a landmark again. */
export const LOOK_BEHIND_MM = 10

function screenDeg(direction: [number, number, number], frame: OpticalFrame) {
  return (Math.atan2(scalar(direction, frame.right), scalar(direction, frame.up)) * 180) / Math.PI
}

/** Where the patient's front sits in the picture, in degrees clockwise from 12 o'clock. */
export function anteriorDeg(state: Pick<ScopeState, 'pose'>): number | null {
  const frame = state.pose?.opticalFrame
  return frame ? screenDeg(ANTERIOR, frame) : null
}

export function isUpright(degrees: number | null): boolean {
  return degrees !== null && Math.abs(degrees) <= UPRIGHT_TOLERANCE_DEG
}

/** The landmark in the picture: the tip above that carina, with both of its openings in the field. */
export function landmarkAt(
  state: Pick<ScopeState, 'engine' | 'pose'>,
  scopeCase: ScopeCase,
): LandmarkId | null {
  const { engine, pose } = state
  const frame = pose?.opticalFrame
  if (!engine || !frame) return null
  const id = landmarkIds.find(
    (candidate) => scopeCase.originEdge.get(LANDMARKS[candidate].parent) === engine.edgeId,
  )
  const edge = scopeCase.index.edgesById.get(engine.edgeId)
  if (!id || !edge || edge.lengthMm - engine.distanceMm > CARINA_ZONE_MM) return null
  const openings: readonly AirwayLabel[] = LANDMARKS[id].openings
  return openings.every((label) => {
    const point = scopeCase.ostiumPoint.get(label)
    return point !== undefined && pointInOpticalField(point, frame, null)
  })
    ? id
    : null
}

/** The edges from the starting airway back to the trachea. */
export function wayOutEdges(variant: WhereVariant, scopeCase: ScopeCase): readonly number[] {
  const chain: number[] = []
  let current = scopeCase.originEdge.get(patients[variant].start) ?? null
  while (current !== null) {
    chain.push(current)
    const node = scopeCase.index.edgesById.get(current)?.startNodeId
    current =
      node === undefined ? null : (scopeCase.index.nodesById.get(node)?.parentEdgeId ?? null)
  }
  return chain
}

/** The clock position of an opening, seen from where the scope waits above its fork. */
function openingClock(
  parentEdge: number,
  childEdge: number,
  rotationDeg: number,
  scopeCase: ScopeCase,
): number {
  const parent = scopeCase.index.edgesById.get(parentEdge)
  const child = scopeCase.index.edgesById.get(childEdge)
  if (!parent || !child) throw new Error('The way out leaves the airway tree.')
  const base = scopeCase.framesPlain.at(parentEdge, Math.max(0, parent.lengthMm - FORK_STANDOFF_MM))
  const frame = scopeFrame(base, { rotationDeg, deflectionDeg: 0 })
  const point = sampleEdgePose(child, openingInsetMm(child)).point
  const degrees = screenDeg(minus(point, frame.position), frame)
  return Math.round(((degrees + 360) % 360) / 30) % 12 || 12
}

/**
 * The openings backed out of, in order, each as a clock position with the scope held as it is now.
 * It names no airway, and the positions read true only once the standard view is set.
 */
export function wayOut(
  variant: WhereVariant,
  run: Pick<WhereRun, 'junctions'>,
  rotationDeg: number,
  scopeCase: ScopeCase,
): readonly number[] {
  const chain = wayOutEdges(variant, scopeCase)
  return Array.from({ length: run.junctions }, (_, index) =>
    openingClock(chain[index + 1], chain[index], rotationDeg, scopeCase),
  )
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

export type WhereRun = {
  /** How many junctions on the way out have been backed through. */
  readonly junctions: number
  /** Landmarks that have been in the picture, in order. */
  readonly seen: readonly LandmarkId[]
  /** How far the scope went forward before any landmark was in the picture. */
  readonly forwardMm: number
  readonly names: readonly { readonly given: LandmarkId; readonly actual: LandmarkId | null }[]
  /** After a name that did not fit: the depth to pull back to before naming again. */
  readonly lookBehindDepthMm: number | null
  readonly captures: readonly {
    readonly landmark: LandmarkId | null
    readonly anteriorDeg: number | null
  }[]
  readonly marks: readonly {
    readonly label: AirwayLabel
    readonly landmarkSeen: boolean
    readonly landmarkNamed: boolean
  }[]
  /** Places the learner said were the start. */
  readonly claims: readonly AirwayLabel[]
  /** Where the scope's own history stood when a landmark was first named. */
  readonly namedAtEvent: number | null
  readonly finished: boolean
}

export const emptyRun: WhereRun = {
  junctions: 0,
  seen: [],
  forwardMm: 0,
  names: [],
  lookBehindDepthMm: null,
  captures: [],
  marks: [],
  claims: [],
  namedAtEvent: null,
  finished: false,
}

export type WhereSession = {
  readonly scope: ScopeRuntimeState
  readonly run: WhereRun
  readonly note: string | null
}

export function openSession(variant: WhereVariant, scopeCase: ScopeCase): WhereSession {
  return { scope: createScopeState(whereView(variant), scopeCase), run: emptyRun, note: null }
}

const namedLandmarks = (run: WhereRun) =>
  run.names.filter((name) => name.given === name.actual).map((name) => name.given)

export const landmarkNamed = (run: WhereRun) => namedLandmarks(run).length > 0

const viewSet = (run: WhereRun) =>
  run.captures.some(
    (capture) =>
      capture.landmark !== null &&
      namedLandmarks(run).includes(capture.landmark) &&
      isUpright(capture.anteriorDeg),
  )

export const currentMark = (run: WhereRun): AirwayLabel | null => run.marks.at(-1)?.label ?? null
const markPlaced = (run: WhereRun) => run.marks.at(-1)?.landmarkNamed === true

export const NOTES = {
  noLandmark:
    'None of the four is in the picture here. Keep withdrawing until the airway around you has rings and a flat wall, with a ridge between two openings ahead.',
  lookBehind:
    'Look at the airway behind you before you settle on that. Pull back at least a centimeter, see what kind of airway you are in, then name the landmark.',
  named: 'That fits. Now set the standard view here and capture the image.',
  captureNoLandmark: 'Image captured, but none of the four landmarks is in it.',
  captureRolled:
    'Image captured, but the picture is still rolled. Look for the flat strip of wall without rings, and turn the scope until it sits at 6 o’clock.',
  captureUnnamed: 'Image captured. Say which landmark is in it.',
  captured: 'Image captured in the standard view.',
  guess:
    'Your mark is kept, but you have not named a landmark yet, so it is a guess. Find one, then mark the tree again.',
  marked: 'Marked. Drive back to it and say when you are there.',
  claimLandmark: 'First withdraw to a landmark you trust, and say which one it is.',
  claimView: 'First set the standard view at your landmark and capture the image.',
  claimMark: 'First mark on the tree where you think you started.',
  elsewhere:
    'This is not the airway you started in. Withdraw to your landmark and compare the way in with the way you came out.',
  markElsewhere:
    'The tip is back where it started, but your mark is on another airway. Trace on the tree the way you have just driven, and move the mark.',
} as const

/** The scope moved or an image was taken: what that adds to the run. */
function follow(
  variant: WhereVariant,
  before: ScopeRuntimeState,
  after: ScopeRuntimeState,
  run: WhereRun,
  scopeCase: ScopeCase,
): { run: WhereRun; note: string | null } {
  const back = after.engine ? wayOutEdges(variant, scopeCase).indexOf(after.engine.edgeId) : -1
  const landmark = landmarkAt(after, scopeCase)
  const seen = landmark && !run.seen.includes(landmark) ? [...run.seen, landmark] : run.seen
  const captured = after.events.slice(before.events.length).includes('captured')
  const next: WhereRun = {
    ...run,
    junctions: Math.max(run.junctions, back),
    seen,
    forwardMm: run.seen.length
      ? run.forwardMm
      : run.forwardMm + Math.max(0, after.depthMm - before.depthMm),
    lookBehindDepthMm:
      run.lookBehindDepthMm !== null && after.depthMm <= run.lookBehindDepthMm
        ? null
        : run.lookBehindDepthMm,
    captures: captured
      ? [...run.captures, { landmark, anteriorDeg: anteriorDeg(after) }]
      : run.captures,
  }
  if (!captured) return { run: next, note: null }
  if (!landmark) return { run: next, note: NOTES.captureNoLandmark }
  if (!isUpright(anteriorDeg(after))) return { run: next, note: NOTES.captureRolled }
  return {
    run: next,
    note: namedLandmarks(run).includes(landmark) ? NOTES.captured : NOTES.captureUnnamed,
  }
}

/** One command from the controls, through the module's own reducer. */
export function drive(
  variant: WhereVariant,
  session: WhereSession,
  command: ScopeCommand,
  inputMode: ScopeInputMode,
  scopeCase: ScopeCase,
): WhereSession {
  const scope = reduceScope(session.scope, command, inputMode, {
    view: whereView(variant),
    scopeCase,
  })
  // After the debrief the scope still drives, for looking round. Nothing it does is recorded.
  if (session.run.finished) return { ...session, scope }
  const followed = follow(variant, session.scope, scope, session.run, scopeCase)
  // A note is about the place it was given in, so it clears when the tip moves to another airway.
  const moved = scope.engine?.edgeId !== session.scope.engine?.edgeId
  return { scope, run: followed.run, note: followed.note ?? (moved ? null : session.note) }
}

export function nameLandmark(
  session: WhereSession,
  given: LandmarkId,
  scopeCase: ScopeCase,
): WhereSession {
  const { run, scope } = session
  if (run.finished) return session
  const actual = landmarkAt(scope, scopeCase)
  if (actual && run.lookBehindDepthMm !== null) return { ...session, note: NOTES.lookBehind }
  if (actual === given && namedLandmarks(run).includes(given)) return session
  const names = [...run.names, { given, actual }]
  if (!actual) return { ...session, run: { ...run, names }, note: NOTES.noLandmark }
  if (actual !== given)
    return {
      ...session,
      run: { ...run, names, lookBehindDepthMm: scope.depthMm - LOOK_BEHIND_MM },
      note: NOTES.lookBehind,
    }
  const named: WhereRun = {
    ...run,
    names,
    namedAtEvent: run.namedAtEvent ?? scope.events.length,
  }
  return { ...session, run: named, note: viewSet(named) ? NOTES.captured : NOTES.named }
}

export function markStart(session: WhereSession, label: AirwayLabel): WhereSession {
  const { run } = session
  if (run.finished) return session
  const named = landmarkNamed(run)
  return {
    ...session,
    run: {
      ...run,
      marks: [...run.marks, { label, landmarkSeen: run.seen.length > 0, landmarkNamed: named }],
    },
    note: named ? NOTES.marked : NOTES.guess,
  }
}

/** "This is where I started": judged from the airway the tip is in and from the mark. */
export function claimStart(variant: WhereVariant, session: WhereSession): WhereSession {
  const { run, scope } = session
  if (run.finished) return session
  if (!landmarkNamed(run)) return { ...session, note: NOTES.claimLandmark }
  if (!viewSet(run)) return { ...session, note: NOTES.claimView }
  if (!markPlaced(run)) return { ...session, note: NOTES.claimMark }
  const here = scope.place === 'airway' ? scope.location.label : null
  if (!here) return session
  const { start } = patients[variant]
  const claimed: WhereRun = { ...run, claims: [...run.claims, here] }
  if (here !== start) return { ...session, run: claimed, note: NOTES.elsewhere }
  if (currentMark(run) !== start) return { ...session, run: claimed, note: NOTES.markElsewhere }
  return { ...session, run: { ...claimed, finished: true }, note: null }
}

export function whereTasks(run: WhereRun): ChallengeTask[] {
  return [
    {
      id: 'landmark',
      label: 'Get back to a landmark you trust, and say which one it is',
      detail:
        'Choose under “Which landmark is ahead?” with the ridge between two openings in view.',
      done: landmarkNamed(run),
    },
    {
      id: 'standard-view',
      label: 'Set the standard view there and capture the image',
      detail: 'Membranous wall at 6 o’clock. It is easier to see from a little way back.',
      done: viewSet(run),
    },
    {
      id: 'mark',
      label: 'Mark on the tree where the tip was when the picture settled',
      detail: 'Read your way out from the landmark down, then follow it on the tree.',
      done: markPlaced(run),
    },
    {
      id: 'return',
      label: 'Drive back to it and confirm it from inside',
      detail: 'Press “This is where I started” once the tip is in that airway.',
      done: run.finished,
    },
  ]
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

export function airwayWords(label: AirwayLabel): string {
  const node = treeNodeByLabel(label)
  return node.type === 'segmental_bronchus' ? label : `the ${node.requiredName.toLowerCase()}`
}

const landmarkWords = (id: LandmarkId | null) =>
  id ? `the ${LANDMARKS[id].words}` : 'a smaller airway'

const unique = <T>(items: readonly T[]) => [...new Set(items)]

/** Airways entered after the landmark that are not on the way back to the start. */
export function detours(
  variant: WhereVariant,
  events: ScopeState['events'],
  run: WhereRun,
): readonly AirwayLabel[] {
  if (run.namedAtEvent === null) return []
  const onTheWay = labelAncestry(patients[variant].start)
  return unique(
    events
      .slice(run.namedAtEvent)
      .filter((event) => event.startsWith('entered:'))
      .map((event) => event.slice('entered:'.length) as AirwayLabel)
      .filter((label) => !onTheWay.includes(label)),
  )
}

export function whereDebrief(
  variant: WhereVariant,
  session: Pick<WhereSession, 'run'> & { readonly scope: Pick<ScopeState, 'events'> },
): DebriefRow[] {
  const { run, scope } = session
  const { start } = patients[variant]
  const misnames = run.names.filter((name) => name.given !== name.actual)
  const named = namedLandmarks(run)
  const forward = Math.round(run.forwardMm)
  const firstCapture = run.captures[0]
  const guesses = run.marks.filter((mark) => !mark.landmarkSeen)
  const early = run.marks.filter((mark) => mark.landmarkSeen && !mark.landmarkNamed)
  const settled = run.marks.filter((mark) => mark.landmarkNamed)
  const misplaced = settled.filter((mark) => mark.label !== start)
  const astray = detours(variant, scope.events, run)
  const elsewhere = run.claims.filter((label) => label !== start)

  const markLine = () => {
    if (!run.marks.length) return 'You did not mark the tree.'
    const parts: string[] = []
    if (guesses.length) {
      const lucky = guesses.some((mark) => mark.label === start)
      parts.push(
        lucky
          ? `You marked ${start} before any landmark was in view. That was a lucky guess: nothing on the screen had placed you yet.`
          : `You guessed ${unique(guesses.map((mark) => airwayWords(mark.label))).join(', ')} before any landmark was in view.`,
      )
    }
    if (early.length) parts.push('You marked the tree before you had named the landmark.')
    if (misplaced.length)
      parts.push(
        `From the landmark you first marked ${unique(misplaced.map((mark) => airwayWords(mark.label))).join(', then ')}.`,
      )
    if (settled.at(-1)?.label === start)
      parts.push(
        `${misplaced.length ? 'You then marked' : 'From the landmark you marked'} ${start}.`,
      )
    return parts.join(' ')
  }

  return [
    {
      label: 'First move',
      yours: !run.seen.length
        ? 'You had not withdrawn to a landmark.'
        : forward > ONE_STEP_MM
          ? `You went ${forward} mm deeper before a landmark was in view.`
          : 'You withdrew to a landmark without going deeper.',
      expected:
        'Withdraw. Going deeper while lost takes you further from the one landmark that settles it.',
      met: run.seen.length > 0 && forward <= ONE_STEP_MM,
    },
    {
      label: 'Naming the landmark',
      yours: misnames.length
        ? `${misnames
            .map(
              (name) =>
                `You called ${landmarkWords(name.actual)} the ${LANDMARKS[name.given].words}.`,
            )
            .filter((line, index, all) => all.indexOf(line) === index)
            .join(' ')}${named.length ? ` You then named ${landmarkWords(named[0])}.` : ''}`
        : named.length
          ? `You named ${landmarkWords(named[0])} at the first attempt.`
          : 'You did not name a landmark.',
      expected:
        'Look at the airway you are in as well as the ridge ahead. Only the trachea lies above the main carina. If a bronchus and another carina follow as you withdraw, the first was a secondary carina.',
      met: named.length > 0 && misnames.length === 0,
    },
    {
      label: 'The standard view',
      yours: !run.captures.length
        ? 'You did not capture an image.'
        : firstCapture.landmark === null
          ? 'Your first image had no landmark in it.'
          : isUpright(firstCapture.anteriorDeg)
            ? 'Your first image had the membranous wall at 6 o’clock.'
            : `Your first image was still rolled by about ${Math.round(Math.abs(firstCapture.anteriorDeg ?? 0))}°.`,
      expected:
        'Turn until the membranous wall is at 6 o’clock. Anterior is then at 12 o’clock and the patient’s right is on your right.',
      met: Boolean(firstCapture?.landmark) && isUpright(firstCapture?.anteriorDeg ?? null),
    },
    {
      label: 'The mark on the tree',
      yours: markLine(),
      expected: `Mark ${airwayDisplayName(start)}, read from the landmark down.`,
      met: settled.length > 0 && !guesses.length && !early.length && !misplaced.length,
    },
    {
      label: 'The way back',
      yours: [
        run.finished
          ? 'You drove back to where you started.'
          : 'You did not get back to the start.',
        astray.length ? `On the way you entered ${astray.map(airwayWords).join(', ')}.` : '',
        elsewhere.length
          ? `You said ${unique(elsewhere).map(airwayWords).join(', ')} was the start.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      expected: `From the trachea: ${labelAncestry(start).slice(1).map(airwayWords).join(', then ')}.`,
      met: run.finished && !astray.length && !elsewhere.length,
    },
  ]
}

/** The rotation that sets the standard view just above the main carina. */
export function uprightRotationDeg(scopeCase: ScopeCase): number {
  const trachea = scopeCase.originEdge.get('TR')
  const edge = trachea === undefined ? undefined : scopeCase.index.edgesById.get(trachea)
  if (trachea === undefined || !edge) throw new Error('The airways have no trachea.')
  return Math.round(
    screenDeg(ANTERIOR, scopeCase.framesPlain.at(trachea, edge.lengthMm - FORK_STANDOFF_MM)),
  )
}

const TREE_VIEW_WORDS: Record<TreeViewId, string> = {
  front: 'from the front',
  right: 'from the patient’s right',
  left: 'from the patient’s left',
}

/** The expert's way: out to the main carina, the standard view, the mark, and back in. */
export function expertSteps(variant: WhereVariant, scopeCase: ScopeCase): readonly string[] {
  const { start, bestView } = patients[variant]
  const junctions = wayOutEdges(variant, scopeCase).length - 1
  const inward = [
    ...wayOut(variant, { junctions }, uprightRotationDeg(scopeCase), scopeCase),
  ].reverse()
  const airways = labelAncestry(start).slice(1)
  return [
    variant === 'case-3'
      ? 'Do not advance. Withdraw. The first large carina is the end of the left main bronchus: a long bronchus follows it, so keep going until the main carina is ahead and only the trachea is behind you. Name it.'
      : 'Do not advance. Withdraw junction by junction until the main carina is ahead and only the trachea is behind you. Name it.',
    'Turn the scope until the membranous wall is at 6 o’clock, then capture the image. The clock positions of your way out now read true.',
    `Read them from the carina down: ${airways.map((label, index) => `${airwayWords(label)} near ${inward[index]} o’clock`).join(', then ')}.`,
    `Mark ${airwayDisplayName(start)} on the tree. It is easiest to pick out ${TREE_VIEW_WORDS[bestView]}.`,
    `Drive back in through ${airways.map(airwayWords).join(', ')}. At each fork turn and bend until the opening is in the center, then advance. The clock positions turn with the scope as you steer. Confirm it from inside ${start}.`,
  ]
}

function blockText(section: BronchSectionDefinition, id: string) {
  const block = section.blocks.find((candidate) => candidate.id === id)
  if (!block) throw new Error(`Section ${section.id} has no block ${id}.`)
  return { heading: block.heading, body: block.body.replace(/\n\n/g, ' ') }
}

export function whereTeaching(
  variant: WhereVariant,
): readonly { readonly heading: string; readonly body: string }[] {
  const { settles, teaching } = patients[variant]
  return [
    { heading: 'What settled it', body: settles },
    blockText(teaching.section, teaching.block),
    blockText(larynxAndEntry, 'trachea-and-carina'),
    {
      heading: 'Sharp, and still lost',
      body: 'A clear picture is not a known position. The path, not the look of the openings, names an airway. Rotating changes the image, not where you are, so go back to the last place you were sure of and come forward again.',
    },
  ]
}

/** The scope's message in this challenge's words where the module's own speaks of the software. */
export function shownMessage(message: string | null): string | null {
  return message === SCOPE_MESSAGES.lumenEnd
    ? 'The scope will not go further down this airway. Withdraw to continue.'
    : message
}

/* ------------------------------------------------------------------ *
 * The tree
 * ------------------------------------------------------------------ */

export const treeViews = [
  {
    id: 'front',
    label: 'Front',
    caption: 'From the front: the patient’s right is on the left of the drawing.',
  },
  {
    id: 'right',
    label: 'Right side',
    caption:
      'The right lung alone, from the patient’s right: the front of the chest is on the right of the drawing.',
  },
  {
    id: 'left',
    label: 'Left side',
    caption:
      'The left lung alone, from the patient’s left: the front of the chest is on the left of the drawing.',
  },
] as const
export type TreeViewId = (typeof treeViews)[number]['id']

type Point = readonly [number, number, number]
type Flat = readonly [number, number]

const project: Record<TreeViewId, (point: Point) => Flat> = {
  front: ([x, , z]) => [x, -z],
  right: ([, y, z]) => [-y, -z],
  left: ([, y, z]) => [y, -z],
}

export type TreeDrawing = {
  readonly viewBox: string
  readonly branches: readonly {
    readonly edgeId: number
    readonly label: AirwayLabel
    readonly d: string
    readonly widthMm: number
  }[]
  /** The middle of each airway's first stretch: where a mark or a name sits. */
  readonly anchors: Readonly<Partial<Record<AirwayLabel, Flat>>>
  readonly project: (point: Point) => Flat
}

/** How much trachea is drawn above the main carina, and the margin round the drawing. */
const TRACHEA_SHOWN_MM = 40
const MARGIN_MM = 8

/** The module's own centerlines, drawn from the front or from either side, with no names. */
export function drawTree(view: TreeViewId, scopeCase: ScopeCase): TreeDrawing {
  const flat = project[view]
  const shown = (label: AirwayLabel) => {
    const side = treeNodeByLabel(label).side
    return view === 'front' || side === null || side === view
  }
  const xs: number[] = []
  const ys: number[] = []
  const anchors: Partial<Record<AirwayLabel, Flat>> = {}
  const branches = scopeCase.graph.edges.flatMap((edge) => {
    const label = scopeCase.labelAt(edge.id)
    if (!label || !shown(label)) return []
    const kept =
      label === 'TR'
        ? edge.pointsLps.filter(
            (point) => point[2] <= edge.pointsLps[edge.pointsLps.length - 1][2] + TRACHEA_SHOWN_MM,
          )
        : edge.pointsLps
    const points = kept.map(flat)
    for (const [x, y] of points) {
      xs.push(x)
      ys.push(y)
    }
    if (scopeCase.originEdge.get(label) === edge.id)
      anchors[label] = flat(sampleEdgePose(edge, edge.lengthMm * 0.6).point)
    return [
      {
        edgeId: edge.id,
        label,
        d: points
          .map(([x, y], index) => `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`)
          .join(' '),
        widthMm: Math.max(2, (edge.radiusMm ?? 1.5) * 1.5),
      },
    ]
  })
  const left = Math.min(...xs) - MARGIN_MM
  const top = Math.min(...ys)
  const width = Math.max(...xs) + MARGIN_MM - left
  const height = Math.max(...ys) + MARGIN_MM - top
  return {
    viewBox: [left, top, width, height].map((value) => value.toFixed(1)).join(' '),
    branches,
    anchors,
    project: flat,
  }
}

/** Room one airway name takes on the drawing, in its own millimeters. */
const NAME_LINE_MM = 8
const NAME_LETTER_MM = 5

/**
 * Where to write the names of the way in. Bronchi that run toward the viewer end on top of one
 * another, so a name that would cover one already placed moves up or down a line until it is clear.
 */
export function nameSpots(
  labels: readonly AirwayLabel[],
  anchors: TreeDrawing['anchors'],
): { readonly label: AirwayLabel; readonly at: Flat }[] {
  const spots: { label: AirwayLabel; at: Flat }[] = []
  const covers = (x: number, y: number, label: AirwayLabel) =>
    spots.some(
      (spot) =>
        Math.abs(spot.at[1] - y) < NAME_LINE_MM &&
        x < spot.at[0] + spot.label.length * NAME_LETTER_MM &&
        spot.at[0] < x + label.length * NAME_LETTER_MM,
    )
  // The airway being answered for keeps its place, so the deepest is written first.
  for (const label of [...labels].reverse()) {
    const anchor = anchors[label]
    if (!anchor) continue
    const [x, y] = [anchor[0] + 3, anchor[1] - 3]
    const line = [0, 1, -1, 2, -2, 3, -3].find((n) => !covers(x, y + n * NAME_LINE_MM, label)) ?? 0
    spots.push({ label, at: [x, y + line * NAME_LINE_MM] })
  }
  return spots
}
