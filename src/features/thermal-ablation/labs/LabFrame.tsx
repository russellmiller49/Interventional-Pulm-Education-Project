import { Check } from 'lucide-react'
import { type ReactNode, useCallback, useState } from 'react'

import { cn } from '@/lib/cn'

import type { Goal, LabState } from '../content/labs'
import type { Said } from '../content/verdicts'
import { SWEEP } from '../engine/rig'
import { type BenchState, findings } from '../lessons/benchKit'

/** Bench and pedals on the left, settings on the right, all on one screen. */
export function LabFrame({ stage, panel }: { stage: ReactNode; panel: ReactNode }) {
  return (
    <div className="container pb-6 pt-4">
      <div className="grid overflow-hidden rounded-2xl bg-gradient-to-b from-[#050b16] to-[#0f2438] text-white lg:h-[calc(100dvh-var(--site-header-height,5rem)-7.5rem)] lg:min-h-[35rem] lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="flex h-[74svh] min-h-[30rem] flex-col lg:h-auto lg:min-h-0">{stage}</div>
        <div className="space-y-4 border-t border-white/10 bg-slate-950/60 p-4 lg:overflow-y-auto lg:border-l lg:border-t-0">
          {panel}
        </div>
      </div>
    </div>
  )
}

export function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-slate-100">{title}</h2>
      {children}
    </section>
  )
}

/** The goals of a lab: which one is set, which are done, and what the tissue says about it now. */
export function useGoals(goals: Goal[], bench: BenchState, extra: Partial<LabState>) {
  const { rig, report: refresh, fresh } = bench
  const [index, setIndex] = useState(0)
  const [done, setDone] = useState<string[]>([])
  /** The answer to the goal on this piece of tissue, once it is met. */
  const [answer, setAnswer] = useState<string>()
  const goal = goals[index]
  const { mode } = extra
  const read = useCallback(
    (): LabState => ({
      ...findings(rig),
      sealed: rig.block.covered(-SWEEP, SWEEP),
      width: rig.block.width,
      gas: rig.gas,
      stopped: rig.stopped,
      mode,
    }),
    [mode, rig],
  )
  const report = useCallback(() => {
    refresh()
    const now = read()
    if (now.onTime === 0 || !goal.met(now)) return
    setAnswer((old) => old ?? (typeof goal.done === 'string' ? goal.done : goal.done(now)))
    setDone((old) => (old.includes(goal.id) ? old : [...old, goal.id]))
  }, [goal, read, refresh])
  const renew = useCallback(
    (next = index) => {
      setIndex(next)
      setAnswer(undefined)
      fresh(goals[next].tissue)
    },
    [fresh, goals, index],
  )
  const state = read()
  const lost = answer ? null : goal.lost?.(state)
  const said: Said | null = answer
    ? { text: `Done. ${answer}`, tone: 'good' }
    : lost && state.onTime > 0
      ? { text: lost, tone: 'bad' }
      : null
  return { goal, index, done, state, said, report, renew }
}

export function GoalList({
  goals,
  index,
  done,
  onPick,
}: {
  goals: Goal[]
  index: number
  done: string[]
  onPick: (index: number) => void
}) {
  return (
    <Group title={`Goals: ${done.length} of ${goals.length} done`}>
      <ol className="space-y-1.5">
        {goals.map(({ id, title, text }, i) => {
          const met = done.includes(id)
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={i === index}
                onClick={() => onPick(i)}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left text-sm leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300',
                  i === index
                    ? 'border-cyan-300 bg-cyan-300/10'
                    : 'border-white/15 hover:border-white/40',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border',
                    met ? 'border-emerald-400 bg-emerald-500' : 'border-slate-400',
                  )}
                >
                  {met && <Check className="h-3 w-3 text-white" aria-label="Done" />}
                </span>
                <span>
                  <span className="font-semibold text-white">{title}</span>
                  {i === index && <span className="block text-slate-300">{text}</span>}
                </span>
              </button>
            </li>
          )
        })}
      </ol>
    </Group>
  )
}
