import { type Goal, goalSays, harm, type LabState } from './content/labs'
import { electrodes, type Electrode, modeOf, type ModeId, output } from './engine/generator'
import { laserOf, type LaserId } from './engine/lasers'
import { lightOf } from './engine/optics'
import { type Drive, type Motion, Rig, SWEEP } from './engine/rig'

/** Plays a goal of the labs with one setting held, as a learner would. */
export const goal = (list: Goal[], id: string) => list.find((item) => item.id === id) as Goal

/** What the lab knows after each step, as the lab screens work it out. */
const stateOf = (rig: Rig, extra: Partial<LabState>): LabState => {
  const { block, hand } = rig
  const stretch = (2 * SWEEP + 2) / Math.max(2, block.width)
  return {
    onTime: block.onTime,
    depth: block.deepest,
    crater: block.deepestCrater,
    char: Math.max(block.charred(-SWEEP - 1, SWEEP + 1, 1.2) * stretch, block.charUnder(hand.x)),
    popped: block.popped !== null,
    tumor: block.tumor,
    longest: rig.longest,
    sealed: block.covered(-SWEEP, SWEEP),
    width: block.width,
    gas: rig.gas,
    ...extra,
  }
}

interface Try {
  look: 'fiber' | 'probe' | 'knife' | 'argon'
  gap: number
  motion?: Motion
  rinse?: boolean
  flow?: number
  drive: Drive
  extra?: () => Partial<LabState>
  /** AUTO STOP of the generator. */
  stops?: boolean
}
function* hold(goal: Goal, attempt: Try, seconds: number) {
  const rig = new Rig(goal.tissue, attempt.look)
  rig.hold({ gap: attempt.gap })
  rig.pace(attempt.motion ?? 'still')
  if (attempt.rinse) rig.rinse()
  if (attempt.flow) rig.feed(attempt.flow)
  rig.use(attempt.drive)
  rig.press(true)
  for (let t = 0; t < seconds; t += 0.2) {
    for (let i = 0; i < 5; i += 1) rig.step(0.04)
    yield stateOf(rig, attempt.extra?.() ?? {})
  }
}
export function play(goal: Goal, attempt: Try, seconds = 15): 'met' | 'lost' | 'open' {
  for (const state of hold(goal, attempt, seconds)) {
    if (harm(state, goal) ?? goal.lost?.(state)) return 'lost'
    if (goal.met(state)) return 'met'
  }
  return 'open'
}
/** What the lab says after the goal was met and the pedal stayed down for so many seconds. */
export function holdOn(goal: Goal, attempt: Try, seconds: number) {
  const last = [...hold(goal, attempt, seconds)].at(-1)
  return last && goalSays(goal, last, 'The goal.')?.text
}
export const laser = (
  id: LaserId,
  power: number,
  gap: number,
  kind: Goal['kind'],
  more?: Partial<Try>,
) =>
  ({ look: 'fiber', gap, drive: () => lightOf(laserOf(id).nm, power, gap, kind), ...more }) as Try

export function current(
  mode: ModeId,
  effect: number,
  tool: Electrode['id'],
  more: Partial<Try>,
): Try {
  let stopped = false
  const stops = more.stops ?? (mode === 'softCOAG' || mode === 'forcedCOAG')
  return {
    look: tool,
    gap: 0,
    drive: (hand, block, on) => {
      const now = output(modeOf(mode), effect, electrodes[tool], hand, block, on, stops)
      if (now.idle === 'dry') stopped = true
      return now.idle === 'dry' ? 'stop' : now.source
    },
    extra: () => ({ stopped, mode }),
    ...more,
  }
}
