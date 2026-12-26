import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber'
import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  ClampToEdgeWrapping,
  Color,
  DataTexture,
  DataUtils,
  DoubleSide,
  type Group,
  HalfFloatType,
  LinearFilter,
  type Mesh,
  type MeshBasicMaterial,
  MeshPhysicalMaterial,
  type PointLight,
  RGBAFormat,
  type Sprite,
  Vector4,
} from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StudioLight,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'
import { clamp } from '@/features/therapeutic-bronchoscopy/airway/space'
import { softDisc } from '@/features/therapeutic-bronchoscopy/airway/Tools'
import { paintWall } from '@/features/therapeutic-bronchoscopy/block/WallBlock'
import { fbm } from '@/features/therapeutic-bronchoscopy/tissue/noise'
import { wallLayers } from '@/features/therapeutic-bronchoscopy/tissue/thermal'

import { CELL, DEPTH, HALF_WIDTH, type HeatBlock, NX, NY, NZ, THICK } from '../engine/heatBlock'
import type { Hand } from '../engine/hand'
import type { Rig } from '../engine/rig'

const COLUMNS = 110
const BACK_ROWS = 40
const DOWN_ROWS = 60

/** Natural height of the surface, mm. */
export function relief(x: number, back: number, tumor: number) {
  return tumor > 0
    ? 0.62 * fbm(x / 3.6 + 4, back / 3.6, 1.7, 3, 11)
    : 0.16 * Math.sin(x * 0.95 + 0.8) + 0.1 * fbm(x, back, 0.4, 2, 5)
}

const uv = (a: string, b: string, depth: number) =>
  `vec2((${a} + ${HALF_WIDTH.toFixed(2)}) / ${(2 * HALF_WIDTH).toFixed(2)}, ${b} / ${depth.toFixed(2)})`
const FIELD = {
  cut: /* glsl */ `
uniform sampler2D uField;
uniform vec4 uBeam;
uniform vec3 uBeamColor;
vec4 field() { return texture2D(uField, ${uv('vTissue.x', 'vTissue.y', DEPTH)}); }
vec3 shine() {
  float r2 = (vTissue.x - uBeam.x) * (vTissue.x - uBeam.x) + vTissue.z * vTissue.z;
  float below = max(0.0, vTissue.y - uBeam.w);
  float wide = uBeam.y * uBeam.y * 0.5 + pow(below * 0.32, 2.0);
  return uBeamColor * exp(-r2 / wide) * exp(-below / uBeam.z) * step(uBeam.w - 0.1, vTissue.y);
}`,
  top: /* glsl */ `
uniform sampler2D uTop;
vec4 field() { return texture2D(uTop, ${uv('vTissue.x', 'vTissue.z', THICK)}); }
vec3 shine() { return vec3(0.0); }`,
}

function halfTexture(width: number, height: number) {
  const map = new DataTexture(
    new Uint16Array(width * height * 4),
    width,
    height,
    RGBAFormat,
    HalfFloatType,
  )
  map.minFilter = LinearFilter
  map.magFilter = LinearFilter
  map.wrapS = ClampToEdgeWrapping
  map.wrapT = ClampToEdgeWrapping
  return map
}

