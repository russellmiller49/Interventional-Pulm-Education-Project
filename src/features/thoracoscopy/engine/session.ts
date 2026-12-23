import type { Anatomy, Hit, Part, Port, Sample, Zone } from './anatomy'
import {
  HEALTHY,
  castLesions,
  lesionAt,
  onPlaque,
  seedLesions,
  seedStrands,
  type Lesion,
  type LesionSpec,
  type Look,
  type Strand,
  type StrandSpec,
} from './disease'
import { BARE, bundleGap, nameAt, type Named, nearLine } from './naming'
import {
  centre,
  type Contact,
  findView,
  moveScope,
  optics,
  type Optics,
  SCOPES,
  type ScopeKind,
  type ScopePose,
  START_POSE,
  swing,
} from './scope'
import { add, clamp, distance, dot, DOWN, sub, unit, type Vec3 } from './vec'

export type Tool = 'none' | 'suction' | 'forceps' | 'talc'

export interface ChestState {
  look?: Partial<Look>
  lesions?: LesionSpec[]
  strands?: StrandSpec[]
  fluid?: { ml: number; colour: string; clear: number }
  /** The most the lung can open again: 1 unless it is trapped. */
  opensTo?: number
  seed?: number
}

export interface Bite {
  p: Vec3
  part: Part
  place: Named
  lesion: Lesion | null
  overRib: boolean
  /** Distance to the nearest intercostal vessels, mm. */
  bundle: number
  /** Within 6 cm of the spine, where the artery is uncovered. */
  nearSpine: boolean
  plaque: boolean
  /** Taken after the chest was dry and all regions had been seen. */
  ready: boolean
  /** Taken after talc had gone in. */
  dusted: boolean
}

export const SURVEY: Zone[] = [
  'apex',
  'posterior',
  'lateral',
  'anterior',
  'mediastinum',
  'diaphragm',
  'recess',
]

/** Share of each region that counts as having looked at it, given what the fallen lung covers. */
export const SURVEY_GOALS: Record<(typeof SURVEY)[number], number> = {
  apex: 0.5,
  posterior: 0.7,
  lateral: 0.45,
  anterior: 0.65,
  mediastinum: 0.24,
  diaphragm: 0.42,
  recess: 0.5,
  'lung-upper': 0.3,
  'lung-middle': 0.3,
  'lung-lower': 0.3,
}
export const surveyed = (seen: Record<Zone, number>, zone: Zone) =>
  Math.min(1, seen[zone] / SURVEY_GOALS[zone])

export interface Snapshot {
  kind: ScopeKind
  pose: ScopePose
  contact: Contact
  tool: Tool
  /** mL left in the chest. */
  fluid: number
  drained: number
  submerged: boolean
  open: number
  fog: number
  looking: (Named & { distance: number; lesion: Lesion | null }) | null
  /** Share of each region seen, 0 to 1. */
  seen: Record<Zone, number>
  bites: Bite[]
  talcUsed: number
  talcSpread: number
  bleeding: number
  version: number
}

export type PaintListener = (
  part: Exclude<Part, 'lung'>,
  uv: [number, number],
  channel: 0 | 1 | 2,
  radius: number,
  amount: number,
) => void

const TALC_GRAMS = 4
const METER = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [0.8, 0.8],
  [-0.8, 0.8],
  [0.8, -0.8],
  [-0.8, -0.8],
]
const BREATHS = 14 / 60
const BEATS = 78 / 60

/**
 * One patient on the table. The frame loop calls `advance`; controls call the verbs; React reads
 * `snapshot`, which changes at most eight times a second.
 */
