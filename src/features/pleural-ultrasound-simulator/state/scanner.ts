import type { PatientId, LiveScan, View } from '../content/types'
import { PATIENTS } from '../content/patients'
import type { Anatomy } from '../engine/anatomy'
import { landOnSkin, loadAnatomy, loadInterior, SPINE_X } from '../engine/anatomy'
import type { ProbeKind, ProbePose, Vec3 } from '../engine/geometry'
import { add, cross, mix, normalize, probeFrame, scale, sub, TRANSDUCERS } from '../engine/geometry'
import type { BreathMode } from '../engine/motion'
import { beatPhase, BreathClock, BREATHING } from '../engine/motion'
import type { NeedlePose, PlanePoint } from '../engine/needle'
import { readScan } from '../engine/readout'
import type { Patient } from '../engine/sampler'
import type { Store } from './store'
import { createStore } from './store'

export interface Caliper {
  readonly a: PlanePoint
  readonly b: PlanePoint
}

export interface Mark {
  readonly contact: Vec3
  readonly normal: Vec3
}

export interface ScanState {
  readonly patientId: PatientId
  readonly status: 'loading' | 'ready' | 'failed'
  readonly probe: ProbeKind
  readonly pose: ProbePose
  readonly depthCm: number
  readonly gain: number
  readonly near: number
  readonly far: number
  readonly breath: BreathMode
  readonly frozen: boolean
  readonly motionTrace: boolean
  readonly traceBeam: number
  readonly names: boolean
  readonly measuring: boolean
  readonly caliper: Caliper | null
  readonly mark: Mark | null
  readonly needle: NeedlePose | null
}

/** The long axis of the trunk, left to right (mm). */
const MIDLINE = 15
const REACH: readonly [number, number] = [-488, -215]
export const TILT_MAX = 45
export const ROCK_MAX = 25
export const NEEDLE_START: NeedlePose = { side: 1, angle: 10, advance: 0 }

const wrap = (degrees: number) => ((((degrees + 180) % 360) + 360) % 360) - 180
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))

interface Glide {
  readonly from: ProbePose
  readonly to: ProbePose
  elapsed: number
}

/** The probe, the machine and the patient. React reads `state` and `live`; the picture reads all. */
export class Scanner {
  readonly state: Store<ScanState>
  /** What the scan shows, refreshed a few times a second. */
  readonly live = createStore<{ scan: LiveScan | null }>({ scan: null })
  /** Changes every frame, so it stays out of React. */
  readonly motion = { timeS: 0, breathMm: 0, beat: 0 }
  anatomy: Anatomy | null = null

  private readonly clock = new BreathClock()
  private readonly interiors = new Map<PatientId, Promise<Uint8Array>>()
  private interior: { id: PatientId; data: Uint8Array } | null = null
  private pending: View
  private glide: Glide | null = null
  private readKey = ''
  private ends: Pick<LiveScan, 'expiration' | 'inspiration'> | null = null
  private sinceRead = 0

  constructor(patientId: PatientId, view: View) {
    this.pending = view
    this.state = createStore<ScanState>({
      patientId,
      status: 'loading',
      probe: view.probe,
      pose: { contact: view.at, normal: scale(view.into, -1), rotation: 0, tilt: 0, rock: 0 },
      depthCm: TRANSDUCERS[view.probe].depthCm.start,
      gain: 0,
      near: 0,
      far: 0,
      breath: 'quiet',
      frozen: false,
      motionTrace: false,
      traceBeam: 0,
      names: false,
      measuring: false,
      caliper: null,
      mark: null,
      needle: null,
    })
  }

  async start(): Promise<void> {
    try {
      this.anatomy ??= await loadAnatomy()
      this.place(this.pending)
      await this.admit(this.state.get().patientId)
    } catch {
      this.state.set({ status: 'failed' })
    }
  }

  /** Bring a patient to the bed. */
  async admit(id: PatientId): Promise<void> {
    this.state.set({ patientId: id, mark: null, caliper: null, measuring: false, needle: null })
    this.ends = null
    if (this.interior?.id === id) return this.state.set({ status: 'ready' })
    this.state.set({ status: 'loading' })
    this.live.set({ scan: null })
    if (!this.anatomy) return
    const { manifest } = this.anatomy
    const loading = this.interiors.get(id) ?? loadInterior(id, manifest)
    this.interiors.set(id, loading)
    try {
      const data = await loading
      if (this.state.get().patientId !== id) return
      this.interior = { id, data }
      this.state.set({ status: 'ready' })
    } catch {
      this.interiors.delete(id)
      if (this.state.get().patientId === id) this.state.set({ status: 'failed' })
    }
  }

  get patient(): (Patient & { id: PatientId }) | null {
    if (!this.anatomy || !this.interior) return null
    const { id, data } = this.interior
    return { ...this.anatomy, interior: data, id, sweep: PATIENTS[id].fluid.sweep }
  }

  /** Put the probe at a view: at once, or as a hand would move it. */
  place(view: View, glide = false): void {
    if (!this.anatomy) {
      this.pending = view
      return
    }
    const landing = landOnSkin(this.anatomy, view.at, view.into, 120)
    if (!landing) return
    const to: ProbePose = {
      ...landing,
      rotation: view.rotation,
      tilt: view.tilt ?? 0,
      rock: view.rock ?? 0,
    }
    // Nothing seen from the old position counts at the new one.
    this.live.set({ scan: null })
    this.pickProbe(view.probe, view.depthCm)
    this.state.set({ frozen: false, caliper: null, measuring: false })
    if (view.traceBeam !== undefined) this.state.set({ traceBeam: view.traceBeam })
    if (glide) this.glide = { from: this.state.get().pose, to, elapsed: 0 }
    else {
      this.glide = null
      this.state.set({ pose: to })
    }
  }

