'use client'

import { useEffect, useState } from 'react'
import type { CrrtFoundationTask } from '../content/foundationLessons'
import type { CrrtPressureSignalId } from '../content/circuitModel'
import {
  prismaxSimulatorHotspots,
  type PrismaxSimulatorHotspotId,
} from '../content/prismaxSimulator'
import { CRRT_SIMULATED_ALERT_BOUNDARY, crrtSimulatedAlertLabel } from '../content/alertLabels'
import { crrtHardwareFunctionTeaching } from '../content/operationalLessons'
import { crrtDeliveryStateWords } from '../content/stateLabels'
import {
  CRRT_FILTRATION_FRACTION_SHORT_NAME,
  formatCrrtFiltrationFraction,
} from '../content/filtrationFraction'
import { selectCrrtFiltrationFraction } from '../engine/circuitDelivery'
import { totalExternalInputRateMlHour, totalExternalOutputRateMlHour } from '../engine/fluidModel'
import type { CrrtLearnEvidence } from '../learnEvidence'
import {
  formatCrrtBalanceMl,
  selectCrrtBalanceFeedback,
  type CrrtBalanceFeedback,
} from '../balanceFeedback'
import {
  crrtLearnRunLabels,
  crrtRecordedDeliveryIntervals,
  crrtRecordedFluidChart,
  crrtValidBalanceResponse,
  nextCrrtOperationalCommand,
  selectCrrtOperationalDisplay,
  type CrrtOperationalAction,
  type CrrtOperationalRun,
} from '../operationalModel'
import { CrrtFoundationToolView } from './CrrtFoundationTools'
import { CrrtLivePressureDevice } from './CrrtLivePressureDevice'
import { CrrtPilotCircuit } from './CrrtPilotCircuit'
import { PrismaxPilotInterface, PrismaxStaticDeviceReference } from './PrismaxPilotInterface'
import styles from './crrt-foundations.module.css'

const number = (value: number | null, digits = 1) =>
  value === null ? 'Unavailable' : value.toLocaleString('en-US', { maximumFractionDigits: digits })
export const crrtLearnClock = (seconds: number) =>
  `${Math.floor(seconds / 3600)}h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')}m`

