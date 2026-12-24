'use client'

import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  RotateCw,
} from 'lucide-react'

import type { Scanner } from '../state/scanner'
import { useStore } from '../state/store'
import { HoldButton } from './controls'

const SLIDE_MM = 1.5
const TURN = 2

/** Which way the marker faces. */
export function markerDirection(rotation: number): string {
  const r = Math.abs(rotation)
  const side = rotation > 0 ? 'left' : 'right'
  if (r <= 15) return 'To the head'
  if (r >= 165) return 'To the feet'
  return `${Math.round(r)}° to the ${side}`
}

export function HandControls({ scanner }: { scanner: Scanner }) {
  const { pose } = useStore(scanner.state)
  const icon = 'h-4 w-4'
  const pair = (
    name: string,
    keys: string,
    shown: string,
    less: { label: string; run: () => void },
    more: { label: string; run: () => void },
    icons: [React.ReactNode, React.ReactNode],
  ) => (
    <div className="grid grid-cols-[1fr_2.25rem_2.25rem] items-center gap-1.5">
      <p className="min-w-0 text-[13px] leading-tight">
        <span className="font-medium">{name}</span>{' '}
        <kbd className="text-[11px] text-muted-foreground">{keys}</kbd>
        <span className="block truncate text-xs text-muted-foreground">{shown}</span>
      </p>
      <HoldButton label={less.label} onStep={less.run}>
        {icons[0]}
      </HoldButton>
      <HoldButton label={more.label} onStep={more.run}>
        {icons[1]}
      </HoldButton>
    </div>
  )
  const chevrons: [React.ReactNode, React.ReactNode] = [
    <ChevronLeft key="l" className={icon} />,
    <ChevronRight key="r" className={icon} />,
  ]
  return (
    <div className="grid grid-cols-[auto_1fr] items-center gap-3 border-t border-border bg-card px-3 py-2.5">
      <div role="group" aria-label="Slide the probe" className="grid grid-cols-3 gap-1">
        <span />
        <HoldButton
          label="Slide toward the head"
          onStep={() => scanner.slide(0, SLIDE_MM)}
          className="w-9"
        >
          <ArrowUp className={icon} />
        </HoldButton>
        <span />
        <HoldButton label="Slide left" onStep={() => scanner.slide(-SLIDE_MM, 0)} className="w-9">
          <ArrowLeft className={icon} />
        </HoldButton>
        <span className="grid place-items-center text-xs text-muted-foreground">Slide</span>
        <HoldButton label="Slide right" onStep={() => scanner.slide(SLIDE_MM, 0)} className="w-9">
          <ArrowRight className={icon} />
        </HoldButton>
        <button
          type="button"
          onClick={() => scanner.squareUp()}
          className="col-span-1 grid h-9 w-9 place-items-center rounded-lg text-[11px] font-medium leading-tight text-primary hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          title="Hold the probe square to the skin"
        >
          Level
        </button>
        <HoldButton
          label="Slide toward the feet"
          onStep={() => scanner.slide(0, -SLIDE_MM)}
          className="w-9"
        >
          <ArrowDown className={icon} />
        </HoldButton>
        <span />
      </div>
      <div className="space-y-1.5">
        {pair(
          'Rotate',
          'Q E',
          markerDirection(pose.rotation),
          { label: 'Rotate counterclockwise', run: () => scanner.turn({ rotation: TURN }) },
          { label: 'Rotate clockwise', run: () => scanner.turn({ rotation: -TURN }) },
          [<RotateCcw key="l" className={icon} />, <RotateCw key="r" className={icon} />],
        )}
        {pair(
          'Tilt',
          'W S',
          pose.tilt === 0 ? 'Square' : `${Math.abs(Math.round(pose.tilt))}° off square`,
          { label: 'Tilt one way', run: () => scanner.turn({ tilt: -1 }) },
          { label: 'Tilt the other way', run: () => scanner.turn({ tilt: 1 }) },
          chevrons,
        )}
        {pair(
          'Rock',
          'A D',
          pose.rock === 0
            ? 'Straight in'
            : `${Math.abs(Math.round(pose.rock))}° to ${pose.rock > 0 ? 'far end' : 'marker'}`,
          { label: 'Rock toward the marker', run: () => scanner.turn({ rock: -1 }) },
          { label: 'Rock away from the marker', run: () => scanner.turn({ rock: 1 }) },
          chevrons,
        )}
      </div>
    </div>
  )
}
