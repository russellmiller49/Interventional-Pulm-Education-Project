import type {
  CirculationParameters,
  HemodynamicCaseDefinition,
  HemodynamicInterventionDefinition,
} from '../engine'
import { SHARED_CRITICAL_CARE_THRESHOLDS } from '@/features/critical-care/content/sharedClinicalThresholds'
import { HEMODYNAMIC_CLINICAL_THRESHOLDS } from './clinicalThresholds'
import {
  HEMODYNAMICS_NUMBERS,
  type HEMODYNAMICS_CARDIOGENIC_PATTERNS,
  type HEMODYNAMICS_OBSTRUCTIVE_PATTERNS,
  type HEMODYNAMICS_SHOCK_PROFILES,
} from './teachingNumbers'

const mapLowThresholdMmHg = SHARED_CRITICAL_CARE_THRESHOLDS.meanArterialPressure.lowMmHg
const pulmonaryHypertensionThresholds = HEMODYNAMIC_CLINICAL_THRESHOLDS.pulmonaryHypertension
const mapRecoveryCriterion = {
  metric: 'mapMmHg',
  operator: 'at-least',
  value: mapLowThresholdMmHg,
  label: `MAP ≥ ${mapLowThresholdMmHg} mmHg`,
} as const

const sharedSources = [
  'pac-waveforms-part-1-2021',
  'pac-derived-part-2-2021',
  'esicm-shock-2025',
  'master-hemodynamics-reference',
  'icu-hemodynamics-model-v1',
] as const

/**
 * A quiet, normal adult circulation — the point every case departs from, and the patient the
 * Learn sections run on: a learner meets the normal state before any fault is put in front of it.
 */
export const normalCirculationParameters: CirculationParameters = {
  heartRateBpm: 82,
  respiratoryRateBpm: 18,
  bodySurfaceAreaM2: 1.9,
  referenceCardiacOutputLMin: 5.5,
  circulatingVolumeFraction: 1,
  stressedVenousVolumeMl: 900,
  venousComplianceMlMmHg: 100,
  systemicVascularResistanceDynSecCm5: 950,
  pulmonaryVascularResistanceWU: 1.5,
  systemicArterialComplianceMlMmHg: 1.6,
  pulmonaryArterialComplianceMlMmHg: 4.5,
  leftVentricularContractility: 1,
  rightVentricularContractility: 1,
  leftVentricularCompliance: 1,
  rightVentricularCompliance: 1,
  rightAtrialPressureSetPointMmHg: 3,
  leftAtrialPressureSetPointMmHg: 8,
  pericardialPressureMmHg: 0,
  peepCmH2O: 5,
  pleuralPressureSwingMmHg: 3,
  arterialOxygenSaturationPercent: 97,
  mixedVenousOxygenSaturationPercent: 65,
  tricuspidRegurgitationSeverity: 0,
  shuntFraction: 0.05,
  rhythmRegularity: 1,
  spontaneousBreathingFraction: 0,
  fluidResponsiveness: 0.35,
}

function intervention(
  definition: HemodynamicInterventionDefinition,
): HemodynamicInterventionDefinition {
  return definition
}

/*
 * A leg raise is read on a real-time flow measure, and this monitor has none. The learner follows
 * it on the labelled model-only flow; a thermodilution series is too slow for it at the bedside.
 */
const plr = intervention({
  id: 'passive-leg-raise',
  label: 'Passive leg raise (a reversible preload challenge)',
  shortLabel: 'PLR',
  category: 'assessment',
  description: `Transiently recruits venous blood, to see whether flow rises. Read flow at baseline, tilt the bed ${HEMODYNAMICS_NUMBERS.value('plr-position')}, read it during the raise, then return and read it again.`,
  response: `The leg raise begins. At the bedside, read it on a real-time flow measure such as arterial pulse contour, LVOT VTI or esophageal Doppler, because ${HEMODYNAMICS_NUMBERS.value('plr-timing')}. A thermodilution series is too slow for that. This monitor has no real-time flow channel, so follow the model-only flow under Compare the response.`,
  onsetSeconds: 5,
  recoverySeconds: 35,
  parameterDeltas: { circulatingVolumeFraction: 0.08 },
})

