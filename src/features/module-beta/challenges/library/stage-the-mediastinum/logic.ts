import { CAPSTONE_STATIONS, capstoneLessons } from '@/features/ebus-guided/content/capstone'
import { planLessons } from '@/features/ebus-guided/content/plan'
import {
  ACCESS_LABELS,
  mapStation,
  nCategory,
  type NCategory,
  type PrimarySide,
  type StationAccess,
} from '@/features/ebus-guided/content/station-map'
import tnmCases from '../../../../../../EBUS-course/content/tnm-staging/cases.json'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

/*
 * Plan the staging: the fellow plans a systematic nodal staging examination on the course's
 * station map (which stations, in what order, by which route), samples in that order, and calls
 * the N category from the on-site results.
 *
 * Everything the challenge judges comes from the EBUS course: station sides, basins and access
 * from `station-map.ts` (the owner's station records), N categories from its `nCategory`, the
 * order rule (N3, then N2, then N1) from the staging lesson, the ninth-edition N2a / N2b count
 * and the capstone's findings. The board below is the challenge's own: the course has no planning
 * simulator, only the map, so the learner's moves are recorded here.
 *
 * When to stop is the owner's rule (review of 2026-12-22): once an N2 station is positive, the
 * remaining N2 stations are still sampled, because their count sets N2a against N2b, but the N1
 * stations are not, because they no longer change the N category. The capstone samples 11Ri after
 * a positive 7; this challenge stops before it, so its conclusion for that patient is its own.
 */

export type StagingVariant = (typeof meta.variants)[number]
/** How a station is reached: through the airway, through the esophagus, or by neither. */
export type Route = 'ebus' | 'eus-b' | 'neither'
export const routes: readonly Route[] = ['ebus', 'eus-b', 'neither']
export const routeNames: Record<Route, string> = {
  ebus: 'EBUS',
  'eus-b': 'EUS-B',
  neither: 'Neither route',
}
export type NCall = 'N0' | 'N1' | 'N2a' | 'N2b' | 'N3'
export const nCalls: readonly NCall[] = ['N0', 'N1', 'N2a', 'N2b', 'N3']

/** One on-site reading. */
export type Reading = {
  readonly text: string
  readonly kind: 'malignant' | 'lymphocytes' | 'nondiagnostic' | 'none'
}

type CaseStation = {
  readonly id: string
  /** What CT or PET-CT shows at the station. Absent for a core station imaging does not flag. */
  readonly finding?: string
  /** Stations 8 and 9: the side of the midline the node lies on, which sets its category. */
  readonly nodeSide?: PrimarySide
  /** The first aspirate, then what further passes return where that differs. */
  readonly readings: readonly [Reading] | readonly [Reading, Reading]
}

export type StagingCase = {
  readonly side: PrimarySide
  readonly primary: string
  readonly brief: readonly string[]
  /** The expert plan, in one expert order. */
  readonly stations: readonly CaseStation[]
  readonly key: NCall
  /** What today's findings support, for the debrief. */
  readonly conclusion: string
  /** The one lesson paragraph this patient turns on. */
  readonly teaching: { readonly heading: string; readonly text: string }
}

/* ------------------------------------------------------------------ *
 * The course's own text
 * ------------------------------------------------------------------ */

const lesson = (id: string) => {
  const found = planLessons.find((entry) => entry.id === id)
  if (!found) throw new Error('The staging challenge needs the EBUS lesson ' + id)
  return found
}
const staging = lesson('systematic-staging')
const eusB = lesson('eus-b')
const capstone = capstoneLessons.find((entry) => entry.id === 'staging-examination')
if (!capstone) throw new Error('The staging challenge needs the EBUS capstone.')
const capstoneFourR = capstoneLessons.find((entry) => entry.id === 'staging-exam-4r')
if (!capstoneFourR?.takeaways[0])
  throw new Error('The staging challenge needs the capstone 4R unit.')

