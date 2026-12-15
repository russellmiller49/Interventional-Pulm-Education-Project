import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

/** The page frame of a learner page in the new interface. */
export function LmsPage({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn('lms-surface mx-auto w-full max-w-[1440px] px-4 pb-20 pt-8 sm:px-6', className)}
    >
      {children}
    </div>
  )
}

export function PageHeading({
  eyebrow,
  title,
  lead,
  actions,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  lead?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl space-y-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-primary">{eyebrow}</p>
        ) : null}
        <h1 className="text-balance text-3xl font-semibold tracking-tight text-foreground md:text-[2.25rem] md:leading-[1.15]">
          {title}
        </h1>
        {lead ? (
          <p className="text-pretty text-base leading-7 text-muted-foreground">{lead}</p>
        ) : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function SectionHeading({
  title,
  detail,
  action,
  id,
}: {
  title: ReactNode
  detail?: ReactNode
  action?: ReactNode
  id?: string
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
      <div className="space-y-1">
        <h2 id={id} className="text-xl font-semibold tracking-tight text-foreground">
          {title}
        </h2>
        {detail ? <p className="text-sm text-muted-foreground">{detail}</p> : null}
      </div>
      {action}
    </div>
  )
}

export function Panel({
  children,
  className,
  as: Tag = 'section',
  ...props
}: {
  children: ReactNode
  className?: string
  as?: 'section' | 'div' | 'article' | 'aside'
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <Tag
      className={cn('rounded-2xl border border-border/80 bg-card p-5 shadow-sm sm:p-6', className)}
      {...props}
    >
      {children}
    </Tag>
  )
}

export function Chip({
  children,
  className,
  tone = 'neutral',
}: {
  children: ReactNode
  className?: string
  tone?: 'neutral' | 'primary' | 'success' | 'warning'
}) {
  const tones = {
    neutral: 'border-border bg-muted/60 text-muted-foreground',
    primary: 'border-primary/25 bg-primary/10 text-primary',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    warning: 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200',
  } as const
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}

/**
 * Progress as a bar: the solid part is what is done, the pale part what has only been opened.
 * `label` is read out; the bar itself carries no text.
 */
export function ProgressBar({
  done,
  opened = 0,
  total,
  label,
  className,
  barClassName = 'bg-primary',
}: {
  done: number
  opened?: number
  total: number
  label: string
  className?: string
  barClassName?: string
}) {
  const safeTotal = Math.max(total, 1)
  const donePercent = Math.min(100, (done / safeTotal) * 100)
  const openedPercent = Math.min(100, (Math.max(opened, done) / safeTotal) * 100)
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={Math.min(done, total)}
      aria-valuetext={label}
      className={cn('relative h-1.5 overflow-hidden rounded-full bg-muted', className)}
    >
      <span
        className={cn('absolute inset-y-0 start-0 rounded-full opacity-25', barClassName)}
        style={{ width: `${openedPercent}%` }}
      />
      <span
        className={cn('absolute inset-y-0 start-0 rounded-full', barClassName)}
        style={{ width: `${donePercent}%` }}
      />
    </div>
  )
}

/** Progress as a ring, for a headline figure. Decorative: pair it with the words. */
export function ProgressRing({
  percent,
  size = 56,
  stroke = 5,
  children,
  className,
}: {
  percent: number
  size?: number
  stroke?: number
  children?: ReactNode
  className?: string
}) {
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const value = Math.max(0, Math.min(100, percent))
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', className)}
      style={{ width: size, height: size }}
    >
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        aria-hidden
        className="-rotate-90"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - value / 100)}
          className="stroke-primary transition-[stroke-dashoffset] duration-500 motion-reduce:transition-none"
        />
      </svg>
      <span className="lms-num absolute inset-0 flex items-center justify-center text-xs font-semibold text-foreground">
        {children}
      </span>
    </span>
  )
}

export function EmptyNote({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/30 px-6 py-10 text-center">
      <p className="text-base font-semibold text-foreground">{title}</p>
      {children ? (
        <p className="mx-auto mt-1.5 max-w-md text-sm leading-6 text-muted-foreground">
          {children}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  )
}

/** The primary and secondary link styles of the learner pages. */
export const linkButton = {
  primary:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/25 transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  secondary:
    'inline-flex h-10 items-center justify-center gap-2 rounded-full border border-border bg-background px-5 text-sm font-semibold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  quiet:
    'inline-flex items-center gap-1.5 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
} as const
