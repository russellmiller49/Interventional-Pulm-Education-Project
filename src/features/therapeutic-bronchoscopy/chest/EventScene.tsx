import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, Suspense, useEffect, useMemo, useRef } from 'react'
import {
  BackSide,
  type BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import {
  StageCanvas,
  StageLoading,
  StudioLight,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { NOISE } from '../airway/material'
import type { EventId } from '../content/aftercare'
import { fbm } from '../tissue/noise'

const MODEL = '/anatomy-models/v2/thoracic-anatomy-2.glb'
const DRACO = '/fluoroview/draco/'
type P3 = [number, number, number]

const LOBES = [
  'right-upper-lobe',
  'right-middle-lobe',
  'right-lower-lobe',
  'left-upper-lobe',
  'left-lower-lobe',
]
const HEART = ['heart', 'pulmonary-venous-system', 'aorta', 'arteries']
const CLOT: P3 = [-0.036, -0.179, 0.158]

type Uniforms = ReturnType<typeof makeUniforms>
const makeUniforms = () => ({
  /** Air in the left pleura, overfilling, clot on the right, gas in the vessels: 0 to 1. */
  uEvent: { value: [0, 0, 0, 0] },
})

const MOVE = /* glsl */ `
uniform float uEvent[4];
vec3 disturb(vec3 p, float part) {
  float tension = uEvent[0];
  float full = uEvent[1];
  vec3 root = vec3(0.036, -0.2, 0.147);
  if (part > 0.5 && part < 1.5) {
    // The left lung shrinks to a stump at its root.
    vec3 q = p - root;
    p = mix(p, root + q * (0.40 + 0.08 * smoothstep(0.1, 0.02, length(q))), tension);
  }
  // The heart, the airway and the right lung are pushed to the patient's right.
  float middle = smoothstep(-0.44, -0.24, p.y) * (1.0 - smoothstep(-0.13, -0.045, p.y));
  float yield_ = part > 1.5 && part < 2.5 ? smoothstep(-0.15, -0.02, p.x) : 1.0;
  p.x -= 0.021 * tension * middle * yield_;
  if (part < 2.5 && part > 0.5) {
    // Overfilled lungs spread down and outward and meet in front of the heart.
    vec3 c = vec3(part < 1.5 ? 0.05 : -0.075, -0.17, 0.15);
    p = c + (p - c) * (1.0 + full * vec3(0.10, 0.11, 0.09));
  }
  if (part > 3.5) p = mix(p, vec3(0.008, -0.24, 0.2) + (p - vec3(0.008, -0.24, 0.2)) * vec3(0.74, 0.92, 0.85), full);
  return p;
}
`

const partOf = (name: string) =>
  name.startsWith('left')
    ? 1
    : name.startsWith('right')
      ? 2
      : name === 'heart' || name === 'pulmonary-venous-system'
        ? 4
        : 3

function dress(material: MeshPhysicalMaterial, uniforms: Uniforms, name: string) {
  const part = partOf(name)
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${MOVE}varying vec3 vRest;`)
      .replace(
        '#include <begin_vertex>',
        `vRest = position;\nvec3 transformed = disturb(position, ${part.toFixed(1)});`,
      )
    if (part > 2) return
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}uniform float uEvent[4];\nvarying vec3 vRest;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         ${
           part === 1
             ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.24, 0.27), uEvent[0] * 0.7);\n diffuseColor.a = mix(diffuseColor.a, 0.82, uEvent[0]);'
             : 'float airless = uEvent[2] * (0.55 + 0.6 * fbm(vRest * 60.0));\n diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.40, 0.20, 0.30), clamp(airless, 0.0, 1.0) * 0.8);\n diffuseColor.a = mix(diffuseColor.a, 0.6, uEvent[2]);'
         }
         diffuseColor.a *= 1.0 - 0.45 * uEvent[3];`,
      )
  }
  material.customProgramCacheKey = () => `event-${part}`
  return material
}

