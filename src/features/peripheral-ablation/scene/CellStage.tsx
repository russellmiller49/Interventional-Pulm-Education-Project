'use client'

import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { BufferGeometry } from 'three'
import {
  AdditiveBlending,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StudioLight,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { type CellShow, cellState, iceFront, pulse, ramp } from './cells'

/** Repeatable scatter. */
const random = (seed: number) => {
  let a = seed * 2654435761
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LEFT = -72
const WIDE = 150
const vessel = new CatmullRomCurve3(
  [
    [8, 74, -8],
    [22, 46, -2],
    [12, 16, 6],
    [30, -12, 4],
    [22, -44, -4],
    [40, -74, -10],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
)
const VESSEL_RADIUS = 7.5

interface Body {
  at: Vector3
  radius: number
  seed: number
  x: number
}

/** Tumor cells packed around the capillary. */
function pack(): Body[] {
  const next = random(7)
  const near = vessel.getPoints(120)
  const out: Body[] = []
  const gap = 16.6
  for (let k = -1; k <= 1; k += 1)
    for (let j = -4; j <= 4; j += 1)
      for (let i = 0; i < 10; i += 1) {
        const at = new Vector3(
          LEFT + 11 + (i + (Math.abs(j) % 2) * 0.5 + (k & 1) * 0.3) * gap + (next() - 0.5) * 5,
          (j + (k & 1) * 0.45) * gap * 0.88 + (next() - 0.5) * 5,
          k * gap * 0.86 + (next() - 0.5) * 5,
        )
        const radius = 7.9 + next() * 1.9
        const seed = next()
        if (near.some((p) => p.distanceTo(at) < VESSEL_RADIUS + radius * 0.92)) continue
        out.push({ at, radius, seed, x: (at.x - LEFT) / WIDE })
      }
  return out
}

const CELL_VERTEX = /* glsl */ `
attribute vec4 aState;  // set, pores, frost, broken
attribute vec4 aMore;   // char, dry, seed, kind
varying vec4 vState;
varying vec4 vMore;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
float lump(vec3 p, float s) {
  return sin(p.x * 2.3 + s * 21.0) * sin(p.y * 2.7 + s * 13.0) + 0.7 * sin(p.z * 3.1 + p.x * 1.9 + s * 37.0);
}
float fine(vec3 p, float s) {
  return sin(p.x * 9.0 + s * 9.0) * sin(p.y * 11.0 + s * 5.0) * sin(p.z * 10.0 + s * 3.0);
}
float height(vec3 p) {
  float h = 1.0 + 0.055 * lump(p, aMore.z) + aMore.y * 0.09 * fine(p, aMore.z);
  h -= aState.w * 0.13 * max(0.0, fine(p * 0.6, aMore.z + 2.0) + 0.25);
  if (aMore.w > 1.5) h = 1.0 + 0.03 * lump(p, aMore.z);
  return h;
}
void main() {
  vec3 p = normalize(position);
  vec3 a = normalize(abs(p.y) < 0.9 ? cross(p, vec3(0.0, 1.0, 0.0)) : cross(p, vec3(1.0, 0.0, 0.0)));
  vec3 b = cross(p, a);
  float e = 0.04;
  vec3 c = p * height(p);
  vec3 u = normalize(p + a * e); u *= height(u);
  vec3 v = normalize(p + b * e); v *= height(v);
  vec3 n = normalize(cross(u - c, v - c));
  if (dot(n, p) < 0.0) n = -n;
  vec4 w = modelMatrix * instanceMatrix * vec4(c, 1.0);
  vWorld = w.xyz;
  vNormalW = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * n);
  vLocal = p;
  vState = aState;
  vMore = aMore;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const CELL_FRAGMENT = /* glsl */ `
precision highp float;
uniform float uGlow;
varying vec4 vState;
varying vec4 vMore;
varying vec3 vNormalW;
varying vec3 vWorld;
varying vec3 vLocal;
vec3 hash3(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453);
}
vec2 cellular(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  vec2 d = vec2(9.0);
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(float(x), float(y), float(z));
    vec3 r = g + hash3(i + g) - f;
    float l = length(r);
    if (l < d.x) d = vec2(l, d.x); else if (l < d.y) d.y = l;
  }
  return d;
}
void main() {
  vec3 n = normalize(vNormalW);
  vec3 v = normalize(cameraPosition - vWorld);
  float face = max(dot(n, v), 0.0);
  float rim = pow(1.0 - face, 2.2);
  vec3 key = normalize(vec3(-0.35, 0.8, 0.7));
  vec3 fill = normalize(vec3(0.8, -0.1, 0.5));
  float light = 0.42 + 0.72 * max(dot(n, key), 0.0) + 0.28 * max(dot(n, fill), 0.0);
  float spark = pow(max(dot(n, normalize(key + v)), 0.0), 60.0);

  float set = vState.x, pores = vState.y, frost = vState.z, broken = vState.w;
  float kind = vMore.w;
  vec2 grain = cellular(vLocal * 5.5 + vMore.z * 17.0);
  vec3 body = mix(vec3(0.93, 0.50, 0.52), vec3(0.80, 0.42, 0.62), vMore.z);
  body = mix(body, body * 0.82, smoothstep(0.25, 0.6, grain.x) * 0.5);
  float alpha = mix(0.40, 0.95, rim);
  // Lymphocytes: a large nucleus and a thin rim of cytoplasm.
  if (kind > 1.5) {
    float core = smoothstep(0.42, 0.66, face + 0.10 * (grain.x - 0.4));
    vec3 pale = kind < 2.5 ? vec3(0.55, 0.76, 0.98) : vec3(0.83, 0.76, 0.98);
    vec3 deep = kind < 2.5 ? vec3(0.13, 0.30, 0.68) : vec3(0.42, 0.28, 0.70);
    body = mix(pale, deep * (0.85 + 0.5 * grain.x), core * 0.9);
    alpha = 0.98;
  }

  // Coagulated protein: pale, opaque, granular.
  body = mix(body, mix(vec3(0.80, 0.72, 0.60), vec3(0.97, 0.93, 0.84), smoothstep(0.1, 0.6, grain.x)), set);
  alpha = mix(alpha, 0.97, set);
  body = mix(body, vec3(0.10, 0.065, 0.05) + 0.08 * grain.x, vMore.x);
  // Loss of water darkens a living cell.
  body = mix(body, body * vec3(0.80, 0.66, 0.74), vMore.y * (1.0 - set));
  // Ice inside.
  float shard = smoothstep(0.10, 0.0, grain.y - grain.x);
  body = mix(body, mix(vec3(0.72, 0.88, 0.98), vec3(1.0), shard), frost * 0.8);
  alpha = mix(alpha, 0.92, frost);
  // Torn membrane.
  vec2 tear = cellular(vLocal * 2.1 + vMore.z * 9.0);
  float gone = smoothstep(0.0, 0.07, broken * 0.62 - tear.x) * step(0.02, broken);
  float lipped = (1.0 - smoothstep(0.0, 0.10, abs(broken * 0.62 - tear.x))) * step(0.02, broken);
  body = mix(body, vec3(0.86, 0.62, 0.72), lipped * 0.7);
  alpha = max(alpha * (1.0 - broken * 0.2), lipped * 0.8) * (1.0 - gone * 0.97);

  vec3 color = body * light + vec3(1.0, 0.95, 0.92) * spark * mix(0.55, 0.12, set) + rim * vec3(0.55, 0.42, 0.50) * (1.0 - set) * 0.55;
  // Pores: dark openings with a bright lip.
  if (pores > 0.01) {
    vec2 hole = cellular(vLocal * 3.6 + vMore.z * 31.0);
    float r = 0.27 * pores;
    float open = 1.0 - smoothstep(r - 0.05, r, hole.x);
    float lip = (1.0 - smoothstep(0.0, 0.07, abs(hole.x - r - 0.03))) * step(0.05, pores);
    color = mix(color, vec3(0.13, 0.03, 0.13), open);
    color += vec3(1.0, 0.86, 0.45) * lip * (0.38 + uGlow);
    alpha = max(alpha, max(open, lip) * 0.95);
  }
  color += vec3(0.55, 0.40, 0.95) * uGlow * rim;
  gl_FragColor = vec4(pow(color, vec3(1.18)), alpha);
  #include <colorspace_fragment>
}
`

const zero = new Matrix4().makeScale(0, 0, 0)
const turn = new Quaternion()
const matrix = new Matrix4()
const place = new Vector3()
const size = new Vector3()
const axis = new Vector3()

function makeInstanced(count: number) {
  const geometry = new IcosahedronGeometry(1, 11)
  const state = new InstancedBufferAttribute(new Float32Array(count * 4), 4)
  const more = new InstancedBufferAttribute(new Float32Array(count * 4), 4)
  geometry.setAttribute('aState', state)
  geometry.setAttribute('aMore', more)
  const material = new ShaderMaterial({
    vertexShader: CELL_VERTEX,
    fragmentShader: CELL_FRAGMENT,
    transparent: true,
    uniforms: { uGlow: { value: 0 } },
  })
  const mesh = new InstancedMesh(geometry, material, count)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return { mesh, state, more, material }
}

function spots(count: number, radius: number, color: string, rough = 0.35) {
  const mesh = new InstancedMesh(
    new SphereGeometry(radius, 14, 10),
    new MeshStandardMaterial({ color, roughness: rough, metalness: 0.05 }),
    count,
  )
  mesh.frustumCulled = false
  return mesh
}

/** Dendritic cell: a small body with long, branching, tapered arms. */
function dendritic(seed: number) {
  const next = random(seed)
  const arm = (points: Vector3[], from: number, to: number) => {
    const curve = new CatmullRomCurve3(points)
    const shape = new TubeGeometry(curve, 26, 1, 9)
    const at = shape.attributes.position
    const middle = new Vector3()
    for (let i = 0; i < at.count; i += 1) {
      const s = Math.floor(i / 10) / 26
      curve.getPointAt(s, middle)
      const r = from + (to - from) * Math.pow(s, 0.7) + 0.12 * Math.sin(s * 19 + seed)
      place.fromBufferAttribute(at, i).sub(middle).multiplyScalar(r).add(middle)
      at.setXYZ(i, place.x, place.y, place.z)
    }
    return shape
  }
  const parts: BufferGeometry[] = []
  const body = new SphereGeometry(3.1, 36, 26)
  const skin = body.attributes.position
  for (let i = 0; i < skin.count; i += 1) {
    place.fromBufferAttribute(skin, i)
    const h =
      1 +
      0.13 * Math.sin(place.x * 1.1 + seed) * Math.sin(place.y * 1.3) +
      0.1 * Math.sin(place.z * 1.7 + place.x)
    skin.setXYZ(i, place.x * h, place.y * h, place.z * h)
  }
  parts.push(body)
  const count = 15
  for (let i = 0; i < count; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / count
    const a = i * 2.39996 + next()
    const flat = Math.sqrt(1 - y * y)
    const way = new Vector3(Math.cos(a) * flat, y, Math.sin(a) * flat * 0.7).normalize()
    const long = 8 + next() * 7
    const bend = () =>
      new Vector3(next() - 0.5, next() - 0.5, next() - 0.5).multiplyScalar(long * 0.36)
    const at = (s: number) => way.clone().multiplyScalar(1.8 + long * s)
    const half = at(0.5).add(bend())
    const tip = at(1).add(bend())
    parts.push(arm([at(0), at(0.24), half, tip], 1.25, 0.2))
    for (let k = 0; k < 2; k += 1) {
      const fork = tip.clone().sub(half).multiplyScalar(0.7).add(bend()).add(half)
      parts.push(
        arm([half, half.clone().lerp(fork, 0.5).add(bend().multiplyScalar(0.2)), fork], 0.62, 0.14),
      )
    }
  }
  for (const part of parts) {
    part.deleteAttribute('uv')
    part.deleteAttribute('normal')
  }
  const shape = mergeVertices(mergeGeometries(parts), 1e-3)
  for (const part of parts) part.dispose()
  shape.computeVertexNormals()
  return shape
}

/** Six-sided needle of ice. */
function crystal() {
  const shape = new CylinderGeometry(0.001, 1, 4, 6, 1, true)
  const other = shape.clone().rotateX(Math.PI)
  return mergeGeometries([shape.translate(0, 2, 0), other.translate(0, -2, 0)])
}

function water() {
  const paint = (g: BufferGeometry, color: string) => {
    const c = new Color(color)
    const n = g.attributes.position.count
    g.setAttribute(
      'color',
      new Float32BufferAttribute(
        Array.from({ length: n }, () => c.toArray()).flat() as number[],
        3,
      ),
    )
    return g
  }
  return mergeGeometries([
    paint(new SphereGeometry(1.05, 14, 10), '#e2574c'),
    paint(new SphereGeometry(0.66, 12, 8).translate(0.92, 0.72, 0), '#f4f6f8'),
    paint(new SphereGeometry(0.66, 12, 8).translate(-0.92, 0.72, 0), '#f4f6f8'),
  ])
}

/** Points between the cells. */
function gaps(bodies: Body[], count: number, seed: number, room = 0.98) {
  const next = random(seed)
  const out: Vector3[] = []
  while (out.length < count) {
    const p = new Vector3(LEFT + 4 + next() * (WIDE - 6), (next() - 0.5) * 128, -8 + next() * 34)
    if (bodies.every(({ at, radius }) => at.distanceTo(p) > radius * room)) out.push(p)
  }
  return out
}

export interface CellStageProps {
  show: CellShow
  /** 0-1 through the treatment. */
  t: number
  /** Immune response, 0-4: how much of it has been drawn. */
  step?: number
  labels?: SceneLabel[]
  label: string
}

function Tissue({ show, t: now, step = 0 }: CellStageProps) {
  const t = Math.max(0, Math.min(1, now))
  const { camera, invalidate } = useThree()
  const world = useMemo(() => {
    const bodies = pack()
    const after = show === 'after'
    const next = random(23)
    const cells = makeInstanced(bodies.length)
    const nuclei = new InstancedMesh(
      new IcosahedronGeometry(1, 5),
      new MeshStandardMaterial({ color: '#6b3f8e', roughness: 0.5 }),
      bodies.length,
    )
    nuclei.frustumCulled = false
    nuclei.renderOrder = 1
    const scraps = spots(bodies.length * 6, 1, '#c98aa8')
    const wall = new TubeGeometry(vessel, 140, VESSEL_RADIUS, 28)
    const capillary = new MeshPhysicalMaterial({
      color: '#e0787c',
      transparent: true,
      opacity: 0.34,
      roughness: 0.25,
      side: DoubleSide,
      depthWrite: false,
      clearcoat: 0.6,
    })
    const disc = new LatheGeometry(
      [
        [0, 0.42],
        [1.2, 0.5],
        [2.4, 0.98],
        [3.3, 1.06],
        [3.9, 0.6],
        [4.05, 0],
        [3.9, -0.6],
        [3.3, -1.06],
        [2.4, -0.98],
        [1.2, -0.5],
        [0, -0.42],
      ].map(([x, y]) => new Vector2(x, y)),
      24,
    )
    disc.computeVertexNormals()
    const red = new InstancedMesh(
      disc,
      new MeshStandardMaterial({ color: '#c2202a', roughness: 0.4, side: DoubleSide }),
      44,
    )
    red.frustumCulled = false
    const fibers = mergeGeometries(
      Array.from({ length: 34 }, () => {
        const y = (next() - 0.5) * 130
        const z = -26 + next() * 34
        const tilt = (next() - 0.5) * 50
        const curve = new CatmullRomCurve3(
          [0, 0.25, 0.5, 0.75, 1].map(
            (s) =>
              new Vector3(
                LEFT + 2 + s * (WIDE + 10),
                y + tilt * s + (next() - 0.5) * 12,
                z + (next() - 0.5) * 8,
              ),
          ),
        )
        return new TubeGeometry(curve, 48, 0.32 + next() * 0.34, 6)
      }),
    )
    const ions = [spots(110, 0.85, '#f6c445'), spots(110, 1.05, '#58c4c0')]
    const drops = new InstancedMesh(
      water(),
      new MeshStandardMaterial({ vertexColors: true, roughness: 0.3 }),
      190,
    )
    drops.frustumCulled = false
    const ice = new InstancedMesh(
      crystal(),
      new MeshPhysicalMaterial({
        color: '#d9f1ff',
        transparent: true,
        opacity: 0.72,
        roughness: 0.08,
        flatShading: true,
        side: DoubleSide,
        emissive: '#5aa6d8',
        emissiveIntensity: 0.18,
      }),
      340,
    )
    ice.frustumCulled = false
    ice.renderOrder = 4
    const lines = mergeGeometries(
      Array.from({ length: 13 }, (_, i) => {
        const y = (i - 6) * 9.5
        return new TubeGeometry(
          new CatmullRomCurve3(
            [0, 0.3, 0.65, 1].map(
              (s) =>
                new Vector3(LEFT + s * WIDE * 0.97, y * (1 + s * 0.4), 10 + 6 * Math.sin(i * 2)),
            ),
          ),
          40,
          0.42,
          6,
        )
      }),
    )
    const guests = makeInstanced(after ? 90 : 1)
    const sentinels = after ? [3, 8, 14].map(dendritic) : []
    const antigen = spots(after ? 150 : 1, 0.8, '#f5b63d')
    return {
      after,
      bodies,
      cells,
      nuclei,
      scraps,
      wall,
      capillary,
      red,
      fibers,
      ions,
      drops,
      ice,
      lines,
      guests,
      sentinels,
      antigen,
      between: gaps(bodies, 340, 5),
      spins: Array.from({ length: 340 }, () => ({
        way: new Vector3(next() - 0.3, next() - 0.5, next() - 0.5).normalize(),
        size: 0.55 + next() * 0.8,
        phase: next() * 6.28,
      })),
    }
  }, [show])

  useEffect(
    () => () => {
      for (const { mesh, material } of [world.cells, world.guests]) {
        mesh.geometry.dispose()
        material.dispose()
        mesh.dispose()
      }
      for (const mesh of [
        world.nuclei,
        world.scraps,
        world.red,
        ...world.ions,
        world.drops,
        world.ice,
        world.antigen,
      ]) {
        mesh.geometry.dispose()
        ;(mesh.material as MeshStandardMaterial).dispose()
        mesh.dispose()
      }
      for (const shape of world.sentinels) shape.dispose()
      world.wall.dispose()
      world.capillary.dispose()
      world.fibers.dispose()
      world.lines.dispose()
    },
    [world],
  )

  const order = useRef<number[]>([])
  const glow = useRef<ShaderMaterial>(null)
  const heat = useRef<ShaderMaterial>(null)

  useFrame(() => {
    const { bodies, cells, nuclei, scraps, red, ions, drops, ice, between, spins, capillary } =
      world
    // Far cells first, because the membranes are see-through.
    if (order.current.length !== bodies.length) order.current = bodies.map((_, i) => i)
    order.current.sort(
      (a, b) =>
        bodies[b].at.distanceToSquared(camera.position) -
        bodies[a].at.distanceToSquared(camera.position),
    )
    order.current.forEach((n, slot) => {
      const { at, radius, seed, x } = bodies[n]
      const s = cellState(show, x, seed, t)
      const r = radius * s.size
      matrix.compose(
        at,
        turn.setFromAxisAngle(axis.set(0.3, 1, 0.2).normalize(), seed * 6.28),
        size.setScalar(r),
      )
      cells.mesh.setMatrixAt(slot, matrix)
      cells.state.setXYZW(slot, s.set, s.pores, s.frost, s.broken)
      cells.more.setXYZW(slot, s.char, s.dry, seed, 0)
      const core =
        r *
        (0.44 - 0.12 * Math.max(s.set, s.broken) - 0.06 * s.dry) *
        (s.char > 0.5 ? 0.01 : 1) *
        (show === 'cryo' ? 1 - 0.55 * s.broken : 1)
      matrix.compose(
        place.copy(at).add(axis.set(seed - 0.5, 0.4 - seed * 0.6, 0.1).multiplyScalar(r * 0.3)),
        turn,
        size.setScalar(core),
      )
      nuclei.setMatrixAt(slot, matrix)
      // Fragments bud off a dying cell and drift a little.
      for (let k = 0; k < 6; k += 1) {
        const a = seed * 40 + k * 1.05
        const out =
          (show === 'pef' || show === 'after') && s.broken > 0.25 ? (s.broken - 0.25) / 0.75 : 0
        const d = r * (0.95 + 0.42 * out + 0.12 * Math.sin(k * 3 + seed * 9))
        matrix.compose(
          place
            .set(Math.cos(a) * Math.cos(k), Math.sin(a), Math.sin(k * 1.7))
            .normalize()
            .multiplyScalar(d)
            .add(at),
          turn,
          size.setScalar(out * (1 + 0.5 * Math.sin(k * 2.2 + seed * 20)) * 1.35),
        )
        scraps.setMatrixAt(slot * 6 + k, matrix)
      }
    })
    // eslint-disable-next-line react-hooks/immutability -- three.js attribute
    cells.state.needsUpdate = true
    cells.more.needsUpdate = true
    cells.material.uniforms.uGlow.value = show === 'pef' ? pulse(t) : 0
    for (const mesh of [cells.mesh, nuclei, scraps]) mesh.instanceMatrix.needsUpdate = true

    // Blood flows until heat or two freezes have clotted the capillary.
    const clot =
      show === 'rfa'
        ? ramp(0.72, 0.9, t)
        : show === 'mwa'
          ? ramp(0.5, 0.68, t)
          : show === 'cryo'
            ? ramp(0.38, 0.5, t)
            : 0
    const travel =
      show === 'rfa'
        ? Math.min(t, 0.82)
        : show === 'mwa'
          ? Math.min(t, 0.6)
          : show === 'cryo'
            ? Math.min(t, 0.42)
            : t
    for (let i = 0; i < 44; i += 1) {
      const s = (i / 44 + travel * 1.5) % 1
      const p = vessel.getPointAt(s)
      const along = vessel.getTangentAt(s)
      const w = i * 2.4
      place.set(Math.cos(w), 0.2 * Math.sin(w), Math.sin(w)).multiplyScalar(2.6)
      turn
        .setFromUnitVectors(axis.set(0, 1, 0), along)
        .multiply(
          new Quaternion().setFromAxisAngle(axis.set(1, 0, 0.4).normalize(), w + travel * 9),
        )
      matrix.compose(p.add(place), turn, size.setScalar(0.98 + 0.1 * clot))
      red.setMatrixAt(i, matrix)
    }
    red.instanceMatrix.needsUpdate = true
    ;(red.material as MeshStandardMaterial).color
      .set('#c2202a')
      .lerp(new Color(show === 'cryo' ? '#5c0f1c' : '#4d2119'), clot)
    capillary.color.set('#e0787c').lerp(new Color(show === 'cryo' ? '#8c3a4c' : '#cdb49a'), clot)
    capillary.opacity = 0.34 + 0.34 * clot

    ions.forEach((mesh, kind) => {
      for (let i = 0; i < 110; i += 1) {
        const p = between[i + kind * 110]
        const near = Math.exp(-(p.x - LEFT) / 58)
        const swing =
          5.2 *
          near *
          Math.sin(t * 260 + (kind ? Math.PI : 0)) *
          ramp(0, 0.04, t) *
          (1 - ramp(0.96, 1, t))
        matrix.compose(place.set(p.x + swing, p.y, p.z), turn.identity(), size.setScalar(1))
        mesh.setMatrixAt(i, show === 'rfa' ? matrix : zero)
      }
      mesh.instanceMatrix.needsUpdate = true
    })
    for (let i = 0; i < 190; i += 1) {
      const { phase, way } = spins[i]
      const on = ramp(0, 0.04, t) * (1 - ramp(0.96, 1, t))
      turn.setFromAxisAngle(way, phase + on * 1.5 * Math.sin(t * 300 + phase * 0.2))
      matrix.compose(between[i], turn, size.setScalar(1.25))
      drops.setMatrixAt(i, show === 'mwa' ? matrix : zero)
    }
    drops.instanceMatrix.needsUpdate = true
    const front = show === 'cryo' ? iceFront(t) : 0
    for (let i = 0; i < 340; i += 1) {
      const p = between[i]
      const x = (p.x - LEFT) / WIDE
      const grown = front > 0 ? ramp(x - 0.02, x + 0.13, front) : 0
      const { way, size: big } = spins[i]
      turn.setFromUnitVectors(axis.set(0, 1, 0), way)
      const wide = 1.05 * big * grown
      matrix.compose(p, turn, size.set(wide, big * 2.3 * grown, wide))
      ice.setMatrixAt(i, grown > 0.01 ? matrix : zero)
    }
    ice.instanceMatrix.needsUpdate = true

    if (world.after) guest(world, step, t)
    if (glow.current) glow.current.uniforms.uOn.value = show === 'pef' ? pulse(t) : 0
    if (heat.current)
      heat.current.uniforms.uOn.value =
        show === 'rfa' || show === 'mwa' ? ramp(0.02, 0.2, t) * (1 - 0.55 * ramp(0.94, 1, t)) : 0
  })
  useEffect(() => invalidate(), [invalidate, show, step, t])

  return (
    <group>
      <primitive object={world.cells.mesh} />
      <primitive object={world.nuclei} />
      <primitive object={world.scraps} />
      <primitive object={world.red} />
      <mesh geometry={world.wall} material={world.capillary} renderOrder={2} />
      <mesh geometry={world.fibers}>
        <meshStandardMaterial color="#efe3cf" roughness={0.6} />
      </mesh>
      {world.ions.map((mesh) => (
        <primitive key={mesh.uuid} object={mesh} />
      ))}
      <primitive object={world.drops} />
      <primitive object={world.ice} />
      <primitive object={world.guests.mesh} visible={world.after} />
      <primitive object={world.antigen} visible={world.after} />
      {world.sentinels.map((shape, i) => {
        // They reach the antigen from the living side.
        const come = step > 1 ? 1 : step === 1 ? ramp(0.1 * i, 0.6 + 0.12 * i, t) : 0
        const [x, y, z] = POSTS[i]
        return (
          <mesh
            key={shape.uuid}
            geometry={shape}
            visible={come > 0}
            position={[x + (1 - come) * 46, y + (1 - come) * 10, z]}
            rotation={[0, 0, (1 - come) * 0.7]}
            scale={Math.min(1, come * 2.5) * 0.92}
          >
            <meshPhysicalMaterial
              color="#5fbf95"
              roughness={0.42}
              clearcoat={0.35}
              clearcoatRoughness={0.5}
            />
          </mesh>
        )
      })}
      {show === 'pef' && (
        <mesh geometry={world.lines} renderOrder={6}>
          <shaderMaterial
            ref={glow}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            uniforms={{ uOn: { value: 0 } }}
            vertexShader="varying float vX; void main(){ vX = (position.x + 72.0) / 150.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
            fragmentShader="uniform float uOn; varying float vX; void main(){ gl_FragColor = vec4(vec3(0.75, 0.55, 1.0) * uOn * (1.0 - 0.75 * vX), uOn); }"
          />
        </mesh>
      )}
      {(show === 'rfa' || show === 'mwa') && (
        <mesh position={[0, 0, -30]} renderOrder={0}>
          <planeGeometry args={[260, 190]} />
          <shaderMaterial
            ref={heat}
            transparent
            depthWrite={false}
            blending={AdditiveBlending}
            uniforms={{ uOn: { value: 0 }, uFar: { value: show === 'rfa' ? 34 : 95 } }}
            vertexShader="varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }"
            fragmentShader="uniform float uOn; uniform float uFar; varying vec2 vP; void main(){ float d = max(0.0, vP.x + 72.0); float g = exp(-d / uFar) * (1.0 - smoothstep(40.0, 95.0, abs(vP.y))) * uOn; gl_FragColor = vec4(vec3(1.0, 0.36, 0.08) * g, g); }"
          />
        </mesh>
      )}
      {show !== 'after' && <Applicator show={show} t={t} />}
    </group>
  )
}

/** Where dendritic cells settle. */
const POSTS: [number, number, number][] = [
  [-20, 12, 22],
  [-46, -14, 22],
  [-14, -36, 20],
]

/** Immune cells and tumor antigen, days after treatment. */
function guest(
  world: { guests: ReturnType<typeof makeInstanced>; antigen: InstancedMesh; bodies: Body[] },
  step: number,
  t: number,
) {
  const { guests, antigen, bodies } = world
  const next = random(91)
  const grow = (at: number) => (step > at ? 1 : step === at ? ramp(0, 0.7, t) : 0)
  const dead = bodies.filter(({ x }) => x < 0.5)
  for (let i = 0; i < 150; i += 1) {
    const from = dead[i % dead.length].at
    const drift = grow(0) * (5 + next() * 15)
    place.set(
      from.x + (next() - 0.2) * drift * 1.6,
      from.y + (next() - 0.5) * drift * 1.6,
      from.z + 6 + next() * drift,
    )
    matrix.compose(place, turn.identity(), size.setScalar(grow(0) * (0.7 + next() * 0.8)))
    antigen.setMatrixAt(i, matrix)
  }
  antigen.instanceMatrix.needsUpdate = true
  const put = (slot: number, at: Vector3, radius: number, kind: number, seed: number) => {
    matrix.compose(
      at,
      turn.setFromAxisAngle(axis.set(0.2, 1, 0.4).normalize(), seed * 6.28),
      size.setScalar(Math.max(radius, 0.0001)),
    )
    guests.mesh.setMatrixAt(slot, matrix)
    guests.state.setXYZW(slot, 0, 0, 0, 0)
    guests.more.setXYZW(slot, 0, 0, seed, kind)
  }
  let slot = 0
  // A follicle of lymphocytes beside the capillary, paler in its middle.
  for (let i = 0; i < 52; i += 1) {
    const y = 1 - (2 * (i + 0.5)) / 52
    const a = i * 2.39996
    const shell = 5 + 12.5 * Math.cbrt((i * 0.618) % 1)
    const s = Math.sqrt(1 - y * y)
    place.set(52 + s * Math.cos(a) * shell, 27 + y * shell, 28 + s * Math.sin(a) * shell * 0.5)
    put(
      slot,
      place.clone(),
      3.4 * grow(2) * Math.min(1, 0.3 + shell / 9),
      shell < 11 ? 3 : 2,
      (i * 0.37) % 1,
    )
    slot += 1
  }
  // T cells leave the blood and spread among the tumor cells.
  while (slot < 90) {
    const i = slot - 52
    const from = vessel.getPointAt(0.12 + ((i * 0.618) % 1) * 0.76)
    const out = grow(3)
    const side = i % 3 === 0 ? 1 : -1
    place.set(
      from.x + side * (8 + 34 * out * next()),
      from.y + (next() - 0.5) * 20 * out,
      from.z + 8 + 14 * out,
    )
    put(slot, place.clone(), 3.5 * Math.min(1, out * 3), 2, next())
    slot += 1
  }
  guests.state.needsUpdate = true
  guests.more.needsUpdate = true
  guests.mesh.instanceMatrix.needsUpdate = true
}

const SKIN: Record<Exclude<CellShow, 'after'>, { color: string; metal: number; rough: number }> = {
  rfa: { color: '#ced5db', metal: 0.95, rough: 0.28 },
  mwa: { color: '#f3efe4', metal: 0, rough: 0.35 },
  cryo: { color: '#ccd6de', metal: 0.95, rough: 0.22 },
  pef: { color: '#e3bd66', metal: 0.95, rough: 0.26 },
}

/** The side of the applicator, seen from as close as the cells: a gently curved wall. */
function Applicator({ show, t }: { show: Exclude<CellShow, 'after'>; t: number }) {
  const { color, metal, rough } = SKIN[show]
  const char = show === 'rfa' ? ramp(0.78, 0.98, t) : 0
  const frost = show === 'cryo' ? ramp(0.02, 0.1, iceFront(t)) : 0
  const paint = useMemo(
    () =>
      new Color(color)
        .lerp(new Color('#20150f'), char * 0.75)
        .lerp(new Color('#f2fbff'), frost * 0.7),
    [char, color, frost],
  )
  return (
    <mesh position={[LEFT - 158, 0, 0]}>
      <cylinderGeometry args={[156, 156, 200, 160, 1, false, 0.9, 1.4]} />
      <meshStandardMaterial
        color={paint}
        metalness={metal * (1 - Math.max(char, frost) * 0.8)}
        roughness={rough + 0.5 * Math.max(char, frost)}
        side={DoubleSide}
      />
    </mesh>
  )
}

/** Names what has arrived so far. */
const afterLabels = (step: number): SceneLabel[] => [
  { text: 'Dead tumor', at: [-62, -44, 8], dx: 10, dy: 26 },
  { text: 'Living tumor', at: [56, -30, 10], dx: -14, dy: 34 },
  ...(step === 0
    ? [{ text: 'Antigen', at: [-34, -8, 24] as [number, number, number], dx: 30, dy: 26 }]
    : []),
  ...(step === 1
    ? [{ text: 'Dendritic cell', at: [-20, 12, 26] as [number, number, number], dx: 44, dy: -22 }]
    : []),
  ...(step === 2
    ? [{ text: 'Lymphoid follicle', at: [52, 27, 38] as [number, number, number], dx: -30, dy: 74 }]
    : []),
  ...(step === 3
    ? [{ text: 'T cell', at: [14, -20, 24] as [number, number, number], dx: -44, dy: 30 }]
    : []),
]

const LABELS: SceneLabel[] = [
  { text: 'Applicator', at: [-76, -30, 0], dx: 6, dy: 44 },
  { text: 'Tumor cell', at: [-28, -38, 20], dx: -26, dy: 40 },
  { text: 'Capillary', at: [26, -34, 8], dx: 30, dy: 42 },
  { text: 'Collagen', at: [52, 30, 12], dx: -18, dy: -34 },
]

/** Tumor cells, stroma and a capillary beside the applicator. */
export function CellStage(props: CellStageProps) {
  const still = useReducedMotion()
  const view = useMemo(
    () => ({
      position: [0.1, 0.12, 1] as [number, number, number],
      target: [0, 0, 0] as [number, number, number],
    }),
    [],
  )
  return (
    <StageCanvas
      label={props.label}
      className="!absolute inset-0"
      camera={{ position: [10, 20, 260], fov: 30, near: 20, far: 1200 }}
      exposure={0.95}
      still={
        <p className="grid h-full place-items-center p-8 text-center text-sm text-slate-300">
          The 3D view needs WebGL, which this browser has turned off. The text describes each step.
        </p>
      }
    >
      <StudioLight />
      <ViewControls
        view={view}
        width={158}
        height={112}
        still={still}
        minDistance={110}
        maxDistance={460}
      />
      <Tissue key={props.show} {...props} />
      <SceneLabels
        labels={props.labels ?? (props.show === 'after' ? afterLabels(props.step ?? 0) : LABELS)}
      />
    </StageCanvas>
  )
}
