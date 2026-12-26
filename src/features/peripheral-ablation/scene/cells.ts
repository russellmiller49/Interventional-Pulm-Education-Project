/**
 * What happens to a sheet of tumor cells beside each applicator, as plain numbers for every cell and
 * moment. x runs away from the applicator, 0 at its surface to 1 at the far side of the picture.
 */
export type CellShow = 'rfa' | 'mwa' | 'cryo' | 'pef' | 'after'

export interface CellState {
  /** Size against a living cell. */
  size: number
  /** 0-1: protein coagulated, opaque and pale. */
  set: number
  /** 0-1: charred. */
  char: number
  /** 0-1: holes in the membrane. */
  pores: number
  /** 0-1: ice inside the cell. */
  frost: number
  /** 0-1: membrane torn or cell broken into fragments. */
  broken: number
  /** 0-1: shrunken and wrinkled by loss of water. */
  dry: number
}

const LIVING: CellState = { size: 1, set: 0, char: 0, pores: 0, frost: 0, broken: 0, dry: 0 }
const clamp = (x: number) => Math.max(0, Math.min(1, x))
export const ramp = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/** How far the ice has come, 0-1 across the picture (above 1: past its edge). */
export function iceFront(t: number) {
  if (t < 0.3) return ramp(0.02, 0.3, t) * 0.95
  if (t < 0.48) return 0.95 * (1 - ramp(0.34, 0.47, t))
  if (t < 0.76) return ramp(0.5, 0.74, t) * 1.12
  return 1.12 * (1 - ramp(0.8, 0.93, t))
}

/** 1 while a packet of pulses is being delivered. */
export const pulse = (t: number) => (t > 0.05 && t < 0.4 ? Math.max(0, Math.sin(t * 120)) ** 6 : 0)

export function cellState(show: CellShow, x: number, seed: number, t: number): CellState {
  const jitter = (seed - 0.5) * 0.1
  if (show === 'rfa' || show === 'mwa') {
    // Current heats the first millimeters and conduction carries it on; the field heats at once.
    const warm =
      show === 'rfa' ? t * 1.55 - (x + jitter) * 1.05 : t * 1.7 - 0.12 - (x + jitter) * 0.42
    const set = ramp(0.16, 0.42, warm)
    return {
      ...LIVING,
      set,
      size: 1 - 0.16 * set,
      dry: 0.5 * set,
      char: show === 'rfa' ? ramp(0.24, 0.1, x) * ramp(0.74, 0.92, t) : 0,
    }
  }
  if (show === 'cryo') {
    const near = x + jitter < 0.78
    const front = iceFront(t)
    const iced = ramp(x - 0.03, x + 0.1, front)
    const thawed = ramp(0.36, 0.48, t)
    const torn = near ? (x < 0.42 ? ramp(0.4, 0.5, t) : ramp(0.82, 0.95, t)) : 0
    return {
      ...LIVING,
      dry: iced * 0.9,
      size: 1 - 0.24 * iced + 0.2 * thawed * (1 - iced) * (near ? 1 : 0.2),
      frost: iced * (x < 0.42 ? 1 : t > 0.5 && near ? 0.75 : 0.1),
      broken: torn,
    }
  }
  if (show === 'pef') {
    const reached = x + jitter < 0.86
    if (!reached) return { ...LIVING, pores: 0.25 * ramp(0.1, 0.3, t) * (1 - ramp(0.42, 0.52, t)) }
    const dying = ramp(0.6 + seed * 0.12, 0.84 + seed * 0.12, t)
    return {
      ...LIVING,
      pores: ramp(0.08, 0.32, t) * (1 - 0.75 * dying),
      size: 1 + 0.07 * ramp(0.2, 0.45, t) - 0.46 * dying,
      dry: dying,
      broken: dying,
    }
  }
  // Days after any energy: dead cells beside living ones.
  const dead = x < 0.5 ? 1 : 0
  return { ...LIVING, size: 1 - 0.35 * dead, dry: 0.7 * dead, broken: 0.7 * dead, set: 0.3 * dead }
}
