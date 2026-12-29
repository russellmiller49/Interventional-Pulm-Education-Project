import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  type Group,
  Matrix4,
  MeshPhysicalMaterial,
  SRGBColorSpace,
} from 'three'

import { usePoseFrame } from '@/features/procedure-course/stage/Stage'

import type { RigidStore } from './pose'
import { axisOf, BARREL_RADIUS, RAD } from './space'

const SIDES = 72
/** Bevel: how far the lip stands ahead of the heel, mm. */
export const BEVEL = 9.5

/** Distance behind the lip at which the rim lies, by angle from the lip. */
const rim = (angle: number) => BEVEL * ((1 - Math.cos(angle)) / 2) ** 1.25

/**
 * The barrel along +y with the lip at the origin side facing +z, drawn as one closed skin: outer
 * wall, rounded rim, inner wall. `u` runs round the barrel and `v` is millimetres from the lip.
 */
export function barrelGeometry(length: number, outer = BARREL_RADIUS, wall = 0.55) {
  const inner = outer - wall
  const stations: [radius: number, behindRim: number, nr: number, na: number][] = [
    [outer, 1, 1, 0],
    [outer, 0, 1, 0],
    [outer - wall * 0.2, 0.012, 0.6, -0.8],
    [outer - wall * 0.8, 0.012, -0.6, -0.8],
    [inner, 0, -1, 0],
    [inner, 1, -1, 0],
  ]
  const rows: { r: number; s: number; edge: number; nr: number; na: number }[] = []
  const lengths = 40
  const add = (r: number, edge: number, nr: number, na: number, s: number) =>
    rows.push({ r, s, edge, nr, na })
  for (let i = lengths; i >= 0; i -= 1) add(outer, 1, 1, 0, (length * i) / lengths)
  for (const [r, , nr, na] of stations.slice(2, 4)) add(r, 1, nr, na, -0.32)
  for (let i = 0; i <= lengths; i += 1) add(inner, 1, -1, 0, (length * i) / lengths)
  const count = rows.length * (SIDES + 1)
  const position = new Float32Array(count * 3)
  const normal = new Float32Array(count * 3)
  const uv = new Float32Array(count * 2)
  rows.forEach(({ r, s, nr, na }, i) => {
    for (let j = 0; j <= SIDES; j += 1) {
      const a = (j / SIDES) * Math.PI * 2 - Math.PI
      const start = rim(a)
      const y = start + (s < 0 ? s : (s * (length - start)) / length)
      const k = i * (SIDES + 1) + j
      position.set([Math.sin(a) * r, y, Math.cos(a) * r], k * 3)
      normal.set([Math.sin(a) * nr, na, Math.cos(a) * nr], k * 3)
      // Two whole turns more on the inner wall, where nothing is etched.
      uv.set([1 - j / SIDES + (nr < 0 ? 2 : 0), y], k * 2)
    }
  })
  const index: number[] = []
  for (let i = 0; i < rows.length - 1; i += 1)
    for (let j = 0; j < SIDES; j += 1) {
      const a = i * (SIDES + 1) + j
      const b = a + SIDES + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(position, 3))
  geometry.setAttribute('normal', new BufferAttribute(normal, 3))
  geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  geometry.setIndex(index)
  return geometry
}

