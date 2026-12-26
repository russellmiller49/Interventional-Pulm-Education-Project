import type { Vec3 } from '@/features/procedure-course/stage/label'

import { LOW, pleura, sampleVolume, type Volume } from './block'
import { type Lesion, lesionDistance } from './lesion'

// Bound once: these run millions of times for each zone.
const { PI, ceil, exp, floor, hypot, log10, max, min, round, sin, sqrt } = Math

/**
 * How far each energy reaches in this block of lung.
 *
 * Heat and cold: the bioheat equation on a 1.5 mm grid, with blood vessels held at body temperature,
 * capillary perfusion that stops where tissue has died, and aerated lung that conducts and stores
 * less heat than tumor. Heat injury is counted as equivalent minutes at 43 °C and taken as lethal at
 * 240. Cold is lethal below -20 °C in two freezes or below -40 °C once. The pulsed field has no
 * temperature term: it is a threshold of field strength around the electrode.
 *
 * Powers are set so that zones in open lung match the published size of each class of applicator;
 * see `__tests__/solver.test.ts`.
 */
export const BODY = 37
export const STEP = 1.5
export const SIZE: Vec3 = [53, 47, 41]
export const COUNT = SIZE[0] * SIZE[1] * SIZE[2]
const [NX, NY, NZ] = SIZE

export type Energy = 'mwa' | 'rfa' | 'cryo' | 'pef'

export interface Application {
  energy: Energy
  /** 0-1: from the smallest to the largest dose offered for this energy. */
  dose: number
  /**
   * mwa: ignored. rfa: saline through the tip. cryo: thin gas-cooled probe at -150 °C instead of the
   * carbon dioxide probe. pef: second-generation generator.
   */
  boosted?: boolean
  /** Centre of the active part, and the direction from hilum to tip. */
  at: Vec3
  axis: Vec3
}

/** Blood and air flow through the lung around the target. */
export type Flow = 'usual' | 'high' | 'low' | 'blocked'

export interface Setting {
  lesion: Lesion
  flow: Flow
}

export interface Zone {
  /** Minutes at each frame. */
  times: number[]
  /** Which application each frame belongs to. */
  application: number[]
  /** Per frame: injury, 128 at the edge of the dead zone. */
  injury: Uint8Array[]
  /** Per frame: temperature, see `decodeTemperature`. */
  heat: Uint8Array[]
  /** Per frame: hottest or coldest tissue at the applicator, °C. */
  tip: number[]
  /** Per frame: impedance, ohm (radiofrequency only). */
  impedance: number[]
  /** Per frame: share of the set power that reaches the tissue. */
  power: number[]
}

/** Edge of the dead zone in the injury bytes, and the scale of one decade (or 20 °C, or e-fold). */
export const EDGE = 128
export const INJURY_SCALE = 30
export const encodeTemperature = (t: number) => max(0, min(255, round((t + 160) * 0.92)))
export const decodeTemperature = (byte: number) => byte / 0.92 - 160

const FLOW: Record<Flow, { perfusion: number; vessels: boolean; air: boolean }> = {
  usual: { perfusion: 1, vessels: true, air: true },
  high: { perfusion: 2.1, vessels: true, air: true },
  low: { perfusion: 0.42, vessels: true, air: true },
  // A catheter that plugs the bronchus while the artery beside it clots.
  blocked: { perfusion: 0.1, vessels: false, air: false },
}

/** Length of the active part, mm. */
export const ACTIVE: Record<Energy, number> = { mwa: 24, rfa: 14, cryo: 13, pef: 8.7 }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Minutes of treatment for an application. */
export function minutesOf({ energy, dose, boosted }: Application): number {
  if (energy === 'mwa') return round(lerp(4, 10, dose))
  if (energy === 'rfa') return round(lerp(6, 12, dose))
  if (energy === 'cryo') return boosted ? 30 : 28
  return 5
}

