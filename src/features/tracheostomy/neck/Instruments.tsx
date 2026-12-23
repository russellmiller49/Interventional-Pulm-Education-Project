import { useFrame, useThree } from '@react-three/fiber'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import {
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  type Group,
  Matrix4,
  type Mesh,
  type MeshPhysicalMaterial,
  type PointLight,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three'

import { opening, type Pose, type PoseStore } from './pose'
import {
  clamp,
  LUMEN_BACK,
  LUMEN_FRONT,
  LUMEN_HALF_WIDTH,
  mix,
  needlePath,
  oralPath,
  type PathPoint,
  TRACT_WALL,
  tractPath,
  tractSkin,
} from './space'
import { type Profile, refine, type SweepLimits, sweepGeometry, writeSweep } from './sweep'

/** Redraws this canvas whenever the shared pose changes. */
export function usePoseFrame(store: PoseStore, update: (pose: Pose) => void) {
  const invalidate = useThree((state) => state.invalidate)
  const last = useRef<Pose>(undefined)
  useEffect(() => store.subscribe(invalidate), [invalidate, store])
  useFrame(() => {
    if (last.current === store.current) return
    last.current = store.current
    update(store.current)
  })
}

interface BodyProps {
  store: PoseStore
  profile: Profile | ((pose: Pose) => Profile)
  at: (pose: Pose) => (behindTip: number) => PathPoint
  opacity?: (pose: Pose) => number
  limits?: SweepLimits
  children: ReactNode
}

function Body({ store, profile, at, opacity = () => 1, limits, children }: BodyProps) {
  const mesh = useRef<Mesh>(null)
  const fixed = useMemo(() => (typeof profile === 'function' ? null : refine(profile)), [profile])
  const geometry = useMemo(
    () =>
      sweepGeometry(
        fixed ? fixed.length : refine((profile as (p: Pose) => Profile)(store.current)).length,
      ),
    [fixed, profile, store],
  )
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    const alpha = opacity(pose)
    mesh.current.visible = alpha > 0.02
    if (!mesh.current.visible) return
    writeSweep(
      geometry,
      fixed ?? refine((profile as (p: Pose) => Profile)(pose)),
      at(pose),
      pose.shift,
      limits,
    )
    const material = mesh.current.material as MeshPhysicalMaterial
    const base = (material.userData.opacity ??= material.opacity) as number
    material.opacity = base * alpha
    material.transparent = material.opacity < 0.995
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      {children}
    </mesh>
  )
}

const tract = (tip: (pose: Pose) => number) => (pose: Pose) => (s: number) =>
  tractPath(tip(pose) - s, pose.level, pose.front)
const needleAt = (pose: Pose) => (s: number) => needlePath(pose.needle - s, pose.level)

const inLumen: SweepLimits = {
  front: LUMEN_FRONT - 0.2,
  back: LUMEN_BACK - 0.2,
  half: LUMEN_HALF_WIDTH - 0.2,
}
const inPharynx: SweepLimits = { front: 7.6, back: 12, half: 9.4 }

