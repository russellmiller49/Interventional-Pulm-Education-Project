import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import type { MeshStandardMaterial } from 'three'
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshPhysicalMaterial,
  ShaderMaterial,
  Vector3,
} from 'three'

import type { Vec3 } from '@/features/procedure-course/stage/label'
import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import { HIGH, LOW, pleura, PLEURA_RADIUS } from '../engine/block'
import type { Lesion } from '../engine/lesion'
import { depthInZone, lesionSurface } from '../engine/margin'
import type { Energy } from '../engine/solver'
import { surfaceOf } from '../engine/surface'
import type { Solved } from '../engine/zone.worker'
import { type AblationStore, type Plane, TOWARD } from './pose'
import { CUT_FRAGMENT, CUT_VERTEX } from './shaders'
import type { LungUniforms } from './uniforms'

const BLOCK_URL = '/peripheral-ablation/block/v1/block.glb'
const DRACO = '/fluoroview/draco/'
useGLTF.preload(BLOCK_URL, DRACO)

export const ZONE_COLOR: Record<Energy, string> = {
  mwa: '#ffb02e',
  rfa: '#ffb02e',
  cryo: '#6fd3ff',
  pef: '#d58bff',
}

/** The block cut open in one of the scan planes. */
export function CutBlock({
  lung,
  store,
  plane,
  warmth,
  ring,
  edgeLine,
}: {
  lung: LungUniforms
  store: AblationStore
  plane: Plane
  warmth: boolean
  ring: boolean
  edgeLine: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: CUT_VERTEX,
        fragmentShader: CUT_FRAGMENT,
        uniforms: {
          ...lung.shared,
          uLow: { value: new Vector3(...LOW) },
          uHigh: { value: new Vector3(...HIGH) },
          uWarmth: { value: 0 },
          uRing: { value: 0 },
          uEdgeLine: { value: 1 },
          uCutAxis: { value: new Vector3(0, 0, 1) },
        },
        transparent: true,
        depthWrite: true,
      }),
    [lung],
  )
  useEffect(() => () => material.dispose(), [material])
  /* eslint-disable react-hooks/immutability -- three.js objects */
  const cut = (pose: { x: number; y: number; z: number }) => {
    const { uLow, uHigh, uCutAxis } = material.uniforms
    uLow.value.set(...LOW)
    uHigh.value.set(...HIGH)
    uCutAxis.value.set(...TOWARD[plane])
    if (plane === 'coronal') uHigh.value.z = pose.z
    if (plane === 'axial') uLow.value.y = pose.y
    if (plane === 'sagittal') uHigh.value.x = pose.x
  }
  useEffect(() => {
    material.uniforms.uWarmth.value = warmth ? 1 : 0
    material.uniforms.uRing.value = ring ? 1 : 0
    material.uniforms.uEdgeLine.value = edgeLine ? 1 : 0
    cut(store.current)
    invalidate()
  })
  /* eslint-enable react-hooks/immutability */
  usePoseFrame(store, cut)
  return (
    <mesh position={LOW.map((v, i) => (v + HIGH[i]) / 2) as Vec3} material={material}>
      <boxGeometry args={LOW.map((v, i) => HIGH[i] - v) as Vec3} />
    </mesh>
  )
}

