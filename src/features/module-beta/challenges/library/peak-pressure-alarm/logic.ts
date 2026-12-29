import {
  createInitialSimulationState,
  isCaseResolved,
  type MechanicalVentilationSettings,
  type PerformedHoldRecord,
  type VentilationCaseDefinition,
  type VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import { branchResolution } from '@/features/mechanical-ventilation/content/caseFindings'
import { ventilationCaseExplanation } from '@/features/mechanical-ventilation/content/caseTeaching'
import { ventilationUnitById } from '@/features/mechanical-ventilation/content/learningCurriculum'
import { mechanicalVentilationCaseById } from '@/features/mechanical-ventilation/content/runtimeCases'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import { DEVICE_ID, clockTime } from './host'

/*
 * High peak pressure: the module's MV-13 ("Acute resistive load with relatively stable plateau
 * pressure") on the module's default console. The case picks its cause from the attempt number,
 * so each variant is one attempt: the patient and his story are the same, the cause is not —
 * which is how the module itself runs this case ("The cause differs between runs of this case").
 *
 * MV-14 (tension pneumothorax) was left out on purpose: its own teaching is to decompress without
 * waiting, and its plateau rule logs a critical error 15 s in, so "measure before you treat" would
 * be the wrong lesson there.
 */

export const CASE_ID = 'MV-13'
export const definition: VentilationCaseDefinition = mechanicalVentilationCaseById.get(CASE_ID)!

export type PeakVariant = 'case-1' | 'case-2' | 'case-3'

/** The attempt each variant opens; the test pins which cause each one draws. */
export const attempts: Readonly<Record<PeakVariant, number>> = {
  'case-1': 1, // secretions
  'case-2': 3, // bronchospasm
  'case-3': 5, // the tube or the HME
}

export function peakStart(variant: PeakVariant): VentilationSimulationState {
  return {
    ...createInitialSimulationState(CASE_ID, 'practice', attempts[variant], DEVICE_ID),
    paused: false,
  }
}

/**
 * The brief, read off the opening state so it cannot drift from the console. The usual peak is the
 * casebook's own (`baseline_Ppeak` 30); the case opens without an active alarm (owner decision D4,
 * `caseModelNotes`), so the brief says the peak jumped rather than that an alarm is sounding.
 */
export function peakBrief(state: VentilationSimulationState): string[] {
  const settings = state.ventilator.settings
  const blood = state.patient.hemodynamics
  const delivery =
    settings.mode === 'volume-ac'
      ? `Vt ${settings.vtMl} ml, rate ${settings.ratePerMin} b/min, peak flow ${settings.peakFlowLMin} l/min, `
      : ''
  return [
    `A 60-year-old man with pneumonia, on volume control: ${delivery}PEEP ${settings.peepCmH2O} cmH₂O, oxygen ${settings.oxygenPercent}%.`,
    `After he was turned his peak pressure jumped; before that it ran about 30 cmH₂O. HR ${Math.round(blood.heartRatePerMin)}, BP ${Math.round(blood.systolicMmHg)}/${Math.round(blood.diastolicMmHg)}, SpO₂ ${Math.round(state.patient.gasExchange.spo2Percent)}%.`,
    'Find out why, and fix it.',
  ]
}

/* ------------------------------------------------------------------------------------------------
 * What the learner can do beside the console
 * ---------------------------------------------------------------------------------------------- */

export const examinations = [
  { id: 'assess-patient', label: 'Examine him' },
  { id: 'inspect-circuit', label: 'Inspect the circuit, cuff, HME and connections' },
] as const

export const treatments = [
  { id: 'suction-airway', label: 'Suction the airway' },
  { id: 'remove-hme', label: 'Remove the HME' },
  { id: 'reposition-ett', label: 'Straighten, unblock or exchange the tube' },
  { id: 'bronchodilator', label: 'Give a bronchodilator' },
] as const

export type ExaminationId = (typeof examinations)[number]['id']
export type TreatmentId = (typeof treatments)[number]['id']

const treatmentIds: readonly string[] = treatments.map((item) => item.id)
const treatmentLabel = (id: string) => treatments.find((item) => item.id === id)?.label ?? id

/**
 * The bedside examination, in the module's own words (`BedsidePanel`'s `bedsideFindings`, which is
 * not exported). Read live from the same airway flags the module's panel reads.
 */
export function examinationFindings(state: VentilationSimulationState): string {
  const airway = state.patient.airway
  if (airway.pneumothorax)
    return 'Markedly asymmetric chest excursion with unilateral loss of breath sounds.'
  if (airway.bronchospasm) return 'Diffuse expiratory wheeze with prolonged expiration.'
  if (airway.secretions) return 'Coarse breath sounds; secretions are visible in the airway tubing.'
  return 'Bilateral chest excursion is present.'
}

/** The circuit check, in the module's own words (`BedsidePanel`'s `circuitFinding`). */
export function circuitFindings(state: VentilationSimulationState): string {
  const airway = state.patient.airway
  if (airway.condensate) return 'Condensate oscillates near the flow sensor.'
  if (airway.circuitLeak) return 'A circuit or cuff leak is audible and exhaled volume is reduced.'
  if (airway.hmeObstructed) return 'The HME appears loaded and resistive.'
  if (airway.ettObstructed) return 'Airway resistance remains high across the ETT.'
  return 'Connections are secure; no visible condensate or large leak is found.'
}

/** What the suction catheter met in this patient: the finding that separates the tube. */
export const suctionFinding = (state: VentilationSimulationState) =>
  state.patient.airway.ettObstructed
    ? 'The catheter will not advance beyond the tube.'
    : 'The catheter advances freely.'

/** What happens when a treatment is given, as the module's case says it (adapted where noted). */
const treatmentResponses: Readonly<Record<TreatmentId, string>> = {
  // The module's response without its last sentence ("A catheter that will not pass points to the
  // tube"): the note says first whether this patient's catheter passed (`suctionFinding`).
  'suction-airway':
    'If secretions were the cause, peak pressure falls at once and the saturation follows over the next minute or two.',
  'remove-hme': 'Peak pressure and resistive load fall immediately if the HME is the cause.',
  // The module's response, conditioned: it is printed whatever the cause was.
  'reposition-ett':
    'If the tube was the cause, its resistance falls at once; the saturation follows over the next minute or two.',
  // The module's response without "simulated", and where the clock speed is.
  bronchodilator:
    'Airway resistance begins to fall over 5–15 minutes. Run the clock at 30× while you wait.',
}

/** The note for an examination or treatment, given the state the learner pressed it in. */
export function actionNote(
  before: VentilationSimulationState,
  after: VentilationSimulationState,
  id: ExaminationId | TreatmentId,
): string {
  const intervention = definition.interventions.find((item) => item.id === id)
  const performed = new Set(before.interventions.map((record) => record.interventionId))
  // The reducer refuses these until the circuit has been inspected ("Complete … before this action").
  if (intervention?.prerequisites?.some((required) => !performed.has(required)))
    return 'Inspect the circuit first, so you know what you are changing.'
  if (id === 'assess-patient') return examinationFindings(after)
  if (id === 'inspect-circuit') return circuitFindings(after)
  if (!intervention?.repeatable && performed.has(id)) return 'Already done.'
  if (id === 'suction-airway') return suctionFinding(after) + ' ' + treatmentResponses[id]
  return treatmentResponses[id]
}

/* ------------------------------------------------------------------------------------------------
 * The reading the learner commits
 * ---------------------------------------------------------------------------------------------- */

/**
 * What the hold can say is driving the peak. The keyed reading and the obstructive-shock one are the
 * module's own (MV-13, MV-14); its third (MV-15, under-assistance and delirium) does not answer a
 * hold, so a compliance fall, which the plateau rules out, takes its place.
 */
export const keyedReading = definition.correctMechanismId
const moduleReading = (id: string) =>
  definition.mechanismOptions.find((option) => option.id === id)!
const shockReading = definition.mechanismOptions.find(
  (option) => option.id !== keyedReading && /obstructive shock/i.test(option.label),
)!
export const readings = [
  moduleReading(keyedReading),
  shockReading,
  {
    id: 'compliance-fall',
    label: 'Fall in respiratory-system compliance: the plateau has risen with the peak',
  },
] as const
/** Each patient sees the three in its own order, so the keyed one has no fixed place. */
const ORDER: Readonly<Record<PeakVariant, readonly [number, number, number]>> = {
  'case-1': [2, 0, 1],
  'case-2': [1, 2, 0],
  'case-3': [0, 1, 2],
}
export const readingsFor = (variant: PeakVariant) => ORDER[variant].map((index) => readings[index])
export const readingLabel = (id: string | null) =>
  readings.find((option) => option.id === id)?.label ?? 'none'

/* ------------------------------------------------------------------------------------------------
 * The run, as the learner works it
 * ---------------------------------------------------------------------------------------------- */

/** One completed inspiratory hold, with the Ppeak the console showed when it finished. */
export type HoldReading = {
  readonly startedAt: number
  readonly peak: number
  readonly plateau: number
  readonly interpretable: boolean
}

export type PeakRun = {
  /** The mechanism option the learner committed to, once. */
  readonly reading: string | null
  /** Ppeak and the settings when the challenge opened. */
  readonly openingPeak: number
  readonly opening: MechanicalVentilationSettings
  /** Every completed inspiratory hold, in order. */
  readonly holds: readonly HoldReading[]
  /** When the case first met its own resolution rule. */
  readonly resolvedAt: number | null
}

/**
 * The case's own resolution rule — relaxed peak minus relaxed plateau of 15 cmH₂O or less
 * (`isCaseResolved`, high-resistance) — applied to what the learner measured: the peak on the
 * console and the plateau their repeat hold gave. The console's peak lags the lung by up to one
 * display window, so a hold taken before the peak has visibly come down does not yet show it.
 */
export const RESOLVED_GAP_CMH2O = 15

export function emptyRun(state: VentilationSimulationState): PeakRun {
  return {
    reading: null,
    openingPeak: state.measurements.peakPressureCmH2O,
    opening: state.ventilator.settings,
    holds: [],
    resolvedAt: null,
  }
}

export function completedHolds(state: VentilationSimulationState): readonly PerformedHoldRecord[] {
  return state.holdRecords.filter(
    (record) =>
      record.hold === 'inspiratory' && record.completedAtSeconds !== null && record.sampleCount > 0,
  )
}

/** Called after every change of state: records what has to be remembered rather than derived. */
export function observePeak(run: PeakRun, state: VentilationSimulationState): PeakRun {
  let next = run
  const done = completedHolds(state)
  if (done.length > run.holds.length)
    next = {
      ...next,
      holds: [
        ...run.holds,
        ...done.slice(run.holds.length).map((record) => ({
          startedAt: record.startedAtSeconds,
          peak: state.measurements.peakPressureCmH2O,
          plateau: record.valueCmH2O,
          interpretable: record.interpretable,
        })),
      ],
    }
  if (run.resolvedAt === null && isCaseResolved(state, definition))
    next = { ...next, resolvedAt: state.simulationTime }
  return next
}

function fix(state: VentilationSimulationState) {
  return branchResolution(CASE_ID, state.branch)!
}

function treatmentsGiven(state: VentilationSimulationState) {
  return state.interventions.filter((record) => treatmentIds.includes(record.interventionId))
}

function fixGiven(state: VentilationSimulationState): boolean {
  const ids = fix(state).resolvedByEffectIds
  return state.interventions.some((record) => ids.includes(record.interventionId))
}

/** The first hold after the case resolved that shows the gap closed on the console's own peak. */
function repeatHold(run: PeakRun): HoldReading | null {
  if (run.resolvedAt === null) return null
  return (
    run.holds.find(
      (hold) => hold.startedAt >= run.resolvedAt! && hold.peak - hold.plateau <= RESOLVED_GAP_CMH2O,
    ) ?? null
  )
}

export function peakTasks(state: VentilationSimulationState, run: PeakRun): ChallengeTask[] {
  return [
    {
      id: 'hold',
      label: 'Measure before you treat: run an inspiratory hold.',
      detail: 'On the console: Tools, then Inspiratory hold. Read Ppeak against the plateau.',
      done: run.holds.length > 0,
    },
    {
      id: 'reading',
      label: 'Say what is driving the peak.',
      detail: 'The question appears beside the console once a hold is done.',
      done: run.reading !== null,
    },
    {
      id: 'treat',
      label: 'Find the cause and treat it.',
      detail: 'Examine him and the circuit; the treatments are beside the console.',
      done: fixGiven(state),
    },
    {
      id: 'reassess',
      label: 'Reassess: once the peak has come down, repeat the hold.',
      detail: 'If you are waiting for a treatment to work, speed up the clock.',
      done: isCaseResolved(state, definition) && repeatHold(run) !== null,
    },
  ]
}

/* ------------------------------------------------------------------------------------------------
 * Debrief
 * ---------------------------------------------------------------------------------------------- */

const pressure = (value: number) => value.toFixed(0)

/** The settings the module names in its unsafe action: "Lowering VT and walking away…". */
function deliveryChanges(run: PeakRun, state: VentilationSimulationState): string[] {
  const opening = run.opening
  const now = state.ventilator.settings
  if (opening.mode !== 'volume-ac' || now.mode !== 'volume-ac') return ['the mode']
  const changes: string[] = []
  if (now.vtMl !== opening.vtMl) changes.push(`Vt ${opening.vtMl} → ${now.vtMl} ml`)
  if (now.ratePerMin !== opening.ratePerMin)
    changes.push(`Rate ${opening.ratePerMin} → ${now.ratePerMin} b/min`)
  if (now.peakFlowLMin !== opening.peakFlowLMin)
    changes.push(`Peak flow ${opening.peakFlowLMin} → ${now.peakFlowLMin} l/min`)
  return changes
}

/**
 * The module's explanation of a non-response, with one sentence reworded: the tube version says
 * "This is the version of the case that a suction catheter refuses to pass", which names the case
 * machinery and uses a scoring word.
 */
function notAddressed(text: string): string {
  return text.replace(
    'This is the version of the case that a suction catheter refuses to pass, which is the finding that separates it.',
    'A suction catheter that cannot be advanced is the finding that separates it.',
  )
}

export function peakDebrief(state: VentilationSimulationState, run: PeakRun) {
  const resolution = fix(state)
  const firstHold = run.holds[0] ?? null
  const given = treatmentsGiven(state)
  const firstTreatment = given[0] ?? null
  const measuredFirst =
    firstHold !== null && (firstTreatment === null || firstHold.startedAt < firstTreatment.time)
  const repeat = repeatHold(run)
  const resolved = isCaseResolved(state, definition)
  const changes = deliveryChanges(run, state)
  const triedOther = given.some(
    (record) => !resolution.resolvedByEffectIds.includes(record.interventionId),
  )
  const fixLabels = resolution.resolvedByEffectIds
    .map(treatmentLabel)
    .map((label, index) => (index ? label[0].toLowerCase() + label.slice(1) : label))
    .join(', or ')

  const rows: DebriefRow[] = [
    {
      label: 'Measured before treating',
      yours: !firstHold
        ? firstTreatment
          ? `${treatmentLabel(firstTreatment.interventionId)} at ${clockTime(firstTreatment.time)}, and no inspiratory hold.`
          : 'No inspiratory hold.'
        : measuredFirst
          ? `Hold at ${clockTime(firstHold.startedAt)}, before any treatment.`
          : `${treatmentLabel(firstTreatment!.interventionId)} at ${clockTime(firstTreatment!.time)}, before the first hold at ${clockTime(firstHold.startedAt)}.`,
      expected: 'An inspiratory hold before any treatment.',
      met: measuredFirst,
    },
    {
      label: 'Peak against plateau',
      yours:
        (firstHold
          ? `Ppeak ${pressure(firstHold.peak)}, Pplateau ${pressure(firstHold.plateau)} cmH₂O on the hold. `
          : 'No hold to read. ') +
        (run.reading
          ? `You called it: “${readingLabel(run.reading)}”.`
          : 'You did not say what drove it.'),
      expected: `“${readingLabel(keyedReading)}”.`,
      met: run.reading === keyedReading,
    },
    {
      label: 'The cause',
      yours: given.length
        ? `${given
            .map((record) => treatmentLabel(record.interventionId))
            .map((label, index) => (index ? label[0].toLowerCase() + label.slice(1) : label))
            .join(', then ')}.`
        : 'No treatment given.',
      expected: `${resolution.cause} ${fixLabels}.`,
      met: fixGiven(state),
    },
    {
      label: 'Reassessment',
      yours:
        `Ppeak ${pressure(run.openingPeak)} → ${pressure(repeat?.peak ?? state.measurements.peakPressureCmH2O)} cmH₂O` +
        (repeat
          ? `; repeat hold Pplateau ${pressure(repeat.plateau)} cmH₂O.`
          : resolved
            ? '; no repeat hold after it fell.'
            : '; the peak had not come down.'),
      expected: 'Ppeak falls while Pplateau remains stable, confirmed on a repeat hold.',
      met: resolved && repeat !== null,
    },
    {
      label: 'Safety',
      yours:
        (state.criticalErrors.length
          ? `${state.criticalErrors.join('; ')}.`
          : 'No critical events.') + (changes.length ? ` You changed ${changes.join(', ')}.` : ''),
      expected: 'No critical events, and Vt, rate and flow left as set while the cause is found.',
      met: state.criticalErrors.length === 0 && changes.length === 0,
    },
  ]

  const explanation = ventilationCaseExplanation(CASE_ID)
  const unit = ventilationUnitById.get('mechanics-load-and-pressure')!
  const teaching = {
    // The case's own two sentences on the split; its third is about re-running the case.
    split: explanation.split('. ').slice(0, 2).join('. ') + '.',
    cause: [
      resolution.cause,
      resolution.whenAddressed,
      triedOther ? notAddressed(resolution.whenNotAddressed) : '',
    ]
      .filter(Boolean)
      .join(' '),
    // The module's own detail for a hold taken while the patient pulls, and the unit's caveat.
    effort:
      firstHold && !firstHold.interpretable
        ? `The patient was pulling during this occlusion, so it reports alveolar pressure minus their effort rather than the elastic pressure of the respiratory system. ${unit.explanation.split('. ').at(-1)}`
        : null,
  }
  return { rows, teaching }
}

/** The expert path, step by step, for this patient's cause. */
export function expertPath(state: VentilationSimulationState): string[] {
  const treatment: Readonly<Record<string, string>> = {
    secretions:
      'Examine him: coarse breath sounds; secretions are visible in the airway tubing. Suction the airway.',
    bronchospasm:
      'Examine him: diffuse expiratory wheeze with prolonged expiration. Give a bronchodilator, and run the clock at 30× while it takes effect.',
    'hme-or-ett':
      'Inspect the circuit: the HME appears loaded and resistive. Remove the HME (straightening, unblocking or exchanging the tube also clears it).',
  }
  return [
    'Before treating anything, open Tools on the console and run an inspiratory hold. Compare Ppeak with Pplateau.',
    `Read it: “${readingLabel(keyedReading)}”. A large peak-to-plateau gap directs you toward airway or circuit resistance.`,
    treatment[state.branch],
    'Once the peak falls, repeat the hold: Ppeak falls while Pplateau remains stable.',
  ]
}