export function CrrtOperationalTool({
  task,
  run,
  onAction,
  onReady,
}: {
  task: CrrtFoundationTask
  run?: CrrtOperationalRun
  onAction: (action: CrrtOperationalAction) => void
  onReady: (response: string) => void
}) {
  const [selected, setSelected] = useState<CrrtPressureSignalId>('access')
  if (task.operation === 'hardware') return <HardwareOrientation onReady={onReady} />
  if (!run) return null
  const session = run.session
  const simulation = session.simulation
  const operations = selectCrrtOperationalDisplay(run)
  const command = nextCrrtOperationalCommand(run, task.operation)
  const latestIntervention = [...session.timeline]
    .reverse()
    .find((event) => event.type === 'intervention-performed')
  const response = session.caseDefinition.interventions.find(
    (i) => i.id === latestIntervention?.referenceId,
  )?.response
  const chartOnly = task.operation === 'balance' || task.operation === 'missing-chart'
  const showPressures = task.operation === 'normal' || task.operation?.startsWith('alarm-')
  return (
    <section className={styles.operational} aria-label="Current run and recorded observations">
      <h3>Current run and recorded observations</h3>
      <p className={styles.caption} data-run-id={run.id}>
        {crrtLearnRunLabels[run.id]} · event {session.timeline.length} · clock{' '}
        {crrtLearnClock(simulation.simulationTimeSeconds)}. All values below belong to this run. A
        new run starts with its own clock and record.
      </p>
      {chartOnly ? (
        <FluidChart run={run} missingUrine={task.operation === 'missing-chart'} />
      ) : (
        <>
          {/* Four parts in reading order. They are plain groups (no box of their own) except in
              a lesson's picture pane, which leads with the action and the instrument it changes
              (`crrt-foundations.module.css`). */}
          <div className={styles.runPart} data-run-part="summary">
            <PatientAndDelivery run={run} />
          </div>
          <div className={styles.runPart} data-run-part="action">
            {command ? (
              <div className={styles.observation}>
                <p>{command.explanation}</p>
                <button type="button" onClick={() => onAction({ type: 'command', id: command.id })}>
                  {command.label}
                </button>
              </div>
            ) : null}
            {response && run.id !== 'workflow' && run.id !== 'delivery' ? (
              <p role="status" className={styles.observation}>
                {response}
              </p>
            ) : null}
          </div>
          <div className={styles.runPart} data-run-part="instrument">
            {task.operation === 'setup' ? (
              <>
                <p className={styles.caption}>
                  Enter → review/apply → complete modeled preparation → start. End treatment and
                  reload are outside this task; use Restart lesson to begin again.
                </p>
                {simulation.device.deliveryState !== 'running' ? (
                  <PrismaxPilotInterface
                    presentation="guided-setup"
                    caseContext={{
                      caseId: session.caseDefinition.id,
                      title: 'CVVHD setup with an 80 kg patient',
                      pathway: 'learn',
                    }}
                    state={session.interfaceState}
                    dispatch={(action) => onAction({ type: 'device', action })}
                    operationsDisplay={operations}
                  />
                ) : (
                  <p role="status" className={styles.observation}>
                    The modeled treatment has started. The applied settings are shown above; no
                    observation time or delivery volume has yet accumulated. Continue to record the
                    normal reference.
                  </p>
                )}
              </>
            ) : null}
            {showPressures ? (
              <>
                <CrrtLivePressureDevice
                  operations={operations}
                  selectedSignalId={selected}
                  onSelectSignal={setSelected}
                >
                  <CrrtPilotCircuit
                    bloodFlow={operations.treatmentContext.bloodFlow}
                    presentation="live-focused"
                    overlayId="cvvhd"
                    running={simulation.device.bloodPumpRunning}
                    setReady={
                      simulation.access.status === 'configured' &&
                      simulation.access.accessConnected &&
                      simulation.access.returnConnected
                    }
                    fluidsReady={simulation.circuit.bags.every((b) => b.connected && !b.scaleOpen)}
                    bloodFlowMlMin={operations.flows?.bloodFlowMlMin ?? null}
                    dialysateFlowMlHour={operations.flows?.dialysateFlowMlHour ?? null}
                    patientFluidRemovalMlHour={operations.flows?.patientFluidRemovalMlHour ?? null}
                    flows={operations.flows}
                    highlightedSignalId={selected}
                    pressure={{
                      access: operations.pressures.accessPressureMmHg,
                      filter: operations.pressures.filterPressureMmHg,
                      return: operations.pressures.returnPressureMmHg,
                      effluent: operations.pressures.effluentPressureMmHg,
                      TMP: operations.pressures.transmembranePressureMmHg,
                      filterDrop: operations.pressures.filterPressureDropMmHg,
                    }}
                  />
                </CrrtLivePressureDevice>
              </>
            ) : null}
          </div>
          <div className={styles.runPart} data-run-part="record">
            {showPressures && run.id === 'access' ? <AlarmRecord run={run} /> : null}
            {task.operation === 'net-change' || task.operation === 'net-observe' ? (
              <NetRemovalComparison run={run} />
            ) : null}
            {task.operation !== 'setup' ? <DeliveryTimeline run={run} /> : null}
          </div>
        </>
      )}
    </section>
  )
}

function HardwareOrientation({ onReady }: { onReady: (response: string) => void }) {
  const [regions, setRegions] = useState<readonly string[]>([])
  const [selectedRegion, setSelectedRegion] = useState<PrismaxSimulatorHotspotId>('solution-pumps')
  const [paths, setPaths] = useState(false)
  useEffect(() => {
    if (paths && regions.length === prismaxSimulatorHotspots.length)
      onReady('hardware-and-fluid-destinations-reviewed')
  }, [regions, paths, onReady])
  return (
    <section className={styles.operational} aria-label="Machine functions and fluid destinations">
      <h3>Machine functions and fluid destinations</h3>
      <PrismaxStaticDeviceReference
        orientation
        onSelectRegion={(id) => {
          setSelectedRegion(id)
          setRegions((previous) => (previous.includes(id) ? previous : [...previous, id]))
        }}
      />
      <p className={styles.observation} role="status">
        {crrtHardwareFunctionTeaching[selectedRegion]}
      </p>
      <p>
        {regions.length} of {prismaxSimulatorHotspots.length} hardware functions selected.
      </p>
      <h3>Follow the fluid destinations</h3>
      <p>
        The fixed circuit also shows conceptual replacement and PBP paths. Only the
        dialysate-supported CVVHD workflow is operational in the setup task that follows.
      </p>
      <CrrtFoundationToolView tool="fluid-walk" onReady={() => setPaths(true)} />
    </section>
  )
}

