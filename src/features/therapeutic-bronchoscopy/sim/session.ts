import { crossSection } from '../airway/openLumen'
import { HIDDEN, type Pose, restPose } from '../airway/pose'
import { barrelRoute } from '../airway/route'
import { type Narrowing, narrow, narrowingAt, sideOf, type Site } from '../airway/site'
import { BARREL_BORE } from '../airway/sizes'
import { add, clamp, dot, lumenAround, mix, pathTo, smoothstep, type Vec3 } from '../airway/space'
import { type AirwayOxygen, breathe, burns } from '../content/fire'
import { type Ball, Tumor, type TumorMesh } from '../tissue/tumor'
import { Carved } from './carved'
import type { SimPatient, SimTool } from './patients'

/** What the learner points at. */
export interface Hit {
  kind: 'tumor' | 'wall'
  /** Where it is seen, after the wall has moved. */
  seen: Vec3
  /** The same place in the resting airway, where the tumor is kept. */
  rest: Vec3
}

export interface SimInput {
  tool: SimTool
  hit: Hit | null
  down: boolean
  dial: number
}

export type Ending = 'fire' | 'hole' | 'hypoxia' | 'done'
export type Note = 'wall' | 'blind' | 'slipped' | 'sealed' | 'heat' | 'cored' | 'saline'

interface Source {
  at: Vec3
  rate: number
}
interface Act {
  kind: 'bite' | 'freeze' | 'pull'
  t: number
  hit: Hit
  /** Forceps: the cups have closed. */
  taken: boolean
}
export interface Piece {
  inside: TumorMesh
  cut: TumorMesh
  /** Where the instrument held it when it came free. */
  from: Vec3
}

/** Seconds on the clock for each second of work. */
export const CLOCK = 8
/** Depth of blood at which the tip is out of sight. */
export const BLIND = 0.3
/** Share of the healthy lumen to aim for. */
export const GOAL = 0.5
/** Farthest the instruments work from the lens, mm. */
const REACH = 28
/** Shortest freeze that holds tissue, and how long the bronchoscope is away with a piece, s. */
const GRIP = 1.4
const AWAY = 2.2
const BITE = 3.1
const iceRadius = (seconds: number) => Math.min(6, 2.75 * Math.sqrt(Math.max(0, seconds)))

/** One patient: tissue, blood, oxygen and saturation. Nothing here draws. */
export class Session {
  readonly site: Site
  readonly carved: Carved
  readonly openAtStart: number
  pose: Pose
  t = 0
  oxygen: AirwayOxygen
  spo2: number
  lowest = 100
  /** Blood lying in the airway, 0 to 1. */
  pool = 0
  open = 0
  /** Share of the tumor in the lumen that has been taken out. */
  cleared = 0
  lost = 0
  sources: Source[] = []
  wallHits = 0
  salines = 0
  notes = new Set<Note>()
  ending: Ending | null = null
  stented = false
  /** The last thing that happened, for the learner. */
  message = ''
  piece: Piece | null = null
  frozen: Ball | null = null
  act: Act | null = null
  private cam: number
  private depth: number
  private burnTime = 0
  private dark = 0
  private near: (p: Vec3) => number
  private narrowing: Narrowing

  constructor(
    readonly patient: SimPatient,
    tumor = new Tumor(patient.tumor),
  ) {
    const { half, squeeze, dial, tools } = patient
    this.site = patient.tumor.site
    this.oxygen = { inspired: dial, expired: dial }
    this.near = lumenAround(tumor.center, half + 60, this.site.near)
    this.carved = new Carved(tumor, this.near)
    this.narrowing = narrowingAt(this.site, half, squeeze)
    this.cam = -half - 12
    this.depth = -half - 14
    this.pose = {
      ...restPose,
      cam: this.cam,
      squeeze,
      barrel: tools.includes('barrel') ? this.depth : HIDDEN,
    }
    this.measure()
    this.openAtStart = this.open
    this.spo2 = this.saturation()
  }

