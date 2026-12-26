'use client'

import { useEffect, useReducer, type Dispatch } from 'react'
import {
  ventilationSimulationReducer,
  type VentilationAction,
  type VentilationSimulationState,
} from '@/features/mechanical-ventilation/engine'
import sim from '../../kit/sim.module.css'

/*
 * The ventilator host the two ventilation challenges share (`breath-out-of-step` imports it).
 *
 * The module's own reducer on the module's own clock and nothing around it: no lesson shell, no
 * case page, no storage, no router. It ticks 0.1 s every 100 ms while the page is visible, exactly
 * as the module's case workspace does; `paused` on the engine decides whether a tick moves anything,
 * so pausing, freezing a breath and finishing all go through the one flag the console also reads.
 */

/** The device the module opens on. */
export const DEVICE_ID = 'hamilton-c6' as const

export function useVentilator(start: () => VentilationSimulationState) {
  const [state, dispatch] = useReducer(ventilationSimulationReducer, undefined, start)
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') dispatch({ type: 'TICK', seconds: 0.1 })
    }, 100)
    return () => window.clearInterval(timer)
  }, [])
  return { state, dispatch }
}

/** Reopen the case where `start` opened it, and let the clock run. */
export function reopen(
  dispatch: Dispatch<VentilationAction>,
  caseId: string,
  attempt: number,
): void {
  dispatch({ type: 'LOAD_CASE', caseId, experience: 'practice', attempt, deviceId: DEVICE_ID })
  dispatch({ type: 'SET_PAUSED', paused: false })
}

/** Minutes and seconds on the patient's clock, from the moment the challenge opened. */
export function clockTime(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`
}

export function ClockControls({
  state,
  dispatch,
  disabled,
  speeds = [1, 5, 30],
  note,
}: {
  state: VentilationSimulationState
  dispatch: Dispatch<VentilationAction>
  disabled: boolean
  speeds?: readonly (1 | 5 | 30)[]
  note?: string
}) {
  return (
    <fieldset className={sim.group} disabled={disabled}>
      <legend>Clock</legend>
      <div className={sim.row}>
        <button
          type="button"
          className={sim.button}
          onClick={() => dispatch({ type: 'SET_PAUSED', paused: !state.paused })}
        >
          {state.paused ? 'Run' : 'Pause'}
        </button>
        {speeds.map((speed) => (
          <button
            key={speed}
            type="button"
            className={sim.button}
            aria-pressed={state.speed === speed}
            onClick={() => dispatch({ type: 'SET_SPEED', speed })}
          >
            {speed}×
          </button>
        ))}
      </div>
      <p className={sim.note} data-clock={state.simulationTime.toFixed(1)}>
        {clockTime(state.simulationTime)}
        {state.paused ? ', paused' : state.speed > 1 ? `, at ${state.speed}× real time` : ''}.
        {note ? ` ${note}` : ''}
      </p>
    </fieldset>
  )
}
