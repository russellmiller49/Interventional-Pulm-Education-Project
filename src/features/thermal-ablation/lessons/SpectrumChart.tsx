import { type PointerEvent, useRef } from 'react'

import { cn } from '@/lib/cn'

import { type Laser, lasers } from '../engine/lasers'
import { spectrum } from '../engine/spectrum'

const W = 760
const H = 214
const LEFT = 58
const RIGHT = 14
const TOP = 30
const BOTTOM = 26
const [NM0, NM1] = [450, 11000]
const [MU0, MU1] = [0.05, 20000]
const x = (nm: number) => LEFT + ((W - LEFT - RIGHT) * Math.log(nm / NM0)) / Math.log(NM1 / NM0)
const y = (mu: number) => TOP + (H - TOP - BOTTOM) * (1 - Math.log(mu / MU0) / Math.log(MU1 / MU0))
const line = (column: 1 | 2) =>
  spectrum
    .filter((row) => row[column] !== null)
    .map(
      (row, i) => `${i ? 'L' : 'M'}${x(row[0]).toFixed(1)} ${y(row[column] as number).toFixed(1)}`,
    )
    .join('')
const waterLine = line(1)
const bloodLine = line(2)

/** Rows for the names, so that neighbors do not collide. */
const LIFT: Record<Laser['id'], number> = {
  ktp: 0,
  d980: 0,
  ndyag: 1,
  ndyap: 0,
  d1470: 1,
  thulium: 0,
  hoyag: 1,
  co2: 0,
}

/** How strongly water and blood take up light, with the lasers of the airway along it. */
export function SpectrumChart({
  laser,
  onChange,
}: {
  laser: Laser
  onChange: (id: Laser['id']) => void
}) {
  const svg = useRef<SVGSVGElement>(null)
  const pick = (event: PointerEvent) => {
    const box = svg.current?.getBoundingClientRect()
    if (!box) return
    const at = ((event.clientX - box.left) / box.width) * W
    const nearest = lasers.reduce((a, b) =>
      Math.abs(x(b.nm) - at) < Math.abs(x(a.nm) - at) ? b : a,
    )
    if (nearest.id !== laser.id) onChange(nearest.id)
  }
  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${H}`}
      className="block max-h-[32vh] w-full cursor-pointer touch-none select-none"
      role="img"
      aria-label="Absorption by water and by blood against wavelength, on logarithmic scales. Blood absorbs green light strongly and near infrared weakly. Water absorbs almost nothing in green, little at 1,064 nm, and very strongly from 1,470 nm on."
      onPointerDown={pick}
      onPointerMove={(event) => event.buttons === 1 && pick(event)}
    >
      <defs>
        <clipPath id="spectrum-plot">
          <rect x={LEFT} y={TOP} width={W - LEFT - RIGHT} height={H - TOP - BOTTOM} />
        </clipPath>
      </defs>
      {[0.1, 10, 1000].map((mu) => (
        <g key={mu}>
          <line x1={LEFT} x2={W - RIGHT} y1={y(mu)} y2={y(mu)} stroke="#334155" strokeWidth={1} />
          <text x={LEFT - 6} y={y(mu) + 4} textAnchor="end" className="fill-slate-300 text-[11px]">
            {mu.toLocaleString('en-US')}
          </text>
        </g>
      ))}
      <text
        transform={`translate(12 ${(TOP + H - BOTTOM) / 2}) rotate(-90)`}
        textAnchor="middle"
        className="fill-slate-300 text-[11px]"
      >
        Absorption, per cm
      </text>
      {[500, 1000, 2000, 5000, 10000].map((nm) => (
        <text
          key={nm}
          x={x(nm)}
          y={H - 8}
          textAnchor="middle"
          className="fill-slate-300 text-[11px]"
        >
          {nm.toLocaleString('en-US')} nm
        </text>
      ))}
      <g clipPath="url(#spectrum-plot)" fill="none" strokeWidth={2.2} strokeLinejoin="round">
        <path d={waterLine} stroke="#3987e5" />
        <path d={bloodLine} stroke="#e66767" />
      </g>
      {lasers.map(({ id, nm, name }) => {
        const on = id === laser.id
        return (
          <g key={id}>
            <line
              x1={x(nm)}
              x2={x(nm)}
              y1={TOP - 3}
              y2={H - BOTTOM}
              stroke={on ? '#67e8f9' : '#94a3b8'}
              strokeWidth={on ? 2.5 : 1}
              strokeDasharray={on ? undefined : '2 4'}
            />
            <text
              x={x(nm)}
              y={LIFT[id] ? 11 : 24}
              textAnchor="middle"
              className={cn(
                'text-[11px]',
                on ? 'fill-cyan-200 font-bold' : 'fill-slate-300 font-medium',
              )}
            >
              {name}
            </text>
          </g>
        )
      })}
      <text x={x(570)} y={y(520)} className="fill-slate-100 text-[12px] font-semibold">
        Blood
      </text>
      <text x={x(3300)} y={y(5200)} className="fill-slate-100 text-[12px] font-semibold">
        Water
      </text>
    </svg>
  )
}