function PatientAndDelivery({ run }: { run: CrrtOperationalRun }) {
  const s = run.session.simulation
  const display = selectCrrtOperationalDisplay(run)
  const therapy = s.deliveredTherapy
  const f = display.flows
  const rates = s.scenario.externalFluidRates
  const filtration = selectCrrtFiltrationFraction(s)
  return (
    <>
      {run.id === 'access' || run.id === 'fluid' ? (
        <p>
          <strong>Case presentation:</strong> {run.session.caseDefinition.patientDescription}
        </p>
      ) : null}
      <p>
        <strong>Patient:</strong>{' '}
        {s.patient.status === 'configured'
          ? `${number(s.patient.bodyWeightKg)} kg`
          : 'Weight unavailable'}
        .{' '}
        {run.id === 'access'
          ? 'This case asks you to assess the patient and access path as a pressure pattern changes. Patient review actions record a case step; they do not simulate a physical examination.'
          : run.id === 'fluid'
            ? 'High external intake can leave whole-patient balance positive despite net CRRT removal. Review tolerance and fluid goals together.'
            : 'Reference for setup and fluid accounting; no kidney-recovery trajectory is modeled.'}
      </p>
      <dl className={styles.metrics}>
        <div>
          <dt>Applied modality / delivery state</dt>
          <dd>
            {display.modality?.toUpperCase() ?? 'Not applied'} ·{' '}
            {crrtDeliveryStateWords[s.device.deliveryState]}
          </dd>
        </div>
        <div>
          <dt>Applied blood flow</dt>
          <dd>{number(f?.bloodFlowMlMin ?? null)} mL/min</dd>
        </div>
        <div>
          <dt>Applied dialysate</dt>
          <dd>{number(f?.dialysateFlowMlHour ?? null)} mL/h</dd>
        </div>
        <div>
          <dt>Applied patient fluid removal</dt>
          <dd>{number(f?.patientFluidRemovalMlHour ?? null)} mL/h</dd>
        </div>
        <div data-crrt-filtration-fraction={filtration.status}>
          <dt>{CRRT_FILTRATION_FRACTION_SHORT_NAME}</dt>
          <dd>
            {filtration.fraction === null
              ? filtration.reason
              : formatCrrtFiltrationFraction(filtration.fraction)}
          </dd>
        </div>
        <div>
          <dt>Modeled pumps</dt>
          <dd>
            Blood: {s.device.bloodPumpRunning ? 'on' : 'off'} · Fluid:{' '}
            {s.device.fluidPumpsRunning ? 'on' : 'off'}
          </dd>
        </div>
        <div>
          <dt>Recorded effluent</dt>
          <dd>{number(therapy.cumulativeActualEffluentMl)} mL</dd>
        </div>
        <div>
          <dt>Recorded charting window / downtime</dt>
          <dd>
            {crrtLearnClock(therapy.chartingWindowSeconds)} /{' '}
            {crrtLearnClock(therapy.cumulativeDowntimeSeconds)}
          </dd>
        </div>
        <div>
          <dt>Recorded interval dose proxy</dt>
          <dd>{number(display.deliveredDoseMlKgHour, 2)} mL/kg/h</dd>
        </div>
        <div>
          <dt>Current external intake / output</dt>
          <dd>
            {number(totalExternalInputRateMlHour(rates))} /{' '}
            {number(totalExternalOutputRateMlHour(rates))} mL/h
          </dd>
        </div>
      </dl>
      <p className={styles.caption}>
        Applied flows remain settings while paused; they are not proof that fluid is moving.
        Recorded quantities come from the simulation’s integrated delivery over a common charting
        interval.
      </p>
      {display.cumulativeFluid.withheldReason ? (
        <p role="status">{display.cumulativeFluid.withheldReason}</p>
      ) : null}
    </>
  )
}

