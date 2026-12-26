import { useMemo } from 'react'

import { type Mode, peakVolts, SPARK } from '../engine/generator'

const W = 760
const H = 190
const [LEFT, RIGHT, TOP, BOTTOM] = [66, 116, 14, 26]
/** Time across the screen: 60 µs of output, or 1 s for a mode whose phases take turns. */
const SPAN = 60
const CYCLE = 1000 / 350
const RANGES = [250, 500, 1000, 2000, 5000]

/** Height of the wave at a time, as a share of its peak. */
function wave({ wave: shape, crest }: Mode, t: number) {
  if (shape !== 'bursts') return Math.sin((2 * Math.PI * t) / CYCLE)
  const every = crest > 5 ? 30 : 15
  // A train of sparks that dies away; the higher the crest factor, the shorter it is.
  const fade = crest > 5 ? (crest > 7 ? 1.7 : 2.6) : 4.4
  const omega = (2 * Math.PI) / CYCLE
  const ring = (at: number) => Math.sin(omega * at) * Math.exp(-at / fade)
  return ring(t % every) / ring(Math.atan(omega * fade) / omega)
}

/** The voltage at the tip against time, with the level above which sparks fly. */
export function Oscilloscope({
  mode,
  effect,
  live,
}: {
  mode: Mode
  effect: number
  live: boolean
}) {
  const peak = peakVolts(mode, effect)
  const effective = peak / mode.crest
  const range = RANGES.find((r) => r >= peak * 1.08) ?? 5000
  const mid = (TOP + H - BOTTOM) / 2
  const y = (volts: number) => mid - (volts / range) * ((H - TOP - BOTTOM) / 2)
  const x = (t: number) => LEFT + (t / SPAN) * (W - LEFT - RIGHT)
  const phases = mode.wave === 'phases'
  const path = useMemo(() => {
    const n = 1400
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = (i / n) * SPAN
      const share = phases ? (t % 20 < 6 ? 1 : 0.24) : 1
      const at = LEFT + (t / SPAN) * (W - LEFT - RIGHT)
      const volts = wave(mode, t) * peak * share
      return `${i ? 'L' : 'M'}${at.toFixed(1)} ${(mid - (volts / range) * ((H - TOP - BOTTOM) / 2)).toFixed(1)}`
    }).join('')
  }, [mid, mode, peak, phases, range])
  const spark = peak > SPARK * 1.02
  const ink = mode.pedal === 'cut' ? '#facc15' : '#38bdf8'
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="block max-h-[28vh] w-full"
      role="img"
      aria-label={`Voltage of ${mode.id}: peak ${Math.round(peak)} volts, effective ${Math.round(effective)} volts. ${spark ? 'The peaks pass 200 volts, so sparks form.' : 'The peaks stay below 200 volts, so no spark forms.'}`}
    >
      {[range, 0, -range].map((volts) => (
        <g key={volts}>
          <line
            x1={LEFT}
            x2={W - RIGHT}
            y1={y(volts)}
            y2={y(volts)}
            stroke="#334155"
            strokeWidth={1}
          />
          <text
            x={LEFT - 7}
            y={y(volts) + 4}
            textAnchor="end"
            className="fill-slate-300 text-[11px] tabular-nums"
          >
            {volts > 0 ? '+' : ''}
            {volts.toLocaleString('en-US').replace('-', '−')} V
          </text>
        </g>
      ))}
      <rect
        x={LEFT}
        width={W - LEFT - RIGHT}
        y={y(SPARK)}
        height={y(-SPARK) - y(SPARK)}
        fill="#22d3ee"
        opacity={0.1}
      />
      <path
        d={path}
        fill="none"
        stroke={ink}
        strokeWidth={live ? 2 : 1.4}
        strokeLinejoin="round"
        opacity={live ? 1 : 0.75}
      />
      {[SPARK, -SPARK].map((volts) => (
        <line
          key={volts}
          x1={LEFT}
          x2={W - RIGHT}
          y1={y(volts)}
          y2={y(volts)}
          stroke="#67e8f9"
          strokeWidth={1.4}
          strokeDasharray="5 5"
        />
      ))}
      <text x={W - RIGHT + 8} y={y(SPARK) - 3} className="fill-cyan-200 text-[11px] font-semibold">
        200 V: sparks
      </text>
      <text x={W - RIGHT + 8} y={y(SPARK) + 11} className="fill-cyan-200 text-[11px]">
        start here
      </text>
      <text x={LEFT} y={H - 7} className="fill-slate-300 text-[11px]">
        0
      </text>
      <text x={x(SPAN)} y={H - 7} textAnchor="end" className="fill-slate-300 text-[11px]">
        {phases ? 'about 2 seconds' : '60 millionths of a second'}
      </text>
    </svg>
  )
}
