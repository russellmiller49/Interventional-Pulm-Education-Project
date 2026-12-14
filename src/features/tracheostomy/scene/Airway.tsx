import { useMemo } from 'react'
import { Color, DoubleSide, Vector3 } from 'three'

import { airwayRadius, surface } from './geometry'
import {
  cartilage,
  ringCount,
  ringRelief,
  tracheaBase as base,
  tracheaTop as top,
  wallAngle,
  wallPoint as point,
} from './trachea'

function wall(near: boolean, outside: boolean) {
  return surface(
    208,
    96,
    (u, v) => {
      const y = base + u * (top - base)
      const a = wallAngle(y, v, near)
      const wave = ringRelief(y, a)
      return point(a, y, airwayRadius + (outside ? 0.08 : 0.009 * (1 - wave)))
    },
    (u, v) => {
      const y = base + u * (top - base)
      const bands = ringRelief(y, wallAngle(y, v, near))
      const grain = Math.sin(93 * v + 3 * Math.sin(28 * u)) * Math.sin(77 * u + 17 * v)
      const shade =
        0.35 +
        0.095 * bands +
        0.045 * grain -
        0.22 * Math.sin(v * Math.PI) +
        0.08 * Math.sin(13 * v + 2 * y)
      return new Color(outside ? '#aa5e55' : '#813840').lerp(new Color('#ee937a'), shade)
    },
  )
}

// Build the shield from flared laminae meeting at a shallow anterior notch.
function shield(near: boolean) {
  return surface(30, 46, (u, v) => {
    const a = (near ? 1 : -1) * v * 2.24
    const notch = Math.exp(-v * v * 54)
    const y = 1.86 + 0.1 * v + u * (0.85 - 0.28 * notch + 0.23 * Math.exp(-((v - 0.92) ** 2) * 135))
    const r = 0.69 + u * 0.19 + 0.035 * Math.sin(v * 6)
    return new Vector3(Math.sin(a) * r * (1 - 0.33 * notch), y, Math.cos(a) * r + 0.1 * (1 - v))
  })
}

function TrachealWall({ near }: { near: boolean }) {
  const layers = useMemo(() => [wall(near, true), wall(near, false)], [near])
  const thyroid = useMemo(() => shield(near), [near])
  const cricoid = useMemo(
    () =>
      surface(50, 24, (u, v) => {
        const a = (near ? 1 : -1) * Math.PI * u
        const t = v * Math.PI * 2
        const h = 0.127 + 0.135 * u ** 2
        const bevel = Math.sqrt(Math.max(0, 1 - u ** 64))
        return point(a, 1.69 + h * (1 + bevel * Math.sin(t)), 0.677 + 0.078 * bevel * Math.cos(t))
      }),
    [near],
  )
  const context = {
    transparent: near,
    opacity: near ? 0.13 : 1,
    depthWrite: !near,
    side: DoubleSide,
  }
  return (
    <group>
      {layers.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          <meshStandardMaterial
            {...context}
            vertexColors
            roughness={0.64}
            opacity={near ? 0.048 : 1}
          />
        </mesh>
      ))}
      <mesh geometry={cricoid} receiveShadow>
        <meshStandardMaterial
          {...context}
          color="#f0c29f"
          roughness={0.52}
          opacity={near ? 0.65 : 1}
        />
      </mesh>
      <mesh geometry={thyroid} receiveShadow>
        <meshStandardMaterial
          {...context}
          color="#edbe9c"
          roughness={0.5}
          opacity={near ? 0.24 : 1}
        />
      </mesh>
    </group>
  )
}

export function Airway({ cut }: { cut: boolean }) {
  const bands = useMemo(
    () => Array.from({ length: ringCount }, (_, i) => cartilage(i + 1, cut)),
    [cut],
  )
  const epiglottis = useMemo(
    () =>
      surface(32, 24, (u, v) => {
        const width = 0.36 * Math.sqrt(1 - (2 * u - 1) ** 2) * (0.43 + 0.9 * u)
        const x = width * (2 * v - 1)
        return new Vector3(
          x,
          2.26 + 0.97 * u,
          0.44 + 0.16 * u - x * x * 1.15 + 0.07 * Math.sin(5 * u),
        )
      }),
    [],
  )
  const lining = useMemo(
    () =>
      surface(
        32,
        40,
        (u, v) => {
          const a = -v * Math.PI
          const radius = 0.61 - 0.28 * Math.sin(Math.PI * u) ** 2
          return point(a, top + u * 1.015, radius)
        },
        (u) => new Color('#a74750').lerp(new Color('#ffddb5'), Math.exp(-((u - 0.5) ** 2) * 310)),
      ),
    [],
  )
  // The cut surface spans the mucosa and cartilage instead of leaving
  // gaps between the laryngeal lumen and the flared outer shield.
  const larynxEdges = useMemo(
    () =>
      [0, 1].map((side) =>
        surface(
          66,
          6,
          (u, v) => {
            const radius = 0.61 - 0.28 * Math.sin(Math.PI * u) ** 2
            const edge = side === 0 ? 0.73 + u * 0.12 : 0.71
            return new Vector3(
              0,
              top + u * (side === 0 ? 0.77 : 0.99),
              (side === 0 ? 1 : -1) * (radius + v * (edge - radius)),
            )
          },
          (u, v) =>
            new Color('#973d43').lerp(
              new Color('#ffb098'),
              0.28 + 0.35 * v + 0.15 * Math.sin(u * 13),
            ),
        ),
      ),
    [],
  )
  const rims = useMemo(
    () =>
      [0, 1].map((v) =>
        surface(160, 4, (u, t) => {
          const y = base + u * (top - base)
          return point(wallAngle(y, v, false), y, airwayRadius + t * 0.09)
        }),
      ),
    [],
  )
  return (
    <group>
      {bands.map((geometry, i) => (
        <mesh key={i} geometry={geometry} receiveShadow>
          <meshStandardMaterial
            attach={cut ? 'material' : 'material-0'}
            side={DoubleSide}
            color="#e4b994"
            roughness={0.57}
          />
          {!cut && (
            <meshStandardMaterial
              attach="material-1"
              side={DoubleSide}
              color="#e4b994"
              roughness={0.57}
              transparent
              vertexColors
              depthWrite={false}
            />
          )}
        </mesh>
      ))}
      <TrachealWall near={false} />
      {!cut && <TrachealWall near />}
      {[...rims, ...larynxEdges].map((geometry, i) => (
        <mesh key={i} geometry={geometry}>
          <meshStandardMaterial
            vertexColors={i > 1}
            color={i > 1 ? '#ffffff' : '#dfa188'}
            roughness={0.58}
            side={DoubleSide}
          />
        </mesh>
      ))}
      <mesh geometry={lining} receiveShadow>
        <meshPhysicalMaterial vertexColors roughness={0.43} side={DoubleSide} />
      </mesh>
      <mesh geometry={epiglottis}>
        <meshPhysicalMaterial color="#dc827a" side={DoubleSide} roughness={0.4} />
      </mesh>
    </group>
  )
}
