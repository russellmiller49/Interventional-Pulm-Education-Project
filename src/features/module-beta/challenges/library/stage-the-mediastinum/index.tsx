'use client'

import { useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { MAP_STATIONS } from '@/features/ebus-guided/content/station-map'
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
  ORDER_TEACHING,
  canMakeFurtherPasses,
  canStop,
  categoryOf,
  currentSample,
  expertPath,
  expertRecord,
  list,
  nCalls,
  nextToSample,
  notSampled,
  planDebrief,
  planReducer,
  planStart,
  planTasks,
  readingText,
  requiredStations,
  routeNames,
  routes,
  stagingCases,
  type Reading,
  type StagingVariant,
} from './logic'
import { PLAIN_FILL, PlanMap } from './PlanMap'
import styles from './plan.module.css'

/** The course map's N-category colours (`StationMap`). */
const N_FILL = { N1: '#3f8f6b', N2: '#b98a3a', N3: '#b0565f', open: '#6f6a52' } as const
const PLANNED_FILL = '#1f6f78'
const RESULT_FILL: Record<Reading['kind'], string> = {
  malignant: '#c2414d',
  lymphocytes: '#3f73b8',
  nondiagnostic: '#9a7a2c',
  none: '#3a4a52',
}
const RESULT_WORDS: Record<Reading['kind'], string> = {
  malignant: 'Malignant cells',
  lymphocytes: 'Lymphocytes only',
  nondiagnostic: 'Blood only',
  none: 'No node',
}
const NONE = new Set<string>()

function Swatch({ fill, children }: { fill: string; children: ReactNode }) {
  return (
    <li>
      <i className={styles.swatch} style={{ background: fill }} aria-hidden />
      {children}
    </li>
  )
}