/** Faces of the block. `tissue` holds the place of each vertex in the tissue, for the paint. */
function buildFaces(tumor: number) {
  const make = (
    rows: number,
    columns: number,
    at: (u: number, v: number) => { p: number[]; t: number[]; n: number[] },
  ) => {
    const g = new BufferGeometry()
    const count = (rows + 1) * (columns + 1)
    const p = new Float32Array(count * 3)
    const t = new Float32Array(count * 3)
    const n = new Float32Array(count * 3)
    const index: number[] = []
    for (let i = 0; i <= rows; i += 1)
      for (let j = 0; j <= columns; j += 1) {
        const v = i * (columns + 1) + j
        const out = at(j / columns, i / rows)
        p.set(out.p, v * 3)
        t.set(out.t, v * 3)
        n.set(out.n, v * 3)
        if (i < rows && j < columns) {
          const b = v + columns + 1
          index.push(v, b, v + 1, v + 1, b, b + 1)
        }
      }
    g.setAttribute('position', new BufferAttribute(p, 3))
    g.setAttribute('tissue', new BufferAttribute(t, 3))
    g.setAttribute('normal', new BufferAttribute(n, 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2))
    const flat = g.attributes.uv
    for (let v = 0; v < count; v += 1)
      flat.setXY(v, (t[v * 3] + HALF_WIDTH) / (2 * HALF_WIDTH), t[v * 3 + 2] / THICK)
    g.setIndex(index)
    return g
  }
  const x = (u: number) => (u * 2 - 1) * HALF_WIDTH
  const front = make(DOWN_ROWS, COLUMNS, (u, v) => ({
    p: [x(u), relief(x(u), 0, tumor) - v * DEPTH, 0],
    t: [x(u), v * DEPTH, 0],
    n: [0, 0, 1],
  }))
  const side = (s: 1 | -1) =>
    make(DOWN_ROWS, 12, (u, v) => {
      const back = (s > 0 ? u : 1 - u) * THICK
      return {
        p: [s * HALF_WIDTH, relief(s * HALF_WIDTH, back, tumor) - v * DEPTH, -back],
        t: [s * HALF_WIDTH, v * DEPTH, back],
        n: [s, 0, 0],
      }
    })
  const top = make(BACK_ROWS, COLUMNS, (u, v) => {
    const back = (1 - v) * THICK
    return { p: [x(u), relief(x(u), back, tumor), -back], t: [x(u), 0, back], n: [0, 1, 0] }
  })
  const film = top.clone()
  return { front, top, film, left: side(-1), right: side(1) }
}

