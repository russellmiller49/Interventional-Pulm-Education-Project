import { ECMO_NUMBERS } from './teachingNumbers'
import {
  registerCriticalCareDerivedValueGuides,
  type CriticalCareDerivedValueGuide,
} from '@/features/critical-care/content/derivedValueGuides'

/**
 * The ECMO value guides the foundation panels read.
 *
 * Circuit blood flow is a general ECMO quantity. `pVen`, `pInt` and `pArt` are CARDIOHELP/Getinge
 * channel labels, and `pArt` names a pressure inside the circuit, not the patient's arterial
 * pressure. Each channel guide carries the console's factory limits from the Instructions for Use
 * and, where the numbers register has one, the textbook operating range. Every number is read from
 * `ECMO_NUMBERS`.
 */
const IFU_APPLIES =
  'CARDIOHELP-i, US Instructions for Use Revision 2.3 (January 2025), software 03.04.10.00 or higher. Factory settings; your program may set its own limits.'

const referenceValues = (channel: string, statement: string) =>
  ({
    // Reference ids are globally unique across the whole registry, so this is built per channel.
    id: `ecmo.channel.${channel}.local-reference-values`,
    kind: 'device-specification',
    statement,
    appliesWhen: IFU_APPLIES,
    evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
  }) as const

const cardiohelpLabelBoundary = (channel: string, expansion: string) =>
  ({
    id: `ecmo.channel.${channel}.getinge-label`,
    kind: 'device-specification',
    statement: `"${channel}" is the CARDIOHELP/Getinge label for ${expansion}. It is this manufacturer's channel name, not standard ECMO vocabulary — another console may name the same measurement differently, or not report it at all.`,
    appliesWhen:
      'CARDIOHELP-i, US Instructions for Use Revision 2.3 (January 2025), software 03.04.10.00 or higher.',
    evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
  }) as const

const circuitBloodFlow: CriticalCareDerivedValueGuide = {
  id: 'ecmo.circuitBloodFlow',
  label: 'Flow (circuit blood flow)',
  unit: 'L/min',
  liveValueType: 'device-displayed',
  interpretation:
    'What the pump moved past the flow sensor on the return limb. It counts every litre the same way, including blood that was drained again immediately after being returned, so it is a measure of pump output rather than of the support the patient received.',
  references: [
    {
      // Deliberately NOT the manufacturer-label boundary the pressure channels carry. "Flow" is not
      // Getinge's word for anything — circuit blood flow is ECMO vocabulary. What belongs to the
      // device is the rest of this statement.
      id: 'ecmo.channel.Flow.general-concept-device-specific-measurement',
      kind: 'device-specification',
      statement:
        'Circuit blood flow is a general ECMO concept rather than a manufacturer term: every circuit has one and every console reports one. What is specific to the CARDIOHELP is the measurement — where the sensor sits on the return limb, what the console displays, when the value is available, and how it behaves when the sensor is disconnected or the pump is stopped. Another console measures the same physical quantity, and may site the sensor, display it, or withhold it differently.',
      appliesWhen:
        'CARDIOHELP-i, US Instructions for Use Revision 2.3 (January 2025), software 03.04.10.00 or higher, for the device-specific half. The concept itself applies to any ECMO circuit.',
      evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
    },
    referenceValues(
      'Flow',
      `Full support in an adult is about ${ECMO_NUMBERS.value('full-support-flow')} (Hei 2023). The console’s factory upper flow limit is ${ECMO_NUMBERS.value('flow-factory-limit')}. The pump runs from 0 to 5,000 rpm; the factory upper speed alarm limit is ${ECMO_NUMBERS.value('speed-factory-limit')}, monitored only in LPM mode.`,
    ),
  ],
  caveats:
    'Displayed flow and effective support come apart whenever blood is re-drained. In VV support the circuit adds no circulatory support at all, so this number is never a cardiac output.',
  doNotInfer:
    'Do not read a higher number as more support, and do not add it to native cardiac output to make a systemic flow.',
  conceptIds: ['cc.device.native-device-effective-flow', 'cc.circuit.recirculation'],
  reviewStatus: 'draft',
}