const ETT_WALL: Profile = [
  [0, 4.1],
  [0, 5],
  [1.5, 5.35],
  [150, 5.35],
]
const ETT_LUMEN: Profile = [
  [0.1, 4.1],
  [150, 4.1],
]
const ettCuff = (pose: Pose): Profile => {
  const r = mix(5.7, 9.6, pose.ettCuff)
  return [
    [20, 5.4],
    [23, mix(5.4, r, 0.75)],
    [27, r],
    [46, r],
    [50, mix(5.4, r, 0.75)],
    [53, 5.4],
  ]
}
const SCOPE: Profile = [
  [0, 0],
  [0, 2.7],
  [150, 2.7],
]
const NEEDLE: Profile = [
  [0, 0],
  [2.4, 0.8],
  [60, 0.8],
]
const SHEATH: Profile = [
  [3, 0.85],
  [4, 1.15],
  [46, 1.15],
  [48, 2.6],
  [58, 3],
]
const BARREL: Profile = [
  [58, 0],
  [58, 2],
  [63, 2],
  [64, 7.6],
  [116, 7.6],
  [117, 9.4],
  [118.5, 9.4],
]
const FLUID: Profile = [
  [65, 0],
  [65, 7],
  [96, 7],
  [96, 0],
]
const PLUNGER: Profile = [
  [96, 0],
  [96, 7.1],
  [100, 7.1],
  [100, 2.4],
  [138, 2.4],
  [138, 8],
  [140, 8],
  [140, 0],
]
const PUNCH_BODY: Profile = [
  [0, 0.7],
  [16, 2.35],
  [58, 2.35],
  [59, 4.6],
  [70, 4.6],
  [71, 0],
]
const DILATOR_BODY: Profile = [
  [0, 1.4],
  [4, 1.9],
  [46, 6.35],
  [112, 6.35],
  [114, 7.9],
  [136, 7.9],
  [138, 0],
]
const DILATOR_MARK: Profile = [
  [62, 6.42],
  [66, 6.42],
]
const GUIDE: Profile = [
  [0, 0.7],
  [3, 1.3],
  [170, 1.3],
]
const TUBE_SHAFT: Profile = [
  [0, 4.5],
  [0.4, 5.5],
  [2.5, 6.1],
  [76, 6.1],
]
const TUBE_BORE: Profile = [
  [0.2, 4.5],
  [92, 4.5],
]
const tubeCuff = (pose: Pose): Profile => {
  const r = mix(6.35, 9.6, pose.tubeCuff)
  return [
    [11, 6.15],
    [14, mix(6.2, r, 0.78)],
    [18, r],
    [33, r],
    [37, mix(6.2, r, 0.78)],
    [40, 6.15],
  ]
}
const CONNECTOR: Profile = [
  [77, 4.6],
  [77, 7.7],
  [92, 7.5],
  [92, 4.6],
]
const LOADER: Profile = [
  [0, 1.4],
  [5, 2],
  [20, 4.2],
  [104, 4.2],
  [106, 6.4],
  [122, 6.4],
  [123, 0],
]
const FINGER: Profile = [
  [0, 0],
  [0.6, 3.2],
  [2, 5.6],
  [5, 7.6],
  [10, 8.6],
  [26, 9.2],
  [34, 9.6],
  [80, 10.4],
]

const INNER: Profile = [
  [0, 3.9],
  [0, 4.4],
  [78, 4.4],
  [78, 7],
  [84, 7],
  [84, 3.9],
]
const CATHETER: Profile = [
  [0, 0],
  [0, 1.7],
  [170, 1.7],
]
const plugProfile = (pose: Pose): Profile => {
  const r = 4.35 * pose.plug
  return [
    [-3, 0],
    [-2, r * 0.6],
    [1, r],
    [9, r * 0.97],
    [14, r * 0.6],
    [15.5, 0],
  ]
}

/** Guidewire: straight with a soft J at its tip. */
const wireAt = (pose: Pose) => (s: number) => {
  const curl = 3
  // The J forms once the tip is free in the lumen.
  const turn = curl * Math.PI * 1.05 * clamp((pose.wire - 30) / 14)
  const base = (l: number): PathPoint => {
    const a = needlePath(l, pose.level)
    const b = tractPath(l, pose.level, pose.front)
    const t = l > 24 ? 1 : pose.wireBend
    return {
      y: mix(a.y, b.y, t),
      z: mix(a.z, b.z, t),
      ty: mix(a.ty, b.ty, t),
      tz: mix(a.tz, b.tz, t),
    }
  }
  if (s >= turn) return base(pose.wire - s)
  const p = base(pose.wire - turn)
  const angle = (turn - s) / curl
  const along = curl * Math.sin(angle)
  const across = curl * (1 - Math.cos(angle))
  return {
    y: p.y + p.ty * along - p.tz * across,
    z: p.z + p.tz * along + p.ty * across,
    ty: p.ty * Math.cos(angle) - p.tz * Math.sin(angle),
    tz: p.tz * Math.cos(angle) + p.ty * Math.sin(angle),
  }
}
const WIRE: Profile = [
  [0, 0.42],
  [3, 0.42],
  [6, 0.42],
  [10, 0.42],
  [230, 0.42],
]

const neckPlate = (() => {
  const shape = new Shape()
  shape.moveTo(-34, -4)
  shape.bezierCurveTo(-24, -6, -16, -11, 0, -11)
  shape.bezierCurveTo(16, -11, 24, -6, 34, -4)
  shape.quadraticCurveTo(37, 0, 34, 4)
  shape.bezierCurveTo(24, 6, 16, 11, 0, 11)
  shape.bezierCurveTo(-16, 11, -24, 6, -34, 4)
  shape.quadraticCurveTo(-37, 0, -34, -4)
  return new ExtrudeGeometry(shape, {
    depth: 1.6,
    bevelEnabled: true,
    bevelSize: 0.5,
    bevelThickness: 0.5,
    bevelSegments: 3,
    curveSegments: 16,
  })
})()