/** The tissue, painted from the live temperature field. */
function Tissue({
  rig,
  block,
  guide,
  onGrab,
}: {
  rig: Rig
  block: HeatBlock
  guide: boolean
  onGrab?: (x: number) => void
}) {
  const { tumor } = block
  const faces = useMemo(() => buildFaces(tumor), [tumor])
  const controls = useThree((state) => state.controls) as { enabled: boolean } | null
  useEffect(() => () => Object.values(faces).forEach((g) => g.dispose()), [faces])
  const made = useMemo(() => {
    const field = halfTexture(NX, NZ)
    const surface = halfTexture(NX, NY)
    const filmMap = new DataTexture(new Uint8Array(NX * NY * 4), NX, NY, RGBAFormat)
    filmMap.minFilter = LinearFilter
    filmMap.magFilter = LinearFilter
    const uniforms = {
      uField: { value: field },
      uTop: { value: surface },
      uTumor: { value: 0 },
      uGuide: { value: 1 },
      uBeam: { value: new Vector4(0, 1, 1, 0) },
      uBeamColor: { value: new Color(0, 0, 0) },
    }
    return {
      field,
      surface,
      filmMap,
      uniforms,
      cut: paintWall(
        new MeshPhysicalMaterial({ roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
        uniforms,
        'cut',
        { field: FIELD.cut, key: 'heat-bench' },
      ),
      top: paintWall(
        new MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.24 }),
        uniforms,
        'top',
        { field: FIELD.top, key: 'heat-bench' },
      ),
      film: new MeshPhysicalMaterial({
        color: '#7a0709',
        roughness: 0.12,
        clearcoat: 1,
        transparent: true,
        alphaMap: filmMap,
        depthWrite: false,
      }),
    }
  }, [])
  useEffect(
    () => () => {
      for (const part of [made.field, made.surface, made.filmMap, made.cut, made.top, made.film])
        part.dispose()
    },
    [made],
  )
  useFrame(() => {
    const { uniforms, field, surface, filmMap } = made
    uniforms.uTumor.value = tumor
    uniforms.uGuide.value = guide ? 1 : 0
    const half = DataUtils.toHalfFloat
    const columns = NX * NY
    const cut = field.image.data as unknown as Uint16Array
    for (let k = 0; k < NZ; k += 1)
      for (let i = 0; i < NX; i += 1) {
        const c = (k * NX + i) * 4
        const n = k * columns + i
        const gone = k < block.floor[i]
        cut[c] = half(block.warm[n])
        cut[c + 1] = half(gone ? 1 : block.dead(n))
        const crust = k - block.floor[i] < 1 ? block.char[i] : 0
        cut[c + 2] = half(Math.max(crust, Math.min(1.4, Math.max(0, block.peak[n] - 300) / 420)))
        cut[c + 3] = half(gone ? 1 : 0)
      }
    field.needsUpdate = true
    const top = surface.image.data as unknown as Uint16Array
    const film = filmMap.image.data as unknown as Uint8Array
    let wet = false
    for (let c = 0; c < columns; c += 1) {
      const n = Math.min(NZ - 1, block.floor[c]) * columns + c
      top[c * 4] = half(block.warm[n])
      top[c * 4 + 1] = half(block.floor[c] > 0 ? 0.75 : block.dead(n))
      top[c * 4 + 2] = half(block.char[c])
      top[c * 4 + 3] = half(0)
      film[c * 4 + 1] = Math.round(235 * clamp(block.film[c] / 0.35))
      wet ||= block.film[c] > 0
    }
    surface.needsUpdate = true
    filmMap.needsUpdate = true
    made.film.visible = wet

    const { source, x, color } = rig.hand
    const beam = uniforms.uBeam.value
    if (source?.kind === 'light') {
      const floor = block.craterAt(x)
      beam.set(x, source.spot, Math.max(0.25, source.reach), floor)
      const strength = clamp(source.power / 40, 0.3, 1.2) * source.enters * 1.6
      uniforms.uBeamColor.value.set(color).multiplyScalar(strength)
    } else uniforms.uBeamColor.value.setRGB(0, 0, 0)

    // The crater left by tissue that has vaporized.
    const place = faces.top.attributes.position as BufferAttribute
    const tissue = faces.top.attributes.tissue as BufferAttribute
    let moved = false
    for (let v = 0; v < place.count; v += 1) {
      const px = place.getX(v)
      const back = -place.getZ(v)
      const u = clamp((px + HALF_WIDTH) / CELL - 0.5, 0, NX - 1.001)
      const w = clamp(back / CELL - 0.5, 0, NY - 1.001)
      const i = Math.floor(u)
      const j = Math.floor(w)
      const f = (a: number, b: number) => block.floor[b * NX + a]
      const sunk =
        ((f(i, j) * (1 - u + i) + f(i + 1, j) * (u - i)) * (1 - w + j) +
          (f(i, j + 1) * (1 - u + i) + f(i + 1, j + 1) * (u - i)) * (w - j)) *
        CELL
      if (Math.abs(tissue.getY(v) - sunk) > 0.01) {
        moved = true
        tissue.setY(v, sunk)
        place.setY(v, relief(px, back, tumor) - sunk)
      }
    }
    if (moved) {
      place.needsUpdate = true
      tissue.needsUpdate = true
      faces.top.computeVertexNormals()
    }
  })
  useEffect(() => {
    faces.top.computeVertexNormals()
    faces.film.computeVertexNormals()
  }, [faces])

  const held = useRef(false)
  const grab = onGrab && {
    onPointerDown: (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation()
      held.current = true

      if (controls) controls.enabled = false
      onGrab(event.point.x)
      const up = () => {
        held.current = false
        if (controls) controls.enabled = true
        window.removeEventListener('pointerup', up)
        window.removeEventListener('pointercancel', up)
      }
      window.addEventListener('pointerup', up)
      window.addEventListener('pointercancel', up)
    },
    onPointerMove: (event: ThreeEvent<PointerEvent>) => {
      if (held.current) onGrab(event.point.x)
    },
  }
  return (
    <group {...grab}>
      <mesh geometry={faces.front} material={made.cut} />
      <mesh geometry={faces.left} material={made.cut} />
      <mesh geometry={faces.right} material={made.cut} />
      <mesh geometry={faces.top} material={made.top} />
      <mesh geometry={faces.film} material={made.film} position={[0, 0.09, 0]} renderOrder={2} />
    </group>
  )
}