export const cellIndex = (i: number, j: number, k: number) => (k * NY + j) * NX + i
export const cellPosition = (index: number): Vec3 => {
  const i = index % NX
  const j = floor(index / NX) % NY
  const k = floor(index / (NX * NY))
  return [LOW[0] + i * STEP, LOW[1] + j * STEP, LOW[2] + k * STEP]
}

/** Tissue on the calculation grid. */
interface Tissue {
  /** 0 lung to 1 tumor */
  solid: Float32Array
  /** 1 where flowing blood holds body temperature; smaller vessels less. */
  vessel: Float32Array
  /** cooling by air in a bronchus */
  air: Float32Array
  /** outside the lung */
  outside: Uint8Array
}

export function readTissue(volume: Volume, lesion: Lesion): Tissue {
  const solid = new Float32Array(COUNT)
  const vessel = new Float32Array(COUNT)
  const air = new Float32Array(COUNT)
  const outside = new Uint8Array(COUNT)
  for (let n = 0; n < COUNT; n += 1) {
    const [x, y, z] = cellPosition(n)
    const d = lesionDistance(lesion, x, y, z)
    solid[n] = max(0, min(1, 0.5 - d / STEP)) * (lesion.subsolid ? 0.45 : 1)
    if (pleura(x, y, z) > 0) outside[n] = 1
    if (d < -0.8) continue
    const blood = min(sampleVolume(volume, 1, x, y, z), sampleVolume(volume, 2, x, y, z))
    const calibre = sampleVolume(volume, 3, x, y, z)
    // Three millimetres across and more: the blood stays at body temperature.
    if (blood < 0.45) vessel[n] = calibre >= 1.5 ? 1 : 0.16 * (calibre / 1.5) ** 2
    const lumen = sampleVolume(volume, 0, x, y, z)
    if (lumen < 0.2 && calibre > 0) air[n] = lumen < -0.6 ? 0.03 : 0.012
  }
  return { solid, vessel, air, outside }
}

/** Half-axes of the spheroid through a point, with its foci at the ends of the active part. */
export function spheroid(at: Vec3, axis: Vec3, active: number, x: number, y: number, z: number) {
  const dx = x - at[0]
  const dy = y - at[1]
  const dz = z - at[2]
  const along = dx * axis[0] + dy * axis[1] + dz * axis[2]
  const across = sqrt(max(0, dx * dx + dy * dy + dz * dz - along * along))
  const c = active / 2
  const a = (hypot(across, along + c) + hypot(across, along - c)) / 2
  return { a, b: sqrt(max(0, a * a - c * c)), along, across }
}

const FRAMES = 30

class Recorder {
  zone: Zone = {
    times: [],
    application: [],
    injury: [],
    heat: [],
    tip: [],
    impedance: [],
    power: [],
  }
  offset = 0
  add(
    application: number,
    minutes: number,
    injury: Float32Array,
    temperature: Float32Array | null,
    gauges: { tip: number; impedance?: number; power?: number },
  ) {
    const code = new Uint8Array(COUNT)
    const heat = new Uint8Array(COUNT)
    const warm = encodeTemperature(BODY)
    for (let n = 0; n < COUNT; n += 1) {
      code[n] = max(0, min(255, round(EDGE + injury[n] * INJURY_SCALE)))
      heat[n] = temperature ? encodeTemperature(temperature[n]) : warm
    }
    this.zone.times.push(this.offset + minutes)
    this.zone.application.push(application)
    this.zone.injury.push(code)
    this.zone.heat.push(heat)
    this.zone.tip.push(gauges.tip)
    this.zone.impedance.push(gauges.impedance ?? 0)
    this.zone.power.push(gauges.power ?? 1)
  }
}

/** Cells within `mm` of the applicator, leaving the outermost layer of the grid alone. */
function cellsNear({ at, axis, energy }: Application, mm: number) {
  const cells: number[] = []
  for (let k = 1; k < NZ - 1; k += 1)
    for (let j = 1; j < NY - 1; j += 1)
      for (let i = 1; i < NX - 1; i += 1) {
        const n = cellIndex(i, j, k)
        const [x, y, z] = cellPosition(n)
        if (spheroid(at, axis, ACTIVE[energy], x, y, z).b < mm) cells.push(n)
      }
  return Int32Array.from(cells)
}

