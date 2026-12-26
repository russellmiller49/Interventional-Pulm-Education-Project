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
import { section as leftSide } from '@/features/bronchoscopy-foundations/content/sections/left-side'
import { section as rightSide } from '@/features/bronchoscopy-foundations/content/sections/right-side'
import type { BronchSectionDefinition } from '@/features/bronchoscopy-foundations/content/types'
import type { ScopeCase } from '@/features/bronchoscopy-foundations/engine/scope/scopeCase'
import { SCOPE_MESSAGES } from '@/features/bronchoscopy-foundations/engine/scope/scopeMessages'
import {
  createScopeState,
  reduceScope,
} from '@/features/bronchoscopy-foundations/engine/scope/scopeReducer'
import type { ScopeRuntimeState } from '@/features/bronchoscopy-foundations/engine/scope/scopeRuntime'
import { formatDuration } from '../../kit/ChallengeShell'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

export type DriveVariant = (typeof meta.variants)[number]

/** A segment the learner is sent to, with the words the task gives it. */
type Target = { readonly label: AirwayLabel; readonly words: string }

type Patient = {
  readonly side: 'right' | 'left'
  readonly start: { readonly label: AirwayLabel; readonly at: 'proximal' | 'mid' | 'distal' }
  readonly brief: readonly string[]
  readonly targets: readonly [Target, Target, Target]
  /** The module's own teaching for these airways: its section's blocks, by id. */
  readonly teaching: readonly string[]
}

const NAMES_OFF =
  'Your attending has switched the opening names off and there is no map: only the scope view, with A and L at its rim for the patient’s front and left. Take the scope to three segments and say which one you are in once you are inside it.'

export const patients: Record<DriveVariant, Patient> = {
  'right-lower': {
    side: 'right',
    start: { label: 'BI', at: 'mid' },
    brief: [
      'An adult having a diagnostic bronchoscopy; the airways look normal so far. The tip is in the bronchus intermedius, centred, with the end of the airway ahead.',
      NAMES_OFF,
    ],
    targets: [
      { label: 'RB6', words: 'the superior segment of the right lower lobe' },
      { label: 'RB4', words: 'the lateral segment of the middle lobe' },
      { label: 'RB7', words: 'the medial basal segment' },
    ],
    teaching: ['two-lobes', 'basal-segments'],
  },
  'right-upper': {
    side: 'right',
    start: { label: 'RMSB', at: 'proximal' },
    brief: [
      'An adult having a diagnostic bronchoscopy; the airways look normal so far. You have just entered the right main bronchus from the main carina.',
      NAMES_OFF,
    ],
    targets: [
      { label: 'RB2', words: 'the posterior segment of the right upper lobe' },
      { label: 'RB3', words: 'the anterior segment' },
      { label: 'RB1', words: 'the apical segment' },
    ],
    teaching: ['upper-lobe', 'standard-view'],
  },
  left: {
    side: 'left',
    start: { label: 'LMSB', at: 'mid' },
    brief: [
      'An adult having a diagnostic bronchoscopy; the airways look normal so far. The tip is halfway down the left main bronchus, centred.',
      NAMES_OFF,
    ],
    targets: [
      { label: 'LB3', words: 'the anterior segment of the left upper lobe' },
      { label: 'LB4', words: 'the superior lingular segment' },
      { label: 'LB6', words: 'the superior segment of the left lower lobe' },
    ],
    teaching: ['upper-lobe', 'lower-lobe'],
  },
}

const sectionOf = (side: Patient['side']): BronchSectionDefinition =>
  side === 'right' ? rightSide : leftSide

/** The module's line under its own scope views on these sections. */
function viewLine(side: Patient['side']): string {
  const act = sectionOf(side).act
  if (act.kind !== 'scope-lab') throw new Error('The lung sections drive the scope.')
  return act.view.boundary
}

/**
 * The scope as the lung sections set it up for their own drives: guided travel along the lumen,
 * the aim guard at each fork, the reviewed reference roll in the upper and middle lobes, and the
 * opening names off. Recenter is the only help offered; the reset is left out (the debrief has
 * Start over), and so are the map and every readout that names an airway.
 */
export function driveView(variant: DriveVariant): ScopeViewSpec {
  const { start, side } = patients[variant]
  return {
    sectionId: 'drive-without-labels',
    mode: 'guided-walk',
    profile: 'adult-teaching-combined-left-basal-v1',
    start: { kind: 'airway', label: start.label, at: start.at },
    controls: ['advance', 'withdraw', 'rotate', 'deflect', 'recenter'],
    assists: {
      'centerline-lock': true,
      'aim-guard': true,
      'branch-labels': false,
      'align-to-branch': false,
      recenter: true,
      'reference-orientation': true,
    },
    defaults: { branchLabels: false },
    litAirways: [],
    boundary: viewLine(side),
  }
}