/** The staging lesson: systematic staging and the core mediastinal stations. */
export const SYSTEMATIC_TEACHING = staging.paragraphs[0]
/** The staging lesson: why the order runs N3, N2, N1. */
export const ORDER_TEACHING = staging.paragraphs[1]
/** The staging lesson: N2a against N2b. */
export const COUNT_TEACHING = staging.paragraphs[2]
/** The EUS-B lesson: what the esophageal route adds. */
export const EUS_B_TEACHING = eusB.paragraphs[0]
/** The capstone's 4R takeaway. */
export const BLOOD_ONLY_TEACHING = capstoneFourR.takeaways[0]

const finding = (id: string) => {
  const entry = CAPSTONE_STATIONS.find((station) => station.station === id)
  if (!entry) throw new Error('The capstone has no station ' + id)
  return entry.finding
}
const MALIGNANT: Reading = { text: 'Malignant cells', kind: 'malignant' }
const LYMPHOCYTES: Reading = { text: 'Lymphocytes, no malignant cells', kind: 'lymphocytes' }
/** The capstone's 4R stem: the first aspirate. */
const BLOOD_ONLY: Reading = {
  text: 'Blood only, with no lymphocytes and no malignant cells',
  kind: 'nondiagnostic',
}
/** A station the case gives no node at: what the survey found. */
export const NO_NODE: Reading = { text: 'No node seen at this station', kind: 'none' }
/** The capstone's findings, read back from its own record. */
const capstoneReading = (id: string): CaseStation['readings'] => {
  const text = finding(id)
  if (text === MALIGNANT.text) return [MALIGNANT]
  if (text === LYMPHOCYTES.text) return [LYMPHOCYTES]
  if (/^First aspirate blood only/.test(text) && /lymphocytes, no malignant cells$/.test(text))
    return [BLOOD_ONLY, LYMPHOCYTES]
  throw new Error('No reading for the capstone finding at ' + id + ': ' + text)
}

const tnm = (id: string) => {
  const found = tnmCases.find((entry) => entry.id === id)
  if (!found) throw new Error('The staging challenge needs the TNM case ' + id)
  return found
}
const leftCase = tnm('tnm-case-05-t3-n2a')

const CONCLUSION_TAIL =
  'Final cytopathology, with its assessment of adequacy, and the overall staging evaluation settle the N category.'

/* ------------------------------------------------------------------ *
 * The patients
 * ------------------------------------------------------------------ */

