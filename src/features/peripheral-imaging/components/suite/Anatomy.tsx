'use client'
import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import { Group, Mesh, MeshStandardMaterial, type Material } from 'three'
import { ANATOMY_MODEL, CHEST_MODEL } from '../../lib/anatomy'
import type { Point3 } from '../../lib/physics'
import { depthOnlyMaterial, glassMaterial, type Glass } from './tissueMaterials'
import type { SuiteLayer } from './types'

const DRACO = '/fluoroview/draco/'
useGLTF.preload(CHEST_MODEL, DRACO)

/** The structures of the chest model: the layer each belongs to, and how it is drawn. */
const PARTS: Record<string, { layer: SuiteLayer; order: number; glass?: Glass; room?: Glass }> = {
  Airways: { layer: 'Airways', order: 0 },
  Heart: { layer: 'Lungs', order: 1, glass: { facing: 0.3, edge: 0.75 } },
  Arteries: { layer: 'Lungs', order: 1, glass: { facing: 0.3, edge: 0.75 } },
  Veins: { layer: 'Lungs', order: 1, glass: { facing: 0.3, edge: 0.75 } },
  Bones: {
    layer: 'Ribs and spine',
    order: 2,
    glass: { facing: 0.42, edge: 0.95, power: 1.2 },
    room: { facing: 0.8, edge: 1, power: 1.2 },
  },
  Lungs: {
    layer: 'Lungs',
    order: 3,
    glass: { facing: 0.07, edge: 0.6, power: 2.2 },
    room: { facing: 0.18, edge: 0.7, power: 2 },
  },
}

/** The chest of the course CT inside the patient: airways solid, everything round them clear. */
function Chest({
  layers,
  offset,
  contextOpacity,
  room,
}: {
  layers: readonly SuiteLayer[]
  offset: Point3
  contextOpacity: number
  room: boolean
}) {
  const { scene: original } = useGLTF(CHEST_MODEL, DRACO)
  const invalidate = useThree((state) => state.invalidate)
  const { root, materials } = useMemo(() => {
    const root = original.clone(true)
    const materials: Material[] = []
    const meshes: Mesh[] = []
    root.traverse((object) => {
      if (object instanceof Mesh) meshes.push(object)
    })
    for (const mesh of meshes) {
      const part = PARTS[mesh.name]
      const source = mesh.material as MeshStandardMaterial
      const glass = (room && part.room) || part.glass
      if (!glass && contextOpacity >= 1) {
        mesh.material = source.clone()
      } else {
        const material = glassMaterial(source, glass ?? { facing: 0.75, edge: 1 })
        material.opacity = contextOpacity
        mesh.material = material
        mesh.renderOrder = part.order + 0.1
        const depth = new Mesh(mesh.geometry, depthOnlyMaterial(source))
        depth.renderOrder = part.order
        materials.push(depth.material as Material)
        mesh.add(depth)
      }
      materials.push(mesh.material as Material)
    }
    return { root, materials }
  }, [original, contextOpacity, room])
  useEffect(() => {
    root.traverse((object) => {
      const part = PARTS[object.name]
      if (object instanceof Mesh && part) object.visible = layers.includes(part.layer)
    })
    invalidate()
  }, [root, layers, invalidate])
  // Geometry belongs to the cached model; the materials belong to this mount.
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials])
  return <primitive object={root} position={offset} scale={1000} dispose={null} />
}

/** The registered map: the airway surface alone, in one gray, as a navigation system draws it. */
function RegistrationMap({ offset }: { offset: Point3 }) {
  const { scene: original } = useGLTF(ANATOMY_MODEL, DRACO)
  const root = useMemo(() => {
    const group = new Group()
    original.traverse((object) => {
      if (!(object instanceof Mesh) || object.name !== 'Airways') return
      const mesh = new Mesh(
        object.geometry,
        new MeshStandardMaterial({ color: '#93a0a7', roughness: 0.8 }),
      )
      object.updateWorldMatrix(true, false)
      mesh.applyMatrix4(object.matrixWorld)
      group.add(mesh)
    })
    return group
  }, [original])
  useEffect(
    () => () =>
      root.traverse((object) => {
        if (object instanceof Mesh) (object.material as Material).dispose()
      }),
    [root],
  )
  return <primitive object={root} position={offset} scale={1000} dispose={null} />
}

export function Anatomy({
  layers,
  offset = [0, 0, 0],
  map = false,
  contextOpacity = 1,
  room = false,
}: {
  layers: readonly SuiteLayer[]
  offset?: Point3
  map?: boolean
  contextOpacity?: number
  room?: boolean
}) {
  return map ? (
    <RegistrationMap offset={offset} />
  ) : (
    <Chest layers={layers} offset={offset} contextOpacity={contextOpacity} room={room} />
  )
}