export function driveStart(variant: DriveVariant, scopeCase: ScopeCase): ScopeRuntimeState {
  return createScopeState(driveView(variant), scopeCase)
}

/** One command from the controls, through the module's own reducer. */
export function driveCommand(
  variant: DriveVariant,
  state: ScopeRuntimeState,
  command: ScopeCommand,
  inputMode: ScopeInputMode,
  scopeCase: ScopeCase,
): ScopeRuntimeState {
  return reduceScope(state, command, inputMode, { view: driveView(variant), scopeCase })
}

/** The names the learner can give, grouped by lobe: every segment of the lung the case is in. */
export function pickerGroups(
  variant: DriveVariant,
): readonly { readonly heading: string; readonly labels: readonly AirwayLabel[] }[] {
  return patients[variant].side === 'right'
    ? [
        { heading: 'Upper lobe', labels: ['RB1', 'RB2', 'RB3'] },
        { heading: 'Middle lobe', labels: ['RB4', 'RB5'] },
        { heading: 'Lower lobe', labels: ['RB6', 'RB7', 'RB8', 'RB9', 'RB10'] },
      ]
    : [
        { heading: 'Upper lobe, upper division', labels: ['LB1+2', 'LB3'] },
        { heading: 'Upper lobe, lingula', labels: ['LB4', 'LB5'] },
        { heading: 'Lower lobe', labels: ['LB6', 'LB7+8', 'LB9', 'LB10'] },
      ]
}

/** One name the learner gave, beside where the tip was when they gave it. */
export type Naming = {
  readonly given: AirwayLabel
  readonly actual: AirwayLabel | null
  readonly seconds: number
}

/** A target named from inside it: when, and how far into the history the drive had got. */
export type Leg = {
  readonly target: AirwayLabel
  readonly seconds: number
  readonly eventIndex: number
}

/** What the learner did beyond what the scope's own history records. */
export type DriveRun = {
  readonly names: readonly Naming[]
  readonly legs: readonly Leg[]
}

export const emptyRun: DriveRun = { names: [], legs: [] }

/** The airway the tip is inside: the scope's own location. */
export function tipAirway(state: Pick<ScopeState, 'place' | 'location'>): AirwayLabel | null {
  return state.place === 'airway' ? state.location.label : null
}

export function currentTarget(variant: DriveVariant, run: DriveRun): Target | null {
  return patients[variant].targets[run.legs.length] ?? null
}

export function allTargetsNamed(variant: DriveVariant, run: DriveRun): boolean {
  return run.legs.length >= patients[variant].targets.length
}

/**
 * The learner names the airway the tip is in. The answer key is the scope's own location; a name
 * that is not that airway is kept as a misname. A target counts only in its turn.
 */
export function nameTip(
  variant: DriveVariant,
  state: ScopeState,
  run: DriveRun,
  given: AirwayLabel,
  seconds: number,
): { run: DriveRun; note: string } {
  const actual = tipAirway(state)
  const names = [...run.names, { given, actual, seconds }]
  if (given !== actual) return { run: { ...run, names }, note: SCOPE_MESSAGES.misnamed }
  const named = SCOPE_MESSAGES.named(airwayDisplayName(given))
  const target = currentTarget(variant, run)
  if (target?.label !== given)
    return {
      run: { ...run, names },
      note: `${named} It is not the segment you are driving to now.`,
    }
  return {
    run: {
      names,
      legs: [...run.legs, { target: given, seconds, eventIndex: state.events.length }],
    },
    note: named,
  }
}

export function driveTasks(variant: DriveVariant, run: DriveRun): ChallengeTask[] {
  return patients[variant].targets.map((target, index) => ({
    id: target.label,
    label: `${index === 0 ? 'Drive' : 'Then drive'} into ${target.label}, ${target.words}, and name it`,
    done: run.legs.length > index,
    detail: 'Name it from inside the segment, under “Where is the tip?”.',
  }))
}

/** The part of the scope's history that belongs to one target: from the last target named on. */
function legEvents(state: Pick<ScopeState, 'events'>, run: DriveRun, index: number) {
  const from = index === 0 ? 0 : (run.legs[index - 1]?.eventIndex ?? state.events.length)
  const to = run.legs[index]?.eventIndex ?? state.events.length
  return state.events.slice(from, to)
}

