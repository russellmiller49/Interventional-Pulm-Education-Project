'use client'

import { useEffect, useState } from 'react'

import { cn } from '@/lib/cn'

import { Console } from '../console/Console'
import { WithSession } from '../console/Stage'
import { useSession } from '../console/useSession'
import { chests } from '../content/chests'
import { type Trouble, troubles, type Vitals } from '../content/troubles'
import type { Session } from '../engine/session'
import { Choices } from './Choices'
import { LessonFrame } from './LessonFrame'

export function Monitor({ hr, bp, spo2 }: Vitals) {
  const low = Number(bp.split('/')[0]) < 100
  const cells: [string, string, boolean, string][] = [
    ['HR', String(hr), hr < 50 || hr > 110, 'text-emerald-300'],
    ['BP', bp, low, 'text-slate-100'],
    ['SpO₂', `${spo2}%`, spo2 < 90, 'text-cyan-300'],
  ]
  return (
    <dl className="grid grid-cols-3 gap-2" aria-label="Monitor">
      {cells.map(([label, value, alarm, tone]) => (
        <div
          key={label}
          className={cn(
            'rounded-lg bg-black/60 px-3 py-1.5 ring-1',
            alarm ? 'ring-rose-400' : 'ring-white/10',
          )}
        >
          <dt className="text-xs text-slate-300">{label}</dt>
          <dd
            className={cn(
              'text-xl font-semibold tabular-nums leading-7',
              alarm ? 'text-rose-300' : tone,
            )}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Puts the picture into the state the story describes. */
function set(session: Session, { chest, show }: Trouble) {
  session.bleed(null, 0)
  session.setTool('none')
  session.load(chests[chest])
  if (show === 'lung-up') session.setOpen(0.9)
  if (show === 'none') return
  const pose = session.showcase('posterior', show === 'talc' ? 62 : 44)
  if (pose) session.place(pose)
  if (show === 'biopsy-bleed') {
    session.setTool('forceps')
    session.survey()
    session.bite()
    if (session.hit) session.bleed(session.hit.p, 0.6)
  }
  if (show === 'artery' && session.hit) session.bleed(session.hit.p, 9)
  if (show === 'talc') {
    session.setTool('talc')
    session.trigger(true)
  }
}

export function TroubleLesson() {
  const state = useSession('trouble', chests.metastases, { kind: 'rigid-30' })
  const { session } = state
  const [id, setId] = useState(troubles[0].id)
  const [log, setLog] = useState<Record<string, number[][]>>({})
  const trouble = troubles.find((item) => item.id === id) ?? troubles[0]
  const picks = log[id] ?? [[]]
  const at = Math.min(picks.length, trouble.stages.length) - 1
  const over = (key: string) => {
    const item = troubles.find((entry) => entry.id === key)
    return Boolean(item?.stages.every(({ answer }, i) => log[key]?.[i]?.includes(answer)))
  }
  useEffect(() => {
    if (session) set(session, trouble)
  }, [session, trouble])
  const choose = (option: number) => {
    const next = picks.map((list, i) => (i === at ? [...list, option] : list))
    if (option === trouble.stages[at].answer && at + 1 < trouble.stages.length) next.push([])
    setLog({ ...log, [id]: next })
    if (session && option === trouble.stages[at].answer) {
      session.trigger(false)
      if (at + 1 === trouble.stages.length) session.bleed(null, 0)
    }
  }
  return (
    <LessonFrame
      id="trouble"
      stage={
        <WithSession state={state}>
          {(s) => <Console session={s} extra={<Monitor {...trouble.stages[at].vitals} />} />}
        </WithSession>
      }
    >
      <p>Six problems. Each starts with the monitor and the picture you would have.</p>
      <Choices
        items={troubles.map((item) => ({ id: item.id, title: item.title }))}
        current={id}
        done={troubles.filter((item) => over(item.id)).map((item) => item.id)}
        onPick={setId}
      />
      <div aria-live="polite" className="space-y-4">
        {picks.map((list, i) => {
          const stage = trouble.stages[i]
          const settled = list.includes(stage.answer)
          return (
            <div key={`${id}-${i}`} className="space-y-2 border-t border-border pt-4">
              <p>{stage.scene}</p>
              <p className="font-semibold">{stage.prompt}</p>
              {stage.options.map((option, n) => {
                const shown = list.includes(n)
                return (
                  <button
                    key={option.text}
                    type="button"
                    aria-disabled={settled || shown}
                    onClick={() => !settled && !shown && choose(n)}
                    className={cn(
                      'block w-full rounded-lg border px-3 py-2 text-left text-sm leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      shown
                        ? n === stage.answer
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-rose-500 bg-rose-500/10'
                        : settled
                          ? 'border-border opacity-60'
                          : 'border-border hover:border-primary/60',
                    )}
                  >
                    <span className="font-medium">{option.text}</span>
                    {shown && <span className="mt-1 block">{option.why}</span>}
                  </button>
                )
              })}
            </div>
          )
        })}
        {over(id) && (
          <p className="rounded-lg border-l-4 border-emerald-600 bg-emerald-500/10 px-3 py-2">
            <strong>{trouble.rule}</strong>
          </p>
        )}
      </div>
    </LessonFrame>
  )
}
