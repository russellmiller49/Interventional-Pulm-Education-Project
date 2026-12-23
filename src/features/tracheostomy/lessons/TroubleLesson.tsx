'use client'

import { Check as CheckIcon } from 'lucide-react'
import { useEffect, useState } from 'react'

import { troubles } from '../content/troubles'
import { poseAt, PoseStore } from '../neck/pose'
import { useReducedMotion } from '../scene/useReducedMotion'
import { Check } from './Check'
import { ControlBar, StageButton } from './controls'
import { LessonFrame } from './LessonFrame'
import { Capnogram, SceneWithScope } from './ProcedureLab'

export function TroubleLesson() {
  const still = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState<string[]>([])
  const [answered, setAnswered] = useState(false)
  const [run, setRun] = useState(0)
  const [store] = useState(() => new PoseStore(troubles[0].pose))
  const current = troubles[index]

  // After the answer, the scene plays what should be done.
  useEffect(() => {
    if (!answered || still) {
      store.set(answered ? poseAt(current.pose, current.fix, 1) : current.pose)
      return
    }
    let frame = 0
    const start = performance.now() + 900
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 6500))
      store.set(poseAt(current.pose, current.fix, t))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [answered, current, run, still, store])

  function open(i: number) {
    setIndex(i)
    setAnswered(false)
  }

  return (
    <LessonFrame
      id="trouble"
      stage={
        <>
          <SceneWithScope store={store} still={still} labels={answered ? current.labels : []}>
            <div className="pointer-events-none absolute left-3 top-3 space-y-2">
              <dl className="flex gap-4 rounded-lg border border-white/15 bg-black/75 px-3 py-2 text-sm">
                <div>
                  <dt className="text-xs text-slate-300">SpO₂</dt>
                  <dd className="font-semibold text-sky-300">{current.monitor.spo2}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-300">Airway pressure</dt>
                  <dd className="font-semibold text-lime-300">{current.monitor.pressure}</dd>
                </div>
              </dl>
              <Capnogram on={current.monitor.co2} label={current.monitor.co2 ? 'Normal' : 'Flat'} />
            </div>
          </SceneWithScope>
          <ControlBar className="flex flex-wrap items-center gap-2">
            {troubles.map((trouble, i) => (
              <StageButton key={trouble.id} pressed={i === index} onClick={() => open(i)}>
                {solved.includes(trouble.id) && (
                  <CheckIcon className="h-4 w-4 text-emerald-300" aria-label="Done" />
                )}
                {trouble.tab}
              </StageButton>
            ))}
            {answered && !still && (
              <span className="ml-auto">
                <StageButton onClick={() => setRun(run + 1)}>Replay the fix</StageButton>
              </span>
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        Six problems, shown as you would meet them. Look at the picture and the monitor, then commit
        to a first move.
      </p>
      <h2>{current.tab}</h2>
      <p>{current.story}</p>
      <Check
        key={current.id}
        prompt={current.prompt}
        options={current.options}
        answer={current.answer}
        onAnswer={() => {
          setAnswered(true)
          setSolved((ids) => [...new Set([...ids, current.id])])
        }}
      />
      {answered && (
        <>
          <h3>Then</h3>
          <ul>
            {current.then.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {index < troubles.length - 1 && (
            <button
              type="button"
              onClick={() => open(index + 1)}
              className="font-semibold text-primary underline underline-offset-2"
            >
              Next problem: {troubles[index + 1].tab}
            </button>
          )}
        </>
      )}
    </LessonFrame>
  )
}