const DX = 1
const DY = NX
const DZ = NX * NY

/** Lung and tumor: conductivity (W/m·K) and heat capacity (J/cm³·K). Lengths in mm, time in s. */
const LUNG = { k: 0.26, c: 1.25 }
const TUMOR = { k: 0.52, c: 3.7 }
const BLOOD = 3.8

function heatRun(
  tissue: Tissue,
  { perfusion, vessels, air }: (typeof FLOW)[Flow],
  application: Application,
  index: number,
  dose43: Float32Array,
  injury: Float32Array,
  recorder: Recorder,
) {
  const { energy, dose, boosted, at, axis } = application
  const seconds = minutesOf(application) * 60
  const cells = cellsNear(application, energy === 'mwa' ? 27 : 21)
  const T = new Float32Array(COUNT).fill(BODY)
  const next = new Float32Array(T)
  const capacity = new Float32Array(COUNT)
  const conductivity = new Float32Array(COUNT)
  const source = new Float32Array(COUNT)
  const near: number[] = []
  let contact = 0
  let total = 0
  for (let n = 0; n < COUNT; n += 1) {
    const s = tissue.solid[n]
    capacity[n] = lerp(LUNG.c, TUMOR.c, s)
    conductivity[n] = lerp(LUNG.k, TUMOR.k, s)
  }
  for (const n of cells) {
    const [x, y, z] = cellPosition(n)
    const { a, b } = spheroid(at, axis, ACTIVE[energy], x, y, z)
    const s = tissue.solid[n]
    // Microwaves fade over centimetres; current density falls off much faster and prefers wet tissue.
    source[n] =
      energy === 'mwa'
        ? (exp((-2 * b) / 17) / ((b + 1.6) * (a + 1.5))) * lerp(0.62, 1, s)
        : (1 / ((b * b + 2.6) * a * a)) * lerp(boosted ? 0.8 : 0.45, 1, s)
    if (tissue.outside[n]) source[n] = 0
    total += source[n]
    if (b < 2.4) {
      near.push(n)
      contact += s
    }
  }
  contact /= max(near.length, 1)
  // Watts reaching the tissue. mm³ grid cells and J/cm³ give the factor of 1000.
  const watts = energy === 'mwa' ? lerp(8.5, 21, dose) : lerp(7.2, 10.2, dose)
  const cell = STEP ** 3
  for (const n of cells) source[n] *= (watts / total) * (1000 / cell)
  const cap = energy === 'mwa' ? 118 : boosted ? 92 : 112
  const dry = new Float32Array(COUNT)
  const dt = 1.1
  const steps = ceil(seconds / dt)
  const every = max(1, round(steps / FRAMES))
  const g = 1 / (STEP * STEP)
  const base = boosted ? lerp(290, 130, contact) : lerp(520, 165, contact)
  let impedance = base
  let power = 1
  recorder.add(index, 0, injury, T, { tip: BODY, impedance: base, power: 1 })
  for (let step = 1; step <= steps; step += 1) {
    if (energy === 'rfa') {
      let d = 0
      for (const n of near) d += dry[n]
      impedance = base * (1 + 4.2 * (d / max(near.length, 1)))
      // The generator backs off as charred tissue insulates the electrode.
      power = min(1, (base * 1.25) / impedance) ** 2
    }
    for (const n of cells) {
      if (vessels && tissue.vessel[n] >= 1) {
        next[n] = BODY
        continue
      }
      const t = T[n]
      const k = conductivity[n]
      const flux =
        (k + conductivity[n - DX]) * (T[n - DX] - t) +
        (k + conductivity[n + DX]) * (T[n + DX] - t) +
        (k + conductivity[n - DY]) * (T[n - DY] - t) +
        (k + conductivity[n + DY]) * (T[n + DY] - t) +
        (k + conductivity[n - DZ]) * (T[n - DZ] - t) +
        (k + conductivity[n + DZ]) * (T[n + DZ] - t)
      const alive = max(0, 1 - dose43[n] / 240)
      const s = tissue.solid[n]
      const washout =
        BLOOD * (perfusion * lerp(0.014, 0.005, s) * alive) +
        (vessels ? tissue.vessel[n] * alive * 1.2 : 0) +
        (air ? tissue.air[n] * 1.4 : 0)
      const u =
        t +
        (dt / capacity[n]) *
          (0.5 * g * flux + washout * (BODY - t) + source[n] * power * (1 - 0.75 * dry[n]))
      if (u > 100 && energy === 'rfa' && !boosted) dry[n] = min(1, dry[n] + (u - 100) * 0.0075 * dt)
      next[n] = min(cap, u)
    }
    let hot = BODY
    for (const n of cells) {
      const t = next[n]
      T[n] = t
      if (t > hot) hot = t
      if (t > 39) dose43[n] += (dt / 60) * (t >= 43 ? 0.5 : 0.25) ** (43 - min(t, 80))
    }
    if (step % every === 0 || step === steps) {
      for (const n of cells) {
        const f = tissue.vessel[n] >= 1 && vessels ? -4 : log10(dose43[n] / 240 + 1e-5)
        if (f > injury[n]) injury[n] = f
      }
      recorder.add(index, (step * dt) / 60, injury, T, { tip: hot, impedance, power })
    }
  }
}

