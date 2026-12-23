import { interspaceY, mix, TRACT_WALL } from './space'

/**
 * Everything the airway scene can show, as plain numbers, so that a step is a set of keyframes and
 * any two states can be blended. Instrument positions are distances along the tube path (mm).
 */
export interface Pose {
  /** Puncture level (y) and how far the whole pass sits to the patient's left of the midline. */
  level: number
  shift: number
  /** How far the path runs in front of its proper course, mm; 16 puts a tube outside the trachea. */
  front: number
  /** Endotracheal tube: height of the tip, cuff 0-1, opacity. */
  ettTip: number
  ettCuff: number
  ett: number
  /** Bronchoscope: how far its tip sits inside (+) or beyond (-) the tube tip. */
  scope: number
  scopeOut: number
  /** 1 = the bronchoscope goes down the new tube instead, with its tip at `scopeAt` along it. */
  scopeVia: number
  scopeAt: number
  incision: number
  /** Indentation of the front wall under a finger or an instrument, mm. */
  tent: number
  needle: number
  needleOn: number
  syringe: number
  bubbles: number
  wire: number
  wireOn: number
  /** 0 = the wire lies along the needle, 1 = along the tube path. */
  wireBend: number
  punch: number
  punchOn: number
  guide: number
  dilator: number
  dilatorOn: number
  tube: number
  tubeOn: number
  tubeCuff: number
  loader: number
  loaderOn: number
  /** Inner cannula: 0 in place, 1 taken out. */
  inner: number
  /** Dried secretions at the tip of the tube, 0-1. */
  plug: number
  /** Suction catheter: distance of its tip along the tube path. */
  catheter: number
  catheterOn: number
  /** Radius the tract keeps once the instrument that made it is out. */
  hold: number
  blood: number
  /** A fingertip on (or in) the front of the neck. */
  finger: number
  fingerOn: number
}

export const LEVEL_2_3 = interspaceY(2)

export const restPose: Pose = {
  level: LEVEL_2_3,
  shift: 0,
  front: 0,
  ettTip: -62,
  ettCuff: 1,
  ett: 1,
  scope: 4,
  scopeOut: 1,
  scopeVia: 0,
  scopeAt: -10,
  incision: 0,
  tent: 0,
  needle: -45,
  needleOn: 0,
  syringe: 1,
  bubbles: 0,
  wire: -30,
  wireOn: 0,
  wireBend: 0,
  punch: -40,
  punchOn: 0,
  guide: -60,
  dilator: -50,
  dilatorOn: 0,
  tube: -60,
  tubeOn: 0,
  tubeCuff: 0,
  loader: 1,
  loaderOn: 1,
  inner: 0,
  plug: 0,
  catheter: -20,
  catheterOn: 0,
  hold: 0,
  blood: 0,
  finger: -20,
  fingerOn: 0,
}

export interface Keyframe {
  /** 0-1 within the step. */
  at: number
  pose: Partial<Pose>
}

const ease = (t: number) => t * t * (3 - 2 * t)

/** Pose at time t (0-1) of a step that starts from `from`. Each value moves between its own keys. */
export function poseAt(from: Pose, keys: Keyframe[], t: number): Pose {
  const out = { ...from }
  for (const name of Object.keys(from) as (keyof Pose)[]) {
    let at = 0
    let value = from[name]
    for (const key of keys) {
      const next = key.pose[name]
      if (next === undefined) continue
      if (t >= key.at) {
        at = key.at
        value = next
        continue
      }
      out[name] = mix(value, next, ease((t - at) / (key.at - at)))
      value = Number.NaN
      break
    }
    if (!Number.isNaN(value)) out[name] = value
  }
  return out
}

export const withPose = (pose: Partial<Pose>, base: Pose = restPose): Pose => ({ ...base, ...pose })

export const PUNCH = { radius: 2.35, taper: 16 }
export const DILATOR = { radius: 6.35, taper: 46 }
export const TUBE = { radius: 6.1, taper: 20 }

/** How wide the tissue is held open, from whichever instrument stretches it most at the wall. */
export function opening(pose: Pose) {
  const candidates = [
    { tip: pose.punch, on: pose.punchOn, ...PUNCH },
    { tip: pose.dilator, on: pose.dilatorOn, ...DILATOR },
    { tip: pose.tube + 16 * pose.loader * pose.loaderOn, on: pose.tubeOn, ...TUBE },
  ].map((c) => ({ ...c, radius: c.on > 0.5 ? c.radius : 0 }))
  const size = (c: (typeof candidates)[number]) =>
    c.radius * Math.min(1, Math.max(0, (c.tip - TRACT_WALL + 12) / c.taper))
  return candidates.reduce((best, c) => (size(c) > size(best) ? c : best))
}

/** A pose that both the cutaway and the bronchoscope view read on every frame. */
export class PoseStore {
  private listeners = new Set<() => void>()
  constructor(public current: Pose) {}
  set(pose: Pose) {
    this.current = pose
    this.listeners.forEach((listener) => listener())
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}
