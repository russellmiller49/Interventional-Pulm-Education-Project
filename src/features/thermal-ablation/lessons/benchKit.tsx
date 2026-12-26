import { type KeyboardEvent, type ReactNode, useCallback, useEffect, useState } from 'react'

import { Segmented } from '@/features/procedure-course/lesson/controls'
import { usePedal } from '@/features/therapeutic-bronchoscopy/block/usePedal'
import { cn } from '@/lib/cn'

import type { Finding, Said } from '../content/verdicts'
import type { Hand } from '../engine/hand'
import type { BlockOptions } from '../engine/heatBlock'
import { type Drive, type Motion, Rig, SWEEP } from '../engine/rig'

/** Tissue on the bench, the instrument over it and the pedal. */
export function useBench(options: BlockOptions, look: Hand['look']) {
  const [rig] = useState(() => new Rig(options, look))
  const [, refresh] = useState(0)
  const report = useCallback(() => refresh((n) => n + 1), [])
  const move = useCallback(
    (x: number) => {
      rig.move(x)
      report()
    },
    [report, rig],
  )
  const fresh = useCallback(
    (next: BlockOptions) => {
      rig.fresh(next)
      report()
    },
    [report, rig],
  )
  return { rig, report, move, fresh }
}
export type BenchState = ReturnType<typeof useBench>

/** Puts the instrument over the tissue as the controls have it. */
export function useHand({ rig, report }: BenchState, hand: Partial<Hand>) {
  const { look, gap, spot, color, aim, reachesTissue } = { ...rig.hand, ...hand }
  useEffect(() => {
    rig.hold({ look, gap, spot, color, aim, reachesTissue })
    report()
  }, [aim, color, gap, look, reachesTissue, report, rig, spot])
}

export function PedalButton({
  bench,
  drive,
  tone = 'cyan',
  onPress,
  children = 'Hold the pedal',
  downText = 'Pedal down',
}: {
  bench: BenchState
  drive: Drive
  tone?: 'cyan' | 'yellow' | 'blue'
  onPress?: () => void
  children?: ReactNode
  downText?: string
}) {
  const { rig, move, report } = bench
  const press = useCallback(
    (down: boolean) => {
      if (down) {
        rig.use(drive)
        onPress?.()
      }
      rig.press(down)
      report()
    },
    [drive, onPress, report, rig],
  )
  const { down, props } = usePedal(press)
  // A control moved while the pedal is down takes effect at once.
  useEffect(() => {
    if (down) rig.use(drive)
  }, [down, drive, rig])
  const nudge = (event: KeyboardEvent) => {
    const way = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
    if (way) {
      event.preventDefault()
      move(rig.hand.x + way * 0.6)
    } else props.onKeyDown(event)
  }
  const look = {
    cyan: 'bg-cyan-300 hover:bg-cyan-200',
    yellow: 'bg-yellow-300 hover:bg-yellow-200',
    blue: 'bg-sky-400 hover:bg-sky-300',
  }[tone]
  return (
    <button
      type="button"
      aria-pressed={down}
      {...props}
      onKeyDown={nudge}
      className={cn(
        'touch-none select-none rounded-lg px-5 py-2 text-sm font-bold text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
        down ? 'bg-amber-400 ring-2 ring-amber-200' : look,
      )}
    >
      {down ? downText : children}
    </button>
  )
}

export function MotionControl({
  value,
  onChange,
  bench: { rig, report },
}: {
  value: Motion
  onChange: (motion: Motion) => void
  bench: BenchState
}) {
  return (
    <Segmented
      label="Your hand"
      value={value}
      options={[
        { id: 'still', label: 'Hold still' },
        { id: 'slow', label: 'Paint slowly' },
        { id: 'fast', label: 'Paint fast' },
      ]}
      onChange={(id) => {
        onChange(id)
        rig.pace(id)
        report()
      }}
    />
  )
}

/** Readings over the stage. */
export function Readout({
  rows,
  className,
}: {
  rows: { label: string; value: string; strong?: boolean }[]
  className?: string
}) {
  return (
    <dl
      className={cn(
        'pointer-events-none absolute left-3 top-3 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 rounded-xl bg-slate-950/80 px-3 py-2 text-xs text-slate-200 sm:gap-x-4 sm:gap-y-1 sm:px-4 sm:py-3 sm:text-sm',
        className,
      )}
    >
      {rows.map(({ label, value, strong }) => (
        <div key={label} className="contents">
          <dt>{label}</dt>
          <dd
            className={cn(
              'text-right font-semibold tabular-nums',
              strong ? 'text-amber-200' : 'text-white',
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** What the tissue under the instrument looks like now. */
export function findings({ block, longest, hand }: Rig): Finding & { longest: number } {
  return {
    onTime: block.onTime,
    depth: block.deepest,
    crater: block.deepestCrater,
    char: Math.max(
      block.charred(-SWEEP - 1, SWEEP + 1, 1.2) * ((2 * SWEEP + 2) / Math.max(2, block.width)),
      block.charUnder(hand.x),
    ),
    popped: block.popped !== null,
    tumor: block.tumor,
    longest,
  }
}

export function Verdict({ text, tone, className }: Said & { className?: string }) {
  return (
    <p
      aria-live="polite"
      className={cn(
        'absolute inset-x-3 bottom-3 rounded-xl px-4 py-2.5 text-sm leading-5 text-white',
        tone === 'bad'
          ? 'bg-rose-950/90'
          : tone === 'good'
            ? 'bg-emerald-950/90'
            : 'bg-slate-950/80',
        className,
      )}
    >
      {text}
    </p>
  )
}

export const mm = (value: number) => `${value.toFixed(1)} mm`

/** A pedal without a bench: tells when it is down. */
export function HoldButton({
  onChange,
  children,
  downText = 'Pedal down',
  tone = 'bg-cyan-300 hover:bg-cyan-200',
}: {
  onChange: (down: boolean) => void
  children: ReactNode
  downText?: string
  tone?: string
}) {
  const { down, props } = usePedal(onChange)
  return (
    <button
      type="button"
      aria-pressed={down}
      {...props}
      className={cn(
        'touch-none select-none rounded-lg px-5 py-2 text-sm font-bold text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white',
        down ? 'bg-amber-400 ring-2 ring-amber-200' : tone,
      )}
    >
      {down ? downText : children}
    </button>
  )
}