function coldRun(
  tissue: Tissue,
  { perfusion, vessels, air }: (typeof FLOW)[Flow],
  application: Application,
  index: number,
  injury: Float32Array,
  recorder: Recorder,
) {
  const { boosted, at, axis } = application
  const probe = boosted ? -150 : -75
  const cells = cellsNear(application, boosted ? 20 : 15)
  const T = new Float32Array(COUNT).fill(BODY)
  const next = new Float32Array(T)
  const lowest = [new Float32Array(COUNT).fill(BODY), new Float32Array(COUNT).fill(BODY)]
  // Thawed lung fills with blood and edema, so the second freeze travels further.
  const wet = new Float32Array(COUNT)
  const contact = new Uint8Array(COUNT)
  for (const n of cells) {
    const [x, y, z] = cellPosition(n)
    if (spheroid(at, axis, ACTIVE.cryo, x, y, z).b < 1.4) contact[n] = 1
  }
  const total = minutesOf(application)
  const thaw = 5
  const freeze = (total - 2 * thaw) / 2
  const dt = 0.34
  const steps = ceil((total * 60) / dt)
  const every = round(steps / FRAMES)
  const g = 1 / (STEP * STEP)
  const k = new Float32Array(COUNT)
  recorder.add(index, 0, injury, T, { tip: BODY })
  for (let step = 1; step <= steps; step += 1) {
    const minute = (step * dt) / 60
    const cycle = minute > freeze + thaw ? 1 : 0
    const freezing = minute - cycle * (freeze + thaw) <= freeze
    if (step % 4 === 1)
      for (const n of cells) {
        const water = max(tissue.solid[n], 0.85 * wet[n])
        k[n] = lerp(0.3, 0.55, water) * (T[n] < -4 ? 4 : 1)
      }
    for (const n of cells) {
      if (vessels && tissue.vessel[n] >= 1) {
        next[n] = BODY
        continue
      }
      const t = T[n]
      if (contact[n]) {
        next[n] = freezing ? max(probe, t - 4 * dt) : min(BODY, t + (t < 0 ? 2.2 : 0.3) * dt)
        continue
      }
      const own = k[n]
      const flux =
        (own + k[n - DX]) * (T[n - DX] - t) +
        (own + k[n + DX]) * (T[n + DX] - t) +
        (own + k[n - DY]) * (T[n - DY] - t) +
        (own + k[n + DY]) * (T[n + DY] - t) +
        (own + k[n - DZ]) * (T[n - DZ] - t) +
        (own + k[n + DZ]) * (T[n + DZ] - t)
      const water = max(tissue.solid[n], 0.85 * wet[n])
      // Water gives up its heat of fusion as it freezes.
      const capacity =
        (t < -8 ? lerp(1.35, 2.15, water) : lerp(1.1, 3.6, water)) +
        (t < -0.5 && t > -8 ? lerp(6, 30, water) : 0)
      // Vessels clamp down in the cold and clot after the first thaw.
      const alive = t < 10 || wet[n] > 0.5 ? 0 : 1
      const washout =
        BLOOD * perfusion * lerp(0.0032, 0.0016, tissue.solid[n]) * alive +
        (vessels ? tissue.vessel[n] * alive * 0.3 : 0) +
        (air ? tissue.air[n] * alive : 0)
      next[n] = t + (dt / capacity) * (0.5 * g * flux + washout * (BODY - t))
    }
    let cold = BODY
    const low = lowest[cycle]
    for (const n of cells) {
      const t = next[n]
      T[n] = t
      if (t < low[n]) low[n] = t
      if (t < cold) cold = t
      if (cycle === 0 && !freezing && t > 0 && low[n] < -0.5) wet[n] = min(1, wet[n] + dt / 60)
    }
    if (step % every === 0 || step === steps) {
      for (const n of cells) {
        if (vessels && tissue.vessel[n] >= 1) continue
        const twice = -20 - max(lowest[0][n], lowest[1][n])
        const once = -40 - min(lowest[0][n], lowest[1][n])
        const f = max(twice, once) / 20
        if (f > injury[n]) injury[n] = f
      }
      recorder.add(index, minute, injury, T, { tip: cold })
    }
  }
}

