import {
  crrtBloodPathIds,
  type CrrtCircuitOverlayId,
  type CrrtCircuitPathId,
} from '@/features/baxter-crrt/content/circuitModel'
import {
  CRRT_FILTRATION_FRACTION_NAME,
  crrtFiltrationFractionStanding,
  crrtFiltrationFractionWorking,
  formatCrrtFiltrationFraction,
} from '@/features/baxter-crrt/content/filtrationFraction'
import { CRRT_NUMBERS } from '@/features/baxter-crrt/content/teachingNumbers'
import { projectFoundationFluidBalance } from '@/features/baxter-crrt/foundationModel'
import {
  calculateCrrtPredictedConsequences,
  type CrrtPrescriptionConstruction,
} from '@/features/baxter-crrt/stagedPrescriptionModel'
import type { ChallengeTask, DebriefRow } from '../../kit/types'

/*
 * Write the CRRT prescription.
 *
 * A patient is on a CRRT prescription that no longer fits. The fellow resets blood flow,
 * replacement, dialysate and fluid removal until one written prescription meets every target at
 * once. Each number on screen comes from the CRRT module's own calculation functions, and a
 * prescription is judged on those results, so any prescription that meets the targets will do.
 *
 * Variant ids go into the page address (`?case=`), so they say nothing about the answer.
 */

export const VARIANT_IDS = ['case-1', 'case-2', 'case-3'] as const
export type Variant = (typeof VARIANT_IDS)[number]

export function variantOf(id: string): Variant {
  return (VARIANT_IDS as readonly string[]).includes(id) ? (id as Variant) : VARIANT_IDS[0]
}

/* ------------------------------------------------------------------ *
 * The settings
 * ------------------------------------------------------------------ */

export const SETTINGS = ['bloodFlow', 'pre', 'post', 'dialysate', 'removal'] as const
export type Setting = (typeof SETTINGS)[number]
export type Prescription = Readonly<Record<Setting, number>>

export interface SettingSpec {
  readonly label: string
  readonly unit: string
  readonly min: number
  readonly max: number
  readonly step: number
}

export const SETTING_SPEC: Readonly<Record<Setting, SettingSpec>> = {
  bloodFlow: { label: 'Blood flow', unit: 'mL/min', min: 100, max: 250, step: 10 },
  pre: { label: 'Pre-filter replacement', unit: 'mL/h', min: 0, max: 3000, step: 50 },
  post: { label: 'Post-filter replacement', unit: 'mL/h', min: 0, max: 3000, step: 50 },
  dialysate: { label: 'Dialysate', unit: 'mL/h', min: 0, max: 3000, step: 50 },
  removal: { label: 'Patient fluid removal', unit: 'mL/h', min: 0, max: 400, step: 10 },
}

/* ------------------------------------------------------------------ *
 * The patients
 * ------------------------------------------------------------------ */

interface Patient {
  readonly weightKg: number
  readonly hematocritPercent: number
  readonly downtimeHours: number
  /** The most the catheter gives before the access pressure alarms. */
  readonly catheterMax: number
  readonly intakeMlHour: number
  readonly urineMlHour: number
  /** Whole-patient balance wanted over 24 hours. */
  readonly netGoalMl: number
  /** This set has no dialysate line. */
  readonly noDialysate: boolean
  readonly start: Prescription
  readonly expert: Prescription
  readonly brief: readonly string[]
}