export const stagingCases: Record<StagingVariant, StagingCase> = {
  // The capstone's patient, plan and findings. The conclusion is the challenge's own: the capstone
  // goes on to sample 11Ri after 7 is positive, and this challenge stops before it.
  'right-upper-lobe': {
    side: 'right',
    primary: 'Right upper lobe primary',
    brief: [capstone.paragraphs[0]],
    stations: [
      { id: '4L', finding: 'small, not avid', readings: capstoneReading('4L') },
      { id: '7', finding: 'enlarged', readings: capstoneReading('7') },
      { id: '4R', finding: 'avid', readings: capstoneReading('4R') },
      { id: '11Ri', finding: 'avid', readings: capstoneReading('11Ri') },
    ],
    key: 'N2a',
    conclusion: [
      'On today’s on-site findings: N2a, provisional until final pathology.',
      'Station 7 is the only N2 station with malignant cells.',
      'At 4L and 4R the on-site smears showed lymphocytes without malignant cells, which does not exclude malignancy at those stations.',
      'The first 4R aspirate was blood only: nondiagnostic, and not counted as a negative sample.',
      '11Ri is left unsampled: with an N2 station involved, an N1 station would not change the N category.',
      CONCLUSION_TAIL,
    ].join(' '),
    teaching: { heading: 'Count stations.', text: COUNT_TEACHING },
  },
  // The course's TNM case 5: a single suspicious 4L node; 4L positive, 7 and 4R sampled negative.
  'left-upper-lobe': {
    side: 'left',
    primary: 'Left upper lobe primary',
    brief: [
      'CT: ' + leftCase.ctFindings.join(' '),
      'PET-CT: ' + leftCase.petFindings.join(' '),
      'The team has asked for systematic nodal staging by EBUS.',
    ],
    stations: [
      { id: '4R', readings: [LYMPHOCYTES] },
      { id: '4L', finding: 'suspicious, FDG uptake', readings: [MALIGNANT] },
      { id: '7', readings: [LYMPHOCYTES] },
    ],
    key: leftCase.expected.n as NCall,
    conclusion: [
      'On today’s on-site findings: N2a, provisional until final pathology.',
      '4L is the only N2 station with malignant cells.',
      '4R, which is N3 for a left lung primary, and 7 showed lymphocytes without malignant cells on site, which does not exclude malignancy at those stations.',
      'Stations 5 and 6, the usual first stops for a left upper lobe tumor, are out of reach of EBUS and were not sampled; PET-CT showed no uptake there, and the single-station call rests on that.',
      CONCLUSION_TAIL,
    ].join(' '),
    teaching: { heading: 'Systematic, not targeted.', text: SYSTEMATIC_TEACHING },
  },
  // Written for this challenge: the node that changes the count is the one the airway cannot reach.
  'right-lower-lobe': {
    side: 'right',
    primary: 'Right lower lobe primary',
    brief: [
      'The patient has a right lower lobe mass, suspected lung cancer, and no distant disease on PET-CT. PET-CT shows an enlarged, avid subcarinal node (7) and an avid paraesophageal node (8) below the carina, right of the midline. The paratracheal nodes are neither enlarged nor avid.',
      'The team has asked for systematic nodal staging.',
    ],
    stations: [
      { id: '4L', readings: [LYMPHOCYTES] },
      { id: '4R', readings: [LYMPHOCYTES] },
      { id: '7', finding: 'enlarged, avid', readings: [MALIGNANT] },
      { id: '8', finding: 'avid, right of the midline', nodeSide: 'right', readings: [MALIGNANT] },
    ],
    key: 'N2b',
    conclusion: [
      'On today’s on-site findings: N2b, provisional until final pathology.',
      'Two N2 stations have malignant cells: 7, and 8, which lies right of the midline and was reached only through the esophagus.',
      'At 4L and 4R the on-site smears showed lymphocytes without malignant cells, which does not exclude malignancy at those stations.',
      CONCLUSION_TAIL,
    ].join(' '),
    teaching: { heading: 'A second route.', text: EUS_B_TEACHING },
  },
}

/* ------------------------------------------------------------------ *
 * Stations, categories, routes
 * ------------------------------------------------------------------ */

export const requiredStations = (variant: StagingVariant) =>
  stagingCases[variant].stations.map((station) => station.id)

export const flaggedStations = (variant: StagingVariant) =>
  stagingCases[variant].stations.filter((station) => station.finding).map((station) => station.id)

/**
 * The station's N category for this patient's primary, by the course's rule. Stations 8 and 9 take
 * the side of the node where the case gives it; otherwise their category is not settled (null).
 */
export function categoryOf(variant: StagingVariant, id: string): NCategory | null {
  const station = mapStation(id)
  if (!station) return null
  const { side, stations } = stagingCases[variant]
  const category = nCategory(station, side)
  if (category !== 'N2 or N3') return category
  const nodeSide = stations.find((entry) => entry.id === id)?.nodeSide
  if (!nodeSide) return null
  const resolved = nCategory({ ...station, side: nodeSide }, side)
  return resolved === 'N2 or N3' ? null : resolved
}

export const accessOf = (id: string): StationAccess => mapStation(id)?.access ?? 'neither'

/** Whether a route reaches the station, by the course's access labels. */
export function routeReaches(access: StationAccess, route: Route) {
  if (access === 'both') return route === 'ebus' || route === 'eus-b'
  return access === route
}

/** One route that reaches the station: the airway where it can. */
export const expertRoute = (id: string): Route => {
  const access = accessOf(id)
  return access === 'both' ? 'ebus' : access
}

const RANK: Record<NCategory, number> = { N3: 0, N2: 1, N1: 2 }

/** A lower-category station sampled before a higher-category one. */
export type Slip = {
  readonly earlier: string
  readonly earlierCategory: NCategory
  readonly later: string
  readonly laterCategory: NCategory
}

