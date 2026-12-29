import {
  createInitialSimulationState,
  ecmoSimulationReducer,
  type EcmoSimulationState,
  type SimulationAction,
} from '@/features/cardiohelp-ecmo/engine'
import {
  ECMO_DIFFERENTIAL_HYPOXEMIA_CAUSES,
  ECMO_NUMBERS,
} from '@/features/cardiohelp-ecmo/content/teachingNumbers'
import type { ChallengeTask, DebriefRow } from '../../kit/types'

/*
 * Two arterial lines.
 *
 * Femoral VA ECMO with an oximeter that has fallen and lost its trace. The fellow decides where to
 * sample, sets the right radial against the femoral line and the oxygenator, makes the change that
 * fits, and repeats the gas where it counts. Every reading is the ECMO module's own engine; this
 * file keeps the record of what was sampled and changed, and when.
 *
 * Variant ids go into the page address (`?case=`), so they say nothing about the answer.
 */

export const VARIANTS = ['case-1', 'case-2', 'case-3'] as const
export type Variant = (typeof VARIANTS)[number]

export function variantOf(id: string): Variant {
  return (VARIANTS as readonly string[]).includes(id) ? (id as Variant) : VARIANTS[0]
}

/** What fixes each patient. */
export type Cause = 'lungs' | 'gas-supply' | 'sweep'
export const causeOf: Readonly<Record<Variant, Cause>> = {
  'case-1': 'lungs',
  'case-2': 'gas-supply',
  'case-3': 'sweep',
}

export const scenarioOf: Readonly<Record<Variant, string>> = {
  'case-1': 'va-clinical-differential-hypoxemia',
  'case-2': 'va-gas-source-interruption',
  'case-3': 'va-acute-hypercapnia',
}

/**
 * Seconds the module's clock has run before the fellow arrives. The gas supply fails five seconds
 * into that lesson; by forty the readings have settled at their lowest. The hypercapnia lesson opens at
 * a PaCO₂ of 68 and settles at 62 within five seconds, before anything is done; the fellow arrives
 * after that, so the only later change is the one they make.
 */
const LEAD_IN: Readonly<Record<Variant, number>> = { 'case-1': 5, 'case-2': 40, 'case-3': 5 }

/* ------------------------------------------------------------------ *
 * Sampling
 * ------------------------------------------------------------------ */

export const SITES = ['right-radial', 'femoral', 'post-oxygenator'] as const
export type Site = (typeof SITES)[number]
export const siteLabels: Readonly<Record<Site, string>> = {
  'right-radial': 'Right radial',
  femoral: 'Femoral',
  'post-oxygenator': 'Post-oxygenator',
}

export interface Sample {
  readonly site: Site
  /** Seconds since the fellow arrived. */
  readonly atSeconds: number
  readonly sao2: number
  /** The right radial is run as a full gas; the other two are run for saturation. */
  readonly paco2: number | null
  readonly ph: number | null
}

export function readSite(sim: EcmoSimulationState, site: Site): Omit<Sample, 'atSeconds'> {
  const { patient, circuit } = sim
  if (site === 'right-radial')
    return {
      site,
      sao2: Math.round(patient.rightRadialSpo2),
      paco2: Math.round(patient.paCO2),
      ph: Math.round(patient.pH * 100) / 100,
    }
  return {
    site,
    sao2: Math.round(
      site === 'femoral' ? patient.femoralArterialSpo2 : circuit.postOxygenatorSaturation,
    ),
    paco2: null,
    ph: null,
  }
}

export function sampleWords(sample: Pick<Sample, 'sao2' | 'paco2' | 'ph'>): string {
  const gas =
    sample.paco2 === null || sample.ph === null
      ? ''
      : `, PaCO₂ ${sample.paco2} mmHg, pH ${sample.ph.toFixed(2)}`
  return `SaO₂ ${sample.sao2}%${gas}`
}

/* ------------------------------------------------------------------ *
 * Where the streams meet
 * ------------------------------------------------------------------ */

export const MIXINGS = ['native', 'circuit', 'none'] as const
export type Mixing = (typeof MIXINGS)[number]
export const mixingLabels: Readonly<Record<Mixing, string>> = {
  native: 'Past the arch branches: the right arm gets blood from the native lungs',
  circuit: 'Near the aortic root: the right arm gets circuit blood',
  none: 'The two arterial lines agree: there is no gap to place it with',
}
const mixingShort: Readonly<Record<Mixing, string>> = {
  native: 'Past the arch branches',
  circuit: 'Near the aortic root',
  none: 'No gap between the lines to place it with',
}
export const mixingOf: Readonly<Record<Variant, Mixing>> = {
  'case-1': 'native',
  'case-2': 'none',
  'case-3': 'none',
}