export class Session {
  kind: ScopeKind
  port: Port
  pose: ScopePose = { ...START_POSE }
  contact: Contact = 'none'
  tool: Tool = 'none'
  /** The trigger: suction or spray is running, or the jaws are closing. */
  active = false
  fluid = 0
  drained = 0
  level = 999
  open = 0
  openGoal = 0
  opensTo = 1
  fog = 0
  time = 0
  breath = 0
  beat = 0
  stir = 0
  jaws = 1
  reach = 0
  bleeding = 0
  talcUsed = 0
  lesions: Lesion[] = []
  strands: Strand[] = []
  look: Look = HEALTHY
  fluidLook = { colour: '#b98a35', clear: 0.03 }
  bites: Bite[] = []
  readonly seen: Uint8Array
  readonly talc: Float32Array
  hit: (Hit & { lesion: Lesion | null }) | null = null
  still = false
  /** How fast each control is being driven: degrees or mm a second. */
  readonly drive = { right: 0, up: 0, push: 0, turn: 0, bend: 0 }
  private route: ScopePose[] = []
  /** Mean light returned across the picture for a lamp of unit power, for the exposure. */
  brightness = 1 / 2000
  private readonly listeners = new Set<() => void>()
  private readonly painters = new Set<PaintListener>()
  private readonly painted: Parameters<PaintListener>[] = []
  private readonly totals: Record<string, number> = {}
  private held: Contact = 'none'
  private heldFor = 0
  private tick = 0
  private version = 0
  private cached: Snapshot | null = null
  private bleedAt: Vec3 | null = null

  constructor(
    readonly anatomy: Anatomy,
    chest: ChestState = {},
    options: { kind?: ScopeKind; port?: Port; pose?: Partial<ScopePose> } = {},
  ) {
    this.kind = options.kind ?? 'rigid-0'
    this.port = options.port ?? anatomy.port(6, 'mid-axillary')
    this.seen = new Uint8Array(anatomy.samples.length)
    this.talc = new Float32Array(anatomy.samples.length)
    for (const s of anatomy.samples) this.totals[s.zone] = (this.totals[s.zone] ?? 0) + 1
    this.load(chest)
    this.pose = { ...START_POSE, ...options.pose }
  }