const coat = (color: string, metal = 0, roughness = 0.3) => (
  <meshPhysicalMaterial color={color} metalness={metal} roughness={roughness} clearcoat={0.5} />
)

/** The tips, drawn from the point nearest the tissue upward. */
function Tip({ look }: { look: Hand['look'] }) {
  if (look === 'fiber')
    return (
      <>
        <mesh position={[0, 1.4, 0]}>
          <cylinderGeometry args={[0.3, 0.3, 2.8, 32]} />
          <meshPhysicalMaterial color="#cfe9f2" roughness={0.06} transparent opacity={0.85} />
        </mesh>
        <mesh position={[0, 3.6, 0]}>
          <cylinderGeometry args={[1.05, 0.75, 2.2, 40]} />
          {coat('#d3dae0', 0.85)}
        </mesh>
        <mesh position={[0, 34.6, 0]}>
          <cylinderGeometry args={[1.05, 1.05, 60, 40]} />
          {coat('#eef1f3')}
        </mesh>
      </>
    )
  if (look === 'argon')
    return (
      <>
        <mesh position={[0, 31, 0]}>
          <cylinderGeometry args={[1.15, 1.15, 62, 40, 1, true]} />
          <meshPhysicalMaterial color="#e9eef2" roughness={0.3} clearcoat={0.6} side={DoubleSide} />
        </mesh>
        <mesh position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.62, 0.62, 1.6, 32, 1, true]} />
          <meshPhysicalMaterial color="#6d747b" metalness={0.8} side={DoubleSide} />
        </mesh>
        {[3.2, 6.4].map((y) => (
          <mesh key={y} position={[0, y, 0]}>
            <cylinderGeometry args={[1.18, 1.18, 1.3, 40]} />
            {coat('#14181c')}
          </mesh>
        ))}
      </>
    )
  if (look === 'knife')
    return (
      <>
        <mesh position={[0, 1.7, 0]}>
          <cylinderGeometry args={[0.28, 0.2, 3.4, 24]} />
          {coat('#dfe5e8', 0.9, 0.2)}
        </mesh>
        <mesh position={[0, 3.9, 0]}>
          <cylinderGeometry args={[1.05, 0.7, 1.4, 40]} />
          {coat('#f3f5f6')}
        </mesh>
        <mesh position={[0, 34.4, 0]}>
          <cylinderGeometry args={[1.05, 1.05, 60, 40]} />
          {coat('#d7e8ee')}
        </mesh>
      </>
    )
  return (
    <>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[1.0, 0.95, 3, 40]} />
        {coat('#d9bd84', 0.75)}
      </mesh>
      <mesh position={[0, 0.34, 0]} scale={[1, 0.4, 1]}>
        <sphereGeometry args={[0.95, 40, 20]} />
        {coat('#d9bd84', 0.75)}
      </mesh>
      <mesh position={[0, 33, 0]}>
        <cylinderGeometry args={[1.2, 1.2, 60, 40]} />
        {coat('#27303a')}
      </mesh>
    </>
  )
}

const BOLTS = 11
const LINKS = 14
const PUFFS = 14

