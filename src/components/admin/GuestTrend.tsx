'use client'

import { useState } from 'react'

export interface GuestDay {
  readonly day: string
  readonly visits: number
  readonly learning: number
}

const WIDTH = 720
const HEIGHT = 200
const PAD = { top: 12, right: 12, bottom: 24, left: 36 }

const series = [
  { key: 'visits', label: 'Visits', color: 'var(--series-1)' },
  { key: 'learning', label: 'Started learning', color: 'var(--series-2)' },
] as const

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString('en-US', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })

/** A round number at or above the largest day, that divides into four whole steps. */
function axisTop(max: number) {
  for (let scale = 1; ; scale *= 10) {
    for (const step of [1, 2, 5]) if (4 * step * scale >= max) return 4 * step * scale
  }
}

/** Visits a day, and how many of them started learning. */
export function GuestTrend({ days }: { days: readonly GuestDay[] }) {
  const [active, setActive] = useState<number | null>(null)
  const top = axisTop(Math.max(...days.map((day) => day.visits), 1))
  const plotWidth = WIDTH - PAD.left - PAD.right
  const plotHeight = HEIGHT - PAD.top - PAD.bottom
  const x = (index: number) =>
    PAD.left + (days.length > 1 ? (index / (days.length - 1)) * plotWidth : plotWidth / 2)
  const y = (value: number) => PAD.top + plotHeight * (1 - value / top)
  const point = active === null ? null : days[active]
  const every = days.length > 10 ? 7 : 1

  function follow(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const at = ((event.clientX - box.left) / box.width) * WIDTH
    const index = Math.round(((at - PAD.left) / plotWidth) * (days.length - 1))
    setActive(Math.min(days.length - 1, Math.max(0, index)))
  }

  function step(event: React.KeyboardEvent) {
    const move = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
    if (!move) return
    event.preventDefault()
    setActive((value) =>
      Math.min(days.length - 1, Math.max(0, (value ?? (move > 0 ? -1 : days.length)) + move)),
    )
  }

  return (
    <figure className="space-y-2 [--series-1:#257de0] [--series-2:#f47230] dark:[--series-1:#338ced] dark:[--series-2:#e76624]">
      <figcaption className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm">
        <span className="font-medium">Each day</span>
        {series.map((item) => (
          <span key={item.key} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span aria-hidden className="h-0.5 w-4 rounded" style={{ background: item.color }} />
            {item.label}
          </span>
        ))}
      </figcaption>
      <div className="relative">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full touch-pan-y text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="img"
          aria-label="Guest visits each day, and how many started learning. The table below has every number."
          tabIndex={0}
          onPointerMove={follow}
          onPointerLeave={() => setActive(null)}
          onKeyDown={step}
          onBlur={() => setActive(null)}
        >
          {[0, 1, 2, 3, 4].map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y((top / 4) * tick)}
                y2={y((top / 4) * tick)}
                stroke="currentColor"
                strokeOpacity={tick === 0 ? 0.4 : 0.15}
              />
              <text
                x={PAD.left - 8}
                y={y((top / 4) * tick) + 4}
                textAnchor="end"
                fontSize={11}
                fill="currentColor"
              >
                {(top / 4) * tick}
              </text>
            </g>
          ))}
          {days.map((day, index) =>
            // Counted back from the last day, which is always labelled.
            (days.length - 1 - index) % every === 0 ? (
              <text
                key={day.day}
                x={x(index)}
                y={HEIGHT - 6}
                textAnchor={index === days.length - 1 ? 'end' : 'middle'}
                fontSize={11}
                fill="currentColor"
              >
                {dayLabel(day.day)}
              </text>
            ) : null,
          )}
          {active !== null ? (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={PAD.top + plotHeight}
              stroke="currentColor"
              strokeOpacity={0.5}
            />
          ) : null}
          {series.map((item) => (
            <g key={item.key}>
              <polyline
                fill="none"
                stroke={item.color}
                strokeWidth={2}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={days.map((day, index) => `${x(index)},${y(day[item.key])}`).join(' ')}
              />
              {active !== null ? (
                <circle
                  cx={x(active)}
                  cy={y(days[active][item.key])}
                  r={4}
                  fill={item.color}
                  className="stroke-card"
                  strokeWidth={2}
                />
              ) : null}
            </g>
          ))}
        </svg>
        {point && active !== null ? (
          <div
            role="status"
            className="pointer-events-none absolute top-1 rounded-md border bg-popover px-3 py-2 text-xs shadow-md"
            style={
              active < days.length / 2
                ? { left: `calc(${(x(active) / WIDTH) * 100}% + 10px)` }
                : { right: `calc(${100 - (x(active) / WIDTH) * 100}% + 10px)` }
            }
          >
            <p className="text-muted-foreground">{dayLabel(point.day)}</p>
            {series.map((item) => (
              <p key={item.key} className="mt-0.5 flex items-center gap-2">
                <span aria-hidden className="h-0.5 w-3" style={{ background: item.color }} />
                <strong className="tabular-nums">{point[item.key]}</strong>
                <span className="text-muted-foreground">{item.label}</span>
              </p>
            ))}
          </div>
        ) : null}
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground">Show the numbers</summary>
        <div className="mt-2 max-h-64 overflow-auto">
          <table className="w-full max-w-md text-left">
            <thead className="border-b text-muted-foreground">
              <tr>
                {['Day', ...series.map((item) => item.label)].map((heading) => (
                  <th key={heading} scope="col" className="px-2 py-1 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {[...days].reverse().map((day) => (
                <tr key={day.day} className="border-b last:border-b-0">
                  <th scope="row" className="px-2 py-1 font-normal">
                    {dayLabel(day.day)}
                  </th>
                  <td className="px-2 py-1">{day.visits}</td>
                  <td className="px-2 py-1">{day.learning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
