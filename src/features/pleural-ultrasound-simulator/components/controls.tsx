'use client'

import type { MouseEvent, ReactNode } from 'react'
import { useEffect, useRef } from 'react'

import { cn } from '@/lib/cn'

/** A choice of a few settings, one of them on. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { readonly value: T; readonly label: string; readonly hint?: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-muted p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.hint}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'h-8 whitespace-nowrap rounded-md px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === option.value
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean
  onClick: (event: MouseEvent<HTMLButtonElement>) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        on
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border bg-background text-foreground hover:bg-muted',
      )}
    >
      {children}
    </button>
  )
}

export function Slider({
  label,
  value,
  min,
  max,
  step,
  shown,
  onChange,
  className,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  /** The value in words, for the readout beside the label. */
  shown?: string
  onChange: (value: number) => void
  className?: string
}) {
  return (
    <label className={cn('flex min-w-0 items-center gap-2 text-[13px]', className)}>
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <input
        type="range"
        value={value}
        min={min}
        max={max}
        step={step}
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-5 w-full min-w-12 accent-primary"
      />
      {shown ? <span className="shrink-0 tabular-nums">{shown}</span> : null}
    </label>
  )
}

/** Acts once on a press and keeps acting while held. */
export function HoldButton({
  label,
  onStep,
  children,
  className,
}: {
  label: string
  onStep: () => void
  children: ReactNode
  className?: string
}) {
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const act = useRef(onStep)
  useEffect(() => {
    act.current = onStep
  })
  const stop = () => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(event) => {
        if (event.button !== 0) return
        event.currentTarget.setPointerCapture?.(event.pointerId)
        act.current()
        stop()
        const began = Date.now()
        timer.current = setInterval(() => {
          if (Date.now() - began > 260) act.current()
        }, 45)
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onLostPointerCapture={stop}
      onContextMenu={(event) => event.preventDefault()}
      onClick={(event) => {
        // A keyboard press arrives as a click with no pointer behind it.
        if (event.detail === 0) act.current()
      }}
      className={cn(
        'grid h-9 touch-none select-none place-items-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-muted active:bg-primary active:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      {children}
    </button>
  )
}
