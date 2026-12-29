import { mcsReducer } from '@/features/mechanical-circulatory-support/engine/reducer'
import type { McsSimulationState } from '@/features/mechanical-circulatory-support/engine/types'
import meta from './meta'
import {
  applyStep,
  balloonDebrief,
  balloonStart,
  balloonTasks,
  callError,
  chooseRatio,
  cycleSeconds,
  emptyRun,
  expertRun,
  expertSteps,
  iabp,
  loadAddingPresses,
  patients,
  pressTiming,
  steadyLandmarks,
  tick,
  traceAt12,
  type BalloonRun,
  type BalloonVariant,
  type Direction,
  type TimingEvent,
} from './logic'

type Run = { state: McsSimulationState; run: BalloonRun }

const start = (variant: BalloonVariant): Run => ({ state: balloonStart(variant), run: emptyRun })

function press(current: Run, event: TimingEvent, direction: Direction): Run {
  const { action, run } = pressTiming(current.state, current.run, event, direction)
  return { state: tick(action ? mcsReducer(current.state, action) : current.state, 1), run }
}

function ratio(current: Run, value: 1 | 2 | 3): Run {
  const { action, run } = chooseRatio(current.state, current.run, value)
  return { state: tick(action ? mcsReducer(current.state, action) : current.state, 3), run }
}

/** The same settings on a patient with both events at their landmarks, for comparison. */
function alignedLike(variant: BalloonVariant) {
  let state = balloonStart(variant)
  state = mcsReducer(state, { type: 'SET_IABP_CONTROL', control: 'inflationOffsetMs', value: 0 })
  state = mcsReducer(state, { type: 'SET_IABP_CONTROL', control: 'deflationOffsetMs', value: 0 })
  return traceAt12(tick(state, 4))
}

/** Local maxima of the arterial trace inside the last full assisted beat, systole to diastole. */
function assistedBeatPeaks(state: McsSimulationState) {
  const cycle = cycleSeconds(state)
  const device = iabp(state)
  let beat = Math.floor(state.timeSeconds / cycle) - 1
  while (beat % device.assistRatio !== 0) beat -= 1
  const samples = state.waveforms.filter(
    (sample) => sample.time >= (beat + 0.1) * cycle && sample.time <= (beat + 0.8) * cycle,
  )
  let peaks = 0
  for (let i = 1; i < samples.length - 1; i += 1) {
    const [a, b, c] = [samples[i - 1], samples[i], samples[i + 1]].map((s) => s.arterialMmHg)
    if (b > a && b >= c) peaks += 1
  }
  return peaks
}

describe.each(meta.variants)('time-the-balloon: %s', (variant) => {
  it('opens at 1:1 on the ECG, the brief’s error in place, a strip of beats, no task done', () => {
    const state = balloonStart(variant)
    const device = iabp(state)
    expect(device).toMatchObject({ running: true, assistRatio: 1, triggerSource: 'ecg' })
    expect(device.inflationOffsetMs).toBe(patients[variant].inflationOffsetMs)
    expect(device.deflationOffsetMs).toBe(patients[variant].deflationOffsetMs)
    expect(state.actionIds).toEqual([])
    expect(state.timeSeconds).toBeGreaterThan(4 * cycleSeconds(state))
    expect(balloonTasks(state, emptyRun).some((task) => task.done)).toBe(false)
  })

  it('draws inside the fixed 40–120 mm Hg strip', () => {
    for (const state of [balloonStart(variant), traceAt12(balloonStart(variant))]) {
      const pressures = state.waveforms.map((sample) => sample.arterialMmHg)
      expect(Math.min(...pressures)).toBeGreaterThan(40)
      expect(Math.max(...pressures)).toBeLessThan(120)
    }
  })

  it('is solved by the expert path, with every debrief row met', () => {
    const { state, run } = expertRun(variant)
    expect(balloonTasks(state, run).map((task) => task.done)).toEqual([true, true, true, true])
    expect(iabp(state).assistRatio).toBe(1)
    expect(loadAddingPresses(run)).toEqual([])
    expect(state.criticalErrors).toEqual([])
    const rows = balloonDebrief(variant, state, run, false)
    expect(rows.length).toBeGreaterThanOrEqual(3)
    expect(rows.length).toBeLessThanOrEqual(5)
    expect(rows.filter((row) => !row.met).map((row) => row.label)).toEqual([])
  })

  it('with the timing set, the three relationships hold at 1:2', () => {
    const landmarks = steadyLandmarks(traceAt12(expertRun(variant).state))!
    expect(landmarks.augmentedDiastolicMmHg).toBeGreaterThan(landmarks.unassistedSystolicMmHg!)
    expect(landmarks.assistedEndDiastolicMmHg).toBeLessThan(landmarks.unassistedEndDiastolicMmHg!)
    expect(landmarks.assistedSystolicMmHg).toBeLessThan(landmarks.unassistedSystolicMmHg!)
  })

  it('the task stays open until the timing is inside the window and held at 1:1', () => {
    const steps = expertSteps(variant)
    // Stop two presses short of the window.
    const lastPress = steps.map((step) => step.kind).lastIndexOf('press')
    let current = start(variant)
    for (const step of steps.slice(0, lastPress - 2)) current = applyStep(variant, current, step)
    const tasks = balloonTasks(current.state, current.run)
    expect(tasks.find((task) => task.id === 'name')?.done).toBe(true)
    expect(tasks.find((task) => task.id === 'set')?.done).toBe(false)
  })
})

