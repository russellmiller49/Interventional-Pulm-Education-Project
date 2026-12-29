'use client'

import { useState } from 'react'

import { cn } from '@/lib/cn'

import { type ControlRow, controlRows, sideBySide } from '../content/evidence'

const INK = { bronch: '#18a3c4', other: '#d9702c' }
const NAMES = { bronch: 'Bronchoscopic', other: 'Radiation or percutaneous' }

function Legend({ other = NAMES.other }: { other?: string }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-200">
      {[
        [INK.bronch, NAMES.bronch],
        [INK.other, other],
      ].map(([color, name]) => (
        <li key={name} className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: color }} aria-hidden />
          {name}
        </li>
      ))}
    </ul>
  )
}

const ticks = [40, 60, 80, 100]
const left = (value: number, from: number) => `${((value - from) / (100 - from)) * 100}%`

function Rules({ from, at }: { from: number; at: number[] }) {
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      {at.map((tick) => (
        <span
          key={tick}
          className="absolute inset-y-0 w-px bg-white/10"
          style={{ left: left(tick, from) }}
        />
      ))}
    </span>
  )
}

function Scale({ from, at }: { from: number; at: number[] }) {
  return (
    <div className="relative h-5 text-xs text-slate-400">
      {at.map((tick) => (
        <span
          key={tick}
          className="absolute -translate-x-1/2 tabular-nums"
          style={{ left: left(tick, from) }}
        >
          {tick}
          {tick === 100 && '%'}
        </span>
      ))}
    </div>
  )
}

const GRID =
  'grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)] sm:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] gap-x-4'

/** Local control, one dot for each study. Choosing a row shows what it counted. */
export function ControlChart() {
  const [on, setOn] = useState<ControlRow>(controlRows[0])
  return (
    <figure className="mx-auto flex h-full w-full max-w-3xl flex-col justify-center gap-3 p-5 text-slate-100">
      <figcaption>
        <p className="text-base font-semibold">Local control, as each study counted it</p>
        <p className="text-sm text-slate-300">
          The rows are not alike. Choose one to see what was counted, when, and in how many.
        </p>
      </figcaption>
      <Legend />
      <div className={GRID}>
        <span />
        <Scale from={40} at={ticks} />
      </div>
      <ul className="-mt-2">
        {controlRows.map((row) => (
          <li key={row.label + row.detail}>
            <button
              type="button"
              aria-pressed={on === row}
              onClick={() => setOn(row)}
              onPointerEnter={() => setOn(row)}
              onFocus={() => setOn(row)}
              className={cn(
                GRID,
                'w-full items-center rounded-lg py-1.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                on === row && 'bg-white/10',
              )}
            >
              <span className="pl-2 text-sm leading-5">
                {row.label}
                <span className="block text-xs text-slate-400">
                  {row.detail}, {row.when}
                </span>
              </span>
              <span className="relative block h-9">
                <Rules from={40} at={ticks} />
                <span
                  className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#0b1a2c]"
                  style={{ left: left(row.value, 40), background: INK[row.route] }}
                />
                <span
                  className="absolute top-1/2 -translate-y-1/2 text-sm font-semibold tabular-nums"
                  style={{ right: `calc(100% - ${left(row.value, 40)} + 0.9rem)` }}
                >
                  {row.value}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <p aria-live="polite" className="rounded-xl bg-white/5 px-3 py-2 text-sm leading-6">
        <strong>{on.detail}</strong>: {on.counted.toLowerCase()}, {on.value}% at {on.when}, {on.n}.
      </p>
    </figure>
  )
}

/** One study, two routes. */
export function SideChart() {
  const at = [0, 25, 50, 75, 100]
  return (
    <figure className="mx-auto flex h-full w-full max-w-3xl flex-col justify-center gap-3 p-5 text-slate-100">
      <figcaption>
        <p className="text-base font-semibold">
          Microwave for stage I cancer: through the airway or through the chest wall
        </p>
        <p className="text-sm text-slate-300">
          126 patients, one center, not randomized (Wang 2025). Percent of patients.
        </p>
      </figcaption>
      <Legend other="Percutaneous" />
      <div className={GRID}>
        <span />
        <Scale from={0} at={at} />
      </div>
      <ul className="-mt-2 space-y-1">
        {sideBySide.map(({ label, bronch, other, note }) => {
          const near = Math.abs(bronch - other) < 6
          return (
            <li
              key={label}
              className={cn(GRID, 'items-center')}
              title={`${label}: ${bronch}% and ${other}%`}
            >
              <span className="text-sm leading-5">
                {label}
                <span className="block text-xs text-slate-400">{note}</span>
              </span>
              <span className="relative block h-14">
                <Rules from={0} at={at} />
                <span
                  aria-hidden
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-white/30"
                  style={{
                    left: left(Math.min(bronch, other), 0),
                    width: `${Math.abs(bronch - other)}%`,
                  }}
                />
                {(
                  [
                    ['bronch', bronch],
                    ['other', other],
                  ] as const
                ).map(([route, value], i) => (
                  <span key={route}>
                    <span
                      className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[#0b1a2c]"
                      style={{
                        left: left(value, 0),
                        top: near ? (i ? '66%' : '34%') : '50%',
                        background: INK[route],
                      }}
                    />
                    <span
                      className={cn(
                        'absolute -translate-y-1/2 text-sm font-semibold tabular-nums',
                        !near && '-translate-x-1/2',
                      )}
                      style={
                        near
                          ? {
                              right: `calc(100% - ${left(value, 0)} + 0.9rem)`,
                              top: i ? '66%' : '34%',
                            }
                          : { left: left(value, 0), top: '18%' }
                      }
                    >
                      {value}
                    </span>
                  </span>
                ))}
              </span>
            </li>
          )
        })}
      </ul>
      <p className="rounded-xl bg-white/5 px-3 py-2 text-sm leading-6">
        Control looked the same and harm looked lower. The doctors chose the route, so tumors near
        the pleura or easy to reach may have been sorted before the count began.
      </p>
    </figure>
  )
}
