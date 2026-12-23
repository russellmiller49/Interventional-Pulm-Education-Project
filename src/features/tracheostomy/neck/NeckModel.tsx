import { useGLTF } from '@react-three/drei'
import { type ThreeEvent, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import {
  type BufferGeometry,
  DoubleSide,
  FrontSide,
  type Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import { useLoader } from '@react-three/fiber'

import { openable, type TissueUniforms } from './tissue'

export const NECK_MODEL = '/tracheostomy/neck/v1/neck.glb'
export const NECK_SECTION = '/tracheostomy/neck/v1/section.webp'
const DRACO = '/fluoroview/draco/'

const WET = new Set([
  'airway-wall',
  'carina',
  'thyroid-gland',
  'arteries',
  'veins',
  'innominate-artery',
  'innominate-artery-high',
  'anterior-jugular-veins',
  'inferior-thyroid-veins',
])

interface NeckModelProps {
  uniforms: TissueUniforms
  /** Mesh names to draw. */
  show: (mesh: string) => boolean
  /** Mesh names to draw as glass. */
  ghost?: (mesh: string) => boolean
  selected?: string[]
  onPick?: (mesh: string, point: [number, number, number]) => void
  /** Inside view: draw the lumen side of the wall and light it as wet mucosa. */
  inside?: boolean
}

/** The neck, in millimetres, in the tracheal frame. */
export function NeckModel({ uniforms, show, ghost, selected, onPick, inside }: NeckModelProps) {
  const { nodes } = useGLTF(NECK_MODEL, DRACO)
  const invalidate = useThree((state) => state.invalidate)
  const parts = useMemo(
    () =>
      Object.values(nodes as unknown as Record<string, Mesh>)
        .filter((node) => node.isMesh)
        .map((node) => {
          const source = node.material as MeshStandardMaterial
          const wet = WET.has(node.name)
          const material = new MeshPhysicalMaterial({
            name: node.name,
            vertexColors: true,
            roughness: inside ? 0.5 : source.roughness * 1.05,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            clearcoat: wet ? (inside ? 0.75 : 0.35) : 0,
            clearcoatRoughness: inside ? 0.28 : 0.4,
            side: inside || node.name !== 'skin' ? DoubleSide : FrontSide,
          })
          material.normalScale.copy(source.normalScale).multiplyScalar(inside ? 0.45 : 1)
          openable(material, uniforms, {
            scale: 1000,
            kind: node.name === 'skin' ? 'skin' : inside ? 'mucosa' : 'plain',
          })
          return { name: node.name, geometry: node.geometry as BufferGeometry, material }
        }),
    [inside, nodes, uniforms],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  useLayoutEffect(() => {
    for (const { name, material } of parts) {
      const glass = ghost?.(name) ?? false
      const picked = selected?.includes(name) ?? false
      // eslint-disable-next-line react-hooks/immutability -- three.js material
      material.transparent = glass
      material.opacity = glass ? 0.2 : 1
      material.depthWrite = !glass
      material.emissive.set(picked ? '#2a9fb8' : '#000000')
      material.emissiveIntensity = picked ? 0.42 : 0
      material.needsUpdate = true
    }
    invalidate()
  }, [ghost, invalidate, parts, selected])

  return (
    <group scale={1000}>
      {parts.map(({ name, geometry, material }) => (
        <mesh
          key={name}
          geometry={geometry}
          material={material}
          visible={show(name)}
          frustumCulled={false}
          renderOrder={ghost?.(name) ? 2 : 0}
          onClick={
            onPick && show(name) && !ghost?.(name)
              ? (event: ThreeEvent<MouseEvent>) => {
                  if (event.delta > 5) return
                  event.stopPropagation()
                  const p = event.eventObject.worldToLocal(event.point.clone())
                  onPick(name, [p.x * 1000, p.y * 1000, p.z * 1000])
                }
              : undefined
          }
        />
      ))}
    </group>
  )
}
useGLTF.preload(NECK_MODEL, DRACO)

const SECTION = { top: 78, bottom: -100, front: 74, back: -44 }

/** The painted midline cut, which opens with the same tissue shader as the meshes. */
export function SectionFace({ uniforms, dim = 0 }: { uniforms: TissueUniforms; dim?: number }) {
  const texture = useLoader(TextureLoader, NECK_SECTION)
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy())
  const { geometry, material } = useMemo(() => {
    /* eslint-disable react-hooks/immutability -- three.js texture settings */
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(8, maxAnisotropy)
    /* eslint-enable react-hooks/immutability */
    const height = SECTION.top - SECTION.bottom
    const depth = SECTION.front - SECTION.back
    const plane = new PlaneGeometry(1, 1, 180, 270)
    const position = plane.attributes.position
    const normal = plane.attributes.normal
    for (let i = 0; i < position.count; i += 1) {
      // The left edge of the painting is the front of the neck.
      const u = position.getX(i) + 0.5
      const v = position.getY(i) + 0.5
      position.setXYZ(i, -0.04, SECTION.bottom + v * height, SECTION.front - u * depth)
      normal.setXYZ(i, -1, 0, 0)
    }
    const face = openable(
      new MeshPhysicalMaterial({
        map: texture,
        // The painting carries its own shading, so half of its light is its own.
        emissive: '#ffffff',
        emissiveMap: texture,
        emissiveIntensity: 0.42,
        alphaTest: 0.5,
        side: DoubleSide,
        roughness: 0.52,
        clearcoat: 0.25,
        clearcoatRoughness: 0.45,
      }),
      uniforms,
      { scale: 1, kind: 'section' },
    )
    return { geometry: plane, material: face }
  }, [maxAnisotropy, texture, uniforms])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  useLayoutEffect(() => {
    material.color.setScalar(1 - dim)
    // eslint-disable-next-line react-hooks/immutability -- three.js material
    material.emissiveIntensity = 0.42 * (1 - dim)
  }, [dim, material])
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
