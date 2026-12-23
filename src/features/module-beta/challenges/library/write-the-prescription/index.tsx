'use client'

import { useEffect, useReducer, useState } from 'react'
import { CrrtPilotCircuit } from '@/features/baxter-crrt/components/CrrtPilotCircuit'
import {
  Brief,
  ChallengeLayout,
  Debrief,
  TaskList,
  formatDuration,
  useElapsed,
} from '../../kit/ChallengeShell'
import sim from '../../kit/sim.module.css'
import type { ChallengeProps } from '../../kit/types'
import {
  SETTINGS,
  SETTING_SPEC,
  TARGETS,
  TARGET_LABEL,
  expertPath,
  missed,
  orderComplete,
  orderNote,
  orderReducer,
  orderRows,
  orderStart,
  orderTasks,
  orderTeaching,
  overlayOf,
  pathsOf,
  patientOf,
  resultText,
  resultsOf,
  samePrescription,
  targetText,
  variantOf,
  type Prescription,
  type Results,
  type Setting,
  type Target,
  type Variant,
} from './logic'
import styles from './prescription.module.css'

export default function WriteThePrescription(props: ChallengeProps) {
  const variant = variantOf(props.variant)
  const [attempt, setAttempt] = useState(0)
  return (
    <PrescriptionRun
      key={`${variant}:${attempt}`}
      props={props}
      variant={variant}
      restart={() => setAttempt((n) => n + 1)}
    />
  )
}

const noPressures = {
  access: null,
  filter: null,
  return: null,
  effluent: null,
  TMP: null,
  filterDrop: null,
}

