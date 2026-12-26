import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { type ReactNode, Suspense, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Mesh,
  MeshPhysicalMaterial,
  Raycaster,
  ShaderMaterial,
  TubeGeometry,
  Vector3,
} from 'three'

import type { SceneLabel, Vec3 } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  type View,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import type { Contact, Currents, PadSite } from '../engine/currents'

const MODEL = '/thermal-ablation/body/v1/body.glb'
const DRACO = '/fluoroview/draco/'

/** Glass skin: clear in front of you, bright at the edge. */
function glass(colour: string, strength: number) {
  return new ShaderMaterial({
    uniforms: { uColour: { value: new Color(colour) }, uStrength: { value: strength } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
varying vec3 vNormal;
varying vec3 vEye;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalize(normalMatrix * normal);
  vEye = normalize(-p.xyz);
  gl_Position = projectionMatrix * p;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uColour;
uniform float uStrength;
varying vec3 vNormal;
varying vec3 vEye;
void main() {
  float edge = 1.0 - abs(dot(normalize(vNormal), normalize(vEye)));
  gl_FragColor = vec4(uColour, uStrength * (0.07 + 0.93 * pow(edge, 2.2)));
}`,
  })
}

function useBody() {
  const { nodes } = useGLTF(MODEL, DRACO) as unknown as { nodes: Record<string, Mesh> }
  const parts = useMemo(
    () => ({
      skin: glass('#9cc7e6', 0.55),
      lungs: glass('#e9b7ae', 0.42),
      heart: new MeshPhysicalMaterial({ color: '#b5423c', roughness: 0.42, clearcoat: 0.4 }),
      bones: new MeshPhysicalMaterial({
        color: '#e8dfcb',
        roughness: 0.6,
        transparent: true,
        opacity: 0.32,
        depthWrite: false,
      }),
      airways: new MeshPhysicalMaterial({ color: '#f3d3c4', roughness: 0.4, clearcoat: 0.5 }),
    }),
    [],
  )
  useEffect(() => () => Object.values(parts).forEach((m) => m.dispose()), [parts])
  return { nodes, parts }
}

function Body() {
  const { nodes, parts } = useBody()
  return (
    <group scale={1000}>
      {(['airways', 'heart', 'bones', 'lungs', 'skin'] as const).map((name, i) => (
        <mesh key={name} geometry={nodes[name].geometry} material={parts[name]} renderOrder={i} />
      ))}
    </group>
  )
}

/** Draws the ends of the paths together where only part of the pad still touches. */
function gather(line: number[], { middle, long }: PadSite, length: number, contact: number) {
  if (contact === 1) return line
  const out = line.slice()
  for (let i = 0; i < out.length; i += 3) {
    const d = [0, 1, 2].map((k) => line[i + k] - middle[k])
    const a = d[0] * long[0] + d[1] * long[1] + d[2] * long[2]
    const near = Math.min(1, Math.max(0, (380 - Math.hypot(...d)) / 300))
    const goal = length / 2 - contact * (length / 2 - a)
    const shift = (goal - a) * near * near * (3 - 2 * near)
    for (let k = 0; k < 3; k += 1) out[i + k] += long[k] * shift
  }
  return out
}

/** Paths of the current. It turns around 350,000 times a second, so the marks swing in place. */
function CurrentLines({ lines, on, still }: { lines: number[][]; on: boolean; still: boolean }) {
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uOn: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: AdditiveBlending,
        vertexShader: /* glsl */ `
attribute float along;
attribute float seed;
varying float vAlong;
varying float vSeed;
void main() {
  vAlong = along;
  vSeed = seed;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
uniform float uTime;
uniform float uOn;
varying float vAlong;
varying float vSeed;
void main() {
  float swing = 9.0 * sin(uTime * 2.6);
  float mark = fract((vAlong + swing) / 46.0 + vSeed);
  float dash = smoothstep(0.0, 0.12, mark) * (1.0 - smoothstep(0.42, 0.55, mark));
  vec3 c = mix(vec3(0.25, 0.62, 1.0), vec3(1.0, 0.86, 0.45), dash);
  gl_FragColor = vec4(c, uOn * (0.13 + 0.62 * dash));
}`,
      }),
    [],
  )
  const geometry = useMemo(() => {
    const position: number[] = []
    const along: number[] = []
    const seed: number[] = []
    lines.forEach((line, k) => {
      let s = 0
      for (let i = 3; i < line.length; i += 3) {
        const step = Math.hypot(
          line[i] - line[i - 3],
          line[i + 1] - line[i - 2],
          line[i + 2] - line[i - 1],
        )
        position.push(...line.slice(i - 3, i), ...line.slice(i, i + 3))
        along.push(s, s + step)
        seed.push((k * 0.37) % 1, (k * 0.37) % 1)
        s += step
      }
    })
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    g.setAttribute('along', new BufferAttribute(new Float32Array(along), 1))
    g.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 1))
    return g
  }, [lines])
  const mesh = useRef<import('three').LineSegments>(null)
  useEffect(() => () => geometry.dispose(), [geometry])
  useEffect(() => () => material.dispose(), [material])
  useEffect(() => invalidate(), [geometry, invalidate, on])
  useFrame((_, delta) => {
    const uniforms = (mesh.current?.material as ShaderMaterial | undefined)?.uniforms
    if (!uniforms) return
    const goal = on ? 1 : 0
    uniforms.uOn.value += (goal - uniforms.uOn.value) * Math.min(1, delta * 8)
    if (on && !still) uniforms.uTime.value += Math.min(delta, 0.05)
    if ((on && !still) || Math.abs(goal - uniforms.uOn.value) > 0.01) invalidate()
  })
  return (
    <lineSegments
      ref={mesh}
      geometry={geometry}
      material={material}
      renderOrder={12}
      frustumCulled={false}
    />
  )
}

/** Color of the pad by how dense the current is under it: cool when even, red when it burns. */
const RAMP = ['#2c6fae', '#5fb0c9', '#f1d27a', '#ef8a3c', '#d42a22'].map((c) => new Color(c))
export function padColour(density: number) {
  const t = Math.min(0.999, Math.max(0, Math.log2(Math.max(density, 0.5) / 0.5) / 4)) * 4
  return RAMP[Math.floor(t)].clone().lerp(RAMP[Math.floor(t) + 1], t % 1)
}

interface Place {
  at: Vector3
  normal: Vector3
}

/** The return pad, draped over the skin. The part that has come loose curls away. */
function Pad({
  site,
  size,
  density,
  contact,
}: {
  site: PadSite
  size: { length: number; width: number }
  density: number[][]
  contact: number
}) {
  const { nodes } = useBody()
  const geometry = useMemo(() => {
    const skin = new Mesh(nodes.skin.geometry)
    skin.scale.setScalar(1000)
    skin.updateMatrixWorld()
    const out = new Vector3(...site.out).normalize()
    const long = new Vector3(...site.long).normalize()
    const wide = new Vector3().crossVectors(out, long)
    const ray = new Raycaster()
    const [N, M] = [28, 20]
    const position: number[] = []
    const colour: number[] = []
    const index: number[] = []
    const loose = new Color('#c9d3da')
    // Walks over the skin from a point, a few millimeters at a time, so that the pad wraps around.
    const walk = (from: Place, way: Vector3, length: number): Place => {
      const at = from.at.clone()
      const normal = from.normal.clone()
      const steps = Math.max(1, Math.ceil(Math.abs(length) / 9))
      for (let k = 0; k < steps; k += 1) {
        const tangent = way.clone().addScaledVector(normal, -way.dot(normal)).normalize()
        at.addScaledVector(tangent, length / steps)
        ray.set(at.clone().addScaledVector(normal, 25), normal.clone().negate())
        const hit = ray.intersectObject(skin)[0]
        if (!hit?.face || hit.distance > 60) continue
        at.copy(hit.point)
        normal.lerp(hit.face.normal, 0.5).normalize()
      }
      return { at, normal }
    }
    ray.set(new Vector3(...site.middle).addScaledVector(out, 160), out.clone().negate())
    const start = ray.intersectObject(skin)[0]
    const middle: Place = {
      at: start ? start.point.clone() : new Vector3(...site.middle),
      normal: out.clone(),
    }
    const columns = Array.from({ length: M + 1 }, (_, j) =>
      walk(middle, wide, (j / M - 0.5) * size.width),
    )
    const rows = columns.map((column) => {
      const along: Place[] = []
      along[N / 2] = column
      for (let i = N / 2; i < N; i += 1) along[i + 1] = walk(along[i], long, size.length / N)
      for (let i = N / 2; i > 0; i -= 1) along[i - 1] = walk(along[i], long, -size.length / N)
      return along
    })
    for (let i = 0; i <= N; i += 1)
      for (let j = 0; j <= M; j += 1) {
        const a = (i / N - 0.5) * size.length
        const { normal } = rows[j][i]
        const p = rows[j][i].at.clone()
        // Share of the way from the touching end; the loose part lifts and rolls outward.
        const edge = (0.5 - contact) * size.length
        const free = Math.max(0, edge - a)
        p.addScaledVector(normal, 2.5 + 0.45 * free + 0.003 * free * free)
        p.addScaledVector(long, 0.0024 * free * free)
        position.push(p.x, p.y, p.z)
        const row =
          density[Math.min(density.length - 1, Math.round((i / N) * (density.length - 1)))]
        const value = row[Math.min(row.length - 1, Math.round((j / M) * (row.length - 1)))]
        const c = free > 0 ? loose : padColour(value)
        colour.push(c.r, c.g, c.b)
        if (i < N && j < M) {
          const k = i * (M + 1) + j
          index.push(k, k + M + 1, k + 1, k + 1, k + M + 1, k + M + 2)
        }
      }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }, [contact, density, nodes, site, size])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} renderOrder={6}>
      <meshPhysicalMaterial vertexColors side={DoubleSide} roughness={0.55} clearcoat={0.3} />
    </mesh>
  )
}

function Tube({ points, radius, colour }: { points: Vec3[]; radius: number; colour: string }) {
  const geometry = useMemo(
    () =>
      new TubeGeometry(
        new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
        points.length * 12,
        radius,
        12,
      ),
    [points, radius],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} renderOrder={7}>
      <meshPhysicalMaterial color={colour} roughness={0.35} metalness={0.2} clearcoat={0.5} />
    </mesh>
  )
}

/** A pulse generator on the left chest with its lead in the right ventricle. */
function Device({ can, lead }: { can: Vec3; lead: Vec3[] }) {
  const tip = lead[lead.length - 1]
  return (
    <group>
      <mesh position={can} rotation={[Math.PI / 2 - 0.25, 0, 0.35]} renderOrder={7}>
        <cylinderGeometry args={[27, 27, 9, 48]} />
        <meshPhysicalMaterial color="#8e9aa3" metalness={0.55} roughness={0.42} />
      </mesh>
      <Tube points={lead} radius={2.2} colour="#7fe3f2" />
      <mesh position={tip} renderOrder={8}>
        <sphereGeometry args={[4, 20, 14]} />
        <meshPhysicalMaterial color="#fff3c4" metalness={0.4} roughness={0.3} />
      </mesh>
    </group>
  )
}

/** The patient with a pad, seen through the skin. */
export function BodyScene({
  data,
  site,
  contact,
  on,
  device = false,
  view,
  frame,
  labels,
  label,
  fallback,
  still,
}: {
  data: Currents
  site: PadSite
  contact: Contact
  on: boolean
  device?: boolean
  view: View
  frame: { width: number; height: number }
  labels: SceneLabel[]
  label: string
  fallback: ReactNode
  still: boolean
}) {
  const lines = useMemo(
    () => site.lines.map((line) => gather(line, site, data.pad.length, Number(contact))),
    [contact, data, site],
  )
  return (
    <StageCanvas
      label={label}
      camera={{ position: [0, -160, 2600], fov: 24, near: 40, far: 9000 }}
      still={fallback}
    >
      <StudioLight />
      <ViewControls
        view={view}
        width={frame.width}
        height={frame.height}
        minDistance={300}
        maxDistance={5200}
        still={still}
      />
      <Suspense fallback={<StageLoading text="Loading the patient…" />}>
        <Body />
        <Pad
          site={site}
          size={data.pad}
          density={data.pad.density[contact]}
          contact={Number(contact)}
        />
        <CurrentLines lines={lines} on={on} still={still} />
        <mesh position={data.tumor} renderOrder={13}>
          <sphereGeometry args={[6, 24, 18]} />
          <meshBasicMaterial color="#fff0b8" depthTest={false} transparent opacity={on ? 1 : 0.7} />
        </mesh>
        {device && <Device can={data.can} lead={data.lead} />}
        <SceneLabels labels={labels} />
      </Suspense>
    </StageCanvas>
  )
}
