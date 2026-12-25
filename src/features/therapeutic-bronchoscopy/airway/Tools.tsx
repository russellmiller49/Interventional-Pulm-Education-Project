import { createContext, useContext, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  LatheGeometry,
  Matrix4,
  type Mesh,
  type MeshBasicMaterial,
  type PointLight,
  type Sprite,
  Vector2,
  Vector3,
} from 'three'

import { fbm } from '../tissue/noise'
import { HIDDEN, type Pose } from './pose'
import { barrelRoute, type Route, scopeRoute, toolRoute } from './route'
import { Round } from './Round'
import { BARREL_BORE, BARREL_RADIUS } from './sizes'
import type { Site } from './site'
import { clamp, mix, type PathPoint, pathTo, smoothstep } from './space'
import { type PoseStore, usePoseFrame } from './store'
import type { Profile } from './sweep'

export type ToolKind =
  | 'forceps'
  | 'apc'
  | 'cautery'
  | 'laser'
  | 'cryo'
  | 'suction'
  | 'snare'
  | 'none'

/** True inside the bronchoscope picture, where metal has only the scope's own light to reflect. */
export const InLumen = createContext(false)

const out = (tip: number) => (tip > HIDDEN + 20 ? 1 : 0)

export function setFrame(group: Group, p: PathPoint) {
  const m = new Matrix4().makeBasis(
    new Vector3(...p.left),
    new Vector3(...p.front),
    new Vector3(...p.along).negate(),
  )
  group.quaternion.setFromRotationMatrix(m)
  group.position.set(...p.at)
}

function Steel({ rough = 0.26, colour = '#c9d2d8' }: { rough?: number; colour?: string }) {
  const inside = useContext(InLumen)
  return (
    <meshPhysicalMaterial
      color={inside ? new Color(colour).multiplyScalar(0.55) : colour}
      metalness={inside ? 0.38 : 0.92}
      roughness={rough}
      envMapIntensity={1.5}
      side={DoubleSide}
    />
  )
}

const BEVEL = 10
const BARREL_LENGTH = 260

/** Rigid barrel with its bevel. In the cutaway only its back half is drawn, so the bore shows. */
export function Barrel({ store, site, cut }: { store: PoseStore; site: Site; cut: boolean }) {
  const mesh = useRef<Mesh>(null)
  const sides = 56
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    const rings = 6 // outer top, outer tip, lip outer, lip inner, bore tip, bore top
    g.setAttribute('position', new BufferAttribute(new Float32Array(rings * (sides + 1) * 3), 3))
    g.setAttribute('normal', new BufferAttribute(new Float32Array(rings * (sides + 1) * 3), 3))
    const index: number[] = []
    for (const r of [0, 2, 4])
      for (let j = 0; j < sides; j += 1) {
        const a = r * (sides + 1) + j
        const b = a + sides + 1
        index.push(a, b, a + 1, b, b + 1, a + 1)
      }
    if (cut)
      for (const j of [0, sides]) {
        const at = (r: number) => r * (sides + 1) + j
        index.push(at(0), at(1), at(5), at(1), at(4), at(5))
      }
    g.setIndex(index)
    return g
  }, [cut])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    mesh.current.visible = out(pose.barrel) > 0
    if (!mesh.current.visible) return
    const route = barrelRoute(site, pose)
    const p = route(0)
    const position = geometry.attributes.position as BufferAttribute
    const normal = geometry.attributes.normal as BufferAttribute
    for (let j = 0; j <= sides; j += 1) {
      // 0 front, 90 patient's left. The back half runs from 90 to 270.
      const a = cut ? Math.PI * (0.5 + j / sides) : (j / sides) * Math.PI * 2
      const lip = (BEVEL * (1 - Math.cos(a - (pose.turn * Math.PI) / 180))) / 2
      const n = [0, 1, 2].map((k) => p.front[k] * Math.cos(a) + p.left[k] * Math.sin(a))
      const put = (ring: number, r: number, behind: number, nx: number[]) => {
        const v = ring * (sides + 1) + j
        position.setXYZ(
          v,
          p.at[0] - p.along[0] * behind + n[0] * r,
          p.at[1] - p.along[1] * behind + n[1] * r,
          p.at[2] - p.along[2] * behind + n[2] * r,
        )
        normal.setXYZ(v, nx[0], nx[1], nx[2])
      }
      const inward = n.map((v) => -v)
      put(0, BARREL_RADIUS, BARREL_LENGTH, n)
      put(1, BARREL_RADIUS, lip + 0.3, n)
      put(2, BARREL_RADIUS, lip + 0.3, p.along)
      put(3, BARREL_BORE, lip, p.along)
      put(4, BARREL_BORE, lip, inward)
      put(5, BARREL_BORE, BARREL_LENGTH, inward)
    }
    /* eslint-disable react-hooks/immutability -- three.js buffers */
    position.needsUpdate = true
    normal.needsUpdate = true
    /* eslint-enable react-hooks/immutability */
  })
  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false}>
      <Steel rough={0.3} />
    </mesh>
  )
}

