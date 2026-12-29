import {
  EFFORT_DETECTION_FLOOR_CMH2O,
  createInitialSimulationState,
  isCaseResolved,
  type MechanicalVentilationSettings,
  type VentilationCaseDefinition,
  type VentilationSimulationState,
  type WaveformSample,
} from '@/features/mechanical-ventilation/engine'
import { completedBreath } from '@/features/mechanical-ventilation/engine/teachingBreath'
import type { BreathStopId } from '@/features/mechanical-ventilation/content/breathSpine'
import { ventilationCaseExplanation } from '@/features/mechanical-ventilation/content/caseTeaching'
import { ventilationUnitById } from '@/features/mechanical-ventilation/content/learningCurriculum'
import { mechanicalVentilationCaseById } from '@/features/mechanical-ventilation/content/runtimeCases'
import { ventilationLocationItemByUnit } from '@/features/mechanical-ventilation/content/stageItems'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import { DEVICE_ID } from '../peak-pressure-alarm/host'

/*
 * Breath out of step: three of the module's pressure-support cases, one per place on the breath.
 *
 *   weaning        MV-07  weak effort, missed triggers        → the trigger      → Flow trigger
 *   after-surgery  MV-09  premature cycling                   → cycling          → ETS
 *   pneumonia      MV-11  slow pressurization                 → inspiration      → P-ramp
 *
 * Each resolves on one console setting by the case's own rule (`isCaseResolved`), and none has a
 * random branch. MV-10 (delayed cycling) was left out: its rule needs ETS 40–60 % *and* ΔPsupport
 * 14 or less, so no single setting fixes it. MV-07 and MV-11 carry the module's own keyed stop
 * (`ventilationLocationItems`); MV-09 has none there and is keyed here at cycling, which is what
 * its mechanism label says ("Ventilator cycles before neural inspiration ends").
 */

export type StepVariant = 'weaning' | 'after-surgery' | 'pneumonia'
type Control = 'triggerThreshold' | 'etsPercent' | 'pRampMs'

type Patient = {
  readonly caseId: string
  readonly he: 'he' | 'she'
  readonly his: 'his' | 'her'
  readonly control: Control
  readonly accepted: readonly [number, number]
  readonly keyedStop: BreathStopId
  /** What the learner reads when the cursor lands somewhere else. */
  readonly rationales: Readonly<Record<BreathStopId, string>>
  /** Why that place, for the debrief. */
  readonly located: string
  /** The path an expert takes, for "Show me the expert path". */
  readonly path: readonly string[]
}

const definitionOf = (caseId: string): VentilationCaseDefinition =>
  mechanicalVentilationCaseById.get(caseId)!

/** The module's "where on the breath?" item for a unit: its choices carry a rationale per stop. */
function moduleRationales(unitId: string) {
  const item = ventilationLocationItemByUnit.get(unitId)!
  const byStop = (stop: BreathStopId) =>
    item.item.choices.find((choice) => choice.id === `stop-${stop}`)!
  return {
    rationales: {
      trigger: byStop('trigger').rationale,
      inspiration: byStop('inspiration').rationale,
      cycling: byStop('cycling').rationale,
      expiration: byStop('expiration').rationale,
    },
    located: item.item.explanation,
    label: (stop: BreathStopId) => byStop(stop).label,
  }
}

const triggerItem = moduleRationales('triggering-and-cycling') // keyed on MV-07
const deliveryItem = moduleRationales('dyssynchrony-mechanisms') // keyed on MV-11
const cyclingExample = ventilationUnitById.get('triggering-and-cycling')!.example

/** "At the switch — cycling to expiration": the module's own words for each stop. */
export const stopLabel = triggerItem.label

const settingWords: Readonly<Record<Control, { label: string; unit: string }>> = {
  triggerThreshold: { label: 'Flow trigger', unit: 'l/min' },
  etsPercent: { label: 'ETS', unit: '%' },
  pRampMs: { label: 'P-ramp', unit: 'ms' },
}

const live = 'Back to live breathing, and watch five breaths in step.'

