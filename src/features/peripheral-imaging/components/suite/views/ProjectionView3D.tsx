'use client'
import { Line } from '../SceneLine'
import { useMemo } from 'react'
import { Quaternion, Vector3 } from 'three'
import { LESION_RADIUS, SHAFT_RADIUS, type Point3 } from '../../../lib/physics'
import { add, detectorPoint, projectionMarkers, scale, type SuiteFrame } from '../suiteModel'
import type { SceneLabel } from '../SceneLabels'
import type { SuiteInputs } from '../types'
import styles from '../suite-scene.module.css'

/**
 * The two object labels of a projection scene, anchored on the objects themselves.
 *
 * Report 2.4: they were offset in world space — the target's label along x, the tip's along y —
 * so from most angles, and always in the frontal view where the two objects are superimposed, one
 * label printed over the other and neither could be read. They now leave their anchors in opposite
 * directions on screen and go through the scene's one layout pass with every other label.
 */
export function projectionObjectLabels(
  frame: SuiteFrame,
  inputs: SuiteInputs,
  offset?: Point3,
): readonly SceneLabel[] {
  const markers = projectionMarkers(frame, inputs.toolDepth, offset, inputs.toolFollowsAnatomy)
  const tip: SceneLabel = {
    id: 'object-tool-tip',
    anchor: markers.tip,
    placement: 'above-left',
    gap: 8,
    estimate: [46, 18],
    node: (
      <span className={styles.objectLabel} data-object-label="tool-tip">
        Tool tip
      </span>
    ),
  }
  if (!inputs.showCurrent) return inputs.showTool ? [tip] : []
  return [
    ...(inputs.showTool ? [tip] : []),
    {
      id: 'object-target',
      anchor: markers.target,
      placement: 'below-right',
      gap: 8,
      estimate: [86, 18],
      node: (
        <span className={styles.objectLabel} data-object-label="target">
          Target lesion
        </span>
      ),
    },
  ]
}

/** The straight tool: a steel shaft with a rounded working end. */
function ToolShaft({ start, tip }: { start: Point3; tip: Point3 }) {
  const { middle, length, turn } = useMemo(() => {
    const a = new Vector3(...start),
      b = new Vector3(...tip)
    const along = b.clone().sub(a)
    return {
      middle: a.clone().add(b).multiplyScalar(0.5),
      length: along.length(),
      turn: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize()),
    }
  }, [start, tip])
  return (
    <>
      <mesh position={middle} quaternion={turn}>
        <cylinderGeometry args={[SHAFT_RADIUS * 1.6, SHAFT_RADIUS * 1.6, length, 20]} />
        <meshStandardMaterial color="#dfe7ea" metalness={0.75} roughness={0.28} />
      </mesh>
      <mesh position={tip}>
        <sphereGeometry args={[SHAFT_RADIUS * 2.6, 24, 16]} />
        <meshStandardMaterial
          color="#ffffff"
          emissive="#ffffff"
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
    </>
  )
}

export function ProjectionView3D({
  frame,
  inputs,
  ray,
  offset,
}: {
  frame: SuiteFrame
  inputs: SuiteInputs
  ray: boolean
  offset?: Point3
}) {
  const markers = useMemo(
    () => projectionMarkers(frame, inputs.toolDepth, offset, inputs.toolFollowsAnatomy),
    [frame, inputs.toolDepth, offset, inputs.toolFollowsAnatomy],
  )
  const circle = useMemo(
    () =>
      Array.from({ length: 65 }, (_, i) => {
        const angle = (i / 64) * Math.PI * 2
        return add(
          detectorPoint(frame, [
            markers.targetRay.uv[0] + markers.radius * Math.cos(angle),
            markers.targetRay.uv[1] + markers.radius * Math.sin(angle),
          ]),
          scale(frame.normal, -0.6),
        )
      }),
    [frame, markers],
  )
  const lift = (p: Point3) => add(p, scale(frame.normal, -0.7))
  return (
    <group>
      {inputs.showCurrent && (
        <mesh position={markers.target}>
          <sphereGeometry args={[LESION_RADIUS, 32, 20]} />
          <meshStandardMaterial color="#e0a24c" roughness={0.45} />
        </mesh>
      )}
      {inputs.showTool && (
        <>
          {/* The line keeps the tool in sight across the room; close up, the shaft itself is seen. */}
          <Line points={[markers.start, markers.tip]} color="#e6eff3" lineWidth={2} />
          <ToolShaft start={markers.start} tip={markers.tip} />
        </>
      )}
      {ray && (
        <>
          {inputs.showCurrent && (
            <Line
              points={[frame.source, markers.targetRay.hit]}
              color="#eac07a"
              transparent
              opacity={0.78}
              lineWidth={1}
            />
          )}
          {inputs.showTool && (
            <Line
              points={[frame.source, markers.tipRay.hit]}
              color="#85d2d2"
              transparent
              opacity={0.7}
              lineWidth={1}
            />
          )}
        </>
      )}
      {inputs.showCurrent && <Line points={circle} color="#eec482" lineWidth={1} />}
      {inputs.showTool && (
        <Line
          points={[lift(markers.startRay.hit), lift(markers.tipRay.hit)]}
          color="#ffffff"
          lineWidth={2.5}
        />
      )}
    </group>
  )
}