const TELESCOPE: Profile = [
  [0, 0],
  [0, 2.5],
  [0.6, 2.75],
  [280, 2.75],
]
const FLEXIBLE: Profile = [
  [0, 0],
  [0, 2.5],
  [0.7, 2.9],
  [6, 2.95],
  [280, 2.95],
]

/** The rod telescope inside a rigid barrel, or the flexible bronchoscope without one. */
export function ScopeShaft({ store, site }: { store: PoseStore; site: Site }) {
  const light = useRef<PointLight>(null)
  usePoseFrame(store, (pose) => {
    const p = scopeRoute(site, pose)(-5)
    light.current?.position.set(p.at[0], p.at[1], p.at[2] + 1)
    if (light.current) light.current.intensity = 110 * pose.scope
  })
  return (
    <>
      <Round
        store={store}
        profile={TELESCOPE}
        route={(pose) => scopeRoute(site, pose)}
        opacity={(pose) => pose.scope * out(pose.barrel)}
      >
        <Steel rough={0.22} colour="#aeb9c2" />
      </Round>
      <Round
        store={store}
        profile={FLEXIBLE}
        route={(pose) => scopeRoute(site, pose)}
        opacity={(pose) => pose.scope * (1 - out(pose.barrel))}
      >
        <meshPhysicalMaterial color="#20262c" roughness={0.42} clearcoat={0.5} />
      </Round>
      <pointLight ref={light} color="#fff2dc" distance={75} decay={1.7} />
    </>
  )
}

const line = (r: number, tipR = r * 0.8): Profile => [
  [0, 0],
  [0, tipR],
  [0.5, r],
  [300, r],
]

function Cups({
  store,
  route,
  size,
}: {
  store: PoseStore
  route: (p: Pose) => Route
  size: number
}) {
  const group = useRef<Group>(null)
  const upper = useRef<Group>(null)
  const lower = useRef<Group>(null)
  const cup = useMemo(() => {
    // One jaw: a spoon, hollow toward its partner.
    const outer: Vector2[] = []
    for (let i = 0; i <= 18; i += 1) {
      const t = i / 18
      const r =
        t < 0.28 ? mix(0.42, 1, t / 0.28) : Math.sqrt(Math.max(0, 1 - ((t - 0.28) / 0.72) ** 3.2))
      outer.push(new Vector2(Math.max(r, 0.02) * 1.15, -t * 6.2))
    }
    const inner = outer
      .slice(3, -1)
      .map((p) => new Vector2(p.x * 0.72, p.y + 0.12))
      .reverse()
    return new LatheGeometry([...outer, ...inner], 26, 0, Math.PI)
  }, [])
  useEffect(() => () => cup.dispose(), [cup])
  usePoseFrame(store, (pose) => {
    if (!group.current || !upper.current || !lower.current) return
    group.current.visible = out(pose.tool) > 0
    if (!group.current.visible) return
    setFrame(group.current, route(pose)(0))
    const open = clamp(pose.jaws) * 0.62
    upper.current.rotation.z = open
    lower.current.rotation.z = -open
  })
  return (
    <group ref={group}>
      <group scale={size} position={[0, 0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh position={[0, 0.3, 0]}>
          <cylinderGeometry args={[0.62, 0.95, 1.6, 24]} />
          <Steel />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.34, 0.34, 1.7, 16]} />
          <Steel colour="#8d979e" />
        </mesh>
        <group ref={upper}>
          <mesh geometry={cup} rotation={[0, 0, 0]}>
            <Steel rough={0.2} colour="#dfe6ea" />
          </mesh>
        </group>
        <group ref={lower}>
          <mesh geometry={cup} rotation={[0, Math.PI, 0]}>
            <Steel rough={0.2} colour="#dfe6ea" />
          </mesh>
        </group>
      </group>
    </group>
  )
}

