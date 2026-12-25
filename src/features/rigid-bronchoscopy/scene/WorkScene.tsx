import { Environment, Lightformer, useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { type ReactNode, Suspense, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BackSide,
  CylinderGeometry,
  type Group,
  Matrix4,
  type Mesh,
  type MeshStandardMaterial,
  type PointLight,
  ShaderMaterial,
  Vector3,
} from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StageLoading,
  StudioLight,
  usePoseFrame,
  type View,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { BRONCHI_MODEL, tissueMaterial } from './Anatomy'
import { barrelGeometry, useBarrelMaterial } from './Barrel'
import { StillAirway } from './Stage'
import { InstrumentHead, Tool, useTool } from './Tools'
import {
  axisOf,
  createTree,
  HILUM,
  leaning,
  placeOfObject,
  placeWork,
  setTree,
  tipOf,
  type TreeUniforms,
} from './tree'
import type { WorkStore } from './workPose'

const DRACO = '/fluoroview/draco/'

/** What lies in the airway for this lesson. */
export type WorkCase = 'open' | 'tumor' | 'stenosis' | 'object'

const TUMOR_Y = -58

function Airway({ uniforms, inside }: { uniforms: TreeUniforms; inside: boolean }) {
  const { nodes } = useGLTF(BRONCHI_MODEL, DRACO)
  const name = inside ? 'bronchi' : 'bronchi-open'
  const node = (nodes as unknown as Record<string, Mesh>)[name]
  const material = useMemo(
    () =>
      leaning(tissueMaterial(name, node.material as MeshStandardMaterial, inside), uniforms, 1000),
    [inside, name, node, uniforms],
  )
  useEffect(() => () => material.dispose(), [material])
  return <mesh geometry={node.geometry} material={material} scale={1000} frustumCulled={false} />
}

function Growth({ store, uniforms }: { store: WorkStore; uniforms: TreeUniforms }) {
  const { geometry, material } = useTool('tumor')
  const wet = useMemo(() => {
    const moist = material.clone()
    moist.clearcoat = 0.7
    return leaning(moist, uniforms, 1000)
  }, [material, uniforms])
  useEffect(() => () => wet.dispose(), [wet])
  const group = useRef<Group>(null)
  const blood = useRef<Group>(null)
  usePoseFrame(store, ({ freed, carried, blood: amount, yaw }) => {
    if (group.current) {
      const [dx, dy] = axisOf(yaw)
      const inward = freed * 0.7 + Math.min(1, carried / 14) * 4
      group.current.position.set(inward - dx * carried, -freed * 5 - dy * carried, 0)
      group.current.visible = carried < 150
    }
    if (blood.current) {
      blood.current.visible = amount > 0.02
      blood.current.scale.set(1, amount, 1)
    }
  })
  return (
    <>
      <group ref={group}>
        {/* Smaller about its base on the right wall, so that the lumen shows beside it. */}
        <group position={[-9 * 0.24, TUMOR_Y * 0.24, 0]} scale={0.76}>
          <mesh geometry={geometry} material={wet} scale={1000} />
        </group>
      </group>
      <group ref={blood} position={[-8.7, TUMOR_Y + 3, -1.5]}>
        {[
          [0, -7, 0, 1.5, 8, 3.4],
          [0.5, -17, -2.4, 1.2, 9, 1.8],
          [0.4, -14, 2, 1.1, 7, 1.4],
        ].map(([x, y, z, a, b, c]) => (
          <mesh key={y} position={[x, y, z]} scale={[a, b, c]}>
            <sphereGeometry args={[1, 32, 20]} />
            <meshPhysicalMaterial color="#8c0d12" roughness={0.12} clearcoat={1} />
          </mesh>
        ))}
      </group>
    </>
  )
}

/** A body in the bronchus intermedius; it follows the bronchus until the forceps carry it out. */
export function ForeignBody({ store, children }: { store: WorkStore; children: ReactNode }) {
  const group = useRef<Group>(null)
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    const { x, y, z, line } = placeOfObject(pose)
    group.current.position.set(x, y, z)
    group.current.rotation.z = (line * Math.PI) / 180
  })
  return <group ref={group}>{children}</group>
}

/** Level in the barrel about which the forceps lean, and their place beside the telescope. */
const LEAN_AT = 34
const SHAFT_Z = -2.4
const mark = new Vector3()
const back = new Matrix4()