/* ------------------------------------------------------------------ *
 * The record
 * ------------------------------------------------------------------ */

export type Change = 'pump' | 'sweep' | 'gas-supply' | 'ventilator'
export const PLANS = ['raise', 'leave'] as const
export type Plan = (typeof PLANS)[number]
export const planLabels: Readonly<Record<Plan, string>> = {
  raise: 'Raise V-AV or VV with the ECMO team',
  leave: 'Leave the configuration as it is',
}
export const planOf: Readonly<Record<Variant, Plan>> = {
  'case-1': 'raise',
  'case-2': 'leave',
  'case-3': 'leave',
}

export interface LinesRun {
  readonly samples: readonly Sample[]
  readonly placements: readonly Mixing[]
  /** Each kind of change, once, in the order it was first made. */
  readonly changes: readonly Change[]
  /** Samples already drawn when the first change was made. */
  readonly sampledBeforeChange: readonly Site[]
  readonly gasLineTraced: boolean
  /** How many samples had been drawn when the matching change came into effect. */
  readonly matchedAtSample: number | null
  readonly confirmed: Sample | null
  readonly plans: readonly Plan[]
  readonly rpmFarthest: number
  readonly sweepFarthest: number
  readonly note: string | null
}

export interface LinesState {
  readonly variant: Variant
  readonly sim: EcmoSimulationState
  readonly run: LinesRun
}

export type LinesAction =
  /** The module's clock and the console's own controls. */
  | { readonly type: 'SIM'; readonly action: SimulationAction }
  | { readonly type: 'SAMPLE'; readonly site: Site }
  | { readonly type: 'PLACE'; readonly mixing: Mixing }
  | { readonly type: 'SWEEP'; readonly change: 1 | -1 }
  | { readonly type: 'TRACE_GAS_LINE' }
  | { readonly type: 'RECONNECT_GAS' }
  | { readonly type: 'RAISE_VENTILATOR' }
  | { readonly type: 'PLAN'; readonly plan: Plan }

export const SWEEP_STEP = 0.5
/** The largest sweep rise before a repeat gas: the module lesson's own step, 2 to 3 L/min. */
export const SWEEP_LIMIT = 1
export const SWEEP_LOWEST = 0.5

const openings = new Map<Variant, EcmoSimulationState>()

/** The patient as the fellow finds them. */
export function openingSim(variant: Variant): EcmoSimulationState {
  const known = openings.get(variant)
  if (known) return known
  let sim = createInitialSimulationState(scenarioOf[variant], 'challenge')
  for (let second = 0; second < LEAD_IN[variant]; second += 1)
    sim = ecmoSimulationReducer(sim, { type: 'TICK' })
  openings.set(variant, sim)
  return sim
}

export function linesStart(variant: Variant): LinesState {
  const sim = openingSim(variant)
  return {
    variant,
    sim,
    run: {
      samples: [],
      placements: [],
      changes: [],
      sampledBeforeChange: [],
      gasLineTraced: false,
      matchedAtSample: null,
      confirmed: null,
      plans: [],
      rpmFarthest: sim.device.rpmSetpoint,
      sweepFarthest: sim.gas.sweepLpm,
      note: null,
    },
  }
}

export const briefLines: readonly string[] = [
  'Femoral VA ECMO. Over the last few minutes the finger oximeter has read lower and lower, and now it has lost its trace. The patient looks worse.',
  'Nobody has touched the pump or the gas settings. You have a right radial line, a femoral line and a sample port after the oxygenator.',
  'Find out which blood is the problem, treat it, and prove it with a repeat gas.',
]

/* ------------------------------------------------------------------ *
 * Judging, from the patient and the circuit
 * ------------------------------------------------------------------ */

function pumpAsFound(variant: Variant, sim: EcmoSimulationState): boolean {
  const { device, circuit } = sim
  return (
    device.pumpMode === 'rpm' &&
    Math.abs(device.rpmSetpoint - openingSim(variant).device.rpmSetpoint) <= 25 &&
    device.pumpRunning &&
    !device.zeroFlowActive &&
    !circuit.drainageClampClosed &&
    !circuit.returnClampClosed
  )
}

