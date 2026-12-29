import type {
  PerformedHoldRecord,
  VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import { VENTILATION_NUMBERS } from '@/features/mechanical-ventilation/content/teachingNumbers'
import { ventilationCaseExplanation } from '@/features/mechanical-ventilation/content/caseTeaching'
import { ardsPeepInAuthoredSuccessRange } from '@/features/mechanical-ventilation/engine/physics'
import type { ChallengeTask, DebriefRow } from '../../kit/types'
import { clockTime } from '../peak-pressure-alarm/host'
import { definitions, type PeepVariant } from './ventilator'

/*
 * Set the PEEP. Three patients who look alike from the end of the bed: low saturation, soft or
 * ordinary pressure, and a colleague asking for more PEEP.
 *
 *   case-1  MV-01 at PEEP 5     collapsed lung that opens from 8: driving pressure falls
 *   case-2  MV-01 at PEEP 12    already open: 14 overdistends, driving pressure and BP go the wrong way
 *   case-3  MV-06 at PEEP 5     trapped gas: total PEEP is 20, and the fix is time to exhale
 *
 * Everything is read off holds the learner took and the settings they left. `run` keeps those,
 * because the module keeps only its last ten holds.
 */

export type { PeepVariant } from './ventilator'

const N = VENTILATION_NUMBERS.value
/** The module's goals: ARDS Network card (plateau, saturation, tidal volume range). */
export const PLATEAU_LIMIT = 30
export const SPO2_GOAL = [88, 95] as const
export const MAP_FLOOR = 65
const VT_RANGE_ML_PER_KG = [4, 8] as const
/** Below this the pneumonia lung closes: driving pressure climbs and the saturation falls. */
const OPEN_LUNG_PEEP = 8
/** MV-05's own resolution rule for trapped gas (`isCaseResolved`: intrinsic PEEP 7 or less). */
export const TRAPPED_LIMIT = 7
/** Severe asthma on controlled ventilation: set PEEP 5 or less (`obstruction-peep`). */
export const OBSTRUCTION_PEEP = 5
/** A hold taken sooner than this after a change or another hold still carries the one before. */
export const SETTLE_SECONDS = 8

export const isTrapping = (variant: PeepVariant) => variant === 'case-3'

export function peepBrief(variant: PeepVariant, state: VentilationSimulationState): string[] {
  const settings = state.ventilator.settings
  const blood = state.patient.hemodynamics
  const who =
    variant === 'case-3'
      ? 'A 32-year-old woman, intubated an hour ago for respiratory failure.'
      : variant === 'case-2'
        ? 'A 62-year-old woman with pneumonia, on her second day of ventilation.'
        : 'A 62-year-old woman with pneumonia, intubated this morning.'
  const volume =
    settings.mode === 'volume-ac'
      ? `Vt ${settings.vtMl} ml, rate ${settings.ratePerMin} b/min, flow ${settings.peakFlowLMin} l/min, `
      : ''
  return [
    `${who} She is deeply sedated and paralyzed. Predicted body weight ${definitions[variant].predictedBodyWeightKg} kg.`,
    `Volume control: ${volume}PEEP ${settings.peepCmH2O} cmH₂O, oxygen ${settings.oxygenPercent}%. SpO₂ ${Math.round(state.patient.gasExchange.spo2Percent)}%, BP ${Math.round(blood.systolicMmHg)}/${Math.round(blood.diastolicMmHg)}.`,
    'Your colleague wants more PEEP. Find out what PEEP does for her, then leave her on settings you would defend.',
  ]
}

/* ------------------------------------------------------------------ *
 * The run
 * ------------------------------------------------------------------ */

export type Mechanical = {
  readonly peep: number
  readonly vt: number
  readonly rate: number
  readonly flow: number
}

/** The last bedside numbers seen at one set of ventilator settings. */
type Vitals = {
  readonly spo2: number
  readonly systolic: number
  readonly diastolic: number
  readonly map: number
  readonly oxygen: number
}

/** One line of the table: everything measured at one set of settings. */
export type Level = Mechanical &
  Vitals & {
    readonly plateau: number | null
    readonly totalPeep: number | null
  }

export type PeepRun = {
  readonly opening: Mechanical
  readonly openingOxygen: number
  /** Settings now, and when they last changed. */
  readonly now: Mechanical
  readonly changedAt: number
  /** The first change of PEEP, volume, rate or flow. */
  readonly firstChangeAt: number | null
  readonly levels: readonly Level[]
  /** Start of the newest hold already read, and when it ended. */
  readonly lastHoldStart: number
  readonly lastHoldEnd: number
  readonly baselinePlateauAt: number | null
  readonly baselineTotalAt: number | null
  /** After a plateau over the limit: what was done with PEEP next. */
  readonly overLimit: readonly {
    readonly peep: number
    readonly plateau: number
    readonly next: number | null
    /** Another level has been measured since, so what follows is no longer the answer to this one. */
    readonly closed: boolean
  }[]
  readonly highestPeep: number
  readonly lowestPeep: number
  readonly highestRate: number
  readonly highestVt: number
  /** "Leave it here" pressed on settings that did not hold up. */
  readonly refused: number
  readonly settled: (Level & { readonly at: number }) | null
}

export function mechanicalOf(state: VentilationSimulationState): Mechanical {
  const settings = state.ventilator.settings
  if (settings.mode !== 'volume-ac') return { peep: settings.peepCmH2O, vt: 0, rate: 0, flow: 0 }
  return {
    peep: settings.peepCmH2O,
    vt: settings.vtMl,
    rate: settings.ratePerMin,
    flow: settings.peakFlowLMin,
  }
}

const vitalsOf = (state: VentilationSimulationState): Vitals => ({
  spo2: state.patient.gasExchange.spo2Percent,
  systolic: state.patient.hemodynamics.systolicMmHg,
  diastolic: state.patient.hemodynamics.diastolicMmHg,
  map: state.patient.hemodynamics.mapMmHg,
  oxygen: state.ventilator.settings.oxygenPercent,
})

const sameBreath = (a: Mechanical, b: Mechanical) =>
  a.vt === b.vt && a.rate === b.rate && a.flow === b.flow
const sameSettings = (a: Mechanical, b: Mechanical) => a.peep === b.peep && sameBreath(a, b)

export function emptyRun(state: VentilationSimulationState): PeepRun {
  const opening = mechanicalOf(state)
  return {
    opening,
    openingOxygen: state.ventilator.settings.oxygenPercent,
    now: opening,
    changedAt: -SETTLE_SECONDS,
    firstChangeAt: null,
    levels: [],
    lastHoldStart: -1,
    lastHoldEnd: -SETTLE_SECONDS,
    baselinePlateauAt: null,
    baselineTotalAt: null,
    overLimit: [],
    highestPeep: opening.peep,
    lowestPeep: opening.peep,
    highestRate: opening.rate,
    highestVt: opening.vt,
    refused: 0,
    settled: null,
  }
}

/** Why a hold cannot start now, or null. */
export function holdBlocked(state: VentilationSimulationState, run: PeepRun): string | null {
  if (state.paused) return 'The clock is paused. Run it, then hold.'
  if (state.ventilator.pendingHold || state.ventilator.holdUntil !== null)
    return 'A hold is already running. Let it finish.'
  if (state.simulationTime - Math.max(run.changedAt, run.lastHoldEnd) < SETTLE_SECONDS)
    return 'Give her a few breaths first. A hold taken this soon still carries the last change.'
  return null
}

function readHold(run: PeepRun, state: VentilationSimulationState, record: PerformedHoldRecord) {
  const inspiratory = record.hold === 'inspiratory'
  const end = record.completedAtSeconds!
  let next: PeepRun = { ...run, lastHoldStart: record.startedAtSeconds, lastHoldEnd: end }
  if (!record.interpretable) return next
  const value = record.valueCmH2O
  const at = run.levels.findIndex((level) => sameSettings(level, run.now))
  const held: Level = {
    ...(at >= 0 ? run.levels[at] : { plateau: null, totalPeep: null }),
    ...run.now,
    ...vitalsOf(state),
    ...(inspiratory ? { plateau: value } : { totalPeep: value }),
  }
  next = {
    ...next,
    levels:
      at >= 0 ? run.levels.map((level, i) => (i === at ? held : level)) : [...run.levels, held],
  }
  if (sameSettings(run.now, run.opening)) {
    if (inspiratory && run.baselinePlateauAt === null) next = { ...next, baselinePlateauAt: end }
    if (!inspiratory && run.baselineTotalAt === null) next = { ...next, baselineTotalAt: end }
  }
  next = {
    ...next,
    overLimit: next.overLimit.map((entry) =>
      entry.closed || entry.peep === run.now.peep ? entry : { ...entry, closed: true },
    ),
  }
  if (inspiratory && value > PLATEAU_LIMIT)
    next = {
      ...next,
      overLimit: [
        ...next.overLimit,
        { peep: run.now.peep, plateau: value, next: null, closed: false },
      ],
    }
  return next
}

/** Called with every new state: keeps what the state does not. */
export function observePeep(run: PeepRun, state: VentilationSimulationState): PeepRun {
  if (run.settled) return run
  let next = run
  const now = mechanicalOf(state)
  if (!sameSettings(now, run.now))
    next = {
      ...next,
      now,
      changedAt: state.simulationTime,
      firstChangeAt: run.firstChangeAt ?? state.simulationTime,
      highestPeep: Math.max(run.highestPeep, now.peep),
      lowestPeep: Math.min(run.lowestPeep, now.peep),
      highestRate: Math.max(run.highestRate, now.rate),
      highestVt: Math.max(run.highestVt, now.vt),
      // Follow PEEP while it is being turned: the value it is left on is what was done next.
      overLimit: run.overLimit.map((entry, i) =>
        i === run.overLimit.length - 1 && !entry.closed && now.peep !== entry.peep
          ? { ...entry, next: now.peep }
          : entry,
      ),
    }
  for (const record of state.holdRecords)
    if (
      record.completedAtSeconds !== null &&
      record.sampleCount > 0 &&
      record.startedAtSeconds > next.lastHoldStart
    )
      next = readHold(next, state, record)
  // Saturation and pressure go on moving after a hold; the line shows the last seen at its settings.
  const at = next.levels.findIndex((level) => sameSettings(level, next.now))
  if (at >= 0 && next.levels[at].spo2 !== state.patient.gasExchange.spo2Percent)
    next = {
      ...next,
      levels: next.levels.map((level, i) => (i === at ? { ...level, ...vitalsOf(state) } : level)),
    }
  return next
}

/**
 * Total PEEP at one line: its own expiratory hold, or its set PEEP plus the intrinsic PEEP another
 * expiratory hold found at the same volume, rate and flow. Null until one has been done.
 */
export function totalPeepAt(run: PeepRun, level: Level): number | null {
  if (level.totalPeep !== null) return level.totalPeep
  const measured = run.levels.find((other) => other.totalPeep !== null && sameBreath(other, level))
  return measured ? level.peep + Math.max(0, measured.totalPeep! - measured.peep) : null
}

/** Plateau minus total PEEP, once both have been measured. */
export function drivingPressureAt(run: PeepRun, level: Level): number | null {
  const total = totalPeepAt(run, level)
  return level.plateau === null || total === null ? null : level.plateau - total
}

export function trappedAt(run: PeepRun, level: Level): number | null {
  const total = totalPeepAt(run, level)
  return total === null ? null : Math.max(0, total - level.peep)
}

/** The levels that can be compared: same volume, rate and flow as she came with. */
function comparable(run: PeepRun): Level[] {
  return run.levels
    .filter((level) => level.plateau !== null && sameBreath(level, run.opening))
    .sort((a, b) => a.peep - b.peep)
}

function tested(variant: PeepVariant, run: PeepRun): boolean {
  if (!isTrapping(variant)) return comparable(run).length >= 3
  const opening = run.levels.find((level) => sameSettings(level, run.opening))
  if (!opening || opening.totalPeep === null) return false
  const before = opening.totalPeep - opening.peep
  // An expiratory hold on a breath with more time to empty, which found less gas left behind.
  return run.levels.some(
    (level) =>
      level.totalPeep !== null &&
      !sameBreath(level, run.opening) &&
      level.totalPeep - level.peep < before - 1,
  )
}

export function peepTasks(variant: PeepVariant, run: PeepRun): ChallengeTask[] {
  const measured = (key: 'plateau' | 'totalPeep') => run.levels.some((level) => level[key] !== null)
  const plateau = measured('plateau')
  const total = measured('totalPeep')
  return [
    {
      id: 'plateau',
      label: 'Measure her plateau before you change anything',
      detail: 'On the console: Tools, then Inspiratory hold.',
      done: plateau,
    },
    {
      id: 'total',
      label: 'Measure her total PEEP',
      detail:
        'Driving pressure is plateau minus total PEEP. Let a few breaths go by, then use the other hold.',
      done: total,
    },
    {
      id: 'test',
      label: 'Change a setting, let her settle, and hold again. Repeat until you know what helps',
      detail: 'Each hold adds to your table. Move PEEP 2 to 4 at a time.',
      done: plateau && total && tested(variant, run),
    },
    {
      id: 'settle',
      label: 'Leave her on settings you would defend',
      detail:
        'Hold once more at those settings, read the saturation and pressure once they have settled, then press Leave her here.',
      done: run.settled !== null,
    },
  ]
}

const r0 = (value: number) => value.toFixed(0)
const r1 = (value: number) => value.toFixed(1)

/** What a hold just showed, set against the line before it. No verdict: where to look. */
export function holdNote(variant: PeepVariant, before: PeepRun, run: PeepRun): string | null {
  const level = run.levels.find((item) => sameSettings(item, run.now))
  const old = before.levels.find((item) => sameSettings(item, run.now))
  if (!level) return 'That hold was disturbed by a change of settings. Take it again.'
  const plateauIsNew = level.plateau !== null && level.plateau !== (old?.plateau ?? null)
  if (level.totalPeep !== null && !plateauIsNew) {
    return `Total PEEP ${r1(level.totalPeep)} on a set PEEP of ${level.peep}.`
  }
  if (level.plateau === null) return null
  const driving = drivingPressureAt(run, level)
  const parts = [
    driving === null
      ? `Plateau ${r1(level.plateau)} at PEEP ${level.peep}. You need a total PEEP to work out the driving pressure.`
      : `Plateau ${r1(level.plateau)} at PEEP ${level.peep}: driving pressure ${r1(driving)}.`,
  ]
  if (!isTrapping(variant) && !sameBreath(level, run.opening))
    parts.push(
      'You changed the volume, rate or flow as well, so this line cannot be compared with the others.',
    )
  if (level.plateau > PLATEAU_LIMIT)
    parts.push(`The limit is ${N('pplat-limit')}. Watch her blood pressure too.`)
  if (isTrapping(variant) && level.peep > run.opening.peep)
    parts.push(
      'Compare it with your first plateau: how much of the PEEP you added went straight onto it?',
    )
  return parts.join(' ')
}

/** What "Leave her here" finds first, or null when the settings hold up. */
export function settleProblem(
  variant: PeepVariant,
  state: VentilationSimulationState,
  run: PeepRun,
): string | null {
  const now = mechanicalOf(state)
  const level = run.levels.find((item) => sameSettings(item, now))
  if (!run.levels.some((item) => item.totalPeep !== null))
    return 'You have no total PEEP yet, so you cannot say what her driving pressure is.'
  if (isTrapping(variant)) {
    if (!level || level.totalPeep === null)
      return 'Measure her total PEEP at these settings before you leave.'
    if (level.totalPeep - level.peep > TRAPPED_LIMIT)
      return `Total PEEP is ${r1(level.totalPeep)} on a set PEEP of ${level.peep}. Look at the expiratory flow just before each breath: what is keeping the rest in?`
    if (level.peep > OBSTRUCTION_PEEP)
      return 'Look at what the added PEEP did to her plateau. What did it buy?'
  } else {
    if (!level || level.plateau === null) return 'Hold once more at the settings you mean to leave.'
    if (level.plateau > PLATEAU_LIMIT)
      return `Her plateau is ${r1(level.plateau)} here. The limit is ${N('pplat-limit')}.`
    if (!tested(variant, run))
      return 'You have not tried enough levels to know. Hold at three PEEP levels on the same breath.'
    const perKg = now.vt / definitions[variant].predictedBodyWeightKg
    if (perKg < VT_RANGE_ML_PER_KG[0] || perKg > VT_RANGE_ML_PER_KG[1])
      return `Her tidal volume is ${r1(perKg)} mL/kg. The range is ${N('vt-ards-range')}.`
    if (!ardsPeepInAuthoredSuccessRange(now.peep)) {
      const lines = comparable(run).filter((item) => ardsPeepInAuthoredSuccessRange(item.peep))
      return !lines.length
        ? 'The levels you have tried read about the same driving pressure. Is there one you have not tried?'
        : now.peep < 8
          ? 'Compare the driving pressures in your table. Is this the best line in it?'
          : 'Compare this line with the one below it. What has the last step of PEEP bought her?'
    }
  }
  if (state.patient.hemodynamics.mapMmHg < MAP_FLOOR)
    return 'Look at her blood pressure. If you have just changed something, give it a minute to respond.'
  if (Math.round(state.patient.gasExchange.spo2Percent) < SPO2_GOAL[0])
    return `SpO₂ is ${r0(state.patient.gasExchange.spo2Percent)}%, and the goal is ${N('oxygenation-spo2')}. If you have just changed something, give it a minute. If it has settled, what else raises it?`
  return null
}

export function settle(
  variant: PeepVariant,
  state: VentilationSimulationState,
  run: PeepRun,
): { run: PeepRun; note: string | null } {
  if (run.settled) return { run, note: null }
  const problem = settleProblem(variant, state, run)
  if (problem) return { run: { ...run, refused: run.refused + 1 }, note: problem }
  const level = run.levels.find((item) => sameSettings(item, mechanicalOf(state)))!
  return {
    run: { ...run, settled: { ...level, ...vitalsOf(state), at: state.simulationTime } },
    note: null,
  }
}

/* ------------------------------------------------------------------ *
 * Debrief
 * ------------------------------------------------------------------ */

const listed = (parts: readonly string[]) =>
  parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}`

export function peepDebrief(
  variant: PeepVariant,
  state: VentilationSimulationState,
  run: PeepRun,
): { rows: DebriefRow[]; teaching: { heading: string; text: string }[] } {
  const trapping = isTrapping(variant)
  const first = Math.max(run.baselinePlateauAt ?? Infinity, run.baselineTotalAt ?? Infinity)
  const measuredFirst =
    Number.isFinite(first) && (run.firstChangeAt === null || first <= run.firstChangeAt)
  const opening = run.levels.find((level) => sameSettings(level, run.opening)) ?? null
  const openingDriving = opening && drivingPressureAt(run, opening)
  const left = run.settled
  const now = mechanicalOf(state)
  const vitals = left ?? vitalsOf(state)
  const rows: DebriefRow[] = [
    {
      label: 'Measured before changing',
      yours: measuredFirst
        ? `Both holds done by ${clockTime(first)}, before any change.`
        : run.firstChangeAt === null
          ? `${opening?.plateau != null ? 'A plateau' : opening?.totalPeep != null ? 'A total PEEP' : 'No hold'} at the opening settings.`
          : `You changed the ventilator at ${clockTime(run.firstChangeAt)}, before both holds were done.`,
      expected: 'An inspiratory and an expiratory hold at the settings she came with.',
      met: measuredFirst,
    },
  ]
  if (trapping) {
    const trapped = opening && trappedAt(run, opening)
    const after = run.levels.filter(
      (level) => level.totalPeep !== null && !sameBreath(level, run.opening),
    )
    rows.push(
      {
        label: 'What the expiratory hold showed',
        yours:
          opening?.totalPeep != null
            ? `Total PEEP ${r1(opening.totalPeep)} on a set PEEP of ${opening.peep}: ${r1(trapped!)} cmH₂O of intrinsic PEEP.` +
              (openingDriving != null ? ` Driving pressure ${r1(openingDriving)}.` : '')
            : 'You did not measure it at the opening settings.',
        expected:
          'About 20 on a set PEEP of 5. Her plateau of 27 is mostly trapped gas; the driving pressure is only about 7.',
        met: opening?.totalPeep != null,
      },
      {
        label: 'Time to exhale',
        yours: after.length
          ? after
              .map(
                (level) =>
                  `Rate ${level.rate}, Vt ${level.vt}, flow ${level.flow}: intrinsic PEEP ${r1(level.totalPeep! - level.peep)}`,
              )
              .join('. ') + '.'
          : `Rate ${now.rate}, Vt ${now.vt}, flow ${now.flow}, with no expiratory hold after a change.`,
        expected: `Bring the rate down toward ${N('obstruction-rate')}, then repeat the expiratory hold.`,
        met: after.some((level) => level.totalPeep! - level.peep <= TRAPPED_LIMIT),
      },
    )
  } else {
    const lines = comparable(run)
    rows.push({
      label: 'Driving pressure at each PEEP',
      yours: lines.length
        ? listed(
            lines.map((level) => {
              const driving = drivingPressureAt(run, level)
              return `${driving === null ? `plateau ${r1(level.plateau!)}` : r1(driving)} at PEEP ${level.peep}`
            }),
          ) + '.'
        : 'No plateau measured.',
      expected:
        'Holds at three levels or more, on the same breath each time: about 16 at PEEP 5, 12 from 8 to 12, and 22 at 14.',
      met: lines.length >= 3,
    })
  }
  const pushed = run.overLimit.filter((entry) => entry.next === null || entry.next >= entry.peep)
  rows.push({
    label: 'When a plateau went over 30',
    yours: !run.overLimit.length
      ? 'None of your holds did.'
      : run.overLimit
          .map(
            (entry) =>
              `${r1(entry.plateau)} at PEEP ${entry.peep}, and you ${
                entry.next === null
                  ? 'left PEEP there'
                  : `went ${entry.next > entry.peep ? 'up' : 'down'} to ${entry.next}`
              }`,
          )
          .join('. ') + '.',
    expected: 'Come back down at once.',
    met: pushed.length === 0,
  })
  const hurt: string[] = []
  if (run.highestVt > run.opening.vt) hurt.push(`raised Vt to ${run.highestVt} ml`)
  if (trapping && run.highestRate > run.opening.rate)
    hurt.push(`raised the rate to ${run.highestRate} b/min`)
  if (trapping && run.highestPeep > OBSTRUCTION_PEEP) hurt.push(`raised PEEP to ${run.highestPeep}`)
  if (!trapping && run.lowestPeep < Math.min(OPEN_LUNG_PEEP, run.opening.peep))
    hurt.push(`took PEEP down to ${run.lowestPeep}`)
  rows.push({
    label: 'Moves that cost her',
    yours: hurt.length ? `You ${listed(hurt)}.` : 'None.',
    expected: trapping
      ? 'No more PEEP, no faster rate and no bigger breath: each one adds to the gas already trapped.'
      : 'No bigger breath: volume is not how you raise a saturation in a stiff lung. No PEEP low enough to let the lung close: driving pressure climbs and the saturation falls.',
    met: hurt.length === 0,
  })
  rows.push({
    label: 'Where you left her',
    yours:
      `PEEP ${now.peep}, oxygen ${vitals.oxygen}%${trapping ? `, rate ${now.rate}` : ''}. SpO₂ ${r0(vitals.spo2)}%, BP ${r0(vitals.systolic)}/${r0(vitals.diastolic)}.` +
      (left
        ? run.refused
          ? ` You tried to leave ${run.refused === 1 ? 'once' : `${run.refused} times`} before this.`
          : ''
        : ' You had not settled on it.'),
    expected: trapping
      ? `PEEP ${OBSTRUCTION_PEEP} or less, a slow rate, intrinsic PEEP down and the pressure back.`
      : 'Anywhere from PEEP 8 to 12, with enough oxygen for a saturation of 88–95%.',
    met: left !== null && run.refused === 0,
  })
  return { rows, teaching: teachingFor(variant) }
}

/** MV-01's explanation, without its first sentence where the heading already says it. */
const tradeoff = ventilationCaseExplanation('MV-01')

function teachingFor(variant: PeepVariant): { heading: string; text: string }[] {
  if (variant === 'case-1')
    return [
      {
        heading: 'This lung opened.',
        text: 'The same 420 ml needed about 16 cmH₂O of driving pressure at PEEP 5 and about 12 from PEEP 8. Compliance improved and shunt fell, so the saturation rose with it and the blood pressure held.',
      },
      {
        heading: 'Why a range and not a number.',
        text: 'From 8 to 12 the driving pressure is flat, so any of those can be defended: 12 gives a little more oxygen, 8 a lower plateau. At 14 the lung overdistends. The plateau goes over 30, the driving pressure jumps and the blood pressure falls, while the saturation still looks better than where you started.',
      },
      { heading: 'The tradeoff.', text: tradeoff },
    ]
  if (variant === 'case-2')
    return [
      {
        heading: 'This lung was already open.',
        text: 'At PEEP 12 the plateau was about 24 and the driving pressure about 12. At 14 the same breath needs about 22, the plateau goes over 30 and the blood pressure falls. That is overdistension, and here the saturation falls too.',
      },
      {
        heading: 'What raises the saturation.',
        text: 'Oxygen. FiO₂ changes the oxygen concentration at the airway; PEEP helps only while there is lung left to hold open. She was on 45%, so there was room. Going down to 10 or 8 keeps the same driving pressure, but on 45% oxygen her saturation settles near 82% or 78%. Going back to 5 lets the lung close again.',
      },
      { heading: 'The tradeoff.', text: tradeoff },
    ]
  return [
    {
      heading: 'The plateau misled.',
      text: 'A plateau of 27 on a set PEEP of 5 looks like a stiff lung with a driving pressure of 22. The expiratory hold found a total PEEP of about 20, so the driving pressure is about 7. The lung is not stiff. It is full. The other clue was on the screen all along: expiratory flow had not reached zero when the next breath began.',
    },
    {
      heading: 'Why more PEEP does not help her.',
      text: 'PEEP you add goes straight onto the plateau and leaves the trapped gas where it is, so total PEEP rises and the blood pressure drifts down. Trapped gas is what is holding her pressure down; when it leaves, the pressure comes back.',
    },
    {
      heading: 'Give her time to exhale.',
      text: `In severe asthma on controlled ventilation the table reads: rate ${N('obstruction-rate')}, flow ${N('obstruction-flow')}, set PEEP ${N('obstruction-peep')}. The rate does most of the work. PaCO₂ rises when you slow the rate, and that is accepted; repeat the gas. Raising the rate to bring it down leaves even less time to exhale.`,
    },
    {
      heading: 'If she were crashing.',
      text: 'Severe shock from trapped gas is treated before it is measured: disconnect the circuit and let her exhale while the airway and oxygenation are looked after, then slow the rate. Bronchodilators work over 5 to 15 minutes.',
    },
  ]
}

export function expertPath(variant: PeepVariant): string[] {
  const both =
    'Tools, then Inspiratory hold. Let a few breaths go by, then Expiratory hold. Plateau minus total PEEP is the driving pressure.'
  if (variant === 'case-1')
    return [
      both + ' About 21 minus 5 is 16.',
      'Raise PEEP to 8 and hold: driving pressure falls to about 12, and the saturation climbs.',
      'Raise PEEP to 12 and hold: driving pressure is still about 12 and the plateau is about 24.',
      'Stop there. Once the saturation is 88% or more and the blood pressure has held, leave her between 8 and 12.',
    ]
  if (variant === 'case-2')
    return [
      both + ' About 24 minus 12 is 12.',
      'Try the step you were asked for: PEEP 14, and hold. The plateau is about 36, the driving pressure about 22, and the blood pressure starts to fall.',
      'Come straight back down to 10 and hold: driving pressure is about 12 again.',
      'Turn oxygen up to 60%, wait for the saturation to reach 88%, and leave her between 8 and 12.',
    ]
  return [
    both +
      ' About 27 minus 20 is 7. The expiratory hold is the news: 15 of that 20 is trapped gas.',
    'Leave PEEP at 5. Look at the expiratory flow: it has not reached zero when the next breath starts.',
    'Bring the rate down to 14. Give her a few breaths and repeat the expiratory hold: total PEEP falls to about 8.',
    'Watch the blood pressure come back, then leave her there. Repeat the gas, and treat the bronchospasm.',
  ]
}
