import { CELL, NZ } from '../tissue/thermal'
import { fbm } from '../tissue/noise'

/** The block of airway wall, mm: half its width, its depth and its thickness front to back. */
export const HALF_WIDTH = 11
export const DEPTH = NZ * CELL
export const THICK = 9

/** Height of the natural surface at a place; level under the instrument. */
export function surfaceHeight(x: number, back: number, tumor: number) {
  const r = Math.hypot(x, back)
  const away = 1 - Math.exp(-((r / 3.4) ** 2))
  const lumps = tumor > 0 ? 0.95 * fbm(x / 3.4 + 4, back / 3.4, 1.7, 3, 11) : 0
  const folds =
    tumor > 0
      ? 0
      : 0.28 * Math.sin(x * 0.95 + 0.8) * Math.exp(-tumor) + 0.12 * fbm(x, back, 0.4, 2, 5)
  return away * (lumps + folds)
}