function Instruments({ store, open, aimed }: { store: WorkStore; open: boolean; aimed: boolean }) {
  const aim = useRef<Group>(null)
  const shaft = useRef<Mesh>(null)
  const handle = useRef<Mesh>(null)
  const barrel = useRef<Group>(null)
  const optic = useRef<Group>(null)
  const forceps = useRef<Group>(null)
  const upper = useRef<Group>(null)
  const lower = useRef<Group>(null)
  const balloon = useRef<Group>(null)
  const film = useRef<Mesh>(null)
  const length = 400
  const geometry = useMemo(() => barrelGeometry(length), [])
  const film3d = useMemo(() => {
    const shape = new CylinderGeometry(1, 1, 1, 48, 32, true)
    const p = shape.attributes.position
    for (let i = 0; i < p.count; i += 1) {
      const end = Math.min(1, (0.5 - Math.abs(p.getY(i))) / 0.17)
      const r = Math.sqrt(Math.max(0, 1 - (1 - end) ** 2)) * 0.98 + 0.02
      p.setXYZ(i, p.getX(i) * r, p.getY(i), p.getZ(i) * r)
    }
    shape.computeVertexNormals()
    return shape
  }, [])
  useEffect(
    () => () => {
      geometry.dispose()
      film3d.dispose()
    },
    [film3d, geometry],
  )
  const steel = useBarrelMaterial(length, true)
  usePoseFrame(store, (pose) => {
    if (!barrel.current) return
    barrel.current.visible = pose.barrel > 0.5
    placeWork(barrel.current, pose)
    if (optic.current) optic.current.position.y = pose.optic
    if (forceps.current) {
      forceps.current.visible = pose.forceps > -20
      if (handle.current) handle.current.visible = forceps.current.visible
      forceps.current.position.y = 17.5 - pose.forceps
      if (aimed && shaft.current) {
        // The leaning part ends inside the barrel, where the straight part takes over.
        const reach = LEAN_AT - forceps.current.position.y + 1
        shaft.current.scale.y = reach / 400
        shaft.current.position.y = reach / 2
      }
      if (aimed && aim.current) {
        // The shaft leans in the barrel, so that the jaws come to the body and not beside it.
        const { x, y, z } = placeOfObject(pose)
        mark.set(x, y, z).applyMatrix4(back.copy(barrel.current.matrix).invert())
        const far = Math.max(20, LEAN_AT - mark.y)
        const near = Math.min(1, Math.max(0, (pose.forceps + 6) / 16))
        aim.current.rotation.set(
          Math.atan2(-(mark.z - SHAFT_Z), far) * near,
          0,
          Math.atan2(mark.x, far) * near,
        )
      }
    }
    const swing = pose.bite * 0.42
    if (upper.current) upper.current.rotation.x = -swing
    if (lower.current) lower.current.rotation.x = swing
    if (balloon.current) balloon.current.visible = pose.balloon > 0.001
    if (film.current) film.current.scale.set(1.5 + pose.balloon * 5.6, 34, 1.5 + pose.balloon * 5.6)
  })
  return (
    <group ref={barrel} matrixAutoUpdate={false}>
      <mesh geometry={geometry} material={steel} frustumCulled={false} />
      {open && (
        <group position={[0, length, 0]}>
          <InstrumentHead optics={false} caps={false} />
        </group>
      )}
      <group ref={optic}>
        <mesh position={[0, 205, 2.2]}>
          <cylinderGeometry args={[2.4, 2.4, 410, 32]} />
          <meshPhysicalMaterial color="#8d959c" metalness={0.9} roughness={0.32} />
        </mesh>
      </group>
      {aimed && (
        <mesh ref={handle} position={[0, LEAN_AT + 190, SHAFT_Z]}>
          <cylinderGeometry args={[1.2, 1.2, 380, 24]} />
          <meshPhysicalMaterial color="#c4cacf" metalness={0.92} roughness={0.26} />
        </mesh>
      )}
      <group ref={aim} position={[0, LEAN_AT, SHAFT_Z]}>
        <group position={[0, -LEAN_AT, 0]}>
          <group ref={forceps}>
            <mesh ref={shaft} position={[0, 201, 0]}>
              <cylinderGeometry args={[1.2, 1.2, 400, 24]} />
              <meshPhysicalMaterial color="#c4cacf" metalness={0.92} roughness={0.26} />
            </mesh>
            {/* Around a body the jaws open to left and right, so that it stays in view between them. */}
            <group rotation={[0, aimed ? Math.PI / 2 : 0, 0]}>
              <group ref={upper}>
                <Tool id="jaw" />
              </group>
              <group ref={lower}>
                <group rotation={[0, Math.PI, 0]}>
                  <Tool id="jaw" />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
      <group ref={balloon} position={[0, -22, -1.6]}>
        <mesh position={[0, 200, 0]}>
          <cylinderGeometry args={[1.1, 1.1, 440, 24]} />
          <meshPhysicalMaterial color="#dfe9ef" roughness={0.4} />
        </mesh>
        <mesh ref={film} geometry={film3d}>
          <meshPhysicalMaterial
            color="#8fd8ee"
            transparent
            opacity={0.55}
            roughness={0.08}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
      </group>
    </group>
  )
}

