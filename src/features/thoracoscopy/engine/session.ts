import type { Anatomy, Hit, Part, Port, Sample, Zone } from './anatomy'
import {
  HEALTHY,
  castLesions,
  lesionAt,
  onPlaque,
  seedLesions,
  seedAdhesions,
  type Lesion,
  type LesionSpec,
  type Look,
  type Adhesion,
  type AdhesionSpec,
  castAdhesions,
} from './disease'
import { BARE, bundleGap, nameAt, type Named, nearLine } from './naming'
import { OPENED, Pockets, type SeptumSpec, TEAR } from './pockets'
import {
  centre,
  type Contact,
  findView,
  FORCEPS,
  moveScope,
  optics,
  type Optics,
  SCOPES,
  type ScopeKind,
  type ScopePose,
  type ScopeSpec,
  START_POSE,
  swing,
  inTrocar,
  TROCAR,
  clearance,
} from './scope'
import { add, clamp, distance, dot, DOWN, sub, unit, type Vec3 } from './vec'

export type Tool = 'none' | 'suction' | 'forceps' | 'talc'

export interface ChestState {
  look?: Partial<Look>
  lesions?: LesionSpec[]
  adhesions?: AdhesionSpec[]
  fluid?: { ml: number; colour: string; clear: number }
  /** Septa that hold the fluid in pockets, from the head down, with the mL in each pocket. */
  pockets?: { septa: SeptumSpec[]; ml: number[] }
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
  forceps: ScopeSpec['forceps']
  /** Longest side of the sample, mm; 0 when the jaws came away empty. */
  mm: number
  /** Fat from beneath the pleura came with it. */
  fat: boolean
}

/** Pleura this thick and firm turns the small forceps away. */
const FIRM = 0.5
/** Samples are never all the same size. */
const SIZES = [1, 0.8, 1.2, 0.95, 1.1, 0.75]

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

/** Regions talc has to reach: the parietal ones, and the lung itself. */
export type TalcZone = (typeof SURVEY)[number] | 'lung'
export const TALC_ZONES: TalcZone[] = [...SURVEY, 'lung']
const talcZone = (s: Sample): TalcZone => (s.part === 'lung' ? 'lung' : s.zone)

/** Share of each region that counts as dusted, given what lies against the fallen lung. */
export const TALC_GOALS: Record<TalcZone, number> = {
  apex: 0.5,
  posterior: 0.65,
  lateral: 0.5,
  anterior: 0.6,
  mediastinum: 0.22,
  diaphragm: 0.38,
  recess: 0.4,
  'lung-upper': 1,
  'lung-middle': 1,
  'lung-lower': 1,
  lung: 0.3,
}
export const coated = (dust: Record<TalcZone, number>, zone: TalcZone) =>
  Math.min(1, dust[zone] / TALC_GOALS[zone])

export const TALC = {
  grams: 4,
  /** Grams a second. */
  rate: 0.22,
  /** Share that hangs in the air instead of striking the pleura in front of it. */
  airborne: 0.5,
  /** Seconds for the cloud to thin by two thirds. */
  settle: 2.6,
  /** A coat this thick counts as dusted; one this thick has caked. */
  coat: 0.3,
  heap: 2.4,
}

export type TalcNote = 'fluid' | 'lung' | 'pain' | 'cloud' | 'empty' | null

export interface Snapshot {
  kind: ScopeKind
  pose: ScopePose
  contact: Contact
  tool: Tool
  /** mL left in the chest. */
  fluid: number
  drained: number
  submerged: boolean
  /** A catheter is in the trocar and the scope is out. */
  catheter: boolean
  /** The inside of the trocar takes up much of the picture. */
  capped: boolean
  open: number
  fog: number
  looking: (Named & { distance: number; lesion: Lesion | null }) | null
  /** Share of each region seen, 0 to 1. */
  seen: Record<Zone, number>
  bites: Bite[]
  talcUsed: number
  talcSpread: number
  /** Share of each region with a coat of talc, 0 to 1. */
  dust: Record<TalcZone, number>
  /** Share of the dusted pleura where talc has caked. */
  heaped: number
  /** What stands in the way of good poudrage now. */
  talcNote: TalcNote
  analgesia: boolean
  /** Talc went in before analgesia. */
  hurt: boolean
  bleeding: number
  /** From the head down. `open` means the way to it from the port is wide. */
  pockets: { ml: number; open: boolean; here: boolean }[]
  /** How much of the work on the septum in view is done, 0 to 1. */
  opening: number | null
  version: number
}

