'use client'

import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { MechanicalVentilatorConsole } from '@/features/mechanical-ventilation/components/MechanicalVentilatorConsole'
import { plateauAcquisition } from '@/features/mechanical-ventilation/content/plateauAcquisition'
import type {
  VentilationAction,
  VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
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
import { ClockControls } from '../peak-pressure-alarm/host'
import { examinationFindings } from '../peak-pressure-alarm/logic'
import {
  drivingPressureAt,
  emptyRun,
  expertPath,
  holdBlocked,
  holdNote,
  mechanicalOf,
  observePeep,
  peepBrief,
  peepDebrief,
  peepTasks,
  settle,
  totalPeepAt,
  type PeepRun,
  type PeepVariant,
} from './logic'
import { openPatient, peepReducer } from './ventilator'

type Act = VentilationAction | { readonly type: 'OPEN'; readonly state: VentilationSimulationState }

const open = (variant: PeepVariant): VentilationSimulationState => ({
  ...openPatient(variant),
  paused: false,
})

const tenth = (value: number | null) => (value === null ? '–' : value.toFixed(1))

/** Every line the learner has measured, lowest PEEP first, with the settings now marked. */
function HoldTable({ run, now }: { run: PeepRun; now: ReturnType<typeof mechanicalOf> }) {
  const breaths = new Set(run.levels.map((level) => `${level.vt}/${level.rate}/${level.flow}`))
  const lines = [...run.levels].sort((a, b) => b.rate - a.rate || a.peep - b.peep)
  return (
    <table className="w-full text-left text-sm tabular-nums" data-peep-table>
      <caption className="pb-1 text-left text-xs text-slate-600">
        Your holds, cmH₂O. Driving pressure is plateau minus total PEEP.
      </caption>
      <thead className="text-xs text-slate-600">
        <tr className="border-b border-slate-200">
          <th scope="col" className="py-1 pr-2 font-semibold">
            PEEP
          </th>
          <th scope="col" className="py-1 pr-2 font-semibold">
            Plateau
          </th>
          <th scope="col" className="py-1 pr-2 font-semibold">
            Total
          </th>
          <th scope="col" className="py-1 pr-2 font-semibold">
            Driving
          </th>
          <th scope="col" className="py-1 font-semibold">
            SpO₂, BP
          </th>
        </tr>
      </thead>
      <tbody>
        {lines.map((level) => {
          const current =
            level.peep === now.peep &&
            level.vt === now.vt &&
            level.rate === now.rate &&
            level.flow === now.flow
          return (
            <tr
              key={`${level.peep}/${level.vt}/${level.rate}/${level.flow}`}
              className={
                'border-b border-slate-100 align-top ' + (current ? 'bg-blue-50 font-semibold' : '')
              }
            >
              <th scope="row" className="py-1 pr-2 pl-1">
                {level.peep}
                {current ? <span className="sr-only"> (set now)</span> : null}
                {breaths.size > 1 ? (
                  <span className="block text-xs font-normal text-slate-600">
                    {level.rate}/min, {level.vt} ml
                  </span>
                ) : null}
              </th>
              <td className="py-1 pr-2">{tenth(level.plateau)}</td>
              <td className="py-1 pr-2">{tenth(totalPeepAt(run, level))}</td>
              <td className="py-1 pr-2">{tenth(drivingPressureAt(run, level))}</td>
              <td className="py-1">
                {level.spo2.toFixed(0)}%, {level.systolic.toFixed(0)}/{level.diastolic.toFixed(0)}
                <span className="block text-xs font-normal text-slate-600">
                  on {level.oxygen}% oxygen
                </span>
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export default function SetThePeep(props: ChallengeProps) {
  const variant = props.variant as PeepVariant
  const reducer = useCallback(
    (current: VentilationSimulationState, action: Act) =>
      action.type === 'OPEN' ? action.state : peepReducer(variant, current, action),
    [variant],
  )
  const [state, send] = useReducer(reducer, variant, open)
  const [run, setRun] = useState<PeepRun>(() => emptyRun(state))
  const [brief] = useState(() => peepBrief(variant, state))
  const [attempt, setAttempt] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  const [examined, setExamined] = useState<string | null>(null)

  const tasks = useMemo(() => peepTasks(variant, run), [variant, run])
  const finished = revealed || tasks.every((task) => task.done)
  const elapsed = useElapsed(!finished, attempt)

  // Each new state is read once, while rendering it: what has to be remembered goes into the run.
  const [seen, setSeen] = useState(state)
  if (seen !== state) {
    setSeen(state)
    if (!finished) {
      const next = observePeep(run, state)
      if (next !== run) setRun(next)
      if (next.lastHoldEnd !== run.lastHoldEnd) setNote(holdNote(variant, run, next))
    }
  }

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') send({ type: 'TICK', seconds: 0.1 })
    }, 100)
    return () => window.clearInterval(timer)
  }, [])

  // The patient's clock stops with the challenge.
  useEffect(() => {
    if (finished && !state.paused) send({ type: 'SET_PAUSED', paused: true })
  }, [finished, state.paused])

  useEffect(() => {
    if (process.env.NODE_ENV === 'production') return
    ;(window as unknown as Record<string, unknown>).__setThePeep = {
      variant,
      time: state.simulationTime,
      settings: state.ventilator.settings,
      patient: state.patient,
      measurements: state.measurements,
      run,
      tasks,
    }
  }, [variant, state, run, tasks])

  const dispatch = useCallback(
    (action: VentilationAction) => {
      if (action.type === 'PERFORM_HOLD') {
        const blocked = holdBlocked(state, run)
        if (blocked) {
          setNote(blocked)
          return
        }
        setNote(
          action.hold === 'inspiratory'
            ? 'The valves will close at the end of the next breath in, for 4 seconds.'
            : 'The valves will close at the end of the next breath out, for 4 seconds.',
        )
      }
      if (action.type === 'SELECT_MODE') {
        setNote('Keep her on volume control, so one plateau can be compared with the next.')
        return
      }
      if (action.type === 'OXYGEN_ENRICHMENT') {
        setNote('That is a two-minute boost for suctioning. Set the oxygen itself under Controls.')
        return
      }
      send(action)
    },
    [state, run],
  )

  function restart() {
    const opened = open(variant)
    send({ type: 'OPEN', state: opened })
    setSeen(opened)
    setRun(emptyRun(opened))
    setNote(null)
    setExamined(null)
    setRevealed(false)
    setAttempt((n) => n + 1)
  }

  function leave() {
    const result = settle(variant, state, run)
    setRun(result.run)
    setNote(result.note)
  }

  const debrief = finished ? peepDebrief(variant, state, run) : null
  const met = debrief?.rows.filter((row) => row.met).length ?? 0
  const blood = state.patient.hemodynamics
  const latest = state.waveforms.at(-1)

  const bedside = (
    <section
      aria-label="Her numbers"
      className="space-y-2 rounded-xl border border-slate-200 bg-white p-3"
      data-peep-numbers
    >
      <p className="text-sm font-semibold text-slate-950 tabular-nums" data-peep-vitals>
        SpO₂ {Math.round(state.patient.gasExchange.spo2Percent)}% · BP{' '}
        {Math.round(blood.systolicMmHg)}/{Math.round(blood.diastolicMmHg)} (MAP{' '}
        {Math.round(blood.mapMmHg)}) · HR {Math.round(blood.heartRatePerMin)}
      </p>
      {run.levels.length ? <HoldTable run={run} now={mechanicalOf(state)} /> : null}
      {!finished ? (
        <button
          type="button"
          className="min-h-11 rounded-lg bg-blue-950 px-4 font-semibold text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-600"
          disabled={!tasks[0].done || !tasks[1].done}
          onClick={leave}
        >
          Leave her here
        </button>
      ) : null}
    </section>
  )

  const text = (
    <>
      <Brief>
        {brief.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </Brief>
      {finished && debrief ? (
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
              `${met} of ${debrief.rows.length} as an expert would do them.`
            )
          }
          rows={revealed ? [] : debrief.rows}
        >
          {debrief.teaching.map((part) => (
            <p key={part.heading}>
              <strong>{part.heading} </strong>
              {part.text}
            </p>
          ))}
        </Debrief>
      ) : (
        <TaskList tasks={tasks} elapsed={elapsed} note={note} onReveal={() => setRevealed(true)} />
      )}
      {bedside}
    </>
  )

  const visual = (
    <div className="grid min-w-0 items-start gap-3 2xl:grid-cols-[minmax(0,1fr)_16rem]">
      {/*
       * The console's own caption prints intrinsic PEEP whether or not anyone has held for it, and
       * finding it is the task, so the caption is replaced until the challenge is over.
       */}
      <div
        className={'min-w-0 ' + (finished ? '' : '[&>section>p:last-child]:hidden')}
        data-peep-console
      >
        <MechanicalVentilatorConsole
          state={state}
          dispatch={dispatch}
          controlsEnabled={!finished}
          allowTeachingAnnotations={finished}
          withholdUnacquiredPlateau={plateauAcquisition(state).status === 'reference-estimate'}
        />
        {finished ? null : (
          <p className="sr-only">
            Airway pressure {latest?.pawCmH2O.toFixed(0) ?? '–'} cmH₂O, flow{' '}
            {latest?.flowLMin.toFixed(0) ?? '–'} l/min, volume {latest?.volumeMl.toFixed(0) ?? '–'}{' '}
            ml.
          </p>
        )}
      </div>
      <div className={sim.dark} data-peep-bedside>
        <div className={sim.controls}>
          <ClockControls
            state={state}
            dispatch={dispatch}
            disabled={finished}
            speeds={[1, 5]}
            note="Saturation takes a minute or two to settle after a change."
          />
          <fieldset className={sim.group} disabled={finished}>
            <legend>At the bedside</legend>
            <div className={sim.row}>
              <button
                type="button"
                className={sim.button}
                onClick={() => setExamined(examinationFindings(state))}
              >
                Examine her chest
              </button>
            </div>
            {examined ? <p className={sim.note}>{examined}</p> : null}
          </fieldset>
        </div>
      </div>
    </div>
  )

  return <ChallengeLayout text={text} visual={visual} wideVisual />
}
