import { useEffect } from 'react'

import { streamline } from './flow'
import { ringCount, ringHeight } from './trachea'
import { routes, type AirflowMode, type Phase } from './routes'

// If WebGL is unavailable, project the same streamlines into a side view.
// Keeping the phase controls active still lets a learner compare both routes.
export function AirflowDiagram({
  mode,
  phase,
  playing,
  nextPhase,
}: {
  mode: AirflowMode
  phase: Phase
  playing: boolean
  nextPhase: () => void
}) {
  useEffect(() => {
    if (!playing) return
    const timeout = window.setTimeout(nextPhase, 3000)
    return () => window.clearTimeout(timeout)
  }, [nextPhase, playing])

  const inspiration = phase === 'Inspiration'
  const color = inspiration ? '#29e5ff' : '#eda8ff'
  const tube = 'M 100 248 H 266 A 94 94 0 0 1 360 342 V 478'
  return (
    <svg viewBox="-20 -50 500 640" className="h-full w-full" aria-hidden>
      <path d="M300 41 H420 V552 H300 Z" fill="#753640" />
      <path
        d="M300 41 V218 M300 292 V552 M420 41 V552"
        fill="none"
        stroke="#d99080"
        strokeWidth="12"
      />
      <g fill="#e4b994" fontSize="17">
        <ellipse cx="291" cy="119" rx="10" ry="13" />
        <text x="266" y="125" textAnchor="end">
          Cricoid
        </text>
        {Array.from({ length: ringCount }, (_, i) => {
          const ring = i + 1
          const y = 300 - 100 * ringHeight(ring, 0)
          return (
            <g key={ring}>
              <ellipse cx="291" cy={y} rx="8" ry="10" />
              {ring <= 3 && (
                <text x="266" y={y + 6} textAnchor="end">
                  Ring {ring}
                </text>
              )}
            </g>
          )
        })}
      </g>
      <rect
        x={mode === 'inflated' ? 300 : 329}
        y="362"
        width={mode === 'inflated' ? 120 : 62}
        height="94"
        rx="32"
        fill="#42b8b4"
      />
      <path d={tube} stroke="#d5eefc" strokeWidth="53" fill="none" />
      <path d={tube} stroke="#183f56" strokeWidth="32" fill="none" />
      <rect
        x="93"
        y="216"
        width="72"
        height="64"
        rx="8"
        fill="none"
        stroke="#78b0cd"
        strokeWidth="7"
      />
      {mode === 'capped' && <rect x="65" y="207" width="30" height="82" fill="#fbbe46" rx="6" />}
      {mode === 'speaking-valve' && (
        <g stroke="#cf95ff" strokeWidth="10">
          <path d="M35 218 H93 M35 278 H93" />
          <path d={inspiration ? 'M40 218 L90 225' : 'M40 218 V278'} />
        </g>
      )}
      {routes(mode, phase).map((route) => {
        const points = streamline(route).getSpacedPoints(48)
        if (!inspiration) points.reverse()
        return (
          <g key={route}>
            <polyline
              points={points.map((p) => [360 - 100 * p.z, 300 - 100 * p.y].join(',')).join(' ')}
              stroke={color}
              strokeWidth="6"
              fill="none"
            />
            {points.map((p, i) => {
              if (i % 8 !== 4) return null
              const angle =
                (Math.atan2(p.y - points[i + 1].y, p.z - points[i + 1].z) * 180) / Math.PI
              return (
                <path
                  key={i}
                  d="M-9 -10 L12 0 L-9 10 Z"
                  transform={`translate(${360 - 100 * p.z} ${300 - 100 * p.y}) rotate(${angle})`}
                  fill={color}
                />
              )
            })}
          </g>
        )
      })}
      <g fontSize="17" fill="#e0f2fe">
        <text x="36" y="66">
          Upper airway
        </text>
        <text x="36" y="174">
          {mode === 'speaking-valve'
            ? 'Speaking valve'
            : mode === 'capped'
              ? 'Cap'
              : 'Tube connector'}
        </text>
        <text x="36" y="416">
          {mode === 'inflated' ? 'Inflated cuff' : 'Deflated cuff'}
        </text>
      </g>
    </svg>
  )
}
