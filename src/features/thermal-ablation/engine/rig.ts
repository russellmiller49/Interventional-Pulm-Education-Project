import { clamp } from '@/features/therapeutic-bronchoscopy/airway/space'

import { type Hand, restHand } from './hand'
import { type BlockOptions, HeatBlock, type Source } from './heatBlock'

export type Motion = 'still' | 'slow' | 'fast'
/** Speed of the hand, mm/s. */
export const SPEED: Record<Motion, number> = { still: 0, slow: 2, fast: 6 }
/** Half of the stretch that painting covers, and how far the tool can be carried, mm. */
export const SWEEP = 6
export const EDGE = 9
/** Share of a wall full of gas that one second of contact at 1 L/min leaves behind. */
const LEAK = 0.45

/**
 * What the instrument delivers while the pedal is down, asked again on every step. `stop` ends the
 * activation until the pedal goes down again.
 */
export type Drive = (hand: Hand, block: HeatBlock, on: number) => Source | null | 'stop'

/** The instrument, the pedal and the tissue under them. Changes many times a second, outside React. */
export class Rig {
  block: HeatBlock
  readonly hand: Hand
  motion: Motion = 'still'
  pressed = false
  /** The generator has ended this activation by itself. */
  stopped = false
  /** Length of this activation and of the longest one, s. */
  on = 0
  longest = 0
  /** Argon that has entered the wall, 0 to 1, and where. */
  gas = 0
  gasAt = 0
  private flow = 0
  private way = 1
  private drive: Drive = () => null

  constructor(options: BlockOptions, look: Hand['look']) {
    this.block = new HeatBlock(options)
    this.hand = { ...restHand, look }
  }

  /** New tissue, with the tool back over its middle. */
  fresh(options: BlockOptions) {
    this.block = new HeatBlock(options)
    this.press(false)
    this.longest = 0
    this.gas = 0
    this.stopped = false
    this.hand.x = this.motion === 'still' ? 0 : -SWEEP
  }
  /** Saline and suction: clears the blood off the surface. */
  rinse() {
    this.block.film.fill(0)
  }
  hold(change: Partial<Hand>) {
    Object.assign(this.hand, change)
  }
  use(drive: Drive) {
    this.drive = drive
  }
  /** Argon flow, L/min. */
  feed(flow: number) {
    this.flow = flow
  }
  move(x: number) {
    this.hand.x = clamp(x, -EDGE, EDGE)
  }
  pace(motion: Motion) {
    this.motion = motion
    if (motion !== 'still') this.hand.x = -SWEEP
  }
  press(down: boolean) {
    this.pressed = down
    this.on = 0
    if (!down) this.hand.source = null
    else this.stopped = false
    if (down && Math.abs(this.hand.x) > SWEEP - 0.2) this.way = this.hand.x > 0 ? -1 : 1
  }
  /** Moves the hand and the clock on. Returns false once nothing changes any more. */
  step(dt: number) {
    const { hand, block } = this
    if (this.pressed) {
      this.on += dt
      this.longest = Math.max(this.longest, this.on)
      if (this.motion !== 'still') {
        hand.x += this.way * SPEED[this.motion] * dt
        if (Math.abs(hand.x) > SWEEP) {
          hand.x = clamp(hand.x, -SWEEP, SWEEP)
          this.way = hand.x > 0 ? -1 : 1
        }
      }
      const given = this.stopped ? 'stop' : this.drive(hand, block, this.on)
      this.stopped = given === 'stop'
      hand.source = given === 'stop' ? null : given
      if (this.flow > 0 && hand.gap < 0.6) {
        if (this.gas === 0) this.gasAt = hand.x
        this.gas = Math.min(1, this.gas + dt * LEAK * (0.4 + 0.6 * this.flow))
      }
    }
    if (!this.pressed && block.hottest < 39) return false
    block.step(dt, hand.source, hand.x)
    return true
  }
}
