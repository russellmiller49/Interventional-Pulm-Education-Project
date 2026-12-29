'use client'

import { useEffect, useReducer, useRef, useState } from 'react'
import { CrrtPilotCircuit } from '@/features/baxter-crrt/components/CrrtPilotCircuit'
import { CRRT_CIRCUIT_VIEWBOX, crrtCircuitNode } from '@/features/baxter-crrt/content/circuitModel'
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
import styles from './alarm.module.css'
import {
  BEDSIDE,
  BEDSIDE_LABEL,
  CALCULATED,
  FLOW_MAX,
  FLOW_MIN,
  FLOW_STEP,
  SIGNALS,
  SIGNAL_LABEL,
  SITES,
  SITE_LABEL,
  SITE_NODE,
  TIME_SCALE,
  alarmOn,
  alarmReducer,
  alarmRows,
  alarmSilenced,
  alarmStart,
  alarmTasks,
  alarmTeaching,
  briefLines,
  expertPath,
  flowOf,
  formatStopped,
  pumpRunning,
  readingsOf,
  siteOf,
  variantOf,
  type Signal,
  type Site,
  type Variant,
} from './logic'

export default function CrrtPressureAlarm(props: ChallengeProps) {
  const variant = variantOf(props.variant)
  const [attempt, setAttempt] = useState(0)
  return (
    <AlarmRunView
      key={`${variant}:${attempt}`}
      props={props}
      variant={variant}
      restart={() => setAttempt((n) => n + 1)}
    />
  )
}

const signed = (value: number) => (value < 0 ? `−${Math.abs(value)}` : `${value}`)