const PATIENTS: Readonly<Record<Variant, Patient>> = {
  // Filtration fraction binds: CVVH, everything post-filter at a low blood flow.
  'case-1': {
    weightKg: 80,
    hematocritPercent: 36,
    downtimeHours: 2,
    catheterMax: 180,
    intakeMlHour: 65,
    urineMlHour: 20,
    netGoalMl: 0,
    noDialysate: true,
    start: { bloodFlow: 120, pre: 0, post: 2100, dialysate: 0, removal: 50 },
    expert: { bloodFlow: 180, pre: 1950, post: 0, dialysate: 0, removal: 50 },
    brief: [
      'An 80 kg woman with septic AKI is on CRRT. Hematocrit 36%. This set is CVVH, with no dialysate line. The catheter gives up to 180 mL/min before the access pressure alarms.',
      'Drips and feed run at 65 mL/h and she makes 20 mL/h of urine. Expect about 2 hours off the circuit in the next 24. The team wants her fluid balance even.',
    ],
  },
  // Balance binds: counting the intake pushes dose and filtration fraction over together.
  'case-2': {
    weightKg: 80,
    hematocritPercent: 36,
    downtimeHours: 2,
    catheterMax: 120,
    intakeMlHour: 110,
    urineMlHour: 15,
    netGoalMl: -700,
    noDialysate: false,
    start: { bloodFlow: 120, pre: 0, post: 1050, dialysate: 1050, removal: 50 },
    expert: { bloodFlow: 120, pre: 500, post: 500, dialysate: 1000, removal: 140 },
    brief: [
      'An 80 kg man with septic AKI is on CRRT. Hematocrit 36%. This set is CVVHDF. The catheter gives 120 mL/min and no more before the access pressure alarms.',
      'Drips and feed run at 110 mL/h and he makes 15 mL/h of urine. Expect about 2 hours off the circuit in the next 24. He is fluid overloaded on a stable vasopressor dose, and the team wants him 700 mL negative over the day.',
    ],
  },
  // Delivery binds: the running dose looks right and five lost hours take it under.
  'case-3': {
    weightKg: 90,
    hematocritPercent: 36,
    downtimeHours: 5,
    catheterMax: 150,
    intakeMlHour: 95,
    urineMlHour: 15,
    netGoalMl: -400,
    noDialysate: false,
    start: { bloodFlow: 120, pre: 0, post: 1050, dialysate: 1050, removal: 50 },
    expert: { bloodFlow: 150, pre: 500, post: 500, dialysate: 1400, removal: 120 },
    brief: [
      'A 90 kg man with septic AKI is on CRRT. Hematocrit 36%. This set is CVVHDF. The catheter gives up to 150 mL/min before the access pressure alarms.',
      'Drips and feed run at 95 mL/h and he makes 15 mL/h of urine. He goes to CT and then the operating room today, so expect about 5 hours off the circuit in the next 24. The team wants him 400 mL negative over the day.',
    ],
  },
}

export function patientOf(variant: Variant): Patient {
  return PATIENTS[variant]
}

/* ------------------------------------------------------------------ *
 * What a prescription works out to
 * ------------------------------------------------------------------ */

const WINDOW_HOURS = 24
/** The delivered-dose range the module teaches (`dose-delivered`, 20–25 mL/kg/h). */
const DOSE_LOW = 20
const DOSE_HIGH = 25
export const NET_TOLERANCE_ML = 200

export function overlayOf(p: Prescription): CrrtCircuitOverlayId {
  const replacement = p.pre + p.post
  if (p.dialysate > 0) return replacement > 0 ? 'cvvhdf' : 'cvvhd'
  if (replacement === 0) return 'scuf'
  return p.pre >= p.post ? 'cvvh-pre' : 'cvvh-post'
}

/** The lines on the circuit drawing that carry fluid on this prescription. */
export function pathsOf(p: Prescription): readonly CrrtCircuitPathId[] {
  return [
    ...crrtBloodPathIds,
    'filter-fluid-side',
    'effluent-line',
    ...(p.pre > 0 ? (['pre-filter-replacement'] as const) : []),
    ...(p.post > 0 ? (['post-filter-replacement'] as const) : []),
    ...(p.dialysate > 0 ? (['dialysate-supply'] as const) : []),
  ]
}

function construction(patient: Patient, p: Prescription): CrrtPrescriptionConstruction {
  return {
    modalityViewId: overlayOf(p),
    simulatedWeightKg: patient.weightKg,
    hematocritPercent: patient.hematocritPercent,
    bloodFlowMlPerMinute: p.bloodFlow,
    preBloodPumpMlPerHour: 0,
    dialysateMlPerHour: p.dialysate,
    preReplacementMlPerHour: p.pre,
    postReplacementMlPerHour: p.post,
    patientFluidRemovalMlPerHour: p.removal,
    makeupMlPerHour: 0,
    treatmentWindowHours: WINDOW_HOURS,
    downtimeHours: patient.downtimeHours,
    anticoagulationConcept: 'none',
  }
}

export interface Results {
  readonly effluent: number
  readonly prescribedDose: number
  readonly deliveredDose: number
  readonly fraction: number
  readonly fractionWorking: string
  readonly netMl: number
  readonly removedMl: number
  readonly bloodFlow: number
}

export function resultsOf(variant: Variant, p: Prescription): Results {
  const patient = PATIENTS[variant]
  const entered = construction(patient, p)
  const { intensity, filtrationBurden } = calculateCrrtPredictedConsequences(entered)
  const balance = projectFoundationFluidBalance(entered, patient.intakeMlHour, patient.urineMlHour)
  const ff = filtrationBurden.filtrationFraction
  if (!ff || !balance) throw new Error('write-the-prescription: a result is missing')
  return {
    effluent: intensity.prescribedEffluentRateMlPerHour,
    prescribedDose: intensity.prescribedDoseMlPerKgHour,
    deliveredDose: intensity.deliveredDoseMlPerKgHour,
    fraction: ff.fraction,
    fractionWorking: crrtFiltrationFractionWorking(ff),
    netMl: balance.netBalanceMl,
    removedMl: balance.totals.machinePatientFluidRemovalMl,
    bloodFlow: p.bloodFlow,
  }
}