export default function StageTheMediastinum(props: ChallengeProps) {
  const variant = props.variant as StagingVariant
  const patient = stagingCases[variant]
  const [state, dispatch] = useReducer(planReducer, variant, planStart)
  const [revealed, setRevealed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const finished = state.phase === 'done' || revealed
  const elapsed = useElapsed(!finished, attempt)
  const tasks = useMemo(() => planTasks(state), [state])
  const rows = useMemo(() => (finished ? planDebrief(state) : []), [finished, state])
  const flagged = useMemo(
    () =>
      new Map(
        patient.stations.flatMap((station) =>
          station.finding ? [[station.id, station.finding] as const] : [],
        ),
      ),
    [patient],
  )

  // Each step's controls replace the last one's: keep the keyboard on the new step.
  const panel = useRef<HTMLDivElement>(null)
  const lastPhase = useRef(state.phase)
  useEffect(() => {
    if (lastPhase.current === state.phase) return
    lastPhase.current = state.phase
    // At the end the debrief takes the focus.
    if (state.phase !== 'done') panel.current?.focus({ preventScroll: true })
  }, [state.phase])

  function restart() {
    dispatch({ type: 'reset' })
    setRevealed(false)
    setAttempt((n) => n + 1)
  }

  const { phase, plan, order } = state
  const planned = new Set(plan)
  const expertOrder = requiredStations(variant)
  const sampledKind = new Map(
    state.log.map((entry) => [entry.station, entry.readings[entry.readings.length - 1].kind]),
  )
  const fillOf = (id: string) => {
    if (finished) {
      const category = categoryOf(variant, id)
      return category ? N_FILL[category] : N_FILL.open
    }
    const kind = sampledKind.get(id)
    if (kind) return RESULT_FILL[kind]
    return planned.has(id) ? PLANNED_FILL : PLAIN_FILL
  }
  const tappable =
    phase === 'stations' && !finished
      ? new Set(MAP_STATIONS.map((station) => station.id))
      : phase === 'order' && !finished
        ? planned
        : NONE
  const tap = (station: string) => dispatch({ type: 'tap', station })
  const current = currentSample(state)
  const next = nextToSample(state)
  const skipped = order.filter((id) => state.routes[id] === 'neither')
  const left = notSampled(state)
  const met = rows.filter((row) => row.met).length

  const text = (
    <>
      <Brief>
        {patient.brief.map((line) => (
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
          rows={revealed ? [] : rows}
        >
          <p>
            <strong>The expert’s reading. </strong>
            {patient.conclusion}
          </p>
          <p>
            <strong>Why N3, then N2, then N1. </strong>
            {ORDER_TEACHING}
          </p>
          <p>
            <strong>{patient.teaching.heading} </strong>
            {patient.teaching.text}
          </p>
        </Debrief>
      ) : (
        <TaskList
          tasks={tasks}
          elapsed={elapsed}
          note={state.note}
          onReveal={() => setRevealed(true)}
        />
      )}
    </>
  )

  // On a phone the task list is above the map: repeat what the board said beside its controls.
  const localNote = state.note ? (
    <p className={sim.note + ' lg:hidden'} data-board-note>
      {state.note}
    </p>
  ) : null

  let controls: ReactNode
  if (finished) {
    controls = (
      <section className={sim.group} aria-labelledby="staging-record">
        <h3 id="staging-record" className="text-sm font-semibold">
          This patient’s plan, highest category first
        </h3>
        <table className={styles.record}>
          <thead>
            <tr>
              <th scope="col">Station</th>
              <th scope="col">N</th>
              <th scope="col">Route</th>
              <th scope="col">On site</th>
            </tr>
          </thead>
          <tbody>
            {expertRecord(variant).map((entry) => {
              const [first, further] = entry.readings
              return (
                <tr key={entry.id} data-record-station={entry.id}>
                  <th scope="row">{entry.id}</th>
                  <td>{entry.category}</td>
                  <td>{entry.route}</td>
                  <td>
                    {entry.left ??
                      (further
                        ? `First aspirate: ${readingText(first)}. Further passes: ${readingText(further)}.`
                        : first.text + '.')}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </section>
    )
  } else if (phase === 'stations') {
    controls = (
      <fieldset className={sim.group}>
        <legend>1 · Stations to sample</legend>
        <div className={styles.stationList} role="group" aria-label="Stations">
          {MAP_STATIONS.map((station) => (
            <button
              key={station.id}
              type="button"
              aria-pressed={planned.has(station.id)}
              aria-label={`Station ${station.id}, ${station.name}`}
              onClick={() => tap(station.id)}
            >
              {station.id}
            </button>
          ))}
        </div>
        <p className={sim.note}>
          {plan.length ? `On the plan: ${list(plan)}.` : 'Nothing on the plan yet.'}
        </p>
        {localNote}
        <div className={sim.row}>
          <button
            type="button"
            className={sim.button}
            disabled={!plan.length}
            onClick={() => dispatch({ type: 'confirm-stations' })}
          >
            Confirm the stations
          </button>
        </div>
      </fieldset>
    )
  } else if (phase === 'order') {
    controls = (
      <fieldset className={sim.group}>
        <legend>2 · Sampling order</legend>
        <p className={sim.note}>
          Tap the stations on your plan, on the map or here, in the order you will sample them.
        </p>
        <div className={styles.stationList} role="group" aria-label="Stations on your plan">
          {plan.map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={order.includes(id)}
              onClick={() => tap(id)}
            >
              {id}
            </button>
          ))}
        </div>
        {order.length ? (
          <ol className={styles.sequence} aria-label="Your sampling order">
            {order.map((id, index) => (
              <li key={id}>
                {index + 1}. {id}
              </li>
            ))}
          </ol>
        ) : null}
        {localNote}
        <div className={sim.row}>
          <button
            type="button"
            className={sim.button}
            disabled={!order.length}
            onClick={() => dispatch({ type: 'undo-order' })}
          >
            Undo the last
          </button>
          <button
            type="button"
            className={sim.button}
            disabled={!order.length}
            onClick={() => dispatch({ type: 'clear-order' })}
          >
            Clear the order
          </button>
          <button
            type="button"
            className={sim.button}
            disabled={order.length < plan.length}
            onClick={() => dispatch({ type: 'confirm-order' })}
          >
            Confirm the order
          </button>
        </div>
      </fieldset>
    )
  } else if (phase === 'routes') {
    controls = (
      <fieldset className={sim.group}>
        <legend>3 · Route to each station</legend>
        {order.map((id) => (
          <div key={id} className={styles.routeRow} role="group" aria-label={`Route to ${id}`}>
            <span>{id}</span>
            <div className={styles.choices}>
              {routes.map((route) => (
                <button
                  key={route}
                  type="button"
                  className={styles.choice}
                  aria-pressed={state.routes[id] === route}
                  onClick={() => dispatch({ type: 'set-route', station: id, route })}
                >
                  {routeNames[route]}
                </button>
              ))}
            </div>
          </div>
        ))}
        {localNote}
        <div className={sim.row}>
          <button
            type="button"
            className={sim.button}
            disabled={order.some((id) => !state.routes[id])}
            onClick={() => dispatch({ type: 'confirm-routes' })}
          >
            Confirm the routes
          </button>
        </div>
      </fieldset>
    )
  } else {
    controls = (
      <>
        <fieldset className={sim.group}>
          <legend>4 · Sampling, in your order</legend>
          {state.log.length ? (
            <ol className={styles.log} aria-label="On-site results">
              {state.log.map((entry) => {
                const [first, further] = entry.readings
                return (
                  <li
                    key={entry.station}
                    data-result={entry.readings[entry.readings.length - 1].kind}
                  >
                    <strong>
                      {entry.station} · {routeNames[entry.route]}
                    </strong>
                    {first.kind === 'none'
                      ? first.text + '.'
                      : `First aspirate: ${readingText(first)}.`}
                    {further ? ` Further passes: ${readingText(further)}.` : ''}
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className={sim.note}>No station sampled yet.</p>
          )}
          {skipped.length ? (
            <p className={sim.note}>Not sampled, no route: {list(skipped)}.</p>
          ) : null}
          {phase === 'call' && left.length ? (
            <p className={sim.note}>Not sampled, stopped before: {list(left)}.</p>
          ) : null}
          {phase === 'sampling' ? localNote : null}
          {phase === 'sampling' && (
            <div className={sim.row}>
              {canMakeFurtherPasses(state) && current && (
                <button
                  type="button"
                  className={sim.button}
                  onClick={() => dispatch({ type: 'further-passes' })}
                >
                  Make further passes at {current.station}
                </button>
              )}
              <button
                type="button"
                className={sim.button}
                onClick={() => dispatch({ type: 'sample' })}
              >
                {next ? `Sample ${next} by ${routeNames[state.routes[next]]}` : 'Finish sampling'}
              </button>
              {canStop(state) && (
                <button
                  type="button"
                  className={sim.button}
                  onClick={() => dispatch({ type: 'stop' })}
                >
                  Stop sampling
                </button>
              )}
            </div>
          )}
        </fieldset>
        {phase === 'call' && (
          <fieldset className={sim.group}>
            <legend>5 · N category</legend>
            <p className={sim.note}>On today’s on-site findings, the N category is</p>
            <div className={sim.row}>
              {nCalls.map((call) => (
                <button
                  key={call}
                  type="button"
                  className={sim.button}
                  onClick={() => dispatch({ type: 'call', call })}
                >
                  {call}
                </button>
              ))}
            </div>
          </fieldset>
        )}
      </>
    )
  }

  const sampling = phase === 'sampling' || phase === 'call'
  const legend = finished ? (
    <ul className={styles.legend} aria-label="Key">
      <Swatch fill={N_FILL.N1}>N1</Swatch>
      <Swatch fill={N_FILL.N2}>N2</Swatch>
      <Swatch fill={N_FILL.N3}>N3</Swatch>
      <Swatch fill={N_FILL.open}>N2 or N3, by the node’s side</Swatch>
      <li>
        <i className={styles.ring} aria-hidden />
        Node on CT or PET-CT
      </li>
    </ul>
  ) : (
    <ul className={styles.legend} aria-label="Key">
      <li>
        <i className={styles.ring} aria-hidden />
        Node on CT or PET-CT
      </li>
      <Swatch fill={PLANNED_FILL}>On your plan</Swatch>
      {sampling &&
        (['malignant', 'lymphocytes', 'nondiagnostic', 'none'] as const)
          .filter((kind) => kind !== 'none' || [...sampledKind.values()].includes('none'))
          .map((kind) => (
            <Swatch key={kind} fill={RESULT_FILL[kind]}>
              {RESULT_WORDS[kind]}
            </Swatch>
          ))}
    </ul>
  )

  const visual = (
    <div className={sim.dark} data-staging-challenge data-phase={finished ? 'done' : phase}>
      <div className={styles.board}>
        <div className={styles.layout}>
          <div className={styles.map}>
            <p className={styles.caption}>
              A schematic, not to scale, drawn like a coronal CT: the patient’s right is on the
              left.
              {finished
                ? ` Coloured by N category for a ${patient.side} lung primary${revealed ? ', numbered in the expert order' : ', numbered in your order'}.`
                : ''}
            </p>
            <PlanMap
              label={
                phase === 'stations' && !finished
                  ? 'Nodal station map: tap a station to put it on the plan'
                  : phase === 'order' && !finished
                    ? 'Nodal station map: tap the stations on your plan in sampling order'
                    : 'Nodal station map'
              }
              flagged={flagged}
              tappable={tappable}
              pressed={(id) => (phase === 'order' ? order.includes(id) : planned.has(id))}
              onTap={tap}
              fillOf={fillOf}
              outlined={revealed ? new Set(expertOrder) : planned}
              order={revealed ? expertOrder : phase === 'stations' ? [] : order}
            />
            {legend}
          </div>
          <div ref={panel} tabIndex={-1} className={styles.panel + ' outline-none'}>
            {controls}
          </div>
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} />
}
