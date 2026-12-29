export type Vec3 = readonly [number, number, number]

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k]
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
]
export const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2])
export const normalize = (a: Vec3): Vec3 => scale(a, 1 / (length(a) || 1))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Rotate `v` about unit `axis` by `angle` radians. */
export function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  const k = dot(axis, v) * (1 - c)
  const w = cross(axis, v)
  return [
    v[0] * c + w[0] * s + axis[0] * k,
    v[1] * c + w[1] * s + axis[1] * k,
    v[2] * c + w[2] * s + axis[2] * k,
  ]
}

export type ProbeKind = 'curvilinear' | 'linear' | 'phased'

export interface Transducer {
  readonly kind: ProbeKind
  readonly label: string
  readonly use: string
  /** Radius of the curved face (mm); zero for a flat face. */
  readonly faceRadius: number
  /** Half the sector angle (radians) for a curved face. */
  readonly halfAngle: number
  /** Half the width of a flat face (mm). */
  readonly halfWidth: number
  readonly frequencyMHz: number
  readonly depthCm: { min: number; max: number; step: number; start: number }
}

const rad = Math.PI / 180

export const TRANSDUCERS: Record<ProbeKind, Transducer> = {
  curvilinear: {
    kind: 'curvilinear',
    label: 'Curvilinear',
    use: 'Effusion, diaphragm, organs',
    faceRadius: 50,
    halfAngle: 30 * rad,
    halfWidth: 0,
    frequencyMHz: 3.5,
    depthCm: { min: 6, max: 20, step: 1, start: 14 },
  },
  linear: {
    kind: 'linear',
    label: 'Linear',
    use: 'Pleural line, lung sliding, vessels',
    faceRadius: 0,
    halfAngle: 0,
    halfWidth: 20,
    frequencyMHz: 9,
    depthCm: { min: 3, max: 7, step: 0.5, start: 4.5 },
  },
  phased: {
    kind: 'phased',
    label: 'Phased array',
    use: 'Narrow interspaces, heart',
    faceRadius: 7,
    halfAngle: 42 * rad,
    halfWidth: 0,
    frequencyMHz: 2.5,
    depthCm: { min: 8, max: 22, step: 1, start: 16 },
  },
}

/**
 * Where the probe sits. The contact point and outward normal come from the skin; the three angles
 * are the hand movements: rotate about the probe's long axis, tilt (fan) across the image plane, and
 * rock within it.
 */
export interface ProbePose {
  readonly contact: Vec3
  readonly normal: Vec3
  /** Degrees counterclockwise, seen facing the skin. 0 points the marker to the patient's head. */
  readonly rotation: number
  readonly tilt: number
  readonly rock: number
}

export interface ProbeFrame {
  /** Center of the transducer face, pressed a little into the skin. */
  readonly face: Vec3
  /** Toward the image's right side; the marker is on the image's left. */
  readonly lateral: Vec3
  /** Into the patient along the central beam. */
  readonly depth: Vec3
  /** Across the image plane. */
  readonly elevation: Vec3
}

const HEAD: Vec3 = [0, 0, 1]
/** Light pressure: the face sits this far below the undisturbed skin. */
export const PRESS_MM = 3.5

export function probeFrame(pose: ProbePose): ProbeFrame {
  const inward = scale(pose.normal, -1)
  // Head direction laid onto the skin: the marker's direction at rotation 0.
  let up = sub(HEAD, scale(pose.normal, dot(HEAD, pose.normal)))
  if (length(up) < 0.05) up = [0, -1, 0]
  up = normalize(up)
  const marker = rotate(up, pose.normal, pose.rotation * rad)
  let lateral = scale(marker, -1)
  let depth = inward
  // Tilt sweeps the image plane about the footprint's long axis; rock tips the beam within it.
  depth = rotate(depth, lateral, pose.tilt * rad)
  let elevation = cross(depth, lateral)
  depth = rotate(depth, elevation, pose.rock * rad)
  lateral = rotate(lateral, elevation, pose.rock * rad)
  elevation = cross(depth, lateral)
  return { face: add(pose.contact, scale(inward, PRESS_MM)), lateral, depth, elevation }
}

/** A scan line: `beam` runs -1 (image left) to 1 (image right). */
export function beamRay(frame: ProbeFrame, probe: Transducer, beam: number) {
  if (probe.kind === 'linear') {
    return {
      origin: add(frame.face, scale(frame.lateral, beam * probe.halfWidth)),
      direction: frame.depth,
    }
  }
  const angle = beam * probe.halfAngle
  const direction = add(scale(frame.lateral, Math.sin(angle)), scale(frame.depth, Math.cos(angle)))
  const apex = sub(frame.face, scale(frame.depth, probe.faceRadius))
  return { origin: add(apex, scale(direction, probe.faceRadius)), direction }
}

/** How the scanned area sits in the picture: millimeters to a unit-height, `aspect`-wide view. */
export interface ImageLayout {
  /** Pixels per millimeter. */
  readonly scale: number
  /** Pixel of the center of the transducer face. */
  readonly top: number
  readonly centerX: number
  readonly width: number
  readonly height: number
}

export function imageLayout(
  probe: Transducer,
  depthMm: number,
  width: number,
  height: number,
): ImageLayout {
  const margin = { top: 0.014 * height, bottom: 0.02 * height, side: 0.02 * width }
  const usable = { w: width - 2 * margin.side, h: height - margin.top - margin.bottom }
  if (probe.kind === 'linear') {
    const s = Math.min(usable.h / depthMm, usable.w / (2 * probe.halfWidth))
    return { scale: s, top: margin.top, centerX: width / 2, width, height }
  }
  const reach = probe.faceRadius + depthMm
  const s = Math.min(usable.h / depthMm, usable.w / (2 * reach * Math.sin(probe.halfAngle)))
  return { scale: s, top: margin.top, centerX: width / 2, width, height }
}

/** Beam (-1..1) and depth (mm) under a pixel, or null outside the scanned area. */
export function pixelToBeam(
  probe: Transducer,
  depthMm: number,
  layout: ImageLayout,
  px: number,
  py: number,
): { beam: number; depth: number } | null {
  const x = (px - layout.centerX) / layout.scale
  const y = (py - layout.top) / layout.scale
  if (probe.kind === 'linear') {
    const beam = x / probe.halfWidth
    return Math.abs(beam) > 1 || y < 0 || y > depthMm ? null : { beam, depth: y }
  }
  const fromApex = y + probe.faceRadius
  const angle = Math.atan2(x, fromApex)
  const depth = Math.hypot(x, fromApex) - probe.faceRadius
  const beam = angle / probe.halfAngle
  return Math.abs(beam) > 1 || depth < 0 || depth > depthMm ? null : { beam, depth }
}

export function beamToPixel(
  probe: Transducer,
  layout: ImageLayout,
  beam: number,
  depth: number,
): { x: number; y: number } {
  if (probe.kind === 'linear') {
    return {
      x: layout.centerX + beam * probe.halfWidth * layout.scale,
      y: layout.top + depth * layout.scale,
    }
  }
  const angle = beam * probe.halfAngle
  const r = probe.faceRadius + depth
  return {
    x: layout.centerX + r * Math.sin(angle) * layout.scale,
    y: layout.top + (r * Math.cos(angle) - probe.faceRadius) * layout.scale,
  }
}

/** Straight-line distance in millimeters between two pixels. */
export const pixelDistanceMm = (
  layout: ImageLayout,
  a: { x: number; y: number },
  b: { x: number; y: number },
) => Math.hypot(a.x - b.x, a.y - b.y) / layout.scale