let puff: CanvasTexture | null = null
export function softDisc() {
  if (puff || typeof document === 'undefined') return puff
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, 'rgba(255,255,255,1)')
    g.addColorStop(0.35, 'rgba(255,255,255,.45)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 128, 128)
  }
  puff = new CanvasTexture(canvas)
  return puff
}

/** Heat at the tip: argon plasma, contact spark or laser spot, with smoke. */
function Heat({
  store,
  route,
  kind,
  gap,
}: {
  store: PoseStore
  route: (pose: Pose) => Route
  kind: 'apc' | 'cautery' | 'laser'
  /** Distance from the tip to the tissue, mm. */
  gap: number
}) {
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const spot = useRef<Sprite>(null)
  const smoke = useRef<(Sprite | null)[]>([])
  const arcs = useMemo(() => {
    const count = kind === 'apc' ? 9 : kind === 'laser' ? 1 : 5
    return Array.from({ length: count }, (_, k) => {
      const g = new BufferGeometry()
      const n = 12
      const position = new Float32Array(n * 2 * 3)
      const index: number[] = []
      for (let i = 0; i < n; i += 1) {
        const t = i / (n - 1)
        const spread = kind === 'laser' ? 0 : (k / Math.max(count - 1, 1) - 0.5) * 3.6 * t
        const depth = kind === 'laser' ? 0 : Math.sin(k * 2.4) * 1.6 * t
        const j = kind === 'laser' ? 0 : fbm(t * 5, k * 3.7, 1.3, 2) * 1.5 * Math.sin(Math.PI * t)
        const w = kind === 'laser' ? mix(0.35, 0.8, t) : 0.16 * (1 - 0.4 * t)
        position.set([spread + j - w, depth, -t * gap, spread + j + w, depth, -t * gap], i * 6)
        if (i < n - 1) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
      }
      g.setAttribute('position', new BufferAttribute(position, 3))
      g.setIndex(index)
      return g
    })
  }, [gap, kind])
  useEffect(() => () => arcs.forEach((g) => g.dispose()), [arcs])
  const colour = kind === 'apc' ? '#a99bff' : kind === 'laser' ? '#ff3b30' : '#ffb25e'
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    const on = clamp(pose.glow) * out(pose.tool)
    group.current.visible = on > 0.02 || pose.smoke > 0.02
    if (!group.current.visible) return
    setFrame(group.current, route(pose)(0))
    if (light.current) light.current.intensity = on * (kind === 'laser' ? 90 : 340)
    if (spot.current) {
      spot.current.visible = on > 0.02
      const size = (kind === 'laser' ? 3.2 : 8) * (0.7 + 0.3 * on)
      spot.current.scale.set(size, size, 1)
    }
    group.current.children.forEach((child) => {
      if (child.userData.arc) child.visible = on > 0.05
    })
    smoke.current.forEach((sprite, i) => {
      if (!sprite) return
      const t = (pose.smoke * 1.4 + i / 7) % 1
      sprite.visible = pose.smoke > 0.02
      sprite.position.set(Math.sin(i * 2.1) * 2.4 * t, 1 + 4 * t, -gap + 3 + 20 * t)
      const size = 3 + 9 * t
      sprite.scale.set(size, size, 1)
      ;(sprite.material as unknown as MeshBasicMaterial).opacity =
        0.34 * Math.sin(Math.PI * t) * clamp(pose.smoke * 3) * clamp((1.05 - pose.smoke) * 8)
    })
  })
  const map = softDisc()
  return (
    <group ref={group}>
      {arcs.map((geometry, i) => (
        <mesh key={i} geometry={geometry} userData={{ arc: true }} renderOrder={5}>
          <meshBasicMaterial
            color={colour}
            transparent
            opacity={kind === 'laser' ? 0.5 : 0.9}
            blending={AdditiveBlending}
            depthWrite={false}
            side={DoubleSide}
          />
        </mesh>
      ))}
      <sprite ref={spot} position={[0, 0, -gap]} renderOrder={6}>
        <spriteMaterial
          map={map}
          color={colour}
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          depthTest={false}
        />
      </sprite>
      <pointLight
        ref={light}
        position={[0, 1, -gap * 0.6]}
        color={colour}
        distance={40}
        decay={1.6}
      />
      {Array.from({ length: 7 }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            smoke.current[i] = node
          }}
          renderOrder={7}
        >
          <spriteMaterial map={map} color="#dfe3e6" transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
    </group>
  )
}