/** Every pair in the order where a lower category comes first. Ties are free. */
export function orderSlips(variant: StagingVariant, order: readonly string[]): Slip[] {
  const slips: Slip[] = []
  order.forEach((earlier, i) => {
    const earlierCategory = categoryOf(variant, earlier)
    if (!earlierCategory) return
    for (const later of order.slice(i + 1)) {
      const laterCategory = categoryOf(variant, later)
      if (laterCategory && RANK[earlierCategory] > RANK[laterCategory])
        slips.push({ earlier, earlierCategory, later, laterCategory })
    }
  })
  return slips
}

/** The readings the station returns: the case's, or the survey's for a station it gives no node. */
export function readingsAt(variant: StagingVariant, id: string): CaseStation['readings'] {
  return stagingCases[variant].stations.find((station) => station.id === id)?.readings ?? [NO_NODE]
}

/* ------------------------------------------------------------------ *
 * When to stop
 * ------------------------------------------------------------------ */

const lastKind = (readings: readonly Reading[]) => readings[readings.length - 1].kind
/** N2 or N3: once such a station is positive, an N1 station cannot change the N category. */
const aboveN1 = (category: NCategory | null) => category === 'N2' || category === 'N3'

/** The first station in the expert order that is N2 or N3 and positive, or null. */
export function expertFirstInvolved(variant: StagingVariant): string | null {
  const found = stagingCases[variant].stations.find(
    (station) =>
      aboveN1(categoryOf(variant, station.id)) && lastKind(station.readings) === 'malignant',
  )
  return found?.id ?? null
}

/**
 * The planned stations the expert leaves unsampled: the N1 stations, once an N2 or N3 station is
 * positive. The other N2 stations are still sampled, because their count sets N2a against N2b.
 */
export function expertLeaves(variant: StagingVariant): string[] {
  if (!expertFirstInvolved(variant)) return []
  return requiredStations(variant).filter((id) => categoryOf(variant, id) === 'N1')
}

/** The stations the expert samples, in the expert order. */
export const expertSampled = (variant: StagingVariant) =>
  requiredStations(variant).filter((id) => !expertLeaves(variant).includes(id))

const stopRule = (variant: StagingVariant) => {
  const leaves = expertLeaves(variant)
  return (
    'Sample every N2 station, even after one is positive: the number of involved N2 stations sets N2a against N2b.' +
    (leaves.length
      ? ` Once one is positive, stop before ${list(leaves)}: as ${leaves.length === 1 ? 'an N1 station it' : 'N1 stations they'} would not change the N category.`
      : '')
  )
}

/* ------------------------------------------------------------------ *
 * The board
 * ------------------------------------------------------------------ */

export type Phase = 'stations' | 'order' | 'routes' | 'sampling' | 'call' | 'done'
const PHASES: readonly Phase[] = ['stations', 'order', 'routes', 'sampling', 'call', 'done']
const reached = (state: PlanState, phase: Phase) =>
  PHASES.indexOf(state.phase) > PHASES.indexOf(phase)

export type SampleLog = {
  readonly station: string
  readonly route: Route
  readonly readings: readonly Reading[]
}

export type PlanState = {
  readonly variant: StagingVariant
  readonly phase: Phase
  /** Stations on the plan, in the order they were added. */
  readonly plan: readonly string[]
  /** The sampling order as numbered so far. */
  readonly order: readonly string[]
  readonly routes: Readonly<Record<string, Route>>
  readonly log: readonly SampleLog[]
  readonly call: NCall | null
  /** What the board says about the last action. */
  readonly note: string | null
  /* The learner's first attempt at each plan step, for the debrief. */
  readonly firstMissing: readonly string[] | null
  readonly firstSlips: readonly Slip[] | null
  readonly firstRouteMisses: readonly { readonly station: string; readonly route: Route }[] | null
  /** Stations left with a nondiagnostic aspirate as the last reading. */
  readonly movedOn: readonly string[]
}