const drainagePressure: CriticalCareDerivedValueGuide = {
  id: 'ecmo.pVen',
  label: 'pVen (drainage-limb pressure)',
  unit: 'mmHg',
  liveValueType: 'device-displayed',
  interpretation:
    'Pressure measured on the drainage limb, before the pump — the suction side. It is normally negative, because the pump is pulling against it, and it becomes more negative as the circuit asks for more than the drainage can supply.',
  references: [
    cardiohelpLabelBoundary('pVen', 'the pressure on the drainage limb, upstream of the pump'),
    referenceValues(
      'pVen',
      `Factory limits: ${ECMO_NUMBERS.value('pven-factory-limits')}. The manual advises avoiding negative pressures ${ECMO_NUMBERS.value('negative-pressure-caution')} where possible, to prevent cavitation and hemolysis. One table in Schmidt 2022 lists ${ECMO_NUMBERS.value('pump-inlet-pressure-typical')} before the pump; values toward the deep end are not a target, and the same book places hemolysis risk beyond about −100 mmHg. As shipped, the console only alarms at these limits. With the pressure intervention switched on, as it is in this simulator, the console also slows the pump at the alarm limit and stops it beyond.`,
    ),
  ],
  caveats:
    'Cannula size and position, volume state and the flow being asked for all move it. It is a suction pressure inside tubing, not a measurement of the patient.',
  doNotInfer:
    'Do not read it as a central venous pressure. A sudden swing to a more negative value matters more than a steady one: it is the signature of drainage collapsing onto the cannula.',
  conceptIds: ['cc.circuit.pressure-zones', 'cc.measurement.measurand'],
  reviewStatus: 'draft',
}

const preMembranePressure: CriticalCareDerivedValueGuide = {
  id: 'ecmo.pInt',
  label: 'pInt (pre-membrane, internal pressure)',
  unit: 'mmHg',
  liveValueType: 'device-displayed',
  interpretation:
    'Pressure measured after the pump and before the membrane lung — internal to the circuit, between the two components. It is the higher of the two post-pump pressures, because the membrane still lies downstream of it.',
  references: [
    cardiohelpLabelBoundary(
      'pInt',
      'the internal pressure between the pump outlet and the membrane lung',
    ),
    referenceValues(
      'pInt',
      `Factory limits: ${ECMO_NUMBERS.value('pint-part-factory-limits')}. Schmidt 2022 gives ${ECMO_NUMBERS.value('pre-oxygenator-pressure-typical')} as the usual pressure at the oxygenator inlet.`,
    ),
  ],
  caveats:
    'It rises both when the membrane resists more and when everything downstream resists more. Read together with pArt: what separates those two situations is the gradient between them, not either value alone.',
  doNotInfer:
    'Do not read a rise here as a membrane verdict on its own — the return path is downstream of it too.',
  conceptIds: ['cc.circuit.pressure-zones', 'cc.membrane.resistance-and-aging'],
  reviewStatus: 'draft',
}