function AlarmRunView({
  props,
  variant,
  restart,
}: {
  props: ChallengeProps
  variant: Variant
  restart: () => void
}) {
  const [state, dispatch] = useReducer(alarmReducer, variant, alarmStart)
  const [ticked, setTicked] = useState<readonly Signal[]>([])
  const [selected, setSelected] = useState<Site | null>(null)
  const [revealed, setRevealed] = useState(false)
  const tasks = alarmTasks(state)
  const finished = revealed || state.run.rechecked !== null
  const elapsed = useElapsed(!finished)

  useEffect(() => {
    if (finished) return
    const timer = window.setInterval(() => dispatch({ type: 'TICK', seconds: TIME_SCALE }), 1000)
    return () => window.clearInterval(timer)
  }, [finished])

  // Development only: read the circuit while testing in a browser.
  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    ;(window as unknown as Record<string, unknown>).__crrtPressureAlarm = {
      variant,
      site: siteOf(variant),
      start: state.start,
      now: readingsOf(state.sim),
      flow: flowOf(state.sim),
      running: pumpRunning(state.sim),
      run: state.run,
      tasks: alarmTasks(state),
      rows: alarmRows(state),
    }
  }, [state, variant])

  const now = readingsOf(state.sim)
  const running = pumpRunning(state.sim)
  const flow = flowOf(state.sim)
  const { run } = state
  const marking = !run.marked && !finished
  const placing = run.marked && !run.located && !finished
  const shownSite = run.located ? siteOf(variant) : selected
  const alarm = !alarmOn(state.sim) ? 'off' : alarmSilenced(state.sim) ? 'silenced' : 'on'

  const rows = finished && !revealed ? alarmRows(state) : []
  const met = rows.filter((row) => row.met).length

  function toggle(id: Signal) {
    setTicked((current) =>
      current.includes(id) ? current.filter((other) => other !== id) : [...current, id],
    )
  }

  const text = (
    <>
      <Brief>
        {briefLines().map((line) => (
          <p key={line}>{line}</p>
        ))}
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
          {alarmTeaching(state).map((paragraph) => (
            <p key={paragraph.lead}>
              <strong>{paragraph.lead} </strong>
              {paragraph.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={state.note || null}
          onReveal={() => setRevealed(true)}
        />
      )}
    </>
  )

  const visual = (
    <div
      className={sim.dark}
      data-crrt-pressure-alarm={variant}
      data-finished={finished ? 'true' : 'false'}
    >
      <p className={styles.status} data-circuit-status>
        <span className={styles.alarm} data-alarm={alarm}>
          {alarm === 'on'
            ? 'Pressure alarm'
            : alarm === 'silenced'
              ? 'Pressure alarm, silenced'
              : 'No alarm'}
        </span>
        <span>
          Blood pump <strong>{running ? `running at ${flow} mL/min` : 'stopped'}</strong>
        </span>
        <span>
          Effluent collected{' '}
          <strong>
            {Math.round(state.sim.deliveredTherapy.cumulativeActualEffluentMl).toLocaleString(
              'en-US',
            )}{' '}
            mL
          </strong>
        </span>
        {run.stoppedSeconds > 0 ? (
          <span>
            Stopped for <strong>{formatStopped(run.stoppedSeconds)}</strong>
          </span>
        ) : null}
      </p>

      <ul className={styles.strip} aria-label="Circuit pressures in mmHg">
        {SIGNALS.map((id) => (
          <li
            key={id}
            className={styles.reading}
            data-signal={id}
            data-calculated={CALCULATED.includes(id)}
          >
            <span className={styles.name}>{SIGNAL_LABEL[id]}</span>
            <strong className={styles.now} data-now>
              {signed(now[id])}
            </strong>
            <span>
              Start {signed(state.start[id])}
              {CALCULATED.includes(id) ? ', calculated' : ''}
            </span>
            {marking ? (
              <label>
                <input
                  type="checkbox"
                  checked={ticked.includes(id)}
                  onChange={() => toggle(id)}
                  aria-label={`${SIGNAL_LABEL[id]} has moved`}
                />
                Moved
              </label>
            ) : null}
          </li>
        ))}
      </ul>

      {marking ? (
        <div className={sim.row}>
          <button
            type="button"
            className={sim.button}
            disabled={ticked.length === 0}
            onClick={() => dispatch({ type: 'MARK', signals: ticked })}
            data-record-moved
          >
            Record what moved
          </button>
          <span className={sim.note}>All pressures in mmHg.</span>
        </div>
      ) : null}

      <div className={styles.work}>
        <div className={styles.side}>
          <CircuitBoard
            running={running}
            flow={flow}
            now={now}
            dialysate={state.sim.circuit.flows.dialysateFlowMlHour}
            removal={state.sim.circuit.flows.patientFluidRemovalMlHour}
            shownSite={shownSite}
            placing={placing}
            onSelect={setSelected}
          />
          {run.located ? (
            <fieldset className={sim.group} disabled={finished || run.cleared}>
              <legend>At the bedside</legend>
              <div className={sim.row}>
                {BEDSIDE.map((id) => (
                  <button
                    key={id}
                    type="button"
                    className={sim.button}
                    onClick={() => dispatch({ type: 'BEDSIDE', id })}
                    data-bedside={id}
                  >
                    {BEDSIDE_LABEL[id]}
                  </button>
                ))}
              </div>
            </fieldset>
          ) : null}
        </div>

        <div className={styles.side}>
          {placing ? (
            <div className={sim.row} data-placing>
              <button
                type="button"
                className={sim.button}
                disabled={!selected}
                onClick={() => {
                  if (selected) dispatch({ type: 'PLACE', site: selected })
                }}
                data-place-commit
              >
                Mark it here
              </button>
              <span className={sim.note} aria-live="polite">
                {selected ? SITE_LABEL[selected] : 'Pick one of the four rings on the circuit.'}
              </span>
            </div>
          ) : null}

          {/* Beside the circuit, so the pressures, the circuit and its controls share a screen. */}
          <fieldset className={sim.group} disabled={finished}>
            <legend>Machine</legend>
            <div className={sim.row}>
              <button
                type="button"
                className={sim.button}
                onClick={() => dispatch({ type: 'PUMP', run: !running })}
                data-pump
              >
                {running ? 'Pause treatment' : 'Resume treatment'}
              </button>
              <button
                type="button"
                className={sim.button}
                disabled={alarm !== 'on'}
                onClick={() => dispatch({ type: 'SILENCE' })}
              >
                Silence alarm
              </button>
              <button
                type="button"
                className={sim.button}
                disabled={!run.cleared}
                onClick={() => dispatch({ type: 'CHART' })}
                data-chart
              >
                Chart the pressures
              </button>
              <div className={styles.flowRow} role="group" aria-label="Blood flow">
                <span>Blood flow</span>
                <button
                  type="button"
                  className={sim.button}
                  aria-label={`Lower the blood flow by ${FLOW_STEP} mL/min`}
                  disabled={flow <= FLOW_MIN}
                  onClick={() => dispatch({ type: 'FLOW', flow: flow - FLOW_STEP })}
                >
                  −
                </button>
                <strong className={styles.flow} aria-live="polite" data-flow>
                  {flow} mL/min
                </strong>
                <button
                  type="button"
                  className={sim.button}
                  aria-label={`Raise the blood flow by ${FLOW_STEP} mL/min`}
                  disabled={flow >= FLOW_MAX}
                  onClick={() => dispatch({ type: 'FLOW', flow: flow + FLOW_STEP })}
                >
                  +
                </button>
              </div>
            </div>
          </fieldset>
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}

/* ------------------------------------------------------------------ *
 * The module's circuit drawing, with four places to mark on it
 * ------------------------------------------------------------------ */

const [, , VIEW_WIDTH, VIEW_HEIGHT] = CRRT_CIRCUIT_VIEWBOX.split(' ').map(Number)

interface DrawingBox {
  readonly left: number
  readonly top: number
  readonly scale: number
}

/** Where the drawing really sits inside its board: it is centered and letterboxed in its box. */
function measure(board: HTMLElement): DrawingBox {
  const svg = board.querySelector('svg[data-overlay]')
  if (!svg) return { left: 0, top: 0, scale: 0 }
  const outer = board.getBoundingClientRect()
  const box = svg.getBoundingClientRect()
  const scale = Math.min(box.width / VIEW_WIDTH, box.height / VIEW_HEIGHT)
  return {
    left: box.left - outer.left + (box.width - VIEW_WIDTH * scale) / 2,
    top: box.top - outer.top + (box.height - VIEW_HEIGHT * scale) / 2,
    scale,
  }
}

function CircuitBoard({
  running,
  flow,
  now,
  dialysate,
  removal,
  shownSite,
  placing,
  onSelect,
}: {
  running: boolean
  flow: number
  now: Readonly<Record<Signal, number>>
  dialysate: number
  removal: number
  shownSite: Site | null
  placing: boolean
  onSelect: (site: Site) => void
}) {
  const board = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState<DrawingBox>({ left: 0, top: 0, scale: 0 })

  useEffect(() => {
    const element = board.current
    if (!element) return
    const update = () => setBox(measure(element))
    update()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={board} className={styles.board}>
      <CrrtPilotCircuit
        presentation="live-focused"
        overlayId="pressure-profile"
        running={running}
        setReady
        fluidsReady
        bloodFlowMlMin={flow}
        dialysateFlowMlHour={dialysate}
        patientFluidRemovalMlHour={removal}
        highlightedNodeId={shownSite ? SITE_NODE[shownSite] : null}
        pressure={{
          access: now.access,
          filter: now.filter,
          return: now.return,
          effluent: now.effluent,
          TMP: now.tmp,
          filterDrop: now.drop,
        }}
      />
      {placing
        ? SITES.map((site) => {
            const { at } = crrtCircuitNode(SITE_NODE[site])
            return (
              <button
                key={site}
                type="button"
                className={styles.site}
                style={{ left: box.left + at.x * box.scale, top: box.top + at.y * box.scale }}
                aria-label={SITE_LABEL[site]}
                title={SITE_LABEL[site]}
                aria-pressed={shownSite === site}
                onClick={() => onSelect(site)}
                data-site={site}
              />
            )
          })
        : null}
    </div>
  )
}