const pilotLine = new TubeGeometry(
  new CatmullRomCurve3([
    new Vector3(-6, 5, 2),
    new Vector3(-9, 11, 9),
    new Vector3(-14, 17, 13),
    new Vector3(-18, 23, 11),
  ]),
  28,
  0.7,
  8,
)

/** Neck plate and pilot line, carried by the outer end of the tube. */
function Flange({ store }: { store: PoseStore }) {
  const group = useRef<Group>(null)
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    group.current.visible = pose.tubeOn > 0.5
    const p = tractPath(pose.tube - 76, pose.level, pose.front)
    const matrix = new Matrix4().makeBasis(
      new Vector3(1, 0, 0),
      new Vector3(0, -p.tz, p.ty),
      new Vector3(0, -p.ty, -p.tz),
    )
    group.current.quaternion.setFromRotationMatrix(matrix)
    group.current.position.set(pose.shift, p.y, p.z)
  })
  return (
    <group ref={group}>
      <mesh geometry={neckPlate}>
        <meshPhysicalMaterial color="#eef1f0" roughness={0.42} clearcoat={0.3} />
      </mesh>
      <mesh geometry={pilotLine}>
        <meshPhysicalMaterial color="#a9cfe8" transparent opacity={0.8} roughness={0.2} />
      </mesh>
      <mesh position={[-20, 27, 9]} rotation={[0.5, 0, 0.5]}>
        <capsuleGeometry args={[3.2, 9, 8, 20]} />
        <meshPhysicalMaterial color="#9cc7e6" transparent opacity={0.65} roughness={0.2} />
      </mesh>
    </group>
  )
}

/** Light at the tip of the bronchoscope. */
function ScopeLight({ store }: { store: PoseStore }) {
  const light = useRef<PointLight>(null)
  usePoseFrame(store, (pose) => {
    if (!light.current) return
    const p =
      pose.scopeVia > 0.5
        ? tractPath(pose.scopeAt + 6, pose.level)
        : oralPath(pose.ettTip + pose.scope - 6)
    light.current.position.set(0, p.y, p.z + 1)
    light.current.intensity = pose.scopeOut > 0.5 ? 380 : 0
  })
  return <pointLight ref={light} color="#fff2dc" distance={70} decay={1.8} />
}

/** The raw channel through skin, fat, isthmus and wall that the instrument has opened. */
function TractWall({ store, inside }: { store: PoseStore; inside: boolean }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => sweepGeometry(24), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    const open = opening(pose)
    const at = (l: number) => Math.max(open.radius * clamp((open.tip - l) / open.taper), pose.hold)
    const start = tractSkin(pose.front) + 0.4
    const end = pose.front > 8 ? start + 60 : TRACT_WALL + 0.8
    mesh.current.visible = at(start) > 0.3
    if (!mesh.current.visible) return
    const profile: Profile = Array.from({ length: 24 }, (_, i) => {
      const l = end - ((end - start) * i) / 23
      return [l, at(l) + 0.12]
    })
    writeSweep(
      geometry,
      profile,
      (l) => tractPath(l, pose.level, pose.front),
      pose.shift,
      undefined,
      !inside,
    )
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      <meshPhysicalMaterial color="#7f2420" roughness={0.5} clearcoat={0.3} side={DoubleSide} />
    </mesh>
  )
}