const returnPressure: CriticalCareDerivedValueGuide = {
  id: 'ecmo.pArt',
  label: 'pArt (return-limb circuit pressure)',
  unit: 'mmHg',
  liveValueType: 'device-displayed',
  interpretation:
    'Pressure measured in the post-oxygenator, return-side circuit tubing, as blood leaves the circuit for the patient. It reports what the circuit is pushing against on its way out.',
  references: [
    cardiohelpLabelBoundary(
      'pArt',
      'the pressure on the return limb, downstream of the membrane lung',
    ),
    {
      id: 'ecmo.pArt.not-patient-arterial-pressure',
      kind: 'device-specification',
      statement:
        'This is a pressure measurement in the post-oxygenator, return-side circuit tubing. It is not the patient’s arterial blood pressure — that comes from the independent monitor, not from this console.',
      appliesWhen:
        'Always. The name is the hazard: "pArt" reads like arterial blood pressure and is not.',
      evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
      caveat:
        'In VV ECMO the return cannula enters the venous circulation even though the returned blood is oxygenated, so the channel named pArt sits on a line returning to the venous side.',
    },
    referenceValues(
      'pArt',
      `Factory limits: ${ECMO_NUMBERS.value('pint-part-factory-limits')}. Schmidt 2022 gives ${ECMO_NUMBERS.value('post-oxygenator-pressure-typical')} as the usual pressure at the oxygenator outlet.`,
    ),
  ],
  caveats:
    'It rises with anything that obstructs the return path — cannula position, kinking, or the resistance the patient’s own circulation offers.',
  doNotInfer:
    'Do not read it as the patient’s arterial blood pressure and do not compare it with a MAP. In VV ECMO, do not read the word "arterial" as describing where the line returns to: the returned blood is oxygenated, but the cannula enters the venous circulation.',
  conceptIds: ['cc.circuit.pressure-zones', 'cc.measurement.measurand'],
  reviewStatus: 'draft',
}

const deltaPTrend: CriticalCareDerivedValueGuide = {
  id: 'ecmo.transmembraneDeltaP',
  label: 'Δp across the membrane',
  unit: 'mmHg',
  formula: 'pInt − pArt',
  liveValueType: 'derived',
  interpretation: `The gradient is a resistance multiplied by a flow, so it moves with blood flow even when the membrane has not changed. The usual range is ${ECMO_NUMBERS.value('pressure-drop-typical')} (Schmidt 2022) and the console’s factory upper limit is ${ECMO_NUMBERS.value('pressure-drop-factory-limit')}. Read it against this circuit’s own earlier value at a similar flow.`,
  references: [
    {
      id: 'ecmo.deltaP.own-baseline',
      kind: 'patient-baseline',
      statement:
        'A change from this circuit’s own earlier gradient, compared at a similar blood flow, is the interpretable quantity.',
      appliesWhen:
        'Any single circuit followed over time. Comparing two different circuits, oxygenators, or flows compares different things.',
      evidenceIds: ['elso-circuit-2022', 'bounded-educational-model'],
      caveat: 'A gradient read without its flow is not interpretable.',
    },
    {
      id: 'ecmo.deltaP.no-standard-cutoff',
      kind: 'device-specification',
      statement: `The console’s factory upper limit for the pressure drop is ${ECMO_NUMBERS.value('pressure-drop-factory-limit')}; the lower limit is deactivated. The manual calls the alarm low priority where it describes pressure-drop monitoring (p. 136) and lists the message among medium-priority messages (p. 165). The response it gives for a blocked oxygenator is to replace the disposable.`,
      appliesWhen: IFU_APPLIES,
      evidenceIds: ['ifu-us-2025-scope', 'ifu-anomaly-boundary'],
    },
  ],
  caveats:
    'Blood flow, viscosity, hematocrit, temperature, and the specific oxygenator all move this number without any change in membrane health.',
  doNotInfer:
    'Do not read a single gradient as a membrane verdict. A rising trend at a fixed flow, with falling post-oxygenator gas transfer, is what portends membrane failure.',
  conceptIds: ['cc.membrane.resistance-and-aging', 'cc.circuit.pressure-zones'],
  reviewStatus: 'draft',
}