/** Ice growing around the tip of a cryoprobe. */
function Ice({ store, route }: { store: PoseStore; route: (pose: Pose) => Route }) {
  const mesh = useRef<Mesh>(null)
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    const rows = 30
    const sides = 40
    const position: number[] = []
    const colour: number[] = []
    const index: number[] = []
    const c = new Color()
    for (let i = 0; i <= rows; i += 1)
      for (let j = 0; j <= sides; j += 1) {
        const a = (i / rows) * Math.PI
        const b = (j / sides) * Math.PI * 2
        const n = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)]
        const r = 1 + 0.07 * fbm(n[0] * 3, n[1] * 3, n[2] * 3, 3, 5)
        position.push(n[0] * r, n[1] * r, n[2] * r)
        c.set('#cfe6f5').lerp(new Color('#ffffff'), clamp(0.5 + fbm(n[0] * 6, n[1] * 6, n[2] * 6)))
        colour.push(c.r, c.g, c.b)
        if (i < rows && j < sides) {
          const k = i * (sides + 1) + j
          index.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2)
        }
      }
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  usePoseFrame(store, (pose) => {
    if (!mesh.current) return
    mesh.current.visible = pose.ice > 0.1 && out(pose.tool) > 0
    const p = route(pose)(0.5)
    mesh.current.position.set(...p.at)
    mesh.current.scale.setScalar(Math.max(0.1, pose.ice * 0.8))
  })
  return (
    <mesh ref={mesh} geometry={geometry} renderOrder={4}>
      <meshPhysicalMaterial
        vertexColors
        transparent
        opacity={0.62}
        roughness={0.55}
        clearcoat={0.4}
        depthWrite={false}
      />
    </mesh>
  )
}

/** The instrument in use. Its shaft comes out of the bronchoscope or down the barrel. */
export function Tool({
  store,
  site,
  kind,
  size = 1,
}: {
  store: PoseStore
  site: Site
  kind: ToolKind
  /** 1 for flexible instruments, about 1.7 for rigid ones. */
  size?: number
}) {
  // The working channel opens at 3 o'clock, the patient's right. Rigid tools pass the telescope there.
  const inside = useContext(InLumen)
  const park = size > 1.3 ? -5 : inside ? -3.2 : -1.5
  const route = (pose: Pose) => toolRoute(site, pose, { park })
  const shown = (pose: Pose) => out(pose.tool)
  if (kind === 'none') return null
  if (kind === 'forceps')
    return (
      <>
        <Round store={store} profile={line(0.95 * size)} route={route} opacity={shown}>
          <Steel rough={0.36} colour="#aab4bb" />
        </Round>
        <Cups store={store} route={route} size={size} />
      </>
    )
  if (kind === 'suction')
    return (
      <Round
        store={store}
        profile={[
          [0, 1.2 * size],
          [0, 1.6 * size],
          [300, 1.6 * size],
        ]}
        route={route}
        opacity={shown}
      >
        <meshPhysicalMaterial
          color="#d5e6ea"
          transparent
          opacity={0.72}
          roughness={0.18}
          clearcoat={0.7}
          side={DoubleSide}
        />
      </Round>
    )
  if (kind === 'cryo')
    return (
      <>
        <Round
          store={store}
          profile={[
            [6, 1.1],
            [7, 1.2],
            [300, 1.2],
          ]}
          route={route}
          opacity={shown}
        >
          <meshPhysicalMaterial color="#1f5fa8" roughness={0.35} clearcoat={0.5} />
        </Round>
        <Round
          store={store}
          profile={[
            [0, 0],
            [0.3, 0.8],
            [1.1, 1.15],
            [6.2, 1.15],
          ]}
          step={1}
          route={route}
          opacity={shown}
        >
          <Steel rough={0.2} colour="#e4ebef" />
        </Round>
        <Ice store={store} route={route} />
      </>
    )
  if (kind === 'snare')
    return (
      <>
        <Round store={store} profile={line(1.1)} route={route} opacity={shown}>
          <meshPhysicalMaterial color="#dfe7ea" roughness={0.3} clearcoat={0.5} />
        </Round>
        <Heat store={store} route={route} kind="cautery" gap={2} />
      </>
    )
  const shaft: Record<'apc' | 'cautery' | 'laser', string> = {
    apc: '#dfe9f2',
    cautery: '#3a4148',
    laser: '#e8edf0',
  }
  return (
    <>
      <Round
        store={store}
        profile={[
          [kind === 'laser' ? 7 : 3, 0.5],
          [kind === 'laser' ? 7 : 3, 1.15],
          [300, 1.15],
        ]}
        route={route}
        opacity={shown}
      >
        <meshPhysicalMaterial color={shaft[kind]} roughness={0.32} clearcoat={0.5} />
      </Round>
      {kind === 'apc' && (
        <Round
          store={store}
          profile={[
            [6, 1.22],
            [8.5, 1.22],
          ]}
          step={1}
          route={route}
          opacity={shown}
        >
          <meshPhysicalMaterial color="#111417" roughness={0.4} />
        </Round>
      )}
      <Round
        store={store}
        profile={
          kind === 'cautery'
            ? [
                [0, 0],
                [0.25, 0.75],
                [1, 1.1],
                [3.4, 1.1],
              ]
            : kind === 'apc'
              ? [
                  [0, 0.7],
                  [0, 1.1],
                  [3.2, 1.12],
                ]
              : [
                  [0, 0],
                  [0, 0.42],
                  [7.4, 0.42],
                ]
        }
        step={0.8}
        route={route}
        opacity={shown}
      >
        {kind === 'cautery' ? (
          <Steel rough={0.25} colour="#d8b878" />
        ) : kind === 'apc' ? (
          <meshPhysicalMaterial color="#f7f5ee" roughness={0.35} side={DoubleSide} />
        ) : (
          <meshPhysicalMaterial color="#bfe0ea" roughness={0.1} transparent opacity={0.85} />
        )}
      </Round>
      <Heat
        store={store}
        route={route}
        kind={kind}
        gap={kind === 'apc' ? 4 : kind === 'laser' ? 6 : 0.6}
      />
    </>
  )
}