export type PaintListener = (
  part: Exclude<Part, 'lung'>,
  uv: [number, number],
  channel: 0 | 1 | 2,
  radius: number,
  amount: number,
) => void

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
/** Air let in when the trocar opens the chest, and for each mL drained after that, mL. */
const AIR = { entry: 120, per: 1.6 }
/** How far suction draws the lung up, and the least a lung must be able to open to follow it. */
const LIFT = 0.16
const TRAPPED = 0.4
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
  /**
   * `sealed`: no trocar yet, and fluid fills the space to the wall. `fresh`: air comes in as fluid
   * goes out. `settled`: the lung has already fallen.
   */
  chest: 'sealed' | 'fresh' | 'settled' = 'settled'
  /** A suction catheter lies in the trocar in place of the scope. */
  catheter: Vec3[] | null = null
  fog = 0
  time = 0
  breath = 0
  beat = 0
  stir = 0
  jaws = 1
  reach = 0
  bleeding = 0
  talcUsed = 0
  /** Grams still in the air, and where they hang. */
  cloud = 0
  private cloudAt: Vec3 = [0, 0, 0]
  private sprayed = 0
  private settled = 0
  private sprayTick = 0
  /** Goes up each time talc lands. */
  talcVersion = 0
  analgesia = false
  /** Talc went in before analgesia. */
  hurt = false
  lesions: Lesion[] = []
  adhesions: Adhesion[] = []
  /** How far off the adhesion in the middle of the picture is, if there is one. */
  private strung: number | null = null
  pockets: Pockets | null = null
  /** The septum in the middle of the picture. */
  private sheet: ReturnType<Pockets['between']> = null
  look: Look = HEALTHY
  fluidLook = { colour: '#b98a35', clear: 0.03 }
  bites: Bite[] = []
  readonly seen: Uint8Array
  readonly talc: Float32Array
  hit: (Hit & { lesion: Lesion | null }) | null = null
  still = false
  /** How fast each control is being driven: degrees or mm a second. */
  readonly drive = { right: 0, up: 0, push: 0, turn: 0, bend: 0, sleeve: 0 }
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
  private readonly empty = Object.fromEntries(TALC_ZONES.map((z) => [z, 0])) as Record<
    TalcZone,
    number
  >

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
    this.adhesions = seedAdhesions(this.anatomy, chest.adhesions ?? [], this.port.p)
    this.fluid = chest.fluid?.ml ?? 0
    this.fluidLook = chest.fluid ?? this.fluidLook
    this.chest = 'settled'
    this.catheter = null
    this.pockets = chest.pockets
      ? new Pockets(this.anatomy, chest.pockets.septa, [...chest.pockets.ml])
      : null
    this.sheet = null
    this.drained = 0
    this.opensTo = chest.opensTo ?? 1
    this.open = 0
    this.openGoal = 0
    this.find()
    if (this.pockets) this.fluid = this.pockets.total
    this.pour()
    this.changed()
  }

  /** Which pocket the port opens into. */
  private find() {
    if (this.pockets) this.pockets.home = this.pockets.at(add(this.port.p, this.port.inward, 8))
  }
  /** Settles the fluid round the lung as it lies now. */
  private pour() {
    const sealed = this.chest === 'sealed'
    this.level = sealed
      ? this.anatomy.info.origin[0]
      : this.anatomy.space.level(this.fluid, this.open)
    this.pockets?.settle(this.open, sealed)
  }

  /** The chest before the trocar: no air, and fluid to the wall round a lung of this size. */
  seal(open: number) {
    this.chest = 'sealed'
    this.open = open
    this.openGoal = 0
    this.drained = 0
    this.pockets?.fill(open)
    this.fluid = this.pockets ? this.pockets.total : this.anatomy.space.capacity(open)
    this.pour()
    this.changed()
  }
  /** The trocar is in: air follows it, and the lung starts to fall. */
  enter() {
    if (this.chest === 'sealed') this.chest = 'fresh'
    this.changed()
  }

  /** Swaps the scope for a suction catheter that runs down the wall to the gutter, or back. */
  setCatheter(on: boolean) {
    this.route = []
    this.active = false
    this.catheter = on ? this.lay() : null
    if (on) this.tool = 'suction'
    this.survey()
    this.changed()
  }
  private lay(): Vec3[] {
    const { p, inward } = this.port
    const low = this.anatomy.samples
      .filter(
        (s) =>
          s.part !== 'lung' &&
          s.part !== 'diaphragm' &&
          s.p[2] < -30 &&
          Math.abs(s.p[1] - p[1]) < 40 &&
          (!this.pockets || this.pockets.at(s.p) === this.pockets.home),
      )
      .reduce((a, b) => (b.p[0] > a.p[0] ? b : a))
    const line: Vec3[] = [add(p, inward, -94), add(p, inward, 10)]
    // It lies against the chest wall, behind the lung.
    for (let i = 1; i <= 10; i += 1) {
      const on = this.anatomy.onWall(add(p, sub(low.p, p), i / 10))
      line.push(add(on, this.anatomy.inward(on), 5))
    }
    return line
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
    if (this.catheter) return
    this.route = []
    const { pose, contact } = moveScope(
      this.anatomy,
      this.port,
      this.kind,
      this.pose,
      next,
      this.open,
    )
    if (this.stopped(pose) && !this.stopped(this.pose)) {
      this.held = 'septum'
      this.heldFor = 0.5
      this.contact = this.held
      if (this.pockets) this.pockets.met = true
      return
    }
    this.pose = pose
    if (contact !== 'none') {
      this.held = contact
      this.heldFor = 0.5
      if (contact === 'lung' || contact === 'wall') this.fog = Math.min(0.75, this.fog + 0.02)
    }
    this.contact = this.held
  }

  /** Would this pose put the scope through a septum that has not been opened? */
  private stopped(pose: ScopePose) {
    if (!this.pockets) return false
    const { shaft, p } = optics(this.port, this.kind, pose)
    const line = [add(this.port.p, this.port.inward, 2), ...shaft.slice(1, -1), p]
    return line.some((q, i) => i > 0 && this.pockets!.between(line[i - 1], q, 3) !== null)
  }
  /** Height of the fluid in the pocket that holds this point. */
  levelAt(p: Vec3) {
    return this.pockets ? this.pockets.levelAt(p) : this.level
  }
  /** Is there a clear line between two points? */
  private clear(from: Vec3, to: Vec3) {
    return this.anatomy.clear(from, to, this.open) && !this.pockets?.between(from, to)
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
  /** Moves the trocar along the scope: positive goes in. */
  slide(mm: number) {
    const { shaftDirection } = this.optics()
    const end = add(this.port.p, shaftDirection, this.pose.sleeve + mm)
    if (mm > 0 && this.anatomy.lung(end, this.open) < 7) {
      this.held = 'lung'
      this.heldFor = 0.5
      this.contact = this.held
      return
    }
    this.go({ ...this.pose, sleeve: this.pose.sleeve + mm })
  }
  /** Draws back into the port, swings, and goes in again along the new line. */
  fly(pose: ScopePose) {
    if (this.still) {
      this.place(pose)
      return
    }
    const out = Math.min(this.pose.depth, 24)
    this.route = [
      { ...this.pose, depth: out, flex: 0, sleeve: pose.sleeve },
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
      sleeve: goal.sleeve,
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
    this.catheter = null
    this.kind = kind
    // The trocar stays where it is while the scope is changed.
    this.pose = { ...START_POSE, sleeve: this.pose.sleeve }
    this.changed()
  }
  setPort(port: Port) {
    this.route = []
    this.port = port
    this.catheter = null
    this.find()
    this.pose = { ...START_POSE }
    this.changed()
  }
  /** Presses or lets go of the trigger. */
  trigger(on: boolean) {
    this.active = on
  }
  setTool(tool: Tool) {
    if (tool !== 'suction') this.catheter = null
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
      !this.sheet &&
      this.strung === null &&
      this.levelAt(this.hit.p) > this.hit.p[0]
    )
  }
  /** An adhesion lies between the forceps and the pleura. */
  get barred() {
    return this.tool === 'forceps' && this.strung !== null && this.strung < 46
  }
  get canTear() {
    return (
      this.tool === 'forceps' &&
      this.sheet !== null &&
      this.sheet.distance < 46 &&
      this.sheet.p[0] < this.levelAt(this.optics().p)
    )
  }
  /** Opens the septum in front of the closed forceps. */
  tear() {
    if (!this.canTear || !this.sheet || !this.pockets) return
    this.pockets.tear(this.sheet.septum, this.sheet.p, TEAR[SCOPES[this.kind].forceps])
    this.jaws = 0
    this.survey()
    this.changed()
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
      ...this.sample(part, lesion),
    }
    this.bites = [...this.bites, bite]
    this.jaws = 0
    if (part !== 'lung' && bite.mm > 0) {
      const wide = bite.forceps === 'rigid' ? 1 : 0.55
      this.paint(part, this.anatomy.uv(part, at), 2, 3.6 * wide, 1.4)
      this.paint(part, this.anatomy.uv(part, at), 1, 3 * wide, 0.5)
      this.trickle(at, part, 10 * wide)
    }
    this.changed()
    return bite
  }

  /** What the jaws bring out. */
  private sample(part: Part, lesion: Lesion | null): Pick<Bite, 'forceps' | 'mm' | 'fat'> {
    const { forceps } = SCOPES[this.kind]
    if (forceps === 'flexible' && part === 'wall' && !lesion && this.look.rind >= FIRM)
      return { forceps, mm: 0, fat: false }
    const before = this.bites.filter((b) => b.forceps === forceps && b.mm > 0).length
    const { mm, fat } = FORCEPS[forceps]
    return {
      forceps,
      mm: mm * SIZES[before % SIZES.length],
      fat: part === 'wall' && fat[before % fat.length] === 1,
    }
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

  /** The pose that shows the most disease in a region, clear of any adhesion across the lens. */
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
      const cords = this.adhesions.flatMap((adhesion) => adhesion.cords)
      if (cords.every(({ a, b }) => nearLine([a, b], p) > 32)) return pose
    }
    return null
  }

  /** Is there still a pocket walled off from the port? */
  get walled() {
    return this.snapshot().pockets.some(({ open }) => !open)
  }
  /** Fluid, and not the lung itself, is what keeps it from coming up. */
  get flooded() {
    return this.fluid > 0 && this.anatomy.space.fit(this.fluid) < this.opensTo - 0.05
  }
  /** How far the lung can come up as things stand. */
  get rises() {
    return Math.min(this.walled ? 0.3 : 1, this.opensTo, this.anatomy.space.fit(this.fluid))
  }
  setOpen(goal: number) {
    this.openGoal = goal
  }

  /** Air lets the lung fall, suction draws it up a little, and a cough brings it up. */
  private inflate(step: number) {
    if (this.chest === 'sealed') return
    const air = this.chest === 'fresh' ? AIR.entry + AIR.per * this.drained : Infinity
    const rest = Math.min(this.opensTo, this.anatomy.space.fit(this.fluid + air))
    const drawn = this.active && this.tool === 'suction' && this.opensTo > TRAPPED
    const cough = Math.min(this.openGoal, this.rises)
    let goal = Math.max(rest, cough)
    if (drawn && goal < rest + LIFT) {
      goal = Math.min(rest + LIFT, this.rises)
      // It stops against the scope.
      if (
        goal > this.open &&
        !this.catheter &&
        clearance(this.anatomy, this.port, this.kind, this.pose, this.open).lung < 4
      )
        goal = this.open
    }
    this.open += clamp(goal - this.open, -step * 0.22, step * 0.16)
    this.pour()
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
    const { right, up, push, turn, bend, sleeve } = this.drive
    if (right || up) this.aim(right * step, up * step)
    if (push) this.push(push * step)
    if (turn) this.turn(turn * step)
    if (bend) this.bend(bend * step)
    if (sleeve) this.slide(sleeve * step)
    this.followRoute(step)
    this.heldFor -= step
    if (this.heldFor <= 0) this.held = 'none'
    this.contact = this.held
    const before = this.open
    this.inflate(step)
    // A lung on its way up pushes the scope back into the port.
    if (this.open > before) {
      let { depth } = this.pose
      const limit = depth - step * 160
      while (depth > Math.max(4, limit) && this.anatomy.lung(this.optics().p, this.open) < 7) {
        depth -= 1
        depth = Math.max(4, depth)
        // The trocar comes back with it, or it would stand in the lung.
        this.pose = { ...this.pose, depth, sleeve: clamp(depth, TROCAR.min, this.pose.sleeve) }
      }
    }
    this.jaws = Math.min(1, this.jaws + step * 0.9)
    this.reach += clamp((this.tool === 'none' ? 0 : 1) - this.reach, -step * 3, step * 2)
    this.stir = Math.max(0, this.stir - step * 0.8)
    if (this.active) {
      if (this.tool === 'suction') this.suck(step)
      if (this.tool === 'talc') this.spray(step)
    }
    if (this.pockets) {
      this.pockets.flow(step)
      this.fluid = this.pockets.total
    }
    this.settle(step)
    // Talc on bare pleura hurts: the patient moves until something is given for it.
    if (this.pain) this.breath += 5 * Math.sin(this.time * 9) * Math.max(0, Math.sin(this.time * 2))
    if (this.bleeding > 0) {
      this.fluid += this.bleeding * step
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
    const { p, forward } = this.optics()
    const ahead = add(p, forward, 12)
    const tip = this.catheter?.at(-1) ?? (this.pockets?.between(p, ahead) ? p : ahead)
    if (tip[0] < this.levelAt(tip) - 3 || this.fluid <= 0) return
    if (this.pockets) {
      const taken = this.pockets.drain(this.pockets.at(tip), 170 * step)
      this.drained += taken
      this.fluid = this.pockets.total
      if (taken > 0) this.stir = 1
      return
    }
    const taken = Math.min(this.fluid, 170 * step)
    this.fluid = this.fluid - taken < 6 ? 0 : this.fluid - taken
    this.drained += taken
    this.stir = 1
  }

  get pain() {
    return this.hurt && !this.analgesia
  }
  giveAnalgesia() {
    this.analgesia = true
    this.changed()
  }
  /** How much the powder in the air hides, 0 to 1. */
  get haze() {
    return 1 - Math.exp(-this.cloud * 4.6)
  }

  private spray(step: number) {
    const grams = Math.min(TALC.grams - this.talcUsed, step * TALC.rate)
    if (grams <= 0) {
      this.active = false
      return
    }
    this.talcUsed += grams
    if (TALC.grams - this.talcUsed < 1e-4) this.talcUsed = TALC.grams
    if (!this.analgesia && !this.hurt && this.talcUsed > 0.25) {
      this.hurt = true
      this.active = false
    }
    this.sprayed += grams
    this.sprayTick += step
    if (this.sprayTick < 0.1) return
    this.strike(this.sprayed)
    this.sprayed = 0
    this.sprayTick = 0
  }

  /** The jet: a wide cone that thins with distance and stops at the first surface it meets. */
  private strike(grams: number) {
    const { p, forward } = this.optics()
    const from = add(p, forward, 8)
    if (from[0] > this.levelAt(from)) {
      this.stir = 1
      return
    }
    const whole = this.cloud + grams * TALC.airborne
    const middle = add(from, forward, 26)
    const share = this.cloud > 0 ? (grams * TALC.airborne) / whole : 1
    this.cloudAt = add(this.cloudAt, sub(middle, this.cloudAt), share)
    this.cloud = whole
    this.dust(from, (v, d, n) => {
      const c = dot(v, forward) / d
      if (d > 135 || c < 0.5) return 0
      const facing = Math.max(0.2, -dot(v, n) / d)
      return (grams * (1 - TALC.airborne) * 13000 * ((c - 0.5) / 0.5) * facing) / (d * d + 500)
    })
  }

  /** The rest hangs in the air, drifts, and comes down on whatever faces up. */
  private settle(step: number) {
    if (this.cloud <= 0) return
    const falling = this.cloud * (1 - Math.exp(-step / TALC.settle))
    this.cloud = this.cloud - falling < 0.004 ? 0 : this.cloud - falling
    this.settled += falling
    if (this.settled < 0.03 && this.cloud > 0) return
    const grams = this.settled
    this.settled = 0
    this.dust(this.cloudAt, (_, d, n) =>
      d > 110 ? 0 : grams * (0.35 - 0.65 * Math.min(0, dot(n, DOWN))) * 2.9 * Math.exp(-d / 60),
    )
  }

  private dust(from: Vec3, amount: (v: Vec3, d: number, n: Vec3) => number) {
    this.anatomy.samples.forEach((s, i) => {
      const at = s.part === 'lung' ? this.anatomy.opened(s.p, this.open) : s.p
      if (at[0] > this.levelAt(at)) return
      const v = sub(at, from)
      const d = Math.hypot(...v)
      if (d < 2) return
      const dose = amount(v, d, s.n)
      if (dose < 0.002 || !this.clear(from, add(at, s.n, 1.5))) return
      this.talc[i] = Math.min(6, this.talc[i] + dose)
      if (s.part !== 'lung') this.paint(s.part, s.uv, 0, 11, dose * 0.3)
    })
    this.talcVersion += 1
  }

  /** Whether a point of pleura is near, turned toward the lens and in its field. */
  private sees(o: Optics, s: Sample, edge: number) {
    const at = s.part === 'lung' ? this.anatomy.opened(s.p, this.open) : s.p
    const v = sub(at, o.p)
    const d = Math.hypot(...v)
    if (d > 115 || d < 3 || at[0] > this.levelAt(at) + 2) return false
    if (inTrocar(o, this.pose, unit(v))) return false
    if (dot(v, o.forward) < d * edge || -dot(v, s.n) < d * 0.17) return false
    return this.clear(o.p, add(at, s.n, 1.5))
  }

  private get capped() {
    const { angle, field } = SCOPES[this.kind]
    const widest = Math.min(angle + field / 2, 80) * (Math.PI / 180)
    return Math.tan(widest) * (this.pose.sleeve - this.pose.depth) > TROCAR.bore * 1.6
  }

  /** What the lens can see now, and what lies in the middle of the picture. */
  survey() {
    const o = this.optics()
    const { field } = SCOPES[this.kind]
    const edge = Math.cos(((field / 2) * 0.92 * Math.PI) / 180)
    const under = o.p[0] > this.levelAt(o.p)
    const hit =
      this.catheter || inTrocar(o, this.pose, o.forward)
        ? null
        : this.anatomy.cast(o.p, o.forward, this.open)
    if (hit) {
      const met = castLesions(this.lesions, o.p, o.forward, hit.distance + 3)
      this.hit = {
        ...hit,
        distance: met ? met.distance : hit.distance,
        lesion: hit.part === 'lung' ? null : (met?.lesion ?? lesionAt(this.lesions, hit.p, 0)),
      }
    } else this.hit = null
    this.strung = this.adhesions.length
      ? castAdhesions(
          this.anatomy,
          this.adhesions,
          this.open,
          o.p,
          o.forward,
          this.hit?.distance ?? 120,
        )
      : null
    this.sheet = this.pockets?.between(o.p, add(o.p, o.forward, this.hit?.distance ?? 120)) ?? null
    let light = 0

    let weight = 0
    const wide = Math.tan((field * 0.3 * Math.PI) / 180)
    for (const [x, y] of METER) {
      const d = unit(add(add(o.forward, o.right, x * wide), o.up, y * wide))
      if (inTrocar(o, this.pose, d)) continue
      const met = x || y ? this.anatomy.cast(o.p, d, this.open, 200) : hit
      const w = x || y ? 1 : 1.6
      const far = met?.distance ?? 120
      const sheet = this.pockets?.between(o.p, add(o.p, d, far))
      // It counts as met once it is anywhere in good view.
      if (sheet && sheet.distance < 70) this.pockets!.met = true
      const back = sheet
        ? 0.8 / (sheet.distance ** 2 + 90)
        : Math.max(0.35, met ? -dot(met.n, d) : 1) / (far ** 2 + 90)
      light += w * back * back
      weight += w
    }
    // Squares, so the nearest and brightest part of the picture sets the exposure.
    this.brightness = weight ? Math.sqrt(light / weight) : 1 / 500
    if (this.fog > 0.55 || under || this.catheter) return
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

  talcShare() {
    const count = { ...this.empty }
    const all = { ...this.empty }
    let wall = 0
    let walls = 0
    let heaped = 0
    let any = 0
    this.anatomy.samples.forEach((s, i) => {
      const zone = talcZone(s)
      const dusted = this.talc[i] > TALC.coat ? 1 : 0
      all[zone] += 1
      count[zone] += dusted
      any += dusted
      if (this.talc[i] > TALC.heap) heaped += 1
      if (s.part === 'lung') return
      walls += 1
      wall += dusted
    })
    const dust = { ...this.empty }
    for (const zone of TALC_ZONES) dust[zone] = count[zone] / all[zone]
    return { dust, talcSpread: wall / walls, heaped: any ? heaped / any : 0 }
  }

  private get talcNote(): TalcNote {
    if (this.tool !== 'talc') return null
    if (this.pain) return 'pain'
    if (this.talcUsed >= TALC.grams) return 'empty'
    if (this.fluid > 0) return 'fluid'
    if (this.open > 0.2) return 'lung'
    return this.haze > 0.62 ? 'cloud' : null
  }

  /** The pose that puts a point of the surface in the middle of the picture. */
  poseFor(target: { p: Vec3; n: Vec3 }, want = 48): ScopePose | null {
    // A tip that bends needs the trocar drawn back first.
    const sleeve = SCOPES[this.kind].bends ? TROCAR.min : this.pose.sleeve
    const pose = findView(this.anatomy, this.port, this.kind, target, this.open, want, sleeve)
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
  missed(zone: Zone) {
    return this.reachable((s, i) => s.zone === zone && this.seen[i] < 2)
  }
  /** A bare part of a region that talc sprayed from this scope can reach. */
  bare(zone: TalcZone) {
    return this.reachable((s, i) => talcZone(s) === zone && this.talc[i] <= TALC.coat, 62)
  }

  private reachable(
    wanted: (s: Sample, i: number) => boolean,
    want?: number,
  ): { sample: Sample; pose: ScopePose } | null {
    const left = this.anatomy.samples.filter(
      (s, i) => s.p[0] < this.levelAt(s.p) - 4 && wanted(s, i),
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
          (this.clear(inside, add(sample.p, sample.n, 1.5)) ? 1000 : 0),
      }))
      .sort((a, b) => b.n - a.n)
    const { field } = SCOPES[this.kind]
    const edge = Math.cos(((field / 2) * 0.92 * Math.PI) / 180)
    const tried: Vec3[] = []
    for (const { sample } of crowd) {
      if (tried.some((p) => distance(p, sample.p) < 18)) continue
      tried.push(sample.p)
      if (tried.length > 24) break
      const pose = this.poseFor(sample, want)
      // Only a view that will count.
      if (
        pose &&
        !this.stopped(pose) &&
        this.sees(optics(this.port, this.kind, pose), sample, edge)
      )
        return { sample, pose }
    }
    return null
  }

  snapshot = (): Snapshot => {
    if (this.cached) return this.cached
    const o = this.optics()
    const level = this.levelAt(o.p)
    const dry = this.sheet !== null && this.sheet.p[0] < level
    const looking = this.hit
      ? {
          ...nameAt(this.anatomy, this.hit, this.open),
          ...(this.hit.p[0] > this.levelAt(this.hit.p) + 1 && {
            id: 'fluid' as const,
            name: 'Pleural fluid',
          }),
          distance: this.hit.distance,
          lesion: this.hit.lesion,
          ...(this.strung !== null && {
            id: 'adhesion' as const,
            name: 'Adhesion',
            distance: this.strung,
            lesion: null,
          }),
          ...(this.sheet && {
            ...(dry || o.p[0] > level
              ? { id: 'septum' as const, name: 'Septum' }
              : { id: 'fluid' as const, name: 'Pleural fluid' }),
            distance: this.sheet.distance,
            lesion: null,
          }),
        }
      : null
    const { pockets } = this
    const home = pockets?.at(add(this.port.p, this.port.inward, 8)) ?? 0
    this.cached = {
      kind: this.kind,
      pose: this.pose,
      contact: this.contact,
      tool: this.tool,
      fluid: this.fluid,
      drained: this.drained,
      submerged: o.p[0] > level,
      capped: this.capped,
      catheter: this.catheter !== null,
      open: this.open,
      fog: this.fog,
      looking,
      seen: this.seenShare(),
      bites: this.bites,
      talcUsed: this.talcUsed,
      ...(this.talcUsed > 0 ? this.talcShare() : { dust: this.empty, talcSpread: 0, heaped: 0 }),
      talcNote: this.talcNote,
      analgesia: this.analgesia,
      hurt: this.hurt,
      bleeding: this.bleeding,
      opening:
        dry && pockets && this.sheet ? clamp(pockets.torn[this.sheet.septum] / OPENED) : null,
      pockets:
        pockets?.ml.map((ml, k) => ({
          ml,
          open: pockets.joined(home, k),
          here: pockets.at(o.p) === k,
        })) ?? [],
      version: this.version,
    }
    return this.cached
  }
}