const venousLineSaturation: CriticalCareDerivedValueGuide = {
  id: 'ecmo.venousLineSaturation',
  label: 'SvO₂ (venous line)',
  unit: '%',
  liveValueType: 'device-displayed',
  interpretation:
    'The console reports oxygen saturation in the disposable’s measuring cell, on the venous inlet of the oxygenator pump unit. It is drainage blood, which in VV is systemic venous return mixed with whatever fraction of freshly oxygenated blood is drawn straight back in.',
  references: [
    {
      id: 'ecmo.svo2.measuring-cell-location',
      kind: 'device-specification',
      statement:
        'The venous probe measures the venous blood parameters in the measuring cell, which is integrated in the oxygenator pump unit.',
      appliesWhen:
        'CARDIOHELP-i with the HLS Set Advanced disposable, US Instructions for Use Revision 2.3 (January 2025), software 03.04.10.00 or higher.',
      evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
    },
    {
      id: 'ecmo.svo2.display-range',
      kind: 'device-specification',
      statement:
        'The console displays this parameter across 40.0–99.9%; a value outside that range shows the unavailable indication instead of a number.',
      appliesWhen: 'The same device revision and software release.',
      evidenceIds: ['ifu-us-2025-scope'],
    },
    {
      id: 'ecmo.svo2.factory-limits',
      kind: 'device-specification',
      statement: `Factory lower warning limit for SvO₂: ${ECMO_NUMBERS.value('svo2-factory-limit')}. The same cell reports hemoglobin, with factory limits of ${ECMO_NUMBERS.value('hb-factory-limits')}.`,
      appliesWhen: IFU_APPLIES,
      evidenceIds: ['ifu-us-2025-scope', 'ifu-console-workflow'],
    },
  ],
  caveats:
    'Recirculation raises this number while the patient does worse, so a rising drainage saturation is a sign to investigate rather than reassurance.',
  doNotInfer:
    'Do not read this as the patient’s systemic mixed-venous saturation. Under VV recirculation the two move in opposite directions.',
  conceptIds: ['cc.circuit.recirculation', 'cc.measurement.measurand'],
  reviewStatus: 'draft',
}

const systemicVenousEstimate: CriticalCareDerivedValueGuide = {
  id: 'ecmo.systemicVenousSaturationEstimate',
  label: 'Systemic venous saturation (estimated)',
  unit: '%',
  liveValueType: 'estimated',
  interpretation:
    'A whole-body value this simulation infers from its own oxygen balance. No sensor on the circuit reads it, and the console never displays it.',
  references: [
    {
      id: 'ecmo.systemic-venous.model-estimate',
      kind: 'educational-model-boundary',
      statement:
        'This simulation estimates systemic venous saturation from arterial saturation, hemoglobin, systemic flow, and an oxygen consumption this simulation sets.',
      appliesWhen:
        'Inside this simulation only. It exists so the drainage-versus-systemic distinction can be shown at all, and carries no clinical authority.',
      evidenceIds: ['bounded-educational-model'],
    },
  ],
  caveats:
    'Every input to the estimate is itself modeled. It is shown beside the device value to make a distinction visible, not to be acted on.',
  doNotInfer:
    'Do not treat this as a measurement, and do not compare it with a real patient’s mixed-venous sample.',
  conceptIds: ['cc.measurement.measured-estimated-inferred', 'cc.circuit.recirculation'],
  reviewStatus: 'draft',
}

const oxygenConsumption: CriticalCareDerivedValueGuide = {
  id: 'ecmo.oxygenConsumption',
  label: 'Oxygen consumption (model input)',
  unit: 'mL/min',
  liveValueType: 'configured',
  /*
   * The physiology first, the boundary second.
   *
   * This read "A setting this simulation is given so its oxygen balance closes", which explains the
   * number's role in the software and not its role in the patient — so a learner met three
   * statements of what the number is not and none of what oxygen consumption is. The boundary is
   * unchanged and still the second sentence; `doNotInfer`, the kind badge and the applies-when line
   * are all still below it.
   */
  interpretation:
    'What the tissues take out of the blood each minute — the other side of the oxygen balance from delivery. In this simulation it is a fixed setting rather than something measured.',
  references: [
    {
      id: 'ecmo.vo2.authored-input',
      kind: 'educational-model-boundary',
      statement:
        'This simulation holds consumption at the same value in both reference circuits so its own oxygen balance stays consistent.',
      appliesWhen:
        'Inside this simulation only. It makes no claim about any patient’s metabolic rate.',
      evidenceIds: ['bounded-educational-model'],
    },
  ],
  caveats:
    'A real patient’s consumption varies with temperature, sedation, paralysis, agitation, and illness, none of which this model varies.',
  doNotInfer: 'Do not read this as a measured VO₂ or as a typical value to expect at the bedside.',
  conceptIds: ['cc.perfusion.oxygen-delivery-extraction'],
  reviewStatus: 'draft',
}