/** Dilation balloon over a wire. */
export function Balloon({
  store,
  site,
  half,
  length = 40,
}: {
  store: PoseStore
  site: Site
  /** Half length of the narrowed wall: the balloon keeps a waist there until the scar gives. */
  half: number
  length?: number
}) {
  const park = useContext(InLumen) ? -3.2 : -1.5
  const route = (extra: number) => (pose: Pose) =>
    toolRoute(site, pose, { tip: pose.balloon + length / 2 + extra, reach: 0, park })
  const shown = (pose: Pose) => out(pose.balloon)
  return (
    <>
      <Round
        store={store}
        profile={line(0.45, 0.3)}
        route={(pose) => toolRoute(site, pose, { tip: pose.wire, reach: 0, park })}
        opacity={(pose) => out(pose.wire)}
      >
        <Steel rough={0.3} colour="#d9dfe3" />
      </Round>
      <Round store={store} profile={line(1.1)} route={route(6)} opacity={shown}>
        <meshPhysicalMaterial color="#e8eef0" roughness={0.3} clearcoat={0.4} />
      </Round>
      {[2, length - 2].map((s) => (
        <Round
          key={s}
          store={store}
          profile={[
            [s + 5, 1.25],
            [s + 7, 1.25],
          ]}
          step={1}
          route={route(6)}
          opacity={shown}
        >
          <Steel rough={0.4} colour="#d6b45e" />
        </Round>
      ))}
      <Round
        store={store}
        step={1.2}
        sides={36}
        profile={(pose) => {
          const full = Math.max(1.35, pose.inflate)
          const wall = pathTo(site.path).at(site.at).radius
          return Array.from({ length: 41 }, (_, i): [number, number] => {
            const behind = (i / 40) * length
            const end = Math.min(behind, length - behind)
            const cone = mix(1.25, full, smoothstep(0, 8, end))
            const along = pose.balloon + length / 2 - behind
            const window = 1 - smoothstep(0.25 * half, half, Math.abs(along))
            const room = wall * (1 - pose.ring * window) - pose.squeeze * 0.5 * window - 0.1
            return [behind, Math.max(1.25, Math.min(cone, room))]
          })
        }}
        route={route(0)}
        opacity={shown}
      >
        <meshPhysicalMaterial
          color="#a9dcf0"
          transparent
          opacity={0.42}
          roughness={0.08}
          clearcoat={1}
          side={DoubleSide}
          depthWrite={false}
        />
      </Round>
    </>
  )
}
