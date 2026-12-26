import { useGLTF } from '@react-three/drei'
import { useLoader, useThree } from '@react-three/fiber'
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

import { type AirwayUniforms, dressTissue } from './material'

export const AIRWAY_MODEL = '/therapeutic-bronchoscopy/airway/v1/airway.glb'
export const AIRWAY_SECTION = '/therapeutic-bronchoscopy/airway/v1/section.webp'
const DRACO = '/fluoroview/draco/'

export type AirwayPart =
  | 'airway-wall'
  | 'rings'
  | 'aorta'
  | 'pulmonary-artery'
  | 'azygos'
  | 'vena-cava'
  | 'esophagus'
  | 'nodes'

/** The airway and its neighbours, in millimetres. */
export function AirwayModel({
  uniforms,
  show,
  ghost = [],
  inside = false,
}: {
  uniforms: AirwayUniforms
  show: readonly AirwayPart[]
  /** Parts drawn as glass. */
  ghost?: readonly AirwayPart[]
  /** Seen from the lumen: lit as wet mucosa. */
  inside?: boolean
}) {
  const { nodes } = useGLTF(AIRWAY_MODEL, DRACO)
  const invalidate = useThree((state) => state.invalidate)
  const parts = useMemo(
    () =>
      Object.values(nodes as unknown as Record<string, Mesh>)
        .filter((node) => node.isMesh)
        .map((node) => {
          const source = node.material as MeshStandardMaterial
          const wall = node.name === 'airway-wall'
          const material = new MeshPhysicalMaterial({
            name: node.name,
            vertexColors: true,
            roughness: inside ? 0.46 : source.roughness * 1.05,
            normalMap: source.normalMap,
            roughnessMap: source.roughnessMap,
            clearcoat: wall ? (inside ? 0.8 : 0.4) : 0.25,
            clearcoatRoughness: inside ? 0.26 : 0.4,
            side: wall ? DoubleSide : FrontSide,
          })
          material.normalScale.copy(source.normalScale).multiplyScalar(inside ? 0.55 : 1)
          dressTissue(material, uniforms, { scale: 1000, kind: wall ? 'mucosa' : 'plain', inside })
          return {
            name: node.name as AirwayPart,
            geometry: node.geometry as BufferGeometry,
            material,
          }
        }),
    [inside, nodes, uniforms],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  useLayoutEffect(() => {
    for (const { name, material } of parts) {
      const glass = ghost.includes(name)
      // eslint-disable-next-line react-hooks/immutability -- three.js material
      material.transparent = glass
      material.opacity = glass ? 0.2 : 1
      material.depthWrite = !glass
      material.needsUpdate = true
    }
    invalidate()
  }, [ghost, invalidate, parts])
  return (
    <group scale={1000}>
      {parts
        .filter(({ name }) => show.includes(name))
        .map(({ name, geometry, material }) => (
          <mesh
            key={name}
            geometry={geometry}
            material={material}
            frustumCulled={false}
            renderOrder={ghost.includes(name) ? 2 : 0}
          />
        ))}
    </group>
  )
}
useGLTF.preload(AIRWAY_MODEL, DRACO)

const FACE = { left: -76, right: 76, top: 111, bottom: -100 }

/** The painted coronal cut through the main bronchi. It bends with the wall. */
export function SectionFace({ uniforms }: { uniforms: AirwayUniforms }) {
  const texture = useLoader(TextureLoader, AIRWAY_SECTION)
  const maxAnisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy())
  const { geometry, material } = useMemo(() => {
    /* eslint-disable react-hooks/immutability -- three.js texture settings */
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(8, maxAnisotropy)
    /* eslint-enable react-hooks/immutability */
    const width = FACE.right - FACE.left
    const height = FACE.top - FACE.bottom
    const plane = new PlaneGeometry(width, height, 190, 264)
    plane.translate(FACE.left + width / 2, FACE.bottom + height / 2, 0)
    const face = dressTissue(
      new MeshPhysicalMaterial({
        map: texture,
        // The painting carries its own shading, so part of its light is its own.
        emissive: '#ffffff',
        emissiveMap: texture,
        emissiveIntensity: 0.4,
        transparent: true,
        alphaTest: 0.02,
        side: DoubleSide,
        roughness: 0.55,
        clearcoat: 0.2,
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
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
