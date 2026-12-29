import {
  hemodynamicCaseById,
  normalCirculationParameters,
} from '@/features/icu-hemodynamics/content/cases'
import { recognitionPracticeExampleById } from '@/features/icu-hemodynamics/content/recognitionPractice'
import { HEMODYNAMICS_NUMBERS } from '@/features/icu-hemodynamics/content/teachingNumbers'
import { SPONTANEOUS_WEDGE_NOTICE } from '@/features/icu-hemodynamics/engine/catheterSafety'
import {
  createInitialHemodynamicState,
  withOpeningTrace,
} from '@/features/icu-hemodynamics/engine/simulation'
import {
  PA_RETURN_CHECK,
  reduceAll,
  stageGoalMet,
} from '@/features/icu-hemodynamics/engine/stageRuntime'
import type {
  CatheterPosition,
  HemodynamicCaseDefinition,
  HemodynamicSimulationState,
} from '@/features/icu-hemodynamics/engine/types'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import type meta from './meta'

export type FloatVariant = (typeof meta.variants)[number]
/** The places a learner can name on the map. */
export type Place = 'ra' | 'rv' | 'pa' | 'wedge'
export const places: readonly Place[] = ['ra', 'rv', 'pa', 'wedge']

export const placeNames: Record<Place, string> = {
  ra: 'Right atrium',
  rv: 'Right ventricle',
  pa: 'Pulmonary artery',
  wedge: 'Wedge',
}

type Patient = {
  readonly start: Place
  readonly breathing: 'controlled' | 'spontaneous'
  readonly seed: number
  readonly peep: number
  readonly rate: number
  /** Right-atrial pressure the circulation settles to: normal, and clear of the axis floor. */
  readonly rightAtrial: number
  readonly brief: readonly string[]
}

export const patients: Record<FloatVariant, Patient> = {
  ventilated: {
    start: 'rv',
    breathing: 'controlled',
    seed: 613,
    peep: 8,
    rate: 22,
    rightAtrial: 5,
    brief: [
      'An adult on controlled ventilation, PEEP 8 cmH₂O at a set rate of 22. A colleague was floating a pulmonary-artery catheter and has been called away mid-float. The line is level and zeroed.',
      'The monitor shows the distal lumen only. It will not name the chamber the tip is in.',
    ],
  },
  spontaneous: {
    start: 'ra',
    breathing: 'spontaneous',
    seed: 541,
    peep: 0,
    rate: 16,
    rightAtrial: 6,
    brief: [
      'An adult breathing on their own, without a ventilator, at 16 breaths a minute. The catheter has just been passed through the introducer. The line is level and zeroed.',
      'The monitor shows the distal lumen only. It will not name the chamber the tip is in.',
    ],
  },
  'morning-round': {
    start: 'wedge',
    breathing: 'controlled',
    seed: 808,
    peep: 5,
    rate: 16,
    rightAtrial: 5,
    brief: [
      'An adult on controlled ventilation, PEEP 5 cmH₂O. This catheter went in yesterday. On the morning round the nurse asks you to take a wedge reading. The line is level and zeroed and the balloon is down.',
      'The monitor shows the distal lumen only. It will not name the chamber the tip is in.',
    ],
  },
}

const base = hemodynamicCaseById.get('HD-01')
if (!base) throw new Error('The float challenge needs case HD-01.')

/** The patient as the challenge opens: a quiet circulation, a clean line, the tip at its start. */
export function floatStart(variant: FloatVariant): HemodynamicSimulationState {
  const patient = patients[variant]
  const definition: HemodynamicCaseDefinition = {
    ...base!,
    title: 'Floating and wedging a pulmonary-artery catheter',
    shortTitle: 'Float and wedge',
    initialParameters: {
      ...normalCirculationParameters,
      peepCmH2O: patient.peep,
      respiratoryRateBpm: patient.rate,
      rightAtrialPressureSetPointMmHg: patient.rightAtrial,
      spontaneousBreathingFraction: patient.breathing === 'spontaneous' ? 1 : 0,
    },
    initialMeasurementSystem: { zeroed: false },
  }
  return withOpeningTrace(
    reduceAll(createInitialHemodynamicState(definition, 'learn', patient.seed), [
      { type: 'SET_TRANSDUCER_LEVEL', levelCm: 0 },
      { type: 'ZERO_TRANSDUCER' },
      { type: 'SET_DAMPING', dampingRatio: 0.65 },
      { type: 'SET_ARTIFACT', artifact: 'none' },
      { type: 'SET_CATHETER_POSITION', position: patient.start as CatheterPosition },
    ]),
  )
}

