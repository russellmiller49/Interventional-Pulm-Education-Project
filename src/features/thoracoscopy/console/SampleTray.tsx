'use client'

import type { Bite } from '../engine/session'

const SCALE = 4.2

/** The samples so far, drawn to one scale: size, and whether fat came with them. */
export function SampleTray({ bites }: { bites: Bite[] }) {
  if (!bites.length) return null
  return (
    <figure className="rounded-xl border border-border bg-muted/50 p-3">
      <ul className="flex !list-none flex-wrap items-end gap-x-2 gap-y-2 !pl-0">
        {bites.map(({ mm, fat, part }, i) => (
          <li key={i} className="!pl-0 text-center text-[11px] leading-4 text-muted-foreground">
            <svg
              width={Math.max(mm * SCALE, 20)}
              height={mm > 8 ? 26 : 16}
              viewBox={`0 0 ${Math.max(mm * SCALE, 20)} ${mm > 8 ? 26 : 16}`}
              role="img"
              aria-label={
                mm === 0
                  ? `Sample ${i + 1}: empty jaws`
                  : `Sample ${i + 1}: ${Math.round(mm)} mm, ${fat ? 'with fat' : 'no fat'}`
              }
            >
              {mm === 0 ? (
                <path d="M5 4 15 12M15 4 5 12" stroke="currentColor" strokeWidth={1.6} />
              ) : (
                <Piece
                  width={mm * SCALE}
                  height={mm > 8 ? 26 : 16}
                  fat={fat}
                  lung={part === 'lung'}
                />
              )}
            </svg>
            <span className="block tabular-nums">{mm ? Math.round(mm) : 'none'}</span>
          </li>
        ))}
      </ul>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#c9766a]" aria-hidden /> Pleura
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f0c75e]" aria-hidden /> Fat
        </span>
        <span>Sizes in mm</span>
      </figcaption>
    </figure>
  )
}

function Piece({
  width: w,
  height: h,
  fat,
  lung,
}: {
  width: number
  height: number
  fat: boolean
  lung: boolean
}) {
  const top = fat ? h * 0.5 : h * 0.72
  const strip = `M1 ${top * 0.6} Q${w * 0.12} ${top * 0.08} ${w * 0.38} ${top * 0.24} T${w * 0.8} ${top * 0.16} Q${w - 1} ${top * 0.3} ${w - 1} ${top * 0.72}`
  return (
    <>
      {fat && (
        <path
          d={`M${w * 0.06} ${top * 0.6} H${w * 0.95} Q${w * 0.9} ${h * 0.98} ${w * 0.66} ${h * 0.86} T${w * 0.34} ${h * 0.92} Q${w * 0.08} ${h * 0.94} ${w * 0.06} ${top * 0.6}Z`}
          fill="#f0c75e"
          stroke="#c99a35"
          strokeWidth={0.8}
        />
      )}
      <path
        d={`${strip} Q${w * 0.7} ${top * 1.12} ${w * 0.42} ${top * 0.98} T1 ${top * 0.6}Z`}
        fill={lung ? '#a0545c' : '#c9766a'}
        stroke="#8f4138"
        strokeWidth={0.8}
      />
    </>
  )
}
