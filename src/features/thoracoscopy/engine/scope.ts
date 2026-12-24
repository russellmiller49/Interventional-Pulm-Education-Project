import type { Anatomy, Open, Port } from './anatomy'
import { add, across, clamp, cross, dot, HEAD, rotate, scale, unit, type Vec3 } from './vec'

export type ScopeKind = 'rigid-0' | 'rigid-30' | 'semi-rigid'

export interface ScopeSpec {
  name: string
  /** Outer radius, mm. */
  radius: number
  /** Field of view across the picture, degrees. */
  field: number
  /** Angle between the shaft and the direction of view, degrees. */
  angle: number
  /** Length of the part that bends, mm. */
  bends: number
  up: number
  down: number
  reach: number
  forceps: 'rigid' | 'flexible'
}

/**
 * What each forceps brings out. Sizes are the means of Dhooria 2014; `fat` repeats the share of
 * samples that held fat in Wurps 2016 (63% rigid, 39% flexible), as 5 and 3 of every 8.
 */
export const FORCEPS = {
  rigid: { mm: 13.9, fat: [1, 1, 0, 1, 0, 1, 1, 0] },
  flexible: { mm: 4.4, fat: [0, 1, 0, 0, 1, 0, 1, 0] },
} as const

export const SCOPES: Record<ScopeKind, ScopeSpec> = {
  'rigid-0': {
    name: 'Rigid, 0°',
    radius: 3.5,
    field: 78,
    angle: 0,
    bends: 0,
    up: 0,
    down: 0,
    reach: 250,
    forceps: 'rigid',
  },
  'rigid-30': {
    name: 'Rigid, 30°',
    radius: 3.5,
    field: 78,
    angle: 30,
    bends: 0,
    up: 0,
    down: 0,
    reach: 250,
    forceps: 'rigid',
  },
  'semi-rigid': {
    name: 'Flex-rigid',
    radius: 3.5,
    field: 90,
    angle: 0,
    bends: 50,
    up: 160,
    down: 130,
    reach: 220,
    forceps: 'flexible',
  },
}

/** What the hands control. Angles in degrees, depth in mm from the parietal pleura. */
export interface ScopePose {
  /** Swing of the shaft forward along the interspace. */
  along: number
  /** Swing of the shaft toward the head. */
  across: number
  depth: number
  roll: number
  /** Tip deflection of the flex-rigid scope: positive up. */
  flex: number
  /** How far the trocar stands inside the parietal pleura, mm. */
  sleeve: number
}

/** The trocar: how far in it can stand, and the radius of its bore, mm. */
export const TROCAR = { min: 4, max: 24, bore: 5, long: 60 }

export const START_POSE: ScopePose = {
  along: 0,
  across: 0,
  depth: 26,
  roll: 0,
  flex: 0,
  sleeve: 12,
}

/** The most the shaft can lean before it levers on a rib or on the edge of the port. */
export const LEAN = { along: 62, across: 50 }

export interface Optics {
  /** Tip of the scope. */
  p: Vec3
  forward: Vec3
  up: Vec3
  right: Vec3
  /** From outside the chest to the tip. */
  shaft: Vec3[]
  shaftDirection: Vec3
}

const RAD = Math.PI / 180

export function portFrame(port: Port) {
  const inward = unit(port.inward)
  const along = across(port.along, inward)
  const side = cross(inward, along)
  const head = dot(side, HEAD) > 0 ? side : scale(side, -1)
  return { inward, along, head, up: across(HEAD, inward) }
}

export function optics(port: Port, kind: ScopeKind, pose: ScopePose, outside = 90): Optics {
  const spec = SCOPES[kind]
  const { inward, along, head, up: up0 } = portFrame(port)
  const lean = Math.hypot(pose.along, pose.across)
  const axis =
    lean > 1e-4 ? cross(inward, unit(add(scale(along, pose.along), head, pose.across))) : along
  const turn = (v: Vec3) => rotate(v, axis, lean * RAD)
  const d = turn(inward)
  const up = rotate(turn(up0), d, pose.roll * RAD)
  const start = add(port.p, d, -outside)
  if (!spec.bends) {
    const p = add(port.p, d, pose.depth)
    const side = cross(d, up)
    const forward = rotate(d, side, spec.angle * RAD)
    const top = rotate(up, side, spec.angle * RAD)
    return { p, forward, up: top, right: cross(forward, top), shaft: [start, p], shaftDirection: d }
  }
  // The bending part can only bend once it has left the trocar.
  const free = clamp(pose.depth - pose.sleeve, 0.01, spec.bends)
  const total = (clamp(pose.flex, -spec.down, spec.up) * RAD * free) / spec.bends
  const base = add(port.p, d, pose.depth - free)
  const shaft: Vec3[] = [start, base]
  const at = (s: number): Vec3 => {
    const a = total * s
    const forwardBy = Math.abs(total) < 1e-3 ? free * s : (free * Math.sin(a)) / total
    const upBy = Math.abs(total) < 1e-3 ? 0 : (free * (1 - Math.cos(a))) / total
    return add(add(base, d, forwardBy), up, upBy)
  }
  for (let i = 1; i <= 10; i += 1) shaft.push(at(i / 10))
  const forward = add(scale(d, Math.cos(total)), up, Math.sin(total))
  const top = add(scale(up, Math.cos(total)), d, -Math.sin(total))
  return { p: at(1), forward, up: top, right: cross(forward, top), shaft, shaftDirection: d }
}