/** The places the tip passes through on its way to the artery, the start included. */
export function routeToArtery(start: Place): readonly Place[] {
  if (start === 'wedge') return ['wedge', 'pa']
  const order: readonly Place[] = ['ra', 'rv', 'pa']
  return order.slice(order.indexOf(start))
}

/** What the learner did, beyond what the simulation state records. */
export type FloatRun = {
  /** The first place named while the tip was still. */
  readonly firstCall: Place | null
  /** Places confirmed, each only when the tracing matched it. */
  readonly confirmed: readonly Place[]
  /** Names that did not match the tracing. */
  readonly misses: number
  readonly storeAttempts: number
  /** Stores refused because the cursor was the assisted one. */
  readonly assistedRefused: number
  /** The longest the balloon stayed up for one wedge, in seconds. */
  readonly longestOcclusion: number
  /** The simulation let a balloon down that the learner had left up. */
  readonly autoReleased: boolean
  /** The model's end-expiratory value at the moment the learner stored, and what they stored. */
  readonly stored: { readonly yours: number; readonly endExpiratory: number | null } | null
  /** Said the PA tracing was or was not back when the tracing said otherwise. */
  readonly returnMisread: number
}

export const emptyRun: FloatRun = {
  firstCall: null,
  confirmed: [],
  misses: 0,
  storeAttempts: 0,
  assistedRefused: 0,
  longestOcclusion: 0,
  autoReleased: false,
  stored: null,
  returnMisread: 0,
}

/** The place the tracing on screen comes from, or null while the tip is moving. */
export function placeNow(state: HemodynamicSimulationState): Place | null {
  if (state.catheter.targetPosition !== null) return null
  const position = state.catheter.position
  return position === 'introducer' ? null : position
}

export function wedgeStoredByLearner(state: HemodynamicSimulationState) {
  return (
    stageGoalMet({ type: 'wedge-stored' }, state) &&
    state.catheter.storedWedge?.cursor.placement === 'manual'
  )
}

export function floatTasks(
  variant: FloatVariant,
  state: HemodynamicSimulationState,
  run: FloatRun,
): ChallengeTask[] {
  const { start, breathing } = patients[variant]
  const route = routeToArtery(start)
  const named = run.confirmed.includes(start)
  const atArtery = named && route.every((place) => run.confirmed.includes(place))
  const stored = atArtery && wedgeStoredByLearner(state)
  const released =
    stored &&
    stageGoalMet({ type: 'balloon-down' }, state) &&
    stageGoalMet({ type: 'check', id: PA_RETURN_CHECK }, state)
  return [
    {
      id: 'name',
      label: 'Name where the tip is now',
      done: named,
      detail: 'Read the tracing, then choose the place on the map.',
    },
    {
      id: 'artery',
      label:
        start === 'wedge'
          ? 'Bring the tip to the pulmonary artery and confirm it'
          : 'Float to the pulmonary artery, naming each chamber you reach',
      done: atArtery,
      detail: 'Name a place only once its tracing has settled.',
    },
    {
      id: 'wedge',
      label: 'Wedge, and store the PAWP at end expiration with your own cursor',
      done: stored,
      detail:
        (breathing === 'controlled'
          ? 'This patient’s breaths are delivered by the ventilator.'
          : 'This patient is breathing on their own.') +
        ' Keep it brief: a balloon left up comes down by itself.',
    },
    {
      id: 'release',
      label: 'Deflate, and confirm the pulmonary-artery tracing is back',
      done: released,
    },
  ]
}

const contrastFor: Record<Place, string | undefined> = {
  ra: recognitionPracticeExampleById.get('ra')?.contrast,
  rv: recognitionPracticeExampleById.get('rv')?.contrast,
  pa: recognitionPracticeExampleById.get('pa')?.contrast,
  wedge: recognitionPracticeExampleById.get('wedge')?.contrast,
}

