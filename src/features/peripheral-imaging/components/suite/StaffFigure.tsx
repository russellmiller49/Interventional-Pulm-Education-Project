'use client'
import { useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { STAFF_MODEL } from '../../lib/anatomy'
import type { Point3 } from '../../lib/physics'

const DRACO = '/fluoroview/draco/'

/**
 * A member of staff in a lead apron, thyroid collar and leaded glasses, standing on the floor and
 * facing the patient. A drawn figure for scale and position; it carries no dose information
 * itself. Its own frame is y up from the floor and z toward what it faces, built by
 * `scripts/peripheral-imaging/build-suite-figures.py`.
 */
export function StaffFigure({ position, facing }: { position: Point3; facing: Point3 }) {
  const { scene } = useGLTF(STAFF_MODEL, DRACO)
  const root = useMemo(() => scene.clone(true), [scene])
  const turn = Math.atan2(facing[0] - position[0], facing[2] - position[2])
  return (
    <group position={position} rotation={[0, turn, 0]} name="staff-figure">
      <primitive object={root} scale={1000} dispose={null} />
    </group>
  )
}