function AlarmRecord({ run }: { run: CrrtOperationalRun }) {
  const s = run.session.simulation
  const alarms = [...s.alarms, ...s.alarmHistory]
  return (
    <section aria-label="Alert and cause record">
      <h3>Alert and cause record</h3>
      <p>{CRRT_SIMULATED_ALERT_BOUNDARY}</p>
      {alarms.length ? (
        <ul>
          {alarms.map((a) => (
            <li key={a.id}>
              {crrtSimulatedAlertLabel(a.code)} ·{' '}
              {a.active ? 'cause still active' : 'cause resolved'} ·{' '}
              {a.acknowledgedAtSeconds === undefined
                ? 'not acknowledged'
                : `acknowledged at ${crrtLearnClock(a.acknowledgedAtSeconds)}`}
              {a.resolvedAtSeconds === undefined
                ? ''
                : ` · resolved at ${crrtLearnClock(a.resolvedAtSeconds)}`}
            </li>
          ))}
        </ul>
      ) : (
        <p>No active or historical alert in this run yet.</p>
      )}
      <p>
        Patient intake and non-CRRT output continue during a pause. A stopped blood pump changes
        pressure conditions; compare resumed pressure and new delivery before declaring this case
        restored.
      </p>
    </section>
  )
}

export function DeliveryTimeline({ run }: { run: CrrtOperationalRun }) {
  const intervals = crrtRecordedDeliveryIntervals(run)
  return (
    <section aria-label="Recorded delivery timeline">
      <h3>Recorded delivery timeline</h3>
      <p className={styles.caption}>
        On narrow screens, scroll across the table. With a keyboard, focus its region and use the
        left and right arrow keys.
      </p>
      {!intervals.length ? (
        <p>No observation interval has elapsed.</p>
      ) : (
        <div
          className={styles.tableScroll}
          role="region"
          aria-label="Recorded intervals; scroll horizontally if needed"
          tabIndex={0}
        >
          <table className={styles.table}>
            <caption>
              Actual interval totals · mL; downtime in minutes. End state describes the endpoint,
              not the entire preceding interval.
            </caption>
            <thead>
              <tr>
                <th scope="col">Interval</th>
                <th scope="col">Effluent</th>
                <th scope="col">Net CRRT removal</th>
                <th scope="col">External intake</th>
                <th scope="col">Non-CRRT output</th>
                <th scope="col">Downtime</th>
                <th scope="col">End state</th>
              </tr>
            </thead>
            <tbody>
              {intervals.map((r) => (
                <tr key={`${r.startSeconds}-${r.endSeconds}`}>
                  <th scope="row">
                    {crrtLearnClock(r.startSeconds)}–{crrtLearnClock(r.endSeconds)}
                  </th>
                  <td>{number(r.effluentMl)}</td>
                  <td>{number(r.removalMl)}</td>
                  <td>{number(r.externalInputMl)}</td>
                  <td>{number(r.externalOutputMl)}</td>
                  <td>{number(r.downtimeSeconds / 60)}</td>
                  <td>{crrtDeliveryStateWords[r.endState]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export function FluidChart({
  run,
  missingUrine = false,
}: {
  run: CrrtOperationalRun
  missingUrine?: boolean
}) {
  const chart = crrtRecordedFluidChart(run.session, missingUrine)
  const therapy = run.session.simulation.deliveredTherapy
  return (
    <>
      <h3>
        {missingUrine ? 'Incomplete chart copy' : 'Recorded patient-fluid chart'} · 0–
        {crrtLearnClock(therapy.chartingWindowSeconds)}
      </h3>
      <dl className={styles.metrics}>
        <div>
          <dt>External intake</dt>
          <dd>{number(chart.externalInputMl)} mL</dd>
        </div>
        <div>
          <dt>Urine output</dt>
          <dd>
            {chart.urineMl === null ? 'Not recorded in this chart' : `${number(chart.urineMl)} mL`}
          </dd>
        </div>
        <div>
          <dt>Other non-CRRT output</dt>
          <dd>{number(chart.otherOutputMl)} mL</dd>
        </div>
        <div>
          <dt>Recorded net CRRT removal</dt>
          <dd>{number(chart.removalMl)} mL</dd>
        </div>
        <div>
          <dt>Additional device net gain</dt>
          <dd>{number(chart.additionalDeviceGainMl)} mL</dd>
        </div>
        <div>
          <dt>Recorded downtime</dt>
          <dd>{crrtLearnClock(therapy.cumulativeDowntimeSeconds)}</dd>
        </div>
      </dl>
      {chart.withheldReason ? <p>{chart.withheldReason}</p> : null}
    </>
  )
}

function NetRemovalComparison({ run }: { run: CrrtOperationalRun }) {
  const initial = run.snapshots[0]
  const applied = run.snapshots.find((s) =>
    s.performedInterventionIds.includes('crrt10-cautious-pfr-adjustment'),
  )
  const states = [
    initial,
    ...(applied ? [applied] : []),
    ...(run.session.simulation.simulationTimeSeconds > 0 ? [run.session] : []),
  ]
  return (
    <section aria-label="Immediate and subsequent response">
      <h3>Immediate and subsequent response</h3>
      <p className={styles.caption}>
        On narrow screens, scroll across the comparison. With a keyboard, focus its region and use
        the left and right arrow keys.
      </p>
      <div
        className={styles.tableScroll}
        role="region"
        aria-label="Net-removal comparison; scroll horizontally if needed"
        tabIndex={0}
      >
        <table className={styles.table}>
          <caption>
            Same run, values at each recorded event. Reserve and stress are this simulator&rsquo;s
            indices of how much removal the circulation can absorb.
          </caption>
          <thead>
            <tr>
              <th scope="col">Observation</th>
              <th scope="col">Blood mL/min</th>
              <th scope="col">Dialysate mL/h</th>
              <th scope="col">Removal mL/h</th>
              <th scope="col">Net CRRT mL</th>
              <th scope="col">Patient balance mL</th>
              <th scope="col">Reserve mL / stress index</th>
            </tr>
          </thead>
          <tbody>
            {states.map((s, i) => {
              const sim = s.simulation
              const chart = crrtRecordedFluidChart(s)
              return (
                <tr key={i}>
                  <th scope="row">
                    {i === 0
                      ? 'Before adjustment'
                      : i === 1
                        ? 'Immediately applied'
                        : 'After observation'}{' '}
                    · {crrtLearnClock(sim.simulationTimeSeconds)}
                  </th>
                  <td>{number(sim.circuit.flows?.bloodFlowMlMin ?? null)}</td>
                  <td>{number(sim.circuit.flows?.dialysateFlowMlHour ?? null)}</td>
                  <td>{number(sim.circuit.flows?.patientFluidRemovalMlHour ?? null)}</td>
                  <td>{number(chart.removalMl)}</td>
                  <td>{number(chart.balanceMl)}</td>
                  <td>
                    {sim.patient.status === 'configured'
                      ? `${number(sim.patient.intravascularReserveMl)} / ${number(sim.patient.hemodynamicStressIndex, 3)}`
                      : 'Unavailable'}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export function CrrtRecordedBalanceQuestion({
  run,
  evidence,
  onSubmit,
  onFeedbackDisplayed,
  onContinue,
  onRetry,
  everyStepAsked = false,
}: {
  run: CrrtOperationalRun
  evidence?: CrrtLearnEvidence
  onSubmit: (response: string, correct: boolean, inputs: Readonly<Record<string, number>>) => void
  onFeedbackDisplayed: () => void
  onContinue: () => void
  onRetry?: () => void
  /** The learner's program asks for every step: the entry is not described as optional. */
  everyStepAsked?: boolean
}) {
  const [raw, setRaw] = useState('')
  const [explanationVisible, setExplanationVisible] = useState(false)
  const value = crrtValidBalanceResponse(raw)
  const chart = crrtRecordedFluidChart(run.session)
  const expected = chart.balanceMl
  const therapy = run.session.simulation.deliveredTherapy
  const context = {
    windowHours: therapy.chartingWindowSeconds / 3600,
    effluentMl: therapy.cumulativeActualEffluentMl,
  }
  // The entry the feedback describes is the one this check recorded, never a later edit.
  const entered = evidence?.inputs?.answerMl ?? null
  const feedback = selectCrrtBalanceFeedback(evidence ? entered : null, chart, context)
  useEffect(() => {
    if (evidence && !evidence.feedbackDisplayed) onFeedbackDisplayed()
  }, [evidence, onFeedbackDisplayed])
  return (
    <section aria-label="Recorded balance calculation" className={styles.numericQuestion}>
      <h3>Recorded balance calculation</h3>
      {everyStepAsked ? (
        <p>
          Enter your balance and check it, or open the worked calculation first. Nothing you enter
          here is saved or counted, and you can try again.
        </p>
      ) : (
        <p>
          Optional try: enter your balance and check it, or open the worked calculation first.
          Nothing you enter here is saved or counted, and you can try again or move on at any time.
        </p>
      )}
      {!evidence ? (
        <button type="button" onClick={() => setExplanationVisible((visible) => !visible)}>
          {explanationVisible ? 'Hide worked calculation' : 'Show worked calculation'}
        </button>
      ) : null}
      {explanationVisible && !evidence ? (
        <div className={styles.feedback} data-crrt-balance-worked>
          <p>Worked calculation · no entry recorded.</p>
          <CrrtBalanceWorkedCalculation feedback={feedback} />
        </div>
      ) : null}
      {evidence ? (
        <div role="status" className={styles.feedback} data-crrt-balance-feedback={feedback.status}>
          <h3>
            {feedback.status === 'matches'
              ? 'Your entry matches the recorded balance'
              : feedback.status === 'unavailable'
                ? 'An exact balance is unavailable for this chart'
                : 'Your entry does not match the recorded balance'}
          </h3>
          <p>
            Your entry: {formatCrrtBalanceMl(feedback.enteredMl, true)}. Recorded balance:{' '}
            {formatCrrtBalanceMl(feedback.recordedMl, true)}.
            {feedback.differenceMl !== null && feedback.status === 'does-not-match'
              ? ` Difference: ${formatCrrtBalanceMl(feedback.differenceMl, true)}.`
              : ''}
          </p>
          {feedback.diagnosis ? (
            <p data-crrt-balance-diagnosis={feedback.diagnosis.errorId ?? 'general'}>
              <strong>
                {feedback.diagnosis.kind === 'specific' ? 'What your number shows:' : 'Hint:'}
              </strong>{' '}
              {feedback.diagnosis.text}
            </p>
          ) : null}
          <CrrtBalanceWorkedCalculation feedback={feedback} />
          <p>
            These are recorded interval totals. Recorded interruptions remain part of the patient
            ledger. Try again, or continue to another topic.
          </p>
          {onRetry ? (
            <button
              type="button"
              onClick={() => {
                onRetry()
                setRaw('')
              }}
            >
              Try again
            </button>
          ) : null}
          <button type="button" onClick={onContinue}>
            Review feedback and continue
          </button>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            if (value !== null && expected !== null)
              onSubmit(`balance:${value}`, Math.abs(value - expected) < 0.5, {
                answerMl: value,
                expectedBalanceMl: expected,
              })
          }}
        >
          <label htmlFor="crrt-recorded-balance">Signed whole-patient balance (mL)</label>
          <input
            id="crrt-recorded-balance"
            type="text"
            inputMode="decimal"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            aria-describedby="crrt-balance-help"
          />
          <p id="crrt-balance-help">
            Enter a finite number in mL, with a minus sign for a net loss. A blank or invalid entry
            cannot be checked; the worked calculation stays available either way.{' '}
            {expected === null
              ? 'Required fluid attribution is unavailable, so an exact balance cannot be submitted.'
              : ''}
          </p>
          <button type="submit" disabled={value === null || expected === null}>
            Check recorded balance
          </button>
        </form>
      )}
    </section>
  )
}

/** The ledger term by term, the sign convention, units and what stays out (F-21). */
function CrrtBalanceWorkedCalculation({ feedback }: { feedback: CrrtBalanceFeedback }) {
  return (
    <div data-crrt-balance-ledger>
      <p>
        <strong>Worked calculation:</strong> {feedback.workedCalculation}
      </p>
      <ul aria-label="Patient fluid ledger for this window">
        {feedback.ledger.map((line) => (
          <li key={line.id}>
            {line.operation === 'add' ? 'Add' : 'Subtract'} {line.label.charAt(0).toLowerCase()}
            {line.label.slice(1)}: {formatCrrtBalanceMl(line.valueMl)} ({line.note})
          </li>
        ))}
      </ul>
      <p>{feedback.signConvention}</p>
      <p>{feedback.unitsAndWindow}</p>
      <p>{feedback.notInLedger}</p>
    </div>
  )
}