/* ------------------------------------------------------------------ *
 * Targets
 * ------------------------------------------------------------------ */

export const TARGETS = ['dose', 'fraction', 'net', 'catheter'] as const
export type Target = (typeof TARGETS)[number]

export const TARGET_LABEL: Readonly<Record<Target, string>> = {
  dose: 'Delivered dose',
  fraction: CRRT_FILTRATION_FRACTION_NAME,
  net: 'Fluid balance over 24 h',
  catheter: 'Blood flow',
}

export function formatNet(ml: number): string {
  const rounded = Math.round(ml)
  const size = Math.abs(rounded).toLocaleString('en-US')
  return rounded === 0 ? 'even' : `${rounded < 0 ? '−' : '+'}${size} mL`
}

export function targetText(variant: Variant, target: Target): string {
  const patient = PATIENTS[variant]
  if (target === 'dose') return CRRT_NUMBERS.value('dose-delivered')
  if (target === 'fraction') return `under ${CRRT_NUMBERS.value('filtration-fraction-ceiling')}`
  if (target === 'net') return `${formatNet(patient.netGoalMl)}, within ${NET_TOLERANCE_ML} mL`
  return `no more than ${patient.catheterMax} mL/min`
}

export function resultText(target: Target, r: Results): string {
  if (target === 'dose') return `${r.deliveredDose.toFixed(1)} mL/kg/h`
  if (target === 'fraction') return formatCrrtFiltrationFraction(r.fraction)
  if (target === 'net') return formatNet(r.netMl)
  return `${r.bloodFlow} mL/min`
}

export function meets(variant: Variant, target: Target, r: Results): boolean {
  const patient = PATIENTS[variant]
  if (target === 'dose') return r.deliveredDose >= DOSE_LOW && r.deliveredDose <= DOSE_HIGH
  if (target === 'fraction')
    return crrtFiltrationFractionStanding(r.fraction).standing !== 'above-both'
  if (target === 'net') return Math.abs(r.netMl - patient.netGoalMl) <= NET_TOLERANCE_ML
  return r.bloodFlow <= patient.catheterMax
}