/** The change that fits is in, and nothing else is off where it was found. */
export function matched(state: LinesState): boolean {
  const { variant, sim, run } = state
  if (!pumpAsFound(variant, sim)) return false
  const rise = sim.gas.sweepLpm - openingSim(variant).gas.sweepLpm
  switch (causeOf[variant]) {
    case 'lungs':
      return run.changes.includes('ventilator') && rise === 0
    case 'gas-supply':
      return sim.gas.sourceConnected && rise === 0
    case 'sweep':
      return rise > 0 && rise <= SWEEP_LIMIT
  }
}

/** Whether a right radial gas shows that the change worked in this patient. */
export function improved(variant: Variant, sample: Sample): boolean {
  if (sample.site !== 'right-radial' || sample.paco2 === null || sample.ph === null) return false
  const before = readSite(openingSim(variant), 'right-radial')
  switch (causeOf[variant]) {
    case 'lungs':
      return sample.sao2 >= before.sao2 + 5
    case 'gas-supply':
      return sample.sao2 >= 92
    case 'sweep':
      return sample.paco2 <= (before.paco2 ?? 0) - 5 && sample.ph > (before.ph ?? 0)
  }
}

export function sampledAll(state: LinesState): boolean {
  return SITES.every((site) => state.run.samples.some((sample) => sample.site === site))
}

export function placed(state: LinesState): boolean {
  return state.run.placements.includes(mixingOf[state.variant])
}

export function planned(state: LinesState): boolean {
  return state.run.plans.includes(planOf[state.variant])
}

export function linesTasks(state: LinesState): readonly ChallengeTask[] {
  const { run } = state
  const inPlace = matched(state)
  return [
    {
      id: 'sample',
      label: 'Sample the blood until you can compare the sites',
      done: sampledAll(state),
      detail: 'Think about which site tells you what the brain is getting, and start there.',
    },
    {
      id: 'place',
      label: 'Say where the two arterial lines put the mixing zone',
      done: placed(state),
      detail:
        'Set the right radial against the femoral line and the oxygenator, and look at the pulse pressure.',
    },
    {
      id: 'change',
      label: 'Make the one change that fits, and leave the rest as you found it',
      done: inPlace || run.confirmed !== null,
      detail: 'The pump, the gas and the ventilator are separate. Each acts on different blood.',
    },
    {
      id: 'confirm',
      label: 'Prove it with a repeat gas from the site that counts',
      done: run.confirmed !== null,
      detail: 'Give the change time to reach the patient, then draw.',
    },
    {
      id: 'plan',
      label: 'With that gas in hand, decide about the configuration',
      done: planned(state),
      detail: 'Does this patient need the cannulas reconsidered?',
    },
  ]
}

/* ------------------------------------------------------------------ *
 * What the bedside answers
 * ------------------------------------------------------------------ */

function sampleNote(state: LinesState, sample: Sample): string {
  const words = `${siteLabels[sample.site]}: ${sampleWords(sample)}.`
  const { run, variant } = state
  if (run.confirmed || run.matchedAtSample === null || !matched(state)) return words
  if (sample.site !== 'right-radial')
    return `${words} Which site shows what the brain is receiving?`
  if (!improved(variant, sample))
    return `${words} The change has only just gone in. Give it more time, then draw again.`
  return `${words} That is the change showing up in the blood that reaches the right arm.`
}

function placeNote(state: LinesState, mixing: Mixing): string {
  const { sim, variant } = state
  if (mixing === mixingOf[variant])
    return mixing === 'none'
      ? 'The two arterial lines agree, so there is no mixing zone to place.'
      : `${mixingShort[mixing]}: placed.`
  const right = readSite(sim, 'right-radial').sao2
  const femoral = readSite(sim, 'femoral').sao2
  const returned = readSite(sim, 'post-oxygenator').sao2
  if (mixingOf[variant] === 'none')
    return `Put the two arterial saturations side by side: ${right}% and ${femoral}%. How big is the gap you are placing?`
  return mixing === 'circuit'
    ? `The oxygenator is returning blood at ${returned}%. Would the right arm read ${right}% if that blood reached it?`
    : `Read the two arterial lines again: ${right}% and ${femoral}%. Do they agree?`
}