/** The tip over the tissue, with its beam, sparks, arcs and smoke. */
function Instrument({ rig, block }: { rig: Rig; block: HeatBlock }) {
  const root = useRef<Group>(null)
  const light = useRef<PointLight>(null)
  const beam = useRef<Mesh>(null)
  const arcs = useRef<Group>(null)
  const flash = useRef<Sprite>(null)
  const puffs = useRef<(Sprite | null)[]>([])
  const burst = useRef(9)
  const time = useRef(0)
  const { look } = rig.hand
  const cone = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(41 * 2 * 3), 3))
    const index: number[] = []
    for (let i = 0; i < 40; i += 1)
      index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    g.setIndex(index)
    return g
  }, [])
  const bolts = useMemo(
    () =>
      Array.from({ length: BOLTS }, () => {
        const g = new BufferGeometry()
        g.setAttribute('position', new BufferAttribute(new Float32Array(LINKS * 6), 3))
        const index: number[] = []
        for (let i = 0; i < LINKS - 1; i += 1)
          index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
        g.setIndex(index)
        return g
      }),
    [],
  )
  useEffect(
    () => () => {
      cone.dispose()
      bolts.forEach((g) => g.dispose())
    },
    [bolts, cone],
  )
  const popped = useRef<HeatBlock['popped']>(null)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    time.current += dt
    const { x, gap, source, color, aim, spot, reachesTissue } = rig.hand
    const crater = block.craterAt(x)
    const ground = relief(x, 0, block.tumor) - crater
    const height = look === 'fiber' || look === 'argon' ? relief(x, 0, block.tumor) + gap : ground
    root.current?.position.set(x, height, 0)
    const reach = height - ground
    const on = source !== null
    // Current below the voltage of a spark heats without light.
    const dark = source?.kind === 'contact' && source.spark === 0
    if (light.current) {
      light.current.intensity =
        on && reachesTissue && !dark ? (look === 'argon' ? 60 : look === 'fiber' ? 46 : 26) : 0
      light.current.color.set(look === 'fiber' ? color : look === 'argon' ? '#a99bff' : '#ffb25e')
      light.current.position.set(0, -reach + 1.2, 2)
    }
    if (beam.current) {
      beam.current.visible = look === 'fiber'
      const p = beam.current.geometry.attributes.position as BufferAttribute
      for (let i = 0; i <= 40; i += 1) {
        const a = (i / 40) * Math.PI * 2
        p.setXYZ(i * 2, Math.cos(a) * 0.28, 0, Math.sin(a) * 0.28)
        p.setXYZ(i * 2 + 1, Math.cos(a) * spot, -reach, Math.sin(a) * spot)
      }
      p.needsUpdate = true
      const m = beam.current.material as MeshBasicMaterial
      m.color.set(on ? color : aim)
      m.opacity = on ? 0.42 : 0.14
    }
    if (arcs.current) {
      const sparking = source?.kind === 'contact' && source.spark > 0
      const plasma = source?.kind === 'plasma'
      arcs.current.visible = plasma || sparking
      if (arcs.current.visible) {
        const wander = Math.floor(time.current * 24)
        const spread = plasma ? source.spread : 1.3
        bolts.forEach((g, k) => {
          // Try a few places and strike the wettest: arcs leave tissue that has dried.
          let best = { x: 0, z: 0, wet: -1 }
          for (let n = 0; n < 5; n += 1) {
            const s = k * 7.3 + wander * 1.7 + n * 3.1
            const a = (s * 0.618) % 1
            const r = spread * Math.sqrt((s * 0.7549) % 1) * 1.5
            const px = Math.cos(a * Math.PI * 2) * r
            const pz = Math.sin(a * Math.PI * 2) * r
            const wet = 1 - block.dryness(clamp(x + px, -HALF_WIDTH, HALF_WIDTH), 0.4)
            const value = wet - (r / spread) * 0.25
            if (value > best.wet) best = { x: px, z: pz, wet: value }
          }
          const drop = plasma ? reach : 0.25
          const p = g.attributes.position as BufferAttribute
          for (let i = 0; i < LINKS; i += 1) {
            const t = i / (LINKS - 1)
            const j = Math.sin(Math.PI * t) * (plasma ? 0.55 : 0.3)
            const bx = best.x * t ** 1.2 + j * fbm(t * 6, k * 3 + wander, 0.3, 2)
            const bz = best.z * t ** 1.2 + j * fbm(t * 6, k * 3 + wander, 7.3, 2)
            const w = 0.075 * (1 - 0.5 * t)
            p.setXYZ(i * 2, bx - w, 0.2 - t * (drop + 0.2), bz)
            p.setXYZ(i * 2 + 1, bx + w, 0.2 - t * (drop + 0.2), bz)
          }
          p.needsUpdate = true
        })
      }
    }
    // Smoke rises from tissue above the boiling point, and steam bursts throw a cloud.
    if (block.popped !== popped.current) {
      popped.current = block.popped
      if (block.popped) burst.current = 0
    }
    burst.current += dt
    const smoking = on && reachesTissue && block.surfaceAt(x) > 98
    puffs.current.forEach((sprite, i) => {
      if (!sprite) return
      const life = (time.current * 0.75 + i / PUFFS) % 1
      const strong = burst.current < 0.9 ? 1 - burst.current / 0.9 : 0
      const target = Math.max(smoking ? 0.26 : 0, strong * 0.75)
      const m = sprite.material as unknown as MeshBasicMaterial
      m.opacity += (target * Math.sin(Math.PI * life) - m.opacity) * Math.min(1, dt * 6)
      sprite.visible = m.opacity > 0.01
      const drift = strong > 0 ? 4 : 1.3
      sprite.position.set(
        Math.sin(i * 2.4) * drift * life,
        -reach + 0.4 + (strong > 0 ? 9 : 6) * life,
        Math.cos(i * 2.4) * drift * life,
      )
      const size = 1 + 4.2 * life
      sprite.scale.set(size, size, 1)
    })
    if (flash.current) {
      flash.current.visible = on && reachesTissue && !dark
      const size = (look === 'fiber' ? spot * 3 : 4.2) * (0.9 + 0.1 * Math.sin(time.current * 40))
      flash.current.scale.set(size, size, 1)
      flash.current.position.set(0, -reach + 0.15, 0.3)
      ;(flash.current.material as unknown as MeshBasicMaterial).color.set(
        look === 'fiber' ? color : look === 'argon' ? '#8f7dff' : '#ffb25e',
      )
    }
  }, -1)
  const disc = softDisc()
  const arcColor = look === 'argon' ? '#c9bfff' : '#ffd9a0'
  return (
    <group ref={root}>
      <Tip look={look} />
      <mesh ref={beam} geometry={cone} renderOrder={4} frustumCulled={false}>
        <meshBasicMaterial
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          side={DoubleSide}
        />
      </mesh>
      <group ref={arcs}>
        {bolts.map((g, i) => (
          <mesh key={i} geometry={g} renderOrder={5} frustumCulled={false}>
            <meshBasicMaterial
              color={arcColor}
              transparent
              opacity={0.95}
              blending={AdditiveBlending}
              depthWrite={false}
              side={DoubleSide}
            />
          </mesh>
        ))}
      </group>
      <sprite ref={flash} renderOrder={6}>
        <spriteMaterial
          map={disc}
          transparent
          opacity={0.5}
          blending={AdditiveBlending}
          depthWrite={false}
        />
      </sprite>
      {Array.from({ length: PUFFS }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            puffs.current[i] = node
          }}
          renderOrder={7}
        >
          <spriteMaterial map={disc} color="#dfe3e6" transparent opacity={0} depthWrite={false} />
        </sprite>
      ))}
      <pointLight ref={light} distance={26} decay={1.6} />
    </group>
  )
}

