'use client'

import { useState } from 'react'

/** Volume of the zone after microwave ablation, % of the first scan. */
const POINTS = [
  { month: 0, share: 100, label: 'Same day' },
  { month: 1, share: 72, label: '1 month' },
  { month: 3, share: 38, label: '3 months' },
  { month: 6, share: 34, label: '6 months' },
  { month: 12, share: 36, label: '12 months' },
]
const W = 340
const H = 168
const x = (month: number) => 38 + (month / 12) * (W - 72)
const y = (share: number) => 14 + (1 - share / 100) * (H - 42)

export function VolumeChart() {
  const [on, setOn] = useState<number>()
  const shown = on === undefined ? undefined : POINTS[on]
  return (
    <figure className="rounded-xl border border-border bg-card p-3">
      <figcaption className="text-sm font-semibold leading-5">
        Zone volume after microwave, % of the same-day scan
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-2 w-full"
        role="img"
        aria-label={`Zone volume falls: ${POINTS.map(({ label, share }) => `${label} ${share}%`).join(', ')}`}
        onPointerLeave={() => setOn(undefined)}
      >
        {[0, 50, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={38}
              x2={W - 34}
              y1={y(tick)}
              y2={y(tick)}
              className="stroke-border"
              strokeWidth={1}
            />
            <text
              x={32}
              y={y(tick) + 4}
              textAnchor="end"
              className="fill-muted-foreground text-[11px]"
            >
              {tick}
            </text>
          </g>
        ))}
        {[0, 1, 3, 6, 9, 12].map((tick) => (
          <text
            key={tick}
            x={x(tick)}
            y={H - 8}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {tick === 12 ? '12 mo' : tick}
          </text>
        ))}
        <polyline
          points={POINTS.map(({ month, share }) => `${x(month)},${y(share)}`).join(' ')}
          fill="none"
          stroke="#0891b2"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {POINTS.map(({ month, share }, i) => (
          <g key={month} onPointerEnter={() => setOn(i)}>
            <circle cx={x(month)} cy={y(share)} r={14} fill="transparent" />
            <circle
              cx={x(month)}
              cy={y(share)}
              r={on === i ? 6 : 4.5}
              fill="#0891b2"
              className="stroke-card"
              strokeWidth={2}
            />
            <text
              x={x(month) + (month < 2 ? 9 : 0)}
              y={y(share) - (month < 2 ? 2 : 10)}
              textAnchor={month < 2 ? 'start' : 'middle'}
              className="fill-foreground text-[12px] font-semibold"
            >
              {share}
            </text>
          </g>
        ))}
      </svg>
      <p className="min-h-5 text-xs leading-5 text-muted-foreground" aria-live="polite">
        {shown
          ? `${shown.label}: ${shown.share}% of the volume on the day of treatment.`
          : 'Mean of 30 nodules, transbronchial microwave (Chan 2021); only 11 were scanned at 6 months and 8 at 12.'}
      </p>
    </figure>
  )
}