const fluidStep = intervention({
  id: 'fluid-250',
  label: 'Give 250 mL of crystalloid',
  shortLabel: 'Fluid +250 mL',
  category: 'preload',
  description: `A fluid bolus. Fluid responsiveness: ${HEMODYNAMICS_NUMBERS.value('fluid-responsiveness')}.`,
  response: 'The bolus equilibrates over 15–30 seconds here. Reassess flow and congestion.',
  onsetSeconds: 12,
  repeatable: true,
  parameterDeltas: { circulatingVolumeFraction: 0.075, stressedVenousVolumeMl: 180 },
})

const norepinephrine = intervention({
  id: 'norepinephrine-up',
  label: `Start or raise norepinephrine (reference range ${HEMODYNAMICS_NUMBERS.value('norepinephrine-dose')})`,
  shortLabel: 'Norepinephrine ↑',
  category: 'vascular-tone',
  description: 'Raises systemic vascular tone, with a little inotropy.',
  response: 'Systemic vascular tone rises over several seconds; MAP response depends on flow.',
  onsetSeconds: 7,
  repeatable: true,
  parameterDeltas: { systemicVascularResistanceDynSecCm5: 340, leftVentricularContractility: 0.04 },
})

const vasopressin = intervention({
  id: 'vasopressin-add',
  label: `Add vasopressin (reference range ${HEMODYNAMICS_NUMBERS.value('vasopressin-dose')})`,
  shortLabel: 'Vasopressin +',
  category: 'vascular-tone',
  description: 'Adds a non-catecholamine vasopressor.',
  response: 'Vascular tone rises modestly; observe MAP and peripheral perfusion together.',
  onsetSeconds: 9,
  parameterDeltas: { systemicVascularResistanceDynSecCm5: 210 },
})

const dobutamine = intervention({
  id: 'dobutamine-up',
  label: `Start or raise dobutamine (reference range ${HEMODYNAMICS_NUMBERS.value('dobutamine-dose')})`,
  shortLabel: 'Dobutamine ↑',
  category: 'inotropy',
  description: 'Adds inotropy and a little vasodilation.',
  response:
    'Contractility and forward flow increase over 10–20 seconds here; check MAP and watch for ectopy.',
  onsetSeconds: 10,
  repeatable: true,
  parameterDeltas: {
    leftVentricularContractility: 0.28,
    rightVentricularContractility: 0.1,
    systemicVascularResistanceDynSecCm5: -70,
    heartRateBpm: 4,
  },
})

const milrinone = intervention({
  id: 'milrinone-up',
  label: `Start or raise milrinone (reference range ${HEMODYNAMICS_NUMBERS.value('milrinone-dose')})`,
  shortLabel: 'Milrinone ↑',
  category: 'inotropy',
  description: 'Adds inotropy with pulmonary and systemic vasodilation.',
  response: 'RV/LV contractility rises as vascular resistance falls; monitor systemic pressure.',
  onsetSeconds: 16,
  repeatable: true,
  parameterDeltas: {
    leftVentricularContractility: 0.16,
    rightVentricularContractility: 0.25,
    pulmonaryVascularResistanceWU: -0.8,
    systemicVascularResistanceDynSecCm5: -110,
  },
})

const diuresis = intervention({
  id: 'diuresis-step',
  label: 'Increase diuresis',
  shortLabel: 'Diuresis ↑',
  category: 'decongestion',
  description: 'Lowers filling volume gradually.',
  response: 'Filling pressures fall gradually. Reassess flow, renal perfusion and congestion.',
  onsetSeconds: 24,
  repeatable: true,
  parameterDeltas: {
    circulatingVolumeFraction: -0.08,
    rightAtrialPressureSetPointMmHg: -1,
    leftAtrialPressureSetPointMmHg: -2,
  },
})

const systemicPulmonaryVasodilator = intervention({
  id: 'systemic-pulmonary-vasodilator',
  label: 'Start or raise a systemic pulmonary vasodilator',
  shortLabel: 'Systemic PVD ↑',
  category: 'pulmonary-vascular',
  description: 'Lowers PVR but can also lower systemic vascular tone.',
  response: 'PVR falls, but systemic pressure also declines; inspect RV flow and MAP together.',
  onsetSeconds: 14,
  parameterDeltas: {
    pulmonaryVascularResistanceWU: -1.4,
    systemicVascularResistanceDynSecCm5: -240,
  },
})