/** Runs the clock of the tissue and tells the page about it a few times a second. */
function Clock({ rig, report }: { rig: Rig; report: () => void }) {
  const { invalidate } = useThree()
  const quiet = useRef(9)
  const since = useRef(0)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    quiet.current = rig.pressed ? 0 : quiet.current + dt
    // Goes on for a while after the pedal is up, while the heat spreads.
    if (quiet.current < 12 && rig.step(dt)) {
      since.current += dt
      if (since.current > 0.12) {
        since.current = 0
        report()
      }
    }
    invalidate()
  }, -2)
  return null
}

function Ruler() {
  const x = -HALF_WIDTH - 0.9
  return (
    <>
      <mesh position={[x, -DEPTH / 2, 0.1]}>
        <boxGeometry args={[0.07, DEPTH, 0.07]} />
        <meshBasicMaterial color="#94a3b8" />
      </mesh>
      {Array.from({ length: DEPTH + 1 }, (_, i) => (
        <mesh key={i} position={[x - (i % 5 ? 0.25 : 0.45), -i, 0.1]}>
          <boxGeometry args={[i % 5 ? 0.5 : 0.9, 0.07, 0.07]} />
          <meshBasicMaterial color="#94a3b8" />
        </mesh>
      ))}
    </>
  )
}

