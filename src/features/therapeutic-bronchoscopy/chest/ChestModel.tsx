import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef } from 'react'
import {
  Color,
  DoubleSide,
  FrontSide,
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
import { fbm } from '../tissue/noise'

const MODEL = '/anatomy-models/v2/thoracic-anatomy-2.glb'
const DRACO = '/fluoroview/draco/'

const LOBES = [
  'right-upper-lobe',
  'right-middle-lobe',
  'right-lower-lobe',
  'left-upper-lobe',
  'left-lower-lobe',
]
const ORGANS = ['airway', 'pulmonary-artery']

/** Where the left main bronchus is blocked, and the root of the left lung (m, like the model). */
const PLUG: [number, number, number] = [0.0195, -0.1865, 0.147]
const ROOT: [number, number, number] = [0.036, -0.2, 0.147]

export interface ChestState {
  /** Collapse of the left lung, 0 to 1. */
  collapse: number
  /** Share of the plug that is still there. */
  plug: number
  /** Tumor filling the bronchi beyond, 0 to 1. */
  beyond: number
  /** Blood flow to the left lung, 0 to 1. */
  flow: number
}

type Uniforms = ReturnType<typeof makeUniforms>
const makeUniforms = () => ({
  uCollapse: { value: 0 },
  uBeyond: { value: 0 },
  uFlow: { value: 1 },
  uRoot: { value: new Vector3(...ROOT) },
  uPlug: { value: new Vector3(...PLUG) },
  uTumorColour: { value: new Color('#d8582c') },
})

/** Draws the left lung toward its root, and the mediastinum after it. */
const COLLAPSE = /* glsl */ `
uniform float uCollapse;
uniform float uBeyond;
uniform float uFlow;
uniform vec3 uRoot;
uniform vec3 uTumorColour;
vec3 deflate(vec3 p, float lung) {
  vec3 q = p - uRoot;
  float left = lung > 0.5 ? 1.0 : smoothstep(-0.004, 0.018, q.x);
  float far = length(q);
  // The lung shrinks most far from its root, and slides back and down.
  float keep = mix(1.0, 0.52 + 0.1 * smoothstep(0.02, 0.12, far), uCollapse);
  p = mix(p, uRoot + q * vec3(keep * 0.96, keep, keep), left);
  p += vec3(0.0, -0.006, -0.012) * uCollapse * left * smoothstep(0.02, 0.09, far);
  // The heart and trachea move toward the smaller lung.
  p.x += 0.012 * uCollapse * smoothstep(-0.36, -0.2, p.y) * (1.0 - smoothstep(-0.12, -0.05, p.y)) * smoothstep(-0.09, -0.02, p.x);
  return p;
}
`

function dress(material: MeshPhysicalMaterial, uniforms: Uniforms, name: string) {
  const leftLobe = name.startsWith('left') && name.endsWith('lobe')
  const airway = name === 'airway'
  const vessel = name === 'pulmonary-artery'
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${COLLAPSE}varying vec3 vRest;`)
      .replace(
        '#include <begin_vertex>',
        `vRest = position;\nvec3 transformed = deflate(position, ${leftLobe ? '1.0' : '0.0'});`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${NOISE}uniform float uCollapse;\nuniform float uBeyond;\nuniform float uFlow;\nuniform vec3 uRoot;\nuniform vec3 uTumorColour;\nuniform vec3 uPlug;\nvarying vec3 vRest;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        ${
          leftLobe
            ? `float dense = uCollapse * (0.75 + 0.5 * fbm(vRest * 90.0));
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.17, 0.20), clamp(dense, 0.0, 1.0) * 0.85);
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.66), (1.0 - uFlow) * 0.75);
               diffuseColor.a = mix(diffuseColor.a, 0.5, uCollapse);`
            : ''
        }
        ${
          airway
            ? `// A window in the front wall shows the tumor.
               if (vRest.z > uPlug.z - 0.001 && length((vRest.xy - uPlug.xy) * vec2(1.0, 1.15)) < 0.0135) discard;
               float side = smoothstep(uRoot.x - 0.012, uRoot.x + 0.004, vRest.x);
               diffuseColor.rgb = mix(diffuseColor.rgb, uTumorColour * (0.75 + 0.5 * fbm(vRest * 260.0)), side * uBeyond);`
            : ''
        }
        ${
          vessel
            ? `float side = smoothstep(uRoot.x - 0.012, uRoot.x + 0.012, vRest.x);
               diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.37, 0.42), side * (1.0 - uFlow) * 0.92);
               // The trunk lies in front of the carina: let the bronchus show through it.
               diffuseColor.a = mix(0.16, 1.0, smoothstep(0.03, 0.045, length(vRest.xy - vec2(0.014, -0.182))));`
            : ''
        }`,
      )
  }
  material.customProgramCacheKey = () => `chest-${leftLobe}-${airway}-${vessel}`
  return material
}