const inhaledPulmonaryVasodilator = intervention({
  id: 'inhaled-pulmonary-vasodilator',
  label: 'Start or raise an inhaled pulmonary vasodilator',
  shortLabel: 'Inhaled PVD ↑',
  category: 'pulmonary-vascular',
  description: 'Lowers PVR selectively, as a bridge while the cause is treated.',
  response: 'RV afterload falls over seconds with little systemic vasodilation.',
  onsetSeconds: 8,
  parameterDeltas: { pulmonaryVascularResistanceWU: -1.5, arterialOxygenSaturationPercent: 1 },
})

const decreasePeep = intervention({
  id: 'peep-down',
  label: 'Lower PEEP one step after respiratory review',
  shortLabel: 'PEEP ↓',
  category: 'ventilator',
  description: 'Lowers intrathoracic pressure; reassess oxygenation and recruitment afterwards.',
  response: 'Pleural-pressure transmission and RV impedance fall; reassess oxygenation and flow.',
  onsetSeconds: 6,
  parameterDeltas: { peepCmH2O: -3 },
})

const increasePeepUnsafe = intervention({
  id: 'peep-up-unsafe',
  label: 'Increase PEEP without a respiratory indication',
  shortLabel: 'PEEP ↑',
  category: 'ventilator',
  description: 'Raises intrathoracic pressure.',
  response: 'Venous return and RV output worsen as intrathoracic pressure rises.',
  onsetSeconds: 5,
  unsafe: true,
  critical: true,
  parameterDeltas: { peepCmH2O: 5, rightVentricularContractility: -0.08 },
})

const reperfusion = intervention({
  id: 'pe-reperfusion',
  label: 'Reperfuse the pulmonary embolus',
  shortLabel: 'PE reperfusion',
  category: 'definitive',
  description:
    'The definitive treatment once the embolus is confirmed; lysis, catheter or surgery, depending on the patient.',
  response: 'The obstruction begins to resolve; PAP and RV loading improve with a delay.',
  onsetSeconds: 20,
  parameterDeltas: { pulmonaryVascularResistanceWU: -3.6, rightVentricularContractility: 0.12 },
})

const pericardialDrainage = intervention({
  id: 'pericardial-drainage',
  label: 'Drain the pericardium now',
  shortLabel: 'Pericardial drainage',
  category: 'definitive',
  description: 'Echo-guided drainage is the treatment for tamponade; volume is a bridge.',
  response: 'Pericardial constraint falls and biventricular filling/flow begin to recover.',
  onsetSeconds: 8,
  parameterDeltas: { pericardialPressureMmHg: -14, referenceCardiacOutputLMin: 0.5 },
})

const correctMeasurement = intervention({
  id: 'correct-measurement-system',
  label: 'Re-level, re-zero, inspect tubing, and repeat the fast-flush check',
  shortLabel: 'Restore signal system',
  category: 'assessment',
  description: 'Fix the signal before treating the patient when the numbers do not fit.',
  response:
    'Hydrostatic offset and dynamic-response artifacts are corrected. Re-read the waveform.',
  onsetSeconds: 1,
  parameterDeltas: {},
})

const repositionCatheter = intervention({
  id: 'reposition-catheter',
  label: 'Deflate and return the catheter to a confirmed PA position',
  shortLabel: 'Restore PA position',
  category: 'assessment',
  description:
    'Returns a tip that has wedged spontaneously, or is against the wall, to a confirmed PA position before a wedge is taken or a cardiac output is measured.',
  response:
    'A pulsatile PA waveform returns; repeat measurements only after position confirmation.',
  onsetSeconds: 1,
  parameterDeltas: {},
})

const repeatThermodilution = intervention({
  id: 'repeat-valid-thermodilution',
  label: 'Repeat thermodilution with standardized technique',
  shortLabel: 'Repeat valid CO',
  category: 'assessment',
  description:
    'Obtain at least three internally consistent curves after signal and catheter validation.',
  response: 'The monitor is ready for a standardized series of up to six trials.',
  onsetSeconds: 1,
  parameterDeltas: {},
})

const commonMechanisms = [
  { id: 'underfilled', label: 'Underfilled, preload-responsive circulation' },
  { id: 'vasodilatory', label: 'Vasodilatory/distributive shock' },
  { id: 'lv-congestive-pump-failure', label: 'LV-predominant pump failure with congestion' },
  { id: 'acute-pulmonary-obstruction', label: 'Acute pulmonary obstruction with RV shock' },
  {
    id: 'chronic-precapillary-rv-failure',
    label: 'Decompensated chronic pre-capillary PH with RV failure',
  },
  {
    id: 'transmitted-pressure-congestion',
    label: 'Post-capillary congestion plus intrathoracic-pressure transmission',
  },
  { id: 'tamponade', label: 'Pericardial constraint/tamponade physiology' },
  { id: 'artifact', label: 'Measurement-system and catheter artifact' },
] as const

