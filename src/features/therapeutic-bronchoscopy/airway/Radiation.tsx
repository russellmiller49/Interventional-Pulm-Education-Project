import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending,
  type Mesh,
  PlaneGeometry,
  type PointLight,
  ShaderMaterial,
  type Sprite,
  Vector3,
} from 'three'

import { DOSE_POINT, dose, dwells } from '../content/delayed'
import type { Pose } from './pose'
import { toolRoute } from './route'
import { Round } from './Round'
import type { Site } from './site'
import { add, pathTo, type Vec3 } from './space'
import type { PoseStore } from './store'
import { softDisc } from './Tools'

const MAX = 24

/** Where the catheter lies: in the middle of the airway, or `off` mm toward one side of the wall. */
const catheterAt = (site: Site, off: number) => (s: number) => {
  const f = pathTo(site.path).at(site.at + s)
  return { ...f, at: add(f.at, f.left, off) }
}

/**
 * Dose around a stepping source, drawn over the section: bright near the catheter, a white line
 * where the prescribed dose falls, a thin one at half of it.
 */
export function DoseField({
  store,
  site,
  length,
  off,
  cut,
  still,
}: {
  store: PoseStore
  site: Site
  /** Length over which the source stops, mm. */
  length: number
  off: number
  cut: boolean
  still: boolean
}) {
  const invalidate = useThree((state) => state.invalidate)
  const source = useRef<Sprite>(null)
  const lamp = useRef<PointLight>(null)
  const clock = useRef(0)
  const stops = useMemo(() => dwells(length), [length])
  const { geometry, material } = useMemo(() => {
    const middle = pathTo(site.path).at(site.at).at
    const plane = new PlaneGeometry(150, 150)
    plane.translate(middle[0], middle[1], 0.35)
    return {
      geometry: plane,
      material: new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        uniforms: {
          uStops: { value: Array.from({ length: MAX }, () => new Vector3()) },
          uCount: { value: 1 },
          uUnit: { value: 1 },
        },
        vertexShader:
          'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `
          uniform vec3 uStops[${MAX}];
          uniform int uCount;
          uniform float uUnit;
          varying vec2 vAt;
          void main() {
            float sum = 0.0;
            for (int i = 0; i < ${MAX}; i++) {
              if (i >= uCount) break;
              vec2 d = vAt - uStops[i].xy;
              sum += 1.0 / max(dot(d, d), 1.0);
            }
            float dose = sum / float(uCount) / uUnit;
            float x = log2(max(dose, 0.001));
            vec3 c = mix(vec3(0.16, 0.34, 0.95), vec3(0.62, 0.20, 0.85), smoothstep(-1.0, 0.0, x));
            c = mix(c, vec3(0.98, 0.32, 0.22), smoothstep(0.0, 1.0, x));
            c = mix(c, vec3(1.0, 0.86, 0.35), smoothstep(1.0, 2.4, x));
            float a = 0.52 * smoothstep(-1.7, 0.4, x);
            float w = fwidth(x);
            float full = 1.0 - smoothstep(w * 1.2, w * 2.4, abs(x));
            float halfway = 1.0 - smoothstep(w * 0.5, w * 1.4, abs(x + 1.0));
            c = mix(c, vec3(1.0), max(full, halfway * 0.8));
            a = max(a, max(full, halfway * 0.65));
            gl_FragColor = vec4(c, a);
          }`,
      }),
    }
  }, [site])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  useEffect(() => {
    const at = catheterAt(site, off)
    /* eslint-disable react-hooks/immutability -- three.js uniforms */
    const { uStops, uCount, uUnit } = material.uniforms
    stops.forEach((s, i) => (uStops.value[i] as Vector3).set(...at(s).at))
    uCount.value = stops.length
    uUnit.value =
      stops.reduce((sum, s) => sum + 1 / (s * s + DOSE_POINT ** 2), 0) / Math.max(stops.length, 1)
    /* eslint-enable react-hooks/immutability */
    invalidate()
  }, [invalidate, material, off, site, stops])
  useFrame((_, dt) => {
    clock.current += still ? 0 : Math.min(dt, 0.05)
    // The source goes in to the far end and stops at each place on the way back.
    const k = stops.length - 1 - (Math.floor(clock.current / 0.45) % stops.length)
    const p = catheterAt(site, off)(stops[Math.max(k, 0)])
    source.current?.position.set(...add(p.at, [0, 0, 1], cut ? 1.4 : 0))
    lamp.current?.position.set(...p.at)
    if (!still) invalidate()
  })
  return (
    <>
      {cut && <mesh geometry={geometry} material={material} renderOrder={5} />}
      <Round
        store={store}
        profile={[
          [0, 0],
          [0.4, 1],
          [190, 1],
        ]}
        route={() => (behind) => catheterAt(site, off)(length / 2 + 8 - behind)}
      >
        <meshPhysicalMaterial color="#f4f1e6" roughness={0.35} clearcoat={0.6} />
      </Round>
      <sprite ref={source} scale={cut ? [9, 9, 1] : [4, 4, 1]} renderOrder={9}>
        <spriteMaterial
          map={softDisc()}
          color="#fff2a8"
          transparent
          blending={AdditiveBlending}
          depthWrite={false}
          depthTest={!cut}
        />
      </sprite>
      <pointLight ref={lamp} color="#ffe27a" intensity={cut ? 120 : 20} distance={26} decay={1.6} />
    </>
  )
}

/** Dose at the wall nearest to the catheter, as a multiple of the prescribed dose. */
export function wallDose(site: Site, length: number, off: number) {
  const { radius } = pathTo(site.path).at(site.at)
  return dose(length, 0, Math.max(radius - Math.abs(off), 1.2))
}

/** Optical fiber with a 2 cm diffusing tip that shines red into the wall around it. */
export function DiffuserFiber({ store, site }: { store: PoseStore; site: Site }) {
  const tip = useRef<Mesh>(null)
  const halos = useRef<(Sprite | null)[]>([])
  const lamps = useRef<(PointLight | null)[]>([])
  const route = (pose: Pose) => toolRoute(site, pose, { park: -3.2 })
  const shown = (pose: Pose) => (pose.tool > -200 ? 1 : 0)
  useFrame(() => {
    const pose = store.current
    const on = pose.glow * shown(pose)
    const along = route(pose)
    halos.current.forEach((halo, i) => {
      if (!halo) return
      const p = along(1 + i * 4.5)
      halo.position.set(...(p.at as Vec3))
      halo.visible = on > 0.02
      halo.scale.setScalar(10 * on)
    })
    lamps.current.forEach((lamp, i) => {
      if (!lamp) return
      lamp.position.set(...(along(3 + i * 14).at as Vec3))
      lamp.intensity = 260 * on
    })
  })
  return (
    <>
      <Round
        store={store}
        profile={[
          [21, 0.62],
          [22, 0.9],
          [300, 0.9],
        ]}
        route={route}
        opacity={shown}
      >
        <meshPhysicalMaterial color="#dfe5ea" roughness={0.3} clearcoat={0.5} />
      </Round>
      <group ref={tip as never}>
        <Round
          store={store}
          profile={[
            [0, 0],
            [0.3, 0.6],
            [21, 0.62],
          ]}
          route={route}
          opacity={shown}
        >
          <meshStandardMaterial color="#ff5a4a" emissive="#ff2a1a" emissiveIntensity={0.9} />
        </Round>
      </group>
      {Array.from({ length: 5 }, (_, i) => (
        <sprite
          key={i}
          ref={(node) => {
            halos.current[i] = node
          }}
          renderOrder={8}
          visible={false}
        >
          <spriteMaterial
            map={softDisc()}
            color="#ff3322"
            transparent
            opacity={0.55}
            blending={AdditiveBlending}
            depthWrite={false}
          />
        </sprite>
      ))}
      {[0, 1].map((i) => (
        <pointLight
          key={i}
          ref={(node) => {
            lamps.current[i] = node
          }}
          color="#ff2a1a"
          intensity={0}
          distance={40}
          decay={1.4}
        />
      ))}
    </>
  )
}
