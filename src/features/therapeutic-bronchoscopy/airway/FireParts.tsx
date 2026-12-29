import { useFrame, useThree } from '@react-three/fiber'
import { useContext, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  type Mesh,
  type PointLight,
  type Points,
  type Sprite,
  type SpriteMaterial,
} from 'three'

import { noise3 } from '../tissue/noise'
import { HIDDEN, type Pose } from './pose'
import type { Site } from './site'
import { add, clamp, mix, pathTo, smoothstep, type Vec3 } from './space'
import { type PoseStore, usePoseFrame } from './store'
import { InLumen, softDisc } from './Tools'

const OUTER = 5.7
const INNER = 4.25
const LENGTH = 130

/** Plastic tracheal tube with its cuff. In the cutaway its front half is taken away. */
export function TrachealTube({ store, site, cut }: { store: PoseStore; site: Site; cut: boolean }) {
  const wall = useRef<Mesh>(null)
  const cuff = useRef<Mesh>(null)
  const rows = 64
  const sides = 44
  const { tube, balloon } = useMemo(() => {
    const strip = (rings: number, colour: boolean) => {
      const g = new BufferGeometry()
      const n = rings * (sides + 1)
      g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3))
      if (colour) g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3), 3))
      const index: number[] = []
      for (let i = 0; i < rings - 1; i += 1)
        for (let j = 0; j < sides; j += 1) {
          const a = i * (sides + 1) + j
          index.push(a, a + sides + 1, a + 1, a + 1, a + sides + 1, a + sides + 2)
        }
      g.setIndex(index)
      return g
    }
    return { tube: strip(rows * 2, true), balloon: strip(26, false) }
  }, [])
  useEffect(
    () => () => {
      tube.dispose()
      balloon.dispose()
    },
    [balloon, tube],
  )
  usePoseFrame(store, (pose) => {
    const shown = pose.tube > HIDDEN + 20
    if (wall.current) wall.current.visible = shown
    if (cuff.current) cuff.current.visible = shown && pose.cuff > 0.05
    if (!shown) return
    const path = pathTo(site.path)
    const ring = (g: BufferGeometry, i: number, s: number, r: number, tint?: Color) => {
      const f = path.at(site.at + pose.tube - s)
      const position = g.attributes.position as BufferAttribute
      for (let j = 0; j <= sides; j += 1) {
        // 0 front, 90 patient's left.
        const a = cut ? Math.PI * (0.5 + j / sides) : (j / sides) * Math.PI * 2
        const p = add(add(f.at, f.front, Math.cos(a) * r), f.left, Math.sin(a) * r)
        const v = i * (sides + 1) + j
        position.setXYZ(v, ...p)
        if (tint) {
          const line = !cut && Math.abs(a - Math.PI) < 0.12
          const c = line ? new Color('#2f6fb4') : tint
          ;(g.attributes.color as BufferAttribute).setXYZ(v, c.r, c.g, c.b)
        }
      }
    }
    const clean = new Color('#d7ecef')
    const soot = new Color('#17100c')
    // Out along the outside to the tip, then back up the bore.
    for (let k = 0; k < rows; k += 1) {
      const s = LENGTH * (1 - k / (rows - 1)) ** 1.6
      const burnt = clamp(pose.fire * 1.6) * smoothstep(34, 0, s + 6 * noise3(s / 3, 1, 3))
      const tint = clean.clone().lerp(soot, burnt)
      ring(tube, k, s, s < 0.6 ? OUTER - 0.4 : OUTER, tint)
      ring(tube, rows * 2 - 1 - k, s, INNER, tint)
    }
    for (let k = 0; k < 26; k += 1) {
      const t = k / 25
      const s = 16 + 24 * t
      const room = path.at(site.at + pose.tube - s).radius - 0.5
      const swell = Math.sin(Math.PI * t) ** 0.35
      ring(balloon, k, s, mix(OUTER + 0.1, room, swell * pose.cuff))
    }
    for (const g of [tube, balloon]) {
      for (const attribute of Object.values(g.attributes)) attribute.needsUpdate = true
      g.computeVertexNormals()
    }
  })
  return (
    <>
      <mesh ref={wall} geometry={tube} frustumCulled={false} renderOrder={3}>
        <meshPhysicalMaterial
          vertexColors
          transparent
          opacity={0.72}
          roughness={0.28}
          clearcoat={0.7}
          side={DoubleSide}
        />
      </mesh>
      <mesh ref={cuff} geometry={balloon} frustumCulled={false} renderOrder={4}>
        <meshPhysicalMaterial
          color="#cfe9f2"
          transparent
          opacity={0.42}
          roughness={0.15}
          clearcoat={1}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
    </>
  )
}

