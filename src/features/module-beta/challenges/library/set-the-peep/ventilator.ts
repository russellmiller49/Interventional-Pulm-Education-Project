import { mechanicalVentilationCaseById } from '@/features/mechanical-ventilation/content/runtimeCases'
import {
  createInitialSimulationState,
  ventilationSimulationReducer,
  type VentilationAction,
  type VentilationCaseDefinition,
  type VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import {
  deriveEffectivePatient,
  deriveMeasurements,
  paO2ForSaturation,
} from '@/features/mechanical-ventilation/engine/physics'
import {
  advanceSimulation,
  applyIntervention,
  capturePhysiologyReference,
  reopenAlarmEpoch,
} from '@/features/mechanical-ventilation/engine/simulation'
import { DEVICE_ID } from '../peak-pressure-alarm/host'
import type meta from './meta'

/*
 * The three patients on the module's own physics.
 *
 * A plateau can be read only on a passive patient, and the module's two cases with the physiology
 * this challenge needs (MV-01, recruitment against overdistension; MV-06, gas trapping in asthma)
 * are both breathing, so every hold on them is flagged as not interpretable. Each patient here is
 * that case with the respiratory muscles at rest, opened at the settings the brief gives. The
 * lung's answer to PEEP, the gas trapping and the blood pressure all come from the case's own
 * rules; nothing is computed in this file.
 *
 * The module's reducer looks its case up by id. The physics functions take the case as an argument,
 * so the actions that run physics go to them directly and every other action goes to the reducer.
 */

export type PeepVariant = (typeof meta.variants)[number]

const caseOf = (id: string) => mechanicalVentilationCaseById.get(id)!

/** The case with its respiratory muscles at rest. */
function passive(base: VentilationCaseDefinition): VentilationCaseDefinition {
  return {
    ...base,
    initialPatient: {
      ...base.initialPatient,
      drive: {
        ...base.initialPatient.drive,
        // Below the set rate, so the ventilator starts every breath.
        neuralRatePerMin: 0,
        effortAmplitudeCmH2O: 0,
        variability: 0,
      },
      human: { ...base.initialPatient.human, sedationScore: -5, canCommunicate: false },
    },
  }
}

const recruiting = passive(caseOf('MV-01'))

/**
 * The same lung with PEEP already at 12 and oxygen at 45%. MV-01's own oxygenation relationship puts
 * its PaO2 there within 1 mmHg of the 54 it opens with at PEEP 5 and 60%, so both patients open on
 * the case's printed gas, saturation and blood pressure.
 */
const alreadyOpen: VentilationCaseDefinition = {
  ...recruiting,
  initialSettings: { ...recruiting.initialSettings, peepCmH2O: 12, oxygenPercent: 45 },
}

const asthma = passive(caseOf('MV-06'))
/** MV-06 before she arrests: hypotensive, with time to measure. Her gas is MV-06's; the rest is set here. */
const trapping: VentilationCaseDefinition = {
  ...asthma,
  initialPatient: {
    ...asthma.initialPatient,
    mechanics: {
      ...asthma.initialPatient.mechanics,
      // The rate, the flow and the airway produce the trapped gas (about what MV-06 prints, 18).
      intrinsicPeepCmH2O: 0,
    },
    gasExchange: {
      ...asthma.initialPatient.gasExchange,
      paO2MmHg: paO2ForSaturation(89),
      spo2Percent: 89,
    },
    hemodynamics: {
      heartRatePerMin: 118,
      systolicMmHg: 88,
      diastolicMmHg: 52,
      mapMmHg: 64,
      obstructiveShock: false,
    },
  },
}

export const definitions: Readonly<Record<PeepVariant, VentilationCaseDefinition>> = {
  'case-1': recruiting,
  'case-2': alreadyOpen,
  'case-3': trapping,
}

/** Long enough for the trapped volume and the breath schedule to settle before time zero. */
const HISTORY_SECONDS = 60

/**
 * Opens a patient the way the module opens a case: a minute of its own breaths before time zero,
 * then the presenting gas and circulation, with nothing recorded.
 */
export function openPatient(variant: PeepVariant): VentilationSimulationState {
  const definition = definitions[variant]
  const base = createInitialSimulationState(definition.id, 'practice', 1, DEVICE_ID)
  let running: VentilationSimulationState = {
    ...base,
    paused: false,
    simulationTime: -HISTORY_SECONDS,
    waveforms: [],
    patient: definition.initialPatient,
    ventilator: {
      ...base.ventilator,
      settings: {
        ...base.ventilator.settings,
        ...definition.initialSettings,
      } as typeof definition.initialSettings,
      breathClock: { periodSeconds: null, anchorSeconds: 0, nextOnsetSeconds: null },
    },
  }
  running = {
    ...running,
    measurements: deriveMeasurements(running, definition, definition.initialPatient),
  }
  for (let i = 0; i < HISTORY_SECONDS * 10; i += 1)
    running = advanceSimulation(running, 0.1, definition)
  const presented: VentilationSimulationState = {
    ...running,
    simulationTime: 0,
    patient: { ...definition.initialPatient, mechanics: running.patient.mechanics },
    trends: [],
    risk: base.risk,
    criticalErrors: [],
    holdRecords: [],
    interventions: [],
    lastResponse: null,
  }
  const opened = { ...presented, measurements: deriveMeasurements(presented, definition) }
  return reopenAlarmEpoch(
    { ...opened, physiologyReference: capturePhysiologyReference(opened, definition) },
    definition,
  )
}

/** The module's reducer, with this patient's physics. */
export function peepReducer(
  variant: PeepVariant,
  state: VentilationSimulationState,
  action: VentilationAction,
): VentilationSimulationState {
  const definition = definitions[variant]
  switch (action.type) {
    case 'TICK':
      return state.paused
        ? state
        : advanceSimulation(state, (action.seconds ?? 0.1) * state.speed, definition)
    case 'PERFORM_HOLD':
      // Parked, as the module parks it: the valves close at the next breath boundary.
      return state.ventilator.holdUntil !== null || state.paused
        ? state
        : { ...state, ventilator: { ...state.ventilator, pendingHold: action.hold } }
    case 'PERFORM_INTERVENTION':
      return applyIntervention(state, definition, action.interventionId)
    case 'SET_CONTROL': {
      const next = ventilationSimulationReducer(state, action)
      if (next === state) return state
      const patient = deriveEffectivePatient(next, definition)
      return { ...next, patient, measurements: deriveMeasurements(next, definition, patient) }
    }
    // A passive patient stays on volume control, where a plateau can be compared step to step.
    case 'SELECT_MODE':
    case 'CONFIRM_MODE':
    case 'LOAD_CASE':
    case 'CHANGE_DEVICE':
    case 'STEP_BREATH':
      return state
    default:
      return ventilationSimulationReducer(state, action)
  }
}