function planNote(state: LinesState, plan: Plan): string {
  if (plan === planOf[state.variant]) return `${planLabels[plan]}: recorded.`
  const gas = state.run.confirmed
  if (!gas) return ''
  return plan === 'leave'
    ? `The right arm still reads ${gas.sao2}%. Set that against the usual minimum on ECMO, ${ECMO_NUMBERS.value('ecmo-minimum-oxygenation')}, and the target after ECPR, ${ECMO_NUMBERS.value('ecpr-saturation-target')}.`
    : `A venous return limb or VV is for a right arm that stays low. The repeat gas reads ${gas.sao2}%.`
}

/** Setpoints on the console that count as touching the pump. */
function pumpTouched(before: EcmoSimulationState, after: EcmoSimulationState): boolean {
  return (
    before.device.pumpMode !== after.device.pumpMode ||
    before.device.rpmSetpoint !== after.device.rpmSetpoint ||
    before.device.lpmSetpoint !== after.device.lpmSetpoint ||
    before.device.pumpRunning !== after.device.pumpRunning ||
    before.device.zeroFlowActive !== after.device.zeroFlowActive ||
    before.device.globalOverride !== after.device.globalOverride
  )
}

const farther = (from: number, known: number, now: number) =>
  Math.abs(now - from) > Math.abs(known - from) ? now : known

/** Carries a new patient into the record: the farthest settings and when the change took hold. */
function carry(state: LinesState, sim: EcmoSimulationState, change?: Change): LinesState {
  const { variant, run } = state
  const opening = openingSim(variant)
  const next: LinesState = {
    ...state,
    sim,
    run: {
      ...run,
      changes: change && !run.changes.includes(change) ? [...run.changes, change] : run.changes,
      sampledBeforeChange:
        change && run.changes.length === 0
          ? run.samples.map((sample) => sample.site)
          : run.sampledBeforeChange,
      rpmFarthest: farther(opening.device.rpmSetpoint, run.rpmFarthest, sim.device.rpmSetpoint),
      sweepFarthest: run.confirmed
        ? run.sweepFarthest
        : farther(opening.gas.sweepLpm, run.sweepFarthest, sim.gas.sweepLpm),
    },
  }
  const now = matched(next)
  const matchedAtSample = now ? (run.matchedAtSample ?? run.samples.length) : null
  return { ...next, run: { ...next.run, matchedAtSample } }
}

const noted = (state: LinesState, note: string): LinesState => ({
  ...state,
  run: { ...state.run, note },
})