const DOTS = 620

/** Oxygen as drifting dots: more of them, and warmer, as the airway gets richer in oxygen. */
export function OxygenCloud({
  store,
  site,
  still,
}: {
  store: PoseStore
  site: Site
  still: boolean
}) {
  const points = useRef<Points>(null)
  const invalidate = useThree((state) => state.invalidate)
  const seeds = useMemo(
    () =>
      Array.from({ length: DOTS }, (_, i) => {
        const h = (k: number) => {
          const x = Math.sin((i + 1) * (12.9898 + k * 7.13)) * 43758.5453
          return x - Math.floor(x)
        }
        return { s: h(1), r: Math.sqrt(h(2)) * 0.82, a: h(3) * Math.PI * 2, v: 0.5 + h(4) }
      }),
    [],
  )
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(DOTS * 3), 3))
    return g
  }, [])
  useEffect(() => () => geometry.dispose(), [geometry])
  const phase = useRef(0)
  usePoseFrame(store, () => {})
  useFrame((_, dt) => {
    if (!points.current) return
    const { oxygen } = store.current
    points.current.visible = oxygen > 0.01
    if (!points.current.visible) return
    if (!still) phase.current += Math.min(dt, 0.05)
    const path = pathTo(site.path)
    const position = geometry.attributes.position as BufferAttribute
    // Breathing in and out.
    const drift = Math.sin(phase.current * 1.4) * 9
    const count = Math.round(DOTS * clamp(oxygen))
    for (let i = 0; i < count; i += 1) {
      const { s, r, a, v } = seeds[i]
      const f = path.at(site.at - 72 + ((s * 118 + drift * v + phase.current * 2 + 236) % 118))
      const w = f.radius * r
      position.setXYZ(
        i,
        ...(add(add(f.at, f.left, Math.cos(a) * w), f.front, Math.sin(a) * w) as [
          number,
          number,
          number,
        ]),
      )
    }
    geometry.setDrawRange(0, count)
    // eslint-disable-next-line react-hooks/immutability -- three.js buffer
    position.needsUpdate = true
    const material = points.current.material as unknown as { color: Color }
    material.color.set('#2fb6f0').lerp(new Color('#ff7a1f'), smoothstep(0.38, 0.6, oxygen))
    if (!still) invalidate()
  })
  return (
    <points ref={points} geometry={geometry} frustumCulled={false} renderOrder={6}>
      <pointsMaterial
        map={softDisc()}
        size={5}
        transparent
        opacity={0.95}
        depthWrite={false}
        depthTest={false}
      />
    </points>
  )
}

let tongue: CanvasTexture | null = null
/** One tongue of flame, painted once. */
function flameTexture() {
  if (tongue || typeof document === 'undefined') return tongue
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const image = ctx.createImageData(128, 256)
    for (let y = 0; y < 256; y += 1)
      for (let x = 0; x < 128; x += 1) {
        const v = y / 255
        const wide = 0.44 * Math.sin(Math.PI * Math.min(v ** 1.7, 0.94)) ** 0.8 + 0.01
        const bend = 0.09 * noise3(v * 3, 2.3, 4) * (1 - v)
        const u = Math.abs(x / 127 - 0.5 - bend) / wide
        const body = clamp(1 - u) ** 0.8
        const heat = body * (0.45 + 0.55 * v)
        const i = (y * 128 + x) * 4
        image.data[i] = 255
        image.data[i + 1] = 60 + 190 * clamp(heat * 1.25)
        image.data[i + 2] = 10 + 190 * clamp((heat - 0.55) * 2.2)
        image.data[i + 3] = 255 * clamp(body * 1.4) * smoothstep(0, 0.22, v)
      }
    ctx.putImageData(image, 0, 0)
  }
  tongue = new CanvasTexture(canvas)
  return tongue
}

const FLAMES = 22