  pickProbe(probe: ProbeKind, depthCm = TRANSDUCERS[probe].depthCm.start): void {
    if (probe === this.state.get().probe && depthCm === this.state.get().depthCm) return
    this.state.set({ probe, depthCm, caliper: null })
  }

  /** Slide over the skin: `right` and `up` as seen looking at the patient, in millimeters. */
  slide(right: number, up: number): void {
    const { pose } = this.state.get()
    const across = normalize(cross([0, 0, 1], pose.normal))
    const upward = normalize(cross(pose.normal, across))
    this.moveTo(add(pose.contact, add(scale(across, right), scale(upward, up))), pose.normal)
  }

  /** Rest the probe on the skin nearest a point, keeping its angles. */
  moveTo(point: Vec3, outward: Vec3): void {
    if (!this.anatomy || this.state.get().frozen) return
    const at: Vec3 = [point[0], point[1], clamp(point[2], REACH[0], REACH[1])]
    const landing = landOnSkin(this.anatomy, at, scale(outward, -1), 60)
    if (!landing || landing.contact[2] < REACH[0] - 4 || landing.contact[2] > REACH[1] + 4) return
    this.glide = null
    this.state.set({ pose: { ...this.state.get().pose, ...landing }, caliper: null })
  }

  turn(change: Partial<Pick<ProbePose, 'rotation' | 'tilt' | 'rock'>>): void {
    const { pose, frozen } = this.state.get()
    if (frozen) return
    this.glide = null
    this.state.set({
      caliper: null,
      pose: {
        ...pose,
        rotation: wrap(pose.rotation + (change.rotation ?? 0)),
        tilt: clamp(pose.tilt + (change.tilt ?? 0), -TILT_MAX, TILT_MAX),
        rock: clamp(pose.rock + (change.rock ?? 0), -ROCK_MAX, ROCK_MAX),
      },
    })
  }

  squareUp(): void {
    const { pose } = this.state.get()
    this.turn({ tilt: -pose.tilt, rock: -pose.rock })
  }

  /**
   * Freeze and measure. With a pointer the learner draws the line; from the keyboard a short line
   * waits in the middle of the image, and the arrow keys move its ends.
   */
  measure(fromKeyboard: boolean): void {
    const y = this.state.get().depthCm * 5
    const caliper = fromKeyboard ? { a: { x: -10, y }, b: { x: 10, y } } : null
    this.state.set({ frozen: true, measuring: true, caliper })
  }

  setMark(): void {
    const { contact, normal } = this.state.get().pose
    this.state.set({ mark: { contact, normal } })
  }

  get frame() {
    return probeFrame(this.state.get().pose)
  }

  get moving(): boolean {
    return this.glide !== null
  }

  /** Full breath in for the present breathing (mm). */
  get excursionMm(): number {
    return this.state.get().breath === 'deep'
      ? BREATHING.deep.excursionMm
      : BREATHING.quiet.excursionMm
  }

  /** True while the chest rests between breaths. */
  get atRest(): boolean {
    return this.motion.breathMm < this.excursionMm * 0.12
  }

  tick(seconds: number): void {
    const { frozen, breath } = this.state.get()
    if (!frozen) {
      this.motion.timeS += seconds
      this.motion.breathMm = this.clock.advance(seconds, breath)
      this.motion.beat = beatPhase(this.motion.timeS)
    }
    if (this.glide) this.advanceGlide(seconds)
    this.sinceRead += seconds
    if (this.sinceRead > 0.18) {
      this.sinceRead = 0
      this.read()
    }
  }

  private advanceGlide(seconds: number): void {
    const glide = this.glide
    if (!glide || !this.anatomy) return
    glide.elapsed += seconds
    const linear = Math.min(1, glide.elapsed / 1.1)
    if (linear === 1) {
      this.glide = null
      this.state.set({ pose: glide.to })
      return
    }
    const t = linear * linear * (3 - 2 * linear)
    const { from, to } = glide
    const lerp = (a: Vec3, b: Vec3) => add(a, scale(sub(b, a), t))
    const middle = lerp(from.contact, to.contact)
    // Go around the chest, not through it: aim from outside at the body's long axis.
    const out = normalize([middle[0] - MIDLINE, middle[1] + 175, 0.001])
    const landing = landOnSkin(this.anatomy, add(middle, scale(out, 60)), scale(out, -1), 260)
    if (!landing) return
    this.state.set({
      pose: {
        ...landing,
        rotation: wrap(from.rotation + wrap(to.rotation - from.rotation) * t),
        tilt: mix(from.tilt, to.tilt, t),
        rock: mix(from.rock, to.rock, t),
      },
    })
  }

  read(): void {
    const patient = this.patient
    const s = this.state.get()
    if (this.glide || !patient || patient.id !== s.patientId || s.status !== 'ready') return
    const probe = TRANSDUCERS[s.probe]
    const frame = this.frame
    const at = (breathMm: number) => readScan(patient, frame, probe, s.depthCm * 10, breathMm)
    const key = [s.patientId, s.probe, s.depthCm, s.breath, JSON.stringify(s.pose)].join('|')
    if (!this.ends || key !== this.readKey) {
      this.ends = { expiration: at(0), inspiration: at(this.excursionMm) }
      this.readKey = key
    }
    this.live.set({
      scan: {
        ...this.ends,
        now: at(this.motion.breathMm),
        probe: s.probe,
        rotation: s.pose.rotation,
        motionTrace: s.motionTrace,
        traceBeam: s.traceBeam,
        breath: s.breath,
        spineCm: Math.abs(s.pose.contact[0] - SPINE_X) / 10,
        side: s.pose.contact[0] < SPINE_X ? 'right' : 'left',
      },
    })
  }
}