  get bleeding() {
    return this.sources.reduce((sum, { rate }) => sum + rate, 0)
  }
  get blind() {
    return this.pool > BLIND
  }

  private share(squeeze: number) {
    const { half } = this.patient
    let least = 1
    for (let s = -half; s <= half; s += 2)
      least = Math.min(
        least,
        crossSection({ site: this.site, half, squeeze, tumor: this.carved }, s).share,
      )
    return least
  }
  private measure() {
    this.open = this.share(this.pose.squeeze)
    this.cleared = this.carved.cleared()
  }

  /** The resting place of a point that is seen where the narrowed wall has moved it. */
  private unmoved(p: Vec3): Vec3 {
    if (this.pose.squeeze < 0.1) return p
    let q = p
    for (let i = 0; i < 4; i += 1) q = add(p, add(q, narrow(q, this.narrowing), -1))
    return q
  }

  /** What lies in a line of sight. */
  look(from: Vec3, along: Vec3, reach = 60): Hit | null {
    for (let t = 1.5; t < reach; t += 0.35) {
      const seen = add(from, along, t)
      const rest = this.unmoved(seen)
      if (this.carved.natural(rest) < 0) return { kind: 'tumor', seen, rest }
      if (this.near(rest) > -0.05) return { kind: 'wall', seen, rest }
    }
    return null
  }

  /** Room in front of the lens, mm. */
  ahead(from: Vec3, along: Vec3) {
    const hit = this.look(from, along, 30)
    return hit ? Math.hypot(...add(hit.seen, from, -1)) : 30
  }

  /** Moves the bronchoscope, as far as there is room. */
  drive(mm: number) {
    if (this.ending || this.act) return
    const path = pathTo(this.site.path)
    const step = Math.sign(mm)
    for (let i = 0; i < Math.abs(mm); i += 1) {
      const cam = this.cam + step
      if (cam < -this.patient.half - 34 || cam > this.patient.half + 12) return
      const f = path.at(this.site.at + cam)
      if (step > 0 && this.ahead(f.at, f.along) < 4) return
      this.cam = cam
    }
  }

  /** Where the saturation is heading. */
  private saturation() {
    const { patient, oxygen, open, pool } = this
    const passes = smoothstep(0, GOAL, open)
    // A tracheal tumor holds back both lungs; one in a bronchus only its own.
    const air = this.site.id === 'trachea' ? 0.15 + 0.85 * passes : 0.7 + 0.3 * passes
    const rich = clamp(oxygen.inspired / 100, 0.21, 1)
    return clamp(
      99.2 -
        17 * (1 - air) ** 1.3 * (1.25 - rich) -
        patient.lung * (1 - rich) ** 1.5 -
        27 * Math.max(0, pool - 0.12),
      40,
      100,
    )
  }

  private bleed(at: Vec3, rate: number) {
    const sealed = this.carved.burntAt(at)
    if (sealed > 0.5) this.notes.add('sealed')
    this.sources.push({ at, rate: rate * this.patient.vascular * (1 - 0.88 * sealed) })
  }

  private hurt(times: number, text: string) {
    this.wallHits += times
    this.notes.add('wall')
    this.message = text
    if (this.wallHits >= 4) this.ending = 'hole'
  }

  coldSaline() {
    if (this.salines >= 3 || this.ending) return
    this.salines += 1
    this.notes.add('saline')
    this.sources = this.sources.map(({ at, rate }) => ({ at, rate: rate * 0.45 }))
    this.pool = clamp(this.pool + 0.03)
    this.message = 'Cold saline slows the oozing. Suction it away.'
  }

