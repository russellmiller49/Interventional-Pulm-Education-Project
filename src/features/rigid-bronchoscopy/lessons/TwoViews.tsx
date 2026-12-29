import type { ReactNode } from 'react'

/** The scene from outside, and beside it the telescope with what it shows in words. */
export function TwoViews({
  scene,
  telescope,
  children,
}: {
  scene: ReactNode
  telescope: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="flex min-h-0 flex-1 flex-col sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(15rem,37%)]">
      <div className="relative min-h-0 flex-1 overflow-hidden">{scene}</div>
      <div className="flex min-h-0 items-center gap-3 border-white/10 bg-slate-950/45 p-3 max-sm:border-t sm:flex-col sm:items-stretch sm:overflow-y-auto sm:border-l">
        <div className="mx-auto w-40 shrink-0 sm:w-full sm:max-w-[min(100%,46vh)]">{telescope}</div>
        <div className="min-w-0 flex-1 space-y-3 self-stretch max-sm:max-h-44 max-sm:overflow-y-auto sm:flex-none">
          {children}
        </div>
      </div>
    </div>
  )
}

export function ViewNote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <p className="text-sm leading-6 text-slate-100">
      <strong className="block text-cyan-200">{title}</strong>
      {children}
    </p>
  )
}

export function OnTheLeftHead() {
  return (
    <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
      ← Head · Feet →
    </p>
  )
}

const TONE = {
  plain: 'text-white',
  good: 'text-emerald-300',
  warn: 'text-amber-300',
  bad: 'text-rose-300',
}
export type Tone = keyof typeof TONE

export function Readout({
  label,
  value,
  unit,
  tone = 'plain',
}: {
  label: string
  value: string
  unit?: string
  tone?: Tone
}) {
  return (
    <div className="min-w-0 rounded-lg border border-white/15 bg-black/50 px-3 py-1.5">
      <dt className="truncate text-xs text-slate-300">{label}</dt>
      <dd className={`text-xl font-semibold tabular-nums ${TONE[tone]}`}>
        {value}
        {unit && <span className="ml-1 text-xs font-medium text-slate-300">{unit}</span>}
      </dd>
    </div>
  )
}
