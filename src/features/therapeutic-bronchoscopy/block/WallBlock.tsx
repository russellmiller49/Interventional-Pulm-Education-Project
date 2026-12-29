import { useFrame, useThree } from '@react-three/fiber'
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
  MeshPhysicalMaterial,
  type PointLight,
  RGBAFormat,
  type WebGLProgramParametersWithUniforms,
} from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import {
  SceneLabels,
  StageCanvas,
  StudioLight,
  ViewControls,
} from '@/features/procedure-course/stage/Stage'

import { NOISE } from '../airway/material'
import { fbm } from '../tissue/noise'
import { CELL, type Energy, NR, NZ, type ThermalBlock, wallLayers } from '../tissue/thermal'
import { DEPTH, HALF_WIDTH, surfaceHeight, THICK } from './shape'

const COLUMNS = 110
const BACK_ROWS = 40
const DOWN_ROWS = 60

/** What the instrument is doing. Read on every frame, so it lives outside React. */
export interface Firing {
  energy: Energy
  /** Watts; 1 for the cryoprobe. 0 when the pedal is up. */
  power: number
}

/** Reads the temperature field, which is round about the instrument. */
const FIELD = /* glsl */ `
uniform sampler2D uField;
vec4 field() {
  float r = length(vec2(vTissue.x, vTissue.z));
  return texture2D(uField, vec2(r / ${(NR * CELL).toFixed(2)}, vTissue.y / ${(NZ * CELL).toFixed(2)}));
}
vec3 shine() { return vec3(0.0); }
`

const PAINT = /* glsl */ `
uniform float uTumor;
uniform float uGuide;
varying vec3 vTissue; // x across, depth under the natural surface, distance behind the front face
vec2 cell(vec3 p) { // distance to the nearest and second nearest seed
  vec3 i = floor(p), f = fract(p);
  vec2 d = vec2(9.0);
  for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) for (int c = -1; c <= 1; c++) {
    vec3 g = vec3(a, b, c);
    vec3 o = vec3(hash31(i + g), hash31(i + g + 31.7), hash31(i + g + 57.3));
    float e = length(g + o - f);
    if (e < d.x) d = vec2(e, d.x); else if (e < d.y) d.y = e;
  }
  return d;
}
vec3 wall(vec3 p) {
  float wobble = 0.35 * (fbm(vec3(p.x * 0.28, 3.0, p.z * 0.28)) - 0.5);
  float d = p.y - uTumor - wobble;
  vec3 c;
  if (d < 0.0) {
    float swirl = fbm(p * 0.42 + 1.4 * vec3(fbm(p * 0.22), fbm(p * 0.22 + 9.0), 0.0));
    c = mix(vec3(0.70, 0.36, 0.30), vec3(0.88, 0.60, 0.50), smoothstep(0.3, 0.7, swirl));
    c = mix(c, vec3(0.93, 0.74, 0.63), 0.5 * (0.5 + 0.5 * sin(30.0 * swirl)) * smoothstep(0.35, 0.6, fbm(p * 0.8)));
    c = mix(c, vec3(0.50, 0.06, 0.06), smoothstep(0.68, 0.80, fbm(p * 1.7 + 21.0)) * 0.75);
    c = mix(c, vec3(0.62, 0.20, 0.17), smoothstep(-0.5, 0.0, d));
    return c;
  }
  // Mucosa and submucosa with glands and small vessels.
  float fibers = fbm(vec3(p.x * 0.6, d * 7.0, p.z * 0.6));
  c = mix(vec3(0.86, 0.52, 0.48), vec3(0.96, 0.75, 0.68), fibers);
  vec2 gland = cell(vec3(p.x, d * 1.3, p.z) * 1.5);
  c = mix(c, vec3(0.66, 0.33, 0.46), (1.0 - smoothstep(0.20, 0.34, gland.x)) * step(0.35, d) * 0.7);
  c = mix(c, vec3(0.62, 0.20, 0.30), 1.0 - smoothstep(0.10, 0.20, d));
  // Outside the cartilage: fat in lobules, and fibrous tissue.
  vec2 fat = cell(p * 0.85);
  vec3 outer = mix(vec3(0.94, 0.78, 0.42), vec3(0.98, 0.88, 0.60), fbm(p * 1.2));
  outer = mix(vec3(0.93, 0.80, 0.70), outer, smoothstep(0.03, 0.14, fat.y - fat.x));
  c = mix(c, outer, smoothstep(${wallLayers.outside.toFixed(1)} - 0.1, ${wallLayers.outside.toFixed(1)} + 0.2, d));
  // Rings, cut across, with fibrous tissue between them.
  float along = mod(p.x + 3.1, 6.2) - 3.1;
  float mid = d - ${((wallLayers.cartilage + wallLayers.outside) / 2).toFixed(2)};
  float half_ = ${((wallLayers.outside - wallLayers.cartilage) / 2).toFixed(2)};
  float ring = length(max(vec2(abs(along) - 1.6, abs(mid) - half_ + 0.55), 0.0)) - 0.55;
  vec2 lacuna = cell(p * 3.4);
  vec3 cartilage = mix(vec3(0.80, 0.86, 0.88), vec3(0.93, 0.95, 0.94), fbm(p * 0.9));
  cartilage = mix(cartilage, vec3(0.58, 0.66, 0.76), (1.0 - smoothstep(0.12, 0.2, lacuna.x)) * 0.55);
  c = mix(c, vec3(0.90, 0.66, 0.60), 1.0 - smoothstep(0.0, 0.16, ring));
  c = mix(c, cartilage, 1.0 - smoothstep(-0.12, 0.0, ring));
  // Artery: a layered wall, then blood.
  float a = d - ${wallLayers.artery.toFixed(1)};
  float lamella = 0.5 + 0.5 * sin(a * 34.0 + 3.0 * fbm(p * 0.8));
  c = mix(c, mix(vec3(0.90, 0.62, 0.55), vec3(0.97, 0.80, 0.72), lamella), smoothstep(-0.06, 0.06, a));
  vec3 blood = mix(vec3(0.42, 0.015, 0.02), vec3(0.60, 0.05, 0.05), fbm(p * 0.8 + 5.0));
  c = mix(c, blood, smoothstep(-0.05, 0.05, d - ${wallLayers.blood.toFixed(1)}));
  return c;
}
`

