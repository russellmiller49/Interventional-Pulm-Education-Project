import { BufferAttribute, BufferGeometry, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three'

import type { Cord, Veil } from '../engine/disease'
import type { Session } from '../engine/session'
import { random, type Vec3 } from '../engine/vec'

const v3 = (v: Vec3) => new Vector3(v[0], v[1], v[2])

/** `position`, `normal`, `uv` (mm along, place across) and `color` (clear of the ends, free edge, seed). */
export interface AdhesionPart {
  geometry: BufferGeometry
  veil: boolean
}

/** A smooth tube whose width follows `radius` (share of the way along, 0 to 1). */
function tube(
  points: Vector3[],
  radius: (t: number) => number,
  clear: (t: number) => number,
  seed: number,
  rings: number,
): AdhesionPart {
  const curve = new CatmullRomCurve3(points)
  const sides = 12
  const geometry = new TubeGeometry(curve, rings, 1, sides)
  const { position, normal, uv } = geometry.attributes
  const color = new Float32Array(position.count * 4)
  const length = curve.getLength()
  const centre = new Vector3()
  for (let i = 0; i <= rings; i += 1) {
    const t = i / rings
    curve.getPointAt(t, centre)
    const r = radius(t)
    for (let j = 0; j <= sides; j += 1) {
      const k = i * (sides + 1) + j
      position.setXYZ(
        k,
        centre.x + normal.getX(k) * r,
        centre.y + normal.getY(k) * r,
        centre.z + normal.getZ(k) * r,
      )
      uv.setXY(k, t * length, j / sides)
      color.set([clear(t), 0, seed, 1], k * 4)
    }
  }
  geometry.setAttribute('color', new BufferAttribute(color, 4))
  return { geometry, veil: false }
}

function cordParts(cord: Cord, session: Session): AdhesionPart[] {
  const lung = (p: Vec3) => v3(session.anatomy.opened(p, session.open))
  const a = v3(cord.a)
  const b = lung(cord.b)
  const span = a.distanceTo(b)
  if (span < 5) return []
  const rng = random(cord.seed)
  const seed = rng()
  const along = b.clone().sub(a)
  // Slack cords hang a little; the rest are taut.
  const sag = span * 0.08 * rng()
  const bow = new Vector3(sag, (rng() - 0.5) * span * 0.05, (rng() - 0.5) * span * 0.05)
  const at = (t: number) =>
    a
      .clone()
      .addScaledVector(along, t)
      .addScaledVector(bow, Math.sin(Math.PI * t))
  const near = 0.1 + rng() * 0.08
  const far = 1 - (0.1 + rng() * 0.08)
  const phase = rng() * 6
  const waist = (t: number) => 0.86 + 0.14 * Math.sin(phase + t * 5) + 0.35 * (2 * t - 1) ** 4
  const steps = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => at(near + (far - near) * t))
  const parts = [
    tube(
      steps,
      (t) => cord.r * waist(t),
      () => 1,
      seed,
      40,
    ),
  ]
  const root = (joint: Vector3, lead: Vector3, end: Vector3) => {
    const d = joint.distanceTo(end)
    const start = joint.clone().addScaledVector(lead, -d * 0.12)
    const bend = joint.clone().addScaledVector(lead, d * 0.4)
    return tube(
      [start, joint, bend.lerp(end, 0.3), end],
      // Each root spreads out as it joins the pleura.
      (t) => cord.r * (0.86 - 0.36 * Math.min(1, t * 2) + 1.5 * t ** 7),
      (t) => Math.min(1, (1 - t) * 5),
      seed,
      18,
    )
  }
  const first = at(near)
  const last = at(far)
  const out = first
    .clone()
    .sub(at(near + 0.05))
    .normalize()
  const down = last
    .clone()
    .sub(at(far - 0.05))
    .normalize()
  cord.wallRoots.forEach((p) => parts.push(root(first, out, v3(p))))
  cord.lungRoots.forEach((p) => parts.push(root(last, down, lung(p))))
  return parts
}

function veilPart(veil: Veil, session: Session): AdhesionPart | null {
  const top = new CatmullRomCurve3(veil.wall.map(v3))
  const base = new CatmullRomCurve3(
    veil.lung.map((p) => v3(session.anatomy.opened(p, session.open))),
  )
  const span = top.getPoint(0.5).distanceTo(base.getPoint(0.5))
  if (span < 5) return null
  const rng = random(veil.seed)
  const [phase, tone] = [rng() * 6, rng()]
  const [across, down] = [30, 36]
  const width = top.getLength()
  const position: number[] = []
  const uv: number[] = []
  const color: number[] = []
  const index: number[] = []
  const face = new Vector3()
    .subVectors(base.getPoint(0.5), top.getPoint(0.5))
    .cross(new Vector3().subVectors(top.getPoint(1), top.getPoint(0)))
    .normalize()
  for (let j = 0; j <= down; j += 1) {
    const v = j / down
    const belly = Math.sin(Math.PI * v)
    for (let i = 0; i <= across; i += 1) {
      const u = i / across
      // Free edges draw in, like cloth pulled between two hands.
      const w = 0.5 + (u - 0.5) * (1 - 0.42 * belly)
      const p = top.getPoint(w).lerp(base.getPoint(w), v)
      const fold = Math.sin(u * 11 + phase) * 1.1 + Math.sin(u * 23 + phase * 2 + v * 2) * 0.45
      p.addScaledVector(face, fold * belly ** 0.6)
      p.x += span * 0.035 * belly
      position.push(p.x, p.y, p.z)
      uv.push(v * span, w * width)
      const edge = Math.min(u, 1 - u)
      color.push(Math.min(1, Math.min(v, 1 - v) * span * 0.2), Math.exp(-edge * 38), tone, 1)
      if (i < across && j < down) {
        const k = j * (across + 1) + i
        index.push(k, k + 1, k + across + 1, k + 1, k + across + 2, k + across + 1)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(color), 4))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return { geometry, veil: true }
}

/** Every adhesion as it hangs now: cords that split into roots, and films between them. */
export function adhesionGeometry(session: Session): AdhesionPart[] {
  return session.adhesions.flatMap(({ cords, veils }) => [
    ...cords.flatMap((cord) => cordParts(cord, session)),
    ...veils.flatMap((veil) => veilPart(veil, session) ?? []),
  ])
}