  finish(stent: boolean) {
    if (this.ending) return
    this.stented = stent
    if (stent) {
      const squeeze = 0.15 * this.pose.squeeze
      // It opens fully only where the lumen has been cleared first.
      const cleared = smoothstep(0.1, 0.5, this.share(0))
      this.carved.press(this.near, mix(5, 0.9, cleared))
      this.pose = {
        ...this.pose,
        stent: 1,
        squeeze: mix(this.pose.squeeze, squeeze, cleared),
        tool: HIDDEN,
      }
      this.narrowing = narrowingAt(this.site, this.patient.half, this.pose.squeeze)
      this.measure()
    }
    this.ending = 'done'
  }

  private grab(ball: Ball) {
    this.piece = {
      inside: this.carved.piece(ball, false),
      cut: this.carved.piece(ball, true),
      from: narrow(ball.at, this.narrowing),
    }
    this.carved.bite(ball)
    this.measure()
  }

  private close({ kind, rest }: Hit) {
    if (kind === 'wall') {
      this.bleed(rest, 0.03)
      this.hurt(1, 'That is airway wall, not tumor. Leave the last thin layer and seal it.')
      return
    }
    this.bleed(rest, 0.025)
    this.grab({ at: rest, radius: BITE })
    if (this.near(rest) > 0.7)
      this.hurt(1, 'You are at the wall. Stop biting here and seal the surface.')
  }

  private tear({ kind, rest }: Hit, radius: number) {
    this.frozen = null
    if (kind === 'wall') {
      this.bleed(rest, 0.06)
      this.hurt(2, 'The probe froze to the wall and tore it. Freeze tumor only.')
      return
    }
    this.message = 'A large piece comes out on the probe.'
    this.bleed(rest, 0.0055 * radius)
    this.grab({ at: rest, radius: radius * 0.95 })
    if (this.near(rest) + radius * 0.95 > 3.4)
      this.hurt(1, 'The ice reached into the wall. Freeze for a shorter time near the base.')
  }

  private heat(hit: Hit, dt: number) {
    if (burns(this.oxygen)) {
      this.ending = 'fire'
      return
    }
    this.notes.add('heat')
    this.carved.coagulate(hit.rest, 3.6, dt * 1.1)
    for (const source of this.sources) {
      const d = Math.hypot(...add(source.at, hit.rest, -1))
      source.rate *= Math.exp(-dt * 2.4 * smoothstep(7.5, 3, d))
    }
    this.burnTime = hit.kind === 'wall' ? this.burnTime + dt : 0
    if (this.burnTime > 3) {
      this.burnTime = 0
      this.hurt(
        1,
        'Too long on one spot of bare wall. Paint in short bursts and keep the probe moving.',
      )
    }
  }

  private advanceBarrel(dt: number) {
    const end = this.patient.half + 5
    this.depth = Math.min(this.depth + dt * 10, end)
    // The telescope looks out just behind the bevel.
    this.cam = this.depth - 3
    const axis = barrelRoute(this.site, { ...this.pose, barrel: 0 })(0)
    const taken = this.carved.core({
      from: axis.at,
      along: axis.along,
      radius: BARREL_BORE,
      depth: this.depth,
    })
    if (taken > 0) {
      this.notes.add('cored')
      const middle = pathTo(this.site.path).at(this.site.at + this.depth)
      const base = add(middle.at, sideOf(middle, this.site.side), 6)
      const last = this.sources.at(-1)
      const rate = 0.000032 * taken
      if (last && Math.hypot(...add(last.at, base, -1)) < 8) last.rate += rate
      else this.bleed(base, rate)
      this.measure()
    }
    this.message =
      this.depth >= end
        ? 'The barrel has passed the tumor and presses on its base. Let go to draw it back and look.'
        : 'The bevel shaves the tumor off its base. Keep it in line with the trachea.'
  }