describe('each case puts a different mistiming on the arterial trace', () => {
  it('late deflation: assisted end-diastolic pressure is no longer below unassisted', () => {
    const late = steadyLandmarks(traceAt12(balloonStart('case-1')))!
    const aligned = steadyLandmarks(alignedLike('case-1'))!
    expect(late.assistedEndDiastolicMmHg).toBeGreaterThanOrEqual(late.unassistedEndDiastolicMmHg!)
    expect(late.assistedSystolicMmHg).toBeGreaterThanOrEqual(late.unassistedSystolicMmHg!)
    expect(aligned.unassistedEndDiastolicMmHg! - aligned.assistedEndDiastolicMmHg).toBeGreaterThan(
      4,
    )
  })

  it('early deflation, the distractor, still leaves the assisted end-diastolic pressure lower', () => {
    let state = balloonStart('case-1')
    state = mcsReducer(state, {
      type: 'SET_IABP_CONTROL',
      control: 'deflationOffsetMs',
      value: -120,
    })
    const early = steadyLandmarks(traceAt12(tick(state, 4)))!
    expect(early.assistedEndDiastolicMmHg).toBeLessThan(early.unassistedEndDiastolicMmHg!)
  })

  it('early inflation: the augmentation runs into systole, with no V between them', () => {
    expect(assistedBeatPeaks(traceAt12(balloonStart('case-2')))).toBe(1)
    expect(assistedBeatPeaks(alignedLike('case-2'))).toBe(2)
  })

  it('late inflation: a late augmentation below unassisted systole, the end-diastolic dip kept', () => {
    const late = steadyLandmarks(traceAt12(balloonStart('case-3')))!
    expect(late.augmentedDiastolicMmHg).toBeLessThan(late.unassistedSystolicMmHg!)
    expect(late.assistedEndDiastolicMmHg).toBeLessThan(late.unassistedEndDiastolicMmHg! - 4)
    expect(assistedBeatPeaks(traceAt12(balloonStart('case-3')))).toBe(2)
  })
})

describe('typical mistakes are recorded', () => {
  it('pushing a late deflation later first is recorded as added load and a wrong first move', () => {
    let current = ratio(start('case-1'), 2)
    current = {
      ...current,
      run: callError('case-1', current.state, current.run, 'late-deflation').run,
    }
    current = press(current, 'deflation', 'later')
    expect(iabp(current.state).deflationOffsetMs).toBe(170)
    expect(loadAddingPresses(current.run)).toHaveLength(1)
    // Recover, and finish the challenge.
    for (let i = 0; i < 9; i += 1) current = press(current, 'deflation', 'earlier')
    current = ratio(current, 1)
    current = { ...current, state: tick(current.state, 6 * cycleSeconds(current.state)) }
    expect(balloonTasks(current.state, current.run).every((task) => task.done)).toBe(true)
    const rows = balloonDebrief('case-1', current.state, current.run, false)
    const unmet = rows.filter((row) => !row.met).map((row) => row.label)
    expect(unmet).toEqual(['Your first timing move', 'Load on the ventricle'])
  })

  it('naming at 1:1, and naming the distractor, are recorded; the timing stays closed', () => {
    let current = start('case-1')
    const wrong = callError('case-1', current.state, current.run, 'early-deflation')
    expect(wrong.fits).toBe(false)
    current = { ...current, run: wrong.run }
    expect(current.run).toMatchObject({ firstCall: 'early-deflation', calledAtRatio: 1, misses: 1 })
    expect(balloonTasks(current.state, current.run).find((task) => task.id === 'name')?.done).toBe(
      false,
    )
    current = {
      ...current,
      run: callError('case-1', current.state, current.run, 'late-deflation').run,
    }
    const rows = balloonDebrief('case-1', current.state, current.run, false)
    expect(rows.find((row) => row.label === 'Compared at 1:2')?.met).toBe(false)
    expect(rows.find((row) => row.label === 'The timing error')?.met).toBe(false)
  })

  it('moving the event that was already right is a wrong first move, and can mistime it', () => {
    let current = ratio(start('case-2'), 2)
    current = {
      ...current,
      run: callError('case-2', current.state, current.run, 'early-inflation').run,
    }
    current = press(current, 'deflation', 'later')
    current = press(current, 'deflation', 'later')
    expect(iabp(current.state).deflationOffsetMs).toBe(40)
    expect(loadAddingPresses(current.run)).toHaveLength(1)
    const rows = balloonDebrief('case-2', current.state, current.run, false)
    expect(rows.find((row) => row.label === 'Your first timing move')?.met).toBe(false)
    expect(balloonTasks(current.state, current.run).find((task) => task.id === 'set')?.done).toBe(
      false,
    )
  })

  it('the hold needs the prescribed ratio and five beats after the last change', () => {
    let current = start('case-3')
    for (const step of expertSteps('case-3').slice(0, -2))
      current = applyStep('case-3', current, step)
    // Timing set, still at 1:2.
    expect(balloonTasks(current.state, current.run).map((task) => task.done)).toEqual([
      true,
      true,
      true,
      false,
    ])
    current = ratio(current, 1)
    // Three seconds is under five beats at this rate.
    expect(balloonTasks(current.state, current.run).at(-1)?.done).toBe(false)
    current = { ...current, state: tick(current.state, 2 * cycleSeconds(current.state)) }
    expect(balloonTasks(current.state, current.run).at(-1)?.done).toBe(true)
  })

  it('the controls stop at the module’s limits', () => {
    let current = start('case-1')
    for (let i = 0; i < 4; i += 1) current = press(current, 'deflation', 'later')
    expect(iabp(current.state).deflationOffsetMs).toBe(180)
    expect(pressTiming(current.state, current.run, 'deflation', 'later').action).toBeNull()
  })
})