export function BenchFallback({ children }: { children: ReactNode }) {
  return (
    <p className="flex h-full items-center justify-center p-8 text-center text-sm text-slate-300">
      {children}
    </p>
  )
}

/** A block of airway wall under an instrument, cut through the middle and heated live. */
/** Aims the camera and names the layers and depths. Names never cover each other, and are short on a phone. */
function Frame({
  tumor,
  room,
  panel,
  marks,
}: {
  tumor: number
  room: number
  panel: number
  marks: SceneLabel[]
}) {
  const size = useThree((state) => state.size)
  const narrow = size.width < 480
  // A phone needs more of its width for the names beside the block.
  const left = narrow ? panel * 1.6 : panel
  const width = (narrow ? 41 : 36) + left
  // The line of text over the bottom of the stage must not cover the block.
  const needed = DEPTH + room + 1.5
  const scale = Math.min(size.width / width, (size.height - 56) / needed)
  const height = size.height / scale
  // On a phone the readings lie over the top, so the block sits low.
  const spare = (height - needed - 56 / scale) * (narrow ? 0.85 : 0.5)
  const view = useMemo(
    () => ({
      position: [0.14, 0.3, 1] as [number, number, number],
      target: [0.8 - left / 2, room + spare - height / 2, 0] as [number, number, number],
    }),
    [height, left, room, spare],
  )
  const { cartilage, outside, artery } = wallLayers
  const layers: [string, number][] = [
    ['Tumor', tumor / 2],
    ['Mucosa', tumor + 0.6],
    ['Cartilage', tumor + (cartilage + outside) / 2],
    [narrow ? 'Fat' : 'Fat, outside the airway', tumor + (outside + artery) / 2],
    ['Artery', tumor + 7.2],
  ]
  const shown = layers.filter(([text, depth]) => depth < DEPTH && (text !== 'Tumor' || tumor > 0))
  const places: number[] = []
  for (const [, depth] of shown)
    places.push(Math.max(depth * scale, (places.at(-1) ?? -Infinity) + 23))
  return (
    <>
      <ViewControls view={view} width={width} height={height} minDistance={25} maxDistance={260} />
      <SceneLabels
        labels={[
          ...shown.map(
            ([text, depth], i): SceneLabel => ({
              text,
              at: [HALF_WIDTH, -depth, 0],
              dx: narrow ? 8 : 18,
              dy: places[i] - depth * scale + 0.01,
            }),
          ),
          ...[5, 10].map(
            (mm): SceneLabel => ({
              text: `${mm} mm`,
              at: [-HALF_WIDTH - 1.9, -mm, 0],
              dx: narrow ? -5 : -10,
              dy: 0.01,
            }),
          ),
          ...marks,
        ]}
      />
    </>
  )
}

export function Bench({
  rig,
  report,
  guide = true,
  label,
  fallback,
  onGrab,
  room = 11,
  panel = 0,
  marks = [],
  children,
}: {
  rig: Rig
  report: () => void
  /** Draws the line between living and dead tissue. */
  guide?: boolean
  label: string
  fallback: ReactNode
  /** Lets the learner drag the instrument along the tissue. */
  onGrab?: (x: number) => void
  /** Space kept free above the tissue, mm. */
  room?: number
  /** Room kept free on the left for a panel, mm. */
  panel?: number
  marks?: SceneLabel[]
  children?: ReactNode
}) {
  const { block } = rig
  return (
    <StageCanvas
      label={label}
      camera={{ position: [10, 12, 60], fov: 26, near: 1, far: 600 }}
      still={fallback}
    >
      <StudioLight />
      <Tissue rig={rig} block={block} guide={guide} onGrab={onGrab} />
      <Instrument key={rig.hand.look} rig={rig} block={block} />
      <Ruler />
      <Frame tumor={block.tumor} room={room} panel={panel} marks={marks} />
      {children}
      <Clock rig={rig} report={report} />
    </StageCanvas>
  )
}