export function missed(variant: Variant, p: Prescription): readonly Target[] {
  const results = resultsOf(variant, p)
  return TARGETS.filter((target) => !meets(variant, target, results))
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

export interface OrderState {
  readonly variant: Variant
  readonly draft: Prescription
  /** Every prescription written, first to last. */
  readonly written: readonly Prescription[]
}

export type OrderAction =
  | { readonly type: 'SET'; readonly setting: Setting; readonly value: number }
  | { readonly type: 'WRITE' }

export function orderStart(variant: Variant): OrderState {
  return { variant, draft: PATIENTS[variant].start, written: [] }
}

export function orderComplete({ variant, written }: OrderState): boolean {
  const last = written[written.length - 1]
  return last !== undefined && missed(variant, last).length === 0
}

export function samePrescription(a: Prescription, b: Prescription): boolean {
  return SETTINGS.every((id) => a[id] === b[id])
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  // A written prescription that meets every target ends the run; nothing afterwards changes it.
  if (orderComplete(state)) return state
  if (action.type === 'SET') {
    const { min, max } = SETTING_SPEC[action.setting]
    if (!Number.isFinite(action.value)) return state
    if (action.setting === 'dialysate' && PATIENTS[state.variant].noDialysate) return state
    const value = Math.min(max, Math.max(min, Math.round(action.value)))
    return { ...state, draft: { ...state.draft, [action.setting]: value } }
  }
  const last = state.written[state.written.length - 1] ?? PATIENTS[state.variant].start
  // Writing the prescription already running changes nothing.
  if (samePrescription(last, state.draft)) return state
  return { ...state, written: [...state.written, state.draft] }
}

export function orderTasks({ variant, written }: OrderState): readonly ChallengeTask[] {
  const last = written[written.length - 1]
  const results = last ? resultsOf(variant, last) : null
  const done = (target: Target) => results !== null && meets(variant, target, results)
  return [
    {
      id: 'dose',
      label: `Deliver ${targetText(variant, 'dose')}`,
      done: done('dose'),
      detail: 'The dose received over 24 hours, with the hours off the circuit counted.',
    },
    {
      id: 'fraction',
      label: `Keep the filtration fraction ${targetText(variant, 'fraction')}`,
      done: done('fraction'),
      detail: 'Fluid across the membrane over plasma flow plus pre-filter fluid.',
    },
    {
      id: 'net',
      label: `Finish the day ${dayGoal(variant)}`,
      done: done('net'),
      detail: `Whole-patient balance, within ${NET_TOLERANCE_ML} mL.`,
    },
    {
      id: 'catheter',
      label: `Stay within the catheter: ${targetText(variant, 'catheter')}`,
      done: done('catheter'),
    },
  ]
}

function dayGoal(variant: Variant): string {
  const goal = PATIENTS[variant].netGoalMl
  return goal === 0 ? 'with an even balance' : `${Math.abs(goal)} mL negative`
}

/** What the last written prescription still misses, and where to look. */
export function orderNote(state: OrderState): string {
  const { variant, written } = state
  const last = written[written.length - 1]
  if (!last) return ''
  const r = resultsOf(variant, last)
  const patient = PATIENTS[variant]
  const lines: string[] = []
  for (const target of missed(variant, last)) {
    if (target === 'dose')
      lines.push(
        `Delivered dose works out at ${resultText('dose', r)}, ${r.deliveredDose < DOSE_LOW ? 'below' : 'above'} the range. Everything that leaves as effluent counts toward it, including the fluid you remove.`,
      )
    if (target === 'fraction')
      lines.push(
        `Filtration fraction works out at ${resultText('fraction', r)}. Look at its two halves: ${r.fractionWorking}.`,
      )
    if (target === 'net')
      lines.push(
        `The day would end ${formatNet(r.netMl)}. The machine takes ${Math.round(r.removedMl).toLocaleString('en-US')} mL in the hours it runs. Set that beside everything else going in and out over 24 hours.`,
      )
    if (target === 'catheter')
      lines.push(
        `The catheter will not give ${last.bloodFlow} mL/min. The access pressure alarms above ${patient.catheterMax}.`,
      )
  }
  return lines.join(' ')
}

/* ------------------------------------------------------------------ *
 * Debrief and expert path
 * ------------------------------------------------------------------ */

export function orderRows(state: OrderState): readonly DebriefRow[] {
  const { variant, written } = state
  const first = written[0]
  const last = written[written.length - 1]
  if (!first || !last) return []
  const firstResults = resultsOf(variant, first)
  const lastResults = resultsOf(variant, last)
  const rows = TARGETS.map((target): DebriefRow => {
    const met = meets(variant, target, firstResults)
    const final = resultText(target, lastResults)
    return {
      label: TARGET_LABEL[target],
      yours: met ? final : `${resultText(target, firstResults)} at first, then ${final}`,
      expected: `${targetText(variant, target)}, in the first prescription written`,
      met,
    }
  })
  return [
    ...rows,
    {
      label: 'Prescriptions written',
      yours: `${written.length}`,
      expected: 'one, with all four targets checked before it is written',
      met: written.length === 1,
    },
  ]
}

export function prescriptionText(p: Prescription): string {
  return SETTINGS.map((id) => `${SETTING_SPEC[id].label} ${p[id]} ${SETTING_SPEC[id].unit}`).join(
    ', ',
  )
}

export interface TeachingParagraph {
  readonly lead: string
  readonly text: string
}

export function orderTeaching(variant: Variant): readonly TeachingParagraph[] {
  const patient = PATIENTS[variant]
  const start = resultsOf(variant, patient.start)
  const expert = resultsOf(variant, patient.expert)
  const ff = (r: Results) => formatCrrtFiltrationFraction(r.fraction)
  const dose = (value: number) => value.toFixed(1)
  if (variant === 'case-1')
    return [
      {
        lead: 'What held this one back.',
        text: `The filtration fraction. The dose and the balance were already where they should be, and the fraction was ${ff(start)}. All the replacement went in after the filter, so all of that water came out of slow, concentrated blood inside the fibers.`,
      },
      {
        lead: 'Two levers, both needed.',
        text: `Above the ceiling you raise blood flow or move replacement before the filter. Raising the flow to 180 alone leaves ${ff(resultsOf(variant, { ...patient.start, bloodFlow: 180 }))}. Moving the replacement alone leaves ${ff(resultsOf(variant, { ...patient.start, pre: patient.start.post, post: 0 }))}. Together they reach ${ff(expert)}.`,
      },
      {
        lead: 'The cost of pre-filter fluid.',
        text: 'It dilutes the blood the filter sees, so each liter of effluent clears a little less. The dose shown counts volume and does not show that loss.',
      },
      {
        lead: 'Cutting the dose instead.',
        text: `Less replacement also lowers the fraction. It works only until the delivered dose falls under ${CRRT_NUMBERS.value('dose-delivered')}.`,
      },
    ]
  if (variant === 'case-2')
    return [
      {
        lead: 'What held this one back.',
        text: `The fluid balance. He takes in ${patient.intakeMlHour} mL/h and makes ${patient.urineMlHour} mL/h of urine, so he gains ${((patient.intakeMlHour - patient.urineMlHour) * WINDOW_HOURS).toLocaleString('en-US')} mL a day before the machine removes anything. At 50 mL/h of removal he would have finished ${formatNet(start.netMl)}.`,
      },
      {
        lead: 'Counting it.',
        text: `Net removal has to cover that gain and the 700 mL on top, and the machine has ${WINDOW_HOURS - patient.downtimeHours} hours to do it, because intake continues while the circuit is off. That is about ${Math.round(((patient.intakeMlHour - patient.urineMlHour) * WINDOW_HOURS - patient.netGoalMl) / (WINDOW_HOURS - patient.downtimeHours))} mL/h. Dividing 700 mL by 24 hours leaves the intake out.`,
      },
      {
        lead: 'What that breaks.',
        text: `Removed fluid is effluent and it crosses the membrane. Raising removal alone takes the delivered dose to ${dose(resultsOf(variant, { ...patient.start, removal: 140 }).deliveredDose)} mL/kg/h and the filtration fraction to ${ff(resultsOf(variant, { ...patient.start, removal: 140 }))}. The catheter has no more blood flow to give, so replacement moves before the filter and the other flows come down a little. A dose of ${CRRT_NUMBERS.value('dose-trial-high')} gave no benefit in the ATN and RENAL trials and brought more hypophosphatemia and hypotension.`,
      },
      {
        lead: 'At the bedside.',
        text: 'A removal rate is a plan. When it exceeds the patient’s plasma refill and cardiovascular reserve, reducing or pausing it may improve tolerance. Reassess, and recount the balance when the intake changes.',
      },
    ]
  return [
    {
      lead: 'What held this one back.',
      text: `Lost time. The running dose was ${dose(start.prescribedDose)} mL/kg/h, which looks right. With ${patient.downtimeHours} of 24 hours off the circuit he would have received ${dose(start.deliveredDose)}. The dose that counts is the one delivered.`,
    },
    {
      lead: 'Prescribe for the hours it runs.',
      text: `The expert prescription runs at ${dose(expert.prescribedDose)} mL/kg/h to deliver ${dose(expert.deliveredDose)}. The usual range to prescribe is ${CRRT_NUMBERS.value('dose-prescribed')}, to cover the hours the circuit is down.`,
    },
    {
      lead: 'Where to add it.',
      text: `Dialysate raises the effluent without crossing into the blood, so it leaves the filtration fraction alone. The same dose added as post-filter replacement pushes the fraction up. Removal does too: raising it to 120 mL/h on the old settings gave ${ff(resultsOf(variant, { ...patient.start, removal: 120 }))}.`,
    },
    {
      lead: 'Fluid removal stops with the circuit.',
      text: `Intake runs for 24 hours and removal for ${WINDOW_HOURS - patient.downtimeHours}, so the hourly removal has to be higher than the daily figure suggests. After the trip, check the delivered dose and the balance against what was planned.`,
    },
  ]
}

export function expertPath(variant: Variant): readonly string[] {
  const patient = PATIENTS[variant]
  const r = resultsOf(variant, patient.expert)
  const gain = (patient.intakeMlHour - patient.urineMlHour) * WINDOW_HOURS
  const hours = WINDOW_HOURS - patient.downtimeHours
  const set = (id: Setting) =>
    `${SETTING_SPEC[id].label} ${patient.expert[id]} ${SETTING_SPEC[id].unit}`
  return [
    `Start with removal. Intake less urine is ${gain.toLocaleString('en-US')} mL over the day, and the goal is ${formatNet(patient.netGoalMl)}. Over ${hours} running hours that takes about ${Math.round((gain - patient.netGoalMl) / hours)} mL/h. Set ${set('removal')}.`,
    `Set the blood flow the catheter allows: ${set('bloodFlow')}.`,
    `Fill in the dose with the other flows: ${set('pre')}, ${set('post')}, ${set('dialysate')}. Delivered dose is ${resultText('dose', r)}.`,
    `Check the filtration fraction (${resultText('fraction', r)}) and the balance (${resultText('net', r)}), then press Write the prescription.`,
    'This is one answer. Any prescription that meets all four targets will do.',
  ]
}