function Lungs({ state, still }: { state: ChestState; still: boolean }) {
  const { nodes } = useGLTF(MODEL, DRACO)
  const invalidate = useThree((three) => three.invalidate)
  const uniforms = useMemo(() => makeUniforms(), [])
  const plug = useRef<Mesh>(null)
  const shown = useRef<ChestState>(state)
  const parts = useMemo(
    () =>
      [...ORGANS, ...LOBES].map((name) => {
        const mesh = nodes[name] as Mesh
        const source = mesh.material as MeshStandardMaterial
        const lobe = LOBES.includes(name)
        const material = dress(
          new MeshPhysicalMaterial({
            vertexColors: true,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            roughness: source.roughness,
            clearcoat: 0.35,
            clearcoatRoughness: 0.4,
            transparent: lobe || name === 'pulmonary-artery',
            opacity: lobe ? 0.3 : 1,
            depthWrite: !lobe,
            side: lobe || name === 'airway' ? DoubleSide : FrontSide,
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
  const tumor = useMemo(() => {
    const g = new SphereGeometry(1, 80, 56)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i += 1) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const r = 0.92 + 0.42 * fbm(x * 1.7 + 5, y * 1.7, z * 1.7, 3, 4)
      p.setXYZ(i, x * r, y * r, z * r)
    }
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => tumor.dispose(), [tumor])
  useEffect(() => invalidate(), [invalidate, state])
  useFrame((_, dt) => {
    const now = shown.current
    const next = { ...now }
    let moving = false
    for (const key of Object.keys(state) as (keyof ChestState)[]) {
      const gap = state[key] - now[key]
      if (still || Math.abs(gap) < 0.002) next[key] = state[key]
      else {
        next[key] = now[key] + gap * Math.min(1, dt * 1.8)
        moving = true
      }
    }
    shown.current = next
    /* eslint-disable react-hooks/immutability -- three.js uniforms */
    uniforms.uCollapse.value = next.collapse
    uniforms.uBeyond.value = next.beyond
    uniforms.uFlow.value = next.flow
    /* eslint-enable react-hooks/immutability */
    plug.current?.scale.setScalar(Math.max(0.001, 0.0088 * next.plug))
    if (plug.current) plug.current.position.x = PLUG[0] + 0.011 * next.collapse
    if (moving) invalidate()
  })
  return (
    <group scale={1000} position={[0, 210, -150]}>
      {parts.map(({ name, lobe, geometry, material }) => (
        <mesh
          key={name}
          geometry={geometry}
          material={material}
          frustumCulled={false}
          renderOrder={lobe ? 3 : name === 'airway' ? 0 : 2}
        />
      ))}
      <mesh ref={plug} geometry={tumor} position={PLUG} renderOrder={1}>
        <meshPhysicalMaterial color="#f0b48c" roughness={0.5} clearcoat={0.3} emissive="#5a2a14" />
      </mesh>
    </group>
  )
}

/** Both lungs from the front, with a tumor in the left main bronchus. */
export function ChestScene({ state, still }: { state: ChestState; still: boolean }) {
  return (
    <StageCanvas
      label="Lungs, airways and pulmonary arteries from the front, with a tumor in the left main bronchus"
      camera={{ position: [0, 0, 700], fov: 26 }}
      still={
        <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
          The 3D view cannot run in this browser. The result of each choice is described below.
        </p>
      }
    >
      <StudioLight />
      <ViewControls
        view={{ position: [0.05, 0.06, 1], target: [-8, -8, 0] }}
        width={300}
        height={330}
        still={still}
      />
      <Suspense fallback={<StageLoading text="Loading the lungs…" />}>
        <Lungs state={state} still={still} />
      </Suspense>
    </StageCanvas>
  )
}