export type PlanAction =
  | { type: 'tap'; station: string }
  | { type: 'confirm-stations' }
  | { type: 'undo-order' }
  | { type: 'clear-order' }
  | { type: 'confirm-order' }
  | { type: 'set-route'; station: string; route: Route }
  | { type: 'confirm-routes' }
  /** Leave the current station and take the first aspirate at the next, or finish. */
  | { type: 'sample' }
  /** Leave the current station and stop, with stations still on the list. */
  | { type: 'stop' }
  | { type: 'further-passes' }
  | { type: 'call'; call: NCall }
  | { type: 'reset' }

export function planStart(variant: StagingVariant): PlanState {
  return {
    variant,
    phase: 'stations',
    plan: [],
    order: [],
    routes: {},
    log: [],
    call: null,
    note: null,
    firstMissing: null,
    firstSlips: null,
    firstRouteMisses: null,
    movedOn: [],
  }
}

/** Stations to sample, in the learner's order: every one with a route that reaches it. */
export const samplingList = (state: PlanState) =>
  state.order.filter((id) => state.routes[id] && state.routes[id] !== 'neither')

export const currentSample = (state: PlanState) => state.log[state.log.length - 1] ?? null

/** The next station to sample, or null when every station on the list has been sampled. */
export const nextToSample = (state: PlanState) => samplingList(state)[state.log.length] ?? null

/** Stations on the list not yet sampled: after a stop, the ones left. */
export const notSampled = (state: PlanState) => samplingList(state).slice(state.log.length)

/** Whether the learner can stop here, with stations still to sample. */
export const canStop = (state: PlanState) =>
  state.phase === 'sampling' && state.log.length > 0 && nextToSample(state) !== null

/** The current station joins the moved-on list if its last reading is blood only. */
const leaving = (state: PlanState) => {
  const current = currentSample(state)
  return current && lastKind(current.readings) === 'nondiagnostic'
    ? [...state.movedOn, current.station]
    : state.movedOn
}

/** Whether further passes at the current station would return anything new. */
export function canMakeFurtherPasses(state: PlanState) {
  const current = currentSample(state)
  if (!current || state.phase !== 'sampling') return false
  return current.readings.length === 1 && current.readings[0].kind !== 'none'
}

export const list = (items: readonly string[]) =>
  items.length <= 1
    ? (items[0] ?? '')
    : items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1]
const plural = (n: number, one: string, many: string) => (n === 1 ? one : many)
/** A reading as it reads mid-sentence. */
export const readingText = (reading: Reading) =>
  reading.text.charAt(0).toLowerCase() + reading.text.slice(1)