function fieldRun(
  tissue: Tissue,
  application: Application,
  index: number,
  injury: Float32Array,
  recorder: Recorder,
) {
  const { at, axis, boosted } = application
  // Half the short axis of the zone after a full train of pulses.
  const half = boosted ? 10 : 5.5
  const minutes = minutesOf(application)
  recorder.add(index, 0, injury, null, { tip: BODY })
  const field = new Float32Array(COUNT)
  for (let n = 0; n < COUNT; n += 1) {
    const [x, y, z] = cellPosition(n)
    field[n] = spheroid(at, axis, ACTIVE.pef, x, y, z).b
  }
  for (let frame = 1; frame <= FRAMES; frame += 1) {
    const share = frame / FRAMES
    const edge = (half * (1 - 0.55 * exp(-4.2 * share))) / (1 - 0.55 * exp(-4.2))
    for (let n = 0; n < COUNT; n += 1) {
      const f = tissue.outside[n] ? -4 : (edge - field[n]) / 4
      if (f > injury[n]) injury[n] = f
    }
    recorder.add(index, minutes * share, injury, null, {
      tip: BODY + 1.5 * sin(share * PI),
    })
  }
}

/** Runs the applications in order. Injury adds up; the lung cools or warms fully in between. */
export function solveZone(
  volume: Volume,
  setting: Setting,
  applications: readonly Application[],
): Zone {
  const tissue = readTissue(volume, setting.lesion)
  const flow = FLOW[setting.flow]
  const recorder = new Recorder()
  const injury = new Float32Array(COUNT).fill(-4)
  const dose43 = new Float32Array(COUNT)
  applications.forEach((application, index) => {
    if (application.energy === 'pef') fieldRun(tissue, application, index, injury, recorder)
    else if (application.energy === 'cryo')
      coldRun(tissue, flow, application, index, injury, recorder)
    else heatRun(tissue, flow, application, index, dose43, injury, recorder)
    recorder.offset += minutesOf(application)
  })
  return recorder.zone
}

/** One delivery of energy, placed relative to the center of the tumor. */
export interface Shot {
  energy: Energy
  /** 0-1 of the range offered. */
  dose: number
  boosted?: boolean
  /** Millimeters past (+) or short of (-) the center, along the tool. */
  along?: number
  /** Millimeters off the center: patient left, cranial, anterior. */
  offset?: Vec3
}
