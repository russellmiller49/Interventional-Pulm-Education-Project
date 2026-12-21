import { icuHemodynamicsReducer } from '@/features/icu-hemodynamics/engine/reducer'
import { assistedWedgeCursorTime } from '@/features/icu-hemodynamics/engine/measurementProvenance'
import { paReturnEpisodeKey } from '@/features/icu-hemodynamics/engine/catheterSafety'
import { PA_RETURN_CHECK } from '@/features/icu-hemodynamics/engine/stageRuntime'
import type {
  HemodynamicAction,
  HemodynamicSimulationState,
} from '@/features/icu-hemodynamics/engine/types'
import meta from './meta'
import {
  emptyRun,
  floatDebrief,
  floatStart,
  floatTasks,
  patients,
  placeNow,
  routeToArtery,
  type FloatRun,
  type FloatVariant,
} from './logic'

const apply = (state: HemodynamicSimulationState, action: HemodynamicAction) =>
  icuHemodynamicsReducer(state, action)

function tick(state: HemodynamicSimulationState, seconds: number) {
  let next = state
  for (let t = 0; t < seconds; t += 0.1) next = apply(next, { type: 'TICK', seconds: 0.1 })
  return next
}

function settle(state: HemodynamicSimulationState) {
  let next = state
  for (let i = 0; i < 200 && next.catheter.targetPosition !== null; i++) next = tick(next, 0.5)
  return next
}

/** The expert path, driven through the same actions the challenge's controls dispatch. */
function expertRun(variant: FloatVariant) {
  let state = floatStart(variant)
  let run: FloatRun = emptyRun
  const confirm = (s: HemodynamicSimulationState) => {
    const place = placeNow(s)!
    run = {
      ...run,
      firstCall: run.firstCall ?? place,
      confirmed: [...run.confirmed, place],
    }
    return place === 'wedge'
      ? s
      : apply(s, { type: 'VALIDATE_SIGNAL', check: `waveform-confirmed-${place}` })
  }
  state = confirm(tick(state, 1))
  for (let step = 1; step < routeToArtery(patients[variant].start).length; step++) {
    state = settle(
      apply(state, {
        type: state.catheter.position === 'wedge' ? 'RETRACT_CATHETER' : 'ADVANCE_CATHETER',
      }),
    )
    state = confirm(tick(state, 1))
  }
  state = apply(state, { type: 'START_WEDGE' })
  for (let i = 0; i < 40 && !state.catheter.wedgeCaptureReady; i++) state = tick(state, 0.25)
  state = apply(state, {
    type: 'PLACE_WEDGE_CURSOR',
    placement: 'manual',
    time: assistedWedgeCursorTime(state)!,
  })
  run = { ...run, storeAttempts: 1, longestOcclusion: 5 }
  state = apply(state, { type: 'STORE_WEDGE' })
  state = apply(state, { type: 'DEFLATE_WEDGE' })
  state = apply(state, {
    type: 'VALIDATE_SIGNAL',
    check: `${PA_RETURN_CHECK}:${paReturnEpisodeKey(state)}`,
  })
  return { state, run }
}

describe.each(meta.variants)('float-and-wedge: %s', (variant) => {
  it('opens with the tip where the brief puts it, no task done', () => {
    const state = floatStart(variant)
    expect(placeNow(state)).toBe(patients[variant].start)
    expect(floatTasks(variant, state, emptyRun).some((task) => task.done)).toBe(false)
  })

  it('is solved by the expert path, and the debrief says so', () => {
    const { state, run } = expertRun(variant)
    expect(state.criticalErrors).toEqual([])
    expect(floatTasks(variant, state, run).map((task) => task.done)).toEqual([
      true,
      true,
      true,
      true,
    ])
    expect(floatDebrief(variant, state, run, false).rows.every((row) => row.met)).toBe(true)
  })
})

it('a wedge stored off end expiration leaves the wedge task open', () => {
  let state = floatStart('ventilated')
  state = settle(apply(tick(state, 1), { type: 'ADVANCE_CATHETER' }))
  state = apply(state, { type: 'START_WEDGE' })
  for (let i = 0; i < 40 && !state.catheter.wedgeCaptureReady; i++) state = tick(state, 0.25)
  const endExp = assistedWedgeCursorTime(state)!
  // Half a breath away from end expiration is mid-inspiration.
  state = apply(state, {
    type: 'PLACE_WEDGE_CURSOR',
    placement: 'manual',
    time: endExp - 60 / 22 / 2,
  })
  state = apply(state, { type: 'STORE_WEDGE' })
  const run = { ...emptyRun, firstCall: 'rv' as const, confirmed: ['rv' as const, 'pa' as const] }
  expect(state.catheter.storedWedgeMmHg).not.toBeNull()
  expect(floatTasks('ventilated', state, run).find((task) => task.id === 'wedge')?.done).toBe(false)
})

it('inflating on a migrated tip (morning-round) is recorded and blocked', () => {
  const state = apply(floatStart('morning-round'), { type: 'START_WEDGE' })
  expect(state.criticalErrors).toContain('balloon-inflated-before-pa')
  expect(state.catheter.balloonInflated).toBe(false)
})

describe('the patient on the table', () => {
  it.each(meta.variants)('%s opens, and stays, without an alarm', (variant) => {
    const opened = tick(floatStart(variant as FloatVariant), 12)
    const active = opened.alarms.filter((alarm) => alarm.active).map((alarm) => alarm.label)
    expect(active).toEqual([])
  })
})