const commonPriorities = [
  { id: 'validate-preload', label: 'Validate dynamic preload responsiveness before more fluid' },
  {
    id: 'restore-map',
    label: `Restore vascular tone to a MAP of about ${mapLowThresholdMmHg} mmHg`,
  },
  {
    id: 'restore-lv-flow-decongest',
    label: 'Restore LV forward flow while actively limiting pulmonary congestion',
  },
  {
    id: 'bridge-and-reperfuse',
    label: 'Support the acutely failing RV while activating definitive PE treatment',
  },
  {
    id: 'selective-rv-support',
    label: 'Reduce chronic pulmonary vascular load while preserving systemic pressure',
  },
  {
    id: 'separate-transmural-load',
    label: 'Separate transmitted pressure from congestion, then reassess both',
  },
  {
    id: 'relieve-constraint',
    label: 'Drain the pericardium now; give volume while you set up',
  },
  { id: 'validate-signal', label: 'Validate the signal before treating the displayed number' },
] as const

const standardThermodilution = {
  injectateVolumeMl: 10,
  injectateTemperatureC: 5,
  maximumTrials: 6,
  minimumAcceptedTrials: 3,
} as const

export const hemodynamicCases: readonly HemodynamicCaseDefinition[] = [
  {
    id: 'HD-01',
    version: '1.0.0',
    station: 'preload-and-flow',
    title: 'A narrow pulse pressure after volume loss',
    shortTitle: 'Underfilled shock',
    minutes: 10,
    presentation:
      'An adult remains tachycardic with cool extremities after acute volume loss. The arterial trace is narrow; filling pressures are low.',
    learningObjectives: [
      'Read a passive leg raise as baseline, raise and return on a real-time flow measure before fluid.',
      'Reassess stroke volume and congestion after each 250 mL bolus.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 116,
      referenceCardiacOutputLMin: 6,
      circulatingVolumeFraction: 0.72,
      systemicVascularResistanceDynSecCm5: 1450,
      rightAtrialPressureSetPointMmHg: 1,
      leftAtrialPressureSetPointMmHg: 4,
      mixedVenousOxygenSaturationPercent: 57,
      fluidResponsiveness: 1,
    },
    initialMeasurementSystem: { zeroed: false },
    initialCatheterPosition: 'pa',
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'underfilled',
    correctPriorityId: 'validate-preload',
    interventions: [plr, fluidStep, norepinephrine, dobutamine, increasePeepUnsafe],
    requiredInterventionIds: ['passive-leg-raise', 'fluid-250'],
    unsafeInterventionIds: ['peep-up-unsafe'],
    successCriteria: [
      { metric: 'cardiacOutputLMin', operator: 'at-least', value: 4.5, label: 'CO ≥ 4.5 L/min' },
      mapRecoveryCriterion,
    ],
    guidedPrompt:
      'First prove that transient preload recruitment raises flow; a low RAP or PAWP alone is not the fluid decision.',
    debrief: [
      'Dynamic change in flow is more informative than an isolated filling pressure.',
      `A positive leg raise is ${HEMODYNAMICS_NUMBERS.value('plr-response')}, on a real-time flow measure, returning to baseline when the bed goes back.`,
      'Repeat 250 mL boluses only while flow keeps rising and congestion does not.',
    ],
    sourceIds: sharedSources,
    safetyCriticalErrorIds: ['peep-up-unsafe'],
  },
  {
    id: 'HD-02',
    version: '1.1.0',
    station: 'vascular-tone',
    title: 'Warm shock with a low diastolic pressure',
    shortTitle: 'Vasodilatory sepsis',
    minutes: 8,
    presentation:
      'An adult with suspected infection has warm extremities, a bounding pulse, low diastolic pressure, and persistent hypotension after initial resuscitation.',
    learningObjectives: [
      'Recognize low vascular tone with preserved/high flow.',
      'Use dynamic evaluation and serial perfusion review rather than reflex fluid.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 112,
      referenceCardiacOutputLMin: 7.2,
      circulatingVolumeFraction: 0.9,
      systemicVascularResistanceDynSecCm5: 520,
      systemicArterialComplianceMlMmHg: 1.9,
      mixedVenousOxygenSaturationPercent: 70,
      fluidResponsiveness: 0.45,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'vasodilatory',
    correctPriorityId: 'restore-map',
    interventions: [plr, fluidStep, norepinephrine, vasopressin, dobutamine],
    requiredInterventionIds: ['norepinephrine-up'],
    unsafeInterventionIds: ['fluid-250'],
    successCriteria: [mapRecoveryCriterion],
    guidedPrompt: `Start with a MAP target of about ${mapLowThresholdMmHg} mmHg, then individualize from serial perfusion review.`,
    debrief: [
      `Norepinephrine is the first vasopressor and vasopressin the usual second. The ranges listed with the drugs come from cardiogenic shock; in septic shock titrate to MAP and perfusion by your unit’s protocol, and the norepinephrine need can go higher.`,
      'Fluid is conditional on dynamic responsiveness and repeated evaluation.',
    ],
    sourceIds: [...sharedSources, 'ssc-sepsis-2026'],
    safetyCriticalErrorIds: [],
  },
  {
    id: 'HD-03',
    version: '1.1.0',
    station: 'pump-failure',
    title: 'Low flow with pulmonary congestion',
    shortTitle: 'LV cardiogenic shock',
    minutes: 10,
    presentation:
      'An adult has cool extremities, pulmonary edema, a high PAWP, and a low cardiac index despite compensatory vascular tone.',
    learningObjectives: [
      'Distinguish congestion from preload responsiveness.',
      'Balance inotropic flow support with decongestion and pressure.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 104,
      referenceCardiacOutputLMin: 5,
      circulatingVolumeFraction: 1.12,
      systemicVascularResistanceDynSecCm5: 1550,
      leftVentricularContractility: 0.42,
      leftVentricularCompliance: 0.5,
      leftAtrialPressureSetPointMmHg: 18,
      rightAtrialPressureSetPointMmHg: 7,
      mixedVenousOxygenSaturationPercent: 50,
      fluidResponsiveness: 0.1,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'lv-congestive-pump-failure',
    correctPriorityId: 'restore-lv-flow-decongest',
    interventions: [dobutamine, milrinone, diuresis, fluidStep, norepinephrine],
    requiredInterventionIds: ['dobutamine-up', 'diuresis-step'],
    unsafeInterventionIds: ['fluid-250'],
    successCriteria: [
      {
        metric: 'cardiacIndexLMinM2',
        operator: 'at-least',
        value: 2.2,
        label: 'CI ≥ 2.2 L/min/m²',
      },
      { metric: 'pawpMmHg', operator: 'at-most', value: 18, label: 'PAWP ≤ 18 mmHg' },
    ],
    guidedPrompt: `High filling pressure does not prove adequate forward flow. A common criterion for cardiogenic shock is a cardiac index ${HEMODYNAMICS_NUMBERS.value('cardiogenic-shock-ci')}. The numbers alone neither make nor exclude it: look for hypoperfusion.`,
    debrief: [
      `Inotrope first (dobutamine ${HEMODYNAMICS_NUMBERS.value('dobutamine-dose')}), a vasopressor to hold pressure, then decongest.`,
      'Echo is first-line imaging for the mechanism; the catheter follows flow and filling pressure as you treat.',
    ],
    sourceIds: sharedSources,
    safetyCriticalErrorIds: [],
  },
  {
    id: 'HD-04',
    version: '1.1.0',
    station: 'rv-afterload',
    title: 'Abrupt RV pressure overload',
    shortTitle: 'Acute PE / RV shock',
    minutes: 10,
    presentation:
      'An adult develops sudden hypoxemia, systemic hypotension, high RAP, high PAP, and a low-flow state with a relatively low PAWP.',
    learningObjectives: [
      'Recognize acute RV afterload failure.',
      'Use a selective bridge while activating definitive PE treatment.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 122,
      referenceCardiacOutputLMin: 5.5,
      pulmonaryVascularResistanceWU: 7,
      pulmonaryArterialComplianceMlMmHg: 1.5,
      rightVentricularContractility: 0.5,
      rightVentricularCompliance: 0.55,
      rightAtrialPressureSetPointMmHg: 6,
      leftAtrialPressureSetPointMmHg: 6,
      arterialOxygenSaturationPercent: 88,
      mixedVenousOxygenSaturationPercent: 48,
      fluidResponsiveness: 0.1,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'acute-pulmonary-obstruction',
    correctPriorityId: 'bridge-and-reperfuse',
    interventions: [
      inhaledPulmonaryVasodilator,
      systemicPulmonaryVasodilator,
      reperfusion,
      norepinephrine,
      fluidStep,
      increasePeepUnsafe,
    ],
    requiredInterventionIds: ['inhaled-pulmonary-vasodilator', 'pe-reperfusion'],
    unsafeInterventionIds: ['peep-up-unsafe', 'fluid-250'],
    successCriteria: [
      {
        metric: 'cardiacIndexLMinM2',
        operator: 'at-least',
        value: 2.2,
        label: 'CI ≥ 2.2 L/min/m²',
      },
      mapRecoveryCriterion,
    ],
    guidedPrompt:
      'The RV needs afterload relief and definitive treatment, not indiscriminate volume or higher intrathoracic pressure.',
    debrief: [
      'An inhaled pulmonary vasodilator is a bridge.',
      'Reperfusion is the treatment; volume and higher intrathoracic pressure both make the right ventricle worse.',
    ],
    sourceIds: sharedSources,
    safetyCriticalErrorIds: ['peep-up-unsafe'],
  },
  {
    id: 'HD-05',
    version: '1.2.0',
    station: 'pulmonary-hypertension',
    title: 'Decompensated pre-capillary PH with RV failure',
    shortTitle: 'Precapillary PH crisis',
    minutes: 10,
    presentation: `An adult with known pulmonary vascular disease is hypotensive, with a mean arterial pressure near 50 mmHg, a rising RAP, low output, high PAP, and PAWP ≤${pulmonaryHypertensionThresholds.preCapillaryPawpMaxMmHg} mmHg.`,
    learningObjectives: [
      `Apply the current >${pulmonaryHypertensionThresholds.elevatedPvrWoodUnits} WU pre-capillary definition.`,
      'Support RV flow while reducing afterload and avoiding systemic hypotension.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 110,
      referenceCardiacOutputLMin: 5,
      circulatingVolumeFraction: 1.04,
      pulmonaryVascularResistanceWU: 8,
      pulmonaryArterialComplianceMlMmHg: 1.2,
      rightVentricularContractility: 0.46,
      rightVentricularCompliance: 0.45,
      rightAtrialPressureSetPointMmHg: 7,
      leftAtrialPressureSetPointMmHg: 7,
      mixedVenousOxygenSaturationPercent: 48,
      tricuspidRegurgitationSeverity: 0.45,
      fluidResponsiveness: 0.1,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'chronic-precapillary-rv-failure',
    correctPriorityId: 'selective-rv-support',
    interventions: [
      inhaledPulmonaryVasodilator,
      systemicPulmonaryVasodilator,
      milrinone,
      norepinephrine,
      diuresis,
      fluidStep,
    ],
    requiredInterventionIds: ['inhaled-pulmonary-vasodilator', 'milrinone-up'],
    unsafeInterventionIds: ['fluid-250'],
    successCriteria: [
      {
        metric: 'cardiacIndexLMinM2',
        operator: 'at-least',
        value: 2.2,
        label: 'CI ≥ 2.2 L/min/m²',
      },
      { metric: 'rapMmHg', operator: 'at-most', value: 14, label: 'RAP ≤ 14 mmHg' },
    ],
    guidedPrompt: `Pre-capillary physiology is mPAP >${pulmonaryHypertensionThresholds.meanPapMmHg} mmHg, PAWP ≤${pulmonaryHypertensionThresholds.preCapillaryPawpMaxMmHg} mmHg, and PVR >${pulmonaryHypertensionThresholds.elevatedPvrWoodUnits} WU in current guidance.`,
    debrief: [
      `The model uses >${pulmonaryHypertensionThresholds.elevatedPvrWoodUnits} WU, not the historical 3-WU threshold.`,
      `Treatment evidence is less certain in the ${pulmonaryHypertensionThresholds.elevatedPvrWoodUnits}–3 WU range.`,
    ],
    sourceIds: [...sharedSources, 'esc-ers-ph-2022'],
    safetyCriticalErrorIds: [],
  },
  {
    id: 'HD-06',
    version: '1.1.0',
    station: 'congestion-and-peep',
    title: 'Post-capillary PH with biventricular congestion',
    shortTitle: 'Congestion + PEEP',
    minutes: 10,
    presentation:
      'An intubated adult has high RAP, elevated PAWP, secondary pulmonary hypertension, reduced flow, and substantial PEEP transmission.',
    learningObjectives: [
      'Separate post-capillary pressure from PVR.',
      'Reassess filling pressure and flow after decongestion and PEEP changes.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 96,
      referenceCardiacOutputLMin: 5.2,
      circulatingVolumeFraction: 1.16,
      systemicVascularResistanceDynSecCm5: 1200,
      pulmonaryVascularResistanceWU: 3,
      pulmonaryArterialComplianceMlMmHg: 2,
      leftVentricularContractility: 0.7,
      rightVentricularContractility: 0.72,
      leftVentricularCompliance: 0.55,
      rightVentricularCompliance: 0.65,
      rightAtrialPressureSetPointMmHg: 8,
      leftAtrialPressureSetPointMmHg: 18,
      peepCmH2O: 12,
      mixedVenousOxygenSaturationPercent: 54,
      fluidResponsiveness: 0.05,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'transmitted-pressure-congestion',
    correctPriorityId: 'separate-transmural-load',
    interventions: [diuresis, decreasePeep, dobutamine, fluidStep, inhaledPulmonaryVasodilator],
    requiredInterventionIds: ['diuresis-step', 'peep-down'],
    unsafeInterventionIds: ['fluid-250'],
    successCriteria: [
      { metric: 'pawpMmHg', operator: 'at-most', value: 18, label: 'PAWP ≤ 18 mmHg' },
      { metric: 'cardiacIndexLMinM2', operator: 'at-least', value: 2, label: 'CI ≥ 2.0 L/min/m²' },
    ],
    guidedPrompt:
      'Measured PAWP includes intrathoracic-pressure transmission; interpret it with end-expiratory technique and the ventilator context.',
    debrief: [
      'A PEEP change can alter both measured pressure and true loading.',
      'Preserve oxygenation/recruitment while testing hemodynamic effects.',
      'The PAWP of 18 mmHg is this case’s endpoint.',
    ],
    sourceIds: sharedSources,
    safetyCriticalErrorIds: [],
  },
  {
    id: 'HD-07',
    version: '1.0.0',
    station: 'obstructive-shock',
    title: 'Pressure equalization with a falling pulse pressure',
    shortTitle: 'Cardiac tamponade',
    minutes: 10,
    presentation:
      'An adult has tachycardia, a narrow pulse pressure, high and converging diastolic filling pressures, and respiratory variation in flow.',
    learningObjectives: [
      'Recognize pericardial constraint as an obstructive mechanism.',
      'Treat the cause: drain the effusion, with volume as a bridge.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 118,
      referenceCardiacOutputLMin: 5.5,
      circulatingVolumeFraction: 0.95,
      systemicVascularResistanceDynSecCm5: 1250,
      pericardialPressureMmHg: 14,
      rightAtrialPressureSetPointMmHg: 3,
      leftAtrialPressureSetPointMmHg: 7,
      pleuralPressureSwingMmHg: 6,
      mixedVenousOxygenSaturationPercent: 48,
      fluidResponsiveness: 0.4,
    },
    initialMeasurementSystem: { zeroed: false },
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'tamponade',
    correctPriorityId: 'relieve-constraint',
    interventions: [pericardialDrainage, fluidStep, norepinephrine, increasePeepUnsafe],
    requiredInterventionIds: ['pericardial-drainage'],
    unsafeInterventionIds: ['peep-up-unsafe'],
    successCriteria: [
      {
        metric: 'cardiacIndexLMinM2',
        operator: 'at-least',
        value: 2.2,
        label: 'CI ≥ 2.2 L/min/m²',
      },
      mapRecoveryCriterion,
    ],
    guidedPrompt:
      'Confirm with bedside echo and drain. Echo and drainage are the treatment; volume is a bridge while you set up.',
    debrief: [
      'Echocardiography confirms tamponade and guides the drain.',
      'Drainage is the treatment. Volume holds filling while you set up; a vasopressor does not fix it.',
    ],
    sourceIds: sharedSources,
    safetyCriticalErrorIds: ['peep-up-unsafe'],
  },
  {
    id: 'HD-08',
    version: '1.1.0',
    station: 'signal-validation',
    title: 'The numbers do not fit the patient',
    shortTitle: 'Artifacts and a spontaneous wedge',
    minutes: 12,
    presentation:
      'The monitor shows internally inconsistent pressures while bedside perfusion appears unchanged. The last cardiac outputs were reported as disagreeing with each other; their curves are not available in this case, so any cardiac output here has to be acquired again.',
    learningObjectives: [
      'Recognize hydrostatic and damping faults on the line, and a wedge tracing that appears with the balloon down.',
      'Treat a wedge tracing with the balloon down as a suspected spontaneous wedge: do not read it as a PAWP; do not flush; do not inflate. Withdraw until the pulmonary-artery tracing returns, and confirm it before another wedge.',
      'Restore the measurement chain before changing management.',
    ],
    initialParameters: {
      ...normalCirculationParameters,
      heartRateBpm: 88,
      referenceCardiacOutputLMin: 5.6,
    },
    initialMeasurementSystem: {
      zeroed: false,
      transducerLevelCm: 10,
      dampingRatio: 0.28,
      // Owner ruling hd-r1-false-wedge-fault (2026-11-14): the tip fault is a spontaneous wedge, a tip
      // that occludes a distal branch with the balloon down. That is the catheter's position below,
      // not a signal artifact; the line keeps its own three faults (level, zero, response).
      artifact: 'none',
      noiseAmplitudeMmHg: 0.8,
    },
    initialCatheterPosition: 'wedge',
    thermodilution: standardThermodilution,
    mechanismOptions: commonMechanisms,
    priorityOptions: commonPriorities,
    correctMechanismId: 'artifact',
    correctPriorityId: 'validate-signal',
    interventions: [
      correctMeasurement,
      repositionCatheter,
      repeatThermodilution,
      fluidStep,
      norepinephrine,
    ],
    requiredInterventionIds: [
      'correct-measurement-system',
      'reposition-catheter',
      'repeat-valid-thermodilution',
    ],
    unsafeInterventionIds: ['fluid-250', 'norepinephrine-up'],
    successCriteria: [
      {
        metric: 'cardiacOutputLMin',
        operator: 'at-least',
        value: 4.5,
        label: 'Validated CO ≥ 4.5 L/min',
      },
    ],
    guidedPrompt:
      'Internal inconsistency is a signal-validation problem until proven otherwise. Inspect level, zero, dynamic response, catheter position, and curve technique.',
    debrief: [
      'Hydrostatic error changes all displayed invasive pressures.',
      'A wedge tracing with the balloon down is a suspected spontaneous wedge: the tip has migrated and may be occluding a distal branch. Do not read the value as a PAWP; do not flush; do not inflate. Confirm the balloon is fully deflated, withdraw until the pulmonary-artery tracing returns, and confirm it before another wedge.',
      'It is not an incomplete balloon occlusion, which keeps pulmonary-artery pulsatility with the balloon up; not wall contact, which damps or flattens the tracing without giving it a wedge shape; and not an overdamped line, which blunts systolic and diastolic on every tracing from that line and shows on the fast-flush test.',
      'Reject a poor thermodilution curve; do not average it in.',
    ],
    sourceIds: [...sharedSources, 'monitor-workflow-supplied'],
    safetyCriticalErrorIds: [],
  },
] as const

/** The row of the shock-profile table each Practice case belongs to. HD-08 is a signal problem. */
export const hemodynamicCaseShockProfile: Readonly<
  Record<string, (typeof HEMODYNAMICS_SHOCK_PROFILES)[number]['id'] | null>
> = {
  'HD-01': 'hypovolemic',
  'HD-02': 'distributive',
  'HD-03': 'cardiogenic',
  'HD-04': 'obstructive',
  'HD-05': 'cardiogenic',
  'HD-06': 'cardiogenic',
  'HD-07': 'obstructive',
  'HD-08': null,
}

/** Which ventricle has failed in a Practice case, for the three cases on the cardiogenic row. */
export const hemodynamicCaseCardiogenicSide: Readonly<
  Record<string, (typeof HEMODYNAMICS_CARDIOGENIC_PATTERNS)[number]['id']>
> = {
  'HD-03': 'left-ventricular',
  'HD-05': 'right-ventricular',
  'HD-06': 'biventricular',
}

/** Which obstructive pattern a Practice case shows, for the two cases on that row. */
export const hemodynamicCaseObstructiveCause: Readonly<
  Record<string, (typeof HEMODYNAMICS_OBSTRUCTIVE_PATTERNS)[number]['id']>
> = {
  'HD-04': 'pulmonary-embolism',
  'HD-07': 'tamponade',
}

export const hemodynamicCaseById = new Map(
  hemodynamicCases.map((definition) => [definition.id, definition]),
)
