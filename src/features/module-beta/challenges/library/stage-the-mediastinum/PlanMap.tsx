'use client'

import type { KeyboardEvent } from 'react'
import { MAP_STATIONS } from '@/features/ebus-guided/content/station-map'
import styles from './plan.module.css'

/*
 * The course's nodal map, drawn for planning. The geometry is the course's own: station centres
 * from `MAP_STATIONS`, and the airway, landmark vessels and frame copied from `StationMap`, which
 * keeps its drawing private and has no way to pick stations or hide its N-category and access
 * colours. Drawn like a coronal CT: the patient's right is on the left.
 */
const FRAME = { x: 55, y: 0, width: 410, height: 380 }
const AIRWAY: [number, number, number, number, number][] = [
  [260, 18, 260, 150, 26],
  [260, 150, 196, 206, 22],
  [212, 190, 142, 168, 13],
  [196, 206, 170, 268, 18],
  [170, 268, 118, 300, 12],
  [170, 268, 178, 338, 14],
  [260, 150, 352, 222, 20],
  [352, 222, 420, 196, 13],
  [352, 222, 378, 312, 14],
]
export const PLAIN_FILL = '#3f6b4f'

export function PlanMap({
  label,
  flagged,
  tappable,
  pressed,
  onTap,
  fillOf,
  outlined,
  order,
}: {
  label: string
  /** Station → what CT or PET-CT shows there. */
  flagged: ReadonlyMap<string, string>
  /** The stations that answer a tap now; none when the map is only for reading. */
  tappable: ReadonlySet<string>
  pressed: (id: string) => boolean
  onTap: (id: string) => void
  fillOf: (id: string) => string
  /** Stations drawn with the bright outline: on the plan. The amber ring is imaging's. */
  outlined: ReadonlySet<string>
  /** Numbered badges, in this order. */
  order: readonly string[]
}) {
  const key = (id: string) => (event: KeyboardEvent) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    onTap(id)
  }
  return (
    <svg
      viewBox={`${FRAME.x} ${FRAME.y} ${FRAME.width} ${FRAME.height}`}
      role="group"
      aria-label={label}
      data-plan-map
    >
      <rect
        x={FRAME.x}
        y={FRAME.y}
        width={FRAME.width}
        height={FRAME.height}
        rx="16"
        fill="#0a2028"
      />
      <g
        fill="none"
        stroke="#7f9fb0"
        strokeWidth="9"
        strokeLinecap="round"
        opacity=".42"
        aria-hidden
      >
        <path d="M352 44 Q300 58 228 76" />
        <path d="M312 134 Q310 88 346 86 Q384 86 384 132" />
        <path d="M206 132 Q238 136 234 156" />
        <path d="M298 158 L346 160" strokeWidth="16" />
      </g>
      <g fill="none" stroke="#947986" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {AIRWAY.map(([x1, y1, x2, y2, width]) => (
          <path key={`${x1}-${y1}-${x2}`} d={`M${x1} ${y1} L${x2} ${y2}`} strokeWidth={width} />
        ))}
      </g>
      <line
        x1="414"
        y1="167"
        x2="350"
        y2="160"
        stroke="#7f9fb0"
        strokeWidth="1"
        opacity=".8"
        aria-hidden
      />
      <g fill="#a3bec9" fontSize="14" aria-hidden>
        <text x="392" y="64" textAnchor="middle">
          Innominate vein
        </text>
        <text x="428" y="142" textAnchor="middle">
          Aortic arch
        </text>
        <text x="128" y="126" textAnchor="middle">
          Azygos vein
        </text>
        <text x="438" y="172" textAnchor="middle" fontSize="13">
          Left PA
        </text>
        <text x="260" y="14" textAnchor="middle">
          Trachea
        </text>
      </g>
      <g fill="#eaf6f3" fontSize="17" fontWeight="700" aria-hidden>
        <text x="74" y="32" textAnchor="middle">
          R
        </text>
        <text x="446" y="32" textAnchor="middle">
          L
        </text>
      </g>
      {MAP_STATIONS.map((station) => {
        const wide = station.id.length > 2
        const rx = wide ? 27 : 23
        const on = outlined.has(station.id)
        const finding = flagged.get(station.id)
        const number = order.indexOf(station.id) + 1
        const canTap = tappable.has(station.id)
        const name =
          'Station ' +
          station.id +
          ', ' +
          station.name +
          (finding ? ': ' + finding + ' on imaging' : '') +
          (number ? ', number ' + number : '')
        return (
          <g
            key={station.id}
            data-station={station.id}
            data-flagged={finding ? 'true' : undefined}
            data-on-plan={on || undefined}
            className={canTap ? styles.node : undefined}
            {...(canTap
              ? {
                  role: 'button',
                  tabIndex: 0,
                  'aria-pressed': pressed(station.id),
                  'aria-label': name,
                  onClick: () => onTap(station.id),
                  onKeyDown: key(station.id),
                }
              : { role: 'img', 'aria-label': name })}
          >
            {finding && (
              <ellipse
                cx={station.x}
                cy={station.y}
                rx={rx + 6}
                ry={23}
                fill="none"
                stroke="#ffbf62"
                strokeWidth="2.2"
              />
            )}
            <ellipse
              className={styles.shape}
              cx={station.x}
              cy={station.y}
              rx={rx}
              ry="17"
              fill={fillOf(station.id)}
              stroke={on ? '#71e1e5' : '#c7e4e5'}
              strokeWidth={on ? 3 : 1.2}
            />
            <text
              x={station.x}
              y={station.y + 5}
              textAnchor="middle"
              fill="#f4fbfa"
              fontSize="16"
              fontWeight="700"
              aria-hidden
            >
              {station.id}
            </text>
            {number > 0 && (
              <g aria-hidden data-order={number}>
                <circle cx={station.x + rx} cy={station.y - 16} r="10" fill="#ffff93" />
                <text
                  x={station.x + rx}
                  y={station.y - 12}
                  textAnchor="middle"
                  fill="#0a2028"
                  fontSize="11"
                  fontWeight="700"
                >
                  {number}
                </text>
              </g>
            )}
          </g>
        )
      })}
    </svg>
  )
}