/** Centimetre marks, etched round the barrel and numbered from the tip. */
function marks(length: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 128
  const ink = canvas.getContext('2d')
  if (!ink) return null
  ink.fillStyle = '#ffffff'
  ink.fillRect(0, 0, 2048, 128)
  ink.fillStyle = '#20262c'
  ink.font = '600 26px Helvetica, Arial, sans-serif'
  ink.textAlign = 'center'
  const px = 2048 / length
  for (let mm = 10; mm < length; mm += 10) {
    const five = mm % 50 === 0
    ink.fillRect(mm * px - 1.5, 0, five ? 4 : 2.4, five ? 128 : 40)
    if (five) {
      ink.save()
      ink.fillStyle = '#ffffff'
      ink.fillRect(mm * px - 16, 46, 32, 36)
      ink.restore()
      ink.fillStyle = '#20262c'
      ink.fillText(String(mm / 10), mm * px, 74)
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Side holes, mm behind the lip: rows of two, every `pitch`. */
export const SIDE_HOLES = { from: 26, rows: 4, pitch: 14, to: 82 }

export function useBarrelMaterial(length: number, holes: boolean) {
  const material = useMemo(() => {
    const steel = new MeshPhysicalMaterial({
      color: '#d6dce1',
      metalness: 0.92,
      roughness: 0.27,
      side: DoubleSide,
      envMapIntensity: 1.7,
    })
    const print = marks(length)
    steel.onBeforeCompile = (shader) => {
      shader.uniforms.uMarks = { value: print }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vRound;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRound = uv;')
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec2 vRound;\nuniform sampler2D uMarks;',
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
           float along = vRound.y;
           ${
             holes
               ? `float row = floor((along - ${SIDE_HOLES.from.toFixed(1)}) / ${SIDE_HOLES.pitch.toFixed(1)});
                  float cy = ${SIDE_HOLES.from.toFixed(1)} + (row + 0.5) * ${SIDE_HOLES.pitch.toFixed(1)};
                  float cu = fract(vRound.x * 2.0 + 0.25 * mod(row, 2.0)) - 0.5;
                  vec2 slot = vec2(cu * 18.85, max(abs(along - cy) - 2.8, 0.0));
                  float gap = length(slot) - 1.7;
                  bool within = row >= 0.0 && row < ${SIDE_HOLES.rows.toFixed(1)};
                  if (within && gap < 0.0) discard;
                  if (within) diffuseColor.rgb *= smoothstep(0.0, 0.5, gap) * 0.35 + 0.65;`
               : ''
           }
           if (vRound.x > 1.5) {
             // The bore carries no marks.
           } else if (gl_FrontFacing) {
             vec4 ink = texture2D(uMarks, vec2(along / ${length.toFixed(1)}, fract(vRound.x * 2.0)));
             diffuseColor.rgb *= mix(vec3(0.18), vec3(1.0), ink.r);
           } else {
             // Light from the telescope grazes the bore and dies away from the lip.
             diffuseColor.rgb *= 0.72;
           }`,
        )
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <metalnessmap_fragment>',
        // The bore is matt, so that it scatters the light of the telescope.
        '#include <metalnessmap_fragment>\nif (!gl_FrontFacing) metalnessFactor = 0.45;',
      )
    }
    steel.customProgramCacheKey = () => `rigid-barrel-${length}-${holes}`
    return steel
  }, [holes, length])
  useEffect(() => () => material.dispose(), [material])
  return material
}

/** Places the barrel and everything fixed to it at the pose of the store. */
export function BarrelInUse({
  store,
  length = 400,
  holes = true,
  children,
}: {
  store: RigidStore
  length?: number
  holes?: boolean
  /** Drawn from the back end of the barrel toward the operator. */
  children?: ReactNode
}) {
  const group = useRef<Group>(null)
  const optic = useRef<Group>(null)
  const geometry = useMemo(() => barrelGeometry(length), [length])
  useEffect(() => () => geometry.dispose(), [geometry])
  const material = useBarrelMaterial(length, holes)
  usePoseFrame(store, (pose) => {
    if (!group.current) return
    group.current.visible = pose.barrel > 0.5
    placeBarrel(group.current, pose)
    if (optic.current) optic.current.position.y = pose.optic
  })
  return (
    <group ref={group} matrixAutoUpdate={false}>
      <mesh geometry={geometry} material={material} frustumCulled={false} />
      <group position={[0, length, 0]}>{children}</group>
      <group ref={optic}>
        <mesh position={[0, length / 2 + 32, 0]}>
          <cylinderGeometry args={[2.75, 2.75, length + 64, 32]} />
          <meshPhysicalMaterial color="#8d959c" metalness={0.9} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.3, 32]} />
          <meshPhysicalMaterial
            color="#1a2a3a"
            emissive="#dff2ff"
            emissiveIntensity={0.35}
            roughness={0.05}
            clearcoat={1}
          />
        </mesh>
      </group>
    </group>
  )
}

const basis = new Matrix4()
const spin = new Matrix4()

export function placeBarrel(
  group: Group,
  pose: { depth: number; angle: number; rise: number; roll: number; stoma?: number },
) {
  const { tip, along, front } = axisOf(pose)
  // Local +y points back along the barrel, local +z to the front of the patient.
  basis.set(
    1, 0, 0, 0,
    0, -along[0], front[0], tip[0],
    0, -along[1], front[1], tip[1],
    0, 0, 0, 1,
  ) // prettier-ignore
  // Seen down the barrel, clockwise takes the lip from 12 o'clock to the patient's right.
  spin.makeRotationY(-pose.roll * RAD)
  group.matrix.multiplyMatrices(basis, spin)
  group.matrixWorldNeedsUpdate = true
}