export function planReducer(state: PlanState, action: PlanAction): PlanState {
  const { variant } = state
  switch (action.type) {
    case 'reset':
      return planStart(variant)
    case 'tap': {
      if (!mapStation(action.station)) return state
      if (state.phase === 'stations') {
        const on = state.plan.includes(action.station)
        return {
          ...state,
          plan: on
            ? state.plan.filter((id) => id !== action.station)
            : [...state.plan, action.station],
          note: null,
        }
      }
      if (state.phase === 'order') {
        if (!state.plan.includes(action.station))
          return { ...state, note: `${action.station} is not on your plan.` }
        if (state.order.includes(action.station))
          return {
            ...state,
            note: `${action.station} is already number ${state.order.indexOf(action.station) + 1}. Undo or clear the order to change it.`,
          }
        return { ...state, order: [...state.order, action.station], note: null }
      }
      return state
    }
    case 'confirm-stations': {
      if (state.phase !== 'stations') return state
      if (!state.plan.length) return { ...state, note: 'Put at least one station on the plan.' }
      const missing = requiredStations(variant).filter((id) => !state.plan.includes(id))
      const firstMissing = state.firstMissing ?? missing
      if (missing.length)
        return {
          ...state,
          firstMissing,
          note: `This plan leaves out ${missing.length} ${plural(missing.length, 'station', 'stations')} that systematic staging covers for this patient.`,
        }
      return {
        ...state,
        firstMissing,
        phase: 'order',
        note: `Stations confirmed: ${list(state.plan)}. Now number them in the order you will sample them.`,
      }
    }
    case 'undo-order':
      return state.phase === 'order'
        ? { ...state, order: state.order.slice(0, -1), note: null }
        : state
    case 'clear-order':
      return state.phase === 'order' ? { ...state, order: [], note: null } : state
    case 'confirm-order': {
      if (state.phase !== 'order') return state
      if (state.order.length < state.plan.length)
        return { ...state, note: 'Number every station on the plan first.' }
      const slips = orderSlips(variant, state.order)
      const firstSlips = state.firstSlips ?? slips
      if (slips.length)
        return {
          ...state,
          firstSlips,
          note: 'In this order a lower-category station is sampled before a higher-category one. Undo or clear the order and number it again.',
        }
      return {
        ...state,
        firstSlips,
        phase: 'routes',
        note: 'Order confirmed. Now choose the route to each station.',
      }
    }
    case 'set-route':
      if (state.phase !== 'routes' || !state.plan.includes(action.station)) return state
      return { ...state, routes: { ...state.routes, [action.station]: action.route }, note: null }
    case 'confirm-routes': {
      if (state.phase !== 'routes') return state
      if (state.plan.some((id) => !state.routes[id]))
        return { ...state, note: 'Choose a route for every station first.' }
      const misses = state.order
        .filter((id) => !routeReaches(accessOf(id), state.routes[id]))
        .map((station) => ({ station, route: state.routes[station] }))
      const firstRouteMisses = state.firstRouteMisses ?? misses
      if (misses.length)
        return {
          ...state,
          firstRouteMisses,
          note: `${misses.length} ${plural(misses.length, 'route does', 'routes do')} not match how ${plural(misses.length, 'its station is', 'their stations are')} reached. Look again.`,
        }
      const skipped = state.order.filter((id) => state.routes[id] === 'neither')
      return {
        ...state,
        firstRouteMisses,
        phase: 'sampling',
        note: skipped.length
          ? `Routes confirmed. ${list(skipped)}: neither route reaches ${plural(skipped.length, 'it', 'them')}, so ${plural(skipped.length, 'it is', 'they are')} not sampled.`
          : 'Routes confirmed. Sample the first station.',
      }
    }
    case 'stop':
      if (!canStop(state)) return state
      return {
        ...state,
        movedOn: leaving(state),
        phase: 'call',
        note: `Sampling stopped before ${list(notSampled(state))}. Call the N category from today’s on-site results.`,
      }
    case 'sample': {
      if (state.phase !== 'sampling') return state
      const movedOn = leaving(state)
      const next = nextToSample(state)
      if (!next)
        return {
          ...state,
          movedOn,
          phase: 'call',
          note: 'Sampling finished. Call the N category from today’s on-site results.',
        }
      const route = state.routes[next]
      const reading = readingsAt(variant, next)[0]
      return {
        ...state,
        movedOn,
        log: [...state.log, { station: next, route, readings: [reading] }],
        note: `${next}, first aspirate: ${readingText(reading)}.`,
      }
    }
    case 'further-passes': {
      if (!canMakeFurtherPasses(state)) return state
      const current = currentSample(state)!
      const readings = readingsAt(variant, current.station)
      const reading = readings[readings.length - 1]
      return {
        ...state,
        log: [...state.log.slice(0, -1), { ...current, readings: [...current.readings, reading] }],
        note: `${current.station}, further passes: ${readingText(reading)}.`,
      }
    }
    case 'call':
      if (state.phase !== 'call') return state
      return { ...state, call: action.call, phase: 'done', note: null }
  }
}

/* ------------------------------------------------------------------ *
 * Tasks and debrief
 * ------------------------------------------------------------------ */

export function planTasks(state: PlanState): ChallengeTask[] {
  return [
    {
      id: 'stations',
      label: 'Choose the stations to sample',
      done: reached(state, 'stations'),
      detail: 'Tap a station on the map to put it on the plan; tap it again to take it off.',
    },
    {
      id: 'order',
      label: 'Put them in sampling order',
      done: reached(state, 'order'),
      detail: 'Tap the stations on your plan in the order you will sample them.',
    },
    {
      id: 'routes',
      label: 'Choose the route to each station',
      done: reached(state, 'routes'),
      detail: 'EBUS through the airway, EUS-B through the esophagus, or neither.',
    },
    {
      id: 'sample',
      label: 'Sample in your order and read each on-site result',
      done: reached(state, 'sampling'),
      detail: 'You can stop before the end of your list.',
    },
    {
      id: 'call',
      label: 'Call the N category',
      done: state.phase === 'done',
      detail: 'From today’s on-site results.',
    },
  ]
}