/** Flames that run from the tip of the tube up toward the oxygen, with smoke and light. */
export function AirwayFlame({
  store,
  site,
  still,
}: {
  store: PoseStore
  site: Site
  still: boolean
}) {
  const inside = useContext(InLumen)
  const group = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const sprites = useRef<(Sprite | null)[]>([])
  const smoke = useRef<(Sprite | null)[]>([])
  const time = useRef(0)
  const invalidate = useThree((state) => state.invalidate)
  usePoseFrame(store, () => {})
  useFrame((_, dt) => {
    if (!group.current) return
    const { fire, tube, tool, saline } = store.current
    const smoky = Math.max(fire, saline * 0.5)
    group.current.visible = smoky > 0.02
    if (!group.current.visible) return
    if (!still) time.current += Math.min(dt, 0.05)
    const path = pathTo(site.path)
    const root = site.at + (tube > HIDDEN + 20 ? tube : Math.max(tool, -30))
    const wander = (i: number, k: number) => noise3(time.current * 3.2 + i * 3.1, i * 1.7, k)
    sprites.current.forEach((sprite, i) => {
      if (!sprite) return
      const t = i / (FLAMES - 1)
      const f = path.at(root + 3 - 40 * fire * t)
      const across = (i % 3) - 1
      const p: Vec3 = add(
        add(f.at, f.left, across * 2.1 + wander(i, 1) * 1.6),
        f.front,
        wander(i, 2) * 2 + (inside ? 0 : 1.5),
      )
      sprite.position.set(...p)
      const size = (inside ? 6 : 10) * fire * (1.1 - 0.5 * t) * (0.75 + 0.5 * (wander(i, 3) + 0.5))
      sprite.scale.set(Math.max(size * 0.62, 0.01), Math.max(size * 1.5, 0.01), 1)
      ;(sprite.material as SpriteMaterial).rotation = wander(i, 4) * 0.5
      ;(sprite.material as SpriteMaterial).opacity = clamp(fire * 2) * (0.95 - 0.4 * t)
    })
    smoke.current.forEach((sprite, i) => {
      if (!sprite) return
      const t = (time.current * 0.35 + i / 9) % 1
      const f = path.at(root - 8 - 62 * t)
      sprite.position.set(...add(f.at, f.left, wander(i, 6) * 5))
      const size = 7 + 12 * t
      sprite.scale.set(size, size, 1)
      ;(sprite.material as SpriteMaterial).opacity = 0.4 * smoky * Math.sin(Math.PI * t)
    })
    if (light.current) {
      light.current.position.set(...add(path.at(root).at, [0, 0, 1], 5))
      light.current.intensity = fire * (inside ? 260 : 900) * (0.85 + 0.3 * wander(3, 9))
    }
    if (!still) invalidate()
  })
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: 9 }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            smoke.current[i] = node
          }}
          renderOrder={7}
        >
          <spriteMaterial map={softDisc()} color="#4a4744" transparent depthWrite={false} />
        </sprite>
      ))}
      {Array.from({ length: FLAMES }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            sprites.current[i] = node
          }}
          center={[0.5, 0.15]}
          renderOrder={8}
        >
          <spriteMaterial
            map={flameTexture()}
            transparent
            blending={AdditiveBlending}
            depthWrite={false}
            depthTest={false}
          />
        </sprite>
      ))}
      <pointLight ref={light} color="#ff9a3c" distance={90} decay={1.5} />
    </group>
  )
}

/** Saline running down the wall to the lung. */
export function Saline({ store, site }: { store: PoseStore; site: Site }) {
  const sprites = useRef<(Sprite | null)[]>([])
  usePoseFrame(store, ({ saline }: Pose) => {
    const path = pathTo(site.path)
    sprites.current.forEach((sprite, i) => {
      if (!sprite) return
      const t = (saline * 2.2 + i / 26) % 1
      sprite.visible = saline > 0.02 && saline < 0.99
      const f = path.at(site.at - 70 + 100 * t)
      sprite.position.set(
        ...add(add(f.at, f.left, Math.sin(i * 2.4) * 4.2), f.front, Math.cos(i * 1.7) * 2),
      )
    })
  })
  return (
    <>
      {Array.from({ length: 26 }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            sprites.current[i] = node
          }}
          scale={[1.8, 5, 1]}
          renderOrder={9}
          visible={false}
        >
          <spriteMaterial
            map={softDisc()}
            color="#bfe6ff"
            transparent
            opacity={0.85}
            depthWrite={false}
            depthTest={false}
          />
        </sprite>
      ))}
    </>
  )
}