export function Instruments({ store, inside = false }: { store: PoseStore; inside?: boolean }) {
  return (
    <>
      <Body
        store={store}
        profile={ETT_WALL}
        at={(pose) => (s) => oralPath(pose.ettTip + s)}
        opacity={(pose) => pose.ett}
      >
        <meshPhysicalMaterial
          color="#cfe3ea"
          transparent
          opacity={inside ? 0.5 : 0.42}
          roughness={0.18}
          clearcoat={0.6}
          side={DoubleSide}
          depthWrite={false}
        />
      </Body>
      {inside && (
        <Body
          store={store}
          profile={ETT_LUMEN}
          at={(pose) => (s) => oralPath(pose.ettTip + s)}
          opacity={(pose) => pose.ett}
        >
          <meshPhysicalMaterial
            color="#dfe9ea"
            transparent
            opacity={0.62}
            roughness={0.25}
            clearcoat={0.8}
            side={DoubleSide}
          />
        </Body>
      )}
      <Body
        store={store}
        profile={ettCuff}
        at={(pose) => (s) => oralPath(pose.ettTip + s)}
        opacity={(pose) => pose.ett}
        limits={inPharynx}
      >
        <meshPhysicalMaterial
          color="#8ecdf0"
          transparent
          opacity={0.46}
          roughness={0.12}
          clearcoat={0.9}
          side={DoubleSide}
          depthWrite={false}
        />
      </Body>
      {!inside && (
        <>
          <Body
            store={store}
            profile={SCOPE}
            at={(pose) => (s) =>
              pose.scopeVia > 0.5
                ? tractPath(pose.scopeAt - s, pose.level)
                : oralPath(pose.ettTip + pose.scope + s)
            }
            opacity={(pose) => pose.scopeOut}
          >
            <meshPhysicalMaterial color="#20242b" roughness={0.42} clearcoat={0.4} />
          </Body>
          <ScopeLight store={store} />
        </>
      )}
      <Body store={store} profile={NEEDLE} at={needleAt} opacity={(pose) => pose.needleOn}>
        <meshPhysicalMaterial color="#dfe5ea" metalness={0.95} roughness={0.2} side={DoubleSide} />
      </Body>
      <Body store={store} profile={SHEATH} at={needleAt} opacity={(pose) => pose.needleOn}>
        <meshPhysicalMaterial color="#f4f6f4" roughness={0.35} side={DoubleSide} />
      </Body>
      {!inside && (
        <>
          <Body
            store={store}
            profile={FLUID}
            at={needleAt}
            opacity={(pose) => pose.needleOn * pose.syringe}
          >
            <meshPhysicalMaterial color="#6db7dc" transparent opacity={0.6} roughness={0.1} />
          </Body>
          <Body
            store={store}
            profile={PLUNGER}
            at={needleAt}
            opacity={(pose) => pose.needleOn * pose.syringe}
          >
            <meshPhysicalMaterial color="#e6ebee" roughness={0.5} />
          </Body>
          <Bubbles store={store} />
          <Body
            store={store}
            profile={BARREL}
            at={needleAt}
            opacity={(pose) => pose.needleOn * pose.syringe}
          >
            <meshPhysicalMaterial
              color="#dbeaf0"
              transparent
              opacity={0.28}
              roughness={0.08}
              clearcoat={1}
              side={DoubleSide}
              depthWrite={false}
            />
          </Body>
          <Flange store={store} />
          <Body
            store={store}
            profile={CONNECTOR}
            at={tract((pose) => pose.tube)}
            opacity={(pose) => pose.tubeOn}
          >
            <meshPhysicalMaterial color="#f5f7f6" roughness={0.35} side={DoubleSide} />
          </Body>
        </>
      )}
      <Body store={store} profile={WIRE} at={wireAt} opacity={(pose) => pose.wireOn}>
        <meshPhysicalMaterial color="#e8c66a" metalness={0.75} roughness={0.28} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={PUNCH_BODY}
        at={tract((pose) => pose.punch)}
        opacity={(pose) => pose.punchOn}
      >
        <meshPhysicalMaterial color="#3f8fd0" roughness={0.3} clearcoat={0.6} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={GUIDE}
        at={tract((pose) => pose.guide)}
        opacity={(pose) => pose.dilatorOn}
      >
        <meshPhysicalMaterial color="#f7f7f2" roughness={0.35} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={DILATOR_BODY}
        at={tract((pose) => pose.dilator)}
        opacity={(pose) => pose.dilatorOn}
      >
        <meshPhysicalMaterial color="#2b62b4" roughness={0.16} clearcoat={1} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={DILATOR_MARK}
        at={tract((pose) => pose.dilator)}
        opacity={(pose) => pose.dilatorOn}
      >
        <meshPhysicalMaterial color="#0c1118" roughness={0.4} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={LOADER}
        at={tract((pose) => pose.tube + 16 - (1 - pose.loader) * 150)}
        opacity={(pose) => pose.tubeOn * pose.loaderOn}
      >
        <meshPhysicalMaterial color="#5f9fd6" roughness={0.25} clearcoat={0.7} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={TUBE_SHAFT}
        at={tract((pose) => pose.tube)}
        opacity={(pose) => pose.tubeOn}
      >
        <meshPhysicalMaterial color="#f1f4f3" roughness={0.36} clearcoat={0.4} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={TUBE_BORE}
        at={tract((pose) => pose.tube)}
        opacity={(pose) => pose.tubeOn}
      >
        <meshPhysicalMaterial color="#c9d3d4" roughness={0.5} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={tubeCuff}
        at={tract((pose) => pose.tube)}
        opacity={(pose) => (pose.front > 8 ? 0 : pose.tubeOn)}
        limits={inLumen}
      >
        <meshPhysicalMaterial
          color="#8ecdf0"
          transparent
          opacity={0.5}
          roughness={0.12}
          clearcoat={0.9}
          side={DoubleSide}
          depthWrite={false}
        />
      </Body>
      <Body
        store={store}
        profile={FINGER}
        at={tract((pose) => pose.finger)}
        opacity={(pose) => pose.fingerOn}
      >
        <meshPhysicalMaterial color="#5b8fc7" roughness={0.55} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={INNER}
        at={tract((pose) => pose.tube - 1 - pose.inner * 120)}
        opacity={(pose) =>
          pose.inner > 0.01 && pose.inner < 0.97 ? Math.min(1, pose.tubeOn * 3) : 0
        }
      >
        <meshPhysicalMaterial color="#b9dcef" roughness={0.3} clearcoat={0.5} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={CATHETER}
        at={tract((pose) => pose.catheter)}
        opacity={(pose) => pose.catheterOn}
      >
        <meshPhysicalMaterial color="#59b98f" roughness={0.35} side={DoubleSide} />
      </Body>
      <Body
        store={store}
        profile={plugProfile}
        at={tract((pose) => pose.tube - 1)}
        opacity={(pose) => (pose.plug > 0.05 ? 1 : 0)}
      >
        <meshPhysicalMaterial color="#8a6a2f" roughness={0.75} side={DoubleSide} />
      </Body>
      <TractWall store={store} inside={inside} />
      <Blood store={store} />
    </>
  )
}