/**
 * Paints living, dead, charred and frozen tissue from a temperature field. `field()` returns
 * temperature, share killed, char, and 1 where the tissue has gone; `shine()` adds light.
 */
export function paintWall(
  material: MeshPhysicalMaterial,
  uniforms: Record<string, { value: unknown }>,
  face: 'top' | 'cut',
  { field, key }: { field: string; key: string } = { field: FIELD, key: 'wall-block' },
) {
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 tissue;\nvarying vec3 vTissue;',
      )
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTissue = tissue;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}${PAINT}${field}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         vec4 f = field();
         float temp = f.r, dead = f.g, seared = f.b;
         ${face === 'cut' ? 'if (f.a > 0.5) discard;' : ''}
         vec3 c = ${face === 'top' ? 'wall(vTissue + vec3(0.0, 0.02, 0.0))' : 'wall(vTissue)'};
         ${
           face === 'top'
             ? 'if (uTumor < 0.1 && vTissue.y < 0.2) c = mix(vec3(0.84, 0.42, 0.38), vec3(0.93, 0.60, 0.54), fbm(vTissue * vec3(0.5, 1.0, 1.6)));'
             : ''
         }
         float grain = fbm(vTissue * 2.4);
         vec3 cooked = mix(vec3(0.95, 0.90, 0.80), vec3(0.78, 0.66, 0.50), grain);
         c = mix(c, mix(cooked, c * 1.15, 0.22), smoothstep(0.35, 0.8, dead) * step(-15.0, -abs(min(temp, 0.0)) ));
         c = mix(c, vec3(0.10, 0.07, 0.055) + 0.10 * grain, smoothstep(0.30, 0.75, seared + 0.25 * (grain - 0.5)));
         float ice = smoothstep(0.5, -2.5, temp);
         float needles = ridge(vTissue * vec3(1.3, 1.3, 1.3)) * 0.5 + 0.5 * fbm(vTissue * 3.0);
         c = mix(c, mix(vec3(0.62, 0.80, 0.94), vec3(0.97, 0.99, 1.0), needles), ice * 0.80);
         ${
           face === 'cut'
             ? `
         float hot = smoothstep(43.0, 98.0, temp);
         c = mix(c, mix(vec3(1.0, 0.62, 0.22), vec3(1.0, 0.90, 0.62), hot), hot * 0.34);
         // The line between tissue that lives and tissue that does not.
         float w = max(fwidth(dead), 1e-4) * 1.4;
         float line = 1.0 - smoothstep(w, w * 2.0, abs(dead - 0.63));
         c = mix(c, vec3(1.0, 0.95, 0.25), line * uGuide);
         float cold = 1.0 - smoothstep(max(fwidth(temp), 0.01) * 1.2, max(fwidth(temp), 0.01) * 2.4, abs(temp + 1.0));
         c = mix(c, vec3(0.10, 0.45, 0.85), cold * uGuide * step(0.02, ice + step(temp, 5.0)));`
             : ''
         }
         diffuseColor.rgb = pow(clamp(c, 0.0, 1.0), vec3(${face === 'cut' ? '2.15' : '1.9'}));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         totalEmissiveRadiance += diffuseColor.rgb * ${face === 'cut' ? '0.34' : '0.06'};
         totalEmissiveRadiance += vec3(1.0, 0.34, 0.06) * smoothstep(180.0, 420.0, field().r) * 1.6 + shine();`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        face === 'top'
          ? `#include <normal_fragment_maps>
             { float e = 0.12; vec3 q = vTissue * 1.6; float h0 = fbm(q);
               vec3 g = vec3(fbm(q + vec3(e, 0, 0)), fbm(q + vec3(0, e, 0)), fbm(q + vec3(0, 0, e))) - h0;
               normal = normalize(normal - (viewMatrix * vec4(g.x, 0.0, -g.z, 0.0)).xyz * 2.2); }`
          : '#include <normal_fragment_maps>',
      )
  }
  material.customProgramCacheKey = () => `${key}-${face}`
  return material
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
    g.setIndex(index)
    return g
  }
  const x = (u: number) => (u * 2 - 1) * HALF_WIDTH
  const front = make(DOWN_ROWS, COLUMNS, (u, v) => {
    const h = surfaceHeight(x(u), 0, tumor)
    return { p: [x(u), h - v * DEPTH, 0], t: [x(u), v * DEPTH, 0], n: [0, 0, 1] }
  })
  const side = (s: 1 | -1) =>
    make(DOWN_ROWS, 12, (u, v) => {
      const back = (s > 0 ? u : 1 - u) * THICK
      const h = surfaceHeight(s * HALF_WIDTH, back, tumor)
      return {
        p: [s * HALF_WIDTH, h - v * DEPTH, -back],
        t: [s * HALF_WIDTH, v * DEPTH, back],
        n: [s, 0, 0],
      }
    })
  const top = make(BACK_ROWS, COLUMNS, (u, v) => {
    const back = (1 - v) * THICK
    return { p: [x(u), surfaceHeight(x(u), back, tumor), -back], t: [x(u), 0, back], n: [0, 1, 0] }
  })
  return { front, top, left: side(-1), right: side(1) }
}

const surfaceOf = { cautery: 0.05, argon: 3, ndyag: 9.5, cryo: -1 } satisfies Record<Energy, number>

/** The block itself, painted from the live temperature field. */
function Block({ block, guide }: { block: ThermalBlock; guide: boolean }) {
  const { tumor } = block.layers
  const faces = useMemo(() => buildFaces(tumor), [tumor])
  useEffect(() => () => Object.values(faces).forEach((g) => g.dispose()), [faces])
  const { texture, uniforms, cut, top } = useMemo(() => {
    const data = new Uint16Array(NR * NZ * 4)
    const map = new DataTexture(data, NR, NZ, RGBAFormat, HalfFloatType)
    map.minFilter = LinearFilter
    map.magFilter = LinearFilter
    map.wrapS = ClampToEdgeWrapping
    map.wrapT = ClampToEdgeWrapping
    const u = { uField: { value: map }, uTumor: { value: 0 }, uGuide: { value: 1 } }
    return {
      texture: map,
      uniforms: u,
      cut: paintWall(
        new MeshPhysicalMaterial({ roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
        u,
        'cut',
      ),
      top: paintWall(
        new MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.8, clearcoatRoughness: 0.24 }),
        u,
        'top',
      ),
    }
  }, [])
  useEffect(
    () => () => {
      texture.dispose()
      cut.dispose()
      top.dispose()
    },
    [cut, texture, top],
  )
  useFrame(() => {
    /* eslint-disable react-hooks/immutability -- three.js buffers and uniforms */
    uniforms.uTumor.value = tumor
    uniforms.uGuide.value = guide ? 1 : 0
    const data = texture.image.data as unknown as Uint16Array
    const half = DataUtils.toHalfFloat
    for (let k = 0; k < NZ; k += 1)
      for (let i = 0; i < NR; i += 1) {
        const c = (k * NR + i) * 4
        const n = k * NR + i
        data[c] = half(block.temperatureAt(i, k))
        data[c + 1] = half(block.gone[n] ? 1 : block.deadAt(i, k))
        data[c + 2] = half(Math.min(1.4, Math.max(0, block.peak[n] - 240) / 420))
        data[c + 3] = half(block.gone[n])
      }
    texture.needsUpdate = true
    // The crater under a beam that has vaporized tissue.
    const place = faces.top.attributes.position as BufferAttribute
    const tissue = faces.top.attributes.tissue as BufferAttribute
    let moved = false
    for (let v = 0; v < place.count; v += 1) {
      const x = place.getX(v)
      const back = -place.getZ(v)
      const cell = Math.max(0, Math.hypot(x, back) / CELL - 0.5)
      const a = Math.min(NR - 1, Math.floor(cell))
      const b = Math.min(NR - 1, a + 1)
      const sunk = (block.floor[a] + (block.floor[b] - block.floor[a]) * (cell - a)) * CELL
      if (Math.abs(tissue.getY(v) - sunk) > 0.01) {
        moved = true
        tissue.setY(v, sunk)
        place.setY(v, surfaceHeight(x, back, tumor) - sunk)
      }
    }
    if (moved) {
      place.needsUpdate = true
      tissue.needsUpdate = true
      faces.top.computeVertexNormals()
    }
    /* eslint-enable react-hooks/immutability */
  })
  useEffect(() => {
    faces.top.computeVertexNormals()
  }, [faces])
  return (
    <>
      <mesh geometry={faces.front} material={cut} />
      <mesh geometry={faces.left} material={cut} />
      <mesh geometry={faces.right} material={cut} />
      <mesh geometry={faces.top} material={top} />
    </>
  )
}

const shaft = (colour: string, metal = 0) => (
  <meshPhysicalMaterial color={colour} metalness={metal} roughness={0.3} clearcoat={0.5} />
)

/** The tip of the instrument over the tissue. */
function Instrument({ block, firing }: { block: ThermalBlock; firing: React.RefObject<Firing> }) {
  const group = useRef<Group>(null)
  const beam = useRef<Mesh>(null)
  const arcs = useRef<Group>(null)
  const ice = useRef<Mesh>(null)
  const light = useRef<PointLight>(null)
  const { energy } = firing.current
  const bolts = useMemo(
    () =>
      Array.from({ length: 9 }, () => {
        const g = new BufferGeometry()
        g.setAttribute('position', new BufferAttribute(new Float32Array(14 * 2 * 3), 3))
        const index: number[] = []
        for (let i = 0; i < 13; i += 1)
          index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
        g.setIndex(index)
        return g
      }),
    [],
  )
  useEffect(() => () => bolts.forEach((g) => g.dispose()), [bolts])
  const time = useRef(0)
  useFrame((_, dt) => {
    time.current += Math.min(dt, 0.05)
    const { power } = firing.current
    const on = power > 0 && energy !== 'cryo'
    const sunk = block.floor[0] * CELL
    if (group.current)
      group.current.position.y = surfaceOf[energy] - (energy === 'cautery' ? sunk : 0)
    if (beam.current) beam.current.visible = on || energy === 'ndyag'
    if (light.current) {
      light.current.intensity = on ? (energy === 'argon' ? 60 : energy === 'ndyag' ? 45 : 26) : 0
      light.current.position.set(0, 1 - sunk, 2)
    }
    if (ice.current) {
      const r = Math.max(0, block.iceDepth) * 0.62
      ice.current.visible = energy === 'cryo' && r > 0.3
      ice.current.scale.set(1.5 + r * 0.55, 0.9 + r * 0.75, 1.5 + r * 0.55)
    }
    if (arcs.current) {
      arcs.current.visible = on
      const wander = Math.floor(time.current * 24)
      bolts.forEach((g, k) => {
        const a = (k / bolts.length) * Math.PI * 2 + wander * 0.37
        const reach = 0.5 + 2.3 * ((k * 0.618 + wander * 0.271) % 1) ** 0.7
        const p = g.attributes.position as BufferAttribute
        for (let i = 0; i < 14; i += 1) {
          const t = i / 13
          const j = Math.sin(Math.PI * t) * 0.55
          const x = Math.cos(a) * reach * t ** 1.2 + j * fbm(t * 6, k * 3 + wander, 0.3, 2)
          const z = Math.sin(a) * reach * t ** 1.2 + j * fbm(t * 6, k * 3 + wander, 7.3, 2)
          const w = 0.075 * (1 - 0.5 * t)
          p.setXYZ(i * 2, x - w, -t * (surfaceOf.argon + sunk), z)
          p.setXYZ(i * 2 + 1, x + w, -t * (surfaceOf.argon + sunk), z)
        }

        p.needsUpdate = true
      })
    }
  })
  return (
    <>
      <group ref={group}>
        {energy === 'cautery' && (
          <>
            <mesh position={[0, 1.6, 0]}>
              <cylinderGeometry args={[1.05, 0.95, 3.2, 40]} />
              {shaft('#d9bd84', 0.75)}
            </mesh>
            <mesh position={[0, 0, 0]} scale={[1, 0.35, 1]}>
              <sphereGeometry args={[0.95, 40, 20]} />
              {shaft('#d9bd84', 0.75)}
            </mesh>
            <mesh position={[0, 13, 0]}>
              <cylinderGeometry args={[1.2, 1.2, 20, 40]} />
              {shaft('#27303a')}
            </mesh>
          </>
        )}
        {energy === 'argon' && (
          <>
            <mesh position={[0, 11, 0]}>
              <cylinderGeometry args={[1.15, 1.15, 22, 40, 1, true]} />
              <meshPhysicalMaterial
                color="#e9eef2"
                roughness={0.3}
                clearcoat={0.6}
                side={DoubleSide}
              />
            </mesh>
            {[3.2, 6.4].map((y) => (
              <mesh key={y} position={[0, y, 0]}>
                <cylinderGeometry args={[1.18, 1.18, 1.3, 40]} />
                {shaft('#14181c')}
              </mesh>
            ))}
            <group ref={arcs}>
              {bolts.map((g, i) => (
                <mesh key={i} geometry={g} frustumCulled={false} renderOrder={5}>
                  <meshBasicMaterial
                    color={i % 3 ? '#a493ff' : '#e6e0ff'}
                    transparent
                    opacity={0.95}
                    blending={AdditiveBlending}
                    depthWrite={false}
                    side={DoubleSide}
                  />
                </mesh>
              ))}
              <mesh position={[0, -surfaceOf.argon * 0.55, 0]} renderOrder={4}>
                <coneGeometry args={[2.3, surfaceOf.argon * 1.1, 32, 1, true]} />
                <meshBasicMaterial
                  color="#6f5bff"
                  transparent
                  opacity={0.16}
                  blending={AdditiveBlending}
                  depthWrite={false}
                  side={DoubleSide}
                />
              </mesh>
            </group>
          </>
        )}
        {energy === 'ndyag' && (
          <>
            <mesh position={[0, 1, 0]}>
              <cylinderGeometry args={[0.32, 0.32, 3, 24]} />
              <meshPhysicalMaterial color="#cfe9f2" roughness={0.08} transparent opacity={0.85} />
            </mesh>
            <mesh position={[0, 3.4, 0]}>
              <cylinderGeometry args={[1.05, 0.8, 2.6, 40]} />
              {shaft('#d3dae0', 0.85)}
            </mesh>
            <mesh position={[0, 14, 0]}>
              <cylinderGeometry args={[1.05, 1.05, 19, 40]} />
              {shaft('#eef1f3')}
            </mesh>
            <mesh ref={beam} position={[0, -surfaceOf.ndyag / 2, 0]} renderOrder={4}>
              <cylinderGeometry args={[0.28, 1.5, surfaceOf.ndyag, 40, 1, true]} />
              <meshBasicMaterial
                color="#ff3a2c"
                transparent
                opacity={0.3}
                blending={AdditiveBlending}
                depthWrite={false}
                side={DoubleSide}
              />
            </mesh>
          </>
        )}
        {energy === 'cryo' && (
          <>
            <mesh position={[0, 3, 0]}>
              <capsuleGeometry args={[1.15, 4, 12, 40]} />
              {shaft('#e2e9ed', 0.85)}
            </mesh>
            <mesh position={[0, 15, 0]}>
              <cylinderGeometry args={[1.22, 1.22, 19, 40]} />
              {shaft('#1f5fa8')}
            </mesh>
            <mesh ref={ice} position={[0, 1, 0]} renderOrder={4}>
              <sphereGeometry args={[1, 48, 32]} />
              <meshPhysicalMaterial
                color="#e6f4fd"
                transparent
                opacity={0.55}
                roughness={0.5}
                clearcoat={0.3}
                depthWrite={false}
              />
            </mesh>
          </>
        )}
      </group>
      <pointLight
        ref={light}
        color={energy === 'argon' ? '#a99bff' : energy === 'ndyag' ? '#ff5a3c' : '#ffb25e'}
        distance={26}
        decay={1.6}
      />
    </>
  )
}

/** Runs the clock of the block and tells the page about it a few times a second. */
function Clock({
  block,
  firing,
  report,
}: {
  block: ThermalBlock
  firing: React.RefObject<Firing>
  report: () => void
}) {
  const { invalidate } = useThree()
  const quiet = useRef(9)
  const since = useRef(0)
  useFrame((_, dt) => {
    const { energy, power } = firing.current
    if (power > 0) quiet.current = 0
    else quiet.current += dt
    // Goes on for a while after the pedal is up, while heat spreads and ice melts.
    if (quiet.current < 14 && (power > 0 || block.hottest > 39 || block.coldest < 34)) {
      block.step(Math.min(dt, 0.05), energy, power)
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

function Ruler({ from }: { from: number }) {
  const x = -HALF_WIDTH - 0.9
  return (
    <>
      <mesh position={[x, from - DEPTH / 2, 0.1]}>
        <boxGeometry args={[0.07, DEPTH, 0.07]} />
        <meshBasicMaterial color={new Color('#94a3b8')} />
      </mesh>
      {Array.from({ length: DEPTH + 1 }, (_, i) => (
        <mesh key={i} position={[x - (i % 5 ? 0.25 : 0.45), from - i, 0.1]}>
          <boxGeometry args={[i % 5 ? 0.5 : 0.9, 0.07, 0.07]} />
          <meshBasicMaterial color={new Color('#94a3b8')} />
        </mesh>
      ))}
    </>
  )
}

export function WallBlockStage({
  block,
  firing,
  report,
  guide = true,
  label,
  fallback,
}: {
  block: ThermalBlock
  firing: React.RefObject<Firing>
  report: () => void
  guide?: boolean
  label: string
  fallback: ReactNode
}) {
  const { tumor } = block.layers
  const layer = (text: string, depth: number): SceneLabel => ({
    text,
    at: [HALF_WIDTH, -depth, 0],
    dx: 18,
    dy: 0.01,
  })
  const labels = [
    ...(tumor > 0 ? [layer('Tumor', tumor / 2)] : []),
    layer('Mucosa', tumor + 0.6),
    layer('Cartilage', tumor + 2.1),
    layer('Fat, outside the airway', tumor + 4.1),
    ...(tumor + 7.2 < DEPTH ? [layer('Artery', tumor + 7.2)] : []),
    ...[5, 10].map(
      (mm): SceneLabel => ({
        text: `${mm} mm`,
        at: [-HALF_WIDTH - 1.9, -mm, 0],
        dx: -10,
        dy: 0.01,
      }),
    ),
  ]
  const far = firing.current.energy === 'ndyag'
  const view = useMemo(
    () => ({
      position: [0.16, 0.3, 1] as [number, number, number],
      target: [0.8, far ? -1.4 : -4, 0] as [number, number, number],
    }),
    [far],
  )
  return (
    <StageCanvas
      label={label}
      camera={{ position: [10, 12, 60], fov: 26, near: 1, far: 300 }}
      still={fallback}
    >
      <StudioLight />
      <ViewControls
        view={view}
        width={35}
        height={far ? 31 : 24}
        minDistance={25}
        maxDistance={110}
      />
      <Block block={block} guide={guide} />
      <Instrument key={firing.current.energy} block={block} firing={firing} />
      <Ruler from={0} />
      <SceneLabels labels={labels} />
      <Clock block={block} firing={firing} report={report} />
    </StageCanvas>
  )
}