function PrescriptionRun({
  props,
  variant,
  restart,
}: {
  props: ChallengeProps
  variant: Variant
  restart: () => void
}) {
  const [state, dispatch] = useReducer(orderReducer, variant, orderStart)
  const [revealed, setRevealed] = useState(false)
  const patient = patientOf(variant)
  const finished = revealed || orderComplete(state)
  const elapsed = useElapsed(!finished)
  const { draft, written } = state
  const results = resultsOf(variant, draft)
  const last = written[written.length - 1]
  const unchanged = samePrescription(draft, last ?? patient.start)

  // Development only: read the prescription while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    ;(window as unknown as Record<string, unknown>).__writeThePrescription = {
      variant,
      draft: state.draft,
      written: state.written,
      results: resultsOf(variant, state.draft),
      missed: missed(variant, state.draft),
      tasks: orderTasks(state),
      rows: orderRows(state),
      expert: patientOf(variant).expert,
    }
  }, [state, variant])

  const rows = finished && !revealed ? orderRows(state) : []
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>
          The settings shown are the ones running now. Write one prescription that meets all four
          targets.
        </p>
      </Brief>
      {finished ? (
        <Debrief
          props={props}
          restart={restart}
          heading={revealed ? 'The expert path' : `Done in ${formatDuration(elapsed)}`}
          summary={
            revealed ? (
              <ol className="list-decimal space-y-1 pl-5">
                {expertPath(variant).map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            ) : (
              `${met} of ${rows.length} as an expert would do them.`
            )
          }
          rows={rows}
        >
          <Comparison
            variant={variant}
            yours={revealed ? null : (last ?? null)}
            expert={patient.expert}
          />
          {orderTeaching(variant).map((paragraph) => (
            <p key={paragraph.lead}>
              <strong>{paragraph.lead} </strong>
              {paragraph.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList
          tasks={orderTasks(state)}
          elapsed={elapsed}
          note={orderNote(state) || null}
          onReveal={() => setRevealed(true)}
        />
      )}
    </>
  )

  const visual = (
    <div
      className={sim.dark}
      data-write-the-prescription={variant}
      data-finished={finished ? 'true' : 'false'}
    >
      <dl className={styles.results} aria-label="What these settings work out to">
        {TARGETS.map((target) => (
          <div key={target} data-result={target}>
            <dt>{TARGET_LABEL[target]}</dt>
            <dd className={styles.value} data-value>
              {resultText(target, results)}
            </dd>
            <dd>Target {targetText(variant, target)}</dd>
            <dd>{working(target, results, patient)}</dd>
          </div>
        ))}
      </dl>

      <fieldset className={sim.group} disabled={finished}>
        <legend>Prescription</legend>
        <div className={styles.settings}>
          {SETTINGS.map((setting) => (
            <SettingControl
              key={setting}
              setting={setting}
              value={draft[setting]}
              locked={setting === 'dialysate' && patient.noDialysate}
              onChange={(value) => dispatch({ type: 'SET', setting, value })}
            />
          ))}
          <button
            type="button"
            className={`${sim.button} ${styles.write}`}
            disabled={unchanged}
            onClick={() => dispatch({ type: 'WRITE' })}
            data-write
          >
            Write the prescription
          </button>
        </div>
      </fieldset>

      <div className={styles.board}>
        <CrrtPilotCircuit
          presentation="live-focused"
          overlayId={overlayOf(draft)}
          visiblePathIds={pathsOf(draft)}
          running={!finished}
          setReady
          fluidsReady
          bloodFlowMlMin={draft.bloodFlow}
          dialysateFlowMlHour={draft.dialysate}
          patientFluidRemovalMlHour={draft.removal}
          pressure={noPressures}
        />
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}

function working(target: Target, r: Results, patient: ReturnType<typeof patientOf>): string {
  if (target === 'dose')
    return `${r.effluent.toLocaleString('en-US')} mL/h of effluent is ${r.prescribedDose.toFixed(1)} mL/kg/h while running; ${24 - patient.downtimeHours} of 24 h running`
  if (target === 'fraction') return r.fractionWorking
  if (target === 'net')
    return `In ${(patient.intakeMlHour * 24).toLocaleString('en-US')}, urine ${(patient.urineMlHour * 24).toLocaleString('en-US')}, removed ${Math.round(r.removedMl).toLocaleString('en-US')} mL`
  return `Hematocrit ${patient.hematocritPercent}%, weight ${patient.weightKg} kg`
}

function SettingControl({
  setting,
  value,
  locked,
  onChange,
}: {
  setting: Setting
  value: number
  locked: boolean
  onChange: (value: number) => void
}) {
  const { label, unit, min, max, step } = SETTING_SPEC[setting]
  // The text being typed. It sets the value as it goes, so the results and the Write button follow
  // each keystroke; an empty box or a number out of range waits until the learner leaves the box.
  const [typed, setTyped] = useState<string | null>(null)
  function type(text: string) {
    setTyped(text)
    const number = Number(text)
    if (text.trim() !== '' && number >= min && number <= max) onChange(number)
  }
  function enter() {
    if (typed !== null && typed.trim() !== '') onChange(Number(typed))
    setTyped(null)
  }
  const id = `prescription-${setting}`
  return (
    <div className={styles.setting} data-setting={setting}>
      <label htmlFor={id}>
        {label} <small>{locked ? 'no dialysate line on this set' : unit}</small>
      </label>
      <button
        type="button"
        className={`${sim.button} ${styles.step}`}
        aria-label={`Lower ${label.toLowerCase()} by ${step} ${unit}`}
        disabled={locked || value <= min}
        onClick={() => onChange(value - step)}
      >
        −
      </button>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        step={step}
        value={typed ?? value}
        disabled={locked}
        onChange={(event) => type(event.currentTarget.value)}
        onBlur={enter}
        onKeyDown={(event) => {
          if (event.key === 'Enter') enter()
        }}
      />
      <button
        type="button"
        className={`${sim.button} ${styles.step}`}
        aria-label={`Raise ${label.toLowerCase()} by ${step} ${unit}`}
        disabled={locked || value >= max}
        onClick={() => onChange(value + step)}
      >
        +
      </button>
    </div>
  )
}

/** The learner's prescription beside one that an expert might write, and what each works out to. */
function Comparison({
  variant,
  yours,
  expert,
}: {
  variant: Variant
  yours: Prescription | null
  expert: Prescription
}) {
  const start = patientOf(variant).start
  const columns = [
    { name: 'Before', p: start },
    ...(yours ? [{ name: 'Yours', p: yours }] : []),
    { name: 'One expert', p: expert },
  ].map((column) => ({ ...column, results: resultsOf(variant, column.p) }))
  return (
    <table className={styles.table} data-comparison>
      <caption className="pb-1 text-left font-semibold">The prescriptions side by side</caption>
      <thead>
        <tr>
          <th scope="col">Setting</th>
          {columns.map(({ name }) => (
            <th key={name} scope="col">
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {SETTINGS.map((id) => (
          <tr key={id}>
            <th scope="row">
              {SETTING_SPEC[id].label}, {SETTING_SPEC[id].unit}
            </th>
            {columns.map(({ name, p }) => (
              <td key={name}>{p[id].toLocaleString('en-US')}</td>
            ))}
          </tr>
        ))}
        {TARGETS.filter((target) => target !== 'catheter').map((target) => (
          <tr key={target}>
            <th scope="row">{TARGET_LABEL[target]}</th>
            {columns.map(({ name, results }) => (
              <td key={name}>{resultText(target, results)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