export const patients: Readonly<Record<StepVariant, Patient>> = {
  weaning: {
    caseId: 'MV-07',
    he: 'he',
    his: 'his',
    control: 'triggerThreshold',
    // The case's own range ("Flow trigger 1-2 L/min improves capture"); 2.5 still misses efforts
    // and 0.5 triggers breaths with no effort, and the case rule fails both.
    accepted: [1, 2],
    keyedStop: 'trigger',
    rationales: triggerItem.rationales,
    located: triggerItem.located,
    path: [
      'Freeze the last breath. Between the delivered breaths his effort trace dips with no breath following: put the cursor on one of those efforts and use it. That is the trigger.',
      `Name it: “${mechanismLabel('MV-07')}”. Expiratory flow otherwise reaches zero, arguing against major hyperinflation.`,
      'On the Controls screen, set Flow trigger to 1–2 l/min: make the trigger more sensitive in small steps while watching for autotriggering.',
      live,
    ],
  },
  'after-surgery': {
    caseId: 'MV-09',
    he: 'she',
    his: 'her',
    control: 'etsPercent',
    accepted: [15, 25],
    keyedStop: 'cycling',
    rationales: {
      trigger: cyclingExample.reasoning[0],
      inspiration:
        'During the push she pulls and the ventilator pushes with her. Look at the moment the push stops.',
      cycling: cyclingExample.reasoning[1],
      expiration:
        'Here she is not pulling and the ventilator is not pushing: they agree. Look at the moment the push stops.',
    },
    located: `${cyclingExample.situation} ${cyclingExample.reasoning[1]} ${cyclingExample.reasoning[2]}`,
    path: [
      'Freeze the last breath. Put the cursor just after the push ends, where her effort trace is still pulling, and use it. That is cycling.',
      `Name it: “${mechanismLabel('MV-09')}”.`,
      'On the Controls screen, set ETS to 15–25 %: lower the flow-cycle threshold to cycle later.',
      live,
    ],
  },
  pneumonia: {
    caseId: 'MV-11',
    he: 'he',
    his: 'his',
    control: 'pRampMs',
    // The case's educational target rise time ("70–120 ms").
    accepted: [70, 120],
    keyedStop: 'inspiration',
    rationales: deliveryItem.rationales,
    located: deliveryItem.located,
    path: [
      'Freeze the last breath. Put the cursor early in the push, where he is pulling hard and the pressure is still climbing, and use it. That is inspiration.',
      `Name it: “${mechanismLabel('MV-11')}”.`,
      'On the Controls screen, set P-ramp to 70–120 ms: shorten rise time from the very slow baseline in measured steps, and stop at a middle setting that reduces effort without overshoot.',
      live,
    ],
  },
}

export function stepStart(variant: StepVariant): VentilationSimulationState {
  return {
    ...createInitialSimulationState(patients[variant].caseId, 'practice', 1, DEVICE_ID),
    paused: false,
  }
}

/** The brief, read off the opening state; the counted rate and the breathlessness are the case's. */
export function stepBrief(variant: StepVariant, state: VentilationSimulationState): string[] {
  const settings = state.ventilator.settings
  const blood = state.patient.hemodynamics
  const support =
    settings.mode === 'pressure-support'
      ? `ΔPsupport ${settings.pressureSupportCmH2O} cmH₂O, PEEP/CPAP ${settings.peepCmH2O} cmH₂O, ETS ${settings.etsPercent} %, P-ramp ${settings.pRampMs} ms, Flow trigger ${triggerValue(settings)} l/min`
      : ''
  const dyspnea = Math.round(state.patient.human.dyspneaScore)
  const vitals = `HR ${Math.round(blood.heartRatePerMin)}, BP ${Math.round(blood.systolicMmHg)}/${Math.round(blood.diastolicMmHg)}, SpO₂ ${Math.round(state.patient.gasExchange.spo2Percent)}%.`
  const lines: Readonly<Record<StepVariant, string>> = {
    weaning: `At the bedside you count ${Math.round(state.measurements.observedPatientRatePerMin)} breaths a minute. ${vitals}`,
    'after-surgery': `She rates her breathlessness ${dyspnea}/10. ${vitals}`,
    pneumonia: `He rates his breathlessness ${dyspnea}/10. ${vitals}`,
  }
  return [
    `${definitionOf(patients[variant].caseId).patientDescription} Settings: ${support}.`,
    lines[variant],
  ]
}