  load(chest: ChestState) {
    this.look = { ...HEALTHY, ...chest.look }
    this.lesions = seedLesions(this.anatomy, chest.lesions ?? [], chest.seed ?? 5)
    this.strands = seedStrands(this.anatomy, chest.strands ?? [])
    this.fluid = chest.fluid?.ml ?? 0
    this.fluidLook = chest.fluid ?? this.fluidLook
    this.level = this.anatomy.level(this.fluid)
    this.drained = 0
    this.opensTo = chest.opensTo ?? 1
    this.open = 0
    this.openGoal = 0
    this.changed()
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  onPaint(listener: PaintListener) {
    this.painters.add(listener)
    // A view that opens late still gets the talc and the bites already made.
    this.painted.forEach((p) => listener(...p))
    return () => {
      this.painters.delete(listener)
    }
  }

  private paint(...stroke: Parameters<PaintListener>) {
    if (stroke[2] !== 0 || this.painted.length < 4000) this.painted.push(stroke)
    this.painters.forEach((listener) => listener(...stroke))
  }

  changed() {
    this.version += 1
    this.cached = null
    this.listeners.forEach((listener) => listener())
  }

  optics(): Optics {
    return optics(this.port, this.kind, this.pose)
  }

  // ------------------------------------------------------------ what the hands do

  private go(next: ScopePose) {
    this.route = []
    const { pose, contact } = moveScope(
      this.anatomy,
      this.port,
      this.kind,
      this.pose,
      next,
      this.open,
    )
    this.pose = pose
    if (contact !== 'none') {
      this.held = contact
      this.heldFor = 0.5
      if (contact === 'lung' || contact === 'wall') this.fog = Math.min(0.75, this.fog + 0.02)
    }
    this.contact = this.held
  }

  aim(right: number, up: number) {
    this.go(swing(this.port, this.kind, this.pose, right, up))
  }
  push(mm: number) {
    this.go({ ...this.pose, depth: this.pose.depth + mm })
  }
  turn(degrees: number) {
    this.go({ ...this.pose, roll: this.pose.roll + degrees })
  }
  bend(degrees: number) {
    this.go({ ...this.pose, flex: this.pose.flex + degrees })
  }
  /** Draws back into the port, swings, and goes in again along the new line. */
  fly(pose: ScopePose) {
    if (this.still) {
      this.place(pose)
      return
    }
    const out = Math.min(this.pose.depth, 24)
    this.route = [
      { ...this.pose, depth: out, flex: 0 },
      { ...pose, depth: Math.min(pose.depth, 24), flex: 0 },
      { ...pose, flex: 0 },
      { ...pose },
    ]
  }
  get flying() {
    return this.route.length > 0
  }
  private followRoute(step: number) {
    const goal = this.route[0]
    if (!goal) return
    const { pose } = this
    const turn = ((((goal.roll - pose.roll + 180) % 360) + 360) % 360) - 180
    const far = Math.max(
      Math.abs(goal.depth - pose.depth) / 75,
      Math.hypot(goal.along - pose.along, goal.across - pose.across) / 60,
      Math.abs(turn) / 170,
      Math.abs(goal.flex - pose.flex) / 110,
    )
    if (far <= step) {
      this.pose = { ...goal }
      this.route.shift()
      return
    }
    const t = step / far
    this.pose = {
      along: pose.along + (goal.along - pose.along) * t,
      across: pose.across + (goal.across - pose.across) * t,
      depth: pose.depth + (goal.depth - pose.depth) * t,
      roll: pose.roll + turn * t,
      flex: pose.flex + (goal.flex - pose.flex) * t,
    }
  }

  place(pose: ScopePose) {
    this.route = []
    this.pose = { ...pose }
    this.held = 'none'
    this.contact = 'none'
    this.survey()
    this.changed()
  }

  setKind(kind: ScopeKind) {
    this.route = []
    this.kind = kind
    this.pose = { ...START_POSE }
    this.changed()
  }
  setPort(port: Port) {
    this.route = []
    this.port = port
    this.pose = { ...START_POSE }
    this.changed()
  }
  /** Presses or lets go of the trigger. */
  trigger(on: boolean) {
    this.active = on
  }
  setTool(tool: Tool) {
    this.tool = tool
    this.active = false
    this.jaws = 1
    this.reach = 0
    this.changed()
  }
  /** Take the scope out, wipe the lens, put it back. */
  wipe() {
    this.fog = 0
    this.changed()
  }

  /** How far past the lens the tool has to go to touch what it points at, mm. */
  get toolGap() {
    return this.hit ? this.hit.distance : Infinity
  }
  get canBite() {
    return (
      this.tool === 'forceps' &&
      this.toolGap < 46 &&
      this.hit !== null &&
      this.level > this.hit.p[0]
    )
  }

  bite(): Bite | null {
    if (!this.canBite || !this.hit) return null
    const { p, part, lesion } = this.hit
    const at = lesion ? lesion.p : p
    const seen = this.seenShare()
    const bite: Bite = {
      p: at,
      part,
      place: nameAt(this.anatomy, { p: at, part }, this.open),
      lesion,
      overRib: part === 'wall' && this.anatomy.overRib(at),
      bundle: part === 'wall' ? bundleGap(this.anatomy, at) : 99,
      nearSpine: part === 'wall' && this.anatomy.wallT(at) < BARE,
      plaque: part === 'wall' && onPlaque(at, this.look.plaque),
      ready: this.fluid === 0 && SURVEY.every((zone) => surveyed(seen, zone) >= 1),
      dusted: this.talcUsed > 0,
    }
    this.bites = [...this.bites, bite]
    this.jaws = 0
    if (part !== 'lung') {
      this.paint(part, this.anatomy.uv(part, at), 2, 3.4, 1.4)
      this.paint(part, this.anatomy.uv(part, at), 1, 3, 0.5)
      this.trickle(at, part, 10)
    }
    this.changed()
    return bite
  }

  /** Blood runs down the surface with gravity. */
  private trickle(from: Vec3, part: Exclude<Part, 'lung'>, run: number) {
    let p = from
    for (let s = 0; s < run; s += 1.1) {
      const n = this.anatomy.inward(p)
      const flat = add(DOWN, n, -dot(DOWN, n))
      if (Math.hypot(...flat) < 0.12) break
      p = this.anatomy.onWall(add(p, unit(flat), 1.1))
      const now = this.anatomy.partAt(p)
      this.paint(now, this.anatomy.uv(now, p), 1, 1.5 - s / (run * 1.6), 0.34)
    }
    void part
  }

  bleed(at: Vec3 | null, rate: number) {
    this.bleedAt = at
    this.bleeding = rate
    this.changed()
  }

  /** The pose that shows the most disease in a region, clear of any strand across the lens. */
  showcase(zone: Zone = 'posterior', want = 52): ScopePose | null {
    const pool = this.anatomy.samples.filter((s) => s.zone === zone)
    const middle: Vec3 = [-88, -35, -80]
    const order = pool
      .map((s) => ({
        s,
        n: this.lesions.length
          ? this.lesions.filter((l) => distance(l.p, s.p) < 24).length - Math.max(0, s.p[1])
          : -distance(s.p, middle),
      }))
      .sort((a, b) => b.n - a.n)
    for (const { s } of order.slice(0, 60)) {
      const pose = this.poseFor(s, want)
      if (!pose) continue
      const { p } = optics(this.port, this.kind, pose)
      if (this.strands.every((strand) => nearLine([strand.a, strand.b], p) > 32)) return pose
    }
    return null
  }

  setOpen(goal: number) {
    this.openGoal = Math.min(goal, this.opensTo)
  }

  // ------------------------------------------------------------ time

  advance(dt: number) {
    const step = Math.min(dt, 0.1)
    this.time += step
    if (!this.still) {
      const phase = (this.time * BREATHS) % 1
      this.breath = 3.2 * Math.sin(phase * Math.PI * 2)
      const b = (this.time * BEATS) % 1
      this.beat =
        1.5 * Math.exp(-(((b - 0.16) / 0.09) ** 2)) + 0.5 * Math.exp(-(((b - 0.42) / 0.1) ** 2))
    }
    const { right, up, push, turn, bend } = this.drive
    if (right || up) this.aim(right * step, up * step)
    if (push) this.push(push * step)
    if (turn) this.turn(turn * step)
    if (bend) this.bend(bend * step)
    this.followRoute(step)
    this.heldFor -= step
    if (this.heldFor <= 0) this.held = 'none'
    this.contact = this.held
    this.open += clamp(this.openGoal - this.open, -step * 0.22, step * 0.16)
    // A lung on its way up pushes the scope back into the port.
    if (this.open > 0.02) {
      let { depth } = this.pose
      const limit = depth - step * 160
      while (depth > Math.max(4, limit) && this.anatomy.lung(this.optics().p, this.open) < 7) {
        depth -= 1
        this.pose = { ...this.pose, depth: Math.max(4, depth) }
      }
    }
    this.jaws = Math.min(1, this.jaws + step * 0.9)
    this.reach += clamp((this.tool === 'none' ? 0 : 1) - this.reach, -step * 3, step * 2)
    this.stir = Math.max(0, this.stir - step * 0.8)
    if (this.active) {
      if (this.tool === 'suction') this.suck(step)
      if (this.tool === 'talc') this.spray(step)
    }
    if (this.bleeding > 0) {
      this.fluid += this.bleeding * step
      this.level = this.anatomy.level(this.fluid)
      if (this.bleedAt && Math.floor(this.time * 3) !== Math.floor((this.time - step) * 3))
        this.trickle(this.bleedAt, this.anatomy.partAt(this.bleedAt), 26)
    }
    this.tick += step
    if (this.tick > 0.125) {
      this.tick = 0
      this.survey()
      this.changed()
    }
  }

  private suck(step: number) {
    const tip = add(this.optics().p, this.optics().forward, 12)
    if (tip[0] < this.level - 3 || this.fluid <= 0) return
    const taken = Math.min(this.fluid, 170 * step)
    this.fluid = this.fluid - taken < 6 ? 0 : this.fluid - taken
    this.drained += taken
    this.level = this.anatomy.level(this.fluid)
    this.stir = 1
  }

  private spray(step: number) {
    if (this.talcUsed >= TALC_GRAMS) {
      this.active = false
      return
    }
    this.talcUsed = Math.min(TALC_GRAMS, this.talcUsed + step * 0.22)
    const { p, forward } = this.optics()
    const from = add(p, forward, 10)
    this.anatomy.samples.forEach((s, i) => {
      const v = sub(s.p, from)
      const d = Math.hypot(...v)
      if (d > 125 || d < 2) return
      const c = dot(v, forward) / d
      const cloud = Math.exp(-d / 75) * (c > 0.35 ? 1 : 0.16) * (s.p[0] > this.level ? 0 : 1)
      const dose = step * cloud * 0.95
      if (dose < 0.004 || (d < 90 && (i + Math.floor(this.time * 20)) % 4)) return
      if (!this.anatomy.clear(from, s.p, this.open)) return
      this.talc[i] = Math.min(1, this.talc[i] + dose * 4)
      if (s.part !== 'lung') this.paint(s.part, s.uv, 0, 9, dose * 2.6)
    })
  }

  /** Whether a point of pleura is near, turned toward the lens and in its field. */
  private sees(o: Optics, s: Sample, edge: number) {
    const at = s.part === 'lung' ? this.anatomy.opened(s.p, this.open) : s.p
    const v = sub(at, o.p)
    const d = Math.hypot(...v)
    if (d > 115 || d < 3 || at[0] > this.level + 2) return false
    if (dot(v, o.forward) < d * edge || -dot(v, s.n) < d * 0.17) return false
    return this.anatomy.clear(o.p, add(at, s.n, 1.5), this.open)
  }

  /** What the lens can see now, and what lies in the middle of the picture. */
  survey() {
    const o = this.optics()
    const { field } = SCOPES[this.kind]
    const edge = Math.cos(((field / 2) * 0.92 * Math.PI) / 180)
    const under = o.p[0] > this.level
    const hit = this.anatomy.cast(o.p, o.forward, this.open)
    if (hit) {
      const met = castLesions(this.lesions, o.p, o.forward, hit.distance + 3)
      this.hit = {
        ...hit,
        distance: met ? met.distance : hit.distance,
        lesion: hit.part === 'lung' ? null : (met?.lesion ?? lesionAt(this.lesions, hit.p, 0)),
      }
    } else this.hit = null
    let light = 0
    let weight = 0
    const wide = Math.tan((field * 0.3 * Math.PI) / 180)
    for (const [x, y] of METER) {
      const d = unit(add(add(o.forward, o.right, x * wide), o.up, y * wide))
      const met = x || y ? this.anatomy.cast(o.p, d, this.open, 200) : hit
      const w = x || y ? 1 : 1.6
      const back = Math.max(0.35, met ? -dot(met.n, d) : 1) / ((met?.distance ?? 120) ** 2 + 90)
      light += w * back * back
      weight += w
    }
    // Squares, so the nearest and brightest part of the picture sets the exposure.
    this.brightness = Math.sqrt(light / weight)
    if (this.fog > 0.55) return
    if (under) return
    this.anatomy.samples.forEach((s, i) => {
      if (this.seen[i] < 2 && this.sees(o, s, edge)) this.seen[i] += 1
    })
  }

  seenShare(): Record<Zone, number> {
    const count: Record<string, number> = {}
    this.anatomy.samples.forEach((s, i) => {
      if (this.seen[i] > 1) count[s.zone] = (count[s.zone] ?? 0) + 1
    })
    return Object.fromEntries(
      Object.entries(this.totals).map(([zone, total]) => [zone, (count[zone] ?? 0) / total]),
    ) as Record<Zone, number>
  }

  talcSpread() {
    let dusted = 0
    let all = 0
    this.anatomy.samples.forEach((s, i) => {
      if (s.part === 'lung') return
      all += 1
      if (this.talc[i] > 0.3) dusted += 1
    })
    return dusted / all
  }

  /** The pose that puts a point of the surface in the middle of the picture. */
  poseFor(target: { p: Vec3; n: Vec3 }, want = 48): ScopePose | null {
    const pose = findView(this.anatomy, this.port, this.kind, target, this.open, want)
    if (!pose) return null
    const middle = centre(this.anatomy, this.port, this.kind, pose, target.p, this.open)
    const from = optics(this.port, this.kind, middle).p
    return this.anatomy.clear(from, add(target.p, target.n, 1.5), this.open) ? middle : pose
  }
  /** What the middle of the picture would show from there. */
  seenFrom(pose: ScopePose) {
    const o = optics(this.port, this.kind, pose)
    const hit = this.anatomy.cast(o.p, o.forward, this.open)
    return hit && { ...nameAt(this.anatomy, hit, this.open), p: hit.p, distance: hit.distance }
  }

  /** A part of a region not seen yet that this scope can reach, and the pose that shows it. */
  missed(zone: Zone): { sample: Sample; pose: ScopePose } | null {
    const left = this.anatomy.samples.filter(
      (s, i) => s.zone === zone && this.seen[i] < 2 && s.p[0] < this.level - 4,
    )
    if (!left.length) return null
    const inside = add(this.port.p, this.port.inward, 22)
    // The point with the most unseen pleura round it comes first.
    const crowd = left
      .map((sample) => ({
        sample,
        n:
          left.filter((o) => distance(o.p, sample.p) < 26).length +
          // Pleura in a straight line from the port is the most likely to be within reach.
          (this.anatomy.clear(inside, add(sample.p, sample.n, 1.5), this.open) ? 1000 : 0),
      }))
      .sort((a, b) => b.n - a.n)
    const { field } = SCOPES[this.kind]
    const edge = Math.cos(((field / 2) * 0.92 * Math.PI) / 180)
    const tried: Vec3[] = []
    for (const { sample } of crowd) {
      if (tried.some((p) => distance(p, sample.p) < 18)) continue
      tried.push(sample.p)
      if (tried.length > 24) break
      const pose = this.poseFor(sample)
      // Only a view that will count.
      if (pose && this.sees(optics(this.port, this.kind, pose), sample, edge))
        return { sample, pose }
    }
    return null
  }

  snapshot = (): Snapshot => {
    if (this.cached) return this.cached
    const looking = this.hit
      ? {
          ...nameAt(this.anatomy, this.hit, this.open),
          ...(this.hit.p[0] > this.level + 1 && { id: 'fluid' as const, name: 'Pleural fluid' }),
          distance: this.hit.distance,
          lesion: this.hit.lesion,
        }
      : null
    this.cached = {
      kind: this.kind,
      pose: this.pose,
      contact: this.contact,
      tool: this.tool,
      fluid: this.fluid,
      drained: this.drained,
      submerged: this.optics().p[0] > this.level,
      open: this.open,
      fog: this.fog,
      looking,
      seen: this.seenShare(),
      bites: this.bites,
      talcUsed: this.talcUsed,
      talcSpread: this.tool === 'talc' || this.talcUsed > 0 ? this.talcSpread() : 0,
      bleeding: this.bleeding,
      version: this.version,
    }
    return this.cached
  }
}