export const endExpirationRule = {
  controlled:
    'On controlled positive-pressure ventilation the tracing rises with each delivered breath, so end expiration is the trough of the respiratory swing.',
  spontaneous:
    'In spontaneous breathing inspiration pulls the tracing down, so end expiration is the peak of the respiratory swing, just before the next inspiratory fall.',
} as const

const mmHg = (value: number) => `${value.toFixed(1)} mmHg`

export function floatDebrief(
  variant: FloatVariant,
  state: HemodynamicSimulationState,
  run: FloatRun,
  revealed: boolean,
): { rows: DebriefRow[]; contrast: string | undefined } {
  const { start, breathing } = patients[variant]
  const rows: DebriefRow[] = []
  rows.push({
    label: 'Where the tip was',
    yours: run.firstCall
      ? `You first named it ${placeNames[run.firstCall].toLowerCase()}.`
      : 'You did not name it.',
    expected: `${placeNames[start]}.`,
    met: run.firstCall === start,
  })
  rows.push({
    label: 'Naming on the way',
    yours:
      run.misses === 0
        ? `Every place you named matched its tracing (${run.confirmed.length} named).`
        : `${run.misses} ${run.misses === 1 ? 'name' : 'names'} did not match the tracing on screen.`,
    expected: 'Name each place only when its settled tracing shows it.',
    met: run.misses === 0 && !revealed,
  })
  const unsafe = state.criticalErrors.filter(
    (id) => id === 'balloon-inflated-before-pa' || id === 'overwedge-balloon-reinflation',
  )
  rows.push({
    label: 'The balloon',
    yours: unsafe.length
      ? 'You tried to wedge before the tip was in a confirmed pulmonary-artery position.'
      : run.autoReleased
        ? `You left it up until it came down by itself (longest ${run.longestOcclusion.toFixed(0)} s).`
        : run.longestOcclusion > 0
          ? `Up for at most ${run.longestOcclusion.toFixed(0)} s per wedge.`
          : 'Not inflated.',
    expected: `Up for the float from the right atrium. To wedge, re-inflate only from a confirmed pulmonary-artery tracing, with ${HEMODYNAMICS_NUMBERS.value('balloon-volume')}, and keep it up no longer than ${HEMODYNAMICS_NUMBERS.value('wedge-inflation-limit')}.`,
    met: !unsafe.length && !run.autoReleased && run.longestOcclusion > 0,
  })
  const stored = run.stored
  rows.push({
    label: 'The wedge reading',
    yours: wedgeStoredByLearner(state)
      ? `Stored ${mmHg(state.catheter.storedWedgeMmHg!)} from your cursor at end expiration${run.storeAttempts > 1 ? `, after ${run.storeAttempts} stores` : ''}.`
      : stored
        ? `Stored ${mmHg(stored.yours)} from a point away from end expiration${stored.endExpiratory !== null ? `; at end expiration the same occlusion reads ${mmHg(stored.endExpiratory)}` : ''}.`
        : run.assistedRefused
          ? 'You used the assisted cursor, which does not count as finding end expiration.'
          : 'No wedge stored.',
    expected: endExpirationRule[breathing],
    met: wedgeStoredByLearner(state) && run.storeAttempts === 1,
  })
  rows.push({
    label: 'After the wedge',
    yours: stageGoalMet({ type: 'check', id: PA_RETURN_CHECK }, state)
      ? `You deflated and confirmed the pulmonary-artery tracing was back${run.returnMisread ? `, after ${run.returnMisread === 1 ? 'one misread' : `${run.returnMisread} misreads`}` : ''}.`
      : 'Not confirmed.',
    expected:
      'Deflate as soon as the value is stored and watch the pulmonary-artery tracing return: the notch, the diastolic run-off and the pulsatility.',
    met: stageGoalMet({ type: 'check', id: PA_RETURN_CHECK }, state) && run.returnMisread === 0,
  })
  return { rows, contrast: contrastFor[start] }
}

export const migratedTeaching = SPONTANEOUS_WEDGE_NOTICE