/* ------------------------------------------------------------------------------------------------
 * Where on the breath: the stop a sample on the frozen breath sits at
 * ---------------------------------------------------------------------------------------------- */

const pulling = (sample: WaveformSample) => sample.pmusCmH2O <= -EFFORT_DETECTION_FLOOR_CMH2O

/**
 * The place on the breath a cursor position names, read from the machine phase and the effort
 * trace together (effort counted from the engine's own detection floor):
 *
 *  - the onset sample is the trigger;
 *  - inspiration with the patient pulling is the push; inspiration after the effort has ended is
 *    the machine still inflating past it — cycling;
 *  - expiration with the patient still pulling, unbroken since the push, is the push that ended too
 *    soon — cycling; a fresh effort in expiration is one the machine has not answered — the trigger;
 *  - expiration with no effort is emptying.
 */
export function stopAt(breath: readonly WaveformSample[], index: number): BreathStopId {
  const sample = breath[index]
  if (index === 0 || sample.triggered) return 'trigger'
  if (sample.phase === 'inspiration') {
    if (pulling(sample)) return 'inspiration'
    return breath.slice(0, index).some(pulling) ? 'cycling' : 'inspiration'
  }
  if (!pulling(sample)) return 'expiration'
  const cycling = breath.findIndex((item) => item.phase === 'expiration')
  return cycling > 0 && breath.slice(cycling - 1, index + 1).every(pulling) ? 'cycling' : 'trigger'
}

/* ------------------------------------------------------------------------------------------------
 * Naming it: the module's own mechanism labels, from the cases that share these stops
 * ---------------------------------------------------------------------------------------------- */

function mechanismLabel(caseId: string): string {
  const definition = definitionOf(caseId)
  return definition.mechanismOptions.find((option) => option.id === definition.correctMechanismId)!
    .label
}

export const names = ['MV-05', 'MV-09', 'MV-02', 'MV-07', 'MV-10', 'MV-11'].map((caseId) => ({
  id: caseId,
  label: mechanismLabel(caseId),
}))

/**
 * The names offered for a patient. On pressure support a slow rise is flow below demand, so for the
 * pneumonia patient "flow below demand" (MV-05) would be a second right answer: it is left out.
 */
export const namesFor = (variant: StepVariant) =>
  variant === 'pneumonia' ? names.filter((name) => name.id !== 'MV-05') : names
export const nameLabel = (id: string | null) =>
  names.find((name) => name.id === id)?.label ?? 'none'

/* ------------------------------------------------------------------------------------------------
 * The run
 * ---------------------------------------------------------------------------------------------- */

export type UsedInterval = { readonly stop: BreathStopId; readonly secondsIntoBreath: number }

export type StepRun = {
  readonly opening: MechanicalVentilationSettings
  /** Every captured interval the learner used, in order. */
  readonly intervals: readonly UsedInterval[]
  readonly name: string | null
  /** Breath onsets seen since the challenge opened, and the last sample time counted. */
  readonly breaths: number
  readonly lastSampleTime: number
  /** The breath count at the first setting change. */
  readonly firstChange: number | null
  /** The breath count when the case first met its rule, and when it last came back into it. */
  readonly firstInStep: number | null
  readonly inStepSince: number | null
}

/** How many breaths in step finish the challenge. */
export const BREATHS_IN_STEP = 5

export function emptyRun(state: VentilationSimulationState): StepRun {
  return {
    opening: state.ventilator.settings,
    intervals: [],
    name: null,
    breaths: 0,
    lastSampleTime: state.waveforms.at(-1)?.time ?? state.simulationTime,
    firstChange: null,
    firstInStep: null,
    inStepSince: null,
  }
}

