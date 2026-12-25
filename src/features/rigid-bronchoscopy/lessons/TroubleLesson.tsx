'use client'

import { Check as CheckIcon } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { Check } from '@/features/procedure-course/lesson/Check'
import { ControlBar, StageButton } from '@/features/procedure-course/lesson/controls'
import { LessonFrame } from '@/features/procedure-course/lesson/LessonFrame'
import { useReducedMotion } from '@/features/procedure-course/lesson/useReducedMotion'
import { poseAt } from '@/features/procedure-course/stage/pose'

import { rigidCourse } from '../course/course'
import { type ChestTrouble, type HeadTrouble, type Reading, troubles } from '../course/troubles'
import { Clot, Fire, Tear, Tooth } from '../scene/Mishaps'
import { REST, rigidStore } from '../scene/pose'
import { CutawayScene, TelescopeFrame } from '../scene/Stage'
import { WORK_REST, workStore } from '../scene/workPose'
import { ForeignBody, WorkScene, WorkTelescope } from '../scene/WorkScene'
import { OnTheLeftHead, Readout, TwoViews } from './TwoViews'

/** Holds the problem until the learner has answered, then plays what should be done. */
function useFix(play: (t: number) => void, answered: boolean, run: number, still: boolean) {
  useEffect(() => {
    if (!answered || still) {
      play(answered ? 1 : 0)
      return
    }
    let frame = 0
    const start = performance.now() + 700
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 6000))
      play(t)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [answered, play, run, still])
}

interface SceneProps<T> {
  trouble: T
  answered: boolean
  /** the first move has worked */
  settled: boolean
  run: number
  still: boolean
}

function Monitor({ reading }: { reading: Reading }) {
  const { spo2, pressure, chest } = reading
  const low = Number(pressure.split('/')[0]) < 80
  return (
    <dl className="grid grid-cols-2 gap-2">
      <Readout
        label="SpO₂"
        value={spo2.toString()}
        unit="%"
        tone={spo2 < 90 ? 'bad' : spo2 < 94 ? 'warn' : 'good'}
      />
      <Readout label="Blood pressure" value={pressure} tone={low ? 'bad' : 'plain'} />
      <div className="col-span-2 rounded-lg border border-white/15 bg-black/50 px-3 py-1.5">
        <dt className="text-xs text-slate-300">Chest</dt>
        <dd className="font-semibold">{chest}</dd>
      </div>
    </dl>
  )
}

function HeadScene({ trouble, answered, settled, run, still }: SceneProps<HeadTrouble>) {
  const start = useMemo(() => ({ ...REST, ...trouble.pose }), [trouble])
  const [store] = useState(() => rigidStore(start))
  const play = useMemo(
    () => (t: number) => store.set(poseAt(start, trouble.fix, t)),
    [start, store, trouble],
  )
  useFix(play, answered, run, still)
  return (
    <TwoViews
      scene={
        <>
          <CutawayScene store={store} view={trouble.look} still={still} />
          <OnTheLeftHead />
        </>
      }
      telescope={<TelescopeFrame store={store} />}
    >
      <Monitor reading={settled ? trouble.after : trouble.monitor} />
    </TwoViews>
  )
}

function ChestScene({ trouble, answered, settled, run, still }: SceneProps<ChestTrouble>) {
  const start = useMemo(() => ({ ...WORK_REST, ...trouble.pose }), [trouble])
  const [store] = useState(() => workStore(start))
  const play = useMemo(
    () => (t: number) => store.set(poseAt(start, trouble.fix, t)),
    [start, store, trouble],
  )
  useFix(play, answered, run, still)
  const extra = (scope: boolean) => {
    if (trouble.extra === 'clot') return <Clot store={store} />
    if (trouble.extra === 'fire') return <Fire store={store} scope={scope} still={still} />
    if (trouble.extra === 'tear') return <Tear />
    if (trouble.extra === 'tooth' && answered)
      return (
        <ForeignBody store={store}>
          <Tooth />
        </ForeignBody>
      )
    return null
  }
  return (
    <TwoViews
      scene={
        <>
          <WorkScene
            store={store}
            kind={trouble.kind}
            view={trouble.look}
            lungs={trouble.look === 'chest'}
            still={still}
          >
            {extra(true)}
          </WorkScene>
          <p className="pointer-events-none absolute bottom-2 left-3 rounded bg-slate-950/60 px-2 py-0.5 text-xs text-slate-300">
            Seen from the front · patient’s right on the left
          </p>
        </>
      }
      telescope={
        <WorkTelescope store={store} kind={trouble.kind}>
          {extra(false)}
        </WorkTelescope>
      }
    >
      <Monitor reading={settled ? trouble.after : trouble.monitor} />
    </TwoViews>
  )
}

export function TroubleLesson() {
  const still = useReducedMotion()
  const [index, setIndex] = useState(0)
  const [solved, setSolved] = useState<string[]>([])
  const [answered, setAnswered] = useState(false)
  const [run, setRun] = useState(0)
  const current = troubles[index]
  const [settled, setSettled] = useState(false)
  const props = { answered, settled: answered && (still || settled), run, still }
  useEffect(() => {
    if (!answered || still) return
    const timer = window.setTimeout(() => setSettled(true), 5200)
    return () => window.clearTimeout(timer)
  }, [answered, run, still])

  function open(i: number) {
    setIndex(i)
    setAnswered(false)
    setSettled(false)
  }

  return (
    <LessonFrame
      course={rigidCourse}
      id="trouble"
      stage={
        <>
          {current.scene === 'head' ? (
            <HeadScene key={current.id} trouble={current} {...props} />
          ) : (
            <ChestScene key={current.id} trouble={current} {...props} />
          )}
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
                <StageButton
                  onClick={() => {
                    setSettled(false)
                    setRun(run + 1)
                  }}
                >
                  Replay the fix
                </StageButton>
              </span>
            )}
          </ControlBar>
        </>
      }
    >
      <p>
        Eight problems, shown as you would meet them. Look at both pictures and the monitor, then
        commit to a first move.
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