const recirculationAdjustedFlow: CriticalCareDerivedValueGuide = {
  id: 'ecmo.recirculationAdjustedCircuitFlow',
  label: 'Recirculation-adjusted circuit flow',
  unit: 'L/min',
  formula: 'circuit blood flow × (1 − recirculation fraction)',
  liveValueType: 'derived',
  interpretation:
    'Circuit flow with the immediately re-drained fraction removed. In VV it is the part of the pump’s output that does useful work; in VA recirculation is zero, so it simply equals displayed circuit flow.',
  references: [
    {
      id: 'ecmo.adjusted-flow.model-quantity',
      kind: 'educational-model-boundary',
      statement:
        'This simulation derives the adjusted flow from a modeled recirculation fraction rather than from a measurement. In a case that opens with established recirculation, that fraction rises once the circuit is asked for more flow than the case opened with, so this value can fall while the displayed L/min rises. On the reference circuit the fraction stays at its baseline, so this value rises with flow.',
      appliesWhen:
        'Inside this simulation only. It is not a quantity the console computes or displays.',
      evidenceIds: ['bounded-educational-model'],
    },
  ],
  caveats:
    'In VA this value says nothing about total systemic perfusion, which native cardiac output also contributes to.',
  doNotInfer:
    'Do not call the VA value effective systemic flow, and do not add it to native cardiac output to produce one.',
  conceptIds: ['cc.device.native-device-effective-flow', 'cc.circuit.recirculation'],
  reviewStatus: 'draft',
}

/**
 * Deliberately carries no band. The supplied sources do not give a universal "normal recirculation"
 * range, so the guide's whole job is to say what kind of number it is, what moves it inside this
 * simulation, and what it cannot be read as.
 */
const recirculationFraction: CriticalCareDerivedValueGuide = {
  id: 'ecmo.recirculationFraction',
  label: 'Recirculation fraction',
  formula: 'fraction of drained blood that is freshly returned circuit blood',
  liveValueType: 'derived',
  interpretation:
    'The share of what the circuit drains that is blood it returned a moment ago rather than systemic venous return. At the bedside it is a consequence of where the cannulae sit relative to one another, the volume state, and how hard the circuit is being asked to pull. In this simulation the case authors the share the cannula relationship starts at, and asking the circuit for more flow than the case opened with raises it from there.',
  references: [
    {
      id: 'ecmo.recirculation-fraction.authored-by-case',
      kind: 'educational-model-boundary',
      statement:
        'This simulation authors the starting recirculation share from the case. It does not vary that share with cannula position or volume state, which at the bedside are the things that set it.',
      appliesWhen:
        'Inside this simulation only. It exists so that the difference between displayed flow and the flow left after re-drainage can be shown at all.',
      evidenceIds: ['bounded-educational-model'],
    },
    {
      id: 'ecmo.recirculation-fraction.rises-with-speed',
      kind: 'educational-model-boundary',
      statement:
        'Once recirculation is established, raising the pump speed above the speed the case opened with raises the modeled share, so the flow left after re-drainage falls even though the displayed L/min rises.',
      appliesWhen:
        'Only above the case’s own starting speed, and only while the recirculation state is active. Lowering the speed does not move the share back below the value the case set: a cannula relationship is not undone by turning the pump down.',
      evidenceIds: ['bounded-educational-model'],
      caveat:
        'The rate at which the share rises is a teaching coefficient chosen for this simulation so the direction is unmistakable across the speed range, not a measured entrainment ratio. Read the direction, never the number.',
    },
    {
      id: 'ecmo.recirculation-fraction.mixture-relationship',
      kind: 'formula-definition',
      statement:
        'Drainage-limb saturation is modeled as the systemic venous value mixed with the returned post-membrane value in proportion to the recirculating share: pre-oxygenator = systemic + fraction × (post-oxygenator − systemic).',
      appliesWhen:
        'This simulation’s own mixing model. It is the definition the modeled numbers obey, not a validated bedside calculation for estimating recirculation from two saturations.',
      evidenceIds: ['bounded-educational-model'],
    },
  ],
  caveats:
    'The two saturations this relationship uses are themselves modeled, and one of them — the systemic venous value — has no sensor anywhere on the circuit.',
  doNotInfer:
    'Do not read this as a measured quantity, do not treat the rearranged relationship as a bedside formula for estimating recirculation, and do not carry the modeled speed-to-share relationship to a real circuit as a quantitative rule — the direction is the teaching point, not the size.',
  conceptIds: ['cc.circuit.recirculation', 'cc.device.native-device-effective-flow'],
  reviewStatus: 'draft',
}