/** Airways entered on the way to a target that are not on its way: detours, in order. */
export function legDetours(
  variant: DriveVariant,
  state: Pick<ScopeState, 'events'>,
  run: DriveRun,
  index: number,
): readonly AirwayLabel[] {
  const target = patients[variant].targets[index].label
  const onTheWay = labelAncestry(target)
  const detours: AirwayLabel[] = []
  for (const event of legEvents(state, run, index)) {
    if (!event.startsWith('entered:')) continue
    const label = event.slice('entered:'.length) as AirwayLabel
    if (!onTheWay.includes(label) && !detours.includes(label)) detours.push(label)
  }
  return detours
}

/** "the bronchus intermedius" for a parent airway; the number for a segment. */
function airwayWords(label: AirwayLabel): string {
  const node = treeNodeByLabel(label)
  return node.type === 'segmental_bronchus' ? label : `the ${node.requiredName.toLowerCase()}`
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** The module's one line on where an airway leaves its parent (the lung sections' tour). */
function tourNote(label: AirwayLabel): string | null {
  for (const section of [rightSide, leftSide]) {
    const stop = section.tour?.find((entry) => entry.airway === label)
    if (stop) return stop.note
  }
  return null
}

/**
 * The expert's way to a target: from the start, or from the last target back to the airway the
 * two share, then each airway entered in turn with the module's line on where it leaves.
 */
export function expertSteps(variant: DriveVariant, index: number): readonly string[] {
  const { start, targets } = patients[variant]
  const from = index === 0 ? start.label : targets[index - 1].label
  const to = targets[index].label
  const fromPath = labelAncestry(from)
  const toPath = labelAncestry(to)
  let shared = 0
  while (shared < fromPath.length && fromPath[shared] === toPath[shared]) shared += 1
  const common = toPath[shared - 1]
  const steps: string[] = [
    common === from
      ? `From ${airwayWords(from)}.`
      : `Withdraw to ${airwayWords(common)}, where the way to ${to} leaves.`,
  ]
  for (const label of toPath.slice(shared)) {
    const note = tourNote(label)
    steps.push(`${capitalise(airwayWords(label))}${note ? `: ${note}` : '.'}`)
  }
  return steps
}

/** The module's teaching for the airways a case drives through, heading and body. */
export function driveTeaching(
  variant: DriveVariant,
): readonly { readonly heading: string; readonly body: string }[] {
  const { side, teaching } = patients[variant]
  return teaching.map((id) => {
    const block = sectionOf(side).blocks.find((candidate) => candidate.id === id)
    if (!block) throw new Error(`The ${side} lung section has no block ${id}.`)
    return { heading: block.heading, body: block.body.replace(/\n\n/g, ' ') }
  })
}

function nameList(labels: readonly AirwayLabel[]) {
  return labels
    .map((label) =>
      treeNodeByLabel(label).type === 'segmental_bronchus' ? label : airwayWords(label),
    )
    .join(', ')
}

export function driveDebrief(
  variant: DriveVariant,
  state: Pick<ScopeState, 'events'>,
  run: DriveRun,
  revealed: boolean,
): DebriefRow[] {
  const { side, targets } = patients[variant]
  const rows: DebriefRow[] = targets.map((target, index) => {
    const leg = run.legs[index]
    const detours = legDetours(variant, state, run, index)
    const took = leg ? leg.seconds - (index === 0 ? 0 : (run.legs[index - 1]?.seconds ?? 0)) : 0
    const detourWords = detours.length
      ? `${detours.length === 1 ? 'a detour' : `${detours.length} detours`} into ${nameList(detours)}`
      : ''
    return {
      label: airwayDisplayName(target.label),
      yours: leg
        ? `Named from inside it after ${formatDuration(took)}, ${detourWords ? `with ${detourWords}` : 'with no detour'}.`
        : detourWords
          ? `Not named. On the way: ${detourWords}.`
          : 'Not named.',
      expected: expertSteps(variant, index).join(' '),
      met: Boolean(leg) && detours.length === 0,
    }
  })
  const misnames = run.names.filter((naming) => naming.given !== naming.actual)
  rows.push({
    label: 'Saying where you are',
    yours:
      misnames.length === 0
        ? run.names.length
          ? `Every name you gave matched the airway the tip was in (${run.names.length} ${run.names.length === 1 ? 'name' : 'names'}).`
          : 'You gave no names.'
        : `${misnames.length} ${misnames.length === 1 ? 'name' : 'names'} did not match the airway the tip was in: ${misnames
            .map(
              (naming) =>
                `${naming.given} ${naming.actual ? `in ${nameList([naming.actual])}` : 'outside the airways'}`,
            )
            .join('; ')}.`,
    expected: sectionOf(side).anchor.precise,
    met: misnames.length === 0 && run.names.length > 0 && !revealed,
  })
  return rows
}