/** The expert order in tiers, highest category first. */
export function expertTiers(variant: StagingVariant) {
  const tiers: { category: NCategory; stations: string[] }[] = []
  for (const category of ['N3', 'N2', 'N1'] as const) {
    const stations = requiredStations(variant).filter((id) => categoryOf(variant, id) === category)
    if (stations.length) tiers.push({ category, stations })
  }
  return tiers
}

export function expertOrderText(variant: StagingVariant) {
  const tiers = expertTiers(variant)
  return (
    tiers.map((tier) => tier.category).join(', then ') +
    ': ' +
    tiers
      .map((tier) =>
        tier.stations.length > 1 ? list(tier.stations) + ' in either order' : tier.stations[0],
      )
      .join(', then ')
  )
}

export function expertRoutesText(variant: StagingVariant) {
  const groups: [StationAccess, string][] = [
    ['ebus', 'by EBUS'],
    ['both', 'by ' + ACCESS_LABELS.both],
    ['eus-b', 'by EUS-B'],
  ]
  return groups
    .map(([access, words]) => {
      const stations = requiredStations(variant).filter((id) => accessOf(id) === access)
      return stations.length ? list(stations) + ' ' + words : ''
    })
    .filter(Boolean)
    .join('; ')
}

/** Stations with a blood-only first aspirate in this case. */
export const nondiagnosticStations = (variant: StagingVariant) =>
  stagingCases[variant].stations
    .filter((station) => station.readings[0].kind === 'nondiagnostic')
    .map((station) => station.id)

const CORE = ['4R', '4L', '7']

export function expertPath(variant: StagingVariant): string[] {
  const c = stagingCases[variant]
  const steps = [
    `Plan ${list(requiredStations(variant))}: the core mediastinal stations ${list(CORE)}, and every station with a node on CT or PET-CT.`,
    `Order the sampling ${expertOrderText(variant)}.`,
    `Route: ${expertRoutesText(variant)}.`,
  ]
  for (const id of nondiagnosticStations(variant))
    steps.push(
      `At ${id} the first aspirate is blood only: make further passes, and judge the new sample on its own.`,
    )
  if (expertFirstInvolved(variant)) steps.push(stopRule(variant))
  steps.push(`Call ${c.key} on today’s on-site findings, provisional until final pathology.`)
  return steps
}

const describeSlip = (slip: Slip) =>
  `${slip.earlier} (${slip.earlierCategory}) before ${slip.later} (${slip.laterCategory})`