export type Contact = 'none' | 'wall' | 'lung' | 'rib' | 'end' | 'septum' | 'trocar'

/** Is this line of sight stopped by the inside of the trocar? */
export function inTrocar(o: Optics, pose: ScopePose, direction: Vec3) {
  const left = pose.sleeve - pose.depth
  if (left <= 0) return false
  const c = dot(o.shaftDirection, direction)
  return c <= 0 || (Math.sqrt(Math.max(0, 1 - c * c)) / c) * left > TROCAR.bore
}

/** Free space round the part of the scope inside the chest. */
export function clearance(
  anatomy: Anatomy,
  port: Port,
  kind: ScopeKind,
  pose: ScopePose,
  open: Open,
) {
  const { shaft, p } = optics(port, kind, pose)
  const r = SCOPES[kind].radius
  let wall = -anatomy.wall(p) - r * 0.7
  let lung = anatomy.lung(p, open) - r * 0.7
  const inside = shaft.slice(1, -1)
  const from = port.p
  for (const f of [0.35, 0.6, 0.8]) inside.push(add(from, add(shaft[1], from, -1), f))
  for (const q of inside) {
    // The first centimetre lies in the port.
    if (Math.hypot(q[0] - from[0], q[1] - from[1], q[2] - from[2]) < 16) continue
    wall = Math.min(wall, -anatomy.wall(q) - r + 1)
    lung = Math.min(lung, anatomy.lung(q, open) - r + 3)
  }
  return { wall, lung }
}

/** Moves the scope as far toward `next` as the chest allows. */
export function moveScope(
  anatomy: Anatomy,
  port: Port,
  kind: ScopeKind,
  from: ScopePose,
  next: ScopePose,
  open: Open,
): { pose: ScopePose; contact: Contact } {
  const spec = SCOPES[kind]
  const goal: ScopePose = {
    along: next.along,
    across: next.across,
    depth: clamp(next.depth, 4, spec.reach),
    roll: ((((next.roll + 180) % 360) + 360) % 360) - 180,
    flex: spec.bends ? clamp(next.flex, -spec.down, spec.up) : 0,
    sleeve: clamp(next.sleeve, TROCAR.min, TROCAR.max),
  }
  let contact: Contact =
    next.depth > spec.reach ? 'end' : next.sleeve < TROCAR.min ? 'trocar' : 'none'
  const lean = Math.hypot(goal.along / LEAN.along, goal.across / LEAN.across)
  if (lean > 1) {
    goal.along /= lean
    goal.across /= lean
    contact = 'rib'
  }
  const start = clearance(anatomy, port, kind, from, open)
  const turn = ((((goal.roll - from.roll + 180) % 360) + 360) % 360) - 180
  const step = (t: number): ScopePose => ({
    along: from.along + (goal.along - from.along) * t,
    across: from.across + (goal.across - from.across) * t,
    depth: from.depth + (goal.depth - from.depth) * t,
    roll: from.roll + turn * t,
    flex: from.flex + (goal.flex - from.flex) * t,
    sleeve: from.sleeve + (goal.sleeve - from.sleeve) * t,
  })
  const size =
    (Math.abs(goal.depth - from.depth) + Math.abs(goal.sleeve - from.sleeve)) / 3 +
    (Math.hypot(goal.along - from.along, goal.across - from.across) + Math.abs(turn) * 0.3) / 2 +
    Math.abs(goal.flex - from.flex) / 4
  const steps = clamp(Math.ceil(size), 1, 40)
  let reached = 0
  for (let i = 1; i <= steps; i += 1) {
    const c = clearance(anatomy, port, kind, step(i / steps), open)
    // Moving away from something the scope already touches is always allowed.
    if (c.wall < Math.min(0, start.wall - 0.05)) contact = 'wall'
    else if (c.lung < Math.min(0, start.lung - 0.05)) contact = 'lung'
    else {
      reached = i / steps
      continue
    }
    break
  }
  const pose = step(reached)
  pose.roll = ((((pose.roll + 180) % 360) + 360) % 360) - 180
  return { pose, contact }
}

/**
 * Swings the shaft so that the picture moves by these angles: `right` toward the right edge of the
 * picture and `up` toward its top.
 */
