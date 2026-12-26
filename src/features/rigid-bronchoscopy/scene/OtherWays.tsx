import { useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  type Group,
  type Mesh,
  MeshPhysicalMaterial,
  Vector3,
} from 'three'

import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import type { RigidStore } from './pose'
import { smooth, STOMA, STOMA_RADIUS } from './space'
import { STOMA_GAP, type TissueUniforms } from './tissue'

/** A skin over rows of points, each row a closed ring. */
function skin(rows: Vector3[][], close = true) {
  const across = rows[0].length
  const position = new Float32Array(rows.length * across * 3)
  rows.forEach((row, i) => row.forEach((p, j) => p.toArray(position, (i * across + j) * 3)))
  const index: number[] = []
  for (let i = 0; i < rows.length - 1; i += 1)
    for (let j = 0; j < (close ? across : across - 1); j += 1) {
      const a = i * across + j
      const b = i * across + ((j + 1) % across)
      index.push(a, a + across, b, b, a + across, b + across)
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setIndex(index)
  geometry.computeVertexNormals()
  return geometry
}

/* ---------------------------------------------------------------- laryngoscope */

const HEEL = new Vector3(13, 156, 1.5)
const BLADE = new CatmullRomCurve3([
  HEEL,
  new Vector3(13, 132, 3.4),
  new Vector3(12.6, 106, 5),
  new Vector3(11.6, 80, 8),
  new Vector3(10.4, 61, 12.4),
  new Vector3(10, 55, 14.6),
])
const LEFT = new Vector3(1, 0, 0)

/** One plate of the blade: `at` gives its middle and half sizes across and through, by station. */
function plate(
  at: (u: number) => { across: number; through: number; half: number; thick: number },
  upright = false,
) {
  const rows: Vector3[][] = []
  const stations = 40
  for (let i = 0; i <= stations; i += 1) {
    const u = i / stations
    const middle = BLADE.getPointAt(u)
    const along = BLADE.getTangentAt(u)
    const normal = new Vector3().crossVectors(LEFT, along).normalize()
    const { across, through, half, thick } = at(u)
    middle.addScaledVector(LEFT, across).addScaledVector(normal, through)
    const [a, b] = upright ? [normal, LEFT] : [LEFT, normal]
    const ring: Vector3[] = []
    for (let k = 0; k < 16; k += 1) {
      const angle = (k / 16) * Math.PI * 2
      // A flat plate with rounded edges.
      const c = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** 0.45
      const s = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** 0.8
      ring.push(
        middle
          .clone()
          .addScaledVector(a, c * half)
          .addScaledVector(b, s * thick),
      )
    }
    rows.push(ring)
  }
  return skin(rows)
}

/** Curved blade in the left hand. It lies to the patient's left and lifts the tongue. */
export function Laryngoscope({ store }: { store: RigidStore }) {
  const group = useRef<Group>(null)
  const parts = useMemo(() => {
    const wall = (u: number) => 8.5 * (1 - smooth(0.55, 0.98, u)) + 0.4
    // The normal of the blade points away from the tongue.
    return [
      plate((u) => ({ across: 0, through: 0, half: 6.8 - 1.2 * u, thick: 0.8 })),
      plate(
        (u) => ({ across: 6 - 1.2 * u, through: wall(u) / 2, half: wall(u) / 2, thick: 0.7 }),
        true,
      ),
      plate((u) => ({
        across: 8.4 - 1.2 * u,
        through: wall(u),
        half: 2.6 * (1 - smooth(0.6, 0.98, u)) + 0.3,
        thick: 0.6,
      })),
    ]
  }, [])
  const steel = useMemo(
    () =>
      new MeshPhysicalMaterial({
        color: '#cfd6db',
        metalness: 0.92,
        roughness: 0.24,
        envMapIntensity: 1.6,
        side: DoubleSide,
      }),
    [],
  )
  useEffect(
    () => () => {
      parts.forEach((part) => part.dispose())
      steel.dispose()
    },
    [parts, steel],
  )
  usePoseFrame(store, ({ blade }) => {
    if (!group.current) return
    const away = 1 - smooth(0, 0.8, blade)
    group.current.visible = blade > 0.02
    // In along the tongue, then lifted along the handle.
    group.current.position.set(0, 125 * away, 26 * away - 3 * (1 - smooth(0.7, 1, blade)))
    group.current.rotation.x = 0.42 * away
  })
  return (
    <group ref={group}>
      {parts.map((part, i) => (
        <mesh key={i} geometry={part} material={steel} frustumCulled={false} />
      ))}
      <mesh position={[12.4, 74, 7.2]}>
        <sphereGeometry args={[1.5, 20, 14]} />
        <meshStandardMaterial color="#fffbe8" emissive="#fff3c4" emissiveIntensity={2.4} />
      </mesh>
      <group position={[HEEL.x, HEEL.y + 7, HEEL.z]} rotation={[Math.PI / 2 + 0.06, 0, 0]}>
        <mesh material={steel} position={[0, 3, 0]}>
          <cylinderGeometry args={[9, 9, 14, 40]} />
        </mesh>
        <mesh position={[0, 66, 0]}>
          <cylinderGeometry args={[12.5, 12.5, 112, 48]} />
          <meshPhysicalMaterial color="#8d969d" metalness={0.85} roughness={0.42} />
        </mesh>
        {[24, 36, 48, 60, 72, 84, 96, 108].map((at) => (
          <mesh key={at} position={[0, at, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[12.5, 0.9, 10, 48]} />
            <meshPhysicalMaterial color="#6d767d" metalness={0.8} roughness={0.5} />
          </mesh>
        ))}
        <mesh material={steel} position={[0, 124, 0]}>
          <sphereGeometry args={[12.5, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
    </group>
  )
}

/* ---------------------------------------------------------------- tracheal tube */

/** The way of the tube: tip low in the trachea, back past the larynx, out at the left corner. */
const TUBE_WAY = new CatmullRomCurve3(
  [
    [0, -66, 0.4],
    [0, -40, 0.6],
    [0, -10, 0],
    [1.4, 14, -2.6],
    [2.6, 30, -7],
    [3.4, 46, -10.5],
    [4.4, 62, -14.2],
    [6.4, 80, -20],
    [9, 98, -23],
    [12.6, 118, -18],
    [16, 138, -5.5],
    [18, 154, 6],
    [21, 172, 20],
    [26, 200, 42],
    [40, 300, 118],
    [80, 560, 316],
  ].map(([x, y, z]) => new Vector3(x, y, z)),
  false,
  'centripetal',
)
const TUBE = { length: 268, radius: 4.7, rings: 150, sides: 28, cuffFrom: 20, cuffTo: 46 }

const way = (() => {
  const total = TUBE_WAY.getLength()
  const count = 520
  const points = TUBE_WAY.getSpacedPoints(count)
  const at = (mm: number) => {
    const u = Math.min(count - 1.001, Math.max(0, (mm / total) * count))
    const i = Math.floor(u)
    return { i, f: u - i }
  }
  return {
    point: (mm: number, out: Vector3) => {
      const { i, f } = at(mm)
      return out.lerpVectors(points[i], points[i + 1], f)
    },
  }
})()

const here = new Vector3()
const ahead = new Vector3()
const side = new Vector3()
const up = new Vector3()

/** Writes rings of points round the way of the tube, from `from` mm on. */
function wrap(
  geometry: BufferGeometry,
  { from, length, rings, sides }: { from: number; length: number; rings: number; sides: number },
  radius: (mm: number) => number,
) {
  const position = geometry.getAttribute('position') as BufferAttribute
  const normal = geometry.getAttribute('normal') as BufferAttribute
  for (let i = 0; i <= rings; i += 1) {
    const mm = (i / rings) * length
    way.point(from + mm, here)
    way
      .point(from + mm + 1.2, ahead)
      .sub(here)
      .normalize()
    side.set(1, 0, 0).addScaledVector(ahead, -ahead.x).normalize()
    up.crossVectors(ahead, side)
    const r = radius(mm)
    for (let j = 0; j <= sides; j += 1) {
      const a = (j / sides) * Math.PI * 2
      const c = Math.cos(a)
      const s = Math.sin(a)
      const k = i * (sides + 1) + j
      const nx = side.x * c + up.x * s
      const ny = side.y * c + up.y * s
      const nz = side.z * c + up.z * s
      position.setXYZ(k, here.x + nx * r, here.y + ny * r, here.z + nz * r)
      normal.setXYZ(k, nx, ny, nz)
    }
  }
  position.needsUpdate = true
  normal.needsUpdate = true
}

function pipe(rings: number, sides: number) {
  const geometry = new BufferGeometry()
  const count = (rings + 1) * (sides + 1)
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3))
  const index: number[] = []
  for (let i = 0; i < rings; i += 1)
    for (let j = 0; j < sides; j += 1) {
      const a = i * (sides + 1) + j
      const b = a + sides + 1
      index.push(a, a + 1, b, b, a + 1, b + 1)
    }
  geometry.setIndex(index)
  return geometry
}

/** Tracheal tube with its cuff, drawn back along the way it lies in. */
export function TrachealTube({ store }: { store: RigidStore }) {
  const group = useRef<Group>(null)
  const connector = useRef<Mesh>(null)
  const parts = useMemo(
    () => ({ wall: pipe(TUBE.rings, TUBE.sides), cuff: pipe(36, 36), line: pipe(TUBE.rings, 8) }),
    [],
  )
  const materials = useMemo(
    () => ({
      wall: new MeshPhysicalMaterial({
        color: '#d9ebee',
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        transparent: true,
        opacity: 0.82,
      }),
      cuff: new MeshPhysicalMaterial({
        color: '#bfe0ea',
        roughness: 0.12,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.6,
      }),
      line: new MeshPhysicalMaterial({ color: '#2f6fb0', roughness: 0.4 }),
    }),
    [],
  )
  useEffect(
    () => () => {
      Object.values(parts).forEach((part) => part.dispose())
      Object.values(materials).forEach((material) => material.dispose())
    },
    [materials, parts],
  )
  const last = useRef('')
  usePoseFrame(store, ({ tube, drawn, cuff }) => {
    if (!group.current) return
    group.current.visible = tube > 0.5 && drawn < 330
    const key = `${drawn.toFixed(2)}/${cuff.toFixed(3)}`
    if (!group.current.visible || key === last.current) return
    last.current = key
    // The end is cut on the slant and rounded off.
    wrap(
      parts.wall,
      { ...TUBE, from: drawn },
      (mm) => TUBE.radius * (0.86 + 0.14 * smooth(0, 3, mm)),
    )
    wrap(parts.line, { ...TUBE, sides: 8, from: drawn }, () => 0.9)
    const line = parts.line.getAttribute('position') as BufferAttribute
    const wall = parts.wall.getAttribute('position') as BufferAttribute
    // The marker line runs along the side that faces the viewer.
    for (let i = 0; i <= TUBE.rings; i += 1) {
      const on = i * (TUBE.sides + 1) + Math.round(TUBE.sides * 0.44)
      way.point(drawn + (i / TUBE.rings) * TUBE.length, here)
      for (let j = 0; j <= 8; j += 1) {
        const k = i * 9 + j
        line.setXYZ(
          k,
          line.getX(k) + (wall.getX(on) - here.x) * 0.93,
          line.getY(k) + (wall.getY(on) - here.y) * 0.93,
          line.getZ(k) + (wall.getZ(on) - here.z) * 0.93,
        )
      }
    }
    const span = TUBE.cuffTo - TUBE.cuffFrom
    wrap(parts.cuff, { from: drawn + TUBE.cuffFrom, length: span, rings: 36, sides: 36 }, (mm) => {
      const u = mm / span
      const full = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.42
      const slack = 0.35 * (1 - cuff) * Math.abs(Math.sin(u * 11))
      return TUBE.radius + 0.15 + full * (3.7 * cuff + slack)
    })
    if (connector.current) {
      way.point(drawn + TUBE.length + 8, here)
      way
        .point(drawn + TUBE.length + 12, ahead)
        .sub(here)
        .normalize()
      connector.current.position.copy(here)
      connector.current.quaternion.setFromUnitVectors(up.set(0, 1, 0), ahead)
    }
  })
  return (
    <group ref={group}>
      <mesh geometry={parts.line} material={materials.line} frustumCulled={false} />
      <mesh geometry={parts.wall} material={materials.wall} frustumCulled={false} renderOrder={2} />
      <mesh geometry={parts.cuff} material={materials.cuff} frustumCulled={false} renderOrder={3} />
      <mesh ref={connector}>
        <cylinderGeometry args={[8, 6.4, 24, 36]} />
        <meshPhysicalMaterial color="#7fb8d8" roughness={0.3} clearcoat={0.8} />
      </mesh>
    </group>
  )
}

/* ---------------------------------------------------------------- stoma */

/** Healed tract from the skin of the neck to the trachea, with its rounded edge. */
export function StomaTract({
  uniforms,
  half = false,
}: {
  uniforms: TissueUniforms
  half?: boolean
}) {
  const { geometry, material } = useMemo(() => {
    const rows: Vector3[][] = []
    const around = 48
    // From the lining of the trachea (0) to the skin (1).
    const profile: [height: number, flare: number][] = [
      [0, 1.6],
      [0.06, 0.5],
      [0.16, 0],
      [0.5, 0],
      [0.8, 0.1],
      [0.92, 0.6],
      [0.99, 1.6],
      [1.005, 2.8],
    ]
    // The skin of the neck slopes up toward the breastbone.
    const skinAt = (y: number) => 25 - (y - STOMA[0]) * 0.27
    profile.forEach(([height, flare]) => {
      const ring: Vector3[] = []
      for (let j = 0; j <= around; j += 1) {
        const a = half ? -Math.PI / 2 + (j / around) * Math.PI : (j / around) * Math.PI * 2
        const r = STOMA_RADIUS + flare
        const y = STOMA[0] + Math.sin(a) * r
        ring.push(new Vector3(Math.cos(a) * r, y, 8.2 + (skinAt(y) - 8.2) * height))
      }
      rows.push(ring)
    })
    const shell = skin(rows, false)
    const wet = new MeshPhysicalMaterial({
      color: '#c4675e',
      roughness: 0.42,
      clearcoat: 0.6,
      clearcoatRoughness: 0.3,
      side: DoubleSide,
    })
    wet.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uStoma: uniforms.uStoma, uBarrel: uniforms.uBarrel })
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRest;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vRest;\nuniform vec4 uBarrel;\n${STOMA_GAP}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           // The barrel presses the upper edge of the opening aside.
           if (pressedGap(vRest, uBarrel) < 0.0) discard;
           diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.62, 0.52), smoothstep(20.0, 23.0, vRest.z));`,
        )
    }
    wet.customProgramCacheKey = () => 'rigid-stoma-tract'
    return { geometry: shell, material: wet }
  }, [half, uniforms])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
