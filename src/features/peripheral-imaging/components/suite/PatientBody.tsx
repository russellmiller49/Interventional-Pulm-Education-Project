'use client'
import { useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { useThree } from '@react-three/fiber'
import type { MeshStandardMaterial } from 'three'
import { Mesh, type Material } from 'three'
import { PATIENT_MODEL } from '../../lib/anatomy'
import type { Point3 } from '../../lib/physics'
import { chestWindowMaterial, depthOnlyMaterial, type Glass } from './tissueMaterials'

/**
 * The patient the thorax belongs to: supine, intubated, head toward the bronchoscopist, draped
 * from the lower chest down.
 *
 * The CT stops at the lung apices and the diaphragm, so on its own it is a chest floating over a
 * table: nothing says which end is the head, which side is the left, or which surface the detector
 * is over, and every angle the course teaches is named against those. The figure is drawn around
 * the CT (its back rests where the CT's does, and the chest is wide enough to hold the ribs). The
 * skin clears over the chest, so the lungs, the airways and the lesion stay visible through it.
 * It is an orientation figure, not a segmentation: its outline is not the source patient's.
 *
 * Millimetres, x toward the patient's left, y anterior, z superior. Built by
 * `scripts/peripheral-imaging/build-suite-figures.py`.
 */

/** The top of the pad the patient lies on; the CT's posterior skin is here. */
export const PATIENT_BACK_Y = -150

/**
 * The trunk the model is built from (`TRUNK` in the builder): z, half-width, posterior surface,
 * anterior surface. Hip to shoulder.
 */
export const PATIENT_TRUNK: readonly (readonly number[])[] = [
  [-620, 150, -150, 66],
  [-540, 176, -150, 100],
  [-430, 180, -150, 118],
  [-300, 176, -150, 132],
  [-170, 184, -151, 140],
  [-60, 190, -151, 142],
  [40, 193, -151, 140],
  [110, 192, -151, 132],
  [160, 178, -149, 112],
  [190, 140, -146, 90],
]
/** The top of the head, in the same frame. */
export const PATIENT_VERTEX_Z = 505

const DRACO = '/fluoroview/draco/'
useGLTF.preload(PATIENT_MODEL, DRACO)

const CHEST_WINDOW: Glass = { facing: 0.05, edge: 0.62, power: 2.4 }
const ROOM_WINDOW: Glass = { facing: 0.16, edge: 0.8, power: 2 }

export function PatientBody({
  offset = [0, 0, 0],
  solid = false,
}: {
  /** Moves the whole patient, as the table does when it centres the lesion. */
  offset?: Point3
  /** A fuller skin for the still of the room, where the figure is small. */
  solid?: boolean
}) {
  const { scene: original } = useGLTF(PATIENT_MODEL, DRACO)
  const invalidate = useThree((state) => state.invalidate)
  const { root, materials } = useMemo(() => {
    const root = original.clone(true)
    root.updateMatrixWorld(true)
    const materials: Material[] = []
    const meshes: Mesh[] = []
    root.traverse((object) => {
      if (object instanceof Mesh) meshes.push(object)
    })
    for (const mesh of meshes) {
      const source = mesh.material as MeshStandardMaterial
      if (mesh.name === 'Patient_Body' || mesh.name === 'Patient_Head') {
        mesh.material = chestWindowMaterial(
          source,
          mesh.matrixWorld,
          solid ? ROOM_WINDOW : CHEST_WINDOW,
        )
        mesh.renderOrder = 4.1
        const depth = new Mesh(mesh.geometry, depthOnlyMaterial(source))
        depth.renderOrder = 4
        materials.push(depth.material as Material)
        mesh.add(depth)
      } else {
        mesh.material = source.clone()
        if (source.transparent) mesh.renderOrder = 4.2
      }
      materials.push(mesh.material as Material)
    }
    return { root, materials }
  }, [original, solid])
  useEffect(() => invalidate(), [root, invalidate])
  useEffect(() => () => materials.forEach((material) => material.dispose()), [materials])
  return (
    <group name="patient-figure" position={offset}>
      <primitive object={root} scale={1000} dispose={null} />
    </group>
  )
}
