import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { type RefObject, Suspense, useEffect, useMemo, useRef } from 'react'
import {
  CatmullRomCurve3,
  DoubleSide,
  type Group,
  type InstancedMesh,
  Matrix4,
  type Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  TubeGeometry,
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
import { mix } from '../airway/space'
import { type Flood, type Handling, spillOf } from './flood'

const MODEL = '/anatomy-models/v2/thoracic-anatomy-2.glb'
const DRACO = '/fluoroview/draco/'
const LOBES = [
  'right-upper-lobe',
  'right-middle-lobe',
  'right-lower-lobe',
  'left-upper-lobe',
  'left-lower-lobe',
] as const

type P3 = [number, number, number]
const curve = (points: P3[]) => new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
/** Lines through the airways of the model, in its own meters. */
const TRACHEA: P3[] = [
  [-0.009, -0.03, 0.176],
  [-0.011, -0.07, 0.17],
  [-0.013, -0.1, 0.165],
  [-0.016, -0.13, 0.159],
  [-0.017, -0.155, 0.156],
]
const LEFT: P3[] = [
  [0.002, -0.178, 0.152],
  [0.018, -0.189, 0.15],
  [0.03, -0.203, 0.141],
  [0.038, -0.219, 0.14],
]
const SOURCE: P3 = [0.05, -0.243, 0.134]
const RIGHT: P3[] = [
  [-0.034, -0.177, 0.158],
  [-0.043, -0.19, 0.157],
  [-0.052, -0.205, 0.158],
  [-0.061, -0.221, 0.155],
]
const spillPath = curve([
  SOURCE,
  ...[...LEFT].reverse(),
  [-0.016, -0.171, 0.155],
  ...RIGHT,
  [-0.078, -0.25, 0.146],
  [-0.095, -0.265, 0.143],
])
const stayPath = curve([
  SOURCE,
  [0.056, -0.255, 0.133],
  [0.066, -0.27, 0.13],
  [0.078, -0.29, 0.125],
])
const scopePath = curve([...TRACHEA, ...LEFT, [0.044, -0.231, 0.135]])
const blockerPath = curve([...TRACHEA, LEFT[0], [0.014, -0.186, 0.151]])
const tubePath = curve([...TRACHEA, [-0.026, -0.169, 0.157], RIGHT[0], [-0.04, -0.185, 0.157]])

type Uniforms = ReturnType<typeof makeUniforms>
const makeUniforms = () => ({
  uFill: { value: new Vector3() },
  uDown: { value: new Vector3(0, 0, -1) },
})

/** Middle and half size of each lung, so that a share of blood becomes a level in it. */
const CENTER = { left: [0.066, -0.215, 0.15], right: [-0.088, -0.215, 0.16] } as const
const HALF = [0.062, 0.13, 0.088] as const

function dress(material: MeshPhysicalMaterial, uniforms: Uniforms, name: string) {
  const airway = name === 'airway'
  const left = name.startsWith('left')
  const vec = (v: readonly number[]) => `vec3(${v.map((n) => n.toFixed(3)).join(', ')})`
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', 'vRest = position;\nvec3 transformed = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}uniform vec3 uFill;\nuniform vec3 uDown;\nvarying vec3 vRest;`,
      )
      .replace(
        '#include <color_fragment>',
        airway
          ? `#include <color_fragment>
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.80, 0.76), 0.5);`
          : `#include <color_fragment>
             float fill = ${left ? 'uFill.x' : 'uFill.y'};
             vec3 q = vRest - ${vec(left ? CENTER.left : CENTER.right)};
             float reach = dot(abs(uDown), ${vec(HALF)});
             float low = dot(q, uDown) / reach * 0.5 + 0.5;
             // Blood starts beside its bronchus and soaks the lowest lung first.
             float near = 1.0 - smoothstep(0.0, 0.09, length(q - ${left ? 'vec3(0.0, -0.05, -0.02)' : 'vec3(0.02, -0.05, -0.02)'}));
             float level = low * 0.75 + near * 0.4 + 0.42 * (fbm(vRest * 46.0) - 0.5) + 0.12 * (fbm(vRest * 190.0) - 0.5);
             float wet = smoothstep(1.02 - fill * 1.15, 1.16 - fill * 1.15, level) * step(0.004, fill);
             diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.015, 0.02) * (0.7 + 0.6 * fbm(vRest * 120.0)), wet);
             diffuseColor.a = mix(diffuseColor.a, 0.82, wet);`,
      )
  }
  material.customProgramCacheKey = () => `bleed-${airway}-${left}`
  return material
}

const DROPS = 260

interface SceneProps {
  flood: RefObject<Flood>
  handling: Handling
  running: boolean
  still: boolean
}

/** Blood on the move, inside the airways. */
function Stream({ flood, handling, running, still }: SceneProps) {
  const drops = useRef<InstancedMesh>(null)
  const clock = useRef(0)
  const matrix = useMemo(() => new Matrix4(), [])
  const point = useMemo(() => new Vector3(), [])
  useFrame((_, dt) => {
    if (!drops.current) return
    if (running && !still) clock.current += Math.min(dt, 0.05)
    const now = flood.current
    const spill = spillOf(now.left, handling)
    const held = handling.isolation === 'blocker' ? 0.43 : handling.isolation === 'tube' ? 0.5 : 1
    const crossing = Math.round(
      DROPS * (handling.isolation === 'none' ? 0.12 + 0.88 * spill : 0.42) * (now.t > 0 ? 1 : 0.1),
    )
    for (let i = 0; i < DROPS; i += 1) {
      const seed = (i * 0.61803) % 1
      const over = i < crossing
      const t = (seed + clock.current * (over ? 0.09 : 0.16)) % 1
      const shown = over ? t * held : t
      const p = (over ? spillPath : stayPath).getPointAt(shown, point)
      const wide = over ? (shown > 0.42 && shown < 0.62 ? 5 : 3.4) : 2.2
      const x = p.x + ((((i * 7) % 11) / 11 - 0.5) * wide) / 1000
      const y = p.y + ((((i * 5) % 13) / 13 - 0.5) * wide) / 1000
      const z = p.z + ((((i * 3) % 7) / 7 - 0.5) * wide) / 1000
      const size = (0.0021 + 0.0019 * (((i * 13) % 17) / 17)) * (i % 3 ? 1 : 1.35)
      drops.current.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(x, y, z))
    }
    drops.current.instanceMatrix.needsUpdate = true
  })
  return (
    <instancedMesh
      ref={drops}
      args={[undefined, undefined, DROPS]}
      frustumCulled={false}
      renderOrder={1}
    >
      <sphereGeometry args={[1, 14, 10]} />
      <meshPhysicalMaterial color="#a30d12" roughness={0.25} clearcoat={0.9} emissive="#5a0408" />
    </instancedMesh>
  )
}

function Cuff({ at, turn, size }: { at: P3; turn: number; size: P3 }) {
  return (
    <mesh position={at} rotation={[0, 0, turn]} scale={size} renderOrder={4}>
      <sphereGeometry args={[1, 32, 24]} />
      <meshPhysicalMaterial
        color="#8fd6f5"
        transparent
        opacity={0.78}
        roughness={0.08}
        clearcoat={1}
      />
    </mesh>
  )
}

function Devices({ handling: { isolation, suction } }: { handling: Handling }) {
  const shapes = useMemo(
    () => ({
      scope: new TubeGeometry(scopePath, 90, 0.0028, 16),
      blocker: new TubeGeometry(blockerPath, 80, 0.0013, 12),
      tube: new TubeGeometry(tubePath, 80, 0.0052, 24),
    }),
    [],
  )
  useEffect(() => () => Object.values(shapes).forEach((g) => g.dispose()), [shapes])
  return (
    <>
      {suction && isolation !== 'tube' && (
        <mesh geometry={shapes.scope} renderOrder={2}>
          <meshPhysicalMaterial color="#1a1f24" roughness={0.35} clearcoat={0.6} />
        </mesh>
      )}
      {isolation === 'blocker' && (
        <>
          <mesh geometry={shapes.blocker} position={[0.003, 0, 0.003]} renderOrder={2}>
            <meshPhysicalMaterial color="#f3c94f" roughness={0.35} />
          </mesh>
          <Cuff at={[0.012, -0.1845, 0.151]} turn={0.95} size={[0.0085, 0.011, 0.0085]} />
        </>
      )}
      {isolation === 'tube' && (
        <>
          <mesh geometry={shapes.tube} renderOrder={2}>
            <meshPhysicalMaterial
              color="#e6f3f5"
              transparent
              opacity={0.85}
              roughness={0.2}
              clearcoat={0.8}
              side={DoubleSide}
            />
          </mesh>
          <Cuff at={[-0.032, -0.1755, 0.1575]} turn={-1} size={[0.0092, 0.012, 0.0092]} />
        </>
      )}
    </>
  )
}

const TURN = { back: 0, left: -1.35, right: 1.35 } as const
const MIDDLE: P3 = [-0.012, -0.205, 0.15]

function Chest(props: SceneProps) {
  const { flood, handling, running, still } = props
  const { nodes } = useGLTF(MODEL, DRACO)
  const invalidate = useThree((three) => three.invalidate)
  const uniforms = useMemo(() => makeUniforms(), [])
  const patient = useRef<Group>(null)
  const angle = useRef(0)
  const parts = useMemo(
    () =>
      ['airway', ...LOBES].map((name) => {
        const mesh = nodes[name] as Mesh
        const source = mesh.material as MeshStandardMaterial
        const lobe = name !== 'airway'
        const material = dress(
          new MeshPhysicalMaterial({
            vertexColors: true,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            roughness: lobe ? source.roughness : 0.3,
            clearcoat: 0.4,
            clearcoatRoughness: 0.35,
            transparent: true,
            opacity: lobe ? 0.28 : 0.24,
            depthWrite: false,
            side: DoubleSide,
          }),
          uniforms,
          name,
        )
        material.normalScale.copy(source.normalScale)
        return { name, lobe, geometry: mesh.geometry, material }
      }),
    [nodes, uniforms],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  useEffect(() => invalidate(), [handling, invalidate, running])
  useFrame((_, dt) => {
    const goal = TURN[handling.position]
    const gap = goal - angle.current
    angle.current =
      still || Math.abs(gap) < 0.004 ? goal : angle.current + gap * Math.min(1, dt * 3)
    const lying = Math.min(1, Math.abs(angle.current) / 1.35)
    if (patient.current) patient.current.rotation.z = angle.current
    // Straight down on the screen, seen from inside the turned chest.
    uniforms.uDown.value
      .set(-Math.sin(angle.current) * lying, -Math.cos(angle.current) * lying, -mix(1, 0.05, lying))
      .normalize()
    uniforms.uFill.value.set(flood.current.left, flood.current.right, 0)
    if (running || Math.abs(gap) >= 0.004) invalidate()
  })
  return (
    <group ref={patient}>
      <group scale={1000} position={MIDDLE.map((v) => -v * 1000) as P3}>
        {parts.map(({ name, lobe, geometry, material }) => (
          <mesh
            key={name}
            geometry={geometry}
            material={material}
            frustumCulled={false}
            renderOrder={lobe ? 5 : 3}
          />
        ))}
        <Stream {...props} />
        <Devices handling={handling} />
      </group>
    </group>
  )
}

/** Both lungs from the front while the left lower lobe bleeds. */
export function BleedScene(props: SceneProps) {
  return (
    <StageCanvas
      label="Lungs and airways from the front. The left lower lobe bleeds, and blood runs to the lowest lung"
      camera={{ position: [0, 0, 700], fov: 26 }}
      still={
        <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
          The 3D view cannot run in this browser. The readings show how much blood reaches each
          lung.
        </p>
      }
    >
      <StudioLight />
      <ViewControls
        view={{ position: [0.05, 0.06, 1], target: [0, -14, 0] }}
        width={330}
        height={372}
        still={props.still}
      />
      <Suspense fallback={<StageLoading text="Loading the lungs…" />}>
        <Chest {...props} />
      </Suspense>
    </StageCanvas>
  )
}