function Bubbles({ store }: { store: PoseStore }) {
  const group = useRef<Group>(null)
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    group.current.visible = pose.bubbles > 0.05 && pose.needleOn > 0.5
    group.current.children.forEach((child, i) => {
      const s = 66 + ((i * 7.3 + pose.bubbles * 26) % 29)
      const p = needlePath(pose.needle - s, pose.level)
      child.position.set(
        pose.shift + 4.4 * Math.sin(i * 2.4),
        p.y + 3.4 * Math.cos(i * 2.4),
        p.z + Math.cos(i * 1.7),
      )
      child.scale.setScalar(clamp(pose.bubbles * 1.4) * (0.7 + 0.35 * (i % 3)))
    })
  })
  return (
    <group ref={group}>
      {Array.from({ length: 12 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[1.25, 14, 10]} />
          <meshPhysicalMaterial color="#ffffff" transparent opacity={0.75} roughness={0.05} />
        </mesh>
      ))}
    </group>
  )
}

const POOL = { front: 99, back: 99, half: 8 }

/** Blood pooling on the back wall below the site. */
function Blood({ store }: { store: PoseStore }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => sweepGeometry(60), [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    mesh.current.visible = pose.blood > 0.02
    if (!mesh.current.visible) return
    const end = 14 + 66 * pose.blood
    const width = 3 + 5 * Math.min(1, pose.blood)
    const profile: Profile = Array.from({ length: 60 }, (_, i) => {
      const u = i / 59
      const edge = Math.sqrt(Math.max(0, 1 - Math.abs(2 * u - 1) ** 3))
      return [end * u, width * edge * (0.86 + 0.14 * Math.sin(u * 17 + 1))]
    })
    writeSweep(
      geometry,
      profile,
      (s) => ({ y: pose.level - end + s, z: 0, ty: -1, tz: 0 }),
      0,
      POOL,
    )
  })
  return (
    <mesh ref={mesh} geometry={geometry} position-z={-6.1} scale-z={0.24} frustumCulled={false}>
      <meshPhysicalMaterial color="#8c0f12" roughness={0.12} clearcoat={1} side={DoubleSide} />
    </mesh>
  )
}