function triggerValue(settings: MechanicalVentilationSettings): number {
  return settings.trigger.type === 'flow'
    ? settings.trigger.thresholdLMin
    : settings.trigger.thresholdCmH2O
}

function controlValue(settings: MechanicalVentilationSettings, control: Control): number | null {
  if (control === 'triggerThreshold') return triggerValue(settings)
  return settings.mode === 'pressure-support' ? settings[control] : null
}

/** What changed on the console, in its own labels. */
export function settingChanges(
  opening: MechanicalVentilationSettings,
  now: MechanicalVentilationSettings,
): string[] {
  if (opening.deviceMode !== now.deviceMode) return ['the mode']
  const rows: [string, number | null, number | null, string][] = [
    ['Oxygen', opening.oxygenPercent, now.oxygenPercent, '%'],
    ['PEEP/CPAP', opening.peepCmH2O, now.peepCmH2O, 'cmH₂O'],
    ['Flow trigger', triggerValue(opening), triggerValue(now), 'l/min'],
  ]
  if (opening.mode === 'pressure-support' && now.mode === 'pressure-support')
    rows.push(
      ['ΔPsupport', opening.pressureSupportCmH2O, now.pressureSupportCmH2O, 'cmH₂O'],
      ['P-ramp', opening.pRampMs, now.pRampMs, 'ms'],
      ['ETS', opening.etsPercent, now.etsPercent, '%'],
      ['TI max', opening.tiMaxSeconds, now.tiMaxSeconds, 's'],
    )
  return rows
    .filter(([, before, after]) => before !== after)
    .map(([label, before, after, unit]) => `${label} ${before} → ${after} ${unit}`)
}

function inStepNow(variant: StepVariant, state: VentilationSimulationState): boolean {
  return (
    isCaseResolved(state, definitionOf(patients[variant].caseId)) &&
    state.criticalErrors.length === 0
  )
}

/** Called after every change of state: counts breaths and notes when the patient came into step. */
export function observeStep(
  variant: StepVariant,
  run: StepRun,
  state: VentilationSimulationState,
): StepRun {
  const samples = state.waveforms
  let breaths = run.breaths
  for (let index = 1; index < samples.length; index += 1)
    if (
      samples[index].time > run.lastSampleTime &&
      samples[index].phase === 'inspiration' &&
      samples[index - 1].phase === 'expiration'
    )
      breaths += 1
  const lastSampleTime = samples.at(-1)?.time ?? run.lastSampleTime
  const changed = settingChanges(run.opening, state.ventilator.settings).length > 0
  const inStep = inStepNow(variant, state)
  const next: StepRun = {
    ...run,
    breaths,
    lastSampleTime: Math.max(lastSampleTime, run.lastSampleTime),
    firstChange: run.firstChange ?? (changed ? breaths : null),
    firstInStep: run.firstInStep ?? (inStep ? breaths : null),
    inStepSince: inStep ? (run.inStepSince ?? breaths) : null,
  }
  const same =
    next.breaths === run.breaths &&
    next.lastSampleTime === run.lastSampleTime &&
    next.firstChange === run.firstChange &&
    next.firstInStep === run.firstInStep &&
    next.inStepSince === run.inStepSince
  return same ? run : next
}

/**
 * The learner pressed "Use this captured interval" on the frozen breath. Nothing is recorded until
 * they have moved the cursor: the figure opens it mid-push, and that is not their reading.
 */
export function readInterval(
  variant: StepVariant,
  run: StepRun,
  frozen: readonly WaveformSample[],
  sample: WaveformSample,
  moved: boolean,
): { run: StepRun; note: string } {
  const patient = patients[variant]
  if (!moved)
    return { run, note: 'Move the cursor to the moment they part first, then use the interval.' }
  const breath = completedBreath(frozen)
  const index = breath.indexOf(sample)
  if (index < 0) return { run, note: 'Freeze a fresh breath and try again.' }
  const stop = stopAt(breath, index)
  const used: UsedInterval = { stop, secondsIntoBreath: sample.time - breath[0].time }
  return {
    run: { ...run, intervals: [...run.intervals, used] },
    note:
      stop === patient.keyedStop
        ? `That is where they part: ${stopLabel(stop).toLowerCase()}.`
        : patient.rationales[stop],
  }
}