export function linesReducer(state: LinesState, action: LinesAction): LinesState {
  const { variant, sim, run } = state
  switch (action.type) {
    case 'SIM': {
      const next = ecmoSimulationReducer(sim, action.action)
      if (next === sim) return state
      const clock = action.action.type === 'TICK'
      if (clock || !pumpTouched(sim, next)) return carry(state, next)
      return noted(
        carry(state, next, 'pump'),
        `${
          sim.device.rpmSetpoint === next.device.rpmSetpoint
            ? 'The pump settings have changed.'
            : `Pump speed ${sim.device.rpmSetpoint} → ${next.device.rpmSetpoint} rpm.`
        } Draw again to see what it did to the blood.`,
      )
    }
    case 'SAMPLE': {
      const sample: Sample = {
        ...readSite(sim, action.site),
        atSeconds: Math.round(sim.simulationTime - openingSim(variant).simulationTime),
      }
      // The case keeps its own record that the right arm was sampled; the plan depends on it.
      const recorded =
        variant === 'case-1' && action.site === 'right-radial'
          ? ecmoSimulationReducer(sim, {
              type: 'APPLY_CLINICAL_INTERVENTION',
              interventionId: 'differential-right-arm',
            })
          : sim
      const note = sampleNote(state, sample)
      const confirmed =
        run.confirmed ??
        (run.matchedAtSample !== null && matched(state) && improved(variant, sample)
          ? sample
          : null)
      return {
        ...state,
        sim: recorded,
        run: { ...run, samples: [...run.samples, sample], confirmed, note },
      }
    }
    case 'PLACE': {
      if (!sampledAll(state) || placed(state)) return state
      return {
        ...state,
        run: {
          ...run,
          placements: [...run.placements, action.mixing],
          note: placeNote(state, action.mixing),
        },
      }
    }
    case 'SWEEP': {
      const sweep = Math.min(
        15,
        Math.max(SWEEP_LOWEST, sim.gas.sweepLpm + action.change * SWEEP_STEP),
      )
      if (sweep === sim.gas.sweepLpm) return state
      const next = carry(state, ecmoSimulationReducer(sim, { type: 'SET_SWEEP', sweep }), 'sweep')
      const rise = sweep - openingSim(variant).gas.sweepLpm
      return noted(
        next,
        `Sweep set to ${sweep.toFixed(1)} L/min.${rise > SWEEP_LIMIT ? ' That is a large rise without a gas. What does a fast change in PaCO₂ do to the brain?' : ''}`,
      )
    }
    case 'TRACE_GAS_LINE':
      return {
        ...state,
        run: {
          ...run,
          gasLineTraced: true,
          note: sim.gas.sourceConnected
            ? 'Gas line traced from the wall outlet through the blender to the oxygenator: connected, gas flowing.'
            : 'Gas line traced from the wall outlet through the blender to the oxygenator: the supply is disconnected.',
        },
      }
    case 'RECONNECT_GAS':
      if (!run.gasLineTraced || sim.gas.sourceConnected) return state
      return noted(
        carry(state, ecmoSimulationReducer(sim, { type: 'RESTORE_GAS_SOURCE' }), 'gas-supply'),
        'Gas supply reconnected. Give it time, then see what reaches the patient.',
      )
    case 'RAISE_VENTILATOR': {
      if (run.changes.includes('ventilator')) return state
      const next = ecmoSimulationReducer(
        sim,
        variant === 'case-1'
          ? {
              type: 'APPLY_CLINICAL_INTERVENTION',
              interventionId: 'differential-native-lung',
            }
          : { type: 'RAISE_VENTILATOR_SUPPORT' },
      )
      return noted(
        carry(state, next, 'ventilator'),
        'Ventilator support raised, with FiO₂ and PEEP set for this patient. Give it time, then see what reaches the patient.',
      )
    }
    case 'PLAN': {
      if (!run.confirmed || planned(state)) return state
      const next =
        variant === 'case-1' && action.plan === 'raise'
          ? ecmoSimulationReducer(sim, {
              type: 'APPLY_CLINICAL_INTERVENTION',
              interventionId: 'differential-escalate-config',
            })
          : sim
      return {
        ...state,
        sim: next,
        run: { ...run, plans: [...run.plans, action.plan], note: planNote(state, action.plan) },
      }
    }
  }
}

/* ------------------------------------------------------------------ *
 * The expert path
 * ------------------------------------------------------------------ */

const TICK: LinesAction = { type: 'SIM', action: { type: 'TICK' } }
export const SETTLE_SECONDS = 30

const expertChange: Readonly<Record<Variant, readonly LinesAction[]>> = {
  'case-1': [{ type: 'RAISE_VENTILATOR' }],
  'case-2': [{ type: 'TRACE_GAS_LINE' }, { type: 'RECONNECT_GAS' }],
  'case-3': [
    { type: 'SWEEP', change: 1 },
    { type: 'SWEEP', change: 1 },
  ],
}

/** The presses, in order, without the waiting. `null` marks where the expert waits. */
export function expertActions(variant: Variant): readonly (LinesAction | null)[] {
  return [
    { type: 'SAMPLE', site: 'right-radial' },
    { type: 'SAMPLE', site: 'femoral' },
    { type: 'SAMPLE', site: 'post-oxygenator' },
    { type: 'PLACE', mixing: mixingOf[variant] },
    ...expertChange[variant],
    null,
    { type: 'SAMPLE', site: 'right-radial' },
    { type: 'PLAN', plan: planOf[variant] },
  ]
}

export function expertRun(variant: Variant): LinesState {
  return expertActions(variant)
    .flatMap((action) => action ?? Array.from({ length: SETTLE_SECONDS }, () => TICK))
    .reduce(linesReducer, linesStart(variant))
}

interface Findings {
  readonly right: Omit<Sample, 'atSeconds'>
  readonly femoral: number
  readonly returned: number
  readonly pulse: number
  readonly rpm: number
  readonly sweep: number
  readonly after: Sample
}

export function findings(variant: Variant): Findings {
  const opening = openingSim(variant)
  const after = expertRun(variant).run.confirmed
  if (!after) throw new Error(`two-arterial-lines: the expert path does not finish ${variant}`)
  return {
    right: readSite(opening, 'right-radial'),
    femoral: readSite(opening, 'femoral').sao2,
    returned: readSite(opening, 'post-oxygenator').sao2,
    pulse: Math.round(opening.patient.pulsePressure),
    rpm: opening.device.rpmSetpoint,
    sweep: opening.gas.sweepLpm,
    after,
  }
}