export function swing(
  port: Port,
  kind: ScopeKind,
  pose: ScopePose,
  right: number,
  up: number,
): ScopePose {
  const o = optics(port, kind, pose)
  const { inward, along, head } = portFrame(port)
  let d = o.shaftDirection
  d = rotate(d, o.up, -right * RAD)
  d = rotate(d, o.right, up * RAD)
  const c = clamp(dot(d, inward), -1, 1)
  const lean = Math.acos(c) / RAD
  const side = add(d, inward, -c)
  const n = Math.hypot(...side)
  if (n < 1e-6) return { ...pose, along: 0, across: 0 }
  const s = scale(side, 1 / n)
  const next = { ...pose, along: lean * dot(s, along), across: lean * dot(s, head) }
  // Swinging must not spin the picture, so the roll takes up what the new lean would add.
  const after = optics(port, kind, next)
  const want = rotate(rotate(o.up, o.up, -right * RAD), o.right, up * RAD)
  const flat = unit(add(want, after.forward, -dot(want, after.forward)))
  const spin = Math.atan2(dot(cross(after.up, flat), after.forward), dot(after.up, flat)) / RAD
  return { ...next, roll: pose.roll + clamp(spin, -20, 20) }
}

/** Swings until a point sits in the middle of the picture, or as near as the chest allows. */
export function centre(
  anatomy: Anatomy,
  port: Port,
  kind: ScopeKind,
  start: ScopePose,
  target: Vec3,
  open: Open,
): ScopePose {
  let pose = start
  for (let i = 0; i < 16; i += 1) {
    const o = optics(port, kind, pose)
    const v = add(target, o.p, -1)
    const ahead = Math.max(dot(v, o.forward), 1)
    const right = Math.atan2(dot(v, o.right), ahead) / RAD
    const up = Math.atan2(dot(v, o.up), ahead) / RAD
    if (Math.hypot(right, up) < 1.5) break
    const next = moveScope(
      anatomy,
      port,
      kind,
      pose,
      swing(port, kind, pose, right * 0.6, up * 0.6),
      open,
    )
    if (Math.hypot(next.pose.along - pose.along, next.pose.across - pose.across) < 0.05) break
    pose = next.pose
  }
  return pose
}

/** The pose that shows a point of the surface best, or null when no pose can show it. */
export function findView(
  anatomy: Anatomy,
  port: Port,
  kind: ScopeKind,
  target: { p: Vec3; n: Vec3 },
  open: Open,
  want = 48,
  sleeve = START_POSE.sleeve,
): ScopePose | null {
  const spec = SCOPES[kind]
  let best: ScopePose | null = null
  let top = -Infinity
  const rolls = spec.angle || spec.bends ? [0, 60, 120, 180, 240, 300] : [0]
  const bends = spec.bends ? [0, 45, 90, 130] : [0]
  const consider = (pose: ScopePose) => {
    const o = optics(port, kind, pose, 10)
    const v = add(target.p, o.p, -1)
    const d = Math.hypot(...v)
    const facing = -dot(v, target.n) / d
    const middle = dot(v, o.forward) / d
    if (d < 14 || d > 130 || facing < 0.12 || middle < 0.86) return
    const score =
      middle * 3 + Math.min(facing, 0.7) - Math.abs(d - want) / 60 - Math.abs(pose.flex) / 600
    if (score <= top) return
    if (anatomy.lung(o.p, open) < 5 || -anatomy.wall(o.p) < 5) return
    const c = clearance(anatomy, port, kind, pose, open)
    if (c.wall < 0 || c.lung < 0) return
    if (!anatomy.clear(o.p, add(target.p, target.n, 1.5), open)) return
    top = score
    best = pose
  }
  const sweep = (from: ScopePose, span: number, step: number, deep: number, stride: number) => {
    for (let a = -span; a <= span; a += step)
      for (let b = -span; b <= span; b += step) {
        const along = from.along + a
        const across = from.across + b
        if (Math.hypot(along / LEAN.along, across / LEAN.across) > 1) continue
        for (let z = -deep; z <= deep; z += stride) {
          const depth = from.depth + z
          if (depth < Math.max(10, sleeve) || depth > spec.reach) continue
          for (const roll of rolls)
            for (const flex of bends) consider({ along, across, depth, roll, flex, sleeve })
        }
      }
  }
  const coarse = spec.bends ? 15 : 8
  sweep({ ...START_POSE, depth: 90 }, 60, coarse, 80, coarse)
  if (best) {
    const near: ScopePose = best
    rolls.splice(0, rolls.length, near.roll)
    bends.splice(0, bends.length, near.flex)
    sweep(near, coarse * 0.7, coarse * 0.23, coarse * 0.7, coarse * 0.35)
  }
  return best
}
