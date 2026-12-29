'use client'

import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** Row of controls under a stage. */
export function ControlBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn('border-t border-white/10 bg-slate-950/70 px-4 py-3', className)}>
      {children}
    </div>
  )
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T | undefined
  options: { id: T; label: string }[]
  onChange: (id: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn(
            'rounded-lg border px-3 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
            value === option.id
              ? 'border-cyan-300 bg-cyan-300/20 text-white'
              : 'border-white/20 text-slate-200 hover:bg-white/10',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  text,
  onChange,
}: {
  label: string
  value: number
  min: number
  max: number
  step?: number
  /** Reading beside the label. */
  text: string
  onChange: (value: number) => void
}) {
  return (
    <label className="block min-w-0 text-sm">
      <span className="flex flex-wrap justify-between gap-x-2">
        <span className="font-medium text-slate-100">{label}</span>
        <span className="tabular-nums text-cyan-200">{text}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 h-6 w-full cursor-pointer accent-cyan-300"
      />
    </label>
  )
}

export function StageButton({
  children,
  onClick,
  pressed,
  strong,
}: {
  children: ReactNode
  onClick: () => void
  pressed?: boolean
  strong?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
        strong
          ? 'bg-cyan-300 text-slate-950 hover:bg-cyan-200'
          : pressed
            ? 'border border-cyan-300 bg-cyan-300/20 text-white'
            : 'border border-white/25 text-slate-100 hover:bg-white/10',
      )}
    >
      {children}
    </button>
  )
}