/**
 * Per-signal display deadbands for the baseline review.
 *
 * They exist so a value moving in its last decimal does not read as movement. **A display aid for
 * this simulation and nothing else** — not a clinical tolerance, not a boundary of anything. The
 * guide below carries the same numbers as its own provenance so the two cannot drift apart, and
 * the panel prints the raw change beside every word they produce.
 *
 * Inclusive: a change exactly equal to a deadband reads as unchanged.
 */
export const ECMO_BASELINE_DISPLAY_DEADBANDS = Object.freeze({
  bloodFlow: 0.05,
  rpmSetpoint: 0,
  pVen: 2,
  pInt: 3,
  pArt: 3,
  deltaP: 2,
  sweepLpm: 0.05,
  spo2: 0.5,
  paCO2: 0.5,
  pH: 0.02,
  venousLineSaturation: 0.5,
  nativeCardiacOutputLpm: 0.1,
  recirculationAdjustedCircuitFlowLpm: 0.05,
  // Added for the VA track, which reads several signals the VV panels never show. They live here
  // for the same reason the rest do: a panel that classified with a number authored beside the
  // markup could drift from the guide that tells the learner what the classification means.
  postOxygenatorSaturation: 0.5,
  systemicVenousSaturationEstimate: 0.5,
  recirculationFraction: 0.005,
  rightRadialSpo2: 0.5,
  femoralArterialSpo2: 0.5,
  upperToLowerSaturationGap: 2,
  pulsePressure: 1,
  meanArterialPressure: 2,
  distalLimbNirs: 2,
})

const deadbandLabels: Readonly<Record<keyof typeof ECMO_BASELINE_DISPLAY_DEADBANDS, string>> = {
  bloodFlow: 'circuit blood flow, L/min',
  rpmSetpoint: 'pump speed, rpm',
  pVen: 'pVen, mmHg',
  pInt: 'pInt, mmHg',
  pArt: 'pArt, mmHg',
  deltaP: 'the membrane gradient, mmHg',
  sweepLpm: 'sweep, L/min',
  spo2: 'patient SpO₂',
  paCO2: 'the arterial carbon dioxide value, mmHg',
  pH: 'pH',
  venousLineSaturation: 'venous-line SvO₂',
  nativeCardiacOutputLpm: 'native cardiac output, L/min',
  recirculationAdjustedCircuitFlowLpm: 'recirculation-adjusted circuit flow, L/min',
  postOxygenatorSaturation: 'post-oxygenator saturation',
  systemicVenousSaturationEstimate: 'the modeled systemic venous saturation estimate',
  recirculationFraction: 'the recirculating share of drainage',
  rightRadialSpo2: 'right radial saturation',
  femoralArterialSpo2: 'femoral arterial saturation',
  upperToLowerSaturationGap: 'the difference between the femoral and right radial saturations',
  pulsePressure: 'pulse pressure, mmHg',
  meanArterialPressure: 'mean arterial pressure, mmHg',
  distalLimbNirs: 'distal limb near-infrared saturation',
}

