import { useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'

import type { SceneLabel } from '@/features/procedure-course/stage/label'
import { SceneLabels } from '@/features/procedure-course/stage/Stage'

import { bendPoint, useJoints } from './joints'
import { barrelAxis, BARREL_RADIUS, SETTLED } from './space'

/** Labels that stay on their structure while the head and jaw move. */
export function BentLabels({
  labels,
  head,
  jaw,
}: {
  labels: SceneLabel[]
  head: number
  jaw: number
}) {
  const joints = useJoints()
  return (
    <SceneLabels
      labels={labels.map((label) => ({ ...label, at: bendPoint(label.at, joints, { head, jaw }) }))}
    />
  )
}

/** The line of the trachea, carried on out of the mouth at the width of a barrel. */
export function SightLine({ clear }: { clear: boolean }) {
  const { middle, turn, length } = useMemo(() => {
    const { tip, along } = barrelAxis(SETTLED.depth, SETTLED.angle)
    const long = 330
    return {
      length: long,
      middle: [0, tip[0] - (along[0] * long) / 2, tip[1] - (along[1] * long) / 2] as const,
      turn: new Quaternion().setFromUnitVectors(
        new Vector3(0, 1, 0),
        new Vector3(0, -along[0], -along[1]),
      ),
    }
  }, [])
  return (
    <mesh position={[...middle]} quaternion={turn} renderOrder={5}>
      <cylinderGeometry args={[BARREL_RADIUS, BARREL_RADIUS, length, 40, 1, true]} />
      <meshBasicMaterial
        color={clear ? '#67e8f9' : '#fb7185'}
        transparent
        opacity={0.42}
        depthTest={false}
        depthWrite={false}
      />
    </mesh>
  )
}