export function planDebrief(state: PlanState): DebriefRow[] {
  const { variant } = state
  const c = stagingCases[variant]
  const required = requiredStations(variant)
  const extras = state.plan.filter((id) => !required.includes(id))
  const missing = state.firstMissing ?? []
  const rows: DebriefRow[] = []

  const planned = [
    missing.length
      ? `Your first plan left out ${list(missing)}.`
      : `You planned ${list(state.plan.filter((id) => required.includes(id)))}.`,
    extras.length
      ? `You also planned ${list(extras)}, outside the core stations and with nothing on CT or PET-CT.`
      : '',
  ].filter(Boolean)
  rows.push({
    label: 'Stations on the plan',
    yours: state.firstMissing === null ? 'You did not confirm a plan.' : planned.join(' '),
    expected: `${list(required)}: the core mediastinal stations ${list(CORE)}, and every station with a node on CT or PET-CT.`,
    // Extras are noted, not held against the plan: the key is that nothing required is missing.
    met: state.firstMissing !== null && !missing.length,
  })

  const slips = state.firstSlips ?? []
  rows.push({
    label: 'Sampling order',
    yours: slips.length
      ? `Your first order put ${describeSlip(slips[0])}${slips.length > 1 ? `, with ${slips.length - 1} more ${plural(slips.length - 1, 'pair', 'pairs')} out of order` : ''}.`
      : state.firstSlips
        ? `Your order: ${state.order.join(', ')}.`
        : 'You did not confirm an order.',
    expected: `${expertOrderText(variant)}.`,
    met: state.firstSlips !== null && !slips.length,
  })

  const misses = state.firstRouteMisses ?? []
  rows.push({
    label: 'Route to each station',
    yours: misses.length
      ? `You first chose ${list(misses.map((miss) => `${miss.route === 'neither' ? 'neither route' : routeNames[miss.route]} for ${miss.station}`))}.`
      : state.firstRouteMisses
        ? 'Each station by a route that reaches it.'
        : 'You did not confirm the routes.',
    expected: `${expertRoutesText(variant)}.`,
    met: state.firstRouteMisses !== null && !misses.length,
  })

  const blood = nondiagnosticStations(variant)
  if (blood.length || state.movedOn.length) {
    const left = state.movedOn
    rows.push({
      label: 'A blood-only aspirate',
      yours: left.length
        ? `You moved on from ${list(left)} with blood only.`
        : state.log.some((entry) => blood.includes(entry.station))
          ? `You made further passes at ${list(blood)}.`
          : `You did not sample ${list(blood)}.`,
      expected: BLOOD_ONLY_TEACHING,
      met: !left.length && blood.every((id) => state.log.some((entry) => entry.station === id)),
    })
  }

  if (expertFirstInvolved(variant)) {
    const sampled = state.log.map((entry) => entry.station)
    // Stations the expert samples that the learner stopped before: an N3 or N2 station.
    const short = expertSampled(variant).filter((id) => !sampled.includes(id))
    const at = state.log.findIndex(
      (entry) =>
        aboveN1(categoryOf(variant, entry.station)) && lastKind(entry.readings) === 'malignant',
    )
    const positive = at >= 0 ? state.log[at].station : null
    // N1 stations with a node, sampled after an N2 or N3 station was positive.
    const beyond =
      at >= 0
        ? state.log
            .slice(at + 1)
            .filter(
              (entry) =>
                categoryOf(variant, entry.station) === 'N1' && entry.readings[0].kind !== 'none',
            )
            .map((entry) => entry.station)
        : []
    const leftN1 = expertLeaves(variant).filter((id) => !sampled.includes(id))
    const said = [
      short.length ? `You stopped before ${list(short)}.` : '',
      beyond.length ? `After ${positive} was positive you went on to ${list(beyond)}.` : '',
    ].filter(Boolean)
    rows.push({
      label: 'Once an N2 station is positive',
      yours: !sampled.length
        ? 'You did not sample.'
        : said.length
          ? said.join(' ')
          : leftN1.length && positive
            ? `You stopped before ${list(leftN1)} once ${positive} was positive.`
            : 'You sampled every N2 station on the plan.',
      expected: stopRule(variant),
      met: sampled.length > 0 && !short.length && !beyond.length,
    })
  }

  rows.push({
    label: 'N category',
    yours: state.call ? `You called ${state.call}.` : 'You did not call it.',
    expected: `${c.key} on today’s on-site findings, provisional until final pathology.`,
    met: state.call === c.key,
  })
  return rows
}

/**
 * For the panel at the end: the expert plan with its findings. A station the expert leaves has no
 * readings, only the reason it was left.
 */
export function expertRecord(variant: StagingVariant) {
  const leaves = expertLeaves(variant)
  const positive = expertFirstInvolved(variant)
  return requiredStations(variant).map((id) => ({
    id,
    name: mapStation(id)?.name ?? id,
    category: categoryOf(variant, id),
    route: ACCESS_LABELS[accessOf(id)],
    readings: (leaves.includes(id) ? [] : readingsAt(variant, id)) as readonly Reading[],
    left: leaves.includes(id)
      ? `Not sampled: with ${positive} positive, this N1 station would not change the N category.`
      : null,
  }))
}
