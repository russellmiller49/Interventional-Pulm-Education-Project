import { Html } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { Vector3 } from 'three'

import type { AirflowMode } from './routes'
import { axisHeight, cuffCenter } from './geometry'
import { ringHeight } from './trachea'

interface Label {
  text: string
  anchor: [number, number, number]
  row: number
  right?: boolean
  part?: string
}

// Keep text outside the model and project only the leader endpoints.
// Moving components use their own local coordinates during separation.
export function Labels({
  mode,
  inflated,
  exploded,
  obturator,
}: {
  mode?: AirflowMode
  inflated: boolean
  exploded?: boolean
  obturator?: boolean
}) {
  const { size, invalidate } = useThree()
  const mobile = size.width < 550
  const labels: Label[] = mode
    ? [
        { text: 'Upper airway', anchor: [0, 2.2, 0.21], row: 0.105 },
        { text: 'Cricoid', anchor: [0, 1.81, 0.7], row: 0.185 },
        { text: 'Ring 1', anchor: [0, ringHeight(1, 0), 0.7], row: 0.265 },
        { text: 'Ring 2', anchor: [0, ringHeight(2, 0), 0.7], row: 0.345 },
        { text: 'Ring 3', anchor: [0, ringHeight(3, 0), 0.7], row: 0.71 },
        {
          text:
            mode === 'speaking-valve' ? 'Speaking valve' : mode === 'capped' ? 'Cap' : 'Connector',
          anchor: [0, 0.2, mode === 'speaking-valve' || mode === 'capped' ? 2.98 : 2.43],
          row: 0.609,
        },
        {
          text: inflated ? 'Inflated cuff' : 'Deflated cuff',
          anchor: [0, cuffCenter, inflated ? 0.53 : 0.29],
          row: 0.84,
        },
      ]
    : mobile
      ? []
      : exploded
        ? [
            { text: 'Inner cannula', anchor: [0, -1.51, 0], part: 'inner-cannula', row: 0.87 },
            { text: 'Obturator', anchor: [0, -1.57, 0], part: 'obturator', row: 0.8, right: true },
          ]
        : [
            { text: 'Flange', anchor: [-0.72, 0.74, 1.5], row: 0.24 },
            { text: 'Connector', anchor: [0, 0.72, 2.36], row: 0.43 },
            {
              text: obturator ? 'Obturator' : 'Inner cannula',
              anchor: [0, axisHeight - 0.18, 2.66],
              row: 0.62,
            },
            { text: 'Outer cannula', anchor: [0.22, 0.12, 0.05], row: 0.39, right: true },
            {
              text: 'Cuff',
              anchor: [inflated ? 0.5 : 0.27, cuffCenter, 0],
              row: 0.61,
              right: true,
            },
            { text: 'Pilot balloon', anchor: [2.21, -1.31, 0.64], row: 0.83, right: true },
          ]
  const markers = useRef<Array<SVGGElement | null>>([])
  const point = useMemo(() => new Vector3(), [])
  useFrame(({ camera, scene }) => {
    labels.forEach(({ anchor, part }, i) => {
      const marker = markers.current[i]
      if (!marker) return
      point.set(...anchor)
      if (part) scene.getObjectByName(part)?.localToWorld(point)
      point.project(camera)
      const x = ((point.x + 1) * size.width) / 2,
        y = ((1 - point.y) * size.height) / 2
      marker.style.display = Math.abs(point.x) > 1 || Math.abs(point.y) > 1 ? 'none' : ''
      const line = marker.querySelector('line')!
      line.setAttribute('x1', String(x))
      line.setAttribute('y1', String(y))
      marker.querySelector('circle')!.setAttribute('cx', String(x))
      marker.querySelector('circle')!.setAttribute('cy', String(y))
    })
  })
  if (!labels.length) return null
  return (
    <Html calculatePosition={() => [0, 0]} zIndexRange={[1, 1]} style={{ pointerEvents: 'none' }}>
      <svg width={size.width} height={size.height} aria-hidden>
        {labels.map(({ text, row, right }, i) => {
          const y = size.height * row
          const x = right ? size.width - 26 : mobile ? 13 : 26
          const lineEnd = x + (right ? -1 : 1) * (text.length * (mobile ? 5.7 : 7.1) + 12)
          return (
            <g
              key={text}
              ref={(el) => {
                markers.current[i] = el
                if (el) invalidate()
              }}
            >
              <line x2={lineEnd} y2={y} stroke="#a9c8d9" strokeWidth="1" opacity="0.78" />
              <circle r="3.2" fill="#bbf7ff" stroke="#13445a" strokeWidth="1.4" />
              <text
                x={x}
                y={y + 4}
                fontSize={mobile ? 11 : 13}
                fontWeight={500}
                textAnchor={right ? 'end' : 'start'}
                fill="#e0f2fe"
                stroke="#112639"
                strokeWidth="3"
                paintOrder="stroke"
              >
                {text}
              </text>
            </g>
          )
        })}
      </svg>
    </Html>
  )
}