/** Soft outline of a lung that swells and brightens as it fills. */
function Lung({ store, side }: { store: WorkStore; side: 'left' | 'right' }) {
  const { geometry } = useTool(side === 'left' ? 'lung-left' : 'lung-right')
  const group = useRef<Group>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        uniforms: { uFill: { value: 0.5 } },
        vertexShader: `varying vec3 vN; varying vec3 vE;
          void main() { vec4 e = modelViewMatrix * vec4(position, 1.0); vE = -e.xyz;
            vN = normalMatrix * normal; gl_Position = projectionMatrix * e; }`,
        fragmentShader: `varying vec3 vN; varying vec3 vE; uniform float uFill;
          void main() { float f = 1.0 - abs(dot(normalize(vN), normalize(vE)));
            vec3 c = mix(vec3(0.30, 0.42, 0.55), vec3(0.98, 0.62, 0.52), uFill);
            gl_FragColor = vec4(c, (0.09 + 0.75 * pow(f, 2.2)) * mix(0.5, 0.95, uFill)); }`,
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  usePoseFrame(store, (pose) => {
    const fill = pose[side]
    /* eslint-disable-next-line react-hooks/immutability -- shader uniform */
    material.uniforms.uFill.value = Math.min(1, Math.max(0, fill))
    const s = 0.88 + 0.14 * fill
    // About the hilum, so that the base and the outer wall move.
    group.current?.scale.set(s, s, s)
    group.current?.position.set(0, HILUM * (1 - s), 0)
  })
  return (
    <group ref={group}>
      <mesh geometry={geometry} material={material} scale={1000} renderOrder={-1} />
    </group>
  )
}

function Driver({ store, uniforms }: { store: WorkStore; uniforms: TreeUniforms }) {
  usePoseFrame(store, (pose) => setTree(uniforms, pose))
  return null
}

function Contents({
  store,
  uniforms,
  kind,
}: {
  store: WorkStore
  uniforms: TreeUniforms
  kind: WorkCase
}) {
  return (
    <>
      {kind === 'tumor' && <Growth store={store} uniforms={uniforms} />}
      {kind === 'object' && (
        <ForeignBody store={store}>
          <Tool id="peanut" />
        </ForeignBody>
      )}
    </>
  )
}

export const WORK_VIEWS = {
  chest: { view: { position: [0, 0.06, 1], target: [0, -118, 0] }, width: 250, height: 340 },
  carina: { view: { position: [0.05, 0.1, 1], target: [2, -98, 0] }, width: 130, height: 120 },
  trachea: { view: { position: [0.06, 0.08, 1], target: [0, -58, 0] }, width: 90, height: 96 },
  cords: { view: { position: [0.06, 0.08, 1], target: [0, -22, 0] }, width: 100, height: 112 },
} satisfies Record<string, { view: View; width: number; height: number }>

