/** Everything a scene can show, as plain numbers, so that any two states can be blended. */
export type PoseShape<P> = { [Key in keyof P]: number }

export interface Keyframe<P> {
  /** 0-1 within the step. */
  at: number
  pose: Partial<P>
}

const ease = (t: number) => t * t * (3 - 2 * t)

/** Pose at time t (0-1) of a step that starts from `from`. Each value moves between its own keys. */
export function poseAt<P extends PoseShape<P>>(
  from: P,
  keys: readonly Keyframe<P>[],
  t: number,
): P {
  const out: P = { ...from }
  for (const name of Object.keys(from) as (keyof P)[]) {
    let at = 0
    let value: number = from[name]
    let settled = true
    for (const key of keys) {
      const next: number | undefined = key.pose[name]
      if (next === undefined) continue
      if (t >= key.at) {
        at = key.at
        value = next
        continue
      }
      out[name] = (value + (next - value) * ease((t - at) / (key.at - at))) as P[keyof P]
      settled = false
      break
    }
    if (settled) out[name] = value as P[keyof P]
  }
  return out
}

/** The pose a step starts from: every earlier step played to its end. */
export function startOfStep<P extends PoseShape<P>>(
  rest: P,
  steps: readonly { keys: readonly Keyframe<P>[] }[],
  index: number,
): P {
  return steps.slice(0, index).reduce<P>((pose, step) => poseAt(pose, step.keys, 1), rest)
}

/** A pose that every canvas of a stage reads on each frame, without rendering React. */
export class PoseStore<P> {
  private listeners = new Set<() => void>()
  constructor(public current: P) {}
  set(pose: P) {
    this.current = pose
    this.listeners.forEach((listener) => listener())
  }
  patch(pose: Partial<P>) {
    this.set({ ...this.current, ...pose })
  }
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }
}