/* ------------------------------------------------------------------------------------------------
 * Tasks and debrief
 * ---------------------------------------------------------------------------------------------- */

export function stepTasks(
  variant: StepVariant,
  state: VentilationSimulationState,
  run: StepRun,
): ChallengeTask[] {
  const patient = patients[variant]
  const located = run.intervals.some((interval) => interval.stop === patient.keyedStop)
  return [
    {
      id: 'locate',
      label: `Find where ${patient.he} and the ventilator part.`,
      detail: `Freeze the last breath (beside the console): ${patient.his} effort is drawn under the traces on the Monitoring screen. Move the cursor there, then press Use this captured interval.`,
      done: located,
    },
    {
      id: 'name',
      label: 'Name what you found.',
      detail: 'The choices appear beside the console once you have found it.',
      done: run.name !== null,
    },
    {
      id: 'fix',
      label: `Change one setting on the console so the ventilator follows ${patient.his} breathing.`,
      detail: 'Controls screen.',
      done: inStepNow(variant, state),
    },
    {
      id: 'hold',
      label: `Watch ${BREATHS_IN_STEP} breaths in step.`,
      detail: 'Back to live breathing, and leave it running.',
      done: run.inStepSince !== null && run.breaths - run.inStepSince >= BREATHS_IN_STEP,
    },
  ]
}

export function stepDebrief(variant: StepVariant, state: VentilationSimulationState, run: StepRun) {
  const patient = patients[variant]
  const words = settingWords[patient.control]
  const value = controlValue(state.ventilator.settings, patient.control)
  const [low, high] = patient.accepted
  const inRange = value !== null && value >= low && value <= high
  const changes = settingChanges(run.opening, state.ventilator.settings)
  const first = run.intervals[0] ?? null
  const held = run.inStepSince === null ? 0 : run.breaths - run.inStepSince
  const afterChange =
    run.firstInStep === null
      ? 0
      : Math.max(0, run.firstInStep - (run.firstChange ?? run.firstInStep))

  const rows: DebriefRow[] = [
    {
      label: 'Where on the breath',
      yours: first
        ? `${stopLabel(first.stop)}, ${first.secondsIntoBreath.toFixed(2)} s into the breath` +
          (run.intervals.length > 1 ? ` (the first of ${run.intervals.length} tries).` : '.')
        : 'No interval used.',
      expected: `${stopLabel(patient.keyedStop)}.`,
      met: first?.stop === patient.keyedStop,
    },
    {
      label: 'What it is',
      yours: run.name ? `“${nameLabel(run.name)}”.` : 'Not named.',
      expected: `“${nameLabel(patient.caseId)}”.`,
      met: run.name === patient.caseId,
    },
    {
      label: 'The setting',
      yours: changes.length ? `${changes.join('; ')}.` : 'No setting changed.',
      expected: `${words.label} ${low}–${high} ${words.unit}.`,
      met: inRange && inStepNow(variant, state),
    },
    {
      label: 'In step',
      yours:
        run.firstInStep === null
          ? 'Not in step by the end.'
          : `${afterChange === 0 ? 'In step from your first change' : `In step ${afterChange} breaths after your first change`}; ${held} breaths in step at the end` +
            (state.criticalErrors.length ? `; ${state.criticalErrors.join('; ')}.` : '.'),
      expected: `${BREATHS_IN_STEP} breaths in step after the change, with no critical events.`,
      met: held >= BREATHS_IN_STEP && state.criticalErrors.length === 0,
    },
  ]

  return {
    rows,
    teaching: {
      located: patient.located,
      setting: ventilationCaseExplanation(patient.caseId),
    },
  }
}
