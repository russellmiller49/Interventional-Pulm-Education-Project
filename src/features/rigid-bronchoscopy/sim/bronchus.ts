import type { Settings } from './ventilation'

/** Head turn in degrees: positive is to the patient's left, which lines the barrel up on the right. */
export const NEEDED = { right: 25, left: -35 }

/** Lean of the barrel for a head turn: positive points into the left main bronchus. */
export const yawOf = (head: number) =>
  head > 0 ? -Math.min(16, head * 0.4) : Math.min(24, -head * 0.5)

/** Where a straight barrel gets to. Not in line, it stops on the carina. */
export function barrelInBronchus(
  head: number,
  wanted: number,
): { depth: number; blocked: boolean; tip: Settings['tip'] } {
  const side = head >= NEEDED.right ? 'right' : head <= NEEDED.left ? 'left' : null
  const blocked = !side && wanted > -3
  const depth = blocked ? -3 : wanted
  return { depth, blocked, tip: depth > 4 && side ? side : 'trachea' }
}