export function WorkScene({
  store,
  kind = 'open',
  view = 'carina',
  labels = [],
  lungs = false,
  still,
  children,
}: {
  store: WorkStore
  kind?: WorkCase
  view?: keyof typeof WORK_VIEWS
  labels?: SceneLabel[]
  lungs?: boolean
  still?: boolean
  children?: ReactNode
}) {
  const uniforms = useMemo(() => createTree(kind === 'stenosis'), [kind])
  const frame = WORK_VIEWS[view]
  return (
    <StageCanvas
      label="Larynx, trachea and main bronchi from the front, opened to show the rigid barrel inside; the patient's right is on the left of the picture"
      camera={{ position: [20, 0, 700], fov: 24, near: 20, far: 3000 }}
      still={
        <StillAirway note="The 3D view cannot run in this browser. Every step is described in the text." />
      }
    >
      <StudioLight />
      <ViewControls view={frame.view} width={frame.width} height={frame.height} still={still} />
      <Suspense fallback={<StageLoading text="Loading the airway model…" />}>
        {lungs && <Lung store={store} side="left" />}
        {lungs && <Lung store={store} side="right" />}
        <Airway uniforms={uniforms} inside={false} />
        <Contents store={store} uniforms={uniforms} kind={kind} />
        <Instruments store={store} open aimed={kind === 'object'} />
        <SceneLabels labels={labels} />
        {children}
        <Driver store={store} uniforms={uniforms} />
      </Suspense>
    </StageCanvas>
  )
}

/** Level of the lens and its light, on the side of the barrel away from the forceps. */
const LENS = { free: [1.2, 2.8], beside: [-2.9, -3.9] } as const

function OpticCamera({ store, beside }: { store: WorkStore; beside: boolean }) {
  const light = useRef<PointLight>(null)
  const { camera } = useThree()
  usePoseFrame(store, ({ depth, yaw, optic, forceps }) => {
    const aside = beside ? Math.min(1, Math.max(0, (forceps + 18) / 12)) : 0
    const [lens, lamp] = LENS.free.map((free, i) => free + (LENS.beside[i] - free) * aside)
    const [x, y] = tipOf(depth, yaw, depth - optic)
    const [dx, dy] = axisOf(yaw)
    camera.up.set(0, 0, 1)
    camera.position.set(x, y, lens)
    camera.lookAt(x + dx * 50, y + dy * 50, lens)
    light.current?.position.set(x + dx, y + dy, lamp)
  })
  return <pointLight ref={light} color="#fff4e4" intensity={150} distance={0} decay={1.3} />
}

/** The model of the airway ends below the cords; this closes the view as the barrel leaves. */
function Subglottis() {
  return (
    <mesh position={[0, 20, 0]}>
      <cylinderGeometry args={[9.5, 9.5, 60, 48, 1, true]} />
      <meshStandardMaterial color="#c97a70" roughness={0.45} side={BackSide} />
    </mesh>
  )
}

export function WorkTelescope({
  store,
  kind = 'open',
  className = '',
  children,
}: {
  store: WorkStore
  kind?: WorkCase
  className?: string
  children?: ReactNode
}) {
  const uniforms = useMemo(() => createTree(kind === 'stenosis'), [kind])
  return (
    <figure className={`relative aspect-square ${className}`}>
      <div className="absolute inset-0 overflow-hidden rounded-full bg-black ring-2 ring-slate-600">
        <StageCanvas
          label="Telescope view through the barrel, front of the patient at 12 o'clock"
          camera={{ position: [0, 100, 0], fov: 84, near: 0.4, far: 500 }}
          still={null}
          exposure={0.95}
        >
          <ambientLight intensity={0.14} color="#ffd9c4" />
          <Environment frames={1} resolution={64}>
            <Lightformer intensity={0.5} color="#ffe9d6" position={[0, 5, 0]} scale={[8, 8, 1]} />
          </Environment>
          <Suspense fallback={null}>
            <Airway uniforms={uniforms} inside />
            {kind === 'object' && <Subglottis />}
            <Contents store={store} uniforms={uniforms} kind={kind} />
            <Instruments store={store} open={false} aimed={kind === 'object'} />
            {children}
            <Driver store={store} uniforms={uniforms} />
          </Suspense>
          <OpticCamera store={store} beside={kind === 'object'} />
        </StageCanvas>
        <div className="pointer-events-none absolute inset-0 rounded-full shadow-[inset_0_0_44px_14px_rgba(0,0,0,.85)]" />
      </div>
      <figcaption className="pointer-events-none absolute inset-0 text-[11px] font-semibold text-slate-100">
        <span className="absolute left-1/2 top-1.5 -translate-x-1/2 rounded bg-black/60 px-1.5">
          Front
        </span>
        <span className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded bg-black/60 px-1.5">
          Right
        </span>
      </figcaption>
    </figure>
  )
}