  tick(dt: number, { tool, hit, down, dial }: SimInput) {
    if (this.ending) return
    this.t += dt * CLOCK
    this.oxygen = breathe(this.oxygen, dial, '5', dt * CLOCK)

    // The barrel presses on the base while it lies across it.
    const flow = this.bleeding * (this.pose.barrel > -5 ? 0.35 : 1)
    this.lost += flow * dt
    for (const source of this.sources) source.rate *= Math.exp(-dt / 24)
    this.sources = this.sources.filter(({ rate }) => rate > 0.0008)
    const sucking = tool === 'suction' && down
    if (sucking || (tool === 'barrel' && !down)) this.message = ''
    this.pool = clamp(this.pool + (flow - (sucking ? 0.24 : 0.006)) * dt, 0, 0.6)

    if (this.blind && !sucking) this.message = 'Blood covers the lens. Suction it away.'

    this.spo2 += (this.saturation() - this.spo2) * (1 - Math.exp((-dt * CLOCK) / 45))
    this.lowest = Math.min(this.lowest, this.spo2)
    this.dark = this.spo2 < 76 ? this.dark + dt : 0
    if (this.dark > 4) this.ending = 'hypoxia'
    else this.work(dt, tool, hit, down)
    this.follow(dt, tool, hit, down)
  }

  private work(dt: number, tool: SimTool, hit: Hit | null, down: boolean) {
    if (this.act) {
      this.continue(dt, down)
      return
    }
    if (tool !== 'apc' || !down) this.burnTime = 0
    if (!down || tool === 'suction') return
    if (tool === 'barrel') {
      this.advanceBarrel(dt)
      return
    }
    if (!hit) return
    if (this.blind) {
      this.notes.add('blind')
      this.message = 'You cannot see the tip. Clear the blood first.'
      return
    }
    const lens = pathTo(this.site.path).at(this.site.at + this.cam).at
    if (Math.hypot(...add(hit.seen, lens, -1)) > REACH) {
      this.message = 'Too far away. Bring the bronchoscope closer first.'
      return
    }
    this.message = ''
    if (tool === 'apc') this.heat(hit, dt)
    else this.act = { kind: tool === 'cryo' ? 'freeze' : 'bite', t: 0, hit, taken: false }
  }

  private continue(dt: number, down: boolean) {
    const act = this.act!
    act.t += dt
    if (act.kind === 'bite') {
      if (act.t > 0.45 && !act.taken) {
        act.taken = true
        this.close(act.hit)
      }
      if (act.t > 1.35) this.act = null
    } else if (act.kind === 'freeze') {
      const radius = iceRadius(act.t)
      this.frozen = { at: act.hit.rest, radius }
      if (down) return
      if (act.t < GRIP) {
        this.notes.add('slipped')
        this.message = 'Too short. The probe had not frozen on, and it slipped off.'
        this.frozen = null
        this.act = null
      } else {
        this.tear(act.hit, radius)
        this.act = { kind: 'pull', t: 0, hit: act.hit, taken: true }
      }
    } else if (act.t > AWAY) this.act = null
    if (!this.act || (act.kind === 'pull' && act.t > AWAY / 2)) this.piece = null
  }

  /** Pose of the instrument: at the place pointed to, `gap` mm short of it. */
  private toward(hit: Hit, gap: number) {
    const path = pathTo(this.site.path)
    const s = path.nearest(hit.seen)
    const f = path.at(s)
    const q = add(hit.seen, f.at, -1)
    const middle = path.at(this.site.at)
    const angle = (Math.atan2(dot(q, middle.left), dot(q, middle.front)) * 180) / Math.PI
    return {
      tool: s - this.site.at - gap,
      reach: Math.max(0, Math.hypot(dot(q, f.left), dot(q, f.front)) - gap * 0.25),
      aim: angle - this.site.side,
    }
  }