const curve = (points: P3[]) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
const toHeart: P3[] = [
  [0.02, -0.189, 0.153],
  [0.028, -0.191, 0.165],
  [0.012, -0.213, 0.17],
  [0.02, -0.234, 0.19],
  [0.03, -0.25, 0.206],
  [0.008, -0.225, 0.198],
  [-0.007, -0.203, 0.19],
  [-0.017, -0.175, 0.188],
  [-0.012, -0.147, 0.181],
]
const gasPaths = [
  curve([
    ...toHeart,
    [-0.012, -0.127, 0.18],
    [-0.021, -0.11, 0.18],
    [-0.026, -0.085, 0.177],
    [-0.029, -0.045, 0.171],
  ]),
  curve([
    ...toHeart,
    [-0.003, -0.13, 0.177],
    [-0.001, -0.108, 0.172],
    [0.005, -0.08, 0.168],
    [0.011, -0.045, 0.165],
  ]),
]
const BUBBLES = 130

function Bubbles({ level, still }: { level: RefObject<number[]>; still: boolean }) {
  const mesh = useRef<InstancedMesh>(null)
  const clock = useRef(0)
  const matrix = useMemo(() => new Matrix4(), [])
  const point = useMemo(() => new Vector3(), [])
  useFrame((_, dt) => {
    if (!mesh.current) return
    const gas = level.current[3]
    mesh.current.visible = gas > 0.02
    if (!mesh.current.visible) return
    if (!still) clock.current += Math.min(dt, 0.05)
    const count = Math.round(BUBBLES * gas)
    for (let i = 0; i < BUBBLES; i += 1) {
      const t = (((i * 0.61803) % 1) + clock.current * 0.12) % 1
      const p = gasPaths[i % 2].getPointAt(t, point)
      const wide = t > 0.12 && t < 0.42 ? 13 : 4
      const wobble = Math.sin(clock.current * 3 + i)
      const size = i < count ? 0.0013 + 0.0015 * (((i * 13) % 17) / 17) : 0
      mesh.current.setMatrixAt(
        i,
        matrix
          .makeScale(size, size, size)
          .setPosition(
            p.x + ((((i * 7) % 11) / 11 - 0.5) * wide + wobble * 0.4) / 1000,
            p.y + ((((i * 5) % 13) / 13 - 0.5) * wide) / 1000,
            p.z + ((((i * 3) % 7) / 7 - 0.5) * wide) / 1000,
          ),
      )
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, BUBBLES]}
      frustumCulled={false}
      renderOrder={9}
    >
      <sphereGeometry args={[1, 16, 12]} />
      <meshPhysicalMaterial
        color="#e8fbff"
        emissive="#9be8ff"
        emissiveIntensity={0.75}
        roughness={0.05}
        clearcoat={1}
        transparent
        opacity={0.95}
        depthTest={false}
      />
    </instancedMesh>
  )
}

/** The space the left lung used to fill, now full of air. */
function PleuralAir({
  level,
  parts,
}: {
  level: RefObject<number[]>
  parts: { name: string; geometry: BufferGeometry }[]
}) {
  const material = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: '#8fd3ff',
        emissive: '#2a6fa8',
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0,
        roughness: 0.2,
        depthWrite: false,
        side: BackSide,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  useFrame(() => {
    // eslint-disable-next-line react-hooks/immutability -- three.js material
    material.opacity = 0.3 * level.current[0]
  })
  return parts
    .filter(({ name }) => name.startsWith('left') && name.endsWith('lobe'))
    .map(({ name, geometry }) => (
      <mesh key={name} geometry={geometry} material={material} renderOrder={0} />
    ))
}

const LEVELS: Record<EventId, number[]> = {
  tension: [1, 0, 0, 0],
  trap: [0, 1, 0, 0],
  clot: [0, 0, 1, 0],
  gas: [0, 0, 0, 1],
}
const CALM = [0, 0, 0, 0]