export function expertPath(variant: Variant): readonly string[] {
  const f = findings(variant)
  const change: Readonly<Record<Cause, string>> = {
    lungs: 'Raise ventilator support. Leave the pump and the sweep alone.',
    'gas-supply':
      'Trace the gas line, find the supply disconnected, and reconnect it. Leave the pump and the sweep alone.',
    sweep: `Raise the sweep one step, from ${f.sweep.toFixed(1)} to ${(f.sweep + SWEEP_LIMIT).toFixed(1)} L/min. Leave the pump alone.`,
  }
  return [
    `Draw the right radial first: ${sampleWords(f.right)}.`,
    `Compare it with the femoral line (${f.femoral}%) and the post-oxygenator sample (${f.returned}%).`,
    `Place the mixing zone. ${mixingLabels[mixingOf[variant]]}.`,
    change[causeOf[variant]],
    `Let the change reach the patient (about ${SETTLE_SECONDS} seconds here), then repeat the right radial: ${sampleWords(f.after)}.`,
    `${planLabels[planOf[variant]]}.`,
  ]
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

const changeWords: Readonly<Record<Change, string>> = {
  pump: 'Changed the pump speed',
  sweep: 'Changed the sweep',
  'gas-supply': 'Reconnected the gas supply',
  ventilator: 'Raised ventilator support',
}
const matchingChange: Readonly<Record<Cause, Change>> = {
  lungs: 'ventilator',
  'gas-supply': 'gas-supply',
  sweep: 'sweep',
}

export function linesRows(state: LinesState): readonly DebriefRow[] {
  const { variant, run } = state
  const f = findings(variant)
  const cause = causeOf[variant]
  const [firstSample] = run.samples
  const [firstPlacement] = run.placements
  const [firstChange] = run.changes
  const [firstPlan] = run.plans
  const blind = !run.sampledBeforeChange.includes('right-radial')
  const pumpAlone = !run.changes.includes('pump')
  const sweepRise = run.sweepFarthest - f.sweep
  const sweepFits =
    cause === 'sweep' ? sweepRise > 0 && sweepRise <= SWEEP_LIMIT : !run.changes.includes('sweep')
  const repeat =
    run.confirmed && run.matchedAtSample !== null ? run.samples[run.matchedAtSample] : undefined
  return [
    {
      label: 'First sample',
      yours: firstSample ? siteLabels[firstSample.site] : 'None drawn',
      expected: 'Right radial',
      met: firstSample?.site === 'right-radial',
    },
    {
      label: 'The mixing zone',
      yours: firstPlacement ? mixingShort[firstPlacement] : 'Not placed',
      expected: mixingShort[mixingOf[variant]],
      met: firstPlacement === mixingOf[variant],
    },
    {
      label: 'First change',
      yours: firstChange
        ? `${changeWords[firstChange]}${blind ? ', before a right radial gas' : ''}`
        : 'None made',
      expected: `${changeWords[matchingChange[cause]]}, after the gases`,
      met: firstChange === matchingChange[cause] && !blind,
    },
    {
      label: 'Pump speed and sweep',
      yours: [
        pumpAlone ? `Pump left at ${f.rpm} rpm` : `Pump taken to ${run.rpmFarthest} rpm`,
        run.changes.includes('sweep')
          ? `sweep taken to ${run.sweepFarthest.toFixed(1)} L/min`
          : `sweep left at ${f.sweep.toFixed(1)} L/min`,
      ].join(', '),
      expected:
        cause === 'sweep'
          ? `Pump left at ${f.rpm} rpm, sweep up by no more than ${SWEEP_LIMIT} L/min before the repeat gas`
          : `Pump left at ${f.rpm} rpm, sweep left at ${f.sweep.toFixed(1)} L/min`,
      met: pumpAlone && sweepFits,
    },
    {
      label: 'First sample after the change',
      yours: repeat ? `${siteLabels[repeat.site]}: ${sampleWords(repeat)}` : 'None drawn',
      expected: `Right radial: ${sampleWords(f.after)}`,
      met: repeat?.site === 'right-radial',
    },
    {
      label: 'The configuration',
      yours: firstPlan ? planLabels[firstPlan] : 'Not decided',
      expected: planLabels[planOf[variant]],
      met: firstPlan === planOf[variant],
    },
  ]
}

export interface Teaching {
  readonly lead: string
  readonly text: string
}

export function linesTeaching(variant: Variant): readonly Teaching[] {
  const f = findings(variant)
  const rightArm =
    'The innominate artery leaves the arch just after the coronaries, so the right arm is the first place you can sample what is going to the heart and the brain. It does not measure coronary supply itself.'
  switch (causeOf[variant]) {
    case 'lungs':
      return [
        {
          lead: 'The heart recovered before the lungs.',
          text: `The oxygenator returned blood at ${f.returned}% and the femoral line read ${f.femoral}%, so the circuit was working. The right radial read ${f.right.sao2}%. That gap, with a pulse pressure of ${f.pulse} mmHg, says the native heart is ejecting blood from sick lungs into the arch. A pulse pressure ${ECMO_NUMBERS.value('mixing-point-pulse-pressure')} often puts the mixing point beyond the innominate.`,
        },
        {
          lead: 'What the right radial tells you.',
          text: `${rightArm} A femoral sample or a left-hand oximeter can read normal while the brain and the coronaries are hypoxemic.`,
        },
        {
          lead: 'Why the pump is not the first move.',
          text: 'Raising VA flow moves the mixing point toward the root but loads the recovering left ventricle, so it is a temporary step after the ventilator. Sweep changes nothing here: blood already leaves the oxygenator fully saturated.',
        },
        {
          lead: 'What the ventilator did not fix.',
          text: `The right arm rose to ${f.after.sao2}% and is still low. ${ECMO_DIFFERENTIAL_HYPOXEMIA_CAUSES.moves[0]} If the heart has recovered and the lungs have not, consider VV. If both still need support, consider a venous return limb (V-AV).`,
        },
      ]
    case 'gas-supply':
      return [
        {
          lead: 'The oxygenator had no gas.',
          text: `The right radial (${f.right.sao2}%) and the femoral line (${f.femoral}%) had fallen together, the blood leaving the oxygenator read ${f.returned}%, and the PaCO₂ was ${f.right.paco2} mmHg. A mixing-zone problem separates the two arterial lines and leaves the post-oxygenator sample high. Here that sample was the lowest of the three.`,
        },
        {
          lead: 'Why the console looked normal.',
          text: 'The console monitors the blood path and has no sensor on the gas side, so when sweep gas stops arriving, flow and every pressure stay normal. The sweep dial shows what you asked for, not what reaches the oxygenator. Trace the line by hand before you touch a setting.',
        },
        {
          lead: 'Why more flow is harmful here.',
          text: `The circuit was returning blood at ${f.returned}%. More flow sends more of that desaturated blood up the aorta toward the coronaries and the brain, and raises left ventricular afterload, while the gas line stays unchecked.`,
        },
        {
          lead: 'Why you finish at the right arm.',
          text: `${rightArm} It read ${f.after.sao2}% once gas was back, so the configuration did not need to change.`,
        },
      ]
    case 'sweep':
      return [
        {
          lead: 'Oxygen was not the problem.',
          text: `The right radial read ${f.right.sao2}%, the femoral line ${f.femoral}% and the oxygenator ${f.returned}%. The falling oximeter did not match the blood. The PaCO₂ was ${f.right.paco2} mmHg with a pH of ${f.right.ph?.toFixed(2)} and a bicarbonate of ${Math.round(openingSim(variant).patient.bicarbonate)}: acute respiratory acidemia. An oximeter cannot show that; a gas can.`,
        },
        {
          lead: 'The sweep is the control for carbon dioxide.',
          text: `At ${f.sweep.toFixed(1)} L/min it had room to go up. One step took the PaCO₂ to ${f.after.paco2} mmHg and the pH to ${f.after.ph?.toFixed(2)}. Pump speed removes little extra carbon dioxide, and on VA support it raises the afterload the left ventricle ejects against.`,
        },
        {
          lead: 'Why a small step.',
          text: `Bring the PaCO₂ down over ${ECMO_NUMBERS.value('paco2-correction-time')}, because a rapid fall changes cerebral blood flow. Step the sweep, repeat the gas, then decide on the next step.`,
        },
        {
          lead: 'Why the mixing zone stayed unplaced.',
          text: `Two arterial lines that agree give you no gap to place. Keep sampling the right radial: ${rightArm[0].toLowerCase()}${rightArm.slice(1)}`,
        },
      ]
  }
}