  /** Eases every moving part toward where it belongs. */
  private follow(dt: number, tool: SimTool, hit: Hit | null, down: boolean) {
    const k = 1 - Math.exp(-dt * 14)
    const { act } = this
    const next: Pose = { ...this.pose }
    const target = act?.hit ?? hit
    // The bronchoscope leaves with a piece that is too big for its channel, and comes back.
    const gone = act?.kind === 'pull' ? Math.sin((Math.PI * Math.min(act.t, AWAY)) / AWAY) : 0
    next.cam = mix(next.cam, this.cam, k)
    if (gone > 0) next.cam = this.cam - 44 * gone
    if (this.pose.barrel > HIDDEN) {
      if (!(tool === 'barrel' && down)) {
        const back = -this.patient.half - 14
        if (this.depth > back) this.cam = Math.min(this.cam, back + 2)
        this.depth = mix(this.depth, Math.min(this.depth, back), k * 0.25)
      }
      next.barrel = this.depth
    }
    if (tool === 'barrel') next.tool = HIDDEN
    else if (tool === 'suction') {
      next.tool = next.cam + 9
      next.reach = 0
    } else if (act?.kind === 'pull') {
      next.tool = next.cam + 10
      next.reach = mix(next.reach, 0, k * 0.5)
    } else if (target) {
      const goal = this.toward(target, act ? 0.2 : tool === 'apc' ? 3 : 4.5)
      const back = act?.kind === 'bite' && act.t > 0.55
      const from = next.tool > HIDDEN + 20 ? next.tool : next.cam
      const speed = back ? k * 0.35 : k
      next.tool = mix(from, back ? next.cam - 6 : goal.tool, speed)
      next.reach = mix(next.reach, back ? 0 : goal.reach, speed)
      next.aim += (((goal.aim - next.aim + 540) % 360) - 180) * k
    } else {
      // Pointing down the open lumen: the instrument waits in the middle.
      next.tool = mix(next.tool > HIDDEN + 20 ? next.tool : next.cam, next.cam + 14, k)
      next.reach = mix(next.reach, 0, k)
    }
    next.jaws = act?.kind === 'bite' ? 1 - smoothstep(0.25, 0.42, act.t) : 1
    next.ice = this.frozen?.radius ?? 0
    const hot = tool === 'apc' && down && hit !== null && !this.blind && !this.ending
    next.glow = hot ? 0.45 : 0
    next.smoke = mix(next.smoke, hot ? 0.8 : 0, k * 0.3)
    // Deeper blood covers the lens, which the picture shows as a red-out.
    next.pool = Math.min(this.pool, 0.3)
    next.blood = clamp(this.bleeding * 9 + this.pool)
    next.fire = this.ending === 'fire' ? 0.42 : 0
    this.pose = next
  }

  report() {
    const good: string[] = []
    const better: string[] = []
    const { notes, patient } = this
    const open = `The lumen is open to ${this.open >= GOAL ? '' : 'only '}${Math.round(this.open * 100)}% of normal.`
    if (this.open >= GOAL) good.push(open)
    else better.push(`${open} Aim for more than half.`)
    if (this.stented)
      if (patient.needsStent)
        if (this.open >= GOAL)
          good.push('The stent holds back the pressure from outside, which debulking cannot treat.')
        else better.push('The stent could not open here. Clear the lumen before you place one.')
      else
        better.push(
          'Nothing pressed on this airway from outside. A stent adds mucus, granulation tissue and infection without a gain here.',
        )
    else if (patient.needsStent)
      better.push('The mass outside still presses on the wall. This patient needed a stent.')
    if (notes.has('heat') && this.ending !== 'fire')
      good.push('You used heat only after the oxygen had washed out.')
    if (notes.has('sealed')) good.push('You sealed the surface before cutting, so it bled less.')
    else if (patient.vascular > 2) better.push('Seal a red, smooth tumor before the first bite.')
    if (this.bleeding > 0.012) better.push('It is still oozing. Stay until the field remains dry.')
    if (notes.has('wall')) better.push('You reached the wall. Leave a thin layer of tumor on it.')
    else good.push('The airway wall is intact.')
    if (this.lowest < 88)
      better.push(
        `Saturation fell to ${Math.round(this.lowest)}%. Pause, clear the blood, and give more oxygen while no heat is on.`,
      )
    return { good, better }
  }
}