const FRESNEL_VERTEX = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vAt;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  vNormal = normalMatrix * normal;
  vView = -p.xyz;
  vAt = position;
  gl_Position = projectionMatrix * p;
}
`
const FRESNEL_FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uBase;
uniform float uRim;
varying vec3 vNormal;
varying vec3 vView;
varying vec3 vAt;
void main() {
  float f = abs(dot(normalize(vNormal), normalize(vView)));
  float a = uBase + uRim * pow(1.0 - f, 2.2);
  float shine = pow(f, 40.0) * 0.12;
  gl_FragColor = vec4(uColor * (0.75 + 0.5 * (1.0 - f)) + shine, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

const veil = (color: string, base: number, rim: number) =>
  new ShaderMaterial({
    vertexShader: FRESNEL_VERTEX,
    fragmentShader: FRESNEL_FRAGMENT,
    uniforms: { uColor: { value: new Color(color) }, uBase: { value: base }, uRim: { value: rim } },
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  })

/** Lateral pleura of the block as a thin sheet. */
function pleuraSheet() {
  const geometry = new BufferGeometry()
  const n = 40
  const position: number[] = []
  const normal: number[] = []
  const index: number[] = []
  for (let j = 0; j <= n; j += 1)
    for (let i = 0; i <= n; i += 1) {
      const y = LOW[1] + ((HIGH[1] - LOW[1]) * j) / n
      const z = LOW[2] + ((HIGH[2] - LOW[2]) * i) / n
      const x = 74 - Math.sqrt(PLEURA_RADIUS ** 2 - (y - 2) ** 2 - (z + 6) ** 2)
      position.push(x, y, z)
      normal.push((x - 74) / PLEURA_RADIUS, (y - 2) / PLEURA_RADIUS, (z + 6) / PLEURA_RADIUS)
      if (i < n && j < n) {
        const a = j * (n + 1) + i
        index.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2)
      }
    }
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3))
  geometry.setAttribute('normal', new BufferAttribute(Float32Array.from(normal), 3))
  geometry.setIndex(index)
  return geometry
}

const BRANCHES = {
  airway: { color: '#f3d3c8', roughness: 0.55 },
  artery: { color: '#6f86d8', roughness: 0.4 },
  vein: { color: '#d8707c', roughness: 0.4 },
}

/** The same block with the air-filled lung left out: bronchi, vessels, tumor and zone. */
export function OpenBlock({ clearAirway }: { clearAirway?: boolean }) {
  const { scene } = useGLTF(BLOCK_URL, DRACO)
  const invalidate = useThree((state) => state.invalidate)
  const { group, sheet, film } = useMemo(() => {
    const copy = new Group()
    copy.scale.setScalar(1000)
    scene.updateMatrixWorld(true)
    scene.traverse((node) => {
      if (!(node instanceof Mesh)) return
      const name = (['airway', 'artery', 'vein'] as const).find((key) =>
        `${node.name} ${node.parent?.name ?? ''}`.toLowerCase().includes(key),
      )
      if (!name) return
      const mesh = new Mesh(
        node.geometry,
        new MeshPhysicalMaterial({
          ...BRANCHES[name],
          clearcoat: 0.35,
          clearcoatRoughness: 0.35,
          envMapIntensity: 0.9,
          transparent: true,
          opacity: 1,
        }),
      )
      mesh.name = name
      mesh.applyMatrix4(node.matrixWorld)
      copy.add(mesh)
    })
    return { group: copy, sheet: pleuraSheet(), film: veil('#ffc9c0', 0.05, 0.42) }
  }, [scene])
  useEffect(() => {
    for (const mesh of group.children) {
      const material = (mesh as Mesh).material as MeshStandardMaterial
      const clear = Boolean(clearAirway) && mesh.name === 'airway'
      // eslint-disable-next-line react-hooks/immutability -- three.js material
      material.opacity = clear ? 0.36 : 1
      material.depthWrite = !clear
    }
    invalidate()
  }, [clearAirway, group, invalidate])
  useEffect(
    () => () => {
      group.children.forEach((mesh) => ((mesh as Mesh).material as MeshStandardMaterial).dispose())
      sheet.dispose()
      film.dispose()
    },
    [film, group, sheet],
  )
  return (
    <>
      <primitive object={group} />
      <mesh geometry={sheet} material={film} renderOrder={4} />
    </>
  )
}

const RED = new Color('#f0343c')
const AMBER = new Color('#ffb52b')
const GREEN = new Color('#2fcf84')
const TUMOR = new Color('#f0dcb8')

/** The tumor, painted by how much dead tissue covers each point of it. */
/** Strands of the tumor into the lung around it: directions, reach in mm and width. */
const STRANDS = Array.from({ length: 34 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 34
  const a = i * 2.39996 + 0.7 * Math.sin(i * 5.1)
  const s = Math.sqrt(1 - y * y)
  return {
    way: [s * Math.cos(a), y, s * Math.sin(a)] as Vec3,
    reach: 1.1 + 1.9 * Math.abs(Math.sin(i * 12.9898)),
    width: 0.045 + 0.03 * Math.abs(Math.sin(i * 7.3)),
  }
})

/** Fine relief of the tumor surface, mm, and how light it is. */
function grainOf([x, y, z]: Vec3, radius: number) {
  const bumps =
    Math.sin(17 * x + 5 * y) * Math.sin(15 * y - 6 * z) * Math.sin(16 * z + 4 * x) +
    0.6 * Math.sin(31 * x - 9 * z) * Math.sin(29 * y + 7 * x) * Math.sin(27 * z)
  let strand = 0
  for (const { way, reach, width } of STRANDS) {
    const angle = 1 - (x * way[0] + y * way[1] + z * way[2])
    if (angle < 0.12)
      strand = Math.max(strand, reach * Math.exp(-Math.sqrt(2 * Math.max(0, angle)) / width))
  }
  return {
    rise: 0.028 * radius * bumps + strand,
    tone: 0.93 + 0.1 * bumps - 0.05 * Math.min(1, strand),
  }
}

export function TumorMesh({
  lesion,
  lung,
  store,
  solved,
  painted,
}: {
  lesion: Lesion
  lung: LungUniforms
  store: AblationStore
  solved: Solved | null
  painted: boolean
}) {
  const geometry = useMemo(() => {
    // Shared corners, so that shading is smooth.
    const ball = smooth(new IcosahedronGeometry(1, 46))
    const at = ball.attributes.position
    const directions = Array.from(
      { length: at.count },
      (_, i) => [at.getX(i), at.getY(i), at.getZ(i)] as Vec3,
    )
    const shade = new Float32Array(at.count)
    lesionSurface(lesion, directions).forEach((p, i) => {
      const way = directions[i]
      const { rise, tone } = grainOf(way, lesion.radius)
      shade[i] = tone
      at.setXYZ(i, ...(p.map((v, k) => v + way[k] * rise) as Vec3))
    })
    ball.setAttribute('shade', new BufferAttribute(shade, 1))
    ball.computeVertexNormals()
    return ball
  }, [lesion])
  useEffect(() => () => geometry.dispose(), [geometry])
  const paint = () => {
    const at = geometry.attributes.position
    const colors = geometry.attributes.color as BufferAttribute
    const { shade } = geometry.attributes
    const c = new Color()
    const on = painted && solved && store.current.time > 0
    for (let i = 0; i < at.count; i += 1) {
      if (!on) c.copy(TUMOR)
      else {
        const m = depthInZone(lung.edge, at.getX(i), at.getY(i), at.getZ(i))
        if (m < 0) c.copy(RED)
        else if (m < 5)
          c.copy(AMBER).lerp(
            m < 0.7 ? RED : m > 4.3 ? GREEN : AMBER,
            m < 0.7 ? 0.5 - m * 0.7 : m > 4.3 ? (m - 4.3) * 0.7 : 0,
          )
        else c.copy(GREEN)
      }
      c.multiplyScalar(shade.getX(i))
      colors.setXYZ(i, c.r, c.g, c.b)
    }
    // eslint-disable-next-line react-hooks/immutability -- three.js attribute
    colors.needsUpdate = true
  }
  const invalidate = useThree((state) => state.invalidate)
  usePoseFrame(store, paint)
  useEffect(() =>
    lung.onChange(() => {
      paint()
      invalidate()
    }),
  )
  useEffect(() => {
    paint()
    invalidate()
  })
  return (
    <mesh geometry={geometry} renderOrder={1}>
      <meshPhysicalMaterial
        vertexColors
        roughness={0.62}
        clearcoat={0.18}
        clearcoatRoughness={0.5}
      />
    </mesh>
  )
}

function smooth(source: BufferGeometry) {
  const at = source.attributes.position
  const seen = new Map<string, number>()
  const position: number[] = []
  const index: number[] = []
  for (let i = 0; i < at.count; i += 1) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((v) => v.toFixed(3)).join()
    let n = seen.get(key)
    if (n === undefined) {
      n = position.length / 3
      seen.set(key, n)
      position.push(at.getX(i), at.getY(i), at.getZ(i))
    }
    index.push(n)
  }
  source.dispose()
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(Float32Array.from(position), 3))
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(position.length), 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/** The dead zone as a translucent body that grows with time. */
export function ZoneMesh({
  lung,
  store,
  solved,
  energy,
  solid,
}: {
  lung: LungUniforms
  store: AblationStore
  solved: Solved | null
  energy: Energy
  solid?: boolean
}) {
  const mesh = useRef<Mesh>(null)
  const invalidate = useThree((state) => state.invalidate)
  const material = useMemo(() => veil(ZONE_COLOR[energy], 0.14, 0.62), [energy])
  const inner = useMemo(() => {
    const m = veil(ZONE_COLOR[energy], 0.1, 0.25)
    m.side = BackSide
    return m
  }, [energy])
  const last = useRef(-1)
  const shape = () => {
    const target = mesh.current
    if (!target) return
    const on = !!solved && store.current.time > 0
    target.visible = on
    if (!on) return
    const now = store.current.time
    if (now === last.current && target.userData.solved === solved) return
    last.current = now
    target.userData.solved = solved
    // Tissue outside the lung is not part of the zone.
    const { position, normal, index } = surfaceOf(lung.edge, 128)
    const geometry = new BufferGeometry()
    for (let i = 0; i < position.length; i += 3) {
      const d = pleura(position[i], position[i + 1], position[i + 2])
      if (d > 0) {
        position[i] += (position[i] < 74 ? 1 : -1) * d
      }
    }
    geometry.setAttribute('position', new BufferAttribute(position, 3))
    geometry.setAttribute('normal', new BufferAttribute(normal, 3))
    geometry.setIndex(new BufferAttribute(index, 1))
    target.geometry.dispose()
    target.geometry = geometry
  }
  usePoseFrame(store, shape)
  useEffect(() =>
    lung.onChange(() => {
      shape()
      invalidate()
    }),
  )
  useEffect(() => {
    shape()
    invalidate()
  })
  useEffect(() => {
    // eslint-disable-next-line react-hooks/immutability -- three.js uniform
    material.uniforms.uBase.value = solid ? 0.3 : 0.14
  }, [material, solid])
  return <mesh ref={mesh} material={material} renderOrder={6} userData={{ inner }} />
}

/** Where navigation expects the tumor: a ring that always faces the viewer. */
export function TargetMark({ at, radius }: { at: Vec3; radius: number }) {
  const group = useRef<Group>(null)
  useFrame(({ camera }) => group.current?.quaternion.copy(camera.quaternion))
  const paint = (
    <meshBasicMaterial
      color="#fb923c"
      transparent
      depthTest={false}
      depthWrite={false}
      toneMapped={false}
    />
  )
  return (
    <group ref={group} position={at}>
      <mesh renderOrder={20}>
        <torusGeometry args={[radius, 0.28, 10, 72]} />
        {paint}
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          renderOrder={20}
          rotation={[0, 0, (i * Math.PI) / 2]}
          position={[
            Math.cos((i * Math.PI) / 2) * radius * 1.12,
            Math.sin((i * Math.PI) / 2) * radius * 1.12,
            0,
          ]}
        >
          <boxGeometry args={[radius * 0.42, 0.45, 0.45]} />
          {paint}
        </mesh>
      ))}
    </group>
  )
}
