import { useGLTF } from '@react-three/drei'
import { useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import {
  type BufferGeometry,
  DoubleSide,
  type Mesh,
  MeshPhysicalMaterial,
  type MeshStandardMaterial,
  PlaneGeometry,
  SRGBColorSpace,
  TextureLoader,
} from 'three'

import { AIRWAY, rig, useJoints } from './joints'
import { type TissueKind, type TissueUniforms, yielding } from './tissue'

const DRACO = '/fluoroview/draco/'
export const HEAD_MODEL = `${AIRWAY}/head.glb`
export const BRONCHI_MODEL = `${AIRWAY}/bronchi.glb`
export const FACE_MODEL = `${AIRWAY}/face.glb`
export const SECTION = `${AIRWAY}/section.webp`

const KIND: Record<string, TissueKind> = {
  throat: 'lining',
  bronchi: 'lining',
  epiglottis: 'flap',
  'epiglottis-half': 'flap',
  'teeth-upper': 'hard',
  'teeth-lower': 'hard',
  'gum-upper': 'hard',
  'gum-lower': 'hard',
  face: 'skin',
}

/** Wet lining, teeth or skin, from the material the model was built with. */
export function tissueMaterial(name: string, source: MeshStandardMaterial, inside: boolean) {
  const tooth = name.startsWith('teeth')
  const wet = !tooth && KIND[name] !== 'skin'
  const material = new MeshPhysicalMaterial({
    name,
    vertexColors: true,
    roughness: tooth ? 0.24 : inside ? 0.5 : source.roughness * 1.15,
    normalMap: source.normalMap,
    roughnessMap: source.roughnessMap,
    clearcoat: tooth ? 0.6 : wet ? (inside ? 0.8 : 0.35) : 0,
    clearcoatRoughness: inside ? 0.26 : 0.38,
    side: DoubleSide,
  })
  if (inside) {
    // Light scattered within wet tissue: folds facing away never go black.
    material.emissive.set('#a04038')
    material.emissiveIntensity = 0.12
  }
  material.normalScale.copy(source.normalScale).multiplyScalar(inside ? 0.5 : 1)
  return material
}

interface PartProps {
  url: string
  names: readonly string[]
  uniforms: TissueUniforms
  /** Seen from within the airway: wetter, closer light. */
  inside?: boolean
}

/** Parts of a generated model that bend with the head and yield to the barrel. */
export function Parts({ url, names, uniforms, inside = false }: PartProps) {
  const { nodes } = useGLTF(url, DRACO)
  const joints = useJoints()
  const parts = useMemo(
    () =>
      names.map((name) => {
        const node = (nodes as unknown as Record<string, Mesh>)[name]
        const kind = KIND[name] ?? 'lining'
        const material = tissueMaterial(name, node.material as MeshStandardMaterial, inside)
        yielding(material, uniforms, { scale: 1000, kind })
        return {
          name,
          geometry: rig(node.geometry as BufferGeometry, joints, 1000, true),
          material,
        }
      }),
    [inside, joints, names, nodes, uniforms],
  )
  useEffect(() => () => parts.forEach(({ material }) => material.dispose()), [parts])
  return (
    <group scale={1000}>
      {parts.map(({ name, geometry, material }) => (
        <mesh key={name} geometry={geometry} material={material} frustumCulled={false} />
      ))}
    </group>
  )
}

const FRAME = { top: 214, bottom: -122, front: 74, back: -212 }

/** The painted midline cut. */
export function MidlineSection({ uniforms }: { uniforms: TissueUniforms }) {
  const texture = useLoader(TextureLoader, SECTION)
  const joints = useJoints()
  const anisotropy = useThree((state) => state.gl.capabilities.getMaxAnisotropy())
  const { geometry, material } = useMemo(() => {
    /* eslint-disable react-hooks/immutability -- three.js texture settings */
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = Math.min(8, anisotropy)
    /* eslint-enable react-hooks/immutability */
    const height = FRAME.top - FRAME.bottom
    const width = FRAME.front - FRAME.back
    const plane = new PlaneGeometry(1, 1, 224, 190)
    const position = plane.attributes.position
    const normal = plane.attributes.normal
    for (let i = 0; i < position.count; i += 1) {
      const u = position.getX(i) + 0.5
      const v = position.getY(i) + 0.5
      position.setXYZ(i, -0.04, FRAME.top - u * height, FRAME.back + v * width)
      normal.setXYZ(i, -1, 0, 0)
    }
    rig(plane, joints, 1, false)
    const face = yielding(
      new MeshPhysicalMaterial({
        map: texture,
        // The painting carries its own shading, so part of its light is its own.
        emissive: '#ffffff',
        emissiveMap: texture,
        emissiveIntensity: 0.4,
        alphaTest: 0.5,
        alphaToCoverage: true,
        side: DoubleSide,
        roughness: 0.55,
        clearcoat: 0.2,
        clearcoatRoughness: 0.45,
      }),
      uniforms,
      { scale: 1, kind: 'section' },
    )
    return { geometry: plane, material: face }
  }, [anisotropy, joints, texture, uniforms])
  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )
  return <mesh geometry={geometry} material={material} frustumCulled={false} />
}
