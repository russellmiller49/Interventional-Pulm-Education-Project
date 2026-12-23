'use client'

import { Check as CheckIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { cn } from '@/lib/cn'

import { emergencies } from '../content/emergencies'
import { type Pose, poseAt, PoseStore } from '../neck/pose'
import { CutawayScene } from '../neck/Stage'
import { useReducedMotion } from '../scene/useReducedMotion'
import { ControlBar, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'
import { Capnogram } from './ProcedureLab'

const CO2 = { none: 'Flat', trace: 'Very low', good: 'Good trace' }

export function EmergencyLesson() {
  const still = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [step, setStep] = useState(0)
  /** Wrong first choices at this stage. */
  const [tried, setTried] = useState<number[]>([])
  const [store] = useState(() => new PoseStore(emergencies[0].pose))
  const current = emergencies[index]
  const over = step === current.stages.length
  const stage = current.stages[Math.min(step, current.stages.length - 1)]
  const last = step > 0 ? current.stages[step - 1] : undefined
  const reading = over ? current.end : stage

  /** The scene after each completed stage. */
  const poses = useMemo(
    () =>
      current.stages.reduce<Pose[]>(
        (list, { keys }) => [...list, poseAt(list[list.length - 1], keys, 1)],
        [current.pose],
      ),
    [current],
  )

  useEffect(() => {
    if (!last || still) {
      store.set(poses[step])
      return
    }
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 2800)
      store.set(poseAt(poses[step - 1], last.keys, t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [last, poses, step, still, store])

  function open(next: number) {
    setIndex(next)
    setStep(0)
    setTried([])
  }

  return (
    <LessonFrame
      id="emergencies"
      stage={
        <>
          <div className="relative min-h-0 flex-1">
            <CutawayScene store={store} still={still} labels={last?.labels ?? []} />
            <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2">
              <dl className="rounded-lg border border-white/15 bg-black/75 px-3 py-2">
                <dt className="text-xs text-slate-300">SpO₂</dt>
                <dd
                  className={cn(
                    'text-2xl font-semibold tabular-nums',
                    reading.spo2 < 85 ? 'text-rose-300' : 'text-sky-300',
                  )}
                >
                  {reading.spo2}%
                </dd>
              </dl>
              <Capnogram
                on={reading.co2 !== 'none'}
                low={reading.co2 === 'trace'}
                label={CO2[reading.co2]}
              />
            </div>
            <ol
              aria-label="Done so far"
              className="pointer-events-none absolute right-3 top-3 max-w-[15rem] space-y-1 text-sm"
            >
              {current.stages.slice(0, step).map(({ done }) => (
                <li key={done} className="flex gap-1.5 rounded-lg bg-slate-950/75 px-2.5 py-1">
                  <CheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" aria-hidden />
                  {done}
                </li>
              ))}
            </ol>
          </div>
          <ControlBar className="flex flex-wrap items-center gap-2">
            {emergencies.map((item, i) => (
              <StageButton key={item.id} pressed={i === index} onClick={() => open(i)}>
                {item.tab}
              </StageButton>
            ))}
            {step > 0 && (
              <span className="ml-auto">
                <StageButton onClick={() => open(index)}>Start again</StageButton>
              </span>
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        Two emergencies, one move at a time. Each move changes the patient. If your first choice
        costs time, you will see why, and can choose again.
      </p>
      <h2>{current.title}</h2>
      <div aria-live="polite" className="space-y-3">
        {last && (
          <p className="rounded-lg border-l-4 border-emerald-500 bg-emerald-500/10 px-3 py-2 text-sm leading-6">
            {last.options[last.answer].why}
          </p>
        )}
        <p>{over ? current.end.text : stage.now}</p>
      </div>
      {over ? (
        <>
          <h3>Afterward</h3>
          <ul>
            {current.after.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {index < emergencies.length - 1 && (
            <button
              type="button"
              onClick={() => open(index + 1)}
              className="font-semibold text-primary underline underline-offset-2"
            >
              Next emergency: {emergencies[index + 1].tab.toLowerCase()}
            </button>
          )}
        </>
      ) : (
        <div role="group" aria-label="Your next move" className="space-y-2">
          <p className="font-semibold">Your next move?</p>
          {stage.options.map((option, i) => (
            <div key={option.text}>
              <button
                type="button"
                aria-disabled={tried.includes(i)}
                onClick={() => {
                  if (tried.includes(i)) return
                  if (i === stage.answer) {
                    setStep(step + 1)
                    setTried([])
                  } else setTried([...tried, i])
                }}
                className={cn(
                  'w-full rounded-lg border px-3 py-2 text-left text-sm leading-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  tried.includes(i)
                    ? 'border-rose-500 bg-rose-500/10'
                    : 'border-border bg-background hover:border-primary/60',
                )}
              >
                {option.text}
              </button>
              {tried.includes(i) && (
                <p role="status" className="px-3 pt-1 text-sm leading-6">
                  {option.why}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </LessonFrame>
  )
}