function Chest({ event, active, still }: { event: EventId; active: boolean; still: boolean }) {
  const { nodes } = useGLTF(MODEL, DRACO)
  const invalidate = useThree((three) => three.invalidate)
  const uniforms = useMemo(() => makeUniforms(), [])
  const level = useRef([0, 0, 0, 0])
  const clot = useRef<Mesh>(null)
  const parts = useMemo(
    () =>
      ['airway', ...HEART, ...LOBES].map((name) => {
        const mesh = nodes[name] as Mesh
        const source = mesh.material as MeshStandardMaterial
        const lobe = LOBES.includes(name)
        const vessel = HEART.includes(name)
        const material = dress(
          new MeshPhysicalMaterial({
            vertexColors: true,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            roughness: source.roughness,
            clearcoat: 0.35,
            clearcoatRoughness: 0.4,
            transparent: lobe || vessel,
            opacity: lobe ? 0.26 : vessel ? 0.55 : 1,
            depthWrite: !lobe && !vessel,
            side: DoubleSide,
          }),
          uniforms,
          name,
        )
        material.normalScale.copy(source.normalScale)
        return { name, lobe, vessel, geometry: mesh.geometry, material }
      }),
    [nodes, uniforms],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  const lump = useMemo(() => {
    const g = new SphereGeometry(1, 56, 40)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i += 1) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const r = 0.86 + 0.4 * fbm(x * 1.9 + 2, y * 1.9, z * 1.9, 3, 8)
      p.setXYZ(i, x * r, y * r, z * r)
    }
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => lump.dispose(), [lump])
  useEffect(() => invalidate(), [active, event, invalidate])
  useFrame((_, dt) => {
    const goal = active ? LEVELS[event] : CALM
    let moving = false
    level.current = level.current.map((v, i) => {
      const gap = goal[i] - v
      if (still || Math.abs(gap) < 0.003) return goal[i]
      moving = true
      return v + gap * Math.min(1, dt * 1.8)
    })
    // eslint-disable-next-line react-hooks/immutability -- three.js uniform
    uniforms.uEvent.value = level.current
    const size = level.current[2]
    if (clot.current) {
      clot.current.visible = size > 0.02
      clot.current.scale.set(0.0125 * size, 0.0085 * size, 0.0085 * size)
    }
    if (moving || (level.current[3] > 0.02 && !still)) invalidate()
  })
  return (
    <group scale={1000} position={[10, 205, -160]}>
      {parts
        .filter(({ name }) => event !== 'clot' || !HEART.includes(name))
        .map(({ name, lobe, vessel, geometry, material }) => (
          <mesh
            key={name}
            geometry={geometry}
            material={material}
            frustumCulled={false}
            renderOrder={lobe ? 5 : vessel ? 3 : 1}
          />
        ))}
      <mesh ref={clot} geometry={lump} position={CLOT} rotation={[0, 0, 0.75]} renderOrder={6}>
        <meshPhysicalMaterial
          color="#7d0a10"
          emissive="#4a0408"
          roughness={0.3}
          clearcoat={0.8}
          transparent
          depthTest={false}
        />
      </mesh>
      {event === 'tension' && <PleuralAir level={level} parts={parts} />}
      <Bubbles level={level} still={still} />
    </group>
  )
}

/** Lungs, heart and airway from the front, showing what has gone wrong. */
export function EventScene(props: { event: EventId; active: boolean; still: boolean }) {
  return (
    <StageCanvas
      label="Lungs, heart and airway from the front"
      camera={{ position: [0, 0, 700], fov: 26 }}
      still={
        <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
          The 3D view cannot run in this browser. The cause is described in words beside the
          monitor.
        </p>
      }
    >
      <StudioLight />
      <ViewControls
        view={{ position: [0.05, 0.05, 1], target: [0, 4, 0] }}
        width={300}
        height={350}
        still={props.still}
      />
      <Suspense fallback={<StageLoading text="Loading the chest…" />}>
        <Chest {...props} />
      </Suspense>
    </StageCanvas>
  )
}