/** Built from the constants above so the guide's own statement cannot drift from the behaviour. */
const deadbandStatement = Object.entries(ECMO_BASELINE_DISPLAY_DEADBANDS)
  .map(
    ([key, value]) =>
      `${deadbandLabels[key as keyof typeof ECMO_BASELINE_DISPLAY_DEADBANDS]} ${value}`,
  )
  .join('; ')

const baselineChange: CriticalCareDerivedValueGuide = {
  id: 'ecmo.baselineChangeFromEarlierValue',
  label: 'Change from this circuit’s earlier value',
  formula: 'value now − value earlier in this session',
  liveValueType: 'derived',
  interpretation:
    'The quantity a baseline review actually reads. It is defined for one circuit against itself over a window in which nothing was deliberately changed, and it does not transfer to another circuit, another cannula configuration, or another patient.',
  references: [
    {
      id: 'ecmo.baseline-change.own-earlier-value',
      kind: 'patient-baseline',
      statement:
        'A change from this circuit’s own earlier value, over a window in which the settings were not altered, is the interpretable quantity. The absolute values themselves depend on cannula size and position, patient size, temperature, hemoglobin, volume state, the device configuration and local protocol.',
      appliesWhen:
        'A single patient–circuit followed over time. Comparing two circuits, two cannula configurations, or two patients compares different things.',
      evidenceIds: ['elso-adult-vv-2021', 'ecmo-book-ch18', 'bounded-educational-model'],
      caveat:
        'A change read without knowing what else was altered in the same window is not interpretable.',
    },
    {
      id: 'ecmo.baseline-change.display-deadbands',
      kind: 'educational-model-boundary',
      statement: `This simulation calls a change higher, lower, or unchanged using a per-signal display deadband: ${deadbandStatement}. A change exactly equal to a deadband reads as unchanged.`,
      appliesWhen:
        'Inside this simulation only, as a display aid so that a value moving in its last decimal does not read as movement. It is not a clinical tolerance and marks no boundary of safety.',
      evidenceIds: ['bounded-educational-model'],
      caveat: 'The raw change is printed beside every word these deadbands produce.',
    },
  ],
  caveats:
    'A window of modeled seconds is not a bedside window. A real baseline is established and re-read over hours, and the slow drift a real circuit shows over that time has no counterpart here.',
  doNotInfer:
    'Do not read a display deadband as a tolerance for acceptable drift, do not treat a change inside one as established stability, and do not carry any of these numbers to another circuit or to a bedside.',
  conceptIds: ['cc.circuit.pressure-zones', 'cc.measurement.measured-estimated-inferred'],
  reviewStatus: 'draft',
}

export const ecmoDerivedValueGuideList = registerCriticalCareDerivedValueGuides([
  circuitBloodFlow,
  drainagePressure,
  preMembranePressure,
  returnPressure,
  deltaPTrend,
  venousLineSaturation,
  systemicVenousEstimate,
  oxygenConsumption,
  recirculationAdjustedFlow,
  recirculationFraction,
  baselineChange,
])

export const ecmoDerivedValueGuides = {
  circuitBloodFlow,
  pVen: drainagePressure,
  pInt: preMembranePressure,
  pArt: returnPressure,
  transmembraneDeltaP: deltaPTrend,
  venousLineSaturation,
  systemicVenousSaturationEstimate: systemicVenousEstimate,
  oxygenConsumption,
  recirculationAdjustedCircuitFlow: recirculationAdjustedFlow,
  recirculationFraction,
  baselineChangeFromEarlierValue: baselineChange,
} as const
